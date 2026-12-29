/**
 * Item-specific post-install steps and manifest installer (spec 0062).
 *
 * - `ansibleEnvStep` (#69): exposes ansible-core executables in `~/.local/bin`
 *   and injects `docker[ssh]` and `requests` into the pipx venv.
 * - `rustscanExtractStep` (#70): extracts the nested `.tar.gz` left behind by
 *   mise's `.tar.gz.zip` unpacking and links `~/.local/bin/rustscan`.
 * - `agentlyticsNativeStep` (#71): runs `prebuild-install` for `better-sqlite3`
 *   when mise's npm backend skipped lifecycle scripts.
 * - `installFromManifest` (#72): resolves the Antigravity JSON manifest,
 *   verifies SHA-512, extracts/installs `~/.local/bin/agy` and runs `agy install`.
 */
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readSync,
  readdirSync,
  readlinkSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
  closeSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import type { Item, System } from "../inventory.ts";
import type { Runner, Step } from "../exec/runner.ts";
import { verify } from "../state/checksum.ts";
import { fetchWithRetries, miseCmd, miseShims, omarchyMiseEnv } from "./methods.ts";

/**
 * Calibre executables shipped by the Arch Linux `calibre` package under
 * `/usr/bin` with `#!/usr/bin/env python3`, which break when mise puts its own
 * Python ahead of `/usr/bin` on PATH.
 */
export const CALIBRE_TOOLS = [
  "calibre",
  "calibre-complete",
  "calibre-customize",
  "calibre-debug",
  "calibre-parallel",
  "calibre-server",
  "calibre-smtp",
  "calibredb",
  "ebook-convert",
  "ebook-device",
  "ebook-edit",
  "ebook-meta",
  "ebook-polish",
  "ebook-viewer",
  "fetch-ebook-metadata",
  "lrf2lrs",
  "lrfviewer",
  "lrs2lrf",
  "markdown-calibre",
  "web2disk",
] as const;

const ENV_PYTHON_SHEBANG = /^#!\s*\/usr\/bin\/env\s+python3?\b/;

/** Marker comment embedded in managed `~/.local/bin` wrappers for an item. */
export function systemPythonWrapperMarker(itemId: string): string {
  return `# Managed by SetupVibe: system-python-wrapper (${itemId})`;
}

function shSingleQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function readFirstLine(filePath: string): string {
  try {
    const fd = openSync(filePath, "r");
    try {
      const buf = Buffer.alloc(160);
      const n = readSync(fd, buf, 0, buf.length, 0);
      return buf.toString("utf8", 0, n).split(/\r?\n/, 1)[0] ?? "";
    } finally {
      closeSync(fd);
    }
  } catch {
    return "";
  }
}

/** True when `filePath` starts with a `#!/usr/bin/env python` or `python3` shebang. */
export function usesEnvPythonShebang(filePath: string): boolean {
  return ENV_PYTHON_SHEBANG.test(readFirstLine(filePath));
}

/**
 * Writes managed `~/.local/bin/<tool>` wrappers that invoke `<target>` through
 * the system Python (`/usr/bin/python3`), so distro Python packages whose
 * shebang uses `/usr/bin/env python3` keep working when mise places its own
 * Python first on PATH.
 *
 * Only targets that exist and use a `/usr/bin/env python[3]` shebang are
 * wrapped. Existing regular files without SetupVibe's marker and symlinks are
 * preserved untouched and reported via `warn`.
 */
