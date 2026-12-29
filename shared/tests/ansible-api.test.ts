/**
 * HTTP API of the Ansible projects: the reads, the operations, the routes that
 * take a value, a key or a phrase, the OpenAPI document and the refusals (spec
 * 0109, AC-018 to AC-020). Every case looks for the values in all that the
 * service answered, stored and logged.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { removeCredential } from "../core/config/credentials";
import { environmentKey, keyCredentialName, vaultDecrypt } from "../ansible/run";
import { readYamlVariables } from "../ansible/source-yaml";
import type { EditionId } from "../core/app/edition";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { ansibleDeps } from "../service/api/routes/ansible";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { startApiFixture, until, type ApiFixture, type Reply } from "./fixtures/service-api";

const BASE = "/api/v1/ansible/projects";
const INFRA = `${BASE}/infra`;
const ENV = "infra/inventory/producao";
const VAULT = `${ENV}/group_vars/all/vault.yml`;
const NEW = "n3w-value-7777";
const PHRASE = "a long phrase of the test";
const CREDENTIAL = keyCredentialName("infra", "producao");
const target = { project: "infra", env: "producao" };

let fx: ApiFixture;
let lab: Lab;
let replies: string[] = [];

/** The service with the project of the lab registered in its own database. */
async function start(options: { edition?: EditionId; key?: string | null } = {}): Promise<void> {
  // The executor of the operations runs the same command, in this process.
  fx = await startApiFixture({ edition: options.edition ?? "linux", executor: (...input) => lab.executor(...input) });
  lab = new Lab(fx.home);
  replies = [];
  Object.assign(ansibleDeps, lab.deps());
  await lab.registered(options.key === undefined ? KEY : options.key);
}

afterEach(async () => {
  for (const name of Object.keys(ansibleDeps)) delete (ansibleDeps as Record<string, unknown>)[name];
  lab?.close();
  await fx?.stop();
});

