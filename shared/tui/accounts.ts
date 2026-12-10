/** Painel de contas da edição ativa. As mutações usam os mesmos comandos e planos do CLI. */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, TextRenderable, type CliRenderer } from "@opentui/core";
import { createLinuxAccount, sudoCommand, userCommand } from "../commands/user.ts";
import { ensureSudo, type PlanContext } from "../commands/execute.ts";
import { panel } from "../core/tui/components.ts";
import type { Theme } from "../core/tui/theme.ts";
import { listAccounts, readAccountDetails, type LinuxAccount } from "../users/accounts.ts";
import { USER_NAME } from "../users/create.ts";
import { accountDetailsDialog } from "./account-details-dialog.ts";
import { createUserDialog, type NewAccount } from "./create-user-dialog.ts";
import { tr } from "./i18n.ts";
import { icon } from "./icons.ts";

type Stage = "list" | "filter" | "mode" | "confirm" | "busy";
type Access = "none" | "sudo" | "nopasswd";

export function accountPanel(
  renderer: CliRenderer,
  theme: Theme,
  readAccounts = listAccounts,
  readDetails = readAccountDetails,
  onAccountsChange?: (accounts: LinuxAccount[]) => void,
) {
  const box = panel(renderer, theme, { title: `${icon("user")}  ${tr("accounts.accounts")}`, width: "40%", active: true });
  box.minWidth = 28;
  const list = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false });
  const controls = new BoxRenderable(renderer, { flexShrink: 0, flexDirection: "column" });
  const note = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "word", flexShrink: 0 });
  box.add(list);
  box.add(note);
  box.add(controls);

  let accounts: LinuxAccount[] = [];
  let visible: LinuxAccount[] = [];
  let filter = "";
  let selected = 0;
  let stage: Stage = "list";
  let dialog: { close(): void } | undefined;
  let previousClick: { index: number; time: number; x: number; y: number } | undefined;
  let target = "";
  let mode: Access = "none";
  let editor: InputRenderable | undefined;
  let active = false;
  let generation = 0;

  function empty(container: BoxRenderable | ScrollBoxRenderable) {
    for (const child of container.getChildren()) child.destroyRecursively();
  }

  function row(caption: string, activate: () => void) {
    const item = new TextRenderable(renderer, { content: caption, fg: theme.accent, height: 1, selectable: false, flexShrink: 0 });
    item.onMouseDown = (event) => { event.stopPropagation(); previousClick = undefined; activate(); };
    return item;
  }

  function select(index: number) {
    const rows = list.getChildren();
    const paint = (i: number, chosen: boolean) => {
      const node = rows[i] as TextRenderable | undefined;
      const user = visible[i];
      if (!node || !user) return;
      node.content = `${chosen ? "▸" : " "} ${user.name}  ·  UID ${user.uid}`;
      node.bg = chosen ? theme.keyBackground : theme.surface;
      node.fg = chosen ? theme.keyText : theme.text;
    };
    paint(selected, false);
    selected = Math.max(0, Math.min(index, visible.length - 1));
    paint(selected, true);
    if (rows[selected]) list.scrollChildIntoView(rows[selected]!);
  }

  function openDetails() {
    const account = visible[selected];
    if (!account || dialog || stage !== "list") return;
    previousClick = undefined;
    dialog = accountDetailsDialog(
      renderer,
      theme,
      account,
      () => { dialog = undefined; },
      readDetails,
      {
        onGrantSudo: () => begin("sudo"),
        onRemoveNopasswd: (name) => {
          target = name;
          stage = "confirm";
          void applyRemoveNopasswd(name);
        },
      },
    );
  }

  function showAccounts(previous = visible[selected]?.name) {
    previousClick = undefined;
    visible = accounts.filter(user => user.name.includes(filter) || String(user.uid).includes(filter));
    empty(list);
    for (const [i, user] of visible.entries()) {
      const item = new TextRenderable(renderer, {
        content: `  ${user.name}  ·  UID ${user.uid}`, height: 1, selectable: false, flexShrink: 0, fg: theme.text, bg: theme.surface,
      });
      item.onMouseDown = event => {
        event.stopPropagation();
        if (stage !== "list" || dialog || event.button !== 0) { previousClick = undefined; return; }
        const last = previousClick;
        const time = renderer.clock.now();
        select(i);
        if (last && last.index === i && time - last.time <= 500 && Math.abs(event.x - last.x) <= 1 && event.y === last.y) {
          openDetails();
        } else previousClick = { index: i, time, x: event.x, y: event.y };
      };
      list.add(item);
    }
    select(visible.findIndex(user => user.name === previous));
    const count = filter ? `${visible.length}/${accounts.length}` : String(accounts.length);
    box.title = ` ${tr("accounts.accounts")} (${count}) `;
  }

  async function reload(message = "", color = theme.text) {
    const token = ++generation;
    note.fg = message ? color : theme.accent;
    note.content = message || `… ${tr("accounts.loading")}`;
    try {
      const users = await readAccounts();
      if (!active || token !== generation) return;
      accounts = users;
      onAccountsChange?.(accounts);
      showAccounts();
      if (stage === "list") note.content = message || (visible.length ? filter : `○ ${tr("accounts.empty")}`);
    } catch {
      if (active && token === generation) {
        accounts = [];
        onAccountsChange?.(accounts);
        showAccounts();
        note.fg = theme.error;
        note.content = [message, `✗ ${tr("accounts.readError")}`].filter(Boolean).join("\n");
      }
    }
  }

  function cancel() {
    editor?.blur();
    editor = undefined;
    stage = "list";
    note.fg = theme.text;
    note.content = "";
    draw();
  }

  function begin(verb: "create" | "sudo") {
    if (stage !== "list" || dialog) return;
    if (verb === "create") {
      dialog = createUserDialog(renderer, theme, login => accounts.some(user => user.name === login), account => {
        dialog = undefined;
        if (account) { stage = "confirm"; void apply(account); }
      });
      return;
    }
    target = visible[selected]?.name ?? "";
    if (!USER_NAME.test(target) || target === "root") {
      note.fg = theme.warn;
      note.content = `! ${tr("accounts.invalid")}`;
      return;
    }
    stage = "mode";
    note.content = "";
    draw();
  }

  function acceptInput() {
    filter = editor?.value.trim() ?? "";
    cancel();
    showAccounts();
    note.content = visible.length ? filter : `○ ${tr("accounts.empty")}`;
  }

  function editFilter() {
    stage = "filter";
    draw();
  }

  function choose(access: Access) {
    mode = access;
    stage = "confirm";
    draw();
  }

  async function apply(account?: NewAccount) {
    if (stage !== "confirm") return;
    stage = "busy";
    draw();
    let message: string;
    let color = theme.ok;
    try {
      // sudo lê a senha do operador no terminal, sem passar pelo formulário ou pelo log.
      if (ensureSudo(false)) {
        await renderer.suspend();
        try {
          const error = ensureSudo(true);
          if (error) throw new Error(error);
        } finally { await renderer.resume(); }
      }
      const access = account?.mode ?? mode;
      const ctx: PlanContext = { args: [account?.name ?? target], options: { sudo: access === "sudo", nopasswd: access === "nopasswd", "ssh-key": account?.sshKey },
        onStep: (done, total) => { if (active) note.content = `… ${tr("accounts.applying")} ${done}/${total}`; },
        path: ["user", account ? "create" : "sudo"], json: true, interactive: false, stdout: () => {}, stderr: () => {} };
      const result = account ? await createLinuxAccount(ctx, async () => account.password) : await sudoCommand.run!(ctx);
      if (result.code) {
        const data = result.data as { results?: { status: string; message?: string }[] };
        throw new Error(data.results?.find(step => step.status === "fail")?.message ?? (typeof result.text === "function" ? result.text() : result.text));
      }
      message = "✓ " + (account ? tr("accounts.created", { name: account.name }) : tr("accounts.done"));
    } catch (err) {
      color = theme.error;
      message = `✗ ${err instanceof Error ? err.message : String(err)}`;
    }
    stage = "list";
    if (active) { draw(); await reload(message, color); }
  }

  async function applyRemoveNopasswd(name: string) {
    if (stage !== "confirm") return;
    stage = "busy";
    draw();
    let message: string;
    let color = theme.ok;
    try {
      if (ensureSudo(false)) {
        await renderer.suspend();
        try {
          const error = ensureSudo(true);
          if (error) throw new Error(error);
        } finally { await renderer.resume(); }
      }
      const nopasswdCmd = userCommand.subcommands?.find((cmd) => cmd.name === "nopasswd");
      if (!nopasswdCmd?.run) throw new Error("user nopasswd command unavailable.");
      const ctx: PlanContext = {
        args: [name],
        options: { remove: true },
        onStep: (done, total) => { if (active) note.content = `… ${tr("accounts.applying")} ${done}/${total}`; },
        path: ["user", "nopasswd"],
        json: true,
        interactive: false,
        stdout: () => {},
        stderr: () => {},
      };
      const result = await nopasswdCmd.run(ctx);
      if (result.code) {
        const data = result.data as { results?: { status: string; message?: string }[] };
        throw new Error(data.results?.find(step => step.status === "fail")?.message ?? (typeof result.text === "function" ? result.text() : result.text));
      }
      message = `✓ ${tr("accounts.done")}`;
    } catch (err) {
      color = theme.error;
      message = `✗ ${err instanceof Error ? err.message : String(err)}`;
    }
    stage = "list";
    if (active) { draw(); await reload(message, color); }
  }

  function draw() {
    empty(controls);
    const add = (text: string, fn: () => void) => controls.add(row(text, fn));
    if (stage === "list") {
      add(tr("accounts.openDetails"), openDetails);
      add(`n  ${tr("accounts.new")}`, () => begin("create"));
      add(`s  ${tr("accounts.grant")}`, () => begin("sudo"));
      add(`/  ${tr("accounts.filter")}`, editFilter);
      return;
    }
    if (stage === "busy") { note.fg = theme.accent; note.content = `… ${tr("accounts.applying")}`; return; }
    if (stage === "filter") {
      note.content = tr("accounts.filter");
      editor = new InputRenderable(renderer, { value: filter, maxLength: 128, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong });
      editor.on(InputRenderableEvents.ENTER, acceptInput);
      controls.add(editor);
      editor.focus();
      add(`Enter  ${tr("accounts.next")}`, acceptInput);
    } else if (stage === "mode") {
      note.content = `${target} · ${tr("accounts.select")}`;
      add(`1  ${tr("accounts.sudo")}  [Enter]`, () => choose("sudo"));
      add(`2  ${tr("accounts.nopasswd")}`, () => choose("nopasswd"));
    } else {
      note.content = tr("accounts.review", { name: target, action: tr("accounts.grant"), mode: tr(`accounts.${mode}`) });
      add(`Enter  ${tr("accounts.confirm")}`, () => void apply());
    }
    add(`Esc  ${tr("accounts.cancel")}`, cancel);
  }

  function onKey(key: string): boolean {
    previousClick = undefined;
    if (dialog || stage === "busy") return true;
    if (stage !== "list") {
      if (key === "escape") cancel();
      else if (stage === "mode") {
        if (key === "enter" || key === "return") choose("sudo");
        if (key === "1") choose("sudo");
        if (key === "2") choose("nopasswd");
      } else if (stage === "confirm" && (key === "enter" || key === "return")) void apply();
      return true;
    }
    switch (key) {
      case "return": case "enter": openDetails(); break;
      case "n": begin("create"); break;
      case "s": begin("sudo"); break;
      case "u": void reload(); break;
      case "/": editFilter(); break;
      case "down": case "j": select(selected + 1); break;
      case "up": case "k": select(selected - 1); break;
      default: return false;
    }
    return true;
  }

  return { box, onKey,
    enter() { active = true; draw(); return reload(); },
    leave() { dialog?.close(); active = false; generation++; if (stage !== "busy") cancel(); },
  };
}
