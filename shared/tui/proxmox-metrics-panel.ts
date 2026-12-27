/**
 * Panel of the history of use of the Proxmox screen (spec 0107, FR-008): the charts
 * of a node, a guest or a storage, the top consumers and the forecast of the
 * storages, one part at a time, over the whole width of the tab.
 *
 * It draws with the pieces of the screen, as the panel of a node does, and only
 * reads: it has no plan and no confirmation. Each read asks for the points that the
 * charts show, and again when the terminal changes. What was read stays for a
 * minute, by what was asked, so going back to a period does not wait.
 */
import { bold, BoxRenderable, fg, StyledText, TextRenderable, type TextChunk } from "@opentui/core";
import type { ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { METRIC_CONSOLIDATIONS, METRIC_TIMEFRAMES, TOP_METRICS, type MetricConsolidation, type MetricHistory, type MetricSeries, type MetricTimeframe, type StorageForecast, type StorageForecasts, type TopConsumer, type TopConsumers, type TopMetric } from "../proxmox/metrics.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit } from "./model.ts";
import { failureOf, guestState, readHistory, storageRows, type Failure, type StateLook } from "./proxmox-data.ts";
import {
  ceilingOf, cellsOf, chartRows, columnsOf, forecastBasis, forecastState, GAP, gapsOf, METRIC_KEYS, METRIC_PARTS, numberText, pairOf, percentText, rangeText, trendText, warningText, whenText,
  type HistoryTarget, type MetricPart, type MetricReads, type MetricRequest,
} from "./proxmox-metrics.ts";
import type { NodeKit } from "./proxmox-node-panel.ts";
import { nodeFailure } from "./proxmox-node.ts";
import { clean } from "./virtual-details.ts";

type Color = Theme["text"];

/** What the panel takes of the screen: none of it changes the server. */
export interface HistoryKit extends Pick<NodeKit, "ctx" | "box" | "server" | "open" | "browsing" | "busy" | "settle" | "notice" | "paint" | "load" | "color" | "clear" | "line" | "buttons" | "title" | "look" | "bar" | "sizes" | "failure" | "hint"> {
  /** Goes to a guest, over the list of them. */
  guest(vmid: number): void;
}

/** Pause between two reads of the same history: Proxmox writes a point a minute, at most. */
const FRESH_MS = 60_000;
/** Pause before a change of size reads again, for who drags the window. */
const RESIZE_MS = 150;
/** Room of the scale beside a chart, with the space after it. */
const SCALE = 11;
/** Width of the panel from which two charts fit side by side. */
const TWO_COLUMNS = 120;
const BETWEEN = 3;

type Read = { value?: MetricReads[MetricPart]; failure?: Failure; at: number; points?: number };

export function createHistoryPanel(kit: HistoryKit) {
  let target: HistoryTarget = { kind: "node", name: "" };
  let part: MetricPart = "use";
  let timeframe: MetricTimeframe = "day";
  let cf: MetricConsolidation = "average";
  let metric: TopMetric = "cpu";
  /** The consumers are only of the node of the target. */
  let scoped = false;
  const picks: Record<"top" | "forecast", string> = { top: "", forecast: "" };
  /** Answers by server and by what was asked, without the points. */
  const reads = new Map<string, Read>();
  const versions = new Map<string, number>();
  let resizing: ReturnType<typeof setTimeout> | undefined;
  /** Line the list last scrolled to: a new read of the same one leaves the scroll where the person put it. */
  let at = "";

  const theme = () => kit.ctx().theme;
  const server = () => kit.server();
  const connection = () => server()?.connection.name ?? "";
  const nodes = () => server()?.nodes ?? [];
  const guest = (vmid: number) => server()?.guests.find((item) => item.vmid === vmid);
  const storages = (): HistoryTarget[] => {
    const view = server();
    return view ? storageRows([view]).map((item) => ({ kind: "storage", name: item.name, ...(item.shared ? {} : { node: item.node }) })) : [];
  };
  const own = () => (target.kind === "guest" ? guest(target.vmid) : undefined);
  /** Node that answers for the target; none for a storage that all of them share. */
  const nodeOf = () => (target.kind === "node" ? target.name : target.kind === "guest" ? own()?.node : target.node);
  const offline = () => part === "use" && (own()?.status === "unknown" || nodes().find((node) => node.name === nodeOf())?.status === "offline");
  const label = () => clean(target.kind === "guest" ? `${own()?.name ?? target.name} (${target.vmid})` : target.kind === "storage" && target.node ? `${target.name} (${target.node})` : target.name);
  const scope = () => (scoped ? nodeOf() : undefined);

  /* --------------------------------------------------------------- Reads */

  const inner = () => kit.ctx().renderer.width - 7;
  const columns = () => (target.kind !== "storage" && inner() >= TWO_COLUMNS ? 2 : 1);
  const chartWidth = () => Math.floor((inner() - (columns() - 1) * BETWEEN) / columns());
  /** One point for each column of a chart (NFR-002). */
  const points = () => Math.max(1, chartWidth() - SCALE);

  function request(): MetricRequest {
    if (part === "use") return { part, target, timeframe, cf, points: points() };
    const node = scope();
    return part === "top" ? { part, metric, by: cf, timeframe, ...(node === undefined ? {} : { node }) } : { part, timeframe: "month" };
  }
  function keyOf(asked: MetricRequest): string {
    const { points: _, ...rest } = { points: 0, ...asked };
    return `${connection()} ${JSON.stringify(rest)}`;
  }
  const read = () => reads.get(keyOf(request()));
  const value = <P extends MetricPart>(of: P) => (part === of ? (read()?.value as MetricReads[P] | undefined) : undefined);

  function fetchNow() {
    const asked = request();
    const key = keyOf(asked);
    const version = (versions.get(key) ?? 0) + 1;
    versions.set(key, version);
    const wanted = "points" in asked ? asked.points : undefined;
    reads.set(key, { ...reads.get(key), at: Date.now(), points: wanted });
    const need = asked.part === "forecast" || (asked.part === "use" && asked.target.kind === "storage") ? "Datastore.Audit" : asked.part === "use" && asked.target.kind === "node" ? "Sys.Audit" : "VM.Audit";
    void readHistory(connection(), asked).then((found): Read => ({ value: found, at: Date.now(), points: wanted }), (e: unknown): Read => ({ failure: nodeFailure(failureOf(e), need, nodeOf() ?? ""), at: Date.now(), points: wanted })).then((next) => {
      if (versions.get(key) !== version) return;
      reads.set(key, next);
      if (!kit.open() || key !== keyOf(request())) return;
      settle();
      kit.paint();
    });
  }

  /** Reads what is on the screen when it is time. An offline node is not asked. */
  function refresh(now = false) {
    if (!kit.open() || !connection() || offline()) return;
    // Until the server answers, a target that needs a node waits for it.
    if (target.kind === "node" && !target.name) target = { kind: "node", name: (nodes().find((node) => node.status === "online") ?? nodes()[0])?.name ?? "" };
    if (target.kind === "node" && !target.name) return;
    const last = read();
    if (now || !last || Date.now() - last.at >= FRESH_MS) fetchNow();
  }

  /** The charts have another width: what is on the screen stays until the points that fit now come. */
  function follow() {
    const last = read();
    if (part !== "use" || !last || last.points === points()) return;
    if (resizing) clearTimeout(resizing);
    resizing = setTimeout(() => {
      resizing = undefined;
      const current = read();
      if (kit.open() && !offline() && part === "use" && current && current.points !== points()) fetchNow();
    }, RESIZE_MS);
    resizing.unref?.();
  }

  const storageId = (item: StorageForecast) => `${item.storage}\n${item.shared ? "" : item.node}`;
  const items = (): string[] => (part === "top" ? (value("top")?.consumers ?? []).map((item) => String(item.vmid)) : part === "forecast" ? (value("forecast")?.storages ?? []).map(storageId) : []);
  /** Keeps the selection on a line that is there. */
  function settle() {
    if (part === "use" || !read()?.value) return;
    const all = items();
    if (!all.includes(picks[part])) picks[part] = all[0] ?? "";
  }

  /* ------------------------------------------------------------- Actions */

  const top = () => { at = ""; kit.box().scrollTop = 0; };
  /** Every choice changes what is asked: `change` makes it, and the rest is the same. */
  function choose(change: () => void) {
    if (kit.busy()) return;
    kit.settle();
    change();
    top();
    settle();
    refresh();
    kit.paint();
  }
  const show = (next: MetricPart) => choose(() => { part = next; });
  const aim = (next: HistoryTarget) => choose(() => { target = next; part = "use"; });
  const next = <T>(values: readonly T[], current: T, by = 1): T => values[(values.indexOf(current) + by + values.length) % values.length]!;
  function pick(id: string) {
    if (kit.busy() || part === "use") return;
    picks[part] = id;
    kit.paint();
  }
  /** Other nodes, or other storages, of the server. A guest is chosen in the list of them. */
  const others = (): HistoryTarget[] => {
    const all: HistoryTarget[] = part !== "use" ? [] : target.kind === "node" ? nodes().map(({ name }) => ({ kind: "node", name })) : target.kind === "storage" ? storages() : [];
    return all.length > 1 ? all : [];
  };
  const same = (a: HistoryTarget, b: HistoryTarget) => a.kind === b.kind && a.name === b.name && (a.kind !== "storage" || b.kind !== "storage" || a.node === b.node);
  function nextTarget() {
    const all = others();
    if (all.length) aim(all[(all.findIndex((item) => same(item, target)) + 1) % all.length]!);
  }
  /** Goes to what is selected: the guest in its list, or the chart of the storage. */
  function openPicked(id = part === "use" ? "" : picks[part]) {
    if (kit.busy() || !items().includes(id)) return false;
    if (part === "top") kit.guest(Number(id));
    else {
      const [name, node] = id.split("\n") as [string, string];
      aim({ kind: "storage", name, ...(node ? { node } : {}) });
    }
    return true;
  }
  function again() {
    kit.notice("");
    refresh(true);
    kit.load();
  }

  /* --------------------------------------------------------------- Paint */

  const say = (panel: BoxRenderable, words: string, width: number, of: Color = theme().text) => kit.line(panel, words, of, undefined, false, width);
  type Piece = { text: string; tone: Color; click?: () => void };
  /** Choices and buttons in one line, that wraps when the panel is narrow. */
  function controls(pieces: Piece[], panel: BoxRenderable) {
    const { renderer } = kit.ctx();
    const box = new BoxRenderable(renderer, { flexDirection: "row", flexWrap: "wrap", columnGap: 2, flexShrink: 0 });
    for (const { text, tone, click } of pieces) {
      const node = new TextRenderable(renderer, { content: text, fg: tone, bg: theme().surface, flexShrink: 0, wrapMode: "none", selectable: false });
      if (click) node.onMouseDown = (event) => { event.stopPropagation(); click(); };
      box.add(node);
    }
    panel.add(box);
  }
  const chip = (text: string, on: boolean, click: () => void): Piece => ({ text: `${on ? "◉" : "○"} ${text}`, tone: on ? theme().accent : theme().text, click });
  /** The key that goes through the choices after it. */
  const by = (key: string, click: () => void): Piece => ({ text: `[${key}]`, tone: theme().textDim, click });

  function paintControls(box: BoxRenderable) {
    const kind = target.kind === "storage" ? "px.mt.otherStorage" : "px.fw.otherNode";
    controls([
      ...METRIC_PARTS.map((name) => chip(tr(`px.mt.tab.${name}`), name === part, () => show(name))),
      ...(others().length ? [{ text: `[${METRIC_KEYS.other}] ${tr(kind)}`, tone: theme().accent, click: nextTarget }] : []),
    ], box);
    if (part === "forecast") return;
    controls([
      by(METRIC_KEYS.period, () => press(METRIC_KEYS.period)), ...METRIC_TIMEFRAMES.map((name) => chip(tr(`px.mt.${name}`), name === timeframe, () => choose(() => { timeframe = name; }))),
      by(METRIC_KEYS.value, () => press(METRIC_KEYS.value)), ...METRIC_CONSOLIDATIONS.map((name) => chip(tr(`px.mt.${name}`), name === cf, () => choose(() => { cf = name; }))),
    ], box);
    const node = nodeOf();
    if (part === "top") controls([
      by(METRIC_KEYS.metric, () => press(METRIC_KEYS.metric)), ...TOP_METRICS.map((name) => chip(tr(`px.mt.top.${name}`), name === metric, () => choose(() => { metric = name; }))),
      ...(node ? [by(METRIC_KEYS.scope, () => press(METRIC_KEYS.scope)), chip(tr("px.mt.everywhere"), !scoped, () => choose(() => { scoped = false; })), chip(clean(node), scoped, () => choose(() => { scoped = true; }))] : []),
    ], box);
  }

  function paint(listWidth: number, height: number) {
    const box = kit.box();
    const width = listWidth - 7;
    follow();
    kit.clear(box);
    kit.look(box, theme().accent, kit.browsing());
    const parts = [METRIC_KEYS.panel, label(), tr("px.mt.title")];
    const whole = [...parts, clean(connection())];
    kit.title(box, listWidth, "details", whole.join(" · ").length <= listWidth - 9 ? whole : parts);
    paintControls(box);
    if (offline()) {
      say(box, `✗ ${tr("px.nd.offline", { name: clean(nodeOf() ?? "-") })}`, width, theme().error);
      return void say(box, tr("px.nd.offlineFix"), width, theme().textDim);
    }
    const last = read();
    // Without the server there is nothing to ask, and its own failure is the one that tells why.
    const failure = last?.failure ?? (last ? undefined : server()?.failure);
    if (failure) {
      kit.line(box, `✗ ${tr("px.mt.failed")}`, theme().error);
      kit.failure(failure, box, width);
      return kit.buttons([[`[u] ${tr("px.mt.again")}`, again]], box);
    }
    if (!last?.value) return void kit.line(box, `… ${tr(part === "use" ? "px.mt.reading" : "px.mt.readingMany")}`, theme().accent);
    if (part === "use") paintUse(value("use")!, box, height);
    else if (part === "top") paintTop(value("top")!, box, listWidth);
    else paintForecast(value("forecast")!, box, listWidth);
    for (const warning of last.value.warnings) say(box, `! ${warningText(warning)}`, width, theme().warn);
  }

  const empty = (box: BoxRenderable, title: TextKey, body: TextKey, width: number) => { say(box, `○ ${tr(title)}`, width, theme().textStrong); say(box, tr(body), width, theme().textDim); };

  function paintUse(found: MetricHistory, box: BoxRenderable, height: number) {
    const width = inner();
    const off = own() && own()!.status !== "running";
    if (!found.series.some((item) => item.summary)) return off ? empty(box, "px.mt.offAll", "px.mt.offAllBody", width) : empty(box, "px.mt.empty", "px.mt.emptyBody", width);
    if (off) say(box, `○ ${tr("px.mt.isOff")}`, width, theme().textDim);
    say(box, rangeText(found), width, theme().textDim);
    const [across, wide] = [columns(), chartWidth()];
    const rows = chartRows(found.series, across);
    // A short terminal gives the line between two charts to the charts.
    const short = height < 16;
    const lines = Math.max(short ? 2 : 3, Math.min(8, Math.floor((height - 5 - (off ? 1 : 0)) / rows.length) - (short ? 2 : 3)));
    for (const row of rows) {
      if (!short) kit.line(box, " ");
      const line = new BoxRenderable(kit.ctx().renderer, { flexDirection: "row", columnGap: BETWEEN, flexShrink: 0 });
      box.add(line);
      for (const item of row) {
        const cell = new BoxRenderable(kit.ctx().renderer, { flexDirection: "column", width: wide, flexShrink: 0 });
        line.add(cell);
        paintChart(item, found, cell, wide, lines);
      }
    }
  }

  function paintChart(item: MetricSeries, found: MetricHistory, panel: BoxRenderable, width: number, height: number) {
    const { summary, unit, total } = item;
    const dim = fg(theme().textDim);
    const name = bold(fg(theme().textStrong)(tr(`px.mt.m.${item.metric}`)));
    if (!summary) {
      kit.line(panel, new StyledText([name]));
      return void say(panel, `○ ${tr("px.mt.empty")}`, width, theme().textDim);
    }
    const { percent } = summary;
    const share = (of: "min" | "average" | "max") => (percent ? percentText(percent[of]) : numberText(summary[of], unit));
    const moving = item.trend.direction === "rising" || item.trend.direction === "falling";
    kit.line(panel, new StyledText([
      name, fg(theme().text)(`  ${percent ? `${kit.sizes(summary.last, total)} · ${percentText(percent.last)}` : numberText(summary.last, unit)}`),
      fg(moving ? theme().accent : theme().textDim)(`  ${trendText(item.trend)}`),
    ]));
    const pair = found.series.find((other) => other.metric === pairOf(item.metric));
    const ceiling = ceilingOf(unit, total, Math.max(summary.max, pair?.summary?.max ?? 0));
    const cells = cellsOf(found, item.values, width - SCALE, found.cf);
    const full = unit === "ratio" ? 1 : total;
    /** A part of the total has the colours of a meter; what has no total has no limit to be near of. */
    const colorOf = (cell: number | null): Color => (cell === null ? theme().textDim : !full || cell < 0.75 * full ? theme().accent : cell < 0.9 * full ? theme().warn : theme().error);
    const colors = cells.map(colorOf);
    const chunks = columnsOf(cells, ceiling.value, height).flatMap((text, row, all): TextChunk[] => {
      const scale = row === 0 ? ceiling.label : row === all.length - 1 ? "0" : "";
      const runs: TextChunk[] = [];
      for (let from = 0, i = 1; i <= text.length; i++) if (i === text.length || colors[i] !== colors[from]) { runs.push(fg(colors[from]!)(text.slice(from, i))); from = i; }
      return [dim(`${row ? "\n" : ""}${scale.padStart(SCALE - 1)} `), ...runs];
    });
    panel.add(new TextRenderable(kit.ctx().renderer, { content: new StyledText(chunks), bg: theme().surface, wrapMode: "none", flexShrink: 0 }));
    const gaps = gapsOf(item.values);
    const facts = [
      `${tr("px.mt.s.min")} ${share("min")}`, `${tr(found.cf === "max" ? "px.mt.s.averageOfPeaks" : "px.mt.s.average")} ${share("average")}`, `${tr("px.mt.s.max")} ${share("max")} ${whenText(summary.maxAt, found.timeframe)}`,
      ...(gaps ? [`${GAP} ${gaps === 1 ? tr("px.mt.s.gap") : tr("px.mt.s.gaps", { n: gaps })}`] : []),
    ];
    // A fact is never cut in two: the one that does not fit goes to the next line.
    const lines = facts.reduce<string[]>((all, fact) => { const line = all.at(-1); return line !== undefined && line.length + 2 + fact.length <= width ? [...all.slice(0, -1), `${line}  ${fact}`] : [...all, fact]; }, []);
    kit.line(panel, lines.join("\n"), theme().textDim);
  }

  /** A line of a list: its mark, its name, what comes after it and the lines under it. The selected one stays in sight. */
  function paintItem(box: BoxRenderable, id: string, width: number, name: string, states: Array<Pick<StateLook, "symbol" | "word"> & { tone: Color }>, under: TextChunk[][]) {
    const on = part !== "use" && picks[part] === id;
    const mark = fg(on ? theme().accent : theme().border)(on ? "▌ " : "  ");
    const taken = states.reduce((sum, { symbol, word }) => sum + symbol.length + word.length + 3, 0);
    const node = kit.line(box, new StyledText([
      mark, bold(fg(on ? theme().accent : theme().textStrong)(fit(name, Math.max(6, width - 2 - taken)))), ...states.map(({ symbol, word, tone }) => fg(tone)(`  ${symbol} ${word}`)),
      ...under.flatMap((chunks) => [fg(theme().textDim)("\n"), mark, ...chunks]),
    ]), undefined, () => pick(id), on) as TextRenderable;
    const now = `${part}/${id}`;
    if (!on || now === at) return;
    at = now;
    if (id === items()[0]) kit.box().scrollTop = 0;
    else kit.box().scrollChildIntoView(node, { align: "nearest" });
  }

  function paintTop(found: TopConsumers, box: BoxRenderable, listWidth: number) {
    const width = listWidth - 7;
    if (!found.consumers.length) return empty(box, "px.mt.topEmpty", "px.mt.topEmptyBody", width);
    const { by: order, unit } = found;
    const highest = found.consumers[0]![order];
    const textOf = (item: TopConsumer) => {
      const of = (which: "average" | "max") => `${numberText(item[which], unit)}${item.percent ? ` · ${percentText(item.percent[which])}` : ""}`;
      return `${tr("px.mt.s.average")} ${of("average")}  ${tr("px.mt.s.max")} ${of("max")}`;
    };
    // The bars start and end at the same columns, whatever each line says after them.
    const cells = Math.max(6, Math.min(60, width - 4 - Math.max(...found.consumers.map((item) => textOf(item).length))));
    for (const item of found.consumers) {
      const state = guestState({ status: item.status, template: false });
      const filled = highest ? Math.max(item[order] ? 1 : 0, Math.round((item[order] / highest) * cells)) : 0;
      paintItem(box, String(item.vmid), listWidth - 5, `${clean(item.name)} (${item.vmid}) · ${clean(item.node)}`, [{ ...state, tone: kit.color(state.tone) }], [
        [fg(theme().accent)("━".repeat(filled)), fg(theme().text)(`${" ".repeat(cells - filled)}  ${textOf(item)}`)],
      ]);
    }
  }

  function paintForecast(found: StorageForecasts, box: BoxRenderable, listWidth: number) {
    const width = listWidth - 7;
    say(box, `◆ ${tr("px.mt.fc.note")}`, width, theme().textDim);
    if (!found.storages.length) return empty(box, "px.mt.fc.empty", "px.mt.fc.emptyBody", width);
    for (const item of found.storages) {
      const state = forecastState(item);
      const cells = Math.max(8, Math.min(40, width - 40));
      const basis = forecastBasis(item);
      paintItem(box, storageId(item), listWidth - 5, clean(item.shared ? item.storage : `${item.storage} (${item.node})`), [{ ...state, tone: state.tone === undefined ? theme().accent : kit.color(state.tone) }], [
        [...kit.bar(item.usedBytes, item.totalBytes, cells), fg(theme().textDim)(`  ${kit.sizes(item.usedBytes, item.totalBytes)}`)],
        ...(basis ? [[fg(theme().textDim)(fit(basis, listWidth - 7))]] : []),
      ]);
    }
  }

  /* ---------------------------------------------------------------- Keys */

  /** Keys of the bar, the ones of the open part first. */
  function keys(): ScreenKey[] {
    const { hint } = kit;
    const failed = read()?.failure !== undefined;
    const list = items().length > 0;
    return [
      hint("←→", "px.nd.key.part", "right"),
      ...(part === "forecast" ? [] : [hint(METRIC_KEYS.period, "px.mt.key.period", METRIC_KEYS.period), hint(METRIC_KEYS.value, "px.mt.key.value", METRIC_KEYS.value)]),
      ...(part === "top" ? [hint(METRIC_KEYS.metric, "px.mt.key.metric", METRIC_KEYS.metric), ...(nodeOf() ? [hint(METRIC_KEYS.scope, "px.mt.key.scope", METRIC_KEYS.scope)] : [])] : []),
      ...(list ? [hint("Enter", part === "top" ? "px.mt.key.guest" : "px.mt.key.chart", "return")] : []),
      ...(others().length ? [hint(METRIC_KEYS.other, target.kind === "node" ? "px.key.otherNode" : "px.mt.key.otherStorage", METRIC_KEYS.other)] : []),
      hint("Esc", "px.key.guests", "escape"), hint("u", failed ? "px.key.again" : "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"),
      hint("↑↓", list ? "px.key.select" : "px.key.scroll"), hint("PgUp/Dn", "px.key.scroll"),
    ];
  }

  /** Whether the key is of the panel. The ones that go to another panel are of the screen. */
  function press(key: string): boolean {
    if (key === "u") again();
    else if (key === "left" || key === "right") show(next(METRIC_PARTS, part, key === "right" ? 1 : -1));
    else if (["up", "down", "j", "k"].includes(key)) {
      const step = key === "up" || key === "k" ? -1 : 1;
      const all = items();
      if (part === "use" || !all.length) kit.box().scrollBy(step);
      else pick(all[Math.max(0, Math.min(all.length - 1, all.indexOf(picks[part]) + step))]!);
    }
    else if (key === "return" || key === "enter") return openPicked();
    else if (key === METRIC_KEYS.other && others().length) nextTarget();
    else if (part === "forecast") return false;
    else if (key === METRIC_KEYS.period) choose(() => { timeframe = next(METRIC_TIMEFRAMES, timeframe); });
    else if (key === METRIC_KEYS.value) choose(() => { cf = next(METRIC_CONSOLIDATIONS, cf); });
    else if (part === "top" && key === METRIC_KEYS.metric) choose(() => { metric = next(TOP_METRICS, metric); });
    else if (part === "top" && key === METRIC_KEYS.scope && nodeOf()) choose(() => { scoped = !scoped; });
    else return false;
    return true;
  }

  return {
    refresh, paint, keys, press,
    /** Opens on a target, at its charts. The period stays, to compare one with another. */
    enter(to: HistoryTarget) {
      target = to;
      part = "use";
      scoped = false;
      top();
      refresh();
    },
    leave() {
      if (resizing) clearTimeout(resizing);
      resizing = undefined;
    },
    /** What each storage of the server is called here, for who opens the panel on one of them. */
    storages,
  };
}
