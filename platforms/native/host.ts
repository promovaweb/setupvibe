/**
 * Native host of the macOS and Windows editions (spec 0023, batch 5).
 *
 * The host resolves executables in the session PATH plus the folders the
 * installers persist (Program Files, npm, Homebrew, mise shims), without
 * writing the PATH. The kit is a list of units: each one has an `inspect`
 * probe and, when SetupVibe can fix it, a `repair` step. `reconcile` runs
 * only the probes in previews and diagnostics; with `apply` it repairs the
 * missing units and inspects each one again before recording the result.
 */
import { join, win32 } from "node:path";
import { homedir } from "../../shared/system/home.ts";
import { registryPath, miseShims } from "../../shared/install/methods.ts";
import { realRunner, type Runner } from "../../shared/exec/runner.ts";
import { clientPath, clientReady, queryClient, sessionPending } from "../../shared/tailscale/client.ts";
import { parseStatus } from "../../shared/tailscale/status.ts";
import { AppError } from "../../shared/core/app/errors.ts";
import type { ExitCode } from "../../shared/core/app/exit-codes.ts";
import type { Inventory } from "../../shared/inventory.ts";
import type { DetectedSystem } from "../../shared/system/detect.ts";

export type NativeEdition = "windows" | "macos";

export interface Host {
  edition: NativeEdition;
  home: string;
  arch: string;
  detected: DetectedSystem;
  env: NodeJS.ProcessEnv;
  inventory: Inventory;
  interactive: boolean;
  zshDir?: string;
  /** `--allow-elevation`: sudo on macOS, UAC or an elevated PowerShell on Windows. */
  elevation: boolean;
  runner: Runner;
  which(name: string): string | null;
  /** Reads the PATH again after an installer changed it. */
  refresh(): void;
}

/** Builds the host of the current session. Also looks up the paths persisted by installers, without writing the PATH. */
export function localHost(edition: NativeEdition, inventory: Inventory, detected: DetectedSystem, interactive: boolean, elevation: boolean): Host {
  const arch = detected.arch;
  const home = homedir();
  const windows = edition === "windows";
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  const programFiles = process.env.ProgramFiles ?? "C:\\Program Files";
  const extra = windows ? [
    win32.join(systemRoot, "System32", "OpenSSH"), win32.join(systemRoot, "System32", "WindowsPowerShell", "v1.0"),
    win32.join(programFiles, "Git", "cmd"), win32.join(programFiles, "nodejs"), win32.join(programFiles, "Tailscale"),
    win32.join(process.env.APPDATA ?? win32.join(home, "AppData", "Roaming"), "npm"),
  ] : [join(home, ".local", "bin"), miseShims(home, false), arch === "arm64" ? "/opt/homebrew/bin" : "/usr/local/bin", "/usr/bin", "/bin"];
  let path = "";
  const refresh = () => {
    path = [process.env.PATH, ...extra, windows ? registryPath() : ""].filter(Boolean).join(windows ? ";" : ":");
  };
  refresh();
  const delegate = realRunner({ verbose: false });
  return {
    edition, inventory, arch, detected, env: process.env, home, interactive, elevation, refresh, zshDir: process.env.ZDOTDIR,
    which: (name) => Bun.which(name, { PATH: path }),
    runner: { dryRun: false, exec: (cmd) => delegate.exec({ ...cmd, env: { PATH: path, ...(windows ? { Path: path } : {}), TAILSCALE_BE_CLI: "1", ...cmd.env } }) },
  };
}

export interface Observation {
  ok: boolean;
  detail: string;
  /** Present when an executable exists, even if it fails: it is kept for diagnosis and manual adoption. */
  path?: string;
}

export interface Unit {
  id: string;
  /** What the repair does, or what the person must do when there is no repair. */
  remedy: string;
  inspect(apply?: boolean): Promise<Observation>;
  repair?(): Promise<void>;
  /** Units that must be ready before this repair runs. */
  requires?: string[];
}

export interface Finding extends Observation {
  id: string;
  action?: string;
  changed?: boolean;
  code?: ExitCode;
}

/** Runs one command and throws with its output when it fails. */
export async function checked(host: Host, argv: string[]): Promise<void> {
  const result = await host.runner.exec({ argv });
  if (result.code) throw new Error(result.stderr.trim() || result.stdout.trim() || `Exit code ${result.code} from ${argv[0]}.`);
}

/** A copy that exists but fails keeps its path for diagnosis and manual adoption. */
export async function probe(host: Host, name: string, args = ["--version"]): Promise<Observation> {
  const path = host.which(name);
  if (!path) return { ok: false, detail: `Executable missing: ${name}` };
  const r = await host.runner.exec({ argv: [path, ...args], timeoutMs: 10000 });
  const detail = (r.stdout.trim() || r.stderr.trim()).split(/\r?\n/)[0] || `Exit code ${r.code}`;
  return { ok: r.code === 0, path, detail };
}

/** The Tailscale session: the client must answer and report `Running`. */
export function networkUnit(host: Host): Unit {
  return {
    id: "tailscale-session", requires: ["tailscale"],
    remedy: "Open Tailscale, approve the system permissions and sign in this machine. Run doctor again.",
    async inspect() {
      const cli = clientPath(host.which, host.edition === "macos");
      if (!cli) return { ok: false, detail: "Tailscale client missing." };
      if (!(await clientReady(cli, host.runner))) return { ok: false, detail: sessionPending };
      const r = await queryClient(cli, ["status", "--json"], 10000, host.runner);
      const state = parseStatus(r.stdout).state;
      return { ok: !r.code && state === "Running", detail: (!r.code && state) || r.stderr.trim() || state || "Service state unavailable." };
    },
  };
}

/** In previews and diagnostics only the probes run. Every real repair is inspected again. */
export async function reconcile(units: Unit[], apply: boolean, notify?: (message: string) => void): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const unit of units) {
    try {
      if (process.env.SETUPVIBE_VERBOSE === "1") notify?.(`Checking ${unit.id}.`);
      const before = await unit.inspect(apply);
      if (before.ok || !apply || !unit.repair || before.path) {
        findings.push({ id: unit.id, ...before, ...(!before.ok ? { action: unit.remedy } : {}) });
        continue;
      }
      const unmet = unit.requires?.find((id) => findings.some((f) => f.id === id && !f.ok));
      if (unmet) {
        findings.push({ id: unit.id, ...before, action: `Finish ${unmet} and run the setup again.` });
        continue;
      }
      notify?.(unit.remedy);
      await unit.repair();
      const after = await unit.inspect(true);
      findings.push({ id: unit.id, ...after, changed: after.ok, ...(!after.ok ? { action: unit.remedy } : {}) });
    } catch (e) {
      findings.push({ id: unit.id, ok: false, detail: e instanceof Error ? e.message : String(e), action: unit.remedy,
        ...(e instanceof AppError ? { code: e.code } : {}) });
    }
  }
  return findings;
}
