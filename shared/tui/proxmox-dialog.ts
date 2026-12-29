/**
 * Add server dialog of the Proxmox screen (spec 0090, AC-028): where the
 * server is, name, address, token id, token secret and TLS check, each with a
 * help line, and how to create the token when the terminal is tall enough.
 *
 * The secret never reaches a text element: only its mask is drawn, typed or
 * pasted, and it is wiped when the dialog closes. Tab and Shift+Tab move,
 * space and the arrows change an option, Enter adds from any field, Esc
 * cancels; every field and button also takes a click. `submit` returns the
 * refused field with its reason to keep the dialog open, or nothing to close.
 *
 * With `edit` (spec 0120) the same dialog edits a server: the mode and the
 * name are fixed and hidden, the address, the token id and the check come
 * filled in, and the empty secret keeps the one in the vault. A failed test
 * keeps the dialog open and turns the button into "Save anyway", which saves
 * without the test. A new address shows that the stored token goes to it.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, TextRenderable, type CliRenderer, type KeyEvent, type PasteEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { normalizeUrl } from "../proxmox/connections.ts";
import { tr, type TextKey } from "./i18n.ts";

export interface NewServer {
  mode: "api" | "local";
  name: string;
  url: string;
  tokenId: string;
  secret: string;
  insecure: boolean;
  /** Edition only: false saves without testing the new data first. */
  test?: boolean;
}

/** The server being edited, as it is saved. */
export interface EditedServer {
  name: string;
  url: string;
  tokenId: string;
  insecure: boolean;
}

/** A refusal of the submit; `untested` offers saving without the test. */
export interface ServerRefusal {
  field: ServerField;
  message: string;
  untested?: boolean;
}

const FIELDS = ["mode", "name", "url", "tokenId", "secret", "tls", "add", "cancel"] as const;
export type ServerField = (typeof FIELDS)[number];
const NETWORK_ONLY: readonly ServerField[] = ["url", "tokenId", "secret", "tls"];
const FIXED_IN_EDIT: readonly ServerField[] = ["mode", "name"];
const LABEL_WIDTH = 23;
/** Longest mask drawn; the secret itself may be longer. */
const MASK = 44;

