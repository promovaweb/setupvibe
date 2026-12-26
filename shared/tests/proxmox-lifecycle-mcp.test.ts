/**
 * MCP tools of the Proxmox snapshots, clone and removal: the same data as the
 * commands, the plan by default, the typed confirmation, the reach by
 * transport and edition, and the parity of the new commands (spec 0091,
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

const TOOLS = ["proxmox_guest_clone", "proxmox_guest_remove", "proxmox_snapshot_action", "proxmox_snapshots"];
const COMMANDS = ["guest clone", "guest remove", "snapshot create", "snapshot list", "snapshot remove", "snapshot rollback"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: string[];
let calls: string[][];

/** One simulated node: VM 100 running with two snapshots, VM 102 stopped and template 9000. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = init.body ?? url.search.slice(1);
  requests.push(`${init.method} ${path}${init.method !== "GET" && params ? `?${params}` : ""}`);
  const data = (() => {
    if (init.method !== "GET") return "UPID:pve1:0001:0002:0003:task:100:root@pam:";
    if (path === "/nodes") return [{ node: "pve1", status: "online" }];
    if (path === "/cluster/nextid") return "105";
    if (path === "/cluster/resources") {
      return [
        { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
        { vmid: 102, type: "qemu", node: "pve1", name: "velha", status: "stopped" },
        { vmid: 9000, type: "qemu", node: "pve1", name: "base", status: "stopped", template: 1 },
      ];
    }
    if (path.endsWith("/snapshot")) return [{ name: "limpo", snaptime: 1766577600 }, { name: "antes-upgrade", snaptime: 1766664000, parent: "limpo", vmstate: 1 }, { name: "current" }];
    if (path.endsWith("/status/current")) return { status: path.includes("/100/") ? "running" : "stopped" };
    if (path.endsWith("/config")) return { name: "velha", scsi0: "local-lvm:vm-102-disk-0,size=32G" };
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
  home = mkdtempSync(join(tmpdir(), "sv-pve-life-mcp-"));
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

describe("snapshots, clone and removal", () => {
  // SPECSFY: AC-018
  test("AC-018 the server edition lists the four tools and only the list is a read", () => {
    const t = tools();
    expect(added(Object.keys(t))).toEqual(TOOLS);
    for (const name of TOOLS) expect(t[name]!.annotations?.readOnlyHint === true, name).toBe(name === "proxmox_snapshots");
    for (const name of ["proxmox_guest_remove", "proxmox_snapshot_action"]) expect(t[name]!.annotations?.destructiveHint, name).toBe(true);
  });

  // SPECSFY: AC-018
  test("AC-018 proxmox_snapshots returns the data of proxmox snapshot list --json", async () => {
    const reply = await call("proxmox_snapshots", { connection: "casa", vmid: 100 });
    expect(reply.isError).toBe(false);
    expect(calls).toEqual([["server", "proxmox", "snapshot", "list", "100", "--connection", "casa"]]);
    expect(reply.structuredContent.data).toEqual((await runCli(["server", "proxmox", "snapshot", "list", "100"])).envelope!.data as never);
    expect(reply.structuredContent.data.snapshots.map((s: { name: string }) => s.name)).toEqual(["antes-upgrade", "limpo"]);
  });

  // SPECSFY: AC-018
  test("AC-018 creating a snapshot plans by default and runs with confirm, bringing the task", async () => {
    const input = { connection: "casa", vmid: 100, action: "create", name: "novo", description: "- antes do upgrade", vmstate: true, timeout: 60 };
    expect((await call("proxmox_snapshot_action", input)).structuredContent.data).toMatchObject({ dryRun: true, plan: { action: "create", name: "novo", description: "- antes do upgrade", vmstate: true } });
    refusedBy(await call("proxmox_snapshot_action", { ...input, dry_run: false }), "confirm: true");
    expect(writes()).toEqual([]);
    const done = await call("proxmox_snapshot_action", { ...input, dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ changed: true, exitStatus: "OK" });
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot?snapname=novo&description=-+antes+do+upgrade&vmstate=1"]);
    refusedBy(await call("proxmox_snapshot_action", { vmid: 100, action: "rollback", name: "limpo", vmstate: true }), "vmstate");
  });

  // SPECSFY: AC-018
  test("AC-018 cloning plans by default and sends the chosen id, mode, node and storage", async () => {
    const template = await call("proxmox_guest_clone", { vmid: 9000, name: "web-02" });
    expect(template.structuredContent.data).toMatchObject({ dryRun: true, plan: { newid: 105, mode: "linked" } });
    const input = { connection: "casa", vmid: 100, name: "copia", newid: 120, mode: "full", target: "pve1", storage: "local-lvm", timeout: 900, dry_run: false };
    refusedBy(await call("proxmox_guest_clone", input), "confirm: true");
    expect(writes()).toEqual([]);
    const done = await call("proxmox_guest_clone", { ...input, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ changed: true, exitStatus: "OK", guest: { vmid: 120, name: "copia", node: "pve1" } });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "clone", "100", "--connection", "casa", "--name", "copia", "--newid", "120", "--target", "pve1", "--storage", "local-lvm", "--timeout", "900", "--full", "--yes"]);
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/clone?newid=120&name=copia&full=1&target=pve1&storage=local-lvm"]);
  });
});

describe("confirmation of what deletes data", () => {
  // SPECSFY: AC-019
  test("AC-019 rollback, snapshot removal and guest removal return the plan by default, without a write", async () => {
    for (const action of ["rollback", "remove"]) {
      const plan = await call("proxmox_snapshot_action", { vmid: 100, action, name: "limpo" });
      expect(plan.structuredContent.data, action).toMatchObject({ dryRun: true, plan: { action, name: "limpo" } });
      expect(plan.structuredContent.data.plan.warning).toContain("limpo");
    }
    const removal = await call("proxmox_guest_remove", { vmid: 102 });
    expect(removal.structuredContent.data).toMatchObject({ dryRun: true, plan: { vmid: 102, disks: [{ id: "scsi0" }] } });
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 rollback and snapshot removal need confirm_name equal to the snapshot", async () => {
    for (const [action, request] of [["rollback", "POST /nodes/pve1/qemu/100/snapshot/limpo/rollback"], ["remove", "DELETE /nodes/pve1/qemu/100/snapshot/limpo"]] as const) {
      requests = [];
      const input = { vmid: 100, action, name: "limpo", dry_run: false, confirm: true };
      refusedBy(await call("proxmox_snapshot_action", input), "confirm_name");
      refusedBy(await call("proxmox_snapshot_action", { ...input, confirm_name: "antes-upgrade" }), "confirm_name");
      refusedBy(await call("proxmox_snapshot_action", { ...input, confirm: false, confirm_name: "limpo" }), "confirm: true");
      expect(requests).toEqual([]);
      const done = await call("proxmox_snapshot_action", { ...input, confirm_name: "limpo" });
      expect(done.isError, JSON.stringify(done)).toBe(false);
      expect(writes()).toEqual([request]);
    }
  });

  // SPECSFY: AC-019
  test("AC-019 removing a guest needs confirm_name equal to the vmid", async () => {
    const input = { vmid: 102, purge: true, dry_run: false, confirm: true };
    refusedBy(await call("proxmox_guest_remove", input), "confirm_name");
    refusedBy(await call("proxmox_guest_remove", { ...input, confirm_name: "velha" }), "confirm_name");
    refusedBy(await call("proxmox_guest_remove", { ...input, confirm: false, confirm_name: "102" }), "confirm: true");
    expect(requests).toEqual([]);
    const done = await call("proxmox_guest_remove", { ...input, confirm_name: "102" });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ removed: true, exitStatus: "OK" });
    expect(writes()).toEqual(["DELETE /nodes/pve1/qemu/102?purge=1&destroy-unreferenced-disks=1"]);
  });

  // SPECSFY: AC-019
  test("AC-019 a running guest is not removed even with the confirmation", async () => {
    const reply = await call("proxmox_guest_remove", { vmid: 100, dry_run: false, confirm: true, confirm_name: "100" });
    expect([reply.isError, reply.structuredContent.exitCode]).toEqual([true, ExitCode.USAGE]);
    expect(writes()).toEqual([]);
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
        ["proxmox_snapshot_action", { vmid: 100, action: "rollback", name: "limpo", confirm_name: "limpo", ...change }],
        ["proxmox_guest_clone", { vmid: 100, name: "copia", ...change }],
        ["proxmox_guest_remove", { vmid: 102, confirm_name: "102", ...change }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect(fx.exec.runs.map((r) => r.argv)).toEqual([
        ["server", "proxmox", "snapshot", "rollback", "100", "limpo", "--confirm", "limpo", "--json"],
        ["server", "proxmox", "guest", "clone", "100", "--name", "copia", "--yes", "--json"],
        ["server", "proxmox", "guest", "remove", "102", "--confirm", "102", "--json"],
      ]);
      expect((fx.db.query("SELECT mode, actor, status, command FROM operations").all() as Array<Record<string, string>>).map((o) => [o.mode, o.actor, o.status, o.command]).sort()).toEqual([
        ["run", "mcp", "succeeded", '["proxmox","guest","clone"]'],
        ["run", "mcp", "succeeded", '["proxmox","guest","remove"]'],
        ["run", "mcp", "succeeded", '["proxmox","snapshot","rollback"]'],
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
    for (const [name, input] of [["proxmox_snapshots", { vmid: 100 }], ["proxmox_snapshot_action", { vmid: 100, action: "create", name: "novo" }], ["proxmox_guest_clone", { vmid: 100, name: "copia" }], ["proxmox_guest_remove", { vmid: 102 }]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-027
  test("AC-027 the four editions have the same six commands and the others none", () => {
    for (const edition of WITH) for (const command of COMMANDS) expect(commandShape(edition, ["proxmox", ...command.split(" ")]), `${edition} ${command}`).toEqual(commandShape("server", ["proxmox", ...command.split(" ")])!);
    for (const edition of WITHOUT) expect(commandShape(edition, ["proxmox"]), edition).toBeUndefined();
  });

  // SPECSFY: AC-027
  test("AC-027 each command has a route or an operation in the Proxmox row, with its web and TUI screen", () => {
    for (const edition of WITH) {
      const row = parityRows(edition).find((r) => r.tui === "proxmox")!;
      expect(row.web).toBe("/proxmox");
      expect(withEdition(edition, () => availableScreens().map((s) => s.id))).toContain("proxmox");
      const route = row.actions.find((a) => a.label === "proxmox snapshot list")?.route;
      expect(route, edition).toBe("GET /api/v1/proxmox/:connection/guests/:vmid/snapshots");
      expect(editionRoutes(edition).map((r) => `${r.method} ${r.path}`)).toContain(route!);
      for (const command of COMMANDS.filter((c) => c !== "snapshot list")) {
        const action = row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`);
        expect(action, `${edition} ${command}`).toMatchObject({ operation: true, changes: true });
        // `--yes` stands for the confirmation only where nothing is deleted.
        expect(action!.required ?? [], command).toEqual(["snapshot create", "guest clone"].includes(command) ? ["--yes"] : []);
      }
    }
  });

  // SPECSFY: AC-027
  test("AC-027 each command is behind an MCP tool", async () => {
    await call("proxmox_snapshots", { vmid: 100 });
    for (const [action, name] of [["create", "novo"], ["rollback", "limpo"], ["remove", "limpo"]]) await call("proxmox_snapshot_action", { vmid: 100, action, name });
    await call("proxmox_guest_clone", { vmid: 100, name: "copia" });
    await call("proxmox_guest_remove", { vmid: 102 });
    expect(calls.map((argv) => argv.slice(2, 4).join(" ")).sort()).toEqual(COMMANDS);
  });
});
