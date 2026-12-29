/**
 * HTTP API of the Proxmox module: the overview of every connection, the
 * guest detail, the addition with the secret in the body, the operations and
 * the OpenAPI document (spec 0090, AC-017, AC-022 and AC-023).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { withEdition, type EditionId } from "../core/app/edition";
import type { Command, Result } from "../core/cli/registry";
import { getCredential, setCredential } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, listConnections } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const GUEST = { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running", cpu: 0.05, maxcpu: 4, mem: 3e9, maxmem: 4e9, uptime: 7200, template: 0 };
const ROUTES: Record<string, unknown> = {
  "/nodes": [{ node: "pve1", status: "online", cpu: 0.1, maxcpu: 8, mem: 1e9, maxmem: 8e9 }],
  "/cluster/resources vm": [GUEST],
  "/cluster/resources storage": [{ storage: "local", node: "pve1", plugintype: "dir", content: "iso", disk: 1, maxdisk: 2, status: "available" }],
  "/nodes/pve1/qemu/100/status/current": { status: "running", qmpstatus: "running", cpus: 4, uptime: 7200 },
  "/nodes/pve1/qemu/100/config": { name: "web", ostype: "l26", scsi0: "local-lvm:vm-100-disk-0,size=32G" },
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];

/** Simulated servers: every host answers but the ones named `down-*`. */
const pve: ProxmoxFetch = async (raw) => {
  const url = new URL(raw);
  requests.push(`${url.host}${url.pathname}`);
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  const key = url.pathname.replace("/api2/json", "") + (url.searchParams.has("type") ? ` ${url.searchParams.get("type")}` : "");
  return key in ROUTES ? Response.json({ data: ROUTES[key] }) : Response.json({ message: `no route ${key}` }, { status: 500 });
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
}
const add = (name: string, url = `https://${name}.example.com`) => addConnection({ name, url, tokenId: TOKEN_ID, secret: SECRET }, { db: fx.db });

