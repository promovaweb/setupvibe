/**
 * Changes of the access control of Proxmox: users, groups, roles, tokens and
 * permissions, the two secrets and the protection of the access in use,
 * through the commands and the real parser, over a fake API (spec 0101, AC-005
 * to AC-011).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { getCredential, listCredentials } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, getConnection, removeConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const PASSWORD = "Hunter2 &+secret";
const SECRET = "11111111-2222-3333-4444-555555555555";
const EXPIRE = Date.UTC(2027, 11, 31) / 1000;
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

function cluster() {
  const self = {
    users: [
      { userid: "root@pam", enable: 1, expire: 0, groups: "admins", tokens: [{ tokenid: "setupvibe", privsep: 0, expire: 0 }] },
      { userid: "ana@pve", enable: 1, expire: 0, email: "ana@example.com", groups: "ops", tokens: [{ tokenid: "ci", privsep: 1, comment: "Pipeline" }, { tokenid: "full", privsep: 0 }] },
      { userid: "rui@pam", enable: 1, groups: "" },
    ] as Array<Record<string, any>>,
    groups: [{ groupid: "ops", comment: "Old", users: "ana@pve" }, { groupid: "admins", users: "root@pam" }] as Array<Record<string, any>>,
    roles: [
      { roleid: "PVEVMUser", privs: "VM.Audit,VM.Console,VM.PowerMgmt", special: 1 },
      { roleid: "Administrator", privs: "Permissions.Modify,Sys.Audit,VM.Audit,VM.Console,VM.PowerMgmt", special: 1 },
      { roleid: "Operador", privs: "VM.Audit,VM.PowerMgmt", special: 0 },
      { roleid: "Livre", privs: "VM.Audit", special: 0 },
    ] as Array<Record<string, any>>,
    acl: [
      { path: "/vms", type: "group", ugid: "ops", roleid: "Operador", propagate: 1 },
      { path: "/vms/100", type: "user", ugid: "ana@pve", roleid: "PVEVMUser", propagate: 1 },
      { path: "/vms/200", type: "token", ugid: "ana@pve!ci", roleid: "PVEVMUser", propagate: 1 },
      { path: "/", type: "token", ugid: "root@pam!setupvibe", roleid: "Administrator", propagate: 1 },
      { path: "/", type: "user", ugid: "root@pam", roleid: "Administrator", propagate: 1 },
      { path: "/", type: "group", ugid: "admins", roleid: "Administrator", propagate: 1 },
    ] as Array<Record<string, any>>,
    /** Whether the token has Sys.Audit on /access, and sees every permission. */
    audit: true,
    created: { "full-tokenid": "ana@pve!setupvibe", value: SECRET, info: { privsep: 1 } } as Record<string, any>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string>; url: string }>,
    /** Writes as `METHOD path` and form. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    handle(method: string, path: string, form: Record<string, string>, url: string): Response {
      self.calls.push({ method, path, form, url });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method === "POST" && path.includes("/token/")) return ok(self.created);
      if (method !== "GET" && path.startsWith("/access/")) return ok(null);
      if (path === "/access/users") return ok(self.users);
      if (path === "/access/groups") return ok(self.groups);
      if (path === "/access/roles") return ok(self.roles);
      if (path === "/access/acl") return ok(self.acl);
      if (path === "/access/domains") return ok([{ realm: "pam", type: "pam" }, { realm: "pve", type: "pve" }]);
      if (path === "/access/permissions") return ok({ [form.path!]: self.audit ? { "Sys.Audit": 1 } : {} });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

let stdin = "";
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-access-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
  pve = cluster();
  stdin = `${PASSWORD}\n`;
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox access <argv>`, from the parser to the result. */
async function access(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db, env: { ANA_PASS: PASSWORD, SHORT: "abc" },
    readStdin: async () => stdin,
    isRoot: () => true,
    run: async (command) => {
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const response = server.handle(VERBS[command[1]!]!, command[2]!, form, command.join(" "));
      return { code: 0, stdout: JSON.stringify(((await response.json()) as { data: unknown }).data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)), url);
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["access", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}

/** Every file of the data folder, with the run logs and the database, as text. */
const filesText = () => readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

/** The password is in no output, in no file and in no address. */
function expectHidden(...results: Array<{ all: string }>) {
  const everything = [...results.map((r) => r.all), filesText(), ...pve.calls.map((c) => c.url)].join("\n");
  for (const form of [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2)]) expect(everything).not.toContain(form);
}

