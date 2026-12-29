/**
 * Local SSH key inspection, ed25519 key creation, idempotent key installation
 * and safe key removal with live last-key protection
 * (spec 0118, FR-005, FR-006, FR-007, FR-009, AC-011..AC-014).
 *
 * Private key bytes are never read for any output: fingerprints come from
 * `ssh-keygen -l -f <pub>`, passphrase detection uses `ssh-keygen -y -P ''`
 * with stdout discarded, and key creation hands the terminal directly to
 * `ssh-keygen -t ed25519`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { currentEditionId } from "../core/app/edition.ts";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { homedir } from "../system/home.ts";
import {
  buildSshArgv,
  classifySshError,
  fingerprintFromBase64,
  machineReasonHint,
  resolveTarget,
  sanitizeRemoteText,
  shellQuote,
  sshRunnerOf,
  type SshDeps,
} from "./ssh.ts";
import { editMachine, expandTilde, listMachines, validateKeyPath, type Machine } from "./store.ts";

export interface LocalKey {
  name: string;
  privatePath: string | null;
  publicPath: string;
  type: string;
  fingerprint: string;
  comment: string | null;
  hasPassphrase: boolean | null;
  inAgent: boolean;
  publicOnly: boolean;
  machines: string[];
}

const KEY_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const IGNORED_PUB_PREFIXES = ["known_hosts", "authorized_keys", "config"];

function parseKeygenFingerprint(stdout: string): { type: string; fingerprint: string; comment: string | null } | null {
  const line = stdout.trim().split(/\r?\n/)[0]?.trim();
  if (!line) return null;
  // Format: "<bits> <SHA256:...> <comment...> (<TYPE>)"
  const match = /^\d+\s+(SHA256:\S+)\s*(.*?)\s*\(([^)]+)\)\s*$/.exec(line);
  if (!match) return null;
  const fingerprint = match[1]!;
  const commentRaw = match[2]!.trim();
  const type = match[3]!.trim().toLowerCase();
  const comment = commentRaw && commentRaw !== "no comment" ? commentRaw : null;
  return { type, fingerprint, comment };
}

/** Lists public/private key pairs in `~/.ssh` without ever reading private key content (AC-011). */
export async function listLocalKeys(deps: SshDeps = {}): Promise<LocalKey[]> {
  const home = deps.home ?? homedir();
  const sshDir = join(home, ".ssh");
  if (!existsSync(sshDir)) return [];

  const runner = sshRunnerOf(deps);
  const machines = listMachines(deps);

  // Read fingerprints currently loaded in ssh-agent
  const agentFingerprints = new Set<string>();
  const agentRes = await runner({ argv: ["ssh-add", "-l"], timeoutMs: 3000 });
  if (agentRes.code === 0) {
    for (const line of agentRes.stdout.split(/\r?\n/)) {
      const parsed = parseKeygenFingerprint(line);
      if (parsed) agentFingerprints.add(parsed.fingerprint);
    }
  }

  const pubFiles = readdirSync(sshDir)
    .filter((f) => f.endsWith(".pub") && !IGNORED_PUB_PREFIXES.some((p) => f.startsWith(p)))
    .sort();

  const keys: LocalKey[] = [];
  for (const file of pubFiles) {
    const publicPath = join(sshDir, file);
    if (!statSync(publicPath).isFile()) continue;
    const name = file.slice(0, -4);
    const privateCandidate = join(sshDir, name);
    const hasPrivate = existsSync(privateCandidate) && statSync(privateCandidate).isFile();

    const fpRes = await runner({ argv: ["ssh-keygen", "-l", "-f", publicPath], timeoutMs: 3000 });
    const parsed = fpRes.code === 0 ? parseKeygenFingerprint(fpRes.stdout) : null;
    if (!parsed) continue;

    let hasPassphrase: boolean | null = null;
    if (hasPrivate) {
      // Discard stdout completely: only the exit code tells whether a passphrase is set (R-009).
      const passRes = await runner({
        argv: ["ssh-keygen", "-y", "-P", "", "-f", privateCandidate],
        timeoutMs: 3000,
      });
      hasPassphrase = passRes.code !== 0;
    }

    const usedBy = hasPrivate
      ? machines.filter((m) => m.keyPath && resolve(m.keyPath) === resolve(privateCandidate)).map((m) => m.name)
      : [];

    keys.push({
      name,
      privatePath: hasPrivate ? privateCandidate : null,
      publicPath,
      type: parsed.type,
      fingerprint: parsed.fingerprint,
      comment: parsed.comment,
      hasPassphrase,
      inAgent: agentFingerprints.has(parsed.fingerprint),
      publicOnly: !hasPrivate,
      machines: usedBy,
    });
  }

  return keys;
}

