/**
 * Preview server of the web, for development (spec 0033).
 *
 * Builds the web into a temporary folder and serves it with the same
 * `serveWeb()` and headers of the service, next to a simulated API and
 * WebSocket kept in memory. The readings are real: the live figures come
 * from the sampler of this machine, the history from the samples taken since
 * the preview started, the overview from shared/overview.ts. Account,
 * session, settings and secrets are simulated; nothing is written to disk
 * and no command runs.
 *
 *   bun run web/dev/preview.ts [--port 7391] [--state setup|login|ready] [--hold throttled|locked] [--empty] [--theme night|day|terminal] [--lang pt-BR|en] [--sudo] [--insecure]
 *
 * The first run starts at `--state setup` with the code K7Q2M-9XH4P. The
 * sign-in takes the PIN 482915 (spec 0039); `--hold throttled` answers the
 * login with 429 too_many_attempts for 60 s and `--hold locked` with 423
 * login_locked for 15 minutes, to see the waiting states of spec 0037.
 * `--empty` answers without history, overview cards or secrets.
 *
 * The modules of spec 0034 answer with the sample data of the tests
 * (web/tests/modules/fixtures.ts), and `--qemu` adds the QEMU module of the
 * Omarchy edition. An operation is simulated: the plan answers two steps and
 * the confirmed run ends in two seconds, with nothing run on this machine.
 */
import "../../linux/src/edition.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildWeb } from "../../scripts/build-web.ts";
import { edition } from "../../shared/core/app/edition.ts";
import { manifest as app } from "../../shared/core/app/manifest.ts";
import { availableScreens } from "../../shared/core/tui/screens/index.ts";
import { overview } from "../../shared/overview.ts";
import { WEB_SECURITY_HEADERS } from "../../shared/service/web/headers.ts";
import { serveWeb, type WebManifest } from "../../shared/service/web/serve.ts";
import { machineInfo } from "../../shared/system/info.ts";
import { LiveSampler } from "../../shared/system/live.ts";
import * as sample from "../tests/modules/fixtures.ts";

const flag = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : (process.argv[index + 1] ?? "");
};
const port = Number(flag("port") ?? 7391);
const empty = process.argv.includes("--empty");
const SETUP_CODE = "K7Q2M9XH4P";
const PREVIEW_PIN = "482915";
const hold = flag("hold");

const dir = mkdtempSync(join(tmpdir(), "sv-web-preview-"));
await buildWeb({ outDir: join(dir, "dist"), manifestPath: join(dir, "assets.gen.ts") });
const web = (await import(join(dir, "assets.gen.ts"))) as WebManifest;

const state = {
  account: flag("state") === "setup" ? undefined : ({ username: "admin", password: "preview-password", pin: PREVIEW_PIN } as { username: string; password: string; pin: string }),
  session: (flag("state") ?? "ready") === "ready",
  apiEnabled: true,
  dockerEnabled: false,
  apiKey: empty ? { exists: false } : { exists: true, prefix: "svk_3f9a1c7e", createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString() },
  mcpUrl: { exists: false } as { exists: boolean; prefix?: string; createdAt?: string },
  defaultEdition: edition().id as string,
};

let operationStarted = 0;
const sampler = new LiveSampler();
const samples: Array<{ at: string; cpu: number; mem_used: number; disk_used: number; net_rx: number }> = [];
const sockets = new Set<{ send(text: string): void }>();

function stats() {
  const live = sampler.tick();
  const info = machineInfo();
  return {
    cpu: live.cpu,
    mem: { used: live.memUsed, total: live.memTotal },
    swap: { used: live.swapUsed, total: live.swapTotal },
    load: live.load,
    per_core: live.perCore,
    net: live.net.map((item) => ({ name: item.name, rx_per_sec: item.rxPerSec, tx_per_sec: item.txPerSec, rx_total: item.rxTotal, tx_total: item.txTotal })),
    disks: live.disks.map((disk) => ({ name: disk.name, read_per_sec: disk.readPerSec, write_per_sec: disk.writePerSec })),
    temps: live.temps,
    processes: live.processes,
    process_count: live.processCount,
    uptime_sec: live.uptimeSec,
    usage: info.disks.map((disk) => ({ mount: disk.mount, device: disk.filesystem, size: disk.sizeKb * 1024, used: disk.usedKb * 1024, available: disk.availKb * 1024, percent: disk.percent })),
    measured_at: new Date().toISOString(),
  };
}

