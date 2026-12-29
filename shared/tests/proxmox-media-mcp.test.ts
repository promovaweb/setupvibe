/**
 * MCP tools of the CD drive and of the boot order, the move of a disk and the
 * run of a backup job: the reach by transport and edition, the plan by
 * default, the confirmation and the parity (spec 0096, AC-016 to AC-018).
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
import { operationCatalog } from "../service/api/operations/catalog";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const NEW = ["proxmox_guest_boot", "proxmox_guest_media"];
const TOOLS = ["proxmox_backup_job_action", ...NEW, "proxmox_guest_disk"].sort();
/** Proxmox tools up to spec 0095. */
const BEFORE = 29;
/** Tools of spec 0097, which came after these. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_guest_cloudinit", "proxmox_guest_cloudinit_action", "proxmox_console", "proxmox_network", "proxmox_network_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "proxmox_connection_edit"];
const COMMANDS = ["backup job run", "guest boot", "guest disk move", "guest media"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const ALPINE = "local:iso/alpine.iso";
const DEBIAN = "local:iso/debian.iso";
const JOB = "backup-a1b2";
const MOVE = { action: "move", vmid: 100, disk: "scsi1", storage: "ssd" };
const RUN = { action: "run", id: JOB };
const REAL = { dry_run: false, confirm: true };

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; params: Record<string, string> }>;
let calls: string[][];
/** End of the task of each node; `OK` when it is not here. */
let ends: Record<string, string>;

