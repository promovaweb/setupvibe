/**
 * Backups, restore and migration in the Proxmox module of the TUI (spec 0092,
 * FR-009, AC-024 to AC-026): the backup panel of the selected guest with its
 * empty and error states, the forms, and each action through plan,
 * confirmation, live progress and result.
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
const SIZES = [[80, 24], [100, 30], [130, 40], [200, 60]] as const;
const NEWEST = "nfs:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const PROTECTED = "nfs:backup/vzdump-qemu-100-2026_12_01-03_00_00.vma.zst";
const CONTAINER = "nfs:backup/vzdump-lxc-102-2026_12_10-03_00_00.tar.zst";
const PAGE_DOWN = "\x1b[6~";

interface Guest { type: string; name: string; status: string; node: string }
interface Backup { volid: string; vmid: number; ctime: number; size: number; format: string; notes?: string; protected?: number }

/** Simulated cluster that backs up, restores, deletes backups and migrates. */
function cluster() {
  const guests: Record<number, Guest> = {
    100: { type: "qemu", name: "web-01", status: "running", node: "pve1" },
    101: { type: "qemu", name: "banco", status: "stopped", node: "pve1" },
    102: { type: "lxc", name: "proxy", status: "running", node: "pve1" },
    200: { type: "lxc", name: "cache", status: "running", node: "pve2" },
  };
  const calls: string[] = [];
  const self = {
    guests, calls, polls: 0, exitstatus: "OK",
    nodes: ["pve1", "pve2"], offline: [] as string[],
    localDisks: [] as Array<{ volid: string; size: number }>,
    backups: [
      { volid: PROTECTED, vmid: 100, ctime: Date.UTC(2026, 11, 1, 3) / 1000, size: 4 * GB, format: "vma.zst", notes: "antes da virada do ano", protected: 1 },
      { volid: NEWEST, vmid: 100, ctime: Date.UTC(2026, 11, 20, 3) / 1000, size: 5 * GB, format: "vma.zst", notes: "rotina da madrugada com o PostgreSQL parado e a fila de envios vazia" },
      { volid: CONTAINER, vmid: 102, ctime: Date.UTC(2026, 11, 10, 3) / 1000, size: GB, format: "tar.zst" },
    ] as Backup[],
    /** Status and reason of the next answers of the backup list. */
    broken: undefined as { status: number; message: string } | undefined,
    hold: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    reply(method: string, path: string, params: Record<string, string>): unknown {
      if (path === "/nodes") return self.nodes.map((node) => (self.offline.includes(node) ? { node, status: "offline" } : { node, status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }));
      if (path === "/cluster/nextid") return "103";
      if (path === "/cluster/resources" && params.type === "storage") {
        return self.nodes.flatMap((node) => [
          { storage: "local-lvm", node, plugintype: "lvmthin", content: "images,rootdir", disk: 320 * GB, maxdisk: 400 * GB, status: "available", shared: 0 },
          { storage: "nfs", node, plugintype: "nfs", content: "backup,iso", disk: 200 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
          { storage: "cofre", node, plugintype: "pbs", content: "backup", disk: 100 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
        ]);
      }
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 }));
      if (path.includes("/tasks/")) return self.polls++ < 1 ? { status: "running" } : { status: "stopped", exitstatus: self.exitstatus };
      const works = self.exitstatus === "OK";
      const store = path.match(/^\/nodes\/([^/]+)\/storage\/([^/]+)\/content(?:\/(.+))?$/);
      if (store) {
        const [, node, name, volume] = store;
        if (method === "GET") return self.backups.filter((b) => b.volid.startsWith(`${name}:`) && (!params.vmid || String(b.vmid) === params.vmid));
        self.polls = 0;
        if (works) self.backups = self.backups.filter((b) => b.volid !== volume);
        return `UPID:${node}:0001:0002:0003:imgdel:100:root@pam:`;
      }
      if (method === "POST" && /^\/nodes\/[^/]+\/vzdump$/.test(path)) {
        self.polls = 0;
        const vmid = Number(params.vmid);
        if (works) self.backups.push({ volid: `${params.storage}:backup/vzdump-qemu-${vmid}-2026_12_25-12_00_00.vma.zst`, vmid, ctime: Date.UTC(2026, 11, 25, 12) / 1000, size: 6 * GB, format: "vma.zst", notes: params["notes-template"], protected: Number(params.protected ?? 0) });
        return `UPID:pve1:0001:0002:0003:vzdump:${vmid}:root@pam:`;
      }
      const restore = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)$/);
      if (method === "POST" && restore) {
        self.polls = 0;
        if (works) guests[Number(params.vmid)] = { type: restore[2]!, name: "web-01", status: "stopped", node: restore[1]! };
        return `UPID:${restore[1]}:0001:0002:0003:qmrestore:${params.vmid}:root@pam:`;
      }
      const m = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)\/(\d+)\/([\w/]+)$/);
      if (!m) throw new Error(`no route ${method} ${path}`);
      const guest = guests[Number(m[3])]!;
      if (m[4] === "migrate" && method === "POST") {
        self.polls = 0;
        if (works) guest.node = params.target!;
        return `UPID:${m[1]}:0001:0002:0003:qmigrate:${m[3]}:root@pam:`;
      }
      if (m[4] === "migrate") return { running: guest.status === "running" ? 1 : 0, allowed_nodes: self.nodes.filter((n) => n !== guest.node), local_disks: self.localDisks };
      if (m[4] === "status/current") return { status: guest.status, cpus: 2, cpu: 0.05, mem: 2 * GB, maxmem: 4 * GB, uptime: 3600 };
      if (m[4] === "config") return { ostype: "l26", cores: 2, scsi0: `local-lvm:vm-${m[3]}-disk-0,size=32G`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" };
      if (m[4] === "snapshot") return [{ name: "current" }];
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      if (self.hold) await self.hold;
      if (self.broken && init.method === "GET" && path.endsWith("/content")) return Response.json({ data: null, message: self.broken.message }, { status: self.broken.status });
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 130, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvb-"));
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
  // The pause of the task follow-up stays held until the test releases it.
  let release = () => {};
  let paused: Promise<void> = Promise.resolve();
  const deps: ProxmoxDeps = { db, fetch: server.fetch as never, which: () => false, now: () => new Date("2026-12-25T12:00:00.000Z"), clock: () => 0, sleep: () => paused };
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  cleanup.push(async () => {
    release();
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
  const right = () => frame().split("\n").map((l) => l.split("│").at(-2) ?? "");
  /** The panel on the right without borders and line breaks, for a text that wraps. */
  const flat = () => right().join(" ").replace(/[\s█▀▄]+/g, " ");
  /** The same without any space, for a volume that breaks in the middle. */
  const joined = () => right().join("").replace(/[\s█▀▄▌]+/g, "");
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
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
  await see("scsi0");
  return { ui, server, dir, frame, flat, joined, draw, see, key, type, click, colorOf, hold: () => { paused = new Promise((resolve) => { release = resolve; }); }, release: () => release() };
}

describe("Backups in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-024
      test(`AC-024 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: the panel lists date, size, storage and protection of each backup`, async () => {
        const h = await fixture({ width, height, en, theme });
        await h.key("o");
        await h.see("o · Backups · 2");
        const lines = h.frame().split("\n");
        // Newest first, and only the ones of the selected guest.
        const [newest, oldest] = ["2026-12-20 03:00 UTC", "2026-12-01 03:00 UTC"].map((date) => lines.findIndex((l) => l.includes(date)));
        expect(newest).toBeGreaterThan(0);
        expect(oldest).toBeGreaterThan(newest!);
        expect(h.frame()).not.toContain("2026-12-10");
        expect(lines[newest!]).toContain(en ? "○ not protected" : "○ sem proteção");
        expect(lines[oldest!]).toContain(en ? "✓ protected" : "✓ protegido");
        expect(lines[newest! + 1]).toMatch(/5\.0 GB · nfs/);
        expect(lines[oldest! + 1]).toMatch(/4\.0 GB · nfs/);
        // The key n belongs to the panel with the focus only.
        expect(h.frame()).not.toContain(en ? "[n] Create snapshot" : "[n] Criar snapshot");
        // The selected one shows its whole volume.
        expect(h.joined()).toContain(NEWEST);
        for (const label of en ? ["[n] Back up", "[r] Restore", "[d] Delete"] : ["[n] Fazer backup", "[r] Restaurar", "[d] Apagar"]) expect(h.frame()).toContain(label);
        expect(lines[height - 1]).toContain(en ? "quit" : "sair");
        expect(lines[height - 1]).toContain("?");
        for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
        expect(h.frame()).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
      });
    }
  }

  // SPECSFY: AC-024
  test("AC-024 the fields create a backup through plan, confirmation, progress and result with the UPID and the volume", async () => {
    const h = await fixture();
    h.hold();
    await h.key("o");
    await h.key("n");
    expect(h.frame()).toContain("Fazer backup de web-01 (100)");
    // Storage, mode, compression, notes and protection.
    await h.key("ARROW_RIGHT");
    expect(h.frame()).toContain("◉ nfs");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("TAB");
    await h.type("troca do PHP");
    await h.key("TAB");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("POST /nodes/pve1/vzdump");
    expect(h.frame()).toContain("Plano · Fazer backup");
    expect(h.frame()).toMatch(/Armazenamento +nfs/);
    expect(h.frame()).toMatch(/Como copiar +Pausar/);
    expect(h.frame()).toMatch(/Compressão +Gzip/);
    expect(h.frame()).toMatch(/Anotações +troca do PHP/);
    expect(h.frame()).toMatch(/Proteção +✓ protegido/);
    expect(h.flat()).toContain("proxmox backup create 100");
    expect(h.server.writes()).toEqual([]);
    await h.key("n");
    await h.see("UPID:pve1:0001:0002:0003:vzdump:100");
    expect(h.frame()).toContain("Em andamento · Fazer backup");
    expect(h.frame()).toMatch(/━+ *1\/3/);
    h.release();
    await h.see("✓ Fazer backup");
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:vzdump:100");
    expect(h.joined()).toContain("nfs:backup/vzdump-qemu-100-2026_12_25-12_00_00.vma.zst");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/vzdump?vmid=100&storage=nfs&mode=suspend&remove=0&compress=gzip&notes-template=troca+do+PHP&protected=1"]);
    await h.key("RETURN");
    await h.see("Backups · 3");
    expect(h.frame()).toContain("troca do PHP");
    expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-backup-create"))).toBe(true);
  });

  // SPECSFY: AC-024
  test("AC-024 a Proxmox Backup Server has no compression to choose, and the stop mode warns", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("o");
    await h.key("n");
    await h.click("○ nfs");
    expect(h.frame()).toContain("Gzip");
    await h.click("○ cofre");
    expect(h.frame()).toContain("O servidor já comprime");
    expect(h.frame()).not.toContain("Gzip");
    await h.click("○ Desligar");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(h.flat()).toContain("! A máquina fica desligada durante a cópia.");
    await h.key("k");
    expect(h.frame()).toContain("Ação cancelada");
    // The form comes back as it was left.
    await h.key("n");
    expect(h.frame()).toContain("◉ cofre");
    expect(h.frame()).toContain("◉ Desligar");
    await h.key("ESCAPE");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-024
    test(`AC-024 ${width}×${height}: a guest without a backup shows the empty state with the key that creates one`, async () => {
      const h = await fixture({ width, height });
      await h.click("banco");
      await h.key("o");
      await h.see("○ Nenhum backup ainda");
      expect(h.frame()).toContain("[n] Fazer backup");
      expect(h.frame()).not.toContain("[r] Restaurar");
      expect(h.frame().split("\n")[height - 1]).toMatch(/ n +criar/);
    });
  }

  // SPECSFY: AC-024
  test("AC-024 the mouse opens the panel, picks a backup and opens each action", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.see("[o] Backups 2");
    await h.click("[o] Backups");
    await h.see("[r] Restaurar");
    await h.click("2026-12-01");
    expect(h.joined()).toContain(PROTECTED);
    await h.click("[r] Restaurar");
    expect(h.frame()).toContain("Restaurar backup de web-01");
    await h.click("Cancelar", true);
    await h.click("[n] Fazer backup");
    expect(h.frame()).toContain("Fazer backup de web-01 (100)");
    await h.click("Cancelar", true);
    await h.click("2026-12-20");
    await h.click("[d] Apagar");
    await h.see("Digite o volume");
    await h.click("[Esc] Cancelar");
    // Esc leaves the panel, not the module.
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Detalhes · web-01");
    await h.click("[m] Migrar");
    expect(h.frame()).toContain("Migrar web-01 (100)");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-024
  test("AC-024 the help and the parity table name the key of the panel and of each action", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({ "proxmox backup list": "o", "create backup": "n", "restore backup": "r", "remove backup": "d", "migrate guest": "m" });
    const h = await fixture();
    await h.key("?");
    expect(h.frame()).toMatch(/o +backups/);
    expect(h.frame()).toMatch(/m +migrar/);
    await h.key("ESCAPE");
    await h.key("o");
    await h.key("?");
    expect(h.frame()).toMatch(/r +restaurar/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-024
    test(`AC-024 reference frame · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.key("o");
      await h.see("o · Backups · 2");
      // The header carries the clock and the real system: the frame pins what is under it.
      const panels = h.frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/proxmox-backups-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
});

describe("Restoring and deleting a backup in the TUI", () => {
  // SPECSFY: AC-025
  test("AC-025 a restore to a new ID shows the next free one in the plan and the new guest in the result", async () => {
    const h = await fixture();
    await h.key("o");
    await h.see("[r] Restaurar");
    await h.key("r");
    await h.see(/ID +103/);
    expect(h.frame()).toContain("◉ Máquina nova");
    await h.key("RETURN");
    await h.see("POST /nodes/pve1/qemu");
    expect(h.frame()).toMatch(/Máquina nova +VM 103/);
    expect(h.joined()).toContain(NEWEST);
    expect(h.flat()).toContain("endereços MAC novos");
    expect(h.server.writes()).toEqual([]);
    await h.key("r");
    await h.see("✓ Restaurar backup");
    expect(h.server.writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "103", archive: NEWEST, unique: "1" })}`]);
    expect(h.frame()).toMatch(/Máquina nova +VM 103 · web-01 · pve1/);
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmrestore:103");
    // On the way back the restored guest is the selected one.
    await h.key("RETURN");
    await h.see("Máquinas · 5/5");
    await h.see(/Tipo +VM 103/);
  });

  // SPECSFY: AC-025
  test("AC-025 a used or invalid ID stays in the form, and a container asks where its disks go", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.click("proxy");
    await h.key("o");
    await h.see("[r] Restaurar");
    await h.key("r");
    await h.see(/ID +103/);
    expect(h.frame()).toContain("◉ local-lvm");
    expect(h.frame()).not.toContain("O mesmo do backup");
    await h.key("TAB");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("101");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ O ID 101 já está em uso");
    await h.key("BACKSPACE");
    await h.key("BACKSPACE");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use um número de 100");
    await h.type("50");
    await h.key("RETURN");
    await h.see("Tecle r de novo");
    await h.key("r");
    await h.see("✓ Restaurar backup");
    expect(h.server.writes()).toEqual([`POST /nodes/pve1/lxc?${new URLSearchParams({ vmid: "150", ostemplate: CONTAINER, restore: "1", storage: "local-lvm", unique: "1" })}`]);
  });

  // SPECSFY: AC-025
  test("AC-025 a restore over the guest shows the loss and asks for the ID", async () => {
    const h = await fixture({ before: (server) => { server.guests[100]!.status = "stopped"; } });
    await h.key("o");
    await h.see("[r] Restaurar");
    await h.key("r");
    await h.key("ARROW_RIGHT");
    expect(h.frame()).toContain("◉ Substituir web-01");
    // The ID is the one of the guest: there is none to type.
    expect(h.frame()).not.toMatch(/ID +103/);
    await h.key("RETURN");
    await h.see("Digite o ID 100");
    expect(h.flat()).toContain("! Os discos atuais de web-01 (100) são apagados e trocados pelos do backup. Não há como desfazer.");
    expect(h.frame()).toMatch(/Máquina atual +VM 100 · web-01 +○ desligado/);
    expect(h.frame()).toMatch(/Backup +2026-12-20 03:00 UTC · 5\.0 GB/);
    await h.type("101");
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    expect(h.server.writes()).toEqual([]);
    await h.key("BACKSPACE");
    await h.type("0");
    await h.key("RETURN");
    await h.see("✓ Restaurar backup");
    expect(h.server.writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "100", archive: NEWEST, force: "1" })}`]);
    expect(h.frame()).toMatch(/Máquina +VM 100 · web-01 · pve1/);
  });

  // SPECSFY: AC-025
  test("AC-025 a restore over a guest that is on is refused, with the guidance to shut it down", async () => {
    const h = await fixture();
    await h.key("o");
    await h.see("[r] Restaurar");
    await h.key("r");
    await h.key("ARROW_RIGHT");
    await h.key("RETURN");
    await h.see("O plano foi recusado");
    expect(h.flat()).toContain("Esta máquina não está desligada.");
    expect(h.flat()).toContain("Desligue a máquina e depois peça a restauração de novo.");
    expect(h.frame()).not.toContain("Digite o ID");
    await h.key("r");
    expect(h.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: deleting asks for the whole volume, shown without a cut, and the backup leaves the list`, async () => {
      const h = await fixture({ width, height });
      await h.key("o");
      await h.see("[d] Apagar");
      await h.key("d");
      await h.see("Digite o volume");
      expect(h.joined()).toContain(NEWEST);
      expect(h.flat()).toContain("! O backup é apagado e não pode ser recuperado.");
      await h.type("nfs:backup");
      await h.key("RETURN");
      expect(h.frame()).toContain("não confere");
      expect(h.server.writes()).toEqual([]);
      await h.type(NEWEST.slice("nfs:backup".length));
      await h.key("RETURN");
      await h.see("✓ Apagar backup");
      expect(h.server.writes()).toEqual([`DELETE /nodes/pve1/storage/nfs/content/${NEWEST}`]);
      await h.key("RETURN");
      await h.see("Backups · 1");
      expect(h.frame()).not.toContain("2026-12-20");
    });
  }

  // SPECSFY: AC-025
  test("AC-025 in a short terminal PgUp and PgDn scroll the plan while the volume is typed or pasted", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("o");
    await h.see("[d] Apagar");
    await h.key("d");
    await h.see("Digite o volume");
    await h.type("nfs:");
    expect(h.frame()).not.toContain("DELETE /nodes");
    for (let i = 0; i < 4 && !h.frame().includes("DELETE /nodes"); i++) await h.key(PAGE_DOWN);
    expect(h.frame()).toContain("DELETE /nodes");
    for (let i = 0; i < 4; i++) await h.key("\x1b[5~");
    expect(h.frame()).toContain("Digite o volume");
    // What was typed is still there, and the rest can be pasted.
    await h.ui.mockInput.pasteBracketedText(NEWEST.slice(4));
    await h.key("RETURN");
    await h.see("✓ Apagar backup");
  });

  // SPECSFY: AC-025
  test("AC-025 a protected backup is refused with the reason, and nothing is asked or sent", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("o");
    await h.see("[d] Apagar");
    await h.key("j");
    await h.key("d");
    await h.see("O plano foi recusado");
    expect(h.flat()).toContain("Este backup está protegido.");
    expect(h.flat()).toContain("Tire a proteção em Alterar");
    expect(h.frame()).not.toContain("Digite o volume");
    await h.key("d");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-025
  test("AC-025 in English a failed restore keeps its UPID and the reason", async () => {
    const h = await fixture({ en: true, before: (server) => { server.exitstatus = "no space left on device"; } });
    await h.key("o");
    await h.see("[r] Restore");
    await h.key("r");
    await h.see(/ID +103/);
    await h.key("RETURN");
    await h.see("Press r again");
    await h.key("r");
    await h.see("✗ Restore backup");
    expect(h.flat()).toContain("no space left on device");
    expect(h.flat()).toContain("UPID:pve1");
  });
});

