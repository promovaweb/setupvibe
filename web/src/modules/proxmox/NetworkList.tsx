/**
 * The interfaces of a node (spec 0099, T029): a grid of the full width whose
 * whole row opens the detail and, under 40rem, a list of cards with the same
 * link. The detail tells every field, what uses the interface and holds the
 * two actions; one that is off says why.
 */
import { useId, useMemo } from "react";
import { Clock, Eye, Network, Pencil, ShieldCheck, Trash2, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxInterface, ProxmoxInterfaceData } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { guestHref } from "./model.ts";
import { addressLines, interfaceId, partsText, removeBlock, typeText } from "./network.ts";

function Mark({ icon: Icon, tone, children }: { icon: LucideIcon; tone?: "warn"; children: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap", tone ? "border-warn-line bg-warn-soft text-warn" : "border-rule bg-well text-ink-2")}>
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {children}
    </span>
  );
}

function Marks({ row }: { row: ProxmoxInterface }) {
  const { t } = useI18n();
  return (
    <>
      {row.management ? <Mark icon={ShieldCheck}>{t("pve.nw.management")}</Mark> : null}
      {row.pending ? <Mark icon={Clock} tone="warn">{t("pve.nw.pending")}</Mark> : null}
      {row.editable ? null : <Mark icon={Eye}>{t("pve.nw.readOnly")}</Mark>}
    </>
  );
}

function State({ row }: { row: ProxmoxInterface }) {
  const { t } = useI18n();
  return <StatusBadge tone={row.active ? "ok" : "off"}>{t(row.active ? "pve.nw.active" : "pve.nw.inactive")}</StatusBadge>;
}

