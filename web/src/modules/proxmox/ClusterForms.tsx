/** The forms of the high availability of Proxmox (spec 0103, T030): a machine in it, where one goes to and a group of nodes. */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxClusterNode, ProxmoxHaGroup, ProxmoxHaResource } from "../../lib/types.ts";
import { FormDialog, TextField, useAccessForm, type Choices } from "./AccessForm.tsx";
import { groupCreateOptions, groupSetOptions, groupValues, HA_STATES, resourceAddOptions, resourceSetOptions, resourceValues, targetsOf, validateGroup, validateResource, type GroupValues, type ResourceValues } from "./cluster-form.ts";
import { groupRequest, machineName, moveRequest, resourceRequest, resourceText, type ClusterPlaces, type ClusterPlan, type HaMove, type ReadCluster } from "./cluster.ts";
import { GroupNodes, ResourceState } from "./ClusterList.tsx";
import { ClusterChanges, ClusterOperation } from "./ClusterOperation.tsx";
import { ToggleList } from "./ToggleList.tsx";

export interface ClusterFormProps {
  connection: string;
  read: ReadCluster;
  onClose(changed: boolean): void;
}

/** Nodes and groups a form offers; without the groups, which may not be read, it opens the same. */
function usePlaces(read: ReadCluster, connection: string, wants: { nodes?: boolean; groups?: boolean }) {
  const { data, failed, reload } = useResource(async () => {
    const [status, groups] = await Promise.all([wants.nodes ? read(connection, "cluster/status") : undefined, wants.groups ? read(connection, "ha/groups").catch(() => undefined) : undefined]);
    return { nodes: status?.cluster.nodes ?? ([] as ProxmoxClusterNode[]), groups: groups?.groups ?? ([] as ProxmoxHaGroup[]) };
  }, [connection]);
  const choices: Choices = { data: data && {}, failed, reload };
  return { nodes: data?.nodes ?? [], groups: data?.groups ?? [], choices };
}

type Placed = Pick<ProxmoxHaResource, "vmid" | "name" | "state" | "group" | "maxRestart" | "maxRelocate" | "comment">;
export function ResourceFacts({ resource }: { resource: Placed }) {
  const { t } = useI18n();
  return (
    <Facts
      rows={[
        [t("pve.clu.machine"), machineName(resource)],
        [t("pve.clu.requested"), <ResourceState state={resource.state} />],
        [t("pve.clu.group"), resource.group],
        [t("pve.clu.maxRestart"), resource.maxRestart],
        [t("pve.clu.maxRelocate"), resource.maxRelocate],
        [t("pve.clu.comment"), resource.comment],
      ]}
    />
  );
}
export function GroupFacts({ group }: { group: Pick<ProxmoxHaGroup, "group" | "nodes" | "restricted" | "nofailback" | "comment"> }) {
  const { t } = useI18n();
  const yes = (on: boolean) => t(on ? "pve.clu.yes" : "pve.clu.no");
  return <Facts rows={[[t("pve.clu.name"), group.group], [t("pve.clu.nodes"), <GroupNodes nodes={group.nodes} />], [t("pve.clu.restricted"), yes(group.restricted)], [t("pve.clu.nofailback"), yes(group.nofailback)], [t("pve.clu.comment"), group.comment]]} />;
}

interface ResourceFormProps extends ClusterFormProps {
  places: ClusterPlaces;
  /** The one to change; without it, the form adds one. */
  row?: ProxmoxHaResource;
  /** Machines that are already in it. */
  taken?: readonly number[];
}

