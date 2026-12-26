/**
 * HTTP API of the Proxmox backups, restore and migration: the backup list and
 * its errors, the four operations and the OpenAPI document (spec 0092, AC-015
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
const OPENAPI_PATH = "/api/v1/proxmox/{connection}/backups";
const OPERATIONS = ["backup create", "backup remove", "backup restore", "guest migrate"];
const VM = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const VM_PBS = "pbs:backup/vm/100/2026-12-21T03:00:00Z";
const CT = "local:backup/vzdump-lxc-101-2026_12_19-03_00_00.tar.zst";
const backupsUrl = (connection: string, query = "") => `/api/v1/proxmox/${connection}/backups${query}`;
const at = (iso: string) => Date.parse(iso) / 1000;

const STORAGES = [
  { node: "pve1", storage: "local", plugintype: "dir", content: "iso,backup", shared: 0, status: "available" },
  { node: "pve1", storage: "ssd", plugintype: "lvmthin", content: "images", shared: 0, status: "available" },
  { node: "pve1", storage: "pbs", plugintype: "pbs", content: "backup", shared: 1, status: "available" },
  { node: "pve1", storage: "parado", plugintype: "nfs", content: "backup", shared: 1, status: "unknown" },
];
const CONTENT: Record<string, Array<Record<string, unknown>>> = {
  local: [
    { volid: CT, vmid: "101", ctime: String(at("2026-12-19T03:00:00Z")), size: 1024, format: "tar.zst", protected: 1, notes: "banco\n" },
    { volid: VM, vmid: 100, ctime: at("2026-12-20T03:00:00Z"), size: 2048, format: "vma.zst", subtype: "qemu" },
  ],
  pbs: [{ volid: VM_PBS, vmid: 100, ctime: at("2026-12-21T03:00:00Z"), size: 4096, format: "pbs-vm" }],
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
  if (path === "/nodes") return Response.json({ data: [{ node: "pve1", status: "online" }] });
  if (path === "/cluster/resources") return Response.json({ data: STORAGES });
  const storage = path.match(/^\/nodes\/pve1\/storage\/([^/]+)\/content$/)?.[1];
  if (!storage) return Response.json({ message: `no route ${path}` }, { status: 500 });
  const vmid = url.searchParams.get("vmid");
  return Response.json({ data: (CONTENT[storage] ?? []).filter((b) => vmid === null || String(b.vmid) === vmid) });
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
}
const add = (name: string, host = name) => addConnection({ name, url: `https://${host}.example.com`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });

/** Data of `proxmox backup list --json` over the same database and server. */
async function cliList(options: Record<string, string> = {}): Promise<unknown> {
  let command: Command = createProxmoxCommand({ db: fx.db, fetch: pve });
  for (const name of ["backup", "list"]) command = command.subcommands!.find((c) => c.name === name)!;
  const r = (await withEdition("server", () => command.run!({ args: [], options: { connection: "casa", ...options }, json: true, path: ["proxmox", "backup", "list"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
  return JSON.parse(JSON.stringify(r.data));
}

const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra } });
const succeeded = (id: string) => until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status === "succeeded");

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

describe("GET /api/v1/proxmox/:connection/backups", () => {
  // SPECSFY: AC-015
  test("AC-015 answers the data of proxmox backup list --json, newest first", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", backupsUrl("casa"));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliList());
    expect(reply.json.data.connection).toBe("casa");
    expect(reply.json.data.backups.map((b: { volid: string }) => b.volid)).toEqual([VM_PBS, VM, CT]);
    expect(reply.json.data.backups[2]).toEqual({ volid: CT, storage: "local", node: "pve1", vmid: 101, type: "lxc", createdAt: "2026-12-19T03:00:00.000Z", size: 1024, format: "tar.zst", notes: "banco", protected: true });
  });

  // SPECSFY: AC-015
  test("AC-015 vmid and storage filter the list, together or alone, also with the API key", async () => {
    await start();
    add("casa");
    const volumes = async (query: string) => {
      const reply = await fx.call("GET", backupsUrl("casa", query), { auth: "key" });
      expect(reply.status, reply.text).toBe(200);
      expect(reply.text).not.toContain(API_KEY);
      return reply.json.data.backups.map((b: { volid: string }) => b.volid);
    };
    expect(await volumes("?vmid=100&storage=local")).toEqual([VM]);
    expect(await volumes("?vmid=100")).toEqual([VM_PBS, VM]);
    expect(await volumes("?storage=local")).toEqual([VM, CT]);
    expect(await volumes("?vmid=999")).toEqual([]);
    expect((await fx.call("GET", backupsUrl("casa", "?vmid=100&storage=local"))).json.data).toEqual(await cliList({ vmid: "100", storage: "local" }));
  });

  // SPECSFY: AC-015
  test("AC-015 creating a backup goes through the operations, with the plan and the events", async () => {
    await start();
    const options = { connection: "casa", storage: "local", mode: "stop", compress: "gzip", notes: "- antes da troca", protected: true, timeout: 3600 };
    const planned = await operate("backup create", ["100"], options);
    expect(planned.status, planned.text).toBe(201);
    const argv = ["server", "proxmox", "backup", "create", "100", "--compress", "gzip", "--connection", "casa", "--mode", "stop", "--notes=- antes da troca", "--protected", "--storage", "local", "--timeout", "3600", "--yes"];
    expect(fx.exec.runs[0]!.argv).toEqual([...argv, "--dry-run", "--json"]);
    const run = await operate("backup create", ["100"], options, { confirm: true, plan_id: planned.json.data.id });
    expect(run.status, run.text).toBe(202);
    await succeeded(run.json.data.id);
    expect(fx.exec.realRuns().map((r) => r.argv)).toEqual([[...argv, "--json"]]);
    expect((await fx.call("GET", `/api/v1/operations/${run.json.data.id}`)).json.data.events.length).toBeGreaterThan(0);
  });
});

