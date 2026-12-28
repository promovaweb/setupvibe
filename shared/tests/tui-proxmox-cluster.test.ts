/**
 * Cluster and high availability of Proxmox in the TUI (spec 0103, FR-007,
 * AC-021 to AC-023): the state of the cluster with its votes, the four lists
 * with their detail, every change with plan, confirmation, progress and
 * result, the guide to join a cluster, which never sends, and what a
 * connection cannot do.
 *
 * The server is a fake that keeps the cluster as Proxmox does, over `fetch` or,
 * for a local connection, over the runner of `pvesh`; the database and the
 * vault live in a temporary folder. No test reaches a network, a Proxmox server
 * or the real `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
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
import { ACCESS_KEYS } from "../tui/proxmox-access";
import { BACKUP_KEYS } from "../tui/proxmox-backups";
import { CLOUD_KEY } from "../tui/proxmox-cloudinit";
import { clusterFailure, CLUSTER_KEYS } from "../tui/proxmox-cluster";
import { CONSOLE_KEY } from "../tui/proxmox-console";
import { PROVISION_KEYS } from "../tui/proxmox-create";
import * as data from "../tui/proxmox-data";
import { WALL_KEYS } from "../tui/proxmox-firewall";
import { HARDWARE_KEYS } from "../tui/proxmox-hardware";
import { JOB_KEYS } from "../tui/proxmox-jobs";
import { LIFECYCLE_KEYS } from "../tui/proxmox-lifecycle";
import { MEDIA_KEYS } from "../tui/proxmox-media";
import { NETWORK_KEYS } from "../tui/proxmox-network";
import { STORAGE_KEYS } from "../tui/proxmox-storage";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const PAGE_UP = "\x1b[5~";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const UPID = "UPID:pve1:0000AAAA:0000BBBB:676E0000:clustercreate:lab:root@pam:";
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

type Row = Record<string, any>;

/** The cluster `lab`: pve1 answers the connection, pve2 is online and pve3 is off. */
function cluster() {
  const self = {
    name: "lab",
    quorate: 1,
    nodes: [
      { name: "pve1", nodeid: 1, ip: "10.10.0.11", local: 1, online: 1 },
      { name: "pve2", nodeid: 2, ip: "10.10.0.12", local: 0, online: 1 },
      { name: "pve3", nodeid: 3, ip: "10.10.0.13", local: 0, online: 0 },
    ] as Row[],
    options: { keyboard: "pt-br", mac_prefix: "BC:24:11", migration: { type: "secure", network: "10.0.0.0/8" }, http_proxy: "http://ana:Pr0xy-S3nha!@proxy.example.com:3128/", description: "Laboratório\nda sede", crs: { ha: "static" } } as Row,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running" },
      { vmid: 101, type: "lxc", node: "pve2", name: "dns", status: "stopped" },
      { vmid: 102, type: "qemu", node: "pve2", name: "banco", status: "running" },
      { vmid: 103, type: "qemu", node: "pve3", name: "antiga", status: "unknown" },
      { vmid: 900, type: "qemu", node: "pve1", name: "modelo", status: "stopped", template: 1 },
    ] as Row[],
    resources: [
      { sid: "vm:100", type: "vm", state: "started", group: "principal", max_restart: 2, max_relocate: 3, comment: "Site", digest: "d1" },
      { sid: "vm:102", type: "vm", state: "started", digest: "d1" },
    ] as Row[],
    /** State of a resource as the manager sees it, when it is not the one asked for. */
    states: { "vm:102": "error" } as Record<string, string>,
    groups: [
      { group: "principal", type: "group", nodes: "pve1:2,pve2:1", restricted: 1, comment: "Produção", digest: "g1" },
      { group: "vago", type: "group", nodes: "pve3", nofailback: 1, digest: "g1" },
    ] as Row[],
    /** Proxmox VE 9 has rules in the place of the groups. */
    rules: false,
    moved: null as Row | null,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    hold: undefined as Promise<void> | undefined,
    holdReads: undefined as Promise<void> | undefined,
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ method, path, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      const { delete: gone = "", digest: _, ...values } = form;
      const change = (row: Row) => { Object.assign(row, values); for (const name of gone.split(",").filter(Boolean)) delete row[name]; return ok(); };

      if (path === "/nodes") return ok(self.nodes.map((n) => ({ node: n.name, status: n.online ? "online" : "offline", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB })));
      if (path === "/cluster/status") return ok([...(self.name ? [{ type: "cluster", name: self.name, nodes: self.nodes.length, quorate: self.quorate }] : []), ...self.nodes.map((n) => ({ type: "node", ...n }))]);
      if (path === "/cluster/config/nodes") return ok(self.nodes.map((n) => ({ name: n.name, node: n.name, nodeid: String(n.nodeid), quorum_votes: "1", ring0_addr: n.ip, ring1_addr: n.ip.replace("10.10.", "10.20.") })));
      if (path === "/cluster/config/join") return ok({ preferred_node: "pve1", totem: { cluster_name: self.name }, nodelist: self.nodes.map((n) => ({ name: n.name, nodeid: String(n.nodeid), quorum_votes: "1", pve_addr: n.ip, pve_fp: FINGERPRINT })) });
      if (path === "/cluster/config" && method === "POST") { self.name = form.clustername!; return ok(UPID); }
      if (path.startsWith("/nodes/pve1/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
      if (path.startsWith("/cluster/config/nodes/")) { self.nodes = self.nodes.filter((n) => !path.endsWith(`/${n.name}`)); return ok(); }
      if (path === "/cluster/options") return method === "GET" ? ok(self.options) : change(self.options);
      if (path === "/cluster/resources") return ok(form.type === "storage" ? [] : self.guests.map((g) => ({ cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...g })));
      if (path === "/cluster/ha/status/current") return ok([
        { type: "quorum", node: "pve1", status: "OK", quorate: self.quorate },
        { type: "master", node: "pve2", status: "pve2 (active, Sun Dec 27 10:00:00 2026)" },
        { type: "lrm", node: "pve1", status: "pve1 (active, Sun Dec 27 10:00:00 2026)" },
        { type: "lrm", node: "pve3", status: "pve3 (old timestamp - dead?, Sun Dec 27 09:00:00 2026)" },
        ...self.resources.map((r) => ({ type: "service", sid: r.sid, node: self.guests.find((g) => r.sid.endsWith(`:${g.vmid}`))?.node, state: self.states[r.sid] ?? r.state ?? "started" })),
      ]);
      if (path === "/cluster/ha/groups" && self.rules) return Response.json({ data: null, message: "cannot index groups: ha groups have been migrated to rules" }, { status: 500 });
      for (const [base, list, id] of [["/cluster/ha/resources", "resources", "sid"], ["/cluster/ha/groups", "groups", "group"]] as const) {
        if (path === base) { if (method === "GET") return ok(self[list]); self[list].push(values); return ok(); }
        if (!path.startsWith(`${base}/`)) continue;
        const [name, action] = path.slice(base.length + 1).split("/");
        if (action) return ok(self.moved);
        if (method === "DELETE") { self[list] = self[list].filter((r) => r[id] !== name); return ok(); }
        return change(self[list].find((r) => r[id] === name)!);
      }
      const what = path.match(/^\/nodes\/\w+\/(?:qemu|lxc)\/(\d+)\/([\w/]+)$/);
      if (what?.[2] === "status/current") return ok({ vmid: Number(what[1]), status: "running", qmpstatus: "running", cpus: 2 });
      if (what?.[2] === "snapshot") return ok([{ name: "current" }]);
      if (what?.[2] === "config") return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: "local-lvm:vm-100-disk-0,size=32G" });
      return ok([]);
    },
    async answer(method: string, path: string, form: Record<string, string>): Promise<Response> {
      if (method !== "GET") await self.hold;
      else if (/^\/cluster\/(ha|options|config|status)/.test(path)) await self.holdReads;
      return self.handle(method, path, form);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      return self.answer(init.method, decodeURIComponent(at.pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
    },
    /** The runner of `pvesh`, which never runs it. */
    run: async (command: string[]) => {
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await (await self.answer(VERBS[command[1]!]!, command[2]!, form)).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
  };
  return self;
}
type Server = ReturnType<typeof cluster>;

/** A server that is in no cluster. */
const alone = (server: Server) => { server.name = ""; server.nodes = server.nodes.slice(0, 1).map((n) => ({ ...n, nodeid: 0 })); server.guests = server.guests.slice(0, 1); server.resources = []; server.groups = []; };
const inquorate = (server: Server) => { server.quorate = 0; server.nodes[1]!.online = 0; };

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; /** The connection runs `pvesh` on the node, as root. */ local?: boolean; before?: (server: Server) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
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
  const deps = { db, fetch: server.fetch as never, run: server.run as never, isRoot: () => true, which: () => local, now: () => new Date("2026-12-27T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection(local ? { name: "casa", local: true } : { name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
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
    for (let i = 0; i < 40 && !on(); i++) await key("ARROW_RIGHT");
    if (!on()) throw new Error(`${value} is not chosen:\n${frame()}`);
  };
  /** Opens the cluster of the server on a list, and waits for it. */
  const open = async (list = "Nós", first: string | RegExp = "▌ pve1 ") => {
    await see("scsi0");
    await key("]");
    await see("] · Cluster · ");
    await see(/\d\/\d|não está num cluster|not in a cluster|✗/);
    for (let i = 0; i < 4 && !frame().includes(`Cluster · ${list}`); i++) await key("ARROW_RIGHT");
    await see(first);
  };
  /** Selects a line with the arrows. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name} `);
    for (let i = 0; i < 20; i++) await key("k");
    for (let i = 0; i < 20 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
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
  return { ui, server, run, width, height, frame, flat, left, draw, see, key, type, click, pages, field, option, open, pick, bar, asked, pinned };
}
type Harness = Awaited<ReturnType<typeof fixture>>;

/** Fills the guide of the entry in a cluster and asks for its plan. */
async function guide(h: Harness, title = "Entrar num cluster") {
  await h.key("e");
  await h.see(title);
  await h.type("10.10.0.21");
  await h.key("TAB");
  await h.type(FINGERPRINT);
}

describe("The cluster of Proxmox in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the key opens the nodes with the name, the quorum and the votes, and the arrows go through the four lists`, async () => {
      const h = await fixture({ width, height });
      await h.open();
      expect(h.frame()).toContain("] · Cluster · Nós · 3");
      expect(h.left()).toMatch(/● lab · com quórum/);
      expect(h.left()).toMatch(/Votos ━+ 2\/3/);
      for (const [list, first] of [["Alta disponibilidade · 2", "▌ web-01 (100) "], ["Grupos · 2", "▌ principal "], ["Opções", "▌ Teclado "], ["Nós · 3", "▌ pve1 "]] as const) {
        await h.key("ARROW_RIGHT");
        await h.see(first);
        expect(h.frame()).toContain(`Cluster · ${list}`);
      }
      await h.key("ARROW_LEFT");
      await h.see("▌ Teclado ");
      expect(h.server.sent()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · ");
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 each node has its state, votes, address and links, and the one of the connection has a mark", async () => {
    const h = await fixture();
    await h.open();
    for (const part of [/pve1 .*● online/, /pve3 .*✗ offline/]) expect(h.frame()).toMatch(part);
    expect(h.left()).toContain("◆ esta conexão");
    const text = await h.pages(2);
    for (const part of [/Id no corosync 1/, /Endereço 10\.10\.0\.11/, /Votos 1/, /10\.10\.0\.11/, /10\.20\.0\.11/]) expect(text).toMatch(part);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: a resource has the state that was asked for and the present one, the node, the group and the limits`, async () => {
      const h = await fixture({ width, height });
      await h.open("Alta disponibilidade", "▌ web-01 (100) ");
      expect(h.left()).toMatch(/Mestre pve2 · ● ativo/);
      expect(h.frame()).toMatch(/web-01 \(100\) .*● ligada/);
      const text = await h.pages(3);
      for (const part of [/Estado pedido ligada/, /Estado atual ● ligada/, /Nó pve1/, /Grupo principal/, /Reinícios 2/, /Realocações 3/, /Comentário Site/]) expect(text).toMatch(part);
      await h.pick("banco");
      expect(h.left()).toMatch(/banco \(102\) +✗ com erro/);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 a group has its nodes with the priorities, its marks and who uses it", async () => {
    const h = await fixture();
    await h.open("Grupos", "▌ principal ");
    const text = await h.pages(2);
    for (const part of [/Nós pve1:2, pve2:1/, /Restrito sim/, /Não volta não/, /Usado por web-01 \(100\)/, /Comentário Produção/]) expect(text).toMatch(part);
    await h.pick("vago");
    for (const part of [/Nós pve3/, /Restrito não/, /Não volta sim/, /Usado por sem uso/]) expect(h.flat()).toMatch(part);
  });

  // SPECSFY: AC-021
  test("AC-021 the options have the value, the default and the ones that are only read, and the credential of the proxy is on no frame", async () => {
    const h = await fixture({ height: 60 });
    await h.open("Opções", "▌ Teclado ");
    for (const part of [/Teclado .*◆ definida/, /Tarefas ao mesmo tempo .*○ padrão/, /crs .*◇ só leitura/]) expect(h.frame()).toMatch(part);
    expect(h.left()).toContain("ha=static");
    expect(h.flat()).toMatch(/Valor pt-br/);
    expect(h.flat()).toMatch(/Padrão o Proxmox escolhe/);
    await h.pick("Proxy HTTP");
    expect(h.flat()).toContain("http://***@proxy.example.com:3128/");
    expect(h.frame()).not.toContain("Pr0xy-S3nha!");
    await h.key("i");
    await h.see("Opções do datacenter");
    for (let i = 0; i < 14; i++) { await h.key("TAB"); expect(h.frame()).not.toContain("Pr0xy-S3nha!"); }
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 only the open list is read, and the filter looks in what the rows show", async () => {
    const h = await fixture();
    const read = spyOn(data, "readClusterList");
    cleanup.push(() => read.mockRestore());
    await h.open();
    // The nodes come with the state.
    expect(read.mock.calls).toEqual([]);
    await h.key("/");
    await h.type("10.10.0.12");
    expect(h.frame()).toContain("Nós · 1/3");
    expect(h.frame()).toContain("▌ pve2 ");
    await h.key("RETURN");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Nós · 3");
    await h.key("/");
    await h.type("zzz");
    expect(h.frame()).toContain("Nada corresponde ao filtro");
    await h.key("ESCAPE");
    await h.key("ARROW_RIGHT");
    await h.see("▌ web-01 (100) ");
    expect(new Set(read.mock.calls.map((c) => c[1]))).toEqual(new Set(["ha"]));
    await h.key("/");
    await h.type("banco");
    expect(h.frame()).toContain("Alta disponibilidade · 1/2");
  });

  // SPECSFY: AC-021
  test("AC-021 a server alone says that there is no cluster, and offers to create one and the guide to join one", async () => {
    const h = await fixture({ before: alone });
    await h.open();
    expect(h.left()).toContain("Este servidor não está num cluster");
    for (const part of ["[n] Criar cluster", "[e] Entrar num cluster"]) expect(h.frame()).toContain(part);
    for (const part of [/n +criar/, /e +entrar/]) expect(h.bar()).toMatch(part);
    expect(h.frame()).not.toMatch(/[◉○] (Alta disponibilidade|Grupos)/);
    await h.key("ARROW_RIGHT");
    await h.see("▌ Teclado ");
  });

  // SPECSFY: AC-021
  test("AC-021 a server that has rules in the place of the groups says so, and offers no group", async () => {
    const h = await fixture({ before: (server) => { server.rules = true; } });
    await h.open("Grupos", "Este servidor não tem mais grupos");
    expect(h.left()).toContain("regras de afinidade");
    expect(h.bar()).not.toMatch(/n +criar/);
    await h.key("n");
    expect(h.frame()).not.toContain("Novo grupo");
    await h.key("ARROW_LEFT");
    await h.see("▌ web-01 (100) ");
    await h.key("i");
    await h.see("Alterar web-01 (100)");
    expect(h.frame()).not.toMatch(/│ {2}Grupo /);
  });

  // SPECSFY: AC-021
  test("AC-021 the data another node needs to join is one key away, with the command and no secret", async () => {
    const h = await fixture();
    await h.open();
    await h.key("e");
    await h.see("Dados de entrada · lab");
    const text = await h.pages(1);
    for (const part of [/Endereço 10\.10\.0\.11/, /Nó pve1/, /AB:AB:AB/, /pvecm add 10\.10\.0\.11/]) expect(text).toMatch(part);
    await h.key("ESCAPE");
    await h.see("▌ pve1 ");
    expect(h.server.sent()).toEqual([]);
  });
});

describe("Changing the cluster in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a machine goes into the high availability through plan, confirmation, progress and result`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.open("Alta disponibilidade", "▌ web-01 (100) ");
      await h.key("n");
      await h.see("Pôr na alta disponibilidade");
      await h.type("dns");
      expect(h.frame()).toContain("◉ dns (101)");
      // The ones that are already in it and the templates stay out.
      expect(h.frame()).not.toMatch(/[◉○] (web-01|banco|modelo) \(/);
      await h.field("Grupo");
      await h.key("ARROW_RIGHT");
      await h.pinned("cluster-ha-form");
      await h.key("RETURN");
      await h.see("Tecle n de novo");
      const text = await h.pages(3);
      for (const part of [/A máquina está desligada, e a alta disponibilidade liga a máquina/, /Estado pedido ligada/, /Grupo principal/, /Reinícios 1/, /POST \/cluster\/ha\/resources/]) expect(text).toMatch(part);
      expect(h.server.sent()).toEqual([]);
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key("n");
      expect(h.frame()).toContain("Em andamento · Pôr na alta disponibilidade");
      expect(h.frame()).toMatch(/━+ *0\/2/);
      free();
      await h.see("✓ Pôr na alta disponibilidade");
      expect(h.asked()).toEqual({ path: ["ha", "resource", "add"], args: ["101"], options: { connection: "casa", state: "started", group: "principal", "max-restart": "1", "max-relocate": "1", yes: true } });
      expect(h.server.sent()).toEqual([["POST /cluster/ha/resources", { sid: "ct:101", state: "started", group: "principal", max_restart: "1", max_relocate: "1" }]]);
      await h.key("RETURN");
      await h.see("▌ dns (101) ");
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 a change of a resource has the present and the new value, and without a change it says so and does not run", async () => {
    const h = await fixture();
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    await h.key("i");
    await h.see("Alterar web-01 (100)");
    await h.key("RETURN");
    await h.see("Nada mudou");
    expect(h.run).not.toHaveBeenCalled();
    await h.option("Estado pedido", "desligada");
    await h.option("Grupo", "Nenhum");
    await h.field("Reinícios");
    await h.key("BACKSPACE");
    await h.type("x");
    await h.key("RETURN");
    await h.see("✗ Use um número inteiro");
    await h.key("BACKSPACE");
    await h.type("5");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.pages(2);
    for (const part of [/A alta disponibilidade desliga a máquina/, /Estado pedido ligada → desligada/, /Grupo principal → nenhum/, /Reinícios 2 → 5/]) expect(text).toMatch(part);
    await h.key("i");
    await h.see("✓ Alterar na alta disponibilidade");
    expect(h.asked().options).toEqual({ connection: "casa", state: "stopped", group: "", "max-restart": "5", yes: true });
    expect(h.server.sent()).toEqual([["PUT /cluster/ha/resources/vm:100", { state: "stopped", max_restart: "5", delete: "group" }]]);
  });

  // SPECSFY: AC-022
  test("AC-022 a machine migrates and is relocated only to a node that can take it", async () => {
    const h = await fixture();
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    await h.key("m");
    await h.see("Migrar web-01 (100)");
    // pve1 is where it is, and pve3 is off and out of the restricted group.
    expect(h.frame()).toContain("pve2");
    expect(h.frame()).not.toMatch(/[◉○] pve[13]/);
    await h.key("RETURN");
    await h.see("Tecle m de novo");
    expect(h.flat()).toMatch(/Nó pve1 → pve2/);
    await h.key("m");
    await h.see("✓ Migrar");
    expect(h.flat()).toContain("foi pedida");
    await h.key("RETURN");
    await h.key("r");
    await h.see("Realocar web-01 (100)");
    await h.key("RETURN");
    await h.see("Tecle r de novo");
    expect(h.flat()).toContain("A máquina é desligada e ligada de novo em pve2");
    await h.key("r");
    await h.see("✓ Realocar");
    expect(h.server.sent()).toEqual([["POST /cluster/ha/resources/vm:100/migrate", { node: "pve2" }], ["POST /cluster/ha/resources/vm:100/relocate", { node: "pve2" }]]);
  });

  // SPECSFY: AC-022
  test("AC-022 a move that a rule keeps from happening is a failure, with what is in the way", async () => {
    const h = await fixture({ before: (server) => { server.moved = { "blocking-resources": [{ sid: "vm:102", cause: "resource-affinity" }] }; } });
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    await h.key("m");
    await h.see("Migrar web-01 (100)");
    await h.key("RETURN");
    await h.see("Tecle m de novo");
    await h.key("m");
    await h.see("✗ Migrar");
    expect(h.flat()).toContain("A máquina não vai para pve2");
    expect(h.flat()).toContain("vm:102");
  });

  // SPECSFY: AC-022
  test("AC-022 a group is created and changed with the nodes and their priorities", async () => {
    const h = await fixture();
    await h.open("Grupos", "▌ principal ");
    await h.key("n");
    await h.see("Novo grupo");
    await h.key("RETURN");
    await h.see("✗ Comece por uma letra");
    await h.type("reserva");
    await h.key("RETURN");
    await h.see("✗ Escolha ao menos um nó");
    await h.field("Nós");
    await h.key(" ");
    await h.key("ARROW_DOWN");
    await h.key(" ");
    await h.field("Prioridade de pve2");
    await h.type("7");
    await h.option("Restrito", "Sim");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    expect(await h.pages(1)).toMatch(/Nós pve2:7, pve1/);
    await h.key("n");
    await h.see("✓ Criar grupo");
    expect(h.asked()).toEqual({ path: ["ha", "group", "create"], args: ["reserva"], options: { connection: "casa", nodes: "pve2:7,pve1", restricted: true, yes: true } });
    await h.key("RETURN");
    await h.see("▌ reserva ");
    await h.pick("principal");
    await h.key("i");
    await h.see("Alterar principal");
    await h.option("Restrito", "Não");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    expect(h.flat()).toMatch(/Restrito sim → não/);
    expect(h.flat()).toContain("A alta disponibilidade pode mover o que está no grupo");
    await h.key("i");
    await h.see("✓ Alterar grupo");
    expect(h.asked().options).toEqual({ connection: "casa", "no-restricted": true, yes: true });
  });

  // SPECSFY: AC-022
  test("AC-022 the form of the options opens with the present values, and only what changed is sent", async () => {
    const h = await fixture();
    await h.open("Opções", "▌ Teclado ");
    await h.key("i");
    await h.see("Opções do datacenter");
    expect(h.frame()).toContain("pt-br");
    await h.key("RETURN");
    await h.see("Nada mudou");
    await h.option("Tipo da migração", "sem criptografia");
    await h.field("Rede da migração");
    await h.key("BACKSPACE");
    await h.key("RETURN");
    await h.see("✗ Use a rede com o tamanho");
    await h.type("16");
    await h.key("RETURN");
    await h.see("Tecle i de novo");
    const text = await h.pages(2);
    for (const part of [/a memória das máquinas vai sem criptografia/, /Tipo da migração segura → sem criptografia/, /Rede da migração 10\.0\.0\.0\/8 → 10\.0\.0\.0\/16/]) expect(text.replace("migraçã o", "migração")).toMatch(part);
    await h.key("i");
    await h.see("✓ Alterar opções");
    expect(h.asked()).toEqual({ path: ["cluster", "options", "set"], args: [], options: { connection: "casa", "migration-type": "insecure", "migration-network": "10.0.0.0/16", yes: true } });
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 a removal: a resource goes out, a group in use is refused with who uses it, and an empty one goes", async () => {
    const h = await fixture();
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    await h.pick("banco (102)");
    await h.key("d");
    await h.see("Tecle d de novo");
    expect(h.flat()).toContain("deixa de ser vigiada");
    await h.key("d");
    await h.see("✓ Tirar da alta disponibilidade");
    await h.key("RETURN");
    await h.key("ARROW_RIGHT");
    await h.see("▌ principal ");
    await h.key("d");
    await h.see("✗ O plano foi recusado");
    expect(h.flat()).toContain("O grupo principal está em uso. Tire dele primeiro: vm:100");
    await h.key("ESCAPE");
    await h.pick("vago");
    await h.key("d");
    await h.see("Tecle d de novo");
    await h.key("d");
    await h.see("✓ Remover grupo");
    expect(h.server.sent()).toEqual([["DELETE /cluster/ha/resources/vm:102", {}], ["DELETE /cluster/ha/groups/vago", {}]]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the guide to join a cluster shows the plan, the warnings and pvecm add, with no hidden field and nothing sent`, async () => {
      const h = await fixture({ width, height, before: alone });
      await h.open();
      await guide(h);
      expect(h.frame()).not.toContain("•");
      expect(h.frame()).not.toMatch(/senha|password/i);
      await h.key("RETURN");
      await h.see("pvecm add 10.10.0.21");
      await h.pinned("cluster-join-plan");
      expect(h.asked()).toEqual({ path: ["cluster", "join"], args: [], options: { connection: "casa", hostname: "10.10.0.21", fingerprint: FINGERPRINT, "dry-run": true } });
      expect(h.bar()).not.toMatch(/confirmar/);
      expect(h.frame()).not.toContain("Tecle e de novo");
      const text = await h.pages(4);
      for (const part of [/Rode no nó pve1, como root/, /não pode ter nenhuma máquina/, /web-01 \(100\)/, /é trocada pela do cluster/, /A conexão cai durante a entrada/]) expect(text).toMatch(part);
      // Neither the key of the action nor any other runs it.
      await h.key("e");
      await h.key("e");
      expect(h.run.mock.calls.every(([request]) => request.options["dry-run"] === true)).toBe(true);
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 the guide goes back to its form as it was filled, and refuses what is not an address or a fingerprint", async () => {
    const h = await fixture({ before: alone });
    await h.open();
    await h.key("e");
    await h.see("Entrar num cluster");
    await h.type("https://x");
    await h.key("RETURN");
    await h.see("✗ Use o endereço ou o nome do nó");
    for (let i = 0; i < 9; i++) await h.key("BACKSPACE");
    await h.type("10.10.0.21");
    await h.key("RETURN");
    await h.see("✗ São 32 pares");
    await h.type(FINGERPRINT);
    await h.key("RETURN");
    await h.see("pvecm add");
    await h.key("RETURN");
    await h.see("Endereço do cluster");
    expect(h.frame()).toContain("10.10.0.21");
  });

  // SPECSFY: AC-022
  test("AC-022 a failure of the command shows the cause, and Enter brings the form back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.fail["POST /cluster/ha/groups"] = { status: 403, message: "Permission check failed (/, Sys.Console)" }; } });
    await h.open("Grupos", "▌ principal ");
    await h.key("n");
    await h.see("Novo grupo");
    await h.type("reserva");
    await h.field("Nós");
    await h.key(" ");
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    await h.key("n");
    await h.see("✗ Criar grupo");
    expect(h.flat()).toContain("O token não tem permissão para isto.");
    expect(h.flat()).toContain("Sys.Console em /");
    await h.key("RETURN");
    await h.see("Novo grupo");
    expect(h.frame()).toContain("reserva");
    expect(h.frame()).toContain("■ pve1");
  });
});

describe("Keys, states, protection, parity and frames of the cluster", () => {
  // SPECSFY: AC-023
  test("AC-023 the key of the cluster takes no key of the tab", async () => {
    const maps = { LIFECYCLE_KEYS, BACKUP_KEYS, JOB_KEYS, HARDWARE_KEYS, MEDIA_KEYS, PROVISION_KEYS, NETWORK_KEYS, STORAGE_KEYS, ACCESS_KEYS, WALL_KEYS };
    for (const [name, keys] of Object.entries(maps)) expect(Object.values(keys) as string[], name).not.toContain(CLUSTER_KEYS.panel);
    // The power actions, the filters, the servers and the ones of the whole program.
    const loose = ["S", "s", "R", "z", "v", "x", "a", "c", "e", "f", "g", "j", "k", "t", "u", "/", "?", "q", "L", "T", "E", "P", CLOUD_KEY, CONSOLE_KEY];
    expect(loose).not.toContain(CLUSTER_KEYS.panel);
    const actions = parityRows("linux").find((row) => row.tui === "proxmox")!.actions;
    for (const { label, key } of actions.filter((a) => a.key === CLUSTER_KEYS.panel)) expect(label, key).toMatch(/^proxmox (cluster|ha) /);
    // And the old keys still open what they opened.
    const h = await fixture();
    await h.see("scsi0");
    for (const [key, title] of [["[", "[ · Firewall"], ["-", "- · "], ["=", "= · "], [";", "; · "], ["y", "y · "], ["h", "h · "]] as const) {
      await h.key("]");
      await h.see("] · Cluster · ");
      await h.key(key);
      await h.see(title);
      expect(h.frame()).not.toContain("] · Cluster");
    }
    await h.key("g");
    await h.key("s");
    await h.see("Tecle s de novo");
    expect(h.asked()).toMatchObject({ path: ["guest", "shutdown"], options: { "dry-run": true } });
    expect(h.server.sent()).toEqual([]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the key is in the bar and in the help, with ? and q, and the panel has the keys of its actions", async () => {
    const h = await fixture({ width: 220, height: 60 });
    await h.see("scsi0");
    await h.key("c");
    expect(h.bar()).toMatch(/ \] +cluster/);
    await h.key("g");
    await h.key("?");
    await h.see(/\] +cluster/);
    await h.key("ESCAPE");
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    for (const part of [/n +criar/, /i +alterar/, /m +migrar/, /r +realocar/, /d +tirar/, /←→ +lista/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
    await h.key("?");
    for (const part of [/m +migrar/, /r +realocar/, /d +tirar/]) expect(h.frame()).toMatch(part);
    await h.key("ESCAPE");
    for (const other of [";", "y", "h", "=", "-", "[", "c"]) { await h.key(other); await h.key("]"); await h.see("] · Cluster · "); }
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 80×24: ? and q stay in the bar", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.open("Alta disponibilidade", "▌ web-01 (100) ");
    for (const part of [/n +criar/, /\?/, /q +sair/]) expect(h.bar()).toMatch(part);
  });

  for (const [width, height] of [[80, 24], [120, 40]] as const) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: the mouse does what the keys do`, async () => {
      const h = await fixture({ width, height });
      const top = async (text: string) => { for (let i = 0; i < 8 && !h.frame().includes(text); i++) await h.key(PAGE_UP); };
      await h.see("scsi0");
      await h.click("192.0.2.10:8006");
      for (let i = 0; i < 4 && !h.frame().includes("[]] Cluster"); i++) await h.key(PAGE_DOWN);
      await h.click("[]] Cluster");
      await h.see("▌ pve1 ");
      await top("○ Alta disponibilidade");
      await h.click("○ Alta disponibilidade");
      await h.see("▌ web-01 (100) ");
      for (let i = 0; i < 4 && !h.frame().includes("  banco (102)"); i++) await h.key(PAGE_DOWN);
      await h.click("  banco (102)");
      await h.see("▌ banco (102) ");
      await top("[d] Tirar");
      await h.click("[d] Tirar");
      await h.see("Tecle d de novo");
      await h.click("[Esc] Cancelar");
      await top("[n] ");
      await h.click("[n] Pôr na alta disponibilidade");
      await h.see("Máquina · ");
      await h.click(" Cancelar ");
      await top("○ Opções");
      await h.click("○ Opções");
      await h.see("▌ Teclado ");
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 the node of the connection and a node that is online are not removed: the action is off, with the reason", async () => {
    const h = await fixture({ local: true });
    await h.open();
    for (const [node, why] of [["pve1", "É o nó desta conexão"], ["pve2", "O nó está online"]] as const) {
      await h.pick(node);
      expect(h.frame()).not.toContain("[d] Remover nó");
      expect(h.flat()).toContain(`○ Remover nó: ${why}`);
      expect(h.bar()).not.toMatch(/ d +remover/);
      await h.key("d");
      expect(h.run).not.toHaveBeenCalled();
      expect(h.flat()).toContain(why);
      await h.key("ESCAPE");
      await h.key("]");
    }
    await h.pick("pve3");
    expect(h.frame()).toContain("[d] Remover nó");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: over a local connection a node is removed only after its name is typed, which goes in --confirm-node`, async () => {
      const h = await fixture({ width, height, local: true });
      await h.open();
      await h.pick("pve3");
      await h.key("d");
      await h.see("Digite o nome pve3");
      const text = await h.pages(3);
      for (const part of [/nunca mais pode ser ligado na mesma rede/, /antiga \(103\)/, /ficam 2 de 2 votos/]) expect(text).toMatch(part);
      await h.type("pve");
      await h.key("RETURN");
      await h.see("não confere com pve3");
      expect(h.server.sent()).toEqual([]);
      await h.type("3");
      await h.key("RETURN");
      await h.see("✓ Remover nó");
      expect(h.asked()).toEqual({ path: ["cluster", "node", "remove"], args: ["pve3"], options: { connection: "casa", "confirm-node": "pve3", yes: true } });
      expect(h.server.sent()).toEqual([["DELETE /cluster/config/nodes/pve3", {}]]);
      await h.key("RETURN");
      await h.see("Nós · 2");
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 over a local connection a cluster is created only after its name is typed, which goes in --confirm-name", async () => {
    const h = await fixture({ local: true, before: alone });
    await h.open();
    await h.key("n");
    await h.see("Nome do cluster");
    await h.type("nome-comprido-demais");
    await h.key("RETURN");
    await h.see("✗ Use letras, números e hífens, até 15");
    for (let i = 0; i < 20; i++) await h.key("BACKSPACE");
    await h.type("lab");
    await h.field("Endereço do enlace");
    await h.type("10.10.0.11");
    await h.key("RETURN");
    await h.see("Digite o nome lab");
    expect(h.flat()).toContain("O nome não pode ser trocado depois");
    await h.type("lab");
    await h.key("RETURN");
    await h.see("✓ Criar cluster");
    expect(h.asked()).toEqual({ path: ["cluster", "create"], args: ["lab"], options: { connection: "casa", link0: "10.10.0.11", "confirm-name": "lab", yes: true } });
    expect(h.server.sent()).toEqual([["POST /cluster/config", { clustername: "lab", link0: "10.10.0.11" }]]);
    await h.key("RETURN");
    await h.see("lab · com quórum");
  });

  // SPECSFY: AC-023
  test("AC-023 with a token, creating a cluster and removing a node are refused with the pvecm command in the place of the confirmation", async () => {
    const h = await fixture();
    await h.open();
    await h.pick("pve3");
    await h.key("d");
    await h.see("pvecm delnode pve3");
    expect(h.flat()).toContain("O Proxmox só deixa o próprio root@pam remover um nó");
    expect(h.flat()).toContain("Rode no nó pve1, como root");
    expect(h.frame()).not.toMatch(/Digite o nome|de novo para/);
    expect(h.bar()).not.toMatch(/confirmar/);
    await h.key("d");
    expect(h.run).toHaveBeenCalledTimes(1);
    await h.key("ESCAPE");
    const other = await fixture({ before: alone });
    await other.open();
    await other.key("n");
    await other.see("Nome do cluster");
    await other.type("lab");
    await other.key("RETURN");
    await other.see("pvecm create lab");
    expect(other.flat()).toContain("O Proxmox só deixa o próprio root@pam criar um cluster");
    await other.key("n");
    expect(other.run.mock.calls.every(([request]) => request.options["dry-run"] === true)).toBe(true);
    expect([...h.server.sent(), ...other.server.sent()]).toEqual([]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: without quorum the header warns that the changes will be refused, on every list`, async () => {
      const h = await fixture({ width, height, before: inquorate });
      const top = async () => { for (let i = 0; i < 6; i++) await h.key(PAGE_UP); };
      await h.open();
      for (const first of ["▌ pve1 ", "▌ web-01 (100) ", "▌ principal ", "▌ Teclado "]) {
        await h.see(first);
        await top();
        expect(h.left()).toMatch(/✗ lab · sem quórum/);
        expect(h.left()).toContain("O Proxmox recusa as mudanças");
        await h.key("ARROW_RIGHT");
      }
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 reading, and lists without a line", async () => {
    let free = () => {};
    const h = await fixture({ before: (server) => { server.resources = []; server.groups = []; server.holdReads = new Promise((resolve) => { free = resolve; }); } });
    await h.see("web-01");
    await h.key("]");
    await h.see("… Lendo o cluster");
    free();
    await h.see("▌ pve1 ");
    await h.key("ARROW_RIGHT");
    await h.see("Nenhuma máquina na alta disponibilidade");
    expect(h.left()).toContain("é ligada de novo em outro nó");
    expect(h.bar()).toMatch(/n +criar/);
    await h.key("ARROW_RIGHT");
    await h.see("Nenhum grupo");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: a read that fails says the cause, and the lack of permission names the privilege and the path`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.fail["GET /cluster/ha/resources"] = { status: 403, message: "Permission check failed" }; } });
      await h.open("Alta disponibilidade", "✗ com erro");
      expect(h.flat()).toContain("O token não tem permissão para isto.");
      expect(h.flat()).toContain("Sys.Audit em /");
      expect(h.bar()).not.toMatch(/n +criar/);
      h.server.fail = { "GET /cluster/ha/resources": { status: 500, message: "got timeout" } };
      await h.key("u");
      await h.see("(status 500)");
      h.server.fail = { "GET /cluster/status": { status: 403, message: "Permission check failed" } };
      await h.key("u");
      await h.see("Sys.Audit em /");
      h.server.fail = {};
      await h.key("u");
      await h.see("▌ web-01 (100) ");
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 options that Proxmox cut for lack of permission say so", async () => {
    const h = await fixture({ before: (server) => { server.options = { console: "html5" }; } });
    await h.open("Opções", "▌ Teclado ");
    expect(h.left()).toContain("O Proxmox só entregou parte das opções");
    expect(h.left()).toContain("Sys.Audit em /");
  });

  // SPECSFY: AC-023
  test("AC-023 the 20 commands have the key of the TUI in the parity table", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      const actions = parityRows(edition).find((row) => row.tui === "proxmox")!.actions.filter((a) => /^proxmox (cluster|ha) /.test(a.label) || a.command?.[1] === "cluster" || a.command?.[1] === "ha");
      expect(actions, edition).toHaveLength(20);
      const keyOf = Object.fromEntries(actions.map((a) => [a.command?.slice(1).join(" ") ?? a.label.replace("proxmox ", ""), a.key]));
      expect(keyOf).toEqual({
        "cluster status": "]", "cluster options show": "]", "cluster join-info": "e", "ha status": "]", "ha resource list": "]", "ha resource show": "]", "ha group list": "]", "ha group show": "]",
        "cluster options set": "i", "cluster create": "n", "cluster join": "e", "cluster node remove": "d",
        "ha resource add": "n", "ha resource set": "i", "ha resource remove": "d", "ha resource migrate": "m", "ha resource relocate": "r", "ha group create": "n", "ha group set": "i", "ha group remove": "d",
      });
    }
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: frames of the nodes and of the high availability`, async () => {
      const h = await fixture({ width, height });
      await h.open();
      await h.pinned("cluster-nodes");
      await h.key("ARROW_RIGHT");
      await h.see("▌ web-01 (100) ");
      await h.pinned("cluster-ha");
    }, LONG);

    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-023
      test(`AC-023 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long texts keep the panels whole in every state, and no text has the color of its ground`, async () => {
        const text = "Um comentário que não cabe em uma linha de nenhum terminal de oitenta colunas, para ver onde ele quebra";
        const h = await fixture({ width, height, en, theme, before: (server) => {
          inquorate(server);
          server.nodes.push({ name: "servidor-da-sala-de-maquinas-do-predio-antigo-numero-quatro", nodeid: 4, ip: "10.10.0.14", local: 0, online: 0 });
          server.guests[0]!.name = "web-01-com-um-nome-bem-comprido-para-ver-onde-a-linha-quebra";
          server.resources[0]!.comment = text;
          server.groups.push({ group: "um-grupo-de-nome-bem-comprido-para-ver-onde-a-linha-quebra", nodes: "pve1:100,pve2:50,pve3,servidor-da-sala-de-maquinas-do-predio-antigo-numero-quatro:1", comment: text });
          server.options.description = `${text}\n${text}`;
          server.options.bwlimit = "default=102400,restore=51200,migration=102400,clone=51200,move=51200";
        } });
        /** Every line of the panels has as many columns as the terminal lets, and nothing is drawn as a key or a hole. */
        const whole = (state: string) => {
          const lines = h.frame().split("\n").slice(3, height - 1);
          for (const line of lines.filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), `${state}\n${h.frame()}`).toMatch(/[│╮╯]$/);
          expect(h.frame(), state).not.toMatch(/px\.\w|undefined|NaN|\[object|\{\w+\}/);
          for (const { spans } of h.ui.captureSpans().lines) for (const span of spans) if (/[\p{L}\d]/u.test(span.text) && span.bg.a > 0) expect(span.fg.equals(span.bg), `${state}: ${span.text}`).toBe(false);
        };
        const again = (key: string) => (en ? `Press ${key} again` : `Tecle ${key} de novo`);
        await h.see("scsi0");
        await h.key("]");
        await h.see("▌ pve1 ");
        whole("nodes");
        for (let i = 0; i < 4; i++) await h.key("j");
        whole("long node");
        await h.key("e");
        await h.see("pvecm add");
        whole("data to join");
        await h.key("ESCAPE");
        await h.key("ARROW_RIGHT");
        await h.see("▌ web-01-com");
        whole("resources");
        await h.key(PAGE_DOWN);
        whole("resources scrolled");
        await h.key("n");
        await h.see("dns (101)");
        whole("new resource");
        await h.key("RETURN");
        whole("form with an error");
        await h.key("ESCAPE");
        await h.key("d");
        await h.see(again("d"));
        whole("take out");
        h.server.fail["DELETE /cluster/ha/resources/vm:100"] = { status: 500, message: "got timeout" };
        await h.key("d");
        await h.see(/✗ (Tirar da alta|Take out of)/);
        whole("failure");
        await h.key("ESCAPE");
        await h.key("ARROW_RIGHT");
        await h.see("▌ principal ");
        await h.key("j");
        whole("long group");
        await h.key("i");
        await h.see(en ? "Edit um-grupo" : "Alterar um-grupo");
        whole("form of a group");
        await h.key("ESCAPE");
        await h.key("k");
        await h.key("d");
        await h.see(/está em uso|is in use/);
        whole("group in use");
        await h.key("ESCAPE");
        await h.key("ARROW_RIGHT");
        await h.see(en ? "▌ Keyboard " : "▌ Teclado ");
        for (let i = 0; i < 10; i++) await h.key("j");
        whole("options");
        await h.key("i");
        await h.see(en ? "Options of the datacenter" : "Opções do datacenter");
        whole("form of the options");
        await h.key("ESCAPE");
        const other = await fixture({ width, height, en, theme, before: alone });
        await other.open(en ? "Nodes" : "Nós");
        expect(other.frame()).not.toMatch(/px\.\w|undefined|\{\w+\}/);
        await guide(other, en ? "Join a cluster" : "Entrar num cluster");
        await other.key("RETURN");
        await other.see("pvecm add");
        for (const line of other.frame().split("\n").slice(3, height - 1).filter((l) => /^ [│╭╰]/.test(l))) expect(line.trimEnd(), other.frame()).toMatch(/[│╮╯]$/);
      }, LONG);
    }
  }

  // SPECSFY: AC-023
  test("AC-023 without a privilege in the answer, the advice names each one with its path, in the two languages", () => {
    expect(clusterFailure({ kind: "forbidden", message: "Permission check failed" }).fix).toBe(tr("px.clu.needs"));
    for (const [language, on] of [["pt-BR", "em"], ["en", "on"]] as const) {
      const text = tr("px.clu.needs", {}, language);
      for (const privilege of ["Sys.Audit", "Sys.Modify", "Sys.Console"]) expect(text).toContain(`${privilege} ${on} /`);
    }
  });

  // SPECSFY: AC-023
  test("AC-023 every text of the cluster exists in the two languages, out of the ones the web loads, and none speaks of a password", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.clu."));
    expect(keys.length).toBeGreaterThan(100);
    for (const key of keys) {
      expect(hasText(key)).toBe(true);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
      for (const language of ["pt-BR", "en"] as const) {
        expect(tr(key, {}, language)).not.toBe(key);
        expect(tr(key, {}, language)).not.toMatch(/senha|password/i);
      }
    }
  });
});
