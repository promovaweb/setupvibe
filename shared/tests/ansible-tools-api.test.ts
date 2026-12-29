/**
 * HTTP API of Galaxy, the modules, the check and the templates (spec 0113,
 * AC-020 to AC-022). Every case looks for a secret in the answers, the
 * database, the log and the arguments of the processes.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { forgetModules } from "../ansible/modules";
import type { AnsibleCall } from "../ansible/run";
import { openApiDocument } from "../service/api/openapi";
import { ansibleDeps } from "../service/api/routes/ansible";
import { fixture, INLINE, KEY, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";
import { startApiFixture, until, type ApiFixture, type Reply } from "./fixtures/service-api";

const BASE = "/api/v1/ansible/projects";
const INFRA = `${BASE}/infra`;
const NEW_SECRET = "s3cr3t-value-7731";
const TOKEN = "tok3n-abcdefghijkl";
const MARK = "note-only-in-the-file";
const PLAYBOOK = "- name: Firewall\n  hosts: all\n  tasks:\n    - command: uptime\n      become: yes\n";
const REQUIREMENTS = `# ${MARK}\ncollections:\n  - name: ansible.posix\n    version: 2.1.0\n  - name: https://deployer:${TOKEN}@git.acme.dev/acme/tools.git\n    type: git\n`;

let fx: ApiFixture;
let lab: Lab;
let replies: string[] = [];
let install: (call: AnsibleCall) => Answer | undefined;
const collections: Record<string, Record<string, { version: string }>> = {};

/** A collection of the person, on the disk and in the answer of Ansible. */
function collection(name: string, version: string): void {
  const root = ".ansible/collections/ansible_collections";
  lab.write(`${root}/${name.replace(".", "/")}/MANIFEST.json`, JSON.stringify({ collection_info: { namespace: name.split(".")[0], name: name.split(".")[1], version } }));
  lab.write(`${root}/${name}-${version}.info/GALAXY.yml`, `name: ${name}\nserver: https://galaxy.ansible.com/api/\nversion: ${version}\n`);
  collections[lab.path(root)] = { ...collections[lab.path(root)], [name]: { version } };
}

function answers(call: AnsibleCall): Answer | undefined {
  const [program, ...args] = [call.argv[0]!.split("/").at(-1), ...call.argv.slice(1)];
  if (program === "git") return { code: 1 };
  if (program === "ansible-galaxy") {
    if (args[1] === "install") return install(call);
    return args[0] === "collection" ? { stdout: JSON.stringify(collections) } : { stdout: `# ${lab.path("infra/roles")}\n` };
  }
  if (program === "ansible-doc") {
    if (args[0] === "--list") return { stdout: { "ansible.builtin": fixture("doc-list-builtin.json"), "ansible.posix": fixture("doc-list-posix.json") }[args[2]!] ?? "{}" };
    const all = JSON.parse(fixture("doc-user.json"));
    const name = args.at(-1)!;
    return { stdout: JSON.stringify(all[name] ? { [name]: all[name] } : {}) };
  }
  if (program === "ansible-lint") {
    if (args.some((a) => a.startsWith("--fix"))) lab.write(join(call.cwd, "playbooks/a.yml").slice(lab.home.length + 1), `---\n${PLAYBOOK.replace("yes", "true")}`);
    return call.cwd === lab.path("infra") ? { code: 2, stdout: fixture("lint-findings.json") } : { stdout: fixture("lint-clean.json") };
  }
  return undefined;
}

const temporary = process.env.TMPDIR;

async function start(): Promise<void> {
  fx = await startApiFixture({ edition: "linux", executor: (argv, onLine) => lab.executor(argv, onLine) });
  lab = new Lab(fx.home);
  // The copy of the check goes in the folder of the lab, where the fake lint can write.
  mkdirSync(lab.path("tmp"));
  process.env.TMPDIR = lab.path("tmp");
  lab.write("env/bin/ansible-lint", "#!/bin/sh\n", 0o755);
  const plain = lab.deps.bind(lab);
  lab.deps = (extra) => plain({ env: { HOME: lab.home, PATH: "/usr/bin" }, which: (p) => (lab.missing ? null : p === "ansible-lint" ? lab.path("env/bin/ansible-lint") : `/usr/bin/${p}`), ...extra });
  for (const folder of Object.keys(collections)) delete collections[folder];
  replies = [];
  install = () => { collection("ansible.posix", "2.1.0"); return {}; };
  Object.assign(ansibleDeps, lab.deps());
  await lab.registered(KEY);
  lab.write("infra/requirements.yml", REQUIREMENTS);
  lab.write("infra/playbooks/a.yml", PLAYBOOK);
  lab.exec = answers;
  forgetModules();
  lab.calls.length = 0;
  lab.argvs.length = 0;
}

