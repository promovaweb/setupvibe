/**
 * One VM or container of a Proxmox server
 * (`/proxmox/:connection/guests/:vmid`, spec 0090, T048): its state, where it
 * runs, what it uses, its disks and networks, and the same power actions of
 * the list. Spec 0091 adds the clone, the removal, disabled while the guest is
 * not stopped, and the section of the snapshots. Spec 0092 adds the migration,
 * disabled on a server without another online node, and the backups of the
 * guest. Spec 0094 adds the edition of its resources and, on each disk that can
 * grow, the action that makes it larger. Spec 0095 adds, takes out and deletes
 * disks and adds, changes and takes out network cards. Spec 0096 changes the
 * media of a CD drive and the boot order of a VM and moves a disk to another
 * storage. Spec 0097 adds the cloud-init of a VM and spec 0098 the way to the
 * console. Spec 0107 adds its use over time. A guest that is gone, a token without permission and a server that
 * does not answer each say so.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowRightLeft, CircleCheck, Copy, Pencil, Plus, RefreshCw, SearchX, Trash2, Zap } from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api, ApiError } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxData, ProxmoxGuestData, ProxmoxSnapshotsData } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { uptime } from "../machine/MachinePage.tsx";
import { ACTION_ICONS, GuestActionDialog } from "./GuestActionDialog.tsx";
import { ThisMachineNotice } from "./simple/GuestPage.tsx";
import { BackupSection, type LoadBackups } from "./BackupSection.tsx";
import { CloneDialog } from "./CloneDialog.tsx";
import { ConsoleAccess, ConsoleLink } from "./ConsoleAccess.tsx";
import { DiskResizeDialog } from "./DiskResizeDialog.tsx";
import { GuestBootDialog } from "./GuestBootDialog.tsx";
import { GuestCloudInitSection } from "./GuestCloudInitSection.tsx";
import { GuestConfigDialog } from "./GuestConfigDialog.tsx";
import { GuestDiskDialog } from "./GuestDiskDialog.tsx";
import { GuestHistory } from "./GuestHistory.tsx";
import { usePhone } from "./GuestList.tsx";
import { GuestMediaDialog } from "./GuestMediaDialog.tsx";
import { GuestNicDialog } from "./GuestNicDialog.tsx";
import { GuestRemoveDialog } from "./GuestRemoveDialog.tsx";
import { Meta } from "./Meta.tsx";
import type { ReadMetrics } from "./metrics.ts";
import { MigrateDialog } from "./MigrateDialog.tsx";
import { actionsFor, canChangeMedia, canMoveDisk, canRemoveDisk, canResize, failureKey, failureKind, guestHref, guestStateKey, guestTone, isCloudInit, mediaOf, migrationTargets, moveWaits, osLabel, share, type GuestAction, type GuestDisk, type GuestNic } from "./model.ts";
import { GUEST_TABS, guestTabHref, serverHref, type GuestTab } from "./routes.ts";
import { SnapshotSection } from "./SnapshotSection.tsx";

const GUEST_TAB_ICONS: Record<GuestTab, string> = {
  summary: "details",
  history: "history",
  snapshots: "runs",
  backups: "storage",
};

function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      {["xl:col-span-8", "xl:col-span-4"].map((span) => (
        <div key={span} className={`flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 ${span}`}>
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** One disk or network: what it is, its details and, always under them, its actions, so every row lines up. */
function Piece({ id, titleId, title, children, aside, action }: { id: string; titleId?: string; title: ReactNode; children?: ReactNode; aside?: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-rule px-4 py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span id={titleId} className="font-mono text-sm font-medium">{id}</span>
          <span className="min-w-0 text-sm break-words">{title}</span>
        </p>
        {children ? <p className="font-mono text-sm break-all text-ink-2">{children}</p> : null}
      </div>
      {aside ? <span className="num text-sm font-medium">{aside}</span> : null}
      {action ? <div className="flex w-full flex-wrap gap-2 pt-1.5">{action}</div> : null}
    </li>
  );
}

