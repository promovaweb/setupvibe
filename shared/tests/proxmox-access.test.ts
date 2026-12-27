/**
 * Access control of Proxmox: users, groups, roles, tokens, permissions and
 * what is in effect, through the commands and the real parser, over a fake API
 * (spec 0101, AC-001 to AC-004).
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
import { listRealms } from "../proxmox/access";
import { addConnection, removeConnection } from "../proxmox/connections";
import type { ProxmoxTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const SECRET = "11111111-2222-3333-4444-555555555555";
const TFA_KEY = "x!oath-JBSWY3DPEHPK3PXP";
const EXPIRE = Date.UTC(2027, 11, 31) / 1000;
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Answers as Perl sends them: numbers and text mixed, lists with commas. */
function cluster() {
  const self = {
    users: [
      { userid: "root@pam", enable: 1, expire: 0, "realm-type": "pam", email: "root@example.com", groups: "", tokens: [{ tokenid: "setupvibe", privsep: 0, expire: 0, value: SECRET }] },
      { userid: "ana@pve", enable: "1", expire: String(EXPIRE), firstname: "Ana", lastname: "Lima", email: "ana@example.com", comment: "password=Hunter2-secret", keys: TFA_KEY, groups: "ops,admins", tokens: [{ tokenid: "ci", privsep: 1, expire: EXPIRE, comment: "Pipeline" }, { tokenid: "app", privsep: 0 }] },
      { userid: "backup@pve", enable: 0, groups: "" },
    ] as Array<Record<string, any>>,
    groups: [{ groupid: "ops", comment: "Operação", users: "ana@pve" }, { groupid: "admins", users: "ana@pve" }, { groupid: "empty", users: "" }] as Array<Record<string, any>>,
    roles: [
      { roleid: "PVEAuditor", privs: "Sys.Audit,VM.Audit", special: 1 },
      { roleid: "Administrator", privs: "Permissions.Modify,Sys.Audit,VM.Audit,VM.Console,VM.PowerMgmt", special: "1" },
      { roleid: "Operador", privs: "VM.PowerMgmt,VM.Audit", special: 0 },
      { roleid: "NoAccess", privs: "", special: 1 },
    ] as Array<Record<string, any>>,
    acl: [
      { path: "/vms", type: "group", ugid: "ops", roleid: "Operador", propagate: 1 },
      { path: "/vms", type: "user", ugid: "ana@pve", roleid: "PVEAuditor", propagate: "0" },
      { path: "/", type: "user", ugid: "ana@pve", roleid: "PVEAuditor", propagate: 1 },
      { path: "/vms/100", type: "token", ugid: "ana@pve!ci", roleid: "Operador", propagate: 1 },
      { path: "/", type: "token", ugid: "root@pam!setupvibe", roleid: "Administrator", propagate: 1 },
    ] as Array<Record<string, any>>,
    /** Answers of `/access/permissions` by `userid path`; the first word is empty for the connection itself. */
    permissions: {
      " /access": { "/access": { "Sys.Audit": 1 } },
      " /access/groups": { "/access/groups": { "Sys.Audit": 1 } },
      "ana@pve /vms/100": { "/vms/100": { "VM.PowerMgmt": 1, "VM.Audit": 0, "VM.Console": null } },
      "ana@pve ": { "/vms": { "VM.Audit": 1 }, "/": { "Sys.Audit": 1 } },
      " ": { "/": { "Sys.Audit": 1 } },
    } as Record<string, unknown>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[],
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    handle(method: string, path: string, query: Record<string, string>): Response {
      self.calls.push(`${method} ${path}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      // Without `full` Proxmox leaves the groups and the tokens out.
      if (path === "/access/users") return ok(query.full === "1" ? self.users : self.users.map(({ groups, tokens, ...user }) => user));
      if (path === "/access/groups") return ok(self.groups);
      if (path === "/access/roles") return ok(self.roles);
      if (path === "/access/acl") return ok(self.acl);
      if (path === "/access/domains") return ok([{ realm: "pve", type: "pve", comment: "Proxmox VE authentication server" }, { realm: "pam", type: "pam" }]);
      if (path === "/access/permissions") return ok(self.permissions[`${query.userid ?? ""} ${query.path ?? ""}`] ?? {});
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-access-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

/** `setupvibe proxmox access <argv>`, from the parser to the result. */
async function access(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    run: async (command) => {
      const query = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const response = server.handle("GET", command[2]!, query);
      return { code: 0, stdout: JSON.stringify(((await response.json()) as { data: unknown }).data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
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
const line = (text: string, start: string) => text.split("\n").find((l) => l.startsWith(start)) ?? "";

describe("proxmox access: users, groups and roles", () => {
  // SPECSFY: AC-001
  test("AC-001 user list brings realm, name, e-mail, groups, state, expiration and number of tokens", async () => {
    const r = await access("user", "list", "--json");
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ connection: "casa", complete: true });
    expect(r.data.users.map((u: any) => u.userid)).toEqual(["ana@pve", "backup@pve", "root@pam"]);
    expect(r.data.users[0]).toEqual({
      userid: "ana@pve", user: "ana", realm: "pve", email: "ana@example.com", firstname: "Ana", lastname: "Lima", comment: "password=***",
      groups: ["admins", "ops"], enabled: true, expire: "2027-12-31", tokens: 2, self: false, protected: false,
    });
    expect(r.data.users[1]).toMatchObject({ enabled: false, expire: null, email: null, groups: [], tokens: 0 });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 group list brings the comment and the members", async () => {
    const r = await access("group", "list");
    expect(r.data.groups).toEqual([{ groupid: "admins", comment: null, users: ["ana@pve"] }, { groupid: "empty", comment: null, users: [] }, { groupid: "ops", comment: "Operação", users: ["ana@pve"] }]);
    expect(line(r.text, "ops")).toMatch(/ana@pve.*Operação/);
  });

  // SPECSFY: AC-001
  test("AC-001 role list brings the privileges and marks the ones that come with Proxmox", async () => {
    const r = await access("role", "list");
    expect(r.data.roles.map((x: any) => [x.roleid, x.builtin])).toEqual([["Administrator", true], ["NoAccess", true], ["Operador", false], ["PVEAuditor", true]]);
    expect(r.data.roles[2].privs).toEqual(["VM.Audit", "VM.PowerMgmt"]);
    expect(r.data.privileges).toEqual(["Permissions.Modify", "Sys.Audit", "VM.Audit", "VM.Console", "VM.PowerMgmt"]);
    expect(line(r.text, "PVEAuditor")).toContain("Proxmox");
    expect(line(r.text, "Operador")).toMatch(/own.*VM\.Audit, VM\.PowerMgmt/);
  });

  // SPECSFY: AC-001
  test("AC-001 a list that Proxmox cut without an error says so", async () => {
    pve.users = pve.users.slice(1);
    pve.permissions[" /access/groups"] = {};
    const users = await access("user", "list");
    expect(users.data.complete).toBe(false);
    expect(users.text).toMatch(/may not be all.*Sys\.Audit on \/access\/groups/);
    expect((await access("group", "list")).data.complete).toBe(false);
  });
});

describe("proxmox access: tokens and permissions", () => {
  // SPECSFY: AC-002
  test("AC-002 token list brings user, name, comment, expiration and separate privileges, of every user", async () => {
    const r = await access("token", "list", "--json");
    expect(r.data.tokens).toEqual([
      { tokenid: "ana@pve!app", userid: "ana@pve", name: "app", comment: null, expire: null, privsep: false, self: false },
      { tokenid: "ana@pve!ci", userid: "ana@pve", name: "ci", comment: "Pipeline", expire: "2027-12-31", privsep: true, self: false },
      { tokenid: "root@pam!setupvibe", userid: "root@pam", name: "setupvibe", comment: null, expire: null, privsep: false, self: true },
    ]);
    expect(r.all).not.toContain(SECRET);
  });

  // SPECSFY: AC-002
  test("AC-002 acl list brings path, who receives it, role and whether it propagates", async () => {
    const r = await access("acl", "list");
    expect(r.data.acl).toHaveLength(5);
    expect(r.data.acl).toContainEqual({ path: "/vms", type: "group", subject: "ops", roleid: "Operador", propagate: true, self: false });
    expect(r.data.acl).toContainEqual({ path: "/vms", type: "user", subject: "ana@pve", roleid: "PVEAuditor", propagate: false, self: false });
    expect(r.text).toMatch(/\/vms\s+@ops\s+Operador\s+yes/);
    expect(r.text).toMatch(/\/vms\/100\s+ana@pve!ci\s+Operador\s+yes/);
  });

  // SPECSFY: AC-002
  test("AC-002 --path and --subject filter the permissions", async () => {
    const both = await access("acl", "list", "--path", "/vms", "--subject", "ana@pve");
    expect(both.data.acl).toEqual([{ path: "/vms", type: "user", subject: "ana@pve", roleid: "PVEAuditor", propagate: false, self: false }]);
    expect((await access("acl", "list", "--subject", "@ops")).data.acl.map((a: any) => a.subject)).toEqual(["ops"]);
    expect((await access("acl", "list", "--subject", "ana@pve!ci")).data.acl.map((a: any) => a.path)).toEqual(["/vms/100"]);
    expect((await access("acl", "list", "--path", "/vms/")).data.acl).toHaveLength(2);
  });

  // SPECSFY: AC-002
  test("AC-002 without Sys.Audit the list of permissions says that it may not be whole", async () => {
    pve.permissions[" /access"] = {};
    const r = await access("acl", "list");
    expect(r.data.complete).toBe(false);
    expect(r.text).toMatch(/may not be all.*Sys\.Audit on \/access/);
  });
});

describe("proxmox access: detail and what is in effect", () => {
  // SPECSFY: AC-003
  test("AC-003 user show brings the data, groups, tokens and permissions of the user and of the groups", async () => {
    const r = await access("user", "show", "ana@pve");
    expect(r.data.user).toMatchObject({ userid: "ana@pve", groups: ["admins", "ops"], tokens: [{ name: "app" }, { name: "ci", privsep: true }] });
    expect(r.data.user.permissions.map((p: any) => [p.path, p.type, p.subject, p.roleid])).toEqual([["/", "user", "ana@pve", "PVEAuditor"], ["/vms", "group", "ops", "Operador"], ["/vms", "user", "ana@pve", "PVEAuditor"]]);
    for (const part of ["ana@example.com", "admins, ops", "ana@pve!ci", "2027-12-31", "@ops"]) expect(r.text).toContain(part);
  });

  // SPECSFY: AC-003
  test("AC-003 role show brings the privileges and where the role is used", async () => {
    const r = await access("role", "show", "PVEAuditor");
    expect(r.data.role).toMatchObject({ roleid: "PVEAuditor", builtin: true, privs: ["Sys.Audit", "VM.Audit"], usedBy: [{ path: "/", subject: "ana@pve" }, { path: "/vms", subject: "ana@pve" }] });
    expect(r.text).toMatch(/\/vms\s+ana@pve/);
  });

  // SPECSFY: AC-003
  test("AC-003 permissions brings the privileges in effect on the path, or on every path", async () => {
    const r = await access("permissions", "--subject", "ana@pve", "--path", "/vms/100");
    expect(r.data).toMatchObject({ subject: "ana@pve", paths: [{ path: "/vms/100", privs: ["VM.Audit", "VM.PowerMgmt"], notPropagated: ["VM.Audit"] }] });
    expect(r.text).not.toContain("VM.Console");
    expect((await access("permissions", "--subject", "ana@pve")).data.paths.map((p: any) => p.path)).toEqual(["/", "/vms"]);
    expect((await access("permissions")).data).toMatchObject({ subject: "root@pam!setupvibe", paths: [{ path: "/" }] });
    expect((await access("permissions", "--subject", "backup@pve", "--path", "/vms")).text).toMatch(/no privilege/i);
  });

  // SPECSFY: AC-003
  test("AC-003 the user, the token and the permissions of the connection are marked", async () => {
    pve.users[0]!.groups = "admins";
    pve.acl.push({ path: "/pool", type: "group", ugid: "admins", roleid: "Operador", propagate: 1 });
    const users = await access("user", "list");
    expect(users.data.users[2]).toMatchObject({ userid: "root@pam", self: true, protected: true });
    expect(line(users.text, "root@pam")).toContain("this connection");
    expect((await access("acl", "list")).data.acl.filter((a: any) => a.self).map((a: any) => a.subject)).toEqual(["root@pam!setupvibe", "admins"]);
  });

  // SPECSFY: AC-003
  test("AC-003 a local connection has no token to mark, and root@pam stays protected", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    const users = await access("user", "list");
    expect(users.data.users[2]).toMatchObject({ userid: "root@pam", self: false, protected: true });
    expect((await access("token", "list")).data.tokens.some((t: any) => t.self)).toBe(false);
  });

  // SPECSFY: AC-003
  test("AC-003 the realms say which ones keep the password in Proxmox", async () => {
    const transport = { request: async () => [{ realm: "pve", type: "pve", comment: "Proxmox" }, { realm: "pam", type: "pam" }, { realm: "corp", type: "ldap" }] } as unknown as ProxmoxTransport;
    expect(await listRealms(transport)).toEqual([{ realm: "corp", type: "ldap", comment: null, storesPassword: false }, { realm: "pam", type: "pam", comment: null, storesPassword: false }, { realm: "pve", type: "pve", comment: "Proxmox", storesPassword: true }]);
  });
});

describe("proxmox access: reads that fail", () => {
  // SPECSFY: AC-004
  test("AC-004 what does not exist is refused with what exists", async () => {
    for (const [argv, message] of [
      [["user", "show", "ninguem@pve"], /No user "ninguem@pve".*ana@pve, backup@pve, root@pam/],
      [["role", "show", "Nada"], /No role "Nada".*Administrator, NoAccess, Operador, PVEAuditor/],
      [["permissions", "--subject", "ninguem@pve"], /No user "ninguem@pve"/],
      [["permissions", "--subject", "ana@pve!nada"], /No token "ana@pve!nada".*ana@pve!app, ana@pve!ci/],
      [["acl", "list", "--subject", "@nada"], /No group "nada".*admins, empty, ops/],
    ] as Array<[string[], RegExp]>) {
      const r = await access(...argv);
      expect(r.text).toMatch(message);
      expect(r.code).toBe(ExitCode.NOT_FOUND);
    }
  });

  // SPECSFY: AC-004
  test("AC-004 a name without the realm and a path without the slash are refused with the format", async () => {
    for (const [argv, message] of [
      [["user", "show", "ana"], /realm.*user@realm/],
      [["acl", "list", "--subject", "ana"], /user@realm.*@group.*user@realm!token/],
      [["acl", "list", "--path", "vms"], /start with \//],
      [["permissions", "--path", "vms"], /start with \//],
      [["permissions", "--subject", "@ops"], /user or of a token.*acl list/],
    ] as Array<[string[], RegExp]>) {
      const r = await access(...argv);
      expect(r.text).toMatch(message);
      expect(r.code).toBe(ExitCode.USAGE);
    }
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without permission fails as such, with the privilege that is missing", async () => {
    pve.fail["/access/users"] = { status: 403, message: "Permission check failed" };
    const users = await access("user", "list");
    expect(users.code).toBe(ExitCode.PERMISSION);
    expect(users.text).toMatch(/403.*Permission check failed.*Sys\.Audit on \/access\/groups/);
    pve.fail["/access/permissions"] = { status: 403, message: "Permission check failed (/access, Sys.Audit)" };
    const effective = await access("permissions", "--subject", "ana@pve", "--path", "/vms");
    delete pve.fail["/access/users"];
    expect(effective.code).toBe(ExitCode.PERMISSION);
    expect((await access("permissions", "--subject", "ana@pve", "--path", "/vms")).text).toMatch(/Sys\.Audit/);
  });

  // SPECSFY: AC-004
  test("AC-004 no read has a password, the secret of a token or a second factor", async () => {
    for (const argv of [["user", "list"], ["user", "show", "ana@pve"], ["user", "show", "root@pam"], ["group", "list"], ["role", "list"], ["token", "list"], ["acl", "list"], ["permissions"]]) {
      const r = await access(...argv, "--json");
      expect(r.code).toBe(0);
      for (const secret of [SECRET, "Hunter2-secret", TFA_KEY, "JBSWY3DPEHPK3PXP", "test-secret-0000"]) expect(r.all).not.toContain(secret);
    }
  });
});
