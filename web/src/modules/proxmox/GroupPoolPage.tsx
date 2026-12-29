/**
 * The page of a resource pool of Proxmox (spec 0108, T029;
 * `/proxmox/:connection/groups/pools/:pool`): what its members use together,
 * the machines in a grid whose rows can be marked for an action on a group,
 * and its storages. Edit, Add machines and Remove open their forms; the
 * removal of a pool with members is refused with the members.
 */
import { useMemo, useState } from "react";
import { ArrowLeft, FolderPlus, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Meter, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes, percent } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxData, ProxmoxPoolDetail, ProxmoxPoolUsage } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { GroupActions, useGuestSelection } from "./BulkBar.tsx";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import type { ReadGroups } from "./groups.ts";
import { groupFailure } from "./GroupParts.tsx";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestList } from "./GuestList.tsx";
import type { GuestRow } from "./model.ts";
import { useNodeResource } from "./NodeRegion.tsx";
import { PoolForm, PoolMembersDialog } from "./PoolDialog.tsx";
import { PoolRemoveDialog } from "./PoolRemoveDialog.tsx";
import { serverHref } from "./routes.ts";

interface GroupPoolPageProps {
  /** The stories give their own reads. */
  read?: ReadGroups;
  load?(): Promise<ProxmoxData>;
}

type Ask = "edit" | "add" | "remove";

