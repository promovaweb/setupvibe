/**
 * Administration of a Proxmox node in the MCP: the reads, with the logs as
 * their last lines, the actions, by default only planned, the power and the
 * essential services, which are left to a person, the editions and the parity
 * (spec 0106, AC-015 to AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const READ = "proxmox_node";
const ACTION = "proxmox_node_action";
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
const ESSENTIAL = ["pveproxy", "pvedaemon", "pve-cluster", "corosync", "sshd"];
const NODE = { node: "pve1" };
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const DAY = 86_400;

/** Each read command with its route. */
const READ_COMMANDS = {
  show: "status", "service list": "services", "update list": "updates", "update plan": "updates", "update changelog": "updates/changelog", "dns show": "dns", "time show": "time",
  "certificate list": "certificates", log: "log", "task list": "tasks", "task show": "tasks/detail",
};
const POWER = ["power reboot", "power shutdown"];
const OPERATIONS = ["service start", "service stop", "service restart", "service reload", "update refresh", "dns set", "time set", ...POWER];

const RESTART = { resource: "service", action: "restart", service: "chrony", ...NODE };
const REFRESH = { resource: "updates", action: "refresh", ...NODE };
const DNS = { resource: "dns", action: "set", server: ["1.1.1.1", "9.9.9.9"], search: "example.lan", ...NODE };
const TIME = { resource: "time", action: "set", timezone: "America/Sao_Paulo", ...NODE };

type Row = Record<string, any>;
const upid = (type: string, id = "", node = "pve1") => `UPID:${node}:0001A2B3:0C0D0E0F:676E9A00:${type}:${id}:root@pam:`;
const FAILED = upid("vzdump", "100");

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let journal: string[];
let taskLog: string[];
let chrony: string;
let requests: Array<{ line: string; form: Row }>;
let calls: string[][];
let clients: Client[];
const sent = () => requests.filter((r) => !r.line.startsWith("GET")).map((r) => [r.line, r.form]);

