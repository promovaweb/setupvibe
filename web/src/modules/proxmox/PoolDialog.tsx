/**
 * The forms of a resource pool of Proxmox (spec 0108, T030): create one, change
 * its comment, put machines and storages in it and take machines out of it.
 * Each form becomes its plan when sent, in the same dialog. The button of a
 * form turns on only when something changed. A machine that is in another
 * pool says which one, and the plan waits for the switch that moves it.
 */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxPoolAddPlan, ProxmoxPoolDropPlan } from "../../lib/types.ts";
import type { AccessErrors } from "./access.ts";
import { FormDialog, TextField, useAccessForm } from "./AccessForm.tsx";
import { machine, POOL_NAME, poolAddRequest, poolCreateRequest, poolDropRequest, poolSetRequest } from "./groups.ts";
import { GroupMachines, GroupOperation } from "./GroupParts.tsx";
import { ToggleList } from "./ToggleList.tsx";

interface PoolFormProps {
  connection: string;
  /** The pool to change; without it, a new one. */
  pool?: { poolid: string; comment: string | null };
  /** The names already in use, refused for a new pool. */
  taken?: readonly string[];
  /** True when something may have changed. */
  onClose(changed: boolean): void;
}

interface PoolValues {
  name: string;
  comment: string;
}

/** New pool and Edit the pool. */
export function PoolForm({ connection, pool, taken = [], onClose }: PoolFormProps) {
  const { t } = useI18n();
  const start: PoolValues = { name: pool?.poolid ?? "", comment: pool?.comment ?? "" };
  const state = useAccessForm<PoolValues>(start, (values): AccessErrors => {
    if (pool) return {};
    const name = values.name.trim();
    if (!name) return { name: "pve.gr.poolNameHelp" };
    if (!POOL_NAME.test(name)) return { name: "pve.gr.poolNameBad" };
    if (taken.includes(name)) return { name: "pve.gr.poolTaken" };
    return {};
  }, onClose);
  const { values, planned } = state;
  const title = pool ? t("pve.gr.poolEdit", { name: pool.poolid }) : t("pve.gr.poolNew");
  const changed = pool ? values.comment.trim() !== (pool.comment ?? "") : values.name.trim() !== "";
  if (planned) {
    const name = pool?.poolid ?? planned.name.trim();
    const comment = planned.comment.trim();
    return (
      <GroupOperation<{ changes?: unknown[] }>
        title={title}
        request={pool ? poolSetRequest(connection, name, comment) : poolCreateRequest(connection, name, comment)}
        body={() => <Facts rows={[[t("pve.gr.poolName"), name], [t("pve.gr.comment"), comment || "—"]]} />}
        nothing={(plan) => Array.isArray(plan.changes) && plan.changes.length === 0}
        nothingKey="pve.gr.poolSame"
        done={() => t(pool ? "pve.gr.poolSaved" : "pve.gr.poolCreated", { name })}
        onEnd={state.end}
      />
    );
  }
  return (
    <FormDialog title={title} state={state} editing={!!pool} ready={state.valid && changed} onSubmit={() => state.submit(values)}>
      {pool ? null : <TextField state={state} value="name" label={t("pve.gr.poolName")} help={t("pve.gr.poolNameHelp")} />}
      <TextField state={state} value="comment" label={t("pve.gr.comment")} />
    </FormDialog>
  );
}

interface PoolMembersProps {
  connection: string;
  poolid: string;
  /** Every machine of the connection, with the pool it is in. */
  guests: ReadonlyArray<{ vmid: number; name: string; template?: boolean; pool: string | null }>;
  /** Every storage of the connection and whether it is already in this pool. */
  storages: ReadonlyArray<{ name: string; inPool: boolean }>;
  onClose(changed: boolean): void;
}

interface MemberValues {
  vmids: string[];
  storages: string[];
}

