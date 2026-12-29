/**
 * Access of Proxmox in the TUI (spec 0101, FR-008, AC-021 to AC-023): the lists
 * of users, groups, roles, tokens and permissions with their detail, every
 * change, the password that no frame, argument or file may have, the secret of
 * a token that is on the screen once, and the protection of the access in use.
 *
 * The server is a fake `fetch` (or a fake `pvesh`); the database and the vault
 * live in a temporary folder. No test reaches a network, a Proxmox server or
 * `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { parityRows } from "../parity";
import { addConnection, getConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { hasText, resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import * as data from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";
const PASSWORD = "Hunter2&+segredo";
/** Of a token that only exists here: the frames of the result have it. */
const SECRET = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const DAY = Date.UTC(2027, 11, 31) / 1000;
const PRIVILEGES = "Datastore.Allocate,Datastore.AllocateTemplate,Datastore.Audit,Permissions.Modify,SDN.Use,Sys.Audit,Sys.Modify,User.Modify,VM.Audit,VM.Config.Cloudinit,VM.Console,VM.GuestAgent.FileSystemMgmt,VM.PowerMgmt";

/** One node; root with the token of the connection, a person with two tokens and a user that is off. */
function cluster() {
  const names = (value: string | undefined) => (value ?? "").split(",").filter(Boolean);
  const self = {
    calls: [] as Array<{ method: string; path: string; form: Record<string, string>; url: string }>,
    users: [
      { userid: "root@pam", enable: 1, expire: 0, email: "root@example.com", groups: "admins", tokens: [{ tokenid: "setupvibe", privsep: 0, expire: 0 }] },
      { userid: "ana@pve", enable: 1, expire: DAY, firstname: "Ana", lastname: "Lima", email: "ana@example.com", comment: "Plantão", groups: "ops", tokens: [{ tokenid: "ci", privsep: 1, expire: DAY, comment: "Pipeline" }, { tokenid: "full", privsep: 0 }] },
      { userid: "backup@pve", enable: 0, groups: "" },
      { userid: "velho@pve", enable: 1, expire: 86400, groups: "" },
    ] as Array<Record<string, any>>,
    groups: [{ groupid: "admins", users: "root@pam" }, { groupid: "ops", comment: "Operação", users: "ana@pve" }] as Array<Record<string, any>>,
    roles: [
      { roleid: "Administrator", privs: PRIVILEGES, special: 1 },
      { roleid: "PVEAuditor", privs: "Datastore.Audit,Sys.Audit,VM.Audit", special: 1 },
      { roleid: "Operador", privs: "VM.Audit,VM.PowerMgmt,Datastore.Audit", special: 0 },
      { roleid: "Livre", privs: "VM.Audit", special: 0 },
    ] as Array<Record<string, any>>,
    acl: [
      { path: "/", type: "token", ugid: "root@pam!setupvibe", roleid: "Administrator", propagate: 1 },
      { path: "/vms", type: "group", ugid: "ops", roleid: "Operador", propagate: 1 },
      { path: "/vms/100", type: "user", ugid: "ana@pve", roleid: "PVEAuditor", propagate: 0 },
    ] as Array<Record<string, any>>,
    /** What Proxmox works out for each one, by path; 0 is allowed there and not below. */
    effective: {
      "ana@pve": { "/vms": { "VM.Audit": 1, "VM.PowerMgmt": 1, "Datastore.Audit": 1 }, "/vms/100": { "VM.Audit": 0, "Sys.Audit": 0, "Datastore.Audit": 0 } },
      "ana@pve!ci": { "/storage/local-lvm": { "Datastore.Audit": 1 } },
    } as Record<string, Record<string, Record<string, number>>>,
    /** Whether the token of the connection sees the whole access. */
    audit: true,
    user: (id: string) => self.users.find((u) => u.userid === id)!,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    hold: undefined as Promise<void> | undefined,
    holdReads: undefined as Promise<void> | undefined,
    /** Writes as `METHOD path` and form. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    reads: () => self.calls.filter((c) => c.method === "GET" && c.path.startsWith("/access/")).map((c) => c.path),
    write(method: string, path: string, form: Record<string, string>): unknown {
      const [, , what, name = "", , token = ""] = path.split("/");
      if (what === "acl") {
        const [type, ugid] = form.users ? ["user", form.users] : form.groups ? ["group", form.groups] : ["token", form.tokens];
        self.acl = self.acl.filter((a) => !(a.path === form.path && a.type === type && a.ugid === ugid && a.roleid === form.roles));
        if (form.delete !== "1") self.acl.push({ path: form.path, type, ugid, roleid: form.roles, propagate: Number(form.propagate ?? 1) });
        return null;
      }
      if (token) {
        const user = self.user(name);
        if (method === "DELETE") user.tokens = user.tokens.filter((t: any) => t.tokenid !== token);
        else if (method === "PUT") Object.assign(user.tokens.find((t: any) => t.tokenid === token), form);
        else {
          (user.tokens ??= []).push({ tokenid: token, ...form });
          return { "full-tokenid": `${name}!${token}`, value: SECRET, info: { privsep: form.privsep } };
        }
        return null;
      }
      const key = what === "users" ? "userid" : what === "groups" ? "groupid" : "roleid";
      const rows = self[what as "users" | "groups" | "roles"];
      if (method === "POST") {
        const { password: _password, ...row } = form;
        rows.push({ groups: "", users: "", special: 0, enable: 1, ...row });
      } else if (method === "DELETE") self[what as "users"] = rows.filter((r) => r[key] !== name);
      else Object.assign(rows.find((r) => r[key] === name)!, form);
      return null;
    },
    reply(method: string, path: string, form: Record<string, string>, url: string): { status?: number; body: Record<string, unknown> } {
      self.calls.push({ method, path, form, url });
      const ok = (found: unknown) => ({ body: { data: found } });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return { status: refusal.status, body: { data: null, message: refusal.message } };
      if (method !== "GET") return ok(self.write(method, path, form));
      if (path === "/access/users") return ok(self.users);
      if (path === "/access/groups") return ok(self.groups.map((g) => ({ ...g, users: self.users.filter((u) => names(u.groups).includes(g.groupid)).map((u) => u.userid).join(",") })));
      if (path === "/access/roles") return ok(self.roles);
      if (path === "/access/acl") return ok(self.acl);
      if (path === "/access/domains") return ok([{ realm: "pam", type: "pam", comment: "Linux" }, { realm: "pve", type: "pve" }]);
      if (path === "/access/permissions" && form.userid) {
        const held = self.effective[form.userid] ?? {};
        // A path without a permission of its own has what comes from above.
        const from = (at: string): Record<string, number> => held[at] ?? (at === "/" ? {} : from(at.slice(0, at.lastIndexOf("/")) || "/"));
        return ok(form.path ? { [form.path]: from(form.path) } : held);
      }
      // The token reads its own permissions with no path (spec 0121): it sees and manages everything here.
      if (path === "/access/permissions" && !form.path) return ok({ "/": { "VM.Audit": 1, "Sys.Audit": 1, "Datastore.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1 } });
      if (path === "/access/permissions") return ok({ [form.path!]: self.audit ? { "Sys.Audit": 1 } : {} });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }]);
      if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "192.168.1.10", local: 1, online: 1 }]);
      if (path === "/cluster/resources" && form.type === "storage") return ok([{ storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images", disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }]);
      if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web-01", node: "pve1", status: "running", cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 }]);
      const what = path.match(/^\/nodes\/pve1\/qemu\/100\/([\w/]+)$/)?.[1];
      if (what === "status/current") return ok({ vmid: 100, name: "web-01", status: "running", cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      if (what === "config") return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: "local-lvm:vm-100-disk-0,size=32G" });
      if (what === "cloudinit") return ok([]);
      return ok([]);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      if (init.method !== "GET") await self.hold;
      // The read of the own permissions of the token (spec 0121, no path) belongs to the list of servers, not to the access screen.
      else if (path.startsWith("/access/") && !(path === "/access/permissions" && !at.searchParams.has("path")) && !path.includes("/token/")) await self.holdReads;
      const { status, body } = self.reply(init.method, path, Object.fromEntries(new URLSearchParams(init.body ?? at.search)), url);
      return Response.json(body, { status: status ?? 200 });
    },
    /** `pvesh` prints only `data`. */
    pvesh: async (argv: string[]) => {
      const at = argv.indexOf("get");
      const form = Object.fromEntries(argv.flatMap((word, i) => (word.startsWith("--") && word !== "--output-format" ? [[word.slice(2), argv[i + 1]!]] : [])));
      return { code: 0, stdout: JSON.stringify(self.reply("GET", argv[at + 1]!, form, argv.join(" ")).body.data), stderr: "" };
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; local?: boolean; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pva-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  const db = openServiceDb({ path: join(dir, "service.db") });
  const server = cluster();
  before?.(server);
  const deps = { db, fetch: server.fetch as never, run: server.pvesh as never, isRoot: () => true, which: () => local, now: () => new Date("2026-12-26T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection(local ? { name: "casa", local: true } : { name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const key of Object.keys(proxmoxTuiDeps)) delete (proxmoxTuiDeps as Record<string, unknown>)[key];
    db.close();
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    rmSync(dir, { recursive: true, force: true });
  });
  /** Every frame that was drawn, to look for what none of them may have. */
  const frames: string[] = [];
  const frame = () => readFrame(ui);
  const render = async () => { await ui.renderOnce(); frames.push(frame()); };
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await render(); } };
  /** Draws until the text is on the screen; fails with the frame after fifteen seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await render(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  /** The last panel of each line without borders and line breaks, for a text that wraps. */
  const flat = () => frame().split("\n").map((l) => l.split("│").at(-2) ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(4, text.length - 1), y);
    await draw();
  };
  /** Every page of the panel, which a short terminal only shows with PgDn. */
  const pages = async (n = 5) => { let text = flat(); for (let i = 0; i < n; i++) { await key(PAGE_DOWN); text += flat(); } return text; };
  /** Tab until the field is on the screen, in a form that scrolls, and then a click on it. */
  const field = async (label: string) => {
    for (let i = 0; i < 24 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Walks a list of one choice until the item is the chosen one. */
  const choose = async (label: string, item: string) => {
    await field(label);
    for (let i = 0; i < 20; i++) await key("ARROW_UP");
    for (let i = 0; i < 20 && !frame().includes(`◉ ${item}`); i++) await key("ARROW_DOWN");
    if (!frame().includes(`◉ ${item}`)) throw new Error(`${item} is not chosen:\n${frame()}`);
  };
  /** Opens the access of the server on a list, and waits for it. */
  const access = async (list = "Usuários", first: string | RegExp = "▌ ana@pve ") => {
    await see("scsi0");
    await key("-");
    for (let i = 0; i < 5 && !frame().includes(`Acesso · casa · ${list}`); i++) await key("ARROW_RIGHT");
    await see(first);
  };
  /** Selects an item with the arrows and waits for the rest of it. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name} `);
    for (let i = 0; i < 12; i++) await key("k");
    for (let i = 0; i < 12 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
    await Bun.sleep(150);
    await draw();
    for (let i = 0; i < 30 && frame().includes("… lendo"); i++) { await Bun.sleep(20); await draw(); }
  };
  const bar = () => frame().split("\n")[height - 1]!;
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  await see("web-01");
  /** Every file of the data folder, with the database and the run logs, as text. */
  const files = () => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
  return { ui, db, server, width, height, frame, frames, files, flat, draw, see, key, type, click, pages, field, choose, access, pick, bar, pinned };
}

/** The password in the forms it may take: as it is, in an address and in a form. */
const FORMS = [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2)];

