/**
 * Changes of the network of a Proxmox node: create, change, remove, apply and
 * discard, through the commands and the real parser, over a fake API (spec
 * 0099, AC-005 to AC-011).
 */
import "../../main.ts";
import { createHash } from "node:crypto";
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
import { addConnection, removeConnection } from "../proxmox/connections";
import { planNetworkApply, runNetworkApply, runNetworkRevert } from "../proxmox/network";
import type { ProxmoxTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const NET = "/nodes/pve1/network";
const UPID = "UPID:pve1:0001:0002:0003:srvreload:networking:root@pam:";
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

const diff = (...lines: string[]) => ["--- /etc/network/interfaces\t2026-12-20", "+++ /etc/network/interfaces.new\t2026-12-26", ...lines, ""].join("\n");
const NEW_BRIDGE = diff("@@ -20,3 +20,8 @@", " \tbridge-stp off", " \tbridge-fd 0", " ", "+auto vmbr1", "+iface vmbr1 inet static", "+\taddress 10.0.1.1/24", "+\tbridge-ports none", "+");
const MANAGEMENT_CHANGE = diff("@@ -10,7 +10,7 @@", " auto vmbr0", " iface vmbr0 inet static", "-\taddress 192.168.1.10/24", "+\taddress 192.168.1.99/24", " \tgateway 192.168.1.1");

const digest = (difference: string) => createHash("sha256").update(difference).digest("hex");

/** One node with `vmbr0` for management, `vmbr1` with a VM, and three free network ports. */
function cluster(task: { exitstatus?: string } = {}) {
  let polls = 0;
  const self = {
    network: [
      { iface: "eno1", type: "eth", active: 1, method: "manual" },
      { iface: "eno2", type: "eth", method: "manual" },
      { iface: "eno3", type: "eth", method: "manual" },
      { iface: "eno4", type: "eth", method: "manual", mtu: "9000" },
      { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", method6: "manual", cidr: "192.168.1.10/24", gateway: "192.168.1.1", bridge_ports: "eno1" },
      { iface: "vmbr1", type: "bridge", active: 1, autostart: 1, method: "static", method6: "static", cidr: "10.0.1.1/24", cidr6: "fd00::1/64", bridge_ports: "eno4", bridge_vlan_aware: 1, comments: "lab\n" },
    ] as Array<Record<string, any>>,
    changes: null as string | null,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, string>,
    /** Reads that fail after the changes were applied. */
    lost: false,
    calls: [] as string[], clock: 0,
    get: (name: string) => self.network.find((i) => i.iface === name)!,
    drop: (name: string) => { self.network = self.network.filter((i) => i.iface !== name); },
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Writes as path and form. */
    sent: () => self.writes().map((c) => {
      const [path, query] = c.split("?");
      return [path!, Object.fromEntries(new URLSearchParams(query))];
    }),
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal }, { status: 500 });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "192.168.1.10", local: 1 }]);
      if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
      if (path === "/nodes/pve1/qemu/100/config") return ok({ net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr1" });
      if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      if (path === NET && method === "GET") {
        if (self.lost && self.writes().length) return Response.json({ data: null, message: "gone" }, { status: 500 });
        return Response.json({ data: params.type === "any_bridge" ? [] : self.network, ...(self.changes ? { changes: self.changes } : {}) });
      }
      if (path === NET && method === "PUT") {
        self.changes = null;
        return ok(UPID);
      }
      if (path === NET && method === "DELETE") {
        self.changes = null;
        return ok(null);
      }
      if (path.startsWith(NET)) {
        self.changes = NEW_BRIDGE;
        return ok(null);
      }
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-network-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** `setupvibe proxmox network <argv>`, from the parser to the result. */
async function network(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db,
    isRoot: () => true,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
    run: async (command) => {
      if (command[0] === "diff") return { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: Permission denied" };
      const answer = (await server.handle(command[1] === "get" ? "GET" : "POST", command[2]!, {}).json()) as { data: unknown };
      return { code: 0, stdout: JSON.stringify(answer.data), stderr: "" };
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
  });
  try {
    const { command, args, options, path } = parse(root, ["network", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const create = (...argv: string[]) => network("create", "--node", "pve1", ...argv);
const set = (name: string, ...argv: string[]) => network("set", name, "--node", "pve1", ...argv);
const remove = (name: string, ...argv: string[]) => network("remove", name, "--node", "pve1", ...argv);

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox network create: bridge", () => {
  const BRIDGE = ["--type", "bridge", "--name", "vmbr2", "--ports", "eno2", "--address", "10.0.2.1/24"];

  // SPECSFY: AC-005
  test("AC-005 the plan shows the interface and that the change waits, and writes nothing", async () => {
    const plan = await create(...BRIDGE, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { node: "pve1", name: "vmbr2", type: "bridge", method: "POST", path: NET } });
    for (const part of ["vmbr2", "bridge", "eno2", "10.0.2.1/24", "pending until"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 --yes saves it and shows how to apply it; nothing is applied", async () => {
    const done = await create(...BRIDGE, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr2", type: "bridge", bridge_ports: "eno2", cidr: "10.0.2.1/24", autostart: "1" }]]);
    expect(done.data).toMatchObject({ changed: true, pending: true });
    expect(done.data.applyCommand).toEndWith("proxmox network apply --node pve1");
    expect(done.text).toMatch(/pending/);
    expect(done.text).toContain(done.data.applyCommand);
  });

  // SPECSFY: AC-005
  test("AC-005 without a port and with VLANs", async () => {
    await create("--type", "bridge", "--name", "vmbr2", "--vlan-aware", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr2", type: "bridge", bridge_vlan_aware: "1", autostart: "1" }]]);
  });

  // SPECSFY: AC-005
  test("AC-005 every other value, the only node by default and the confirmation", async () => {
    await network("create", "--type", "bridge", "--name", "vmbr2", "--ports", "eno2,eno3", "--address6", "fd00:2::1/64", "--gateway6", "fd00:2::ff", "--mtu", "9000", "--comment", "storage", "--no-autostart", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr2", type: "bridge", bridge_ports: "eno2 eno3", cidr6: "fd00:2::1/64", gateway6: "fd00:2::ff", mtu: "9000", comments: "storage", autostart: "0" }]]);
    pve = cluster();
    await refused(create(...BRIDGE), /--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 with more connections, the command of apply names this one", async () => {
    addConnection({ name: "lab", url: "https://10.9.9.9", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
    expect((await create(...BRIDGE, "--connection", "casa", "--yes")).data.applyCommand).toEndWith("network apply --node pve1 --connection casa");
  });
});

describe("proxmox network create: VLAN and bond", () => {
  // SPECSFY: AC-006
  test("AC-006 a VLAN by its name", async () => {
    await create("--type", "vlan", "--name", "vmbr0.30", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NET}`, { iface: "vmbr0.30", type: "vlan", autostart: "1" }]]);
  });

  // SPECSFY: AC-006
  test("AC-006 a VLAN with its own name", async () => {
    await create("--type", "vlan", "--name", "vlan30", "--vlan-device", "eno1", "--vlan-id", "30", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NET}`, { iface: "vlan30", type: "vlan", "vlan-raw-device": "eno1", "vlan-id": "30", autostart: "1" }]]);
  });

  // SPECSFY: AC-006
  test("AC-006 a bond with its members, mode and primary", async () => {
    await create("--type", "bond", "--name", "bond1", "--members", "eno2,eno3", "--bond-mode", "802.3ad", "--yes");
    await create("--type", "bond", "--name", "bond2", "--members", "eno2, eno3", "--bond-mode", "active-backup", "--bond-primary", "eno3", "--no-autostart", "--yes");
    expect(pve.sent()).toEqual([
      [`POST ${NET}`, { iface: "bond1", type: "bond", slaves: "eno2 eno3", bond_mode: "802.3ad", autostart: "1" }],
      [`POST ${NET}`, { iface: "bond2", type: "bond", slaves: "eno2 eno3", bond_mode: "active-backup", "bond-primary": "eno3", autostart: "0" }],
    ]);
  });

  // SPECSFY: AC-006
  test("AC-006 a bond without a mode says the one it gets", async () => {
    expect((await create("--type", "bond", "--name", "bond1", "--members", "eno2,eno3", "--dry-run")).text).toMatch(/Mode\s+balance-rr/);
  });
});

describe("proxmox network set", () => {
  // SPECSFY: AC-007
  test("AC-007 the plan has the present and the new value of each field", async () => {
    const plan = await set("vmbr1", "--address", "10.0.2.1/24", "--comment", "rede-interna", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "address", current: "10.0.1.1/24", next: "10.0.2.1/24" }, { field: "comment", current: "lab", next: "rede-interna" }]);
    expect(plan.text).toContain("10.0.1.1/24 → 10.0.2.1/24");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 sends the type, the new values and the addresses that stay, which Proxmox would otherwise drop", async () => {
    const done = await set("vmbr1", "--address", "10.0.2.1/24", "--comment", "rede-interna", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${NET}/vmbr1`, { type: "bridge", cidr: "10.0.2.1/24", cidr6: "fd00::1/64", comments: "rede-interna" }]]);
    expect(done.data).toMatchObject({ changed: true, pending: true });
    pve = cluster();
    await set("vmbr1", "--comment", "x", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${NET}/vmbr1`, { type: "bridge", cidr: "10.0.1.1/24", cidr6: "fd00::1/64", comments: "x" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 an empty value takes the field out", async () => {
    pve.get("vmbr0").gateway = undefined;
    pve.get("vmbr1").gateway = "10.0.1.254";
    await set("vmbr1", "--address=", "--gateway=", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${NET}/vmbr1`, { type: "bridge", cidr6: "fd00::1/64", delete: "cidr,gateway" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 ports, VLANs, MTU and start; VLANs are turned off by deleting the field", async () => {
    await set("vmbr1", "--ports=", "--no-vlan-aware", "--mtu", "1400", "--no-autostart", "--yes");
    expect(pve.sent()[0]![1]).toEqual({ type: "bridge", cidr: "10.0.1.1/24", cidr6: "fd00::1/64", mtu: "1400", autostart: "0", delete: "bridge_ports,bridge_vlan_aware" });
  });

  // SPECSFY: AC-007
  test("AC-007 the same values change nothing and send nothing", async () => {
    const same = await set("vmbr1", "--address", "10.0.1.1/24", "--ports", "eno4", "--vlan-aware", "--autostart", "--yes");
    expect(same.code).toBe(0);
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.writes()).toEqual([]);
    await refused(set("vmbr1", "--yes"), /Nothing to change.*at least one/);
  });

  // SPECSFY: AC-007
  test("AC-007 a bond that leaves active-backup also leaves its primary", async () => {
    pve.network.push({ iface: "bond0", type: "bond", method: "manual", autostart: 1, slaves: "eno2 eno3", bond_mode: "active-backup", "bond-primary": "eno2" });
    await set("bond0", "--bond-mode", "802.3ad", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${NET}/bond0`, { type: "bond", bond_mode: "802.3ad", delete: "bond-primary" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 a physical interface only takes the comment, the MTU and the start", async () => {
    await set("eno2", "--comment", "rack 2", "--mtu", "9000", "--autostart", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${NET}/eno2`, { type: "eth", mtu: "9000", autostart: "1", comments: "rack 2" }]]);
    pve = cluster();
    await refused(set("eno2", "--address", "10.0.0.1/24", "--yes"), /physical.*--comment, --mtu, --autostart/);
  });

  // SPECSFY: AC-007
  test("AC-007 an address by DHCP is not lost by a change of another field", async () => {
    Object.assign(pve.get("vmbr1"), { method: "dhcp", cidr: undefined });
    await refused(set("vmbr1", "--comment", "x", "--yes"), /DHCP.*--address/);
    expect((await set("vmbr1", "--address", "10.0.1.1/24", "--yes")).code).toBe(0);
  });
});

describe("proxmox network remove", () => {
  // SPECSFY: AC-008
  test("AC-008 the plan shows what the interface has and that the removal waits", async () => {
    const plan = await remove("vmbr1", "--dry-run");
    expect(plan.data.plan).toMatchObject({ name: "vmbr1", interface: { cidr: "10.0.1.1/24" }, method: "DELETE", path: `${NET}/vmbr1` });
    for (const part of ["10.0.1.1/24", "eno4", "pending until"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 --yes sends the removal", async () => {
    const done = await remove("vmbr1", "--yes");
    expect(pve.sent()).toEqual([[`DELETE ${NET}/vmbr1`, {}]]);
    expect(done.data).toMatchObject({ changed: true, pending: true });
    expect(done.text).toContain("network apply --node pve1");
  });

  // SPECSFY: AC-008
  test("AC-008 warns about the guests that lose the network and the VLANs on it", async () => {
    pve.network.push({ iface: "vmbr1.20", type: "vlan", method: "manual", "vlan-raw-device": "vmbr1", "vlan-id": 20 });
    const { warning } = (await remove("vmbr1", "--dry-run")).data.plan;
    expect(warning).toMatch(/vm 100 \(web\)/);
    expect(warning).toMatch(/vmbr1\.20/);
  });

  // SPECSFY: AC-008
  test("AC-008 a physical one, one of another kind and one that does not exist are refused", async () => {
    await refused(remove("eno1", "--yes"), /physical.*not created or removed/);
    pve.network.push({ iface: "ovs1", type: "OVSBridge" });
    await refused(remove("ovs1", "--yes"), /OVSBridge.*only read/);
    await refused(remove("vmbr7", "--yes"), /No interface "vmbr7"/, ExitCode.NOT_FOUND);
  });
});

describe("proxmox network apply and revert", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan shows the whole difference and the reload", async () => {
    pve.changes = NEW_BRIDGE;
    const plan = await network("apply", "--node", "pve1", "--dry-run");
    expect(plan.data.plan.pending).toBe(NEW_BRIDGE);
    for (const line of NEW_BRIDGE.trim().split("\n")) expect(plan.text).toContain(line.trimEnd());
    expect(plan.text).toMatch(/reload/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 applies, follows the task and reads the network again", async () => {
    pve.changes = NEW_BRIDGE;
    const done = await network("apply", "--node", "pve1", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${NET}`, {}]]);
    expect(done.data).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK", network: { pending: null } });
    expect(pve.calls.findLastIndex((c) => c.startsWith(`GET ${NET}`))).toBeGreaterThan(pve.calls.findLastIndex((c) => c.includes("/tasks/")));
  });

  // SPECSFY: AC-009
  test("AC-009 discards", async () => {
    pve.changes = NEW_BRIDGE;
    expect((await network("revert", "--node", "pve1", "--dry-run")).text).toContain("+iface vmbr1 inet static");
    const done = await network("revert", "--node", "pve1", "--yes");
    expect(pve.sent()).toEqual([[`DELETE ${NET}`, {}]]);
    expect(done.text).toMatch(/Discarded the pending changes/);
  });

  // SPECSFY: AC-009
  test("AC-009 with nothing pending both say so and send nothing", async () => {
    for (const action of ["apply", "revert"]) {
      const r = await network(action, "--node", "pve1", "--yes");
      expect(r.code).toBe(0);
      expect(r.data.changed).toBe(false);
      expect(r.text).toMatch(/no pending changes.*nothing to do/);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 without ifupdown2 the message of Proxmox comes whole, with what happens next", async () => {
    pve.changes = NEW_BRIDGE;
    pve.fail[`PUT ${NET}`] = "you need ifupdown2 to reload network configuration";
    const r = await network("apply", "--node", "pve1", "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toMatch(/you need ifupdown2 to reload network configuration.*next restart of the node/);
  });

  // SPECSFY: AC-009
  test("AC-009 a failed task is a failure; a lost read after it is not", async () => {
    pve = cluster({ exitstatus: "command 'ifreload -a' failed: exit code 1" });
    pve.changes = NEW_BRIDGE;
    const failed = await network("apply", "--node", "pve1", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/ifreload -a.*UPID:/);
    pve = cluster();
    Object.assign(pve, { changes: NEW_BRIDGE, lost: true });
    const done = await network("apply", "--node", "pve1", "--yes");
    expect(done.code).toBe(0);
    expect(done.data.network).toBeNull();
    expect(done.text).toMatch(/could not be read/);
  });

  // SPECSFY: AC-009
  test("AC-009 changes that arrived after the person saw the plan are not applied nor discarded", async () => {
    const answer = async (method: string, path: string) => (await pve.handle(method, path, {}).json()) as any;
    const transport: ProxmoxTransport = {
      update: async () => {},
      request: async (method, path) => (await answer(method, path)).data,
      requestNetwork: async (path) => { const { data, changes } = await answer("GET", path); return { data, changes: changes ?? null }; },
    };
    const request = { connection: "casa", node: "pve1", allowManagement: true };
    pve.changes = NEW_BRIDGE;
    const shown = await planNetworkApply(transport, request);
    pve.changes = MANAGEMENT_CHANGE;
    await expect(runNetworkApply(transport, request, {}, shown)).rejects.toThrow(/no longer the ones shown/);
    await expect(runNetworkRevert(transport, request, shown)).rejects.toThrow(/no longer the ones shown/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan brings the digest of the difference, null when nothing is pending", async () => {
    for (const action of ["apply", "revert"]) {
      pve.changes = NEW_BRIDGE;
      const plan = await network(action, "--node", "pve1", "--dry-run");
      expect(plan.data.plan.pendingDigest, action).toBe(digest(NEW_BRIDGE));
      expect(plan.text).toContain(digest(NEW_BRIDGE));
      pve.changes = null;
      expect((await network(action, "--node", "pve1", "--dry-run")).data.plan.pendingDigest, action).toBeNull();
    }
  });

  // SPECSFY: AC-009
  test("AC-009 --expect goes on with the difference of the plan", async () => {
    for (const [action, method] of [["apply", "PUT"], ["revert", "DELETE"]] as const) {
      pve = cluster();
      pve.changes = NEW_BRIDGE;
      const { pendingDigest } = (await network(action, "--node", "pve1", "--dry-run")).data.plan;
      expect((await network(action, "--node", "pve1", "--expect", pendingDigest, "--yes")).data.changed, action).toBe(true);
      expect(pve.sent()).toEqual([[`${method} ${NET}`, {}]]);
    }
  });

  // SPECSFY: AC-009
  test("AC-009 --expect refuses another difference, one that is gone and what is not a digest, and the plan stays readable", async () => {
    for (const action of ["apply", "revert"]) {
      for (const now of [MANAGEMENT_CHANGE, null]) {
        pve.changes = now;
        await refused(network(action, "--node", "pve1", "--expect", digest(NEW_BRIDGE), "--yes"), /pending changes of node pve1 changed since the plan.*plan again/);
        expect((await network(action, "--node", "pve1", "--expect", digest(NEW_BRIDGE), "--dry-run")).data.plan.pending).toBe(now);
      }
      pve.changes = NEW_BRIDGE;
      for (const wrong of ["abc", digest(NEW_BRIDGE).toUpperCase()]) await refused(network(action, "--node", "pve1", "--expect", wrong, "--yes"), /Invalid --expect/);
      await refused(network(action, "--node", "pve1", "--expect=", "--yes"), /Invalid --expect/);
    }
  });

  // SPECSFY: AC-009
  test("AC-009 --expect is checked again inside the lock, when the difference changes after the first read", async () => {
    for (const action of ["apply", "revert"]) {
      pve = cluster();
      pve.changes = NEW_BRIDGE;
      const handle = pve.handle;
      let reads = 0;
      pve.handle = (method, path, params) => {
        // The second plan of the run finds the change of another person.
        if (method === "GET" && path === NET && params.type === undefined && ++reads === 2) pve.changes = MANAGEMENT_CHANGE;
        return handle(method, path, params);
      };
      await refused(network(action, "--node", "pve1", ...(action === "apply" ? ["--allow-management"] : []), "--expect", digest(NEW_BRIDGE), "--yes"), /changed since the plan/);
      expect(reads, action).toBe(2);
    }
  });

  // SPECSFY: AC-009
  test("AC-009 what cannot be read is neither applied nor discarded", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "casa", local: true }, { db, which: () => true });
    for (const action of ["apply", "revert"]) await refused(network(action, "--node", "pve1", "--yes"), /pending changes of node pve1 cannot be read/);
  });
});

describe("proxmox network: the management interface is protected", () => {
  // SPECSFY: AC-010
  test("AC-010 it is never removed, also with --allow-management", async () => {
    await refused(remove("vmbr0", "--yes"), /vmbr0.*node pve1 is reached/);
    await refused(remove("vmbr0", "--allow-management", "--yes"), /vmbr0.*node pve1 is reached/);
    pve.get("vmbr0").bridge_ports = "bond0";
    pve.network.push({ iface: "bond0", type: "bond", method: "manual", slaves: "eno1 eno2", bond_mode: "balance-rr" });
    await refused(remove("bond0", "--allow-management", "--yes"), /bond0.*node pve1 is reached/);
  });

  // SPECSFY: AC-010
  test("AC-010 a change of it or of its ports asks for --allow-management", async () => {
    await refused(set("vmbr0", "--address", "10.9.9.9/24", "--yes"), /--allow-management/);
    await refused(set("vmbr0", "--ports", "eno2", "--yes"), /--allow-management/);
    await refused(set("eno1", "--mtu", "1400", "--yes"), /--allow-management/);
  });

  // SPECSFY: AC-010
  test("AC-010 with the permission the plan warns and the change is sent", async () => {
    const plan = await set("vmbr0", "--address", "10.9.9.9/24", "--allow-management", "--dry-run");
    expect(plan.text).toMatch(/! .*may become unreachable/);
    const done = await set("vmbr0", "--address", "10.9.9.9/24", "--allow-management", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${NET}/vmbr0`, { type: "bridge", cidr: "10.9.9.9/24" }]]);
    expect(done.text).toMatch(/! .*may become unreachable/);
  });

  // SPECSFY: AC-010
  test("AC-010 apply with a change of it warns, asks for the permission and then goes on", async () => {
    pve.changes = MANAGEMENT_CHANGE;
    const plan = await network("apply", "--node", "pve1", "--dry-run");
    expect(plan.data.plan).toMatchObject({ touchesManagement: true });
    expect(plan.text).toMatch(/! .*may become unreachable.*--allow-management/);
    await refused(network("apply", "--node", "pve1", "--yes"), /--allow-management/);
    expect((await network("apply", "--node", "pve1", "--allow-management", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${NET}`, {}]]);
  });

  // SPECSFY: AC-010
  test("AC-010 apply sees it in every form the difference takes", async () => {
    const touches = async (changes: string) => {
      pve.changes = changes;
      return (await network("apply", "--node", "pve1", "--dry-run")).data.plan.touchesManagement;
    };
    expect(await touches(NEW_BRIDGE)).toBe(false);
    // The name is out of the lines shown: the values around tell.
    expect(await touches(diff("@@ -14,4 +14,4 @@", " \tgateway 192.168.1.1", " \tbridge-ports eno1", " \tbridge-stp off", "-\tbridge-fd 0", "+\tbridge-fd 5"))).toBe(true);
    // Nothing tells: it counts as a change of it.
    expect(await touches(diff("@@ -14,3 +14,3 @@", " \tbridge-stp off", "-\tbridge-fd 0", "+\tbridge-fd 5"))).toBe(true);
    // Another interface takes a port of it.
    expect(await touches(diff("@@ -30,3 +30,3 @@", " iface vmbr1 inet static", "-\tbridge-ports none", "+\tbridge-ports eno1"))).toBe(true);
    // The header that Proxmox writes and an interface that is only near the change are not a change of it.
    expect(await touches(diff("@@ -1,2 +1,4 @@", "+# network interface settings; autogenerated", "+", " auto lo", " iface lo inet loopback", "@@ -8,3 +10,4 @@", " iface eno2 inet manual", "+\tmtu 9000", " ", " auto vmbr0", " iface vmbr0 inet static"))).toBe(false);
    // Removed: it is no longer among the interfaces, which come with the changes in.
    pve.drop("vmbr0");
    expect(await touches(diff("@@ -10,6 +10,2 @@", " iface eno2 inet manual", " ", "-auto vmbr0", "-iface vmbr0 inet static", "-\taddress 192.168.1.10/24", "-\tgateway 192.168.1.1"))).toBe(true);
    pve.get("vmbr1").gateway = "10.0.1.254";
    expect(await touches(diff("@@ -10,6 +10,2 @@", " iface eno2 inet manual", " ", "-auto vmbr0", "-iface vmbr0 inet static", "-\taddress 192.168.1.10/24"))).toBe(true);
  });

  // SPECSFY: AC-010
  test("AC-010 when it is not known, a change and apply ask for the permission", async () => {
    pve.drop("vmbr0");
    await refused(set("vmbr1", "--comment", "x", "--yes"), /not identified.*--allow-management/);
    pve.changes = NEW_BRIDGE;
    await refused(network("apply", "--node", "pve1", "--yes"), /--allow-management/);
  });

  // SPECSFY: AC-010
  test("AC-010 a new bond over the management interface warns before it is saved", async () => {
    pve.drop("vmbr0");
    Object.assign(pve.get("eno1"), { method: "static", cidr: "192.168.1.10/24", gateway: "192.168.1.1" });
    expect((await create("--type", "bond", "--name", "bond1", "--members", "eno1,eno2", "--dry-run")).text).toMatch(/! .*may become unreachable/);
  });
});

describe("proxmox network: refused values", () => {
  const BRIDGE = ["--type", "bridge", "--name", "vmbr5"];
  const BOND = ["--type", "bond", "--name", "bond1"];

  // SPECSFY: AC-011
  test("AC-011 names", async () => {
    for (const [argv, message] of [
      [["--name", "vmbr5"], /--type/],
      [["--type", "bridge"], /--name/],
      [["--type", "eth", "--name", "eno9"], /eth/],
      [["--type", "bridge", "--name", "ponte"], /ponte.*vmbr and a number/],
      [["--type", "bridge", "--name", "vmbr0"], /vmbr0.*already exists/],
      [["--type", "bond", "--name", "liga", "--members", "eno2,eno3"], /liga.*bond and a number/],
      [["--type", "vlan", "--name", "vlan30"], /--vlan-device.*--vlan-id/],
      [["--type", "vlan", "--name", "vmbr0.5000"], /5000.*1 to 4094/],
      [["--type", "vlan", "--name", "vmbr0.0"], /1 to 4094/],
      [["--type", "vlan", "--name", "eno9.30"], /eno9.*does not exist/],
      [["--type", "vlan", "--name", "vmbr0.30", "--vlan-id", "31"], /vmbr0\.30/],
      [["--type", "vlan", "--name", "vlan30", "--vlan-device", "eno1", "--vlan-id", "31"], /vlan30.*30/],
      [["--type", "vlan", "--name", "vlan30", "--vlan-device", "eno1", "--vlan-id", "4095"], /1 to 4094/],
      [["--type", "vlan", "--name", "a-very-long-name-here", "--vlan-device", "eno1", "--vlan-id", "3"], /up to 15/],
    ] as const) await refused(create(...argv, "--yes"), message);
  });

  // SPECSFY: AC-011
  test("AC-011 ports, members and mode", async () => {
    for (const [argv, message] of [
      [[...BRIDGE, "--ports", "eno9"], /eno9.*does not exist/],
      [[...BRIDGE, "--ports", "eno1"], /eno1.*already.*vmbr0/],
      [[...BRIDGE, "--members", "eno2"], /--members.*bond/],
      [[...BOND, "--ports", "eno2"], /--ports.*bridge/],
      [[...BOND, "--members", "eno2"], /at least two/],
      [[...BOND, "--members", "eno2,eno2"], /at least two/],
      [BOND, /at least two/],
      [[...BOND, "--members", "eno2,eno1"], /eno1.*already.*vmbr0/],
      [[...BOND, "--members", "eno2,vmbr1"], /vmbr1.*physical/],
      [[...BOND, "--members", "eno2,eno3", "--bond-mode", "rapido"], /rapido.*balance-rr, active-backup, balance-xor, broadcast, 802\.3ad, balance-tlb, balance-alb/],
      [[...BOND, "--members", "eno2,eno3", "--bond-primary", "eno2"], /--bond-primary.*active-backup/],
      [[...BOND, "--members", "eno2,eno3", "--bond-mode", "active-backup", "--bond-primary", "eno4"], /eno4.*not a member/],
    ] as const) await refused(create(...argv, "--yes"), message);
  });

  // SPECSFY: AC-011
  test("AC-011 addresses, gateways and MTU", async () => {
    for (const [argv, message] of [
      [["--address", "10.0.0.300/24"], /10\.0\.0\.300\/24/],
      [["--address", "10.0.0.3"], /mask/],
      [["--address", "10.0.0.3/33"], /10\.0\.0\.3\/33/],
      [["--address6", "10.0.0.3/24"], /--address6/],
      [["--gateway", "10.0.0.1"], /--gateway.*--address/],
      [["--address", "10.0.0.3/24", "--gateway", "gw"], /--gateway "gw"/],
      [["--address", "10.0.0.3/24", "--gateway6", "fd00::1"], /--gateway6.*--address6/],
      [["--mtu", "1000"], /1280 to 65520/],
      [["--mtu", "70000"], /1280 to 65520/],
    ] as const) await refused(create(...BRIDGE, ...argv, "--yes"), message);
  });

  // SPECSFY: AC-011
  test("AC-011 a second default gateway of the same family, and one left without its address", async () => {
    await refused(create(...BRIDGE, "--address", "10.0.0.3/24", "--gateway", "10.0.0.1", "--yes"), /vmbr0 already has.*one default gateway/);
    expect((await create(...BRIDGE, "--address6", "fd00:5::3/64", "--gateway6", "fd00:5::1", "--dry-run")).code).toBe(0);
    pve.get("vmbr1").gateway6 = "fd00::ff";
    await refused(set("vmbr1", "--address6=", "--yes"), /--gateway6=/);
  });

  // SPECSFY: AC-011
  test("AC-011 opposite options, and what the name of a VLAN sets", async () => {
    await refused(set("vmbr1", "--autostart", "--no-autostart", "--yes"), /not both/);
    await refused(set("vmbr1", "--vlan-aware", "--no-vlan-aware", "--yes"), /not both/);
    pve.network.push({ iface: "vmbr1.20", type: "vlan", method: "manual", "vlan-raw-device": "vmbr1", "vlan-id": 20 });
    await refused(set("vmbr1.20", "--vlan-id", "30", "--yes"), /vmbr1\.20/);
  });

  // SPECSFY: AC-011
  test("AC-011 the refusal of Proxmox comes whole", async () => {
    pve.fail[`POST ${NET}`] = "interface 'vmbr5' - mtu 1500 is lower than 'eno4' - mtu 9000";
    const r = await create(...BRIDGE, "--ports", "eno2", "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("interface 'vmbr5' - mtu 1500 is lower than 'eno4' - mtu 9000");
  });
});
