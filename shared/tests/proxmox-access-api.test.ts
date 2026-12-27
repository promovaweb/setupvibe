/**
 * HTTP API of the access control of Proxmox: the nine reads, the operations
 * without a secret, the two routes that carry one, the OpenAPI document and the
 * refusals (spec 0101, AC-012 to AC-014).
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
import { getCredential } from "../core/config/credentials";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, getConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = [
  "acl grant", "acl revoke", "group create", "group remove", "group set", "role create", "role remove", "role set",
  "token remove", "token set", "user create", "user remove", "user set",
];
const BASE = "/api/v1/proxmox/casa/access";
const PASSWORD = "Hunter2 &+secret";
const SECRET = "11111111-2222-3333-4444-555555555555";
const EXPIRE = String(Date.UTC(2027, 11, 31) / 1000);

const USERS = [
  { userid: "root@pam", enable: 1, expire: 0, groups: "admins", tokens: [{ tokenid: "setupvibe", privsep: 0, expire: 0 }] },
  { userid: "ana@pve", enable: 1, expire: 0, email: "ana@example.com", comment: `password=${encodeURIComponent(PASSWORD)}`, groups: "ops", tokens: [{ tokenid: "ci", privsep: 1, comment: "Pipeline", value: SECRET }] },
  { userid: "rui@pam", enable: 1, groups: "" },
];
const GROUPS = [{ groupid: "ops", comment: "Old", users: "ana@pve" }, { groupid: "admins", users: "root@pam" }];
const ROLES = [
  { roleid: "PVEVMUser", privs: "VM.Audit,VM.Console,VM.PowerMgmt", special: 1 },
  { roleid: "Administrator", privs: "Permissions.Modify,Sys.Audit,VM.Audit,VM.Console,VM.PowerMgmt", special: 1 },
  { roleid: "Operador", privs: "VM.Audit,VM.PowerMgmt", special: 0 },
  { roleid: "Livre", privs: "VM.Audit", special: 0 },
];
const ACL = [
  { path: "/vms", type: "group", ugid: "ops", roleid: "Operador", propagate: 1 },
  { path: "/vms/100", type: "user", ugid: "ana@pve", roleid: "PVEVMUser", propagate: 1 },
  { path: "/", type: "token", ugid: "root@pam!setupvibe", roleid: "Administrator", propagate: 1 },
  { path: "/", type: "group", ugid: "admins", roleid: "Administrator", propagate: 1 },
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
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, url: raw, params });
  if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") {
    if (refusal) return Response.json({ data: null, message: refusal }, { status: 500 });
    return ok(init.method === "POST" && path.includes("/token/") ? { "full-tokenid": "ana@pve!nova", value: SECRET, info: { privsep: 1 } } : null);
  }
  if (path === "/access/users") return ok(USERS);
  if (path === "/access/groups") return ok(GROUPS);
  if (path === "/access/roles") return ok(ROLES);
  if (path === "/access/acl") return ok(ACL);
  if (path === "/access/domains") return ok([{ realm: "pam", type: "pam", comment: "Linux" }, { realm: "pve", type: "pve" }]);
  if (path === "/access/permissions") return ok(params.path ? { [params.path]: { "Sys.Audit": 1, "VM.Console": 0 } } : { "/": { "Sys.Audit": 1 }, "/vms": {} });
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
/** `action` is the words after `proxmox access`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "access", ...action.split(" ")], args, options, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, auth?: "none") => fx.call("GET", `${BASE}/${path}`, auth ? { auth } : {});
const createUser = (body: unknown, auth?: "none" | "key") => fx.call("POST", `${BASE}/users`, { body, ...(auth ? { auth } : {}) });
const createToken = (body: unknown, auth?: "none" | "key") => fx.call("POST", `${BASE}/tokens`, { body, ...(auth ? { auth } : {}) });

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
/** Neither the password nor the secret is in an answer, an operation, a log, a file or an address. */
function expectHidden(...replies: Array<{ text: string }>) {
  const everything = [...replies.map((r) => r.text), JSON.stringify(fx.db.query("SELECT * FROM operations").all()), fx.log(), filesText(), ...requests.map((r) => r.url)].join("\n");
  for (const form of [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2), SECRET]) expect(everything).not.toContain(form);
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

