/**
 * One line of the firewall of Proxmox beside its list (spec 0102, T029), with
 * the actions it takes. A group and an IP set are read apart, for what the list
 * does not have: the rules of the group, which take the same actions as the
 * ones of a level, and the entries of the set.
 */
import { useId, type ReactNode } from "react";
import { ArrowUpDown, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import type { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxFirewallRule, ProxmoxIpsetEntry } from "../../lib/types.ts";
import { Part } from "./AccessParts.tsx";
import { Covers, RuleFacts, RuleLine, RuleOrder, RuleSwitch } from "./FirewallParts.tsx";
import { itemId, placeText, queryOf, TAB_ICONS, type FirewallItem, type FirewallScope, type RuleScope } from "./firewall.ts";

/** The reads of one group and of one IP set; the stories give their own. */
export interface LoadFirewallItem {
  group: typeof api.proxmoxFirewallGroup;
  ipset: typeof api.proxmoxFirewallIpset;
}
/** What the section opens for a rule, which may be of a level or of a group. */
export interface RuleAsks {
  onEdit(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
  onToggle(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
  onMove(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null, count: number, to?: number): void;
  onRemove(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
}

interface FirewallDetailProps extends LoadFirewallItem {
  connection: string;
  scope: FirewallScope;
  item: FirewallItem;
  /** Digest and length of the list of rules on the screen. */
  digest: string | null;
  count: number;
  /** Changes each time the page is read again. */
  turn: number;
  closeHref: string;
  rules: RuleAsks;
  onNewRule(group: string): void;
  onNewEntry(set: string): void;
  onRemoveEntry(set: string, entry: ProxmoxIpsetEntry): void;
  /** Of what is not a rule. */
  onEdit(): void;
  onRemove(): void;
}

function Act({ icon: Icon, danger, children, ...props }: { icon: typeof Pencil; danger?: boolean; children: string; onClick(): void; disabled?: boolean; "aria-describedby"?: string }) {
  return (
    <Button variant={danger ? "danger" : "outline"} {...props}>
      <Icon size={16} aria-hidden="true" />
      {children}
    </Button>
  );
}

/** A read under the facts of the item, with its own loading and error. */
function Read<T>({ load, deps, children }: { load(): Promise<T>; deps: readonly unknown[]; children(data: T): ReactNode }) {
  const { t } = useI18n();
  const { data, failed, reload } = useResource(load, deps);
  if (data) return <>{children(data)}</>;
  if (failed) return <ErrorNote message={t("pve.err.other")} retryLabel={t("app.retry")} onRetry={reload} />;
  return (
    <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-2/3" />
    </div>
  );
}

export function FirewallDetail({ connection, scope, item, digest, count, turn, closeHref, group, ipset, rules, onNewRule, onNewEntry, onRemoveEntry, onEdit, onRemove }: FirewallDetailProps) {
  const { t } = useI18n();
  const reason = useId();
  const id = itemId(item);
  const icon = conceptIcon(TAB_ICONS[item.kind === "rule" ? "rules" : item.kind === "group" ? "groups" : "ipsets"]);
  const panel = { icon, closeHref, closeLabel: t("detail.close") };
  const remove = (onClick: () => void) => <Act icon={Trash2} danger onClick={onClick}>{t("pve.removeShort")}</Act>;
  if (item.kind === "rule") {
    const { row } = item;
    // Proxmox has a third direction, which SetupVibe only reads.
    const only = row.direction === "forward";
    return (
      <DetailPanel
        {...panel}
        title={t("pve.fw.rule", { pos: row.pos })}
        footer={
          <>
            <Act icon={Pencil} disabled={only} aria-describedby={only ? reason : undefined} onClick={() => rules.onEdit(scope, row, digest)}>{t("pve.edit")}</Act>
            <Act icon={Power} onClick={() => rules.onToggle(scope, row, digest)}>{t(row.enabled ? "pve.fw.turnOff" : "pve.fw.turnOn")}</Act>
            {count > 1 ? <Act icon={ArrowUpDown} onClick={() => rules.onMove(scope, row, digest, count)}>{t("pve.fw.moveTo")}</Act> : null}
            {remove(() => rules.onRemove(scope, row, digest))}
          </>
        }
      >
        {row.coversManagement ? <Covers /> : null}
        <RuleFacts rule={row} />
        {only ? <p id={reason} className="text-sm text-ink-2">{t("pve.fw.forwardOnly")}</p> : null}
      </DetailPanel>
    );
  }
  const edit = item.kind === "ipset" ? null : <Act icon={Pencil} onClick={onEdit}>{t("pve.edit")}</Act>;
  return (
    <DetailPanel {...panel} title={id} footer={<>{edit}{remove(onRemove)}</>}>
      <Facts rows={[...(item.kind === "alias" ? [[t("pve.fw.address"), <span className="num">{item.row.cidr}</span>] as const] : []), [t("pve.fw.comment"), item.row.comment]]} />
      {item.kind === "group" ? (
        <Read key={id} load={() => group(connection, id)} deps={[connection, id, turn]}>
          {(data) => <GroupParts data={data} rules={rules} onNewRule={() => onNewRule(id)} />}
        </Read>
      ) : null}
      {item.kind === "ipset" ? (
        <Read key={id} load={() => ipset(connection, id, queryOf(scope))} deps={[connection, id, turn]}>
          {(data) => <SetPart data={data} onNew={() => onNewEntry(id)} onRemove={(entry) => onRemoveEntry(id, entry)} />}
        </Read>
      ) : null}
    </DetailPanel>
  );
}

function GroupParts({ data: { group, notRead }, rules, onNewRule }: { data: ProxmoxFirewallGroupData; rules: RuleAsks; onNewRule(): void }) {
  const { t } = useI18n();
  const scope: RuleScope = { kind: "group", group: group.group };
  const { digest } = group;
  const count = group.rules.length;
  return (
    <>
      <Part title={t("pve.fw.groupRules")} empty={count ? undefined : t("pve.fw.groupEmpty")}>
        {(id) => (
          <ol aria-labelledby={id} className="flex flex-col text-sm">
            {group.rules.map((rule) => (
              <li key={rule.pos} className="flex flex-col gap-2 border-b border-rule py-2.5 first:pt-0 last:border-b-0 last:pb-0">
                <span className="flex items-start gap-3">
                  <span className="num w-4 shrink-0 font-medium">{rule.pos}</span>
                  <RuleLine rule={rule} />
                </span>
                <span className="flex items-center justify-between gap-2 pl-7">
                  <RuleSwitch rule={rule} onToggle={() => rules.onToggle(scope, rule, digest)} />
                  <span className="flex items-center gap-1">
                    <RuleOrder rule={rule} count={count} onMove={(_, to) => rules.onMove(scope, rule, digest, count, to)} />
                    <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.editRule", { pos: rule.pos })} disabled={rule.direction === "forward"} onClick={() => rules.onEdit(scope, rule, digest)}>
                      <Pencil size={16} aria-hidden="true" />
                    </Button>
                    <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.removeRule", { pos: rule.pos })} onClick={() => rules.onRemove(scope, rule, digest)}>
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Part>
      <Button className="self-start" onClick={onNewRule}>
        <Plus size={16} aria-hidden="true" />
        {t("pve.fw.new.rule")}
      </Button>
      <Part title={t("pve.fw.usedIn")} empty={group.usedBy.length ? undefined : t("pve.fw.unused")}>
        {(id) => (
          <ul aria-labelledby={id} className="flex flex-col gap-1 text-sm">
            {group.usedBy.map(({ place }) => (
              <li key={place}>{placeText(place, t)}</li>
            ))}
          </ul>
        )}
      </Part>
      {notRead.length ? <p className="text-sm text-warn">{t("pve.fw.notRead", { names: notRead.map((place) => placeText(place, t)).join(", ") })}</p> : null}
    </>
  );
}

function SetPart({ data: { ipset }, onNew, onRemove }: { data: ProxmoxFirewallIpsetData; onNew(): void; onRemove(entry: ProxmoxIpsetEntry): void }) {
  const { t } = useI18n();
  return (
    <>
      <Part title={t("pve.fw.entries")} empty={ipset.entries.length ? undefined : t("pve.fw.setEmpty")}>
        {(id) => (
          <ul aria-labelledby={id} className="flex flex-col text-sm">
            {ipset.entries.map((entry) => (
              <li key={entry.cidr} className="flex items-center justify-between gap-3 border-b border-rule py-2 first:pt-0 last:border-b-0 last:pb-0">
                <span className="flex min-w-0 flex-col">
                  <span className="num wrap-anywhere">{entry.cidr}</span>
                  {entry.nomatch ? <span className="text-warn">{t("pve.fw.nomatch")}</span> : null}
                  {entry.comment ? <span className="wrap-anywhere text-ink-2">{entry.comment}</span> : null}
                </span>
                <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.removeEntry", { cidr: entry.cidr })} onClick={() => onRemove(entry)}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Part>
      <Button className="self-start" onClick={onNew}>
        <Plus size={16} aria-hidden="true" />
        {t("pve.fw.new.entry")}
      </Button>
    </>
  );
}
