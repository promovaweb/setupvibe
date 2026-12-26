/**
 * Form dialog of the Proxmox screen (specs 0091, FR-010, 0092, FR-009, and 0093,
 * FR-010): the fields of a snapshot, a clone, a backup, a restore, a migration and a backup job, in the look of the add server dialog, with the
 * label on the left, the value on the right and a help line under it.
 *
 * A field with `options` is a choice: the options sit side by side when they
 * fit, and become `‹ value ›  2/5` when they do not. The options may depend
 * on the other values, as the storages of the chosen node do, and so may the
 * field itself, with `when`. Tab and
 * Shift+Tab move, space and the arrows change a choice, Enter goes on from
 * any field and Esc cancels; every field and button also takes a click.
 * `submit` returns the refused field to keep the form open, or nothing.
 *
 * Three more kinds of field: `multi` is a list of boxes in a window that
 * scrolls, `counters` are small numbers side by side and `examples` are ready
 * texts that the arrows bring to a text field. A form with more fields than the
 * terminal has room for shows only the help of the current field, in a fixed
 * place under the fields.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, TextRenderable, type CliRenderer, type KeyEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { tr, type TextKey } from "./i18n.ts";

export type FormValues = Record<string, string>;
export interface FormProblem { field: string; message: string }
export interface FormField {
  id: string;
  label: TextKey;
  help: (values: FormValues) => string;
  options?: (values: FormValues) => Array<{ value: string; label: string }>;
  maxLength?: number;
  /** List where any number of items can be marked; the value is the marked ones, separated by commas. */
  multi?: (values: FormValues) => Array<{ value: string; label: string; note?: string }>;
  /** Numbers of up to four digits, each one a value of its own. */
  counters?: Array<{ id: string; label: TextKey }>;
  /** Ready texts of a text field. */
  examples?: readonly string[];
  /** Shows the field only with these values; it is always there when omitted. */
  when?: (values: FormValues) => boolean;
}

const LABEL_WIDTH = 23;
/** Room of a choice at 80 columns, without the label. */
const VALUE_WIDTH = 44;
/** Counters in a row, and the width of the label of each one. */
const COUNTERS = 3;
const COUNTER_LABEL = 8;

