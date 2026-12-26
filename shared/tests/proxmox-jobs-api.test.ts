/**
 * HTTP API of the Proxmox backup jobs: the list, the detail, the guests
 * outside every job, their errors, the four operations and the OpenAPI
 * document (spec 0093, AC-017 to AC-019).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { withEdition, type EditionId } from "../core/app/edition";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { API_KEY, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["backup job create", "backup job remove", "backup job update", "backup update"];
const JOB = "backup-1a2b3c4d-5e6f";
const OFF = "backup-9f8e7d6c-5b4a";
const VM = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const NEXT = Date.parse("2026-12-28T02:00:00Z") / 1000;
const OPENAPI = "/api/v1/proxmox/{connection}/backup-jobs";
const jobsUrl = (connection: string, rest = "") => `/api/v1/proxmox/${connection}/backup-jobs${rest}`;

const JOBS = [
  { id: OFF, schedule: "sat 03:00", enabled: 0, storage: "local", all: 1, exclude: "105", mode: "stop", compress: "0" },
  { id: JOB, schedule: "mon..fri 02:00", enabled: "1", storage: "local", vmid: "100,101", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7", comment: "noturno", "next-run": NEXT },
];
const GUESTS = [
  { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
  { vmid: 101, type: "lxc", name: "banco", status: "running", node: "pve1" },
  { vmid: 105, type: "qemu", name: "teste", status: "stopped", node: "pve1" },
];

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];

/** Simulated servers: `down-*` does not answer and `denied-*` refuses the token permission. */
const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = url.pathname.replace("/api2/json", "");
  requests.push(`${init.method} ${path}`);
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  if (url.hostname.startsWith("denied")) return Response.json({ message: "Permission check failed" }, { status: 403 });
  if (path === "/nodes") return Response.json({ data: [{ node: "pve1", status: "online" }] });
  if (path === "/cluster/resources") return Response.json({ data: GUESTS });
  if (path === "/cluster/backup") return Response.json({ data: JOBS });
  if (path === "/cluster/backup-info/not-backed-up") return Response.json({ data: [{ vmid: 200, type: "lxc", name: "fila" }, { vmid: "105", type: "qemu", name: "teste" }] });
  const id = path.match(/^\/cluster\/backup\/([^/]+)$/)?.[1];
  if (!id) return Response.json({ message: `no route ${path}` }, { status: 500 });
  const job = JOBS.find((j) => j.id === id);
  return job ? Response.json({ data: job }) : Response.json({ data: null, message: "Parameter verification failed.", errors: { id: `No such job '${id}'` } }, { status: 400 });
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
}
const add = (name: string, host = name) => addConnection({ name, url: `https://${host}.example.com`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });

/** The root the binary parses, with the fake server. */
const cliRoot = () => ({ name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve })] }) as Command;

/** Data of `proxmox backup <argv> --json` over the same database and server. */
async function cliData(...argv: string[]): Promise<unknown> {
  const { command, args, options, path } = parse(cliRoot(), ["proxmox", "backup", ...argv, "--connection", "casa"]);
  const r = (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
  return JSON.parse(JSON.stringify(r.data));
}

const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra } });
const succeeded = (id: string) => until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status === "succeeded");

