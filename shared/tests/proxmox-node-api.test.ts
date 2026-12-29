/**
 * HTTP API of a Proxmox node: the reads of its state, services, updates, DNS,
 * time, certificates, log and tasks, the operations with their protections, the
 * OpenAPI document and the refusals (spec 0106, AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["dns set", "power reboot", "power shutdown", "service reload", "service restart", "service start", "service stop", "time set", "update refresh"];
const ESSENTIAL = ["pveproxy", "pvedaemon", "pve-cluster", "corosync", "sshd"];
const NODE = { node: "pve1" };
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const DAY = 86_400;

type Row = Record<string, any>;
const upid = (type: string, id = "", node = "pve1") => `UPID:${node}:0001A2B3:0C0D0E0F:676E9A00:${type}:${id}:root@pam:`;
const FAILED = upid("vzdump", "100");
const DETAIL = `tasks/detail?upid=${encodeURIComponent(FAILED)}`;
const service = (name: string, state = "running"): Row => ({ service: name, name, desc: `The ${name}`, state, "active-state": state === "running" ? "active" : "inactive", "unit-state": "enabled" });

/** The node of proxmox-node.test.ts and the cluster of proxmox-node-write.test.ts, smaller: pve3 may be turned off, and pve4 is offline and has no vote. */
function cluster() {
  const self = {
    online: { pve1: 1, pve2: 1, pve3: 1, pve4: 0 } as Record<string, number>,
    services: ["chrony", ...ESSENTIAL].map((s) => service(s)) as Row[],
    journal: ["Dec 27 11:58:00 pve1 pveproxy[10]: worker started", "Dec 27 11:58:30 pve1 sudo[11]: root : COMMAND=/bin/x --password hunter2", "Dec 27 11:59:00 pve1 chronyd[12]: Selected source"] as string[],
    taskLog: ["INFO: starting", "export PASSWORD=hunter2", "TASK ERROR: job errors"] as string[],
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Row }>,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map((c) => [c.line, c.form]),
    form: (line: string) => self.calls.findLast((c) => c.line === line)?.form,
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method === "PUT") return ok(null);
      if (method === "POST") return ok(path.endsWith("/status") ? null : upid("srvrestart", "chrony"));
      const names = Object.keys(self.online);
      const voters = names.filter((n) => n !== "pve4");
      if (path === "/nodes") return ok(names.map((node) => ({ node, status: self.online[node] ? "online" : "offline" })));
      if (path === "/cluster/status") return ok([{ type: "cluster", name: "casa", quorate: 1, nodes: 3 }, ...voters.map((name, i) => ({ type: "node", name, nodeid: i + 1, ip: `192.0.2.1${i}`, local: name === "pve1" ? 1 : 0, online: self.online[name] }))]);
      if (path === "/cluster/config/nodes") return ok(voters.map((name, i) => ({ name, nodeid: i + 1, quorum_votes: "1", ring0_addr: `192.0.2.1${i}` })));
      if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }, { vmid: 200, type: "qemu", name: "other", status: "running", node: "pve2" }]);
      if (path === "/cluster/options") return ok({ mac_prefix: "BC:24:11" });
      if (path === "/cluster/ha/resources" || path === "/cluster/ha/status/current") return ok([]);
      if (path === "/access/permissions") return ok({ [form.path]: { "VM.Audit": 1 } });
      switch (path.replace("/nodes/pve1/", "")) {
        case "status": return ok({
          pveversion: "pve-manager/8.3.2/3e76eec21c4a14a7", uptime: "90061", cpu: 0.25, loadavg: ["0.50", "0.40", "0.30"], kversion: "Linux 6.8.12-4-pve #1 SMP", "current-kernel": { release: "6.8.12-4-pve" }, "boot-info": { mode: "efi", secureboot: 1 },
          cpuinfo: { model: "AMD EPYC", sockets: 1, cores: 8, cpus: "16" }, memory: { used: 4000, total: 16000 }, swap: { used: 0, total: 8000 }, rootfs: { used: 30, total: 100 },
        });
        case "apt/versions": return ok([{ Package: "proxmox-kernel-6.8.12-10-pve-signed", CurrentState: "Installed" }]);
        case "subscription": return ok({ status: "notfound", message: "There is no subscription key", serverid: "SERVER-ID-1", key: "pve2c-secretkey" });
        case "apt/repositories": return ok({ files: [{ path: "/etc/apt/sources.list.d/pve-enterprise.list", repositories: [{ Types: ["deb"], URIs: ["https://bob:hunter2@enterprise.proxmox.com/debian/pve"], Suites: ["bookworm"], Components: ["pve-enterprise"], Enabled: 1 }] }], errors: [] });
        case "services": return ok(self.services);
        case "apt/update": return ok([{ Package: "pve-manager", Title: "Proxmox VE", OldVersion: "8.3.2", Version: "8.3.3", Origin: "Proxmox" }, { Package: "proxmox-kernel-6.8", OldVersion: "6.8.12-4", Version: "6.8.12-11", Origin: "Proxmox" }]);
        case "apt/changelog": return ok("pve-manager (8.3.3) bookworm; urgency=medium\n\n  * fix the thing\n");
        case "dns": return ok({ dns1: "192.0.2.53", dns2: "192.0.2.54", search: "casa.lan" });
        case "time": return ok({ timezone: "UTC", time: EPOCH, localtime: EPOCH });
        case "certificates/info": return ok([{ filename: "pve-ssl.pem", issuer: "/CN=Proxmox CA", subject: "/CN=pve1", san: ["pve1"], notbefore: EPOCH - DAY, notafter: EPOCH + 10 * DAY, fingerprint: "CC:DD" }]);
        case "journal": return ok(form.lastentries ? self.journal.slice(-Number(form.lastentries)) : self.journal);
        case "tasks": return ok(form.typefilter === "aptupdate" ? [{ upid: upid("aptupdate"), node: "pve1", type: "aptupdate", id: "", user: "root@pam", starttime: EPOCH - 3600, endtime: EPOCH - 3500, status: "OK" }] : [{ upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, endtime: EPOCH - 540, status: "job errors, password=hunter2" }]);
        case `tasks/${FAILED}/status`: return ok({ upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, endtime: EPOCH - 540, status: "stopped", exitstatus: "job errors" });
        case `tasks/${FAILED}/log`: return ok(self.taskLog.map((t, i) => ({ n: i + 1, t })));
      }
      if (/\/tasks\/UPID[^/]*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: "OK" });
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return ok({ digest: "x" });
      return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
    },
  };
  return self;
}

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
let down = false;