/** Refused with the message and without another write. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE) {
  const before = pve.sent().length;
  const r = await access(...argv);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toHaveLength(before);
  return r;
}

describe("proxmox access user: create and set", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan shows user, e-mail and groups, and writes nothing", async () => {
    const plan = await access("user", "create", "bia@pve", "--email", "bia@example.com", "--groups", "admins,ops", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { userid: "bia@pve", email: "bia@example.com", groups: ["admins", "ops"], enabled: true, expire: null, password: null, method: "POST", path: "/access/users" } });
    for (const part of ["bia@pve", "bia@example.com", "admins, ops"]) expect(plan.text).toContain(part);
    expect(pve.sent()).toEqual([]);
    await refused(["user", "create", "bia@pve"], /needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 creates with the password of stdin, which shows nowhere", async () => {
    const argv = ["user", "create", "bia@pve", "--firstname", "Bia", "--lastname", "Reis", "--comment", "New", "--expire", "2027-12-31", "--disable", "--password-stdin"];
    const plan = await access(...argv, "--dry-run", "--json");
    expect(plan.data.plan.password).toBe("set");
    const done = await access(...argv, "--yes", "--json");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /access/users", { userid: "bia@pve", firstname: "Bia", lastname: "Reis", comment: "New", expire: String(EXPIRE), enable: "0", password: PASSWORD }]]);
    expectHidden(plan, done);
  });

  // SPECSFY: AC-005
  test("AC-005 set sends only what changed, and shows the present and the new value", async () => {
    const argv = ["user", "set", "ana@pve", "--groups", "admins,ops", "--expire", "2027-12-31", "--email", "ana@example.com"];
    const plan = await access(...argv, "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "groups", current: "ops", next: "admins, ops" }, { field: "expire", current: null, next: "2027-12-31" }]);
    expect(plan.text).toContain("ops → admins, ops");
    await access(...argv, "--yes");
    await access("user", "set", "ana@pve", "--disable", "--yes");
    expect(pve.sent()).toEqual([["PUT /access/users/ana@pve", { groups: "admins,ops", expire: String(EXPIRE) }], ["PUT /access/users/ana@pve", { enable: "0" }]]);
  });

  // SPECSFY: AC-005
  test("AC-005 an empty value takes the field out, and the same value sends nothing", async () => {
    pve.users[1]!.expire = EXPIRE + 10_800; // Midnight of the browser of who set it, in another time zone.
    pve.users[1]!.comment = "x";
    const same = await access("user", "set", "ana@pve", "--expire", "2027-12-31", "--enable", "--groups", "ops", "--yes");
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    await access("user", "set", "ana@pve", "--expire=", "--groups=", "--email=", "--comment=", "--yes");
    pve.users[1]!.expire = EXPIRE;
    await access("user", "set", "ana@pve", "--expire", "never", "--yes");
    expect(pve.sent()).toEqual([["PUT /access/users/ana@pve", { email: "", comment: "", groups: "", expire: "0" }], ["PUT /access/users/ana@pve", { expire: "0" }]]);
    await refused(["user", "set", "ana@pve", "--yes"], /Nothing to change/);
  });

  // SPECSFY: AC-005
  test("AC-005 changing a password is refused before any request, with how to do it", async () => {
    const results = [];
    for (const argv of [["--password-stdin"], ["--password-env", "ANA_PASS"], ["--password-stdin", "--comment", "x"], ["--password-stdin", "--dry-run"]]) {
      results.push(await refused(["user", "set", "ana@pve", ...argv, "--yes"], /does not take the change of a password from an API token.*web interface.*pveum passwd ana@pve/));
    }
    expect(pve.calls).toEqual([]);
    expectHidden(...results);
  });

  // SPECSFY: AC-005
  test("AC-005 what was pasted in the place of the variable is not repeated", async () => {
    expect((await refused(["user", "set", "ana@pve", "--password-env", PASSWORD, "--yes"], /pveum passwd/)).all).not.toContain(PASSWORD);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 the password as the value of an option is refused without repeating it", async () => {
    const secret = "Hunter2-secret";
    for (const argv of [["--password", secret], [`--password=${secret}`], [`--password-stdin=${secret}`], ["--password-stdin", secret], ["--password-env", secret]]) {
      for (const verb of ["create", "set"]) expect((await refused(["user", verb, "ana@pve", ...argv, "--yes"], /--password|Too many arguments/)).all).not.toContain(secret);
    }
  });

  // SPECSFY: AC-005
  test("AC-005 a local connection takes no password, and creates without one", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    expectHidden(await refused(["user", "create", "bia@pve", "--password-stdin", "--yes"], /pvesh.*argument/), await refused(["user", "set", "ana@pve", "--password-stdin", "--yes"], /pveum passwd ana@pve/));
    expect((await access("user", "create", "bia@pve", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["POST /access/users", { userid: "bia@pve" }]]);
  });
});

describe("proxmox access group and role", () => {
  // SPECSFY: AC-006
  test("AC-006 creates a group and changes its comment", async () => {
    await access("group", "create", "dev", "--comment", "Operação", "--yes");
    const plan = await access("group", "set", "ops", "--comment", "Operação", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "comment", current: "Old", next: "Operação" }]);
    await access("group", "set", "ops", "--comment=", "--yes");
    expect((await access("group", "set", "ops", "--comment", "Old", "--yes")).data.changed).toBe(false);
    expect(pve.sent()).toEqual([["POST /access/groups", { groupid: "dev", comment: "Operação" }], ["PUT /access/groups/ops", { comment: "" }]]);
    await refused(["group", "set", "ops", "--yes"], /--comment/);
  });

  // SPECSFY: AC-006
  test("AC-006 creates a role with its privileges", async () => {
    const plan = await access("role", "create", "Leitor", "--privs", "VM.Audit,VM.PowerMgmt", "--dry-run");
    expect(plan.data.plan).toMatchObject({ roleid: "Leitor", privs: ["VM.Audit", "VM.PowerMgmt"] });
    await access("role", "create", "Leitor", "--privs", "VM.Audit,VM.PowerMgmt", "--yes");
    expect(pve.sent()).toEqual([["POST /access/roles", { roleid: "Leitor", privs: "VM.Audit,VM.PowerMgmt" }]]);
  });

  // SPECSFY: AC-006
  test("AC-006 set shows the present and the new privileges, and where the role is used", async () => {
    const plan = await access("role", "set", "Operador", "--add-privs", "VM.Console", "--remove-privs", "VM.Audit", "--dry-run");
    expect(plan.data.plan).toMatchObject({ current: ["VM.Audit", "VM.PowerMgmt"], next: ["VM.Console", "VM.PowerMgmt"], added: ["VM.Console"], removed: ["VM.Audit"], usedBy: [{ path: "/vms", subject: "ops" }] });
    expect(plan.text).toContain("VM.Audit, VM.PowerMgmt → VM.Console, VM.PowerMgmt");
    expect(plan.data.plan.warning).toMatch(/\/vms.*@ops/);
    await access("role", "set", "Operador", "--add-privs", "VM.Console", "--yes");
    await access("role", "set", "Operador", "--privs", "Sys.Audit", "--yes");
    expect(pve.sent()).toEqual([["PUT /access/roles/Operador", { privs: "VM.Audit,VM.Console,VM.PowerMgmt" }], ["PUT /access/roles/Operador", { privs: "Sys.Audit" }]]);
    expect((await access("role", "set", "Operador", "--privs", "VM.PowerMgmt,VM.Audit", "--yes")).data.changed).toBe(false);
  });

  // SPECSFY: AC-006
  test("AC-006 a privilege Proxmox does not have is refused with the ones it takes", async () => {
    await refused(["role", "create", "X", "--privs", "VM.Voar", "--yes"], /VM\.Voar.*Permissions\.Modify, Sys\.Audit, VM\.Audit, VM\.Console, VM\.PowerMgmt/);
    await refused(["role", "set", "Operador", "--add-privs", "VM.Voar", "--yes"], /VM\.Voar.*Sys\.Audit/);
    await refused(["role", "set", "Operador", "--privs", "VM.Audit", "--add-privs", "VM.Console", "--yes"], /--privs.*--add-privs/);
    await refused(["role", "set", "Operador", "--add-privs", "VM.Audit", "--remove-privs", "VM.Audit", "--yes"], /both/);
    await refused(["role", "set", "Operador", "--privs=", "--yes"], /at least one privilege/);
    await refused(["role", "set", "Operador", "--yes"], /Nothing to change/);
  });
});

const CREATE = ["token", "create", "ana@pve", "setupvibe", "--comment", "SetupVibe"];

describe("proxmox access token", () => {
  // SPECSFY: AC-007
  test("AC-007 the plan shows the user, the name and whether the privileges are separate", async () => {
    const plan = await access(...CREATE, "--dry-run");
    expect(plan.data.plan).toMatchObject({ tokenid: "ana@pve!setupvibe", userid: "ana@pve", name: "setupvibe", comment: "SetupVibe", privsep: true, saveConnection: null });
    expect(plan.text).toMatch(/Privileges\s+separate/);
    expect((await access(...CREATE, "--no-privsep", "--dry-run")).data.plan.warning).toMatch(/every privilege of ana@pve/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 the creation shows the secret once, and no file has it", async () => {
    const done = await access(...CREATE, "--expire", "2027-12-31", "--yes");
    expect(pve.sent()).toEqual([["POST /access/users/ana@pve/token/setupvibe", { comment: "SetupVibe", expire: String(EXPIRE), privsep: "1" }]]);
    expect(done.data).toMatchObject({ changed: true, secret: SECRET, savedConnection: null });
    expect(done.text).toContain(SECRET);
    expect(done.text).toMatch(/not be shown again/);
    expect(filesText()).toContain("access token create");
    expect(filesText()).not.toContain(SECRET);
    expect(JSON.stringify(done.data.plan)).not.toContain(SECRET);
  });

  // SPECSFY: AC-007
  test("AC-007 a token with separate privileges and none of its own says how to give them", async () => {
    const done = await access(...CREATE, "--yes");
    expect(done.data.hint).toMatch(/can do nothing yet/);
    expect(done.data.hint).toContain("proxmox access acl grant --path / --role PVEAuditor --token 'ana@pve!setupvibe'");
    expect((await access(...CREATE, "--no-privsep", "--yes")).data.hint).toBeNull();
    expect(pve.sent()[1]![1]).toMatchObject({ privsep: "0" });
  });

  // SPECSFY: AC-007
  test("AC-007 --save-connection keeps the secret in the vault and does not show it", async () => {
    const plan = await access(...CREATE, "--save-connection", "casa2", "--dry-run");
    expect(plan.text).toContain("casa2");
    const done = await access(...CREATE, "--save-connection", "casa2", "--yes", "--json");
    expect(done.data).toMatchObject({ secret: null, savedConnection: "casa2" });
    expect(done.all).not.toContain(SECRET);
    expect(filesText()).not.toContain(SECRET);
    expect(getCredential("proxmox.casa2")).toBe(SECRET);
    expect(getConnection("casa2", { db })).toMatchObject({ url: "https://192.168.1.10:8006", tokenId: "ana@pve!setupvibe", tlsVerify: false });
  });

  // SPECSFY: AC-007
  test("AC-007 a connection that cannot be saved is refused before the token exists", async () => {
    await refused([...CREATE, "--save-connection", "casa", "--yes"], /"casa" already exists/);
    await refused([...CREATE, "--save-connection", "Casa 2", "--yes"], /Invalid name/);
    removeConnection("casa", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    await refused([...CREATE, "--save-connection", "casa2", "--yes"], /local.*address/);
    // Without it, a local connection creates the token: the secret comes in the answer.
    expect((await access(...CREATE, "--yes")).data.secret).toBe(SECRET);
  });

  // SPECSFY: AC-007
  test("AC-007 a token whose secret could not be kept is removed again", async () => {
    pve.created = { value: `${SECRET} with spaces` };
    const lost = await access(...CREATE, "--save-connection", "casa2", "--yes");
    expect(lost.code).not.toBe(0);
    expect(lost.text).toMatch(/could not be saved.*removed again/);
    expect(lost.all).not.toContain(SECRET);
    expect(pve.sent().map(([request]) => request)).toEqual(["POST /access/users/ana@pve/token/setupvibe", "DELETE /access/users/ana@pve/token/setupvibe"]);
    expect(listCredentials()).toEqual(["proxmox.casa"]);
    pve.created = {};
    expect((await access(...CREATE, "--yes")).text).toMatch(/without its secret.*token remove/);
  });

  // SPECSFY: AC-007
  test("AC-007 set changes comment, expiration and separation, and remove deletes the token", async () => {
    const plan = await access("token", "set", "ana@pve", "ci", "--comment", "New", "--no-privsep", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "comment", current: "Pipeline", next: "New" }, { field: "privsep", current: "separate", next: "the ones of the user" }]);
    expect(plan.data.plan.warning).toMatch(/every privilege of ana@pve/);
    await access("token", "set", "ana@pve", "ci", "--comment=", "--no-privsep", "--expire", "2027-12-31", "--yes");
    expect((await access("token", "set", "ana@pve", "ci", "--privsep", "--expire", "never", "--yes")).data.changed).toBe(false);
    const removal = await access("token", "remove", "ana@pve", "ci", "--dry-run");
    expect(removal.data.plan.permissions).toMatchObject([{ path: "/vms/200" }]);
    await access("token", "remove", "ana@pve", "ci", "--yes");
    expect(pve.sent()).toEqual([["PUT /access/users/ana@pve/token/ci", { comment: "", expire: String(EXPIRE), privsep: "0" }], ["DELETE /access/users/ana@pve/token/ci", {}]]);
    await refused(["token", "remove", "ana@pve", "nada", "--yes"], /No token "ana@pve!nada".*ana@pve!ci/, ExitCode.NOT_FOUND);
  });
});

const GRANT = ["acl", "grant", "--path", "/vms/100", "--role", "Operador"];

describe("proxmox access acl", () => {
  // SPECSFY: AC-008
  test("AC-008 the plan shows path, role with its privileges, who receives it and that it propagates", async () => {
    const plan = await access(...GRANT, "--user", "ana@pve", "--dry-run");
    expect(plan.data.plan).toMatchObject({ path: "/access/acl", target: "/vms/100", roleid: "Operador", privs: ["VM.Audit", "VM.PowerMgmt"], type: "user", subject: "ana@pve", propagate: true });
    for (const part of ["/vms/100", "Operador", "VM.Audit, VM.PowerMgmt", "ana@pve"]) expect(plan.text).toContain(part);
    expect(plan.text).toMatch(/Propagates\s+yes/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 gives to a user, to a group and to a token, also without propagation", async () => {
    await access(...GRANT, "--user", "ana@pve", "--yes");
    await access(...GRANT, "--group", "ops", "--yes");
    await access(...GRANT, "--token", "ana@pve!ci", "--no-propagate", "--yes");
    const base = { path: "/vms/100", roles: "Operador" };
    expect(pve.sent()).toEqual([["PUT /access/acl", { ...base, users: "ana@pve" }], ["PUT /access/acl", { ...base, groups: "ops" }], ["PUT /access/acl", { ...base, tokens: "ana@pve!ci", propagate: "0" }]]);
  });

  // SPECSFY: AC-008
  test("AC-008 one that is already given sends nothing, unless the propagation changes", async () => {
    const given = ["acl", "grant", "--path", "/vms/100/", "--role", "PVEVMUser", "--user", "ana@pve"];
    const same = await access(...given, "--yes");
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    const other = await access(...given, "--no-propagate", "--dry-run");
    expect(other.text).toMatch(/Propagates\s+yes → no/);
    expect(pve.sent()).toEqual([]);
    expect((await access(...GRANT, "--token", "ana@pve!full", "--dry-run")).data.plan.warning).toMatch(/no effect/);
  });

  // SPECSFY: AC-008
  test("AC-008 revoke sends delete, and one that was not given sends nothing", async () => {
    await access("acl", "revoke", "--path", "/vms/100", "--role", "PVEVMUser", "--user", "ana@pve", "--yes");
    expect(pve.sent()).toEqual([["PUT /access/acl", { path: "/vms/100", roles: "PVEVMUser", users: "ana@pve", delete: "1" }]]);
    const none = await access("acl", "revoke", "--path", "/vms/999", "--role", "PVEVMUser", "--user", "ana@pve", "--yes");
    expect(none.data.changed).toBe(false);
    expect(none.text).toMatch(/nothing to do/);
    // A token that does not see every permission cannot tell: Proxmox answers.
    pve.audit = false;
    await access("acl", "revoke", "--path", "/vms/999", "--role", "PVEVMUser", "--user", "ana@pve", "--yes");
    expect(pve.sent()).toHaveLength(2);
  });
});

describe("proxmox access: removals", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan of a user lists the tokens and the permissions that go with it", async () => {
    const plan = await access("user", "remove", "ana@pve", "--dry-run");
    expect(plan.data.plan.tokens).toEqual(["ana@pve!ci", "ana@pve!full"]);
    expect(plan.data.plan.permissions.map((p: any) => [p.path, p.subject])).toEqual([["/vms/100", "ana@pve"], ["/vms/200", "ana@pve!ci"]]);
    for (const part of ["ana@pve!ci", "/vms/100", "/vms/200"]) expect(plan.text).toContain(part);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 --yes removes the user", async () => {
    expect((await access("user", "remove", "ana@pve", "--yes")).data).toMatchObject({ changed: true, removed: true });
    expect(pve.sent()).toEqual([["DELETE /access/users/ana@pve", {}]]);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan of a group lists the members that lose its permissions", async () => {
    const plan = await access("group", "remove", "ops", "--dry-run");
    expect(plan.data.plan).toMatchObject({ members: ["ana@pve"], permissions: [{ path: "/vms", roleid: "Operador" }] });
    expect(plan.data.plan.warning).toMatch(/ana@pve.*lose/);
    await access("group", "remove", "ops", "--yes");
    expect(pve.sent()).toEqual([["DELETE /access/groups/ops", {}]]);
  });

  // SPECSFY: AC-009
  test("AC-009 a role in use is refused with where, also when that cannot be told", async () => {
    await refused(["role", "remove", "Operador", "--yes"], /Operador.*\/vms \(@ops\)/);
    pve.audit = false;
    await refused(["role", "remove", "Livre", "--yes"], /does not see every permission.*Sys\.Audit on \/access/);
    pve.audit = true;
    await access("role", "remove", "Livre", "--yes");
    expect(pve.sent()).toEqual([["DELETE /access/roles/Livre", {}]]);
  });

  // SPECSFY: AC-009
  test("AC-009 a role that comes with Proxmox is neither changed nor removed", async () => {
    await refused(["role", "remove", "PVEVMUser", "--yes"], /PVEVMUser comes with Proxmox/);
    await refused(["role", "set", "PVEVMUser", "--add-privs", "Sys.Audit", "--yes"], /PVEVMUser comes with Proxmox/);
  });
});

describe("proxmox access: the access in use", () => {
  // SPECSFY: AC-010
  test("AC-010 the user and the token of the connection are not removed", async () => {
    await refused(["user", "remove", "root@pam", "--yes"], /root@pam is the user of this connection/);
    await refused(["token", "remove", "root@pam", "setupvibe", "--yes"], /root@pam!setupvibe is the token of this connection/);
    // The plan is refused too: it could never be run.
    await refused(["user", "remove", "root@pam", "--dry-run"], /user of this connection/);
  });

  // SPECSFY: AC-010
  test("AC-010 they are not turned off, nor given an expiration that already passed", async () => {
    await refused(["user", "set", "root@pam", "--disable", "--yes"], /user of this connection/);
    await refused(["user", "set", "root@pam", "--expire", "2020-01-01", "--yes"], /user of this connection/);
    await refused(["token", "set", "root@pam", "setupvibe", "--expire", "2020-01-01", "--yes"], /token of this connection/);
    expect((await access("user", "set", "ana@pve", "--expire", "2020-01-01", "--yes")).code).toBe(0);
    expect((await access("token", "set", "root@pam", "setupvibe", "--expire", "2099-01-01", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 taking a permission of the token, of its user or of its group needs --allow-self", async () => {
    for (const subject of [["--token", "root@pam!setupvibe"], ["--user", "root@pam"], ["--group", "admins"]]) {
      const argv = ["acl", "revoke", "--path", "/", "--role", "Administrator", ...subject];
      const plan = await access(...argv, "--dry-run");
      expect(plan.data.plan).toMatchObject({ self: true, needsAllowSelf: true });
      await refused([...argv, "--yes"], /SetupVibe may lose its access.*--allow-self/);
      expect((await access(...argv, "--allow-self", "--yes")).data.changed).toBe(true);
    }
    expect(pve.sent()).toHaveLength(3);
  });

  // SPECSFY: AC-010
  test("AC-010 when the groups of the connection cannot be read, one of a group needs --allow-self too", async () => {
    pve.users = pve.users.slice(1);
    await refused(["acl", "revoke", "--path", "/vms", "--role", "Operador", "--group", "ops", "--yes"], /cannot be told.*--allow-self/);
  });

  // SPECSFY: AC-010
  test("AC-010 root@pam is protected on every connection, also on a local one", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "b", url: "https://192.168.1.10", tokenId: "ana@pve!ci", secret: "test-secret-1111" }, { db });
    await refused(["user", "remove", "root@pam", "--yes"], /root@pam.*never removed/);
    await refused(["user", "remove", "ana@pve", "--yes"], /user of this connection/);
    expect((await access("token", "remove", "ana@pve", "full", "--dry-run")).code).toBe(0);
    removeConnection("b", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    await refused(["user", "remove", "root@pam", "--yes"], /root@pam.*never removed/);
    await refused(["user", "set", "root@pam", "--disable", "--yes"], /root@pam.*never.*turned off/);
    expect((await access("user", "remove", "ana@pve", "--yes")).code).toBe(0);
  });

  /** Refused without `--allow-self`, said in the plan, and sent with it. */
  async function needsAllowSelf(argv: string[], message: RegExp, request: string) {
    const plan = await access(...argv, "--dry-run");
    expect(plan.data.plan.needsAllowSelf).toBe(true);
    expect(plan.text).toMatch(/Needs\s+--allow-self/);
    await refused([...argv, "--yes"], message);
    expect((await access(...argv, "--allow-self", "--yes")).data.changed).toBe(true);
    expect(pve.sent().map(([sent]) => sent)).toEqual([request]);
  }

  // SPECSFY: AC-010
  test("AC-010 taking the user of the connection out of a group with permissions needs --allow-self", async () => {
    await needsAllowSelf(["user", "set", "root@pam", "--groups="], /admins.*SetupVibe may lose its access.*--allow-self/, "PUT /access/users/root@pam");
  });

  // SPECSFY: AC-010
  test("AC-010 a group without permissions does not need it, unless that cannot be told", async () => {
    pve.acl = pve.acl.filter((a) => a.ugid !== "admins");
    const leave = ["user", "set", "root@pam", "--groups="];
    expect((await access(...leave, "--dry-run")).data.plan.needsAllowSelf).toBe(false);
    pve.audit = false;
    await needsAllowSelf(leave, /does not see every permission.*SetupVibe may lose its access.*--allow-self/, "PUT /access/users/root@pam");
    expect((await access("user", "set", "ana@pve", "--groups=", "--yes")).data.changed).toBe(true);
  });

  // SPECSFY: AC-010
  test("AC-010 removing a group of the user of the connection needs --allow-self", async () => {
    await needsAllowSelf(["group", "remove", "admins"], /SetupVibe may lose its access.*--allow-self/, "DELETE /access/groups/admins");
  });

  // SPECSFY: AC-010
  test("AC-010 removing a group needs it too when the groups of the connection cannot be told", async () => {
    pve.users = pve.users.slice(1);
    await needsAllowSelf(["group", "remove", "ops"], /cannot be told.*--allow-self/, "DELETE /access/groups/ops");
  });

  // SPECSFY: AC-010
  test("AC-010 taking privileges from a role the connection has needs --allow-self", async () => {
    for (const [type, ugid] of [["token", "root@pam!setupvibe"], ["user", "root@pam"], ["group", "admins"]]) {
      pve = cluster();
      pve.acl.push({ path: "/pool", type, ugid, roleid: "Operador", propagate: 1 });
      expect((await access("role", "set", "Operador", "--add-privs", "VM.Console", "--dry-run")).data.plan.needsAllowSelf).toBe(false);
      await needsAllowSelf(["role", "set", "Operador", "--remove-privs", "VM.Audit"], /This connection has this role.*SetupVibe may lose its access.*--allow-self/, "PUT /access/roles/Operador");
      // In use, it is not removed at all.
      await refused(["role", "remove", "Operador", "--yes"], /in use on/);
    }
  });

  // SPECSFY: AC-010
  test("AC-010 a role whose use cannot be told needs it too, but not on a local connection", async () => {
    pve.audit = false;
    const shrink = ["role", "set", "Operador", "--privs", "VM.Audit"];
    await needsAllowSelf(shrink, /cannot be told.*--allow-self/, "PUT /access/roles/Operador");
    removeConnection("casa", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    expect((await access(...shrink, "--yes")).data.changed).toBe(true);
  });

  // SPECSFY: AC-010
  test("AC-010 separating the privileges of the token of the connection needs --allow-self", async () => {
    await needsAllowSelf(["token", "set", "root@pam", "setupvibe", "--privsep"], /SetupVibe may lose its access.*--allow-self/, "PUT /access/users/root@pam/token/setupvibe");
    expect((await access("token", "set", "ana@pve", "full", "--privsep", "--yes")).data.changed).toBe(true);
  });

  // SPECSFY: AC-010
  test("AC-010 giving a permission to the connection says that it may lose the ones from above", async () => {
    expect((await access(...GRANT, "--user", "root@pam", "--dry-run")).data.plan.warning).toMatch(/SetupVibe may lose its access/);
  });
});

