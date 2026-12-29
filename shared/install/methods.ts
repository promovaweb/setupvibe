/**
 * Install methods.
 *
 * Turns an inventory item into the `Step`s that install it on one system,
 * following the install entry chosen by `resolveInstall` (spec sections 5 and
 * 6). Package managers run without questions; downloads are verified; Git
 * sources are checked out at the pinned commit.
 *
 * Methods that need a dedicated module (`config`, `stack`) return no steps
 * here; their modules build the steps instead.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "../system/home.ts";
import { dirname, join } from "node:path";
import miseChecksums from "./mise-sha256.json";
import type { InstallEntry, Inventory, Item, Repository, System } from "../inventory.ts";
import { resolveInstall, withVersion } from "../inventory.ts";
import type { Cmd, Step } from "../exec/runner.ts";
import { findInChecksumList, verify } from "../state/checksum.ts";
import { downloadCacheDir } from "../exec/network.ts";
import { phpIniStep, phpInstallDir } from "./php.ts";
import { findExistingAptSource, readAptSources } from "./apt.ts";
import {
  agentlyticsNativeStep,
  ansibleEnvStep,
  calibreSystemPythonStep,
  installFromManifest,
  omarchyLinkStep,
  omarchyUnlinkStep,
  rustscanExtractStep,
} from "./items.ts";
import { omarchyExposePhpEnabled } from "../core/config/settings.ts";

const DEBIAN_FAMILY: System[] = ["ubuntu", "debian", "mint", "zorin", "wsl"];
/** Systems that install with pacman: the Arch family (spec 0075) and Omarchy, which wraps pacman in `omarchy pkg add`. */
const ARCH_FAMILY: System[] = ["arch", "omarchy"];

/** Expands `~/` inside an argument such as `--install-dir=~/.local/bin`. */
export function expandArg(arg: string, home = homedir()): string {
  return arg.replace(/(^|=)~\//, (_m, p: string) => `${p}${home}/`);
}

/** Expands `~/` to the home directory. */
export function expandHome(path: string, home = homedir()): string {
  return path.startsWith("~/") ? join(home, path.slice(2)) : path;
}

const list = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Native package install command for a system. */
export function nativeInstallCmd(system: System, packages: string[]): Cmd[] {
  if (DEBIAN_FAMILY.includes(system)) {
    return [{ argv: ["apt-get", "install", "-y", "-o", "DPkg::Lock::Timeout=600", "-o", "Dpkg::Options::=--force-confdef", "-o", "Dpkg::Options::=--force-confold", ...packages], sudo: true, retries: 3 }];
  }
  if (system === "omarchy") return [{ argv: ["omarchy", "pkg", "add", ...packages] }];
  if (system === "arch") return [{ argv: ["pacman", "-S", "--needed", "--noconfirm", ...packages], sudo: true, retries: 3 }];
  if (system === "macos") return [{ argv: ["brew", "install", ...packages], env: { HOMEBREW_NO_AUTO_UPDATE: "1" }, retries: 3 }];
  // Universal Blue images never layer packages with rpm-ostree; Homebrew ships with the image (spec 0079).
  if (system === "bluefin") return [{ argv: ["brew", "install", ...packages], env: { HOMEBREW_NO_AUTO_UPDATE: "1", NONINTERACTIVE: "1" }, retries: 3 }];
  throw new Error(`No native package manager for ${system}.`);
}

/**
 * Refreshes the package index once before native installs. On the Arch
 * family it is a full upgrade (`pacman -Syu`): Arch does not support partial
 * upgrades, so the plan shows it before the confirmation (spec 0075).
 */
export function nativeRefreshCmd(system: System): Cmd | undefined {
  if (DEBIAN_FAMILY.includes(system)) return { argv: ["apt-get", "-o", "DPkg::Lock::Timeout=600", "update"], sudo: true, retries: 3 };
  if (system === "arch") return { argv: ["pacman", "-Syu", "--noconfirm"], sudo: true, retries: 3 };
  return undefined;
}

/** Description of the package-index step: names the full upgrade on the Arch family so the plan shows it. */
export function nativeRefreshDescription(system: System): string {
  return system === "arch" ? "Upgrade the whole system with pacman -Syu (Arch does not support partial upgrades)" : "Refresh the package index";
}

/** Distro and codename placeholders used by repository URLs. */
export interface DistroInfo {
  distro: string;
  codename: string;
  ubuntuCodename?: string;
}

function fillRepo(text: string, info: DistroInfo): string {
  return text
    .replaceAll("{distro}", info.distro)
    .replaceAll("{codename}", info.codename)
    .replaceAll("{ubuntu_codename}", info.ubuntuCodename ?? info.codename);
}

/**
 * Steps that add an APT repository pinned to its key fingerprints.
 *
 * The key is downloaded, its fingerprints are compared with the inventory
 * and only then written to `/etc/apt/keyrings/<name>.gpg`. When another active
 * APT source file already configures the same URL and suite (spec 0063, #73),
 * the existing source is reused instead of writing a conflicting copy.
 */
export function aptRepositorySteps(name: string, repo: Repository, info: DistroInfo, aptRoot = "/etc/apt"): Step {
  const keyring = `/etc/apt/keyrings/setupvibe-${name}.gpg`;
  const tmpKey = `/tmp/setupvibe-${name}.key`;
  const listPath = `/etc/apt/sources.list.d/setupvibe-${name}.list`;
  const repoUrl = fillRepo(repo.url, info);
  const suite = fillRepo(repo.suite, info);
  const source = `deb [signed-by=${keyring}] ${repoUrl} ${suite} ${repo.components.join(" ")}\n`;
  return {
    id: `repository:${name}`,
    description: `Add the ${name} APT repository (key ${repo.fingerprints.join(", ")})`,
    skipIf: { argv: ["test", "-s", keyring] },
    commands: [
      { argv: ["curl", "--proto", "=https", "--tlsv1.2", "-fsSL", "-o", tmpKey, fillRepo(repo.key, info)] },
      { argv: ["install", "-d", "-m", "0755", "/etc/apt/keyrings"], sudo: true },
    ],
    actionDescription: `verify ${tmpKey} against the pinned fingerprints, write ${keyring} and ${listPath}`,
    action: async (runner) => {
      const existing = findExistingAptSource(readAptSources(aptRoot), repoUrl, suite, listPath);
      if (existing) {
        if (existsSync(join(aptRoot, "sources.list.d", `setupvibe-${name}.list`))) {
          const rm = await runner.exec({ argv: ["rm", "-f", listPath], sudo: true });
          if (rm.code !== 0) throw new Error(`rm -f ${listPath} failed: ${rm.stderr.trim()}`);
          const upd = await runner.exec({ argv: ["apt-get", "update"], sudo: true });
          if (upd.code !== 0) throw new Error(`apt-get update failed: ${upd.stderr.trim()}`);
        }
        return;
      }
      const show = await runner.exec({ argv: ["gpg", "--show-keys", "--with-colons", tmpKey] });
      const found = show.stdout
        .split("\n")
        .filter((l) => l.startsWith("fpr:"))
        .map((l) => l.split(":")[9]);
      const primary = found[0];
      if (!primary || !repo.fingerprints.includes(primary)) {
        throw new Error(`Key fingerprint ${primary ?? "missing"} for ${name} does not match ${repo.fingerprints.join(", ")}.`);
      }
      for (const cmd of [
        { argv: ["gpg", "--dearmor", "--yes", "-o", keyring, tmpKey], sudo: true },
        { argv: ["chmod", "0644", keyring], sudo: true },
        { argv: ["tee", listPath], sudo: true, input: source },
        { argv: ["apt-get", "update"], sudo: true },
      ] satisfies Cmd[]) {
        const r = await runner.exec(cmd);
        if (r.code !== 0) throw new Error(`${cmd.argv.join(" ")} failed: ${r.stderr.trim()}`);
      }
    },
  };
}

/** fetch with three extra attempts and a growing wait, for network failures and 5xx. */
export async function fetchWithRetries(url: string, timeoutMs: number, attempts = 4): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await Bun.sleep(1000 * 2 ** i);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.ok) return response;
      if (response.status < 500) throw new Error(`Download failed for ${url}: HTTP ${response.status}`);
      last = new Error(`Download failed for ${url}: HTTP ${response.status}`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("Download failed") && !e.message.includes("HTTP 5")) throw e;
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error(`Download failed for ${url}`);
}