/** Plans and runs an operation, and returns the argv of the real run; the real parser must take it. */
async function planAndRun(command: string, args: string[], options: Record<string, unknown>): Promise<string[]> {
  const planned = await operate(command, args, options);
  expect(planned.status, planned.text).toBe(201);
  const run = await operate(command, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  await succeeded(run.json.data.id);
  const argv = fx.exec.realRuns().at(-1)!.argv;
  expect(() => parse(cliRoot(), argv.slice(1))).not.toThrow();
  return argv;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("reads of the backup jobs", () => {
  // SPECSFY: AC-017
  test("AC-017 the list answers the data of proxmox backup job list --json, also with the API key", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", jobsUrl("casa"));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliData("job", "list"));
    expect(reply.json.data.jobs.map((j: { id: string }) => j.id)).toEqual([JOB, OFF]);
    expect(reply.json.data.jobs[0]).toMatchObject({ schedule: "mon..fri 02:00", selection: { kind: "vmid", vmids: [100, 101] }, retention: { keepDaily: 7 }, nextRun: "2026-12-28T02:00:00.000Z" });
    const keyed = await fx.call("GET", jobsUrl("casa"), { auth: "key" });
    expect(keyed.json.data).toEqual(reply.json.data);
    expect(keyed.text).not.toContain(API_KEY);
  });

  // SPECSFY: AC-017
  test("AC-017 the detail answers the data of proxmox backup job show --json, with the guests it covers", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", jobsUrl("casa", `/${JOB}`));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliData("job", "show", JOB));
    expect(reply.json.data.job.guests).toEqual([{ vmid: 100, name: "web", type: "vm", node: "pve1" }, { vmid: 101, name: "banco", type: "lxc", node: "pve1" }]);
  });

  // SPECSFY: AC-017
  test("AC-017 uncovered is the guests outside every job, never the id of a job", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", jobsUrl("casa", "/uncovered"));
    expect(reply.status, reply.text).toBe(200);
    expect(requests).toEqual(["GET /cluster/backup-info/not-backed-up"]);
    expect(reply.json.data).toEqual(await cliData("uncovered"));
    expect(reply.json.data).toEqual({ connection: "casa", guests: [{ vmid: 105, name: "teste", type: "vm" }, { vmid: 200, name: "fila", type: "lxc" }] });
  });

  // SPECSFY: AC-017
  test("AC-017 the document describes the three routes in the four editions, and only there", () => {
    const paths = [OPENAPI, `${OPENAPI}/uncovered`, `${OPENAPI}/{id}`];
    const jobKeys = ["comment", "compress", "enabled", "id", "mode", "nextRun", "node", "notesTemplate", "retention", "schedule", "selection", "storage"];
    for (const edition of WITH) {
      const document = openApiDocument(edition).paths as Record<string, any>;
      const routes = paths.map((path) => document[path]?.get);
      for (const [i, route] of routes.entries()) {
        expect(route, `${edition} ${paths[i]}`).toBeDefined();
        expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
      }
      const [list, uncovered, detail] = routes.map((route) => route.responses["200"].content["application/json"].schema.properties.data.properties);
      expect(Object.keys(list.jobs.items.properties).sort()).toEqual(jobKeys);
      expect(Object.keys(uncovered.guests.items.properties).sort()).toEqual(["name", "type", "vmid"]);
      expect(Object.keys(detail.job.properties).sort()).toEqual([...jobKeys, "guests"].sort());
      expect(routes[2].parameters.map((p: { name: string; in: string }) => [p.name, p.in])).toEqual([["connection", "path"], ["id", "path"]]);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths).filter((p) => p.startsWith(OPENAPI))).toEqual([]);
  });
});

