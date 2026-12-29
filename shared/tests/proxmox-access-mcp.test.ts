/**
 * MCP tools of the access control of Proxmox: the reach by transport and
 * edition, the plan by default, the confirmation, no way in for a secret, the
 * protection of the access in use and the parity (spec 0101, AC-015 to AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { setCredential } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { mcpProxmoxDeps, registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const READ = "proxmox_access";
const ACTION = "proxmox_access_action";
const TOOLS = [READ, ACTION];
/** Tools of the later specs. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const REAL = { dry_run: false, confirm: true };
const PASSWORD = "Hunter2-secret";
const SECRET = "11111111-2222-3333-4444-555555555555";
const EXPIRE = String(Date.UTC(2027, 11, 31) / 1000);
const GRANT = { resource: "acl", action: "grant", path: "/vms/200", role: "PVEVMUser", user: "ana@pve" };
/** The 22 commands, by the surface that has them. */
const READ_COMMANDS = { "user list": "users", "user show": "users/:userid", "group list": "groups", "role list": "roles", "role show": "roles/:roleid", "token list": "tokens", "acl list": "acl", permissions: "permissions" };
const WRITE_COMMANDS = ["user create", "user set", "user remove", "group create", "group set", "group remove", "role create", "role set", "role remove", "token set", "token remove", "acl grant", "acl revoke"];

const USERS = [
  { userid: "root@pam", enable: 1, expire: 0, groups: "admins", tokens: [{ tokenid: "setupvibe", privsep: 0, expire: 0 }] },
  { userid: "ana@pve", enable: 1, expire: 0, email: "ana@example.com", comment: `password=${PASSWORD}`, groups: "ops", tokens: [{ tokenid: "ci", privsep: 1, comment: "Pipeline", value: SECRET }] },
];
const ANSWERS: Record<string, unknown> = {
  "/access/users": USERS,
  "/access/groups": [{ groupid: "ops", comment: "Old", users: "ana@pve" }, { groupid: "admins", users: "root@pam" }],
  "/access/roles": [
    { roleid: "PVEVMUser", privs: "VM.Audit,VM.Console,VM.PowerMgmt", special: 1 }, { roleid: "Administrator", privs: "Permissions.Modify,Sys.Audit,VM.Audit,VM.Console,VM.PowerMgmt", special: 1 },
    { roleid: "Operador", privs: "VM.Audit,VM.PowerMgmt", special: 0 }, { roleid: "Livre", privs: "VM.Audit", special: 0 },
  ],
  "/access/acl": [
    { path: "/vms", type: "group", ugid: "ops", roleid: "Operador", propagate: 1 }, { path: "/", type: "token", ugid: "root@pam!setupvibe", roleid: "Administrator", propagate: 1 }, { path: "/", type: "group", ugid: "admins", roleid: "Administrator", propagate: 1 },
  ],
  "/access/domains": [{ realm: "pam", type: "pam" }, { realm: "pve", type: "pve" }],
};

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];
let clients: Client[];
let down: boolean;

