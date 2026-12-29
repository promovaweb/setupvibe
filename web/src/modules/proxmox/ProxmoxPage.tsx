/**
 * Proxmox servers list of the web (`/proxmox`, specs 0090, 0111 and 0121):
 * the simple screen of ProxmoxHome over `/api/v1/proxmox`, plus the node
 * and storage pieces the page of a server reuses. The sections of a server
 * live on their own pages under `/proxmox/:connection/:section`.
 *
 * Keys: `n` adds a server and `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ServerOff } from "lucide-react";
import { Link, useLocation } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { ProxmoxConnection, ProxmoxData, ProxmoxNode, ProxmoxStorage } from "../../lib/types.ts";
import { uptime } from "../machine/MachinePage.tsx";
import { ConnectionRemoveDialog, ConnectionTestDialog } from "./ConnectionCard.tsx";
import { ConnectionForm } from "./ConnectionForm.tsx";
import { ConsoleAccess } from "./ConsoleAccess.tsx";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestCreateForm } from "./GuestCreateForm.tsx";
import { Meta } from "./Meta.tsx";
import { failureKey, nodeHref, share, type CreateKind } from "./model.ts";
import { connectionEditHref } from "./routes.ts";
import { simpleServer, stateOf } from "./simple/adapt.ts";
import type { GuestAction } from "./simple/GuestTable.tsx";
import type { SimpleGuest, SimpleServer } from "./simple/model.ts";
import { ProxmoxHome } from "./simple/ProxmoxHome.tsx";
import type { ServerAction } from "./simple/ServerCard.tsx";
import { ShutdownThisMachine } from "./simple/ShutdownThisMachine.tsx";
import "./routes.ts";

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

/**
 * The simple `/proxmox` of spec 0121: the fix of a token without permission
 * first, one card per server and the VMs right under it (ProxmoxHome), with
 * the dialogs of today for adding, testing, removing, creating and the power
 * actions. The VM where SetupVibe runs asks its name typed before a shutdown.
 */
export function ProxmoxPage({ load = api.proxmox }: ProxmoxPageProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const data = useResource(load, []);
  const reload = () => {
    data.reload();
  };
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const [ask, setAsk] = useState<GuestAsk>();
  const [creating, setCreating] = useState<CreateKind>();
  const [shutting, setShutting] = useState<SimpleGuest>();
  const [verifying, setVerifying] = useState<string>();

  const connections = useMemo(() => data.data?.connections ?? [], [data.data]);
  const describe = (error: NonNullable<ProxmoxConnection["error"]>) => ({ cause: t(failureKey(error.kind, error.reason)), fix: t(`${failureKey(error.kind, error.reason)}.fix`) });
  const servers = useMemo(() => connections.map((connection) => simpleServer(connection, describe)), [connections, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const reachable = connections.filter((connection) => stateOf(connection) === "connected");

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

  const onServerAction = (server: SimpleServer, action: ServerAction) => {
    if (action === "edit") navigate(connectionEditHref(server.name));
    else if (action === "test") setTesting(server.name);
    else if (action === "remove") setRemoving(server.name);
    else if (action === "retry") reload();
    else if (action === "shell") {
      const node = server.nodes.find((entry) => entry.online) ?? server.nodes[0];
      navigate(node ? nodeHref(server.name, node.name) : connectionEditHref(server.name));
    } else if (action === "tls") {
      // The path of PE1: the same edit, which tests the address with the check on before it saves.
      setVerifying(server.name);
      api.editProxmoxConnection(server.name, { insecure: false }).then(
        () => {
          setVerifying(undefined);
          reload();
        },
        () => {
          setVerifying(undefined);
          navigate(connectionEditHref(server.name));
        },
      );
    }
  };
  const onGuestAction = (guest: SimpleGuest, action: GuestAction) => {
    if (action === "shutdown" && guest.thisMachine) setShutting(guest);
    else setAsk({ connection: guest.server, vmid: guest.vmid, name: guest.name, action });
  };
  const shuttingServer = shutting ? servers.find((server) => server.name === shutting.server) : undefined;

  const header = (
    <PageHeader
      title={t("tab.proxmox")}
      description={t("sub.proxmox")}
      icon={conceptIcon("proxmox")}
      actions={
        <Button onClick={reload}>
          <RefreshCw size={16} aria-hidden="true" />
          <ActionText>{t("mod.reload")}</ActionText>
        </Button>
      }
    />
  );

  return (
    <>
      {(data.data && connections.length) || (data.loading && !data.data) ? (
        // One tree for loading and loaded, so the header and its buttons stay the same nodes when the data arrives.
        <div aria-busy={verifying || data.loading ? true : undefined} className="contents">
          <ProxmoxHome servers={servers} loading={!data.data} onAdd={() => setAdding(true)} onReload={reload} onServerAction={onServerAction} onGuestAction={onGuestAction} onCreate={(kind) => setCreating(kind)} />
        </div>
      ) : (
        <>
          {header}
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
            {null}
          </RegionState>
        </>
      )}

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
      {shutting ? (
        <ShutdownThisMachine
          guest={shutting}
          serverUrl={shuttingServer?.url ?? ""}
          onCancel={() => setShutting(undefined)}
          onConfirm={() => {
            setShutting(undefined);
            setAsk({ connection: shutting.server, vmid: shutting.vmid, name: shutting.name, action: "shutdown", thisMachine: shutting.name, typed: true });
          }}
        />
      ) : null}
      {ask ? <GuestActionDialog {...ask} onClose={closed(() => setAsk(undefined))} /> : null}
    </>
  );
}
