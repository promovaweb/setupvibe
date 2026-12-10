/**
 * Service module of the TUI (spec 0033, US-007): the web service seen from
 * the terminal, the pair of the Settings screen of the web.
 *
 *   ┌ Service ──────────────────────┐┌ Access ───────────────────┐
 *   │ state, addresses, account     ││ API, Docker, key, MCP URL │
 *   ├ Action ───────────────────────┴────────────────────────────┤
 *   │ plan → confirmation → progress → result                    │
 *
 * Everything is read and done through the registered `service` commands,
 * run as a child process of this same binary: `service status --json`,
 * `service url --json`, `service mcp-url --json` to read; `service api-key
 * create --json` (`k`), `service mcp-url --rotate --json` (`m`) and `service
 * reset-pin --pin-stdin` (`p`, the 6-digit PIN of spec 0039) to act. Every action shows its plan
 * and waits for `s`. A generated secret is shown once and leaves the screen
 * on Enter. The new PIN goes to the command by standard input, never
 * on the command line, and is never drawn.
 *
 * `setServiceRunner` replaces the command runner in tests.
 *
 * Spec 0038: the state panel also shows the restart notice of the web
 * banner when the executable on disk is newer than the running service
 * (read from `state/service-runtime.json` by `serviceRestartNotice`), with
 * the restart command; `setServiceUpdateSource` replaces it in tests.
 *
 * Spec 0043: the addresses are the ones of the live service (`service url`
 * reads service.lock); without one they come from the settings and a dim
 * line says so.
 */
import { BoxRenderable, StyledText, TextRenderable, bold, fg, t, type KeyEvent } from "@opentui/core";
import { existsSync } from "node:fs";
import { currentEditionId } from "../core/app/edition.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen } from "../core/tui/screen.ts";
import { paletteName } from "../palettes.ts";
import { serviceCommand } from "../commands/service.ts";
import { getCredential, getPermissions, hasAuthTables } from "../service/auth/store.ts";
import { PIN_PATTERN } from "../service/auth/pins.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { serviceRestartNotice, type RestartNotice } from "../service/installed.ts";
import { tr, tuiLanguage, type TextKey } from "./i18n.ts";
import { fit } from "./model.ts";
import { icon } from "./icons.ts";
import { paletteSwatch } from "./style.ts";

/** Runs `setupvibe <edition> <args>` and answers the `data` of its JSON output. */
export type ServiceRunner = (args: string[], stdin?: string) => Promise<unknown>;

/** This binary, or bun with the entry script when not compiled. */
function self(): string[] {
  const main = Bun.main;
  return main.startsWith("/$bunfs/") || /^[A-Z]:[\\/]~BUN[\\/]/.test(main) ? [process.execPath] : [process.execPath, "run", main];
}