export function ClusterResourceForm({ connection, read, places, row, taken = [], onClose }: ResourceFormProps) {
  const { t } = useI18n();
  const state = useAccessForm<ResourceValues>(resourceValues(row), validateResource, onClose);
  const { groups, choices } = usePlaces(read, connection, { groups: true });
  const { values, planned } = state;
  const title = row ? t("pve.clu.t.edit", { name: machineName(row) }) : t("pve.clu.new.ha");
  const guests = places.guests.filter((guest) => !guest.template && !taken.includes(guest.vmid)).sort((a, b) => a.vmid - b.vmid);
  if (planned) {
    const vmid = Number(planned.vmid);
    const name = row ? machineName(row) : machineName(guests.find((guest) => guest.vmid === vmid) ?? { vmid, name: "" });
    return (
      <ClusterOperation
        title={title}
        request={resourceRequest(connection, row ? "set" : "add", vmid, (row ? resourceSetOptions(row, planned) : resourceAddOptions(planned)) ?? {})}
        body={(plan) => (row ? <ClusterChanges plan={plan} /> : <ResourceFacts resource={{ vmid, name, ...plan } as Placed} />)}
        done={t(row ? "pve.clu.done.set" : "pve.clu.done.add", { name })}
        onEnd={state.end}
      />
    );
  }
  const names = groups.map((group) => group.group);
  if (row?.group && !names.includes(row.group)) names.push(row.group);
  if (!row && !guests.length) {
    return (
      <FormDialog title={title} state={state} editing={false} ready={false} onSubmit={() => undefined}>
        <p>{t("pve.clu.noMachines")}</p>
      </FormDialog>
    );
  }
  return (
    <FormDialog title={title} state={state} editing={row !== undefined} ready={state.valid && (!row || resourceSetOptions(row, values) !== undefined)} choices={choices} onSubmit={() => state.submit(values)}>
      {row ? null : (
        <Field label={t("pve.clu.machine")} error={state.message("vmid")} className="min-w-0">
          {(tie) => (
            <Select {...tie} name="vmid" value={values.vmid} onChange={(event) => state.set({ vmid: event.target.value }, "vmid")} onBlur={() => state.leaveField("vmid")}>
              <option value="">{t("pve.clu.pickMachine")}</option>
              {guests.map((guest) => (
                <option key={guest.vmid} value={guest.vmid}>
                  {machineName(guest)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Field label={t("pve.clu.requested")} help={(HA_STATES as readonly string[]).includes(values.state) ? t(`pve.clu.sh.${values.state}`) : undefined} className="min-w-0">
          {(tie) => (
            <Select {...tie} name="state" value={values.state} onChange={(event) => state.set({ state: event.target.value }, "state")}>
              {[...new Set([...HA_STATES, ...(row ? [row.state] : [])])].map((option) => (
                <option key={option} value={option}>
                  {resourceText(option, t)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("pve.clu.group")} help={t("pve.clu.groupHelp")} className="min-w-0">
          {(tie) => (
            <Select {...tie} name="group" value={values.group} onChange={(event) => state.set({ group: event.target.value }, "group")}>
              <option value="">{t("pve.clu.noGroup")}</option>
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <TextField state={state} value="maxRestart" label={t("pve.clu.maxRestart")} help={t("pve.clu.restartHelp")} />
        <TextField state={state} value="maxRelocate" label={t("pve.clu.maxRelocate")} help={t("pve.clu.relocateHelp")} />
      </div>
      <TextField state={state} value="comment" label={t("pve.clu.comment")} />
    </FormDialog>
  );
}

export function ClusterMoveForm({ connection, read, move, row, onClose }: ClusterFormProps & { move: HaMove; row: ProxmoxHaResource }) {
  const { t } = useI18n();
  const state = useAccessForm<{ target: string }>({ target: "" }, () => ({}), onClose);
  const { nodes, groups, choices } = usePlaces(read, connection, { nodes: true, groups: row.group !== null });
  const { values, planned } = state;
  const name = machineName(row);
  const title = t(`pve.clu.t.${move}`, { name });
  if (planned) {
    return (
      <ClusterOperation
        title={title}
        request={moveRequest(connection, move, row.vmid, planned.target)}
        body={(plan: ClusterPlan) => <Facts rows={[[t("pve.clu.machine"), name], [t("pve.clu.from"), plan.from], [t("pve.clu.to"), plan.target]]} />}
        done={t("pve.clu.done.move", { name, node: planned.target })}
        onEnd={state.end}
      />
    );
  }
  const targets = targetsOf(row, nodes, groups.find((group) => group.group === row.group));
  const target = values.target || targets[0] || "";
  return (
    <FormDialog title={title} state={state} editing={false} ready={target !== ""} choices={choices} onSubmit={() => state.submit({ target })}>
      {targets.length ? (
        <Field label={t("pve.clu.target")} help={t(move === "migrate" ? "pve.clu.migrateHelp" : "pve.clu.relocateTargetHelp")} className="min-w-0">
          {(tie) => (
            <Select {...tie} name="target" value={target} onChange={(event) => state.set({ target: event.target.value })}>
              {targets.map((node) => (
                <option key={node} value={node}>
                  {node}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <p>{t("pve.clu.noTarget")}</p>
      )}
    </FormDialog>
  );
}

export function ClusterGroupForm({ connection, read, row, onClose }: ClusterFormProps & { row?: ProxmoxHaGroup }) {
  const { t } = useI18n();
  const state = useAccessForm<GroupValues>(groupValues(row), (values) => validateGroup(values, row !== undefined), onClose);
  const { nodes, choices } = usePlaces(read, connection, { nodes: true });
  const { values, planned } = state;
  const title = row ? t("pve.clu.t.editGroup", { name: row.group }) : t("pve.clu.new.groups");
  if (planned) {
    const name = planned.name.trim();
    return (
      <ClusterOperation
        title={title}
        request={groupRequest(connection, row ? "set" : "create", name, (row ? groupSetOptions(row, planned) : groupCreateOptions(planned)) ?? {})}
        body={(plan) => (row ? <ClusterChanges plan={plan} /> : <GroupFacts group={{ group: name, nodes: plan.nodes ?? [], restricted: plan.restricted ?? false, nofailback: plan.nofailback ?? false, comment: plan.comment ?? null }} />)}
        done={t(row ? "pve.clu.done.groupSet" : "pve.clu.done.groupCreate", { name })}
        onEnd={state.end}
      />
    );
  }
  // A node of the group that left the cluster is still offered, to be taken out.
  const names = [...new Set([...nodes.map((node) => node.name), ...(row?.nodes.map((member) => member.node) ?? [])])];
  const chosen = names.filter((name) => values.nodes[name] !== undefined);
  const toggle = (name: string, on: boolean) => {
    const { [name]: present, ...rest } = values.nodes;
    state.set({ nodes: on ? { ...rest, [name]: present ?? "" } : rest }, "nodes");
    state.leaveField("nodes");
  };
  return (
    <FormDialog title={title} state={state} editing={row !== undefined} ready={state.valid && (!row || groupSetOptions(row, values) !== undefined)} choices={choices} onSubmit={() => state.submit(values)}>
      {row ? null : <TextField state={state} value="name" label={t("pve.clu.name")} />}
      <ToggleList label={t("pve.clu.nodes")} help={t("pve.clu.nodesHelp")} error={state.message("nodes")} options={names.map((name) => ({ value: name, label: name, note: nodes.find((node) => node.name === name)?.online === false ? t("pve.clu.offline") : undefined }))} value={chosen} onToggle={toggle} />
      {chosen.length ? (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {chosen.map((name) => (
            <Field key={name} label={t("pve.clu.priorityOf", { name })} help={t("pve.clu.priorityHelp")} error={state.message(`priority-${name}`)} className="min-w-0">
              {(tie) => <Input {...tie} name={`priority-${name}`} inputMode="numeric" autoComplete="off" value={values.nodes[name]} onChange={(event) => state.set({ nodes: { ...values.nodes, [name]: event.target.value } }, `priority-${name}`)} onBlur={() => state.leaveField(`priority-${name}`)} />}
            </Field>
          ))}
        </div>
      ) : null}
      <div className="flex flex-col gap-4">
        <SwitchRow label={t("pve.clu.restrictedOn")} help={t("pve.clu.restrictedHelp")} checked={values.restricted} onCheckedChange={(restricted) => state.set({ restricted })} />
        <SwitchRow label={t("pve.clu.nofailbackOn")} help={t("pve.clu.nofailbackHelp")} checked={values.nofailback} onCheckedChange={(nofailback) => state.set({ nofailback })} />
      </div>
      <TextField state={state} value="comment" label={t("pve.clu.comment")} />
    </FormDialog>
  );
}