/** Simulated node, as in proxmox-node-api.test.ts. */
function handle(method: string, path: string, form: Row): Response {
  requests.push({ line: `${method} ${path}`, form });
  const ok = (data: unknown) => Response.json({ data });
  if (method === "PUT") return ok(null);
  if (method === "POST") return ok(upid("srvrestart", "chrony"));
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
  if (path === "/access/permissions") return ok({ [form.path]: { "VM.Audit": 1 } });
  switch (path.replace("/nodes/pve1/", "")) {
    case "status": return ok({ pveversion: "pve-manager/8.3.2/3e76eec21c4a14a7", uptime: "90061", cpu: 0.25, loadavg: ["0.50"], "current-kernel": { release: "6.8.12-4-pve" }, memory: { used: 4000, total: 16000 }, swap: { used: 0, total: 8000 }, rootfs: { used: 30, total: 100 } });
    case "apt/versions": return ok([{ Package: "proxmox-kernel-6.8.12-10-pve-signed", CurrentState: "Installed" }]);
    case "subscription": return ok({ status: "notfound", key: "pve2c-secretkey" });
    case "apt/repositories": return ok({ files: [], errors: [] });
    case "services": return ok([["chrony", chrony], ...ESSENTIAL.map((s) => [s, "running"])].map(([name, state]) => ({ service: name, name, desc: `The ${name}`, state, "active-state": state === "running" ? "active" : "inactive", "unit-state": "enabled" })));
    case "apt/update": return ok([{ Package: "pve-manager", OldVersion: "8.3.2", Version: "8.3.3", Origin: "Proxmox" }]);
    case "apt/changelog": return ok("pve-manager (8.3.3) bookworm; urgency=medium\n\n  * fix the thing\n");
    case "dns": return ok({ dns1: "192.0.2.53", search: "casa.lan" });
    case "time": return ok({ timezone: "UTC", time: EPOCH, localtime: EPOCH });
    case "certificates/info": return ok([{ filename: "pve-ssl.pem", issuer: "/CN=Proxmox CA", subject: "/CN=pve1", san: ["pve1"], notbefore: EPOCH - DAY, notafter: EPOCH + 10 * DAY, fingerprint: "CC:DD" }]);
    case "journal": return ok(form.lastentries ? journal.slice(-Number(form.lastentries)) : journal);
    case "tasks": return ok(form.typefilter === "aptupdate" ? [] : [{ upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, endtime: EPOCH - 540, status: "job errors, password=hunter2" }]);
    case `tasks/${FAILED}/status`: return ok({ upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, status: "stopped", exitstatus: "job errors" });
    case `tasks/${FAILED}/log`: return ok(taskLog.map((t, i) => ({ n: i + 1, t })));
  }
  if (/\/tasks\/UPID[^/]*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: "OK" });
  return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (url: string, init: { method: string; body?: string }) => handle(init.method, decodeURIComponent(new URL(url).pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search)));
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, now: () => NOW, sleep: async () => {} })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory: the SDK checks each call against the schema, as over stdio. */
async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect())).callTool({ name, arguments: input })) as unknown as Reply;
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, { connection: "casa", ...input }, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-node-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  journal = ["Dec 27 11:58:00 pve1 pveproxy[10]: worker started", "Dec 27 11:58:30 pve1 sudo[11]: root : COMMAND=/bin/x --password hunter2", "Dec 27 11:59:00 pve1 chronyd[12]: Selected source"];
  taskLog = ["INFO: starting", "export PASSWORD=hunter2", "TASK ERROR: job errors"];
  chrony = "running";
  requests = [];
  calls = [];
  clients = [];
});
afterEach(async () => {
  for (const client of clients) await client.close();
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** Each read with the words of its command after `proxmox node`. */
const READS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "status", ...NODE }, ["show", "pve1"]], [{ resource: "services", ...NODE }, ["service", "list", "pve1"]], [{ resource: "updates", ...NODE }, ["update", "list", "pve1"]],
  [{ resource: "changelog", ...NODE, package: "pve-manager" }, ["update", "changelog", "pve-manager", "--node", "pve1"]], [{ resource: "plan", ...NODE }, ["update", "plan", "pve1"]],
  [{ resource: "dns", ...NODE }, ["dns", "show", "pve1"]], [{ resource: "time", ...NODE }, ["time", "show", "pve1"]], [{ resource: "certificates", ...NODE }, ["certificate", "list", "pve1"]],
  [{ resource: "log", ...NODE }, ["log", "pve1"]], [{ resource: "log", ...NODE, lines: 2, since: "2h", service: "pveproxy" }, ["log", "pve1", "--lines", "2", "--since", "2h", "--service", "pveproxy"]],
  [{ resource: "tasks", ...NODE }, ["task", "list", "pve1"]], [{ resource: "tasks", ...NODE, errors: true, type: "vzdump", user: "root@pam", since: "1d", limit: 20, vmid: 100 }, ["task", "list", "pve1", "--errors", "--type", "vzdump", "--user", "root@pam", "--since", "1d", "--limit", "20", "--vmid", "100"]],
  [{ resource: "task", upid: FAILED }, ["task", "show", FAILED]], [{ resource: "task", ...NODE, upid: FAILED, lines: 1 }, ["task", "show", FAILED, "--lines", "1"]],
];

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 112", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(54);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools).toHaveLength(112);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command, with every filter", async () => {
    const client = await connect();
    for (const [input, argv] of READS) {
      const data = succeeded(await call(READ, { connection: "casa", ...input }, client));
      const own = requests;
      requests = [];
      expect(data, JSON.stringify(input)).toEqual((await runCli(["server", "proxmox", "node", ...argv, "--connection", "casa"])).envelope!.data);
      // The same requests: no filter was lost on the way.
      expect(own, JSON.stringify(input)).toEqual(requests);
      requests = [];
    }
    expect(succeeded(await call(READ, { resource: "status", ...NODE }, client)).node).toMatchObject({ name: "pve1", version: "8.3.2", rebootPending: true });
    expect(succeeded(await call(READ, { resource: "plan", ...NODE }, client)).guide).toMatchObject({ command: "apt update && apt dist-upgrade", guests: [{ vmid: 100 }] });
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 a filter that the resource does not have, one it needs and a field out of the schema are refused", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { package: "pve-manager", upid: FAILED, lines: 10, since: "1h", service: "chrony", errors: false, type: "vzdump", user: "root@pam", limit: 10, vmid: 100 };
    for (const [resource, own, needed] of [
      ["status", [], []], ["services", [], []], ["updates", [], []], ["plan", [], []], ["dns", [], []], ["time", [], []], ["certificates", [], []],
      ["changelog", ["package"], ["package"]], ["log", ["lines", "since", "service"], []], ["tasks", ["errors", "type", "user", "since", "limit", "vmid"], []], ["task", ["upid", "lines"], ["upid"]],
    ] as Array<[string, string[], string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await call(READ, { resource, ...NODE, [field]: values[field] }, client), `${resource} does not take ${field}`);
      for (const field of needed) refusedBy(await call(READ, { resource, ...NODE }, client), `${resource} needs ${field}`);
      if (resource !== "task") refusedBy(await call(READ, { resource, ...Object.fromEntries(needed.map((f) => [f, values[f]])) }, client), `${resource} needs node`);
    }
    for (const [input, text] of [
      [{}, "resource"], [{ resource: "hosts", ...NODE }, "resource"], [{ resource: "status", node: "--json" }, "node"], [{ resource: "task", upid: "--json" }, "upid"], [{ resource: "changelog", ...NODE, package: "--json" }, "package"], [{ resource: "log", ...NODE, follow: true }, "follow"],
      [{ resource: "task", node: "pve2", upid: FAILED }, "pve1"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await call(READ, input, client), text);
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { connection: "casa", resource: "status", ...NODE }], [READ, { connection: "casa", resource: "log", ...NODE, lines: 2 }], [ACTION, { connection: "casa", ...DNS }], [ACTION, { connection: "casa", ...RESTART, ...REAL }]] as const;
    for (const [name, input] of inputs) succeeded(await call(name, input, stdio));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT * FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "node", "service", "restart"]]]);
    } finally {
      await fx.stop();
    }
  });
});

