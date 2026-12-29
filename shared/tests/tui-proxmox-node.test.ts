/**
 * One node of Proxmox in the TUI (spec 0106, FR-008, AC-021 to AC-023): the
 * seven parts, what each one asks before it changes the node, the protections
 * of the essential services, of the quorum and of the power, and the keys.
 *
 * The server is a fake over `fetch` or, for a local connection, over the runner
 * of the node. No test reaches a network, a Proxmox server or the real `pvesh`.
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
import { resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS, type TextKey } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { ACCESS_KEYS } from "../tui/proxmox-access";
import { BACKUP_KEYS } from "../tui/proxmox-backups";
import { CLOUD_KEY } from "../tui/proxmox-cloudinit";
import { CLUSTER_KEYS } from "../tui/proxmox-cluster";
import { CONSOLE_KEY } from "../tui/proxmox-console";
import { PROVISION_KEYS } from "../tui/proxmox-create";
import * as data from "../tui/proxmox-data";
import { DISK_KEYS } from "../tui/proxmox-disks";
import { FILE_KEYS } from "../tui/proxmox-files";
import { WALL_KEYS } from "../tui/proxmox-firewall";
import { HARDWARE_KEYS } from "../tui/proxmox-hardware";
import { JOB_KEYS } from "../tui/proxmox-jobs";
import { LIFECYCLE_KEYS } from "../tui/proxmox-lifecycle";
import { MEDIA_KEYS } from "../tui/proxmox-media";
import { NETWORK_KEYS } from "../tui/proxmox-network";
import { NODE_KEYS, NODE_PARTS, type NodePart } from "../tui/proxmox-node";
import { STORAGE_KEYS } from "../tui/proxmox-storage";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
/** A text by its key, in the language that most cases use. */
const T = (key: TextKey, values: Record<string, string | number> = {}) => tr(key, values, "pt-BR");
const NOW = new Date("2026-12-27T12:00:00.000Z");
const EPOCH = NOW.getTime() / 1000;
const DAY = 86_400;
const upid = (type: string, id = "", node = "pve1", user = "root@pam") => `UPID:${node}:0001A2B3:0C0D0E0F:676E9A00:${type}:${id}:${user}:`;
const FAILED = upid("vzdump", "100");

type Row = Record<string, any>;
const service = (name: string, desc: string, state = "running", unit = "enabled"): Row => ({ service: name, name, desc, state, "active-state": state === "running" ? "active" : state === "failed" ? "failed" : "inactive", "unit-state": unit });

