/**
 * Tailscale on the managed machines (spec 0118, FR-011, FR-012, AC-022 to
 * AC-026, AC-044).
 *
 * Plan: one read-only probe per machine (system, sudo mode, client,
 * `file:` form of `--auth-key`, `tailscale status`) and the device list of
 * spec 0117. A machine already in this tailnet is skipped and linked; one
 * running in another tailnet, or logged in and stopped, is left as it is:
 * SetupVibe never disconnects a machine nor moves it to another network.
 *
 * Install: for each machine, at most four at a time and ten minutes each,
 * an elevated session first checks sudo and reads the current settings
 * (`tailscale debug prefs`, private keys blanked on the machine) so the
 * `tailscale up` repeats them as `withCurrentSettings` does. Then a single
 * use key of one hour is created with `createEntryKey` and travels only
 * inside the install script, on the stdin of `sh -s`, to
 * `printf '%s' <key> | tailscale up --auth-key=file:/dev/stdin`. `printf` is
 * a shell builtin, so the key is never an argument of a process. The
 * credential of spec 0117 never leaves this machine.
 *
 * The machine is `connected` only when the remote status is `Running` and
 * its node shows in `listDevices`; any other end deletes the key. The
 * script is idempotent: after a dropped session the next install starts
 * from what the machine has.
 *
 * `use-address` switches to the tailnet address only after `ssh-keyscan`
 * on the new address shows the confirmed host key and a real login with
 * `BatchMode=yes` works through it, checked against a temporary
 * `known_hosts` that holds only that key.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Step } from "../exec/runner.ts";
import { tailscalePackages } from "../init/remote-network.ts";
import type { Repository } from "../inventory.ts";
import type { TailscaleApiClient } from "../tailscale/api.ts";
import { openStoredClient, type CredentialMeta } from "../tailscale/credential.ts";
import { listDevices, type LocalSelf, type NetworkDevice } from "../tailscale/devices.ts";
import { createEntryKey, deleteEntryKey, isEnrollArgv, settingsFlags } from "../tailscale/keys.ts";
import { parseNodeState, parsePrefs } from "../tailscale/manage.ts";
import { TAG } from "../tailscale/policy.ts";
import linuxInventory from "../../linux/inventory.json" with { type: "json" };
import {
  appendKnownHostLines,
  buildSshArgv,
  classifySshError,
  knownHostsPath,
  knownHostTarget,
  lookupKnownHost,
  machineReasonHint,
  resolveTarget,
  scanHostKeys,
  shellQuote,
  sshRunnerOf,
  type MachineErrorReason,
  type SshDeps,
} from "./ssh.ts";
import { cleanRemote, parseMarkedOutput, parseTailscaleStatus, runOnMachines, STATUS_DEADLINE_MS, systemClock, type Clock } from "./status.ts";
import { addMachineOrigin, editMachine, requireMachine, setMachineHostFingerprint, validateAddress } from "./store.ts";
import { newNonce, runElevated, sudoRefusal, SUDO_PROBE_LINES, type SudoMode } from "./sudo.ts";

/** At most four installs at the same time (NFR-004, DEC-015). */
export const INSTALL_LIMIT = 4;
/** Ten minutes per machine (NFR-004, DEC-015). */
export const INSTALL_DEADLINE_MS = 600_000;
/** Lifetime of the entry key of a machine (DEC-016). */
export const ENTRY_KEY_HOURS = 1;
/** Retries of the device list after `tailscale up`, five seconds apart. */
const DEVICE_CHECKS = 3;
const DEVICE_CHECK_PAUSE_MS = 5_000;

const PACKAGES_PAGE = "https://pkgs.tailscale.com/stable/";

/** Codenames with a repository on pkgs.tailscale.com (stable track, read on 2026-12-29). */
export const TAILSCALE_CODENAMES: Readonly<Record<"debian" | "ubuntu", readonly string[]>> = Object.freeze({
  debian: ["stretch", "buster", "bullseye", "bookworm", "trixie", "forky", "sid"],
  ubuntu: ["xenial", "bionic", "focal", "jammy", "kinetic", "lunar", "mantic", "noble", "oracular", "plucky", "questing", "resolute"],
});

/** What the plan states it never touches (AC-022, PR-008). */
export const UNTOUCHED = Object.freeze([
  "No port is closed and no firewall rule changes.",
  "The SSH server configuration is not modified and public SSH stays on.",
  "A machine already connected is not disconnected, and one in another tailnet is not moved.",
]);

/* -------------------------------------------------------------- Probe */

