/**
 * Edits of an inventory (spec 0109, FR-003 and NFR-003): machines, groups and
 * variables. Each function only says what the files should become; `planEdit`
 * turns that into a plan with the difference, and `applyEdit` writes it, asks
 * `ansible-inventory` to read the result and puts the files back when it does
 * not. A secret is never written here: it goes by `ansible secret set`.
 */
import { existsSync, statSync } from "node:fs";
import { error } from "../core/app/errors.ts";
import { applyFileChanges, planFileChanges, projectPath, readProjectFile, type FilePlan } from "./files.ts";
import { EnvironmentFiles, listedHosts, listInventory, variableFiles, type SourceFile, type VariableOrigin } from "./inventory.ts";
import { failureText, isVaultFailure, isVaultText, looksSecret, requireProgram, type AnsibleDeps } from "./run.ts";
import { addIniGroup, addIniHost, isRange, removeIniGroup, removeIniGroupVariable, removeIniHost, removeIniHostVariable, removeIniMember, setIniGroupVariable, setIniHostVariable } from "./source-ini.ts";
import { expandRange, removeYaml, setYaml, yamlGroupPaths, yamlHostPaths } from "./source-yaml.ts";

/** The new text of each file, starting from the disk, so one edit may touch the same file twice. */
export class Draft {
  private readonly texts = new Map<string, string | null>();
  private readonly modes = new Map<string, number>();
  readonly notes: string[] = [];
  constructor(private readonly root: string) {}
  read(path: string): string {
    return (this.texts.has(path) ? this.texts.get(path) : readProjectFile(this.root, path)) ?? "";
  }
  /** Gives a file another path, with the same content and permissions. */
  move(from: string, to: string): void {
    const text = this.read(from);
    this.texts.set(from, null);
    this.texts.set(to, text);
    this.modes.set(to, statSync(projectPath(this.root, from)).mode & 0o777);
  }
  change(path: string, edit: (text: string) => string): void {
    this.texts.set(path, edit(this.read(path)));
  }
  wanted() {
    return [...this.texts].map(([path, after]) => ({ path, after, ...(this.modes.has(path) ? { mode: this.modes.get(path)! } : {}) }));
  }
}

export interface EditPlan extends FilePlan {
  /** What the edit does, in one line. */
  description: string;
  /** What stays behind and the person may want to know. */
  notes: string[];
}

export type InventoryEdit = (files: EnvironmentFiles) => { draft: Draft; description: string };

/** Plan of an edit: the difference of each file, with the secrets masked. Writes nothing. */
export function planEdit(files: EnvironmentFiles, edit: InventoryEdit): EditPlan {
  const { draft, description } = edit(files);
  const plan = planFileChanges(files.project.path, draft.wanted(), (line) => files.masker.line(line));
  return { ...plan, description, notes: draft.notes };
}

/** Writes a plan and checks the result with Ansible, after the `check` of the caller. Returns a warning when Ansible could not open the secrets. */
export async function applyEdit(files: EnvironmentFiles, plan: FilePlan, deps: AnsibleDeps = {}, check?: (after: EnvironmentFiles) => void): Promise<string | null> {
  if (!plan.files.length) return null;
  requireProgram("ansible-inventory", deps);
  let warning: string | null = null;
  await applyFileChanges(plan, async () => {
    const after = new EnvironmentFiles(files.project, files.environment);
    const refuse = (why: string) => error.config(`Ansible did not accept the change, and the previous files are back: ${why}`, { reason: "invalid-result" });
    const broken = after.sources.find((s) => s.problem && !files.sources.some((b) => b.path === s.path && b.problem));
    if (broken) throw refuse(broken.problem!);
    check?.(after);
    const result = await listInventory(after, deps);
    if (isVaultFailure(result) && after.locked().length) {
      warning = `Ansible could not check the result: the key of ${files.environment.name} is missing or does not open its files.`;
      return;
    }
    if (result.code !== 0) throw refuse(failureText(result));
    // Ansible answers 0 even when it cannot parse a file: every machine of the files has to be in the answer.
    const listed = listedHosts(result.json);
    const lost = [...after.hosts].filter((h) => !listed.has(h));
    if (lost.length) throw refuse(`it does not see ${lost.slice(0, 5).join(", ")}. ${failureText(result)}`);
  });
  return warning;
}

