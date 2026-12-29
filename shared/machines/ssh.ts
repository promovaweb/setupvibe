/**
 * Secure SSH execution, host identity verification, known_hosts management,
 * remote shell escaping and output sanitization
 * (spec 0118, FR-008, FR-009, FR-015, AC-015..AC-018, AC-031).
 *
 * Host key verification is never disabled: every `ssh` argv includes
 * `StrictHostKeyChecking=yes`, `UpdateHostKeys=no` and `ConnectTimeout=5`
 * before `--` and the target, which overrides `~/.ssh/config` (R-008).
 * Password login happens only when `ssh` itself prompts on an interactive
 * terminal; `sshpass`, `SSHPASS` and `--password-stdin` are never used.
 */
import { createHash, createHmac, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, openSync, closeSync, readFileSync, readSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { reasonHint, type HostReason } from "../ansible/connect.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { maskSecrets } from "../state/log.ts";
import { homedir } from "../system/home.ts";
import { requireMachine, setMachineHostFingerprint, validateAddress, validatePort, validateSshAlias, validateUser, type Machine, type MachinesStoreDeps } from "./store.ts";

export interface SshRunRequest {
  argv: string[];
  stdin?: string;
  timeoutMs?: number;
  interactive?: boolean;
  env?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

export interface SshRunResult {
  code: number;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
}

export type SshRunner = (req: SshRunRequest) => Promise<SshRunResult>;

export interface SshDeps extends MachinesStoreDeps {
  run?: SshRunner;
  which?: (program: string) => boolean;
  interactive?: boolean;
}

export type MachineErrorReason =
  | "identity-changed"
  | "identity-unknown"
  | "access"
  | "needs-key"
  | "needs-agent"
  | "sudo"
  | "unreachable"
  | "failed";

/** Fixed OpenSSH options placed before `--` so they override `~/.ssh/config` (R-008). */
export const FIXED_SSH_OPTIONS: readonly string[] = Object.freeze([
  "-o",
  "StrictHostKeyChecking=yes",
  "-o",
  "UpdateHostKeys=no",
  "-o",
  "ConnectTimeout=5",
]);

/* ----------------------------------------------------- Escaping & cleaning */

/** Single-quotes a value for a POSIX remote shell (`'` -> `'\''`). */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

const ANSI_OSC = /\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g;
const ANSI_CSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
const ANSI_ESC = /\u001b[@-Z\\-_]/g;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;
const TSKEY_PATTERN = /tskey-[A-Za-z0-9_-]+/g;

/**
 * Strips terminal control sequences, masks known secrets and Tailscale keys,
 * and truncates to `maxLength` (512 by default, 500 for error messages).
 */
export function sanitizeRemoteText(
  text: string,
  options: { maxLength?: number; secrets?: readonly string[] } = {},
): string {
  const maxLength = options.maxLength ?? 512;
  let clean = text
    .replace(ANSI_OSC, "")
    .replace(ANSI_CSI, "")
    .replace(ANSI_ESC, "")
    .replace(CONTROL_CHARS, "");
  clean = clean.replace(TSKEY_PATTERN, "tskey-••••");
  for (const secret of options.secrets ?? []) {
    if (secret && secret.length > 0) clean = clean.replaceAll(secret, "••••");
  }
  clean = maskSecrets(clean);
  if (clean.length > maxLength) return clean.slice(0, maxLength);
  return clean;
}

/* -------------------------------------------------------------- Execution */

export function requireSshProgram(program: "ssh" | "ssh-keyscan" | "ssh-keygen" | "ssh-add", deps: SshDeps): void {
  const which = deps.which ?? ((name: string) => Boolean(Bun.which(name)));
  if (!which(program)) {
    throw error.notFound(
      `Required OpenSSH program "${program}" was not found. Install it with: ${manifest.bin} ${currentEditionId()} install openssh-client`,
      { program },
    );
  }
}

/** Default real runner using `Bun.spawn`; tests always inject a fake `SshRunner`. */
export const defaultSshRunner: SshRunner = async (req) => {
  // When both `interactive` and `stdin` are set (e.g. password login to `sh -s`),
  // ssh prompts for the password on `/dev/tty`, so we keep `stdin` as the script,
  // pipe `stdout` to read the script marker, and inherit `stderr` on the terminal.
  const hasStdin = req.stdin !== undefined;
  const proc = Bun.spawn(req.argv, {
    stdin: hasStdin ? new TextEncoder().encode(req.stdin!) : req.interactive ? "inherit" : "ignore",
    stdout: req.interactive && !hasStdin ? "inherit" : "pipe",
    stderr: req.interactive ? "inherit" : "pipe",
    env: req.env ? { ...process.env, ...req.env } : process.env,
  });

  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const onAbort = () => {
    try {
      proc.kill();
    } catch {
      // already exited
    }
  };
  if (req.signal) {
    if (req.signal.aborted) onAbort();
    else req.signal.addEventListener("abort", onAbort, { once: true });
  }
  if (req.timeoutMs && req.timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true;
      try {
        proc.kill();
      } catch {
        // already exited
      }
    }, req.timeoutMs);
  }

  try {
    const readStdout = !(req.interactive && !hasStdin) && proc.stdout;
    const readStderr = !req.interactive && proc.stderr;
    const [stdout, stderr, code] = await Promise.all([
      readStdout ? new Response(proc.stdout).text() : Promise.resolve(""),
      readStderr ? new Response(proc.stderr).text() : Promise.resolve(""),
      proc.exited,
    ]);
    return { code, stdout, stderr, ...(timedOut ? { timedOut: true } : {}) };
  } finally {
    if (timer) clearTimeout(timer);
    if (req.signal) req.signal.removeEventListener("abort", onAbort);
  }
};

