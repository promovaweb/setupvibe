/**
 * Defined storages in the Proxmox module of the TUI (spec 0100, FR-006, AC-021
 * to AC-023): the list with their detail, and creating, changing and removing
 * one, with the password that no frame, argument or file may have.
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
import { addConnection } from "../proxmox/connections";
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
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");

/** Two nodes with a folder, an LVM thin with the disks of two machines, an NFS with backups, a PBS, a CIFS of guests and a Ceph. */
function cluster() {
  const guest = (vmid: number, type: string, name: string, node = "pve1") => ({ vmid, type, name, node, status: "running", cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 });
  const size = (total: number, used: number) => ({ total: total * GB, used: used * GB, avail: (total - used) * GB });
  const self = {
    calls: [] as Array<{ method: string; path: string; form: Record<string, string>; url: string }>,
    nodes: [["pve1", "online"], ["pve2", "online"]] as Array<[string, string]>,
    guests: [guest(100, "qemu", "web-01"), guest(200, "lxc", "cache")] as Array<Record<string, any>>,
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,backup" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images,rootdir", nodes: "pve1" },
      { storage: "nas", type: "nfs", server: "192.168.1.5", export: "/volume1/pve", options: "vers=4.2", content: "backup,iso", shared: 1, "prune-backups": "keep-last=3" },
      { storage: "pbs", type: "pbs", server: "192.168.1.9", datastore: "casa", username: "backup@pbs", fingerprint: FINGERPRINT, content: "backup", shared: 1, "encryption-key": "1" },
      { storage: "publico", type: "cifs", server: "192.168.1.5", share: "pub", content: "iso", shared: 1, disable: 1 },
      { storage: "vms-ceph", type: "rbd", pool: "vms", content: "images", shared: 1 },
    ] as Array<Record<string, any>>,
    get: (name: string) => self.storages.find((s) => s.storage === name)!,
    /** Use by storage, or by `node/storage`; null is a node that does not reach it. */
    use: { local: size(100, 40), "pve2/local": size(100, 92), "local-lvm": size(400, 200), nas: size(2000, 1600), pbs: size(4000, 1000), "pve2/pbs": null, publico: null, "vms-ceph": size(1000, 100) } as Record<string, ReturnType<typeof size> | null>,
    content: {
      "pve1/nas": [{ volid: "nas:backup/a.vma.zst", content: "backup" }, { volid: "nas:backup/b.vma.zst", content: "backup" }, { volid: "nas:iso/debian.iso", content: "iso" }],
      "pve1/local-lvm": [{ volid: "local-lvm:vm-100-disk-0", content: "images", vmid: 100 }],
      "pve1/pbs": [{ volid: "pbs:backup/vm/100/x", content: "backup" }],
    } as Record<string, Array<Record<string, any>>>,
    jobs: [{ id: "noturno", schedule: "02:00", storage: "nas", all: 1, enabled: 1 }] as Array<Record<string, any>>,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    hold: undefined as Promise<void> | undefined,
    holdReads: undefined as Promise<void> | undefined,
    /** Writes as `METHOD path` and form. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    reply(method: string, path: string, form: Record<string, string>, url: string): { status?: number; body: Record<string, unknown> } {
      self.calls.push({ method, path, form, url });
      const ok = (found: unknown) => ({ body: { data: found } });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return { status: refusal.status, body: { data: null, message: refusal.message } };
      if (method !== "GET") {
        const name = path.split("/")[2];
        if (method === "POST") self.storages.push({ ...form, storage: form.storage!, type: form.type! });
        else if (method === "DELETE") self.storages = self.storages.filter((s) => s.storage !== name);
        else Object.assign(self.get(name!), form);
        return ok(null);
      }
      if (path === "/storage") return ok(self.storages);
      if (path === "/nodes") return ok(self.nodes.map(([node, status]) => (status === "online" ? { node, status, cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB } : { node, status })));
      if (path === "/cluster/status") return ok(self.nodes.map(([name, status], i) => ({ type: "node", name, ip: `192.168.1.${10 + i}`, local: i ? 0 : 1, online: status === "online" ? 1 : 0 })));
      if (path === "/cluster/resources" && form.type === "storage") return ok([{ storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images,rootdir", disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/backup") return ok(self.jobs);
      const node = path.match(/^\/nodes\/([^/]+)\/storage$/)?.[1];
      if (node) {
        return ok(self.storages.filter((s) => !s.nodes || s.nodes.split(",").includes(node)).map((s) => {
          const use = `${node}/${s.storage}` in self.use ? self.use[`${node}/${s.storage}`] : self.use[s.storage];
          return { storage: s.storage, active: use && !s.disable ? 1 : 0, enabled: s.disable ? 0 : 1, ...(use ?? { total: 0, used: 0, avail: 0 }) };
        }));
      }
      const [, at, name] = path.match(/^\/nodes\/([^/]+)\/storage\/([^/]+)\/content$/) ?? [];
      if (at) return ok(self.content[`${at}/${name}`] ?? []);
      const [, vmid = "", what] = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const row = self.guests.find((g) => String(g.vmid) === vmid)!;
      if (what === "status/current") return ok({ ...row, cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      if (what === "config") return ok(row.type === "lxc" ? { hostname: row.name, cores: 1, memory: 512, rootfs: `local-lvm:vm-${vmid}-disk-0,size=8G` } : { name: row.name, ostype: "l26", cores: 2, memory: 4096, scsi0: `local-lvm:vm-${vmid}-disk-0,size=32G` });
      if (what === "cloudinit") return ok([]);
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      if (init.method !== "GET") await self.hold;
      else if (path === "/storage") await self.holdReads;
      const { status, body } = self.reply(init.method, path, Object.fromEntries(new URLSearchParams(init.body ?? at.search)), url);
      return Response.json(body, { status: status ?? 200 });
    },
    /** `pvesh` prints only `data`. */
    pvesh: async (argv: string[]) => {
      const at = argv.indexOf("get");
      const type = argv.indexOf("--type");
      return { code: 0, stdout: JSON.stringify(self.reply("GET", argv[at + 1]!, type < 0 ? {} : { type: argv[type + 1]! }, argv.join(" ")).body.data), stderr: "" };
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; local?: boolean; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvs-"));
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
  /** Tab until the field is the one with the focus, so that a form that scrolls shows it, and then a click on it. */
  const field = async (label: string) => {
    // Inside the dialog, which has two columns between its border and the labels: the panels behind it have one.
    for (let i = 0; i < 24 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Opens the storages of the server and waits for them. */
  const stores = async (text: string | RegExp = "▌ local ") => { await see("scsi0"); await key("="); await see(text); };
  /** Opens the form of a new storage of a type, by the letter keys of the list. */
  const create = async (type: string, title: string) => {
    await key("n");
    await see("Novo armazenamento em casa");
    for (let i = 0; i < 8 && !frame().includes(`◉ ${type}`); i++) await key("ARROW_DOWN");
    await key("RETURN");
    await see(title);
  };
  /** Selects a storage with the arrows and waits for who uses it. */
  const pick = async (name: string) => {
    const at = () => new RegExp(`▌ ${name.replaceAll(".", "\\.")} `).test(frame());
    for (let i = 0; i < 15; i++) await key("k");
    for (let i = 0; i < 15 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
    for (let i = 0; i < 30 && frame().includes("… lendo"); i++) { await Bun.sleep(20); await draw(); }
    await Bun.sleep(150);
    await draw();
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
  return { ui, server, width, height, frame, frames, files, flat, draw, see, key, type, click, pages, field, stores, create, pick, bar, pinned };
}

/** The password in the forms it may take: as it is, in an address and in a form. */
const FORMS = [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2)];

describe("The defined storages in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the key opens the storages with type, contents, state and a usage meter`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      expect(h.frame()).toContain("= · Armazenamentos · casa · 6");
      await h.pick("local-lvm");
      expect(h.frame()).toMatch(/▌ local-lvm .*● ligado/);
      expect(h.frame()).toMatch(/▌ LVM thin · Discos de VM/);
      expect(h.frame()).toMatch(/▌ ━+ +50%/);
      await h.pick("pbs");
      expect(h.frame()).toMatch(/▌ pbs .*! inativo em 1\/2/);
      await h.pick("publico");
      expect(h.frame()).toMatch(/▌ publico .*○ desligado/);
      expect(h.server.sent()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · 2/2");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the selected one has the fields of its type, the use per node, who uses it and the actions that apply`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("nas");
      const text = await h.pages(4);
      for (const part of [/Servidor 192\.168\.1\.5/, /Exportação \/volume1\/pve/, /Montagem vers=4\.2/, /Retenção últimos 3/, /pve1 ━+ +80%/, /pve2 ━+ +80%/, /1\.6 TB de 2(\.0)? TB|1\.6 TiB de 2(\.0)? TiB/, /Agendamentos noturno/, /Backups: 2/, /Imagens: 1/]) expect(text).toMatch(part);
      expect(h.bar()).toMatch(/i +alterar/);
      expect(h.bar()).toMatch(/d +remover/);
      await h.pick("local-lvm");
      const thin = await h.pages(4);
      for (const part of [/Grupo LVM pve/, /Thin pool data/, /web-01 \(100\), cache \(200\)/]) expect(thin).toMatch(part);
      expect(thin).not.toContain("Senha");
    });
  }

  // SPECSFY: AC-021
  test("AC-021 the system, the shared and the read-only ones are marked, and a read-only type has no action", async () => {
    const h = await fixture();
    await h.stores();
    expect(h.frame()).toContain("◆ sistema");
    await h.pick("nas");
    expect(h.frame()).toContain("◇ compartilhado");
    await h.pick("vms-ceph");
    expect(h.frame()).toContain("▪ somente leitura");
    expect(h.frame()).toContain("rbd · Discos de VM");
    expect(h.flat()).toContain("Este tipo só é lido aqui");
    expect(h.bar()).not.toMatch(/ i +alterar| d +remover/);
    await h.key("i");
    await h.see("✗ O plano foi recusado");
    await h.key("ESCAPE");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 the panel only says whether there is a password and an encryption key", async () => {
    const h = await fixture({ before: (server) => { Object.assign(server.get("pbs"), { password: PASSWORD, "encryption-key": PASSWORD }); server.storages.push({ storage: "smb", type: "cifs", server: "192.168.1.5", share: "docs", username: "backup", content: "backup", options: `vers=3.0,password=${PASSWORD}` }); } });
    await h.stores();
    await h.pick("pbs");
    let text = await h.pages(3);
    expect(text).toMatch(/Acesso senha definida/);
    expect(text).toMatch(/Criptografia com chave/);
    await h.pick("publico");
    text = await h.pages(3);
    expect(text).toMatch(/Acesso sem senha/);
    await h.pick("smb");
    text = await h.pages(3);
    expect(text).toMatch(/Acesso senha definida/);
    for (const form of FORMS) expect(h.frames.join("\n")).not.toContain(form);
  });

  // SPECSFY: AC-021
  test("AC-021 the filter by type goes through the types of the server and Esc clears it", async () => {
    const h = await fixture();
    await h.stores();
    await h.key("f");
    expect(h.frame()).toContain("1/6 · Pasta");
    expect(h.frame()).toContain("▌ local ");
    await h.key("f");
    expect(h.frame()).toContain("1/6 · NFS");
    expect(h.frame()).toContain("▌ nas ");
    expect(h.frame()).not.toContain(" local-lvm      ");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Armazenamentos · casa · 6");
    await h.key("ESCAPE");
    await h.see("Máquinas · 2/2");
  });
});

