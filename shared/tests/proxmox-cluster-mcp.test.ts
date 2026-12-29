/**
 * Cluster and high availability of Proxmox in the MCP: the read and the
 * changes, by default only planned, the closed schemas without a password,
 * the parity with the commands and what only a person does on the node (spec
 * 0103, AC-015 to AC-017).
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
const READ = "proxmox_cluster";
const ACTION = "proxmox_cluster_action";
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
/** The 20 commands: the reads with their route, the writes, and the ones that no agent runs. */
const READ_COMMANDS = {
  "cluster status": "cluster/status", "cluster options show": "cluster/options", "cluster join-info": "cluster/join-info", "ha status": "ha/status",
  "ha resource list": "ha/resources", "ha resource show": "ha/resources/:vmid", "ha group list": "ha/groups", "ha group show": "ha/groups/:group",
};
const WRITE_COMMANDS = ["cluster options set", "ha resource add", "ha resource set", "ha resource remove", "ha resource migrate", "ha resource relocate", "ha group create", "ha group set", "ha group remove"];
const PERSON_COMMANDS = ["cluster create", "cluster join", "cluster node remove"];
const PASSWORD = "S3nha-Do/Outro&Nó!";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const ADD = { resource: "ha_resource", action: "add", vmid: 100, group: "principal" };

type Row = Record<string, any>;

/** A cluster of three nodes, with pve3 off, as in proxmox-cluster-write.test.ts. */
function cluster() {
  const self = {
    nodes: [["pve1", 1], ["pve2", 1], ["pve3", 0]] as Array<[string, number]>,
    options: { mac_prefix: "BC:24:11", description: "Lab", migration: { type: "secure", network: "10.0.0.0/8" }, email_from: "pve@example.com", http_proxy: `http://ana:${PASSWORD}@proxy.example.com:3128` } as Row,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
      { vmid: 101, type: "lxc", node: "pve2", name: "dns", status: "running" },
      { vmid: 102, type: "qemu", node: "pve2", name: "banco", status: "running" },
    ] as Row[],
    resources: [{ sid: "vm:102", type: "vm", state: "started", group: "restrito", max_restart: 1, comment: "Banco", digest: "d1" }] as Row[],
    groups: [
      { group: "principal", type: "group", nodes: "pve1:2,pve2:1", digest: "g1" },
      { group: "restrito", type: "group", nodes: "pve1,pve2", restricted: 1, comment: "Só estes", digest: "g1" },
    ] as Row[],
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown = null) => Response.json({ data });
      if (path === "/nodes") return ok(self.nodes.map(([node, online]) => ({ node, status: online ? "online" : "offline" })));
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/status") return ok([{ type: "cluster", name: "lab", quorate: 1 }, ...self.nodes.map(([name, online], i) => ({ type: "node", name, nodeid: i + 1, ip: `10.10.0.1${i + 1}`, local: i ? 0 : 1, online }))]);
      if (path === "/cluster/config/nodes") return ok(self.nodes.map(([name], i) => ({ name, node: name, nodeid: String(i + 1), quorum_votes: "1", ring0_addr: `10.10.0.1${i + 1}` })));
      if (path === "/cluster/config/join") return ok({ preferred_node: "pve1", totem: { cluster_name: "lab", secauth: "on" }, nodelist: [{ name: "pve1", nodeid: "1", quorum_votes: "1", pve_addr: "10.10.0.11", pve_fp: FINGERPRINT }] });
      if (path === "/cluster/options") return ok(method === "GET" ? self.options : null);
      if (path === "/cluster/ha/status/current") return ok([{ type: "quorum", node: "pve1", status: "OK", quorate: 1 }, { type: "master", node: "pve1", status: "pve1 (active, Sun Dec 27 10:00:00 2026)" }, ...self.resources.map((r) => ({ type: "service", sid: r.sid, node: "pve2", state: "started" }))]);
      if (path === "/cluster/ha/groups") return ok(method === "GET" ? self.groups : null);
      if (path === "/cluster/ha/resources") return ok(method === "GET" ? self.resources : null);
      if (/^\/cluster\/ha\/resources\/[^/]+\/(migrate|relocate)$/.test(path)) return ok({ sid: "vm:102", "requested-node": form.node });
      if (/^\/cluster\/ha\/(resources|groups)\/[^/]+$/.test(path) && method !== "GET") return ok();
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return ok({ digest: "x" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let server: ReturnType<typeof cluster>;
let calls: string[][];
let clients: Client[];

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (raw: string, init: { method: string; body?: string }) => {
    const { pathname, search } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  };
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, sleep: async () => {} })] } as Command;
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
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, input, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cluster-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  server = cluster();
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