describe("Migration and states in the TUI", () => {
  // SPECSFY: AC-026
  test("AC-026 the plan shows the source, the target and the mode, and the result the new node", async () => {
    const h = await fixture();
    await h.key("m");
    expect(h.frame()).toContain("Migrar web-01 (100)");
    expect(h.frame()).toContain("◉ pve2");
    await h.key("RETURN");
    await h.see("POST /nodes/pve1/qemu/100/migrate");
    expect(h.frame()).toContain("Plano · Migrar");
    expect(h.frame()).toMatch(/Origem +pve1/);
    expect(h.frame()).toMatch(/Destino +pve2/);
    expect(h.frame()).toMatch(/Modo +com a VM ligada/);
    expect(h.server.writes()).toEqual([]);
    await h.key("m");
    await h.see("✓ Migrar");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/migrate?target=pve2&online=1"]);
    expect(h.frame()).toMatch(/Nó +pve1 → pve2/);
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmigrate:100");
    await h.key("RETURN");
    await h.see("pve2 · 2/2");
    await h.see(/Nó +pve2/);
  });

  // SPECSFY: AC-026
  test("AC-026 local disks wait for the option in the plan, which goes to the command with the storage", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { server.localDisks = [{ volid: "local-lvm:vm-100-disk-0", size: 32 * GB }]; } });
    await h.key("m");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("RETURN");
    await h.see("□ Copiar os discos locais");
    expect(h.flat()).toContain("! Os discos locais só existem em pve1");
    expect(h.frame()).not.toContain("Confirmar");
    // Without the copy there is nothing to confirm.
    await h.key("m");
    expect(h.frame()).toContain("□ Copiar os discos locais");
    expect(h.server.writes()).toEqual([]);
    await h.key("TAB");
    await h.see("■ Copiar os discos locais");
    await h.see("Tecle m de novo");
    await h.key("m");
    await h.see("✓ Migrar");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/migrate?target=pve2&online=1&with-local-disks=1&targetstorage=local-lvm"]);
  });

  // SPECSFY: AC-026
  test("AC-026 a running container restarts, and the plan says so", async () => {
    const h = await fixture();
    await h.click("proxy");
    await h.key("m");
    await h.key("RETURN");
    await h.see("Tecle m de novo");
    expect(h.flat()).toContain("! O contêiner reinicia: desliga em pve1 e liga de novo em pve2.");
    expect(h.frame()).toMatch(/Modo +com reinício/);
    await h.key("m");
    await h.see("✓ Migrar");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/lxc/102/migrate?target=pve2&restart=1"]);
  });

  // SPECSFY: AC-026
  test("AC-026 a server with one node, or without another one online, is refused without a form", async () => {
    const one = await fixture({ before: (server) => { server.nodes = ["pve1"]; delete server.guests[200]; } });
    await one.key("m");
    expect(one.frame()).toContain("O plano foi recusado");
    expect(one.flat()).toContain("Este servidor tem um nó só.");
    expect(one.flat()).toContain("precisa de um cluster com outro nó");
    expect(one.frame()).not.toContain("Nó de destino");
    await one.key("ESCAPE");
    expect(one.frame()).toContain("Detalhes · web-01");
    expect(one.server.writes()).toEqual([]);
    await cleanup.pop()!();
    const off = await fixture({ before: (server) => { server.offline = ["pve2"]; } });
    await off.key("m");
    expect(off.flat()).toContain("Nenhum outro nó do cluster está online agora.");
    expect(off.server.writes()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: a server error in the backups shows symbol, color and word, with the reason Proxmox gave`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.broken = { status: 500, message: "storage nfs is not online" }; } });
      await h.key("o");
      await h.see("O Proxmox respondeu com erro");
      expect(h.frame()).toContain("✗ com erro");
      for (const part of ["✗", "com erro"]) expect(h.colorOf(part)).toBe(String(themes.night.error).toLowerCase());
      expect(h.flat()).toContain("storage nfs is not online");
      // The guest itself was read: only the panel fails, and u reads again.
      h.server.broken = undefined;
      await h.key("u");
      await h.see("o · Backups · 2");
    });
  }

  // SPECSFY: AC-026
  test("AC-026 while the server answers the panel says what it reads", async () => {
    let free = () => {};
    const h = await fixture();
    await h.key("o");
    await h.see("Backups · 2");
    h.server.hold = new Promise((resolve) => { free = resolve; });
    await h.click("banco");
    expect(h.frame()).toContain("… Lendo os backups");
    free();
    h.server.hold = undefined;
    await h.see("○ Nenhum backup ainda");
  });
});
