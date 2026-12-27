/**
 * HTTP API of the network of a Proxmox node: the two reads, the five
 * operations, the OpenAPI document and the refusals, with the protection of the
 * management interface (spec 0099, AC-012 to AC-014).
 */
import "../../main.ts";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["network apply", "network create", "network remove", "network revert", "network set"];
const ROUTE = "/api/v1/proxmox/casa/network";
const NET = "/nodes/pve1/network";
const UPID = "UPID:pve1:0001:0002:0003:srvreload:networking:root@pam:";

const diff = (...lines: string[]) => ["--- /etc/network/interfaces\t2026-12-20", "+++ /etc/network/interfaces.new\t2026-12-26", ...lines, ""].join("\n");
const NEW_BRIDGE = diff("@@ -20,3 +20,8 @@", " \tbridge-stp off", " \tbridge-fd 0", " ", "+auto vmbr1", "+iface vmbr1 inet static", "+\taddress 10.0.1.1/24", "+\tbridge-ports none", "+");
const MANAGEMENT_CHANGE = diff("@@ -10,7 +10,7 @@", " auto vmbr0", " iface vmbr0 inet static", "-\taddress 192.168.1.10/24", "+\taddress 192.168.1.99/24", " \tgateway 192.168.1.1");

const digest = (difference: string) => createHash("sha256").update(difference).digest("hex");

const NETWORK = [
  { iface: "eno1", type: "eth", active: 1, method: "manual" },
  { iface: "eno2", type: "eth", method: "manual" },
  { iface: "eno3", type: "eth", method: "manual" },
  { iface: "eno4", type: "eth", method: "manual" },
  { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "192.168.1.10/24", gateway: "192.168.1.1", bridge_ports: "eno1" },
  { iface: "vmbr1", type: "bridge", active: 1, autostart: 1, method: "static", method6: "static", cidr: "10.0.1.1/24", cidr6: "fd00::1/64", bridge_ports: "eno4", mtu: "9000", comments: "lab\n" },
  { iface: "vmbr0.20", type: "vlan", active: 1, method: "manual", "vlan-raw-device": "vmbr0", "vlan-id": "20" },
];

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: Array<{ line: string; params: Record<string, string> }>;
let nodes: Array<{ node: string; status: string }>;
/** What waits on the node. */
let changes: string | undefined;
/** Status of every answer of the server, or `down`. */
let failure: number | "down" | undefined;
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));

const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") {
    if (path === NET && init.method !== "POST") {
      changes = undefined;
      return ok(init.method === "PUT" ? UPID : null);
    }
    changes = NEW_BRIDGE;
    return ok(null);
  }
  if (path === "/nodes") return ok(nodes);
  if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "192.168.1.10", local: 1 }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
  if (path === "/nodes/pve1/qemu/100/config") return ok({ net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0" });
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  if (path === NET) return Response.json({ data: params.type === "any_bridge" ? [] : NETWORK, ...(changes === undefined ? {} : { changes }) });
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
const body = (action: string, args: string[], options: Record<string, unknown>) => ({ command: ["proxmox", "network", action], args, options });
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { ...body(action, args, options), ...extra }, ...(auth ? { auth } : {}) });
const read = (path = "", auth?: "none") => fx.call("GET", `${ROUTE}${path}`, auth ? { auth } : {});