/** Read-only probe: system, host name, sudo mode, client, `file:` form and status. */
export const INSTALL_PROBE_SCRIPT = `LC_ALL=C
export LC_ALL
sv() { printf 'SV:%s=%s\\n' "$1" "$(printf '%s' "$2" | tr -d '\\r\\n')"; }
osv() { sed -n "s/^$1=//p" /etc/os-release 2>/dev/null | head -n 1 | sed 's/^"//; s/"$//'; }
if [ -r /etc/os-release ]; then
  sv os_id "$(osv ID)"
  c=$(osv VERSION_CODENAME)
  [ -n "$c" ] || c=$(osv UBUNTU_CODENAME)
  sv os_codename "$c"
  sv os_name "$(osv PRETTY_NAME)"
fi
sv hostname "$(uname -n 2>/dev/null)"
${SUDO_PROBE_LINES}
if command -v tailscale >/dev/null 2>&1; then
  sv ts_installed yes
  sv ts_version "$(tailscale version 2>/dev/null | head -n 1)"
  if tailscale up --help 2>&1 | grep -q 'file:'; then sv ts_file_form yes; else sv ts_file_form no; fi
  j=$(tailscale status --json --peers=false 2>/dev/null || tailscale status --json 2>/dev/null)
  if [ -n "$j" ]; then printf 'SV:TS_BEGIN\\n%s\\nSV:TS_END\\n' "$j"; fi
else
  sv ts_installed no
fi
printf 'SV:END\\n'
`;

export interface InstallProbe {
  system: { id: string; codename: string; name: string } | null;
  hostname: string;
  sudo: SudoMode;
  installed: boolean;
  version: string | null;
  fileForm: boolean | null;
  state: string | null;
  nodeId: string | null;
  ips: string[];
  dnsName: string | null;
  tailnet: string | null;
}

export function parseInstallProbe(stdout: string): InstallProbe {
  const { fields, blocks } = parseMarkedOutput(stdout);
  const get = (key: string) => cleanRemote(fields.get(key) ?? "", { maxLength: 128 });
  const sudo = /(?:^|\n)SV_SUDO=(root|nopasswd|password|none)\s*(?:\n|$)/.exec(stdout)?.[1] as SudoMode | undefined;
  const id = get("os_id").toLowerCase();
  const status = parseTailscaleStatus(blocks.get("TS"));
  const installed = fields.get("ts_installed") === "yes";
  return {
    system: id ? { id, codename: get("os_codename").toLowerCase(), name: get("os_name") } : null,
    hostname: get("hostname"),
    sudo: sudo ?? "none",
    installed,
    version: installed ? get("ts_version") || null : null,
    fileForm: installed ? fields.get("ts_file_form") === "yes" : null,
    state: status?.state ?? null,
    nodeId: status?.nodeId ?? null,
    ips: status?.ips ?? [],
    dnsName: status?.dnsName ?? null,
    tailnet: status?.tailnet ?? null,
  };
}

/* ---------------------------------------------------------------- Plan */

export type InstallAction = "install" | "enter" | "skip" | "refuse";

export type InstallReason =
  | MachineErrorReason
  | "no-credential"
  | "unsupported-system"
  | "already-connected"
  | "connected-stopped"
  | "approval-pending"
  | "other-tailnet";

export interface MachineInstallPlan {
  machine: string;
  address: string;
  action: InstallAction;
  reason: InstallReason | null;
  message: string;
  hint: string | null;
  system: InstallProbe["system"];
  method: string | null;
  sudo: SudoMode | null;
  tag: string;
  keyExpiry: string;
  nodeId: string | null;
  steps: string[];
  probe: InstallProbe | null;
}

export interface InstallPlan {
  credential: { available: boolean; tailnet: string | null; reason: string | null; next: string | null };
  machines: MachineInstallPlan[];
  untouched: string[];
}

export interface TailscaleDeps extends SshDeps {
  clock?: Clock;
  signal?: AbortSignal;
  /** Opens the API client of spec 0117; `openStoredClient` by default. */
  openTailscale?: () => { client: TailscaleApiClient; meta: Pick<CredentialMeta, "tailnet" | "tailnetKnown"> };
  /** This machine for `listDevices`; read from the local client when absent. */
  tailscaleLocal?: LocalSelf;
  /** APT repository of the catalog; `linux/inventory.json` by default. */
  repository?: Repository;
  nonce?: () => string;
  onProgress?: (result: MachineInstallResult) => void;
}

const KEY_EXPIRY = `${ENTRY_KEY_HOURS} hour, single use, pre-approved, ${TAG}`;
const cmd = () => `${manifest.bin} ${currentEditionId()}`;

/** The pinned Tailscale repository of the catalog. */
export function tailscaleRepository(deps: Pick<TailscaleDeps, "repository"> = {}): Repository {
  const repo = deps.repository ?? ((linuxInventory as unknown as { repositories: Record<string, Repository> }).repositories.tailscale);
  if (!repo?.fingerprints?.[0]) throw error.config("The catalog has no pinned Tailscale repository.");
  return repo;
}

function methodOf(system: "debian" | "ubuntu", codename: string, repo: Repository): string {
  const fill = (url: string) => url.replaceAll("{distro}", system).replaceAll("{codename}", codename);
  return `APT repository ${fill(repo.url)} ${fill(repo.suite)} ${repo.components.join(" ")}, key ${fill(repo.key)} pinned to ${repo.fingerprints[0]}`;
}

const base = (machine: string, address: string): Omit<MachineInstallPlan, "action" | "reason" | "message"> => ({
  machine,
  address,
  hint: null,
  system: null,
  method: null,
  sudo: null,
  tag: TAG,
  keyExpiry: KEY_EXPIRY,
  nodeId: null,
  steps: [],
  probe: null,
});

function refuse(p: Omit<MachineInstallPlan, "action" | "reason" | "message">, reason: InstallReason, message: string, hint: string | null = null): MachineInstallPlan {
  return { ...p, action: "refuse", reason, message, hint };
}

