/**
 * Tailscale as a manager (spec 0049): Serve, Funnel, the node settings of
 * `tailscale set` and the session, for the `tailscale` commands of the four
 * editions with the service (Remote, Server, Linux and Omarchy).
 *
 * Everything goes through the local client: `serve status --json` for the
 * published services and the Funnel, `status --json` for the state, the
 * host and the Funnel capability of the tailnet, and `debug prefs` for the
 * node settings. The parsers are pure; the writes run through
 * `tailscaleDeps`, so the tests put a fake client in its place.
 *
 * Permission (DEC-007): a write first runs as the user, which works for root
 * and for the operator of tailscaled; on "access denied" it retries through
 * sudo when sudo can run without a terminal, and otherwise ends with exit 13
 * and the hint `tailscale set --operator=$USER`. Plans carry `sudoRequired`.
 *
 * Secrets (FR-008): auth keys and private keys never leave this module.
 * `redactSecrets` masks them in every message, and the settings read keeps
 * only the keys of the settings table, never `Config` or the node keys.
 */
import { spawn } from "node:child_process";
import { userInfo } from "node:os";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { ensureSudo } from "../commands/execute.ts";
import { isRoot, realRunner, type Cmd, type CmdResult } from "../exec/runner.ts";
import { activeSudoSecret } from "../exec/sudo-secret.ts";

/** Ports Funnel accepts. */
export const FUNNEL_PORTS = [443, 8443, 10000] as const;

/** Replaceable parts, for tests: the runner, the sudo check, the detached run, root and the user. */
export const tailscaleDeps = {
  exec: (cmd: Cmd): Promise<CmdResult> => realRunner({ verbose: false }).exec(cmd),
  ensureSudo: (interactive: boolean): string | undefined => ensureSudo(interactive),
  /** Starts the argv in the background, detached, so the answer arrives before the tailnet drops. */
  detach: (argv: string[]): void => {
    const secret = argv[0] === "sudo" && argv[1] === "-S" ? activeSudoSecret() : undefined;
    const child = spawn(argv[0]!, argv.slice(1), { detached: true, stdio: [secret !== undefined ? "pipe" : "ignore", "ignore", "ignore"] });
    if (secret !== undefined) child.stdin?.end(`${secret}\n`);
    child.unref();
  },
  isRoot: (): boolean => isRoot(),
  user: (): string => userInfo().username,
};

/** Masks auth keys and private keys in a text. */
export function redactSecrets(text: string): string {
  return text.replace(/tskey-[A-Za-z0-9_-]+/g, "tskey-••••").replace(/\b(privkey|nlpriv|nodekey|discokey|mkey|nlpub):[0-9A-Za-z]+/g, "$1:••••");
}

// --- Reads -----------------------------------------------------------------

type Json = Record<string, any>;

/** Runs a read of the client; undefined when the client is missing or refuses. */
async function readJson(args: string[]): Promise<Json | undefined> {
  let result: CmdResult;
  try {
    result = await tailscaleDeps.exec({ argv: ["tailscale", ...args], timeoutMs: 8000 });
  } catch {
    return undefined;
  }
  if (result.code) return undefined;
  try {
    return (JSON.parse(result.stdout) ?? {}) as Json;
  } catch {
    return undefined;
  }
}

/** Whether a client is on PATH. */
export function clientInstalled(): boolean {
  return Boolean(Bun.which("tailscale", { PATH: process.env.PATH ?? "" }));
}

/** State, host and Funnel capability read from `tailscale status --json`. */
export interface NodeState {
  state: string;
  host?: string;
  funnelAllowed: boolean;
  peers: Array<{ name: string; ip: string; id: string; online: boolean; exitNodeOption: boolean }>;
  selfName?: string;
}

/** Reads the state of this machine; a missing client answers an empty state. */
export async function nodeState(raw?: Json): Promise<NodeState> {
  const json = raw ?? (await readJson(["status", "--json"])) ?? {};
  return parseNodeState(json);
}

