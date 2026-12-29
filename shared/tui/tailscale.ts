/**
 * Tailscale module of the TUI (task 18, spec 0049).
 *
 * Six views switched by Tab in the editions with the service (Remote,
 * Server, Linux and Omarchy): This machine, Services, Funnel, Settings,
 * Machines and Diagnosis. The other editions keep This machine, Machines
 * and Diagnosis, which only read. A tab strip names the views (the active
 * one between brackets) and a summary strip carries the state, the
 * published services, the addresses open to the internet and the Funnel.
 *
 * - This machine: the machine (state, names, IPs, tailnet, MagicDNS,
 *   version, key expiry, exit node, tags, routes, capabilities), Serve and
 *   Funnel, health and the network check, the machines of the tailnet and
 *   the details of the selected one. `l` pairs with the QR in the terminal,
 *   `c` connects, `d` disconnects and `o` signs out.
 * - Services: the services published by Serve and the details of the
 *   selected one; `a` opens the publish form, `x` stops publishing.
 * - Funnel: whether the tailnet allows it and the HTTPS addresses; `f`
 *   opens or closes the selected address to the internet.
 * - Settings: the node settings of `tailscale set`; space toggles, `e`
 *   edits a text setting.
 * - Machines: the machines of the tailnet with details. Diagnosis: health
 *   and the network check (`n`).
 * - Credential and Network (spec 0117): the one credential of the tailnet
 *   and its machines through the API, in tailscale-network.ts; `e` on This
 *   machine enters with the credential.
 *
 * Every write is the registered command in a subprocess: the first press
 * reads the plan of `--dry-run` and asks to confirm (naming the effect of
 * Funnel and of a disconnect), the same key runs it, any other key cancels.
 * `tailscaleTuiDeps` is replaced in tests: the command never runs there.
 */
import { BoxRenderable, ScrollBoxRenderable, StyledText, TextRenderable, bg, bold, fg, t, type CliRenderer } from "@opentui/core";
import { selfArgv } from "../commands/auto.ts";
import { loginWithQr } from "../commands/remote-tailscale.ts";
import { EDITION_CAPABILITIES } from "../core/app/edition.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { Screen, ScreenContext } from "../core/tui/screen.ts";
import { managedRead, readPrefs, type FunnelListener, type NodeSettings, type ServeEntry } from "../tailscale/manage.ts";
import { panelStatus, type PanelStatus } from "../tailscale/panel.ts";
import { collect, daysUntil, formatBytes, runNetcheck, since, type NetcheckResult, type TailscalePeer, type TailscaleSnapshot } from "../tailscale/status.ts";
import { formDialog } from "./form-dialog.ts";
import { tr, type TextKey, tailscaleState } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit } from "./model.ts";
import { createTailscaleNetworkPart } from "./tailscale-network.ts";

/** Runs the CLI of this edition in a subprocess: exit code and stdout. */
async function runCli(args: string[]): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

type Managed = Awaited<ReturnType<typeof managedRead>>;
type Prefs = Awaited<ReturnType<typeof readPrefs>>;

/** Replaceable parts, for tests: the CLI and the reads of Serve, Funnel, the settings and the Panel. */
export const tailscaleTuiDeps = {
  run: runCli,
  managed: (): Promise<Managed> => managedRead(),
  prefs: (): Promise<Prefs> => readPrefs(),
  panel: (): Promise<PanelStatus> => panelStatus(),
};

/** A text line in the theme text color (plain parts of styled text take it too). */
function line(renderer: CliRenderer, theme: Theme, wrap = false, height?: number): TextRenderable {
  return new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: wrap ? "word" : "none", flexShrink: 0, ...(height ? { height } : {}) });
}

function scroll(renderer: CliRenderer, theme: Theme): ScrollBoxRenderable {
  return new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
}

/** Connection of a peer: direct address, relay or offline. */
export function connection(p: TailscalePeer): "direct" | "relay" | "idle" | "offline" {
  if (!p.online) return "offline";
  if (p.curAddr) return "direct";
  return p.active ? "relay" : "idle";
}

/** Short summary for the Home card: state, machine, online peers. */
export function tailscaleSummary(s: TailscaleSnapshot): { state: string; ok: boolean; online: number; total: number } {
  return { state: s.installed ? tailscaleState(s.state) : "", ok: s.state === "Running", online: s.peers.filter((p) => p.online).length, total: s.peers.length };
}

type ViewId = "self" | "services" | "funnel" | "panel" | "settings" | "machines" | "diagnosis" | "credential" | "network";
// Spec 0054: the Panel view publishes the SetupVibe by the name of this machine in the tailnet.
// Spec 0117: Credential and Network come last, so the keys and the order of the seven views do not change.
const MANAGER_VIEWS: ViewId[] = ["self", "services", "funnel", "panel", "settings", "machines", "diagnosis", "credential", "network"];
const READ_VIEWS: ViewId[] = ["self", "machines", "diagnosis"];

/** Whether this edition manages Tailscale (the four editions with the service). */
const manager = () => EDITION_CAPABILITIES[manifest.edition as keyof typeof EDITION_CAPABILITIES]?.includes("tailscale-serve") ?? false;

type SettingKey = keyof NodeSettings;
const SETTINGS: Array<{ key: SettingKey; option: string; text?: boolean; sensitive?: (v: unknown) => boolean }> = [
  { key: "acceptRoutes", option: "--accept-routes" },
  { key: "acceptDns", option: "--accept-dns" },
  { key: "advertiseExitNode", option: "--advertise-exit-node", sensitive: (v) => v === true },
  { key: "exitNode", option: "--exit-node", text: true, sensitive: (v) => Boolean(v) && v !== "off" },
  { key: "exitNodeAllowLan", option: "--exit-node-allow-lan" },
  { key: "ssh", option: "--ssh", sensitive: (v) => v === false },
  { key: "shieldsUp", option: "--shields-up", sensitive: (v) => v === true },
  { key: "hostname", option: "--hostname", text: true },
  { key: "advertiseRoutes", option: "--advertise-routes", text: true },
  { key: "autoUpdate", option: "--auto-update" },
];