/** Each read with the command that answers the same; the realms have no command. */
const READS: Array<[string, string[]]> = [
  ["users", ["user", "list"]], ["users/ana@pve", ["user", "show", "ana@pve"]], ["users/ana%40pve", ["user", "show", "ana@pve"]], ["groups", ["group", "list"]], ["roles", ["role", "list"]],
  ["roles/Operador", ["role", "show", "Operador"]], ["tokens", ["token", "list"]], ["acl", ["acl", "list"]], ["acl?path=/vms&subject=@ops", ["acl", "list", "--path", "/vms", "--subject", "@ops"]],
  ["permissions", ["permissions"]], ["permissions?subject=ana@pve&path=/vms/100", ["permissions", "--subject", "ana@pve", "--path", "/vms/100"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual((await runCommand(["proxmox", "access", ...argv])).data);
    }
    expect((await read("users")).json.data).toMatchObject({ connection: "casa", complete: true, users: [{ userid: "ana@pve", self: false }, { userid: "root@pam", self: true, protected: true }, { userid: "rui@pam" }] });
    expect((await read("realms")).json.data).toEqual({ connection: "casa", realms: [{ realm: "pam", type: "pam", comment: "Linux", storesPassword: false }, { realm: "pve", type: "pve", comment: null, storesPassword: true }] });
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the details and the effective permissions tell what is theirs", async () => {
    await start();
    expect((await read("users/ana@pve")).json.data.user).toMatchObject({ userid: "ana@pve", tokens: [{ tokenid: "ana@pve!ci" }], permissions: [{ path: "/vms" }, { path: "/vms/100" }], complete: true });
    expect((await read("roles/Operador")).json.data.role).toMatchObject({ builtin: false, usedBy: [{ path: "/vms", subject: "ops" }] });
    expect((await read("permissions?path=/vms/100")).json.data).toEqual({ connection: "casa", subject: "root@pam!setupvibe", paths: [{ path: "/vms/100", privs: ["Sys.Audit", "VM.Console"], notPropagated: ["VM.Console"] }] });
  });

  // SPECSFY: AC-012
  test("AC-012 no read has a password or the secret of a token", async () => {
    await start();
    const replies = [];
    for (const [path] of [...READS, ["realms"]] as Array<[string]>) replies.push(await read(path));
    expect(replies[0]!.text).toContain("password=***");
    expectHidden(...replies);
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    const bodies: Record<string, any> = {};
    for (const [path, reply] of [["users", "users"], ["users/{userid}", "users/ana@pve"], ["groups", "groups"], ["roles", "roles"], ["roles/{roleid}", "roles/Operador"], ["tokens", "tokens"], ["acl", "acl"], ["permissions", "permissions?path=/vms"], ["realms", "realms"]] as const) bodies[path] = (await read(reply)).json.data;
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      const object = schema.anyOf?.find((s: any) => s.type === "object" || s.type === "array") ?? schema;
      if (Array.isArray(data)) {
        if (data.length && typeof data[0] === "object") compare(object.items, data[0], `${at}[]`);
        return;
      }
      expect(Object.keys(object.properties).sort(), at).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(object.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const at = (path: string) => paths[`/api/v1/proxmox/{connection}/access/${path}`];
      const data = (route: any, status = "200") => route.responses[status].content["application/json"].schema.properties.data;
      for (const [path, body] of Object.entries(bodies)) {
        const route = at(path).get;
        expect(route.summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(route.responses), path).toEqual(expect.arrayContaining(["200", "401", "403", "404", "502"]));
        compare(data(route), body, path);
      }
      for (const path of ["acl", "permissions"]) expect(at(path).get.parameters.map((p: { name: string }) => p.name).sort()).toEqual(["connection", "path", "subject"]);
      const [user, token] = [at("users").post, at("tokens").post];
      for (const route of [user, token]) {
        expect(route.description).toContain("never stored");
        expect(route.summary.length).toBeLessThanOrEqual(80);
        expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "201", "401", "403", "404", "409", "422", "502"]));
        const fields = { ...route.requestBody.content["application/json"].schema.properties };
        for (const [name, field] of Object.entries(fields as Record<string, { description?: string }>)) expect(field.description, name).toBeTruthy();
      }
      expect(user.requestBody.content["application/json"].schema.properties.password.writeOnly).toBe(true);
      expect(data(token, "201").properties.secret.description).toContain("once");
      for (const command of OPERATIONS) expect(Object.values(bodies).length && ["users", "groups", "roles", "tokens", "acl"].map((p) => at(p).get.description).join("\n"), command).toContain(`proxmox access ${command}`);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("/access/")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes every write but the creation of a token, each one with a real plan", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "access");
      expect(entries.map((e) => e.path.slice(2).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    await start();
    for (const action of ["user list", "user show", "group list", "role list", "role show", "token list", "acl list", "permissions"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    for (const [action, args, options, write] of [
      ["user create", ["leo@pve"], { email: "leo@example.com", groups: ["ops", "admins"], expire: "2027-12-31", disable: true }, ["POST /access/users", { userid: "leo@pve", email: "leo@example.com", groups: "admins,ops", expire: EXPIRE, enable: "0" }]],
      ["user set", ["ana@pve"], { comment: "", groups: "", expire: "2027-12-31" }, ["PUT /access/users/ana@pve", { comment: "", groups: "", expire: EXPIRE }]],
      ["user remove", ["ana@pve"], {}, ["DELETE /access/users/ana@pve", {}]],
      ["group create", ["dev"], { comment: "Developers" }, ["POST /access/groups", { groupid: "dev", comment: "Developers" }]],
      ["group set", ["ops"], { comment: "" }, ["PUT /access/groups/ops", { comment: "" }]],
      ["group remove", ["ops"], {}, ["DELETE /access/groups/ops", {}]],
      ["role create", ["Leitor"], { privs: ["VM.Audit", "Sys.Audit"] }, ["POST /access/roles", { roleid: "Leitor", privs: "Sys.Audit,VM.Audit" }]],
      ["role set", ["Operador"], { "add-privs": ["VM.Console"], "remove-privs": "VM.PowerMgmt" }, ["PUT /access/roles/Operador", { privs: "VM.Audit,VM.Console" }]],
      ["role remove", ["Livre"], {}, ["DELETE /access/roles/Livre", {}]],
      ["token set", ["ana@pve", "ci"], { comment: "", "no-privsep": true }, ["PUT /access/users/ana@pve/token/ci", { comment: "", privsep: "0" }]],
      ["token remove", ["ana@pve", "ci"], {}, ["DELETE /access/users/ana@pve/token/ci", {}]],
      ["acl grant", [], { path: "/vms/200", role: "PVEVMUser", token: "ana@pve!ci", "no-propagate": true }, ["PUT /access/acl", { path: "/vms/200", roles: "PVEVMUser", tokens: "ana@pve!ci", propagate: "0" }]],
      ["acl revoke", [], { path: "/vms", role: "Operador", group: "ops" }, ["PUT /access/acl", { path: "/vms", roles: "Operador", groups: "ops", delete: "1" }]],
    ] as Array<[string, string[], Record<string, unknown>, unknown]>) {
      requests = [];
      const planned = await operate(action, args, options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true });
      expect(writes(), action).toEqual([]);
      const done = await execute(action, args, options);
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(writes(), action).toEqual([write as never]);
    }
  }, 30_000);

  // SPECSFY: AC-013
  test("AC-013 a password in any operation is 400 without its value, with where it goes, and nothing is stored", async () => {
    await start();
    const replies = [];
    for (const action of OPERATIONS) {
      for (const [name, value] of [["password", PASSWORD], ["--password", PASSWORD], ["password-stdin", true], ["password-stdin", PASSWORD], ["password-env", PASSWORD]] as const) {
        const reply = await operate(action, [], { [name]: value });
        expect([reply.status, reply.json.error?.code], `${action} ${name}`).toEqual([400, "invalid_argument"]);
        expect(reply.json.error.message, action).toContain(action === "user set" ? "pveum passwd" : "POST /api/v1/proxmox/:connection/access/users");
        replies.push(reply);
      }
    }
    for (const [action, args, options, option] of [
      ["user set", ["ana@pve"], { comment: `password=${encodeURIComponent(PASSWORD)}` }, "--comment"], ["token set", ["ana@pve", "ci"], { comment: `ana@pve!ci=${SECRET}` }, "--comment"],
      ["acl grant", [], { path: "/", role: "PVEVMUser", token: `ana@pve!ci=${SECRET}` }, "--token"], ["token remove", ["ana@pve", `ci=${SECRET}`], {}, undefined],
    ] as Array<[string, string[], Record<string, unknown>, string | undefined]>) {
      const reply = await operate(action, args, options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], reply.text).toEqual([400, "invalid_argument", option]);
      replies.push(reply);
    }
    expectHidden(...replies);
    expect([operationCount(), fx.exec.runs]).toEqual([0, []]);
  });

  // SPECSFY: AC-013
  test("AC-013 creating a token is 400 there, with the route that answers the secret", async () => {
    await start();
    for (const options of [{}, { comment: "x" }, { "save-connection": "casa2" }, { password: PASSWORD }]) {
      const reply = await operate("token create", ["ana@pve", "nova"], options);
      expect([reply.status, reply.json.error?.code], reply.text).toEqual([400, "invalid_argument"]);
      expect(reply.json.error.message).toContain("POST /api/v1/proxmox/:connection/access/tokens");
      expectHidden(reply);
    }
    expect([operationCount(), fx.exec.runs]).toEqual([0, []]);
  });
});

