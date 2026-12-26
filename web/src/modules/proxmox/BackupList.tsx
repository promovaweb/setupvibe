/**
 * The backups of a server or of one guest (spec 0092, T034): a grid of the
 * full width whose whole row opens the detail, and under 40rem a list of
 * cards with the same link and the same actions. The volume is the id and is
 * long: it wraps instead of widening the page. Under 90rem the menu of the
 * app leaves no room for seven columns: the guest and the protection go under
 * the id, and the storage is already the first word of the volume.
 */
import { useMemo, useSyncExternalStore } from "react";
import { ArchiveRestore, DatabaseBackup, Pencil, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { bytes, dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackup, ProxmoxGuest } from "../../lib/types.ts";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { backupGuestName, backupId, backupType } from "./model.ts";

const ROOMY = "(min-width: 90rem)";

/** True from 90rem up, where every column fits; true as well where the browser cannot answer. */
export function useRoomy(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = typeof matchMedia === "function" ? matchMedia(ROOMY) : undefined;
      query?.addEventListener?.("change", listener);
      return () => query?.removeEventListener?.("change", listener);
    },
    () => (typeof matchMedia === "function" ? matchMedia(ROOMY).matches : true),
  );
}

interface BackupActions {
  onRestore(backup: ProxmoxBackup): void;
  onRemove(backup: ProxmoxBackup): void;
}

type KnownGuests = readonly Pick<ProxmoxGuest, "vmid" | "name" | "type">[];

interface BackupListProps extends BackupActions {
  connection: string;
  /** Name of the server or of the guest, for the name of the table. */
  name: string;
  backups: readonly ProxmoxBackup[];
  /** Guests of the server, which give the name to each backup. */
  guests: KnownGuests;
  /** Address of the detail of a backup. */
  href(backup: ProxmoxBackup): string;
  /** Backup whose detail is open, by `backupId`. */
  activeId?: string;
  /** Opens the form; absent when no guest takes a backup now. */
  onCreate?(): void;
}

