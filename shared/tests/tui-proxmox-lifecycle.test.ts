/**
 * Snapshots, clone and removal in the Proxmox module of the TUI (spec 0091,
 * FR-010, AC-024 to AC-026): the snapshot panel of the selected guest with
 * its empty and error states, the forms, and each action through plan,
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
/** Heights that fit the snapshots under the detail, without opening the panel. */
const tall = (height: number) => height >= 40;

interface Guest { type: string; name: string; status: string; node: string; template?: number }
interface Snapshot { name: string; description?: string; snaptime?: number; parent?: string; vmstate?: number }

/** Simulated cluster that takes snapshots, clones and deletes. */
function cluster() {
  const guests: Record<number, Guest> = {
    100: { type: "qemu", name: "web-01", status: "running", node: "pve1" },
    101: { type: "qemu", name: "banco", status: "stopped", node: "pve1" },
    102: { type: "lxc", name: "proxy", status: "running", node: "pve1" },
    200: { type: "lxc", name: "cache", status: "running", node: "pve2" },
    9000: { type: "qemu", name: "modelo", status: "stopped", node: "pve1", template: 1 },
  };
  const snapshots: Record<number, Snapshot[]> = {
    100: [
      { name: "limpo", description: "Sistema recém-instalado", snaptime: 1_766_000_000 },
      { name: "antes-upgrade", description: "Antes de trocar a versão do PostgreSQL e do PHP na mesma janela", snaptime: 1_766_400_000, parent: "limpo", vmstate: 1 },
    ],
  };
  const calls: string[] = [];
  const self = {
    guests, snapshots, calls, polls: 0, exitstatus: "OK",
    /** Status and reason of the next answers of the snapshot list. */
    broken: undefined as { status: number; message: string } | undefined,
    hold: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    reply(method: string, path: string, params: Record<string, string>): unknown {
      if (path === "/nodes") return [{ node: "pve1", status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }, { node: "pve2", status: "online", cpu: 0.4, maxcpu: 8, mem: 4 * GB, maxmem: 16 * GB }];
      if (path === "/cluster/nextid") return "103";
      if (path === "/cluster/resources" && params.type === "storage") {
        return ["pve1", "pve2"].flatMap((node) => [
          { storage: "local-lvm", node, plugintype: "lvmthin", content: "images,rootdir", disk: 320 * GB, maxdisk: 400 * GB, status: "available", shared: 0 },
          { storage: "ssd", node, plugintype: "zfspool", content: "images,rootdir", disk: 100 * GB, maxdisk: 400 * GB, status: "available", shared: 0 },
        ]);
      }
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 }));
      if (path.includes("/tasks/")) return self.polls++ < 1 ? { status: "running" } : { status: "stopped", exitstatus: self.exitstatus };
      const m = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)\/(\d+)(?:\/(.+))?$/);
      if (!m) throw new Error(`no route ${method} ${path}`);
      const vmid = Number(m[3]);
      const [area, name, verb] = (m[4] ?? "").split("/");
      const list = (snapshots[vmid] ??= []);
      if (method === "GET") {
        if (area === "status") return { status: guests[vmid]!.status, cpus: 2, cpu: 0.05, mem: 2 * GB, maxmem: 4 * GB, uptime: 3600 };
        if (area === "config") return { ostype: "l26", cores: 2, scsi0: `local-lvm:vm-${vmid}-disk-0,size=32G`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" };
        if (area === "snapshot") return [...list, { name: "current", description: "You are here!" }];
        throw new Error(`no route ${method} ${path}`);
      }
      self.polls = 0;
      if (self.exitstatus === "OK") {
        if (area === "clone") guests[Number(params.newid)] = { type: m[2]!, name: (params.name ?? params.hostname)!, status: "stopped", node: params.target ?? m[1]! };
        else if (area === "snapshot" && verb === "rollback") guests[vmid]!.status = "stopped";
        else if (area === "snapshot" && method === "DELETE") snapshots[vmid] = list.filter((s) => s.name !== name);
        else if (area === "snapshot") list.push({ name: params.snapname!, description: params.description, snaptime: 1_766_600_000, vmstate: Number(params.vmstate ?? 0) });
        else if (method === "DELETE") delete guests[vmid];
      }
      return `UPID:${m[1]}:0001:0002:0003:qm${verb ?? area ?? "destroy"}:${vmid}:root@pam:`;
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      if (self.hold) await self.hold;
      if (self.broken && init.method === "GET" && path.endsWith("/snapshot")) return Response.json({ data: null, message: self.broken.message }, { status: self.broken.status });
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 130, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvl-"));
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
  /** The frame without borders and line breaks, for a text that wraps in a narrow panel: only the panel on the right. */
  const flat = () => frame().split("\n").map((l) => l.split("│").at(-2) ?? "").join(" ").replace(/[\s█▀▄]+/g, " ");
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
  return { ui, server, dir, frame, flat, draw, see, key, type, click, colorOf, hold: () => { paused = new Promise((resolve) => { release = resolve; }); }, release: () => release() };
}

