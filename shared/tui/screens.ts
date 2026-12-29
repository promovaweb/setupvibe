/**
 * SetupVibe TUI screens (spec section 10).
 *
 * - Home: the machine, the state of init, the items by status, the last run
 *   and the next step.
 * - Inventory: categories with counts on the left, the items of the category
 *   in columns on the right (status, pinned and installed version), details
 *   or the plan below. `h`/`l` change category, `j`/`k` move, `space` marks,
 *   `i` installs, `r` removes and `U` updates (spec 0034). The first press shows the plan; the second
 *   runs it. Actions run the CLI in a subprocess, so the TUI and the CLI share
 *   one code path.
 * - User: the working user and the checklist, grouped.
 * - Doctor: the same findings as `doctor`, grouped by level, with the fix of
 *   each one; `f` applies the safe fixes.
 * - Logs: the runs, newest first, and their events.
 *
 * Text follows SETUPVIBE_LANG or LANG (see i18n.ts). Colors come from the
 * theme, so the day and night palettes need no change here.
 */
import { BoxRenderable, ScrollBoxRenderable, TextAttributes, TextRenderable, bg, bold, fg, t, type CliRenderer, StyledText } from "@opentui/core";
import { agentAliasesEnabled } from "../shell/config.ts";
import { manifest } from "../core/app/manifest.ts";
import { edition } from "../core/app/edition.ts";
import { panel } from "../core/tui/components.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { Screen } from "../core/tui/screen.ts";
import type { Inventory } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { readState } from "../state/store.ts";
import type { InitRecord } from "../init/plan.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { selfArgv } from "../commands/auto.ts";
import { declaresElevation, elevationArgs } from "../commands/elevation.ts";
import { machineFindings } from "../commands/maintenance.ts";
import { hasText, tr, tuiLanguage, type TextKey, findingFix, findingText } from "./i18n.ts";
import { icon } from "./icons.ts";
import { accountPanel } from "./accounts.ts";
import { createBundlesView, editionHasBundles, type BundlesView } from "./bundles.ts";
import { itemInfo, type ItemInfo } from "../item-info.ts";
import { codeChunks, meter, tint } from "./style.ts";
import { reviosDialog, reviosInstallArgs, reviosOfficialLines, reviosTuiState } from "./revios-dialog.ts";
import type { ReviosState } from "../windows/revios.ts";
import {
  currentGroups,
  fit,
  inventoryModel,
  logEvents,
  logFiles,
  markable,
  actionsFor,
  planFromEnvelope,
  progressBar,
  runLabel,
  statusCounts,
  STATUS_GLYPH,
  sudoWithoutPassword,
  userChecklist,
  userName,
  type InventoryCategory,
  type InventoryRow,
  type LogEvent,
} from "./model.ts";

function state() {
  const config = readState<Record<string, unknown>>("config.json", {});
  const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}).items ?? [];
  return { config, selection, init: config.init as InitRecord | undefined };
}

function machine() {
  const inventory = edition().inventory as Inventory;
  return { inventory, detected: detectSystem(inventory.systems) };
}

/** Theme color of an item status. */
function statusColor(theme: Theme, status: string): Theme["text"] {
  if (status === "installed") return theme.ok;
  if (status === "outdated" || status === "other") return theme.warn;
  if (status === "failed") return theme.error;
  if (status === "available") return theme.accent;
  return theme.textDim;
}

const statusText = (status: string) => tr(`status.${status}` as TextKey);
const variantText = (variant: string | undefined) => (variant ? tr(`variant.${variant}` as TextKey) : "-");

/** A text line that can be rewritten; styled content allowed. */
function line(renderer: CliRenderer, theme: Theme, options: { bold?: boolean; wrap?: boolean; height?: number } = {}): TextRenderable {
  return new TextRenderable(renderer, {
    content: "",
    fg: theme.text,
    wrapMode: options.wrap ? "word" : "none",
    ...(options.height ? { height: options.height } : {}),
    ...(options.bold ? { attributes: TextAttributes.BOLD } : {}),
    flexShrink: 0,
  });
}

/** Section title inside a panel. */
function sectionTitle(renderer: CliRenderer, theme: Theme, text: string, color?: Theme["text"]): TextRenderable {
  return new TextRenderable(renderer, { content: t`${fg(color ?? theme.textStrong)(text)}`, attributes: TextAttributes.BOLD, height: 1, flexShrink: 0 });
}

/**
 * A row with a fixed lead (glyph, label) and text that wraps under itself,
 * not under the lead.
 */
function hangingRow(renderer: CliRenderer, lead: StyledText | string, leadWidth: number, body: StyledText | string): BoxRenderable {
  const row = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0 });
  row.add(new TextRenderable(renderer, { content: lead, width: leadWidth, flexShrink: 0, wrapMode: "none" }));
  row.add(new TextRenderable(renderer, { content: body, flexGrow: 1, flexShrink: 1, minWidth: 0, wrapMode: "word" }));
  return row;
}

/** A clickable label drawn as a button. */
function button(renderer: CliRenderer, theme: Theme, label: string, color: Theme["text"], onClick: () => void): TextRenderable {
  const b = new TextRenderable(renderer, { content: ` ${label} `, fg: theme.keyText, bg: color, flexShrink: 0, height: 1, selectable: false });
  b.onMouseDown = (e) => {
    e.stopPropagation();
    onClick();
  };
  return b;
}

function gap(renderer: CliRenderer, height = 1): BoxRenderable {
  return new BoxRenderable(renderer, { height, flexShrink: 0 });
}

function clear(box: ScrollBoxRenderable): void {
  for (const child of box.getChildren()) box.remove(child);
}

function scrollBox(renderer: CliRenderer, theme: Theme): ScrollBoxRenderable {
  return new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
}

/** Runs the CLI in a subprocess and returns its exit code and stdout. */
async function runCli(args: string[]): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

/**
 * Runs one registered command with --json (spec 0077) and returns its exit
 * code, data and a one-line text: the error message, or for `languages set`
 * the choice, the version and the next command.
 */
async function runRegistered(path: string[], args: string[]): Promise<{ code: number; data?: unknown; text: string }> {
  const { code, out } = await runCli([...path, ...args, "--json"]);
  let envelope: { ok?: boolean; data?: Record<string, unknown>; error?: { message?: string } } = {};
  try {
    envelope = JSON.parse(out);
  } catch {
    return { code: code || 1, text: out.trim().split("\n").pop() ?? `exit ${code}` };
  }
  if (!envelope.ok) return { code: code || 1, text: envelope.error?.message ?? `exit ${code}` };
  const d = envelope.data ?? {};
  const text = d.choice ? `${String(d.id)}: ${String(d.choice)} → ${String(d.version)}${d.next ? ` · ${String(d.next)}` : ""}` : "";
  return { code, data: d, text };
}

/* ------------------------------------------------------------- Inventory */

/** Status filters of the tool list, in the order s cycles them. */
export const FILTERS = ["all", "actionable", "installed", "problems"] as const;
export type InventoryFilter = (typeof FILTERS)[number];

/** True when a row passes the filter: actionable = can be installed or fixed here; problems = failed or outdated. */
export function passesFilter(r: InventoryRow, filter: InventoryFilter): boolean {
  if (filter === "actionable") return markable(r) && r.status !== "installed";
  if (filter === "installed") return r.status === "installed" || r.status === "outdated" || r.status === "failed";
  if (filter === "problems") return r.status === "failed" || r.status === "outdated";
  return true;
}

/** Actions of the Inventory and the key that plans and confirms each one (U: update, spec 0034). */
type InventoryVerb = "install" | "remove" | "update";
const VERB_KEY: Record<InventoryVerb, string> = { install: "i", remove: "r", update: "U" };

/** Which list of the Inventory takes j/k: categories or tools (c, f or Tab switch). */
type InventoryFocus = "categories" | "items";

/**
 * Colors of a list block: the selected block of the focused list is a full
 * accent bar with light text; in the other list the selection stays subtle.
 */
function blockColors(theme: Theme, selected: boolean, focused: boolean) {
  if (selected && focused && theme.name === "terminal") return { bg: theme.keyBackground, strong: theme.keyText, text: theme.keyText, dim: theme.keyText, bar: theme.accent };
  if (selected && focused) return { bg: tint(theme.accent, theme.surface, 0.2), strong: theme.textStrong, text: theme.text, dim: theme.text, bar: theme.accent };
  if (selected) return { bg: theme.surfaceHigh, strong: theme.textStrong, text: theme.text, dim: theme.textDim, bar: theme.accent };
  return { bg: theme.surface, strong: theme.text, text: theme.text, dim: theme.textDim, bar: theme.surface };
}

/** States that ask for attention get a filled tag; the others are quiet colored text. */
const LOUD = new Set(["outdated", "failed"]);
/** States that color the left edge of an item; the rest keep it neutral. */
const EDGE = new Set(["installed", "outdated", "failed"]);

