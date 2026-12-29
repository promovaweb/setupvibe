/**
 * Physical disks and pools of Proxmox in the TUI (spec 0105, FR-010, AC-021 to
 * AC-023): the list by node, the detail with SMART, the pools with the devices
 * of ZFS, the new pool, and the GPT, the wipe and the removal with what each
 * one asks for before it runs.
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
import { STORAGE_KEYS } from "../tui/proxmox-storage";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const TB = 1024 ** 4;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
/** A text by its key, in the language that most cases use. */
const T = (key: TextKey, values: Record<string, string | number> = {}) => tr(key, values, "pt-BR");

type Row = Record<string, any>;
const disk = (devpath: string, serial: string, more: Row = {}): Row => ({ devpath, serial, model: "WDC_WD40EFRX-68N32N0", vendor: "ATA", wwn: "unknown", size: 4 * TB, type: "hdd", gpt: 0, health: "PASSED", wearout: "N/A", osdid: -1, ...more });
const part = (parent: string, n: number, used?: string, more: Row = {}): Row => ({ devpath: `${parent}${n}`, parent, type: "partition", size: 512 * 1024 ** 2, gpt: 1, osdid: -1, ...(used ? { used } : {}), ...more });
const evo = { model: "Samsung_SSD_870_EVO_1TB", type: "ssd", size: TB };

/**
 * On pve1, sda is of the system, sdb, sdc and nvme0n1 are free, sdd and sde are
 * the pool `tank`, sdf has what an old use left and no serial, and sdg is the
 * group `antigo`. The sdb of pve2 is another disk, and pve3 is offline.
 */
