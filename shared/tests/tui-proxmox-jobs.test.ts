/**
 * Backup jobs in the Proxmox module of the TUI (spec 0093, FR-010, AC-027 to
 * AC-029): the panel of the connection with its empty and error states, the
 * form, turning on and off, the removal, and the notes and protection of a
 * backup, each through plan, confirmation, live progress and result.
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
const JOB = "backup-1a2b3c4d-5e6f";
const OFF = "backup-9f8e7d6c-5b4a";
const NEXT = Date.UTC(2026, 11, 28, 2) / 1000;
const FREE = "nfs:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const PROTECTED = "nfs:backup/vzdump-qemu-100-2026_12_01-03_00_00.vma.zst";
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";

type Params = Record<string, string>;

/** Simulated cluster with two jobs, two guests outside them and two backups. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, node: string, status = "running") => ({ vmid, type, name, node, status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 });
  const self = {
    calls,
    guests: [guest(100, "qemu", "web-01", "pve1"), guest(101, "qemu", "banco", "pve1", "stopped"), guest(102, "lxc", "proxy", "pve1"), guest(200, "lxc", "fila", "pve2")],
    jobs: [
      { id: JOB, schedule: "mon..fri 02:00", enabled: 1, storage: "nfs", vmid: "100,101", mode: "snapshot", compress: "zstd", "prune-backups": "keep-daily=7,keep-weekly=4", comment: "noturno", "notes-template": "{{guestname}}", "next-run": NEXT },
      { id: OFF, schedule: "sat 03:00", enabled: 0, storage: "nfs", all: 1, exclude: "102,200", mode: "stop", compress: "0" },
    ] as Array<Record<string, any>>,
    uncovered: [{ vmid: 102, type: "lxc", name: "proxy" }, { vmid: 200, type: "lxc", name: "fila" }] as Array<Record<string, unknown>>,
    backups: [
      { volid: PROTECTED, vmid: 100, ctime: Date.UTC(2026, 11, 1, 3) / 1000, size: 4 * GB, format: "vma.zst", notes: "antes da virada do ano", protected: 1 },
      { volid: FREE, vmid: 100, ctime: Date.UTC(2026, 11, 20, 3) / 1000, size: 5 * GB, format: "vma.zst", notes: "rotina" },
    ] as Array<Record<string, any>>,
    /** Status and message of the next answers of the job list, and of the next write. */
    broken: undefined as { status: number; message: string } | undefined,
    refuse: undefined as string | undefined,
    /** Holds the reads of the jobs, or the writes. */
    holdJobs: undefined as Promise<void> | undefined,
    holdWrites: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    /** Form of the only write. */
    body: (): Params => {
      expect(self.writes()).toHaveLength(1);
      return Object.fromEntries(new URLSearchParams(self.writes()[0]!.split("?")[1]));
    },
    change(row: Record<string, any>, { delete: gone = "", ...set }: Record<string, any>) {
      Object.assign(row, set);
      for (const key of String(gone).split(",")) delete row[key];
      return null;
    },
    reply(method: string, path: string, params: Params): unknown {
      if (path === "/nodes") return ["pve1", "pve2"].map((node) => ({ node, status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }));
      if (path === "/cluster/resources" && params.type === "storage") {
        return ["pve1", "pve2"].flatMap((node) => [
          { storage: "local-lvm", node, plugintype: "lvmthin", content: "images,rootdir", disk: 320 * GB, maxdisk: 400 * GB, status: "available", shared: 0 },
          { storage: "nfs", node, plugintype: "nfs", content: "backup,iso", disk: 200 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
          { storage: "cofre", node, plugintype: "pbs", content: "backup", disk: 100 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
        ]);
      }
      if (path === "/cluster/resources") return self.guests;
      if (path === "/cluster/backup-info/not-backed-up") return self.uncovered;
      if (path === "/pools/producao") return { members: [{ vmid: 100 }] };
      if (path === "/cluster/backup") {
        if (method === "GET") return self.jobs;
        self.jobs.push({ ...params, ...(params.enabled === "1" ? { "next-run": NEXT } : {}) });
        return null;
      }
      const job = self.jobs.find((j) => path === `/cluster/backup/${j.id}`);
      if (job) {
        if (method === "DELETE") self.jobs = self.jobs.filter((j) => j !== job);
        return method === "PUT" ? self.change(job, params) : method === "GET" ? job : null;
      }
      const store = path.match(/^\/nodes\/([^/]+)\/storage\/([^/]+)\/content(?:\/(.+))?$/);
      if (store && method === "GET") return self.backups.filter((b) => b.volid.startsWith(`${store[2]}:`) && (!params.vmid || String(b.vmid) === params.vmid));
      if (store && method === "PUT") {
        const { protected: state, ...rest } = params;
        return self.change(self.backups.find((b) => b.volid === store[3])!, { ...rest, ...(state === undefined ? {} : { protected: Number(state) }) });
      }
      const m = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)\/(\d+)\/([\w/]+)$/);
      const row = self.guests.find((g) => String(g.vmid) === m?.[3]);
      if (m?.[4] === "status/current") return { ...row, cpus: 2 };
      if (m?.[4] === "config") return { ostype: "l26", cores: 2, scsi0: `local-lvm:vm-${m[3]}-disk-0,size=32G`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" };
      if (m?.[4] === "snapshot") return [{ name: "current" }];
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      if (init.method !== "GET") {
        if (self.holdWrites) await self.holdWrites;
        if (self.refuse) return Response.json({ data: null, message: self.refuse }, { status: 500 });
      } else if (path === "/cluster/backup") {
        if (self.holdJobs) await self.holdJobs;
        if (self.broken) return Response.json({ data: null, message: self.broken.message }, { status: self.broken.status });
      }
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvj-"));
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
  const column = (at: number) => frame().split("\n").map((l) => l.split("│").at(at) ?? "");
  /** The last panel of each line without borders and line breaks, for a text that wraps. */
  const flat = () => column(-2).join(" ").replace(/[\s█▀▄▌]+/g, " ");
  /** The same without any space, for an id or a volume that breaks in the middle. */
  const joined = () => column(-2).join("").replace(/[\s█▀▄▌]+/g, "");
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
  await see("scsi0");
  /** Every page of the plan, which a short terminal only shows with PgDn. */
  const end = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text.replace(/- (?=\w)/g, "-"); };
  /** Opens the panel of the jobs. */
  const jobs = async () => { await key("h"); await see(en ? "h · Backup jobs · " : "h · Agendamentos · "); };
  return { ui, server, dir, width, height, frame, flat, joined, draw, see, key, keys, type, click, colorOf, end, jobs };
}

