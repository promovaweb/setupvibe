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
 *   bun run web/dev/preview.ts [--port 7391] [--state setup|login|ready] [--hold throttled|locked] [--empty] [--theme night|day|terminal] [--lang pt-BR|en] [--sudo] [--insecure] [--local] [--ansible no-ansible|missing-key|wrong-key|no-lint|offline|no-galaxy]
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
 *
 * `--local` makes the first Proxmox server a local connection, which reads
 * and writes the content of cloud-init (spec 0104); without it, a token. The
 * upload of an image is received slowly and thrown away, so its progress is
 * seen, and a template with the name `parado` stops in the middle.
 *
 * `--ansible` gives another state to the Ansible projects (spec 0109): without
 * Ansible on the machine, or with the key of `producao` missing or wrong.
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
import { computeForecast } from "../../shared/service/forecast.ts";
import * as sample from "../tests/modules/fixtures.ts";

const flag = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : (process.argv[index + 1] ?? "");
};
const port = Number(flag("port") ?? 7391);
const empty = process.argv.includes("--empty");
/** The Ansible projects of the preview (spec 0109). */
const ansibleStates = {
  "no-ansible": () => sample.ansibleSample({ installed: false }),
  "missing-key": () => sample.ansibleWithKey("producao", { state: "missing", stored: false, exportedAt: null }),
  "wrong-key": () => sample.ansibleWithKey("producao", { state: "wrong", locked: ["inventory/producao/group_vars/web/vault.yml"] }),
  // Spec 0113: the tools without ansible-lint, without the network and with nothing from Galaxy.
  "no-lint": () => sample.ansibleSample({ lintInstalled: false }),
  offline: () => sample.ansibleSample({ galaxyOffline: true }),
  "no-galaxy": () => sample.ansibleSample({ galaxy: [] }),
} as Record<string, () => sample.AnsibleSample>;
const ansible = ansibleStates[flag("ansible") ?? ""]?.() ?? sample.ansibleSample(empty ? { projects: [] } : {});
/** The run of Ansible that goes on in the preview (spec 0110): one more event at each step, until its end or until it is cancelled. */
const ANSIBLE_STEP_MS = 700;
let ansibleGoing: { full: ReturnType<typeof sample.ansibleRun>; started: number; stopping?: number } | undefined;
function ansibleAdvance(): void {
  const { runs } = ansible;
  if (!ansibleGoing || !runs) return;
  const { full, started, stopping } = ansibleGoing;
  const count = 1 + Math.floor(((stopping ?? Date.now()) - started) / ANSIBLE_STEP_MS);
  // Two seconds to stop, so the page shows it is cancelling.
  const stopped = stopping !== undefined && Date.now() - stopping > 2000;
  const ended = stopping === undefined && count > full.events.length;
  const cut = sample.ansibleCut(full, count, stopped ? "cancelled" : "running");
  runs[runs.findIndex((run) => run.id === full.id)] = ended ? { ...full, finishedAt: new Date().toISOString() } : stopped ? { ...cut, finishedAt: new Date().toISOString(), exitCode: 130 } : cut;
  if (ended || stopped) ansibleGoing = undefined;
}
/** The cluster of the preview (spec 0103); empty, a server alone. */
const clusterSample = () => (empty ? sample.proxmoxClusterAlone() : sample.proxmoxClusterSample());
/** The disks of the preview (spec 0105); empty, none. `--local` wipes them. */
const disksSample = () => (empty ? sample.proxmoxDisksEmpty() : sample.proxmoxDisksSample({ local: process.argv.includes("--local") }));
/** The nodes of the preview (spec 0106): pve1 with what asks for attention, pve2 off, and pve3 in order, with the connection through it and no quorum without it. */
const nodeSample = (name: string) => {
  if (name === "pve1" && !empty) return sample.proxmoxNodeSample();
  const calm = sample.proxmoxNodeCalm(name === "pve3" ? { throughNode: true, quorum: sample.PVE_QUORUM_LOST } : {});
  return { ...calm, node: { ...calm.node, name } };
};
/** The history of use of the preview (spec 0107); empty, no data. */
const metricsSample = () => (empty ? sample.proxmoxMetricsEmpty() : sample.proxmoxMetricsSample());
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
let operationRan: { command: string[]; args: string[]; options: Record<string, string> } = { command: [], args: [], options: {} };
/** Proxmox (spec 0104): the files of the first server, which only a local connection reads and writes. */
const local = process.argv.includes("--local");
const files = sample.proxmoxFiles({ token: !local, ...(empty ? { snippets: [], images: [] } : {}) });
/** Takes the file of an upload at the pace of a slow line and keeps nothing of it. */
async function drain(request: Request): Promise<void> {
  const pace = Number(request.headers.get("content-length") ?? 0) / 8000;
  for await (const piece of request.body ?? []) await Bun.sleep((piece as Uint8Array).length / Math.max(1, pace));
}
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
    disks: live.disks.length
      ? live.disks.map((disk) => ({ name: disk.name, read_per_sec: disk.readPerSec, write_per_sec: disk.writePerSec }))
      : [{ name: "nvme0n1", read_per_sec: 12_400, write_per_sec: 38_200 }],
    temps: live.temps,
    processes: live.processes,
    process_count: live.processCount,
    uptime_sec: live.uptimeSec,
    usage: info.disks.map((disk) => {
      const size = disk.sizeKb * 1024;
      const used = disk.usedKb * 1024;
      return { mount: disk.mount, device: disk.filesystem, size, used, available: disk.availKb * 1024, percent: size ? Math.round((used / size) * 1000) / 10 : disk.percent };
    }),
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