/* -------------------------------------------------------------- Validation */

function validateHostName(name: string): void {
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,252}$/.test(name)) throw error.usage(`Invalid machine name "${name}". Use letters, digits, dots, hyphens and underscores, without spaces.`, { field: "name" });
}

function validateGroupName(name: string): void {
  if (!/^[A-Za-z_]\w{0,99}$/.test(name)) throw error.usage(`Invalid group name "${name}". Use letters, digits and underscores, starting with a letter.`, { field: "name" });
}

export interface HostValues {
  address?: string;
  user?: string;
  port?: string;
}

/** Ansible variables of the fields of a machine. The values reach `ssh`, so an option in disguise is refused. */
function connectionVariables(values: HostValues): Record<string, string> {
  const { address, user, port } = values;
  if (address !== undefined && !/^[A-Za-z0-9_][\w.:%-]*$|^::[\w.:%-]*$/.test(address)) throw error.usage(`Invalid address "${address}". Use an IP address or a host name.`, { field: "address" });
  if (user !== undefined && !/^[A-Za-z0-9_][\w.@\\-]*\$?$/.test(user)) throw error.usage(`Invalid user "${user}".`, { field: "user" });
  if (port !== undefined && !(/^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535)) throw error.usage(`Invalid port "${port}". Use a number from 1 to 65535.`, { field: "port" });
  return { ...(address === undefined ? {} : { ansible_host: address }), ...(user === undefined ? {} : { ansible_user: user }), ...(port === undefined ? {} : { ansible_port: port }) };
}

const isTop = (group: string) => group === "all" || group === "ungrouped";
const knownGroups = (files: EnvironmentFiles) => [...files.groups.keys()].filter((g) => !isTop(g)).sort();

function requireGroup(files: EnvironmentFiles, group: string): void {
  if (files.groups.has(group)) return;
  const groups = knownGroups(files);
  throw error.notFound(`No group "${group}" in ${files.environment.name}. ${groups.length ? `It has: ${groups.join(", ")}. ` : ""}Create it with ansible group add ${group}.`, { group, groups });
}

function requireHost(files: EnvironmentFiles, host: string): void {
  if (!files.hosts.has(host)) throw error.notFound(`No machine "${host}" in the files of ${files.environment.name}.`, { host });
}

const isWritten = (source: SourceFile, host: string) => source.inventory!.hosts.some((h) => h.name === host);

/** Refuses to edit a machine that exists only inside a range. */
function refuseRange(files: EnvironmentFiles, host: string): void {
  for (const source of files.editable()) {
    const range = source.inventory!.hosts.find((h) => isRange(h.name) && expandRange(h.name).includes(host));
    if (range) throw error.usage(`${host} comes from the range ${range.name} in ${source.path}: edit the range in the file.`, { host, path: source.path, reason: "range" });
  }
}

/* ---------------------------------------------------------------- Machines */

/** Writes a machine in a group, in the file where the group is. */
function putInGroup(files: EnvironmentFiles, draft: Draft, host: string, group: string, variables: Record<string, string>): void {
  const sources = files.editable();
  const source = isTop(group) ? sources[0]! : sources.find((s) => s.inventory!.groups.get(group)?.hosts.length) ?? sources.find((s) => s.inventory!.groups.has(group));
  if (!source) throw error.usage(`The group ${group} is not in a file that can be edited.`, { group, reason: "read-only" });
  draft.change(source.path, (text) => {
    if (source.format === "ini") return addIniHost(text, isTop(group) ? "ungrouped" : group, host, variables);
    const places = yamlGroupPaths(text, source.path, isTop(group) ? "ungrouped" : group);
    const place = places.find((p) => p.hasHosts) ?? places.find((p) => !p.empty) ?? places[0];
    return setYaml(text, [...(place?.path ?? ["all"]), "hosts", host], Object.keys(variables).length ? variables : null, source.path);
  });
}

