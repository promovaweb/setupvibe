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
 * warning of the web and never opens the socket.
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
import { DockerClient } from "../service/sources/docker.ts";
import { formatBytes } from "../tailscale/status.ts";
import { setDockerAccess, setDockerCounts, type DockerCounts } from "./docker-summary.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit, planFromEnvelope } from "./model.ts";

type Row = Record<string, any>;

/** Runs the CLI of this edition in a subprocess: exit code and stdout. */
async function runCli(args: string[]): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

/** Replaceable parts of the module, for tests: the access switch, the reads, the CLI and live logs. */
export const dockerTuiDeps = {
  access: (): boolean => dockerAccessAllowed(),
  read: (collection: DockerCollection): Promise<Row[]> => readDocker(collection),
  run: runCli,
  openLogs: (kind: LogTargetKind, ref: string, options?: ReadLogsOptions): Promise<{ lines: AsyncGenerator<LogLine>; close(): void }> =>
    openDockerLogStream(new DockerClient(dockerSocketPath()), kind, ref, options),
};

// The Home card reads the access switch through the summary module.
setDockerAccess(() => dockerTuiDeps.access());

type Verb = "stop" | "start" | "restart" | "remove" | "scale";
const KIND: Record<DockerCollection, "container" | "service" | "image" | "volume" | "network"> = {
  containers: "container",
  services: "service",
  images: "image",
  volumes: "volume",
  networks: "network",
};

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

/** Target of an action on a row: the container or network id, the volume name, the first tag or id of an image. */
function target(collection: DockerCollection, row: Row): string {
  if (collection === "volumes") return String(row.name);
  if (collection === "images") return (row.tags as string[] | undefined)?.[0] ?? String(row.id);
  return String(row.id);
}