export function sshRunnerOf(deps: SshDeps): SshRunner {
  return deps.run ?? defaultSshRunner;
}

/* ---------------------------------------------------------- Target & argv */

export interface SshTargetInput {
  name: string;
  address: string;
  user: string;
  port: number;
  keyPath?: string | null;
  sshAlias?: string | null;
}

export interface BuildSshArgvOptions {
  /** Defaults to `true` (non-interactive). Set `false` only on an interactive terminal. */
  batchMode?: boolean;
  /** Explicit private key path override. */
  keyPath?: string | null;
  /** Remote command tokens placed after destination (e.g. `["sh", "-s"]`). */
  remoteCommand?: string[];
  /** Optional identities-only flag when an explicit keyPath is passed. */
  identitiesOnly?: boolean;
  /** Strict single-key verification mode: disables multiplexing, requires publickey only and enables `-v` for fingerprint confirmation. */
  strictKeyTest?: boolean;
}

/**
 * Builds an OpenSSH argv with strict host key verification always enabled and
 * `--` before the destination so no host or user can be parsed as an option.
 */
export function buildSshArgv(target: SshTargetInput, options: BuildSshArgvOptions = {}): string[] {
  const address = validateAddress(target.address);
  const user = validateUser(target.user);
  const port = validatePort(target.port);
  const alias = target.sshAlias ? validateSshAlias(target.sshAlias) : null;
  const keyPath = options.keyPath !== undefined ? options.keyPath : (target.keyPath ?? null);

  const argv: string[] = ["ssh", ...FIXED_SSH_OPTIONS];
  if (options.batchMode !== false) {
    argv.push("-o", "BatchMode=yes");
  }
  if (options.strictKeyTest) {
    argv.push(
      "-v",
      "-o",
      "ControlMaster=no",
      "-o",
      "ControlPath=none",
      "-o",
      "PreferredAuthentications=publickey",
      "-o",
      "PubkeyAuthentication=yes",
      "-o",
      "PasswordAuthentication=no",
      "-o",
      "KbdInteractiveAuthentication=no",
    );
  }
  if (alias) {
    // Always override HostName, user and port on the command line so edits take effect
    // while still inheriting ProxyJump / ProxyCommand from ~/.ssh/config (R-008).
    argv.push("-o", `HostName=${address}`, "-l", user, "-p", String(port));
  } else {
    argv.push("-p", String(port));
  }
  if (keyPath) {
    argv.push("-i", keyPath);
    if (options.identitiesOnly !== false) {
      argv.push("-o", "IdentitiesOnly=yes");
    }
  }
  argv.push("--", alias ?? `${user}@${address}`);
  if (options.remoteCommand?.length) {
    argv.push(...options.remoteCommand);
  }
  return argv;
}

