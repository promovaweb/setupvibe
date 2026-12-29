/**
 * The actions on every machine of a node of Proxmox (spec 0108, T031): start
 * all, shut down all and migrate all, from the page of the node. The plan lists
 * each machine and what happens to it; a migration first asks the target node
 * and says which machines cannot go, such as one with a local disk. Shut down
 * all and Migrate all wait for the name of the node typed again.
 */
import { useId } from "react";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxNodeGuestsAction, ProxmoxNodeGuestsPlan } from "../../lib/types.ts";
import type { AccessErrors } from "./access.ts";
import { FormDialog, useAccessForm } from "./AccessForm.tsx";
import { machine, nodeGuestsRequest, PARALLEL_MAX, type NodeChoices } from "./groups.ts";
import { GroupMachines, GroupOperation } from "./GroupParts.tsx";
import { guestStateKey } from "./model.ts";
import type { Translate } from "./network.ts";

interface NodeGuestsDialogProps {
  connection: string;
  node: string;
  action: ProxmoxNodeGuestsAction;
  /** The other nodes of the cluster, offered as the target of a migration. */
  targets?: readonly string[];
  onClose(changed: boolean): void;
}

const reasonText = (reason: string | null, t: Translate) => (!reason ? "" : /^local disk/i.test(reason) ? `${t("pve.gr.node.localDisk")} (${reason.replace(/^local disk:\s*/i, "")})` : reason);

/** Each machine of the node and what the plan does with it. */
export function NodeGuestsPlanBody({ plan }: { plan: ProxmoxNodeGuestsPlan }) {
  const { t } = useI18n();
  return (
    <>
      <p>{t(`pve.gr.node.what.${plan.action}`, { target: plan.target ?? "" })}</p>
      {plan.guests.length ? (
        <GroupMachines
          label={t("pve.gr.node.machines", { name: plan.node })}
          rows={plan.guests.map((guest) => ({
            key: guest.vmid,
            title: machine(guest),
            meta: [t(guestStateKey(guest.status)), plan.action === "migrate" && guest.canMigrate ? t(`pve.gr.node.mode.${guest.mode}`) : null].filter(Boolean).join(" · "),
            end: plan.action === "migrate" && !guest.canMigrate ? <span className="text-sm text-warn">{t("pve.gr.node.cannot", { reason: reasonText(guest.reason, t) })}</span> : undefined,
          }))}
        />
      ) : (
        <p className="rounded-md border border-rule bg-well px-3 py-2 text-sm">{t("pve.gr.node.none")}</p>
      )}
    </>
  );
}

export function NodeGuestsDialog({ connection, node, action, targets = [], onClose }: NodeGuestsDialogProps) {
  const { t } = useI18n();
  const listId = useId();
  const title = t(`pve.gr.node.t.${action}`, { name: node });
  const state = useAccessForm<NodeChoices>({ target: "", workers: "", localDisks: false }, (values): AccessErrors => (action === "migrate" && !values.target.trim() ? { target: "pve.gr.node.target" } : {}), onClose);
  const { values, planned } = state;
  if (action !== "migrate" || planned) {
    const choices = planned ? { ...planned, target: planned.target.trim() } : values;
    return (
      <GroupOperation<ProxmoxNodeGuestsPlan>
        title={title}
        request={nodeGuestsRequest(connection, node, action, choices)}
        destructive={action !== "start"}
        action={t(`pve.gr.node.${action}`)}
        typed={action === "start" ? undefined : { label: t("pve.gr.typeName", { name: node }), expected: node }}
        nothing={(plan) => plan.guests.length === 0}
        nothingKey="pve.gr.node.none"
        body={(plan) => <NodeGuestsPlanBody plan={plan} />}
        done={() => t("pve.gr.node.done", { name: node })}
        onEnd={action === "migrate" ? state.end : (end) => onClose(end !== "cancelled")}
      />
    );
  }
  return (
    <FormDialog title={title} state={state} editing={false} ready={state.valid} onSubmit={() => state.submit(values)}>
      <Field label={t("pve.gr.node.target")} error={state.message("target")} className="min-w-0">
        {(tie) => <Input {...tie} name="target" list={targets.length ? listId : undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} value={values.target} onChange={(event) => state.set({ target: event.target.value }, "target")} onBlur={() => state.leaveField("target")} />}
      </Field>
      {targets.length ? (
        <datalist id={listId}>
          {targets.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      ) : null}
      <Field label={t("pve.gr.node.workers")} reserve={false} className="min-w-0">
        {(tie) => (
          <Select {...tie} value={values.workers} onChange={(event) => state.set({ workers: event.target.value }, "workers")}>
            <option value="">{t("pve.clu.useDefault", { value: "1" })}</option>
            {Array.from({ length: PARALLEL_MAX }, (_, index) => index + 1).map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <SwitchRow label={t("pve.gr.node.localDisks")} help={t("pve.gr.node.localDisksHelp")} checked={values.localDisks} onCheckedChange={(localDisks) => state.set({ localDisks }, "localDisks")} />
    </FormDialog>
  );
}
