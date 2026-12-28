/**
 * History of use of Proxmox in the TUI (spec 0107, FR-008, AC-021 to AC-023):
 * the charts of a node, a guest and a storage, the period, the top consumers,
 * the forecast of the storages, the states and the keys.
 *
 * The server is a fake over `fetch`. No test reaches a network, a Proxmox server
 * or the real `pvesh`, and nothing here may send anything but a read.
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
import { cellsOf, columnsOf, GAP, METRIC_KEYS, METRIC_PARTS, type MetricPart } from "../tui/proxmox-metrics";
import { NETWORK_KEYS } from "../tui/proxmox-network";
import { NODE_KEYS } from "../tui/proxmox-node";
import { STORAGE_KEYS } from "../tui/proxmox-storage";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const MB = 1024 ** 2;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const NOW = new Date("2026-12-27T12:00:00.000Z");
const EPOCH = NOW.getTime() / 1000;
const DAY = 86_400;
const STEPS: Record<string, number> = { hour: 60, day: 1800, week: 3 * 3600, month: 12 * 3600, year: 7 * DAY };
const POINTS = 70;
const P = METRIC_KEYS;

type Values = Record<string, string | number>;
type Row = Record<string, any>;
/** `at` goes from 0 to 1 along the period, and the points of `gap` have only their time. */
const series = (timeframe: string, fields: (at: number) => Row, gap: (i: number) => boolean = () => false): Row[] =>
  Array.from({ length: POINTS }, (_, i) => ({ time: EPOCH - (POINTS - i) * STEPS[timeframe]!, ...(gap(i) ? {} : fields(i / (POINTS - 1))) }));

