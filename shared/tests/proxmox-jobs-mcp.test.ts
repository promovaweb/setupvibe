/**
 * MCP tools of the Proxmox backup jobs and of the change of a backup: the
 * same data as the commands, the plan by default, the typed confirmation, the
 * reach by transport and edition, and the parity of the new commands (spec
 * 0093, AC-020 to AC-022).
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

const TOOLS = ["proxmox_backup_job_action", "proxmox_backup_jobs", "proxmox_backup_uncovered", "proxmox_backup_update"];
const READS: Record<string, string> = {
  "backup job list": "GET /api/v1/proxmox/:connection/backup-jobs",
  "backup job show": "GET /api/v1/proxmox/:connection/backup-jobs/:id",
  "backup uncovered": "GET /api/v1/proxmox/:connection/backup-jobs/uncovered",
};
const WRITES = ["backup job create", "backup job remove", "backup job update", "backup update"];
const COMMANDS = [...Object.keys(READS), ...WRITES].sort();
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const JOB = "backup-1a2b3c4d-5e6f";
const VM = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const OPEN = "local:backup/vzdump-qemu-100-2026_12_21-03_00_00.vma.zst";
const NIGHTLY = { action: "create", schedule: "mon..fri 02:00", storage: "local", vmid: [100, 101] };

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let jobs: Array<Record<string, unknown>>;
let backups: Array<Record<string, unknown>>;
let requests: string[];
let calls: string[][];

/** One simulated node with two guests, one job, a protected backup and one that is not. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  const query = new URLSearchParams(params).toString();
  requests.push(`${init.method} ${path}${init.method !== "GET" && query ? `?${query}` : ""}`);
  const ok = (data: unknown) => Response.json({ data });
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/resources" && params.type === "storage") return ok([{ node: "pve1", storage: "local", plugintype: "dir", content: "iso,backup", status: "available" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" }, { vmid: 101, type: "lxc", node: "pve1", name: "banco", status: "running" }]);
  if (path === "/cluster/backup-info/not-backed-up") return ok([{ vmid: 101, type: "lxc", name: "banco" }]);
  if (path === "/cluster/backup") {
    if (init.method === "POST") jobs.push(params);
    return ok(init.method === "GET" ? jobs : null);
  }
  const content = "/nodes/pve1/storage/local/content";
  if (path === content) return ok(backups);
  if (path.startsWith(`${content}/`)) {
    Object.assign(backups.find((b) => b.volid === path.slice(content.length + 1))!, params);
    return ok(null);
  }
  const job = jobs.find((j) => path === `/cluster/backup/${j.id}`);
  if (!job) throw new Error(`no route ${init.method} ${path}`);
  if (init.method === "DELETE") jobs = jobs.filter((j) => j !== job);
  if (init.method === "PUT") Object.assign(job, params);
  return ok(init.method === "GET" ? job : null);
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
const jobAction = (input: Record<string, unknown>) => call("proxmox_backup_job_action", input);
const change = (input: Record<string, unknown>) => call("proxmox_backup_update", input);
const added = (names: string[]) => names.filter((n) => TOOLS.includes(n)).sort();
const writes = () => requests.filter((r) => !r.startsWith("GET"));
const REAL = { dry_run: false, confirm: true };
const refusedBy = (reply: Reply, field: string) => {
  expect([reply.isError, reply.structuredContent.exitCode]).toEqual([true, ExitCode.USAGE]);
  expect(reply.structuredContent.error).toContain(field);
};
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent.data;
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-jobs-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  jobs = [{ id: JOB, schedule: "daily", enabled: 1, storage: "local", vmid: "100", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7", comment: "noturno" }];
  backups = [
    { volid: VM, vmid: 100, ctime: 1797735600, size: 2048, format: "vma.zst", protected: 1, notes: "antes" },
    { volid: OPEN, vmid: 100, ctime: 1797822000, size: 2048, format: "vma.zst" },
  ];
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
  // SPECSFY: AC-020
  test("AC-020 stdio and HTTP list the four tools with the same schema, whatever the Docker access", async () => {
    const stdio = tools();
    expect(added(Object.keys(stdio))).toEqual(TOOLS);
    for (const name of TOOLS) expect(stdio[name]!.annotations?.readOnlyHint === true, name).toBe(["proxmox_backup_jobs", "proxmox_backup_uncovered"].includes(name));
    expect(stdio.proxmox_backup_job_action!.annotations?.destructiveHint).toBe(true);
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

  // SPECSFY: AC-020
  test("AC-020 proxmox_backup_jobs is the list without an id and the detail, with its guests, with one", async () => {
    const list = succeeded(await call("proxmox_backup_jobs"));
    expect(calls).toEqual([["server", "proxmox", "backup", "job", "list"]]);
    expect(list).toEqual((await runCli(["server", "proxmox", "backup", "job", "list"])).envelope!.data);
    expect(list.jobs.map((j: { id: string }) => j.id)).toEqual([JOB]);
    const detail = succeeded(await call("proxmox_backup_jobs", { connection: "casa", id: JOB }));
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "job", "show", JOB, "--connection", "casa"]);
    expect(detail.job).toMatchObject({ id: JOB, guests: [{ vmid: 100, name: "web", type: "vm", node: "pve1" }] });
  });

  // SPECSFY: AC-020
  test("AC-020 proxmox_backup_uncovered brings the guests outside every job", async () => {
    expect(succeeded(await call("proxmox_backup_uncovered", { connection: "casa" }))).toEqual({ connection: "casa", guests: [{ vmid: 101, name: "banco", type: "lxc" }] });
    expect(calls).toEqual([["server", "proxmox", "backup", "uncovered", "--connection", "casa"]]);
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-021
  test("AC-021 creating plans by default and needs confirm to write; then it brings the id", async () => {
    expect(succeeded(await jobAction(NIGHTLY))).toMatchObject({ dryRun: true, plan: { schedule: "mon..fri 02:00", guests: [{ vmid: 100 }, { vmid: 101 }], enabled: true } });
    refusedBy(await jobAction({ ...NIGHTLY, dry_run: false }), "confirm: true");
    expect(writes()).toEqual([]);
    const done = succeeded(await jobAction({ ...NIGHTLY, ...REAL }));
    expect(done).toMatchObject({ changed: true, job: { schedule: "mon..fri 02:00" } });
    expect(done.id).toMatch(/^backup-/);
    expect(writes()).toHaveLength(1);
    expect(jobs.at(-1)!.id).toBe(done.id);
  });

  // SPECSFY: AC-021
  test("AC-021 every field of the creation reaches the command, and enabled false creates it off", async () => {
    succeeded(await jobAction({
      connection: "casa", action: "create", schedule: "sat 03:00", storage: "local", all: true, exclude: [101], node: "pve1", mode: "stop", compress: "gzip",
      keep_last: 1, keep_hourly: 2, keep_daily: 3, keep_weekly: 4, keep_monthly: 5, keep_yearly: 0, notes_template: "- {{guestname}}", comment: "- noturno", enabled: false, ...REAL,
    }));
    expect(calls.at(-1)).toContain("--disabled");
    expect(Object.fromEntries(new URLSearchParams(writes()[0]!.split("?")[1]))).toEqual({
      id: expect.any(String), schedule: "sat 03:00", storage: "local", all: "1", exclude: "101", node: "pve1", mode: "stop", compress: "gzip", enabled: "0",
      "prune-backups": "keep-last=1,keep-hourly=2,keep-daily=3,keep-weekly=4,keep-monthly=5,keep-yearly=0", "notes-template": "- {{guestname}}", comment: "- noturno",
    });
    const pool = calls.length;
    await jobAction({ action: "create", schedule: "daily", storage: "local", pool: "producao", keep_all: true, enabled: true }).catch(() => {});
    expect(calls[pool]).toEqual(["server", "proxmox", "backup", "job", "create", "--schedule=daily", "--storage", "local", "--pool", "producao", "--keep-all", "--dry-run"]);
  });

  // SPECSFY: AC-021
  test("AC-021 changing sends only what is different; enabled turns the job on or off", async () => {
    const input = { action: "update", id: JOB, enabled: false, clear: ["retention", "comment"] };
    expect(succeeded(await jobAction(input)).plan.changes.map((c: { field: string }) => c.field)).toEqual(["enabled", "retention", "comment"]);
    expect(writes()).toEqual([]);
    succeeded(await jobAction({ ...input, ...REAL }));
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "job", "update", JOB, "--disable", "--clear", "retention,comment", "--yes"]);
    expect(writes()).toEqual([`PUT /cluster/backup/${JOB}?enabled=0&delete=prune-backups%2Ccomment`]);
    succeeded(await jobAction({ action: "update", id: JOB, enabled: true }));
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "job", "update", JOB, "--enable", "--dry-run"]);
  });

  // SPECSFY: AC-021
  test("AC-021 removing plans by default and needs confirm_name equal to the id", async () => {
    const input = { action: "remove", id: JOB };
    expect(succeeded(await jobAction(input))).toMatchObject({ dryRun: true, plan: { id: JOB, job: { guests: [{ vmid: 100 }] } } });
    requests = [];
    refusedBy(await jobAction({ ...input, ...REAL }), `confirm_name equal to ${JOB}`);
    refusedBy(await jobAction({ ...input, ...REAL, confirm_name: "outro" }), "confirm_name");
    refusedBy(await jobAction({ ...input, dry_run: false, confirm_name: JOB }), "confirm: true");
    expect(requests).toEqual([]);
    expect(succeeded(await jobAction({ ...input, ...REAL, confirm_name: JOB }))).toMatchObject({ removed: true, id: JOB });
    expect(writes()).toEqual([`DELETE /cluster/backup/${JOB}`]);
  });

  // SPECSFY: AC-021
  test("AC-021 a field of another action is refused, not ignored, and update and remove need the id", async () => {
    const fields = {
      schedule: "daily", storage: "local", vmid: [100], all: false, exclude: [101], pool: "producao", node: "pve1", mode: "stop", compress: "gzip", keep_last: 1, keep_hourly: 1, keep_daily: 1,
      keep_weekly: 1, keep_monthly: 1, keep_yearly: 1, keep_all: false, notes_template: "x", comment: "x", enabled: true, clear: ["node"],
    };
    for (const [field, value] of Object.entries(fields)) refusedBy(await jobAction({ action: "remove", id: JOB, [field]: value }), field);
    for (const [field, value] of [["id", JOB], ["clear", ["node"]], ["confirm_name", JOB]] as const) refusedBy(await jobAction({ ...NIGHTLY, [field]: value }), field);
    refusedBy(await jobAction({ action: "update", id: JOB, comment: "x", confirm_name: JOB }), "confirm_name");
    for (const action of ["update", "remove"]) refusedBy(await jobAction({ action }), "id");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 taking the protection off plans by default and needs confirm_name equal to the volume", async () => {
    const input = { volume: VM, protected: false };
    expect(succeeded(await change(input))).toMatchObject({ dryRun: true, plan: { unprotects: true } });
    requests = [];
    refusedBy(await change({ ...input, ...REAL }), `confirm_name equal to ${VM}`);
    refusedBy(await change({ ...input, ...REAL, confirm_name: OPEN }), "confirm_name");
    refusedBy(await change({ ...input, dry_run: false, confirm_name: VM }), "confirm: true");
    expect(requests).toEqual([]);
    expect(succeeded(await change({ ...input, ...REAL, confirm_name: VM }))).toMatchObject({ changed: true, backup: { protected: false } });
    expect(writes()).toEqual([`PUT /nodes/pve1/storage/local/content/${VM}?protected=0`]);
    // The backup already is unprotected: only the notes change, and the command does not ask for the text.
    expect(succeeded(await change({ volume: OPEN, protected: false, notes: "nova", ...REAL, confirm_name: OPEN }))).toMatchObject({ changed: true, backup: { notes: "nova" } });
  });

  // SPECSFY: AC-021
  test("AC-021 protecting and changing or erasing the notes need only confirm", async () => {
    refusedBy(await change({ volume: VM }), "notes or protected");
    refusedBy(await change({ volume: OPEN, protected: true, confirm_name: OPEN }), "confirm_name");
    refusedBy(await change({ volume: OPEN, protected: true, dry_run: false }), "confirm: true");
    expect(calls).toEqual([]);
    expect(succeeded(await change({ volume: OPEN, protected: true, notes: "- troca", ...REAL }))).toMatchObject({ backup: { protected: true, notes: "- troca" } });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "backup", "update", OPEN, "--notes=- troca", "--protected", "true", "--yes"]);
    expect(succeeded(await change({ volume: VM, notes: "", ...REAL }))).toMatchObject({ changed: true, backup: { notes: null, protected: true } });
    expect(writes().at(-1)).toBe(`PUT /nodes/pve1/storage/local/content/${VM}?notes=`);
  });

  // SPECSFY: AC-021
  test("AC-021 a confirmed change over HTTP is recorded as an operation of the mcp", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      for (const [name, input] of [
        ["proxmox_backup_job_action", { ...NIGHTLY, ...REAL }],
        ["proxmox_backup_job_action", { action: "update", id: JOB, enabled: false, ...REAL }],
        ["proxmox_backup_job_action", { action: "remove", id: JOB, confirm_name: JOB, ...REAL }],
        ["proxmox_backup_update", { volume: VM, protected: false, confirm_name: VM, ...REAL }],
      ] as const) {
        const reply = (await client.callTool({ name, arguments: input as never })) as { isError?: boolean };
        expect(reply.isError, name).toBe(false);
      }
      expect(fx.exec.runs.map((r) => r.argv)).toEqual([
        ["server", "proxmox", "backup", "job", "create", "--schedule=mon..fri 02:00", "--storage", "local", "--vmid", "100,101", "--yes", "--json"],
        ["server", "proxmox", "backup", "job", "update", JOB, "--disable", "--yes", "--json"],
        ["server", "proxmox", "backup", "job", "remove", JOB, "--confirm", JOB, "--json"],
        ["server", "proxmox", "backup", "update", VM, "--protected", "false", "--yes", "--confirm", VM, "--json"],
      ]);
      expect((fx.db.query("SELECT mode, actor, status, command FROM operations").all() as Array<Record<string, string>>).map((o) => [o.mode, o.actor, o.status, o.command]).sort())
        .toEqual(WRITES.map((command) => ["run", "mcp", "succeeded", JSON.stringify(["proxmox", ...command.split(" ")])]).sort());
    } finally {
      await fx.stop();
    }
  });
});

describe("parity of the new commands", () => {
  // SPECSFY: AC-022
  test("AC-022 the four editions have the seven commands, each one with its route or operation, and the web and TUI screen", () => {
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
        const action = row.actions.find((a) => a.command?.join(" ") === `proxmox ${command}`);
        expect(action, `${edition} ${command}`).toMatchObject({ operation: true, changes: true });
        expect(action!.required ?? [], command).toEqual(command === "backup job remove" ? [] : ["--yes"]);
      }
    }
  });

  // SPECSFY: AC-022
  test("AC-022 each command is behind an MCP tool", async () => {
    await call("proxmox_backup_jobs");
    await call("proxmox_backup_jobs", { id: JOB });
    await call("proxmox_backup_uncovered");
    await jobAction(NIGHTLY);
    await jobAction({ action: "update", id: JOB, comment: "x" });
    await jobAction({ action: "remove", id: JOB });
    await change({ volume: VM, notes: "x" });
    expect(calls.map((argv) => argv.slice(2, argv[3] === "job" ? 5 : 4).join(" ")).sort()).toEqual(COMMANDS);
  });

  // SPECSFY: AC-022
  test("AC-022 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) {
      expect(added(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name)), edition).toEqual([]);
      expect(commandShape(edition, ["proxmox"]), edition).toBeUndefined();
    }
    const open = tools(undefined);
    expect(added(Object.keys(open))).toEqual(TOOLS);
    for (const [name, input] of [["proxmox_backup_jobs", {}], ["proxmox_backup_uncovered", {}], ["proxmox_backup_job_action", NIGHTLY], ["proxmox_backup_update", { volume: VM, notes: "x" }]] as const) {
      expect((await open[name]!.call({ edition: "macos", ...input })).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    }
    expect(calls).toEqual([]);
  });
});