/** Data of a `proxmox` command over the same database and the same server, as `--json` prints it. */
async function cli(path: string[], args: string[]): Promise<unknown> {
  let command: Command = createProxmoxCommand({ db: fx.db, fetch: pve });
  for (const name of path) command = command.subcommands!.find((c) => c.name === name)!;
  const r = (await withEdition("server", () => command.run!({ args, options: {}, json: true, path: ["proxmox", ...path], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
  return JSON.parse(JSON.stringify(r.data));
}

/** Every file under the data folder except the encrypted vault, as text. */
function dataFiles(): string {
  const dir = process.env[HOME_VARIABLE]!;
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
}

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

describe("GET /api/v1/proxmox", () => {
  // SPECSFY: AC-017
  test("AC-017 brings each connection with nodes, guests and storage, without the secret", async () => {
    await start();
    expect((await fx.call("GET", "/api/v1/proxmox")).json.data).toEqual({ connections: [] });
    add("casa");
    const reply = await fx.call("GET", "/api/v1/proxmox");
    expect(reply.status, reply.text).toBe(200);
    const [casa] = reply.json.data.connections;
    expect(Object.keys(casa).sort()).toEqual(["access", "error", "guests", "mode", "name", "nodes", "state", "storage", "testedAt", "tls", "tlsVerify", "tokenId", "url", "version"]);
    expect(casa).toMatchObject({ name: "casa", mode: "api", url: "https://casa.example.com:8006", tokenId: TOKEN_ID, tlsVerify: true, testedAt: null, version: null, error: null });
    expect(casa.nodes).toEqual(((await cli(["nodes"], [])) as { nodes: unknown }).nodes);
    expect(casa.guests).toEqual(((await cli(["guests"], [])) as { guests: unknown }).guests);
    expect(casa.storage).toEqual(((await cli(["storage"], [])) as { storage: unknown }).storage);
    expect(reply.text).not.toContain(SECRET);
  });

  // SPECSFY: AC-022
  test("AC-022 a connection that is down brings its error and does not take the others down", async () => {
    await start();
    add("casa");
    add("escritorio", "https://down-office.example.com");
    add("sem-segredo");
    const { removeCredential } = await import("../core/config/credentials");
    removeCredential("proxmox.sem-segredo");
    const reply = await fx.call("GET", "/api/v1/proxmox");
    expect(reply.status).toBe(200);
    const [casa, office, orphan] = reply.json.data.connections;
    expect(casa).toMatchObject({ name: "casa", error: null });
    expect(casa.guests).toHaveLength(1);
    expect(office).toMatchObject({ name: "escritorio", nodes: [], guests: [], storage: [], error: { kind: "unreachable" } });
    expect(office.error.message).toContain("down-office.example.com");
    expect(orphan).toMatchObject({ name: "sem-segredo", nodes: [], error: { kind: "credentials" } });
    expect(reply.text).not.toContain(SECRET);
  });

  // SPECSFY: AC-022
  test("AC-022 reads the connections in parallel", async () => {
    await start();
    add("casa");
    add("escritorio");
    let release!: () => void;
    const both = new Promise<void>((resolve) => (release = resolve));
    const seen = new Set<string>();
    proxmoxDeps.fetch = async (url, init) => {
      seen.add(new URL(url).host);
      if (seen.size === 2) release();
      await both;
      return pve(url, init);
    };
    const reply = await fx.call("GET", "/api/v1/proxmox");
    expect(reply.json.data.connections.map((c: { error: unknown }) => c.error)).toEqual([null, null]);
  });

  // SPECSFY: AC-022
  test("AC-022 without a session every route answers 401 and asks nothing to the server", async () => {
    await start();
    add("casa");
    for (const [method, path, body] of [["GET", "/api/v1/proxmox"], ["GET", "/api/v1/proxmox/casa/guests/100"], ["POST", "/api/v1/proxmox/connections", { name: "outra", mode: "local" }]] as const) {
      expect((await fx.call(method, path, { auth: "none", ...(body ? { body } : {}) })).status, path).toBe(401);
    }
    expect(requests).toEqual([]);
    expect(listConnections({ db: fx.db })).toHaveLength(1);
  });
});

describe("GET /api/v1/proxmox/:connection/guests/:vmid", () => {
  // SPECSFY: AC-017
  test("AC-017 answers the data of proxmox guest show --json", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", "/api/v1/proxmox/casa/guests/100");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cli(["guest", "show"], ["100"]));
    expect(reply.json.data).toMatchObject({ connection: "casa", guest: { vmid: 100, os: "l26" } });
  });

  // SPECSFY: AC-017
  test("AC-017 an unknown connection or vmid is 404, a bad vmid 400 and a server that is down 503", async () => {
    await start();
    add("casa");
    add("escritorio", "https://down-office.example.com");
    for (const path of ["/api/v1/proxmox/outra/guests/100", "/api/v1/proxmox/casa/guests/999"]) {
      const missing = await fx.call("GET", path);
      expect([missing.status, missing.json.error.code], path).toEqual([404, "not_found"]);
    }
    expect((await fx.call("GET", "/api/v1/proxmox/casa/guests/abc")).status).toBe(400);
    const down = await fx.call("GET", "/api/v1/proxmox/escritorio/guests/100");
    expect(down.status).toBe(503);
    expect(down.json.error.details.kind).toBe("unreachable");
  });
});

describe("POST /api/v1/proxmox/connections", () => {
  const post = (body: unknown) => fx.call("POST", "/api/v1/proxmox/connections", { body });
  const API = { name: "casa", mode: "api", url: "https://casa.example.com", tokenId: TOKEN_ID, tokenSecret: SECRET };

  // SPECSFY: AC-017
  test("AC-017 creates the connection and keeps the secret only in the vault", async () => {
    await start();
    const reply = await post({ ...API, insecure: true });
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data.connection).toMatchObject({ name: "casa", mode: "api", url: "https://casa.example.com:8006", tokenId: TOKEN_ID, tlsVerify: false });
    expect(listConnections({ db: fx.db }).map((c) => c.name)).toEqual(["casa"]);
    expect(getCredential("proxmox.casa")).toBe(SECRET);
    expect(fx.log()).toContain("/api/v1/proxmox/connections");
    expect(reply.text + fx.log() + dataFiles()).not.toContain(SECRET);
    // The same run log the command writes, for the Logs screen.
    expect(readdirSync(join(process.env[HOME_VARIABLE]!, "logs")).some((f) => f.endsWith("-proxmox-connection-add.log"))).toBe(true);
    // Nothing is asked to the server before the test of the connection.
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 refuses the secret in the body with the API key and accepts the vault credential", async () => {
    await start();
    const refused = await fx.call("POST", "/api/v1/proxmox/connections", { auth: "key", body: API });
    expect(refused.status, refused.text).toBe(403);
    expect(refused.text).toContain("session_required");
    expect(refused.text).not.toContain(SECRET);
    expect(listConnections({ db: fx.db })).toEqual([]);
    expect(() => getCredential("proxmox.casa")).toThrow();
    setCredential("proxmox.casa", SECRET);
    const { tokenSecret: _secret, ...rest } = API;
    expect((await fx.call("POST", "/api/v1/proxmox/connections", { auth: "key", body: rest })).status).toBe(201);
  });

  // SPECSFY: AC-017
  test("AC-017 accepts a credential already in the vault and a local connection on a node", async () => {
    await start();
    setCredential("proxmox.casa", SECRET);
    const { tokenSecret: _secret, ...rest } = API;
    expect((await post(rest)).status).toBe(201);
    proxmoxDeps.which = (program) => program === "pvesh";
    const local = await post({ name: "no", mode: "local" });
    expect(local.status, local.text).toBe(201);
    expect(local.json.data.connection).toMatchObject({ name: "no", mode: "local", url: null, tokenId: null });
  });

  // SPECSFY: AC-017
  test("AC-017 a repeated name is 409 and an invalid field is 422 with its name, never its value", async () => {
    await start();
    expect((await post(API)).status).toBe(201);
    const repeated = await post(API);
    expect([repeated.status, repeated.json.error.code, repeated.json.error.details.field]).toEqual([409, "conflict", "name"]);
    const { tokenSecret: _secret, ...noSecret } = API;
    const cases: Array<[string, unknown]> = [
      ["name", { ...API, name: "Casa Nova" }],
      ["name", { mode: "local" }],
      ["mode", { ...API, name: "b", mode: "ssh" }],
      ["mode", { name: "b", mode: "local" }],
      ["mode", { ...API, name: "b", mode: "local" }],
      ["url", { ...API, name: "b", url: "http://b.example.com" }],
      ["url", { name: "b", mode: "api", tokenId: TOKEN_ID, tokenSecret: SECRET }],
      ["tokenId", { ...API, name: "b", tokenId: `${TOKEN_ID}=${SECRET}` }],
      ["tokenSecret", { ...API, name: "b", tokenSecret: `${SECRET} x` }],
      ["tokenSecret", { ...API, name: "b", tokenSecret: 1 }],
      ["tokenSecret", { ...noSecret, name: "b" }],
      ["insecure", { ...API, name: "b", insecure: "yes" }],
      ["body", { ...API, name: "b", [SECRET]: 1 }],
      ["body", []],
    ];
    for (const [field, body] of cases) {
      const refused = await post(body);
      expect([refused.status, refused.json.error.code, refused.json.error.details.field], JSON.stringify(body)).toEqual([422, "invalid_field", field]);
      expect(refused.text).not.toContain(SECRET);
    }
    expect(listConnections({ db: fx.db })).toHaveLength(1);
    expect(fx.log() + dataFiles()).not.toContain(SECRET);
  });
});

describe("operations and logs", () => {
  // SPECSFY: AC-017
  test("AC-017 a power action plans by default and runs only with the confirmation of the plan", async () => {
    await start();
    const body = { command: ["proxmox", "guest", "shutdown"], args: ["100"], options: { connection: "casa" } };
    const planned = await fx.call("POST", "/api/v1/operations", { body });
    expect(planned.status, planned.text).toBe(201);
    expect(fx.exec.runs.map((r) => r.argv)).toEqual([["server", "proxmox", "guest", "shutdown", "100", "--connection", "casa", "--yes", "--dry-run", "--json"]]);
    const refused = await fx.call("POST", "/api/v1/operations", { body: { ...body, dry_run: false } });
    expect([refused.status, refused.json.error.code]).toEqual([400, "plan_required"]);
    expect(fx.exec.realRuns()).toEqual([]);
    const run = await fx.call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planned.json.data.id } });
    expect(run.status, run.text).toBe(202);
    await until(() => fx.exec.realRuns().length === 1);
    expect(fx.exec.realRuns()[0]!.argv).toEqual(["server", "proxmox", "guest", "shutdown", "100", "--connection", "casa", "--yes", "--json"]);
  });

  // SPECSFY: AC-017
  test("AC-017 test, remove and the six actions are operations; add is not, because of its secret", async () => {
    await start();
    const plan = (command: string[], args: string[], options = {}) => fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command], args, options } });
    expect((await plan(["connection", "test"], ["casa"])).status).toBe(201);
    expect((await plan(["connection", "remove"], ["casa"], { confirm: "casa" })).status).toBe(201);
    expect(fx.exec.runs.at(-1)!.argv).toEqual(["server", "proxmox", "connection", "remove", "casa", "--confirm", "casa", "--dry-run", "--json"]);
    for (const action of ["start", "shutdown", "reboot", "suspend", "resume"]) expect((await plan(["guest", action], ["100"])).status, action).toBe(201);
    expect((await plan(["guest", "stop"], ["100"], { confirm: "100" })).status).toBe(201);
    expect(fx.exec.runs.at(-1)!.argv).toEqual(["server", "proxmox", "guest", "stop", "100", "--confirm", "100", "--dry-run", "--json"]);
    const add = await plan(["connection", "add"], ["casa"]);
    expect([add.status, add.json.error.code]).toEqual([403, "command_not_allowed"]);
  });

  // SPECSFY: AC-017
  test("AC-017 the token header is redacted in the service log and in the run logs", async () => {
    await start();
    const { maskSecrets } = await import("../state/log");
    const header = `Authorization: PVEAPIToken=${TOKEN_ID}=${SECRET}`;
    expect(maskSecrets(`before ${header} after`)).toBe("before Authorization: PVEAPIToken=*** after");
    expect(JSON.parse(maskSecrets(JSON.stringify({ header, next: 1 })))).toEqual({ header: "Authorization: PVEAPIToken=***", next: 1 });
    const { openServiceLog } = await import("../service/log");
    openServiceLog({ stdout: false }).write({ event: "error", message: header });
    expect(existsSync(fx.logPath)).toBe(true);
    expect(fx.log()).toContain("PVEAPIToken=***");
    expect(fx.log()).not.toContain(SECRET);
  });
});

