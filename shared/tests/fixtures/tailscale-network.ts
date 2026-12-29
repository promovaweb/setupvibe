/**
 * Shared fakes of the API and MCP tests of the one Tailscale credential (spec
 * 0117, lot 2): a fake Tailscale API, a fake local client, and an executor
 * that runs the registered command tree in this process, with the stdin it
 * received handed to the command as its standard input.
 *
 * Nothing reaches the network or the real `tailscale`: the global `fetch`
 * fails, `tailscaleDeps.exec` answers only `status` and `debug prefs`, and the
 * detached half of `enroll --after` is captured instead of started.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { withEdition, type EditionId } from "../../core/app/edition";
import { AppError } from "../../core/app/errors";
import type { ExitCode } from "../../core/app/exit-codes";
import { root } from "../../core/cli/commands";
import { parse } from "../../core/cli/parser";
import type { CliRun } from "../../mcp/tools";
import type { Executor } from "../../service/api/runtime";
import { tailscaleApiDeps } from "../../tailscale/api";
import { tailscaleDeps } from "../../tailscale/manage";
import { tailscaleNetworkDeps } from "../../commands/tailscale-network";

export const CLIENT_ID = "kPROBE0117API";
export const CLIENT_SECRET = "tskey-client-kPROBE0117API-SecretProbeValue0117lot2";
export const ACCESS_TOKEN = "AccessTokenProbe0117lot2";
export const ENTRY_KEY = "tskey-auth-kENTRY0117API-EntryKeyProbeValue0117lot2";
export const NOW = Date.parse("2026-12-29T12:00:00Z");
/** Values that must never leave the vault or the stdin of the executor. */
export const SECRETS = [CLIENT_SECRET, ACCESS_TOKEN, ENTRY_KEY, "SecretProbeValue0117lot2", "EntryKeyProbeValue0117lot2"];

export interface TsCall { method: string; path: string; headers: Record<string, string>; body?: string }
interface Reply { status?: number; body?: unknown; headers?: Record<string, string> }
type Route = Reply | ((call: TsCall) => Reply);

export const POLICY = `// Example tailnet policy
{
  "tagOwners": {
    "tag:server": ["ana@example.com"], // servers
  },
  "acls": [
    {"action": "accept", "src": ["*"], "dst": ["*:*"]},
  ],
}
`;
export const ETAG = "\"etag-0117-lot2\"";

export const DEVICES = [
  { id: "1001", nodeId: "nSELF1API", name: "vps-01.tail1234.ts.net", hostname: "vps-01", addresses: ["100.64.0.1"], tags: ["tag:server"], user: "ana@example.com", authorized: true, expires: "2027-06-01T00:00:00Z", keyExpiryDisabled: false, lastSeen: null, connectedToControl: true, updateAvailable: false, clientVersion: "1.104.6", os: "linux" },
  { id: "1002", nodeId: "nWEB2API", name: "web-2.tail1234.ts.net", hostname: "web-2", addresses: ["100.64.0.5"], tags: [], user: "ana@example.com", authorized: false, expires: "2027-01-05T00:00:00Z", keyExpiryDisabled: false, lastSeen: "2026-12-28T10:00:00Z", connectedToControl: false, updateAvailable: true, clientVersion: "1.100.0", os: "linux" },
  { id: "1003", nodeId: "nEVIL3API", name: "\u001b[31mevil\u001b[0m\u0007.tail1234.ts.net", hostname: "evil", addresses: ["100.64.0.9"], tags: ["tag:x"], user: "ops@example.com", authorized: true, expires: "2027-03-01T00:00:00Z", keyExpiryDisabled: true, lastSeen: "2026-12-29T11:00:00Z", connectedToControl: false, updateAvailable: false, clientVersion: "1.104.6", os: "windows" },
];

const keyReply = (call: TsCall): Reply => {
  const body = JSON.parse(call.body ?? "{}");
  return { body: { id: "kENTRY0117API", key: ENTRY_KEY, created: "2026-12-29T12:00:00Z", expires: new Date(NOW + Number(body.expirySeconds) * 1000).toISOString(), capabilities: body.capabilities } };
};

