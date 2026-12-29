/**
 * One node of a Proxmox server (`/proxmox/:connection/node/:node`, spec 0106,
 * T029): its state in the header, with the restart and the shutdown, and its
 * parts in tabs, each read only when it is open. A node that does not exist, a
 * token without the privilege and a node that does not answer each say so.
 * After a restart or a shutdown of the node the connection goes through, the
 * page waits for it instead of showing an error.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRightLeft, Boxes, Play, Power, RefreshCw, RotateCcw, SearchX, Square, WifiOff } from "lucide-react";
import { Link, useRoute } from "wouter";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu, ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, tabId, useTabsId } from "../../components/ui/tabs.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { NodeGuestsDialog } from "./BulkNodeDialog.tsx";
import type { ProxmoxNodeGuestsAction } from "../../lib/types.ts";
import { Meta } from "./Meta.tsx";
import type { ReadMetrics } from "./metrics.ts";
import { isMissing, NODE_TABS, nodeFailure, type NodeTab, type PowerAction, type ReadNode } from "./node.ts";
import { NodeCertificates } from "./NodeCertificates.tsx";
import { NodeHistory } from "./NodeHistory.tsx";
import { NodeLog } from "./NodeLog.tsx";
import { NodeNetwork } from "./NodeNetwork.tsx";
import { NodePowerDialog } from "./NodePowerDialog.tsx";
import { useNodeResource } from "./NodeRegion.tsx";
import { NodeServices } from "./NodeServices.tsx";
import { NodeSummary } from "./NodeSummary.tsx";
import { NodeTasks } from "./NodeTasks.tsx";
import { NodeUpdates } from "./NodeUpdates.tsx";
import { nodeTabHref, serverHref } from "./routes.ts";

const ICONS: Record<NodeTab, string> = { summary: "details", history: "history", services: "services", updates: "outdated", network: "network", certificates: "security", log: "logs", tasks: "runs" };
const PARTS = { services: NodeServices, updates: NodeUpdates, network: NodeNetwork, certificates: NodeCertificates, log: NodeLog, tasks: NodeTasks };

interface NodePageProps {
  /** The node to show; without it, the one of the address. */
  connection?: string;
  node?: string;
  /** Optional tab override for stories. */
  tab?: NodeTab;
  /** The read of every part; the mockup and the stories give their own. */
  load?: ReadNode;
  /** The read of the history, which also comes from the guests. */
  loadMetrics?: ReadMetrics;
  /** The connection already dropped with the node; for the stories. */
  lost?: PowerAction;
}

