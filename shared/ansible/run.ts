/**
 * The Ansible process, the key of an environment and the mask (spec 0109).
 *
 * Every output of Ansible leaves through this module: `ansible-inventory
 * --list` answers with the secrets open, so `runAnsible` hands out only text
 * and JSON that went through a `Masker`. The mask works by name (variables of
 * an encrypted file, `!vault` values, names that look like a secret) and by
 * value (the same value in another variable or inside a text).
 *
 * The key of an environment lives in the vault of SetupVibe. Ansible gets it
 * from a client program (`--vault-id <environment>@<program>`) that calls this
 * binary back in the hidden command `ansible key client`: the key is in no
 * argument, environment variable or file. To know which values to mask, the
 * encrypted content is also opened here, only in memory (`vaultDecrypt`).
 */
import type { Database } from "bun:sqlite";
import { createDecipheriv, createHash, createHmac, pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { currentEditionId, edition } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { output } from "../core/cli/output.ts";
import { getCredential, listCredentials } from "../core/config/credentials.ts";
import { MASTER_KEY_VARIABLE, paths } from "../core/config/paths.ts";
import type { CmdResult } from "../exec/runner.ts";
import type { Inventory } from "../inventory.ts";
import { SECRET_VARIABLES } from "../state/log.ts";
import { homedir } from "../system/home.ts";
import { ensureCallback, parseCallbackLine, type AnsibleDiff, type AnsibleEvent } from "./callback.ts";
import { formatOf } from "./scan.ts";

/** Word shown in the place of a secret. */
export const MASK = "(secret)";

/** One call of an Ansible program. No field ever carries a secret except `input`. */
export interface AnsibleCall {
  argv: string[];
  /** Folder of the project. */
  cwd: string;
  /** The whole environment of the process, not only what is added. */
  env: Record<string, string>;
  input?: string | Uint8Array;
  timeoutMs: number;
  /** Optional line callbacks for streaming runs (spec 0110). */
  onStdoutLine?: (line: string) => void;
  onStderrLine?: (line: string) => void;
  /** Optional cancellation signal (spec 0110). */
  signal?: AbortSignal;
  /** Grace period in ms between SIGINT and SIGTERM on cancel (default 10 s). */
  cancelGraceMs?: number;
  /** Called with the child PID as soon as the process is spawned. */
  onSpawn?: (pid: number) => void;
}
export type AnsibleExec = (call: AnsibleCall) => Promise<CmdResult>;

/** What the module needs from the machine, so the tests run nothing. */
export interface AnsibleDeps {
  /** Variables that SetupVibe sets in the processes of this work only, such as where the log goes. */
  own?: Record<string, string>;
  /** Service database; opened and closed on each call when omitted. */
  db?: Database;
  exec?: AnsibleExec;
  /** Path of a program, null when it is not installed. */
  which?: (program: string) => string | null;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  /** Argv that starts this binary, for the client of the key. */
  self?: string[];
  /** For `ansible key client`: folder it runs in, terminal check and the way out of the key. */
  cwd?: () => string;
  stdoutIsTty?: () => boolean;
  emitKey?: (key: string) => void;
  /** Ways in of a secret, a key or a phrase: standard input and a hidden field of the terminal. */
  readStdin?: () => Promise<string>;
  readHidden?: (label: string) => Promise<string>;
  /** Way out of the value of `ansible secret show --reveal`, only to a terminal. */
  emitSecret?: (value: string) => void;
}

/* -------------------------------------------------------------------- Mask */

const SECRET_NAME = /(^|_)(pass|passwd|password|passphrase|pwd|secret|secrets|token|credential|credentials|api_?key|private_key|access_key|secret_key|auth_?key|encryption_key|signing_key)(_|$)/;
/** Names with a secret word that hold something about it, such as `password_length` or `ansible_ssh_private_key_file`. */
const ABOUT_SECRET = /_(file|path|dir|length|len|ttl|expiry|expires|expiration|name|id|user|username|url|enabled|policy|min|max|age|type|method|rotation)$/;

/** True when a variable with this name should hold a secret. */
export function looksSecret(name: string): boolean {
  const clean = name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replaceAll("-", "_").toLowerCase();
  return clean.startsWith("vault_") || (SECRET_NAME.test(clean) && !ABOUT_SECRET.test(clean));
}

/** True for a value that only cites other variables, such as `{{ vault_db_password }}`. */
export function isReference(value: unknown): boolean {
  return typeof value === "string" && /^\s*\{\{[^{}]*\}\}\s*$/.test(value);
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Hides secrets by the name of the variable and by the value, wherever it shows up. */
export class Masker {
  private readonly names = new Set<string>();
  private readonly values = new Set<string>();
  private pattern: RegExp | null | undefined;

  addName(name: string): void {
    this.names.add(name);
  }

  /** Learns a secret value: every text and number inside it, and the ways it usually shows up in a text. */
  addValue(value: unknown): void {
    if (Array.isArray(value)) return value.forEach((v) => this.addValue(v));
    if (value !== null && typeof value === "object") return Object.values(value).forEach((v) => this.addValue(v));
    if (typeof value !== "string" && typeof value !== "number") return;
    const text = String(value);
    if (!text.trim()) return;
    this.pattern = undefined;
    const lines = text.includes("\n") ? text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 8 && !l.startsWith("-----")) : [];
    for (const form of [text, text.trim(), ...lines]) {
      for (const shown of [form, JSON.stringify(form).slice(1, -1), encodeURIComponent(form)]) this.values.add(shown);
    }
    this.values.add(Buffer.from(text).toString("base64"));
  }

  /** Learns everything another mask knows, for a reading that belongs to no environment in particular. */
  include(other: Masker): void {
    for (const name of other.names) this.names.add(name);
    for (const value of other.values) this.values.add(value);
    this.pattern = undefined;
  }

  /** Learns the open values under names that look like a secret, at any depth. A short one could be any word, so only its own variable is hidden. */
  addOpenValue(value: unknown, name = ""): void {
    if (Array.isArray(value)) value.forEach((v) => this.addOpenValue(v, name));
    else if (value !== null && typeof value === "object") for (const [k, v] of Object.entries(value)) this.addOpenValue(v, looksSecret(name) ? name : k);
    else if (looksSecret(name) && typeof value === "string" && value.length >= 6 && !isReference(value)) this.addValue(value);
  }

  isSecretName(name: string): boolean {
    return this.names.has(name) || looksSecret(name);
  }

  /** The text with every known value replaced, in one pass so the mask itself is never masked. */
  text(text: string): string {
    if (this.pattern === undefined) {
      const forms = [...this.values].sort((a, b) => b.length - a.length);
      // A value of up to three characters is hidden as a whole word: inside other words it is a coincidence.
      this.pattern = forms.length ? new RegExp(forms.map((v) => (v.length < 4 ? `(?<![A-Za-z0-9_])${escapeRegExp(v)}(?![A-Za-z0-9_])` : escapeRegExp(v))).join("|"), "g") : null;
    }
    return this.pattern ? text.replace(this.pattern, MASK) : text;
  }

  /** A value of JSON with the secrets replaced, at any depth; `name` is the variable that holds it. */
  value(value: unknown, name?: string): unknown {
    if (name !== undefined && this.isSecretName(name) && value !== null && value !== "" && !isReference(value)) return MASK;
    if (typeof value === "string") return this.text(value);
    if (typeof value === "number") return this.values.has(String(value)) ? MASK : value;
    if (Array.isArray(value)) return value.map((v) => this.value(v));
    if (value !== null && typeof value === "object") {
      if ("__ansible_vault" in value || "__ansible_unsafe" in value) return "__ansible_vault" in value ? MASK : this.value((value as { __ansible_unsafe: unknown }).__ansible_unsafe);
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.value(v, k)]));
    }
    return value;
  }

  /** The same only by the known values, for a JSON where a key such as `password` is the subject and not a variable. */
  known(value: unknown): unknown {
    if (typeof value === "string") return this.text(value);
    if (typeof value === "number") return this.values.has(String(value)) ? MASK : value;
    if (Array.isArray(value)) return value.map((v) => this.known(v));
    if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.known(v)]));
    return value;
  }

  /** A line of a file, for a difference: known values and the open value of a name that looks like a secret. */
  line(line: string): string {
    const whole = /^(\s*(?:-\s+)?["']?([\w.-]+)["']?\s*[:=]\s*)(\S.*)$/.exec(line);
    if (whole && this.isSecretName(whole[2]!) && !/^(["']?\{\{|!vault|\{|\[|#)/.test(whole[3]!)) return `${whole[1]}${MASK}`;
    const masked = line.replace(/([\w.-]+)(["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,}"']+)/g, (all, name: string, middle: string, value: string) =>
      this.isSecretName(name) && !/^(["']?\{\{|!vault|\{|\[)/.test(value) ? `${name}${middle}${MASK}` : all);
    return this.text(masked);
  }
}

/* ------------------------------------------------------------ Ansible Vault */

const VAULT_HEADER = /^\$ANSIBLE_VAULT;1\.[12];AES256(;[^\r\n]*)?\r?\n/;

/** True for a file or value encrypted by ansible-vault. */
export function isVaultText(text: string): boolean {
  return text.trimStart().startsWith("$ANSIBLE_VAULT;");
}

/**
 * Opens a text encrypted by ansible-vault (AES256, formats 1.1 and 1.2), in
 * memory. Null when the key does not open it or the text is damaged.
 */
export function vaultDecrypt(text: string, key: string): string | null {
  return vaultDecryptBytes(text, key)?.toString("utf8") ?? null;
}

/** The same with the exact bytes, for an encrypted file that is not text. */
export function vaultDecryptBytes(text: string, key: string): Buffer | null {
  const clean = text.trimStart();
  const header = VAULT_HEADER.exec(clean);
  if (!header) return null;
  try {
    const [salt, mac, data] = Buffer.from(clean.slice(header[0].length).replace(/\s+/g, ""), "hex").toString("latin1").split("\n").map((part) => Buffer.from(part, "hex"));
    if (!salt?.length || !mac?.length || !data?.length) return null;
    const derived = pbkdf2Sync(key, salt, 10_000, 80, "sha256");
    const expected = createHmac("sha256", derived.subarray(32, 64)).update(data).digest();
    if (expected.length !== mac.length || !timingSafeEqual(expected, mac)) return null;
    const cipher = createDecipheriv("aes-256-ctr", derived.subarray(0, 32), derived.subarray(64, 80));
    const padded = Buffer.concat([cipher.update(data), cipher.final()]);
    return padded.subarray(0, padded.length - padded[padded.length - 1]!);
  } catch {
    return null;
  }
}

/* --------------------------------------------------- Key of an environment */

/** Name of the vault credential with the key of an environment, always a valid one and different for each. */
export function keyCredentialName(project: string, environment: string): string {
  const base = `ansible.${project}.`;
  if (/^[a-z0-9_-]+$/.test(environment) && base.length + environment.length <= 64) return base + environment;
  // Capitals, dots and long names do not fit a credential name: a dot marks the hashed form, which a plain name never has.
  const hash = createHash("sha256").update(environment).digest("hex").slice(0, 10);
  return `${base}h.${hash}`;
}

/** Name of the credential with the other key of a rotation that is running, or that was cut in the middle. */
export function nextKeyName(project: string, environment: string): string {
  return `ansible.${project}.n.${createHash("sha256").update(environment).digest("hex").slice(0, 10)}`;
}

/** The label of the environment in Ansible Vault (DEC-002): its name, without what `--vault-id` cannot carry. */
export function vaultLabel(environment: string): string {
  return environment.replace(/[^\w.-]/g, "_");
}

const storedCredential = (name: string) => (listCredentials().includes(name) ? getCredential(name) : undefined);

/** The key of an environment, or undefined when the vault has none. */
export function environmentKey(project: string, environment: string): string | undefined {
  return storedCredential(keyCredentialName(project, environment));
}

/** The other key of a rotation that did not end, or undefined. */
export function nextKey(project: string, environment: string): string | undefined {
  return storedCredential(nextKeyName(project, environment));
}

/** This binary, or bun with the entry script when not compiled. */
function selfArgv(): string[] {
  const main = Bun.main;
  return main.startsWith("/$bunfs/") || /^[A-Z]:[\\/]~BUN[\\/]/.test(main) ? [process.execPath] : [process.execPath, "run", main];
}

const shellQuote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;

/**
 * Writes the client program that Ansible calls for the key and returns its
 * path. It is the owner's only, holds no key and finds the project by the
 * folder Ansible runs in. The name must end in `-client`: that is how Ansible
 * knows to pass `--vault-id`. With `next`, the program gives the new key of
 * a rotation.
 */
export function ensureKeyClient(deps: AnsibleDeps = {}, next = false): string {
  const folder = join(paths.base(), "ansible");
  const file = join(folder, `setupvibe-${currentEditionId()}${next ? "-next" : ""}-client`);
  const command = [...(deps.self ?? selfArgv()), currentEditionId(), "ansible", "key", "client", ...(next ? ["--next"] : [])].map(shellQuote).join(" ");
  const text = `#!/bin/sh\n# Written by SetupVibe: gives Ansible the key of an environment from the encrypted vault.\nexec ${command} "$@"\n`;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  if (!existsSync(file) || readFileSync(file, "utf8") !== text) {
    const temporary = `${file}.tmp-${process.pid}`;
    writeFileSync(temporary, text, { mode: 0o700 });
    renameSync(temporary, file);
  }
  chmodSync(file, 0o700);
  return file;
}

/** Way out of the key in `ansible key client`: the exact bytes on stdout, whatever the output format of the settings, and the end of the process. */
export function emitKeyAndExit(key: string): void {
  output.stdout(`${key}\n`);
  process.exit(ExitCode.SUCCESS);
}

/* ----------------------------------------------------------------- Process */

/** Variables of Ansible that a person may set and that change neither the inventory, nor the key, nor the identity check. */
const KEPT_VARIABLES = new Set(["ANSIBLE_HOME", "ANSIBLE_COLLECTIONS_PATH", "ANSIBLE_ROLES_PATH", "ANSIBLE_LOCAL_TEMP"]);

/** Environment of an Ansible process: the one of SetupVibe without the `ANSIBLE_*` that could redirect it. */
export function ansibleEnv(base: Record<string, string | undefined> = process.env): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(base)) {
    if (value !== undefined && (!name.startsWith("ANSIBLE_") || KEPT_VARIABLES.has(name))) env[name] = value;
  }
  return {
    ...env,
    ANSIBLE_NOCOLOR: "1",
    ANSIBLE_FORCE_COLOR: "0",
    ANSIBLE_DEPRECATION_WARNINGS: "0",
    ANSIBLE_RETRY_FILES_ENABLED: "0",
    // A server whose identity changed is never accepted here, even when ansible.cfg turns the check off.
    ANSIBLE_HOST_KEY_CHECKING: "True",
    // ssh would ask on the terminal and wait: every question fails at once instead.
    SSH_ASKPASS_REQUIRE: "force",
    SSH_ASKPASS: "/bin/false",
  };
}

/** The environment of one call, with what only this process gets or loses. */
function processEnv(base: AnsibleDeps["env"], own: RunOptions["env"] = {}): Record<string, string> {
  return Object.fromEntries(Object.entries({ ...ansibleEnv(base), ...own }).filter((e): e is [string, string] => e[1] !== undefined));
}

/** Grace period between SIGINT and SIGTERM when cancelling an Ansible process group. */
export const ANSIBLE_CANCEL_GRACE_MS = 10_000;

/** Reads a stream line by line, delivering each line as it arrives and returning the full text. */
async function readStreamLines(stream: ReadableStream<Uint8Array>, onLine?: (line: string) => void): Promise<string> {
  if (!onLine) return new Response(stream).text();
  const reader = stream.getReader();
  const decoder = new TextDecoder("utf-8");
  let full = "";
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      full += chunk;
      pending += chunk;
      let nl = pending.indexOf("\n");
      while (nl >= 0) {
        const line = pending.slice(0, nl).replace(/\r$/, "");
        pending = pending.slice(nl + 1);
        onLine(line);
        nl = pending.indexOf("\n");
      }
    }
    const tail = decoder.decode();
    if (tail) {
      full += tail;
      pending += tail;
    }
    if (pending.length > 0) onLine(pending.replace(/\r$/, ""));
  } finally {
    reader.releaseLock();
  }
  return full;
}

/** Last wait before SIGKILL, for a process that ignores SIGTERM too. */
const KILL_WAIT_MS = 5_000;
/** Signals that end SetupVibe: a streaming run in its own group would survive them. */
const END_SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

const realExec: AnsibleExec = async (call) => {
  // Only a streaming run gets a group of its own. The others stay in the group of the terminal, where Ctrl+C reaches them.
  const streaming = call.onStdoutLine !== undefined || call.signal !== undefined;
  const detached = streaming && process.platform !== "win32";
  const child = Bun.spawn(call.argv, {
    cwd: call.cwd,
    env: call.env,
    stdin: call.input === undefined ? "ignore" : new Blob([typeof call.input === "string" ? call.input : new Uint8Array(call.input)]),
    stdout: "pipe",
    stderr: "pipe",
    ...(detached ? { detached: true } : {}),
  });
  call.onSpawn?.(child.pid);

  const signalGroup = (sig: NodeJS.Signals) => {
    if (detached && child.pid > 0) {
      try {
        process.kill(-child.pid, sig);
        return;
      } catch {
        // Fall back to signaling the child directly when the process group is already gone.
      }
    }
    try {
      child.kill(sig);
    } catch {
      // Already exited.
    }
  };

  let cancelled = false;
  let late = false;
  let terminating = false;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;

  const terminate = (reason: "cancelled" | "timed_out") => {
    if (reason === "cancelled") cancelled = true;
    else late = true;
    if (terminating) return;
    terminating = true;
    const term = () => {
      signalGroup("SIGTERM");
      graceTimer = setTimeout(() => signalGroup("SIGKILL"), KILL_WAIT_MS);
    };
    if (!streaming) return term();
    signalGroup("SIGINT");
    graceTimer = setTimeout(term, call.cancelGraceMs ?? ANSIBLE_CANCEL_GRACE_MS);
  };

  const hardKill = () => signalGroup("SIGTERM");
  const onAbort = () => terminate("cancelled");
  const timer = setTimeout(() => terminate("timed_out"), call.timeoutMs);
  if (call.signal) {
    if (call.signal.aborted) onAbort();
    else call.signal.addEventListener("abort", onAbort, { once: true });
  }
  process.once("exit", hardKill);
  // Suspend any global SIGINT exit handler (e.g. shared/core/run.ts) so Ansible
  // and its history row close cleanly with status "cancelled" instead of exiting immediately.
  const savedInt = streaming ? (process.listeners("SIGINT") as NodeJS.SignalsListener[]) : [];
  if (streaming) {
    for (const fn of savedInt) process.removeListener("SIGINT", fn);
    for (const name of END_SIGNALS) process.on(name, onAbort);
  }
  try {
    const [stdout, stderr, code] = await Promise.all([
      readStreamLines(child.stdout, call.onStdoutLine),
      readStreamLines(child.stderr, call.onStderrLine),
      child.exited,
    ]);
    if (cancelled) return { code: 130, stdout, stderr };
    if (late) return { code: 124, stdout, stderr: `${stderr}\ntimed out after ${call.timeoutMs / 1000} s` };
    return { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
    if (graceTimer !== undefined) clearTimeout(graceTimer);
    // The program left, but something of its group that closed the output may still be there.
    if (terminating && detached) signalGroup("SIGKILL");
    if (streaming) {
      for (const name of END_SIGNALS) process.removeListener(name, onAbort);
      for (const fn of savedInt) process.on("SIGINT", fn);
    }
    call.signal?.removeEventListener("abort", onAbort);
    process.removeListener("exit", hardKill);
  }
};

/** Item of the inventory that brings a program: every one comes with Ansible, except the lint. */
const itemOf = (program: string) => (program === "ansible-lint" ? "ansible-lint" : "ansible");

/** How this edition installs Ansible, or another item that works beside it. */
export function installHint(item = "ansible"): string {
  const id = currentEditionId();
  // The wsl edition runs on Windows, where Ansible does not: the project belongs inside the distribution.
  if (id === "wsl") return `${manifest.bin} remote install ${item}, inside the distribution, and use ${manifest.bin} remote ansible there`;
  if ((edition().inventory as Inventory).items.some((i) => i.id === item)) return `${manifest.bin} ${id} install ${item}`;
  return id === "omarchy" ? `sudo pacman -S ${item}` : `install the ${item} package of the system`;
}

/** Path of an Ansible program, or NOT_FOUND with the way to install it. */
export function requireProgram(program: string, deps: AnsibleDeps = {}): string {
  const found = deps.which ? deps.which(program) : (Bun.which(program) ?? Bun.which(program, { PATH: join(homedir(), ".local", "bin") }));
  const install = installHint(itemOf(program));
  if (!found) throw error.notFound(`${itemOf(program) === "ansible" ? "Ansible" : program} is not installed: the program ${program} was not found. Install it with: ${install}`, { program, install });
  return found;
}

/** Limit of a call; the connection test and the facts of many machines take a while. */
export const ANSIBLE_TIMEOUT_MS = 10 * 60_000;

/** Who the call is about: the folder and, when it needs the key, the environment. */
export interface AnsibleTarget {
  project: string;
  path: string;
  /** Environment whose key goes to Ansible, when the vault has it. */
  environment?: string;
}

export interface RunOptions {
  masker: Masker;
  /** Subcommand of the program, which comes before the key, as in `ansible-vault encrypt`. */
  subcommand?: string;
  /** Gives the new key of a rotation instead of the current one. */
  next?: boolean;
  /** Sees the output before the mask, which could change an encrypted text. It never holds an open value in this case. */
  raw?: (stdout: string) => void;
  /** Variables of this process only. An undefined one is taken out of what SetupVibe received. */
  env?: Record<string, string | undefined>;
  input?: string | Uint8Array;
  timeoutMs?: number;
  /**
   * What the JSON is, so the names of groups and machines are not taken for
   * variables. `document` is an object or a list masked only by the known
   * values, as the documentation of an option called `password` is no secret.
   */
  shape?: "inventory" | "play" | "document";
  /** Cancels the call. With it the program runs in a group of its own, so what it started, such as `git`, ends too. */
  signal?: AbortSignal;
  /** Sees the open JSON before the mask, only to teach it more secrets. Nothing it receives may be kept. */
  learn?: (json: unknown, masker: Masker) => void;
}

export interface AnsibleResult {
  code: number;
  /** Output of the program, masked. */
  stdout: string;
  stderr: string;
  /** The JSON of the output, masked; undefined when there is none. */
  json: unknown;
}

type Json = Record<string, any>;
const isObject = (value: unknown): value is Json => value !== null && typeof value === "object" && !Array.isArray(value);
const mapValues = (value: unknown, change: (v: unknown) => unknown): Json => (isObject(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, change(v)])) : {});

/** Masks the JSON of a program. In an inventory and in a play the keys are names of groups and machines, and only what is under them is a variable. */
function maskJson(json: unknown, masker: Masker, shape: RunOptions["shape"]): unknown {
  if (shape === "document") return masker.known(json);
  if (!isObject(json)) return masker.value(json);
  if (shape === "inventory") {
    return Object.fromEntries(Object.entries(json).map(([name, group]) => {
      if (name === "_meta") return [name, { hostvars: mapValues(group?.hostvars, (vars) => masker.value(vars)) }];
      return [name, { hosts: group?.hosts ?? [], children: group?.children ?? [] }];
    }));
  }
  if (shape === "play") {
    return { plays: (json.plays ?? []).map((play: Json) => ({ tasks: (play.tasks ?? []).map((task: Json) => ({ duration: task.task?.duration, hosts: mapValues(task.hosts, (result) => masker.value(result)) })) })) };
  }
  return masker.value(json);
}

function parseJson(stdout: string): unknown {
  // Plugins and warnings may write before the JSON.
  const start = stdout.indexOf("{");
  if (start < 0) return undefined;
  try {
    return JSON.parse(stdout.slice(start));
  } catch {
    return undefined;
  }
}

/** The first object or list that starts a line and goes to the end. A warning such as `[WARNING]: ...` also starts with a bracket, and is skipped. */
function parseDocumentJson(stdout: string): unknown {
  for (const start of stdout.matchAll(/^[[{]/gm)) {
    try {
      return JSON.parse(stdout.slice(start.index));
    } catch {
      // Not the JSON yet.
    }
  }
  return undefined;
}

/** Adds every sensitive environment variable of SetupVibe present in `env` to the masker. */
function addEnvSecrets(masker: Masker, env: Record<string, string | undefined>): void {
  masker.addValue(env[MASTER_KEY_VARIABLE]);
  for (const name of SECRET_VARIABLES) masker.addValue(env[name]);
}

/**
 * Masks one multi-line text using `Masker` (by value and by the name of the
 * variable in `name: value` and `NAME=value` lines) plus `formatOf` (private keys, known tokens and URL passwords).
 */
function maskTextBlock(text: string, masker: Masker, isDiff: boolean): string {
  let inPrivateKey = false;
  return text
    .split(/\r?\n/)
    .map((rawLine) => {
      const diffPrefix = isDiff && /^[+-]/.test(rawLine) && !/^-----(BEGIN|END) /.test(rawLine) ? rawLine[0]! : "";
      const body = diffPrefix ? rawLine.slice(1) : rawLine;
      if (inPrivateKey) {
        if (/-----END [A-Z ]*PRIVATE KEY( BLOCK)?-----/.test(body)) inPrivateKey = false;
        return `${diffPrefix}${MASK}`;
      }
      const base = masker.line(body);
      const reason = formatOf(base);
      if (!reason) return `${diffPrefix}${base}`;
      if (reason === "private-key") {
        if (!/-----END [A-Z ]*PRIVATE KEY( BLOCK)?-----/.test(base)) inPrivateKey = true;
        return `${diffPrefix}${MASK}`;
      }
      const kv = /^(\s*(?:-\s+)?["']?[\w.-]+["']?\s*[:=]\s*)\S.*$/.exec(base);
      return kv ? `${diffPrefix}${kv[1]}${MASK}` : `${diffPrefix}${MASK}`;
    })
    .join("\n");
}

function maskDiffEntries(diff: AnsibleDiff[] | null, masker: Masker): AnsibleDiff[] | null {
  if (!diff) return null;
  return diff.map((entry) => {
    const next: AnsibleDiff = {};
    if (entry.before_header !== undefined) next.before_header = masker.text(entry.before_header);
    if (entry.after_header !== undefined) next.after_header = masker.text(entry.after_header);
    if (entry.before !== undefined) next.before = maskTextBlock(entry.before, masker, true);
    if (entry.after !== undefined) next.after = maskTextBlock(entry.after, masker, true);
    if (entry.prepared !== undefined) next.prepared = maskTextBlock(entry.prepared, masker, true);
    return next;
  });
}

function maskEvent(event: AnsibleEvent, masker: Masker): AnsibleEvent {
  switch (event.type) {
    case "play_start":
      return { ...event, play: masker.text(event.play) };
    case "task_start":
      return { ...event, task: masker.text(event.task) };
    case "host_result":
      return {
        ...event,
        task: masker.text(event.task),
        message: event.message === null ? null : maskTextBlock(event.message, masker, false),
        stdout: event.stdout === null ? null : maskTextBlock(event.stdout, masker, false),
        stderr: event.stderr === null ? null : maskTextBlock(event.stderr, masker, false),
        diff: maskDiffEntries(event.diff, masker),
      };
    case "recap":
      return event;
  }
}

/** Default timeout for streaming playbook/ad-hoc runs (60 minutes, spec 0110 DEC-006). */
export const ANSIBLE_STREAM_TIMEOUT_MS = 60 * 60_000;

export interface StreamOptions {
  masker: Masker;
  /** Called for each callback event, already masked, before the process finishes. */
  onEvent?: (event: AnsibleEvent) => void;
  /** Called with the child PID as soon as the process is spawned. */
  onSpawn?: (pid: number) => void;
  /** Aborts the run (SIGINT to process group, then SIGTERM after grace period). */
  signal?: AbortSignal;
  /** Grace period in ms between SIGINT and SIGTERM (default 10 s). */
  cancelGraceMs?: number;
  env?: Record<string, string>;
  timeoutMs?: number;
}

export type StreamOutcome = "completed" | "cancelled" | "timed_out";

export interface StreamAnsibleResult {
  code: number;
  outcome: StreamOutcome;
  /** Callback events received, already masked. */
  events: AnsibleEvent[];
  /** Stderr of the process, masked. */
  stderr: string;
  /** Non-callback lines written to stdout, masked (never emitted as events). */
  nonEventOutput: string;
}

/**
 * Runs one Ansible program in the folder of the project, streaming callback
 * events line by line through the mask before invoking `onEvent`.
 */
export async function streamAnsible(
  program: string,
  args: string[],
  target: AnsibleTarget,
  options: StreamOptions,
  deps: AnsibleDeps = {},
): Promise<StreamAnsibleResult> {
  const { masker } = options;
  const executable = requireProgram(program, deps);
  const key = target.environment === undefined ? undefined : environmentKey(target.project, target.environment);
  if (key !== undefined) masker.addValue(key);
  addEnvSecrets(masker, deps.env ?? process.env);

  const callback = ensureCallback();
  const identity = key === undefined ? [] : ["--vault-id", `${vaultLabel(target.environment!)}@${ensureKeyClient(deps)}`];
  const events: AnsibleEvent[] = [];
  const nonEventLines: string[] = [];
  let streamedAny = false;

  const handleLine = (line: string) => {
    const parsed = parseCallbackLine(line);
    if (parsed !== null) {
      const masked = maskEvent(parsed, masker);
      events.push(masked);
      options.onEvent?.(masked);
      return;
    }
    if (line.trim().length > 0) nonEventLines.push(maskTextBlock(line, masker, false));
  };

  const result = await (deps.exec ?? realExec)({
    argv: [executable, ...identity, ...args],
    cwd: target.path,
    env: {
      ...ansibleEnv(deps.env),
      ...options.env,
      ANSIBLE_CALLBACK_PLUGINS: callback.dir,
      ANSIBLE_STDOUT_CALLBACK: callback.name,
      ANSIBLE_LOAD_CALLBACK_PLUGINS: "1",
    },
    timeoutMs: options.timeoutMs ?? ANSIBLE_STREAM_TIMEOUT_MS,
    onStdoutLine: (line) => {
      streamedAny = true;
      handleLine(line);
    },
    ...(options.signal ? { signal: options.signal } : {}),
    ...(options.cancelGraceMs !== undefined ? { cancelGraceMs: options.cancelGraceMs } : {}),
    ...(options.onSpawn ? { onSpawn: options.onSpawn } : {}),
  });

  // Fallback for test executors that return stdout without invoking `onStdoutLine`.
  if (!streamedAny && result.stdout) {
    for (const line of result.stdout.split(/\r?\n/)) handleLine(line);
  }

  // 130 also comes from a signal sent to SetupVibe itself, as Ctrl+C or the cancel of the service.
  const outcome: StreamOutcome = options.signal?.aborted || result.code === 130
    ? "cancelled"
    : result.code === 124 && /timed out after/i.test(result.stderr)
      ? "timed_out"
      : "completed";

  return {
    code: outcome === "cancelled" ? 130 : result.code,
    outcome,
    events,
    stderr: maskTextBlock(result.stderr, masker, false),
    nonEventOutput: nonEventLines.join("\n"),
  };
}

/**
 * Runs one Ansible program in the folder of the project and returns only
 * masked output. `args` never carries a secret.
 */
export async function runAnsible(program: string, args: string[], target: AnsibleTarget, options: RunOptions, deps: AnsibleDeps = {}): Promise<AnsibleResult> {
  const { masker } = options;
  const executable = requireProgram(program, deps);
  const key = target.environment === undefined ? undefined : (options.next ? nextKey : environmentKey)(target.project, target.environment);
  if (key !== undefined) masker.addValue(key);
  // The client needs the master key when it comes from the environment; the facts of this machine could show it.
  addEnvSecrets(masker, deps.env ?? process.env);
  const identity = key === undefined ? [] : ["--vault-id", `${vaultLabel(target.environment!)}@${ensureKeyClient(deps, options.next)}`];
  const result = await (deps.exec ?? realExec)({
    argv: [executable, ...(options.subcommand === undefined ? [] : [options.subcommand]), ...identity, ...args],
    cwd: target.path,
    env: processEnv(deps.env, { ...deps.own, ...options.env }),
    ...(options.input === undefined ? {} : { input: options.input }),
    timeoutMs: options.timeoutMs ?? ANSIBLE_TIMEOUT_MS,
    ...(options.signal ? { signal: options.signal } : {}),
  });
  options.raw?.(result.stdout);
  const open = (options.shape === "document" ? parseDocumentJson : parseJson)(result.stdout);
  if (open !== undefined) options.learn?.(open, masker);
  return { code: result.code, stdout: masker.text(result.stdout), stderr: masker.text(result.stderr), json: open === undefined ? undefined : maskJson(open, masker, options.shape) };
}

/** Runs `git` in a folder and returns its open output, which must not be shown. Null without git or when it fails. */
export async function runGit(folder: string, args: string[], deps: AnsibleDeps = {}): Promise<string | null> {
  const git = (deps.which ?? ((program) => Bun.which(program)))("git");
  if (!git) return null;
  const env = Object.fromEntries(Object.entries(deps.env ?? process.env).filter((e): e is [string, string] => e[1] !== undefined && !e[0].startsWith("GIT_")));
  const result = await (deps.exec ?? realExec)({ argv: [git, "--no-pager", ...args], cwd: folder, env: { ...env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" }, timeoutMs: 60_000 });
  return result.code === 0 ? result.stdout : null;
}

/**
 * Variables that stop the `git` started by Ansible from asking anything: a
 * password, the phrase of a key or the identity of a server becomes a failure.
 * The ssh command of the person, in the environment or in Git, is kept.
 */
export async function quietGitEnv(folder: string, deps: AnsibleDeps = {}): Promise<Record<string, string>> {
  const base = deps.env ?? process.env;
  const own = base.GIT_SSH_COMMAND || base.GIT_SSH || (await runGit(folder, ["config", "--get", "core.sshCommand"], deps))?.trim();
  return {
    GIT_TERMINAL_PROMPT: "0",
    // An editor may leave here a program that opens a window. The credential helper of the person still answers.
    GIT_ASKPASS: "/bin/false",
    GCM_INTERACTIVE: "never",
    ...(own ? {} : { GIT_SSH_COMMAND: "ssh -o BatchMode=yes" }),
  };
}

/** The lines of a failure that say what went wrong, already masked by `runAnsible`. */
export function failureText(result: Pick<AnsibleResult, "stdout" | "stderr" | "code">): string {
  const lines = `${result.stderr}\n${result.stdout}`.split("\n").map((l) => l.trim()).filter(Boolean);
  const errors = lines.filter((l) => /^(\[?ERROR\]?|fatal)/i.test(l));
  const text = (errors.length ? errors : lines.filter((l) => /^\[WARNING\]/.test(l)).concat(lines.slice(-3))).slice(0, 4).join(" ").replace(/\[ERROR\]: /g, "");
  return (text || `Ansible ended with code ${result.code}`).slice(0, 800);
}

/** True when Ansible failed because it had no key, or a wrong one, for something encrypted. */
export function isVaultFailure(result: Pick<AnsibleResult, "stderr" | "code">): boolean {
  return result.code !== 0 && /vault|decrypt/i.test(result.stderr);
}

/** An AppError of the network family for an Ansible run that gave no usable answer. */
export function ansibleFailure(what: string, result: AnsibleResult): AppError {
  const hint = /callback/i.test(result.stderr) ? " The JSON output comes from the collection ansible.posix: install it with ansible-galaxy collection install ansible.posix." : "";
  return error.network(`${what}: ${failureText(result)}${hint}`, { reason: "ansible", exitCode: result.code });
}
