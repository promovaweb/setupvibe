/**
 * Proxmox reads: nodes, guests, guest detail, storage and the choice of the
 * connection (spec 0090, AC-008 to AC-012).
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
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { listGuests, listNodes } from "../proxmox/resources";
import type { ProxmoxTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const GIB = 1024 ** 3;
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-res-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const NODES = [
  { node: "pve2", status: "offline", type: "node" },
  { node: "pve1", status: "online", type: "node", cpu: 0.125, maxcpu: 16, mem: 8 * GIB, maxmem: 64 * GIB, disk: 20 * GIB, maxdisk: 100 * GIB, uptime: 90_000 },
];
const VMS = [
  { id: "lxc/200", vmid: 200, type: "lxc", node: "pve1", name: "db", status: "stopped", cpu: 0, maxcpu: 2, mem: 0, maxmem: 2 * GIB, disk: 0, maxdisk: 8 * GIB, uptime: 0, template: 0 },
  { id: "qemu/100", vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running", cpu: 0.05, maxcpu: 4, mem: 3 * GIB, maxmem: 4 * GIB, disk: 0, maxdisk: 32 * GIB, uptime: 7200, tags: "prod;web", template: 0 },
  { id: "qemu/300", vmid: 300, type: "qemu", node: "pve2", name: "far", status: "running", template: 1 },
];
const STORAGE = [
  { id: "storage/pve1/local", storage: "local", node: "pve1", type: "storage", plugintype: "dir", content: "iso,backup", disk: 40 * GIB, maxdisk: 100 * GIB, shared: 0, status: "available" },
  { id: "storage/pve2/nas", storage: "nas", node: "pve2", type: "storage", plugintype: "nfs", content: "images", shared: 1, status: "unknown" },
];
const ROUTES: Record<string, unknown> = {
  "/nodes": NODES,
  "/cluster/resources vm": VMS,
  "/cluster/resources storage": STORAGE,
  "/nodes/pve1/qemu/100/status/current": { status: "running", qmpstatus: "running", cpu: 0.05, cpus: 4, mem: 3 * GIB, maxmem: 4 * GIB, maxdisk: 32 * GIB, uptime: 7200 },
  "/nodes/pve1/qemu/100/config": { name: "web", cores: 2, sockets: 2, memory: "4096", ostype: "l26", onboot: 1, scsi0: "local-lvm:vm-100-disk-0,iothread=1,size=32G", ide2: "local:iso/debian.iso,media=cdrom,size=600M", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0,firewall=1,tag=20", scsihw: "virtio-scsi-single", cipassword: "**********" },
  "/nodes/pve1/lxc/200/status/current": { status: "stopped", cpus: 2, mem: 0, maxmem: 2 * GIB, uptime: 0 },
  "/nodes/pve1/lxc/200/config": { hostname: "db", cores: 2, memory: 2048, ostype: "debian", rootfs: "local-lvm:vm-200-disk-0,size=8G", mp0: "/srv/data,mp=/data", net0: "name=eth0,bridge=vmbr0,hwaddr=BC:24:11:00:00:02,ip=dhcp,type=veth" },
};

const urls: string[] = [];
const fetch = async (raw: string) => {
  const url = new URL(raw);
  urls.push(url.host);
  const key = url.pathname.replace("/api2/json", "") + (url.searchParams.has("type") ? ` ${url.searchParams.get("type")}` : "");
  return key in ROUTES ? Response.json({ data: ROUTES[key] }) : Response.json({ data: null, message: `no route ${key}` }, { status: 500 });
};
const transport = (routes = ROUTES): ProxmoxTransport => ({
  update: async () => {},
  async request<T>(_method: "GET" | "POST", path: string, params?: Record<string, unknown>) {
    const value = routes[`${path}${params?.type ? ` ${params.type}` : ""}`];
    if (value instanceof Error) throw value;
    return value as T;
  },
});

async function run(path: string, args: string[] = [], options: Record<string, string | boolean> = {}) {
  let command: Command = createProxmoxCommand({ db, fetch });
  for (const name of path.split(" ")) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json: false, path: ["proxmox", ...path.split(" ")], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: undefined as any, text: e.message };
  }
}
const add = (name: string) => addConnection({ name, url: `https://${name}.test`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });

describe("proxmox reads", () => {
  // SPECSFY: AC-008
  test("AC-008 lists the nodes with usage, and an offline node without numbers", async () => {
    add("casa");
    const { code, data, text } = await run("nodes");
    expect(code).toBe(0);
    expect(data).toEqual({ connection: "casa", nodes: [
      { name: "pve1", status: "online", cpu: 0.125, cores: 16, memUsedBytes: 8 * GIB, memTotalBytes: 64 * GIB, diskUsedBytes: 20 * GIB, diskTotalBytes: 100 * GIB, uptimeSeconds: 90_000, console: { url: "https://casa.test:8006/?console=shell&xtermjs=1&node=pve1", command: "setupvibe proxmox node console pve1", online: true } },
      { name: "pve2", status: "offline", cpu: null, cores: null, memUsedBytes: null, memTotalBytes: null, diskUsedBytes: null, diskTotalBytes: null, uptimeSeconds: null, console: { url: "https://casa.test:8006/?console=shell&xtermjs=1&node=pve2", command: "setupvibe proxmox node console pve2", online: false } },
    ] });
    expect(text).toContain("12.5%");
    expect(text).toContain("8.0 GB / 64 GB");
    expect(text.split("\n").find((l) => l.startsWith("pve2"))).toMatch(/^pve2\s+offline\s+-\s+-\s+-\s+-$/);
  });

  // SPECSFY: AC-008
  test("AC-008 accepts numbers sent as text and refuses a response in another format", async () => {
    expect((await listNodes(transport({ "/nodes": [{ node: "pve1", status: "online", maxcpu: "8", cpu: "1.5e-02" }] })))[0]).toMatchObject({ cores: 8, cpu: 0.015 });
    expect(await listNodes(transport({ "/nodes": { nodes: 1 } })).catch((e) => e)).toMatchObject({ name: "ProxmoxError", kind: "unexpected-response" });
  });

  // SPECSFY: AC-009
  test("AC-009 lists VMs and containers with every column", async () => {
    add("casa");
    const { data, text } = await run("guests");
    expect(data.guests.map((g: { vmid: number }) => g.vmid)).toEqual([100, 200, 300]);
    expect(data.guests[0]).toEqual({ vmid: 100, name: "web", type: "vm", node: "pve1", status: "running", cpu: 0.05, cores: 4, memUsedBytes: 3 * GIB, memTotalBytes: 4 * GIB, diskUsedBytes: 0, diskTotalBytes: 32 * GIB, uptimeSeconds: 7200, tags: ["prod", "web"], template: false, thisMachine: false, mac: null });
    expect(data.guests[1]).toMatchObject({ vmid: 200, name: "db", type: "lxc", status: "stopped" });
    expect(text).toContain("web");
    expect(text).toContain("db");
  });

  // SPECSFY: AC-009
  test("AC-009 filters by type, status and node and refuses unknown values", async () => {
    add("casa");
    expect((await run("guests", [], { type: "lxc", status: "stopped" })).data.guests.map((g: { vmid: number }) => g.vmid)).toEqual([200]);
    expect((await run("guests", [], { node: "pve2" })).data.guests.map((g: { vmid: number }) => g.vmid)).toEqual([300]);
    expect((await run("guests", [], { type: "qemu" })).code).toBe(ExitCode.USAGE);
    expect((await run("guests", [], { status: "on" })).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: AC-009
  test("AC-009 a guest of an offline node is unknown, and paused and hibernated VMs keep their state", async () => {
    const guests = await listGuests(transport({ "/nodes": NODES, "/cluster/resources vm": [...VMS,
      { vmid: 101, type: "qemu", node: "pve1", status: "paused" }, { vmid: 102, type: "qemu", node: "pve1", status: "stopped", lock: "suspended" }, { vmid: 103, type: "qemu", node: "pve1" }] }));
    const status = Object.fromEntries(guests.map((g) => [g.vmid, g.status]));
    expect(status).toEqual({ 100: "running", 101: "paused", 102: "suspended", 103: "unknown", 200: "stopped", 300: "unknown" });
    expect(guests.find((g) => g.vmid === 300)).toMatchObject({ template: true, cpu: null, name: "far" });
  });

  // SPECSFY: AC-010
  test("AC-010 shows a VM with cores, memory, disks, networks, system and uptime", async () => {
    add("casa");
    const { data, text } = await run("guest show", ["100"]);
    expect(data.guest).toMatchObject({ vmid: 100, type: "vm", node: "pve1", status: "running", cores: 4, memTotalBytes: 4 * GIB, os: "l26", uptimeSeconds: 7200, onBoot: true });
    expect(data.guest.disks).toEqual([
      { id: "ide2", source: "local:iso/debian.iso", storage: "local", sizeBytes: 600 * 1024 ** 2, cdrom: true, mountPoint: null },
      { id: "scsi0", source: "local-lvm:vm-100-disk-0", storage: "local-lvm", sizeBytes: 32 * GIB, cdrom: false, mountPoint: null },
    ]);
    expect(data.guest.bootDisk).toBe("scsi0");
    expect(data.guest.networks).toEqual([{ id: "net0", name: null, model: "virtio", mac: "BC:24:11:00:00:01", bridge: "vmbr0", vlan: 20, firewall: true, ip: null, gateway: null, ip6: null }]);
    for (const part of ["web", "running", "pve1", "scsi0", "net0", "vmbr0", "l26", "2 h"]) expect(text).toContain(part);
    expect(JSON.stringify(data)).not.toContain("cipassword");
  });

  // SPECSFY: AC-010
  test("AC-010 shows a container with its root disk, mount point and address", async () => {
    add("casa");
    const { data } = await run("guest show", ["200"]);
    expect(data.guest).toMatchObject({ type: "lxc", name: "db", cores: 2, os: "debian", status: "stopped", onBoot: false });
    expect(data.guest.disks).toEqual([
      { id: "mp0", source: "/srv/data", storage: null, sizeBytes: null, cdrom: false, mountPoint: "/data" },
      { id: "rootfs", source: "local-lvm:vm-200-disk-0", storage: "local-lvm", sizeBytes: 8 * GIB, cdrom: false, mountPoint: "/" },
    ]);
    expect(data.guest.bootDisk).toBeNull();
    expect(data.guest.networks).toEqual([{ id: "net0", name: "eth0", model: "veth", mac: "BC:24:11:00:00:02", bridge: "vmbr0", vlan: null, firewall: false, ip: "dhcp", gateway: null, ip6: null }]);
  });

  // SPECSFY: AC-010
  test("AC-010 an unknown vmid and an invalid one fail with their own message", async () => {
    add("casa");
    const missing = await run("guest show", ["999"]);
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain('No VM or container 999 on connection "casa"');
    expect((await run("guest show", ["web"])).code).toBe(ExitCode.USAGE);
    expect((await run("guest show", ["300"])).text).toContain("pve2");
  });

  // SPECSFY: AC-011
  test("AC-011 lists the storage of each node with type, content, usage and state", async () => {
    add("casa");
    const { data, text } = await run("storage");
    expect(data.storage).toEqual([
      { name: "local", node: "pve1", type: "dir", content: ["backup", "iso"], usedBytes: 40 * GIB, totalBytes: 100 * GIB, active: true, shared: false },
      { name: "nas", node: "pve2", type: "nfs", content: ["images"], usedBytes: null, totalBytes: null, active: false, shared: true },
    ]);
    expect(text).toContain("40 GB / 100 GB");
  });

  // SPECSFY: AC-011
  test("AC-011 filters the storage by node", async () => {
    add("casa");
    expect((await run("storage", [], { node: "pve2" })).data.storage.map((s: { name: string }) => s.name)).toEqual(["nas"]);
  });

  // SPECSFY: AC-011
  test("AC-011 an empty list says there is nothing to show", async () => {
    add("casa");
    expect((await run("storage", [], { node: "none" })).text).toBe("Nothing to show.");
  });

  // SPECSFY: AC-012
  test("AC-012 uses the only connection without --connection", async () => {
    add("casa");
    expect((await run("nodes")).data.connection).toBe("casa");
  });

  // SPECSFY: AC-012
  test("AC-012 with several connections it asks for one and lists them", async () => {
    add("casa");
    add("escritorio");
    const refused = await run("nodes");
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/--connection.*casa, escritorio/);
    urls.length = 0;
    expect((await run("nodes", [], { connection: "escritorio" })).data.connection).toBe("escritorio");
    expect(urls).toEqual(["escritorio.test:8006"]);
    expect((await run("nodes", [], { connection: "outra" })).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-012
  test("AC-012 without connections it points to connection add", async () => {
    for (const path of ["nodes", "guests", "storage"]) {
      const refused = await run(path);
      expect(refused.code).toBe(ExitCode.NOT_FOUND);
      expect(refused.text).toContain("proxmox connection add");
    }
    expect((await run("connection list")).text).toContain("proxmox connection add");
  });
});
