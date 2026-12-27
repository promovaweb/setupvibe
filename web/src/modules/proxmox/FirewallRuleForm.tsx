/** Form of a rule of the firewall of Proxmox (spec 0102, T030): its own direction, action and match, or a group to use. A new one says where in the list it enters; of an existing one only what changed is sent. */
import { useId } from "react";
import { CircleAlert } from "lucide-react";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallRule } from "../../lib/types.ts";
import { FormDialog, TextField, useAccessForm, type FormState } from "./AccessForm.tsx";
import { LOG_LEVELS, newRule, PROTOCOLS, ruleAddRequest, ruleEditRequest, ruleValues, validateRule, type RuleValues } from "./firewall-form.ts";
import { queryOf, type FirewallScope, type ReadFirewall, type RuleScope } from "./firewall.ts";
import { FirewallOperation } from "./FirewallOperation.tsx";
import { FirewallChanges, RuleFacts } from "./FirewallParts.tsx";
import { RadioCards } from "./RadioCards.tsx";

/** What the form offers; a list that could not be read is missing, and the field takes what is typed. */
interface Offered {
  macros?: Array<{ macro: string; description: string | null }>;
  groups?: string[];
  /** Aliases and IP sets a source or a destination may name. */
  names: string[];
  /** Rules the list has. */
  count?: number;
}
async function readOffered(read: ReadFirewall, connection: string, scope: RuleScope): Promise<Offered> {
  const level = scope.kind === "group" ? {} : queryOf(scope);
  const maybe = <T,>(reading: Promise<T>) => reading.catch(() => undefined);
  const own = scope.kind === "guest";
  const [macros, groups, rules, aliases, ipsets, ownAliases, ownIpsets] = await Promise.all([
    maybe(read(connection, "macros")),
    maybe(read(connection, "groups")),
    scope.kind === "group" ? undefined : maybe(read(connection, "rules", level)),
    maybe(read(connection, "aliases")),
    maybe(read(connection, "ipsets")),
    own ? maybe(read(connection, "aliases", level)) : undefined,
    own ? maybe(read(connection, "ipsets", level)) : undefined,
  ]);
  const names = [...(ownAliases?.aliases ?? []).map(({ name }) => `guest/${name}`), ...(ownIpsets?.ipsets ?? []).map(({ name }) => `+guest/${name}`), ...(aliases?.aliases ?? []).map(({ name }) => (own ? `dc/${name}` : name)), ...(ipsets?.ipsets ?? []).map(({ name }) => (own ? `+dc/${name}` : `+${name}`))];
  return { macros: macros?.macros, groups: groups?.groups.map(({ group }) => group), names, count: scope.kind === "group" ? groups?.groups.find(({ group }) => group === scope.group)?.rules : rules?.rules.length };
}

interface FirewallRuleFormProps {
  connection: string;
  scope: RuleScope;
  /** The rule to change; without it, the form creates one. */
  row?: ProxmoxFirewallRule;
  digest?: string | null;
  initial?: Partial<RuleValues>;
  read: ReadFirewall;
  onManagement?(scope: FirewallScope): void;
  onClose(changed: boolean): void;
}

export function FirewallRuleForm({ connection, scope, row, digest = null, initial, read, onManagement, onClose }: FirewallRuleFormProps) {
  const { t } = useI18n();
  const base = useId();
  const { data, failed, reload } = useResource(() => readOffered(read, connection, scope), [connection]);
  const count = data?.count;
  const state = useAccessForm<RuleValues>({ ...newRule(), ...(row ? ruleValues(row) : {}), ...initial }, (values) => validateRule(values, scope, { macros: data?.macros?.map(({ macro }) => macro), max: count }, !row), onClose);
  const { values, planned } = state;
  const named = row ? t("pve.fw.editRule", { pos: row.pos }) : t("pve.fw.new.rule");
  const title = scope.kind === "group" ? t("pve.fw.ruleInGroup", { title: named, name: scope.group }) : named;
  if (planned) {
    return (
      <FirewallOperation
        title={title}
        request={(row && ruleEditRequest(connection, scope, row, planned, digest)) ?? ruleAddRequest(connection, scope, planned, count)}
        body={(plan) => (row ? <FirewallChanges plan={plan} about="rule" /> : plan.rule ? <RuleFacts rule={plan.rule} more={[[t("pve.fw.position"), String(plan.pos ?? 0)]]} /> : null)}
        done={t(row ? "pve.fw.done.changeRule" : "pve.fw.done.rule")}
        // The form of the rule that is missing would be this same one.
        onManagement={onManagement}
        onEnd={state.end}
      />
    );
  }
  const ready = state.valid && (!row || ruleEditRequest(connection, scope, row, values, digest) !== undefined);
  const own = values.kind === "own";
  const choose = (kind: RuleValues["kind"]) => state.set({ kind });
  return (
    <FormDialog title={title} state={state} editing={row !== undefined} ready={ready} choices={{ data: data ? {} : undefined, failed, reload }} onSubmit={() => state.submit(values)}>
      {!row && scope.kind !== "group" ? <RadioCards pairs label={t("pve.fw.kind")} value={values.kind} options={(["own", "group"] as const).map((value) => ({ value, label: t(`pve.fw.kind.${value}`), help: t(`pve.fw.kindHelp.${value}`) }))} onChange={choose} /> : null}
      {own ? <OwnFields state={state} offered={data} base={base} scope={scope} /> : <GroupField state={state} groups={data?.groups} />}
      {scope.kind === "group" ? null : <TextField state={state} value="iface" label={t("pve.fw.iface")} help={t(scope.kind === "guest" ? "pve.fw.h.ifaceGuest" : "pve.fw.h.iface")} />}
      {own ? (
        <Pick state={state} value="log" label={t("pve.fw.log")} options={[["", t("pve.fw.logNone")], ...LOG_LEVELS.map((level) => [level, level] as const)]} />
      ) : null}
      <TextField state={state} value="comment" label={t("pve.fw.comment")} />
      {row ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Pick state={state} value="place" label={t("pve.fw.place")} help={t("pve.fw.placeHelp")} options={(count === undefined ? (["start", "at"] as const) : (["end", "start", "at"] as const)).map((place) => [place, t(`pve.fw.place.${place}`)] as const)} />
          {values.place === "at" ? <PositionField state={state} max={count} /> : null}
        </div>
      )}
      <SwitchRow label={t("pve.fw.enabledRow")} help={t("pve.fw.enabledHelp")} checked={values.enabled} onCheckedChange={(enabled) => state.set({ enabled })} />
    </FormDialog>
  );
}

