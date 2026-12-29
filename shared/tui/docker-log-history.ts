/**
 * Log history screen of the Docker module of the TUI (spec 0115, FR-009):
 * the sources that keep their logs, the days and the gaps of a source, and
 * the lines of a day, with the same commands as the CLI, the web and the MCP.
 *
 *   ┌ Log history · 2 sources ───────────────────────────────────────┐
 *   │ ! Saved logs may contain sensitive data …                       │
 *   │ Disk use ░░░░░░░░░░░░ 2.3 KB / 500 MB · 0%                      │
 *   │   SOURCE        KIND       STATE     RETENTION  SIZE            │
 *   │ ▶ app_web       service    ● on      7 days     2.0 KB          │
 *   └─────────────────────────────────────────────────────────────────┘
 *   ┌ Days of app_web ────────────────────────────────────────────────┐
 *   │ 2026-12-28   6 lines   1.1 KB   10:00:00 → 10:00:05             │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * `H` on the Docker screen opens it. `Enter` opens a source, then a day;
 * `Esc` goes back one level. `e` turns the history on or changes the days it
 * keeps (a form, then the plan of `--dry-run`, then `e` again), `d` turns it
 * off with a plan and `d` again (the saved lines stay), `x` clears it after
 * the name of the source is typed. On a day, `/` filters the text, `s` walks
 * the outputs, `n` and `p` walk the pages of the cursor and `u` reads again.
 * A line of a log is text of someone else: it goes through `plainText` and is
 * cut at the visible width. An answer that arrives after the screen closed,
 * the filter changed or another action began is dropped.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, fg, type CliRenderer, type TextChunk } from "@opentui/core";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { formatBytes } from "../tailscale/status.ts";
import { parseLastEnvelope } from "./docker-stacks.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit, plainText } from "./model.ts";
import { proxmoxForm, type FormProblem, type FormValues } from "./proxmox-form.ts";

type Row = Record<string, any>;
type Color = Theme["text"];
type Seg = [string, Color];
export type Runner = (args: string[], input?: string) => Promise<{ code: number; out: string }>;

/** Outputs that `s` walks on a day; `all` sends no `--stream`. */
export const HISTORY_STREAMS = ["all", "stdout", "stderr", "tty"] as const;
export type HistoryStream = (typeof HISTORY_STREAMS)[number];
/** Lines of a page of a day, as the default of `docker logs history read`. */
const PAGE_LIMIT = 200;
const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

/** What the Docker screen gives this part. */
export interface HistoryHost {
  run: Runner;
  access(): boolean;
  context(): { renderer: CliRenderer; theme: Theme } | undefined;
  refresh(): void;
  refreshKeys(): void;
}

/** A read of a command: loading, its data, its error, or the Docker access off. */
interface Load<T> {
  loading: boolean;
  data?: T;
  error?: string;
  off?: boolean;
}

interface DayState {
  source: Row;
  day: string;
  query: string;
  stream: HistoryStream;
  /** Cursor of each page read so far; the first page has none. */
  cursors: Array<string | undefined>;
  page: number;
  load: Load<Row>;
  scroll: number;
}

interface Job {
  key: string;
  action: string;
  name: string;
  display: string;
  plan: string[];
  run: (typed: string) => string[];
  /** Lines of the plan that come from its data. */
  facts: (data: Row) => Seg[][];
  /** The plan waits for the typed name of the source instead of the same key. */
  typed?: string;
  done: (data: Row) => string;
  /** What the bottom panel says while the command runs. */
  progress: string;
}

type Phase =
  | { kind: "idle" }
  | { kind: "planning"; job: Job }
  | { kind: "plan"; job: Job; data: Row }
  | { kind: "running"; job: Job; started: number }
  | { kind: "done"; job: Job; text: string }
  | { kind: "failed"; job: Job; text: string };

export interface HistoryPart {
  isOpen(): boolean;
  /** Opens on the list of sources; the selected row of the Docker screen seeds a new source. */
  open(seed?: { kind: "container" | "service"; ref: string }): void;
  /** Closes the screen and drops every read, plan and form. */
  close(): void;
  /** Builds the panels of the screen; called again when the TUI is rebuilt. */
  mount(renderer: CliRenderer, theme: Theme): BoxRenderable;
  paint(): void;
  keys(): ReadonlyArray<ScreenKey>;
  onKey(name: string): boolean;
}

const cli = (...args: string[]) => [manifest.bin, manifest.edition, ...args].join(" ");
const keyOf = (key: string, action: TextKey, press = key): ScreenKey => ({ key, action: tr(action), press });
const when = (iso: unknown) => (typeof iso === "string" && iso.length >= 19 ? iso.slice(0, 19).replace("T", " ") : "-");
const clock = (iso: unknown) => (typeof iso === "string" && iso.length >= 19 ? iso.slice(11, 19) : "-");
const sourceKey = (s: Row) => `${s.kind}/${s.source_key}`;
const kindWord = (kind: unknown) => tr(kind === "service" ? "dkh.kind.service" : "dkh.kind.container");
const days = (n: unknown) => tr(Number(n) === 1 ? "dkh.day.one" : "dkh.days", { n: Number(n ?? 0) });
const lines = (n: unknown) => tr(Number(n) === 1 ? "dkh.line.one" : "dkh.lines", { n: Number(n ?? 0) });

/** Message of a failed command, and whether it says the Docker access is off. */
function failure(out: string): { text: string; off: boolean } {
  const env = parseLastEnvelope(out);
  const text = String(env?.error?.message ?? out.trim().split("\n").filter(Boolean).at(-1) ?? "");
  return { text: plainText(text), off: env?.error?.details?.code === "docker_disabled" || text.startsWith("Docker access is off") };
}

