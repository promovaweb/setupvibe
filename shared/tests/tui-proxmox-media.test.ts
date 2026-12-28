/**
 * CD drive, boot order, move of a disk and run of a backup job in the Proxmox
 * module of the TUI (spec 0096, FR-010, AC-023 to AC-025): the forms, the plan,
 * the progress and the result of each one, what a container says, and what
 * happens when nothing changes or something fails.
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
const DEBIAN = "local:iso/debian-13.iso";
const UBUNTU = "isos:iso/ubuntu-24.04.iso";
const JOB = "backup-1a2b3c4d-5e6f";
const PAGE_DOWN = "\x1b[6~";

type Params = Record<string, string>;

/** Simulated cluster: two VMs, a container that is off and one that is on, a VM template, and a backup job over two nodes. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, node: string, status = "running", extra = {}) => ({ vmid, type, name, node, status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...extra });
  const self = {
    calls,
    guests: [guest(100, "qemu", "web-01", "pve1"), guest(101, "lxc", "cache", "pve1", "stopped"), guest(102, "lxc", "proxy", "pve1"), guest(110, "qemu", "modelo", "pve1", "stopped", { template: 1 }), guest(200, "lxc", "fila", "pve2")] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web-01", ostype: "l26", cores: 2, memory: "4096", boot: "order=scsi0;ide2", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=100G", unused0: "local-lvm:vm-100-disk-7",
        ide2: `${DEBIAN},media=cdrom,size=700M`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0",
      },
      101: { hostname: "cache", ostype: "debian", cores: 1, memory: 512, rootfs: "local-lvm:vm-101-disk-0,size=8G", mp0: "local-lvm:vm-101-disk-1,mp=/dados,size=4G" },
      102: { hostname: "proxy", ostype: "debian", cores: 1, memory: 512, rootfs: "local-lvm:vm-102-disk-0,size=8G" },
      110: { name: "modelo", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:base-110-disk-0,size=32G" },
      200: { hostname: "fila", ostype: "debian", cores: 1, memory: 512, rootfs: "tank:vm-200-disk-0,size=8G" },
    } as Record<string, Record<string, any>>,
    isos: { local: [{ volid: DEBIAN, content: "iso", size: 700_000_000 }], isos: [{ volid: UBUNTU, content: "iso", size: 2_000_000_000 }] } as Record<string, Array<Record<string, unknown>>>,
    jobs: [{ id: JOB, schedule: "mon..fri 02:00", enabled: 1, storage: "nfs", vmid: "100,102,200", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7" }] as Array<Record<string, any>>,
    offline: [] as string[],
    refuse: undefined as { status: number; message: string } | undefined,
    brokenIsos: undefined as string | undefined,
    /** End of the tasks, one for all or by node. */
    exitstatus: "OK",
    ends: {} as Record<string, string>,
    /** Holds the tasks of a node, or of any. */
    holdTasks: {} as Record<string, Promise<void> | undefined>,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    /** Path and form of each write. */
    sent: () => self.writes().map((call): [string, Params] => { const [path, query] = call.split("?"); return [path!, Object.fromEntries(new URLSearchParams(query))]; }),
    reply(method: string, path: string, params: Params): unknown {
      if (path === "/nodes") return ["pve1", "pve2"].map((node) => (self.offline.includes(node) ? { node, status: "offline" } : { node, status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }));
      if (path === "/cluster/resources" && params.type === "storage") {
        const store = (node: string, storage: string, plugintype: string, content: string, shared = 0) => ({ storage, node, plugintype, content, disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared });
        return [store("pve1", "local-lvm", "lvmthin", "images,rootdir"), store("pve1", "ssd", "dir", "images,rootdir"), store("pve1", "nvme", "lvmthin", "images"), store("pve1", "local", "dir", "iso,vztmpl"), store("pve1", "isos", "dir", "iso"), store("pve1", "nfs", "nfs", "backup", 1), store("pve2", "nfs", "nfs", "backup", 1), store("pve2", "tank", "zfspool", "images,rootdir")];
      }
      if (path === "/cluster/resources") return self.guests;
      if (path === "/cluster/backup-info/not-backed-up") return [];
      if (path === "/cluster/backup") return self.jobs;
      if (path.startsWith("/cluster/backup/")) return self.jobs.find((j) => path.endsWith(`/${j.id}`));
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (rest.startsWith("tasks/")) return { status: "stopped", exitstatus: self.ends[node] ?? self.exitstatus };
      const upid = (type: string, id = "") => `UPID:${node}:0001:0002:0003:${type}:${id}:root@pam:`;
      if (rest === "vzdump") return upid("vzdump");
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return params.content === "iso" ? self.isos[storage] ?? [] : [];
      const [, kind, vmid = "", what] = rest.match(/^(qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const row = self.guests.find((g) => String(g.vmid) === vmid);
      const config = self.configs[vmid]!;
      if (what === "status/current") return { ...row, cpus: kind === "qemu" ? 2 : 1 };
      if (what === "snapshot") return [{ name: "current" }];
      if (what === "config" && method === "GET") return config;
      if (what === "config") { Object.assign(config, params); return upid("qmconfig", vmid); }
      if (what === "move_disk" || what === "move_volume") {
        if (self.exitstatus === "OK") {
          const id = (params.disk ?? params.volume)!;
          const [volume, ...others] = String(config[id]).split(",");
          config[id] = [`${params.storage}:vm-${vmid}-disk-9`, ...others].join(",");
          if (params.delete !== "1") config.unused1 = volume;
        }
        return upid("move", vmid);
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
      if (init.method === "GET" && path.endsWith("/content") && self.brokenIsos) return fail(500, self.brokenIsos);
      if (path.includes("/tasks/")) await self.holdTasks[path.split("/")[2]!];
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvm-"));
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
  /** Every page of the plan, which a short terminal only shows with PgDn. */
  const end = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text.replace(/- (?=[\w-])/g, "-"); };
  /** Selects another guest and waits for its detail. */
  const select = async (vmid: number, name: string) => {
    for (let i = 0; i < 5 && !frame().includes(`${en ? "Details" : "Detalhes"} · ${name}`); i++) await key("j");
    await see(`${en ? "Details" : "Detalhes"} · ${name}`);
    for (let i = 0; i < 1500 && !server.calls.some((c) => c.startsWith("GET") && c.endsWith(`/${vmid}/config`)); i++) await Bun.sleep(10);
    await Bun.sleep(20);
    await draw();
  };
  /** Text of a dialog, without what is around it. */
  const form = (start: string) => {
    const lines = frame().split("\n");
    const top = lines.findIndex((l) => l.includes(`╭─ ${start}`));
    const left = lines[top]!.indexOf(`╭─ ${start}`);
    const right = lines[top]!.indexOf("╮", left);
    return lines.slice(top + 1, lines.findIndex((l, i) => i > top && l[left] === "╰")).map((l) => l.slice(left + 1, right)).join(" ").replace(/\s+/g, " ");
  };
  /** Opens the form that moves a disk, through the choice of the disks. */
  const moving = async (title: string) => { await key("b"); await see("O que fazer"); await click("○ Mover"); await key("RETURN"); await see(title); };
  const jobs = async () => { await key("h"); await see(JOB); };
  /** Color of the first span with the text, as #rrggbb. */
  const colorOf = (text: string) => {
    const [r, g, b] = ui.captureSpans().lines.flatMap((line) => line.spans).find((s) => s.text.includes(text))!.fg.toInts();
    return `#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, server, dir, width, height, frame, flat, words, draw, see, key, keys, type, click, end, form, select, moving, jobs, colorOf, pinned };
}

/** What every form keeps on the screen, whatever its length. */
const FRAME_OF_FORM = ["Ver o plano", "Cancelar", "Esc cancela"];

describe("CD drive and boot order in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: another ISO goes through the list, the plan, the progress and the result, and the detail is read again`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.key("t");
      await h.see("Mídia de web-01 (100)");
      for (const part of ["Sem mídia", "debian-13.iso", "ubuntu-24.04.iso", ...FRAME_OF_FORM]) expect(h.frame()).toContain(part);
      // The present one is marked.
      expect(h.frame()).toMatch(/◉ debian-13\.iso .*atual/);
      await h.click("○ ubuntu-24.04.iso");
      expect(h.frame()).toContain("◉ ubuntu-24.04.iso");
      await h.key("RETURN");
      await h.see("Plano · Trocar mídia");
      await h.see("Tecle t de novo");
      expect(h.server.writes()).toEqual([]);
      const text = (await h.end()).replaceAll(" ", "");
      expect(text).toContain(`proxmoxguestmedia100--connectioncasa--iso${UBUNTU}--driveide2--yes`);
      expect(text).toContain(`${DEBIAN}→${UBUNTU}`);
      h.server.holdTasks.pve1 = new Promise((resolve) => { free = resolve; });
      await h.key("t");
      await h.see("Em andamento · Trocar mídia");
      await h.see(/━+ *1\/2/);
      free();
      await h.see("✓ Trocar mídia");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { ide2: `${UBUNTU},media=cdrom` }]]);
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-guest-media"))).toBe(true);
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
      for (let i = 0; i < 50 && !(await h.end()).includes(UBUNTU); i++) await Bun.sleep(10);
      expect(await h.end()).not.toContain(DEBIAN);
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a device goes up in the boot order, another goes out and in, and the plan sends the new order`, async () => {
      const h = await fixture({ width, height });
      await h.key("U");
      await h.see("Ordem de boot de web-01 (100)");
      // The ones of the order come first, with their place.
      const at = (id: string) => h.frame().split("\n").findIndex((l) => new RegExp(`[■□] ${id} `).test(l));
      expect(h.frame()).toMatch(/1 ■ scsi0 /);
      expect(h.frame()).toMatch(/2 ■ ide2 /);
      expect(h.frame()).toMatch(/□ net0 /);
      expect(at("scsi0")).toBeLessThan(at("ide2"));
      expect(at("ide2")).toBeLessThan(at("scsi1"));
      for (const part of ["Espaço põe ou tira", "+ sobe", "- desce", ...FRAME_OF_FORM]) expect(h.frame()).toContain(part);
      await h.key("ARROW_DOWN");
      await h.key("+");
      expect(h.frame()).toMatch(/1 ■ ide2 /);
      expect(h.frame()).toMatch(/2 ■ scsi0 /);
      await h.key("-");
      expect(h.frame()).toMatch(/1 ■ scsi0 /);
      await h.key(" ");
      expect(h.frame()).toMatch(/□ ide2 /);
      await h.key(" ");
      await h.key("+");
      expect(h.frame()).toMatch(/1 ■ ide2 /);
      await h.key("RETURN");
      await h.see("Plano · Alterar ordem de boot");
      await h.see("Tecle U de novo");
      expect(h.server.writes()).toEqual([]);
      const text = await h.end();
      expect(text).toContain("scsi0, ide2 → ide2, scsi0");
      expect(text.replaceAll(" ", "")).toContain("proxmoxguestboot100--connectioncasa--orderide2,scsi0--yes");
      await h.key("U");
      await h.see("✓ Alterar ordem de boot");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { boot: "order=ide2;scsi0" }]]);
      await h.key("RETURN");
      await h.see("Detalhes · web-01");
      for (let i = 0; i < 50 && !(await h.end()).includes("ide2, scsi0"); i++) await Bun.sleep(10);
      expect(await h.end()).toMatch(/Ordem de boot ide2, scsi0/);
    });
  }

  // SPECSFY: AC-023
  test("AC-023 the mouse does what the keys do in the boot order", async () => {
    const h = await fixture();
    await h.click("[U] Boot");
    await h.see("Ordem de boot de web-01 (100)");
    await h.click("□ net0");
    expect(h.frame()).toMatch(/3 ■ net0 /);
    const arrow = async (id: string, symbol: string) => {
      const lines = h.frame().split("\n");
      const y = lines.findIndex((l) => l.includes(`■ ${id} `));
      await h.ui.mockMouse.click(lines[y]!.indexOf(symbol, lines[y]!.indexOf(`■ ${id} `)), y);
      await h.draw();
    };
    await arrow("net0", "▲");
    expect(h.frame()).toMatch(/2 ■ net0 /);
    await arrow("scsi0", "▼");
    expect(h.frame()).toMatch(/1 ■ net0 /);
    await h.click("■ scsi0");
    expect(h.frame()).toMatch(/□ scsi0 /);
    // Without a disk the VM may not start its system, and the form says it before the plan does.
    expect(h.form("Ordem de boot de")).toContain("Nenhum disco está na ordem");
    expect(h.colorOf("Nenhum disco")).toBe(String(themes.night.warn).toLowerCase());
    await h.click("Ver o plano");
    await h.see("Tecle U de novo");
    expect(h.flat()).toContain("Nenhum disco está na ordem: a VM pode não iniciar o sistema.");
    await h.click("[Esc] Cancelar");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 no media ejects the ISO, and a VM without a drive gets one in a free position", async () => {
    const h = await fixture();
    await h.click("[t] Mídia");
    await h.see("Mídia de web-01 (100)");
    await h.click("○ Sem mídia");
    await h.key("RETURN");
    await h.see("Tecle t de novo");
    await h.key("t");
    await h.see("✓ Trocar mídia");
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { ide2: "none,media=cdrom" }]]);
    await h.key("RETURN");
    h.server.calls.length = 0;
    h.server.configs[100]!.ide2 = "local-lvm:vm-100-disk-5,size=1G";
    h.server.configs[100]!.ide0 = "local-lvm:vm-100-cloudinit,media=cdrom";
    await h.key("t");
    await h.see("Mídia de web-01 (100)");
    expect(h.form("Mídia de")).toContain("o leitor é criado em ide1");
    await h.click("○ debian-13.iso");
    await h.key("RETURN");
    await h.see("Tecle t de novo");
    expect(h.flat()).toContain("pode aparecer só depois de reiniciar");
    await h.key("t");
    await h.see("✓ Trocar mídia");
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { ide1: `${DEBIAN},media=cdrom` }]]);
  });

  // SPECSFY: AC-023
  test("AC-023 a VM with two drives asks which one, and the list follows its media", async () => {
    const h = await fixture({ before: (server) => { server.configs[100]!.sata3 = `${UBUNTU},media=cdrom`; } });
    await h.key("t");
    await h.see("Mídia de web-01 (100)");
    expect(h.frame()).toMatch(/◉ ide2 +○ sata3/);
    await h.click("○ sata3");
    expect(h.frame()).toMatch(/◉ ubuntu-24\.04\.iso .*atual/);
    await h.click("○ debian-13.iso");
    await h.key("RETURN");
    await h.see("Tecle t de novo");
    await h.key("t");
    await h.see("✓ Trocar mídia");
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { sata3: `${DEBIAN},media=cdrom` }]]);
  });

  // SPECSFY: AC-023
  test("AC-023 the keys are in the key bar, in the help and in the parity table, without a clash with the ones of the guests", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({ "change media": "t", "change boot order": "U", "proxmox guest boot": "U", "move disk": "b", "run backup job": "r" });
    const others = ["start", "shutdown", "stop", "reboot", "suspend", "resume", "create snapshot", "clone guest", "remove guest", "migrate guest", "create VM", "update guest", "resize disk", "add disk", "add network card", "proxmox image list", "proxmox backup list", "proxmox snapshot list", "proxmox backup job list"].map((label) => keys[label]);
    for (const key of ["t", "U"]) expect(others).not.toContain(key);
    const h = await fixture({ width: 440, height: 60 });
    // The bar shows what fits, in the order of the screen: the whole of it takes a wide terminal.
    expect(h.frame().split("\n")[59]!).toMatch(/t +mídia +U +ordem de boot/);
    await h.key("?");
    for (const row of [/t +mídia/, /U +ordem de boot/]) expect(h.frame()).toMatch(row);
    await h.key("?");
    await h.jobs();
    await h.key("?");
    expect(h.frame()).toMatch(/r +rodar agora/);
    await h.key("?");
    expect(h.frame().split("\n")[59]!).toMatch(/r +rodar agora/);
  });
});

describe("Moving a disk and running a backup job in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-024
    test(`AC-024 ${width}×${height}: a disk of a VM moves to another storage, with its format, and the old volume is deleted`, async () => {
      const h = await fixture({ width, height });
      await h.moving("Mover disco de web-01 (100)");
      for (const part of ["Disco", "Armazenamento", "Apagar o volume", "Formato", ...FRAME_OF_FORM]) expect(h.frame()).toContain(part);
      // Neither the CD drive nor the unused disk is on the list, and neither is the storage of the disk.
      expect(h.frame()).toMatch(/◉ scsi0 · 32 GiB/);
      expect(h.frame()).not.toMatch(/[○◉] (ide2|unused0|local-lvm)/);
      await h.click("○ scsi1");
      await h.click("○ ssd");
      await h.click("○ Sim");
      expect(h.form("Mover disco de")).toContain("é apagado depois da cópia");
      await h.click("○ qcow2");
      await h.key("RETURN");
      await h.see("Plano · Mover disco");
      await h.see("Tecle b de novo");
      expect(h.server.writes()).toEqual([]);
      const text = await h.end();
      expect(text).toContain("local-lvm → ssd");
      expect(text.replaceAll(" ", "")).toContain("proxmoxguestdiskmove100--connectioncasa--diskscsi1--storagessd--delete-source--formatqcow2--yes");
      await h.key("b");
      await h.see("✓ Mover disco");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/move_disk", { disk: "scsi1", storage: "ssd", delete: "1", format: "qcow2" }]]);
      expect(await h.end()).toContain("ssd:vm-100-disk-9");
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-guest-disk-move"))).toBe(true);
    });
  }

  // SPECSFY: AC-024
  test("AC-024 a disk of a container that is off moves without a format, and the old volume is kept as unused", async () => {
    const h = await fixture();
    await h.select(101, "cache");
    await h.moving("Mover disco de cache (101)");
    expect(h.words()).not.toContain("Formato");
    expect(h.frame()).toMatch(/◉ rootfs .*8 GiB/);
    // Only the storages that take disks of a container.
    expect(h.frame()).not.toContain("○ nvme");
    await h.click("○ mp0");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    await h.key("b");
    await h.see("✓ Mover disco");
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/lxc/101/move_volume", { volume: "mp0", storage: "ssd" }]]);
    expect(await h.end()).toContain("unused1 · sem uso");
  });

  // SPECSFY: AC-024
  test("AC-024 a container that is on has to be shut down before its disk moves", async () => {
    const h = await fixture();
    await h.select(102, "proxy");
    await h.key("b");
    await h.see("O que fazer");
    await h.click("○ Mover");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Para mover um disco, desligue antes o contêiner.");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-024
    test(`AC-024 ${width}×${height}: a backup job runs now, node by node, with the plan, the live progress and the result of each one`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.jobs();
      await h.key("r");
      await h.see("Plano · Rodar agora");
      await h.see("Tecle r de novo");
      expect(h.flat()).toContain("! Os backups que passam da retenção são apagados");
      const text = await h.end();
      expect(text).toMatch(/pve1 +web-01 \(100\), proxy \(102\)/);
      expect(text).toMatch(/pve2 +fila \(200\)/);
      for (const node of ["pve1", "pve2"]) expect(text).toContain(`POST /nodes/${node}/vzdump`);
      expect(h.server.writes()).toEqual([]);
      h.server.holdTasks.pve2 = new Promise((resolve) => { free = resolve; });
      await h.key("r");
      await h.see("Em andamento · Rodar agora");
      await h.see(/━+ *1\/2/);
      expect(h.frame()).toMatch(/✓ pve1 · terminou/);
      expect(h.frame()).toMatch(/… pve2 · em andamento/);
      free();
      await h.see("✓ Rodar agora");
      const form = { storage: "nfs", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7" };
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/vzdump", { vmid: "100,102", ...form }], ["POST /nodes/pve2/vzdump", { vmid: "200", ...form }]]);
      const result = await h.end();
      expect(result).toMatch(/✓ pve1 · concluído/);
      expect(result).toMatch(/✓ pve2 · concluído/);
    });
  }

  // SPECSFY: AC-024
  test("AC-024 the plan of a job that is off, with an offline node, says both, and the button does what the key does", async () => {
    const h = await fixture({ before: (server) => { server.offline = ["pve2"]; server.jobs[0]!.enabled = 0; delete server.jobs[0]!["prune-backups"]; } });
    await h.jobs();
    await h.click("[r] Rodar agora");
    await h.see("Tecle r de novo");
    expect(h.flat()).toContain("O agendamento está desligado, e rodar agora não muda isso.");
    expect(h.flat()).toContain("Fora desta execução, por estar offline: pve2.");
    expect(h.flat()).not.toContain("retenção são apagados");
    await h.click("[r] Confirmar");
    await h.see("✓ Rodar agora");
    expect(h.server.sent().map(([path]) => path)).toEqual(["POST /nodes/pve1/vzdump"]);
  });

  for (const [key, name] of [["t", "Trocar mídia"], ["U", "Alterar ordem de boot"]] as const) {
    // SPECSFY: AC-024
    test(`AC-024 in a container the key ${key} says that it is only for VMs, and reads nothing to write`, async () => {
      const h = await fixture();
      await h.select(102, "proxy");
      expect(h.frame()).not.toContain(`[${key}]`);
      await h.key(key);
      await h.see(`Plano · ${name}`);
      expect(h.flat()).toMatch(/Só VMs têm/);
      await h.key("ESCAPE");
      await h.see("Detalhes · proxy");
      expect(h.server.writes()).toEqual([]);
    });
  }
});

describe("Nothing to change, failures and frames in the TUI", () => {
  // SPECSFY: AC-025
  test("AC-025 the same media and the same order say that nothing changed, and no command runs", async () => {
    const h = await fixture();
    await h.key("t");
    await h.see("Mídia de web-01 (100)");
    const before = h.server.calls.length;
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Nada mudou.");
    await h.key("ESCAPE");
    await h.key("U");
    await h.see("Ordem de boot de web-01 (100)");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Nada mudou.");
    expect(h.server.calls.slice(before).filter((c) => c.endsWith("/status/current")).length).toBeLessThanOrEqual(1);
    expect(h.server.writes()).toEqual([]);
    await h.key("ESCAPE");
    expect(h.frame()).not.toContain("Plano");
  });

  // SPECSFY: AC-025
  test("AC-025 an order without a device is refused in the form", async () => {
    const h = await fixture();
    await h.key("U");
    await h.see("Ordem de boot de web-01 (100)");
    await h.click("■ ide2");
    await h.click("■ scsi0");
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Deixe pelo menos um dispositivo na ordem.");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: without an ISO the form says what to do next, and the media can still be ejected`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.isos = {}; } });
      await h.key("t");
      await h.see("○ Nenhuma ISO em pve1");
      expect(h.form("Mídia de")).toContain("tecle y para abrir as imagens");
      for (const part of FRAME_OF_FORM) expect(h.frame()).toContain(part);
      await h.click("○ Sem mídia");
      await h.key("RETURN");
      await h.see("Tecle t de novo");
      await h.key("t");
      await h.see("✓ Trocar mídia");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/100/config", { ide2: "none,media=cdrom" }]]);
    });
  }

  // SPECSFY: AC-025
  test("AC-025 ISOs that cannot be read show the cause, and Enter reads them again", async () => {
    const h = await fixture({ before: (server) => { server.brokenIsos = "storage 'local' is not online"; } });
    await h.key("t");
    await h.see("✗ Não foi possível ler as ISOs");
    expect(h.form("Mídia de")).toContain("storage 'local' is not online");
    expect(h.frame()).toContain("Ler de novo");
    h.server.brokenIsos = undefined;
    await h.key("RETURN");
    await h.see("○ ubuntu-24.04.iso");
    expect(h.frame()).toMatch(/◉ debian-13\.iso .*atual/);
  });

  // SPECSFY: AC-025
  test("AC-025 a refused change of media or of the order shows the cause and brings the form back with the choice", async () => {
    const h = await fixture({ before: (server) => { server.refuse = { status: 403, message: "Permission check failed (/vms/100, VM.Config.CDROM)" }; } });
    await h.key("t");
    await h.see("Mídia de web-01 (100)");
    await h.click("○ ubuntu-24.04.iso");
    await h.key("RETURN");
    await h.see("Tecle t de novo");
    await h.key("t");
    await h.see("✗ Trocar mídia");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("PVEVMAdmin");
    await h.key("RETURN");
    await h.see("Mídia de web-01 (100)");
    expect(h.frame()).toContain("◉ ubuntu-24.04.iso");
    await h.key("ESCAPE");
    await h.key("U");
    await h.see("Ordem de boot de web-01 (100)");
    await h.click("□ net0");
    await h.key("RETURN");
    await h.see("Tecle U de novo");
    await h.key("U");
    await h.see("✗ Alterar ordem de boot");
    await h.key("RETURN");
    await h.see("Ordem de boot de web-01 (100)");
    expect(h.frame()).toMatch(/3 ■ net0 /);
  });

  // SPECSFY: AC-025
  test("AC-025 a move that fails shows the message of the task and brings the form back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.exitstatus = "storage migration failed: no space left"; } });
    await h.moving("Mover disco de web-01 (100)");
    await h.click("○ scsi1");
    await h.click("○ ssd");
    await h.key("RETURN");
    await h.see("Tecle b de novo");
    await h.key("b");
    await h.see("✗ Mover disco");
    expect(h.flat()).toContain("no space left");
    await h.key("RETURN");
    await h.see("Mover disco de web-01 (100)");
    expect(h.frame()).toMatch(/◉ scsi1/);
    expect(h.frame()).toMatch(/◉ ssd/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: a node that fails does not hide the other, and the result is a failure with its message`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.ends = { pve1: "job errors" }; } });
      await h.jobs();
      await h.key("r");
      await h.see("Tecle r de novo");
      await h.key("r");
      await h.see("✗ Rodar agora");
      const text = await h.end();
      expect(text).toMatch(/falhou em 1 de 2 nós/);
      expect(text).toMatch(/✗ pve1 · falhou/);
      expect(text).toContain("job errors");
      expect(text).toMatch(/✓ pve2 · concluído/);
      await h.key("RETURN");
      await h.see("Agendamentos · 1");
      expect(h.frame()).toContain(JOB);
    });
  }

  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-025
      test(`AC-025 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long names and long lists keep the forms whole, with the focus in the accent`, async () => {
        const h = await fixture({ width, height, en, theme, before: (server) => {
          server.isos.local = Array.from({ length: 40 }, (_, i) => ({ volid: `local:iso/imagem-de-instalacao-com-um-nome-bem-comprido-${String(i).padStart(2, "0")}-amd64-netinst-completa.iso`, content: "iso", size: GB }));
          for (let i = 2; i < 14; i++) server.configs[100]![`scsi${i}`] = `local-lvm:vm-100-disk-${i}-com-um-nome-de-volume-bem-comprido,size=10G`;
        } });
        const parts = en ? ["See the plan", "Cancel", "Esc cancel"] : FRAME_OF_FORM;
        /** The dialog is closed on its four sides. */
        const whole = (start: string) => {
          const lines = h.frame().split("\n");
          const top = lines.findIndex((l) => l.includes(`╭─ ${start}`));
          const left = lines[top]!.indexOf(`╭─ ${start}`);
          const right = lines[top]!.indexOf("╮", left);
          const bottom = lines.findIndex((l, i) => i > top && l[left] === "╰" && l[right] === "╯");
          expect(bottom).toBeGreaterThan(top);
          for (let y = top + 1; y < bottom; y++) expect([lines[y]![left], lines[y]![right]]).toEqual(["│", "│"]);
          for (const part of parts) expect(lines.slice(top, bottom).join("\n")).toContain(part);
        };
        await h.key("t");
        await h.see(en ? "Media of web-01 (100)" : "Mídia de web-01 (100)");
        whole(en ? "Media of" : "Mídia de");
        expect(h.colorOf("◉")).toBe(h.colorOf("▌"));
        for (let i = 0; i < 12; i++) await h.key(PAGE_DOWN);
        expect(h.frame()).toMatch(/◉ ubuntu/);
        await h.key("ESCAPE");
        await h.key("U");
        await h.see(en ? "Boot order of web-01 (100)" : "Ordem de boot de web-01 (100)");
        whole(en ? "Boot order of" : "Ordem de boot de");
        for (let i = 0; i < 5; i++) await h.key(PAGE_DOWN);
        whole(en ? "Boot order of" : "Ordem de boot de");
        expect(h.frame()).toMatch(/▌ +□ net0/);
        await h.key("ESCAPE");
        await h.key("b");
        await h.see(en ? "What to do" : "O que fazer");
        await h.click(en ? "○ Move" : "○ Mover");
        await h.key("RETURN");
        await h.see(en ? "Move a disk of web-01 (100)" : "Mover disco de web-01 (100)");
        whole(en ? "Move a disk of" : "Mover disco de");
      });
    }
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 reference frames of the media, of the boot order and of the plan of a move · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.key("t");
      await h.see("Mídia de web-01 (100)");
      await h.pinned("media");
      await h.key("ESCAPE");
      await h.key("U");
      await h.see("Ordem de boot de web-01 (100)");
      await h.pinned("boot");
      await h.key("ESCAPE");
      await h.moving("Mover disco de web-01 (100)");
      await h.pinned("disk-move");
      await h.click("○ ssd");
      await h.key("RETURN");
      await h.see("Tecle b de novo");
      await h.pinned("disk-move-plan");
    });
  }

  // SPECSFY: AC-025
  test("AC-025 every text of these forms exists in the two languages", () => {
    const keys: readonly string[] = TEXT_KEYS;
    for (const key of ["px.a.media", "px.a.bootOrder", "px.a.diskMove", "px.a.jobRun", "px.err.vm-only-media", "px.err.vm-only-boot", "px.md.noIso", "px.bo.noDisk", "px.mv.turnOff", "px.jr.partial"]) expect(keys).toContain(key);
  });
});
