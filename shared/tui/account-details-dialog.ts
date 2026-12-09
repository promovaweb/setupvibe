/** Consulta de uma conta Linux em um modal rolável com ações de sudo e remoção de nopasswd. Esc devolve o controle à lista. */
import { BoxRenderable, ScrollBoxRenderable, TextRenderable, fg, t, type CliRenderer, type KeyEvent } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";
import { readAccountDetails, type LinuxAccount } from "../users/accounts.ts";
import { tr, type TextKey } from "./i18n.ts";

export interface AccountDetailActions {
  onGrantSudo?(name: string): void;
  onRemoveNopasswd?(name: string): void;
}

/** Mostra os dados do NSS imediatamente, exibe ações da conta e cancela consultas auxiliares ao fechar. */
export function accountDetailsDialog(
  renderer: CliRenderer,
  theme: Theme,
  account: LinuxAccount,
  finish: () => void,
  readDetails = readAccountDetails,
  actions?: AccountDetailActions,
) {
  const request = new AbortController();
  let confirmingRemove = false;
  const isRoot = account.name === "root";

  const overlay = new BoxRenderable(renderer, {
    position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20,
    alignItems: "center", justifyContent: "center",
  });
  overlay.onMouseDown = event => event.stopPropagation();
  const dialog = new BoxRenderable(renderer, {
    width: "94%", maxWidth: 82, height: "90%", maxHeight: 30, paddingX: 2, flexDirection: "column",
    borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${tr("accounts.details")} `, titleColor: theme.accent,
    backgroundColor: theme.surface,
  });
  const body = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollX: false, scrollY: true });
  renderer.root.add(overlay);
  overlay.add(dialog);
  dialog.add(body);

  function field(label: string, value: string | number | undefined) {
    const text = value === undefined ? tr("status.unavailable") : String(value).replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
    body.add(new TextRenderable(renderer, {
      content: t`${fg(theme.textDim)(label)}  ${fg(theme.textStrong)(text || "—")}`, wrapMode: "char", flexShrink: 0,
    }));
  }
  field(tr("accounts.login"), account.name);
  field(tr("accounts.gecos"), account.gecos);
  field("UID", account.uid);
  field("GID", account.gid);
  field(tr("accounts.home"), account.home);
  field("Shell", account.shell);
  const loading = new TextRenderable(renderer, { content: tr("accounts.loadingDetails"), fg: theme.textDim });
  body.add(loading);

  const confirmNote = new TextRenderable(renderer, { content: "", fg: theme.warn, wrapMode: "word", flexShrink: 0 });
  dialog.add(confirmNote);

  const footer = new BoxRenderable(renderer, { flexDirection: "row", flexWrap: "wrap", gap: 2, flexShrink: 0 });
  if (actions?.onGrantSudo && !isRoot) {
    const grantBtn = new TextRenderable(renderer, { content: `s  ${tr("accounts.grant")}`, fg: theme.accent, selectable: false });
    grantBtn.onMouseDown = event => { if (event.button === 0) triggerGrant(); };
    footer.add(grantBtn);
  }
  if (actions?.onRemoveNopasswd && !isRoot) {
    const removeBtn = new TextRenderable(renderer, { content: `r  ${tr("accounts.removeNopasswd")}`, fg: theme.warn, selectable: false });
    removeBtn.onMouseDown = event => { if (event.button === 0) askRemoveNopasswd(); };
    footer.add(removeBtn);
  }
  if (isRoot && (actions?.onGrantSudo || actions?.onRemoveNopasswd)) {
    footer.add(new TextRenderable(renderer, { content: tr("accounts.rootProtected"), fg: theme.textDim }));
  }
  footer.add(new TextRenderable(renderer, { content: tr("accounts.detailScroll"), fg: theme.textDim }));
  const dismiss = new TextRenderable(renderer, { content: tr("accounts.detailClose"), fg: theme.accent, selectable: false });
  dismiss.onMouseDown = event => { if (event.button === 0) close(); };
  footer.add(dismiss);
  dialog.add(footer);

  function triggerGrant() {
    if (isRoot || !actions?.onGrantSudo) return;
    const handler = actions.onGrantSudo;
    close();
    handler(account.name);
  }

  function askRemoveNopasswd() {
    if (isRoot || !actions?.onRemoveNopasswd) return;
    confirmingRemove = true;
    dialog.borderColor = theme.warn;
    confirmNote.content = `! ${tr("accounts.removeNopasswdConfirm", { name: account.name })}`;
  }

  function cancelConfirm() {
    confirmingRemove = false;
    dialog.borderColor = theme.borderActive;
    confirmNote.content = "";
  }

  function confirmRemoveNow() {
    const handler = actions?.onRemoveNopasswd;
    cancelConfirm();
    if (!handler) return;
    close();
    handler(account.name);
  }

  function close() {
    request.abort();
    renderer.keyInput.off("keypress", onKey);
    overlay.destroyRecursively();
    finish();
  }

  function onKey(key: KeyEvent) {
    key.preventDefault();
    key.stopPropagation();
    if (confirmingRemove) {
      if (key.name === "return" || key.name === "enter") confirmRemoveNow();
      else if (key.name === "escape" || key.name === "n") cancelConfirm();
      return;
    }
    switch (key.name) {
      case "escape": case "q": close(); break;
      case "s": triggerGrant(); break;
      case "r": askRemoveNopasswd(); break;
      case "down": case "j": body.scrollBy(1); break;
      case "up": case "k": body.scrollBy(-1); break;
      case "pagedown": body.scrollBy(1, "viewport"); break;
      case "pageup": body.scrollBy(-1, "viewport"); break;
      case "home": body.scrollTo(0); break;
      case "end": body.scrollTo(Infinity); break;
    }
  }
  renderer.keyInput.prependListener("keypress", onKey);
  void readDetails(account.name, request.signal).then(details => {
    if (request.signal.aborted) return;
    loading.destroy();
    field(tr("accounts.primary"), details.primary);
    field(tr("accounts.groups"), details.groups?.join(", "));
    const rules = details.rules;
    if (rules?.length) {
      for (const rule of rules) field(tr("accounts.sudoRules"), rule);
    } else field(tr("accounts.sudoRules"), rules ? tr("accounts.none") : undefined);
    const states: Record<string, TextKey> = { P: "accounts.passSet", L: "accounts.passLocked", NP: "accounts.passEmpty" };
    const state = states[details.password ?? ""];
    field(tr("accounts.passState"), state ? tr(state) : undefined);
    for (const key of ["changed", "expires", "inactive", "accountExpires", "minDays", "maxDays", "warnDays"] as const) {
      const value = details[key];
      field(tr(`accounts.${key}`), value === "never" ? tr("accounts.never") : value);
    }
  }).catch(() => {
    if (!request.signal.aborted) loading.content = tr("status.unavailable");
  });
  return { close };
}
