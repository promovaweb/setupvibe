/**
 * Full-page detail for one Proxmox backup job
 * (`/proxmox/:connection/jobs/:job`, spec 0111, Lote U3).
 */
import { useState } from "react";
import { ArrowLeft, CalendarClock, Pencil, Play, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { JobForm } from "./JobForm.tsx";
import { JobRemoveDialog } from "./JobRemoveDialog.tsx";
import { JobRunDialog } from "./JobRunDialog.tsx";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, failureKey, failureKind, guestHref, retentionText, scheduleText, selectionText } from "./model.ts";
import { serverHref } from "./routes.ts";

export function JobDetailPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; job?: string }>();
  const connection = decodeSegment(params.connection);
  const targetId = decodeSegment(params.job);
  const backHref = serverHref(connection, "jobs");

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"run" | "edit" | "remove">();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxBackupJobs(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const places = server.data?.connections.find((entry) => entry.name === connection) ?? { nodes: [], guests: [], storage: [] };
  const job = list.data?.jobs.find((entry) => entry.id === targetId);
  const detail = useResource(() => (job ? api.proxmoxBackupJob(connection, job.id) : Promise.resolve(undefined)), [connection, job?.id, turn]);
  const covered = detail.data?.job.id === targetId ? detail.data.job.guests : undefined;
  const reason = failureKey(failureKind(failure));
  const named = (group: string, values: readonly string[], value: string | null) => (value && values.includes(value) ? t(`${group}.${value}`) : value);

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={job?.id ?? targetId}
        icon={CalendarClock}
        meta={job ? <StatusBadge tone={job.enabled ? "ok" : "off"}>{t(job.enabled ? "pve.jb.on" : "pve.jb.off")}</StatusBadge> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {job ? (
              <>
                <Button onClick={() => setAsked("run")}>
                  <Play size={16} aria-hidden="true" />
                  {t("pve.jr.action")}
                </Button>
                <Button onClick={() => setAsked("edit")}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("remove")}>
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

      {list.loading && !job ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(`${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : job ? (
        <div className="flex flex-col gap-gutter">
          <Panel aria-labelledby="sv-pve-job-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-job-facts" title={t("pve.jb.detail")} icon={CalendarClock} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ["ID", <span className="wrap-anywhere">{job.id}</span>],
                  [t("pve.jb.state"), <StatusBadge tone={job.enabled ? "ok" : "off"}>{t(job.enabled ? "pve.jb.on" : "pve.jb.off")}</StatusBadge>],
                  [t("pve.jb.schedule"), scheduleText(job.schedule, t)],
                  [t("pve.jb.nextRun"), job.enabled ? dateTime(job.nextRun ?? undefined, language) : t("pve.jb.noRun")],
                  [t("pve.storage"), job.storage],
                  [t("pve.jb.machines"), selectionText(job.selection, places.guests, t)],
                  [t("pve.node"), job.node ?? t("pve.jb.anyNode")],
                  [t("pve.bk.mode"), named("pve.bk.mode", BACKUP_MODES, job.mode)],
                  [t("pve.bk.compress"), named("pve.bk.compress", BACKUP_COMPRESSIONS, job.compress)],
                  [t("pve.jb.retention"), retentionText(job.retention, t)],
                  [t("pve.jb.notes"), job.notesTemplate ? <span className="whitespace-pre-line">{job.notesTemplate}</span> : undefined],
                  [t("pve.jb.comment"), job.comment ? <span className="whitespace-pre-line">{job.comment}</span> : undefined],
                ]}
              />
            </div>
          </Panel>
          <Panel aria-labelledby="sv-pve-job-covered" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-job-covered" title={t("pve.jb.covered")} icon={conceptIcon("vm")} />
            <div className="p-4">
              {covered ? (
                covered.length ? (
                  <ul aria-label={t("pve.jb.covered")} className="flex flex-col text-sm">
                    {covered.map((guest) => (
                      <li key={guest.vmid} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-rule py-1.5 last:border-b-0">
                        {guest.type ? (
                          <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                            {guest.name ?? String(guest.vmid)}
                          </Link>
                        ) : (
                          <span className="text-ink-2">{t("pve.jb.missing")}</span>
                        )}
                        <span className="num text-ink-2">{guest.vmid}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-2">{t("pve.jb.coversNone")}</p>
                )
              ) : detail.failed ? (
                <ErrorNote message={t("pve.jb.coveredError")} retryLabel={t("app.retry")} onRetry={detail.reload} />
              ) : (
                <div aria-busy="true" className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-2/3" />
                </div>
              )}
            </div>
          </Panel>
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={CalendarClock}
          title={t("pve.dt.notFound.job")}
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

      {asked === "edit" && job ? (
        <JobForm
          connection={connection}
          places={places}
          job={job}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "run" && job ? (
        <JobRunDialog
          connection={connection}
          job={job}
          guests={places.guests}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "remove" && job ? (
        <JobRemoveDialog
          connection={connection}
          job={job}
          load={api.proxmoxBackupJob}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
