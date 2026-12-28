/**
 * Text console of a guest and shell of a node in the Proxmox module of the TUI
 * (spec 0098, FR-007, AC-019 to AC-021): the notice before the session, the
 * terminal that is given away and taken back, and what is said when there is
 * no text console.
 *
 * The server is a fake `fetch` (or a fake `pvesh`), and the session is a fake
 * launcher or the real one over a fake socket and terminal. The database and
 * the vault live in a temporary folder. No test reaches a network, a Proxmox
 * server or `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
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
import { ProxmoxError } from "../proxmox/transport";
import { openServiceDb } from "../service/db";
import { hasText, resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const PAGE_DOWN = "\x1b[6~";
// Evident fakes: neither may appear anywhere.
const TICKET = "PVEVNC:falso-123";
const SECRET = "test-secret-0000";

/** Simulated cluster: a VM with a serial port, one without it, a template, a stopped VM and a container; the second node is offline. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, status = "running", extra = {}) => ({ vmid, type, name, node: "pve1", status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: status === "running" ? 3600 : 0, ...extra });
  const self = {
    calls,
    nodes: [["pve1", "online"]] as Array<[string, string]>,
    /** Node that answers a local connection, and the address of each one. */
    here: "pve1",
    ip: "192.0.2.10" as string | undefined,
    guests: [guest(100, "qemu", "web-01"), guest(110, "qemu", "grafica"), guest(120, "qemu", "modelo", "stopped", { template: 1 }), guest(130, "qemu", "parada", "stopped"), guest(200, "lxc", "cache")] as Array<Record<string, any>>,
    configs: {
      100: { name: "web-01", ostype: "l26", cores: 2, memory: 4096, serial0: "socket", scsi0: "local-lvm:vm-100-disk-0,size=32G", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" },
      110: { name: "grafica", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:vm-110-disk-0,size=32G", net0: "virtio=BC:24:11:00:00:03,bridge=vmbr0" },
      120: { name: "modelo", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:base-120-disk-0,size=32G" },
      130: { name: "parada", ostype: "l26", cores: 2, memory: 2048, serial0: "socket", scsi0: "local-lvm:vm-130-disk-0,size=32G" },
      200: { hostname: "cache", ostype: "debian", cores: 1, memory: 512, rootfs: "local-lvm:vm-200-disk-0,size=8G", net0: "name=eth0,bridge=vmbr0" },
    } as Record<string, Record<string, any>>,
    broken: undefined as { status: number; message: string } | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    reply(method: string, path: string, params: Record<string, string>): unknown {
      if (path === "/nodes") return self.nodes.map(([node, status]) => (status === "online" ? { node, status, cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB } : { node, status }));
      if (path === "/cluster/status") return self.nodes.map(([name, status]) => ({ type: "node", name, id: `node/${name}`, ip: self.ip, local: name === self.here ? 1 : 0, online: status === "online" ? 1 : 0 }));
      if (path === "/cluster/resources" && params.type === "storage") return [{ storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images,rootdir", disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }];
      if (path === "/cluster/resources") return self.guests;
      if (path.endsWith("/termproxy")) return { port: 5901, ticket: TICKET, user: "root@pam!setupvibe", upid: "UPID:pve1:1:2:3:vncproxy:200:root@pam:" };
      if (path.includes("/storage/")) return [];
      const [, vmid = "", what] = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      if (what === "status/current") return { ...self.guests.find((g) => String(g.vmid) === vmid), cpus: 2 };
      if (what === "snapshot") return [{ name: "current" }];
      if (what === "config") return self.configs[vmid]!;
      if (what === "cloudinit") return [];
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      if (self.broken && path.endsWith("/config")) return Response.json({ data: null, message: self.broken.message }, { status: self.broken.status });
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
    /** `pvesh get <path> [--type x] ...` of a local connection. */
    pvesh: async (argv: string[]) => {
      const at = argv.indexOf("get");
      const path = argv[at + 1]!;
      calls.push(`GET ${path}`);
      const type = argv.indexOf("--type");
      return { code: 0, stdout: JSON.stringify(self.reply("GET", path, type < 0 ? {} : { type: argv[type + 1]! })), stderr: "" };
    },
  };
  return self;
}

/** What the launcher receives, and how a session ends. */
interface Target { kind: "guest" | "node"; connection?: string; node?: string; row?: { vmid: number; connection: string } }
interface End { ended: string; message?: string; exitCode?: number }

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; local?: boolean; before?: (server: ReturnType<typeof cluster>) => void; end?: () => Promise<End>; deps?: Record<string, unknown>; real?: boolean }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before, end = async () => ({ ended: "escape" }), deps: extra = {}, real = false }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvt-"));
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
  /** What happened to the terminal, in order. */
  const events: string[] = [];
  const opened: string[] = [];
  const openConsole = async (target: Target) => {
    const name = target.kind === "guest" ? `guest ${target.row!.connection}/${target.row!.vmid}` : `node ${target.connection}/${target.node}`;
    opened.push(name);
    events.push(name);
    return end();
  };
  const deps = { db, fetch: server.fetch as never, run: server.pvesh as never, isRoot: () => true, which: () => local, now: () => new Date("2026-12-26T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection(local ? { name: "casa", local: true } : { name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: SECRET }, deps);
  Object.assign(proxmoxTuiDeps, deps, real ? {} : { openConsole }, extra);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  // Only a terminal that was set up can be given away.
  await ui.renderer.setupTerminal();
  const [suspend, resume] = [ui.renderer.suspend.bind(ui.renderer), ui.renderer.resume.bind(ui.renderer)];
  ui.renderer.suspend = (async () => { events.push("suspend"); await suspend(); }) as never;
  ui.renderer.resume = (async () => { await resume(); events.push("resume"); }) as never;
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
    // Nothing can be captured while the session has the terminal.
    const has = () => !events.length || events.lastIndexOf("resume") > events.lastIndexOf("suspend") ? (typeof text === "string" ? frame().includes(text) : text.test(frame())) : false;
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  /** The last panel of each line without borders and line breaks, for a text that wraps. */
  const flat = () => frame().split("\n").map((l) => l.split("│").at(-2) ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const click = async (text: string, last = false) => {
    const lines = frame().split("\n");
    const y = last ? lines.findLastIndex((line) => line.includes(text)) : lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + 1, y);
    await draw();
  };
  /** Every page of the panel, which a short terminal only shows with PgDn. */
  const pages = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text; };
  const details = (name: string) => `${en ? "Details" : "Detalhes"} · ${name}`;
  /** Selects another guest and waits for its detail. */
  const select = async (vmid: number, name: string) => {
    for (let i = 0; i < 6 && !frame().includes(details(name)); i++) await key("j");
    await see(details(name));
    for (let i = 0; i < 1500 && !server.calls.some((c) => c.startsWith("GET") && c.endsWith(`/${vmid}/config`)); i++) await Bun.sleep(10);
    await Bun.sleep(20);
    await draw();
  };
  /** The key of the console, on the guest of the selection. */
  const open = async (text: string | RegExp) => { await key("."); await see(text); };
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  await see("scsi0");
  return { ui, server, dir, width, height, events, opened, frame, flat, draw, see, key, click, pages, select, open, pinned, details };
}

const ENTER = "[Enter] Entrar";
const NO_SERIAL = "não tem porta serial";

describe("Opening the console from the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-019
    test(`AC-019 ${width}×${height}: a container shows its name and the key that leaves, gives the terminal away and comes back to the same screen`, async () => {
      const h = await fixture({ width, height });
      await h.select(200, "cache");
      await h.open(ENTER);
      expect(h.frame()).toContain("Console · cache (200)");
      expect(h.frame()).toMatch(/Para sair +Ctrl\+\]/);
      expect(h.flat()).toContain("Console contêiner");
      expect(h.opened).toEqual([]);
      await h.key("RETURN");
      await h.see("✓ Sessão encerrada · cache (200)");
      expect(h.events).toEqual(["suspend", "guest casa/200", "resume"]);
      expect(h.frame()).toContain(h.details("cache"));
      expect(h.frame()).toContain("Máquinas · 5/5");
      expect(h.frame()).not.toContain(ENTER);
      // The screen goes on answering, from the same selection.
      await h.key("k");
      await h.see(h.details("parada"));
    });
  }

  // SPECSFY: AC-019
  test("AC-019 a VM with a serial port opens by the same key, through its serial port", async () => {
    const h = await fixture();
    await h.open(ENTER);
    expect(h.frame()).toContain("Console · web-01 (100)");
    expect(h.flat()).toContain("Console porta serial");
    await h.key("RETURN");
    await h.see("✓ Sessão encerrada · web-01 (100)");
    expect(h.opened).toEqual(["guest casa/100"]);
  });

  // SPECSFY: AC-019
  test("AC-019 a session that the machine or the network closed says so, apart from the one the person left", async () => {
    const h = await fixture({ end: async () => ({ ended: "closed" }) });
    await h.open(ENTER);
    await h.key("RETURN");
    await h.see("○ Sessão encerrada pela máquina ou pela rede · web-01 (100)");
    expect(h.frame()).toContain(h.details("web-01"));
  });

  // SPECSFY: AC-019
  test("AC-019 an error at the end brings the screen back with the cause, and Enter tries again", async () => {
    let n = 0;
    const h = await fixture({ end: async () => (n++ ? { ended: "escape" } : { ended: "error", message: "read ECONNRESET" }) });
    await h.open(ENTER);
    await h.key("RETURN");
    await h.see("✗ A sessão terminou com erro");
    expect(h.flat()).toContain("A conexão com o console caiu.");
    expect(h.flat()).toContain("read ECONNRESET");
    expect(h.events.at(-1)).toBe("resume");
    await h.key("RETURN");
    await h.see(ENTER);
    await h.key("RETURN");
    await h.see("✓ Sessão encerrada");
  });

  // SPECSFY: AC-019
  test("AC-019 a session that is refused gives the terminal back and says what to do", async () => {
    for (const [kind, words] of [["unauthorized", "Atualize o nó"], ["forbidden", "VM.Console"], ["unreachable", "O servidor não respondeu"]] as const) {
      const h = await fixture({ end: async () => { throw new ProxmoxError(kind, "a message of the session"); } });
      await h.open(ENTER);
      await h.key("RETURN");
      await h.see("✗ A sessão terminou com erro");
      expect(h.flat()).toContain(words);
      expect(h.flat()).toContain("a message of the session");
      expect(h.events).toEqual(["suspend", "guest casa/100", "resume"]);
      await h.key("ESCAPE");
      expect(h.frame()).toContain(h.details("web-01"));
    }
  });

  // SPECSFY: AC-019
  test("AC-019 the default launcher opens the real session over the terminal, and the ticket is nowhere", async () => {
    const typed = new Set<(data: Uint8Array) => void>();
    const [output, raw, sent]: [string[], boolean[], string[]] = [[], [], []];
    const h = await fixture({ real: true, deps: {
      terminal: { isTTY: true, columns: 100, rows: 30, setRawMode: (on: boolean) => { raw.push(on); }, onData: (fn: (data: Uint8Array) => void) => { typed.add(fn); return () => { typed.delete(fn); }; }, onResize: () => () => {}, write: (data: string | Uint8Array) => { output.push(Buffer.from(data as Uint8Array).toString()); } },
      openSocket: (_url: string, _init: unknown, on: { open(): void; message(data: Uint8Array): void }) => {
        setTimeout(() => { on.open(); on.message(Buffer.from("OKcache login: ")); }, 5);
        return { send: (data: string | Uint8Array) => { sent.push(Buffer.from(data as Uint8Array).toString()); }, close: () => {} };
      },
    } });
    await h.select(200, "cache");
    await h.open(ENTER);
    await h.key("RETURN");
    for (let i = 0; i < 1500 && !typed.size; i++) await Bun.sleep(5);
    expect(output.join("")).toContain("cache login: ");
    expect(h.events).toEqual(["suspend"]);
    for (const listener of [...typed]) listener(Buffer.from("ls\r\x1d"));
    await h.see("✓ Sessão encerrada · cache (200)");
    expect(sent).toContain("0:3:ls\r");
    expect(raw).toEqual([true, false]);
    expect(h.events).toEqual(["suspend", "resume"]);
    expect(h.server.writes()).toEqual(["POST /nodes/pve1/lxc/200/termproxy"]);
    const files = readdirSync(h.dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
    for (const text of [h.frame(), output.join(""), files]) for (const secret of [TICKET, encodeURIComponent(TICKET), SECRET]) expect(text).not.toContain(secret);
  });

  // SPECSFY: AC-019
  test("AC-019 on the node itself the notice has the keys of the programs of Proxmox", async () => {
    const h = await fixture({ local: true });
    await h.open(ENTER);
    expect(h.frame()).toMatch(/Para sair +Ctrl\+O/);
    await h.key("ESCAPE");
    await h.select(200, "cache");
    await h.open(ENTER);
    expect(h.frame()).toMatch(/Para sair +Ctrl\+A e depois q/);
    await h.key("RETURN");
    await h.see("✓ Sessão encerrada");
    expect(h.opened).toEqual(["guest casa/200"]);
  });

  // SPECSFY: AC-019
  test("AC-019 a container in the shell mode leaves with exit on the node, and its notice has no login", async () => {
    const h = await fixture({ local: true, before: (server) => { server.configs[200]!.cmode = "shell"; } });
    await h.select(200, "cache");
    await h.open(ENTER);
    expect(h.frame()).toMatch(/Para sair +exit ou Ctrl\+D/);
    expect(h.flat()).not.toContain("pct enter");
  });

  // SPECSFY: AC-019
  test("AC-019 a container tells of its login and how to enter without a password, and a VM does not", async () => {
    for (const cmode of [undefined, "console"]) {
      const h = await fixture({ before: (server) => { server.configs[200]!.cmode = cmode; } });
      await h.open(ENTER);
      expect(h.flat()).not.toContain("pct enter");
      await h.key("ESCAPE");
      await h.select(200, "cache");
      await h.open(ENTER);
      expect(h.flat()).toMatch(/pede o login do contêiner.*criado sem senha.*pct enter 200/);
      expect(h.frame()).toMatch(/Para sair +Ctrl\+\]/);
    }
  });

  // SPECSFY: AC-019
  test("AC-019 a program of the node that fails says which one and its code", async () => {
    const h = await fixture({ local: true, end: async () => ({ ended: "error", exitCode: 255, message: "qm terminal ended with code 255" }) });
    await h.open(ENTER);
    await h.key("RETURN");
    await h.see("✗ A sessão terminou com erro");
    expect(h.flat()).toContain("qm terminal ended with code 255");
    expect(h.flat()).not.toContain("A conexão com o console caiu");
  });

  // SPECSFY: AC-019
  test("AC-019 Esc and another selection leave the notice without a session", async () => {
    const h = await fixture();
    await h.open(ENTER);
    await h.key("ESCAPE");
    expect(h.frame()).toContain(h.details("web-01"));
    await h.open(ENTER);
    await h.click("grafica");
    await h.see(h.details("grafica"));
    await h.key("RETURN");
    expect(h.events).toEqual([]);
  });
});

