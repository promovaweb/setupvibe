/** Pieces the lists, the details and the plans of the firewall of Proxmox share (spec 0102): the words of a rule with their symbols, the facts of one and the controls of its place in the list. */
import { useId, type ReactNode } from "react";
import { ArrowDown, ArrowDownToLine, ArrowRightLeft, ArrowUp, ArrowUpFromLine, ShieldCheck, Users } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallRule } from "../../lib/types.ts";
import { actionText, changeLabel, changeText, directionText, matchText, type FirewallPlan, type PlannedRule } from "./firewall.ts";
import { Section } from "./AccessForm.tsx";

const ARROWS = { in: ArrowDownToLine, out: ArrowUpFromLine, group: Users, forward: ArrowRightLeft } as const;
export function Direction({ value }: { value: string }) {
  const { t } = useI18n();
  const Icon = ARROWS[value as keyof typeof ARROWS] ?? ArrowRightLeft;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon size={14} aria-hidden="true" className="shrink-0 text-muted" />
      {directionText(value, t)}
    </span>
  );
}
const TONES = { ACCEPT: "ok", DROP: "error", REJECT: "warn" } as const;
export function Action({ value }: { value: string | null }) {
  const { t } = useI18n();
  if (value === null) return <span className="text-ink-2">—</span>;
  return <StatusBadge tone={TONES[value as keyof typeof TONES] ?? "off"}>{actionText(value, t)}</StatusBadge>;
}
/** The rule lets SetupVibe reach the management port. */
export function Covers() {
  const { t } = useI18n();
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
      <ShieldCheck size={12} strokeWidth={2.5} aria-hidden="true" />
      {t("pve.fw.covers")}
    </span>
  );
}

/** Every field of a rule; a rule that uses a group has only its own. */
export function RuleFacts({ rule, more = [], columns }: { rule: PlannedRule; more?: ReadonlyArray<readonly [label: string, value: ReactNode]>; columns?: boolean }) {
  const { t } = useI18n();
  const any = t("pve.fw.any");
  const state = <StatusBadge tone={rule.enabled ? "ok" : "off"}>{t(rule.enabled ? "pve.fw.onRule" : "pve.fw.offRule")}</StatusBadge>;
  const own: ReadonlyArray<readonly [string, ReactNode]> =
    rule.group !== null
      ? [[t("pve.fw.group"), rule.group]]
      : [
          [t("pve.fw.direction"), <Direction value={rule.direction} />],
          [t("pve.fw.action"), <Action value={rule.action} />],
          ...(rule.macro ? [[t("pve.fw.macro"), rule.macro] as const] : []),
          ...(rule.macro && !rule.proto ? [] : [[t("pve.fw.proto"), rule.proto ?? any] as const]),
          ...(rule.macro && !rule.dport && !rule.sport ? [] : [[t("pve.fw.dport"), rule.dport] as const, [t("pve.fw.sport"), rule.sport] as const]),
          [t("pve.fw.source"), rule.source ?? any],
          [t("pve.fw.dest"), rule.dest ?? any],
        ];
  return <Facts columns={columns} rows={[...own, [t("pve.fw.iface"), rule.iface], ...(rule.group !== null ? [] : [[t("pve.fw.log"), rule.log] as const]), [t("pve.fw.state"), state], [t("pve.fw.comment"), rule.comment], ...more]} />;
}

/** A rule in one line, for the lists of a group and of a plan. */
export function RuleLine({ rule }: { rule: PlannedRule }) {
  const { t } = useI18n();
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {rule.group === null ? <Direction value={rule.direction} /> : null}
        {rule.action ? <Action value={rule.action} /> : null}
        <span className="font-medium wrap-anywhere">{matchText(rule, t)}</span>
      </span>
      {rule.source || rule.dest || rule.comment ? (
        <span className="flex flex-wrap gap-x-3 text-ink-2">
          {rule.source ? <span className="wrap-anywhere">{t("pve.fw.from", { value: rule.source })}</span> : null}
          {rule.dest ? <span className="wrap-anywhere">{t("pve.fw.to", { value: rule.dest })}</span> : null}
          {rule.comment ? <span className="wrap-anywhere">{rule.comment}</span> : null}
        </span>
      ) : null}
    </span>
  );
}

