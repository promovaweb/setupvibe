/**
 * `wsl` and `qemu` screens: the WSL 2 distributions of the Windows host and
 * the QEMU virtual machines of Omarchy, with the same executor the CLI uses.
 *
 *   status: host · machine · selection · notice from the host check
 *   ┌ Distros · 2/2 ──────┐ ┌ Detalhes · Debian ─────────────────┐
 *   │ ▌ Debian            │ │ [Tab] Ver ações   [u] Atualizar     │
 *   │   ● ativa · WSL 2   │ │ Instância  Debian                   │
 *   └─────────────────────┘ └─────────────────────────────────────┘
 *
 * Tab switches the left panel between the instances and the actions. An
 * action that writes asks its fields, then shows the plan: for actions with
 * `--dry-run`, the steps come from the real preview of `executeVirtual`, so
 * the screen shows what the CLI would do. `s` (pt) or `y` (en) confirms, Esc
 * or `n` cancels. While it runs the detail panel shows the progress with the
 * elapsed time; the result stays in the panel and the list is read again.
 * Reads (host check, lists) run at once; shell and console suspend the TUI.
 */
import { hostname } from "node:os";
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, bold, fg, t } from "@opentui/core";
import type { Options, Result } from "../core/cli/registry.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { clean, planSteps, resultDetail, stateOf, type Detail, type Tone } from "./virtual-details.ts";
import { commandLine, virtualActions, virtualRequest, type Provider, type VirtualAction } from "./virtual-actions.ts";

/** Same signature as `executeVirtual`; injectable so tests never touch a real host. */
export type VirtualExecute = (provider: Provider, path: string[], args?: string[], options?: Options, context?: { interactive?: boolean }) => Promise<Result>;
const execute: VirtualExecute = async (...args) => (await import("../commands/virtualization.ts")).executeVirtual(...args);

export interface Instance { name: string; state: string; [key: string]: unknown }
type Mode = "instances" | "actions" | "field" | "filter" | "plan" | "result";

function instances(data: unknown): Instance[] {
  const items = (data as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || !items.every((item) => item && typeof item.name === "string" && typeof item.state === "string")) {
    throw new AppError(ExitCode.CONFIG, "The host returned an invalid instance list.");
  }
  return items as Instance[];
}

/** Reads the instances; shared by the Home card and the screen. */
export async function listVirtual(provider: Provider, run: VirtualExecute = execute): Promise<Instance[]> {
  const result = await run(provider, [provider === "wsl" ? "distro" : "vm", "list"]);
  if (result.code) throw new AppError(result.code, clean(typeof result.text === "string" ? result.text : result.text()));
  return instances(result.data);
}

const EXIT_TEXT: Partial<Record<number, TextKey>> = {
  [ExitCode.PERMISSION]: "vm.e.permission",
  [ExitCode.PARTIAL]: "vm.e.partial",
  [ExitCode.REBOOT_PENDING]: "vm.e.reboot",
  [ExitCode.UNSUPPORTED_SYSTEM]: "vm.e.unsupported",
  [ExitCode.LOCKED]: "vm.e.locked",
  [ExitCode.CREDENTIALS]: "vm.e.credentials",
};

/** Error message with the meaning of its exit code, when the code has one. */
export function failure(err: unknown): string {
  const msg = clean(err instanceof Error ? err.message : String(err));
  if (!(err instanceof AppError)) return msg;
  const key = EXIT_TEXT[err.code];
  return [key && tr(key), msg].filter(Boolean).join(" · ");
}

/** Second line of a list row: the state as symbol, color and word, then what the list knows. */
function rowExtra(provider: Provider, row: Instance): string {
  if (provider === "wsl") return [typeof row.version === "number" ? "WSL " + row.version : "", typeof row.user === "string" ? row.user : ""].filter(Boolean).join(" · ");
  return [typeof row.cpus === "number" ? row.cpus + " vCPU" : "", typeof row.memoryMiB === "number" ? Math.round(row.memoryMiB / 1024) + " GiB" : ""].filter(Boolean).join(" · ");
}

