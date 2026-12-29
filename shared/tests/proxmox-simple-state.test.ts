/**
 * The one state of a Proxmox server and the VM where SetupVibe runs (spec
 * 0121, lote PE2): the permissions of the token itself say whether zero VMs
 * means "no VM" or "no permission", the fix carries the ID of the token and,
 * when needed, its user, and the VM of this machine is recognised by the MAC
 * of its cards. Shutting it down alone needs its name typed; a batch, a node
 * action and the MCP refuse it. Nothing here reaches the network: a fake
 * server answers, and no power request is sent to this machine.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import type { CliRun } from "../mcp/tools";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { planHaMove, planHaResourceAdd, planHaResourceSet } from "../proxmox/cluster";
import { planBulkAction, planNodeGuests } from "../proxmox/groups-write";
import { planNodePower } from "../proxmox/node";
import { accessOf, grantCommands, readTokenAccess, ROLE_LEAVES_OUT, stateOf } from "../proxmox/permission-state";
import { localMachine, macsOf } from "../proxmox/this-machine";
import { apiTransport, ProxmoxError, type ProxmoxFetch } from "../proxmox/transport";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

type Row = Record<string, any>;

const SECRET = "test-secret-0000";
const MINE = "bc:24:11:aa:bb:01";
const OTHER = "bc:24:11:aa:bb:02";
const FULL = { "/": { "VM.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1, "Sys.Audit": 1, "Datastore.Audit": 1 } };

/** One node, three VMs: 100 is this machine and runs, 101 runs, 102 is off. The token sees what `permissions` says. */
function pve(permissions: Row = FULL, options: { privsep?: number | null; configFails?: boolean; ha?: Row[] } = {}) {
  const guests: Row[] = [
    { vmid: 100, type: "qemu", node: "pve1", name: "painel", status: "running", maxcpu: 2, maxmem: 4e9, mem: 2e9, cpu: 0.1, maxdisk: 32e9, uptime: 3600 },
    { vmid: 101, type: "qemu", node: "pve1", name: "web", status: "running", maxcpu: 2, maxmem: 4e9, mem: 1e9, cpu: 0.2, maxdisk: 32e9, uptime: 7200 },
    { vmid: 102, type: "qemu", node: "pve1", name: "banco", status: "stopped", maxcpu: 2, maxmem: 4e9, maxdisk: 32e9 },
  ];
  const nets: Record<number, string> = { 100: `virtio=${MINE.toUpperCase()},bridge=vmbr0,firewall=1`, 101: `virtio=${OTHER.toUpperCase()},bridge=vmbr0`, 102: "virtio=BC:24:11:AA:BB:03,bridge=vmbr0" };
  const self = {
    calls: [] as Array<{ method: string; path: string; tls: boolean }>,
    sent: () => self.calls.filter((c) => c.method !== "GET"),
    fetch: (async (raw, init) => {
      const url = new URL(raw);
      const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
      const method = init.method ?? "GET";
      self.calls.push({ method, path, tls: !init.tls });
      if (url.hostname.startsWith("old") && !init.tls) throw Object.assign(new Error("certificate has expired"), { code: "CERT_HAS_EXPIRED" });
      const ok = (data: unknown) => Response.json({ data });
      const sees = (privilege: string) => Object.values(permissions).some((p: Row) => p[privilege] !== undefined);
      if (method !== "GET") return ok(`UPID:pve1:0000000A:00000001:676E9A00:qmshutdown:${path.split("/")[4]}:root@pam:`);
      if (path === "/version") return ok({ version: "9.1.2", release: "9.1" });
      if (path === "/access/permissions") return ok(permissions);
      if (path.startsWith("/access/users/")) return options.privsep === null ? Response.json({ data: null, message: "Permission check failed" }, { status: 403 }) : ok({ privsep: options.privsep ?? 1 });
      if (path === "/nodes") return ok(sees("Sys.Audit") ? [{ node: "pve1", status: "online", cpu: 0.1, maxcpu: 12, mem: 8e9, maxmem: 31e9, disk: 20e9, maxdisk: 100e9, uptime: 99 }] : []);
      if (path === "/cluster/resources") {
        if (url.searchParams.get("type") === "vm") return ok(sees("VM.Audit") ? guests : []);
        if (url.searchParams.get("type") === "storage") return ok(sees("Datastore.Audit") ? [{ storage: "local", node: "pve1", plugintype: "dir", content: "iso", disk: 1, maxdisk: 2, status: "available" }] : []);
      }
      if (path === "/cluster/ha/resources") return ok(options.ha ?? []);
      if (path === "/cluster/ha/groups" || path === "/cluster/ha/status/current" || path === "/cluster/options") return ok([]);
      if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", online: 1, local: 1, nodeid: 0 }]);
      if (options.configFails && path.endsWith("/config")) return Response.json({ data: null, message: "timeout reading the configuration" }, { status: 500 });
      const config = path.match(/^\/nodes\/pve1\/qemu\/(\d+)\/config$/);
      if (config) return ok({ name: guests.find((g) => g.vmid === Number(config[1]))?.name, net0: nets[Number(config[1])] });
      const current = path.match(/^\/nodes\/pve1\/qemu\/(\d+)\/status\/current$/);
      if (current) return ok({ status: guests.find((g) => g.vmid === Number(current[1]))?.status, qmpstatus: guests.find((g) => g.vmid === Number(current[1]))?.status });
      if (/\/tasks\/UPID[^/]*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: "OK" });
      return Response.json({ data: null, message: `no route ${path}` }, { status: 500 });
    }) as ProxmoxFetch,
  };
  return self;
}

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE], macs: localMachine.macs };
let home: string;
beforeEach(() => {
  home = mkdtempSync(join(homedir(), ".cache", "tmp", "sv-pve-simple-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  // This machine has the card of VM 100 and a Docker bridge.
  localMachine.macs = () => [MINE, "02:42:ac:11:00:02"];
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  localMachine.macs = saved.macs;
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const transportOf = (server: ReturnType<typeof pve>, tokenId = "painel@pve!setupvibe") => ({
  ...apiTransport({ url: "https://pve.casa:8006", tokenId, secret: SECRET, tlsVerify: true, fetch: server.fetch }),
  origin: { name: "casa", url: "https://pve.casa:8006", only: true, tokenId },
});

/** Runs a `proxmox` command in process, as the CLI does, and returns code, data and text. */
async function cli(server: ReturnType<typeof pve>, argv: string[], options: Record<string, string | boolean> = {}) {
  const deps: ProxmoxDeps = { fetch: server.fetch, sleep: async () => {} };
  let command: Command = createProxmoxCommand(deps);
  const path = argv.filter((word) => !/^\d+$/.test(word));
  for (const name of path) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args: argv.filter((word) => /^\d+$/.test(word)), options, json: false, path: ["proxmox", ...path], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = typeof r.text === "function" ? r.text() : r.text;
    return { code: r.code ?? 0, data: JSON.parse(JSON.stringify(r.data ?? null)), text: text ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: undefined as any, details: e.details as Row, text: e.message };
  }
}

const casa = (tokenId = "painel@pve!setupvibe") => addConnection({ name: "casa", url: "https://pve.casa", tokenId, secret: SECRET }, {});

describe("permission of the token", () => {
  // SPECSFY: SPEC-0121 US-002 FR-001 FR-002 FR-004 FR-008 FR-010 NFR-002 AC-002
  test("AC-002 a token without any permission is 'no-permission', with the commands of the token and of its user", async () => {
    const server = pve({});
    const access = await readTokenAccess(transportOf(server));
    expect(access).toMatchObject({ checked: true, tokenId: "painel@pve!setupvibe", user: "painel@pve", canSeeGuests: false, canCreate: false, userMissing: true });
    expect(stateOf(null, access)).toBe("no-permission");
    expect(grantCommands(access, "PVEAuditor")).toEqual([
      "pveum acl modify / --users painel@pve --roles PVEAuditor",
      "pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAuditor",
    ]);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0121 US-002 FR-004 FR-010 NFR-002 AC-006
  test("AC-006 the root token without privilege separation sees everything: connected, may create and power", async () => {
    const server = pve(FULL, { privsep: 0 });
    const access = await readTokenAccess(transportOf(server, "root@pam!setupvibe"));
    expect(access).toMatchObject({ checked: true, privsep: false, canSeeGuests: true, canSeeNodes: true, canSeeStorage: true, canCreate: true, canPower: true, missing: [], userMissing: false });
    expect(stateOf(null, access)).toBe("connected");
  });

  // SPECSFY: SPEC-0121 US-002 FR-004 FR-010 NFR-002 AC-006
  test("AC-006 a token without separation takes the rights of its user: the fix is the user only", () => {
    const access = accessOf([], { tokenId: "painel@pve!setupvibe", privsep: false });
    expect(stateOf(null, access)).toBe("no-permission");
    expect(grantCommands(access, "PVEAdmin")).toEqual(["pveum acl modify / --users painel@pve --roles PVEAdmin"]);
  });

  // SPECSFY: SPEC-0121 US-002 FR-001 FR-002 FR-004 FR-008 FR-010 NFR-002 AC-002
  test("AC-002 a token that sees one pool only is connected, and zero VMs elsewhere is not a gap", () => {
    const access = accessOf([{ path: "/pool/clientes", privs: ["VM.Audit", "VM.PowerMgmt"] }, { path: "/nodes", privs: ["Sys.Audit"] }, { path: "/storage", privs: ["Datastore.Audit"] }], { tokenId: "ana@pve!painel", privsep: true });
    expect(stateOf(null, access)).toBe("connected");
    expect(access.canCreate).toBe(false);
  });

  // SPECSFY: SPEC-0121 US-002 FR-001 FR-008 NFR-002 AC-011
  test("AC-011 a failed read of the permissions claims nothing and a server that fails is 'unreachable'", () => {
    const unknown = accessOf(null, { tokenId: "painel@pve!setupvibe", privsep: null });
    expect(unknown.checked).toBe(false);
    expect(stateOf(null, unknown)).toBe("connected");
    expect(stateOf(new ProxmoxError("unreachable", "down"), null)).toBe("unreachable");
  });

  // SPECSFY: SPEC-0121 US-002 FR-001 FR-002 FR-004 FR-008 FR-010 NFR-002 AC-002
  test("AC-002 'Ver e gerenciar' says what PVEAdmin leaves out", () => {
    expect(ROLE_LEAVES_OUT).toEqual(["Sys.PowerMgmt", "Sys.Modify", "Realm.Allocate", "Permissions.Modify"]);
  });
});

describe("CLI, API and MCP", () => {
  // SPECSFY: SPEC-0121 US-002 FR-001 FR-004 FR-008 FR-010 FR-011 NFR-002 AC-004
  test("AC-004 connection test says the state, and the API overview brings it with the access and this machine", async () => {
    const server = pve({});
    casa();
    // The name is an argument, not a vmid: the command runs with it directly.
    const { data, text } = await (async () => {
      let command: Command = createProxmoxCommand({ fetch: server.fetch });
      for (const name of ["connection", "test"]) command = command.subcommands!.find((c) => c.name === name)!;
      const r = (await withEdition("linux", () => command.run!({ args: ["casa"], options: {}, json: false, path: ["proxmox", "connection", "test"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
      return { data: r.data as Row, text: typeof r.text === "function" ? r.text() : String(r.text) };
    })();
    expect(data).toMatchObject({ connection: "casa", state: "no-permission", access: { tokenId: "painel@pve!setupvibe", canSeeGuests: false } });
    expect(text).toContain("no permission");
    expect(text).toContain("pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAuditor");
    expect(text).not.toContain(SECRET);
  });

  // SPECSFY: SPEC-0121 US-002 FR-001 FR-004 FR-008 FR-010 FR-011 NFR-002 AC-004
  test("AC-004 the overview has the state, the access, the certificate and marks this machine by its MAC", async () => {
    const server = pve(FULL, { privsep: 0 });
    const fx: ApiFixture = await startApiFixture({ edition: "server" });
    try {
      Object.assign(proxmoxDeps, { fetch: server.fetch, which: () => false });
      addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: SECRET }, { db: fx.db });
      addConnection({ name: "velho", url: "https://old.casa", tokenId: "root@pam!setupvibe", secret: SECRET, insecure: true }, { db: fx.db });
      const reply = await fx.call("GET", "/api/v1/proxmox");
      expect(reply.status, reply.text).toBe(200);
      const [casaView, velho] = reply.json.data.connections;
      expect(casaView).toMatchObject({ state: "connected", access: { checked: true, canCreate: true }, tls: { verify: true, validCertificate: null } });
      expect(casaView.guests.find((g: Row) => g.vmid === 100)).toMatchObject({ thisMachine: true, mac: MINE });
      expect(casaView.guests.find((g: Row) => g.vmid === 101).thisMachine).toBe(false);
      // The certificate of `old` expired: the check off claims nothing more than it is off.
      expect(velho.tls).toEqual({ verify: false, validCertificate: false });
      expect(reply.text).not.toContain(SECRET);
      expect(server.sent()).toEqual([]);
    } finally {
      await fx.stop();
      for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Row)[key];
    }
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-005
  test("AC-005 guests lists 'this machine', and its shutdown needs the name typed; the others do not", async () => {
    const server = pve(FULL, { privsep: 0 });
    casa("root@pam!setupvibe");
    const list = await cli(server, ["guests"]);
    expect(list.data.guests.find((g: Row) => g.vmid === 100)).toMatchObject({ thisMachine: true });
    expect(list.text).toContain("this machine");

    const refused = await cli(server, ["guest", "shutdown", "100"], { yes: true });
    expect(refused.code).toBe(2);
    expect(refused.text).toContain("SetupVibe runs");
    expect(refused.text).toContain("--this-machine painel");
    expect(refused.details).toMatchObject({ reason: "this-machine", option: "--this-machine" });
    const wrong = await cli(server, ["guest", "shutdown", "100"], { yes: true, "this-machine": "web" });
    expect(wrong.code).toBe(2);
    expect(server.sent()).toEqual([]);

    const plan = await cli(server, ["guest", "shutdown", "100"], { "dry-run": true });
    expect(plan.data.plan).toMatchObject({ thisMachine: true });
    expect(plan.text).toContain("this machine");

    const other = await cli(server, ["guest", "reboot", "101"], { yes: true });
    expect(other.code, other.text).toBe(0);
    expect(server.sent().map((c) => c.path)).toEqual(["/nodes/pve1/qemu/101/status/reboot"]);

    const typed = await cli(server, ["guest", "shutdown", "100"], { yes: true, "this-machine": "painel" });
    expect(typed.code, typed.text).toBe(0);
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-005
  test("AC-005 a batch leaves this machine out, and a node stop refuses while it runs there", async () => {
    const server = pve(FULL, { privsep: 0 });
    const transport = transportOf(server, "root@pam!setupvibe");
    const bulk = await planBulkAction(transport, { connection: "casa", action: "shutdown", selector: { vmids: [100, 101] } });
    expect(bulk.targets.map((t) => t.vmid)).toEqual([101]);
    expect(bulk.excluded.find((e) => e.vmid === 100)).toMatchObject({ reason: "this-machine" });
    const start = await planBulkAction(transport, { connection: "casa", action: "start", selector: { vmids: [100, 102] } });
    expect(start.excluded.find((e) => e.vmid === 100)?.reason).toBe("already-in-state");
    await expect(planNodeGuests(transport, { connection: "casa", node: "pve1", action: "stop" })).rejects.toMatchObject({ details: { reason: "this-machine" } });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-009
  test("AC-009 when the configuration cannot be read, nothing that takes a running VM down goes on", async () => {
    const server = pve(FULL, { privsep: 0, configFails: true });
    casa("root@pam!setupvibe");
    const refused = await cli(server, ["guest", "shutdown", "100"], { yes: true });
    expect(refused.code, refused.text).not.toBe(0);
    const transport = transportOf(server, "root@pam!setupvibe");
    const bulk = await planBulkAction(transport, { connection: "casa", action: "shutdown", selector: { vmids: [100, 101] } });
    expect(bulk.targets).toEqual([]);
    expect(bulk.excluded.map((e) => e.reason)).toEqual(["unreachable", "unreachable"]);
    await expect(planNodeGuests(transport, { connection: "casa", node: "pve1", action: "stop" })).rejects.toBeInstanceOf(Error);
    await expect(planNodePower(transport, { connection: "casa", node: "pve1", action: "shutdown" })).rejects.toBeInstanceOf(Error);
    // The list still opens: there the mark is only information.
    expect((await cli(server, ["guests"])).code).toBe(0);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-009
  test("AC-009 the power of its node and the high availability never take this machine down", async () => {
    const ha = [{ sid: "vm:100", state: "started", type: "vm" }, { sid: "vm:101", state: "started", type: "vm" }];
    const server = pve(FULL, { privsep: 0, ha });
    const transport = transportOf(server, "root@pam!setupvibe");
    const mine = { details: { reason: "this-machine", vmid: 100 } };
    for (const action of ["reboot", "shutdown"] as const) await expect(planNodePower(transport, { connection: "casa", node: "pve1", action })).rejects.toMatchObject(mine);
    for (const state of ["stopped", "disabled"]) await expect(planHaResourceSet(transport, { connection: "casa", vmid: 100, state } as never)).rejects.toMatchObject(mine);
    await expect(planHaMove(transport, { connection: "casa", vmid: 100, action: "relocate", target: "pve2" })).rejects.toBeInstanceOf(Error);
    expect((await planHaResourceSet(transport, { connection: "casa", vmid: 101, state: "stopped" } as never)).params.state).toBe("stopped");
    expect((await planHaResourceSet(transport, { connection: "casa", vmid: 100, comment: "painel" } as never)).params.comment).toBe("painel");
    const free = transportOf(pve(FULL, { privsep: 0 }), "root@pam!setupvibe");
    await expect(planHaResourceAdd(free, { connection: "casa", vmid: 100, state: "stopped" } as never)).rejects.toMatchObject(mine);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-005
  test("AC-005 the MCP refuses a power action on this machine and lists it marked", async () => {
    const server = pve(FULL, { privsep: 0 });
    casa("root@pam!setupvibe");
    const runCli = async (argv: string[]): Promise<CliRun> => {
      const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ fetch: server.fetch, sleep: async () => {} })] } as Command;
      try {
        const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
          const { command, args, options, path } = parse(root, argv.slice(1));
          return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
        })) as Result;
        const copy = JSON.parse(JSON.stringify(data ?? null));
        return { exitCode: code, envelope: code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data: copy } : { ok: true, data: copy } };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
      }
    };
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ defaultEdition: "linux", runCli }).server.connect(far);
    const client = new Client({ name: "sv-test", version: "1.0.0" });
    await client.connect(near);
    try {
      type Reply = { structuredContent?: Row; isError?: boolean; content: Array<{ text: string }> };
      const listed = (await client.callTool({ name: "proxmox_guests", arguments: { connection: "casa" } })) as unknown as Reply;
      expect(listed.structuredContent!.data.guests.find((g: Row) => g.vmid === 100).thisMachine).toBe(true);
      const refused = (await client.callTool({ name: "proxmox_guest_action", arguments: { connection: "casa", vmid: 100, action: "shutdown", dry_run: false, confirm: true } })) as unknown as Reply;
      expect(refused.isError).toBe(true);
      expect(refused.content[0]!.text).toContain("SetupVibe runs");
      expect(server.sent()).toEqual([]);
    } finally {
      await client.close();
    }
  });

  test("macsOf reads every card of a VM and of a container, in lower case", () => {
    expect(macsOf({ net0: "virtio=BC:24:11:AA:BB:01,bridge=vmbr0", net1: "name=eth0,hwaddr=BC:24:11:AA:BB:09,bridge=vmbr1", scsi0: "local:vm-100-disk-0" })).toEqual(["bc:24:11:aa:bb:01", "bc:24:11:aa:bb:09"]);
  });
});
