/**
 * The playbooks of a project (spec 0110, T036): each with where it runs and
 * how it ended the last time in this environment. The whole row opens its
 * page; on a phone each one is a card.
 */
import { useMemo, useState } from "react";
import { EllipsisVertical, FileX, FlaskConical, Play, RefreshCw, SquareTerminal } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu } from "../../components/ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsiblePlaybook, AnsibleRunSummary } from "../../lib/types.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { AdhocDialog } from "./AdhocDialog.tsx";
import { CALLS, type AnsibleCalls, type Target } from "./ansible.ts";
import { CARD_LINK, GRID_MENU, ReadFailure, usePhone, useRead } from "./parts.tsx";
import { playbookHref } from "./routes.ts";
import { RunBadge } from "./RunBadges.tsx";
import { RunDialog, type RunMode } from "./RunDialog.tsx";

/** Where a playbook runs: the target of each play, once. */
export const playbookTargets = (playbook: AnsiblePlaybook) => [...new Set(playbook.plays.map((play) => play.hosts).filter((hosts): hosts is string => Boolean(hosts)))];

/** The last run of a playbook in this environment, or that there was none. */
export function LastRun({ run }: { run: AnsibleRunSummary | undefined }) {
  const { t, language } = useI18n();
  if (!run) return <span className="text-sm text-ink-2">{t("ans.p.never")}</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <RunBadge run={run} />
      <span className="num text-sm text-ink-2">{dateTime(run.startedAt, language)}</span>
    </span>
  );
}

export function PlaybooksTab({ target, calls = CALLS }: { target: Target; calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const phone = usePhone();
  const { project, environment } = target;
  const [asked, setAsked] = useState<{ mode: RunMode; file: string } | "adhoc">();
  const list = useRead(() => calls.read(project, "playbooks"), [project]);
  // The history only fills a column: without it the playbooks are still here.
  const history = useRead(() => calls.read(project, "runs", { limit: "200" }), [project, environment]);
  const runs = history.data?.runs;
  const last = useMemo(() => {
    const newest = new Map<string, AnsibleRunSummary>();
    for (const run of runs ?? []) if (run.kind !== "adhoc" && run.environment === environment && !newest.has(run.target)) newest.set(run.target, run);
    return newest;
  }, [runs, environment]);
  const playbooks = list.data?.playbooks;
  const label = t("ans.p.list", { name: project });
  const reload = () => {
    list.reload();
    history.reload();
  };

  const where = (playbook: AnsiblePlaybook) =>
    playbook.error ? (
      <div className="flex min-w-0 flex-col items-start gap-1">
        <StatusBadge tone="error">{t("ans.p.unreadable")}</StatusBadge>
        <span className="font-mono text-xs wrap-anywhere text-ink-2">{playbook.error}</span>
      </div>
    ) : (
      <Meta className="font-mono text-code" items={[...playbookTargets(playbook), ...playbook.plays.flatMap((play) => (play.importPlaybook ? [t("ans.p.imports", { file: play.importPlaybook })] : []))]} />
    );
  const menu = (playbook: AnsiblePlaybook) => (
    <DropdownMenu
      label={t("mod.actionsOf", { name: playbook.file })}
      trigger={<EllipsisVertical size={16} aria-hidden="true" />}
      items={[
        { label: t("ans.p.simulate"), icon: FlaskConical, onSelect: () => setAsked({ mode: "simulate", file: playbook.file }) },
        { label: t("ans.p.run"), icon: Play, onSelect: () => setAsked({ mode: "run", file: playbook.file }) },
      ]}
    />
  );
  const columns = useMemo<GridColumn<AnsiblePlaybook>[]>(
    () => [
      { id: "file", header: "ID", accessorKey: "file", cell: (cell) => <span className="inline-block min-w-32 font-mono text-code wrap-anywhere">{cell.row.original.file}</span> },
      { id: "target", header: t("ans.p.target"), accessorFn: (playbook) => playbookTargets(playbook).join(" "), grow: true, cell: (cell) => where(cell.row.original) },
      { id: "last", nowrap: true, header: t("ans.p.last"), accessorFn: (playbook) => last.get(playbook.file)?.startedAt ?? "", cell: (cell) => (runs ? <LastRun run={last.get(cell.row.original.file)} /> : null) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, last, runs],
  );

  if (list.failed && !playbooks) return <ReadFailure refusal={list.refusal} message={t("ans.p.error")} onRetry={reload} />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button onClick={() => setAsked("adhoc")}>
          <SquareTerminal size={16} aria-hidden="true" />
          {t("ans.p.adhoc")}
        </Button>
      </div>
      <RegionState
        loading={list.loading}
        failed={list.failed}
        ready={playbooks !== undefined}
        empty={playbooks?.length === 0}
        skeleton={<GridSkeleton columns={3} rows={3} />}
        error={t("ans.p.error")}
        onRetry={reload}
        whenEmpty={
          <EmptyNote
            icon={FileX}
            title={t("ans.p.none")}
            body={t("ans.p.noneBody")}
            className="max-w-none"
            action={
              <Button onClick={reload}>
                <RefreshCw size={16} aria-hidden="true" />
                {t("ans.reload")}
              </Button>
            }
          />
        }
      >
        {phone ? (
          <ul aria-label={label} className="flex flex-col rounded-lg border border-rule bg-raised">
            {(playbooks ?? []).map((playbook) => (
              <li key={playbook.file} className="relative flex items-start justify-between gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <Link href={playbookHref(target, playbook.file)} className={`${CARD_LINK} font-mono text-code`}>
                    {playbook.file}
                  </Link>
                  {where(playbook)}
                  {runs ? <LastRun run={last.get(playbook.file)} /> : null}
                </div>
                {playbook.error ? null : <div className="relative z-10 shrink-0">{menu(playbook)}</div>}
              </li>
            ))}
          </ul>
        ) : (
          <DataGrid<AnsiblePlaybook> className={GRID_MENU} label={label} columns={columns} rows={playbooks ?? []} rowId={(playbook) => playbook.file} href={(playbook) => playbookHref(target, playbook.file)} link="file" actions={(playbook) => (playbook.error ? null : menu(playbook))} actionsLabel={t("mod.actions")} />
        )}
      </RegionState>
      {asked === "adhoc" ? <AdhocDialog target={target} calls={calls} onClose={() => setAsked(undefined)} /> : null}
      {asked && asked !== "adhoc" ? <RunDialog mode={asked.mode} target={target} file={asked.file} calls={calls} onClose={() => setAsked(undefined)} /> : null}
    </>
  );
}
