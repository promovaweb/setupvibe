/**
 * HTTP API of the defined storages of Proxmox: the two reads, the three
 * operations, the two routes that take the password, the OpenAPI document and
 * the refusals (spec 0100, AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["storage create", "storage remove", "storage set"];
const ROUTE = "/api/v1/proxmox/casa/storages";
const PASSWORD = "Hunter2 &+secret";
const KEY = "aa:bb:cc:dd:ee:ff:00:11";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const NFS = { type: "nfs", server: "10.0.0.5", export: "/volume1/pve" };
const PBS = { name: "pbs2", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", fingerprint: FINGERPRINT };
const CIFS = { name: "smb2", type: "cifs", server: "10.0.0.5", share: "pve" };

const STORAGES = [
  { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup,vztmpl", digest: "d1" },
  { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "rootdir,images", nodes: "pve1", digest: "d1" },
  { storage: "nas", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", options: "vers=4.2", content: "iso,backup", nodes: "pve2,pve1", shared: 1, "prune-backups": "keep-last=3", digest: "d1" },
  { storage: "pbs", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", namespace: "lab", content: "backup", shared: 1, password: PASSWORD, "encryption-key": KEY, digest: "d1" },
  { storage: "guestsmb", type: "cifs", server: "10.0.0.5", share: "pub", content: "iso", shared: 1, digest: "d1" },
  { storage: "ceph", type: "rbd", pool: "vms", content: "images", shared: 1, digest: "d1" },
];

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: Array<{ line: string; url: string; params: Record<string, string> }>;
/** Status of every answer of the server, or `down`. */
let failure: number | "down" | undefined;
/** Answer of the writes, when it is a refusal. */
let refusal: string | undefined;
const writes = () => requests.filter((r) => !r.line.startsWith("GET")).map((r) => [r.line, r.params]);

const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push({ line: `${init.method} ${path}`, url: raw, params: Object.fromEntries(new URLSearchParams(init.body ?? url.search)) });
  if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") return refusal ? Response.json({ data: null, message: refusal }, { status: 500 }) : ok(null);
  if (path === "/storage") return ok(STORAGES);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
  if (path === "/cluster/backup") return ok([{ id: "nightly", schedule: "02:00", storage: "nas", all: 1, enabled: 1 }]);
  if (path === "/nodes/pve1/qemu/100/config") return ok({ scsi0: "local-lvm:vm-100-disk-0,size=8G" });
  if (/^\/nodes\/[^/]+\/storage$/.test(path)) return ok(STORAGES.map((s) => ({ storage: s.storage, active: 1, enabled: 1, total: 10, used: 1, avail: 9 })));
  if (path === "/nodes/pve1/storage/nas/content") return ok([{ volid: "nas:backup/b.vma.zst", content: "backup" }, { volid: "nas:iso/debian.iso", content: "iso" }]);
  if (path.endsWith("/content")) return ok([]);
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "storage", action], args, options, ...extra }, ...(auth ? { auth } : {}) });
const read = (path = "", auth?: "none") => fx.call("GET", `${ROUTE}${path}`, auth ? { auth } : {});
const create = (body: unknown, auth?: "none" | "key") => fx.call("POST", ROUTE, { body, ...(auth ? { auth } : {}) });
const secret = (name: string, body: unknown, auth?: "none" | "key") => fx.call("PUT", `${ROUTE}/${name}/secret`, { body, ...(auth ? { auth } : {}) });

