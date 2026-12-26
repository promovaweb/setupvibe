/**
 * HTTP API of the Proxmox snapshots, clone and removal: the snapshot list and
 * its errors, the five operations and the OpenAPI document (spec 0091, AC-015
 * to AC-017).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { withEdition, type EditionId } from "../core/app/edition";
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
const OPENAPI_PATH = "/api/v1/proxmox/{connection}/guests/{vmid}/snapshots";
const OPERATIONS = ["snapshot create", "snapshot rollback", "snapshot remove", "guest clone", "guest remove"];
const snapshotsUrl = (connection: string, vmid: number | string) => `/api/v1/proxmox/${connection}/guests/${vmid}/snapshots`;

const ROUTES: Record<string, unknown> = {
  "/cluster/resources": [
    { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
    { vmid: 101, type: "lxc", node: "pve1", name: "db", status: "stopped" },
    { vmid: 300, type: "qemu", node: "pve2", name: "far", status: "unknown" },
  ],
  "/nodes": [{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }],
  "/nodes/pve1/qemu/100/snapshot": [
    { name: "limpo", description: "", snaptime: 1766577600, vmstate: 0 },
    { name: "current", description: "You are here!", parent: "antes-upgrade", running: 1 },
    { name: "antes-upgrade", description: "antes do upgrade\n", snaptime: "1766664000", parent: "limpo", vmstate: "1" },
  ],
  "/nodes/pve1/lxc/101/snapshot": [{ name: "current", description: "You are here!" }],
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];

/** Simulated servers: `down-*` does not answer and `denied-*` refuses the token permission. */
const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  requests.push(`${init.method} ${url.pathname}`);
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  if (url.hostname.startsWith("denied")) return Response.json({ message: "Permission check failed" }, { status: 403 });
  const path = url.pathname.replace("/api2/json", "");
  return path in ROUTES ? Response.json({ data: ROUTES[path] }) : Response.json({ message: `no route ${path}` }, { status: 500 });
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
}
const add = (name: string, host = name) => addConnection({ name, url: `https://${host}.example.com`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });

/** Data of `proxmox snapshot list <vmid> --json` over the same database and server. */
async function cliList(vmid: string): Promise<unknown> {
  let command: Command = createProxmoxCommand({ db: fx.db, fetch: pve });
  for (const name of ["snapshot", "list"]) command = command.subcommands!.find((c) => c.name === name)!;
  const r = (await withEdition("server", () => command.run!({ args: [vmid], options: { connection: "casa" }, json: true, path: ["proxmox", "snapshot", "list"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
  return JSON.parse(JSON.stringify(r.data));
}

const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra } });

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

describe("GET /api/v1/proxmox/:connection/guests/:vmid/snapshots", () => {
  // SPECSFY: AC-015
  test("AC-015 answers the data of proxmox snapshot list --json, without the current entry", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", snapshotsUrl("casa", 100));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliList("100"));
    expect(reply.json.data).toMatchObject({ connection: "casa", vmid: 100 });
    expect(reply.json.data.snapshots.map((s: { name: string }) => s.name)).toEqual(["antes-upgrade", "limpo"]);
    expect(reply.json.data.snapshots[0]).toEqual({ name: "antes-upgrade", description: "antes do upgrade", createdAt: "2025-12-25T12:00:00.000Z", parent: "limpo", vmstate: true });
  });

  // SPECSFY: AC-015
  test("AC-015 a guest without snapshots answers an empty list, also with the API key", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", snapshotsUrl("casa", 101), { auth: "key" });
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual({ connection: "casa", vmid: 101, snapshots: [] });
    expect(reply.text).not.toContain(API_KEY);
  });

  // SPECSFY: AC-015
  test("AC-015 creating a snapshot goes through the operations, with the plan and the events", async () => {
    await start();
    const options = { connection: "casa", description: "- antes do upgrade", vmstate: true };
    const planned = await operate("snapshot create", ["100", "novo"], options);
    expect(planned.status, planned.text).toBe(201);
    expect(fx.exec.runs[0]!.argv).toEqual(["server", "proxmox", "snapshot", "create", "100", "novo", "--connection", "casa", "--description=- antes do upgrade", "--vmstate", "--yes", "--dry-run", "--json"]);
    const run = await operate("snapshot create", ["100", "novo"], options, { confirm: true, plan_id: planned.json.data.id });
    expect(run.status, run.text).toBe(202);
    const read = () => fx.call("GET", `/api/v1/operations/${run.json.data.id}`);
    await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(run.json.data.id) as { status: string }).status === "succeeded");
    expect(fx.exec.realRuns()).toHaveLength(1);
    expect((await read()).json.data.events.length).toBeGreaterThan(0);
  });
});

