/**
 * Logic behind the maintenance commands: doctor findings and fixes, config
 * export, upgrade asset selection, the support report, self uninstall and
 * ssh copy-id. Kept free of I/O where possible so it can be tested.
 *
 * Spec sections 8, 10, 16 and 17.
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "../system/home.ts";
import { basename, join, win32 } from "node:path";
import type { Inventory, Item } from "../inventory.ts";
import { omarchyExposePhpEnabled } from "../core/config/settings.ts";
import type { InitRecord } from "../init/plan.ts";
import { missingPrerequisites } from "../init/plan.ts";
import type { SelectedItem } from "./inventory-ops.ts";
import type { Step } from "../exec/runner.ts";
import { BLOCK_START, dropBlock } from "../shell/config.ts";
import { maskSecrets } from "../state/log.ts";
import type { AptConflict } from "../install/apt.ts";

export type Level = "ok" | "warn" | "fail";

export interface Finding {
  id: string;
  level: Level;
  text: string;
  /** Command that fixes it. */
  fix?: string;
  /** `doctor --fix` may apply this fix on its own. */
  safe?: boolean;
  /** Variable parts of the text (lists, paths), for translated interfaces. */
  params?: Record<string, string>;
}

/** Leftovers of SetupVibe 1 that duplicate what SetupVibe 2 manages through mise (spec section 16). */
export function legacyFindings(exists: (p: string) => boolean, home = homedir()): Finding[] {
  const checks: [string, string, string][] = [
    ["legacy-go", join(home, ".local", "go"), "Go from SetupVibe 1 in ~/.local/go; SetupVibe 2 installs Go with mise. Remove it after installing: rm -rf ~/.local/go"],
    ["legacy-rbenv", join(home, ".rbenv"), "rbenv from SetupVibe 1; SetupVibe 2 installs Ruby with mise. Remove it after installing: rm -rf ~/.rbenv"],
    ["legacy-linuxbrew", "/home/linuxbrew/.linuxbrew", "Linuxbrew from SetupVibe 1; SetupVibe 2 installs terminal tools with mise on Linux."],
    ["legacy-npm-global", join(home, ".npm-global"), "Global npm packages from SetupVibe 1 in ~/.npm-global; SetupVibe 2 installs the AI CLIs with mise."],
    ["legacy-nodesource", "/etc/apt/sources.list.d/nodesource.list", "NodeSource repository from SetupVibe 1; SetupVibe 2 installs Node with mise."],
  ];
  return checks.filter(([, path]) => exists(path)).map(([id, , text]) => ({ id, level: "warn" as const, text }));
}

/** PHP installed by mise whose GD lacks some of JPEG, WebP and FreeType (spec 0022). */
export interface PhpGdState {
  version: string;
  missing: string[];
}

/** Finding for a PHP build with incomplete GD; `doctor --fix` rebuilds it. */
export function phpGdFinding(state: PhpGdState): Finding {
  const list = state.missing.join(", ");
  return {
    id: "php-gd",
    level: "warn",
    text: `PHP ${state.version} was built without ${list} in GD`,
    params: { version: state.version, list },
    fix: "setupvibe doctor --fix",
    safe: true,
  };
}

const NON_PROGRAM_CHECKS = new Set([
  "test",
  "sh",
  "bash",
  "command",
  "[",
  "pacman",
  "fc-list",
  "systemctl",
  "docker",
  "loginctl",
  "swapon",
  "timedatectl",
  "wsl",
  "ufw",
  "fail2ban-client",
  "pkg-config",
]);