async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  if (down) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (init.method !== "GET") return Response.json({ data: null });
  if (path === "/access/permissions") return Response.json({ data: { [params.path ?? "/"]: { "Sys.Audit": 1 } } });
  if (!(path in ANSWERS)) throw new Error(`no route ${init.method} ${path}`);
  return Response.json({ data: ANSWERS[path] });
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch: pve, sleep: async () => {} })] } as Command;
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
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));
/** Every file of a folder as text, with the database and the logs. */
const filesText = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-access-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  Object.assign(mcpProxmoxDeps, { db, fetch: pve });
  requests = [];
  calls = [];
  clients = [];
  down = false;
});
afterEach(async () => {
  for (const client of clients) await client.close();
  for (const key of Object.keys(mcpProxmoxDeps)) delete (mcpProxmoxDeps as Record<string, unknown>)[key];
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 89", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(40);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [] as Array<{ name: string }>, resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools.filter((t) => !AFTER.includes(t.name))).toHaveLength(89);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command", async () => {
    const client = await connect();
    for (const [input, argv] of [
      [{ resource: "users" }, ["user", "list"]], [{ resource: "users", id: "ana@pve" }, ["user", "show", "ana@pve"]], [{ resource: "groups" }, ["group", "list"]], [{ resource: "roles" }, ["role", "list"]], [{ resource: "roles", id: "Operador" }, ["role", "show", "Operador"]],
      [{ resource: "tokens" }, ["token", "list"]], [{ resource: "acl" }, ["acl", "list"]], [{ resource: "acl", path: "/vms", subject: "@ops" }, ["acl", "list", "--path=/vms", "--subject=@ops"]],
      [{ resource: "permissions" }, ["permissions"]], [{ resource: "permissions", subject: "ana@pve", path: "/vms/100" }, ["permissions", "--path=/vms/100", "--subject=ana@pve"]],
    ] as Array<[Record<string, unknown>, string[]]>) {
      const data = succeeded(await call(READ, input, client));
      expect(calls.at(-1), JSON.stringify(input)).toEqual(["server", "proxmox", "access", ...argv]);
      expect(data).toEqual((await runCli(["server", "proxmox", "access", ...argv])).envelope!.data);
    }
    expect(succeeded(await call(READ, { resource: "users", connection: "casa" }, client)).users).toMatchObject([{ userid: "ana@pve", groups: ["ops"], tokens: 1 }, { userid: "root@pam", self: true }]);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "access", "user", "list", "--connection", "casa"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 realms, which has no command, reads them in the process, with the failures of the others", async () => {
    const client = await connect();
    for (const input of [{}, { connection: "casa" }]) expect(succeeded(await call(READ, { resource: "realms", ...input }, client))).toEqual({ connection: "casa", realms: [{ realm: "pam", type: "pam", comment: null, storesPassword: false }, { realm: "pve", type: "pve", comment: null, storesPassword: true }] });
    expect(calls).toEqual([]);
    refusedBy(await call(READ, { resource: "realms", connection: "sumiu" }, client), "sumiu");
    down = true;
    const replies = [await call(READ, { resource: "realms" }, client), await call(READ, { resource: "groups" }, client)];
    for (const reply of replies) expect([reply.isError, reply.structuredContent!.exitCode, reply.structuredContent!.error.details.kind]).toEqual([true, ExitCode.NETWORK_OR_API, "unreachable"]);
  });

  // SPECSFY: AC-015
  test("AC-015 a read has no secret, and refuses a filter that is not of the resource", async () => {
    const client = await connect();
    const replies = [];
    for (const input of [{ resource: "users" }, { resource: "users", id: "ana@pve" }, { resource: "tokens" }, { resource: "groups" }, { resource: "acl" }]) replies.push(await call(READ, input, client));
    for (const value of [PASSWORD, SECRET]) expect(JSON.stringify(replies)).not.toContain(value);
    calls = [];
    for (const [input, text] of [
      [{ resource: "groups", id: "ops" }, "id"], [{ resource: "tokens", id: "x" }, "id"], [{ resource: "users", path: "/" }, "path"], [{ resource: "roles", subject: "ana@pve" }, "subject"], [{ resource: "realms", id: "pve" }, "id"], [{ resource: "acl", id: "x" }, "id"],
      [{}, "resource"], [{ resource: "pools" }, "resource"], [{ resource: "users", id: "--json" }, "id"], [{ resource: "users", password: PASSWORD }, "password"],
    ] as Array<[Record<string, unknown>, string]>) {
      const reply = await call(READ, input, client);
      refusedBy(reply, text);
      expect(JSON.stringify(reply)).not.toContain(PASSWORD);
    }
    expect(calls).toEqual([]);
    refusedBy(await call(READ, { resource: "users", id: "eva@pve" }, client), "Existing: ana@pve");
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { resource: "users" }], [READ, { resource: "roles", id: "Operador" }], [ACTION, { resource: "user", action: "set", user: "ana@pve", groups: ["ops", "admins"], ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const local = await call(READ, { resource: "realms", connection: "casa" }, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      // The realms are read in the process of the service, with the vault of its folder.
      setCredential("proxmox.casa", "test-secret-0000");
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect((await call(READ, { resource: "realms", connection: "casa" }, http)).structuredContent).toEqual(local.structuredContent);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command, options FROM operations").all() as Array<Record<string, string>>;
      expect(runs).toHaveLength(1);
      expect([runs[0]!.actor, runs[0]!.status, JSON.parse(runs[0]!.command!)]).toEqual(["mcp", "succeeded", ["proxmox", "access", "user", "set"]]);
      expect(JSON.parse(runs[0]!.options!)["--groups"]).toBe("ops,admins");
    } finally {
      await fx.stop();
    }
  });
});