/** Decides what happens on one machine from the probe and the device list. */
export function decideInstall(name: string, address: string, probe: InstallProbe, devices: readonly NetworkDevice[], repo: Repository): MachineInstallPlan {
  const p = { ...base(name, address), system: probe.system, sudo: probe.sudo, probe, nodeId: probe.nodeId };
  const ours = probe.nodeId ? devices.find((d) => d.id === probe.nodeId || d.legacyId === probe.nodeId) : undefined;
  if (probe.installed && probe.state === "Running") {
    if (ours) return { ...p, action: "skip", reason: "already-connected", message: `${name} is already connected to this tailnet.`, nodeId: ours.id };
    return refuse(p, "other-tailnet", `${name} is connected to another tailnet${probe.tailnet ? ` (${probe.tailnet})` : ""}. SetupVibe does not move a machine to another network; nothing changes there.`, `Disconnect it on the machine itself first, then repeat: ${cmd()} machines tailscale install ${name}`);
  }
  if (probe.installed && probe.state === "Stopped") {
    return { ...p, action: "skip", reason: "connected-stopped", message: `${name} is logged in to Tailscale and turned off. Turning it on is your choice: run tailscale up on the machine.`, nodeId: ours?.id ?? probe.nodeId };
  }
  if (probe.installed && probe.state === "NeedsMachineAuth") {
    return { ...p, action: "skip", reason: "approval-pending", message: `${name} waits for approval in the tailnet.`, hint: `${cmd()} tailscale device approve ${name}` };
  }
  const id = probe.system?.id ?? "";
  if (id !== "debian" && id !== "ubuntu") {
    const arch = ["arch", "omarchy", "manjaro", "endeavouros"].includes(id);
    return refuse(
      p,
      "unsupported-system",
      arch
        ? `${name} runs Arch Linux: Tailscale publishes no install method of its own for Arch (only the Arch Wiki and the AUR), so SetupVibe does not install it there.`
        : `${name} runs ${id || "an unknown system"}: SetupVibe installs Tailscale only on Debian and Ubuntu, through ${PACKAGES_PAGE}.`,
    );
  }
  if (probe.installed && probe.fileForm === false) {
    return refuse(p, "unsupported-system", `The Tailscale client ${probe.version ?? "(unknown version)"} on ${name} does not accept --auth-key=file:, and SetupVibe never passes the key as an argument. Update the client and repeat.`);
  }
  const codename = probe.system?.codename ?? "";
  if (!probe.installed && !TAILSCALE_CODENAMES[id as "debian" | "ubuntu"].includes(codename)) {
    return refuse(p, "unsupported-system", `${name} runs ${id} "${codename || "unknown"}", which has no repository on ${PACKAGES_PAGE}. See ${PACKAGES_PAGE}#linux.`);
  }
  if (probe.sudo === "none") {
    return refuse(p, "sudo", `${name}: no sudo for this SSH user, and installing Tailscale needs root.`, `Use the root user or give the user sudo on the machine.`);
  }
  const install = !probe.installed;
  const steps = [
    ...(install
      ? [
          "Install curl, gnupg and ca-certificates when they are missing",
          `Add the Tailscale APT repository with the pinned key ${repo.fingerprints[0]}`,
          "apt-get install tailscale",
        ]
      : []),
    "Start tailscaled when systemd runs it",
    `tailscale up --auth-key=file:/dev/stdin --advertise-tags=${TAG}, with the current settings repeated and the key only on stdin`,
    "Confirm Running in tailscale status and the node in the tailnet device list",
  ];
  return {
    ...p,
    action: install ? "install" : "enter",
    reason: null,
    message: install ? `Install Tailscale on ${name} and enter the tailnet.` : `Tailscale ${probe.version ?? ""} is installed on ${name}; enter the tailnet.`.replace("  ", " "),
    method: install ? methodOf(id as "debian" | "ubuntu", codename, repo) : `Tailscale already installed (${probe.version ?? "unknown version"}); tailscale up only`,
    steps,
  };
}

async function probeMachine(name: string, deps: TailscaleDeps, signal: AbortSignal): Promise<InstallProbe> {
  const target = await resolveTarget(name, deps, { remoteCommand: ["sh", "-s"] });
  const res = await sshRunnerOf(deps)({ argv: target.argv, stdin: INSTALL_PROBE_SCRIPT, timeoutMs: STATUS_DEADLINE_MS, signal });
  if (res.timedOut) throw new AppError(ExitCode.NETWORK_OR_API, machineReasonHint("unreachable", target.machine), { reason: "unreachable" });
  if (res.code !== 0 || !/(^|\n)SV:END(\r?\n|$)/.test(res.stdout)) {
    const kind = classifySshError(res.stderr, res.code, { batchMode: true });
    throw new AppError(ExitCode.NETWORK_OR_API, `${machineReasonHint(kind.reason, target.machine)} ${cleanRemote(res.stderr.trim(), { maxLength: 300 })}`.trim(), { reason: kind.reason });
  }
  return parseInstallProbe(res.stdout);
}

function openClient(deps: TailscaleDeps) {
  return (deps.openTailscale ?? openStoredClient)();
}

