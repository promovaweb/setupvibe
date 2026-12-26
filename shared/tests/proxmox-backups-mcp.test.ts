/**
 * MCP tools of the Proxmox backups, restore and migration: the same data as
 * the commands, the plan by default, the typed confirmation, the reach by
 * transport and edition, and the parity of the new commands (spec 0092,
 * AC-018 to AC-020 and AC-027).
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

const TOOLS = ["proxmox_backup_action", "proxmox_backup_restore", "proxmox_backups", "proxmox_guest_migrate"];
const COMMANDS = ["backup create", "backup list", "backup remove", "backup restore", "guest migrate"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const VM = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const CT = "local:backup/vzdump-lxc-101-2026_12_19-03_00_00.tar.zst";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: string[];
let calls: string[][];

/** Two simulated nodes: VM 100 running, VM 102 stopped, and one backup of a VM and one of a container. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = init.body ?? url.search.slice(1);
  requests.push(`${init.method} ${path}${init.method !== "GET" && params ? `?${params}` : ""}`);
  const data = (() => {
    if (init.method !== "GET") return "UPID:pve1:0001:0002:0003:task:100:root@pam:";
    if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }];
    if (path === "/cluster/nextid") return "105";
    if (path === "/cluster/resources" && url.searchParams.get("type") === "storage") {
      return ["pve1", "pve2"].flatMap((node) => [
        ...(node === "pve1" ? [{ node, storage: "local", plugintype: "dir", content: "iso,backup", status: "available" }] : []),
        { node, storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" },
      ]);
    }
    if (path === "/cluster/resources") {
      return [
        { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
        { vmid: 102, type: "qemu", node: "pve1", name: "velha", status: "stopped" },
      ];
    }
    if (path.endsWith("/content")) {
      const vmid = url.searchParams.get("vmid");
      return [
        { volid: VM, vmid: 100, ctime: 1797735600, size: 2048, format: "vma.zst" },
        { volid: CT, vmid: 101, ctime: 1797649200, size: 1024, format: "tar.zst" },
      ].filter((b) => vmid === null || String(b.vmid) === vmid);
    }
    if (path.endsWith("/migrate")) return { running: path.includes("/100/") ? 1 : 0, allowed_nodes: ["pve2"], local_disks: [{ volid: "local-lvm:vm-100-disk-0", size: 1024 }] };
    if (path.endsWith("/status/current")) return { status: path.includes("/100/") ? "running" : "stopped" };
    if (path.includes("/tasks/")) return { status: "stopped", exitstatus: "OK" };
    throw new Error(`no route ${path}`);
  })();
  return Response.json({ data });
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
async function call(name: string, input: Record<string, unknown>): Promise<Reply> {
  const tool = tools()[name];
  expect(tool, `tool ${name}`).toBeDefined();
  return tool!.call(input);
}
const added = (names: string[]) => names.filter((n) => TOOLS.includes(n)).sort();
const writes = () => requests.filter((r) => !r.startsWith("GET"));
const refusedBy = (reply: Reply, field: string) => {
  expect([reply.isError, reply.structuredContent.exitCode]).toEqual([true, ExitCode.USAGE]);
  expect(reply.structuredContent.error).toContain(field);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-backup-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

describe("backups, restore and migration", () => {
  // SPECSFY: AC-018
  test("AC-018 the server edition lists the four tools and only the list is a read", () => {
    const t = tools();
    expect(added(Object.keys(t))).toEqual(TOOLS);
    for (const name of TOOLS) expect(t[name]!.annotations?.readOnlyHint === true, name).toBe(name === "proxmox_backups");
    for (const name of ["proxmox_backup_action", "proxmox_backup_restore"]) expect(t[name]!.annotations?.destructiveHint, name).toBe(true);
  });

  // SPECSFY: AC-018
  test("AC-018 proxmox_backups returns the data of proxmox backup list --json, with its filters", async () => {
    const reply = await call("proxmox_backups", { vmid: 100 });
    expect(reply.isError).toBe(false);
    expect(calls).toEqual([["server", "proxmox", "backup", "list", "--vmid", "100"]]);
    expect(reply.structuredContent.data).toEqual((await runCli(["server", "proxmox", "backup", "list", "--vmid", "100"])).envelope!.data as never);
    expect(reply.structuredContent.data.backups.map((b: { volid: string }) => b.volid)).toEqual([VM]);
    expect((await call("proxmox_backups", { connection: "casa", storage: "local" })).structuredContent.data.backups).toHaveLength(2);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "list", "--connection", "casa", "--storage", "local"]);
  });

  // SPECSFY: AC-018
  test("AC-018 creating a backup plans by default and runs with confirm, bringing the task", async () => {
    const input = { connection: "casa", vmid: 100, action: "create", storage: "local", mode: "suspend", compress: "gzip", notes: "- antes da troca", protected: true, timeout: 60 };
    expect((await call("proxmox_backup_action", input)).structuredContent.data).toMatchObject({ dryRun: true, plan: { vmid: 100, storage: "local", mode: "suspend", compress: "gzip", notes: "- antes da troca", protected: true } });
    refusedBy(await call("proxmox_backup_action", { ...input, dry_run: false }), "confirm: true");
    expect(writes()).toEqual([]);
    const done = await call("proxmox_backup_action", { ...input, dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ changed: true, exitStatus: "OK" });
    expect(writes()).toEqual(["POST /nodes/pve1/vzdump?vmid=100&storage=local&mode=suspend&remove=0&compress=gzip&notes-template=-+antes+da+troca&protected=1"]);
  });

  // SPECSFY: AC-018
  test("AC-018 migrating plans by default and sends the node, the local disks and the storage", async () => {
    const input = { connection: "casa", vmid: 100, target: "pve2" };
    expect((await call("proxmox_guest_migrate", input)).structuredContent.data).toMatchObject({ dryRun: true, plan: { mode: "online", needsLocalDisks: true } });
    refusedBy(await call("proxmox_guest_migrate", { ...input, dry_run: false }), "confirm: true");
    // Without the option the command refuses the local disk.
    expect((await call("proxmox_guest_migrate", { ...input, dry_run: false, confirm: true })).structuredContent.exitCode).toBe(ExitCode.USAGE);
    expect(writes()).toEqual([]);
    const done = await call("proxmox_guest_migrate", { ...input, with_local_disks: true, target_storage: "local-lvm", timeout: 900, dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "migrate", "100", "--connection", "casa", "--target", "pve2", "--target-storage", "local-lvm", "--timeout", "900", "--with-local-disks", "--yes"]);
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/migrate?target=pve2&online=1&with-local-disks=1&targetstorage=local-lvm"]);
  });

  // SPECSFY: AC-018
  test("AC-018 restoring to a free id needs only confirm, and confirm_name without force is refused", async () => {
    const input = { volume: VM, storage: "local-lvm" };
    expect((await call("proxmox_backup_restore", input)).structuredContent.data).toMatchObject({ dryRun: true, plan: { vmid: 105, replaces: null } });
    refusedBy(await call("proxmox_backup_restore", { ...input, dry_run: false }), "confirm: true");
    refusedBy(await call("proxmox_backup_restore", { ...input, confirm_name: "105" }), "confirm_name");
    expect(writes()).toEqual([]);
    const done = await call("proxmox_backup_restore", { ...input, vmid: 120, timeout: 900, dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "restore", VM, "--vmid", "120", "--storage", "local-lvm", "--timeout", "900", "--yes"]);
    expect(writes()).toHaveLength(1);
  });
});

describe("confirmation of what deletes data", () => {
  // SPECSFY: AC-019
  test("AC-019 removing a backup and restoring over a guest return the plan by default, without a write", async () => {
    const removal = await call("proxmox_backup_action", { action: "remove", volume: VM });
    expect(removal.structuredContent.data).toMatchObject({ dryRun: true, plan: { volume: VM, vmid: 100 } });
    expect(removal.structuredContent.data.plan.warning).toContain("cannot be undone");
    const restore = await call("proxmox_backup_restore", { volume: VM, vmid: 102, force: true });
    expect(restore.structuredContent.data).toMatchObject({ dryRun: true, plan: { vmid: 102, replaces: { name: "velha" } } });
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 removing a backup needs confirm_name equal to the volume", async () => {
    const input = { action: "remove", volume: VM, dry_run: false, confirm: true };
    refusedBy(await call("proxmox_backup_action", input), "confirm_name");
    refusedBy(await call("proxmox_backup_action", { ...input, confirm_name: CT }), "confirm_name");
    refusedBy(await call("proxmox_backup_action", { ...input, confirm: false, confirm_name: VM }), "confirm: true");
    expect(requests).toEqual([]);
    const done = await call("proxmox_backup_action", { ...input, confirm_name: VM });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ removed: true, exitStatus: "OK" });
    expect(writes()).toEqual([`DELETE /nodes/pve1/storage/local/content/${VM}`]);
  });

  // SPECSFY: AC-019
  test("AC-019 restoring over a guest needs the vmid and confirm_name equal to it", async () => {
    const input = { volume: VM, vmid: 102, force: true, dry_run: false, confirm: true };
    refusedBy(await call("proxmox_backup_restore", input), "confirm_name");
    refusedBy(await call("proxmox_backup_restore", { ...input, confirm_name: "velha" }), "confirm_name");
    refusedBy(await call("proxmox_backup_restore", { ...input, confirm: false, confirm_name: "102" }), "confirm: true");
    refusedBy(await call("proxmox_backup_restore", { ...input, vmid: undefined, confirm_name: "undefined" }), "vmid");
    expect(requests).toEqual([]);
    const done = await call("proxmox_backup_restore", { ...input, confirm_name: "102" });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "restore", VM, "--vmid", "102", "--force", "--confirm", "102"]);
    expect(writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "102", archive: VM, force: "1" })}`]);
  });

  // SPECSFY: AC-019
  test("AC-019 a field of the other action is refused, not ignored, and each action needs its own", async () => {
    for (const [field, value] of [["vmid", 100], ["storage", "local"], ["mode", "stop"], ["compress", "zstd"], ["notes", "x"], ["protected", false]] as const) {
      refusedBy(await call("proxmox_backup_action", { action: "remove", volume: VM, [field]: value }), field);
    }
    for (const [field, value] of [["volume", VM], ["confirm_name", "100"]] as const) refusedBy(await call("proxmox_backup_action", { action: "create", vmid: 100, [field]: value }), field);
    refusedBy(await call("proxmox_backup_action", { action: "create" }), "vmid");
    refusedBy(await call("proxmox_backup_action", { action: "remove" }), "volume");
    expect(calls).toEqual([]);
  });
});

describe("reach of the new tools", () => {
  // SPECSFY: AC-020
  test("AC-020 the MCP over HTTP lists the four tools with the same schema as stdio", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const listed = (await (await fx.client()).listTools()).tools;
      expect(added(listed.map((t) => t.name))).toEqual(TOOLS);
      const stdio = tools();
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

  // SPECSFY: AC-020
  test("AC-020 a confirmed change over HTTP is recorded as an operation of the mcp", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      const change = { dry_run: false, confirm: true };
      for (const [name, input] of [
        ["proxmox_backup_action", { action: "create", vmid: 100, ...change }],
        ["proxmox_backup_action", { action: "remove", volume: VM, confirm_name: VM, ...change }],
        ["proxmox_backup_restore", { volume: VM, vmid: 102, force: true, confirm_name: "102", ...change }],
        ["proxmox_guest_migrate", { vmid: 100, target: "pve2", ...change }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect(fx.exec.runs.map((r) => r.argv)).toEqual([
        ["server", "proxmox", "backup", "create", "100", "--yes", "--json"],
        ["server", "proxmox", "backup", "remove", VM, "--confirm", VM, "--json"],
        ["server", "proxmox", "backup", "restore", VM, "--vmid", "102", "--force", "--confirm", "102", "--json"],
        ["server", "proxmox", "guest", "migrate", "100", "--target", "pve2", "--yes", "--json"],
      ]);
      expect((fx.db.query("SELECT mode, actor, status, command FROM operations").all() as Array<Record<string, string>>).map((o) => [o.mode, o.actor, o.status, o.command]).sort()).toEqual([
        ["run", "mcp", "succeeded", '["proxmox","backup","create"]'],
        ["run", "mcp", "succeeded", '["proxmox","backup","remove"]'],
        ["run", "mcp", "succeeded", '["proxmox","backup","restore"]'],
        ["run", "mcp", "succeeded", '["proxmox","guest","migrate"]'],
      ]);
    } finally {
      await fx.stop();
    }
  });

  // SPECSFY: AC-020
  test("AC-020 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(added(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name)), edition).toEqual([]);
    const open = tools(undefined);
    expect(added(Object.keys(open))).toEqual(TOOLS);
    for (const [name, input] of [["proxmox_backups", {}], ["proxmox_backup_action", { action: "create", vmid: 100 }], ["proxmox_backup_restore", { volume: VM }], ["proxmox_guest_migrate", { vmid: 100, target: "pve2" }]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-027
  test("AC-027 the four editions have the same five commands and the others none", () => {
    for (const edition of WITH) {
      for (const command of COMMANDS) {
        const shape = commandShape(edition, ["proxmox", ...command.split(" ")]);
        expect(shape, `${edition} ${command}`).toBeDefined();
        expect(shape, `${edition} ${command}`).toEqual(commandShape("server", ["proxmox", ...command.split(" ")])!);
      }
    }
    for (const edition of WITHOUT) expect(commandShape(edition, ["proxmox"]), edition).toBeUndefined();
  });

  // SPECSFY: AC-027
  test("AC-027 each command has a route or an operation in the Proxmox row, with its web and TUI screen", () => {
    for (const edition of WITH) {
      const row = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(row.web).toBe("/proxmox");
      expect(withEdition(edition, () => availableScreens().map((s) => s.id))).toContain("proxmox");
      const route = row.actions.find((a) => a.label === "proxmox backup list")?.route;
      expect(route, edition).toBe("GET /api/v1/proxmox/:connection/backups");
      expect(editionRoutes(edition).map((r) => `${r.method} ${r.path}`)).toContain(route!);
      for (const command of COMMANDS.filter((c) => c !== "backup list")) {
        const action = row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`);
        expect(action, `${edition} ${command}`).toMatchObject({ operation: true, changes: true });
        // `--yes` does not stand for the typed text: the removal never takes it and the forced restore ignores it.
        expect(action!.required ?? [], command).toEqual(command === "backup remove" ? [] : ["--yes"]);
      }
    }
  });

  // SPECSFY: AC-027
  test("AC-027 each command is behind an MCP tool", async () => {
    await call("proxmox_backups", {});
    await call("proxmox_backup_action", { action: "create", vmid: 100 });
    await call("proxmox_backup_action", { action: "remove", volume: VM });
    await call("proxmox_backup_restore", { volume: VM });
    await call("proxmox_guest_migrate", { vmid: 100, target: "pve2" });
    expect(calls.map((argv) => argv.slice(2, 4).join(" ")).sort()).toEqual(COMMANDS);
  });
});