function cluster() {
  const self = {
    disks: {
      pve1: [
        disk("/dev/sda", "S6PTNS0R100001", { ...evo, used: "partitions", gpt: 1, wearout: 88 }), part("/dev/sda", 1, "BIOS boot"), part("/dev/sda", 2, "EFI", { mounted: 1 }), part("/dev/sda", 3, "LVM", { size: 930 * GB }),
        disk("/dev/sdb", "WD-WCC7K1111111"), disk("/dev/sdc", "WD-WCC7K2222222"),
        disk("/dev/sdd", "S6PTNS0R100002", { ...evo, used: "ZFS", wearout: 22 }), disk("/dev/sde", "S6PTNS0R100003", { ...evo, used: "ZFS", health: "FAILED!", wearout: 4 }),
        disk("/dev/sdf", "unknown", { model: "Cruzer_Blade", type: "usb", size: 32 * GB, health: "UNKNOWN", used: "partitions", gpt: 1 }), part("/dev/sdf", 1, "vfat"),
        disk("/dev/sdg", "WD-WCC7K3333333", { used: "LVM" }),
        disk("/dev/nvme0n1", "S7DNNJ0W900001", { model: "Samsung SSD 990 PRO 2TB", type: "nvme", size: 2 * TB, wearout: 99 }),
      ],
      pve2: [disk("/dev/sda", "S6PTNS0R200001", { ...evo, used: "partitions", gpt: 1 }), part("/dev/sda", 1, "EFI"), disk("/dev/sdb", "WD-WCC7K9999999")],
    } as Record<string, Row[]>,
    smart: {
      "/dev/sdd": { health: "PASSED", type: "ata", attributes: [
        { id: "  5", name: "Reallocated_Sector_Ct", flags: "PO--CK", value: 100, worst: 99, threshold: 10, fail: "-", raw: "0" },
        { id: "177", name: "Wear_Leveling_Count", flags: "PO--C-", value: 22, worst: 22, threshold: 0, fail: "-", raw: "1410" },
      ] },
      "/dev/nvme0n1": { health: "PASSED", type: "text", text: "Critical Warning: 0x00\nPercentage Used: 1%\n", wearout: 99 },
      "/dev/sdf": { health: "UNKNOWN" },
    } as Record<string, Row>,
    lvm: { pve1: [
      { name: "pve", size: 930 * GB, free: 16 * GB, lvcount: 3, children: [{ name: "/dev/sda3" }] },
      { name: "antigo", size: 4 * TB, free: 3 * TB, lvcount: 1, children: [{ name: "/dev/sdg" }] },
    ] } as Record<string, Row[]>,
    thin: { pve1: [{ lv: "data", vg: "pve", lv_size: 800 * GB, used: 200 * GB }] } as Record<string, Row[]>,
    zfs: { pve1: [{ name: "tank", size: TB, alloc: 256 * GB, free: 768 * GB, health: "DEGRADED" }] } as Record<string, Row[]>,
    zpool: {
      name: "tank", state: "DEGRADED", status: "One or more devices has errors.", action: "Replace the device.", scan: "scrub repaired 0B in 00:10:00 with 0 errors on Sun Dec 13 00:34:00 2026", errors: "No known data errors",
      children: [{ name: "tank", state: "DEGRADED", read: 0, write: 0, cksum: 0, children: [{ name: "mirror-0", state: "DEGRADED", read: 0, write: 0, cksum: 0, children: [
        { name: "/dev/sdd", state: "ONLINE", read: 0, write: 0, cksum: 0, leaf: 1 },
        { name: "/dev/sde", state: "FAULTED", read: 3, write: 7, cksum: 12, msg: "too many errors", leaf: 1 },
      ] }] }],
    } as Row,
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images,rootdir", nodes: "pve1" },
      { storage: "vms", type: "zfspool", pool: "tank", content: "images", nodes: "pve1" },
      { storage: "antigo", type: "lvm", vgname: "antigo", content: "images", nodes: "pve1" },
    ] as Row[],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running" },
      { vmid: 101, type: "qemu", node: "pve1", name: "banco", status: "stopped" },
    ] as Row[],
    exitstatus: "OK",
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Row }>,
    holdDisks: undefined as Promise<void> | undefined,
    /** SMART of this node takes longer than the wait: only the read without it answers. */
    slow: "",
    holdTasks: undefined as Promise<void> | undefined,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map(({ line, form }) => [line, form] as const),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok(["pve1", "pve2", "pve3"].map((node) => (node === "pve3" ? { node, status: "offline" } : { node, status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB })));
      if (path === "/cluster/resources") return ok(form.type === "storage" ? self.storages.map((s) => ({ node: "pve1", storage: s.storage, plugintype: s.type, content: s.content, shared: 0, status: "available", disk: 200 * GB, maxdisk: 400 * GB })) : self.guests.map((g) => ({ cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...g })));
      if (path === "/storage") return ok(self.storages);
      // The token reads its own permissions with no path (spec 0121): it sees and manages everything here.
      if (path === "/access/permissions" && !form.path) return ok({ "/": { "VM.Audit": 1, "Sys.Audit": 1, "Datastore.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1 } });
      if (path === "/access/permissions") return ok({ [form.path]: { "VM.Audit": 1, "Datastore.Audit": 1 } });
      if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: self.exitstatus });
      const [, node = "", rest = ""] = path.match(/^\/nodes\/(pve[12])\/(.+)$/) ?? [];
      if (method !== "GET") return ok(`UPID:${node}:0001:0002:0003:disk::root@pam:`);
      if (rest === "storage") return ok(self.storages.map((s) => ({ storage: s.storage, active: 1, enabled: 1, total: 400 * GB, used: 200 * GB, avail: 200 * GB })));
      if (/^storage\/[^/]+\/content$/.test(rest)) return ok([]);
      if (rest === "disks/list") return ok(self.disks[node]);
      if (rest === "disks/smart") return ok(self.smart[form.disk] ?? { health: "PASSED", type: "ata", attributes: [] });
      if (rest === "disks/lvm") return ok({ children: self.lvm[node] ?? [] });
      if (rest === "disks/lvmthin") return ok(self.thin[node] ?? []);
      if (rest === "disks/zfs") return ok(self.zfs[node] ?? []);
      if (rest === "disks/zfs/tank") return ok(self.zpool);
      if (rest === "disks/directory") return ok([]);
      const [, vmid, what] = rest.match(/^qemu\/(\d+)\/([\w/]+)$/) ?? [];
      if (what === "config") return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: vmid === "100" ? "vms:vm-100-disk-0,size=32G" : "local-lvm:vm-101-disk-0,size=32G" });
      if (what === "status/current") return ok({ ...self.guests.find((g) => String(g.vmid) === vmid), cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      return ok([]);
    },
    async answer(method: string, path: string, form: Row): Promise<Response> {
      if (path.includes("/tasks/")) await self.holdTasks;
      if (path.endsWith("/disks/list")) await self.holdDisks;
      if (path === `/nodes/${self.slow}/disks/list` && form.skipsmart !== "1") throw new DOMException("The operation timed out.", "TimeoutError");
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
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvd-"));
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
  /** Opens the disks and waits for the first read. */
  const disks = async (first: string | RegExp = "▌ /dev/") => { await see("scsi0"); await key(DISK_KEYS.panel); await see(first); };
  const pools = async (first: string | RegExp = "▌ ") => { await disks(); await key("ARROW_RIGHT"); await see(`◉ ${T("px.dk.pools")}`); await see(first); };
  /** Selects a line with the arrows. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name}`);
    for (let i = 0; i < 14; i++) await key("k");
    for (let i = 0; i < 14 && !at(); i++) await key("j");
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
  return { ui, server, run, width, height, frame, flat, left, draw, see, key, type, click, pages, field, option, retype, disks, pools, pick, bar, asked, pinned };
}
type Harness = Awaited<ReturnType<typeof fixture>>;
const held = () => { let free = () => {}; const promise = new Promise<void>((resolve) => { free = resolve; }); return { promise, free: () => free() }; };
const FREE = "/dev/sdb · WDC_WD40EFRX-68N32N0 · WD-WCC7K1111111 · 4.0 TB";
const OTHER = "/dev/sdc · WDC_WD40EFRX-68N32N0 · WD-WCC7K2222222 · 4.0 TB";
/** Opens the form of a new pool, with its kind and its name. */
async function creating(h: Harness, kind: TextKey, name: string) {
  await h.disks();
  await h.key(DISK_KEYS.create);
  await h.see(T("px.dk.f.new", { name: "casa" }));
  await h.option(T("px.d.type"), T(kind));
  await h.field(T("px.dk.name"));
  await h.type(name);
}
/** Marks or chooses an item of a list of disks of the form, with a click. */
const take = async (h: Harness, label: string) => {
  for (let i = 0; i < 40 && !h.frame().includes(`□ ${label}`) && !h.frame().includes(`○ ${label}`); i++) await h.key("TAB");
  await h.click(h.frame().includes(`□ ${label}`) ? `□ ${label}` : `○ ${label}`);
};

describe("The list of disks and its detail in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: each disk is identified and has its use, health and wear, by node`, async () => {
      const h = await fixture({ width, height });
      await h.disks();
      // Beside the list the read of SMART is on the screen; under it, only the bar of the scroll has it.
      if (width >= 110) await h.see("Critical Warning: 0x00"); else { await Bun.sleep(500); await h.draw(); }
      await h.pinned("disks-list");
      await h.pick("/dev/sdd");
      expect(h.frame()).toContain(`${DISK_KEYS.panel} · ${T("px.dk.title")} · 10`);
      const text = h.left();
      for (const words of ["Samsung_SSD_870_EVO_1TB", "S6PTNS0R100002", "1.0 TB", "SSD", T("px.dk.owner.zfs", { name: "tank" }), `✓ ${T("px.dk.health")} ${T("px.dk.good")}`, `! ${T("px.dk.wearOf", { n: 78 })}`]) expect(text).toContain(words);
      expect(h.frame()).toMatch(new RegExp(`▌ /dev/sdd .*● ${T("px.dk.taken")}`));
      await h.pick("/dev/sde");
      expect(h.left()).toContain(`✗ ${T("px.dk.health")} ${T("px.dk.bad")}`);
      expect(h.left()).toContain(`✗ ${T("px.dk.wearOf", { n: 96 })}`);
      await h.pick("/dev/sdb");
      expect(h.frame()).toMatch(new RegExp(`▌ /dev/sdb .*○ ${T("px.dk.free")}`));
      expect(h.server.sent()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · ");
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the detail has the serial, the partitions and SMART as a table`, async () => {
      const h = await fixture({ width, height });
      await h.disks();
      await h.pick("/dev/sdd");
      const first = `${h.frame()} ${h.left()} ${h.flat()}`;
      // Under the list, SMART is a page away: it has to be read before the page turns, or the table comes in above it.
      if (width < 110) { await Bun.sleep(500); await h.draw(); }
      for (let i = 0; i < 4 && width < 110 && !h.frame().includes("Reallocated_Sector_Ct"); i++) await h.key(PAGE_DOWN);
      await h.see("Reallocated_Sector_Ct");
      await h.pinned("disks-detail");
      const text = `${first} ${h.flat()} ${await h.pages(5)}`;
      for (const words of [T("px.dk.serial"), "S6PTNS0R100002", T("px.dk.partitions"), "Reallocated_Sector_Ct", "Wear_Leveling_Count", "1410"]) expect(text).toContain(words);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 SMART comes as text for NVMe, and says when the disk reports nothing or could not be read", async () => {
    const h = await fixture({ before: (s) => { s.fail["GET /nodes/pve2/disks/smart"] = { status: 500, message: "smartctl is gone" }; } });
    await h.disks();
    await h.pick("/dev/nvme0n1");
    await h.see("Critical Warning: 0x00");
    await h.pick("/dev/sdf");
    await h.see(T("px.dk.smartNone"));
    expect(h.flat()).toContain(T("px.dk.noSerial"));
    for (let i = 0; i < 4; i++) await h.key("j");
    await h.see("smartctl is gone");
    expect(h.left()).toContain("WD-WCC7K9999999");
  }, LONG);

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the pools have free space, health and storage, and the one of ZFS its devices and last check`, async () => {
      const h = await fixture({ width, height });
      await h.pools();
      await h.pick("tank");
      const text = h.left();
      for (const words of ["ZFS · pve1", `✗ ${T("px.dk.sick", { state: "DEGRADED" })}`, "768 GB", "25%", T("px.dk.storageOf", { names: "vms" })]) expect(text).toContain(words);
      if (width >= 110) await h.see("mirror-0"); else { await Bun.sleep(300); await h.draw(); }
      const first = `${h.frame()} ${h.left()} ${h.flat()}`;
      await h.pinned("disks-pools");
      const all = `${first} ${await h.pages(5)}`;
      for (const words of ["mirror-0", "/dev/sde", "FAULTED", "too many errors", "scrub repaired 0B", "3 · 7 · 12"]) expect(all).toContain(words);
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the pools are summed up over the disks, with the ones that need attention", async () => {
    for (const [width, height] of [[80, 24], [120, 40]] as const) {
      const h = await fixture({ width, height });
      await h.disks();
      for (let i = 0; i < 14; i++) await h.key("k");
      expect(h.left()).toContain(T("px.dk.pools"));
      expect(h.left()).toMatch(/4/);
      expect(h.left()).toContain(height < 40 ? T("px.dk.sickCount", { n: 1 }) : "tank");
    }
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 only the unused ones, the text filter and no match have their own words", async () => {
    const h = await fixture();
    await h.disks();
    await h.key(DISK_KEYS.unused);
    await h.see(`${T("px.dk.title")} · 4/10`);
    expect(h.left()).not.toContain("/dev/sdd");
    await h.key("/");
    await h.type("9999");
    await h.see(`${T("px.dk.title")} · 1/10`);
    expect(h.left()).toContain("WD-WCC7K9999999");
    for (let i = 0; i < 4; i++) await h.key("BACKSPACE");
    await h.type("nada");
    await h.see(T("px.noMatch"));
    await h.key("ESCAPE");
    await h.see("4/10");
    await h.key("ESCAPE");
    await h.see(`${T("px.dk.title")} · 10`);

    const full = await fixture({ before: (s) => { s.disks = { pve1: s.disks.pve1!.filter((d) => /sda|sdd/.test(d.devpath)), pve2: [] }; } });
    await full.disks();
    await full.key(DISK_KEYS.unused);
    await full.see(T("px.dk.noFree"));
    await full.key(DISK_KEYS.create);
    await full.see(T("px.dk.f.new", { name: "casa" }));
    await full.key("RETURN");
    expect(full.frame()).toContain(T("px.dk.f.new", { name: "casa" }));
    expect(full.run).not.toHaveBeenCalled();
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 reading, empty, a failure, the privilege, an offline node and the pools alone out of reach", async () => {
    const wait = held();
    const reading = await fixture({ before: (s) => { s.holdDisks = wait.promise; } });
    await reading.disks(T("px.dk.reading"));
    wait.free();
    await reading.see("▌ /dev/");
    expect(reading.left()).toContain(T("px.dk.offline", { names: "pve3" }));

    const empty = await fixture({ before: (s) => { s.disks = { pve1: [], pve2: [] }; } });
    await empty.disks(T("px.dk.none"));

    const forbidden = await fixture({ before: (s) => { for (const node of ["pve1", "pve2"]) s.fail[`GET /nodes/${node}/disks/list`] = { status: 403, message: "Permission check failed" }; } });
    await forbidden.disks(`✗ ${T("px.c.failed")}`);
    expect(forbidden.left()).toContain("Sys.Audit");

    const slow = await fixture({ before: (s) => { s.slow = "pve2"; } });
    await slow.disks();
    expect(slow.left()).toContain(T("px.dk.slow", { names: "pve2" }));
    await slow.pick("/dev/nvme0n1");
    for (let i = 0; i < 9; i++) await slow.key("j");
    expect(slow.left()).toContain(`WD-WCC7K9999999 4.0 TB · HDD ○ ${T("px.dk.health")} ${T("px.dk.untold")}`);

    const partial = await fixture({ before: (s) => { for (const node of ["pve1", "pve2"]) for (const kind of ["lvmthin", "directory"]) s.fail[`GET /nodes/${node}/disks/${kind}`] = { status: 403, message: "Permission check failed" }; } });
    await partial.disks();
    expect(partial.left()).toContain("/dev/sdb");
    expect(partial.left()).toContain(T("px.dk.poolsUnread"));
  }, LONG);
});

describe("A new pool in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: a ZFS pool takes several disks, each one whole in the choice, with the level and the capacity`, async () => {
      const h = await fixture({ width, height });
      await creating(h, "px.dk.kind.zfs", "rapido");
      await take(h, FREE);
      await take(h, OTHER);
      await h.option(T("px.dk.level"), T("px.dk.level.mirror"));
      expect(h.frame().replace(/[│\s]+/g, " ")).toContain(T("px.dk.capacityOf", { size: "4.0 TB", total: "8.0 TB" }));
      // Neither the disk of the system nor one in use is a choice.
      for (const other of ["/dev/sda", "/dev/sdd", "/dev/sdf", "/dev/sdg"]) expect(h.frame()).not.toMatch(new RegExp(`[□■] ${other}`));
      await h.pinned("disks-form");
      await h.key("RETURN");
      await h.see(T("px.planHint", { key: DISK_KEYS.create }));
      const plan = (await h.pages(6)).replaceAll(" ", "");
      for (const words of ["/dev/sdb", "/dev/sdc", "WD-WCC7K1111111", "WD-WCC7K2222222", "WDC_WD40EFRX-68N32N0", "4.0TB", "--expect-serialWD-WCC7K1111111--expect-serialWD-WCC7K2222222", "--device/dev/sdb--device/dev/sdc"]) expect(plan).toContain(words);
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 the serial numbers go in the order of the disks, and the end selects the new pool", async () => {
    const h = await fixture();
    await creating(h, "px.dk.kind.zfs", "rapido");
    // Marked from the last to the first: the order is the one of the list, for both options.
    await take(h, OTHER);
    await take(h, FREE);
    await h.option(T("px.dk.level"), T("px.dk.level.mirror"));
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: DISK_KEYS.create }));
    const wait = held();
    h.server.holdTasks = wait.promise;
    await h.key(DISK_KEYS.create);
    await h.see("UPID:pve1");
    expect(h.frame()).toContain(T("px.progress"));
    h.server.zfs.pve1!.push({ name: "rapido", size: 4 * TB, alloc: 0, free: 4 * TB, health: "ONLINE" });
    wait.free();
    await h.see(`✓ ${T("px.dk.a.poolCreate")}`);
    expect(h.asked()).toMatchObject({ path: ["disk", "pool", "create"], args: ["rapido"], options: { connection: "casa", node: "pve1", kind: "zfs", device: "/dev/sdb\n/dev/sdc", "expect-serial": "WD-WCC7K1111111\nWD-WCC7K2222222", raid: "mirror" } });
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/disks/zfs", expect.objectContaining({ name: "rapido", raidlevel: "mirror", devices: "/dev/sdb,/dev/sdc", add_storage: "1" })]]);
    await h.key("RETURN");
    await h.see("▌ rapido");
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the level asks for its least number of disks, on its field, and the form stays as it was", async () => {
    const h = await fixture();
    await creating(h, "px.dk.kind.zfs", "rapido");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.dk.e.noDisk"));
    await take(h, FREE);
    await h.option(T("px.dk.level"), T("px.dk.level.raidz"));
    await h.key("RETURN");
    expect(h.frame().replace(/[│\s]+/g, " ")).toContain(T("px.dk.e.few", { level: T("px.dk.level.raidz"), min: 3, n: 1 }));
    expect(h.run).not.toHaveBeenCalled();
    await h.option(T("px.dk.level"), T("px.dk.level.single"));
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: DISK_KEYS.create }));
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 a directory takes one disk and a file system, no disk comes chosen, and the storage may stay out", async () => {
    const h = await fixture();
    await creating(h, "px.dk.kind.directory", "cofre");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.dk.e.noDisk"));
    await take(h, FREE);
    await h.option(T("px.dk.filesystem"), "xfs");
    await h.option(T("px.dk.register"), T("px.no"));
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: DISK_KEYS.create }));
    expect(h.asked().options).toMatchObject({ kind: "directory", device: "/dev/sdb", "expect-serial": "WD-WCC7K1111111", filesystem: "xfs", "no-storage": true });
    expect(h.asked().options).not.toHaveProperty("raid");
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the same path is another disk on another node: the choice does not follow the node", async () => {
    const h = await fixture();
    await creating(h, "px.dk.kind.lvm", "frio");
    await take(h, FREE);
    await h.option(T("px.d.node"), "pve2");
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.dk.e.noDisk"));
    await take(h, "/dev/sdb · WDC_WD40EFRX-68N32N0 · WD-WCC7K9999999");
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: DISK_KEYS.create }));
    expect(h.asked().options).toMatchObject({ node: "pve2", "expect-serial": "WD-WCC7K9999999" });
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 a disk that changed, a name in use and a missing privilege keep the form filled", async () => {
    const h = await fixture({ before: (s) => { s.fail["POST /nodes/pve1/disks/lvm"] = { status: 403, message: "Permission check failed" }; } });
    await creating(h, "px.dk.kind.lvm", "tank");
    await take(h, FREE);
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.dk.e.taken"));
    await h.retype(T("px.dk.name"), "frio");
    // Another disk took the path after the screen was read.
    h.server.disks.pve1!.find((d) => d.devpath === "/dev/sdb")!.serial = "OUTRO";
    await h.key("RETURN");
    await h.see(T("px.refused"));
    expect(h.flat()).toContain(T("px.dk.err.changed", { path: "/dev/sdb", shown: "WD-WCC7K1111111", found: "OUTRO" }));
    await h.see("OUTRO");
    await Bun.sleep(50);
    await h.key("RETURN");
    await h.see(T("px.dk.f.new", { name: "casa" }));
    expect(h.frame()).toContain("frio");
    // What was chosen was the disk, not its path: the one that is there now has to be chosen again.
    await h.key("RETURN");
    expect(h.frame()).toContain(T("px.dk.e.noDisk"));
    await take(h, "/dev/sdb · WDC_WD40EFRX-68N32N0 · OUTRO");
    await h.key("RETURN");
    await h.see(T("px.planHint", { key: DISK_KEYS.create }));
    await h.key(DISK_KEYS.create);
    await h.see(`✗ ${T("px.dk.a.poolCreate")}`);
    expect(h.flat()).toContain("Sys.Modify");
    expect(h.flat()).toContain("Datastore.Allocate");
    await h.key("RETURN");
    await h.see(T("px.dk.f.new", { name: "casa" }));
    expect(h.frame()).toContain("frio");
  }, LONG);
});