/** The routes of the fake Tailscale API that every case starts with. */
export const baseRoutes = (extra: Record<string, Route> = {}): Record<string, Route> => ({
  "POST /api/v2/oauth/token": { body: { access_token: ACCESS_TOKEN, expires_in: 3600, scope: "all" } },
  "GET /api/v2/tailnet/-/devices": { body: { devices: DEVICES } },
  "GET /api/v2/tailnet/-/acl": { body: POLICY, headers: { "content-type": "application/hujson", etag: ETAG } },
  "POST /api/v2/tailnet/-/acl/validate": { body: {} },
  "POST /api/v2/tailnet/-/acl": { body: POLICY, headers: { "content-type": "application/hujson" } },
  "POST /api/v2/tailnet/-/keys": keyReply,
  "DELETE /api/v2/tailnet/-/keys/kENTRY0117API": { body: {} },
  "POST /api/v2/device/nWEB2API/authorized": { body: {} },
  "POST /api/v2/device/nWEB2API/key": { body: {} },
  "DELETE /api/v2/device/nWEB2API": { body: {} },
  ...extra,
});

/** Local `tailscale status --json` of this machine, in the tailnet of the credential. */
export const LOCAL_RUNNING = { BackendState: "Running", CurrentTailnet: { Name: "example.com", MagicDNSSuffix: "tail1234.ts.net" }, Self: { ID: "nSELF1API", HostName: "vps-01", DNSName: "vps-01.tail1234.ts.net.", TailscaleIPs: ["100.64.0.1"], Tags: ["tag:server"] } };
export const LOCAL_LOGGED_OUT = { BackendState: "NeedsLogin", CurrentTailnet: null, Self: {} };
const PREFS = { ControlURL: "https://controlplane.tailscale.com", RouteAll: false, CorpDNS: true, RunSSH: false, ShieldsUp: false, Hostname: "", AdvertiseRoutes: null, ExitNodeID: "", ExitNodeIP: "", ExitNodeAllowLANAccess: false, OperatorUser: "", NetfilterMode: 2, NoSNAT: false, AutoUpdate: { Check: true, Apply: false } };

/** The fakes of one test, installed by `install` and taken away by `restore`. */
export class TailscaleLab {
  calls: TsCall[] = [];
  /** argv and stdin of every executor run. */
  runs: Array<{ argv: string[]; stdin?: string }> = [];
  /** Every call of the local client. */
  local: Array<{ argv: string[]; input?: string }> = [];
  /** The jobs handed to the detached half of `enroll --after`. */
  detached: Array<{ argv: string[]; input: string }> = [];
  status: Record<string, unknown> = LOCAL_RUNNING;
  private routes: Record<string, Route> = baseRoutes();
  private saved = { api: { ...tailscaleApiDeps }, net: { ...tailscaleNetworkDeps }, ts: { ...tailscaleDeps }, fetch: globalThis.fetch, master: process.env.SETUPVIBE_MASTER_KEY };
  private queue: Promise<unknown> = Promise.resolve();

