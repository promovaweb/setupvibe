/**
 * Tasks of a node (spec 0106, T029): the whole row opens the detail, with the
 * full identifier and the log, which is read only then. The open task (`?task=`)
 * and the filter of the failed ones (`?errors=1`) live in the address.
 */
import { useMemo } from "react";
import { RefreshCw } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxNodeTask } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { durationText, shortUpid, taskKind, taskName, taskTone } from "./node.ts";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";

function TaskState({ state }: { state: ProxmoxNodeTask["state"] }) {
  const { t } = useI18n();
  return state === "running" ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
      <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
      {t("pve.nd.t.running")}
    </span>
  ) : (
    <StatusBadge tone={taskTone(state)}>{t(`pve.nd.t.${state}`)}</StatusBadge>
  );
}

function TaskDetail({ connection, node, load, upid, row, closeHref }: NodePart & { upid: string; row?: ProxmoxNodeTask; closeHref: string }) {
  const { t, language } = useI18n();
  const resource = useNodeResource(() => load(connection, node, "tasks/detail", { upid }), [connection, node, upid]);
  // A detail of the row before stays until the new one comes: it is not of this task.
  const detail = resource.data?.task.upid === upid ? resource.data.task : undefined;
  const task = detail ?? row;
  return (
    <DetailPanel
      title={task ? taskName(task, t) : t("pve.nd.task")}
      closeHref={closeHref}
      closeLabel={t("pve.nd.closeTask")}
      footer={
        detail?.state === "running" ? (
          <Button onClick={resource.reload}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("pve.nd.refreshTask")}
          </Button>
        ) : undefined
      }
    >
      {task ? (
        <Facts
          rows={[
            [t("pve.nd.state"), <TaskState state={task.state} />],
            ...(task.state === "ok" || task.state === "running" ? [] : [[t("pve.nd.exit"), task.status] as const]),
            [t("pve.nd.user"), task.user],
            [t("pve.nd.start"), dateTime(task.startedAt ?? undefined, language)],
            [t("pve.nd.end"), dateTime(task.endedAt ?? undefined, language)],
            [t("pve.nd.duration"), <span className="num">{durationText(task.durationSeconds)}</span>],
            [t("pve.nd.kind"), <span className="font-mono">{task.type}</span>],
            [t("pve.nd.fullId"), <span className="font-mono text-xs break-all">{task.upid}</span>],
          ]}
        />
      ) : null}
      <NodeRegion node={node} resource={{ ...resource, data: detail && resource.data }} rows={4}>
        {({ task: { log } }) => (
          <section className="mt-3 flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t("pve.nd.taskLog")}</h3>
            {log.lines.length ? (
              <div role="log" aria-live="off" aria-label={t("pve.nd.taskLog")} tabIndex={0} className="max-h-96 overflow-auto rounded-md border border-rule bg-well p-3 font-mono text-xs leading-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
                {log.lines.map((line, index) => (
                  <div key={index} className={/^(?:TASK )?ERROR\b/.test(line) ? "whitespace-pre-wrap wrap-anywhere text-error" : "whitespace-pre-wrap wrap-anywhere"}>
                    {line}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-2">{t("pve.nd.taskLogEmpty")}</p>
            )}
            {log.total > log.lines.length ? <p className="text-sm text-ink-2">{t("pve.nd.taskLogCut", { n: log.lines.length, total: log.total })}</p> : null}
          </section>
        )}
      </NodeRegion>
    </DetailPanel>
  );
}

export function NodeTasks({ connection, node, load }: NodePart) {
  const { t, language } = useI18n();
  const url = useUrlState();
  const phone = usePhone();
  const roomy = useRoomy();
  const failed = url.get("errors") === "1";
  const open = url.get("task");
  const resource = useNodeResource(() => load(connection, node, "tasks", failed ? { errors: "true" } : {}), [connection, node, failed]);
  const label = t("pve.nd.tasksOf", { name: node });
  const href = (task: ProxmoxNodeTask) => url.href({ task: task.upid });
  const compact = open !== null;

  const columns = useMemo<GridColumn<ProxmoxNodeTask>[]>(() => {
    const id: GridColumn<ProxmoxNodeTask> = { id: "upid", header: "ID", accessorKey: "upid", nowrap: true, cell: ({ row: { original } }) => <span className="font-mono">{shortUpid(original.upid)}</span> };
    const state: GridColumn<ProxmoxNodeTask> = { id: "state", header: t("pve.nd.state"), accessorKey: "state", nowrap: true, cell: ({ row: { original } }) => <TaskState state={original.state} /> };
    const start: GridColumn<ProxmoxNodeTask> = { id: "start", header: t("pve.nd.start"), accessorFn: (task) => task.startedAt ?? "", nowrap: true, cell: ({ row: { original } }) => <span className="num">{dateTime(original.startedAt ?? undefined, language) || "—"}</span> };
    const name: GridColumn<ProxmoxNodeTask> = { id: "type", header: t("pve.type"), accessorFn: (task) => taskName(task, t), grow: true };
    if (compact) return [id, name, state];
    if (!roomy) return [id, name, start, state];
    return [
      id,
      { id: "type", header: t("pve.type"), accessorFn: (task) => taskKind(task.type, t), grow: true },
      { id: "target", header: t("pve.nd.target"), accessorFn: (task) => task.target ?? "—", nowrap: true },
      { id: "user", header: t("pve.nd.user"), accessorFn: (task) => task.user ?? "—", nowrap: true },
      start,
      { id: "duration", header: t("pve.nd.duration"), accessorFn: (task) => task.durationSeconds ?? -1, numeric: true, cell: ({ row: { original } }) => durationText(original.durationSeconds) },
      state,
    ];
  }, [t, language, compact, roomy]);

  return (
    <div className="flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby="sv-nd-tasks" className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id="sv-nd-tasks" title={t("pve.nd.tab.tasks")} icon={conceptIcon("runs")}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-11">
              <Switch size="sm" aria-label={t("pve.nd.onlyErrors")} checked={failed} onCheckedChange={(on) => url.set({ errors: on ? "1" : null, task: null })} />
              {t("pve.nd.onlyErrors")}
            </label>
            <Button onClick={resource.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("mod.reload")}
            </Button>
          </div>
        </PanelHeader>
        <NodeRegion inset node={node} resource={resource} rows={8}>
          {({ tasks }) =>
            !tasks.length ? (
              <EmptyNote framed={false} className="p-4" icon={conceptIcon("runs")} title={t(failed ? "pve.nd.noErrors" : "pve.nd.noTasks")} body={t(failed ? "pve.nd.noErrorsBody" : "pve.nd.noTasksBody")} action={failed ? <Button onClick={() => url.set({ errors: null })}>{t("pve.nd.showAll")}</Button> : undefined} />
            ) : phone ? (
              <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
                {tasks.map((task) => (
                  <li key={task.upid} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 text-sm last:border-b-0">
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      {/* The link covers the whole card. */}
                      <Link href={href(task)} className="text-base font-medium text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                        {taskName(task, t)}
                      </Link>
                      <TaskState state={task.state} />
                    </span>
                    <Meta className="num text-ink-2" items={[dateTime(task.startedAt ?? undefined, language), task.durationSeconds === null ? null : durationText(task.durationSeconds), task.user]} />
                    <span className="font-mono text-xs text-ink-2">{shortUpid(task.upid)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <DataGrid flush label={label} columns={columns} rows={tasks} rowId={(task) => task.upid} activeId={open ?? undefined} href={href} link="upid" />
            )
          }
        </NodeRegion>
      </Panel>
      {open ? <TaskDetail connection={connection} node={node} load={load} upid={open} row={resource.data?.tasks.find((task) => task.upid === open)} closeHref={url.href({ task: null })} /> : null}
    </div>
  );
}