/** Status tag of an item, right-aligned in `width` cells. */
function statusTag(theme: Theme, status: string, width: number) {
  const color = statusColor(theme, status);
  const text = `${STATUS_GLYPH[status] ?? " "} ${statusText(status)}`;
  if (LOUD.has(status)) return bg(color)(fg(theme.background)(bold(` ${text} `.padStart(width))));
  return fg(status === "other" || status === "init" || status === "system" || status === "gui" || status === "unavailable" ? theme.textDim : color)(`${text} `.padStart(width));
}

/** StyledText from styled parts and chunk lists, in order (a description with code spans inside a template). */
function joinStyled(...parts: Array<StyledText | ReturnType<typeof codeChunks>>): StyledText {
  return new StyledText(parts.flatMap((part) => (part instanceof StyledText ? part.chunks : part)));
}

/**
 * An item as a two-line block. Line one: a left edge in the status color
 * (installed, outdated, failed), the check box and the name in bold, with the
 * status tag on the right. Line two: the description, with the pinned version
 * (or installed → pinned, when they differ) on the right.
 */
function itemBlock(theme: Theme, r: InventoryRow, marked: boolean, selected: boolean, focused: boolean, width: number): StyledText {
  const c = blockColors(theme, selected, focused);
  // Neutral states leave the edge empty, so the band behind shows through.
  const edge = selected ? fg(theme.accent)("▌") : EDGE.has(r.status) ? fg(statusColor(theme, r.status))("▎") : fg(c.dim)(" ");
  const box = markable(r) ? fg(marked ? theme.accent : selected ? theme.text : theme.textDim)(icon(marked ? "check" : "uncheck") || (marked ? "■" : "□")) : " ";
  const tagWidth = Math.max(statusText(r.status).length + 4, 21);
  const nameWidth = Math.max(10, width - tagWidth - 5);
  const nameColor = marked ? theme.accent : r.status === "unavailable" ? theme.textDim : c.strong;
  const version = r.installed && r.installed !== r.item.version ? `${r.installed} → ${r.item.version}` : r.item.version;
  // Ends one cell before the edge, like the status tag above it.
  const descWidth = Math.max(10, width - version.length - 8);
  const versionColor = r.status === "outdated" ? theme.warn : r.status === "unavailable" ? theme.textDim : theme.accentSecondary;
  // The description shows its commands without backticks, in the accent (spec 0043, FR-004).
  const head = t`${edge} ${box}  ${bold(fg(nameColor)(fit(r.item.name, nameWidth)))}${statusTag(theme, r.status, tagWidth)}
${edge}    `;
  const description = codeChunks(r.item.description[tuiLanguage()], c.dim === theme.text ? theme.text : theme.textDim, theme.accent, descWidth);
  return new StyledText([...head.chunks, ...description, ...t`  ${fg(versionColor)(version.padStart(1))} `.chunks]);
}

/** Counts of the shown category, plus the marks and what i/r do with them. */
/** Counts of a category above its list; compact keeps only symbol and number, so the buttons of a and s fit beside it in narrow terminals (spec 0042). */
function listSummary(theme: Theme, rows: InventoryRow[], marks: number, compact = false): StyledText {
  const counts = statusCounts(rows);
  const parts: StyledText[] = [];
  const add = (n: number, status: string, label: string) => {
    if (n) parts.push(compact ? t`${fg(statusColor(theme, status))(`${STATUS_GLYPH[status]} ${n}`)}` : t`${fg(statusColor(theme, status))(`${STATUS_GLYPH[status]} ${n}`)} ${fg(theme.textDim)(label)}`);
  };
  add(counts.installed, "installed", tr("summary.installed"));
  add(counts.outdated, "outdated", tr("summary.outdated"));
  add(counts.failed, "failed", tr("status.failed"));
  add(counts.available, "available", tr("summary.available"));
  add(counts.other, "other", tr("summary.other"));
  const chunks = parts.flatMap((p, i) => (i ? [fg(theme.border)(compact ? "  " : "   "), ...p.chunks] : [...p.chunks]));
  const tail = marks ? [fg(theme.border)(compact ? "  │ " : "   │  "), fg(theme.accent)(compact ? `${icon("check") || "■"} ${marks}` : `${icon("check") || "■"} ${marks} ${tr("inv.marked")}`)] : [];
  return new StyledText([fg(theme.text)(" "), ...chunks, ...tail]);
}

/** Statuses the legend always explains; the others appear when the category has them (spec 0042, FR-002). */
const LEGEND_ALWAYS = ["installed", "outdated", "failed", "available", "other"];
const LEGEND_SOMETIMES = ["gui", "system", "init", "unavailable"];

/** Plain sentence of an install method ("mise node" → method.mise), or "" when there is none (spec 0042, FR-003). */
function methodSentence(method: string): string {
  const key = `method.${method.split(" ")[0]}`;
  return hasText(key) ? tr(key) : "";
}

/** Why the list of a filter is empty, and how to change it (spec 0042, FR-007). */
const emptyText = (filter: InventoryFilter) => `${tr(filter === "all" ? "empty.all" : (`empty.${filter}` as TextKey))} · ${tr("empty.hint")}`;

/** Thin progress line: the done part in the status color, the rest dim. */
function thinBar(done: number, total: number, width: number): [string, string] {
  const filled = total > 0 ? Math.round((done / total) * width) : 0;
  return ["━".repeat(filled), "─".repeat(Math.max(0, width - filled))];
}

/** A category as a two-line block: name in bold and the count; below, a thin progress line. */
function categoryBlock(theme: Theme, title: string, done: number, total: number, selected: boolean, focused: boolean, width: number): StyledText {
  const c = blockColors(theme, selected, focused);
  const strongSel = selected && focused;
  const complete = total > 0 && done === total;
  const count = `${done}/${total}`;
  const [on, off] = thinBar(done, total, Math.max(6, width - 3));
  return t`${fg(c.bar)("▌")} ${bold(fg(c.strong)(fit(title, width - count.length - 3)))} ${fg(complete && !strongSel ? theme.ok : c.dim)(count)}
${fg(c.bar)("▌")} ${fg(theme.ok)(on)}${fg(theme.border)(off)}`;
}

