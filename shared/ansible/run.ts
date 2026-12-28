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
import { homedir } from "../system/home.ts";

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
}
export type AnsibleExec = (call: AnsibleCall) => Promise<CmdResult>;

/** What the module needs from the machine, so the tests run nothing. */
export interface AnsibleDeps {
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

const realExec: AnsibleExec = async (call) => {
  const child = Bun.spawn(call.argv, { cwd: call.cwd, env: call.env, stdin: call.input === undefined ? "ignore" : new Blob([typeof call.input === "string" ? call.input : new Uint8Array(call.input)]), stdout: "pipe", stderr: "pipe" });
  const kill = () => child.kill("SIGTERM");
  let late = false;
  const timer = setTimeout(() => { late = true; kill(); }, call.timeoutMs);
  process.once("exit", kill);
  try {
    const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    return late ? { code: 124, stdout, stderr: `${stderr}\ntimed out after ${call.timeoutMs / 1000} s` } : { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
    process.removeListener("exit", kill);
  }
};

/** How this edition installs Ansible. */
export function installHint(): string {
  const id = currentEditionId();
  // The wsl edition runs on Windows, where Ansible does not: the project belongs inside the distribution.
  if (id === "wsl") return `${manifest.bin} remote install ansible, inside the distribution, and use ${manifest.bin} remote ansible there`;
  if ((edition().inventory as Inventory).items.some((item) => item.id === "ansible")) return `${manifest.bin} ${id} install ansible`;
  return id === "omarchy" ? "sudo pacman -S ansible" : "install the ansible package of the system";
}

/** Path of an Ansible program, or NOT_FOUND with the way to install it. */
export function requireProgram(program: string, deps: AnsibleDeps = {}): string {
  const found = deps.which ? deps.which(program) : (Bun.which(program) ?? Bun.which(program, { PATH: join(homedir(), ".local", "bin") }));
  if (!found) throw error.notFound(`Ansible is not installed: the program ${program} was not found. Install it with: ${installHint()}`, { program, install: installHint() });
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
  env?: Record<string, string>;
  input?: string | Uint8Array;
  timeoutMs?: number;
  /** What the JSON is, so the names of groups and machines are not taken for variables. */
  shape?: "inventory" | "play";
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
  masker.addValue((deps.env ?? process.env)[MASTER_KEY_VARIABLE]);
  const identity = key === undefined ? [] : ["--vault-id", `${vaultLabel(target.environment!)}@${ensureKeyClient(deps, options.next)}`];
  const result = await (deps.exec ?? realExec)({
    argv: [executable, ...(options.subcommand === undefined ? [] : [options.subcommand]), ...identity, ...args],
    cwd: target.path,
    env: { ...ansibleEnv(deps.env), ...options.env },
    ...(options.input === undefined ? {} : { input: options.input }),
    timeoutMs: options.timeoutMs ?? ANSIBLE_TIMEOUT_MS,
  });
  options.raw?.(result.stdout);
  const open = parseJson(result.stdout);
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
