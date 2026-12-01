/** Modal de criação de usuário. Somente a máscara chega aos elementos de texto do terminal. */
import { BoxRenderable, InputRenderable, TextRenderable, type CliRenderer, type KeyEvent, type PasteEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { parsePublicKey } from "../users/ssh-key.ts";
import { USER_NAME } from "../users/create.ts";
import { validPassword } from "../users/password.ts";
import { tr } from "./i18n.ts";

const modes = ["none", "sudo", "nopasswd"] as const;
export type AccountAccess = (typeof modes)[number];
export interface NewAccount { name: string; mode: AccountAccess; password: string; sshKey?: string }
const fields = ["name", "mode", "password", "repeat", "sshKey", "create", "cancel"] as const;
type Field = (typeof fields)[number];

export function createUserDialog(renderer: CliRenderer, theme: Theme, exists: (name: string) => boolean,
  finish: (account?: NewAccount) => void) {
  let field: Field = "name";
  let mode: AccountAccess = "none";
  const secrets = { password: "", repeat: "" };
  const overlay = new BoxRenderable(renderer, {
    position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20,
    alignItems: "center", justifyContent: "center",
  });
  overlay.onMouseDown = event => event.stopPropagation();
  const form = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 58, flexDirection: "column", paddingX: 2, paddingY: 1,
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${tr("accounts.new")} `,
    titleColor: theme.accent, backgroundColor: theme.surface,
  });
  overlay.add(form);
  function line(text: string, parent = form) {
    const node = new TextRenderable(renderer, { content: text, fg: theme.text, height: 1, selectable: false, wrapMode: "none" });
    parent.add(node);
    return node;
  }
  line(tr("accounts.login"));
  const name = new InputRenderable(renderer, { maxLength: 32, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
  form.add(name);
  name.onMouseDown = () => focus("name");
  line(tr("accounts.select"));
  const choices = modes.map(value => {
    const node = line("");
    node.onMouseDown = () => { mode = value; focus("mode"); };
    return node;
  });
  function masked(which: "password" | "repeat") {
    const label = line(tr(which === "password" ? "accounts.password" : "accounts.repeat"));
    const node = line("");
    label.onMouseDown = node.onMouseDown = () => focus(which);
    return node;
  }
  const password = masked("password");
  const repeat = masked("repeat");
  line(tr("accounts.sshKey"));
  const sshKey = new InputRenderable(renderer, { backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
  form.add(sshKey);
  sshKey.onMouseDown = () => focus("sshKey");
  const error = new TextRenderable(renderer, { content: "", fg: theme.error, wrapMode: "word", minHeight: 1 });
  form.add(error);
  const buttons = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1 });
  form.add(buttons);
  const create = line(` ${tr("accounts.new")} `, buttons);
  const cancel = line(` ${tr("accounts.cancel")} `, buttons);
  create.onMouseDown = () => submit();
  cancel.onMouseDown = () => close();
  line(tr("accounts.dialogKeys")).fg = theme.textDim;

  function paint() {
    choices.forEach((node, i) => {
      node.content = `${mode === modes[i] ? "◉" : "○"}  ${i}  ${tr(`accounts.${modes[i]!}`)}`;
      node.fg = mode === modes[i] ? theme.accent : theme.text;
      node.bg = mode === modes[i] && field === "mode" ? theme.surfaceHigh : theme.surface;
    });
    for (const [key, node] of [["password", password], ["repeat", repeat]] as const) {
      node.content = "•".repeat(Math.min([...secrets[key]].length, 48)) + (field === key ? "▏" : "");
      node.bg = field === key ? theme.keyBackground : theme.surfaceHigh;
      node.fg = field === key ? theme.keyText : theme.text;
    }
    create.bg = field === "create" ? theme.accent : theme.keyBackground;
    cancel.bg = field === "cancel" ? theme.accent : theme.surfaceHigh;
    create.fg = field === "create" ? theme.background : theme.keyText;
    cancel.fg = field === "cancel" ? theme.background : theme.text;
  }

  function focus(next: Field) {
    field = next;
    if (next === "name") name.focus(); else name.blur();
    if (next === "sshKey") sshKey.focus(); else sshKey.blur();
    paint();
  }
  function close(account?: NewAccount) {
    renderer.keyInput.off("keypress", onKey);
    renderer.keyInput.off("paste", onPaste);
    secrets.password = secrets.repeat = "";
    name.blur();
    overlay.destroyRecursively();
    finish(account);
  }
  function submit() {
    const login = name.value.trim();
    if (!USER_NAME.test(login) || login === "root" || exists(login)) {
      error.content = tr(exists(login) ? "accounts.duplicate" : "accounts.invalid");
      focus("name");
    } else if (!validPassword(secrets.password)) {
      error.content = tr("accounts.requiredPassword");
      focus("password");
    } else if (secrets.password !== secrets.repeat) {
      error.content = tr("accounts.mismatch");
      secrets.repeat = "";
      focus("repeat");
    } else {
      let key: string | undefined;
      try { if (sshKey.value.trim()) key = parsePublicKey(sshKey.value.trim()); }
      catch { error.content = tr("accounts.invalidKey"); return focus("sshKey"); }
      close({ name: login, mode, password: secrets.password, sshKey: key });
    }
  }
  function onPaste(event: PasteEvent) {
    if (field === "name" || field === "sshKey") return;
    event.preventDefault();
    event.stopPropagation();
    if (field === "password" || field === "repeat") {
      const text = new TextDecoder().decode(event.bytes);
      if (/[\x00-\x1f\x7f]/.test(text)) error.content = tr("accounts.singleLine");
      else { secrets[field] += text; error.content = ""; }
      paint();
    }
  }
  function onKey(key: KeyEvent) {
    const enter = key.name === "return" || key.name === "enter";
    if ((field === "name" || field === "sshKey") && !enter && !["tab", "escape"].includes(key.name) && !(key.ctrl && key.name === "c")) return;
    key.preventDefault();
    key.stopPropagation();
    if (key.name === "escape" || (key.ctrl && key.name === "c")) return close();
    if (key.name === "tab") {
      const next = (fields.indexOf(field) + (key.shift ? -1 : 1) + fields.length) % fields.length;
      return focus(fields[next]!);
    }
    if (enter) {
      if (field === "create") return submit();
      if (field === "cancel") return close();
      return focus(fields[fields.indexOf(field) + 1]!);
    }
    if (field === "mode") {
      const i = modes.indexOf(mode);
      if (/^[012]$/.test(key.name)) mode = modes[Number(key.name)]!;
      else if (["down", "right", "space"].includes(key.name)) mode = modes[(i + 1) % modes.length]!;
      else if (["up", "left"].includes(key.name)) mode = modes[(i + modes.length - 1) % modes.length]!;
    } else if (field === "password" || field === "repeat") {
      if (key.name === "backspace") secrets[field] = [...secrets[field]].slice(0, -1).join("");
      else if (key.ctrl && key.name === "u") secrets[field] = "";
      else if (!key.ctrl && !key.meta && !key.super && key.sequence && !/[\x00-\x1f\x7f]/.test(key.sequence)) secrets[field] += key.sequence;
    }
    paint();
  }
  renderer.root.add(overlay);
  renderer.keyInput.prependListener("keypress", onKey);
  renderer.keyInput.prependListener("paste", onPaste);
  focus("name");
  return { close };
}
