/** The smaller forms of the firewall of Proxmox (spec 0102, T030): a group, an alias, an IP set and an entry of one, the place of a rule and the options of a level. */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallRule, ProxmoxFirewallSummary } from "../../lib/types.ts";
import { FormDialog, TextField, useAccessForm } from "./AccessForm.tsx";
import { NAME_MAX, objectCreateRequest, objectEditRequest, optionsRequest, optionValues, validateObject, type ObjectKind, type ObjectValues, type OptionValues } from "./firewall-form.ts";
import { FILTERS, itemId, moveRequest, type FirewallItem, type FirewallPlan, type FirewallScope, type RuleScope } from "./firewall.ts";
import { FirewallOperation } from "./FirewallOperation.tsx";
import { FirewallChanges, NewOrder, RuleLine } from "./FirewallParts.tsx";

interface FormProps {
  connection: string;
  onManagement?(scope: FirewallScope): void;
  onClose(changed: boolean): void;
}

/** What a new group, alias, IP set or entry will have. */
export function ObjectFacts({ kind, plan }: { kind: ObjectKind; plan: FirewallPlan }) {
  const { t } = useI18n();
  const { entry } = plan;
  if (entry) return <Facts rows={[[t("pve.fw.address"), <span className="num">{entry.cidr}</span>], ...(entry.nomatch ? [[t("pve.fw.state"), <StatusBadge tone="warn">{t("pve.fw.nomatch")}</StatusBadge>] as const] : []), [t("pve.fw.comment"), entry.comment]]} />;
  return <Facts rows={[[t("pve.fw.name"), plan.name], ...(kind === "alias" ? [[t("pve.fw.address"), <span className="num">{plan.cidr}</span>] as const] : []), [t("pve.fw.comment"), plan.comment]]} />;
}

interface FirewallObjectFormProps extends FormProps {
  scope: FirewallScope;
  kind: ObjectKind;
  /** What to change; without it, the form creates one. */
  item?: Extract<FirewallItem, { kind: "group" | "alias" }>;
  /** IP set that gets the entry. */
  set?: string;
}

export function FirewallObjectForm({ connection, scope, kind, item, set = "", onManagement, onClose }: FirewallObjectFormProps) {
  const { t } = useI18n();
  const start: ObjectValues = { name: item ? itemId(item) : "", cidr: item?.kind === "alias" ? item.row.cidr : "", comment: item?.row.comment ?? "", nomatch: false };
  const state = useAccessForm<ObjectValues>(start, (values) => validateObject(kind, values), onClose);
  const { values, planned } = state;
  const title = item ? t("pve.fw.edit", { name: itemId(item) }) : kind === "entry" ? t("pve.fw.new.entryIn", { name: set }) : t(`pve.fw.new.${kind}`);
  if (planned) {
    const name = planned.name.trim();
    return (
      <FirewallOperation
        title={title}
        request={(item && objectEditRequest(connection, scope, item, planned)) ?? objectCreateRequest(connection, scope, kind, planned, set)}
        body={(plan) => (item ? <FirewallChanges plan={plan} about="other" /> : <ObjectFacts kind={kind} plan={plan} />)}
        done={kind === "entry" ? t("pve.fw.done.entry", { cidr: planned.cidr.trim(), name: set }) : t(item ? "pve.fw.done.change" : "pve.fw.done.create", { name })}
        onManagement={onManagement}
        onEnd={state.end}
      />
    );
  }
  const wrongName = state.message("name");
  return (
    <FormDialog title={title} state={state} editing={item !== undefined} ready={state.valid && (!item || objectEditRequest(connection, scope, item, values) !== undefined)} onSubmit={() => state.submit(values)}>
      {/* Proxmox renames a group everywhere it is used; an alias keeps its name. */}
      {kind === "entry" || item?.kind === "alias" ? null : <TextField state={wrongName ? { ...state, message: (field) => (field === "name" ? t("pve.fw.e.name", { max: NAME_MAX[kind] }) : state.message(field)) } : state} value="name" label={t("pve.fw.name")} help={t("pve.fw.h.name")} />}
      {kind === "alias" || kind === "entry" ? <TextField state={state} value="cidr" label={t("pve.fw.address")} help={t(kind === "alias" ? "pve.fw.h.cidr" : "pve.fw.h.entry")} /> : null}
      <TextField state={state} value="comment" label={t("pve.fw.comment")} help={kind === "ipset" ? t("pve.fw.h.setComment") : undefined} />
      {kind === "entry" ? <SwitchRow label={t("pve.fw.except")} help={t("pve.fw.exceptHelp")} checked={values.nomatch} onCheckedChange={(nomatch) => state.set({ nomatch })} /> : null}
    </FormDialog>
  );
}