describe("OpenAPI", () => {
  // SPECSFY: AC-023
  test("AC-023 describes the three routes and marks the secret as write only", async () => {
    await start();
    const { paths, tags } = (await fx.call("GET", "/api/v1/openapi.json")).json;
    expect(tags.map((t: { name: string }) => t.name)).toContain("proxmox");
    const list = paths["/api/v1/proxmox"].get;
    const item = list.responses["200"].content["application/json"].schema.properties.data.properties.connections.items;
    expect(Object.keys(item.properties)).toEqual(expect.arrayContaining(["name", "nodes", "guests", "storage", "error"]));
    const detail = paths["/api/v1/proxmox/{connection}/guests/{vmid}"].get;
    expect(detail.parameters.map((p: { name: string }) => p.name)).toEqual(["connection", "vmid"]);
    expect(Object.keys(detail.responses)).toEqual(expect.arrayContaining(["200", "401", "404", "503"]));
    const post = paths["/api/v1/proxmox/connections"].post;
    const body = post.requestBody.content["application/json"].schema;
    expect(body.properties.tokenSecret.writeOnly).toBe(true);
    expect(body.required.sort()).toEqual(["mode", "name"]);
    expect(Object.keys(post.responses)).toEqual(expect.arrayContaining(["201", "401", "409", "422"]));
    expect(JSON.stringify(post.responses)).not.toContain("tokenSecret");
  });

  // SPECSFY: AC-023
  test("AC-023 the four editions with Proxmox have the routes and the others do not", () => {
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) expect(Object.keys(openApiDocument(edition).paths)).toContain("/api/v1/proxmox");
    for (const edition of ["macos", "windows", "wsl"] as const) expect(Object.keys(openApiDocument(edition).paths).filter((p) => p.includes("proxmox"))).toEqual([]);
  });
});
