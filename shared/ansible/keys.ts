/**
 * Key of each environment (spec 0109, FR-007): list, set, generate, rotate,
 * export, import and remove.
 *
 * A key is only saved when it opens the encrypted files of the environment. A
 * rotation keeps both keys in the vault until the new one was seen opening
 * everything: when something fails, the files and the key go back, and when
 * the machine stops in the middle, the next rotation finishes it. The export
 * is a file encrypted with a key derived from a phrase (scrypt).
 */
import { randomBytes, scryptSync } from "node:crypto";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { readVault, removeCredential, setCredential, writeVault } from "../core/config/credentials.ts";
import { decrypt, encrypt, isEnvelope, type EncryptedEnvelope } from "../core/config/crypto.ts";
import { paths } from "../core/config/paths.ts";
import { planFileChanges, type WantedFile } from "./files.ts";
import { applyEdit } from "./inventory-edit.ts";
import { EnvironmentFiles, type KeyState } from "./inventory.ts";
import { folderPath, readEnvironments, recordKeyExport, requireFolder, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import { environmentKey, keyCredentialName, nextKey, nextKeyName, requireProgram, vaultDecryptBytes, vaultLabel, type AnsibleDeps } from "./run.ts";
import { replaceInlineSecrets } from "./source-yaml.ts";
import { checkKey, encryptText, keyCommand, opensFile, vaultedFiles, wrongKey, type VaultedFile } from "./vault-files.ts";

/* -------------------------------------------------------------------- List */

export interface KeyRow {
  environment: string;
  /** `ok` opens the files, `wrong` does not, `missing` has files and no key, `not-needed` has nothing encrypted. */
  state: Exclude<KeyState, "external">;
  stored: boolean;
  encryptedFiles: number;
  /** Files that the key should open and does not. */
  locked: string[];
  exportedAt: string | null;
  /** True when a rotation was cut in the middle. */
  rotationPending: boolean;
}

/** State of the key of each environment, without the keys. */
export function listKeys(project: AnsibleProject): KeyRow[] {
  requireFolder(project);
  return readEnvironments(project.path).environments.map((environment) => {
    const key = environmentKey(project.name, environment.name);
    const { files, locked } = checkKey(project, environment, key === undefined ? [] : [key]);
    return {
      environment: environment.name,
      state: !files.length ? "not-needed" : key === undefined ? "missing" : locked.length ? "wrong" : "ok",
      stored: key !== undefined,
      encryptedFiles: files.length,
      locked,
      exportedAt: key === undefined ? null : (project.keyExports[environment.name] ?? null),
      rotationPending: nextKey(project.name, environment.name) !== undefined,
    };
  });
}

/* --------------------------------------------------------- Set and generate */

const newKey = () => randomBytes(32).toString("base64url");

function refusePending(project: AnsibleProject, environment: AnsibleEnvironment): void {
  if (nextKey(project.name, environment.name) !== undefined) throw error.usage(`A rotation of the key of ${environment.name} did not end. Finish it with: ${keyCommand("rotate", project, environment)} --confirm-name ${environment.name}`, { environment: environment.name, reason: "rotation-pending" });
}

export interface KeyAcceptance {
  /** False when the vault already had this key. */
  changed: boolean;
  /** Encrypted files that the key opens. */
  encryptedFiles: number;
}

/** Accepts a key only when it opens the encrypted files. Saves nothing. */
function acceptKey(project: AnsibleProject, environment: AnsibleEnvironment, raw: string): KeyAcceptance & { key: string } {
  requireFolder(project);
  refusePending(project, environment);
  // Ansible drops the line break of a key, and the spaces around it when it reads a file.
  const given = raw.replace(/[\r\n]+$/, "").replace(/^[\r\n]+/, "");
  if (!given.trim()) throw error.usage("The key received is empty.", { reason: "empty" });
  const tries = [...new Set([given, given.trim()])].map((key) => ({ key, check: checkKey(project, environment, [key]) }));
  const found = tries.find((t) => !t.check.locked.length);
  if (!found) throw wrongKey("This key", tries[0]!.check.locked);
  return { key: found.key, changed: environmentKey(project.name, environment.name) !== found.key, encryptedFiles: found.check.files.filter((f) => opensFile(f, [found.key])).length };
}

/** What saving a key would do, for `--dry-run`. */
export function planKey(project: AnsibleProject, environment: AnsibleEnvironment, raw: string): KeyAcceptance {
  const { key: _key, ...plan } = acceptKey(project, environment, raw);
  return plan;
}

/** Saves a key that already exists, only when it opens the encrypted files. The date of the copy of another key is forgotten. */
export function saveKey(project: AnsibleProject, environment: AnsibleEnvironment, raw: string, deps: AnsibleDeps = {}, exportedAt: string | null = null): KeyAcceptance {
  const { key, ...plan } = acceptKey(project, environment, raw);
  if (plan.changed) setCredential(keyCredentialName(project.name, environment.name), key);
  if (plan.changed || exportedAt !== null) recordKeyExport(project.name, environment.name, exportedAt, deps);
  return plan;
}

/** Refuses a new key where there is one, or where the files need the one they were encrypted with. */
export function checkGenerate(project: AnsibleProject, environment: AnsibleEnvironment): void {
  requireFolder(project);
  if (environmentKey(project.name, environment.name) !== undefined) throw error.usage(`${environment.name} already has a key. Change it, with its files, with: ${keyCommand("rotate", project, environment)} --confirm-name ${environment.name}`, { environment: environment.name, reason: "exists" });
  refusePending(project, environment);
  const own = vaultedFiles(project, environment).filter((f) => f.own);
  if (own.length) throw error.usage(`${environment.name} already has encrypted files, which a new key would not open: ${own.slice(0, 5).map((f) => f.path).join(", ")}. Save the key they use with: ${keyCommand("set", project, environment)} --key-stdin`, { environment: environment.name, reason: "encrypted-files" });
}

export function generateKey(project: AnsibleProject, environment: AnsibleEnvironment, deps: AnsibleDeps = {}): void {
  checkGenerate(project, environment);
  setCredential(keyCredentialName(project.name, environment.name), newKey());
  recordKeyExport(project.name, environment.name, null, deps);
}

/* ------------------------------------------------------------------ Remove */

function requireStored(project: AnsibleProject, environment: AnsibleEnvironment): string {
  const key = environmentKey(project.name, environment.name);
  if (key === undefined) throw error.notFound(`${environment.name} has no key in the vault.`, { environment: environment.name });
  return key;
}

function requireTyped(environment: AnsibleEnvironment, typed: string | undefined, what: string): void {
  if (typed !== environment.name) throw error.usage(`${what} To go on, pass --confirm-name ${environment.name}.`, { option: "--confirm-name", environment: environment.name });
}

/** What is lost when a key that was never exported leaves the vault, and the command that exports it before. Empty when there is a copy, or nothing encrypted. */
export function exportFirst(project: AnsibleProject, environment: AnsibleEnvironment, use: "rotate" | "remove", files: number): string[] {
  if (!files || project.keyExports[environment.name]) return [];
  const lost = use === "rotate" ? "The copy of the files that the rotation makes only opens with the old key" : "The encrypted files only open with this key";
  return [`${lost}, which was never exported. Export it before with: ${keyCommand("export", project, environment)} --out <file>`];
}

export interface KeyRemoval {
  encryptedFiles: number;
  exportedAt: string | null;
}

export function planRemoveKey(project: AnsibleProject, environment: AnsibleEnvironment): KeyRemoval {
  requireFolder(project);
  requireStored(project, environment);
  refusePending(project, environment);
  return { encryptedFiles: vaultedFiles(project, environment).length, exportedAt: project.keyExports[environment.name] ?? null };
}

/** Takes the key out of the vault. The files stay encrypted. */
export function removeKey(project: AnsibleProject, environment: AnsibleEnvironment, typed: string | undefined, deps: AnsibleDeps = {}): KeyRemoval {
  const plan = planRemoveKey(project, environment);
  requireTyped(environment, typed, `Without the key, ${plan.encryptedFiles} encrypted ${plan.encryptedFiles === 1 ? "file does" : "files do"} not open.${exportFirst(project, environment, "remove", plan.encryptedFiles).map((n) => ` ${n}.`).join("")}`);
  removeCredential(keyCredentialName(project.name, environment.name));
  recordKeyExport(project.name, environment.name, null, deps);
  return plan;
}

/* ------------------------------------------------------------------ Rotate */

export interface RotationPlan {
  /** Files that go to the new key. */
  files: string[];
  /** Files of the whole project that this key does not open, and that stay as they are. */
  skipped: string[];
  /** True when it finishes a rotation that was cut in the middle. */
  resumes: boolean;
}

interface Rotation extends RotationPlan {
  current: string;
  /** Every key that may open a file: the current one, and the other of a cut rotation. */
  keys: string[];
  targets: VaultedFile[];
}

function readRotation(project: AnsibleProject, environment: AnsibleEnvironment): Rotation {
  requireFolder(project);
  const current = requireStored(project, environment);
  const spare = nextKey(project.name, environment.name);
  const keys = spare === undefined ? [current] : [current, spare];
  const { files, locked } = checkKey(project, environment, keys);
  if (locked.length) throw wrongKey(`The key of ${environment.name}`, locked);
  const targets = files.filter((f) => opensFile(f, keys));
  const shared = targets.filter((f) => !f.own);
  for (const other of readEnvironments(project.path).environments) {
    const key = other.name === environment.name ? undefined : environmentKey(project.name, other.name);
    const both = key === undefined ? [] : shared.filter((f) => opensFile(f, [key]));
    if (both.length) throw error.usage(`${both.map((f) => f.path).join(", ")} is also opened by the key of ${other.name}, which would lose it. Give each environment its own copy under its inventory first.`, { reason: "shared", environment: other.name, files: both.map((f) => f.path) });
  }
  // A spare key that no file needs was left by a rotation that had already ended.
  const resumes = spare !== undefined && targets.some((f) => !opensFile(f, [current]));
  return { current, keys, targets, files: targets.map((f) => f.path), skipped: files.filter((f) => !targets.includes(f)).map((f) => f.path), resumes };
}

export function planRotation(project: AnsibleProject, environment: AnsibleEnvironment): RotationPlan {
  const { files, skipped, resumes } = readRotation(project, environment);
  return { files, skipped, resumes };
}

/** Copies the encrypted files, as they are, to the data folder of SetupVibe. */
function backUp(project: AnsibleProject, environment: AnsibleEnvironment, files: VaultedFile[], deps: AnsibleDeps): string {
  const stamp = (deps.now?.() ?? new Date()).toISOString().replace(/[:.]/g, "-");
  const folder = join(paths.base(), "ansible", "backups", `${project.name}-${vaultLabel(environment.name)}-${stamp}-${randomBytes(3).toString("hex")}`);
  try {
    for (const file of files) {
      const path = join(folder, file.path);
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(path, file.text, { mode: 0o600, flag: "wx" });
    }
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, "Could not copy the files, and nothing was changed");
  }
  return folder;
}

