/**
 * The pools over the disks (spec 0105, T029): a card for each one, by kind,
 * whose whole surface opens the detail, and the detail itself, where a ZFS pool
 * brings its state, the tree of disks with the errors and the last check. A
 * pool of the system keeps Remove off, with the reason.
 */
import { useId } from "react";
import { Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Meter, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxDiskPool, ProxmoxDiskPoolDetail, ProxmoxZfsDevice } from "../../lib/types.ts";
import { Part } from "./AccessParts.tsx";
import { poolKey, type ReadDisks } from "./disks.ts";
import { DiskPath, DiskWhoList, SystemMark } from "./DiskParts.tsx";
import { Meta } from "./Meta.tsx";
import { share } from "./model.ts";
import { PlanWarning } from "./NetworkOperation.tsx";

function PoolHealth({ pool }: { pool: ProxmoxDiskPool }) {
  const { t } = useI18n();
  if (pool.healthy === null) return null;
  return <StatusBadge tone={pool.healthy ? "ok" : "error"}>{pool.healthy ? t("pve.dk.healthy") : t("pve.dk.sick", { state: pool.health ?? "" })}</StatusBadge>;
}

/** The free space in text and the used one in a bar. */
function PoolSpace({ pool }: { pool: ProxmoxDiskPool }) {
  const { t, language } = useI18n();
  const { sizeBytes: size, freeBytes: free } = pool;
  const used = size === null || free === null ? undefined : share(size - free, size);
  if (used === undefined) return <span className="text-sm text-ink-2">{t("pve.dk.noSize")}</span>;
  return (
    <span className="flex flex-col gap-1.5 text-sm">
      <span className="num">{t("pve.dk.freeOf", { free: bytes(free!, language), total: bytes(size!, language) })}</span>
      <Meter value={used} label={t("pve.dk.useOf", { name: pool.name })} tone={toneOf(used)} />
    </span>
  );
}

interface PoolCardsProps {
  connection: string;
  pools: readonly ProxmoxDiskPool[];
  href(pool: ProxmoxDiskPool): string;
  activeId?: string;
  onRemove(pool: ProxmoxDiskPool): void;
}