afterEach(async () => {
  if (temporary === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = temporary;
  forgetModules();
  for (const name of Object.keys(ansibleDeps)) delete (ansibleDeps as Record<string, unknown>)[name];
  lab?.close();
  await fx?.stop();
});

async function call(method: string, path: string, init: Parameters<ApiFixture["call"]>[2] = {}): Promise<Reply> {
  const reply = await fx.call(method, path, init);
  replies.push(reply.text);
  return reply;
}
const stored = () => JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all()]);
const count = () => (fx.db.query("SELECT COUNT(*) AS n FROM operations").get() as { n: number }).n;

function hidden(...values: string[]): void {
  const all = [...replies, stored(), fx.log(), lab.logs(), lab.received(), JSON.stringify(lab.argvs)].join("\n");
  for (const value of [SECRET, INLINE, KEY, TOKEN, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}

type Request = { command: string[]; args?: string[]; options?: Record<string, unknown> };
const submit = (body: Record<string, unknown>) => call("POST", "/api/v1/operations", { body });
async function plan(body: Request) {
  const request = { args: [], ...body, command: ["ansible", ...body.command] };
  const planned = await submit({ ...request, dry_run: true });
  expect([planned.status, planned.json.data?.status], planned.text).toEqual([201, "planned"]);
  return { request, id: planned.json.data.id as string, plan: planned.json.data.plan };
}
async function confirm({ request, id }: Awaited<ReturnType<typeof plan>>) {
  const started = await submit({ ...request, confirm: true, plan_id: id });
  expect(started.status, started.text).toBe(202);
  const at = started.json.data.id;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(at) as { status: string }).status !== "running", 10_000);
  return (await call("GET", `/api/v1/operations/${at}`)).json.data;
}
const infra = { project: "infra" };

describe("API reads", () => {
  // SPECSFY: AC-020
  test("AC-020 the reads bring roles, collections, modules, one module and the templates, without a secret and without writing in the project", async () => {
    await start();
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\nlog_path = ansible.log\n");
    collection("ansible.posix", "2.1.0");
    const before = lab.snapshot("infra");

    const galaxy = await call("GET", `${INFRA}/galaxy`);
    expect(galaxy.status, galaxy.text).toBe(200);
    expect(galaxy.json.data.collections).toContainEqual(expect.objectContaining({ name: "ansible.posix", version: "2.1.0", requested: true, locked: null }));
    expect(galaxy.json.data.roles.map((r: { name: string }) => r.name)).toContain("nginx");

    const found = await call("GET", `${INFRA}/modules?search=authorized&complete=true`);
    expect(found.status, found.text).toBe(200);
    expect(found.json.data).toMatchObject({ project: "infra", page: 1, perPage: 50, loading: false });
    expect(found.json.data.items[0]).toMatchObject({ name: "ansible.posix.authorized_key", collection: "ansible.posix" });
    const second = await call("GET", `${INFRA}/modules?page=2&limit=1&complete=true`);
    expect(second.json.data).toMatchObject({ page: 2, perPage: 1 });
    expect(second.json.data.items).toHaveLength(1);

    const module = await call("GET", `${INFRA}/module?module=ansible.builtin.user`);
    expect(module.status, module.text).toBe(200);
    expect(module.json.data).toMatchObject({ project: "infra", name: "ansible.builtin.user" });
    expect(module.json.data.options.find((o: { name: string }) => o.name === "name")).toMatchObject({ required: true });

    const templates = await call("GET", `${INFRA}/templates`);
    expect(templates.json.data.templates.map((t: { id: string }) => t.id)).toContain("vps-setup");
    const template = await call("GET", `${INFRA}/template?template=vps-setup`);
    expect(template.status, template.text).toBe(200);
    expect(template.json.data.template).toMatchObject({ id: "vps-setup", changesAccess: true });
    expect(template.json.data.template.secrets.map((s: { name: string }) => s.name)).toContain("vault_admin_password");

    // The log of ansible.cfg would be written in the project by any program of Ansible.
    for (const c of lab.calls) expect(c.env.ANSIBLE_LOG_PATH, c.argv.join(" ")).toBe("/dev/null");
    expect(lab.snapshot("infra")).toEqual(before);
    expect(count()).toBe(0);
    hidden(MARK);
  });

  // SPECSFY: AC-020
  test("AC-020 the first search answers with ansible.builtin and tells that the rest is loading", async () => {
    await start();
    collection("ansible.posix", "2.1.0");
    let open = () => {};
    const gate = new Promise<void>((resolve) => { open = resolve; });
    const exec = ansibleDeps.exec!;
    ansibleDeps.exec = async (c) => { if (c.argv.at(-1) === "ansible.posix") await gate; return exec(c); };
    const first = await call("GET", `${INFRA}/modules`);
    expect(first.json.data).toMatchObject({ loading: true });
    expect(new Set(first.json.data.items.map((m: { collection: string }) => m.collection))).toEqual(new Set(["ansible.builtin"]));
    open();
    let next = first;
    for (let i = 0; i < 100 && next.json.data.loading; i++) {
      await Bun.sleep(20);
      next = await call("GET", `${INFRA}/modules?search=authorized`);
    }
    expect(next.json.data).toMatchObject({ loading: false, items: [{ name: "ansible.posix.authorized_key" }] });
    hidden();
  });

  // SPECSFY: AC-020
  test("AC-020 OpenAPI describes each new route and operation with an example", async () => {
    await start();
    const doc = (await call("GET", "/api/v1/openapi.json")).json;
    for (const name of ["galaxy", "modules", "module", "templates", "template"]) {
      const op = doc.paths[`${BASE}/{project}/${name}`]?.get;
      expect(op, name).toBeDefined();
      expect(op.tags, name).toEqual(["ansible"]);
      expect(op.description.length, name).toBeGreaterThan(op.summary.length);
      expect(op.responses["200"].content["application/json"].example, name).toBeDefined();
    }
    const examples = Object.values(doc.paths["/api/v1/operations"].post.requestBody.content["application/json"].examples) as Array<{ value: { command: string[] } }>;
    const commands = examples.map((e) => e.value.command.join(" "));
    for (const name of ["galaxy install", "galaxy upgrade", "galaxy remove", "lint run", "lint fix", "template apply"]) expect(commands, name).toContain(`ansible ${name}`);
    expect(openApiDocument("windows").paths[`${BASE}/{project}/galaxy`]).toBeUndefined();
  });
});