async function devicesOf(client: TailscaleApiClient, deps: TailscaleDeps): Promise<NetworkDevice[]> {
  return listDevices({ client, ...(deps.tailscaleLocal ? { local: deps.tailscaleLocal } : {}) });
}

/** Builds the plan: no key is created and only read-only probes run. */
export async function planTailscaleInstall(names: readonly string[], deps: TailscaleDeps = {}): Promise<InstallPlan> {
  const machines = names.map((n) => requireMachine(n, deps));
  let client: TailscaleApiClient;
  let meta: Pick<CredentialMeta, "tailnet" | "tailnetKnown">;
  let devices: NetworkDevice[];
  try {
    ({ client, meta } = openClient(deps));
    devices = await devicesOf(client, deps);
  } catch (e) {
    const reason = cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 300 });
    const next = `${cmd()} tailscale credential connect`;
    return {
      credential: { available: false, tailnet: null, reason, next },
      machines: machines.map((m) => refuse(base(m.name, m.address), "no-credential", `The Tailscale credential is missing or not usable: ${reason}`, `Connect it with: ${next}`)),
      untouched: [...UNTOUCHED],
    };
  }
  const repo = tailscaleRepository(deps);
  const planned = await runOnMachines(
    machines,
    async (m, signal) => {
      try {
        return decideInstall(m.name, m.address, await probeMachine(m.name, deps, signal), devices, repo);
      } catch (e) {
        const reason = ((e as AppError)?.details?.reason as InstallReason | undefined) ?? "failed";
        return refuse(base(m.name, m.address), reason, cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }), reason in REASON_HINT_KEYS ? machineReasonHint(reason as MachineErrorReason, m) : null);
      }
    },
    {
      limit: 8,
      deadlineMs: STATUS_DEADLINE_MS,
      signal: deps.signal,
      onTimeout: (m) => refuse(base(m.name, m.address), "unreachable", `${m.name} did not answer in ${STATUS_DEADLINE_MS / 1000} s.`, machineReasonHint("unreachable", m)),
      onCancel: (m) => refuse(base(m.name, m.address), "failed", "The plan was cancelled."),
    },
    { clock: deps.clock },
  );
  return { credential: { available: true, tailnet: meta.tailnetKnown ? meta.tailnet : null, reason: null, next: null }, machines: planned, untouched: [...UNTOUCHED] };
}

const REASON_HINT_KEYS: Record<string, true> = { "identity-changed": true, "identity-unknown": true, access: true, "needs-key": true, "needs-agent": true, sudo: true, unreachable: true, failed: true };

/* -------------------------------------------------------------- Scripts */

const BARE = /^[A-Za-z0-9_@%+=:,./-]+$/;
/** Quotes a token only when it needs it, so the script stays readable. */
const word = (token: string) => (BARE.test(token) ? token : shellQuote(token));
const line = (argv: readonly string[]) => argv.map(word).join(" ");

/**
 * The elevated check: proves sudo works and reads the current settings
 * with the private keys blanked on the machine.
 */
export const PREFS_SCRIPT = `printf 'SV:SUDO_OK\\n'
if command -v tailscale >/dev/null 2>&1; then
  if p=$(tailscale debug prefs 2>/dev/null); then
    printf 'SV:PREFS_BEGIN\\n'
    printf '%s\\n' "$p" | sed -e 's/\\("[A-Za-z]*PrivateNodeKey"[[:space:]]*:[[:space:]]*\\)"[^"]*"/\\1""/' -e 's/\\("NetworkLockKey"[[:space:]]*:[[:space:]]*\\)"[^"]*"/\\1""/'
    printf 'SV:PREFS_END\\n'
  fi
fi
printf 'SV:END\\n'
`;

function renderSteps(steps: readonly Step[]): string {
  const out: string[] = [];
  for (const step of steps) {
    const commands = step.commands.map((c) => {
      const tries = Math.max(1, c.retries ?? 1);
      if (tries === 1) return `${line(c.argv)} >/dev/null || sv_fail ${step.id}`;
      return `sv_n=0\nuntil ${line(c.argv)} >/dev/null; do sv_n=$((sv_n + 1)); [ "$sv_n" -ge ${tries} ] && sv_fail ${step.id}; sleep 5; done`;
    });
    if (step.skipIf) out.push(`if ${line(step.skipIf.argv)} >/dev/null 2>&1; then :; else\n${commands.join("\n")}\nfi`);
    else out.push(commands.join("\n"));
  }
  return out.join("\n");
}

export interface InstallScriptInput {
  system: "debian" | "ubuntu";
  codename: string;
  repo: Repository;
  key: string;
  upArgv: string[];
}

/**
 * The install script, run as root on the stdin of `sh -s`. It installs only
 * what is missing, never runs `up` on a machine that became connected in
 * the meantime, and hands the key to `tailscale up` through a builtin pipe.
 *
 * It is one function, called with an empty stdin: `sh` reads it whole before
 * running, so a session that drops while sending runs nothing, and a package
 * script that reads stdin cannot swallow the rest of it, the key included.
 */