describe("errors of the backup route", () => {
  // SPECSFY: AC-016
  test("AC-016 without a session or a key it is 401 and nothing reaches the server", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", backupsUrl("casa"), { auth: "none" });
    expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 an unknown connection is 404 connection_not_found", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", backupsUrl("outra"));
    expect([reply.status, reply.json.error.code]).toEqual([404, "connection_not_found"]);
    expect(reply.json.error.message).toContain("outra");
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a vmid that is not a number is 400 invalid_argument, before any request", async () => {
    await start();
    add("casa");
    for (const vmid of ["abc", "99", "1.5", ""]) {
      const reply = await fx.call("GET", backupsUrl("casa", `?vmid=${vmid}`));
      expect([reply.status, reply.json.error.code, reply.json.error.details.field], vmid).toEqual([400, "invalid_argument", "vmid"]);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a server that does not answer, or a storage that is down, is 502 with the kind", async () => {
    await start();
    add("casa");
    add("escritorio", "down-office");
    for (const url of [backupsUrl("escritorio"), backupsUrl("casa", "?storage=parado")]) {
      const reply = await fx.call("GET", url);
      expect([reply.status, reply.json.error.code, reply.json.error.details.kind], url).toEqual([502, "unreachable", "unreachable"]);
      expect(reply.text).not.toContain("test-secret-0000");
    }
  });

  // SPECSFY: AC-016
  test("AC-016 an unknown storage is 404, one without backups 400 and a token without permission 403", async () => {
    await start();
    add("casa");
    add("negada", "denied-home");
    const missing = await fx.call("GET", backupsUrl("casa", "?storage=sumiu"));
    expect([missing.status, missing.json.error.code]).toEqual([404, "not_found"]);
    expect(missing.json.error.message).toContain("sumiu");
    const wrong = await fx.call("GET", backupsUrl("casa", "?storage=ssd"));
    expect([wrong.status, wrong.json.error.code]).toEqual([400, "usage"]);
    const denied = await fx.call("GET", backupsUrl("negada"));
    expect([denied.status, denied.json.error.code]).toEqual([403, "permission"]);
  });
});