describe("Without a text console, and the shell of a node", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-020
    test(`AC-020 ${width}×${height}: a VM without a serial port explains it, with the command that creates it and the whole address of the graphical console`, async () => {
      const h = await fixture({ width, height });
      await h.select(110, "grafica");
      await h.open(NO_SERIAL);
      const text = await h.pages();
      expect(text).toContain("qm set 110 --serial0 socket");
      expect(text).toContain("console=ttyS0");
      expect(text.replaceAll(" ", "")).toContain("https://pve.casa:8006/?console=kvm&novnc=1&vmid=110&vmname=grafica&node=pve1&resize=off");
      await h.key("RETURN");
      expect(h.events).toEqual([]);
      await h.key("ESCAPE");
      await h.see(h.details("grafica"));
    });
  }

  // SPECSFY: AC-020
  test("AC-020 a local connection without the address of the node says that there is none", async () => {
    const h = await fixture({ local: true, before: (server) => { server.ip = undefined; } });
    await h.select(110, "grafica");
    await h.open(NO_SERIAL);
    expect(await h.pages()).toContain("A conexão local não tem endereço de rede");
    expect(h.frame()).not.toContain("https://");
  });

  // SPECSFY: AC-020
  test("AC-020 a stopped machine and a template say why, and the terminal stays", async () => {
    const h = await fixture();
    await h.select(120, "modelo");
    await h.open("Um modelo não liga");
    await h.key("RETURN");
    await h.key("ESCAPE");
    await h.select(130, "parada");
    await h.open("O console só abre com a máquina ligada");
    expect(h.flat()).toContain("○ desligado");
    await h.key("RETURN");
    expect(h.frame()).toContain("O console só abre com a máquina ligada");
    expect(h.events).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 the serial port created meanwhile is found when the screen reads again", async () => {
    const h = await fixture();
    await h.select(110, "grafica");
    await h.open(NO_SERIAL);
    h.server.configs[110]!.serial0 = "socket";
    await h.key("u");
    await h.see(ENTER);
    expect(h.flat()).toContain("Console porta serial");
  });

  // SPECSFY: AC-020
  test("AC-020 a guest that cannot be read shows the cause, and a guest of an offline node says that its state is unknown", async () => {
    const h = await fixture({ before: (server) => { server.nodes.push(["pve2", "offline"]); server.guests.push({ vmid: 300, type: "qemu", name: "longe", node: "pve2", status: "unknown" }); } });
    h.server.broken = { status: 403, message: "Permission check failed" };
    await h.key(".");
    await h.see("O token não tem permissão para isto.");
    await h.key("ESCAPE");
    await h.click("longe");
    await h.open("O nó pve2 não informa o estado desta máquina");
    expect(h.events).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 with the focus on the server the key opens the shell of its node, and the selection is still there", async () => {
    const h = await fixture();
    await h.key("c");
    await h.open(ENTER);
    expect(h.frame()).toContain("Shell do nó · pve1");
    expect(h.frame()).toMatch(/Para sair +Ctrl\+\]/);
    await h.key("RETURN");
    await h.see("✓ Sessão encerrada · pve1");
    expect(h.events).toEqual(["suspend", "node casa/pve1", "resume"]);
    expect(h.frame()).toContain(h.details("casa"));
  });

  // SPECSFY: AC-020
  test("AC-020 a cluster asks which node, and an offline one does not open", async () => {
    const h = await fixture({ before: (server) => { server.nodes = [["pve1", "online"], ["pve2", "offline"], ["pve3", "online"]]; } });
    await h.key("c");
    await h.open("Escolha o nó");
    expect(h.frame()).toMatch(/pve2 +✗ offline/);
    await h.key("j");
    await h.key("RETURN");
    await h.see("O nó pve2 não está online");
    await h.key("RETURN");
    expect(h.events).toEqual([]);
    await h.key("ESCAPE");
    await h.open("Escolha o nó");
    await h.key("j");
    await h.key("RETURN");
    await h.see(ENTER);
    await h.key("RETURN");
    await h.see("✓ Sessão encerrada · pve3");
    expect(h.opened).toEqual(["node casa/pve3"]);
  });

  // SPECSFY: AC-020
  test("AC-020 on a local connection the terminal is already on the node, and another node needs the API", async () => {
    const h = await fixture({ local: true, before: (server) => { server.nodes = [["pve1", "online"], ["pve2", "online"]]; server.guests.push({ ...server.guests[0]!, vmid: 300, name: "longe", node: "pve2" }); server.configs[300] = { ...server.configs[100]!, name: "longe" }; } });
    await h.key("c");
    await h.open("Escolha o nó");
    await h.key("RETURN");
    await h.see("Este terminal já está no nó pve1");
    await h.key("ESCAPE");
    await h.open("Escolha o nó");
    await h.key("j");
    await h.key("RETURN");
    await h.see("O nó pve2 pede uma conexão pela API");
    await h.key("ESCAPE");
    // `qm` only reaches the guests of its own node.
    await h.key("g");
    await h.click("longe");
    await h.open("O nó pve2 pede uma conexão pela API");
    expect(h.events).toEqual([]);
  });
});

