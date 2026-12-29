/**
 * Full-page detail for one Proxmox cluster node, HA resource or HA group
 * (`/proxmox/:connection/cluster/:tab/:item`, spec 0111, Lote U3).
 */
import { useId, useState } from "react";
import { ArrowLeft, ArrowRightLeft, Pencil, Power, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { itemId, itemTitle, readTab, TAB_ICONS, type ClusterItem, type ClusterList, type ClusterTab } from "./cluster.ts";
import { ClusterDialog, type ClusterAsk } from "./ClusterDialog.tsx";
import { GroupNodes, Links, NodeState, ResourceState } from "./ClusterList.tsx";
import { ClusterRemoveDialog, type ClusterRemoval } from "./ClusterRemoveDialog.tsx";
import { failureKey, failureKind } from "./model.ts";
import { clusterTabHref } from "./routes.ts";

const VALID_TABS: readonly Exclude<ClusterTab, "options">[] = ["nodes", "ha", "groups"];

export function ClusterDetailPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; tab?: string; item?: string }>();
  const connection = decodeSegment(params.connection);
  const rawTab = decodeSegment(params.tab);
  const tab: Exclude<ClusterTab, "options"> = (VALID_TABS as readonly string[]).includes(rawTab) ? (rawTab as Exclude<ClusterTab, "options">) : "nodes";
  const targetId = decodeSegment(params.item);
  const backHref = clusterTabHref(connection, tab);
  const why = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [ask, setAsk] = useState<ClusterAsk>();
  const [removal, setRemoval] = useState<ClusterRemoval>();

  const state = useResource(async () => {
    try {
      setFailure(undefined);
      return (await api.proxmoxClusterRead(connection, "cluster/status")).cluster;
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const list = useResource<ClusterList | undefined>(async () => {
    if (tab === "nodes") return undefined;
    try {
      setFailure(undefined);
      return await readTab(api.proxmoxClusterRead, connection, tab);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, tab, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const places = server.data?.connections.find((entry) => entry.name === connection) ?? { guests: [] };

  const cluster = state.data;
  const alone = cluster?.clustered === false;
  const items: ClusterItem[] | undefined = tab === "nodes" ? cluster?.nodes.map((row) => ({ kind: "node", row })) : list.data?.items;
  const item = items?.find((entry) => itemId(entry) === targetId);
  const reading = tab === "nodes" ? state : list;
  const reason = failureKey(failureKind(failure));
  const icon = conceptIcon(TAB_ICONS[tab]);

  const reload = () => {
    state.reload();
    if (tab !== "nodes") list.reload();
    setTurn((value) => value + 1);
  };

  const kept = item?.kind === "node" ? (item.row.local ? "pve.clu.whyLocal" : item.row.online ? "pve.clu.whyOnline" : undefined) : undefined;

  return (
    <>
      <PageHeader
        title={item ? itemTitle(item) : targetId}
        icon={icon}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {item?.kind === "node" && !alone ? (
              <Button variant="danger" disabled={kept !== undefined} aria-describedby={kept ? why : undefined} onClick={() => setRemoval(item)}>
                <Trash2 size={16} aria-hidden="true" />
                {t("pve.removeShort")}
              </Button>
            ) : null}
            {item?.kind === "group" ? (
              <>
                <Button onClick={() => setAsk({ action: "group", row: item.row })}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setRemoval(item)}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.removeShort")}
                </Button>
              </>
            ) : null}
            {item?.kind === "resource" ? (
              <>
                <Button onClick={() => setAsk({ action: "resource", row: item.row })}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button onClick={() => setAsk({ action: "move", move: "migrate", row: item.row })}>
                  <ArrowRightLeft size={16} aria-hidden="true" />
                  {t("pve.clu.migrate")}
                </Button>
                <Button onClick={() => setAsk({ action: "move", move: "relocate", row: item.row })}>
                  <Power size={16} aria-hidden="true" />
                  {t("pve.clu.relocate")}
                </Button>
                <Button variant="danger" onClick={() => setRemoval(item)}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.clu.take")}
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

      {reading.loading && !item ? (
        <DetailSkeleton />
      ) : reading.failed && !items ? (
        <ErrorNote message={t(reason)} hint={reason === "pve.err.forbidden" ? t("pve.clu.forbidden") : t(`${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : item ? (
        <div className="flex flex-col gap-gutter">
          {kept && !alone ? <p id={why} className="text-sm text-ink-2">{t(kept)}</p> : null}
          <Panel aria-labelledby="sv-pve-clu-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-clu-facts" title={t("pve.dt.details")} icon={icon} />
            <div className="p-4">
              {item.kind === "node" ? (
                <Facts
                  columns
                  rows={[
                    [t("pve.clu.state"), <NodeState node={item.row} />],
                    ...(item.row.local ? [[t("pve.clu.connection"), t("pve.clu.local")] as const] : []),
                    [t("pve.clu.corosync"), item.row.id],
                    [t("pve.clu.address"), item.row.address && <span className="num">{item.row.address}</span>],
                    [t("pve.clu.nodeVotes"), item.row.votes],
                    [t("pve.clu.links"), <Links links={item.row.links} />],
                  ]}
                />
              ) : item.kind === "group" ? (
                <Facts
                  columns
                  rows={[
                    [t("pve.clu.nodes"), <GroupNodes nodes={item.row.nodes} />],
                    [t("pve.clu.restricted"), t(item.row.restricted ? "pve.clu.yes" : "pve.clu.no")],
                    [t("pve.clu.nofailback"), t(item.row.nofailback ? "pve.clu.yes" : "pve.clu.no")],
                    [t("pve.clu.comment"), item.row.comment],
                  ]}
                />
              ) : (
                <Facts
                  columns
                  rows={[
                    [t("pve.clu.type"), t(`pve.clu.type.${item.row.type}`)],
                    [t("pve.clu.requested"), <ResourceState state={item.row.state} />],
                    [t("pve.clu.current"), <ResourceState state={item.row.status} />],
                    [t("pve.clu.node"), item.row.node],
                    [t("pve.clu.group"), item.row.group],
                    [t("pve.clu.maxRestart"), item.row.maxRestart],
                    [t("pve.clu.maxRelocate"), item.row.maxRelocate],
                    [t("pve.clu.comment"), item.row.comment],
                  ]}
                />
              )}
            </div>
          </Panel>
          {item.kind === "group" ? (
            <Panel aria-labelledby="sv-pve-clu-used" style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id="sv-pve-clu-used" title={t("pve.clu.usedBy")} icon={conceptIcon("health")} />
              <div className="p-4">
                {item.row.usedBy.length ? (
                  <ul aria-labelledby="sv-pve-clu-used" className="flex flex-col gap-1 text-sm">
                    {item.row.usedBy.map((sid) => (
                      <li key={sid}>{sid}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-2">{t("pve.clu.unused")}</p>
                )}
              </div>
            </Panel>
          ) : null}
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={icon}
          title={t("pve.dt.notFound.cluster")}
          body={t("pve.dt.notFoundBody", { id: targetId, name: connection })}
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

      {ask ? (
        <ClusterDialog
          connection={connection}
          ask={ask}
          places={places}
          read={api.proxmoxClusterRead}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {removal ? (
        <ClusterRemoveDialog
          connection={connection}
          removal={removal}
          onClose={(changed) => {
            setRemoval(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