describe("actions with a plan", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run the answer is the plan and nothing is sent", async () => {
    const client = await connect();
    expect(succeeded(await action(RESTART, client))).toMatchObject({ dryRun: true, plan: { node: "pve1", action: "restart", service: { name: "chrony", state: "running", essential: false } } });
    expect(succeeded(await action(REFRESH, client))).toMatchObject({ dryRun: true, plan: { node: "pve1" } });
    expect(succeeded(await action(DNS, client))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "servers", current: "192.0.2.53", next: "1.1.1.1, 9.9.9.9" }, { field: "search", current: "casa.lan", next: "example.lan" }] } });
    expect(succeeded(await action(TIME, client))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "timezone", current: "UTC", next: "America/Sao_Paulo" }] } });
    // `confirm` alone does not run anything.
    for (const input of [RESTART, REFRESH, DNS, TIME]) expect(succeeded(await action({ ...input, confirm: true }, client))).toMatchObject({ dryRun: true });
    expect(new Set(calls.map((argv) => argv.at(-1)))).toEqual(new Set(["--dry-run"]));
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm each action runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line] of [
      [RESTART, ["POST /nodes/pve1/services/chrony/restart", {}]], [{ ...RESTART, action: "reload", timeout: 60 }, ["POST /nodes/pve1/services/chrony/reload", {}]], [{ ...RESTART, action: "stop" }, ["POST /nodes/pve1/services/chrony/stop", {}]],
      [{ ...REFRESH, timeout: 60 }, ["POST /nodes/pve1/apt/update", {}]],
      [DNS, ["PUT /nodes/pve1/dns", { search: "example.lan", dns1: "1.1.1.1", dns2: "9.9.9.9" }]], [{ ...DNS, server: undefined }, ["PUT /nodes/pve1/dns", { search: "example.lan", dns1: "192.0.2.53" }]],
      [TIME, ["PUT /nodes/pve1/time", { timezone: "America/Sao_Paulo" }]],
    ] as Array<[Record<string, unknown>, unknown]>) {
      requests = [];
      expect(succeeded(await action({ ...input, ...REAL }, client))).toMatchObject({ changed: true });
      expect(sent(), JSON.stringify(input)).toEqual([line as never]);
    }
    expect(calls.filter((argv) => argv.includes("--timeout"))).toHaveLength(2);
    chrony = "dead";
    requests = [];
    expect(succeeded(await action({ ...RESTART, action: "start", ...REAL }, client))).toMatchObject({ changed: true });
    expect(sent()).toEqual([["POST /nodes/pve1/services/chrony/start", {}]]);
  });

  // SPECSFY: AC-016
  test("AC-016 a field of another action is refused, not ignored, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { service: "chrony", server: ["1.1.1.1"], search: "example.lan", timezone: "UTC", timeout: 60 };
    for (const [resource, what, own] of [["service", "start", ["service", "timeout"]], ["service", "stop", ["service", "timeout"]], ["updates", "refresh", ["timeout"]], ["dns", "set", ["server", "search"]], ["time", "set", ["timezone"]]] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource, action: what, ...NODE, [field]: values[field] }, client), `${resource} ${what} does not take ${field}`);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "node", "resource", ...Object.keys(values)].sort());
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-016
  test("AC-016 the log and the task bring only the last lines, by time and number, with the secrets masked", async () => {
    const client = await connect();
    journal = Array.from({ length: 6000 }, (_, i) => `Dec 27 11:58:00 pve1 app[1]: line ${i} token=abc${i}`);
    taskLog = Array.from({ length: 300 }, (_, i) => `line ${i} password=hunter2`);
    const log = async (more: Row = {}) => succeeded(await call(READ, { resource: "log", ...NODE, ...more }, client)).log;
    const last = await log();
    expect([last.lines.length, last.lines.at(-1)]).toEqual([100, "Dec 27 11:58:00 pve1 app[1]: line 5999 token=***"]);
    expect((await log({ lines: 5000 })).lines).toHaveLength(5000);
    expect((await log({ since: "15m", lines: 3 })).lines.map((l: string) => l.match(/line (\d+)/)![1])).toEqual(["5997", "5998", "5999"]);
    expect(requests.findLast((r) => r.line.endsWith("/journal"))!.form).toEqual({ since: String(EPOCH - 900) });
    const { task } = succeeded(await call(READ, { resource: "task", upid: FAILED }, client));
    expect([task.log.lines.length, task.log.total, task.log.lines.at(-1)]).toEqual([100, 300, "line 299 password=***"]);
    expect(JSON.stringify([last, task, succeeded(await call(READ, { resource: "tasks", ...NODE }, client))])).not.toMatch(/hunter2|abc\d/);
    const before = calls.length;
    for (const input of [{ resource: "log", lines: 5001 }, { resource: "log", lines: 0 }, { resource: "task", upid: FAILED, lines: 5001 }]) refusedBy(await call(READ, { ...NODE, ...input }, client), "lines");
    refusedBy(await call(READ, { resource: "log", ...NODE, since: "ontem" }, client), "since");
    refusedBy(await call(READ, { resource: "tasks", ...NODE, limit: 501 }, client), "limit");
    expect(calls).toHaveLength(before);
  });
});