/** Puts keys in the vault in one write; undefined takes one out. */
function writeKeys(changes: Record<string, string | undefined>): void {
  const vault = readVault();
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) delete vault[name];
    else vault[name] = value;
  }
  writeVault(vault);
}

export interface RotationResult extends RotationPlan {
  /** Folder with the files of the old key, null when there was none. */
  backup: string | null;
  warning: string | null;
}

/** Gives an environment a new key and encrypts everything again with it: all or nothing. */
export async function rotateKey(project: AnsibleProject, environment: AnsibleEnvironment, typed: string | undefined, deps: AnsibleDeps = {}): Promise<RotationResult> {
  const { current, keys, targets, files, skipped, resumes } = readRotation(project, environment);
  requireTyped(environment, typed, `This changes the key of ${environment.name} and encrypts ${targets.length} ${targets.length === 1 ? "file" : "files"} again.${exportFirst(project, environment, "rotate", targets.length).map((n) => ` ${n}.`).join("")}`);
  if (targets.length) for (const program of ["ansible-vault", "ansible-inventory"]) requireProgram(program, deps);
  const main = keyCredentialName(project.name, environment.name);
  const spare = nextKeyName(project.name, environment.name);
  const fresh = resumes ? keys[1]! : newKey();
  const reading = new EnvironmentFiles(project, environment);
  for (const key of [...keys, fresh]) reading.masker.addValue(key);
  const backup = targets.length ? backUp(project, environment, targets, deps) : null;
  let warning: string | null = null;
  writeKeys({ [spare]: fresh });
  try {
    const wanted: WantedFile[] = [];
    for (const file of targets) {
      const texts: string[] = [];
      for (const part of file.parts) {
        const open = keys.map((key) => vaultDecryptBytes(part, key)).find((bytes) => bytes !== null)!;
        texts.push(await encryptText(project, environment, open, { key: fresh, masker: reading.masker, next: true }, deps));
      }
      wanted.push({ path: file.path, after: file.kind === "file" ? texts[0]! : replaceInlineSecrets(file.text, file.path, (_name, i) => texts[i]) });
    }
    const plan = planFileChanges(project.path, wanted);
    const read = new Map(targets.map((f) => [f.path, f.text]));
    const changed = plan.files.find((f) => f.before !== read.get(f.path));
    if (changed) throw error.config(`${changed.path} changed meanwhile. Nothing was written: repeat the rotation.`, { reason: "changed", path: changed.path });
    if (plan.files.length) {
      warning = await applyEdit(reading, plan, deps, () => {
        const now = new Map(vaultedFiles(project, environment).map((f) => [f.path, f]));
        const closed = files.filter((path) => !now.has(path) || !opensFile(now.get(path)!, [fresh]));
        if (closed.length) throw error.config(`The new key does not open ${closed.join(", ")}, and the previous files are back.`, { reason: "invalid-result", files: closed });
        // From here Ansible receives the new key; the old one stays beside it until the check ends.
        writeKeys({ [main]: fresh, [spare]: current });
      });
    }
    writeKeys({ [main]: fresh, [spare]: undefined });
  } catch (e) {
    const lost = e instanceof AppError && Array.isArray(e.details?.notRestored);
    // A file that could not go back may need either key: both stay for the next rotation.
    writeKeys(lost ? { [main]: current, [spare]: fresh } : { [main]: current, [spare]: resumes ? fresh : undefined });
    if (e instanceof AppError) throw new AppError(e.code, `${e.message} The key of ${environment.name} is the same.${backup ? ` The copy of the files is in ${backup}.` : ""}`, { ...e.details, backup });
    throw e;
  }
  recordKeyExport(project.name, environment.name, null, deps);
  return { files, skipped, resumes, backup, warning };
}

