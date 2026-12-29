/**
 * Remote SetupVibe init on managed Debian/Ubuntu machines (spec 0119,
 * FR-005, DEC-005, DEC-006, NFR-001, NFR-003, NFR-005, AC-014..AC-016).
 *
 * Downloads `install.sh` from the `v2` branch (`INSTALL_SH_URL` in
 * `shared/repo.ts`), stages the SSH public key in a remote 0600 temporary
 * file removed by a trap even on failure, and runs `remote init` without
 * any Tailscale auth key (enrollment happens via `machines tailscale install`).
 * Account passwords are read only in a hidden terminal prompt and travel
 * strictly on stdin (after the sudo password when applicable).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { readSecret } from "../core/cli/input.ts";
import { INSTALL_SH_URL } from "../repo.ts";
import { classifyRemoteFailure, nowIso, type ActionErrorReason, type MachineActionDeps } from "./actions.ts";
import { recordMachineRun, type RunFinalState } from "./runs.ts";
import { classifySshError, machineReasonHint, resolveTarget, shellQuote, sshRunnerOf } from "./ssh.ts";
import { cleanRemote, parseMarkedOutput } from "./status.ts";
import { expandTilde, requireMachine, validateUser } from "./store.ts";
import { newNonce, parseSudoProbe, runElevated, SUDO_PROBE_LINES, sudoRefusal, type SudoMode } from "./sudo.ts";

export const REMOTE_INIT_DEADLINE_MS = 10 * 60_000;
const SUPPORTED_OS = new Set(["debian", "ubuntu"]);
const PUBLIC_KEY_RE = /^(ssh-(ed25519|rsa|dss)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com)\s+[A-Za-z0-9+/=]+(?:\s+[^\r\n]*)?$/;

/** Read-only probe for OS, sudo, curl and existing setupvibe binary. */
export const REMOTE_INIT_PROBE_SCRIPT = `LC_ALL=C
export LC_ALL
osv() { sed -n "s/^$1=//p" /etc/os-release 2>/dev/null | head -n 1 | sed 's/^"//; s/"$//'; }
if [ -r /etc/os-release ]; then
  printf 'SV:os_id=%s\\n' "$(osv ID | tr 'A-Z' 'a-z')"
  printf 'SV:os_version=%s\\n' "$(osv VERSION_ID)"
  printf 'SV:os_name=%s\\n' "$(osv PRETTY_NAME)"
else
  printf 'SV:os_id=\\n'
fi
${SUDO_PROBE_LINES}
if command -v curl >/dev/null 2>&1; then printf 'SV:curl=yes\\n'; else printf 'SV:curl=no\\n'; fi
if command -v setupvibe >/dev/null 2>&1; then
  printf 'SV:setupvibe_version=%s\\n' "$(setupvibe --version 2>/dev/null | head -n 1)"
else
  printf 'SV:setupvibe_version=\\n'
fi
printf 'SV:END\\n'
`;

export interface RemoteInitOptions {
  user: string;
  sshKeyPath?: string;
  nopasswd?: boolean;
  passwordStdin?: boolean;
  reinstall?: boolean;
}

export interface RemoteInitPlan {
  machine: string;
  address: string;
  sshUser: string;
  user: string;
  sshKeyPath: string | null;
  publicKey: string | null;
  nopasswd: boolean;
  passwordStdin: boolean;
  reinstall: boolean;
  system: { id: string | null; version: string | null; name: string | null } | null;
  sudo: SudoMode;
  installedVersion: string | null;
  action: "install" | "refuse";
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
  steps: string[];
}

export interface RemoteInitResult {
  machine: string;
  state: RunFinalState;
  code: number;
  remoteData: Record<string, unknown> | null;
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
  next: string;
  runWarning?: string;
}

/** Reads and validates a single OpenSSH public key line; never accepts private key files. */
export function readPublicKeyFile(rawPath: string, home?: string): string {
  const path = expandTilde(rawPath.trim(), home);
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw error.usage(`Public key file not found: ${rawPath}`, { option: "--ssh-key" });
  }
  const content = readFileSync(path, "utf8");
  if (/PRIVATE KEY/i.test(content)) {
    throw error.usage(`Refusing to read a private key file (${rawPath}). Pass the .pub public key file instead.`, {
      option: "--ssh-key",
    });
  }
  const line = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("#"));
  if (!line || !PUBLIC_KEY_RE.test(line) || !blobMatchesType(line)) {
    throw error.usage(`Invalid OpenSSH public key in ${rawPath}.`, { option: "--ssh-key" });
  }
  return line;
}

