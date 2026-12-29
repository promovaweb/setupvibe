/**
 * Full-page detail for one Proxmox guest snapshot
 * (`/proxmox/:connection/guests/:vmid/snapshots/:snapshot`, spec 0111, Lote U3).
 */
import { useState } from "react";
import { ArrowLeft, Camera, History, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { GuestRemoveDialog } from "./GuestRemoveDialog.tsx";
import { failureKey, failureKind } from "./model.ts";
import { guestTabHref } from "./routes.ts";
import { SnapshotActionDialog } from "./SnapshotActionDialog.tsx";

export function SnapshotDetailPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; vmid?: string; snapshot?: string }>();
  const connection = decodeSegment(params.connection);
  const vmid = decodeSegment(params.vmid);
  const name = decodeSegment(params.snapshot);
  const backHref = guestTabHref(connection, vmid, "snapshots");

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"rollback" | "remove">();

  const guestRes = useResource(() => api.proxmoxGuest(connection, vmid).catch(() => undefined), [connection, vmid, turn]);
  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxSnapshots(connection, vmid);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, vmid, turn]);

  const guest = guestRes.data?.guest;
  const snapshot = list.data?.snapshots.find((entry) => entry.name === name);
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={snapshot?.name ?? name}
        icon={Camera}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {snapshot && guest ? (
              <>
                <Button onClick={() => setAsked("rollback")}>
                  <History size={16} aria-hidden="true" />
                  {t("pve.sn.rollback")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("remove")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.sn.remove")}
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

      {list.loading && !snapshot ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(`${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : snapshot ? (
        <Panel aria-labelledby="sv-pve-snap-facts" style={enter(1)} className="enter-rise h-auto">
          <PanelHeader id="sv-pve-snap-facts" title={t("pve.dt.details")} icon={Camera} />
          <div className="p-4">
            <Facts
              columns
              rows={[
                [t("pve.f.description"), snapshot.description ? <span className="whitespace-pre-line">{snapshot.description}</span> : undefined],
                [t("pve.sn.date"), dateTime(snapshot.createdAt ?? undefined, language)],
                [t("pve.sn.memory"), t(snapshot.vmstate ? "pve.sn.kept" : "pve.sn.notKept")],
                [t("pve.sn.parent"), snapshot.parent],
              ]}
            />
          </div>
        </Panel>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={Camera}
          title={t("pve.dt.notFound.snapshot")}
          body={t("pve.dt.notFoundBody", { id: name, name: guest?.name ?? vmid })}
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

      {asked === "rollback" && snapshot && guest ? (
        <SnapshotActionDialog
          connection={connection}
          vmid={guest.vmid}
          name={guest.name}
          snapshot={snapshot.name}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "remove" && snapshot && guest ? (
        <GuestRemoveDialog
          connection={connection}
          guest={guest}
          snapshot={snapshot.name}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