/** Pure part of nodeState. */
export function parseNodeState(json: Json): NodeState {
  const self = (json.Self ?? {}) as Json;
  const caps = [...(Array.isArray(self.Capabilities) ? self.Capabilities : []), ...Object.keys(self.CapMap ?? {})].map(String);
  const host = String(self.DNSName ?? "").replace(/\.$/, "");
  const peers = Object.values((json.Peer ?? {}) as Record<string, Json>).map((p) => ({
    name: String(p.HostName ?? String(p.DNSName ?? "").split(".")[0] ?? ""),
    ip: String((p.TailscaleIPs ?? [])[0] ?? ""),
    id: String(p.ID ?? ""),
    online: p.Online === true,
    exitNodeOption: p.ExitNodeOption === true,
  }));
  return {
    state: String(json.BackendState ?? ""),
    ...(host ? { host } : {}),
    funnelAllowed: caps.some((c) => c === "funnel" || c === "https://tailscale.com/cap/funnel"),
    peers,
    ...(self.HostName ? { selfName: String(self.HostName) } : {}),
  };
}

/** One service published by Serve. */
export interface ServeEntry {
  host: string;
  port: number;
  scheme: "https" | "http" | "tcp";
  path: string;
  target: string;
  funnel: boolean;
  url: string;
  /** Name of a Tailscale Service (`svc:<name>`), when the entry belongs to one. */
  service?: string;
}

/** The serve config of `tailscale serve status --json`. */
export interface ServeConfig {
  TCP?: Record<string, { HTTPS?: boolean; HTTP?: boolean; TCPForward?: string; TerminateTLS?: string }>;
  Web?: Record<string, { Handlers?: Record<string, { Proxy?: string; Path?: string; Text?: string }> }>;
  AllowFunnel?: Record<string, boolean>;
  Services?: Record<string, ServeConfig>;
}

/** Reads the serve config; an empty config when nothing is published. */
export async function serveConfig(): Promise<ServeConfig> {
  const json = await readJson(["serve", "status", "--json"]);
  if (!json) throw error.config("Não foi possível consultar Tailscale Serve.");
  return json as ServeConfig;
}

/** Public address of a listener: the port is left out for 443 (HTTPS) and 80 (HTTP). */
export function listenerUrl(scheme: string, host: string, port: number, path = "/"): string {
  const implicit = (scheme === "https" && port === 443) || (scheme === "http" && port === 80);
  return `${scheme}://${host}${implicit ? "" : `:${port}`}${path === "/" || path === "" ? "" : path}`;
}

/** Flattens a serve config into one entry per handler and per TCP forward. */
export function serveEntries(config: ServeConfig, fallbackHost = ""): ServeEntry[] {
  const out: ServeEntry[] = [];
  const walk = (c: ServeConfig, service?: string) => {
    const webPorts = new Set<string>();
    for (const [hostPort, web] of Object.entries(c.Web ?? {})) {
      const cut = hostPort.lastIndexOf(":");
      const host = hostPort.slice(0, cut);
      const port = Number(hostPort.slice(cut + 1));
      webPorts.add(String(port));
      const scheme = c.TCP?.[String(port)]?.HTTP ? "http" : "https";
      for (const [path, handler] of Object.entries(web.Handlers ?? {})) {
        out.push({
          host, port, scheme, path,
          target: handler.Proxy ?? handler.Path ?? handler.Text ?? "?",
          funnel: Boolean(config.AllowFunnel?.[hostPort]) && !service,
          url: listenerUrl(scheme, host, port, path),
          ...(service ? { service } : {}),
        });
      }
    }
    for (const [port, tcp] of Object.entries(c.TCP ?? {})) {
      if (!tcp.TCPForward || webPorts.has(port)) continue;
      const host = fallbackHost || Object.keys(c.Web ?? {})[0]?.split(":")[0] || "";
      out.push({ host, port: Number(port), scheme: "tcp", path: "", target: tcp.TCPForward, funnel: false, url: `tcp://${host}:${port}`, ...(service ? { service } : {}) });
    }
  };
  walk(config);
  for (const [name, service] of Object.entries(config.Services ?? {})) walk(service, name.replace(/^svc:/, ""));
  return out.sort((a, b) => (a.service ? 1 : 0) - (b.service ? 1 : 0) || a.port - b.port || a.path.localeCompare(b.path));
}