async function call(method: string, path: string, init: Parameters<ApiFixture["call"]>[2] = {}): Promise<Reply> {
  const reply = await fx.call(method, path, init);
  replies.push(reply.text);
  return reply;
}
/** Everything the service answered, stored and logged, and what Ansible received besides the input of its vault. */
function hidden(...values: string[]): void {
  const stored = JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all(), fx.db.query("SELECT * FROM ansible_projects").all(), fx.db.query("SELECT * FROM ansible_runs").all()]);
  const all = [...replies, stored, fx.log(), lab.logs(), lab.received(), JSON.stringify(lab.argvs)].join("\n");
  for (const value of [SECRET, INLINE, KEY, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}
const operations = () => (fx.db.query("SELECT COUNT(*) AS n FROM operations").get() as { n: number }).n;
const opened = (file = VAULT, key = KEY) => Object.fromEntries(readYamlVariables(vaultDecrypt(lab.read(file), key)!, file).map((v) => [v.name, v.value]));
/** Dates of the reads change with each one. */
const undated = (data: unknown) => JSON.parse(JSON.stringify(data, (name, value) => (name === "readAt" ? null : value)));

type Body = { command: string[]; args?: string[]; options?: Record<string, unknown> };
const submit = (body: Record<string, unknown>) => call("POST", "/api/v1/operations", { body });
/** Plans one operation, runs it and returns the plan and the operation at its end. */
async function operate({ command, args, options }: Body) {
  const body = { command: ["ansible", ...command], ...(args ? { args } : {}), ...(options ? { options } : {}) };
  const planned = await submit({ ...body, dry_run: true });
  expect([planned.status, planned.json.data?.status], planned.text).toEqual([201, "planned"]);
  const before = lab.snapshot("infra");
  const run = await submit({ ...body, confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(run.json.data.id) as { status: string }).status !== "running", 10_000);
  return { plan: planned.json.data.plan, before, op: (await call("GET", `/api/v1/operations/${run.json.data.id}`)).json.data };
}
/** Answer of a module for every machine asked. */
const answers = (stdout: string, code = 0) => { lab.exec = (c) => (c.argv[0]!.endsWith("/ansible") ? { stdout, code } : undefined); };
function ping(): string {
  const json = JSON.parse(fixture("ping.json"));
  const recorded = json.plays[0].tasks[0].hosts;
  json.plays[0].tasks[0].hosts = { "web-01": recorded["ok-01"], "db-01": { ...recorded["down-01"], msg: `Failed to connect with ${SECRET}` } };
  return JSON.stringify(json);
}

/** Each read with the command that answers the same. */
const READS: Array<[string, string, string[], Record<string, string>]> = [
  ["", "project list", [], {}],
  ["/infra", "project show", ["infra"], {}],
  ["/infra/inventory?env=producao", "inventory show", ["infra"], { env: "producao" }],
  ["/infra/host?host=web-01&env=producao", "host show", ["web-01"], target],
  ["/infra/secrets?env=producao", "secret list", [], target],
  ["/infra/secrets/scan", "secret scan", ["infra"], {}],
  ["/infra/keys", "key list", ["infra"], {}],
  ["/infra/doctor", "doctor", ["infra"], {}],
];

describe("reads", () => {
  // SPECSFY: AC-018
  test("AC-018 each route brings the data of its command, with no value of a secret", async () => {
    await start();
    for (const [path, command, args, options] of READS) {
      const reply = await call("GET", `${BASE}${path}`);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(undated(reply.json.data), path).toEqual(undated((await lab.run(command, args, options)).data));
    }
    const inventory = (await call("GET", `${INFRA}/inventory`)).json.data;
    expect(inventory.hosts.map((h: { name: string }) => h.name)).toEqual(["db-01", "web-01", "web-02"]);
    expect(inventory.secrets.map((s: { name: string }) => s.name)).toContain("vault_db_password");
    hidden();
  });

  // SPECSFY: AC-018
  test("AC-018 the filters choose the environment, the group and the machine, and a problem of the doctor is an answer", async () => {
    await start({ key: null });
    lab.write("infra/inventory/teste/hosts.yml", "all:\n  hosts:\n    test-01:\n");
    expect((await call("GET", `${INFRA}/inventory?env=teste`)).json.data).toMatchObject({ environment: "teste" });
    const both = await call("GET", `${INFRA}/inventory`);
    expect([both.status, both.json.error.code]).toEqual([400, "invalid_argument"]);
    const doctor = await call("GET", `${INFRA}/doctor`);
    expect(doctor.status).toBe(200);
    expect(doctor.json.data.checks.find((c: { id: string }) => c.id === "key:producao")).toMatchObject({ status: "warn" });
    expect((await call("GET", `${INFRA}/keys`)).json.data.keys.find((k: { environment: string }) => k.environment === "producao")).toMatchObject({ state: "missing", stored: false });
    const listed = await call("GET", `${INFRA}/secrets?env=producao&group=web`);
    expect(listed.status, listed.text).toBe(200);
    expect(listed.json.data).toEqual((await lab.run("secret list", [], { ...target, group: "web" })).data);
    expect((await call("GET", `${INFRA}/host?env=producao`)).json.error).toMatchObject({ code: "usage", details: { field: "host" } });
    hidden();
  });

  // SPECSFY: AC-018
  test("AC-018 the OpenAPI document has the routes and their fields, only in the editions with the service", async () => {
    await start();
    const { paths } = (await call("GET", "/api/v1/openapi.json")).json;
    const at = `${BASE}/{project}`;
    for (const path of [BASE, at, `${at}/inventory`, `${at}/host`, `${at}/secrets`, `${at}/secrets/scan`, `${at}/keys`, `${at}/doctor`]) {
      expect(paths[path]?.get?.tags, path).toEqual(["ansible"]);
      expect(Object.keys(paths[path].get.responses["200"].content["application/json"].schema.properties.data.properties).length, path).toBeGreaterThan(0);
    }
    const named = (path: string) => paths[path].get.parameters.map((p: { name: string }) => p.name);
    expect(named(`${at}/host`)).toEqual(["project", "host", "env"]);
    expect(named(`${at}/secrets`)).toEqual(["project", "env", "group", "host"]);
    const body = (path: string, method: string) => paths[path][method].requestBody.content["application/json"].schema.properties;
    expect(body(`${at}/secrets/{name}`, "put").value.writeOnly).toBe(true);
    expect(body(`${at}/keys/{environment}`, "put").key.writeOnly).toBe(true);
    for (const verb of ["export", "import"]) expect(Object.keys(body(`${at}/keys/{environment}/${verb}`, "post"))).toEqual(expect.arrayContaining(["path", "passphrase", "dry_run"]));
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) expect(openApiDocument(edition).paths[BASE], edition).toBeDefined();
    expect(openApiDocument("windows").paths[BASE]).toBeUndefined();
  });
});

