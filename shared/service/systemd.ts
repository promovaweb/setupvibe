/**
 * systemd unit of the service (spec 0029, FR-003 to FR-005).
 *
 * One system unit, `/etc/systemd/system/setupvibe.service`, runs
 * `<binary> <edition> service run` as the user who installed it (root on
 * the Server edition), restarts it 5 s after a failure and starts it at boot
 * (DEC-004). The plans are lists of `Step`s for the runner: the unit text is
 * written to a temporary file, installed with mode 0644 next to the target
 * and renamed over it, so a failed sudo never leaves half a unit. Outside the
 * Server edition each systemctl and file step runs through `sudo -n`.
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { EditionId } from "../core/app/edition.ts";
import type { Runner, Step } from "../exec/runner.ts";

/** Name of the unit. */
export const UNIT_NAME = "setupvibe.service";

/** Folder of system units. */
export const UNIT_DIR = "/etc/systemd/system";

/** Folder that exists only when systemd is PID 1. */
export const SYSTEMD_RUNTIME_DIR = "/run/systemd/system";

/** True when systemd runs this machine. */
export function hasSystemd(runtimeDir = SYSTEMD_RUNTIME_DIR): boolean {
  return existsSync(runtimeDir);
}

export interface UnitOptions {
  /** Account that runs the service. */
  user: string;
  /** Home directory of the service account; defaults to /root for root or /home/<user>. */
  home?: string;
  /** Full command line: absolute binary followed by `<edition> service run`. */
  execStart: string;
}

/** Deduplicated PATH for the systemd unit: ~/.local/bin, mise shims and system directories (spec 0064, #74). */
export function servicePath(home: string): string {
  const entries = [
    join(home, ".local", "bin"),
    join(home, ".local", "share", "mise", "shims"),
    "/usr/local/sbin",
    "/usr/local/bin",
    "/usr/sbin",
    "/usr/bin",
    "/sbin",
    "/bin",
  ];
  return [...new Set(entries.filter(Boolean))].join(":");
}

/** Text of setupvibe.service. It never carries a secret; it sets PATH for ~/.local/bin and mise shims. */
export function renderUnit(options: UnitOptions): string {
  const home = options.home ?? (options.user === "root" ? "/root" : join("/home", options.user));
  return [
    "# Written by setupvibe service install. Remove it with setupvibe service uninstall.",
    "[Unit]",
    "Description=SetupVibe service (HTTP, statistics and web interface)",
    "Wants=network-online.target",
    "After=network-online.target",
    "",
    "[Service]",
    "Type=simple",
    `User=${options.user}`,
    `Environment=PATH=${servicePath(home)}`,
    `ExecStart=${options.execStart}`,
    "Restart=always",
    "RestartSec=5",
    "TimeoutStopSec=15",
    "KillSignal=SIGTERM",
    "",
    "[Install]",
    "WantedBy=multi-user.target",
    "",
  ].join("\n");
}

export interface InstallPlanOptions {
  edition: EditionId;
  user: string;
  home?: string;
  execStart: string;
  unitDir?: string;
}

/** Path of the unit in `unitDir`. */
export function unitPath(unitDir = UNIT_DIR): string {
  return join(unitDir, UNIT_NAME);
}

/** Steps of `service install`: write, daemon-reload, enable --now. */
export function planInstall(options: InstallPlanOptions): { unit: { path: string; content: string }; steps: Step[] } {
  const unitDir = options.unitDir ?? UNIT_DIR;
  const target = unitPath(unitDir);
  const content = renderUnit({ user: options.user, home: options.home, execStart: options.execStart });
  const sudo = options.edition !== "server";
  let staged: string | undefined;
  const stagedFile = () => (staged ??= join(mkdtempSync(join(tmpdir(), "setupvibe-unit-")), UNIT_NAME));
  const next = `${target}.new`;
  const steps: Step[] = [
    {
      id: "service-unit-stage",
      description: `Prepare the unit text for ${target}`,
      commands: [],
      action: async () => {
        writeFileSync(stagedFile(), content, { mode: 0o644 });
      },
      actionDescription: `write the unit to a temporary file (User=${options.user})`,
      stopOnFailure: true,
    },
    {
      id: "service-unit-write",
      description: `Install the unit at ${target}`,
      commands: [],
      action: async (runner) => {
        const file = stagedFile();
        try {
          for (const argv of [["install", "-m", "0644", file, next], ["mv", "-f", next, target]]) {
            const result = await runner.exec({ argv, sudo });
            if (result.code !== 0) throw new Error(`${argv.join(" ")} exited with ${result.code}: ${(result.stderr || result.stdout).trim()}`);
          }
        } finally {
          rmSync(join(file, ".."), { recursive: true, force: true });
        }
      },
      actionDescription: `${sudo ? "sudo " : ""}install -m 0644 <temporary file> ${next} && ${sudo ? "sudo " : ""}mv -f ${next} ${target}`,
      actionSudo: sudo,
      stopOnFailure: true,
    },
    { id: "service-daemon-reload", description: "Reload the systemd units", commands: [{ argv: ["systemctl", "daemon-reload"], sudo }], stopOnFailure: true },
    { id: "service-enable", description: `Enable and start ${UNIT_NAME}`, commands: [{ argv: ["systemctl", "enable", "--now", UNIT_NAME], sudo }], stopOnFailure: true },
  ];
  return { unit: { path: target, content }, steps };
}

/** Steps of `service uninstall`: disable --now, remove the unit, daemon-reload. Empty when there is no unit. */
export function planUninstall(options: { edition: EditionId; unitDir?: string }): Step[] {
  const target = unitPath(options.unitDir);
  if (!existsSync(target)) return [];
  const sudo = options.edition !== "server";
  return [
    { id: "service-disable", description: `Stop and disable ${UNIT_NAME}`, commands: [{ argv: ["systemctl", "disable", "--now", UNIT_NAME], sudo, optional: true }] },
    { id: "service-unit-remove", description: `Remove ${target}`, commands: [{ argv: ["rm", "-f", target], sudo }], stopOnFailure: true },
    { id: "service-daemon-reload", description: "Reload the systemd units", commands: [{ argv: ["systemctl", "daemon-reload"], sudo }] },
  ];
}

export interface UnitState {
  path: string;
  installed: boolean;
  active: boolean;
  enabled: boolean;
  /** Main PID while active. */
  pid?: number;
}

/** State of the unit, read with systemctl (no sudo, nothing changes). */
export async function unitState(runner: Runner, unitDir = UNIT_DIR, runtimeDir = SYSTEMD_RUNTIME_DIR): Promise<UnitState> {
  const path = unitPath(unitDir);
  const installed = existsSync(path);
  if (!installed || !hasSystemd(runtimeDir)) return { path, installed, active: false, enabled: false };
  const out = async (argv: string[]) => (await runner.exec({ argv, timeoutMs: 10_000 })).stdout.trim();
  const active = (await out(["systemctl", "is-active", UNIT_NAME])) === "active";
  const enabled = (await out(["systemctl", "is-enabled", UNIT_NAME])) === "enabled";
  const pid = Number(await out(["systemctl", "show", "-p", "MainPID", "--value", UNIT_NAME]));
  return { path, installed, active, enabled, ...(active && pid > 0 ? { pid } : {}) };
}