describe("actions without a secret", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run every action answers the plan and nothing is saved", async () => {
    expect(succeeded(await action(GRANT))).toMatchObject({ dryRun: true, plan: { target: "/vms/200", roleid: "PVEVMUser", subject: "ana@pve", propagate: true } });
    // `confirm` alone does not run anything.
    expect(succeeded(await action({ resource: "user", action: "remove", user: "ana@pve", confirm: true }))).toMatchObject({ dryRun: true, plan: { userid: "ana@pve", tokens: ["ana@pve!ci"] } });
    expect(calls.map((argv) => argv.at(-1))).toEqual(["--dry-run", "--dry-run"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line, params] of [
      [GRANT, "PUT /access/acl", { path: "/vms/200", roles: "PVEVMUser", users: "ana@pve" }],
      [{ ...GRANT, user: undefined, token: "ana@pve!ci", propagate: false }, "PUT /access/acl", { path: "/vms/200", roles: "PVEVMUser", tokens: "ana@pve!ci", propagate: "0" }],
      [{ resource: "acl", action: "revoke", path: "/vms", role: "Operador", group: "ops" }, "PUT /access/acl", { path: "/vms", roles: "Operador", groups: "ops", delete: "1" }],
      [{ resource: "user", action: "create", user: "leo@pve", email: "leo@example.com", firstname: "Leo", lastname: "Sá", comment: "-new", groups: ["ops", "admins"], expire: "2027-12-31", enabled: false }, "POST /access/users", { userid: "leo@pve", email: "leo@example.com", firstname: "Leo", lastname: "Sá", comment: "-new", groups: "admins,ops", expire: EXPIRE, enable: "0" }],
      [{ resource: "user", action: "create", user: "leo@pve", enabled: true }, "POST /access/users", { userid: "leo@pve" }],
      [{ resource: "user", action: "set", user: "ana@pve", groups: [], comment: "", enabled: false }, "PUT /access/users/ana@pve", { comment: "", groups: "", enable: "0" }],
      [{ resource: "user", action: "remove", user: "ana@pve" }, "DELETE /access/users/ana@pve", {}],
      [{ resource: "group", action: "create", group: "dev", comment: "Developers" }, "POST /access/groups", { groupid: "dev", comment: "Developers" }],
      [{ resource: "group", action: "set", group: "ops", comment: "" }, "PUT /access/groups/ops", { comment: "" }],
      [{ resource: "group", action: "remove", group: "ops" }, "DELETE /access/groups/ops", {}],
      [{ resource: "role", action: "create", role: "Leitor", privs: ["VM.Audit"] }, "POST /access/roles", { roleid: "Leitor", privs: "VM.Audit" }],
      [{ resource: "role", action: "set", role: "Operador", add_privs: ["VM.Console"], remove_privs: ["VM.PowerMgmt"] }, "PUT /access/roles/Operador", { privs: "VM.Audit,VM.Console" }],
      [{ resource: "role", action: "remove", role: "Livre" }, "DELETE /access/roles/Livre", {}],
      [{ resource: "token", action: "set", user: "ana@pve", token: "ci", comment: "", expire: "2027-12-31", privsep: false }, "PUT /access/users/ana@pve/token/ci", { comment: "", expire: EXPIRE, privsep: "0" }],
      [{ resource: "token", action: "remove", user: "ana@pve", token: "ci" }, "DELETE /access/users/ana@pve/token/ci", {}],
    ] as Array<[Record<string, unknown>, string, Record<string, string>]>) {
      requests = [];
      succeeded(await action({ ...input, connection: "casa", ...REAL }, client));
      expect(writes(), JSON.stringify(input)).toEqual([{ line, params }]);
      expect(calls.at(-1)!.at(-1)).toBe("--yes");
    }
  });

  // SPECSFY: AC-016
  test("AC-016 creating a token is refused with where a person does it", async () => {
    for (const extra of [{}, { comment: "CI" }, REAL]) refusedBy(await action({ resource: "token", action: "create", user: "ana@pve", token: "nova", ...extra }), "secret", "CLI", "TUI", "web");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 the schema has no password, secret or allow_self, and a call with one is refused without its value, over both transports", async () => {
    const stdio = await connect();
    const fx = await startMcpFixture({ edition: "server" });
    try {
      for (const client of [stdio, await fx.client()]) {
        const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
        expect(Object.keys(properties!).filter((name) => /pass|secret|key|self|save/.test(name))).toEqual([]);
        for (const field of ["password", "password_env", "password_stdin", "secret", "save_connection", "allow_self"]) {
          for (const input of [{ resource: "user", action: "create", user: "leo@pve" }, { resource: "user", action: "set", user: "ana@pve", comment: "x" }]) {
            const reply = await action({ ...input, [field]: PASSWORD, ...REAL }, client);
            refusedBy(reply, field, "CLI", "TUI", "web");
            expect(JSON.stringify(reply)).not.toContain(PASSWORD);
          }
        }
        for (const [input, field] of [
          [{ resource: "user", action: "set", user: "ana@pve", comment: `password=${PASSWORD}` }, "comment"], [{ resource: "token", action: "set", user: "ana@pve", token: "ci", comment: `ana@pve!ci=${SECRET}` }, "comment"],
          [{ ...GRANT, user: undefined, token: `ana@pve!ci=${SECRET}` }, "token"], [{ resource: "token", action: "remove", user: "ana@pve", token: `ci=${SECRET}` }, "token"],
        ] as Array<[Record<string, unknown>, string]>) {
          const reply = await action({ ...input, ...REAL }, client);
          refusedBy(reply, field);
          for (const value of [PASSWORD, SECRET]) expect(JSON.stringify(reply)).not.toContain(value);
        }
      }
      expect([calls, fx.exec.runs, fx.db.query("SELECT * FROM operations").all(), writes()]).toEqual([[], [], [], []]);
      for (const folder of [home, process.env[HOME_VARIABLE]!]) for (const value of [PASSWORD, SECRET]) expect(filesText(folder)).not.toContain(value);
    } finally {
      await fx.stop();
    }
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
    for (const [name, input] of [[READ, { resource: "users" }], [READ, { resource: "realms" }], [ACTION, GRANT]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the 22 commands in the four editions, and each one but the creation of a token has its tool", async () => {
    const base = "/api/v1/proxmox/:connection/access";
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const [name, route] of Object.entries(READ_COMMANDS)) {
        expect(commandShape(edition, ["proxmox", "access", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.label === `proxmox access ${name}`), `${edition} ${name}`).toMatchObject({ route: `GET ${base}/${route}`, changes: false });
      }
      for (const name of WRITE_COMMANDS) {
        expect(commandShape(edition, ["proxmox", "access", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox access ${name}`), `${edition} ${name}`).toMatchObject({ operation: true, changes: true, required: ["--yes"], ...(name === "user create" ? { route: `POST ${base}/users` } : {}) });
      }
      const token = actions.find((a) => a.command?.join(" ") === "proxmox access token create")!;
      expect(token).toMatchObject({ route: `POST ${base}/tokens`, changes: true });
      expect(token.operation).toBeUndefined();
    }
    const client = await connect();
    for (const input of [{ resource: "users" }, { resource: "users", id: "ana@pve" }, { resource: "groups" }, { resource: "roles" }, { resource: "roles", id: "Livre" }, { resource: "tokens" }, { resource: "acl" }, { resource: "permissions" }]) await call(READ, input, client);
    for (const [resource, action_] of WRITE_COMMANDS.map((name) => name.split(" "))) {
      const target = { user: { user: "ana@pve" }, group: { group: "ops" }, role: { role: "Livre" }, token: { user: "ana@pve", token: "ci" }, acl: { path: "/vms", role: "Operador", group: "ops" } }[resource!]!;
      const value = action_ === "set" ? (resource === "role" ? { add_privs: ["VM.Console"] } : { comment: "x" }) : resource === "role" && action_ === "create" ? { privs: ["VM.Audit"] } : {};
      await action({ resource, action: action_, ...target, ...value }, client);
    }
    const called = calls.map((argv) => (argv[3] === "permissions" ? "permissions" : argv.slice(3, 5).join(" ")));
    expect(called.sort()).toEqual([...Object.keys(READ_COMMANDS), ...WRITE_COMMANDS].sort());
  });

  // SPECSFY: AC-017
  test("AC-017 a change that may take the access of the connection away is refused, with where a person allows it", async () => {
    const client = await connect();
    for (const input of [
      { resource: "acl", action: "revoke", path: "/", role: "Administrator", token: "root@pam!setupvibe" }, { resource: "group", action: "remove", group: "admins" },
      { resource: "user", action: "set", user: "root@pam", groups: [] }, { resource: "token", action: "set", user: "root@pam", token: "setupvibe", privsep: true },
    ]) {
      const plan = await action(input, client);
      expect(succeeded(plan).plan.needsAllowSelf).toBe(true);
      for (const text of ["CLI", "TUI", "web"]) expect(plan.structuredContent!.note).toContain(text);
      refusedBy(await action({ ...input, ...REAL }, client), "may lose its access", "never runs it", "CLI", "TUI", "web");
    }
    expect(succeeded(await action(GRANT, client))).toBeDefined();
    expect((await action(GRANT, client)).structuredContent!.note).toBeUndefined();
    for (const [input, text] of [[{ resource: "user", action: "remove", user: "root@pam" }, "never removed"], [{ resource: "user", action: "set", user: "root@pam", enabled: false }, "never turned off"], [{ resource: "token", action: "remove", user: "root@pam", token: "setupvibe" }, "token of this connection"], [{ resource: "role", action: "remove", role: "Operador" }, "in use on /vms"]] as const) refusedBy(await action({ ...input, ...REAL }, client), text);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, and a real run needs confirm", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "user", user: "ana@pve" }, "action"], [{ action: "remove", user: "ana@pve" }, "resource"], [{ resource: "acl", action: "create" }, "acl takes grant, revoke"], [{ resource: "user", action: "grant" }, "user takes create, set, remove"], [{ resource: "role", action: "revoke" }, "role takes create, set, remove"],
      [{ resource: "user", action: "create" }, "needs user"], [{ resource: "group", action: "remove" }, "needs group"], [{ resource: "role", action: "create", role: "Leitor" }, "needs privs"], [{ resource: "token", action: "remove", user: "ana@pve" }, "needs token"], [{ resource: "acl", action: "grant", user: "ana@pve" }, "needs path and role"],
      [{ ...GRANT, user: undefined }, "user, group or token"], [{ ...GRANT, group: "ops" }, "only one of user, group or token"],
      [{ resource: "user", action: "set", user: "ana@pve" }, "Nothing to change"], [{ resource: "group", action: "set", group: "ops" }, "Nothing to change"], [{ resource: "role", action: "set", role: "Livre" }, "Nothing to change"], [{ resource: "token", action: "set", user: "ana@pve", token: "ci" }, "Nothing to change"],
      [{ ...GRANT, dry_run: false }, "confirm: true"], [{ resource: "user", action: "remove", user: "ana@pve", dry_run: false }, "confirm: true"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a field of another action is refused, not ignored, also when false or empty, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { user: "ana@pve", group: "ops", role: "Livre", token: "ci", path: "/", email: "", firstname: "", lastname: "", comment: "", groups: [], expire: "never", enabled: false, privs: ["VM.Audit"], add_privs: ["VM.Audit"], remove_privs: ["VM.Audit"], privsep: false, propagate: false };
    const person = ["user", "email", "firstname", "lastname", "comment", "groups", "expire", "enabled"];
    for (const [resource, name, own] of [
      ["user", "create", person], ["user", "set", person], ["user", "remove", ["user"]], ["group", "create", ["group", "comment"]], ["group", "set", ["group", "comment"]], ["group", "remove", ["group"]],
      ["role", "create", ["role", "privs"]], ["role", "set", ["role", "privs", "add_privs", "remove_privs"]], ["role", "remove", ["role"]], ["token", "set", ["user", "token", "comment", "expire", "privsep"]], ["token", "remove", ["user", "token"]],
      ["acl", "grant", ["path", "role", "user", "group", "token", "propagate"]], ["acl", "revoke", ["path", "role", "user", "group", "token"]],
    ] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource, action: name, [field]: values[field] }, client), `${resource} ${name} does not take ${field}`);
    }
    for (const [field, value] of Object.entries({ realm: "pve", user: "--yes", groups: ["a,b"], expire: "31/12/2027", comment: "a\nb", enabled: "no" })) refusedBy(await action({ resource: "user", action: "set", user: "ana@pve", [field]: value }, client), field);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "user", action: "create", user: "ana@pve" }, "already exists"], [{ resource: "user", action: "set", user: "eva@pve", comment: "x" }, "Existing: ana@pve"], [{ resource: "role", action: "set", role: "PVEVMUser", add_privs: ["Sys.Audit"] }, "comes with Proxmox"],
      [{ resource: "role", action: "create", role: "Leitor", privs: ["VM.Nada"] }, "no privilege VM.Nada"], [{ ...GRANT, path: "/films" }, "no permissions on"], [{ ...GRANT, role: "Nada" }, "Existing: Administrator"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action({ ...input, ...REAL }, client), text);
    expect(writes()).toEqual([]);
  });
});
