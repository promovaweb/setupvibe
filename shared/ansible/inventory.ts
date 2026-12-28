/**
 * Inventory of an environment (spec 0109, FR-002 and NFR-002).
 *
 * Two readings meet here. `ansible-inventory` says which machines, groups and
 * values are in effect, through the mask of `run.ts`; the files of the project
 * say where each variable comes from, what can be edited and which names are
 * secrets. Without the key Ansible answers nothing, and the files alone still
 * give the machines, the groups and the names of the secrets.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { projectPath, readProjectFile } from "./files.ts";
import { inventoryEntries, readEnvironments, SKIPPED_FOLDERS, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import { environmentKey, failureText, isVaultFailure, isVaultText, looksSecret, MASK, Masker, runAnsible, vaultDecrypt, type AnsibleDeps, type AnsibleResult } from "./run.ts";
import { readIniInventory } from "./source-ini.ts";
import { expandRange, inlineSecrets, isPluginConfig, isYamlMap, readYamlInventory, readYamlVariables, type RawInventory, type RawVariable } from "./source-yaml.ts";

/* ----------------------------------------------------- Secrets of a project */

/** Something encrypted in the project. */
export interface EncryptedItem {
  /** File, relative to the project. */
  path: string;
  /** `file` when the whole file is encrypted, `inline` for a `!vault` value. */
  kind: "file" | "inline";
  /** Variables: every one of the file when it opens, or the one of the value. */
  names: string[];
  opened: boolean;
  /** True when the file is of this environment; false when it is of the whole project, such as one of a role. */
  own: boolean;
}

const MAX_FILES = 5000;
export const MAX_FILE_BYTES = 1024 * 1024;

/** Text files of the project, relative to it. Links are not followed. */
export function projectFiles(root: string, limit = MAX_FILES): string[] {
  const files: string[] = [];
  const visit = (folder: string) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      if (files.length >= limit) return;
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!SKIPPED_FOLDERS.has(entry.name)) visit(path);
      } else if (entry.isFile()) files.push(path);
    }
  };
  visit("");
  return files.sort();
}

function openWith(keys: string[], text: string): string | null {
  for (const key of keys) {
    const opened = vaultDecrypt(text, key);
    if (opened !== null) return opened;
  }
  return null;
}

/** True when the file is of one environment, or of a project that has only this one. */
export function ofOwn(path: string, environment: AnsibleEnvironment, all: AnsibleEnvironment[]): boolean {
  return all.length < 2 || environment.sources.some((s) => path === s || path.startsWith(`${s}/`));
}

/** True when the file belongs to another environment of the project. */
export function ofAnother(path: string, environment: AnsibleEnvironment, all: AnsibleEnvironment[]): boolean {
  const inside = (e: AnsibleEnvironment) => e.sources.some((s) => path === s || path.startsWith(`${s}/`));
  return !inside(environment) && all.some((e) => e.name !== environment.name && inside(e));
}

/**
 * Finds what is encrypted in the project and teaches the mask: the names and,
 * with the keys of the vault, the values. The open text never leaves here.
 */
