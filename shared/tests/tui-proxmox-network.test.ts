/**
 * Network of a node in the Proxmox module of the TUI (spec 0099, FR-007,
 * AC-021 to AC-023): the interfaces with their detail, what waits to be
 * applied, and creating, changing, removing, applying and discarding.
 *
 * The server is a fake `fetch` (or a fake `pvesh`); the database and the vault
 * live in a temporary folder. No test reaches a network, a Proxmox server or
 * `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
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
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";
const NET = "/nodes/pve1/network";
const UPID = "UPID:pve1:0001:0002:0003:srvreload:networking:root@pam:";

const diff = (...lines: string[]) => ["--- /etc/network/interfaces\t2026-12-20", "+++ /etc/network/interfaces.new\t2026-12-26", ...lines, ""].join("\n");
const NEW_BRIDGE = diff("@@ -20,3 +20,8 @@", " \tbridge-stp off", " \tbridge-fd 0", " ", "+auto vmbr1", "+iface vmbr1 inet static", "+\taddress 10.0.1.1/24", "+\tbridge-ports eno4", "+");
const OTHER = diff("@@ -30,3 +30,6 @@", " ", "+auto vmbr1", "+iface vmbr1 inet static", "+\taddress 10.9.9.9/24", "+");
const MANAGEMENT = diff("@@ -10,7 +10,7 @@", " auto vmbr0", " iface vmbr0 inet static", "-\taddress 192.168.1.10/24", "+\taddress 192.168.1.99/24", " \tgateway 192.168.1.1");
/** A difference longer than any of the panels. */
const LONG = diff("@@ -20,3 +20,90 @@", " ", ...Array.from({ length: 28 }, (_, i) => [`+auto vmbr${i + 40}`, `+iface vmbr${i + 40} inet manual`, "+"]).flat(), "+# fim da diferença");