describe("Backup jobs in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-027
      test(`AC-027 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: the panel lists id, schedule, machines, retention, next run and state`, async () => {
        const h = await fixture({ width, height, en, theme });
        await h.key("h");
        await h.see(en ? "h · Backup jobs · 2" : "h · Agendamentos · 2");
        const lines = h.frame().split("\n");
        const [on, off] = [JOB, OFF].map((id) => lines.findIndex((l) => l.includes(id) && /[●○]/.test(l)));
        expect(on).toBeGreaterThan(0);
        expect(off).toBeGreaterThan(on!);
        expect(lines[on!]).toContain(en ? "● on" : "● ligado");
        expect(lines[off!]).toContain(en ? "○ off" : "○ desligado");
        const first = lines.slice(on, off).join("\n");
        for (const part of en ? ["Mon to Fri at 02:00", "web-01, banco", "7 days, 4 weeks", "next run 2026-12-28 02:00 UTC"] : ["seg a sex às 02:00", "web-01, banco", "7 dias, 4 semanas", "próxima 2026-12-28 02:00 UTC"]) expect(first).toContain(part);
        const second = lines.slice(off).join("\n");
        for (const part of en ? ["Sat at 03:00", "All but proxy, fila", "retention of the storage"] : ["sáb às 03:00", "Todas, menos proxy, fila", "retenção do armazenamento"]) expect(second).toContain(part);
        for (const label of en ? ["[n] New job", "[i] Edit", "[w] Turn off", "[d] Delete"] : ["[n] Novo agendamento", "[i] Alterar", "[w] Desligar", "[d] Apagar"]) expect(h.frame()).toContain(label);
        const bar = lines[height - 1]!;
        expect(bar).toMatch(en ? / n +create/ : / n +criar/);
        expect(bar).toMatch(en ? /w +turn off +d +delete/ : /w +desligar +d +apagar/);
        expect(bar).toContain(en ? "quit" : "sair");
        expect(bar).toContain("?");
        for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
        expect(h.frame()).not.toMatch(/undefined|NaN|\[object/);
      });
    }
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 ${width}×${height}: a strip names the machines without a scheduled backup, and only when there are any`, async () => {
      const h = await fixture({ width, height });
      await h.jobs();
      // Beside the detail the strip takes two lines, and no name is split.
      await h.see(/Sem backup agendado: proxy \(102\), fila[^]*?\(200\)/);
      expect(h.colorOf("Sem backup agendado")).toBe(String(themes.night.warn).toLowerCase());
      h.server.uncovered = [];
      await h.key("u");
      for (let i = 0; i < 20 && h.frame().includes("Sem backup agendado"); i++) await h.draw();
      expect(h.frame()).not.toContain("Sem backup agendado");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 ${width}×${height}: without a job the panel is empty with the next step`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.jobs = []; } });
      await h.jobs();
      await h.see("○ Nenhum agendamento ainda");
      expect(h.frame()).toContain("[n] Novo agendamento");
      expect(h.frame()).not.toContain("[d] Apagar");
      expect(h.frame()).not.toContain("[w]");
      await h.key("n");
      expect(h.frame()).toContain("Novo agendamento em casa");
    });
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 ${width}×${height}: an error shows symbol, color, word and the cause, and u reads again`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.broken = { status: 500, message: "cluster not ready - no quorum" }; } });
      await h.key("h");
      await h.see("O Proxmox respondeu com erro");
      expect(h.frame()).toContain("✗ com erro");
      expect(h.colorOf("com erro")).toBe(String(themes.night.error).toLowerCase());
      expect(h.frame().replace(/[│\s]+/g, " ")).toContain("cluster not ready - no quorum");
      h.server.broken = undefined;
      await h.key("u");
      await h.see("h · Agendamentos · 2");
    });
  }

  // SPECSFY: AC-027
  test("AC-027 a token without permission is told which privileges to add", async () => {
    const h = await fixture({ before: (server) => { server.broken = { status: 403, message: "Permission check failed (/, Sys.Audit)" }; } });
    await h.key("h");
    await h.see("O token não tem permissão para isto");
    expect(h.frame()).toContain("Sys.Audit");
    expect(h.frame()).toContain("Sys.Modify");
    expect(h.frame().replace(/\s+/g, " ")).toContain("Datastore.Allocate");
  });

  // SPECSFY: AC-027
  test("AC-027 while the server answers the panel says what it reads", async () => {
    let free = () => {};
    const h = await fixture();
    h.server.holdJobs = new Promise((resolve) => { free = resolve; });
    await h.key("h");
    expect(h.frame()).toContain("… Lendo os agendamentos");
    free();
    await h.see("h · Agendamentos · 2");
  });

  // SPECSFY: AC-027
  test("AC-027 the selected job shows the machines it covers and how they are copied, in every width", async () => {
    for (const [width, height] of SIZES) {
      const h = await fixture({ width, height });
      await h.jobs();
      await h.see("web-01 (100), banco (101)");
      for (const part of ["nfs", "Sem parar", "Zstandard", "noturno", "{{guestname}}"]) expect(h.frame()).toContain(part);
      await h.key("j");
      await h.see("Desligar");
      expect(h.frame()).toMatch(/Copiar desligando|Desligar/);
      await cleanup.pop()!();
    }
  });

  // SPECSFY: AC-027
  test("AC-027 the mouse opens the panel from the server and from the backups, picks a job and leaves", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.click("pve.casa:8006");
    await h.click("[h] Agendamentos");
    await h.see("h · Agendamentos · 2");
    await h.click(OFF);
    expect(h.frame()).toContain("[w] Ligar");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Detalhes · web-01");
    await h.key("o");
    await h.see("[h] Agendamentos");
    await h.click("[h] Agendamentos");
    await h.see("h · Agendamentos · 2");
    // The panel gives way to the guests: a click on the server goes to it.
    await h.click("pve.casa:8006");
    expect(h.frame()).toContain("Detalhes · casa");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-027
  test("AC-027 the filters of the guests stay as they are while the jobs are in their place", async () => {
    const h = await fixture();
    await h.jobs();
    await h.keys("/", "f", "e");
    expect(h.frame()).toContain("h · Agendamentos · 2");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Máquinas · 4/4");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-027
  test("AC-027 the help and the parity table name the key of the panel and of each action, without a clash", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({
      "proxmox backup job list": "h", "proxmox backup job show": "h", "proxmox backup uncovered": "h",
      "create backup job": "n", "update backup job": "i", "remove backup job": "d", "update backup": "i",
    });
    const h = await fixture();
    await h.key("?");
    expect(h.frame()).toMatch(/h +agendamentos/);
    await h.key("ESCAPE");
    await h.jobs();
    await h.key("?");
    for (const row of [/n +criar/, /i +alterar/, /w +desligar/, /d +apagar/]) expect(h.frame()).toMatch(row);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 reference frame · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.jobs();
      await h.see("web-01 (100), banco (101)");
      await h.see("Sem backup agendado");
      // The header carries the clock and the real system: the frame pins what is under it.
      const panels = h.frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/proxmox-jobs-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
});

describe("Changing the backup jobs in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-028
    test(`AC-028 ${width}×${height}: the fields create a job through plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.jobs();
      await h.see("Sem backup agendado");
      await h.key("n");
      expect(h.frame()).toContain("Novo agendamento em casa");
      // The whole form fits: the first field, the last one and the buttons are on the screen.
      for (const part of ["Horário", "Comentário", "Ver o plano", "Enter mostra o plano"]) expect(h.frame()).toContain(part);
      await h.type("mon..fri 03:30");
      expect(h.frame()).toContain("Roda seg a sex às 03:30");
      await h.click("○ nfs");
      // The machines without a scheduled backup come marked.
      expect(h.frame()).toContain("■ proxy (102)");
      expect(h.frame()).toContain("□ web-01 (100)");
      await h.click("□ web-01 (100)");
      expect(h.frame()).toContain("■ web-01 (100)");
      await h.click("○ Quantidade");
      await h.click("Dias");
      await h.type("7");
      await h.click("Semanas");
      await h.type("4");
      expect(h.frame()).toContain("Ver o plano");
      await h.click("Comentário");
      await h.type("madrugada");
      await h.key("RETURN");
      await h.see("Plano · Criar agendamento");
      await h.see("Tecle n de novo");
      expect(h.flat()).toContain("! Os backups que passam da retenção são apagados a cada execução, menos os protegidos.");
      expect(h.frame()).toMatch(/Horário +seg a sex às 03:30/);
      expect(h.flat()).toContain("web-01 (100), proxy (102), fila (200)");
      expect(h.server.writes()).toEqual([]);
      h.server.holdWrites = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Criar agendamento");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Criar agendamento");
      const { id, ...sent } = h.server.body();
      expect(id).toMatch(/^backup-[0-9a-f]{8}-[0-9a-f]{4}$/);
      expect(sent).toEqual({ schedule: "mon..fri 03:30", storage: "nfs", vmid: "100,102,200", mode: "snapshot", compress: "zstd", enabled: "1", "prune-backups": "keep-daily=7,keep-weekly=4", comment: "madrugada" });
      expect(h.frame()).toContain(id!);
      expect(h.frame()).toMatch(/Próxima vez +2026-12-28 02:00 UTC/);
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-backup-job-create"))).toBe(true);
      await h.key("RETURN");
      await h.see("h · Agendamentos · 3");
      // The new job is the selected one.
      await h.see("madrugada");
    });
  }

  // SPECSFY: AC-028
  test("AC-028 every machine with exceptions, a pool and the examples of schedule reach the command", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { server.uncovered = []; } });
    await h.jobs();
    await h.key("n");
    await h.key("ARROW_DOWN");
    expect(h.frame()).toContain("Roda todo dia às 02:00");
    await h.key("ARROW_DOWN");
    expect(h.frame()).toContain("mon..fri 02:00");
    expect(h.frame()).toContain("◉ cofre");
    await h.click("○ Todas");
    expect(h.frame()).toContain("Exceções");
    await h.click("□ banco (101)");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    const text = await h.end();
    expect(text).toContain("O servidor já comprime");
    expect(text).toContain("--all --exclude 101");
    await h.key("k");
    expect(h.frame()).toContain("Ação cancelada");
    // The form comes back as it was left.
    await h.key("n");
    expect(h.frame()).toContain("■ banco (101)");
    await h.click("○ Pool");
    await h.click("Nome do pool");
    await h.type("producao");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar agendamento");
    expect(h.server.body()).toMatchObject({ schedule: "mon..fri 02:00", storage: "cofre", pool: "producao" });
    expect(h.server.body()).not.toHaveProperty("compress");
    expect(h.server.body()).not.toHaveProperty("all");
  });

  // SPECSFY: AC-028
  test("AC-028 a field that is missing or wrong keeps the form open on it, and nothing is asked", async () => {
    const h = await fixture({ width: 80, height: 24, before: (server) => { server.uncovered = []; } });
    await h.jobs();
    await h.key("n");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Diga quando o backup roda.");
    await h.type("daily");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Escolha ao menos uma máquina.");
    // The machines have the focus: space marks, a marks all, n clears.
    await h.key("a");
    expect(h.frame()).toContain("Máquinas · 4/4");
    await h.key("n");
    expect(h.frame()).toContain("Máquinas · 0/4");
    await h.key("ARROW_DOWN");
    await h.key(" ");
    expect(h.frame()).toContain("■ banco (101)");
    await h.click("○ Quantidade");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Preencha ao menos uma quantidade.");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("h · Agendamentos");
    expect(h.server.writes()).toEqual([]);
  });

  for (const height of [24, 30, 41, 42, 51, 52, 60]) {
    // SPECSFY: AC-028
    test(`AC-028 the form fits in ${height} lines with many machines, and the list scrolls to the last one`, async () => {
      const h = await fixture({ width: 80, height, before: (server) => {
        for (let i = 1; i <= 12; i++) server.guests.push({ ...server.guests[0]!, vmid: 300 + i, name: `extra-${i}` });
      } });
      await h.jobs();
      await h.key("n");
      await h.click("○ Quantidade");
      const fits = () => { for (const part of ["Novo agendamento em casa", "Horário", "Ligado", "Ver o plano", "Esc cancela"]) expect(h.frame()).toContain(part); };
      fits();
      await h.click("■ proxy (102)");
      for (let i = 0; i < 6; i++) await h.key(PAGE_DOWN);
      await h.key(" ");
      expect(h.frame()).toContain("■ extra-12 (312)");
      expect(h.frame()).toContain("Máquinas · 2/16");
      expect(h.frame()).toContain("↑");
      fits();
    });
  }

  // SPECSFY: AC-028
  test("AC-028 the schedule Proxmox refuses comes with its whole message", async () => {
    const h = await fixture();
    await h.jobs();
    await h.key("n");
    await h.type("toda lua cheia");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    h.server.refuse = "invalid format - unable to parse calendar event 'toda lua cheia'";
    await h.key("n");
    await h.see("✗ Criar agendamento");
    expect(h.flat()).toContain("unable to parse calendar event 'toda lua cheia'");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-028
    test(`AC-028 ${width}×${height}: changing the schedule sends only the schedule`, async () => {
      const h = await fixture({ width, height });
      await h.jobs();
      await h.key("i");
      expect(h.frame()).toContain(`Alterar ${JOB}`);
      expect(h.frame()).toContain("mon..fri 02:00");
      expect(h.frame()).toContain("noturno");
      expect(h.frame()).toContain("◉ Quantidade");
      // Nothing changed yet: there is no plan to make.
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Nada mudou");
      for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
      await h.type("04:15");
      await h.key("RETURN");
      await h.see("Tecle i de novo");
      expect(h.flat()).toContain("seg a sex às 02:00 → seg a sex às 04:15");
      expect(h.server.writes()).toEqual([]);
      await h.key("i");
      await h.see("✓ Alterar agendamento");
      expect(h.server.writes()).toEqual([`PUT /cluster/backup/${JOB}?${new URLSearchParams({ schedule: "mon..fri 04:15" })}`]);
      await h.key("RETURN");
      await h.see("seg a sex às 04:15");
    });
  }

  // SPECSFY: AC-028
  test("AC-028 taking options out and changing one rule sends just that", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.jobs();
    await h.key("i");
    await h.click("Semanas");
    await h.key("BACKSPACE");
    await h.click("Comentário");
    for (let i = 0; i < 7; i++) await h.key("BACKSPACE");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toContain("7 dias, 4 semanas → 7 dias");
    expect(await h.end()).toContain("--keep-weekly 0 --clear comment");
    await h.key("i");
    await h.see("✓ Alterar agendamento");
    expect(h.server.body()).toEqual({ "prune-backups": "keep-daily=7,keep-weekly=0", delete: "comment" });
  });

  // SPECSFY: AC-028
  test("AC-028 a machine, a storage and a mode the server no longer lists stay in the form", async () => {
    const h = await fixture({ before: (server) => { Object.assign(server.jobs[0]!, { vmid: "100,999", storage: "antigo", compress: undefined }); } });
    await h.jobs();
    await h.key("i");
    expect(h.frame()).toContain("◉ antigo");
    expect(h.frame()).toContain("■ 999");
    expect(h.frame()).toContain("não existe mais");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Nada mudou");
    await h.key("ESCAPE");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-028
  test("AC-028 one key turns the job off and on again, each with its plan", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.jobs();
    await h.key("w");
    await h.see("Tecle w de novo");
    expect(h.frame()).toContain("Plano · Desligar agendamento");
    expect(h.flat()).toContain("! Enquanto o agendamento estiver desligado, as máquinas dele ficam sem este backup automático.");
    expect(await h.end()).toContain(`proxmox backup job update ${JOB} --connection casa --disable --yes`);
    expect(h.server.writes()).toEqual([]);
    await h.key("w");
    await h.see("✓ Desligar agendamento");
    expect(h.server.writes()).toEqual([`PUT /cluster/backup/${JOB}?enabled=0`]);
    await h.key("RETURN");
    await h.see("[w] Ligar");
    await h.key("w");
    await h.see("Tecle w de novo");
    expect(await h.end()).toContain("--enable --yes");
    await h.key("w");
    await h.see("✓ Ligar agendamento");
    expect(h.server.writes()[1]).toBe(`PUT /cluster/backup/${JOB}?enabled=1`);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-028
    test(`AC-028 ${width}×${height}: deleting shows the machines left without the backup and asks for the ID`, async () => {
      const h = await fixture({ width, height });
      await h.jobs();
      await h.key("d");
      await h.see("Digite o ID");
      expect(h.flat()).toContain("! Estas máquinas deixam de ter este backup automático: web-01 (100), banco (101). Os backups já feitos são mantidos.");
      expect(h.joined()).toContain(`DigiteoID${JOB}`);
      await h.type("backup-1a2b");
      await h.key("RETURN");
      expect(h.frame()).toContain("não confere");
      expect(h.server.writes()).toEqual([]);
      await h.type(JOB.slice("backup-1a2b".length));
      await h.key("RETURN");
      await h.see("✓ Apagar agendamento");
      expect(h.server.writes()).toEqual([`DELETE /cluster/backup/${JOB}`]);
      await h.key("RETURN");
      await h.see("h · Agendamentos · 1");
      expect(h.frame()).not.toContain(JOB);
    });
  }

  // SPECSFY: AC-028
  test("AC-028 in a short terminal PgUp and PgDn scroll the plan while the ID is typed", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.jobs();
    await h.key("d");
    await h.see("Digite o ID");
    await h.type("backup-");
    expect(h.frame()).not.toContain("DELETE /cluster");
    for (let i = 0; i < 4 && !h.frame().includes("DELETE /cluster"); i++) await h.key(PAGE_DOWN);
    expect(h.frame()).toContain("DELETE /cluster");
    for (let i = 0; i < 4; i++) await h.key(PAGE_UP);
    await h.type(JOB.slice("backup-".length));
    await h.key("RETURN");
    await h.see("✓ Apagar agendamento");
  });
});

