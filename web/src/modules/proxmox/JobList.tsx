/**
 * The backup jobs of a server (spec 0093, T036): a grid of the full width
 * whose whole row opens the detail, with the switch that turns each job on and
 * off, and under 40rem a list of cards with the same link, switch and actions.
 * Under 90rem the machines and the storage go under the id, and the retention
 * and the next run under the schedule, because the menu of the app leaves no room for eight
 * columns.
 */
import { useMemo } from "react";
import { CalendarClock, CalendarPlus, Pencil, Play, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackupJob, ProxmoxBackupJobData, ProxmoxGuest } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, guestHref, jobId, retentionText, scheduleText, selectionText } from "./model.ts";

interface JobActions {
  onRun(job: ProxmoxBackupJob): void;
  onEdit(job: ProxmoxBackupJob): void;
  onRemove(job: ProxmoxBackupJob): void;
}

type KnownGuests = readonly Pick<ProxmoxGuest, "vmid" | "name">[];

interface JobListProps extends JobActions {
  connection: string;
  jobs: readonly ProxmoxBackupJob[];
  /** Guests of the server, which give the names to the ids of each job. */
  guests: KnownGuests;
  /** Address of the detail of a job. */
  href(job: ProxmoxBackupJob): string;
  /** Job whose detail is open, by `jobId`. */
  activeId?: string;
  /** The job being turned on or off, shown already in the state it goes to. */
  switching?: { id: string; enabled: boolean };
  onSwitch(job: ProxmoxBackupJob, on: boolean): void;
  onCreate(): void;
}