describe("OpenAPI and operations catalog", () => {
  // SPECSFY: AC-017
  test("AC-017 the document describes the route, its filters and the backup in the four editions, and only there", () => {
    for (const edition of WITH) {
      const route = (openApiDocument(edition).paths as Record<string, any>)[OPENAPI_PATH]?.get;
      expect(route, edition).toBeDefined();
      expect(route.parameters.map((p: { name: string; in: string; required: boolean }) => [p.name, p.in, p.required])).toEqual([["connection", "path", true], ["vmid", "query", false], ["storage", "query", false]]);
      const data = route.responses["200"].content["application/json"].schema.properties.data;
      expect(Object.keys(data.properties.backups.items.properties).sort()).toEqual(["createdAt", "format", "node", "notes", "protected", "size", "storage", "type", "vmid", "volid"]);
      expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths)).not.toContain(OPENAPI_PATH);
  });

  // SPECSFY: AC-017
  test("AC-017 the catalog takes the four commands, each one with a real plan", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && OPERATIONS.includes(e.path.slice(1).join(" ")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    await start();
    const migrate = await operate("guest migrate", ["100"], { connection: "casa", target: "pve2", "with-local-disks": true, "target-storage": "local-lvm" });
    expect(migrate.status, migrate.text).toBe(201);
    expect(fx.exec.runs.at(-1)!.argv).toEqual(["server", "proxmox", "guest", "migrate", "100", "--connection", "casa", "--target", "pve2", "--target-storage", "local-lvm", "--with-local-disks", "--yes", "--dry-run", "--json"]);
  });

  // SPECSFY: AC-017
  test("AC-017 removing a backup and restoring over a guest run only with the typed confirmation, and a refusal keeps the plan", async () => {
    await start();
    const cases: Array<[string, string[], Record<string, unknown>, string, string[]]> = [
      ["backup remove", [VM], {}, VM, ["--confirm", VM]],
      ["backup restore", [VM], { vmid: 102, force: true }, "102", ["--confirm", "102", "--force", "--vmid", "102", "--yes"]],
    ];
    for (const [command, args, base, typed, sent] of cases) {
      // The plan needs no confirmation: it is what the person reads before typing it.
      expect((await operate(command, args, base)).status, command).toBe(201);
      const planned = await operate(command, args, { ...base, confirm: typed });
      for (const wrong of [{}, { confirm: "outro" }, { confirm: true }]) {
        const refused = await operate(command, args, { ...base, ...wrong }, { confirm: true, plan_id: planned.json.data.id });
        expect([refused.status, refused.json.error.code, refused.json.error.details.option], `${command} ${JSON.stringify(wrong)}`).toEqual([400, "invalid_argument", "--confirm"]);
      }
      expect(fx.exec.realRuns()).toEqual([]);
      const run = await operate(command, args, { ...base, confirm: typed }, { confirm: true, plan_id: planned.json.data.id });
      expect(run.status, run.text).toBe(202);
      await succeeded(run.json.data.id);
      expect(fx.exec.realRuns().at(-1)!.argv).toEqual(["server", "proxmox", ...command.split(" "), ...args, ...sent, "--json"]);
      fx.exec.runs.length = 0;
    }
  });

  // SPECSFY: AC-017
  test("AC-017 force without a vmid never runs, whatever the confirmation", async () => {
    await start();
    const planned = await operate("backup restore", [VM], { force: true, confirm: "102" });
    for (const options of [{ force: true }, { force: true, confirm: "102" }, { force: true, confirm: "undefined" }]) {
      const refused = await operate("backup restore", [VM], options, { confirm: true, plan_id: planned.json.data?.id });
      expect([refused.status, refused.json.error.code]).toEqual([400, "invalid_argument"]);
    }
    expect(fx.exec.realRuns()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 restoring to a free id asks for no typed text", async () => {
    await start();
    for (const options of [{ storage: "local-lvm" }, { vmid: 120 }, { vmid: 121, force: false }]) {
      const planned = await operate("backup restore", [VM], options);
      const run = await operate("backup restore", [VM], options, { confirm: true, plan_id: planned.json.data.id });
      expect(run.status, run.text).toBe(202);
      await succeeded(run.json.data.id);
    }
    expect(fx.exec.realRuns()[0]!.argv).toEqual(["server", "proxmox", "backup", "restore", VM, "--storage", "local-lvm", "--yes", "--json"]);
  });
});