describe("Notes and protection of a backup in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: new notes go alone to the command`, async () => {
      const h = await fixture({ width, height });
      await h.key("o");
      await h.see("[i] Alterar");
      await h.key("i");
      expect(h.frame()).toContain("Alterar backup de web-01 (100)");
      expect(h.frame()).toContain("rotina");
      await h.key("RETURN");
      expect(h.frame()).toContain("✗ Nada mudou");
      await h.type(" semanal");
      await h.key("RETURN");
      await h.see("Tecle i de novo");
      expect(h.flat()).toContain("rotina → rotina semanal");
      // The volume is whole, a scroll away in a short terminal.
      for (let i = 0; i < 4 && !h.joined().includes(FREE); i++) await h.key(PAGE_DOWN);
      expect(h.joined()).toContain(FREE);
      expect(h.server.writes()).toEqual([]);
      await h.key("i");
      await h.see("✓ Alterar backup");
      expect(h.server.writes()).toEqual([`PUT /nodes/pve1/storage/nfs/content/${FREE}?notes=rotina+semanal`]);
      await h.key("RETURN");
      await h.see("rotina semanal");
    });
  }

  // SPECSFY: AC-029
  test("AC-029 protecting takes the simple confirmation", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("o");
    await h.see("[i] Alterar");
    await h.key("i");
    await h.key("TAB");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.frame()).not.toContain("Digite o volume");
    expect(h.flat()).toContain("○ sem proteção → ✓ protegido");
    await h.key("i");
    await h.see("✓ Alterar backup");
    expect(h.server.body()).toEqual({ protected: "1" });
    await h.key("RETURN");
    await h.see(/2026-12-20 03:00 UTC +✓ protegido/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: taking the protection off waits for the whole volume, shown without a cut`, async () => {
      const h = await fixture({ width, height });
      await h.key("o");
      await h.see("[i] Alterar");
      await h.key("j");
      await h.key("i");
      await h.key("TAB");
      expect(h.frame()).toContain("◉ Sim");
      await h.key(" ");
      await h.key("RETURN");
      await h.see("Digite o volume");
      expect(h.joined()).toContain(PROTECTED);
      expect(h.flat()).toContain("! Sem a proteção, este backup pode ser apagado, também pela retenção de um agendamento.");
      await h.type("nfs:backup");
      await h.key("RETURN");
      expect(h.frame()).toContain("não confere com o volume");
      expect(h.server.writes()).toEqual([]);
      await h.type(PROTECTED.slice("nfs:backup".length));
      await h.key("RETURN");
      await h.see("✓ Alterar backup");
      expect(h.server.writes()).toEqual([`PUT /nodes/pve1/storage/nfs/content/${PROTECTED}?protected=0`]);
    });
  }

  // SPECSFY: AC-029
  test("AC-029 the mouse opens the edition, and erasing the notes says so in the plan", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.key("o");
    await h.see("[i] Alterar");
    await h.click("[i] Alterar");
    for (let i = 0; i < 6; i++) await h.key("BACKSPACE");
    await h.click("Ver o plano");
    await h.see("Tecle i de novo");
    expect(h.flat()).toContain("rotina → vazio");
    await h.click("[i] Confirmar");
    await h.see("✓ Alterar backup");
    expect(h.server.body()).toEqual({ notes: "" });
  });

  // SPECSFY: AC-029
  test("AC-029 a protected backup cannot be deleted, and the refusal points to the edition here", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("o");
    await h.see("[d] Apagar");
    await h.key("j");
    await h.key("d");
    await h.see("O plano foi recusado");
    expect(h.flat()).toContain("Tire a proteção em Alterar (tecla i) antes de apagar.");
  });
});