/** One node (or two) with `vmbr0` for management, `vmbr1` with a VM, a VLAN, a bond, an Open vSwitch bridge and two free ports. */
function cluster() {
  let polls = 0;
  const guest = (vmid: number, type: string, name: string, node = "pve1") => ({ vmid, type, name, node, status: "running", cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 });
  const self = {
    calls: [] as string[],
    nodes: [["pve1", "online"]] as Array<[string, string]>,
    guests: [guest(100, "qemu", "web-01"), guest(200, "lxc", "cache")] as Array<Record<string, any>>,
    addGuest: (vmid: number, name: string, node: string) => { self.guests.push(guest(vmid, "qemu", name, node)); },
    bridges: { 100: "vmbr1", 200: "vmbr0" } as Record<string, string>,
    network: {
      pve1: [
        { iface: "eno1", type: "eth", active: 1, exists: 1, method: "manual" },
        { iface: "eno2", type: "eth", exists: 1, method: "manual" },
        { iface: "eno3", type: "eth", exists: 1, method: "manual" },
        { iface: "eno4", type: "eth", active: 1, exists: 1, method: "manual", mtu: "9000" },
        { iface: "eno5", type: "eth", exists: 1, method: "manual" },
        { iface: "eno6", type: "eth", exists: 1, method: "manual" },
        { iface: "bond0", type: "bond", active: 1, autostart: 1, method: "manual", slaves: "eno5 eno6", bond_mode: "active-backup", "bond-primary": "eno5" },
        { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", method6: "manual", cidr: "192.168.1.10/24", gateway: "192.168.1.1", bridge_ports: "eno1", comments: "principal\n" },
        { iface: "vmbr1", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "10.0.1.1/24", bridge_ports: "eno4", bridge_vlan_aware: 1, comments: "laboratório\n" },
        { iface: "vmbr1.20", type: "vlan", method: "manual", "vlan-raw-device": "vmbr1", "vlan-id": "20" },
        { iface: "vmbr9", type: "OVSBridge", method: "manual", ovs_ports: "" },
      ],
      pve2: [
        { iface: "eno1", type: "eth", active: 1, exists: 1, method: "manual" },
        { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "192.168.1.11/24", gateway: "192.168.1.1", bridge_ports: "eno1" },
      ],
    } as Record<string, Array<Record<string, any>>>,
    get: (name: string) => self.network.pve1!.find((i) => i.iface === name)!,
    changes: {} as Record<string, string>,
    /** What a saved change leaves waiting. */
    saves: NEW_BRIDGE,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    exit: "OK",
    hold: undefined as Promise<void> | undefined,
    holdReads: undefined as Promise<void> | undefined,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Writes as path and form. */
    sent: () => self.writes().map((c) => { const [path, query] = c.split("?"); return [path!, Object.fromEntries(new URLSearchParams(query))]; }),
    reply(method: string, path: string, params: Record<string, string>): { status?: number; body: Record<string, unknown> } {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => ({ body: { data } });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return { status: refusal.status, body: { data: null, message: refusal.message } };
      if (path === "/nodes") return ok(self.nodes.map(([node, status]) => (status === "online" ? { node, status, cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB } : { node, status })));
      if (path === "/cluster/status") return ok(self.nodes.map(([name, status], i) => ({ type: "node", name, ip: `192.168.1.${10 + i}`, local: i ? 0 : 1, online: status === "online" ? 1 : 0 })));
      if (path === "/cluster/resources" && params.type === "storage") return ok([{ storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images,rootdir", disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path.includes("/tasks/")) return ok(++polls % 2 ? { status: "running" } : { status: "stopped", exitstatus: self.exit });
      const [, node, iface] = path.match(/^\/nodes\/([^/]+)\/network(?:\/(.+))?$/) ?? [];
      if (node) {
        if (method === "GET") return { body: { data: params.type === "any_bridge" ? [] : self.network[node], ...(self.changes[node] ? { changes: self.changes[node] } : {}) } };
        if (method === "POST" || iface) { self.changes[node] = self.saves; return ok(null); }
        delete self.changes[node];
        return ok(method === "PUT" ? UPID : null);
      }
      const [, vmid = "", what] = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const row = self.guests.find((g) => String(g.vmid) === vmid)!;
      if (what === "status/current") return ok({ ...row, cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      if (what === "config") return ok(row.type === "lxc" ? { hostname: row.name, cores: 1, memory: 512, rootfs: "local-lvm:vm-200-disk-0,size=8G", net0: `name=eth0,bridge=${self.bridges[vmid]}` } : { name: row.name, ostype: "l26", cores: 2, memory: 4096, scsi0: `local-lvm:vm-${vmid}-disk-0,size=32G`, net0: `virtio=BC:24:11:00:00:01,bridge=${self.bridges[vmid]}` });
      if (what === "cloudinit") return ok([]);
      if (path.includes("/storage/")) return ok([]);
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      if (init.method !== "GET") await self.hold;
      else if (path.endsWith("/network")) await self.holdReads;
      const { status, body } = self.reply(init.method, path, Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
      return Response.json(body, { status: status ?? 200 });
    },
    /** `pvesh` prints only `data`, and here the two network files cannot be compared. */
    pvesh: async (argv: string[]) => {
      if (argv.includes("diff")) return { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: Permission denied" };
      const at = argv.indexOf("get");
      const type = argv.indexOf("--type");
      return { code: 0, stdout: JSON.stringify(self.reply("GET", argv[at + 1]!, type < 0 ? {} : { type: argv[type + 1]! }).body.data), stderr: "" };
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; local?: boolean; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvw-"));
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
  const frame = () => readFrame(ui);
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } };
  /** Draws until the text is on the screen; fails with the frame after fifteen seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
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
    for (let i = 0; i < 20 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Opens the network of the node and waits for the interfaces. */
  const network = async (text: string | RegExp = "vmbr0") => { await see("scsi0"); await key(";"); await see(text); };
  /** Selects an interface with the arrows. */
  const pick = async (name: string) => {
    const at = () => new RegExp(`▌ ${name.replaceAll(".", "\\.")} `).test(frame());
    for (let i = 0; i < 15; i++) await key("k");
    for (let i = 0; i < 15 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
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
  return { ui, server, width, height, frame, flat, draw, see, key, type, click, pages, field, network, pick, bar, pinned };
}

const waits = (difference: string) => (server: ReturnType<typeof cluster>) => { server.changes.pve1 = difference; };
const NONE = "A configuração gravada é a que está em uso";
const UNKNOWN = "Não é possível saber se há mudanças pendentes";

describe("The interfaces of a node in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the key opens the network of the node with type, state, address and ports`, async () => {
      const h = await fixture({ width, height });
      await h.network();
      expect(h.frame()).toContain("; · Rede · pve1 · 11");
      await h.pick("vmbr1");
      expect(h.frame()).toMatch(/▌ vmbr1 .*● ativa/);
      expect(h.frame()).toMatch(/▌ 10\.0\.1\.1\/24 · eno4/);
      await h.pick("eno2");
      expect(h.frame()).toMatch(/▌ eno2 .*○ inativa/);
      await h.pick("vmbr1.20");
      expect(h.frame()).toContain("VLAN 20 em vmbr1");
      expect(h.server.writes()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · 2/2");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the selected interface has its fields, who uses it and the actions that apply`, async () => {
      const h = await fixture({ width, height });
      await h.network();
      await h.pick("vmbr1");
      const text = await h.pages(3);
      expect(text).toContain("web-01 (100)");
      for (const part of [/Aceita VLAN sim/, /MTU padrão/, /Comentário laboratório/, /Sobe no boot sim/, /VLANs nela vmbr1\.20/]) expect(text).toMatch(part);
      expect(h.bar()).toMatch(/i +alterar/);
      expect(h.bar()).toMatch(/d +remover/);
      await h.pick("bond0");
      expect(h.frame()).toMatch(/Membros +eno5, eno6/);
      expect(h.frame()).toMatch(/Modo +active-backup/);
      // A physical one is changed and not removed, and an Open vSwitch one is only read.
      await h.pick("eno2");
      expect(h.bar()).toMatch(/i +alterar/);
      expect(h.bar()).not.toMatch(/ d +remover/);
      await h.pick("vmbr9");
      expect(h.frame()).toContain("somente leitura");
      expect(h.bar()).not.toMatch(/i +alterar| d +remover/);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: what waits has a notice, the whole difference with scroll and the two actions`, async () => {
      const h = await fixture({ width, height, before: waits(LONG) });
      await h.network();
      await h.see("mudanças pendentes");
      expect(h.bar()).toMatch(/a +aplicar/);
      expect(h.bar()).toMatch(/x +descartar/);
      await h.key("TAB");
      expect(h.frame()).toContain("Pendências · pve1");
      expect(h.frame()).toContain("[a] Aplicar");
      expect(h.frame()).toContain("[x] Descartar");
      expect(h.frame()).toContain("+auto vmbr40");
      expect(h.frame()).not.toContain("+# fim da diferença");
      for (let i = 0; i < 12; i++) await h.key(PAGE_DOWN);
      expect(h.frame()).toContain("+# fim da diferença");
      await h.key("ESCAPE");
      await h.see("; · Rede · pve1");
    });
  }

  // SPECSFY: AC-021
  test("AC-021 the interface that waits and the one of the management are marked", async () => {
    const h = await fixture({ before: waits(NEW_BRIDGE) });
    await h.network();
    await h.pick("vmbr1");
    expect(h.frame()).toContain("! pendente");
    await h.pick("vmbr0");
    expect(h.frame()).toContain("◆ gerência");
    expect(h.flat()).toContain("O nó pve1 é alcançado por esta interface");
  });

  // SPECSFY: AC-021
  test("AC-021 without changes it says that the saved configuration is in use, and offers neither action", async () => {
    const h = await fixture();
    await h.network();
    expect(h.flat()).toContain(NONE);
    expect(h.bar()).not.toMatch(/ a +aplicar| x +descartar/);
    await h.key("a");
    await h.key("x");
    expect(h.frame()).not.toContain("Plano ·");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: when it is not known what waits, it says so and offers neither action`, async () => {
      const h = await fixture({ width, height, local: true });
      await h.network();
      await h.key("TAB");
      expect(h.flat()).toContain(UNKNOWN);
      expect(h.flat()).not.toContain(NONE);
      expect(h.bar()).not.toMatch(/ a +aplicar| x +descartar/);
      expect(h.frame()).not.toContain("[a] Aplicar");
      await h.key("a");
      await h.key("x");
      expect(h.frame()).not.toContain("Plano ·");
    });
  }

  // SPECSFY: AC-021
  test("AC-021 the filter by type goes through the types of the node and Esc clears it", async () => {
    const h = await fixture();
    await h.network();
    await h.key("f");
    expect(h.frame()).toContain("2/11 · Bridge");
    expect(h.frame()).toContain("▌ vmbr0");
    expect(h.frame()).not.toContain("eno2 ");
    await h.key("f");
    expect(h.frame()).toContain("1/11 · Bond");
    expect(h.frame()).toContain("▌ bond0");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Rede · pve1 · 11");
    await h.key("ESCAPE");
    await h.see("Máquinas · 2/2");
  });

  // SPECSFY: AC-021
  test("AC-021 it opens on the node of the selected guest, or on the first online one, and the arrows change the node", async () => {
    const h = await fixture({ before: (server) => { server.nodes = [["pve0", "offline"], ["pve1", "online"], ["pve2", "online"]]; server.addGuest(300, "longe", "pve2"); server.bridges[300] = "vmbr0"; } });
    await h.see("longe");
    // On a busy machine the list may still move under the click: the guest is selected before the network opens.
    const chosen = /▌[^│\n]*longe/;
    for (let i = 0; i < 20 && !chosen.test(h.frame()); i++) await h.click("longe");
    await h.see(chosen);
    await h.key(";");
    await h.see("Rede · pve2 · 2");
    expect(h.bar()).toMatch(/←→ +nó/);
    await h.key("ARROW_LEFT");
    await h.see("Rede · pve1 · 11");
    await h.key("ESCAPE");
    await h.key("c");
    await h.key(";");
    await h.see("Rede · pve1 · 11");
  });
});

describe("Changing the network of a node in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a new bridge goes through type, fields, plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.network();
      await h.key("n");
      expect(h.frame()).toContain("Nova interface em pve1");
      for (const type of ["Bridge", "VLAN", "Bond"]) expect(h.frame()).toContain(type);
      await h.key("RETURN");
      await h.see("Nova bridge em pve1");
      // The name is suggested, and only what is free is on the list.
      expect(h.frame()).toMatch(/Nome +vmbr2/);
      await h.field("Portas · ");
      expect(h.frame()).toContain("□ eno2");
      for (const taken of ["□ eno1", "□ eno4", "□ eno5"]) expect(h.frame()).not.toContain(taken);
      await h.key(" ");
      expect(h.frame()).toContain("■ eno2");
      await h.field("Endereço IPv4");
      await h.type("10.0.2.1/24");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      expect(h.frame()).toContain("Plano · Criar interface · vmbr2");
      expect(h.flat()).toContain("fica pendente");
      const text = await h.pages(2);
      for (const part of [/Portas eno2/, /Endereço IPv4 10\.0\.2\.1\/24/, /POST \/nodes\/pve1\/network/]) expect(text).toMatch(part);
      expect(h.server.writes()).toEqual([]);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Criar interface");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Criar interface");
      expect(h.server.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr2", type: "bridge", bridge_ports: "eno2", cidr: "10.0.2.1/24", autostart: "1" }]]);
      expect(h.flat()).toContain("A rede em uso só muda quando você aplicar");
      await h.key("RETURN");
      await h.see("mudanças pendentes");
    });
  }

  // SPECSFY: AC-022
  test("AC-022 a VLAN takes its name from the interface and the number, and may have its own", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.network();
    await h.key("n");
    await h.click("○ VLAN");
    await h.key("RETURN");
    await h.see("Nova VLAN em pve1");
    await h.click("○ vmbr1 ");
    await h.field("Número da VLAN");
    await h.type("30");
    await h.key("RETURN");
    await h.see("Plano · Criar interface · vmbr1.30");
    await h.key("n");
    await h.see("✓ Criar interface");
    expect(h.server.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr1.30", type: "vlan", autostart: "1" }]]);
    await h.key("RETURN");
    await h.key("n");
    await h.click("○ VLAN");
    await h.key("RETURN");
    await h.see("Nova VLAN em pve1");
    await h.click("○ vmbr1 ");
    await h.field("Número da VLAN");
    await h.type("31");
    await h.field("Nome");
    await h.type("vlan32");
    await h.key("RETURN");
    await h.see("O nome vlan32 já define outro número");
    await h.field("Nome");
    await h.key("BACKSPACE");
    await h.type("1");
    await h.key("RETURN");
    await h.see("Plano · Criar interface · vlan31");
    await h.key("n");
    await h.see("✓ Criar interface");
    expect(h.server.sent()[1]).toEqual([`POST ${NET}`, { iface: "vlan31", type: "vlan", "vlan-raw-device": "vmbr1", "vlan-id": "31", autostart: "1" }]);
  });

  // SPECSFY: AC-022
  test("AC-022 a bond asks for two members, and the primary only exists in its mode", async () => {
    const h = await fixture();
    await h.network();
    await h.key("n");
    await h.click("○ Bond");
    await h.key("RETURN");
    await h.see("Novo bond em pve1");
    expect(h.frame()).toMatch(/Nome +bond1/);
    await h.click("□ eno2");
    await h.key("RETURN");
    await h.see("✗ Escolha pelo menos dois membros");
    await h.click("□ eno3");
    expect(h.frame()).not.toContain("Primária");
    await h.click("○ active-backup");
    expect(h.frame()).toContain("Primária");
    await h.click("○ eno3");
    await h.key("RETURN");
    await h.see("Plano · Criar interface · bond1");
    await h.key("n");
    await h.see("✓ Criar interface");
    expect(h.server.sent()).toEqual([[`POST ${NET}`, { iface: "bond1", type: "bond", slaves: "eno2 eno3", bond_mode: "active-backup", "bond-primary": "eno3", autostart: "1" }]]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a change opens with the values of now, and its plan has the current and the new one`, async () => {
      const h = await fixture({ width, height });
      await h.network();
      await h.pick("vmbr1");
      await h.key("i");
      await h.see("Alterar vmbr1");
      expect(h.frame()).toContain("■ eno4");
      await h.key("RETURN");
      await h.see("Nada mudou");
      await h.field("Endereço IPv4");
      for (let i = 0; i < 11; i++) await h.key("BACKSPACE");
      await h.type("10.0.7.1/24");
      await h.key("RETURN");
      await h.see("Tecle i de novo");
      expect(await h.pages(2)).toMatch(/10\.0\.1\.1\/24 → 10\.0\.7\.1\/24/);
      await h.key("i");
      await h.see("✓ Alterar interface");
      expect(h.server.sent()).toEqual([[`PUT ${NET}/vmbr1`, { type: "bridge", cidr: "10.0.7.1/24" }]]);
      expect(h.flat()).toContain("A rede em uso só muda quando você aplicar");
    });
  }

  // SPECSFY: AC-022
  test("AC-022 emptied fields are taken out, and a physical interface has only its three fields", async () => {
    const h = await fixture();
    await h.network();
    await h.pick("eno4");
    await h.key("i");
    await h.see("Alterar eno4");
    expect(h.frame()).not.toContain("Endereço IPv4");
    await h.field("MTU");
    for (let i = 0; i < 4; i++) await h.key("BACKSPACE");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.frame()).toMatch(/MTU +9000 → padrão/);
    await h.key("i");
    // The port of a bridge that is not the management one asks for nothing else.
    await h.see("✓ Alterar interface");
    expect(h.server.sent()).toEqual([[`PUT ${NET}/eno4`, { type: "eth", delete: "mtu" }]]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a removal says what the interface has and who loses the network`, async () => {
      const h = await fixture({ width, height });
      await h.network();
      await h.pick("vmbr1");
      await h.key("d");
      await h.see("Tecle d de novo");
      expect(h.flat()).toContain("Ficam sem rede nesta bridge: web-01 (100).");
      expect(h.flat()).toContain("fica pendente");
      const text = await h.pages(3);
      expect(text).toMatch(/Endereço IPv4 10\.0\.1\.1\/24/);
      expect(text).toMatch(/Portas eno4/);
      await h.key("d");
      await h.see("✓ Remover interface");
      expect(h.server.writes()).toEqual([`DELETE ${NET}/vmbr1`]);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 the management interface is not removed: the screen says why and nothing runs", async () => {
    const h = await fixture();
    await h.network();
    await h.pick("vmbr0");
    expect(h.bar()).not.toMatch(/ d +remover/);
    expect(h.frame()).not.toContain("[d] Remover");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("O nó pve1 é alcançado por esta interface");
    await h.key("d");
    await h.key("RETURN");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-022
  test("AC-022 a change of the management interface asks for the name of the node", async () => {
    const h = await fixture();
    await h.network();
    await h.pick("vmbr0");
    await h.key("i");
    await h.see("Alterar vmbr0");
    await h.field("MTU");
    await h.type("9000");
    await h.key("RETURN");
    await h.see("Digite o nome do nó pve1");
    expect(h.flat()).toMatch(/--allow-\s?management/);
    expect(h.flat()).toContain("só o console do próprio nó");
    await h.type("pve");
    await h.key("RETURN");
    await h.see("não confere com pve1");
    expect(h.server.writes()).toEqual([]);
    await h.type("1");
    await h.key("RETURN");
    await h.see("✓ Alterar interface");
    expect(h.server.sent()).toEqual([[`PUT ${NET}/vmbr0`, { type: "bridge", cidr: "192.168.1.10/24", mtu: "9000" }]]);
  });

  // SPECSFY: AC-022
  test("AC-022 a refusal of Proxmox shows the cause and the form comes back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.fail[`POST ${NET}`] = { status: 500, message: "interface name is reserved" }; } });
    await h.network();
    await h.key("n");
    await h.key("RETURN");
    await h.see("Nova bridge em pve1");
    await h.click("□ eno3");
    await h.field("Comentário");
    await h.type("armazenamento");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✗ Criar interface");
    expect(h.flat()).toContain("interface name is reserved");
    await h.key("RETURN");
    await h.see("Nova bridge em pve1");
    expect(h.frame()).toContain("■ eno3");
    expect(h.frame()).toMatch(/Comentário +armazenamento/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: applying shows the whole difference, follows the task and reads the network again`, async () => {
      let free = () => {};
      const h = await fixture({ width, height, before: waits(NEW_BRIDGE) });
      await h.network();
      await h.see("mudanças pendentes");
      await h.key("a");
      await h.see("Tecle a de novo");
      expect(h.frame()).toContain("Plano · Aplicar mudanças · pve1");
      expect(h.flat()).toContain("A rede de pve1 é recarregada");
      const text = await h.pages(2);
      for (const part of ["+auto vmbr1", "address 10.0.1.1/24", "bridge-ports eno4"]) expect(text).toContain(part);
      expect(h.server.writes()).toEqual([]);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("a");
      expect(h.frame()).toContain("Em andamento · Aplicar mudanças");
      free();
      await h.see("✓ Aplicar mudanças");
      expect(h.server.writes()).toEqual([`PUT ${NET}`]);
      expect(h.frame()).toContain("srvreload");
      await h.key("RETURN");
      await h.key("TAB");
      await h.see("em uso");
      expect(h.flat()).toContain(NONE);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 discarding has its own plan and does not touch the network in use", async () => {
    const h = await fixture({ before: waits(MANAGEMENT) });
    await h.network();
    await h.see("mudanças pendentes");
    await h.key("x");
    await h.see("Tecle x de novo");
    expect(h.flat()).toContain("A rede em uso não muda");
    expect(h.frame()).toContain("-    address 192.168.1.10/24");
    await h.key("x");
    await h.see("✓ Descartar mudanças");
    expect(h.server.writes()).toEqual([`DELETE ${NET}`]);
  });

  for (const [key, title] of [["a", "Aplicar mudanças"], ["x", "Descartar mudanças"]] as const) {
    // SPECSFY: AC-022
    test(`AC-022 with another difference since the plan, "${title}" is refused, says why and reads again`, async () => {
      const h = await fixture({ before: waits(NEW_BRIDGE) });
      await h.network();
      await h.see("mudanças pendentes");
      await h.key(key);
      await h.see(`Tecle ${key} de novo`);
      h.server.changes.pve1 = OTHER;
      await h.key(key);
      await h.see(`✗ ${title}`);
      expect(h.flat()).toContain("As mudanças pendentes mudaram depois do plano");
      expect(h.server.writes()).toEqual([]);
      // Enter brings the plan of what waits now.
      await h.key("RETURN");
      await h.see(`Tecle ${key} de novo`);
      expect(h.frame()).toContain("10.9.9.9/24");
      await h.key(key);
      await h.see(`✓ ${title}`);
    });
  }

  // SPECSFY: AC-022
  test("AC-022 applying a change of the management interface asks for the name of the node, and Esc leaves it waiting", async () => {
    const h = await fixture({ before: waits(MANAGEMENT) });
    await h.network();
    await h.see("mudanças pendentes");
    await h.key("a");
    await h.see("Digite o nome do nó pve1");
    expect(h.flat()).toContain("tocam a interface por onde o nó pve1 é alcançado");
    await h.key("RETURN");
    await h.see("não confere com pve1");
    await h.key("ESCAPE");
    await h.see("Ação cancelada");
    expect(h.server.writes()).toEqual([]);
    await h.key("a");
    await h.see("Digite o nome do nó pve1");
    await h.type("pve1");
    await h.key("RETURN");
    await h.see("✓ Aplicar mudanças");
    expect(h.server.writes()).toEqual([`PUT ${NET}`]);
  });

  // SPECSFY: AC-022
  test("AC-022 a task that fails and a node without ifupdown2 say what happened", async () => {
    const h = await fixture({ before: (server) => { waits(NEW_BRIDGE)(server); server.exit = "command 'ifreload -a' failed: exit code 1"; } });
    await h.network();
    await h.see("mudanças pendentes");
    await h.key("a");
    await h.see("Tecle a de novo");
    await h.key("a");
    await h.see("✗ Aplicar mudanças");
    expect(h.flat()).toContain("ifreload -a");
    await h.key("ESCAPE");
    waits(NEW_BRIDGE)(h.server);
    h.server.fail[`PUT ${NET}`] = { status: 500, message: "you need ifupdown2 to reload network configuration" };
    await h.key("u");
    await h.see("mudanças pendentes");
    await h.key("a");
    await h.see("Tecle a de novo");
    await h.key("a");
    await h.see("não tem o ifupdown2");
  });
});

describe("Keys, states, parity and frames of the network", () => {
  // SPECSFY: AC-023
  test("AC-023 the key is in the bar and in the help, with ? and q, and the panel has the keys of its actions", async () => {
    const h = await fixture({ width: 200, height: 60, before: waits(NEW_BRIDGE) });
    expect(h.bar()).toMatch(/ ; +rede/);
    await h.key("?");
    await h.see(/; +rede/);
    await h.key("ESCAPE");
    await h.network();
    await h.see("mudanças pendentes");
    await h.pick("vmbr1");
    for (const part of [/n +criar/, /i +alterar/, /d +remover/, /a +aplicar/, /x +descartar/, /f +tipo/, /Tab +pendências/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
    await h.key("?");
    for (const part of [/n +criar/, /x +descartar/, /f +tipo/]) expect(h.frame()).toMatch(part);
  });

  // SPECSFY: AC-023
  test("AC-023 80×24: ? and q stay in the bar", async () => {
    const h = await fixture({ width: 80, height: 24, before: waits(NEW_BRIDGE) });
    await h.network();
    for (const part of [/n +criar/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
  });

  for (const [width, height] of [[80, 24], [120, 40]] as const) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: the mouse does what the keys do`, async () => {
      const h = await fixture({ width, height, before: (server) => { waits(NEW_BRIDGE)(server); server.nodes.push(["pve2", "online"]); } });
      await h.see("scsi0");
      await h.click("192.168.1.10:8006");
      for (let i = 0; i < 4 && !h.frame().includes("[;] Rede"); i++) await h.key(PAGE_DOWN);
      await h.click("[;] Rede");
      await h.see("vmbr0");
      // A short terminal scrolls to the interface and back to the buttons.
      for (let i = 0; i < 4 && !h.frame().includes("  vmbr1.20 "); i++) await h.key(PAGE_DOWN);
      await h.click("  vmbr1.20 ");
      expect(h.frame()).toMatch(/▌ vmbr1\.20 /);
      const top = async () => { for (let i = 0; i < 4 && !h.frame().includes("[n] Nova interface"); i++) await h.key(PAGE_UP); };
      await top();
      await h.click("[n] Nova interface");
      expect(h.frame()).toContain("Nova interface em pve1");
      await h.click(" Cancelar ");
      await top();
      if (width < 110) await h.click("[Tab] Ver");
      await h.click("[x] Descartar");
      await h.see("Tecle x de novo");
      await h.click("[Esc] Cancelar");
      if (width < 110) await h.click("[Tab] Interfaces");
      await top();
      await h.click("[→] Nó");
      await h.see("Rede · pve2 · 2");
      expect(h.server.writes()).toEqual([]);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 the seven commands have the key of the TUI in the parity table", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions;
      const keys = Object.fromEntries(actions.map((a) => [a.label, a.key]));
      expect(keys, edition).toMatchObject({
        "proxmox network list": ";", "proxmox network show": ";", "create network interface": "n", "update network interface": "i",
        "remove network interface": "d", "apply network changes": "a", "discard network changes": "x",
      });
      // No other read of the module opens with this key.
      expect(actions.filter((a) => a.key === ";")).toHaveLength(2);
    }
  });

  // SPECSFY: AC-023
  test("AC-023 reading and a node without interfaces", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => { server.network.pve1 = []; server.holdReads = new Promise((resolve) => { free = resolve; }); } });
    await h.network("… Lendo a rede");
    free();
    await h.see("○ Nenhuma interface em pve1");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a read that fails says the cause, and the lack of permission names the role`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.fail[`GET ${NET}`] = { status: 403, message: "Permission check failed" }; } });
      await h.network("✗ com erro");
      const text = await h.pages(2);
      expect(text).toContain("O token não tem permissão para isto.");
      expect(text).toContain("PVEAuditor");
      expect(text).toContain("Sys.Modify");
      expect(text).toContain("Permission check failed");
      h.server.fail = { [`GET ${NET}`]: { status: 500, message: "got timeout" } };
      await h.key("u");
      await h.see("(status 500)");
      h.server.fail = {};
      await h.key("u");
      await h.see("vmbr0");
    });
  }

  // SPECSFY: AC-023
  test("AC-023 a write without permission names the role, and an offline node is told and not asked", async () => {
    const h = await fixture({ before: (server) => { server.nodes.push(["pve2", "offline"]); server.fail[`DELETE ${NET}/vmbr1`] = { status: 403, message: "Permission check failed (/nodes/pve1, Sys.Modify)" }; } });
    await h.network();
    await h.pick("vmbr1");
    await h.key("d");
    await h.see("Tecle d de novo");
    await h.key("d");
    await h.see("✗ Remover interface");
    expect(h.flat()).toContain("um papel com Sys.Modify");
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("✗ offline");
    expect(h.flat() + h.frame()).toContain("O nó pve2 não está online");
    await h.key("n");
    expect(h.frame()).not.toContain("Nova interface em");
    expect(h.server.calls.some((c) => c.includes("/nodes/pve2/network"))).toBe(false);
  });

  // SPECSFY: AC-023
  test("AC-023 values that Proxmox would not take are refused in the form, before any request", async () => {
    const h = await fixture();
    await h.network();
    await h.key("n");
    await h.key("RETURN");
    await h.see("Nova bridge em pve1");
    await h.click("Nome");
    await h.key("BACKSPACE");
    await h.type("1");
    await h.key("RETURN");
    await h.see("vmbr1 já existe em pve1");
    await h.key("BACKSPACE");
    await h.type("3");
    await h.field("Gateway IPv4");
    await h.type("10.0.2.254");
    await h.key("RETURN");
    await h.see("O gateway precisa de um endereço IPv4");
    await h.field("Endereço IPv4");
    await h.type("10.0.2.1");
    await h.key("RETURN");
    await h.see("Use um IPv4 com a máscara");
    await h.type("/24");
    await h.key("RETURN");
    await h.see("vmbr0 já tem o gateway IPv4");
    await h.field("Gateway IPv4");
    for (let i = 0; i < 10; i++) await h.key("BACKSPACE");
    await h.field("MTU");
    await h.type("100");
    await h.key("RETURN");
    await h.see("1280 a 65520");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: frames of the network, of the form and of the plan to apply`, async () => {
      const h = await fixture({ width, height, before: waits(NEW_BRIDGE) });
      await h.network();
      await h.pick("vmbr1");
      if (width >= 100) await h.see("web-01 (100)");
      await h.pinned("network");
      await h.key("n");
      await h.key("RETURN");
      await h.see("Nova bridge em pve1");
      await h.pinned("network-create");
      await h.key("ESCAPE");
      await h.key("a");
      await h.see("Tecle a de novo");
      await h.pinned("network-apply");
    });

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-023
      test(`AC-023 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long texts keep the panels whole in every state, and no text has the color of its ground`, async () => {
        const long = "um comentário bem comprido, com muitas palavras, para ver onde a linha quebra ".repeat(3);
        const h = await fixture({ width, height, en, theme, before: (server) => { waits(MANAGEMENT)(server); Object.assign(server.get("vmbr1"), { comments: long, bridge_ports: "eno4 enx00e04c680001 enx00e04c680002", cidr6: "2001:db8:1234:5678:9abc:def0:1234:5678/64" }); server.nodes.push(["pve2", "offline"]); } });
        /** Every line of the panels has as many columns as the terminal lets, and nothing is drawn as a key or a hole. */
        const whole = (state: string) => {
          const lines = h.frame().split("\n").slice(3, height - 1);
          for (const line of lines.filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), `${state}\n${h.frame()}`).toMatch(/[│╮╯]$/);
          expect(h.frame(), state).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
          for (const { spans } of h.ui.captureSpans().lines) for (const span of spans) if (/[\p{L}\d]/u.test(span.text) && span.bg.a > 0) expect(span.fg.equals(span.bg), `${state}: ${span.text}`).toBe(false);
        };
        await h.network();
        await h.pick("vmbr1");
        whole("list");
        await h.key("TAB");
        whole("pending");
        await h.key("TAB");
        await h.key("i");
        await h.see(en ? "Edit vmbr1" : "Alterar vmbr1");
        whole("form");
        await h.key("ESCAPE");
        await h.key("d");
        await h.see(en ? "Press d again" : "Tecle d de novo");
        whole("removal");
        await h.key("ESCAPE");
        await h.key("a");
        await h.see(en ? "Type the name of the node pve1" : "Digite o nome do nó pve1");
        whole("apply");
        await h.type("pve1");
        await h.key("RETURN");
        await h.see(en ? "✓ Apply changes" : "✓ Aplicar mudanças");
        whole("result");
        await h.key("RETURN");
        await h.key("ARROW_RIGHT");
        await h.see(en ? "Node pve2 is not online" : "O nó pve2 não está online");
        whole("offline");
      });
    }
  }

  // SPECSFY: AC-023
  test("AC-023 every text of the network exists in the two languages, out of the ones the web loads", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.nt."));
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
    }
  });
});
