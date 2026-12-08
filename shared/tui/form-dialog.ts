/**
 * Form dialog of the TUI (spec 0049): a framed box over the screen with
 * labeled fields, a help line under each one and an error line, in the
 * pattern of the create-user dialog. Text fields use InputRenderable;
 * choice fields cycle with space or the arrows. Tab and Shift+Tab move
 * between fields, Enter submits from any field, Esc cancels. `submit`
 * returns an error message to keep the dialog open, or nothing to close it.
 */
import { BoxRenderable, InputRenderable, TextRenderable, type CliRenderer, type KeyEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";

export interface FormField {
  id: string;
  label: string;
  help?: string;
  kind?: "text" | "choice";
  /** Values of a choice field. */
  values?: readonly string[];
  value?: string;
  maxLength?: number;
}

export function formDialog(
  renderer: CliRenderer,
  theme: Theme,
  options: { title: string; fields: FormField[]; keys: string },
  submit: (values: Record<string, string>) => string | undefined,
  cancel: () => void,
) {
  let index = 0;
  const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
  overlay.onMouseDown = (event) => event.stopPropagation();
  const form = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 60, flexDirection: "column", paddingX: 2, paddingY: 1,
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${options.title} `, titleColor: theme.accent, backgroundColor: theme.surface,
  });
  overlay.add(form);
  const text = (content: string, fg = theme.text) => {
    const node = new TextRenderable(renderer, { content, fg, height: 1, selectable: false, wrapMode: "none" });
    form.add(node);
    return node;
  };
  const choices: Record<string, string> = {};
  const inputs: Record<string, InputRenderable> = {};
  const labels: TextRenderable[] = [];
  const choiceLines: Record<string, TextRenderable> = {};
  options.fields.forEach((field, i) => {
    const label = text(field.label, theme.textStrong);
    label.onMouseDown = () => focus(i);
    labels.push(label);
    if (field.kind === "choice") {
      choices[field.id] = field.value ?? field.values?.[0] ?? "";
      const line = text("");
      line.onMouseDown = () => {
        focus(i);
        cycle(field, 1);
      };
      choiceLines[field.id] = line;
    } else {
      const input = new InputRenderable(renderer, { maxLength: field.maxLength ?? 64, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, value: field.value ?? "" });
      input.onMouseDown = () => focus(i);
      form.add(input);
      inputs[field.id] = input;
    }
    if (field.help) text(field.help, theme.textDim);
  });
  const error = new TextRenderable(renderer, { content: "", fg: theme.error, wrapMode: "word", minHeight: 1 });
  form.add(error);
  text(options.keys, theme.textDim);

  function cycle(field: FormField, step: number) {
    const values = field.values ?? [];
    const at = values.indexOf(choices[field.id]!);
    choices[field.id] = values[(at + step + values.length) % values.length]!;
    paint();
  }
  function paint() {
    options.fields.forEach((field, i) => {
      labels[i]!.fg = i === index ? theme.accent : theme.textStrong;
      const line = choiceLines[field.id];
      if (line) {
        line.content = (field.values ?? []).map((v) => (v === choices[field.id] ? `◉ ${v}` : `○ ${v}`)).join("   ");
        line.bg = i === index ? theme.surfaceHigh : theme.surface;
      }
    });
  }
  function focus(next: number) {
    index = next;
    options.fields.forEach((field, i) => {
      const input = inputs[field.id];
      if (!input) return;
      if (i === index) input.focus();
      else input.blur();
    });
    paint();
  }
  function values(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const field of options.fields) out[field.id] = field.kind === "choice" ? choices[field.id]! : inputs[field.id]!.value.trim();
    return out;
  }
  function close() {
    renderer.keyInput.off("keypress", onKey);
    for (const input of Object.values(inputs)) input.blur();
    overlay.destroyRecursively();
  }
  function onKey(key: KeyEvent) {
    const field = options.fields[index]!;
    const enter = key.name === "return" || key.name === "enter";
    const typing = field.kind !== "choice";
    if (typing && !enter && !["tab", "escape"].includes(key.name) && !(key.ctrl && key.name === "c")) return;
    key.preventDefault();
    key.stopPropagation();
    if (key.name === "escape" || (key.ctrl && key.name === "c")) {
      close();
      cancel();
      return;
    }
    if (key.name === "tab") return focus((index + (key.shift ? -1 : 1) + options.fields.length) % options.fields.length);
    if (enter) {
      const problem = submit(values());
      if (problem) {
        error.content = problem;
        return;
      }
      close();
      return;
    }
    if (["space", "right", "down"].includes(key.name)) cycle(field, 1);
    else if (["left", "up"].includes(key.name)) cycle(field, -1);
  }
  renderer.root.add(overlay);
  renderer.keyInput.prependListener("keypress", onKey);
  focus(0);
  return { close };
}
