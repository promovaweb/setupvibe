/**
 * Secrets of an environment (spec 0109, FR-005): list, show, set, generate,
 * remove and protect.
 *
 * A secret `db_password` is `vault_db_password` in the encrypted `vault.yml` of
 * its scope, and `vars.yml` cites it (DEC-004). A project organized in another
 * way keeps its own: a value is always changed where it is.
 *
 * A plan never has the value, so it can be shown and confirmed before the
 * value is even asked: `applySecret` receives it, encrypts in memory, writes
 * all the files or none and checks that the other secrets are the same.
 */
import { createHash, randomInt } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { basename, extname } from "node:path";
import { error } from "../core/app/errors.ts";
import { planFileChanges, projectPath, readProjectFile, type FileChange, type FilePlan } from "./files.ts";
import { applyEdit, Draft, removeVariable, replaceDefinition, requireScope, scopeText, validateVariableName, type VariableScope } from "./inventory-edit.ts";
import { EnvironmentFiles, MAX_FILE_BYTES, ofAnother, projectFiles, variableFiles, type KeyState, type VariableOrigin } from "./inventory.ts";
import { readEnvironments } from "./projects.ts";
import { environmentKey, isReference, isVaultText, requireProgram, vaultDecrypt, type AnsibleDeps } from "./run.ts";
import { historyOf, inHistory } from "./scan.ts";
import { inlineSecrets, readYamlVariables, removeYaml, replaceInlineSecrets, replaceYamlLeaf, setYaml, setYamlInline, setYamlSecret, yamlLeaves } from "./source-yaml.ts";
import { encryptText, requireKey, vaultHeader } from "./vault-files.ts";

/* ----------------------------------------------------------------- Finding */

/** The variable that a value cites and nothing else, as in `{{ vault_db_password }}`. */
const citedName = (value: unknown) => (typeof value === "string" ? /^\s*\{\{\s*([A-Za-z_]\w*)\s*\}\}\s*$/.exec(value)?.[1] : undefined);
const citation = (variable: string) => `{{ ${variable} }}`;

/** A secret of a scope, by the name people use. */
interface Located {
  /** Variable that has the encrypted value. */
  variable: string;
  holder?: VariableOrigin;
  /** Open definition that cites the variable. */
  reference?: VariableOrigin;
  /** Open definition with a value of its own. */
  plain?: VariableOrigin;
}

function locate(files: EnvironmentFiles, scope: VariableScope, name: string): Located {
  const all = files.definitions(scope.kind, scope.name);
  const last = all.findLast((v) => v.name === name);
  const holderOf = (variable: string) => all.findLast((v) => v.name === variable && v.encrypted);
  if (last?.encrypted) return { variable: name, holder: last };
  const cited = last && citedName(last.value);
  if (cited) return { variable: cited, holder: holderOf(cited), reference: last };
  const variable = name.startsWith("vault_") ? name : `vault_${name}`;
  return { variable, holder: holderOf(variable), plain: last };
}

/** Option that chooses a scope, for the messages. */
const scopeOption = (scope: VariableScope) => (scope.kind === "host" ? `--host ${scope.name}` : scope.name === "all" ? "no --group" : `--group ${scope.name}`);

function missingSecret(files: EnvironmentFiles, scope: VariableScope, name: string): Error {
  const others = files.scopes().filter((s) => locate(files, s, name).holder);
  const where = others.length ? ` It exists for ${others.map((s) => `${scopeText(s)}: use ${scopeOption(s)}`).join("; ")}.` : "";
  return error.notFound(`No secret "${name}" for ${scopeText(scope)} in ${files.environment.name}.${where}`, { name, scopes: others });
}

export interface SecretUse {
  file: string;
  line: number;
}

const USING_FILE = /\.(ya?ml|json|j2|jinja2?|ini|cfg|conf|env|sh|toml)$/;