/** pve1 has something of everything, pve2 is up to date, and pve3 is offline. The connection goes to pve1. */
function cluster() {
  const self = {
    online: { pve1: true, pve2: true, pve3: false } as Record<string, boolean>,
    down: false,
    votes: { pve1: 1, pve2: 1, pve3: 1 } as Record<string, number>,
    status: {
      pveversion: "pve-manager/8.3.2/3e76eec21c4a14a7", uptime: 90061, cpu: 0.25, loadavg: ["0.50", "0.40", "0.30"],
      "current-kernel": { release: "6.8.12-4-pve", sysname: "Linux" }, "boot-info": { mode: "efi", secureboot: 1 },
      cpuinfo: { model: "AMD EPYC 7302P 16-Core Processor", sockets: 1, cores: 8, cpus: 16 }, memory: { used: 24 * GB, total: 64 * GB, free: 40 * GB }, swap: { used: GB, total: 8 * GB }, rootfs: { used: 82 * GB, total: 94 * GB, avail: 12 * GB },
    } as Row,
    newest: "6.8.12-10-pve",
    subscription: { status: "notfound", message: "There is no subscription key" } as Row,
    enterprise: 1,
    services: [
      service("chrony", "chrony, an NTP client/server"), service("corosync", "Corosync Cluster Engine"), service("cron", "Regular background program processing daemon", "dead", "disabled"),
      service("postfix", "Postfix Mail Transport Agent", "failed"), service("pve-cluster", "The Proxmox VE cluster filesystem"), service("pvedaemon", "PVE API Daemon"), service("pveproxy", "PVE API Proxy Server"), service("sshd", "OpenBSD Secure Shell server"),
    ] as Row[],
    updates: { pve1: [
      { Package: "libnew", Title: "New library", Version: "1.0-1", Origin: "Debian" },
      { Package: "proxmox-kernel-6.8", Title: "Latest Proxmox Kernel Image", OldVersion: "6.8.12-4", Version: "6.8.12-11", Origin: "Proxmox" },
      { Package: "pve-manager", Title: "Proxmox Virtual Environment Management Tools", OldVersion: "8.3.2", Version: "8.3.3", Origin: "Proxmox" },
    ], pve2: [] } as Record<string, Row[]>,
    changelog: "pve-manager (8.3.3) bookworm; urgency=medium\n\n  * fix the console of the containers\n",
    dns: { dns1: "192.0.2.53", dns2: "2001:db8::53", search: "casa.lan" } as Row,
    timezone: "America/Sao_Paulo",
    certificates: [
      { filename: "pve-root-ca.pem", issuer: "/CN=Proxmox Virtual Environment/O=PVE Cluster Manager CA", subject: "/CN=Proxmox Virtual Environment/O=PVE Cluster Manager CA", san: [], notbefore: EPOCH - DAY, notafter: EPOCH + 3000 * DAY, fingerprint: "AA:BB" },
      { filename: "pve-ssl.pem", issuer: "/O=PVE Cluster Manager CA/CN=Proxmox CA", subject: "/CN=pve1.casa.lan", san: ["pve1", "pve1.casa.lan", "192.0.2.10"], notbefore: EPOCH - DAY, notafter: EPOCH + 10 * DAY, fingerprint: "CC:DD" },
      { filename: "pveproxy-ssl.pem", issuer: "/C=US/O=Let's Encrypt/CN=R12", subject: "/CN=pve.example.com", san: ["pve.example.com"], notbefore: EPOCH - 90 * DAY, notafter: EPOCH - DAY, fingerprint: "EE:FF" },
    ] as Row[],
    journal: [...Array.from({ length: 60 }, (_, i) => `Dec 27 11:${String(i % 50).padStart(2, "0")}:00 pve1 pveproxy[10]: worker ${i} started`), "Dec 27 11:58:00 pve1 app[7]: login password=hunter2 done", "Dec 27 11:59:00 pve1 sshd[11]: last line of all"],
    tasks: [
      { upid: upid("qmstart", "101"), type: "qmstart", id: "101", user: "root@pam", starttime: EPOCH - 60, status: "RUNNING" },
      { upid: FAILED, type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, endtime: EPOCH - 540, status: "job errors" },
      { upid: upid("aptupdate"), type: "aptupdate", id: "", user: "bob@pve", starttime: EPOCH - 3600, endtime: EPOCH - 3500, status: "OK" },
    ] as Row[],
    taskLog: ["INFO: starting new backup job", "export PASSWORD=hunter2", "TASK ERROR: job errors"],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running" },
      { vmid: 101, type: "qemu", node: "pve1", name: "banco", status: "stopped" },
    ] as Row[],
    exitstatus: "OK",
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Row }>,
    /** Holds the reads of the node, and the end of a task. */
    holdNode: undefined as Promise<void> | undefined,
    holdTasks: undefined as Promise<void> | undefined,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map(({ line, form }) => [line, form] as const),
    asked: (path: string) => self.calls.filter((c) => c.line === `GET ${path}`),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      const names = Object.keys(self.online);
      if (path === "/nodes") return ok(names.map((node) => (self.online[node] ? { node, status: "online", cpu: 0.24, maxcpu: 16, mem: 24 * GB, maxmem: 64 * GB } : { node, status: "offline" })));
      if (path === "/cluster/status") return ok([...(names.length > 1 ? [{ type: "cluster", name: "casa", quorate: 1, nodes: names.length }] : []), ...names.map((name, i) => ({ type: "node", name, nodeid: i + 1, ip: `192.0.2.1${i}`, local: i ? 0 : 1, online: self.online[name] ? 1 : 0 }))]);
      if (path === "/cluster/config/nodes") return ok(names.map((name, i) => ({ name, nodeid: i + 1, quorum_votes: String(self.votes[name]), ring0_addr: `192.0.2.1${i}` })));
      if (path === "/cluster/resources") return ok(form.type === "storage" ? [{ node: "pve1", storage: "local", plugintype: "dir", content: "iso", shared: 0, status: "available", disk: 200 * GB, maxdisk: 400 * GB }] : self.guests.map((g) => ({ cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...g })));
      if (path === "/cluster/options") return ok({ mac_prefix: "BC:24:11" });
      // The token reads its own permissions with no path (spec 0121): it sees and manages everything here.
      if (path === "/access/permissions" && !form.path) return ok({ "/": { "VM.Audit": 1, "Sys.Audit": 1, "Datastore.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1 } });
      if (path === "/access/permissions") return ok({ [form.path]: { "VM.Audit": 1, "Datastore.Audit": 1 } });
      const [, node = "", rest = ""] = path.match(/^\/nodes\/(pve\d)\/(.+)$/) ?? [];
      if (method === "PUT") return ok();
      if (method === "POST") return ok(rest === "status" ? null : upid("srvrestart", "chrony", node));
      if (/^tasks\/UPID.*\/log$/.test(rest)) return ok(self.taskLog.map((t, i) => ({ n: i + 1, t })));
      if (rest === `tasks/${FAILED}/status`) return ok({ upid: FAILED, node, type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, status: "stopped", exitstatus: "job errors" });
      if (/^tasks\/UPID.*\/status$/.test(rest)) return ok({ upid: decodeURIComponent(rest.split("/")[1]!), node, type: "qmstart", id: "101", user: "root@pam", starttime: EPOCH - 60, status: "stopped", exitstatus: self.exitstatus });
      switch (rest) {
        case "status": return ok(self.status);
        case "apt/versions": return ok([{ Package: "proxmox-ve", CurrentState: "Installed", RunningKernel: "6.8.12-4-pve" }, { Package: "proxmox-kernel-6.8.12-4-pve-signed", CurrentState: "Installed" }, { Package: `proxmox-kernel-${self.newest}-signed`, CurrentState: "Installed" }]);
        case "subscription": return ok(self.subscription);
        case "apt/repositories": return ok({ files: [{ path: "/etc/apt/sources.list.d/pve-enterprise.list", repositories: [{ Types: ["deb"], URIs: ["https://enterprise.proxmox.com/debian/pve"], Suites: ["bookworm"], Components: ["pve-enterprise"], Enabled: self.enterprise }, { Types: ["deb"], URIs: ["http://download.proxmox.com/debian/pve"], Suites: ["bookworm"], Components: ["pve-no-subscription"], Enabled: 1 }] }], errors: [] });
        case "services": return ok(self.services);
        case "apt/update": return ok(self.updates[node]);
        case "apt/changelog": return ok(self.changelog);
        case "dns": return ok(self.dns);
        case "time": return ok({ timezone: self.timezone, time: EPOCH, localtime: EPOCH - 3 * 3600 });
        case "certificates/info": return ok(self.certificates);
        case "journal": return ok(["s=0a1b2c;i=1f;b=9d8e;m=1;t=2;x=3", ...self.journal.slice(-Number(form.lastentries ?? 5000)), "s=0a1b2c;i=2f;b=9d8e;m=1;t=2;x=3"]);
        case "tasks": return ok(self.tasks.filter((t) => (!form.typefilter || t.type === form.typefilter) && (!form.statusfilter || (t.status !== "OK" && t.status !== "RUNNING"))).map((t) => ({ node, ...t })));
        case "storage": return ok([{ storage: "local", active: 1, enabled: 1, total: 400 * GB, used: 200 * GB, avail: 200 * GB }]);
        case "disks/list": return ok([]);
      }
      const [, vmid, what] = rest.match(/^qemu\/(\d+)\/([\w/]+)$/) ?? [];
      if (what === "config") return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: `local:vm-${vmid}-disk-0,size=32G` });
      if (what === "status/current") return ok({ ...self.guests.find((g) => String(g.vmid) === vmid), cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      return ok([]);
    },
    async answer(method: string, path: string, form: Row): Promise<Response> {
      if (self.down) throw new TypeError("Unable to connect");
      if (/\/tasks\/.*\/status$/.test(path)) await self.holdTasks;
      if (/^\/nodes\/pve\d\/(status|services|apt|dns|time|certificates|journal|tasks$)/.test(path)) await self.holdNode;
      return self.handle(method, path, form);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      return self.answer(init.method, decodeURIComponent(at.pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
    },
    /** The runner of the node: `pvesh`, which does not run. */
    run: async (command: string[]) => {
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.replace(/^--?/, ""), all[i + 1]!]])));
      const body = (await (await self.answer(VERBS[command[1]!]!, command[2]!, form)).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
  };
  return self;
}
type Server = ReturnType<typeof cluster>;

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; /** The connection runs on the node, as root. */ local?: boolean; before?: (server: Server) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvn-"));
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
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } frame(); };
  /** Draws until the text is on the screen; fails with the frame after fifteen seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const column = (at: number) => frame().split("\n").map((l) => l.split("│").at(at) ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
  /** The last panel of each line without borders and line breaks, for a text that wraps; and the first one, which is the one of the lists. */
  const flat = () => column(-2);
  const left = () => column(1);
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
    for (let i = 0; i < 40 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Steps a choice until the option is the chosen one. */
  const option = async (label: string, value: string) => {
    await field(label);
    const on = () => new RegExp(`│  ${label}.*(?:◉ |‹ )${value}(?: |$)`, "m").test(frame());
    for (let i = 0; i < 40 && !on(); i++) await key("ARROW_RIGHT");
    if (!on()) throw new Error(`${value} is not chosen:\n${frame()}`);
  };
  /** Clears the field with the focus and types another value. */
  const retype = async (label: string, text: string) => { await field(label); for (let i = 0; i < 40; i++) await key("BACKSPACE"); await type(text); };
  /** Opens the node of the selected guest, on one of its parts. */
  const node = async (part: NodePart = "summary", first?: string | RegExp) => {
    await see("scsi0");
    await key(NODE_KEYS.panel);
    for (let i = 0; i < NODE_PARTS.indexOf(part); i++) await key("ARROW_RIGHT");
    await see(`◉ ${T(`px.nd.tab.${part}` as TextKey)}`);
    if (first) await see(first);
  };
  /** Selects a line with the arrows. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name}`);
    for (let i = 0; i < 12; i++) await key("k");
    for (let i = 0; i < 12 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
  };
  const bar = () => frame().split("\n")[height - 1]!;
  /** What the screen asked the command last. */
  const asked = () => run.mock.calls.at(-1)![0];
  /** The panels under the header, which carries the clock and the real system. The time changes on each run. */
  const pinned = async (name: string) => {
    const panels = frame().replace(/\d+ s\b/g, "0 s").split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const at = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(at, panels);
    expect(panels).toBe(await at.text());
  };
  await see("web-01");
  return { ui, server, run, width, height, frame, flat, left, draw, see, key, type, click, pages, field, option, retype, node, pick, bar, asked, pinned };
}
type Harness = Awaited<ReturnType<typeof fixture>>;
const held = () => { let free = () => {}; const promise = new Promise<void>((resolve) => { free = resolve; }); return { promise, free: () => free() }; };
/** Clears what is in the field of the confirmation and types a text. */
const confirm = async (h: Harness, text: string) => { for (let i = 0; i < 12; i++) await h.key("BACKSPACE"); await h.type(text); await h.key("RETURN"); };
/** A text with its spaces and breaks taken, for what wraps. */
const tight = (text: string) => text.replace(/[\s│]+/g, "");
/** Selects a service and opens the plan of an action. */
async function acting(h: Harness, name: string, key: string) {
  await h.node("services", "▌ chrony");
  await h.pick(name);
  await h.key(key);
}

