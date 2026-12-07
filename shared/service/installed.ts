/**
 * Version of the executable on disk and the restart it asks for (spec 0038,
 * FR-003 and FR-004).
 *
 * The running service probes its own executable (`process.execPath`) once a
 * minute: `InstalledProbe` reads `stat` and runs `<executable> --version`,
 * with a 3 s limit, only when the inode, the size or the mtime changed, so
 * `GET /api/v1/system` never creates a process. When the version on disk is
 * newer than the one running, the web and the TUI show the restart command:
 * `systemctl restart setupvibe` (through sudo for a common user) when the
 * unit exists, or the `service run` command line otherwise. Nothing here
 * restarts anything.
 *
 * The service also writes `state/service-runtime.json` when it starts (PID,
 * version, executable, edition), which the TUI Service module reads to show
 * the same notice without asking the service.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { compareSemver, parseVersionOutput } from "../state/update.ts";
import { statePath, writeJsonAtomic } from "../state/store.ts";
import { unitPath } from "./systemd.ts";

/** Limit of `<executable> --version`. */
export const VERSION_TIMEOUT_MS = 3000;

/** What tells that the file changed: the installer renames a new file over the old one. */
export interface FileStamp {
  ino: number;
  size: number;
  mtimeMs: number;
}

export interface ProbeDeps {
  /** Absolute path of the executable. */
  executable: string;
  /** False when running from source (bun with a script): nothing is probed. */
  compiled: boolean;
  /** Stamp of the file, undefined when it cannot be read. */
  stat(path: string): FileStamp | undefined;
  /** Standard output of the command, undefined on failure or timeout. */
  run(argv: string[], timeoutMs: number): Promise<string | undefined>;
}

/** Anything that answers the version on disk (the probe, or a double in tests). */
export interface VersionSource {
  read(): Promise<string | undefined>;
}

/** True inside a compiled Bun binary (the same test as the TUI Service module). */
export function isCompiled(main = Bun.main): boolean {
  return main.startsWith("/$bunfs/") || /^[A-Z]:[\\/]~BUN[\\/]/.test(main);
}

function fileStamp(path: string): FileStamp | undefined {
  try {
    const s = statSync(path);
    return { ino: s.ino, size: s.size, mtimeMs: s.mtimeMs };
  } catch {
    return undefined;
  }
}

/** Runs the command without a shell, killing it at the limit. */
async function runVersion(argv: string[], timeoutMs: number): Promise<string | undefined> {
  try {
    const child = Bun.spawn(argv, { stdin: "ignore", stdout: "pipe", stderr: "ignore", env: { ...process.env, NO_COLOR: "1" } });
    const timer = setTimeout(() => child.kill(), timeoutMs);
    try {
      const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
      return code === 0 ? out : undefined;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return undefined;
  }
}

/** Version of an executable on disk, cached by the stamp of the file. */
export class InstalledProbe implements VersionSource {
  private stamp?: FileStamp;
  private version?: string;

  constructor(private readonly deps: ProbeDeps) {}

  async read(): Promise<string | undefined> {
    if (!this.deps.compiled) return undefined;
    const stamp = this.deps.stat(this.deps.executable);
    if (!stamp) {
      this.stamp = this.version = undefined;
      return undefined;
    }
    const same = this.stamp && this.stamp.ino === stamp.ino && this.stamp.size === stamp.size && this.stamp.mtimeMs === stamp.mtimeMs;
    if (same) return this.version;
    const out = await this.deps.run([this.deps.executable, "--version"], VERSION_TIMEOUT_MS);
    this.stamp = stamp;
    this.version = out === undefined ? undefined : parseVersionOutput(out);
    return this.version;
  }
}

/** The probe of this process's own executable. */
export function defaultProbe(executable = process.execPath): InstalledProbe {
  return new InstalledProbe({ executable, compiled: isCompiled(), stat: fileStamp, run: runVersion });
}

export type RestartMode = "systemd" | "manual";

/** Command that restarts the service: the unit when it exists, the `service run` line otherwise. */
export function restartFor(options: { unitInstalled: boolean; root: boolean; executable: string; edition: string }): { command: string; mode: RestartMode } {
  if (options.unitInstalled) return { command: `${options.root ? "" : "sudo "}systemctl restart setupvibe`, mode: "systemd" };
  return { command: `${options.executable} ${options.edition} service run`, mode: "manual" };
}

export interface InstalledState {
  version: string;
  restartRequired: boolean;
  restartCommand: string;
  restartMode: RestartMode;
}

/** State of the executable on disk against the running version; null when the version is unknown. */
export function installedState(running: string, onDisk: string | undefined, restart: { command: string; mode: RestartMode }): InstalledState | null {
  if (!onDisk) return null;
  return { version: onDisk, restartRequired: compareSemver(onDisk, running) > 0, restartCommand: restart.command, restartMode: restart.mode };
}

/** True when the unit file of the service exists. */
export function unitInstalled(path = unitPath()): boolean {
  return existsSync(path);
}

/** True when the process runs as root. */
export function runningAsRoot(): boolean {
  return process.getuid?.() === 0;
}

/** Registry the service writes when it starts. */
export interface ServiceRuntime {
  pid: number;
  version: string;
  executable: string;
  edition: string;
  startedAt: string;
}

export function serviceRuntimePath(): string {
  return statePath("state", "service-runtime.json");
}

/** Writes the registry of the running service; a failure never stops the service. */
export function writeServiceRuntime(runtime: ServiceRuntime): void {
  try {
    writeJsonAtomic(serviceRuntimePath(), runtime);
  } catch {
    // The TUI notice is a convenience; the service runs without it.
  }
}

/** The registry, or undefined when it is missing or broken. */
export function readServiceRuntime(): ServiceRuntime | undefined {
  try {
    const value = JSON.parse(readFileSync(serviceRuntimePath(), "utf8")) as Partial<ServiceRuntime>;
    if (typeof value.pid !== "number" || typeof value.version !== "string" || typeof value.executable !== "string" || typeof value.edition !== "string") return undefined;
    return value as ServiceRuntime;
  } catch {
    return undefined;
  }
}

/** True when a process with this PID exists (EPERM means it exists under another user). */
export function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Restart notice of the TUI: the version on disk and the command. */
export interface RestartNotice {
  version: string;
  command: string;
  mode: RestartMode;
}

/**
 * Notice for the TUI Service module: the registry of a live service whose
 * version is older than its executable on disk. Undefined otherwise, never a
 * false notice.
 */
export async function serviceRestartNotice(deps: { probe?: VersionSource; unitInstalled?: boolean; root?: boolean } = {}): Promise<RestartNotice | undefined> {
  const runtime = readServiceRuntime();
  if (!runtime || !pidAlive(runtime.pid)) return undefined;
  const onDisk = await (deps.probe ?? defaultProbe(runtime.executable)).read();
  const restart = restartFor({ unitInstalled: deps.unitInstalled ?? unitInstalled(), root: deps.root ?? runningAsRoot(), executable: runtime.executable, edition: runtime.edition });
  const state = installedState(runtime.version, onDisk, restart);
  return state?.restartRequired ? { version: state.version, command: state.restartCommand, mode: state.restartMode } : undefined;
}