describe("values refused before the request", () => {
  // SPECSFY: AC-011
  test("AC-011 what is wrong by itself is refused without a single request", async () => {
    for (const [argv, message] of [
      [["user", "create", "bia"], /realm.*user@realm/],
      [["user", "create", "a b@pve"], /user@realm/],
      [["user", "set", "ana@pve", "--expire", "ontem"], /--expire "ontem".*YYYY-MM-DD.*never/],
      [["user", "set", "ana@pve", "--expire", "2027-02-30"], /--expire/],
      [["user", "set", "ana@pve", "--email", "ana"], /--email/],
      [["user", "set", "ana@pve", "--enable", "--disable"], /not both/],
      [["user", "create", "bia@pve", "--password-env", "SHORT"], /8 to 64 characters/],
      [["group", "create", "ops team"], /name of a group.*letters, digits/],
      [["role", "create", "PVEMine", "--privs", "VM.Audit"], /PVE.*reserved/],
      [["role", "create", "Meu Papel", "--privs", "VM.Audit"], /name of a role/],
      [["role", "create", "X"], /--privs/],
      [["token", "set", "ana@pve", "a b"], /name of a token/],
      [["acl", "grant", "--path", "/vms/100", "--role", "PVEVMUser"], /--user, --group or --token/],
      [["acl", "grant", "--path", "/vms/100", "--role", "PVEVMUser", "--user", "ana@pve", "--group", "ops"], /only one/],
      [["acl", "grant", "--path", "vms", "--role", "PVEVMUser", "--user", "ana@pve"], /start with \//],
      [["acl", "grant", "--path", "/maquinas/1", "--role", "PVEVMUser", "--user", "ana@pve"], /\/vms\/<vmid>/],
      [["acl", "grant", "--role", "PVEVMUser", "--user", "ana@pve"], /--path/],
      [["acl", "grant", "--path", "/", "--user", "ana@pve"], /--role/],
      [["acl", "grant", "--path", "/", "--role", "PVEVMUser", "--token", "ana@pve"], /user@realm!token/],
    ] as Array<[string[], RegExp]>) await refused([...argv, "--yes"], message);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 what already exists is refused", async () => {
    for (const [argv, message] of [
      [["user", "create", "root@pam"], /root@pam already exists/],
      [["group", "create", "ops"], /ops already exists/],
      [["role", "create", "Operador", "--privs", "VM.Audit"], /Operador already exists/],
      [["token", "create", "ana@pve", "ci"], /ana@pve!ci already exists/],
    ] as Array<[string[], RegExp]>) expect((await refused([...argv, "--yes"], message)).data).toMatchObject({ reason: "exists" });
  });

  // SPECSFY: AC-011
  test("AC-011 what does not exist is refused with what exists", async () => {
    for (const [argv, message] of [
      [["user", "create", "ana@nada"], /No realm "nada".*pam, pve/],
      [["user", "set", "ana@pve", "--groups", "nada"], /No group "nada".*admins, ops/],
      [["token", "create", "ninguem@pve", "x"], /No user "ninguem@pve".*ana@pve/],
      [["acl", "grant", "--path", "/vms/100", "--role", "Nada", "--user", "ana@pve"], /No role "Nada".*Operador/],
      [["acl", "grant", "--path", "/vms/100", "--role", "Operador", "--group", "nada"], /No group "nada"/],
      [["acl", "grant", "--path", "/vms/100", "--role", "Operador", "--token", "ana@pve!nada"], /No token/],
      [["group", "set", "nada", "--comment", "x"], /No group "nada"/],
    ] as Array<[string[], RegExp]>) await refused([...argv, "--yes"], message, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-011
  test("AC-011 a realm that does not keep the password refuses one", async () => {
    await refused(["user", "create", "bia@pam", "--password-stdin", "--yes"], /realm pam does not keep/);
    expect((await access("user", "create", "bia@pam", "--dry-run")).data.plan.note).toMatch(/system of each node/);
  });

  // SPECSFY: AC-011
  test("AC-011 the message of Proxmox comes whole, with the password masked", async () => {
    pve.fail["POST /access/users"] = { status: 500, message: `create user failed: cannot store '${PASSWORD}' in shadow` };
    const r = await access("user", "create", "bia@pve", "--password-stdin", "--yes", "--json");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("create user failed: cannot store '***' in shadow");
    expectHidden(r);
  });

  // SPECSFY: AC-011
  test("AC-011 a refusal for lack of permission names the privilege of each change", async () => {
    for (const [request, argv, message] of [
      ["POST /access/users", ["user", "create", "bia@pve"], /Realm\.AllocateUser on \/access\/realm\/pve.*User\.Modify/],
      ["PUT /access/users/ana@pve", ["user", "set", "ana@pve", "--comment", "x"], /User\.Modify on \/access\/groups/],
      ["POST /access/groups", ["group", "create", "dev"], /Group\.Allocate on \/access\/groups/],
      ["DELETE /access/roles/Livre", ["role", "remove", "Livre"], /Sys\.Modify on \/access/],
      ["PUT /access/acl", [...GRANT, "--user", "ana@pve"], /Permissions\.Modify on \/vms\/100/],
      ["PUT /access/users/root@pam", ["user", "set", "root@pam", "--comment", "x"], /only root@pam itself/i],
    ] as Array<[string, string[], RegExp]>) {
      pve.fail = { [request]: { status: 403, message: "Permission check failed" } };
      const r = await access(...argv, "--yes");
      expect(r.code).toBe(ExitCode.PERMISSION);
      expect(r.text).toMatch(message);
    }
  });
});
