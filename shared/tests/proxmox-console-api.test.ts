/**
 * HTTP API of the console of Proxmox guests and nodes: the field of the guest
 * detail and of each node, the OpenAPI document, and the two commands refused
 * as operations, because a session belongs to a person in a terminal (spec
 * 0098, AC-010 to AC-012).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { EditionId } from "../core/app/edition";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { parityRows, webCommandAllowed, webOperations } from "../parity";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog, TERMINAL_ONLY } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const COMMANDS = [["proxmox", "guest", "console"], ["proxmox", "node", "console"]];
const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const BASE = "https://casa.example.com:8006";
const DETAIL = "/api/v1/proxmox/casa/guests";

const GUESTS = [
  { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
  { vmid: 110, type: "qemu", node: "pve1", name: "bare", status: "running" },
  { vmid: 120, type: "qemu", node: "pve1", name: "off", status: "stopped" },
  { vmid: 130, type: "qemu", node: "pve1", name: "base", status: "stopped", template: 1 },
  { vmid: 200, type: "lxc", node: "pve1", name: "app01", status: "running" },
];

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];

const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  const ok = (data: unknown) => Response.json({ data });
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve3", status: "offline" }]);
  if (path === "/cluster/resources") return ok(url.searchParams.get("type") === "storage" ? [] : GUESTS);
  const guest = GUESTS.find((g) => path.startsWith(`/nodes/pve1/${g.type}/${g.vmid}/`));
  if (guest && path.endsWith("/status/current")) return ok({ status: guest.status });
  if (guest && path.endsWith("/config")) return ok({ [guest.type === "qemu" ? "name" : "hostname"]: guest.name, ...(guest.vmid === 100 ? { serial0: "socket" } : {}) });
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
  addConnection({ name: "casa", url: BASE, tokenId: TOKEN_ID, secret: SECRET }, { db: fx.db });
}
const read = (vmid: number) => fx.call("GET", `${DETAIL}/${vmid}`);
const consoleOf = async (vmid: number) => {
  const reply = await read(vmid);
  expect(reply.status, reply.text).toBe(200);
  return reply.json.data.guest.console;
};
const operate = (command: string[], extra: Record<string, unknown> = {}) => fx.call("POST", "/api/v1/operations", { body: { command, args: [command[1] === "node" ? "pve1" : "200"], ...extra } });

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("console in the reads", () => {
  // SPECSFY: AC-010
  test("AC-010 the detail of a VM and of a container bring the kind, the text console, the address and the command", async () => {
    await start();
    expect(await consoleOf(100)).toEqual({
      kind: "serial", mode: null, text: true, reason: null, command: "setupvibe proxmox guest console 100",
      url: `${BASE}/?console=kvm&novnc=1&vmid=100&vmname=web&node=pve1&resize=off`,
    });
    expect(await consoleOf(200)).toEqual({
      kind: "container", mode: "tty", text: true, reason: null, command: "setupvibe proxmox guest console 200",
      url: `${BASE}/?console=lxc&xtermjs=1&vmid=200&vmname=app01&node=pve1`,
    });
  });

  // SPECSFY: AC-010
  test("AC-010 each node brings the address of its shell, the command and whether it is online", async () => {
    await start();
    const reply = await fx.call("GET", "/api/v1/proxmox");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data.connections[0].nodes.map((n: { console: unknown }) => n.console)).toEqual([
      { url: `${BASE}/?console=shell&xtermjs=1&node=pve1`, command: "setupvibe proxmox node console pve1", online: true },
      { url: `${BASE}/?console=shell&xtermjs=1&node=pve3`, command: "setupvibe proxmox node console pve3", online: false },
    ]);
  });

  // SPECSFY: AC-010
  test("AC-010 the document describes every field, with examples, and says where a session is opened", () => {
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const overview = paths["/api/v1/proxmox"].get;
      const detail = paths["/api/v1/proxmox/{connection}/guests/{vmid}"].get;
      const dataOf = (operation: any) => operation.responses["200"].content["application/json"].schema.properties.data.properties;
      const guest = dataOf(detail).guest.properties.console;
      const node = dataOf(overview).connections.items.properties.nodes.items.properties.console;
      expect(Object.keys(guest.properties).sort()).toEqual(["command", "kind", "mode", "reason", "text", "url"]);
      expect(Object.keys(node.properties).sort()).toEqual(["command", "online", "url"]);
      for (const schema of [guest, node]) {
        expect(schema.description).toBeTruthy();
        for (const [name, property] of Object.entries(schema.properties as Record<string, { description?: string }>)) expect(property.description, name).toBeTruthy();
        for (const name of ["url", "command"]) expect(schema.properties[name].examples?.length, name).toBeGreaterThan(0);
        expect(JSON.stringify(schema)).not.toMatch(/vncticket|PVEAPIToken/);
      }
      expect(detail.description).toContain("proxmox guest console");
      expect(overview.description).toContain("proxmox node console");
      expect(paths["/api/v1/operations"].post.description).toContain("proxmox guest console");
    }
  });
});

describe("no session through the API", () => {
  // SPECSFY: AC-011
  test("AC-011 both commands are 400 as operations, also with link, and say that they need a terminal", async () => {
    await start();
    for (const command of COMMANDS) {
      for (const extra of [{}, { dry_run: true }, { options: { link: true } }, { confirm: true, plan_id: "00000000-0000-4000-8000-000000000000" }]) {
        const reply = await operate(command, extra);
        const label = `${command.join(" ")} ${JSON.stringify(extra)}`;
        expect([reply.status, reply.json.error?.code], `${label} ${reply.text}`).toEqual([400, "not_in_catalog"]);
        expect(reply.json.error.message, label).toContain("needs a terminal");
      }
    }
    expect([fx.exec.runs, requests, fx.db.query("SELECT * FROM operations").all()]).toEqual([[], [], []]);
  });

  // SPECSFY: AC-011
  test("AC-011 the console of a QEMU VM is refused in the same way, only where it exists", async () => {
    await start("omarchy");
    const reply = await fx.call("POST", "/api/v1/operations", { body: { command: ["qemu", "vm", "console"], args: ["vm1"] } });
    expect([reply.status, reply.json.error?.code, reply.json.error?.message.includes("needs a terminal")]).toEqual([400, "not_in_catalog", true]);
    await fx.stop();
    await start("server");
    const absent = await fx.call("POST", "/api/v1/operations", { body: { command: ["qemu", "vm", "console"], args: ["vm1"] } });
    expect([absent.status, absent.json.error?.code]).toEqual([403, "command_not_allowed"]);
  });

  // SPECSFY: AC-011
  test("AC-011 the reads ask for no session and answer without a ticket or a credential", async () => {
    await start();
    for (const reply of [await read(100), await read(200), await fx.call("GET", "/api/v1/proxmox")]) {
      expect(reply.status).toBe(200);
      expect(reply.text).not.toContain(SECRET);
      expect(reply.text).not.toMatch(/ticket|PVEAPIToken/i);
    }
    for (const url of [(await consoleOf(100)).url, (await consoleOf(200)).url]) expect(url).not.toContain("root");
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.filter((r) => /termproxy|vncwebsocket/.test(r) || !r.startsWith("GET"))).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 the parity table has both as terminal only, with the read of the address, and no operation", () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const [command, route] of [[COMMANDS[0]!, "GET /api/v1/proxmox/:connection/guests/:vmid"], [COMMANDS[1]!, "GET /api/v1/proxmox"]] as const) {
        const key = command.join(" ");
        const action = actions.find((a) => a.command?.join(" ") === key);
        expect(action, `${edition} ${key}`).toMatchObject({ route, changes: false, terminalOnly: true });
        expect(action!.operation).toBeUndefined();
        expect(TERMINAL_ONLY).toContain(key);
        expect(webOperations(edition).some((a) => a.command!.join(" ") === key)).toBe(false);
        expect(operationCatalog(edition).some((e) => e.path.join(" ") === key)).toBe(false);
        expect(webCommandAllowed(edition, [...command, "200", "--link"])).toBe(false);
      }
    }
  });
});

describe("states and refusals", () => {
  // SPECSFY: AC-012
  test("AC-012 a guest that is off and a template have no session, with the reason", async () => {
    await start();
    expect(await consoleOf(120)).toMatchObject({ kind: "graphical", text: false, reason: "stopped", url: expect.stringContaining("vmid=120") });
    expect(await consoleOf(130)).toMatchObject({ text: false, reason: "template" });
  });

  // SPECSFY: AC-012
  test("AC-012 a VM without a serial port has only the address of the graphical console", async () => {
    await start();
    expect(await consoleOf(110)).toEqual({ kind: "graphical", mode: null, text: false, reason: "no-serial", command: null, url: `${BASE}/?console=kvm&novnc=1&vmid=110&vmname=bare&node=pve1&resize=off` });
  });

  // SPECSFY: AC-012
  test("AC-012 an unknown connection or guest is 404, and without a session it is 401", async () => {
    await start();
    // The guest detail answers `not_found` since spec 0090.
    for (const path of ["/api/v1/proxmox/sumiu/guests/100", `${DETAIL}/999`]) {
      const missing = await fx.call("GET", path);
      expect([missing.status, missing.json.error.code], path).toEqual([404, "not_found"]);
    }
    requests = [];
    for (const path of [`${DETAIL}/100`, "/api/v1/proxmox"]) {
      const reply = await fx.call("GET", path, { auth: "none" });
      expect([reply.status, reply.json.error.code], path).toEqual([401, "session_required"]);
    }
    expect(requests).toEqual([]);
  });
});
