/**
 * What is encrypted in a project and the way to encrypt (spec 0109, FR-005 and
 * FR-007).
 *
 * The open text only lives in memory: `encryptText` gives it to `ansible-vault
 * encrypt` by the standard input and receives the encrypted text by the
 * standard output, and only accepts an answer that the key opens to the same
 * content.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { error, type AppError } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { paths } from "../core/config/paths.ts";
import { ofAnother, ofOwn, projectFiles } from "./inventory.ts";
import { readEnvironments, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import { environmentKey, failureText, isVaultText, Masker, nextKey, runAnsible, vaultDecryptBytes, vaultLabel, type AnsibleDeps } from "./run.ts";
import { inlineSecrets } from "./source-yaml.ts";

/** A file with something encrypted: the whole of it, or the `!vault` values inside. */
export interface VaultedFile {
  path: string;
  kind: "file" | "inline";
  /** The file as it is on the disk. */
  text: string;
  /** Each encrypted text, in the order of the file. */
  parts: string[];
  /** False for a file of the whole project, such as one of a role. */
  own: boolean;
}

/** Every encrypted file that an environment reads, of any size. Refuses one that cannot be read, so none is forgotten. */
export function vaultedFiles(project: AnsibleProject, environment: AnsibleEnvironment): VaultedFile[] {
  const all = readEnvironments(project.path).environments;
  const found: VaultedFile[] = [];
  for (const path of projectFiles(project.path, Infinity)) {
    if (ofAnother(path, environment, all)) continue;
    const real = join(project.path, path);
    let bytes: Buffer;
    try {
      bytes = readFileSync(real);
    } catch {
      // Nothing says that it is encrypted, and Ansible could not read it either.
      continue;
    }
    if (!bytes.includes("$ANSIBLE_VAULT;")) continue;
    const text = bytes.toString("utf8");
    const own = ofOwn(path, environment, all);
    if (isVaultText(text)) {
      found.push({ path, kind: "file", text, parts: [text], own });
      continue;
    }
    // Documents and templates may only mention the header.
    if (!["", ".yml", ".yaml", ".json"].includes(extname(path))) continue;
    try {
      const parts = inlineSecrets(text, path).map((s) => s.encrypted);
      if (parts.length) found.push({ path, kind: "inline", text, parts, own });
    } catch (e) {
      if (extname(path)) throw e;
    }
  }
  return found;
}

/** True when one of the keys opens everything of the file. */
export const opensFile = (file: VaultedFile, keys: string[]) => file.parts.every((part) => keys.some((key) => vaultDecryptBytes(part, key) !== null));

export interface KeyCheck {
  files: VaultedFile[];
  /** Files that this key has to open and does not. */
  locked: string[];
}

/**
 * Tries a key on what is encrypted in an environment. The files of the
 * environment have to open. One of the whole project may be of another
 * environment, so it only counts when the environment has none of its own.
 */
export function checkKey(project: AnsibleProject, environment: AnsibleEnvironment, keys: string[]): KeyCheck {
  const files = vaultedFiles(project, environment);
  const closed = files.filter((f) => !opensFile(f, keys));
  const own = closed.filter((f) => f.own);
  return { files, locked: (own.length ? own : files.length && closed.length === files.length ? closed : []).map((f) => f.path) };
}

/** `<bin> <edition> ansible key <verb> --project p --env e`, for the messages. */
export function keyCommand(verb: string, project: AnsibleProject, environment: AnsibleEnvironment): string {
  return `${manifest.bin} ${manifest.edition} ansible key ${verb} --project ${project.name} --env ${environment.name}`;
}

export function wrongKey(what: string, locked: string[]): AppError {
  const some = locked.slice(0, 5).join(", ") + (locked.length > 5 ? ` and ${locked.length - 5} more` : "");
  return error.credentials(`${what} does not open ${some}. Nothing was changed.`, { reason: "wrong-key", files: locked });
}

/** The key of an environment that opens its files, or CREDENTIALS with the way to have one. */
export function requireKey(project: AnsibleProject, environment: AnsibleEnvironment): string {
  const key = environmentKey(project.name, environment.name);
  if (key === undefined) {
    throw error.credentials(`${environment.name} has no key in the vault. Save the one it already has with: ${keyCommand("set", project, environment)} --key-stdin. For a new environment, create one with: ${keyCommand("generate", project, environment)}`, { environment: environment.name, reason: "missing-key" });
  }
  const { locked } = checkKey(project, environment, [key]);
  if (locked.length) {
    if (nextKey(project.name, environment.name) !== undefined) throw error.credentials(`A rotation of the key of ${environment.name} did not end. Finish it with: ${keyCommand("rotate", project, environment)} --confirm-name ${environment.name}`, { environment: environment.name, reason: "rotation-pending" });
    throw wrongKey(`The key of ${environment.name}`, locked);
  }
  return key;
}

/** First line of an encrypted text, which has the format and the label. */
export const vaultHeader = (text: string) => /^.*/.exec(text.trimStart())![0].trimEnd();

/** An empty configuration, so nothing of the ansible.cfg of the project takes part in the encryption. */
function emptyConfig(): string {
  const folder = join(paths.base(), "ansible");
  const file = join(folder, "empty.cfg");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  if (!statSync(file, { throwIfNoEntry: false }) || readFileSync(file).length) writeFileSync(file, "", { mode: 0o600 });
  return file;
}

export interface EncryptOptions {
  /** The key that Ansible will receive, to check the answer. */
  key: string;
  masker: Masker;
  /** Header to keep, as a file of format 1.1 stays so until the key changes. */
  header?: string;
  /** Encrypts with the new key of a rotation. */
  next?: boolean;
}

/** Encrypts a text with the key of an environment, without the open text leaving the memory. */
export async function encryptText(project: AnsibleProject, environment: AnsibleEnvironment, open: string | Uint8Array, options: EncryptOptions, deps: AnsibleDeps = {}): Promise<string> {
  const { key, masker, header, next } = options;
  let encrypted = "";
  const result = await runAnsible("ansible-vault", ["--encrypt-vault-id", vaultLabel(environment.name), "--output", "-", "-"], { project: project.name, path: project.path, environment: environment.name }, {
    masker,
    subcommand: "encrypt",
    next,
    input: open,
    env: { ANSIBLE_CONFIG: emptyConfig() },
    timeoutMs: 120_000,
    raw: (stdout) => { encrypted = stdout; },
  }, deps);
  if (result.code !== 0) throw error.config(`ansible-vault could not encrypt, and nothing was written: ${failureText(result)}`, { reason: "ansible" });
  if (!vaultDecryptBytes(encrypted, key)?.equals(Buffer.from(open as Uint8Array))) throw error.config("ansible-vault gave something that does not open to the same content. Nothing was written.", { reason: "ansible" });
  // The label is not part of what is signed: only the first line changes.
  return header === undefined ? encrypted : encrypted.trimStart().replace(/^.*/, () => header);
}