describe("Keys, mouse, parity and frames of the console", () => {
  // SPECSFY: AC-021
  test("AC-021 the key is in the bar and in the help, for the guests and for the servers, with ? and q", async () => {
    const h = await fixture({ width: 200, height: 60 });
    const bar = () => h.frame().split("\n")[h.height - 1]!;
    expect(bar()).toMatch(/ \. +console/);
    await h.key("?");
    await h.see(/\. +console/);
    await h.key("ESCAPE");
    await h.key("c");
    expect(bar()).toMatch(/ \. +shell do nó/);
    await h.key(".");
    await h.see(ENTER);
    for (const part of [/Enter +entrar/, /Esc +cancelar/, /\?/, /q +sair/]) expect(bar()).toMatch(part);
  });

  // SPECSFY: AC-021
  test("AC-021 80×24: ? and q stay in the bar of the notice, and the button of the detail is there", async () => {
    const h = await fixture({ width: 80, height: 24 });
    for (let i = 0; i < 6 && !h.frame().includes("[.] Console"); i++) await h.key(PAGE_DOWN);
    await h.click("[.] Console");
    await h.see(ENTER);
    const bar = h.frame().split("\n")[h.height - 1]!;
    for (const part of [/Enter +entrar/, /\?/, /q +sair/]) expect(bar).toMatch(part);
  });

  // SPECSFY: AC-021
  test("AC-021 the mouse does what the keys do: the buttons of the detail, of the notice and the nodes of the list", async () => {
    const h = await fixture({ before: (server) => { server.nodes = [["pve1", "online"], ["pve3", "online"]]; } });
    await h.click("[.] Console");
    await h.see(ENTER);
    await h.click("[Esc] Cancelar");
    expect(h.frame()).toContain(h.details("web-01"));
    await h.click("[.] Console");
    await h.see(ENTER);
    await h.click(ENTER);
    await h.see("✓ Sessão encerrada · web-01 (100)");
    await h.key("c");
    await h.click("[.] Shell do nó");
    await h.see("Escolha o nó");
    await h.click("pve3  ", true);
    await h.see(ENTER);
    await h.click(ENTER);
    await h.see("✓ Sessão encerrada · pve3");
    expect(h.opened).toEqual(["guest casa/100", "node casa/pve3"]);
  });

  // SPECSFY: AC-021
  test("AC-021 the detail says the type of the console and whether there is a text one", async () => {
    const h = await fixture({ width: 200, height: 60 });
    for (const [vmid, name, words] of [[100, "web-01", "porta serial · com texto"], [110, "grafica", "só gráfico · sem texto"], [120, "modelo", "só gráfico · modelo não liga"], [130, "parada", "porta serial · abre com a máquina ligada"], [200, "cache", "contêiner · com texto"]] as const) {
      await h.select(vmid, name);
      await h.see(new RegExp(`Console +${words}`));
    }
  });

  // SPECSFY: AC-021
  test("AC-021 the two commands have the key of the TUI in the parity table, as sessions of a terminal", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions;
      for (const label of ["proxmox guest console", "proxmox node console"]) expect(actions.find((a) => a.label === label), `${edition} ${label}`).toMatchObject({ key: ".", terminalOnly: true, changes: false });
      // No other action of the module has this key.
      expect(actions.filter((a) => a.key === ".")).toHaveLength(2);
    }
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: frames of the notice and of the screen without a text console`, async () => {
      const h = await fixture({ width, height });
      await h.select(200, "cache");
      await h.open(ENTER);
      await h.pinned("console");
      await h.key("ESCAPE");
      for (let i = 0; i < 3; i++) await h.key("k");
      await h.see(h.details("grafica"));
      await h.open(NO_SERIAL);
      await h.pinned("console-no-serial");
    });

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-021
      test(`AC-021 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long names keep the panel whole in every state`, async () => {
        const name = "uma-maquina-com-um-nome-bem-comprido.empresa.interior.exemplo.lan";
        const h = await fixture({ width, height, en, theme, before: (server) => { for (const vmid of [100, 110]) { server.guests.find((g) => g.vmid === vmid)!.name = name; server.configs[vmid]!.name = name; } }, end: async () => ({ ended: "error", message: "palavra ".repeat(30) }) });
        /** The box of the console is closed on its four sides, and nothing is drawn as a key or a hole. */
        const whole = () => {
          const lines = h.frame().split("\n");
          const top = lines.findIndex((l) => /╭─[^╭]*Console · uma/.test(l));
          expect(top).toBeGreaterThan(0);
          const at = lines[top]!.search(/╭─[^╭]*Console · uma/);
          const right = lines[top]!.indexOf("╮", at);
          const bottom = lines.findIndex((l, i) => i > top && l[at] === "╰" && l[right] === "╯");
          expect(bottom).toBeGreaterThan(top);
          for (let y = top + 1; y < bottom; y++) expect([lines[y]![at], lines[y]![right]]).toEqual(["│", "│"]);
          expect(h.frame()).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
        };
        await h.open(en ? "[Enter] Enter" : ENTER);
        whole();
        await h.key("RETURN");
        await h.see(en ? "✗ The session ended with an error" : "✗ A sessão terminou com erro");
        whole();
        await h.key("ESCAPE");
        await h.key("j");
        await h.open(en ? "has no serial port" : NO_SERIAL);
        whole();
      });
    }
  }

  // SPECSFY: AC-021
  test("AC-021 every text of the console exists in the two languages, out of the ones the web loads", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.co."));
    expect(keys.length).toBeGreaterThan(10);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
    }
  });
});