export function buildInstallScript(input: InstallScriptInput): string {
  if (!isEnrollArgv(input.upArgv)) throw error.usage("Refused a tailscale up argv that SetupVibe did not build.");
  if (!/^tskey-[A-Za-z0-9_-]+$/.test(input.key)) throw error.usage("Refused an entry key with an unexpected form.");
  const packages = renderSteps(tailscalePackages(input.system, { distro: input.system, codename: input.codename } as never, input.repo));
  return `sv_main() {
LC_ALL=C
export LC_ALL
DEBIAN_FRONTEND=noninteractive
export DEBIAN_FRONTEND
sv_fail() { printf 'SV:fail=%s\\n' "$1"; exit 3; }
sv_status() { printf 'SV:TS_BEGIN\\n'; tailscale status --json --peers=false 2>/dev/null || tailscale status --json 2>/dev/null; printf '\\nSV:TS_END\\n'; }
if ! command -v tailscale >/dev/null 2>&1; then
printf 'SV:phase=packages\\n'
sv_need=""
command -v curl >/dev/null 2>&1 || sv_need="$sv_need curl"
command -v gpg >/dev/null 2>&1 || sv_need="$sv_need gnupg"
[ -s /etc/ssl/certs/ca-certificates.crt ] || sv_need="$sv_need ca-certificates"
if [ -n "$sv_need" ]; then
apt-get -o DPkg::Lock::Timeout=600 update >/dev/null || sv_fail prerequisites
apt-get install -y -o DPkg::Lock::Timeout=600 $sv_need >/dev/null || sv_fail prerequisites
fi
${packages}
fi
printf 'SV:phase=daemon\\n'
if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
systemctl enable --now tailscaled >/dev/null 2>&1 || sv_fail daemon
fi
sv_i=0
sv_state=""
while [ "$sv_i" -lt 20 ]; do
sv_state=$(tailscale status --json --peers=false 2>/dev/null | sed -n 's/^[[:space:]]*"BackendState":[[:space:]]*"\\([A-Za-z]*\\)".*/\\1/p' | head -n 1)
case $sv_state in
"" | NoState | Starting) sv_i=$((sv_i + 1)); sleep 1 ;;
*) break ;;
esac
done
case $sv_state in
Running | Stopped | NeedsMachineAuth) printf 'SV:up=already-%s\\n' "$sv_state"; sv_status; printf 'SV:END\\n'; exit 0 ;;
esac
tailscale up --help 2>&1 | grep -q 'file:' || sv_fail no-file-form
printf 'SV:phase=up\\n'
printf '%s' ${shellQuote(input.key)} | ${line(input.upArgv)}
printf 'SV:up_rc=%s\\n' "$?"
sv_status
printf 'SV:END\\n'
}
sv_main </dev/null
exit $?
`;
}

/* ----------------------------------------------------------- Execution */

export type InstallStatus = "connected" | "skipped" | "refused" | "failed" | "cancelled";

export interface MachineInstallResult {
  machine: string;
  status: InstallStatus;
  reason: InstallReason | null;
  message: string;
  hint: string | null;
  nodeId: string | null;
  keyId: string | null;
  keyDeleted: boolean | null;
}

const result = (plan: MachineInstallPlan, status: InstallStatus, message: string, extra: Partial<MachineInstallResult> = {}): MachineInstallResult => ({
  machine: plan.machine,
  status,
  reason: plan.reason,
  message,
  hint: plan.hint,
  nodeId: plan.nodeId,
  keyId: null,
  keyDeleted: null,
  ...extra,
});

/** The current settings that `tailscale up` must repeat, from the prefs the machine printed. */
export function remoteSettingsFlags(prefsJson: string, statusJson: string | undefined, hostname: string): string[] {
  const prefs = JSON.parse(prefsJson) as Record<string, any>;
  let status: Record<string, any> = {};
  try {
    status = statusJson ? (JSON.parse(statusJson) as Record<string, any>) : {};
  } catch {
    status = {};
  }
  const node = parseNodeState(status);
  const read = {
    settings: parsePrefs(prefs, node),
    sudoRequired: false,
    hostnameSet: Boolean(prefs.Hostname),
    exitNodes: [],
    ...(prefs.OperatorUser ? { operator: String(prefs.OperatorUser) } : {}),
  };
  return settingsFlags(read as never, hostname);
}

export interface RunInstallOptions {
  /** sudo passwords read on the terminal, by machine; each one is dropped when its machine ends. */
  passwords?: Map<string, string>;
}