/* -------------------------------------------------------- Error diagnosis */

export function classifySshError(
  stderr: string,
  code: number,
  options: { batchMode?: boolean; hasPassphraseKey?: boolean } = {},
): { status: "refused" | "down" | "failed"; reason: MachineErrorReason } {
  const text = stderr;
  if (/REMOTE HOST IDENTIFICATION HAS CHANGED|host key for .* has changed/i.test(text)) {
    return { status: "refused", reason: "identity-changed" };
  }
  if (/Host key verification failed|authenticity of host/i.test(text)) {
    return { status: "refused", reason: "identity-unknown" };
  }
  if (/missing sudo password|incorrect (sudo|become) password|a password is required|sorry, try again/i.test(text)) {
    return { status: "refused", reason: "sudo" };
  }
  if (/Permission denied|Too many authentication failures|Authentication fail/i.test(text)) {
    if (options.hasPassphraseKey) return { status: "refused", reason: "needs-agent" };
    if (options.batchMode && /password/i.test(text)) return { status: "refused", reason: "needs-key" };
    return { status: "refused", reason: "access" };
  }
  if (
    code === 255 &&
    /Connection timed out|Connection refused|No route to host|Could not resolve hostname|Operation timed out|Network is unreachable/i.test(text)
  ) {
    return { status: "down", reason: "unreachable" };
  }
  if (code === 255) return { status: "down", reason: "unreachable" };
  return { status: "failed", reason: "failed" };
}

export function machineReasonHint(
  reason: MachineErrorReason,
  machine: Pick<Machine, "name" | "address" | "port" | "keyPath">,
): string {
  const cmd = `${manifest.bin} ${currentEditionId()} machines`;
  switch (reason) {
    case "identity-changed":
      return reasonHint("identity-changed", machine.name, { address: machine.address, port: machine.port });
    case "identity-unknown":
      return `The SSH identity of ${machine.name} is not known yet. Review and confirm it with: ${cmd} trust ${machine.name}`;
    case "needs-key":
      return `The machine ${machine.name} requires a password login. Install an SSH key from a terminal with: ${cmd} keys install ${machine.name} --key ~/.ssh/id_ed25519.pub`;
    case "needs-agent":
      return `The SSH key for ${machine.name} has a passphrase and is not loaded in ssh-agent. Load it with: ssh-add ${machine.keyPath ?? "~/.ssh/id_ed25519"}`;
    case "access":
    case "unreachable":
    case "sudo":
      return reasonHint(reason as HostReason, machine.name, { address: machine.address, port: machine.port });
    case "failed":
      return `The machine ${machine.name} accepted the connection, but the remote command failed.`;
  }
}

/* ----------------------------------------------------------- known_hosts */

export function knownHostsPath(home = homedir()): string {
  return join(home, ".ssh", "known_hosts");
}

/** Target string as stored in `known_hosts` and accepted by `ssh-keygen -F`/`-R`. */
export function knownHostTarget(address: string, port: number): string {
  return port === 22 ? address : `[${address}]:${port}`;
}

export interface ScannedHostKey {
  type: string;
  keyBase64: string;
  fingerprint: string;
  line: string;
}

