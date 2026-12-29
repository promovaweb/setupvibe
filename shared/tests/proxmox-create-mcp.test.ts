/**
 * MCP tools of the creation and of the resources of Proxmox guests: the same
 * data as the commands, the plan by default, the fields of each kind, no way
 * in for a password, the reach by transport and edition, and the parity of the
 * new commands (spec 0094, AC-022 to AC-024).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { availableScreens } from "../core/tui/screens/index";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { editionRoutes } from "../service/api/routes";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const TOOLS = ["proxmox_bridges", "proxmox_guest_config", "proxmox_guest_create", "proxmox_images"];
/** Proxmox tools up to spec 0093. */
const BEFORE = 21;
/** Tools of spec 0095, counted in proxmox-hardware-mcp.test.ts. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_guest_disk", "proxmox_guest_nic", "proxmox_image_catalog", "proxmox_image_manage", "proxmox_guest_media", "proxmox_guest_boot", "proxmox_guest_cloudinit", "proxmox_guest_cloudinit_action", "proxmox_console", "proxmox_network", "proxmox_network_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "proxmox_connection_edit"];
const READS: Record<string, string> = {
  "image list": "GET /api/v1/proxmox/:connection/images",
  bridges: "GET /api/v1/proxmox/:connection/bridges",
};
const WRITES = ["ct create", "guest resize", "guest set", "vm create"];
const COMMANDS = [...Object.keys(READS), ...WRITES].sort();
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const ISO = "local:iso/debian-13.iso";
const TEMPLATE = "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst";
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGZha2VrZXlmYWtla2V5ZmFrZWtleWZha2VrZXlmYWtl luiz";
const VM = { kind: "vm", node: "pve1", name: "web01", storage: "local-lvm", disk: 32 };
const CT = { kind: "ct", node: "pve1", name: "app01", storage: "local-lvm", disk: 8, template: TEMPLATE };
const REAL = { dry_run: false, confirm: true };

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let guests: Array<Record<string, unknown>>;
let config: Record<string, string>;
let polls: number;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];

/** One simulated node with VM 100, an ISO, a template and a bridge. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  const task = (kind: string, id: string) => ((polls = 0), ok(`UPID:pve1:0001:0002:0003:${kind}:${id}:root@pam:`));
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/nextid") return ok("105");
  if (path === "/cluster/resources" && params.type === "storage") {
    return ok([{ node: "pve1", storage: "local", plugintype: "dir", content: "iso,vztmpl", status: "available" }, { node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" }]);
  }
  if (path === "/cluster/resources") return ok(guests);
  if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: "OK" } : { status: "running" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "network") return ok([{ iface: "vmbr0", type: "bridge", active: 1, cidr: "192.168.1.10/24" }]);
  if (rest === "storage/local/content") return ok([{ volid: ISO, content: "iso", size: 700 }, { volid: TEMPLATE, content: "vztmpl", size: 130 }].filter((i) => i.content === params.content));
  if (init.method === "POST" && (rest === "qemu" || rest === "lxc")) {
    guests.push({ vmid: Number(params.vmid), type: rest, node: "pve1", name: params.name ?? params.hostname, status: params.start ? "running" : "stopped" });
    return task("create", params.vmid!);
  }
  const [, id, what] = rest.match(/^(?:qemu|lxc)\/(\d+)\/(.+)$/) ?? [];
  if (what === "status/current") return ok({ status: guests.find((g) => g.vmid === Number(id))!.status });
  if (what === "config" && init.method === "GET") return ok(config);
  if (what === "config") {
    const { delete: gone, ...set } = params;
    Object.assign(config, set);
    if (gone) delete config[gone];
    return ok(null);
  }
  if (what === "resize") {
    config.scsi0 = "local-lvm:vm-100-disk-0,size=42G";
    return task("resize", id!);
  }
  throw new Error(`no route ${init.method} ${path}`);
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch: pve, sleep: async () => {} })] } as Command;
  try {
    const r = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: r.code ?? 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(r.data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent: Record<string, any>; isError?: boolean };
type Registered = { inputSchema: Record<string, z.ZodType>; annotations?: Record<string, boolean>; call(input?: Record<string, unknown>): Promise<Reply> };

/** Registered tools; a call goes through the input schema, as the SDK does. */
function tools(defaultEdition: EditionId | undefined = "server"): Record<string, Registered> {
  const out: Record<string, Registered> = {};
  const server = {
    registerTool: (name: string, definition: Omit<Registered, "call">, handler: (input: unknown) => Promise<Reply>) =>
      void (out[name] = { ...definition, call: async (input = {}) => handler(z.object(definition.inputSchema).parse(input)) }),
    registerResource: () => {},
  };
  registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition } as never, runCli);
  return out;
}
/** Calls one tool; a missing tool fails here with its name. */
async function call(name: string, input: Record<string, unknown> = {}): Promise<Reply> {
  const tool = tools()[name];
  expect(tool, `tool ${name}`).toBeDefined();
  return tool!.call(input);
}
const create = (input: Record<string, unknown>) => call("proxmox_guest_create", input);
const configure = (input: Record<string, unknown>) => call("proxmox_guest_config", input);
const added = (names: string[]) => names.filter((n) => TOOLS.includes(n)).sort();
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));
const refusedBy = (reply: Reply, field: string) => {
  expect([reply.isError, reply.structuredContent.exitCode], field).toEqual([true, ExitCode.USAGE]);
  expect(reply.structuredContent.error).toContain(field);
};
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent.data;
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-create-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  guests = [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }];
  config = { name: "web", cores: "2", memory: "2048", description: "antiga", onboot: "1", scsi0: "local-lvm:vm-100-disk-0,size=32G" };
  polls = 0;
  requests = [];
  calls = [];
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("new tools", () => {
  // SPECSFY: AC-022
  test("AC-022 stdio and HTTP list the four tools with the same schema, whatever the Docker access", async () => {
    const stdio = tools();
    expect(added(Object.keys(stdio))).toEqual(TOOLS);
    for (const name of TOOLS) expect(stdio[name]!.annotations?.readOnlyHint === true, name).toBe(["proxmox_bridges", "proxmox_images"].includes(name));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const listed = (await (await fx.client()).listTools()).tools;
      expect(added(listed.map((t) => t.name))).toEqual(TOOLS);
      for (const name of TOOLS) expect(Object.keys(listed.find((t) => t.name === name)!.inputSchema.properties!).sort(), name).toEqual(Object.keys(stdio[name]!.inputSchema).sort());
    } finally {
      await fx.stop();
    }
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        expect(added(buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name)), `${edition} ${dockerTools}`).toEqual(TOOLS);
      }
    }
  });

  // SPECSFY: AC-022
  test("AC-022 proxmox_images brings the ISOs, the templates or both", async () => {
    const isos = succeeded(await call("proxmox_images", { connection: "casa", kind: "iso", storage: "local", node: "pve1" }));
    expect(calls).toEqual([["server", "proxmox", "image", "list", "--connection", "casa", "--kind", "iso", "--storage", "local", "--node", "pve1"]]);
    expect(isos).toEqual({ connection: "casa", images: [{ volume: ISO, name: "debian-13.iso", kind: "iso", storage: "local", node: "pve1", sizeBytes: 700 }] });
    const all = succeeded(await call("proxmox_images"));
    expect(all).toEqual((await runCli(["server", "proxmox", "image", "list"])).envelope!.data);
    expect(all.images.map((i: { kind: string }) => i.kind)).toEqual(["iso", "template"]);
    await expect(call("proxmox_images", { kind: "disco" })).rejects.toThrow();
  });

  // SPECSFY: AC-022
  test("AC-022 proxmox_bridges brings the bridges of the node", async () => {
    expect(succeeded(await call("proxmox_bridges", { node: "pve1" }))).toEqual({ connection: "casa", bridges: [{ name: "vmbr0", node: "pve1", active: true, address: "192.168.1.10/24", comment: null }], offlineNodes: [] });
    expect(calls).toEqual([["server", "proxmox", "bridges", "--node", "pve1"]]);
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-023
  test("AC-023 creating a VM plans by default and needs confirm to write", async () => {
    expect(succeeded(await create({ ...VM, iso: ISO }))).toMatchObject({ dryRun: true, plan: { type: "vm", vmid: 105, name: "web01", iso: ISO, cores: 2, memoryMiB: 2048 } });
    expect(calls).toEqual([["server", "proxmox", "vm", "create", "--node", "pve1", "--name", "web01", "--storage", "local-lvm", "--disk", "32", "--iso", ISO, "--dry-run"]]);
    refusedBy(await create({ ...VM, dry_run: false }), "confirm: true");
    expect(calls).toHaveLength(1);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 creating a container waits for the task and brings the guest", async () => {
    const done = succeeded(await create({ ...CT, connection: "casa", ip: "192.168.1.50/24", gateway: "192.168.1.1", ssh_public_key: KEY, swap: 0, nesting: true, start: true, onboot: false, timeout: 60, ...REAL }));
    expect(done).toMatchObject({ changed: true, exitStatus: "OK", guest: { vmid: 105, name: "app01", type: "lxc", node: "pve1", status: "running" } });
    expect(done.upid).toStartWith("UPID:pve1:");
    expect(writes().map((r) => r.line)).toEqual(["POST /nodes/pve1/lxc"]);
    expect(writes()[0]!.params).toEqual({
      vmid: "105", hostname: "app01", ostemplate: TEMPLATE, cores: "1", memory: "512", swap: "0", rootfs: "local-lvm:8",
      net0: "name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1", unprivileged: "1", "ssh-public-keys": KEY, features: "nesting=1", start: "1",
    });
    expect(requests.some((r) => r.line.includes("/tasks/"))).toBe(true);
  });

  // SPECSFY: AC-023
  test("AC-023 every field of a VM reaches the command", async () => {
    succeeded(await create({ ...VM, vmid: 300, cores: 4, memory: 8192, bridge: "vmbr0", onboot: true, start: true, description: "- web", iso: ISO, ostype: "win11", bios: "ovmf", agent: true, ...REAL }));
    expect(writes()[0]!.params).toMatchObject({ vmid: "300", name: "web01", cores: "4", memory: "8192", net0: "virtio,bridge=vmbr0", onboot: "1", start: "1", description: "- web", ide2: `${ISO},media=cdrom`, ostype: "win11", bios: "ovmf", agent: "1", scsi0: "local-lvm:32" });
    succeeded(await create({ ...CT, privileged: true }));
    expect(calls.at(-1)).toContain("--privileged");
  });

  // SPECSFY: AC-023
  test("AC-023 a field of the other kind is refused, not ignored, also when false", async () => {
    for (const [field, value] of Object.entries({ template: TEMPLATE, swap: 0, ip: "dhcp", gateway: "192.168.1.1", ssh_public_key: KEY, privileged: false, nesting: false })) refusedBy(await create({ ...VM, [field]: value }), field);
    for (const [field, value] of Object.entries({ iso: ISO, ostype: "l26", bios: "ovmf", agent: false, description: "x" })) refusedBy(await create({ ...CT, [field]: value }), field);
    const { template: _template, ...bare } = CT;
    refusedBy(await create(bare), "template");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 set and resize run proxmox guest set and proxmox guest resize", async () => {
    const set = { action: "set", vmid: 100, cores: 4, description: "", onboot: false };
    expect(succeeded(await configure(set))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "cores", next: "4" }, { field: "description", next: null }, { field: "onboot", next: "no" }] } });
    expect(writes()).toEqual([]);
    expect(succeeded(await configure({ ...set, ...REAL }))).toMatchObject({ changed: true, config: { cores: 4, description: null, onBoot: false } });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "set", "100", "--cores", "4", "--onboot", "false", "--description=", "--yes"]);
    const resize = { action: "resize", vmid: 100, disk: "scsi0", size: "+10G" };
    expect(succeeded(await configure(resize))).toMatchObject({ dryRun: true, plan: { currentGiB: 32, nextGiB: 42 } });
    expect(succeeded(await configure({ ...resize, ...REAL }))).toMatchObject({ changed: true, exitStatus: "OK", disk: { id: "scsi0", sizeBytes: 42 * 1024 ** 3 } });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "resize", "100", "--disk", "scsi0", "--size=+10G", "--yes"]);
    expect(writes().map((r) => r.line)).toEqual(["PUT /nodes/pve1/qemu/100/config", "PUT /nodes/pve1/qemu/100/resize"]);
    expect(writes()[1]!.params).toEqual({ disk: "scsi0", size: "+10G" });
  });

  // SPECSFY: AC-023
  test("AC-023 the configuration refuses a field of the other action, an empty request and a run without confirm", async () => {
    for (const [field, value] of Object.entries({ disk: "scsi0", size: "+1G", timeout: 30 })) refusedBy(await configure({ action: "set", vmid: 100, cores: 2, [field]: value }), field);
    const resize = { action: "resize", vmid: 100, disk: "scsi0", size: "+1G" };
    for (const [field, value] of Object.entries({ cores: 2, memory: 512, swap: 0, name: "x", description: "", onboot: false })) refusedBy(await configure({ ...resize, [field]: value }), field);
    refusedBy(await configure({ action: "resize", vmid: 100, size: "+1G" }), "disk");
    refusedBy(await configure({ action: "resize", vmid: 100, disk: "scsi0" }), "size");
    refusedBy(await configure({ action: "set", vmid: 100 }), "Nothing to change");
    refusedBy(await configure({ ...resize, dry_run: false }), "confirm: true");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 the schema has the public key and no field for a password", () => {
    const schema = tools().proxmox_guest_create?.inputSchema ?? {};
    expect(Object.keys(schema).sort()).toEqual([
      "agent", "bios", "bridge", "confirm", "connection", "cores", "description", "disk", "dry_run", "edition", "gateway", "ip", "iso", "kind", "memory", "name", "nesting", "node", "onboot",
      "ostype", "privileged", "ssh_public_key", "start", "storage", "swap", "template", "timeout", "vmid",
    ]);
  });

  // SPECSFY: AC-023
  test("AC-023 a confirmed change over HTTP is recorded as an operation of the mcp", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      for (const [name, input] of [
        ["proxmox_guest_create", { ...VM, ...REAL }],
        ["proxmox_guest_create", { ...CT, ...REAL }],
        ["proxmox_guest_config", { action: "set", vmid: 100, cores: 4, ...REAL }],
        ["proxmox_guest_config", { action: "resize", vmid: 100, disk: "scsi0", size: "50G", ...REAL }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input as never })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect(fx.exec.runs.map((r) => r.argv.slice(1, 4).join(" "))).toEqual(["proxmox vm create", "proxmox ct create", "proxmox guest set", "proxmox guest resize"]);
      expect((fx.db.query("SELECT mode, actor, status, command FROM operations").all() as Array<Record<string, string>>).map((o) => [o.mode, o.actor, o.status, o.command]).sort())
        .toEqual(WRITES.map((command) => ["run", "mcp", "succeeded", JSON.stringify(["proxmox", ...command.split(" ")])]).sort());
    } finally {
      await fx.stop();
    }
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-024
  test("AC-024 the four editions have the six commands, each one with its route or operation, and the web and TUI screen", () => {
    for (const edition of WITH) {
      const row = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(row.web).toBe("/proxmox");
      expect(withEdition(edition, () => availableScreens().map((s) => s.id))).toContain("proxmox");
      for (const command of COMMANDS) {
        const path = ["proxmox", ...command.split(" ")];
        expect(commandShape(edition, path), `${edition} ${command}`).toBeDefined();
        expect(commandShape(edition, path)).toEqual(commandShape("server", path)!);
      }
      const served = editionRoutes(edition).map((r) => `${r.method} ${r.path}`);
      for (const [command, route] of Object.entries(READS)) {
        expect(row.actions.find((a) => a.label === `proxmox ${command}`), `${edition} ${command}`).toMatchObject({ route, changes: false });
        expect(served).toContain(route);
      }
      for (const command of WRITES) {
        expect(row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`), `${edition} ${command}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
    }
  });

  // SPECSFY: AC-024
  test("AC-024 each command is behind an MCP tool", async () => {
    await call("proxmox_images");
    await call("proxmox_bridges");
    await create(VM);
    await create(CT);
    await configure({ action: "set", vmid: 100, cores: 4 });
    await configure({ action: "resize", vmid: 100, disk: "scsi0", size: "50G" });
    expect(calls.map((argv) => COMMANDS.find((c) => argv.slice(2).join(" ").startsWith(c))).sort()).toEqual(COMMANDS);
  });

  // SPECSFY: AC-024
  test("AC-024 the Proxmox tools are four more than in spec 0093", () => {
    for (const edition of WITH) {
      const names = buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
      expect(names, edition).toHaveLength(BEFORE + TOOLS.length);
    }
  });

  // SPECSFY: AC-024
  test("AC-024 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) {
      expect(added(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name)), edition).toEqual([]);
      expect(commandShape(edition, ["proxmox"]), edition).toBeUndefined();
    }
    const open = tools(undefined);
    expect(added(Object.keys(open))).toEqual(TOOLS);
    for (const [name, input] of [["proxmox_images", {}], ["proxmox_bridges", {}], ["proxmox_guest_create", VM], ["proxmox_guest_config", { action: "set", vmid: 100, cores: 4 }]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});
