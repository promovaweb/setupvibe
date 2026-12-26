/**
 * Proxmox backup jobs: list, show, create, update and remove, and the guests
 * outside every job, through the commands and the real parser, over a fake API
 * (spec 0093, AC-001 to AC-012).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { apiTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const JOB = "backup-1a2b3c4d-5e6f";
const OFF = "backup-9f8e7d6c-5b4a";
const NEXT = Date.parse("2026-12-28T02:00:00Z") / 1000;
const SAT = ["--schedule", "sat 03:00"];
const PBS = ["--storage", "pbs"];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster with two jobs. `refuse` is the 500 of the next write. */
function cluster() {
  const row = (node: string, storage: string, plugintype: string, content: string, shared = 0) => ({ node, storage, plugintype, content, shared, status: "available" });
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 101, type: "lxc", name: "banco", status: "running", node: "pve2" },
      { vmid: 105, type: "qemu", name: "teste", status: "stopped", node: "pve1" },
    ] as Array<Record<string, unknown>>,
    storages: [row("pve1", "local", "dir", "iso,backup"), row("pve1", "ssd", "lvmthin", "images"), row("pve1", "pbs", "pbs", "backup", 1), row("pve2", "pbs", "pbs", "backup", 1)],
    pools: { producao: [{ id: "qemu/100", vmid: 100, type: "qemu", node: "pve1" }, { id: "storage/pve1/pbs", storage: "pbs", type: "storage" }] } as Record<string, unknown[]>,
    // Perl sends numbers as text now and then: both forms are here.
    jobs: [
      { id: OFF, type: "vzdump", schedule: "sat 03:00", enabled: 0, storage: "local", all: 1, exclude: "105", mode: "stop", compress: "0", "next-run": NEXT },
      { id: JOB, type: "vzdump", schedule: "mon..fri 02:00", enabled: "1", storage: "local", vmid: "100,101", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7,keep-weekly=4", comment: "noturno", "notes-template": "{{guestname}}", "next-run": String(NEXT) },
    ] as Array<Record<string, any>>,
    uncovered: [{ vmid: 200, type: "lxc", name: "fila" }, { vmid: "102", type: "qemu", name: "velha" }] as Array<Record<string, unknown>>,
    calls: [] as string[], refuse: undefined as string | undefined, keepRemoved: false,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Form of the only write. */
    body: (): Record<string, string> => {
      expect(self.writes()).toHaveLength(1);
      return Object.fromEntries(new URLSearchParams(self.writes()[0]!.split("?")[1]));
    },
    job: (id = JOB) => self.jobs.find((j) => j.id === id)!,
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      if (method !== "GET" && self.refuse) return Response.json({ data: null, message: self.refuse }, { status: 500 });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
      if (path === "/cluster/resources") return ok(params.type === "storage" ? self.storages : self.guests);
      if (path === "/cluster/backup-info/not-backed-up") return ok(self.uncovered);
      if (path.startsWith("/pools/")) {
        const members = self.pools[path.slice(7)];
        return members ? ok({ members }) : Response.json({ data: null, message: `pool '${path.slice(7)}' does not exist` }, { status: 500 });
      }
      if (path === "/cluster/backup") {
        if (method === "GET") return ok(self.jobs);
        self.jobs.push({ ...params });
        return ok(null);
      }
      const id = path.match(/^\/cluster\/backup\/([^/]+)$/)?.[1];
      if (!id) throw new Error(`no route ${method} ${path}`);
      const job = self.job(id);
      if (!job) return Response.json({ data: null, message: "Parameter verification failed.", errors: { id: `No such job '${id}'` } }, { status: 400 });
      if (method === "DELETE" && !self.keepRemoved) self.jobs = self.jobs.filter((j) => j !== job);
      if (method === "PUT") {
        const { delete: gone = "", ...set } = params;
        Object.assign(job, set);
        for (const key of gone.split(",")) delete job[key];
      }
      return ok(method === "GET" ? job : null);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-jobs-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const fetchOf = (server: ReturnType<typeof cluster>) => async (url: string, init: { method: string; body?: string }) => {
  const { pathname, search } = new URL(url);
  return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
};

/** `setupvibe proxmox backup <argv>`, from the parser to the result. */
async function backup(...argv: string[]) {
  try {
    const { command, args, options, path } = parse(createProxmoxCommand({ db, fetch: fetchOf(pve) }), ["backup", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const job = (...argv: string[]) => backup("job", ...argv);
const create = (...argv: string[]) => job("create", ...argv);
const update = (...argv: string[]) => job("update", JOB, ...argv);

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox backup job list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings every field of each job, by id", async () => {
    const listed = await job("list", "--json");
    expect(listed.code).toBe(0);
    expect(listed.data).toEqual({
      connection: "casa",
      jobs: [
        {
          id: JOB, schedule: "mon..fri 02:00", enabled: true, storage: "local", selection: { kind: "vmid", vmids: [100, 101] }, node: null, mode: "snapshot", compress: "zstd",
          retention: { keepAll: false, keepLast: null, keepHourly: null, keepDaily: 7, keepWeekly: 4, keepMonthly: null, keepYearly: null },
          notesTemplate: "{{guestname}}", comment: "noturno", nextRun: "2026-12-28T02:00:00.000Z",
        },
        { id: OFF, schedule: "sat 03:00", enabled: false, storage: "local", selection: { kind: "all", exclude: [105] }, node: null, mode: "stop", compress: "none", retention: null, notesTemplate: null, comment: null, nextRun: null },
      ],
    });
  });

  // SPECSFY: AC-001
  test("AC-001 makes a single request", async () => {
    await job("list");
    expect(pve.calls).toEqual(["GET /cluster/backup"]);
  });

  // SPECSFY: AC-001
  test("AC-001 reads a pool, a node, keep-all, and retention sent as an object; without enabled the job is on", async () => {
    pve.jobs = [
      { id: "a", schedule: "daily", pool: "producao", node: "pve1", "prune-backups": "keep-all=1" },
      { id: "b", schedule: "daily", vmid: 100, "prune-backups": { "keep-last": "3" } },
    ];
    const { jobs } = (await job("list")).data;
    expect(jobs[0]).toMatchObject({ enabled: true, selection: { kind: "pool", pool: "producao" }, node: "pve1", retention: { keepAll: true, keepLast: null }, storage: null, compress: null, nextRun: null });
    expect(jobs[1]).toMatchObject({ selection: { kind: "vmid", vmids: [100] }, retention: { keepAll: false, keepLast: 3 } });
  });

  // SPECSFY: AC-001
  test("AC-001 the table shows schedule, guests, retention and next run", async () => {
    const { text } = await job("list");
    for (const part of [JOB, "mon..fri 02:00", "100,101", "keep-daily=7,keep-weekly=4", "2026-12-28T02:00:00.000Z", "all except 105"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 without a job it says so and ends with 0", async () => {
    pve.jobs = [];
    const listed = await job("list");
    expect(listed.code).toBe(0);
    expect(listed.data.jobs).toEqual([]);
    expect(listed.text).toMatch(/no backup job/i);
  });

  // SPECSFY: AC-002
  test("AC-002 a job that is off shows off and no next run, even if Proxmox sends one", async () => {
    pve.jobs = [pve.job(OFF)];
    const listed = await job("list");
    expect(listed.data.jobs[0]).toMatchObject({ enabled: false, nextRun: null });
    expect(listed.text).toMatch(/\boff\b/);
    expect(listed.text).not.toContain("2026-12-28");
  });

  // SPECSFY: AC-002
  test("AC-002 an answer in another format has a readable cause", async () => {
    pve.jobs = [{ schedule: "daily" }];
    const listed = await job("list");
    expect(listed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(listed.text).toContain("unexpected format");
  });
});

describe("proxmox backup job show", () => {
  // SPECSFY: AC-003
  test("AC-003 a list brings its guests with name, type and node, from two reads", async () => {
    const shown = await job("show", JOB, "--json");
    expect(shown.data.job).toMatchObject({
      id: JOB, schedule: "mon..fri 02:00", retention: { keepDaily: 7 },
      guests: [{ vmid: 100, name: "web", type: "vm", node: "pve1" }, { vmid: 101, name: "banco", type: "lxc", node: "pve2" }],
    });
    expect(pve.calls).toContain(`GET /cluster/backup/${JOB}`);
    expect(pve.calls).toContain("GET /cluster/resources?type=vm");
    expect(pve.calls.filter((c) => !/^GET \/(cluster\/backup\/|cluster\/resources\?type=vm|nodes$)/.test(c))).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 all but the excluded ones", async () => {
    expect((await job("show", OFF)).data.job.guests.map((g: any) => g.vmid)).toEqual([100, 101]);
  });

  // SPECSFY: AC-003
  test("AC-003 a job that does not exist fails saying so", async () => {
    await refused(job("show", "backup-nao-existe"), /no backup job "backup-nao-existe"/i, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-003
  test("AC-003 a pool brings its members, and one that is gone brings none", async () => {
    pve.jobs = [{ id: "p", schedule: "daily", pool: "producao" }, { id: "q", schedule: "daily", pool: "sumiu" }];
    expect((await job("show", "p")).data.job.guests).toEqual([{ vmid: 100, name: "web", type: "vm", node: "pve1" }]);
    const gone = await job("show", "q");
    expect(gone.code).toBe(0);
    expect(gone.data.job.guests).toEqual([]);
    expect(gone.text).toContain("sumiu");
  });

  // SPECSFY: AC-003
  test("AC-003 a listed guest that is gone keeps its id, without a name", async () => {
    pve.job().vmid = "100,999";
    expect((await job("show", JOB)).data.job.guests[1]).toEqual({ vmid: 999, name: null, type: null, node: null });
  });

  // SPECSFY: AC-003
  test("AC-003 a job of one node only covers the guests of that node", async () => {
    pve.job(OFF).node = "pve2";
    expect((await job("show", OFF)).data.job.guests.map((g: any) => g.vmid)).toEqual([101]);
  });

  // SPECSFY: AC-003
  test("AC-003 without its own retention the text points to the one of the storage", async () => {
    expect((await job("show", OFF)).text).toMatch(/retention of the storage/);
  });
});

describe("proxmox backup uncovered", () => {
  // SPECSFY: AC-004
  test("AC-004 brings vmid, name and type, by vmid", async () => {
    const found = await backup("uncovered", "--json");
    expect(found.data).toEqual({ connection: "casa", guests: [{ vmid: 102, name: "velha", type: "vm" }, { vmid: 200, name: "fila", type: "lxc" }] });
    expect(pve.calls).toEqual(["GET /cluster/backup-info/not-backed-up"]);
  });

  // SPECSFY: AC-004
  test("AC-004 with everything covered it says so and ends with 0", async () => {
    pve.uncovered = [];
    const found = await backup("uncovered");
    expect(found.code).toBe(0);
    expect(found.data.guests).toEqual([]);
    expect(found.text).toMatch(/every VM and container is in a backup job/i);
  });

  // SPECSFY: AC-004
  test("AC-004 the table shows the guests, and one without a name too", async () => {
    pve.uncovered.push({ vmid: 300, type: "qemu" });
    const found = await backup("uncovered");
    for (const part of ["102", "velha", "200", "fila", "300"]) expect(found.text).toContain(part);
    expect(found.data.guests[2]).toEqual({ vmid: 300, name: null, type: "vm" });
  });
});

describe("proxmox backup job create", () => {
  const nightly = ["--schedule", "mon..fri 02:00", "--storage", "local", "--vmid", "100,101"];

  // SPECSFY: AC-005
  test("AC-005 the plan shows schedule, storage, guests, mode, compression and retention, and writes nothing", async () => {
    const plan = await create(...nightly, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { schedule: "mon..fri 02:00", storage: "local", enabled: true, mode: "snapshot", compress: "zstd", retention: null, warning: null, guests: [{ vmid: 100, name: "web" }, { vmid: 101, name: "banco" }] } });
    for (const part of ["mon..fri 02:00", "local", "100 (web)", "101 (banco)", "snapshot", "zstd", "retention of the storage"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 sends the job with a new id and returns it, without a task", async () => {
    const done = await create(...nightly, "--yes");
    expect(done.code).toBe(0);
    expect(pve.writes()[0]).toStartWith("POST /cluster/backup?");
    const body = pve.body();
    expect(body).toEqual({ id: expect.stringMatching(/^backup-[0-9a-f]{8}-[0-9a-f]{4}$/), schedule: "mon..fri 02:00", storage: "local", vmid: "100,101", mode: "snapshot", compress: "zstd", enabled: "1" });
    expect(done.data).toMatchObject({ changed: true, id: body.id, job: { id: body.id, schedule: "mon..fri 02:00" } });
    expect(done.data).not.toHaveProperty("upid");
    expect(done.text).toContain(body.id!);
  });

  // SPECSFY: AC-005
  test("AC-005 without a terminal it asks for --yes", async () => {
    await refused(create(...nightly), /--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 the id generator can be replaced", async () => {
    const { runJobCreation } = await import("../proxmox/backup-jobs");
    const transport = apiTransport({ url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", tlsVerify: true, fetch: fetchOf(pve) });
    const result = await runJobCreation(transport, { connection: "casa", schedule: "daily", storage: "local", all: true }, { newId: () => "backup-00000000-0000" });
    expect(result.id).toBe("backup-00000000-0000");
    expect(pve.body().id).toBe("backup-00000000-0000");
  });

  // SPECSFY: AC-005
  test("AC-005 none goes as 0, and a Backup Server takes no compression, with the reason in the plan", async () => {
    const plan = await create(...SAT, ...PBS, "--all", "--compress", "gzip", "--dry-run");
    expect(plan.data.plan.compress).toBeNull();
    expect(plan.data.plan.params).not.toHaveProperty("compress");
    expect(plan.text).toMatch(/Backup Server compresses/);
    await create(...SAT, "--storage", "local", "--all", "--compress", "none", "--yes");
    expect(pve.body().compress).toBe("0");
  });

  // SPECSFY: AC-006
  test("AC-006 --vmid sends the list", async () => {
    await create(...SAT, ...PBS, "--vmid", "100", "--yes");
    expect(pve.body()).toMatchObject({ vmid: "100" });
    expect(pve.body()).not.toHaveProperty("all");
  });

  // SPECSFY: AC-006
  test("AC-006 --all sends all, with the excluded ones when given", async () => {
    await create(...SAT, ...PBS, "--all", "--yes");
    expect(pve.body().all).toBe("1");
    expect(pve.body()).not.toHaveProperty("exclude");
    pve.calls = [];
    const done = await create(...SAT, ...PBS, "--all", "--exclude", "105", "--yes");
    expect(pve.body()).toMatchObject({ all: "1", exclude: "105" });
    expect(done.data.plan.guests.map((g: any) => g.vmid)).toEqual([100, 101]);
  });

  // SPECSFY: AC-006
  test("AC-006 --pool sends the pool, and an empty one warns", async () => {
    await create(...SAT, ...PBS, "--pool", "producao", "--yes");
    expect(pve.body().pool).toBe("producao");
    expect((await create(...SAT, ...PBS, "--pool", "sumiu", "--dry-run")).data.plan.warning).toMatch(/covers no VM or container/);
  });

  // SPECSFY: AC-006
  test("AC-006 node, notes, comment and a job created off", async () => {
    await create(...SAT, ...PBS, "--vmid", "100", "--node", "pve1", "--notes-template", "{{guestname}}", "--comment", "noturno", "--disabled", "--yes");
    expect(pve.body()).toMatchObject({ node: "pve1", "notes-template": "{{guestname}}", comment: "noturno", enabled: "0" });
  });

  // SPECSFY: AC-006
  test("AC-006 the notes template goes in one line and is read back as written", async () => {
    const done = await create(...SAT, ...PBS, "--all", "--notes-template", "a\\b\nc", "--yes");
    expect(pve.body()["notes-template"]).toBe("a\\\\b\\nc");
    expect(done.data.job.notesTemplate).toBe("a\\b\nc");
  });

  // SPECSFY: AC-007
  test("AC-007 refuses a missing schedule or storage", async () => {
    await refused(create(...PBS, "--vmid", "100", "--yes"), /--schedule/);
    await refused(create("--schedule", " ", ...PBS, "--vmid", "100", "--yes"), /--schedule/);
    await refused(create(...SAT, "--vmid", "100", "--yes"), /--storage/);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses no choice of guests, more than one, and --exclude without --all", async () => {
    await refused(create(...SAT, ...PBS, "--yes"), /--vmid, --all or --pool/);
    await refused(create(...SAT, ...PBS, "--vmid", "100", "--all", "--yes"), /only one way/i);
    await refused(create(...SAT, ...PBS, "--vmid", "100", "--exclude", "5", "--yes"), /--exclude only goes with --all/);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses a guest that does not exist or an id that is not a number", async () => {
    await refused(create(...SAT, ...PBS, "--vmid", "100,999", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(create(...SAT, ...PBS, "--vmid", "abc", "--yes"), /Invalid --vmid "abc"/);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses a storage that takes no backups, is missing or is not on the node", async () => {
    await refused(create(...SAT, "--storage", "ssd", "--vmid", "100", "--yes"), /"ssd" does not take backups/);
    await refused(create(...SAT, "--storage", "sumiu", "--vmid", "100", "--yes"), /No storage "sumiu"/, ExitCode.NOT_FOUND);
    await refused(create(...SAT, "--storage", "local", "--vmid", "101", "--node", "pve2", "--yes"), /No storage "local" on node pve2/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses an unknown mode, compression or node", async () => {
    await refused(create(...SAT, ...PBS, "--vmid", "100", "--mode", "x", "--yes"), /snapshot, suspend, stop/);
    await refused(create(...SAT, ...PBS, "--vmid", "100", "--compress", "x", "--yes"), /zstd, gzip, lzo, none/);
    await refused(create(...SAT, ...PBS, "--vmid", "100", "--node", "pve9", "--yes"), /node "pve9"/i, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-007
  test("AC-007 the schedule Proxmox refuses comes with its whole message", async () => {
    pve.refuse = "invalid calendar event 'todo dia'";
    const failed = await create("--schedule", "todo dia", ...PBS, "--vmid", "100", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain("invalid calendar event 'todo dia'");
  });

  // SPECSFY: AC-008
  test("AC-008 the rules go in order, and the plan warns that the rest is deleted", async () => {
    const done = await create("--schedule", "daily", ...PBS, "--all", "--keep-weekly", "4", "--keep-daily", "7", "--yes");
    expect(pve.body()["prune-backups"]).toBe("keep-daily=7,keep-weekly=4");
    expect(done.data.plan.warning).toMatch(/deleted.*each run.*protected/i);
  });

  // SPECSFY: AC-008
  test("AC-008 --keep-all keeps everything, without a warning", async () => {
    const done = await create("--schedule", "daily", ...PBS, "--all", "--keep-all", "--yes");
    expect(pve.body()["prune-backups"]).toBe("keep-all=1");
    expect(done.data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-008
  test("AC-008 all six rules, from last to yearly", async () => {
    await create("--schedule", "daily", ...PBS, "--all", "--keep-yearly", "6", "--keep-monthly", "5", "--keep-weekly", "4", "--keep-daily", "3", "--keep-hourly", "2", "--keep-last", "1", "--yes");
    expect(pve.body()["prune-backups"]).toBe("keep-last=1,keep-hourly=2,keep-daily=3,keep-weekly=4,keep-monthly=5,keep-yearly=6");
  });

  // SPECSFY: AC-008
  test("AC-008 refuses what is not a whole number from 0, and --keep-all with another rule", async () => {
    const daily = ["--schedule", "daily", ...PBS, "--all", "--yes"];
    await refused(create(...daily, "--keep-daily=-1"), /whole number, 0 or higher/);
    await refused(create(...daily, "--keep-daily", "sete"), /whole number, 0 or higher/);
    await refused(create(...daily, "--keep-all", "--keep-last", "3"), /--keep-all does not go with/);
  });
});

describe("proxmox backup job update", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan shows the present and the new value, and writes nothing", async () => {
    const plan = await update("--schedule", "daily", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "schedule", current: "mon..fri 02:00", next: "daily" }]);
    expect(plan.text).toContain("mon..fri 02:00 → daily");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 sends only what changed and returns the job", async () => {
    // The storage is the present one: it does not go.
    const done = await update("--schedule", "daily", "--storage", "local", "--yes");
    expect(pve.writes()).toEqual([`PUT /cluster/backup/${JOB}?schedule=daily`]);
    expect(done.data).toMatchObject({ changed: true, id: JOB, job: { schedule: "daily" } });
    expect(done.data).not.toHaveProperty("upid");
  });

  // SPECSFY: AC-009
  test("AC-009 another way of choosing the guests takes the old one out", async () => {
    await update("--all", "--exclude", "105", "--yes");
    expect(pve.body()).toEqual({ all: "1", exclude: "105", delete: "vmid" });
    pve.calls = [];
    await update("--pool", "producao", "--yes");
    expect(pve.body()).toEqual({ pool: "producao", delete: "all,exclude" });
  });

  // SPECSFY: AC-009
  test("AC-009 a job of all guests changes only the excluded ones", async () => {
    await job("update", OFF, "--exclude", "100", "--yes");
    expect(pve.body()).toEqual({ exclude: "100" });
    pve.calls = [];
    await job("update", OFF, "--all", "--yes");
    expect(pve.body()).toEqual({ delete: "exclude" });
  });

  // SPECSFY: AC-009
  test("AC-009 a lower retention warns, keeps the other rules, and a higher one does not warn", async () => {
    const lower = await update("--keep-daily", "3", "--dry-run");
    expect(lower.data.plan.params).toEqual({ "prune-backups": "keep-daily=3,keep-weekly=4" });
    expect(lower.data.plan.warning).toMatch(/deleted.*next run/i);
    expect((await update("--keep-daily", "9", "--dry-run")).data.plan.warning).toBeNull();
    expect((await update("--keep-all", "--dry-run")).data.plan).toMatchObject({ warning: null, params: { "prune-backups": "keep-all=1" } });
  });

  // SPECSFY: AC-010
  test("AC-010 --disable sends 0 and warns", async () => {
    const done = await update("--disable", "--yes");
    expect(pve.body()).toEqual({ enabled: "0" });
    expect(done.data.plan.warning).toMatch(/no automatic backup/i);
  });

  // SPECSFY: AC-010
  test("AC-010 --enable sends 1, without a warning", async () => {
    const done = await job("update", OFF, "--enable", "--yes");
    expect(pve.body()).toEqual({ enabled: "1" });
    expect(done.data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-010
  test("AC-010 in the state asked it writes nothing and says so, with or without --dry-run", async () => {
    for (const last of ["--yes", "--dry-run"]) {
      const same = await job("update", OFF, "--disable", last);
      expect(same.code).toBe(0);
      expect(same.text).toMatch(/already off/);
    }
    expect((await update("--enable", "--yes")).data).toMatchObject({ changed: false });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 --clear takes the options out, and says that the storage retention applies", async () => {
    const done = await update("--clear", "retention,comment", "--yes");
    expect(pve.body()).toEqual({ delete: "prune-backups,comment" });
    expect(done.data.plan.warning).toMatch(/retention of the storage/);
    expect(done.data.job).toMatchObject({ retention: null, comment: null });
  });

  // SPECSFY: AC-011
  test("AC-011 --clear takes the notes and the node out, and one that is empty changes nothing", async () => {
    pve.job().node = "pve1";
    await update("--clear", "notes-template,node", "--yes");
    expect(pve.body()).toEqual({ delete: "notes-template,node" });
    pve.calls = [];
    expect((await update("--clear", "node", "--yes")).data.changed).toBe(false);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a job that does not exist and an update without options", async () => {
    await refused(job("update", "backup-nao-existe", "--schedule", "daily", "--yes"), /no backup job/i, ExitCode.NOT_FOUND);
    await refused(update("--yes"), /nothing to change/i);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses options that contradict each other or do not exist", async () => {
    await refused(update("--enable", "--disable", "--yes"), /--enable or --disable, not both/);
    await refused(update("--clear", "horario", "--yes"), /retention, comment, notes-template, node/);
    await refused(update("--clear", "comment", "--comment", "x", "--yes"), /--clear comment.*--comment/);
    await refused(update("--exclude", "105", "--yes"), /--exclude only goes with --all/);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a storage without backups, an unknown node and a guest that does not exist", async () => {
    await refused(update("--storage", "ssd", "--yes"), /"ssd" does not take backups/);
    await refused(update("--node", "pve9", "--yes"), /node "pve9"/i, ExitCode.NOT_FOUND);
    await refused(update("--node", "pve2", "--yes"), /No storage "local" on node pve2/, ExitCode.NOT_FOUND);
    await refused(update("--vmid", "999", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(update("--schedule", "", "--yes"), /--schedule/);
  });
});

describe("proxmox backup job remove", () => {
  // SPECSFY: AC-012
  test("AC-012 the plan shows the schedule, the guests and that the backups are kept", async () => {
    const plan = await job("remove", JOB, "--dry-run");
    expect(plan.code).toBe(0);
    for (const part of ["mon..fri 02:00", "100 (web)", "101 (banco)", "already made are kept"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 without the id typed it refuses, whatever --yes and --json say", async () => {
    await refused(job("remove", JOB, "--yes"), new RegExp(`--confirm ${JOB}`));
    await refused(job("remove", JOB, "--yes", "--json"), new RegExp(`--confirm ${JOB}`));
    await refused(job("remove", JOB, "--confirm", OFF), new RegExp(`--confirm ${JOB}`));
  });

  // SPECSFY: AC-012
  test("AC-012 with the id typed it deletes and confirms that the job left the list", async () => {
    const done = await job("remove", JOB, "--confirm", JOB);
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual([`DELETE /cluster/backup/${JOB}`]);
    expect(pve.calls.at(-1)).toBe("GET /cluster/backup");
    expect(done.data).toMatchObject({ removed: true, confirmed: true, id: JOB });
    expect(done.data).not.toHaveProperty("upid");
  });

  // SPECSFY: AC-012
  test("AC-012 a job that stays in the list or does not exist is a failure", async () => {
    await refused(job("remove", "nao-existe", "--confirm", "nao-existe"), /no backup job/i, ExitCode.NOT_FOUND);
    pve.keepRemoved = true;
    const stayed = await job("remove", JOB, "--confirm", JOB);
    expect(stayed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(stayed.text).toMatch(/still in the list/);
  });
});
