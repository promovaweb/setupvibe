/**
 * MCP tools of the images and of the hardware of Proxmox guests: the same data
 * as the commands, the plan by default, the fields of each action, the typed
 * confirmation of what deletes data, the reach by transport and edition, and
 * the parity of the new commands (spec 0095, AC-022 to AC-024).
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

const TOOLS = ["proxmox_guest_disk", "proxmox_guest_nic", "proxmox_image_catalog", "proxmox_image_manage"];
/** Proxmox tools up to spec 0094. */
const BEFORE = 25;
/** Tools of specs 0096 and 0097, which came after these. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_guest_boot", "proxmox_guest_media", "proxmox_guest_cloudinit", "proxmox_guest_cloudinit_action", "proxmox_console", "proxmox_network", "proxmox_network_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "proxmox_connection_edit"];
const CATALOG_ROUTE = "GET /api/v1/proxmox/:connection/image-catalog";
/** Whether the operation always takes `--yes`; the removal of an image only takes the typed text. */
const WRITES: Record<string, boolean> = { "guest disk add": true, "guest disk remove": true, "guest nic add": true, "guest nic remove": true, "guest nic set": true, "image download": true, "image remove": false };
const COMMANDS = [...Object.keys(WRITES), "image catalog"].sort();
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const ISO = "local:iso/debian.iso";
const DEBIAN = "debian-13-standard_13.0-1_amd64.tar.zst";
const MAC = "BC:24:11:00:00:01";
const URL_ISO = "https://example.org/novo.iso";
const DOWNLOAD = { action: "download", node: "pve1", storage: "local", url: URL_ISO };
const DISK = { action: "add", vmid: 100, storage: "local-lvm", size: 50 };
const NIC = { action: "add", vmid: 100, bridge: "vmbr1" };
const REAL = { dry_run: false, confirm: true };

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let configs: Record<string, Record<string, string>>;
let polls: number;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];