/** Put machines and storages in a pool. */
export function PoolMembersDialog({ connection, poolid, guests, storages, onClose }: PoolMembersProps) {
  const { t } = useI18n();
  const state = useAccessForm<MemberValues>({ vmids: [], storages: [] }, () => ({}), onClose);
  const { values, planned } = state;
  const title = t("pve.gr.add", { name: poolid });
  const toggle = (key: keyof MemberValues) => (value: string, on: boolean) => state.set({ [key]: on ? [...values[key], value] : values[key].filter((entry) => entry !== value) } as Partial<MemberValues>, key);
  if (planned) {
    return (
      <GroupOperation<ProxmoxPoolAddPlan>
        title={title}
        request={poolAddRequest(connection, poolid, planned.vmids.map(Number), planned.storages, false)}
        toggle={{ option: "move", label: "pve.gr.move", help: "pve.gr.moveHelp", needed: (plan) => plan.movingFrom.length > 0 }}
        nothing={(plan) => plan.noop}
        nothingKey="pve.gr.nothingNew"
        body={(plan) => (
          <>
            <GroupMachines
              label={t("pve.gr.adds")}
              rows={[
                ...plan.addVmids.map((vmid) => {
                  const found = guests.find((entry) => entry.vmid === vmid);
                  const from = plan.movingFrom.find((entry) => entry.vmid === vmid);
                  return { key: vmid, title: found ? machine(found) : String(vmid), meta: from ? t("pve.gr.moving", { vmid, name: from.name, from: from.fromPool }) : undefined };
                }),
                ...plan.addStorages.map((name) => ({ key: `storage:${name}`, title: name, meta: t("pve.storage") })),
              ]}
            />
            {plan.alreadyInPool.length ? <p className="text-sm text-ink-2">{t("pve.gr.already", { names: plan.alreadyInPool.join(", ") })}</p> : null}
          </>
        )}
        done={() => t("pve.gr.added", { name: poolid })}
        onEnd={state.end}
      />
    );
  }
  const outside = guests.filter((entry) => entry.pool !== poolid && !entry.template);
  const free = storages.filter((entry) => !entry.inPool);
  return (
    <FormDialog title={title} state={state} editing={false} ready={values.vmids.length + values.storages.length > 0} onSubmit={() => state.submit(values)}>
      <ToggleList
        label={t("pve.gr.addGuests")}
        aside={values.vmids.length ? String(values.vmids.length) : undefined}
        options={outside.map((entry) => ({ value: String(entry.vmid), label: machine(entry), note: entry.pool ? t("pve.gr.inPool", { name: entry.pool }) : t("pve.gr.noPool") }))}
        value={values.vmids}
        onToggle={toggle("vmids")}
      />
      {free.length ? <ToggleList label={t("pve.gr.addStorages")} options={free.map((entry) => ({ value: entry.name, label: entry.name }))} value={values.storages} onToggle={toggle("storages")} /> : null}
    </FormDialog>
  );
}

/** Take the marked machines out of a pool. */
export function PoolDropDialog({ connection, poolid, guests, onClose }: { connection: string; poolid: string; guests: ReadonlyArray<{ vmid: number; name: string }>; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const title = t(guests.length === 1 ? "pve.gr.dropOne" : "pve.gr.dropT", { n: guests.length, name: poolid });
  return (
    <GroupOperation<ProxmoxPoolDropPlan>
      title={title}
      request={poolDropRequest(connection, poolid, guests.map((entry) => entry.vmid))}
      nothing={(plan) => plan.noop || !plan.dropVmids.length}
      nothingKey="pve.gr.tagNothing"
      body={(plan) => (
        <>
          <GroupMachines label={t("pve.gr.drops")} rows={plan.dropVmids.map((vmid) => ({ key: vmid, title: machine(guests.find((entry) => entry.vmid === vmid) ?? { vmid, name: "" }) }))} />
          {plan.notInPool.length ? <p className="text-sm text-ink-2">{t("pve.gr.notIn", { names: plan.notInPool.join(", ") })}</p> : null}
        </>
      )}
      done={() => t("pve.gr.dropped", { name: poolid })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