/** Computes the OpenSSH `SHA256:...` fingerprint of a public key blob. */
export function fingerprintFromBase64(keyBase64: string): string {
  const digest = createHash("sha256").update(Buffer.from(keyBase64, "base64")).digest("base64").replace(/=+$/, "");
  return `SHA256:${digest}`;
}

/** Parses one `known_hosts` or `ssh-keyscan` line into marker, host, key type, base64 blob and fingerprint. */
export function parseHostKeyLine(rawLine: string): (ScannedHostKey & { host: string; marker: string | null }) | null {
  const line = rawLine.trim();
  if (!line || line.startsWith("#")) return null;
  const parts = line.split(/\s+/);
  const hasMarker = parts[0]?.startsWith("@") ?? false;
  const marker = hasMarker ? parts[0]!.toLowerCase() : null;
  const offset = hasMarker ? 1 : 0;
  const host = parts[offset];
  const type = parts[offset + 1];
  const keyBase64 = parts[offset + 2];
  if (!host || !type || !keyBase64) return null;
  return {
    marker,
    host,
    type,
    keyBase64,
    fingerprint: fingerprintFromBase64(keyBase64),
    line: `${host} ${type} ${keyBase64}`,
  };
}

export interface KnownHostLookup {
  found: boolean;
  hashed: boolean;
  revoked: boolean;
  entries: Array<ScannedHostKey & { host: string; marker: string | null }>;
}

/**
 * Queries the user's `known_hosts` via `ssh-keygen -F`, which understands both
 * plain and `HashKnownHosts yes` (`|1|...`) entries as well as `[host]:port`.
 */
export async function lookupKnownHost(address: string, port: number, deps: SshDeps = {}): Promise<KnownHostLookup> {
  const khPath = knownHostsPath(deps.home);
  if (!existsSync(khPath)) return { found: false, hashed: false, revoked: false, entries: [] };
  const target = knownHostTarget(address, port);
  const res = await sshRunnerOf(deps)({
    argv: ["ssh-keygen", "-F", target, "-f", khPath],
    timeoutMs: 5000,
  });
  if (res.code !== 0 || !res.stdout.trim()) return { found: false, hashed: false, revoked: false, entries: [] };
  const entries = res.stdout
    .split(/\r?\n/)
    .map(parseHostKeyLine)
    .filter((e): e is ScannedHostKey & { host: string; marker: string | null } => e !== null);
  const revoked = entries.some((e) => e.marker === "@revoked");
  return {
    found: entries.length > 0,
    hashed: entries.some((e) => e.host.startsWith("|1|")),
    revoked,
    entries,
  };
}

/** Reads the host's public keys with `ssh-keyscan -T 5 -p <port> -- <address>`. */
export async function scanHostKeys(address: string, port: number, deps: SshDeps = {}): Promise<ScannedHostKey[]> {
  const validAddr = validateAddress(address);
  const validPort = validatePort(port);
  const res = await sshRunnerOf(deps)({
    argv: ["ssh-keyscan", "-T", "5", "-p", String(validPort), "--", validAddr],
    timeoutMs: 7000,
  });
  if (res.timedOut || res.code !== 0 || !res.stdout.trim()) {
    throw error.network(
      `Could not read host keys from ${knownHostTarget(validAddr, validPort)}: ${sanitizeRemoteText(res.stderr || "host did not answer", { maxLength: 500 })}`,
      { reason: "unreachable" },
    );
  }
  const target = knownHostTarget(validAddr, validPort);
  const keys: ScannedHostKey[] = [];
  for (const raw of res.stdout.split(/\r?\n/)) {
    const parsed = parseHostKeyLine(raw);
    if (!parsed) continue;
    keys.push({
      type: parsed.type,
      keyBase64: parsed.keyBase64,
      fingerprint: parsed.fingerprint,
      line: `${target} ${parsed.type} ${parsed.keyBase64}`,
    });
  }
  if (!keys.length) {
    throw error.network(`No SSH host keys returned by ${target}.`, { reason: "unreachable" });
  }
  return keys;
}