export interface CreateKeyResult {
  name: string;
  privatePath: string;
  publicPath: string;
}

/** Creates an `ed25519` key pair via interactive `ssh-keygen`; refuses non-TTY and existing files (AC-012). */
export async function createLocalKey(
  name: string,
  options: { comment?: string } = {},
  deps: SshDeps = {},
): Promise<CreateKeyResult> {
  if (!deps.interactive) {
    throw error.usage(
      `Creating an SSH key requires an interactive terminal so ssh-keygen can prompt for the passphrase. Run in a terminal: ${manifest.bin} ${currentEditionId()} machines keys create ${name}`,
      { reason: "tty-required" },
    );
  }
  const cleanName = name.trim();
  if (!KEY_NAME_PATTERN.test(cleanName)) {
    throw error.usage(`Invalid key name "${name}". Use letters, digits, dots, underscores and hyphens without paths.`, { field: "name" });
  }
  const home = deps.home ?? homedir();
  const sshDir = join(home, ".ssh");
  mkdirSync(sshDir, { recursive: true, mode: 0o700 });
  const privatePath = resolve(join(sshDir, cleanName));
  if (!privatePath.startsWith(resolve(sshDir) + sep)) {
    throw error.usage(`Invalid key name "${name}".`, { field: "name" });
  }
  const publicPath = `${privatePath}.pub`;
  if (existsSync(privatePath) || existsSync(publicPath)) {
    throw error.usage(`Key "${cleanName}" already exists in ${sshDir}. SetupVibe never overwrites an existing key.`, {
      field: "name",
      reason: "exists",
    });
  }

  const argv = ["ssh-keygen", "-t", "ed25519", "-f", privatePath];
  if (options.comment?.trim()) argv.push("-C", options.comment.trim());

  const res = await sshRunnerOf(deps)({ argv, interactive: true });
  if (res.code !== 0) {
    throw error.config(`ssh-keygen exited with ${res.code}.`, { code: res.code });
  }
  return { name: cleanName, privatePath, publicPath };
}

/** Extracts `<type> <base64>` and `SHA256:...` fingerprint from an OpenSSH `.pub` line. */
function parsePublicKeyMaterial(publicKeyLine: string): { keyMaterial: string; fingerprint: string } | null {
  const parts = publicKeyLine.trim().split(/\s+/);
  const type = parts[0];
  const base64 = parts[1];
  if (!type || !base64) return null;
  return { keyMaterial: `${type} ${base64}`, fingerprint: fingerprintFromBase64(base64) };
}

/**
 * Verifies that `candidatePrivatePath` itself is accepted by the server:
 * disables ControlMaster/ControlPath, restricts to publickey only, enables `-v`,
 * and requires the debug output to confirm the candidate's exact SHA256 fingerprint.
 */