function Addresses({ row }: { row: ProxmoxInterface }) {
  const { t } = useI18n();
  const lines = addressLines(row, t);
  if (!lines.length) return <span className="text-ink-2">—</span>;
  return (
    <span className="flex flex-col">
      {lines.map((line) => (
        <span key={line} className={/\d\//.test(line) ? "num" : undefined}>
          {line}
        </span>
      ))}
    </span>
  );
}

interface NetworkListProps {
  connection: string;
  node: string;
  rows: readonly ProxmoxInterface[];
  /** Address of the detail of an interface. */
  href(row: ProxmoxInterface): string;
  /** The open one, by `interfaceId`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
}

export function NetworkList({ connection, node, rows, href, activeId, compact }: NetworkListProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.nw.list", { node });
  const boot = (row: ProxmoxInterface) => t(row.autostart ? "vm.d.yes" : "vm.d.no");
  const columns = useMemo<GridColumn<ProxmoxInterface>[]>(() => {
    const id: GridColumn<ProxmoxInterface> = {
      id: "name",
      header: "ID",
      accessorKey: "name",
      grow: true,
      cell: ({ row: { original } }) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="whitespace-nowrap">{original.name}</span>
          <Marks row={original} />
        </span>
      ),
    };
    const type: GridColumn<ProxmoxInterface> = { id: "type", header: t("pve.type"), nowrap: true, accessorFn: (row) => typeText(row, t) };
    const state: GridColumn<ProxmoxInterface> = { id: "active", header: t("pve.nw.state"), accessorKey: "active", nowrap: true, cell: ({ row: { original } }) => <State row={original} /> };
    const address: GridColumn<ProxmoxInterface> = { id: "address", header: t("pve.nw.address"), nowrap: true, accessorFn: (row) => addressLines(row, t).join(" "), cell: ({ row: { original } }) => <Addresses row={original} /> };
    if (compact && !roomy) return [id, state];
    if (compact) return [id, type, state, address];
    const boots: GridColumn<ProxmoxInterface> = { id: "autostart", header: t("pve.nw.boot"), accessorKey: "autostart", nowrap: true, cell: ({ row: { original } }) => boot(original) };
    // Under 90rem the ports go under the type: six columns do not fit beside the menu.
    if (!roomy) {
      const both: GridColumn<ProxmoxInterface> = {
        ...type,
        nowrap: false,
        header: t("pve.nw.typeParts"),
        cell: ({ row: { original } }) => (
          <span className="flex flex-col">
            <span className="whitespace-nowrap">{typeText(original, t)}</span>
            {partsText(original, t) ? <span className="text-ink-2">{partsText(original, t)}</span> : null}
          </span>
        ),
      };
      return [id, both, state, address, boots];
    }
    return [
      id,
      type,
      state,
      address,
      { id: "parts", header: t("pve.nw.parts"), accessorFn: (row) => partsText(row, t), cell: ({ row: { original } }) => partsText(original, t) || <span className="text-ink-2">—</span> },
      boots,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, compact, roomy]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={rows} rowId={(row) => interfaceId(connection, row)} activeId={activeId} href={href} link="name" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {rows.map((row) => (
        <li key={row.name} data-interface-card={row.name} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card. */}
            <Link href={href(row)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {row.name}
            </Link>
            <State row={row} />
          </span>
          <Meta className="text-sm text-ink-2" items={[typeText(row, t), partsText(row, t)]} />
          {addressLines(row, t).length ? (
            <span className="text-sm">
              <Addresses row={row} />
            </span>
          ) : null}
          <span className="text-sm text-ink-2">
            {t("pve.nw.boot")}: {boot(row)}
          </span>
          {row.management || row.pending || !row.editable ? (
            <span className="flex flex-wrap gap-1.5">
              <Marks row={row} />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Every field of an interface that applies to its type. */
export function InterfaceFacts({ row }: { row: ProxmoxInterface }) {
  const { t } = useI18n();
  const gateways = [row.gateway, row.gateway6].filter((gateway) => gateway !== null);
  return (
    <Facts
      rows={[
        [t("pve.node"), row.node],
        [t("pve.type"), typeText(row, t)],
        [t("pve.nw.state"), <State row={row} />],
        [t("pve.nw.address"), <Addresses row={row} />],
        ["Gateway", gateways.length ? <span className="num">{gateways.join(", ")}</span> : undefined],
        ...(row.type === "bridge" || row.ports.length ? ([[t("pve.nw.f.ports"), row.ports.join(", ")]] as const) : []),
        ...(row.type === "bridge" ? ([[t("pve.nw.f.vlanAware"), t(row.vlanAware ? "vm.d.yes" : "vm.d.no")]] as const) : []),
        ...(row.type === "bond" || row.members.length ? ([[t("pve.nw.f.members"), row.members.join(", ")]] as const) : []),
        ...(row.type === "bond" ? ([[t("pve.nw.f.mode"), row.bondMode], [t("pve.nw.f.primary"), row.bondPrimary]] as const) : []),
        ...(row.type === "vlan" ? ([[t("pve.nw.f.device"), row.vlanDevice], [t("pve.nw.f.vlanId"), row.vlanId]] as const) : []),
        ["MTU", row.mtu],
        [t("pve.nw.boot"), t(row.autostart ? "vm.d.yes" : "vm.d.no")],
        [t("pve.nw.f.comment"), row.comment?.trim() ? <span className="whitespace-pre-line">{row.comment.trim()}</span> : undefined],
      ]}
    />
  );
}

export type LoadInterface = (connection: string, node: string, name: string) => Promise<ProxmoxInterfaceData>;

interface NetworkDetailProps {
  connection: string;
  row: ProxmoxInterface;
  closeHref: string;
  onEdit(): void;
  onRemove(): void;
  load?: LoadInterface;
}

/** One interface beside the list; what uses it is read apart. */
export function NetworkDetail({ connection, row, closeHref, onEdit, onRemove, load = api.proxmoxInterface }: NetworkDetailProps) {
  const { t } = useI18n();
  const whyId = useId();
  // The section reads the network again after a change: what uses the interface follows.
  const use = useResource(() => load(connection, row.node, row.name), [connection, row]);
  const read = use.data?.interface;
  const usedBy = read && read.name === row.name && read.node === row.node ? read.usedBy : undefined;
  const block = removeBlock(row);
  return (
    <DetailPanel
      title={row.name}
      icon={Network}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button onClick={onEdit} disabled={!row.editable} aria-describedby={row.editable ? undefined : whyId}>
            <Pencil size={16} aria-hidden="true" />
            {t("pve.edit")}
          </Button>
          <Button variant="danger" onClick={onRemove} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.nw.remove")}
          </Button>
          {block ? (
            <p id={whyId} className="w-full text-sm text-ink-2">
              {t(`pve.nw.why.${block}`, { node: row.node })}
            </p>
          ) : null}
        </>
      }
    >
      {row.management || row.pending ? (
        <div className="flex flex-col gap-3 text-sm">
          {row.management ? (
            <div className="flex flex-col gap-1">
              <Mark icon={ShieldCheck}>{t("pve.nw.management")}</Mark>
              <p className="text-ink-2">{t("pve.nw.managementWhy", { node: row.node })}</p>
            </div>
          ) : null}
          {row.pending ? (
            <div className="flex flex-col gap-1">
              <Mark icon={Clock} tone="warn">{t("pve.nw.pending")}</Mark>
              <p className="text-ink-2">{t("pve.nw.pendingWhy")}</p>
            </div>
          ) : null}
        </div>
      ) : null}
      <InterfaceFacts row={row} />
      <section className="flex flex-col gap-2 border-t border-rule pt-4">
        <h3 className="text-sm font-medium">{t("pve.nw.usedBy")}</h3>
        {usedBy ? (
          usedBy.guests.length || usedBy.guestsNotRead.length || usedBy.parent || usedBy.vlans.length ? (
            <Facts
              rows={[
                ...(usedBy.guests.length
                  ? [
                      [
                        t("pve.nw.guests"),
                        <ul className="flex flex-col gap-1">
                          {usedBy.guests.map((guest) => (
                            <li key={`${guest.vmid}/${guest.nic}`} className="flex flex-wrap items-baseline gap-x-2">
                              <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                                {guest.name || String(guest.vmid)}
                              </Link>
                              <span className="num text-ink-2">
                                {guest.vmid} {guest.nic}
                              </span>
                            </li>
                          ))}
                        </ul>,
                      ] as const,
                    ]
                  : []),
                ...(usedBy.guestsNotRead.length ? [[t("pve.nw.unread"), t("pve.nw.unreadHelp", { ids: usedBy.guestsNotRead.join(", ") })] as const] : []),
                ...(usedBy.parent ? [[t("pve.nw.parent"), usedBy.parent] as const] : []),
                ...(usedBy.vlans.length ? [[t("pve.nw.vlans"), usedBy.vlans.join(", ")] as const] : []),
              ]}
            />
          ) : (
            <p className="text-sm text-ink-2">{t("pve.nw.unused")}</p>
          )
        ) : use.failed ? (
          <ErrorNote message={t("pve.nw.useError")} retryLabel={t("app.retry")} onRetry={use.reload} />
        ) : (
          <div aria-busy="true" className="flex flex-col gap-2">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
          </div>
        )}
      </section>
    </DetailPanel>
  );
}