setInterval(() => {
  const { usage, ...live } = stats();
  const root = usage.find((disk) => disk.mount === "/") ?? usage[0];
  // The history keeps bytes and one series for the network, as the service does.
  samples.push({ at: live.measured_at, cpu: live.cpu, mem_used: live.mem.used, disk_used: root?.used ?? 0, net_rx: live.net.reduce((sum, item) => sum + item.rx_per_sec, 0) });
  if (samples.length > 2000) samples.shift();
  for (const socket of sockets) socket.send(JSON.stringify({ topic: "stats", at: live.measured_at, data: live }));
}, 2000);

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(status < 400 ? { ok: true, data: body } : body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...WEB_SECURITY_HEADERS, ...headers } });
let sudoErrors = 0;
const fail = (status: number, code: string, headers: Record<string, string> = {}) => {
  const response = json({ ok: false, error: { code, message: code } }, status);
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
};
const settings = () => ({ username: state.account?.username ?? "", apiEnabled: state.apiEnabled, dockerEnabled: state.dockerEnabled, apiKey: state.apiKey, mcpUrl: state.mcpUrl, connection: process.argv.includes("--insecure") ? { secure: false, reason: "plain" } : { secure: true, reason: "loopback" } });
const secret = (prefix: string) => `${prefix}${[...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;

async function api(request: Request, url: URL): Promise<Response> {
  const route = `${request.method} ${url.pathname.replace("/api/v1", "")}`;
  const body = request.method === "GET" || request.method === "DELETE" ? {} : ((await request.json().catch(() => ({}))) as Record<string, any>);
  if (route === "GET /auth/session") return json({ authenticated: state.session && Boolean(state.account), setupRequired: !state.account, apiEnabled: state.apiEnabled, dockerEnabled: state.dockerEnabled });
  if (route === "POST /setup") {
    if (state.account) return fail(409, "already_configured");
    if (String(body.setupCode).replace("-", "") !== SETUP_CODE) return fail(403, "invalid_setup_code");
    if (!/^\d{6}$/.test(String(body.pin ?? ""))) return fail(400, "invalid_pin");
    if (/^(\d)\1{5}$/.test(body.pin) || "0123456789012345".includes(body.pin) || "9876543210987654".includes(body.pin)) return fail(400, "weak_pin");
    state.account = { username: "admin", password: "preview-password", pin: body.pin };
    state.apiEnabled = Boolean(body.apiEnabled);
    state.dockerEnabled = Boolean(body.dockerEnabled);
    state.session = true;
    return json(settings(), 201);
  }
  if (route === "POST /auth/login") {
    if (hold === "locked") return fail(423, "login_locked", { "Retry-After": "900" });
    if (hold === "throttled") return fail(429, "too_many_attempts", { "Retry-After": "60" });
    if (!state.account || body.pin !== state.account.pin) return fail(401, "invalid_credentials");
    state.session = true;
    return json({ expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  }
  if (route === "POST /auth/logout") {
    state.session = false;
    return json(undefined, 204);
  }
  if (!state.session) return fail(401, "session_required");
  switch (route) {
    case "GET /system":
      return json({ version: app.version, edition: edition().id, hostname: "servidor", default_edition: state.defaultEdition, tui: { theme: flag("theme") ?? "night", language: flag("lang") ?? "pt-BR" } });
    case "GET /modules": {
      const ids = [...new Set([...availableScreens().map((screen) => screen.id as string), ...(process.argv.includes("--qemu") ? ["qemu"] : []), "docker"])];
      return json(ids.map((id) => ({ id, title: id, route: `/api/v1/${id === "user" ? "users" : id}` })));
    }
    case "GET /inventory":
      return json(sample.inventory());
    case "GET /users":
      return json(sample.users());
    case "GET /users/ana":
      return json(sample.accountDetails().ana);
    case "GET /doctor":
      return json(sample.doctor());
    case "GET /logs": {
      const logs = empty ? { runs: [], events: {} } : sample.logs();
      const run = url.searchParams.get("run") ?? logs.runs[0] ?? null;
      const events = run ? (logs.events[run] ?? []) : [];
      return json({ runs: logs.runs, run, events, failed: events.filter((event) => event.status === "fail").length });
    }
    case "GET /tailscale":
      return json(sample.tailscale());
    case "GET /tailscale/netcheck":
      return json(sample.netcheck());
    case "GET /machine":
      return json({ info: machineInfo(), live: null });
    case "GET /qemu":
      return json(sample.qemu());
    case "GET /docker/containers":
    case "GET /docker/services":
    case "GET /docker/networks":
    case "GET /docker/volumes":
    case "GET /docker/images": {
      if (!state.dockerEnabled) return fail(403, "docker_disabled");
      const kind = url.pathname.split("/").pop() as keyof ReturnType<typeof sample.docker>;
      return json(empty ? [] : sample.docker()[kind]);
    }
    case "GET /settings":
      return json(settings());
    case "PATCH /settings":
      if (typeof body.apiEnabled === "boolean") state.apiEnabled = body.apiEnabled;
      if (typeof body.dockerEnabled === "boolean") state.dockerEnabled = body.dockerEnabled;
      return json(settings());
    case "POST /settings/password":
      if (body.currentPassword !== state.account!.password) return fail(403, "invalid_current_password");
      state.account!.password = body.newPassword;
      return json({ sessionsRevoked: 0 });
    case "POST /settings/api-key": {
      const key = secret("svk_");
      state.apiKey = { exists: true, prefix: key.slice(0, 12), createdAt: new Date().toISOString() };
      return json({ key, prefix: state.apiKey.prefix, createdAt: state.apiKey.createdAt }, 201);
    }
    case "DELETE /settings/api-key":
      state.apiKey = { exists: false };
      return json(undefined, 204);
    case "POST /settings/mcp-url": {
      const token = secret("svm_");
      state.mcpUrl = { exists: true, prefix: token.slice(0, 12), createdAt: new Date().toISOString() };
      return json({ url: `${url.origin}/mcp/${token}`, prefix: state.mcpUrl.prefix, createdAt: state.mcpUrl.createdAt }, 201);
    }
    case "DELETE /settings/mcp-url":
      state.mcpUrl = { exists: false };
      return json(undefined, 204);
    case "GET /stats/live": {
      const { usage: _usage, ...live } = stats();
      return json(live);
    }
    case "GET /disks":
      return json({ measured_at: new Date().toISOString(), disks: stats().usage });
    case "GET /stats/history": {
      const metric = url.searchParams.get("metric") ?? "cpu";
      const column = metric.split(":")[0] as "cpu" | "mem_used" | "disk_used" | "net_rx";
      if (!["cpu", "mem_used", "disk_used", "net_rx"].includes(column)) return fail(400, "usage");
      return json({ metric, step: Number(url.searchParams.get("step") ?? 60), points: empty ? [] : samples.map((sample) => ({ at: sample.at, avg: sample[column], min: sample[column], max: sample[column] })) });
    }
    case "GET /overview": {
      const data = overview();
      return json(empty ? { ...data, cards: [] } : data);
    }
    case "POST /operations": {
      const what = `${body.command.join(" ")} ${(body.args ?? []).join(" ")}`.trim();
      if (body.dry_run) return json({ id: "op-preview", status: "planned", plan: { preview: true, data: { dryRun: true, steps: [{ id: "check", description: `Check the machine for: ${what}` }, { id: "apply", description: `Apply: ${what}` }] }, ...(process.argv.includes("--sudo") ? { sudo: { required: true, passwordless: false } } : {}) }, expires_at: new Date(Date.now() + 300_000).toISOString() }, 201);
      // `--sudo`: the plan asks the sudo password; "sudo-preview" is accepted, and the fifth wrong one answers 429.
      if (process.argv.includes("--sudo") && body.sudo_secret !== "sudo-preview") {
        sudoErrors += 1;
        if (sudoErrors >= 5) {
          // The preview starts the count over, so the state can be shown again without a restart.
          sudoErrors = 0;
          return json({ ok: false, error: { code: "too_many_attempts", message: "too_many_attempts" } }, 429, { "Retry-After": "120" });
        }
        return fail(403, "sudo_denied");
      }
      sudoErrors = 0;
      if (body.command[0] === "edition") state.defaultEdition = body.args[0];
      operationStarted = Date.now();
      return json({ id: "op-preview", status: "running", events: [] }, 202);
    }
    case "GET /operations/op-preview": {
      const done = Date.now() - operationStarted > 2000;
      const events = [{ seq: 1, at: new Date(operationStarted).toISOString(), event: { item: "check", action: "run", status: "ok" } }];
      return json(done ? { id: "op-preview", status: "succeeded", exit_code: 0, events, result: { ok: true, data: { results: [{ id: "check", status: "ok" }, { id: "apply", status: "ok" }] } } } : { id: "op-preview", status: "running", events });
    }
    default:
      return fail(404, "not_found");
  }
}

const server = Bun.serve({
  hostname: "0.0.0.0",
  port,
  async fetch(request, bun) {
    const url = new URL(request.url);
    if (url.pathname === "/api/v1/live") {
      if (!state.session) return fail(401, "session_required");
      return bun.upgrade(request) ? undefined : fail(400, "upgrade_required");
    }
    if (url.pathname.startsWith("/api/")) return api(request, url);
    return serveWeb(request, web) ?? fail(404, "not_found");
  },
  websocket: {
    open: (socket) => void sockets.add(socket),
    close: (socket) => void sockets.delete(socket),
    message: () => undefined,
  },
});
console.log(`SetupVibe web preview: http://0.0.0.0:${server.port}/ (simulated account and settings, real readings of this machine)`);