/** Runs the plan: four at a time, ten minutes each, one failure never holds the others. */
export async function runTailscaleInstall(plan: InstallPlan, deps: TailscaleDeps & RunInstallOptions = {}): Promise<MachineInstallResult[]> {
  if (!plan.credential.available) throw error.credentials(plan.credential.reason ?? "The Tailscale credential is missing.", { reason: "no-credential", next: plan.credential.next });
  const { client } = openClient(deps);
  const clock = deps.clock ?? systemClock;
  const passwords = deps.passwords ?? new Map<string, string>();
  const repo = tailscaleRepository(deps);

  const settledNow: Array<MachineInstallResult | undefined> = plan.machines.map((m) => {
    if (m.action === "refuse") return result(m, "refused", m.message);
    if (m.action === "skip") {
      if (m.reason === "already-connected" && m.nodeId) addMachineOrigin(m.machine, "tailscale", m.nodeId, deps);
      return result(m, "skipped", m.message);
    }
    return undefined;
  });
  const actionable = plan.machines.filter((_, i) => !settledNow[i]);

  const one = async (m: MachineInstallPlan, signal: AbortSignal): Promise<MachineInstallResult> => {
    const password = passwords.get(m.machine);
    try {
      if (m.sudo === "password" && !password) {
        const refusal = sudoRefusal(m.machine);
        return result(m, "refused", refusal.message, { reason: "sudo", hint: String(refusal.details?.command ?? "") });
      }
      return await installOne(m, { client, clock, repo, password, signal }, deps);
    } finally {
      passwords.delete(m.machine);
    }
  };

  const ran = await runOnMachines(actionable, one, {
    limit: INSTALL_LIMIT,
    deadlineMs: INSTALL_DEADLINE_MS,
    signal: deps.signal,
    settle: true,
    onTimeout: (m) => result(m, "failed", `${m.machine} did not finish in ${INSTALL_DEADLINE_MS / 60_000} minutes.`, { reason: "unreachable" }),
    onCancel: (m) => result(m, "cancelled", "Cancelled before it started.", { reason: null }),
    onError: (m, e) => result(m, "failed", cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }), { reason: "failed" }),
    onProgress: (_m, r) => deps.onProgress?.(r),
  }, { clock });

  let k = 0;
  return settledNow.map((r) => r ?? ran[k++]!);
}

interface InstallContext {
  client: TailscaleApiClient;
  clock: Clock;
  repo: Repository;
  password?: string;
  signal: AbortSignal;
}

function abortedMessage(signal: AbortSignal, name: string): { message: string; reason: InstallReason | null; status: InstallStatus } {
  return signal.reason === "deadline"
    ? { status: "failed", reason: "unreachable", message: `${name} did not finish in ${INSTALL_DEADLINE_MS / 60_000} minutes; the session was closed.` }
    : { status: "cancelled", reason: null, message: `The install on ${name} was cancelled; the session was closed.` };
}