/**
 * The base64 body of an OpenSSH public key starts with its own type, as a
 * length-prefixed string: a line that only looks like a key (`ssh-rsa A
 * <anything>`) is refused, so the plan never carries other text of a file
 * (spec 0119, FR-009, NFR-001).
 */
function blobMatchesType(line: string): boolean {
  const [type, body] = line.split(/\s+/);
  if (!type || !body || body.length < 40 || !/^[A-Za-z0-9+/]+={0,3}$/.test(body)) return false;
  const blob = Buffer.from(body, "base64");
  if (blob.length < 4 + type.length) return false;
  return blob.readUInt32BE(0) === type.length && blob.subarray(4, 4 + type.length).toString("latin1") === type;
}

/** Prompts for the new remote account password in a hidden terminal field. */
export async function askAccountPassword(
  machineName: string,
  user: string,
  deps: MachineActionDeps = {},
): Promise<string> {
  if (!deps.interactive) {
    throw error.usage(
      `--password-stdin requires an interactive terminal to read the account password safely.`,
      { option: "--password-stdin" },
    );
  }
  const ask = deps.promptSecret ?? readSecret;
  const value = await ask(`Account password for ${user} on ${machineName}`);
  if (!value || /[\r\n\0]/.test(value)) {
    throw error.usage("The account password must be one non-empty line.", { option: "--password-stdin" });
  }
  return value;
}

/** Builds a non-mutating plan for remote SetupVibe init on one machine. */
export async function planMachineRemoteInit(
  name: string,
  options: RemoteInitOptions,
  deps: MachineActionDeps = {},
): Promise<RemoteInitPlan> {
  const machine = requireMachine(name, deps);
  const user = validateUser(options.user);
  const nopasswd = options.nopasswd === true;
  const passwordStdin = options.passwordStdin === true;
  const reinstall = options.reinstall === true;

  if (nopasswd && passwordStdin) {
    throw error.usage("Choose either --nopasswd or --password-stdin, not both.", { option: "--nopasswd" });
  }
  if (nopasswd && !options.sshKeyPath) {
    throw error.usage("--nopasswd requires --ssh-key <public-key-file>.", { option: "--ssh-key" });
  }
  if (passwordStdin && !deps.interactive) {
    throw error.usage("--password-stdin requires an interactive terminal.", { option: "--password-stdin" });
  }

  const publicKey = options.sshKeyPath ? readPublicKeyFile(options.sshKeyPath, deps.home) : null;
  const steps = [
    `Download install.sh from ${INSTALL_SH_URL}`,
    ...(publicKey ? ["Stage SSH public key in a remote 0600 temporary file (removed on exit)"] : []),
    `Run setupvibe remote init --user ${user} ${nopasswd ? "--nopasswd" : passwordStdin ? "--password-stdin" : ""} --yes --non-interactive --json`.replace(/\s+/g, " "),
  ];

  const target = await resolveTarget(machine.name, deps, { remoteCommand: ["sh", "-s"] });
  const res = await sshRunnerOf(deps)({
    argv: target.argv,
    stdin: REMOTE_INIT_PROBE_SCRIPT,
    timeoutMs: 15_000,
    signal: deps.signal,
  });

  if (res.code !== 0) {
    const kind = classifySshError(res.stderr, res.code, { batchMode: true });
    return {
      machine: machine.name,
      address: machine.address,
      sshUser: machine.user,
      user,
      sshKeyPath: options.sshKeyPath ?? null,
      publicKey,
      nopasswd,
      passwordStdin,
      reinstall,
      system: null,
      sudo: "none",
      installedVersion: null,
      action: "refuse",
      reason: kind.reason,
      message: cleanRemote(res.stderr.trim() || `Probe exited with code ${res.code}.`, { maxLength: 500 }),
      hint: machineReasonHint(kind.reason, machine),
      steps,
    };
  }

  const { fields } = parseMarkedOutput(res.stdout);
  const osId = (fields.get("os_id") ?? "").trim().toLowerCase() || null;
  const osVersion = (fields.get("os_version") ?? "").trim() || null;
  const osName = (fields.get("os_name") ?? "").trim() || null;
  const system = { id: osId, version: osVersion, name: osName };
  const mode = parseSudoProbe(res.stdout);
  const hasCurl = fields.get("curl") === "yes";
  const installedVersion = (fields.get("setupvibe_version") ?? "").trim() || null;

  const base = {
    machine: machine.name,
    address: machine.address,
    sshUser: machine.user,
    user,
    sshKeyPath: options.sshKeyPath ?? null,
    publicKey,
    nopasswd,
    passwordStdin,
    reinstall,
    system,
    sudo: mode,
    installedVersion,
    steps,
  };

  if (!osId || !SUPPORTED_OS.has(osId)) {
    return {
      ...base,
      action: "refuse",
      reason: "unsupported-system",
      message: `Remote init requires Debian or Ubuntu (found ${osId ?? "unknown"}).`,
      hint: "Only Debian and Ubuntu servers are supported for remote init.",
    };
  }

  if (installedVersion && !reinstall) {
    return {
      ...base,
      action: "refuse",
      reason: "already-installed",
      message: `SetupVibe is already installed on ${machine.name} (${installedVersion}).`,
      hint: `Pass --reinstall to run remote init again.`,
    };
  }

  if (!hasCurl) {
    return {
      ...base,
      action: "refuse",
      reason: "missing-curl",
      message: `curl is required on ${machine.name} to download install.sh.`,
      hint: "Install curl on the server with: apt-get update && apt-get install -y curl",
    };
  }

  if (mode === "none") {
    return {
      ...base,
      action: "refuse",
      reason: "sudo",
      message: `${machine.user} on ${machine.name} cannot use sudo.`,
      hint: `Connect as root or grant sudo to ${machine.user}.`,
    };
  }

  if (mode === "password" && !deps.interactive) {
    const refusal = sudoRefusal(machine.name, "remote-init");
    return {
      ...base,
      action: "refuse",
      reason: "sudo",
      message: refusal.message,
      hint: String(refusal.details?.command ?? ""),
    };
  }

  return {
    ...base,
    action: "install",
    reason: null,
    message: `Install SetupVibe remote on ${machine.name} (${osName ?? osId}) for working user ${user}.`,
    hint: null,
  };
}

