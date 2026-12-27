/**
 * The network of the nodes of a server on /proxmox (spec 0099, T029), under
 * its storage: its own read, so a failure here leaves the rest of the page.
 * Each online node has what waits to be applied and its interfaces, with the
 * open one beside them (`?iface=`), and the dialogs create, change and remove.
 */
import { useState } from "react";
import { Network, Plus, TriangleAlert, WifiOff } from "lucide-react";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxInterface, ProxmoxNetworkData } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { failureKey, failureKind } from "./model.ts";
import { interfaceId } from "./network.ts";
import { NetworkDialog } from "./NetworkDialog.tsx";
import { NetworkDetail, NetworkList, type LoadInterface } from "./NetworkList.tsx";
import { NetworkPending } from "./NetworkPending.tsx";
import { NetworkRemoveDialog } from "./NetworkRemoveDialog.tsx";

/** The two reads of the section; the stories give their own. */
export interface LoadNetwork {
  network(connection: string): Promise<ProxmoxNetworkData>;
  interface: LoadInterface;
}

const READS: LoadNetwork = { network: api.proxmoxNetwork, interface: api.proxmoxInterface };

interface NetworkSectionProps {
  connection: string;
  /** The page shows more than one server: the title says whose network this is. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadNetwork;
}

type Asked = { action: "create" } | { action: "edit" | "remove"; row: ProxmoxInterface };

export function NetworkSection({ connection, several, turn = 0, order = 6, onChanged, load = READS }: NetworkSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      return await load.network(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const data = resource.data;
  const open = data?.interfaces.find((row) => interfaceId(connection, row) === url.get("iface"));
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-network-${connection}`;

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? t("pve.nw.of", { name: connection }) : t("pve.nw.title")} icon={Network}>
          {data?.nodes.length ? (
            <Button onClick={() => setAsked({ action: "create" })}>
              <Plus size={16} aria-hidden="true" />
              {t("pve.nw.new")}
            </Button>
          ) : null}
        </PanelHeader>
        <div className={data ? undefined : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={data !== undefined}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(reason === "pve.err.forbidden" ? "pve.nw.forbidden.fix" : `${reason}.fix`)}
            onRetry={resource.reload}
          >
            {data ? (
              <>
                {data.nodes.length ? null : <EmptyNote framed={false} className="p-4" icon={WifiOff} title={t("pve.nw.noNodes")} body={t("pve.nw.noNodesBody")} />}
                {data.nodes.map((state, index) => {
                  const { node, management } = state;
                  const rows = data.interfaces.filter((row) => row.node === node);
                  const notices = [
                    // Proxmox hides the bridges from a token without the SDN privilege and does not say so.
                    ...(rows.some((row) => row.type === "bridge") ? [] : [t("pve.nw.noBridge", { node })]),
                    ...(rows.length && !management.length ? [t("pve.nw.noManagement", { node })] : []),
                  ];
                  return (
                    <section key={node} aria-label={node} className={index ? "border-t border-rule" : undefined}>
                      <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
                        <h3 className="text-sm font-medium">{node}</h3>
                        <NetworkPending connection={connection} state={state} onChanged={onChanged} />
                        {notices.map((notice) => (
                          <Alert key={notice} variant="warning" role="note">
                            <TriangleAlert aria-hidden="true" />
                            <AlertDescription>{notice}</AlertDescription>
                          </Alert>
                        ))}
                      </div>
                      {rows.length ? (
                        <NetworkList connection={connection} node={node} rows={rows} href={(row) => url.href({ iface: interfaceId(connection, row) })} activeId={open && interfaceId(connection, open)} compact={open !== undefined} />
                      ) : (
                        <EmptyNote framed={false} className="px-4 pt-1 pb-4" icon={Network} title={t("pve.nw.empty", { node })} body={t("pve.nw.emptyBody")} />
                      )}
                    </section>
                  );
                })}
                {data.offlineNodes.length ? (
                  <p className="flex items-start gap-2 border-t border-rule px-4 py-3 text-sm text-ink-2">
                    <WifiOff size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {t("pve.nw.offline", { names: data.offlineNodes.join(", ") })}
                  </p>
                ) : null}
              </>
            ) : null}
          </RegionState>
        </div>
      </Panel>
      {open ? <NetworkDetail connection={connection} row={open} closeHref={url.href({ iface: null })} load={load.interface} onEdit={() => setAsked({ action: "edit", row: open })} onRemove={() => setAsked({ action: "remove", row: open })} /> : null}
      {asked?.action === "create" && data ? <NetworkDialog connection={connection} network={data} onClose={close} /> : null}
      {asked?.action === "edit" && data ? <NetworkDialog connection={connection} network={data} row={asked.row} onClose={close} /> : null}
      {asked?.action === "remove" ? <NetworkRemoveDialog connection={connection} row={asked.row} managementUnknown={!data?.nodes.find((state) => state.node === asked.row.node)?.management.length} onClose={close} /> : null}
    </div>
  );
}
