/**
 * The storages of a server on /proxmox (spec 0100, T029): the defined ones by
 * their own read, so a failure here leaves the rest of the page, with the open
 * one beside them (`?storage=`) and the dialogs that create, change and
 * remove. The use on each node, which comes with the page, stays under them
 * as `children`, followed by the use over time and the forecast (spec 0107).
 */
import { useState, type ReactNode } from "react";
import { CircleAlert, Plus, WifiOff } from "lucide-react";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxStorageDefinition, ProxmoxStoragesData } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import type { ReadMetrics } from "./metrics.ts";
import { failureKey, failureKind } from "./model.ts";
import { storageId } from "./storage.ts";
import { StorageDialog } from "./StorageDialog.tsx";
import { StorageHistory } from "./StorageHistory.tsx";
import { StorageDetail, StorageList, type LoadStorage } from "./StorageList.tsx";
import { StorageRemoveDialog } from "./StorageRemoveDialog.tsx";

/** The reads of the section; the stories give their own. */
export interface LoadStorages {
  storages(connection: string): Promise<ProxmoxStoragesData>;
  storage: LoadStorage;
  metrics?: ReadMetrics;
}

const READS: LoadStorages = { storages: api.proxmoxStorages, storage: api.proxmoxStorage };

interface StorageSectionProps {
  connection: string;
  /** Nodes of the server, which a storage may be limited to. */
  nodes: readonly string[];
  /** The page shows more than one server: the title says whose storages these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadStorages;
  /** The use on each node. */
  children?: ReactNode;
}

type Asked = { action: "create" } | { action: "edit" | "remove"; row: ProxmoxStorageDefinition };

export function StorageSection({ connection, nodes, several, turn = 0, order = 5, onChanged, load = READS, children }: StorageSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      return await load.storages(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const data = resource.data;
  const open = data?.storages.find((row) => storageId(connection, row) === url.get("storage"));
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-storage-${connection}`;
  const create = (
    <Button onClick={() => setAsked({ action: "create" })}>
      <Plus size={16} aria-hidden="true" />
      {t("pve.sg.new")}
    </Button>
  );

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? t("pve.sg.of", { name: connection }) : t("pve.sg.title")} icon={conceptIcon("storage")}>
          {data ? create : null}
        </PanelHeader>
        <div className={data ? "pt-3" : "p-4"}>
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
            errorHint={t(reason === "pve.err.forbidden" ? "pve.sg.forbidden.fix" : `${reason}.fix`)}
            onRetry={resource.reload}
          >
            {data ? (
              <>
                {data.storages.length ? (
                  <StorageList connection={connection} rows={data.storages} href={(row) => url.href({ storage: storageId(connection, row) })} activeId={open && storageId(connection, open)} compact={open !== undefined} />
                ) : (
                  <EmptyNote framed={false} className="p-4" icon={conceptIcon("storage")} title={t("pve.sg.empty")} body={t("pve.sg.emptyBody")} />
                )}
                {data.offlineNodes.length ? (
                  <p className="flex items-start gap-2 border-t border-rule px-4 py-3 text-sm text-ink-2">
                    <WifiOff size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {t("pve.sg.offline", { names: data.offlineNodes.join(", ") })}
                  </p>
                ) : null}
                {data.nodesNotRead.length ? (
                  <p className="flex items-start gap-2 border-t border-rule px-4 py-3 text-sm text-warn">
                    <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {t("pve.sg.notRead", { names: data.nodesNotRead.join(", ") })}
                  </p>
                ) : null}
              </>
            ) : null}
          </RegionState>
        </div>
        {children ? (
          <div className="flex flex-col gap-4 border-t border-rule p-4">
            <h3 className="text-sm font-medium">{t("pve.sg.perNode")}</h3>
            {children}
          </div>
        ) : null}
        {data ? <StorageHistory connection={connection} turn={turn} load={load.metrics} /> : null}
      </Panel>
      {open ? <StorageDetail connection={connection} row={open} closeHref={url.href({ storage: null })} load={load.storage} onEdit={() => setAsked({ action: "edit", row: open })} onRemove={() => setAsked({ action: "remove", row: open })} /> : null}
      {asked?.action === "create" && data ? <StorageDialog connection={connection} nodes={nodes} taken={data.storages.map((row) => row.name)} onClose={close} /> : null}
      {asked?.action === "edit" ? <StorageDialog connection={connection} nodes={nodes} taken={[]} row={asked.row} onClose={close} /> : null}
      {asked?.action === "remove" ? <StorageRemoveDialog connection={connection} row={asked.row} onClose={close} /> : null}
    </div>
  );
}