/** A line of a log as one row of the screen: no terminal sequence, no break, cut at the visible width. */
export function logCell(text: string, width: number): string {
  const clean = plainText(text).replace(/\n/g, " ");
  if (Bun.stringWidth(clean) <= width) return clean;
  let out = "";
  let used = 0;
  for (const ch of clean) {
    const w = Bun.stringWidth(ch);
    if (used + w > width - 1) break;
    out += ch;
    used += w;
  }
  return `${out}…`;
}

/** Why the service has no lines for a stretch, in plain words; an unknown reason keeps its text. */
function gapReason(reason: unknown): string {
  if (reason === "engine_log_rotated") return tr("dkh.gap.rotated");
  return plainText(String(reason ?? "-"));
}

/** Percent of use that never rounds up to 100% before the cap. */
const percent = (used: number, max: number) => (max ? Math.min(100, Math.floor((used / max) * 100)) : 0);

export function createHistoryPart(host: HistoryHost): HistoryPart {
  let open = false;
  let seed: { kind: "container" | "service"; ref: string } | undefined;
  /** The seed picks the row once per visit. */
  let seeded = false;
  /** The container or service the person came from keeps no logs yet: `e` starts with it until another row is chosen. */
  let offer: { kind: "container" | "service"; ref: string } | undefined;
  let view: "sources" | "source" | "day" = "sources";
  let sources: Load<Row> = { loading: false };
  let row = 0;
  let dayRow = 0;
  const details = new Map<string, Load<Row>>();
  let day: DayState | undefined;
  let phase: Phase = { kind: "idle" };
  let notice: { text: string; tone: "warn" | "error" } | undefined;
  let form: { close: () => void } | undefined;
  let filtering = false;
  let ticker: ReturnType<typeof setInterval> | undefined;
  /** Grows on every open and close: an answer of an older visit is dropped. */
  let visit = 0;
  /** Grows on every read of a day: only the last one paints. */
  let dayRead = 0;

  let ui:
    | { renderer: CliRenderer; theme: Theme; root: BoxRenderable; top: BoxRenderable; warning: TextRenderable; info: TextRenderable; filterSlot: BoxRenderable; header: TextRenderable; body: ScrollBoxRenderable; bottom: BoxRenderable; bottomText: TextRenderable; slot: BoxRenderable }
    | undefined;
  let editor: InputRenderable | undefined;

  const refresh = () => {
    if (open) host.refresh();
  };
  const list = (): Row[] => (sources.data?.sources ?? []) as Row[];
  const selected = (): Row | undefined => list()[row];
  const current = (): Row | undefined => (view === "sources" ? selected() : (day?.source ?? openSource));
  let openSource: Row | undefined;

  const closeEditor = () => {
    if (!editor) return;
    editor.blur();
    editor.parent?.remove(editor);
    editor = undefined;
  };
  const stopTicker = () => {
    if (ticker) clearInterval(ticker);
    ticker = undefined;
  };
  const toIdle = () => {
    closeEditor();
    stopTicker();
    phase = { kind: "idle" };
    host.refreshKeys();
  };

  /* -------------------------------------------------------------- Reads */

  function readSources() {
    const id = visit;
    if (!host.access()) {
      sources = { loading: false, off: true };
      return refresh();
    }
    sources = { ...sources, loading: true, error: undefined, off: false };
    refresh();
    void host.run(["docker", "logs", "history", "sources", "--json"]).then(({ code, out }) => {
      if (id !== visit || !open) return;
      const env = parseLastEnvelope(out);
      if (code === 0 && env?.ok) {
        sources = { loading: false, data: env.data as Row };
        row = Math.min(row, Math.max(0, list().length - 1));
        if (seed && !seeded) {
          const at = list().findIndex((s) => s.kind === seed!.kind && s.source_key === seed!.ref);
          if (at >= 0) row = at;
          else if (list().length) {
            offer = seed;
            notice = { text: tr("dkh.offer", { name: seed.ref }), tone: "warn" };
          }
          seeded = true;
        }
        if (offer) {
          const at = list().findIndex((s) => s.kind === offer!.kind && s.source_key === offer!.ref);
          if (at >= 0) {
            row = at;
            offer = undefined;
          }
        }
        // The open source follows the list: turning it off or changing its days shows at once.
        if (openSource) openSource = list().find((s) => sourceKey(s) === sourceKey(openSource!)) ?? openSource;
      } else {
        const why = failure(out);
        sources = { loading: false, error: why.text, off: why.off };
      }
      refresh();
    });
  }

  function readShow(source: Row, force = false) {
    const key = sourceKey(source);
    const known = details.get(key);
    if (known && !force && (known.loading || known.data || known.error)) return;
    const id = visit;
    const entry: Load<Row> = { loading: true, data: known?.data };
    details.set(key, entry);
    void host.run(["docker", "logs", "history", "show", String(source.kind), String(source.source_key), "--json"]).then(({ code, out }) => {
      if (id !== visit || details.get(key) !== entry) return;
      const env = parseLastEnvelope(out);
      entry.loading = false;
      if (code === 0 && env?.ok) entry.data = env.data as Row;
      else {
        const why = failure(out);
        entry.error = why.text;
        entry.off = why.off;
      }
      refresh();
    });
  }

  function readDay() {
    if (!day) return;
    const state = day;
    const id = ++dayRead;
    state.scroll = 0;
    if (!host.access()) {
      state.load = { loading: false, off: true };
      return refresh();
    }
    state.load = { loading: true };
    refresh();
    const cursor = state.cursors[state.page];
    const args = [
      "docker", "logs", "history", "read", String(state.source.kind), String(state.source.source_key), "--day", state.day,
      ...(state.query ? [`--query=${state.query}`] : []),
      ...(state.stream !== "all" ? ["--stream", state.stream] : []),
      "--limit", String(PAGE_LIMIT),
      ...(cursor ? ["--cursor", cursor] : []),
      "--json",
    ];
    void host.run(args).then(({ code, out }) => {
      // A closed day, another filter or another page asked later: this answer is old.
      if (id !== dayRead || day !== state || !open) return;
      const env = parseLastEnvelope(out);
      if (code === 0 && env?.ok) state.load = { loading: false, data: env.data as Row };
      else {
        const why = failure(out);
        state.load = { loading: false, error: why.text, off: why.off };
      }
      refresh();
    });
  }

  const reloadAll = () => {
    details.clear();
    readSources();
    const source = current();
    if (source && view !== "sources") readShow(source, true);
  };

  /* --------------------------------------------------------------- Jobs */

  const base = (sub: string, source: { kind: string; ref: string }) => ["docker", "logs", "history", sub, source.kind, source.ref];

  function enableJob(kind: string, ref: string, retention: number): Job {
    const args = [...base("enable", { kind, ref }), "--retention-days", String(retention)];
    return {
      key: "e", action: tr("dkh.a.enable"), name: ref, progress: tr("dkh.r.enable", { name: ref }), display: cli(...args), plan: args,
      run: () => [...args, "--yes"],
      facts: (data) => [
        [[`! ${tr("dkh.warning")}`, ui!.theme.warn]],
        [[tr("dkh.plan.keep", { days: days(data.retention_days ?? retention), max: formatBytes(Number(data.max_bytes ?? 0)) }), ui!.theme.text]],
      ],
      done: () => tr("dkh.done.enable", { name: ref, days: days(retention) }),
    };
  }

  function disableJob(source: Row): Job {
    const args = base("disable", { kind: String(source.kind), ref: String(source.source_key) });
    return {
      key: "d", action: tr("dkh.a.disable"), name: String(source.source_key), progress: tr("dkh.r.disable", { name: String(source.source_key) }), display: cli(...args), plan: args,
      run: () => [...args, "--yes"],
      facts: () => [[[tr("dkh.kept"), ui!.theme.text]]],
      done: () => tr("dkh.done.disable", { name: String(source.source_key) }),
    };
  }

  function clearJob(source: Row): Job {
    const name = String(source.source_key);
    const args = base("clear", { kind: String(source.kind), ref: name });
    return {
      key: "x", action: tr("dkh.a.clear"), name, progress: tr("dkh.r.clear", { name }), display: cli(...args), plan: args, typed: name,
      run: (typed) => [...args, "--confirm-name", typed],
      facts: (data) => [[[tr("dkh.plan.clear", { days: days(data.days_count), lines: lines(data.line_count), size: formatBytes(Number(data.size_bytes ?? 0)) }), ui!.theme.text]]],
      done: (data) => tr("dkh.done.clear", { name, days: days(data.removed_days), size: formatBytes(Number(data.removed_bytes ?? 0)) }),
    };
  }

  function plan(job: Job) {
    closeEditor();
    notice = undefined;
    if (!host.access()) {
      notice = { text: tr("dk.off"), tone: "warn" };
      return refresh();
    }
    phase = { kind: "planning", job };
    host.refreshKeys();
    refresh();
    const id = visit;
    void host.run([...job.plan, "--dry-run", "--json"]).then(({ code, out }) => {
      if (id !== visit || phase.kind !== "planning" || phase.job !== job) return;
      const env = parseLastEnvelope(out);
      phase = code === 0 && env?.ok ? { kind: "plan", job, data: (env.data ?? {}) as Row } : { kind: "failed", job, text: failure(out).text };
      host.refreshKeys();
      refresh();
    });
  }

  function execute(job: Job, typed = "") {
    closeEditor();
    phase = { kind: "running", job, started: Date.now() };
    stopTicker();
    ticker = setInterval(refresh, 1000);
    ticker.unref?.();
    host.refreshKeys();
    refresh();
    const id = visit;
    void host.run([...job.run(typed), "--json"]).then(({ code, out }) => {
      // The screen closed or another action began meanwhile: what is open now stays.
      if (id !== visit) return;
      // Left with Esc in the same visit: the result is not shown, but the list reads the new state.
      if (phase.kind !== "running" || phase.job !== job) return reloadAll();
      stopTicker();
      const env = parseLastEnvelope(out);
      phase = code === 0 && env?.ok ? { kind: "done", job, text: job.done((env.data ?? {}) as Row) } : { kind: "failed", job, text: failure(out).text };
      // Nothing is left to read in a cleared source, which stays in the list: its own levels close.
      if (job.key === "x" && phase.kind === "done") {
        view = "sources";
        day = undefined;
        openSource = undefined;
      }
      host.refreshKeys();
      reloadAll();
    });
  }

  function enableForm() {
    const ctx = host.context();
    if (!ctx || form) return;
    const source = view === "sources" && offer ? undefined : current();
    const initial: FormValues = source
      ? { kind: String(source.kind), name: String(source.source_key), days: String(source.retention_days ?? 7) }
      : { kind: seed?.kind ?? "container", name: seed?.ref ?? "", days: "7" };
    notice = undefined;
    form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("dkh.f.title"),
      fields: [
        { id: "kind", label: "dkh.f.kind", help: () => `! ${tr("dkh.warning")}`, options: () => [{ value: "container", label: tr("dkh.kind.container") }, { value: "service", label: tr("dkh.kind.service") }] },
        { id: "name", label: "dkh.f.name", help: () => tr("dkh.h.name"), maxLength: 128 },
        { id: "days", label: "dkh.f.days", help: () => tr("dkh.h.days"), maxLength: 3 },
      ],
      initial,
    }, (values): FormProblem | undefined => {
      const name = (values.name ?? "").trim();
      if (!NAME.test(name)) return { field: "name", message: tr("dkh.v.name") };
      const n = Number((values.days ?? "").trim());
      if (!/^\d+$/.test((values.days ?? "").trim()) || n < 1 || n > 90) return { field: "days", message: tr("dkh.v.days") };
      // The form closes first; the plan runs with what it gave.
      queueMicrotask(() => plan(enableJob(values.kind === "service" ? "service" : "container", name, n)));
      return undefined;
    }, () => {
      form = undefined;
      host.refreshKeys();
      refresh();
    });
  }

  /* -------------------------------------------------------------- Paint */

  // A line break takes the color of the line it opens; every line has at least one segment.
  const styled = (all: Seg[][]) => new StyledText(all.filter((l) => l.length).flatMap((l, i): TextChunk[] => [...(i ? [fg(l[0]![1])("\n")] : []), ...l.map(([text, color]) => fg(color)(text))]));

  function mount(renderer: CliRenderer, theme: Theme): BoxRenderable {
    closeEditor();
    const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
    const top = panel(renderer, theme, { title: "", flexGrow: 1, active: true });
    const warning = new TextRenderable(renderer, { content: "", fg: theme.warn, wrapMode: "word", flexShrink: 0 });
    const info = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", height: 1, flexShrink: 0 });
    const filterSlot = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
    const header = new TextRenderable(renderer, { content: "", fg: theme.textDim, wrapMode: "none", height: 1, flexShrink: 0 });
    const body = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
    top.add(warning);
    top.add(info);
    top.add(filterSlot);
    top.add(header);
    top.add(body);
    const bottom = panel(renderer, theme, { title: "", height: 8 });
    const bottomText = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "word", flexGrow: 1 });
    const slot = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
    bottom.add(bottomText);
    bottom.add(slot);
    root.add(top);
    root.add(bottom);
    ui = { renderer, theme, root, top, warning, info, filterSlot, header, body, bottom, bottomText, slot };
    return root;
  }

  const addRow = (segs: Seg[], active = false, onClick?: () => void) => {
    const { renderer, theme, body } = ui!;
    const l = new TextRenderable(renderer, { content: styled([segs]), fg: theme.text, wrapMode: "none", height: 1, flexShrink: 0 });
    l.bg = active ? theme.surfaceHigh : theme.surface;
    if (onClick) l.onMouseDown = onClick;
    body.add(l);
    return l;
  };

  /** Columns that fit, in the order of importance; the rest leave on narrow terminals. */
  const fitColumns = (all: Array<[string, number]>, order: number[], room: number) => {
    const keep: number[] = [];
    let used = 2;
    for (const c of order) {
      if (used + all[c]![1] > room && keep.length) continue;
      keep.push(c);
      used += all[c]![1];
    }
    return keep.sort((a, b) => a - b);
  };

  /** The state of a read that has nothing to show: the lines that explain it, or nothing. */
  function stateLines(load: Load<unknown>, loading: TextKey): Seg[][] | undefined {
    const { theme } = ui!;
    if (load.off) return [[[`! ${tr("dk.off")}`, theme.warn]], [[tr("dk.offHint"), theme.textDim]]];
    if (load.error) return [[[`✗ ${tr("dkh.readFailed", { message: load.error })}`, theme.error]], [[tr("dkh.retry"), theme.textDim]]];
    if (load.loading && !load.data) return [[[`… ${tr(loading)}`, theme.textDim]]];
    return undefined;
  }

  const meter = (used: number, max: number, width: number) => {
    const fill = max ? Math.min(width, Math.round((used / max) * width)) : 0;
    return "█".repeat(fill) + "░".repeat(width - fill);
  };

  function paintSources() {
    const { theme, renderer, top, info, header } = ui!;
    const data = sources.data;
    top.title = ` ${tr("dkh.title")}${data ? ` · ${tr(list().length === 1 ? "dkh.source.one" : "dkh.sources", { n: list().length })}` : ""} `;
    const shown = stateLines(sources, "dkh.loading");
    if (shown) {
      info.content = "";
      header.content = "";
      for (const l of shown) addRow(l);
      return;
    }
    const used = Number(data?.total_bytes ?? 0);
    const max = Number(data?.max_bytes ?? 0);
    const pct = percent(used, max);
    info.content = styled([[
      [`${tr("dkh.usage")} `, theme.textDim],
      [meter(used, max, 12), pct >= 90 ? theme.error : pct >= 75 ? theme.warn : theme.ok],
      [` ${formatBytes(used)} / ${formatBytes(max)} · ${pct}%`, theme.textStrong],
    ]]);
    if (!list().length) {
      header.content = "";
      addRow([[tr("dkh.empty"), theme.textStrong]]);
      addRow([[tr("dkh.emptyWhat"), theme.textDim]]);
      addRow([[tr("dkh.emptyHow"), theme.accent]]);
      return;
    }
    const all: Array<[string, number]> = [[tr("dkh.col.source"), 22], [tr("dkh.col.kind"), 11], [tr("dkh.col.state"), 13], [tr("dkh.col.retention"), 11], [tr("dkh.col.lines"), 9], [tr("dkh.col.size"), 10], [tr("dkh.col.last"), 21], [tr("dkh.col.status"), 10]];
    const cols = fitColumns(all, [0, 2, 3, 5, 1, 7, 4, 6], renderer.width - 8);
    header.content = `  ${cols.map((c) => fit(all[c]![0].toLocaleUpperCase(), all[c]![1])).join("")}`;
    let chosen: TextRenderable | undefined;
    list().forEach((s, i) => {
      const active = i === row;
      const cell = (c: number): Seg => {
        const w = all[c]![1];
        if (c === 0) return [fit(logCell(String(s.source_key), w - 1), w), active ? theme.textStrong : theme.text];
        if (c === 1) return [fit(kindWord(s.kind), w), theme.textDim];
        if (c === 2) return s.enabled ? [fit(`● ${tr("dkh.on")}`, w), theme.ok] : [fit(`○ ${tr("dkh.off")}`, w), theme.textDim];
        if (c === 3) return [fit(days(s.retention_days), w), theme.text];
        if (c === 4) return [fit(String(s.total_lines ?? 0), w), theme.textDim];
        if (c === 5) return [fit(formatBytes(Number(s.total_bytes ?? 0)), w), theme.text];
        if (c === 6) return [fit(when(s.last_collected_at), w), theme.textDim];
        return s.last_error ? [fit(`✗ ${tr("dkh.status.error")}`, w), theme.error] : [fit(`✓ ${tr("dkh.status.ok")}`, w), theme.ok];
      };
      const l = addRow([[active ? "▶ " : "  ", theme.accent], ...cols.map(cell)], active, () => {
        row = i;
        offer = undefined;
        cancelPlan();
        refresh();
      });
      if (active) chosen = l;
    });
    if (chosen) ui!.body.scrollChildIntoView(chosen);
  }

  /** Lines about a source: its days (or a short count), its gaps and its last error. */
  function sourceLines(source: Row, withDays: boolean): Seg[][] {
    const { theme } = ui!;
    const entry = details.get(sourceKey(source));
    readShow(source);
    const out: Seg[][] = [];
    if (source.last_error) out.push([[`✗ ${tr("dkh.lastError")} `, theme.error], [logCell(String(source.last_error), 200), theme.error]]);
    if (!entry || (entry.loading && !entry.data)) return [...out, [[`… ${tr("dkh.readingDays")}`, theme.textDim]]];
    if (entry.off) return [...out, [[`! ${tr("dk.off")}`, theme.warn]]];
    if (entry.error && !entry.data) return [...out, [[`✗ ${entry.error}`, theme.error]], [[tr("dkh.retry"), theme.textDim]]];
    const daysOf = (entry.data?.days ?? []) as Row[];
    const gaps = (entry.data?.gaps ?? []) as Row[];
    if (withDays) {
      if (!daysOf.length) out.push([[tr("dkh.noDays"), theme.textDim]]);
      for (const d of daysOf) out.push([[`${d.day}   `, theme.textStrong], [`${fit(lines(d.line_count), 11)}${fit(formatBytes(Number(d.size_bytes ?? 0)), 9)}`, theme.text], [`${clock(d.first_ts)} → ${clock(d.last_ts)}`, theme.textDim]]);
    } else {
      out.push([[tr("dkh.facts", { days: days(source.retention_days), saved: days(source.days_count), lines: lines(source.total_lines), size: formatBytes(Number(source.total_bytes ?? 0)) }), theme.text]]);
      out.push([[`${tr("dkh.cursor")} `, theme.textDim], [when(source.cursor_ts), theme.text], [`  ·  ${tr("dkh.lastRead")} `, theme.textDim], [when(source.last_collected_at), theme.text]]);
    }
    for (const g of gaps) out.push(...gapLines(g));
    return out;
  }

  const gapLines = (g: Row): Seg[][] => {
    const { theme } = ui!;
    return [[[`! ${tr("dkh.gap")} `, theme.warn], [`${when(g.from_ts)} → ${when(g.to_ts)}`, theme.textStrong], [`: ${gapReason(g.reason)}`, theme.text]]];
  };

  function paintSource() {
    const { theme, top, info, header } = ui!;
    const source = openSource!;
    top.title = ` ${tr("dkh.title")} · ${logCell(String(source.source_key), 40)} `;
    info.content = styled([[[`${kindWord(source.kind)}  ·  `, theme.textDim], source.enabled ? [`● ${tr("dkh.on")}`, theme.ok] : [`○ ${tr("dkh.off")}`, theme.textDim], [`  ·  ${days(source.retention_days)}`, theme.text]]]);
    const entry = details.get(sourceKey(source));
    readShow(source);
    const shown = entry ? stateLines(entry, "dkh.readingDays") : [[[`… ${tr("dkh.readingDays")}`, theme.textDim]] as Seg[]];
    if (shown) {
      header.content = "";
      for (const l of shown) addRow(l);
      return;
    }
    const daysOf = (entry!.data?.days ?? []) as Row[];
    if (!daysOf.length) {
      header.content = "";
      addRow([[tr("dkh.noDays"), theme.textDim]]);
      return;
    }
    dayRow = Math.min(dayRow, daysOf.length - 1);
    header.content = `  ${fit(tr("dkh.col.day").toLocaleUpperCase(), 13)}${fit(tr("dkh.col.lines").toLocaleUpperCase(), 12)}${fit(tr("dkh.col.size").toLocaleUpperCase(), 10)}${tr("dkh.col.period").toLocaleUpperCase()}`;
    let chosen: TextRenderable | undefined;
    daysOf.forEach((d, i) => {
      const active = i === dayRow;
      const l = addRow([[active ? "▶ " : "  ", theme.accent], [fit(String(d.day), 13), active ? theme.textStrong : theme.text], [fit(lines(d.line_count), 12), theme.text], [fit(formatBytes(Number(d.size_bytes ?? 0)), 10), theme.textDim], [`${clock(d.first_ts)} → ${clock(d.last_ts)}`, theme.textDim]], active, () => {
        dayRow = i;
        cancelPlan();
        refresh();
      });
      if (active) chosen = l;
    });
    if (chosen) ui!.body.scrollChildIntoView(chosen);
  }

  const streamWord = (s: HistoryStream) => (s === "all" ? tr("dkh.stream.all") : s);

  function paintDay() {
    const { theme, renderer, top, info, header, body, filterSlot } = ui!;
    const state = day!;
    top.title = ` ${tr("dkh.title")} · ${logCell(String(state.source.source_key), 40)} · ${state.day} `;
    info.content = filtering
      ? styled([[[tr("dkh.filterPrompt"), theme.accent]]])
      : styled([[[`${tr("dkh.text")} `, theme.textDim], [state.query ? logCell(state.query, 40) : "-", theme.textStrong], [`  ·  ${tr("dkh.output")} `, theme.textDim], [streamWord(state.stream), theme.textStrong]]]);
    if (filtering && !editor) {
      const input = new InputRenderable(renderer, { value: state.query, maxLength: 512, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      input.on(InputRenderableEvents.ENTER, () => {
        filtering = false;
        const query = input.value.trim();
        closeEditor();
        host.refreshKeys();
        if (query !== state.query) {
          state.query = query;
          restartDay();
        } else refresh();
      });
      editor = input;
      filterSlot.add(input);
      input.focus();
    }
    const shown = stateLines(state.load, "dkh.readingLines");
    if (shown) {
      header.content = "";
      for (const l of shown) addRow(l);
      return;
    }
    const entries = (state.load.data?.entries ?? []) as Row[];
    if (!entries.length) {
      header.content = "";
      addRow([[tr(state.query || state.stream !== "all" ? "dkh.noMatch" : "dkh.noLines"), theme.textDim]]);
      return;
    }
    const originWidth = Math.min(26, Math.max(8, ...entries.map((e) => Bun.stringWidth(logCell([e.task, e.node].filter(Boolean).join("@"), 26)) + 2)));
    const room = Math.max(10, renderer.width - 6 - 10 - 8 - originWidth);
    header.content = `${fit(tr("dkh.col.time").toLocaleUpperCase(), 10)}${fit(tr("dkh.col.output").toLocaleUpperCase(), 8)}${fit(tr("dkh.col.task").toLocaleUpperCase(), originWidth)}${tr("dkh.col.line").toLocaleUpperCase()}`;
    const height = Math.max(1, body.height || renderer.height - 14);
    state.scroll = Math.min(state.scroll, Math.max(0, entries.length - height));
    for (const e of entries.slice(state.scroll)) {
      const origin = logCell([e.task, e.node].filter(Boolean).join("@") || "-", originWidth - 2);
      const tone = e.stream === "stderr" ? theme.error : e.stream === "tty" ? theme.textDim : theme.ok;
      addRow([[fit(clock(e.ts), 10), theme.textDim], [fit(String(e.stream), 8), tone], [fit(origin, originWidth), theme.accentSecondary], [logCell(String(e.line ?? ""), room), e.stream === "stderr" ? theme.error : theme.text]]);
    }
  }

  /** Bottom panel of a day: the page, the lines cut and skipped, and the gaps of the day. */
  function dayLines(): Seg[][] {
    const { theme } = ui!;
    const state = day!;
    const data = state.load.data;
    if (!data) return [[[tr("dkh.page", { n: state.page + 1 }), theme.textDim]]];
    const entries = (data.entries ?? []) as Row[];
    const out: Seg[][] = [[
      [tr("dkh.page", { n: state.page + 1 }), theme.textStrong],
      [`  ·  ${lines(entries.length)}`, theme.text],
      [data.next_cursor ? `  ·  ${tr("dkh.nextHint")}` : "", theme.textDim],
      [state.page > 0 ? `  ·  ${tr("dkh.prevHint")}` : "", theme.textDim],
    ]];
    const cut = entries.filter((e) => e.truncated).length;
    if (cut) out.push([[`! ${tr(cut === 1 ? "dkh.truncated.one" : "dkh.truncated", { n: cut })}`, theme.warn]]);
    const corrupt = Number(data.corrupt_lines ?? 0);
    if (corrupt) out.push([[`! ${tr(corrupt === 1 ? "dkh.corrupt.one" : "dkh.corrupt", { n: corrupt })}`, theme.warn]]);
    for (const g of (data.gaps ?? []) as Row[]) out.push(...gapLines(g));
    if (state.source.last_error) out.push([[`✗ ${tr("dkh.lastError")} `, theme.error], [logCell(String(state.source.last_error), 200), theme.error]]);
    return out;
  }

  /** The bottom panel shows a plan, a run or a result before anything else. */
  function phaseLines(): { title: string; tone: Color; lines: Seg[][]; typed?: string } | undefined {
    const { theme } = ui!;
    if (phase.kind === "idle") return undefined;
    const { job } = phase;
    const title = ` ${tr("dk.plan")} · ${job.action} · ${logCell(job.name, 40)} `;
    if (phase.kind === "planning") return { title, tone: theme.warn, lines: [[[`… ${tr("dk.planning")}`, theme.textDim]]] };
    if (phase.kind === "running") {
      const seconds = Math.floor((Date.now() - phase.started) / 1000);
      return { title: ` ${job.action} · ${job.name} `, tone: theme.accent, lines: [[[`… ${job.progress}`, theme.accent], [`  ${seconds} s`, theme.textDim]], [[job.display, theme.textDim]]] };
    }
    if (phase.kind === "done") return { title: ` ${job.action} · ${job.name} `, tone: theme.ok, lines: [[[`✓ ${phase.text}`, theme.ok]]] };
    if (phase.kind === "failed") return { title: ` ${job.action} · ${job.name} `, tone: theme.error, lines: [[[`✗ ${phase.text}`, theme.error]], [[tr("dkh.leave"), theme.textDim]]] };
    // What to do comes first, so a short terminal still shows it; then the facts and the command.
    return {
      title, tone: theme.warn, typed: job.typed,
      lines: [
        [[job.typed ? tr("dkh.plan.typed", { name: job.typed }) : tr("dkh.plan.again", { key: job.key, action: job.action.toLocaleLowerCase() }), theme.textStrong]],
        ...job.facts(phase.data),
        [[`${tr("dks.plan.command")} `, theme.textDim], [`${job.display}${job.typed ? ` --confirm-name ${job.typed}` : ""}`, theme.accent]],
      ],
    };
  }

  function mountTyped(expected: string) {
    if (editor || !ui) return;
    const { renderer, theme, slot } = ui;
    const input = new InputRenderable(renderer, { value: "", maxLength: 128, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
    input.on(InputRenderableEvents.ENTER, () => {
      if (phase.kind !== "plan") return;
      if (input.value.trim() !== expected) {
        notice = { text: tr("dks.plan.mismatch", { name: expected }), tone: "error" };
        return refresh();
      }
      notice = undefined;
      execute(phase.job, expected);
    });
    for (const child of slot.getChildren()) slot.remove(child);
    editor = input;
    slot.add(input);
    input.focus();
  }

  function paint() {
    if (!ui || !open) return;
    const { theme, renderer, body, bottom, bottomText, warning, slot } = ui;
    for (const child of body.getChildren()) body.remove(child);
    warning.content = `! ${tr("dkh.warning")}`;
    const short = renderer.height < 30;
    if (view === "sources") paintSources();
    else if (view === "source") paintSource();
    else paintDay();

    const shown = phaseLines();
    let content: Seg[][];
    if (shown) {
      bottom.title = shown.title;
      bottom.borderColor = shown.tone;
      content = shown.lines;
      if (shown.typed) mountTyped(shown.typed);
      else if (!filtering) closeEditor();
    } else {
      if (!filtering) closeEditor();
      for (const child of slot.getChildren()) slot.remove(child);
      bottom.borderColor = theme.border;
      const source = current();
      if (view === "day") {
        bottom.title = ` ${tr("dkh.pageTitle")} `;
        content = dayLines();
      } else if (view === "source" && source) {
        bottom.title = ` ${tr("dkh.sourceTitle", { name: logCell(String(source.source_key), 40) })} `;
        content = sourceLines(source, false);
      } else if (source) {
        bottom.title = ` ${tr("dkh.daysOf", { name: logCell(String(source.source_key), 40) })} `;
        content = sourceLines(source, true);
      } else {
        bottom.title = ` ${tr("dk.details")} `;
        content = sources.data ? [[[tr("dkh.emptyHow"), theme.textDim]]] : [];
      }
    }
    if (notice) content = [...content, [[notice.text, notice.tone === "error" ? theme.error : theme.warn]]];
    // Rows the lines take, with the wrap of the long ones, plus the borders and the typed name.
    const room = Math.max(20, renderer.width - 6);
    const rows = content.reduce((sum, l) => sum + Math.max(1, Math.ceil(l.reduce((n, [text]) => n + Bun.stringWidth(text), 0) / room)), 0);
    const wanted = rows + 2 + (shown?.typed ? 1 : 0);
    bottom.height = Math.max(short ? 6 : 8, Math.min(Math.floor(renderer.height * (short ? 0.4 : 0.45)), wanted));
    bottomText.content = styled(content);
  }

  /* --------------------------------------------------------------- Keys */

  const say = (key: TextKey) => {
    notice = { text: tr(key), tone: "warn" };
    refresh();
    return true;
  };

  const cancelPlan = () => {
    if (phase.kind !== "idle" && phase.kind !== "running") toIdle();
    notice = undefined;
  };

  function restartDay() {
    if (!day) return;
    day.page = 0;
    day.cursors = [undefined];
    readDay();
  }

  function openDay(source: Row, d: string) {
    ++dayRead;
    day = { source, day: d, query: "", stream: "all", cursors: [undefined], page: 0, load: { loading: true }, scroll: 0 };
    view = "day";
    host.refreshKeys();
    readDay();
  }

  function back() {
    filtering = false;
    closeEditor();
    if (view === "day") {
      ++dayRead;
      day = undefined;
      view = "source";
    } else if (view === "source") {
      view = "sources";
      openSource = undefined;
    } else return close();
    host.refreshKeys();
    refresh();
  }

  function close() {
    if (!open) return;
    form?.close();
    form = undefined;
    ++visit;
    ++dayRead;
    toIdle();
    open = false;
    filtering = false;
    day = undefined;
    openSource = undefined;
    notice = undefined;
    details.clear();
    host.refreshKeys();
    host.refresh();
  }

  function onKey(name: string): boolean {
    if (!open) return false;
    if (form) return true;
    if (filtering) {
      if (name === "escape") {
        filtering = false;
        closeEditor();
        host.refreshKeys();
        refresh();
        return true;
      }
      return false;
    }
    if (phase.kind === "planning" || phase.kind === "running") {
      // Esc still leaves; the answer of the command is then dropped.
      if (name === "escape") {
        toIdle();
        back();
        return true;
      }
      return name !== "q";
    }
    if (phase.kind === "plan") {
      const { job } = phase;
      if (!job.typed && name === job.key) {
        execute(job);
        return true;
      }
      cancelPlan();
      refresh();
      if (name === "escape" || !["j", "k", "up", "down"].includes(name)) return true;
    } else if (phase.kind === "done" || phase.kind === "failed") {
      toIdle();
      refresh();
      if (name === "escape") return true;
    }
    if (notice && name !== "escape") notice = undefined;

    const enter = name === "return" || name === "enter";
    if (name === "escape") {
      back();
      return true;
    }
    if (name === "u") {
      if (view === "day") readDay();
      else reloadAll();
      return true;
    }
    if (view === "day" && day) {
      const state = day;
      const entries = (state.load.data?.entries ?? []) as Row[];
      if (name === "/") {
        filtering = true;
        host.refreshKeys();
        refresh();
        return true;
      }
      if (name === "s") {
        state.stream = HISTORY_STREAMS[(HISTORY_STREAMS.indexOf(state.stream) + 1) % HISTORY_STREAMS.length]!;
        restartDay();
        return true;
      }
      if (name === "n" || name === "pagedown") {
        const next = state.load.data?.next_cursor;
        if (state.load.loading || !next) return say("dkh.lastPage");
        state.cursors[state.page + 1] = String(next);
        state.page++;
        readDay();
        return true;
      }
      if (name === "p" || name === "pageup") {
        if (state.load.loading || state.page === 0) return say("dkh.firstPage");
        state.page--;
        readDay();
        return true;
      }
      if (name === "j" || name === "down") state.scroll = Math.min(state.scroll + 1, Math.max(0, entries.length - 1));
      else if (name === "k" || name === "up") state.scroll = Math.max(0, state.scroll - 1);
      else return !["?", "q", "L", "T", "P", "E"].includes(name) && !/^[0-9]$/.test(name);
      refresh();
      return true;
    }

    const source = current();
    if (name === "e") {
      if (!host.access() || sources.off) return say("dk.off");
      enableForm();
      return true;
    }
    if (name === "d") {
      if (!source) return say("dkh.select");
      if (!source.enabled) return say("dkh.alreadyOff");
      plan(disableJob(source));
      return true;
    }
    if (name === "x") {
      if (!source) return say("dkh.select");
      plan(clearJob(source));
      return true;
    }
    if (view === "sources") {
      if (enter) {
        if (!source) return true;
        offer = undefined;
        openSource = source;
        view = "source";
        dayRow = 0;
        readShow(source, true);
        host.refreshKeys();
        refresh();
        return true;
      }
      if (["j", "k", "up", "down"].includes(name)) offer = undefined;
      if (name === "j" || name === "down") row = Math.min(row + 1, Math.max(0, list().length - 1));
      else if (name === "k" || name === "up") row = Math.max(0, row - 1);
      else return !["?", "q", "L", "T", "P", "E"].includes(name) && !/^[0-9]$/.test(name);
      refresh();
      return true;
    }
    const daysOf = ((details.get(sourceKey(openSource!))?.data?.days ?? []) as Row[]);
    if (enter) {
      const d = daysOf[dayRow];
      if (d) openDay(openSource!, String(d.day));
      return true;
    }
    if (name === "j" || name === "down") dayRow = Math.min(dayRow + 1, Math.max(0, daysOf.length - 1));
    else if (name === "k" || name === "up") dayRow = Math.max(0, dayRow - 1);
    else return !["?", "q", "L", "T", "P", "E"].includes(name) && !/^[0-9]$/.test(name);
    refresh();
    return true;
  }

  function keys(): ReadonlyArray<ScreenKey> {
    const esc = { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" };
    if (filtering) return [{ key: "Enter", action: tr("dkh.k.apply"), press: "return" }, { key: "Esc", action: tr("dks.k.cancel"), press: "escape" }];
    if (phase.kind === "plan") {
      return phase.job.typed
        ? [{ key: "Enter", action: tr("dks.k.confirm"), press: "return" }, { key: "Esc", action: tr("dks.k.cancel"), press: "escape" }]
        : [keyOf(phase.job.key, "dks.k.confirm"), { key: "Esc", action: tr("dks.k.cancel"), press: "escape" }];
    }
    if (view === "day") return [keyOf("/", "dkh.k.filter"), keyOf("s", "dkh.k.output"), keyOf("n", "dkh.k.next"), keyOf("p", "dkh.k.prev"), keyOf("j/k", "dk.logs.key.scroll", "j"), keyOf("u", "key.refresh"), esc];
    // Actions come first: on a narrow bar the navigation leaves, and the help lists every key.
    return [keyOf("Enter", "dkh.k.open", "return"), keyOf("e", "dkh.k.enable"), keyOf("d", "dkh.k.disable"), keyOf("x", "dkh.k.clear"), esc, keyOf("j/k", "key.item", "j"), keyOf("u", "key.refresh")];
  }

  return {
    isOpen: () => open,
    open: (from) => {
      ++visit;
      ++dayRead;
      open = true;
      seed = from;
      seeded = false;
      offer = undefined;
      view = "sources";
      row = 0;
      dayRow = 0;
      day = undefined;
      openSource = undefined;
      filtering = false;
      notice = undefined;
      toIdle();
      details.clear();
      sources = { loading: true };
      host.refreshKeys();
      readSources();
    },
    close,
    mount,
    paint,
    keys,
    onKey,
  };
}
