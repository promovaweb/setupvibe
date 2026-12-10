/**
 * The Bundles view of the Inventory module of the TUI (spec 0051).
 *
 * Where the edition offers install bundles, the Inventory opens on them: a
 * grid of cards, one per bundle, each with its icon and name in the border,
 * its description, the tools that make it ("N more" past what fits) and the
 * state as symbol, colour and word. Spec 0053: no meter, no installed/total
 * count, no "partial" and no list of what is missing on the cards; the
 * header of the grid gives figures (bundles, complete, needing attention,
 * not installed) instead of a bar. `v` switches to the tools (the categories
 * and items of before) and back. Enter opens a bundle as a screen with its
 * items in order and the state of each; space leaves an item out; `i` installs the bundle and
 * `U` updates the outdated items, each with a plan first (the dry run), the
 * same key again to confirm, live progress read from the run log and the
 * result. Both run the CLI (`bundle install`, `update`), the same commands
 * the web and the MCP run.
 */
import { BoxRenderable, ScrollBoxRenderable, TextRenderable, bold, fg, t, type CliRenderer } from "@opentui/core";
import { manifest } from "../core/app/manifest.ts";
import { edition, type EditionId } from "../core/app/edition.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { ScreenKey } from "../core/tui/screen.ts";
import type { Inventory } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { readState } from "../state/store.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { selfArgv } from "../commands/auto.ts";
import { bundleViews } from "../commands/bundle.ts";
import { BUNDLE_DETAIL_KEYS, hasBundles, installTargets, type BundleState, type BundleView } from "../bundles.ts";
import { tr, tuiLanguage, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { meter, tint } from "./style.ts";
import { fit, logEvents, logFiles, planFromEnvelope, STATUS_GLYPH, type LogEvent } from "./model.ts";

/** Runs the CLI in a subprocess; replaced by the tests, so nothing is installed. */
export const bundleTuiDeps = {
  run: async (args: string[]): Promise<{ code: number; out: string }> => {
    const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    const out = await new Response(proc.stdout).text();
    return { code: await proc.exited, out };
  },
};

/** Whether the active edition offers bundles. */
export function editionHasBundles(): boolean {
  return hasBundles(manifest.edition as EditionId);
}

/** Symbol of each state; the colour and the word go with it. */
export const STATE_GLYPH: Record<BundleState, string> = { complete: "●", partial: "◐", missing: "○", attention: "▲", unavailable: "·" };

function stateColor(theme: Theme, state: BundleState): Theme["text"] {
  if (state === "complete") return theme.ok;
  if (state === "attention") return theme.warn;
  if (state === "partial") return theme.accent;
  return theme.textDim;
}

function statusColor(theme: Theme, status: string): Theme["text"] {
  if (status === "installed" || status === "system") return theme.ok;
  if (status === "outdated" || status === "failed" || status === "other") return theme.warn;
  if (status === "available") return theme.accent;
  return theme.textDim;
}

/** The state a card shows: symbol, colour, word and done/total count (spec 0058). */
const showsState = (_state: BundleState) => true;

/** The tools of a bundle by id, cut with "N more" when they do not fit the width. */
export function toolsLine(ids: readonly string[], width: number): string {
  let line = "";
  for (let i = 0; i < ids.length; i++) {
    const next = line ? `${line}, ${ids[i]}` : ids[i]!;
    const rest = ids.length - i - 1;
    const tail = rest ? `, ${tr("bundle.more", { n: rest })}` : "";
    if (next.length + tail.length > width) {
      const left = ids.length - i;
      return line ? `${line}, ${tr("bundle.more", { n: left })}` : fit(ids[i]!, width).trimEnd();
    }
    line = next;
  }
  return line;
}

/** Bundle icon key of the TUI. */
const iconOf = (v: BundleView) => icon(v.icon);

/** Semantic icon key for each section of a kit guide (spec 0071). */
function detailIcon(key: (typeof BUNDLE_DETAIL_KEYS)[number]): string {
  if (key === "purpose") return "guide";
  if (key === "whatItDoes") return "plan";
  if (key === "audience") return "user";
  if (key === "included") return "bundles";
  if (key === "configures") return "settings";
  return "terminal";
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

type Verb = "install" | "update";
const VERB_KEY: Record<Verb, string> = { install: "i", update: "U" };

export interface BundlesView {
  root: BoxRenderable;
  /** Reads the bundles again. */
  load(): void;
  refresh(): void;
  onKey(name: string): boolean;
  readonly keys: ScreenKey[];
  /** True while a bundle is open as a screen. */
  readonly open: boolean;
}

/**
 * Builds the view. `onSwitch` goes to the tools (the key v and its button);
 * `keysChanged` redraws the key bar when a bundle opens or closes.
 */
export function createBundlesView(renderer: CliRenderer, theme: Theme, onSwitch: () => void, keysChanged: () => void): BundlesView {
  let views: BundleView[] = [];
  let selected = 0;
  let opened: string | undefined;
  let showGuide = false;
  let row = 0;
  /** Items left out of the open bundle (space). */
  const excluded = new Set<string>();
  let busy = false;
  let message: { text: string; level: "info" | "ok" | "error" } | undefined;
  let pending: { verb: Verb; args: string[] } | undefined;
  let planLines: string[] = [];
  let progress: { verb: Verb; name: string; total: number; events: LogEvent[]; startedAt: number; done?: number } | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;

  const load = () => {
    const inventory = edition().inventory as Inventory;
    const detected = detectSystem(inventory.systems);
    const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}).items ?? [];
    views = detected.system ? bundleViews(manifest.edition as EditionId, inventory, detected.system, detected.headless, selection, tuiLanguage()) : [];
    selected = Math.min(selected, Math.max(0, views.length - 1));
  };
  load();

  const current = () => (opened ? views.find((v) => v.id === opened) : undefined);

  // Layout: the grid of cards, or the open bundle, then the panel of the plan, the progress or the selected bundle, then the status line.
  const short = renderer.height < 32;
  const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: short ? 0 : 1, paddingTop: short ? 0 : 1 });
  const main = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 5, borderStyle: "rounded", borderColor: theme.borderActive, titleColor: theme.accent, backgroundColor: theme.surface, paddingLeft: 1, paddingRight: 1 });
  const head = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none" });
  main.add(head);
  const grid = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
  main.add(grid);
  const items = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
  items.visible = false;
  main.add(items);

  const innerWidth = Math.max(30, renderer.width - 6);
  const columns = Math.max(1, Math.floor(innerWidth / 34));
  const cardHeight = short ? 4 : 5;
  const cards: Array<{ box: BoxRenderable; text: TextRenderable }> = [];
  const cardWidth = Math.floor((innerWidth - (columns - 1)) / columns) - 4;
  const buildGrid = () => {
    for (const child of grid.getChildren()) grid.remove(child);
    cards.length = 0;
    for (let start = 0; start < views.length; start += columns) {
      const line = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, height: cardHeight, flexShrink: 0 });
      for (let i = start; i < start + columns; i++) {
        const box = new BoxRenderable(renderer, { flexGrow: 1, flexBasis: 0, height: cardHeight, borderStyle: "rounded", borderColor: theme.border, titleColor: theme.textDim, backgroundColor: theme.surface, paddingLeft: 1, paddingRight: 1, flexDirection: "column" });
        const text = new TextRenderable(renderer, { content: "", flexShrink: 0, wrapMode: "none" });
        box.add(text);
        if (i < views.length) {
          box.onMouseDown = () => {
            if (selected === i) openBundle();
            else {
              selected = i;
              resetPlan();
              refresh();
            }
          };
          cards.push({ box, text });
        } else box.visible = false;
        line.add(box);
      }
      grid.add(line);
    }
  };
  buildGrid();
  let drawnCount = views.length;

  const detail = new BoxRenderable(renderer, { flexDirection: "column", height: short ? 5 : 8, flexShrink: 0, borderStyle: "rounded", borderColor: theme.border, titleColor: theme.textDim, backgroundColor: theme.surface, paddingLeft: 1, paddingRight: 1 });
  const detailText = new TextRenderable(renderer, { content: "", flexGrow: 1, flexShrink: 1, minHeight: 0, wrapMode: "word" });
  const actions = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0 });
  detail.add(detailText);
  detail.add(actions);
  const status = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none" });
  root.add(main);
  root.add(detail);
  root.add(status);

  let drawnActions = "";
  const setActions = (list: Array<[string, string, () => void]>) => {
    const signature = list.map(([label]) => label).join("|");
    if (signature === drawnActions) return;
    drawnActions = signature;
    for (const child of actions.getChildren()) actions.remove(child);
    list.forEach(([label, , act], i) => actions.add(button(renderer, theme, label, i === 0 ? theme.keyBackground : theme.border, act)));
  };

  const say = (text: string, level: "info" | "ok" | "error" = "info") => {
    message = { text, level };
    refresh();
  };
  const resetPlan = () => {
    pending = undefined;
    planLines = [];
  };

  const openBundle = () => {
    const v = views[selected];
    if (!v) return;
    opened = v.id;
    showGuide = false;
    row = 0;
    excluded.clear();
    resetPlan();
    message = undefined;
    items.scrollTo(0);
    refresh();
    keysChanged();
  };
  const closeBundle = () => {
    opened = undefined;
    showGuide = false;
    excluded.clear();
    resetPlan();
    if (!busy) message = undefined;
    refresh();
    keysChanged();
  };
  const toggleGuide = () => {
    const v = current();
    if (!v?.details) return;
    showGuide = !showGuide;
    items.scrollTo(0);
    refresh();
    keysChanged();
  };

  /** The command of a verb for the open bundle (or the selected one). */
  const commandOf = (verb: Verb, v: BundleView): string[] | undefined => {
    if (verb === "install") {
      if (!installTargets(v, [...excluded]).length) return undefined;
      return ["bundle", "install", v.id, ...(excluded.size ? ["--exclude", [...excluded].join(",")] : [])];
    }
    const outdated = v.outdated.filter((id) => !excluded.has(id));
    return outdated.length ? ["update", ...outdated] : undefined;
  };

  const run = (verb: Verb) => {
    if (busy) return;
    const v = current() ?? views[selected];
    if (!v) return;
    const args = commandOf(verb, v);
    if (!args) return say(verb === "install" ? tr("bundle.nothing") : tr("bundle.noUpdate"));
    const verbText = tr(verb === "install" ? "bundle.verbInstall" : "verb.update");
    const confirmed = pending && pending.verb === verb && pending.args.join(" ") === args.join(" ");
    busy = true;
    if (!confirmed) {
      say(tr("inv.planning"));
      void bundleTuiDeps.run([...args, "--dry-run", "--json"]).then(({ out }) => {
        busy = false;
        planLines = planFromEnvelope(out);
        pending = { verb, args };
        say(`${tr("inv.steps", { n: planLines.length })} · ${tr("inv.planHint", { key: VERB_KEY[verb], verb: verbText })}`);
      });
      return;
    }
    const total = planLines.length;
    resetPlan();
    const before = logFiles()[0];
    progress = { verb, name: v.name, total, events: [], startedAt: Date.now() };
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      const newest = logFiles()[0];
      if (progress && newest && newest !== before) {
        progress.events = logEvents(newest);
        refresh();
      }
    }, 500);
    timer.unref?.();
    say(tr("inv.running", { verb: verbText, ids: v.name }));
    void bundleTuiDeps.run([...args, "--json"]).then(({ code }) => {
      busy = false;
      if (timer) clearInterval(timer);
      timer = undefined;
      const newest = logFiles()[0];
      if (progress) {
        if (newest && newest !== before) progress.events = logEvents(newest);
        progress.done = code;
      }
      excluded.clear();
      load();
      if (code === 0) say(`✓ ${tr("inv.done", { verb: verbText, ids: v.name })}`, "ok");
      else if (code === 13) say(`✗ ${tr("inv.sudo", { cmd: `${manifest.bin} ${manifest.edition} ${args.join(" ")}` })}`, "error");
      else say(`✗ ${tr("inv.failed", { verb: verbText, code })}`, "error");
    });
  };

  const stateWord = (state: BundleState) => tr(`bundle.state.${state}` as TextKey);

  const refresh = () => {
    if (views.length !== drawnCount) {
      buildGrid();
      drawnCount = views.length;
    }
    const v = current();
    const complete = views.filter((x) => x.state === "complete").length;
    grid.visible = !v;
    items.visible = Boolean(v);
    if (!v) {
      main.title = ` v · ${icon("bundles")}  ${tr("bundle.view")} · ${views.length} `;
      // Figures in place of the bar (spec 0053, DEC-005).
      const attention = views.filter((x) => x.state === "attention").length;
      const notInstalled = views.filter((x) => x.state === "missing").length;
      head.content = views.length
        ? t`${bold(fg(theme.textStrong)(tr("bundle.headTotal", { n: views.length })))}  ${fg(theme.ok)(`● ${tr("bundle.headComplete", { n: complete })}`)}  ${fg(attention ? theme.warn : theme.textDim)(`▲ ${tr("bundle.headAttention", { n: attention })}`)}  ${fg(theme.textDim)(`○ ${tr("bundle.headMissing", { n: notInstalled })}`)}`
        : t`${fg(theme.textDim)(tr("bundle.none"))}`;
      cards.forEach(({ box, text }, i) => {
        const b = views[i]!;
        const isSel = i === selected;
        box.title = ` ${iconOf(b)}  ${fit(b.name, Math.max(6, cardWidth - 6)).trimEnd()} `;
        box.borderColor = isSel ? theme.borderActive : theme.border;
        box.titleColor = isSel ? theme.accent : theme.textStrong;
        box.backgroundColor = isSel ? tint(theme.accent, theme.surface, 0.12) : theme.surface;
        // Description, tools and summarized state with done/total (spec 0058).
        const color = stateColor(theme, b.state);
        const tools = toolsLine(b.items.map((item) => item.id), Math.max(6, cardWidth));
        const count = `${b.done}/${b.total}`;
        const state = showsState(b.state) ? `${STATE_GLYPH[b.state]} ${stateWord(b.state)}  ${count}` : count;
        text.content = short
          ? t`${fg(color)(`${STATE_GLYPH[b.state]} ${count}  `)}${fg(theme.text)(fit(b.description, Math.max(4, cardWidth - count.length - 4)).trimEnd())}
${fg(theme.textDim)(tools)}`
          : t`${fg(theme.text)(fit(b.description, cardWidth).trimEnd())}
${fg(theme.textDim)(tools)}
${fg(color)(state)}`;
      });
      const card = cards[selected];
      if (card) grid.scrollChildIntoView(card.box.parent ?? card.box);
    } else {
      main.title = ` esc ← · ${iconOf(v)}  ${v.name} · ${v.done}/${v.total} `;
      head.content = t`${fg(theme.textDim)(v.description)}`;
      for (const child of items.getChildren()) items.remove(child);
      if (showGuide && v.details) {
        for (const key of BUNDLE_DETAIL_KEYS) {
          const text = v.details[key];
          if (!text) continue;
          const glyph = icon(detailIcon(key));
          const heading = new TextRenderable(renderer, {
            content: t`${bold(fg(theme.accent)(`${glyph ? `${glyph}  ` : ""}${tr(`bundle.detail.${key}` as TextKey)}`))}`,
            height: 1,
            flexShrink: 0,
            wrapMode: "none",
          });
          const body = new TextRenderable(renderer, {
            content: t`${fg(theme.text)(text)}`,
            flexShrink: 0,
            wrapMode: "word",
          });
          const spacer = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0 });
          items.add(heading);
          items.add(body);
          items.add(spacer);
        }
      } else {
        // Responsive table columns: Tool (id/name), Installed version (no pinned version, DEC-005), Status, Method.
        const showMethod = innerWidth >= 68;
        const instW = innerWidth >= 90 ? 12 : 10;
        const statusW = innerWidth >= 90 ? 16 : 14;
        const methodW = showMethod ? (innerWidth >= 90 ? 14 : 10) : 0;
        const fixedW = 7 + instW + 1 + statusW + (showMethod ? 1 + methodW : 0);
        const toolW = Math.max(14, innerWidth - fixedW);
        const colHeader = new TextRenderable(renderer, {
          content: t`      ${bold(fg(theme.textDim)(fit(tr("bundle.colTool"), toolW)))} ${bold(fg(theme.textDim)(fit(tr("bundle.colInstalled"), instW)))} ${bold(fg(theme.textDim)(fit(tr("bundle.colStatus"), statusW)))}${showMethod ? bold(fg(theme.textDim)(` ${fit(tr("bundle.colMethod"), methodW)}`)) : ""}`,
          height: 1,
          flexShrink: 0,
          wrapMode: "none",
        });
        items.add(colHeader);
        v.items.forEach((item, i) => {
          const isSel = i === row;
          const canLeave = v.missing.includes(item.id) || v.outdated.includes(item.id);
          const mark = !canLeave ? "   " : excluded.has(item.id) ? "[ ]" : "[x]";
          const glyph = STATUS_GLYPH[item.status] ?? " ";
          const label = item.name && item.name.toLowerCase() !== item.id.toLowerCase() ? `${item.id} · ${item.name}` : item.id;
          const installed = item.installed || "—";
          const statusText = tr(`status.${item.status}` as TextKey);
          const methodText = item.method || "—";
          const line = new TextRenderable(renderer, {
            content: t`${fg(isSel ? theme.accent : theme.textDim)(isSel ? "▌" : " ")}${fg(theme.textStrong)(mark)} ${fg(statusColor(theme, item.status))(glyph)} ${bold(fg(theme.textStrong)(fit(label, toolW)))} ${fg(theme.textDim)(fit(installed, instW))} ${fg(statusColor(theme, item.status))(fit(statusText, statusW))}${showMethod ? fg(theme.textDim)(` ${fit(methodText, methodW)}`) : ""}`,
            height: 1,
            flexShrink: 0,
            wrapMode: "none",
            bg: isSel ? tint(theme.accent, theme.surface, 0.18) : theme.surface,
          });
          line.onMouseDown = (e) => {
            row = i;
            if (e.x - line.x <= 4) toggle();
            refresh();
          };
          items.add(line);
        });
        const children = items.getChildren();
        if (children[row + 1]) items.scrollChildIntoView(children[row + 1]!);
      }
    }

    // Panel below: the run, the plan, or the selected bundle with its actions.
    const shownBundle = v ?? views[selected];
    if (progress) {
      const p = progress;
      const finished = p.events.filter((e) => e.status === "ok" || e.status === "skip" || e.status === "fail").length;
      const failed = p.events.filter((e) => e.status === "fail").length;
      const seconds = Math.round((Date.now() - p.startedAt) / 1000);
      const word = p.done === undefined ? tr("inv.progressRunning") : p.done === 0 ? tr("inv.progressDone") : tr("inv.progressFailed", { code: p.done });
      detail.title = ` ${icon("update")}  ${p.name} · ${word} `;
      detail.borderColor = p.done === undefined ? theme.accent : p.done === 0 ? theme.ok : theme.error;
      const [on, off] = meter(theme, finished, Math.max(p.total, finished, 1), 30, failed ? theme.warn : theme.ok);
      const glyph = (st: string) => (st === "ok" ? "✓" : st === "fail" ? "✗" : st === "skip" ? "↷" : st === "start" ? "…" : "·");
      const lines = p.events.filter((e) => e.status !== "info").slice(short ? -2 : -4).map((e) => `${glyph(e.status)} ${[e.item, e.action].filter(Boolean).join(" · ")}`);
      detailText.content = t`${on}${off}  ${bold(fg(theme.textStrong)(`${finished}/${Math.max(p.total, finished)}`))}  ${fg(theme.textDim)(`${seconds}s`)}${failed ? fg(theme.error)(`  ✗ ${failed}`) : ""}
${fg(theme.text)(lines.join("\n"))}`;
      setActions([]);
    } else if (pending && planLines.length) {
      detail.title = ` ${icon("plan")}  ${tr("inv.plan")} · ${shownBundle?.name ?? ""} `;
      detail.borderColor = theme.warn;
      detailText.content = t`${fg(theme.warn)(tr("inv.steps", { n: planLines.length }))}
${fg(theme.text)(planLines.slice(0, short ? 2 : 4).join("\n") + (planLines.length > (short ? 2 : 4) ? `\n… +${planLines.length - (short ? 2 : 4)}` : ""))}`;
      const verb = pending.verb;
      setActions([[`${VERB_KEY[verb]}  ${tr("bundle.confirm")}`, verb, () => run(verb)]]);
    } else if (shownBundle) {
      detail.title = ` ${iconOf(shownBundle)}  ${shownBundle.name} `;
      detail.borderColor = theme.border;
      const color = stateColor(theme, shownBundle.state);
      // The selected bundle as the card says it, with every tool (spec 0053): the state per item waits in the bundle screen.
      const tools = `${tr("bundle.toolsLabel")}: ${shownBundle.items.map((item) => item.id).join(", ")}`;
      const state = showsState(shownBundle.state) ? `${STATE_GLYPH[shownBundle.state]} ${stateWord(shownBundle.state)}  ` : "";
      detailText.content = short
        ? t`${fg(color)(state)}${fg(theme.textDim)(tools)}`
        : t`${fg(theme.text)(shownBundle.description)}
${fg(color)(state)}${fg(theme.textDim)(tools)}`;
      const list: Array<[string, string, () => void]> = [];
      if (installTargets(shownBundle, v ? [...excluded] : []).length) list.push([`i  ${tr("bundle.install")}`, "install", () => run("install")]);
      if (shownBundle.outdated.length) list.push([`U  ${tr("bundle.update")}`, "update", () => run("update")]);
      if (!v) list.push([`Enter  ${tr("bundle.open")}`, "open", () => openBundle()]);
      else if (v.details) list.push([`d  ${tr(showGuide ? "bundle.showTools" : "bundle.showGuide")}`, "guide", () => toggleGuide()]);
      list.push([`v  ${tr("bundle.tools")}`, "tools", () => onSwitch()]);
      setActions(list);
    } else {
      detail.title = ` ${icon("bundles")}  ${tr("bundle.view")} `;
      detailText.content = tr("inv.unsupported");
      setActions([[`v  ${tr("bundle.tools")}`, "tools", () => onSwitch()]]);
    }

    if (message) {
      const color = message.level === "ok" ? theme.ok : message.level === "error" ? theme.error : theme.textStrong;
      status.content = t`${fg(color)(` ${message.text}`)}`;
    } else {
      // How to go on, without counting what is missing (spec 0053, DEC-005).
      status.content = v ? t`` : t` ${fg(theme.accent)("→")} ${fg(theme.textDim)(tr("bundle.hint"))}`;
    }
  };

  const toggle = () => {
    const v = current();
    const item = v?.items[row];
    if (!v || !item) return;
    if (!v.missing.includes(item.id) && !v.outdated.includes(item.id)) return;
    if (excluded.has(item.id)) excluded.delete(item.id);
    else excluded.add(item.id);
    resetPlan();
  };

  const onKey = (name: string): boolean => {
    // A finished run stays on screen until the next key.
    if (progress && progress.done !== undefined) progress = undefined;
    if (name === "i") {
      run("install");
      return true;
    }
    if (name === "U") {
      run("update");
      return true;
    }
    const cancelled = Boolean(pending);
    resetPlan();
    const v = current();
    if (v) {
      if (name === "escape" || name === "backspace") {
        closeBundle();
        return true;
      }
      if (name === "d" && v.details) {
        toggleGuide();
        return true;
      }
      if (showGuide) {
        if (name === "j" || name === "down") items.scrollBy(2);
        else if (name === "k" || name === "up") items.scrollBy(-2);
        else if (name === "g" || name === "home") items.scrollTo(0);
        else if (name === "end") items.scrollBy(100);
        else {
          if (cancelled) say(tr("inv.cancelled"));
          return false;
        }
      } else {
        if (name === "j" || name === "down") row = Math.min(row + 1, Math.max(v.items.length - 1, 0));
        else if (name === "k" || name === "up") row = Math.max(row - 1, 0);
        else if (name === "g" || name === "home") row = 0;
        else if (name === "end") row = Math.max(v.items.length - 1, 0);
        else if (name === "space" || name === " ") toggle();
        else {
          if (cancelled) say(tr("inv.cancelled"));
          return false;
        }
      }
    } else {
      const last = Math.max(views.length - 1, 0);
      if (name === "return" || name === "enter") {
        openBundle();
        return true;
      }
      if (name === "l" || name === "right") selected = Math.min(selected + 1, last);
      else if (name === "h" || name === "left") selected = Math.max(selected - 1, 0);
      else if (name === "j" || name === "down") selected = Math.min(selected + columns, last);
      else if (name === "k" || name === "up") selected = Math.max(selected - columns, 0);
      else if (name === "g" || name === "home") selected = 0;
      else if (name === "end") selected = last;
      else {
        if (cancelled) say(tr("inv.cancelled"));
        return false;
      }
    }
    if (!busy) message = cancelled ? { text: tr("inv.cancelled"), level: "info" } : undefined;
    refresh();
    return true;
  };

  return {
    root,
    load,
    refresh,
    onKey,
    get open() {
      return Boolean(opened);
    },
    get keys(): ScreenKey[] {
      if (opened) {
        return [
          { key: "esc", action: tr("key.backToList"), press: "escape" },
          { key: "d", action: tr(showGuide ? "bundle.showTools" : "bundle.showGuide"), press: "d" },
          { key: "j/k", action: tr("key.item"), press: "j" },
          { key: "space", action: tr("bundle.leaveOut"), press: "space" },
          { key: "i", action: tr("bundle.install"), press: "i" },
          { key: "U", action: tr("key.update"), press: "U" },
        ];
      }
      return [
        { key: "v", action: tr("bundle.tools"), press: "v" },
        { key: "←→", action: tr("bundle.move"), press: "l" },
        { key: "enter", action: tr("bundle.open"), press: "return" },
        { key: "i", action: tr("bundle.install"), press: "i" },
        { key: "U", action: tr("key.update"), press: "U" },
      ];
    },
  };
}
