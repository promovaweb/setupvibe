/**
 * Full-page detail for one defined Proxmox storage
 * (`/proxmox/:connection/storage/:storage`, spec 0111, Lote U3).
 *
 * Replaces the side `StorageDetail` panel: renders `PageHeader`
 * in the group band, Edit / Remove / Reload actions below the band, all type
 * fields in a two-column `Facts` grid on mobile, per-node usage meters and who
 * uses the storage.
 */
import { useId, useState } from "react";
import { ArrowLeft, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxStorageDefinition, ProxmoxStorageUse } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { Meta } from "./Meta.tsx";
import { failureKey, failureKind, guestHref, share } from "./model.ts";
import { serverHref } from "./routes.ts";
import { heldCounts, removeBlock } from "./storage.ts";
import { StorageDialog } from "./StorageDialog.tsx";
import { StorageFacts, StorageMarks } from "./StorageList.tsx";
import { StorageRemoveDialog } from "./StorageRemoveDialog.tsx";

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
    ...([["pve.sg.disks", disks], ["pve.sg.images", images], ["pve.sg.c.backup", backups], ["pve.sg.c.snippets", snippets]] as const)
      .filter(([, count]) => count > 0)
      .map(([key, count]) => [t(key), <span className="num">{count}</span>] as const),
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
  return rows.length ? <Facts columns rows={rows} /> : <p className="text-sm text-ink-2">{t("pve.sg.unused")}</p>;
}

export function StorageDetailPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; storage?: string }>();
  const connection = decodeSegment(params.connection);
  const name = decodeSegment(params.storage);
  const backHref = serverHref(connection, "storage");
  const whyId = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"edit" | "remove">();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxStorages(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const nodes = server.data?.connections.find((entry) => entry.name === connection)?.nodes.map((node) => node.name) ?? [];
  const row: ProxmoxStorageDefinition | undefined = list.data?.storages.find((entry) => entry.name === name);

  const use = useResource(() => (row ? api.proxmoxStorage(connection, row.name) : Promise.resolve(undefined)), [connection, row?.name, turn]);
  const usedBy = use.data?.storage.name === name ? use.data.storage.usedBy : undefined;
  const block = row ? removeBlock(row) : undefined;
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={row?.name ?? name}
        icon={conceptIcon("storage")}
        meta={row ? <div className="flex flex-wrap items-center gap-2"><StorageMarks row={row} /></div> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {row ? (
              <>
                <Button onClick={() => setAsked("edit")} disabled={block === "other"} aria-describedby={block === "other" ? whyId : undefined}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("remove")} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.sg.remove")}
                </Button>
              </>
            ) : null}
            <Button type="button" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {list.loading && !row ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(reason === "pve.err.forbidden" ? "pve.sg.forbidden.fix" : `${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : row ? (
        <div className="flex flex-col gap-gutter">
          {block ? (
            <p id={whyId} className="text-sm text-ink-2">
              {t(`pve.sg.why.${block}`)}
            </p>
          ) : null}
          <Panel aria-labelledby="sv-pve-storage-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-storage-facts" title={t("pve.dt.details")} icon={conceptIcon("storage")} />
            <div className="p-4">
              <StorageFacts row={row} columns />
            </div>
          </Panel>
          {row.usage.length ? (
            <Panel aria-labelledby="sv-pve-storage-nodes" style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id="sv-pve-storage-nodes" title={t("pve.sg.perNode")} icon={conceptIcon("host")} />
              <div className="flex flex-col gap-3 p-4">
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
              </div>
            </Panel>
          ) : null}
          <Panel aria-labelledby="sv-pve-storage-used" style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-storage-used" title={t("pve.sg.usedBy")} icon={conceptIcon("vm")} />
            <div className="p-4">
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
            </div>
          </Panel>
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={conceptIcon("storage")}
          title={t("pve.dt.notFound.storage")}
          body={t("pve.dt.notFoundBody", { id: name, name: connection })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
          }
        />
      )}

      {asked === "edit" && row ? (
        <StorageDialog
          connection={connection}
          nodes={nodes}
          taken={[]}
          row={row}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "remove" && row ? (
        <StorageRemoveDialog
          connection={connection}
          row={row}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