export const inventoryScreen: Screen = (() => {
  let categories: InventoryCategory[] = [];
  let cat = 0;
  let row = 0;
  const marked = new Set<string>();
  let focus: InventoryFocus = "items";
  let refresh = () => {};
  let busy = false;
  let message: { text: string; level: "info" | "ok" | "error" } | undefined;
  /** Plan shown by the first key press; the second press of the same key runs it. */
  let pending: { verb: InventoryVerb; ids: string[] } | undefined;
  let planLines: string[] = [];
  /** Live progress of a running install or remove, read from its run log. */
  let progress: { verb: InventoryVerb; ids: string[]; total: number; events: LogEvent[]; startedAt: number; done?: number } | undefined;
  let progressTimer: ReturnType<typeof setInterval> | undefined;
  /** Status filter of the tool list (s cycles it). */
  let filter: InventoryFilter = "all";
  /**
   * ReviOS on Windows (spec 0116): its row shows the state read from the
   * Registry and the checked downloads, never "installed" without the signals.
   * `openRevios` is set by mount; `dialog` holds the keys while it is open.
   */
  let reviosState: ReviosState = "unknown";
  let reviosAsked = false;
  let dialog: "open" | "closing" | undefined;
  let openRevios = () => {};
  /** The status legend shown in place of the tool list (e toggles it, spec 0042). */
  let legend = false;
  /** Scrolls the open legend; set by mount. */
  let scrollLegend = (_delta: number) => {};
  /** The selected item shown as a screen in place of the list (Enter opens it, Esc closes it, spec 0042 AC-014). */
  let itemOpen = false;
  /** Scrolls the open item; set by mount. */
  let scrollItem = (_delta: number) => {};
  /** Redraws the key bar when the item screen opens or closes; set by mount. */
  let keysChanged = () => {};
  /** Bundles view (spec 0051): the first view where the edition offers bundles; v switches to the tools and back. */
  let bundles: BundlesView | undefined;
  let mode: "bundles" | "tools" = "tools";
  let showMode = () => {};
  const switchMode = (next: "bundles" | "tools") => {
    mode = next;
    showMode();
    if (next === "bundles" && bundles) {
      bundles.load();
      bundles.refresh();
    } else {
      load();
      refresh();
    }
    keysChanged();
  };
  /** Rows of a category that pass the filter. */
  const shown = (c: InventoryCategory | undefined): InventoryRow[] => (c ? c.rows.filter((r) => passesFilter(r, filter)) : []);

  /** Sheet of the open item (spec 0052), read once per item and again after each load. */
  let sheet: { id: string; info: ItemInfo | undefined } | undefined;
  const sheetOf = (id: string): ItemInfo | undefined => {
    if (sheet?.id === id) return sheet.info;
    const { inventory, detected } = machine();
    const info = detected.system ? itemInfo(id, { edition: edition().id, inventory, system: detected.system, headless: detected.headless, selection: state().selection }) : undefined;
    sheet = { id, info };
    return info;
  };

  const load = () => {
    sheet = undefined;
    const { inventory, detected } = machine();
    const { selection } = state();
    categories = detected.system ? inventoryModel(inventory, detected.system, detected.headless, selection, tuiLanguage()) : [];
    cat = Math.min(cat, Math.max(0, categories.length - 1));
    if (edition().id !== "windows") return;
    for (const c of categories) for (const r of c.rows) if (r.item.optInOnly) r.status = reviosState;
    if (reviosAsked) return;
    reviosAsked = true;
    void reviosTuiState().then((next) => {
      if (next !== reviosState) {
        reviosState = next;
        for (const c of categories) for (const r of c.rows) if (r.item.optInOnly) r.status = reviosState;
        refresh();
      }
    });
  };

  /** a: marks every tool of the list that can still be installed; again, clears them. */
  const markVisible = () => {
    // Spec 0116: an opt-in item (ReviOS) never joins a mass mark.
    const targets = shown(categories[cat]).filter((r) => markable(r) && !r.item.optInOnly && r.status !== "installed").map((r) => r.item.id);
    const allMarked = targets.length > 0 && targets.every((id) => marked.has(id));
    for (const id of targets) {
      if (allMarked) marked.delete(id);
      else marked.add(id);
    }
  };
  /** s: cycles the status filter: all, actionable, installed, problems. */
  const nextFilter = () => {
    filter = FILTERS[(FILTERS.indexOf(filter) + 1) % FILTERS.length]!;
    row = 0;
  };

  const say = (text: string, level: "info" | "ok" | "error" = "info") => {
    message = { text, level };
    refresh();
  };

  /**
   * Version choice of a language on its item screen (spec 0077): V opens the
   * list (recommended, latest and the stable lines mise knows), j/k move,
   * Enter runs the registered `languages set` and Esc closes the list.
   */
  let pick: { id: string; options: string[]; at: number; loading: boolean; error?: string } | undefined;
  const resultText = (result: { text: unknown }) => String(typeof result.text === "function" ? (result.text as () => string)() : result.text).replace(/\x1b\[[0-9;]*m/g, "");
  const openPick = (id: string, current: string) => {
    const base = ["recommended", "latest"];
    const options = base.includes(current) ? base : [...base, current];
    pick = { id, options, at: Math.max(0, options.indexOf(current)), loading: true };
    refresh();
    void (async () => {
      const result = (await runRegistered(["languages", "versions"], [id])) as { data?: { lines?: Array<{ line: string }> }; code?: number; text: unknown };
      if (!pick || pick.id !== id) return;
      if (result.code) pick = { ...pick, loading: false, error: resultText(result).split("\n")[0] };
      else {
        const lines = (result.data?.lines ?? []).slice(0, 8).map((l) => `line:${l.line}`);
        const all = [...new Set([...pick.options, ...lines])];
        pick = { ...pick, options: all, at: Math.max(0, all.indexOf(current)), loading: false };
      }
      refresh();
    })();
  };
  const applyPick = () => {
    if (!pick) return;
    const { id } = pick;
    const choice = pick.options[pick.at]!;
    pick = undefined;
    say(tr("inv.langSaving"));
    void (async () => {
      const result = (await runRegistered(["languages", "set"], [id, choice])) as { code?: number; text: unknown };
      load();
      say(resultText(result).split("\n").join(" · ").replace(/^[✓✗] /, ""), result.code ? "error" : "ok");
    })();
  };

  const run = (verb: InventoryVerb) => {
    if (busy) return;
    const current = shown(categories[cat])[row];
    const ids = marked.size ? [...marked] : current && (markable(current) || current.item.optInOnly) ? [current.item.id] : [];
    if (!ids.length) return say(tr("inv.nothing"));
    // Spec 0116: ReviOS goes by itself through its warning and the typed REVIOS.
    const optIn = categories.flatMap((c) => c.rows).some((r) => r.item.optInOnly && ids.includes(r.item.id));
    if (optIn && verb === "install") {
      if (ids.length > 1) return say(tr("revios.alone"), "error");
      if (reviosState === "applied") return say(tr("revios.applied"), "ok");
      return openRevios();
    }
    const confirmed = pending && pending.verb === verb && pending.ids.join(" ") === ids.join(" ");
    const base = verb === "remove" ? ["remove", ...ids, "--yes"] : [verb, ...ids];
    const verbText = tr(`verb.${verb}`);
    busy = true;
    if (!confirmed) {
      // First press: dry run, show the steps and wait for the same key again.
      say(tr("inv.planning"));
      void runCli([...base, "--dry-run", "--json"]).then(({ out }) => {
        busy = false;
        planLines = planFromEnvelope(out);
        pending = { verb, ids };
        const elevation = declaresElevation([verb]) ? ` · ${tr("inv.elevation")}` : "";
        say(`${tr("inv.steps", { n: planLines.length })} · ${tr("inv.planHint", { key: VERB_KEY[verb], verb: verbText })}${elevation}`);
      });
      return;
    }
    const total = planLines.length;
    pending = undefined;
    planLines = [];
    // The CLI writes each step to a new run log; the TUI follows that file while it runs.
    const before = logFiles()[0];
    progress = { verb, ids, total, events: [], startedAt: Date.now() };
    if (progressTimer) clearInterval(progressTimer);
    progressTimer = setInterval(() => {
      const newest = logFiles()[0];
      if (progress && newest && newest !== before) {
        progress.events = logEvents(newest);
        refresh();
      }
    }, 500);
    progressTimer.unref?.();
    say(tr("inv.running", { verb: verbText, ids: ids.join(", ") }));
    // The second press is the confirmation: on macOS and Windows it allows the steps that need administrator rights.
    void runCli([...base, ...elevationArgs([verb], true), "--json"]).then(({ code }) => {
      busy = false;
      if (progressTimer) clearInterval(progressTimer);
      progressTimer = undefined;
      const newest = logFiles()[0];
      if (progress) {
        if (newest && newest !== before) progress.events = logEvents(newest);
        progress.done = code;
      }
      marked.clear();
      load();
      if (code === 0) say(`✓ ${tr("inv.done", { verb: verbText, ids: ids.join(", ") })}`, "ok");
      else if (code === 13) say(`✗ ${tr("inv.sudo", { cmd: `${manifest.bin} ${manifest.edition} ${base.join(" ")}` })}`, "error");
      else say(`✗ ${tr("inv.failed", { verb: verbText, code })}`, "error");
    });
  };

  return {
    id: "inventory",
    get title() {
      return tr("tab.inventory");
    },
    description: "What SetupVibe installs on this machine, at pinned versions: e explains the statuses",
    get keys() {
      // The guard on the edition keeps a view mounted by another edition in the same process out of these keys.
      if (mode === "bundles" && bundles && editionHasBundles()) return bundles.keys;
      // On the item screen the bar leads back to the list and keeps the actions of the item.
      if (itemOpen) {
        const r = shown(categories[cat])[row];
        const verbs = r ? actionsFor(r.status) : [];
        if (pick) return [{ key: "esc", action: tr("key.backToList"), press: "escape" }, { key: "j/k", action: tr("key.item"), press: "j" }, { key: "enter", action: tr("key.langApply"), press: "enter" }];
        const language = r ? sheetOf(r.item.id)?.language : undefined;
        return [{ key: "esc", action: tr("key.backToList"), press: "escape" }, { key: "j/k", action: tr("key.scroll"), press: "j" }, ...verbs.map((verb) => ({ key: VERB_KEY[verb], action: tr(`key.${verb}` as TextKey), press: VERB_KEY[verb] })), ...(language ? [{ key: "V", action: tr("key.langVersion"), press: "V" }] : [])];
      }
      return [
        ...(bundles && editionHasBundles() ? [{ key: "v", action: tr("bundle.bundles"), press: "v" }] : []),
        { key: "c", action: tr("inv.categories").toLowerCase(), press: "c" },
        { key: "f", action: tr("inv.tools").toLowerCase(), press: "f" },
        { key: "j/k", action: tr("key.item"), press: "j" },
        // Right after moving: the explanation is what a newcomer looks for (spec 0042).
        { key: "e", action: tr("key.explain"), press: "e" },
        { key: "space", action: tr("key.mark"), press: "space" },
        { key: "a", action: tr("key.markAll"), press: "a" },
        { key: "s", action: tr("key.filter"), press: "s" },
        { key: "i", action: tr("key.install"), press: "i" },
        { key: "r", action: tr("key.remove"), press: "r" },
        { key: "U", action: tr("key.update"), press: "U" },
      ];
    },
    mount: ({ renderer, theme, refreshKeys }) => {
      keysChanged = refreshKeys ?? (() => {});
      dialog = undefined;
      reviosAsked = false;
      openRevios = () => {
        dialog = "open";
        pending = undefined;
        planLines = [];
        refresh();
        reviosDialog(renderer, theme, (values) => {
          dialog = undefined;
          busy = true;
          say(tr("revios.working"));
          void runCli(reviosInstallArgs(values)).then(({ out }) => {
            busy = false;
            let envelope: { ok?: boolean; data?: { playbook?: string }; error?: { message?: string } } = {};
            try { envelope = JSON.parse(out); } catch { /* the message below covers it */ }
            reviosAsked = false;
            load();
            if (envelope.ok) return say(tr("revios.opened", { path: envelope.data?.playbook ?? "" }), "ok");
            const reason = (envelope.error?.message ?? out.trim().split("\n").pop() ?? "").replace(/ Official addresses:.*$/, "");
            // The official addresses stay on screen, in the panel below, until the next key.
            planLines = reviosOfficialLines();
            pending = { verb: "install", ids: ["revios"] };
            say(tr("revios.blocked", { reason }), "error");
          });
        }, () => {
          // The Esc that closed the box must not also leave the screen.
          dialog = "closing";
          setTimeout(() => { if (dialog === "closing") dialog = undefined; }, 0);
          say(tr("revios.cancelled"));
        });
      };
      // Each mount is a new session: no marks, plan or message from a previous one.
      marked.clear();
      pending = undefined;
      planLines = [];
      message = undefined;
      busy = false;
      cat = 0;
      row = 0;
      focus = "items";
      filter = "all";
      legend = false;
      itemOpen = false;
      pick = undefined;
      progress = undefined;
      load();
      const short = renderer.height < 32;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: short ? 0 : 1, paddingTop: short ? 0 : 1 });
      const top = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, gap: 2, minHeight: 6 });

      const leftWidth = renderer.width < 110 ? 28 : 34;
      const left = panel(renderer, theme, { title: tr("inv.categories"), width: leftWidth });
      if (!short) left.add(gap(renderer));
      const catList = scrollBox(renderer, theme);
      left.add(catList);
      const catLines = Array.from({ length: Math.max(categories.length, 1) }, (_, i) => {
        const l = new TextRenderable(renderer, { content: "", height: 2, flexShrink: 0, wrapMode: "none" });
        l.onMouseDown = () => {
          if (!categories[i]) return;
          cat = i;
          row = 0;
          focus = "categories";
          pending = undefined;
          planLines = [];
          message = undefined;
          refresh();
        };
        catList.add(l);
        return l;
      });

      const right = panel(renderer, theme, { title: tr("inv.items"), flexGrow: 1, active: true });
      const summary = line(renderer, theme, { height: 1 });
      summary.flexGrow = 1;
      summary.flexShrink = 1;
      summary.minWidth = 0;
      // The keys a and s also as buttons, for the mouse (spec 0042, FR-004).
      const listTools = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, flexShrink: 0, height: 1 });
      const viaButton = (act: () => void) => () => {
        pending = undefined;
        planLines = [];
        act();
        if (!busy) message = undefined;
        refresh();
      };
      listTools.add(button(renderer, theme, `a  ${tr("batch.markVisible")}`, theme.border, viaButton(markVisible)));
      listTools.add(button(renderer, theme, `s  ${tr("batch.filter")}`, theme.border, viaButton(nextFilter)));
      const summaryRow = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexShrink: 0, height: 1 });
      summaryRow.add(summary);
      summaryRow.add(listTools);
      right.add(summaryRow);
      if (!short) right.add(gap(renderer));
      const list = scrollBox(renderer, theme);
      right.add(list);
      // Items are two-line blocks, one under the other; the whole category usually fits.
      const itemWidth = Math.max(40, renderer.width - leftWidth - 10);
      const poolSize = Math.max(...categories.map((c) => c.rows.length), 1);
      const itemLines: TextRenderable[] = [];
      const itemBoxes = Array.from({ length: poolSize }, (_, i) => {
        const box = new BoxRenderable(renderer, { flexDirection: "column", height: 2, flexShrink: 0 });
        const l = new TextRenderable(renderer, { content: "", height: 2, flexShrink: 0, wrapMode: "none" });
        box.add(l);
        box.onMouseDown = (e) => {
          const r = shown(categories[cat])[i];
          if (!r) return;
          row = i;
          focus = "items";
          // The first cells of the block hold the marker: a click there marks.
          if (e.x - box.x <= 3 && markable(r)) {
            if (marked.has(r.item.id)) marked.delete(r.item.id);
            else marked.add(r.item.id);
          }
          if (!busy && !pending) message = undefined;
          refresh();
        };
        list.add(box);
        itemLines.push(l);
        return box;
      });
      // The legend takes the place of the list while it is open; it scrolls with j/k.
      const legendBox = scrollBox(renderer, theme);
      legendBox.visible = false;
      right.add(legendBox);
      scrollLegend = (delta) => legendBox.scrollBy(delta);
      // The item screen takes the place of the list too: everything about the item, then its buttons.
      const itemBox = scrollBox(renderer, theme);
      itemBox.visible = false;
      const itemText = new TextRenderable(renderer, { content: "", wrapMode: "word", flexShrink: 0 });
      const itemActions = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0, marginTop: 1 });
      itemActions.visible = false;
      itemBox.add(itemText);
      right.add(itemBox);
      right.add(itemActions);
      scrollItem = (delta) => itemBox.scrollBy(delta);
      let itemDrawn = "";
      const setItemActions = (verbs: InventoryVerb[]) => {
        if (verbs.join() === itemDrawn) return;
        itemDrawn = verbs.join();
        for (const child of itemActions.getChildren()) itemActions.remove(child);
        verbs.forEach((verb, i) => itemActions.add(button(renderer, theme, `${VERB_KEY[verb]}  ${tr(`btn.${verb}` as TextKey)}`, i === 0 ? theme.keyBackground : theme.border, () => run(verb))));
      };
      top.add(left);
      top.add(right);

      // Tall terminals give the detail room for the status and method sentences.
      const detail = panel(renderer, theme, { title: tr("inv.details"), height: short ? 7 : renderer.height >= 40 ? 12 : 10 });
      const detailBody = new BoxRenderable(renderer, { flexDirection: "row", gap: short ? 2 : 3, flexGrow: 1, paddingTop: short ? 0 : 1 });
      const detailLeft = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, flexShrink: 1, minWidth: 0, overflow: "hidden" });
      const detailTitle = line(renderer, theme, { bold: true, height: 1 });
      const detailText = line(renderer, theme, { wrap: true });
      detailLeft.add(detailTitle);
      if (!short) detailLeft.add(gap(renderer));
      detailLeft.add(detailText);
      // Short terminals: the description gives way to the buttons below it.
      if (short) {
        detailText.flexShrink = 1;
        detailText.minHeight = 0;
        detailText.overflow = "hidden";
      }
      const factsBox = new BoxRenderable(renderer, { width: renderer.width < 100 ? Math.min(31, Math.floor(renderer.width * 0.4)) : Math.min(54, Math.floor(renderer.width * 0.45)), flexShrink: 0, flexDirection: "column" });
      // On short terminals each fact keeps one line, so a long path cannot push into the counts below.
      const detailFacts = line(renderer, theme, { wrap: !short });
      factsBox.add(detailFacts);
      const actions = new BoxRenderable(renderer, { flexDirection: "row", gap: renderer.width < 100 ? 1 : 2, height: 1, flexShrink: 0, marginTop: short ? 0 : 1 });
      /** Draws the buttons of these actions: the first one in the key colour, the others in the border colour. */
      let drawn = "";
      const keySep = renderer.width < 100 ? " " : "  ";
      const setActions = (verbs: InventoryVerb[], details = false) => {
        const signature = `${verbs.join()}|${details}`;
        if (signature === drawn) return;
        drawn = signature;
        for (const child of actions.getChildren()) actions.remove(child);
        verbs.forEach((verb, i) => actions.add(button(renderer, theme, `${VERB_KEY[verb]}${keySep}${tr(`btn.${verb}` as TextKey)}`, i === 0 ? theme.keyBackground : theme.border, () => run(verb))));
        // Enter opens the item as a screen (spec 0042, AC-014); the button does the same.
        if (details) actions.add(button(renderer, theme, `Enter${keySep}${tr("inv.details")}`, theme.border, () => openItem()));
      };
      const openItem = () => {
        if (!shown(categories[cat])[row] || legend) return;
        pending = undefined;
        planLines = [];
        itemOpen = true;
        itemBox.scrollTo(0);
        refresh();
        keysChanged();
      };
      // The five facts fill a short panel, so there the buttons go under the description.
      if (short) {
        detailLeft.add(new BoxRenderable(renderer, { flexGrow: 1, minHeight: 0 }));
        detailLeft.add(actions);
      } else factsBox.add(actions);
      detailBody.add(detailLeft);
      detailBody.add(factsBox);
      detail.add(detailBody);

      const status = line(renderer, theme, { height: 1 });
      root.add(top);
      root.add(detail);
      root.add(status);

      const dim = fg(theme.textDim);

      refresh = () => {
        const c = categories[cat];
        // The focused list gets the accent border and its key in the title.
        left.borderColor = focus === "categories" ? theme.borderActive : theme.border;
        left.titleColor = focus === "categories" ? theme.accent : theme.textDim;
        right.borderColor = focus === "items" ? theme.borderActive : theme.border;
        right.titleColor = focus === "items" ? theme.accent : theme.textDim;
        left.title = ` c · ${icon("categories")}  ${tr("inv.categories")} `;
        catLines.forEach((l, i) => {
          const category = categories[i];
          if (!category) {
            l.content = "";
            return;
          }
          const counts = statusCounts(category.rows);
          const done = counts.installed + counts.outdated + counts.failed;
          const selected = i === cat;
          l.content = categoryBlock(theme, `${icon(category.id)}  ${category.title}`, done, counts.markable, selected, focus === "categories", leftWidth - 6);
          l.bg = blockColors(theme, selected, focus === "categories").bg;
        });
        const visible = shown(c);
        const count = filter === "all" ? String(c?.rows.length ?? 0) : `${visible.length}/${c?.rows.length ?? 0}`;
        right.title = ` f · ${c ? icon(c.id) : icon("inventory")} ${c?.title ?? tr("inv.items")} · ${count}${filter !== "all" ? ` · ${tr(`filter.${filter}`)}` : ""}${marked.size ? ` · ${marked.size} ${tr("inv.marked")}` : ""} `;
        const open = itemOpen ? shown(c)[row] : undefined;
        if (itemOpen && !open) itemOpen = false;
        list.visible = !legend && !itemOpen;
        legendBox.visible = legend && !itemOpen;
        itemBox.visible = itemOpen;
        itemActions.visible = itemOpen;
        summaryRow.visible = !itemOpen;
        listTools.visible = !legend;
        // While the item is open the panel below gives its room, unless a plan or a run needs it.
        detail.visible = !itemOpen || Boolean(progress) || Boolean(pending && planLines.length);
        if (open) {
          right.title = ` esc ← · ${icon(c!.id)} ${open.item.name} `;
          const k = (key: TextKey) => dim(fit(tr(key), 14));
          const how = methodSentence(open.method);
          const note = open.status === "gui" ? `\n${open.item.id === "nerd-fonts" ? tr("inv.fontsNote") : tr("inv.guiNote")}` : "";
          const info = sheetOf(open.item.id);
          const none = fg(theme.textDim)(tr("inv.none"));
          const names = (entries: Array<{ id: string }>) => (entries.length ? fg(theme.text)(entries.map((e) => e.id).join(", ")) : none);
          // Spec 0052 / spec 0072: the long description, embedded guide sections, facts of the machine, verify, documentation, relations, bundles and command.
          const lang = tuiLanguage();
          const guide = info?.guide?.[lang] ?? info?.guide?.en;
          const guideParts: Array<Parameters<typeof joinStyled>[number]> = [];
          if (guide) {
            const h = (iconKey: string, labelKey: TextKey) => {
              const g = icon(iconKey);
              return `${g ? `${g}  ` : ""}${tr(labelKey)}`;
            };
            guideParts.push(
              t`\n\n${bold(fg(theme.textStrong)(h("guide", "inv.guide.purpose")))}\n`,
              codeChunks(guide.purpose, theme.text, theme.accent),
              t`\n\n${bold(fg(theme.textStrong)(h("plan", "inv.guide.whatItDoes")))}\n`,
              codeChunks(guide.whatItDoes, theme.text, theme.accent),
            );
            if (guide.howToUse.length) {
              guideParts.push(t`\n\n${bold(fg(theme.textStrong)(h("details", "inv.guide.howToUse")))}`);
              for (const entry of guide.howToUse) {
                guideParts.push(t`\n  • `, codeChunks(entry, theme.text, theme.accent));
              }
            }
            if (guide.quickStart.length) {
              guideParts.push(t`\n\n${bold(fg(theme.textStrong)(h("terminal", "inv.guide.quickStart")))}`);
              guide.quickStart.forEach((step, idx) => {
                guideParts.push(
                  t`\n  ${bold(fg(theme.textStrong)(`${idx + 1}. ${step.title}`))}\n     ${fg(theme.accent)(step.command)}\n     `,
                  codeChunks(step.explain, theme.textDim, theme.accent),
                );
              });
            }
            if (guide.tips.length) {
              guideParts.push(t`\n\n${bold(fg(theme.textStrong)(h("tips", "inv.guide.tips")))}`);
              for (const tip of guide.tips) {
                guideParts.push(t`\n  • `, codeChunks(tip, theme.text, theme.accent));
              }
            }
            if (info?.guide?.links.length) {
              guideParts.push(t`\n\n${bold(fg(theme.textStrong)(h("endpoint", "inv.guide.links")))}`);
              for (const link of info.guide.links) {
                guideParts.push(t`\n  • ${fg(theme.text)(link.label[lang] || link.label.en)}: ${fg(theme.accentSecondary)(link.url)}`);
              }
            }
          }
          // Spec 0077: the version choice of a language and, while V is open, its list.
          const languageLine = (i: ItemInfo) => {
            if (!i.language) return "";
            const L = i.language;
            const pad = " ".repeat(14);
            const head = `\n${fit(tr("inv.langChoice"), 14)}${L.choice} → ${L.effective}${L.pinned ? "" : ` · ${tr("inv.langUnpinned")}`}`;
            const list = pick && pick.id === i.id
              ? `${pick.loading ? `\n${pad}${tr("inv.langLoading")}` : ""}${pick.error ? `\n${pad}${pick.error}` : ""}${pick.options.map((o, idx) => `\n${pad}${idx === pick!.at ? "▸ " : "  "}${o}${o === "recommended" ? ` (${L.recommended})` : ""}`).join("")}`
              : `   V: ${tr("key.langVersion")}`;
            return fg(L.pinned && !pick ? theme.text : theme.warn)(head + list);
          };
          const sheetText = info
            ? t`
${k("inv.installedOn")}${fg(info.installedAt ? theme.text : theme.textDim)(info.installedAt ? info.installedAt.slice(0, 16).replace("T", " ") : tr("inv.notRecorded"))}
${k("inv.binary")}${fg(info.binary ? theme.text : theme.textDim)(info.binary ?? tr("inv.noBinary"))}
${k("inv.verify")}${fg(theme.text)(info.verify)}${info.docs ? "\n" : ""}${info.docs ? k("inv.docs") : ""}${info.docs ? fg(theme.accentSecondary)(info.docs) : ""}
${k("inv.requires")}${names(info.requires)}
${k("inv.requiredBy")}${names(info.requiredBy)}
${k("inv.bundles")}${names(info.bundles)}
${k("inv.command")}${fg(theme.accent)(info.command)}${languageLine(info)}`
            : t``;
          itemText.content = joinStyled(
            t`${bold(fg(theme.textStrong)(open.item.name))}   ${dim(open.item.id)}

`,
            codeChunks((open.item.details ?? open.item.description)[lang], theme.text, theme.accent),
            t`${note}

${fg(statusColor(theme, open.status))(`${STATUS_GLYPH[open.status] ?? ""} ${statusText(open.status)}`)}${fg(theme.textDim)(`: ${tr(`legend.${open.status}` as TextKey)}`)}

${k("inv.pinned")}${fg(theme.text)(`${open.item.version} (${open.item.versionPolicy})`)}
${k("inv.installedVersion")}${fg(open.installed ? theme.ok : theme.textDim)(open.installed ?? "-")}
${k("inv.method")}${fg(theme.text)(open.method)}${how ? fg(theme.textDim)(`\n${" ".repeat(14)}${how}`) : ""}${open.item.homepage ? "\n" : ""}${open.item.homepage ? k("inv.site") : ""}${open.item.homepage ? fg(theme.accentSecondary)(open.item.homepage) : ""}${open.elsewhere ? "\n" : ""}${open.elsewhere ? k("inv.elsewhere") : ""}${open.elsewhere ? fg(theme.warn)(open.elsewhere) : ""}`,
            sheetText,
            ...guideParts,
          );
          setItemActions(actionsFor(open.status));
        }
        if (legend) {
          const lg = icon("legend");
          summary.content = t` ${bold(fg(theme.textStrong)(`${lg ? `${lg}  ` : ""}${tr("guide.legend")}`))}   ${fg(theme.textDim)(tr("guide.legendHint"))}`;
          clear(legendBox);
          const rows = c?.rows ?? [];
          const count = (status: string) => rows.filter((x) => x.status === status).length;
          for (const st of [...LEGEND_ALWAYS, ...LEGEND_SOMETIMES.filter((x) => count(x) > 0)]) {
            const color = statusColor(theme, st);
            legendBox.add(new TextRenderable(renderer, { content: t`${fg(color)(STATUS_GLYPH[st] ?? " ")} ${bold(fg(theme.textStrong)(statusText(st)))}  ${fg(theme.textDim)(String(count(st)))}`, height: 1, flexShrink: 0, wrapMode: "none" }));
            legendBox.add(hangingRow(renderer, "", 2, t`${fg(theme.text)(tr(`legend.${st}` as TextKey))}`));
          }
        } else summary.content = c ? (visible.length ? listSummary(theme, c.rows, marked.size, renderer.width < 110) : t` ${fg(theme.textDim)(emptyText(filter))}`) : "";
        // The reason of an empty list may take two lines; the counts keep one.
        const empty = !legend && Boolean(c) && !visible.length;
        summary.height = empty ? 2 : 1;
        summaryRow.height = empty ? 2 : 1;
        summary.wrapMode = empty ? "word" : "none";
        itemBoxes.forEach((box, i) => {
          const r = visible[i];
          box.visible = Boolean(r);
          if (!r) return;
          const selected = i === row;
          itemLines[i]!.content = itemBlock(theme, r, marked.has(r.item.id), selected, focus === "items", itemWidth);
          // Every other item gets a faint band so the two-line blocks read apart.
          const base = blockColors(theme, selected, focus === "items").bg;
          itemLines[i]!.bg = !selected && i % 2 === 1 ? tint(theme.text, theme.surface, 0.035) : base;
        });
        if (itemBoxes[row]) list.scrollChildIntoView(itemBoxes[row]!);
        if (catLines[cat]) catList.scrollChildIntoView(catLines[cat]!);

        const r = shown(c)[row];
        if (progress) {
          const p = progress;
          const finished = p.events.filter((e) => e.status === "ok" || e.status === "skip" || e.status === "fail").length;
          const failedSteps = p.events.filter((e) => e.status === "fail").length;
          const seconds = Math.round((Date.now() - p.startedAt) / 1000);
          const stateText = p.done === undefined ? tr("inv.progressRunning") : p.done === 0 ? tr("inv.progressDone") : tr("inv.progressFailed", { code: p.done });
          detail.title = ` ${icon("update")}  ${tr(`verb.${p.verb}`)} ${p.ids.join(", ")} · ${stateText} `;
          detail.borderColor = p.done === undefined ? theme.accent : p.done === 0 ? theme.ok : theme.error;
          const [on, off] = meter(theme, finished, Math.max(p.total, finished, 1), 30, failedSteps ? theme.warn : theme.ok);
          detailTitle.content = t`${on}${off}  ${bold(fg(theme.textStrong)(`${finished}/${Math.max(p.total, finished)}`))}  ${fg(theme.textDim)(`${seconds}s`)}${failedSteps ? fg(theme.error)(`  ✗ ${failedSteps}`) : ""}`;
          const glyph = (st: string) => (st === "ok" ? "✓" : st === "fail" ? "✗" : st === "skip" ? "↷" : st === "start" ? "…" : "·");
          detailText.content = p.events
            .filter((e) => e.status !== "info")
            .slice(short ? -3 : -5)
            .map((e) => `${glyph(e.status)} ${[e.item, e.action].filter(Boolean).join(" · ")}${e.message && e.status === "fail" ? `: ${e.message}` : ""}`)
            .join("\n");
          detailFacts.content = p.done === undefined ? t`${fg(theme.textDim)(tr("inv.progressHint"))}` : t`${fg(theme.textDim)(tr("inv.progressClose"))}`;
          setActions([]);
        } else if (planLines.length && pending) {
          detail.title = ` ${icon("plan")}  ${tr("inv.plan")} · ${tr(`verb.${pending.verb}`)} ${pending.ids.join(", ")} `;
          detail.borderColor = theme.warn;
          // Spec 0116: a ReviOS run that opened nothing leaves the official addresses here.
          const urls = pending.ids[0] === "revios" && planLines[0] === tr("revios.official");
          detailTitle.content = urls ? t`${fg(theme.error)(planLines[0]!)}` : t`${fg(theme.warn)(tr("inv.steps", { n: planLines.length }))}`;
          detailText.content = urls ? planLines.slice(1).join("\n") : planLines.slice(0, 5).join("\n") + (planLines.length > 5 ? `\n… +${planLines.length - 5}` : "");
          detailFacts.content = urls ? "" : t`${fg(theme.textStrong)(tr("inv.planHint", { key: VERB_KEY[pending.verb], verb: tr(`verb.${pending.verb}`) }))}`;
          // The button of the planned action confirms it, as its key does.
          setActions([pending.verb]);
        } else if (r) {
          // Marked items: the keys act on them, so every action stays; otherwise only what the status allows.
          setActions(marked.size ? ["install", "remove", "update"] : actionsFor(r.status), !itemOpen);
          detail.title = ` ${icon("details")}  ${tr("inv.details")} `;
          detail.borderColor = theme.border;
          detailTitle.content = t`${fg(theme.textStrong)(r.item.name)}   ${dim(r.item.id)}`;
          const note = r.status === "gui" ? `\n\n${r.item.id === "nerd-fonts" ? tr("inv.fontsNote") : tr("inv.guiNote")}` : "";
          const how = methodSentence(r.method);
          detailText.content = joinStyled(codeChunks(r.item.description[tuiLanguage()], theme.text, theme.accent), t`${note}
${fg(statusColor(theme, r.status))(`${STATUS_GLYPH[r.status] ?? ""} ${statusText(r.status)}`)}${fg(theme.textDim)(`: ${tr(`legend.${r.status}` as TextKey)}`)}${how ? fg(theme.textDim)(`\n${tr("inv.method")} ${r.method}: ${how}`) : ""}`);
          const k = (key: TextKey) => dim(fit(tr(key), 12));
          detailFacts.content = t`${k("inv.pinned")}${fg(theme.text)(`${r.item.version} (${r.item.versionPolicy})`)}\n${k("inv.installedVersion")}${fg(r.installed ? theme.ok : theme.textDim)(r.installed ?? "-")}\n${k("inv.method")}${fg(theme.text)(r.method)}\n${k("inv.status")}${fg(statusColor(theme, r.status))(`${STATUS_GLYPH[r.status] ?? ""} ${statusText(r.status)}`)}\n${r.elsewhere ? k("inv.elsewhere") : k("inv.site")}${fg(r.elsewhere ? theme.warn : theme.accentSecondary)(r.elsewhere ?? r.item.homepage)}`;
        } else {
          detail.title = ` ${icon("details")}  ${tr("inv.details")} `;
          detailTitle.content = "";
          detailText.content = tr("inv.unsupported");
          detailFacts.content = "";
          setActions([]);
        }

        if (message) {
          const color = message.level === "ok" ? theme.ok : message.level === "error" ? theme.error : theme.textStrong;
          status.content = t`${fg(color)(` ${message.text}`)}`;
        } else {
          const all = statusCounts(categories.flatMap((x) => x.rows));
          status.content = t` ${fg(theme.ok)(`● ${all.installed} ${tr("summary.installed")}`)}    ${fg(theme.warn)(`↑ ${all.outdated} ${tr("summary.outdated")}`)}    ${fg(theme.accent)(`○ ${all.available} ${tr("summary.available")}`)}    ${fg(theme.warn)(`◐ ${all.other} ${tr("summary.other")}`)}`;
        }
      };
      refresh();
      // Spec 0051: the Bundles view sits beside the tools; one of the two shows.
      const host = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1 });
      bundles = editionHasBundles() ? createBundlesView(renderer, theme, () => switchMode("tools"), () => keysChanged()) : undefined;
      mode = bundles ? "bundles" : "tools";
      if (bundles) host.add(bundles.root);
      host.add(root);
      showMode = () => {
        if (bundles) bundles.root.visible = mode === "bundles";
        root.visible = mode === "tools";
      };
      showMode();
      bundles?.refresh();
      return host;
    },
    onEnter: () => {
      load();
      refresh();
      bundles?.load();
      bundles?.refresh();
    },
    onKey: (name) => {
      // The ReviOS box takes every key while it is open.
      if (dialog) return true;
      if (mode === "bundles" && bundles) {
        if (name === "v" && !bundles.open) {
          switchMode("tools");
          return true;
        }
        return bundles.onKey(name);
      }
      if (name === "v" && bundles && !itemOpen) {
        switchMode("bundles");
        return true;
      }
      const c = categories[cat];
      // A finished run stays on screen until the next key.
      if (progress && progress.done !== undefined) progress = undefined;
      // Spec 0077: the version list of a language takes the keys while it is open.
      if (itemOpen && pick) {
        if (name === "return" || name === "enter") {
          applyPick();
          keysChanged();
          return true;
        }
        if (name === "escape" || name === "backspace") pick = undefined;
        else if (name === "j" || name === "down") pick.at = Math.min(pick.at + 1, pick.options.length - 1);
        else if (name === "k" || name === "up") pick.at = Math.max(pick.at - 1, 0);
        refresh();
        keysChanged();
        return true;
      }
      if (itemOpen && name === "V") {
        const open = shown(c)[row];
        const language = open ? sheetOf(open.item.id)?.language : undefined;
        if (language) {
          openPick(language.id, language.choice);
          keysChanged();
        }
        return true;
      }
      // Enter opens the selected item as a screen; Esc brings the list back with the same item (spec 0042, AC-014).
      if (itemOpen && (name === "escape" || name === "backspace")) {
        itemOpen = false;
        pending = undefined;
        planLines = [];
        if (!busy) message = undefined;
        refresh();
        keysChanged();
        return true;
      }
      if (itemOpen && (name === "j" || name === "down" || name === "k" || name === "up")) {
        scrollItem(name === "j" || name === "down" ? 1 : -1);
        return true;
      }
      if (name === "i") {
        run("install");
        return true;
      }
      if (name === "r") {
        run("remove");
        return true;
      }
      if (name === "U") {
        run("update");
        return true;
      }
      // Any other key cancels a plan waiting for confirmation and clears old messages.
      const cancelled = Boolean(pending);
      pending = undefined;
      planLines = [];
      const nextCategory = (delta: number) => {
        cat = (cat + delta + categories.length) % Math.max(categories.length, 1);
        row = 0;
      };
      // Any other key of the list closes the item screen first.
      const wasOpen = itemOpen;
      if (!["return", "enter", "space", " "].includes(name)) itemOpen = false;
      if (wasOpen !== itemOpen) keysChanged();
      if ((name === "return" || name === "enter") && focus === "items" && !legend && shown(c)[row]) {
        itemOpen = true;
        if (wasOpen !== itemOpen) keysChanged();
      } else if (name === "c") {
        focus = "categories";
      } else if (name === "f") {
        focus = "items";
      } else if (name === "tab") {
        focus = focus === "items" ? "categories" : "items";
      } else if (name === "l" || name === "]" || name === "right") {
        nextCategory(1);
      } else if (name === "h" || name === "[" || name === "left") {
        nextCategory(-1);
      } else if (legend && (name === "j" || name === "down" || name === "k" || name === "up")) {
        scrollLegend(name === "j" || name === "down" ? 1 : -1);
      } else if (name === "j" || name === "down") {
        if (focus === "categories") nextCategory(1);
        else row = Math.min(row + 1, Math.max(shown(c).length - 1, 0));
      } else if (name === "k" || name === "up") {
        if (focus === "categories") nextCategory(-1);
        else row = Math.max(row - 1, 0);
      } else if (name === "g" || name === "home") {
        row = 0;
      } else if (name === "end") {
        row = Math.max(shown(c).length - 1, 0);
      } else if (name === "e") {
        legend = !legend;
      } else if (name === "s") {
        nextFilter();
      } else if (name === "a") {
        markVisible();
      } else if (name === "space" || name === " ") {
        const r = shown(c)[row];
        if (r && markable(r)) {
          if (marked.has(r.item.id)) marked.delete(r.item.id);
          else marked.add(r.item.id);
        }
      } else {
        if (cancelled) {
          message = { text: tr("inv.cancelled"), level: "info" };
          refresh();
        }
        return false;
      }
      if (!busy) message = cancelled ? { text: tr("inv.cancelled"), level: "info" } : undefined;
      refresh();
      return true;
    },
  };
})();