/** Child process of this binary; the password, when there is one, goes by stdin. */
const spawnRunner: ServiceRunner = async (args, stdin) => {
  const child = Bun.spawn([...self(), currentEditionId(), ...args], {
    stdin: stdin === undefined ? "ignore" : new Blob([`${stdin}\n`]),
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  let parsed: { ok?: boolean; data?: unknown; error?: { message?: string } } | undefined;
  try {
    parsed = JSON.parse(out);
  } catch {
    parsed = undefined;
  }
  if (code !== 0 || parsed?.ok === false) throw new Error(parsed?.error?.message ?? (err.trim().split("\n").pop() || out.trim().split("\n").pop() || `exit ${code}`));
  return parsed?.data ?? {};
};

let customRunner: ServiceRunner | undefined;

/** Replaces the command runner (tests); `undefined` restores the child process. */
export function setServiceRunner(runner: ServiceRunner | undefined): void {
  customRunner = runner;
}

let customUpdateSource: (() => Promise<RestartNotice | undefined>) | undefined;

/** Replaces the source of the restart notice (tests); `undefined` restores `serviceRestartNotice`. */
export function setServiceUpdateSource(source: (() => Promise<RestartNotice | undefined>) | undefined): void {
  customUpdateSource = source;
}

/** True when `service <name>` is a registered command; a replaced runner answers for every command. */
function available(name: string): boolean {
  return customRunner !== undefined || Boolean(serviceCommand.subcommands?.some((command) => command.name === name));
}

interface StatusData {
  unit?: { installed?: boolean; active?: boolean; enabled?: boolean };
  running?: { pid: number } | boolean | null;
  address?: { host: string; port: number };
  setupRequired?: boolean;
  setupCode?: string;
  apiEnabled?: boolean;
  dockerEnabled?: boolean;
  apiKey?: { prefix?: string } | null;
}

interface UrlData {
  urls?: Array<string | { url: string; tailscale?: boolean }>;
  /** "running" for the address the live service listens on, "settings" when none runs (spec 0043). */
  addressSource?: "running" | "settings";
  /** The API screen and the OpenAPI document (spec 0050), present when there is an address. */
  api?: { page: string; document: string; urls: { page: string; document: string } };
}

interface McpUrlData {
  enabled?: boolean;
  prefix?: string | null;
}

interface Access {
  apiEnabled?: boolean;
  dockerEnabled?: boolean;
  apiKeyPrefix?: string | null;
}

/** API, Docker access and key prefix from `service.db`, for what `service status` does not report yet. */
function storedAccess(): Access {
  const path = serviceDbPath();
  if (!existsSync(path)) return {};
  try {
    const db = openServiceDb({ readonly: true, path });
    try {
      if (!hasAuthTables(db)) return {};
      return { ...getPermissions(db), apiKeyPrefix: getCredential(db, "api_key")?.prefix ?? null };
    } finally {
      db.close();
    }
  } catch {
    return {};
  }
}

type Action = "key" | "mcp" | "password";

const ACTIONS: Record<Action, { args: string[]; command: string; plan: TextKey; secret?: "key" | "url" }> = {
  key: { args: ["service", "api-key", "create", "--json"], command: "api-key", plan: "svc.plan.key", secret: "key" },
  mcp: { args: ["service", "mcp-url", "--rotate", "--json"], command: "mcp-url", plan: "svc.plan.mcp", secret: "url" },
  password: { args: ["service", "reset-pin", "--pin-stdin"], command: "reset-pin", plan: "svc.plan.pin" },
};

type Mode =
  | { kind: "view" }
  | { kind: "typing"; step: 1 | 2; error?: TextKey }
  | { kind: "plan"; action: Action }
  | { kind: "working"; action: Action }
  | { kind: "result"; action: Action; secret?: string; error?: string };

export const serviceScreen: Screen = (() => {
  let status: StatusData | undefined;
  let urls: UrlData | undefined;
  let mcp: McpUrlData | undefined;
  let access: Access = {};
  let failure: string | undefined;
  let restart: RestartNotice | undefined;
  let mode: Mode = { kind: "view" };
  let first = "";
  let second = "";
  let request = 0;
  let visible = false;
  let refresh = () => {};
  let refreshKeys: (() => void) | undefined;

  const runner = (): ServiceRunner => customRunner ?? spawnRunner;

  const setMode = (next: Mode) => {
    mode = next;
    if (next.kind !== "typing" && next.kind !== "plan") first = second = "";
    refresh();
    refreshKeys?.();
  };

  const load = () => {
    const current = ++request;
    const read = <T,>(args: string[]) => runner()(args) as Promise<T>;
    void Promise.all([read<StatusData>(["service", "status", "--json"]), read<UrlData>(["service", "url", "--json"]), available("mcp-url") ? read<McpUrlData>(["service", "mcp-url", "--json"]).catch(() => undefined) : undefined])
      .then(([s, u, m]) => {
        if (current !== request) return;
        status = s;
        urls = u;
        mcp = m;
        access = storedAccess();
        failure = undefined;
      })
      .catch((error: unknown) => {
        if (current !== request) return;
        failure = error instanceof Error ? error.message : String(error);
      })
      .finally(() => {
        if (current === request && visible) refresh();
      });
    // Spec 0038: the restart notice, apart, so a slow probe never holds the state.
    void (customUpdateSource ?? (() => serviceRestartNotice()))()
      .catch(() => undefined)
      .then((next) => {
        if (current !== request) return;
        restart = next;
        if (visible) refresh();
      });
  };

  const run = (action: Action) => {
    const password = first;
    setMode({ kind: "working", action });
    void runner()(ACTIONS[action].args, action === "password" ? password : undefined)
      .then((data) => {
        const secret = ACTIONS[action].secret;
        const value = secret && data && typeof data === "object" ? (data as Record<string, unknown>)[secret] : undefined;
        setMode({ kind: "result", action, ...(typeof value === "string" ? { secret: value } : {}) });
      })
      .catch((error: unknown) => setMode({ kind: "result", action, error: error instanceof Error ? error.message : String(error) }))
      .finally(load);
  };

  const start = (action: Action) => {
    if (!available(ACTIONS[action].command)) return setMode({ kind: "result", action, error: `${tr("svc.unavailable")}: ${manifest.bin} ${currentEditionId()} ${ACTIONS[action].args.slice(0, 3).join(" ")}` });
    setMode(action === "password" ? { kind: "typing", step: 1 } : { kind: "plan", action });
  };

  /** Enter on a password field: the rule on the first, the match on the second, then the plan. */
  const acceptPassword = () => {
    if (mode.kind !== "typing") return;
    if (mode.step === 1) {
      if (!PIN_PATTERN.test(first)) {
        first = "";
        return setMode({ kind: "typing", step: 1, error: "svc.pinRule" });
      }
      return setMode({ kind: "typing", step: 2 });
    }
    if (second !== first) {
      first = second = "";
      return setMode({ kind: "typing", step: 1, error: "svc.pinMismatch" });
    }
    setMode({ kind: "plan", action: "password" });
  };

  /** Characters of the password fields: the screen keys only carry names, so the text comes from the key event. */
  const onType = (key: KeyEvent) => {
    if (mode.kind !== "typing" || !visible) return;
    if (key.name === "return" || key.name === "enter") return acceptPassword();
    if (key.name === "escape") return setMode({ kind: "view" });
    const edit = (value: string) => {
      if (key.name === "backspace") return [...value].slice(0, -1).join("");
      const text = key.sequence ?? "";
      return !key.ctrl && !key.meta && [...text].length === 1 && text >= " " && text !== "\x7f" ? value + text : value;
    };
    if (mode.step === 1) first = edit(first);
    else second = edit(second);
    refresh();
  };

  return {
    id: "service",
    get title() {
      return tr("tab.service");
    },
    description: "State, addresses, access and secrets of the web service",
    get keys() {
      if (mode.kind === "plan") return [{ key: "s", action: tr("svc.confirm"), press: "s" }];
      if (mode.kind === "typing") return [{ key: "Enter", action: tr("svc.typing"), press: "return" }];
      if (mode.kind === "result") return [{ key: "Enter", action: tr("svc.dismiss"), press: "return" }];
      if (mode.kind === "working") return [];
      return [
        ...(available("api-key") ? [{ key: "k", action: tr("key.svcKey"), press: "k" }] : []),
        ...(available("mcp-url") ? [{ key: "m", action: tr("key.svcMcp"), press: "m" }] : []),
        { key: "p", action: tr("key.svcPin"), press: "p" },
        { key: "c", action: tr("key.svcPalette"), press: "c" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: (ctx) => {
      const { renderer, theme } = ctx;
      refreshKeys = ctx.refreshKeys;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const top = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 12, flexShrink: 0 });
      const body = (parent: BoxRenderable) => {
        const box = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0 });
        parent.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
        parent.add(box);
        return (content: Array<StyledText | string>) => {
          for (const child of box.getChildren()) box.remove(child);
          for (const c of content) box.add(new TextRenderable(renderer, { content: c, fg: theme.text, flexShrink: 0, wrapMode: "word" }));
        };
      };
      const statePanel = panel(renderer, theme, { title: `${icon("service")}  ${tr("svc.title")}`, flexGrow: 3, flexBasis: 0, active: true });
      const accessPanel = panel(renderer, theme, { title: `${icon("security")}  ${tr("svc.access")}`, flexGrow: 2, flexBasis: 0 });
      const actionPanel = panel(renderer, theme, { title: `${icon("key")}  ${tr("svc.action")}`, flexGrow: 1 });
      const stateBody = body(statePanel);
      const accessBody = body(accessPanel);
      const actionBody = body(actionPanel);
      top.add(statePanel);
      top.add(accessPanel);
      root.add(top);
      root.add(actionPanel);

      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);
      const k = (key: TextKey) => dim(fit(tr(key), 15));
      const onOff = (value: boolean | undefined) => (value === undefined ? dim("-") : value ? fg(theme.ok)(`● ${tr("svc.on")}`) : dim(`○ ${tr("svc.off")}`));
      const masked = (value: string, active: boolean) => `${"•".repeat(Math.min([...value].length, 48))}${active ? "▏" : ""}`;
      const commandLine = (action: Action) => `${manifest.bin} ${currentEditionId()} ${ACTIONS[action].args.join(" ")}`;

      const paletteLine = () => {
        const lead = t`${k("svc.palette")}`;
        const swatch = paletteSwatch(theme.palette, theme.name);
        const tail = t`  ${strong(paletteName(theme.palette, tuiLanguage()))}`;
        return new StyledText([...lead.chunks, ...swatch, ...tail.chunks]);
      };

      refresh = () => {
        if (failure && !status) {
          stateBody([t`${fg(theme.error)(`✗ ${tr("svc.failed")}`)}`, t`${dim(failure)}`]);
          accessBody([paletteLine()]);
        } else if (!status) {
          stateBody([t`${dim(tr("svc.loading"))}`]);
          accessBody([paletteLine()]);
        } else {
          const s = status;
          const up = Boolean(s.running) || Boolean(s.unit?.active);
          const installed = s.unit?.installed ?? up;
          const state = up ? fg(theme.ok)(`● ${tr("svc.running")}`) : installed ? fg(theme.warn)(`○ ${tr("svc.stopped")}`) : dim(`○ ${tr("svc.notInstalled")}`);
          const list = (urls?.urls ?? []).map((entry) => (typeof entry === "string" ? { url: entry, tailscale: false } : entry));
          stateBody([
            t`${k("svc.state")}${bold(state)}`,
            ...(restart
              ? [
                  t`${fg(theme.warn)(`↑ ${tr("upd.restart", { version: restart.version })}`)}`,
                  t`${dim(tr(restart.mode === "systemd" ? "upd.restartHint" : "upd.restartManual"))} ${fg(theme.accent)(restart.command)}`,
                ]
              : []),
            ...(installed || up ? [] : [t`${k("svc.installHint")}${fg(theme.accent)(`${manifest.bin} ${currentEditionId()} service install`)}`]),
            t`${k("svc.account")}${s.setupRequired === false ? fg(theme.ok)(`✓ ${tr("svc.accountCreated")}`) : fg(theme.warn)(`! ${tr("svc.accountMissing")}`)}${s.setupCode ? dim(`  ${tr("svc.setupCode")} `) : ""}${s.setupCode ? strong(s.setupCode) : ""}`,
            "",
            ...list.map((entry, index) => t`${index ? dim(" ".repeat(15)) : k("svc.urls")}${fg(theme.accent)(entry.url)}${entry.tailscale ? dim("  Tailscale") : ""}`),
            ...(list.length ? [] : [t`${k("svc.urls")}${dim("-")}`]),
            // Spec 0050: where to explore the API in the web and where its OpenAPI document is.
            t`${k("svc.apiPage")}${urls?.api ? fg(theme.accent)(urls.api.urls.page) : dim("-")}`,
            t`${dim(fit("OpenAPI", 15))}${urls?.api ? fg(theme.accent)(urls.api.urls.document) : dim("-")}`,
            // A running service from an older version did not record its address: restarting it shows the one in use.
            ...(urls?.addressSource === "settings" ? [t`${dim(" ".repeat(15))}${dim(tr(up ? "svc.urlsUnrecorded" : "svc.urlsSettings"))}`] : []),
          ]);
          const prefix = s.apiKey === undefined ? access.apiKeyPrefix : (s.apiKey?.prefix ?? null);
          accessBody([
            t`${dim(fit("API", 15))}${onOff(s.apiEnabled ?? access.apiEnabled)}`,
            t`${dim(fit("Docker", 15))}${onOff(s.dockerEnabled ?? access.dockerEnabled)}`,
            t`${k("svc.apiKey")}${prefix === undefined ? dim("-") : prefix ? strong(`${prefix}…`) : dim(tr("svc.none"))}`,
            t`${k("svc.mcpUrl")}${mcp === undefined ? dim("-") : mcp.enabled ? strong(`${mcp.prefix ?? ""}…`) : dim(tr("svc.none"))}`,
            paletteLine(),
          ]);
        }

        switch (mode.kind) {
          case "view":
            actionBody([t`${dim(tr("svc.hint"))}`]);
            break;
          case "typing":
            actionBody([
              ...(mode.error ? [t`${fg(theme.error)(`✗ ${tr(mode.error)}`)}`, ""] : []),
              t`${dim(fit(tr("svc.newPin"), 22))}${strong(masked(first, mode.step === 1))}`,
              t`${dim(fit(tr("svc.repeatPin"), 22))}${strong(masked(second, mode.step === 2))}`,
              "",
              t`${dim(tr("svc.pinRule"))}  ${dim(tr("svc.typing"))}`,
            ]);
            break;
          case "plan":
            actionBody([
              t`${bold(strong(tr("svc.plan")))}`,
              t`${tr(ACTIONS[mode.action].plan)}`,
              "",
              t`${dim(`${tr("svc.runs")}:`)} ${fg(theme.accent)(commandLine(mode.action))}`,
              "",
              t`${fg(theme.warn)(tr("svc.confirm"))}`,
            ]);
            break;
          case "working":
            actionBody([t`${dim(tr("svc.working"))}`, t`${dim(commandLine(mode.action))}`]);
            break;
          case "result":
            if (mode.error) actionBody([t`${fg(theme.error)(`✗ ${tr("svc.failed")}`)}`, mode.error, "", t`${dim(tr("svc.dismiss"))}`]);
            else if (mode.secret) actionBody([t`${fg(theme.ok)("✓")} ${bold(strong(mode.secret))}`, "", t`${fg(theme.warn)(tr("svc.once"))}`, t`${dim(tr("svc.dismiss"))}`]);
            else actionBody([t`${fg(theme.ok)(`✓ ${mode.action === "password" ? tr("svc.pinDone") : "ok"}`)}`, "", t`${dim(tr("svc.dismiss"))}`]);
            break;
        }
      };

      renderer.keyInput.on("keypress", onType);
      renderer.once("destroy", () => renderer.keyInput.off("keypress", onType));
      refresh();
      return root;
    },
    onEnter: () => {
      visible = true;
      load();
    },
    onLeave: () => {
      visible = false;
      ++request;
      mode = { kind: "view" };
      first = second = "";
    },
    onKey: (name, ctx) => {
      switch (mode.kind) {
        // The key event listener reads the text; here the keys only stop being global shortcuts.
        case "typing":
          return true;
        case "working":
          return true;
        case "plan":
          if (name === "s" || name === "y") run(mode.action);
          else if (name === "n" || name === "escape" || name === "backspace") setMode({ kind: "view" });
          return true;
        case "result":
          if (name === "return" || name === "enter" || name === "escape") setMode({ kind: "view" });
          return true;
        case "view":
          if (name === "k" && available("api-key")) start("key");
          else if (name === "m" && available("mcp-url")) start("mcp");
          else if (name === "p") start("password");
          else if (name === "c") ctx.openPalettePicker?.();
          else if (name === "u") load();
          else return false;
          return true;
      }
    },
  };
})();
