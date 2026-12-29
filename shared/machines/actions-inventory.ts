/**
 * Export selected managed machines into an Ansible project inventory using
 * spec 0109 `EnvironmentFiles`, `planEdit` and `applyEdit` (spec 0119,
 * FR-006, DEC-012, NFR-001, NFR-003, NFR-005, AC-017..AC-019).
 *
 * Never writes passwords, sudo secrets, private key content or weak SSH host
 * verification options. `ansible_ssh_private_key_file` is written only when
 * `--with-key-path` is explicitly requested.
 */
import { EnvironmentFiles } from "../ansible/inventory.ts";
import { applyEdit, Draft, planEdit, type EditPlan } from "../ansible/inventory-edit.ts";
import { resolveEnvironment, resolveProject } from "../ansible/projects.ts";
import type { AnsibleDeps } from "../ansible/run.ts";
import { addIniGroup, addIniHost, setIniHostVariable } from "../ansible/source-ini.ts";
import { setYaml, yamlGroupPaths, yamlHostPaths } from "../ansible/source-yaml.ts";
import { error } from "../core/app/errors.ts";
import { nowIso, type MachineActionDeps } from "./actions.ts";
import { recordMachineRun } from "./runs.ts";
import { addMachineOrigin, normalizeAddress, requireMachine, type Machine } from "./store.ts";

export interface InventoryExportOptions {
  project?: string;
  environment?: string;
  group?: string;
  createGroup?: boolean;
  updateExisting?: boolean;
  withKeyPath?: boolean;
}

export interface InventoryExportEntry {
  machine: string;
  address: string;
  user: string;
  port: number;
  keyPath: string | null;
  status: "add" | "update" | "unchanged" | "conflict" | "existing-address";
  linkedHost: string;
  message: string;
}

export interface InventoryExportPlan {
  project: string;
  environment: string;
  group: string;
  groupMissing: boolean;
  createGroup: boolean;
  updateExisting: boolean;
  withKeyPath: boolean;
  entries: InventoryExportEntry[];
  changes: EditPlan["changes"];
  diff: string;
  warnings: string[];
  /** Internal edit plan + files passed to `applyMachinesInventory` (not serialized). */
  _internal?: { files: EnvironmentFiles; editPlan: EditPlan };
}

export interface InventoryExportResult {
  project: string;
  environment: string;
  group: string;
  applied: boolean;
  linked: number;
  warning: string | null;
  entries: InventoryExportEntry[];
}

export interface InventoryDeps extends MachineActionDeps {
  ansibleDeps?: AnsibleDeps;
}

function hostVariables(machine: Machine, withKeyPath: boolean): Record<string, string> {
  const vars: Record<string, string> = {
    ansible_host: machine.address,
    ansible_user: machine.user,
    ansible_port: String(machine.port),
  };
  if (withKeyPath && machine.keyPath) {
    vars.ansible_ssh_private_key_file = machine.keyPath;
  }
  return vars;
}

function findHostByAddressPort(
  files: EnvironmentFiles,
  address: string,
  port: number,
  excludeName: string,
): string | undefined {
  const targetAddr = normalizeAddress(address);
  for (const host of files.hosts) {
    if (host === excludeName) continue;
    const eff = files.effective(host);
    const effAddr = normalizeAddress(String(eff.get("ansible_host")?.value ?? host));
    const effPort = Number(eff.get("ansible_port")?.value ?? 22);
    if (effAddr === targetAddr && effPort === port) return host;
  }
  return undefined;
}