/** Hashes a `known_hosts` host field using OpenSSH's `|1|` HMAC-SHA1 format. */
function hashKnownHostEntry(host: string): string {
  const salt = randomBytes(20);
  const digest = createHmac("sha1", salt).update(host).digest();
  return `|1|${salt.toString("base64")}|${digest.toString("base64")}`;
}

/** Detects whether an existing `known_hosts` file uses hashed hostnames (`|1|...`). */
function fileUsesHashedHosts(content: string): boolean {
  const nonComment = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  return nonComment.length > 0 && nonComment.every((l) => l.startsWith("|1|"));
}

/**
 * Appends only the confirmed lines to `known_hosts` using `O_APPEND` so
 * concurrent `ssh` writes are never lost and existing bytes and file mode
 * stay untouched. Creates the file with 0600 if absent.
 */
export function appendKnownHostLines(khPath: string, keys: readonly ScannedHostKey[], hostTarget: string): void {
  const dir = dirname(khPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });

  const exists = existsSync(khPath);
  let hashed = false;
  let needsLeadingNewline = false;

  if (exists) {
    const size = statSync(khPath).size;
    if (size > 0) {
      const fd = openSync(khPath, "r");
      try {
        const lastByte = Buffer.alloc(1);
        readSync(fd, lastByte, 0, 1, size - 1);
        needsLeadingNewline = lastByte[0] !== 0x0a;
      } finally {
        closeSync(fd);
      }
      hashed = fileUsesHashedHosts(readFileSync(khPath, "utf8"));
    }
  }

  const prefix = needsLeadingNewline ? "\n" : "";
  const formatted = keys
    .map((k) => {
      const hostField = hashed ? hashKnownHostEntry(hostTarget) : hostTarget;
      return `${hostField} ${k.type} ${k.keyBase64}\n`;
    })
    .join("");
  appendFileSync(khPath, `${prefix}${formatted}`, { encoding: "utf8", mode: 0o600 });
}

export interface TrustResult {
  machine: string;
  trusted: boolean;
  alreadyTrusted: boolean;
  fingerprint: string | null;
  keys: ScannedHostKey[];
}

/**
 * Scans and optionally records the confirmed host key(s) of a machine in
 * `known_hosts`. Refuses when an existing `known_hosts` entry has a different
 * or `@revoked` key (`identity-changed`), and refuses when `--fingerprint`
 * does not match. When `confirmedKeys` is supplied (from an interactive preview),
 * writes only those already-shown keys without re-scanning.
 */