/** One HTTPS address Funnel can open. */
export interface FunnelListener {
  host: string;
  port: number;
  url: string;
  enabled: boolean;
  paths: string[];
}

/** Whether the tailnet allows Funnel and which HTTPS addresses are open. */
export function funnelInfo(config: ServeConfig, node: Pick<NodeState, "funnelAllowed">) {
  const listeners: FunnelListener[] = [];
  for (const [hostPort, web] of Object.entries(config.Web ?? {})) {
    const cut = hostPort.lastIndexOf(":");
    const port = Number(hostPort.slice(cut + 1));
    if (config.TCP?.[String(port)]?.HTTP) continue;
    const host = hostPort.slice(0, cut);
    listeners.push({ host, port, url: listenerUrl("https", host, port), enabled: Boolean(config.AllowFunnel?.[hostPort]), paths: Object.keys(web.Handlers ?? {}).sort() });
  }
  listeners.sort((a, b) => a.port - b.port);
  return { available: node.funnelAllowed, ports: [...FUNNEL_PORTS], listeners };
}

// --- Settings ----------------------------------------------------------------

/** Node settings managed by SetupVibe (DEC-004). */
export interface NodeSettings {
  acceptRoutes: boolean;
  acceptDns: boolean;
  advertiseExitNode: boolean;
  exitNode: string;
  exitNodeAllowLan: boolean;
  ssh: boolean;
  shieldsUp: boolean;
  hostname: string;
  advertiseRoutes: string[];
  autoUpdate: boolean;
}

const EXIT_ROUTES = new Set(["0.0.0.0/0", "::/0"]);

/** Builds the settings from `tailscale debug prefs`, keeping only the keys of the table. */
export function parsePrefs(prefs: Json, node?: Pick<NodeState, "peers" | "selfName">): NodeSettings {
  const routes: string[] = Array.isArray(prefs.AdvertiseRoutes) ? prefs.AdvertiseRoutes.map(String) : [];
  const exitIp = String(prefs.ExitNodeIP ?? "");
  const exitId = String(prefs.ExitNodeID ?? "");
  const peer = node?.peers.find((p) => (exitIp && p.ip === exitIp) || (exitId && p.id === exitId));
  return {
    acceptRoutes: prefs.RouteAll === true,
    acceptDns: prefs.CorpDNS === true,
    advertiseExitNode: routes.some((r) => EXIT_ROUTES.has(r)),
    exitNode: peer?.name ?? (exitIp || exitId),
    exitNodeAllowLan: prefs.ExitNodeAllowLANAccess === true,
    ssh: prefs.RunSSH === true,
    shieldsUp: prefs.ShieldsUp === true,
    hostname: String(prefs.Hostname || node?.selfName || ""),
    advertiseRoutes: routes.filter((r) => !EXIT_ROUTES.has(r)),
    autoUpdate: prefs.AutoUpdate?.Apply === true,
  };
}

/** Whether a write needs sudo: not root and not the operator of tailscaled. */
export function sudoRequired(prefs: Json | undefined): boolean {
  if (tailscaleDeps.isRoot()) return false;
  return String(prefs?.OperatorUser ?? "") !== tailscaleDeps.user();
}

/** Reads the settings, the sudo need and the peers that offer an exit node. */
export async function readPrefs() {
  const [prefs, status] = await Promise.all([readJson(["debug", "prefs"]), readJson(["status", "--json"])]);
  if (!prefs) throw error.config("Não foi possível ler as configurações do Tailscale. Confira o serviço tailscaled.");
  const node = parseNodeState(status ?? {});
  return {
    settings: parsePrefs(prefs, node),
    sudoRequired: sudoRequired(prefs),
    /** Whether the hostname was set by hand (`tailscale up` must repeat it). */
    hostnameSet: Boolean(prefs.Hostname),
    exitNodes: node.peers.filter((p) => p.exitNodeOption).map((p) => ({ name: p.name, ip: p.ip, online: p.online })),
    ...(prefs.OperatorUser ? { operator: String(prefs.OperatorUser) } : {}),
  };
}