/** Name of a row as the plan and the result show it. */
function label(collection: DockerCollection, row: Row): string {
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
function columns(collection: DockerCollection): Array<[string, number]> {
  const h = (key: TextKey) => tr(key).toLocaleUpperCase();
  switch (collection) {
    case "containers":
      return [["ID", 14], [h("dk.col.name"), 24], [h("dk.col.image"), 26], [h("dk.col.state"), 14], [h("dk.col.status"), 22], [h("dk.col.ports"), 20], ["CPU", 8], [h("dk.col.memory"), 11], [h("dk.col.created"), 11]];
    case "services":
      return [[h("dk.col.name"), 30], [h("dk.col.mode"), 14], [h("dk.col.replicas"), 10], [h("dk.col.image"), 60]];
    case "networks":
      return [["ID", 14], [h("dk.col.name"), 30], [h("dk.col.driver"), 12], [h("dk.col.scope"), 10], [h("dk.col.containers"), 12]];
    case "volumes":
      return [[h("dk.col.name"), 36], [h("dk.col.driver"), 10], [h("dk.col.mountpoint"), 50], [h("dk.col.size"), 12], [h("dk.col.measured"), 20]];
    case "images":
      return [["ID", 14], [h("dk.col.tags"), 46], [h("dk.col.size"), 11], [h("dk.col.created"), 12], [h("dk.col.inUse"), 8]];
  }
}

function cells(collection: DockerCollection, row: Row): string[] {
  switch (collection) {
    case "containers":
      return [String(row.short_id ?? String(row.id).slice(0, 12)), String(row.name), String(row.image), "", String(row.status ?? ""), portText(row.ports) || "-", typeof row.cpu_percent === "number" ? `${row.cpu_percent.toFixed(1)}%` : "-", typeof row.mem_bytes === "number" ? formatBytes(row.mem_bytes) : "-", day(row.created)];
    case "services":
      return [String(row.name), dash(row.mode), dash(row.replicas), dash(row.image)];
    case "networks":
      return [String(row.id).slice(0, 12), String(row.name), dash(row.driver), dash(row.scope), String(row.containers ?? 0)];
    case "volumes":
      return [String(row.name), dash(row.driver), dash(row.mountpoint), typeof row.size_bytes === "number" ? formatBytes(row.size_bytes) : tr("dk.measuring"), row.size_measured_at ? String(row.size_measured_at).slice(0, 16).replace("T", " ") : "-"];
    case "images":
      return [String(row.id).replace(/^sha256:/, "").slice(0, 12), (row.tags as string[]).join(", ") || "<none>", formatBytes(Number(row.size_bytes ?? 0)), day(row.created), String(row.in_use ?? 0)];
  }
}

/** Priority of the columns of each collection: the first ones stay on an 80-column terminal. */
const PRIORITY: Record<DockerCollection, number[]> = {
  containers: [0, 1, 3, 2, 4, 5, 6, 7, 8],
  services: [0, 2, 1, 3],
  networks: [1, 2, 4, 3, 0],
  volumes: [0, 3, 1, 4, 2],
  images: [1, 2, 4, 0, 3],
};

/** Indexes of the columns that fit `width`, in their table order. */
function visibleColumns(collection: DockerCollection, all: Array<[string, number]>, width: number): number[] {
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
  let collection: DockerCollection = "containers";
  const rows = new Map<DockerCollection, Row[]>();
  let row = 0;
  let visible = false;
  let loading = false;
  /** Why the collections are not shown: access off, Docker missing or a failed read. */
  let blocked: { kind: "off" | "missing" | "failed"; message?: string } | undefined;
  let pending: { key: string; verb: Verb; args: string[]; name: string; steps: string[] } | undefined;
  let scalePrompt: { ref: string; name: string; initial: string } | undefined;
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
    void Promise.all(DOCKER_COLLECTIONS.map(async (c) => [c, await dockerTuiDeps.read(c)] as const)).then(
      (read) => {
        if (id !== request) return;
        for (const [c, list] of read) rows.set(c, list);
        setDockerCounts(Object.fromEntries(read.map(([c, list]) => [c, list.length])) as DockerCounts, (rows.get("containers") ?? []).filter((c) => c.state === "running").length);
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

  const openLogs = () => {
    if (busy || blocked || loading) return;
    if (collection !== "containers" && collection !== "services") return say(tr("dk.logsOnly"));
    const item = current();
    if (!item) return say(tr("dk.empty"));
    pending = undefined;
    scalePrompt = undefined;
    closeEditor();
    const kind: LogTargetKind = collection === "services" ? "service" : "container";
    const ref = target(collection, item);
    const name = label(collection, item);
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
      if (logsState) {
        return [
          { key: "p", action: tr(logsState.paused ? "dk.logs.key.resume" : "dk.logs.key.pause"), press: "p" },
          { key: "/", action: tr("dk.logs.key.filter"), press: "/" },
          { key: "j/k", action: tr("dk.logs.key.scroll"), press: "j" },
          { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" },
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
        ];
      }
      return [
        { key: "Tab", action: tr("dk.collection"), press: "tab" },
        { key: "j/k", action: tr("key.item"), press: "j" },
        { key: "x", action: tr("dk.verb.remove"), press: "x" },
        { key: "u", action: tr("key.refresh"), press: "u" },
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

      let showingLogs = false;
      root.add(list);
      root.add(detail);

      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);

      const setRootView = (wantLogs: boolean) => {
        if (wantLogs === showingLogs) return;
        showingLogs = wantLogs;
        for (const child of root.getChildren()) root.remove(child);
        if (wantLogs) {
          root.add(logsPanel);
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

      refresh = () => {
        if (renderer.isDestroyed) return;
        if (logsState) {
          setRootView(true);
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

        setRootView(false);
        for (const child of body.getChildren()) body.remove(child);
        const name = tr(`dk.${collection}` as TextKey);
        const colKey = (c: DockerCollection) => (c === "containers" ? "containers" : c === "services" ? "services" : c === "networks" ? "network" : c === "volumes" ? "volumes" : "images");
        const colIcon = icon(colKey(collection));
        list.title = ` ${colIcon || icon("docker")}  Docker · ${name} `;
        const count = (c: DockerCollection) => (rows.has(c) ? ` ${rows.get(c)!.length}` : "");
        const chip = (c: DockerCollection) => {
          const g = icon(colKey(c));
          const text = `${g ? `${g} ` : ""}${tr(`dk.${c}` as TextKey)}${count(c)}`;
          return c === collection ? bold(bg(theme.keyBackground)(fg(theme.keyText)(`[ ${text} ]`))) : fg(theme.textDim)(` ${text} `);
        };
        tabs.content = new StyledText(DOCKER_COLLECTIONS.flatMap((c, i) => (i ? [fg(theme.textDim)("  "), chip(c)] : [chip(c)])) as never);
        tabs.fg = theme.textDim;
        status.content = message ? t`${fg(message.level === "ok" ? theme.ok : message.level === "error" ? theme.error : theme.textStrong)(message.text)}` : "";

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
        // Columns that fit the panel, in the priority order of the collection; the rest leave on narrow terminals.
        const all = columns(collection);
        const shown = visibleColumns(collection, all, renderer.width - 8);
        const cols = shown.map((c) => all[c]!);
        header.content = t`${dim(`  ${cols.map(([title, width]) => cell(title, width)).join("")}`)}`;
        const items = rows.get(collection) ?? [];
        row = Math.min(row, Math.max(0, items.length - 1));
        if (!items.length) {
          const empty = line(renderer, theme, 1);
          empty.content = t`${dim(`  ${tr("dk.empty")}`)}`;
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
            if (collection === "containers" && c === 3) {
              const mark = stateMark(theme, String(item.state ?? ""));
              return fg(mark.color)(cell(mark.text, width));
            }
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
        if (selected) body.scrollChildIntoView(selected);

        if (scalePrompt) {
          detail.title = ` ${icon("plan")}  ${tr("dk.verb.scale")} · ${scalePrompt.name} `;
          detailText.content = t`${fg(theme.accent)(tr("dk.scalePrompt", { name: scalePrompt.name }))}`;
          mountScaleEditor(scalePrompt);
          return;
        }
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
      closeLogs();
      message = undefined;
      ctx.refreshKeys?.();
      load();
      if (timer) clearInterval(timer);
      // Like the docker channel of the web: every 5 s while the module is open.
      timer = setInterval(() => {
        if (!busy && !pending && !scalePrompt && !logsState) load();
      }, 5000);
      timer.unref?.();
    },
    onLeave: () => {
      visible = false;
      ++request;
      scalePrompt = undefined;
      closeLogs();
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    onKey: (name, ctx) => {
      screenCtx = ctx;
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
        collection = DOCKER_COLLECTIONS[(DOCKER_COLLECTIONS.indexOf(collection) + 1) % DOCKER_COLLECTIONS.length]!;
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