export function addHost(host: string, values: HostValues, groups: string[]): InventoryEdit {
  return (files) => {
    validateHostName(host);
    const variables = connectionVariables(values);
    if (files.hosts.has(host)) throw error.usage(`The machine ${host} already exists in ${files.environment.name}. Change it with ansible host set.`, { host, reason: "exists" });
    const draft = new Draft(files.project.path);
    const wanted = [...new Set(groups.length ? groups : ["ungrouped"])];
    files.editable();
    for (const group of wanted) requireGroup(files, group);
    // The variables are written once, where the machine shows up first.
    wanted.forEach((group, i) => putInGroup(files, draft, host, group, i === 0 ? variables : {}));
    return { draft, description: `Add the machine ${host}${groups.length ? ` to ${wanted.join(", ")}` : ""}` };
  };
}

/** Writes a variable of a machine: where it already is, or beside the machine in the inventory file. */
function writeHostVariable(files: EnvironmentFiles, draft: Draft, host: string, name: string, value: string): void {
  const existing = files.definitions("host", host).findLast((v) => v.name === name);
  if (existing) return replaceDefinition(files, draft, "host", host, existing, value);
  refuseRange(files, host);
  const source = files.editable().find((s) => isWritten(s, host));
  if (!source) throw error.usage(`${host} is not in a file that can be edited.`, { host, reason: "read-only" });
  draft.change(source.path, (text) => {
    if (source.format === "ini") return setIniHostVariable(text, host, name, value);
    const places = yamlHostPaths(text, source.path, host);
    return setYaml(text, [...(places.find((p) => p.variables.length) ?? places[0]!).path, name], value, source.path);
  });
}

export interface HostChange extends HostValues {
  addGroups?: string[];
  removeGroups?: string[];
}

