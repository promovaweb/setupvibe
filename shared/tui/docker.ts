/**
 * Docker module of the TUI (spec 0034, FR-014), the same data and actions
 * as the Docker module of the web.
 *
 *   ┌ ◈  Docker · Containers ────────────────────────────────────────┐
 *   │ [Containers 2]  Services 1  Networks 3  Volumes 4  Images 9     │
 *   │ ID            NAME      IMAGE     STATE      STATUS   PORTS …   │
 *   │ ▶ a1b2c3d4e5f6 web-1    nginx     ● running  Up 2 h   8080→80   │
 *   └─────────────────────────────────────────────────────────────────┘
 *   ┌ Details / Plan ─────────────────────────────────────────────────┐
 *   │ the selected item, or the steps of the plan waiting for the key │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * `Tab` switches the collection, `j`/`k` move, `u` reads again. On
 * containers `s` stops, `S` starts and `R` restarts; `x` removes the
 * selected container, image, volume or network. The first press builds the
 * plan with `--dry-run`; the second press of the same key runs it; any
 * other key cancels. Actions run the `docker` commands in a subprocess, so
 * the TUI, the web and the CLI share one code path. The collections are read
 * again every 5 s while the module is open, like the `docker` channel of
 * the web. With the Docker access of the service off the module shows the
 * warning of the web and never opens the socket. The Swarm collections
 * (Nodes, Secrets and Configs), the join panel, who uses a network or a
 * volume and the forms of creation come from `docker-swarm.ts` (spec 0114).
 * `H` opens the log history saved by the service, from
 * `docker-log-history.ts` (spec 0115).
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, bg, bold, fg, t, type CliRenderer } from "@opentui/core";
import { selfArgv } from "../commands/auto.ts";
import { DOCKER_COLLECTIONS, dockerAccessAllowed, dockerSocketPath, portText, readDocker, type DockerCollection } from "../commands/docker.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { MAX_LOG_TAIL, openDockerLogStream, type LogLine, type LogTargetKind, type ReadLogsOptions } from "../docker/logs.ts";
import type { StackGraph } from "../docker/stack-graph.ts";
import type { StackCandidate } from "../docker/stack-sources.ts";
import type { DeployPlan, RemovePlan, StackDetail } from "../docker/stacks.ts";
import { DockerClient } from "../service/sources/docker.ts";
import { formatBytes } from "../tailscale/status.ts";
import { renderStackMapLines } from "./docker-stack-map.ts";
import {
  createTempStackFile,
  extractDeployPlan,
  extractRemovePlan,
  extractStackCandidates,
  extractStackDetail,
  extractStackGraph,
  launchTerminalEditor,
  parseLastEnvelope,
  STACK_NAME_PATTERN,
  TUI_NEW_STACK_TEMPLATE,
  type EditorLaunchResult,
  type TempStackFile,
} from "./docker-stacks.ts";
import { setDockerAccess, setDockerCounts, type DockerCounts } from "./docker-summary.ts";
import { createHistoryPart } from "./docker-log-history.ts";
import { createSwarmPart, isSwarmCollection, readSwarmCollection, SWARM_COLLECTIONS, SWARM_PRIORITY, swarmCells, swarmCellMark, swarmColumns, type SwarmCollection, type SwarmEntry, type SwarmParts, type SwarmRead } from "./docker-swarm.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit, planFromEnvelope } from "./model.ts";

type Row = Record<string, any>;

/** Runs the CLI of this edition in a subprocess: exit code and stdout. `input`, the value of a secret or a config, goes only to its stdin. */
async function runCli(args: string[], input?: string): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: input === undefined ? "ignore" : new Blob([input]), stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

export type TuiDockerCollection = DockerCollection | "stacks" | SwarmCollection;
export const TUI_DOCKER_COLLECTIONS: readonly TuiDockerCollection[] = ["containers", "services", "stacks", "networks", "volumes", "images", ...SWARM_COLLECTIONS];

/** Replaceable parts of the module, for tests: the access switch, the reads, the CLI, live logs and external editor. */
export const dockerTuiDeps = {
  access: (): boolean => dockerAccessAllowed(),
  read: async (collection: TuiDockerCollection): Promise<Row[]> => {
    if (collection === "stacks") {
      const { code, out } = await dockerTuiDeps.run(["docker", "stacks", "--json"]);
      const env = parseLastEnvelope(out);
      if (code === 0 && env?.ok && Array.isArray(env.data)) return env.data as Row[];
      const errCode = env?.error?.details?.code;
      if (errCode === "swarm_inactive") throw new AppError(ExitCode.NETWORK_OR_API, "swarm_inactive");
      throw new AppError(ExitCode.NETWORK_OR_API, env?.error?.message ?? (out.trim() || "Failed to read stacks."));
    }
    return readDocker(collection as DockerCollection);
  },
  run: runCli as (args: string[], input?: string) => Promise<{ code: number; out: string }>,
  /** Nodes, secrets or configs, or why this machine cannot read them; through `run`. */
  readSwarm: (collection: SwarmCollection): Promise<SwarmRead> => readSwarmCollection((args, input) => dockerTuiDeps.run(args, input), collection),
  openLogs: (kind: LogTargetKind, ref: string, options?: ReadLogsOptions): Promise<{ lines: AsyncGenerator<LogLine>; close(): void }> =>
    openDockerLogStream(new DockerClient(dockerSocketPath()), kind, ref, options),
  editFile: (filePath: string, renderer: CliRenderer): Promise<EditorLaunchResult> => launchTerminalEditor(filePath, renderer),
};

// The Home card reads the access switch through the summary module.
setDockerAccess(() => dockerTuiDeps.access());

type Verb = "stop" | "start" | "restart" | "remove" | "scale" | "deploy";
const KIND: Record<TuiDockerCollection, "container" | "service" | "stack" | "image" | "volume" | "network" | "node" | "secret" | "config"> = {
  nodes: "node",
  secrets: "secret",
  configs: "config",
  containers: "container",
  services: "service",
  stacks: "stack",
  images: "image",
  volumes: "volume",
  networks: "network",
};

interface StackDetailState {
  name: string;
  loading: boolean;
  detail?: StackDetail;
  error?: string;
  serviceRow: number;
  showMap: boolean;
  mapLoading: boolean;
  graph?: StackGraph;
  mapError?: string;
}

interface StackSourcesItem {
  name: string;
  initiallyManaged: boolean;
  managed: boolean;
  initialPath: string | null;
  selectedPath: string;
  candidates: StackCandidate[];
}

interface StackSourcesState {
  loading: boolean;
  error?: string;
  partial: boolean;
  items: StackSourcesItem[];
  row: number;
  pickingCandidates: boolean;
  candidateRow: number;
  enteringOtherPath: boolean;
  plan?: Array<{ name: string; action: "adopt" | "release"; file?: string }>;
  applying?: { done: number; total: number };
}

interface StackDeployState {
  name: string;
  prune: boolean;
  steps: string[];
  warnings: string[];
  plan?: DeployPlan;
}

interface StackRemoveState {
  name: string;
  deleteFile: boolean;
  steps: string[];
  warnings: string[];
  plan?: RemovePlan;
}

interface LogsState {
  id: number;
  kind: LogTargetKind;
  ref: string;
  name: string;
  lines: LogLine[];
  pending: LogLine[];
  paused: boolean;
  filter: string;
  filtering: boolean;
  loading: boolean;
  ended: boolean;
  error?: string;
  close?: () => void;
  scrollOffset: number;
}

/** Appends lines into a ring buffer capped at `MAX_LOG_TAIL` (5000). */
function appendCapped(buffer: LogLine[], incoming: LogLine | readonly LogLine[]): void {
  if (Array.isArray(incoming)) buffer.push(...incoming);
  else buffer.push(incoming as LogLine);
  if (buffer.length > MAX_LOG_TAIL) buffer.splice(0, buffer.length - MAX_LOG_TAIL);
}

/** Matches a log line against a case-insensitive substring filter. */
function matchesFilter(entry: LogLine, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  if (entry.line.toLowerCase().includes(needle)) return true;
  if (entry.task && entry.task.toLowerCase().includes(needle)) return true;
  if (entry.node && entry.node.toLowerCase().includes(needle)) return true;
  return false;
}

/** Target of an action on a row: the container or network id, the volume or stack name, the first tag or id of an image. */
function target(collection: TuiDockerCollection, row: Row): string {
  if (collection === "volumes" || collection === "stacks") return String(row.name);
  if (collection === "images") return (row.tags as string[] | undefined)?.[0] ?? String(row.id);
  return String(row.id);
}

/** Name of a row as the plan and the result show it. */
function label(collection: TuiDockerCollection, row: Row): string {
  if (collection === "images") return (row.tags as string[] | undefined)?.[0] ?? String(row.id).replace(/^sha256:/, "").slice(0, 12);
  return String(row.name ?? row.id);
}

/** Symbol, color and word of a container state. */
function stateMark(theme: Theme, state: string): { text: string; color: Theme["text"] } {
  if (state === "running") return { text: `● ${state}`, color: theme.ok };
  if (state === "paused" || state === "restarting") return { text: `◐ ${state}`, color: theme.warn };
  if (state === "dead") return { text: `✗ ${state}`, color: theme.error };
  return { text: `○ ${state || "-"}`, color: theme.textDim };
}

/** A table cell: truncated with … so two spaces always separate it from the next column. */
const cell = (text: string, width: number) => fit(fit(text, width - 2), width);
const day = (iso: unknown) => (typeof iso === "string" ? iso.slice(0, 10) : "-");
const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