/** Each read with the words of its command. */
const READS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "status" }, ["cluster", "status"]], [{ resource: "options" }, ["cluster", "options", "show"]], [{ resource: "join_info" }, ["cluster", "join-info"]], [{ resource: "ha_status" }, ["ha", "status"]],
  [{ resource: "ha_resources" }, ["ha", "resource", "list"]], [{ resource: "ha_resources", name: "102" }, ["ha", "resource", "show", "102"]], [{ resource: "ha_resources", name: 102 }, ["ha", "resource", "show", "102"]],
  [{ resource: "ha_groups" }, ["ha", "group", "list"]], [{ resource: "ha_groups", name: "restrito" }, ["ha", "group", "show", "restrito"]],
];
/** A call of each action. */
const ACTIONS: Array<Record<string, unknown>> = [
  { resource: "options", action: "set", max_workers: 8 }, ADD, { resource: "ha_resource", action: "set", vmid: 102, state: "stopped" }, { resource: "ha_resource", action: "remove", vmid: 102 },
  { resource: "ha_resource", action: "migrate", vmid: 102, target: "pve1" }, { resource: "ha_resource", action: "relocate", vmid: 102, target: "pve1" },
  { resource: "ha_group", action: "create", group: "novo", nodes: ["pve1"] }, { resource: "ha_group", action: "set", group: "restrito", comment: "x" }, { resource: "ha_group", action: "remove", group: "principal" },
];

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 114", () => {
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
    expect(catalog.tools).toHaveLength(114);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command", async () => {
    const client = await connect();
    for (const [input, argv] of READS) {
      const data = succeeded(await call(READ, input, client));
      expect(calls.at(-1), JSON.stringify(input)).toEqual(["server", "proxmox", ...argv]);
      expect(data).toEqual((await runCli(["server", "proxmox", ...argv])).envelope!.data);
    }
    expect(succeeded(await call(READ, { resource: "status", connection: "casa" }, client))).toMatchObject({ connection: "casa", cluster: { name: "lab", quorate: true, nodes: [{ name: "pve1" }, { name: "pve2" }, { name: "pve3", online: false }] } });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "cluster", "status", "--connection", "casa"]);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 a read refuses a name where there is no detail, one of the wrong kind and what is not in the schema", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "status", name: "pve1" }, "status does not take name"], [{ resource: "options", name: "x1" }, "options does not take name"], [{ resource: "join_info", name: "x1" }, "join_info does not take name"], [{ resource: "ha_status", name: "x1" }, "ha_status does not take name"],
      [{ resource: "ha_resources", name: "web" }, "vmid"], [{ resource: "ha_groups", name: 100 }, "name of a group"], [{ resource: "ha_groups", name: "--json" }, "name"], [{}, "resource"], [{ resource: "nodes" }, "resource"], [{ resource: "status", vmid: 100 }, "vmid"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await call(READ, input, client), text);
    expect(calls).toEqual([]);
    refusedBy(await call(READ, { resource: "ha_groups", name: "nada" }, client), "Existing: principal, restrito");
    refusedBy(await call(READ, { resource: "ha_resources", name: "100" }, client), "not in the high availability");
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { resource: "ha_resources", name: "102" }], [READ, { resource: "options" }], [ACTION, ADD], [ACTION, { ...ADD, ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "ha", "resource", "add"]]]);
    } finally {
      await fx.stop();
    }
  });
});