export function setHost(host: string, change: HostChange): InventoryEdit {
  return (files) => {
    const variables = connectionVariables(change);
    const add = [...new Set(change.addGroups ?? [])];
    const remove = [...new Set(change.removeGroups ?? [])];
    if (!Object.keys(variables).length && !add.length && !remove.length) throw error.usage("Give what to change: --address, --user, --port, --group or --remove-group.", { field: "address" });
    requireHost(files, host);
    const draft = new Draft(files.project.path);
    for (const [name, value] of Object.entries(variables)) writeHostVariable(files, draft, host, name, value);
    const direct = [...files.groups].filter(([, g]) => g.hosts.has(host)).map(([name]) => name);
    if (add.length || remove.length) refuseRange(files, host);
    for (const group of add) {
      requireGroup(files, group);
      if (!direct.includes(group)) putInGroup(files, draft, host, group, {});
    }
    for (const group of remove) {
      if (!direct.includes(group)) throw error.notFound(`${host} is not written in the group ${group}. It is in: ${direct.join(", ")}.`, { host, group });
      if (!direct.some((g) => !remove.includes(g)) && !add.some((g) => !remove.includes(g))) throw error.usage(`${host} would be in no group. Give another one with --group, or take the machine out with ansible host remove.`, { host, group });
      for (const source of files.editable().filter((s) => s.inventory!.groups.get(group)?.hosts.includes(host))) {
        draft.change(source.path, (text) => {
          const holdsVariables = () => error.usage(`The variables of ${host} are written in the group ${group}: move them in ${source.path} before taking it out.`, { host, group, reason: "variables" });
          if (source.format === "ini") {
            const next = removeIniMember(text, group, host);
            const removed = text.split("\n").filter((l) => !next.split("\n").includes(l));
            if (removed.some((l) => l.replace(/#.*$/, "").includes("="))) throw holdsVariables();
            return next;
          }
          return yamlHostPaths(text, source.path, host).filter((p) => p.group === group).reduce((t, place) => {
            if (place.variables.length) throw holdsVariables();
            return removeYaml(t, place.path, source.path);
          }, text);
        });
      }
    }
    return { draft, description: `Change the machine ${host}` };
  };
}

/** Notes the variable files of a machine or group that stay after it is gone. */
function noteLeftovers(files: EnvironmentFiles, draft: Draft, kind: "group_vars" | "host_vars", name: string): void {
  for (const path of files.variableBases().flatMap((base) => variableFiles(files.project.path, base, kind, name))) draft.notes.push(`${path} stays: delete it if nothing else uses it.`);
}

export function removeHost(host: string): InventoryEdit {
  return (files) => {
    requireHost(files, host);
    refuseRange(files, host);
    const draft = new Draft(files.project.path);
    for (const source of files.editable().filter((s) => isWritten(s, host))) {
      draft.change(source.path, (text) => source.format === "ini" ? removeIniHost(text, host)
        : yamlHostPaths(text, source.path, host).reduce((t, place) => removeYaml(t, place.path, source.path), text));
    }
    noteLeftovers(files, draft, "host_vars", host);
    return { draft, description: `Remove the machine ${host}` };
  };
}

/* ------------------------------------------------------------------ Groups */

export function addGroup(group: string, parent: string | undefined): InventoryEdit {
  return (files) => {
    validateGroupName(group);
    if (files.groups.has(group)) throw error.usage(`The group ${group} already exists in ${files.environment.name}.`, { group, reason: "exists" });
    const sources = files.editable();
    const above = parent ?? "all";
    if (above === "ungrouped") throw error.usage("The group ungrouped takes no other group.", { group: above });
    requireGroup(files, above);
    const draft = new Draft(files.project.path);
    const source = sources.find((s) => s.inventory!.groups.has(above)) ?? sources[0]!;
    draft.change(source.path, (text) => {
      if (source.format === "ini") return addIniGroup(text, group, parent);
      const places = yamlGroupPaths(text, source.path, above);
      return setYaml(text, [...((places.find((p) => !p.empty) ?? places[0])?.path ?? ["all"]), "children", group], null, source.path);
    });
    return { draft, description: `Add the group ${group}${parent ? ` to ${parent}` : ""}` };
  };
}

export function removeGroup(group: string): InventoryEdit {
  return (files) => {
    if (isTop(group)) throw error.usage(`The group ${group} is part of Ansible and cannot be removed.`, { group });
    const node = files.groups.get(group);
    if (!node) throw error.notFound(`No group "${group}" in the files of ${files.environment.name}.`, { group, groups: knownGroups(files) });
    const hosts = [...files.hosts].filter((h) => files.groupsOf(h).includes(group)).sort();
    if (hosts.length) throw error.usage(`The group ${group} has machines: ${hosts.join(", ")}. Take them out first.`, { group, hosts });
    if (node.children.size) throw error.usage(`The group ${group} has other groups: ${[...node.children].join(", ")}. Take them out first.`, { group, children: [...node.children] });
    const draft = new Draft(files.project.path);
    for (const source of files.editable().filter((s) => s.inventory!.groups.has(group))) {
      draft.change(source.path, (text) => source.format === "ini" ? removeIniGroup(text, group)
        : yamlGroupPaths(text, source.path, group).reduce((t, place) => removeYaml(t, place.path, source.path), text));
    }
    noteLeftovers(files, draft, "group_vars", group);
    return { draft, description: `Remove the group ${group}` };
  };
}

/* --------------------------------------------------------------- Variables */

/** Where a variable goes: a machine, a group, or every machine with the group `all`. */
export type VariableScope = { kind: "group" | "host"; name: string };

export const scopeText = (scope: VariableScope) => (scope.kind === "host" ? `the machine ${scope.name}` : scope.name === "all" ? "every machine" : `the group ${scope.name}`);

export function requireScope(files: EnvironmentFiles, scope: VariableScope): void {
  if (scope.kind === "host") requireHost(files, scope.name);
  else requireGroup(files, scope.name);
}

export function validateVariableName(name: string): void {
  if (!/^[A-Za-z_]\w*$/.test(name)) throw error.usage("Invalid variable name. Use letters, digits and underscores, starting with a letter.", { field: "name" });
}

/** Changes a variable in the place where it is written. */
export function replaceDefinition(files: EnvironmentFiles, draft: Draft, kind: "group" | "host", owner: string, origin: VariableOrigin, value: string): void {
  if (origin.encrypted) throw error.usage(`${origin.name} is encrypted in ${origin.file}: change it with ansible secret set ${origin.name}.`, { name: origin.name, path: origin.file, reason: "secret" });
  if (origin.file.endsWith(".json")) throw error.usage(`${origin.name} is in ${origin.file}, a JSON file: edit it in the file.`, { path: origin.file, reason: "unsupported" });
  draft.change(origin.file, (text) => {
    if (origin.place === "vars") return setYaml(text, [origin.name], value, origin.file);
    if (kind === "host") refuseRange(files, owner);
    const source = files.sources.find((s) => s.path === origin.file)!;
    if (source.format === "ini") return kind === "host" ? setIniHostVariable(text, owner, origin.name, value) : setIniGroupVariable(text, owner, origin.name, value);
    const place = kind === "host" ? yamlHostPaths(text, origin.file, owner).findLast((p) => p.variables.includes(origin.name))!.path : [...variablesPath(text, origin.file, owner, origin.name)];
    return setYaml(text, [...place, origin.name], value, origin.file);
  });
}

/** Path of the `vars` of a group that has the variable. */
function variablesPath(text: string, path: string, group: string, name: string): string[] {
  const places = yamlGroupPaths(text, path, group).map((p) => [...p.path, "vars"]);
  return places.findLast((place) => removeYaml(text, [...place, name], path) !== text) ?? places[0]!;
}

/** File of `group_vars` or `host_vars` for a new variable: the open one that exists, or `<name>/vars.yml`. */
function variableTarget(files: EnvironmentFiles, scope: VariableScope): string {
  const kind = scope.kind === "host" ? "host_vars" : "group_vars";
  const base = files.variableBases()[0]!;
  const open = variableFiles(files.project.path, base, kind, scope.name).filter((path) => !path.endsWith(".json") && !isVaultText(readProjectFile(files.project.path, path) ?? ""));
  const preferred = open.find((path) => /\/(vars|main)\.ya?ml$/.test(path)) ?? open[0];
  if (preferred) return preferred;
  const folder = `${base ? `${base}/` : ""}${kind}/${scope.name}`;
  for (const extension of [".yml", ".yaml", ".json"]) {
    // A lone encrypted file would stop being read as soon as a folder with its name exists.
    if (existsSync(projectPath(files.project.path, folder + extension))) throw error.usage(`${folder}${extension} cannot take an open variable. Turn it into the folder ${folder}/ with that file inside.`, { path: folder + extension, reason: "unsupported" });
  }
  return `${folder}/vars.yml`;
}

export function setVariable(name: string, value: string, scope: VariableScope): InventoryEdit {
  return (files) => {
    validateVariableName(name);
    // The value is never repeated in a message: it may be the password itself.
    if (looksSecret(name)) throw error.usage(`The name ${name} looks like a secret, and this command writes open text. Use: ansible secret set ${name}`, { name, reason: "secret" });
    if (value.length >= 8 && files.masker.text(value) !== value) throw error.usage(`The value given for ${name} has a secret of this project. Cite its variable instead, as in {{ name }}.`, { name, reason: "secret" });
    requireScope(files, scope);
    const draft = new Draft(files.project.path);
    const existing = files.definitions(scope.kind, scope.name).findLast((v) => v.name === name);
    if (existing) replaceDefinition(files, draft, scope.kind, scope.name, existing, value);
    else {
      const path = variableTarget(files, scope);
      draft.change(path, (text) => setYaml(text, [name], value, path));
    }
    return { draft, description: `Set ${name} for ${scopeText(scope)}` };
  };
}

export function removeVariable(name: string, scope: VariableScope): InventoryEdit {
  return (files) => {
    validateVariableName(name);
    requireScope(files, scope);
    const found = files.definitions(scope.kind, scope.name).filter((v) => v.name === name);
    if (!found.length) throw error.notFound(`No variable "${name}" for ${scopeText(scope)}.`, { name });
    const secret = found.find((v) => v.encrypted);
    if (secret) throw error.usage(`${name} is encrypted in ${secret.file}: remove it with ansible secret remove ${name}.`, { name, path: secret.file, reason: "secret" });
    const draft = new Draft(files.project.path);
    // Every definition of the scope goes, or a weaker one would take its place.
    for (const origin of found) {
      draft.change(origin.file, (text) => {
        if (origin.place === "vars") return removeYaml(text, [name], origin.file);
        const source = files.sources.find((s) => s.path === origin.file)!;
        if (scope.kind === "host") {
          refuseRange(files, scope.name);
          return source.format === "ini" ? removeIniHostVariable(text, scope.name, name) : yamlHostPaths(text, origin.file, scope.name).reduce((t, p) => removeYaml(t, [...p.path, name], origin.file), text);
        }
        return source.format === "ini" ? removeIniGroupVariable(text, scope.name, name) : yamlGroupPaths(text, origin.file, scope.name).reduce((t, p) => removeYaml(t, [...p.path, "vars", name], origin.file), text);
      });
    }
    return { draft, description: `Remove ${name} from ${scopeText(scope)}` };
  };
}
