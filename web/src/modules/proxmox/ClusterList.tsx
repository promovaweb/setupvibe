/** One list of the cluster of Proxmox (spec 0103, T029): a grid of the full width whose whole row opens the detail and, under 40rem, cards with the same link. */
import { useMemo, type ReactNode } from "react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxClusterNode, ProxmoxHaGroup } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { itemId, itemKey, itemTitle, resourceText, resourceTone, type ClusterItem, type ClusterKind } from "./cluster.ts";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";

const dash = (value: string | null) => value || <span className="text-ink-2">—</span>;

export function ResourceState({ state }: { state: string | null }) {
  const { t } = useI18n();
  return state === null ? <span className="text-ink-2">{t("pve.clu.unseen")}</span> : <StatusBadge tone={resourceTone(state)}>{resourceText(state, t)}</StatusBadge>;
}
export function NodeState({ node }: { node: ProxmoxClusterNode }) {
  const { t } = useI18n();
  return <StatusBadge tone={node.online ? "ok" : "error"}>{t(node.online ? "pve.clu.online" : "pve.clu.offline")}</StatusBadge>;
}
export const Links = ({ links }: { links: ProxmoxClusterNode["links"] }) => (links.length ? <Meta className="num" items={links.map(({ link, address }) => `link${link} ${address}`)} /> : dash(null));
export function GroupNodes({ nodes }: { nodes: ProxmoxHaGroup["nodes"] }) {
  const { t } = useI18n();
  return <Meta items={nodes.map(({ node, priority }) => (priority ? `${node} ${t("pve.clu.priority", { n: priority })}` : node))} />;
}
const useLocal = () => {
  const { t } = useI18n();
  return <span className="text-sm font-normal text-ink-2">{t("pve.clu.local")}</span>;
};

type Column = GridColumn<ClusterItem>;
type RowOf<K extends ClusterKind> = Extract<ClusterItem, { kind: K }>["row"];
/** A column that reads one kind; the list only ever has that one. */
function column<K extends ClusterKind>(_kind: K, id: string, header: string, value: (row: RowOf<K>) => string | number, cell: (row: RowOf<K>) => ReactNode = (row) => dash(String(value(row))), extra: Partial<Column> = {}): Column {
  const rowOf = (item: ClusterItem) => item.row as RowOf<K>;
  return { id, header, accessorFn: (item: ClusterItem) => value(rowOf(item)), cell: ({ row: { original } }: { row: { original: ClusterItem } }) => cell(rowOf(original)), ...extra } as Column;
}