export function proxmoxServerDialog(renderer: CliRenderer, theme: Theme, submit: (server: NewServer) => Promise<ServerRefusal | undefined>, closed: () => void, edit?: EditedServer) {
  let field: ServerField = edit ? "url" : "mode";
  let mode: NewServer["mode"] = "api";
  let insecure = edit?.insecure ?? false;
  /** The values of the failed test of an edition: while they stay, the button saves without the test. */
  let untested: string | undefined;
  let secret = "";
  let busy = false;
  let open = true;

  const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
  overlay.onMouseDown = (event) => event.stopPropagation();
  const modal = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 84, flexDirection: "column", paddingX: 2, paddingY: renderer.height >= 28 ? 1 : 0,
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${tr(edit ? "px.a.edit" : "px.a.add")} `, titleColor: theme.accent, backgroundColor: theme.surface,
  });
  overlay.add(modal);

  const text = (parent: BoxRenderable, content: string, fg = theme.text, extra: { width?: number; wrapMode?: "none" | "word" } = {}) => {
    const node = new TextRenderable(renderer, { content, fg, selectable: false, flexShrink: 0, wrapMode: "none", ...extra });
    parent.add(node);
    return node;
  };

  const rows = {} as Record<ServerField, BoxRenderable>;
  const labels = {} as Record<ServerField, TextRenderable>;
  /** One field: label and value side by side, with the help under the value. */
  function row(id: ServerField, label: TextKey, help: TextKey, value: (line: BoxRenderable) => void) {
    const box = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
    const line = new BoxRenderable(renderer, { flexDirection: "row", height: 1 });
    labels[id] = text(line, tr(label), theme.textStrong, { width: LABEL_WIDTH });
    value(line);
    box.add(line);
    const under = new BoxRenderable(renderer, { flexDirection: "row", paddingLeft: LABEL_WIDTH });
    under.add(new TextRenderable(renderer, { content: tr(help), fg: theme.textDim, selectable: false, wrapMode: "word", flexShrink: 1 }));
    box.add(under);
    box.onMouseDown = (event) => { event.stopPropagation(); focus(id); };
    rows[id] = box;
    modal.add(box);
  }
  const input = () => new InputRenderable(renderer, { flexGrow: 1, maxLength: 256, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
  const inputs = { name: input(), url: input(), tokenId: input() };
  const option = (line: BoxRenderable, pick: () => void) => {
    const node = text(line, "");
    node.onMouseDown = (event) => { event.stopPropagation(); pick(); };
    return node;
  };

  let api!: TextRenderable, local!: TextRenderable, verify!: TextRenderable, accept!: TextRenderable, mask!: TextRenderable;
  row("mode", "px.f.mode", "px.f.modeHelp", (line) => {
    api = option(line, () => { mode = "api"; focus("mode"); });
    text(line, "   ");
    local = option(line, () => { mode = "local"; focus("mode"); });
  });
  row("name", "px.f.name", "px.f.nameHelp", (line) => line.add(inputs.name));
  row("url", "px.f.url", "px.f.urlHelp", (line) => line.add(inputs.url));
  row("tokenId", "px.f.tokenId", "px.f.tokenIdHelp", (line) => line.add(inputs.tokenId));
  row("secret", "px.f.secret", edit ? "px.f.secretKeep" : "px.f.secretHelp", (line) => {
    mask = new TextRenderable(renderer, { content: "", flexGrow: 1, height: 1, selectable: false, wrapMode: "none" });
    line.add(mask);
  });
  row("tls", "px.f.tls", "px.f.tlsHelp", (line) => {
    verify = option(line, () => { insecure = false; focus("tls"); });
    text(line, "   ");
    accept = option(line, () => { insecure = true; focus("tls"); });
  });

  if (edit) {
    inputs.name.value = edit.name;
    inputs.url.value = edit.url;
    inputs.tokenId.value = edit.tokenId;
  }
  // The review of the address and the button follow what is typed.
  if (edit) for (const node of Object.values(inputs)) node.on(InputRenderableEvents.INPUT, () => { if (open) paint(); });
  const error = new TextRenderable(renderer, { content: " ", fg: theme.error, wrapMode: "word", minHeight: 1, flexShrink: 0, selectable: false });
  modal.add(error);
  /** Review of an edition: a new address takes the stored token with it. */
  const review = new TextRenderable(renderer, { content: "", fg: theme.warn, wrapMode: "word", flexShrink: 0, selectable: false, visible: false });
  if (edit) modal.add(review);
  const buttons = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0 });
  modal.add(buttons);
  const add = text(buttons, ` ${tr(edit ? "px.f.save" : "px.f.add")} `);
  const cancel = text(buttons, ` ${tr("px.f.cancel")} `);
  add.onMouseDown = (event) => { event.stopPropagation(); void send(); };
  cancel.onMouseDown = (event) => { event.stopPropagation(); close(); };
  text(modal, tr(edit ? "px.f.editKeys" : "px.f.keys"), theme.textDim);
  if (!edit && renderer.height >= 30) {
    text(modal, " ");
    text(modal, tr("px.help.title"), theme.textStrong);
    for (const key of ["px.help.1", "px.help.2", "px.help.3"] as const) text(modal, tr(key), theme.textDim, { wrapMode: "word" });
  }

  const signature = () => JSON.stringify([inputs.url.value, inputs.tokenId.value, secret, insecure]);
  /** Any value changed after the failed test is tested again. */
  const saveAnyway = () => untested !== undefined && untested === signature();
  const shown = () => FIELDS.filter((id) => (edit ? !FIXED_IN_EDIT.includes(id) : mode === "api" || !NETWORK_ONLY.includes(id)));
  /** The address the stored token would go to, when it is a new one. */
  function goesTo(): string | undefined {
    if (!edit) return undefined;
    try {
      const url = normalizeUrl(inputs.url.value.trim());
      return url === edit.url ? undefined : url;
    } catch {
      return undefined;
    }
  }

  function paint() {
    for (const id of FIELDS) {
      if (rows[id]) rows[id].visible = shown().includes(id);
      if (labels[id]) labels[id].fg = id === field ? theme.accent : theme.textStrong;
    }
    const choice = (node: TextRenderable, on: boolean, label: TextKey, id: ServerField) => {
      node.content = `${on ? "◉" : "○"} ${tr(label)}`;
      node.fg = on ? theme.accent : theme.text;
      node.bg = on && field === id ? theme.surfaceHigh : theme.surface;
    };
    choice(api, mode === "api", "px.f.api", "mode");
    choice(local, mode === "local", "px.f.local", "mode");
    choice(verify, !insecure, "px.f.verify", "tls");
    choice(accept, insecure, "px.f.insecure", "tls");
    mask.content = "•".repeat(Math.min(secret.length, MASK)) + (field === "secret" ? "▏" : "");
    mask.bg = theme.surfaceHigh;
    mask.fg = theme.textStrong;
    add.bg = field === "add" ? theme.accent : theme.keyBackground;
    add.fg = field === "add" ? theme.background : theme.keyText;
    add.content = ` ${tr(edit ? (saveAnyway() ? "px.f.saveAnyway" : "px.f.save") : "px.f.add")} `;
    const target = goesTo();
    review.content = target ? `! ${tr("px.f.tokenGoes", { url: target })}` : "";
    review.visible = Boolean(target);
    cancel.bg = field === "cancel" ? theme.accent : theme.surfaceHigh;
    cancel.fg = field === "cancel" ? theme.background : theme.text;
  }

  function focus(next: ServerField) {
    field = next;
    for (const [id, node] of Object.entries(inputs)) if (id === next) node.focus(); else node.blur();
    paint();
  }

  function close() {
    if (!open) return;
    open = false;
    renderer.keyInput.off("keypress", onKey);
    renderer.keyInput.off("paste", onPaste);
    secret = "";
    untested = undefined;
    for (const node of Object.values(inputs)) node.blur();
    if (!renderer.isDestroyed) overlay.destroyRecursively();
    closed();
  }

  async function send() {
    if (busy) return;
    busy = true;
    const problem = await submit({ mode, name: inputs.name.value.trim(), url: inputs.url.value.trim(), tokenId: inputs.tokenId.value.trim(), secret, insecure, ...(edit ? { test: !saveAnyway() } : {}) });
    busy = false;
    if (!open) return;
    if (!problem) return close();
    error.content = `✗ ${problem.message}`;
    untested = edit && problem.untested ? signature() : undefined;
    if (untested !== undefined) return focus("add");
    focus(shown().includes(problem.field) ? problem.field : shown()[0]!);
  }

  function onPaste(event: PasteEvent) {
    if (field in inputs) return;
    event.preventDefault();
    event.stopPropagation();
    if (field !== "secret") return;
    // A copied secret often brings the line break with it.
    secret += new TextDecoder().decode(event.bytes).replace(/[\r\n]+$/, "");
    paint();
  }

  function onKey(key: KeyEvent) {
    const enter = key.name === "return" || key.name === "enter";
    const leave = key.name === "escape" || (key.ctrl && key.name === "c");
    if (field in inputs && !enter && !leave && key.name !== "tab") return;
    key.preventDefault();
    key.stopPropagation();
    if (leave) return close();
    if (key.name === "tab") {
      const list = shown();
      return focus(list[(list.indexOf(field) + (key.shift ? -1 : 1) + list.length) % list.length]!);
    }
    if (enter) return field === "cancel" ? close() : void send();
    if (field === "secret") {
      if (key.name === "backspace") secret = [...secret].slice(0, -1).join("");
      else if (key.ctrl && key.name === "u") secret = "";
      else if (!key.ctrl && !key.meta && !key.super && key.sequence && !/[\x00-\x1f\x7f]/.test(key.sequence)) secret += key.sequence;
    } else if (["space", "left", "right", "up", "down"].includes(key.name)) {
      if (field === "mode") mode = mode === "api" ? "local" : "api";
      else if (field === "tls") insecure = !insecure;
    }
    paint();
  }

  renderer.root.add(overlay);
  renderer.keyInput.prependListener("keypress", onKey);
  renderer.keyInput.prependListener("paste", onPaste);
  focus(field);
  return { close };
}