/** One setting of `tailscale set`, in the order the argv carries them. */
interface SettingSpec {
  key: keyof NodeSettings;
  option: string;
  flag: string;
  kind: "bool" | "text" | "routes";
  /** Whether the new value needs --confirm-sensitive, and why. */
  sensitive?: (value: unknown) => string | undefined;
}

export const SETTINGS: SettingSpec[] = [
  { key: "acceptRoutes", option: "--accept-routes", flag: "accept-routes", kind: "bool" },
  { key: "acceptDns", option: "--accept-dns", flag: "accept-dns", kind: "bool" },
  { key: "advertiseExitNode", option: "--advertise-exit-node", flag: "advertise-exit-node", kind: "bool", sensitive: (v) => (v ? "Oferecer esta máquina como exit node faz o tráfego de internet de outras máquinas da tailnet sair por aqui." : undefined) },
  { key: "exitNode", option: "--exit-node", flag: "exit-node", kind: "text", sensitive: (v) => (v ? `Usar ${String(v)} como exit node faz todo o tráfego de internet desta máquina sair por ele.` : undefined) },
  { key: "exitNodeAllowLan", option: "--exit-node-allow-lan", flag: "exit-node-allow-lan-access", kind: "bool" },
  { key: "ssh", option: "--ssh", flag: "ssh", kind: "bool", sensitive: (v) => (v ? undefined : "Desligar o Tailscale SSH derruba as sessões abertas por ele, inclusive a sua se você entrou assim.") },
  { key: "shieldsUp", option: "--shields-up", flag: "shields-up", kind: "bool", sensitive: (v) => (v ? "Shields up recusa toda conexão de entrada pela tailnet: a web, o SSH e os serviços publicados deixam de responder." : undefined) },
  { key: "hostname", option: "--hostname", flag: "hostname", kind: "text" },
  { key: "advertiseRoutes", option: "--advertise-routes", flag: "advertise-routes", kind: "routes" },
  { key: "autoUpdate", option: "--auto-update", flag: "auto-update", kind: "bool" },
];

const show = (v: unknown) => (typeof v === "boolean" ? (v ? "on" : "off") : Array.isArray(v) ? v.join(",") : String(v ?? ""));

function parseBool(option: string, raw: unknown): boolean {
  const value = String(raw).toLowerCase();
  if (["on", "true", "1", "yes"].includes(value)) return true;
  if (["off", "false", "0", "no"].includes(value)) return false;
  throw error.usage(`${option} aceita on ou off.`);
}

function parseValue(spec: SettingSpec, raw: unknown): boolean | string | string[] {
  if (spec.kind === "bool") return parseBool(spec.option, raw);
  const text = raw === true ? "" : String(raw ?? "").trim();
  if (spec.kind === "routes") {
    const routes = text && !["off", "none"].includes(text) ? text.split(",").map((r) => r.trim()).filter(Boolean) : [];
    for (const route of routes) {
      if (!/^[0-9a-fA-F:.]+\/\d{1,3}$/.test(route)) throw error.usage(`Rota inválida em --advertise-routes: ${route}. Use o formato 10.0.0.0/24.`);
      if (EXIT_ROUTES.has(route)) throw error.usage("Para oferecer exit node use --advertise-exit-node on.");
    }
    return routes;
  }
  if (spec.key === "hostname" && !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(text)) throw error.usage("O nome deve ter letras, números e hífen, sem espaço, com até 63 caracteres.");
  if (spec.key === "exitNode") return ["off", "none"].includes(text) ? "" : text;
  return text;
}

