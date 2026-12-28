/**
 * Firewall of Proxmox in the TUI (spec 0102, FR-007, AC-021 to AC-023): the
 * level on the screen with its state, its policies and whether the management
 * is covered, the five lists with their detail, every change, the digest that
 * goes with a rule and the protection of port 8006.
 *
 * The server is a fake `fetch` that keeps the firewall as Proxmox does; the
 * database and the vault live in a temporary folder. No test reaches a network,
 * a Proxmox server or `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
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
import * as data from "../tui/proxmox-data";
import { wallFailure } from "../tui/proxmox-firewall";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";

type Row = Record<string, any>;
const DC = "/cluster/firewall";
const NODE = "/nodes/pve1/firewall";
const VM = "/nodes/pve1/qemu/100/firewall";
const digestOf = (value: unknown) => createHash("sha1").update(JSON.stringify(value)).digest("hex");

/** The firewall as `pve-firewall` keeps it, with what the rest of the screen reads. The rule 0 of the datacenter covers the management. */
function cluster() {
  const self = {
    nodes: [{ node: "pve1", status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }] as Row[],
    options: { [DC]: { enable: 1, policy_in: "DROP" }, [VM]: { enable: "1", ipfilter: 1 } } as Record<string, Row>,
    rules: {
      [`${DC}/rules`]: [
        { type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", enable: 1, comment: "Gerência" },
        { type: "in", action: "ACCEPT", macro: "SSH", source: "+gerencia", enable: "1" },
        { type: "in", action: "REJECT", proto: "tcp", dport: "8080", source: "dc/escritorio", enable: 1, comment: "Painel" },
        { type: "group", action: "web", enable: 1, iface: "vmbr0" },
        { type: "out", action: "DROP", proto: "udp", dport: "25", enable: 0, log: "info" },
      ],
      [`${DC}/groups/web`]: [{ type: "in", action: "ACCEPT", macro: "HTTPS", enable: 1 }, { type: "in", action: "ACCEPT", proto: "tcp", dport: "80", enable: 1 }],
      [`${DC}/groups/solto`]: [{ type: "in", action: "ACCEPT", macro: "DNS", enable: 1 }],
      [`${NODE}/rules`]: [],
      [`${VM}/rules`]: [{ type: "in", action: "ACCEPT", proto: "tcp", dport: "22", source: "casa", enable: 1 }, { type: "group", action: "web", enable: 1 }],
    } as Record<string, Row[]>,
    groups: [{ group: "web", comment: "Servidores web" }, { group: "solto" }] as Row[],
    aliases: { [DC]: [{ name: "escritorio", cidr: "203.0.113.0/24", comment: "Sede" }, { name: "livre", cidr: "198.51.100.7" }], [VM]: [{ name: "casa", cidr: "203.0.113.9" }] } as Record<string, Row[]>,
    ipsets: {
      [DC]: [{ name: "gerencia", comment: "Quem administra", entries: [{ cidr: "10.0.0.0/24", comment: "Rede" }, { cidr: "10.0.0.9", nomatch: 1 }] }, { name: "vago", entries: [] }, { name: "cheio", entries: [{ cidr: "livre" }] }],
      [VM]: [{ name: "bloqueio", entries: [{ cidr: "192.0.2.66" }] }],
    } as Record<string, Row[]>,
    /** State of the VM 100, as Proxmox names it. */
    vm: "running",
    log: ["100 6 tap100i0-IN 27/Dec/2026:02:00:00 +0000 policy DROP: SRC=192.0.2.1", "0 6 PVEFW-HOST-IN 27/Dec/2026:02:00:01 +0000 policy DROP: SRC=192.0.2.2", "100 6 tap100i0-IN 27/Dec/2026:02:00:02 +0000 policy DROP: SRC=192.0.2.3"],
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    /** Runs before each request, to change something in the middle. */
    before: (_method: string, _path: string): void => {},
    hold: undefined as Promise<void> | undefined,
    holdReads: undefined as Promise<void> | undefined,
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.before(method, path);
      self.calls.push({ method, path, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const no = (message: string, status = 500) => Response.json({ data: null, message }, { status });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return no(refusal.message, refusal.status);
      const listed = (rows: Row[]) => { const digest = digestOf(rows); return rows.map((r) => ({ ...r, digest })); };
      const stale = (value: unknown) => form.digest !== undefined && form.digest !== digestOf(value);
      const changed = () => no("detected modified configuration - file changed by other user? Try again.");
      const values = Object.fromEntries(Object.entries(form).filter(([k]) => !["digest", "delete", "moveto", "pos", "rename"].includes(k)));

      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/status") return ok(self.nodes.map((n, i) => ({ type: "node", name: n.node, ip: `192.0.2.${10 + i}`, local: i ? 0 : 1, online: n.status === "online" ? 1 : 0 })));
      if (path === "/cluster/resources" && form.type === "storage") return ok([{ storage: "local-lvm", node: "pve1", plugintype: "lvmthin", content: "images", disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }]);
      if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web-01", node: "pve1", status: self.vm, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600 }]);
      if (path === `${DC}/macros`) return ok([{ macro: "SSH", descr: "Secure shell traffic" }, { macro: "HTTPS", descr: "WWW over SSL" }, { macro: "HTTP", descr: "WWW traffic" }, { macro: "PMG", descr: "Proxmox Mail Gateway web interface" }]);
      const what = path.match(/^\/nodes\/pve1\/qemu\/100\/([\w/]+)$/)?.[1];
      if (what === "status/current") return ok({ vmid: 100, name: "web-01", status: self.vm === "paused" ? "running" : self.vm, qmpstatus: self.vm, cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      if (what === "config") return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: "local-lvm:vm-100-disk-0,size=32G", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0,firewall=1", net1: "virtio=BC:24:11:00:00:02,bridge=vmbr1" });

      const [, base, rest] = path.match(/^(.*?\/firewall)\/(.+)$/) ?? [];
      if (base === undefined || rest === undefined) return ok([]);
      if (rest === "refs") {
        const refs = (scope: string, from: string) => [
          ...(self.ipsets[from] ?? []).map((s) => ({ type: "ipset", name: s.name, ref: `+${s.name}`, scope })),
          ...(self.aliases[from] ?? []).map((a) => ({ type: "alias", name: a.name.toLowerCase(), ref: a.name.toLowerCase(), scope })),
        ];
        return ok([...refs("dc", DC), ...(base === DC ? [] : refs("guest", base))]);
      }
      if (rest === "log") {
        const rows = self.log.filter((l) => base === NODE || l.startsWith("100 "));
        return ok(rows.length ? rows.map((t, i) => ({ n: i + 1, t })) : [{ n: 1, t: "no content" }]);
      }
      if (rest === "options") {
        const now = (self.options[base] ??= {});
        if (method === "GET") return ok({ ...now, digest: digestOf(now) });
        if (stale(now)) return changed();
        Object.assign(now, values);
        return ok();
      }
      if (rest === "groups") {
        if (method === "GET") return ok(listed(self.groups));
        if (form.rename === undefined) { self.groups.push(values); self.rules[`${path}/${form.group}`] = []; return ok(); }
        if (stale(self.groups)) return changed();
        self.rules[`${path}/${form.group}`] = self.rules[`${path}/${form.rename}`]!;
        Object.assign(self.groups.find((g) => g.group === form.rename)!, values);
        return ok();
      }
      if (/^(rules|groups\/[^/]+)(\/\d+)?$/.test(rest)) {
        const at = rest.match(/\/(\d+)$/)?.[1];
        const key = at === undefined ? path : path.replace(/\/\d+$/, "");
        const rules = (self.rules[key] ??= []);
        if (at === undefined) {
          if (method === "GET") return ok(listed(rules).map((r, pos) => ({ ...r, pos })));
          if (method === "POST") { rules.unshift(values); return ok(); }
          if (rules.length) return no("Security group is not empty");
          delete self.rules[key];
          self.groups = self.groups.filter((g) => !key.endsWith(`/${g.group}`));
          return ok();
        }
        if (stale(rules)) return changed();
        const pos = Number(at);
        if (method === "DELETE") { rules.splice(pos, 1); return ok(); }
        if (form.moveto !== undefined) {
          const to = Number(form.moveto);
          const next = rules.flatMap((r, i) => (i === pos ? [] : i === to ? [rules[pos]!, r] : [r]));
          if (to >= rules.length) next.push(rules[pos]!);
          self.rules[key] = next;
          return ok();
        }
        Object.assign(rules[pos]!, values);
        for (const field of (form.delete ?? "").split(",").filter(Boolean)) delete rules[pos]![field];
        return ok();
      }
      const [kind, name, ...cidr] = rest.split("/");
      if (kind === "aliases") {
        const aliases = (self.aliases[base] ??= []);
        if (name === undefined) { if (method === "GET") return ok(listed(aliases)); aliases.push(values); return ok(); }
        if (stale(aliases)) return changed();
        if (method === "PUT") Object.assign(aliases.find((a) => a.name === name)!, values);
        else self.aliases[base] = aliases.filter((a) => a.name !== name);
        return ok();
      }
      const sets = (self.ipsets[base] ??= []);
      if (name === undefined) { if (method === "GET") return ok(listed(sets.map(({ entries: _, ...s }) => s))); sets.push({ ...values, entries: [] }); return ok(); }
      const set = sets.find((s) => s.name === name)!;
      if (method === "GET") return ok(listed(set.entries));
      if (method === "POST") { set.entries.unshift(values); return ok(); }
      if (!cidr.length) { if (set.entries.length && form.force !== "1") return no(`IPSet '${name}' is not empty`); self.ipsets[base] = sets.filter((s) => s !== set); return ok(); }
      if (stale(set.entries)) return changed();
      set.entries = set.entries.filter((e: Row) => e.cidr !== cidr.join("/"));
      return ok();
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      if (init.method !== "GET") await self.hold;
      else if (path.includes("/firewall/")) await self.holdReads;
      return self.handle(init.method, path, Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvf-"));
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
  const deps = { db, fetch: server.fetch as never, isRoot: () => true, which: () => false, now: () => new Date("2026-12-27T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  const run = spyOn(data, "runProxmox");
  cleanup.push(async () => {
    run.mockRestore();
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
  /** The first panel of each line, which is the one of the lists. */
  const left = () => frame().split("\n").map((l) => l.split("│")[1] ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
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
  /** Tab until the field is on the screen, in a form that scrolls, and then a click on it. */
  const field = async (label: string) => {
    for (let i = 0; i < 24 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Steps a choice until the option is the chosen one. */
  const option = async (label: string, value: string) => {
    await field(label);
    const on = () => new RegExp(`│  ${label}.*(?:◉ |‹ )${value}(?: |$)`, "m").test(frame());
    for (let i = 0; i < 12 && !on(); i++) await key("ARROW_RIGHT");
    if (!on()) throw new Error(`${value} is not chosen:\n${frame()}`);
  };
  /** Opens the firewall of the server on a list, and waits for it. */
  const wall = async (list = "Regras", first: string | RegExp = "▌ 0 ") => {
    await see("scsi0");
    await key("[");
    for (let i = 0; i < 5 && !frame().includes(`Firewall · ${list}`); i++) await key("ARROW_RIGHT");
    await see(first);
  };
  /** Selects a line with the arrows and waits for the rest of it. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name} `);
    for (let i = 0; i < 12; i++) await key("k");
    for (let i = 0; i < 12 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
    await Bun.sleep(150);
    await draw();
    for (let i = 0; i < 30 && frame().includes("… lendo"); i++) { await Bun.sleep(20); await draw(); }
  };
  const bar = () => frame().split("\n")[height - 1]!;
  /** What the screen asked the command last. */
  const asked = () => run.mock.calls.at(-1)![0];
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  await see("web-01");
  return { ui, server, width, height, frame, flat, left, draw, see, key, type, click, pages, field, option, wall, pick, bar, asked, pinned };
}

/** The server without the rule that covers the management, and with the firewall of the datacenter off. */
const uncovered = (server: ReturnType<typeof cluster>) => { server.rules[`${DC}/rules`]!.shift(); server.options[DC]!.enable = 0; };

describe("The firewall of Proxmox in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the key opens the rules of the datacenter with the state, the policies and the management, and the arrows go through the five lists`, async () => {
      const h = await fixture({ width, height });
      await h.wall();
      expect(h.frame()).toContain("[ · Firewall · Regras · 5 · Datacenter");
      expect(h.left()).toMatch(/● firewall ligado(?: ·)? entrada descartar(?: ·)? saída aceitar/);
      expect(h.left()).toContain("Gerência coberta: regra 0 do datacenter");
      for (const [list, first] of [["Grupos · 2", "▌ solto "], ["Aliases · 2", "▌ escritorio "], ["Conjuntos de IP · 3", "▌ cheio "], ["Opções", "▌ Firewall "], ["Regras · 5", "▌ 0 "]] as const) {
        await h.key("ARROW_RIGHT");
        await h.see(first);
        expect(h.frame()).toContain(`Firewall · ${list}`);
      }
      await h.key("ARROW_LEFT");
      await h.see("▌ Firewall ");
      expect(h.server.sent()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · 1/1");
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the level goes from the datacenter to the node and to the machine, each one with only its lists", async () => {
    const h = await fixture();
    await h.wall();
    await h.key("l");
    await h.see("Nenhuma regra neste nível");
    expect(h.frame()).toContain("Firewall · Regras · 0 · Nó pve1");
    expect(h.frame()).toContain("● firewall ligado");
    expect(h.frame()).not.toMatch(/[◉○] (Grupos|Aliases|Conjuntos de IP)/);
    await h.key("ARROW_RIGHT");
    await h.see("Opções · Nó pve1");
    await h.key("l");
    await h.see("Opções · web-01 (100)");
    await h.key("ARROW_RIGHT");
    await h.see(/▌ 0 .*entrada/);
    expect(h.frame()).toMatch(/[◉○] Aliases/);
    expect(h.frame()).not.toMatch(/[◉○] Grupos/);
    expect(h.left()).toContain("Placas que o firewall não alcança: net1");
    await h.click("○ Datacenter");
    await h.see("Regras · 5 · Datacenter");
  });

  // SPECSFY: AC-021
  test("AC-021 the rules are in the order of Proxmox, each one with its direction, action, match, ends, state and the mark of the management", async () => {
    const h = await fixture({ width: 100, height: 60 });
    await h.wall();
    const at = (text: RegExp) => { const y = h.frame().split("\n").findIndex((l) => text.test(l)); expect(y, String(text)).toBeGreaterThan(0); return y; };
    const lines = [/ 0 +entrada +aceitar +tcp porta 8006 .*● ligada/, / 1 +entrada +aceitar +SSH .*● ligada/, / 2 +entrada +rejeitar +tcp porta 8080 .*● ligada/, / 3 +grupo +— +web .*● ligada/, / 4 +saída +descartar +udp porta 25 .*○ desligada/].map(at);
    expect(lines).toEqual([...lines].sort((a, b) => a - b));
    expect(h.frame()).toMatch(/de \+gerencia · para qualquer/);
    expect(h.frame().match(/◆ cobre a gerência/g)).toHaveLength(1);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the detail of a rule has every field, and the bar has what can be done with it`, async () => {
      const h = await fixture({ width, height });
      await h.wall();
      await h.pick("4");
      const text = await h.pages(4);
      for (const part of [/Posição 4/, /Sentido saída/, /Ação descartar/, /Protocolo udp/, /Porta destino 25/, /Origem qualquer/, /Destino qualquer/, /Log info/]) expect(text).toMatch(part);
      for (const part of [/n +criar/, /i +alterar/, /< +subir/]) expect(h.bar()).toMatch(part);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the detail of a group has its rules and where it is used, the one of a set its entries, and Enter opens the rules of a group", async () => {
    const h = await fixture();
    await h.wall("Grupos", "▌ solto ");
    await h.pick("web");
    const group = await h.pages(2);
    for (const part of [/0 entrada aceitar HTTPS/, /1 entrada aceitar tcp porta 80/, /regra 3 do datacenter/, /regra 1 da máquina 100/]) expect(group).toMatch(part);
    await h.key("RETURN");
    await h.see("Firewall · Grupo web · 2");
    expect(h.frame()).toMatch(/▌ 0 +entrada +aceitar/);
    await h.key("ESCAPE");
    await h.see("▌ web ");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ cheio ");
    await h.pick("gerencia");
    const set = await h.pages(2);
    for (const part of [/10\.0\.0\.0\/24 · Rede/, /10\.0\.0\.9 · de fora/]) expect(set).toMatch(part);
  });

  // SPECSFY: AC-021
  test("AC-021 only the open list is read, and the filter looks in what the rows show", async () => {
    const h = await fixture();
    const read = spyOn(data, "readWall");
    cleanup.push(() => read.mockRestore());
    await h.wall();
    expect(new Set(read.mock.calls.map((c) => c[2]))).toEqual(new Set(["rules"]));
    await h.key("/");
    await h.type("ssh");
    expect(h.frame()).toContain("Regras · 1/5");
    expect(h.frame()).toMatch(/▌ 1 /);
    await h.key("RETURN");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Regras · 5");
    await h.key("/");
    await h.type("zzz");
    expect(h.frame()).toContain("Nada corresponde ao filtro");
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("▌ solto ");
    expect(new Set(read.mock.calls.map((c) => c[2]))).toEqual(new Set(["rules", "groups"]));
  });

  // SPECSFY: AC-021
  test("AC-021 the log of the node and of the machine shows the last lines, and the datacenter has none", async () => {
    const h = await fixture();
    await h.wall();
    expect(h.bar()).not.toMatch(/ r +log/);
    await h.key("l");
    await h.see("Nenhuma regra neste nível");
    await h.key("r");
    await h.see("SRC=192.0.2.2");
    expect(h.frame()).toContain("Log do firewall · Nó pve1");
    await h.key("ESCAPE");
    await h.see("Nenhuma regra neste nível");
    await h.key("l");
    await h.see("▌ 0 ");
    await h.click("[r] Ver log");
    await h.see("SRC=192.0.2.3");
    expect(h.frame()).not.toContain("SRC=192.0.2.2");
  });
});

describe("Changing the firewall in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a new rule with a macro found by typing goes through plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.wall();
      await h.key("n");
      await h.see("Nova regra em Datacenter");
      await h.field("Macro");
      await h.type("https");
      expect(h.frame()).toContain("◉ HTTPS");
      await h.field("Origem");
      await h.type("+gerencia");
      await h.pinned("firewall-rule-form");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const text = await h.pages(3);
      for (const part of [/Posição 5/, /Macro HTTPS/, /Origem \+gerencia/, /POST \/cluster\/firewall\/rules/]) expect(text).toMatch(part);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Criar regra");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Criar regra");
      expect(h.asked()).toMatchObject({ path: ["firewall", "rule", "add"], options: { connection: "casa", direction: "in", action: "ACCEPT", macro: "HTTPS", source: "+gerencia", pos: "5", yes: true } });
      expect(h.server.rules[`${DC}/rules`]![5]).toMatchObject({ macro: "HTTPS", source: "+gerencia" });
      await h.key("RETURN");
      await h.see(/▌ 5 /);
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 two keys move the selected rule, with the plan of the new order, and the digest of the list that was read goes along", async () => {
    const h = await fixture();
    await h.wall();
    await h.pick("2");
    const digest = digestOf(h.server.rules[`${DC}/rules`]);
    await h.key("<");
    await h.see("Tecle < de novo");
    const text = await h.pages(2);
    expect(text).toMatch(/Posição 2 → 1/);
    expect(text).toMatch(/1 entrada rejeitar tcp porta 8080 · era a 2/);
    await h.key("<");
    await h.see("✓ Mover regra");
    expect(h.asked()).toEqual({ path: ["firewall", "rule", "move"], args: ["2"], options: { connection: "casa", to: "1", expect: digest, yes: true } });
    expect(h.server.sent()).toEqual([[`PUT ${DC}/rules/2`, { moveto: "1" }]]);
    await h.key("RETURN");
    await h.see(/▌ 1 +entrada +rejeitar/);
    await h.key(">");
    await h.see("Tecle > de novo");
    await h.key(">");
    await h.see("✓ Mover regra");
    expect(h.server.rules[`${DC}/rules`]![2]).toMatchObject({ dport: "8080" });
    await h.key("RETURN");
    await h.pick("0");
    await h.key("<");
    expect(h.frame()).toContain("Já é a primeira");
    expect(h.server.sent()).toHaveLength(2);
  });

  // SPECSFY: AC-022
  test("AC-022 one key turns the selected rule on or off, with plan and digest", async () => {
    const h = await fixture();
    await h.wall();
    await h.pick("4");
    expect(h.bar()).toMatch(/w +ligar/);
    const digest = digestOf(h.server.rules[`${DC}/rules`]);
    await h.key("w");
    await h.see("Tecle w de novo");
    expect(h.flat()).toMatch(/Estado desligada → ligada/);
    await h.key("w");
    await h.see("✓ Ligar regra");
    expect(h.asked()).toEqual({ path: ["firewall", "rule", "set"], args: ["4"], options: { connection: "casa", enable: true, expect: digest, yes: true } });
    await h.key("RETURN");
    await h.see(/▌ 4 .*● ligada/);
  });

  // SPECSFY: AC-022
  test("AC-022 a list that changed after it was read sends nothing: the screen says so, reads it again and asks to redo", async () => {
    const h = await fixture();
    await h.wall();
    await h.pick("4");
    // Somebody adds a rule at the start: the position 4 is now another rule.
    h.server.rules[`${DC}/rules`]!.unshift({ type: "in", action: "ACCEPT", macro: "Ping", enable: 1 });
    await h.key("d");
    await h.see("A lista de regras mudou depois da leitura");
    expect(h.server.sent()).toEqual([]);
    await h.key("ESCAPE");
    await h.see("Regras · 6");
    // The selection follows the rule, not the position.
    expect(h.frame()).toMatch(/▌ 5 +saída +descartar/);
    await h.key("w");
    await h.see("Tecle w de novo");
    // And now between the plan and the confirmation.
    h.server.rules[`${DC}/rules`]!.shift();
    await h.key("w");
    await h.see("✗ Ligar regra");
    expect(h.flat()).toContain("A lista de regras mudou depois da leitura");
    expect(h.server.sent()).toEqual([]);
  });

  // SPECSFY: AC-022
  test("AC-022 a change of a rule has the current and the new value, and without a change it says so and does not run", async () => {
    const h = await fixture();
    await h.wall();
    await h.pick("2");
    await h.key("i");
    await h.see("Alterar regra 2");
    await h.key("RETURN");
    await h.see("Nada mudou");
    expect(h.server.sent()).toEqual([]);
    await h.option("Ação", "descartar");
    await h.field("Comentário");
    for (let i = 0; i < 6; i++) await h.key("BACKSPACE");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.pages(2);
    for (const part of [/Ação rejeitar → descartar/, /Comentário Painel → vazio/]) expect(text).toMatch(part);
    await h.key("i");
    await h.see("✓ Alterar regra");
    expect(h.asked().options).toMatchObject({ action: "DROP", comment: "" });
    expect(h.server.rules[`${DC}/rules`]![2]).toMatchObject({ action: "DROP", dport: "8080" });
  });

  // SPECSFY: AC-022
  test("AC-022 a failure of the command shows the cause, and Enter brings the form back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.fail[`POST ${DC}/rules`] = { status: 403, message: "Permission check failed (/, Sys.Modify)" }; } });
    await h.wall();
    await h.key("n");
    await h.see("Nova regra em Datacenter");
    await h.option("O que casa", "Protocolo e portas");
    await h.field("Protocolo");
    await h.type("tcp");
    await h.field("Porta de destino");
    await h.type("9443");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(h.flat()).toContain("Ela aceita de qualquer lugar");
    await h.key("n");
    await h.see("✗ Criar regra");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("Sys.Modify em /");
    await h.key("RETURN");
    await h.see("Nova regra em Datacenter");
    await h.field("Porta de destino");
    expect(h.frame()).toContain("9443");
  });

  // SPECSFY: AC-022
  test("AC-022 a rule may use a group, and the rules of a group change inside it", async () => {
    const h = await fixture();
    await h.wall();
    await h.key("l");
    await h.see("Nenhuma regra neste nível");
    await h.key("n");
    await h.see("Nova regra em Nó pve1");
    await h.option("Tipo de regra", "Usar um grupo");
    await h.field("Grupo");
    for (let i = 0; i < 4 && !h.frame().includes("◉ solto"); i++) await h.key("ARROW_DOWN");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar regra");
    expect(h.asked().options).toMatchObject({ node: "pve1", "use-group": "solto" });
    await h.key("RETURN");
    await h.click("○ Datacenter");
    await h.see("▌ 0 ");
    await h.key("ARROW_RIGHT");
    await h.see("▌ solto ");
    await h.key("RETURN");
    await h.see("Firewall · Grupo solto · 1");
    await h.key("w");
    await h.see("Tecle w de novo");
    await h.key("w");
    await h.see("✓ Desligar regra");
    expect(h.asked().options).toMatchObject({ group: "solto", disable: true });
  });

  // SPECSFY: AC-022
  test("AC-022 groups, aliases, sets and entries are created and changed", async () => {
    const h = await fixture();
    await h.wall("Grupos", "▌ solto ");
    await h.key("n");
    await h.see("Novo grupo em Datacenter");
    await h.type("correio");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar grupo");
    await h.key("RETURN");
    await h.see("▌ correio ");
    await h.key("i");
    await h.see("Alterar correio");
    await h.type("2");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Nome correio → correio2/);
    await h.key("i");
    await h.see("✓ Alterar grupo");
    await h.key("RETURN");
    await h.key("ARROW_RIGHT");
    await h.see("▌ escritorio ");
    await h.key("i");
    await h.see("Alterar escritorio");
    for (let i = 0; i < 14; i++) await h.key("BACKSPACE");
    await h.type("198.51.100.0/24");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Endereço 203\.0\.113\.0\/24 → 198\.51\.100\.0\/24/);
    await h.key("i");
    await h.see("✓ Alterar alias");
    await h.key("RETURN");
    await h.key("ARROW_RIGHT");
    await h.see("▌ cheio ");
    await h.key("n");
    await h.see("Novo conjunto em Datacenter");
    await h.type("parceiros");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar conjunto");
    await h.key("RETURN");
    await h.see("▌ parceiros ");
    await h.key("e");
    await h.see("Nova entrada em parceiros");
    await h.type("192.0.2.0/28");
    await h.key("RETURN");
    await h.see("Tecle e de novo");
    await h.key("e");
    await h.see("✓ Adicionar entrada");
    await h.key("RETURN");
    await h.pick("parceiros");
    await h.see("192.0.2.0/28");
    await h.key("x");
    await h.see("Tirar entrada de parceiros");
    await h.key("ARROW_DOWN");
    await h.key("RETURN");
    await h.see("Tecle x de novo");
    await h.key("x");
    await h.see("✓ Tirar entrada");
    expect(h.server.sent().map(([request]) => request)).toEqual([`POST ${DC}/groups`, `POST ${DC}/groups`, `PUT ${DC}/aliases/escritorio`, `POST ${DC}/ipset`, `POST ${DC}/ipset/parceiros`, `DELETE ${DC}/ipset/parceiros/192.0.2.0/28`]);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the options of the machine change with the current and the new value", async () => {
    const h = await fixture();
    await h.wall();
    for (let i = 0; i < 2; i++) { await h.key("l"); await h.see(i ? "▌ 0 " : "Nenhuma regra neste nível"); }
    await h.key("ARROW_LEFT");
    await h.see("▌ Firewall ");
    await h.key("i");
    await h.see("Opções do firewall de");
    await h.option("Política de saída", "rejeitar");
    await h.field("Filtro de MAC");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.pages(2);
    for (const part of [/Saída aceitar → rejeitar/, /Filtro de MAC \S+ → \S+/]) expect(text).toMatch(part);
    await h.key("i");
    await h.see("✓ Alterar opções");
    expect(h.asked().options).toMatchObject({ guest: "100", "policy-out": "REJECT" });
    await h.key("RETURN");
    await h.see(/saída rejeitar/);
  });

  // SPECSFY: AC-022
  test("AC-022 a removal says what goes along: one in use is refused with the places, and a set with entries asks for its name", async () => {
    const h = await fixture();
    await h.wall("Grupos", "▌ solto ");
    await h.pick("web");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("web está em uso. Tire daqui antes de remover: regra 3 do datacenter, regra 1 da máquina 100");
    await h.key("ESCAPE");
    await h.pick("solto");
    await h.key("d");
    await h.see("Tecle d de novo");
    expect(await h.pages(2)).toMatch(/Sai junto 0 entrada aceitar DNS/);
    await h.key("d");
    await h.see("✓ Remover grupo");
    await h.key("RETURN");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ cheio ");
    await h.key("d");
    await h.see("Digite o nome cheio");
    expect(h.flat()).toMatch(/Sai junto livre/);
    await h.type("chei");
    await h.key("RETURN");
    await h.see("não confere com cheio");
    await h.type("o");
    await h.key("RETURN");
    await h.see("✓ Remover conjunto");
    expect(h.asked().options).toMatchObject({ force: true });
    expect(h.server.ipsets[DC]!.map((s) => s.name)).toEqual(["gerencia", "vago"]);
  });
});

describe("Keys, states, protection, parity and frames of the firewall", () => {
  // SPECSFY: AC-023
  test("AC-023 the key is in the bar and in the help, with ? and q, and the panel has the keys of its actions", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    await h.key("c");
    expect(h.bar()).toMatch(/ \[ +firewall/);
    await h.key("g");
    await h.key("?");
    await h.see(/\[ +firewall/);
    await h.key("ESCAPE");
    await h.wall();
    for (const part of [/n +criar/, /i +alterar/, /< +subir/, /> +descer/, /w +desligar/, /d +remover/, /←→ +lista/, /l +nível/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
    await h.key("?");
    for (const part of [/< +subir/, /l +nível/, /d +remover/]) expect(h.frame()).toMatch(part);
    await h.key("ESCAPE");
    for (const other of [";", "y", "h", "=", "-", "c"]) { await h.key(other); await h.key("["); await h.see("[ · Firewall · Regras"); }
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 on a VM that is not running, v opens the plan to resume it and [ opens the firewall", async () => {
    for (const vm of ["suspended", "paused"]) {
      const h = await fixture({ before: (server) => { server.vm = vm; } });
      await h.see("scsi0");
      await h.key("v");
      await h.see("Tecle v de novo");
      expect(h.asked()).toMatchObject({ path: ["guest", "resume"], args: ["100"], options: { "dry-run": true } });
      expect(h.frame()).not.toContain("Firewall · Regras");
      await h.key("ESCAPE");
      await h.key("[");
      await h.see("[ · Firewall · Regras");
      expect(h.server.sent()).toEqual([]);
    }
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 80×24: ? and q stay in the bar", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.wall();
    for (const part of [/n +criar/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
  });

  for (const [width, height] of [[80, 24], [120, 40]] as const) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: the mouse does what the keys do`, async () => {
      const h = await fixture({ width, height });
      await h.see("scsi0");
      await h.click("192.0.2.10:8006");
      for (let i = 0; i < 4 && !h.frame().includes("[[] Firewall"); i++) await h.key(PAGE_DOWN);
      await h.click("[[] Firewall");
      await h.see("▌ 0 ");
      const top = async () => { for (let i = 0; i < 8 && !h.frame().includes("[n] "); i++) await h.key(PAGE_UP); };
      await top();
      await h.click("[>] Descer");
      await h.see("Tecle > de novo");
      await h.click("[Esc] Cancelar");
      await top();
      await h.click("[w] Desligar");
      await h.see("Digite o nome da conexão casa");
      await h.click("[Tab] Criar a regra de gerência");
      await h.see("Nova regra em Datacenter");
      await h.click(" Cancelar ");
      await top();
      await h.click("○ Grupos");
      await h.see("▌ solto ");
      for (let i = 0; i < 8 && !h.frame().includes("  web "); i++) await h.key(PAGE_DOWN);
      await h.click("  web ");
      await h.see("▌ web ");
      await top();
      for (let i = 0; i < 8 && !h.frame().includes("○ Nó pve1"); i++) await h.key(PAGE_UP);
      await h.click("○ Nó pve1");
      await h.see("Nenhuma regra neste nível");
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 the 24 commands have the key of the TUI in the parity table", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions.filter((a) => /^proxmox firewall/.test(a.label) || a.command?.[1] === "firewall");
      expect(actions, edition).toHaveLength(24);
      // The key that opens the firewall is of no other action of the tab.
      expect(parityRows(edition).find((row) => row.tui === "proxmox")!.actions.filter((a) => a.key === "[").every((a) => a.label.startsWith("proxmox firewall ")), edition).toBe(true);
      const keyOf = Object.fromEntries(actions.map((a) => [a.command?.slice(2).join(" ") ?? a.label.replace("proxmox firewall ", ""), a.key]));
      expect(keyOf).toEqual({
        show: "[", "rule list": "[", "group list": "[", "group show": "[", "alias list": "[", "ipset list": "[", "ipset show": "[", macros: "n", log: "r",
        "rule add": "n", "rule set": "i", "rule move": "<", "rule remove": "d", "group create": "n", "group set": "i", "group remove": "d", "alias create": "n", "alias set": "i", "alias remove": "d",
        "ipset create": "n", "ipset remove": "d", "ipset add": "e", "ipset delete": "x", "options set": "i",
      });
    }
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: turning the firewall on without a rule for the management is refused until the name of the connection is typed`, async () => {
      const h = await fixture({ width, height, before: uncovered });
      await h.wall("Opções", "▌ Firewall ");
      expect(h.frame()).toContain("○ firewall desligado");
      const header = h.left();
      expect(header).toContain("Gerência sem regra");
      await h.key("w");
      await h.see("Digite o nome da conexão casa");
      expect(h.flat()).toContain("O plano foi recusado: esta mudança pode fechar a porta 8006.");
      expect(h.asked().options["allow-lockout"]).toBeUndefined();
      await h.pinned("firewall-turn-on");
      await h.type("cas");
      await h.key("RETURN");
      await h.see("não confere com casa");
      expect(h.server.sent()).toEqual([]);
      await h.type("a");
      await h.key("RETURN");
      await h.see("✓ Alterar opções");
      expect(h.asked()).toEqual({ path: ["firewall", "options", "set"], args: [], options: { connection: "casa", enable: true, "allow-lockout": true, yes: true } });
      expect(h.server.sent()).toEqual([[`PUT ${DC}/options`, { enable: "1" }]]);
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 the refusal offers the rule of the management, already filled in, and with it the firewall turns on without the name", async () => {
    const h = await fixture({ before: uncovered });
    await h.wall("Opções", "▌ Firewall ");
    await h.key("w");
    await h.see("Digite o nome da conexão casa");
    await h.key("TAB");
    await h.see("Nova regra em Datacenter");
    for (const part of [/◉ entrada/, /◉ aceitar/, /Protocolo +tcp/, /Porta de destino +8006/, /◉ no começo/]) expect(h.frame()).toMatch(part);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✓ Criar regra");
    expect(h.server.rules[`${DC}/rules`]![0]).toMatchObject({ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006" });
    await h.key("RETURN");
    await h.key("w");
    await h.see("Tecle w de novo");
    await h.key("w");
    await h.see("✓ Alterar opções");
    expect(h.asked().options["allow-lockout"]).toBeUndefined();
  });

  // SPECSFY: AC-023
  test("AC-023 taking out, turning off or changing the rule that covers the management also asks for the name", async () => {
    const h = await fixture();
    await h.wall();
    for (const key of ["d", "w"]) {
      await h.key(key);
      await h.see("Digite o nome da conexão casa");
      await h.key("ESCAPE");
    }
    await h.key("i");
    await h.see("Alterar regra 0");
    await h.option("Ação", "descartar");
    await h.key("RETURN");
    await h.see("Digite o nome da conexão casa");
    await h.type("casa");
    await h.key("RETURN");
    await h.see("✓ Alterar regra");
    expect(h.asked().options).toMatchObject({ action: "DROP", "allow-lockout": true });
  });

  // SPECSFY: AC-023
  test("AC-023 with the firewall of the datacenter off, every level says that the rules are not in effect", async () => {
    const h = await fixture({ before: (server) => { server.options[DC]!.enable = 0; } });
    const text = () => h.left();
    await h.wall();
    expect(text()).toContain("O firewall do datacenter está desligado: as regras existem, mas não valem");
    await h.key("l");
    await h.see("Nenhuma regra neste nível");
    expect(text()).toContain("O firewall do datacenter está desligado");
    await h.key("l");
    await h.see("▌ 0 ");
    expect(text()).toContain("O firewall do datacenter está desligado");
  });

  // SPECSFY: AC-023
  test("AC-023 reading, an empty list and a node that does not answer", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => {
      server.nodes = [{ node: "pve0", status: "offline" }, { node: "pve1", status: "offline" }];
      server.aliases[DC] = [];
      server.holdReads = new Promise((resolve) => { free = resolve; });
    } });
    await h.see("web-01");
    await h.key("[");
    await h.see("… Lendo o firewall");
    free();
    await h.see("▌ 0 ");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("Nenhum alias neste nível");
    expect(h.left()).toContain("Um alias dá nome a um endereço");
    await h.key("l");
    await h.see("O nó pve1 não responde");
    expect(h.bar()).not.toMatch(/n +criar/);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a read that fails says the cause, and the lack of permission names the privilege`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.fail[`GET ${DC}/rules`] = { status: 403, message: "Permission check failed" }; } });
      await h.wall("Regras", "✗ com erro");
      expect(h.flat()).toContain("O token não tem permissão para isto.");
      expect(h.flat()).toContain("Sys.Audit em /");
      expect(h.bar()).not.toMatch(/n +criar/);
      h.server.fail = { [`GET ${DC}/rules`]: { status: 500, message: "got timeout" } };
      await h.key("u");
      await h.see("(status 500)");
      h.server.fail = {};
      await h.key("u");
      await h.see("▌ 0 ");
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 values that Proxmox would not take are refused in the form, before any request", async () => {
    const h = await fixture();
    await h.wall();
    await h.key("n");
    await h.see("Nova regra em Datacenter");
    await h.key("RETURN");
    await h.see("✗ Escolha uma macro da lista");
    await h.option("O que casa", "Protocolo e portas");
    await h.field("Porta de destino");
    await h.type("80-90");
    await h.key("RETURN");
    await h.see("✗ Porta pede um protocolo");
    await h.type("tcp");
    await h.key("RETURN");
    await h.see("✗ Escreva a faixa com dois-pontos");
    await h.key("ESCAPE");
    for (let i = 0; i < 2; i++) await h.key("ARROW_RIGHT");
    await h.see("▌ escritorio ");
    await h.key("n");
    await h.see("Novo alias em Datacenter");
    await h.type("1x");
    await h.key("RETURN");
    await h.see("✗ Comece com uma letra");
    expect(h.server.sent()).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: frames of the rules of the datacenter and of the machine`, async () => {
      const h = await fixture({ width, height });
      await h.wall();
      await h.pinned("firewall-datacenter");
      await h.key("l");
      await h.see("Nenhuma regra neste nível");
      await h.key("l");
      await h.see("▌ 0 ");
      await h.pinned("firewall-machine");
    }, LONG);

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-023
      test(`AC-023 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long texts keep the panels whole in every state, and no text has the color of its ground`, async () => {
        const long = "um-nome-bem-comprido-de-alias-para-ver-onde-a-linha-quebra-64";
        const h = await fixture({ width, height, en, theme, before: (server) => {
          uncovered(server);
          server.aliases[DC]!.push({ name: long, cidr: "2001:db8:1234:5678:9abc:def0:1234:5678/128", comment: "Um comentário que não cabe em uma linha de nenhum terminal de oitenta colunas, para ver onde ele quebra" });
          server.rules[`${DC}/rules`]!.push({ type: "in", action: "REJECT", proto: "tcp", dport: "80,443,8000:8100,9000,9001,9002,9003,9004,9005", sport: "1024:65535", source: long, dest: "2001:db8:1234:5678:9abc:def0:1234:5678/128", iface: "vmbr0", log: "warning", enable: 1, comment: "Um comentário que também não cabe em uma linha" }, { type: "forward", action: "DROP", enable: 1 });
        } });
        /** Every line of the panels has as many columns as the terminal lets, and nothing is drawn as a key or a hole. */
        const whole = (state: string) => {
          const lines = h.frame().split("\n").slice(3, height - 1);
          for (const line of lines.filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), `${state}\n${h.frame()}`).toMatch(/[│╮╯]$/);
          expect(h.frame(), state).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
          for (const { spans } of h.ui.captureSpans().lines) for (const span of spans) if (/[\p{L}\d]/u.test(span.text) && span.bg.a > 0) expect(span.fg.equals(span.bg), `${state}: ${span.text}`).toBe(false);
        };
        await h.see("scsi0");
        await h.key("[");
        await h.see("▌ 0 ");
        whole("rules");
        for (let i = 0; i < 4; i++) await h.key("j");
        whole("long rule");
        await h.key(PAGE_DOWN);
        whole("long rule scrolled");
        await h.key("n");
        await h.see(en ? "New rule on Datacenter" : "Nova regra em Datacenter");
        whole("new rule");
        await h.key("RETURN");
        whole("form with an error");
        await h.key("ESCAPE");
        await h.key("<");
        await h.see(en ? "Press < again" : "Tecle < de novo");
        whole("move");
        h.server.fail[`PUT ${DC}/rules/4`] = { status: 500, message: "got timeout" };
        await h.key("<");
        await h.see(en ? "✗ Move rule" : "✗ Mover regra");
        whole("failure");
        await h.key("ESCAPE");
        for (const first of ["▌ solto ", "▌ escritorio ", "▌ cheio ", "▌ Firewall "]) {
          await h.key("ARROW_RIGHT");
          await h.see(first);
          await Bun.sleep(150);
          await h.draw();
          whole(first);
          await h.key(first === "▌ Firewall " ? "i" : "n");
          await h.see(first === "▌ Firewall " ? (en ? "Options of the firewall" : "Opções do firewall") : en ? "on Datacenter" : "em Datacenter");
          whole(`${first} form`);
          await h.key("ESCAPE");
        }
        await h.key("w");
        await h.see(en ? "Type the name of the connection casa" : "Digite o nome da conexão casa");
        whole("lockout");
        await h.key("ESCAPE");
        await h.key("l");
        await h.see(en ? "Node pve1" : "Nó pve1");
        await h.key("r");
        await h.see("SRC=");
        whole("log");
      }, LONG);
    }
  }

  // SPECSFY: AC-023
  test("AC-023 without a privilege in the answer, the advice names each one with its path, and the ones of the log", () => {
    // The language is the one of the process: the advice is the text of the key, checked in the two languages.
    expect(wallFailure({ kind: "forbidden", message: "Permission check failed" }).fix).toBe(tr("px.fw.needs"));
    const pt = tr("px.fw.needs", {}, "pt-BR");
    for (const part of ["Sys.Audit", "Sys.Modify", "em / para o datacenter", "/nodes/<nó>", "VM.Audit e VM.Config.Network em /vms/<número>", "Sys.Syslog em /nodes/<nó>", "VM.Console em /vms/<número>"]) expect(pt).toContain(part);
    const en = tr("px.fw.needs", {}, "en");
    for (const part of ["Sys.Audit", "Sys.Modify", "on / for the datacenter", "/nodes/<node>", "VM.Audit and VM.Config.Network on /vms/<number>", "Sys.Syslog on /nodes/<node>", "VM.Console on /vms/<number>"]) expect(en).toContain(part);
  });

  // SPECSFY: AC-023
  test("AC-023 every text of the firewall exists in the two languages, out of the ones the web loads", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.fw."));
    expect(keys.length).toBeGreaterThan(100);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
    }
  });
});