export function BackupList({ connection, name, backups, guests, href, activeId, onRestore, onRemove, onCreate }: BackupListProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.bk.of", { name });
  const date = (backup: ProxmoxBackup) => dateTime(backup.createdAt ?? undefined, language) || "—";
  const size = (backup: ProxmoxBackup) => (backup.size === null ? "—" : bytes(backup.size, language));
  const guest = (backup: ProxmoxBackup) => backupGuestName(backup, guests, t);
  const protection = (backup: ProxmoxBackup) => (backup.protected ? <StatusBadge tone="ok">{t("pve.bk.protected")}</StatusBadge> : <span className="text-ink-2">{t("pve.bk.notProtected")}</span>);
  const actions = (backup: ProxmoxBackup) => (
    <span className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" disabled={backup.type === null} title={t(backup.type === null ? "pve.bk.noType" : "pve.bk.restore")} aria-label={t("pve.bk.restoreId", { id: backup.volid })} onClick={() => onRestore(backup)}>
        <ArchiveRestore size={16} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" disabled={backup.protected} title={t(backup.protected ? "pve.bk.protectedWhy" : "pve.bk.remove")} aria-label={t("pve.bk.removeId", { id: backup.volid })} onClick={() => onRemove(backup)}>
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </span>
  );

  // With the detail open the list is narrow and the panel already tells the rest: the id and the date are enough.
  const compact = activeId !== undefined;
  const columns = useMemo<GridColumn<ProxmoxBackup>[]>(() => {
    const volume: GridColumn<ProxmoxBackup> = { id: "volid", header: "ID", accessorKey: "volid", grow: true, cell: (cell) => <span className="inline-block min-w-52 wrap-anywhere">{cell.row.original.volid}</span> };
    const created: GridColumn<ProxmoxBackup> = { id: "createdAt", header: t("pve.sn.date"), accessorKey: "createdAt", nowrap: true, cell: (cell) => date(cell.row.original) };
    if (compact) return [volume, created];
    const weight: GridColumn<ProxmoxBackup> = { id: "size", header: t("pve.bk.size"), accessorKey: "size", numeric: true, cell: (cell) => size(cell.row.original) };
    if (!roomy) {
      const about: GridColumn<ProxmoxBackup> = {
        ...volume,
        cell: (cell) => (
          <span className="flex min-w-52 flex-col items-start gap-1 py-1">
            <span className="wrap-anywhere">{cell.row.original.volid}</span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-normal text-ink-2">
              <GuestName name={guest(cell.row.original)} vmid={cell.row.original.vmid} />
              {cell.row.original.protected ? protection(cell.row.original) : null}
            </span>
          </span>
        ),
      };
      return [about, created, weight];
    }
    return [
      volume,
      { id: "vmid", header: t("pve.bk.guest"), accessorKey: "vmid", cell: (cell) => <GuestName name={guest(cell.row.original)} vmid={cell.row.original.vmid} /> },
      created,
      weight,
      { id: "storage", header: t("pve.storage"), accessorKey: "storage" },
      { id: "protected", header: t("pve.bk.protection"), accessorKey: "protected", nowrap: true, cell: (cell) => protection(cell.row.original) },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, language, compact, roomy, guests]);

  if (!backups.length) {
    return (
      <EmptyNote
        framed={false}
        className="p-4"
        icon={DatabaseBackup}
        title={t("pve.bk.none")}
        body={t("pve.bk.noneBody")}
        action={
          onCreate ? (
            <Button variant="primary" onClick={onCreate}>
              <DatabaseBackup size={16} aria-hidden="true" />
              {t("pve.bk.create")}
            </Button>
          ) : undefined
        }
      />
    );
  }
  if (!phone) {
    return <DataGrid flush label={label} columns={columns} rows={backups} rowId={(backup) => backupId(connection, backup)} activeId={activeId} href={href} link="volid" actionsLabel={t("mod.actions")} actions={actions} />;
  }
  return (
    <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
      {backups.map((backup) => (
        <li key={backupId(connection, backup)} data-backup-card={backup.volid} className="relative flex items-start gap-2 border-b border-rule py-3 pr-2 pl-4 last:border-b-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* The link covers the whole card; the buttons sit above it. */}
            <Link href={href(backup)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {backup.volid}
            </Link>
            <Meta className="text-sm" items={[guest(backup), date(backup)]} />
            <Meta className="text-sm text-ink-2" items={[<span className="num">{size(backup)}</span>, backup.storage]} />
            {backup.protected ? protection(backup) : null}
          </div>
          <div className="relative z-10 shrink-0">{actions(backup)}</div>
        </li>
      ))}
    </ul>
  );
}

/** Name of the guest with its id, unless the name already is the id. */
function GuestName({ name, vmid }: { name: string; vmid: number | null }) {
  return <Meta items={[name, vmid !== null && !name.endsWith(String(vmid)) ? <span className="num text-ink-2">{vmid}</span> : null]} />;
}

interface BackupDetailProps extends BackupActions {
  /** Opens the notes and the protection (spec 0093). */
  onEdit(backup: ProxmoxBackup): void;
  backup: ProxmoxBackup;
  guests: KnownGuests;
  closeHref: string;
}

/** Everything about one backup, beside the list, with its three actions. */
export function BackupDetail({ backup, guests, closeHref, onEdit, onRestore, onRemove }: BackupDetailProps) {
  const { t, language } = useI18n();
  const name = backupGuestName(backup, guests, t);
  const type = backupType(backup);
  return (
    <DetailPanel
      title={t("pve.bk.one", { name })}
      icon={DatabaseBackup}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button disabled={type === null} aria-describedby={type === null ? "sv-pve-backup-type" : undefined} onClick={() => onRestore(backup)}>
            <ArchiveRestore size={16} aria-hidden="true" />
            {t("pve.bk.restore")}
          </Button>
          <Button onClick={() => onEdit(backup)}>
            <Pencil size={16} aria-hidden="true" />
            {t("pve.edit")}
          </Button>
          <Button variant="danger" disabled={backup.protected} aria-describedby={backup.protected ? "sv-pve-backup-protected" : undefined} onClick={() => onRemove(backup)}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.bk.remove")}
          </Button>
          {type === null ? (
            <p id="sv-pve-backup-type" className="w-full text-sm text-ink-2">
              {t("pve.bk.noType")}
            </p>
          ) : null}
          {backup.protected ? (
            <p id="sv-pve-backup-protected" className="w-full text-sm text-ink-2">
              {t("pve.bk.protectedWhy")}
            </p>
          ) : null}
        </>
      }
    >
      <Facts
        rows={[
          ["ID", <span className="wrap-anywhere">{backup.volid}</span>],
          [t("pve.bk.guest"), <GuestName name={name} vmid={backup.vmid} />],
          [t("pve.type"), type ? t(`pve.type.${type}`) : undefined],
          [t("pve.sn.date"), dateTime(backup.createdAt ?? undefined, language)],
          [t("pve.bk.size"), backup.size === null ? undefined : <span className="num">{bytes(backup.size, language)}</span>],
          [t("pve.storage"), backup.storage],
          [t("pve.node"), backup.node],
          [t("pve.bk.format"), backup.format],
          [t("pve.bk.protection"), t(backup.protected ? "pve.bk.protected" : "pve.bk.notProtected")],
          [t("pve.notes"), backup.notes ? <span className="whitespace-pre-line">{backup.notes}</span> : undefined],
        ]}
      />
    </DetailPanel>
  );
}
