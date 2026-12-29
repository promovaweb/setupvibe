/**
 * Reads of Proxmox resource pools, tags and bulk selection, through the
 * commands and the real parser, over a fake API (spec 0108, AC-001 to AC-004).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof server>;

type Row = Record<string, any>;

function server() {
  const self = {
    pools: [
      { poolid: "producao", comment: "Clientes" },
      { poolid: "homolog", comment: "Testes" },
    ] as Row[],
    poolMembers: {
      producao: [
        { id: "qemu/100", type: "qemu", vmid: 100, name: "web-1", node: "pve1", status: "running", cpu: 0.25, maxcpu: 4, mem: 2_147_483_648, maxmem: 4_294_967_296, disk: 0, maxdisk: 34_359_738_368, tags: "web;prod" },
        { id: "lxc/101", type: "lxc", vmid: 101, name: "proxy-1", node: "pve2", status: "running", cpu: 0.1, maxcpu: 2, mem: 536_870_912, maxmem: 1_073_741_824, disk: 1_073_741_824, maxdisk: 8_589_934_592, tags: "web" },
        { id: "storage/pve1/local-lvm", type: "storage", storage: "local-lvm", node: "pve1", plugintype: "lvmthin", status: "available", disk: 10_000_000_000, maxdisk: 100_000_000_000 },
      ],
      homolog: [
        { id: "qemu/102", type: "qemu", vmid: 102, name: "api-dev", node: "pve1", status: "stopped", cpu: 0, maxcpu: 2, mem: 0, maxmem: 2_147_483_648, disk: 0, maxdisk: 21_474_836_480, tags: "dev" },
      ],
    } as Record<string, Row[]>,
    resources: [
      { id: "qemu/100", type: "qemu", vmid: 100, name: "web-1", node: "pve1", status: "running", cpu: 0.25, maxcpu: 4, mem: 2_147_483_648, maxmem: 4_294_967_296, disk: 0, maxdisk: 34_359_738_368, tags: "web;prod", pool: "producao" },
      { id: "lxc/101", type: "lxc", vmid: 101, name: "proxy-1", node: "pve2", status: "running", cpu: 0.1, maxcpu: 2, mem: 536_870_912, maxmem: 1_073_741_824, disk: 1_073_741_824, maxdisk: 8_589_934_592, tags: "web", pool: "producao" },
      { id: "qemu/102", type: "qemu", vmid: 102, name: "api-dev", node: "pve1", status: "stopped", cpu: 0, maxcpu: 2, mem: 0, maxmem: 2_147_483_648, disk: 0, maxdisk: 21_474_836_480, tags: "dev", pool: "homolog" },
      { id: "qemu/900", type: "qemu", vmid: 900, name: "ubuntu-tpl", node: "pve1", status: "stopped", template: 1, maxcpu: 2, maxmem: 2_147_483_648, maxdisk: 10_737_418_240, tags: "web" },
      { id: "storage/pve1/local-lvm", type: "storage", storage: "local-lvm", node: "pve1", plugintype: "lvmthin", status: "available", pool: "producao" },
    ] as Row[],
    nodes: [
      { node: "pve1", status: "online", cpu: 0.1, maxcpu: 8, mem: 4_000_000_000, maxmem: 16_000_000_000 },
      { node: "pve2", status: "online", cpu: 0.2, maxcpu: 8, mem: 4_000_000_000, maxmem: 16_000_000_000 },
    ] as Row[],
    options: {
      "tag-style": "color-map=web:1e90ff:ffffff;prod:dc2626:ffffff,ordering=alphabetical,case-sensitive=0,shape=full",
      "user-tag-access": "user-allow=list,user-allow-list=web;dev",
      "registered-tags": "prod;critical",
    } as Row,
    configs: {} as Record<number, Row>,
    ha: [] as Row[],
    permissions: { "/vms": { "VM.Audit": 1 } } as Record<string, Record<string, number>>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[],
    handle(method: string, path: string, params: Record<string, string>): Response {
      self.calls.push(`${method} ${path}`);
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method !== "GET") throw new Error(`unexpected write ${method} ${path}`);
      if (path === "/pools") return Response.json({ data: self.pools });
      if (path.startsWith("/pools/")) {
        const poolid = path.slice("/pools/".length);
        const pool = self.pools.find((p) => p.poolid === poolid);
        if (!pool) return Response.json({ data: null, message: `pool '${poolid}' does not exist` }, { status: 404 });
        return Response.json({ data: { comment: pool.comment, members: self.poolMembers[poolid] ?? [] } });
      }
      if (path === "/cluster/resources") {
        const rows = params.type === "vm"
          ? self.resources.filter((r) => r.type === "qemu" || r.type === "lxc")
          : params.type === "storage"
            ? self.resources.filter((r) => r.type === "storage")
            : self.resources;
        return Response.json({ data: rows });
      }
      if (path === "/nodes") return Response.json({ data: self.nodes });
      if (path === "/cluster/options") return Response.json({ data: self.options });
      if (path === "/cluster/ha/resources") return Response.json({ data: self.ha });
      if (path === "/cluster/ha/status/current") return Response.json({ data: [] });
      if (path === "/access/permissions") {
        const key = params.path ?? "/";
        return Response.json({ data: { [key]: self.permissions[key] ?? {} } });
      }
      const cfg = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/config$/);
      if (cfg) return Response.json({ data: self.configs[Number(cfg[1])] ?? {} });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-groups-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
  pve = server();
});

afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function proxmox(...argv: string[]) {
  const root = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const parsed = new URL(url);
      const path = decodeURIComponent(parsed.pathname.replace("/api2/json", ""));
      const params = Object.fromEntries(parsed.searchParams.entries());
      return pve.handle(init.method, path, params);
    },
  });
  try {
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox pool list & show", () => {
  // SPECSFY: SPEC-0108 AC-001
  test("AC-001 lists pools with name, comment and counts of VMs, containers and storages", async () => {
    const r = await proxmox("pool", "list", "--json");
    expect(r.code).toBe(0);
    expect(r.data.connection).toBe("casa");
    expect(r.data.pools).toEqual([
      { poolid: "homolog", comment: "Testes", vms: 1, containers: 0, storages: 0 },
      { poolid: "producao", comment: "Clientes", vms: 1, containers: 1, storages: 1 },
    ]);
    const text = (await proxmox("pool", "list")).text;
    for (const part of ["producao", "Clientes", "homolog", "Testes"]) expect(text).toContain(part);
  });

  // SPECSFY: SPEC-0108 AC-001
  test("AC-001 shows pool detail with guest members, storage members and summed usage", async () => {
    const r = await proxmox("pool", "show", "producao", "--json");
    expect(r.code).toBe(0);
    expect(r.data.pool.poolid).toBe("producao");
    expect(r.data.pool.comment).toBe("Clientes");
    expect(r.data.pool.guests.map((g: any) => ({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status }))).toEqual([
      { vmid: 100, name: "web-1", type: "vm", node: "pve1", status: "running" },
      { vmid: 101, name: "proxy-1", type: "lxc", node: "pve2", status: "running" },
    ]);
    expect(r.data.pool.storages.map((s: any) => ({ storage: s.storage, node: s.node }))).toEqual([
      { storage: "local-lvm", node: "pve1" },
    ]);
    expect(r.data.pool.usage).toMatchObject({
      cores: 6,
      memUsedBytes: 2_147_483_648 + 536_870_912,
      memTotalBytes: 4_294_967_296 + 1_073_741_824,
      diskTotalBytes: 34_359_738_368 + 8_589_934_592,
    });
    const text = (await proxmox("pool", "show", "producao")).text;
    for (const part of ["producao", "web-1", "proxy-1", "local-lvm"]) expect(text).toContain(part);
  });

  // SPECSFY: SPEC-0108 AC-001
  test("AC-001 empty pool list says there are no pools", async () => {
    pve.pools = [];
    const r = await proxmox("pool", "list");
    expect(r.code).toBe(0);
    expect(r.data.pools).toEqual([]);
    expect(r.text).toMatch(/no (?:resource )?pool/i);
  });
});

describe("proxmox tag list & show & guests --tag", () => {
  // SPECSFY: SPEC-0108 AC-002
  test("AC-002 lists tags in use with guest count, datacenter color and datacenter rules", async () => {
    const r = await proxmox("tag", "list", "--json");
    expect(r.code).toBe(0);
    expect(r.data.tags).toEqual([
      { tag: "dev", count: 1, color: null, registered: false },
      { tag: "prod", count: 1, color: { background: "#dc2626", text: "#ffffff" }, registered: true },
      { tag: "web", count: 3, color: { background: "#1e90ff", text: "#ffffff" }, registered: false },
    ]);
    expect(r.data.rules).toMatchObject({
      registeredTags: ["prod", "critical"],
      userAllow: "list",
      userAllowList: ["web", "dev"],
      ordering: "alphabetical",
    });
    const text = (await proxmox("tag", "list")).text;
    for (const part of ["web", "prod", "dev", "list", "alphabetical"]) expect(text).toContain(part);
  });

  // SPECSFY: SPEC-0108 AC-002
  test("AC-002 shows all guests using a tag", async () => {
    const r = await proxmox("tag", "show", "web", "--json");
    expect(r.code).toBe(0);
    expect(r.data.tag).toBe("web");
    expect(r.data.guests.map((g: any) => g.vmid)).toEqual([100, 101, 900]);
    const text = (await proxmox("tag", "show", "web")).text;
    for (const part of ["web-1", "proxy-1", "ubuntu-tpl"]) expect(text).toContain(part);
  });

  // SPECSFY: SPEC-0108 AC-002
  test("AC-002 filters proxmox guests by --tag", async () => {
    const r = await proxmox("guests", "--tag", "prod", "--json");
    expect(r.code).toBe(0);
    expect(r.data.guests.map((g: any) => g.vmid)).toEqual([100]);
  });
});

describe("proxmox bulk plan selection", () => {
  // SPECSFY: SPEC-0108 AC-003
  test("AC-003 resolves selection by tag, pool, node and explicit vmids", async () => {
    const byTag = await proxmox("bulk", "plan", "stop", "--tag", "web", "--json");
    expect(byTag.code).toBe(0);
    expect(byTag.data.plan.targets.map((g: any) => ({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status }))).toEqual([
      { vmid: 100, name: "web-1", type: "vm", node: "pve1", status: "running" },
      { vmid: 101, name: "proxy-1", type: "lxc", node: "pve2", status: "running" },
    ]);

    const byPool = await proxmox("bulk", "plan", "stop", "--pool", "producao", "--json");
    expect(byPool.code).toBe(0);
    expect(byPool.data.plan.targets.map((g: any) => g.vmid)).toEqual([100, 101]);

    const byNode = await proxmox("bulk", "plan", "start", "--node", "pve1", "--json");
    expect(byNode.code).toBe(0);
    expect(byNode.data.plan.targets.map((g: any) => g.vmid)).toEqual([102]);

    const byVmids = await proxmox("bulk", "plan", "stop", "--vmid", "100", "--vmid", "101", "--json");
    expect(byVmids.code).toBe(0);
    expect(byVmids.data.plan.targets.map((g: any) => g.vmid)).toEqual([100, 101]);
  });

  // SPECSFY: SPEC-0108 AC-003
  test("AC-003 combines criteria by intersection and filters by --type", async () => {
    const both = await proxmox("bulk", "plan", "stop", "--tag", "web", "--node", "pve1", "--json");
    expect(both.code).toBe(0);
    expect(both.data.plan.targets.map((g: any) => g.vmid)).toEqual([100]);

    const onlyLxc = await proxmox("bulk", "plan", "stop", "--tag", "web", "--type", "lxc", "--json");
    expect(onlyLxc.code).toBe(0);
    expect(onlyLxc.data.plan.targets.map((g: any) => g.vmid)).toEqual([101]);
  });

  // SPECSFY: SPEC-0108 AC-003
  test("AC-003 never includes templates in bulk actions and reports excluded count and reason", async () => {
    const r = await proxmox("bulk", "plan", "stop", "--tag", "web", "--json");
    expect(r.code).toBe(0);
    expect(r.data.plan.targets.some((g: any) => g.vmid === 900)).toBe(false);
    expect(r.data.plan.excluded).toContainEqual(expect.objectContaining({ vmid: 900, reason: "template" }));
    const text = (await proxmox("bulk", "plan", "stop", "--tag", "web")).text;
    expect(text).toMatch(/template/i);
  });
});

describe("proxmox groups read errors", () => {
  // SPECSFY: SPEC-0108 AC-004
  test("AC-004 refuses missing pool, unused tag, missing selector, empty match, unknown action and bad vmid", async () => {
    const noPool = await proxmox("pool", "show", "nada");
    expect(noPool.code).toBe(ExitCode.NOT_FOUND);
    expect(noPool.text).toMatch(/nada.*homolog.*producao/i);

    const noTag = await proxmox("tag", "show", "nada");
    expect(noTag.code).toBe(ExitCode.NOT_FOUND);
    expect(noTag.text).toMatch(/nada/i);

    const noSelector = await proxmox("bulk", "plan", "start");
    expect(noSelector.code).toBe(ExitCode.USAGE);

    const emptyMatch = await proxmox("bulk", "plan", "start", "--tag", "nada");
    expect(emptyMatch.code).toBe(ExitCode.NOT_FOUND);

    const badAction = await proxmox("bulk", "plan", "dancar", "--tag", "web");
    expect(badAction.code).toBe(ExitCode.USAGE);

    const badVmid = await proxmox("bulk", "plan", "start", "--vmid", "abc");
    expect(badVmid.code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0108 AC-004
  test("AC-004 reports permission denied with required privilege on 403", async () => {
    pve.fail["/pools"] = { status: 403, message: "Permission check failed (/pool, Pool.Audit)" };
    const r = await proxmox("pool", "list");
    expect(r.code).toBe(ExitCode.PERMISSION);
    expect(r.text).toMatch(/Pool\.Audit/);
  });

  // SPECSFY: SPEC-0108 AC-004
  test("AC-004 warns when token may not see all guests", async () => {
    pve.permissions["/vms"] = {};
    const r = await proxmox("bulk", "plan", "stop", "--tag", "web", "--json");
    expect(r.code).toBe(0);
    expect(r.data.plan.warning).toMatch(/VM\.Audit|not see every/i);
    const text = (await proxmox("bulk", "plan", "stop", "--tag", "web")).text;
    expect(text).toMatch(/VM\.Audit|not see every/i);
  });
});