describe("Snapshots in the Proxmox module of the TUI", () => {
  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-024
      test(`AC-024 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: the panel lists name, date and description of each snapshot`, async () => {
        const h = await fixture({ width, height, en, theme });
        // A tall terminal shows them under the detail; in a short one the panel takes its place.
        if (tall(height)) await h.see("limpo");
        else await h.see("[p] Snapshots 2");
        await h.key("p");
        await h.see("p · Snapshots · 2");
        const lines = h.frame().split("\n");
        // Newest first, without the entry of the running state.
        expect(lines.findIndex((l) => l.includes("antes-upgrade"))).toBeLessThan(lines.findIndex((l) => l.includes("limpo ")));
        expect(h.frame()).not.toContain("You are here");
        expect(h.frame()).toContain("2025-12-22 10:40 UTC · Antes de trocar");
        expect(h.frame()).toContain("2025-12-17 19:33 UTC · Sistema");
        expect(h.frame()).toMatch(en ? /antes-upgrade +with memory/ : /antes-upgrade +com memória/);
        expect(h.frame()).toContain(en ? "[n] Create snapshot" : "[n] Criar snapshot");
        expect(h.frame()).toContain(en ? "[b] Go back" : "[b] Voltar");
        expect(lines[height - 1]).toContain(en ? "quit" : "sair");
        expect(lines[height - 1]).toContain("?");
        for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
        expect(h.frame()).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
      });
    }
  }

  // SPECSFY: AC-024
  test("AC-024 the fields create a snapshot through plan, confirmation, progress and result with the UPID", async () => {
    const h = await fixture();
    h.hold();
    await h.key("n");
    expect(h.frame()).toContain("Criar snapshot de web-01 (100)");
    await h.type("antes-php");
    await h.key("TAB");
    await h.type("troca do PHP");
    await h.key("TAB");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("POST /nodes/pve1/qemu/100/snapshot");
    expect(h.frame()).toContain("Plano · Criar snapshot");
    expect(h.frame()).toMatch(/Descrição +troca do PHP/);
    expect(h.frame()).toMatch(/Memória +guardada/);
    expect(h.frame()).toContain("proxmox snapshot create 100 antes-php");
    expect(h.server.writes()).toEqual([]);
    await h.key("n");
    await h.see("UPID:pve1:0001:0002:0003:qmsnapshot:100");
    expect(h.frame()).toContain("Em andamento · Criar snapshot");
    expect(h.frame()).toMatch(/━+ *1\/3/);
    h.release();
    await h.see("✓ Criar snapshot");
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmsnapshot:100");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot?snapname=antes-php&description=troca+do+PHP&vmstate=1"]);
    await h.key("RETURN");
    await h.see("Snapshots · 3");
    expect(h.frame()).toContain("troca do PHP");
    expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-snapshot-create"))).toBe(true);
  });

  // SPECSFY: AC-024
  test("AC-024 a refused name keeps the form open with the reason, and any other key cancels the plan", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.see("[p] Snapshots 2");
    await h.key("n");
    const rename = async (name: string) => { for (let i = 0; i < 14; i++) await h.key("BACKSPACE"); await h.type(name); await h.key("RETURN"); };
    await rename("1-erro");
    expect(h.frame()).toContain("✗ Comece com uma letra");
    await rename("limpo");
    expect(h.frame()).toContain("✗ Já existe um snapshot com este nome");
    await rename("current");
    expect(h.frame()).toContain("✗ Este nome é reservado");
    await rename("novo");
    await h.see("Tecle n de novo");
    await h.key("k");
    expect(h.frame()).toContain("Ação cancelada");
    // The form comes back as it was left.
    await h.key("n");
    expect(h.frame()).toContain("novo");
    await h.key("ESCAPE");
    expect(h.frame()).not.toContain("Criar snapshot de");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-024
  test("AC-024 the memory is asked only for a running VM, and a template takes no snapshot", async () => {
    const h = await fixture();
    for (const [name, asked] of [["web-01", true], ["banco", false], ["proxy", false]] as const) {
      await h.click(name);
      await h.key("n");
      expect(h.frame().includes("Guardar a memória"), name).toBe(asked);
      await h.key("ESCAPE");
    }
    await h.click("modelo");
    await h.see("Um modelo não muda");
    await h.key("n");
    expect(h.frame()).not.toContain("Criar snapshot");
  });

  // SPECSFY: AC-024
  test("AC-024 the mouse opens the panel, picks a snapshot and opens each action", async () => {
    const h = await fixture({ width: 100, height: 30 });
    await h.see("[p] Snapshots 2");
    await h.click("[p] Snapshots");
    await h.see("[b] Voltar");
    await h.click("Sistema recém");
    await h.click("[b] Voltar");
    await h.see("Digite o nome limpo");
    await h.click("[Esc] Cancelar");
    await h.click("[n] Criar snapshot");
    expect(h.frame()).toContain("Criar snapshot de web-01");
    await h.click("○ Sim");
    expect(h.frame()).toContain("◉ Sim");
    await h.click("Cancelar", true);
    expect(h.frame()).not.toContain("Criar snapshot de web-01");
    // Esc leaves the panel, not the module.
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Detalhes · web-01");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-024
  test("AC-024 the parity table names the key of the read and of each action", () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    expect(keys).toMatchObject({ "proxmox snapshot list": "p", "create snapshot": "n", "roll back to snapshot": "b", "remove snapshot": "d", "clone guest": "l", "remove guest": "d" });
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-024
    test(`AC-024 reference frame · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.key("p");
      await h.see("p · Snapshots · 2");
      // The header carries the clock and the real system: the frame pins what is under it.
      const panels = h.frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/proxmox-snapshots-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
});

describe("Going back, deleting and removing in the TUI", () => {
  // SPECSFY: AC-025
  test("AC-025 going back asks for the snapshot name, says what is lost and reports the new state", async () => {
    const h = await fixture();
    await h.key("p");
    await h.see("[b] Voltar");
    await h.key("b");
    await h.see("Digite o nome antes-upgrade");
    expect(h.frame()).toContain('Tudo o que mudou depois de "antes-upgrade" será perdido');
    expect(h.frame()).toContain("POST /nodes/pve1/qemu/100/snapshot/antes-upgrade/rollback");
    await h.type("antes");
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    expect(h.server.writes()).toEqual([]);
    await h.type("-upgrade");
    await h.key("RETURN");
    await h.see("✓ Voltar ao snapshot");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot/antes-upgrade/rollback"]);
    expect(h.frame()).toContain("● ligado → ○ desligado");
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmrollback:100");
  });

  // SPECSFY: AC-025
  test("AC-025 deleting a snapshot asks for its name, and it leaves the list", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.see("[p] Snapshots 2");
    await h.key("p");
    await h.key("j");
    await h.key("d");
    await h.see("Digite o nome limpo");
    // A text that wraps goes on under the text, not under its symbol.
    expect(h.frame()).toMatch(/│   recuperado\./);
    expect(h.flat()).toContain('O snapshot "limpo" não pode ser recuperado');
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    expect(h.server.writes()).toEqual([]);
    await h.type("limpo");
    await h.key("RETURN");
    await h.see("✓ Apagar snapshot");
    expect(h.server.writes()).toEqual(["DELETE /nodes/pve1/qemu/100/snapshot/limpo"]);
    await h.key("RETURN");
    await h.see("p · Snapshots · 1");
    expect(h.frame()).not.toContain("Sistema recém");
  });

  // SPECSFY: AC-025
  test("AC-025 in a short terminal the disks are reached with PgDn while the ID is typed", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.click("banco");
    await h.key("d");
    await h.see("Digite o ID 101");
    await h.type("10");
    expect(h.frame()).not.toContain("vm-101-disk-0");
    h.ui.mockInput.pressKey("\x1b[6~");
    await h.see("vm-101-disk-");
    h.ui.mockInput.pressKey("\x1b[5~");
    await h.see("Digite o ID 101");
    // What was typed is still there.
    await h.type("1");
    await h.key("RETURN");
    await h.see("✓ Remover");
  });

  test("AC-025 removing a guest asks for the ID, shows its disks and can clean what refers to it", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.click("banco");
    await h.key("d");
    await h.see("Digite o ID 101");
    expect(h.frame()).toContain("discos são apagados. Não há como desfazer");
    expect(h.frame()).toContain("local-lvm:vm-101-disk-0");
    await h.type("100");
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("101");
    // The option changes the command and keeps what was typed.
    expect(h.frame()).toContain("□ Limpar também");
    await h.key("TAB");
    expect(h.frame()).toContain("■ Limpar também");
    expect(h.frame()).toContain("--purge");
    expect(h.server.writes()).toEqual([]);
    await h.key("RETURN");
    await h.see("✓ Remover");
    expect(h.server.writes()).toEqual(["DELETE /nodes/pve1/qemu/101?purge=1&destroy-unreferenced-disks=1"]);
    await h.key("RETURN");
    await h.see("Máquinas · 4/4");
    expect(h.frame()).not.toContain("banco");
  });

  // SPECSFY: AC-025
  test("AC-025 a guest that is on is refused, with the guidance to shut it down first", async () => {
    const h = await fixture();
    await h.key("d");
    await h.see("O plano foi recusado");
    expect(h.frame()).toContain("Esta máquina não está desligada");
    expect(h.frame()).toContain("Desligue");
    expect(h.frame()).not.toContain("Digite o ID");
    await h.key("d");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-025
  test("AC-025 in English the loss is the sentence of the plan, and a failed task keeps its UPID", async () => {
    const h = await fixture({ en: true, before: (server) => { server.exitstatus = "snapshot is locked"; } });
    await h.key("p");
    await h.see("[b] Go back");
    await h.key("b");
    await h.see('Everything that changed after "antes-upgrade" will be lost.');
    await h.type("antes-upgrade");
    await h.key("RETURN");
    await h.see("✗ Go back to snapshot");
    expect(h.frame()).toContain("snapshot is locked");
    expect(h.frame()).toContain("UPID:pve1");
  });
});

describe("Clone and states in the TUI", () => {
  // SPECSFY: AC-026
  test("AC-026 a template becomes a linked clone with the next free ID, and the new guest is in the result", async () => {
    const h = await fixture();
    await h.click("modelo");
    await h.key("l");
    await h.see("Clonar modelo (9000)");
    await h.see(/ID +103/);
    expect(h.frame()).toContain("◉ Ligado ao modelo");
    await h.type("web-02");
    await h.key("RETURN");
    await h.see("POST /nodes/pve1/qemu/9000/clone");
    expect(h.frame()).toContain("Plano · Clonar");
    expect(h.frame()).toMatch(/Máquina nova +VM 103 · web-02/);
    expect(h.server.writes()).toEqual([]);
    await h.key("l");
    await h.see("✓ Clonar");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/9000/clone?newid=103&name=web-02&full=0"]);
    expect(h.frame()).toMatch(/Máquina nova +VM 103 · web-02 · pve1/);
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmclone:9000");
    // On the way back the new guest is the selected one.
    await h.key("RETURN");
    await h.see("Detalhes · web-02");
  });

  // SPECSFY: AC-026
  test("AC-026 a full clone takes the node and the storage, and a used ID or a bad name stays in the form", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.key("l");
    await h.see(/ID +103/);
    await h.type("nome errado");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ Use letras, números");
    for (let i = 0; i < 11; i++) await h.key("BACKSPACE");
    await h.type("copia");
    await h.key("TAB");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("102");
    await h.key("RETURN");
    expect(h.frame()).toContain("✗ O ID 102 já está em uso");
    await h.key("BACKSPACE");
    await h.type("9");
    // A guest that is not a template has only the full clone: the next fields are the node and the storage.
    expect(h.frame()).toContain("só existe a partir de um modelo");
    await h.key("TAB");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("ARROW_RIGHT");
    await h.key("RETURN");
    await h.see("Tecle l de novo");
    await h.key("l");
    await h.see("✓ Clonar");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/clone?newid=109&name=copia&full=1&target=pve2&storage=ssd"]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: a guest without a snapshot shows the empty state with the key that creates one`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.snapshots[100] = []; } });
      await h.key("p");
      await h.see("○ Nenhum snapshot ainda");
      expect(h.frame()).toContain("[n] Criar snapshot");
      expect(h.frame()).not.toContain("[b] Voltar");
      expect(h.frame().split("\n")[height - 1]).toMatch(/ n +criar/);
    });

    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: a server error shows symbol, color and word, with the reason Proxmox gave`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.broken = { status: 500, message: "storage ssd is not available" }; } });
      await h.key("p");
      await h.see("O Proxmox respondeu com erro");
      expect(h.frame()).toContain("✗ com erro");
      for (const part of ["✗", "com erro"]) expect(h.colorOf(part)).toBe(String(themes.night.error).toLowerCase());
      expect(h.flat()).toContain("storage ssd is not available");
      // The guest itself was read: only the panel fails, and u reads again.
      h.server.broken = undefined;
      await h.key("u");
      await h.see("p · Snapshots · 2");
    });
  }

  // SPECSFY: AC-026
  test("AC-026 while the server answers the panel says what it reads", async () => {
    let free = () => {};
    const h = await fixture();
    await h.see("Snapshots · 2");
    h.server.hold = new Promise((resolve) => { free = resolve; });
    await h.click("banco");
    expect(h.frame()).toContain("… Lendo os snapshots");
    free();
    h.server.hold = undefined;
    await h.see("○ Nenhum snapshot ainda");
  });
});
