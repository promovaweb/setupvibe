/**
 * Helpers for Docker Swarm stack workflows in the TUI (spec 0088 + 0089, T029).
 *
 * Keeps temporary file creation (`0700` dir / `0600` file), external terminal
 * editor launching (`$VISUAL`, `$EDITOR`, `nano`, `vi`), JSON envelope parsing
 * for stack commands (detail, candidates, graph, deploy/remove plans), and
 * starter YAML template isolated from the main TUI rendering loop.
 */
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CliRenderer } from "@opentui/core";
import type { StackGraph } from "../docker/stack-graph.ts";
import type { StackCandidatesResult } from "../docker/stack-sources.ts";
import { STACK_NAME_PATTERN, type DeployPlan, type RemovePlan, type StackDetail } from "../docker/stacks.ts";

/** Starter Compose YAML used when creating a new stack from the TUI. */
export const TUI_NEW_STACK_TEMPLATE = `services:
  web:
    image: nginx:alpine
    ports:
      - target: 80
        published: 8080
        protocol: tcp
        mode: ingress
    deploy:
      replicas: 1
`;

export { STACK_NAME_PATTERN };

export interface TempStackFile {
  dir: string;
  file: string;
  cleanup(): void;
}

/** Creates a `0700` temp directory and a `0600` YAML file inside it. */
export function createTempStackFile(name: string, yaml: string): TempStackFile {
  const dir = mkdtempSync(join(tmpdir(), `sv-stack-${name}-`));
  chmodSync(dir, 0o700);
  const file = join(dir, "stack.yml");
  writeFileSync(file, yaml, { encoding: "utf8", mode: 0o600 });
  chmodSync(file, 0o600);
  return {
    dir,
    file,
    cleanup: () => {
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        // Best-effort cleanup.
      }
    },
  };
}

/** Picks the terminal editor from `$VISUAL`, `$EDITOR`, `nano` or `vi`. */
export function resolveTerminalEditor(env: Record<string, string | undefined> = process.env): string {
  const visual = env.VISUAL?.trim();
  if (visual) return visual;
  const editor = env.EDITOR?.trim();
  if (editor) return editor;
  if (typeof Bun !== "undefined" && typeof Bun.which === "function" && Bun.which("nano")) return "nano";
  return "vi";
}

export interface EditorLaunchResult {
  ok: boolean;
  exitCode: number;
  error?: string;
}

/** Default terminal editor launcher: suspends the TUI, runs the editor, and resumes. */
export async function launchTerminalEditor(filePath: string, renderer: CliRenderer): Promise<EditorLaunchResult> {
  const editor = resolveTerminalEditor();
  const r = renderer as CliRenderer & { suspend?: () => void; resume?: () => void };
  try {
    r.suspend?.();
    const proc = Bun.spawnSync([editor, filePath], {
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    });
    return { ok: proc.exitCode === 0, exitCode: proc.exitCode ?? 1 };
  } catch (err) {
    return { ok: false, exitCode: 1, error: err instanceof Error ? err.message : String(err) };
  } finally {
    r.resume?.();
  }
}

/** Parses the last JSON envelope from command stdout. */
export function parseLastEnvelope(out: string): { ok?: boolean; data?: any; error?: { code?: number; message?: string; details?: Record<string, unknown> } } | undefined {
  const lines = out.trim().split("\n").filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(lines[i]!);
      if (parsed && typeof parsed === "object" && "ok" in parsed) return parsed;
    } catch {
      // Skip non-JSON lines (e.g. NDJSON events or plain text).
    }
  }
  return undefined;
}

export function extractStackDetail(out: string): StackDetail | undefined {
  const env = parseLastEnvelope(out);
  if (env?.ok && env.data && typeof env.data === "object") return env.data as StackDetail;
  return undefined;
}

export function extractStackCandidates(out: string): StackCandidatesResult | undefined {
  const env = parseLastEnvelope(out);
  if (env?.ok && env.data && typeof env.data === "object" && Array.isArray(env.data.stacks)) {
    return env.data as StackCandidatesResult;
  }
  return undefined;
}

export function extractStackGraph(out: string): StackGraph | undefined {
  const env = parseLastEnvelope(out);
  if (env?.ok && env.data && typeof env.data === "object" && Array.isArray(env.data.nodes)) {
    return env.data as StackGraph;
  }
  return undefined;
}

export function extractDeployPlan(out: string): DeployPlan | undefined {
  const env = parseLastEnvelope(out);
  if (env?.ok && env.data?.plan && typeof env.data.plan === "object") return env.data.plan as DeployPlan;
  return undefined;
}

export function extractRemovePlan(out: string): RemovePlan | undefined {
  const env = parseLastEnvelope(out);
  if (env?.ok && env.data?.plan && typeof env.data.plan === "object") return env.data.plan as RemovePlan;
  return undefined;
}