interface GuestDetailPageProps {
  /** The guest to show; without it, the one of the address. */
  connection?: string;
  vmid?: string;
  /** Optional tab override for stories. */
  tab?: GuestTab;
  /** The read of the page; the mockup gives its own sample. */
  load?(connection: string, vmid: string): Promise<ProxmoxGuestData>;
  loadSnapshots?(connection: string, vmid: string): Promise<ProxmoxSnapshotsData>;
  loadBackups?: LoadBackups;
  loadMetrics?: ReadMetrics;
  /** The read of the nodes and storages the clone, the restore and the migration offer. */
  loadPlaces?(): Promise<ProxmoxData>;
}

export function GuestDetailPage({ connection: givenConnection, vmid: givenVmid, tab: givenTab, load = api.proxmoxGuest, loadSnapshots, loadBackups, loadMetrics, loadPlaces = api.proxmox }: GuestDetailPageProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const tabsId = useTabsId();
  const [, params] = useRoute<{ connection: string; vmid: string; tab?: string }>("/proxmox/:connection/guests/:vmid/:tab?");
  const connection = givenConnection ?? decodeSegment(params?.connection);
  const vmid = givenVmid ?? decodeSegment(params?.vmid);
  const rawTab = givenTab ?? decodeSegment(params?.tab);
  const tab: GuestTab = (GUEST_TABS as readonly string[]).includes(rawTab) ? (rawTab as GuestTab) : "summary";
  const [failure, setFailure] = useState<unknown>();
  const [action, setAction] = useState<GuestAction | "edit" | "clone" | "migrate" | "remove">();
  const [growing, setGrowing] = useState<{ id: string; source: string; sizeBytes: number }>();
  const [disk, setDisk] = useState<"add" | { id: string; source: string; storage: string | null; unused?: boolean }>();
  const [moving, setMoving] = useState<{ id: string; source: string; storage: string }>();
  const [media, setMedia] = useState<{ drive?: GuestDisk }>();
  const [booting, setBooting] = useState(false);
  const [card, setCard] = useState<{ mode: "add" } | { mode: "edit" | "remove"; nic: GuestNic }>();
  const [cloned, setCloned] = useState<{ vmid: number; name: string }>();
  const [turn, setTurn] = useState(0);
  const [, navigate] = useLocation();
  // The news of a clone belongs to the guest it was made from.
  useEffect(() => setCloned(undefined), [connection, vmid]);
  const resource = useResource(async () => {
    try {
      const answer = await load(connection, vmid);
      setFailure(undefined);
      return answer;
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, vmid]);

  const server = useResource(async () => {
    const found = (await loadPlaces()).connections.find((entry) => entry.name === connection);
    if (!found || found.error) throw new Error("The server could not be read.");
    return found;
  }, [connection, turn]);
  const places = server.data?.name === connection ? server.data : undefined;

  const guest = resource.data?.guest;
  const targets = guest && places ? migrationTargets(places.nodes, guest.node) : [];
  const migrateAbout = targets.length ? "pve.mg.about" : places ? (places.nodes.length > 1 ? "pve.mg.noTarget" : "pve.mg.oneNode") : server.loading ? "pve.mg.reading" : "pve.mg.noPlaces";
  const reload = () => {
    resource.reload();
    setTurn((value) => value + 1);
  };
  const close = (changed: boolean) => {
    setAction(undefined);
    if (changed) reload();
  };
  const missing = failure instanceof ApiError && (failure.status === 404 || failure.status === 400);
  const kind = failureKind(failure);
  const actions = guest ? actionsFor(guest) : [];
  const stopped = guest?.status === "stopped";
  const memory = guest ? share(guest.memUsedBytes, guest.memTotalBytes) : undefined;
  const diskUse = guest ? share(guest.diskUsedBytes, guest.diskTotalBytes) : undefined;
  const of = (used: number | null, total: number | null) => t("pve.of", { used: bytes(used ?? 0, language), total: bytes(total ?? 0, language) });
  const size = (value: number | null) => (value === null ? undefined : bytes(value, language));

  const changeable = guest !== undefined && guest.type === "vm" && guest.status !== "unknown";
  // One line under the title of the disks says why no disk of a container that is on can move.
  const waits = guest !== undefined && moveWaits(guest) && guest.disks.some((entry) => canMoveDisk(guest, entry));

  const backHref = serverHref(connection);
  const back = (
    <Button asChild>
      <Link href={backHref}>
        <ArrowLeft size={16} aria-hidden="true" />
        <ActionText>{t("pve.srv.back", { name: connection })}</ActionText>
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader
        title={guest?.name ?? `${connection} / ${vmid}`}
        icon={conceptIcon(guest?.type === "lxc" ? "containers" : "vm")}
        meta={
          guest ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <span className="num rounded-sm border border-rule bg-well px-2 py-0.5 text-xs">ID {guest.vmid}</span>
              <StatusBadge tone={guest.template ? "off" : guestTone(guest.status)}>{t(guest.template ? "pve.template" : guestStateKey(guest.status))}</StatusBadge>
              <Meta items={[t(`pve.type.${guest.type}`), connection, guest.node]} />
            </div>
          ) : undefined
        }
        actions={
          <>
            {back}
            {/* A service older than spec 0098 does not tell the console. */}
            {guest?.console ? (
              <ConsoleLink access={guest.console}>
                <ActionText>{t("pve.co.open")}</ActionText>
              </ConsoleLink>
            ) : null}
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />
      {guest && cloned ? (
        <Alert role="status" className="items-center">
          <CircleCheck aria-hidden="true" className="text-ok" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="min-w-0 break-words">{t("pve.cl.ready", { name: cloned.name, id: cloned.vmid })}</span>
            <Button asChild>
              <Link href={guestHref(connection, cloned.vmid)}>
                {t("pve.cl.open", { name: cloned.name })}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {guest ? (
        <div className="flex min-w-0 flex-col gap-gutter">
          {phone ? (
            <Field label={t("pve.gt.pick")} reserve={false}>
              {(tie) => (
                <Select {...tie} value={tab} onChange={(event) => navigate(guestTabHref(connection, guest.vmid, event.target.value as GuestTab))}>
                  {GUEST_TABS.map((id) => (
                    <option key={id} value={id}>
                      {t(`pve.gt.tab.${id}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <div style={enter(1)} className="enter-rise min-w-0">
              <Tabs
                base={tabsId}
                label={t("pve.gt.tabs", { name: guest.name })}
                value={tab}
                items={GUEST_TABS.map((id) => ({
                  id,
                  label: t(`pve.gt.tab.${id}`),
                  href: guestTabHref(connection, guest.vmid, id),
                  icon: conceptIcon(GUEST_TAB_ICONS[id]),
                }))}
              />
            </div>
          )}
          <TabPanel base={tabsId} value={tab}>
            {tab === "summary" ? (
              <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
                {guest.thisMachine ? (
                  <div className="xl:col-span-12">
                    <ThisMachineNotice mac={guest.mac ?? ""} />
                  </div>
                ) : null}
                {/* On a phone the actions come first: they are why most people open a guest. */}
                <Panel aria-labelledby="sv-pve-actions" style={enter(1)} className="enter-rise h-auto xl:order-2 xl:col-span-4">
            <PanelHeader id="sv-pve-actions" title={t("pve.actions")} icon={Zap} />
            <div className="flex flex-col gap-3 p-4">
              {actions.length ? (
                actions.map((entry) => {
                  const Icon = ACTION_ICONS[entry];
                  return (
                    <div key={entry} className="flex flex-col gap-1">
                      <Button variant={entry === "stop" ? "danger" : entry === "start" || entry === "resume" ? "primary" : "outline"} onClick={() => setAction(entry)}>
                        <Icon size={16} aria-hidden="true" />
                        {t(`pve.a.${entry}`)}
                      </Button>
                      <p className="text-sm text-ink-2">{t(`pve.about.${entry}`)}</p>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-ink-2">{t(guest.template ? "pve.noActionsTemplate" : "pve.noActions")}</p>
              )}
            </div>
            <div className="mx-4 flex flex-col gap-3 border-t border-rule py-4">
              {guest.status === "unknown" ? null : (
                <div className="flex flex-col gap-1">
                  <Button onClick={() => setAction("edit")}>
                    <Pencil size={16} aria-hidden="true" />
                    {t("pve.edit")}
                  </Button>
                  <p className="text-sm text-ink-2">{t("pve.cf.about")}</p>
                </div>
              )}
              {guest.status === "unknown" ? null : (
                <div className="flex flex-col gap-1">
                  <Button variant={guest.template ? "primary" : "outline"} onClick={() => setAction("clone")}>
                    <Copy size={16} aria-hidden="true" />
                    {t("pve.cl.action")}
                  </Button>
                  <p className="text-sm text-ink-2">{t("pve.cl.about")}</p>
                </div>
              )}
              {guest.status === "unknown" ? null : (
                <div className="flex flex-col gap-1">
                  <Button disabled={!targets.length} aria-describedby="sv-pve-migrate-about" onClick={() => setAction("migrate")}>
                    <ArrowRightLeft size={16} aria-hidden="true" />
                    {t("pve.mg.action")}
                  </Button>
                  <p id="sv-pve-migrate-about" className="text-sm text-ink-2">
                    {t(migrateAbout)}
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-1">
                <Button variant="danger" disabled={!stopped} aria-describedby="sv-pve-remove-about" onClick={() => setAction("remove")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.rm.action")}
                </Button>
                <p id="sv-pve-remove-about" className="text-sm text-ink-2">
                  {t(stopped ? "pve.rm.about" : guest.status === "unknown" ? "pve.rm.noState" : "pve.rm.turnOff")}
                </p>
              </div>
            </div>
          </Panel>
          <div style={enter(2)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:order-1 xl:col-span-8">
            <Panel aria-labelledby="sv-pve-about" className="h-auto">
              <PanelHeader id="sv-pve-about" title={t("pve.about")} icon={conceptIcon("details")} />
              <div className="flex flex-col gap-5 p-4">
                {guest.cpu !== null || memory !== undefined || diskUse !== undefined ? (
                  <div className="grid gap-x-8 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
                    {guest.cpu !== null ? <MeterRow icon={conceptIcon("cpu")} label="CPU" percent={guest.cpu * 100} /> : null}
                    {memory !== undefined ? <MeterRow icon={conceptIcon("memory")} label={t("vm.f.memory")} value={of(guest.memUsedBytes, guest.memTotalBytes)} percent={memory} /> : null}
                    {diskUse !== undefined ? <MeterRow icon={conceptIcon("disk")} label={t("vm.c.disk")} value={of(guest.diskUsedBytes, guest.diskTotalBytes)} percent={diskUse} /> : null}
                  </div>
                ) : null}
                <Facts
                  columns
                  rows={[
                    [t("pve.server"), connection],
                    [t("pve.node"), guest.node],
                    [t("pve.coresLabel"), guest.cores === null ? undefined : <span className="num">{guest.cores}</span>],
                    [t("pve.memTotal"), size(guest.memTotalBytes)],
                    [t("vm.f.disk"), size(guest.diskTotalBytes)],
                    [t("mc.uptime"), guest.uptimeSeconds ? <span className="num">{uptime(guest.uptimeSeconds)}</span> : undefined],
                    [t("pve.os"), osLabel(guest.os)],
                    [t("pve.onBoot"), t(guest.onBoot ? "vm.d.yes" : "vm.d.no")],
                    [t("pve.bo.action"), guest.bootOrder ? guest.bootOrder.join(", ") || t("pve.bo.default") : undefined],
                    [t("pve.tags"), guest.tags.join(", ")],
                  ]}
                />
                {guest.description ? (
                  <div className="text-sm">
                    <p className="text-ink-2">{t("pve.notes")}</p>
                    <p className="measure break-words whitespace-pre-line">{guest.description}</p>
                  </div>
                ) : null}
              </div>
            </Panel>
            {guest.console ? <ConsoleAccess guest={guest} access={guest.console} /> : null}
            <div className="grid gap-gutter lg:grid-cols-2">
              <Panel aria-labelledby="sv-pve-disks">
                <PanelHeader id="sv-pve-disks" title={t("pve.disks")} icon={conceptIcon("disk")}>
                  {guest.status === "unknown" ? null : (
                    <div className="flex flex-wrap gap-2">
                      {changeable && !guest.disks.some((entry) => entry.cdrom && !isCloudInit(entry)) ? (
                        <Button onClick={() => setMedia({})}>
                          {t("pve.md.insert")}
                        </Button>
                      ) : null}
                      {/* A service older than spec 0096 does not tell the devices. */}
                      {changeable && guest.bootDevices ? (
                        <Button onClick={() => setBooting(true)}>
                          {t("pve.bo.action")}
                        </Button>
                      ) : null}
                      {guest.template ? null : (
                        <Button onClick={() => setDisk("add")}>
                          <Plus size={16} aria-hidden="true" />
                          {t("pve.dk.add")}
                        </Button>
                      )}
                    </div>
                  )}
                </PanelHeader>
                {waits ? (
                  <p id="sv-pve-move-waits" className="px-4 pt-3 text-sm text-ink-2">
                    {t("pve.mv.turnOff")}
                  </p>
                ) : null}
                {guest.disks.length || guest.unusedDisks.length ? (
                  <ul className="mt-3 border-t border-rule">
                    {guest.disks.map((entry) => (
                      <Piece
                        key={entry.id}
                        id={entry.id}
                        titleId={`sv-pve-disk-${entry.id}`}
                        title={entry.cdrom ? t("pve.cdrom") : entry.id === guest.bootDisk ? t("pve.bootDisk") : entry.mountPoint}
                        aside={size(entry.sizeBytes)}
                        action={
                          canResize(guest, entry) || canRemoveDisk(guest, entry) || canMoveDisk(guest, entry) || canChangeMedia(guest, entry) ? (
                            <>
                              {canResize(guest, entry) ? (
                                <Button aria-describedby={`sv-pve-disk-${entry.id}`} onClick={() => setGrowing({ id: entry.id, source: entry.source, sizeBytes: entry.sizeBytes! })}>
                                  {t("pve.rs.action")}
                                </Button>
                              ) : null}
                              {canChangeMedia(guest, entry) ? (
                                <Button aria-describedby={`sv-pve-disk-${entry.id}`} onClick={() => setMedia({ drive: entry })}>
                                  {t("pve.md.change")}
                                </Button>
                              ) : null}
                              {canMoveDisk(guest, entry) ? (
                                <Button disabled={moveWaits(guest)} aria-describedby={moveWaits(guest) ? `sv-pve-disk-${entry.id} sv-pve-move-waits` : `sv-pve-disk-${entry.id}`} onClick={() => setMoving({ id: entry.id, source: entry.source, storage: entry.storage! })}>
                                  {t("pve.mv.action")}
                                </Button>
                              ) : null}
                              {canRemoveDisk(guest, entry) ? (
                                <Button aria-describedby={`sv-pve-disk-${entry.id}`} onClick={() => setDisk(entry)}>
                                  {t("pve.rm.action")}
                                </Button>
                              ) : null}
                            </>
                          ) : undefined
                        }
                      >
                        {entry.cdrom ? (mediaOf(entry) ?? <span className="font-body">{t("pve.md.none")}</span>) : entry.source}
                      </Piece>
                    ))}
                    {guest.unusedDisks.map((entry) => (
                      <Piece
                        key={entry.id}
                        id={entry.id}
                        titleId={`sv-pve-disk-${entry.id}`}
                        title={t("pve.dk.unused")}
                        action={
                          guest.status === "unknown" ? undefined : (
                            <Button aria-describedby={`sv-pve-disk-${entry.id}`} onClick={() => setDisk({ id: entry.id, source: entry.volume, storage: entry.volume.split(":")[0]!, unused: true })}>
                              {t("pve.im.removeShort")}
                            </Button>
                          )
                        }
                      >
                        {entry.volume}
                      </Piece>
                    ))}
                  </ul>
                ) : (
                  <p className="p-4 text-sm text-ink-2">{t("pve.noDisks")}</p>
                )}
              </Panel>
              <Panel aria-labelledby="sv-pve-nets">
                <PanelHeader id="sv-pve-nets" title={t("pve.nets")} icon={conceptIcon("network")}>
                  {guest.status === "unknown" ? null : (
                    <Button onClick={() => setCard({ mode: "add" })}>
                      <Plus size={16} aria-hidden="true" />
                      {t("pve.nc.add")}
                    </Button>
                  )}
                </PanelHeader>
                {guest.networks.length ? (
                  <ul className="mt-3 border-t border-rule">
                    {guest.networks.map((entry) => (
                      <Piece
                        key={entry.id}
                        id={entry.id}
                        titleId={`sv-pve-net-${entry.id}`}
                        title={entry.bridge}
                        aside={entry.vlan === null ? undefined : `VLAN ${entry.vlan}`}
                        action={
                          guest.status === "unknown" ? undefined : (
                            <>
                              <Button aria-describedby={`sv-pve-net-${entry.id}`} onClick={() => setCard({ mode: "edit", nic: entry })}>
                                {t("pve.edit")}
                              </Button>
                              <Button aria-describedby={`sv-pve-net-${entry.id}`} onClick={() => setCard({ mode: "remove", nic: entry })}>
                                {t("pve.rm.action")}
                              </Button>
                            </>
                          )
                        }
                      >
                        <Meta items={[entry.name, entry.model, entry.mac, entry.ip, entry.gateway && <span className="font-body">{t("pve.nc.gatewayOf", { address: entry.gateway })}</span>, entry.ip6, entry.firewall && <span className="font-body">{t("pve.nc.firewallOn")}</span>]} />
                      </Piece>
                    ))}
                  </ul>
                ) : (
                  <p className="p-4 text-sm text-ink-2">{t("pve.noNets")}</p>
                )}
              </Panel>
            </div>
            {/* A service older than spec 0097 does not tell the cloud-init. */}
            {guest.type === "vm" && guest.cloudInit ? <GuestCloudInitSection connection={connection} guest={guest} cloudInit={guest.cloudInit} onChanged={reload} loadPlaces={loadPlaces} /> : null}
          </div>
              </div>
            ) : tab === "history" ? (
              <GuestHistory key={`${connection}/${guest.vmid}`} connection={connection} guest={guest} turn={turn} load={loadMetrics} />
            ) : tab === "snapshots" ? (
              <SnapshotSection connection={connection} guest={guest} turn={turn} onChanged={reload} load={loadSnapshots} />
            ) : (
              <BackupSection key={`${connection}/${guest.vmid}`} connection={connection} guest={guest} places={places} turn={turn} onChanged={reload} load={loadBackups} />
            )}
          </TabPanel>
        </div>
      ) : resource.failed && missing ? (
        <EmptyNote
          icon={SearchX}
          title={t("pve.guestMissing")}
          body={t("pve.guestMissingBody", { id: vmid, name: connection })}
          className="max-w-none"
          action={
            <Button asChild variant="primary">
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.srv.back", { name: connection })}
              </Link>
            </Button>
          }
        />
      ) : resource.failed ? (
        <ErrorNote message={t(failureKey(kind))} hint={t(`${failureKey(kind)}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : (
        <div role="status" aria-label={t("app.loading")} aria-busy="true">
          <DetailSkeleton />
        </div>
      )}
      {guest && growing ? (
        <DiskResizeDialog
          connection={connection}
          guest={guest}
          disk={growing}
          onClose={(changed) => {
            setGrowing(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && disk ? (
        <GuestDiskDialog
          connection={connection}
          guest={guest}
          remove={disk === "add" ? undefined : disk}
          load={loadPlaces}
          onClose={(changed) => {
            setDisk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && moving ? (
        <GuestDiskDialog
          connection={connection}
          guest={guest}
          move={moving}
          load={loadPlaces}
          onClose={(changed) => {
            setMoving(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && media ? (
        <GuestMediaDialog
          connection={connection}
          guest={guest}
          drive={media.drive}
          onClose={(changed) => {
            setMedia(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && booting ? (
        <GuestBootDialog
          connection={connection}
          guest={guest}
          onClose={(changed) => {
            setBooting(false);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && card ? (
        <GuestNicDialog
          connection={connection}
          guest={guest}
          {...card}
          onClose={(changed) => {
            setCard(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {guest && action === "edit" ? (
        <GuestConfigDialog connection={connection} guest={guest} onClose={close} />
      ) : guest && action === "clone" ? (
        <CloneDialog
          connection={connection}
          guest={guest}
          load={loadPlaces}
          onClose={(changed, created) => {
            close(changed);
            if (created) setCloned(created);
          }}
        />
      ) : guest && places && action === "migrate" ? (
        <MigrateDialog connection={connection} guest={guest} places={places} onClose={close} />
      ) : guest && action === "remove" ? (
        <GuestRemoveDialog
          connection={connection}
          guest={guest}
          onClose={(changed, removed) => {
            if (removed) return navigate(backHref);
            close(changed);
          }}
        />
      ) : guest && action && action !== "edit" && action !== "clone" && action !== "migrate" && action !== "remove" ? (
        <GuestActionDialog connection={connection} vmid={guest.vmid} name={guest.name} action={action} {...(guest.thisMachine ? { thisMachine: guest.name || String(guest.vmid) } : {})} onClose={close} />
      ) : null}
    </>
  );
}
