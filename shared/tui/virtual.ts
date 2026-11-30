/** Lista e opera instâncias no host com o mesmo executor usado pela CLI. */
import { hostname } from "node:os";
import { BoxRenderable, InputRenderable, ScrollBoxRenderable, TextRenderable } from "@opentui/core";
import type { Result } from "../core/cli/registry.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Screen, ScreenContext } from "../core/tui/screen.ts";
import { clean, resultText, stateLabel } from "./virtual-details.ts";
import { tr } from "./i18n.ts";
import { label, preview, virtualActions, virtualRequest, type Provider, type VirtualAction } from "./virtual-actions.ts";

type Execute = (provider: Provider, path: string[], args?: string[], options?: Record<string, string | boolean>, context?: { interactive?: boolean }) => Promise<Result>;
const execute: Execute = async (...args) => (await import("../commands/virtualization.ts")).executeVirtual(...args);
type Instance = { name: string; state: string };
type Mode = "instances" | "actions" | "field" | "filter" | "plan" | "result";

function instances(data: unknown): Instance[] {
  const items = (data as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || !items.every((item) => item && typeof item.name === "string" && typeof item.state === "string")) {
    throw new Error(label("O host devolveu uma lista de instâncias inválida.", "The host returned an invalid instance list."));
  }
  return items;
}

/** Leitura compartilhada entre o cartão da Home e o gerenciador. */
export async function listVirtual(provider: Provider, run: Execute = execute): Promise<Instance[]> {
  const result = await run(provider, [provider === "wsl" ? "distro" : "vm", "list"]);
  if (result.code) throw new AppError(result.code, message(result));
  return instances(result.data);
}

const message = (result: Result) => typeof result.text === "string" ? result.text : result.text();
function failure(err: unknown): string {
  const msg = clean(err instanceof Error ? err.message : String(err));
  if (!(err instanceof AppError)) return msg;
  const descriptions: Partial<Record<number, string>> = {
    [ExitCode.PERMISSION]: label("Permissão insuficiente", "Permission denied"),
    [ExitCode.PARTIAL]: label("Execução parcial", "Partially completed"),
    [ExitCode.REBOOT_PENDING]: label("Reinício pendente", "Restart required"),
    [ExitCode.UNSUPPORTED_SYSTEM]: label("Host incompatível", "Unsupported host"),
  };
  return [descriptions[err.code], msg].filter(Boolean).join(" · ");
}

