/**
 * Running a Proxmox backup job now, through the command and the real parser,
 * over a fake API (spec 0096, AC-010 to AC-012).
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
import { runJobRun } from "../proxmox/backup-jobs";
import { addConnection } from "../proxmox/connections";
import { localTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const JOB = "backup-a1b2";
const ALL = "backup-c3d4";
const PVE1 = "POST /nodes/pve1/vzdump";
const PVE2 = "POST /nodes/pve2/vzdump";
const OPTIONS = { storage: "backups", mode: "snapshot", compress: "zstd" };

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster of three nodes. `tasks` is the end of the backup of each node; `hangs` are the nodes whose task never ends. */
function cluster(tasks: Record<string, string> = {}, hangs: string[] = []) {
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "online" }] as Array<Record<string, any>>,
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 110, type: "qemu", name: "test", status: "stopped", node: "pve1" },
      { vmid: 120, type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
      { vmid: 200, type: "lxc", name: "app01", status: "running", node: "pve1" },
      { vmid: 300, type: "lxc", name: "db", status: "running", node: "pve2" },
    ] as Array<Record<string, any>>,
    storages: ["pve1", "pve2", "pve3"].map((node) => ({ node, storage: "backups", content: "backup", plugintype: "nfs", shared: 1, status: "available" })) as Array<Record<string, any>>,
    jobs: [
      { id: JOB, type: "vzdump", schedule: "sat 03:00", enabled: 1, vmid: "100,200,300", ...OPTIONS },
      { id: ALL, type: "vzdump", schedule: "daily", enabled: 1, all: 1, exclude: "110", storage: "backups", mode: "stop", compress: "0" },
    ] as Array<Record<string, any>>,
    forms: [] as string[], calls: [] as string[], clock: 0, refuse: undefined as string | undefined,
    job: (id = JOB) => self.jobs.find((j) => j.id === id)!,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Writes as path and form. */
    sent: () => self.writes().map((c) => {
      const [path, query] = c.split("?");
      return [path!, Object.fromEntries(new URLSearchParams(query))];
    }),
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/resources") return ok(params.type === "storage" ? self.storages : self.guests);
      if (path === "/cluster/backup") return ok(self.jobs);
      if (path === "/pools/prod") return ok({ members: [{ vmid: 200 }, { vmid: 300 }] });
      const id = path.match(/^\/cluster\/backup\/([^/]+)$/)?.[1];
      if (id) return self.job(id) ? ok(self.job(id)) : Response.json({ data: null, message: "Parameter verification failed.", errors: { id: `No such job '${id}'` } }, { status: 400 });
      const [, node, rest] = path.match(/^\/nodes\/(pve\d)\/(vzdump|tasks\/)/) ?? [];
      if (rest === "vzdump") {
        if (self.refuse === node) return Response.json({ data: null, message: "Permission check failed" }, { status: 403 });
        return ok(`UPID:${node}:0001:0002:0003:vzdump::root@pam:`);
      }
      if (rest) return ok(hangs.includes(node!) ? { status: "running" } : { status: "stopped", exitstatus: tasks[node!] ?? "OK" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-job-run-"));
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

/** `setupvibe proxmox backup job run <argv>`, from the parser to the result. */
async function runJob(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      if (init.method === "POST") server.forms.push(String(init.body));
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
  });
  try {
    const { command, args, options, path } = parse(root, ["backup", "job", "run", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}
const vmidsByNode = (plan: any) => Object.fromEntries(plan.runs.map((r: any) => [r.node, r.vmids]));

describe("proxmox backup job run", () => {
  // SPECSFY: AC-010
  test("AC-010 the plan shows the guests of each node and the options of the job, and writes nothing", async () => {
    const plan = await runJob(JOB, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { id: JOB, storage: "backups", mode: "snapshot", compress: "zstd", warning: null } });
    expect(vmidsByNode(plan.data.plan)).toEqual({ pve1: [100, 200], pve2: [300] });
    for (const part of [JOB, "pve1", "100 (web), 200 (app01)", "pve2", "300 (db)", "backups", "snapshot", "zstd", PVE1, PVE2]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 a job of all the guests leaves out the exceptions and copies the templates, as on its schedule", async () => {
    const plan = await runJob(ALL, "--dry-run");
    expect(vmidsByNode(plan.data.plan)).toEqual({ pve1: [100, 120, 200], pve2: [300] });
    expect(plan.text).toContain("120 (base)");
    expect(plan.text).not.toMatch(/template|110/i);
  });

  // SPECSFY: AC-010
  test("AC-010 a pool brings its guests, and the node of the job restricts them", async () => {
    Object.assign(pve.job(), { vmid: undefined, pool: "prod" });
    expect(vmidsByNode((await runJob(JOB, "--dry-run")).data.plan)).toEqual({ pve1: [200], pve2: [300] });
    pve.job().node = "pve2";
    expect(vmidsByNode((await runJob(JOB, "--dry-run")).data.plan)).toEqual({ pve2: [300] });
  });

  // SPECSFY: AC-010
  test("AC-010 a job that is off warns that this does not turn it on", async () => {
    pve.job().enabled = 0;
    expect((await runJob(JOB, "--dry-run")).text).toMatch(/! .*is off.*does not turn it on/);
  });

  // SPECSFY: AC-010
  test("AC-010 warns about the retention and a guest that is gone, and shows the other options of the job", async () => {
    Object.assign(pve.job(), { vmid: "100,999", "prune-backups": "keep-last=3", protected: 1, "exclude-path": ["/tmp/?*", "/var/cache"] });
    const { data, text } = await runJob(JOB, "--dry-run");
    const { warning, options } = data.plan;
    expect(warning).toMatch(/retention are deleted/);
    expect(warning).toMatch(/999/);
    expect(warning).not.toMatch(/not sent/);
    expect(options).toEqual({ protected: 1, "exclude-path": ["/tmp/?*", "/var/cache"] });
    expect(text).toContain("protected=1, exclude-path=/tmp/?* /var/cache");
  });

  // SPECSFY: AC-010
  test("AC-010 the plan says in fields of its own what the warning says: job off, nodes left out and retention", async () => {
    expect((await runJob(JOB, "--dry-run")).data.plan).toMatchObject({ disabled: false, offlineNodes: [], prunes: false });
    Object.assign(pve.job(), { enabled: 0, "prune-backups": "keep-last=3" });
    pve.nodes[1]!.status = "offline";
    const { plan } = (await runJob(JOB, "--dry-run")).data;
    expect(plan).toMatchObject({ disabled: true, offlineNodes: ["pve2"], prunes: true });
    expect(plan.warning).toMatch(/is off.*pve2 is offline.*retention are deleted/);
  });

  // SPECSFY: AC-010
  test("AC-010 a job that keeps every backup, or leaves it to the storage, prunes nothing", async () => {
    pve.job()["prune-backups"] = "keep-all=1";
    expect((await runJob(JOB, "--dry-run")).data.plan.prunes).toBe(false);
    pve.job()["prune-backups"] = "keep-last=0";
    expect((await runJob(JOB, "--dry-run")).data.plan.prunes).toBe(false);
  });

  // SPECSFY: AC-010
  test("AC-010 an offline node that was not asked for is not in the plan", async () => {
    pve.nodes[1]!.status = "offline";
    expect((await runJob(JOB, "--node", "pve1", "--dry-run")).data.plan.offlineNodes).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 sends one backup per node with the options of the job and waits for each one", async () => {
    const done = await runJob(JOB, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[PVE1, { vmid: "100,200", ...OPTIONS }], [PVE2, { vmid: "300", ...OPTIONS }]]);
    expect(done.data).toMatchObject({ changed: true, failed: false, runs: [{ node: "pve1", vmids: [100, 200], ok: true, message: "OK" }, { node: "pve2", vmids: [300], ok: true }] });
    for (const run of done.data.runs) expect(run.upid).toStartWith(`UPID:${run.node}:`);
    // In sequence: the second one only goes after the first task ends.
    const order = pve.calls.filter((c) => /vzdump\?|\/tasks\//.test(c)).map((c) => c.match(/pve\d/)![0]);
    expect(order).toEqual(["pve1", "pve1", "pve2", "pve2"]);
    expect(done.text).toMatch(/pve1[\s\S]*pve2/);
  });

  // SPECSFY: AC-011
  test("AC-011 the notes, escaped, the retention and no compression go as the job has them", async () => {
    Object.assign(pve.job(), { "notes-template": "{{guestname}}\\nweekly", "prune-backups": "keep-daily=7,keep-weekly=4", compress: "0" });
    await runJob(JOB, "--node", "pve2", "--yes");
    expect(pve.sent()).toEqual([[PVE2, { vmid: "300", storage: "backups", mode: "snapshot", compress: "0", "notes-template": "{{guestname}}\\nweekly", "prune-backups": "keep-daily=7,keep-weekly=4" }]]);
  });

  // SPECSFY: AC-011
  test("AC-011 every option of the job that vzdump takes goes with the backup, and the ones of the schedule do not", async () => {
    const extra = {
      protected: 1, bwlimit: 10240, mailto: "ops@example.org", mailnotification: "failure", "notification-mode": "auto", zstd: 4, pigz: 0, ionice: 7,
      lockwait: 60, stopwait: 5, tmpdir: "/var/tmp", stdexcludes: 0, "pbs-change-detection-mode": "metadata", script: "/usr/local/bin/hook", remove: 1,
    };
    Object.assign(pve.job(), { ...extra, node: "pve2", comment: "weekly", "next-run": 1800000000, "repeat-missed": 1 });
    await runJob(JOB, "--yes");
    expect(pve.sent()).toEqual([[PVE2, { vmid: "300", ...OPTIONS, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) }]]);
    pve = cluster();
    await runJob(ALL, "--node", "pve1", "--yes");
    expect(pve.sent()).toEqual([[PVE1, { vmid: "100,120,200", storage: "backups", mode: "stop", compress: "0" }]]);
  });

  // SPECSFY: AC-011
  test("AC-011 the options that Proxmox answers as an object or a list go in the format that vzdump reads", async () => {
    Object.assign(pve.job(), { fleecing: { enabled: true, storage: "ssd" }, performance: { "max-workers": 8 }, "prune-backups": { "keep-last": "3" }, "exclude-path": ["/tmp/?*", "/var/cache"], tmpdir: null, script: "" });
    await runJob(JOB, "--node", "pve2", "--yes");
    const form = new URLSearchParams(pve.forms[0]);
    expect(form.get("fleecing")).toBe("enabled=1,storage=ssd");
    expect(form.get("performance")).toBe("max-workers=8");
    expect(form.get("prune-backups")).toBe("keep-last=3");
    expect(form.getAll("exclude-path")).toEqual(["/tmp/?*", "/var/cache"]);
    expect([form.has("tmpdir"), form.has("script")]).toEqual([false, false]);
  });

  // SPECSFY: AC-011
  test("AC-011 through pvesh, a list of paths repeats its option", async () => {
    pve.job()["exclude-path"] = ["/tmp/?*", "/var/cache"];
    const sent: string[][] = [];
    const local = localTransport({
      isRoot: () => true,
      run: async (argv) => {
        const words = argv.slice(3, argv.indexOf("--output-format"));
        if (argv[1] === "create") sent.push(words);
        const params = Object.fromEntries(Array.from({ length: words.length / 2 }, (_, i) => [words[i * 2]!.slice(2), words[i * 2 + 1]!]));
        const { data } = (await pve.handle(argv[1] === "create" ? "POST" : "GET", argv[2]!, params).json()) as { data: unknown };
        return { code: 0, stdout: JSON.stringify(data), stderr: "" };
      },
    });
    await runJobRun(local, { connection: "casa", id: JOB, node: "pve2" }, { sleep: async () => {} });
    expect(sent[0]!.join(" ")).toEndWith("--exclude-path /tmp/?* --exclude-path /var/cache");
  });

  // SPECSFY: AC-011
  test("AC-011 --node sends only to that node", async () => {
    const done = await runJob(JOB, "--node", "pve2", "--yes");
    expect(pve.sent().map(([path]) => path)).toEqual([PVE2]);
    expect(done.data.runs).toHaveLength(1);
  });

  // SPECSFY: AC-011
  test("AC-011 a node that fails does not stop the next one, and the command ends with a failure that shows both", async () => {
    pve = cluster({ pve1: "job errors" });
    const mixed = await runJob(JOB, "--yes");
    expect(mixed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(pve.sent().map(([path]) => path)).toEqual([PVE1, PVE2]);
    expect(mixed.data).toMatchObject({ failed: true, runs: [{ node: "pve1", ok: false }, { node: "pve2", ok: true }] });
    expect(mixed.data.runs[0].upid).toStartWith("UPID:pve1:");
    expect(mixed.text).toMatch(/pve1.*job errors.*UPID:pve1/);
    expect(mixed.text).toMatch(/pve2.*300/);
  });

  // SPECSFY: AC-011
  test("AC-011 a node that refuses the request has no task, and the code is the one of the refusal", async () => {
    pve.refuse = "pve1";
    const mixed = await runJob(JOB, "--yes");
    expect(mixed.code).toBe(ExitCode.PERMISSION);
    expect(mixed.data.runs[0]).toMatchObject({ node: "pve1", ok: false, upid: null });
    expect(mixed.data.runs[0].message).toContain("Permission check failed");
    expect(mixed.data.runs[1].ok).toBe(true);
  });

  // SPECSFY: AC-011
  test("AC-011 at the time limit it says that the backup continues in Proxmox, with the UPID", async () => {
    pve = cluster({}, ["pve1"]);
    const late = await runJob(JOB, "--timeout", "5", "--yes");
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/ 5 s.*continues in Proxmox.*UPID:pve1/);
    pve = cluster({}, ["pve1"]);
    expect((await runJob(JOB, "--node", "pve1", "--yes")).text).toMatch(/ 14400 s/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a job that does not exist, with the ones that do", async () => {
    await refused(runJob("nao-existe", "--yes"), /no backup job "nao-existe".*backup-a1b2, backup-c3d4/i, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a node that does not exist and one without a guest of the job", async () => {
    await refused(runJob(JOB, "--node", "pve9", "--yes"), /No node "pve9".*pve1, pve2, pve3/, ExitCode.NOT_FOUND);
    await refused(runJob(JOB, "--node", "pve3", "--yes"), /pve3.*pve1, pve2/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a job without a guest left", async () => {
    pve.job().vmid = "998,999";
    await refused(runJob(JOB, "--yes"), /nothing to back up/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-012
  test("AC-012 the guests of an offline node stay out, with a warning", async () => {
    pve.nodes[1]!.status = "offline";
    expect((await runJob(JOB, "--dry-run")).text).toMatch(/! .*pve2 is offline.*300/);
    await runJob(JOB, "--yes");
    expect(pve.sent().map(([path]) => path)).toEqual([PVE1]);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses when every node of the job is offline, or the one asked is", async () => {
    pve.nodes[0]!.status = "offline";
    pve.nodes[1]!.status = "offline";
    await refused(runJob(JOB, "--yes"), /offline/, ExitCode.NETWORK_OR_API);
    await refused(runJob(JOB, "--node", "pve2", "--yes"), /pve2 is offline/, ExitCode.NETWORK_OR_API);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a storage that a node does not have or that is not active there", async () => {
    pve.storages[1]!.status = "unknown";
    await refused(runJob(JOB, "--yes"), /"backups" is not active on node pve2/, ExitCode.NETWORK_OR_API);
    pve.storages.splice(1, 1);
    await refused(runJob(JOB, "--yes"), /No storage "backups" on node pve2/, ExitCode.NOT_FOUND);
    expect((await runJob(JOB, "--node", "pve1", "--dry-run")).code).toBe(0);
  });
});