/** Plans of the cloud-init commands (spec 0097). */
const CLOUDINIT_PLANS: Record<string, Record<string, unknown>> = {
  "proxmox guest cloudinit set": { changes: [{ field: "user", from: "debian", to: "admin" }], regenerates: true, warning: null },
  "proxmox guest cloudinit drive": { action: "create", drive: "ide2", storage: "local-lvm", volume: null, warning: null },
  "proxmox guest cloudinit regenerate": { drive: "ide0", pending: [], warning: null },
};

/** Plans of the network commands (spec 0099). */
const NETWORK_PLANS = sample.proxmoxNetworkPlans();

async function api(request: Request, url: URL): Promise<Response> {
  const route = `${request.method} ${url.pathname.replace("/api/v1", "")}`;
  const body = request.method === "GET" || request.method === "DELETE" || request.headers.get("content-type") === "application/octet-stream" ? {} : ((await request.json().catch(() => ({}))) as Record<string, any>);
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
      return json({ version: app.version, edition: flag("edition") ?? edition().id, ...(flag("os") ? { os: flag("os") } : {}), hostname: "servidor", default_edition: state.defaultEdition, tui: { theme: flag("theme") ?? "night", language: flag("lang") ?? "pt-BR" } });
    case "GET /modules": {
      const ids = [...new Set([...availableScreens().map((screen) => screen.id as string), ...(process.argv.includes("--qemu") ? ["qemu"] : []), "docker"])];
      return json(ids.map((id) => ({ id, title: id, route: `/api/v1/${id === "user" ? "users" : id}` })));
    }
    case "GET /inventory":
      return json(sample.inventory());
    case "GET /bundles":
      return json(sample.bundles());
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
    case "GET /machine": {
      const { usage: _usage, ...live } = stats();
      return json({ info: machineInfo(), live });
    }
    case "GET /qemu":
      return json(sample.qemu());
    case "GET /proxmox": {
      // Spec 0090: one server read whole and one that failed, as the tests draw them.
      const base = sample.proxmoxConnection(local ? { mode: "local", url: null, tokenId: null } : {});
      // The `local` takes disk images, as the reads of the files say.
      return json(sample.proxmox({ ...base, storage: base.storage.map((entry) => (entry.name === "local" ? { ...entry, content: [...entry.content, "import"] } : entry)) }, sample.proxmoxFailing()));
    }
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
      const period = url.searchParams.get("period");
      const nowSec = Math.floor(Date.now() / 1000);
      if (empty) return json({ metric, step: 3600, points: [] });
      const spanHours = period === "7d" ? 168 : period === "72h" ? 72 : period === "48h" ? 48 : period === "24h" ? 24 : 6;
      const step = period === "7d" ? 3600 : period === "72h" ? 3600 : 1800;
      const count = Math.floor((spanHours * 3600) / step);
      const startSec = nowSec - count * step;
      const current = stats();
      const base = metric.split(":")[0]!;
      const item = metric.split(":")[1] ?? "";
      const disk = current.usage.find((d) => d.mount === item) ?? current.usage[0];
      const iface = current.net.find((n) => n.name === item) ?? current.net.find((n) => n.name !== "lo") ?? current.net[0];
      const endWave = Math.sin((new Date(nowSec * 1000).getUTCHours() / 24) * Math.PI * 2);
      const points: Array<{ at: string; avg: number; min: number; max: number }> = [];
      for (let i = 0; i <= count; i++) {
        const ts = startSec + i * step;
        const hoursAgo = (nowSec - ts) / 3600;
        const wave = Math.sin((new Date(ts * 1000).getUTCHours() / 24) * Math.PI * 2) - endWave;
        const noise = Math.sin(i * 1.7) * 0.35;
        let val = 30;
        if (base === "cpu") val = Math.max(4, Math.min(98, current.cpu - hoursAgo * 0.05 + wave * 11 + noise * 4));
        else if (base === "load1") val = Math.max(0.05, current.load[0] - hoursAgo * 0.002 + wave * 0.25 + noise * 0.1);
        else if (base === "load5") val = Math.max(0.05, current.load[1] - hoursAgo * 0.0015 + wave * 0.18);
        else if (base === "load15") val = Math.max(0.05, current.load[2] - hoursAgo * 0.001 + wave * 0.12);
        else if (base === "mem_used") val = Math.max(0, Math.min(current.mem.total, current.mem.used - hoursAgo * 6_000_000 + wave * 280_000_000 + noise * 80_000_000));
        else if (base === "swap_used") val = Math.max(0, current.swap.used + wave * 20_000_000);
        else if (base === "disk_used") {
          const cap = disk?.size ?? 200_000_000_000;
          const curUsed = disk?.used ?? cap * 0.65;
          const growthPerHour = cap * 0.00055; // ~1.3% per day, coherent with current used
          val = Math.max(cap * 0.05, Math.min(cap, curUsed - hoursAgo * growthPerHour + noise * cap * 0.004));
        } else if (base === "net_rx") val = Math.max(1024, (iface?.rx_per_sec ?? 240_000) + Math.abs(wave) * 120_000 + noise * 30_000);
        else if (base === "net_tx") val = Math.max(512, (iface?.tx_per_sec ?? 95_000) + Math.abs(wave) * 55_000 + noise * 15_000);
        else if (base === "container_cpu") val = Math.max(0.5, (item === "postgres" ? 14.2 : item === "redis" ? 4.8 : 8.6) + wave * 3.5 + noise);
        else if (base === "container_mem") val = (item === "postgres" ? 840_000_000 : item === "redis" ? 224_000_000 : 132_000_000) - hoursAgo * 800_000 + noise * 10_000_000;
        else return fail(400, "usage");
        points.push({ at: new Date(ts * 1000).toISOString(), avg: val, min: val * 0.92, max: val * 1.08 });
      }
      return json({ metric, step, from: points[0]?.at, to: points.at(-1)?.at, points });
    }
    case "GET /stats/forecast": {
      const metric = url.searchParams.get("metric") ?? "cpu";
      const horizon = Number(url.searchParams.get("horizon") ?? 48);
      const nowSec = Math.floor(Date.now() / 1000);
      if (empty) {
        return json({ metric, status: "insufficient_data", method: "none", horizon_hours: horizon, available_hours: 2, min_hours: 6, slope_per_day: 0, points: [] });
      }
      const current = stats();
      const base = metric.split(":")[0]!;
      const item = metric.split(":")[1] ?? "";
      const disk = current.usage.find((d) => d.mount === item) ?? current.usage[0];
      const iface = current.net.find((n) => n.name === item) ?? current.net.find((n) => n.name !== "lo") ?? current.net[0];
      const endWave = Math.sin((new Date(nowSec * 1000).getUTCHours() / 24) * Math.PI * 2);
      const hourly: Array<{ ts: number; value: number }> = [];
      for (let h = 0; h <= 168; h++) {
        const ts = nowSec - (168 - h) * 3600;
        const hoursAgo = 168 - h;
        const wave = Math.sin((new Date(ts * 1000).getUTCHours() / 24) * Math.PI * 2) - endWave;
        const noise = Math.sin(h * 1.7) * 0.35;
        let value = 30;
        if (base === "cpu") value = Math.max(4, Math.min(98, current.cpu - hoursAgo * 0.05 + wave * 11 + noise * 4));
        else if (base === "load1") value = Math.max(0.05, current.load[0] - hoursAgo * 0.002 + wave * 0.25 + noise * 0.1);
        else if (base === "load5") value = Math.max(0.05, current.load[1] - hoursAgo * 0.0015 + wave * 0.18);
        else if (base === "load15") value = Math.max(0.05, current.load[2] - hoursAgo * 0.001 + wave * 0.12);
        else if (base === "mem_used") value = Math.max(0, Math.min(current.mem.total, current.mem.used - hoursAgo * 6_000_000 + wave * 280_000_000 + noise * 80_000_000));
        else if (base === "swap_used") value = Math.max(0, current.swap.used + wave * 20_000_000);
        else if (base === "disk_used") {
          const cap = disk?.size ?? 200_000_000_000;
          const curUsed = disk?.used ?? cap * 0.65;
          const growthPerHour = cap * 0.00055;
          value = Math.max(cap * 0.05, Math.min(cap, curUsed - hoursAgo * growthPerHour + noise * cap * 0.004));
        } else if (base === "net_rx") value = Math.max(1024, (iface?.rx_per_sec ?? 240_000) + Math.abs(wave) * 120_000 + noise * 30_000);
        else if (base === "net_tx") value = Math.max(512, (iface?.tx_per_sec ?? 95_000) + Math.abs(wave) * 55_000 + noise * 15_000);
        else if (base === "container_cpu") value = Math.max(0.5, (item === "postgres" ? 14.2 : item === "redis" ? 4.8 : 8.6) + wave * 3.5 + noise);
        else if (base === "container_mem") value = (item === "postgres" ? 840_000_000 : item === "redis" ? 224_000_000 : 132_000_000) - hoursAgo * 800_000 + noise * 10_000_000;
        else return fail(400, "usage");
        hourly.push({ ts, value });
      }
      const capacity = base === "disk_used" ? (disk?.size ?? 200_000_000_000) : undefined;
      const max = base === "cpu" ? 100 : base === "disk_used" ? capacity : base === "mem_used" ? current.mem.total : undefined;
      return json({ metric, ...computeForecast(hourly, { nowSec, horizonHours: horizon, min: 0, max, capacity }) });
    }
    case "GET /stats/items": {
      const nowIso = new Date().toISOString();
      const s = stats();
      return json({
        docker_enabled: true,
        mounts: s.usage.map((d) => ({ mount: d.mount, device: d.device, fs_type: "ext4", size: d.size, used: d.used, available: d.available, percent: d.percent, last_seen: nowIso })),
        interfaces: s.net.filter((n) => n.name !== "lo").map((n) => ({ iface: n.name, rx_bps: n.rx_per_sec, tx_bps: n.tx_per_sec, last_seen: nowIso })),
        containers: empty
          ? []
          : [
              { name: "postgres", image: "postgres:17", state: "running", cpu_pct: 14.2, mem_used: 840_000_000, mem_limit: 4_000_000_000, last_seen: nowIso },
              { name: "redis", image: "redis:7", state: "running", cpu_pct: 4.8, mem_used: 224_000_000, mem_limit: 1_000_000_000, last_seen: nowIso },
              { name: "nginx", image: "nginx:1.27", state: "running", cpu_pct: 8.6, mem_used: 132_000_000, mem_limit: 1_000_000_000, last_seen: nowIso },
            ],
      });
    }
    case "GET /overview": {
      const data = overview();
      return json(empty ? { ...data, cards: [] } : data);
    }
    case "POST /operations": {
      if (body.dry_run && body.command[0] === "ansible") return json({ id: "op-preview", status: "planned", plan: sample.ansiblePlan(ansible, body.command, body.args, body.options), expires_at: new Date(Date.now() + 300_000).toISOString() }, 201);
      const what = `${body.command.join(" ")} ${(body.args ?? []).join(" ")}`.trim();
      // Spec 0100: the plan of a storage comes from what was asked, and one with disks of machines is refused.
      const storage = body.dry_run && body.command[1] === "storage" ? sample.proxmoxStorageAnswer(body.command[2], body.args[0], body.options) : undefined;
      // Spec 0101: so do the plans of the access.
      const access = body.dry_run && body.command[1] === "access" ? sample.proxmoxAccessAnswer(sample.proxmoxAccess(), body.command, body.args, body.options) : undefined;
      // Spec 0102: and the ones of the firewall.
      const firewall = body.dry_run && body.command[1] === "firewall" ? sample.proxmoxFirewallAnswer(sample.proxmoxFirewall(), body.command, body.args, body.options) : undefined;
      // Spec 0103: and the ones of the cluster and of the high availability.
      const cluster = body.dry_run && /^(cluster|ha)$/.test(body.command[1]) ? sample.proxmoxClusterAnswer(clusterSample(), body.command, body.args, body.options) : undefined;
      // Spec 0104: and the ones of the files.
      const filed = body.dry_run && /^proxmox (image template|image remove|snippet remove)$/.test(body.command.join(" ")) ? sample.proxmoxFilesAnswer(files, body.command, body.args, body.options) : undefined;
      // Spec 0105: and the ones of the disks.
      const disks = body.dry_run && body.command[1] === "disk" ? sample.proxmoxDisksAnswer(disksSample(), body.command, body.args, body.options) : undefined;
      // Spec 0106: and the ones of a node.
      const ofNode = body.dry_run && body.command[1] === "node" ? sample.proxmoxNodeAnswer(nodeSample(String(body.options.node ?? body.args[0])), body.command, body.args, body.options) : undefined;
      const refused = ofNode?.refused ?? disks?.refused ?? storage?.refused ?? access?.refused ?? firewall?.refused ?? cluster?.refused;
      if (refused) return json({ id: "op-preview", status: "failed", plan: null, result: { ok: false, error: { code: 2, message: refused } }, expires_at: null }, 201);
      if (body.dry_run) return json({ id: "op-preview", status: "planned", plan: { preview: true, data: { dryRun: true, steps: [{ id: "check", description: `Check the machine for: ${what}` }, { id: "apply", description: `Apply: ${what}` }], ...(body.command.join(" ") === "proxmox guest set" ? { plan: { config: { cores: 2, memoryMiB: 2048, swapMiB: null, name: "web-01", description: null, onBoot: false } } } : body.command.join(" ") === "proxmox backup job run" ? { plan: sample.proxmoxJobRun() } : CLOUDINIT_PLANS[body.command.join(" ")] ? { plan: CLOUDINIT_PLANS[body.command.join(" ")] } : NETWORK_PLANS[body.command.join(" ")] ? { plan: NETWORK_PLANS[body.command.join(" ")] } : ofNode ? { plan: ofNode.plan } : disks ? { plan: disks.plan } : storage ? { plan: storage.plan } : access ? { plan: access.plan } : firewall ? { plan: firewall.plan } : cluster ? { plan: cluster.plan } : filed ? { plan: filed } : {}) }, ...(process.argv.includes("--sudo") ? { sudo: { required: true, passwordless: false } } : {}) }, expires_at: new Date(Date.now() + 300_000).toISOString() }, 201);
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
      operationRan = { command: body.command, args: body.args ?? [], options: body.options ?? {} };
      if (sample.ansibleStarts(body.command)) {
        ansibleGoing = { full: sample.ansibleStart(ansible, body.command, body.args, body.options), started: Date.now() };
        ansibleAdvance();
      }
      return json({ id: "op-preview", status: "running", events: [] }, 202);
    }
    case "GET /operations":
      ansibleAdvance();
      return json(ansibleGoing ? [{ id: "op-preview", mode: "run", status: "running", ...operationRan }] : []);
    case "DELETE /operations/op-preview":
      if (!ansibleGoing) return fail(409, "not_running");
      ansibleGoing.stopping ??= Date.now();
      return json({ id: "op-preview", mode: "run", status: "running" }, 202);
    case "GET /operations/op-preview": {
      if (sample.ansibleStarts(operationRan.command)) {
        ansibleAdvance();
        const run = ansible.runs?.[0];
        return json({ id: "op-preview", events: [], ...(ansibleGoing ? { status: "running" } : { status: "succeeded", exit_code: 0, result: { ok: true, data: { id: run?.id } } }) });
      }
      const done = Date.now() - operationStarted > 2000;
      if (done && operationRan.command.join(" ") === "proxmox image template") {
        const stopped = operationRan.options.name === "parado";
        return json({ id: "op-preview", status: stopped ? "failed" : "succeeded", exit_code: stopped ? 5 : 0, events: [], result: stopped ? { ok: false, data: sample.proxmoxTemplateStopped(), error: { code: 5, message: "The template stopped." } } : { ok: true, data: sample.proxmoxTemplateMade() } });
      }
      if (done && operationRan.command[0] === "ansible") return json({ id: "op-preview", events: [], ...sample.ansibleOutcome(ansible, operationRan.command, operationRan.args, operationRan.options) });
      const events = [{ seq: 1, at: new Date(operationStarted).toISOString(), event: { item: "check", action: "run", status: "ok" } }];
      return json(done ? { id: "op-preview", status: "succeeded", exit_code: 0, events, result: { ok: true, data: { results: [{ id: "check", status: "ok" }, { id: "apply", status: "ok" }] } } } : { id: "op-preview", status: "running", events });
    }
    default: {
      ansibleAdvance();
      const automation = sample.ansibleRoute(ansible, request.method, url.pathname, url.searchParams, body);
      if (automation) return automation.status < 400 ? json(automation.data, automation.status) : json({ ok: false, error: { code: automation.code, message: automation.message, details: automation.details } }, automation.status);
      if (route.startsWith("GET /bundles/")) {
        const id = decodeURIComponent(route.slice("GET /bundles/".length));
        const all = sample.bundles();
        const found = all.bundles.find((b) => b.id === id);
        return found ? json({ system: all.system, bundle: found }) : fail(404, "not_found");
      }
      if (route.startsWith("GET /inventory/")) {
        const id = decodeURIComponent(route.slice("GET /inventory/".length));
        const key = id === "bat" || id === "build-deps" || id === "php" ? id : "composer";
        return json({ system: "debian", item: sample.itemInfo(key) });
      }
      // Spec 0090: the detail of any guest of the sample, so the screen opens in the preview.
      const guest = /^GET \/proxmox\/[^/]+\/guests\/(\d+)$/.exec(route);
      // Spec 0097: the VM 110 has no cloud-init drive and the 120 has changes that are not in its image. Spec 0104: the 100 has files of its own, one of them missing.
      if (guest) {
        const vmid = Number(guest[1]);
        const known = sample.proxmoxConnection().guests.find((entry) => entry.vmid === vmid) ?? { vmid };
        const cloudInit = vmid === 110 ? sample.proxmoxCloudInitNoDrive() : sample.proxmoxCloudInit(vmid === 120 ? { pending: ["user", "sshKeys", "network:net0"] } : vmid === 100 ? { custom: "user=local:snippets/base-user.yaml,network=local:snippets/rede.yaml", customFiles: { user: { volume: "local:snippets/base-user.yaml", exists: true }, network: { volume: "local:snippets/rede.yaml", exists: false }, meta: null, vendor: null } } : {});
        const data = sample.proxmoxGuest({ ...known, cloudInit: "type" in known && known.type === "lxc" ? null : cloudInit });
        // Spec 0098: the VM 110 has no serial port and the 120 is of a connection without an address.
        if (vmid === 110 || vmid === 120) data.guest.console = sample.proxmoxConsole(data.guest, vmid === 110 ? { serial: false } : { address: false });
        return json(data);
      }
      const dump = /^GET \/proxmox\/[^/]+\/guests\/(\d+)\/cloudinit-dump$/.exec(route);
      if (dump) return json(sample.proxmoxCloudInitDump((url.searchParams.get("type") ?? "user") as "user" | "network" | "meta", Number(dump[1])));
      // Spec 0091: the snapshots of any guest of the sample.
      if (/^GET \/proxmox\/[^/]+\/guests\/[^/]+\/snapshots$/.test(route)) return json(sample.proxmoxSnapshots(empty ? { snapshots: [] } : {}));
      // Spec 0092: the backups of the server, or only the ones of a guest.
      if (/^GET \/proxmox\/[^/]+\/backups$/.test(route)) {
        const vmid = url.searchParams.get("vmid");
        const all = sample.proxmoxBackups(empty ? { backups: [] } : {});
        return json({ ...all, backups: all.backups.filter((backup) => vmid === null || String(backup.vmid) === vmid) });
      }
      // Spec 0095: the catalog of templates of a node; empty, it was never read.
      if (/^GET \/proxmox\/[^/]+\/image-catalog$/.test(route)) return json(sample.proxmoxCatalog({ node: url.searchParams.get("node") ?? "pve1", ...(empty ? { total: 0, templates: [] } : {}) }));
      // Spec 0107: the history of use, the top consumers and the forecast.
      const history = sample.PVE_METRICS_ROUTE.exec(route.replace(/^GET /, ""));
      if (history && route.startsWith("GET ")) {
        const found = sample.proxmoxMetricsRead(metricsSample(), history[2]!, url.searchParams, decodeURIComponent(history[1]!));
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0106: one node of the server.
      const ofNode = sample.PVE_NODE_ROUTE.exec(route.replace(/^GET /, ""));
      if (ofNode && route.startsWith("GET ")) {
        const name = decodeURIComponent(ofNode[2]!);
        if (name === "pve2") return json({ ok: false, error: { code: "proxmox_error", message: "unreachable", details: { kind: "unreachable" } } }, 502);
        const found = ["pve1", "pve3"].includes(name) ? sample.proxmoxNodeRead(nodeSample(name), ofNode[3]!, url.searchParams, decodeURIComponent(ofNode[1]!)) : undefined;
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0105: the disks and the pools of the server.
      const disks = sample.PVE_DISKS_ROUTE.exec(route.replace(/^GET /, ""));
      if (disks && route.startsWith("GET ")) {
        const found = sample.proxmoxDisksRead(disksSample(), disks[2]!, url.searchParams, decodeURIComponent(disks[1]!));
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0094: the images and the bridges of a node.
      const creation = /^GET \/proxmox\/[^/]+\/(images|bridges)$/.exec(route);
      if (creation) {
        const node = url.searchParams.get("node");
        const kind = url.searchParams.get("kind");
        const here = (entry: { node: string }) => node === null || entry.node === node;
        const { bridges, ...network } = sample.proxmoxBridges();
        if (creation[1] === "bridges") return json({ ...network, bridges: bridges.filter(here) });
        const all = sample.proxmoxImages({ images: files.images });
        return json({ ...all, images: all.images.filter((image) => here(image) && (kind === null || image.kind === kind)) });
      }
      // Spec 0104: where a file may go, the files of cloud-init and the upload of an image.
      const filed = sample.PVE_FILES_ROUTE.exec(url.pathname);
      if (filed) {
        if (filed[2] === "images/upload" && url.searchParams.get("dry_run") !== "true") {
          await drain(request);
          return json({ id: "op-preview", status: "succeeded", result: { ok: true, data: { changed: true, volume: url.searchParams.get("filename") } } }, 201);
        }
        const answer = sample.proxmoxFilesRoute(files, request.method, filed[2]!, url.searchParams, body, decodeURIComponent(filed[1]!));
        return answer.code ? json({ ok: false, error: { code: answer.code, message: answer.code, details: answer.details } }, answer.status) : json(answer.data, answer.status);
      }
      // Spec 0102: the lists of the firewall of a level, one group or IP set, and the log.
      const firewall = /^GET \/proxmox\/([^/]+)\/firewall\/([a-z]+)(?:\/([^/]+))?$/.exec(route);
      if (firewall) {
        const found = sample.proxmoxFirewallRead(empty ? sample.proxmoxFirewallEmpty() : sample.proxmoxFirewall(), firewall[2]!, firewall[3] === undefined ? undefined : decodeURIComponent(firewall[3]), url.searchParams, decodeURIComponent(firewall[1]!));
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0103: the cluster and the high availability; `--empty` is a server alone.
      const clustered = /^GET \/proxmox\/([^/]+)\/((?:cluster|ha)\/[a-z-]+)$/.exec(route);
      if (clustered) {
        const found = sample.proxmoxClusterRead(clusterSample(), clustered[2]!, decodeURIComponent(clustered[1]!));
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0101: the lists of the access, one user or role, and the two routes of a creation.
      const access = /^(GET|POST) \/proxmox\/([^/]+)\/access\/([a-z]+)(?:\/([^/]+))?$/.exec(route);
      if (access) {
        if (access[1] === "POST") return json(access[3] === "users" ? sample.proxmoxUserCreated(body as Parameters<typeof sample.proxmoxUserCreated>[0]) : sample.proxmoxTokenCreated(body as Parameters<typeof sample.proxmoxTokenCreated>[0]), body.dry_run ? 200 : 201);
        if (access[3] === "permissions") {
          const held = sample.proxmoxEffective(sample.proxmoxAccess(), url.searchParams.get("subject") ?? "", url.searchParams.get("path"), decodeURIComponent(access[2]!));
          return held ? json(held) : fail(404, "not_found");
        }
        const found = sample.proxmoxAccessRead(empty ? sample.proxmoxAccessEmpty() : sample.proxmoxAccess(), access[3]!, access[4] === undefined ? undefined : decodeURIComponent(access[4]), decodeURIComponent(access[2]!));
        return found ? json(found) : fail(404, "not_found");
      }
      // Spec 0100: the defined storages, one with what uses it, and the two routes that take the password.
      const storages = /^(GET|POST|PUT) \/proxmox\/[^/]+\/storages(?:\/([^/]+?)(\/secret)?)?$/.exec(route);
      if (storages) {
        const name = storages[2] === undefined ? undefined : decodeURIComponent(storages[2]);
        if (storages[1] === "POST") return json(sample.proxmoxStorageCreated(body as Parameters<typeof sample.proxmoxStorageCreated>[0]), body.dry_run ? 200 : 201);
        if (storages[1] === "PUT") return json({ connection: "casa", storage: name, changed: true, password: "changed" });
        const all = sample.proxmoxStorages(empty ? { storages: [] } : {});
        if (name === undefined) return json(all);
        const row = all.storages.find((entry) => entry.name === name);
        return row ? json(sample.proxmoxStorage(row)) : fail(404, "not_found");
      }
      // Spec 0099: the network of the nodes, or one interface with what uses it.
      const network = /^GET \/proxmox\/[^/]+\/network(?:\/([^/]+))?$/.exec(route);
      if (network) {
        const all = sample.proxmoxNetwork(empty ? { interfaces: [] } : {});
        if (network[1] === undefined) return json(all);
        const name = decodeURIComponent(network[1]);
        const row = all.interfaces.find((entry) => entry.name === name && entry.node === url.searchParams.get("node"));
        return row ? json(sample.proxmoxInterface(row)) : fail(404, "not_found");
      }
      // Spec 0093: the backup jobs, one of them with its machines, and the machines in none.
      const jobs = /^GET \/proxmox\/[^/]+\/backup-jobs(?:\/([^/]+))?$/.exec(route);
      if (jobs) {
        const all = sample.proxmoxJobs(empty ? { jobs: [] } : {});
        if (jobs[1] === undefined) return json(all);
        if (jobs[1] === "uncovered") return json(sample.proxmoxUncovered());
        const job = all.jobs.find((entry) => entry.id === decodeURIComponent(jobs[1]!));
        return job ? json(sample.proxmoxJob(job)) : fail(404, "not_found");
      }
      return fail(404, "not_found");
    }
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