export function JobList({ connection, jobs, guests, href, activeId, switching, onSwitch, onRun, onEdit, onRemove, onCreate }: JobListProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.jb.of", { name: connection });
  const covers = (job: ProxmoxBackupJob) => selectionText(job.selection, guests, t);
  const next = (job: ProxmoxBackupJob) => (job.enabled ? dateTime(job.nextRun ?? undefined, language) || "—" : t("pve.jb.noRun"));
  const toggle = (job: ProxmoxBackupJob) => {
    const busy = switching?.id === job.id;
    const on = busy ? switching.enabled : job.enabled;
    return (
      <span className="flex items-center gap-2.5">
        <Switch size="sm" aria-label={t("pve.jb.toggle", { id: job.id })} aria-busy={busy || undefined} disabled={busy} checked={on} onCheckedChange={(value) => onSwitch(job, value)} />
        <StatusBadge tone={on ? "ok" : "off"}>{t(on ? "pve.jb.on" : "pve.jb.off")}</StatusBadge>
      </span>
    );
  };
  const actions = (job: ProxmoxBackupJob) => (
    <span className="flex justify-end">
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.jr.action")} aria-label={t("pve.jr.runId", { id: job.id })} onClick={() => onRun(job)}>
        <Play size={16} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.edit")} aria-label={t("pve.jb.editId", { id: job.id })} onClick={() => onEdit(job)}>
        <Pencil size={16} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.bk.remove")} aria-label={t("pve.jb.removeId", { id: job.id })} onClick={() => onRemove(job)}>
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </span>
  );

  // With the detail open the list is narrow and the panel already tells the rest.
  const compact = activeId !== undefined;
  const columns = useMemo<GridColumn<ProxmoxBackupJob>[]>(() => {
    const id: GridColumn<ProxmoxBackupJob> = { id: "id", header: "ID", accessorKey: "id", cell: (cell) => <span className="inline-block min-w-31 wrap-anywhere">{cell.row.original.id}</span> };
    const schedule: GridColumn<ProxmoxBackupJob> = { id: "schedule", header: t("pve.jb.schedule"), accessorFn: (job) => scheduleText(job.schedule, t) };
    const run: GridColumn<ProxmoxBackupJob> = { id: "nextRun", header: t("pve.jb.nextRun"), accessorFn: (job) => (job.enabled ? (job.nextRun ?? "") : ""), cell: (cell) => <span className={cell.row.original.enabled ? undefined : "text-ink-2"}>{next(cell.row.original)}</span> };
    const state: GridColumn<ProxmoxBackupJob> = { id: "enabled", header: t("pve.jb.enabled"), accessorKey: "enabled", nowrap: true, cell: (cell) => toggle(cell.row.original) };
    if (compact) return [{ ...id, grow: true }, schedule, state];
    if (!roomy) {
      return [
        {
          ...id,
          grow: true,
          cell: (cell) => (
            <span className="flex min-w-44 flex-col items-start gap-1 py-1">
              <span className="wrap-anywhere">{cell.row.original.id}</span>
              <Meta className="font-normal text-ink-2" items={[covers(cell.row.original), cell.row.original.storage]} />
            </span>
          ),
        },
        {
          ...schedule,
          cell: (cell) => (
            <span className="flex min-w-44 flex-col gap-1 py-1">
              <span>{scheduleText(cell.row.original.schedule, t)}</span>
              <span className="text-ink-2">{t("pve.jb.keepLine", { rules: retentionText(cell.row.original.retention, t) })}</span>
              <span className="text-ink-2">{t("pve.jb.nextLine", { date: next(cell.row.original) })}</span>
            </span>
          ),
        },
        state,
      ];
    }
    return [
      id,
      { ...schedule, cell: (cell) => <span className="inline-block min-w-22">{scheduleText(cell.row.original.schedule, t)}</span> },
      { id: "guests", header: t("pve.jb.machines"), accessorFn: covers, grow: true },
      { id: "storage", header: t("pve.storage"), accessorFn: (job) => job.storage ?? "—", enableSorting: false },
      { id: "retention", header: t("pve.jb.retention"), enableSorting: false, accessorFn: (job) => retentionText(job.retention, t), cell: (cell) => <span className="inline-block min-w-24">{retentionText(cell.row.original.retention, t)}</span> },
      run,
      state,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, language, compact, roomy, guests, switching, onSwitch]);

  if (!jobs.length) {
    return (
      <EmptyNote
        framed={false}
        className="p-4"
        icon={CalendarClock}
        title={t("pve.jb.none")}
        body={t("pve.jb.noneBody")}
        action={
          <Button variant="primary" onClick={onCreate}>
            <CalendarPlus size={16} aria-hidden="true" />
            {t("pve.jb.create")}
          </Button>
        }
      />
    );
  }
  if (!phone) {
    return <DataGrid flush label={label} columns={columns} rows={jobs} rowId={(job) => jobId(connection, job)} activeId={activeId} href={href} link="id" actionsLabel={t("mod.actions")} actions={actions} />;
  }
  return (
    <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
      {jobs.map((job) => (
        <li key={job.id} data-job-card={job.id} className="relative flex items-start gap-2 border-b border-rule py-3 pr-2 pl-4 last:border-b-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* The link covers the whole card; the switch and the buttons sit above it. */}
            <Link href={href(job)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {job.id}
            </Link>
            <span className="text-sm">{scheduleText(job.schedule, t)}</span>
            <Meta className="text-sm text-ink-2" items={[covers(job), job.storage]} />
            <span className="text-sm text-ink-2">{t("pve.jb.keepLine", { rules: retentionText(job.retention, t) })}</span>
            <span className="text-sm text-ink-2">{t("pve.jb.nextLine", { date: next(job) })}</span>
            <span className="relative z-10 mt-1 self-start">{toggle(job)}</span>
          </div>
          <div className="relative z-10 shrink-0">{actions(job)}</div>
        </li>
      ))}
    </ul>
  );
}

export type LoadJob = (connection: string, id: string) => Promise<ProxmoxBackupJobData>;

interface JobDetailProps extends JobActions {
  connection: string;
  job: ProxmoxBackupJob;
  guests: KnownGuests;
  closeHref: string;
  load?: LoadJob;
}

/** Everything about one job, beside the list, with the machines it covers today, which are read apart. */
export function JobDetail({ connection, job, guests, closeHref, onRun, onEdit, onRemove, load = api.proxmoxBackupJob }: JobDetailProps) {
  const { t, language } = useI18n();
  // The page reads the jobs again after an action: the machines of this one follow.
  const detail = useResource(() => load(connection, job.id), [connection, job]);
  const covered = detail.data?.job.id === job.id ? detail.data.job.guests : undefined;
  const named = (group: string, values: readonly string[], value: string | null) => (value && values.includes(value) ? t(`${group}.${value}`) : value);
  return (
    <DetailPanel
      title={t("pve.jb.detail")}
      icon={CalendarClock}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button onClick={() => onRun(job)}>
            <Play size={16} aria-hidden="true" />
            {t("pve.jr.action")}
          </Button>
          <Button onClick={() => onEdit(job)}>
            <Pencil size={16} aria-hidden="true" />
            {t("pve.edit")}
          </Button>
          <Button variant="danger" onClick={() => onRemove(job)}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.bk.remove")}
          </Button>
        </>
      }
    >
      <Facts
        rows={[
          ["ID", <span className="wrap-anywhere">{job.id}</span>],
          [t("pve.jb.state"), <StatusBadge tone={job.enabled ? "ok" : "off"}>{t(job.enabled ? "pve.jb.on" : "pve.jb.off")}</StatusBadge>],
          [t("pve.jb.schedule"), scheduleText(job.schedule, t)],
          [t("pve.jb.nextRun"), job.enabled ? dateTime(job.nextRun ?? undefined, language) : t("pve.jb.noRun")],
          [t("pve.storage"), job.storage],
          [t("pve.jb.machines"), selectionText(job.selection, guests, t)],
          [t("pve.node"), job.node ?? t("pve.jb.anyNode")],
          [t("pve.bk.mode"), named("pve.bk.mode", BACKUP_MODES, job.mode)],
          [t("pve.bk.compress"), named("pve.bk.compress", BACKUP_COMPRESSIONS, job.compress)],
          [t("pve.jb.retention"), retentionText(job.retention, t)],
          [t("pve.jb.notes"), job.notesTemplate ? <span className="whitespace-pre-line">{job.notesTemplate}</span> : undefined],
          [t("pve.jb.comment"), job.comment ? <span className="whitespace-pre-line">{job.comment}</span> : undefined],
        ]}
      />
      <section className="flex flex-col gap-2 border-t border-rule pt-4">
        <h3 className="text-sm font-medium">{t("pve.jb.covered")}</h3>
        {covered ? (
          covered.length ? (
            <ul aria-label={t("pve.jb.covered")} className="flex max-h-64 flex-col overflow-y-auto text-sm">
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
      </section>
    </DetailPanel>
  );
}