describe("API actions", () => {
  // SPECSFY: AC-021
  test("AC-021 install, upgrade and remove run after the plan, tied to its digest, and keep only the name of the requirements file", async () => {
    await start();
    const planned = await plan({ command: ["galaxy", "install"], options: infra });
    expect(planned.plan).toMatchObject({ preview: true, data: { dryRun: true, action: "install", unchanged: false } });
    expect(planned.plan.data.items[0]).toMatchObject({ name: "ansible.posix", file: "requirements.yml", action: "install" });
    expect(lab.calls.some((c) => c.argv[2] === "install")).toBe(false);

    const done = await confirm(planned);
    expect(done).toMatchObject({ status: "succeeded", result: { ok: true, data: { ok: true, added: [{ kind: "collection", name: "ansible.posix", version: "2.1.0" }] } } });
    expect(lab.argvs.at(-1)).toContain(planned.plan.data.digest);

    install = () => ({});
    expect((await confirm(await plan({ command: ["galaxy", "upgrade"], options: infra }))).status).toBe("succeeded");
    expect(lab.calls.find((c) => c.argv.includes("--upgrade"))).toBeDefined();

    const removal = await plan({ command: ["galaxy", "remove"], args: ["ansible.posix"], options: { ...infra, kind: "collection" } });
    expect(removal.plan.data.paths[0]).toBe(lab.path(".ansible/collections/ansible_collections/ansible/posix"));
    expect(existsSync(removal.plan.data.paths[0])).toBe(true);
    expect((await confirm(removal)).status).toBe("succeeded");
    expect(existsSync(removal.plan.data.paths[0])).toBe(false);

    expect(stored()).toContain("requirements.yml");
    hidden(MARK);
  });

  // SPECSFY: AC-021
  test("AC-021 the check, the correction and a template go through the operations", async () => {
    await start();
    const check = await confirm(await plan({ command: ["lint", "run"], options: infra }));
    // A finding is a result, not a failure of the operation.
    expect(check).toMatchObject({ status: "succeeded", exit_code: 0, result: { ok: true, data: { ok: false } } });
    expect(check.result.data.totals.total).toBeGreaterThan(0);

    const fix = await plan({ command: ["lint", "fix"], options: infra });
    expect(fix.plan.data).toMatchObject({ dryRun: true, unchanged: false, changes: [{ path: "playbooks/a.yml" }] });
    expect(lab.read("infra/playbooks/a.yml")).toBe(PLAYBOOK);
    expect(await confirm(fix)).toMatchObject({ status: "succeeded", result: { data: { written: ["playbooks/a.yml"] } } });
    expect(lab.read("infra/playbooks/a.yml")).toContain("become: true");

    const template = await plan({ command: ["template", "apply"], args: ["server-check"], options: { ...infra, env: "producao", hosts: "web", var: ["disk_warn_percent=70", 'certificate_paths=["/etc/ssl/a.pem"]'] } });
    expect(template.plan.data).toMatchObject({ dryRun: true, file: "playbooks/server-check.yml", target: { name: "web" } });
    expect(existsSync(lab.path("infra/playbooks/server-check.yml"))).toBe(false);
    expect((await confirm(template)).status).toBe("succeeded");
    expect(lab.read("infra/playbooks/server-check.yml")).toContain("disk_warn_percent: 70");
    hidden();
  });

  // SPECSFY: AC-021
  test("AC-021 what changed after the plan is refused, and a failure of Ansible is a failed operation with its cause", async () => {
    await start();
    const old = await plan({ command: ["galaxy", "install"], options: infra });
    lab.write("infra/requirements.yml", "collections:\n  - community.general\n");
    const refused = await confirm(old);
    expect(refused).toMatchObject({ status: "failed", exit_code: 3 });
    expect(refused.result.error.message).toContain("changed");
    expect(lab.calls.some((c) => c.argv[2] === "install")).toBe(false);

    const template = await plan({ command: ["template", "apply"], args: ["server-check"], options: { ...infra, hosts: "web" } });
    lab.write("infra/playbooks/server-check.yml", "mine\n");
    expect((await confirm(template)).status).toBe("failed");
    expect(lab.read("infra/playbooks/server-check.yml")).toBe("mine\n");

    install = () => ({ code: 1, stderr: `[ERROR]: Failed to clone https://deployer:${TOKEN}@git.acme.dev/x.git: Could not connect to server\n` });
    const offline = await confirm(await plan({ command: ["galaxy", "install"], options: infra }));
    expect(offline).toMatchObject({ status: "failed", exit_code: 5, result: { ok: false, data: { ok: false, failure: { reason: "offline" } } } });
    expect(offline.result.error.message).toContain("Could not connect");
    hidden();
  });
});