/** Instancia as telas por provedor. O executor injetável permite testes sem VMs reais. */
export function createVirtualScreen(provider: Provider, run: Execute = execute): Screen {
  const wsl = provider === "wsl";
  const group = wsl ? "distro" : "vm";
  let ctx: ScreenContext;
  let list: ScrollBoxRenderable;
  let detail: ScrollBoxRenderable;
  let status: TextRenderable;
  let editor: InputRenderable | undefined;
  let mode: Mode = "instances";
  let rows: Instance[] = [];
  let filter = "";
  let selected = "";
  let info = "";
  let listError = "";
  let querying = false;
  let hostNotice = "";
  let hostVersion = 0;
  let actionIndex = 0;
  let action: VirtualAction | undefined;
  let values: string[] = [];
  let output = "";
  let failed = false;
  let live = false;
  let pending = false;
  let since = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let listVersion = 0;
  let detailVersion = 0;
  const visible = () => rows.filter(({ name }) => name.toLowerCase().includes(filter.toLowerCase()));
  const actions = () => virtualActions(provider, selected || undefined);
  const listTitle = () => wsl ? label("Distros WSL", "WSL distros") : label("Máquinas virtuais", "Virtual machines");
  const clear = (box: BoxRenderable) => { for (const child of box.getChildren()) child.destroyRecursively(); };

  function line(box: BoxRenderable, content: string, color = ctx.theme.text, click?: () => void, selectedRow = false) {
    const item = new TextRenderable(ctx.renderer, { content, fg: color, flexShrink: 0, wrapMode: "word",
      bg: selectedRow ? ctx.theme.surfaceHigh : ctx.theme.surface, selectable: !click });
    if (click) item.onMouseDown = (e) => { e.stopPropagation(); click(); };
    box.add(item);
    return item;
  }

  function progress() {
    if (live && pending) status.content = "… " + (action?.title ?? "") + "  " + Math.floor((Date.now() - since) / 1000) + " s";
  }

  function paint() {
    if (!live || ctx.renderer.isDestroyed) return;
    ctx.refreshKeys?.();
    const { theme, renderer } = ctx;
    const items = visible();
    const inList = mode === "instances" || mode === "filter";
    const choosing = mode === "instances" || mode === "actions";
    const menu = actions();
    const about = mode === "instances" ? label("Detalhes", "Details") :
      mode === "plan" ? label("Confirmar ação", "Confirm action") :
      mode === "result" ? label("Resultado", "Result") :
      mode === "filter" ? label("Filtrar por nome", "Filter by name") : label("Ação", "Action");
    editor?.blur();
    editor = undefined;
    clear(list);
    clear(detail);
    detail.scrollTop = 0;
    list.title = " " + (inList ? (wsl ? "WSL" : "QEMU") + " · " + items.length + "/" + rows.length : label("Ações", "Actions")) + " ";
    list.borderColor = choosing ? theme.borderActive : theme.border;
    list.titleColor = choosing ? theme.accent : theme.textDim;
    detail.title = " " + about + " ";
    detail.borderColor = pending ? theme.accent : mode === "plan" ? theme.warn : mode === "result" ? (failed ? theme.error : theme.ok) : theme.border;
    status.content = [wsl ? "Windows · WSL 2" : "Omarchy · QEMU", clean(hostname()), selected && clean(selected)].filter(Boolean).join("  /  ");
    if (pending) progress();
    else if (mode === "instances" && hostNotice) {
      status.content = (wsl ? "WSL" : "QEMU") + "  /  " + clean(hostname()) + "  ·  " + hostNotice;
    }
    if (inList) {
      if (filter) line(list, "/ " + clean(filter), theme.accentSecondary);
      if (querying) line(list, label("… Consultando instâncias", "… Reading instances"), theme.accent);
      if (listError) line(list, "! " + listError, theme.error);
      if (!querying && !listError && !items.length) line(list, filter ? label("Nenhum nome corresponde ao filtro.", "No matching names.") : label("Nenhuma instância.", "No instances."), theme.textDim);
      for (const row of items) {
        const active = selected === row.name;
        const node = line(list, (active ? "▌ " : "  ") + clean(row.name) + "\n  " + stateLabel(row.state), active ? theme.accent : theme.text, () => {
          if (mode === "instances" && !pending) void select(row.name);
        }, active);
        if (active) list.scrollChildIntoView(node);
      }
    } else {
      menu.forEach((item, i) => {
        const active = i === actionIndex;
        const node = line(list, (active ? "▌ " : "  ") + item.title, active ? theme.accent : theme.text, () => {
          if (mode !== "actions" || pending) return;
          actionIndex = i;
          begin();
        }, active);
        if (active) list.scrollChildIntoView(node);
      });
    }
    const button = (title: string, click: () => void) => line(detail, title, theme.accent, click);
    if (pending) {
      line(detail, "… " + (action?.title ?? ""), theme.accent);
      if (action) line(detail, preview(provider, action, values));
    } else if (mode === "filter" || mode === "field") {
      const field = action?.fields?.[values.length];
      line(detail, mode === "filter" ? label("Nome ou parte do nome", "Full or partial name") : field!.title, theme.textStrong);
      editor = new InputRenderable(renderer, { value: mode === "filter" ? filter : field?.initial ?? "",
        focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, maxLength: 2048 });
      detail.add(editor);
      // A tecla que abriu o campo também chega ao foco nativo no mesmo evento.
      const fieldToFocus = editor;
      queueMicrotask(() => { if (live && editor === fieldToFocus) fieldToFocus.focus(); });
      button(label("[Enter] Continuar", "[Enter] Continue"), submit);
      button(label("[Esc] Cancelar", "[Esc] Cancel"), cancel);
    } else if (mode === "plan" && action) {
      line(detail, action.title, theme.textStrong);
      line(detail, preview(provider, action, values));
      if (action.warning) line(detail, "! " + action.warning, theme.warn);
      button(label("[s] Confirmar", "[y] Confirm"), () => void perform());
      button(label("[Esc] Cancelar", "[Esc] Cancel"), cancel);
    } else if (mode === "result") {
      line(detail, (failed ? "✗ " : "✓ ") + (action?.title ?? ""), failed ? theme.error : theme.ok);
      button(label("[Enter] Voltar à lista", "[Enter] Back to list"), toList);
      line(detail, output);
    } else if (mode === "actions") {
      const choice = menu[actionIndex]!;
      line(detail, choice.title, theme.textStrong);
      if (choice.warning) line(detail, "! " + choice.warning, theme.warn);
      button(label("[Enter] Abrir ação", "[Enter] Open action"), begin);
      button(label("[Tab] Instâncias", "[Tab] Instances"), toList);
    } else {
      if (!selected) line(detail, listTitle(), theme.textStrong);
      button(label("[Tab] Ver ações", "[Tab] Show actions"), toActions);
      button(label("[u] Atualizar", "[u] Refresh"), reload);
      if (info) line(detail, info);
      else if (listError) line(detail, label("Abra o diagnóstico do host em Ações.", "Open the host check under Actions."), theme.warn);
      else if (!selected && !querying) line(detail, wsl ? label("Em Ações, instale Debian ou importe uma distro.", "Install Debian or import a distro under Actions.") :
        label("Em Ações, obtenha uma ISO e crie uma VM.", "Fetch an ISO and create a VM under Actions."), theme.textDim);
    }
  }

  async function select(name: string) {
    selected = name;
    const version = ++detailVersion;
    info = name ? label("… Consultando estado", "… Reading status") : "";
    paint();
    if (!name) return;
    try {
      const result = await run(provider, [group, "status"], [name]);
      if (version === detailVersion) info = (result.code ? "! " : "") + resultText(provider, result);
    } catch (err) {
      if (version === detailVersion) info = "! " + failure(err);
    }
    if (version === detailVersion && mode === "instances") paint();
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

  /** O diagnóstico não bloqueia a lista quando falta o KVM ou o WSL está desabilitado. */
  async function checkHost() {
    const version = ++hostVersion;
    try {
      const result = await run(provider, ["doctor"]);
      if (version !== hostVersion) return;
      const data = result.data as { ready?: boolean; kvm?: boolean; reboot?: boolean } | null;
      hostNotice = data?.reboot ? label("! Reinicie o Windows", "! Restart Windows") :
        data?.kvm === false ? label("! Verifique as permissões de /dev/kvm", "! Check /dev/kvm permissions") :
        data?.ready === false ? label("! Abra o diagnóstico WSL", "! Open the WSL host check") : "";
    } catch (err) {
      if (version !== hostVersion) return;
      hostNotice = "! " + failure(err);
    }
    if (mode === "instances") paint();
  }
  function reload() {
    toList();
    void checkHost();
  }
  function toList() {
    mode = "instances";
    actionIndex = 0;
    void refresh();
  }
  function toActions() {
    if (querying || pending) return;
    mode = "actions";
    actionIndex = 0;
    paint();
  }
  function begin() {
    if (pending || mode !== "actions") return;
    action = actions()[actionIndex]!;
    values = [];
    if (action.readOnly) { void perform(); return; }
    mode = action.fields?.length ? "field" : "plan";
    paint();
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
      status.content = label("! Preencha o campo para continuar.", "! Enter a value to continue.");
      return;
    }
    values.push(value);
    mode = values.length < (action?.fields?.length ?? 0) ? "field" : "plan";
    paint();
  }
  function cancel() {
    if (mode === "filter") { toList(); return; }
    mode = "actions";
    paint();
    status.content = label("○ Ação cancelada", "○ Action cancelled");
  }

  async function perform() {
    if (!action || pending) return;
    const request = virtualRequest(action, values);
    const interactive = !!action.interactive;
    const { renderer } = ctx;
    pending = true;
    since = Date.now();
    paint();
    try {
      if (interactive) await renderer.suspend();
      try {
        const result = await run(provider, request.path, request.args, request.options, { interactive });
        failed = !!result.code;
        output = resultText(provider, result);
      } finally {
        if (interactive && !renderer.isDestroyed) await renderer.resume();
      }
    } catch (err) {
      failed = true;
      output = failure(err);
    } finally {
      pending = false;
      mode = "result";
      actionIndex = 0;
      paint();
      if (live) {
        if (action.path[0] === "init") void checkHost();
        await refresh();
      }
    }
  }

  return {
    id: provider,
    get title() { return listTitle(); },
    get description() { return wsl ? label("Instâncias do host Windows", "Instances on the Windows host") : label("VMs, discos e ISOs", "VMs, disks and ISOs"); },
    get keys() {
      const open = (action: string) => ({ key: "Enter", action, press: "return" });
      const cancelKey = { key: "Esc", action: label("Cancelar", "Cancel"), press: "escape" };
      if (pending) return [];
      if (mode === "field" || mode === "filter") return [open(label("Continuar", "Continue")), cancelKey];
      if (mode === "plan") return [{ key: label("s", "y"), action: label("Confirmar", "Confirm"), press: label("s", "y") }, cancelKey];
      if (mode === "result") return [open(label("Instâncias", "Instances")), { key: "PgUp/Dn", action: label("Rolar", "Scroll") }];
      return [
      { key: "Tab", action: label("Painel", "Panel"), press: "tab" },
      { key: "Enter", action: label("Abrir", "Open"), press: "return" },
      { key: "u", action: tr("key.refresh"), press: "u" },
      { key: "/", action: label("Filtro", "Filter"), press: "/" },
      { key: "↑↓", action: label("Selecionar", "Select") },
      { key: "PgUp/Dn", action: label("Rolar detalhes", "Scroll details") },
    ]; },
    mount(context) {
      ctx = context;
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0, paddingTop: 1 });
      status = new TextRenderable(renderer, { height: 1, fg: theme.textStrong, wrapMode: "none", flexShrink: 0 });
      root.add(status);
      const body = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, minHeight: 0, gap: 1 });
      const options = { borderStyle: "rounded" as const, border: true, borderColor: theme.border, titleColor: theme.accent,
        paddingX: 1, backgroundColor: theme.surface, scrollX: false, scrollY: true, minHeight: 0 };
      list = new ScrollBoxRenderable(renderer, { ...options, width: "36%", minWidth: 28, flexShrink: 0 });
      detail = new ScrollBoxRenderable(renderer, { ...options, flexGrow: 1, minWidth: 0 });
      body.add(list);
      body.add(detail);
      root.add(body);
      return root;
    },
    onEnter() {
      live = true;
      if (pending || mode === "result") paint();
      else reload();
      timer = setInterval(progress, 1000);
      timer.unref?.();
    },
    onLeave() {
      live = false;
      editor?.blur();
      if (timer) clearInterval(timer);
      ++listVersion;
      ++detailVersion;
      ++hostVersion;
    },
    onKey(key) {
      const enter = key === "return" || key === "enter";
      if (mode === "field" || mode === "filter") {
        if (key === "escape") cancel();
        else if (enter) submit();
        return true;
      }
      if (pending) return !["?", "q", "escape", "backspace", "L", "T", "E"].includes(key) && !/^[1-9]$/.test(key);
      if (key === "pageup" || key === "pagedown") {
        detail.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3));
        return true;
      }
      if (mode === "plan") {
        if (key === label("s", "y")) void perform();
        else if (["escape", "backspace", "n"].includes(key)) cancel();
        else return !["?", "q", "L", "T", "E"].includes(key) && !/^[1-9]$/.test(key);
        return true;
      }
      if (mode === "result") {
        if (enter || key === "u" || key === "escape") { toList(); return true; }
        return false;
      }
      if (key === "tab" || (enter && mode === "instances")) {
        if (mode === "actions") toList(); else toActions();
      } else if (enter && mode === "actions") begin();
      else if (key === "escape" && mode === "actions") toList();
      else if (key === "u") reload();
      else if (key === "/" && !querying) { mode = "filter"; paint(); }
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