interface FirewallMoveFormProps extends FormProps {
  title: string;
  scope: RuleScope;
  row: ProxmoxFirewallRule;
  digest: string | null;
  count: number;
}

export function FirewallMoveForm({ connection, title, scope, row, digest, count, onManagement, onClose }: FirewallMoveFormProps) {
  const { t } = useI18n();
  const state = useAccessForm<{ to: number }>({ to: row.pos }, () => ({}), onClose);
  const { values, planned } = state;
  if (planned) return <FirewallOperation title={title} request={moveRequest(connection, scope, row.pos, planned.to, digest)} body={(plan) => <NewOrder plan={plan} />} done={t("pve.fw.done.moveRule")} onManagement={onManagement} onEnd={state.end} />;
  return (
    <FormDialog title={title} state={state} editing={false} ready={values.to !== row.pos} onSubmit={() => state.submit(values)}>
      <div className="text-sm">
        <RuleLine rule={row} />
      </div>
      <Field label={t("pve.fw.positionNew")} help={t("pve.fw.placeHelp")} className="min-w-0">
        {(tie) => (
          <Select {...tie} name="to" value={values.to} onChange={(event) => state.set({ to: Number(event.target.value) })}>
            {Array.from({ length: count }, (_, pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormDialog>
  );
}

interface FirewallOptionsFormProps extends FormProps {
  scope: FirewallScope;
  now: ProxmoxFirewallSummary;
}

export function FirewallOptionsForm({ connection, scope, now, onManagement, onClose }: FirewallOptionsFormProps) {
  const { t } = useI18n();
  const state = useAccessForm<OptionValues>(optionValues(now), () => ({}), onClose);
  const { values, planned } = state;
  const sent = optionsRequest(connection, scope, now, planned ?? values);
  const title = t("pve.fw.editOptions");
  if (planned && sent) return <FirewallOperation title={title} request={sent} body={(plan) => <FirewallChanges plan={plan} about="other" />} done={t("pve.fw.done.options")} onManagement={onManagement} onEnd={state.end} />;
  const policy = (key: "policyIn" | "policyOut") => (
    <Field label={t(`pve.fw.${key}`)} help={t("pve.fw.policyHelp")} className="min-w-0">
      {(tie) => (
        <Select {...tie} name={key} value={values[key]} onChange={(event) => state.set({ [key]: event.target.value } as Partial<OptionValues>)}>
          {(["ACCEPT", "DROP", "REJECT"] as const).map((action) => (
            <option key={action} value={action}>
              {t(`pve.fw.act.${action}`)}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  return (
    <FormDialog title={title} state={state} editing ready={sent !== undefined} onSubmit={() => state.submit(values)}>
      <SwitchRow label={t("pve.fw.onLabel")} help={t(`pve.fw.onHelp.${scope.kind}`)} checked={values.enabled} onCheckedChange={(enabled) => state.set({ enabled })} />
      {now.policyIn === null ? <p className="text-sm text-ink-2">{t("pve.fw.nodePolicy")}</p> : <div className="grid gap-x-4 sm:grid-cols-2">{policy("policyIn")}{policy("policyOut")}</div>}
      {now.filters ? (
        <div className="flex flex-col gap-4">
          {FILTERS.map((filter) => (
            <SwitchRow key={filter} label={t(`pve.fw.o.${filter}`)} help={t(`pve.fw.oh.${filter}`)} checked={values[filter]} onCheckedChange={(on) => state.set({ [filter]: on } as Partial<OptionValues>)} />
          ))}
        </div>
      ) : null}
    </FormDialog>
  );
}