/** One change of a `tailscale set` plan. */
export interface SettingChange {
  key: keyof NodeSettings;
  option: string;
  from: string;
  to: string;
  sensitive: boolean;
}

/**
 * Turns the options of `setupvibe tailscale set` into the argv of
 * `tailscale set` and the before/after table. A change of the advertised
 * routes repeats the current exit node offer, since both live in the same
 * list of the client.
 */
export function setChanges(options: Record<string, unknown>, current: NodeSettings) {
  const changes: SettingChange[] = [];
  const reasons: string[] = [];
  const requested = new Map<keyof NodeSettings, boolean | string | string[]>();
  for (const spec of SETTINGS) {
    const raw = options[spec.option.slice(2)];
    if (raw === undefined) continue;
    const value = parseValue(spec, raw);
    requested.set(spec.key, value);
    const reason = spec.sensitive?.(value);
    if (reason) reasons.push(reason);
    changes.push({ key: spec.key, option: spec.option, from: show(current[spec.key]), to: show(value), sensitive: Boolean(reason) });
  }
  if (!changes.length) throw error.usage(`Informe ao menos uma configuração: ${SETTINGS.map((s) => s.option).join(", ")}.`);
  if (requested.has("advertiseRoutes") && !requested.has("advertiseExitNode")) requested.set("advertiseExitNode", current.advertiseExitNode);
  const argv = ["set"];
  for (const spec of SETTINGS) {
    if (!requested.has(spec.key)) continue;
    const value = requested.get(spec.key)!;
    argv.push(`--${spec.flag}=${spec.kind === "bool" ? String(value) : show(value)}`);
  }
  if (requested.get("ssh") === false) argv.push("--accept-risk=lose-ssh");
  return { argv, changes, reasons };
}

// --- Writes ------------------------------------------------------------------

const DENIED = /access denied|permission denied|requires root|operator/i;

/**
 * Runs a write of the client: as the user first, then through sudo after an
 * "access denied" when sudo can run here. Every message leaves redacted.
 */
export async function runTailscale(args: string[], interactive: boolean, timeoutMs = 20_000): Promise<CmdResult> {
  const cmd: Cmd = { argv: ["tailscale", ...args], timeoutMs };
  let result = await tailscaleDeps.exec(cmd);
  if (result.code && DENIED.test(result.stderr) && !tailscaleDeps.isRoot()) {
    const blocked = tailscaleDeps.ensureSudo(interactive);
    if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, `${blocked} Ou libere seu usuário uma vez com: sudo tailscale set --operator=$USER`);
    result = await tailscaleDeps.exec({ ...cmd, sudo: true });
  }
  if (result.code) {
    const reason = redactSecrets(result.stderr.trim().split("\n").filter(Boolean).at(0) ?? "");
    throw error.config(`Tailscale recusou a alteração${reason ? `: ${reason}` : ". Confira as permissões e o HTTPS da tailnet."}`);
  }
  return result;
}

/** The argv of a detached session change, elevated when the user cannot change tailscaled. */
export function detachedArgv(args: string[], seconds: number, needsSudo: boolean): string[] {
  const line = `sleep ${seconds}; exec tailscale ${args.join(" ")}`;
  if (!needsSudo) return ["sh", "-c", line];
  return activeSudoSecret() !== undefined ? ["sudo", "-S", "-k", "-p", "", "--", "sh", "-c", line] : ["sudo", "-n", "--", "sh", "-c", line];
}

/** A plan line as the user reads it. */
export const planLine = (args: string[]) => ["tailscale", ...args].join(" ");

/**
 * Services and Funnel of the module read (API, MCP, TUI and web): an empty
 * list when the client is missing or Serve cannot be read, never an error.
 */
export async function managedRead(): Promise<{ services: ServeEntry[]; funnel: ReturnType<typeof funnelInfo> }> {
  const [config, node] = await Promise.all([serveConfig().catch(() => ({}) as ServeConfig), nodeState()]);
  return { services: serveEntries(config, node.host), funnel: funnelInfo(config, node) };
}