describe("operations of the backup jobs", () => {
  // SPECSFY: AC-018
  test("AC-018 the catalog takes the four commands, each one with a real plan", () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && OPERATIONS.includes(e.path.slice(1).join(" ")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 creating and changing a job run the registered command, without a typed text", async () => {
    await start();
    expect(await planAndRun("backup job create", [], { connection: "casa", schedule: "mon..fri 02:00", storage: "local", vmid: "100,101", "keep-daily": 7, "notes-template": "- {{guestname}}", disabled: true }))
      .toEqual(["server", "proxmox", "backup", "job", "create", "--connection", "casa", "--disabled", "--keep-daily", "7", "--notes-template=- {{guestname}}", "--schedule", "mon..fri 02:00", "--storage", "local", "--vmid", "100,101", "--yes", "--json"]);
    expect(await planAndRun("backup job update", [JOB], { all: true, exclude: "105", disable: true, clear: "retention,comment" }))
      .toEqual(["server", "proxmox", "backup", "job", "update", JOB, "--all", "--clear", "retention,comment", "--disable", "--exclude", "105", "--yes", "--json"]);
  });

  // SPECSFY: AC-018
  test("AC-018 removing a job runs only with its id typed, and a refusal keeps the plan", async () => {
    await start();
    expect((await operate("backup job remove", [JOB])).status).toBe(201);
    const planned = await operate("backup job remove", [JOB], { confirm: JOB });
    for (const wrong of [{}, { confirm: OFF }, { confirm: true }, { yes: true }]) {
      const refused = await operate("backup job remove", [JOB], wrong, { confirm: true, plan_id: planned.json.data.id });
      expect([refused.status, refused.json.error.code, refused.json.error.details.option], JSON.stringify(wrong)).toEqual([400, "invalid_argument", "--confirm"]);
      expect(refused.json.error.message).toContain("id");
    }
    expect(fx.exec.realRuns()).toEqual([]);
    const run = await operate("backup job remove", [JOB], { confirm: JOB }, { confirm: true, plan_id: planned.json.data.id });
    expect(run.status, run.text).toBe(202);
    await succeeded(run.json.data.id);
    expect(fx.exec.realRuns().map((r) => r.argv)).toEqual([["server", "proxmox", "backup", "job", "remove", JOB, "--confirm", JOB, "--json"]]);
  });

  // SPECSFY: AC-018
  test("AC-018 taking the protection off needs the volume typed, sent as false or as text, and a refusal keeps the plan", async () => {
    await start();
    for (const off of [false, "false"]) {
      // The plan needs no typed text, and it keeps the option: a dropped false would change nothing.
      const shown = await operate("backup update", [VM], { protected: off });
      expect(shown.status, shown.text).toBe(201);
      expect(fx.exec.runs.at(-1)!.argv).toEqual(["server", "proxmox", "backup", "update", VM, "--protected", "false", "--yes", "--dry-run", "--json"]);
      const planned = await operate("backup update", [VM], { protected: off, notes: "velho", confirm: VM });
      for (const wrong of [{}, { confirm: "outro" }, { confirm: true }]) {
        const refused = await operate("backup update", [VM], { protected: off, notes: "velho", ...wrong }, { confirm: true, plan_id: planned.json.data.id });
        expect([refused.status, refused.json.error.code, refused.json.error.details.option], `${off} ${JSON.stringify(wrong)}`).toEqual([400, "invalid_argument", "--confirm"]);
      }
      expect(fx.exec.realRuns()).toEqual([]);
      const run = await operate("backup update", [VM], { protected: off, notes: "velho", confirm: VM }, { confirm: true, plan_id: planned.json.data.id });
      expect(run.status, run.text).toBe(202);
      await succeeded(run.json.data.id);
      const { argv } = fx.exec.realRuns().at(-1)!;
      expect(argv).toEqual(["server", "proxmox", "backup", "update", VM, "--confirm", VM, "--notes", "velho", "--protected", "false", "--yes", "--json"]);
      expect(parse(cliRoot(), argv.slice(1)).options).toMatchObject({ protected: "false", confirm: VM });
      fx.exec.runs.length = 0;
    }
  });

  // SPECSFY: AC-018
  test("AC-018 protecting and changing or erasing the notes ask for no typed text", async () => {
    await start();
    const head = ["server", "proxmox", "backup", "update", VM];
    for (const on of [true, "true"]) expect(await planAndRun("backup update", [VM], { protected: on })).toEqual([...head, "--protected", "true", "--yes", "--json"]);
    expect(await planAndRun("backup update", [VM], { notes: "antes da troca" })).toEqual([...head, "--notes", "antes da troca", "--yes", "--json"]);
    expect(await planAndRun("backup update", [VM], { notes: "" })).toEqual([...head, "--notes=", "--yes", "--json"]);
    // An empty value stays refused everywhere else.
    const empty = await operate("backup job update", [JOB], { schedule: "" });
    expect([empty.status, empty.json.error.code]).toEqual([400, "invalid_argument"]);
  });
});

describe("errors of the backup job routes", () => {
  const routes = ["", "/uncovered", `/${JOB}`];

  // SPECSFY: AC-019
  test("AC-019 without a session or a key it is 401 and nothing reaches the server", async () => {
    await start();
    add("casa");
    for (const route of routes) {
      const reply = await fx.call("GET", jobsUrl("casa", route), { auth: "none" });
      expect([reply.status, reply.json.error.code], route).toEqual([401, "session_required"]);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 an unknown connection is 404 connection_not_found, before any request", async () => {
    await start();
    add("casa");
    for (const route of routes) {
      const reply = await fx.call("GET", jobsUrl("sumiu", route));
      expect([reply.status, reply.json.error.code], route).toEqual([404, "connection_not_found"]);
      expect(reply.json.error.message).toContain("sumiu");
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 an unknown job is 404 not_found with its id, and an impossible id is 400 without a request", async () => {
    await start();
    add("casa");
    const missing = await fx.call("GET", jobsUrl("casa", "/nao-existe"));
    expect([missing.status, missing.json.error.code]).toEqual([404, "not_found"]);
    expect(missing.json.error.message).toContain('no backup job "nao-existe"');
    requests = [];
    const wrong = await fx.call("GET", jobsUrl("casa", "/a%2Fb"));
    expect([wrong.status, wrong.json.error.code]).toEqual([400, "usage"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 a server that does not answer is 502 with the kind, and a token without permission 403", async () => {
    await start();
    add("escritorio", "down-office");
    add("negada", "denied-home");
    for (const route of routes) {
      const down = await fx.call("GET", jobsUrl("escritorio", route));
      expect([down.status, down.json.error.code, down.json.error.details.kind], route).toEqual([502, "unreachable", "unreachable"]);
      expect(down.text).not.toContain("test-secret-0000");
      const denied = await fx.call("GET", jobsUrl("negada", route));
      expect([denied.status, denied.json.error.code], route).toEqual([403, "permission"]);
    }
  });
});
