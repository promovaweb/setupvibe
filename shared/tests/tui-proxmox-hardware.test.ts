/**
 * Images, disks and network cards in the Proxmox module of the TUI (spec 0095,
 * FR-010, AC-029 to AC-031): the panel of images with the download and the
 * removal, the disks and the cards of the selected guest, and what each form
 * says when something is missing or fails.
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
const DEBIAN = "debian-13-standard_13.0-1_amd64.tar.zst";
const ALPINE = "alpine-3.22-default_20250617_amd64.tar.xz";
const MAIL = "proxmox-mail-gateway-9.0-standard_9.0-1_amd64.tar.zst";
const URL_ISO = "https://releases.exemplo.com/24.04/ubuntu-24.04.iso";
const PAGE_DOWN = "\x1b[6~";

type Params = Record<string, string>;

/** Simulated cluster: a VM that is on, a container and a VM template on pve1, and a second node without a catalog. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, node: string, status = "running", extra = {}) => ({ vmid, type, name, node, status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...extra });
  const template = (name: string, section: string, headline: string) => ({ template: name, package: name.split("_")[0], version: "1", section, os: "linux", headline });
  const self = {
    calls,
    guests: [guest(100, "qemu", "web-01", "pve1"), guest(102, "lxc", "proxy", "pve1"), guest(110, "qemu", "modelo", "pve1", "stopped", { template: 1 })] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web-01", ostype: "l26", cores: 2, memory: "4096", boot: "order=scsi0;ide2", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=100G", unused0: "local-lvm:vm-100-disk-7",
        ide2: `${ISO},media=cdrom,size=700M`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0,firewall=1,tag=20", net1: "e1000=BC:24:11:00:00:02,bridge=vmbr1",
      },
      102: { hostname: "proxy", ostype: "debian", cores: 1, memory: 512, rootfs: "local-lvm:vm-102-disk-0,size=8G", mp0: "local-lvm:vm-102-disk-1,mp=/dados,size=4G", net0: "name=eth0,bridge=vmbr0,hwaddr=BC:24:11:00:00:03,ip=192.168.1.5/24,gw=192.168.1.1,type=veth" },
      110: { name: "modelo", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:base-110-disk-0,size=32G" },
    } as Record<string, Record<string, any>>,
    images: {
      "pve1/local": [{ volid: ISO, content: "iso", size: 700_000_000 }, { volid: `local:vztmpl/${DEBIAN}`, content: "vztmpl", size: 130_000_000 }],
      "pve2/local": [{ volid: "local:iso/alpine.iso", content: "iso", size: 60_000_000 }],
    } as Record<string, Array<Record<string, unknown>>>,
    catalog: {
      pve1: [template(DEBIAN, "system", "Debian 13 Trixie"), template(ALPINE, "system", "Alpine 3.22 leve"), template(MAIL, "mail", "Proxmox Mail Gateway")],
      pve2: [],
    } as Record<string, Array<Record<string, unknown>>>,
    bridges: { pve1: [{ iface: "vmbr1", active: 1 }, { iface: "vmbr0", active: 1, cidr: "192.168.1.10/24", comments: "rede da casa" }], pve2: [{ iface: "vmbr7", active: 1 }] } as Record<string, Array<Record<string, unknown>>>,
    refuse: undefined as { status: number; message: string } | undefined,
    brokenImages: undefined as string | undefined,
    brokenCatalog: undefined as string | undefined,
    brokenBridges: undefined as string | undefined,
    brokenConfig: undefined as string | undefined,
    exitstatus: "OK",
    holdTasks: undefined as Promise<void> | undefined,
    holdCatalog: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    /** Path and form of the only write. */
    sent(): { path: string; body: Params } {
      expect(self.writes()).toHaveLength(1);
      const [path, query] = self.writes()[0]!.split("?");
      return { path: path!, body: Object.fromEntries(new URLSearchParams(query)) };
    },
    reply(method: string, path: string, params: Params): unknown {
      const use = { cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB };
      // The token reads its own permissions with no path (spec 0121): it sees and manages everything here.
      if (path === "/access/permissions" && !params.path) return { "/": { "VM.Audit": 1, "Sys.Audit": 1, "Datastore.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1 } };
      if (path === "/nodes") return [{ node: "pve1", status: "online", ...use }, { node: "pve2", status: "online", ...use }];
      if (path === "/cluster/resources" && params.type === "storage") {
        const store = (node: string, storage: string, plugintype: string, content: string) => ({ storage, node, plugintype, content, disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 });
        return [store("pve1", "local-lvm", "lvmthin", "images,rootdir"), store("pve1", "ssd", "lvmthin", "images"), store("pve1", "local", "dir", "iso,vztmpl"), store("pve1", "isos", "dir", "iso"), store("pve2", "tank", "zfspool", "images,rootdir"), store("pve2", "local", "dir", "iso,vztmpl")];
      }
      if (path === "/cluster/resources") return self.guests;
      if (path.includes("/tasks/")) return { status: "stopped", exitstatus: self.exitstatus };
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      const upid = (type: string, id = "") => `UPID:${node}:0001:0002:0003:${type}:${id}:root@pam:`;
      if (rest === "network") return self.bridges[node] ?? [];
      // A task that failed leaves nothing behind.
      const add = (storage: string, volid: string, content: string) => self.exitstatus === "OK" && (self.images[`${node}/${storage}`] ??= []).push({ volid, content, size: 5_000_000 });
      if (rest === "aplinfo") {
        if (method === "GET") return self.catalog[node] ?? [];
        add(params.storage!, `${params.storage}:vztmpl/${params.template}`, "vztmpl");
        return upid("download");
      }
      const target = rest.match(/^storage\/([^/]+)\/download-url$/)?.[1];
      if (target) {
        add(target, `${target}:${params.content}/${params.filename}`, params.content!);
        return upid("download");
      }
      const [, held = "", volume = ""] = rest.match(/^storage\/([^/]+)\/content\/(.+)$/) ?? [];
      if (method === "DELETE") {
        self.images[`${node}/${held}`] = self.images[`${node}/${held}`]!.filter((i) => i.volid !== volume);
        return upid("imgdel");
      }
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return (self.images[`${node}/${storage}`] ?? []).filter((i) => i.content === params.content);
      const [, kind, vmid = "", what] = rest.match(/^(qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const row = self.guests.find((g) => String(g.vmid) === vmid);
      const config = self.configs[vmid]!;
      if (what === "status/current") return { ...row, cpus: kind === "qemu" ? 2 : 1 };
      if (what === "snapshot") return [{ name: "current" }];
      if (what === "config" && method === "GET") return config;
      if (what === "config") {
        const { delete: gone, ...set } = params;
        for (const [id, value] of Object.entries(set)) config[id] = value.replace(/^([\w-]+):(\d+)(?=,|$)/, (_, name, size) => `${name}:vm-${vmid}-disk-9,size=${size}G`);
        if (gone) {
          const freed = String(config[gone]).split(",")[0]!;
          delete config[gone];
          if (/^(?:scsi|virtio|sata|mp)/.test(gone) && !freed.startsWith("/")) config["unused1"] = freed;
        }
        return method === "POST" ? upid("qmconfig", vmid) : null;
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
      if (init.method === "GET") {
        if (path.endsWith("/aplinfo") && self.holdCatalog) await self.holdCatalog;
        const broken = path.endsWith("/content") ? self.brokenImages : path.endsWith("/aplinfo") ? self.brokenCatalog : path.endsWith("/network") ? self.brokenBridges : path.endsWith("/config") ? self.brokenConfig : undefined;
        if (broken) return fail(500, broken);
      }
      if (path.includes("/tasks/") && self.holdTasks) await self.holdTasks;
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvh-"));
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
  const words = () => frame().replace(/[\s│█▀▄▌]+/g, " ");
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
  await see("scsi0");
  /** The download form alone, without the panels around it. */
  const form = () => {
    const lines = frame().split("\n");
    const from = lines.findIndex((l) => l.includes("╭─ Baixar imagem em"));
    const [left, right] = [lines[from]!.indexOf("╭─ Baixar"), lines[from]!.indexOf("╮", lines[from]!.indexOf("╭─ Baixar"))];
    return lines.slice(from, lines.findIndex((l) => l.includes("Esc cancela"))).map((l) => l.slice(left, right)).join("\n");
  };
  /** Every page of the plan, which a short terminal only shows with PgDn. */
  const end = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text.replace(/- (?=[\w-])/g, "-"); };
  /** Selects the container. */
  // The list also reads the config of running guests to find this machine (spec 0121), so wait for the read of the detail, after the key.
  const container = async () => { const from = server.calls.length; await key("j"); await see("Detalhes · proxy"); for (let i = 0; i < 1500 && !server.calls.slice(from).includes("GET /nodes/pve1/lxc/102/config"); i++) await Bun.sleep(10); await Bun.sleep(20); await draw(); };
  /** Clears the field with the focus and types another value. */
  const retype = async (field: string, from: string, to: string) => { await click(field); for (let i = 0; i < from.length; i++) await key("BACKSPACE"); await type(to); };
  /** Opens the images of the server. */
  const images = async () => { await key("y"); await see("debian-13.iso"); };
  /** Opens a form of the disks (b) or of the cards (w), through the choice. */
  const hardware = async (name: "b" | "w", choice: "Adicionar" | "Alterar" | "Remover", title: string) => {
    await key(name);
    await see("O que fazer");
    if (choice !== "Adicionar") await click(`○ ${choice}`);
    await key("RETURN");
    await see(title);
  };
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, server, dir, width, height, frame, flat, words, form, draw, see, key, keys, type, click, end, container, retype, images, hardware, pinned };
}

/** What every form keeps on the screen, whatever its length. */
const FRAME_OF_FORM = ["Ver o plano", "Cancelar", "Enter mostra o plano", "Esc cancela"];

describe("Images in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: the panel lists ISOs and templates with type, storage, node and size`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      await h.see("y · Imagens · 3 · casa");
      expect(h.words()).toContain("ISOs · 2");
      expect(h.words()).toContain("Templates · 1");
      expect(h.words()).toContain("local · pve1 · 668 MB");
      expect(h.words()).toContain("local · pve2 · 57 MB");
      expect(h.frame()).toContain("[n] Baixar imagem");
      expect(h.frame()).toContain("[d] Apagar");
      // The selected one also shows the volume, beside the list or in its row.
      await h.keys("j", "j");
      expect(h.words().replaceAll(" ", "")).toContain(`local:vztmpl/${DEBIAN}`);
      await h.key("ESCAPE");
      await h.see("Detalhes · web-01");
      expect(h.server.writes()).toEqual([]);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: a download by URL goes through the form, the plan, the progress and the result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.images();
      await h.key("n");
      await h.see("Baixar imagem em casa");
      for (const label of ["Origem", "Nó", "Endereço", "Nome do arquivo", "Tipo", "Armazenamento", ...FRAME_OF_FORM]) expect(h.frame()).toContain(label);
      expect(h.frame()).toMatch(/◉ URL +○ Catálogo/);
      await h.click("Endereço");
      await h.type(URL_ISO);
      await h.key("TAB");
      expect(h.words()).toContain("Vazio usa ubuntu-24.04.iso.");
      // Only the storages of the node that take an ISO.
      expect(h.frame()).toMatch(/◉ isos +○ local/);
      await h.click("○ local");
      await h.key("RETURN");
      await h.see("Plano · Baixar imagem");
      await h.see("Tecle n de novo");
      expect(h.server.writes()).toEqual([]);
      const text = await h.end();
      expect(text.replaceAll(" ", "")).toContain("local:iso/ubuntu-24.04.iso");
      expect(text.replaceAll(" ", "")).toContain("proxmoximagedownload--connectioncasa--nodepve1--storagelocal--url");
      h.server.holdTasks = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      await h.see("Em andamento · Baixar imagem");
      await h.see(/━+ *1\/2/);
      free();
      await h.see("✓ Baixar imagem");
      expect(h.server.sent()).toEqual({ path: "POST /nodes/pve1/storage/local/download-url", body: { content: "iso", filename: "ubuntu-24.04.iso", url: URL_ISO } });
      expect(h.flat()).toContain("local:iso/ubuntu-24.04.iso");
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-image-download"))).toBe(true);
      await h.key("RETURN");
      // The new image is on the list, and it is the selected one.
      await h.see("Imagens · 4 · casa");
      expect(h.frame()).toMatch(/▌ ubuntu-24\.04\.iso/);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: the removal asks for the volume and says which VM uses the image`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      await h.key("j");
      await h.key("d");
      await h.see("Plano · Apagar imagem");
      await h.see("Digite o volume abaixo");
      expect(h.flat()).toContain("! A imagem é apagada. Não há como desfazer.");
      expect(h.flat()).toContain("leitor de CD de: web-01 (100)");
      await h.type("debian-13.iso");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ O texto não confere com o volume.");
      expect(h.server.writes()).toEqual([]);
      for (let i = 0; i < "debian-13.iso".length; i++) await h.key("BACKSPACE");
      await h.type(ISO);
      await h.key("RETURN");
      await h.see("✓ Apagar imagem");
      expect(h.server.sent().path).toBe(`DELETE /nodes/pve1/storage/local/content/${ISO}`);
      await h.key("RETURN");
      await h.see("Imagens · 2 · casa");
      expect(h.frame()).not.toContain("debian-13.iso");
    });
  }

  // SPECSFY: AC-029
  test("AC-029 the catalog offers what the node does not have yet, by section, and only the storages for templates", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.images();
    await h.key("n");
    await h.click("○ Catálogo");
    await h.see("◉ proxmox-mail-gateway");
    expect(h.frame()).toContain(ALPINE);
    expect(h.form()).not.toContain(DEBIAN);
    for (const hidden of ["Endereço", "Nome do arquivo", "isos"]) expect(h.form()).not.toContain(hidden);
    await h.click("○ system");
    expect(h.frame()).not.toContain("proxmox-mail-gateway");
    await h.click(ALPINE);
    expect(h.frame()).toContain(`◉ ${ALPINE}`);
    expect(h.words()).toContain("Alpine 3.22 leve");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(await h.end()).toContain("catálogo do Proxmox");
    await h.key("n");
    await h.see("✓ Baixar imagem");
    expect(h.server.sent()).toEqual({ path: "POST /nodes/pve1/aplinfo", body: { storage: "local", template: ALPINE } });
  });

  // SPECSFY: AC-029
  test("AC-029 the arrows and the page keys walk the catalog, and the choice follows the cursor", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => {
      server.catalog.pve1 = Array.from({ length: 30 }, (_, i) => ({ template: `app-${String(i).padStart(2, "0")}_1_amd64.tar.gz`, section: "system", headline: `Aplicativo ${i}` }));
    } });
    await h.images();
    await h.key("n");
    await h.click("○ Catálogo");
    await h.see("◉ app-00");
    await h.click("◉ app-00");
    await h.key("ARROW_DOWN");
    expect(h.frame()).toContain("◉ app-01");
    for (let i = 0; i < 12; i++) await h.key(PAGE_DOWN);
    expect(h.frame()).toContain("◉ app-29");
    for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(h.flat()).toContain("app-29_1_amd64.tar.gz");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: an empty server says what to do next, and an empty catalog how to load it`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.images = {}; } });
      await h.key("y");
      await h.see("○ Nenhuma imagem ainda");
      expect(h.words()).toContain("Tecle n para baixar a primeira");
      expect(h.frame()).not.toContain("[d] Apagar");
      await h.key("n");
      await h.click("○ pve2");
      await h.click("○ Catálogo");
      await h.see("○ O catálogo de pve2 está vazio");
      expect(h.words()).toContain("pveam update");
      expect(h.frame()).toContain("Ler de novo");
      h.server.catalog.pve2 = h.server.catalog.pve1!;
      await h.key("RETURN");
      await h.see("proxmox-mail-gateway");
      expect(h.server.writes()).toEqual([]);
    });
  }

  // SPECSFY: AC-029
  test("AC-029 a failure to read the images or the catalog shows the cause, and both can be read again", async () => {
    const h = await fixture({ before: (server) => { server.brokenImages = "storage 'local' is not online"; } });
    await h.key("y");
    await h.see("✗ com erro");
    expect(h.words()).toContain("storage 'local' is not online");
    h.server.brokenImages = undefined;
    h.server.brokenCatalog = "no such file";
    await h.key("u");
    await h.see("debian-13.iso");
    await h.key("n");
    await h.click("○ Catálogo");
    await h.see("✗ Não foi possível ler o catálogo");
    expect(h.words()).toContain("no such file");
    h.server.brokenCatalog = undefined;
    await h.key("RETURN");
    await h.see("◉ proxmox-mail-gateway");
  });

  // SPECSFY: AC-029
  test("AC-029 while the catalog is being read the form says so and does not go on", async () => {
    let free = () => {};
    const h = await fixture({ width: 80, height: 24 });
    h.server.holdCatalog = new Promise((resolve) => { free = resolve; });
    await h.images();
    await h.key("n");
    await h.click("○ Catálogo");
    expect(h.frame()).toContain("… Lendo");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Espere a leitura do nó terminar.");
    free();
    await h.see("◉ proxmox-mail-gateway");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: the address, the file name and the type are checked in the form, and nothing is asked`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      await h.key("n");
      const before = h.server.calls.length;
      await h.key("RETURN");
      expect(h.words()).toContain("✗ O endereço precisa começar com http:// ou https://");
      await h.type("https://ana:segredo@exemplo.com/a.iso");
      await h.key("RETURN");
      expect(h.words()).toContain("✗ O endereço tem usuário ou senha");
      await h.retype("Endereço", "ana:segredo@exemplo.com/a.iso", "exemplo.com/baixar");
      await h.key("RETURN");
      expect(h.words()).toContain("✗ Use um nome sem espaço nem acento que termine em .iso");
      await h.type("sistema.iso");
      await h.click("○ Template");
      await h.key("RETURN");
      expect(h.words()).toContain("✗ O tipo não combina com o final do nome");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      expect(h.server.calls.slice(before)).toEqual([]);
    });
  }

  // SPECSFY: AC-029
  test("AC-029 when the download fails the panel shows the cause, and Enter brings the form back filled", async () => {
    const h = await fixture();
    h.server.exitstatus = "download failed: 404 Not Found";
    await h.images();
    await h.key("n");
    await h.click("Endereço");
    await h.type(URL_ISO);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✗ Baixar imagem");
    expect(h.flat()).toContain("404 Not Found");
    await h.key("RETURN");
    await h.see("Baixar imagem em casa");
    // The end of a long address may be past the field: the help reads the whole of it.
    expect(h.form()).toContain("releases.exemplo.com/24.04");
    expect(h.words()).toContain("Vazio usa ubuntu-24.04.iso.");
    await h.key("ESCAPE");
    h.server.refuse = { status: 403, message: "Permission check failed (/storage/isos, Datastore.AllocateTemplate)" };
    await h.key("n");
    await h.see("releases.exemplo.com/24.04");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✗ Baixar imagem");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("PVEDatastoreAdmin");
  });

  for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
    for (const [width, height] of SIZES) {
      // SPECSFY: AC-029
      test(`AC-029 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: the key bar names the actions, ? and q, and no text is missing`, async () => {
        const h = await fixture({ width, height, en, theme });
        const bar = () => h.frame().split("\n")[height - 1]!;
        const whole = () => {
          for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
          expect(h.frame()).not.toMatch(/undefined|NaN|\[object/);
        };
        await h.images();
        await h.see(en ? "Images · 3" : "Imagens · 3");
        expect(bar()).toMatch(en ? /n +download/ : /n +baixar/);
        expect(bar()).toMatch(en ? /d +delete/ : /d +apagar/);
        expect(bar()).toContain("?");
        expect(bar()).toMatch(en ? /q +quit/ : /q +sair/);
        whole();
        await h.key("n");
        whole();
        await h.click(en ? "○ Catalog" : "○ Catálogo");
        await h.see("proxmox-mail-gateway");
        whole();
        await h.keys("ESCAPE", "ESCAPE");
        for (const name of ["b", "w"]) {
          await h.key(name);
          await h.see(en ? "What to do" : "O que fazer");
          whole();
          await h.key("RETURN");
          await h.see(name === "b" ? (en ? "Add disk to" : "Adicionar disco em") : en ? "Add card to" : "Adicionar placa em");
          whole();
          await h.key("ESCAPE");
        }
      });
    }
  }

  // SPECSFY: AC-029
  test("AC-029 the mouse opens the images, picks one, downloads and deletes", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.key("c");
    await h.click("[y] Imagens");
    await h.see("debian-13.iso");
    await h.click("alpine.iso");
    expect(h.frame()).toMatch(/▌ alpine\.iso/);
    await h.click("[n] Baixar imagem");
    await h.click("Endereço");
    await h.type("https://exemplo.com/debian-12.tar.gz");
    // Only one storage of the node takes a template.
    expect(h.form()).toContain("◉ local");
    expect(h.form()).not.toContain("isos");
    await h.click("Ver o plano");
    await h.see("[n] Confirmar");
    await h.click("[n] Confirmar");
    await h.see("✓ Baixar imagem");
    expect(h.server.sent().body).toMatchObject({ content: "vztmpl", filename: "debian-12.tar.gz" });
    await h.click("[Enter] Voltar");
    await h.see("Imagens · 4 · casa");
    await h.click("[d] Apagar");
    await h.see("Digite o volume abaixo");
    await h.click("[Esc] Cancelar");
    expect(h.server.writes()).toHaveLength(1);
  });

  // SPECSFY: AC-029
  test("AC-029 a file that the node already has is refused in the form, and nothing is asked", async () => {
    const h = await fixture();
    await h.images();
    await h.key("n");
    await h.click("Endereço");
    await h.type("https://exemplo.com/debian-13.iso");
    await h.click("○ local");
    const before = h.server.calls.length;
    await h.key("RETURN");
    expect(h.form()).toContain("✗ Já existe um arquivo com este nome em local.");
    expect(h.server.calls.slice(before)).toEqual([]);
  });

  // SPECSFY: AC-029
  test("AC-029 the same file on two nodes is deleted from the node of the selected one", async () => {
    const h = await fixture({ before: (server) => { server.images["pve2/local"] = [{ volid: ISO, content: "iso", size: 1 }]; } });
    await h.images();
    await h.key("j");
    await h.key("d");
    await h.see("Digite o volume abaixo");
    await h.type(ISO);
    await h.key("RETURN");
    await h.see("✓ Apagar imagem");
    expect(h.server.sent().path).toBe(`DELETE /nodes/pve2/storage/local/content/${ISO}`);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 reference frames of the images and of the download · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      await h.pinned("images");
      await h.key("n");
      await h.see("Baixar imagem em casa");
      await h.pinned("image-download");
    });
  }
});

describe("Disks of a guest in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 ${width}×${height}: a new disk of a VM goes through the form, the plan and the result`, async () => {
      const h = await fixture({ width, height });
      expect(h.frame()).toContain("[b] Discos");
      await h.hardware("b", "Adicionar", "Adicionar disco em web-01 (100)");
      for (const label of ["Armazenamento", "Tamanho (GiB)", "Barramento", "SSD", "Descarte", ...FRAME_OF_FORM]) expect(h.frame()).toContain(label);
      expect(h.frame()).toMatch(/◉ local-lvm +○ ssd/);
      expect(h.frame()).toMatch(/◉ SCSI +○ VirtIO +○ SATA/);
      expect(h.frame()).not.toContain("Caminho de montagem");
      await h.click("Tamanho (GiB)");
      await h.type("50");
      for (const label of ["SSD", "Descarte"]) { await h.click(`${label} `); await h.key(" "); }
      await h.key("RETURN");
      await h.see("Tecle b de novo");
      expect(h.server.writes()).toEqual([]);
      expect(h.flat()).toContain("! A máquina não está desligada: o disco pode aparecer só depois de reiniciar.");
      const text = await h.end();
      expect(text).toContain("scsi2 · 50 GiB · local-lvm");
      expect(text).toContain("proxmox guest disk add 100 --connection casa --storage local-lvm --size 50 --bus scsi --ssd --discard --yes");
      await h.key("b");
      await h.see("✓ Adicionar disco");
      expect(h.server.sent()).toEqual({ path: "POST /nodes/pve1/qemu/100/config", body: { scsi2: "local-lvm:50,ssd=1,discard=on" } });
      expect(h.flat()).toContain("local-lvm:vm-100-disk-9");
      expect(h.flat()).toContain("UPID:pve1");
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
    });
  }

  // SPECSFY: AC-030
  test("AC-030 a container asks for the mount path and can leave the disk out of the backups", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.container();
    await h.hardware("b", "Adicionar", "Adicionar disco em proxy (102)");
    for (const hidden of ["Barramento", "SSD", "Descarte", "○ ssd"]) expect(h.frame()).not.toContain(hidden);
    await h.click("Tamanho (GiB)");
    await h.type("8");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Use um caminho que comece com /");
    await h.type("/dados/");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Este caminho já é de mp0.");
    await h.type("extra");
    await h.click("Entra no backup");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    await h.key("b");
    await h.see("✓ Adicionar disco");
    expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/lxc/102/config", body: { mp1: "local-lvm:8,mp=/dados/extra,backup=0" } });
    expect(h.flat()).toContain("/dados/extra");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 ${width}×${height}: a size of zero is refused in the form, and no plan is asked`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("b", "Adicionar", "Adicionar disco em web-01 (100)");
      const before = h.server.calls.length;
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Informe o tamanho em GiB inteiros");
      await h.type("0");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Informe o tamanho em GiB inteiros");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      expect(h.server.calls.slice(before)).toEqual([]);
    });
  }

  // SPECSFY: AC-030
  test("AC-030 VirtIO has no SSD option, and it is not sent even when it was marked before", async () => {
    const h = await fixture();
    await h.hardware("b", "Adicionar", "Adicionar disco em web-01 (100)");
    await h.click("Tamanho (GiB)");
    await h.type("5");
    await h.click("SSD ");
    await h.key(" ");
    await h.click("○ VirtIO");
    expect(h.frame()).not.toContain("SSD ");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    await h.key("b");
    await h.see("✓ Adicionar disco");
    expect(h.server.sent().body).toEqual({ virtio0: "local-lvm:5" });
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 ${width}×${height}: deleting the volume asks for the typed id`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("b", "Remover", "Remover disco de web-01 (100)");
      // Neither the boot disk nor the CD drive is on the list.
      expect(h.frame()).toMatch(/◉ scsi1 · 100 GiB +○ unused0 · sem uso/);
      const form = h.frame().split("Remover disco de")[1]!.split("Esc cancela")[0]!;
      expect(form).not.toMatch(/scsi0|ide2/);
      await h.click("Apagar o volume");
      await h.key(" ");
      await h.key("RETURN");
      await h.see("Digite o ID 100");
      expect(h.flat()).toContain("! O volume é apagado com tudo o que tem. Não há como desfazer.");
      expect(h.server.writes()).toEqual([]);
      await h.type("10");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ O texto não confere com 100.");
      await h.type("0");
      await h.key("RETURN");
      await h.see("✓ Remover disco");
      expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/config?delete=scsi1", "POST /nodes/pve1/qemu/100/config?delete=unused1"]);
      expect(h.flat()).toContain("local-lvm:vm-100-disk-1");
    });
  }

  // SPECSFY: AC-030
  test("AC-030 without deleting, the volume is kept as an unused disk and the key confirms", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.hardware("b", "Remover", "Remover disco de web-01 (100)");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    expect(h.flat()).toContain("o volume fica guardado como disco sem uso");
    await h.key("b");
    await h.see("✓ Remover disco");
    expect(h.server.sent()).toEqual({ path: "POST /nodes/pve1/qemu/100/config", body: { delete: "scsi1" } });
    expect(h.flat()).toContain("unused1");
  });

  // SPECSFY: AC-030
  test("AC-030 an unused disk can only be deleted, and passing by it does not mark the deletion of another one", async () => {
    const h = await fixture();
    await h.hardware("b", "Remover", "Remover disco de web-01 (100)");
    await h.click("○ unused0");
    expect(h.words()).toContain("Um disco sem uso só pode ser apagado.");
    expect(h.frame()).not.toContain("○ Não");
    await h.click("○ scsi1");
    expect(h.frame()).toMatch(/◉ Não +○ Sim/);
    await h.click("○ unused0");
    await h.key("RETURN");
    await h.see("Digite o ID 100");
    await h.type("100");
    await h.key("RETURN");
    await h.see("✓ Remover disco");
    expect(h.server.sent().body).toEqual({ delete: "unused0" });
  });

  // SPECSFY: AC-030
  test("AC-030 the boot order of the VM says which disk is not offered", async () => {
    const h = await fixture({ before: (server) => { server.configs[100]!.boot = "order=scsi1"; } });
    await h.hardware("b", "Remover", "Remover disco de web-01 (100)");
    expect(h.frame()).toMatch(/◉ scsi0 · 32 GiB +○ unused0/);
  });

  // SPECSFY: AC-030
  test("AC-030 a folder of the node only leaves the container, whose main disk is not on the list", async () => {
    const h = await fixture({ before: (server) => { server.configs[102]!.mp0 = "/srv/fotos,mp=/fotos"; } });
    await h.container();
    await h.hardware("b", "Remover", "Remover disco de proxy (102)");
    expect(h.words()).toContain("◉ mp0 · /fotos");
    expect(h.words()).not.toMatch(/[◉○] rootfs/);
    await h.click("Apagar o volume");
    expect(h.frame()).not.toContain("○ Sim");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    expect(h.flat()).toContain("continua no nó como está");
    await h.key("b");
    await h.see("✓ Remover disco");
    expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/lxc/102/config", body: { delete: "mp0" } });
  });

  // SPECSFY: AC-030
  test("AC-030 with only the boot disk the removal is refused in the choice, and a template says why it does not change", async () => {
    const h = await fixture({ before: (server) => { delete server.configs[100]!.scsi1; delete server.configs[100]!.unused0; } });
    await h.key("b");
    await h.see("O que fazer");
    await h.click("○ Remover");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Esta máquina não tem disco que possa ser removido.");
    await h.key("ESCAPE");
    await h.keys("j", "j");
    await h.see("Detalhes · modelo");
    expect(h.frame()).not.toContain("[b] Discos");
    expect(h.frame()).not.toContain("[w] Placas");
    await h.key("b");
    await h.see("Os discos e as placas de um modelo não mudam aqui.");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-030
  test("AC-030 a failure shows the cause and brings the form back filled, and a configuration that cannot be read opens none", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.hardware("b", "Adicionar", "Adicionar disco em web-01 (100)");
    await h.click("Tamanho (GiB)");
    await h.type("50");
    await h.click("○ SATA");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    h.server.refuse = { status: 500, message: "not enough free space on local-lvm" };
    await h.key("b");
    await h.see("✗ Adicionar disco");
    expect(h.flat()).toContain("not enough free space on local-lvm");
    await h.key("RETURN");
    await h.see("Adicionar disco em web-01 (100)");
    expect(h.frame()).toMatch(/Tamanho \(GiB\) +50/);
    expect(h.frame()).toContain("◉ SATA");
    await h.key("ESCAPE");
    h.server.brokenConfig = "VM is locked (backup)";
    await h.key("b");
    await h.see("O Proxmox respondeu com erro.");
    expect(h.flat()).toContain("VM is locked (backup)");
    expect(h.frame()).not.toContain("O que fazer");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-030
    test(`AC-030 reference frames of the disk forms · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("b", "Adicionar", "Adicionar disco em web-01 (100)");
      await h.pinned("disk-add");
      await h.key("ESCAPE");
      await h.hardware("b", "Remover", "Remover disco de web-01 (100)");
      await h.pinned("disk-remove");
    });
  }
});

describe("Network cards of a guest in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: a new card of a VM offers the bridges of its node and goes to the result`, async () => {
      const h = await fixture({ width, height });
      expect(h.frame()).toContain("[w] Placas");
      await h.hardware("w", "Adicionar", "Adicionar placa em web-01 (100)");
      for (const label of ["Bridge", "VLAN", "Firewall", "Modelo", ...FRAME_OF_FORM]) expect(h.frame()).toContain(label);
      expect(h.frame()).toMatch(/◉ vmbr0 +○ vmbr1/);
      expect(h.frame()).not.toContain("vmbr7");
      expect(h.frame()).not.toContain("DHCP");
      await h.click("○ vmbr1");
      await h.key("TAB");
      await h.type("30");
      await h.click("Firewall ");
      await h.key(" ");
      await h.key("RETURN");
      await h.see("Tecle w de novo");
      expect(h.server.writes()).toEqual([]);
      expect(h.flat()).toContain("! A máquina não está desligada: a mudança pode cortar o acesso a ela pela rede.");
      expect(await h.end()).toContain("proxmox guest nic add 100 --connection casa --bridge vmbr1 --vlan 30 --firewall true --model virtio --yes");
      await h.key("w");
      await h.see("✓ Adicionar placa");
      expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/qemu/100/config", body: { net2: "virtio,bridge=vmbr1,tag=30,firewall=1" } });
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
    });
  }

  // SPECSFY: AC-031
  test("AC-031 a container takes DHCP or a fixed address with its gateway, checked in the form", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.container();
    await h.hardware("w", "Adicionar", "Adicionar placa em proxy (102)");
    expect(h.frame()).toMatch(/◉ DHCP +○ Fixo/);
    expect(h.frame()).not.toContain("Modelo ");
    const before = h.server.calls.length;
    await h.click("VLAN ");
    await h.type("5000");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Use um número de 1 a 4094");
    for (let i = 0; i < 4; i++) await h.key("BACKSPACE");
    await h.click("○ Fixo");
    await h.key("TAB");
    await h.type("10.0.0.5");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use um IPv4 com a máscara");
    await h.type("/24");
    await h.key("TAB");
    await h.type("roteador");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use um IPv4, como 192.168.1.1.");
    for (let i = 0; i < 8; i++) await h.key("BACKSPACE");
    await h.type("10.0.0.1");
    expect(h.server.calls.slice(before)).toEqual([]);
    await h.key("RETURN");
    await h.see("Tecle w de novo");
    await h.key("w");
    await h.see("✓ Adicionar placa");
    expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/lxc/102/config", body: { net1: "name=eth1,bridge=vmbr0,ip=10.0.0.5/24,gw=10.0.0.1" } });
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: the edition opens with the present values, sends only the bridge and shows before and after`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("w", "Alterar", "Alterar net0 de web-01 (100)");
      expect(h.frame()).toMatch(/◉ vmbr0 +○ vmbr1/);
      expect(h.frame()).toMatch(/VLAN +20/);
      expect(h.frame()).toMatch(/Firewall +○ Não +◉ Sim/);
      await h.click("○ vmbr1");
      await h.key("RETURN");
      await h.see("Tecle w de novo");
      expect(h.flat()).toContain("vmbr0 → vmbr1");
      expect(await h.end()).toContain("proxmox guest nic set 100 --connection casa --nic net0 --bridge vmbr1 --yes");
      await h.key("w");
      await h.see("✓ Alterar placa");
      expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/qemu/100/config", body: { net0: "virtio=BC:24:11:00:00:01,bridge=vmbr1,firewall=1,tag=20" } });
      expect(h.flat()).toContain("vmbr0 → vmbr1");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: without a change the edition says so, and nothing runs`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("w", "Alterar", "Alterar net0 de web-01 (100)");
      const before = h.server.calls.length;
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Nada mudou");
      expect(h.server.calls.slice(before)).toEqual([]);
    });
  }

  // SPECSFY: AC-031
  test("AC-031 the choice names the card, and the VLAN, the firewall and the model of the second one change", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { server.configs[100]!.net1 = "e1000=BC:24:11:00:00:02,bridge=vmbr1,tag=5,firewall=1"; } });
    await h.key("w");
    await h.see("O que fazer");
    expect(h.frame()).not.toContain("net1 · vmbr1");
    await h.click("○ Alterar");
    await h.click("○ net1 · vmbr1");
    await h.key("RETURN");
    await h.see("Alterar net1 de web-01 (100)");
    await h.retype("VLAN ", "5", "");
    await h.click("○ Não");
    await h.click("○ VirtIO");
    await h.key("RETURN");
    await h.see("Tecle w de novo");
    const text = await h.end();
    expect(text).toContain("5 → vazio");
    expect(text).toContain("sim → não");
    await h.key("w");
    await h.see("✓ Alterar placa");
    expect(h.server.sent().body).toEqual({ net1: "virtio=BC:24:11:00:00:02,bridge=vmbr1" });
  });

  // SPECSFY: AC-031
  test("AC-031 the gateway of a container only leaves with DHCP, and the form says it", async () => {
    const h = await fixture();
    await h.container();
    await h.hardware("w", "Alterar", "Alterar net0 de proxy (102)");
    expect(h.frame()).toContain("◉ Fixo");
    expect(h.frame()).toMatch(/Endereço com máscara +192\.168\.1\.5\/24/);
    await h.retype("Gateway", "192.168.1.1", "");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Para tirar o gateway, escolha DHCP.");
    await h.click("○ DHCP");
    await h.key("RETURN");
    await h.see("Tecle w de novo");
    expect(h.flat()).toContain("192.168.1.5/24 → DHCP");
    expect(h.flat()).toContain("192.168.1.1 → vazio");
    await h.key("w");
    await h.see("✓ Alterar placa");
    expect(h.server.sent().body.net0).toBe("name=eth0,bridge=vmbr0,hwaddr=BC:24:11:00:00:03,ip=dhcp,type=veth");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 ${width}×${height}: the removal goes from the choice to the plan and the result`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("w", "Remover", "Plano · Remover placa");
      await h.see("Tecle w de novo");
      expect(h.flat()).toContain("! A placa sai da máquina, com o endereço MAC dela.");
      const text = await h.end();
      expect(text).toContain("net0 · vmbr0 · VLAN 20");
      expect(text).toContain("→ removida");
      expect(text).toContain("proxmox guest nic remove 100 --connection casa --nic net0 --yes");
      expect(h.server.writes()).toEqual([]);
      await h.key("w");
      await h.see("✓ Remover placa");
      expect(h.server.sent()).toEqual({ path: "PUT /nodes/pve1/qemu/100/config", body: { delete: "net0" } });
    });
  }

  // SPECSFY: AC-031
  test("AC-031 the only card warns that the machine is left without a network, and a machine without any has nothing to change", async () => {
    const h = await fixture();
    await h.container();
    await h.hardware("w", "Remover", "Plano · Remover placa");
    await h.see("Tecle w de novo");
    expect(h.flat()).toContain("É a única placa: a máquina fica sem rede.");
    await h.key("w");
    await h.see("✓ Remover placa");
    await h.key("RETURN");
    await h.key("w");
    await h.see("O que fazer");
    await h.click("○ Alterar");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Esta máquina não tem placa de rede.");
  });

  // SPECSFY: AC-031
  test("AC-031 bridges that cannot be read are explained in the form, and a failure of the command brings it back filled", async () => {
    const h = await fixture({ before: (server) => { server.brokenBridges = "network config unreadable"; } });
    await h.hardware("w", "Adicionar", "Adicionar placa em web-01 (100)");
    expect(h.words()).toContain("network config unreadable");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Não foi possível ler as bridges.");
    await h.key("ESCAPE");
    h.server.brokenBridges = undefined;
    h.server.refuse = { status: 403, message: "Permission check failed (/vms/100, VM.Config.Network)" };
    await h.hardware("w", "Alterar", "Alterar net0 de web-01 (100)");
    await h.retype("VLAN ", "20", "40");
    await h.key("RETURN");
    await h.see("Tecle w de novo");
    await h.key("w");
    await h.see("✗ Alterar placa");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("PVEVMAdmin");
    await h.key("RETURN");
    await h.see("Alterar net0 de web-01 (100)");
    expect(h.frame()).toMatch(/VLAN +40/);
  });

  // SPECSFY: AC-031
  test("AC-031 the new keys are in the key bar, in the help and in the parity table, and none repeats another of the guests", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({
      "proxmox image list": "y", "proxmox image catalog": "n", "download image": "n", "remove image": "d",
      "add disk": "b", "remove disk": "b", "add network card": "w", "update network card": "w", "remove network card": "w",
    });
    const others = ["start", "shutdown", "stop", "reboot", "suspend", "resume", "create snapshot", "clone guest", "remove guest", "migrate guest", "create VM", "update guest", "resize disk", "proxmox backup list", "proxmox snapshot list", "proxmox backup job list"].map((label) => keys[label]);
    for (const key of ["y", "b", "w"]) expect(others).not.toContain(key);
    const h = await fixture({ width: 200, height: 60 });
    expect(h.frame().split("\n")[59]!).toMatch(/y +imagens/);
    await h.key("?");
    for (const row of [/y +imagens/, /b +discos/, /w +placas/]) expect(h.frame()).toMatch(row);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-031
    test(`AC-031 reference frames of the card forms · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.hardware("w", "Alterar", "Alterar net0 de web-01 (100)");
      await h.pinned("nic-set");
      await h.key("ESCAPE");
      await h.container();
      await h.hardware("w", "Adicionar", "Adicionar placa em proxy (102)");
      await h.click("○ Fixo");
      await h.pinned("nic-add");
    });
  }
});
