/**
 * TUI renderer for the Docker Swarm stack topology map panel
 * (spec 0089, T029, AC-011 to AC-013).
 *
 * Uses only theme tokens (no literal colors) and renders each service box with
 * replicas, state (symbol + color + word), diff badge and linked resources
 * (ports, networks, volumes, secrets, configs, noting external resources),
 * followed by the file-vs-Swarm differences list.
 */
import { StyledText, TextRenderable, bold, fg, t, type CliRenderer } from "@opentui/core";
import type { StackGraph, StackGraphNode } from "../docker/stack-graph.ts";
import type { Theme } from "../core/tui/theme.ts";
import { tr, type TextKey } from "./i18n.ts";

function stateBadge(theme: Theme, state: StackGraphNode["state"]): { symbol: string; word: string; color: Theme["text"] } {
  if (state === "running") return { symbol: "●", word: tr("dk.stack.status.running"), color: theme.ok };
  if (state === "degraded") return { symbol: "◐", word: "degraded", color: theme.warn };
  return { symbol: "○", word: tr("dk.stack.status.stopped"), color: theme.textDim };
}

function statusBadge(theme: Theme, status: StackGraphNode["status"]): { symbol: string; word: string; color: Theme["text"] } | null {
  if (!status || status === "ok") return null;
  const key = `dk.stack.mapStatus.${status}` as TextKey;
  if (status === "diferente") return { symbol: "!", word: tr(key), color: theme.warn };
  if (status === "so-no-arquivo") return { symbol: "+", word: tr(key), color: theme.accent };
  return { symbol: "−", word: tr(key), color: theme.error };
}

function makeLine(renderer: CliRenderer, theme: Theme): TextRenderable {
  return new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", flexShrink: 0, height: 1 });
}

/**
 * Produces TUI `TextRenderable` lines representing the layered stack map and
 * its file-vs-Swarm differences, ready to be added into a `ScrollBoxRenderable`.
 */
export function renderStackMapLines(
  renderer: CliRenderer,
  theme: Theme,
  graph: StackGraph,
  maxWidth: number,
): TextRenderable[] {
  const out: TextRenderable[] = [];
  const dim = fg(theme.textDim);
  const strong = fg(theme.textStrong);
  const accent = fg(theme.accent);
  const extTag = tr("dk.stack.mapExternal");
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  const pushText = (chunks: unknown[]) => {
    const row = makeLine(renderer, theme);
    row.content = new StyledText(chunks as never);
    out.push(row);
  };

  if (!graph.source) {
    pushText([fg(theme.warn)(`! ${tr("dk.stack.mapNoSource")}`)]);
  }

  const services = graph.nodes.filter((n) => n.kind === "service").sort((a, b) => a.label.localeCompare(b.label));
  if (!services.length) {
    pushText([dim(`  ${tr("dk.stack.noServices")}`)]);
  } else {
    const innerWidth = Math.max(30, Math.min(72, maxWidth - 6));
    for (const svc of services) {
      const st = stateBadge(theme, svc.state);
      const df = statusBadge(theme, svc.status);
      const reps = svc.replicas ? `${svc.replicas.running}/${svc.replicas.desired}` : "-";
      const top = `┌─ ${svc.label} `.padEnd(innerWidth - 1, "─") + "┐";
      pushText([accent(top)]);

      const infoParts: unknown[] = [
        accent("│ "),
        fg(st.color)(`${st.symbol} ${st.word}`),
        dim(` · ${reps}`),
      ];
      if (svc.image) infoParts.push(dim(` · ${svc.image}`));
      if (df) infoParts.push(fg(df.color)(`  [${df.symbol} ${df.word}]`));
      pushText(infoParts);

      const edges = graph.edges.filter((e) => e.from === svc.id);
      if (edges.length) {
        const grouped: Record<string, string[]> = {};
        for (const edge of edges) {
          const target = nodeById.get(edge.to);
          if (!target) continue;
          const label = target.external ? `${target.label} (${extTag})` : target.label;
          (grouped[edge.kind] ??= []).push(label);
        }
        for (const [kind, items] of Object.entries(grouped)) {
          pushText([
            accent("│   "),
            dim(`└─ ${kind}: `),
            strong(items.join(", ")),
          ]);
        }
      }
      pushText([accent(`└${"─".repeat(Math.max(10, innerWidth - 2))}┘`)]);
    }
  }

  // Differences section
  const sep = makeLine(renderer, theme);
  sep.content = t`${bold(strong(tr("dk.stack.mapDiffTitle")))}`;
  out.push(sep);

  if (!graph.diff.length) {
    pushText([fg(theme.ok)(`✓ ${tr("dk.stack.mapDiffNone")}`)]);
  } else {
    for (const d of graph.diff) {
      const df = statusBadge(theme, d.status);
      const details: string[] = [];
      if (d.fileImage || d.swarmImage) {
        details.push(`file=${d.fileImage ?? "-"} swarm=${d.swarmImage ?? "-"}`);
      }
      if (d.fileReplicas !== undefined || d.swarmReplicas !== undefined) {
        details.push(`rep:${d.fileReplicas ?? "-"}→${d.swarmReplicas ?? "-"}`);
      }
      pushText([
        fg(df?.color ?? theme.warn)(`${df?.symbol ?? "!"} ${d.service}`),
        dim(` (${df?.word ?? d.status})`),
        ...(details.length ? [dim(` · ${details.join(" · ")}`)] : []),
      ]);
    }
  }

  return out;
}