/** Builds the remote POSIX script for `remote init` (never includes Tailscale auth keys). */
export function buildRemoteInitScript(plan: RemoteInitPlan, options: { accountPassword?: string } = {}): string {
  const nonce = newNonce();
  const keyEof = `SV_PUBKEY_${nonce}`;
  const passEof = `SV_PASS_${nonce}`;
  const lines: string[] = [
    "set -eu",
    "export LC_ALL=C",
    "umask 077",
    'sv_inst=$(mktemp /tmp/setupvibe-install.XXXXXX)',
    'sv_key=""',
    `trap 'rm -f "$sv_key" "$sv_inst"' EXIT INT TERM`,
  ];

  if (plan.publicKey) {
    lines.push(
      'sv_key=$(mktemp /tmp/setupvibe-key.XXXXXX)',
      'chmod 600 "$sv_key"',
      `cat <<'${keyEof}' > "$sv_key"`,
      plan.publicKey,
      keyEof,
    );
  }

  lines.push(
    `if ! curl -fsSL ${shellQuote(INSTALL_SH_URL)} -o "$sv_inst"; then`,
    `  printf 'SV:FAIL=download\\n'`,
    "  exit 8",
    "fi",
  );

  const initArgs: string[] = ["remote", "init", "--user", shellQuote(plan.user)];
  if (plan.publicKey) initArgs.push("--ssh-key", '"$sv_key"');
  if (plan.nopasswd) initArgs.push("--nopasswd");
  if (plan.passwordStdin) initArgs.push("--password-stdin");
  initArgs.push("--yes", "--non-interactive", "--json");

  if (plan.passwordStdin && options.accountPassword !== undefined) {
    // Feed the account password strictly on stdin of `sh "$sv_inst" remote init --password-stdin`.
    lines.push(
      "rc=0",
      `out=$(sh "$sv_inst" ${initArgs.join(" ")} <<'${passEof}'`,
      options.accountPassword,
      passEof,
      ") || rc=$?",
    );
  } else {
    lines.push("rc=0", `out=$(sh -s -- ${initArgs.join(" ")} < "$sv_inst") || rc=$?`);
  }

  lines.push(
    "printf 'SV:JSON_BEGIN\\n%s\\nSV:JSON_END\\nSV:END\\n' \"$out\"",
    'exit "$rc"',
  );

  return `${lines.join("\n")}\n`;
}