/* ------------------------------------------------------------------ User */

/** Portuguese text of the checklist labels and fixed details (the model stays in English). */
/** Portuguese text of each checklist label and detail; the web reads it through scripts/build-web.ts. */
export const CHECKLIST_PT: Record<string, string> = {
  "sudo or wheel group": "grupo sudo ou wheel",
  "sudo without password": "sudo sem senha",
  "~/.setupvibe is 700": "~/.setupvibe com modo 700",
  "~/.local/bin in PATH": "~/.local/bin no PATH",
  "~/.ssh is 700": "~/.ssh com modo 700",
  "authorized_keys is 600": "authorized_keys com modo 600",
  "init completed": "init concluído",
  "agent aliases off": "aliases dos agentes desligados",
  "agent aliases skip permissions": "aliases dos agentes sem confirmação",
  "available (needed by auto)": "disponível (o auto precisa)",
  "unavailable without a password": "indisponível sem senha",
  yes: "sim",
  missing: "não existe",
  "not in PATH": "fora do PATH",
  none: "nenhum",
  "run setupvibe init": "rode setupvibe init",
  "cco, cxo and oco are not defined": "cco, cxo e oco não são criados",
  "cco, cxo and oco bypass prompts; turn off: config set shell.agentAliases false": "cco, cxo e oco pulam as confirmações; para desligar: config set shell.agentAliases false",
};

