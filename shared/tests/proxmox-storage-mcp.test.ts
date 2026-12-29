/**
 * MCP tools of the defined storages of Proxmox: the reach by transport and
 * edition, the plan by default, the confirmation, no way in for a password and
 * the parity (spec 0100, AC-015 to AC-017).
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
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const READ = "proxmox_storage_config";
const ACTION = "proxmox_storage_action";
const TOOLS = [READ, ACTION];
/** Tools of the specs after this one. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const WRITES = ["create", "set", "remove"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const REAL = { dry_run: false, confirm: true };
const PASSWORD = "Hunter2-secret";
const NFS = { action: "create", storage: "nas2", type: "nfs", server: "10.0.0.5", export: "/volume1/pve" };

const STORAGES = [
  { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup,vztmpl", digest: "d1" },
  { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "rootdir,images", digest: "d1" },
  { storage: "nas", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", options: "vers=4.2", content: "iso,backup", nodes: "pve1", shared: 1, digest: "d1" },
  { storage: "pbs", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", namespace: "lab", content: "backup", shared: 1, password: PASSWORD, digest: "d1" },
];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];
let clients: Client[];

/** One simulated node with VM 100, which has a disk in `local-lvm`. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push({ line: `${init.method} ${path}`, params: Object.fromEntries(new URLSearchParams(init.body ?? url.search)) });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") return ok(null);
  if (path === "/storage") return ok(STORAGES);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
  if (path === "/cluster/backup") return ok([{ id: "nightly", schedule: "02:00", storage: "nas", all: 1, enabled: 1 }]);
  if (path === "/nodes/pve1/qemu/100/config") return ok({ scsi0: "local-lvm:vm-100-disk-0,size=8G" });
  if (path === "/nodes/pve1/storage") return ok(STORAGES.map((s) => ({ storage: s.storage, active: 1, enabled: 1, total: 10, used: 1, avail: 9 })));
  if (path.endsWith("/content")) return ok([]);
  throw new Error(`no route ${init.method} ${path}`);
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
const refusedBy = (reply: Reply, text: string) => {
  expect(reply.isError, text).toBe(true);
  expect(reply.content[0]!.text).toContain(text);
};
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));
/** Every file of a folder as text, with the database and the logs. */
const filesText = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-storage-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 87", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining([...TOOLS, "proxmox_storage"]));
        expect(listed).toHaveLength(38);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [] as Array<{ name: string }>, resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools.filter((t) => !AFTER.includes(t.name))).toHaveLength(87);
  });

  // SPECSFY: AC-015
  test("AC-015 the read brings the storages with type, content, nodes, state and usage", async () => {
    const data = succeeded(await call(READ, {}));
    expect(data).toMatchObject({ connection: "casa", offlineNodes: [], nodesNotRead: [] });
    expect(data.storages.find((s: { name: string }) => s.name === "nas")).toMatchObject({ type: "nfs", content: ["backup", "iso"], nodes: ["pve1"], enabled: true, usage: [{ node: "pve1", active: true, total: 10 }] });
    expect(data).toEqual((await runCli(["server", "proxmox", "storage", "list"])).envelope!.data);
    expect(succeeded(await call(READ, { connection: "casa", type: "dir", content: "iso", node: "pve1" })).storages.map((s: { name: string }) => s.name)).toEqual(["local"]);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "storage", "list", "--connection", "casa", "--type", "dir", "--content", "iso", "--node", "pve1"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 with storage it brings the fields of the type and what uses it, without the password", async () => {
    expect(succeeded(await call(READ, { storage: "nas" })).storage).toMatchObject({ name: "nas", fields: { export: "/volume1/pve" }, usedBy: { jobs: [{ id: "nightly" }] } });
    expect(calls).toEqual([["server", "proxmox", "storage", "show", "nas"]]);
    const pbs = await call(READ, { storage: "pbs" });
    expect(succeeded(pbs).storage.hasPassword).toBe(true);
    expect(JSON.stringify([pbs, await call(READ, {})])).not.toContain(PASSWORD);
    for (const [field, value] of [["type", "nfs"], ["content", "iso"], ["node", "pve1"]]) refusedBy(await call(READ, { storage: "nas", [field!]: value }), field!);
    refusedBy(await call(READ, { type: "ftp" }), "type");
    refusedBy(await call(READ, { storage: "--json" }), "storage");
    refusedBy(await call(READ, { storage: "nas9" }), "Existing: local");
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, {}], [READ, { storage: "nas" }], [ACTION, { ...NFS, content: ["backup", "iso"], ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => b[0].localeCompare(a[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command, options FROM operations").all() as Array<Record<string, string>>;
      expect(runs).toHaveLength(1);
      expect([runs[0]!.actor, runs[0]!.status, JSON.parse(runs[0]!.command!)]).toEqual(["mcp", "succeeded", ["proxmox", "storage", "create"]]);
      expect(JSON.parse(runs[0]!.options!)["--content"]).toBe("backup,iso");
    } finally {
      await fx.stop();
    }
  });
});