/** Program name expected in PATH for an installed Omarchy item (spec 0080, FR-004). */
export function omarchyCheckProgram(item: Item): string | undefined {
  if (item.category === "promovaweb") return item.id;
  if (item.id === "php") return "php";
  if (item.id === "composer") return "composer";
  if (item.id === "laravel-installer") return "laravel";
  if (item.id === "pnpm") return "pnpm";
  if (item.id === "go") return "go";
  if (item.id === "python") return "python";
  if (item.id === "uv") return "uv";
  const cmd = item.verify.command.trim();
  const miseExecMatch = cmd.match(/\bmise\s+exec\b[^]*?--\s+([^\s]+)/);
  if (miseExecMatch?.[1]) return miseExecMatch[1];
  const first = cmd.split(/\s+/)[0];
  if (!first || NON_PROGRAM_CHECKS.has(first) || first.includes("=") || /^[({$"]/.test(first)) return undefined;
  return first.includes("/") ? basename(first) : first;
}

/** SetupVibe findings for doctor. */
export function setupvibeFindings(input: {
  inventory: Inventory;
  supported: string | undefined;
  init: InitRecord | undefined;
  selection: SelectedItem[];
  home?: string;
  path?: string;
  exists?: (p: string) => boolean;
  rcHasBlock: boolean;
  /** Detected variant, such as desktop-remote. */
  variant?: string;
  /** Path of the other edition binary when both are installed. */
  otherEdition?: string;
  /** Docker containers publishing a port on every interface, as "name ports". */
  exposedContainers?: string[];
  /** Selected tools whose command resolves to another manager first. */
  elsewhere?: Array<{ id: string; path: string }>;
  /** A restart is pending (reboot-required on Linux, registry keys on Windows). */
  rebootPending?: boolean;
  /** Windows with the WSL base selected: explain the Hyper-V firewall. */
  wslOnWindows?: boolean;
  /** SetupVibe 1 traces not migrated yet. */
  v1Traces?: string[];
  /** Windows component store finding (windows-health.ts). */
  windowsHealth?: Finding;
  /** SetupVibe aliases skipped because a command has the same name. */
  skippedAliases?: Array<{ name: string; path: string }>;
  /** Installed PHP with incomplete GD; only set when something is missing. */
  phpGd?: PhpGdState;
  /** True when the diagnostic runs inside the systemd service process (spec 0064, #74). */
  inService?: boolean;
  /** Conflicting APT sources where a SetupVibe-managed file collides with an external source (spec 0063, #73). */
  aptConflicts?: AptConflict[];
  /** Executable lookup on PATH, injectable in tests (spec 0080, FR-004). */
  which?: (cmd: string) => string | null;
  /** Whether `omarchy.exposePhp` is enabled, injectable in tests (spec 0080, FR-004). */
  exposePhp?: boolean;
  /** True when Docker is installed on linux, remote or server, but Docker Swarm is not active (spec 0084). */
  swarmInactive?: boolean;
  /** True on remote or server when Portainer is installed, but the DOCKER-USER 9443 rule is missing (spec 0084). */
  portainerFirewallMissing?: boolean;
}): Finding[] {
  const home = input.home ?? homedir();
  const exists = input.exists ?? existsSync;
  const out: Finding[] = [];
  out.push(input.supported ? { id: "system", level: "fail", text: input.supported } : { id: "system", level: "ok", text: `system supported${input.variant ? ` (variant ${input.variant})` : ""}`, params: { variant: input.variant ?? "-" } });
  if (input.otherEdition) out.push({ id: "edition", level: "warn", text: `both editions are installed; the other one is at ${input.otherEdition}`, params: { path: input.otherEdition }, fix: "keep one edition per machine: run self uninstall on the one you do not use" });
  if (input.exposedContainers?.length) out.push({ id: "docker-exposed", level: "warn", text: `containers publish ports on every interface: ${input.exposedContainers.join("; ")}`, params: { list: input.exposedContainers.join("; ") }, fix: "publish on 127.0.0.1 (-p 127.0.0.1:PORT:PORT) and reach them through SSH or Tailscale" });
  if (input.swarmInactive) {
    out.push({
      id: "docker-swarm",
      level: "warn",
      text: "Docker is installed, but Docker Swarm is inactive",
      fix: "setupvibe install docker",
    });
  }
  if (input.portainerFirewallMissing) {
    out.push({
      id: "portainer-firewall",
      level: "warn",
      text: "Portainer is installed, but the DOCKER-USER firewall rule restricting port 9443 to tailscale0 is missing",
      fix: "setupvibe install portainer --force",
    });
  }
  if (input.windowsHealth) out.push(input.windowsHealth);
  if (input.skippedAliases?.length) out.push({ id: "aliases-skipped", level: "warn", text: `aliases not defined because a command has the same name: ${input.skippedAliases.map((a) => `${a.name} (${a.path})`).join(", ")}`, params: { list: input.skippedAliases.map((a) => `${a.name} (${a.path})`).join(", ") }, fix: "define your own alias with another name in ~/.zshrc.local" });
  if (input.v1Traces?.length) out.push({ id: "v1", level: "warn", text: `SetupVibe 1 found: ${input.v1Traces.join("; ")}`, params: { list: input.v1Traces.map((x) => x.replace(/ from SetupVibe 1$/, "")).join("; ") }, fix: "setupvibe migrate --dry-run, then setupvibe migrate" });
  if (input.rebootPending) out.push({ id: "reboot", level: "warn", text: "a restart is pending", fix: "restart, then run auto again; auto --reboot does both" });
  if (input.wslOnWindows) out.push({ id: "wsl-firewall", level: "warn", text: "the Hyper-V firewall blocks inbound connections to WSL; SetupVibe keeps that default", fix: "open only the port you need: New-NetFirewallHyperVRule -Name <name> -DisplayName <name> -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts <port>" });
  for (const e of input.elsewhere ?? []) out.push({ id: `other-${e.id}`, level: "warn", text: `${e.id}: the command in PATH comes from ${e.path}, not from mise`, params: { id: e.id, path: e.path }, fix: "remove the other copy or put the mise shims first in PATH" });
  const missing = missingPrerequisites(input.inventory, input.init);
  out.push(missing.length ? { id: "init", level: "fail", text: `prerequisites pending: ${missing.join(", ")}`, params: { list: missing.join(", ") }, fix: "setupvibe init" } : { id: "init", level: "ok", text: "init completed" });
  const phpGd = input.phpGd?.missing.length ? input.phpGd : undefined;
  if (phpGd) out.push(phpGdFinding(phpGd));
  if (input.aptConflicts?.length) {
    const list = input.aptConflicts.map((c) => `${c.managedPath} vs ${c.externalPath}`).join("; ");
    out.push({
      id: "apt-conflicts",
      level: "fail",
      text: `conflicting APT sources (Signed-By): ${list}`,
      params: { list },
      fix: "setupvibe doctor --fix",
      safe: true,
    });
  }
  // install --force keeps an installed PHP; the php-gd finding carries the rebuild instead.
  const failed = input.selection.filter((s) => s.status === "fail" && !(phpGd && s.id === "php")).map((s) => s.id);
  out.push(failed.length ? { id: "items", level: "warn", text: `items failing their check: ${failed.join(", ")}`, params: { list: failed.join(", ") }, fix: `setupvibe install ${failed.join(" ")} --force` } : { id: "items", level: "ok", text: "selected items pass their checks" });
  if (input.inventory.edition === "omarchy") {
    const which = input.which ?? ((cmd: string) => Bun.which(cmd, input.path !== undefined ? { PATH: input.path } : undefined));
    const exposePhp = input.exposePhp ?? omarchyExposePhpEnabled();
    for (const s of input.selection) {
      if (s.status === "fail") continue;
      const item = input.inventory.items.find((i) => i.id === s.id);
      if (!item || item.initOnly) continue;
      const program = omarchyCheckProgram(item);
      if (!program || which(program)) continue;
      const isPhpFamily = item.id === "php" || item.id === "composer" || item.id === "laravel-installer";
      const fix =
        isPhpFamily && !exposePhp
          ? 'setupvibe config set omarchy.exposePhp true (or run with MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec ...)'
          : `setupvibe omarchy install ${item.id === "composer" ? "php" : item.id}`;
      out.push({
        id: `omarchy-path-${item.id}`,
        level: "warn",
        text: `${item.id}: installed, but ${program} is not in PATH`,
        params: { id: item.id, program },
        fix,
      });
    }
  }
  const outdated = input.selection.filter((s) => input.inventory.items.find((i) => i.id === s.id)?.version !== s.version).map((s) => s.id);
  out.push(outdated.length ? { id: "outdated", level: "warn", text: `outdated items: ${outdated.join(", ")}`, params: { list: outdated.join(", ") }, fix: "setupvibe update" } : { id: "outdated", level: "ok", text: "selected items match the inventory" });
  const localBin = join(home, ".local", "bin");
  out.push(exists(localBin) ? { id: "local-bin", level: "ok", text: "~/.local/bin exists" } : { id: "local-bin", level: "warn", text: "~/.local/bin is missing", fix: "mkdir -p ~/.local/bin", safe: true });
  const inPath = (input.path ?? process.env.PATH ?? "").split(":").includes(localBin);
  if (input.init?.done) {
    out.push(input.rcHasBlock ? { id: "shell", level: "ok", text: "shell block present" } : { id: "shell", level: "warn", text: "the SetupVibe shell block is missing", fix: "setupvibe shell apply", safe: true });
    if (input.rcHasBlock && !inPath) {
      out.push(
        input.inService
          ? { id: "path", level: "warn", text: "~/.local/bin is not in the service unit's PATH", fix: "setupvibe service install --yes" }
          : { id: "path", level: "warn", text: "~/.local/bin is not in this shell's PATH yet", fix: "open a new terminal, or run: exec $SHELL -l" },
      );
    }
  }
  return [...out, ...legacyFindings(exists, home)];
}

/** True when a shell rc file already has the SetupVibe block. */
export function hasBlock(text: string): boolean {
  return text.includes(BLOCK_START);
}

/** Content of `config export`: the answers file format read by `auto --config` and `config import`. */
export function exportAnswers(input: { edition: string; user?: string; gitName?: string; gitEmail?: string; selection: SelectedItem[]; timezone?: string; optInOnly?: readonly string[] }) {
  return {
    schemaVersion: 1,
    edition: input.edition,
    ...(input.user ? { user: input.user } : {}),
    ...(input.gitName || input.gitEmail ? { git: { ...(input.gitName ? { name: input.gitName } : {}), ...(input.gitEmail ? { email: input.gitEmail } : {}) } } : {}),
    profile: "none",
    // Spec 0116: an opt-in item never travels in an exported environment.
    only: input.selection.map((s) => s.id).filter((id) => !(input.optInOnly ?? []).includes(id)).sort(),
    ...(input.timezone ? { timezone: input.timezone } : {}),
  };
}

/** Release asset of the running binary. */
export function upgradeAsset(bin: string, platform: string, arch: string): string | undefined {
  const os = platform === "linux" ? "linux" : platform === "darwin" ? "darwin" : platform === "win32" ? "windows" : undefined;
  const a = arch === "x64" ? "x64" : arch === "arm64" ? "arm64" : undefined;
  if (!os || !a) return undefined;
  if (bin === "setupvibe-server" && os !== "linux") return undefined;
  return `${bin}-${os}-${a}${os === "windows" ? ".exe" : ""}`;
}

/** Support report in Markdown, without secrets or environment dumps (spec section 17). */
export function reportMarkdown(input: {
  bin: string;
  version: string;
  system: Record<string, unknown>;
  init: InitRecord | undefined;
  selection: SelectedItem[];
  external: { tool: string; version: string }[];
  findings: Finding[];
  lastRun?: { finishedAt?: string; results?: { id: string; status: string; message?: string }[] };
  logTail: string[];
}): string {
  const lines = [
    `# SetupVibe report`,
    "",
    `- Binary: \`${input.bin} ${input.version}\``,
    `- System: ${String(input.system.name ?? "")} (${String(input.system.system ?? "unsupported")}, ${String(input.system.arch ?? "")}, ${String(input.system.variant ?? "")})`,
    `- init: ${input.init?.done ? `done on ${input.init.at} with ${input.init.version}` : "not done"}`,
    "",
    "## Doctor",
    "",
    ...input.findings.map((f) => `- ${f.level === "ok" ? "✓" : f.level === "warn" ? "!" : "✗"} ${f.text}${f.fix ? ` (fix: \`${f.fix}\`)` : ""}`),
    "",
    "## Selected items",
    "",
    ...(input.selection.length ? input.selection.map((s) => `- ${s.id} ${s.version}${s.status ? ` · ${s.status}` : ""}`) : ["- none"]),
    "",
    "## Apps outside the inventory",
    "",
    ...(input.external.length ? input.external.map((e) => `- ${e.tool}@${e.version}`) : ["- none"]),
  ];
  const failures = input.lastRun?.results?.filter((r) => r.status === "fail") ?? [];
  lines.push("", "## Last run", "", input.lastRun?.finishedAt ? `Finished ${input.lastRun.finishedAt}; ${failures.length} failed step(s).` : "No auto run recorded.");
  for (const f of failures) lines.push(`- ✗ ${f.id}: ${f.message ?? ""}`);
  if (input.logTail.length) lines.push("", "## Latest log events", "", "```text", ...input.logTail, "```");
  return `${maskSecrets(lines.join("\n"))}\n`;
}

/** Public keys tried by ssh copy-id, in order. */
export const DEFAULT_KEYS = ["id_ed25519.pub", "id_ecdsa.pub", "id_rsa.pub"];

/** First existing default public key. */
export function defaultPublicKey(home = homedir(), exists: (p: string) => boolean = existsSync): string | undefined {
  for (const k of DEFAULT_KEYS) {
    const p = join(home, ".ssh", k);
    if (exists(p)) return p;
  }
  return undefined;
}

/** Remote script that appends the key read from stdin once, with safe modes. */
export const COPY_ID_REMOTE = 'k=$(cat); umask 077; mkdir -p ~/.ssh && touch ~/.ssh/authorized_keys && { grep -qxF "$k" ~/.ssh/authorized_keys || printf "%s\\n" "$k" >> ~/.ssh/authorized_keys; }';

/** argv of ssh copy-id. With a password in SSHPASS, sshpass answers the prompt. */
export function copyIdArgv(target: string, port: number, withSshpass: boolean): string[] {
  const ssh = ["ssh", "-p", String(port), "-o", "StrictHostKeyChecking=accept-new", target, COPY_ID_REMOTE];
  return withSshpass ? ["sshpass", "-e", ...ssh.slice(0, 5), "-o", "PubkeyAuthentication=no", ...ssh.slice(5)] : ssh;
}

/** Validates `user@host` or `host`. */
export const SSH_TARGET = /^([a-z_][a-z0-9_.-]*@)?[A-Za-z0-9.-]+$|^([a-z_][a-z0-9_.-]*@)?\[[0-9a-fA-F:]+\]$/;

/**
 * Entries of the data directory that self uninstall deletes. Backups of the
 * user's own files, Portainer data and SetupVibe 1 leftovers (bin/,
 * portainer_data/) are never deleted.
 */
export const MANAGED_DATA = ["config.json", "selection.json", "external.json", "last-run.json", "run.lock", "state", "logs", "shell", "tmp"];

/** Steps that remove SetupVibe itself (self uninstall). */
/** Folder where install.ps1 puts setupvibe.exe, when it exists. */
export function windowsInstallDir(env: Record<string, string | undefined> = process.env, exists: (path: string) => boolean = existsSync): string | undefined {
  if (!env.LOCALAPPDATA) return undefined;
  const dir = win32.join(env.LOCALAPPDATA, "Programs", "SetupVibe");
  return exists(dir) ? dir : undefined;
}

/** A PowerShell single-quoted literal. */
const psLiteral = (text: string) => `'${text.replace(/'/g, "''")}'`;

/**
 * Removes the install.ps1 folder and its entry in the user PATH. The running
 * setupvibe.exe cannot delete itself, so a hidden PowerShell removes the
 * folder a few seconds after this process exits; its command goes encoded,
 * which keeps any character of the path intact.
 */
export function windowsInstallDirStep(dir: string): Step {
  const later = `Start-Sleep -Seconds 3; Remove-Item -LiteralPath ${psLiteral(dir)} -Recurse -Force -ErrorAction SilentlyContinue`;
  const encoded = Buffer.from(later, "utf16le").toString("base64");
  const script = [
    `$dir = ${psLiteral(dir)}`,
    "$path = [Environment]::GetEnvironmentVariable('Path', 'User')",
    "if ($path) { [Environment]::SetEnvironmentVariable('Path', (($path -split ';') | Where-Object { $_ -and $_.TrimEnd('\\') -ne $dir }) -join ';', 'User') }",
    `Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList @('-NoProfile','-NonInteractive','-EncodedCommand','${encoded}')`,
  ].join("; ");
  return {
    id: "windows-install-dir",
    description: `Remove ${dir} and its entry in the user PATH`,
    commands: [{ argv: ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script] }],
  };
}

export function selfUninstallSteps(input: { dataDir: string; binaries: string[]; keepData: boolean; user: string; sudoersExists: boolean; wslconfig?: string; windowsInstallDir?: string; windows?: boolean }): Step[] {
  const steps: Step[] = [];
  if (input.sudoersExists) {
    steps.push({ id: "sudoers", description: `Remove the SetupVibe sudo rule of ${input.user}`, commands: [{ argv: ["rm", "-f", `/etc/sudoers.d/90-setupvibe-${input.user}`], sudo: true }] });
  }
  for (const bin of input.binaries) {
    const system = bin.startsWith("/usr/") || bin.startsWith("/opt/");
    steps.push({ id: `binary:${bin}`, description: `Remove ${bin}`, commands: [{ argv: ["rm", "-f", bin], ...(system ? { sudo: true } : {}) }] });
  }
  if (input.wslconfig) {
    const file = input.wslconfig;
    steps.push({ id: "wslconfig", description: `Remove the SetupVibe block from ${file}`, commands: [], actionDescription: `drop the SetupVibe block in ${file}`, action: async () => void dropBlock(file) });
  }
  if (input.windowsInstallDir) steps.push(windowsInstallDirStep(input.windowsInstallDir));
  const windows = input.windows ?? input.windowsInstallDir !== undefined;
  const pathJoin = windows ? win32.join : join;
  const paths = input.keepData ? [pathJoin(input.dataDir, "shell")] : MANAGED_DATA.map((p) => pathJoin(input.dataDir, p));
  const description = input.keepData ? `Remove ${paths[0]}` : windows ? `Remove the SetupVibe state in ${input.dataDir}; backups stay` : `Remove the SetupVibe state in ${input.dataDir}; backups and Portainer data stay`;
  // Windows has no rm without Git for Windows in the PATH: the state goes through the runtime.
  steps.push(windows
    ? { id: "data", description, commands: [], actionDescription: `delete ${paths.join(", ")}`, action: async () => { for (const path of paths) rmSync(path, { recursive: true, force: true }); } }
    : { id: "data", description, commands: [{ argv: ["rm", "-rf", ...paths] }] });
  return steps;
}

/** Newest log file name in a logs folder. */
export function newestLog(dir: string): string | undefined {
  if (!existsSync(dir)) return undefined;
  return readdirSync(dir).filter((f) => f.endsWith(".log")).sort().pop();
}