async function verifyKeyLogin(
  machine: Machine,
  candidatePrivatePath: string,
  expectedFingerprint: string,
  deps: SshDeps,
): Promise<{ ok: boolean; stderr: string; code: number }> {
  const testArgv = buildSshArgv(machine, {
    batchMode: true,
    keyPath: candidatePrivatePath,
    identitiesOnly: true,
    strictKeyTest: true,
    remoteCommand: ["true"],
  });
  const res = await sshRunnerOf(deps)({ argv: testArgv, timeoutMs: 15_000 });
  if (res.code !== 0) return { ok: false, stderr: res.stderr, code: res.code };
  const acceptedPattern = new RegExp(`Server accepts key:[^\\n]*${expectedFingerprint.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  return { ok: acceptedPattern.test(res.stderr), stderr: res.stderr, code: res.code };
}

function readPublicKeyLine(rawPath: string, home: string): { privatePath: string; publicPath: string; publicKeyLine: string } {
  const privatePath = validateKeyPath(rawPath, home);
  const publicPath = `${privatePath}.pub`;
  const publicKeyLine = readFileSync(publicPath, "utf8").trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (!publicKeyLine) {
    throw error.usage(`Public key file "${publicPath}" is empty.`, { field: "key" });
  }
  return { privatePath, publicPath, publicKeyLine };
}

function installKeyScript(publicKeyLine: string): string {
  return [
    "umask 077",
    "mkdir -p ~/.ssh && chmod 700 ~/.ssh",
    "f=~/.ssh/authorized_keys",
    '[ -e "$f" ] || touch "$f"',
    'chmod 600 "$f"',
    `k=${shellQuote(publicKeyLine)}`,
    'if grep -qxF "$k" "$f"; then',
    "  printf 'ALREADY_INSTALLED\\n'",
    "else",
    '  if [ -s "$f" ] && [ -n "$(tail -c 1 "$f")" ]; then',
    '    printf \'\\n\' >> "$f"',
    "  fi",
    '  printf \'%s\\n\' "$k" >> "$f"',
    "  printf 'INSTALLED\\n'",
    "fi",
    "",
  ].join("\n");
}

function removeKeyScript(publicKeyLine: string): string {
  return [
    "set -u",
    `k=${shellQuote(publicKeyLine)}`,
    "f=~/.ssh/authorized_keys",
    'if [ ! -f "$f" ]; then',
    "  printf 'NOT_FOUND\\n'",
    "  exit 0",
    "fi",
    'before=$(awk \'END{print NR+0}\' "$f")',
    'matches=$(grep -cxF "$k" "$f"); rc=$?',
    'if [ "$rc" -eq 1 ]; then',
    "  printf 'NOT_FOUND\\n'",
    "  exit 0",
    'elif [ "$rc" -ne 0 ]; then',
    '  exit "$rc"',
    "fi",
    'real_f=$(readlink -f "$f" 2>/dev/null || printf \'%s\' "$f")',
    'dir=$(dirname "$real_f")',
    'tmp=$(mktemp "$dir/.authorized_keys.XXXXXX") || exit 1',
    'cleanup() { rm -f "$tmp"; }',
    "trap cleanup EXIT",
    'mode=$(stat -c \'%a\' "$real_f" 2>/dev/null || stat -f \'%Lp\' "$real_f" 2>/dev/null || printf \'600\')',
    'chmod "$mode" "$tmp" || exit 1',
    'grep -vxF "$k" "$f" > "$tmp"; rc=$?',
    'if [ "$rc" -ne 0 ] && [ "$rc" -ne 1 ]; then',
    '  exit "$rc"',
    "fi",
    'after=$(awk \'END{print NR+0}\' "$tmp")',
    "expected=$((before - matches))",
    'if [ "$after" -ne "$expected" ]; then',
    "  printf 'LINE_COUNT_MISMATCH\\n' >&2",
    "  exit 1",
    "fi",
    'mv "$tmp" "$real_f" || exit 1',
    "trap - EXIT",
    "printf 'REMOVED\\n'",
    "",
  ].join("\n");
}

export interface KeyInstallResult {
  machine: string;
  keyPath: string;
  status: "installed" | "already-installed";
}

/**
 * Installs a public key idempotently via `sh -s` on stdin, falls back to
 * interactive `ssh` on a TTY when the server only accepts password login, and
 * switches the machine to the new key only after verifying login with it (AC-013).
 */
export async function installKeyOnMachine(
  machineName: string,
  rawKeyPath: string,
  deps: SshDeps = {},
): Promise<KeyInstallResult> {
  const home = deps.home ?? homedir();
  const { privatePath, publicKeyLine } = readPublicKeyLine(rawKeyPath, home);
  const { machine } = await resolveTarget(machineName, deps, { batchMode: true, remoteCommand: ["sh", "-s"] });
  const runner = sshRunnerOf(deps);
  const script = installKeyScript(publicKeyLine);

  const batchArgv = buildSshArgv(machine, { batchMode: true, remoteCommand: ["sh", "-s"] });
  let res = await runner({ argv: batchArgv, stdin: script, timeoutMs: 15_000 });

  if (res.code !== 0) {
    const diag = classifySshError(res.stderr, res.code, { batchMode: true });
    if (diag.reason === "identity-changed" || diag.reason === "identity-unknown") {
      throw error.network(machineReasonHint(diag.reason, machine), { machine: machine.name, reason: diag.reason });
    }
    if (diag.reason === "access" || diag.reason === "needs-key") {
      if (!deps.interactive) {
        throw error.network(machineReasonHint("needs-key", machine), { machine: machine.name, reason: "needs-key" });
      }
      // Hand terminal to ssh so ssh itself prompts for the password (never sshpass)
      const ttyArgv = buildSshArgv(machine, { batchMode: false, remoteCommand: ["sh", "-s"] });
      res = await runner({ argv: ttyArgv, stdin: script, interactive: true, timeoutMs: 60_000 });
      if (res.code !== 0) {
        throw error.network(
          `Could not install key on ${machine.name}: ${sanitizeRemoteText(res.stderr || "SSH login failed", { maxLength: 500 })}`,
          { machine: machine.name, reason: "access" },
        );
      }
    } else {
      throw error.network(
        `Could not install key on ${machine.name}: ${sanitizeRemoteText(res.stderr || machineReasonHint(diag.reason, machine), { maxLength: 500 })}`,
        { machine: machine.name, reason: diag.reason },
      );
    }
  }

  const already = res.stdout.includes("ALREADY_INSTALLED");
  const material = parsePublicKeyMaterial(publicKeyLine);
  if (!material) {
    throw error.usage(`Public key "${rawKeyPath}" is not in a valid OpenSSH format.`, { field: "key" });
  }

  // Verify login specifically with the newly installed key before saving it
  const verify = await verifyKeyLogin(machine, privatePath, material.fingerprint, deps);
  if (!verify.ok) {
    throw error.network(
      `The key was uploaded to ${machine.name}, but login verification with ${basename(privatePath)} (${material.fingerprint}) failed: ${sanitizeRemoteText(verify.stderr, { maxLength: 500 })}`,
      { machine: machine.name, reason: "access" },
    );
  }

  editMachine(machine.name, { keyPath: privatePath }, deps);
  return {
    machine: machine.name,
    keyPath: privatePath,
    status: already ? "already-installed" : "installed",
  };
}

export interface KeyRemoveResult {
  machine: string;
  removedKey: string;
  activeKey: string;
  status: "removed" | "not-found";
}

/**
 * Removes an exact public key line from `~/.ssh/authorized_keys` after live-testing
 * another local key on the machine right now. Refuses if no other local key works (AC-014).
 */
export async function removeKeyFromMachine(
  machineName: string,
  rawKeyPath: string,
  confirmName: string | undefined,
  deps: SshDeps = {},
): Promise<KeyRemoveResult> {
  if (confirmName !== machineName) {
    throw error.usage(
      `Refusing to remove a key from "${machineName}" without confirmation. Pass --confirm-name ${machineName}.`,
      { option: "--confirm-name", expected: machineName },
    );
  }

  const home = deps.home ?? homedir();
  const expanded = expandTilde(rawKeyPath.trim(), home);
  const pubPath = expanded.endsWith(".pub") ? expanded : `${expanded}.pub`;
  const privPath = expanded.endsWith(".pub") ? expanded.slice(0, -4) : expanded;
  if (!existsSync(pubPath) || !statSync(pubPath).isFile()) {
    throw error.usage(`Public key "${rawKeyPath}" was not found.`, { field: "key" });
  }
  const publicKeyLine = readFileSync(pubPath, "utf8").trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (!publicKeyLine) {
    throw error.usage(`Public key "${pubPath}" is empty.`, { field: "key" });
  }

  const { machine } = await resolveTarget(machineName, deps, { batchMode: true });
  const runner = sshRunnerOf(deps);

  const targetMaterial = parsePublicKeyMaterial(publicKeyLine);

  // Discover all OTHER complete local key pairs in ~/.ssh, discarding copies of the same public key
  const sshDir = join(home, ".ssh");
  const otherKeys: Array<{ privatePath: string; fingerprint: string }> = [];
  if (existsSync(sshDir)) {
    const files = readdirSync(sshDir)
      .filter((f) => f.endsWith(".pub") && !IGNORED_PUB_PREFIXES.some((p) => f.startsWith(p)))
      .sort();
    for (const f of files) {
      const candidatePriv = join(sshDir, f.slice(0, -4));
      if (resolve(candidatePriv) === resolve(privPath)) continue;
      if (!existsSync(candidatePriv) || !statSync(candidatePriv).isFile()) continue;
      const candidatePubLine = readFileSync(join(sshDir, f), "utf8").trim().split(/\r?\n/)[0]?.trim() ?? "";
      const mat = parsePublicKeyMaterial(candidatePubLine);
      if (!mat) continue;
      // Discard duplicate copies of the key being removed!
      if (targetMaterial && mat.keyMaterial === targetMaterial.keyMaterial) continue;
      otherKeys.push({ privatePath: candidatePriv, fingerprint: mat.fingerprint });
    }
  }

  let backupKey: { privatePath: string; fingerprint: string } | null = null;
  for (const candidate of otherKeys) {
    const probe = await verifyKeyLogin(machine, candidate.privatePath, candidate.fingerprint, deps);
    if (probe.ok) {
      backupKey = candidate;
      break;
    }
    if (probe.code !== 0) {
      const diag = classifySshError(probe.stderr, probe.code, { batchMode: true });
      if (diag.reason === "identity-changed" || diag.reason === "identity-unknown") {
        throw error.network(machineReasonHint(diag.reason, machine), { machine: machine.name, reason: diag.reason });
      }
    }
  }

  if (!backupKey) {
    throw error.usage(
      `Refusing to remove ${basename(pubPath)} from ${machine.name}: it is the only local key that grants access right now. Install another key first with: ${manifest.bin} ${currentEditionId()} machines keys install ${machine.name} --key <file>`,
      { machine: machine.name, reason: "last-key" },
    );
  }

  const removeArgv = buildSshArgv(machine, {
    batchMode: true,
    keyPath: backupKey.privatePath,
    identitiesOnly: true,
    remoteCommand: ["sh", "-s"],
  });
  const res = await runner({ argv: removeArgv, stdin: removeKeyScript(publicKeyLine), timeoutMs: 15_000 });
  if (res.code !== 0) {
    throw error.network(
      `Could not remove key from ${machine.name}: ${sanitizeRemoteText(res.stderr, { maxLength: 500 })}`,
      { machine: machine.name, reason: "failed" },
    );
  }

  const notFound = res.stdout.includes("NOT_FOUND");
  if (!notFound) {
    // Re-verify login with the backup key after removal so any surprise is surfaced immediately
    const postCheck = await verifyKeyLogin(machine, backupKey.privatePath, backupKey.fingerprint, deps);
    if (!postCheck.ok) {
      throw error.network(
        `Removed ${basename(pubPath)} from ${machine.name}, but post-removal verification with ${basename(backupKey.privatePath)} (${backupKey.fingerprint}) failed: ${sanitizeRemoteText(postCheck.stderr, { maxLength: 500 })}`,
        { machine: machine.name, reason: "access" },
      );
    }
    if (!machine.keyPath || resolve(machine.keyPath) === resolve(privPath)) {
      editMachine(machine.name, { keyPath: backupKey.privatePath }, deps);
    }
  }

  return {
    machine: machine.name,
    removedKey: pubPath,
    activeKey: backupKey.privatePath,
    status: notFound ? "not-found" : "removed",
  };
}