describe("API refusals", () => {
  // SPECSFY: AC-022
  test("AC-022 an unknown project, module or template answers 404 with the cause, and a page above 200 answers 400", async () => {
    await start();
    for (const [path, cause] of [
      [`${BASE}/nada/galaxy`, "nada"], [`${BASE}/nada/modules`, "nada"], [`${BASE}/nada/module?module=ansible.builtin.user`, "nada"], [`${BASE}/nada/templates`, "nada"], [`${BASE}/nada/template?template=vps-setup`, "nada"],
      [`${INFRA}/module?module=ansible.builtin.nothing`, "no module \"nothing\""], [`${INFRA}/template?template=nothing`, "vps-setup"],
    ] as const) {
      const reply = await call("GET", path);
      expect([reply.status, reply.json.error.code], path).toEqual([404, "not_found"]);
      expect(reply.json.error.message, path).toContain(cause);
    }
    for (const [query, field] of [["modules?limit=201", "limit"], ["modules?limit=0", "limit"], ["modules?page=0", "page"], ["module?module=user", "module"]] as const) {
      const reply = await call("GET", `${INFRA}/${query}`);
      expect([reply.status, reply.json.error.code, reply.json.error.details?.field], query).toEqual([400, "invalid_argument", field]);
    }
    // Without a required parameter, the refusal is the one of every route.
    for (const name of ["module", "template"]) expect((await call("GET", `${INFRA}/${name}`)).status, name).toBe(400);
    expect((await call("GET", `${INFRA}/modules?limit=200`)).status).toBe(200);
    lab.missing = true;
    forgetModules();
    const missing = await call("GET", `${INFRA}/modules`);
    expect([missing.status, missing.json.error.code]).toEqual([503, "ansible_missing"]);
    hidden();
  });

  // SPECSFY: AC-022
  test("AC-022 a secret in the variables of a template, and a name to install, are refused before the operation is stored", async () => {
    await start();
    const apply = (entry: string) => ({ command: ["ansible", "template", "apply"], args: ["team-access"], options: { ...infra, hosts: "web", var: [entry] } });
    for (const body of [
      apply(`db_password=${NEW_SECRET}`), apply(`admin_user=${SECRET}`), apply(`team_users=[{"name":"ana","password":"${NEW_SECRET}"}]`),
      apply(`team_users=[{"name":"ana","keys":["-----BEGIN OPENSSH PRIVATE KEY-----${NEW_SECRET}"]}]`), apply(`team_users=PuTTY-User-Key-File-3: ${NEW_SECRET}`),
      { command: ["ansible", "galaxy", "install"], args: [`https://u:${NEW_SECRET}@acme.dev/x.git`], options: infra },
      { command: ["ansible", "template", "apply"], args: ["server-check"], options: { ...infra, file: "../out.yml" } },
    ]) {
      const reply = await submit({ ...body, dry_run: true });
      expect([reply.status, reply.json.error?.code], reply.text).toEqual([400, "invalid_argument"]);
    }
    expect(count()).toBe(0);
    expect(lab.argvs).toEqual([]);
    hidden(NEW_SECRET);
  });
});
