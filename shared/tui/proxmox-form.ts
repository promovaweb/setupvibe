/**
 * Form dialog of the Proxmox screen (specs 0091, FR-010, 0092, FR-009, 0093,
 * FR-010, 0094, FR-010, 0095, FR-010, 0097, FR-008, 0100, FR-006, 0101, FR-008, and 0102, FR-007): the fields of a snapshot, a clone, a
 * backup, a restore, a migration, a backup job, a new guest, its resources, its
 * disks, its network cards, its cloud-init and an image, in the look of the add server dialog,
 * with the label on the left, the value on the right and a help line under it.
 *
 * A field with `options` is a choice: the options sit side by side when they
 * fit, and become `‹ value ›  2/5` when they do not. The options may depend
 * on the other values, as the storages of the chosen node do, and so may the
 * field itself, with `when`. Tab and
 * Shift+Tab move, space and the arrows change a choice, Enter goes on from
 * any field and Esc cancels; every field and button also takes a click.
 * `submit` returns the refused field to keep the form open, or nothing.
 *
 * Five more kinds of field: `multi` is a list of boxes in a window that
 * scrolls, `order` is the same kind of list where the marked items come first and
 * go up and down, `list` is a choice of one item in the same kind of window, for names
 * too long or too many to sit side by side, `counters` are small numbers side by side and `examples` are ready
 * texts that the arrows bring to a text field. A form with more fields than the
 * terminal has room for shows only the help of the current field, in a fixed
 * place under the fields. When not even so they fit, the fields scroll: the one
 * with the focus is always on the screen, and PgUp and PgDn go several at once.
 * A form with a list of its own and many other fields asks for that with `long`.
 * A `list` with `search` is cut down by what is typed on it, and the first
 * match becomes the choice.
 *
 * A `secret` field (spec 0100, FR-006) shows a dot for each character. What is
 * typed there is never one of the values: `submit` gets it apart, and it is
 * gone when the form closes.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, TextRenderable, type CliRenderer, type KeyEvent, type PasteEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { tr, type TextKey } from "./i18n.ts";

export type FormValues = Record<string, string>;
export interface FormProblem { field: string; message: string }
export interface FormItem { value: string; label: string; note?: string; group?: string }
export interface FormField {
  id: string;
  label: TextKey;
  help: (values: FormValues) => string;
  options?: (values: FormValues) => Array<{ value: string; label: string }>;
  maxLength?: number;
  /** List where any number of items can be marked; the value is the marked ones, separated by commas. Items with a `group` have its name beside the first of them. */
  multi?: (values: FormValues) => Array<FormItem>;
  /** Item of a `multi` that means nothing else: marking it clears the others, and marking another clears it. */
  alone?: string;
  /** What a list without items says; that there is no machine when omitted. */
  none?: TextKey;
  /** Long list where one item is chosen: the arrows and the page keys walk it, and the choice follows. */
  list?: (values: FormValues) => Array<FormItem>;
  /** First item of a `list` that chooses nothing yet, so that no item is taken by being the first; it is not counted. */
  ask?: TextKey;
  /** What is typed on a `list` leaves only the items that have it in the name or in the note, and chooses the first one. */
  search?: true;
  /** Item of a `list` to go back to when the chosen one leaves it; the first one when omitted. */
  fallback?: (values: FormValues) => string;
  /** List whose marked items have an order: the value is them, from the first to the last, separated by commas. The others come under them. */
  order?: (values: FormValues) => Array<FormItem>;
  /** Numbers of up to four digits, each one a value of its own. */
  counters?: Array<{ id: string; label: TextKey }>;
  /** Ready texts of a text field. */
  examples?: readonly string[];
  /** Text that is not shown nor among the values: `submit` gets it apart. A form has at most one. */
  secret?: true;
  /** The items of a `list` or of a `multi` take the whole width, under the label: for what has to be read whole. A marked item that leaves the list is not marked any more. */
  wide?: true;
  /** Shows the field only with these values; it is always there when omitted. */
  when?: (values: FormValues) => boolean;
}

