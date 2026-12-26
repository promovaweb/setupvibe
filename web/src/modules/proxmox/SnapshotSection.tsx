/**
 * The Snapshots section of the detail of a guest (spec 0091, T038): its own
 * read, so a failure here leaves the rest of the guest on the page, the list
 * with the open snapshot beside it (`?snapshot=`) and the dialogs to create,
 * go back and delete.
 */
import { useState } from "react";
import { Camera } from "lucide-react";
import { useUrlState } from "../../lib/url.ts";
import { enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest, ProxmoxSnapshotsData } from "../../lib/types.ts";
import { failureKey, failureKind } from "./model.ts";
import { GuestRemoveDialog } from "./GuestRemoveDialog.tsx";
import { SnapshotActionDialog } from "./SnapshotActionDialog.tsx";
import { SnapshotForm } from "./SnapshotForm.tsx";
import { SnapshotDetail, SnapshotList } from "./SnapshotList.tsx";

interface SnapshotSectionProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "status" | "template">;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** An action ran: the page reads the guest and this section again. */
  onChanged(): void;
  load?(connection: string, vmid: string): Promise<ProxmoxSnapshotsData>;
}

type Asked = { action: "create" } | { action: "rollback" | "remove"; snapshot: string };

export function SnapshotSection({ connection, guest, turn = 0, onChanged, load = api.proxmoxSnapshots }: SnapshotSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      return await load(connection, String(guest.vmid));
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, guest.vmid, turn]);

  const snapshots = resource.data?.snapshots ?? [];
  const open = snapshots.find((snapshot) => snapshot.name === url.get("snapshot"));
  const create = guest.template || guest.status === "unknown" ? undefined : () => setAsked({ action: "create" });
  const actions = {
    onRollback: ({ name }: { name: string }) => setAsked({ action: "rollback", snapshot: name }),
    onRemove: ({ name }: { name: string }) => setAsked({ action: "remove", snapshot: name }),
  };
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));

  return (
    <div style={enter(3)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby="sv-pve-snapshots" className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id="sv-pve-snapshots" title={t("pve.sn.title")} icon={Camera}>
          {create && snapshots.length ? (
            <Button onClick={create}>
              <Camera size={16} aria-hidden="true" />
              {t("pve.sn.create")}
            </Button>
          ) : null}
        </PanelHeader>
        <div className={resource.data ? undefined : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={resource.data !== undefined}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(`${reason}.fix`)}
            onRetry={resource.reload}
          >
            <SnapshotList guest={guest.name} snapshots={snapshots} activeId={open?.name} href={({ name }) => url.href({ snapshot: name })} onCreate={create} template={guest.template} {...actions} />
          </RegionState>
        </div>
      </Panel>
      {open ? <SnapshotDetail snapshot={open} closeHref={url.href({ snapshot: null })} {...actions} /> : null}
      {asked?.action === "create" ? <SnapshotForm connection={connection} guest={guest} existing={snapshots.map((snapshot) => snapshot.name)} onClose={close} /> : null}
      {asked?.action === "rollback" ? <SnapshotActionDialog connection={connection} vmid={guest.vmid} name={guest.name} snapshot={asked.snapshot} onClose={close} /> : null}
      {asked?.action === "remove" ? <GuestRemoveDialog connection={connection} guest={guest} snapshot={asked.snapshot} onClose={close} /> : null}
    </div>
  );
}
