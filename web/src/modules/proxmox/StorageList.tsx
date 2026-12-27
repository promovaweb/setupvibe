/**
 * The defined storages of a server (spec 0100, T029): a grid of the full
 * width whose whole row opens the detail and, under 40rem, a list of cards
 * with the same link. The detail tells the fields of the type, the use on each
 * node, who uses the storage and holds the two actions; one that is off says
 * why. Of a password it only says whether there is one.
 */
import { useId, useMemo } from "react";
import { Eye, Lock, Pencil, Share2, Trash2, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Meter, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxStorageData, ProxmoxStorageDefinition, ProxmoxStorageField, ProxmoxStorageUse } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { guestHref, share } from "./model.ts";
import { contentsText, fieldText, fieldValue, heldCounts, inactiveNodes, nodesText, removeBlock, storageId, summedUse, takesPassword, TYPES, typeText } from "./storage.ts";

function Mark({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {children}
    </span>
  );
}

const marked = (row: ProxmoxStorageDefinition) => row.system || row.shared || !row.editable;

function Marks({ row }: { row: ProxmoxStorageDefinition }) {
  const { t } = useI18n();
  return (
    <>
      {row.system ? <Mark icon={Lock}>{t("pve.sg.system")}</Mark> : null}
      {row.shared ? <Mark icon={Share2}>{t("pve.sg.shared")}</Mark> : null}
      {row.editable ? null : <Mark icon={Eye}>{t("pve.sg.readOnly")}</Mark>}
    </>
  );
}

function State({ row }: { row: ProxmoxStorageDefinition }) {
  const { t } = useI18n();
  const inactive = inactiveNodes(row);
  if (!row.enabled) return <StatusBadge tone="off">{t("pve.sg.off")}</StatusBadge>;
  return inactive.length ? <StatusBadge tone="warn">{t("pve.sg.inactiveOn", { nodes: inactive.join(", ") })}</StatusBadge> : <StatusBadge tone="ok">{t("pve.sg.on")}</StatusBadge>;
}

/** The use of all the nodes together, in text and in a bar. */
function Use({ row, narrow }: { row: ProxmoxStorageDefinition; /** The text may take two lines. */ narrow?: boolean }) {
  const { t, language } = useI18n();
  const sum = summedUse(row);
  if (!sum) return <span className="text-ink-2">{t("pve.sg.noUse")}</span>;
  const percent = share(sum.used, sum.total) ?? 0;
  return (
    <span className={cn("flex flex-col gap-1.5", narrow ? "min-w-24" : "min-w-36")}>
      <span className={cn("num", narrow || "whitespace-nowrap")}>{t("pve.of", { used: bytes(sum.used, language), total: bytes(sum.total, language) })}</span>
      <Meter value={percent} label={t("pve.sg.sum", { name: row.name })} tone={toneOf(percent)} />
    </span>
  );
}