interface ClusterListProps {
  connection: string;
  kind: ClusterKind;
  /** Name of the list, such as Nodes. */
  title: string;
  items: readonly ClusterItem[];
  href(item: ClusterItem): string;
  /** The open one, by `itemKey`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
}

export function ClusterList({ connection, kind, title, items, href, activeId, compact }: ClusterListProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const local = useLocal();
  const label = t("pve.clu.list", { what: title, name: connection });
  const columns = useMemo<Column[]>(() => {
    const yes = (on: boolean) => t(on ? "pve.clu.yes" : "pve.clu.no");
    const numeric = { numeric: true };
    if (kind === "node") {
      const id = column("node", "id", "ID", (row) => row.name, (row) => (
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span>{row.name}</span>
          {row.local ? local : null}
        </span>
      ), { nowrap: true });
      const address = column("node", "address", t("pve.clu.address"), (row) => row.address ?? "", (row) => <span className="num">{dash(row.address)}</span>, { nowrap: true });
      const state = column("node", "state", t("pve.clu.state"), (row) => Number(row.online), (row) => <NodeState node={row} />);
      if (compact) return [id, address, state];
      return [id, column("node", "corosync", t("pve.clu.corosync"), (row) => row.id ?? "", undefined, numeric), address, state, column("node", "votes", t("pve.clu.nodeVotes"), (row) => row.votes ?? "", undefined, numeric), column("node", "links", t("pve.clu.links"), (row) => row.links.length, (row) => <Links links={row.links} />, { grow: true })];
    }
    if (kind === "group") {
      const id = column("group", "id", "ID", (row) => row.group, (row) => row.group);
      const nodes = column("group", "nodes", t("pve.clu.nodes"), (row) => row.nodes.length, (row) => <GroupNodes nodes={row.nodes} />, { grow: true });
      const used = column("group", "used", t("pve.clu.resources"), (row) => row.usedBy.length, undefined, numeric);
      if (compact) return [id, nodes, used];
      return [id, nodes, column("group", "restricted", t("pve.clu.restricted"), (row) => yes(row.restricted)), column("group", "nofailback", t("pve.clu.nofailback"), (row) => yes(row.nofailback)), used, column("group", "comment", t("pve.clu.comment"), (row) => row.comment ?? "", (row) => (row.comment ? <span className="wrap-anywhere">{row.comment}</span> : dash(null)))];
    }
    const id = column("resource", "id", "ID", (row) => row.vmid, (row) => String(row.vmid), { nowrap: true });
    const name = column("resource", "name", t("pve.clu.name"), (row) => row.name, (row) => <span className="wrap-anywhere">{dash(row.name)}</span>, { grow: true });
    const current = column("resource", "current", t("pve.clu.current"), (row) => row.status ?? "", (row) => <ResourceState state={row.status} />);
    if (compact) return [id, name, current];
    const type = column("resource", "type", t("pve.clu.type"), (row) => t(`pve.clu.type.${row.type}`));
    const requested = column("resource", "requested", t("pve.clu.requested"), (row) => row.state, (row) => <ResourceState state={row.state} />);
    const node = column("resource", "node", t("pve.clu.node"), (row) => row.node ?? "");
    const group = column("resource", "group", t("pve.clu.group"), (row) => row.group ?? "", (row) => <span className="wrap-anywhere">{dash(row.group)}</span>);
    if (roomy) return [id, name, type, requested, current, node, group, column("resource", "restarts", t("pve.clu.restarts"), (row) => row.maxRestart, undefined, numeric), column("resource", "relocates", t("pve.clu.relocates"), (row) => row.maxRelocate, undefined, numeric)];
    // Under 90rem nine columns do not fit beside the menu: the type goes under the name and the two limits share one column.
    const named = column("resource", "name", t("pve.clu.name"), (row) => row.name, (row) => (
      <span className="flex min-w-0 flex-col">
        <span className="wrap-anywhere">{dash(row.name)}</span>
        <span className="text-ink-2">{t(`pve.clu.type.${row.type}`)}</span>
      </span>
    ), { grow: true });
    const limits = column("resource", "limits", t("pve.clu.limits"), (row) => row.maxRestart, (row) => <Meta className="tabular-nums" items={[`${t("pve.clu.restarts")}: ${row.maxRestart}`, `${t("pve.clu.relocates")}: ${row.maxRelocate}`]} />);
    return [id, named, requested, current, node, group, limits];
    // `local` is made from `t`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, kind, compact, roomy]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={items} rowId={(item) => itemKey(connection, item)} activeId={activeId} href={href} link="id" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {items.map((item) => (
        <li key={itemId(item)} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 text-sm last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card. */}
            <Link href={href(item)} className="text-base font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {itemTitle(item)}
            </Link>
            {item.kind === "node" ? <NodeState node={item.row} /> : item.kind === "resource" ? <ResourceState state={item.row.status} /> : null}
          </span>
          <Card item={item} />
        </li>
      ))}
    </ul>
  );
}

function Card({ item }: { item: ClusterItem }) {
  const { t } = useI18n();
  const local = useLocal();
  const labelled = (key: string, value: ReactNode) => (
    <>
      {t(key)}: {value}
    </>
  );
  if (item.kind === "node") {
    const { row } = item;
    return (
      <>
        {row.local ? local : null}
        <Meta className="text-ink-2 tabular-nums" items={[row.address, row.id !== null && labelled("pve.clu.corosync", row.id), row.votes !== null && labelled("pve.clu.nodeVotes", row.votes)]} />
        {row.links.length ? <Links links={row.links} /> : null}
      </>
    );
  }
  if (item.kind === "group") {
    const { row } = item;
    return (
      <>
        <GroupNodes nodes={row.nodes} />
        <Meta className="text-ink-2 tabular-nums" items={[row.restricted && t("pve.clu.restricted"), row.nofailback && t("pve.clu.nofailback"), labelled("pve.clu.resources", row.usedBy.length)]} />
        {row.comment ? <span className="wrap-anywhere text-ink-2">{row.comment}</span> : null}
      </>
    );
  }
  const { row } = item;
  return (
    <>
      <Meta className="text-ink-2" items={[t(`pve.clu.type.${row.type}`), labelled("pve.clu.requested", resourceText(row.state, t)), row.node && labelled("pve.clu.node", row.node), row.group && labelled("pve.clu.group", row.group)]} />
      <Meta className="text-ink-2 tabular-nums" items={[labelled("pve.clu.restarts", row.maxRestart), labelled("pve.clu.relocates", row.maxRelocate)]} />
    </>
  );
}