describe("routes with a secret", () => {
  // SPECSFY: AC-013
  test("AC-013 creating a user with a password writes it only in the request to Proxmox", async () => {
    await start();
    const body = { userid: "leo@pve", firstname: "Leo", email: "leo@example.com", groups: ["ops", "admins"], expire: "2027-12-31", enabled: false, password: PASSWORD };
    const plan = await createUser({ ...body, dry_run: true });
    expect(plan.status, plan.text).toBe(200);
    expect(plan.json.data).toMatchObject({ connection: "casa", dryRun: true, changed: false, plan: { userid: "leo@pve", password: "set", enabled: false } });
    expect(writes()).toEqual([]);
    const reply = await createUser(body);
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data).toMatchObject({ connection: "casa", dryRun: false, changed: true, plan: { userid: "leo@pve", groups: ["admins", "ops"], expire: "2027-12-31", password: "set" } });
    expect(writes()).toEqual([["POST /access/users", { userid: "leo@pve", firstname: "Leo", email: "leo@example.com", groups: "admins,ops", expire: EXPIRE, enable: "0", password: PASSWORD }]]);
    expect(operationCount()).toBe(0);
    expect(filesText()).toContain("access user create");
    expectHidden(plan, reply);
  });

  // SPECSFY: AC-013
  test("AC-013 creating a token answers the secret once, and it is written nowhere", async () => {
    await start();
    const body = { userid: "ana@pve", name: "nova", comment: "CI", expire: "2027-12-31" };
    const plan = await createToken({ ...body, dry_run: true });
    expect(plan.status, plan.text).toBe(200);
    expect(plan.json.data).toMatchObject({ connection: "casa", dryRun: true, changed: false, tokenid: "ana@pve!nova", secret: null, savedConnection: null, hint: null, plan: { privsep: true, saveConnection: null } });
    expect(writes()).toEqual([]);
    const reply = await createToken(body);
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data).toMatchObject({ connection: "casa", dryRun: false, changed: true, tokenid: "ana@pve!nova", secret: SECRET, savedConnection: null });
    expect(reply.json.data.hint).toContain("acl grant");
    expect(JSON.stringify(reply.json.data.plan)).not.toContain(SECRET);
    expect(reply.text.split(SECRET)).toHaveLength(2);
    expect(writes()).toEqual([["POST /access/users/ana@pve/token/nova", { comment: "CI", expire: EXPIRE, privsep: "1" }]]);
    expect(operationCount()).toBe(0);
    expect(filesText()).toContain("access token create");
    // Only the answer above has it: not the history, the logs, the files nor a later read.
    expectHidden(plan, await read("tokens"));
  });

  // SPECSFY: AC-013
  test("AC-013 save_connection keeps the secret in the vault, and does not answer it", async () => {
    await start();
    const reply = await createToken({ userid: "ana@pve", name: "nova", privsep: false, save_connection: "casa2" });
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data).toMatchObject({ secret: null, savedConnection: "casa2", hint: null, plan: { saveConnection: "casa2", privsep: false } });
    expect(getConnection("casa2", { db: fx.db })).toMatchObject({ url: "https://192.168.1.10:8006", tokenId: "ana@pve!nova" });
    expect(getCredential("proxmox.casa2")).toBe(SECRET);
    expectHidden(reply);
    const writesBefore = writes().length;
    for (const [name, status, code] of [["casa", 409, "conflict"], ["Casa 3", 422, "invalid_field"]] as const) {
      const refused = await createToken({ userid: "ana@pve", name: "outra", save_connection: name });
      expect([refused.status, refused.json.error?.code, refused.json.error?.details.field], refused.text).toEqual([status, code, "save_connection"]);
    }
    expect(writes()).toHaveLength(writesBefore);
  });

  // SPECSFY: AC-013
  test("AC-013 a refusal of Proxmox that repeats the password comes back masked, also in the run log", async () => {
    await start();
    refusal = `parameter verification failed: password=${PASSWORD} is weak`;
    const reply = await createUser({ userid: "leo@pve", password: PASSWORD });
    expect(reply.status, reply.text).toBe(502);
    expect(reply.json.error.message).toContain("is weak");
    expectHidden(reply);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    const replies = [await createUser({ userid: "leo@pve", password: PASSWORD }, "none"), await createToken({ userid: "ana@pve", name: "nova" }, "none"), await operate("user remove", ["ana@pve"], {}, {}, "none")];
    for (const [path] of [...READS, ["realms"]] as Array<[string]>) replies.push(await read(path, "none"));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 with the API key a token is 403, planned or not, and a user only without a password", async () => {
    await start();
    const replies = [await createToken({ userid: "ana@pve", name: "nova" }, "key"), await createToken({ userid: "ana@pve", name: "nova", dry_run: true }, "key"), await createToken({}, "key"), await createUser({ userid: "leo@pve", password: PASSWORD }, "key")];
    for (const reply of replies) expect([reply.status, reply.json.error.code], reply.text).toEqual([403, "session_required"]);
    expect(requests).toEqual([]);
    const open = await createUser({ userid: "leo@pve" }, "key");
    expect(open.status, open.text).toBe(201);
    expect(writes()).toEqual([["POST /access/users", { userid: "leo@pve" }]]);
    expectHidden(...replies, open);
  });

  // SPECSFY: AC-014
  test("AC-014 what does not exist is 404, and an invalid value of a read is 400", async () => {
    await start();
    for (const [reply, text] of [
      [await read("users/eva@pve"), "Existing: ana@pve"], [await read("roles/Nada"), "Existing: Administrator"], [await read("acl?subject=@nada"), "Existing: admins"], [await read("permissions?subject=eva@pve"), "Existing: ana@pve"],
      [await createUser({ userid: "leo@pve", groups: ["nada"] }), "Existing: admins"], [await createUser({ userid: "leo@ldap" }), "Existing: pam"], [await createToken({ userid: "eva@pve", name: "nova" }), "Existing: ana@pve"],
    ] as const) {
      expect([reply.status, reply.json.error?.code], reply.text).toEqual([404, "not_found"]);
      expect(reply.json.error.message).toContain(text);
    }
    for (const [method, path, body] of [...["users", "users/ana@pve", "groups", "roles", "roles/Livre", "tokens", "acl", "permissions", "realms"].map((p) => ["GET", p, undefined] as const), ["POST", "users", { userid: "leo@pve" }], ["POST", "tokens", { userid: "ana@pve", name: "nova" }]] as const) {
      const reply = await fx.call(method, `/api/v1/proxmox/sumiu/access/${path}`, { body });
      expect([reply.status, reply.json.error.code], `${method} ${path}`).toEqual([404, "connection_not_found"]);
    }
    requests = [];
    for (const [path, field] of [["users/ana", "userid"], ["acl?path=vms", "path"], ["acl?subject=ana", "subject"], ["permissions?path=vms", "path"], ["permissions?subject=@ops", "subject"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a repeated name is 409 and an invalid field is 422 with its name, never the password", async () => {
    await start();
    const replies = [];
    for (const [reply, field] of [[await createUser({ userid: "ana@pve", password: PASSWORD }), "userid"], [await createToken({ userid: "ana@pve", name: "ci" }), "name"]] as const) {
      expect([reply.status, reply.json.error.code, reply.json.error.details.field], reply.text).toEqual([409, "conflict", field]);
      replies.push(reply);
    }
    for (const [field, body] of [
      ["userid", {}], ["userid", { userid: "leo", password: PASSWORD }], ["email", { userid: "leo@pve", email: "leo" }], ["comment", { userid: "leo@pve", comment: `password=${encodeURIComponent(PASSWORD)}` }], ["expire", { userid: "leo@pve", expire: "31/12/2027" }],
      ["groups", { userid: "leo@pve", groups: ["a,b"] }], ["enabled", { userid: "leo@pve", enabled: "no" }], ["password", { userid: "leo@pve", password: "abc" }], ["password", { userid: "leo@pve", password: "" }], ["password", { userid: "leo@pve", password: 5 }], ["password", { userid: "leo@pam", password: PASSWORD }],
      ["password", { userid: "leo@pve", password: `${PASSWORD}\nx` }], ["body", { userid: "leo@pve", [PASSWORD]: 1 }], ["body", []],
    ] as Array<[string, unknown]>) {
      const reply = await createUser(body);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${field} ${reply.text}`).toEqual([422, "invalid_field", field]);
      expect(reply.json.error.message).not.toContain("--password");
      replies.push(reply);
    }
    for (const [field, body] of [["name", { userid: "ana@pve" }], ["name", { userid: "ana@pve", name: "9" }], ["userid", { userid: "ana", name: "nova" }], ["expire", { userid: "ana@pve", name: "nova", expire: "2027-02-30" }], ["privsep", { userid: "ana@pve", name: "nova", privsep: 1 }], ["body", { userid: "ana@pve", name: "nova", secret: SECRET }]] as Array<[string, unknown]>) {
      const reply = await createToken(body);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${field} ${reply.text}`).toEqual([422, "invalid_field", field]);
      replies.push(reply);
    }
    expect(writes()).toEqual([]);
    expectHidden(...replies);
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400 unknown_option", async () => {
    await start();
    for (const [action, args, options, option] of [
      ["user create", ["leo@pve"], { "allow-self": true }, "--allow-self"], ["user remove", ["ana@pve"], { "allow-self": true }, "--allow-self"], ["group set", ["ops"], { users: "ana@pve" }, "--users"],
      ["role remove", ["Livre"], { "allow-self": true }, "--allow-self"], ["token set", ["ana@pve", "ci"], { "save-connection": "x" }, "--save-connection"], ["acl grant", [], { "allow-self": true }, "--allow-self"],
    ] as const) {
      const reply = await operate(action, [...args], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    for (const [options, option] of [[{ email: "a", groups: true }, "--groups"], [{ groups: ["a,b"] }, "--groups"]] as const) expect((await operate("user set", ["ana@pve"], options)).json.error).toMatchObject({ code: "invalid_argument", details: { option } });
    expect((await operate("role create", ["Leitor"], { privs: "" })).json.error).toMatchObject({ code: "invalid_argument", details: { option: "--privs" } });
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 the access in use is protected as in the CLI", async () => {
    await start("server", realCommand);
    for (const [action, args, options, text] of [
      ["user remove", ["root@pam"], {}, "never removed"], ["user set", ["root@pam"], { disable: true }, "never turned off"], ["token remove", ["root@pam", "setupvibe"], {}, "token of this connection"],
      ["role set", ["PVEVMUser"], { "add-privs": "Sys.Audit" }, "comes with Proxmox"], ["role remove", ["Operador"], {}, "in use on /vms"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(action, args, options, { dry_run: true });
      expect([reply.status, reply.json.data?.status], reply.text).toEqual([201, "failed"]);
      expect(reply.json.data.result.error.message, action).toContain(text);
    }
    for (const [action, args, options, write] of [
      ["acl revoke", [], { path: "/", role: "Administrator", token: "root@pam!setupvibe" }, "PUT /access/acl"], ["group remove", ["admins"], {}, "DELETE /access/groups/admins"],
      ["user set", ["root@pam"], { groups: "" }, "PUT /access/users/root@pam"], ["token set", ["root@pam", "setupvibe"], { privsep: true }, "PUT /access/users/root@pam/token/setupvibe"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      requests = [];
      const failed = await execute(action, args, options);
      expect([failed.status, failed.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(failed.result.error.message).toContain("--allow-self");
      expect(writes(), action).toEqual([]);
      expect((await execute(action, args, { ...options, "allow-self": true })).status, action).toBe("succeeded");
      expect(writes().map(([line]) => line)).toEqual([write]);
    }
  }, 30_000);

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403", async () => {
    await start();
    const calls = [...["users", "users/ana@pve", "groups", "roles", "roles/Livre", "tokens", "acl", "permissions", "realms"].map((path) => () => read(path)), () => createUser({ userid: "leo@pve", password: PASSWORD }), () => createToken({ userid: "ana@pve", name: "nova" })];
    for (const call of calls) {
      failure = "down";
      const down = await call();
      expect([down.status, down.json.error?.code], down.text).toEqual([502, "unreachable"]);
      failure = 403;
      const denied = await call();
      expect(denied.status, denied.text).toBe(403);
      expect(denied.json.error.message).toContain("privilege");
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a local connection takes no password and saves no token, and says so before writing", async () => {
    await start();
    addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
    Object.assign(proxmoxDeps, { which: () => true, isRoot: () => true, run: async () => ({ code: 0, stdout: "[]", stderr: "" }) });
    for (const [path, body, field] of [["users", { userid: "leo@pve", password: PASSWORD }, "password"], ["tokens", { userid: "ana@pve", name: "nova", save_connection: "x2" }, "save_connection"]] as const) {
      const reply = await fx.call("POST", `/api/v1/proxmox/no/access/${path}`, { body });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], reply.text).toEqual([422, "invalid_field", field]);
      expect(reply.json.error.message).toContain("local");
      expectHidden(reply);
    }
  });
});