/** Two simulated nodes, with VM 100 on the first one and a backup job. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
  if (init.method !== "GET") return ok(`UPID:${node}:0001:0002:0003:task::root@pam:`);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
  if (path === "/cluster/resources" && params.type === "storage") {
    return ok([["pve1", "local", "iso"], ["pve1", "ssd", "images"], ["pve1", "backups", "backup"], ["pve2", "backups", "backup"]].map(([n, storage, content]) => ({ node: n, storage, content, plugintype: "dir", status: "available" })));
  }
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }, { vmid: 300, type: "lxc", node: "pve2", name: "db", status: "stopped" }]);
  if (path === `/cluster/backup/${JOB}`) return ok({ id: JOB, schedule: "daily", vmid: "100,300", storage: "backups", mode: "snapshot" });
  if (rest.startsWith("tasks/")) return ok({ status: "stopped", exitstatus: ends[node] ?? "OK" });
  if (rest === "storage/local/content") return ok([{ volid: ALPINE, size: 1 }, { volid: DEBIAN, size: 1 }]);
  if (rest.endsWith("/status/current")) return ok({ status: "stopped" });
  if (rest === "qemu/100/config") return ok({ name: "web", boot: "order=scsi0;ide2", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G", ide2: `${DEBIAN},media=cdrom` });
  throw new Error(`no route ${init.method} ${path}`);
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch: pve, sleep: async () => {} })] } as Command;
  try {
    const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    const answer = JSON.parse(JSON.stringify(data));
    return { exitCode: code, envelope: code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data: answer } : { ok: true, data: answer } };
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
const media = (input: Record<string, unknown>) => call("proxmox_guest_media", { vmid: 100, ...input });
const boot = (input: Record<string, unknown> = {}) => call("proxmox_guest_boot", { vmid: 100, ...input });
const disk = (input: Record<string, unknown>) => call("proxmox_guest_disk", input);
const job = (input: Record<string, unknown>) => call("proxmox_backup_job_action", input);
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));
const refusedBy = (reply: Reply, field: string) => {
  expect([reply.isError, reply.structuredContent.exitCode], field).toEqual([true, ExitCode.USAGE]);
  expect(reply.structuredContent.error).toContain(field);
};
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent.data;
};
const names = (edition: EditionId, dockerTools?: "all" | "actions" | "none") => buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name);

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-media-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  requests = [];
  calls = [];
  ends = {};
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("tools", () => {
  // SPECSFY: AC-016
  test("AC-016 the four editions have the two new tools, two more than before, whatever the Docker access", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = names(edition, dockerTools).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(NEW));
        expect(listed).toHaveLength(BEFORE + NEW.length);
      }
    }
  });

  // SPECSFY: AC-016
  test("AC-016 HTTP lists them with the same schema as stdio", async () => {
    const stdio = tools();
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const listed = (await (await fx.client()).listTools()).tools;
      for (const name of TOOLS) expect(Object.keys(listed.find((t) => t.name === name)?.inputSchema.properties ?? {}).sort(), name).toEqual(Object.keys(stdio[name]!.inputSchema).sort());
    } finally {
      await fx.stop();
    }
  });

  // SPECSFY: AC-016
  test("AC-016 the existing tools take the new actions, and each tool the fields of the spec", () => {
    const t = tools();
    expect(t.proxmox_guest_disk!.inputSchema.action!.safeParse("move").success).toBe(true);
    expect(t.proxmox_backup_job_action!.inputSchema.action!.safeParse("run").success).toBe(true);
    expect(Object.keys(t.proxmox_guest_media?.inputSchema ?? {}).sort()).toEqual(["confirm", "connection", "drive", "dry_run", "edition", "eject", "iso", "vmid"]);
    expect(Object.keys(t.proxmox_guest_boot?.inputSchema ?? {}).sort()).toEqual(["confirm", "connection", "dry_run", "edition", "order", "vmid"]);
    expect(Object.keys(t.proxmox_guest_disk!.inputSchema)).toEqual(expect.arrayContaining(["delete_source", "format"]));
    expect(Object.keys(t.proxmox_backup_job_action!.inputSchema)).toContain("timeout");
    for (const name of NEW) expect(t[name]!.annotations, name).toEqual({ destructiveHint: true });
  });

  // SPECSFY: AC-016
  test("AC-016 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(names(edition).filter((n) => TOOLS.includes(n)), edition).toEqual([]);
    const open = tools(undefined);
    for (const [name, input] of [["proxmox_guest_media", { vmid: 100, eject: true }], ["proxmox_guest_boot", { vmid: 100 }]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-017
  test("AC-017 without dry_run every write answers the plan and nothing is written", async () => {
    expect(succeeded(await media({ iso: ALPINE }))).toMatchObject({ dryRun: true, plan: { drive: "ide2", current: DEBIAN, next: ALPINE } });
    expect(succeeded(await boot({ order: ["ide2", "scsi0"] }))).toMatchObject({ dryRun: true, plan: { next: ["ide2", "scsi0"] } });
    expect(succeeded(await disk(MOVE))).toMatchObject({ dryRun: true, plan: { source: "local-lvm", target: "ssd" } });
    expect(succeeded(await job(RUN))).toMatchObject({ dryRun: true, plan: { runs: [{ node: "pve1", vmids: [100] }, { node: "pve2", vmids: [300] }] } });
    expect(calls.map((argv) => argv.slice(2))).toEqual([
      ["guest", "media", "100", "--iso", ALPINE, "--dry-run"],
      ["guest", "boot", "100", "--order", "ide2,scsi0", "--dry-run"],
      ["guest", "disk", "move", "100", "--storage", "ssd", "--disk", "scsi1", "--dry-run"],
      ["backup", "job", "run", JOB, "--dry-run"],
    ]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 with confirm each one runs its command and brings the result", async () => {
    expect(succeeded(await media({ eject: true, drive: "ide2", ...REAL }))).toMatchObject({ changed: true, exitStatus: "OK" });
    expect(succeeded(await boot({ connection: "casa", order: ["ide2", "scsi0"], ...REAL }))).toMatchObject({ changed: true, order: ["ide2", "scsi0"] });
    expect(succeeded(await disk({ ...MOVE, delete_source: true, format: "qcow2", timeout: 60, ...REAL })).upid).toStartWith("UPID:pve1:");
    expect(succeeded(await job({ ...RUN, node: "pve2", timeout: 60, ...REAL }))).toMatchObject({ failed: false, runs: [{ node: "pve2", ok: true }] });
    expect(calls.map((argv) => argv.slice(2))).toEqual([
      ["guest", "media", "100", "--drive", "ide2", "--eject", "--yes"],
      ["guest", "boot", "100", "--connection", "casa", "--order", "ide2,scsi0", "--yes"],
      ["guest", "disk", "move", "100", "--storage", "ssd", "--timeout", "60", "--disk", "scsi1", "--format", "qcow2", "--delete-source", "--yes"],
      ["backup", "job", "run", JOB, "--node", "pve2", "--timeout", "60", "--yes"],
    ]);
    expect(writes()).toEqual([
      { line: "POST /nodes/pve1/qemu/100/config", params: { ide2: "none,media=cdrom" } },
      { line: "POST /nodes/pve1/qemu/100/config", params: { boot: "order=ide2;scsi0" } },
      { line: "POST /nodes/pve1/qemu/100/move_disk", params: { disk: "scsi1", storage: "ssd", delete: "1", format: "qcow2" } },
      { line: "POST /nodes/pve2/vzdump", params: { vmid: "300", storage: "backups", mode: "snapshot" } },
    ]);
  });

  // SPECSFY: AC-017
  test("AC-017 the boot order without order is a read, which asks for no confirmation", async () => {
    for (const extra of [{}, { dry_run: false }]) {
      expect(succeeded(await boot(extra))).toEqual({
        connection: "casa", vmid: 100, order: ["scsi0", "ide2"],
        devices: [{ id: "ide2", kind: "cdrom", label: DEBIAN }, { id: "scsi0", kind: "disk", label: "local-lvm:vm-100-disk-0" }, { id: "scsi1", kind: "disk", label: "local-lvm:vm-100-disk-1" }],
      });
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a real run without confirm is refused, and so is what is missing", async () => {
    for (const reply of [await media({ eject: true, dry_run: false }), await boot({ order: ["scsi0"], dry_run: false }), await disk({ ...MOVE, dry_run: false }), await job({ ...RUN, dry_run: false })]) refusedBy(reply, "confirm: true");
    refusedBy(await media({}), "iso or eject");
    refusedBy(await media({ iso: ALPINE, eject: true }), "iso or eject");
    refusedBy(await disk({ action: "move", vmid: 100 }), "disk and storage");
    refusedBy(await job({ action: "run" }), "id");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a field of another action is refused, not ignored, also when false", async () => {
    for (const [field, value] of Object.entries({ size: 8, bus: "scsi", ssd: false, discard: false, path: "/x", no_backup: false, destroy: false, confirm_name: "100" })) refusedBy(await disk({ ...MOVE, [field]: value }), field);
    for (const [field, value] of Object.entries({ delete_source: false, format: "raw" })) {
      refusedBy(await disk({ action: "add", vmid: 100, storage: "ssd", size: 8, [field]: value }), field);
      refusedBy(await disk({ action: "remove", vmid: 100, disk: "scsi1", [field]: value }), field);
    }
    for (const [field, value] of Object.entries({ schedule: "daily", storage: "backups", vmid: [100], all: false, mode: "stop", keep_last: 1, enabled: true, clear: ["node"], confirm_name: JOB })) refusedBy(await job({ ...RUN, [field]: value }), field);
    refusedBy(await job({ action: "create", schedule: "daily", storage: "backups", all: true, timeout: 9 }), "timeout");
    refusedBy(await job({ action: "update", id: JOB, enabled: true, timeout: 9 }), "timeout");
    refusedBy(await job({ action: "remove", id: JOB, timeout: 9 }), "timeout");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a job that fails on one node is an error that keeps the lines of both", async () => {
    ends.pve1 = "job errors";
    const mixed = await job({ ...RUN, ...REAL });
    expect([mixed.isError, mixed.structuredContent.exitCode]).toEqual([true, ExitCode.NETWORK_OR_API]);
    expect(mixed.structuredContent.data).toMatchObject({ failed: true, runs: [{ node: "pve1", ok: false, errorKind: "task-failed" }, { node: "pve2", ok: true }] });
  });

  // SPECSFY: AC-017
  test("AC-017 over HTTP a confirmed change is an operation of the mcp, and the read of the order is not a run", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      for (const [name, input] of [
        ["proxmox_guest_media", { vmid: 100, eject: true, ...REAL }], ["proxmox_guest_boot", { vmid: 100, order: ["scsi0"], ...REAL }], ["proxmox_guest_disk", { ...MOVE, ...REAL }], ["proxmox_backup_job_action", { ...RUN, ...REAL }],
        ["proxmox_guest_boot", { vmid: 100, dry_run: false }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input as never })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect((fx.db.query("SELECT actor, status, command FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>).map((o) => [o.actor, o.status, o.command]).sort())
        .toEqual(COMMANDS.map((command) => ["mcp", "succeeded", JSON.stringify(["proxmox", ...command.split(" ")])]).sort());
    } finally {
      await fx.stop();
    }
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-018
  test("AC-018 the table has the four commands as operations, the read of the order and the screens", () => {
    for (const edition of WITH) {
      const row = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(row.web).toBe("/proxmox");
      expect(withEdition(edition, () => availableScreens().map((s) => s.id))).toContain("proxmox");
      for (const command of COMMANDS) {
        expect(commandShape(edition, ["proxmox", ...command.split(" ")]), `${edition} ${command}`).toBeDefined();
        expect(row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`), `${edition} ${command}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
      expect(row.actions.find((a) => a.label === "proxmox guest boot"), edition).toMatchObject({ route: "GET /api/v1/proxmox/:connection/guests/:vmid", changes: false });
    }
  });

  // SPECSFY: AC-018
  test("AC-018 each command is behind an MCP tool", async () => {
    await media({ eject: true });
    await boot();
    await disk(MOVE);
    await job(RUN);
    expect(calls.map((argv) => COMMANDS.find((c) => argv.slice(2).join(" ").startsWith(c))).sort()).toEqual(COMMANDS);
  });

  // SPECSFY: AC-018
  test("AC-018 the operations exist in the editions with Proxmox and in no other", () => {
    const found = (edition: EditionId) => operationCatalog(edition).map((e) => e.path.slice(1).join(" ")).filter((c) => COMMANDS.includes(c)).sort();
    for (const edition of WITH) expect(found(edition), edition).toEqual(COMMANDS);
    for (const edition of WITHOUT) expect(found(edition), edition).toEqual([]);
  });
});