export function NodePage({ connection: givenConnection, node: givenNode, tab: givenTab, load = api.proxmoxNodeRead, loadMetrics, lost: givenLost }: NodePageProps) {
  const { t } = useI18n();
  const tabs = useTabsId();
  const [, params] = useRoute<{ connection: string; node: string; tab?: string }>("/proxmox/:connection/node/:node/:tab?");
  const connection = givenConnection ?? decodeSegment(params?.connection);
  const node = givenNode ?? decodeSegment(params?.node);
  const rawTab = givenTab ?? decodeSegment(params?.tab);
  const tab = NODE_TABS.find((name) => name === rawTab) ?? "summary";
  const [asked, setAsked] = useState<PowerAction>();
  const [guests, setGuests] = useState<ProxmoxNodeGuestsAction>();
  const [lost, setLost] = useState(givenLost);
  const [waiting, setWaiting] = useState<"asking" | "silent">();
  const [turn, setTurn] = useState(0);
  const resource = useNodeResource(() => load(connection, node, "status"), [connection, node]);
  const detail = lost ? undefined : resource.data?.node;
  const tabHref = (name: NodeTab) => nodeTabHref(connection, node, name);

  // On a phone the strip of the tabs scrolls by itself: the open one is brought into it, without moving the page.
  useEffect(() => {
    const open = document.getElementById(tabId(tabs, tab));
    const strip = open?.closest<HTMLElement>("[data-node-tabs]");
    if (open && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = open.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2;
  }, [tabs, tab]);

  const reload = () => {
    resource.reload();
    setTurn((value) => value + 1);
  };
  const ask = () => {
    setWaiting("asking");
    load(connection, node, "status").then(
      (answer) => {
        resource.set(answer);
        setWaiting(undefined);
        setLost(undefined);
        setTurn((value) => value + 1);
      },
      () => setWaiting("silent"),
    );
  };

  const failed = !lost && resource.failed;
  const missing = failed && isMissing(resource.failure);
  const failure = nodeFailure(resource.failure, node, "Sys.Audit", t, true);
  const Part = tab === "summary" || tab === "history" ? undefined : PARTS[tab];
  return (
    <>
      <PageHeader
        title={node}
        icon={conceptIcon("host")}
        meta={
          detail ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <StatusBadge tone={detail.status === "online" ? "ok" : "off"}>{t(detail.status === "online" ? "pve.n.online" : "pve.state.unknown")}</StatusBadge>
              <Meta items={[connection, detail.version && `Proxmox VE ${detail.version}`]} />
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button asChild>
              <Link href={serverHref(connection)}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("pve.srv.back", { name: connection })}</ActionText>
              </Link>
            </Button>
            {detail ? (
              <>
                <DropdownMenu
                  label={t("pve.gr.node")}
                  trigger={
                    <>
                      <Boxes size={16} aria-hidden="true" />
                      <ActionText>{t("pve.gr.node")}</ActionText>
                    </>
                  }
                  items={[
                    { label: t("pve.gr.node.start"), icon: Play, onSelect: () => setGuests("start") },
                    { label: t("pve.gr.node.stop"), icon: Square, onSelect: () => setGuests("stop") },
                    { label: t("pve.gr.node.migrate"), icon: ArrowRightLeft, onSelect: () => setGuests("migrate") },
                  ]}
                />
                <Button onClick={() => setAsked("reboot")}>
                  <RotateCcw size={16} aria-hidden="true" />
                  <ActionText>{t("pve.nd.reboot")}</ActionText>
                </Button>
                <Button variant="danger" onClick={() => setAsked("shutdown")}>
                  <Power size={16} aria-hidden="true" />
                  <ActionText>{t("pve.nd.shutdown")}</ActionText>
                </Button>
              </>
            ) : null}
          </>
        }
      />
      {lost ? (
        <EmptyNote
          icon={WifiOff}
          title={t("pve.nd.lost", { name: node })}
          className="max-w-none"
          body={
            <>
              {t(`pve.nd.lost.${lost}`)}
              <span role="status" className="mt-1 block font-medium text-ink">
                {waiting === "silent" ? t("pve.nd.lostStill") : null}
              </span>
            </>
          }
          action={
            <Button variant="primary" busy={waiting === "asking"} onClick={ask}>
              {waiting === "asking" ? null : <RefreshCw size={16} aria-hidden="true" />}
              {t("app.retry")}
            </Button>
          }
        />
      ) : missing ? (
        <EmptyNote
          icon={SearchX}
          title={t("pve.nd.missing")}
          body={t("pve.nd.missingBody", { id: node, name: connection })}
          className="max-w-none"
          action={
            <Button asChild variant="primary">
              <Link href={serverHref(connection)}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.srv.back", { name: connection })}
              </Link>
            </Button>
          }
        />
      ) : failed ? (
        <ErrorNote message={failure.title} hint={failure.hint || undefined} retryLabel={t("app.retry")} onRetry={reload} />
      ) : (
        <>
          <div style={enter(1)} className="enter-rise min-w-0">
            <Tabs base={tabs} marker="data-node-tabs" label={t("pve.nd.tabs", { name: node })} value={tab} items={NODE_TABS.map((name) => ({ id: name, label: t(`pve.nd.tab.${name}`), href: tabHref(name), icon: conceptIcon(ICONS[name]) }))} />
          </div>
          <TabPanel base={tabs} value={tab}>
            {tab === "history" ? (
              <NodeHistory key={turn} connection={connection} node={node} load={loadMetrics} />
            ) : Part ? (
              <Part key={turn} connection={connection} node={node} load={load} />
            ) : detail ? (
              <NodeSummary connection={connection} node={node} load={load} detail={detail} turn={turn} tabHref={tabHref} />
            ) : (
              <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait grid gap-gutter xl:grid-cols-12">
                <Skeleton className="h-64 w-full xl:col-span-7" />
                <Skeleton className="h-64 w-full xl:col-span-5" />
              </div>
            )}
          </TabPanel>
        </>
      )}
      {guests ? (
        <NodeGuestsDialog
          connection={connection}
          node={node}
          action={guests}
          onClose={(changed) => {
            setGuests(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked ? (
        <NodePowerDialog
          connection={connection}
          node={node}
          action={asked}
          onClose={(sent, gone) => {
            setAsked(undefined);
            if (gone) setLost(asked);
            else if (sent) reload();
          }}
        />
      ) : null}
    </>
  );
}