export const checklistText = (text: string) => (tuiLanguage() === "pt-BR" ? (CHECKLIST_PT[text] ?? text) : text);

export const userScreen: Screen = (() => {
  let accounts: ReturnType<typeof accountPanel> | undefined;
  let refresh = () => {};
  return {
    id: "user",
    get title() {
      return tr("tab.user");
    },
    description: "Linux accounts, permissions and folders",
    get keys() {
      return process.platform === "linux" ? [
        { key: "n", action: tr("accounts.new"), press: "n" },
        { key: "s", action: tr("accounts.grant"), press: "s" },
        { key: "↑↓", action: tr("tab.user") },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ] : [];
    },
    mount: ({ renderer, theme }) => {
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const summaryPanel = panel(renderer, theme, { title: `${icon("user")}  ${tr("accounts.summaryTitle")}`, height: 3 });
      summaryPanel.flexShrink = 0;
      const summaryLine = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", height: 1, flexShrink: 0 });
      summaryPanel.add(summaryLine);
      const body = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, minHeight: 0, gap: 2 });
      const whoText = line(renderer, theme);
      let accountCount = 0;
      let activeShellCount = 0;
      let checklistDone = 0;
      let checklistTotal = 0;
      let checklistPending = 0;

      const paintSummary = () => {
        const dim = fg(theme.textDim);
        const strong = fg(theme.textStrong);
        const stateColor = checklistPending ? fg(theme.warn) : fg(theme.ok);
        const checkState = checklistPending
          ? `${checklistDone}/${checklistTotal} (${tr("user.pending", { n: checklistPending })})`
          : `${checklistDone}/${checklistTotal} ✓`;
        summaryLine.content = accounts
          ? t`${dim(tr("accounts.summaryAccounts"))} ${strong(String(accountCount))}   ${dim(tr("accounts.summaryShells"))} ${strong(String(activeShellCount))}   ${dim(tr("accounts.summaryCheck"))} ${stateColor(checkState)}`
          : t`${dim(tr("accounts.summaryCheck"))} ${stateColor(checkState)}`;
      };

      accounts = process.platform === "linux"
        ? accountPanel(renderer, theme, undefined, undefined, (list) => {
            accountCount = list.length;
            activeShellCount = list.filter((u) => !/(nologin|false|sync|halt|shutdown)$/i.test(u.shell)).length;
            paintSummary();
          })
        : undefined;
      const identity = accounts?.box ?? panel(renderer, theme, { title: `${icon("user")}  ${tr("user.who")}`, width: 48, active: true });
      if (accounts) identity.flexShrink = 0;
      if (!accounts) {
        identity.add(gap(renderer));
        identity.add(whoText);
      }

      const checks = panel(renderer, theme, { title: `${icon("checklist")}  Checklist`, flexGrow: 1 });
      const checksBody = scrollBox(renderer, theme);
      checks.add(checksBody);
      root.add(summaryPanel);
      body.add(identity);
      body.add(checks);
      root.add(body);

      refresh = () => {
        const { config, init } = state();
        const { detected } = machine();
        const dim = fg(theme.textDim);
        const strong = fg(theme.textStrong);
        const k = (key: TextKey) => dim(fit(tr(key), 11));
        whoText.content = t`${k("user.user")}${strong(userName(config))}\n${k("user.edition")}${strong(manifest.edition)}\n${k("user.system")}${strong(detected.name)}\n${k("user.variant")}${strong(variantText(detected.variant))}\n${k("user.data")}${strong("~/.setupvibe")}`;

        clear(checksBody);
        if (accounts) checksBody.add(whoText);
        const agentAliases = agentAliasesEnabled(config);
        const entries = userChecklist({ groups: currentGroups(), sudoNoPassword: sudoWithoutPassword(), initDone: Boolean(init?.done), agentAliases });
        checklistTotal = entries.length;
        checklistPending = entries.filter((e) => !e.ok).length;
        checklistDone = checklistTotal - checklistPending;
        paintSummary();
        const pendingCount = checklistPending;
        checks.title = ` ${icon("checklist")} Checklist · ${pendingCount ? tr("user.pending", { n: pendingCount }) : `✓ ${tr("user.allGood")}`} `;
        checksBody.add(gap(renderer));
        const groups: Array<["permissions" | "folders" | "setupvibe", TextKey, string]> = [["permissions", "user.permissions", "security"], ["folders", "user.folders", "project"], ["setupvibe", "user.setupvibe", "inventory"]];
        groups.forEach(([group, title, glyph], gi) => {
          if (gi) checksBody.add(gap(renderer));
          checksBody.add(sectionTitle(renderer, theme, `${icon(glyph)}  ${tr(title)}`));
          for (const e of entries.filter((x) => x.group === group)) {
            const label = checklistText(e.label);
            const mark = fg(e.ok ? theme.ok : theme.warn)(e.ok ? "✓" : "!");
            const title = fg(e.ok ? theme.text : theme.textStrong);
            const detail = fg(e.ok ? theme.textDim : theme.warn)(checklistText(e.detail));
            if (accounts && renderer.width < 110) {
              checksBody.add(new TextRenderable(renderer, { content: t`${mark} ${title(label)}\n  ${detail}`, wrapMode: "word", flexShrink: 0 }));
            } else {
              checksBody.add(hangingRow(renderer, t`  ${mark} ${title(fit(label, 36))}`, 41, t`${detail}`));
            }
          }
        });
      };
      refresh();
      return root;
    },
    onEnter: () => { refresh(); accounts?.enter(); },
    onLeave: () => accounts?.leave(),
    onKey: key => accounts?.onKey(key) ?? false,
  };
})();