describe("writes", () => {
  // SPECSFY: AC-019
  test("AC-019 project, machine, group and variable go through the queue with plan, progress and result", async () => {
    await start();
    const steps: Array<[Body, () => boolean]> = [
      [{ command: ["host", "add"], args: ["web-03"], options: { ...target, address: "10.0.0.13", group: ["web", "db"] } }, () => lab.read(`${ENV}/hosts.yml`).match(/web-03:/g)?.length === 2],
      [{ command: ["host", "set"], args: ["web-03"], options: { ...target, port: 2200, "remove-group": ["db"] } }, () => lab.read(`${ENV}/hosts.yml`).includes("2200")],
      [{ command: ["host", "remove"], args: ["web-03"], options: target }, () => !lab.read(`${ENV}/hosts.yml`).includes("web-03")],
      [{ command: ["group", "add"], args: ["cache"], options: target }, () => lab.read(`${ENV}/hosts.yml`).includes("cache:")],
      [{ command: ["group", "remove"], args: ["cache"], options: target }, () => !lab.read(`${ENV}/hosts.yml`).includes("cache:")],
      [{ command: ["var", "set"], args: ["ansible_ssh_common_args", "-o ConnectTimeout=5"], options: { ...target, group: "web" } }, () => lab.read(`${ENV}/group_vars/web/vars.yml`).includes("-o ConnectTimeout=5")],
      [{ command: ["var", "remove"], args: ["ansible_ssh_common_args"], options: { ...target, group: "web" } }, () => !lab.read(`${ENV}/group_vars/web/vars.yml`).includes("ConnectTimeout")],
    ];
    for (const [body, done] of steps) {
      const { plan, before, op } = await operate(body);
      const label = body.command.join(" ");
      expect(plan, label).toMatchObject({ preview: true, data: { dryRun: true, project: "infra", environment: "producao" } });
      expect(plan.data.files.length, label).toBeGreaterThan(0);
      expect(before, label).not.toEqual(lab.snapshot("infra"));
      expect(op, label).toMatchObject({ status: "succeeded", result: { ok: true, data: { changed: true, digest: plan.data.digest } } });
      expect(op.events.map((e: { event: { status: string } }) => e.event.status), label).toEqual(["start", "ok"]);
      expect(done(), label).toBe(true);
    }
    const added = await operate({ command: ["project", "init"], args: [lab.path("my new project")], options: { name: "outro", env: ["um", "dois"] } });
    expect(added.op).toMatchObject({ status: "succeeded", result: { data: { project: { name: "outro", environments: [{ name: "dois" }, { name: "um" }] } } } });
    expect((await operate({ command: ["project", "remove"], args: ["outro"] })).op.result.data).toMatchObject({ removed: true });
    expect((await operate({ command: ["project", "add"], args: [lab.path("my new project")], options: { name: "de-volta" } })).op.status).toBe("succeeded");
    expect((await call("GET", BASE)).json.data.projects.map((p: { name: string }) => p.name)).toEqual(["de-volta", "infra"]);
    hidden();
  });

  // SPECSFY: AC-019
  test("AC-019 generating, protecting and removing a secret, the connection test and the facts are operations without a value", async () => {
    await start();
    const generated = await operate({ command: ["secret", "generate"], args: ["redis_password"], options: { ...target, length: 40 } });
    expect(generated.op).toMatchObject({ status: "succeeded", result: { data: { name: "redis_password", length: 40, changed: true } } });
    const value = opened().vault_redis_password as string;
    expect(value).toMatch(/^[A-Za-z0-9]{40}$/);
    expect((await operate({ command: ["secret", "protect"], args: ["copy_open"], options: { ...target, file: `inventory/producao/group_vars/all/vars.yml` } })).op.status).toBe("succeeded");
    expect(opened().vault_copy_open).toBe(SECRET);
    expect((await operate({ command: ["secret", "remove"], args: ["redis_password"], options: target })).op.status).toBe("succeeded");
    expect(opened()).not.toHaveProperty("vault_redis_password");
    answers(ping(), 4);
    const pinged = await operate({ command: ["ping"], options: target });
    expect(pinged.plan).toMatchObject({ preview: false });
    expect(pinged.op).toMatchObject({ status: "failed", exit_code: 5, result: { data: { reached: 1, failed: 1, hosts: [{ host: "db-01", status: "down" }, { host: "web-01", status: "reached" }] } } });
    answers(fixture("facts.json"));
    expect((await operate({ command: ["facts"], args: ["web-01"], options: target })).op).toMatchObject({ status: "succeeded", result: { data: { facts: { host: "web-01", system: "Debian" } } } });
    hidden(value);
  });

  // SPECSFY: AC-019
  test("AC-019 the value of a secret goes in by its own route, with a session, only to the encrypted file", async () => {
    await start();
    const at = `${INFRA}/secrets/api_password`;
    const plan = await call("PUT", at, { body: { env: "producao", dry_run: true } });
    expect([plan.status, plan.json.data.dryRun], plan.text).toEqual([200, true]);
    expect(opened()).toEqual({ vault_db_password: SECRET });
    const done = await call("PUT", at, { body: { value: NEW, env: "producao", expect: plan.json.data.digest } });
    expect(done.status, done.text).toBe(200);
    expect(done.json.data).toMatchObject({ project: "infra", environment: "producao", name: "api_password", changed: true });
    expect(opened()).toEqual({ vault_db_password: SECRET, vault_api_password: NEW });
    const changed = await call("PUT", `${INFRA}/secrets/db_password`, { body: { value: `${NEW}-2`, env: "producao" } });
    expect(changed.status, changed.text).toBe(200);
    expect(opened().vault_db_password).toBe(`${NEW}-2`);
    expect(Object.values(lab.snapshot("infra")).join("\n")).not.toContain(NEW);
    // The same record as the command, and no operation.
    expect(Object.keys(lab.snapshot(".setupvibe/logs")).filter((f) => f.includes("ansible-secret-set"))).toHaveLength(2);
    expect(operations()).toBe(0);
    const byKey = await call("PUT", at, { auth: "key", body: { value: "other-value-8888" } });
    expect([byKey.status, byKey.json.error.code]).toEqual([403, "session_required"]);
    expect(opened().vault_api_password).toBe(NEW);
    hidden(NEW, "other-value-8888");
  });

  // SPECSFY: AC-019
  test("AC-019 the key and the phrase have routes of their own, with a session, and no answer brings them", async () => {
    await start();
    const at = `${INFRA}/keys/producao`;
    const file = lab.path("producao.svkey");
    const wrong = await call("PUT", at, { body: { key: "not-the-key-9999" } });
    expect([wrong.status, wrong.json.error.code]).toEqual([409, "credentials"]);
    expect((await call("POST", `${at}/export`, { body: { path: file, dry_run: true } })).json.data).toMatchObject({ dryRun: true, path: file });
    expect(existsSync(file)).toBe(false);
    const exported = await call("POST", `${at}/export`, { body: { path: file, passphrase: PHRASE } });
    expect(exported.status, exported.text).toBe(201);
    expect(Object.keys(exported.json.data).sort()).toEqual(["environment", "exportedAt", "log", "path", "project"]);
    const content = JSON.parse(readFileSync(file, "utf8")).content;
    removeCredential(CREDENTIAL);
    const refused = await call("POST", `${at}/import`, { body: { path: file, passphrase: "not the phrase at all" } });
    expect([refused.status, refused.json.error.code]).toEqual([409, "credentials"]);
    expect((await call("POST", `${at}/import`, { body: { path: file, passphrase: PHRASE } })).json.data).toMatchObject({ environment: "producao", changed: true, encryptedFiles: 2 });
    expect(environmentKey("infra", "producao")).toBe(KEY);
    removeCredential(CREDENTIAL);
    expect((await call("PUT", at, { body: { key: KEY, dry_run: true } })).json.data).toMatchObject({ dryRun: true, changed: true });
    expect(environmentKey("infra", "producao")).toBeUndefined();
    expect((await call("PUT", at, { body: { key: KEY } })).json.data).toMatchObject({ changed: true });
    expect(environmentKey("infra", "producao")).toBe(KEY);
    for (const [method, path, body] of [["PUT", at, { key: KEY }], ["POST", `${at}/export`, { path: lab.path("x"), passphrase: PHRASE }], ["POST", `${at}/import`, { path: file, passphrase: PHRASE }]] as const) {
      const reply = await call(method, path, { auth: "key", body });
      expect([reply.status, reply.json.error.code], path).toEqual([403, "session_required"]);
    }
    // The rule of the Git repository is the one of the command.
    lab.write("repo/.git/HEAD", "ref: refs/heads/main\n");
    const inRepo = { path: lab.path("repo/k.svkey"), passphrase: PHRASE };
    const repo = await call("POST", `${at}/export`, { body: inRepo });
    expect([repo.status, repo.json.error.code, repo.json.error.details.reason]).toEqual([400, "invalid_argument", "in-repo"]);
    expect((await call("POST", `${at}/export`, { body: { ...inRepo, allow_in_repo: true } })).status).toBe(201);
    expect(operations()).toBe(0);
    hidden(PHRASE, "not-the-key-9999", "not the phrase at all", content.data ?? JSON.stringify(content));
  });

  // SPECSFY: AC-019
  test("AC-019 changing and removing a key are operations that take the name of the environment", async () => {
    await start();
    const body = { command: ["ansible", "key", "rotate"], options: { project: "infra", env: "producao" } as Record<string, string> };
    const plan = await submit({ ...body, dry_run: true });
    expect(plan.json.data.plan.data.notes.join(" ")).toContain("ansible key export");
    for (const name of [undefined, "teste"]) {
      const reply = await submit({ ...body, options: { ...body.options, ...(name ? { "confirm-name": name } : {}) }, confirm: true, plan_id: plan.json.data.id });
      expect([reply.status, reply.json.error.code, reply.json.error.details.option], name).toEqual([400, "invalid_argument", "--confirm-name"]);
    }
    expect(environmentKey("infra", "producao")).toBe(KEY);
    expect((await operate({ command: ["key", "rotate"], options: { ...target, "confirm-name": "producao" } })).op).toMatchObject({ status: "succeeded", result: { data: { rotated: true } } });
    const fresh = environmentKey("infra", "producao")!;
    expect(fresh).not.toBe(KEY);
    expect((await operate({ command: ["key", "remove"], options: { ...target, "confirm-name": "producao" } })).op.result.data).toMatchObject({ removed: true });
    expect(environmentKey("infra", "producao")).toBeUndefined();
    lab.write("infra/inventory/teste/hosts.yml", "all:\n  hosts:\n    test-01:\n");
    expect((await operate({ command: ["key", "generate"], options: { project: "infra", env: "teste" } })).op.result.data).toMatchObject({ generated: true });
    hidden(fresh, environmentKey("infra", "teste")!);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-020
  test("AC-020 a read without a session answers 401, and an unknown project, environment or machine 404", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await call("GET", `${BASE}${path}`, { auth: "none" });
      expect([reply.status, reply.json.error.code], path).toEqual([401, "session_required"]);
    }
    for (const path of ["/nada", "/nada/inventory", "/nada/keys", "/infra/inventory?env=nada", "/infra/host?host=nada", "/infra/secrets?env=nada"]) {
      const reply = await call("GET", `${BASE}${path}`);
      expect([reply.status, reply.json.error.code], path).toEqual([404, "not_found"]);
    }
    expect((await call("PUT", `${BASE}/nada/secrets/x`, { body: { value: NEW } })).status).toBe(404);
    hidden(NEW);
  });

  // SPECSFY: AC-020
  test("AC-020 an operation with a value, a key or a phrase answers 400 before it is stored, and does not repeat it", async () => {
    await start();
    const before = lab.snapshot("infra");
    const refused: Array<[string[], string[], Record<string, unknown>]> = [
      [["secret", "set"], ["db_password", NEW], target],
      [["secret", "set"], ["db_password"], { ...target, "value-stdin": true }],
      [["secret", "generate"], ["other", NEW], target],
      [["secret", "generate"], ["other"], { ...target, value: NEW }],
      [["secret", "show"], ["db_password"], { ...target, reveal: true }],
      [["key", "set"], [], { ...target, key: KEY }],
      [["key", "export"], [], { ...target, out: "/tmp/k", passphrase: PHRASE }],
      [["key", "import"], ["/tmp/k"], { ...target, passphrase: PHRASE }],
      [["key", "generate"], [], { ...target, key: NEW }],
      [["var", "set"], ["db_password", NEW], target],
      [["var", "set"], ["motd", `x ${SECRET}`], target],
      [["var", "set"], ["motd", KEY], target],
      [["var", "set"], ["database", `postgres://u:${NEW}@db/x`], target],
      [["var", "set"], ["motd"], { ...target, value: NEW }],
      [["host", "set"], ["web-01"], { ...target, user: SECRET }],
    ];
    for (const [command, args, options] of refused) {
      const reply = await submit({ command: ["ansible", ...command], args, options, dry_run: true });
      expect([reply.status, reply.json.error?.code], `${command.join(" ")} ${args.length} ${reply.text}`).toEqual([400, "invalid_argument"]);
    }
    expect((await submit({ command: ["ansible", "secret", "set"], args: ["db_password"], dry_run: true })).json.error.message).toContain("PUT /api/v1/ansible/projects/:project/secrets/:name");
    expect((await submit({ command: ["ansible", "key", "client"], dry_run: true })).status).toBe(403);
    expect(operations()).toBe(0);
    expect(lab.argvs).toEqual([]);
    expect(lab.snapshot("infra")).toEqual(before);
    hidden(NEW, PHRASE);
  });

  // SPECSFY: AC-020
  test("AC-020 a path outside the project, a relative folder and a wrong body answer 400", async () => {
    await start();
    for (const file of ["../secrets.yml", "/etc/passwd", "inventory/../../x.yml"]) {
      const reply = await submit({ command: ["ansible", "secret", "protect"], args: ["x"], options: { ...target, file }, dry_run: true });
      expect([reply.status, reply.json.error.code, reply.json.error.details.option], file).toEqual([400, "invalid_argument", "--file"]);
    }
    for (const verb of ["add", "init"]) {
      const reply = await submit({ command: ["ansible", "project", verb], args: ["infra"], dry_run: true });
      expect([reply.status, reply.json.error.code], verb).toEqual([400, "invalid_argument"]);
    }
    for (const verb of ["export", "import"]) {
      const reply = await call("POST", `${INFRA}/keys/producao/${verb}`, { body: { path: "k.svkey", passphrase: PHRASE } });
      expect([reply.status, reply.json.error.code, reply.json.error.details.field], verb).toEqual([400, "invalid_argument", "path"]);
    }
    for (const [body, field] of [[{ value: [NEW] }, "value"], [{ [NEW]: 1, value: "x" }, "body"], [{}, "value"], [{ value: " " }, "value"], [{ value: NEW, group: "web", host: "web-01" }, "group"]] as const) {
      const reply = await call("PUT", `${INFRA}/secrets/x`, { body });
      expect([reply.status, reply.json.error.code, reply.json.error.details.field], JSON.stringify(body)).toEqual([400, "invalid_argument", field]);
    }
    const short = await call("POST", `${INFRA}/keys/producao/export`, { body: { path: lab.path("k"), passphrase: "tiny-one" } });
    expect([short.status, short.json.error.details.field]).toEqual([400, "passphrase"]);
    expect(operations()).toBe(0);
    hidden(NEW, PHRASE, "tiny-one");
  });

  // SPECSFY: AC-020
  test("AC-020 without Ansible, what needs it answers the reason and the command that installs it", async () => {
    await start();
    lab.missing = true;
    for (const [method, path, body] of [["GET", `${INFRA}/inventory`], ["GET", `${INFRA}/host?host=web-01`], ["PUT", `${INFRA}/secrets/x`, { value: NEW }]] as const) {
      const reply = await call(method, path, body ? { body } : {});
      expect([reply.status, reply.json.error.code], path).toEqual([503, "ansible_missing"]);
      expect(reply.json.error.message).toContain("not installed");
      expect(reply.json.error.details.install).toContain("ansible");
    }
    const doctor = await call("GET", `${INFRA}/doctor`);
    expect(doctor.json.data.checks[0]).toMatchObject({ id: "ansible", status: "fail" });
    expect((await call("GET", `${INFRA}/keys`)).status).toBe(200);
    hidden(NEW);
  });

  // SPECSFY: AC-020
  test("AC-020 the operations of Ansible exist only in the editions with the service", () => {
    const commands = operationCatalog("linux").filter((e) => e.path[0] === "ansible").map((e) => e.path.slice(1).join(" "));
    expect(commands.sort()).toEqual(["adhoc", "facts", "galaxy install", "galaxy remove", "galaxy upgrade", "group add", "group remove", "host add", "host remove", "host set", "key generate", "key remove", "key rotate", "lint fix", "lint run", "ping", "playbook cancel", "playbook retry", "playbook run", "playbook simulate", "playbook syntax", "project add", "project init", "project remove", "secret generate", "secret protect", "secret remove", "template apply", "var remove", "var set"]);
    for (const edition of ["remote", "omarchy", "server"] as const) expect(operationCatalog(edition).filter((e) => e.path[0] === "ansible"), edition).toHaveLength(commands.length);
    for (const edition of ["macos", "wsl", "windows"] as const) expect(operationCatalog(edition), edition).toEqual([]);
  });
});