describe("The access of Proxmox in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the key opens the users, and the arrows go through the five lists`, async () => {
      const h = await fixture({ width, height });
      await h.access();
      expect(h.frame()).toContain("- · Acesso · casa · Usuários · 4");
      expect(h.frame()).toMatch(/▌ ana@pve .*● ligado/);
      await h.pick("backup@pve");
      expect(h.frame()).toMatch(/▌ backup@pve .*○ desligado/);
      await h.pick("velho@pve");
      expect(h.frame()).toMatch(/▌ velho@pve .*! vencido/);
      await h.pick("root@pam");
      expect(h.frame()).toMatch(/▌ ◆ esta conexão/);
      for (const [title, first] of [["Grupos · 2", "▌ admins "], ["Papéis · 4", "▌ Administrator "], ["Tokens · 3", "▌ ana@pve!ci "], ["Permissões · 3", "▌ / "], ["Usuários · 4", "▌ root@pam "]] as const) {
        await h.key("ARROW_RIGHT");
        await h.see(first);
        expect(h.frame()).toContain(`Acesso · casa · ${title}`);
      }
      await h.key("ARROW_LEFT");
      await h.see("Permissões · 3");
      expect(h.server.sent()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · 1/1");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the detail of a user has its data, groups, tokens and permissions`, async () => {
      const h = await fixture({ width, height });
      await h.access();
      await h.pick("ana@pve");
      const text = await h.pages(4);
      for (const part of [/Nome Ana Lima/, /E-mail ana@example\.com/, /Grupos ops/, /Validade 2027-12-31/, /Comentário Plantão/, /ana@pve!ci/, /ana@pve!full/, /\/vms Operador · pelo grupo ops/, /\/vms\/100 PVEAuditor · só neste caminho/]) expect(text).toMatch(part);
      for (const part of [/i +alterar/, /d +remover/]) expect(h.bar()).toMatch(part);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the detail of a role has its privileges by area and where it is used`, async () => {
      const h = await fixture({ width, height });
      await h.access("Papéis", "▌ Administrator ");
      expect(h.frame()).toMatch(/▌ Administrator .*◇ do Proxmox/);
      await h.pick("Operador");
      expect(h.frame()).toMatch(/▌ Operador .*● próprio/);
      const text = await h.pages(4);
      for (const part of [/Datastore Datastore\.Audit/, /VM VM\.Audit, VM\.PowerMgmt/, /\/vms @ops/]) expect(text).toMatch(part);
    });
  }

  // SPECSFY: AC-021
  test("AC-021 only the open list is read, and the filter looks in the names and in the texts", async () => {
    const h = await fixture();
    await h.see("scsi0");
    h.server.calls = [];
    await h.access();
    expect(h.server.reads()).not.toContain("/access/roles");
    expect(h.server.reads()).not.toContain("/access/groups");
    await h.key("/");
    await h.type("lima");
    expect(h.frame()).toContain("Usuários · 1/4");
    expect(h.frame()).toContain("▌ ana@pve ");
    await h.key("RETURN");
    expect(h.frame()).toContain("Usuários · 1/4");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Usuários · 4");
    await h.key("/");
    await h.type("zzz");
    expect(h.frame()).toContain("Nada corresponde ao filtro");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Usuários · 4");
    // The filter of the guests is another one.
    await h.key("ESCAPE");
    await h.see("Máquinas · 1/1");
    await h.key("-");
    await h.key("ARROW_RIGHT");
    await h.see("▌ admins ");
    expect(h.server.reads()).toContain("/access/groups");
  });

  // SPECSFY: AC-021
  test("AC-021 no frame has a password or the secret of a token that exists", async () => {
    const h = await fixture({ width: 200, height: 60, before: (server) => {
      Object.assign(server.user("ana@pve"), { comment: `password=${PASSWORD}`, keys: "x!oath-JBSWY3DPEHPK3PXP" });
      server.user("ana@pve").tokens[0].value = SECRET;
    } });
    await h.access();
    await h.pick("ana@pve");
    for (let i = 0; i < 5; i++) { await h.key("ARROW_RIGHT"); await Bun.sleep(150); await h.draw(); }
    const seen = h.frames.join("\n");
    for (const secret of [...FORMS, SECRET, "JBSWY3DPEHPK3PXP"]) expect(seen).not.toContain(secret);
  });
});

/** Opens the form of a new user and fills the fields that are not the password. */
async function newUser(h: Awaited<ReturnType<typeof fixture>>) {
  await h.key("n");
  await h.see("Novo usuário em casa");
  await h.field("Usuário");
  await h.type("bia");
  await h.choose("Realm", "pve");
}

describe("What is in effect, in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: what is in effect of a user is by path and by area, and only of one path when asked`, async () => {
      const h = await fixture({ width, height });
      await h.access();
      await h.pick("ana@pve");
      await h.key("p");
      await h.see("Permissões efetivas · ana@pve");
      await h.see("só neste caminho");
      if (width === 100) await h.pinned("access-effective");
      const text = await h.pages(3);
      for (const part of [/\/vms Datastore Datastore\.Audit VM VM\.Audit, VM\.PowerMgmt/, /\/vms\/100 .*Sys Sys\.Audit/]) expect(text).toMatch(part);
      await h.key("/");
      await h.see("Permissões efetivas de ana@pve");
      expect(h.frame()).not.toContain("Ver o plano");
      await h.type("vms");
      await h.key("RETURN");
      expect(h.frame()).toContain("Comece com /");
      await h.key("ESCAPE");
      await h.key("/");
      await h.type("/vms/200");
      await h.key("RETURN");
      await h.see("ana@pve · /vms/200");
      await h.see("VM.PowerMgmt");
      expect(h.frame()).not.toContain("só neste caminho");
      expect(h.server.calls.at(-1)!.form).toEqual({ userid: "ana@pve", path: "/vms/200" });
      // The first Esc takes the path away and the second one goes back to the list.
      await h.key("ESCAPE");
      await h.see("só neste caminho");
      await h.key("ESCAPE");
      await h.see("▌ ana@pve ");
      expect(h.server.sent()).toEqual([]);
    });
  }

  // SPECSFY: AC-021
  test("AC-021 what is in effect of a token opens with a click, and is in the bar and in the help", async () => {
    const h = await fixture();
    await h.access("Tokens", "▌ ana@pve!ci ");
    expect(h.bar()).toMatch(/p +efetivas/);
    await h.key("?");
    await h.see("efetivas");
    await h.key("?");
    await h.click("[p] Permissões efetivas");
    await h.see("Permissões efetivas · ana@pve!ci");
    await h.see("/storage/local-lvm");
    expect(h.frame()).not.toContain("VM.PowerMgmt");
    expect(h.server.calls.at(-1)!.form).toEqual({ userid: "ana@pve!ci" });
    expect(h.bar()).toMatch(/\/ +caminho/);
    await h.click("[Esc] Voltar");
    await h.see("▌ ana@pve!ci ");
  });

  // SPECSFY: AC-021
  test("AC-021 what is in effect has words for reading, for nothing and for a path with nothing", async () => {
    let free = () => {};
    const h = await fixture();
    await h.access();
    await h.pick("backup@pve");
    h.server.holdReads = new Promise((resolve) => { free = resolve; });
    await h.key("p");
    await h.see("… Lendo as permissões efetivas");
    free();
    await h.see("Nada vale para backup@pve");
    await h.key("ESCAPE");
    await h.pick("ana@pve");
    await h.key("p");
    await h.see("só neste caminho");
    await h.key("/");
    await h.type("/storage");
    await h.key("RETURN");
    await h.see("Nada vale para ana@pve em /storage");
  });

  // SPECSFY: AC-021
  test("AC-021 without the privilege, what is in effect of someone else says which one is missing", async () => {
    const h = await fixture();
    await h.access();
    await h.pick("ana@pve");
    h.server.fail["GET /access/permissions"] = { status: 403, message: "Permission check failed" };
    await h.key("p");
    await h.see("O token não tem permissão para isto.");
    expect(h.frame()).toContain("Sys.Audit em /access");
    delete h.server.fail["GET /access/permissions"];
    await h.key("u");
    await h.see("só neste caminho");
  });

  // SPECSFY: AC-021
  test("AC-021 what is in effect is not offered for a group, a role or a permission", async () => {
    const h = await fixture();
    await h.access("Grupos", "▌ admins ");
    for (const first of ["▌ admins ", "▌ Administrator "]) {
      await h.see(first);
      expect(h.frame()).not.toContain("[p]");
      expect(h.bar()).not.toContain("efetivas");
      await h.key("p");
      expect(h.frame()).toContain(first);
      await h.key("ARROW_RIGHT");
    }
    await h.see("▌ ana@pve!ci ");
    await h.key("ARROW_RIGHT");
    await h.see("▌ / ");
    expect(h.frame()).not.toContain("[p]");
    expect(parityRows("linux").flatMap((row) => row.actions).find((a) => a.label === "proxmox access permissions")?.key).toBe("p");
  });
});

