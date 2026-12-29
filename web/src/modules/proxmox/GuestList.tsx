/**
 * The VMs and containers of the module (spec 0090, T031 and T048): a grid of
 * the full width whose whole row opens the guest, and under 40rem a list of
 * cards with the same link and the same actions, so a phone never scrolls
 * sideways. The menu of a guest offers only what its state takes.
 */
import { useMemo, useSyncExternalStore } from "react";
import { Ellipsis } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn, type GridSelection } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { DropdownMenu } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { bytes, percent } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { ACTION_ICONS, type GuestAsk } from "./GuestActionDialog.tsx";
import { actionsFor, guestHref, guestStateKey, guestTone, type GuestRow } from "./model.ts";
import { Meta } from "./Meta.tsx";
import { ThisMachineBadge } from "./simple/Badges.tsx";

const PHONE = "(max-width: 40rem)";

/** True while the media query matches; false where the browser cannot answer. */
function useMedia(media: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = typeof matchMedia === "function" ? matchMedia(media) : undefined;
      query?.addEventListener?.("change", listener);
      return () => query?.removeEventListener?.("change", listener);
    },
    () => (typeof matchMedia === "function" ? matchMedia(media).matches : false),
  );
}

/** True under 40rem; false where the browser cannot answer. */
export function usePhone(): boolean {
  return useMedia(PHONE);
}

/** Under 80rem the switches of a selection take the room of the processor column (spec 0108). */
const NARROW = "(max-width: 80rem)";

interface GuestListProps {
  rows: readonly GuestRow[];
  /** Shows which server each guest is on, when there is more than one. */
  servers?: boolean;
  onAction(ask: GuestAsk): void;
  /** The switches that mark guests for an action on a group (spec 0108). */
  selection?: GridSelection;
  /** The name of the grid, when it is not the list of every guest. */
  label?: string;
}

export function GuestList({ rows, servers, onAction, selection, label }: GuestListProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const narrow = useMedia(NARROW) && selection !== undefined;
  const memory = (guest: GuestRow) => (guest.memTotalBytes === null ? "—" : guest.memUsedBytes === null ? bytes(guest.memTotalBytes, language) : t("pve.of", { used: bytes(guest.memUsedBytes, language), total: bytes(guest.memTotalBytes, language) }));
  const cpu = (guest: GuestRow) => (guest.cpu === null ? "—" : percent(guest.cpu * 100));
  const state = (guest: GuestRow) => (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {guest.template ? <StatusBadge tone="off">{t("pve.template")}</StatusBadge> : <StatusBadge tone={guestTone(guest.status)}>{t(guestStateKey(guest.status))}</StatusBadge>}
      {guest.thisMachine ? <ThisMachineBadge /> : null}
    </span>
  );
  const menu = (guest: GuestRow) => {
    const actions = actionsFor(guest);
    if (!actions.length) return null;
    return (
      <DropdownMenu
        label={t("mod.actionsOf", { name: guest.name })}
        trigger={<Ellipsis size={16} aria-hidden="true" />}
        items={actions.map((action) => ({ label: t(`pve.a.${action}`), icon: ACTION_ICONS[action], onSelect: () => onAction({ connection: guest.connection, vmid: guest.vmid, name: guest.name, action, ...(guest.thisMachine ? { thisMachine: guest.name || String(guest.vmid) } : {}) }) }))}
      />
    );
  };

  const columns = useMemo<GridColumn<GuestRow>[]>(
    () => [
      { id: "vmid", header: "ID", accessorKey: "vmid", cell: (cell) => <span className="num">{cell.row.original.vmid}</span> },
      { id: "name", header: t("pve.f.name"), accessorKey: "name", grow: true },
      ...(servers ? [{ id: "connection", header: t("pve.server"), accessorKey: "connection", nowrap: true } satisfies GridColumn<GuestRow>] : []),
      { id: "node", header: t("pve.node"), accessorKey: "node", nowrap: true },
      { id: "type", header: t("pve.type"), accessorKey: "type", nowrap: true, cell: (cell) => t(`pve.type.${cell.row.original.type}`) },
      { id: "status", header: t("vm.d.state"), accessorKey: "status", cell: (cell) => state(cell.row.original) },
      ...(narrow ? [] : [{ id: "cpu", header: "CPU", accessorKey: "cpu", numeric: true, cell: (cell) => cpu(cell.row.original) } satisfies GridColumn<GuestRow>]),
      { id: "memory", header: t("vm.f.memory"), accessorKey: "memUsedBytes", numeric: true, cell: (cell) => memory(cell.row.original) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language, servers, narrow],
  );

  if (!phone) {
    return (
      <DataGrid
        flush
        label={label ?? t("pve.guests")}
        columns={columns}
        rows={rows}
        rowId={(guest) => `${guest.connection}/${guest.vmid}`}
        href={(guest) => guestHref(guest.connection, guest.vmid)}
        link="name"
        actionsLabel={t("mod.actions")}
        actions={menu}
        selection={selection}
      />
    );
  }
  return (
    <ul aria-label={label ?? t("pve.guests")} className="mt-3 flex flex-col border-t border-rule">
      {rows.map((guest) => {
        const Icon = conceptIcon(guest.type === "vm" ? "vm" : "containers");
        return (
          <li key={`${guest.connection}/${guest.vmid}`} data-guest-card={guest.vmid} className="relative flex items-start gap-3 border-b border-rule px-4 py-3 last:border-b-0">
            {selection ? (
              <span className="relative z-10 mt-1 flex shrink-0">
                <Switch
                  size="sm"
                  aria-label={selection.rowLabel(`${guest.connection}/${guest.vmid}`)}
                  checked={selection.selected.has(`${guest.connection}/${guest.vmid}`)}
                  onCheckedChange={(on) => {
                    const next = new Set(selection.selected);
                    const id = `${guest.connection}/${guest.vmid}`;
                    if (on) next.add(id);
                    else next.delete(id);
                    selection.onChange(next);
                  }}
                />
              </span>
            ) : (
              <Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              {/* The link covers the whole card; the menu sits above it. */}
              <Link href={guestHref(guest.connection, guest.vmid)} className="font-medium break-words text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                {guest.name} <span className="num text-sm font-normal text-ink-2">{guest.vmid}</span>
              </Link>
              <Meta className="text-sm text-ink-2" items={[t(`pve.type.${guest.type}`), servers ? guest.connection : null, guest.node]} />
              {state(guest)}
              {guest.cpu === null ? null : (
                <Meta className="num text-sm text-ink-2" items={[`CPU ${cpu(guest)}`, memory(guest)]} />
              )}
            </div>
            <div className="relative z-10 shrink-0">{menu(guest)}</div>
          </li>
        );
      })}
    </ul>
  );
}
