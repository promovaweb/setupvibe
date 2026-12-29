/**
 * MCP tools of the cloud-init of Proxmox VMs: the reach by transport and
 * edition, the plan by default, the confirmation, the parity and no way in or
 * out for the password (spec 0097, AC-019 to AC-021).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { mkdtempSync, rmSync } from "node:fs";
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

const READ = "proxmox_guest_cloudinit";
const ACTION = "proxmox_guest_cloudinit_action";
const TOOLS = [READ, ACTION];
/** Tools of specs 0098 and 0099, counted in their own tests. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_console", "proxmox_network", "proxmox_network_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const WRITES = ["drive", "regenerate", "set"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const KEY_A = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB luiz@notebook";
const KEY_B = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC ci@build";
const FAKE_PASSWORD = "FAKE-PASSWORD-VALUE";
const REAL = { dry_run: false, confirm: true };
const VM = "/nodes/pve1/qemu/100";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];
let clients: Client[];

/** One simulated node: VM 100 has cloud-init and VM 110 has no drive. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method === "PUT") return ok(null);
  if (init.method !== "GET") return ok("UPID:pve1:0001:0002:0003:qmconfig:100:root@pam:");
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/resources" && params.type === "storage") return ok([{ node: "pve1", storage: "local-lvm", content: "images", plugintype: "dir", status: "available" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }, { vmid: 110, type: "qemu", node: "pve1", name: "bare", status: "stopped" }]);
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  if (path.endsWith("/status/current")) return ok({ status: "stopped" });
  if (path === `${VM}/config`) return ok({ name: "web", ide2: "local-lvm:vm-100-cloudinit,media=cdrom,size=4M", net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0", net1: "virtio=BC:24:11:AA:BB:CD,bridge=vmbr1", ciuser: "deploy", cipassword: FAKE_PASSWORD });
  if (path === "/nodes/pve1/qemu/110/config") return ok({ name: "bare", scsi0: "local-lvm:vm-110-disk-0,size=10G" });
  if (path === `${VM}/cloudinit`) return ok([{ key: "ciuser", value: "deploy", pending: "admin" }]);
  if (path === `${VM}/cloudinit/dump`) return ok({ user: `#cloud-config\nuser: deploy\npassword: ${FAKE_PASSWORD}\n`, network: "version: 1\nconfig:\n", meta: "instance-id: 0123\n" }[params.type!]);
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
const action = (input: Record<string, unknown>) => call(ACTION, { vmid: 100, ...input });
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, text: string) => {
  expect(reply.isError, text).toBe(true);
  expect(reply.content[0]!.text).toContain(text);
};
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cloudinit-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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
  // SPECSFY: AC-019
  test("AC-019 the four editions have the two tools, whatever the Docker access, and SetupVibe registers them", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed.filter((n) => !AFTER.includes(n))).toHaveLength(33);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect((catalog.tools as Array<{ name: string }>).filter((t) => !AFTER.includes(t.name))).toHaveLength(82);
  });

  // SPECSFY: AC-019
  test("AC-019 the read brings the data of the command", async () => {
    const data = succeeded(await call(READ, { vmid: 100 }));
    expect(data).toMatchObject({ connection: "casa", vmid: 100, drive: { id: "ide2" }, user: "deploy", passwordSet: true, pending: ["user"] });
    expect(data).toEqual((await runCli(["server", "proxmox", "guest", "cloudinit", "100"])).envelope!.data);
    expect(calls[0]).toEqual(["server", "proxmox", "guest", "cloudinit", "100"]);
  });

  // SPECSFY: AC-019
  test("AC-019 with dump it brings the generated configuration", async () => {
    for (const [dump, text] of [["network", "version: 1\nconfig:\n"], ["meta", "instance-id: 0123\n"], ["user", "#cloud-config\nuser: deploy\npassword: (oculta)\n"]] as const) {
      expect(succeeded(await call(READ, { vmid: 100, connection: "casa", dump })), dump).toEqual({ connection: "casa", vmid: 100, type: dump, text });
      expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "cloudinit", "dump", "100", "--connection", "casa", "--type", dump]);
    }
    refusedBy(await call(READ, { vmid: 100, dump: "vendor" }), "dump");
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { vmid: 100 }], [READ, { vmid: 100, dump: "meta" }], [ACTION, { vmid: 100, action: "set", ssh_keys: [KEY_A, KEY_B], ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations]).sort();
      expect(await schemas(http)).toEqual(await schemas(stdio));
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command, options FROM operations").all() as Array<Record<string, string>>;
      expect(runs).toHaveLength(1);
      expect([runs[0]!.actor, runs[0]!.status, JSON.parse(runs[0]!.command!)]).toEqual(["mcp", "succeeded", ["proxmox", "guest", "cloudinit", "set"]]);
      // The record has every key, not only the last one.
      expect(JSON.parse(runs[0]!.options!)["--ssh-key"]).toBe(`${KEY_A}\n${KEY_B}`);
    } finally {
      await fx.stop();
    }
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-020
  test("AC-020 without dry_run every action answers the plan and nothing is written", async () => {
    expect(succeeded(await action({ action: "set", user: "admin" }))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "user", from: "deploy", to: "admin" }], regenerates: true } });
    expect(succeeded(await action({ action: "drive", vmid: 110, storage: "local-lvm" }))).toMatchObject({ dryRun: true, plan: { action: "create", drive: "ide2" } });
    expect(succeeded(await action({ action: "regenerate" }))).toMatchObject({ dryRun: true, plan: { drive: "ide2", pending: ["user"] } });
    expect(calls.map((argv) => argv.at(-1))).toEqual(["--dry-run", "--dry-run", "--dry-run"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 with confirm set saves every field and regenerates the image", async () => {
    const data = succeeded(await action({ action: "set", connection: "casa", user: "admin", ssh_keys: [KEY_A, KEY_B], ip: ["net0=192.168.1.20/24,gw=192.168.1.1", "net1=dhcp"], ip6: ["net0=auto"], nameserver: "1.1.1.1", searchdomain: "home.lan", upgrade: false, clear_password: true, ...REAL }));
    expect(data).toMatchObject({ changed: true, regenerated: true });
    expect(writes()).toEqual([
      {
        line: `POST ${VM}/config`,
        params: { ciuser: "admin", sshkeys: encodeURIComponent(`${KEY_A}\n${KEY_B}`), ipconfig0: "ip=192.168.1.20/24,gw=192.168.1.1,ip6=auto", ipconfig1: "ip=dhcp", nameserver: "1.1.1.1", searchdomain: "home.lan", ciupgrade: "0", delete: "cipassword" },
      },
      { line: `PUT ${VM}/cloudinit`, params: {} },
    ]);
  });

  // SPECSFY: AC-020
  test("AC-020 with confirm the other actions run their commands, and so do the flags of set", async () => {
    succeeded(await action({ action: "drive", vmid: 110, storage: "local-lvm", drive: "scsi1", ...REAL }));
    succeeded(await action({ action: "drive", remove: true, ...REAL }));
    succeeded(await action({ action: "regenerate", ...REAL }));
    succeeded(await action({ action: "set", user: "", no_ssh_keys: true, upgrade: true, no_regenerate: true, ...REAL }));
    expect(calls.map((argv) => argv.slice(4))).toEqual([
      ["drive", "110", "--storage", "local-lvm", "--drive", "scsi1", "--yes"],
      ["drive", "100", "--remove", "--yes"],
      ["regenerate", "100", "--yes"],
      ["set", "100", "--user=", "--upgrade", "on", "--no-ssh-keys", "--no-regenerate", "--yes"],
    ]);
    expect(writes().map((w) => [w.line, w.params])).toEqual([
      ["POST /nodes/pve1/qemu/110/config", { scsi1: "local-lvm:cloudinit" }], [`POST ${VM}/config`, { delete: "ide2" }], [`PUT ${VM}/cloudinit`, {}], [`POST ${VM}/config`, { delete: "ciuser" }],
    ]);
  });

  // SPECSFY: AC-020
  test("AC-020 a real run without confirm is refused, and so is what is missing", async () => {
    for (const input of [{ action: "set", user: "admin" }, { action: "drive", remove: true }, { action: "regenerate" }]) refusedBy(await action({ ...input, dry_run: false }), "confirm: true");
    refusedBy(await action({ action: "set" }), "Nothing to change");
    refusedBy(await action({ action: "set", no_regenerate: true, no_ssh_keys: false }), "Nothing to change");
    refusedBy(await action({ action: "set", ssh_keys: [KEY_A], no_ssh_keys: true }), "ssh_keys or no_ssh_keys");
    for (const input of [{}, { drive: "ide2" }, { remove: false }, { storage: "local-lvm", remove: true }]) refusedBy(await action({ action: "drive", ...input }), "storage or remove");
    refusedBy(await action({ action: "drive", remove: true, drive: "ide2" }), "drive only goes with storage");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 a field of another action is refused, not ignored, also when false", async () => {
    const set = { user: "a", ssh_keys: [KEY_A], no_ssh_keys: false, ip: ["net0=dhcp"], ip6: ["net0=auto"], nameserver: "1.1.1.1", searchdomain: "a.lan", upgrade: false, clear_password: false, no_regenerate: false };
    const drive = { storage: "local-lvm", drive: "ide2", remove: false };
    for (const [field, value] of Object.entries(set)) {
      refusedBy(await action({ action: "drive", storage: "local-lvm", [field]: value }), `drive does not take ${field}`);
      refusedBy(await action({ action: "regenerate", [field]: value }), `regenerate does not take ${field}`);
    }
    for (const [field, value] of Object.entries(drive)) {
      refusedBy(await action({ action: "set", user: "a", [field]: value }), `set does not take ${field}`);
      refusedBy(await action({ action: "regenerate", [field]: value }), `regenerate does not take ${field}`);
    }
    expect(calls).toEqual([]);
  });
});

describe("editions, parity and password", () => {
  // SPECSFY: AC-021
  test("AC-021 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const [name, input] of [[READ, {}], [ACTION, { action: "regenerate" }]] as const) expect((await call(name, { edition: "macos", vmid: 100, ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 the table has the five commands in the four editions, and each one has its tool", async () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const base = "GET /api/v1/proxmox/:connection/guests/:vmid";
      expect(actions.find((a) => a.label === "proxmox guest cloudinit"), edition).toMatchObject({ route: base, changes: false });
      expect(actions.find((a) => a.label === "proxmox guest cloudinit dump"), edition).toMatchObject({ route: `${base}/cloudinit-dump`, changes: false });
      for (const write of WRITES) {
        expect(commandShape(edition, ["proxmox", "guest", "cloudinit", write]), `${edition} ${write}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox guest cloudinit ${write}`), `${edition} ${write}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
    }
    await call(READ, { vmid: 100 });
    await call(READ, { vmid: 100, dump: "user" });
    await action({ action: "set", user: "a" });
    await action({ action: "drive", remove: true });
    await action({ action: "regenerate" });
    expect(calls.map((argv) => argv.slice(3, 5).join(" "))).toEqual(["cloudinit 100", "cloudinit dump", "cloudinit set", "cloudinit drive", "cloudinit regenerate"]);
  });

  // SPECSFY: AC-021
  test("AC-021 no tool has a password field, and a call with one is refused without its value", async () => {
    const client = await connect();
    const listed = (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name));
    expect(listed).toHaveLength(2);
    expect(Object.keys(listed.find((t) => t.name === READ)!.inputSchema.properties!).sort()).toEqual(["connection", "dump", "edition", "vmid"]);
    expect(Object.keys(listed.find((t) => t.name === ACTION)!.inputSchema.properties!).sort()).toEqual([
      "action", "clear_password", "confirm", "connection", "drive", "dry_run", "edition", "ip", "ip6", "nameserver", "no_regenerate", "no_ssh_keys", "remove", "searchdomain", "ssh_keys", "storage", "upgrade", "user", "vmid",
    ]);
    for (const field of ["password", "cipassword"]) {
      for (const [name, input] of [[ACTION, { action: "set", user: "a" }], [ACTION, { action: "regenerate" }], [READ, {}]] as const) {
        const reply = await call(name, { vmid: 100, ...input, [field]: FAKE_PASSWORD }, client);
        refusedBy(reply, field);
        expect(JSON.stringify(reply)).not.toContain(FAKE_PASSWORD);
      }
    }
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 over HTTP a password or a private key is refused before anything is recorded", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      for (const extra of [{ password: FAKE_PASSWORD }, { cipassword: FAKE_PASSWORD }, { ssh_keys: [`-----BEGIN OPENSSH PRIVATE KEY-----\n${FAKE_PASSWORD}`] }, { ssh_keys: [`${KEY_A}\n${FAKE_PASSWORD}`] }]) {
        const reply = await call(ACTION, { vmid: 100, action: "set", user: "a", ...extra, ...REAL }, client);
        refusedBy(reply, Object.keys(extra)[0]!);
        expect(JSON.stringify(reply)).not.toContain(FAKE_PASSWORD);
      }
      expect([fx.exec.runs, fx.db.query("SELECT * FROM operations").all()]).toEqual([[], []]);
      expect(fx.log()).not.toContain(FAKE_PASSWORD);
    } finally {
      await fx.stop();
    }
  });

  // SPECSFY: AC-021
  test("AC-021 the read and the plan that takes the password out say passwordSet and never the value", async () => {
    const replies = [await call(READ, { vmid: 100 }), await call(READ, { vmid: 100, dump: "user" }), await action({ action: "set", clear_password: true }), await action({ action: "set", clear_password: true, ...REAL })];
    expect(succeeded(replies[0]!).passwordSet).toBe(true);
    expect(succeeded(replies[2]!).plan.changes).toEqual([{ field: "password", from: true, to: false }]);
    for (const reply of replies) expect(JSON.stringify(reply)).not.toContain(FAKE_PASSWORD);
  });
});
