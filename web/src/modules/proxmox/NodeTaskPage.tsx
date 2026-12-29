/**
 * Full-page detail for one Proxmox node task
 * (`/proxmox/:connection/node/:node/tasks/:task`, spec 0111, Lote U3).
 */
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Link, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { durationText, isMissing, taskName } from "./node.ts";
import { NodeRegion, useNodeResource } from "./NodeRegion.tsx";
import { TaskState } from "./NodeTasks.tsx";
import { nodeTabHref } from "./routes.ts";

export function NodeTaskPage() {
  const { t, language } = useI18n();
  const params = useParams<{ connection?: string; node?: string; task?: string }>();
  const connection = decodeSegment(params.connection);
  const node = decodeSegment(params.node);
  const upid = decodeSegment(params.task);
  const backHref = nodeTabHref(connection, node, "tasks");

  const resource = useNodeResource(() => api.proxmoxNodeRead(connection, node, "tasks/detail", { upid }), [connection, node, upid]);
  const task = resource.data?.task.upid === upid ? resource.data.task : undefined;
  const missing = resource.failed && isMissing(resource.failure);

  return (
    <>
      <PageHeader
        title={task ? taskName(task, t) : t("pve.nd.task")}
        icon={conceptIcon("runs")}
        meta={task ? <TaskState state={task.state} /> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            <Button type="button" onClick={resource.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{task?.state === "running" ? t("pve.nd.refreshTask") : t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {missing ? (
        <EmptyNote
          className="max-w-none"
          icon={conceptIcon("runs")}
          title={t("pve.dt.notFound.task")}
          body={t("pve.dt.notFoundBody", { id: upid, name: node })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
          }
        />
      ) : (
        <NodeRegion node={node} resource={resource} rows={6}>
          {({ task: detail }) => (
            <div className="flex flex-col gap-gutter">
              <Panel aria-labelledby="sv-nd-task-facts" style={enter(1)} className="enter-rise h-auto">
                <PanelHeader id="sv-nd-task-facts" title={t("pve.dt.details")} icon={conceptIcon("runs")} />
                <div className="p-4">
                  <Facts
                    columns
                    rows={[
                      [t("pve.nd.state"), <TaskState state={detail.state} />],
                      ...(detail.state === "ok" || detail.state === "running" ? [] : [[t("pve.nd.exit"), detail.status] as const]),
                      [t("pve.nd.user"), detail.user],
                      [t("pve.nd.start"), dateTime(detail.startedAt ?? undefined, language)],
                      [t("pve.nd.end"), dateTime(detail.endedAt ?? undefined, language)],
                      [t("pve.nd.duration"), <span className="num">{durationText(detail.durationSeconds)}</span>],
                      [t("pve.nd.kind"), <span className="font-mono">{detail.type}</span>],
                      [t("pve.nd.fullId"), <span className="font-mono text-xs break-all">{detail.upid}</span>],
                    ]}
                  />
                </div>
              </Panel>
              <Panel aria-labelledby="sv-nd-task-log" style={enter(2)} className="enter-rise h-auto">
                <PanelHeader id="sv-nd-task-log" title={t("pve.nd.taskLog")} icon={conceptIcon("logs")} />
                <div className="flex flex-col gap-2 p-4">
                  {detail.log.lines.length ? (
                    <div role="log" aria-live="off" aria-label={t("pve.nd.taskLog")} tabIndex={0} className="max-h-96 overflow-auto rounded-md border border-rule bg-well p-3 font-mono text-xs leading-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
                      {detail.log.lines.map((line, index) => (
                        <div key={index} className={/^(?:TASK )?ERROR\b/.test(line) ? "whitespace-pre-wrap wrap-anywhere text-error" : "whitespace-pre-wrap wrap-anywhere"}>
                          {line}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-ink-2">{t("pve.nd.taskLogEmpty")}</p>
                  )}
                  {detail.log.total > detail.log.lines.length ? <p className="text-sm text-ink-2">{t("pve.nd.taskLogCut", { n: detail.log.lines.length, total: detail.log.total })}</p> : null}
                </div>
              </Panel>
            </div>
          )}
        </NodeRegion>
      )}
    </>
  );
}