describe("The parts of a node in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the summary has the meters, the version and what asks for attention`, async () => {
      const h = await fixture({ width, height });
      await h.node("summary", "8.3.2");
      await h.see(T("px.nd.n.service", { name: "postfix" }));
      await h.pinned("node-summary");
      const text = `${h.frame()} ${h.left()} ${h.flat()} ${await h.pages(6)}`.replace(/[\s│█▀▄▌]+/g, " ");
      for (const words of ["CPU", "25%", "38%", "87%", T("px.nd.swap"), T("px.nd.root"), "6.8.12-4-pve", T("px.nd.n.reboot", { version: "6.8.12-10-pve" }), T("px.nd.n.service", { name: "postfix" }), T("px.nd.n.enterprise"), T("px.nd.sub.notfound"), "pve-ssl.pem", "pveproxy-ssl.pem"]) expect(text).toContain(words);
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: each service has its state as a sign, a colour and a word, and the essential ones a mark`, async () => {
      const h = await fixture({ width, height });
      await h.node("services", "▌ chrony");
      await h.pinned("node-services");
      expect(h.frame()).toMatch(new RegExp(`▌ chrony .*✓ ${T("px.nd.s.running")}`));
      await h.pick("cron ");
      expect(h.frame()).toMatch(new RegExp(`▌ cron .*○ ${T("px.nd.s.stopped")}`));
      await h.pick("postfix");
      expect(h.frame()).toMatch(new RegExp(`▌ postfix .*✗ ${T("px.nd.s.failed")}`));
      await h.pick("pveproxy");
      expect(h.frame()).toMatch(new RegExp(`▌ pveproxy .*◆ ${T("px.nd.essential")}.*✓ ${T("px.nd.s.running")}`));
      await h.key(NODE_KEYS.filter);
      await h.type("mail");
      await h.see("▌ postfix");
      expect(h.left()).not.toContain("chrony");
      await h.key("ESCAPE");
      await h.see("▌ postfix");
      expect(h.left()).toContain("pve");
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the updates have both versions, the notes of the package and the guide with its command`, async () => {
      const h = await fixture({ width, height });
      await h.node("updates", "▌ libnew");
      await h.pick("pve-manager");
      if (width >= 110) await h.see("fix the console"); else { await Bun.sleep(500); await h.draw(); }
      await h.pinned("node-updates");
      expect(h.left()).toMatch(/8\.3\.2 → 8\.3\.3/);
      const text = `${h.frame()} ${h.flat()} ${await h.pages(4)}`;
      expect(text).toContain("fix the console of the containers");
      await h.key(NODE_KEYS.guide);
      await h.see("apt update && apt dist-upgrade");
      const guide = `${h.left()} ${h.flat()}`;
      expect(tight(guide)).toContain(tight(T("px.nd.installAbout")));
      expect(guide).toContain(CONSOLE_KEY);
      await h.key("ESCAPE");
      await h.see("▌ pve-manager");
      expect(h.server.sent()).toEqual([]);
      expect(h.run).not.toHaveBeenCalled();
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the tasks have their state, and the selected one its log`, async () => {
      const h = await fixture({ width, height });
      await h.node("tasks", new RegExp(`▌ ${T("px.nd.k.qmstart")}`));
      await h.pick(T("px.nd.k.vzdump"));
      if (width >= 110) await h.see("TASK ERROR"); else { await Bun.sleep(500); await h.draw(); }
      await h.pinned("node-tasks");
      expect(h.frame()).toMatch(new RegExp(`▌ ${T("px.nd.k.vzdump")} 100 .*✗ ${T("px.nd.t.failed")}`));
      const text = `${h.frame()} ${h.left()} ${h.flat()} ${await h.pages(4)}`;
      for (const words of ["root@pam", "1 min 0 s", "TASK ERROR: job errors", "job errors"]) expect(text).toContain(words);
      await h.key(NODE_KEYS.only);
      await h.see(`${T("px.nd.tab.tasks")} · 1`);
      expect(h.left()).not.toContain(T("px.nd.k.aptupdate"));
      expect(h.server.asked("/nodes/pve1/tasks").at(-1)!.form.statusfilter).toBeTruthy();
      await h.key("ESCAPE");
      await h.see(`${T("px.nd.tab.tasks")} · 3`);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the network, the time and the certificates, with the days that are left", async () => {
    const h = await fixture();
    await h.node("network", "192.0.2.53");
    for (const words of ["2001:db8::53", "casa.lan", "America/Sao_Paulo", "2026-12-27 09:00"]) expect(h.left()).toContain(words);
    await h.key("ARROW_RIGHT");
    await h.see("▌ pve-root-ca.pem");
    await h.pick("pve-ssl.pem");
    expect(h.frame()).toMatch(new RegExp(`▌ pve-ssl.pem .*! ${T("px.nd.c.expiring", { n: 10 })}`));
    for (const words of ["PVE Cluster Manager CA, Proxmox CA", "pve1.casa.lan", "192.0.2.10", "CC:DD"]) expect(h.flat()).toContain(words);
    await h.pick("pveproxy-ssl.pem");
    expect(h.frame()).toMatch(new RegExp(`▌ pveproxy-ssl.pem .*✗ ${T("px.nd.c.expired")}`));
    expect(h.flat()).toContain("Let's Encrypt, R12");
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 the log opens on its last lines, scrolls, and is read again with the lines, the period and the service", async () => {
    const h = await fixture();
    await h.node("log", "last line of all");
    expect(h.server.asked("/nodes/pve1/journal").at(-1)!.form).toMatchObject({ lastentries: "100" });
    for (let i = 0; i < 4; i++) await h.key("\x1b[5~");
    await h.see("worker 0 started");
    expect(h.frame()).not.toContain("last line of all");
    await h.key(NODE_KEYS.only);
    await h.see(T("px.nd.f.log", { name: "pve1" }));
    await h.retype(T("px.nd.lines"), "9999");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.nd.e.lines", { max: 5000 }));
    await h.retype(T("px.nd.lines"), "20");
    await h.option(T("px.nd.since"), T("px.nd.since.1h"));
    await h.retype(T("px.nd.service"), "sshd");
    await h.key("RETURN");
    await h.see("last line of all");
    await h.see("sshd · ");
    expect(h.frame()).not.toContain("worker");
    expect(h.server.asked("/nodes/pve1/journal").at(-1)!.form.since).toBeTruthy();
    await h.key("ESCAPE");
    await h.see("worker");
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 each part is only read when it opens, and the other node has its own", async () => {
    const h = await fixture();
    await h.see("scsi0");
    expect(h.server.asked("/nodes/pve1/services")).toEqual([]);
    await h.node("services", "▌ chrony");
    for (const path of ["dns", "time", "journal"]) expect(h.server.asked(`/nodes/pve1/${path}`)).toEqual([]);
    await h.key("ARROW_RIGHT");
    await h.see("▌ libnew");
    await h.key(NODE_KEYS.node);
    await h.see(T("px.nd.upToDate", { name: "pve2" }));
    expect(h.left()).toContain(T("px.nd.upToDateBody"));
    await h.key(NODE_KEYS.node);
    await h.see(T("px.nd.offline", { name: "pve3" }));
    expect(h.server.asked("/nodes/pve3/apt/update")).toEqual([]);
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 a server of one node opens it, also from the servers", async () => {
    const h = await fixture({ before: (s) => { s.online = { pve1: true }; } });
    await h.key("c");
    await h.key(NODE_KEYS.panel);
    await h.see("8.3.2");
    expect(h.frame()).toContain(`${NODE_KEYS.panel} · pve1`);
    expect(h.frame()).not.toContain(`[${NODE_KEYS.node}]`);
  }, LONG);
});

describe("Changes of a node in the TUI", () => {
  // SPECSFY: AC-022
  test("AC-022 a service restarts with a plan, the confirmation, the task on its way and the result", async () => {
    const h = await fixture();
    await acting(h, "chrony", NODE_KEYS.restart);
    await h.see(T("px.planHint", { key: NODE_KEYS.restart }));
    expect(h.flat()).toContain("POST /nodes/pve1/services/chrony/restart");
    expect(tight(h.flat())).toContain("proxmoxnodeservicerestartchrony");
    expect(h.server.sent()).toEqual([]);
    const wait = held();
    h.server.holdTasks = wait.promise;
    await h.key(NODE_KEYS.restart);
    await h.see("UPID:pve1");
    expect(h.frame()).toContain(T("px.progress"));
    wait.free();
    await h.see(`✓ ${T("px.nd.a.restart")}`);
    expect(h.asked()).toEqual({ path: ["node", "service", "restart"], args: ["chrony"], options: { connection: "casa", node: "pve1", yes: true } });
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/services/chrony/restart", {}]]);
    await h.key("RETURN");
    await h.see("▌ chrony");
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 to stop an essential service is off with its reason, and its key asks for nothing", async () => {
    const h = await fixture();
    await acting(h, "pveproxy", NODE_KEYS.stop);
    expect(h.left()).toContain(`○ [${NODE_KEYS.stop}] ${T("px.nd.a.stop")}`);
    expect(tight(h.left())).toContain(tight(T("px.nd.r.stop", { a: "pveproxy" })));
    expect(h.frame()).toContain("! pveproxy: ");
    expect(h.bar()).not.toContain(T("px.nd.key.stop"));
    expect(h.run).not.toHaveBeenCalled();
    expect(h.server.sent()).toEqual([]);
  }, LONG);

  for (const action of ["restart", "reload"] as const) {
    // SPECSFY: AC-022
    test(`AC-022 to ${action} an essential service takes one more choice, and only it brings --allow-essential`, async () => {
      const h = await fixture();
      await acting(h, "pveproxy", NODE_KEYS[action]);
      await h.see(T(`px.nd.allow.${action}`));
      expect(tight(h.flat())).toContain(tight(T("px.nd.m.drop", { a: "pveproxy" })));
      expect(h.asked().options).not.toHaveProperty("allow-essential");
      // The common confirmation does nothing before the choice.
      await h.key(NODE_KEYS[action]);
      expect(h.server.sent()).toEqual([]);
      expect(h.frame()).not.toContain(T("px.planHint", { key: NODE_KEYS[action] }));
      await h.key("TAB");
      await h.see(T("px.planHint", { key: NODE_KEYS[action] }));
      expect(tight(h.flat())).toContain("--allow-essential");
      // And it can be taken back.
      await h.key("TAB");
      await Bun.sleep(30);
      await h.draw();
      await h.key(NODE_KEYS[action]);
      expect(h.server.sent()).toEqual([]);
      await h.key("TAB");
      await h.see(T("px.planHint", { key: NODE_KEYS[action] }));
      await h.key(NODE_KEYS[action]);
      await h.see(`✓ ${T(`px.nd.a.${action}`)}`);
      expect(h.asked().options).toMatchObject({ node: "pve1", "allow-essential": true, yes: true });
      expect(h.server.sent()).toEqual([[`POST /nodes/pve1/services/pveproxy/${action}`, {}]]);
    }, LONG);
  }

  for (const [action, local] of [["reboot", false], ["shutdown", true]] as const) {
    // SPECSFY: AC-022
    test(`AC-022 the ${action} does not run with the common confirmation, and runs with the name typed`, async () => {
      const h = await fixture({ local, before: (s) => { s.online.pve3 = true; } });
      await h.node("summary", "8.3.2");
      await h.key(NODE_KEYS[action]);
      await h.see(T("px.typeNode", { value: "pve1" }));
      const plan = await h.pages(4);
      for (const words of ["web-01", T("px.nd.fate"), T("px.nd.quorum"), "--confirm-name pve1"]) expect(plan).toContain(words);
      expect(tight(plan)).toContain(tight(T("px.nd.q.kept", { after: 2, expected: 3, needed: 2 })));
      expect(tight(plan)).toContain(tight(T(`px.nd.w.${local ? "this" : "through"}.${action}`, { connection: "casa", node: "pve1" })));
      for (const text of ["", "y", "s", NODE_KEYS[action], "pve"]) {
        await confirm(h, text);
        expect(h.server.sent()).toEqual([]);
      }
      await confirm(h, "pve1");
      await h.see(`✓ ${T(`px.nd.a.${action}`)}`);
      expect(h.asked()).toEqual({ path: ["node", "power", action], args: ["pve1"], options: { connection: "casa", "confirm-name": "pve1" } });
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/status", { command: action }]]);
      expect(tight(h.flat())).toContain(tight(T("px.nd.powerDone", { name: "pve1" })));
      expect(h.flat()).not.toContain("UPID");
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 after the power the screen waits for the node, tries again and comes back", async () => {
    const h = await fixture({ before: (s) => { s.online.pve3 = true; } });
    await h.node("summary", "8.3.2");
    await h.key(NODE_KEYS.reboot);
    await h.see(T("px.typeNode", { value: "pve1" }));
    await confirm(h, "pve1");
    await h.see(`✓ ${T("px.nd.a.reboot")}`);
    h.server.down = true;
    await h.key("RETURN");
    await h.see(T("px.nd.lost", { name: "pve1" }));
    expect(tight(h.left())).toContain(tight(T("px.nd.lost.reboot")));
    await h.key("u");
    await h.see(T("px.nd.lostStill"));
    h.server.down = false;
    await h.click(`[u] ${T("px.nd.again")}`);
    await h.see("8.3.2");
    expect(h.frame()).not.toContain(T("px.nd.lost", { name: "pve1" }));
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the loss of the quorum is refused with its reason, and takes one more choice before the name", async () => {
    const h = await fixture();
    await h.node("summary", "8.3.2");
    await h.key(NODE_KEYS.reboot);
    await h.see(T("px.nd.allowQuorum"));
    expect(tight(h.flat())).toContain(tight(T("px.nd.q.lost", { name: "pve1", after: 1, expected: 3, needed: 2 })));
    expect(h.frame()).not.toContain(T("px.typeNode", { value: "pve1" }));
    await h.key(NODE_KEYS.reboot);
    expect(h.server.sent()).toEqual([]);
    await h.key("TAB");
    await h.see(T("px.typeNode", { value: "pve1" }));
    expect(tight(await h.pages(4))).toContain("--allow-quorum-loss");
    await h.key("RETURN");
    expect(h.server.sent()).toEqual([]);
    await confirm(h, "pve1");
    await h.see(`✓ ${T("px.nd.a.reboot")}`);
    expect(h.asked().options).toEqual({ connection: "casa", "confirm-name": "pve1", "allow-quorum-loss": true });
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the DNS comes filled, only sends what changed, and a failure keeps the form as it was", async () => {
    const h = await fixture({ before: (s) => { s.fail["PUT /nodes/pve1/dns"] = { status: 403, message: "Permission check failed" }; } });
    await h.node("network", "192.0.2.53");
    await h.key(NODE_KEYS.dns);
    await h.see(T("px.nd.f.dns", { name: "pve1" }));
    for (const words of ["192.0.2.53", "2001:db8::53", "casa.lan"]) expect(h.frame()).toContain(words);
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.nd.e.same"));
    expect(h.run).not.toHaveBeenCalled();
    await h.retype(T("px.nd.server2"), "dns");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.nd.e.address"));
    await h.retype(T("px.nd.server2"), "9.9.9.9");
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: NODE_KEYS.dns }));
    expect(h.asked()).toMatchObject({ path: ["node", "dns", "set"], args: ["pve1"], options: { connection: "casa", server: "192.0.2.53\n9.9.9.9" } });
    expect(h.asked().options).not.toHaveProperty("search");
    expect(tight(h.flat())).toContain("--server192.0.2.53--server9.9.9.9");
    await h.key(NODE_KEYS.dns);
    await h.see(`✗ ${T("px.nd.a.dns")}`);
    expect(h.flat()).toContain("Sys.Modify");
    expect(h.flat()).toContain("/nodes/pve1");
    await h.key("RETURN");
    await h.see(T("px.nd.f.dns", { name: "pve1" }));
    expect(h.frame()).toContain("9.9.9.9");
    delete h.server.fail["PUT /nodes/pve1/dns"];
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: NODE_KEYS.dns }));
    await h.key(NODE_KEYS.dns);
    await h.see(`✓ ${T("px.nd.a.dns")}`);
    expect(h.server.sent().at(-1)).toEqual(["PUT /nodes/pve1/dns", { dns1: "192.0.2.53", dns2: "9.9.9.9", search: "casa.lan" }]);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the time zone is found by its name and starts on the one of now", async () => {
    const h = await fixture();
    await h.node("network", "192.0.2.53");
    await h.key(NODE_KEYS.timezone);
    await h.see(T("px.nd.f.time", { name: "pve1" }));
    expect(h.frame()).toContain("◉ America/Sao_Paulo");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.nd.e.same"));
    await h.type("lisbon");
    await h.see("◉ Europe/Lisbon");
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: NODE_KEYS.timezone }));
    expect(h.flat()).toContain("America/Sao_Paulo → Europe/Lisbon");
    await h.key(NODE_KEYS.timezone);
    await h.see(`✓ ${T("px.nd.a.time")}`);
    expect(h.server.sent()).toEqual([["PUT /nodes/pve1/time", { timezone: "Europe/Lisbon" }]]);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the list of packages is read again with a plan that says that nothing is installed, and a failed task says why", async () => {
    const h = await fixture({ before: (s) => { s.exitstatus = "command 'apt-get update' failed: exit code 100"; } });
    await h.node("updates", "▌ libnew");
    await h.key(NODE_KEYS.refresh);
    await h.see(T("px.planHint", { key: NODE_KEYS.refresh }));
    expect(tight(h.flat())).toContain(tight(T("px.nd.refreshAbout")));
    expect(tight(h.flat())).toContain(tight(T("px.nd.m.enterprise")));
    await h.key(NODE_KEYS.refresh);
    await h.see(`✗ ${T("px.nd.a.refresh")}`);
    expect(tight(h.flat())).toContain("exitcode100");
    expect(h.server.sent().map(([line]) => line)).toEqual(["POST /nodes/pve1/apt/update"]);
    // Nothing in the tab installs a package.
    expect(h.frame()).not.toContain("dist-upgrade");
  }, LONG);
});

describe("Keys, states, languages, themes and parity of the node", () => {
  /** What the tab and the shell handle outside an open node. */
  const taken = new Set<string>([
    "S", "s", "R", "z", "v", "x", ...[BACKUP_KEYS, JOB_KEYS, PROVISION_KEYS, LIFECYCLE_KEYS, HARDWARE_KEYS, MEDIA_KEYS, NETWORK_KEYS, STORAGE_KEYS, ACCESS_KEYS, WALL_KEYS, CLUSTER_KEYS, FILE_KEYS, DISK_KEYS].flatMap((keys) => Object.values(keys)),
    CLOUD_KEY, CONSOLE_KEY, "a", "u", "c", "g", "/", "f", "e", "t", "j", "k", "tab", "escape", "backspace", "pageup", "pagedown", "up", "down", "left", "right", "return", "?", "q", "L", "T", "E", "P", ..."0123456789",
  ]);
  const { panel, start, stop, restart, reload, refresh, dns, timezone, reboot, shutdown } = NODE_KEYS;
  const NEW: Array<[string, string]> = [
    ...["show", "service list", "update list", "update plan", "update changelog", "dns show", "time show", "certificate list", "log", "task list", "task show"].map((name): [string, string] => [`proxmox node ${name}`, name === "update plan" ? NODE_KEYS.guide : panel]),
    ["start node service", start], ["stop node service", stop], ["restart node service", restart], ["reload node service", reload],
    ["refresh the list of packages", refresh], ["update node DNS", dns], ["update node time zone", timezone], ["reboot node", reboot], ["shut down node", shutdown],
  ];

  // SPECSFY: AC-023
  test("AC-023 the new key takes none of the tab nor of the parity, and the ones of the node only act in it", async () => {
    expect(taken.has(panel)).toBe(false);
    const others = parityRows("linux").find((row) => row.tui === "proxmox")!.actions.filter((action) => !NEW.some(([label]) => label === action.label));
    expect(others.map((action) => action.key)).not.toContain(panel);
    // What moves between the panels and the servers stays the same inside the node.
    const moves = ["g", "u", "c", "j", "k", "?", "q", CONSOLE_KEY, JOB_KEYS.panel, HARDWARE_KEYS.images, NETWORK_KEYS.panel, STORAGE_KEYS.panel, ACCESS_KEYS.panel, WALL_KEYS.panel, CLUSTER_KEYS.panel, FILE_KEYS.panel, DISK_KEYS.panel];
    for (const key of Object.values(NODE_KEYS)) expect(moves).not.toContain(key);
    const h = await fixture();
    await h.see("scsi0");
    for (const [key, seen] of [["f", /g · .*2\/2 · VM/i], ["e", /g · .*1\/2/]] as const) { await h.key(key); await h.see(seen); await h.key("ESCAPE"); }
    for (const [key, seen] of [["n", T("px.a.snap.create")], ["i", new RegExp(`${T("px.f.editOf", { name: "" }).trim()} \\S+ \\(\\d+\\)`)]] as const) { await h.key(key); await h.see(seen); await h.key("ESCAPE"); }
    // The form of the machine only made its plan, to be filled.
    expect(h.server.sent()).toEqual([]);
    h.run.mockClear();
    // The keys of the power do nothing in the other parts.
    await h.node("services", "▌ chrony");
    for (const key of [reboot, shutdown]) await h.key(key);
    expect(h.run).not.toHaveBeenCalled();
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the key opens the node from every panel, and every panel from the node", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    for (const [key, name] of [[HARDWARE_KEYS.images, "y · "], [NETWORK_KEYS.panel, "; · "], [STORAGE_KEYS.panel, "= · "], [ACCESS_KEYS.panel, "- · "], [WALL_KEYS.panel, "[ · "], [CLUSTER_KEYS.panel, "] · "], [FILE_KEYS.panel, "\\ · "], [DISK_KEYS.panel, "' · "], [JOB_KEYS.panel, "h · "]] as const) {
      await h.key(key);
      await h.see(name);
      await h.key(panel);
      await h.see(`${panel} · pve1`);
    }
    await h.key("c");
    await h.key(panel);
    await h.see(`${panel} · pve1`);
    await h.key("g");
    await h.see("g · ");
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the bar and the help have the keys, and the mouse does what the keyboard does", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.node("summary", "8.3.2");
    for (const words of [`${reboot}  `, `${shutdown}  `, "?  ajuda", "q  sair"]) expect(h.bar()).toContain(words);
    await h.see(T("px.nd.n.service", { name: "postfix" }));
    await h.click(T("px.nd.n.service", { name: "postfix" }));
    await h.see("▌ postfix");
    await h.click("chrony");
    await h.see("▌ chrony");
    await h.click(`[${restart}] ${T("px.nd.a.restart")}`);
    await h.see(T("px.planHint", { key: restart }));
    await h.key("ESCAPE");
    await h.click(`○ ${T("px.nd.tab.updates")}`);
    await h.click(`[${NODE_KEYS.guide}] ${T("px.nd.install")}`);
    await h.see("apt update && apt dist-upgrade");
    await h.click(`○ ${T("px.nd.tab.summary")}`);
    await h.click(`[${NODE_KEYS.node}] ${T("px.fw.otherNode")}`);
    await h.see(`${panel} · pve2`);
    await h.key("g");
    await h.key("?");
    await h.see(new RegExp(`${panel} +${T("px.nd.key.panel")}`));
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the console of the node opens from its guide, on the same node", async () => {
    const h = await fixture();
    await h.node("updates", "▌ libnew");
    await h.key(NODE_KEYS.guide);
    await h.see("dist-upgrade");
    await h.key(CONSOLE_KEY);
    await h.see(T("px.co.shell"));
    expect(h.frame()).toContain("pve1");
    await h.key("ESCAPE");
    await h.see("dist-upgrade");
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the secrets of the log and of a task come masked", async () => {
    const h = await fixture();
    await h.node("log", "last line of all");
    expect(h.frame()).toContain("login password=");
    expect(h.frame()).not.toContain("hunter2");
    await h.key("ARROW_RIGHT");
    await h.see(new RegExp(`▌ ${T("px.nd.k.qmstart")}`));
    await h.see("PASSWORD=");
    expect(h.frame()).not.toContain("hunter2");
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 reading, a failure, the privilege of each part, an offline node and the empty lists have their own words", async () => {
    const wait = held();
    const reading = await fixture({ before: (s) => { s.holdNode = wait.promise; } });
    await reading.node("services", T("px.nd.reading"));
    wait.free();
    await reading.see("▌ chrony");

    const denied = await fixture({ before: (s) => { for (const path of ["status", "services", "apt/update", "dns", "time", "certificates/info", "journal", "tasks", "apt/changelog"]) s.fail[`GET /nodes/pve1/${path}`] = { status: 403, message: "Permission check failed" }; } });
    await denied.node("summary", "Sys.Audit");
    for (const need of ["Sys.Audit", "Sys.Audit", "Sys.Audit", "Sys.Audit", "Sys.Syslog", "Sys.Audit"]) {
      await denied.key("ARROW_RIGHT");
      await denied.see(need);
      expect(tight(denied.left())).toContain(tight(T("px.nd.needs", { need, name: "pve1" })));
    }

    const broken = await fixture({ before: (s) => { s.fail["GET /nodes/pve1/services"] = { status: 500, message: "systemctl is gone" }; s.fail["GET /nodes/pve1/apt/changelog"] = { status: 403, message: "Permission check failed" }; } });
    await broken.node("services", "systemctl is gone");
    await broken.key("ARROW_RIGHT");
    await broken.see("▌ libnew");
    await broken.see("Sys.Modify");

    const empty = await fixture({ before: (s) => { s.tasks = []; s.services = []; s.certificates = []; s.journal = []; } });
    for (const [part, words] of [["services", "px.nd.noServices"], ["certificates", "px.nd.noCertificates"], ["log", "px.nd.logEmpty"], ["tasks", "px.nd.noTasks"]] as const) {
      await empty.node(part, T(words));
      await empty.key("g");
    }
    await empty.node("tasks", T("px.nd.noTasks"));
    await empty.key(NODE_KEYS.only);
    await empty.see(T("px.nd.noErrors"));
  }, 40_000);

  // SPECSFY: AC-023
  test("AC-023 a node in order says so, and a notice that could not be read is named", async () => {
    const calm = await fixture({ before: (s) => { s.updates.pve1 = []; s.newest = "6.8.12-4-pve"; s.enterprise = 0; s.services = s.services.filter((x) => x.state !== "failed"); s.certificates = s.certificates.slice(0, 1); } });
    await calm.node("summary", T("px.nd.calm"));
    const partial = await fixture({ before: (s) => { s.fail["GET /nodes/pve1/certificates/info"] = { status: 500, message: "gone" }; } });
    await partial.node("summary", T("px.nd.notChecked", { names: T("px.nd.tab.certificates") }));
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 every text of the node exists in both languages, and only in the TUI", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.nd."));
    expect(keys.filter((key) => TEXT_KEYS.includes(key))).toEqual([]);
    expect(keys.length).toBeGreaterThan(120);
    for (const key of keys) {
      const [pt, en] = [tr(key, {}, "pt-BR"), tr(key, {}, "en")];
      expect(pt).not.toBe(key);
      expect(en).not.toBe(key);
      const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      expect([key, holes(pt)]).toEqual([key, holes(en)]);
    }
  });

  // SPECSFY: AC-023
  test("AC-023 the screen speaks English and draws in the three themes", async () => {
    const say = (key: TextKey, values: Record<string, string | number> = {}) => tr(key, values, "en");
    for (const theme of ["terminal", "night", "day"] as const) {
      const h = await fixture({ en: true, theme });
      await h.see("scsi0");
      await h.key(panel);
      await h.see(say("px.nd.n.service", { name: "postfix" }));
      await h.key("ARROW_RIGHT");
      await h.see("▌ chrony");
      await h.pick("sshd");
      expect(h.left()).toContain(say("px.nd.essential"));
      expect(tight(h.left())).toContain(tight(say("px.nd.r.stop", { a: "sshd" })));
    }
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the twenty commands have their keys in the parity", () => {
    const actions = parityRows("linux").find((row) => row.tui === "proxmox")!.actions;
    expect(NEW.map(([label]) => [label, actions.find((action) => action.label === label)?.key])).toEqual(NEW);
  });
});