interface StorageListProps {
  connection: string;
  rows: readonly ProxmoxStorageDefinition[];
  /** Address of the detail of a storage. */
  href(row: ProxmoxStorageDefinition): string;
  /** The open one, by `storageId`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
}

export function StorageList({ connection, rows, href, activeId, compact }: StorageListProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.sg.list", { name: connection });
  const columns = useMemo<GridColumn<ProxmoxStorageDefinition>[]>(() => {
    const id: GridColumn<ProxmoxStorageDefinition> = {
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
    const type: GridColumn<ProxmoxStorageDefinition> = { id: "type", header: t("pve.type"), nowrap: true, accessorFn: (row) => typeText(row, t) };
    const contents: GridColumn<ProxmoxStorageDefinition> = { id: "content", header: t("pve.sg.contents"), accessorFn: (row) => contentsText(row.content, t), cell: ({ row: { original } }) => <span className="block min-w-48">{contentsText(original.content, t)}</span> };
    const nodes: GridColumn<ProxmoxStorageDefinition> = { id: "nodes", header: t("pve.sg.nodes"), accessorFn: (row) => nodesText(row.nodes, t) };
    const state: GridColumn<ProxmoxStorageDefinition> = { id: "enabled", header: t("pve.sg.state"), accessorFn: (row) => (row.enabled ? inactiveNodes(row).length : -1), cell: ({ row: { original } }) => <State row={original} /> };
    const use: GridColumn<ProxmoxStorageDefinition> = {
      id: "use",
      header: t("pve.sg.use"),
      accessorFn: (row) => {
        const sum = summedUse(row);
        return sum ? sum.used / sum.total : -1;
      },
      cell: ({ row: { original } }) => <Use row={original} narrow={!roomy} />,
    };
    if (compact) return roomy ? [id, type, state, use] : [id, state];
    if (roomy) return [id, type, contents, nodes, state, use];
    // Under 90rem the contents go under the type: six columns do not fit beside the menu.
    const both: GridColumn<ProxmoxStorageDefinition> = {
      ...type,
      nowrap: false,
      header: t("pve.sg.typeContents"),
      cell: ({ row: { original } }) => (
        <span className="flex flex-col">
          <span>{typeText(original, t)}</span>
          <span className="text-ink-2">{contentsText(original.content, t)}</span>
        </span>
      ),
    };
    return [id, both, nodes, state, use];
  }, [t, compact, roomy]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={rows} rowId={(row) => storageId(connection, row)} activeId={activeId} href={href} link="name" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {rows.map((row) => (
        <li key={row.name} data-storage-card={row.name} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card. */}
            <Link href={href(row)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {row.name}
            </Link>
            <State row={row} />
          </span>
          <span className="text-sm text-ink-2">{typeText(row, t)}</span>
          <span className="text-sm text-ink-2">{contentsText(row.content, t)}</span>
          <span className="text-sm text-ink-2">
            {t("pve.sg.nodes")}: {nodesText(row.nodes, t)}
          </span>
          <span className="text-sm">
            <Use row={row} />
          </span>
          {marked(row) ? (
            <span className="flex flex-wrap gap-1.5">
              <Marks row={row} />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Every field of a storage that applies to its type; of the secrets, only whether they exist. */
export function StorageFacts({ row }: { row: ProxmoxStorageDefinition }) {
  const { t } = useI18n();
  // Of a type that is only read, what Proxmox answered.
  const fields = row.type === "other" ? (Object.keys(row.fields) as ProxmoxStorageField[]).filter((field) => row.fields[field]) : [...TYPES[row.type].fixed, ...TYPES[row.type].optional];
  return (
    <Facts
      rows={[
        [t("pve.type"), typeText(row, t)],
        [t("pve.sg.state"), <State row={row} />],
        [t("pve.sg.contents"), contentsText(row.content, t)],
        [t("pve.sg.nodes"), nodesText(row.nodes, t)],
        ...fields.map((field) => [fieldText(field, t), row.fields[field] ? <span className="wrap-anywhere">{fieldValue(field, row.fields[field], t)}</span> : undefined] as const),
        ...(takesPassword(row.type) ? [[t("pve.sg.f.password"), t(row.hasPassword ? "pve.sg.passwordSet" : "pve.sg.passwordNone")] as const] : []),
        ...(row.type === "pbs" ? [[t("pve.sg.key"), t(row.hasEncryptionKey ? "pve.sg.keySet" : "pve.sg.keyNone")] as const] : []),
      ]}
    />
  );
}

function UsedBy({ connection, usedBy }: { connection: string; usedBy: ProxmoxStorageUse }) {
  const { t } = useI18n();
  const { disks, images, backups, snippets } = heldCounts(usedBy);
  const unread = [
    ...(usedBy.nodesNotRead.length ? [t("pve.sg.unreadNodes", { names: usedBy.nodesNotRead.join(", ") })] : []),
    ...(usedBy.guestsNotRead.length ? [t("pve.sg.unreadGuests", { ids: usedBy.guestsNotRead.join(", ") })] : []),
  ];
  const rows = [
    ...(usedBy.guests.length
      ? [
          [
            t("pve.sg.guests"),
            <ul className="flex flex-col gap-1">
              {usedBy.guests.map((guest) => (
                <li key={guest.vmid} className="flex flex-wrap items-baseline gap-x-2">
                  <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                    {guest.name || String(guest.vmid)}
                  </Link>
                  <span className="num text-ink-2">{guest.vmid}</span>
                </li>
              ))}
            </ul>,
          ] as const,
        ]
      : []),
    ...([["pve.sg.disks", disks], ["pve.sg.images", images], ["pve.sg.c.backup", backups], ["pve.sg.c.snippets", snippets]] as const).filter(([, count]) => count > 0).map(([key, count]) => [t(key), <span className="num">{count}</span>] as const),
    ...(usedBy.jobs === null
      ? [[t("pve.sg.jobs"), t("pve.sg.jobsUnread")] as const]
      : usedBy.jobs.length
        ? [
            [
              t("pve.sg.jobs"),
              <ul className="flex flex-col gap-1">
                {usedBy.jobs.map((job) => (
                  <li key={job.id}>
                    <Meta items={[job.id, job.schedule ? <span className="text-ink-2">{job.schedule}</span> : null, job.enabled ? null : <span className="text-ink-2">{t("pve.sg.jobOff")}</span>]} />
                  </li>
                ))}
              </ul>,
            ] as const,
          ]
        : []),
    ...(unread.length
      ? [
          [
            t("pve.sg.unread"),
            <span className="flex flex-col gap-1">
              {unread.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>,
          ] as const,
        ]
      : []),
  ];
  return rows.length ? <Facts rows={rows} /> : <p className="text-sm text-ink-2">{t("pve.sg.unused")}</p>;
}

export type LoadStorage = (connection: string, name: string) => Promise<ProxmoxStorageData>;

interface StorageDetailProps {
  connection: string;
  row: ProxmoxStorageDefinition;
  closeHref: string;
  onEdit(): void;
  onRemove(): void;
  load?: LoadStorage;
}

/** One storage beside the list; who uses it is read apart. */
export function StorageDetail({ connection, row, closeHref, onEdit, onRemove, load = api.proxmoxStorage }: StorageDetailProps) {
  const { t, language } = useI18n();
  const whyId = useId();
  // The section reads the storages again after a change: who uses this one follows.
  const use = useResource(() => load(connection, row.name), [connection, row]);
  const usedBy = use.data?.storage.name === row.name ? use.data.storage.usedBy : undefined;
  const block = removeBlock(row);
  return (
    <DetailPanel
      title={row.name}
      icon={conceptIcon("storage")}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button onClick={onEdit} disabled={block === "other"} aria-describedby={block === "other" ? whyId : undefined}>
            <Pencil size={16} aria-hidden="true" />
            {t("pve.edit")}
          </Button>
          <Button variant="danger" onClick={onRemove} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.sg.remove")}
          </Button>
          {block ? (
            <p id={whyId} className="w-full text-sm text-ink-2">
              {t(`pve.sg.why.${block}`)}
            </p>
          ) : null}
        </>
      }
    >
      {/* The panel of a narrow screen gives no space between its children. */}
      <div className="flex flex-col gap-4">
        {marked(row) ? (
          <div className="flex flex-wrap gap-1.5">
            <Marks row={row} />
          </div>
        ) : null}
        <StorageFacts row={row} />
        {row.usage.length ? (
          <section className="flex flex-col gap-3 border-t border-rule pt-4">
            <h3 className="text-sm font-medium">{t("pve.sg.perNode")}</h3>
            {row.usage.map(({ node, active, used, total }) => {
              const percent = share(used, total);
              return active && percent !== undefined ? (
                <MeterRow key={node} label={node} meterLabel={t("pve.m.storage", { name: row.name, node })} value={t("pve.of", { used: bytes(used!, language), total: bytes(total!, language) })} percent={percent} />
              ) : (
                <div key={node} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium">{node}</span>
                  <StatusBadge tone={active ? "off" : "warn"}>{t(active ? "pve.sg.noUse" : "pve.sg.inactive")}</StatusBadge>
                </div>
              );
            })}
          </section>
        ) : null}
        <section className="flex flex-col gap-2 border-t border-rule pt-4">
          <h3 className="text-sm font-medium">{t("pve.sg.usedBy")}</h3>
          {usedBy ? (
            <UsedBy connection={connection} usedBy={usedBy} />
          ) : use.failed ? (
            <ErrorNote message={t("pve.sg.useError")} retryLabel={t("app.retry")} onRetry={use.reload} />
          ) : (
            <div aria-busy="true" className="flex flex-col gap-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          )}
        </section>
      </div>
    </DetailPanel>
  );
}