async function installOne(m: MachineInstallPlan, ctx: InstallContext, deps: TailscaleDeps): Promise<MachineInstallResult> {
  const machine = requireMachine(m.machine, deps);
  const secrets = ctx.password ? [ctx.password] : [];
  const nonce = (deps.nonce ?? newNonce)();
  const mode = m.sudo!;

  // 1. sudo works and the current settings, before any key exists.
  const pre = await runElevated(m.machine, mode, PREFS_SCRIPT, { password: ctx.password, signal: ctx.signal, timeoutMs: 60_000, nonce }, deps);
  if (ctx.signal.aborted) {
    const a = abortedMessage(ctx.signal, m.machine);
    return result(m, a.status, a.message, { reason: a.reason });
  }
  const preOut = parseMarkedOutput(pre.stdout);
  if (pre.code !== 0 || !pre.stdout.includes("SV:SUDO_OK")) {
    const kind = classifySshError(pre.stderr, pre.code, { batchMode: true });
    const reason: InstallReason = kind.reason === "failed" && pre.code === 1 ? "sudo" : kind.reason;
    return result(m, "failed", reason === "sudo" ? `sudo on ${m.machine} did not accept the password or the user; nothing changed and no key was created.` : `${machineReasonHint(kind.reason, machine)} ${cleanRemote(pre.stderr.trim(), { maxLength: 300, secrets })}`.trim(), { reason });
  }
  let flags: string[] = [];
  if (m.probe?.installed) {
    const prefs = preOut.blocks.get("PREFS");
    if (!prefs) return result(m, "failed", `Could not read the current Tailscale settings on ${m.machine}, which tailscale up must repeat to keep them. Nothing changed and no key was created.`, { reason: "failed" });
    try {
      flags = remoteSettingsFlags(prefs, undefined, m.probe.hostname);
    } catch {
      return result(m, "failed", `The Tailscale settings on ${m.machine} could not be read. Nothing changed and no key was created.`, { reason: "failed" });
    }
  }
  const upArgv = ["tailscale", "up", "--auth-key=file:/dev/stdin", `--advertise-tags=${TAG}`, ...flags, "--timeout=30s"];
  if (!isEnrollArgv(upArgv)) return result(m, "refused", `A current setting on ${m.machine} cannot be repeated safely by SetupVibe; nothing changed.`, { reason: "unsupported-system" });

  // 2. The single use key of this machine.
  const key = await createEntryKey({ hours: ENTRY_KEY_HOURS, description: `setupvibe ${m.machine}` }, { client: ctx.client });
  secrets.push(key.key);
  const dropKey = async (): Promise<boolean> => {
    try {
      await deleteEntryKey(key.id, { client: ctx.client });
      return true;
    } catch {
      return false;
    }
  };
  const failWith = async (status: InstallStatus, reason: InstallReason | null, message: string): Promise<MachineInstallResult> => {
    const deleted = await dropKey();
    const note = deleted ? ` The key ${key.id} was deleted.` : ` The key ${key.id} could not be deleted: it expires in ${ENTRY_KEY_HOURS} hour, or delete it in the Tailscale admin console.`;
    return result(m, status, `${ctx.client.redact(message).replaceAll(key.key, "tskey-••••")}${note}`, { reason, keyId: key.id, keyDeleted: deleted });
  };

  try {
    // 3. The install session, with the key only inside the script on stdin.
    const system = (m.probe?.system?.id ?? "debian") as "debian" | "ubuntu";
    const script = buildInstallScript({ system, codename: m.probe?.system?.codename ?? "", repo: ctx.repo, key: key.key, upArgv });
    const res = await runElevated(m.machine, mode, script, { password: ctx.password, signal: ctx.signal, timeoutMs: INSTALL_DEADLINE_MS, nonce }, deps);
    if (ctx.signal.aborted) {
      const a = abortedMessage(ctx.signal, m.machine);
      return await failWith(a.status, a.reason, a.message);
    }
    const out = parseMarkedOutput(res.stdout);
    const failed = out.fields.get("fail");
    const stderr = cleanRemote(res.stderr.trim(), { maxLength: 300, secrets });
    if (res.timedOut || res.code === 255) {
      const kind = classifySshError(res.stderr, 255, { batchMode: true });
      return await failWith("failed", kind.reason, `The SSH session with ${m.machine} ended before the install finished; the next install starts from what the machine has. ${stderr}`.trim());
    }
    if (failed) {
      const why = failed === "no-file-form" ? "the installed Tailscale client does not accept --auth-key=file:, and the key is never passed as an argument" : `the step ${cleanRemote(failed, { maxLength: 64 })} failed`;
      return await failWith("failed", failed === "no-file-form" ? "unsupported-system" : "failed", `Installing Tailscale on ${m.machine}: ${why}. ${stderr}`.trim());
    }
    const already = out.fields.get("up");
    const status = parseTailscaleStatus(out.blocks.get("TS"));
    if (already) {
      const deleted = await dropKey();
      if (status?.nodeId) addMachineOrigin(m.machine, "tailscale", status.nodeId, deps);
      return result(m, "skipped", `${m.machine} changed while the plan waited (${cleanRemote(already, { maxLength: 64 })}); tailscale up was not run.`, { reason: "already-connected", nodeId: status?.nodeId ?? null, keyId: key.id, keyDeleted: deleted });
    }
    if (out.fields.get("up_rc") !== "0") {
      return await failWith("failed", "failed", `tailscale up on ${m.machine} failed: ${stderr || "no confirmation"}`);
    }
    if (status?.state !== "Running" || !status.nodeId) {
      return await failWith("failed", "failed", `tailscale up on ${m.machine} ended with the state ${status?.state ?? "unknown"}, not Running.`);
    }
    // 4. The node in the device list of the tailnet.
    for (let attempt = 0; attempt < DEVICE_CHECKS; attempt++) {
      if (attempt) await ctx.clock.sleep(DEVICE_CHECK_PAUSE_MS, ctx.signal).catch(() => {});
      if (ctx.signal.aborted) break;
      const devices = await devicesOf(ctx.client, deps).catch(() => [] as NetworkDevice[]);
      const node = devices.find((d) => d.id === status.nodeId || d.legacyId === status.nodeId);
      if (node) {
        addMachineOrigin(m.machine, "tailscale", node.id, deps);
        return result(m, "connected", `${m.machine} is connected to the tailnet as ${node.name}.`, { reason: null, nodeId: node.id, keyId: key.id, keyDeleted: false });
      }
    }
    if (ctx.signal.aborted) {
      const a = abortedMessage(ctx.signal, m.machine);
      return await failWith(a.status, a.reason, a.message);
    }
    return await failWith("failed", "failed", `${m.machine} says Running, but its node ${status.nodeId} is not in the tailnet device list.`);
  } catch (e) {
    return await failWith("failed", ((e as AppError)?.details?.reason as InstallReason | undefined) ?? "failed", cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 300, secrets }));
  }
}

/* --------------------------------------------------------- use-address */

/** The remote status read of use-address, without sudo. */
export const TS_STATUS_SCRIPT = `printf 'SV:TS_STATUS\\n'
if command -v tailscale >/dev/null 2>&1; then
  j=$(tailscale status --json --peers=false 2>/dev/null || tailscale status --json 2>/dev/null)
  if [ -n "$j" ]; then printf 'SV:TS_BEGIN\\n%s\\nSV:TS_END\\n' "$j"; fi
fi
printf 'SV:END\\n'
`;

/** The login test on the new address. */
export const LOGIN_TEST_SCRIPT = "printf 'SV_LOGIN_OK\\n'\n";

export interface UseAddressResult {
  machine: string;
  previousAddress: string;
  address: string;
  nodeId: string | null;
  fingerprint: string;
}

/**
 * Switches a machine to its tailnet address (or MagicDNS name with `dns`)
 * after the same host key and a real login on the new address.
 */
