/**
 * The backup jobs of a server on /proxmox (spec 0093, T040), under its
 * backups: its own reads, so a failure here leaves the rest of the page, the
 * notice of the machines in no job, the list with the open job beside it
 * (`?job=`) and the dialogs to create, change, turn on and off, run now (spec 0096)
 * and delete.
 */
import { useMemo, useState } from "react";
import { CalendarClock, CalendarPlus, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackupJob, ProxmoxBackupJobsData, ProxmoxUncoveredData } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { JobForm } from "./JobForm.tsx";
import { JobDetail, JobList, type LoadJob } from "./JobList.tsx";
import { JobRemoveDialog } from "./JobRemoveDialog.tsx";
import { JobRunDialog } from "./JobRunDialog.tsx";
import { failureKey, failureKind, guestNames, jobId, jobSwitchRequest, taskLines, type Places } from "./model.ts";

/** The three reads of the section; the stories give their own. */
export interface LoadJobs {
  jobs(connection: string): Promise<ProxmoxBackupJobsData>;
  job: LoadJob;
  uncovered(connection: string): Promise<ProxmoxUncoveredData>;
}

const READS: LoadJobs = { jobs: api.proxmoxBackupJobs, job: api.proxmoxBackupJob, uncovered: api.proxmoxUncovered };

interface JobSectionProps {
  connection: string;
  /** The server as the page read it: names, nodes and storages. */
  places: Places;
  /** The page shows more than one server: the title says whose jobs these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadJobs;
}

type Asked = { action: "create"; vmids?: number[] } | { action: "edit" | "remove" | "run"; job: ProxmoxBackupJob } | { action: "switch"; job: ProxmoxBackupJob; on: boolean };

interface JobSwitchDialogProps {
  connection: string;
  job: ProxmoxBackupJob;
  on: boolean;
  onClose(changed: boolean, done: boolean): void;
}

/** Plan and result of turning a job on or off. */
function JobSwitchDialog({ connection, job, on, onClose }: JobSwitchDialogProps) {
  const { t } = useI18n();
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t(on ? "pve.jb.turnOn" : "pve.jb.turnOff"),
      request: jobSwitchRequest(connection, job.id, on),
      warning: on ? undefined : t("pve.jb.offWarnOf", { id: job.id }),
      done: t(on ? "pve.jb.turnedOn" : "pve.jb.turnedOff"),
      summary: (view) => taskLines(view, t),
    }),
    [connection, job.id, on, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed, view) => onClose(changed, view?.status === "succeeded")} />
    </div>
  );
}

export function JobSection({ connection, places, several, turn = 0, order = 7, onChanged, load = READS }: JobSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      return await load.jobs(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);
  const outside = useResource(() => load.uncovered(connection), [connection, turn]);

  const jobs = resource.data?.jobs ?? [];
  const uncovered = outside.data?.guests ?? [];
  const open = jobs.find((job) => jobId(connection, job) === url.get("job"));
  const actions = { onRun: (job: ProxmoxBackupJob) => setAsked({ action: "run", job }), onEdit: (job: ProxmoxBackupJob) => setAsked({ action: "edit", job }), onRemove: (job: ProxmoxBackupJob) => setAsked({ action: "remove", job }) };
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const switched = (job: ProxmoxBackupJob, on: boolean) => (changed: boolean, done: boolean) => {
    // The new state stays on the row while the list is read again; a failure leaves the one it had.
    if (done && resource.data) resource.set({ ...resource.data, jobs: jobs.map((entry) => (entry.id === job.id ? { ...entry, enabled: on, nextRun: null } : entry)) });
    close(changed);
  };
  const create = () => setAsked({ action: "create" });
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-jobs-${connection}`;

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? t("pve.jb.of", { name: connection }) : t("pve.jb.title")} icon={CalendarClock}>
          {jobs.length ? (
            <Button onClick={create}>
              <CalendarPlus size={16} aria-hidden="true" />
              {t("pve.jb.create")}
            </Button>
          ) : null}
        </PanelHeader>
        {resource.data && uncovered.length ? (
          <div className="px-4 pt-3">
            <Alert variant="warning" role="status" className="items-center">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="min-w-0 flex-1 basis-60 break-words">{t("pve.jb.uncovered", { names: guestNames(uncovered, t) })}</span>
                <Button onClick={() => setAsked({ action: "create", vmids: uncovered.map((guest) => guest.vmid) })}>
                  <CalendarPlus size={16} aria-hidden="true" />
                  {t("pve.jb.createWith")}
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        ) : null}
        {resource.data && outside.failed ? <p className="px-4 pt-3 text-sm text-ink-2">{t("pve.jb.uncoveredError")}</p> : null}
        <div className={resource.data ? undefined : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={resource.data !== undefined}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 2 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(`${reason}.fix`)}
            onRetry={() => {
              resource.reload();
              outside.reload();
            }}
          >
            <JobList
              connection={connection}
              jobs={jobs}
              guests={places.guests}
              activeId={open && jobId(connection, open)}
              href={(job) => url.href({ job: jobId(connection, job) })}
              switching={asked?.action === "switch" ? { id: asked.job.id, enabled: asked.on } : undefined}
              onSwitch={(job, on) => setAsked({ action: "switch", job, on })}
              onCreate={create}
              {...actions}
            />
          </RegionState>
        </div>
      </Panel>
      {open ? <JobDetail connection={connection} job={open} guests={places.guests} closeHref={url.href({ job: null })} load={load.job} {...actions} /> : null}
      {asked?.action === "create" ? <JobForm connection={connection} places={places} initial={asked.vmids ? { vmids: asked.vmids } : undefined} onClose={close} /> : null}
      {asked?.action === "edit" ? <JobForm connection={connection} places={places} job={asked.job} onClose={close} /> : null}
      {asked?.action === "remove" ? <JobRemoveDialog connection={connection} job={asked.job} load={load.job} onClose={close} /> : null}
      {asked?.action === "run" ? <JobRunDialog connection={connection} job={asked.job} guests={places.guests} onClose={close} /> : null}
      {asked?.action === "switch" ? <JobSwitchDialog connection={connection} job={asked.job} on={asked.on} onClose={switched(asked.job, asked.on)} /> : null}
    </div>
  );
}
