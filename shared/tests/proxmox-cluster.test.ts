/**
 * Reads of the cluster, of the options of the datacenter and of the high
 * availability of Proxmox, through the commands and the real parser, over a
 * fake API (spec 0103, AC-001 to AC-004).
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
const PROXY_PASSWORD = "Pr0xy-S3nha!";
let home: string;
let db: Database;
let pve: ReturnType<typeof server>;

function server() {
  const self = {
    answers: {
      "/cluster/status": [
        { type: "cluster", id: "cluster", name: "lab", nodes: 3, version: 5, quorate: 1 },
        { type: "node", id: "node/pve1", name: "pve1", nodeid: 1, ip: "10.10.0.11", local: 1, online: 1 },
        { type: "node", id: "node/pve2", name: "pve2", nodeid: "2", ip: "10.10.0.12", local: 0, online: "1" },
        { type: "node", id: "node/pve3", name: "pve3", nodeid: 3, local: 0, online: 0 },
      ],
      "/cluster/config/nodes": [
        { node: "pve1", name: "pve1", nodeid: "1", quorum_votes: "1", ring0_addr: "10.10.0.11", ring1_addr: "10.20.0.11" },
        { node: "pve2", name: "pve2", nodeid: "2", quorum_votes: 2, ring0_addr: "10.10.0.12", ring1_addr: "10.20.0.12" },
        { node: "pve3", name: "pve3", nodeid: "3", quorum_votes: "1", ring0_addr: "10.10.0.13" },
      ],
      "/cluster/options": {
        keyboard: "pt-br", migration: { type: "insecure", network: "10.10.0.0/24" }, bwlimit: "migration=102400", ha: "shutdown_policy=migrate",
        mac_prefix: "BC:24:11", description: "Laboratório\nda sede\n", crs: { ha: "static" }, "next-id": "lower=200", "registered-tags": ["prod", "lab"], "allowed-tags": ["prod"],
      },
      "/cluster/ha/resources": [
        { sid: "vm:100", type: "vm", state: "started", group: "principal", max_restart: "2", max_relocate: 3, comment: "Site", digest: "d1" },
        { sid: "ct:101", type: "ct", state: "enabled", digest: "d1" },
      ],
      "/cluster/ha/groups": [
        { group: "principal", type: "group", nodes: "pve2:1,pve1:2", restricted: 1, comment: "Produção", digest: "g1" },
        { group: "vago", type: "group", nodes: "pve3", nofailback: "1", digest: "g1" },
      ],
      "/cluster/ha/status/current": [
        { id: "quorum", type: "quorum", node: "pve1", status: "OK", quorate: 1 },
        { id: "master", type: "master", node: "pve2", status: "pve2 (active, Sun Dec 27 10:00:00 2026)", timestamp: 1 },
        { id: "lrm:pve1", type: "lrm", node: "pve1", status: "pve1 (active, Sun Dec 27 10:00:00 2026)" },
        { id: "lrm:pve2", type: "lrm", node: "pve2", status: "pve2 (idle, Sun Dec 27 10:00:00 2026)" },
        { id: "lrm:pve3", type: "lrm", node: "pve3", status: "pve3 (old timestamp - dead?, Sun Dec 27 09:00:00 2026)" },
        { id: "service:vm:100", type: "service", sid: "vm:100", node: "pve1", crm_state: "started", state: "started", request_state: "started" },
        { id: "service:ct:101", type: "service", sid: "ct:101", node: "pve2", crm_state: "error", state: "error" },
      ],
      "/cluster/resources": [
        { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
        { vmid: 101, type: "lxc", node: "pve2", name: "dns", status: "running" },
        { vmid: 102, type: "qemu", node: "pve1", name: "solta", status: "stopped" },
      ],
      "/nodes": [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }],
    } as Record<string, any>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[],
    handle(method: string, path: string): Response {
      self.calls.push(`${method} ${path}`);
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method !== "GET" || !(path in self.answers)) throw new Error(`no route ${method} ${path}`);
      return Response.json({ data: self.answers[path] });
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cluster-"));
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

/** `setupvibe proxmox <argv>`, from the parser to the result. */
async function proxmox(...argv: string[]) {
  const root = createProxmoxCommand({ db, fetch: async (url, init) => pve.handle(init.method, decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""))) });
  try {
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

const migrated = () => {
  pve.fail["/cluster/ha/groups"] = { status: 500, message: "cannot index groups: ha groups have been migrated to rules" };
  for (const r of pve.answers["/cluster/ha/resources"]) delete r.group;
};

describe("proxmox cluster status", () => {
  // SPECSFY: AC-001
  test("AC-001 the name, the quorum, the votes and each node of the cluster", async () => {
    const r = await proxmox("cluster", "status", "--json");
    expect(r.code).toBe(0);
    expect(r.data.connection).toBe("casa");
    expect(r.data.cluster).toMatchObject({ clustered: true, name: "lab", quorate: true, votes: { expected: 4, total: 3, needed: 3 } });
    expect(r.data.cluster.nodes.map(({ links: _, ...n }: any) => n)).toEqual([
      { name: "pve1", id: 1, address: "10.10.0.11", online: true, votes: 1, local: true },
      { name: "pve2", id: 2, address: "10.10.0.12", online: true, votes: 2, local: false },
      { name: "pve3", id: 3, address: "10.10.0.13", online: false, votes: 1, local: false },
    ]);
    const { text } = await proxmox("cluster", "status");
    for (const part of ["lab", "3 of 4", "pve2", "10.10.0.12", "offline", "this connection"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-001
  test("AC-001 the links of corosync of each node, with their addresses", async () => {
    const { nodes } = (await proxmox("cluster", "status", "--json")).data.cluster;
    expect(nodes[0].links).toEqual([{ link: 0, address: "10.10.0.11" }, { link: 1, address: "10.20.0.11" }]);
    expect(nodes[2].links).toEqual([{ link: 0, address: "10.10.0.13" }]);
    expect((await proxmox("cluster", "status")).text).toContain("10.20.0.11");
  });

  // SPECSFY: AC-001
  test("AC-001 a server alone says that there is no cluster and shows only the node", async () => {
    pve.answers["/cluster/status"] = [{ type: "node", id: "node/pve1", name: "pve1", ip: "10.10.0.11", local: 1, nodeid: 0, online: 1, level: "" }];
    const r = await proxmox("cluster", "status");
    expect(r.data.cluster).toEqual({ clustered: false, name: null, quorate: null, votes: null, nodes: [{ name: "pve1", id: 0, address: "10.10.0.11", online: true, votes: null, local: true, links: [] }], warning: null });
    expect(r.text).toMatch(/not in a cluster/);
    expect(r.text).toContain("pve1");
    expect(pve.calls).not.toContain("GET /cluster/config/nodes");
  });
});

describe("proxmox cluster options show", () => {
  const option = (data: any, name: string) => data.options.find((o: any) => o.name === name);

  // SPECSFY: AC-002
  test("AC-002 every known option with its value", async () => {
    const r = await proxmox("cluster", "options", "show");
    expect(r.data.options.map((o: any) => o.name)).toEqual(["keyboard", "language", "console", "migrationType", "migrationNetwork", "bwlimit", "macPrefix", "emailFrom", "httpProxy", "haShutdownPolicy", "description", "maxWorkers"]);
    for (const [name, value] of [["keyboard", "pt-br"], ["migrationType", "insecure"], ["migrationNetwork", "10.10.0.0/24"], ["bwlimit", "migration=102400"], ["haShutdownPolicy", "migrate"], ["description", "Laboratório\nda sede"]]) {
      expect(option(r.data, name!)).toMatchObject({ value, isDefault: false });
    }
    for (const part of ["pt-br", "insecure", "10.10.0.0/24", "migration=102400", "migrate", "Laboratório da sede"]) expect(r.text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 what is not set comes with the default of Proxmox and its mark", async () => {
    const r = await proxmox("cluster", "options", "show");
    expect(option(r.data, "maxWorkers")).toEqual({ name: "maxWorkers", value: null, default: "4", isDefault: true });
    expect(option(r.data, "emailFrom")).toEqual({ name: "emailFrom", value: null, default: "root@<node>", isDefault: true });
    // Proxmox always sends the prefix, also when nobody set it.
    expect(option(r.data, "macPrefix")).toEqual({ name: "macPrefix", value: "BC:24:11", default: "BC:24:11", isDefault: true });
    expect(r.text).toMatch(/Max workers +4 \(default\)/);
    pve.answers["/cluster/options"] = { mac_prefix: "BC:24:11", migration: "network=10.0.0.0/8", ha: "" };
    const plain = await proxmox("cluster", "options", "show");
    expect(option(plain.data, "migrationType")).toEqual({ name: "migrationType", value: null, default: "secure", isDefault: true });
    expect(option(plain.data, "haShutdownPolicy")).toMatchObject({ value: null, default: "conditional", isDefault: true });
  });

  // SPECSFY: AC-002
  test("AC-002 an option SetupVibe does not know is in the others, only to read", async () => {
    const r = await proxmox("cluster", "options", "show");
    expect(r.data.other).toEqual([{ name: "crs", value: "ha=static" }, { name: "next-id", value: "lower=200" }, { name: "registered-tags", value: "prod,lab" }]);
    expect(r.text).toMatch(/only read/i);
    expect((await proxmox("cluster", "options", "set", "--crs", "ha=basic", "--yes")).text).toContain("Unknown option: --crs");
  });
});

describe("proxmox ha", () => {
  // SPECSFY: AC-003
  test("AC-003 each resource with its machine, both states, the node, the group and the limits", async () => {
    const r = await proxmox("ha", "resource", "list", "--json");
    expect(r.data.resources).toEqual([
      { sid: "vm:100", vmid: 100, type: "vm", name: "web", state: "started", status: "started", node: "pve1", group: "principal", maxRestart: 2, maxRelocate: 3, comment: "Site" },
      { sid: "ct:101", vmid: 101, type: "ct", name: "dns", state: "started", status: "error", node: "pve2", group: null, maxRestart: 1, maxRelocate: 1, comment: null },
    ]);
    const { text } = await proxmox("ha", "resource", "show", "100");
    for (const part of ["web", "vm:100", "principal", "Site"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-003
  test("AC-003 each group with nodes, priorities, limits and who uses it", async () => {
    const r = await proxmox("ha", "group", "list");
    expect(r.data).toMatchObject({ supported: true, groups: [
      { group: "principal", nodes: [{ node: "pve1", priority: 2 }, { node: "pve2", priority: 1 }], restricted: true, nofailback: false, comment: "Produção", usedBy: ["vm:100"] },
      { group: "vago", nodes: [{ node: "pve3", priority: 0 }], restricted: false, nofailback: true, comment: null, usedBy: [] },
    ] });
    for (const part of ["pve1:2,pve2:1", "vm:100", "vago"]) expect(r.text).toContain(part);
    expect((await proxmox("ha", "group", "show", "principal")).data.group.usedBy).toEqual(["vm:100"]);
  });

  // SPECSFY: AC-003
  test("AC-003 the status: master, manager of each node and quorum", async () => {
    const r = await proxmox("ha", "status");
    expect(r.data.ha).toEqual({ quorate: true, master: "pve2", masterState: "active", nodes: [{ node: "pve1", state: "active" }, { node: "pve2", state: "idle" }, { node: "pve3", state: "old timestamp - dead?" }], warning: null });
    for (const part of ["pve2", "idle", "dead"]) expect(r.text).toContain(part);
  });

  // SPECSFY: AC-003
  test("AC-003 without quorum, every read says that it is stopped and that writes will be refused", async () => {
    pve.answers["/cluster/ha/status/current"][0] = { id: "quorum", type: "quorum", node: "pve1", status: "No quorum on node 'pve1'!", quorate: 0 };
    pve.answers["/cluster/status"][0].quorate = 0;
    for (const argv of [["ha", "status"], ["ha", "resource", "list"], ["cluster", "status"]]) {
      const r = await proxmox(...argv);
      expect(r.code).toBe(0);
      expect(r.text).toMatch(/! .*no quorum.*high availability is stopped.*refuses? /i);
    }
    expect((await proxmox("ha", "status", "--json")).data.ha).toMatchObject({ quorate: false, warning: expect.stringMatching(/quorum/) });
  });
});

describe("reads that fail", () => {
  // SPECSFY: AC-004
  test("AC-004 what is not there is named, with what exists", async () => {
    const absent = await proxmox("ha", "resource", "show", "102");
    expect(absent.code).toBe(ExitCode.NOT_FOUND);
    expect(absent.text).toMatch(/102 is not in the high availability.*vm:100, ct:101/);
    expect((await proxmox("ha", "resource", "show", "999")).text).toMatch(/999 is not in the high availability/);
    const group = await proxmox("ha", "group", "show", "nada");
    expect(group.code).toBe(ExitCode.NOT_FOUND);
    expect(group.text).toMatch(/"nada".*principal, vago/);
    expect(await proxmox("ha", "resource", "show", "abc")).toMatchObject({ code: ExitCode.USAGE, text: expect.stringContaining('Invalid vmid "abc"') });
  });

  // SPECSFY: AC-004
  test("AC-004 a 403 is a permission failure that names the privilege", async () => {
    for (const path of ["/cluster/status", "/cluster/ha/resources", "/cluster/ha/groups", "/cluster/ha/status/current", "/cluster/config/join"]) pve.fail[path] = { status: 403, message: "Permission check failed (/, Sys.Audit)" };
    for (const argv of [["cluster", "status"], ["cluster", "join-info"], ["ha", "status"], ["ha", "resource", "list"], ["ha", "group", "list"]]) {
      const r = await proxmox(...argv);
      expect(r.code).toBe(ExitCode.PERMISSION);
      expect(r.text).toContain("Sys.Audit on /");
    }
    // Without it, Proxmox cuts the options and gives no error.
    pve.answers["/cluster/options"] = { console: "html5", "allowed-tags": [] };
    const cut = await proxmox("cluster", "options", "show");
    expect(cut.data.complete).toBe(false);
    expect(cut.text).toMatch(/! .*Sys\.Audit on \//);
  });

  // SPECSFY: AC-004
  test("AC-004 the credential of the proxy is masked", async () => {
    for (const url of [`http://ana:${PROXY_PASSWORD}@proxy.example.com:3128/`, `http://ana:a@b/${PROXY_PASSWORD}@proxy.example.com:3128/`]) {
      pve.answers["/cluster/options"].http_proxy = url;
      const r = await proxmox("cluster", "options", "show");
      expect(r.data.options.find((o: any) => o.name === "httpProxy").value).toBe("http://***@proxy.example.com:3128/");
      expect(JSON.stringify(r)).not.toContain(PROXY_PASSWORD);
    }
    pve.fail["/cluster/options"] = { status: 500, message: `bad proxy http://ana:${PROXY_PASSWORD}@proxy.example.com` };
    const failed = await proxmox("cluster", "options", "show");
    expect(failed.text).toContain("http://***@proxy.example.com");
    expect(JSON.stringify(failed)).not.toContain(PROXY_PASSWORD);
  });

  // SPECSFY: AC-004
  test("AC-004 a server that changed the groups for rules says so, without an error", async () => {
    migrated();
    const list = await proxmox("ha", "group", "list");
    expect(list).toMatchObject({ code: 0, data: { supported: false, groups: [] } });
    expect(list.text).toMatch(/no longer has groups.*rules/i);
    expect(await proxmox("ha", "group", "show", "principal")).toMatchObject({ code: 0, data: { supported: false, group: null } });
    expect((await proxmox("ha", "resource", "list")).data.resources[0].group).toBeNull();
  });
});
