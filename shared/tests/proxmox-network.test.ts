/**
 * Network of the Proxmox nodes: interfaces, detail, pending changes and the
 * management interface, through the commands and the real parser, over a fake
 * API and a fake `pvesh` (spec 0099, AC-001 to AC-004).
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
import { addConnection, removeConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** New bridge after `vmbr0`: the only name in the diff is the one of the new interface. */
const NEW_BRIDGE = `--- /etc/network/interfaces\t2026-12-20 10:00:00
+++ /etc/network/interfaces.new\t2026-12-26 10:00:00
@@ -20,3 +20,10 @@
 \tbridge-stp off
 \tbridge-fd 0
 
+auto vmbr1
+iface vmbr1 inet static
+\taddress 10.0.1.1/24
+\tbridge-ports none
+\tbridge-stp off
+\tbridge-fd 0
+
`;

/** Cluster of three nodes, the last one offline. Text and numbers come mixed, as Perl sends them. */
function cluster() {
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }] as Array<Record<string, any>>,
    addresses: [
      { type: "cluster", name: "casa" },
      { type: "node", name: "pve1", ip: "192.168.1.10", local: 1 },
      { type: "node", name: "pve2", ip: "192.168.1.11", local: 0 },
    ] as Array<Record<string, any>>,
    network: {
      pve1: [
        { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", method6: "static", cidr: "192.168.1.10/24", address: "192.168.1.10", netmask: "24", gateway: "192.168.1.1", cidr6: "2001:db8::10/64", address6: "2001:db8::10", gateway6: "2001:db8::1", bridge_ports: "eno1", bridge_vlan_aware: 1, mtu: "1500", comments: "main bridge\n" },
        { iface: "eno1", type: "eth", active: 1, exists: 1, method: "manual", method6: "manual", altnames: ["enp3s0"] },
        { iface: "eno3", type: "eth", exists: 1, autostart: 1, method: "manual" },
        { iface: "eno4", type: "eth", exists: 1, autostart: 1, method: "manual" },
        { iface: "bond0", type: "bond", active: 1, autostart: 1, method: "manual", slaves: "eno3 eno4", bond_mode: "active-backup", "bond-primary": "eno3" },
        { iface: "vmbr1", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "10.0.1.1/24", bridge_ports: "bond0" },
        { iface: "vmbr0.20", type: "vlan", active: 1, method: "manual", "vlan-raw-device": "vmbr0", "vlan-id": "20" },
        { iface: "vmbr9ovs", type: "OVSBridge", method: "manual", ovs_ports: "" },
      ],
      pve2: [
        { iface: "eno1", type: "eth", active: 1, method: "manual" },
        { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "192.168.1.11/24", gateway: "192.168.1.1", bridge_ports: "eno1" },
      ],
    } as Record<string, Array<Record<string, any>>>,
    vnets: [] as Array<Record<string, any>>,
    /** What waits on each node; Proxmox leaves the field out when there is nothing. */
    changes: {} as Record<string, string>,
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 102, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
      { vmid: 103, type: "qemu", name: "other", status: "stopped", node: "pve2" },
    ],
    configs: {
      100: { net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0", net1: "virtio=BC:24:11:AA:BB:CD,bridge=vmbr1" },
      102: { net0: "name=eth0,bridge=vmbr1,ip=dhcp,type=veth" },
      103: { net0: "virtio=BC:24:11:AA:BB:CE,bridge=vmbr1" },
    } as Record<string, Record<string, string>>,
    /** Refusals by path. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[],
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    handle(method: string, path: string, params: Record<string, string>): { status?: number; body: Record<string, unknown> } {
      self.calls.push(`${method} ${path}`);
      const ok = (data: unknown) => ({ body: { data } });
      const refusal = self.fail[path];
      if (refusal) return { status: refusal.status, body: { data: null, message: refusal.message } };
      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/status") return ok(self.addresses);
      if (path === "/cluster/resources") return ok(self.guests);
      const [, node, rest] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (node && rest === "network") {
        const rows = self.network[node]!;
        const changes = self.changes[node];
        return { body: { data: params.type === "any_bridge" ? [...rows.filter((r) => /bridge$/i.test(r.type)), ...self.vnets] : rows, ...(changes ? { changes } : {}) } };
      }
      const vmid = rest?.match(/^(?:qemu|lxc)\/(\d+)\/config$/)?.[1];
      if (vmid) return ok(self.configs[vmid]);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

const connect = (url: string) => addConnection({ name: "casa", url, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
/** Registers the connection again, through another way. */
const reconnect = (url?: string) => {
  removeConnection("casa", { db });
  if (url) connect(url);
  else addConnection({ name: "casa", local: true }, { db, which: () => true });
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-network-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  connect("https://192.168.1.10");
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

/** Answer of `diff` over the two network files of the node, on a local connection. */
let localDiff = { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: No such file or directory" };

/** `setupvibe proxmox network <argv>`, from the parser to the result. */
async function network(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db,
    isRoot: () => true,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      const { status, body } = server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
      return Response.json(body, { status: status ?? 200 });
    },
    // `pvesh` prints only `data`: what is pending does not come with it.
    run: async (command) => {
      if (command[0] === "diff") return localDiff;
      const [, verb, path, ...rest] = command;
      const params = Object.fromEntries(rest.flatMap((v, i) => (v.startsWith("--") ? [[v.slice(2), rest[i + 1]!]] : [])));
      return { code: 0, stdout: JSON.stringify(server.handle(verb === "get" ? "GET" : "POST", path!, params).body.data), stderr: "" };
    },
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
const names = (r: { data: any }) => r.data.interfaces.map((i: any) => i.name);
const managed = (r: { data: any }, node = "pve1") => r.data.interfaces.filter((i: any) => i.node === node && i.management).map((i: any) => i.name).sort();
const one = (r: { data: any }, name: string) => r.data.interfaces.find((i: any) => i.name === name);

describe("proxmox network list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings every field of each interface of a node", async () => {
    const r = await network("list", "--node", "pve1", "--json");
    expect(r.code).toBe(0);
    expect(names(r)).toEqual(["bond0", "eno1", "eno3", "eno4", "vmbr0", "vmbr0.20", "vmbr1", "vmbr9ovs"]);
    expect(one(r, "vmbr0")).toEqual({
      node: "pve1", name: "vmbr0", type: "bridge", rawType: "bridge", active: true, autostart: true, method: "static", method6: "static",
      cidr: "192.168.1.10/24", gateway: "192.168.1.1", cidr6: "2001:db8::10/64", gateway6: "2001:db8::1",
      ports: ["eno1"], vlanAware: true, members: [], bondMode: null, bondPrimary: null, vlanDevice: null, vlanId: null,
      mtu: 1500, comment: "main bridge", management: true, pending: false, editable: true,
    });
    expect(one(r, "bond0")).toMatchObject({ type: "bond", members: ["eno3", "eno4"], bondMode: "active-backup", bondPrimary: "eno3" });
    expect(one(r, "vmbr0.20")).toMatchObject({ type: "vlan", vlanDevice: "vmbr0", vlanId: 20, autostart: false });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 without --node reads every online node and names the offline ones", async () => {
    const r = await network("list");
    expect(r.data.nodes.map((n: any) => n.node)).toEqual(["pve1", "pve2"]);
    expect(r.data.interfaces.filter((i: any) => i.node === "pve2")).toHaveLength(2);
    expect(r.data.offlineNodes).toEqual(["pve3"]);
    expect(r.text).toMatch(/Offline, not read: pve3/);
    expect(pve.calls.some((c) => c.includes("/nodes/pve3/"))).toBe(false);
  });

  // SPECSFY: AC-001
  test("AC-001 --type shows only that type, and still finds the management interface", async () => {
    const bridges = await network("list", "--node", "pve1", "--type", "bridge");
    expect(names(bridges)).toEqual(["vmbr0", "vmbr1"]);
    expect(managed(bridges)).toEqual(["vmbr0"]);
    expect(managed(await network("list", "--node", "pve1", "--type", "eth"))).toEqual(["eno1"]);
  });

  // SPECSFY: AC-001
  test("AC-001 Open vSwitch and SDN are shown as other and cannot be edited", async () => {
    pve.vnets = [{ iface: "lab", type: "vnet", active: 1 }];
    const r = await network("list", "--node", "pve1", "--type", "other");
    expect(r.data.interfaces.map((i: any) => [i.name, i.type, i.rawType, i.editable])).toEqual([["lab", "other", "vnet", false], ["vmbr9ovs", "other", "OVSBridge", false]]);
  });
});

describe("proxmox network show", () => {
  // SPECSFY: AC-002
  test("AC-002 a bridge shows its values", async () => {
    const r = await network("show", "vmbr0", "--node", "pve1");
    expect(r.code).toBe(0);
    for (const part of ["192.168.1.10/24", "192.168.1.1", "2001:db8::10/64", "eno1", "1500", "main bridge"]) expect(r.text).toContain(part);
    expect(r.text).toMatch(/VLAN aware\s+yes/);
    expect(r.text).toMatch(/On boot\s+yes/);
  });

  // SPECSFY: AC-002
  test("AC-002 a bond shows its members, mode and primary, and the bridge that has it", async () => {
    const r = await network("show", "bond0", "--node", "pve1");
    expect(r.text).toMatch(/Members\s+eno3, eno4/);
    expect(r.text).toMatch(/Mode\s+active-backup/);
    expect(r.text).toMatch(/Primary\s+eno3/);
    expect(r.data.interface.usedBy).toEqual({ guests: [], guestsNotRead: [], parent: "vmbr1", vlans: [] });
  });

  // SPECSFY: AC-002
  test("AC-002 a bridge lists the guests of its node with a card in it, and its VLANs", async () => {
    const r = await network("show", "vmbr1", "--node", "pve1");
    expect(r.data.interface.usedBy.guests).toEqual([{ vmid: 100, name: "web", type: "vm", nic: "net1" }, { vmid: 102, name: "app01", type: "lxc", nic: "net0" }]);
    expect(r.text).toMatch(/100 web/);
    expect((await network("show", "vmbr0", "--node", "pve1")).data.interface.usedBy.vlans).toEqual(["vmbr0.20"]);
  });

  // SPECSFY: AC-002
  test("AC-002 a physical interface says where it is, also by its other name", async () => {
    expect((await network("show", "eno1", "--node", "pve1")).data.interface.usedBy.parent).toBe("vmbr0");
    expect((await network("show", "eno3", "--node", "pve1")).data.interface.usedBy.parent).toBe("bond0");
    pve.network.pve1![0]!.bridge_ports = "enp3s0";
    expect((await network("show", "eno1", "--node", "pve1")).data.interface).toMatchObject({ management: true, usedBy: { parent: "vmbr0" } });
  });

  // SPECSFY: AC-002
  test("AC-002 a guest that cannot be read is named instead of hidden", async () => {
    pve.fail["/nodes/pve1/lxc/102/config"] = { status: 500, message: "broken" };
    const r = await network("show", "vmbr1", "--node", "pve1");
    expect(r.data.interface.usedBy).toMatchObject({ guests: [{ vmid: 100 }], guestsNotRead: [102] });
    expect(r.text).toMatch(/! .*102/);
  });
});

describe("proxmox network: pending changes", () => {
  // SPECSFY: AC-003
  test("AC-003 warns, shows the difference and marks what changed", async () => {
    pve.changes.pve1 = NEW_BRIDGE;
    const r = await network("list", "--node", "pve1");
    expect(r.text).toMatch(/! .*pending/i);
    expect(r.text).toContain("+iface vmbr1 inet static");
    expect(r.text).toContain("network apply --node pve1");
    expect(r.data.nodes[0].pending).toBe(NEW_BRIDGE);
    expect(r.data.interfaces.filter((i: any) => i.pending).map((i: any) => i.name)).toEqual(["vmbr1"]);
  });

  // SPECSFY: AC-003
  test("AC-003 without changes says that the saved configuration is the one in use", async () => {
    const r = await network("list", "--node", "pve1");
    expect(r.text).toMatch(/pve1: no pending changes; the saved configuration is the one in use/i);
    expect(r.data.nodes).toEqual([{ node: "pve1", pending: null, pendingKnown: true, management: ["eno1", "vmbr0"] }]);
  });

  // SPECSFY: AC-003
  test("AC-003 a change far from the name is marked by the values around it", async () => {
    pve.changes.pve1 = "--- a\n+++ b\n@@ -18,4 +18,5 @@\n \tbridge-ports eno1\n \tbridge-stp off\n \tbridge-fd 0\n+#main bridge\n \n";
    expect((await network("list", "--node", "pve1")).data.interfaces.filter((i: any) => i.pending).map((i: any) => i.name)).toEqual(["vmbr0"]);
  });

  // SPECSFY: AC-003
  test("AC-003 a local connection compares the two files of its own node", async () => {
    reconnect();
    localDiff = { code: 1, stdout: NEW_BRIDGE, stderr: "" };
    expect((await network("list", "--node", "pve1")).data.nodes[0]).toMatchObject({ pending: NEW_BRIDGE, pendingKnown: true });
    localDiff = { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: No such file or directory" };
    expect((await network("list", "--node", "pve1")).data.nodes[0]).toMatchObject({ pending: null, pendingKnown: true });
  });

  // SPECSFY: AC-003
  test("AC-003 what cannot be known is never shown as nothing pending", async () => {
    reconnect();
    const other = await network("list", "--node", "pve2");
    expect(other.data.nodes[0]).toMatchObject({ pending: null, pendingKnown: false });
    expect(other.text).toMatch(/! pve2: .*cannot be read/);
    expect(other.text).not.toMatch(/no pending changes/i);
    localDiff = { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: Permission denied" };
    expect((await network("list", "--node", "pve1")).data.nodes[0].pendingKnown).toBe(false);
    localDiff = { code: 2, stdout: "", stderr: "diff: /etc/network/interfaces.new: No such file or directory" };
  });
});

describe("proxmox network: management interface and refusals", () => {
  // SPECSFY: AC-004
  test("AC-004 by address: the interface that has it, with its ports", async () => {
    const r = await network("list", "--node", "pve1");
    expect(managed(r)).toEqual(["eno1", "vmbr0"]);
    expect(r.text).toMatch(/management/i);
  });

  // SPECSFY: AC-004
  test("AC-004 the address of the connection wins over the default gateway, down the whole chain", async () => {
    reconnect("https://10.0.1.1");
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["bond0", "eno3", "eno4", "vmbr1"]);
  });

  // SPECSFY: AC-004
  test("AC-004 by name: the address does not match and the default gateway tells", async () => {
    reconnect("https://pve.casa");
    pve.addresses = [];
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0"]);
    pve.fail["/cluster/status"] = { status: 403, message: "Permission check failed (/, Sys.Audit)" };
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0"]);
  });

  // SPECSFY: AC-004
  test("AC-004 local, and another node of the cluster: the address Proxmox knows, or the gateway", async () => {
    expect(managed(await network("list", "--node", "pve2"), "pve2")).toEqual(["eno1", "vmbr0"]);
    reconnect();
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0"]);
    pve.addresses = [{ type: "node", name: "pve1", ip: "127.0.1.1", local: 1 }];
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0"]);
  });

  // SPECSFY: AC-004
  test("AC-004 a management VLAN takes its device and the ports below, also of a port that is not listed", async () => {
    const [bridge] = pve.network.pve1!;
    Object.assign(bridge!, { cidr: undefined, gateway: undefined, bridge_ports: "eno1.5" });
    Object.assign(pve.network.pve1![6]!, { cidr: "192.168.1.10/24", gateway: "192.168.1.1" });
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0", "vmbr0.20"]);
  });

  // SPECSFY: AC-004
  test("AC-004 says when no management interface was found", async () => {
    reconnect("https://pve.casa");
    pve.addresses = [];
    Object.assign(pve.network.pve1![0]!, { gateway: undefined, gateway6: undefined });
    expect((await network("list", "--node", "pve1")).text).toMatch(/! pve1: the management interface was not identified/);
    pve.network.pve1![0]!.method = "dhcp";
    expect(managed(await network("list", "--node", "pve1"))).toEqual(["eno1", "vmbr0"]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses an unknown node or interface with the ones that exist, an offline node and a wrong type", async () => {
    for (const [argv, message, code] of [
      [["list", "--node", "pve9"], /No node "pve9".*pve1, pve2, pve3/, ExitCode.NOT_FOUND],
      [["show", "vmbr9", "--node", "pve1"], /No interface "vmbr9" on node pve1.*eno1.*vmbr0/, ExitCode.NOT_FOUND],
      [["list", "--node", "pve3"], /pve3 is offline/, ExitCode.NETWORK_OR_API],
      [["list", "--type", "roteador"], /roteador.*eth, bridge, bond, vlan, other/, ExitCode.USAGE],
      [["show", "vmbr0"], /--node.*pve1, pve2, pve3/, ExitCode.USAGE],
    ] as const) {
      const r = await network(...argv);
      expect(r.text).toMatch(message);
      expect(r.code).toBe(code);
    }
    pve.nodes = [pve.nodes[0]!];
    expect((await network("show", "vmbr0")).code).toBe(0);
  });

  // SPECSFY: AC-004
  test("AC-004 a refused token brings the privilege Proxmox names", async () => {
    pve.fail["/nodes/pve1/network"] = { status: 403, message: "Permission check failed (/nodes/pve1, Sys.Audit)" };
    const r = await network("list", "--node", "pve1");
    expect(r.code).toBe(ExitCode.PERMISSION);
    expect(r.text).toContain("Sys.Audit");
  });
});
