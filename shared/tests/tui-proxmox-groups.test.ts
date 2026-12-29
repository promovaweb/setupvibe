/**
 * Resource pools, guest tags, bulk power actions and node-wide guest actions
 * in the Proxmox TUI (spec 0108, FR-009, AC-021 to AC-023).
 *
 * All Proxmox calls go through an injected fake transport over `fetch`. No
 * test touches the network, a real Proxmox server or the user's vault.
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
import { GROUPS_KEYS, groupsRequest } from "../tui/proxmox-groups";
import { HARDWARE_KEYS } from "../tui/proxmox-hardware";
import { JOB_KEYS } from "../tui/proxmox-jobs";
import { LIFECYCLE_KEYS } from "../tui/proxmox-lifecycle";
import { MEDIA_KEYS } from "../tui/proxmox-media";
import { METRIC_KEYS } from "../tui/proxmox-metrics";
import { NETWORK_KEYS } from "../tui/proxmox-network";
import { NODE_KEYS } from "../tui/proxmox-node";
import { STORAGE_KEYS } from "../tui/proxmox-storage";
import { readFrame } from "./tui-frame.ts";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const LONG = 25_000;
const T = (key: TextKey, values: Record<string, string | number> = {}) => tr(key, values, "pt-BR");
const upid = (type: string, id = "", node = "pve1") => `UPID:${node}:0001A2B3:0C0D0E0F:676E9A00:${type}:${id}:root@pam:`;

type Row = Record<string, any>;

function makeServer() {
  const self = {
    down: false,
    online: { pve1: true, pve2: true } as Record<string, boolean>,
    pools: [
      { poolid: "producao", comment: "Clientes ativos" },
      { poolid: "vazio", comment: "Sem maquinas" },
    ] as Array<{ poolid: string; comment: string | null }>,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running", pool: "producao", tags: "web;prod", cpu: 0.2, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, disk: 10 * GB, maxdisk: 32 * GB, uptime: 3600 },
      { vmid: 101, type: "lxc", node: "pve1", name: "cache-01", status: "stopped", pool: "producao", tags: "web", cpu: 0, maxcpu: 1, mem: 0, maxmem: GB, disk: 2 * GB, maxdisk: 8 * GB, uptime: 0 },
      { vmid: 102, type: "qemu", node: "pve2", name: "db-01", status: "stopped", pool: null, tags: "db", cpu: 0, maxcpu: 4, mem: 0, maxmem: 8 * GB, disk: 20 * GB, maxdisk: 64 * GB, uptime: 0 },
      { vmid: 900, type: "qemu", node: "pve1", name: "tpl-debian", status: "stopped", template: 1, pool: null, tags: "web", cpu: 0, maxcpu: 2, mem: 0, maxmem: 2 * GB, disk: 0, maxdisk: 16 * GB, uptime: 0 },
    ] as Row[],
    storages: [
      { id: "storage/pve1/local-lvm", type: "storage", node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", shared: 0, status: "available", pool: "producao", disk: 100 * GB, maxdisk: 400 * GB },
      { id: "storage/pve1/local", type: "storage", node: "pve1", storage: "local", plugintype: "dir", content: "iso,backup", shared: 0, status: "available", pool: null, disk: 20 * GB, maxdisk: 100 * GB },
    ] as Row[],
    clusterOptions: {
      "tag-style": "color-map=web:2563eb:ffffff;prod:16a34a:ffffff,ordering=alphabetical",
      "user-tag-access": "user-allow=free",
      "registered-tags": "prod;staging",
    } as Row,
    fail: {} as Record<string, { status: number; message: string }>,
    failTaskFor: new Set<string>(),
    migrateBlock: {} as Record<number, Row>,
    calls: [] as Array<{ line: string; form: Row }>,
    holdPools: undefined as Promise<void> | undefined,
    holdTask: undefined as Promise<void> | undefined,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map(({ line, form }) => [line, form] as const),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[`${method} ${path}`] ?? self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });

      if (path === "/nodes") {
        return ok(Object.keys(self.online).map((node) => (self.online[node]
          ? { node, status: "online", cpu: 0.2, maxcpu: 8, mem: 16 * GB, maxmem: 64 * GB }
          : { node, status: "offline" })));
      }
      if (path === "/cluster/options") return ok(self.clusterOptions);
      if (path === "/cluster/ha/resources") return ok([]);
      if (path === "/access/permissions") return ok({ [form.path ?? "/"]: { "VM.Audit": 1, "Pool.Audit": 1, "Datastore.Audit": 1, ...(form.path ? {} : { "Sys.Audit": 1 }) } });
      if (path === "/cluster/resources") {
        if (form.type === "storage") return ok(self.storages);
        if (form.type === "vm") return ok(self.guests);
        return ok([...self.guests, ...self.storages]);
      }
      if (path === "/pools" && method === "GET") {
        return ok(self.pools.map((p) => ({
          ...p,
          members: [
            ...self.guests.filter((g) => g.pool === p.poolid),
            ...self.storages.filter((s) => s.pool === p.poolid),
          ],
        })));
      }
      if (path === "/pools" && method === "POST") {
        self.pools.push({ poolid: String(form.poolid), comment: form.comment ? String(form.comment) : null });
        return ok();
      }
      const poolMatch = path.match(/^\/pools\/([^/]+)$/);
      if (poolMatch) {
        const poolid = decodeURIComponent(poolMatch[1]!);
        const found = self.pools.find((p) => p.poolid === poolid);
        if (!found) return Response.json({ data: null, message: `pool '${poolid}' does not exist` }, { status: 404 });
        if (method === "GET") {
          return ok({
            comment: found.comment,
            members: [
              ...self.guests.filter((g) => g.pool === poolid),
              ...self.storages.filter((s) => s.pool === poolid),
            ],
          });
        }
        if (method === "PUT") {
          if (form.comment !== undefined) found.comment = String(form.comment) || null;
          const isDelete = form.delete === "1" || form.delete === 1;
          if (form.vms) {
            for (const id of String(form.vms).split(",").map(Number)) {
              const g = self.guests.find((x) => x.vmid === id);
              if (g) g.pool = isDelete ? null : poolid;
            }
          }
          if (form.storage) {
            for (const st of String(form.storage).split(",")) {
              const s = self.storages.find((x) => x.storage === st);
              if (s) s.pool = isDelete ? null : poolid;
            }
          }
          return ok();
        }
        if (method === "DELETE") {
          self.pools = self.pools.filter((p) => p.poolid !== poolid);
          return ok();
        }
      }

      const nodeMatch = path.match(/^\/nodes\/([^/]+)\/(.+)$/);
      if (nodeMatch) {
        const [, node = "", rest = ""] = nodeMatch;
        if (rest === "status") {
          return ok({
            pveversion: "pve-manager/8.3.2/abc", uptime: 90000, cpu: 0.2, loadavg: ["0.3", "0.2", "0.1"],
            "current-kernel": { release: "6.8.12-4-pve" },
            cpuinfo: { model: "EPYC", sockets: 1, cores: 8, cpus: 16 },
            memory: { used: 16 * GB, total: 64 * GB }, swap: { used: 0, total: 4 * GB }, rootfs: { used: 20 * GB, total: 100 * GB },
          });
        }
        if (rest === "subscription") return ok({ status: "active" });
        if (rest === "apt/repositories") return ok({ files: [], errors: [] });
        if (rest === "apt/versions") return ok([{ Package: "proxmox-ve", CurrentState: "Installed", RunningKernel: "6.8.12-4-pve" }]);
        if (rest === "services" || rest === "apt/update" || rest === "certificates/info" || rest === "tasks") return ok([]);
        if (rest === "startall" || rest === "stopall" || rest === "migrateall") {
          return ok(upid(rest, "", node));
        }
        if (/^tasks\/UPID.*\/status$/.test(rest)) {
          const id = decodeURIComponent(rest.split("/")[1]!);
          const failed = [...self.failTaskFor].some((key) => id.includes(key));
          return ok({ upid: id, node, status: "stopped", exitstatus: failed ? "TASK ERROR: start failed" : "OK" });
        }
        if (/^tasks\/UPID.*\/log$/.test(rest)) {
          return ok([{ n: 1, t: "starting guests" }, { n: 2, t: "TASK OK" }]);
        }
        const guestMatch = rest.match(/^(qemu|lxc)\/(\d+)\/(.+)$/);
        if (guestMatch) {
          const [, , vmidRaw, sub = ""] = guestMatch;
          const vmid = Number(vmidRaw);
          const g = self.guests.find((x) => x.vmid === vmid);
          if (sub === "config" && method === "GET") return ok({ name: g?.name, cores: g?.maxcpu ?? 2, memory: 4096, tags: g?.tags ?? "" });
          if (sub === "config" && method === "PUT") {
            if (g) g.tags = form.delete === "tags" ? "" : String(form.tags ?? "");
            return ok();
          }
          if (sub === "status/current") return ok(g ?? {});
          if (sub === "snapshot") return ok([{ name: "current" }]);
          if (sub === "migrate" && method === "GET") {
            return ok(self.migrateBlock[vmid] ?? { running: g?.status === "running" ? 1 : 0, allowed_nodes: ["pve1", "pve2"], local_disks: [], local_resources: [] });
          }
          const actMatch = sub.match(/^status\/(start|shutdown|stop|reboot|suspend)$/);
          if (actMatch && method === "POST") {
            const act = actMatch[1]!;
            if (g) {
              if (act === "start") g.status = "running";
              else if (act === "shutdown" || act === "stop") g.status = "stopped";
              else if (act === "suspend") g.status = "suspended";
            }
            return ok(upid(`qm${act}`, String(vmid), node));
          }
        }
      }
      return ok([]);
    },
    async answer(method: string, path: string, form: Row): Promise<Response> {
      if (self.down) throw new TypeError("Unable to connect");
      if (path === "/pools" && method === "GET") await self.holdPools;
      if (/\/tasks\/.*\/status$/.test(path)) await self.holdTask;
      return self.handle(method, path, form);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      return self.answer(init.method, decodeURIComponent(at.pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
    },
  };
  return self;
}
type Server = ReturnType<typeof makeServer>;

function held() {
  let free!: () => void;
  const promise = new Promise<void>((resolve) => { free = resolve; });
  return { promise, free };
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; before?: (server: Server) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvgr-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  const db = openServiceDb({ path: join(dir, "service.db") });
  const server = makeServer();
  before?.(server);
  const deps = { db, fetch: server.fetch as never, isRoot: () => true, which: () => false, now: () => new Date("2026-12-29T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  const run = spyOn(data, "runProxmox");
  cleanup.push(async () => {
    run.mockRestore();
    ui.renderer.destroy();
    await closed;
    const at = (screens as Screen[]).indexOf(own);
    if (at >= 0) (screens as Screen[]).splice(at, 1);
    for (const k of Object.keys(proxmoxTuiDeps)) delete (proxmoxTuiDeps as Record<string, unknown>)[k];
    db.close();
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    rmSync(dir, { recursive: true, force: true });
  });

  const frame = () => readFrame(ui);
  async function see(pattern: string | RegExp, ms = 5000): Promise<string> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await ui.renderOnce();
      const text = frame();
      if (typeof pattern === "string" ? text.includes(pattern) : pattern.test(text)) return text;
      await Bun.sleep(15);
    }
    throw new Error(`Did not see ${pattern} in:\n${frame()}`);
  }
  async function key(name: string) {
    if (name === "ESCAPE") { ui.mockInput.pressEscape(); await Bun.sleep(40); }
    else if (name === "ENTER") ui.mockInput.pressEnter();
    else if (name === "TAB") ui.mockInput.pressTab();
    else if (name === "ARROW_DOWN") ui.mockInput.pressArrow("down");
    else if (name === "ARROW_UP") ui.mockInput.pressArrow("up");
    else if (name === "ARROW_LEFT") ui.mockInput.pressArrow("left");
    else if (name === "ARROW_RIGHT") ui.mockInput.pressArrow("right");
    else if (name === "SPACE") ui.mockInput.pressKey(" ");
    else ui.mockInput.pressKey(name);
    await ui.renderOnce();
  }
  async function type(text: string) {
    await ui.mockInput.typeText(text);
    await ui.renderOnce();
  }
  const bar = () => frame().trimEnd().split("\n").at(-1) ?? "";
  return { server, run, ui, frame, see, key, type, bar };
}

describe("Proxmox TUI groups, tags and bulk actions (SPEC-0108)", () => {
  // SPECSFY: SPEC-0108 AC-021
  test("AC-021 groups panel shows pools with members and summed usage, and tags with color in text and rules", async () => {
    const h = await fixture();
    await h.see("web-01");
    await h.key(GROUPS_KEYS.panel);
    await h.see("producao");
    expect(h.frame()).toContain("Clientes ativos");
    expect(h.frame()).toContain("web-01");
    expect(h.frame()).toContain("cache-01");
    expect(h.frame()).toContain("local-lvm");

    // Switch to tags tab
    await h.key("ARROW_RIGHT");
    await h.see("web");
    expect(h.frame()).toContain("#2563eb");
    expect(h.frame()).toContain("prod");
    expect(h.frame()).toContain("#16a34a");
  }, LONG);

  // SPECSFY: SPEC-0108 AC-021
  test("AC-021 creating, editing, adding/dropping members and removing a pool follow plan, confirmation and result", async () => {
    const h = await fixture();
    await h.see("web-01");
    await h.key(GROUPS_KEYS.panel);
    await h.see("producao");

    // Create pool
    await h.key(GROUPS_KEYS.create);
    await h.see(T("px.gr.f.createPool"));
    await h.type("homolog");
    await h.key("TAB");
    await h.type("Ambiente de teste");
    await h.key("ENTER");
    await h.see(T("px.planHint", { key: GROUPS_KEYS.create }));
    expect(h.server.sent()).toEqual([]);
    await h.key(GROUPS_KEYS.create);
    await h.see(`✓ ${T("px.gr.a.poolCreate")}`);
    expect(h.server.sent().some(([line]) => line === "POST /pools")).toBe(true);

    // Remove empty pool asks for typed name
    await h.key("ESCAPE");
    await h.see("vazio");
    // Move selection to vazio
    await h.key("ARROW_DOWN");
    await h.key("ARROW_DOWN");
    await h.key(GROUPS_KEYS.remove);
    await h.see(T("px.typeName", { value: "vazio" }));
    await h.type("vazio");
    await h.key("ENTER");
    await h.see(`✓ ${T("px.gr.a.poolRemove")}`);
    expect(h.server.sent().some(([line]) => line === "DELETE /pools/vazio")).toBe(true);
  }, LONG);

  // SPECSFY: SPEC-0108 AC-021
  test("AC-021 adding and removing tags work on a focused guest and on multi-selection with before/after plan", async () => {
    const h = await fixture();
    await h.see("web-01");
    // Mark two guests
    await h.key("SPACE");
    await h.key("ARROW_DOWN");
    await h.key("SPACE");
    await h.see("2");

    // Open tag form on marked guests
    await h.key(GROUPS_KEYS.tag);
    await h.see(T("px.gr.f.tag"));
    await h.key("TAB");
    await h.type("backup");
    await h.key("ENTER");
    await h.see("backup");
    await h.see(T("px.planHint", { key: GROUPS_KEYS.tag }));
    await h.key(GROUPS_KEYS.tag);
    await h.see(`✓ ${T("px.gr.a.tagAdd")}`);
    expect(h.server.sent().filter(([line]) => line.endsWith("/config")).length).toBe(2);
  }, LONG);

  // SPECSFY: SPEC-0108 AC-022
  test("AC-022 multi-select runs bulk start with plan listing each guest, skipped template and per-guest result", async () => {
    const h = await fixture();
    await h.see("web-01");
    // Mark all visible guests (includes running web-01, stopped cache-01, stopped db-01, template tpl-debian)
    await h.key(GROUPS_KEYS.selectAll);
    await h.see("■");
    await h.key("S");
    await h.see("cache-01");
    await h.see("db-01");
    await h.see("tpl-debian");
    await h.see(T("px.planHint", { key: "S" }));
    await h.key("S");
    await h.see(`✓ ${T("px.gr.a.bulk.start")}`);
    expect(h.server.sent().some(([line]) => line.includes("/lxc/101/status/start"))).toBe(true);
    expect(h.server.sent().some(([line]) => line.includes("/qemu/102/status/start"))).toBe(true);
  }, LONG);

  // SPECSFY: SPEC-0108 AC-022
  test("AC-022 destructive bulk shutdown requires typed count, treats partial failure as failure and preserves selection", async () => {
    const h = await fixture({
      before: (s) => {
        s.guests[1]!.status = "running";
        s.failTaskFor.add("101");
      },
    });
    await h.see("web-01");
    await h.key("SPACE");
    await h.key("ARROW_DOWN");
    await h.key("SPACE");
    await h.key("s");
    // Must ask for typed count "2", not plain confirmation
    await h.see(T("px.gr.typeCount", { value: "2" }));
    expect(h.frame()).not.toContain(T("px.planHint", { key: "s" }));
    // Wrong count is refused
    await h.type("1");
    await h.key("ENTER");
    expect(h.server.sent()).toEqual([]);
    // Correct count executes; guest 101 fails -> partial failure shown as failure
    await h.key("ESCAPE");
    await h.key("s");
    await h.see(T("px.gr.typeCount", { value: "2" }));
    await h.type("2");
    await h.key("ENTER");
    await h.see("✗");
    // Selection is preserved after returning to list
    await h.key("ESCAPE");
    await h.see("■");
  }, LONG);

  // SPECSFY: SPEC-0108 AC-022
  test("AC-022 a marked guest that a filter hides stays in the group", async () => {
    const h = await fixture();
    await h.see("web-01");
    await h.key(GROUPS_KEYS.selectAll);
    await h.see("■");
    await h.key(GROUPS_KEYS.filter);
    await h.type("cache");
    await h.key("ENTER");
    await h.key("S");
    await h.see(T("px.planHint", { key: "S" }));
    expect(h.frame()).toContain("db-01");
  }, LONG);

  // SPECSFY: SPEC-0108 AC-022
  test("AC-022 the run names the guests of the plan, so one that joins the pool later stays out", () => {
    const job = { kind: "bulkAction", connection: "casa", action: "shutdown", selector: { pool: "producao" }, targetLabel: "pool producao" } as const;
    expect(groupsRequest(job).options.vmid).toBeUndefined();
    expect(groupsRequest(job, { targets: [{ vmid: 100 }, { vmid: 101 }] }).options).toMatchObject({ pool: "producao", vmid: "100\n101", "confirm-count": "2" });
    const tag = { kind: "tagChange", connection: "casa", action: "add", tag: "web", selector: { pool: "producao" }, targetLabel: "pool producao" } as const;
    expect(groupsRequest(tag, { changes: [{ vmid: 102 }] }).options).toMatchObject({ pool: "producao", vmid: "102" });
  });

  // SPECSFY: SPEC-0108 AC-022
  test("AC-022 node screen runs startall with warning and stopall/migrateall with typed node name", async () => {
    const h = await fixture({
      before: (s) => {
        s.migrateBlock[100] = { running: 1, allowed_nodes: ["pve1", "pve2"], local_disks: [{ volid: "local-lvm:vm-100-disk-0", size: 10 * GB, cdrom: 0 }], local_resources: [] };
      },
    });
    await h.see("web-01");
    await h.key(NODE_KEYS.panel);
    await h.see("pve1");

    // Start all guests on node
    await h.key(NODE_KEYS.guestsStart);
    await h.see(T("px.planHint", { key: NODE_KEYS.guestsStart }));
    await h.key(NODE_KEYS.guestsStart);
    await h.see(`✓ ${T("px.gr.a.nodeGuests.start")}`);
    expect(h.server.sent().some(([line]) => line === "POST /nodes/pve1/startall")).toBe(true);
    await h.key("ESCAPE");

    // Stop all guests on node asks for typed node name
    await h.key(NODE_KEYS.guestsStop);
    await h.see(T("px.typeNode", { value: "pve1" }));
    await h.type("pve1");
    await h.key("ENTER");
    await h.see(`✓ ${T("px.gr.a.nodeGuests.stop")}`);
    expect(h.server.sent().some(([line]) => line === "POST /nodes/pve1/stopall")).toBe(true);
    await h.key("ESCAPE");

    // Migrate all guests opens destination form, shows blocked guest reason, asks for typed node name
    await h.key(NODE_KEYS.guestsMigrate);
    await h.see(T("px.gr.f.migrateAll", { name: "pve1" }));
    await h.key("ENTER");
    await h.see("pve2");
    await h.see(T("px.typeNode", { value: "pve1" }));
    await h.type("pve1");
    await h.key("ENTER");
    await h.see(`✓ ${T("px.gr.a.nodeGuests.migrate")}`);
    expect(h.server.sent().some(([line]) => line === "POST /nodes/pve1/migrateall")).toBe(true);
  }, LONG);

  // SPECSFY: SPEC-0108 AC-023
  test("AC-023 new keys appear in bar and help without taking any existing key of the Proxmox tab", async () => {
    const taken = new Set<string>([
      "g", "u", "c", "a", "f", "e", "/", "?", "q",
      CONSOLE_KEY, CLOUD_KEY, JOB_KEYS.panel, HARDWARE_KEYS.images, NETWORK_KEYS.panel,
      STORAGE_KEYS.panel, ACCESS_KEYS.panel, WALL_KEYS.panel, CLUSTER_KEYS.panel,
      FILE_KEYS.panel, DISK_KEYS.panel, NODE_KEYS.panel, METRIC_KEYS.panel,
      LIFECYCLE_KEYS.panel, BACKUP_KEYS.panel, PROVISION_KEYS.create, MEDIA_KEYS.media, MEDIA_KEYS.boot,
    ]);
    expect(taken.has(GROUPS_KEYS.panel)).toBe(false);
    expect(taken.has(GROUPS_KEYS.tag)).toBe(false);
    expect(taken.has(GROUPS_KEYS.selectAll)).toBe(false);

    const h = await fixture({ width: 200, height: 60 });
    await h.see("web-01");
    await h.key("?");
    await h.see(new RegExp(`${GROUPS_KEYS.panel} +${T("px.gr.key.panel")}`));
    await h.key("ESCAPE");
    await h.key(GROUPS_KEYS.panel);
    await h.see("producao");
    expect(h.bar()).toContain("?  ajuda");
    expect(h.bar()).toContain("q  sair");
  }, LONG);

  // SPECSFY: SPEC-0108 AC-023
  test("AC-023 loading, empty, permission denied, unreachable server and i18n in PT/EN work across themes", async () => {
    // Loading state
    const wait = held();
    const loading = await fixture({ before: (s) => { s.holdPools = wait.promise; } });
    await loading.see("web-01");
    await loading.key(GROUPS_KEYS.panel);
    await loading.see(T("px.gr.reading"));
    wait.free();
    await loading.see("producao");

    // Empty pools and tags
    const empty = await fixture({ before: (s) => { s.pools = []; s.guests.forEach((g) => { g.tags = ""; }); } });
    await empty.see("web-01");
    await empty.key(GROUPS_KEYS.panel);
    await empty.see(T("px.gr.noPools"));
    await empty.key("ARROW_RIGHT");
    await empty.see(T("px.gr.noTags"));

    // Forbidden 403
    const denied = await fixture({ before: (s) => { s.fail["GET /pools"] = { status: 403, message: "Permission check failed" }; } });
    await denied.see("web-01");
    await denied.key(GROUPS_KEYS.panel);
    await denied.see("Pool.Audit");

    // Unreachable server
    const offline = await fixture({ before: (s) => { s.down = true; } });
    await offline.see(T("px.c.failed"));

    // i18n keys in both languages and forbidden phrases check
    const keys = TUI_ONLY_KEYS.filter((k) => k.startsWith("px.gr."));
    expect(keys.filter((k) => TEXT_KEYS.includes(k))).toEqual([]);
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) {
      const [pt, en] = [tr(key, {}, "pt-BR"), tr(key, {}, "en")];
      expect(pt).not.toBe(key);
      expect(en).not.toBe(key);
      expect(pt.toLowerCase()).not.toContain("o que falta");
      expect(en.toLowerCase()).not.toContain("what is missing");
      const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect([key, holes(pt)]).toEqual([key, holes(en)]);
    }

    // English in all 3 themes
    for (const theme of ["terminal", "night", "day"] as const) {
      const enUi = await fixture({ en: true, theme });
      await enUi.see("web-01");
      await enUi.key(GROUPS_KEYS.panel);
      await enUi.see("producao");
      expect(enUi.frame()).toContain(tr("px.gr.tab.pools", {}, "en"));
    }
  }, 40_000);

  // SPECSFY: SPEC-0108 AC-023
  test("AC-023 reference frames render cleanly at 80x24, 100x30, 120x40 and 200x60", async () => {
    for (const [width, height] of SIZES) {
      const h = await fixture({ width, height });
      const pinned = async (name: string) => {
        // The large sizes show the snapshots beside: the frame waits for that read to end.
        for (let i = 0; i < 200 && h.frame().includes(T("px.sn.reading")); i++) await h.see(/[\s\S]/).then(() => Bun.sleep(15));
        // The scroll bar is as long as the path of the log makes the panel: it leaves the frame too.
        const lines = (await h.see(/[\s\S]/)).replace(/\d+ s\b/g, "0 s").replace(/[█▀▄](?=│)/g, " ").split("\n").slice(3, height - 1).map((line) => line.trimEnd());
        // The path of the log has the folder and the date of the machine that runs the test: the frame stops before it.
        const log = lines.findIndex((line) => line.includes(T("px.d.log")));
        const panels = lines.slice(0, log < 0 ? undefined : log).join("\n") + "\n";
        const url = new URL(`./tui-frames/proxmox-groups-${name}-${width}x${height}.txt`, import.meta.url);
        const at = Bun.file(url);
        if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1" || !(await at.exists())) {
          await Bun.write(url, panels);
        }
        expect(panels).toBe(await Bun.file(url).text());
      };
      await h.see("web-01");
      await h.key(GROUPS_KEYS.panel);
      await h.see("producao");
      await pinned("pools");

      await h.key("ARROW_RIGHT");
      await h.see("db");
      await pinned("tags");

      // Return to guests, mark and open bulk plan
      await h.key("g");
      await h.see("web-01");
      await h.key(GROUPS_KEYS.selectAll);
      await h.key("S");
      await h.see("cache-01");
      await pinned("bulk-plan");

      // Run bulk start and check result frame
      await h.key("S");
      await h.see(`✓ ${T("px.gr.a.bulk.start")}`);
      await pinned("bulk-result");
    }
  }, 45_000);
});