describe("actions with a plan", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run the answer is the plan and nothing is saved", async () => {
    const client = await connect();
    expect(succeeded(await action(ADD, client))).toMatchObject({ dryRun: true, plan: { sid: "vm:100", name: "web", state: "started", group: "principal" } });
    // `confirm` alone does not run anything.
    for (const input of ACTIONS) expect(succeeded(await action({ ...input, confirm: true }, client)), JSON.stringify(input)).toMatchObject({ dryRun: true });
    expect(new Set(calls.map((argv) => argv.at(-1)))).toEqual(new Set(["--dry-run"]));
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line, params] of [
      [{ resource: "options", action: "set", keyboard: "pt-br", language: "pt_BR", console: "xtermjs", migration_type: "insecure", migration_network: "10.10.0.0/24", bwlimit: "default=1000,migration=2000", mac_prefix: "BC:24:12", email_from: "a@example.com", http_proxy: "http://proxy.example.com:3128", ha_shutdown_policy: "migrate", description: "Lab\nda sede", max_workers: 8 }, "PUT /cluster/options",
        { keyboard: "pt-br", language: "pt_BR", console: "xtermjs", migration: "type=insecure,network=10.10.0.0/24", bwlimit: "default=1000,migration=2000", mac_prefix: "BC:24:12", email_from: "a@example.com", http_proxy: "http://proxy.example.com:3128", ha: "shutdown_policy=migrate", description: "Lab\nda sede", max_workers: "8" }],
      [{ resource: "options", action: "set", console: "", migration_type: "", migration_network: "", email_from: "", ha_shutdown_policy: "", max_workers: "" }, "PUT /cluster/options", { delete: "email_from,migration" }],
      [{ ...ADD, state: "stopped", max_restart: 0, max_relocate: 3, comment: "-web" }, "POST /cluster/ha/resources", { sid: "vm:100", group: "principal", state: "stopped", max_restart: "0", max_relocate: "3", comment: "-web" }],
      [{ resource: "ha_resource", action: "add", vmid: 101 }, "POST /cluster/ha/resources", { sid: "ct:101" }],
      [{ resource: "ha_resource", action: "set", vmid: 102, state: "disabled", group: "", comment: "" }, "PUT /cluster/ha/resources/vm:102", { state: "disabled", delete: "group,comment" }],
      [{ resource: "ha_resource", action: "remove", vmid: 102 }, "DELETE /cluster/ha/resources/vm:102", {}],
      [{ resource: "ha_resource", action: "migrate", vmid: 102, target: "pve1" }, "POST /cluster/ha/resources/vm:102/migrate", { node: "pve1" }],
      [{ resource: "ha_resource", action: "relocate", vmid: 102, target: "pve1" }, "POST /cluster/ha/resources/vm:102/relocate", { node: "pve1" }],
      [{ resource: "ha_group", action: "create", group: "novo", nodes: ["pve1:2", "pve2"], restricted: true, nofailback: true, comment: "Novo" }, "POST /cluster/ha/groups", { group: "novo", nodes: "pve1:2,pve2", restricted: "1", nofailback: "1", comment: "Novo" }],
      [{ resource: "ha_group", action: "create", group: "novo", nodes: ["pve1"], restricted: false, nofailback: false }, "POST /cluster/ha/groups", { group: "novo", nodes: "pve1" }],
      [{ resource: "ha_group", action: "set", group: "restrito", nodes: ["pve1", "pve3"], restricted: false, nofailback: true, comment: "" }, "PUT /cluster/ha/groups/restrito", { nodes: "pve1,pve3", restricted: "0", nofailback: "1", delete: "comment" }],
      [{ resource: "ha_group", action: "remove", group: "principal" }, "DELETE /cluster/ha/groups/principal", {}],
    ] as Array<[Record<string, unknown>, string, Record<string, string>]>) {
      server = cluster();
      succeeded(await action({ ...input, connection: "casa", ...REAL }, client));
      expect(server.sent(), JSON.stringify(input)).toEqual([[line, params]]);
      expect(calls.at(-1)!.at(-1)).toBe("--yes");
    }
  });

  // SPECSFY: AC-016
  test("AC-016 creating a cluster, joining one and removing a node are refused, with the pvecm to run on the node", async () => {
    const client = await connect();
    for (const [input, command] of [
      [{ resource: "join" }, "pvecm add"], [{ resource: "join", action: "add", dry_run: true }, "pvecm add"], [{ resource: "join", action: "add", hostname: "10.10.0.11", fingerprint: FINGERPRINT }, "pvecm add"],
      [{ resource: "cluster", action: "create" }, "pvecm create"], [{ resource: "cluster", action: "create", name: "lab" }, "pvecm create"], [{ resource: "node", action: "remove" }, "pvecm delnode"], [{ resource: "node", action: "remove", node: "pve3" }, "pvecm delnode"],
    ] as Array<[Record<string, unknown>, string]>) for (const real of [{}, REAL]) refusedBy(await action({ ...input, ...real }, client), command, "on the node", "root");
    expect([calls, server.calls]).toEqual([[], []]);
    // The description says so before anybody tries.
    const { description } = (await client.listTools()).tools.find((t) => t.name === ACTION)!;
    for (const command of ["pvecm create", "pvecm add", "pvecm delnode"]) expect(description).toContain(command);
  });

  // SPECSFY: AC-016
  test("AC-016 the schema has no password, and a call with one is refused without repeating it", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    for (const name of TOOLS) expect(Object.keys(tools.find((t) => t.name === name)!.inputSchema.properties!).filter((field) => /pass|secret|token/i.test(field)), name).toEqual([]);
    const replies: Reply[] = [];
    for (const field of ["password", "password_stdin", "password_env"]) {
      for (const input of [ADD, { resource: "join", action: "add" }]) {
        const reply = await action({ ...input, [field]: PASSWORD, ...REAL }, client);
        refusedBy(reply, field);
        replies.push(reply);
      }
      replies.push(await call(READ, { resource: "join_info", [field]: PASSWORD }, client));
      refusedBy(replies.at(-1)!, field);
    }
    for (const proxy of [`http://ana:${PASSWORD}@proxy.example.com:3128`, `ana:${PASSWORD}@proxy`]) {
      const reply = await action({ resource: "options", action: "set", http_proxy: proxy }, client);
      refusedBy(reply, "http_proxy", "password");
      replies.push(reply);
    }
    // Before the command: over HTTP, its options are recorded.
    expect(calls).toEqual([]);
    replies.push(await call(READ, { resource: "options" }, client));
    expect(JSON.stringify(replies)).toContain("http://***@proxy.example.com:3128");
    expect(JSON.stringify(replies)).not.toContain(PASSWORD);
  });

  // SPECSFY: AC-016
  test("AC-016 a field of another action is refused, not ignored, also when false or empty, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = {
      keyboard: "", language: "", console: "", migration_type: "", migration_network: "", bwlimit: "", mac_prefix: "", email_from: "", http_proxy: "", ha_shutdown_policy: "", description: "", max_workers: "",
      vmid: 100, group: "principal", state: "started", max_restart: 0, max_relocate: 0, comment: "", target: "pve1", nodes: ["pve1"], restricted: false, nofailback: false,
    };
    const resource = ["vmid", "group", "state", "max_restart", "max_relocate", "comment"];
    const group = ["group", "nodes", "restricted", "nofailback", "comment"];
    for (const [name, what, own] of [
      ["options", "set", Object.keys(values).slice(0, 12)], ["ha_resource", "add", resource], ["ha_resource", "set", resource], ["ha_resource", "remove", ["vmid"]], ["ha_resource", "migrate", ["vmid", "target"]], ["ha_resource", "relocate", ["vmid", "target"]],
      ["ha_group", "create", group], ["ha_group", "set", group], ["ha_group", "remove", ["group"]],
    ] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource: name, action: what, [field]: values[field] }, client), `${name} ${what} does not take ${field}`);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "resource", ...Object.keys(values)].sort());
    for (const [field, value] of Object.entries({ sid: "vm:100", vmid: 5, group: "-x", state: "on", max_restart: -1, max_relocate: 1.5, comment: "a\nb", confirm_name: "lab" })) refusedBy(await action({ ...ADD, [field]: value }, client), field);
    for (const [field, value] of Object.entries({ nodes: ["pve1:alta"], restricted: "no" })) refusedBy(await action({ resource: "ha_group", action: "set", group: "principal", [field]: value }, client), field);
    for (const [field, value] of Object.entries({ console: "applet", migration_type: "rapido", ha_shutdown_policy: "nada", max_workers: 0, "next-id": "1" })) refusedBy(await action({ resource: "options", action: "set", [field]: value }, client), field);
    expect(calls).toEqual([]);
  });
});