function PositionField({ state, max }: { state: FormState<RuleValues>; max?: number }) {
  const { t } = useI18n();
  const wrong = state.message("pos");
  return (
    <Field label={t("pve.fw.position")} error={wrong && t("pve.fw.e.position", { max: max ?? "…" })} className="min-w-0">
      {(tie) => <Input {...tie} name="pos" inputMode="numeric" autoComplete="off" value={state.values.pos} onChange={(event) => state.set({ pos: event.target.value }, "pos")} onBlur={() => state.leaveField("pos")} />}
    </Field>
  );
}

function Pick({ state, value, label, help, options }: { state: FormState<RuleValues>; value: "direction" | "action" | "log" | "group" | "place"; label: string; help?: string; options: ReadonlyArray<readonly [value: string, label: string]> }) {
  return (
    <Field label={label} help={help} error={state.message(value)} className="min-w-0">
      {(tie) => (
        <Select {...tie} name={value} value={state.values[value]} onChange={(event) => state.set({ [value]: event.target.value } as Partial<RuleValues>, value)} onBlur={() => state.leaveField(value)}>
          {options.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

function GroupField({ state, groups }: { state: FormState<RuleValues>; groups?: string[] }) {
  const { t } = useI18n();
  if (!groups) return <TextField state={state} value="group" label={t("pve.fw.group")} />;
  return <Pick state={state} value="group" label={t("pve.fw.group")} help={groups.length ? undefined : t("pve.fw.noGroups")} options={[["", t("pve.fw.choose")], ...[...new Set([...groups, ...(state.values.group ? [state.values.group] : [])])].map((name) => [name, name] as const)]} />;
}

function OwnFields({ state, offered, base, scope }: { state: FormState<RuleValues>; offered?: Offered; base: string; scope: RuleScope }) {
  const { t } = useI18n();
  const { values } = state;
  const open = values.direction === "in" && values.action === "ACCEPT" && !values.source.trim();
  return (
    <>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Pick state={state} value="direction" label={t("pve.fw.direction")} options={[["in", t("pve.fw.dir.in")], ["out", t("pve.fw.dir.out")]]} />
        <Pick state={state} value="action" label={t("pve.fw.action")} options={(["ACCEPT", "DROP", "REJECT"] as const).map((action) => [action, t(`pve.fw.act.${action}`)] as const)} />
      </div>
      <RadioCards pairs label={t("pve.fw.by")} value={values.by} options={(["macro", "proto"] as const).map((value) => ({ value, label: t(`pve.fw.by.${value}`), help: t(`pve.fw.byHelp.${value}`) }))} onChange={(by) => state.set({ by })} />
      {values.by === "macro" ? (
        <TextField state={state} value="macro" label={t("pve.fw.macro")} help={t("pve.fw.h.macro")} list={`${base}-macros`} />
      ) : (
        <>
          <TextField state={state} value="proto" label={t("pve.fw.proto")} help={t("pve.fw.h.proto")} list={`${base}-protocols`} />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <TextField state={state} value="dport" label={t("pve.fw.dport")} help={t("pve.fw.h.dport")} />
            <TextField state={state} value="sport" label={t("pve.fw.sport")} help={t("pve.fw.h.sport")} />
          </div>
        </>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextField state={state} value="source" label={t("pve.fw.source")} help={t("pve.fw.h.source")} list={`${base}-names`} />
        <TextField state={state} value="dest" label={t("pve.fw.dest")} help={t("pve.fw.h.dest")} list={`${base}-names`} />
      </div>
      {open && scope.kind !== "group" ? (
        <p role="note" className="-mt-2 flex items-start gap-2 text-sm text-warn">
          <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t("pve.fw.open")}
        </p>
      ) : null}
      <datalist id={`${base}-macros`}>
        {offered?.macros?.map(({ macro, description }) => (
          <option key={macro} value={macro} label={description ?? undefined} />
        ))}
      </datalist>
      <datalist id={`${base}-protocols`}>
        {PROTOCOLS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id={`${base}-names`}>
        {offered?.names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  );
}
