/**
 * One list of the firewall of Proxmox (spec 0102, T029): a grid of the full
 * width whose whole row opens the detail and, under 40rem, cards with the same
 * link. The rules keep the order they are read in, which is what they mean, so
 * no column sorts them: two buttons move a rule, and a switch turns it on or off.
 */
import { useMemo, type ReactNode } from "react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallRule } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Action, Covers, Direction, RuleOrder, RuleSwitch, type RuleActions } from "./FirewallParts.tsx";
import { itemId, itemKey, matchText, type FirewallItem, type FirewallKind } from "./firewall.ts";
import { Meta } from "./Meta.tsx";

const dash = (value: string | null) => value || <span className="text-ink-2">—</span>;

type Column = GridColumn<FirewallItem>;
type RowOf<K extends FirewallKind> = Extract<FirewallItem, { kind: K }>["row"];
/** A column that reads one kind; the list only ever has that one. */
function column<K extends FirewallKind>(kind: K, id: string, header: string, value: (row: RowOf<K>) => string | number, cell: (row: RowOf<K>) => ReactNode = (row) => dash(String(value(row))), extra: Partial<Column> = {}): Column {
  const rowOf = (item: FirewallItem) => item.row as RowOf<K>;
  return { id, header, accessorFn: (item: FirewallItem) => value(rowOf(item)), cell: ({ row: { original } }: { row: { original: FirewallItem } }) => cell(rowOf(original)), ...(kind === "rule" ? { enableSorting: false } : {}), ...extra } as Column;
}