/* ------------------------------------------------------- Export and import */

const FORMAT = "setupvibe-ansible-key";
const KDF = { name: "scrypt", n: 2 ** 16, r: 8, p: 1 } as const;
export const MIN_PHRASE = 12;

interface KeyFile {
  format: typeof FORMAT;
  version: 1;
  kdf: { name: "scrypt"; n: number; r: number; p: number; salt: string };
  /** `{ project, environment, key, exportedAt }`, encrypted by the phrase. */
  content: EncryptedEnvelope;
}

const phraseOf = (raw: string) => raw.replace(/\r?\n$/, "");
const derive = (phrase: string, salt: Buffer, { n, r, p }: { n: number; r: number; p: number }) => scryptSync(phrase.normalize("NFC"), salt, 32, { N: n, r, p, maxmem: 256 * n * r });

/** Repository that holds a folder, or undefined. */
function repositoryOf(folder: string): string | undefined {
  for (let at = folder; ; at = dirname(at)) {
    if (existsSync(join(at, ".git"))) return at;
    if (dirname(at) === at) return undefined;
  }
}

/** Checks where an export goes and returns the real path. Nothing is overwritten. */
export function planExport(project: AnsibleProject, environment: AnsibleEnvironment, out: string, allowInRepo: boolean): string {
  requireFolder(project);
  requireStored(project, environment);
  refusePending(project, environment);
  const wanted = folderPath(out);
  const folder = dirname(wanted);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) throw error.notFound(`The folder ${folder} does not exist.`, { path: folder });
  const path = join(realpathSync(folder), basename(wanted));
  if (lstatSync(path, { throwIfNoEntry: false })) throw error.usage(`${path} already exists, and an export does not overwrite a file. Choose another name.`, { path, reason: "exists" });
  const repository = repositoryOf(dirname(path));
  if (repository && !allowInRepo) throw error.usage(`${path} is inside the Git repository ${repository}: the key could go along with the files it opens. Choose another folder, or pass --allow-in-repo.`, { path, repository, reason: "in-repo" });
  return path;
}