/** Column headers and cells of each collection: the columns of FR-011, the same as the web. */
function columns(collection: TuiDockerCollection): Array<[string, number]> {
  const h = (key: TextKey) => tr(key).toLocaleUpperCase();
  if (isSwarmCollection(collection)) return swarmColumns(collection);
  switch (collection) {
    case "containers":
      return [["ID", 14], [h("dk.col.name"), 24], [h("dk.col.image"), 26], [h("dk.col.state"), 14], [h("dk.col.status"), 22], [h("dk.col.ports"), 20], ["CPU", 8], [h("dk.col.memory"), 11], [h("dk.col.created"), 11]];
    case "services":
      return [[h("dk.col.name"), 30], [h("dk.col.mode"), 14], [h("dk.col.replicas"), 10], [h("dk.col.image"), 60]];
    case "stacks":
      return [["ID", 22], [h("dk.col.state"), 14], [h("dk.col.services"), 10], [h("dk.col.replicas"), 12], [h("dk.col.origin"), 14], [h("dk.col.updated"), 12]];
    case "networks":
      return [["ID", 14], [h("dk.col.name"), 30], [h("dk.col.driver"), 12], [h("dk.col.scope"), 10], [h("dk.col.containers"), 12]];
    case "volumes":
      return [[h("dk.col.name"), 36], [h("dk.col.driver"), 10], [h("dk.col.mountpoint"), 50], [h("dk.col.size"), 12], [h("dk.col.measured"), 20]];
    case "images":
      return [["ID", 14], [h("dk.col.tags"), 46], [h("dk.col.size"), 11], [h("dk.col.created"), 12], [h("dk.col.inUse"), 8]];
  }
}

function cells(collection: TuiDockerCollection, row: Row): string[] {
  if (isSwarmCollection(collection)) return swarmCells(collection, row);
  switch (collection) {
    case "containers":
      return [String(row.short_id ?? String(row.id).slice(0, 12)), String(row.name), String(row.image), "", String(row.status ?? ""), portText(row.ports) || "-", typeof row.cpu_percent === "number" ? `${row.cpu_percent.toFixed(1)}%` : "-", typeof row.mem_bytes === "number" ? formatBytes(row.mem_bytes) : "-", day(row.created)];
    case "services":
      return [String(row.name), dash(row.mode), dash(row.replicas), dash(row.image)];
    case "stacks": {
      const originKey =
        row.origin === "adopted"
          ? "dk.stack.origin.adopted"
          : row.origin === "portainer"
            ? "dk.stack.origin.portainer"
            : row.origin === "setupvibe"
              ? "dk.stack.origin.setupvibe"
              : "dk.stack.origin.none";
      const statusKey = row.status === "running" ? "dk.stack.status.running" : "dk.stack.status.stopped";
      return [
        String(row.name),
        tr(statusKey),
        String(row.services ?? 0),
        `${row.runningReplicas ?? 0}/${row.desiredReplicas ?? 0}`,
        tr(originKey),
        day(row.updatedAt),
      ];
    }
    case "networks":
      return [String(row.id).slice(0, 12), String(row.name), dash(row.driver), dash(row.scope), String(row.containers ?? 0)];
    case "volumes":
      return [String(row.name), dash(row.driver), dash(row.mountpoint), typeof row.size_bytes === "number" ? formatBytes(row.size_bytes) : tr("dk.measuring"), row.size_measured_at ? String(row.size_measured_at).slice(0, 16).replace("T", " ") : "-"];
    case "images":
      return [String(row.id).replace(/^sha256:/, "").slice(0, 12), (row.tags as string[]).join(", ") || "<none>", formatBytes(Number(row.size_bytes ?? 0)), day(row.created), String(row.in_use ?? 0)];
  }
}

/** Priority of the columns of each collection: the first ones stay on an 80-column terminal. */
const PRIORITY: Record<TuiDockerCollection, number[]> = {
  containers: [0, 1, 3, 2, 4, 5, 6, 7, 8],
  services: [0, 2, 1, 3],
  stacks: [0, 1, 2, 3, 4, 5],
  networks: [1, 2, 4, 3, 0],
  volumes: [0, 3, 1, 4, 2],
  images: [1, 2, 4, 0, 3],
  ...SWARM_PRIORITY,
};

/** Name of a collection in the chips and the title. */
const collectionName = (c: TuiDockerCollection) => tr(isSwarmCollection(c) ? (`dks.${c}` as TextKey) : (`dk.${c}` as TextKey));

/** Indexes of the columns that fit `width`, in their table order. */
function visibleColumns(collection: TuiDockerCollection, all: Array<[string, number]>, width: number): number[] {
  const keep: number[] = [];
  let used = 0;
  for (const c of PRIORITY[collection]) {
    if (keep.length && used + all[c]![1] > width) continue;
    keep.push(c);
    used += all[c]![1];
  }
  return keep.sort((a, b) => a - b);
}

function line(renderer: CliRenderer, theme: Theme, height?: number): TextRenderable {
  return new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", flexShrink: 0, ...(height ? { height } : {}) });
}