const pve: ProxmoxDeps = {
  now: () => NOW,
  fetch: async (raw, init) => {
    if (down) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const { pathname, search } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  },
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, ...pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
/** `action` is the words after `proxmox node`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "node", ...action.split(" ")], args, options: { connection: "casa", ...options }, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, { auth, connection = "casa", node = "pve1" }: { auth?: "none"; connection?: string; node?: string } = {}) => fx.call("GET", `/api/v1/proxmox/${connection}/nodes/${node}/${path}`, auth ? { auth } : {});
const command = async (...argv: string[]) => (await runCommand(["proxmox", "node", ...argv, "--connection", "casa"])).data as Row;

/** Plans an operation and, unless the plan is refused, runs it; returns it when it ends. */
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect(planned.status, planned.text).toBe(201);
  if (planned.json.data.status !== "planned") return planned.json.data;
  const run = await operate(action, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

/** The operation ends as failed with the reason, and nothing was sent. */
async function refused(action: string, args: string[], options: Record<string, unknown>, ...reasons: string[]) {
  const ended = await execute(action, args, options);
  expect([ended.status, ended.exit_code ?? ExitCode.USAGE], `${action} ${JSON.stringify(ended)}`).toEqual(["failed", ExitCode.USAGE]);
  for (const reason of reasons) expect(ended.result.error.message, action).toContain(reason);
  expect(server.sent(), action).toEqual([]);
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  down = false;
  Object.assign(proxmoxDeps, pve);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

/** Each read with the command that answers the same and its parameters. */
const READS: Array<[string, string[], string[]]> = [
  ["status", ["show", "pve1"], []],
  ["services", ["service", "list", "pve1"], []],
  ["updates", ["update", "list", "pve1"], ["plan"]],
  ["updates/changelog?package=pve-manager", ["update", "changelog", "pve-manager", "--node", "pve1"], ["package"]],
  ["dns", ["dns", "show", "pve1"], []],
  ["time", ["time", "show", "pve1"], []],
  ["certificates", ["certificate", "list", "pve1"], []],
  ["log", ["log", "pve1"], ["lines", "service", "since"]],
  ["tasks", ["task", "list", "pve1"], ["errors", "limit", "since", "type", "user", "vmid"]],
  [DETAIL, ["task", "show", FAILED], ["lines", "upid"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(...argv));
    }
    expect((await read("status")).json.data).toMatchObject({ connection: "casa", node: { name: "pve1", version: "8.3.2", rebootPending: true, subscription: { status: "notfound" } } });
    expect((await read("services")).json.data).toMatchObject({ node: "pve1", services: [{ name: "chrony", essential: false }, { essential: true }, {}, {}, {}, {}] });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 plan adds the guide of the command to the updates, and is never a write", async () => {
    await start();
    const list = (await read("updates")).json.data;
    expect(list).not.toHaveProperty("guide");
    expect((await read("updates?plan=false")).json.data).toEqual(list);
    const planned = (await read("updates?plan=true")).json.data;
    expect(planned).toEqual({ ...list, guide: (await command("update", "plan", "pve1")).guide });
    expect(planned.guide).toMatchObject({ kernel: "6.8.12-11", reboot: true, command: "apt update && apt dist-upgrade", guests: [{ vmid: 100, name: "web" }] });
    expect(server.sent()).toEqual([]);
    const reply = await operate("update plan", ["pve1"]);
    expect([reply.status, reply.json.error?.code]).toEqual([403, "command_not_allowed"]);
  });

  // SPECSFY: AC-012
  test("AC-012 the filters work as the options of the commands", async () => {
    await start();
    for (const [path, argv] of [
      ["log?lines=2", ["log", "pve1", "--lines", "2"]], ["log?since=2h&service=pveproxy", ["log", "pve1", "--since", "2h", "--service", "pveproxy"]], ["log?service=chrony", ["log", "pve1", "--service", "chrony"]],
      ["tasks?errors=true&limit=20", ["task", "list", "pve1", "--errors", "--limit", "20"]], ["tasks?type=vzdump&user=root&since=1d&vmid=100", ["task", "list", "pve1", "--type", "vzdump", "--user", "root", "--since", "1d", "--vmid", "100"]],
      [`${DETAIL}&lines=1`, ["task", "show", FAILED, "--lines", "1"]],
    ] as Array<[string, string[]]>) expect((await read(path)).json.data, path).toEqual(await command(...argv));
    expect((await read("log?lines=2")).json.data.log).toMatchObject({ lines: { length: 2 }, truncated: false });
    expect((await read("log?service=chrony")).json.data.log.lines).toEqual([server.journal[2]]);
    await read("tasks?errors=true&limit=20&vmid=100");
    expect(server.form("GET /nodes/pve1/tasks")).toMatchObject({ statusfilter: "error,unknown", source: "archive", limit: "20", vmid: "100" });
    await read("tasks?errors=false");
    expect(server.form("GET /nodes/pve1/tasks")).toEqual({ limit: "50", source: "all" });
    await read("log?since=2h");
    expect(server.form("GET /nodes/pve1/journal")).toEqual({ since: String(EPOCH - 7200) });
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    const bodies: Array<[string, string[], any]> = [];
    for (const [path, , params] of READS) bodies.push([path.split("?")[0]!, params, (await read(path === "updates" ? "updates?plan=true" : path)).json.data]);
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      const own = schema.anyOf?.find((s: any) => s.type === (Array.isArray(data) ? "array" : "object")) ?? schema;
      if (Array.isArray(data)) {
        for (const item of data) if (typeof item === "object") compare(own.items, item, `${at}[]`);
        return;
      }
      expect(Object.keys(own.properties).sort(), at).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(own.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const doc = openApiDocument(edition);
      const at = (path: string) => (doc.paths as Record<string, any>)[`/api/v1/proxmox/{connection}/nodes/{node}/${path}`].get;
      for (const [path, params, body] of bodies) {
        expect(at(path).summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(at(path).responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        expect(at(path).parameters.map((p: Row) => p.name).sort(), path).toEqual(["connection", "node", ...params].sort());
        for (const p of at(path).parameters) if (!["connection", "node"].includes(p.name)) expect(p.description, `${path} ${p.name}`).toBeTruthy();
        compare(at(path).responses["200"].content["application/json"].schema.properties.data, body, path);
      }
      const described = bodies.map(([path]) => at(path).description).join("\n");
      for (const name of OPERATIONS) expect(described, name).toContain(`proxmox node ${name}`);
      for (const text of ["`allow-essential`", "`server`", "`search`", "`timezone`", "`confirm-name`", "`allow-quorum-loss`", "Sys.Audit", "Sys.Modify", "Sys.Syslog", "Sys.PowerMgmt", "5000"]) expect(described).toContain(text);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("/proxmox/") && p.includes("/nodes/")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the nine writes, each one with a real plan, and no read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "node" && e.path[2] !== "guests");
      expect(entries.map((e) => e.path.slice(2).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
      const having = (option: string) => entries.filter((e) => e.options.includes(option)).map((e) => e.path.slice(2).join(" ")).sort();
      expect(having("--confirm-name")).toEqual(["power reboot", "power shutdown"]);
      expect(having("--allow-quorum-loss")).toEqual(["power reboot", "power shutdown"]);
    }
    await start();
    for (const action of ["show", "service list", "update list", "update changelog", "update plan", "dns show", "time show", "certificate list", "log", "task list", "task show"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    const act = (action: string): unknown => [`POST /nodes/pve1/services/chrony/${action}`, {}];
    for (const [action, args, options, write] of [
      ["service restart", ["chrony"], NODE, act("restart")], ["service reload", ["chrony"], NODE, act("reload")], ["service stop", ["chrony"], NODE, act("stop")],
      ["service restart", ["pveproxy"], { ...NODE, "allow-essential": true }, ["POST /nodes/pve1/services/pveproxy/restart", {}]],
      ["update refresh", ["pve1"], {}, ["POST /nodes/pve1/apt/update", {}]],
      ["dns set", ["pve1"], { server: ["1.1.1.1", "9.9.9.9"], search: "example.lan" }, ["PUT /nodes/pve1/dns", { search: "example.lan", dns1: "1.1.1.1", dns2: "9.9.9.9" }]],
      ["dns set", ["pve1"], { server: "1.1.1.1" }, ["PUT /nodes/pve1/dns", { search: "casa.lan", dns1: "1.1.1.1" }]],
      ["time set", ["pve1"], { timezone: "America/Sao_Paulo" }, ["PUT /nodes/pve1/time", { timezone: "America/Sao_Paulo" }]],
      ["power reboot", ["pve1"], { "confirm-name": "pve1" }, ["POST /nodes/pve1/status", { command: "reboot" }]],
      ["power shutdown", ["pve1"], { "confirm-name": "pve1" }, ["POST /nodes/pve1/status", { command: "shutdown" }]],
    ] as Array<[string, string[], Record<string, unknown>, unknown]>) {
      server = cluster();
      const planned = await operate(action, args, options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true, plan: { node: "pve1" } });
      expect(server.sent(), action).toEqual([]);
      const done = await execute(action, args, options);
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(server.sent(), action).toEqual([write as never]);
    }
    server = cluster();
    Object.assign(server.services[0]!, service("chrony", "dead"));
    expect((await execute("service start", ["chrony"], NODE)).status).toBe("succeeded");
    expect(server.sent()).toEqual([["POST /nodes/pve1/services/chrony/start", {}]]);
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 stopping an essential service ends as failed with any field, and the others need allow-essential", async () => {
    await start("server", realCommand);
    for (const name of ESSENTIAL) for (const more of [{}, { "allow-essential": true }]) await refused("service stop", [name], { ...NODE, ...more }, `never stops ${name}`);
    for (const action of ["service restart", "service reload"]) {
      const planned = await operate(action, ["pveproxy"], NODE, { dry_run: true });
      expect(planned.json.data.plan.data.plan.refusal, planned.text).toContain("--allow-essential");
      await refused(action, ["pveproxy"], NODE, "--allow-essential");
    }
    for (const field of ["confirm-name", "force", "confirm"]) {
      const reply = await operate("service stop", ["pveproxy"], { ...NODE, [field]: "pveproxy" });
      expect([reply.status, reply.json.error?.code], field).toEqual([400, "unknown_option"]);
    }
    expect(server.sent()).toEqual([]);
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 the power without the name of the node, or with another, ends as failed with the reason", async () => {
    await start("server", realCommand);
    for (const action of ["power reboot", "power shutdown"]) {
      const planned = await operate(action, ["pve1"], {}, { dry_run: true });
      expect(planned.json.data.plan.data.plan, planned.text).toMatchObject({ guests: [{ vmid: 100, name: "web" }], quorum: { kept: true, after: 2, needed: 2 }, throughNode: true, refusal: null });
      for (const name of [undefined, "pve2", "PVE1"]) await refused(action, ["pve1"], { "confirm-name": name }, "--confirm-name pve1");
      // A flag is not a name typed again.
      await refused(action, ["pve1"], { "confirm-name": true }, "--confirm-name requires a value");
    }
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 losing the quorum needs allow-quorum-loss besides the name", async () => {
    await start("server", realCommand);
    server.online.pve3 = 0;
    const planned = await operate("power reboot", ["pve1"], {}, { dry_run: true });
    expect(planned.json.data.plan.data.plan, planned.text).toMatchObject({ quorum: { kept: false, after: 1, needed: 2 }, refusal: expect.stringContaining("--allow-quorum-loss") });
    await refused("power reboot", ["pve1"], { "confirm-name": "pve1" }, "without quorum", "--allow-quorum-loss");
    await refused("power reboot", ["pve1"], { "allow-quorum-loss": true }, "--confirm-name pve1");
    expect((await execute("power reboot", ["pve1"], { "confirm-name": "pve1", "allow-quorum-loss": true })).status).toBe("succeeded");
    expect(server.sent()).toEqual([["POST /nodes/pve1/status", { command: "reboot" }]]);
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 an invalid value ends as failed, and a list of servers that is not one is 400", async () => {
    await start("server", realCommand);
    await refused("dns set", ["pve1"], { server: ["1.1.1.1", "dns.example"] }, "dns.example");
    await refused("dns set", ["pve1"], { server: ["1.1.1.1", "1.0.0.1", "9.9.9.9", "8.8.8.8"] }, "three DNS servers");
    await refused("dns set", ["pve1"], {}, "Nothing to change");
    await refused("time set", ["pve1"], { timezone: "America/Sao_Paul" }, "Unknown time zone");
    for (const server of [[], [""], [null], true]) {
      const reply = await operate("dns set", ["pve1"], { server });
      expect([reply.status, reply.json.error?.code], JSON.stringify(server)).toEqual([400, "invalid_argument"]);
    }
  }, 60_000);
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    const replies = [await operate("power reboot", ["pve1"], {}, {}, "none"), await operate("service stop", ["chrony"], {}, {}, "none")];
    for (const [path] of READS) replies.push(await read(path, { auth: "none" }));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 a connection, a node or a package that does not exist is 404", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, { connection: "sumiu" });
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const [path] of READS) {
      const reply = await read(path.replace("UPID%3Apve1", "UPID%3Apve9"), { node: "pve9" });
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, "not_found"]);
      expect(reply.json.error.message, path).toContain("pve1");
    }
    const reply = await read("updates/changelog?package=nada");
    expect([reply.status, reply.json.error?.code]).toEqual([404, "not_found"]);
  });

  // SPECSFY: AC-014
  test("AC-014 a value that is missing or invalid is 400 with its field, before any request", async () => {
    await start();
    for (const [path, field] of [
      ["log?lines=5001", "lines"], ["log?lines=0", "lines"], ["log?lines=x", "lines"], ["log?since=ontem", "since"], ["log?service=a%20b", "service"],
      ["tasks/detail", "upid"], ["tasks/detail?upid=", "upid"], ["tasks/detail?upid=UPID:x", "upid"], [`${DETAIL}&lines=5001`, "lines"], [`tasks/detail?upid=${encodeURIComponent(upid("vzdump", "100", "pve2"))}`, "upid"],
      ["tasks?limit=501", "limit"], ["tasks?errors=talvez", "errors"], ["tasks?vmid=x", "vmid"], ["tasks?since=1w", "since"], ["tasks?type=a%20b", "type"], ["tasks?user=a%20b", "user"],
      ["updates/changelog", "package"], ["updates/changelog?package=", "package"], ["updates?plan=talvez", "plan"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
      expect(reply.json.error.message, path).not.toContain("--");
    }
    // A field that the read does not have is refused, not left out.
    for (const path of ["status?lines=1", "log?follow=true", "tasks?lines=1", "dns?server=1.1.1.1"]) expect((await read(path)).status, path).toBe(400);
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 the lines come masked and limited, the last ones, and are in no operation", async () => {
    await start();
    server.journal = Array.from({ length: 300 }, (_, i) => `Dec 27 11:58:00 pve1 app[1]: line ${i} token=abc${i}`);
    const { log } = (await read("log")).json.data;
    expect([log.lines.length, log.lines.at(-1)]).toEqual([100, "Dec 27 11:58:00 pve1 app[1]: line 299 token=***"]);
    server.taskLog = Array.from({ length: 300 }, (_, i) => `line ${i} password=hunter2`);
    const { task } = (await read(DETAIL)).json.data;
    expect([task.log.lines.length, task.log.total, task.log.lines.at(-1)]).toEqual([100, 300, "line 299 password=***"]);
    const all = [log, task, (await read("tasks")).json, (await read("status")).json].map((data) => JSON.stringify(data)).join("");
    for (const secret of ["hunter2", "abc299", "pve2c-secretkey", "SERVER-ID-1"]) expect(all).not.toContain(secret);
    expect(fx.db.query("SELECT * FROM operations").all()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a permission that is missing is 403 with the privilege", async () => {
    await start();
    for (const [path, route, privilege] of [["log", "journal", "Sys.Syslog on /nodes/pve1"], ["services", "services", "Sys.Audit on /nodes/pve1"], ["updates/changelog?package=pve-manager", "apt/changelog", "Sys.Modify on /nodes/pve1"]] as const) {
      server.fail = { [`GET /nodes/pve1/${route}`]: { status: 403, message: "Permission check failed" } };
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(403);
      expect(reply.json.error.message).toContain(privilege);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a server or a node that does not answer is 502 with the kind of the failure", async () => {
    await start();
    const offline = await read("status", { node: "pve4" });
    expect([offline.status, offline.json.error.code], offline.text).toEqual([502, "unreachable"]);
    down = true;
    for (const [path] of READS) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.kind], `${path} ${reply.text}`).toEqual([502, "unreachable", "unreachable"]);
    }
  });
});