/** Writes the key in a file encrypted by the phrase, readable only by the owner. */
export function exportKey(project: AnsibleProject, environment: AnsibleEnvironment, out: string, rawPhrase: string, allowInRepo: boolean, deps: AnsibleDeps = {}): { path: string; exportedAt: string } {
  const path = planExport(project, environment, out, allowInRepo);
  const phrase = phraseOf(rawPhrase);
  if (phrase.length < MIN_PHRASE) throw error.usage(`The phrase needs at least ${MIN_PHRASE} characters.`, { reason: "short-phrase" });
  const exportedAt = (deps.now?.() ?? new Date()).toISOString();
  const salt = randomBytes(16);
  const content = JSON.stringify({ project: project.name, environment: environment.name, key: requireStored(project, environment), exportedAt });
  const file: KeyFile = { format: FORMAT, version: 1, kdf: { ...KDF, salt: salt.toString("base64") }, content: encrypt(content, derive(phrase, salt, KDF)) };
  try {
    writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600, flag: "wx" });
    chmodSync(path, 0o600);
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, `Could not write ${path}`);
  }
  recordKeyExport(project.name, environment.name, exportedAt, deps);
  return { path, exportedAt };
}

export interface ImportedKey {
  project: string;
  environment: string;
  exportedAt: string;
  key: string;
}

