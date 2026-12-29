/**
 * Full-page detail for one Proxmox backup — server-wide
 * (`/proxmox/:connection/backups/:node/:volid`) or guest-scoped
 * (`/proxmox/:connection/guests/:vmid/backups/:node/:volid`) (spec 0111, Lote U3).
 */
import { useState } from "react";
import { ArchiveRestore, ArrowLeft, ArrowRight, CircleCheck, DatabaseBackup, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes, dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { BackupEditDialog } from "./BackupEditDialog.tsx";
import { BackupRemoveDialog } from "./BackupRemoveDialog.tsx";
import { BackupRestoreDialog } from "./BackupRestoreDialog.tsx";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { Meta } from "./Meta.tsx";
import { backupGuestName, backupType, failureKey, failureKind, guestHref } from "./model.ts";
import { guestTabHref, serverHref } from "./routes.ts";

export function BackupDetailPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; vmid?: string; node?: string; volid?: string }>();
  const connection = decodeSegment(params.connection);
  const vmidText = decodeSegment(params.vmid);
  const vmid = vmidText && /^\d+$/.test(vmidText) ? Number(vmidText) : undefined;
  const node = decodeSegment(params.node);
  const volid = decodeSegment(params.volid);
  const backHref = vmid !== undefined ? guestTabHref(connection, vmid, "backups") : serverHref(connection, "backups");

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"edit" | "restore" | "remove">();
  const [restored, setRestored] = useState<{ vmid: number; name: string }>();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxBackups(connection, vmid);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, vmid, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const places = server.data?.connections.find((entry) => entry.name === connection);
  const guests = places?.guests ?? [];
  const backup = list.data?.backups.find((entry) => entry.node === node && entry.volid === volid);
  const name = backup ? backupGuestName(backup, guests, t) : volid;
  const type = backup ? backupType(backup) : null;
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={backup ? t("pve.bk.one", { name }) : volid}
        icon={DatabaseBackup}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {backup ? (
              <>
                <Button disabled={type === null} aria-describedby={type === null ? "sv-pve-backup-type" : undefined} onClick={() => setAsked("restore")}>
                  <ArchiveRestore size={16} aria-hidden="true" />
                  {t("pve.bk.restore")}
                </Button>
                <Button onClick={() => setAsked("edit")}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" disabled={backup.protected} aria-describedby={backup.protected ? "sv-pve-backup-protected" : undefined} onClick={() => setAsked("remove")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.bk.remove")}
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

      {restored ? (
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
      ) : null}

      {list.loading && !backup ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(`${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : backup ? (
        <div className="flex flex-col gap-gutter">
          {type === null ? <p id="sv-pve-backup-type" className="text-sm text-ink-2">{t("pve.bk.noType")}</p> : null}
          {backup.protected ? <p id="sv-pve-backup-protected" className="text-sm text-ink-2">{t("pve.bk.protectedWhy")}</p> : null}
          <Panel aria-labelledby="sv-pve-bk-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-bk-facts" title={t("pve.dt.details")} icon={DatabaseBackup} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ["ID", <span className="wrap-anywhere">{backup.volid}</span>],
                  [t("pve.bk.guest"), <Meta items={[name, backup.vmid !== null && !name.endsWith(String(backup.vmid)) ? <span className="num text-ink-2">{backup.vmid}</span> : null]} />],
                  [t("pve.type"), type ? t(`pve.type.${type}`) : undefined],
                  [t("pve.sn.date"), dateTime(backup.createdAt ?? undefined, language)],
                  [t("pve.bk.size"), backup.size === null ? undefined : <span className="num">{bytes(backup.size, language)}</span>],
                  [t("pve.storage"), backup.storage],
                  [t("pve.node"), backup.node],
                  [t("pve.bk.format"), backup.format],
                  [t("pve.bk.protection"), t(backup.protected ? "pve.bk.protected" : "pve.bk.notProtected")],
                  [t("pve.notes"), backup.notes ? <span className="whitespace-pre-line">{backup.notes}</span> : undefined],
                ]}
              />
            </div>
          </Panel>
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={DatabaseBackup}
          title={t("pve.dt.notFound.backup")}
          body={t("pve.dt.notFoundBody", { id: volid, name: connection })}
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

      {asked === "edit" && backup ? (
        <BackupEditDialog
          connection={connection}
          backup={backup}
          name={name}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "restore" && backup ? (
        <BackupRestoreDialog
          connection={connection}
          backup={backup}
          places={places}
          onClose={(changed, created) => {
            setAsked(undefined);
            if (changed) {
              setRestored(created);
              reload();
            }
          }}
        />
      ) : null}
      {asked === "remove" && backup ? (
        <BackupRemoveDialog
          connection={connection}
          backup={backup}
          name={name}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
