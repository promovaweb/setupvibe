/**
 * Layered SVG topology graph for a Docker Swarm stack (spec 0089, T027).
 *
 * Renders three columns without external graph libraries:
 * - Left: published ports
 * - Center: services (name, image, replicas, state symbol + word, diff badge)
 * - Right: networks, volumes, secrets and configs (dashed border when external)
 *
 * Includes Zoom In / Zoom Out / Fit controls, legend, keyboard-accessible
 * focusable nodes (`role="button"`, `tabIndex={0}`, `aria-label`) and selection
 * callbacks for opening the service detail panel.
 */
import { useMemo, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "../ui/button.tsx";
import type {
  DockerStackGraphEdge,
  DockerStackGraphNode,
  DockerStackGraphServiceStatus,
} from "../../lib/types.ts";

export interface StackGraphLabels {
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  ports: string;
  services: string;
  resources: string;
  external: string;
  externalTag: string;
  empty: string;
  kindLabel: (kind: DockerStackGraphNode["kind"]) => string;
  stateLabel: (state: NonNullable<DockerStackGraphNode["state"]>) => string;
  statusLabel: (status: DockerStackGraphServiceStatus) => string;
}

export interface StackGraphProps {
  nodes: DockerStackGraphNode[];
  edges: DockerStackGraphEdge[];
  selectedId?: string | null;
  onSelectNode?: (node: DockerStackGraphNode) => void;
  ariaLabel?: string;
  labels?: Partial<StackGraphLabels>;
}

const DEFAULT_LABELS: StackGraphLabels = {
  zoomIn: "Aproximar",
  zoomOut: "Afastar",
  zoomFit: "Ajustar",
  ports: "Portas",
  services: "Serviços",
  resources: "Recursos",
  external: "Externo (tracejado)",
  externalTag: "externo",
  empty: "Nenhum nó encontrado para esta stack.",
  kindLabel: (kind) =>
    kind === "service"
      ? "Serviço"
      : kind === "network"
        ? "Rede"
        : kind === "volume"
          ? "Volume"
          : kind === "secret"
            ? "Segredo"
            : kind === "config"
              ? "Config"
              : "Porta",
  stateLabel: (state) =>
    state === "running" ? "Em execução" : state === "degraded" ? "Degradado" : "Parado",
  statusLabel: (status) =>
    status === "ok"
      ? "Alinhado"
      : status === "so-no-arquivo"
        ? "No arquivo, não está rodando"
        : status === "so-no-swarm"
          ? "Rodando, fora do arquivo"
          : "Diferente",
};

interface PositionedNode {
  node: DockerStackGraphNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

const COL_X = { port: 24, service: 276, resource: 596 } as const;
const NODE_W = { port: 184, service: 248, resource: 224 } as const;
const NODE_H = { port: 54, service: 90, resource: 60 } as const;
const GAP_Y = 18;
const TOP_PAD = 42;
const BOTTOM_PAD = 24;
const VIEW_W = 844;

const RESOURCE_ORDER: Record<DockerStackGraphNode["kind"], number> = {
  network: 0,
  volume: 1,
  secret: 2,
  config: 3,
  port: 4,
  service: 5,
};

function clipText(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function stateVisual(state: DockerStackGraphNode["state"]): { symbol: string; color: string } {
  if (state === "running") return { symbol: "●", color: "var(--color-ok)" };
  if (state === "degraded") return { symbol: "◐", color: "var(--color-warn)" };
  return { symbol: "○", color: "var(--color-ink-2)" };
}

function diffVisual(status: DockerStackGraphServiceStatus | undefined): { symbol: string; color: string } | null {
  if (!status || status === "ok") return null;
  if (status === "diferente") return { symbol: "!", color: "var(--color-warn)" };
  if (status === "so-no-arquivo") return { symbol: "+", color: "var(--color-accent)" };
  return { symbol: "−", color: "var(--color-error)" };
}

export function StackGraph({
  nodes,
  edges,
  selectedId = null,
  onSelectNode,
  ariaLabel = "Mapa da stack",
  labels: customLabels,
}: StackGraphProps) {
  const labels = useMemo<StackGraphLabels>(
    () => ({ ...DEFAULT_LABELS, ...customLabels }),
    [customLabels],
  );
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(() => {
    const ports = nodes
      .filter((n) => n.kind === "port")
      .sort((a, b) => a.label.localeCompare(b.label));
    const services = nodes
      .filter((n) => n.kind === "service")
      .sort((a, b) => a.label.localeCompare(b.label));
    const resources = nodes
      .filter((n) => n.kind !== "port" && n.kind !== "service")
      .sort((a, b) => {
        const orderDiff = RESOURCE_ORDER[a.kind] - RESOURCE_ORDER[b.kind];
        return orderDiff !== 0 ? orderDiff : a.label.localeCompare(b.label);
      });

    const positioned = new Map<string, PositionedNode>();

    const placeColumn = (
      items: DockerStackGraphNode[],
      x: number,
      w: number,
      h: number,
    ): number => {
      let y = TOP_PAD;
      for (const node of items) {
        positioned.set(node.id, { node, x, y, w, h });
        y += h + GAP_Y;
      }
      return items.length ? y - GAP_Y + BOTTOM_PAD : TOP_PAD + BOTTOM_PAD + 40;
    };

    const hPorts = placeColumn(ports, COL_X.port, NODE_W.port, NODE_H.port);
    const hServices = placeColumn(services, COL_X.service, NODE_W.service, NODE_H.service);
    const hResources = placeColumn(resources, COL_X.resource, NODE_W.resource, NODE_H.resource);
    const height = Math.max(220, hPorts, hServices, hResources);

    return {
      positioned,
      all: [...positioned.values()],
      height,
      counts: { ports: ports.length, services: services.length, resources: resources.length },
    };
  }, [nodes]);

  const zoomIn = () => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))));
  const zoomFit = () => setZoom(1);

  if (!nodes.length) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-lg border border-rule bg-paper-2 p-6 text-sm text-ink-2">
        {labels.empty}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rule bg-paper-2" aria-hidden="true" />
            {labels.ports} ({layout.counts.ports})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border-2 border-accent bg-paper" aria-hidden="true" />
            {labels.services} ({layout.counts.services})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rule bg-paper" aria-hidden="true" />
            {labels.resources} ({layout.counts.resources})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-4 rounded-sm border border-dashed border-ink-2" aria-hidden="true" />
            {labels.external}
          </span>
        </div>

        <div className="flex items-center gap-1.5" role="toolbar" aria-label="Zoom">
          <Button type="button" onClick={zoomOut} aria-label={labels.zoomOut}>
            <ZoomOut size={15} aria-hidden="true" />
            <span className="max-sm:sr-only">{labels.zoomOut}</span>
          </Button>
          <span className="num min-w-12 text-center text-xs text-ink-2" data-testid="stack-graph-zoom">
            {Math.round(zoom * 100)}%
          </span>
          <Button type="button" onClick={zoomIn} aria-label={labels.zoomIn}>
            <ZoomIn size={15} aria-hidden="true" />
            <span className="max-sm:sr-only">{labels.zoomIn}</span>
          </Button>
          <Button type="button" onClick={zoomFit} aria-label={labels.zoomFit}>
            <Maximize2 size={15} aria-hidden="true" />
            <span className="max-sm:sr-only">{labels.zoomFit}</span>
          </Button>
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border border-rule bg-paper-2 p-2">
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${VIEW_W} ${layout.height}`}
          style={{
            width: `${Math.round(zoom * 100)}%`,
            minWidth: "680px",
            height: "auto",
            display: "block",
          }}
          className="select-none"
        >
          {/* Column headers */}
          <text x={COL_X.port} y={24} fontSize={11} fontWeight={600} fill="var(--color-ink-2)">
            {labels.ports.toUpperCase()}
          </text>
          <text x={COL_X.service} y={24} fontSize={11} fontWeight={600} fill="var(--color-ink-2)">
            {labels.services.toUpperCase()}
          </text>
          <text x={COL_X.resource} y={24} fontSize={11} fontWeight={600} fill="var(--color-ink-2)">
            {labels.resources.toUpperCase()}
          </text>

          {/* Edges */}
          <g data-testid="stack-graph-edges">
            {edges.map((edge, idx) => {
              const fromPos = layout.positioned.get(edge.from);
              const toPos = layout.positioned.get(edge.to);
              if (!fromPos || !toPos) return null;

              const isPort = toPos.node.kind === "port";
              const x1 = isPort ? toPos.x + toPos.w : fromPos.x + fromPos.w;
              const y1 = isPort ? toPos.y + toPos.h / 2 : fromPos.y + fromPos.h / 2;
              const x2 = isPort ? fromPos.x : toPos.x;
              const y2 = isPort ? fromPos.y + fromPos.h / 2 : toPos.y + toPos.h / 2;
              const midX = (x1 + x2) / 2;
              const highlighted = selectedId === edge.from || selectedId === edge.to;

              return (
                <path
                  key={`${edge.from}-${edge.to}-${edge.kind}-${idx}`}
                  data-edge-kind={edge.kind}
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={highlighted ? "var(--color-accent)" : "var(--color-rule)"}
                  strokeWidth={highlighted ? 2.2 : 1.4}
                  strokeDasharray={toPos.node.external ? "5 4" : undefined}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g data-testid="stack-graph-nodes">
            {layout.all.map(({ node, x, y, w, h }) => {
              const selected = selectedId === node.id;
              const isService = node.kind === "service";
              const st = isService ? stateVisual(node.state) : null;
              const df = isService ? diffVisual(node.status) : null;

              const ariaParts = [labels.kindLabel(node.kind), node.label];
              if (isService && node.replicas) {
                ariaParts.push(`${node.replicas.running}/${node.replicas.desired}`);
              }
              if (isService && node.state) {
                ariaParts.push(labels.stateLabel(node.state));
              }
              if (isService && node.status && node.status !== "ok") {
                ariaParts.push(labels.statusLabel(node.status));
              }
              if (!isService && node.external) {
                ariaParts.push(labels.externalTag);
              }

              const stroke = selected
                ? "var(--color-accent)"
                : df
                  ? df.color
                  : isService
                    ? "var(--color-ink-2)"
                    : "var(--color-rule)";

              const activate = () => onSelectNode?.(node);

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={ariaParts.join(" · ")}
                  aria-pressed={selected}
                  data-node-id={node.id}
                  data-node-kind={node.kind}
                  data-external={node.external ? "true" : "false"}
                  data-status={node.status ?? "ok"}
                  onClick={activate}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activate();
                    }
                  }}
                  style={{ cursor: "pointer" }}
                  className="outline-none focus-visible:opacity-95"
                >
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={8}
                    fill={selected ? "var(--color-paper)" : "var(--color-paper)"}
                    stroke={stroke}
                    strokeWidth={selected ? 2.5 : isService ? 1.8 : 1.3}
                    strokeDasharray={node.external ? "6 4" : undefined}
                  />

                  {isService ? (
                    <>
                      <text x={x + 12} y={y + 22} fontSize={13} fontWeight={600} fill="var(--color-ink)">
                        {clipText(node.label, 22)}
                      </text>
                      {node.image ? (
                        <text x={x + 12} y={y + 40} fontSize={11} fontFamily="monospace" fill="var(--color-ink-2)">
                          {clipText(node.image, 30)}
                        </text>
                      ) : null}
                      {st && node.state ? (
                        <text x={x + 12} y={y + 62} fontSize={11} fontWeight={500} fill={st.color}>
                          {`${st.symbol} ${labels.stateLabel(node.state)}${node.replicas ? ` · ${node.replicas.running}/${node.replicas.desired}` : ""}`}
                        </text>
                      ) : null}
                      {df && node.status ? (
                        <text x={x + 12} y={y + 79} fontSize={10.5} fontWeight={600} fill={df.color}>
                          {`${df.symbol} ${clipText(labels.statusLabel(node.status), 30)}`}
                        </text>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <text x={x + 12} y={y + 22} fontSize={10.5} fontWeight={600} fill="var(--color-ink-2)">
                        {`${labels.kindLabel(node.kind).toUpperCase()}${node.external ? ` · ${labels.externalTag}` : ""}`}
                      </text>
                      <text x={x + 12} y={y + 42} fontSize={12.5} fontWeight={500} fontFamily="monospace" fill="var(--color-ink)">
                        {clipText(node.label, 24)}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