describe("actions without a password", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run every action answers the plan and nothing is saved", async () => {
    expect(succeeded(await action(NFS))).toMatchObject({ dryRun: true, plan: { name: "nas2", type: "nfs", content: ["images"], contentDefault: true } });
    expect(succeeded(await action({ action: "set", storage: "nas", content: ["iso"] }))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "content" }] } });
    // `confirm` alone does not run anything.
    expect(succeeded(await action({ action: "remove", storage: "nas", confirm: true }))).toMatchObject({ dryRun: true, plan: { warning: expect.stringContaining("nightly") } });
    expect(calls.map((argv) => argv.at(-1))).toEqual(Array(3).fill("--dry-run"));
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    succeeded(await action({ ...NFS, content: ["backup", "iso"], nodes: ["pve1"], enabled: false, mount_options: "vers=4.2", prune_backups: "keep-last=3", ...REAL }));
    succeeded(await action({ action: "set", connection: "casa", storage: "nas", nodes: [], mount_options: "", enabled: true, ...REAL }));
    succeeded(await action({ action: "set", storage: "local-lvm", enabled: false, force: true, ...REAL }));
    succeeded(await action({ action: "remove", storage: "nas", ...REAL }));
    expect(writes()).toEqual([
      { line: "POST /storage", params: { storage: "nas2", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", options: "vers=4.2", "prune-backups": "keep-last=3", content: "backup,iso", nodes: "pve1", disable: "1" } },
      { line: "PUT /storage/nas", params: { delete: "options,nodes", digest: "d1" } },
      { line: "PUT /storage/local-lvm", params: { disable: "1", digest: "d1" } },
      { line: "DELETE /storage/nas", params: {} },
    ]);
    for (const [input, options] of [
      [{ type: "dir", path: "/mnt/data" }, ["--type=dir", "--path=/mnt/data"]], [{ type: "lvmthin", vgname: "pve", thinpool: "data", enabled: true }, ["--type=lvmthin", "--vgname=pve", "--thinpool=data"]], [{ type: "zfspool", pool: "tank/vm" }, ["--type=zfspool", "--pool=tank/vm"]],
      // A guest: it has no user, so it has no password.
      [{ type: "cifs", server: "10.0.0.5", share: "pub", smb_version: "3.0" }, ["--type=cifs", "--server=10.0.0.5", "--share=pub", "--smb-version=3.0"]],
    ] as const) {
      succeeded(await action({ action: "create", storage: "new1", ...input }));
      const argv = calls.at(-1)!;
      expect(argv.slice(0, 5)).toEqual(["server", "proxmox", "storage", "create", "new1"]);
      expect([...argv.slice(5)].sort()).toEqual([...options, "--dry-run"].sort());
    }
    succeeded(await action({ action: "set", storage: "pbs", namespace: "", username: "other@pbs", fingerprint: "" }));
    expect(calls.at(-1)!.slice(5).sort()).toEqual(["--dry-run", "--fingerprint=", "--namespace=", "--username=other@pbs"]);
  });

  // SPECSFY: AC-016
  test("AC-016 creating a pbs, or a cifs with a user, is refused with where a person does it", async () => {
    for (const input of [{ type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs" }, { type: "pbs" }, { type: "cifs", server: "10.0.0.5", share: "pve", username: "pve" }]) {
      for (const extra of [{}, REAL]) {
        const reply = await action({ action: "create", storage: "new1", ...input, ...extra });
        for (const text of ["password", "CLI", "TUI", "web"]) refusedBy(reply, text);
      }
    }
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 the schema has no password or key, and a call with one is refused without its value, over both transports", async () => {
    const stdio = await connect();
    const fx = await startMcpFixture({ edition: "server" });
    try {
      for (const client of [stdio, await fx.client()]) {
        const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
        expect(Object.keys(properties!).filter((name) => /pass|secret|key|token/.test(name))).toEqual([]);
        for (const field of ["password", "password_env", "password_stdin", "encryption_key", "secret"]) {
          for (const input of [{ action: "set", storage: "pbs" }, NFS]) {
            const reply = await action({ ...input, [field]: PASSWORD, ...REAL }, client);
            for (const text of [field, "CLI", "TUI", "web"]) refusedBy(reply, text);
            expect(JSON.stringify(reply)).not.toContain(PASSWORD);
          }
        }
        const mount = await action({ ...NFS, mount_options: `vers=3,password=${PASSWORD}`, ...REAL }, client);
        refusedBy(mount, "mount_options");
        expect(JSON.stringify(mount)).not.toContain(PASSWORD);
      }
      expect([calls, fx.exec.runs, fx.db.query("SELECT * FROM operations").all(), writes()]).toEqual([[], [], [], []]);
      expect(filesText(home)).not.toContain(PASSWORD);
      expect(filesText(join(process.env[HOME_VARIABLE]!))).not.toContain(PASSWORD);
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
    for (const [name, input] of [[READ, {}], [ACTION, { action: "remove", storage: "nas" }]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the five commands in the four editions, and each one has its tool", async () => {
    const base = "/api/v1/proxmox/:connection/storages";
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(actions.find((a) => a.label === "proxmox storage list"), edition).toMatchObject({ route: `GET ${base}`, changes: false });
      expect(actions.find((a) => a.label === "proxmox storage show"), edition).toMatchObject({ route: `GET ${base}/:storage`, changes: false });
      for (const write of WRITES) {
        expect(commandShape(edition, ["proxmox", "storage", write]), `${edition} ${write}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox storage ${write}`), `${edition} ${write}`).toMatchObject({ operation: true, changes: true, required: ["--yes"], ...(write === "create" ? { route: `POST ${base}` } : {}) });
      }
    }
    await call(READ, {});
    await call(READ, { storage: "nas" });
    await action(NFS);
    await action({ action: "set", storage: "nas", enabled: false });
    await action({ action: "remove", storage: "nas" });
    expect(calls.map((argv) => argv[3])).toEqual(["list", "show", ...WRITES]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, and a real run needs confirm", async () => {
    refusedBy(await action({ action: "create", storage: "nas2" }), "create needs type");
    for (const name of WRITES) refusedBy(await action({ action: name, ...(name === "create" ? { type: "nfs" } : {}) }), "storage");
    refusedBy(await action({ action: "set", storage: "nas" }), "Nothing to change");
    refusedBy(await action({ action: "set", storage: "nas", force: true }), "Nothing to change");
    for (const input of [NFS, { action: "set", storage: "nas", enabled: false }, { action: "remove", storage: "nas" }]) refusedBy(await action({ ...input, dry_run: false }), "confirm: true");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a field of another action is refused, not ignored, also when false or empty, and the schema is closed", async () => {
    const client = await connect();
    const fixed = { type: "nfs", path: "/x", server: "a", export: "/x", share: "x", datastore: "x", vgname: "vg", thinpool: "tp", pool: "tank" };
    const values = { content: ["iso"], nodes: [], enabled: false, mount_options: "", username: "x", domain: "", smb_version: "3.0", namespace: "", fingerprint: "", prune_backups: "" };
    for (const [base, foreign] of [[NFS, { force: false }], [{ action: "set", storage: "nas", content: ["iso"] }, fixed], [{ action: "remove", storage: "nas" }, { ...fixed, ...values, force: false }]] as const) {
      for (const [field, value] of Object.entries(foreign)) refusedBy(await action({ ...base, [field]: value }, client), `${base.action} does not take ${field}`);
    }
    for (const [field, value] of Object.entries({ comment: "x", content: [], nodes: ["pve1,pve2"], smb_version: "9", mount_options: "a\nb", storage: "--yes" })) refusedBy(await action({ action: "set", storage: "nas", [field]: value }, client), field);
    refusedBy(await action({ action: "create", storage: "x2", type: "rbd" }, client), "type");
    refusedBy(await call(READ, { password: "x" }, client), "password");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    refusedBy(await action({ ...NFS, storage: "nas", ...REAL }), "already exists");
    refusedBy(await action({ ...NFS, path: "/x", ...REAL }), "--path is not an option");
    refusedBy(await action({ action: "remove", storage: "local", ...REAL }), "storage of the system");
    refusedBy(await action({ action: "remove", storage: "local-lvm", ...REAL }), "100 (web)");
    refusedBy(await action({ action: "set", storage: "local-lvm", enabled: false, ...REAL }), "--force");
    refusedBy(await action({ action: "set", storage: "nas9", enabled: false, ...REAL }), "Existing: local");
    expect(writes()).toEqual([]);
  });
});