export function createDockerScreen(): Screen {
  let collection: TuiDockerCollection = "containers";
  const rows = new Map<TuiDockerCollection, Row[]>();
  let stacksSwarmInactive = false;
  let row = 0;
  let visible = false;
  let loading = false;
  /** Why the collections are not shown: access off, Docker missing or a failed read. */
  let blocked: { kind: "off" | "missing" | "failed"; message?: string } | undefined;
  let pending: { key: string; verb: Verb; args: string[]; name: string; steps: string[] } | undefined;
  let scalePrompt: { ref: string; name: string; initial: string } | undefined;
  let newStackPrompt = false;
  let stackDetail: StackDetailState | undefined;
  let stackSources: StackSourcesState | undefined;
  let stackDeploy: StackDeployState | undefined;
  let stackRemove: StackRemoveState | undefined;
  let retryEdit: { name: string; temp: TempStackFile; baseSha256?: string } | undefined;
  let conflictReload: { name: string } | undefined;
  let logsState: LogsState | undefined;
  let logsSeq = 0;
  let busy = false;
  let message: { text: string; level: "info" | "ok" | "error" } | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let request = 0;
  let screenCtx: ScreenContext | undefined;
  let activeEditor: InputRenderable | undefined;
  let refresh = () => {};
  const current = (): Row | undefined => rows.get(collection)?.[row];
  /** Last read of each Swarm collection, with the reason when this machine is not a manager. */
  const swarmEntries = new Map<SwarmCollection, SwarmEntry>();
  let parts: SwarmParts | undefined;
  const swarm = createSwarmPart({
    run: (args, input) => dockerTuiDeps.run(args, input),
    context: () => (screenCtx ? { renderer: screenCtx.renderer, theme: screenCtx.theme } : undefined),
    entry: (c) => swarmEntries.get(c),
    refresh: () => {
      if (visible) refresh();
    },
    reload: () => load(),
    refreshKeys: () => screenCtx?.refreshKeys?.(),
  });
  /** The log history of the service (spec 0115): its own screen inside the module. */
  const history = createHistoryPart({
    run: (args, input) => dockerTuiDeps.run(args, input),
    access: () => dockerTuiDeps.access(),
    context: () => (screenCtx ? { renderer: screenCtx.renderer, theme: screenCtx.theme } : undefined),
    refresh: () => {
      if (visible) refresh();
    },
    refreshKeys: () => screenCtx?.refreshKeys?.(),
  });

  /** The Swarm collections are read apart: a slow or refused read never holds the others. */
  const loadSwarm = (id: number) => {
    for (const c of SWARM_COLLECTIONS) {
      swarmEntries.set(c, { ...swarmEntries.get(c), loading: true });
      void dockerTuiDeps.readSwarm(c).then(
        (read) => {
          if (id !== request) return;
          swarmEntries.set(c, { read });
          if (read.available) rows.set(c, read.rows);
          else rows.delete(c);
          swarm.stale();
          if (collection === c) row = Math.min(row, Math.max(0, read.rows.length - 1));
          if (visible) refresh();
        },
        (e: unknown) => {
          if (id !== request) return;
          swarmEntries.set(c, { error: e instanceof Error ? e.message : String(e) });
          rows.delete(c);
          if (visible) refresh();
        },
      );
    }
  };

  const clearRetryEdit = () => {
    if (!retryEdit) return;
    retryEdit.temp.cleanup();
    retryEdit = undefined;
  };

  const closeEditor = () => {
    if (!activeEditor) return;
    activeEditor.blur();
    activeEditor = undefined;
  };

  const closeLogs = () => {
    if (!logsState) return;
    closeEditor();
    logsState.close?.();
    logsState = undefined;
    screenCtx?.refreshKeys?.();
  };

  const load = () => {
    const id = ++request;
    if (!dockerTuiDeps.access()) {
      blocked = { kind: "off" };
      rows.clear();
      refresh();
      return;
    }
    loading = !rows.size;
    refresh();
    loadSwarm(id);
    void Promise.all(
      TUI_DOCKER_COLLECTIONS.filter((c) => !isSwarmCollection(c)).map(async (c) => {
        if (c === "stacks") {
          try {
            const list = await dockerTuiDeps.read(c);
            stacksSwarmInactive = false;
            return [c, list] as const;
          } catch (err) {
            if (err instanceof Error && err.message.includes("swarm_inactive")) {
              stacksSwarmInactive = true;
              return [c, [] as Row[]] as const;
            }
            // Non-fatal for the other 5 collections; stacks tab shows empty/error.
            return [c, [] as Row[]] as const;
          }
        }
        return [c, await dockerTuiDeps.read(c)] as const;
      }),
    ).then(
      (read) => {
        if (id !== request) return;
        for (const [c, list] of read) rows.set(c, list);
        setDockerCounts(
          Object.fromEntries(DOCKER_COLLECTIONS.map((c) => [c, rows.get(c)?.length ?? 0])) as DockerCounts,
          (rows.get("containers") ?? []).filter((c) => c.state === "running").length,
        );
        blocked = undefined;
        loading = false;
        row = Math.min(row, Math.max(0, (rows.get(collection)?.length ?? 1) - 1));
        if (visible) refresh();
      },
      (e: unknown) => {
        if (id !== request) return;
        loading = false;
        rows.clear();
        const code = e instanceof AppError ? e.code : undefined;
        blocked = code === ExitCode.PERMISSION && (e as Error).message.startsWith("Docker access is off") ? { kind: "off" } : code === ExitCode.NOT_FOUND ? { kind: "missing" } : { kind: "failed", message: e instanceof Error ? e.message : String(e) };
        if (visible) refresh();
      },
    );
  };

  const say = (text: string, level: "info" | "ok" | "error" = "info") => {
    message = { text, level };
    refresh();
  };

  const planOrRun = (key: string, verb: Verb, args: string[], name: string) => {
    const verbText = tr(`dk.verb.${verb}` as TextKey);
    busy = true;
    if (!(pending && pending.key === key && pending.args.join(" ") === args.join(" "))) {
      // First press: the plan of --dry-run, then wait for the same key.
      pending = undefined;
      say(tr("dk.planning"));
      void dockerTuiDeps.run([...args, "--dry-run", "--json"]).then(({ code, out }) => {
        busy = false;
        if (code !== 0) return say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
        pending = { key, verb, args, name, steps: planFromEnvelope(out) };
        say(tr("dk.planHint", { key, verb: verbText }));
      });
      return;
    }
    pending = undefined;
    say(tr("dk.running", { verb: verbText, name }));
    void dockerTuiDeps.run([...args, "--json"]).then(({ code, out }) => {
      busy = false;
      if (code === 0) say(`✓ ${tr("dk.done", { verb: verbText, name })}`, "ok");
      else say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
      load();
    });
  };

  const openLogsFor = (kind: LogTargetKind, ref: string, name: string) => {
    pending = undefined;
    scalePrompt = undefined;
    newStackPrompt = false;
    stackDeploy = undefined;
    stackRemove = undefined;
    closeEditor();
    const id = ++logsSeq;
    const state: LogsState = {
      id,
      kind,
      ref,
      name,
      lines: [],
      pending: [],
      paused: false,
      filter: "",
      filtering: false,
      loading: true,
      ended: false,
      scrollOffset: 0,
    };
    logsState = state;
    screenCtx?.refreshKeys?.();
    refresh();
    void (async () => {
      try {
        const handle = await dockerTuiDeps.openLogs(kind, ref, { tail: 200, timestamps: true });
        if (logsState?.id !== id) {
          handle.close();
          return;
        }
        state.close = handle.close;
        state.loading = false;
        refresh();
        for await (const entry of handle.lines) {
          if (logsState?.id !== id) break;
          if (state.paused) appendCapped(state.pending, entry);
          else appendCapped(state.lines, entry);
          refresh();
        }
        if (logsState?.id === id) {
          state.ended = true;
          state.loading = false;
          refresh();
        }
      } catch (error) {
        if (logsState?.id !== id) return;
        state.loading = false;
        state.error = error instanceof Error ? error.message : String(error);
        refresh();
      }
    })();
  };

  const openLogs = () => {
    if (busy || blocked || loading) return;
    if (stackDetail) {
      const svc = stackDetail.detail?.services[stackDetail.serviceRow];
      if (!svc) return say(tr("dk.stack.noServices"));
      openLogsFor("service", svc.id, svc.name);
      return;
    }
    if (collection !== "containers" && collection !== "services") return say(tr("dk.logsOnly"));
    const item = current();
    if (!item) return say(tr("dk.empty"));
    const kind: LogTargetKind = collection === "services" ? "service" : "container";
    openLogsFor(kind, target(collection, item), label(collection, item));
  };

  const openStackDetail = (name: string) => {
    if (busy || blocked || loading) return;
    pending = undefined;
    stackSources = undefined;
    stackDeploy = undefined;
    stackRemove = undefined;
    newStackPrompt = false;
    closeEditor();
    stackDetail = { name, loading: true, serviceRow: 0, showMap: false, mapLoading: false };
    screenCtx?.refreshKeys?.();
    refresh();
    void dockerTuiDeps.run(["docker", "stack", "show", name, "--json"]).then(({ code, out }) => {
      if (!stackDetail || stackDetail.name !== name) return;
      stackDetail.loading = false;
      if (code === 0) {
        const parsed = extractStackDetail(out);
        if (parsed) stackDetail.detail = parsed;
        else stackDetail.error = errorText(out) || tr("dk.failedRead");
      } else {
        stackDetail.error = errorText(out) || tr("dk.failedRead");
      }
      refresh();
    });
  };

  const toggleStackMap = () => {
    if (!stackDetail || busy) return;
    stackDetail.showMap = !stackDetail.showMap;
    if (stackDetail.showMap && !stackDetail.graph && !stackDetail.mapLoading) {
      const targetName = stackDetail.name;
      stackDetail.mapLoading = true;
      stackDetail.mapError = undefined;
      refresh();
      void dockerTuiDeps.run(["docker", "stack", "graph", targetName, "--json"]).then(({ code, out }) => {
        if (!stackDetail || stackDetail.name !== targetName) return;
        stackDetail.mapLoading = false;
        if (code === 0) {
          const parsed = extractStackGraph(out);
          if (parsed) stackDetail.graph = parsed;
          else stackDetail.mapError = errorText(out) || tr("dk.failedRead");
        } else {
          stackDetail.mapError = errorText(out) || tr("dk.failedRead");
        }
        refresh();
      });
      return;
    }
    refresh();
  };

  const openStackSources = () => {
    if (busy || blocked || loading) return;
    pending = undefined;
    stackDetail = undefined;
    stackDeploy = undefined;
    stackRemove = undefined;
    newStackPrompt = false;
    closeEditor();
    stackSources = {
      loading: true,
      partial: false,
      items: [],
      row: 0,
      pickingCandidates: false,
      candidateRow: 0,
      enteringOtherPath: false,
    };
    screenCtx?.refreshKeys?.();
    refresh();
    void dockerTuiDeps.run(["docker", "stack", "candidates", "--json"]).then(({ code, out }) => {
      if (!stackSources) return;
      stackSources.loading = false;
      if (code === 0) {
        const parsed = extractStackCandidates(out);
        if (parsed) {
          stackSources.partial = parsed.partial;
          stackSources.items = parsed.stacks.map((s) => ({
            name: s.name,
            initiallyManaged: s.managed,
            managed: s.managed,
            initialPath: s.sourcePath,
            selectedPath: s.sourcePath ?? s.candidates[0]?.path ?? "",
            candidates: s.candidates,
          }));
        } else {
          stackSources.error = errorText(out) || tr("dk.failedRead");
        }
      } else {
        stackSources.error = errorText(out) || tr("dk.failedRead");
      }
      refresh();
    });
  };

  const computeSourcesPlan = (state: StackSourcesState): Array<{ name: string; action: "adopt" | "release"; file?: string }> | null => {
    const plan: Array<{ name: string; action: "adopt" | "release"; file?: string }> = [];
    for (const item of state.items) {
      if (item.managed && (!item.initiallyManaged || (item.selectedPath && item.selectedPath !== item.initialPath))) {
        if (!item.selectedPath.trim()) {
          say(tr("dk.stack.sourcesNeedPath", { name: item.name }), "error");
          return null;
        }
        plan.push({ name: item.name, action: "adopt", file: item.selectedPath.trim() });
      } else if (!item.managed && item.initiallyManaged) {
        plan.push({ name: item.name, action: "release" });
      }
    }
    return plan;
  };

  const executeSourcesPlan = (state: StackSourcesState, plan: Array<{ name: string; action: "adopt" | "release"; file?: string }>) => {
    busy = true;
    state.plan = undefined;
    state.applying = { done: 0, total: plan.length };
    say(tr("dk.stack.sourcesApplying", { done: 0, total: plan.length }));
    void (async () => {
      let okCount = 0;
      let failCount = 0;
      for (let i = 0; i < plan.length; i++) {
        const step = plan[i]!;
        const args =
          step.action === "adopt"
            ? ["docker", "stack", "adopt", step.name, "--file", step.file!, "--yes", "--json"]
            : ["docker", "stack", "release", step.name, "--yes", "--json"];
        const res = await dockerTuiDeps.run(args);
        if (res.code === 0) okCount += 1;
        else failCount += 1;
        if (stackSources) {
          stackSources.applying = { done: i + 1, total: plan.length };
          say(tr("dk.stack.sourcesApplying", { done: i + 1, total: plan.length }));
        }
      }
      busy = false;
      if (stackSources) stackSources.applying = undefined;
      say(
        `${failCount === 0 ? "✓" : "!"} ${tr("dk.stack.sourcesDone", { ok: okCount, fail: failCount })}`,
        failCount === 0 ? "ok" : "error",
      );
      stackSources = undefined;
      screenCtx?.refreshKeys?.();
      load();
    })();
  };

  const runStackEditFlow = (name: string, temp: TempStackFile, baseSha256?: string) => {
    const renderer = screenCtx?.renderer;
    if (!renderer) {
      temp.cleanup();
      return;
    }
    busy = true;
    void dockerTuiDeps.editFile(temp.file, renderer).then(async (edited) => {
      if (!edited.ok) {
        busy = false;
        temp.cleanup();
        return say(`✗ ${edited.error ?? `editor exited with ${edited.exitCode}`}`, "error");
      }
      const saveArgs = [
        "docker",
        "stack",
        "save",
        name,
        "--file",
        temp.file,
        ...(baseSha256 ? ["--base-sha256", baseSha256] : []),
        "--json",
      ];
      const { code, out } = await dockerTuiDeps.run(saveArgs);
      busy = false;
      if (code === 0) {
        temp.cleanup();
        clearRetryEdit();
        conflictReload = undefined;
        say(`✓ ${tr("dk.stack.saved", { name })}`, "ok");
        load();
        if (stackDetail && stackDetail.name === name) openStackDetail(name);
      } else {
        const env = parseLastEnvelope(out);
        const errCode = typeof env?.error?.details?.code === "string" ? env.error.details.code : undefined;
        if (errCode === "conflict") {
          temp.cleanup();
          clearRetryEdit();
          const currentSha = typeof env?.error?.details?.currentSha256 === "string" ? env.error.details.currentSha256.slice(0, 12) : "—";
          conflictReload = { name };
          say(`! ${tr("dk.stack.saveConflict", { sha: currentSha })}`, "error");
        } else {
          clearRetryEdit();
          conflictReload = undefined;
          retryEdit = { name, temp, baseSha256 };
          say(`✗ ${tr("dk.stack.saveInvalid", { message: errorText(out) })}`, "error");
        }
      }
    });
  };

  const startStackEdit = (name: string) => {
    if (busy || blocked || loading) return;
    if (conflictReload && conflictReload.name === name) {
      conflictReload = undefined;
    } else if (retryEdit && retryEdit.name === name) {
      const pendingTemp = retryEdit.temp;
      const pendingSha = retryEdit.baseSha256;
      retryEdit = undefined;
      runStackEditFlow(name, pendingTemp, pendingSha);
      return;
    }
    clearRetryEdit();
    busy = true;
    say(tr("dk.loading"));
    void (async () => {
      try {
        const shown = await dockerTuiDeps.run(["docker", "stack", "show", name, "--json"]);
        busy = false;
        const detail = shown.code === 0 ? extractStackDetail(shown.out) : undefined;
        if (detail?.source?.missing) {
          say(`! ${tr("dk.stack.sourceMissing", { path: detail.source.path })}`, "error");
          return;
        }
        if (detail?.file?.yaml) {
          const temp = createTempStackFile(name, detail.file.yaml);
          runStackEditFlow(name, temp, detail.file.sha256);
          return;
        }
        say(`! ${tr("dk.stack.noFile")}`, "error");
      } catch (err) {
        busy = false;
        say(`✗ ${err instanceof Error ? err.message : String(err)}`, "error");
      }
    })();
  };

  const planStackDeployAction = (name: string, prune: boolean) => {
    busy = true;
    say(tr("dk.planning"));
    const args = ["docker", "stack", "deploy", name, ...(prune ? ["--prune"] : []), "--dry-run", "--json"];
    void dockerTuiDeps.run(args).then(({ code, out }) => {
      busy = false;
      if (code !== 0) {
        stackDeploy = undefined;
        return say(`✗ ${tr("dk.failed", { verb: tr("dk.verb.deploy"), code, message: errorText(out) })}`, "error");
      }
      const plan = extractDeployPlan(out);
      const steps = planFromEnvelope(out);
      const warnings = plan?.warnings ?? [];
      stackDeploy = { name, prune, steps, warnings, plan };
      say(tr("dk.stack.deployHint", { prune: tr(prune ? "dk.stack.on" : "dk.stack.off") }));
    });
  };

  const runStackDeployAction = (state: StackDeployState) => {
    stackDeploy = undefined;
    busy = true;
    const verbText = tr("dk.verb.deploy");
    say(tr("dk.running", { verb: verbText, name: state.name }));
    const args = ["docker", "stack", "deploy", state.name, ...(state.prune ? ["--prune"] : []), "--yes", "--json"];
    void dockerTuiDeps.run(args).then(({ code, out }) => {
      busy = false;
      if (code === 0) say(`✓ ${tr("dk.done", { verb: verbText, name: state.name })}`, "ok");
      else say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
      load();
      if (stackDetail && stackDetail.name === state.name) openStackDetail(state.name);
    });
  };

  const planStackRemoveAction = (name: string, deleteFile: boolean) => {
    busy = true;
    closeEditor();
    say(tr("dk.planning"));
    const args = ["docker", "stack", "remove", name, ...(deleteFile ? ["--delete-file"] : []), "--dry-run", "--json"];
    void dockerTuiDeps.run(args).then(({ code, out }) => {
      busy = false;
      if (code !== 0) {
        stackRemove = undefined;
        return say(`✗ ${tr("dk.failed", { verb: tr("dk.verb.remove"), code, message: errorText(out) })}`, "error");
      }
      const plan = extractRemovePlan(out);
      const steps = planFromEnvelope(out);
      const warnings = plan?.warnings ?? [];
      stackRemove = { name, deleteFile, steps, warnings, plan };
      message = undefined;
      refresh();
    });
  };

  const runStackRemoveAction = (state: StackRemoveState) => {
    stackRemove = undefined;
    closeEditor();
    busy = true;
    const verbText = tr("dk.verb.remove");
    say(tr("dk.running", { verb: verbText, name: state.name }));
    const args = ["docker", "stack", "remove", state.name, ...(state.deleteFile ? ["--delete-file"] : []), "--yes", "--json"];
    void dockerTuiDeps.run(args).then(({ code, out }) => {
      busy = false;
      if (code === 0) {
        say(`✓ ${tr("dk.done", { verb: verbText, name: state.name })}`, "ok");
        if (stackDetail && stackDetail.name === state.name) {
          stackDetail = undefined;
          screenCtx?.refreshKeys?.();
        }
      } else {
        say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
      }
      load();
    });
  };

  const activeStackName = (): string | undefined => {
    if (stackDetail) return stackDetail.name;
    if (collection === "stacks") {
      const item = current();
      return item ? String(item.name) : undefined;
    }
    return undefined;
  };

  const act = (key: string) => {
    if (busy || blocked || loading) return;
    const item = current();
    if (!item) return say(tr("dk.empty"));
    const kind = KIND[collection];
    const ref = target(collection, item);
    const name = label(collection, item);

    if (collection === "services") {
      if (key === "s") {
        if (pending && pending.key === "s" && pending.verb === "scale" && pending.args[3] === ref) {
          planOrRun("s", "scale", pending.args, name);
          return;
        }
        pending = undefined;
        message = undefined;
        scalePrompt = { ref, name, initial: String(typeof item.replicas === "number" ? item.replicas : 1) };
        refresh();
        return;
      }
      if (key === "r") {
        planOrRun("r", "restart", ["docker", "service", "restart", ref], name);
        return;
      }
      if (key === "x") {
        planOrRun("x", "remove", ["docker", "service", "remove", ref, "--yes"], name);
        return;
      }
      return say(tr("dk.containersOnly"));
    }

    if (key === "x") {
      planOrRun("x", "remove", ["docker", kind, "remove", ref, "--yes"], name);
      return;
    }
    if (collection !== "containers") return say(tr("dk.containersOnly"));
    const verb: Verb | undefined = key === "s" ? "stop" : key === "S" ? "start" : key === "R" ? "restart" : undefined;
    if (!verb) return;
    planOrRun(key, verb, ["docker", "container", verb, ref], name);
  };

  return {
    id: "docker",
    get title() {
      return tr("tab.docker");
    },
    description: "Containers, services, networks, volumes and images of the local Docker, with live logs, service actions and container actions",
    get keys(): ReadonlyArray<ScreenKey> {
      if (history.isOpen()) return history.keys();
      if (logsState) {
        return [
          { key: "p", action: tr(logsState.paused ? "dk.logs.key.resume" : "dk.logs.key.pause"), press: "p" },
          { key: "/", action: tr("dk.logs.key.filter"), press: "/" },
          { key: "j/k", action: tr("dk.logs.key.scroll"), press: "j" },
          { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" },
        ];
      }
      if (stackSources) {
        if (stackSources.pickingCandidates) {
          return [
            { key: "j/k", action: tr("key.item"), press: "j" },
            { key: "Enter", action: tr("dk.verb.candidates"), press: "return" },
            { key: "o", action: tr("dk.verb.otherPath"), press: "o" },
            { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" },
          ];
        }
        return [
          { key: "j/k", action: tr("key.item"), press: "j" },
          { key: "Space", action: tr("dk.verb.toggle"), press: "space" },
          { key: "Enter", action: tr("dk.verb.candidates"), press: "return" },
          { key: "s", action: tr("dk.verb.save"), press: "s" },
          { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" },
        ];
      }
      if (stackDetail) {
        return [
          { key: "j/k", action: tr("key.item"), press: "j" },
          { key: "l", action: tr("dk.verb.logs"), press: "l" },
          { key: "m", action: tr("dk.verb.map"), press: "m" },
          { key: "e", action: tr("dk.verb.edit"), press: "e" },
          { key: "d", action: tr("dk.verb.deploy"), press: "d" },
          { key: "x", action: tr("dk.verb.remove"), press: "x" },
          { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" },
        ];
      }
      const own = swarm.keys(collection);
      if (own) return swarm.busy() ? own : [...own, { key: "H", action: tr("dkh.k.history"), press: "H" }];
      if (collection === "stacks") {
        return [
          { key: "Tab", action: tr("dk.collection"), press: "tab" },
          { key: "Enter", action: tr("dk.verb.open"), press: "return" },
          { key: "f", action: tr("dk.verb.sources"), press: "f" },
          { key: "n", action: tr("dk.verb.new"), press: "n" },
          { key: "e", action: tr("dk.verb.edit"), press: "e" },
          { key: "d", action: tr("dk.verb.deploy"), press: "d" },
          { key: "x", action: tr("dk.verb.remove"), press: "x" },
          { key: "u", action: tr("key.refresh"), press: "u" },
          { key: "H", action: tr("dkh.k.history"), press: "H" },
        ];
      }
      if (collection === "services") {
        return [
          { key: "Tab", action: tr("dk.collection"), press: "tab" },
          { key: "j/k", action: tr("key.item"), press: "j" },
          { key: "l", action: tr("dk.verb.logs"), press: "l" },
          { key: "s", action: tr("dk.verb.scale"), press: "s" },
          { key: "r", action: tr("dk.verb.restart"), press: "r" },
          { key: "x", action: tr("dk.verb.remove"), press: "x" },
          { key: "u", action: tr("key.refresh"), press: "u" },
          { key: "H", action: tr("dkh.k.history"), press: "H" },
        ];
      }
      if (collection === "containers") {
        return [
          { key: "Tab", action: tr("dk.collection"), press: "tab" },
          { key: "j/k", action: tr("key.item"), press: "j" },
          { key: "l", action: tr("dk.verb.logs"), press: "l" },
          { key: "s", action: tr("dk.verb.stop"), press: "s" },
          { key: "S", action: tr("dk.verb.start"), press: "S" },
          { key: "R", action: tr("dk.verb.restart"), press: "R" },
          { key: "x", action: tr("dk.verb.remove"), press: "x" },
          { key: "u", action: tr("key.refresh"), press: "u" },
          { key: "H", action: tr("dkh.k.history"), press: "H" },
        ];
      }
      return [
        { key: "Tab", action: tr("dk.collection"), press: "tab" },
        { key: "j/k", action: tr("key.item"), press: "j" },
        { key: "x", action: tr("dk.verb.remove"), press: "x" },
        { key: "u", action: tr("key.refresh"), press: "u" },
        { key: "H", action: tr("dkh.k.history"), press: "H" },
      ];
    },
    mount: (ctx) => {
      screenCtx = ctx;
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const list = panel(renderer, theme, { title: "", flexGrow: 1, active: true });
      const tabs = line(renderer, theme, 1);
      const header = line(renderer, theme, 1);
      const body = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
      list.add(tabs);
      list.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
      list.add(header);
      list.add(body);
      const detail = panel(renderer, theme, { title: "", height: 9 });
      const detailText = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "word", flexGrow: 1 });
      const detailInputSlot = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
      const status = line(renderer, theme, 1);
      detail.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
      detail.add(detailText);
      detail.add(detailInputSlot);
      detail.add(status);

      const logsPanel = panel(renderer, theme, { title: "", flexGrow: 1, active: true });
      const logsBody = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
      const logsBarSlot = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
      const logsStatus = line(renderer, theme, 1);
      logsPanel.add(logsBody);
      logsPanel.add(logsBarSlot);
      logsPanel.add(logsStatus);

      const historyRoot = history.mount(renderer, theme);
      let showing: "main" | "logs" | "history" = "main";
      root.add(list);
      root.add(detail);
      parts = { renderer, theme, list, tabs, header, body, detail, detailText, slot: detailInputSlot };

      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);

      const setRootView = (want: "main" | "logs" | "history") => {
        if (want === showing) return;
        showing = want;
        for (const child of root.getChildren()) root.remove(child);
        if (want === "logs") {
          root.add(logsPanel);
        } else if (want === "history") {
          root.add(historyRoot);
        } else {
          root.add(list);
          root.add(detail);
        }
      };

      const clearSlots = () => {
        for (const child of detailInputSlot.getChildren()) detailInputSlot.remove(child);
        for (const child of logsBarSlot.getChildren()) logsBarSlot.remove(child);
      };

      const mountScaleEditor = (prompt: { ref: string; name: string; initial: string }) => {
        if (activeEditor) return;
        const editor = new InputRenderable(renderer, { value: prompt.initial, maxLength: 4, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
        editor.on(InputRenderableEvents.ENTER, () => {
          const raw = editor.value.trim();
          if (!/^\d+$/.test(raw) || Number(raw) < 0 || Number(raw) > 100) {
            say(tr("dk.scaleInvalid"), "error");
            return;
          }
          const targetRef = prompt.ref;
          const targetName = prompt.name;
          closeEditor();
          scalePrompt = undefined;
          message = undefined;
          planOrRun("s", "scale", ["docker", "service", "scale", targetRef, String(Number(raw))], targetName);
        });
        activeEditor = editor;
        detailInputSlot.add(editor);
        editor.focus();
      };

      const mountFilterEditor = (state: LogsState) => {
        if (activeEditor) return;
        const editor = new InputRenderable(renderer, { value: state.filter, maxLength: 128, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
        editor.on(InputRenderableEvents.ENTER, () => {
          state.filter = editor.value.trim();
          state.filtering = false;
          state.scrollOffset = 0;
          closeEditor();
          refresh();
        });
        activeEditor = editor;
        logsBarSlot.add(editor);
        editor.focus();
      };

      const mountNewStackEditor = () => {
        if (activeEditor) return;
        const editor = new InputRenderable(renderer, { value: "", maxLength: 63, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
        editor.on(InputRenderableEvents.ENTER, () => {
          const candidate = editor.value.trim();
          if (!STACK_NAME_PATTERN.test(candidate)) {
            say(tr("dk.stack.nameInvalid"), "error");
            return;
          }
          closeEditor();
          newStackPrompt = false;
          message = undefined;
          const temp = createTempStackFile(candidate, TUI_NEW_STACK_TEMPLATE);
          runStackEditFlow(candidate, temp);
        });
        activeEditor = editor;
        detailInputSlot.add(editor);
        editor.focus();
      };

      const mountOtherPathEditor = (state: StackSourcesState, item: StackSourcesItem) => {
        if (activeEditor) return;
        clearSlots();
        const editor = new InputRenderable(renderer, { value: item.selectedPath, maxLength: 512, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
        editor.on(InputRenderableEvents.ENTER, () => {
          const val = editor.value.trim();
          if (!val || (!val.startsWith("/") && !val.startsWith("~/"))) {
            say(tr("dk.stack.sourcesNeedPath", { name: item.name }), "error");
            return;
          }
          item.selectedPath = val;
          item.managed = true;
          closeEditor();
          state.enteringOtherPath = false;
          state.pickingCandidates = false;
          message = undefined;
          screenCtx?.refreshKeys?.();
          refresh();
        });
        activeEditor = editor;
        detailInputSlot.add(editor);
        editor.focus();
      };

      const mountRemoveStackEditor = (state: StackRemoveState) => {
        if (activeEditor) return;
        clearSlots();
        const editor = new InputRenderable(renderer, { value: "", maxLength: 63, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
        editor.onKeyDown = (key) => {
          if (key.name === "tab") {
            key.preventDefault();
            const cur = stackRemove ?? state;
            planStackRemoveAction(cur.name, !cur.deleteFile);
          }
        };
        editor.on(InputRenderableEvents.ENTER, () => {
          const cur = stackRemove ?? state;
          if (editor.value.trim() !== cur.name) {
            say(tr("dk.stack.removeMismatch", { name: cur.name }), "error");
            return;
          }
          runStackRemoveAction(cur);
        });
        activeEditor = editor;
        detailInputSlot.add(editor);
        editor.focus();
      };

      refresh = () => {
        if (renderer.isDestroyed) return;
        if (history.isOpen()) {
          setRootView("history");
          history.paint();
          return;
        }
        if (logsState) {
          setRootView("logs");
          const state = logsState;
          const tag = state.paused
            ? tr("dk.logs.paused", { n: state.pending.length })
            : state.ended
              ? tr("dk.logs.ended")
              : tr("dk.logs.live");
          const filterSuffix = state.filter ? ` · /${state.filter}` : "";
          logsPanel.title = ` ${icon("details")}  ${tr("dk.logs.title", { name: state.name })} · ${tag}${filterSuffix} `;

          for (const child of logsBody.getChildren()) logsBody.remove(child);
          const filtered = state.lines.filter((entry) => matchesFilter(entry, state.filter));
          const pageHeight = Math.max(4, renderer.height - 10);
          const maxOffset = Math.max(0, filtered.length - pageHeight);
          state.scrollOffset = Math.min(state.scrollOffset, maxOffset);
          const end = Math.max(0, filtered.length - state.scrollOffset);
          const start = Math.max(0, end - pageHeight);
          const slice = filtered.slice(start, end);

          if (state.loading && !filtered.length) {
            const l = line(renderer, theme, 1);
            l.content = t`${dim(`  ${tr("dk.logs.loading")}`)}`;
            logsBody.add(l);
          } else if (state.error) {
            const l = line(renderer, theme, 1);
            l.content = t`${fg(theme.error)(`✗ ${state.error}`)}`;
            logsBody.add(l);
          } else if (!slice.length) {
            const l = line(renderer, theme, 1);
            l.content = t`${dim(`  ${tr(state.filter ? "dk.logs.noMatch" : "dk.logs.empty")}`)}`;
            logsBody.add(l);
          } else {
            for (const entry of slice) {
              const l = line(renderer, theme, 1);
              const parts: unknown[] = [];
              if (entry.ts) {
                const time = entry.ts.length >= 19 ? entry.ts.slice(11, 19) : entry.ts;
                parts.push(dim(`${time} `));
              }
              if (entry.task || entry.node) {
                const origin = [entry.task, entry.node].filter(Boolean).join("@");
                parts.push(fg(theme.accentSecondary)(`[${origin}] `));
              }
              if (entry.stream === "stderr") {
                parts.push(fg(theme.error)(`! ${entry.line}`));
              } else {
                parts.push(fg(theme.text)(entry.line));
              }
              l.content = new StyledText(parts as never);
              logsBody.add(l);
            }
          }

          if (state.filtering) {
            logsStatus.content = t`${fg(theme.accent)(tr("dk.logs.filterPrompt"))}`;
            mountFilterEditor(state);
          } else {
            clearSlots();
            if (state.error) logsStatus.content = t`${fg(theme.error)(`✗ ${state.error}`)}`;
            else if (state.ended) logsStatus.content = t`${fg(theme.warn)(`! ${tr("dk.logs.ended")}`)}`;
            else if (state.paused) logsStatus.content = t`${fg(theme.warn)(`! ${tr("dk.logs.paused", { n: state.pending.length })}`)}`;
            else logsStatus.content = t`${dim(`${filtered.length}/${state.lines.length}`)}`;
          }
          return;
        }

        setRootView("main");
        // The Swarm part grows the detail and colors its border by the state of a plan.
        detail.height = 9;
        detail.borderColor = theme.border;
        for (const child of body.getChildren()) body.remove(child);
        status.content = message ? t`${fg(message.level === "ok" ? theme.ok : message.level === "error" ? theme.error : theme.textStrong)(message.text)}` : "";

        if (stackSources) {
          const ss = stackSources;
          list.title = ` ${icon("bundles")}  ${tr("dk.stack.sourcesTitle")} `;
          if (ss.loading) {
            tabs.content = t`${dim(tr("dk.loading"))}`;
            header.content = "";
            clearSlots();
            detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
            detailText.content = t`${dim(tr("dk.loading"))}`;
            return;
          }
          if (ss.error) {
            tabs.content = t`${fg(theme.error)(`✗ ${ss.error}`)}`;
            header.content = "";
            clearSlots();
            detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
            detailText.content = t`${fg(theme.error)(ss.error)}`;
            return;
          }
          const currentItem = ss.items[ss.row];
          if (ss.pickingCandidates && currentItem) {
            tabs.content = t`${strong(currentItem.name)}  ${dim("·")}  ${dim(tr("dk.verb.candidates"))}`;
            header.content = t`${dim(`  ${cell("SCORE", 8)}${cell("COMMON", 24)}${cell("PATH", 44)}`)}`;
            if (!currentItem.candidates.length) {
              const empty = line(renderer, theme, 1);
              empty.content = t`${dim(`  ${tr("dk.stack.sourcesNoCandidates")}`)}`;
              body.add(empty);
            } else {
              ss.candidateRow = Math.min(ss.candidateRow, Math.max(0, currentItem.candidates.length - 1));
              currentItem.candidates.forEach((cand, idx) => {
                const l = line(renderer, theme, 1);
                const active = idx === ss.candidateRow;
                const chosen = cand.path === currentItem.selectedPath;
                l.content = new StyledText([
                  fg(theme.accent)(active ? "▶ " : "  "),
                  fg(chosen ? theme.ok : theme.textDim)(chosen ? "● " : "○ "),
                  fg(active ? theme.textStrong : theme.text)(cell(String(cand.score), 6)),
                  dim(cell(cand.common.join(", ") || "-", 24)),
                  fg(active ? theme.textStrong : theme.text)(cell(cand.path, 44)),
                ]);
                l.bg = active ? theme.surfaceHigh : theme.surface;
                body.add(l);
              });
            }
            if (ss.enteringOtherPath) {
              detail.title = ` ${icon("plan")}  ${tr("dk.verb.otherPath")} · ${currentItem.name} `;
              detailText.content = t`${fg(theme.accent)(tr("dk.stack.sourcesOtherPrompt", { name: currentItem.name }))}`;
              mountOtherPathEditor(ss, currentItem);
            } else {
              clearSlots();
              detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
              const cand = currentItem.candidates[ss.candidateRow];
              detailText.content = cand
                ? t`${strong(cand.path)}\n${dim(`common: ${cand.common.join(", ") || "-"}  missing: ${cand.missing.join(", ") || "-"}`)}`
                : t`${dim(tr("dk.stack.sourcesNoCandidates"))}`;
            }
            return;
          }

          const checkedCount = ss.items.filter((it) => it.managed).length;
          tabs.content = t`${strong(`${checkedCount}/${ss.items.length}`)}  ${dim("·")}  ${dim(tr("dk.stack.sourcesHint"))}`;
          header.content = t`${dim(`  ${cell("SEL", 5)}${cell("ID", 20)}${cell("PATH", 48)}`)}`;
          if (!ss.items.length) {
            const empty = line(renderer, theme, 1);
            empty.content = t`${dim(`  ${tr("dk.empty")}`)}`;
            body.add(empty);
          } else {
            ss.row = Math.min(ss.row, Math.max(0, ss.items.length - 1));
            ss.items.forEach((it, idx) => {
              const l = line(renderer, theme, 1);
              const active = idx === ss.row;
              const box = it.managed ? "■" : "□";
              l.content = new StyledText([
                fg(theme.accent)(active ? "▶ " : "  "),
                fg(it.managed ? theme.ok : theme.textDim)(`${box}   `),
                fg(active ? theme.textStrong : theme.text)(cell(it.name, 20)),
                dim(cell(it.selectedPath || tr("dk.stack.origin.none"), 48)),
              ]);
              l.bg = active ? theme.surfaceHigh : theme.surface;
              body.add(l);
            });
          }

          clearSlots();
          if (ss.plan) {
            detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr("dk.verb.save")} `;
            const linesOut = [
              ...ss.plan.map((p) => (p.action === "adopt" ? `+ adopt ${p.name} ← ${p.file}` : `- release ${p.name}`)),
              tr("dk.stack.sourcesPlanHint"),
            ];
            detailText.content = t`${fg(theme.warn)(linesOut.join("\n"))}`;
          } else if (ss.applying) {
            detail.title = ` ${icon("plan")}  ${tr("dk.verb.save")} `;
            detailText.content = t`${fg(theme.accent)(tr("dk.stack.sourcesApplying", ss.applying))}`;
          } else {
            detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
            detailText.content = currentItem
              ? t`${strong(currentItem.name)}\n${dim(currentItem.selectedPath || tr("dk.stack.origin.none"))}`
              : "";
          }
          return;
        }

        if (stackDetail) {
          const sd = stackDetail;
          list.title = ` ${icon("bundles")}  ${tr(sd.showMap ? "dk.stack.mapTitle" : "dk.stack.detailTitle", { name: sd.name })} `;
          if (sd.loading) {
            tabs.content = t`${dim(tr("dk.loading"))}`;
            header.content = "";
          } else if (sd.error) {
            tabs.content = t`${fg(theme.error)(`✗ ${sd.error}`)}`;
            header.content = "";
          } else if (sd.showMap) {
            tabs.content = t`${strong(tr("dk.verb.map"))}  ${dim("·")}  ${dim("m: " + tr("dk.col.services"))}`;
            header.content = "";
            if (sd.mapLoading) {
              const l = line(renderer, theme, 1);
              l.content = t`${dim(`  ${tr("dk.loading")}`)}`;
              body.add(l);
            } else if (sd.mapError) {
              const l = line(renderer, theme, 1);
              l.content = t`${fg(theme.error)(`✗ ${sd.mapError}`)}`;
              body.add(l);
            } else if (sd.graph) {
              for (const mapLine of renderStackMapLines(renderer, theme, sd.graph, renderer.width - 4)) {
                body.add(mapLine);
              }
            }
          } else if (sd.detail) {
            const d = sd.detail;
            const statusWord = tr(d.status === "running" ? "dk.stack.status.running" : "dk.stack.status.stopped");
            const originKey =
              d.origin === "adopted"
                ? "dk.stack.origin.adopted"
                : d.origin === "portainer"
                  ? "dk.stack.origin.portainer"
                  : d.origin === "setupvibe"
                    ? "dk.stack.origin.setupvibe"
                    : "dk.stack.origin.none";
            const originWord = tr(originKey);
            const shaPart = d.source?.sha256 ? ` · ${d.source.sha256.slice(0, 10)}` : "";
            const driftPart = d.source?.drift ? ` · ! ${tr("dk.stack.drift")}` : "";
            tabs.content = t`${fg(d.status === "running" ? theme.ok : theme.textDim)(`● ${statusWord}`)}  ${dim("·")}  ${strong(originWord)}${dim(`${shaPart}${driftPart}`)}`;
            header.content = t`${dim(`  ${cell(tr("dk.col.name").toLocaleUpperCase(), 26)}${cell(tr("dk.col.mode").toLocaleUpperCase(), 12)}${cell(tr("dk.col.replicas").toLocaleUpperCase(), 10)}${cell(tr("dk.col.image").toLocaleUpperCase(), 34)}`)}`;
            if (!d.services.length) {
              const empty = line(renderer, theme, 1);
              empty.content = t`${dim(`  ${tr("dk.stack.noServices")}`)}`;
              body.add(empty);
            } else {
              sd.serviceRow = Math.min(sd.serviceRow, Math.max(0, d.services.length - 1));
              d.services.forEach((svc, idx) => {
                const l = line(renderer, theme, 1);
                const active = idx === sd.serviceRow;
                l.content = new StyledText([
                  fg(theme.accent)(active ? "▶ " : "  "),
                  fg(active ? theme.textStrong : theme.text)(cell(svc.name, 26)),
                  dim(cell(svc.mode, 12)),
                  dim(cell(svc.replicas, 10)),
                  dim(cell(svc.image.replace(/@sha256:[0-9a-f]+$/, ""), 34)),
                ]);
                l.bg = active ? theme.surfaceHigh : theme.surface;
                body.add(l);
              });
            }
          }

          if (stackDeploy) {
            clearSlots();
            detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr("dk.verb.deploy")} ${stackDeploy.name} `;
            const linesOut = [
              ...stackDeploy.warnings.map((w) => `! ${w}`),
              ...(stackDeploy.steps.length ? stackDeploy.steps : [`docker stack deploy ${stackDeploy.name}${stackDeploy.prune ? " --prune" : ""}`]),
            ];
            detailText.content = t`${fg(theme.warn)(linesOut.join("\n"))}`;
            return;
          }
          if (stackRemove) {
            detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr("dk.verb.remove")} ${stackRemove.name} `;
            const linesOut = [
              ...stackRemove.warnings.map((w) => `! ${w}`),
              ...(stackRemove.steps.length ? stackRemove.steps : [`docker stack remove ${stackRemove.name}`]),
              tr("dk.stack.removePrompt", { name: stackRemove.name, del: tr(stackRemove.deleteFile ? "dk.stack.on" : "dk.stack.off") }),
            ];
            detailText.content = t`${fg(theme.warn)(linesOut.join("\n"))}`;
            mountRemoveStackEditor(stackRemove);
            return;
          }
          clearSlots();
          detail.title = ` ${icon("details")}  ${tr("dk.stack.yamlPreview")} `;
          if (sd.detail?.source?.missing) {
            detailText.content = t`${fg(theme.error)(`✗ ${tr("dk.stack.sourceMissing", { path: sd.detail.source.path })}`)}`;
          } else if (sd.detail?.file?.yaml) {
            const pathHeader = sd.detail.source?.path ? `${sd.detail.source.path}\n` : "";
            const preview = sd.detail.file.yaml.split("\n").slice(0, 4).join("\n");
            detailText.content = t`${strong(pathHeader)}${dim(preview)}`;
          } else if (sd.detail) {
            detailText.content = t`${fg(theme.warn)(`! ${tr("dk.stack.noFile")}`)}`;
          } else {
            detailText.content = "";
          }
          return;
        }

        const name = collectionName(collection);
        const colKey = (c: TuiDockerCollection) => (c === "containers" ? "containers" : c === "services" ? "services" : c === "stacks" ? "bundles" : c === "networks" ? "network" : c === "volumes" ? "volumes" : c === "nodes" ? "service" : c === "secrets" ? "key" : c === "configs" ? "documents" : "images");
        const colIcon = icon(colKey(collection));
        list.title = ` ${colIcon || icon("docker")}  Docker · ${name} `;
        const count = (c: TuiDockerCollection) => (rows.has(c) ? ` ${rows.get(c)!.length}` : "");
        const chipText = (c: TuiDockerCollection) => {
          const g = icon(colKey(c));
          return `${g ? `${g} ` : ""}${collectionName(c)}${count(c)}`;
        };
        const chip = (c: TuiDockerCollection) => (c === collection ? bold(bg(theme.keyBackground)(fg(theme.keyText)(`[ ${chipText(c)} ]`))) : fg(theme.textDim)(` ${chipText(c)} `));
        // Nine chips do not fit a narrow terminal: a window around the active one, with ‹ and › where more are.
        const all9 = TUI_DOCKER_COLLECTIONS;
        const chipWidth = (i: number) => chipText(all9[i]!).length + (all9[i] === collection ? 4 : 2);
        const room = renderer.width - 8;
        const at = all9.indexOf(collection);
        let lo = at;
        let hi = at;
        let used = chipWidth(at);
        const fits = (extra: number, l: number, r: number) => used + extra + (l > 0 ? 4 : 0) + (r < all9.length - 1 ? 4 : 0) <= room;
        for (let grew = true; grew; ) {
          grew = false;
          if (hi < all9.length - 1 && fits(2 + chipWidth(hi + 1), lo, hi + 1)) {
            used += 2 + chipWidth(++hi);
            grew = true;
          }
          if (lo > 0 && fits(2 + chipWidth(lo - 1), lo - 1, hi)) {
            used += 2 + chipWidth(--lo);
            grew = true;
          }
        }
        tabs.content = new StyledText([
          ...(lo > 0 ? [fg(theme.accent)("‹ "), fg(theme.textDim)("  ")] : []),
          ...all9.slice(lo, hi + 1).flatMap((c, i) => (i ? [fg(theme.textDim)("  "), chip(c)] : [chip(c)])),
          ...(hi < all9.length - 1 ? [fg(theme.textDim)("  "), fg(theme.accent)(" ›")] : []),
        ] as never);
        tabs.fg = theme.textDim;

        if (blocked) {
          clearSlots();
          header.content = "";
          detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
          if (blocked.kind === "off") detailText.content = t`${fg(theme.warn)(`! ${tr("dk.off")}`)}\n${dim(tr("dk.offHint"))}`;
          else if (blocked.kind === "missing") detailText.content = t`${fg(theme.warn)(`! ${tr("dk.missing")}`)}\n${dim(tr("dk.missingHint"))} ${fg(theme.accent)(`${manifest.bin} ${manifest.edition} install docker`)}`;
          else detailText.content = t`${fg(theme.error)(`✗ ${tr("dk.failedRead")}`)}\n${dim(blocked.message ?? "")}`;
          return;
        }
        if (loading) {
          clearSlots();
          header.content = "";
          detailText.content = t`${dim(tr("dk.loading"))}`;
          return;
        }
        if (swarm.joinOpen() && parts) {
          swarm.paintJoin(parts);
          swarm.paintDetail(parts, collection, current());
          return;
        }
        // Columns that fit the panel, in the priority order of the collection; the rest leave on narrow terminals.
        const all = columns(collection);
        const shown = visibleColumns(collection, all, renderer.width - 8);
        const cols = shown.map((c) => all[c]!);
        header.content = t`${dim(`  ${cols.map(([title, width]) => cell(title, width)).join("")}`)}`;
        const items = rows.get(collection) ?? [];
        row = Math.min(row, Math.max(0, items.length - 1));
        if (isSwarmCollection(collection) && parts && swarm.paintBody(parts, collection)) {
          header.content = "";
          if (!swarm.paintDetail(parts, collection, undefined)) {
            clearSlots();
            detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
            detailText.content = "";
          }
          return;
        }
        if (!items.length) {
          const empty = line(renderer, theme, 1);
          empty.content = t`${dim(`  ${tr(collection === "stacks" && stacksSwarmInactive ? "dk.stack.swarmInactive" : "dk.empty")}`)}`;
          body.add(empty);
        }
        let selected: TextRenderable | undefined;
        items.forEach((item, i) => {
          const l = line(renderer, theme, 1);
          const active = i === row;
          const values = cells(collection, item);
          // The first column stands out, the state of a container has its symbol and color, the rest is dim.
          const chunks = shown.map((c, n) => {
            const width = all[c]![1];
            const mark = collection === "containers" && c === 3 ? stateMark(theme, String(item.state ?? "")) : swarmCellMark(theme, collection, c, item);
            if (mark) return fg(mark.color)(cell(mark.text, width));
            return n === 0 ? fg(active ? theme.textStrong : theme.text)(cell(values[c] ?? "", width)) : dim(cell(values[c] ?? "", width));
          });
          l.content = new StyledText([fg(theme.accent)(active ? "▶ " : "  "), ...chunks]);
          l.bg = active ? theme.surfaceHigh : theme.surface;
          l.onMouseDown = () => {
            row = i;
            pending = undefined;
            scalePrompt = undefined;
            closeEditor();
            refresh();
          };
          body.add(l);
          if (active) selected = l;
        });
        if (isSwarmCollection(collection) && parts) swarm.paintAfterRows(parts, collection);
        if (selected) body.scrollChildIntoView(selected);

        if (scalePrompt) {
          detail.title = ` ${icon("plan")}  ${tr("dk.verb.scale")} · ${scalePrompt.name} `;
          detailText.content = t`${fg(theme.accent)(tr("dk.scalePrompt", { name: scalePrompt.name }))}`;
          mountScaleEditor(scalePrompt);
          return;
        }
        if (newStackPrompt) {
          detail.title = ` ${icon("plan")}  ${tr("dk.verb.new")} `;
          detailText.content = t`${fg(theme.accent)(tr("dk.stack.newPrompt"))}`;
          mountNewStackEditor();
          return;
        }
        if (stackDeploy) {
          clearSlots();
          detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr("dk.verb.deploy")} ${stackDeploy.name} `;
          const linesOut = [
            ...stackDeploy.warnings.map((w) => `! ${w}`),
            ...(stackDeploy.steps.length ? stackDeploy.steps : [`docker stack deploy ${stackDeploy.name}${stackDeploy.prune ? " --prune" : ""}`]),
          ];
          detailText.content = t`${fg(theme.warn)(linesOut.join("\n"))}`;
          return;
        }
        if (stackRemove) {
          detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr("dk.verb.remove")} ${stackRemove.name} `;
          const linesOut = [
            ...stackRemove.warnings.map((w) => `! ${w}`),
            ...(stackRemove.steps.length ? stackRemove.steps : [`docker stack remove ${stackRemove.name}`]),
            tr("dk.stack.removePrompt", { name: stackRemove.name, del: tr(stackRemove.deleteFile ? "dk.stack.on" : "dk.stack.off") }),
          ];
          detailText.content = t`${fg(theme.warn)(linesOut.join("\n"))}`;
          mountRemoveStackEditor(stackRemove);
          return;
        }
        if (parts && swarm.paintDetail(parts, collection, current())) return;
        clearSlots();

        if (pending) {
          detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr(`dk.verb.${pending.verb}` as TextKey)} ${pending.name} `;
          detailText.content = t`${fg(theme.warn)(pending.steps.length ? pending.steps.join("\n") : pending.args.join(" "))}`;
          return;
        }
        const item = current();
        detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
        if (!item) {
          detailText.content = "";
          return;
        }
        // The first fields of the row, as the JSON of the command names them.
        const facts = Object.entries(item)
          .filter(([key]) => !["ports", "tags", "short_id"].includes(key))
          .slice(0, 5)
          .map(([key, value]) => `${fit(key, 14)}${dash(value)}`)
          .join("\n");
        detailText.content = t`${bold(strong(label(collection, item)))}\n${dim(facts)}`;
      };
      refresh();
      return root;
    },
    onEnter: (ctx) => {
      screenCtx = ctx;
      visible = true;
      // Each visit opens on the first container, as the Home card promises.
      collection = "containers";
      row = 0;
      pending = undefined;
      scalePrompt = undefined;
      newStackPrompt = false;
      stackDetail = undefined;
      stackSources = undefined;
      stackDeploy = undefined;
      stackRemove = undefined;
      conflictReload = undefined;
      clearRetryEdit();
      closeLogs();
      swarm.reset();
      history.close();
      // A new visit reads the Swarm again: the role of this machine may have changed since.
      swarmEntries.clear();
      for (const c of SWARM_COLLECTIONS) rows.delete(c);
      message = undefined;
      ctx.refreshKeys?.();
      load();
      if (timer) clearInterval(timer);
      // Like the docker channel of the web: every 5 s while the module is open.
      timer = setInterval(() => {
        if (!busy && !pending && !scalePrompt && !newStackPrompt && !stackSources && !stackDeploy && !stackRemove && !logsState && !swarm.busy() && !history.isOpen()) load();
      }, 5000);
      timer.unref?.();
    },
    onLeave: () => {
      visible = false;
      ++request;
      scalePrompt = undefined;
      newStackPrompt = false;
      stackDetail = undefined;
      stackSources = undefined;
      stackDeploy = undefined;
      stackRemove = undefined;
      conflictReload = undefined;
      clearRetryEdit();
      closeLogs();
      // A secret value or a typed config content waiting in a plan goes with the screen.
      swarm.reset();
      // A read or a command of the history left running is dropped with the screen.
      history.close();
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    onKey: (name, ctx) => {
      screenCtx = ctx;
      // The log history takes the keys while it is open; the global ones pass through.
      if (history.isOpen()) return history.onKey(name);
      if (scalePrompt) {
        if (name === "escape") {
          closeEditor();
          scalePrompt = undefined;
          message = undefined;
          refresh();
          return true;
        }
        return false;
      }
      if (newStackPrompt) {
        if (name === "escape") {
          closeEditor();
          newStackPrompt = false;
          message = undefined;
          refresh();
          return true;
        }
        return false;
      }
      if (stackRemove) {
        if (name === "escape") {
          closeEditor();
          stackRemove = undefined;
          message = undefined;
          refresh();
          return true;
        }
        if (name === "tab") {
          planStackRemoveAction(stackRemove.name, !stackRemove.deleteFile);
          return true;
        }
        return false;
      }
      if (stackDeploy) {
        if (name === "p") {
          planStackDeployAction(stackDeploy.name, !stackDeploy.prune);
          return true;
        }
        if (name === "d") {
          runStackDeployAction(stackDeploy);
          return true;
        }
        stackDeploy = undefined;
        message = undefined;
        refresh();
        return true;
      }
      if (logsState) {
        if (logsState.filtering) {
          if (name === "escape") {
            closeEditor();
            logsState.filtering = false;
            refresh();
            return true;
          }
          return false;
        }
        if (name === "escape") {
          closeLogs();
          refresh();
          return true;
        }
        if (name === "p") {
          logsState.paused = !logsState.paused;
          if (!logsState.paused && logsState.pending.length) {
            appendCapped(logsState.lines, logsState.pending);
            logsState.pending = [];
            logsState.scrollOffset = 0;
          }
          ctx.refreshKeys?.();
          refresh();
          return true;
        }
        if (name === "/") {
          logsState.filtering = true;
          refresh();
          return true;
        }
        if (name === "k" || name === "up") {
          logsState.scrollOffset += 1;
          refresh();
          return true;
        }
        if (name === "j" || name === "down") {
          logsState.scrollOffset = Math.max(0, logsState.scrollOffset - 1);
          refresh();
          return true;
        }
        return false;
      }

      if ((retryEdit || conflictReload) && name === "escape") {
        clearRetryEdit();
        conflictReload = undefined;
        message = undefined;
        refresh();
        return true;
      }

      if (stackSources) {
        const ss = stackSources;
        if (ss.enteringOtherPath) {
          if (name === "escape") {
            closeEditor();
            ss.enteringOtherPath = false;
            message = undefined;
            refresh();
            return true;
          }
          return false;
        }
        if (ss.pickingCandidates) {
          const item = ss.items[ss.row];
          if (name === "escape") {
            ss.pickingCandidates = false;
            message = undefined;
            ctx.refreshKeys?.();
            refresh();
            return true;
          }
          const totalCand = item?.candidates.length ?? 0;
          if (name === "j" || name === "down") {
            ss.candidateRow = Math.min(ss.candidateRow + 1, Math.max(totalCand - 1, 0));
            refresh();
            return true;
          }
          if (name === "k" || name === "up") {
            ss.candidateRow = Math.max(ss.candidateRow - 1, 0);
            refresh();
            return true;
          }
          if (name === "o" && item) {
            ss.enteringOtherPath = true;
            message = undefined;
            refresh();
            return true;
          }
          if ((name === "return" || name === "enter") && item) {
            const chosen = item.candidates[ss.candidateRow];
            if (chosen) {
              item.selectedPath = chosen.path;
              item.managed = true;
              ss.pickingCandidates = false;
              ctx.refreshKeys?.();
              refresh();
            } else {
              ss.enteringOtherPath = true;
              refresh();
            }
            return true;
          }
          return false;
        }
        if (ss.plan) {
          if (name === "s") {
            executeSourcesPlan(ss, ss.plan);
            return true;
          }
          ss.plan = undefined;
          message = undefined;
          refresh();
          return true;
        }
        if (name === "escape") {
          stackSources = undefined;
          message = undefined;
          ctx.refreshKeys?.();
          refresh();
          return true;
        }
        const totalItems = ss.items.length;
        if (name === "j" || name === "down") {
          ss.row = Math.min(ss.row + 1, Math.max(totalItems - 1, 0));
          refresh();
          return true;
        }
        if (name === "k" || name === "up") {
          ss.row = Math.max(ss.row - 1, 0);
          refresh();
          return true;
        }
        if (name === "space") {
          const item = ss.items[ss.row];
          if (item) {
            item.managed = !item.managed;
            refresh();
          }
          return true;
        }
        if (name === "return" || name === "enter") {
          const item = ss.items[ss.row];
          if (item) {
            ss.pickingCandidates = true;
            ss.candidateRow = Math.max(
              0,
              item.candidates.findIndex((c) => c.path === item.selectedPath),
            );
            ctx.refreshKeys?.();
            refresh();
          }
          return true;
        }
        if (name === "s") {
          if (busy) return true;
          const planned = computeSourcesPlan(ss);
          if (!planned) return true;
          if (!planned.length) {
            say(tr("dk.stack.sourcesNoChanges"));
            return true;
          }
          ss.plan = planned;
          message = undefined;
          refresh();
          return true;
        }
        return false;
      }

      if (stackDetail) {
        if (name === "escape") {
          stackDetail = undefined;
          message = undefined;
          ctx.refreshKeys?.();
          refresh();
          return true;
        }
        const totalSvc = stackDetail.detail?.services.length ?? 0;
        if (name === "j" || name === "down") {
          stackDetail.serviceRow = Math.min(stackDetail.serviceRow + 1, Math.max(totalSvc - 1, 0));
          refresh();
          return true;
        }
        if (name === "k" || name === "up") {
          stackDetail.serviceRow = Math.max(stackDetail.serviceRow - 1, 0);
          refresh();
          return true;
        }
        if (name === "l") {
          openLogs();
          return true;
        }
        if (name === "m") {
          toggleStackMap();
          return true;
        }
        if (name === "e") {
          startStackEdit(stackDetail.name);
          return true;
        }
        if (name === "d") {
          planStackDeployAction(stackDetail.name, false);
          return true;
        }
        if (name === "x") {
          planStackRemoveAction(stackDetail.name, false);
          return true;
        }
        return false;
      }

      // H opens the log history (spec 0115); a Swarm plan or form keeps the key.
      if (name === "H" && !swarm.busy()) {
        pending = undefined;
        message = undefined;
        const item = current();
        const seed = item && (collection === "containers" || collection === "services") ? { kind: collection === "services" ? ("service" as const) : ("container" as const), ref: String(item.name) } : undefined;
        history.open(seed);
        return true;
      }
      // Swarm collections, the join panel, who uses and the forms of creation (spec 0114).
      if (swarm.onKey(name, collection, current())) return true;

      if (collection === "stacks") {
        if (name === "return" || name === "enter") {
          const stackName = activeStackName();
          if (stackName) openStackDetail(stackName);
          return true;
        }
        if (name === "f") {
          openStackSources();
          return true;
        }
        if (name === "n") {
          if (busy || blocked || loading) return true;
          pending = undefined;
          message = undefined;
          newStackPrompt = true;
          refresh();
          return true;
        }
        if (name === "e") {
          const stackName = conflictReload?.name ?? retryEdit?.name ?? activeStackName();
          if (!stackName) return say(tr("dk.empty")), true;
          startStackEdit(stackName);
          return true;
        }
        if (name === "d") {
          const stackName = activeStackName();
          if (!stackName) return say(tr("dk.empty")), true;
          planStackDeployAction(stackName, false);
          return true;
        }
        if (name === "x") {
          const stackName = activeStackName();
          if (!stackName) return say(tr("dk.empty")), true;
          planStackRemoveAction(stackName, false);
          return true;
        }
      }

      if (name === "l") {
        openLogs();
        return true;
      }
      if (name === "s" || name === "S" || name === "R" || name === "r" || name === "x") {
        if (name === "r" && collection !== "services") {
          // On non-service collections, lowercase r is not an action.
          return false;
        }
        act(name);
        return true;
      }
      // Any other key cancels a plan waiting for confirmation.
      const cancelled = Boolean(pending);
      pending = undefined;
      if (cancelled) message = undefined;
      const total = rows.get(collection)?.length ?? 0;
      if (name === "tab") {
        collection = TUI_DOCKER_COLLECTIONS[(TUI_DOCKER_COLLECTIONS.indexOf(collection) + 1) % TUI_DOCKER_COLLECTIONS.length]!;
        row = 0;
        ctx.refreshKeys?.();
      } else if (name === "j" || name === "down") row = Math.min(row + 1, Math.max(total - 1, 0));
      else if (name === "k" || name === "up") row = Math.max(row - 1, 0);
      else if (name === "u") load();
      else if (!cancelled) return false;
      refresh();
      return true;
    },
  };
}

/** Error message of a failed command: the `error.message` of its JSON envelope, or the last line. */
function errorText(out: string): string {
  const lines = out.trim().split("\n").filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(lines[i]!);
      if (parsed?.error?.message) return String(parsed.error.message);
    } catch {
      // Not JSON: keep looking.
    }
  }
  return lines.at(-1) ?? "";
}

export const dockerScreen: Screen = createDockerScreen();
