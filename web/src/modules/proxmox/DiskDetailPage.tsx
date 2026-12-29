/**
 * Full-page details for one physical disk (`/proxmox/:connection/disks/device/:node/:path`)
 * and one disk pool (`/proxmox/:connection/disks/pool/:pool`) (spec 0111, Lote U3).
 */
import { useId, useState } from "react";
import { ArrowLeft, Eraser, RefreshCw, TableProperties, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton, type MeterTone } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { PartitionList, Smart } from "./DiskDetail.tsx";
import { DiskInitDialog } from "./DiskInitDialog.tsx";
import { DiskPath, DiskWhoList, Health, Serial, SystemMark, Usage } from "./DiskParts.tsx";
import { DiskPoolRemoveDialog } from "./DiskPoolRemoveDialog.tsx";
import { PoolHealth, PoolSpace, ZfsTree } from "./DiskPools.tsx";
import { DiskWipeDialog } from "./DiskWipeDialog.tsx";
import { initBlock, poolKey, wearTone, wipeBlock } from "./disks.ts";
import { failureKey, failureKind } from "./model.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { poolLocalKey, serverHref } from "./routes.ts";

const METER: Record<string, MeterTone> = { ok: "ok", warn: "warn", error: "error" };

export function DiskDetailPage() {
  const { t, language } = useI18n();
  const params = useParams<{ connection?: string; node?: string; path?: string }>();
  const connection = decodeSegment(params.connection);
  const node = decodeSegment(params.node);
  const path = decodeSegment(params.path);
  const backHref = serverHref(connection, "disks");
  const why = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"init" | "wipe">();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxDisks(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const row = list.data?.disks.find((entry) => entry.node === node && entry.path === path);
  const read = useResource(() => (row ? api.proxmoxDisk(connection, row.node, row.path) : Promise.resolve(undefined)), [connection, row?.node, row?.path, turn]);
  const smart = read.data?.disk.path === path && read.data.disk.node === node ? read.data.disk.smart : undefined;
  const init = row ? initBlock(row, t) : undefined;
  const wipe = row ? wipeBlock(row, t) : undefined;
  const same = init !== undefined && wipe !== undefined;
  const wear = row?.wearoutUsedPercent ?? null;
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={row?.path ?? path}
        icon={conceptIcon("disk")}
        meta={row?.system ? <SystemMark /> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {row && !row.system ? (
              <>
                <Button onClick={() => setAsked("init")} disabled={init !== undefined} aria-describedby={init ? `${why}-init` : undefined}>
                  <TableProperties size={16} aria-hidden="true" />
                  {t("pve.dk.init")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("wipe")} disabled={wipe !== undefined} aria-describedby={wipe ? `${why}-${same ? "init" : "wipe"}` : undefined}>
                  <Eraser size={16} aria-hidden="true" />
                  {t("pve.dk.wipe")}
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
        <ErrorNote message={t(reason)} hint={t(reason === "pve.err.forbidden" ? "pve.dk.forbidden.fix" : `${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : row ? (
        <div className="flex flex-col gap-gutter">
          {row.system ? <p className="text-sm text-ink-2">{t("pve.dk.why.system")}</p> : null}
          {!row.system && init ? <p id={`${why}-init`} className="text-sm text-ink-2">{t(init.key, init.values)}</p> : null}
          {!row.system && wipe && !same ? <p id={`${why}-wipe`} className="text-sm text-ink-2">{t(wipe.key, wipe.values)}</p> : null}
          {row.attention.map((item) => (
            <PlanWarning key={item}>{t(`pve.dk.replace.${item}`)}</PlanWarning>
          ))}
          <Panel aria-labelledby="sv-pve-disk-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-disk-facts" title={t("pve.dt.details")} icon={conceptIcon("disk")} />
            <div className="flex flex-col gap-4 p-4">
              <Facts
                columns
                rows={[
                  [t("pve.dk.model"), row.model],
                  [t("pve.dk.serial"), <Serial serial={row.serial} bare />],
                  [t("pve.dk.size"), row.sizeBytes === null ? null : <span className="num">{bytes(row.sizeBytes, language)}</span>],
                  [t("pve.node"), row.node],
                  [t("pve.type"), t(`pve.dk.type.${row.type}`)],
                  [t("pve.dk.use"), <Usage disk={row} />],
                  [t("pve.dk.health"), <Health healthy={row.healthy} />],
                  ...(wear === null ? [[t("pve.dk.wear"), t("pve.dk.untold")] as const] : []),
                  [t("pve.dk.gpt"), t(row.gpt ? "pve.dk.yes" : "pve.dk.no")],
                  ...(row.vendor ? [[t("pve.dk.vendor"), row.vendor] as const] : []),
                  ...(row.wwn ? [["WWN", <span className="font-mono text-xs wrap-anywhere">{row.wwn}</span>] as const] : []),
                  ...(row.byId ? [[t("pve.dk.byId"), <span className="font-mono text-xs wrap-anywhere">{row.byId}</span>] as const] : []),
                ]}
              />
              {wear === null ? null : <MeterRow label={t("pve.dk.wear")} meterLabel={t("pve.dk.wearOf", { path: row.path })} value={t("pve.dk.used", { n: wear })} percent={wear} tone={METER[wearTone(row)]} bare />}
            </div>
          </Panel>
          <Panel aria-labelledby="sv-pve-disk-parts" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-disk-parts" title={t("pve.dk.partitions")} icon={conceptIcon("storage")} />
            <div className="p-4">
              {row.partitions.length ? <PartitionList disk={row} labelledBy="sv-pve-disk-parts" /> : <p className="text-sm text-ink-2">{t("pve.dk.noPartitions")}</p>}
            </div>
          </Panel>
          <Panel aria-labelledby="sv-pve-disk-smart" style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-disk-smart" title={t("pve.dk.smart")} icon={conceptIcon("health")} />
            <div className="p-4">
              {smart ? (
                <Smart smart={smart} labelledBy="sv-pve-disk-smart" />
              ) : read.failed ? (
                <ErrorNote message={t("pve.dk.smart.error")} retryLabel={t("app.retry")} onRetry={read.reload} />
              ) : (
                <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-full" />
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
          icon={conceptIcon("disk")}
          title={t("pve.dt.notFound.disk")}
          body={t("pve.dt.notFoundBody", { id: `${node}:${path}`, name: connection })}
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

      {asked === "init" && row ? (
        <DiskInitDialog
          connection={connection}
          disk={row}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "wipe" && row ? (
        <DiskWipeDialog
          connection={connection}
          disk={row}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
    </>
  );
}

export function PoolDetailPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; pool?: string }>();
  const connection = decodeSegment(params.connection);
  const target = decodeSegment(params.pool);
  const backHref = serverHref(connection, "disks");
  const why = useId();

  const [turn, setTurn] = useState(0);
  const [removing, setRemoving] = useState(false);

  const list = useResource(() => api.proxmoxDiskPools(connection), [connection, turn]);
  const pool = list.data?.pools.find((entry) => poolLocalKey(entry) === target);
  const isZfs = pool?.kind === "zfs";
  const read = useResource(() => (pool && isZfs ? api.proxmoxDiskPool(connection, pool) : Promise.resolve(undefined)), [connection, pool?.name, pool?.node, turn]);
  const zfs = pool && read.data && poolKey(connection, read.data.pool) === poolKey(connection, pool) ? read.data.pool.zfs : undefined;

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={pool?.name ?? target}
        icon={conceptIcon("storage")}
        meta={pool ? <div className="flex flex-wrap items-center gap-2"><PoolHealth pool={pool} />{pool.system ? <SystemMark /> : null}</div> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {pool ? (
              <Button variant="danger" onClick={() => setRemoving(true)} disabled={pool.system} aria-describedby={pool.system ? why : undefined}>
                <Trash2 size={16} aria-hidden="true" />
                {t("pve.removeShort")}
              </Button>
            ) : null}
            <Button type="button" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {list.loading && !pool ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t("pve.dk.poolsError")} retryLabel={t("app.retry")} onRetry={reload} />
      ) : pool ? (
        <div className="flex flex-col gap-gutter">
          {pool.system ? <p id={why} className="text-sm text-ink-2">{t("pve.dk.why.systemPool")}</p> : null}
          <Panel aria-labelledby="sv-pve-pool-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-pool-facts" title={t("pve.dt.details")} icon={conceptIcon("storage")} />
            <div className="flex flex-col gap-4 p-4">
              <PoolSpace pool={pool} />
              <Facts
                columns
                rows={[
                  [t("pve.type"), t(`pve.dk.kind.${pool.kind}`)],
                  [t("pve.node"), pool.node],
                  ...(isZfs ? [[t("pve.dk.health"), <PoolHealth pool={pool} />] as const] : []),
                  ...(pool.volumeGroup ? [[t("pve.dk.volumeGroup"), pool.volumeGroup] as const] : []),
                  ...(pool.logicalVolumes === null ? [] : [[t("pve.dk.volumes"), pool.logicalVolumes] as const]),
                  ...(pool.mountPoint ? [[t("pve.dk.mountPoint"), <DiskPath>{pool.mountPoint}</DiskPath>] as const] : []),
                  ...(pool.filesystem ? [[t("pve.dk.filesystem"), pool.filesystem] as const] : []),
                  [t("pve.dk.storage"), pool.storages === null ? t("pve.dk.storageNotRead") : pool.storages.map((storage) => storage.name).join(", ") || t("pve.dk.noStorage")],
                ]}
              />
            </div>
          </Panel>
          <Panel aria-labelledby="sv-pve-pool-disks" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-pool-disks" title={t("pve.dk.disks")} icon={conceptIcon("disk")} />
            <div className="flex flex-col gap-2 p-4">
              {pool.disks.length ? (
                <>
                  <DiskWhoList disks={pool.disks} labelledBy="sv-pve-pool-disks" />
                  {pool.disksInferred ? <p className="text-sm text-ink-2">{t("pve.dk.inferred")}</p> : null}
                </>
              ) : (
                <p className="text-sm text-ink-2">{t("pve.dk.diskUnknown")}</p>
              )}
            </div>
          </Panel>
          {isZfs ? (
            <Panel aria-labelledby="sv-pve-pool-zfs" style={enter(3)} className="enter-rise h-auto">
              <PanelHeader id="sv-pve-pool-zfs" title={t("pve.dk.poolDisks")} icon={conceptIcon("storage")} />
              <div className="p-4">
                {zfs ? (
                  <div className="flex flex-col gap-3">
                    {zfs.status || zfs.action ? (
                      <PlanWarning>
                        {[zfs.status, zfs.action].filter(Boolean).map((line) => (
                          <span key={line} className="block">{line}</span>
                        ))}
                      </PlanWarning>
                    ) : null}
                    <ZfsTree zfs={zfs} labelledBy="sv-pve-pool-zfs" />
                    <Facts columns rows={[[t("pve.dk.state"), zfs.state], [t("pve.dk.scan"), zfs.scan ?? t("pve.dk.noScan")], [t("pve.dk.errors"), zfs.errors]]} />
                  </div>
                ) : read.failed ? (
                  <ErrorNote message={t("pve.dk.poolError")} retryLabel={t("app.retry")} onRetry={read.reload} />
                ) : (
                  <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-2/3" />
                  </div>
                )}
              </div>
            </Panel>
          ) : null}
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={conceptIcon("storage")}
          title={t("pve.dt.notFound.pool")}
          body={t("pve.dt.notFoundBody", { id: target, name: connection })}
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

      {removing && pool ? (
        <DiskPoolRemoveDialog
          connection={connection}
          pool={pool}
          onClose={(changed) => {
            setRemoving(false);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