interface Action {
  key: string;
  args: string[];
  confirm: string[];
  done: TextKey;
  warning?: string;
  phase: "planning" | "confirm" | "running" | "done" | "failed" | "cancelled";
  plan: string[];
  message: string;
}

/** Plan lines of a dry-run envelope: each step and the command line it runs. */
function planLines(out: string): string[] {
  try {
    const envelope = JSON.parse(out) as { data?: { steps?: Array<{ description?: string; id?: string; commands?: string[] }> } };
    return (envelope.data?.steps ?? []).flatMap((s) => [`• ${s.description ?? s.id ?? "step"}`, ...(s.commands ?? []).map((c) => `  $ ${c}`)]);
  } catch {
    return [];
  }
}

/** Message of a failed envelope. */
function failure(code: number, out: string): string {
  if (code === 13) return tr("ts.act.sudo");
  try {
    const message = (JSON.parse(out) as { error?: { message?: string } }).error?.message;
    return tr("ts.act.failed", { code, message: message ?? "" });
  } catch {
    return tr("ts.act.failed", { code, message: "" });
  }
}

export const tailscaleScreen: Screen = (() => {
  let snapshot: TailscaleSnapshot | undefined;
  let managed: Managed | undefined;
  let prefs: Prefs | undefined;
  let prefsError = "";
  let panelState: PanelStatus | undefined;
  let netcheck: NetcheckResult | undefined;
  let checking = false;
  let loading = false;
  let visible = false;
  let statusRequest = 0;
  let view = 0;
  const rows: Record<ViewId, number> = { self: 0, services: 0, funnel: 0, panel: 0, settings: 0, machines: 0, diagnosis: 0, credential: 0, network: 0 };
  let action: Action | undefined;
  let form: { close(): void } | undefined;
  let pairing = false;
  let context: ScreenContext | undefined;
  let login = () => {};
  let refresh = () => {};
  let load = () => {};

  const views = () => (manager() ? MANAGER_VIEWS : READ_VIEWS);
  const current = (): ViewId => views()[view % views().length]!;
  const canLogin = () => manager() && Boolean(snapshot?.installed) && ["NeedsLogin", "Stopped"].includes(snapshot?.state ?? "");
  const running = () => snapshot?.state === "Running";
  const net = createTailscaleNetworkPart({
    context: () => (context ? { renderer: context.renderer, theme: context.theme } : undefined),
    refresh: () => {
      if (visible) refresh();
    },
    refreshKeys: () => context?.refreshKeys?.(),
    canEnroll: () => manager() && Boolean(snapshot?.installed),
  });
  const netView = (v: ViewId): v is "credential" | "network" => v === "credential" || v === "network";

  /** First press: the plan of --dry-run; the same key again runs; another key cancels. */
  const ask = (key: string, args: string[], confirm: string[], done: TextKey, warning?: string) => {
    if (action?.phase === "confirm" && action.key === key) return execute();
    if (action && (action.phase === "planning" || action.phase === "running")) return;
    const next: Action = { key, args, confirm, done, ...(warning ? { warning } : {}), phase: "planning", plan: [], message: "" };
    action = next;
    refresh();
    context?.refreshKeys?.();
    void tailscaleTuiDeps.run([...args, "--dry-run", "--json"]).then(({ code, out }) => {
      if (action !== next) return;
      if (code !== 0) {
        next.phase = "failed";
        next.message = failure(code, out);
      } else {
        next.plan = planLines(out);
        next.phase = "confirm";
      }
      if (visible) refresh();
      context?.refreshKeys?.();
    });
  };

  const execute = () => {
    const next = action;
    if (!next) return;
    next.phase = "running";
    refresh();
    void tailscaleTuiDeps.run([...next.args, ...next.confirm, "--json"]).then(({ code, out }) => {
      if (action !== next) return;
      if (code !== 0) {
        next.phase = "failed";
        next.message = failure(code, out);
      } else {
        let detail = "";
        try {
          const data = (JSON.parse(out) as { data?: { url?: string; effect?: string } }).data;
          detail = data?.url ?? data?.effect ?? "";
        } catch {
          /* The result line keeps the word only. */
        }
        next.phase = "done";
        next.message = `${tr(next.done)}${detail ? `  ${detail}` : ""}`;
      }
      context?.refreshKeys?.();
      load();
    });
  };

  const cancel = () => {
    if (!action) return;
    if (action.phase === "confirm") {
      action.phase = "cancelled";
      action.message = tr("ts.act.cancelled");
    } else if (action.phase !== "planning" && action.phase !== "running") action = undefined;
  };

  /** The selected setting changed by space (on/off) or by the edit form (text). */
  const changeSetting = (key: SettingKey, value: string | boolean, press: string) => {
    const spec = SETTINGS.find((s) => s.key === key)!;
    const shown = typeof value === "boolean" ? (value ? "on" : "off") : value || "off";
    ask(press, ["tailscale", "set", spec.option, shown], spec.sensitive?.(value) ? ["--confirm-sensitive"] : [], "ts.done.set", spec.sensitive?.(value) ? tr("ts.act.sensitive") : undefined);
  };

  const publishForm = (renderer: CliRenderer, theme: Theme) => {
    if (form) return;
    form = formDialog(renderer, theme, {
      title: tr("ts.form.title"),
      keys: tr("ts.form.keys"),
      fields: [
        { id: "port", label: tr("ts.form.port"), help: tr("ts.form.portHelp"), maxLength: 5 },
        { id: "path", label: tr("ts.form.path"), help: tr("ts.form.pathHelp") },
        { id: "protocol", label: tr("ts.form.protocol"), kind: "choice", values: ["https", "http", "tcp"] },
        { id: "listen", label: tr("ts.form.listen"), help: tr("ts.form.listenHelp"), maxLength: 5 },
      ],
    }, (v) => {
      const port = Number(v.port);
      if (!/^\d{1,5}$/.test(v.port!) || port < 1 || port > 65535) return tr("ts.form.invalidPort");
      if (v.listen && (!/^\d{1,5}$/.test(v.listen) || Number(v.listen) > 65535 || Number(v.listen) < 1)) return tr("ts.form.invalidPort");
      if (v.protocol === "tcp" && !v.listen) return tr("ts.form.tcpListen");
      form = undefined;
      const args = ["tailscale", "serve", "add", "--port", String(port),
        ...(v.protocol !== "tcp" && v.path ? ["--path", v.path] : []),
        ...(v.protocol === "http" ? ["--http"] : v.protocol === "tcp" ? ["--tcp"] : []),
        ...(v.listen ? ["--listen", v.listen] : [])];
      queueMicrotask(() => ask("a", args, [], "ts.done.publish"));
      return undefined;
    }, () => {
      form = undefined;
      refresh();
    });
  };

  const editForm = (renderer: CliRenderer, theme: Theme, key: SettingKey) => {
    if (form || !prefs) return;
    const value = prefs.settings[key];
    form = formDialog(renderer, theme, {
      title: tr("ts.form.edit", { name: tr(`ts.set.${key}` as TextKey) }),
      keys: tr("ts.form.editKeys"),
      fields: [{ id: "value", label: tr("ts.form.value"), help: tr(`ts.help.${key}` as TextKey), value: Array.isArray(value) ? value.join(",") : String(value ?? ""), maxLength: 200 }],
    }, (v) => {
      form = undefined;
      queueMicrotask(() => changeSetting(key, v.value ?? "", "e"));
      return undefined;
    }, () => {
      form = undefined;
      refresh();
    });
  };

  return {
    id: "tailscale",
    get title() {
      return "Tailscale";
    },
    description: "This machine, services, Funnel, node settings, the tailnet, the network check, the credential and the machines of the tailnet",
    get keys() {
      const v = current();
      const tabKey = views().length > 1 ? [{ key: "Tab", action: tr("ts.key.view"), press: "tab" }] : [];
      const list = { key: "j/k", action: tr("key.item"), press: "j" };
      const refreshKey = { key: "u", action: tr("key.refresh"), press: "u" };
      if (netView(v)) return [...tabKey, ...net.keys(v)];
      if (v === "self" && net.active()) return net.keys("self").length ? [...tabKey, ...net.keys("self")] : [...tabKey, refreshKey];
      if (v === "self") {
        return [
          ...tabKey, list,
          { key: "n", action: "netcheck", press: "n" },
          ...(canLogin() ? [{ key: "l", action: "Login QR", press: "l" }] : []),
          ...(manager() && snapshot?.installed && snapshot.state === "Stopped" ? [{ key: "c", action: tr("ts.key.connect"), press: "c" }] : []),
          ...(manager() && running() ? [{ key: "d", action: tr("ts.key.disconnect"), press: "d" }] : []),
          ...(manager() && snapshot?.installed && ["Running", "Stopped"].includes(snapshot.state) ? [{ key: "o", action: tr("ts.key.logout"), press: "o" }] : []),
          ...net.keys("self"),
          refreshKey,
        ];
      }
      if (v === "services") return [...tabKey, list, { key: "a", action: tr("ts.key.publish"), press: "a" }, { key: "x", action: tr("ts.key.remove"), press: "x" }, refreshKey];
      if (v === "funnel") return [...tabKey, list, { key: "f", action: tr("ts.key.funnel"), press: "f" }, refreshKey];
      if (v === "panel") return [...tabKey, { key: "space", action: tr("ts.key.toggle"), press: "space" }, refreshKey];
      if (v === "settings") return [...tabKey, list, { key: "space", action: tr("ts.key.toggle"), press: "space" }, { key: "e", action: tr("ts.key.edit"), press: "e" }, refreshKey];
      if (v === "diagnosis") return [...tabKey, { key: "n", action: "netcheck", press: "n" }, refreshKey];
      return [...tabKey, list, refreshKey];
    },
    mount: (ctx) => {
      // A new TUI starts at This machine, with no action pending.
      context = ctx;
      view = 0;
      action = undefined;
      net.reset();
      for (const id of Object.keys(rows) as ViewId[]) rows[id] = 0;
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const strip = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, height: 2 });
      const tabs = line(renderer, theme, false, 1);
      const summary = line(renderer, theme, false, 1);
      strip.add(tabs);
      strip.add(summary);
      const body = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, minHeight: 0 });
      root.add(strip);
      root.add(body);

      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);
      const accent = fg(theme.accent);
      const k = (key: TextKey, width = 13) => dim(fit(tr(key), width));
      const yes = (b: boolean) => (b ? fg(theme.ok)(tr("ts.yes")) : dim(tr("ts.no")));
      const connColor = (c: string) => (c === "direct" ? theme.ok : c === "relay" ? theme.warn : theme.textDim);
      const connText = (p: TailscalePeer) => {
        const c = connection(p);
        return c === "relay" ? `${tr("ts.relay")} ${p.relay}` : tr(`ts.${c}` as TextKey);
      };
      const text = (parent: BoxRenderable | ScrollBoxRenderable, content: StyledText | string, wrap = true) => {
        const l = line(renderer, theme, wrap);
        l.content = content;
        parent.add(l);
        return l;
      };

      /** The action panel: plan (warn), progress (accent), result (ok or error). */
      const actionPanel = (parent: BoxRenderable, grow = 2) => {
        const a = action!;
        const color = a.phase === "confirm" || a.phase === "planning" ? theme.warn : a.phase === "running" ? theme.accent : a.phase === "done" ? theme.ok : a.phase === "failed" ? theme.error : theme.border;
        const box = panel(renderer, theme, { title: `${icon("plan")}  ${tr("ts.act.plan")}`, flexGrow: grow, flexBasis: 0, active: true });
        box.borderColor = color;
        const area = scroll(renderer, theme);
        box.add(area);
        if (a.warning) text(area, t`${fg(theme.warn)("!")} ${fg(theme.warn)(a.warning)}`);
        if (a.phase === "planning") text(area, t`${dim("… " + tr("ts.act.planning"))}`);
        for (const l of a.plan) text(area, l.startsWith("  $") ? t`${accent(l)}` : l);
        if (a.phase === "confirm") text(area, t`\n${fg(theme.warn)("→")} ${strong(tr("ts.act.confirm", { key: a.key === "space" ? "space" : a.key }))}`);
        if (a.phase === "running") text(area, t`\n${accent("… " + tr("ts.act.running"))}`);
        if (a.phase === "done") text(area, t`\n${fg(theme.ok)("✓")} ${strong(a.message)}`);
        if (a.phase === "failed") text(area, t`\n${fg(theme.error)("✗")} ${fg(theme.error)(a.message)}`);
        if (a.phase === "cancelled") text(area, t`\n${dim("○ " + a.message)}`);
        parent.add(box);
      };

      const selfView = () => {
        const s = snapshot!;
        // Spec 0117: the plan of the entry with the credential takes the whole view, so the two ways and the warning fit.
        if (!action && net.active()) {
          const whole = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, minHeight: 0 });
          net.paintPhase(whole);
          body.add(whole);
          return;
        }
        const height = renderer.height;
        const top = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: Math.max(8, Math.min(15, height - 18)), flexShrink: 0 });
        const selfPanel = panel(renderer, theme, { title: `${icon("machine")}  ${tr("ts.self")}`, flexGrow: 3, flexBasis: 0, active: !action });
        const selfArea = scroll(renderer, theme);
        selfPanel.add(selfArea);
        top.add(selfPanel);
        const runningNow = s.state === "Running";
        const me = s.self;
        if (!runningNow) {
          text(selfArea, t`${k("ts.state")}${fg(theme.warn)(`● ${tailscaleState(s.state)}`)}\n\n${dim(tr("ts.startHint"))}\n${accent(s.authUrl ?? "sudo tailscale up")}`, true);
        } else {
          const expiry = daysUntil(me?.keyExpiry);
          text(selfArea, t`${k("ts.state")}${fg(theme.ok)(`● ${tailscaleState(s.state)}`)}
${k("ts.name")}${strong(me?.name ?? "-")}  ${dim(me?.dnsName ?? "")}
${k("ts.ips")}${strong((me?.ips ?? []).join("  ") || "-")}
${k("ts.tailnet")}${strong(s.tailnet?.name ?? "-")}${s.tailnet ? dim(`  MagicDNS ${s.tailnet.magicDNSEnabled ? "on" : "off"} · ${s.tailnet.magicDNSSuffix}`) : ""}
${k("ts.version")}${strong(s.version || "-")}  ${dim(me?.os ?? "")}
${k("ts.keyExpiry")}${expiry === undefined ? dim("-") : fg(expiry < 14 ? theme.warn : theme.text)(`${(me?.keyExpiry ?? "").slice(0, 10)} (${expiry} ${tr("ts.days")})`)}
${k("ts.exitNode")}${s.exitNodeInUse ? accent(s.exitNodeInUse) : dim(tr("ts.none"))}  ${dim(tr("ts.offers"))} ${yes(Boolean(me?.exitNodeOption))}
${k("ts.tags")}${me?.tags.length ? strong(me.tags.join(", ")) : dim("-")}
${k("ts.routes")}${strong(String(me?.routes.length ?? 0))}  ${dim(tr("ts.certs"))} ${strong(String(me?.certDomains.length ?? 0))}
${k("ts.caps")}${dim((me?.capabilities ?? []).join(", ") || "-")}`, false);
        }
        if (action) actionPanel(top);
        else {
          const sidePanel = panel(renderer, theme, { title: `${icon("services")}  ${tr("ts.services")}`, flexGrow: 2, flexBasis: 0 });
          const side = scroll(renderer, theme);
          sidePanel.add(side);
          sideContent(side, s);
          top.add(sidePanel);
        }
        body.add(top);
        peersRow(s, 6);
      };

      /** Serve and Funnel, health and the network check (This machine and Diagnosis). */
      const sideContent = (side: ScrollBoxRenderable, s: TailscaleSnapshot, serve = true) => {
        if (serve) {
          text(side, t`${strong(tr("ts.serve"))} ${dim(`(${s.serve.length})`)}`, false);
          if (!s.serve.length) text(side, t`  ${dim(tr("ts.none"))}`);
          for (const entry of s.serve) {
            const [from, to] = entry.split(" → ");
            text(side, t`  ${accent("•")} ${from ?? entry}`);
            if (to) text(side, t`    ${dim(`→ ${to}`)}`);
          }
          text(side, "", false);
        }
        text(side, t`${strong(tr("ts.health"))} ${dim(`(${s.health.length})`)}`, false);
        if (!s.health.length) text(side, t`  ${fg(theme.ok)("✓")} ${dim(tr("ts.healthy"))}`);
        for (const h of s.health) text(side, t`  ${fg(theme.warn)("!")} ${h}`);
        text(side, "", false);
        text(side, t`${strong("netcheck")} ${dim(checking ? tr("ts.checking") : netcheck ? "" : tr("ts.netcheckHint"))}`, false);
        if (netcheck) {
          const n = netcheck;
          text(side, t`  UDP ${yes(n.udp)}   IPv4 ${yes(n.ipv4)}   IPv6 ${yes(n.ipv6)}`);
          text(side, t`  UPnP ${yes(n.upnp)}   NAT-PMP ${yes(n.pmp)}   PCP ${yes(n.pcp)}`);
          text(side, t`  ${dim(tr("ts.hardNat"))} ${n.hardNat ? fg(theme.warn)(tr("ts.yes")) : dim(tr("ts.no"))}   ${dim(tr("ts.captive"))} ${n.captivePortal ? fg(theme.warn)(tr("ts.yes")) : dim(tr("ts.no"))}`);
          text(side, t`  ${dim(tr("ts.nearest"))} ${strong(n.preferred ?? "-")}`);
          for (const l of n.latencies.slice(0, 5)) text(side, t`    ${accent(String(l.ms).padStart(4))} ms  ${l.region}`);
        }
      };

      /** The machines of the tailnet and the details of the selected one. */
      const peersRow = (s: TailscaleSnapshot, minHeight: number) => {
        const bottom = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight });
        const online = s.peers.filter((p) => p.online).length;
        const peersPanel = panel(renderer, theme, { title: `${icon("peers")}  ${tr("ts.peers")} · ${online}/${s.peers.length} online`, flexGrow: 3, flexBasis: 0, active: current() === "machines" });
        const header = line(renderer, theme, false, 1);
        const peerList = scroll(renderer, theme);
        peersPanel.add(header);
        peersPanel.add(peerList);
        const detailPanel = panel(renderer, theme, { title: `${icon("details")}  ${tr("inv.details")}`, flexGrow: 2, flexBasis: 0 });
        const detailArea = scroll(renderer, theme);
        const detailText = line(renderer, theme, true);
        detailArea.add(detailText);
        detailPanel.add(detailArea);
        bottom.add(peersPanel);
        bottom.add(detailPanel);
        body.add(bottom);
        header.content = t`${dim(`    ${fit(tr("ts.col.name").toLocaleUpperCase(), 20)}${fit(tr("ts.col.os").toLocaleUpperCase(), 9)}${fit("IP", 16)}${fit(tr("ts.col.conn").toLocaleUpperCase(), 12)}${tr("ts.col.seen").toLocaleUpperCase()}`)}`;
        const key: ViewId = current() === "machines" ? "machines" : "self";
        rows[key] = Math.min(rows[key], Math.max(0, s.peers.length - 1));
        const lines: TextRenderable[] = [];
        s.peers.forEach((p, i) => {
          const l = line(renderer, theme, false, 1);
          const active = i === rows[key];
          const c = connection(p);
          const seen = p.online ? (p.lastSeen ? since(p.lastSeen) : tr("ts.now")) : since(p.lastSeen) || "-";
          l.content = t`${accent(active ? "▶" : " ")} ${fg(p.online ? theme.ok : theme.textDim)(p.online ? "●" : "○")} ${fg(active ? theme.textStrong : theme.text)(fit(p.name, 20))}${dim(fit(p.os, 9))}${dim(fit(p.ips[0] ?? "", 16))}${fg(connColor(c))(fit(connText(p), 12))}${dim(seen)}${p.exitNode ? accent("  exit") : ""}`;
          l.bg = active ? theme.surfaceHigh : theme.surface;
          l.onMouseDown = () => {
            rows[key] = i;
            refresh();
          };
          peerList.add(l);
          lines.push(l);
        });
        if (lines[rows[key]]) peerList.scrollChildIntoView(lines[rows[key]]!);
        const p = s.peers[rows[key]];
        if (!p) {
          detailText.content = t`${dim(tr("ts.noPeers"))}`;
          return;
        }
        const pExpiry = daysUntil(p.keyExpiry);
        detailText.content = t`${strong(p.name)}  ${dim(p.os)}
${dim(p.dnsName)}

${k("ts.ips")}${p.ips.join("\n" + " ".repeat(13))}
${k("ts.user")}${p.user ?? (p.tags.length ? p.tags.join(", ") : "-")}
${k("ts.state")}${p.online ? fg(theme.ok)("online") : dim("offline")}${p.lastSeen ? dim(`  · ${since(p.lastSeen)}`) : ""}
${k("ts.col.conn")}${fg(connColor(connection(p)))(connText(p))}${p.curAddr ? dim(`  ${p.curAddr}`) : ""}
${k("ts.traffic")}${dim("↓")} ${formatBytes(p.rxBytes)}  ${dim("↑")} ${formatBytes(p.txBytes)}
${k("ts.exitNode")}${p.exitNode ? accent(tr("ts.inUse")) : p.exitNodeOption ? tr("ts.offered") : dim(tr("ts.no"))}
${k("ts.keyExpiry")}${pExpiry === undefined ? dim("-") : `${(p.keyExpiry ?? "").slice(0, 10)} (${pExpiry} ${tr("ts.days")})`}`;
      };

      /** A list panel with the selection in three signs (marker, background and color). */
      const listPanel = (title: string, items: Array<{ main: (mark: ReturnType<typeof accent>) => StyledText }>, empty: string, row: ViewId, extra?: (box: BoxRenderable) => void) => {
        const box = panel(renderer, theme, { title, flexGrow: 3, flexBasis: 0, active: !action });
        if (extra) extra(box);
        const list = scroll(renderer, theme);
        box.add(list);
        rows[row] = Math.min(rows[row], Math.max(0, items.length - 1));
        if (!items.length) text(list, t`${dim(empty)}`);
        const nodes: TextRenderable[] = [];
        items.forEach((item, i) => {
          const l = line(renderer, theme, false, 1);
          const active = i === rows[row];
          l.content = item.main(accent(active ? "▌" : " "));
          l.bg = active ? theme.surfaceHigh : theme.surface;
          l.onMouseDown = () => {
            rows[row] = i;
            refresh();
          };
          list.add(l);
          nodes.push(l);
        });
        if (nodes[rows[row]]) list.scrollChildIntoView(nodes[rows[row]]!);
        return box;
      };

      const detailBox = (title: string, fill: (area: ScrollBoxRenderable) => void) => {
        const box = panel(renderer, theme, { title, flexGrow: 2, flexBasis: 0 });
        const area = scroll(renderer, theme);
        box.add(area);
        fill(area);
        return box;
      };

      const servicesView = () => {
        const services = managed?.services ?? [];
        const row = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
        const width = Math.max(24, Math.floor((renderer.width - 6) * 0.6) - 8);
        const pathWidth = Math.max(6, width - 34);
        row.add(listPanel(`${icon("services")}  ${tr("ts.svc.list")} · ${services.length}`, services.map((s) => ({
          main: (m) => t`${m} ${fg(s.funnel ? theme.warn : theme.ok)(s.funnel ? "●" : "○")} ${fit(s.scheme.toUpperCase(), 6)}${strong(fit(`:${s.port}`, 7))}${strong(fit(s.service ? `svc:${s.service}` : s.path || "-", pathWidth))} ${dim("→")} ${dim(fit(s.target.replace(/^(http|tcp):\/\//, ""), 16))}`,
        })), tr("ts.svc.empty"), "services"));
        if (action) actionPanel(row);
        else {
          const s: ServeEntry | undefined = services[rows.services];
          row.add(detailBox(`${icon("details")}  ${tr("inv.details")}`, (area) => {
            if (!s) {
              text(area, t`${dim(tr("ts.svc.empty"))}`);
              return;
            }
            text(area, t`${strong(s.url)}

${k("ts.svc.target", 11)}${strong(s.target)}
${k("ts.svc.protocol", 11)}${s.scheme.toUpperCase()}
${k("ts.svc.port", 11)}${String(s.port)}
${k("ts.svc.path", 11)}${s.path || "-"}${s.service ? `\n${k("ts.svc.service", 11)}${s.service}` : ""}
Funnel     ${s.funnel ? fg(theme.warn)(tr("ts.svc.public")) : dim(tr("ts.svc.private"))}

${dim(tr("ts.svc.hint"))}`);
          }));
        }
        body.add(row);
      };

      const funnelView = () => {
        const funnel = managed?.funnel;
        const listeners = funnel?.listeners ?? [];
        const row = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
        row.add(listPanel(`${icon("funnel")}  ${tr("ts.fn.list")} · ${listeners.length}`, listeners.map((l) => ({
          main: (m) => t`${m} ${fg(l.enabled ? theme.warn : theme.textDim)(l.enabled ? "●" : "○")} ${strong(fit(`:${l.port}  ${l.paths.join(" ")}`, Math.max(10, Math.floor((renderer.width - 6) * 0.6) - 30)))} ${l.enabled ? fg(theme.warn)(tr("ts.svc.public")) : dim(tr("ts.svc.private"))}`,
        })), tr("ts.fn.empty"), "funnel"));
        if (action) actionPanel(row);
        else {
          const l: FunnelListener | undefined = listeners[rows.funnel];
          row.add(detailBox(`${icon("funnel")}  Funnel`, (area) => {
            text(area, funnel?.available ? t`${fg(theme.ok)(tr("ts.fn.available"))}` : t`${fg(theme.warn)(tr("ts.fn.unavailable"))}`);
            text(area, t`${k("ts.fn.ports", 15)}${strong((funnel?.ports ?? []).join(", "))}`);
            if (l) text(area, t`\n${strong(l.url)}\n${k("ts.svc.path", 15)}${l.paths.join(", ")}`);
            text(area, t`\n${dim(tr("ts.fn.hint"))}`);
          }));
        }
        body.add(row);
      };

      /** The Panel: state, address, target, alignment and what blocks it (spec 0054). */
      const panelView = () => {
        const p = panelState;
        const row = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
        const box = panel(renderer, theme, { title: `${icon("services")}  ${tr("ts.pn.title")}`, flexGrow: 3, flexBasis: 0, active: !action });
        const area = scroll(renderer, theme);
        box.add(area);
        if (!p) text(area, t`${dim(tr("ts.loading"))}`);
        else {
          const kk = (key: TextKey) => k(key, 13);
          // The address takes a line of its own: the name in the tailnet does not fit beside a label at 80 columns.
          text(area, t`${kk("ts.pn.state")}${p.enabled ? fg(theme.ok)(`● ${tr("ts.pn.on")}`) : dim(`○ ${tr("ts.pn.off")}`)}
${dim(tr("ts.pn.address"))}
${p.url ? accent(p.url) : dim("-")}
${kk("ts.pn.target")}${strong(p.target)}
${kk("ts.pn.port")}${strong(String(p.port))}`, false);
          if (p.misaligned) text(area, t`\n${fg(theme.warn)("!")} ${fg(theme.warn)(tr("ts.pn.misaligned", { current: p.misaligned.current, wanted: p.misaligned.wanted }))}`);
          if (p.conflict) text(area, t`\n${fg(theme.warn)("!")} ${fg(theme.warn)(tr("ts.pn.conflict", { target: p.conflict.target }))}`);
          const others = p.impediments.filter((i) => i.code !== "conflict");
          if (others.length) {
            text(area, t`\n${strong(tr("ts.pn.blocked"))}`, false);
            for (const i of others) text(area, t`  ${fg(theme.warn)("!")} ${tr(`ts.pn.imp.${i.code}` as TextKey)}\n    ${dim(tr(`ts.pn.next.${i.code}` as TextKey))}`);
          }
        }
        row.add(box);
        if (action) actionPanel(row);
        else row.add(detailBox(`${icon("details")}  ${tr("ts.pn.about")}`, (a) => text(a, t`${tr("ts.pn.hint")}`)));
        body.add(row);
      };

      const settingValue = (key: SettingKey): string => {
        const v = prefs?.settings[key];
        if (typeof v === "boolean") return v ? "■ on " : "□ off";
        if (Array.isArray(v)) return v.join(",") || "-";
        return String(v || "-");
      };

      const settingsView = () => {
        const row = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
        const items = prefs ? SETTINGS.map((s) => ({ main: (m: ReturnType<typeof accent>) => t`${m} ${fit(tr(`ts.set.${s.key}` as TextKey), 30)}${prefs!.settings[s.key] === true ? fg(theme.ok)(settingValue(s.key)) : strong(settingValue(s.key))}${s.sensitive ? dim("  !") : ""}` })) : [];
        row.add(listPanel(`${icon("settings")}  ${tr("ts.set.list")}`, items, prefsError ? tr("ts.set.unavailable", { error: prefsError }) : tr("ts.loading"), "settings", (box) => {
          if (prefs?.sudoRequired) text(box, t`${fg(theme.warn)("!")} ${dim(tr("ts.set.sudo"))}`);
        }));
        if (action) actionPanel(row);
        else {
          const spec = SETTINGS[rows.settings]!;
          row.add(detailBox(`${icon("details")}  ${tr(`ts.set.${spec.key}` as TextKey)}`, (area) => {
            text(area, t`${strong(settingValue(spec.key))}\n\n${tr(`ts.help.${spec.key}` as TextKey)}\n\n${dim(tr("ts.set.hint"))}`);
            if (spec.key === "exitNode" && prefs?.exitNodes.length) text(area, t`\n${dim(prefs.exitNodes.map((e) => `${e.online ? "●" : "○"} ${e.name} ${e.ip}`).join("\n"))}`);
          }));
        }
        body.add(row);
      };

      const diagnosisView = () => {
        const s = snapshot!;
        const row = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
        row.add(detailBox(`${icon("health")}  ${tr("ts.diag.title")}`, (area) => sideContent(area, s, false)));
        body.add(row);
      };

      refresh = () => {
        for (const child of body.getChildren()) child.destroyRecursively();
        const list = views();
        const v = current();
        // Seven views since spec 0054: chip with semantic icon; shrinks gracefully on narrow terminals (spec 0071).
        const viewIcon = (id: ViewId) =>
          icon(id === "self" ? "machine" : id === "services" ? "services" : id === "funnel" ? "funnel" : id === "panel" ? "service" : id === "settings" ? "settings" : id === "machines" ? "peers" : id === "credential" ? "key" : id === "network" ? "network" : "health");
        const activeIdx = view % list.length;
        const plainWithIcons = list.map((id, i) => {
          const g = viewIcon(id);
          const text = `${g ? `${g} ` : ""}${tr(`ts.view.${id}` as TextKey)}`;
          return i === activeIdx ? `[ ${text} ]` : ` ${text} `;
        });
        const plainNoIcons = list.map((id, i) => (i === activeIdx ? `[${tr(`ts.view.${id}` as TextKey)}]` : ` ${tr(`ts.view.${id}` as TextKey)} `));
        const room = renderer.width - 4;
        const useIcons = plainWithIcons.join(" ").length <= room;
        const sep = useIcons ? " " : plainNoIcons.join("  ").length <= room ? "  " : "";
        // Spec 0117 (DEC-011): with nine views a narrow strip keeps the active one and its neighbours, with ‹ and › for the others.
        const windowed = (labels: string[]): string[] => {
          if (labels.join("").length <= room) return labels;
          let first = activeIdx;
          let last = activeIdx;
          const width = () => labels.slice(first, last + 1).join("").length + 4;
          for (let grew = true; grew; ) {
            grew = false;
            if (last + 1 < labels.length && width() + labels[last + 1]!.length <= room) (last += 1), (grew = true);
            if (first > 0 && width() + labels[first - 1]!.length <= room) (first -= 1), (grew = true);
          }
          return [...(first > 0 ? ["‹ "] : []), ...labels.slice(first, last + 1), ...(last < labels.length - 1 ? [" ›"] : [])];
        };
        const chosen = useIcons ? plainWithIcons : sep ? plainNoIcons : windowed(plainNoIcons);
        tabs.content =
          list.length > 1
            ? new StyledText(
                chosen.flatMap((label, i) => {
                  const styled = label.startsWith("[") ? bold(bg(theme.keyBackground)(fg(theme.keyText)(label))) : fg(theme.textDim)(label);
                  return i && sep ? [fg(theme.textDim)(sep), styled] : [styled];
                }) as never,
              )
            : "";
        tabs.fg = theme.textDim;
        const s = snapshot;
        if (!s || loading) {
          summary.content = "";
          text(body, t`${dim(tr("ts.loading"))}`);
          return;
        }
        if (!s.installed) {
          summary.content = "";
          text(body, t`${fg(theme.warn)(tr("ts.notInstalled"))}\n\n${accent("setupvibe install tailscale")}`);
          return;
        }
        const open = (managed?.services ?? []).filter((x) => x.funnel).length;
        const stateColor = s.state === "Running" ? theme.ok : theme.warn;
        summary.content = manager()
          ? t`${fg(stateColor)(`● ${tailscaleState(s.state)}`)}  ${dim("·")}  ${tr("ts.summary", { services: managed?.services.length ?? 0, open, funnel: tr(managed?.funnel.available ? "ts.funnelOn" : "ts.funnelOff") })}`
          : t`${fg(stateColor)(`● ${tailscaleState(s.state)}`)}`;
        if (netView(v)) net.paint(v, body);
        else if (v === "self") selfView();
        else if (v === "services") servicesView();
        else if (v === "funnel") funnelView();
        else if (v === "panel") panelView();
        else if (v === "settings") settingsView();
        else if (v === "machines") peersRow(s, 6);
        else diagnosisView();
      };

      load = () => {
        const request = ++statusRequest;
        loading = !snapshot;
        if (visible) refresh();
        // The state comes first; Serve, Funnel and the settings follow without holding it.
        void collect().then((s) => {
          if (request !== statusRequest) return;
          snapshot = s;
          loading = false;
          if (visible) {
            refresh();
            context?.refreshKeys?.();
          }
        });
        if (!manager()) return;
        void Promise.all([
          tailscaleTuiDeps.managed().catch(() => undefined),
          tailscaleTuiDeps.panel().catch(() => undefined),
          tailscaleTuiDeps.prefs().then((p) => ({ p, e: "" }), (e: unknown) => ({ p: undefined, e: e instanceof Error ? e.message : String(e) })),
        ]).then(([m, pn, pr]) => {
          if (request !== statusRequest) return;
          managed = m;
          panelState = pn;
          prefs = pr.p;
          prefsError = pr.e;
          if (visible && snapshot) refresh();
        });
      };
      login = () => {
        if (pairing) return;
        pairing = true;
        const finish = () => {
          pairing = false;
          if (!renderer.isDestroyed) load();
        };
        void (async () => {
          await renderer.suspend();
          try {
            await loginWithQr();
          } finally {
            if (!renderer.isDestroyed) await renderer.resume();
          }
        })().then(finish, finish);
      };
      return root;
    },
    onEnter: () => {
      visible = true;
      load();
    },
    onLeave: () => {
      visible = false;
      ++statusRequest;
      form?.close();
      form = undefined;
      net.reset();
      if (action?.phase !== "running" && action?.phase !== "planning") action = undefined;
    },
    onKey: (raw, ctx) => {
      if (form || net.formOpen()) return true;
      const name = raw === " " ? "space" : raw;
      const v = current();
      // Spec 0117: the Credential and Network views, and the entry of This machine, belong to tailscale-network.ts.
      if (name === "tab" && net.busy()) return true;
      if (name === "tab" && net.active()) net.reset();
      else if (name !== "tab" && (netView(v) || (v === "self" && (net.active() || (name === "e" && !(action && (action.phase === "planning" || action.phase === "running"))))))) {
        if (v === "self" && name === "e") action = undefined;
        if (net.onKey(name, v)) {
          refresh();
          ctx.refreshKeys?.();
          return true;
        }
        if (netView(v)) return false;
      }
      const busy = action && (action.phase === "planning" || action.phase === "running");
      if (action?.phase === "confirm" && name !== action.key) {
        cancel();
        refresh();
        ctx.refreshKeys?.();
        return true;
      }
      if (busy && name !== "tab") return true;
      if (name === "tab") {
        if (views().length < 2 || busy) return true;
        view = (view + 1) % views().length;
        action = undefined;
        refresh();
        ctx.refreshKeys?.();
        return true;
      }
      if (action && action.phase !== "confirm" && !["j", "k", "up", "down"].includes(name)) action = undefined;
      const s = snapshot;
      const total = (id: ViewId) => (id === "services" ? managed?.services.length ?? 0 : id === "funnel" ? managed?.funnel.listeners.length ?? 0 : id === "settings" ? SETTINGS.length : s?.peers.length ?? 0);
      const listKey: ViewId = v === "self" ? "self" : v;
      if (name === "j" || name === "down") rows[listKey] = Math.min(rows[listKey] + 1, Math.max(total(listKey) - 1, 0));
      else if (name === "k" || name === "up") rows[listKey] = Math.max(rows[listKey] - 1, 0);
      else if (name === "u") load();
      else if (name === "n" && (v === "self" || v === "diagnosis") && s?.installed && !checking) {
        checking = true;
        refresh();
        void runNetcheck().then((r) => {
          netcheck = r;
          checking = false;
          refresh();
        });
      } else if (v === "self" && name === "l" && canLogin()) login();
      else if (v === "self" && name === "c" && manager() && s?.state === "Stopped") ask("c", ["tailscale", "up"], [], "ts.done.up");
      else if (v === "self" && name === "d" && manager() && running()) ask("d", ["tailscale", "down"], ["--confirm-disconnect"], "ts.done.down", tr("ts.warn.disconnect"));
      else if (v === "self" && name === "o" && manager() && s?.installed && ["Running", "Stopped"].includes(s.state)) ask("o", ["tailscale", "logout"], ["--confirm-disconnect"], "ts.done.logout", tr("ts.warn.disconnect"));
      else if (v === "services" && name === "a") {
        if (action?.phase === "confirm" && action.key === "a") execute();
        else publishForm(ctx.renderer, ctx.theme);
      } else if (v === "services" && name === "x") {
        const e = managed?.services[rows.services];
        if (!e || e.service) return true;
        const listen = (e.scheme === "https" && e.port === 443) || (e.scheme === "http" && e.port === 80) ? [] : ["--listen", String(e.port)];
        const args = e.scheme === "tcp" ? ["tailscale", "serve", "remove", "--tcp", "--listen", String(e.port)] : ["tailscale", "serve", "remove", "--path", e.path, ...(e.scheme === "http" ? ["--http"] : []), ...listen];
        ask("x", args, [], "ts.done.remove", e.funnel ? tr("ts.fn.warnOff", { url: e.url }) : undefined);
      } else if (v === "funnel" && name === "f") {
        const l = managed?.funnel.listeners[rows.funnel];
        if (!l) return true;
        if (!l.enabled && !managed?.funnel.available) return true;
        ask("f", ["tailscale", "funnel", l.enabled ? "off" : "on", "--listen", String(l.port)], l.enabled ? [] : ["--confirm-public"], l.enabled ? "ts.done.funnelOff" : "ts.done.funnelOn", l.enabled ? tr("ts.fn.warnOff", { url: l.url }) : tr("ts.fn.warnOn", { url: l.url, port: l.port }));
      } else if (v === "panel" && name === "space" && panelState) {
        const p = panelState;
        if (action?.phase === "confirm" && action.key === "space") execute();
        else if (p.enabled && p.aligned) ask("space", ["tailscale", "panel", "off"], [], "ts.done.panelOff");
        else ask("space", ["tailscale", "panel", "on", ...(p.conflict ? ["--replace"] : [])], [], "ts.done.panelOn", p.conflict ? tr("ts.warn.panelReplace", { target: p.conflict.target }) : undefined);
      } else if (v === "settings" && name === "space" && prefs) {
        const spec = SETTINGS[rows.settings]!;
        if (action?.phase === "confirm" && action.key === "space") execute();
        else if (spec.text) editForm(ctx.renderer, ctx.theme, spec.key);
        else changeSetting(spec.key, !prefs.settings[spec.key], "space");
      } else if (v === "settings" && name === "e" && prefs) {
        const spec = SETTINGS[rows.settings]!;
        if (action?.phase === "confirm" && action.key === "e") execute();
        else if (spec.text) editForm(ctx.renderer, ctx.theme, spec.key);
      } else return false;
      refresh();
      ctx.refreshKeys?.();
      return true;
    },
  };
})();