/** pve1 and pve2 answer, and pve3 is offline. `web-01` runs, `banco` is off, and `nas` fills while `local` is stable. */
function cluster() {
  const self = {
    online: { pve1: true, pve2: true, pve3: false } as Record<string, boolean>,
    down: false,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running" },
      { vmid: 101, type: "qemu", node: "pve1", name: "banco", status: "stopped" },
      { vmid: 200, type: "lxc", node: "pve2", name: "dns", status: "running" },
    ] as Row[],
    storages: [
      { node: "pve1", storage: "local", shared: 0, disk: 200 * GB, maxdisk: 400 * GB },
      { node: "pve1", storage: "nas", shared: 1, disk: 900 * GB, maxdisk: 1000 * GB },
      { node: "pve2", storage: "nas", shared: 1, disk: 900 * GB, maxdisk: 1000 * GB },
      { node: "pve2", storage: "novo", shared: 0, disk: 10 * GB, maxdisk: 100 * GB },
    ] as Row[],
    gap: (i: number) => i >= 20 && i < 30,
    /** Answers of a history, by its path under `/nodes`, in the place of the usual one. */
    history: {} as Record<string, (timeframe: string) => Row[]>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Row }>,
    hold: undefined as Promise<void> | undefined,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")),
    asked: (path: string) => self.calls.filter((c) => c.line === `GET /nodes/${path}/rrddata`),
    rrd(path: string, timeframe: string): Row[] {
      const own = self.history[path];
      if (own) return own(timeframe);
      const guest = (cpu: number, rate: number) => (at: number): Row => ({ cpu: cpu * (0.5 + at), mem: 2 * GB, maxmem: 4 * GB, disk: 5 * GB, maxdisk: 20 * GB, netin: rate * MB, netout: rate * MB / 4, diskread: MB, diskwrite: 2 * MB });
      switch (path) {
        case "pve1": return series(timeframe, (at) => ({ cpu: 0.1 + 0.7 * at, iowait: 0.02, loadavg: 1.5, memused: 24 * GB, memtotal: 64 * GB, swapused: GB, swaptotal: 8 * GB, rootused: 82 * GB, roottotal: 94 * GB, netin: (9 - 8 * at) * MB, netout: 0 }), self.gap);
        case "pve2": return series(timeframe, () => ({ cpu: 0.5, iowait: 0, loadavg: 4, memused: 60 * GB, memtotal: 64 * GB, swapused: 0, swaptotal: 0, rootused: 10 * GB, roottotal: 94 * GB, netin: MB, netout: MB }));
        case "pve1/qemu/100": return series(timeframe, guest(0.4, 1), self.gap);
        case "pve1/qemu/101": return series(timeframe, () => ({ maxmem: 4 * GB, maxdisk: 32 * GB }));
        case "pve2/lxc/200": return series(timeframe, guest(0.1, 8));
        case "pve1/storage/nas": case "pve2/storage/nas": return series(timeframe, (at) => ({ used: (900 - 10 * 34.5 * (1 - at) * (STEPS[timeframe]! / STEPS.month!)) * GB, total: 1000 * GB }));
        case "pve1/storage/local": return series(timeframe, () => ({ used: 200 * GB, total: 400 * GB }));
        case "pve2/storage/novo": return series(timeframe, () => ({ used: 10 * GB, total: 100 * GB }), (i) => i < POINTS - 4);
      }
      return [];
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const form = Object.fromEntries(new URLSearchParams(init.body ?? at.search)) as Row;
      if (self.down) throw new TypeError("Unable to connect");
      self.calls.push({ line: `${init.method} ${path}`, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok(Object.keys(self.online).map((node) => (self.online[node] ? { node, status: "online", cpu: 0.24, maxcpu: 16, mem: 24 * GB, maxmem: 64 * GB } : { node, status: "offline" })));
      if (path === "/cluster/resources") return ok(form.type === "storage" ? self.storages.map((s) => ({ plugintype: s.shared ? "nfs" : "dir", content: "images", status: "available", ...s })) : self.guests.map((g) => ({ cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...g })));
      if (path === "/storage") return ok([...new Set(self.storages.map((s) => s.storage))].map((storage) => ({ storage, type: storage === "nas" ? "nfs" : "dir", content: "images", ...(storage === "nas" ? { shared: 1 } : {}) })));
      const [, history] = path.match(/^\/nodes\/(.+)\/rrddata$/) ?? [];
      if (history) {
        await self.hold;
        return ok(self.rrd(history, form.timeframe));
      }
      if (/\/config$/.test(path)) return ok({ name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: "local:vm-100-disk-0,size=32G" });
      if (/\/status\/current$/.test(path)) return ok({ ...self.guests.find((g) => path.includes(`/${g.vmid}/`)), cpus: 2 });
      return ok([]);
    },
  };
  return self;
}
type Server = ReturnType<typeof cluster>;

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: Server) => void }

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
  const deps = { db, fetch: server.fetch as never, isRoot: () => true, which: () => false, now: () => NOW, clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  const run = spyOn(data, "runProxmox");
  const reads = spyOn(data, "readHistory");
  cleanup.push(async () => {
    run.mockRestore();
    reads.mockRestore();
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
  /** A text by its key, in the language of the case. */
  const T = (key: TextKey, values: Values = {}) => tr(key, values, en ? "en" : "pt-BR");
  let rows: number = height;
  const frame = () => readFrame(ui);
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } frame(); };
  /** Draws until the text is on the screen; fails with the frame after fifteen seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(4, text.length - 1), y);
    await draw();
  };
  /** Every page of the panel, which a short terminal only shows with PgDn. */
  const pages = async (n = 12) => { let text = frame(); for (let i = 0; i < n; i++) { await key(PAGE_DOWN); text += frame(); } return text; };
  const resize = async (w: number, h: number) => { ui.resize(w, h); rows = h; await draw(); };
  /** Opens the history of the selected guest, on one of its parts. */
  const history = async (part: MetricPart = "use", first?: string | RegExp) => {
    await see("scsi0");
    await key(P.panel);
    await see(`◉ ${T("px.mt.tab.use")}`);
    for (let i = 0; i < METRIC_PARTS.indexOf(part); i++) await key("ARROW_RIGHT");
    await see(`◉ ${T(`px.mt.tab.${part}` as TextKey)}`);
    if (first) await see(first);
  };
  /** Opens the history of the first node, from the servers. */
  const node = async () => { await see("scsi0"); await key("c"); await key(P.panel); await see(`${P.panel} · pve1`); await see(T("px.mt.m.cpu")); await see(T("px.mt.s.min")); };
  /** Opens the history of a storage, from the panel of the storages. */
  const storage = async (name: string) => {
    await see("scsi0");
    await key(STORAGE_KEYS.panel);
    await see("▌ ");
    for (let i = 0; i < 6 && !frame().includes(`▌ ${name}`); i++) await key("j");
    await key(P.panel);
    await see(`${P.panel} · ${name}`);
  };
  const bar = () => frame().split("\n")[rows - 1]!;
  /** What the screen asked last for a part. */
  const last = () => reads.mock.calls.at(-1)![1] as Row;
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const at = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(at, panels);
    expect(panels).toBe(await at.text());
  };
  await see("web-01");
  return { ui, server, run, reads, T, width, height, frame, draw, see, key, click, pages, resize, history, node, storage, bar, last, pinned };
}
const held = () => { let free = () => {}; const promise = new Promise<void>((resolve) => { free = resolve; }); return { promise, free: () => free() }; };
/** A text with its spaces and breaks taken, for what wraps. */
const tight = (text: string) => text.replace(/[\s│█▀▄]+/g, "");
const PERIODS = ["day", "week", "month", "year", "hour"] as const;