/** mise release asset name for the running platform. */
export function miseAsset(version: string, system: System, arch: string): string {
  if (system === "windows") return `mise-v${version}-windows-${arch}.exe`;
  const os = system === "macos" ? "macos" : "linux";
  return `mise-v${version}-${os}-${arch}`;
}

/**
 * Downloads a file, verifies it and writes it with the given mode.
 * Used by archive, installer and mise steps.
 */
async function downloadVerified(
  url: string,
  target: string,
  check: { sha256?: string; listUrl?: string; listName?: string; digestUrl?: string; algorithm?: "sha256" | "sha384" | "sha512" },
  mode = 0o644,
): Promise<Uint8Array> {
  const cacheDir = downloadCacheDir();
  const cached = cacheDir && check.sha256 ? join(cacheDir, check.sha256) : undefined;
  if (cached && existsSync(cached)) {
    // A pinned download already verified once: reuse it, even offline.
    const data = new Uint8Array(readFileSync(cached));
    verify(data, check.sha256!, "sha256", cached);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
    chmodSync(target, mode);
    return data;
  }
  const response = await fetchWithRetries(url, 120_000);
  const data = new Uint8Array(await response.arrayBuffer());
  let expected = check.sha256;
  if (!expected && check.listUrl) {
    const listResponse = await fetchWithRetries(check.listUrl, 30_000);
    expected = findInChecksumList(await listResponse.text(), check.listName ?? "");
    if (!expected) throw new Error(`${check.listName} is not in ${check.listUrl}.`);
  }
  if (check.digestUrl) {
    const digestResponse = await fetchWithRetries(check.digestUrl, 30_000);
    expected = (await digestResponse.text()).trim().split(/\s+/)[0];
  }
  if (expected) verify(data, expected, check.algorithm ?? "sha256", url);
  if (cacheDir && expected && (check.algorithm ?? "sha256") === "sha256") {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(join(cacheDir, expected.toLowerCase()), data);
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
  chmodSync(target, mode);
  return data;
}

/** Steps for the `mise` item itself, installed by init. */
export function miseSteps(item: Item, system: System, arch: string, home = homedir()): Step[] {
  const entry = resolveInstall(item, system);
  if (!entry || entry.method === "preinstalled" || entry.method === "unsupported") return [];
  const asset = miseAsset(item.version, system, arch);
  // Each name includes the version, so a catalog update never reuses the previous hash.
  const checksums: Record<string, string> = miseChecksums;
  const sha256 = checksums[asset];
  const base = `https://github.com/jdx/mise/releases/download/v${item.version}`;
  const target = miseCmd(home, system);
  return [
    {
      id: "mise",
      description: `Install mise ${item.version} to ${target} (SHA-256 from the release)`,
      ...(system === "windows" ? {} : { skipIf: { argv: ["sh", "-c", `"${target}" --version 2>/dev/null | grep -q "^${item.version} "`] } }),
      commands: [],
      actionDescription: `download ${base}/${asset}, verify it with ${sha256 ?? base + "/SHASUMS256.txt"} and write ${target}`,
      action: async () => {
        await downloadVerified(`${base}/${asset}`, target, { sha256, listUrl: `${base}/SHASUMS256.txt`, listName: asset }, 0o755);
      },
    },
  ];
}

/** Path of the mise binary SetupVibe installs: ~/.local/bin/mise, with .exe on Windows. */
export function miseCmd(home: string, system: System | "auto" = "auto"): string {
  if (system === "omarchy") return "mise";
  const windows = system === "windows" || (system === "auto" && process.platform === "win32");
  return join(home, ".local", "bin", windows ? "mise.exe" : "mise");
}

/** Omarchy's PHP uses a separate mise data directory and an explicit version. */
export function omarchyMiseEnv(home: string): Record<string, string> {
  return { MISE_DATA_DIR: join(home, ".setupvibe", "omarchy", "mise"), MISE_LOCKFILE: "false" };
}

/**
 * Environment of a mise install command: the entry's `env` (such as
 * PHP_EXTRA_CONFIGURE_OPTIONS) plus the variables SetupVibe always sets, which
 * the entry cannot override (MISE_LOCKFILE, and MISE_DATA_DIR on Omarchy).
 */
export function miseEnv(entry: InstallEntry, system: System, home: string): Record<string, string> {
  return { ...(entry.env ?? {}), ...(system === "omarchy" ? omarchyMiseEnv(home) : { MISE_LOCKFILE: "false" }) };
}

/** Entry variables shown in a step description, such as " (PHP_EXTRA_CONFIGURE_OPTIONS=--with-jpeg ...)". */
function envNote(entry: InstallEntry): string {
  const pairs = Object.entries(entry.env ?? {}).map(([k, v]) => `${k}=${v}`);
  return pairs.length ? ` (${pairs.join(", ")})` : "";
}

/**
 * PECL extensions installed by SetupVibe on top of the mise PHP build
 * (spec 0086). `pgsql` is compiled directly via PHP_EXTRA_CONFIGURE_OPTIONS.
 */
const PHP_PECL_EXTENSIONS = [
  { name: "xdebug", directive: "zend_extension" },
  { name: "redis", directive: "extension" },
  { name: "mongodb", directive: "extension" },
  { name: "imagick", directive: "extension" },
  { name: "yaml", directive: "extension" },
] as const;

/**
 * Step that installs and enables the PECL extensions (xdebug, redis, mongodb,
 * imagick, yaml) for a mise-built PHP version (spec 0086). Idempotent: skips
 * any extension already loaded by `php -m` and preserves user php.ini lines.
 * An extension that fails to build is reported through `warn` and skipped.
 */
export function phpExtensionsStep(
  home: string,
  system: System,
  version: string,
  warn: (message: string) => void = (message) => process.stderr.write(`! ${message}\n`),
): Step {
  const dir = phpInstallDir(home, system, version);
  const binDir = join(dir, "bin");
  const iniFile = join(dir, "conf.d", "php.ini");
  const names = PHP_PECL_EXTENSIONS.map((e) => e.name).join(", ");
  return {
    id: "php:extensions",
    description: `Install PHP extensions via PECL (${names}) and enable them in ${iniFile}`,
    commands: [],
    actionDescription: `install missing PECL extensions (${names}) with ${join(binDir, "pecl")} and enable them in ${iniFile}`,
    action: async (runner) => {
      if (!existsSync(dir)) throw new Error(`PHP ${version} is not installed in ${dir}.`);
      const envPath = [binDir, process.env.PATH ?? ""].filter(Boolean).join(":");
      const env = { PATH: envPath };
      const modRes = await runner.exec({ argv: [join(binDir, "php"), "-m"], env });
      const loaded = new Set(
        modRes.stdout
          .split(/\r?\n/)
          .map((l) => l.trim().toLowerCase())
          .filter(Boolean),
      );
      mkdirSync(dirname(iniFile), { recursive: true });
      let ini = existsSync(iniFile) ? readFileSync(iniFile, "utf8") : "";
      let changed = false;
      for (const ext of PHP_PECL_EXTENSIONS) {
        if (!loaded.has(ext.name)) {
          const res = await runner.exec({
            argv: [join(binDir, "pecl"), "install", "-f", ext.name],
            env,
            input: "\n\n\n\n",
          });
          if (res.code !== 0) {
            // One extension that does not build for this PHP (xdebug lags behind a new
            // minor) must not fail the PHP install: warn, leave it out of php.ini, go on.
            const reason = (res.stderr || res.stdout).trim().split("\n").pop() ?? "";
            warn(`pecl install ${ext.name} failed for PHP ${version}; skipped: ${reason}`);
            continue;
          }
        }
        const line = `${ext.directive}=${ext.name}.so ; managed by SetupVibe`;
        const pattern = new RegExp(`^\\s*${ext.directive}\\s*=\\s*["']?.*${ext.name}(?:\\.so)?["']?`, "m");
        if (!pattern.test(ini)) {
          ini = ini === "" || ini.endsWith("\n") ? `${ini}${line}\n` : `${ini}\n${line}\n`;
          changed = true;
        }
      }
      if (changed) writeFileSync(iniFile, ini);
    },
  };
}

/**
 * Steps that rebuild an installed PHP version from source with the options of
 * its install entry, then write the managed php.ini line again: the rebuild
 * recreates the version folder. Used by `doctor --fix` when GD is incomplete.
 */
export function phpRebuildSteps(item: Item, system: System, version: string, home = homedir()): Step[] {
  const entry = resolveInstall(item, system);
  if (!entry || entry.method !== "mise") return [];
  const v = version.replace(/^v/, "");
  const spec = `${(entry.tool ?? item.id).replace(/@.*$/, "")}@${v}`;
  const mise = system === "omarchy" ? "mise" : miseCmd(home, system);
  const steps: Step[] = [
    {
      id: "php:rebuild",
      description: `Rebuild ${spec} with mise${envNote(entry)}; this takes a few minutes`,
      commands: [{ argv: [mise, "install", "--force", "--yes", spec], env: miseEnv(entry, system, home), retries: 1 }],
    },
    phpIniStep(home, system, v),
  ];
  if (system !== "windows") steps.push(phpExtensionsStep(home, system, v));
  return steps;
}

/**
 * Formats mise backend options as `[key=value,...]` in deterministic key order
 * (spec 0069). String values interpolate `{version}` with the resolved version;
 * when the version is unpinned (`latest` or empty, reserved for spec 0061),
 * `@{version}` is stripped so package-level exclusions such as
 * `trust_policy_excludes=@scope/pkg` remain valid for aube.
 */
export function formatMiseOptions(
  options: Record<string, string | boolean> | undefined,
  version?: string,
): string {
  if (!options) return "";
  const keys = Object.keys(options).sort();
  if (!keys.length) return "";
  const cleanVersion = version ? version.replace(/^v/, "") : "";
  const pinned = Boolean(cleanVersion) && cleanVersion !== "latest";
  const pairs = keys.map((key) => {
    const raw = options[key]!;
    if (typeof raw === "boolean") return `${key}=${raw ? "true" : "false"}`;
    const value = pinned
      ? raw.replaceAll("{version}", cleanVersion)
      : raw.replaceAll("@{version}", "").replaceAll("{version}", cleanVersion);
    return `${key}=${value}`;
  });
  return `[${pairs.join(",")}]`;
}

/**
 * Canonical mise tool specification for install (`use`/`install`), upgrade,
 * check (`exec`/`where`) and uninstall (`unuse`/`uninstall`) (spec 0069).
 *
 * Extension point for spec 0061 (unpinned mise versions): pass `opts.version`
 * (e.g. a resolved version or `"latest"`) so `{version}` inside `miseOptions`
 * stays in sync with the installed version and never causes a suffix mismatch.
 */
export function miseToolSpec(
  entry: Pick<InstallEntry, "tool" | "miseOptions">,
  item: Pick<Item, "id" | "version">,
  opts: { version?: string; includeVersion?: boolean } = {},
): string {
  const rawTool = entry.tool ?? item.id;
  const scopeAt = rawTool.indexOf(":@") + 1;
  const lastAt = rawTool.lastIndexOf("@");
  const hasEmbeddedVersion = lastAt > 0 && lastAt !== scopeAt && !rawTool.slice(lastAt).includes("/");
  const baseTool = hasEmbeddedVersion ? rawTool.slice(0, lastAt) : rawTool;
  const embeddedVersion = hasEmbeddedVersion ? rawTool.slice(lastAt + 1) : undefined;
  const itemVersion = item.version.replace(/^v/, "");
  const resolvedVersion = opts.version !== undefined
    ? opts.version
    : embeddedVersion !== undefined
      ? embeddedVersion.replaceAll("{version}", itemVersion)
      : itemVersion;
  const optionSuffix = baseTool.includes("[") ? "" : formatMiseOptions(entry.miseOptions, resolvedVersion);
  const toolWithOptions = `${baseTool}${optionSuffix}`;
  if (opts.includeVersion === false) return toolWithOptions;
  return `${toolWithOptions}@${resolvedVersion}`;
}

/**
 * mise platform name of this machine, such as linux-x64 or macos-arm64. The
 * lockfile lists only this platform: with more, every later `mise use` resolves
 * each tool for all of them, and PHP, compiled from source, has no Windows build.
 */
export function misePlatform(system: System, arch: string): string {
  const os = system === "macos" ? "macos" : system === "windows" ? "windows" : "linux";
  return `${os}-${arch === "arm64" ? "arm64" : "x64"}`;
}

/** Resolves `{version}`, `{os}` and `{arch}` placeholders in an installer URL (spec 0062, #72). */
export function resolveInstallerUrl(url: string, item: Item, system: System, arch: string): string {
  const os = system === "macos" ? "darwin" : system === "windows" ? "windows" : "linux";
  const normalizedArch = arch === "arm64" || arch === "aarch64" ? "arm64" : "amd64";
  return withVersion(url, item).replaceAll("{os}", os).replaceAll("{arch}", normalizedArch);
}

/** PATH with ~/.local/bin and the mise shims first, where the tools installed in the same run are (Linux and macOS). */
function userPath(home: string): string {
  return [join(home, ".local", "bin"), miseShims(home, false), process.env.PATH ?? ""].filter(Boolean).join(":");
}

/** Folder of the mise shims: ~/.local/share/mise/shims, or %LOCALAPPDATA%\mise\shims on Windows. */
export function miseShims(home: string, windows = process.platform === "win32"): string {
  return windows ? join(process.env.LOCALAPPDATA ?? join(home, "AppData", "Local"), "mise", "shims") : join(home, ".local", "share", "mise", "shims");
}

/**
 * PATH link or unlink steps for one Omarchy item (spec 0080, issue #78; spec 0081; spec 0085).
 *
 * - `promovaweb` items and `pnpm`: always `<id>:link`.
 * - `go`: `go:link` (`go`, `gofmt`).
 * - `python`: `python:link` (`python`, `python3`, `pip`, `pip3`).
 * - `uv`: `uv:link` (`uv`, `uvx`).
 * - `php`: `php:link` (`php`, `composer`) when `omarchy.exposePhp` is enabled,
 *   or `php:unlink` (removing only symlinks into `~/.setupvibe/omarchy/mise`)
 *   when disabled.
 * - `laravel-installer`: `laravel-installer:link` (`laravel` from SetupVibe's
 *   isolated mise, replacing any legacy symlink to Composer `vendor/bin`) when
 *   `omarchy.exposePhp` is enabled, or `laravel-installer:unlink` (removing only
 *   managed symlinks into `~/.setupvibe/omarchy/mise` or Composer `vendor/bin`)
 *   when disabled.
 * - Other systems and items: empty list.
 */
const OMARCHY_MISE_LINKS: Record<string, string[]> = {
  go: ["go", "gofmt"],
  python: ["python", "python3", "pip", "pip3"],
  uv: ["uv", "uvx"],
  "n8n-cli": ["n8n-cli"],
  yazi: ["yazi", "ya"],
  "ansible-lint": ["ansible-lint"],
  lazydb: ["lazydb"],
  revdiff: ["revdiff"],
  diskwatch: ["diskwatch"],
  syswatch: ["syswatch"],
  swaptop: ["swaptop"],
  "markdownlint-cli": ["markdownlint"],
  pipx: ["pipx"],
  astro: ["astro"],
  "cloudflare-cli": ["cf", "cloudflare"],
};

export function omarchyPathSteps(
  item: Item,
  system: System,
  ctx: { home?: string; exposePhp?: boolean; env?: Record<string, string | undefined> } = {},
): Step[] {
  if (system !== "omarchy") return [];
  const entry = resolveInstall(item, system);
  if (!entry) return [];
  const home = ctx.home ?? homedir();
  if (entry.method === "mise") {
    const spec = miseToolSpec(entry, item);
    if (item.category === "promovaweb" || item.id === "pnpm") {
      return [omarchyLinkStep(item, spec, home, [item.id])];
    }
    const mappedBins = OMARCHY_MISE_LINKS[item.id];
    if (mappedBins) {
      return [omarchyLinkStep(item, spec, home, mappedBins)];
    }
    if (item.id === "php") {
      const exposePhp = ctx.exposePhp ?? omarchyExposePhpEnabled();
      return exposePhp
        ? [omarchyLinkStep(item, spec, home, ["php", "composer"])]
        : [omarchyUnlinkStep(item.id, ["php", "composer"], [join(home, ".setupvibe", "omarchy", "mise")], home)];
    }
    if (item.id === "laravel-installer") {
      const exposePhp = ctx.exposePhp ?? omarchyExposePhpEnabled();
      if (exposePhp) return [omarchyLinkStep(item, spec, home, ["laravel"])];
      const env = ctx.env ?? process.env;
      const composerHome = env.COMPOSER_HOME || join(home, ".config", "composer");
      return [
        omarchyUnlinkStep(
          item.id,
          ["laravel"],
          [
            join(home, ".setupvibe", "omarchy", "mise"),
            join(composerHome, "vendor", "bin"),
            join(home, ".config", "composer", "vendor", "bin"),
          ],
          home,
        ),
      ];
    }
    return [];
  }
  return [];
}

/**
 * Migration step for `laravel-installer` (spec 0081): removes the legacy global
 * Composer package `laravel/installer` when present so only the Laravel CLI
 * binary remains on PATH. Skipped when Composer is missing or the package is
 * not installed; failures are optional and never fail the item.
 */
function laravelComposerCleanupStep(system: System, home: string, inventory: Inventory): Step {
  const extraBins = [join(home, ".local", "bin")];
  if (system === "omarchy") {
    const phpItem = inventory.items.find((i) => i.id === "php");
    if (phpItem) extraBins.unshift(join(phpInstallDir(home, "omarchy", phpItem.version), "bin"));
  } else if (system !== "windows") {
    extraBins.push(miseShims(home, false));
  }
  const envPath = [...extraBins, process.env.PATH ?? ""].filter(Boolean).join(":");
  return {
    id: "laravel-installer:composer-cleanup",
    description: "Remove legacy Composer global laravel/installer (replaced by Laravel CLI)",
    skipIf: {
      argv: ["sh", "-c", "! command -v composer >/dev/null 2>&1 || ! composer global show laravel/installer >/dev/null 2>&1"],
      env: { PATH: envPath },
    },
    commands: [
      {
        argv: ["composer", "global", "remove", "--no-interaction", "laravel/installer"],
        env: { PATH: envPath },
        optional: true,
      },
    ],
  };
}

/**
 * Steps that install one item on one system.
 *
 * @returns an empty list when the item is preinstalled, unsupported or
 *   handled by a dedicated module.
 */
export function itemSteps(item: Item, system: System, ctx: { arch: string; inventory: Inventory; distro?: DistroInfo; home?: string; exposePhp?: boolean }): Step[] {
  const entry: InstallEntry | undefined = resolveInstall(item, system);
  if (entry && entry.method !== "native" && (entry.systemPackages?.length || entry.services?.length)) {
    // System packages and services an item needs before its own method (cronie on Arch, spec 0075).
    const { systemPackages = [], services = [], ...own } = entry;
    const before: Step = {
      id: `${item.id}:system`,
      description: `Install ${systemPackages.join(", ")} with the system package manager for ${item.name}`,
      commands: [
        ...(systemPackages.length ? nativeInstallCmd(system, systemPackages) : []),
        ...services.map((unit) => ({ argv: ["systemctl", "enable", "--now", unit], sudo: true }) satisfies Cmd),
      ],
    };
    return [before, ...itemSteps({ ...item, install: { [system]: own } }, system, ctx)];
  }
  const home = ctx.home ?? homedir();
  if (!entry) throw new Error(`${item.id} has no install entry for ${system}.`);
  const id = item.id;
  const v = item.version.replace(/^v/, "");
  switch (entry.method) {
    case "preinstalled":
    case "unsupported":
    case "config":
    case "stack":
      return [];
    case "native": {
      const steps: Step[] = [];
      if (entry.repository) {
        const repo = ctx.inventory.repositories[entry.repository];
        if (!repo) throw new Error(`${id} uses the unknown repository ${entry.repository}.`);
        if (!ctx.distro) throw new Error(`${id} needs distribution information for its repository.`);
        steps.push(aptRepositorySteps(entry.repository, repo, ctx.distro));
      }
      const packages = entry.packages ?? [];
      if (system === "macos" && packages.includes("xcode-command-line-tools")) {
        steps.push({
          id,
          description: "Install the Xcode Command Line Tools without the GUI dialog",
          skipIf: { argv: ["xcode-select", "-p"] },
          commands: [
            { argv: ["touch", "/tmp/.com.apple.dt.CommandLineTools.installondemand.in-progress"] },
            { argv: ["sh", "-c", "softwareupdate -l | sed -n 's/^\\* Label: \\(Command Line Tools.*\\)$/\\1/p' | tail -n1 | xargs -I{} softwareupdate -i '{}' --agree-to-license"], sudo: true },
          ],
        });
        return steps;
      }
      const conflicts = entry.conflicts ?? [];
      steps.push({
        id,
        description: `Install ${packages.join(", ")} with the system package manager`,
        commands: [
          ...(conflicts.length && DEBIAN_FAMILY.includes(system) ? [{ argv: ["apt-get", "remove", "-y", ...conflicts], sudo: true, optional: true } satisfies Cmd] : []),
          ...nativeInstallCmd(system, packages),
          ...(entry.optional?.length ? nativeInstallCmd(system, entry.optional).map((c) => ({ ...c, optional: true })) : []),
          ...(entry.services ?? []).map((unit) => ({ argv: ["systemctl", "enable", "--now", unit], sudo: true }) satisfies Cmd),
        ],
      });
      if (id === "calibre" && system === "arch") {
        steps.push(calibreSystemPythonStep(home));
      }
      return steps;
    }
    case "brew": {
      const formulas = list(entry.formula);
      const argv = entry.cask ? ["brew", "install", "--cask", entry.cask] : ["brew", "install", ...formulas];
      return [{ id, description: `Install ${entry.cask ?? formulas.join(", ")} with Homebrew`, commands: [{ argv, env: { HOMEBREW_NO_AUTO_UPDATE: "1", NONINTERACTIVE: "1" }, retries: 3 }] }];
    }
    case "winget":
      return list(entry.id).map((pkg, i, all) => ({
        id: i === 0 ? id : `${id}:${pkg}`,
        description: `Install ${pkg} with WinGet`,
        // A tool installed outside WinGet (Git on CI runners) is not in
        // `winget list`; a single-package item is skipped when its own check
        // already passes.
        skipIf: all.length === 1 ? verifyCmd(item, home, true) : { argv: ["winget", "list", "--exact", "--id", pkg] },
        commands: [{ argv: ["winget", "install", "--exact", "--id", pkg, "--silent", "--accept-package-agreements", "--accept-source-agreements", "--disable-interactivity"] }],
      }));
    case "mise": {
      const spec = miseToolSpec(entry, item);
      const before: Step[] = [];
      if (id === "laravel-installer" && system !== "windows") {
        before.push(laravelComposerCleanupStep(system, home, ctx.inventory));
      }
      // Item-specific post-install steps: php.ini, ansible venv/links (#69),
      // rustscan nested .tar.gz (#70) and agentlytics better-sqlite3 (#71).
      const after: Step[] = [];
      if (id === "php") {
        after.push(phpIniStep(home, system, v));
        if (system !== "windows") after.push(phpExtensionsStep(home, system, v));
      }
      if (id === "ansible" && system !== "windows") after.push(ansibleEnvStep(home, system, v, miseEnv(entry, system, home)));
      if (id === "rustscan" && system !== "windows") after.push(rustscanExtractStep(home, system, v));
      if (id === "agentlytics") after.push(agentlyticsNativeStep(home, system, v));
      if (system === "omarchy") {
        after.push(...omarchyPathSteps(item, system, { home, exposePhp: ctx.exposePhp }));
        return [...before, { id, description: `Install ${spec} with mise in SetupVibe's directory${envNote(entry)}`, commands: [{ argv: ["mise", "install", "--yes", spec], env: miseEnv(entry, system, home), retries: 3 }] }, ...after];
      }
      // MISE_LOCKFILE=false: an older lockfile that lists other platforms makes
      // mise resolve every tool for each of them, and tools built from source
      // (PHP) refuse Windows. The mise-lock step writes the lockfile at the end.
      return [...before, { id, description: `Install ${spec} with mise${envNote(entry)}`, commands: [{ argv: [miseCmd(home, system), "use", "--global", "--yes", spec], env: miseEnv(entry, system, home), retries: 3 }] }, ...after];
    }
    case "git": {
      const path = expandHome(entry.path ?? "", home);
      const steps: Step[] = [
        {
          id,
          description: `Check out ${entry.repo} at ${v.slice(0, 12)} into ${entry.path}`,
          commands: [
            { argv: ["sh", "-c", `test -d "${path}/.git" || git clone --quiet "${entry.repo}" "${path}"`], retries: 3 },
            { argv: ["git", "-C", path, "fetch", "--quiet", "origin", v], retries: 3 },
            { argv: ["git", "-C", path, "checkout", "--quiet", "--detach", v] },
          ],
        },
      ];
      for (const [repo, commit] of Object.entries(item.plugins ?? {})) {
        const pluginPath = join(dirname(path), repo.split("/")[1]!);
        steps.push({
          id: `${id}:${repo}`,
          description: `Check out tmux plugin ${repo} at ${commit.slice(0, 12)}`,
          commands: [
            { argv: ["sh", "-c", `test -d "${pluginPath}/.git" || git clone --quiet "https://github.com/${repo}" "${pluginPath}"`], retries: 3 },
            { argv: ["git", "-C", pluginPath, "fetch", "--quiet", "origin", commit], retries: 3 },
            { argv: ["git", "-C", pluginPath, "checkout", "--quiet", "--detach", commit] },
          ],
        });
      }
      return steps;
    }
    case "composer": {
      if (system === "omarchy") {
        const phpItem = ctx.inventory.items.find((i) => i.id === "php");
        const steps: Step[] = [];
        if (phpItem) {
          const phpBin = join(phpInstallDir(home, "omarchy", phpItem.version), "bin");
          const envPath = [phpBin, process.env.PATH ?? ""].filter(Boolean).join(":");
          steps.push({
            id,
            description: `Install ${entry.package}:${v} with Composer`,
            commands: [{ argv: [join(phpBin, "composer"), "global", "require", "--no-interaction", `${entry.package}:${v}`], env: { PATH: envPath } }],
          });
        } else {
          steps.push({
            id,
            description: `Install ${entry.package}:${v} with Composer`,
            commands: [],
            actionDescription: `resolve Omarchy PHP bin with mise where and run composer global require --no-interaction ${entry.package}:${v}`,
            action: async (runner) => {
              const where = await runner.exec({ argv: ["mise", "where", "php"], env: omarchyMiseEnv(home) });
              const phpDir = where.code === 0 ? where.stdout.trim() : "";
              if (!phpDir) {
                throw new Error("Could not locate Omarchy PHP installation with `mise where php`.");
              }
              const phpBin = join(phpDir, "bin");
              const envPath = [phpBin, process.env.PATH ?? ""].filter(Boolean).join(":");
              const res = await runner.exec({
                argv: [join(phpBin, "composer"), "global", "require", "--no-interaction", `${entry.package}:${v}`],
                env: { PATH: envPath },
              });
              if (res.code !== 0) {
                throw new Error(`composer global require failed: ${(res.stderr || res.stdout).trim()}`);
              }
            },
          });
        }
        steps.push(...omarchyPathSteps(item, system, { home, exposePhp: ctx.exposePhp }));
        return steps;
      }
      // Composer starts with `env php`, and the php of mise may be from this same run.
      return [{ id, description: `Install ${entry.package}:${v} with Composer`, commands: [{ argv: ["composer", "global", "require", "--no-interaction", `${entry.package}:${v}`], env: { PATH: userPath(home) } }] }];
    }
    case "gem":
      return [{ id, description: `Install the ${entry.gem} gem ${v}`, commands: [{ argv: [miseCmd(home, system), "exec", "--", "gem", "install", entry.gem ?? id, "-v", v, "--no-document"] }] }];
    case "archive": {
      const target = expandHome(entry.path ?? "~/.local/share/setupvibe", home);
      return (entry.files ?? []).map((file, i) => {
        const url = withVersion(file.url, item);
        const name = url.split("/").pop() ?? `file-${i}`;
        const tmp = join(home, ".setupvibe", "tmp", name);
        return {
          id: i === 0 ? id : `${id}:${name}`,
          description: `Download ${name} (SHA-256 pinned) into ${entry.path}`,
          commands: [],
          actionDescription: `download ${url}, verify ${file.sha256.slice(0, 12)}… and extract into ${target}`,
          action: async (runner) => {
            await downloadVerified(url, tmp, { sha256: file.sha256 });
            const r = await runner.exec({ argv: ["unzip", "-o", "-q", tmp, "-d", target] });
            if (r.code !== 0) throw new Error(`unzip failed for ${name}: ${r.stderr.trim()}`);
          },
        } satisfies Step;
      });
    }
    case "installer": {
      const url = resolveInstallerUrl(entry.url ?? "", item, system, ctx.arch);
      const args = (entry.args ?? []).map((a) => expandArg(withVersion(a, item), home));
      if (system === "windows") {
        // Inline `irm | iex` broke under process quoting, and Windows
        // PowerShell started from pwsh inherits pwsh's PSModulePath and loses
        // Get-FileHash. Download the script and run it with -File instead.
        const script = join(home, ".setupvibe", "tmp", `${id}-installer.ps1`);
        const shell = Bun.which("pwsh") ? "pwsh" : "powershell";
        return [
          {
            id,
            description: `Run the official installer ${url}`,
            commands: [],
            actionDescription: `download ${url} to ${script} and run it with ${shell} -File ${args.join(" ")}`.trimEnd(),
            action: async (runner) => {
              await downloadVerified(url, script, {});
              const r = await runner.exec({ argv: [shell, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...args], unsetEnv: ["PSModulePath"] });
              if (r.code !== 0) throw new Error(`Installer for ${id} exited with ${r.code}: ${(r.stderr || r.stdout).trim().split("\n").slice(-3).join(" ")}`);
            },
          },
        ];
      }
      if (entry.checksum === "manifest-sha512") {
        return [
          {
            id,
            description: `Install ${item.name} from manifest ${url} (checksum: manifest-sha512)`,
            commands: [],
            actionDescription: `fetch ${url}, verify payload SHA-512, install ~/.local/bin/agy and run agy install ${args.join(" ")}`.trimEnd(),
            action: async (runner) => {
              await installFromManifest(runner, url, args, home, system);
            },
          },
        ];
      }
      if (entry.path) {
        const dest = expandHome(entry.path, home);
        const digestUrl = entry.checksum?.startsWith("https://") ? entry.checksum : undefined;
        return [
          {
            id,
            description: `Download the official launcher ${url} to ${entry.path}${entry.checksum && entry.checksum !== "none-official" ? ` (checksum: ${entry.checksum})` : ""}`,
            commands: [],
            actionDescription: `download ${url} to ${dest}${digestUrl ? `, verify it with ${digestUrl} (${entry.checksumAlgorithm ?? "sha256"})` : ""} and mark it executable (no login during install)`,
            action: async () => {
              await downloadVerified(url, dest, { digestUrl, algorithm: entry.checksumAlgorithm }, 0o755);
            },
          },
        ];
      }
      const tmp = join(home, ".setupvibe", "tmp", `${id}-installer`);
      const interpreter = entry.interpreter ?? "bash";
      const digestUrl = entry.checksum?.startsWith("https://") ? entry.checksum : undefined;
      return [
        {
          id,
          description: `Run the official installer ${url}${entry.checksum && entry.checksum !== "none-official" ? ` (checksum: ${entry.checksum})` : ""}`,
          commands: [],
          actionDescription: `download ${url} to ${tmp}${digestUrl ? `, verify it with ${digestUrl} (${entry.checksumAlgorithm ?? "sha256"})` : ""} and run it with ${interpreter} ${args.join(" ")}`.trimEnd(),
          action: async (runner) => {
            await downloadVerified(url, tmp, { digestUrl, algorithm: entry.checksumAlgorithm }, 0o755);
            // The interpreter can be a mise tool installed in this same run
            // (php for Composer), so ~/.local/bin and the mise shims come first.
            const path = userPath(home);
            const exe = Bun.which(interpreter, { PATH: path }) ?? interpreter;
            const r = await runner.exec({ argv: [exe, tmp, ...args], env: { PATH: path } });
            if (r.code !== 0) throw new Error(`Installer for ${id} exited with ${r.code}: ${r.stderr.trim().split("\n").pop()}`);
          },
        },
      ];
    }
  }
}

/**
 * PATH saved in the Windows registry (user, then machine). Installers such as
 * Codex's add their folder there, and the running process does not see it
 * until a new session starts.
 */
export function registryPath(): string {
  if (process.platform !== "win32") return "";
  const read = (key: string) => {
    const out = Bun.spawnSync(["reg", "query", key, "/v", "Path"], { stdout: "pipe", stderr: "ignore" }).stdout.toString();
    const match = out.match(/Path\s+REG_(?:EXPAND_)?SZ\s+(.+)/i);
    return (match?.[1] ?? "").trim().replace(/%([^%]+)%/g, (_m, name: string) => process.env[name] ?? `%${name}%`);
  };
  return [read("HKCU\\Environment"), read("HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment")].filter(Boolean).join(";");
}

/**
 * Comando que confere um item a partir de `verify.command`, executado por um shell.
 * No Windows, o comando vai entre aspas para `cmd /d /s /c` com argumentos literais:
 * o `/s` remove só o primeiro e o último par, e as aspas internas chegam intactas.
 * Passa `MISE_LOCKFILE=false` (como `miseEnv` e `resolveMiseInstallDir`) para que
 * `mise where` em itens `pipx:` e `npm:` (ex.: `cronboard`, `agentlytics`) continue
 * encontrando a instalação depois que `mise-lock` gera `~/.config/mise/mise.lock`.
 */
export function verifyCmd(item: Item, home = homedir(), windows = process.platform === "win32"): Cmd {
  const sep = windows ? ";" : ":";
  const path = [join(home, ".local", "bin"), miseShims(home, windows), process.env.PATH ?? process.env.Path ?? "", ...(windows ? [registryPath()] : [])].filter(Boolean).join(sep);
  const command = withVersion(item.verify.command, item);
  return windows
    ? { argv: ["cmd", "/d", "/s", "/c", `"${command}"`], verbatim: true, env: { PATH: path, Path: path, MISE_LOCKFILE: "false" } }
    : { argv: ["sh", "-c", command], env: { PATH: path, MISE_LOCKFILE: "false" } };
}

/** True when an item's verify output satisfies `verify.expect`. */
export function verifyOutputMatches(item: Item, output: string): boolean {
  const expect = item.verify.expect;
  if (!expect) return true;
  if (expect.startsWith("^")) return new RegExp(expect, "m").test(output);
  if (expect.startsWith(">=")) {
    const found = output.match(/\d+(\.\d+)+/)?.[0];
    if (!found) return false;
    const want = expect.slice(2).split(".").map(Number);
    const have = found.split(".").map(Number);
    for (let i = 0; i < Math.max(want.length, have.length); i++) {
      const d = (have[i] ?? 0) - (want[i] ?? 0);
      if (d !== 0) return d > 0;
    }
    return true;
  }
  return output.includes(expect);
}

/** True when `system` uses APT. */
export function usesApt(system: System): boolean {
  return DEBIAN_FAMILY.includes(system);
}

/** True when `system` installs with pacman (Arch family and Omarchy). */
export function usesPacman(system: System): boolean {
  return ARCH_FAMILY.includes(system);
}
