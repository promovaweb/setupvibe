/**
 * Visual topology map screen for a Docker Swarm stack
 * (`/docker/stacks/:name/mapa`, spec 0089, T027).
 *
 * Renders the stack's layered SVG map (`StackGraph`), a responsive service
 * details panel (with image, replicas, connections and link to live logs at
 * `/docker/logs/service/:id`) and the file-vs-Swarm differences table below.
 */
import { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  FileCode2,
  FolderSearch,
  Layers,
  Lock,
  Network,
  ScrollText,
  Settings,
  TriangleAlert,
  Unplug,
} from "lucide-react";
import { Link, useRoute } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { StackGraph } from "../../components/data/stack-graph.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type {
  DockerStackDetail,
  DockerStackGraph,
  DockerStackGraphDiff,
  DockerStackGraphNode,
  DockerStackService,
} from "../../lib/types.ts";

export interface StackMapPageProps {
  /** Override stack name (used by mockup pages and tests). */
  stackName?: string;
  /** Static graph for mockup rendering without network calls. */
  staticGraph?: DockerStackGraph;
  /** Optional static detail (for service IDs / log links). */
  staticDetail?: DockerStackDetail;
  /** Static state override for mockup rendering. */
  staticState?: "ready" | "not_found" | "swarm_inactive" | "off" | "error";
  /** Optional static error message. */
  staticError?: string;
}

type ReadState =
  | { state: "loading" }
  | { state: "ready"; graph: DockerStackGraph; detail: DockerStackDetail | null }
  | { state: "off" }
  | { state: "missing" }
  | { state: "swarm_inactive" }
  | { state: "not_found" }
  | { state: "error"; message?: string };

function matchService(detail: DockerStackDetail | null, stackName: string, nodeLabel: string): DockerStackService | undefined {
  if (!detail) return undefined;
  return detail.services.find(
    (svc) => svc.name === `${stackName}_${nodeLabel}` || svc.name === nodeLabel,
  );
}

