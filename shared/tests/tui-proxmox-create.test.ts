/**
 * Creation and configuration of guests in the Proxmox module of the TUI (spec
 * 0094, FR-010, AC-029 to AC-031): the choice between VM and container, both
 * forms with what the chosen node offers, the present values of a guest, the
 * larger disk, and what the forms say when something is missing or fails.
 *
 * The server is a fake `fetch` that keeps what each write changed; the
 * database and the vault live in a temporary folder. No test reaches a
 * network, a Proxmox server or `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition } from "../core/app/edition";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { parityRows } from "../parity";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { resetTuiLanguage, TEXT_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const ISO = "local:iso/debian-13.iso";
const TEMPLATE = "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst";
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGZha2VrZXlmYWtla2V5ZmFrZWtleWZha2VrZXlmYWtl luiz";
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";

type Params = Record<string, string>;

/** Simulated cluster of three nodes, one of them offline, with a VM that is on, a container and a VM template. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, node: string, status = "running", extra = {}) => ({ vmid, type, name, node, status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...extra });
  const self = {
    calls,
    guests: [guest(100, "qemu", "web-01", "pve1"), guest(102, "lxc", "proxy", "pve1"), guest(110, "qemu", "modelo", "pve1", "stopped", { template: 1 })] as Array<Record<string, any>>,
    configs: {
      100: { name: "web-01", ostype: "l26", cores: 2, memory: "4096", description: "site principal\n", onboot: 1, scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "/dev/sdb,size=100G", ide2: `${ISO},media=cdrom,size=700M`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" },
      102: { hostname: "proxy", ostype: "debian", cores: 1, memory: 512, swap: 256, rootfs: "local-lvm:vm-102-disk-0,size=8G", net0: "name=eth0,bridge=vmbr0,ip=dhcp" },
      110: { name: "modelo", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:base-110-disk-0,size=32G" },
    } as Record<string, Record<string, any>>,
    images: {
      "pve1/local": [{ volid: ISO, content: "iso", size: 700_000_000 }, { volid: TEMPLATE, content: "vztmpl", size: 130_000_000 }],
      "pve2/local": [{ volid: "local:iso/alpine.iso", content: "iso" }],
    } as Record<string, Array<Record<string, unknown>>>,
    bridges: { pve1: [{ iface: "br9" }, { iface: "vmbr0", active: 1, cidr: "192.168.1.10/24", comments: "rede da casa" }], pve2: [{ iface: "vmbr7", active: 1 }] } as Record<string, Array<Record<string, unknown>>>,
    /** Answer of the next writes, of the reads of images and of the configurations; and the end of the task. */
    refuse: undefined as { status: number; message: string } | undefined,
    brokenImages: undefined as string | undefined,
    brokenConfig: undefined as string | undefined,
    exitstatus: "OK",
    /** Whether the resize answers with a task. */
    resizeTask: true,
    holdImages: undefined as Promise<void> | undefined,
    holdTasks: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    /** Path and form of the only write. */
    sent(): { path: string; body: Params } {
      expect(self.writes()).toHaveLength(1);
      const [path, query] = self.writes()[0]!.split("?");
      return { path: path!, body: Object.fromEntries(new URLSearchParams(query)) };
    },
    reply(method: string, path: string, params: Params): unknown {
      const use = { cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB };
      if (path === "/nodes") return [{ node: "pve1", status: "online", ...use }, { node: "pve2", status: "online", ...use }, { node: "pve3", status: "offline" }];
      if (path === "/cluster/nextid") return "105";
      if (path === "/cluster/resources" && params.type === "storage") {
        const store = (node: string, storage: string, plugintype: string, content: string) => ({ storage, node, plugintype, content, disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 });
        return [store("pve1", "local-lvm", "lvmthin", "images,rootdir"), store("pve1", "ssd", "lvmthin", "images"), store("pve1", "local", "dir", "iso,vztmpl"), store("pve2", "tank", "zfspool", "images,rootdir"), store("pve2", "local", "dir", "iso,vztmpl")];
      }
      if (path === "/cluster/resources") return self.guests;
      if (path.includes("/tasks/")) return { status: "stopped", exitstatus: self.exitstatus };
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (rest === "network") return self.bridges[node] ?? [];
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return (self.images[`${node}/${storage}`] ?? []).filter((i) => i.content === params.content);
      if (method === "POST" && (rest === "qemu" || rest === "lxc")) {
        self.guests.push(guest(Number(params.vmid), rest, params.name ?? params.hostname!, node, params.start ? "running" : "stopped"));
        self.configs[params.vmid!] = { ...params };
        return `UPID:${node}:0001:0002:0003:create:${params.vmid}:root@pam:`;
      }
      const [, vmid = "", what] = rest.match(/^(?:qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const row = self.guests.find((g) => String(g.vmid) === vmid);
      if (what === "status/current") return { ...row, cpus: row!.type === "qemu" ? 2 : 1 };
      if (what === "snapshot") return [{ name: "current" }];
      if (what === "config" && method === "GET") return self.configs[vmid];
      if (what === "config") {
        const { delete: gone, ...set } = params;
        Object.assign(self.configs[vmid]!, set);
        if (gone) delete self.configs[vmid]![gone];
        return null;
      }
      if (what === "resize") {
        self.configs[vmid]![params.disk!] = String(self.configs[vmid]![params.disk!]).replace(/size=\d+G/, "size=42G");
        return self.resizeTask ? `UPID:${node}:0001:0002:0003:resize:${vmid}:root@pam:` : null;
      }
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      const fail = (status: number, message: string) => Response.json({ data: null, message }, { status });
      if (init.method !== "GET" && self.refuse) return fail(self.refuse.status, self.refuse.message);
      if (path.endsWith("/content")) {
        if (self.holdImages) await self.holdImages;
        if (self.brokenImages) return fail(500, self.brokenImages);
      }
      if (path.includes("/tasks/") && self.holdTasks) await self.holdTasks;
      if (init.method === "GET" && path.endsWith("/config") && self.brokenConfig) return fail(500, self.brokenConfig);
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvc-"));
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
  const deps: ProxmoxDeps = { db, fetch: server.fetch as never, which: () => false, now: () => new Date("2026-12-26T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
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
    for (const key of Object.keys(proxmoxTuiDeps)) delete proxmoxTuiDeps[key as keyof ProxmoxDeps];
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
  /** Everything on the screen without borders and line breaks. */
  const words = () => frame().replace(/[\s│█▀▄]+/g, " ");
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const keys = async (...list: string[]) => { for (const name of list) await key(name); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string, last = false) => {
    const lines = frame().split("\n");
    const y = last ? lines.findLastIndex((line) => line.includes(text)) : lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + 1, y);
    await draw();
  };
  /** Color of the first span with the text, as #rrggbb. */
  const colorOf = (text: string) => {
    const [r, g, b] = ui.captureSpans().lines.flatMap((line) => line.spans).find((s) => s.text.includes(text))!.fg.toInts();
    return `#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  // Under 24 lines the details do not reach the disks.
  await see(height < 24 ? "[p] Snapshots" : "scsi0");
  /** Every page of the plan, which a short terminal only shows with PgDn. */
  const end = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text.replace(/- (?=[\w-])/g, "-"); };
  /** Opens the form of a new VM or container, with what the node has already read. */
  const create = async (kind: "vm" | "ct") => {
    await key("M");
    await see(en ? "New machine on casa" : "Nova máquina em casa");
    if (kind === "ct") await key(" ");
    await key("RETURN");
    await see(kind === "vm" ? (en ? "New VM on casa" : "Nova VM em casa") : en ? "New container on casa" : "Novo contêiner em casa");
  };
  /** Selects the container. */
  const container = async () => { await key("j"); await see("Detalhes · proxy"); await see("rootfs"); };
  /** Clears the field with the focus and types another value. */
  const retype = async (field: string, from: string, to: string) => { await click(field); for (let i = 0; i < from.length; i++) await key("BACKSPACE"); await type(to); };
  return { ui, server, dir, width, height, frame, flat, words, draw, see, key, keys, type, click, colorOf, end, create, container, retype };
}

/** What every form keeps on the screen, whatever its length. */
const FRAME_OF_FORM = ["Ver o plano", "Cancelar", "Enter mostra o plano", "Esc cancela"];

describe("Creating a guest in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: a VM goes from the choice to the form, the plan, the progress and the result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      expect(h.frame()).toContain("[M] Nova máquina");
      await h.key("M");
      expect(h.frame()).toMatch(/◉ VM +○ Contêiner/);
      await h.key("RETURN");
      await h.see("debian-13.iso");
      for (const label of ["Nó", "Nome", "ID", "Núcleos", "Memória (MiB)", "Armazenamento", "Disco (GiB)", "ISO", "Bridge", "Sistema", "Firmware", "Agente do QEMU", "Início automático", "Ligar depois de criar", ...FRAME_OF_FORM]) expect(h.frame()).toContain(label);
      // The defaults of the command, with the bridge it would use.
      expect(h.frame()).toMatch(/Núcleos +2 /);
      expect(h.frame()).toMatch(/Memória \(MiB\) +2048/);
      expect(h.frame()).toMatch(/◉ vmbr0/);
      expect(h.frame()).toMatch(/◉ BIOS +○ UEFI/);
      expect(h.frame()).toMatch(/◉ pve1 +○ pve2/);
      expect(h.frame()).not.toMatch(/[◉○] pve3/);
      await h.click("Nome");
      await h.type("web02");
      await h.click("Disco (GiB)");
      await h.type("32");
      await h.click("○ debian-13.iso");
      await h.key("RETURN");
      await h.see("Plano · Criar VM");
      await h.see("Tecle M de novo");
      expect(h.server.writes()).toEqual([]);
      const text = await h.end();
      expect(text).toContain("VM 105 · web02");
      expect(text).toContain("proxmox vm create --connection casa --node pve1 --name web02");
      expect(text).toContain("POST /nodes/pve1/qemu");
      h.server.holdTasks = new Promise((resolve) => { free = resolve; });
      await h.key("M");
      await h.see("Em andamento · Criar VM");
      await h.see(/━+ *1\/3/);
      free();
      await h.see("✓ Criar VM");
      const { path, body } = h.server.sent();
      expect(path).toBe("POST /nodes/pve1/qemu");
      expect(body).toMatchObject({ vmid: "105", name: "web02", cores: "2", memory: "2048", scsi0: "local-lvm:32", ide2: `${ISO},media=cdrom`, net0: "virtio,bridge=vmbr0" });
      for (const absent of ["bios", "agent", "onboot", "start"]) expect(body).not.toHaveProperty(absent);
      expect(h.flat()).toContain("VM 105 · web02 · pve1 ○ desligado");
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-vm-create"))).toBe(true);
      await h.key("RETURN");
      // The new VM is the selected one.
      await h.see("Detalhes · web02");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: a container takes the template, a fixed address and the public key`, async () => {
      const h = await fixture({ width, height });
      await h.create("ct");
      await h.see("debian-13-standard");
      expect(h.frame()).toMatch(/Núcleos +1 /);
      expect(h.frame()).toMatch(/Swap \(MiB\) +512/);
      expect(h.frame()).toMatch(/◉ DHCP +○ Fixo/);
      // Only the storage that takes containers.
      expect(h.frame()).not.toContain("○ ssd");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      expect(h.words()).not.toMatch(/senha/i);
      await h.click("Nome");
      await h.type("app01");
      await h.click("Disco (GiB)");
      await h.type("8");
      await h.click("○ Fixo");
      await h.key("TAB");
      await h.type("192.168.1.50/24");
      await h.key("TAB");
      await h.type("192.168.1.1");
      await h.key("TAB");
      await h.type(KEY);
      await h.key("TAB");
      await h.keys("TAB", " ");
      await h.see("Aninhamento");
      await h.keys("TAB", "TAB", " ");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      await h.key("RETURN");
      await h.see("Plano · Criar contêiner");
      await h.see("Tecle M de novo");
      expect(await h.end()).toContain("proxmox ct create --connection casa --node pve1 --hostname app01");
      await h.key("M");
      await h.see("✓ Criar contêiner");
      const { path, body } = h.server.sent();
      expect(path).toBe("POST /nodes/pve1/lxc");
      expect(body).toEqual({ vmid: "105", hostname: "app01", ostemplate: TEMPLATE, cores: "1", memory: "512", swap: "512", rootfs: "local-lvm:8", net0: "name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1", unprivileged: "1", "ssh-public-keys": KEY, features: "nesting=1", start: "1" });
      expect(h.flat()).toContain("Contêiner 105 · app01 · pve1 ● ligado");
    });
  }

  // SPECSFY: AC-029
  test("AC-029 another node brings its own images, bridges and storages, and every toggle reaches the command", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.create("vm");
    await h.see("debian-13.iso");
    await h.click("○ pve2");
    await h.see("alpine.iso");
    expect(h.frame()).not.toContain("debian-13.iso");
    expect(h.frame()).toContain("◉ vmbr7");
    expect(h.frame()).toContain("◉ tank");
    await h.click("Nome");
    await h.type("web03");
    await h.key("TAB");
    await h.type("300");
    await h.click("Disco (GiB)");
    await h.type("10");
    await h.click("○ UEFI");
    for (const label of ["Agente do QEMU", "Início automático", "Ligar depois de criar"]) { await h.click(label); await h.key(" "); }
    await h.key("RETURN");
    await h.see("Tecle M de novo");
    expect(h.flat()).toContain("! A VM é criada sem mídia de instalação.");
    await h.click("[M] Confirmar");
    await h.see("✓ Criar VM");
    const { path, body } = h.server.sent();
    expect(path).toBe("POST /nodes/pve2/qemu");
    expect(body).toMatchObject({ vmid: "300", scsi0: "tank:10", efidisk0: "tank:1,efitype=4m,pre-enrolled-keys=1", bios: "ovmf", net0: "virtio,bridge=vmbr7", agent: "1", onboot: "1", start: "1" });
    expect(body).not.toHaveProperty("ide2");
    // The images are read once for each node.
    expect(h.server.calls.filter((c) => c.startsWith("GET /nodes/pve1/network"))).toHaveLength(1);
  });

  for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
    for (const [width, height] of SIZES) {
      // SPECSFY: AC-029
      test(`AC-029 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: the key bar names the creation, ? and q, and no text is missing`, async () => {
        const h = await fixture({ width, height, en, theme });
        const bar = () => h.frame().split("\n")[height - 1]!;
        expect(bar()).toMatch(en ? /M +new machine/ : /M +nova máquina/);
        expect(bar()).toContain("?");
        expect(bar()).toMatch(en ? /q +quit/ : /q +sair/);
        for (const kind of ["vm", "ct"] as const) {
          await h.create(kind);
          await h.see("debian-13");
          for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
          expect(h.frame()).not.toMatch(/undefined|NaN|\[object/);
          await h.key("ESCAPE");
        }
      });
    }
  }

  // SPECSFY: AC-029
  test("AC-029 the help and the parity table name the keys, and none of them repeats another of the guests", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({ "proxmox image list": "y", "proxmox bridges": "M", "create VM": "M", "create container": "M", "update guest": "i", "resize disk": "r" });
    const others = ["start", "shutdown", "stop", "reboot", "suspend", "resume", "create snapshot", "clone guest", "remove guest", "migrate guest"].map((label) => keys[label]);
    for (const key of ["M", "i", "r"]) expect(others).not.toContain(key);
    const h = await fixture({ width: 200, height: 60 });
    await h.key("?");
    for (const row of [/M +nova máquina/, /i +alterar/, /r +aumentar disco/]) expect(h.frame()).toMatch(row);
  });

  // SPECSFY: AC-029
  test("AC-029 the mouse does the whole creation, from the button to the confirmation", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.click("[M] Nova máquina");
    await h.click("○ Contêiner");
    await h.click("Continuar");
    await h.see("debian-13-standard");
    await h.click("Nome");
    await h.type("app02");
    await h.click("Disco (GiB)");
    await h.type("4");
    await h.click("Ver o plano");
    await h.see("[M] Confirmar");
    expect(h.flat()).toContain("! O SetupVibe não define senha e não há chave pública");
    await h.click("[M] Confirmar");
    await h.see("✓ Criar contêiner");
    expect(h.server.sent().body).toMatchObject({ hostname: "app02", rootfs: "local-lvm:4", net0: "name=eth0,bridge=vmbr0,ip=dhcp" });
  });

  // SPECSFY: AC-029
  test("AC-029 a server without any guest offers the first one", async () => {
    const h = await fixture({ width: 80, height: 24 });
    h.server.guests = [];
    await h.key("u");
    await h.see("○ Nenhuma VM ou");
    expect(h.frame()).toContain("[M] Nova máquina");
    await h.create("vm");
    await h.key("ESCAPE");
    await h.key("c");
    expect(h.frame()).toContain("[M] Nova máquina");
    await h.create("ct");
  });

  for (const kind of ["vm", "ct"] as const) {
    for (const [width, height] of SIZES) {
      // SPECSFY: AC-029
      test(`AC-029 reference frame of the new ${kind} · ${width}×${height}`, async () => {
        const h = await fixture({ width, height });
        await h.create(kind);
        await h.see("debian-13");
        await h.see("vmbr0");
        // The header carries the clock and the real system: the frame pins what is under it.
        const panels = h.frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
        const file = Bun.file(new URL(`./tui-frames/proxmox-create-${kind}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
        expect(panels).toBe(await file.text());
      });
    }
  }
});

describe("Changing a guest in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 ${width}×${height}: the form opens with the present values and only the cores go to the command`, async () => {
      const h = await fixture({ width, height });
      expect(h.frame()).toContain("[i] Alterar");
      await h.key("i");
      await h.see("Alterar web-01 (100)");
      expect(h.frame()).toMatch(/Núcleos +2 /);
      expect(h.frame()).toMatch(/Memória \(MiB\) +4096/);
      expect(h.frame()).toContain("site principal");
      expect(h.frame()).toContain("◉ Sim");
      expect(h.frame()).not.toContain("Swap");
      await h.retype("Núcleos", "2", "4");
      await h.key("RETURN");
      await h.see("Tecle i de novo");
      expect(h.flat()).toMatch(/Núcleos 2 → 4/);
      expect(h.flat()).toContain("! A máquina não está desligada");
      expect(await h.end()).toContain("proxmox guest set 100 --connection casa --cores 4 --yes");
      expect(h.server.writes()).toEqual([]);
      await h.key("i");
      await h.see("✓ Alterar máquina");
      expect(h.server.writes()).toEqual(["PUT /nodes/pve1/qemu/100/config?cores=4"]);
      expect(h.flat()).toMatch(/Núcleos 2 → 4/);
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
    });
  }

  // SPECSFY: AC-030
  test("AC-030 a container also has the swap, and erasing the description and the automatic start are sent alone", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { Object.assign(server.configs[102]!, { description: "borda", onboot: 1 }); } });
    await h.container();
    await h.key("i");
    await h.see("Alterar proxy (102)");
    expect(h.frame()).toMatch(/Swap \(MiB\) +256/);
    await h.retype("Swap (MiB)", "256", "0");
    await h.retype("Descrição", "borda", "");
    await h.click("Início automático");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.end();
    expect(text).toContain("256 MiB → 0 MiB");
    expect(text).toContain("borda → vazio");
    expect(text).toContain("sim → não");
    await h.key("i");
    await h.see("✓ Alterar máquina");
    expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/lxc/102/config", body: { swap: "0", delete: "description", onboot: "0" } });
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 ${width}×${height}: +10 on a disk shows the size of now and the next one, and runs the resize`, async () => {
      const h = await fixture({ width, height });
      expect(h.frame()).toContain("[r] Aumentar disco");
      await h.key("r");
      await h.see("Aumentar disco de web-01 (100)");
      expect(h.frame()).toContain("scsi0 · 32 GiB");
      // Neither the CD drive nor a device of the node can grow here.
      expect(h.words()).not.toMatch(/[◉○] (?:ide2|scsi1)/);
      await h.click("Tamanho (GiB)");
      await h.type("+10");
      expect(h.frame()).toContain("32 GiB → 42 GiB");
      await h.key("RETURN");
      await h.see("Tecle r de novo");
      expect(h.flat()).toContain("32 GiB → 42 GiB");
      expect(h.flat()).toContain("! O disco não pode ser diminuído depois. A partição e o sistema de arquivos");
      expect(await h.end()).toContain("proxmox guest resize 100 --connection casa --disk scsi0 --size +10G --yes");
      expect(h.server.writes()).toEqual([]);
      await h.key("r");
      await h.see("✓ Aumentar disco");
      expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/qemu/100/resize", body: { disk: "scsi0", size: "+10G" } });
      expect(h.flat()).toContain("UPID:pve1");
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
    });
  }

  // SPECSFY: AC-030
  test("AC-030 the disk of a container is rootfs, the final size also works and an answer without a task is a success", async () => {
    const h = await fixture({ before: (server) => { server.resizeTask = false; } });
    await h.container();
    await h.click("[r] Aumentar disco");
    await h.see("rootfs · 8 GiB");
    await h.click("Tamanho (GiB)");
    await h.type("42");
    expect(h.frame()).toContain("8 GiB → 42 GiB");
    await h.key("RETURN");
    await h.see("Tecle r de novo");
    expect(h.flat()).not.toContain("A partição e o sistema de arquivos");
    await h.key("r");
    await h.see("✓ Aumentar disco");
    expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/lxc/102/resize", body: { disk: "rootfs", size: "42G" } });
    expect(h.flat()).toContain("8 GiB → 42 GiB");
    expect(h.flat()).not.toContain("já estava assim");
  });

  // SPECSFY: AC-030
  test("AC-030 a template can be edited, and its disk says why it does not grow", async () => {
    const h = await fixture();
    await h.keys("j", "j");
    await h.see("Detalhes · modelo");
    expect(h.frame()).toContain("[i] Alterar");
    expect(h.frame()).not.toContain("[r] Aumentar disco");
    await h.key("r");
    await h.see("O disco de um modelo não aumenta.");
    await h.key("ESCAPE");
    await h.key("i");
    await h.see("Alterar modelo (110)");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-030
  test("AC-030 a VM with two sockets says that the cores are for each one", async () => {
    const h = await fixture({ before: (server) => { server.configs[100]!.cores = 1; server.configs[100]!.sockets = 2; } });
    await h.key("i");
    await h.see("Por soquete: esta VM tem 2.");
  });
});

describe("What the forms of the guests say when something is missing or fails", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: a VM without a name keeps the form open on it, and nothing is asked`, async () => {
      const h = await fixture({ width, height });
      await h.create("vm");
      await h.see("debian-13.iso");
      const before = h.server.calls.length;
      await h.key("RETURN");
      expect(h.words()).toContain("✗ Use até 63 letras");
      expect(h.colorOf("✗ Use até")).toBe(String(themes.night.error).toLowerCase());
      // The field has the focus: what is typed goes to it.
      await h.type("web02");
      expect(h.frame()).toMatch(/Nome +web02/);
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Informe o tamanho em GiB inteiros");
      await h.type("0");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Informe o tamanho em GiB inteiros");
      expect(h.server.calls.slice(before)).toEqual([]);
    });
  }

  // SPECSFY: AC-031
  test("AC-031 the id, the numbers, the address, the gateway and the key are checked in the form", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.create("ct");
    await h.see("debian-13-standard");
    await h.click("Nome");
    await h.type("app01");
    await h.key("TAB");
    await h.type("100");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ O ID 100 já está em uso.");
    await h.retype("ID", "100", "");
    await h.retype("Memória (MiB)", "512", "8");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use MiB inteiros, de 16 em diante.");
    await h.retype("Memória (MiB)", "8", "512");
    await h.click("Disco (GiB)");
    await h.type("8");
    await h.click("○ Fixo");
    await h.key("TAB");
    await h.type("192.168.1.50");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use um IPv4 com a máscara");
    await h.type("/24");
    await h.key("TAB");
    await h.type("roteador");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use um IPv4, como 192.168.1.1.");
    for (let i = 0; i < 8; i++) await h.key("BACKSPACE");
    await h.key("TAB");
    await h.type("-----BEGIN OPENSSH PRIVATE KEY-----");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Isto não é uma chave pública.");
    // A message of two lines still leaves the whole form on the screen, and goes away with the correction.
    for (const part of ["╭─ Novo contêiner em casa", "chave privada.", ...FRAME_OF_FORM]) expect(h.frame()).toContain(part);
    expect(h.frame()).toMatch(/╰─+╯\s*$/);
    await h.key("BACKSPACE");
    expect(h.frame()).not.toContain("✗ Isto não é");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: without a template the container shows the next step, reads again and goes to another node`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.images["pve1/local"]!.pop(); } });
      await h.create("ct");
      await h.see("○ Nenhum template de contêiner em pve1");
      expect(h.words()).toContain("CT Templates");
      expect(h.frame()).toContain("Ler de novo");
      for (const hidden of ["Núcleos", "Chave pública", "Ver o plano"]) expect(h.frame()).not.toContain(hidden);
      h.server.images["pve1/local"]!.push({ volid: TEMPLATE, content: "vztmpl", size: 130_000_000 });
      await h.key("RETURN");
      await h.see("debian-13-standard");
      expect(h.frame()).toContain("Ver o plano");
      await h.click("○ pve2");
      await h.see("○ Nenhum template de contêiner em pve2");
      expect(h.server.writes()).toEqual([]);
    });
  }

  // SPECSFY: AC-031
  test("AC-031 without an ISO the VM goes on without media, and the form says how to send one", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { server.images["pve1/local"] = []; } });
    await h.create("vm");
    await h.see("◉ Sem mídia");
    await h.click("◉ Sem mídia");
    expect(h.words()).toContain("Nenhuma ISO neste nó");
    await h.click("Nome");
    await h.type("web02");
    await h.click("Disco (GiB)");
    await h.type("8");
    await h.key("RETURN");
    await h.see("Tecle M de novo");
    await h.key("M");
    await h.see("✓ Criar VM");
    expect(h.server.sent().body).not.toHaveProperty("ide2");
  });

  // SPECSFY: AC-031
  test("AC-031 while the node answers the form says what it reads, and it does not go on before", async () => {
    let free = () => {};
    const h = await fixture({ width: 80, height: 24 });
    h.server.holdImages = new Promise((resolve) => { free = resolve; });
    await h.create("vm");
    expect(h.frame()).toContain("… Lendo");
    await h.click("Nome");
    await h.type("web02");
    await h.click("Disco (GiB)");
    await h.type("8");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Espere a leitura do nó terminar.");
    free();
    await h.see("debian-13.iso");
    // What was typed in the meantime is still there.
    expect(h.frame()).toMatch(/Nome +web02/);
  });

  // SPECSFY: AC-031
  test("AC-031 a failure to read the templates shows the cause, and Enter reads again", async () => {
    const h = await fixture({ before: (server) => { server.brokenImages = "storage 'local' is not online"; } });
    await h.create("ct");
    await h.see("✗ Não foi possível ler os templates");
    expect(h.words()).toContain("storage 'local' is not online");
    h.server.brokenImages = undefined;
    await h.key("RETURN");
    await h.see("debian-13-standard");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: with nothing changed the edition says so, and nothing runs`, async () => {
      const h = await fixture({ width, height });
      await h.key("i");
      await h.see("Alterar web-01 (100)");
      const before = h.server.calls.length;
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Nada mudou");
      expect(h.server.calls.slice(before)).toEqual([]);
      await h.retype("Núcleos", "2", "0");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Use um número inteiro, de 1 em diante.");
      expect(h.server.writes()).toEqual([]);
    });
  }

  // SPECSFY: AC-031
  test("AC-031 a disk that would not grow is refused in the form", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("r");
    await h.see("scsi0 · 32 GiB");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Use +10 para somar ou 50 para o tamanho final");
    await h.type("32");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ O disco só cresce: use mais que 32 GiB");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: when the command fails the panel shows the cause, and Enter brings the form back filled`, async () => {
      const h = await fixture({ width, height });
      await h.create("vm");
      await h.see("debian-13.iso");
      await h.click("Nome");
      await h.type("web02");
      await h.click("Disco (GiB)");
      await h.type("32");
      await h.click("○ debian-13.iso");
      await h.key("RETURN");
      await h.see("Tecle M de novo");
      h.server.refuse = { status: 500, message: "not enough free space on local-lvm" };
      await h.key("M");
      await h.see("✗ Criar VM");
      expect(h.flat()).toContain("not enough free space on local-lvm");
      await h.click("[Enter] Voltar ao formulário");
      await h.see("Nova VM em casa");
      await h.see("◉ debian-13.iso");
      expect(h.frame()).toMatch(/Nome +web02/);
      expect(h.frame()).toMatch(/Disco \(GiB\) +32/);
      // The id is still the free one of the moment, not the one of the plan.
      expect(h.frame()).not.toMatch(/ID +105/);
      h.server.refuse = undefined;
      await h.key("RETURN");
      await h.see("Tecle M de novo");
      await h.key("M");
      await h.see("✓ Criar VM");
    });
  }

  // SPECSFY: AC-031
  test("AC-031 a task that ends with an error shows its message and UPID, and the edition also comes back filled", async () => {
    const h = await fixture();
    h.server.exitstatus = "lvcreate failed: no space";
    await h.key("r");
    await h.see("scsi0 · 32 GiB");
    await h.key("TAB");
    await h.type("+10");
    await h.key("RETURN");
    await h.see("Tecle r de novo");
    await h.key("r");
    await h.see("✗ Aumentar disco");
    expect(h.flat()).toContain("lvcreate failed: no space");
    expect(h.flat().replaceAll(" ", "")).toContain("UPID:pve1");
    await h.key("RETURN");
    await h.see("Aumentar disco de web-01 (100)");
    expect(h.frame()).toMatch(/Tamanho \(GiB\) +\+10/);
    await h.key("ESCAPE");
    h.server.refuse = { status: 403, message: "Permission check failed (/vms/100, VM.Config.CPU)" };
    await h.key("i");
    await h.see("Alterar web-01 (100)");
    await h.retype("Núcleos", "2", "6");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    await h.key("i");
    await h.see("✗ Alterar máquina");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("PVEVMAdmin");
    await h.key("RETURN");
    await h.see("Alterar web-01 (100)");
    expect(h.frame()).toMatch(/Núcleos +6 /);
  });

  // SPECSFY: AC-031
  test("AC-031 the configuration that cannot be read opens no form and says why", async () => {
    const h = await fixture();
    h.server.brokenConfig = "VM is locked (backup)";
    await h.key("i");
    await h.see("O Proxmox respondeu com erro.");
    expect(h.flat()).toContain("VM is locked (backup)");
    expect(h.frame()).not.toContain("Memória (MiB)");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Detalhes · web-01");
  });

  for (const height of [18, 24, 30, 49, 50, 60]) {
    // SPECSFY: AC-031
    test(`AC-031 the long form of a container scrolls in ${height} lines, with Tab, with the page keys and to the refused field`, async () => {
      const h = await fixture({ width: 80, height });
      await h.create("ct");
      await h.see("debian-13-standard");
      await h.click("Nome");
      await h.type("app01");
      // The page keys leave a text field, where they would do nothing.
      for (let i = 0; i < 4; i++) await h.key(PAGE_DOWN);
      expect(h.frame()).toContain("Ligar depois de criar");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      await h.key("RETURN");
      // The refused field comes to the screen with the message.
      expect(h.frame()).toContain("Disco (GiB)");
      expect(h.frame()).toContain("✗ Informe o tamanho em GiB inteiros");
      for (let i = 0; i < 4; i++) await h.key(PAGE_UP);
      expect(h.frame()).toMatch(/Nó +◉ pve1/);
      expect(h.frame()).toMatch(/Nome +app01/);
      for (let i = 0; i < 15; i++) await h.key("TAB");
      expect(h.frame()).toContain("Ligar depois de criar");
    });
  }

  // SPECSFY: AC-031
  test("AC-031 leaving the plan runs nothing, and the creation comes back as it was left", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.create("vm");
    await h.see("debian-13.iso");
    await h.click("Nome");
    await h.type("web02");
    await h.click("Disco (GiB)");
    await h.type("8");
    await h.key("RETURN");
    await h.see("Tecle M de novo");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Ação cancelada");
    await h.create("vm");
    expect(h.frame()).toMatch(/Nome +web02/);
    expect(h.server.writes()).toEqual([]);
  });
});