/** Creates the screen of one provider. `run` replaces the executor in tests. */
export function createVirtualScreen(provider: Provider, run: VirtualExecute = execute): Screen {
  const wsl = provider === "wsl";
  const group = wsl ? "distro" : "vm";
  let ctx: ScreenContext;
  let list: ScrollBoxRenderable;
  let detail: ScrollBoxRenderable;
  let status: TextRenderable;
  let progressLine: TextRenderable | undefined;
  let editor: InputRenderable | undefined;
  let mode: Mode = "instances";
  let rows: Instance[] = [];
  let filter = "";
  let selected = "";
  let info: Detail | undefined;
  let infoLoading = false;
  let listError = "";
  let querying = false;
  let hostNotice = "";
  let notice = "";
  let actionIndex = 0;
  let action: VirtualAction | undefined;
  let values: string[] = [];
  let plan: { loading: boolean; steps?: string[]; error?: string } = { loading: false };
  let output: Detail = { text: "" };
  let failed = false;
  let live = false;
  let pending = false;
  let since = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let listVersion = 0;
  let detailVersion = 0;
  let hostVersion = 0;
  let planVersion = 0;

  const visible = () => rows.filter(({ name }) => name.toLowerCase().includes(filter.toLowerCase()));
  const actions = () => virtualActions(provider, selected || undefined);
  const clear = (box: BoxRenderable) => { for (const child of box.getChildren()) child.destroyRecursively(); };
  const toneColor = (theme: Theme, tone: Tone) => tone === "ok" ? theme.ok : tone === "warn" ? theme.warn : tone === "error" ? theme.error : tone === "dim" ? theme.textDim : theme.text;
  const elapsed = () => tr("vm.elapsed", { s: Math.floor((Date.now() - since) / 1000) });

  function line(box: BoxRenderable, content: string | StyledText, color?: Theme["text"], click?: () => void, selectedRow = false) {
    const item = new TextRenderable(ctx.renderer, { content, fg: color ?? ctx.theme.text, flexShrink: 0, wrapMode: "word",
      bg: selectedRow ? ctx.theme.surfaceHigh : ctx.theme.surface, selectable: !click });
    if (click) item.onMouseDown = (e) => { e.stopPropagation(); click(); };
    box.add(item);
    return item;
  }

  /** Key/value table: dim label in a fixed column, value in full color. */
  function table(box: BoxRenderable, value: Detail) {
    const { theme } = ctx;
    if ("text" in value) {
      if (value.text) line(box, value.text, value.text.startsWith("!") || value.text.startsWith("✗") ? theme.warn : theme.text);
      return;
    }
    const width = Math.min(20, Math.max(0, ...value.rows.map((row) => row.label.length)));
    for (const row of value.rows) {
      line(box, t`${fg(theme.textDim)(row.label.padEnd(width))}  ${fg(toneColor(theme, row.tone))(row.value)}`);
    }
  }

  function statusText() {
    const { theme } = ctx;
    const head = [tr(wsl ? "vm.host.wsl" : "vm.host.qemu"), clean(hostname()), selected && clean(selected)].filter(Boolean).join("  /  ");
    const tail = notice || (pending ? "… " + (action?.title ?? "") + " · " + elapsed() : hostNotice);
    const tone = tail.startsWith("!") || tail.startsWith("✗") ? theme.warn : tail.startsWith("…") ? theme.accent : theme.textDim;
    return tail ? t`${fg(theme.textStrong)(head)}${fg(theme.textDim)("  ·  ")}${fg(tone)(tail)}` : t`${fg(theme.textStrong)(head)}`;
  }

  function tick() {
    if (!live || !pending || ctx.renderer.isDestroyed) return;
    status.content = statusText();
    if (progressLine && !progressLine.isDestroyed) progressLine.content = t`${fg(ctx.theme.accent)("… " + (action?.title ?? ""))}${fg(ctx.theme.textDim)("  " + elapsed())}`;
  }

  function paint() {
    if (!live || ctx.renderer.isDestroyed) return;
    const { theme, renderer } = ctx;
    const items = visible();
    const inList = mode === "instances" || mode === "filter";
    const choosing = mode === "instances" || mode === "actions";
    const menu = actions();
    editor?.blur();
    editor = undefined;
    progressLine = undefined;
    clear(list);
    clear(detail);
    detail.scrollTop = 0;

    // Left panel: instances or actions, with the count and the filter in the title.
    const listName = tr(wsl ? "vm.list.wsl" : "vm.list.qemu");
    const listGlyph = icon(inList ? (wsl ? "wsl" : "qemu") : "plan");
    list.title = ` ${listGlyph ? `${listGlyph}  ` : ""}` + (inList ? [listName, items.length + "/" + rows.length, filter ? "/" + clean(filter) : ""].filter(Boolean).join(" · ")
      : [tr("vm.actions"), selected ? clean(selected) : ""].filter(Boolean).join(" · ")) + " ";
    list.borderColor = choosing ? theme.borderActive : theme.border;
    list.titleColor = choosing ? theme.accent : theme.textDim;

    // Detail panel changes identity with the state: detail, plan, progress, result.
    const about = pending ? tr("vm.progress") : mode === "plan" ? tr("vm.plan") : mode === "result" ? tr("vm.result") :
      mode === "filter" ? tr("vm.filter") : mode === "field" ? tr("vm.parameters") : mode === "actions" ? tr("vm.actions") : tr("vm.details");
    const detailGlyph = icon(pending ? "update" : mode === "plan" ? "plan" : mode === "result" ? (failed ? "error" : "ok") : "details");
    const subject = pending || mode === "plan" || mode === "result" || mode === "field" || mode === "actions" ? action?.title ?? menu[actionIndex]?.title : selected;
    detail.title = ` ${detailGlyph ? `${detailGlyph}  ` : ""}` + [about, mode === "actions" ? menu[actionIndex]?.title : subject ? clean(subject) : ""].filter(Boolean).join(" · ") + " ";
    detail.borderColor = pending ? theme.accent : mode === "plan" ? theme.warn : mode === "result" ? (failed ? theme.error : theme.ok) :
      mode === "field" || mode === "filter" ? theme.borderActive : theme.border;
    detail.titleColor = pending ? theme.accent : mode === "plan" ? theme.warn : mode === "result" ? (failed ? theme.error : theme.ok) :
      mode === "field" || mode === "filter" ? theme.accent : theme.textDim;
    status.content = statusText();

    if (inList) {
      if (querying) line(list, tr("vm.loading"), theme.accent);
      if (listError) line(list, "✗ " + listError, theme.error);
      if (!querying && !listError && !items.length) {
        line(list, filter ? tr("vm.noMatch", { filter: clean(filter) }) : tr(wsl ? "vm.empty.wsl" : "vm.empty.qemu"), theme.textDim);
      }
      for (const row of items) {
        const active = selected === row.name;
        const state = stateOf(row.state);
        const extra = rowExtra(provider, row);
        const content = t`${fg(active ? theme.accent : theme.border)(active ? "▌ " : "  ")}${bold(fg(active ? theme.accent : theme.textStrong)(clean(row.name)))}
  ${fg(toneColor(theme, state.tone))(state.symbol + " " + state.word)}${fg(theme.textDim)(extra ? " · " + clean(extra) : "")}`;
        const node = line(list, content, undefined, () => {
          if (mode === "instances" && !pending) void select(row.name);
        }, active);
        if (active) list.scrollChildIntoView(node);
      }
    } else {
      menu.forEach((item, i) => {
        const active = i === actionIndex;
        const content = t`${fg(active ? theme.accent : theme.border)(active ? "▌ " : "  ")}${active ? bold(fg(theme.accent)(item.title)) : fg(theme.text)(item.title)}`;
        const node = line(list, content, undefined, () => {
          if (mode !== "actions" || pending) return;
          actionIndex = i;
          begin();
        }, active);
        if (active) list.scrollChildIntoView(node);
      });
    }

    const button = (title: string, click: () => void) => line(detail, title, theme.accent, click);
    if (pending && action) {
      progressLine = line(detail, "");
      tick();
      line(detail, commandLine(provider, action, values), theme.textDim);
      if (plan.steps?.length) plan.steps.forEach((step, i) => line(detail, t`${fg(theme.accent)("… ")}${fg(theme.textDim)(`${i + 1}. ${step}`)}`));
      line(detail, tr("vm.progressHint"), theme.textDim);
    } else if (mode === "filter" || mode === "field") {
      const field = action?.fields?.[values.length];
      if (mode === "field" && action?.fields) line(detail, tr("vm.fieldStep", { n: values.length + 1, total: action.fields.length }), theme.textDim);
      line(detail, mode === "filter" ? tr("vm.filterField") : field!.title, theme.textStrong);
      editor = new InputRenderable(renderer, { value: mode === "filter" ? filter : field?.initial ?? "",
        backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, maxLength: 2048 });
      editor.on(InputRenderableEvents.ENTER, submit);
      detail.add(editor);
      // The key that opened the field still reaches the focused renderable in the same event.
      const fieldToFocus = editor;
      queueMicrotask(() => { if (live && editor === fieldToFocus && !fieldToFocus.isDestroyed) fieldToFocus.focus(); });
      button(tr("vm.continue"), submit);
      button(tr("vm.cancel"), cancel);
    } else if (mode === "plan" && action) {
      if (plan.loading) line(detail, tr("vm.planning"), theme.accent);
      else if (plan.error) {
        line(detail, tr("vm.planRefused"), theme.error);
        line(detail, plan.error, theme.error);
      } else if (plan.steps) {
        line(detail, tr("vm.planHead"), theme.textDim);
        if (!plan.steps.length) line(detail, tr("vm.planEmpty"), theme.ok);
        plan.steps.forEach((step, i) => line(detail, t`${fg(theme.warn)(`${i + 1}.`)} ${fg(theme.text)(step)}`));
      } else line(detail, tr("vm.planNoPreview"), theme.textDim);
      line(detail, t`${fg(theme.textDim)(tr("vm.command") + "  ")}${fg(theme.textStrong)(commandLine(provider, action, values))}`);
      if (action.warning) line(detail, "! " + action.warning, theme.warn);
      if (!plan.loading && !plan.error) button(tr("vm.confirm"), () => void perform());
      button(tr("vm.cancel"), cancel);
    } else if (mode === "result") {
      const title = action?.title ?? "";
      line(detail, t`${bold(fg(failed ? theme.error : theme.ok)((failed ? "✗ " : "✓ ") + title))}${fg(theme.textDim)(" · " + tr(failed ? "vm.failed" : "vm.ok"))}`);
      button(tr("vm.backToList"), toList);
      table(detail, output);
    } else if (mode === "actions") {
      const choice = menu[actionIndex];
      if (choice) {
        line(detail, choice.title, theme.textStrong);
        line(detail, commandLine(provider, choice, [], choice.dryRun && !choice.readOnly), theme.textDim);
        if (choice.warning) line(detail, "! " + choice.warning, theme.warn);
      }
      button(tr("vm.openAction"), begin);
      button(tr("vm.showList"), toList);
    } else {
      button(tr("vm.showActions"), toActions);
      button(tr("vm.refresh"), reload);
      if (infoLoading) line(detail, tr("vm.reading", { name: clean(selected) }), theme.accent);
      else if (info) table(detail, info);
      else if (listError) line(detail, tr("vm.errorHint"), theme.warn);
      else if (!selected && !querying) line(detail, tr(wsl ? "vm.emptyHint.wsl" : "vm.emptyHint.qemu"), theme.textDim);
    }
    ctx.refreshKeys?.();
  }

  async function select(name: string) {
    selected = name;
    const version = ++detailVersion;
    info = undefined;
    infoLoading = Boolean(name);
    paint();
    if (!name) return;
    try {
      const result = await run(provider, [group, "status"], [name]);
      if (version === detailVersion) info = resultDetail(provider, result);
    } catch (err) {
      if (version === detailVersion) info = { text: "✗ " + failure(err) };
    }
    if (version !== detailVersion) return;
    infoLoading = false;
    if (mode === "instances") paint();
  }

  async function refresh() {
    const version = ++listVersion;
    ++detailVersion;
    querying = true;
    listError = "";
    if (mode === "instances") paint();
    try {
      const loaded = await listVirtual(provider, run);
      if (version !== listVersion) return;
      rows = loaded;
    } catch (err) {
      if (version !== listVersion) return;
      rows = [];
      listError = failure(err);
    }
    querying = false;
    const items = visible();
    const name = items.some((r) => r.name === selected) ? selected : items[0]?.name ?? "";
    if (mode === "instances") await select(name);
    else if (mode === "result") selected = name;
  }

  /** The host check runs beside the list: a missing KVM or a pending restart shows in the status line. */
  async function checkHost() {
    const version = ++hostVersion;
    try {
      const result = await run(provider, ["doctor"]);
      if (version !== hostVersion) return;
      const data = result.data as { ready?: boolean; kvm?: boolean; reboot?: boolean } | null;
      hostNotice = data?.reboot ? tr("vm.n.reboot") : data?.kvm === false ? tr("vm.n.kvm") : data?.ready === false ? tr("vm.n.notReady") : "";
    } catch (err) {
      if (version !== hostVersion) return;
      hostNotice = "! " + failure(err);
    }
    if (mode === "instances" && live && !ctx.renderer.isDestroyed) status.content = statusText();
  }

  function reload() {
    notice = "";
    toList();
    void checkHost();
  }
  function toList() {
    mode = "instances";
    actionIndex = 0;
    void refresh();
  }
  function toActions() {
    if (pending) return;
    notice = "";
    mode = "actions";
    actionIndex = 0;
    paint();
  }
  function begin() {
    if (pending || mode !== "actions") return;
    const chosen = actions()[actionIndex];
    if (!chosen) return;
    action = chosen;
    values = [];
    notice = "";
    plan = { loading: false };
    if (action.readOnly || action.interactive) { void perform(); return; }
    if (action.fields?.length) { mode = "field"; paint(); } else void showPlan();
  }
  function submit() {
    if (!editor) return;
    const value = editor.value.trim();
    if (mode === "filter") {
      filter = value;
      toList();
      return;
    }
    if (!value && !action?.fields?.[values.length]?.optional) {
      notice = tr("vm.required");
      status.content = statusText();
      return;
    }
    notice = "";
    values.push(value);
    if (values.length < (action?.fields?.length ?? 0)) paint();
    else void showPlan();
  }
  function cancel() {
    ++planVersion;
    if (mode === "filter") { toList(); return; }
    mode = "actions";
    notice = tr("vm.cancelled");
    paint();
  }

  /** Shows the plan; for actions with `--dry-run` the steps are the real preview, which writes nothing. */
  async function showPlan() {
    if (!action) return;
    mode = "plan";
    const version = ++planVersion;
    plan = { loading: action.dryRun };
    paint();
    if (!action.dryRun) return;
    const request = virtualRequest(action, values);
    try {
      const result = await run(provider, request.path, request.args, { ...request.options, "dry-run": true }, { interactive: false });
      if (version !== planVersion) return;
      plan = result.code ? { loading: false, error: clean(typeof result.text === "string" ? result.text : result.text()) } : { loading: false, steps: planSteps(result.data) ?? [] };
    } catch (err) {
      if (version !== planVersion) return;
      plan = { loading: false, error: failure(err) };
    }
    if (mode === "plan") paint();
  }

  async function perform() {
    if (!action || pending) return;
    if (mode === "plan" && (plan.loading || plan.error)) return;
    const current = action;
    const request = virtualRequest(current, values);
    const interactive = current.interactive;
    const { renderer } = ctx;
    pending = true;
    notice = "";
    since = Date.now();
    paint();
    try {
      if (interactive) await renderer.suspend();
      try {
        const result = await run(provider, request.path, request.args, request.options, { interactive });
        failed = Boolean(result.code);
        output = resultDetail(provider, result);
      } finally {
        if (interactive && !renderer.isDestroyed) await renderer.resume();
      }
    } catch (err) {
      failed = true;
      output = { text: "✗ " + failure(err) };
    } finally {
      pending = false;
      mode = "result";
      actionIndex = 0;
      paint();
      if (live) {
        if (current.path[0] === "init") void checkHost();
        await refresh();
      }
    }
  }

  const keyOf = (key: string, action: TextKey, press?: string): ScreenKey => ({ key, action: tr(action), ...(press ? { press } : {}) });

  return {
    id: provider,
    get title() { return tr(wsl ? "tab.wsl" : "tab.qemu"); },
    get description() { return tr(wsl ? "vm.desc.wsl" : "vm.desc.qemu"); },
    get keys(): ScreenKey[] {
      const cancelKey = keyOf("Esc", "vm.key.cancel", "escape");
      if (pending) return [];
      if (mode === "field" || mode === "filter") return [keyOf("Enter", "vm.key.continue", "return"), cancelKey];
      if (mode === "plan") {
        return plan.loading || plan.error ? [cancelKey] : [keyOf(tr("vm.confirmKey"), "vm.key.confirm", tr("vm.confirmKey")), cancelKey, keyOf("PgUp/Dn", "vm.key.scroll")];
      }
      if (mode === "result") return [keyOf("Enter", "vm.key.list", "return"), keyOf("PgUp/Dn", "vm.key.scroll")];
      return [
        keyOf("Tab", "vm.key.panel", "tab"),
        keyOf("Enter", "vm.key.open", "return"),
        keyOf("u", "key.refresh", "u"),
        ...(mode === "instances" ? [keyOf("/", "key.filter", "/")] : []),
        keyOf("↑↓", "vm.key.select"),
        keyOf("PgUp/Dn", "vm.key.scroll"),
      ];
    },
    mount(context) {
      ctx = context;
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0, paddingTop: 1 });
      status = new TextRenderable(renderer, { content: "", height: 1, fg: theme.textStrong, wrapMode: "none", flexShrink: 0 });
      root.add(status);
      const body = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, minHeight: 0, gap: 1 });
      const options = { borderStyle: "rounded" as const, border: true, borderColor: theme.border, titleColor: theme.accent,
        paddingX: 1, backgroundColor: theme.surface, scrollX: false, scrollY: true, minHeight: 0 };
      // The list takes at most 40% of the width, with 28 columns at least.
      list = new ScrollBoxRenderable(renderer, { ...options, width: "36%", minWidth: 28, flexShrink: 0 });
      detail = new ScrollBoxRenderable(renderer, { ...options, flexGrow: 1, minWidth: 0 });
      body.add(list);
      body.add(detail);
      root.add(body);
      return root;
    },
    onEnter(context) {
      ctx = context;
      live = true;
      if (pending || mode === "result") paint();
      else reload();
      timer = setInterval(tick, 1000);
      timer.unref?.();
    },
    onLeave() {
      live = false;
      editor?.blur();
      if (timer) clearInterval(timer);
      timer = undefined;
      ++listVersion;
      ++detailVersion;
      ++hostVersion;
      ++planVersion;
      if (mode === "field" || mode === "filter" || mode === "plan") mode = "instances";
    },
    onKey(key) {
      const enter = key === "return" || key === "enter";
      if (mode === "field" || mode === "filter") {
        if (key === "escape") cancel();
        else if (enter) submit();
        return true;
      }
      // While an action runs, only the global keys act.
      if (pending) return !["?", "q", "escape", "backspace", "L", "T", "E"].includes(key) && !/^[0-9]$/.test(key);
      if (key === "pageup" || key === "pagedown") {
        detail.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3));
        return true;
      }
      if (mode === "plan") {
        if (key === tr("vm.confirmKey")) void perform();
        else if (["escape", "backspace", "n"].includes(key)) cancel();
        else return !["?", "q", "L", "T", "E"].includes(key) && !/^[0-9]$/.test(key);
        return true;
      }
      if (mode === "result") {
        if (enter || key === "u" || key === "escape") { notice = ""; toList(); return true; }
        return false;
      }
      if (key === "tab" || (enter && mode === "instances")) {
        if (mode === "actions") toList(); else toActions();
      } else if (enter && mode === "actions") begin();
      else if (key === "escape" && mode === "actions") { notice = ""; toList(); }
      else if (key === "u") reload();
      else if (key === "/" && mode === "instances") { mode = "filter"; paint(); }
      else if (["up", "down", "j", "k"].includes(key)) {
        const delta = key === "up" || key === "k" ? -1 : 1;
        if (mode === "actions") {
          actionIndex = Math.max(0, Math.min(actions().length - 1, actionIndex + delta));
          paint();
        } else {
          const items = visible();
          const index = items.findIndex((item) => item.name === selected);
          const row = items[Math.max(0, Math.min(items.length - 1, index + delta))];
          if (row && row.name !== selected) void select(row.name);
        }
      } else return false;
      return true;
    },
  };
}