describe("limits, editions and parity", () => {
  // SPECSFY: AC-017
  test("AC-017 the power does not exist here and is left to a person, in the CLI, in the TUI or in the web", async () => {
    const client = await connect();
    for (const extra of [{}, REAL]) {
      for (const input of [{ resource: "power", action: "reboot" }, { resource: "power", action: "shutdown" }, { resource: "power" }, { resource: "service", action: "reboot", service: "chrony" }, { resource: "updates", action: "shutdown" }]) refusedBy(await action({ ...input, ...NODE, ...extra }, client), "CLI", "TUI", "web");
      for (const [field, value] of [["confirm_name", "pve1"], ["allow_quorum_loss", true], ["allow_quorum_loss", false], ["allow_essential", true], ["allow_essential", false]] as const) {
        for (const input of [RESTART, REFRESH, DNS, TIME]) refusedBy(await action({ ...input, ...extra, [field]: value }, client), field, "CLI", "TUI", "web");
      }
    }
    refusedBy(await call(READ, { resource: "power", ...NODE }, client), "resource");
    expect([calls, requests]).toEqual([[], []]);
    for (const tool of (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name))) {
      expect(Object.keys(tool.inputSchema.properties!).filter((f) => /allow|confirm_|force|power/.test(f)), tool.name).toEqual([]);
      expect(tool.description, tool.name).not.toMatch(/--allow|--confirm/);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema as { properties: Record<string, { enum?: string[]; default?: unknown }> };
    expect([properties.resource!.enum, properties.action!.enum, properties.dry_run!.default]).toEqual([["service", "updates", "dns", "time"], ["start", "stop", "restart", "reload", "refresh", "set"], true]);
  });

  // SPECSFY: AC-017
  test("AC-017 an essential service is refused in every action, in the plan and in the run, before any request", async () => {
    const client = await connect();
    for (const service of [...ESSENTIAL, "ssh"]) {
      for (const what of ["start", "stop", "restart", "reload"]) for (const extra of [{}, REAL]) refusedBy(await action({ ...RESTART, service, action: what, ...extra }, client), service, "CLI", "TUI", "web");
    }
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, a combination that does not exist is refused and a real run needs confirm", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "service", ...NODE, service: "chrony" }, "action"], [{ resource: "dns", ...NODE }, "Send the action"], [{ action: "set", ...NODE }, "resource"],
      [{ resource: "service", action: "set", ...NODE, service: "chrony" }, "service takes start, stop, restart, reload, not set"], [{ resource: "dns", action: "refresh", ...NODE }, "dns takes set, not refresh"], [{ resource: "updates", action: "set", ...NODE }, "updates takes refresh, not set"], [{ resource: "updates", action: "install", ...NODE }, "action"],
      [{ resource: "service", action: "start", ...NODE }, "needs service"], [{ resource: "dns", action: "set", ...NODE }, "server, search"], [{ resource: "time", action: "set", ...NODE }, "needs timezone"], [{ ...RESTART, node: undefined }, "needs node"], [{ ...DNS, node: undefined }, "needs node"],
      [{ ...DNS, server: [] }, "server"], [{ ...DNS, server: "1.1.1.1" }, "server"], [{ ...DNS, server: ["1.1.1.1", "1.0.0.1", "9.9.9.9", "8.8.8.8"] }, "server"], [{ ...RESTART, service: "--yes" }, "service"], [{ ...TIME, timezone: "--yes" }, "timezone"],
      ...[RESTART, REFRESH, DNS, TIME].map((input) => [{ ...input, dry_run: false }, "confirm: true"]),
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect([calls, requests]).toEqual([[], []]);
    // What only the command knows.
    refusedBy(await action({ ...RESTART, service: "nada" }, client), "chrony");
    refusedBy(await action({ ...DNS, server: ["dns.example"] }, client), "dns.example");
    refusedBy(await action({ ...TIME, timezone: "America/Sao_Paul" }, client), "Unknown time zone");
    refusedBy(await action({ ...RESTART, node: "pve9" }, client), "pve1, pve2");
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const edition of WITHOUT) for (const [name, input] of [[READ, { resource: "status", ...NODE }], [ACTION, RESTART]] as const) expect((await call(name, { edition, ...input }, open)).structuredContent, `${edition} ${name}`).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the twenty commands in the four editions, each one with its route or operation, and the tools reach all but the power", async () => {
    const names = [...Object.keys(READ_COMMANDS), ...OPERATIONS];
    expect(names).toHaveLength(20);
    for (const edition of WITH) {
      const { actions: rows } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const row = (name: string) => rows.find((a) => (a.command?.join(" ") ?? a.label) === `proxmox node ${name}`);
      for (const name of names) expect(commandShape(edition, ["proxmox", "node", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
      for (const [name, route] of Object.entries(READ_COMMANDS)) expect(row(name), `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/nodes/:node/${route}`, changes: false });
      for (const name of OPERATIONS) expect(row(name), `${edition} ${name}`).toMatchObject({ operation: true, changes: true });
    }
    const client = await connect();
    for (const [input] of READS) await call(READ, { connection: "casa", ...input }, client);
    for (const input of [REFRESH, DNS, TIME, ...["start", "stop", "restart", "reload"].map((what) => ({ ...RESTART, action: what }))]) await action(input, client);
    expect([...new Set(calls.map((argv) => names.find((name) => argv.slice(3).join(" ").startsWith(name))))].sort()).toEqual(names.filter((n) => !POWER.includes(n)).sort());
  });
});
