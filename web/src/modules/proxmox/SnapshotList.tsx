/**
 * The snapshots of one VM or container (spec 0091, T034): a grid of the full
 * width whose whole row opens the detail, and under 40rem a list of cards
 * with the same link and the same actions. Going back and deleting are two
 * buttons of the row, not a menu: with one or two rows a menu would open
 * outside the box of the table.
 */
import { useMemo } from "react";
import { Camera, History, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxSnapshot } from "../../lib/types.ts";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";

interface SnapshotActions {
  onRollback(snapshot: ProxmoxSnapshot): void;
  onRemove(snapshot: ProxmoxSnapshot): void;
}

interface SnapshotListProps extends SnapshotActions {
  /** Name of the guest, for the name of the table. */
  guest: string;
  snapshots: readonly ProxmoxSnapshot[];
  /** Address of the detail of a snapshot. */
  href(snapshot: ProxmoxSnapshot): string;
  /** Snapshot whose detail is open. */
  activeId?: string;
  /** Opens the form; absent on a guest that takes no snapshot now. */
  onCreate?(): void;
  template?: boolean;
}

export function SnapshotList({ guest, snapshots, href, activeId, onRollback, onRemove, onCreate, template }: SnapshotListProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const label = t("pve.sn.of", { name: guest });
  const date = (snapshot: ProxmoxSnapshot) => dateTime(snapshot.createdAt ?? undefined, language) || "—";
  const memory = (snapshot: ProxmoxSnapshot) => t(snapshot.vmstate ? "pve.sn.kept" : "pve.sn.notKept");
  const actions = (snapshot: ProxmoxSnapshot) => (
    <span className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.sn.rollback")} aria-label={t("pve.sn.rollbackOf", { snapshot: snapshot.name })} onClick={() => onRollback(snapshot)}>
        <History size={16} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.sn.remove")} aria-label={t("pve.sn.removeOf", { snapshot: snapshot.name })} onClick={() => onRemove(snapshot)}>
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </span>
  );

  // With the detail open the list is narrow and the panel already tells the rest: the name and the date are enough.
  const compact = activeId !== undefined;
  const columns = useMemo<GridColumn<ProxmoxSnapshot>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", nowrap: !compact, grow: compact },
      ...(compact ? [] : [{ id: "description", header: t("pve.f.description"), accessorKey: "description", grow: true, cell: (cell) => <span className="line-clamp-2 break-words">{cell.row.original.description ?? "—"}</span> } satisfies GridColumn<ProxmoxSnapshot>]),
      { id: "createdAt", header: t("pve.sn.date"), accessorKey: "createdAt", nowrap: true, cell: (cell) => date(cell.row.original) },
      ...(compact ? [] : [{ id: "vmstate", header: t("pve.sn.memory"), accessorKey: "vmstate", nowrap: true, cell: (cell) => memory(cell.row.original) } satisfies GridColumn<ProxmoxSnapshot>]),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language, compact],
  );

  if (!snapshots.length) {
    return (
      <EmptyNote
        framed={false}
        className="p-4"
        icon={Camera}
        title={t("pve.sn.none")}
        body={t(template ? "pve.sn.noneTemplate" : "pve.sn.noneBody")}
        action={
          onCreate ? (
            <Button variant="primary" onClick={onCreate}>
              <Camera size={16} aria-hidden="true" />
              {t("pve.sn.create")}
            </Button>
          ) : undefined
        }
      />
    );
  }
  if (!phone) {
    return <DataGrid flush label={label} columns={columns} rows={snapshots} rowId={(snapshot) => snapshot.name} activeId={activeId} href={href} link="name" actionsLabel={t("mod.actions")} actions={actions} />;
  }
  return (
    <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
      {snapshots.map((snapshot) => (
        <li key={snapshot.name} data-snapshot-card={snapshot.name} className="relative flex items-start gap-2 border-b border-rule py-3 pr-2 pl-4 last:border-b-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* The link covers the whole card; the buttons sit above it. */}
            <Link href={href(snapshot)} className="font-medium break-words text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {snapshot.name}
            </Link>
            {snapshot.description ? <p className="line-clamp-2 text-sm break-words">{snapshot.description}</p> : null}
            <Meta className="text-sm text-ink-2" items={[date(snapshot), `${t("pve.sn.memory")} ${memory(snapshot)}`]} />
          </div>
          <div className="relative z-10 shrink-0">{actions(snapshot)}</div>
        </li>
      ))}
    </ul>
  );
}

interface SnapshotDetailProps extends SnapshotActions {
  snapshot: ProxmoxSnapshot;
  closeHref: string;
}

/** Everything about one snapshot, beside the list, with its two actions. */
export function SnapshotDetail({ snapshot, closeHref, onRollback, onRemove }: SnapshotDetailProps) {
  const { t, language } = useI18n();
  return (
    <DetailPanel
      title={snapshot.name}
      icon={Camera}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button onClick={() => onRollback(snapshot)}>
            <History size={16} aria-hidden="true" />
            {t("pve.sn.rollback")}
          </Button>
          <Button variant="danger" onClick={() => onRemove(snapshot)}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.sn.remove")}
          </Button>
        </>
      }
    >
      <Facts
        rows={[
          [t("pve.f.description"), snapshot.description ? <span className="whitespace-pre-line">{snapshot.description}</span> : undefined],
          [t("pve.sn.date"), dateTime(snapshot.createdAt ?? undefined, language)],
          [t("pve.sn.memory"), t(snapshot.vmstate ? "pve.sn.kept" : "pve.sn.notKept")],
          [t("pve.sn.parent"), snapshot.parent],
        ]}
      />
    </DetailPanel>
  );
}