export function proxmoxForm(
  renderer: CliRenderer, theme: Theme,
  { title, fields, initial = {} }: { title: string; fields: FormField[]; initial?: FormValues },
  submit: (values: FormValues) => FormProblem | undefined, closed: () => void,
) {
  /** Fields on the screen, then the buttons. */
  const order = () => [...fields.filter((field) => !field.when || field.when(values())).map((field) => field.id), "ok", "cancel"];
  let current = fields[0]!.id;
  let open = true;
  const chosen: FormValues = {};
  const inputs: Record<string, InputRenderable> = {};
  const labels: Record<string, TextRenderable> = {};
  const helps: Record<string, TextRenderable> = {};
  const boxes: Record<string, BoxRenderable> = {};
  const choices: Record<string, BoxRenderable> = {};
  /** Item with the cursor of each list and counter with the focus of each group. */
  const cursors: Record<string, number> = {};
  const compact = renderer.height < 2 * fields.length + 14 + (fields.some((field) => field.multi) ? 10 : 0);
  /** Items of a list on the screen at once: what the other fields of the longest form leave. */
  const listRows = compact ? Math.max(3, Math.min(8, renderer.height - 21)) : 8;

  const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
  overlay.onMouseDown = (event) => event.stopPropagation();
  const modal = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 84, flexDirection: "column", paddingX: 2, paddingY: renderer.height >= 28 ? 1 : 0,
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${title} `, titleColor: theme.accent, backgroundColor: theme.surface,
  });
  overlay.add(modal);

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
    } else if (field.multi || field.counters) {
      if (field.multi) chosen[id] = initial[id] ?? "";
      for (const counter of field.counters ?? []) chosen[counter.id] = initial[counter.id] ?? "";
      cursors[id] = 0;
      choices[id] = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1 });
      line.height = "auto";
      line.add(choices[id]);
    } else {
      inputs[id] = new InputRenderable(renderer, { flexGrow: 1, maxLength: field.maxLength ?? 64, value: initial[id] ?? "", backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      inputs[id].on(InputRenderableEvents.INPUT, paint);
      line.add(inputs[id]);
      if (field.examples) text(line, ` ${tr("px.f.examples")}`, theme.accent, {}, () => { focus(id); example(field, 1); });
    }
    box.add(line);
    const under = new BoxRenderable(renderer, { flexDirection: "row", paddingLeft: LABEL_WIDTH });
    helps[id] = new TextRenderable(renderer, { content: "", fg: theme.textDim, selectable: false, wrapMode: "word", flexShrink: 1 });
    under.add(helps[id]);
    if (!compact) box.add(under);
    modal.add(box);
    boxes[id] = box;
  }
  const sharedHelp = compact ? new TextRenderable(renderer, { content: "", fg: theme.textDim, selectable: false, wrapMode: "word", height: 2, flexShrink: 0 }) : undefined;
  if (sharedHelp) modal.add(sharedHelp);
  const error = new TextRenderable(renderer, { content: " ", fg: theme.error, wrapMode: "word", minHeight: 1, flexShrink: 0, selectable: false });
  modal.add(error);
  const buttons = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0 });
  modal.add(buttons);
  const ok = text(buttons, ` ${tr("px.f.plan")} `, theme.text, {}, send);
  const cancel = text(buttons, ` ${tr("px.f.cancel")} `, theme.text, {}, close);
  text(modal, tr("px.f.keysPlan"), theme.textDim);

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
  function mark(field: FormField, next: (value: string, on: boolean) => boolean) {
    const now = marked(field.id);
    chosen[field.id] = field.multi!(values()).map((item) => item.value).filter((value) => next(value, now.includes(value))).join(",");
    focus(field.id);
  }

  function paintList(field: FormField, active: boolean) {
    const box = choices[field.id]!;
    const items = field.multi!(values());
    const now = marked(field.id);
    const at = cursors[field.id] = Math.max(0, Math.min(items.length - 1, cursors[field.id]!));
    const rows = Math.min(listRows, items.length);
    // The cursor stays near the middle of the window.
    const from = Math.max(0, Math.min(items.length - rows, at - Math.floor(rows / 2)));
    labels[field.id]!.content = `${tr(field.label)} · ${now.length}/${items.length}`;
    if (!items.length) text(box, tr("px.f.noItems"), theme.textDim);
    items.slice(from, from + rows).forEach((item, i) => {
      const lit = active && from + i === at;
      const on = now.includes(item.value);
      const row = new BoxRenderable(renderer, { flexDirection: "row", height: 1, backgroundColor: lit ? theme.surfaceHigh : theme.surface });
      row.onMouseDown = (event) => { event.stopPropagation(); cursors[field.id] = from + i; mark(field, (value, was) => (value === item.value ? !was : was)); };
      text(row, lit ? "▌" : " ", theme.accent);
      row.add(new TextRenderable(renderer, { content: `${on ? "■" : "□"} ${item.label}`, fg: on ? theme.accent : theme.text, selectable: false, wrapMode: "none", flexShrink: 1, minWidth: 0 }));
      if (item.note) text(row, `  ${item.note}`, theme.textDim);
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

  function paint() {
    for (const field of fields) {
      const { id } = field;
      boxes[id]!.visible = !field.when || field.when(values());
      const active = id === current;
      labels[id]!.fg = active ? theme.accent : theme.textStrong;
      const box = choices[id];
      if (box && !field.options) {
        for (const child of box.getChildren()) child.destroyRecursively();
        if (field.multi) paintList(field, active); else paintCounters(field, active);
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
          text(box, options[at]!.label.slice(0, VALUE_WIDTH - 12), theme.accent, lit, () => cycle(field, 1));
          text(box, " ›", theme.accent, {}, () => cycle(field, 1));
          text(box, `  ${at + 1}/${options.length}`, theme.textDim);
        }
      }
      helps[id]!.content = field.help(values());
      if (sharedHelp && active) sharedHelp.content = helps[id]!.content;
    }
    if (sharedHelp && !(current in boxes)) sharedHelp.content = "";
    ok.bg = current === "ok" ? theme.accent : theme.keyBackground;
    ok.fg = current === "ok" ? theme.background : theme.keyText;
    cancel.bg = current === "cancel" ? theme.accent : theme.surfaceHigh;
    cancel.fg = current === "cancel" ? theme.background : theme.text;
  }

  function focus(next: string) {
    current = next;
    for (const [id, input] of Object.entries(inputs)) if (id === next) input.focus(); else input.blur();
    paint();
  }

  function close() {
    if (!open) return;
    open = false;
    renderer.keyInput.off("keypress", onKey);
    for (const input of Object.values(inputs)) input.blur();
    if (!renderer.isDestroyed) overlay.destroyRecursively();
    closed();
  }

  function send() {
    const problem = submit(values());
    if (!problem) return close();
    error.content = `✗ ${problem.message}`;
    focus(problem.field);
  }

  function onKey(key: KeyEvent) {
    const enter = key.name === "return" || key.name === "enter";
    const leave = key.name === "escape" || (key.ctrl && key.name === "c");
    const field = fields.find((f) => f.id === current);
    const ready = field?.examples && (key.name === "up" || key.name === "down");
    if (current in inputs && !enter && !leave && !ready && key.name !== "tab") return;
    key.preventDefault();
    key.stopPropagation();
    if (leave) return close();
    if (key.name === "tab") {
      const ids = order();
      return focus(ids[(ids.indexOf(current) + (key.shift ? -1 : 1) + ids.length) % ids.length]!);
    }
    if (enter) return current === "cancel" ? close() : send();
    if (field?.examples) return example(field, key.name === "up" ? -1 : 1);
    const step = ["right", "down"].includes(key.name) ? 1 : ["left", "up"].includes(key.name) ? -1 : 0;
    if (field?.multi) {
      if (key.name === "space") {
        const at = field.multi(values())[cursors[current]!]?.value;
        return mark(field, (value, was) => (value === at ? !was : was));
      }
      if (key.name === "a" || key.name === "n") return mark(field, () => key.name === "a");
      cursors[current]! += key.name === "pageup" ? -listRows : key.name === "pagedown" ? listRows : step;
      return paint();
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