export async function trustMachine(
  machine: Machine,
  options: { fingerprint?: string; confirmed?: boolean; confirmedKeys?: readonly ScannedHostKey[] } = {},
  deps: SshDeps = {},
): Promise<TrustResult> {
  const lookup = await lookupKnownHost(machine.address, machine.port, deps);
  if (lookup.revoked) {
    throw error.network(machineReasonHint("identity-changed", machine), {
      machine: machine.name,
      reason: "identity-changed",
      revoked: true,
    });
  }

  const scanned = options.confirmedKeys?.length
    ? [...options.confirmedKeys]
    : await scanHostKeys(machine.address, machine.port, deps);

  const scannedFps = new Set(scanned.map((k) => k.fingerprint));

  // If known_hosts already has this host, verify it matches; never overwrite a changed key!
  if (lookup.found) {
    const existingFps = lookup.entries.filter((e) => e.marker !== "@revoked").map((e) => e.fingerprint);
    const matches = existingFps.some((fp) => scannedFps.has(fp));
    if (!matches) {
      throw error.network(machineReasonHint("identity-changed", machine), {
        machine: machine.name,
        reason: "identity-changed",
      });
    }
    const matchedFp = existingFps.find((fp) => scannedFps.has(fp)) ?? scanned[0]!.fingerprint;
    if (options.fingerprint && !scannedFps.has(options.fingerprint)) {
      throw error.usage(
        `Fingerprint mismatch for ${machine.name}: expected ${options.fingerprint}, host presented ${scanned.map((k) => k.fingerprint).join(", ")}.`,
        { option: "--fingerprint", reason: "fingerprint-mismatch" },
      );
    }
    setMachineHostFingerprint(machine.name, matchedFp, deps);
    return { machine: machine.name, trusted: true, alreadyTrusted: true, fingerprint: matchedFp, keys: scanned };
  }

  let selected = scanned;
  if (options.fingerprint) {
    const match = scanned.filter((k) => k.fingerprint === options.fingerprint);
    if (!match.length) {
      throw error.usage(
        `Fingerprint mismatch for ${machine.name}: expected ${options.fingerprint}, host presented ${scanned.map((k) => k.fingerprint).join(", ")}. Nothing was written to known_hosts.`,
        { option: "--fingerprint", reason: "fingerprint-mismatch" },
      );
    }
    selected = match;
  }

  if (!options.confirmed) {
    return { machine: machine.name, trusted: false, alreadyTrusted: false, fingerprint: null, keys: scanned };
  }

  const target = knownHostTarget(machine.address, machine.port);
  appendKnownHostLines(knownHostsPath(deps.home), selected, target);
  const primaryFp = selected[0]!.fingerprint;
  setMachineHostFingerprint(machine.name, primaryFp, deps);
  return { machine: machine.name, trusted: true, alreadyTrusted: false, fingerprint: primaryFp, keys: selected };
}

/* ----------------------------------------------------------- resolveTarget */

export interface ResolvedTarget {
  machine: Machine;
  argv: string[];
  knownHost: string;
}

/**
 * Contract shared with spec 0119: loads a machine, verifies that its host
 * identity is known and unchanged in `known_hosts`, and returns the strict
 * OpenSSH argv.
 */
export async function resolveTarget(
  name: string,
  deps: SshDeps = {},
  options: BuildSshArgvOptions = {},
): Promise<ResolvedTarget> {
  const machine = requireMachine(name, deps);
  const lookup = await lookupKnownHost(machine.address, machine.port, deps);
  if (lookup.revoked) {
    throw error.network(machineReasonHint("identity-changed", machine), {
      machine: machine.name,
      reason: "identity-changed",
      revoked: true,
    });
  }
  if (!lookup.found) {
    throw error.network(machineReasonHint("identity-unknown", machine), {
      machine: machine.name,
      reason: "identity-unknown",
    });
  }
  if (machine.hostFingerprint && lookup.entries.length > 0) {
    const knownFps = lookup.entries.map((e) => e.fingerprint);
    if (!knownFps.includes(machine.hostFingerprint)) {
      throw error.network(machineReasonHint("identity-changed", machine), {
        machine: machine.name,
        reason: "identity-changed",
      });
    }
  }
  return {
    machine,
    argv: buildSshArgv(machine, options),
    knownHost: knownHostTarget(machine.address, machine.port),
  };
}

/* ------------------------------------------------------ ~/.ssh/config warn */

export interface SshConfigWarning {
  file: string;
  line: number;
  message: string;
}

const WEAK_SSH_CONFIG = /^\s*(StrictHostKeyChecking\s+(?:no|off|accept-new)\b|UserKnownHostsFile\s+\/dev\/null\b)/i;

/** Reports lines in an SSH config file that weaken or disable host key verification (AC-017). */
export function sshConfigWarnings(content: string, file: string): SshConfigWarning[] {
  const warnings: SshConfigWarning[] = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^\s*#/.test(line)) continue;
    const match = WEAK_SSH_CONFIG.exec(line);
    if (match) {
      warnings.push({
        file,
        line: i + 1,
        message: `${file}:${i + 1} weakens SSH host verification (${match[1]}); SetupVibe overrides it on the command line with StrictHostKeyChecking=yes.`,
      });
    }
  }
  return warnings;
}