/** Reads an exported key file, without opening it, and refuses one that is not of this format or that would take too much memory. */
export function readKeyFile(given: string): KeyFile {
  const path = folderPath(given);
  let raw: string;
  try {
    if (statSync(path).size > 64 * 1024) throw error.usage(`${path} is not a key exported by SetupVibe.`, { path, reason: "format" });
    raw = readFileSync(path, "utf8");
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, `Failed to read ${path}`);
  }
  let file: Partial<KeyFile> | null = null;
  try {
    file = JSON.parse(raw) as Partial<KeyFile> | null;
  } catch {
    // Refused below.
  }
  const kdf = file?.kdf;
  const power = kdf && Number.isInteger(kdf.n) && kdf.n >= 2 ** 14 && kdf.n <= 2 ** 18 && Number.isInteger(Math.log2(kdf.n));
  if (file?.format !== FORMAT || file.version !== 1 || !isEnvelope(file.content) || !kdf || kdf.name !== "scrypt" || !power || kdf.r !== 8 || !(kdf.p >= 1 && kdf.p <= 4) || typeof kdf.salt !== "string") {
    throw error.usage(`${path} is not a key exported by SetupVibe, or it was changed.`, { path, reason: "format" });
  }
  return file as KeyFile;
}

/** Opens an exported key with its phrase. */
export function openKeyFile(file: KeyFile, rawPhrase: string): ImportedKey {
  try {
    const opened = JSON.parse(decrypt(file.content, derive(phraseOf(rawPhrase), Buffer.from(file.kdf.salt, "base64"), file.kdf))) as ImportedKey;
    if (typeof opened.key === "string" && opened.key) return opened;
  } catch {
    // The message below does not tell which one: both look the same.
  }
  throw error.credentials("The phrase does not open this file, or the file was changed. Nothing was saved.", { reason: "wrong-phrase" });
}

/** Saves an exported key in an environment, with the same check as a key that is typed. */
export function importKey(project: AnsibleProject, environment: AnsibleEnvironment, opened: ImportedKey, deps: AnsibleDeps = {}): KeyAcceptance {
  const date = typeof opened.exportedAt === "string" && !Number.isNaN(Date.parse(opened.exportedAt)) ? opened.exportedAt : null;
  return saveKey(project, environment, opened.key, deps, date);
}