interface FirewallListProps {
  connection: string;
  kind: FirewallKind;
  /** Name of the list, such as Rules. */
  title: string;
  items: readonly FirewallItem[];
  href(item: FirewallItem): string;
  /** The open one, by `itemKey`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
  onToggle(rule: ProxmoxFirewallRule): void;
  onMove(rule: ProxmoxFirewallRule, to: number): void;
}

export function FirewallList({ connection, kind, title, items, href, activeId, compact, onToggle, onMove }: FirewallListProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.fw.list", { what: title, name: connection });
  const count = items.length;
  const columns = useMemo<Column[]>(() => {
    const comment = <K extends FirewallKind>(of: K, extra?: Partial<Column>) => column(of, "comment", t("pve.fw.comment"), (row) => row.comment ?? "", (row) => (row.comment ? <span className="wrap-anywhere">{row.comment}</span> : dash(null)), extra);
    const id: Column = { id: "id", header: "ID", accessorFn: itemId, nowrap: true, cell: ({ row: { original } }) => itemId(original), ...(kind === "rule" ? { enableSorting: false } : {}) };
    if (kind === "group") return [id, comment("group", { grow: true }), column("group", "rules", t("pve.fw.rules"), (row) => row.rules, undefined, { numeric: true }), column("group", "used", t("pve.fw.usedIn"), (row) => row.usedBy.length, undefined, { numeric: true })];
    if (kind === "alias") return [id, column("alias", "cidr", t("pve.fw.address"), (row) => row.cidr, (row) => <span className="num whitespace-nowrap">{row.cidr}</span>), comment("alias", { grow: true })];
    if (kind === "ipset") return [id, comment("ipset", { grow: true }), column("ipset", "entries", t("pve.fw.entries"), (row) => row.entries, undefined, { numeric: true })];

    const end = (value: string | null) => (value ? <span className="wrap-break-word">{value}</span> : <span className="text-ink-2">{t("pve.fw.any")}</span>);
    const match = (withComment: boolean) => column("rule", "match", t("pve.fw.match"), (row) => matchText(row, t), (row) => (
      <span className="flex min-w-0 flex-col gap-1">
        <span className="wrap-break-word">{matchText(row, t)}</span>
        {row.coversManagement ? <Covers /> : null}
        {withComment && row.comment ? <span className="wrap-anywhere text-ink-2">{row.comment}</span> : null}
      </span>
    ), withComment ? { grow: true } : {});
    const direction = column("rule", "direction", t("pve.fw.direction"), (row) => row.direction, (row) => <Direction value={row.direction} />);
    const action = column("rule", "action", t("pve.fw.action"), (row) => row.action ?? "", (row) => <Action value={row.action} />);
    const enabled = column("rule", "enabled", t("pve.fw.enabled"), (row) => Number(row.enabled), (row) => <span className="flex min-h-7 items-center"><RuleSwitch rule={row} onToggle={onToggle} /></span>);
    const order = column("rule", "order", t("pve.fw.order"), (row) => row.pos, (row) => <RuleOrder rule={row} count={count} onMove={onMove} />, { nowrap: true });
    if (compact) return [id, direction, action, match(true)];
    if (roomy) return [id, direction, action, match(false), column("rule", "source", t("pve.fw.source"), (row) => row.source ?? "", (row) => end(row.source)), column("rule", "dest", t("pve.fw.dest"), (row) => row.dest ?? "", (row) => end(row.dest)), enabled, comment("rule", { grow: true }), order];
    // Under 90rem nine columns do not fit beside the menu: the action goes under the direction, the two ends share one column and the comment goes under the match.
    const both = column("rule", "direction", t("pve.fw.directionAction"), (row) => row.direction, (row) => (
      <span className="flex flex-col items-start gap-1">
        <Direction value={row.direction} />
        {row.action ? <Action value={row.action} /> : null}
      </span>
    ));
    const ends = column("rule", "ends", t("pve.fw.ends"), (row) => row.source ?? "", (row) => (row.source || row.dest ? <Meta items={[row.source && t("pve.fw.from", { value: row.source }), row.dest && t("pve.fw.to", { value: row.dest })]} /> : end(null)));
    return [id, both, match(true), ends, enabled, order];
  }, [t, kind, compact, roomy, count, onToggle, onMove]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={items} rowId={(item) => itemKey(connection, item)} activeId={activeId} href={href} link="id" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {items.map((item) => (
        <li key={itemId(item)} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 text-sm last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card; the controls are over it. */}
            <Link href={href(item)} className="text-base font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {item.kind === "rule" ? t("pve.fw.rule", { pos: item.row.pos }) : itemId(item)}
            </Link>
            {item.kind === "rule" ? (
              <span className="relative z-10 flex items-center gap-3">
                <RuleOrder rule={item.row} count={count} onMove={onMove} />
                <RuleSwitch rule={item.row} onToggle={onToggle} />
              </span>
            ) : null}
          </span>
          <Card item={item} />
        </li>
      ))}
    </ul>
  );
}

function Card({ item }: { item: FirewallItem }) {
  const { t } = useI18n();
  const comment = item.row.comment ? <span className="wrap-anywhere text-ink-2">{item.row.comment}</span> : null;
  if (item.kind === "rule") {
    const { row } = item;
    return (
      <>
        <Meta items={[row.group === null ? <Direction value={row.direction} /> : null, row.action ? <Action value={row.action} /> : null, <span className="font-medium">{matchText(row, t)}</span>]} />
        {row.source || row.dest || row.iface ? <Meta items={[row.source && t("pve.fw.from", { value: row.source }), row.dest && t("pve.fw.to", { value: row.dest }), row.iface]} /> : null}
        {comment}
        {row.coversManagement ? <Covers /> : null}
      </>
    );
  }
  if (item.kind === "alias") return <><span className="num">{item.row.cidr}</span>{comment}</>;
  if (item.kind === "group") return <>{comment}<Meta className="text-ink-2 tabular-nums" items={[`${t("pve.fw.rules")}: ${item.row.rules}`, `${t("pve.fw.usedIn")}: ${item.row.usedBy.length}`]} /></>;
  return <>{comment}<span className="text-ink-2 tabular-nums">{t(item.row.entries === 1 ? "pve.fw.oneEntry" : "pve.fw.nEntries", { n: item.row.entries })}</span></>;
}