  install(): this {
    // Only the service of the test, on 127.0.0.1, is reached; anything else is the real network.
    const local = this.saved.fetch;
    globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
      return url.hostname === "127.0.0.1" ? local(input, init) : Promise.reject(new Error("real network called"));
    }) as unknown as typeof fetch;
    delete process.env.SETUPVIBE_MASTER_KEY;
    Object.assign(tailscaleApiDeps, { fetch: this.fetch, now: () => NOW, sleep: async () => {} });
    Object.assign(tailscaleDeps, {
      exec: async (cmd: { argv: string[]; input?: string }) => {
        this.local.push(cmd);
        const sub = cmd.argv[cmd.argv.indexOf("tailscale") + 1];
        if (sub === "status") return { code: 0, stdout: JSON.stringify(this.status), stderr: "" };
        if (sub === "debug") return { code: 0, stdout: JSON.stringify(PREFS), stderr: "" };
        throw new Error(`the real tailscale must not run: ${cmd.argv.join(" ")}`);
      },
      isRoot: () => true,
      detach: () => { throw new Error("detach not expected"); },
    });
    Object.assign(tailscaleNetworkDeps, {
      clientInstalled: () => true,
      stdoutIsTTY: () => false,
      readStdin: async () => "",
      confirm: async () => false,
      spawnDetached: async (argv: string[], input: string) => { this.detached.push({ argv, input }); },
    });
    return this;
  }

  restore(): void {
    globalThis.fetch = this.saved.fetch;
    Object.assign(tailscaleApiDeps, this.saved.api);
    Object.assign(tailscaleNetworkDeps, this.saved.net);
    Object.assign(tailscaleDeps, this.saved.ts);
    if (this.saved.master === undefined) delete process.env.SETUPVIBE_MASTER_KEY;
    else process.env.SETUPVIBE_MASTER_KEY = this.saved.master;
  }

  use(extra: Record<string, Route> = {}): void {
    this.routes = baseRoutes(extra);
  }

  /** Calls that would change the tailnet (anything but reads, the token exchange and the policy check). */
  changes(): TsCall[] {
    return this.calls.filter((c) => c.method !== "GET" && !c.path.endsWith("/oauth/token") && !c.path.endsWith("/acl/validate"));
  }

  private fetch = async (url: string, init: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(init?.headers ?? {})) headers[k.toLowerCase()] = String(v);
    const call: TsCall = { method: init?.method ?? "GET", path: new URL(url).pathname, headers, ...(init?.body === undefined ? {} : { body: String(init.body) }) };
    this.calls.push(call);
    const route = this.routes[`${call.method} ${call.path}`];
    if (!route) return new Response("{}", { status: 404 });
    const r = typeof route === "function" ? route(call) : route;
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: r.headers ?? { "content-type": "application/json" } });
  };

  /**
   * Runs `[edition, ...command, ...] --json` in this process, as the binary
   * does, one at a time, with `stdin` as the standard input of the command.
   */
  cli(argv: string[], stdin?: string): Promise<{ exitCode: number; stdout: string; envelope: CliRun["envelope"] }> {
    this.runs.push({ argv, ...(stdin !== undefined ? { stdin } : {}) });
    const run = async () => {
      tailscaleNetworkDeps.readStdin = async () => stdin ?? "";
      try {
        const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
          const { command, args, options, path } = parse(root, argv.slice(1));
          return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
        })) as { code?: number; data?: unknown; text?: unknown };
        const envelope = code ? { ok: false, error: new AppError(code as ExitCode, String(typeof text === "function" ? text() : text ?? "failed"), data as Record<string, unknown>).toJSON(), data } : { ok: true, data };
        const plain = JSON.parse(JSON.stringify(envelope));
        return { exitCode: code, stdout: JSON.stringify(plain), envelope: plain };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        const plain = JSON.parse(JSON.stringify({ ok: false, error: e.toJSON() }));
        return { exitCode: e.code as number, stdout: JSON.stringify(plain), envelope: plain };
      } finally {
        tailscaleNetworkDeps.readStdin = async () => "";
      }
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** The executor of the service, over `cli`. */
  executor: Executor = (argv, onLine, stdin) => ({
    done: this.cli(argv, stdin).then(({ exitCode, stdout }) => {
      onLine(stdout);
      return { exitCode, stdout };
    }),
    kill: () => {},
  });

  /** The runner of the MCP tools over stdio, over `cli`. */
  runCli = async (args: string[]): Promise<CliRun> => {
    const { exitCode, envelope } = await this.cli([...args, "--json"]);
    return { exitCode, envelope };
  };

  /** Stores an OAuth credential through the command itself. */
  async connect(edition: EditionId = "server"): Promise<void> {
    const r = await this.cli([edition, "tailscale", "credential", "connect", "--json"], `${CLIENT_ID}\n${CLIENT_SECRET}\n`);
    if (r.exitCode !== 0) throw new Error(`credential connect failed: ${r.stdout}`);
    this.calls = [];
    this.runs = [];
  }
}

/** Every text kept by the service: the tables of its database, its log and the files of its folder. */
export function everythingStored(home: string, db?: Database, log = ""): string {
  const rows = db ? (db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(({ name }) => JSON.stringify(db.query(`SELECT * FROM "${name}"`).all())) : [];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (!/\.(sock)$/.test(entry)) files.push(readFileSync(full, "latin1"));
    }
  };
  walk(home);
  return [...rows, log, ...files].join("\n");
}

/** The first secret found in a text, or undefined. */
export function leaked(text: string): string | undefined {
  return SECRETS.find((secret) => text.includes(secret));
}