/** What can be done to a rule right in a list; each one opens its plan. */
export interface RuleActions {
  /** The rules come from a list that was read, and none is changing. */
  count: number;
  onToggle(rule: ProxmoxFirewallRule): void;
  onMove(rule: ProxmoxFirewallRule, to: number): void;
}
export function RuleSwitch({ rule, onToggle }: { rule: ProxmoxFirewallRule } & Pick<RuleActions, "onToggle">) {
  const { t } = useI18n();
  return <Switch size="sm" aria-label={t("pve.fw.ruleOn", { pos: rule.pos })} checked={rule.enabled} onCheckedChange={() => onToggle(rule)} />;
}
export function RuleOrder({ rule, count, onMove }: { rule: ProxmoxFirewallRule } & Omit<RuleActions, "onToggle">) {
  const { t } = useI18n();
  const id = useId();
  const first = rule.pos === 0;
  const last = rule.pos >= count - 1;
  return (
    <span className="inline-flex items-center gap-1">
      <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.up", { pos: rule.pos })} aria-describedby={first ? `${id}-first` : undefined} disabled={first} onClick={() => onMove(rule, rule.pos - 1)}>
        <ArrowUp size={16} aria-hidden="true" />
      </Button>
      <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.down", { pos: rule.pos })} aria-describedby={last ? `${id}-last` : undefined} disabled={last} onClick={() => onMove(rule, rule.pos + 1)}>
        <ArrowDown size={16} aria-hidden="true" />
      </Button>
      {first ? <span id={`${id}-first`} className="sr-only">{t("pve.fw.first")}</span> : null}
      {last ? <span id={`${id}-last`} className="sr-only">{t("pve.fw.last")}</span> : null}
    </span>
  );
}

/** Each field that changes, with the present and the new value. */
export function FirewallChanges({ plan, about }: { plan: FirewallPlan; about: "rule" | "other" }) {
  const { t } = useI18n();
  return (
    <Section title={t("pve.sg.changes")}>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-rule text-ink-2">
            {["pve.sg.field", "pve.sg.current", "pve.sg.next"].map((key) => (
              <th key={key} scope="col" className="py-1.5 pr-3 font-medium last:pr-0">
                {t(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.changes?.map(({ field, current, next }) => (
            <tr key={field} className="border-b border-rule align-top last:border-b-0">
              <th scope="row" className="py-2 pr-3 font-normal text-ink-2">
                {changeLabel(field, about, t)}
              </th>
              <td className="py-2 pr-3">{changeText(field, current, about, t)}</td>
              <td className="py-2 font-medium">{changeText(field, next, about, t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

/** The list as it will be, with the place each rule had. */
export function NewOrder({ plan }: { plan: FirewallPlan }) {
  const { t } = useI18n();
  const id = useId();
  const { rules = [], order } = plan;
  if (!order) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 id={id} className="text-sm font-medium">{t("pve.fw.newOrder")}</h3>
      <ol aria-labelledby={id} className="flex flex-col rounded-md border border-rule text-sm">
        {order.next.map((from, index) => (
          <li key={from} aria-current={from === plan.pos ? "true" : undefined} className={`flex items-start gap-3 border-b border-rule px-3 py-2 last:border-b-0 ${from === plan.pos ? "bg-accent-soft" : ""}`}>
            <span className="num w-6 shrink-0 text-right font-medium">{index}</span>
            {rules[from] ? <RuleLine rule={rules[from]!} /> : null}
            {from === index ? null : <span className="ml-auto shrink-0 text-ink-2">{t("pve.fw.was", { pos: from })}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
