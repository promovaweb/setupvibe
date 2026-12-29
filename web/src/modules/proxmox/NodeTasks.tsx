/**
 * Tasks of a node (spec 0106, spec 0111): the whole row opens the full-page
 * task detail (`/proxmox/:connection/node/:node/tasks/:task`). The filter of
 * failed tasks lives in `history.state` via `useScreenState`.
 */
import { useMemo } from "react";
import { RefreshCw } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxNodeTask } from "../../lib/types.ts";
import { useScreenState } from "../../lib/url.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { durationText, shortUpid, taskKind, taskName, taskTone } from "./node.ts";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";
import { nodeTaskHref } from "./routes.ts";

export function TaskState({ state }: { state: ProxmoxNodeTask["state"] }) {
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

export function NodeTasks({ connection, node, load }: NodePart) {
  const { t, language } = useI18n();
  const screen = useScreenState();
  const phone = usePhone();
  const roomy = useRoomy();
  const failed = screen.get("errors") === "1";
  const resource = useNodeResource(() => load(connection, node, "tasks", failed ? { errors: "true" } : {}), [connection, node, failed]);
  const label = t("pve.nd.tasksOf", { name: node });
  const href = (task: ProxmoxNodeTask) => nodeTaskHref(connection, node, task.upid);

  const columns = useMemo<GridColumn<ProxmoxNodeTask>[]>(() => {
    const id: GridColumn<ProxmoxNodeTask> = { id: "upid", header: "ID", accessorKey: "upid", nowrap: true, cell: ({ row: { original } }) => <span className="font-mono">{shortUpid(original.upid)}</span> };
    const state: GridColumn<ProxmoxNodeTask> = { id: "state", header: t("pve.nd.state"), accessorKey: "state", nowrap: true, cell: ({ row: { original } }) => <TaskState state={original.state} /> };
    const start: GridColumn<ProxmoxNodeTask> = { id: "start", header: t("pve.nd.start"), accessorFn: (task) => task.startedAt ?? "", nowrap: true, cell: ({ row: { original } }) => <span className="num">{dateTime(original.startedAt ?? undefined, language) || "—"}</span> };
    const name: GridColumn<ProxmoxNodeTask> = { id: "type", header: t("pve.type"), accessorFn: (task) => taskName(task, t), grow: true };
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
  }, [t, language, roomy]);

  return (
    <Panel aria-labelledby="sv-nd-tasks" className="h-auto w-full min-w-0">
      <PanelHeader id="sv-nd-tasks" title={t("pve.nd.tab.tasks")} icon={conceptIcon("runs")}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-11">
            <Switch size="sm" aria-label={t("pve.nd.onlyErrors")} checked={failed} onCheckedChange={(on) => screen.set({ errors: on ? "1" : null })} />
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
            <EmptyNote framed={false} className="p-4" icon={conceptIcon("runs")} title={t(failed ? "pve.nd.noErrors" : "pve.nd.noTasks")} body={t(failed ? "pve.nd.noErrorsBody" : "pve.nd.noTasksBody")} action={failed ? <Button onClick={() => screen.set({ errors: null })}>{t("pve.nd.showAll")}</Button> : undefined} />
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
            <DataGrid flush label={label} columns={columns} rows={tasks} rowId={(task) => task.upid} href={href} link="upid" />
          )
        }
      </NodeRegion>
    </Panel>
  );
}