export function writeSystemPythonWrappers(
  home: string,
  itemId: string,
  tools: readonly string[],
  opts: {
    usrBin?: string;
    systemPython?: string;
    warn?: (message: string) => void;
  } = {},
): { written: string[]; skipped: string[]; warnings: string[] } {
  const usrBin = opts.usrBin ?? "/usr/bin";
  const systemPython = opts.systemPython ?? (existsSync("/usr/bin/python3") ? "/usr/bin/python3" : "/usr/bin/python");
  const warn = opts.warn ?? ((msg: string) => { process.stderr.write(`! ${msg}\n`); });
  const marker = systemPythonWrapperMarker(itemId);
  const binDir = localBinPath(home);

  const written: string[] = [];
  const skipped: string[] = [];
  const warnings: string[] = [];

  for (const tool of tools) {
    const target = join(usrBin, tool);
    if (!existsSync(target) || !usesEnvPythonShebang(target)) {
      skipped.push(tool);
      continue;
    }

    const dest = join(binDir, tool);
    let canWrite = true;
    try {
      const stat = lstatSync(dest);
      if (!stat.isFile() || !readFileSync(dest, "utf8").includes(marker)) {
        const warning = `Skipping wrapper ${dest}: existing file is not managed by SetupVibe; preserving it.`;
        warn(warning);
        warnings.push(warning);
        canWrite = false;
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }

    if (!canWrite) {
      skipped.push(tool);
      continue;
    }

    mkdirSync(binDir, { recursive: true });
    const script = [
      "#!/bin/sh",
      marker,
      `exec ${shSingleQuote(systemPython)} ${shSingleQuote(target)} "$@"`,
      "",
    ].join("\n");
    writeFileSync(dest, script, { mode: 0o755 });
    chmodSync(dest, 0o755);
    written.push(tool);
  }

  return { written, skipped, warnings };
}

/**
 * Removes managed `~/.local/bin/<tool>` wrappers belonging to `itemId`.
 * Regular files without that item's marker and symlinks are never touched.
 */
export function removeSystemPythonWrappers(
  home: string,
  itemId: string,
  tools: readonly string[],
): string[] {
  const marker = systemPythonWrapperMarker(itemId);
  const binDir = localBinPath(home);
  const removed: string[] = [];

  for (const tool of tools) {
    const dest = join(binDir, tool);
    try {
      const stat = lstatSync(dest);
      if (!stat.isFile()) continue;
      if (!readFileSync(dest, "utf8").includes(marker)) continue;
      unlinkSync(dest);
      removed.push(tool);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }

  return removed;
}

/**
 * Post-install step for `calibre` on Arch Linux: wraps `/usr/bin/<tool>`
 * executables that use `#!/usr/bin/env python3` in `~/.local/bin/<tool>` so
 * they execute with `/usr/bin/python3` even when mise's Python is on PATH.
 */
export function calibreSystemPythonStep(
  home: string,
  opts?: { usrBin?: string; systemPython?: string; warn?: (message: string) => void },
): Step {
  return {
    id: "calibre:python-wrappers",
    description: "Wrap Calibre executables in ~/.local/bin to run with the system Python",
    commands: [],
    actionDescription: "write managed ~/.local/bin wrappers for Calibre executables using /usr/bin/python3, preserving existing non-SetupVibe files",
    action: async () => {
      writeSystemPythonWrappers(home, "calibre", CALIBRE_TOOLS, opts);
    },
  };
}

function localBinPath(home: string): string {
  return join(home, ".local", "bin");
}

function miseDataDir(home: string, system: System): string {
  if (system === "omarchy") return join(home, ".setupvibe", "omarchy", "mise");
  return process.env.MISE_DATA_DIR || join(home, ".local", "share", "mise");
}

function toolPathEnv(home: string): Record<string, string> {
  const path = [localBinPath(home), miseShims(home, false), process.env.PATH ?? ""].filter(Boolean).join(":");
  return { PATH: path };
}

function forceSymlink(target: string, linkPath: string): void {
  mkdirSync(dirname(linkPath), { recursive: true });
  try {
    unlinkSync(linkPath);
  } catch {
    // Link did not exist yet.
  }
  symlinkSync(target, linkPath);
}

/**
 * Links `target` into `~/.local/bin/<name>`, replacing only an existing
 * symlink. A regular file (or directory) at the destination is preserved
 * untouched and reported via `warn` (spec 0080, FR-003).
 */
export function linkIntoLocalBin(
  target: string,
  name: string,
  home: string,
  warn: (message: string) => void = (msg) => {
    process.stderr.write(`! ${msg}\n`);
  },
): { linked: boolean; linkPath: string; warning?: string } {
  const binDir = localBinPath(home);
  const linkPath = join(binDir, name);
  mkdirSync(binDir, { recursive: true });
  try {
    const stat = lstatSync(linkPath);
    if (!stat.isSymbolicLink()) {
      const warning = `Skipping link ${linkPath}: existing file is not a symlink; preserving it.`;
      warn(warning);
      return { linked: false, linkPath, warning };
    }
    unlinkSync(linkPath);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  symlinkSync(target, linkPath);
  return { linked: true, linkPath };
}

/**
 * Removes symlinks in `~/.local/bin` whose target resolves inside one of
 * `allowedBases`. Regular files and symlinks pointing elsewhere are never
 * touched (spec 0080, FR-010).
 */
export function unlinkManagedLocalBins(home: string, names: string[], allowedBases: string[]): void {
  const absBases = allowedBases.map((b) => resolve(b));
  for (const name of names) {
    const linkPath = join(home, ".local", "bin", name);
    try {
      const stat = lstatSync(linkPath);
      if (!stat.isSymbolicLink()) continue;
      const target = resolve(dirname(linkPath), readlinkSync(linkPath));
      if (absBases.some((base) => target === base || target.startsWith(base + sep))) {
        unlinkSync(linkPath);
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
}

/**
 * Step that removes managed `~/.local/bin` symlinks for an Omarchy item when
 * `omarchy.exposePhp` is disabled (spec 0080).
 */
export function omarchyUnlinkStep(
  id: string,
  programs: string[],
  allowedBases: string[],
  home: string,
): Step {
  const bases = [...new Set(allowedBases)];
  return {
    id: `${id}:unlink`,
    description: `Remove managed ~/.local/bin links for ${programs.join(", ")}`,
    commands: [],
    actionDescription: `remove ~/.local/bin/${programs.join(", ")} symlinks pointing into ${bases.join(" or ")}`,
    action: async () => {
      unlinkManagedLocalBins(home, programs, bases);
    },
  };
}

function miseFallbackSlug(spec: string): string {
  const withoutOptions = spec.replace(/\[[^\]]*\]/g, "");
  const scopeAt = withoutOptions.indexOf(":@") + 1;
  const lastAt = withoutOptions.lastIndexOf("@");
  const base = lastAt > 0 && lastAt !== scopeAt && !withoutOptions.slice(lastAt).includes("/")
    ? withoutOptions.slice(0, lastAt)
    : withoutOptions;
  return base.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Post-install step for Omarchy mise items (spec 0080, FR-001/FR-002):
 * resolves the isolated mise install directory with `mise where` and links
 * each program into `~/.local/bin`, searching `bin/<p>`, `<p>` and
 * `node_modules/.bin/<p>` in order.
 */
export function omarchyLinkStep(
  item: Pick<Item, "id" | "version">,
  spec: string,
  home: string,
  programs: string[],
  warn?: (message: string) => void,
): Step {
  const v = item.version.replace(/^v/, "");
  return {
    id: `${item.id}:link`,
    description: `Link ${programs.join(", ")} into ~/.local/bin`,
    commands: [],
    actionDescription: `link ${programs.join(", ")} from SetupVibe's Omarchy mise directory into ~/.local/bin`,
    action: async (runner) => {
      const installDir = await resolveMiseInstallDir(runner, home, "omarchy", spec, miseFallbackSlug(spec), v);
      for (const program of programs) {
        const candidates = [
          join(installDir, "bin", program),
          join(installDir, program),
          join(installDir, "node_modules", ".bin", program),
        ];
        const found = candidates.find((p) => existsSync(p));
        if (!found) {
          throw new Error(`Executable "${program}" not found for ${item.id} (tried: ${candidates.join(", ")}).`);
        }
        linkIntoLocalBin(found, program, home, warn);
      }
    },
  };
}

/**
 * Post-install step for Omarchy Composer global packages (spec 0080, FR-002):
 * links the executable from `$COMPOSER_HOME/vendor/bin` (default
 * `~/.config/composer/vendor/bin`) into `~/.local/bin`.
 */
export function omarchyComposerLinkStep(
  id: string,
  program: string,
  home: string,
  env: Record<string, string | undefined> = process.env,
  warn?: (message: string) => void,
): Step {
  const composerHome = env.COMPOSER_HOME || join(home, ".config", "composer");
  const target = join(composerHome, "vendor", "bin", program);
  return {
    id: `${id}:link`,
    description: `Link ${program} into ~/.local/bin`,
    commands: [],
    actionDescription: `link ${target} into ~/.local/bin/${program}`,
    action: async () => {
      if (!existsSync(target)) {
        throw new Error(`Executable "${program}" not found at ${target}.`);
      }
      linkIntoLocalBin(target, program, home, warn);
    },
  };
}

async function resolveMiseInstallDir(
  runner: Runner,
  home: string,
  system: System,
  spec: string,
  fallbackSlug: string,
  version: string,
): Promise<string> {
  const mise = system === "omarchy" ? "mise" : miseCmd(home, system);
  const env = system === "omarchy" ? omarchyMiseEnv(home) : { MISE_LOCKFILE: "false" };
  const where = await runner.exec({ argv: [mise, "where", spec], env });
  const dir = where.code === 0 ? where.stdout.trim() : "";
  if (dir && existsSync(dir)) return dir;
  return join(miseDataDir(home, system), "installs", fallbackSlug, version);
}

/**
 * Post-install step for `ansible` (#69):
 * 1. Rebuilds an Ansible that does not start: mise keeps an installed version
 *    as it is, even one made with a Python that this Ansible does not support.
 * 2. Injects `docker[ssh]` and `requests` into the pipx venv via `uv pip install`.
 * 3. Links `ansible*` executables from the venv into `~/.local/bin`.
 */
export function ansibleEnvStep(home: string, system: System, version: string, env: Record<string, string> = {}): Step {
  const v = version.replace(/^v/, "");
  return {
    id: "ansible:env",
    description: "Expose ansible executables in ~/.local/bin and install docker[ssh] and requests",
    commands: [],
    actionDescription: "inject docker[ssh] and requests into the ansible venv and symlink ansible* commands into ~/.local/bin",
    action: async (runner) => {
      const installDir = await resolveMiseInstallDir(runner, home, system, `pipx:ansible@${v}`, "pipx-ansible", v);
      const venvDir = existsSync(join(installDir, "ansible", "bin")) ? join(installDir, "ansible") : installDir;
      const venvBin = join(venvDir, "bin");
      if (!existsSync(venvBin)) {
        throw new Error(`Ansible venv bin directory not found at ${venvBin}.`);
      }

      const mise = system === "omarchy" ? "mise" : miseCmd(home, system);
      const ansible = join(venvBin, "ansible");
      const start = () => runner.exec({ argv: [ansible, "--version"], env: toolPathEnv(home) });
      if (existsSync(ansible) && (await start()).code !== 0) {
        const rebuilt = await runner.exec({ argv: [mise, "install", "--force", "--yes", `pipx:ansible@${v}`], env });
        const again = rebuilt.code === 0 ? await start() : rebuilt;
        if (again.code !== 0) throw new Error(`The installed Ansible does not start, and installing it again did not help: ${(again.stderr || again.stdout).trim().split("\n").at(-1)}`);
      }

      const python = join(venvBin, "python");
      if (existsSync(python)) {
        const uvRes = await runner.exec({
          argv: [mise, "exec", "--", "uv", "pip", "install", "--python", python, "docker[ssh]", "requests"],
          env: toolPathEnv(home),
        });
        if (uvRes.code !== 0) {
          throw new Error(`Failed to install ansible extras (docker[ssh], requests): ${(uvRes.stderr || uvRes.stdout).trim()}`);
        }
      }

      const binDir = localBinPath(home);
      mkdirSync(binDir, { recursive: true });
      for (const name of readdirSync(venvBin)) {
        if (!name.startsWith("ansible")) continue;
        forceSymlink(join(venvBin, name), join(binDir, name));
      }
    },
  };
}

function isGzipFile(path: string): boolean {
  try {
    const fd = openSync(path, "r");
    try {
      const header = Buffer.alloc(2);
      const n = readSync(fd, header, 0, 2, 0);
      return n === 2 && header[0] === 0x1f && header[1] === 0x8b;
    } finally {
      closeSync(fd);
    }
  } catch {
    return false;
  }
}

/**
 * Post-install step for `rustscan` (#70):
 * Extracts the nested `.tar.gz` archive when mise unpacked only the outer `.zip`,
 * places the real `rustscan` binary in the install folder and symlinks it into `~/.local/bin/rustscan`.
 */
export function rustscanExtractStep(home: string, system: System, version: string): Step {
  const v = version.replace(/^v/, "");
  return {
    id: "rustscan:extract",
    description: "Extract the nested rustscan archive and link ~/.local/bin/rustscan",
    commands: [],
    actionDescription: "extract rustscan from the nested .tar.gz if needed and link ~/.local/bin/rustscan",
    action: async (runner) => {
      const installDir = await resolveMiseInstallDir(
        runner,
        home,
        system,
        `github:bee-san/RustScan@${v}`,
        "github-bee-san-rust-scan",
        v,
      );
      if (!existsSync(installDir)) {
        throw new Error(`RustScan install directory not found at ${installDir}.`);
      }

      const targetBin = join(installDir, "rustscan");
      if (!existsSync(targetBin) || isGzipFile(targetBin)) {
        const entries = readdirSync(installDir);
        const gzName = entries.find((name) => isGzipFile(join(installDir, name)));
        if (!gzName) {
          if (!existsSync(targetBin)) {
            throw new Error(`RustScan binary or gzip archive not found in ${installDir}.`);
          }
        } else {
          const tmpBase = join(home, ".setupvibe", "tmp");
          mkdirSync(tmpBase, { recursive: true });
          const extractDir = mkdtempSync(join(tmpBase, "rustscan-"));
          try {
            const tarRes = await runner.exec({ argv: ["tar", "-xzf", join(installDir, gzName), "-C", extractDir] });
            if (tarRes.code !== 0) {
              throw new Error(`Failed to extract ${gzName}: ${(tarRes.stderr || tarRes.stdout).trim()}`);
            }
            const extracted = join(extractDir, "rustscan");
            if (!existsSync(extracted)) {
              throw new Error(`Archive ${gzName} did not contain a rustscan executable.`);
            }
            copyFileSync(extracted, targetBin);
            chmodSync(targetBin, 0o755);
          } finally {
            rmSync(extractDir, { recursive: true, force: true });
          }
        }
      }

      forceSymlink(targetBin, join(localBinPath(home), "rustscan"));
    },
  };
}

function findDirByPrefix(baseDir: string, prefix: string, suffix: string): string | undefined {
  if (!existsSync(baseDir)) return undefined;
  for (const name of readdirSync(baseDir)) {
    if (name.startsWith(prefix)) {
      const candidate = join(baseDir, name, suffix);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

/**
 * Post-install step for `agentlytics` (#71):
 * Ensures `better-sqlite3` has its native `better_sqlite3.node` binding by
 * running `prebuild-install` when missing.
 */
export function agentlyticsNativeStep(home: string, system: System, version: string): Step {
  const v = version.replace(/^v/, "");
  return {
    id: "agentlytics:native",
    description: "Ensure better-sqlite3 native binding for Agentlytics",
    commands: [],
    actionDescription: "download or build better_sqlite3.node for agentlytics when missing",
    action: async (runner) => {
      const installDir = await resolveMiseInstallDir(runner, home, system, `npm:agentlytics@${v}`, "npm-agentlytics", v);
      const miseNm = join(installDir, "node_modules", ".mise");
      const sqliteDir =
        findDirByPrefix(miseNm, "better-sqlite3@", join("node_modules", "better-sqlite3")) ??
        (existsSync(join(installDir, "node_modules", "better-sqlite3")) ? join(installDir, "node_modules", "better-sqlite3") : undefined) ??
        (existsSync(join(installDir, "lib", "node_modules", "agentlytics", "node_modules", "better-sqlite3"))
          ? join(installDir, "lib", "node_modules", "agentlytics", "node_modules", "better-sqlite3")
          : undefined);

      if (!sqliteDir) return;
      if (existsSync(join(sqliteDir, "build", "Release", "better_sqlite3.node"))) return;

      const prebuildBin =
        findDirByPrefix(miseNm, "prebuild-install@", join("node_modules", "prebuild-install", "bin.js")) ??
        (existsSync(join(installDir, "node_modules", "prebuild-install", "bin.js"))
          ? join(installDir, "node_modules", "prebuild-install", "bin.js")
          : undefined);

      const env = toolPathEnv(home);
      const res = prebuildBin
        ? await runner.exec({ argv: ["sh", "-c", 'cd "$1" && shift && exec "$@"', "_", sqliteDir, "node", prebuildBin], env })
        : await runner.exec({ argv: ["sh", "-c", 'cd "$1" && shift && exec "$@"', "_", sqliteDir, "npm", "rebuild", "better-sqlite3"], env });
      if (res.code !== 0) {
        throw new Error(`Failed to prepare better-sqlite3 native binding: ${(res.stderr || res.stdout).trim()}`);
      }
    },
  };
}

interface ManifestPayload {
  version?: string;
  url?: string;
  sha512?: string;
}

function isAllowedManifestPayloadUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://127.0.0.1:") || url.startsWith("http://localhost:");
}

/**
 * Installs a CLI (such as Antigravity `agy`) from a JSON manifest with a
 * SHA-512 verified payload (#72).
 */
export async function installFromManifest(
  runner: Runner,
  manifestUrl: string,
  args: string[],
  home: string,
  system: System,
): Promise<void> {
  const manifestRes = await fetchWithRetries(manifestUrl, 30_000);
  const manifest = (await manifestRes.json()) as ManifestPayload;
  if (!manifest.url || !isAllowedManifestPayloadUrl(manifest.url)) {
    throw new Error(`Manifest ${manifestUrl} has an invalid payload URL: ${manifest.url ?? "missing"}`);
  }
  if (!manifest.sha512 || !/^[0-9a-fA-F]{128}$/.test(manifest.sha512)) {
    throw new Error(`Manifest ${manifestUrl} is missing a valid sha512 checksum.`);
  }

  const payloadRes = await fetchWithRetries(manifest.url, 120_000);
  const payload = new Uint8Array(await payloadRes.arrayBuffer());
  verify(payload, manifest.sha512, "sha512", manifest.url);

  const tmpBase = join(home, ".setupvibe", "tmp");
  mkdirSync(tmpBase, { recursive: true });
  const workDir = mkdtempSync(join(tmpBase, "antigravity-"));
  const targetBin = join(localBinPath(home), "agy");

  try {
    mkdirSync(localBinPath(home), { recursive: true });
    if (manifest.url.includes(".tar.gz")) {
      const tarFile = join(workDir, "agy.tar.gz");
      writeFileSync(tarFile, payload);
      const tarRes = await runner.exec({ argv: ["tar", "-xzf", tarFile, "-C", workDir, "antigravity"] });
      if (tarRes.code !== 0) {
        throw new Error(`Failed to extract Antigravity archive: ${(tarRes.stderr || tarRes.stdout).trim()}`);
      }
      copyFileSync(join(workDir, "antigravity"), targetBin);
    } else {
      writeFileSync(targetBin, payload);
    }
    chmodSync(targetBin, 0o755);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  if (system === "macos") {
    await runner.exec({ argv: ["xattr", "-d", "com.apple.quarantine", targetBin], optional: true });
  }

  const installRes = await runner.exec({
    argv: [targetBin, "install", ...args],
    env: toolPathEnv(home),
  });
  if (installRes.code !== 0) {
    throw new Error(`Antigravity install exited with ${installRes.code}: ${(installRes.stderr || installRes.stdout).trim()}`);
  }
}
