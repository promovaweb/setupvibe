/**
 * Proxmox servers list of the web (`/proxmox`, spec 0090, spec 0111): the
 * servers that were added, each linking to its own page (`/proxmox/:connection`),
 * plus the nodes and VMs/containers across all servers with filters stored in
 * `history.state` (`useScreenState`). Heavy server sections (storage, disks,
 * access, firewall, cluster, network, images, cloud-init, backups, schedules)
 * live on their own pages under `/proxmox/:connection/:section` so `/proxmox`
 * only reads `/api/v1/proxmox`.
 *
 * Keys: `/` filters, `n` adds a server and `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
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
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { ProxmoxData, ProxmoxNode, ProxmoxStorage } from "../../lib/types.ts";
import { useScreenState } from "../../lib/url.ts";
import { uptime } from "../machine/MachinePage.tsx";
import { ConnectionCard, ConnectionRemoveDialog, ConnectionTestDialog } from "./ConnectionCard.tsx";
import { ConnectionForm } from "./ConnectionForm.tsx";
import { ConsoleAccess } from "./ConsoleAccess.tsx";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestCreateForm } from "./GuestCreateForm.tsx";
import { GuestList } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { guestRows, guestStateKey, nodeHref, share, type CreateKind } from "./model.ts";
import "./routes.ts";

const STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;
const CARDS = "grid gap-gutter sm:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]";

/** The page while the servers are read: they answer over the network, so it may take a few seconds. */
export function ProxmoxSkeleton() {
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

export function NodeItem({ connection, node, server }: { connection: string; node: ProxmoxNode; server?: string }) {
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

export function StorageItem({ storage }: { storage: ProxmoxStorage }) {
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
}

export function ProxmoxPage({ load = api.proxmox }: ProxmoxPageProps) {
  const { t } = useI18n();
  const screen = useScreenState();
  const data = useResource(load, []);
  const reload = () => {
    data.reload();
  };
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const [ask, setAsk] = useState<GuestAsk>();
  const [creating, setCreating] = useState<CreateKind>();

  const connections = useMemo(() => data.data?.connections ?? [], [data.data]);
  const several = connections.length > 1;
  const reachable = connections.filter((connection) => !connection.error);
  const guests = useMemo(() => guestRows(connections), [connections]);
  const nodes = connections.flatMap((connection) => connection.nodes.map((node) => ({ node, server: connection.name })));
  const storage = connections.flatMap((connection) => connection.storage.map((entry) => ({ entry, server: connection.name })));
  const nodeNames = [...new Set(nodes.map(({ node }) => node.name))].sort();
  const filter = { q: (screen.get("q") ?? "").trim().toLowerCase(), node: screen.get("node") ?? "", type: screen.get("type") ?? "", state: screen.get("state") ?? "" };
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
    <Select aria-label={label} value={filter[name]} onChange={(event) => screen.set({ [name]: event.target.value })} className="w-full sm:w-auto">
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
                    <Button onClick={() => screen.set({ q: null, node: null, type: null, state: null })}>
                      <FilterX size={16} aria-hidden="true" />
                      {t("pve.filter.clear")}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </Panel>
        ) : null}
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