/** What the title, the buttons and the keys say in a form that does not end in a plan, and what takes the place of its fields. */
export interface FormLook {
  title: string;
  fields: FormField[];
  initial?: FormValues;
  /** Label of the main button and line of keys; the ones of a plan when omitted. */
  action?: (values: FormValues) => { label: string; keys: string } | undefined;
  /** Why there is nothing to fill now, under the fields that are left. */
  empty?: (values: FormValues) => { title: string; body: string; failed: boolean } | undefined;
  /** The fields scroll even with a `multi` among them: how many there are depends on the machine. */
  long?: boolean;
}

const LABEL_WIDTH = 23;
/** Room of a choice at 80 columns, without the label. */
const VALUE_WIDTH = 44;
/** Lines of a compact form around its fields: borders, help, error, buttons and keys. */
const COMPACT_LINES = 7;
/** Counters in a row, and the width of the label of each one. */
const COUNTERS = 3;
const COUNTER_LABEL = 8;
/** Most dots of a secret on the screen. */
const MASK = 40;

export function proxmoxForm(
  renderer: CliRenderer, theme: Theme,
  { title, fields, initial = {}, action, empty, long = false }: FormLook,
  submit: (values: FormValues, secret: string) => FormProblem | "stay" | undefined, closed: () => void,
) {
  /** Fields on the screen, then the buttons. */
  const order = () => [...fields.filter((field) => !field.when || field.when(values())).map((field) => field.id), "ok", "cancel"];
  let current = fields[0]!.id;
  let open = true;
  /** Whether the error takes a second line, which the fields give away. */
  let tall = false;
  /** What was typed in the secret field, which never becomes the content of a node. */
  let secret = "";
  const masks: Record<string, TextRenderable> = {};
  const chosen: FormValues = {};
  const inputs: Record<string, InputRenderable> = {};
  const labels: Record<string, TextRenderable> = {};
  const helps: Record<string, TextRenderable> = {};
  const boxes: Record<string, BoxRenderable> = {};
  const choices: Record<string, BoxRenderable> = {};
  /** What was typed on the list with the focus, when it takes a search. */
  let sought = "";
  /** Item with the cursor of each list and counter with the focus of each group. */
  const cursors: Record<string, number> = {};
  const windowed = fields.some((field) => field.multi || field.list || field.order);
  const lists = fields.filter((field) => field.list || field.order).length;
  const compact = renderer.height < 2 * fields.length + 14 + (windowed ? 10 : 0) + 8 * Math.max(0, lists - 1);

  /** Lines for the fields when they do not all fit; a list already gives its own lines away. */
  const room = Math.max(3, renderer.height - COMPACT_LINES - (long && renderer.height >= 28 ? 2 : 0));
  const scrolls = compact && (long || (!windowed && fields.length >= room));
  /** Items of a list on the screen at once: what the other fields of the longest form leave. */
  const spare = long && !lists && fields.length <= 3 ? room - fields.length : lists ? Math.floor((room - fields.length) / lists) : renderer.height - 21;
  const listRows = compact ? Math.max(3, Math.min(8, spare)) : 8;
  /** Columns of a text under the fields: the dialog without borders and padding. */
  const columns = Math.min(84, Math.floor(renderer.width * 0.94)) - 6;

  const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
  overlay.onMouseDown = (event) => event.stopPropagation();
  const modal = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 84, flexDirection: "column", paddingX: 2, paddingY: renderer.height >= 28 ? 1 : 0,
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${title} `, titleColor: theme.accent, backgroundColor: theme.surface,
  });
  overlay.add(modal);
  const scroller = scrolls ? new ScrollBoxRenderable(renderer, { scrollX: false, scrollY: true, flexShrink: 0, height: room, backgroundColor: theme.surface }) : undefined;
  if (scroller) {
    // A click on a label focuses its field: the box around must not take the focus from it.
    scroller.focusable = false;
    modal.add(scroller);
  }
  const holder = scroller ?? modal;

  const text = (parent: BoxRenderable, content: string, fg = theme.text, extra: { width?: number; bg?: Theme["text"] } = {}, click?: () => void) => {
    const node = new TextRenderable(renderer, { content, fg, selectable: false, flexShrink: 0, wrapMode: "none", ...extra });
    if (click) node.onMouseDown = (event) => { event.stopPropagation(); click(); };
    parent.add(node);
    return node;
  };

  for (const field of fields) {
    const { id } = field;
    const box = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
    box.onMouseDown = (event) => { event.stopPropagation(); focus(id); };
    const line = new BoxRenderable(renderer, { flexDirection: "row", height: 1 });
    labels[id] = text(line, tr(field.label), theme.textStrong, { width: LABEL_WIDTH });
    if (field.options) {
      chosen[id] = initial[id] ?? "";
      choices[id] = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexGrow: 1 });
      line.add(choices[id]);
    } else if (field.multi || field.counters || field.list || field.order) {
      if (!field.counters) chosen[id] = initial[id] ?? "";
      for (const counter of field.counters ?? []) chosen[counter.id] = initial[counter.id] ?? "";
      cursors[id] = 0;
      choices[id] = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1 });
      if (field.wide) line.flexDirection = "column";
      line.height = "auto";
      line.add(choices[id]);
    } else if (field.secret) {
      masks[id] = new TextRenderable(renderer, { content: "", fg: theme.textStrong, bg: theme.surfaceHigh, flexGrow: 1, height: 1, selectable: false, wrapMode: "none" });
      line.add(masks[id]);
    } else {
      inputs[id] = new InputRenderable(renderer, { flexGrow: 1, flexBasis: 0, minWidth: 0, maxLength: field.maxLength ?? 64, value: initial[id] ?? "", backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      inputs[id].on(InputRenderableEvents.INPUT, () => { error.content = " "; tall = false; paint(); });
      line.add(inputs[id]);
      if (field.examples) text(line, ` ${tr("px.f.examples")}`, theme.accent, {}, () => { focus(id); example(field, 1); });
    }
    box.add(line);
    const under = new BoxRenderable(renderer, { flexDirection: "row", paddingLeft: LABEL_WIDTH });
    helps[id] = new TextRenderable(renderer, { content: "", fg: theme.textDim, selectable: false, wrapMode: "word", flexShrink: 1 });
    under.add(helps[id]);
    if (!compact) box.add(under);
    holder.add(box);
    boxes[id] = box;
  }
  const nothing = empty ? new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingY: 1, visible: false }) : undefined;
  const nothingTitle = new TextRenderable(renderer, { content: "", fg: theme.textStrong, selectable: false, wrapMode: "word" });
  const nothingBody = new TextRenderable(renderer, { content: "", fg: theme.textDim, selectable: false, wrapMode: "word" });
  if (nothing) {
    nothing.add(nothingTitle);
    nothing.add(nothingBody);
    modal.add(nothing);
  }
  const sharedHelp = compact ? new TextRenderable(renderer, { content: "", fg: theme.textDim, selectable: false, wrapMode: "word", height: 2, flexShrink: 0 }) : undefined;
  if (sharedHelp) modal.add(sharedHelp);
  const error = new TextRenderable(renderer, { content: " ", fg: theme.error, wrapMode: "word", minHeight: 1, flexShrink: 0, selectable: false });
  modal.add(error);
  const buttons = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0 });
  modal.add(buttons);
  const ok = text(buttons, ` ${tr("px.f.plan")} `, theme.text, {}, send);
  const cancel = text(buttons, ` ${tr("px.f.cancel")} `, theme.text, {}, close);
  const keys = text(modal, tr("px.f.keysPlan"), theme.textDim);

  function values(): FormValues {
    return { ...chosen, ...Object.fromEntries(Object.entries(inputs).map(([id, input]) => [id, input.value.trim()])) };
  }

  function choose(id: string, value: string) {
    chosen[id] = value;
    focus(id);
  }

  /** The option `step` places away, around the ends. */
  function cycle(field: FormField, step: number) {
    const options = field.options!(values());
    const at = options.findIndex((option) => option.value === chosen[field.id]);
    choose(field.id, options[(at + step + options.length) % options.length]!.value);
  }

  /** Puts the next ready text in the field. */
  function example(field: FormField, step: number) {
    const input = inputs[field.id]!;
    const list = field.examples!;
    const at = list.indexOf(input.value.trim());
    input.value = list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length]!;
    input.cursorOffset = input.value.length;
    paint();
  }

  const marked = (id: string) => chosen[id]!.split(",").filter(Boolean);

  /** Marks or clears items of a list, keeping the order of the list. */
  function mark(field: FormField, next: (value: string, on: boolean) => boolean, toggled?: string) {
    const now = marked(field.id);
    const after = field.multi!(values()).map((item) => item.value).filter((value) => next(value, now.includes(value)));
    const { alone } = field;
    chosen[field.id] = (alone === undefined || after.length < 2 ? after : after.filter((value) => (value === alone) === (toggled === alone))).join(",");
    focus(field.id);
  }

  /** Items of a list as they are on the screen: the ones in the order first. */
  function itemsOf(field: FormField): FormItem[] {
    const items = (field.multi ?? field.list ?? field.order)!(values());
    if (field.search && sought && field.id === current) {
      const text = sought.toLowerCase();
      /** The name itself comes first, then the names that start with the text, then the rest. */
      const rank = ({ label }: FormItem) => (label.toLowerCase() === text ? 0 : label.toLowerCase().startsWith(text) ? 1 : 2);
      return items.filter(({ label, note }) => `${label}\n${note ?? ""}`.toLowerCase().includes(text)).sort((a, b) => rank(a) - rank(b));
    }
    if (field.ask && items.length) return [{ value: "", label: tr(field.ask) }, ...items];
    if (!field.order) return items;
    const now = marked(field.id);
    return [...now.flatMap((value) => items.filter((item) => item.value === value)), ...items.filter((item) => !now.includes(item.value))];
  }

  /** Puts an item at the end of the order or takes it out; the cursor goes with it. */
  function toggleOrder(field: FormField, value: string) {
    const now = marked(field.id);
    chosen[field.id] = (now.includes(value) ? now.filter((id) => id !== value) : [...now, value]).join(",");
    follow(field, value);
  }

  /** Moves an item of the order `step` places; one that is out of it stays. */
  function shift(field: FormField, value: string, step: number) {
    const now = marked(field.id);
    const at = now.indexOf(value);
    const to = at + step;
    if (at >= 0 && to >= 0 && to < now.length) [now[at], now[to]] = [now[to]!, now[at]!];
    chosen[field.id] = now.join(",");
    follow(field, value);
  }

  function follow(field: FormField, value: string) {
    cursors[field.id] = Math.max(0, itemsOf(field).findIndex((item) => item.value === value));
    error.content = " ";
    focus(field.id);
  }

  function paintList(field: FormField, active: boolean) {
    const box = choices[field.id]!;
    const items = itemsOf(field);
    if (field.list) {
      // The cursor is the choice; one that is no longer on the list goes back to the first item.
      if (field.fallback && !items.some((item) => item.value === chosen[field.id])) chosen[field.id] = field.fallback(values());
      cursors[field.id] = Math.max(0, items.findIndex((item) => item.value === chosen[field.id]));
      chosen[field.id] = items[cursors[field.id]!]?.value ?? "";
    }
    if (field.wide && field.multi) chosen[field.id] = marked(field.id).filter((value) => items.some((item) => item.value === value)).join(",");
    const now = field.list ? [chosen[field.id]!] : marked(field.id);
    const at = cursors[field.id] = Math.max(0, Math.min(items.length - 1, cursors[field.id]!));
    const rows = Math.min(listRows, items.length);
    // The cursor stays near the middle of the window.
    const from = Math.max(0, Math.min(items.length - rows, at - Math.floor(rows / 2)));
    labels[field.id]!.content = `${tr(field.label)} · ${field.list ? "" : `${now.length}/`}${field.ask && items.length && items[0]!.value === "" ? items.length - 1 : items.length}`;
    if (field.search && sought && active) labels[field.id]!.content = `${tr(field.label)} /${sought.slice(-(LABEL_WIDTH - tr(field.label).length - 4))}▏`;
    /** Room of a name of a `list`: the label, the cursor and the mark take the rest. */
    const groups = Math.max(0, ...items.map((item) => (item.group ? item.group.length + 1 : 0)));
    const widest = columns - (field.wide ? 0 : LABEL_WIDTH) - 3 - (field.order ? 8 : 0) - groups;
    /** In an order the arrows of the rows stand in one column. */
    const longest = field.order ? Math.min(widest, Math.max(0, ...items.map((item) => item.label.length))) : 0;
    if (!items.length) text(box, tr(field.search && sought && active ? "px.noMatch" : field.none ?? "px.f.noItems"), theme.textDim);
    items.slice(from, from + rows).forEach((item, i) => {
      const lit = active && from + i === at;
      const on = now.includes(item.value);
      const row = new BoxRenderable(renderer, { flexDirection: "row", height: 1, backgroundColor: lit ? theme.surfaceHigh : theme.surface });
      row.onMouseDown = (event) => { event.stopPropagation(); if (field.list) return choose(field.id, item.value); if (field.order) return toggleOrder(field, item.value); cursors[field.id] = from + i; mark(field, (value, was) => (value === item.value ? !was : was), item.value); };
      text(row, lit ? "▌" : " ", theme.accent);
      // The first line of the window repeats the name of its group.
      if (groups) text(row, (i === 0 || items[from + i - 1]!.group !== item.group ? item.group ?? "" : "").padEnd(groups), theme.textDim);
      if (field.order) text(row, on ? `${String(from + i + 1).padStart(2)} ` : "   ", theme.textDim);
      const most = widest - (item.note && !field.multi ? item.note.length + 2 : 0) - (!field.order && items.length > rows ? 3 : 0);
      // A note of a `multi` gives its room away; without one the name is cut with a sign.
      const cut = (!field.multi || ((long || field.wide) && !item.note)) && item.label.length > most;
      row.add(new TextRenderable(renderer, { content: `${field.list ? (on ? "◉" : "○") : on ? "■" : "□"} ${cut ? `${item.label.slice(0, most - 1)}…` : item.label.padEnd(longest)}`, fg: on ? theme.accent : theme.text, selectable: false, wrapMode: "none", flexShrink: 1, minWidth: 0 }));
      if (item.note) text(row, `  ${item.note}`, theme.textDim);
      if (field.order && on) for (const [symbol, step] of [["▲", -1], ["▼", 1]] as const) text(row, ` ${symbol}`, lit ? theme.accent : theme.textDim, {}, () => shift(field, item.value, step));
      const more = i === 0 && from > 0 ? "  ↑" : i === rows - 1 && from + rows < items.length ? "  ↓" : "";
      if (more) text(row, more, theme.accent);
      box.add(row);
    });
  }

  function paintCounters(field: FormField, active: boolean) {
    const box = choices[field.id]!;
    for (let i = 0; i < field.counters!.length; i += COUNTERS) {
      const row = new BoxRenderable(renderer, { flexDirection: "row", height: 1 });
      field.counters!.slice(i, i + COUNTERS).forEach((counter, j) => {
        const lit = active && cursors[field.id] === i + j;
        const click = () => { cursors[field.id] = i + j; focus(field.id); };
        text(row, tr(counter.label).padEnd(COUNTER_LABEL), lit ? theme.accent : theme.text, {}, click);
        text(row, `${chosen[counter.id]}${lit ? "▏" : ""}`.padStart(5), theme.textStrong, { bg: theme.surfaceHigh }, click);
        text(row, "  ");
      });
      box.add(row);
    }
  }

  /** Lines the fields take in a form that scrolls: one each, and one for each item on the screen of a list. */
  const linesOf = (ids: string[]) => ids.reduce((sum, id) => sum + Math.max(1, Math.min(listRows, [fields.find((field) => field.id === id)].map((field) => (field?.multi || field?.list ? itemsOf(field).length : 1))[0]!)) + (fields.find((field) => field.id === id)?.wide ? 1 : 0), 0);

  function paint() {
    // The field with the focus may have left the screen: a read that ended may take it away.
    if (!order().includes(current)) return focus(order()[0]!);
    const none = empty?.(values());
    if (nothing) {
      nothing.visible = none !== undefined;
      nothingTitle.content = none?.title ?? "";
      nothingTitle.fg = none?.failed ? theme.error : theme.textStrong;
      nothingBody.content = none?.body ?? "";
    }
    const look = action?.(values());
    ok.content = ` ${look?.label ?? tr("px.f.plan")} `;
    keys.content = look?.keys ?? tr("px.f.keysPlan");
    for (const field of fields) {
      const { id } = field;
      boxes[id]!.visible = !field.when || field.when(values());
      const active = id === current;
      labels[id]!.fg = active ? theme.accent : theme.textStrong;
      const box = choices[id];
      if (masks[id]) masks[id].content = "•".repeat(Math.min([...secret].length, MASK)) + (active ? "▏" : "");
      if (box && !field.options) {
        for (const child of box.getChildren()) child.destroyRecursively();
        if (field.multi || field.list || field.order) paintList(field, active); else paintCounters(field, active);
      } else if (box) {
        const options = field.options!(values());
        // A choice that another field took away goes back to the first one.
        if (!options.some((option) => option.value === chosen[id])) chosen[id] = options[0]!.value;
        for (const child of box.getChildren()) child.destroyRecursively();
        const at = options.findIndex((option) => option.value === chosen[id]);
        const lit = { bg: active ? theme.surfaceHigh : theme.surface };
        if (options.reduce((sum, option) => sum + option.label.length + 5, -3) <= VALUE_WIDTH) {
          options.forEach((option, i) => {
            if (i) text(box, "   ");
            text(box, `${i === at ? "◉" : "○"} ${option.label}`, i === at ? theme.accent : theme.text, i === at ? lit : {}, () => choose(id, option.value));
          });
        } else {
          text(box, "‹ ", theme.accent, {}, () => cycle(field, -1));
          const { label } = options[at]!;
          text(box, label.length > VALUE_WIDTH - 12 ? `${label.slice(0, VALUE_WIDTH - 13)}…` : label, theme.accent, lit, () => cycle(field, 1));
          text(box, " ›", theme.accent, {}, () => cycle(field, 1));
          text(box, `  ${at + 1}/${options.length}`, theme.textDim);
        }
      }
      helps[id]!.content = field.help(values());
      // A help that starts with ! is a warning.
      const tone = field.help(values()).startsWith("!") ? theme.warn : theme.textDim;
      helps[id]!.fg = tone;
      if (sharedHelp && active) { sharedHelp.content = helps[id]!.content; sharedHelp.fg = tone; }
    }
    if (sharedHelp && !(current in boxes)) sharedHelp.content = "";
    if (scroller) {
      const shown = order().slice(0, -2);
      const at = shown.indexOf(current);
      const from = linesOf(shown.slice(0, at));
      const to = from + linesOf(shown.slice(at, at + 1));
      const height = scroller.height = Math.min(tall ? room - 1 : room, linesOf(shown));
      if (at >= 0 && from < scroller.scrollTop) scroller.scrollTo(from);
      else if (to > scroller.scrollTop + height) scroller.scrollTo(to - height);
    }
    ok.bg = current === "ok" ? theme.accent : theme.keyBackground;
    ok.fg = current === "ok" ? theme.background : theme.keyText;
    cancel.bg = current === "cancel" ? theme.accent : theme.surfaceHigh;
    cancel.fg = current === "cancel" ? theme.background : theme.text;
  }

  function focus(next: string) {
    if (next !== current) sought = "";
    current = next;
    for (const [id, input] of Object.entries(inputs)) if (id === next) input.focus(); else input.blur();
    paint();
  }

  function close() {
    if (!open) return;
    open = false;
    renderer.keyInput.off("keypress", onKey);
    renderer.keyInput.off("paste", onPaste);
    secret = "";
    for (const input of Object.values(inputs)) input.blur();
    if (!renderer.isDestroyed) overlay.destroyRecursively();
    closed();
  }

  function send() {
    const problem = submit(values(), secret);
    if (!problem) return close();
    const message = problem === "stay" ? " " : `✗ ${problem.message}`;
    error.content = message;
    tall = message.length > columns;
    if (problem === "stay") return paint();
    focus(problem.field);
  }

  function type(text: string) {
    secret = text;
    error.content = " ";
    tall = false;
    paint();
  }

  function onPaste(event: PasteEvent) {
    if (!(current in masks)) return;
    event.preventDefault();
    event.stopPropagation();
    // A copied password often brings the line break with it.
    type(secret + new TextDecoder().decode(event.bytes).replace(/[\r\n]+$/, ""));
  }

  function onKey(key: KeyEvent) {
    const enter = key.name === "return" || key.name === "enter";
    const leave = key.name === "escape" || (key.ctrl && key.name === "c");
    const field = fields.find((f) => f.id === current);
    const ready = field?.examples && (key.name === "up" || key.name === "down");
    // In a list the page keys walk the list.
    const page = scrolls && !field?.multi && (key.name === "pageup" || key.name === "pagedown");
    if (current in inputs && !enter && !leave && !ready && !page && key.name !== "tab") return;
    key.preventDefault();
    key.stopPropagation();
    if (leave) return close();
    if (key.name === "tab") {
      const ids = order();
      return focus(ids[(ids.indexOf(current) + (key.shift ? -1 : 1) + ids.length) % ids.length]!);
    }
    if (enter) return current === "cancel" ? close() : send();
    if (page) {
      const ids = order().slice(0, -2);
      const at = current in boxes ? ids.indexOf(current) : ids.length - 1;
      return focus(ids[Math.max(0, Math.min(ids.length - 1, at + (key.name === "pageup" ? 1 - room : room - 1)))]!);
    }
    if (field?.secret) {
      if (key.name === "backspace") return type([...secret].slice(0, -1).join(""));
      if (key.ctrl && key.name === "u") return type("");
      if (!key.ctrl && !key.meta && !key.super && key.sequence && !/[\x00-\x1f\x7f]/.test(key.sequence)) type(secret + key.sequence);
      return;
    }
    if (field?.examples) return example(field, key.name === "up" ? -1 : 1);
    const step = ["right", "down"].includes(key.name) ? 1 : ["left", "up"].includes(key.name) ? -1 : 0;
    if (field?.multi) {
      if (key.name === "space") {
        const at = field.multi(values())[cursors[current]!]?.value;
        return mark(field, (value, was) => (value === at ? !was : was), at);
      }
      if (key.name === "a" || key.name === "n") return mark(field, () => key.name === "a");
      cursors[current]! += key.name === "pageup" ? -listRows : key.name === "pagedown" ? listRows : step;
      return paint();
    }
    if (field?.order) {
      const items = itemsOf(field);
      const item = items[cursors[current]!];
      if (key.name === "space" && item) return toggleOrder(field, item.value);
      // On most keyboards + needs Shift and arrives by its character.
      if (item && (key.sequence === "+" || key.sequence === "-")) return shift(field, item.value, key.sequence === "+" ? -1 : 1);
      cursors[current] = Math.max(0, Math.min(items.length - 1, cursors[current]! + (key.name === "pageup" ? -listRows : key.name === "pagedown" ? listRows : step)));
      return paint();
    }
    if (field?.search) {
      const next = key.name === "backspace" ? [...sought].slice(0, -1).join("") : !step && !key.ctrl && !key.meta && !key.super && key.sequence && !/[\x00-\x1f\x7f]/.test(key.sequence) ? sought + key.sequence : undefined;
      if (next !== undefined) {
        sought = next;
        const items = itemsOf(field);
        // Without a match the choice waits: the next letters or Backspace bring one.
        if (sought && items.length) chosen[current] = items[0]!.value;
        error.content = " ";
        tall = false;
        return paint();
      }
    }
    if (field?.list) {
      const items = itemsOf(field);
      const at = cursors[current]! + (key.name === "pageup" ? -listRows : key.name === "pagedown" ? listRows : step);
      return choose(current, items[Math.max(0, Math.min(items.length - 1, at))]?.value ?? "");
    }
    if (field?.counters) {
      const counter = field.counters[cursors[current]!]!.id;
      if (/^\d$/.test(key.sequence)) chosen[counter] = `${chosen[counter]}${key.sequence}`.slice(0, 4);
      else if (key.name === "backspace") chosen[counter] = chosen[counter]!.slice(0, -1);
      else cursors[current] = Math.max(0, Math.min(field.counters.length - 1, cursors[current]! + step));
      return paint();
    }
    if (!field?.options) return;
    if (["space", "right", "down"].includes(key.name)) cycle(field, 1);
    else if (["left", "up"].includes(key.name)) cycle(field, -1);
  }

  renderer.root.add(overlay);
  renderer.keyInput.prependListener("keypress", onKey);
  renderer.keyInput.prependListener("paste", onPaste);
  focus(current);
  return {
    close,
    /** Fills a text field that is still empty and draws the help again. */
    fill(id: string, value: string) {
      if (!open || renderer.isDestroyed) return;
      const input = inputs[id];
      if (input && value && !input.value) input.value = value;
      paint();
    },
  };
}
