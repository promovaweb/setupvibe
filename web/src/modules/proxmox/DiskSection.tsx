/**
 * The physical disks of a server and the pools over them on /proxmox (spec
 * 0105, T029), by their own reads: a failure here leaves the rest of the page,
 * and one of the pools leaves the disks. The open disk (`?disk=`) or pool
 * (`?pool=`) is beside the lists, and `?free=1` keeps the disks without use.
 */
import { useState } from "react";
import { CircleAlert, Plus, WifiOff, type LucideIcon } from "lucide-react";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxDisk, ProxmoxDiskPool, ProxmoxDiskPoolsData } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { DiskDetail } from "./DiskDetail.tsx";
import { DiskInitDialog } from "./DiskInitDialog.tsx";
import { DiskList } from "./DiskList.tsx";
import { DiskPoolDialog } from "./DiskPoolDialog.tsx";
import { DiskPoolRemoveDialog } from "./DiskPoolRemoveDialog.tsx";
import { PoolCards, PoolDetail } from "./DiskPools.tsx";
import { diskKey, poolKey, type DiskPlaces, type ReadDisks } from "./disks.ts";
import { DiskWipeDialog } from "./DiskWipeDialog.tsx";
import { failureKey, failureKind } from "./model.ts";

const READS: ReadDisks = { disks: api.proxmoxDisks, disk: api.proxmoxDisk, pools: api.proxmoxDiskPools, pool: api.proxmoxDiskPool };

interface DiskSectionProps {
  connection: string;
  places: DiskPlaces;
  /** The page shows more than one server: the title says whose disks these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: ReadDisks;
}

type Asked = { action: "create" } | { action: "init" | "wipe"; disk: ProxmoxDisk } | { action: "remove"; pool: ProxmoxDiskPool };

function Notice({ icon: Icon, warn, children }: { icon: LucideIcon; warn?: boolean; children: string }) {
  return (
    <p className={cn("flex items-start gap-2 border-t border-rule px-4 py-3 text-sm", warn ? "text-warn" : "text-ink-2")}>
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      {children}
    </p>
  );
}

export function DiskSection({ connection, places, several, turn = 0, order = 6, onChanged, load = READS }: DiskSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    // Asked together; without the pools the disks still show.
    const pools = load.pools(connection).catch((): ProxmoxDiskPoolsData | null => null);
    try {
      return { ...(await load.disks(connection)), pools: await pools };
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const data = resource.data;
  const pools = data?.pools?.pools ?? [];
  const disk = data?.disks.find((row) => diskKey(connection, row) === url.get("disk"));
  const pool = disk ? undefined : pools.find((row) => poolKey(connection, row) === url.get("pool"));
  const onlyFree = url.get("free") === "1";
  const rows = data?.disks.filter((row) => !onlyFree || (row.unused && !row.system)) ?? [];
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-disks-${connection}`;
  const closeHref = url.href({ disk: null, pool: null });

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? t("pve.dk.of", { name: connection }) : t("pve.dk.title")} icon={conceptIcon("disk")}>
          {data?.disks.length ? (
            <Button onClick={() => setAsked({ action: "create" })}>
              <Plus size={16} aria-hidden="true" />
              {t("pve.dk.new")}
            </Button>
          ) : null}
        </PanelHeader>
        <div className={data ? "pt-3" : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={data !== undefined}
            skeleton={
              <div className="flex flex-col gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(reason === "pve.err.forbidden" ? "pve.dk.forbidden.fix" : `${reason}.fix`)}
            onRetry={resource.reload}
          >
            {data ? (
              <>
                {data.disks.length || pools.length ? (
                  <>
                    <div className="flex flex-col gap-3 px-4 pb-5">
                      <h3 className="text-sm font-medium">{t("pve.dk.pools")}</h3>
                      {data.pools === null ? (
                        <ErrorNote message={t("pve.dk.poolsError")} retryLabel={t("app.retry")} onRetry={resource.reload} />
                      ) : pools.length ? (
                        <PoolCards connection={connection} pools={pools} href={(row) => url.href({ pool: poolKey(connection, row), disk: null })} activeId={pool && poolKey(connection, pool)} onRemove={(row) => setAsked({ action: "remove", pool: row })} />
                      ) : (
                        <EmptyNote framed={false} icon={conceptIcon("storage")} title={t("pve.dk.noPools")} body={t("pve.dk.noPoolsBody")} />
                      )}
                      {data.pools?.notes.map((note) => (
                        <p key={note} className="flex items-start gap-2 text-sm text-warn">
                          <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                          {note}
                        </p>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-3">
                      <h3 className="text-sm font-medium">{t("pve.dk.physical")}</h3>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="num text-ink-2">{t("pve.dk.count", { n: rows.length, m: data.disks.length })}</span>
                        <label className="flex cursor-pointer items-center gap-2 pointer-coarse:min-h-11">
                          <Switch size="sm" aria-label={t("pve.dk.onlyFree")} checked={onlyFree} onCheckedChange={(on) => url.set({ free: on ? "1" : null, disk: null })} />
                          {t("pve.dk.onlyFree")}
                        </label>
                      </div>
                    </div>
                    {rows.length ? (
                      <DiskList connection={connection} rows={rows} href={(row) => url.href({ disk: diskKey(connection, row), pool: null })} activeId={disk && diskKey(connection, disk)} compact={disk !== undefined || pool !== undefined} />
                    ) : (
                      <EmptyNote framed={false} className="border-t border-rule p-4" icon={conceptIcon("disk")} title={t("pve.dk.noFree")} body={t("pve.dk.noFreeBody")} action={<Button onClick={() => url.set({ free: null })}>{t("pve.dk.showAll")}</Button>} />
                    )}
                  </>
                ) : (
                  <EmptyNote framed={false} className="p-4" icon={conceptIcon("disk")} title={t("pve.dk.empty")} body={t("pve.dk.emptyBody")} />
                )}
                {data.healthNotRead.length ? <Notice warn icon={CircleAlert}>{t("pve.dk.healthNotRead", { names: data.healthNotRead.join(", ") })}</Notice> : null}
                {data.offlineNodes.length ? <Notice icon={WifiOff}>{t("pve.dk.offline", { names: data.offlineNodes.join(", ") })}</Notice> : null}
                {data.nodesNotRead.length ? <Notice warn icon={CircleAlert}>{t("pve.dk.notRead", { names: data.nodesNotRead.join(", ") })}</Notice> : null}
              </>
            ) : null}
          </RegionState>
        </div>
      </Panel>
      {disk ? <DiskDetail connection={connection} row={disk} closeHref={closeHref} load={load.disk} onInit={() => setAsked({ action: "init", disk })} onWipe={() => setAsked({ action: "wipe", disk })} /> : null}
      {pool ? <PoolDetail connection={connection} pool={pool} closeHref={closeHref} load={load.pool} onRemove={() => setAsked({ action: "remove", pool })} /> : null}
      {asked?.action === "create" && data ? <DiskPoolDialog connection={connection} places={places} disks={data.disks} pools={pools} onClose={close} /> : null}
      {asked?.action === "init" ? <DiskInitDialog connection={connection} disk={asked.disk} onClose={close} /> : null}
      {asked?.action === "wipe" ? <DiskWipeDialog connection={connection} disk={asked.disk} onClose={close} /> : null}
      {asked?.action === "remove" ? <DiskPoolRemoveDialog connection={connection} pool={asked.pool} onClose={close} /> : null}
    </div>
  );
}