/* ---------------------------------------------------------------- Doctor */

export const doctorScreen: Screen = (() => {
  let refresh = () => {};
  let busy = false;
  let note: { text: string; ok: boolean } | undefined;
  /** On macOS and Windows the first f only asks: the repairs may need administrator rights. */
  let armed = false;
  const fix = () => {
    if (busy) return;
    const elevated = declaresElevation(["doctor"]);
    if (elevated && !armed) {
      armed = true;
      note = { text: tr("doctor.confirmElevation"), ok: true };
      refresh();
      return;
    }
    armed = false;
    busy = true;
    note = { text: tr("doctor.fixing"), ok: true };
    refresh();
    void runCli(["doctor", "--fix", ...elevationArgs(["doctor"], elevated), "--json"]).then(({ code }) => {
      busy = false;
      note = code === 0 || code === 10 ? { text: `✓ ${tr("doctor.fixed")}`, ok: true } : { text: `✗ ${tr("doctor.fixFailed", { code })}`, ok: false };
      refresh();
    });
  };
  return {
    id: "doctor",
    get title() {
      return tr("tab.doctor");
    },
    description: "The same findings as doctor, with the fix of each one",
    get keys() {
      return [
        { key: "f", action: tr("key.fix"), press: "f" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: ({ renderer, theme }) => {
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const box = panel(renderer, theme, { title: `${icon("doctor")}  ${tr("doctor.title")}`, flexGrow: 1, active: true });
      const summary = line(renderer, theme, { height: 1 });
      const body = scrollBox(renderer, theme);
      box.add(gap(renderer));
      const top = new BoxRenderable(renderer, { flexDirection: "row", gap: 3, height: 1, flexShrink: 0 });
      summary.flexGrow = 1;
      summary.flexShrink = 1;
      top.add(summary);
      top.add(button(renderer, theme, `f  ${tr("btn.fix")}`, theme.keyBackground, fix));
      box.add(top);
      box.add(gap(renderer));
      box.add(body);
      const status = line(renderer, theme, { height: 1 });
      root.add(box);
      root.add(status);

      refresh = () => {
        const { detected } = machine();
        clear(body);
        let findings: ReturnType<typeof machineFindings> = [];
        try {
          findings = machineFindings();
        } catch (e) {
          findings = [{ id: "error", level: "fail", text: (e as Error).message }];
        }
        const fail = findings.filter((f) => f.level === "fail");
        const warn = findings.filter((f) => f.level === "warn");
        const ok = findings.filter((f) => f.level === "ok");
        // The system is already in the header band; here only the counts.
        summary.content = t`${bold(fg(fail.length ? theme.error : warn.length ? theme.warn : theme.ok)(tr("doctor.summary", { fail: fail.length, warn: warn.length, ok: ok.length })))}`;
        const group = (title: string, color: Theme["text"], glyph: string, list: typeof findings, withFix: boolean) => {
          if (!list.length) return;
          body.add(sectionTitle(renderer, theme, `${title} (${list.length})`, color));
          for (const f of list) {
            body.add(hangingRow(renderer, t`  ${fg(color)(glyph)}`, 5, t`${fg(withFix ? theme.text : theme.textDim)(findingText(f))}`));
            if (withFix && f.fix) body.add(hangingRow(renderer, t`     ${fg(theme.accent)("→")}`, 8, t`${fg(theme.textDim)(findingFix(f) ?? f.fix)}${f.safe ? fg(theme.ok)("   [f]") : ""}`));
          }
          body.add(gap(renderer));
        };
        group(`${icon("error")}  ${tr("doctor.problems")}`, theme.error, "✗", fail, true);
        group(`${icon("warn")}  ${tr("doctor.warnings")}`, theme.warn, "!", warn, true);
        group(`${icon("ok")}  ${tr("doctor.ok")}`, theme.ok, "✓", ok, false);
        status.content = note ? t` ${fg(note.ok ? theme.ok : theme.error)(note.text)}` : "";
      };
      refresh();
      return root;
    },
    onEnter: () => refresh(),
    onKey: (name) => {
      if (name === "f") {
        fix();
        return true;
      }
      // Any other key cancels a pending confirmation of f.
      if (armed) {
        armed = false;
        note = undefined;
        refresh();
      }
      if (name === "u") {
        note = undefined;
        refresh();
        return true;
      }
      return false;
    },
  };
})();

/* ------------------------------------------------------------------ Logs */

export const logsScreen: Screen = (() => {
  let files: string[] = [];
  let index = 0;
  let refresh = () => {};
  return {
    id: "logs",
    get title() {
      return tr("tab.logs");
    },
    description: "Run logs in ~/.setupvibe/logs, newest first",
    get keys() {
      return [{ key: "j/k", action: tr("key.log"), press: "j" }];
    },
    mount: ({ renderer, theme }) => {
      const root = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, gap: 2, paddingTop: 1 });
      const left = panel(renderer, theme, { title: `${icon("logs")}  ${tr("logs.runs")}`, width: 36, active: true });
      const runList = scrollBox(renderer, theme);
      left.add(gap(renderer));
      left.add(runList);
      const right = panel(renderer, theme, { title: `${icon("events")}  ${tr("logs.events")}`, flexGrow: 1 });
      const events = scrollBox(renderer, theme);
      right.add(gap(renderer));
      right.add(events);
      root.add(left);
      root.add(right);

      refresh = () => {
        files = logFiles();
        index = Math.min(index, Math.max(0, files.length - 1));
        clear(runList);
        clear(events);
        const dim = fg(theme.textDim);
        if (!files.length) {
          const empty = line(renderer, theme, { wrap: true });
          empty.content = t`${fg(theme.textStrong)(tr("logs.empty"))}\n\n${dim(tr(manifest.edition === "wsl" ? "logs.emptyHintWsl" : "logs.emptyHint"))}`;
          runList.add(empty);
          right.title = ` ${icon("events")}  ${tr("logs.events")} `;
          // The events side explains what will show up here.
          const explain = line(renderer, theme, { wrap: true });
          explain.content = t`${dim(tr("logs.eventsEmpty"))}`;
          events.add(explain);
          return;
        }
        let activeLine: TextRenderable | undefined;
        files.forEach((file, i) => {
          const l = line(renderer, theme, { height: 1 });
          const active = i === index;
          l.content = t`${fg(theme.accent)(active ? "▶ " : "  ")}${fg(active ? theme.textStrong : theme.text)(runLabel(file))}`;
          l.bg = active ? theme.surfaceHigh : theme.surface;
          l.onMouseDown = () => {
            index = i;
            refresh();
          };
          runList.add(l);
          if (active) activeLine = l;
        });
        if (activeLine) runList.scrollChildIntoView(activeLine);
        const list = logEvents(files[index]!);
        const failed = list.filter((e) => e.status === "fail").length;
        right.title = ` ${icon("events")} ${runLabel(files[index]!)} · ${list.length}${failed ? ` · ✗ ${failed}` : ""} `;
        for (const e of list) {
          const color = e.status === "ok" ? theme.ok : e.status === "fail" ? theme.error : e.status === "skip" ? theme.textDim : theme.text;
          const glyph = e.status === "ok" ? "✓" : e.status === "fail" ? "✗" : e.status === "skip" ? "-" : "•";
          const l = line(renderer, theme, { height: 1 });
          l.content = t`${dim(e.time)}  ${fg(color)(glyph)} ${fg(theme.text)(fit(e.item || "-", 28))}${dim(e.action)}`;
          events.add(l);
          if (e.message && e.status === "fail") events.add(hangingRow(renderer, "", 12, t`${fg(theme.error)(e.message)}`));
        }
      };
      refresh();
      return root;
    },
    onEnter: () => refresh(),
    onKey: (name) => {
      if (name === "j" || name === "down") index = Math.min(index + 1, files.length - 1);
      else if (name === "k" || name === "up") index = Math.max(index - 1, 0);
      else return false;
      refresh();
      return true;
    },
  };
})();