/** Plans and runs an operation, and returns it when it ends. */
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect(planned.json.data?.status, planned.text).toBe("planned");
  const run = await operate(action, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

const operationCount = () => (fx.db.query("SELECT count(*) AS n FROM operations").get() as { n: number }).n;
/** Every file of the data folder, with the database, the run logs and the service log, as text. */
const filesText = () => readdirSync(fx.home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
/** The password is in no answer, no operation, no log, no file and no address. */
function expectHidden(...replies: Array<{ text: string }>) {
  const everything = [...replies.map((r) => r.text), JSON.stringify(fx.db.query("SELECT * FROM operations").all()), fx.log(), filesText(), ...requests.map((r) => r.url)].join("\n");
  for (const form of [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2)]) expect(everything).not.toContain(form);
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  failure = undefined;
  refusal = undefined;
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 the list brings type, content, nodes, state and usage, as the command does", async () => {
    await start();
    const reply = await read();
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toMatchObject({ connection: "casa", offlineNodes: ["pve3"], nodesNotRead: [] });
    expect(reply.json.data.storages).toHaveLength(STORAGES.length);
    expect(reply.json.data.storages.find((s: { name: string }) => s.name === "nas")).toMatchObject({
      type: "nfs", content: ["backup", "iso"], nodes: ["pve1", "pve2"], enabled: true, shared: true, editable: true, system: false,
      fields: { server: "10.0.0.5", export: "/volume1/pve", mountOptions: "vers=4.2" }, usage: [{ node: "pve1", active: true, total: 10, used: 1, available: 9 }, { node: "pve2" }],
    });
    expect(reply.json.data).toEqual((await runCommand(["proxmox", "storage", "list"])).data);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 type, content and node filter the list", async () => {
    await start();
    for (const [query, names] of [
      ["?type=other", ["ceph"]], ["?content=backup", ["local", "nas", "pbs"]], ["?node=pve2&content=images", ["ceph"]], ["?type=lvmthin&node=pve1", ["local-lvm"]],
    ] as const) {
      const reply = await read(query);
      expect(reply.json.data?.storages.map((s: { name: string }) => s.name), `${query} ${reply.text}`).toEqual([...names]);
    }
  });

  // SPECSFY: AC-012
  test("AC-012 the detail brings the fields of the type and what uses it", async () => {
    await start();
    const nas = await read("/nas");
    expect(nas.status, nas.text).toBe(200);
    expect(nas.json.data).toMatchObject({ connection: "casa", storage: { name: "nas", usedBy: { nodes: [{ node: "pve1", images: 1, backups: 1 }], jobs: [{ id: "nightly" }] } } });
    expect(nas.json.data).toEqual((await runCommand(["proxmox", "storage", "show", "nas"])).data);
    expect((await read("/local-lvm")).json.data.storage.usedBy.guests).toMatchObject([{ vmid: 100, name: "web", running: true }]);
  });

  // SPECSFY: AC-012
  test("AC-012 no answer has a password or a key, only whether there is one", async () => {
    await start();
    const replies = [await read(), await read("/pbs")];
    expect(replies[1]!.json.data.storage).toMatchObject({ hasPassword: true, hasEncryptionKey: true });
    for (const reply of replies) expect(reply.text).not.toContain(KEY);
    expectHidden(...replies);
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the four routes, their parameters and every field", async () => {
    await start();
    const list = (await read()).json.data;
    const detail = (await read("/nas")).json.data.storage;
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const base = "/api/v1/proxmox/{connection}/storages";
      const all = paths[base].get;
      const one = paths[`${base}/{storage}`].get;
      const post = paths[base].post;
      const put = paths[`${base}/{storage}/secret`].put;
      const parameter = (name: string) => all.parameters.find((p: { name: string }) => p.name === name);
      expect(parameter("type").schema.enum).toEqual(["dir", "nfs", "cifs", "pbs", "lvm", "lvmthin", "zfspool", "other"]);
      expect(parameter("content").schema.enum).toContain("vztmpl");
      expect(parameter("node").required).toBe(false);
      const data = (route: any) => route.responses["200"].content["application/json"].schema.properties.data.properties;
      const item = data(all).storages.items.properties;
      expect(Object.keys(data(all)).sort()).toEqual(Object.keys(list).sort());
      expect(Object.keys(item).sort()).toEqual(Object.keys(list.storages[0]).sort());
      expect(Object.keys(data(one).storage.properties).sort()).toEqual(Object.keys(detail).sort());
      expect(Object.keys(data(one).storage.properties.usedBy.properties).sort()).toEqual(Object.keys(detail.usedBy).sort());
      const described = [item, item.fields.properties, item.usage.items.properties, data(one).storage.properties.usedBy.properties, post.requestBody.content["application/json"].schema.properties];
      for (const [name, field] of described.flatMap((fields) => Object.entries(fields as Record<string, { description?: string }>))) expect(field.description, name).toBeTruthy();
      for (const route of [post, put]) {
        const { password } = route.requestBody.content["application/json"].schema.properties;
        expect(password.writeOnly).toBe(true);
        expect(route.description).toContain("never stored");
      }
      expect(Object.keys(post.responses)).toEqual(expect.arrayContaining(["200", "201", "401", "403", "404", "409", "422", "502"]));
      expect(Object.keys(put.responses)).toEqual(expect.arrayContaining(["200", "401", "403", "404", "422", "502"]));
      for (const route of [all, one, post, put]) expect(route.summary.length).toBeLessThanOrEqual(80);
      for (const command of OPERATIONS) expect(all.description, command).toContain(`proxmox ${command}`);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("storages")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the three writes, each one with a real plan, and neither read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "storage");
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    await start();
    for (const action of ["list", "show"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    for (const [action, args, options, write] of [
      ["create", ["nas2"], { ...NFS, content: ["backup", "iso"], nodes: "pve1,pve2", disable: true }, ["POST /storage", { storage: "nas2", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", content: "backup,iso", nodes: "pve1,pve2", disable: "1" }]],
      ["set", ["nas"], { content: "iso,backup,vztmpl" }, ["PUT /storage/nas", { content: "iso,backup,vztmpl", digest: "d1" }]],
      ["remove", ["nas"], {}, ["DELETE /storage/nas", {}]],
    ] as const) {
      requests = [];
      const planned = await operate(action, [...args], options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], planned.text).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true, plan: { name: args[0] } });
      expect(writes()).toEqual([]);
      const done = await execute(action, [...args], options);
      expect(done.status, JSON.stringify(done.result)).toBe("succeeded");
      expect(writes(), action).toEqual([write as never]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 a password in an operation is 400 without its value, and nothing is stored", async () => {
    await start();
    const replies = [];
    for (const [action, args] of [["create", ["pbs2"]], ["set", ["pbs"]], ["remove", ["pbs"]]] as const) {
      for (const [name, value] of [["password", PASSWORD], ["--password", PASSWORD], ["password-stdin", true], ["password-stdin", PASSWORD], ["password-env", PASSWORD]] as const) {
        const reply = await operate(action, [...args], { [name]: value });
        expect([reply.status, reply.json.error?.code], `${action} ${name}`).toEqual([400, "invalid_argument"]);
        expect(reply.json.error.message).toContain("/storages");
        replies.push(reply);
      }
    }
    const mount = await operate("create", ["smb2"], { ...NFS, "mount-options": `vers=3,password=${encodeURIComponent(PASSWORD)}` });
    expect([mount.status, mount.json.error?.code, mount.json.error?.details.option]).toEqual([400, "invalid_argument", "--mount-options"]);
    expectHidden(...replies, mount);
    expect([operationCount(), fx.exec.runs]).toEqual([0, []]);
  });

  // SPECSFY: AC-013
  test("AC-013 creating a cifs or a pbs is refused there, with the route that takes the password", async () => {
    await start();
    for (const type of ["cifs", "pbs"]) {
      const reply = await operate("create", ["x2"], { type, server: "10.0.0.5" });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], type).toEqual([400, "invalid_argument", "--type"]);
      expect(reply.json.error.message).toContain("POST /api/v1/proxmox/:connection/storages");
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 the protections hold: the system storage, disks of machines and --force", async () => {
    await start("server", realCommand);
    for (const [action, args, options, text] of [["remove", ["local"], {}, "storage of the system"], ["remove", ["local-lvm"], {}, "100 (web)"], ["set", ["local"], { disable: true }, "not turned off"]] as const) {
      const reply = await operate(action, [...args], options, { dry_run: true });
      expect([reply.status, reply.json.data?.status], reply.text).toEqual([201, "failed"]);
      expect(reply.json.data.result.error.message).toContain(text);
    }
    const failed = await execute("set", ["local-lvm"], { disable: true });
    expect([failed.status, failed.exit_code]).toEqual(["failed", ExitCode.USAGE]);
    expect(failed.result.error.message).toContain("--force");
    expect(writes()).toEqual([]);
    expect((await execute("set", ["local-lvm"], { disable: true, force: true })).status).toBe("succeeded");
    expect(writes()).toEqual([["PUT /storage/local-lvm", { disable: "1", digest: "d1" }]]);
  });
});