/** What the members of a pool use together, as three meters. */
export function PoolUsage({ usage }: { usage: ProxmoxPoolUsage }) {
  const { t, language } = useI18n();
  const share = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);
  const rows: Array<{ label: string; value: number | null; text: string }> = [
    { label: t("pve.gr.cpu"), value: usage.cpuUsed === null || !usage.cores ? null : share(usage.cpuUsed, usage.cores), text: usage.cpuUsed === null ? t("pve.gr.noMeasure") : t("pve.gr.cpuOf", { used: usage.cpuUsed.toFixed(2), cores: usage.cores }) },
    { label: t("pve.gr.memory"), value: usage.memTotalBytes ? share(usage.memUsedBytes, usage.memTotalBytes) : null, text: usage.memTotalBytes ? t("pve.of", { used: bytes(usage.memUsedBytes, language), total: bytes(usage.memTotalBytes, language) }) : t("pve.gr.noMeasure") },
    { label: t("pve.gr.disk"), value: usage.diskTotalBytes ? share(usage.diskUsedBytes, usage.diskTotalBytes) : null, text: usage.diskTotalBytes ? t("pve.of", { used: bytes(usage.diskUsedBytes, language), total: bytes(usage.diskTotalBytes, language) }) : t("pve.gr.noMeasure") },
  ];
  return (
    <dl className="grid gap-x-8 gap-y-4 p-4 sm:grid-cols-3">
      {rows.map((row) => (
        <div key={row.label} className="flex min-w-0 flex-col gap-1.5">
          <dt className="text-sm text-ink-2">{row.label}</dt>
          <dd className="flex flex-col gap-1.5">
            <span className={row.value === null ? "text-sm text-ink-2" : "num text-sm font-medium"}>
              {row.value === null ? row.text : `${percent(row.value)} · ${row.text}`}
            </span>
            {row.value === null ? null : <Meter label={row.label} value={row.value} tone={row.value >= 90 ? "error" : row.value >= 75 ? "warn" : "accent"} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function GroupPoolPage({ read = api.proxmoxGroupsRead, load = api.proxmox }: GroupPoolPageProps) {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; pool?: string }>();
  const connection = decodeSegment(params.connection);
  const poolid = decodeSegment(params.pool);
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState<Ask>();
  const [guestAsk, setGuestAsk] = useState<GuestAsk>();
  const detail = useNodeResource(() => read(connection, "pools/detail", { pool: poolid }), [connection, poolid, turn]);
  const pool: ProxmoxPoolDetail | undefined = detail.data?.pool;
  const server = useResource(() => load().catch(() => undefined), [turn]);
  const place = server.data?.connections.find((entry) => entry.name === connection);
  // The pool of every machine, for the form that puts machines in this one; read only when it opens.
  const others = useResource(async () => {
    if (ask !== "add") return undefined;
    const list = (await read(connection, "pools")).pools;
    const details = await Promise.all(list.map((entry) => read(connection, "pools/detail", { pool: entry.poolid }).catch(() => undefined)));
    return new Map(details.flatMap((entry) => (entry ? entry.pool.guests.map((guest) => [guest.vmid, entry.pool.poolid] as const) : [])));
  }, [ask, connection]);

  const rows = useMemo<GuestRow[]>(() => (pool?.guests ?? []).map((guest) => ({ ...guest, connection, uptimeSeconds: null })), [pool, connection]);
  const picked = useGuestSelection(rows);
  const failure = groupFailure(detail.failure, t);
  const reload = () => setTurn((value) => value + 1);
  const close = (changed: boolean) => {
    setAsk(undefined);
    if (changed) reload();
  };
  const notFound = detail.failed && (detail.failure as { status?: number } | undefined)?.status === 404;

  return (
    <>
      <PageHeader
        title={poolid}
        icon={conceptIcon("bundles")}
        meta={pool?.comment ? <p className="text-sm text-ink-2">{pool.comment}</p> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={serverHref(connection, "groups")}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("pve.gr.backGroups")}</ActionText>
              </Link>
            </Button>
            {pool ? (
              <>
                <Button onClick={() => setAsk("edit")}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.gr.edit")}
                </Button>
                <Button onClick={() => setAsk("add")}>
                  <FolderPlus size={16} aria-hidden="true" />
                  {t("pve.gr.addMembers")}
                </Button>
                <Button variant="danger" onClick={() => setAsk("remove")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.gr.remove")}
                </Button>
              </>
            ) : null}
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {!pool && detail.loading ? (
        <DetailSkeleton />
      ) : notFound ? (
        <EmptyNote icon={conceptIcon("bundles")} title={t("pve.dt.notFound.pool")} body={t("pve.dt.notFoundBody", { id: poolid, name: connection })} className="max-w-none" action={<Button onClick={() => navigate(serverHref(connection, "groups"))}>{t("pve.gr.backGroups")}</Button>} />
      ) : !pool ? (
        <ErrorNote message={failure.title} hint={failure.hint} retryLabel={t("app.retry")} onRetry={detail.reload} />
      ) : (
        <div className="flex min-w-0 flex-col gap-gutter">
          <Panel aria-labelledby="sv-pve-pool-usage" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-pool-usage" title={t("pve.gr.usage")} icon={conceptIcon("load")} />
            <PoolUsage usage={pool.usage} />
          </Panel>
          <Panel aria-labelledby="sv-pve-pool-guests" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-pool-guests" title={t("pve.gr.membersTitle")} icon={conceptIcon("vm")} />
            {rows.length ? (
              <>
                <div className="px-4 pt-3">
                  <GroupActions connection={connection} marked={picked.marked} pool={poolid} onClear={picked.clear} onChanged={reload} read={read} />
                </div>
                <GuestList rows={rows} label={t("pve.gr.members", { name: poolid })} onAction={setGuestAsk} selection={picked.grid} />
              </>
            ) : (
              <EmptyNote framed={false} className="p-4" icon={conceptIcon("vmStopped")} title={t("pve.gr.noMembers")} body={t("pve.gr.noMembersBody")} />
            )}
          </Panel>
          <Panel aria-labelledby="sv-pve-pool-storages" style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-pool-storages" title={t("pve.gr.poolStorages")} icon={conceptIcon("storage")} />
            {pool.storages.length ? (
              <ul className="grid gap-3 p-4 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))]">
                {pool.storages.map((entry) => (
                  <li key={`${entry.node}/${entry.storage}`} className="flex min-w-0 flex-col gap-1.5 rounded-md border border-rule px-3 py-2.5 text-sm">
                    <span className="font-medium wrap-anywhere">{entry.storage}</span>
                    <span className="text-ink-2">{[entry.node, entry.type].filter(Boolean).join(" · ")}</span>
                    {entry.totalBytes ? (
                      <>
                        <span className="num text-ink-2">{t("pve.of", { used: bytes(entry.usedBytes ?? 0, language), total: bytes(entry.totalBytes, language) })}</span>
                        <Meter label={entry.storage} value={((entry.usedBytes ?? 0) / entry.totalBytes) * 100} />
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-ink-2">{t("pve.gr.noPoolStorages")}</p>
            )}
          </Panel>
        </div>
      )}

      {ask === "edit" && pool ? <PoolForm connection={connection} pool={pool} onClose={close} /> : null}
      {ask === "add" && pool && others.data ? (
        <PoolMembersDialog
          connection={connection}
          poolid={poolid}
          guests={(place?.guests ?? []).map((guest) => ({ vmid: guest.vmid, name: guest.name, template: guest.template, pool: others.data!.get(guest.vmid) ?? null }))}
          storages={[...new Set((place?.storage ?? []).map((entry) => entry.name))].sort().map((name) => ({ name, inPool: pool.storages.some((entry) => entry.storage === name) }))}
          onClose={close}
        />
      ) : null}
      {ask === "remove" ? (
        <PoolRemoveDialog
          connection={connection}
          poolid={poolid}
          onClose={(removed) => {
            setAsk(undefined);
            if (removed) navigate(serverHref(connection, "groups"));
          }}
        />
      ) : null}
      {guestAsk ? (
        <GuestActionDialog
          {...guestAsk}
          onClose={(changed) => {
            setGuestAsk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
    </>
  );
}
