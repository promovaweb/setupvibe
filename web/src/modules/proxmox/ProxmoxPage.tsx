/**
 * Proxmox of the web (spec 0090, T031): the servers that were added, the
 * nodes with their use, the VMs and containers with filters kept in the
 * address (`?conn=`, `?q=`, `?node=`, `?type=`, `?state=`) and, for each server that answers, its storages (spec 0100), its disks and pools (spec 0105), its
 * access (spec 0101), its firewall (spec 0102), its cluster (spec 0103), its network (spec 0099), its images (spec 0095), its files of cloud-init (spec 0104), its backups (spec 0092) and its backup jobs (spec 0093). The header of the VMs
 * and containers creates a new one (spec 0094). Each online node offers its
 * shell (spec 0098).
 * With more than one server a selector at the top narrows everything under
 * the servers. Without any, the page is the form that adds the first one.
 *
 * Keys: `/` filters, `n` adds a server and `u` reads again.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { FilterX, Plus, RefreshCw, SearchX, ServerOff } from "lucide-react";
import { Link } from "wouter";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { ProxmoxData, ProxmoxImagesData, ProxmoxNode, ProxmoxStorage } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { uptime } from "../machine/MachinePage.tsx";
import { AccessSection, type LoadAccess } from "./AccessSection.tsx";
import { BackupSection, type LoadBackups } from "./BackupSection.tsx";
import { ConnectionCard, ConnectionRemoveDialog, ConnectionTestDialog } from "./ConnectionCard.tsx";
import { ConnectionForm } from "./ConnectionForm.tsx";
import { ConsoleAccess } from "./ConsoleAccess.tsx";
import { ClusterSection } from "./ClusterSection.tsx";
import type { ReadCluster } from "./cluster.ts";
import type { ReadDisks } from "./disks.ts";
import { DiskSection } from "./DiskSection.tsx";
import { FirewallSection, type LoadFirewall } from "./FirewallSection.tsx";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestCreateForm } from "./GuestCreateForm.tsx";
import { GuestList } from "./GuestList.tsx";
import { ImageSection } from "./ImageSection.tsx";
import { SnippetSection, type LoadSnippets } from "./SnippetSection.tsx";
import { guestRows, guestStateKey, nodeHref, share, type CreateKind } from "./model.ts";
import { JobSection, type LoadJobs } from "./JobSection.tsx";
import { Meta } from "./Meta.tsx";
import { NetworkSection, type LoadNetwork } from "./NetworkSection.tsx";
import { StorageSection, type LoadStorages } from "./StorageSection.tsx";

const STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;
const CARDS = "grid gap-gutter sm:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]";

/** The page while the servers are read: they answer over the network, so it may take a few seconds. */
function ProxmoxSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-gutter">
      <Skeleton className="h-16 w-full rounded-lg" />
      <div className={CARDS}>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-9 w-40" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-44" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

function NodeItem({ connection, node, server }: { connection: string; node: ProxmoxNode; server?: string }) {
  const { t, language } = useI18n();
  const cpu = node.cpu === null ? undefined : node.cpu * 100;
  const memory = share(node.memUsedBytes, node.memTotalBytes);
  const online = node.status === "online";
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-md border border-rule p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={nodeHref(connection, node.name)} className="font-medium break-words">
            {node.name}
          </Link>
          <Meta className="num text-sm text-ink-2" items={[server, node.cores === null ? null : t("pve.cores", { n: node.cores }), node.uptimeSeconds === null ? null : t("pve.upFor", { time: uptime(node.uptimeSeconds) })]} />
        </div>
        <StatusBadge tone={online ? "ok" : node.status === "offline" ? "error" : "off"}>{t(online ? "pve.n.online" : node.status === "offline" ? "pve.n.offline" : "pve.state.unknown")}</StatusBadge>
      </div>
      {online && cpu !== undefined ? <MeterRow icon={conceptIcon("cpu")} label="CPU" meterLabel={t("pve.m.cpu", { name: node.name })} percent={cpu} /> : null}
      {online && memory !== undefined ? (
        <MeterRow icon={conceptIcon("memory")} label={t("vm.f.memory")} meterLabel={t("pve.m.memory", { name: node.name })} value={t("pve.of", { used: bytes(node.memUsedBytes!, language), total: bytes(node.memTotalBytes!, language) })} percent={memory} />
      ) : null}
      {online ? null : <p className="text-sm text-ink-2">{t("pve.n.noReading")}</p>}
      {node.console ? <ConsoleAccess node={node} access={node.console} /> : null}
    </li>
  );
}