describe("routes with the password", () => {
  // SPECSFY: AC-013
  test("AC-013 creating with a password writes it only in the request to Proxmox", async () => {
    await start();
    const reply = await create({ ...PBS, nodes: ["pve1", "pve2"], password: PASSWORD });
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data).toMatchObject({ connection: "casa", dryRun: false, changed: true, plan: { name: "pbs2", type: "pbs", password: "set" } });
    expect(writes()).toEqual([["POST /storage", { storage: "pbs2", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", fingerprint: FINGERPRINT, content: "backup", nodes: "pve1,pve2", password: PASSWORD }]]);
    expect(operationCount()).toBe(0);
    expect(filesText()).toContain("storage create");
    expectHidden(reply);
  });

  // SPECSFY: AC-013
  test("AC-013 dry_run answers the plan and writes nothing; without a password the API key is enough", async () => {
    await start();
    const plan = await create({ ...CIFS, username: "pve", smbVersion: "3.0", password: PASSWORD, dry_run: true });
    expect(plan.status, plan.text).toBe(200);
    expect(plan.json.data).toMatchObject({ dryRun: true, changed: false, plan: { password: "set", fields: { share: "pve", smbVersion: "3.0" } } });
    expect(writes()).toEqual([]);
    const refused = await create({ ...PBS, password: PASSWORD }, "key");
    expect([refused.status, refused.json.error.code]).toEqual([403, "session_required"]);
    const guest = await create({ ...CIFS, enabled: false, content: "iso" }, "key");
    expect(guest.status, guest.text).toBe(201);
    expect(writes()).toEqual([["POST /storage", { storage: "smb2", type: "cifs", server: "10.0.0.5", share: "pve", content: "iso", disable: "1" }]]);
    expectHidden(plan, refused, guest);
  });

  // SPECSFY: AC-013
  test("AC-013 changing the password sends only it, and the answer only says so", async () => {
    await start();
    const reply = await secret("pbs", { password: PASSWORD });
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual({ connection: "casa", storage: "pbs", changed: true, password: "changed" });
    expect(writes()).toEqual([["PUT /storage/pbs", { digest: "d1", password: PASSWORD }]]);
    const key = await secret("pbs", { password: PASSWORD }, "key");
    expect([key.status, key.json.error.code]).toEqual([403, "session_required"]);
    expect(operationCount()).toBe(0);
    expectHidden(reply, key);
  });

  // SPECSFY: AC-013
  test("AC-013 a refusal of Proxmox that repeats the password comes back masked, also in the run log", async () => {
    await start();
    refusal = `mount error: password=${PASSWORD} refused by the server`;
    const replies = [await create({ ...PBS, password: PASSWORD }), await secret("pbs", { password: PASSWORD })];
    for (const reply of replies) {
      expect(reply.status, reply.text).toBe(502);
      expect(reply.json.error.message).toContain("refused by the server");
    }
    expectHidden(...replies);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    for (const reply of [await read("", "none"), await read("/nas", "none"), await create({ name: "nas2", ...NFS }, "none"), await secret("pbs", { password: PASSWORD }, "none"), await operate("remove", ["nas"], {}, {}, "none")]) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 a connection, a storage or a node that does not exist is 404, with the ones that do", async () => {
    await start();
    for (const [reply, text] of [[await read("/nas9"), "Existing: ceph, guestsmb, local"], [await read("?node=pve9"), "pve1"], [await secret("nas9", { password: PASSWORD }), "Existing: ceph"], [await create({ name: "nas2", ...NFS, nodes: ["pve9"] }), "pve1"]] as const) {
      expect([reply.status, reply.json.error?.code], reply.text).toEqual([404, "not_found"]);
      expect(reply.json.error.message).toContain(text);
    }
    for (const [method, path, body] of [["GET", ""], ["GET", "/nas"], ["POST", "", { name: "nas2", ...NFS }], ["PUT", "/pbs/secret", { password: PASSWORD }]] as const) {
      const reply = await fx.call(method, `/api/v1/proxmox/sumiu/storages${path}`, { body });
      expect([reply.status, reply.json.error.code], method).toEqual([404, "connection_not_found"]);
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an invalid type or content of the read is 400, before any request", async () => {
    await start();
    for (const [query, field] of [["?type=ftp", "type"], ["?content=films", "content"]] as const) {
      const reply = await read(query);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], reply.text).toEqual([400, "invalid_argument", field]);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a repeated name is 409 and an invalid field is 422 with its name, never the password", async () => {
    await start();
    const repeated = await create({ name: "nas", ...NFS });
    expect([repeated.status, repeated.json.error.code, repeated.json.error.details.field], repeated.text).toEqual([409, "conflict", "name"]);
    const replies = [];
    for (const [field, body] of [
      ["name", { ...PBS, name: "9x", password: PASSWORD }], ["name", { ...NFS }], ["type", { name: "x2" }], ["type", { name: "x2", type: "rbd" }],
      ["server", { name: "nas2", type: "nfs", export: "/x" }], ["export", { name: "nas2", type: "nfs", server: "10.0.0.5" }], ["path", { name: "nas2", ...NFS, path: "/x" }],
      ["content", { name: "nas2", ...NFS, content: ["none"] }], ["pruneBackups", { name: "nas2", ...NFS, pruneBackups: "all" }], ["mountOptions", { name: "nas2", ...NFS, mountOptions: `password=${encodeURIComponent(PASSWORD)}` }],
      ["password", PBS], ["password", { ...PBS, password: "" }], ["password", { ...PBS, password: 5 }], ["password", { ...PBS, password: `${PASSWORD}\nx` }], ["password", { name: "nas2", ...NFS, password: PASSWORD }],
      ["username", { ...CIFS, password: PASSWORD }], ["body", { ...PBS, [PASSWORD]: 1 }], ["body", []],
    ] as Array<[string, unknown]>) {
      const reply = await create(body);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${field} ${reply.text}`).toEqual([422, "invalid_field", field]);
      expect(reply.json.error.message).not.toContain("--password");
      replies.push(reply);
    }
    for (const [name, body, field] of [["pbs", {}, "password"], ["pbs", { password: "" }, "password"], ["pbs", { password: PASSWORD, extra: 1 }, "body"], ["nas", { password: PASSWORD }, "password"], ["guestsmb", { password: PASSWORD }, "storage"], ["ceph", { password: PASSWORD }, "storage"]] as const) {
      const reply = await secret(name, body);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${name} ${reply.text}`).toEqual([422, "invalid_field", field]);
      replies.push(reply);
    }
    expect(writes()).toEqual([]);
    expectHidden(repeated, ...replies);
  });

  // SPECSFY: AC-014
  test("AC-014 a local connection takes no password, and says so before writing", async () => {
    await start();
    proxmoxDeps.which = () => true;
    addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
    const reply = await fx.call("POST", "/api/v1/proxmox/no/storages", { body: { ...PBS, password: PASSWORD } });
    expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], reply.text).toEqual([422, "invalid_field", "password"]);
    expect(reply.json.error.message).toContain("pvesh");
    expectHidden(reply);
  });

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403", async () => {
    await start();
    for (const call of [() => read(), () => read("/nas"), () => create({ ...PBS, password: PASSWORD }), () => secret("pbs", { password: PASSWORD })]) {
      failure = "down";
      const down = await call();
      expect([down.status, down.json.error?.code], down.text).toEqual([502, "unreachable"]);
      failure = 403;
      expect((await call()).status).toBe(403);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400 unknown_option", async () => {
    await start();
    for (const [action, args, options, option] of [["create", ["nas2"], { ...NFS, force: true }, "--force"], ["set", ["nas"], { comment: "x" }, "--comment"], ["remove", ["nas"], { content: "iso" }, "--content"], ["remove", ["nas"], { force: true }, "--force"]] as const) {
      const reply = await operate(action, [...args], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an empty value takes the field out, and the lists take text or names", async () => {
    await start("server", realCommand);
    const done = await execute("set", ["nas"], { nodes: "", "mount-options": "", "prune-backups": "" });
    expect(done.status, JSON.stringify(done.result)).toBe("succeeded");
    expect((await execute("set", ["pbs"], { namespace: "" })).status).toBe("succeeded");
    expect((await execute("set", ["nas"], { nodes: [], content: ["iso"] })).status).toBe("succeeded");
    expect(writes().map(([line, params]) => [line, (params as Record<string, string>).delete!.split(",").sort()])).toEqual([["PUT /storage/nas", ["nodes", "options", "prune-backups"]], ["PUT /storage/pbs", ["namespace"]], ["PUT /storage/nas", ["nodes"]]]);
    for (const [options, option] of [[{ content: "" }, "--content"], [{ content: [] }, "--content"], [{ content: ["iso,backup"] }, "--content"], [{ nodes: true }, "--nodes"], [{ username: "" }, "--username"]] as const) {
      const reply = await operate("set", ["nas"], options as Record<string, unknown>);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], JSON.stringify(options)).toEqual([400, "invalid_argument", option]);
    }
  });
});