/** One simulated node with VM 100, container 102, an ISO and a catalog. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  const task = (kind: string) => ((polls = 0), ok(`UPID:pve1:0001:0002:0003:${kind}:100:root@pam:`));
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/resources" && params.type === "storage") {
    return ok([{ node: "pve1", storage: "local", plugintype: "dir", content: "iso,vztmpl", status: "available" }, { node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" }]);
  }
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }, { vmid: 102, type: "lxc", node: "pve1", name: "app01", status: "stopped" }]);
  if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: "OK" } : { status: "running" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "network") return ok([{ iface: "vmbr0", type: "bridge", active: 1 }, { iface: "vmbr1", type: "bridge", active: 1 }]);
  if (rest === "aplinfo" && init.method === "GET") {
    return ok([{ template: DEBIAN, package: "debian-13-standard", version: "13.0-1", section: "system", os: "debian-13", headline: "Debian 13" }, { template: "alpine.tar.xz", section: "system", headline: "Alpine" }]);
  }
  if (rest === "aplinfo" || rest === "storage/local/download-url") return task("download");
  if (rest === "storage/local/content") return ok([{ volid: ISO, content: "iso", size: 700 }].filter((i) => i.content === params.content));
  if (init.method === "DELETE") return task("imgdel");
  const [, type, id = "", what] = rest.match(/^(qemu|lxc)\/(\d+)\/(.+)$/) ?? [];
  if (what === "status/current") return ok({ status: "stopped" });
  const config = configs[id];
  if (what !== "config" || !config) throw new Error(`no route ${init.method} ${path}`);
  if (init.method === "GET") return ok(config);
  const { delete: gone, ...set } = params;
  for (const [key, value] of Object.entries(set)) config[key] = value.replace(/^local-lvm:(\d+)(.*)$/, `local-lvm:vm-${id}-disk-7$2,size=$1G`);
  if (gone) {
    if (gone.startsWith("scsi")) config.unused1 = config[gone]!.split(",")[0]!;
    delete config[gone];
  }
  return type === "qemu" && init.method === "POST" ? task("qmconfig") : ok(null);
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
const manage = (input: Record<string, unknown>) => call("proxmox_image_manage", input);
const disk = (input: Record<string, unknown>) => call("proxmox_guest_disk", input);
const nic = (input: Record<string, unknown>) => call("proxmox_guest_nic", input);
const added = (names: string[]) => names.filter((n) => TOOLS.includes(n)).sort();
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));
const lastCall = () => calls.at(-1)!.slice(2);
const refusedBy = (reply: Reply, field: string) => {
  expect([reply.isError, reply.structuredContent.exitCode], field).toEqual([true, ExitCode.USAGE]);
  expect(reply.structuredContent.error).toContain(field);
};
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent.data;
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-hardware-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  configs = {
    100: { name: "web", boot: "order=scsi0", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G", unused0: "local-lvm:vm-100-disk-9", net0: `virtio=${MAC},bridge=vmbr0,tag=20` },
    102: { hostname: "app01", rootfs: "local-lvm:vm-102-disk-0,size=8G", net0: `name=eth0,bridge=vmbr0,hwaddr=${MAC},ip=10.0.0.5/24,gw=10.0.0.1,firewall=1,type=veth` },
  };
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
  test("AC-022 the four editions list the four tools, whatever the Docker access", () => {
    const stdio = tools();
    expect(added(Object.keys(stdio))).toEqual(TOOLS);
    for (const name of TOOLS) expect(stdio[name]!.annotations, name).toEqual(name === "proxmox_image_catalog" ? { readOnlyHint: true } : { destructiveHint: true });
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        expect(added(buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name)), `${edition} ${dockerTools}`).toEqual(TOOLS);
      }
    }
  });

  // SPECSFY: AC-022
  test("AC-022 proxmox_image_catalog brings the data of proxmox image catalog", async () => {
    const read = succeeded(await call("proxmox_image_catalog", { connection: "casa", node: "pve1" }));
    expect(calls).toEqual([["server", "proxmox", "image", "catalog", "--connection", "casa", "--node", "pve1"]]);
    expect(read).toEqual((await runCli(["server", "proxmox", "image", "catalog", "--node", "pve1"])).envelope!.data);
    expect(read).toMatchObject({ connection: "casa", node: "pve1", total: 2 });
    const filtered = succeeded(await call("proxmox_image_catalog", { section: "system", search: "- debian" }));
    expect(lastCall()).toEqual(["image", "catalog", "--section=system", "--search=- debian"]);
    expect(filtered).toMatchObject({ total: 2, templates: [] });
  });

  // SPECSFY: AC-022
  test("AC-022 each tool takes only its actions and the fields of the spec", async () => {
    const stdio = tools();
    const fields = (name: string) => Object.keys(stdio[name]!.inputSchema).filter((f) => !["edition", "connection", "action", "dry_run", "confirm", "confirm_name"].includes(f)).sort();
    expect(fields("proxmox_image_manage")).toEqual(["checksum", "checksum_algorithm", "filename", "kind", "node", "storage", "template", "timeout", "url", "volume"]);
    expect(fields("proxmox_guest_disk")).toEqual(["bus", "delete_source", "destroy", "discard", "disk", "format", "no_backup", "path", "size", "ssd", "storage", "timeout", "vmid"]);
    expect(fields("proxmox_guest_nic")).toEqual(["bridge", "firewall", "gateway", "ip", "model", "nic", "vlan", "vmid"]);
    for (const [name, actions] of [["proxmox_image_manage", ["download", "remove"]], ["proxmox_guest_disk", ["add", "move", "remove"]], ["proxmox_guest_nic", ["add", "set", "remove"]]] as const) {
      const { action } = stdio[name]!.inputSchema;
      for (const value of ["download", "add", "move", "set", "remove"]) expect(action!.safeParse(value).success, `${name} ${value}`).toBe((actions as readonly string[]).includes(value));
    }
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-023
  test("AC-023 without dry_run every action answers the plan and writes nothing", async () => {
    expect(succeeded(await disk(DISK))).toMatchObject({ dryRun: true, plan: { disk: "scsi2", sizeGiB: 50 } });
    expect(calls).toEqual([["server", "proxmox", "guest", "disk", "add", "100", "--storage", "local-lvm", "--size", "50", "--dry-run"]]);
    expect(succeeded(await disk({ action: "remove", vmid: 100, disk: "unused0" }))).toMatchObject({ dryRun: true, plan: { destroy: true } });
    expect(succeeded(await manage(DOWNLOAD))).toMatchObject({ dryRun: true, plan: { volume: "local:iso/novo.iso" } });
    expect(succeeded(await manage({ action: "remove", volume: ISO }))).toMatchObject({ dryRun: true, plan: { volume: ISO } });
    expect(succeeded(await nic(NIC))).toMatchObject({ dryRun: true, plan: { nic: "net1" } });
    expect(succeeded(await nic({ action: "set", vmid: 100, nic: "net0", vlan: 30 }))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "vlan", current: "20", next: "30" }] } });
    expect(succeeded(await nic({ action: "remove", vmid: 100, nic: "net0" }))).toMatchObject({ dryRun: true });
    expect(calls.every((argv) => argv.at(-1) === "--dry-run")).toBe(true);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 the disk is created, with the task and the disk in the result", async () => {
    const done = succeeded(await disk({ ...DISK, bus: "scsi", ssd: true, discard: true, timeout: 60, ...REAL }));
    expect(done).toMatchObject({ changed: true, exitStatus: "OK", disk: { id: "scsi2", sizeBytes: 50 * 1024 ** 3 } });
    expect(done.upid).toStartWith("UPID:pve1:");
    expect(writes()).toEqual([{ line: "POST /nodes/pve1/qemu/100/config", params: { scsi2: "local-lvm:50,ssd=1,discard=on" } }]);
    expect(lastCall()).toEqual(["guest", "disk", "add", "100", "--storage", "local-lvm", "--size", "50", "--bus", "scsi", "--timeout", "60", "--ssd", "--discard", "--yes"]);
    succeeded(await disk({ action: "add", vmid: 102, storage: "local-lvm", size: 8, path: "/data", no_backup: true, ...REAL }));
    expect(writes().at(-1)).toEqual({ line: "PUT /nodes/pve1/lxc/102/config", params: { mp0: "local-lvm:8,mp=/data,backup=0" } });
  });

  // SPECSFY: AC-023
  test("AC-023 what deletes data needs the typed text; detaching a disk does not", async () => {
    for (const confirm_name of [undefined, "outro"]) {
      refusedBy(await manage({ action: "remove", volume: ISO, ...REAL, confirm_name }), `confirm_name equal to ${ISO}`);
      refusedBy(await disk({ action: "remove", vmid: 100, disk: "scsi1", destroy: true, ...REAL, confirm_name }), "confirm_name equal to 100");
      refusedBy(await disk({ action: "remove", vmid: 100, disk: "unused0", ...REAL, confirm_name }), "confirm_name equal to 100");
    }
    refusedBy(await disk({ action: "remove", vmid: 100, disk: "scsi1", ...REAL, confirm_name: "100" }), "confirm_name");
    expect(calls).toEqual([]);
    expect(succeeded(await disk({ action: "remove", vmid: 100, disk: "scsi1", ...REAL }))).toMatchObject({ changed: true, destroyed: false, unused: "unused1" });
    expect(succeeded(await disk({ action: "remove", vmid: 100, disk: "unused1", ...REAL, confirm_name: "100" }))).toMatchObject({ destroyed: true });
    expect(succeeded(await manage({ action: "remove", volume: ISO, node: "pve1", ...REAL, confirm_name: ISO }))).toMatchObject({ removed: true, volume: ISO, exitStatus: "OK" });
    expect(lastCall()).toEqual(["image", "remove", ISO, "--node", "pve1", "--confirm", ISO]);
    expect(writes().at(-1)!.line).toBe(`DELETE /nodes/pve1/storage/local/content/${ISO}`);
  });

  // SPECSFY: AC-023
  test("AC-023 the download takes the limit in seconds and every field, by URL or from the catalog", async () => {
    const done = succeeded(await manage({ ...DOWNLOAD, filename: "x.iso", kind: "iso", checksum: "abc123", checksum_algorithm: "sha256", timeout: 3600, ...REAL }));
    expect(done).toMatchObject({ changed: true, exitStatus: "OK", volume: "local:iso/x.iso" });
    expect(lastCall()).toEqual(["image", "download", "--node", "pve1", "--storage", "local", "--kind", "iso", "--checksum-algorithm", "sha256", "--timeout", "3600", `--url=${URL_ISO}`, "--filename=x.iso", "--checksum=abc123", "--yes"]);
    expect(writes().at(-1)!.params).toEqual({ content: "iso", filename: "x.iso", url: URL_ISO, checksum: "abc123", "checksum-algorithm": "sha256" });
    expect(succeeded(await manage({ action: "download", node: "pve1", storage: "local", template: DEBIAN, ...REAL }))).toMatchObject({ volume: `local:vztmpl/${DEBIAN}` });
  });

  // SPECSFY: AC-023
  test("AC-023 a network card is added, changed and removed", async () => {
    succeeded(await nic({ ...NIC, vlan: 30, firewall: true, model: "e1000", ...REAL }));
    expect(lastCall()).toEqual(["guest", "nic", "add", "100", "--bridge", "vmbr1", "--vlan", "30", "--firewall", "true", "--model", "e1000", "--yes"]);
    succeeded(await nic({ action: "add", vmid: 102, bridge: "vmbr1", ip: "192.168.1.50/24", gateway: "192.168.1.1", ...REAL }));
    expect(writes().at(-1)!.params).toEqual({ net1: "name=eth1,bridge=vmbr1,ip=192.168.1.50/24,gw=192.168.1.1" });
    expect(succeeded(await nic({ action: "set", vmid: 102, nic: "net0", firewall: false, vlan: 40, ...REAL }))).toMatchObject({ changed: true, nic: { firewall: false, vlan: 40, gateway: "10.0.0.1", mac: MAC } });
    succeeded(await nic({ action: "set", vmid: 100, nic: "net0", vlan: "none", ...REAL }));
    expect(writes().at(-1)!.params).toEqual({ net0: `virtio=${MAC},bridge=vmbr0` });
    expect(succeeded(await nic({ action: "remove", vmid: 100, nic: "net1", ...REAL }))).toMatchObject({ removed: true });
    expect(writes().at(-1)!.params).toEqual({ delete: "net1" });
  });

  // SPECSFY: AC-023
  test("AC-023 a field of another action is refused, not ignored, also when false", async () => {
    for (const [field, value] of Object.entries({ volume: ISO, confirm_name: ISO })) refusedBy(await manage({ ...DOWNLOAD, [field]: value }), field);
    for (const [field, value] of Object.entries({ storage: "local", url: URL_ISO, filename: "x.iso", kind: "iso", checksum: "a", checksum_algorithm: "md5", template: DEBIAN, timeout: 9 })) refusedBy(await manage({ action: "remove", volume: ISO, [field]: value }), field);
    for (const [field, value] of Object.entries({ disk: "scsi1", destroy: false, confirm_name: "100" })) refusedBy(await disk({ ...DISK, [field]: value }), field);
    for (const [field, value] of Object.entries({ storage: "local-lvm", size: 1, bus: "scsi", ssd: false, discard: false, path: "/x", no_backup: false, timeout: 9 })) refusedBy(await disk({ action: "remove", vmid: 100, disk: "scsi1", [field]: value }), field);
    refusedBy(await nic({ ...NIC, nic: "net3" }), "nic");
    refusedBy(await nic({ ...NIC, vlan: "none" }), "vlan");
    for (const [field, value] of Object.entries({ bridge: "vmbr0", vlan: 1, firewall: false, model: "virtio", ip: "dhcp", gateway: "10.0.0.1" })) refusedBy(await nic({ action: "remove", vmid: 100, nic: "net0", [field]: value }), field);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 an action without what it needs, or without confirm, does not run", async () => {
    refusedBy(await manage({ action: "download", url: URL_ISO }), "node and storage");
    refusedBy(await manage({ action: "download", node: "pve1", storage: "local" }), "url or template");
    refusedBy(await manage({ ...DOWNLOAD, template: DEBIAN }), "url or template");
    refusedBy(await manage({ action: "remove" }), "volume");
    refusedBy(await disk({ action: "add", vmid: 100 }), "storage and size");
    refusedBy(await disk({ action: "remove", vmid: 100 }), "disk");
    refusedBy(await nic({ action: "add", vmid: 100 }), "bridge");
    refusedBy(await nic({ action: "set", vmid: 100, vlan: 3 }), "nic");
    refusedBy(await nic({ action: "set", vmid: 100, nic: "net0" }), "Nothing to change");
    refusedBy(await nic({ action: "remove", vmid: 100 }), "nic");
    for (const reply of [await manage({ ...DOWNLOAD, dry_run: false }), await disk({ ...DISK, dry_run: false }), await nic({ ...NIC, dry_run: false }), await manage({ action: "remove", volume: ISO, dry_run: false, confirm_name: ISO })]) refusedBy(reply, "confirm: true");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 a confirmed change over HTTP is recorded as an operation of the mcp", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      for (const [name, input] of [
        ["proxmox_guest_disk", { ...DISK, ...REAL }],
        ["proxmox_guest_disk", { action: "remove", vmid: 100, disk: "scsi1", ...REAL }],
        ["proxmox_guest_nic", { ...NIC, ...REAL }],
        ["proxmox_guest_nic", { action: "remove", vmid: 100, nic: "net1", ...REAL }],
        ["proxmox_guest_nic", { action: "set", vmid: 100, nic: "net0", vlan: 30, ...REAL }],
        ["proxmox_image_manage", { ...DOWNLOAD, ...REAL }],
        ["proxmox_image_manage", { action: "remove", volume: ISO, ...REAL, confirm_name: ISO }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input as never })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect((fx.db.query("SELECT mode, actor, status, command FROM operations").all() as Array<Record<string, string>>).map((o) => [o.mode, o.actor, o.status, o.command]).sort())
        .toEqual(Object.keys(WRITES).map((command) => ["run", "mcp", "succeeded", JSON.stringify(["proxmox", ...command.split(" ")])]).sort());
    } finally {
      await fx.stop();
    }
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-024
  test("AC-024 the four editions have the eight commands, each one with its route or operation, and the web and TUI screen", () => {
    for (const edition of WITH) {
      const row = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(row.web).toBe("/proxmox");
      expect(withEdition(edition, () => availableScreens().map((s) => s.id))).toContain("proxmox");
      for (const command of COMMANDS) {
        const path = ["proxmox", ...command.split(" ")];
        expect(commandShape(edition, path), `${edition} ${command}`).toBeDefined();
        expect(commandShape(edition, path)).toEqual(commandShape("server", path)!);
      }
      expect(row.actions.find((a) => a.label === "proxmox image catalog"), edition).toMatchObject({ route: CATALOG_ROUTE, changes: false });
      expect(editionRoutes(edition).map((r) => `${r.method} ${r.path}`)).toContain(CATALOG_ROUTE);
      for (const [command, yes] of Object.entries(WRITES)) {
        const action = row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`);
        expect(action, `${edition} ${command}`).toMatchObject({ operation: true, changes: true });
        expect(action!.required, command).toEqual(yes ? ["--yes"] : undefined as never);
      }
    }
  });

  // SPECSFY: AC-024
  test("AC-024 each command is behind an MCP tool", async () => {
    await call("proxmox_image_catalog");
    await manage(DOWNLOAD);
    await manage({ action: "remove", volume: ISO });
    await disk(DISK);
    await disk({ action: "remove", vmid: 100, disk: "scsi1" });
    await nic(NIC);
    await nic({ action: "set", vmid: 100, nic: "net0", vlan: 30 });
    await nic({ action: "remove", vmid: 100, nic: "net0" });
    expect(calls.map((argv) => COMMANDS.find((c) => argv.slice(2).join(" ").startsWith(c))).sort()).toEqual(COMMANDS);
  });

  // SPECSFY: AC-024
  test("AC-024 the Proxmox tools are four more than in spec 0094, with the same schema over stdio and HTTP", async () => {
    for (const edition of WITH) {
      const names = buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
      expect(names, edition).toHaveLength(BEFORE + TOOLS.length);
    }
    const stdio = tools();
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const listed = (await (await fx.client()).listTools()).tools;
      expect(added(listed.map((t) => t.name))).toEqual(TOOLS);
      for (const name of TOOLS) expect(Object.keys(listed.find((t) => t.name === name)!.inputSchema.properties!).sort(), name).toEqual(Object.keys(stdio[name]!.inputSchema).sort());
    } finally {
      await fx.stop();
    }
  });

  // SPECSFY: AC-024
  test("AC-024 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(added(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name)), edition).toEqual([]);
    const open = tools(undefined);
    expect(added(Object.keys(open))).toEqual(TOOLS);
    for (const [name, input] of [["proxmox_image_catalog", {}], ["proxmox_image_manage", DOWNLOAD], ["proxmox_guest_disk", DISK], ["proxmox_guest_nic", NIC]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});