describe("The history of a target in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: a node has the chart, the summary and the trend of each metric`, async () => {
      const h = await fixture({ width, height });
      await h.node();
      await h.pinned("metrics-node");
      const text = await h.pages();
      for (const metric of ["cpu", "iowait", "load", "memory", "swap", "rootfs", "net-in", "net-out"] as const) expect(text).toContain(h.T(`px.mt.m.${metric}`));
      for (const word of ["min", "average", "max"] as const) expect(text).toContain(h.T(`px.mt.s.${word}`));
      expect(text).toContain(`↑ ${h.T("px.mt.t.rising")}`);
      expect(text).toContain(`↓ ${h.T("px.mt.t.falling")}`);
      expect(text).toContain(`→ ${h.T("px.mt.t.stable")}`);
      // Memory: the size and its part of the total.
      expect(text).toContain("37.5%");
      expect(text).toContain("80.0%");
      expect(h.server.sent()).toEqual([]);
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: a guest has the two series of the network and of the disk`, async () => {
      const h = await fixture({ width, height });
      await h.history("use", h.T("px.mt.s.min"));
      expect(h.frame()).toContain(`${P.panel} · web-01 (100)`);
      await h.pinned("metrics-guest");
      const text = await h.pages();
      for (const metric of ["cpu", "memory", "net-in", "net-out", "disk-read", "disk-write"] as const) expect(text).toContain(h.T(`px.mt.m.${metric}`));
      // Only a container has the use inside its disk.
      expect(text).not.toContain(h.T("px.mt.m.rootfs"));
      expect(h.server.asked("pve1/qemu/100").length).toBeGreaterThan(0);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the storage of the panel opens on its use, and a container has its disk", async () => {
    const h = await fixture();
    await h.storage("nas");
    await h.see(h.T("px.mt.m.usage"));
    await h.see("90.0%");
    expect(h.server.asked("pve1/storage/nas").length + h.server.asked("pve2/storage/nas").length).toBeGreaterThan(0);
    await h.key("g");
    for (let i = 0; i < 4; i++) await h.key("j");
    await h.see("▌ dns");
    await h.key(P.panel);
    await h.see(`${P.panel} · dns (200)`);
    await h.see(h.T("px.mt.m.rootfs"));
  }, LONG);

  for (const en of [false, true]) {
    // SPECSFY: AC-021
    test(`AC-021 a key goes through the periods, each with its own read (${en ? "en" : "pt-BR"})`, async () => {
      const h = await fixture({ en });
      await h.node();
      for (const [i, period] of PERIODS.entries()) {
        if (i) await h.key(P.period);
        await h.see(`◉ ${h.T(`px.mt.${period}`)}`);
        await h.see(h.T("px.mt.s.min"));
        expect(h.server.asked("pve1").at(-1)!.form).toEqual({ timeframe: period, cf: "AVERAGE" });
      }
      await h.key(P.period);
      await h.see(`◉ ${h.T("px.mt.day")}`);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the average gives place to the maximum, by the key and by the mouse", async () => {
    const h = await fixture();
    await h.node();
    await h.key(P.value);
    await h.see(`◉ ${h.T("px.mt.max")}`);
    await h.see(h.T("px.mt.s.averageOfPeaks"));
    expect(h.server.asked("pve1").at(-1)!.form.cf).toBe("MAX");
    await h.click(`○ ${h.T("px.mt.average")}`);
    await h.see(`◉ ${h.T("px.mt.average")}`);
    await h.click(`○ ${h.T("px.mt.week")}`);
    await h.see(`◉ ${h.T("px.mt.week")}`);
    expect(h.last()).toMatchObject({ timeframe: "week", cf: "average" });
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 a stretch without data has a sign of its own, and zero has another", async () => {
    const values = [0, 0, null, null, 4, 4];
    const epochs = values.map((_, i) => 1000 + i * 60);
    const cells = cellsOf({ epochs, stepSeconds: 60 }, values, 12, "average");
    expect(cells).toEqual([0, 0, 0, 0, null, null, null, null, 4, 4, 4, 4]);
    const rows = columnsOf(cells, 4, 2);
    expect(rows).toEqual(["        ████", `▁▁▁▁${GAP.repeat(4)}████`]);
    // A gap of one point still has its place.
    expect(cellsOf({ epochs, stepSeconds: 60 }, [1, 1, null, 1, 1, 1], 7, "average").filter((v) => v === null)).toHaveLength(1);

    const h = await fixture();
    await h.node();
    expect(h.frame()).toMatch(new RegExp(`█*[▁-█]+${GAP.replace(/[.*]/g, "\\$&")}{5,}[▁-█]+`));
    expect(h.frame()).toContain(h.T("px.mt.s.gap"));
    const whole = await fixture({ before: (s) => { s.gap = () => false; } });
    await whole.node();
    expect(whole.frame()).not.toContain(GAP.repeat(3));
    expect(whole.frame()).not.toContain(whole.T("px.mt.s.gap"));
  }, LONG);
});

describe("The top consumers and the forecast in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the consumers come from the highest to the lowest, with their bars`, async () => {
      const h = await fixture({ width, height });
      await h.history("top", "▌ web-01");
      await h.pinned("metrics-top");
      const text = await h.pages(3);
      expect(text.indexOf("web-01 (100)")).toBeGreaterThan(-1);
      expect(text).toContain("dns (200)");
      expect(text).toContain("━");
      expect(tight(text)).toContain(tight(h.T("px.mt.w.leftOutOne")));
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 the metric changes the order, the scope reads one node, and Enter opens the guest", async () => {
    const h = await fixture();
    await h.history("top", "▌ web-01");
    expect(h.last()).toMatchObject({ metric: "cpu", by: "average", timeframe: "day" });
    await h.key(P.metric);
    await h.see(`◉ ${h.T("px.mt.top.memory")}`);
    await h.key(P.metric);
    await h.see(`◉ ${h.T("px.mt.top.network")}`);
    await h.see(/dns \(200\)[^]*web-01 \(100\)/);
    await h.click(`○ ${h.T("px.mt.top.disk-io")}`);
    await h.see(`◉ ${h.T("px.mt.top.disk-io")}`);
    expect(h.last().metric).toBe("disk-io");
    await h.key(P.scope);
    await h.see("◉ pve1");
    expect(h.last().node).toBe("pve1");
    await h.see("▌ web-01");
    expect(h.frame()).not.toContain("dns (200)");
    await h.click(`○ ${h.T("px.mt.everywhere")}`);
    await h.see("dns (200)");
    await h.click("dns (200)");
    await h.see("▌ dns");
    await h.key("RETURN");
    await h.see("g · ");
    await h.see(/▌ dns/);
    await h.see(new RegExp(`${h.T("px.details")} · dns`));
  }, LONG);

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: the storage that fills first comes first, and it is said to be an estimate`, async () => {
      const h = await fixture({ width, height });
      await h.history("forecast", "▌ nas");
      await h.pinned("metrics-forecast");
      expect(tight(h.frame())).toContain(tight(h.T("px.mt.fc.note")));
      expect(h.frame()).toMatch(new RegExp(`▌ nas .*! ${h.T("px.mt.fc.days", { n: 10 })}`));
      const text = await h.pages(4);
      expect(text).toContain("90%");
      expect(text).toContain(h.T("px.mt.fc.perDay", { size: "10 GB" }));
      expect(text).toContain("2027-01-0");
      expect(text.indexOf("nas")).toBeGreaterThan(-1);
      expect(h.last().timeframe).toBe("month");
    }, LONG);
  }

  for (const en of [false, true]) {
    // SPECSFY: AC-022
    test(`AC-022 a stable storage and one with little history say so, without a number (${en ? "en" : "pt-BR"})`, async () => {
      const h = await fixture({ en, before: (s) => { s.history["pve1/storage/local"] = (t) => series(t, (at) => ({ used: (300 - 100 * at) * GB, total: 400 * GB })); s.storages.push({ node: "pve1", storage: "calmo", shared: 0, disk: 50 * GB, maxdisk: 100 * GB }); s.history["pve1/storage/calmo"] = (t) => series(t, () => ({ used: 50 * GB, total: 100 * GB })); } });
      await h.history("forecast", "▌ nas");
      // The summary over the panel has the names of the storages too.
      const panel = () => h.frame().slice(h.frame().indexOf(`${P.panel} · `));
      const line = (name: string) => panel().split("\n").find((l) => l.includes(` ${name} `))!;
      expect(line("calmo")).toContain(`→ ${h.T("px.mt.fc.stable")}`);
      expect(line("local")).toContain(`↓ ${h.T("px.mt.fc.shrinking")}`);
      expect(line("novo")).toContain(`? ${h.T("px.mt.fc.insufficient")}`);
      for (const name of ["calmo", "local", "novo"]) expect(line(name)).not.toMatch(/\d+ (?:dias|days)/);
      const at = (name: string) => panel().indexOf(` ${name} `);
      expect(at("calmo")).toBeLessThan(at("local"));
      expect(at("local")).toBeLessThan(at("novo"));
      // Enter goes from the forecast to the chart of the storage.
      await h.key("RETURN");
      await h.see(`${P.panel} · nas`);
      await h.see(h.T("px.mt.m.usage"));
    }, LONG);
  }

  for (const part of METRIC_PARTS) {
    // SPECSFY: AC-022
    test(`AC-022 a read that fails in "${part}" says why and is tried again`, async () => {
      const paths = ["pve1/qemu/100", "pve1/qemu/101", "pve2/lxc/200", "pve1/storage/nas", "pve2/storage/nas", "pve1/storage/local", "pve2/storage/novo"];
      const h = await fixture({ before: (s) => { for (const path of paths) s.fail[`/nodes/${path}/rrddata`] = { status: 500, message: "rrdcached is gone" }; } });
      await h.history(part, "rrdcached is gone");
      expect(h.frame()).toContain(h.T("px.err.server-error"));
      h.server.fail = {};
      if (part === "top") await h.click(`[u] ${h.T("px.mt.again")}`); else await h.key("u");
      await h.see(part === "use" ? h.T("px.mt.s.min") : part === "top" ? "▌ web-01" : "▌ nas");
      expect(h.frame()).not.toContain("rrdcached is gone");
    }, LONG);
  }
});

describe("The keys and the states of the history in the TUI", () => {
  /** Every key that the tab handled before, by name. */
  const taken = new Set<string>([
    "S", "s", "R", "z", "v", "x", ...[BACKUP_KEYS, JOB_KEYS, PROVISION_KEYS, LIFECYCLE_KEYS, HARDWARE_KEYS, MEDIA_KEYS, NETWORK_KEYS, STORAGE_KEYS, ACCESS_KEYS, WALL_KEYS, CLUSTER_KEYS, FILE_KEYS, DISK_KEYS, NODE_KEYS].flatMap((keys) => Object.values(keys)),
    CLOUD_KEY, CONSOLE_KEY, "a", "u", "c", "g", "/", "f", "e", "t", "j", "k", "tab", "escape", "backspace", "pageup", "pagedown", "up", "down", "left", "right", "return", "?", "q", "L", "T", "E", "P", ..."0123456789",
  ]);
  const COMMANDS = ["node", "guest", "storage", "top", "forecast"].map((name) => `proxmox metrics ${name}`);
  const actions = () => parityRows("linux").find((row) => row.tui === "proxmox")!.actions;

  // SPECSFY: AC-023
  test("AC-023 the new key takes none of the tab nor of the parity, and the ones of the history only act in it", async () => {
    expect(taken.has(P.panel)).toBe(false);
    expect(actions().filter((action) => !COMMANDS.includes(action.label)).map((action) => action.key)).not.toContain(P.panel);
    // What moves between the panels and the servers stays the same inside the history.
    const moves = ["g", "u", "c", "j", "k", "?", "q", JOB_KEYS.panel, HARDWARE_KEYS.images, NETWORK_KEYS.panel, STORAGE_KEYS.panel, ACCESS_KEYS.panel, WALL_KEYS.panel, CLUSTER_KEYS.panel, FILE_KEYS.panel, DISK_KEYS.panel, NODE_KEYS.panel];
    for (const key of Object.values(P)) expect(moves).not.toContain(key);
    const h = await fixture();
    await h.see("scsi0");
    // The same letters keep what they did over the guests.
    await h.key(LIFECYCLE_KEYS.panel);
    await h.see("p · ");
    await h.key("ESCAPE");
    await h.key(LIFECYCLE_KEYS.create);
    await h.see(h.T("px.a.snap.create"));
    await h.key("ESCAPE");
    await h.key("f");
    await h.see(/g · .* · VM/i);
    await h.key("ESCAPE");
    expect(h.reads).not.toHaveBeenCalled();
    h.run.mockClear();
    await h.history("use", h.T("px.mt.s.min"));
    for (const key of [...Object.values(P), "s", "x", "d", "i", "b"]) await h.key(key);
    expect(h.run).not.toHaveBeenCalled();
    expect(h.server.sent()).toEqual([]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the key opens the history from every panel, and every panel opens from the history", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    for (const [key, name, target] of [[HARDWARE_KEYS.images, "y · ", "pve1"], [NETWORK_KEYS.panel, "; · ", "pve1"], [STORAGE_KEYS.panel, "= · ", "local"], [ACCESS_KEYS.panel, "- · ", "pve1"], [WALL_KEYS.panel, "[ · ", "pve1"], [CLUSTER_KEYS.panel, "] · ", "pve1"], [FILE_KEYS.panel, "\\ · ", "pve1"], [DISK_KEYS.panel, "' · ", "pve1"], [NODE_KEYS.panel, "` · ", "pve1"], [JOB_KEYS.panel, "h · ", "pve1"]] as const) {
      await h.key(key);
      await h.see(name);
      if (key === STORAGE_KEYS.panel) await h.see("▌ local");
      await h.key(P.panel);
      await h.see(`${P.panel} · ${target}`);
    }
    await h.key("ESCAPE");
    await h.see("g · ");
    await h.key(P.panel);
    await h.see(`${P.panel} · web-01`);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 the bar and the help have the keys, and the mouse does what the keyboard does", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.node();
    for (const words of [`${P.period}  ${h.T("px.mt.key.period")}`, `${P.value}  ${h.T("px.mt.key.value")}`, "?  ajuda", "q  sair"]) expect(h.bar()).toContain(words);
    await h.click(`[${P.other}] ${h.T("px.fw.otherNode")}`);
    await h.see(`${P.panel} · pve2`);
    await h.click(`○ ${h.T("px.mt.tab.top")}`);
    await h.see("▌ web-01");
    expect(h.bar()).toContain(`${P.metric}  ${h.T("px.mt.key.metric")}`);
    await h.click(`○ ${h.T("px.mt.tab.forecast")}`);
    await h.see("▌ nas");
    await h.key("?");
    await h.see(new RegExp(`Enter +${h.T("px.mt.key.chart")}`));
    await h.key("?");
    await h.key("g");
    await h.key("?");
    await h.see(new RegExp(`${P.panel} +${h.T("px.mt.key.panel")}`));
  }, LONG);

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: it asks for the points that fit, and again when the terminal changes`, async () => {
      const h = await fixture({ width, height });
      await h.node();
      const points = h.last().points as number;
      expect(points).toBeGreaterThan(20);
      expect(points).toBeLessThan(width);
      const chart = Math.max(...h.frame().split("\n").map((line) => Math.max(0, ...(line.match(/[▁-█·]+/g) ?? []).map((bars) => bars.length))));
      expect(chart).toBe(points);
      const count = h.reads.mock.calls.length;
      await h.resize(width - 14, height);
      for (let i = 0; i < 100 && h.reads.mock.calls.length === count; i++) { await Bun.sleep(10); await h.draw(); }
      expect(h.last().points).toBeLessThan(points);
      expect(h.last().points).toBeGreaterThan(points - 15);
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 reading, an empty period, the privilege, an offline node and a guest that is off have their own words", async () => {
    const wait = held();
    const reading = await fixture({ before: (s) => { s.hold = wait.promise; } });
    await reading.history("use", reading.T("px.mt.reading"));
    wait.free();
    await reading.see(reading.T("px.mt.s.min"));

    const empty = await fixture({ before: (s) => { s.history["pve1/qemu/100"] = () => []; } });
    await empty.history("use", empty.T("px.mt.empty"));
    expect(tight(empty.frame())).toContain(tight(empty.T("px.mt.emptyBody")));

    for (const [part, need, path] of [["use", "VM.Audit", "/vms/100"], ["top", "VM.Audit", "/vms/100"], ["forecast", "Datastore.Audit", "/storage/"]] as const) {
      const denied = await fixture({ before: (s) => { for (const at of ["pve1/qemu/100", "pve1/qemu/101", "pve2/lxc/200", "pve1/storage/nas", "pve2/storage/nas", "pve1/storage/local", "pve2/storage/novo"]) s.fail[`/nodes/${at}/rrddata`] = { status: 403, message: "Permission check failed" }; } });
      await denied.history(part, need);
      expect(denied.frame()).toContain(path);
    }

    const offline = await fixture();
    await offline.node();
    await offline.key(P.other);
    await offline.see(`${P.panel} · pve2`);
    await offline.key(P.other);
    await offline.see(offline.T("px.nd.offline", { name: "pve3" }));
    expect(offline.server.asked("pve3")).toEqual([]);

    const off = await fixture();
    await off.see("scsi0");
    await off.key("j");
    await off.see(/▌ banco/);
    await off.key(P.panel);
    await off.see(off.T("px.mt.offAll"));

    // On before, and off now: the chart is there, with the notice.
    const now = await fixture({ before: (s) => { s.history["pve1/qemu/101"] = (t) => series(t, () => ({ cpu: 0.5, mem: GB, maxmem: 4 * GB, netin: 1, netout: 1, diskread: 1, diskwrite: 1 }), (i) => i > 40); } });
    await now.see("scsi0");
    await now.key("j");
    await now.see(/▌ banco/);
    await now.key(P.panel);
    await now.see(now.T("px.mt.s.min"));
    expect(tight(now.frame())).toContain(tight(now.T("px.mt.isOff")));
  }, 60_000);

  // SPECSFY: AC-023
  test("AC-023 the commands of the history have their key in the parity", () => {
    expect(COMMANDS.map((label) => [label, actions().find((action) => action.label === label)?.key])).toEqual(COMMANDS.map((label) => [label, P.panel]));
  });

  // SPECSFY: AC-023
  test("AC-023 every text of the history exists in both languages, and only in the TUI", () => {
    const keys = TUI_ONLY_KEYS.filter((key) => key.startsWith("px.mt."));
    expect(keys.filter((key) => TEXT_KEYS.includes(key))).toEqual([]);
    expect(keys.length).toBeGreaterThan(60);
    for (const key of keys) {
      const [pt, en] = [tr(key, {}, "pt-BR"), tr(key, {}, "en")];
      expect(pt).not.toBe(key);
      expect(en).not.toBe(key);
      const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      expect([key, holes(pt)]).toEqual([key, holes(en)]);
    }
  });

  // SPECSFY: AC-023
  test("AC-023 the three parts speak English and draw in the three themes", async () => {
    for (const theme of ["terminal", "night", "day"] as const) {
      const h = await fixture({ en: true, theme });
      await h.history("use", h.T("px.mt.s.min"));
      expect(h.frame()).toContain(h.T("px.mt.t.rising"));
      await h.key("ARROW_RIGHT");
      await h.see("▌ web-01");
      await h.key("ARROW_RIGHT");
      await h.see("▌ nas");
      expect(tight(h.frame())).toContain(tight(h.T("px.mt.fc.note")));
    }
  }, LONG);
});