describe("editions, parity and refusals", () => {
  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const [name, input] of [[READ, { resource: "status" }], [ACTION, ADD]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the 20 commands in the four editions, and each one has its tool or is left to a person", async () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const [name, route] of Object.entries(READ_COMMANDS)) {
        expect(commandShape(edition, ["proxmox", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.label === `proxmox ${name}`), `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/${route}`, changes: false });
      }
      for (const name of [...WRITE_COMMANDS, ...PERSON_COMMANDS]) {
        expect(commandShape(edition, ["proxmox", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox ${name}`), `${edition} ${name}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
    }
    const client = await connect();
    for (const [input] of READS) await call(READ, input, client);
    for (const input of ACTIONS) await action(input, client);
    const names = [...Object.keys(READ_COMMANDS), ...WRITE_COMMANDS];
    expect([...new Set(calls.map((argv) => names.find((name) => argv.slice(2).join(" ").startsWith(name))))].sort()).toEqual([...names].sort());
  });

  // SPECSFY: AC-017
  test("AC-017 creating a cluster and removing a node are left to a person, in the CLI, in the TUI or in the web", async () => {
    const client = await connect();
    for (const input of [{ resource: "cluster", action: "create" }, { resource: "node", action: "remove" }]) {
      for (const real of [{}, REAL]) refusedBy(await action({ ...input, ...real }, client), "CLI", "TUI", "web");
    }
    // Nor through the resources that exist.
    for (const [resource, what] of [["options", "create"], ["options", "remove"], ["ha_group", "add"], ["ha_group", "migrate"], ["ha_resource", "create"]]) refusedBy(await action({ resource, action: what }, client), `${resource} takes`, `not ${what}`);
    expect([calls, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, and a real run needs confirm", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "ha_resource", vmid: 100 }, "action"], [{ action: "remove", vmid: 100 }, "resource"], [{ resource: "ha_resource", action: "add" }, "needs vmid"], [{ resource: "ha_resource", action: "migrate", vmid: 102 }, "needs target"], [{ resource: "ha_resource", action: "relocate" }, "needs vmid and target"],
      [{ resource: "ha_group", action: "create", group: "novo" }, "needs nodes"], [{ resource: "ha_group", action: "create", nodes: ["pve1"] }, "needs group"], [{ resource: "ha_group", action: "remove", group: "" }, "needs group"],
      [{ resource: "options", action: "set" }, "Nothing to change"], [{ resource: "ha_resource", action: "set", vmid: 102 }, "Nothing to change"], [{ resource: "ha_group", action: "set", group: "principal" }, "Nothing to change"],
      ...ACTIONS.map((input) => [{ ...input, dry_run: false }, "confirm: true"]),
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ ...ADD, vmid: 102 }, "already in the high availability"], [{ ...ADD, vmid: 999 }, "No VM or container 999"], [{ ...ADD, group: "nada" }, "Existing: principal, restrito"], [{ resource: "ha_resource", action: "migrate", vmid: 102, target: "pve3" }, "pve3 is offline"],
      [{ resource: "ha_group", action: "remove", group: "restrito" }, "is used by vm:102"], [{ resource: "ha_group", action: "create", group: "novo", nodes: ["pve9"] }, "pve9"], [{ resource: "options", action: "set", keyboard: "xx" }, "Invalid --keyboard"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action({ ...input, ...REAL }, client), text);
    expect(server.sent()).toEqual([]);
  });
});