describe("Changing the access in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the password of a new user is hidden, goes by the input of the command and is in no frame, argument or file`, async () => {
      const run = spyOn(data, "runProxmox");
      cleanup.push(() => run.mockRestore());
      const h = await fixture({ width, height });
      h.server.fail["POST /access/users"] = { status: 500, message: `create user failed: password=${PASSWORD}` };
      await h.access();
      await newUser(h);
      await h.field("Senha");
      await h.type(PASSWORD.slice(0, 5));
      await h.ui.mockInput.pasteBracketedText(`${PASSWORD.slice(5)}\n`);
      await h.draw();
      expect(h.frame()).toMatch(new RegExp(`Senha +•{${PASSWORD.length}}▏`));
      await h.field("Grupos · 0/2");
      await h.key("ARROW_DOWN");
      await h.key(" ");
      expect(h.frame()).toContain("■ ops");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const plan = await h.pages(4);
      for (const part of [/Senha senha definida/, /Grupos ops/, /POST \/access\/users/, /--\s*password-\s*stdin/]) expect(plan).toMatch(part);
      expect(h.server.sent()).toEqual([]);
      await h.key("n");
      await h.see("✗ Criar usuário");
      await h.pages(2);
      // The form comes back as it was filled, without the password.
      await h.key("RETURN");
      await h.see("Novo usuário em casa");
      expect(h.frame()).toMatch(/Usuário +bia/);
      await h.field("Senha");
      expect(h.frame()).not.toContain("•");
      expect(h.frame()).toContain("Digite a senha de novo");
      h.server.fail = {};
      await h.type(PASSWORD);
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      await h.key("n");
      await h.see("✓ Criar usuário");
      await h.pages(2);
      expect(h.server.sent().at(-1)).toEqual(["POST /access/users", { userid: "bia@pve", groups: "ops", password: PASSWORD }]);
      const writes = run.mock.calls.filter(([request]) => request.path.includes("create"));
      expect(writes).toHaveLength(4);
      for (const [request, extra] of writes) {
        expect(request.options["password-stdin"]).toBe(true);
        expect(extra?.secret).toBe(PASSWORD);
      }
      const seen = [h.frames.join("\n"), JSON.stringify(run.mock.calls.map(([request]) => request)), h.files(), ...h.server.calls.map((c) => c.url)].join("\n");
      for (const secret of FORMS) expect(seen.includes(secret)).toBe(false);
      await h.key("RETURN");
      await h.see("▌ bia@pve ");
    });
  }

  // SPECSFY: AC-022
  test("AC-022 the password is only for a realm that keeps it, and one typed before the realm changed does not go", async () => {
    const run = spyOn(data, "runProxmox");
    cleanup.push(() => run.mockRestore());
    const h = await fixture();
    await h.access();
    await newUser(h);
    await h.field("Senha");
    await h.type(PASSWORD);
    await h.choose("Realm", "pam");
    expect(h.frame()).not.toMatch(/│ {2}Senha/);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(await h.pages(2)).toContain("Só entra se houver um usuário com o mesmo nome");
    expect(run.mock.calls.at(-1)![1]?.secret).toBeUndefined();
    expect(run.mock.calls.at(-1)![0].options["password-stdin"]).toBeUndefined();
    await h.key("n");
    await h.see("✓ Criar usuário");
    expect(h.server.sent()).toEqual([["POST /access/users", { userid: "bia@pam" }]]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the secret of a new token is on the screen once, with the notice, and nowhere after it closes`, async () => {
      const run = spyOn(data, "runProxmox");
      cleanup.push(() => run.mockRestore());
      const h = await fixture({ width, height });
      await h.access("Tokens", "▌ ana@pve!ci ");
      await h.key("n");
      await h.see("Novo token em casa");
      await h.choose("Usuário", "ana@pve");
      await h.field("Nome");
      await h.type("deploy");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const plan = await h.pages(3);
      for (const part of [/Privilégios separados/, /POST \/access\/users\/ana@pve\/token\/deploy/]) expect(plan).toMatch(part);
      expect(h.frames.join("\n")).not.toContain(SECRET);
      await h.key("n");
      await h.see("✓ Criar token");
      expect(h.frame()).toContain(SECRET);
      expect(h.flat()).toContain("Copie agora: o segredo não será mostrado de novo.");
      await h.pinned("access-token-result");
      const shown = h.frames.length;
      await h.key("RETURN");
      await h.see("▌ ana@pve!deploy ");
      for (const step of ["ESCAPE", "-", "ARROW_RIGHT", "ARROW_LEFT"]) await h.key(step);
      await h.see("▌ ana@pve!");
      expect(h.frames.slice(shown).join("\n")).not.toContain(SECRET);
      expect(JSON.stringify(run.mock.calls.map(([request]) => request))).not.toContain(SECRET);
      expect(h.files()).not.toContain(SECRET);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 leaving the tab closes the result with the secret, and so does a click on the list", async () => {
    const h = await fixture();
    const make = async (name: string) => {
      await h.key("n");
      await h.see("Novo token em casa");
      await h.choose("Usuário", "ana@pve");
      await h.field("Nome");
      await h.type(name);
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      await h.key("n");
      await h.see(SECRET);
    };
    await h.access("Tokens", "▌ ana@pve!ci ");
    await make("um");
    await h.click("  ana@pve!full ");
    expect(h.frame()).not.toContain(SECRET);
    await make("dois");
    const shown = h.frames.length;
    await h.click("Voltar");
    await h.draw();
    expect(h.frame()).not.toContain("Acesso · casa");
    await h.click("Proxmox");
    if (!h.frame().includes("Acesso · casa")) await h.key("RETURN");
    await h.see("Acesso · casa");
    await h.draw();
    expect(h.frames.slice(shown + 3).join("\n")).not.toContain(SECRET);
  });

  // SPECSFY: AC-022
  test("AC-022 a token saved as a connection does not show its secret and names the connection", async () => {
    const h = await fixture();
    await h.access("Tokens", "▌ ana@pve!ci ");
    await h.key("n");
    await h.see("Novo token em casa");
    await h.choose("Usuário", "ana@pve");
    await h.field("Nome");
    await h.type("deploy");
    await h.field("Guardar como conexão");
    await h.key(" ");
    await h.field("Nome da conexão");
    await h.type("casa2");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(await h.pages(2)).toMatch(/Conexão nova casa2/);
    await h.key("n");
    await h.see("✓ Criar token");
    expect(h.flat()).toContain("A conexão casa2 foi criada com este token.");
    expect(h.frames.join("\n")).not.toContain(SECRET);
    expect(h.files()).not.toContain(SECRET);
    expect(getConnection("casa2", proxmoxTuiDeps)?.tokenId).toBe("ana@pve!deploy");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: giving and taking a permission go through plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.access("Permissões", "▌ / ");
      await h.key("n");
      await h.see("Dar permissão em casa");
      await h.field("Caminho");
      await h.type("/storage/local-lvm");
      await h.choose("Papel", "PVEAuditor");
      await h.field("Quem recebe");
      await h.key(" ");
      await h.choose("Grupo", "ops");
      await h.field("Propagar");
      await h.key(" ");
      await h.pinned("access-grant");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const text = await h.pages(3);
      for (const part of [/Caminho \/storage\/local-lvm/, /Papel PVEAuditor/, /Quem recebe Grupo ops/, /Propaga não/, /PUT \/access\/acl/]) expect(text).toMatch(part);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Dar permissão");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Dar permissão");
      expect(h.server.sent()).toEqual([["PUT /access/acl", { path: "/storage/local-lvm", roles: "PVEAuditor", groups: "ops", propagate: "0" }]]);
      await h.key("RETURN");
      await h.see("▌ /storage/local-lvm ");
      await h.key("d");
      await h.see("Tecle d de novo");
      await h.key("d");
      await h.see("✓ Tirar permissão");
      expect(h.server.sent()[1]).toEqual(["PUT /access/acl", { path: "/storage/local-lvm", roles: "PVEAuditor", groups: "ops", delete: "1" }]);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 a change of a user has no password, has the current and the new value, and without a change it does not run", async () => {
    const h = await fixture();
    await h.access();
    await h.pick("ana@pve");
    await h.key("i");
    await h.see("Alterar ana@pve");
    expect(h.frame()).not.toMatch(/│ {2}(?:Nova s|S)enha/);
    expect(h.frame()).toContain("pveum passwd ana@pve");
    await h.key("RETURN");
    await h.see("Nada mudou");
    await h.field("Validade");
    await h.key(" ");
    await h.field("Grupos · 1/2");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.pages(2);
    expect(text).toMatch(/Grupos ops → admins, ops/);
    expect(text).toMatch(/Validade 2027-12-31 → sem validade/);
    await h.key("i");
    await h.see("✓ Alterar usuário");
    expect(h.server.sent()).toEqual([["PUT /access/users/ana@pve", { groups: "admins,ops", expire: "0" }]]);
  });

  // SPECSFY: AC-022
  test("AC-022 groups and roles are created, changed and removed", async () => {
    const h = await fixture();
    await h.access("Grupos", "▌ admins ");
    await h.key("n");
    await h.see("Novo grupo em casa");
    await h.type("dev");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar grupo");
    await h.key("RETURN");
    await h.see("▌ dev ");
    await h.key("i");
    await h.see("Alterar dev");
    await h.type("Times");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Comentário vazio → Times/);
    await h.key("i");
    await h.see("✓ Alterar grupo");
    await h.key("RETURN");
    await h.pick("ops");
    await h.key("d");
    await h.see("Tecle d de novo");
    const gone = await h.pages(2);
    for (const part of [/ana@pve perde o que o grupo pode/, /\/vms Operador/]) expect(gone).toMatch(part);
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("▌ Administrator ");
    await h.key("n");
    await h.see("Novo papel em casa");
    await h.type("Leitor");
    await h.field("Privilégios · 0/13");
    // The area of each group of privileges is beside its first one.
    expect(h.frame()).toMatch(/Datastore +□ Datastore\.Allocate/);
    for (let i = 0; i < 5; i++) await h.key("ARROW_DOWN");
    await h.key(" ");
    expect(h.frame()).toMatch(/Sys +■ Sys\.Audit/);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar papel");
    await h.key("RETURN");
    await h.pick("Operador");
    await h.key("i");
    await h.see("Alterar Operador");
    await h.field("Privilégios · 3/13");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const role = await h.pages(2);
    for (const part of [/Entram Datastore\.Allocate/, /Muda na hora o que o papel permite em: \/vms \(@ops\)/]) expect(role).toMatch(part);
    await h.key("i");
    await h.see("✓ Alterar papel");
    expect(h.server.sent().map(([request]) => request)).toEqual(["POST /access/groups", "PUT /access/groups/dev", "POST /access/roles", "PUT /access/roles/Operador"]);
  });

  // SPECSFY: AC-022
  test("AC-022 a removal of a user says what goes along, and a refusal of Proxmox shows the cause", async () => {
    const h = await fixture({ before: (server) => { server.fail["DELETE /access/users/ana@pve"] = { status: 403, message: "Permission check failed (/access/groups, User.Modify)" }; } });
    await h.access();
    await h.pick("ana@pve");
    await h.key("d");
    await h.see("Tecle d de novo");
    const text = await h.pages(3);
    for (const part of [/Tokens ana@pve!ci, ana@pve!full/, /\/vms\/100 PVEAuditor/, /O que usa os tokens de API dele para de funcionar/]) expect(text).toMatch(part);
    await h.key("d");
    await h.see("✗ Remover usuário");
    expect(h.flat()).toContain("User.Modify em /access/groups");
    await h.key("RETURN");
    h.server.fail = {};
    await h.key("d");
    await h.see("Tecle d de novo");
    await h.key("d");
    await h.see("✓ Remover usuário");
    await h.key("RETURN");
    await h.see("Usuários · 3");
  });

  // SPECSFY: AC-022
  test("AC-022 a change of a token and of a permission has only what may change", async () => {
    const h = await fixture();
    await h.access("Tokens", "▌ ana@pve!ci ");
    await h.key("i");
    await h.see("Alterar ana@pve!ci");
    for (const fixed of [/│ {2}Usuário/, /│ {2}Nome/, /│ {2}Guardar/]) expect(h.frame()).not.toMatch(fixed);
    await h.field("Privilégios");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Privilégios separados → os do usuário/);
    await h.key("i");
    await h.see("✓ Alterar token");
    await h.key("RETURN");
    await h.key("ARROW_RIGHT");
    await h.see("▌ / ");
    await h.pick("/vms/100");
    await h.key("i");
    await h.see("Alterar permissão em /vms/100");
    expect(h.frame()).not.toMatch(/│ {2}(?:Caminho|Papel|Quem)/);
    await h.key("RETURN");
    await h.see("Nada mudou");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Propaga não → sim/);
    await h.key("i");
    await h.see("✓ Alterar permissão");
    expect(h.server.sent()).toEqual([["PUT /access/users/ana@pve/token/ci", { privsep: "0" }], ["PUT /access/acl", { path: "/vms/100", roles: "PVEAuditor", users: "ana@pve" }]]);
  });
});

describe("Keys, states, protection, parity and frames of the access", () => {
  // SPECSFY: AC-023
  test("AC-023 the key is in the bar and in the help, with ? and q, and the panel has the keys of its actions", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    await h.key("c");
    expect(h.bar()).toMatch(/ - +acesso/);
    await h.key("g");
    await h.key("?");
    await h.see(/- +acesso/);
    await h.key("ESCAPE");
    await h.access();
    for (const part of [/n +criar/, /i +alterar/, /d +remover/, /←→ +lista/, /\/ +filtr/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
    await h.key("?");
    for (const part of [/n +criar/, /d +remover/, /←→ +lista/]) expect(h.frame()).toMatch(part);
    await h.key("ESCAPE");
    // It also opens from the panels that take the place of the guests, and they open from it.
    for (const other of [";", "y", "h", "=", "c"]) { await h.key(other); await h.key("-"); await h.see("- · Acesso · casa"); }
  });

  // SPECSFY: AC-023
  test("AC-023 80×24: ? and q stay in the bar", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.access();
    for (const part of [/n +criar/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
  });

  for (const [width, height] of [[80, 24], [120, 40]] as const) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: the mouse does what the keys do`, async () => {
      const h = await fixture({ width, height });
      await h.see("scsi0");
      await h.click("192.168.1.10:8006");
      for (let i = 0; i < 4 && !h.frame().includes("[-] Acesso"); i++) await h.key(PAGE_DOWN);
      await h.click("[-] Acesso");
      await h.see("▌ ana@pve ");
      const top = async () => { for (let i = 0; i < 6 && !h.frame().includes("[n] "); i++) await h.key(PAGE_UP); };
      await h.click("[i] Alterar");
      await h.see("Alterar ana@pve");
      await h.click(" Cancelar ");
      await top();
      await h.click("[d] Remover");
      await h.see("Tecle d de novo");
      await h.click("[Esc] Cancelar");
      await top();
      await h.click("○ Papéis");
      await h.see("▌ Administrator ");
      for (let i = 0; i < 8 && !h.frame().includes("  Livre "); i++) await h.key(PAGE_DOWN);
      await h.click("  Livre ");
      await h.see("▌ Livre ");
      await top();
      await h.click("[n] Novo papel");
      await h.see("Novo papel em casa");
      await h.click(" Cancelar ");
      expect(h.server.sent()).toEqual([]);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 the 22 commands have the key of the TUI in the parity table", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions.filter((a) => /access/.test(a.label) || a.command?.[1] === "access");
      expect(actions, edition).toHaveLength(22);
      const keys = (test: (command: string[]) => boolean) => new Set(actions.filter((a) => a.command && test(a.command)).map((a) => a.key));
      expect(new Set(actions.filter((a) => !a.command && a.label !== "proxmox access permissions").map((a) => a.key))).toEqual(new Set(["-"]));
      expect(keys((c) => c[3] === "create" || c[3] === "grant")).toEqual(new Set(["n"]));
      expect(keys((c) => c[3] === "set")).toEqual(new Set(["i"]));
      expect(keys((c) => c[3] === "remove" || c[3] === "revoke")).toEqual(new Set(["d"]));
    }
  });

  // SPECSFY: AC-023
  test("AC-023 removing the user and the token of the connection, and a role of Proxmox, is not offered", async () => {
    const h = await fixture();
    await h.access();
    await h.pick("root@pam");
    expect(h.bar()).toMatch(/ i +alterar/);
    expect(h.bar()).not.toMatch(/ d +remover/);
    expect(h.frame()).not.toContain("[d] Remover");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("Esta conexão usa este usuário");
    await h.key("ESCAPE");
    await h.key("i");
    await h.see("Alterar root@pam");
    expect(h.frame()).not.toMatch(/│ {2}Ligado/);
    await h.key("ESCAPE");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ Administrator ");
    expect(h.bar()).not.toMatch(/ i +alterar| d +remover/);
    await h.key("i");
    await h.see("Este papel vem com o Proxmox");
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("▌ ana@pve!ci ");
    await h.pick("root@pam!setupvibe");
    expect(h.bar()).not.toMatch(/ d +remover/);
    expect(h.server.sent()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: taking the permission of the connection is refused until its name is typed, which allows it`, async () => {
      const run = spyOn(data, "runProxmox");
      cleanup.push(() => run.mockRestore());
      const h = await fixture({ width, height });
      await h.access("Permissões", "▌ / ");
      await h.key("d");
      await h.see("Digite o nome da conexão casa");
      expect(h.flat()).toContain("O SetupVibe pode perder o acesso a este servidor.");
      await h.type("cas");
      await h.key("RETURN");
      await h.see("não confere com casa");
      expect(h.server.sent()).toEqual([]);
      await h.type("a");
      await h.key("RETURN");
      await h.see("✓ Tirar permissão");
      expect(run.mock.calls.at(-1)![0].options["allow-self"]).toBe(true);
      expect(h.server.sent()).toHaveLength(1);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 leaving a group, removing it and separating the token of the connection also ask for the name", async () => {
    const h = await fixture({ before: (server) => { server.acl.push({ path: "/", type: "group", ugid: "admins", roleid: "Administrator", propagate: 1 }); } });
    await h.access();
    await h.pick("root@pam");
    await h.key("i");
    await h.see("Alterar root@pam");
    await h.field("Grupos · 1/2");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Digite o nome da conexão casa");
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("▌ admins ");
    await h.key("d");
    await h.see("Digite o nome da conexão casa");
    await h.key("ESCAPE");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ ana@pve!ci ");
    await h.pick("root@pam!setupvibe");
    await h.key("i");
    await h.see("Alterar root@pam!setupvibe");
    await h.field("Privilégios");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Digite o nome da conexão casa");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 a role in use is not removed, and the refusal has the places", async () => {
    const h = await fixture();
    await h.access("Papéis", "▌ Administrator ");
    await h.pick("Operador");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("O papel Operador está em uso. Tire antes estas permissões: /vms (@ops)");
    await h.key("d");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 reading, an empty list and a list that may not be whole", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => { server.groups = []; server.audit = false; server.holdReads = new Promise((resolve) => { free = resolve; }); } });
    await h.access("Usuários", "… Lendo os usuários");
    await h.key("ARROW_RIGHT");
    await h.see("… Lendo os grupos");
    free();
    await h.see("Nenhum grupo");
    expect(h.frame()).toContain("Um grupo recebe a permissão uma vez");
    expect(h.frame()).toContain("! A lista pode estar incompleta");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a read that fails says the cause, and the lack of permission names the privilege`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.fail["GET /access/users"] = { status: 403, message: "Permission check failed" }; } });
      await h.access("Usuários", "✗ com erro");
      expect(h.flat()).toContain("O token não tem permissão para isto.");
      expect(h.flat()).toContain("Sys.Audit em /access/groups");
      expect(h.bar()).not.toMatch(/n +criar/);
      h.server.fail = { "GET /access/users": { status: 500, message: "got timeout" } };
      await h.key("u");
      await h.see("(status 500)");
      h.server.fail = {};
      await h.key("u");
      await h.see("▌ ana@pve ");
    });
  }

  // SPECSFY: AC-023
  test("AC-023 values that Proxmox would not take are refused in the form, before any request", async () => {
    const h = await fixture();
    await h.access();
    await h.key("n");
    await h.see("Novo usuário em casa");
    await h.key("RETURN");
    await h.see("✗ Use um nome sem espaço");
    await h.type("ana");
    await h.choose("Realm", "pve");
    await h.key("RETURN");
    await h.see("ana@pve já existe neste servidor");
    await h.field("Usuário");
    await h.type("2");
    await h.field("Senha");
    await h.type("curta");
    await h.key("RETURN");
    await h.see("✗ A senha tem de 8 a 64 caracteres");
    for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
    await h.field("E-mail");
    await h.type("ana");
    await h.key("RETURN");
    await h.see("✗ Este e-mail não é válido");
    await h.type("@example.com");
    await h.field("Validade");
    await h.key(" ");
    await h.field("Acaba em");
    await h.type("2027-02-30");
    await h.key("RETURN");
    await h.see("✗ Use uma data que existe");
    await h.key("ARROW_DOWN");
    expect(h.frame()).toMatch(/Acaba em +\d{4}-\d{2}-\d{2}/);
    await h.field("Comentário");
    await h.type("password=abc");
    await h.key("RETURN");
    await h.see("✗ Não escreva senha nem segredo aqui");
    await h.key("ESCAPE");
    for (let i = 0; i < 4; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ / ");
    await h.key("n");
    await h.see("Dar permissão em casa");
    await h.type("/nada");
    await h.key("RETURN");
    await h.see("✗ O Proxmox não tem permissões neste caminho");
    await h.key("ARROW_DOWN");
    expect(h.frame()).toMatch(/Caminho +\/ /);
    await h.key("RETURN");
    await h.see("✗ Escolha uma opção");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 a local connection takes no password and saves no token as a connection", async () => {
    const h = await fixture({ local: true });
    await h.access();
    await newUser(h);
    expect(h.frame()).not.toMatch(/│ {2}Senha/);
    expect(h.frame()).toContain("pveum passwd");
    await h.key("ESCAPE");
    for (let i = 0; i < 3; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ ana@pve!ci ");
    await h.key("n");
    await h.see("Novo token em casa");
    expect(h.frame()).not.toContain("Guardar como conexão");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: frames of the users and of the permissions`, async () => {
      const h = await fixture({ width, height });
      await h.access();
      await h.pick("ana@pve");
      await h.pinned("access-users");
      await h.key("ARROW_LEFT");
      await h.see("▌ / ");
      await h.pick("/vms");
      await h.pinned("access-permissions");
    });

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-023
      test(`AC-023 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long texts keep the panels whole in every state, and no text has the color of its ground`, async () => {
        const long = "uma-pessoa-com-um-nome-de-usuario-bem-comprido@pve";
        const h = await fixture({ width, height, en, theme, before: (server) => {
          server.audit = false;
          server.users.push({ userid: long, enable: 1, email: "um.endereco.de.email.bem.comprido.para.quebrar@um-dominio-comprido.example.com", comment: "Um comentário que não cabe em uma linha de nenhum terminal de oitenta colunas, para ver onde ele quebra", groups: "admins,ops", tokens: [{ tokenid: "um-token-com-um-nome-comprido-tambem", privsep: 1 }] });
          server.acl.push({ path: "/storage/um-armazenamento-com-um-nome-comprido-para-quebrar", type: "token", ugid: `${long}!um-token-com-um-nome-comprido-tambem`, roleid: "Administrator", propagate: 0 }, { path: "/", type: "user", ugid: long, roleid: "Administrator", propagate: 1 });
          server.effective[long] = { "/": { "VM.Audit": 1 }, "/storage/um-armazenamento-com-um-nome-comprido-para-quebrar": Object.fromEntries(PRIVILEGES.split(",").map((p, i) => [p, i % 2])) };
        } });
        /** Every line of the panels has as many columns as the terminal lets, and nothing is drawn as a key or a hole. */
        const whole = (state: string) => {
          const lines = h.frame().split("\n").slice(3, height - 1);
          for (const line of lines.filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), `${state}\n${h.frame()}`).toMatch(/[│╮╯]$/);
          expect(h.frame(), state).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
          for (const { spans } of h.ui.captureSpans().lines) for (const span of spans) if (/[\p{L}\d]/u.test(span.text) && span.bg.a > 0) expect(span.fg.equals(span.bg), `${state}: ${span.text}`).toBe(false);
        };
        await h.see("scsi0");
        await h.key("-");
        await h.see("▌ ana@pve ");
        whole("users");
        for (let i = 0; i < 3; i++) await h.key("j");
        await Bun.sleep(150);
        await h.draw();
        whole("long user");
        await h.key(PAGE_DOWN);
        whole("long user scrolled");
        await h.key("n");
        await h.see(en ? "New user on casa" : "Novo usuário em casa");
        whole("new user");
        await h.key("RETURN");
        whole("form with an error");
        await h.key("ESCAPE");
        await h.key("i");
        await h.see(en ? "Edit uma-pessoa" : "Alterar uma-pessoa");
        whole("edit user");
        await h.key("ESCAPE");
        await h.key("d");
        await h.see(en ? "Press d again" : "Tecle d de novo");
        whole("removal");
        h.server.fail[`DELETE /access/users/${long}`] = { status: 500, message: "got timeout" };
        await h.key("d");
        await h.see(en ? "✗ Remove user" : "✗ Remover usuário");
        whole("failure");
        await h.key("ESCAPE");
        await h.key("p");
        await h.see("/storage/um-armazenamento");
        whole("effective");
        await h.key("/");
        await h.see(en ? "Effective permissions of" : "Permissões efetivas de");
        whole("effective path");
        await h.key("ESCAPE");
        await h.key("ESCAPE");
        for (const first of ["▌ admins ", "▌ Administrator ", "▌ ana@pve!ci ", "▌ / "]) {
          await h.key("ARROW_RIGHT");
          await h.see(first);
          await Bun.sleep(150);
          await h.draw();
          whole(first);
          await h.key("n");
          await h.see(first === "▌ admins " ? (en ? "New group" : "Novo grupo") + (en ? " on" : " em") : first === "▌ Administrator " ? (en ? "New role on" : "Novo papel em") : first === "▌ / " ? (en ? "Give permission on" : "Dar permissão em") : en ? "New token on" : "Novo token em");
          whole(`${first} form`);
          await h.key("ESCAPE");
        }
        await h.pick("/");
        await h.key("d");
        await h.see(en ? "Type the name of the connection casa" : "Digite o nome da conexão casa");
        whole("own access");
      });
    }
  }

  // SPECSFY: AC-023
  test("AC-023 every text of the access exists in the two languages, out of the ones the web loads", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.ac."));
    expect(keys.length).toBeGreaterThan(60);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
    }
  });
});