/** Plans adding or updating selected machines in an Ansible project inventory. */
export async function planMachinesInventory(
  names: readonly string[],
  options: InventoryExportOptions,
  deps: InventoryDeps = {},
): Promise<InventoryExportPlan> {
  if (!names.length) {
    throw error.usage("Select at least one machine to export to Ansible inventory.", { argument: "names" });
  }
  const machines = names.map((n) => requireMachine(n, deps));
  const project = resolveProject(options.project, deps.ansibleDeps ?? { db: deps.db });
  const environment = resolveEnvironment(project, options.environment);
  const files = new EnvironmentFiles(project, environment);

  // Refuse dynamic / encrypted / read-only inventories immediately (AC-019).
  const editableSources = files.editable();
  const group = options.group?.trim() || "ungrouped";
  const createGroup = options.createGroup === true;
  const updateExisting = options.updateExisting === true;
  const withKeyPath = options.withKeyPath === true;
  const groupMissing = group !== "all" && group !== "ungrouped" && !files.groups.has(group);

  const entries: InventoryExportEntry[] = [];
  const warnings: string[] = [];

  if (groupMissing && !createGroup) {
    warnings.push(`Group "${group}" does not exist in ${environment.name}; pass --create-group to create it.`);
  }

  for (const m of machines) {
    if (files.hosts.has(m.name)) {
      const eff = files.effective(m.name);
      const effAddr = normalizeAddress(String(eff.get("ansible_host")?.value ?? m.name));
      const effPort = Number(eff.get("ansible_port")?.value ?? 22);
      const effUser = eff.get("ansible_user")?.value !== undefined ? String(eff.get("ansible_user")?.value) : null;
      const same = effAddr === normalizeAddress(m.address) && effPort === m.port && (effUser === null || effUser === m.user);

      if (same) {
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          keyPath: withKeyPath ? m.keyPath : null,
          status: "unchanged",
          linkedHost: m.name,
          message: `${m.name} is already present with the same address and port; link will be saved.`,
        });
      } else if (updateExisting) {
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          keyPath: withKeyPath ? m.keyPath : null,
          status: "update",
          linkedHost: m.name,
          message: `Update existing host ${m.name} to ${m.user}@${m.address}:${m.port}.`,
        });
      } else {
        warnings.push(`Host "${m.name}" already exists in ${environment.name} with a different address (${effAddr}:${effPort}). Pass --update-existing to update it.`);
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          keyPath: withKeyPath ? m.keyPath : null,
          status: "conflict",
          linkedHost: m.name,
          message: `Conflict: "${m.name}" already exists with ${effAddr}:${effPort}; pass --update-existing to change it.`,
        });
      }
      continue;
    }

    const sameAddrHost = findHostByAddressPort(files, m.address, m.port, m.name);
    if (sameAddrHost) {
      warnings.push(`Machine ${m.name} shares ${m.address}:${m.port} with existing host "${sameAddrHost}"; linking instead of duplicating.`);
      entries.push({
        machine: m.name,
        address: m.address,
        user: m.user,
        port: m.port,
        keyPath: withKeyPath ? m.keyPath : null,
        status: "existing-address",
        linkedHost: sameAddrHost,
        message: `Matches existing host "${sameAddrHost}" (${m.address}:${m.port}); link will be saved without duplicating.`,
      });
      continue;
    }

    entries.push({
      machine: m.name,
      address: m.address,
      user: m.user,
      port: m.port,
      keyPath: withKeyPath ? m.keyPath : null,
      status: "add",
      linkedHost: m.name,
      message: `Add ${m.name} (${m.user}@${m.address}:${m.port}) to group ${group}.`,
    });
  }

  const editPlan = planEdit(files, (envFiles) => {
    const draft = new Draft(envFiles.project.path);
    const primarySource = editableSources[0]!;
    const groupSource =
      group === "all" || group === "ungrouped"
        ? primarySource
        : editableSources.find((s) => s.inventory!.groups.get(group)?.hosts.length) ??
          editableSources.find((s) => s.inventory!.groups.has(group)) ??
          primarySource;

    if (groupMissing && createGroup) {
      draft.change(primarySource.path, (text) => {
        if (primarySource.format === "ini") return addIniGroup(text, group, undefined);
        const places = yamlGroupPaths(text, primarySource.path, "all");
        return setYaml(text, [...((places.find((p) => !p.empty) ?? places[0])?.path ?? ["all"]), "children", group], null, primarySource.path);
      });
    }

    for (const entry of entries) {
      const m = machines.find((x) => x.name === entry.machine)!;
      const vars = hostVariables(m, withKeyPath);

      if (entry.status === "add" && (!groupMissing || createGroup)) {
        const targetSource = groupMissing ? primarySource : groupSource;
        draft.change(targetSource.path, (text) => {
          if (targetSource.format === "ini") {
            return addIniHost(text, group === "all" ? "ungrouped" : group, m.name, vars);
          }
          const places = yamlGroupPaths(text, targetSource.path, group === "all" ? "ungrouped" : group);
          const place = places.find((p) => p.hasHosts) ?? places.find((p) => !p.empty) ?? places[0];
          return setYaml(text, [...(place?.path ?? ["all"]), "hosts", m.name], vars, targetSource.path);
        });
      } else if (entry.status === "update") {
        const hostSource = editableSources.find((s) => s.inventory!.hosts.some((h) => h.name === m.name)) ?? primarySource;
        draft.change(hostSource.path, (text) => {
          if (hostSource.format === "ini") {
            let next = text;
            for (const [k, v] of Object.entries(vars)) next = setIniHostVariable(next, m.name, k, v);
            return next;
          }
          const places = yamlHostPaths(text, hostSource.path, m.name);
          const basePath = (places.find((p) => p.variables.length) ?? places[0])?.path;
          if (!basePath) return text;
          let next = text;
          for (const [k, v] of Object.entries(vars)) next = setYaml(next, [...basePath, k], v, hostSource.path);
          return next;
        });
      }
    }

    return { draft, description: `Export ${entries.length} machine(s) to ${project.name}/${environment.name}` };
  });

  const diff = editPlan.changes.map((c) => `--- ${c.path}\n${c.diff}`).join("\n");

  const plan: InventoryExportPlan = {
    project: project.name,
    environment: environment.name,
    group,
    groupMissing,
    createGroup,
    updateExisting,
    withKeyPath,
    entries,
    changes: editPlan.changes,
    diff,
    warnings,
  };
  Object.defineProperty(plan, "_internal", { value: { files, editPlan }, enumerable: false });
  return plan;
}

