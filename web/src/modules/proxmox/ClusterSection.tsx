/**
 * The cluster of a server (spec 0103, T029; `/proxmox/:connection/cluster/:tab`):
 * its name, the quorum and the votes, and one tab for its nodes, its high
 * availability, the groups of it and the options of the datacenter,
 * where only the open one is read. Each line opens its own page (`ClusterDetailPage`).
 * A server in no cluster has its node and its options, and the two ways into
 * one. On a phone the tabs are a select.
 */
import { useState } from "react";
import { KeyRound, LogIn, Plus } from "lucide-react";
import { useLocation } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { itemId, readTab, TAB_ICONS, tabsOf, type ClusterList as List, type ClusterPlaces, type ClusterTab, type ReadCluster } from "./cluster.ts";
import { ClusterDialog, type ClusterAsk } from "./ClusterDialog.tsx";
import { ClusterList } from "./ClusterList.tsx";
import { ClusterRemoveDialog, type ClusterRemoval } from "./ClusterRemoveDialog.tsx";
import { ClusterOptions, ClusterSummary, ManagerState } from "./ClusterState.tsx";
import { usePhone } from "./GuestList.tsx";
import { failureKey, failureKind } from "./model.ts";
import { clusterItemHref, clusterTabHref } from "./routes.ts";

interface ClusterSectionProps {
  connection: string;
  places: ClusterPlaces;
  /** Active tab from the route path (`/proxmox/:connection/cluster/:tab`). */
  tab?: string;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  /** The reads of the section; the stories give their own. */
  load?: ReadCluster;
}

const skeleton = (
  <div className="flex flex-col gap-3">
    {Array.from({ length: 4 }, (_, index) => (
      <Skeleton key={index} className="h-6 w-full" />
    ))}
  </div>
);

export function ClusterSection({ connection, places, tab: givenTab, turn = 0, order = 8, onChanged, load = api.proxmoxClusterRead }: ClusterSectionProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const phone = usePhone();
  const tabsId = useTabsId();
  const [failures, setFailures] = useState<{ state?: unknown; list?: unknown }>({});
  const [ask, setAsk] = useState<ClusterAsk>();
  const [removal, setRemoval] = useState<ClusterRemoval>();
  const failed = (of: "state" | "list") => (cause: unknown) => {
    setFailures((current) => ({ ...current, [of]: cause }));
    throw cause;
  };
  const state = useResource(async () => (await load(connection, "cluster/status").catch(failed("state"))).cluster, [connection, turn]);
  const cluster = state.data;
  const alone = cluster?.clustered === false;
  const tabs = tabsOf(cluster);
  const tab = tabs.find((id) => id === givenTab) ?? "nodes";
  const list = useResource<List | undefined>(async () => (tab === "nodes" ? undefined : readTab(load, connection, tab).catch(failed("list"))), [connection, tab, turn]);

  // What is held may still be of the tab that was open before.
  const data: List | undefined = tab === "nodes" ? cluster && { tab, items: cluster.nodes.map((row) => ({ kind: "node", row })) } : list.data?.tab === tab ? list.data : undefined;
  const reading = tab === "nodes" ? state : list;
  const close = (changed: boolean) => {
    setAsk(undefined);
    setRemoval(undefined);
    if (changed) onChanged();
  };

  const reason = failureKey(failureKind(failures[tab === "nodes" ? "state" : "list"]));
  const hint = reason === "pve.err.forbidden" ? t("pve.clu.forbidden") : t(`${reason}.fix`);
  const titleId = `sv-pve-cluster-${connection}`;
  const title = t("pve.clu.title");
  const retry = () => {
    if (state.failed) state.reload();
    if (tab !== "nodes") list.reload();
  };

  const empty = (key: string, body: string) => <EmptyNote framed={false} className="border-t border-rule p-4" icon={conceptIcon(TAB_ICONS[tab])} title={t(key)} body={t(body)} />;
  const shown = (read: List) => {
    if (read.tab === "options") return <ClusterOptions data={read.options} onEdit={() => setAsk({ action: "options", options: read.options.options })} />;
    if (read.tab === "groups" && !read.supported) return empty("pve.clu.gone", "pve.clu.goneBody");
    return (
      <>
        {read.tab === "ha" ? <ManagerState ha={read.ha} /> : null}
        {read.items.length ? (
          <ClusterList connection={connection} kind={read.items[0]!.kind} title={t(`pve.clu.tab.${read.tab}`)} items={read.items} href={(item) => clusterItemHref(connection, read.tab, itemId(item))} />
        ) : (
          empty(`pve.clu.empty.${read.tab}`, `pve.clu.emptyBody.${read.tab}`)
        )}
      </>
    );
  };
  const content = (
    <div className={data ? undefined : "px-4 pb-4"}>
      <RegionState loading={reading.loading} failed={reading.failed} ready={data !== undefined} skeleton={skeleton} error={t(reason)} errorHint={hint} onRetry={retry}>
        {data ? shown(data) : null}
      </RegionState>
    </div>
  );

  const button = (Icon: typeof Plus, label: string, what: ClusterAsk) => (
    <Button onClick={() => setAsk(what)}>
      <Icon size={16} aria-hidden="true" />
      {t(label)}
    </Button>
  );
  const actions = alone ? (
    <span className="flex flex-wrap gap-2">
      {button(Plus, "pve.clu.create", { action: "create" })}
      {button(LogIn, "pve.clu.join", { action: "join" })}
    </span>
  ) : tab === "nodes" ? (
    cluster && button(KeyRound, "pve.clu.joinData", { action: "joinData" })
  ) : data?.tab === "ha" ? (
    button(Plus, "pve.clu.new.ha", { action: "resource", taken: data.items.flatMap((item) => (item.kind === "resource" ? [item.row.vmid] : [])) })
  ) : data?.tab === "groups" && data.supported ? (
    button(Plus, "pve.clu.new.groups", { action: "group" })
  ) : null;

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={title} icon={conceptIcon("stacks")}>
          {actions}
        </PanelHeader>
        <div className="px-4 pt-3">
          {cluster ? <ClusterSummary cluster={cluster} /> : state.failed ? <StatusBadge tone="warn">{t("pve.clu.unread")}</StatusBadge> : <Skeleton className="h-5 w-64 max-w-full" />}
        </div>
        {phone ? (
          <>
            <Field label={t("pve.clu.pick")} reserve={false} className="px-4 pt-3 pb-4">
              {(tie) => (
                <Select {...tie} value={tab} onChange={(event) => navigate(clusterTabHref(connection, event.target.value as ClusterTab))}>
                  {tabs.map((id) => (
                    <option key={id} value={id}>
                      {t(`pve.clu.tab.${id}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {content}
          </>
        ) : (
          <>
            <div className="px-4 pt-3 pb-4">
              <Tabs base={tabsId} label={title} value={tab} items={tabs.map((id) => ({ id, label: t(`pve.clu.tab.${id}`), icon: conceptIcon(TAB_ICONS[id]), href: clusterTabHref(connection, id) }))} />
            </div>
            <TabPanel base={tabsId} value={tab}>
              {content}
            </TabPanel>
          </>
        )}
      </Panel>
      {ask ? <ClusterDialog connection={connection} ask={ask} places={places} read={load} onClose={close} /> : null}
      {removal ? <ClusterRemoveDialog connection={connection} removal={removal} onClose={close} /> : null}
    </div>
  );
}