function learnSecrets(project: AnsibleProject, environment: AnsibleEnvironment, masker: Masker, vaulted: Masker): EncryptedItem[] {
  const learn = (value: unknown, name: string) => {
    masker.addValue(value);
    // Not everything in an encrypted file is a secret: a user or a short word would show up everywhere.
    if (typeof value === "string" && value.length >= 6 && looksSecret(name.replace(/^vault_/, ""))) vaulted.addValue(value);
  };
  const environments = readEnvironments(project.path).environments;
  const keys = environments.map((e) => environmentKey(project.name, e.name)).filter((k): k is string => k !== undefined);
  const items: EncryptedItem[] = [];
  for (const path of projectFiles(project.path)) {
    const file = join(project.path, path);
    let text: string;
    try {
      if (statSync(file).size > MAX_FILE_BYTES) continue;
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    if (!text.includes("$ANSIBLE_VAULT;")) continue;
    const mine = !ofAnother(path, environment, environments);
    if (isVaultText(text)) {
      const opened = openWith(keys, text);
      const variables = opened === null ? [] : safeVariables(opened, path);
      if (variables.length) for (const v of variables) learn(v.value, v.name);
      else if (opened !== null) masker.addValue(opened);
      if (!mine) continue;
      for (const v of variables) masker.addName(v.name);
      items.push({ path, kind: "file", names: variables.map((v) => v.name), opened: opened !== null, own: ofOwn(path, environment, environments) });
      continue;
    }
    let inline: Array<{ name: string; encrypted: string }>;
    try {
      inline = inlineSecrets(text, path);
    } catch {
      continue;
    }
    for (const { name, encrypted } of inline) {
      const opened = openWith(keys, encrypted);
      if (opened !== null) learn(opened, name);
      if (!mine) continue;
      masker.addName(name);
      items.push({ path, kind: "inline", names: [name], opened: opened !== null, own: ofOwn(path, environment, environments) });
    }
  }
  return items;
}

function safeVariables(text: string, path: string): RawVariable[] {
  try {
    return readYamlVariables(text, path);
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------- Files */

/** One inventory file. Only `yaml` and `ini` can be edited. */
export interface SourceFile {
  path: string;
  format: "yaml" | "ini" | "dynamic" | "encrypted" | "invalid";
  inventory: RawInventory | null;
  problem: string | null;
}

/** Where a variable is written. */
export interface VariableOrigin {
  name: string;
  value: unknown;
  file: string;
  line: number;
  encrypted: boolean;
  /** `source` for the inventory file itself, `vars` for a file of group_vars or host_vars. */
  place: "source" | "vars";
}

const VARIABLE_EXTENSIONS = ["", ".yml", ".yaml", ".json"];

/** Files of a name in `group_vars` or `host_vars`, in the order Ansible reads them. */
export function variableFiles(root: string, base: string, kind: "group_vars" | "host_vars", name: string): string[] {
  const at = (path: string) => projectPath(root, path);
  const inFolder = (folder: string): string[] => readdirSync(at(folder)).sort().filter((n) => !n.startsWith(".") && !n.endsWith("~")).flatMap((entry) => {
    const path = `${folder}/${entry}`;
    if (statSync(at(path)).isDirectory()) return inFolder(path);
    return VARIABLE_EXTENSIONS.includes(/\.[^.]*$/.exec(entry)?.[0] ?? "") ? [path] : [];
  });
  for (const extension of VARIABLE_EXTENSIONS) {
    const path = `${base ? `${base}/` : ""}${kind}/${name}${extension}`;
    if (!existsSync(at(path))) continue;
    return statSync(at(path)).isDirectory() ? inFolder(path) : [path];
  }
  return [];
}

/** What the files of an environment say, without running Ansible. */
export class EnvironmentFiles {
  readonly sources: SourceFile[] = [];
  /** Machines each group has directly, with the ranges expanded. */
  readonly groups = new Map<string, { hosts: Set<string>; children: Set<string> }>();
  /** Every machine written in the files. */
  readonly hosts = new Set<string>();
  readonly masker = new Masker();
  /** Knows only the values of what is encrypted, to find an open copy of them. */
  readonly vaulted = new Masker();
  readonly encrypted: EncryptedItem[];
  private readonly keys: string[];
  private readonly loaded = new Map<string, VariableOrigin[]>();

  constructor(readonly project: AnsibleProject, readonly environment: AnsibleEnvironment) {
    this.encrypted = learnSecrets(project, environment, this.masker, this.vaulted);
    const key = environmentKey(project.name, environment.name);
    this.keys = key === undefined ? [] : [key];
    for (const source of environment.sources) this.readSource(source);
    for (const source of this.sources) this.index(source.inventory);
    for (const name of ["all", "ungrouped"]) this.group(name);
    for (const origin of this.everyVariable()) if (!origin.encrypted) this.masker.addOpenValue(origin.value, origin.name);
  }

  private group(name: string) {
    let group = this.groups.get(name);
    if (!group) this.groups.set(name, (group = { hosts: new Set(), children: new Set() }));
    return group;
  }

  private readSource(path: string): void {
    const real = projectPath(this.project.path, path);
    if (!existsSync(real)) return;
    if (statSync(real).isDirectory()) {
      for (const entry of inventoryEntries(real)) this.readSource(path === "." ? entry : `${path}/${entry}`);
      return;
    }
    const raw = readFileSync(real);
    if (raw.subarray(0, 2).toString() === "#!" || raw.subarray(0, 8000).includes(0)) {
      this.sources.push({ path, format: "dynamic", inventory: null, problem: null });
      return;
    }
    let text = readProjectFile(this.project.path, path)!;
    const encrypted = isVaultText(text);
    if (encrypted) {
      const opened = openWith(this.keys, text);
      if (opened === null) {
        this.sources.push({ path, format: "encrypted", inventory: null, problem: null });
        return;
      }
      text = opened;
    }
    try {
      const yaml = /\.(ya?ml|json)$/.test(path) || (!/\.ini$/.test(path) && isYamlMap(text));
      if (/\.toml$/.test(path) || (yaml && isPluginConfig(text, path))) this.sources.push({ path, format: "dynamic", inventory: null, problem: null });
      else this.sources.push({ path, format: encrypted ? "encrypted" : yaml ? "yaml" : "ini", inventory: yaml ? readYamlInventory(text, path) : readIniInventory(text), problem: null });
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      this.sources.push({ path, format: "invalid", inventory: null, problem: e.message });
    }
  }

  private index(inventory: RawInventory | null): void {
    for (const raw of inventory?.groups.values() ?? []) {
      const group = this.group(raw.name);
      for (const child of raw.children) {
        group.children.add(child);
        this.group(child);
      }
      for (const host of raw.hosts.flatMap(expandRange)) {
        group.hosts.add(host);
        this.hosts.add(host);
      }
    }
  }

  /** Sources that can be edited, or USAGE when the inventory is only read. */
  editable(): SourceFile[] {
    const files = this.sources.filter((s) => s.format === "yaml" || s.format === "ini");
    if (files.length) return files;
    const broken = this.sources.find((s) => s.problem);
    if (broken) throw error.config(broken.problem!, { path: broken.path });
    throw error.usage(`The inventory of ${this.environment.name} is read only here: it comes from a script, a plugin or an encrypted file.`, { environment: this.environment.name, reason: "read-only" });
  }

  /** Folders whose `group_vars` and `host_vars` count, from the weakest to the strongest: beside the inventory, then the project. */
  variableBases(): string[] {
    const beside = this.environment.sources.map((s) => (existsSync(join(this.project.path, s)) && statSync(join(this.project.path, s)).isDirectory() ? s : dirname(s))).map((s) => (s === "." ? "" : s));
    return [...new Set([...beside, ""])];
  }

  /** Variables of one file of `group_vars` or `host_vars`. Nothing when it is encrypted and there is no key. */
  fileVariables(path: string): VariableOrigin[] {
    const known = this.loaded.get(path);
    if (known) return known;
    const text = readProjectFile(this.project.path, path) ?? "";
    const encrypted = isVaultText(text);
    const open = encrypted ? openWith(this.keys, text) : text;
    const variables = open === null ? [] : (encrypted ? safeVariables(open, path) : readYamlVariables(open, path))
      .map((v): VariableOrigin => ({ name: v.name, value: v.value, file: path, line: v.line, encrypted: encrypted || v.encrypted !== null, place: "vars" }));
    this.loaded.set(path, variables);
    return variables;
  }

  /** Definitions of a group or a machine, from the weakest to the strongest, as in the precedence of Ansible. */
  definitions(scope: "group" | "host", name: string): VariableOrigin[] {
    const written = this.sources.flatMap((source): VariableOrigin[] => {
      if (!source.inventory) return [];
      const raw = scope === "group" ? (source.inventory.groups.get(name)?.variables ?? []) : source.inventory.hosts.filter((h) => expandRange(h.name).includes(name)).flatMap((h) => h.variables);
      return raw.map((v) => ({ name: v.name, value: v.value, file: source.path, line: v.line, encrypted: source.format === "encrypted" || v.encrypted !== null, place: "source" }));
    });
    const kind = scope === "group" ? "group_vars" : "host_vars";
    return [...written, ...this.variableBases().flatMap((base) => variableFiles(this.project.path, base, kind, name)).flatMap((path) => this.fileVariables(path))];
  }

  /** Every group and machine, `all` first. */
  scopes(): Array<{ kind: "group" | "host"; name: string }> {
    const groups = [...this.groups.keys()].sort((a, b) => Number(b === "all") - Number(a === "all") || (a < b ? -1 : 1));
    return [...groups.map((name) => ({ kind: "group" as const, name })), ...[...this.hosts].sort().map((name) => ({ kind: "host" as const, name }))];
  }

  *everyVariable(): Generator<VariableOrigin> {
    for (const { kind, name } of this.scopes()) yield* this.definitions(kind, name);
  }

  /** Groups of a machine, with the ones above them, without `all` and `ungrouped`. `more` adds what only Ansible knows. */
  groupsOf(host: string, graph: GroupGraph = this.groups): string[] {
    const found = new Set<string>();
    const climb = (name: string) => {
      if (name === "all" || name === "ungrouped" || found.has(name)) return;
      found.add(name);
      for (const [parent, group] of graph) if (group.children.has(name)) climb(parent);
    };
    for (const [name, group] of graph) if (group.hosts.has(host)) climb(name);
    return [...found].sort();
  }

  private depth(name: string, graph: GroupGraph, seen: string[] = []): number {
    if (name === "all" || seen.includes(name)) return 0;
    const parents = [...graph].filter(([, g]) => g.children.has(name)).map(([parent]) => parent);
    return 1 + Math.max(0, ...parents.map((p) => this.depth(p, graph, [...seen, name])));
  }

  /** The definition in effect of each variable of a machine. */
  effective(host: string, graph: GroupGraph = this.groups): Map<string, VariableOrigin> {
    const priority = (name: string) => Number(this.definitions("group", name).findLast((v) => v.name === "ansible_group_priority")?.value ?? 1);
    const groups = this.groupsOf(host, graph).map((name) => ({ name, depth: this.depth(name, graph), priority: priority(name) }))
      .sort((a, b) => a.depth - b.depth || a.priority - b.priority || (a.name < b.name ? -1 : 1)).map((g) => this.definitions("group", g.name));
    const inFiles = (v: VariableOrigin) => v.place === "vars";
    const layers = [this.definitions("group", "all"), groups.flat().filter((v) => !inFiles(v)), groups.flat().filter(inFiles), this.definitions("host", host)];
    return new Map(layers.flat().map((v) => [v.name, v]));
  }

  /** Encrypted items that no key of the vault opens. */
  locked(): EncryptedItem[] {
    return this.encrypted.filter((item) => !item.opened);
  }

  /** The names of the secrets, with the file of each. A name only cited, as `{{ vault_x }}`, has the locked file beside it. */
  secretNames(): InventorySecret[] {
    const found = new Map<string, InventorySecret>();
    for (const item of this.encrypted) for (const name of item.names) found.set(name, { name, file: item.path, kind: item.kind });
    const locked = this.locked().filter((item) => item.kind === "file");
    for (const origin of this.everyVariable()) {
      for (const [name] of JSON.stringify(origin.value ?? "").matchAll(/\bvault_\w+/g)) {
        if (found.has(name)) continue;
        const beside = locked.filter((item) => dirname(item.path) === dirname(origin.file));
        found.set(name, { name, file: beside.length === 1 ? beside[0]!.path : null, kind: "reference" });
      }
    }
    return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
  }
}

type GroupGraph = Map<string, { hosts: Set<string>; children: Set<string> }>;

/* ----------------------------------------------------------------- Reading */

export interface InventorySecret {
  name: string;
  file: string | null;
  kind: "file" | "inline" | "reference";
}

/**
 * State of the key of an environment: `ok` opens it, `missing` and `wrong` do
 * not, `external` is opened by the configuration of the project without the
 * vault of SetupVibe, and `not-needed` has nothing encrypted.
 */
export type KeyState = "ok" | "missing" | "wrong" | "external" | "not-needed";

export interface InventoryGroup {
  name: string;
  /** Machines written directly in the group. */
  hosts: string[];
  children: InventoryGroup[];
}

export interface InventoryVariable {
  name: string;
  /** `(secret)` in the place of a secret. */
  value: unknown;
  secret: boolean;
  /** File it comes from, null when only Ansible knows. */
  file: string | null;
  line: number | null;
}

export interface InventoryHost {
  name: string;
  groups: string[];
  address: unknown;
  user: unknown;
  port: unknown;
  /** True for a machine of a script or plugin, which has no line to edit. */
  readOnly: boolean;
}

export interface InventoryHostDetail extends InventoryHost {
  variables: InventoryVariable[];
}

export interface EnvironmentInventory {
  project: string;
  environment: string;
  key: KeyState;
  /** False when the answer comes only from the files, without Ansible. */
  complete: boolean;
  groups: InventoryGroup[];
  hosts: InventoryHost[];
  secrets: InventorySecret[];
  sources: Array<{ path: string; format: SourceFile["format"] }>;
  warnings: string[];
}

type HostVariables = Record<string, unknown>;
interface ListedGroup { hosts: string[]; children: string[] }
type Listed = { _meta: { hostvars: Record<string, HostVariables> } } & Record<string, ListedGroup>;

/** `-i` of each source, for every Ansible program. */
export function sourceArgs(environment: AnsibleEnvironment): string[] {
  return environment.sources.flatMap((s) => ["-i", s]);
}

/** Runs `ansible-inventory --list` with the mask of the files. */
export async function listInventory(files: EnvironmentFiles, deps: AnsibleDeps): Promise<AnsibleResult> {
  const { project, environment, masker } = files;
  return runAnsible("ansible-inventory", [...sourceArgs(environment), "--list"], { project: project.name, path: project.path, environment: environment.name }, {
    masker,
    shape: "inventory",
    learn: (json) => {
      // ansible.cfg may open what SetupVibe cannot: with something locked, a variable that no file explains is taken for a secret.
      if (!files.locked().some((item) => item.kind === "file")) return;
      for (const [host, vars] of Object.entries((json as Listed)._meta?.hostvars ?? {})) {
        const known = files.effective(host);
        for (const [name, value] of Object.entries(vars)) {
          if (known.has(name)) continue;
          masker.addName(name);
          masker.addValue(value);
        }
      }
    },
  }, deps);
}

/** Every machine of an answer of `ansible-inventory --list`. */
export function listedHosts(json: unknown): Set<string> {
  const { _meta, ...groups } = (json ?? {}) as Listed;
  return new Set([...Object.keys(_meta?.hostvars ?? {}), ...Object.values(groups).flatMap((g) => g.hosts ?? [])]);
}

/** An environment that was read: the answer, and what the connection test and the edits need from it. */
export interface InventoryReading {
  inventory: EnvironmentInventory;
  files: EnvironmentFiles;
  host(name: string): InventoryHostDetail | undefined;
}

export async function readInventory(project: AnsibleProject, environment: AnsibleEnvironment, deps: AnsibleDeps = {}): Promise<InventoryReading> {
  const files = new EnvironmentFiles(project, environment);
  const { masker } = files;
  const result = await listInventory(files, deps);
  const locked = isVaultFailure(result);
  if (result.code !== 0 && !locked) throw error.config(`Ansible could not read the inventory of ${environment.name}: ${failureText(result)}`, { project: project.name, environment: environment.name, reason: "ansible" });
  const listed = locked ? undefined : (result.json as Listed | undefined);
  if (!locked && !listed) throw error.config(`Ansible gave no inventory for ${environment.name}: ${failureText(result)}`, { project: project.name, environment: environment.name, reason: "ansible" });

  const registered = environmentKey(project.name, environment.name) !== undefined;
  const key: KeyState = !files.encrypted.length ? "not-needed" : locked ? (registered ? "wrong" : "missing") : registered ? "ok" : "external";

  // The files know the groups with no machine, and Ansible the ones of a script.
  const graph: GroupGraph = new Map([...files.groups].map(([name, g]) => [name, { hosts: new Set(g.hosts), children: new Set(g.children) }]));
  const { _meta, ...groups } = listed ?? ({ _meta: { hostvars: {} } } as Listed);
  for (const [name, group] of Object.entries(groups)) {
    const node = graph.get(name) ?? { hosts: new Set<string>(), children: new Set<string>() };
    graph.set(name, node);
    for (const host of group.hosts) node.hosts.add(host);
    for (const child of group.children) {
      node.children.add(child);
      if (!graph.has(child)) graph.set(child, { hosts: new Set(), children: new Set() });
    }
  }
  const names = [...new Set([...files.hosts, ...(listed ? listedHosts(listed) : [])])].sort();

  const variablesOf = (host: string): InventoryVariable[] => {
    const known = files.effective(host, graph);
    const row = (name: string, masked: unknown, origin: VariableOrigin | undefined): InventoryVariable => {
      const value = origin?.encrypted ? MASK : masked;
      return { name, value, secret: value === MASK, file: origin?.file ?? null, line: origin?.line ?? null };
    };
    const rows = listed
      ? Object.entries(_meta.hostvars[host] ?? {}).map(([name, value]) => row(name, value, known.get(name)))
      : [...known.values()].map((v) => row(v.name, masker.value(v.value, v.name), v));
    return rows.sort((a, b) => (a.name < b.name ? -1 : 1));
  };
  const hostOf = (name: string): InventoryHostDetail => {
    const variables = variablesOf(name);
    const value = (variable: string) => variables.find((v) => v.name === variable)?.value ?? null;
    return { name, groups: files.groupsOf(name, graph), address: value("ansible_host") ?? name, user: value("ansible_user"), port: value("ansible_port"), readOnly: !files.hosts.has(name), variables };
  };

  const tree = (name: string, above: string[]): InventoryGroup => {
    const group = graph.get(name)!;
    return { name, hosts: [...group.hosts].sort(), children: [...group.children].filter((c) => !above.includes(c) && c !== name).sort().map((c) => tree(c, [...above, name])) };
  };
  const nested = new Set([...graph].filter(([name]) => name !== "all").flatMap(([, g]) => [...g.children]));
  const roots = [...graph.keys()].filter((name) => name !== "all" && name !== "ungrouped" && !nested.has(name)).sort();
  // A machine written only in `all` is in no group, as Ansible says with `ungrouped`.
  const loose = names.filter((name) => !files.groupsOf(name, graph).length);

  return {
    files,
    host: (name) => (names.includes(name) ? hostOf(name) : undefined),
    inventory: {
      project: project.name,
      environment: environment.name,
      key,
      complete: !locked,
      groups: [...roots.map((name) => tree(name, [])), ...(loose.length ? [{ name: "ungrouped", hosts: loose, children: [] }] : [])],
      hosts: names.map((name) => {
        const { variables: _variables, ...host } = hostOf(name);
        return host;
      }),
      secrets: files.secretNames(),
      sources: files.sources.map(({ path, format }) => ({ path, format })),
      warnings: files.sources.filter((s) => s.problem).map((s) => s.problem!),
    },
  };
}