export interface ExecuteRemoteInitOptions {
  sudoPassword?: string;
  accountPassword?: string;
}

/** Executes a planned remote init on one machine and records the run. */
export async function executeMachineRemoteInit(
  plan: RemoteInitPlan,
  options: ExecuteRemoteInitOptions = {},
  deps: MachineActionDeps = {},
): Promise<RemoteInitResult> {
  const origin = deps.origin ?? "cli";
  const edition = currentEditionId();
  const next = `Enroll this machine in Tailscale with: ${manifest.bin} ${edition} machines tailscale install ${plan.machine}`;
  const startedAt = nowIso(deps);
  const secrets = [options.sudoPassword, options.accountPassword].filter((s): s is string => Boolean(s));

  const finish = (result: RemoteInitResult): RemoteInitResult => {
    const rec = recordMachineRun(
      {
        machine: result.machine,
        action: "remote-init",
        origin,
        startedAt,
        finishedAt: nowIso(deps),
        code: result.code,
        state: result.state,
        summary: result.message,
        secrets,
        bestEffort: true,
      },
      deps,
    );
    return rec.warning ? { ...result, runWarning: rec.warning } : result;
  };

  if (plan.action === "refuse") {
    return finish({
      machine: plan.machine,
      state: "refused",
      code: plan.reason === "sudo" ? ExitCode.SUDO_PASSWORD : ExitCode.USAGE,
      remoteData: null,
      reason: plan.reason,
      message: plan.message,
      hint: plan.hint,
      next,
    });
  }

  if (plan.passwordStdin && !options.accountPassword) {
    throw error.usage("Account password is required when --password-stdin is set.", { option: "--password-stdin" });
  }

  const machine = requireMachine(plan.machine, deps);
  const script = buildRemoteInitScript(plan, { accountPassword: options.accountPassword });

  try {
    const res = await runElevated(
      plan.machine,
      plan.sudo,
      script,
      { password: options.sudoPassword, timeoutMs: REMOTE_INIT_DEADLINE_MS, signal: deps.signal },
      deps,
    );

    if (res.timedOut) {
      return finish({
        machine: plan.machine,
        state: "timeout",
        code: 124,
        remoteData: null,
        reason: "timeout",
        message: `Remote init on ${plan.machine} timed out.`,
        hint: null,
        next,
      });
    }

    const { blocks, fields } = parseMarkedOutput(res.stdout);
    if (fields.get("FAIL") === "download") {
      return finish({
        machine: plan.machine,
        state: "failed",
        code: ExitCode.NETWORK_OR_API,
        remoteData: null,
        reason: "unreachable",
        message: `Could not download ${INSTALL_SH_URL} from ${plan.machine}.`,
        hint: "Check outbound HTTPS access from the server and retry.",
        next,
      });
    }

    const rawJson = blocks.get("JSON");
    let parsedData: Record<string, unknown> | null = null;
    if (rawJson) {
      try {
        const cleanJson = cleanRemote(rawJson, { maxLength: 65_536, secrets });
        const parsed = JSON.parse(cleanJson) as Record<string, unknown>;
        parsedData =
          parsed && typeof parsed.data === "object" && parsed.data !== null
            ? (parsed.data as Record<string, unknown>)
            : parsed;
      } catch {
        parsedData = null;
      }
    }

    if (res.code === 0) {
      return finish({
        machine: plan.machine,
        state: "ok",
        code: 0,
        remoteData: parsedData,
        reason: null,
        message: `SetupVibe remote initialized on ${plan.machine} for user ${plan.user}.`,
        hint: null,
        next,
      });
    }

    const kind = classifyRemoteFailure(res, true);
    const msg = cleanRemote(res.stderr.trim() || `Remote init exited with code ${res.code}.`, { maxLength: 500, secrets });
    return finish({
      machine: plan.machine,
      state: kind.status === "refused" ? "refused" : "failed",
      code: res.code,
      remoteData: parsedData,
      reason: kind.reason,
      message: msg,
      hint: kind.reason === "failed" ? null : machineReasonHint(kind.reason, machine),
      next,
    });
  } catch (e) {
    const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed";
    return finish({
      machine: plan.machine,
      state: "failed",
      code: e instanceof AppError ? e.code : ExitCode.GENERIC_ERROR,
      remoteData: null,
      reason,
      message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500, secrets }),
      hint: null,
      next,
    });
  }
}