function StorageItem({ storage }: { storage: ProxmoxStorage }) {
  const { t, language } = useI18n();
  const used = share(storage.usedBytes, storage.totalBytes);
  const about = [storage.shared ? t("pve.s.shared") : storage.node, storage.type, storage.content.join(", ")];
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      {used !== undefined && storage.active ? (
        <MeterRow label={storage.name} meterLabel={t("pve.m.storage", { name: storage.name, node: storage.node })} value={t("pve.of", { used: bytes(storage.usedBytes!, language), total: bytes(storage.totalBytes!, language) })} percent={used} />
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="font-medium">{storage.name}</span>
          <StatusBadge tone="off">{t(storage.active ? "pve.s.unmeasured" : "pve.s.inactive")}</StatusBadge>
        </div>
      )}
      <Meta className="text-sm text-ink-2" items={about} />
    </li>
  );
}

interface ProxmoxPageProps {
  /** The read of the page; the mockup gives its own sample. */
  load?(): Promise<ProxmoxData>;
  loadNetwork?: LoadNetwork;
  /** The two reads of the defined storages (spec 0100). */
  loadStorages?: LoadStorages;
  /** The reads of the access (spec 0101). */
  loadAccess?: LoadAccess;
  /** The reads of the firewall (spec 0102). */
  loadFirewall?: LoadFirewall;
  loadCluster?: ReadCluster;
  loadDisks?: ReadDisks;
  loadBackups?: LoadBackups;
  loadImages?(connection: string): Promise<ProxmoxImagesData>;
  loadSnippets?: LoadSnippets;
  loadJobs?: LoadJobs;
}

