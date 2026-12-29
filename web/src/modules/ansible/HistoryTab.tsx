/**
 * What ran in an environment (spec 0110, T036), newest first: playbooks,
 * simulations and single commands, whoever started them. The filter lives in
 * the state of the screen, so the way back from a run finds it. While one
 * goes on the list is read again.
 */
import { useEffect, useMemo } from "react";
import { FilterX, History } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleRunStatus, AnsibleRunSummary } from "../../lib/types.ts";
import { detailState, useScreenState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls, type Target } from "./ansible.ts";
import { CARD_LINK, ReadFailure, usePhone, useRead } from "./parts.tsx";
import { runHref, tabHref } from "./routes.ts";
import { RunBadge } from "./RunBadges.tsx";
import { actorName, lasted, shortId } from "./runs.ts";

const STATUSES: readonly AnsibleRunStatus[] = ["running", "succeeded", "failed", "cancelled", "timed_out", "interrupted"];
const AGAIN_MS = 3000;
/** Seven columns need more than the page has beside the menu: under this the runs are cards. */
const NARROW = "(max-width: 80rem)";

export function HistoryTab({ target, calls = CALLS }: { target: Target; calls?: AnsibleCalls }) {
  const { t, language } = useI18n();
  const cards = usePhone(NARROW);
  const screen = useScreenState();
  const { project, environment } = target;
  const list = useRead(() => calls.read(project, "runs", { limit: "200" }), [project]);
  const status = STATUSES.find((entry) => entry === screen.get("status"));
  const all = useMemo(() => list.data?.runs.filter((run) => run.environment === environment), [list.data, environment]);
  const rows = useMemo(() => (all ?? []).filter((run) => !status || run.status === status), [all, status]);
  const going = all?.some((run) => run.status === "running") ?? false;
  const { reload } = list;
  useEffect(() => {
    if (!going) return;
    const timer = setInterval(reload, AGAIN_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [going]);

  const label = t("ans.hi.list", { env: environment });
  const href = (run: AnsibleRunSummary) => runHref(target, run.id);
  const columns = useMemo<GridColumn<AnsibleRunSummary>[]>(
    () => [
      { id: "id", header: "ID", accessorKey: "id", nowrap: true, cell: (cell) => <span title={cell.row.original.id} className="font-mono text-code">{shortId(cell.row.original.id)}</span> },
      { id: "kind", header: t("ans.hi.kind"), accessorFn: (run) => t(`ans.kind.${run.kind}`), nowrap: true },
      { id: "target", header: t("ans.p.target"), accessorKey: "target", grow: true, cell: (cell) => <span className="font-mono text-code wrap-anywhere">{cell.row.original.target}</span> },
      { id: "status", header: t("ans.hi.status"), accessorKey: "status", nowrap: true, cell: (cell) => <RunBadge run={cell.row.original} /> },
      { id: "actor", header: t("ans.hi.actor"), accessorFn: (run) => actorName(run.actor, t), nowrap: true },
      { id: "started", header: t("ans.hi.started"), accessorKey: "startedAt", nowrap: true, cell: (cell) => <span className="num">{dateTime(cell.row.original.startedAt, language)}</span> },
      { id: "duration", header: t("ans.hi.duration"), accessorFn: (run) => (run.finishedAt ? Date.parse(run.finishedAt) : Date.now()) - Date.parse(run.startedAt), nowrap: true, numeric: true, cell: (cell) => lasted(cell.row.original) },
    ],
    [t, language],
  );

  if (list.failed && !all) return <ReadFailure refusal={list.refusal} message={t("ans.hi.error")} onRetry={reload} />;
  return (
    <RegionState
      loading={list.loading}
      failed={list.failed}
      ready={all !== undefined}
      empty={all?.length === 0}
      skeleton={<GridSkeleton columns={7} rows={5} />}
      error={t("ans.hi.error")}
      onRetry={reload}
      whenEmpty={
        <EmptyNote
          icon={History}
          title={t("ans.hi.none")}
          body={t("ans.hi.noneBody")}
          className="max-w-none"
          action={
            <Button asChild variant="primary" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={tabHref(target, "playbooks")}>{t("ans.p.back")}</Link>
            </Button>
          }
        />
      }
    >
      <Field label={t("ans.hi.status")} reserve={false} className="w-56 max-sm:w-full">
        {(tie) => (
          <Select {...tie} value={status ?? ""} onChange={(event) => screen.set({ status: event.target.value || null })}>
            <option value="">{t("ans.hi.anyStatus")}</option>
            {STATUSES.map((entry) => (
              <option key={entry} value={entry}>
                {t(`ans.s.${entry}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {rows.length === 0 ? (
        <EmptyNote
          icon={FilterX}
          title={t("ans.hi.noneOf")}
          body={t("ans.hi.noneOfBody")}
          className="max-w-none"
          action={<Button onClick={() => screen.set({ status: null })}>{t("ans.hi.all")}</Button>}
        />
      ) : cards ? (
        <ul aria-label={label} className="flex flex-col rounded-lg border border-rule bg-raised">
          {rows.map((run) => (
            <li key={run.id} className="relative flex flex-col items-start gap-1.5 border-b border-rule px-4 py-3 last:border-b-0">
              <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <Link href={href(run)} state={detailState()} className={`${CARD_LINK} font-mono text-code`}>
                  {run.target}
                </Link>
                <RunBadge run={run} />
              </div>
              <Meta className="text-sm text-ink-2" items={[t(`ans.kind.${run.kind}`), actorName(run.actor, t), <span className="font-mono text-xs">{shortId(run.id)}</span>]} />
              <Meta className="num text-sm text-ink-2" items={[dateTime(run.startedAt, language), lasted(run)]} />
            </li>
          ))}
        </ul>
      ) : (
        <DataGrid<AnsibleRunSummary> label={label} columns={columns} rows={rows} rowId={(run) => run.id} href={href} linkState={detailState} link="id" />
      )}
    </RegionState>
  );
}
