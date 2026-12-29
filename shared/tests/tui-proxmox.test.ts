/**
 * Proxmox module of the TUI (spec 0090, FR-015, AC-020, AC-028 and AC-029):
 * summary with a meter per node, guests grouped by node, filter, power
 * actions through plan, confirmation, progress and result, and the
 * connections added, tested and removed.
 *
 * The server is a fake `fetch`, the database and the vault live in a
 * temporary folder: no test reaches a network, a Proxmox server or `pvesh`.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { selectEdition, withEdition, type EditionId } from "../core/app/edition";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { initialTabValues } from "../core/config/settings";
import { availableScreens, screens } from "../core/tui/screens/index";
import type { Screen } from "../core/tui/screen";
import { themes, type ThemeMode } from "../core/tui/theme";
import { parityRows } from "../parity";
import { addConnection, listConnections, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { bentoFor, cardTitle } from "../tui/home";
import { resetTuiLanguage, TEXT_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { readFrame } from "./tui-frame.ts";

// Loaded at run time so a missing module fails an assertion, not the import.
const screen = (await import("../tui/proxmox.ts").catch(() => ({}))) as { createProxmoxScreen?: () => Screen };
const data = (await import("../tui/proxmox-data.ts").catch(() => ({}))) as { proxmoxTuiDeps?: ProxmoxDeps };

const SECRET = "11111111-2222-3333-4444-555555555555";
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [130, 40], [200, 60]] as const;

interface Guest { type: string; name: string; status: string; node: string; tags?: string; template?: number; lock?: string }

/** Simulated cluster of three nodes, one of them offline. */
function cluster() {
  const guests: Record<number, Guest> = {
    100: { type: "qemu", name: "web-01", status: "running", node: "pve1", tags: "prod" },
    101: { type: "qemu", name: "banco", status: "stopped", node: "pve1", tags: "prod;sql" },
    102: { type: "lxc", name: "proxy", status: "running", node: "pve1", tags: "website" },
    110: { type: "qemu", name: "modelo", status: "stopped", node: "pve1", template: 1 },
    200: { type: "lxc", name: "cache", status: "running", node: "pve2" },
    201: { type: "qemu", name: "homologa", status: "paused", node: "pve2" },
    300: { type: "qemu", name: "arquivo", status: "running", node: "pve3" },
  };
  const calls: string[] = [];
  const self = {
    guests, calls, polls: 0, exitstatus: "OK", status: 200, down: false,
    hold: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => c.startsWith("POST")),
    reply(method: string, path: string, type: string | null): unknown {
      const use = { cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB, uptime: 90_000 };
      if (path === "/version") return { version: "8.2.4", release: "8.2" };
      if (path === "/nodes") return [{ node: "pve1", status: "online", ...use }, { node: "pve2", status: "online", ...use, cpu: 0.91, mem: 4 * GB }, { node: "pve3", status: "offline" }];
      if (path === "/cluster/resources" && type === "storage") {
        return [
          { storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images,rootdir", disk: 320 * GB, maxdisk: 400 * GB, status: "available", shared: 0 },
          { storage: "nfs", node: "pve1", plugintype: "nfs", content: "backup,iso", disk: 200 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
          { storage: "nfs", node: "pve2", plugintype: "nfs", content: "backup,iso", disk: 200 * GB, maxdisk: 1000 * GB, status: "available", shared: 1 },
        ];
      }
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 }));
      // The panel of spec 0091 reads them with the detail; its own cases are in tui-proxmox-lifecycle.test.ts.
      if (/\/(?:qemu|lxc)\/\d+\/snapshot$/.test(path)) return [{ name: "current" }];
      // And the one of spec 0092 reads the backups; its own cases are in tui-proxmox-backups.test.ts.
      if (/\/storage\/nfs\/content$/.test(path)) return [];
      const m = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/(status\/\w+|config)$/);
      if (m) {
        const guest = guests[Number(m[1])]!;
        if (m[2] === "config") return { ostype: guest.type === "lxc" ? "debian" : "l26", cores: 2, onboot: 1, scsi0: "local-lvm:vm-disk-0,size=32G", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0,tag=20" };
        if (method === "GET") return { status: guest.status === "paused" ? "running" : guest.status, qmpstatus: guest.status, cpus: 2, cpu: 0.05, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 };
        const action = m[2]!.slice("status/".length);
        const end = ({ start: "running", resume: "running", reboot: "running", shutdown: "stopped", stop: "stopped", suspend: "paused" } as Record<string, string>)[action]!;
        if (self.exitstatus === "OK") guest.status = end;
        self.polls = 0;
        return `UPID:${guest.node}:0001:0002:0003:qm${action}:${m[1]}:root@pam:`;
      }
      if (path.includes("/tasks/")) return self.polls++ < 1 ? { status: "running" } : { status: "stopped", exitstatus: self.exitstatus };
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      calls.push(`${init.method} ${path}`);
      if (self.hold) await self.hold;
      if (self.down || at.hostname === "fora.casa") throw Object.assign(new Error("refused"), { code: "ConnectionRefused" });
      if (self.status !== 200) return new Response("", { status: self.status });
      return Response.json({ data: self.reply(init.method, path, at.searchParams.get("type")) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup {
  width?: number;
  height?: number;
  en?: boolean;
  theme?: ThemeMode;
  tab?: string;
  edition?: EditionId;
  connections?: Array<{ name: string; url?: string; insecure?: boolean }>;
  before?: (server: ReturnType<typeof cluster>) => void;
}

async function fixture({ width = 100, height = 30, en = false, theme = "night", tab = "proxmox", edition, connections = [{ name: "casa" }], before }: Setup = {}) {
  expect(data.proxmoxTuiDeps, "shared/tui/proxmox-data.ts").toBeDefined();
  expect(withEdition(edition ?? "linux", () => availableScreens().map((s) => s.id))).toContain("proxmox");
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pve-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  if (edition) selectEdition(edition);
  const db = openServiceDb({ path: join(dir, "service.db") });
  const server = cluster();
  before?.(server);
  // The pause of the task follow-up stays held until the test releases it.
  let release = () => {};
  let paused: Promise<void> = Promise.resolve();
  const deps: ProxmoxDeps = { db, fetch: server.fetch as never, which: () => false, now: () => new Date("2026-12-25T12:00:00.000Z"), clock: () => 0, sleep: () => paused };
  for (const c of connections) addConnection({ url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: SECRET, ...c }, deps);
  const holder = data.proxmoxTuiDeps!;
  Object.assign(holder, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = screen.createProxmoxScreen!();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: tab }, themes[theme]);
  cleanup.push(async () => {
    release();
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const key of Object.keys(holder)) delete holder[key as keyof ProxmoxDeps];
    db.close();
    if (edition) selectEdition("linux");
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
  const key = async (name: string, shift = false) => { ui.mockInput.pressKey(name, shift ? { shift } : undefined); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string, last = false) => {
    const lines = frame().split("\n");
    const y = last ? lines.findLastIndex((line) => line.includes(text)) : lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + 1, y);
    await draw();
  };
  await draw();
  return {
    ui, server, dir, frame, draw, see, key, type, click, deps,
    hold: () => { paused = new Promise((resolve) => { release = resolve; }); },
    release: () => release(),
  };
}

/** Every text SetupVibe wrote in the temporary home. */
function written(dir: string): string {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
}

describe("Proxmox module of the TUI", () => {
  // SPECSFY: AC-020
  test("AC-020 the screen exists only in the editions with the capability, after QEMU and before Docker", () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as const) {
      const ids = withEdition(id, () => availableScreens().map((s) => s.id));
      expect(ids.slice(-5), id).toEqual(["proxmox", "ansible", "machines", "docker", "service"]);
      expect(ids[ids.indexOf("proxmox") - 1], id).toBe(id === "omarchy" ? "qemu" : "about");
      expect(initialTabValues(id), id).toContain("proxmox");
      expect(parityRows(id).find((row) => row.tui === "proxmox")?.owner, id).toBeUndefined();
      expect(withEdition(id, () => bentoFor(availableScreens())).flat().map((cell) => cell.id), id).toContain("proxmox");
    }
    for (const id of ["macos", "windows", "wsl"] as const) {
      expect(withEdition(id, () => availableScreens().map((s) => s.id)), id).not.toContain("proxmox");
      expect(withEdition(id, () => bentoFor(availableScreens())).flat().map((cell) => cell.id), id).not.toContain("proxmox");
    }
  });

  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-020
      test(`AC-020 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: meters per node, totals and guests grouped by node`, async () => {
        const h = await fixture({ width, height, en, theme });
        await h.see("local-lvm:vm-disk-0");
        const lines = h.frame().split("\n");
        expect(lines[0]).toContain("SetupVibe");
        // One line per node, with both meters; a CPU at 91% and a memory at 63%.
        expect(lines.find((l) => /pve1 .*CPU .*━+ *24%.*63%/.test(l))).toBeDefined();
        expect(lines.find((l) => /pve2 .*CPU .*━+ *91%.*25%/.test(l))).toBeDefined();
        expect(lines.find((l) => /pve3 .*✗ offline/.test(l))).toBeDefined();
        // Running over total: templates and the guests of an offline node count in the total only.
        expect(h.frame()).toMatch(/VMs?.* 1\/5/);
        expect(h.frame()).toMatch(en ? /Containers.* 2\/2/ : /Containers.* 2\/2/);
        expect(h.frame()).toMatch(/local-lvm.*━+.*80%/);
        expect(h.frame()).toContain("pve1 · 2/4");
        expect(h.frame()).toContain("web-01");
        expect(h.frame()).toContain(en ? "● running" : "● ligado");
        expect(lines[height - 1]).toContain(en ? "quit" : "sair");
        expect(lines[height - 1]).toContain("?");
        for (const key of TEXT_KEYS) if (key.startsWith("px.")) expect(h.frame()).not.toContain(key);
        expect(h.frame()).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
        expect(h.frame()).not.toContain(SECRET);
      });
    }
  }

  // SPECSFY: AC-020
  test("AC-020 an action goes through plan, confirmation, live progress and result with the UPID and the new state", async () => {
    const h = await fixture({ width: 130, height: 40 });
    h.hold();
    await h.see("local-lvm:vm-disk-0");
    await h.key("s");
    await h.see("POST /nodes/pve1/qemu/100/status/shutdown");
    expect(h.frame()).toContain("Plano · Desligar");
    expect(h.frame()).toContain("proxmox guest shutdown 100 --connection casa");
    expect(h.server.writes()).toEqual([]);
    // Any other key cancels, and says so.
    await h.key("k");
    expect(h.frame()).toContain("Ação cancelada");
    expect(h.server.writes()).toEqual([]);
    await h.key("s");
    await h.see("POST /nodes/pve1/qemu/100/status/shutdown");
    await h.key("s");
    await h.see("UPID:pve1:0001:0002:0003:qmshutdown:100");
    expect(h.frame()).toContain("Em andamento · Desligar");
    expect(h.frame()).toMatch(/━+ *1\/3/);
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/status/shutdown"]);
    // The interface goes on: another module opens while the task runs, and the progress is there on the way back.
    await h.key("ESCAPE");
    await h.key("8");
    await h.see("Em andamento · Desligar");
    h.release();
    await h.see("Resultado · Desligar");
    expect(h.frame()).toContain("✓ Desligar");
    expect(h.frame()).toContain("● ligado → ○ desligado");
    expect(h.frame()).toContain("UPID:pve1:0001:0002:0003:qmshutdown:100");
    expect(h.frame()).toMatch(/Tarefa.*OK/);
    await h.key("RETURN");
    await h.see("pve1 · 1/4");
    expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-guest-shutdown"))).toBe(true);
  });

  // SPECSFY: AC-020
  test("AC-020 force stop asks for the vmid, and a failed task keeps its UPID on the screen", async () => {
    const h = await fixture({ before: (server) => { server.exitstatus = "VM is locked (backup)"; } });
    await h.see("local-lvm:vm-disk-0");
    await h.key("x");
    await h.see("Digite o ID 100");
    await h.type("101");
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    expect(h.server.writes()).toEqual([]);
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("100");
    await h.key("RETURN");
    await h.see("✗ Parar à força");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/100/status/stop"]);
    expect(h.frame()).toContain("VM is locked (backup)");
    expect(h.frame()).toContain("UPID:pve1");
  });

  // SPECSFY: AC-020
  test("AC-020 only the actions of the state answer: a stopped VM starts, a template and an offline node take none", async () => {
    const h = await fixture({ width: 130, height: 40 });
    await h.see("local-lvm:vm-disk-0");
    await h.click("banco");
    expect(h.frame()).toContain("[S] Ligar");
    expect(h.frame()).not.toContain("[s] Desligar");
    await h.key("s");
    expect(h.frame()).not.toContain("Plano");
    await h.key("s", true);
    await h.see("POST /nodes/pve1/qemu/101/status/start");
    // The button confirms like the key.
    await h.click("[S] Confirmar");
    await h.see("○ desligado → ● ligado");
    await h.key("RETURN");
    await h.see("modelo");
    await h.click("modelo");
    await h.see("não tem ações de energia");
    await h.click("arquivo");
    await h.see("não informa o estado");
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/qemu/101/status/start"]);
  });

  // SPECSFY: AC-020
  test("AC-020 the plan of an action that Proxmox already did changes nothing", async () => {
    const h = await fixture();
    await h.see("local-lvm:vm-disk-0");
    h.server.guests[100]!.status = "stopped";
    await h.key("s");
    await h.see("nada a fazer");
    await h.key("s");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 the Home has the Proxmox card with the live summary and opens the module", async () => {
    const h = await fixture({ tab: "overview", width: 130, height: 40 });
    await h.see("8 Proxmox");
    await h.see("3/7");
    expect(h.frame()).toContain("✓ casa");
    await h.click("8 Proxmox");
    await h.see("pve1 · 2/4");
    // The Home is one instance for the process and keeps the clicked card: back to the first one for the suites that run next.
    await h.key("ESCAPE");
    for (let i = 0; i < 4; i++) await h.key("k");
    for (let i = 0; i < 6; i++) await h.key("h");
  });

  // SPECSFY: AC-020
  test("AC-020 the Home without a server invites to add one, and shows a server that failed", async () => {
    const none = await fixture({ tab: "overview", connections: [], width: 130, height: 40 });
    await none.see("Nenhum servidor");
    await cleanup.pop()!();
    const failed = await fixture({ tab: "overview", width: 130, height: 40, before: (server) => { server.down = true; } });
    await failed.see("✗ casa");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-020
    test(`AC-020 Omarchy ${width}×${height}: the eleven cards fit, and no two share a number`, async () => {
      const h = await fixture({ tab: "overview", edition: "omarchy", width, height });
      await h.see("Docker");
      const titles = withEdition("omarchy", () => availableScreens().map((s) => s.title.slice(0, 4)));
      for (const title of titles) expect(h.frame()).toContain(title);
      expect(h.frame()).not.toMatch(/ 1 Servi/);
      expect(h.frame().split("\n")[height - 1]).toContain("sair");
    });
  }

  // SPECSFY: AC-020
  test("AC-020 a card past the tenth module has a title without a number", () => {
    expect(cardTitle("◎", undefined, "Serviço", 30)).toBe(" ◎  Serviço ");
    expect(cardTitle("◎", 0, "Serviço", 30)).toBe(" ◎  0 Serviço ");
  });

  // SPECSFY: AC-028
  test("AC-028 the fields add a connection, the secret stays hidden, Test shows the version and Remove asks for the name", async () => {
    const h = await fixture({ connections: [], width: 130, height: 40 });
    await h.see("Nenhum servidor Proxmox");
    await h.key("a");
    expect(h.frame()).toContain("Adicionar servidor");
    // Mode first: the network is the default.
    await h.key("TAB");
    await h.type("casa");
    await h.key("TAB");
    await h.type("https://pve.casa:8006");
    await h.key("TAB");
    await h.type("root@pam!setupvibe");
    await h.key("TAB");
    await h.type(SECRET);
    expect(h.frame()).not.toContain(SECRET.slice(0, 8));
    expect(h.frame()).toContain("•".repeat(SECRET.length));
    await h.key("RETURN");
    await h.see("✓ conectado");
    expect(h.frame()).toContain("casa");
    expect(listConnections(h.deps).map((c) => c.name)).toEqual(["casa"]);
    await h.see("local-lvm:vm-disk-0");

    await h.key("c");
    await h.key("t");
    await h.see("8.2.4");
    expect(h.frame()).toContain("✓ Testar");
    await h.key("RETURN");

    await h.key("x");
    await h.see("Digite o nome casa");
    expect(h.frame()).toContain("ficam intactos");
    await h.type("cas");
    await h.key("RETURN");
    expect(h.frame()).toContain("não confere");
    expect(listConnections(h.deps)).toHaveLength(1);
    await h.type("a");
    await h.key("RETURN");
    await h.see("Nenhum servidor Proxmox");
    expect(listConnections(h.deps)).toEqual([]);
    expect(h.server.writes()).toEqual([]);
    expect(written(h.dir)).not.toContain(SECRET);
  });

  // SPECSFY: AC-028
  test("AC-028 a refused field keeps the form open with the reason, and Esc adds nothing", async () => {
    const h = await fixture();
    await h.see("local-lvm:vm-disk-0");
    await h.key("a");
    await h.key("TAB");
    await h.type("casa");
    await h.key("TAB");
    await h.type("http://pve");
    await h.key("RETURN");
    expect(h.frame()).toContain("https://");
    expect(h.frame()).toContain("Adicionar servidor");
    for (let i = 0; i < 10; i++) await h.key("BACKSPACE");
    await h.type("https://pve");
    await h.key("TAB");
    await h.type("root@pam!setupvibe");
    await h.key("TAB");
    // A pasted secret is hidden too, and Backspace takes one character.
    await h.ui.mockInput.pasteBracketedText(SECRET + "9");
    await h.draw();
    expect(h.frame()).toContain("•".repeat(37));
    await h.key("BACKSPACE");
    await h.key("RETURN");
    expect(h.frame()).toContain("Já existe um servidor com este nome");
    await h.key("ESCAPE");
    expect(h.frame()).not.toContain("Segredo do token");
    expect(listConnections(h.deps)).toHaveLength(1);
    expect(written(h.dir)).not.toContain(SECRET);
  });

  // SPECSFY: AC-028
  test("AC-028 the local mode asks only for the name and says when this machine is not a node", async () => {
    const h = await fixture({ connections: [], width: 80, height: 24 });
    await h.key("a");
    expect(h.frame()).toContain("Segredo do token");
    await h.key(" ");
    expect(h.frame()).not.toContain("Segredo do token");
    await h.key("TAB");
    await h.type("no");
    await h.key("RETURN");
    expect(h.frame()).toContain("pvesh");
    expect(listConnections(h.deps)).toEqual([]);
  });

  // SPECSFY: AC-028
  test("AC-028 a connection without the TLS check carries the warning, and the mouse adds, tests and focuses", async () => {
    const h = await fixture({ connections: [{ name: "casa", insecure: true }], width: 130, height: 40 });
    await h.see("local-lvm:vm-disk-0");
    expect(h.frame()).toContain("! TLS sem verificação");
    await h.click("casa");
    await h.see("[t] Testar");
    expect(h.frame()).toContain("O certificado deste servidor não é verificado");
    await h.click("[t] Testar");
    await h.see("✓ Testar");
    await h.key("RETURN");
    await h.click("[a] Adicionar");
    expect(h.frame()).toContain("Segredo do token");
    await h.click("Cancelar", true);
    expect(h.frame()).not.toContain("Segredo do token");
  });

  // SPECSFY: AC-029
  test("AC-029 the text filter keeps only the matches in name, vmid or tags, as it is typed", async () => {
    const h = await fixture({ width: 130, height: 40 });
    await h.see("local-lvm:vm-disk-0");
    await h.key("/");
    await h.type("web");
    // web-01 by name and proxy by the tag website.
    expect(h.frame()).toContain("2/7 · /web");
    expect(h.frame()).toContain("web-01");
    expect(h.frame()).toContain("proxy");
    for (const name of ["banco", "cache", "homologa", "arquivo"]) expect(h.frame()).not.toContain(name);
    await h.key("RETURN");
    expect(h.frame()).toContain("2/7 · /web");
    await h.key("/");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("201");
    expect(h.frame()).toContain("homologa");
    expect(h.frame()).toContain("1/7 · /201");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("zzz");
    expect(h.frame()).toContain("Nada corresponde");
    // Esc clears the filter.
    await h.key("ESCAPE");
    expect(h.frame()).toContain("7/7");
  });

  // SPECSFY: AC-029
  test("AC-029 f filters by type and e by state", async () => {
    const h = await fixture({ width: 130, height: 40 });
    await h.see("local-lvm:vm-disk-0");
    await h.key("f");
    expect(h.frame()).toContain("5/7 · VM");
    expect(h.frame()).not.toContain("proxy");
    await h.key("f");
    expect(h.frame()).toContain("2/7 · Container");
    await h.key("f");
    await h.key("e");
    expect(h.frame()).toContain("3/7 · ligado");
    expect(h.frame()).not.toContain("banco");
    await h.key("e");
    expect(h.frame()).toContain("2/7 · desligado");
  });

  // SPECSFY: AC-029
  test("AC-029 without a connection the screen shows the empty state with the key that adds a server", async () => {
    for (const [width, height] of SIZES) {
      const h = await fixture({ connections: [], width, height });
      await h.see("Nenhum servidor Proxmox");
      expect(h.frame()).toContain("[a] Adicionar servidor");
      expect(h.frame().split("\n")[height - 1]).toMatch(/ a +adicionar/);
      await cleanup.pop()!();
    }
  });

  // SPECSFY: AC-029
  test("AC-029 a failed connection shows symbol, color and word, the cause and the way out, and the others keep their data", async () => {
    const h = await fixture({ connections: [{ name: "casa" }, { name: "fora", url: "https://fora.casa" }], width: 130, height: 40 });
    await h.see("✗ com erro");
    await h.see("casa · pve1 · 2/4");
    const span = h.ui.captureSpans().lines.flatMap((line) => line.spans).find((s) => s.text.includes("✗ com erro"))!;
    const [r, g, b] = span.fg.toInts();
    expect(`#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}`).toBe(String(themes.night.error).toLowerCase());
    await h.click("fora.casa");
    await h.see("não respondeu neste endereço");
    expect(h.frame()).toContain("Veja se ele está ligado");
  });

  // SPECSFY: AC-029
  test("AC-029 while the servers answer the screen says what it reads, and a refused token names the fix", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => { server.hold = new Promise((resolve) => { free = resolve; }); server.status = 401; } });
    expect(h.frame()).toContain("Lendo os servidores");
    expect(h.frame()).toContain("… lendo");
    free();
    await h.see("✗ com erro");
    await h.see("recusou o token");
  });

  // SPECSFY: AC-029
  test("AC-029 a node that is offline keeps its heading and its guests without a state", async () => {
    const h = await fixture({ width: 130, height: 60 });
    await h.see("local-lvm:vm-disk-0");
    expect(h.frame()).toMatch(/pve3 · ✗ offline/);
    expect(h.frame()).toMatch(/arquivo +\? sem leitura/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-020
    test(`AC-020 reference frame · ${width}×${height}`, async () => {
      const h = await fixture({ width, height, connections: [{ name: "casa", insecure: true }] });
      await h.see("local-lvm:vm-disk-0");
      // The header carries the clock and the real system: the frame pins what is under it.
      const panels = h.frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/proxmox-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
});