export function ProxmoxPage({ load = api.proxmox, loadNetwork, loadStorages, loadAccess, loadFirewall, loadCluster, loadDisks, loadBackups, loadImages, loadSnippets, loadJobs }: ProxmoxPageProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const data = useResource(load, []);
  const [turn, setTurn] = useState(0);
  const reload = () => {
    data.reload();
    setTurn((value) => value + 1);
  };
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const [ask, setAsk] = useState<GuestAsk>();
  const [creating, setCreating] = useState<CreateKind>();

  const connections = useMemo(() => data.data?.connections ?? [], [data.data]);
  const several = connections.length > 1;
  const picked = several ? connections.find((connection) => connection.name === url.get("conn"))?.name : undefined;
  const shown = useMemo(() => (picked ? connections.filter((connection) => connection.name === picked) : connections), [connections, picked]);

  const reachable = shown.filter((connection) => !connection.error);
  const guests = useMemo(() => guestRows(shown), [shown]);
  const nodes = shown.flatMap((connection) => connection.nodes.map((node) => ({ node, server: connection.name })));
  const storage = shown.flatMap((connection) => connection.storage.map((entry) => ({ entry, server: connection.name })));
  const nodeNames = [...new Set(nodes.map(({ node }) => node.name))].sort();
  const filter = { q: (url.get("q") ?? "").trim().toLowerCase(), node: url.get("node") ?? "", type: url.get("type") ?? "", state: url.get("state") ?? "" };
  const visible = guests.filter(
    (guest) =>
      (!filter.q || guest.name.toLowerCase().includes(filter.q) || String(guest.vmid).includes(filter.q)) &&
      (!filter.node || guest.node === filter.node) &&
      (!filter.type || guest.type === filter.type) &&
      (!filter.state || guestStateKey(guest.status) === `pve.state.${filter.state}`),
  );
  const running = guests.filter((guest) => guest.status === "running").length;
  const online = nodes.filter(({ node }) => node.status === "online").length;
  const answering = connections.filter((connection) => !connection.error).length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "n" && connections.length) setAdding(true);
      else if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const added = () => {
    setAdding(false);
    data.reload();
  };
  const closed = (close: () => void) => (changed: boolean) => {
    close();
    if (changed) data.reload();
  };
  const choice = (name: "node" | "type" | "state", label: string, all: string, options: ReadonlyArray<readonly [value: string, label: string]>) => (
    <Select aria-label={label} value={filter[name]} onChange={(event) => url.set({ [name]: event.target.value }, { replace: true })} className="w-full sm:w-auto">
      <option value="">{all}</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </Select>
  );

  return (
    <>
      <PageHeader
        title={t("tab.proxmox")}
        description={t("sub.proxmox")}
        icon={conceptIcon("proxmox")}
        actions={
          <>
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
            {connections.length ? (
              <Button variant="primary" onClick={() => setAdding(true)}>
                <Plus size={16} aria-hidden="true" />
                {t("pve.add")}
              </Button>
            ) : null}
          </>
        }
      />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!data.data}
        empty={!connections.length}
        skeleton={<ProxmoxSkeleton />}
        error={t("pve.error")}
        errorHint={t("pve.errorHint")}
        onRetry={data.reload}
        whenEmpty={
          <div style={enter(1)} className="enter-rise flex flex-col gap-gutter">
            <EmptyNote icon={ServerOff} title={t("pve.none")} body={t("pve.noneBody")} className="max-w-none" />
            <Panel aria-labelledby="sv-pve-add" className="h-auto">
              <PanelHeader id="sv-pve-add" title={t("pve.add")} icon={conceptIcon("proxmox")} />
              <div className="p-4">
                <ConnectionForm onAdded={added} />
              </div>
            </Panel>
          </div>
        }
      >
        {several ? (
          <Segmented
            label={t("pve.pick")}
            value={picked ?? ""}
            onChange={(value) => url.set({ conn: value, node: null })}
            options={[{ value: "", label: t("pve.pickAll") }, ...connections.map((connection) => ({ value: connection.name, label: connection.name }))]}
          />
        ) : null}
        <SummaryStrip
          label={t("pve.summary")}
          style={enter(1)}
          className="enter-rise"
          figures={[
            { label: t("pve.servers"), icon: conceptIcon("proxmox"), value: `${answering}/${connections.length}`, detail: t("pve.sum.answering"), tone: answering < connections.length ? "error" : "ok" },
            { label: t("pve.nodes"), icon: conceptIcon("host"), value: `${online}/${nodes.length}`, detail: t("pve.sum.online"), tone: online < nodes.length ? "warn" : undefined },
            { label: t("pve.guests"), icon: conceptIcon("vm"), value: `${running}/${guests.length}`, detail: t("pve.sum.running") },
            { label: t("pve.storage"), icon: conceptIcon("storage"), value: storage.length, detail: t("pve.sum.storage", { n: storage.filter(({ entry }) => entry.active).length }) },
          ]}
        />
        <section aria-label={t("pve.servers")} style={enter(2)} className={`enter-rise ${CARDS}`}>
          {connections.map((connection) => (
            <ConnectionCard key={connection.name} connection={connection} onTest={() => setTesting(connection.name)} onRemove={() => setRemoving(connection.name)} />
          ))}
        </section>

        {nodes.length ? (
          <Panel aria-labelledby="sv-pve-nodes" style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-nodes" title={t("pve.nodes")} icon={conceptIcon("host")} />
            <ul className="grid gap-3 p-4 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
              {nodes.map(({ node, server }) => (
                <NodeItem key={`${server}/${node.name}`} connection={server} node={node} server={several ? server : undefined} />
              ))}
            </ul>
          </Panel>
        ) : null}

        {reachable.length ? (
          <Panel aria-labelledby="sv-pve-guests" style={enter(4)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-guests" title={t("pve.guests")} icon={conceptIcon("vm")}>
              <div className="flex flex-wrap gap-2">
                {(["vm", "ct"] as const).map((kind) => (
                  <Button key={kind} onClick={() => setCreating(kind)}>
                    <Plus size={16} aria-hidden="true" />
                    {t(`pve.cr.new.${kind}`)}
                  </Button>
                ))}
              </div>
            </PanelHeader>
            {guests.length ? (
              <div className="px-4 pt-3">
                <FilterBar param="q" label={t("pve.filter.text")} placeholder={t("pve.filter.text")} aside={t("pve.count", { n: visible.length, m: guests.length })}>
                  {choice("node", t("pve.filter.node"), t("pve.filter.allNodes"), nodeNames.map((name) => [name, name] as const))}
                  {choice("type", t("pve.filter.type"), t("pve.filter.allTypes"), [["vm", t("pve.type.vm")], ["lxc", t("pve.type.lxc")]])}
                  {choice("state", t("pve.filter.state"), t("pve.filter.allStates"), STATES.map((value) => [value, t(`pve.state.${value}`)] as const))}
                </FilterBar>
              </div>
            ) : null}
            {visible.length ? (
              <GuestList rows={visible} servers={several} onAction={setAsk} />
            ) : (
              <EmptyNote
                framed={false}
                className="p-4"
                icon={guests.length ? SearchX : conceptIcon("vmStopped")}
                title={t(guests.length ? "pve.noMatch" : "pve.noGuests")}
                body={t(guests.length ? "pve.noMatchBody" : "pve.noGuestsBody")}
                action={
                  guests.length ? (
                    <Button onClick={() => url.set({ q: null, node: null, type: null, state: null })}>
                      <FilterX size={16} aria-hidden="true" />
                      {t("pve.filter.clear")}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </Panel>
        ) : null}

        {shown.map((connection) =>
          connection.error ? null : (
            <Fragment key={connection.name}>
              <StorageSection connection={connection.name} nodes={connection.nodes.map((node) => node.name)} several={several} turn={turn} order={5} onChanged={reload} load={loadStorages}>
                {connection.storage.length ? (
                  <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
                    {connection.storage.map((entry) => (
                      <StorageItem key={`${entry.node}/${entry.name}`} storage={entry} />
                    ))}
                  </ul>
                ) : null}
              </StorageSection>
              <DiskSection connection={connection.name} places={connection} several={several} turn={turn} order={6} onChanged={reload} load={loadDisks} />
              <AccessSection connection={connection.name} places={connection} several={several} turn={turn} order={7} onChanged={reload} load={loadAccess} />
              <FirewallSection connection={connection.name} places={connection} several={several} turn={turn} order={8} onChanged={reload} load={loadFirewall} />
              <ClusterSection connection={connection.name} places={connection} several={several} turn={turn} order={9} onChanged={reload} load={loadCluster} />
              <NetworkSection connection={connection.name} several={several} turn={turn} order={10} onChanged={reload} load={loadNetwork} />
              <ImageSection connection={connection.name} places={connection} several={several} turn={turn} order={11} onChanged={reload} load={loadImages} />
              <SnippetSection connection={connection.name} mode={connection.mode} places={connection} several={several} turn={turn} order={12} onChanged={reload} load={loadSnippets} />
              <BackupSection connection={connection.name} places={connection} several={several} turn={turn} order={13} onChanged={reload} load={loadBackups} />
              <JobSection connection={connection.name} places={connection} several={several} turn={turn} order={14} onChanged={reload} load={loadJobs} />
            </Fragment>
          ),
        )}
      </RegionState>

      {adding ? (
        <Dialog variant="wide" title={t("pve.add")} onClose={() => setAdding(false)} closeLabel={t("detail.close")}>
          <ConnectionForm onAdded={added} onCancel={() => setAdding(false)} />
        </Dialog>
      ) : null}
      {testing ? <ConnectionTestDialog name={testing} onClose={closed(() => setTesting(undefined))} /> : null}
      {removing ? <ConnectionRemoveDialog name={removing} onClose={closed(() => setRemoving(undefined))} /> : null}
      {creating ? (
        <GuestCreateForm
          kind={creating}
          servers={reachable}
          onClose={(changed) => {
            setCreating(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {ask ? <GuestActionDialog {...ask} onClose={closed(() => setAsk(undefined))} /> : null}
    </>
  );
}