export function StackMapPage({
  stackName,
  staticGraph,
  staticDetail,
  staticState,
  staticError,
}: StackMapPageProps = {}) {
  const { t } = useI18n();
  const { session } = useApp();
  const [, params] = useRoute<{ name: string }>("/docker/stacks/:name/mapa");
  const diffPanelId = useId();

  const name = stackName ?? decodeURIComponent(params?.name ?? "");
  const enabled = session?.dockerEnabled ?? false;
  const isStatic = staticState !== undefined || staticGraph !== undefined;

  const [reading, setReading] = useState<ReadState>(() => {
    if (staticState === "off") return { state: "off" };
    if (staticState === "swarm_inactive") return { state: "swarm_inactive" };
    if (staticState === "not_found") return { state: "not_found" };
    if (staticState === "error") return { state: "error", message: staticError };
    if (staticGraph) return { state: "ready", graph: staticGraph, detail: staticDetail ?? null };
    return { state: "loading" };
  });
  const [turn, setTurn] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    if (isStatic) return;
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    if (!name) {
      setReading({ state: "not_found" });
      return;
    }
    let stale = false;
    setReading({ state: "loading" });
    Promise.all([api.dockerStackGraph(name), api.dockerStack(name).catch(() => null)])
      .then(([graph, detail]) => {
        if (stale) return;
        setReading({ state: "ready", graph, detail });
      })
      .catch((err: unknown) => {
        if (stale) return;
        const code = err instanceof ApiError ? err.code : "";
        const status = err instanceof ApiError ? err.status : 0;
        if (code === "docker_disabled" || status === 403) setReading({ state: "off" });
        else if (code === "docker_unavailable" || status === 503) setReading({ state: "missing" });
        else if (code === "swarm_inactive" || status === 409) setReading({ state: "swarm_inactive" });
        else if (code === "not_found" || status === 404) setReading({ state: "not_found" });
        else setReading({ state: "error", message: err instanceof ApiError ? err.message : undefined });
      });
    return () => {
      stale = true;
    };
  }, [enabled, isStatic, name, turn]);

  const diffColumns = useMemo<GridColumn<DockerStackGraphDiff>[]>(
    () => [
      { id: "service", header: t("dk.map.diffCol.service"), accessorKey: "service", grow: true, cell: (c) => <span className="font-mono font-medium">{c.row.original.service}</span> },
      {
        id: "status",
        header: t("dk.map.diffCol.status"),
        accessorKey: "status",
        cell: (c) => (
          <StatusBadge tone={c.row.original.status === "diferente" ? "warn" : c.row.original.status === "so-no-arquivo" ? "warn" : "error"}>
            {t(`dk.map.status.${c.row.original.status}`)}
          </StatusBadge>
        ),
      },
      {
        id: "file",
        header: t("dk.map.diffCol.file"),
        accessorFn: (r) => r.fileImage ?? (r.fileReplicas !== undefined ? String(r.fileReplicas) : "—"),
        cell: (c) => {
          const r = c.row.original;
          const parts = [r.fileImage, r.fileReplicas !== undefined ? `${r.fileReplicas} rep` : undefined].filter(Boolean);
          return <span className="font-mono text-xs">{parts.join(" · ") || "—"}</span>;
        },
      },
      {
        id: "swarm",
        header: t("dk.map.diffCol.swarm"),
        accessorFn: (r) => r.swarmImage ?? (r.swarmReplicas !== undefined ? String(r.swarmReplicas) : "—"),
        cell: (c) => {
          const r = c.row.original;
          const parts = [r.swarmImage, r.swarmReplicas !== undefined ? `${r.swarmReplicas} rep` : undefined].filter(Boolean);
          return <span className="font-mono text-xs">{parts.join(" · ") || "—"}</span>;
        },
      },
    ],
    [t],
  );

  const detailHref = `/docker/stacks/${encodeURIComponent(name)}`;
  const mapHref = `/docker/stacks/${encodeURIComponent(name)}/mapa`;
  const sourceTabHref = `/docker/stacks/${encodeURIComponent(name)}?tab=source`;
  const selectSourceHref = `/docker/stacks/fontes?stack=${encodeURIComponent(name)}`;

  const breadcrumb = (
    <nav aria-label={t("top.breadcrumb")} className="text-sm text-ink-2">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-ink">
            SetupVibe
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker" className="hover:text-ink">
            {t("tab.docker")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker/stacks" className="hover:text-ink">
            {t("dk.stacks")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href={detailHref} className="hover:text-ink">
            {name}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li aria-current="page" className="font-medium text-ink">
          {t("dk.map.crumb")}
        </li>
      </ol>
    </nav>
  );

  if (reading.state === "off") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <EmptyNote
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
      </div>
    );
  }

  if (reading.state === "missing") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <EmptyNote icon={Unplug} title={t("dk.missing")} body={t("dk.missingBody")} />
      </div>
    );
  }

  if (reading.state === "swarm_inactive") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <EmptyNote
          icon={Boxes}
          title={t("dk.stack.swarmInactive")}
          body={t("dk.stack.swarmInactiveBody")}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      </div>
    );
  }

  if (reading.state === "not_found") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <EmptyNote
          icon={Boxes}
          title={t("dk.stack.notFound")}
          body={t("dk.stack.notFoundBody", { name })}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      </div>
    );
  }

  if (reading.state === "loading") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <GridSkeleton columns={4} />
      </div>
    );
  }

  if (reading.state === "error") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.map.title")} icon={Boxes} />
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
      </div>
    );
  }

  const { graph, detail } = reading;
  const selectedNode: DockerStackGraphNode | null =
    graph.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const matchedService =
    selectedNode && selectedNode.kind === "service"
      ? matchService(detail, graph.stack, selectedNode.label)
      : undefined;
  const connectedEdges = selectedNode
    ? graph.edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id)
    : [];

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
      {breadcrumb}

      <PageHeader
        title={graph.stack}
        icon={Boxes}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={graph.source ? (graph.source.missing ? "error" : "ok") : "warn"}>
              {graph.source
                ? graph.source.missing
                  ? t("dk.stack.sourceMissingTitle")
                  : t(`dk.stack.origin.${graph.source.origin}`)
                : t("dk.stack.origin.none")}
            </StatusBadge>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
            {!graph.source ? (
              <Link href={selectSourceHref} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                <FolderSearch size={16} aria-hidden="true" />
                {t("dk.stack.selectSourceOne")}
              </Link>
            ) : null}
          </div>
        }
      />

      {/* Stack sub-navigation tabs */}
      <nav aria-label={t("dk.map.title")} className="flex flex-wrap items-center gap-2 border-b border-rule pb-2">
        <Link href={detailHref} data-hit className={buttonVariants({ className: "no-underline" })}>
          <Layers size={15} aria-hidden="true" />
          {t("dk.stack.tab.services")}
        </Link>
        <Link href={mapHref} aria-current="page" data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
          <Network size={15} aria-hidden="true" />
          {t("dk.stack.tab.map")}
        </Link>
        <Link href={sourceTabHref} data-hit className={buttonVariants({ className: "no-underline" })}>
          <FileCode2 size={15} aria-hidden="true" />
          {t("dk.stack.tab.source")}
        </Link>
      </nav>

      {!graph.source ? (
        <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert size={16} aria-hidden="true" className="shrink-0" />
            <span>{t("dk.map.noSourceBanner")}</span>
          </p>
          <Link href={selectSourceHref} data-hit className={buttonVariants({ className: "no-underline" })}>
            <FolderSearch size={15} aria-hidden="true" />
            {t("dk.stack.selectSourceOne")}
          </Link>
        </div>
      ) : null}

      <div style={enter(1)} className="enter-rise flex min-w-0 flex-col gap-gutter lg:flex-row lg:items-start">
        <Panel className="flex min-w-0 flex-1 flex-col p-4">
          <StackGraph
            nodes={graph.nodes}
            edges={graph.edges}
            selectedId={selectedNodeId}
            onSelectNode={(node) => setSelectedNodeId(node.id)}
            ariaLabel={`${t("dk.map.title")} ${graph.stack}`}
            labels={{
              zoomIn: t("dk.map.zoomIn"),
              zoomOut: t("dk.map.zoomOut"),
              zoomFit: t("dk.map.zoomFit"),
              ports: t("dk.map.legend.ports"),
              services: t("dk.map.legend.services"),
              resources: t("dk.map.legend.resources"),
              external: t("dk.map.legend.external"),
              externalTag: t("dk.map.externalTag"),
              empty: t("dk.map.empty"),
              kindLabel: (kind) => t(`dk.map.kind.${kind}`),
              stateLabel: (state) => t(`dk.map.state.${state}`),
              statusLabel: (status) => t(`dk.map.status.${status}`),
            }}
          />
        </Panel>

        <Panel
          aria-label={t("dk.map.panelTitle")}
          data-testid="stack-map-detail-panel"
          className="flex w-full shrink-0 flex-col gap-3 p-4 lg:w-80"
        >
          <h2 className="text-sm font-semibold text-ink">{t("dk.map.panelTitle")}</h2>
          {selectedNode ? (
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-wide text-ink-2">
                  {t(`dk.map.kind.${selectedNode.kind}`)}
                </span>
                <span className="break-all font-mono text-base font-semibold text-ink">
                  {selectedNode.label}
                </span>
              </div>

              {selectedNode.image ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-ink-2">{t("dk.c.image")}</span>
                  <span className="break-all font-mono text-xs text-ink">{selectedNode.image}</span>
                </div>
              ) : null}

              {selectedNode.kind === "service" && selectedNode.replicas ? (
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={selectedNode.state === "running" ? "ok" : selectedNode.state === "degraded" ? "warn" : "off"}>
                    {selectedNode.state ? t(`dk.map.state.${selectedNode.state}`) : "—"} · {selectedNode.replicas.running}/{selectedNode.replicas.desired}
                  </StatusBadge>
                  {selectedNode.status && selectedNode.status !== "ok" ? (
                    <StatusBadge tone={selectedNode.status === "diferente" ? "warn" : selectedNode.status === "so-no-swarm" ? "error" : "warn"}>
                      {t(`dk.map.status.${selectedNode.status}`)}
                    </StatusBadge>
                  ) : null}
                </div>
              ) : null}

              {selectedNode.external ? (
                <StatusBadge tone="off">{t("dk.map.externalTag")}</StatusBadge>
              ) : null}

              {connectedEdges.length ? (
                <div className="flex flex-col gap-1.5 border-t border-rule pt-2">
                  <span className="text-xs font-semibold text-ink-2">{t("dk.map.connections")} ({connectedEdges.length})</span>
                  <ul className="flex flex-col gap-1 text-xs">
                    {connectedEdges.map((edge, idx) => {
                      const peerId = edge.from === selectedNode.id ? edge.to : edge.from;
                      const peer = graph.nodes.find((n) => n.id === peerId);
                      return (
                        <li key={`${edge.from}-${edge.to}-${idx}`} className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-ink">{peer?.label ?? peerId}</span>
                          <span className="shrink-0 text-ink-2">{t(`dk.map.kind.${edge.kind}`)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {selectedNode.kind === "service" && matchedService ? (
                <div className="border-t border-rule pt-2">
                  <Link
                    href={`/docker/logs/service/${encodeURIComponent(matchedService.id)}?name=${encodeURIComponent(matchedService.name)}`}
                    data-hit
                    className={buttonVariants({ variant: "primary", className: "w-full justify-center no-underline" })}
                  >
                    <ScrollText size={15} aria-hidden="true" />
                    {t("dk.map.viewLogs")}
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-ink-2">{t("dk.map.panelHint")}</p>
          )}
        </Panel>
      </div>

      <Panel aria-labelledby={diffPanelId} style={enter(2)} className="enter-rise flex min-w-0 flex-col">
        <PanelHeader id={diffPanelId} title={t("dk.map.diffTitle")} icon={TriangleAlert} />
        {graph.diff.length ? (
          <DataGrid
            flush
            label={t("dk.map.diffTitle")}
            columns={diffColumns}
            rows={graph.diff}
            rowId={(row) => row.service}
          />
        ) : (
          <p className="px-4 py-4 text-sm text-ink-2">{t("dk.map.diffEmpty")}</p>
        )}
      </Panel>
    </div>
  );
}