describe("errors of the snapshot route", () => {
  // SPECSFY: AC-016
  test("AC-016 without a session or a key it is 401 and nothing reaches the server", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", snapshotsUrl("casa", 100), { auth: "none" });
    // The guard of the service answers before the route, with the code every route shares.
    expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 an unknown connection and an unknown vmid are 404, each with its code", async () => {
    await start();
    add("casa");
    const connection = await fx.call("GET", snapshotsUrl("outra", 100));
    expect([connection.status, connection.json.error.code]).toEqual([404, "connection_not_found"]);
    expect(connection.json.error.message).toContain("outra");
    expect(requests).toEqual([]);
    const guest = await fx.call("GET", snapshotsUrl("casa", 999));
    expect([guest.status, guest.json.error.code]).toEqual([404, "guest_not_found"]);
    expect(guest.json.error.message).toContain("999");
  });

  // SPECSFY: AC-016
  test("AC-016 a server or a node that does not answer is 502 with the kind of the failure", async () => {
    await start();
    add("casa");
    add("escritorio", "down-office");
    for (const url of [snapshotsUrl("escritorio", 100), snapshotsUrl("casa", 300)]) {
      const reply = await fx.call("GET", url);
      expect([reply.status, reply.json.error.code, reply.json.error.details.kind], url).toEqual([502, "unreachable", "unreachable"]);
      expect(reply.text).not.toContain("test-secret-0000");
    }
  });

  // SPECSFY: AC-016
  test("AC-016 a bad vmid is 400 and a token without permission is 403", async () => {
    await start();
    add("casa");
    add("negada", "denied-home");
    const bad = await fx.call("GET", snapshotsUrl("casa", "abc"));
    expect([bad.status, bad.json.error.code]).toEqual([400, "usage"]);
    expect(requests).toEqual([]);
    const denied = await fx.call("GET", snapshotsUrl("negada", 100));
    expect([denied.status, denied.json.error.code]).toEqual([403, "permission"]);
  });
});

describe("OpenAPI and operations catalog", () => {
  // SPECSFY: AC-017
  test("AC-017 the document describes the route and the snapshot in the four editions, and only there", () => {
    for (const edition of WITH) {
      const route = (openApiDocument(edition).paths as Record<string, any>)[OPENAPI_PATH]?.get;
      expect(route, edition).toBeDefined();
      expect(route.parameters.map((p: { name: string }) => p.name)).toEqual(["connection", "vmid"]);
      const data = route.responses["200"].content["application/json"].schema.properties.data;
      expect(Object.keys(data.properties.snapshots.items.properties).sort()).toEqual(["createdAt", "description", "name", "parent", "vmstate"]);
      expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths)).not.toContain(OPENAPI_PATH);
  });

  // SPECSFY: AC-017
  test("AC-017 the catalog takes the five commands, each one with a real plan", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => OPERATIONS.includes(e.path.slice(1).join(" ")) && e.path[0] === "proxmox");
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual([...OPERATIONS].sort());
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    await start();
    const clone = await operate("guest clone", ["9000"], { connection: "casa", name: "web-02", newid: 120, linked: true, timeout: 900 });
    expect(clone.status, clone.text).toBe(201);
    expect(fx.exec.runs.at(-1)!.argv).toEqual(["server", "proxmox", "guest", "clone", "9000", "--connection", "casa", "--linked", "--name", "web-02", "--newid", "120", "--timeout", "900", "--yes", "--dry-run", "--json"]);
  });

  // SPECSFY: AC-017
  test("AC-017 the forced stop, the rollback and the removals run only with the typed confirmation", async () => {
    await start();
    const cases: Array<[string, string[], string]> = [
      ["guest stop", ["100"], "100"],
      ["snapshot rollback", ["100", "limpo"], "limpo"],
      ["snapshot remove", ["100", "limpo"], "limpo"],
      ["guest remove", ["102"], "102"],
    ];
    for (const [command, args, typed] of cases) {
      // The plan needs no confirmation: it is what the person reads before typing it.
      expect((await operate(command, args)).status, command).toBe(201);
      for (const options of [{}, { confirm: "outro" }, { confirm: true }]) {
        const planned = await operate(command, args, options);
        const refused = await operate(command, args, options, { confirm: true, plan_id: planned.json.data.id });
        expect([refused.status, refused.json.error.code, refused.json.error.details.option], `${command} ${JSON.stringify(options)}`).toEqual([400, "invalid_argument", "--confirm"]);
      }
      expect(fx.exec.realRuns()).toEqual([]);
      const planned = await operate(command, args, { confirm: typed });
      const run = await operate(command, args, { confirm: typed }, { confirm: true, plan_id: planned.json.data.id });
      expect(run.status, run.text).toBe(202);
      await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(run.json.data.id) as { status: string }).status === "succeeded");
      expect(fx.exec.realRuns().at(-1)!.argv).toEqual(["server", "proxmox", ...command.split(" "), ...args, "--confirm", typed, "--json"]);
      fx.exec.runs.length = 0;
    }
  });
});
