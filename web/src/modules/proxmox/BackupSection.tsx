/**
 * The Backups section (spec 0092, T038), of a whole server on /proxmox and of
 * one guest on its page: its own read, so a failure here leaves the rest of
 * the page, the list with the open backup beside it (`?backup=`) and the
 * dialogs to make, edit (spec 0093), restore and delete.
 */
import { useState } from "react";
import { ArrowRight, CircleCheck, DatabaseBackup } from "lucide-react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackup, ProxmoxBackupsData, ProxmoxGuest } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { BackupEditDialog } from "./BackupEditDialog.tsx";
import { BackupForm } from "./BackupForm.tsx";
import { BackupDetail, BackupList } from "./BackupList.tsx";
import { BackupRemoveDialog } from "./BackupRemoveDialog.tsx";
import { BackupRestoreDialog } from "./BackupRestoreDialog.tsx";
import { backupGuestName, backupId, failureKey, failureKind, guestHref, type Places } from "./model.ts";

export type LoadBackups = (connection: string, vmid?: number) => Promise<ProxmoxBackupsData>;

interface BackupSectionProps {
  connection: string;
  /** Only the backups of this guest; without it, all of the server. */
  guest?: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node" | "status">;
  /** The server as the page read it: names, nodes and storages. */
  places?: Places;
  /** The page shows more than one server: the title says whose backups these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadBackups;
}

type Asked = { action: "create" } | { action: "edit" | "restore" | "remove"; backup: ProxmoxBackup };

export function BackupSection({ connection, guest, places, several, turn = 0, order = 4, onChanged, load = api.proxmoxBackups }: BackupSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const [restored, setRestored] = useState<{ vmid: number; name: string }>();
  const resource = useResource(async () => {
    try {
      return await load(connection, guest?.vmid);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, guest?.vmid, turn]);

  const backups = resource.data?.backups ?? [];
  const known = places?.guests ?? (guest ? [guest] : []);
  // A guest whose node does not answer cannot be copied now.
  const ready = (guest ? [guest] : known).filter((entry) => entry.status !== "unknown");
  const open = backups.find((backup) => backupId(connection, backup) === url.get("backup"));
  const create = ready.length ? () => setAsked({ action: "create" }) : undefined;
  const actions = {
    onRestore: (backup: ProxmoxBackup) => setAsked({ action: "restore", backup }),
    onRemove: (backup: ProxmoxBackup) => setAsked({ action: "remove", backup }),
  };
  const close = (changed: boolean, created?: { vmid: number; name: string }) => {
    setAsked(undefined);
    if (!changed) return;
    setRestored(created);
    onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-backups-${connection}`;

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? t("pve.bk.of", { name: connection }) : t("pve.bk.title")} icon={DatabaseBackup}>
          {create && backups.length ? (
            <Button onClick={create}>
              <DatabaseBackup size={16} aria-hidden="true" />
              {t("pve.bk.create")}
            </Button>
          ) : null}
        </PanelHeader>
        {restored ? (
          <div className="px-4 pt-3">
            <Alert role="status" className="items-center">
              <CircleCheck aria-hidden="true" className="text-ok" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="min-w-0 break-words">{t("pve.bk.restoredAs", { name: restored.name, id: restored.vmid })}</span>
                <Button asChild>
                  <Link href={guestHref(connection, restored.vmid)}>
                    {t("pve.cl.open", { name: restored.name })}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        ) : null}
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
            <BackupList connection={connection} name={guest?.name ?? connection} backups={backups} guests={known} activeId={open && backupId(connection, open)} href={(backup) => url.href({ backup: backupId(connection, backup) })} onCreate={create} {...actions} />
          </RegionState>
        </div>
      </Panel>
      {open ? <BackupDetail backup={open} guests={known} closeHref={url.href({ backup: null })} onEdit={(backup) => setAsked({ action: "edit", backup })} {...actions} /> : null}
      {asked?.action === "create" ? <BackupForm connection={connection} guests={ready} fixed={guest !== undefined} places={places} onClose={close} /> : null}
      {asked?.action === "edit" ? <BackupEditDialog connection={connection} backup={asked.backup} name={backupGuestName(asked.backup, known, t)} onClose={close} /> : null}
      {asked?.action === "restore" ? <BackupRestoreDialog connection={connection} backup={asked.backup} places={places} onClose={close} /> : null}
      {asked?.action === "remove" ? <BackupRemoveDialog connection={connection} backup={asked.backup} name={backupGuestName(asked.backup, known, t)} onClose={close} /> : null}
    </div>
  );
}
