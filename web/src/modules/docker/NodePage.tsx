/**
 * Full-page detail screen for a Docker Swarm node (`/docker/nodes/:id`,
 * spec 0114, AC-025, AC-027).
 *
 * Displays the node summary, quorum context, labels (with quick removal and
 * addition) and running/recent tasks, plus Availability, Promote/Demote,
 * Labels and Remove actions backed by `node-dialogs.tsx`.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { ArrowDownCircle, ArrowLeft, ArrowUpCircle, Download, Layers, Lock, RefreshCw, Server, Settings, SlidersHorizontal, Tag, Trash2, Unplug } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { dateTime, shortDate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerNodeDetail, DockerNodeTask, DockerSwarmAvailability } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { SwarmUnavailablePanel } from "./DockerPage.tsx";
import { NodeAvailabilityDialog, NodeLabelsDialog, NodeRemoveDialog, NodeRoleDialog, SwarmOperationDialog } from "./node-dialogs.tsx";
import "./swarm-messages.ts";

const REFRESH_MS = 5000;

type ReadState =
  | { state: "loading" }
  | { state: "ready"; detail: DockerNodeDetail }
  | { state: "swarm_unavailable"; swarmState: DockerSwarmAvailability; reason: string | null; managers: string[] }
  | { state: "not_found" }
  | { state: "off" }
  | { state: "missing" }
  | { state: "error"; message?: string };

export function NodePage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const [, navigate] = useLocation();
  const params = useParams<{ id?: string }>();
  const id = decodeSegment(params.id);
  const enabled = session?.dockerEnabled ?? false;

  const summaryId = useId();
  const labelsId = useId();
  const tasksId = useId();

  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [dialog, setDialog] = useState<"availability" | "promote" | "demote" | "labels" | "remove">();
  const [removingLabel, setRemovingLabel] = useState<string>();
  const [installAsk, setInstallAsk] = useState<OperationAsk>();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading((current) => (current.state === "ready" ? current : { state: "loading" }));
    const load = () =>
      api.dockerNode(id).then(
        (detail) => {
          if (stale) return;
          if (!detail.available) {
            setReading({
              state: "swarm_unavailable",
              swarmState: detail.swarm_state,
              reason: detail.reason ?? null,
              managers: detail.managers ?? [],
            });
            return;
          }
          setReading({ state: "ready", detail });
        },
        (error: unknown) => {
          if (stale) return;
          const code = error instanceof ApiError ? error.code : "";
          const status = error instanceof ApiError ? error.status : 0;
          setReading(
            code === "docker_disabled"
              ? { state: "off" }
              : code === "docker_unavailable"
                ? { state: "missing" }
                : status === 404 || code === "not_found"
                  ? { state: "not_found" }
                  : { state: "error", message: error instanceof ApiError ? error.message : undefined },
          );
        },
      );
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, REFRESH_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [enabled, id, turn]);

  const node = reading.state === "ready" ? reading.detail.node : undefined;
  const quorum = reading.state === "ready" ? reading.detail.quorum : undefined;
  const tasks = reading.state === "ready" ? reading.detail.tasks ?? [] : [];
  const canRemove = Boolean(node && node.role === "worker" && node.state === "down");

  const taskColumns = useMemo<GridColumn<DockerNodeTask>[]>(
    () => [
      { id: "replica", header: t("dk.sw.node.replica"), accessorKey: "replica", grow: true, cell: (c) => <span className="font-mono text-sm">{c.row.original.replica}</span> },
      { id: "service", header: t("dk.sw.node.service"), accessorKey: "service" },
      {
        id: "state",
        header: t("dk.c.state"),
        accessorKey: "state",
        cell: (c) => <StatusBadge tone={c.row.original.state === "running" ? "ok" : c.row.original.state === "failed" ? "error" : "warn"}>{c.row.original.state}</StatusBadge>,
      },
      { id: "desired", header: t("dk.sw.node.desired"), accessorKey: "desired_state", wide: true },
      {
        id: "image",
        header: t("dk.c.image"),
        accessorKey: "image",
        wide: true,
        cell: (c) => <span className="block max-w-[24ch] truncate font-mono text-xs">{c.row.original.image ?? "—"}</span>,
      },
      {
        id: "updated",
        header: t("dk.c.updated"),
        accessorKey: "updated_at",
        wide: true,
        nowrap: true,
        cell: (c) => {
          const iso = c.row.original.updated_at;
          const text = shortDate(iso ?? undefined, language);
          return text ? <time dateTime={iso ?? undefined} title={dateTime(iso ?? undefined, language)}>{text}</time> : "—";
        },
      },
    ],
    [t, language],
  );

  return (
    <>
      <PageHeader
        title={node ? node.hostname : id || t("dk.nodes")}
        icon={Server}
        meta={
          node ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={node.state === "ready" ? "ok" : "error"}>{node.state}</StatusBadge>
              <StatusBadge tone={node.availability === "active" ? "ok" : node.availability === "pause" ? "warn" : "off"}>
                {t(`dk.sw.avail.${node.availability}`)}
              </StatusBadge>
              <span className="font-mono text-xs text-ink-2">{node.short_id}</span>
            </div>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/docker/nodes">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
            {node ? (
              <>
                <Button type="button" variant="outline" onClick={() => setDialog("availability")}>
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  {t("dk.sw.node.act.availability")}
                </Button>
                {node.role === "worker" ? (
                  <Button type="button" variant="outline" onClick={() => setDialog("promote")}>
                    <ArrowUpCircle size={16} aria-hidden="true" />
                    {t("dk.sw.node.act.promote")}
                  </Button>
                ) : (
                  <Button type="button" variant="outline" onClick={() => setDialog("demote")}>
                    <ArrowDownCircle size={16} aria-hidden="true" />
                    {t("dk.sw.node.act.demote")}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => setDialog("labels")}>
                  <Tag size={16} aria-hidden="true" />
                  {t("dk.sw.node.act.labels")}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={!canRemove}
                  title={canRemove ? undefined : t("dk.sw.node.removeOnlyWorkerDown")}
                  onClick={() => setDialog("remove")}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  {t("dk.sw.node.act.remove")}
                </Button>
              </>
            ) : null}
            {enabled && reading.state !== "off" && reading.state !== "missing" ? (
              <Button type="button" onClick={() => setTurn((value) => value + 1)}>
                <RefreshCw size={16} aria-hidden="true" />
                <ActionText>{t("mod.reload")}</ActionText>
              </Button>
            ) : null}
          </div>
        }
      />

      {!enabled || reading.state === "off" ? (
        <EmptyNote
          className="max-w-none"
          icon={Lock}
          title={t("dk.off")}
          body={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" data-hit className={buttonVariants({ className: "no-underline" })}>
              <Settings size={16} aria-hidden="true" />
              {t("module.openSettings")}
            </Link>
          }
        />
      ) : reading.state === "missing" ? (
        <EmptyNote
          className="max-w-none"
          icon={Unplug}
          title={t("dk.missing")}
          body={t("dk.missingBody")}
          action={
            <Button
              variant="primary"
              onClick={() => setInstallAsk({ title: t("inv.op.install", { ids: "docker" }), request: { command: ["install"], args: ["docker"] } })}
            >
              <Download size={16} aria-hidden="true" />
              {t("btn.install")}
            </Button>
          }
        />
      ) : reading.state === "swarm_unavailable" ? (
        <SwarmUnavailablePanel swarmState={reading.swarmState} reason={reading.reason} managers={reading.managers} />
      ) : reading.state === "loading" ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
          <Skeleton className="h-5 w-40" />
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((value) => value + 1)} className="py-4" />
      ) : reading.state === "not_found" || !node ? (
        <EmptyNote
          className="max-w-none"
          icon={Server}
          title={t("dk.sw.node.notFound")}
          body={t("dk.sw.node.notFoundWhy", { id })}
          action={
            <Button variant="primary" asChild>
              <Link href="/docker/nodes">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id={summaryId} title={t("dk.sw.node.summary")} icon={Server} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ["ID", <span className="font-mono text-sm">{node.short_id}</span>],
                  [t("dk.c.role"), `${t(`dk.sw.role.${node.role}`)}${node.leader ? ` (${t("dk.sw.leader")})` : ""}`],
                  [t("dk.c.availability"), t(`dk.sw.avail.${node.availability}`)],
                  [t("dk.c.state"), node.state],
                  [t("dk.c.addr"), <span className="font-mono text-sm">{node.addr ?? "—"}</span>],
                  [t("dk.c.version"), <span className="font-mono text-sm">{node.engine_version ?? "—"}</span>],
                  ...(node.reachability ? ([[t("dk.c.reachability"), node.reachability]] as const) : []),
                  ...(quorum
                    ? ([
                        [t("dk.sw.managers"), `${quorum.reachable_managers}/${quorum.managers}`],
                        [t("dk.sw.quorum"), quorum.has_quorum ? t("dk.sw.quorumOk") : t("dk.sw.quorumLost")],
                      ] as const)
                    : []),
                ]}
              />
            </div>
          </Panel>

          <Panel aria-labelledby={labelsId} style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id={labelsId} title={t("dk.sw.node.labels")} icon={Tag} />
            <div className="p-4">
              {Object.keys(node.labels).length ? (
                <ul className="flex flex-wrap gap-2">
                  {Object.entries(node.labels).map(([k, v]) => (
                    <li key={k} className="inline-flex items-center gap-2 rounded-md border border-rule bg-well px-2.5 py-1 text-sm">
                      <span className="font-mono">
                        {k}={v}
                      </span>
                      <button
                        type="button"
                        aria-label={`${t("dk.sw.node.act.removeLabel")} ${k}`}
                        onClick={() => setRemovingLabel(k)}
                        className="rounded-sm p-0.5 text-ink-2 hover:text-error focus-visible:outline-2 focus-visible:outline-focus"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-2">{t("dk.sw.node.noLabels")}</p>
              )}
            </div>
          </Panel>

          <Panel aria-labelledby={tasksId} style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id={tasksId} title={t("dk.sw.node.tasks")} icon={Layers} />
            {tasks.length ? (
              <DataGrid flush label={t("dk.sw.node.tasks")} columns={taskColumns} rows={tasks} rowId={(row) => row.id} />
            ) : (
              <p className="p-4 text-sm text-ink-2">{t("dk.sw.node.noTasks")}</p>
            )}
          </Panel>
        </div>
      )}

      {node && dialog === "availability" ? (
        <NodeAvailabilityDialog
          node={node}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
      {node && (dialog === "promote" || dialog === "demote") ? (
        <NodeRoleDialog
          node={node}
          action={dialog}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
      {node && dialog === "labels" ? (
        <NodeLabelsDialog
          node={node}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
      {node && dialog === "remove" ? (
        <NodeRemoveDialog
          node={node}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) navigate("/docker/nodes");
          }}
        />
      ) : null}
      {node && removingLabel ? (
        <SwarmOperationDialog
          title={t("dk.sw.node.labelRemoveTitle", { key: removingLabel, name: node.hostname })}
          request={{ command: ["docker", "node", "label", "remove"], args: [node.id, removingLabel], options: {} }}
          onClose={(changed) => {
            setRemovingLabel(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
      {installAsk ? (
        <OperationDialog
          ask={installAsk}
          onClose={(changed) => {
            setInstallAsk(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </>
  );
}