export function PoolCards({ connection, pools, href, activeId, onRemove }: PoolCardsProps) {
  const { t } = useI18n();
  const why = useId();
  return (
    <ul aria-label={t("pve.dk.poolsOf", { name: connection })} className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]">
      {pools.map((pool) => {
        const key = poolKey(connection, pool);
        const reason = `${why}-${key.replace(/[^\w-]/g, "_")}`;
        return (
          <li key={key} className={cn("relative flex min-w-0 flex-col gap-3 rounded-md border px-4 py-3 transition-colors duration-(--dur-micro) hover:bg-well", key === activeId ? "border-accent-fill bg-accent-soft" : "border-rule")}>
            <div className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {/* The link covers the whole card. */}
                <Link href={href(pool)} aria-current={key === activeId ? "true" : undefined} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus">
                  {pool.name}
                </Link>
                <PoolHealth pool={pool} />
                {pool.system ? <SystemMark /> : null}
              </span>
              <Meta className="text-sm text-ink-2" items={[t(`pve.dk.kind.${pool.kind}`), pool.node, pool.volumeGroup]} />
            </div>
            <PoolSpace pool={pool} />
            {pool.disks.length ? <DiskWhoList disks={pool.disks} label={t("pve.dk.poolDisks")} /> : <p className="text-sm text-ink-2">{t("pve.dk.diskUnknown")}</p>}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-rule pt-3 text-sm">
              <span className="text-ink-2">{pool.storages === null ? t("pve.dk.storageNotRead") : pool.storages.length ? t("pve.dk.storageNamed", { names: pool.storages.map((storage) => storage.name).join(", ") }) : t("pve.dk.noStorage")}</span>
              <Button aria-label={t("pve.dk.removePool", { name: pool.name })} disabled={pool.system} aria-describedby={pool.system ? reason : undefined} onClick={() => onRemove(pool)} className="relative z-10">
                <Trash2 size={15} aria-hidden="true" />
                {t("pve.removeShort")}
              </Button>
              {pool.system ? <p id={reason} className="w-full text-ink-2">{t("pve.dk.why.systemPool")}</p> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const flat = (devices: readonly ProxmoxZfsDevice[], depth = 0): Array<{ device: ProxmoxZfsDevice; depth: number }> => devices.flatMap((device) => [{ device, depth }, ...flat(device.children, depth + 1)]);
const INDENT = ["", "pl-3", "pl-6", "pl-9"];

/** The tree of a ZFS pool, with the errors of each disk. */
export function ZfsTree({ zfs, labelledBy }: { zfs: NonNullable<ProxmoxDiskPoolDetail["zfs"]>; labelledBy: string }) {
  const { t } = useI18n();
  return (
    <table aria-labelledby={labelledBy} className="w-full border-collapse text-left text-xs">
      <thead>
        <tr className="border-b border-rule text-ink-2">
          <th scope="col" className="py-1.5 pr-2 font-medium">{t("pve.dk.disk")}</th>
          <th scope="col" className="py-1.5 pr-2 font-medium">{t("pve.dk.state")}</th>
          {["read", "write", "checksum"].map((key) => (
            <th key={key} scope="col" className="py-1.5 pl-2 text-right font-medium">{t(`pve.dk.${key}`)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {flat(zfs.devices).map(({ device, depth }, index) => (
          <tr key={`${index}-${device.name}`} className="border-b border-rule align-top last:border-b-0">
            <th scope="row" className={cn("py-1.5 pr-2 font-normal", INDENT[Math.min(depth, 3)])}>
              <DiskPath>{device.name}</DiskPath>
              {device.message ? <span className="block text-ink-2">{device.message}</span> : null}
            </th>
            <td className="py-1.5 pr-2">{device.state === null ? "—" : <StatusBadge tone={device.state === "ONLINE" ? "ok" : /^(?:DEGRADED|OFFLINE)$/.test(device.state) ? "warn" : "error"}>{device.state}</StatusBadge>}</td>
            {[device.read, device.write, device.checksum].map((count, cell) => (
              <td key={cell} className={cn("num py-1.5 pl-2 text-right", count ? "font-semibold text-error" : undefined)}>{count ?? "—"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface PoolDetailProps {
  connection: string;
  pool: ProxmoxDiskPool;
  closeHref: string;
  onRemove(): void;
  load?: ReadDisks["pool"];
}

export function PoolDetail({ connection, pool, closeHref, onRemove, load = api.proxmoxDiskPool }: PoolDetailProps) {
  const { t } = useI18n();
  const why = useId();
  const isZfs = pool.kind === "zfs";
  // The other kinds have nothing more than what the list brought.
  const read = useResource(() => (isZfs ? load(connection, pool) : Promise.resolve(undefined)), [connection, pool]);
  const zfs = read.data && poolKey(connection, read.data.pool) === poolKey(connection, pool) ? read.data.pool.zfs : undefined;
  return (
    <DetailPanel
      title={pool.name}
      icon={conceptIcon("storage")}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button variant="danger" onClick={onRemove} disabled={pool.system} aria-describedby={pool.system ? why : undefined}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.removeShort")}
          </Button>
          {pool.system ? <p id={why} className="w-full text-sm text-ink-2">{t("pve.dk.why.systemPool")}</p> : null}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <PoolSpace pool={pool} />
        <Facts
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
        <Part title={t("pve.dk.disks")} empty={pool.disks.length ? undefined : t("pve.dk.diskUnknown")}>
          {(id) => (
            <>
              <DiskWhoList disks={pool.disks} labelledBy={id} />
              {pool.disksInferred ? <p className="text-sm text-ink-2">{t("pve.dk.inferred")}</p> : null}
            </>
          )}
        </Part>
        {!isZfs ? null : (
          <Part title={t("pve.dk.poolDisks")}>
            {(id) =>
              zfs ? (
                <div className="flex flex-col gap-3">
                  {zfs.status || zfs.action ? <PlanWarning>{[zfs.status, zfs.action].filter(Boolean).map((line) => <span key={line} className="block">{line}</span>)}</PlanWarning> : null}
                  <ZfsTree zfs={zfs} labelledBy={id} />
                  <Facts stack rows={[[t("pve.dk.state"), zfs.state], [t("pve.dk.scan"), zfs.scan ?? t("pve.dk.noScan")], [t("pve.dk.errors"), zfs.errors]]} />
                </div>
              ) : read.failed ? (
                <ErrorNote message={t("pve.dk.poolError")} retryLabel={t("app.retry")} onRetry={read.reload} />
              ) : (
                <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-2/3" />
                </div>
              )
            }
          </Part>
        )}
      </div>
    </DetailPanel>
  );
}
