/**
 * The marked machines of a list of Proxmox and what can be done with them
 * (spec 0108, T031). With nothing marked, one line says how to start; with
 * machines marked, a bar stays at the top while the page scrolls, with the
 * count, the five actions on a group, the tag, the pool when the list is of a
 * pool, and Clear selection. On a phone the first action stays and the others
 * go into a menu. Each action opens its plan.
 */
import { useState } from "react";
import { Ellipsis, FolderMinus, Pause, Play, Power, RotateCcw, Square, Tag, Tags, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu } from "../../components/ui/misc.tsx";
import type { GridSelection } from "../../components/data/DataGrid.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxBulkAction } from "../../lib/types.ts";
import { BulkDialog } from "./BulkDialog.tsx";
import { BULK_ACTIONS, machine, type ReadGroups } from "./groups.ts";
import { usePhone } from "./GuestList.tsx";
import { PoolDropDialog } from "./PoolDialog.tsx";
import { TagDialog } from "./TagDialog.tsx";

export const BULK_ICONS: Record<ProxmoxBulkAction, LucideIcon> = { start: Play, shutdown: Power, stop: Square, reboot: RotateCcw, suspend: Pause };
const ChecklistIcon = conceptIcon("checklist");

/** A machine that can be marked. */
export interface MarkedGuest {
  connection: string;
  vmid: number;
  name: string;
  template?: boolean;
}

/** The ids of the marked rows, `<connection>/<vmid>` as the grid gives them. */
export function useGuestSelection(rows: readonly MarkedGuest[]) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const byId = new Map(rows.map((row) => [`${row.connection}/${row.vmid}`, row]));
  const marked = [...selected].flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const grid: GridSelection = {
    selected,
    onChange: setSelected,
    rowLabel: (id) => t("pve.gr.mark", { name: byId.get(id) ? machine(byId.get(id)!) : id }),
    allLabel: t("pve.gr.markAll"),
    reach: (id) => !byId.get(id)?.template,
  };
  return { grid, marked, clear: () => setSelected(new Set()) };
}

interface BulkBarProps {
  count: number;
  /** The list is of a pool: Take out of the pool appears. */
  pool?: string;
  onAction(action: ProxmoxBulkAction): void;
  onTag(action: "add" | "remove"): void;
  onDrop?(): void;
  onClear(): void;
}

/** The bar with the count and the actions. */
export function BulkBar({ count, pool, onAction, onTag, onDrop, onClear }: BulkBarProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const more = [
    ...BULK_ACTIONS.slice(phone ? 1 : BULK_ACTIONS.length).map((action) => ({ label: t(`pve.gr.act.${action}`), icon: BULK_ICONS[action], onSelect: () => onAction(action) })),
    { label: t("pve.gr.tagAdd"), icon: Tag, onSelect: () => onTag("add") },
    { label: t("pve.gr.tagRemove"), icon: Tags, onSelect: () => onTag("remove") },
    ...(pool && onDrop ? [{ label: t("pve.gr.drop"), icon: FolderMinus, onSelect: onDrop }] : []),
  ];
  return (
    <div role="region" aria-label={t("pve.gr.bar")} className="row-in sticky top-[calc(var(--topbar)+0.5rem)] z-200 flex flex-wrap items-center gap-2 rounded-lg border border-accent bg-raised px-3 py-2">
      <p role="status" className="mr-auto flex items-center gap-1.5 text-sm font-medium">
        <ChecklistIcon size={15} aria-hidden="true" className="shrink-0 text-accent" />
        {t(count === 1 ? "pve.gr.markedOne" : "pve.gr.markedMany", { n: count })}
      </p>
      {(phone ? BULK_ACTIONS.slice(0, 1) : BULK_ACTIONS).map((action) => {
        const Icon = BULK_ICONS[action];
        return (
          <Button key={action} variant={action === "start" ? "primary" : action === "stop" ? "danger" : "outline"} onClick={() => onAction(action)}>
            <Icon size={16} aria-hidden="true" />
            {t(`pve.gr.act.${action}`)}
          </Button>
        );
      })}
      {phone ? (
        <DropdownMenu label={t("pve.gr.more")} trigger={<Ellipsis size={16} aria-hidden="true" />} items={more} />
      ) : (
        more.map((item) => {
          const Icon = item.icon;
          return (
            <Button key={item.label} variant="outline" onClick={item.onSelect}>
              <Icon size={16} aria-hidden="true" />
              {item.label}
            </Button>
          );
        })
      )}
      <Button variant="ghost" onClick={onClear}>
        <X size={16} aria-hidden="true" />
        {t("pve.gr.clear")}
      </Button>
    </div>
  );
}

type Ask = { kind: "bulk"; action: ProxmoxBulkAction } | { kind: "tag"; action: "add" | "remove" } | { kind: "drop" };

interface GroupActionsProps {
  connection: string;
  marked: readonly MarkedGuest[];
  pool?: string;
  /** The tags in use, offered by the tag form. */
  tags?: readonly string[];
  read?: ReadGroups;
  onClear(): void;
  /** Something was sent: the page reads again. */
  onChanged(): void;
}

/** The hint, the bar and the dialog of an action on the marked machines. */
export function GroupActions({ connection, marked, pool, tags, read, onClear, onChanged }: GroupActionsProps) {
  const { t } = useI18n();
  const [ask, setAsk] = useState<Ask>();
  const vmids = marked.map((entry) => entry.vmid);
  const close = (changed: boolean) => {
    setAsk(undefined);
    if (changed) onChanged();
  };
  return (
    <>
      {marked.length ? (
        <BulkBar count={marked.length} pool={pool} onAction={(action) => setAsk({ kind: "bulk", action })} onTag={(action) => setAsk({ kind: "tag", action })} onDrop={pool ? () => setAsk({ kind: "drop" }) : undefined} onClear={onClear} />
      ) : (
        <p className="text-sm text-ink-2">{t("pve.gr.hint")}</p>
      )}
      {ask?.kind === "bulk" ? <BulkDialog connection={connection} action={ask.action} selector={{ vmids }} marked={marked.length} read={read} onClose={close} /> : null}
      {ask?.kind === "tag" ? <TagDialog connection={connection} action={ask.action} selector={{ vmids }} count={marked.length} suggestions={tags} onClose={close} /> : null}
      {ask?.kind === "drop" && pool ? <PoolDropDialog connection={connection} poolid={pool} guests={marked} onClose={close} /> : null}
    </>
  );
}