/** Lines that use one of the names, without the definitions of them. The line of `except` is the reference of the secret itself. */
function findUses(files: EnvironmentFiles, names: string[], except?: VariableOrigin): SecretUse[] {
  const { project, environment } = files;
  const all = readEnvironments(project.path).environments;
  const word = names.join("|");
  const mention = new RegExp(`(?<!\\w)(${word})(?!\\w)`);
  // A key of a mapping and an item `name=` define something with this name, and only what comes after may be a use.
  const definition = new RegExp(`(^\\s*(?:-\\s+)?["']?|(?<=[\\s{,]))(${word})["']?\\s*(:(?=\\s|$)|=(?!=))`, "g");
  const found: SecretUse[] = [];
  for (const path of projectFiles(project.path)) {
    if (ofAnother(path, environment, all) || !(USING_FILE.test(path) || !extname(path) || path.includes("/templates/"))) continue;
    if (statSync(projectPath(project.path, path)).size > MAX_FILE_BYTES) continue;
    let text: string | undefined;
    try {
      text = readProjectFile(project.path, path);
    } catch {
      // Not a text.
      continue;
    }
    if (!text || isVaultText(text)) continue;
    text.split("\n").forEach((line, i) => {
      if (/^\s*#/.test(line) || (except?.file === path && except.line === i + 1)) return;
      if (mention.test(line.replace(definition, "$1"))) found.push({ file: path, line: i + 1 });
    });
  }
  // A value of an encrypted file may cite another one.
  for (const v of files.everyVariable()) {
    if (v.encrypted && !names.includes(v.name) && mention.test(JSON.stringify(v.value) ?? "") && !found.some((u) => u.file === v.file && u.line === v.line)) found.push({ file: v.file, line: v.line });
  }
  return found;
}

/* ----------------------------------------------------------------- Reading */

export interface SecretRow {
  /** Name people use, such as `db_password`. */
  name: string;
  /** Variable with the encrypted value, such as `vault_db_password`. */
  variable: string;
  /** Null for one outside the inventory, such as the vault of a role. */
  scope: VariableScope | null;
  file: string | null;
  /** `reference` when only the open files cite it, because the file does not open. */
  kind: "file" | "inline" | "reference";
  opened: boolean;
  usedIn: SecretUse[];
  /** Environments of the project that do not have it. */
  missingIn: string[];
  /** Environments whose files do not open, so it is not known. */
  unknownIn: string[];
}

export interface SecretList {
  project: string;
  environment: string;
  key: KeyState;
  secrets: SecretRow[];
}

/** The secrets of an environment, or of one scope of it, without any value. */
export function listSecrets(files: EnvironmentFiles, only?: VariableScope): SecretList {
  const { project, environment } = files;
  if (only) requireScope(files, only);
  const others = readEnvironments(project.path).environments.filter((e) => e.name !== environment.name).map((e) => {
    const other = new EnvironmentFiles(project, e);
    return { name: e.name, names: new Set([...other.everyVariable()].map((v) => v.name).concat(other.encrypted.flatMap((i) => i.names))), locked: other.locked().length > 0 };
  });
  const rows: SecretRow[] = [];
  const add = (row: Pick<SecretRow, "name" | "variable" | "scope" | "file" | "kind" | "opened">, reference?: VariableOrigin) => {
    const absent = others.filter((o) => !o.names.has(row.variable));
    rows.push({ ...row, usedIn: findUses(files, [...new Set([row.name, row.variable])], reference), missingIn: absent.filter((o) => !o.locked).map((o) => o.name), unknownIn: absent.filter((o) => o.locked).map((o) => o.name) });
  };
  const everyHolder = new Set([...files.everyVariable()].filter((v) => v.encrypted).map((v) => v.name));
  const cited = files.secretNames().filter((s) => s.kind === "reference");
  for (const scope of only ? [only] : files.scopes()) {
    const done = new Set<string>();
    for (const { name } of files.definitions(scope.kind, scope.name)) {
      const { variable, holder, reference } = locate(files, scope, name);
      if (done.has(variable) || (!holder && !(reference && !everyHolder.has(variable) && cited.some((s) => s.name === variable)))) continue;
      // The open name comes first when there is one, whatever the order of the files.
      const open = files.definitions(scope.kind, scope.name).find((v) => !v.encrypted && citedName(v.value) === variable);
      done.add(variable);
      const item = holder && files.encrypted.find((i) => i.path === holder.file && i.names.includes(variable));
      add({ name: open?.name ?? variable, variable, scope: { ...scope }, file: holder?.file ?? cited.find((s) => s.name === variable)?.file ?? null, kind: holder ? (item?.kind ?? "file") : "reference", opened: item?.opened ?? false }, open);
    }
  }
  if (!only) {
    for (const item of files.encrypted) {
      for (const name of item.names) if (!rows.some((r) => r.file === item.path && r.variable === name)) add({ name, variable: name, scope: null, file: item.path, kind: item.kind, opened: item.opened });
    }
  }
  const at = (s: VariableScope | null) => (s ? `${s.kind} ${s.name}` : "~");
  const key: KeyState = !files.encrypted.length ? "not-needed" : environmentKey(project.name, environment.name) === undefined ? "missing" : files.locked().some((i) => i.own) ? "wrong" : "ok";
  return { project: project.name, environment: environment.name, key, secrets: rows.sort((a, b) => (a.name === b.name ? (at(a.scope) < at(b.scope) ? -1 : 1) : a.name < b.name ? -1 : 1)) };
}

/** The open value of a secret. Only `ansible secret show --reveal` may call this. */
export function revealSecret(files: EnvironmentFiles, scope: VariableScope, name: string): string {
  validateVariableName(name);
  requireScope(files, scope);
  const key = requireKey(files.project, files.environment);
  const { holder } = locate(files, scope, name);
  if (!holder) throw missingSecret(files, scope, name);
  const inline = (holder.value as { __ansible_vault?: string } | null)?.__ansible_vault;
  const value = inline === undefined ? holder.value : vaultDecrypt(inline, key);
  return typeof value === "string" ? value : JSON.stringify(value);
}

/* -------------------------------------------------------------------- Plan */

export interface SecretChange extends FileChange {
  encrypted: boolean;
}

/** What will be done to one encrypted text. */
type VaultStep =
  | { kind: "file"; path: string; variable: string; does: "set" | "remove" | "encrypt"; open: string; header?: string }
  | { kind: "inline"; path: string; variable: string; does: "set" | "remove"; index: number };

export interface SecretPlan {
  description: string;
  changes: SecretChange[];
  notes: string[];
  /** Identifies this change. It does not depend on the value, which would let someone guess it. */
  digest: string;
  /** Files of the plan as they were read, so a change made meanwhile is not overwritten. */
  read: Map<string, string | undefined>;
  /** What is needed to write; never shown. */
  step: VaultStep;
  draft: Draft;
}

const hash = (text: string | undefined) => (text === undefined ? "none" : createHash("sha256").update(text).digest("hex"));
const onDisk = (files: EnvironmentFiles, path: string) => readProjectFile(files.project.path, path);

/** Joins the open edits and the step in the vault. The diff of an encrypted file only has the name. */
function finishPlan(files: EnvironmentFiles, description: string, draft: Draft, step: VaultStep, replaces = false): SecretPlan {
  const open = planFileChanges(files.project.path, draft.wanted(), (line) => files.masker.line(line));
  const before = onDisk(files, step.path);
  const line = `${step.variable}: (secret)\n`;
  const diff = step.does === "remove" ? `-${line}` : step.does === "encrypt" ? " (the whole file)\n" : `${replaces ? `-${line}` : ""}+${line}`;
  const gone = step.kind === "file" && step.does === "remove" && !readYamlVariables(removeYaml(step.open, [step.variable], step.path), step.path).length;
  const vault: SecretChange = { path: step.path, action: before === undefined ? "create" : gone ? "delete" : "update", diff, encrypted: true };
  // An inline value shares its file with open text: one row tells both.
  const rest = open.changes.filter((c) => c.path !== step.path);
  const shared = open.changes.find((c) => c.path === step.path);
  const state = [open.files.map((f) => [f.path, hash(f.before ?? undefined), hash(f.after ?? undefined)]), step.path, hash(before), step.does, step.variable];
  return {
    description,
    changes: [...rest.map((c) => ({ ...c, encrypted: false })), shared ? { ...vault, action: shared.action, diff: shared.diff + diff } : vault],
    notes: draft.notes,
    digest: createHash("sha256").update(JSON.stringify(state)).digest("hex").slice(0, 16),
    read: new Map([...open.files.map((f) => [f.path, f.before ?? undefined] as const), [step.path, before]]),
    step,
    draft,
  };
}

/** Where a new secret of a scope goes, and where its reference goes. */
interface Place {
  target: { kind: "file"; path: string; open: string; header?: string } | { kind: "inline"; path: string };
  /** Open file of variables of the scope. */
  open: string;
  /** False in a project that writes the secret with its own name in an encrypted file. */
  prefixed: boolean;
  /** New path of a file that had to move. */
  moved: Map<string, string>;
}

function placeFor(files: EnvironmentFiles, draft: Draft, scope: VariableScope, key: string): Place {
  const root = files.project.path;
  const kind = scope.kind === "host" ? "host_vars" : "group_vars";
  const environments = readEnvironments(root).environments;
  const bases = files.variableBases();
  const alone = environments.length < 2;
  const has = (base: string) => variableFiles(root, base, kind, scope.name).length > 0;
  // The folder of the project is read by every environment: it only counts when there is one.
  const base = bases.find((b) => (b !== "" || alone) && has(b)) ?? bases.find((b) => (b !== "" || alone) && existsSync(projectPath(root, b ? `${b}/${kind}` : kind))) ?? bases[0]!;
  const folder = `${base ? `${base}/` : ""}${kind}/${scope.name}`;
  if (!alone && ofShared(folder, files)) draft.notes.push(`${folder} is read by every environment of the project, and only the key of ${files.environment.name} will open it.`);

  const present = variableFiles(root, base, kind, scope.name);
  const text = (path: string) => onDisk(files, path) ?? "";
  const encrypted = present.filter((p) => isVaultText(text(p)));
  const moved = new Map<string, string>();
  const lone = present.length === 1 && !present[0]!.startsWith(`${folder}/`) ? present[0]! : undefined;
  const yaml = (path: string) => !path.endsWith(".json");
  const openFile = present.filter((p) => p.startsWith(`${folder}/`) && !encrypted.includes(p) && yaml(p) && !/\/vault\.ya?ml$/.test(p));
  const open = openFile.find((p) => /\/(vars|main)\.ya?ml$/.test(p)) ?? openFile[0] ?? `${folder}/vars.yml`;

  const holder = encrypted.filter(yaml).find((p) => /\/vault\.ya?ml$/.test(p)) ?? encrypted.find(yaml);
  if (holder) {
    const content = vaultDecrypt(text(holder), key)!;
    const names = readYamlVariables(content, holder).map((v) => v.name);
    return { target: { kind: "file", path: holder, open: content, header: vaultHeader(text(holder)) }, open, prefixed: holder !== lone && (!names.length || names.some((n) => n.startsWith("vault_"))), moved };
  }
  const own = files.encrypted.filter((i) => i.own);
  if (own.length && own.every((i) => i.kind === "inline")) return { target: { kind: "inline", path: lone ?? open }, open: lone ?? open, prefixed: false, moved };
  if (lone) {
    if (!/\.ya?ml$/.test(lone)) throw error.usage(`${lone} cannot have an encrypted file beside it. Turn it into the folder ${folder}/ with that file inside, as vars.yml.`, { path: lone, reason: "unsupported" });
    draft.move(lone, `${folder}/vars.yml`);
    draft.notes.push(`${lone} becomes ${folder}/vars.yml, so vault.yml can be beside it. Ansible reads both the same way.`);
    moved.set(lone, `${folder}/vars.yml`);
    return { target: { kind: "file", path: `${folder}/vault.yml`, open: "" }, open: `${folder}/vars.yml`, prefixed: true, moved };
  }
  const exposed = present.find((p) => /\/vault\.ya?ml$/.test(p));
  if (exposed) draft.notes.push(`${exposed} is in open text: the whole file becomes encrypted.`);
  return { target: { kind: "file", path: exposed ?? `${folder}/vault.yml`, open: exposed ? text(exposed) : "" }, open, prefixed: true, moved };
}

/** True when the path is not under a source of the environment. */
const ofShared = (path: string, files: EnvironmentFiles) => !files.environment.sources.some((s) => path === s || path.startsWith(`${s}/`));

/** Step that changes or removes the value where it is. */
function stepAt(files: EnvironmentFiles, holder: VariableOrigin, key: string, does: "set" | "remove"): VaultStep {
  const text = onDisk(files, holder.file)!;
  const inline = (holder.value as { __ansible_vault?: string } | null)?.__ansible_vault;
  if (inline !== undefined && !isVaultText(text)) {
    return { kind: "inline", path: holder.file, variable: holder.name, does, index: inlineSecrets(text, holder.file).findIndex((s) => s.name === holder.name && s.encrypted === inline) };
  }
  if (holder.place === "source" || holder.file.endsWith(".json")) throw error.usage(`${holder.name} is in ${holder.file}, an encrypted file that is not edited here: use ansible-vault edit.`, { path: holder.file, reason: "unsupported" });
  return { kind: "file", path: holder.file, variable: holder.name, does, open: vaultDecrypt(text, key)!, header: vaultHeader(text) };
}

const stepFor = (place: Place, variable: string): VaultStep => (place.target.kind === "file" ? { ...place.target, variable, does: "set" } : { ...place.target, variable, does: "set", index: -1 });

export interface SetSecret {
  /** Refuses a secret that exists, for `generate` without `--replace`. */
  onlyNew?: boolean;
}

/** Plan to create a secret or to change its value. */
export function planSetSecret(files: EnvironmentFiles, scope: VariableScope, name: string, options: SetSecret = {}): SecretPlan {
  validateVariableName(name);
  requireScope(files, scope);
  const key = requireKey(files.project, files.environment);
  const found = locate(files, scope, name);
  if (options.onlyNew && (found.holder || found.plain)) throw error.usage(`${name} already exists for ${scopeText(scope)}, in ${(found.holder ?? found.plain)!.file}. Pass --replace to change it.`, { name, reason: "exists" });
  const draft = new Draft(files.project.path);
  const verb = found.holder ? "Change" : "Create";
  const description = `${verb} the secret ${name} for ${scopeText(scope)}`;
  const cite = (place: Place | undefined, variable: string) => {
    if (found.reference || variable === name) return;
    if (found.plain) {
      draft.notes.push(`${found.plain.file}:${found.plain.line} has ${name} in open text: it becomes a reference. If that file was shared, change the value where it is used.`);
      replaceDefinition(files, draft, scope.kind, scope.name, { ...found.plain, file: place?.moved.get(found.plain.file) ?? found.plain.file }, citation(variable));
    } else {
      const path = (place ?? placeFor(files, draft, scope, key)).open;
      draft.change(path, (text) => setYaml(text, [name], citation(variable), path));
    }
  };
  if (found.holder) {
    const step = stepAt(files, found.holder, key, "set");
    // A vault that has its own organization may have no open name at all.
    if (found.plain) cite(undefined, found.variable);
    else if (!found.reference && found.variable !== name) cite(undefined, found.variable);
    return finishPlan(files, description, draft, step, true);
  }
  const place = placeFor(files, draft, scope, key);
  const variable = found.reference || found.plain || place.prefixed ? found.variable : name;
  cite(place, variable);
  return finishPlan(files, description, draft, stepFor(place, variable));
}

/** Plan to remove a secret and its reference. Refuses one in use. */
export function planRemoveSecret(files: EnvironmentFiles, scope: VariableScope, name: string, allowInUse: boolean): SecretPlan & { usedIn: SecretUse[] } {
  validateVariableName(name);
  requireScope(files, scope);
  const key = requireKey(files.project, files.environment);
  const { holder, reference, variable, plain } = locate(files, scope, name);
  if (!holder) {
    if (plain) throw error.usage(`${name} is in open text in ${plain.file}:${plain.line}: remove it with ansible var remove ${name}.`, { name, path: plain.file });
    throw missingSecret(files, scope, name);
  }
  const usedIn = findUses(files, [...new Set([name, variable])], reference);
  const places = usedIn.map((u) => `${u.file}:${u.line}`);
  if (usedIn.length && !allowInUse) throw error.usage(`${name} is in use in ${places.slice(0, 10).join(", ")}${places.length > 10 ? ` and ${places.length - 10} more` : ""}. Take it out of there first, or pass --allow-in-use.`, { name, reason: "in-use", usedIn });
  const draft = reference ? removeVariable(name, scope)(files).draft : new Draft(files.project.path);
  if (usedIn.length) draft.notes.push(`Still used in ${places.join(", ")}: Ansible will fail there.`);
  return { ...finishPlan(files, `Remove the secret ${name} from ${scopeText(scope)}`, draft, stepAt(files, holder, key, "remove")), usedIn };
}

/* ----------------------------------------------------------------- Protect */

export interface ProtectRequest {
  file: string;
  /** Line of the name, when the file has it more than once. */
  line?: number;
  /** Name of the secret, when it should not be the one of the variable. */
  to?: string;
  /** Scope for a file that is not of one, such as the defaults of a role. */
  scope?: VariableScope;
}

export interface ProtectPlan {
  plan: SecretPlan;
  /** The open value that was found, for `applySecret`. Never shown. */
  value: string;
  file: string;
  line: number;
  /** True when the value is in the history of Git, null without a repository. */
  inGit: boolean | null;
}

/** File given from the project or from the folder of the environment, as in `group_vars/all/vars.yml`. */
function findFile(files: EnvironmentFiles, given: string): string {
  const root = files.project.path;
  const candidates = [given, ...files.variableBases().filter(Boolean).map((base) => `${base}/${given}`)].map((path) => ({ path, real: projectPath(root, path) }));
  const found = candidates.find((c) => existsSync(c.real) && statSync(c.real).isFile());
  if (!found) throw error.notFound(`No file ${given} in ${files.project.name}.`, { path: given });
  return found.path.replace(/^\.\//, "");
}

/** Plan to move an open value to the vault, leaving the reference in its place. */
export async function planProtect(files: EnvironmentFiles, name: string, request: ProtectRequest, deps: AnsibleDeps = {}): Promise<ProtectPlan> {
  const path = findFile(files, request.file);
  if (request.scope) requireScope(files, request.scope);
  const text = onDisk(files, path)!;
  const key = requireKey(files.project, files.environment);
  if (isVaultText(text)) throw error.usage(`${path} is already encrypted.`, { path, reason: "encrypted" });

  const written = files.scopes().flatMap((scope) => files.definitions(scope.kind, scope.name).filter((v) => v.file === path).map((origin) => ({ scope, origin })));
  const ini = files.sources.some((s) => s.path === path && s.format === "ini");
  if (!ini && !/\.(ya?ml|json)$/.test(path) && extname(path)) throw error.usage(`${path} is not a file of variables: put the value in a secret with ansible secret set and cite it there.`, { path, reason: "unsupported" });
  const leaves = ini
    ? written.filter((w) => w.origin.name === name).map(({ origin }) => ({ line: origin.line, value: origin.value, source: String(origin.value) }))
    : yamlLeaves(text, path).filter((l) => l.keyed && l.name === name);
  const lines = [...new Map(leaves.map((l) => [l.line, l])).values()].filter((l) => request.line === undefined || l.line === request.line);
  const candidates = lines.filter((l) => l.value !== null && l.source !== "" && !/\{\{|\{%/.test(l.source));
  if (!candidates.length) {
    if (lines.some((l) => isReference(l.value)) || (!ini && inlineSecrets(text, path).some((s) => s.name === name))) throw error.usage(`${name} already comes from a reference or is encrypted in ${path}.`, { name, path, reason: "protected" });
    if (lines.length) throw error.usage(`${name} in ${path} is empty or mixes text and variables: write it by hand.`, { name, path, reason: "unsupported" });
    throw error.notFound(`No open value "${name}" in ${path}${request.line === undefined ? "" : ` at line ${request.line}`}.`, { name, path });
  }
  if (candidates.length > 1) throw error.usage(`${path} has ${name} at the lines ${candidates.map((l) => l.line).join(", ")}: choose one with --line <number>.`, { name, path, lines: candidates.map((l) => l.line) });
  const { line, source: value } = candidates[0]!;
  files.masker.addValue(value);

  const folder = /(?:^|\/)(group|host)_vars\/([^/]+?)(?:\.ya?ml|\.json)?(?:\/|$)/.exec(path);
  const scope: VariableScope = written.find((w) => w.origin.line === line && w.origin.name === name)?.scope ?? (folder ? { kind: folder[1] as "group" | "host", name: folder[2]! } : (request.scope ?? { kind: "group", name: "all" }));
  const inGit = inHistory(await historyOf(files.project.path, path, deps), name, value);
  const draft = new Draft(files.project.path);
  const done = (plan: SecretPlan): ProtectPlan => ({ plan, value, file: path, line, inGit });

  if (/^vault\.ya?ml$/.test(basename(path)) && folder) {
    return done(finishPlan(files, `Encrypt ${path}`, draft, { kind: "file", path, variable: name, does: "encrypt", open: text }));
  }
  const secret = request.to ?? name;
  if (!/^[A-Za-z_]\w*$/.test(secret)) throw error.usage(`"${name}" cannot be the name of a variable. Give one with --to <name>.`, { name, reason: "name" });
  const variable = secret.startsWith("vault_") ? secret : `vault_${secret}`;
  const existing = files.definitions(scope.kind, scope.name).findLast((v) => v.name === variable);
  if (existing) throw error.usage(`${variable} already exists for ${scopeText(scope)}, in ${existing.file}. Give another name with --to <name>.`, { name: variable, path: existing.file, reason: "exists" });
  const place = placeFor(files, draft, scope, key);
  const at = place.moved.get(path) ?? path;
  if (ini) replaceDefinition(files, draft, scope.kind, scope.name, written.find((w) => w.origin.name === name && w.origin.line === line)!.origin, citation(variable));
  else draft.change(at, (t) => replaceYamlLeaf(t, name, line, citation(variable), at));
  const others = readEnvironments(files.project.path).environments.filter((e) => e.name !== files.environment.name).map((e) => e.name);
  if (others.length && ofShared(path, files)) draft.notes.push(`${path} is used by every environment: create ${secret} in ${others.join(", ")} too.`);
  return done(finishPlan(files, `Move ${name} from ${path}:${line} to the vault`, draft, stepFor(place, variable)));
}

/* ------------------------------------------------------------------- Write */

export const DEFAULT_LENGTH = 32;

/** A random value of letters and digits, which fits in a URL, a command and a file with no quotes. */
export function randomSecret(length = DEFAULT_LENGTH): string {
  if (!Number.isInteger(length) || length < 12 || length > 512) throw error.usage("Invalid --length. Use a number from 12 to 512.", { option: "--length" });
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length }, () => letters[randomInt(letters.length)]).join("");
}

/** A value read from the standard input: one line loses its break, and a text of several keeps all of them. */
export function readValue(raw: string): string {
  const line = /^([^\r\n]*)\r?\n$/.exec(raw);
  const value = line ? line[1]! : raw;
  if (!value.trim()) throw error.usage("The value received is empty.", { reason: "empty" });
  return value;
}

/**
 * Encrypts and writes a plan; `value` is the secret, which goes only to the
 * standard input of ansible-vault. Returns a warning when Ansible could not
 * check the result.
 */
export async function applySecret(files: EnvironmentFiles, plan: SecretPlan, value: string | undefined, deps: AnsibleDeps = {}): Promise<string | null> {
  const { project, environment, masker } = files;
  const { step, draft } = plan;
  if (value !== undefined) masker.addValue(value);
  requireProgram("ansible-inventory", deps);
  const key = requireKey(project, environment);
  const encrypt = (open: string, header?: string) => encryptText(project, environment, open, { key, masker, header }, deps);
  const wanted = new Map<string, { path: string; after: string | null; mode?: number }>(draft.wanted().map((w) => [w.path, w]));
  if (step.kind === "file") {
    const open = step.does === "encrypt" ? step.open : step.does === "remove" ? removeYaml(step.open, [step.variable], step.path) : setYamlSecret(step.open, step.variable, value!, step.path);
    const empty = step.does === "remove" && !readYamlVariables(open, step.path).length;
    wanted.set(step.path, { path: step.path, after: empty ? null : await encrypt(open, step.header) });
  } else {
    const text = draft.read(step.path);
    const encrypted = step.does === "set" ? await encrypt(value!) : "";
    const after = step.does === "remove" ? removeInline(text, step) : step.index < 0 ? setYamlInline(text, step.variable, encrypted, step.path) : replaceInlineSecrets(text, step.path, (_name, i) => (i === step.index ? encrypted : undefined));
    wanted.set(step.path, { ...wanted.get(step.path), path: step.path, after });
  }
  const filePlan: FilePlan = planFileChanges(project.path, [...wanted.values()], (line) => masker.line(line));
  const changed = filePlan.files.find((f) => (f.before ?? undefined) !== plan.read.get(f.path));
  if (changed) throw error.config(`${changed.path} changed since the plan. Nothing was written: repeat the command.`, { reason: "changed", path: changed.path });
  return applyEdit(files, filePlan, deps, (after) => {
    if (step.kind !== "file") return;
    const kept = readYamlVariables(step.open, step.path).filter((v) => step.does === "encrypt" || v.name !== step.variable);
    const now = new Map((existsSync(projectPath(project.path, step.path)) ? after.fileVariables(step.path) : []).map((v) => [v.name, JSON.stringify(v.value)]));
    const lost = kept.filter((v) => now.get(v.name) !== JSON.stringify(v.value)).map((v) => v.name);
    if (lost.length || (step.does === "set" && now.get(step.variable) !== JSON.stringify(value))) throw error.config(`The result in ${step.path} was not what was asked, and the previous files are back.`, { reason: "invalid-result", path: step.path });
  });
}

/** Takes out the key of an inline value, which may be inside the inventory. */
function removeInline(text: string, step: VaultStep): string {
  const after = removeYaml(text, [step.variable], step.path);
  if (after === text) throw error.usage(`${step.variable} is inside another item of ${step.path}: edit the file.`, { path: step.path, reason: "unsupported" });
  return after;
}