describe("Changing the defined storages in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a new storage goes through type, fields, plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.stores();
      await h.key("n");
      await h.see("Novo armazenamento em casa");
      for (let i = 0; i < 6; i++) await h.key("ARROW_DOWN");
      expect(h.frame()).toContain("◉ ZFS");
      for (let i = 0; i < 6; i++) await h.key("ARROW_UP");
      expect(h.frame()).toContain("◉ Pasta");
      await h.key("ARROW_DOWN");
      await h.key("RETURN");
      await h.see("Novo NFS em casa");
      expect(h.frame()).not.toContain("Senha");
      await h.field("Nome");
      await h.type("nas2");
      await h.field("Servidor");
      await h.type("nas.lan");
      await h.field("Exportação");
      await h.type("/volume2/pve");
      await h.field("Conteúdos · 1/7");
      // The default of the type comes marked.
      expect(h.frame()).toContain("■ Discos de VM");
      await h.key("n");
      for (let i = 0; i < 4; i++) await h.key("ARROW_DOWN");
      await h.key(" ");
      expect(h.frame()).toContain("■ Backups");
      await h.field("Usado em");
      await h.key(" ");
      await h.field("Nós · 0/2");
      await h.key(" ");
      expect(h.frame()).toContain("■ pve1");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      expect(h.frame()).toContain("Plano · Criar armazenamento · nas2");
      const text = await h.pages(3);
      for (const part of [/Servidor nas\.lan/, /Exportação \/volume2\/pve/, /Conteúdos Backups/, /Nós pve1/, /POST \/storage/]) expect(text).toMatch(part);
      expect(h.server.sent()).toEqual([]);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Criar armazenamento");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Criar armazenamento");
      expect(h.server.sent()).toEqual([["POST /storage", { storage: "nas2", type: "nfs", server: "nas.lan", export: "/volume2/pve", content: "backup", nodes: "pve1" }]]);
      await h.key("RETURN");
      await h.see("▌ nas2 ");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the password is hidden, goes by the input of the command and is in no frame, argument or file`, async () => {
      const run = spyOn(data, "runProxmox");
      cleanup.push(() => run.mockRestore());
      const h = await fixture({ width, height });
      h.server.fail["POST /storage"] = { status: 500, message: `mount error for //192.168.1.7/docs with password=${PASSWORD}` };
      await h.stores();
      await h.create("CIFS", "Novo CIFS em casa");
      const filled = [["Nome", "docs"], ["Servidor", "192.168.1.7"], ["Compartilhamento", "docs"], ["Usuário", "backup"]] as const;
      for (const [label, text] of filled) { await h.field(label); await h.type(text); }
      await h.field("Senha");
      await h.type(PASSWORD.slice(0, 5));
      await h.ui.mockInput.pasteBracketedText(`${PASSWORD.slice(5)}x\n`);
      await h.key("BACKSPACE");
      expect(h.frame()).toMatch(new RegExp(`Senha +•{${PASSWORD.length}}▏`));
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const plan = await h.pages(3);
      expect(plan).toMatch(/Acesso senha definida/);
      expect(plan).toMatch(/--\s*password-\s*stdin/);
      await h.key("n");
      await h.see("✗ Criar armazenamento");
      await h.pages(2);
      // The form comes back as it was filled, without the password.
      await h.key("RETURN");
      await h.see("Novo CIFS em casa");
      for (const [label, text] of filled) { await h.field(label); expect(h.frame()).toMatch(new RegExp(`${label} +${text.replaceAll(".", "\\.")}`)); }
      await h.field("Senha");
      expect(h.frame()).not.toContain("•");
      await h.key("RETURN");
      await h.see("✗ Este usuário precisa de uma senha");
      h.server.fail = {};
      await h.field("Senha");
      await h.type(PASSWORD);
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      await h.key("n");
      await h.see("✓ Criar armazenamento");
      await h.pages(2);
      const [path, form] = h.server.sent().at(-1)!;
      expect(path).toBe("POST /storage");
      expect(form).toEqual({ storage: "docs", type: "cifs", server: "192.168.1.7", share: "docs", username: "backup", content: "images", password: PASSWORD });
      const writes = run.mock.calls.filter(([request]) => request.path.includes("create"));
      expect(writes).toHaveLength(4);
      for (const [request, extra] of writes) {
        expect(request.options["password-stdin"]).toBe(true);
        expect(extra?.secret).toBe(PASSWORD);
      }
      const seen = [h.frames.join("\n"), JSON.stringify(run.mock.calls.map(([request]) => request)), h.files(), ...h.server.calls.map((c) => c.url)].join("\n");
      for (const secret of FORMS) expect(seen.includes(secret)).toBe(false);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 the password is forgotten when the plan is cancelled or the form is closed", async () => {
    const run = spyOn(data, "runProxmox");
    cleanup.push(() => run.mockRestore());
    const h = await fixture();
    await h.stores();
    await h.pick("pbs");
    await h.key("i");
    await h.see("Alterar pbs");
    await h.field("Nova senha");
    await h.type(PASSWORD);
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.frame()).toMatch(/Acesso +a senha é trocada/);
    await h.key("ESCAPE");
    await h.see("Ação cancelada");
    await h.key("i");
    await h.see("Alterar pbs");
    expect(h.frame()).not.toContain("•");
    await h.field("Nova senha");
    await h.type(PASSWORD);
    await h.key("ESCAPE");
    await h.key("i");
    await h.see("Alterar pbs");
    expect(h.frame()).not.toContain("•");
    // Without another password, a change goes without any.
    await h.field("Retenção");
    await h.type("keep-last=5");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    await h.key("i");
    await h.see("✓ Alterar armazenamento");
    const last = run.mock.calls.at(-1)!;
    expect(last[1]?.secret).toBeUndefined();
    expect(last[0].options).toEqual({ connection: "casa", "prune-backups": "keep-last=5", yes: true });
    expect(h.server.sent()).toEqual([["PUT /storage/pbs", { "prune-backups": "keep-last=5" }]]);
  });

  // SPECSFY: AC-022
  test("AC-022 a Proxmox Backup Server asks for the password, and a new one alone is a change", async () => {
    const h = await fixture();
    await h.stores();
    await h.create("Proxmox Backup Server", "Novo Proxmox Backup Server em casa");
    expect(h.frame()).toMatch(/■ Backups/);
    expect(h.frame()).not.toMatch(/[■□] Discos de VM/);
    await h.field("Nome");
    await h.type("pbs2");
    await h.field("Servidor");
    await h.type("192.168.1.8");
    await h.field("Datastore");
    await h.type("casa");
    await h.key("RETURN");
    await h.see("✗ O Proxmox Backup Server pede uma senha");
    await h.key("ESCAPE");
    await h.pick("pbs");
    await h.key("i");
    await h.see("Alterar pbs");
    await h.key("RETURN");
    await h.see("Nada mudou");
    await h.field("Nova senha");
    await h.type(PASSWORD);
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    await h.key("i");
    await h.see("✓ Alterar armazenamento");
    expect(h.server.sent()).toEqual([["PUT /storage/pbs", { password: PASSWORD }]]);
    expect(h.frames.join("\n")).not.toContain(PASSWORD);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a change opens with the values of now, has only what Proxmox changes, and its plan has the current and the new one`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("nas");
      await h.key("i");
      await h.see("Alterar nas");
      expect(h.frame()).toContain("vers=4.2");
      for (const fixed of [/│ {2}Servidor/, /│ {2}Exportação/, /│ {2}Nome/, /│ {2}Tipo/]) expect(h.frame()).not.toMatch(fixed);
      await h.key("RETURN");
      await h.see("Nada mudou");
      await h.field("Conteúdos · 2/7");
      // The list starts at its first item.
      for (let i = 0; i < 2; i++) await h.key("ARROW_DOWN");
      await h.key(" ");
      await h.field("Opções de montagem");
      for (let i = 0; i < 8; i++) await h.key("BACKSPACE");
      await h.key("RETURN");
      await h.see("Tecle i de novo");
      expect(h.flat()).toContain("Deixam de aparecer no Proxmox: ISOs: 1");
      const text = await h.pages(3);
      expect(text).toMatch(/Conteúdos ISOs, Backups → Backups/);
      expect(text).toMatch(/Montagem vers=4\.2 → vazio/);
      await h.key("i");
      await h.see("✓ Alterar armazenamento");
      expect(h.server.sent()).toEqual([["PUT /storage/nas", { content: "backup", delete: "options" }]]);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a removal says what is no longer shown and who uses it, and that the data stays`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("nas");
      await h.key("d");
      await h.see("Tecle d de novo");
      const about = await h.pages(4);
      expect(about).toContain("Só a definição sai do Proxmox. Os dados ficam onde estão.");
      expect(about).toContain("Deixam de aparecer no Proxmox: Imagens: 1, Backups: 2");
      expect(about).toContain("ficam sem destino: noturno");
      expect(about).toMatch(/Exportação \/volume1\/pve/);
      expect(about).toMatch(/DELETE \/storage\/nas/);
      expect(h.server.sent()).toEqual([]);
      await h.key("d");
      await h.see("✓ Remover armazenamento");
      expect(h.server.sent()).toEqual([["DELETE /storage/nas", {}]]);
      await h.key("RETURN");
      await h.see("Armazenamentos · casa · 5");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: turning off a storage with running machines asks for its name, which allows it`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("local-lvm");
      await h.key("i");
      await h.see("Alterar local-lvm");
      await h.field("Ligado");
      await h.key(" ");
      await h.key("RETURN");
      await h.see("Digite o nome local-lvm");
      expect(h.flat()).toContain("Máquinas ligadas com discos aqui: web-01 (100), cache (200)");
      await h.type("local");
      await h.key("RETURN");
      await h.see("não confere com local-lvm");
      expect(h.server.sent()).toEqual([]);
      await h.type("-lvm");
      await h.key("RETURN");
      await h.see("✓ Alterar armazenamento");
      expect(h.server.sent()).toEqual([["PUT /storage/local-lvm", { disable: "1" }]]);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 a refusal of Proxmox shows the cause and the form comes back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.fail["PUT /storage/nas"] = { status: 500, message: "detected something odd" }; } });
    await h.stores();
    await h.pick("nas");
    await h.key("i");
    await h.see("Alterar nas");
    await h.field("Retenção");
    for (let i = 0; i < 11; i++) await h.key("BACKSPACE");
    await h.type("keep-daily=7");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Retenção últimos 3 → 7 dias/);
    await h.key("i");
    await h.see("✗ Alterar armazenamento");
    expect(h.flat()).toContain("detected something odd");
    await h.key("RETURN");
    await h.see("Alterar nas");
    expect(h.frame()).toContain("keep-daily=7");
  });
});

describe("Keys, states, parity and frames of the storages", () => {
  // SPECSFY: AC-023
  test("AC-023 the key is in the bar and in the help, with ? and q, and the panel has the keys of its actions", async () => {
    const h = await fixture({ width: 200, height: 60 });
    // With the focus on the guests, the actions of the selected one take the bar: the rest is in the help.
    await h.see("scsi0");
    await h.key("c");
    expect(h.bar()).toMatch(/ = +armazenamentos/);
    await h.key("g");
    await h.key("?");
    await h.see(/= +armazenamentos/);
    await h.key("ESCAPE");
    await h.stores();
    await h.pick("nas");
    for (const part of [/n +criar/, /i +alterar/, /d +remover/, /f +tipo/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
    await h.key("?");
    for (const part of [/n +criar/, /d +remover/, /f +tipo/]) expect(h.frame()).toMatch(part);
    await h.key("ESCAPE");
    // It also opens from the panels that take the place of the guests.
    for (const other of [";", "y", "h", "c"]) { await h.key(other); await h.key("="); await h.see("= · Armazenamentos · casa"); }
  });

  // SPECSFY: AC-023
  test("AC-023 80×24: ? and q stay in the bar", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.stores();
    for (const part of [/n +criar/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
  });

  for (const [width, height] of [[80, 24], [120, 40]] as const) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: the mouse does what the keys do`, async () => {
      const h = await fixture({ width, height });
      await h.see("scsi0");
      await h.click("192.168.1.10:8006");
      for (let i = 0; i < 4 && !h.frame().includes("[=] Armazenamentos"); i++) await h.key(PAGE_DOWN);
      await h.click("[=] Armazenamentos");
      await h.see("▌ local ");
      for (let i = 0; i < 6 && !h.frame().includes("  nas "); i++) await h.key(PAGE_DOWN);
      await h.click("  nas ");
      expect(h.frame()).toMatch(/▌ nas /);
      const top = async () => { for (let i = 0; i < 6 && !h.frame().includes("[n] Novo"); i++) await h.key(PAGE_UP); };
      await top();
      await h.click("[n] Novo");
      await h.see("Novo armazenamento em casa");
      await h.click(" Cancelar ");
      await top();
      await h.click("[i] Alterar");
      await h.see("Alterar nas");
      await h.click(" Cancelar ");
      await top();
      await h.click("[d] Remover");
      await h.see("Tecle d de novo");
      await h.click("[Esc] Cancelar");
      expect(h.server.sent()).toEqual([]);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 the five commands have the key of the TUI in the parity table", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions;
      const keys = Object.fromEntries(actions.map((a) => [a.label, a.key]));
      expect(keys, edition).toMatchObject({ "proxmox storage": "u", "proxmox storage list": "=", "proxmox storage show": "=", "create storage": "n", "update storage": "i", "remove storage": "d" });
      // No other read of the module opens with this key.
      expect(actions.filter((a) => a.key === "=")).toHaveLength(2);
    }
  });

  // SPECSFY: AC-023
  test("AC-023 removing or turning off the storage of the system is not offered", async () => {
    const h = await fixture();
    await h.stores();
    expect(h.bar()).toMatch(/ i +alterar/);
    expect(h.bar()).not.toMatch(/ d +remover/);
    expect(h.frame()).not.toContain("[d] Remover");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("Este é o armazenamento do sistema");
    await h.key("d");
    await h.key("RETURN");
    await h.key("i");
    await h.see("Alterar local");
    expect(h.frame()).not.toContain("Ligado");
    expect(h.frame()).not.toContain("Usado em");
    expect(h.server.sent()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: removing one with disks of machines is refused with the machines`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("local-lvm");
      await h.key("d");
      await h.see("✗ O plano foi recusado");
      expect(h.flat()).toContain("Estas máquinas têm discos em local-lvm: web-01 (100), cache (200)");
      await h.key("d");
      expect(h.server.sent()).toEqual([]);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 reading, and a server that shows no storage", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => { server.storages = []; server.holdReads = new Promise((resolve) => { free = resolve; }); } });
    await h.stores("… Lendo os armazenamentos");
    free();
    await h.see("sem nenhum armazenamento");
    expect(h.flat()).toContain("Datastore.Audit");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a read that fails says the cause, and the lack of permission names the privileges`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.fail["GET /storage"] = { status: 403, message: "Permission check failed" }; } });
      await h.stores("✗ com erro");
      const text = await h.pages(2);
      for (const part of ["O token não tem permissão para isto.", "Datastore.Audit", "Datastore.Allocate", "PVEDatastoreAdmin"]) expect(text).toContain(part);
      expect(h.bar()).not.toMatch(/n +criar/);
      h.server.fail = { "GET /storage": { status: 500, message: "got timeout" } };
      await h.key("u");
      await h.see("(status 500)");
      h.server.fail = {};
      await h.key("u");
      await h.see("▌ local ");
    });
  }

  // SPECSFY: AC-023
  test("AC-023 a write without permission names the privilege, and an offline node is told", async () => {
    const h = await fixture({ before: (server) => { server.nodes[1]![1] = "offline"; server.fail["DELETE /storage/nas"] = { status: 403, message: "Permission check failed (/storage/nas, Datastore.Allocate)" }; } });
    await h.stores();
    expect(h.frame()).toContain("! Sem leitura, por estarem offline: pve2");
    await h.pick("local");
    expect(await h.pages(2)).toMatch(/Sem leitura pve2/);
    await h.pick("nas");
    await h.key("d");
    await h.see("Tecle d de novo");
    await h.key("d");
    await h.see("✗ Remover armazenamento");
    expect(h.flat()).toContain("Datastore.Allocate");
    expect(h.server.calls.some((c) => c.path.startsWith("/nodes/pve2/storage"))).toBe(false);
  });

  // SPECSFY: AC-023
  test("AC-023 values that Proxmox would not take are refused in the form, before any request", async () => {
    const h = await fixture();
    await h.stores();
    await h.create("Pasta", "Nova pasta em casa");
    await h.key("RETURN");
    await h.see("✗ Comece com uma letra");
    await h.type("nas");
    await h.key("RETURN");
    await h.see("nas já existe neste servidor");
    await h.type("3");
    await h.key("RETURN");
    await h.see("✗ Preencha este campo");
    await h.type("mnt");
    await h.key("RETURN");
    await h.see("✗ Use um caminho absoluto");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("/mnt/dados");
    await h.field("Conteúdos · 2/8");
    // Nothing at all is a content that stands alone.
    for (let i = 0; i < 7; i++) await h.key("ARROW_DOWN");
    await h.key(" ");
    await h.see("Conteúdos · 1/8");
    await h.key("n");
    await h.key("RETURN");
    await h.see("✗ Escolha pelo menos um conteúdo");
    await h.key("a");
    await h.see("Conteúdos · 7/8");
    await h.field("Retenção");
    await h.type("3");
    await h.key("RETURN");
    await h.see("✗ Use regras como");
    await h.key("BACKSPACE");
    await h.field("Usado em");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("✗ Escolha pelo menos um nó");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 mount options do not take a password, and a local connection says why it takes none", async () => {
    const h = await fixture({ local: true });
    await h.stores();
    await h.key("n");
    await h.see("Novo armazenamento em casa");
    for (let i = 0; i < 3; i++) await h.key("ARROW_DOWN");
    await h.key("RETURN");
    await h.see("✗ Por uma conexão local");
    await h.key("ARROW_UP");
    await h.key("RETURN");
    await h.see("Novo CIFS em casa");
    expect(h.frame()).not.toMatch(/Usuário|Senha/);
    await h.field("Nome");
    await h.type("docs");
    await h.field("Servidor");
    await h.type("192.168.1.7");
    await h.field("Compartilhamento");
    await h.type("docs");
    await h.field("Opções de montagem");
    await h.type("password=abc");
    await h.key("RETURN");
    await h.see("✗ Não escreva senha aqui");
    expect(h.server.sent()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: frames of the storages, of the form and of the plan to remove`, async () => {
      const h = await fixture({ width, height });
      await h.stores();
      await h.pick("nas");
      await h.pinned("storage");
      await h.create("CIFS", "Novo CIFS em casa");
      await h.type("docs");
      await h.field("Senha");
      await h.type(PASSWORD);
      await h.pinned("storage-create");
      await h.key("ESCAPE");
      await h.key("d");
      await h.see("Tecle d de novo");
      await h.pinned("storage-remove");
    });

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-023
      test(`AC-023 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long texts keep the panels whole in every state, and no text has the color of its ground`, async () => {
        const h = await fixture({ width, height, en, theme, before: (server) => {
          server.nodes.push(["pve3-com-um-nome-comprido", "online"], ["pve4", "offline"]);
          Object.assign(server.get("nas"), { options: "vers=4.2,soft,timeo=600,retrans=2,rsize=1048576,wsize=1048576,noatime,nodiratime", export: "/volume1/um/caminho/bem/comprido/para/ver/onde/a/linha/quebra/no/painel", content: "images,rootdir,iso,vztmpl,backup,snippets,import" });
          server.jobs = Array.from({ length: 12 }, (_, i) => ({ id: `agendamento-${i}`, schedule: "02:00", storage: "nas", all: 1, enabled: 1 }));
        } });
        /** Every line of the panels has as many columns as the terminal lets, and nothing is drawn as a key or a hole. */
        const whole = (state: string) => {
          const lines = h.frame().split("\n").slice(3, height - 1);
          for (const line of lines.filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), `${state}\n${h.frame()}`).toMatch(/[│╮╯]$/);
          expect(h.frame(), state).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
          for (const { spans } of h.ui.captureSpans().lines) for (const span of spans) if (/[\p{L}\d]/u.test(span.text) && span.bg.a > 0) expect(span.fg.equals(span.bg), `${state}: ${span.text}`).toBe(false);
        };
        await h.stores();
        whole("list");
        for (const name of ["nas", "pbs", "publico", "vms-ceph"]) { await h.pick(name); whole(name); await h.key(PAGE_DOWN); whole(`${name} scrolled`); }
        await h.key("n");
        await h.see(en ? "New storage on casa" : "Novo armazenamento em casa");
        whole("type");
        await h.key("ESCAPE");
        await h.pick("pbs");
        await h.key("i");
        await h.see(en ? "Edit pbs" : "Alterar pbs");
        whole("form");
        await h.key("RETURN");
        whole("form with an error");
        await h.key("ESCAPE");
        await h.pick("nas");
        await h.key("d");
        await h.see(en ? "Press d again" : "Tecle d de novo");
        whole("removal");
        h.server.fail["DELETE /storage/nas"] = { status: 500, message: "got timeout" };
        await h.key("d");
        await h.see(en ? "✗ Remove storage" : "✗ Remover armazenamento");
        whole("failure");
        await h.key("ESCAPE");
        await h.pick("local-lvm");
        await h.key("i");
        await h.see(en ? "Edit local-lvm" : "Alterar local-lvm");
        await h.field(en ? "On " : "Ligado");
        await h.key(" ");
        await h.key("RETURN");
        await h.see(en ? "Type the name local-lvm" : "Digite o nome local-lvm");
        whole("force");
        await h.type("local-lvm");
        await h.key("RETURN");
        await h.see(en ? "✓ Change storage" : "✓ Alterar armazenamento");
        whole("result");
      }, 20000);
    }
  }

  // SPECSFY: AC-023
  test("AC-023 every text of the storages exists in the two languages, out of the ones the web loads", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.sg."));
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
    }
  });
});