/** Plans and runs an operation, and returns it when it ends. */
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect(planned.json.data?.status, planned.text).toBe("planned");
  const run = await operate(action, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  nodes = [{ node: "pve1", status: "online" }];
  changes = undefined;
  failure = undefined;
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 the read brings the interfaces, what is pending and the management interface, as the command does", async () => {
    await start();
    changes = NEW_BRIDGE;
    const reply = await read("?node=pve1");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toMatchObject({ connection: "casa", nodes: [{ node: "pve1", pending: NEW_BRIDGE, pendingKnown: true, management: ["eno1", "vmbr0"] }], offlineNodes: [] });
    const { interfaces } = reply.json.data;
    expect(interfaces).toHaveLength(NETWORK.length);
    expect(interfaces.find((i: { name: string }) => i.name === "vmbr0")).toMatchObject({ type: "bridge", cidr: "192.168.1.10/24", ports: ["eno1"], management: true, pending: false });
    expect(interfaces.find((i: { name: string }) => i.name === "vmbr1")).toMatchObject({ management: false, pending: true, mtu: 9000, comment: "lab" });
    expect(reply.json.data).toEqual((await runCommand(["proxmox", "network", "list", "--node", "pve1"])).data);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 without a node it reads the ones online, and the type filters the interfaces but not the state", async () => {
    await start();
    nodes.push({ node: "pve2", status: "offline" });
    const reply = await read("?type=bridge");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data.interfaces.map((i: { name: string }) => i.name)).toEqual(["vmbr0", "vmbr1"]);
    expect(reply.json.data).toMatchObject({ nodes: [{ node: "pve1", pending: null, pendingKnown: true, management: ["eno1", "vmbr0"] }], offlineNodes: ["pve2"] });
  });

  // SPECSFY: AC-012
  test("AC-012 one interface comes with what uses it, also without the node when there is only one", async () => {
    await start();
    for (const query of ["?node=pve1", ""]) {
      const reply = await read(`/vmbr0${query}`);
      expect(reply.status, reply.text).toBe(200);
      expect(reply.json.data).toMatchObject({ connection: "casa", interface: { node: "pve1", name: "vmbr0", management: true, usedBy: { guests: [{ vmid: 100, name: "web", type: "vm", nic: "net0" }], guestsNotRead: [], parent: null, vlans: ["vmbr0.20"] } } });
      expect(reply.json.data).toEqual((await runCommand(["proxmox", "network", "show", "vmbr0"])).data);
    }
    expect((await read("/vmbr0.20")).json.data.interface).toMatchObject({ name: "vmbr0.20", vlanDevice: "vmbr0", vlanId: 20 });
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the two routes, their parameters, every field and the operations", async () => {
    await start();
    changes = NEW_BRIDGE;
    const list = (await read()).json.data;
    const detail = (await read("/vmbr0")).json.data;
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const all = paths["/api/v1/proxmox/{connection}/network"].get;
      const one = paths["/api/v1/proxmox/{connection}/network/{iface}"].get;
      const parameter = (route: any, name: string) => route.parameters.find((p: { name: string }) => p.name === name);
      expect(parameter(all, "type").schema.enum).toEqual(["eth", "bridge", "bond", "vlan", "other"]);
      expect([parameter(all, "node").required, parameter(all, "type").required, parameter(one, "node").required, parameter(one, "iface").required]).toEqual([false, false, false, true]);
      const data = (route: any) => route.responses["200"].content["application/json"].schema.properties.data.properties;
      const fields = data(all).interfaces.items.properties;
      expect(Object.keys(fields).sort()).toEqual(Object.keys(list.interfaces[0]).sort());
      expect(Object.keys(data(all).nodes.items.properties).sort()).toEqual(Object.keys(list.nodes[0]).sort());
      expect(Object.keys(data(one).interface.properties).sort()).toEqual(Object.keys(detail.interface).sort());
      expect(Object.keys(data(one).interface.properties.usedBy.properties).sort()).toEqual(Object.keys(detail.interface.usedBy).sort());
      for (const [name, field] of [...Object.entries(fields), ...Object.entries(data(all).nodes.items.properties), ...Object.entries(data(one).interface.properties.usedBy.properties)] as Array<[string, { description?: string }]>) expect(field.description, name).toBeTruthy();
      for (const route of [all, one]) {
        expect(route.summary.length).toBeLessThanOrEqual(80);
        expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
      }
      for (const command of OPERATIONS) expect(all.description, command).toContain(`proxmox ${command}`);
      for (const text of ["allow-management", "expect", "pendingDigest"]) expect(all.description).toContain(text);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("proxmox")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the five writes, each one with a real plan, and neither read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "network");
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    await start();
    for (const action of ["list", "show"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each command answers 201 with its plan and writes nothing", async () => {
    await start("server", realCommand);
    changes = NEW_BRIDGE;
    for (const [action, args, options, plan, step] of [
      ["create", [], { node: "pve1", type: "bridge", name: "vmbr2", ports: "eno2" }, { name: "vmbr2", method: "POST", params: { iface: "vmbr2", bridge_ports: "eno2" } }, "pending until `proxmox network apply`"],
      ["set", ["vmbr1"], { comment: "x" }, { name: "vmbr1", changes: [{ field: "comment", current: "lab", next: "x" }] }, "pending until `proxmox network apply`"],
      ["remove", ["vmbr1"], {}, { name: "vmbr1", method: "DELETE" }, "pending until `proxmox network apply`"],
      ["apply", [], { node: "pve1" }, { pending: NEW_BRIDGE, touchesManagement: false, warning: "The network of node pve1 is reloaded." }, "Apply"],
      ["revert", [], {}, { pending: NEW_BRIDGE, method: "DELETE" }, "Discard"],
    ] as const) {
      const reply = await operate(action, [...args], options, { dry_run: true });
      expect([reply.status, reply.json.data?.status], `${action} ${reply.text}`).toEqual([201, "planned"]);
      expect(reply.json.data.plan.data, action).toMatchObject({ dryRun: true, plan });
      expect(reply.json.data.plan.data.steps[0].description, action).toContain(step);
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 creating, changing and removing only save the change; applying and discarding are other operations", async () => {
    await start("server", realCommand);
    for (const [action, args, options, line] of [
      ["create", [], { type: "bond", name: "bond0", members: ["eno2", "eno3"] }, `POST ${NET}`],
      ["set", ["vmbr1"], { mtu: 1500 }, `PUT ${NET}/vmbr1`],
      ["remove", ["vmbr1"], {}, `DELETE ${NET}/vmbr1`],
    ] as const) {
      requests = [];
      const done = await execute(action, [...args], options);
      expect(done.status, JSON.stringify(done.result)).toBe("succeeded");
      expect(done.result.data, action).toMatchObject({ changed: true, pending: true, applyCommand: expect.stringContaining("proxmox network apply --node pve1") });
      expect(writes().map((w) => w.line), action).toEqual([line]);
    }
    requests = [];
    const applied = await execute("apply");
    expect(applied.result.data, JSON.stringify(applied)).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK", network: { pending: null } });
    changes = NEW_BRIDGE;
    expect((await execute("revert")).result.data).toMatchObject({ changed: true });
    expect(writes().map((w) => w.line)).toEqual([`PUT ${NET}`, `DELETE ${NET}`]);
  });

  // SPECSFY: AC-013
  test("AC-013 the options reach the command, with --yes, and the lists go with commas", async () => {
    await start();
    for (const [action, args, options, argv] of [
      ["create", [], { node: "pve1", type: "bridge", name: "vmbr2", ports: ["eno2", "eno3"], "vlan-aware": true, "no-autostart": true }, ["--name", "vmbr2", "--no-autostart", "--node", "pve1", "--ports", "eno2,eno3", "--type", "bridge", "--vlan-aware"]],
      ["create", [], { type: "bond", name: "bond0", members: "eno2,eno3", "bond-mode": "active-backup", "bond-primary": "eno2" }, ["--bond-mode", "active-backup", "--bond-primary", "eno2", "--members", "eno2,eno3", "--name", "bond0", "--type", "bond"]],
      ["set", ["vmbr0"], { ports: ["eno1"], "allow-management": true, comment: "-x" }, ["--allow-management", "--comment=-x", "--ports", "eno1"]],
      ["remove", ["vmbr0.20"], { connection: "casa" }, ["--connection", "casa"]],
      ["apply", [], { node: "pve1", "allow-management": true }, ["--allow-management", "--node", "pve1"]],
      ["revert", [], {}, []],
      ["revert", [], { expect: digest(NEW_BRIDGE) }, ["--expect", digest(NEW_BRIDGE)]],
    ] as const) {
      await execute(action, [...args], options);
      expect(fx.exec.realRuns().at(-1)!.argv.slice(2), action).toEqual(["network", action, ...args, ...argv, "--yes", "--json"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 removing the management interface or a part of it is refused, also with allow-management", async () => {
    await start("server", realCommand);
    for (const [name, options] of [["vmbr0", {}], ["vmbr0", { "allow-management": true }], ["vmbr0", { node: "pve1", "allow-management": true }]] as const) {
      const reply = await operate("remove", [name], options, { dry_run: true });
      expect([reply.status, reply.json.data?.status, reply.json.data?.plan], reply.text).toEqual([201, "failed", null]);
      expect(reply.json.data.result.error).toMatchObject({ code: ExitCode.USAGE, message: "vmbr0 is not removed: node pve1 is reached through it." });
      const run = await operate("remove", [name], options, { confirm: true, plan_id: reply.json.data.id });
      expect([run.status, run.json.error.code]).toEqual([409, "plan_mismatch"]);
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 changing or applying what touches the management interface fails without allow-management, and nothing is sent", async () => {
    await start("server", realCommand);
    changes = MANAGEMENT_CHANGE;
    for (const [action, args, options] of [["set", ["vmbr0"], { comment: "x" }], ["set", ["eno1"], { mtu: 1500 }], ["apply", [], {}]] as const) {
      const planned = await operate(action, [...args], options, { dry_run: true });
      expect(planned.json.data.plan.data.plan, action).toMatchObject({ touchesManagement: true, warning: expect.stringContaining("--allow-management") });
      const failed = await execute(action, [...args], options);
      expect([failed.status, failed.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(failed.result.error.message, action).toContain("--allow-management");
    }
    expect(writes()).toEqual([]);
    expect((await execute("apply", [], { "allow-management": true })).status).toBe("succeeded");
    expect(writes().map((w) => w.line)).toEqual([`PUT ${NET}`]);
  });
});

describe("lock of the difference", () => {
  // SPECSFY: AC-013
  test("AC-013 the plan brings the digest, and expect lets the same difference through", async () => {
    await start("server", realCommand);
    for (const [action, line] of [["apply", `PUT ${NET}`], ["revert", `DELETE ${NET}`]] as const) {
      requests = [];
      changes = NEW_BRIDGE;
      const { pendingDigest } = (await operate(action, [], {}, { dry_run: true })).json.data.plan.data.plan;
      expect(pendingDigest).toBe(digest(NEW_BRIDGE));
      expect((await execute(action, [], { expect: pendingDigest })).status, action).toBe("succeeded");
      expect(writes().map((w) => w.line)).toEqual([line]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 with expect, a difference that changed since the plan ends the run as failed, and nothing is sent", async () => {
    await start("server", realCommand);
    for (const action of ["apply", "revert"]) {
      changes = MANAGEMENT_CHANGE;
      const failed = await execute(action, [], { expect: digest(NEW_BRIDGE), ...(action === "apply" ? { "allow-management": true } : {}) });
      expect([failed.status, failed.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(failed.result.error.message).toContain("changed since the plan");
    }
    expect(writes()).toEqual([]);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    for (const reply of [await read("", "none"), await read("/vmbr0", "none"), await operate("apply", [], {}, {}, "none")]) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 a connection, node or interface that does not exist is 404, with the ones that do", async () => {
    await start();
    for (const [path, code, text] of [
      ["?node=pve9", "not_found", "Existing: pve1"], ["/vmbr0?node=pve9", "not_found", "Existing: pve1"], ["/vmbr9", "not_found", "Existing: eno1, eno2, eno3, eno4, vmbr0, vmbr0.20, vmbr1"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, code]);
      expect(reply.json.error.message, path).toContain(text);
    }
    for (const path of ["", "/vmbr0"]) {
      const reply = await fx.call("GET", `/api/v1/proxmox/sumiu/network${path}`);
      expect([reply.status, reply.json.error.code]).toEqual([404, "connection_not_found"]);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 an invalid type, and one interface without the node when there are several, are 400 invalid_argument", async () => {
    await start();
    const type = await read("?type=wifi");
    expect([type.status, type.json.error?.code, type.json.error?.details.field], type.text).toEqual([400, "invalid_argument", "type"]);
    expect(type.json.error.message).toContain("eth, bridge, bond, vlan, other");
    expect(requests).toEqual([]);
    nodes.push({ node: "pve2", status: "online" });
    const node = await read("/vmbr0");
    expect([node.status, node.json.error?.code, node.json.error?.details.field], node.text).toEqual([400, "invalid_argument", "node"]);
    expect(node.json.error.message).toContain("pve1, pve2");
  });

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403", async () => {
    await start();
    for (const path of ["", "/vmbr0"]) {
      failure = "down";
      const down = await read(path);
      expect([down.status, down.json.error?.code], down.text).toEqual([502, "unreachable"]);
      failure = 403;
      expect((await read(path)).status).toBe(403);
    }
    failure = undefined;
    nodes = [{ node: "pve1", status: "offline" }];
    const offline = await read("?node=pve1");
    expect([offline.status, offline.json.error?.code]).toEqual([502, "unreachable"]);
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400, and so is an argument", async () => {
    await start();
    for (const [action, args, options, option] of [
      ["create", [], { type: "bridge", name: "vmbr2", "allow-management": true }, "--allow-management"], ["create", [], { type: "bridge", name: "vmbr2", autostart: true }, "--autostart"],
      ["set", ["vmbr1"], { type: "bridge" }, "--type"], ["remove", ["vmbr1"], { comment: "x" }, "--comment"], ["set", ["vmbr1"], { expect: digest(NEW_BRIDGE) }, "--expect"], ["apply", [], { force: true }, "--force"], ["revert", [], { "allow-management": true }, "--allow-management"],
    ] as const) {
      const reply = await operate(action, [...args], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    const argument = await operate("apply", ["vmbr1"]);
    expect([argument.status, argument.json.error?.code]).toEqual([400, "invalid_argument"]);
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an empty value takes the field out", async () => {
    await start("server", realCommand);
    const done = await execute("set", ["vmbr1"], { address: "", address6: "", gateway: "", gateway6: "", mtu: "", comment: "", ports: "" });
    expect(done.status, JSON.stringify(done.result)).toBe("succeeded");
    const [write] = writes();
    expect(write!.line).toBe(`PUT ${NET}/vmbr1`);
    expect(write!.params.type).toBe("bridge");
    expect(write!.params.delete!.split(",").sort()).toEqual(["bridge_ports", "cidr", "cidr6", "comments", "mtu"]);
  });

  // SPECSFY: AC-014
  test("AC-014 the empty values reach the command, an empty list too, and the others stay refused", async () => {
    await start();
    const names = ["address", "gateway", "address6", "gateway6", "comment", "mtu", "ports", "bond-primary"];
    for (const [action, args] of [["set", ["vmbr1"]], ["create", []]] as const) {
      const planned = await operate(action, [...args], Object.fromEntries(names.map((n) => [n, ""])), { dry_run: true });
      expect(planned.status, planned.text).toBe(201);
      expect(fx.exec.runs.at(-1)!.argv, action).toEqual(expect.arrayContaining(names.map((n) => `--${n}=`)));
    }
    expect((await operate("set", ["vmbr1"], { ports: [] }, { dry_run: true })).status).toBe(201);
    expect(fx.exec.runs.at(-1)!.argv).toContain("--ports=");
    const runs = fx.exec.runs.length;
    for (const [options, option] of [
      [{ members: "" }, "--members"], [{ members: [] }, "--members"], [{ "bond-mode": "" }, "--bond-mode"], [{ "vlan-device": "" }, "--vlan-device"],
      [{ ports: true }, "--ports"], [{ ports: ["eno2", 5] }, "--ports"], [{ ports: ["eno2", ""] }, "--ports"], [{ ports: ["eno2,eno3"] }, "--ports"], [{ comment: ["a"] }, "--comment"],
    ] as const) {
      const reply = await operate("set", ["vmbr1"], options as Record<string, unknown>);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], JSON.stringify(options)).toEqual([400, "invalid_argument", option]);
    }
    expect(fx.exec.runs).toHaveLength(runs);
  });
});