export async function useTailscaleAddress(name: string, options: { dns?: boolean }, deps: TailscaleDeps = {}): Promise<UseAddressResult> {
  const clock = deps.clock ?? systemClock;
  const target = await resolveTarget(name, deps, { remoteCommand: ["sh", "-s"] });
  const machine = target.machine;
  const read = await sshRunnerOf(deps)({ argv: target.argv, stdin: TS_STATUS_SCRIPT, timeoutMs: STATUS_DEADLINE_MS, signal: deps.signal });
  if (read.code !== 0) {
    const kind = classifySshError(read.stderr, read.code, { batchMode: true });
    throw new AppError(ExitCode.NETWORK_OR_API, machineReasonHint(kind.reason, machine), { machine: name, reason: kind.reason });
  }
  const status = parseTailscaleStatus(parseMarkedOutput(read.stdout).blocks.get("TS"));
  const ipv4 = status?.ips.find((ip) => /^\d+\.\d+\.\d+\.\d+$/.test(ip));
  if (!status || status.state !== "Running" || !ipv4) {
    throw error.notFound(`${name} has no node connected to the tailnet. Install Tailscale first with: ${cmd()} machines tailscale install ${name}`, { machine: name, reason: "failed" });
  }
  const next = validateAddress(options.dns ? (status.dnsName ?? "") || ipv4 : ipv4);
  if (next.toLowerCase() === machine.address.toLowerCase()) {
    return { machine: name, previousAddress: machine.previousAddress ?? machine.address, address: machine.address, nodeId: status.nodeId, fingerprint: machine.hostFingerprint ?? "" };
  }

  // The confirmed identity of the current address.
  const known = await lookupKnownHost(machine.address, machine.port, deps);
  const confirmed = new Set(known.entries.filter((e) => e.marker !== "@revoked").map((e) => e.fingerprint));
  if (machine.hostFingerprint) {
    if (!confirmed.has(machine.hostFingerprint)) throw new AppError(ExitCode.NETWORK_OR_API, machineReasonHint("identity-changed", machine), { machine: name, reason: "identity-changed" });
    confirmed.clear();
    confirmed.add(machine.hostFingerprint);
  }
  const scanned = await scanHostKeys(next, machine.port, deps);
  const same = scanned.filter((k) => confirmed.has(k.fingerprint));
  if (!same.length) {
    throw new AppError(ExitCode.NETWORK_OR_API, `The address ${next} presents another SSH host key than the one confirmed for ${name}. The address did not change.`, { machine: name, reason: "identity-changed" });
  }
  // known_hosts may already hold the new address with another key (an older machine there).
  const lookupNew = await lookupKnownHost(next, machine.port, deps);
  if (lookupNew.revoked || (lookupNew.found && !lookupNew.entries.some((e) => e.marker !== "@revoked" && confirmed.has(e.fingerprint)))) {
    throw new AppError(ExitCode.NETWORK_OR_API, `known_hosts already holds another SSH host key for ${next}. Check it and remove the old line with ssh-keygen -R ${knownHostTarget(next, machine.port)}; the address did not change.`, { machine: name, reason: "identity-changed" });
  }

  // A real login on the new address, against a known_hosts with only that key.
  const dir = mkdtempSync(join(tmpdir(), "sv-use-address-"));
  const tempKnownHosts = join(dir, "known_hosts");
  try {
    const hostTarget = knownHostTarget(next, machine.port);
    writeFileSync(tempKnownHosts, same.map((k) => `${hostTarget} ${k.type} ${k.keyBase64}\n`).join(""), { mode: 0o600 });
    const argv = buildSshArgv({ ...machine, address: next }, { remoteCommand: ["sh", "-s"] });
    argv.splice(1, 0, "-o", `UserKnownHostsFile=${tempKnownHosts}`);
    const ctl = new AbortController();
    const onOuter = () => ctl.abort("cancel");
    deps.signal?.addEventListener("abort", onOuter, { once: true });
    const timer = new AbortController();
    clock.sleep(STATUS_DEADLINE_MS, timer.signal).then(() => ctl.abort("deadline"), () => {});
    let login;
    try {
      login = await sshRunnerOf(deps)({ argv, stdin: LOGIN_TEST_SCRIPT, timeoutMs: STATUS_DEADLINE_MS, signal: ctl.signal });
    } finally {
      timer.abort();
      deps.signal?.removeEventListener("abort", onOuter);
    }
    if (ctl.signal.aborted || login.timedOut) {
      throw new AppError(ExitCode.NETWORK_OR_API, `The login test on ${next} did not answer in ${STATUS_DEADLINE_MS / 1000} s. ${name} keeps ${machine.address}.`, { machine: name, reason: "unreachable" });
    }
    if (login.code !== 0 || !login.stdout.includes("SV_LOGIN_OK")) {
      const kind = classifySshError(login.stderr, login.code, { batchMode: true });
      throw new AppError(ExitCode.NETWORK_OR_API, `The login test on ${next} failed (${cleanRemote(login.stderr.trim() || kind.reason, { maxLength: 300 })}). ${name} keeps ${machine.address}.`, { machine: name, reason: kind.reason });
    }

    // Only now: known_hosts grows by the confirmed key, then the address changes.
    if (!lookupNew.found) appendKnownHostLines(knownHostsPath(deps.home), same, hostTarget);
    const previous = machine.address;
    editMachine(name, { address: next }, deps);
    const fingerprint = machine.hostFingerprint ?? same[0]!.fingerprint;
    setMachineHostFingerprint(name, fingerprint, deps);
    if (status.nodeId) addMachineOrigin(name, "tailscale", status.nodeId, deps);
    return { machine: name, previousAddress: previous, address: next, nodeId: status.nodeId, fingerprint };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