describe("What a disk and a pool lose, in the TUI", () => {
  // SPECSFY: AC-023
  test("AC-023 the wipe does not run with the common confirmation, and runs with the path typed", async () => {
    const h = await fixture({ local: true });
    await h.disks();
    await h.pick("/dev/sdc");
    await h.key(DISK_KEYS.remove);
    await h.see(T("px.dk.typePath", { value: "/dev/sdc" }));
    // The whole disk is over the field, and not only under it.
    const over = h.flat();
    expect(over.indexOf(OTHER)).toBeGreaterThan(-1);
    expect(over.indexOf(OTHER)).toBeLessThan(over.indexOf(T("px.dk.typePath", { value: "/dev/sdc" })));
    const plan = await h.pages(4);
    for (const words of ["WDC_WD40EFRX-68N32N0", "WD-WCC7K2222222", "4.0 TB", "--confirm /dev/sdc"]) expect(plan).toContain(words);
    for (const text of ["", "y", "s", DISK_KEYS.remove, "/dev/sd"]) {
      await h.type(text);
      await h.key("RETURN");
      expect(h.server.sent()).toEqual([]);
      for (let i = 0; i < text.length; i++) await h.key("BACKSPACE");
    }
    await h.type("/dev/sdc");
    await h.key("RETURN");
    await h.see(`✓ ${T("px.dk.a.diskWipe")}`);
    expect(h.asked()).toMatchObject({ path: ["disk", "wipe"], args: ["/dev/sdc"], options: { node: "pve1", "expect-serial": "WD-WCC7K2222222", confirm: "/dev/sdc" } });
    expect(h.server.sent()).toEqual([["PUT /nodes/pve1/disks/wipedisk", { disk: "/dev/sdc" }]]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 by token the wipe has its plan, the notice and the command of the node, and never runs", async () => {
    const h = await fixture();
    await h.disks();
    await h.pick("/dev/sdc");
    await h.key(DISK_KEYS.remove);
    await h.see("root@pam");
    const plan = (await h.pages(4)).replaceAll(" ", "");
    for (const words of ["setupvibeproxmoxdiskwipe/dev/sdc", "--expect-serialWD-WCC7K2222222", "--confirm/dev/sdc", "WDC_WD40EFRX-68N32N0"]) expect(plan).toContain(words);
    expect(h.frame()).not.toContain(T("px.dk.typePath", { value: "/dev/sdc" }));
    for (const key of [DISK_KEYS.remove, "RETURN", "y"]) await h.key(key);
    expect(h.server.sent()).toEqual([]);
    expect(h.run.mock.calls.every(([request]) => request.options["dry-run"] === true)).toBe(true);
  }, LONG);

  for (const local of [false, true]) {
    // SPECSFY: AC-023
    test(`AC-023 the disk of the system has a sign, a colour and a word, and no action, ${local ? "on the node" : "by token"}`, async () => {
      const h = await fixture({ local });
      await h.disks();
      await h.pick("/dev/sda");
      expect(h.frame()).toMatch(new RegExp(`▌ /dev/sda .*◆ ${T("px.dk.system")}`));
      expect(h.left()).toContain(T("px.dk.why.system"));
      for (const text of [`[${DISK_KEYS.init}]`, `[${DISK_KEYS.remove}]`]) expect(h.frame()).not.toContain(text);
      for (const words of [T("px.dk.key.init"), T("px.dk.key.wipe")]) expect(h.bar()).not.toContain(words);
      for (const key of [DISK_KEYS.init, DISK_KEYS.remove]) await h.key(key);
      expect(h.run).not.toHaveBeenCalled();
      expect(h.frame()).not.toContain(T("px.plan"));
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 a disk in use has the actions off with its owner, and one with old content is wiped before it is initialized", async () => {
    const h = await fixture({ local: true });
    await h.disks();
    await h.pick("/dev/sdd");
    expect(h.left()).toMatch(new RegExp(`○ \\[${DISK_KEYS.init}\\] ${T("px.dk.init")} · \\[${DISK_KEYS.remove}\\] ${T("px.dk.wipe")}`));
    expect(h.left()).toContain(T("px.dk.why.pool", { owner: T("px.dk.owner.zfs", { name: "tank" }) }));
    for (const key of [DISK_KEYS.init, DISK_KEYS.remove]) await h.key(key);
    expect(h.run).not.toHaveBeenCalled();
    await h.pick("/dev/sdf");
    expect(h.left()).toContain(T("px.dk.why.leftover", { use: "vfat" }));
    await h.key(DISK_KEYS.init);
    expect(h.run).not.toHaveBeenCalled();
    // It tells no serial number: the check is left out, and the plan says so.
    await h.key(DISK_KEYS.remove);
    await h.see(T("px.dk.typePath", { value: "/dev/sdf" }));
    expect(h.asked().options).not.toHaveProperty("expect-serial");
    expect(h.flat()).toContain(`! ${T("px.dk.noCheck", { path: "/dev/sdf" })}`);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the GPT has the disk whole in the plan and sends its serial number", async () => {
    const h = await fixture();
    await h.disks();
    await h.pick("/dev/nvme0n1");
    await h.key(DISK_KEYS.init);
    await h.see(T("px.planHint", { key: DISK_KEYS.init }));
    const plan = await h.pages(3);
    for (const words of ["/dev/nvme0n1", "Samsung SSD 990 PRO 2TB", "S7DNNJ0W900001", "2.0 TB"]) expect(plan).toContain(words);
    await h.key(DISK_KEYS.init);
    await h.see(`✓ ${T("px.dk.a.diskInit")}`);
    expect(h.asked().options).toMatchObject({ node: "pve1", "expect-serial": "S7DNNJ0W900001" });
    expect(h.server.sent()).toEqual([["POST /nodes/pve1/disks/initgpt", { disk: "/dev/nvme0n1" }]]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the removal of a pool asks what goes with it and for its name", async () => {
    const h = await fixture();
    await h.pools();
    await h.pick("antigo");
    await h.key(DISK_KEYS.remove);
    await h.see(T("px.dk.f.remove", { name: "antigo" }));
    await h.option(T("px.dk.takeStorage"), T("px.yes"));
    await h.option(T("px.dk.eraseDisks"), T("px.yes"));
    await h.key("RETURN");
    await h.see(T("px.typeName", { value: "antigo" }));
    const plan = await h.pages(4);
    for (const words of ["/dev/sdg", "WD-WCC7K3333333", "WDC_WD40EFRX-68N32N0", "4.0 TB", "--confirm-name antigo"]) expect(plan).toContain(words);
    await h.key("RETURN");
    await h.type("tank");
    await h.key("RETURN");
    expect(h.server.sent()).toEqual([]);
    for (let i = 0; i < 4; i++) await h.key("BACKSPACE");
    await h.type("antigo");
    await h.key("RETURN");
    await h.see(`✓ ${T("px.dk.a.poolRemove")}`);
    expect(h.asked()).toMatchObject({ path: ["disk", "pool", "remove"], args: ["antigo"], options: { node: "pve1", kind: "lvm", "cleanup-config": true, "cleanup-disks": true, "confirm-name": "antigo" } });
    expect(h.server.sent().map(([line]) => line)).toEqual(["DELETE /nodes/pve1/disks/lvm/antigo"]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 a pool of the system has no removal, and one with machines is refused with them", async () => {
    const h = await fixture();
    await h.pools();
    await h.pick("data");
    expect(h.left()).toContain(T("px.dk.why.systemPool"));
    expect(h.frame()).not.toContain(`[${DISK_KEYS.remove}] ${T("px.a.remove")}`);
    await h.key(DISK_KEYS.remove);
    expect(h.frame()).not.toContain(T("px.dk.f.remove", { name: "data" }));
    await h.pick("tank");
    await h.key(DISK_KEYS.remove);
    await h.see(T("px.dk.f.remove", { name: "tank" }));
    await h.key("RETURN");
    await h.see(T("px.refused"));
    expect(h.flat()).toContain(T("px.dk.err.machines"));
    expect(h.flat()).toContain("web-01");
    await h.key("RETURN");
    await h.see(T("px.dk.f.remove", { name: "tank" }));
    expect(h.server.sent()).toEqual([]);
  }, LONG);
});

describe("Keys, languages, themes and parity of the disks", () => {
  /** What the tab and the shell handle outside an open screen of disks. */
  const taken = new Set<string>([
    "S", "s", "R", "z", "v", "x", ...[BACKUP_KEYS, JOB_KEYS, PROVISION_KEYS, LIFECYCLE_KEYS, HARDWARE_KEYS, MEDIA_KEYS, NETWORK_KEYS, STORAGE_KEYS, ACCESS_KEYS, WALL_KEYS, CLUSTER_KEYS, FILE_KEYS].flatMap((keys) => Object.values(keys)),
    CLOUD_KEY, CONSOLE_KEY, "a", "u", "c", "g", "/", "f", "e", "t", "j", "k", "tab", "escape", "backspace", "pageup", "pagedown", "up", "down", "left", "right", "return", "?", "q", "L", "T", "E", "P", ..."0123456789",
  ]);
  const NEW = ["proxmox disk list", "proxmox disk show", "proxmox disk pool list", "proxmox disk pool show", "initialize physical disk", "wipe physical disk", "create disk pool", "remove disk pool"];

  // SPECSFY: AC-021
  test("AC-021 the new key takes none of the tab nor of the parity, and the ones of the list only act in it", async () => {
    expect(taken.has(DISK_KEYS.panel)).toBe(false);
    const others = parityRows("linux").find((row) => row.tui === "proxmox")!.actions.filter((action) => !NEW.includes(action.label));
    expect(others.map((action) => action.key)).not.toContain(DISK_KEYS.panel);
    // What moves between the panels and the servers stays the same inside the list.
    const moves = ["g", "u", "c", "j", "k", "?", "q", JOB_KEYS.panel, HARDWARE_KEYS.images, NETWORK_KEYS.panel, STORAGE_KEYS.panel, ACCESS_KEYS.panel, WALL_KEYS.panel, CLUSTER_KEYS.panel, FILE_KEYS.panel];
    for (const key of Object.values(DISK_KEYS)) expect(moves).not.toContain(key);
    const h = await fixture();
    await h.see("scsi0");
    for (const [key, seen] of [["f", /g · .*2\/2 · VM/i], ["e", /g · .*1\/2/]] as const) { await h.key(key); await h.see(seen); await h.key("ESCAPE"); }
    await h.key("n");
    await h.see(T("px.a.snap.create"));
    expect(h.run).not.toHaveBeenCalled();
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the key opens the disks from every panel, the bar and the help have the keys, and a click does the same", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    for (const panel of ["y", ";", "=", "-", "[", "]", "\\", "c", "h"]) {
      await h.key(panel);
      await h.key(DISK_KEYS.panel);
      await h.see(`${DISK_KEYS.panel} · ${T("px.dk.title")}`);
      await h.key("y");
      await h.see("y · Imagens");
      await h.key(DISK_KEYS.panel);
    }
    await h.see("▌ /dev/");
    for (const words of [`${DISK_KEYS.create}  `, `${DISK_KEYS.unused}  `, "?  ajuda", "q  sair"]) expect(h.bar()).toContain(words);
    await h.click("/dev/sdc");
    await h.see("▌ /dev/sdc");
    await h.click(`[${DISK_KEYS.init}] ${T("px.dk.init")}`);
    await h.see(T("px.planHint", { key: DISK_KEYS.init }));
    await h.key("ESCAPE");
    await h.click(`○ ${T("px.dk.pools")}`);
    await h.see(`◉ ${T("px.dk.pools")}`);
    await h.click("antigo");
    await h.click(`[${DISK_KEYS.remove}] ${T("px.a.remove")}`);
    await h.see(T("px.dk.f.remove", { name: "antigo" }));
    await h.key("ESCAPE");
    await h.key("g");
    await h.key("?");
    await h.see(new RegExp(`${DISK_KEYS.panel} +${T("px.dk.key.panel")}`));
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 every text of the disks exists in both languages, and only in the TUI", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.dk."));
    // The disks of a VM have the same prefix, shared with the web: a text of here cannot take the place of one of them.
    expect(keys.filter((key) => TEXT_KEYS.includes(key))).toEqual([]);
    expect(keys.length).toBeGreaterThan(80);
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
    for (const theme of ["terminal", "night", "day"] as const) {
      const h = await fixture({ en: true, theme });
      await h.disks();
      await h.see(tr("px.dk.title", {}, "en"));
      await h.pick("/dev/sda");
      expect(h.left()).toContain(tr("px.dk.why.system", {}, "en"));
      expect(h.left()).toContain(tr("px.dk.free", {}, "en"));
    }
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 the eight commands have their keys in the parity", () => {
    const actions = parityRows("linux").find((row) => row.tui === "proxmox")!.actions;
    const { panel, init, remove, create } = DISK_KEYS;
    const keys = [panel, panel, panel, panel, init, remove, create, remove];
    expect(NEW.map((label) => [label, actions.find((action) => action.label === label)?.key])).toEqual(NEW.map((label, i) => [label, keys[i]]));
  });
});
