/**
 * ReviOS dialog of the Windows Inventory (spec 0116).
 *
 * A framed box over the screen, in the pattern of form-dialog.ts: the warning
 * in plain words, a field where the person types REVIOS and an optional field
 * for the .apbx downloaded from the official page. Enter confirms only when
 * the typed text is exactly REVIOS; otherwise the box stays open with the
 * reason. Esc cancels at any moment. The box fits 80x24: on short screens it
 * drops the inner padding and the blank lines.
 */
import { BoxRenderable, InputRenderable, TextRenderable, type CliRenderer, type KeyEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { defaultReviosDeps, REVIOS_CONFIRMATION, REVIOS_URLS, reviosStatus, type ReviosState } from "../windows/revios.ts";
import { tr, type TextKey } from "./i18n.ts";

export const REVIOS_WARNING_KEYS: readonly TextKey[] = ["revios.warn1", "revios.warn2", "revios.warn3", "revios.warn4", "revios.warn5"];

/** Why the confirmation is refused, or undefined when the text is exactly REVIOS. */
export function reviosConfirmProblem(typed: string): string | undefined {
  return typed === REVIOS_CONFIRMATION ? undefined : tr("revios.wrong");
}

/** CLI arguments of the confirmed run; the path goes as one argument, never through a shell. */
export function reviosInstallArgs(values: { confirm: string; playbookFile?: string }): string[] {
  return ["install", "revios", "--confirm-revios", values.confirm, ...(values.playbookFile ? ["--playbook-file", values.playbookFile] : []), "--json"];
}

/** Lines of the official addresses, shown when nothing was opened. */
export function reviosOfficialLines(): string[] {
  return [tr("revios.official"), ...Object.values(REVIOS_URLS)];
}

/** State shown in the Inventory row; the screen asks again on each load. */
export function reviosTuiState(): Promise<ReviosState> {
  return reviosStatus(defaultReviosDeps()).then((status) => status.state, () => "unknown" as const);
}

export function reviosDialog(
  renderer: CliRenderer,
  theme: Theme,
  submit: (values: { confirm: string; playbookFile?: string }) => void,
  cancel: () => void,
) {
  const short = renderer.height < 30;
  const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
  overlay.onMouseDown = (event) => event.stopPropagation();
  const box = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 76, flexDirection: "column", paddingX: 2, paddingY: short ? 0 : 1,
    borderStyle: "rounded", borderColor: theme.warn, title: ` ${tr("revios.title")} `, titleColor: theme.warn, backgroundColor: theme.surface,
  });
  overlay.add(box);
  const text = (content: string, fg = theme.text, wrap = false) => {
    const node = new TextRenderable(renderer, { content, fg, selectable: false, wrapMode: wrap ? "word" : "none", ...(wrap ? {} : { height: 1 }) });
    box.add(node);
    return node;
  };
  for (const key of REVIOS_WARNING_KEYS) text(`! ${tr(key)}`, theme.warn, true);
  if (!short) text("");
  const fields = [
    { id: "confirm", label: text(tr("revios.confirmLabel"), theme.textStrong), input: new InputRenderable(renderer, { maxLength: 16, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, value: "" }) },
  ];
  box.add(fields[0]!.input);
  const fileLabel = text(tr("revios.fileLabel"), theme.textStrong);
  const fileInput = new InputRenderable(renderer, { maxLength: 260, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, value: "" });
  box.add(fileInput);
  fields.push({ id: "file", label: fileLabel, input: fileInput });
  const error = new TextRenderable(renderer, { content: "", fg: theme.error, wrapMode: "word", minHeight: 1 });
  box.add(error);
  text(tr("revios.keys"), theme.textDim);

  let index = 0;
  const focus = (next: number) => {
    index = next;
    fields.forEach((field, i) => {
      field.label.fg = i === index ? theme.accent : theme.textStrong;
      if (i === index) field.input.focus();
      else field.input.blur();
    });
  };
  fields.forEach((field, i) => {
    field.label.onMouseDown = () => focus(i);
    field.input.onMouseDown = () => focus(i);
  });
  const close = () => {
    renderer.keyInput.off("keypress", onKey);
    for (const field of fields) field.input.blur();
    overlay.destroyRecursively();
  };
  function onKey(key: KeyEvent) {
    const enter = key.name === "return" || key.name === "enter";
    if (!enter && !["tab", "escape"].includes(key.name) && !(key.ctrl && key.name === "c")) return;
    key.preventDefault();
    key.stopPropagation();
    if (key.name === "escape" || (key.ctrl && key.name === "c")) {
      close();
      cancel();
      return;
    }
    if (key.name === "tab") return focus((index + 1) % fields.length);
    const confirm = fields[0]!.input.value.trim();
    const problem = reviosConfirmProblem(confirm);
    if (problem) {
      error.content = problem;
      return;
    }
    const playbookFile = fileInput.value.trim() || undefined;
    close();
    submit({ confirm, playbookFile });
  }
  renderer.root.add(overlay);
  renderer.keyInput.prependListener("keypress", onKey);
  focus(0);
  return { close };
}