/** Applies a planned Ansible inventory export via `applyEdit` and saves machine links. */
export async function applyMachinesInventory(
  plan: InventoryExportPlan,
  deps: InventoryDeps = {},
): Promise<InventoryExportResult> {
  if (plan.groupMissing && !plan.createGroup) {
    throw error.usage(
      `Group "${plan.group}" does not exist in ${plan.environment}. Pass --create-group to create it.`,
      { option: "--create-group", group: plan.group },
    );
  }
  const internal = plan._internal;
  if (!internal) {
    throw error.usage("Inventory export plan must be created by planMachinesInventory.");
  }

  const startedAt = nowIso(deps);
  const warning = await applyEdit(internal.files, internal.editPlan, deps.ansibleDeps);

  let linked = 0;
  for (const entry of plan.entries) {
    if (entry.status === "conflict") continue;
    const ref = `${plan.project}/${plan.environment}/${entry.linkedHost}`;
    addMachineOrigin(entry.machine, "ansible", ref, deps);
    linked++;
    recordMachineRun(
      {
        machine: entry.machine,
        action: "ansible-inventory",
        origin: deps.origin ?? "cli",
        startedAt,
        finishedAt: nowIso(deps),
        code: 0,
        state: "ok",
        summary: `Exported to Ansible ${ref} (${entry.status}).`,
        bestEffort: true,
      },
      deps,
    );
  }

  return {
    project: plan.project,
    environment: plan.environment,
    group: plan.group,
    applied: true,
    linked,
    warning,
    entries: plan.entries,
  };
}
