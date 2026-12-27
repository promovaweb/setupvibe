/**
 * HTTP API of the creation and of the resources of Proxmox guests: the images,
 * the bridges, their errors, the four operations and the OpenAPI document
 * (spec 0094, AC-019 to AC-021).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { API_KEY, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["ct create", "guest resize", "guest set", "vm create"];
const ISO = "local:iso/debian-13.iso";
const TEMPLATE = "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst";
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGZha2VrZXlmYWtla2V5ZmFrZWtleWZha2VrZXlmYWtl luiz";
const VM = { node: "pve1", name: "web01", storage: "local-lvm", disk: 32 };
const CT = { node: "pve1", hostname: "app01", template: TEMPLATE, storage: "local-lvm", disk: 8 };
const imagesUrl = (connection: string, query = "") => `/api/v1/proxmox/${connection}/images${query}`;
const bridgesUrl = (connection: string, query = "") => `/api/v1/proxmox/${connection}/bridges${query}`;

const STORAGES = [
  { node: "pve1", storage: "local", plugintype: "dir", content: "iso,vztmpl", status: "available" },
  { node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" },
  { node: "pve2", storage: "local", plugintype: "dir", content: "iso", status: "available" },
];
const IMAGES: Record<string, Array<Record<string, unknown>>> = {
  pve1: [{ volid: ISO, content: "iso", size: 700_000_000 }, { volid: TEMPLATE, content: "vztmpl", size: "130000000" }],
  pve2: [{ volid: "local:iso/alpine.iso", content: "iso" }],
};
const BRIDGES: Record<string, Array<Record<string, unknown>>> = {
  pve1: [{ iface: "vmbr1", type: "bridge", comments: "interna\n" }, { iface: "vmbr0", type: "bridge", active: 1, cidr: "192.168.1.10/24" }],
  pve2: [{ iface: "vmbr0", type: "bridge", active: "1", address: "192.168.1.11" }],
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];
const writes = () => requests.filter((r) => !r.startsWith("GET"));

/** Simulated servers of two nodes: `down-*` does not answer and `denied-*` refuses the token permission. */
const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  if (url.hostname.startsWith("denied")) return Response.json({ message: "Permission check failed" }, { status: 403 });
  const ok = (data: unknown) => Response.json({ data });
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
  if (path === "/cluster/nextid") return ok("105");
  if (path === "/cluster/resources") return ok(url.searchParams.get("type") === "storage" ? STORAGES : []);
  const [, node = "", rest] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
  if (rest === "network") return BRIDGES[node] ? ok(BRIDGES[node]) : Response.json({ message: `hostname lookup '${node}' failed` }, { status: 500 });
  if (rest === "storage/local/content") return ok(IMAGES[node]!.filter((i) => i.content === url.searchParams.get("content")));
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
}
const add = (name: string, host = name) => addConnection({ name, url: `https://${host}.example.com`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });

/** The root the binary parses, with the fake server. */
const cliRoot = () => ({ name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve })] }) as Command;

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const { command, args, options, path } = parse(cliRoot(), argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Data of `proxmox <argv> --json` over the same database and server. */
const cliData = async (...argv: string[]): Promise<unknown> => JSON.parse(JSON.stringify((await runCommand(["proxmox", ...argv, "--connection", "casa"])).data));

/** Executor of the service that runs the registered command in this process, as the binary answers it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    let exitCode = 0;
    let envelope: unknown;
    try {
      envelope = { ok: true, data: (await runCommand(argv.slice(1))).data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra } });
const succeeded = (id: string) => until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status === "succeeded");

/** Plans and runs an operation, and returns the argv of the real run and the options the real parser reads from it. */
async function planAndRun(command: string, args: string[], options: Record<string, unknown>) {
  const planned = await operate(command, args, options);
  expect(planned.status, planned.text).toBe(201);
  const run = await operate(command, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  await succeeded(run.json.data.id);
  const argv = fx.exec.realRuns().at(-1)!.argv;
  return { argv, options: parse(cliRoot(), argv.slice(1)).options };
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

describe("reads of the images and bridges", () => {
  // SPECSFY: AC-019
  test("AC-019 the images are the data of proxmox image list --json, also with the API key", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", imagesUrl("casa"));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliData("image", "list"));
    expect(reply.json.data.images).toContainEqual({ volume: ISO, name: "debian-13.iso", kind: "iso", storage: "local", node: "pve1", sizeBytes: 700_000_000 });
    expect(reply.json.data.images).toHaveLength(3);
    const keyed = await fx.call("GET", imagesUrl("casa"), { auth: "key" });
    expect(keyed.json.data).toEqual(reply.json.data);
    expect(keyed.text).not.toContain(API_KEY);
  });

  // SPECSFY: AC-019
  test("AC-019 kind, storage and node filter the images", async () => {
    await start();
    add("casa");
    for (const [query, argv, volumes] of [
      ["?kind=template", ["--kind", "template"], [TEMPLATE]],
      ["?node=pve2", ["--node", "pve2"], ["local:iso/alpine.iso"]],
      ["?kind=iso&storage=local&node=pve1", ["--kind", "iso", "--storage", "local", "--node", "pve1"], [ISO]],
    ] as const) {
      const reply = await fx.call("GET", imagesUrl("casa", query));
      expect(reply.status, reply.text).toBe(200);
      expect(reply.json.data.images.map((i: { volume: string }) => i.volume), query).toEqual([...volumes]);
      expect(reply.json.data).toEqual(await cliData("image", "list", ...argv));
    }
  });

  // SPECSFY: AC-019
  test("AC-019 the bridges are the data of proxmox bridges --json, of one node or of all", async () => {
    await start();
    add("casa");
    const one = await fx.call("GET", bridgesUrl("casa", "?node=pve1"));
    expect(one.status, one.text).toBe(200);
    expect(requests).toEqual(["GET /nodes/pve1/network"]);
    expect(one.json.data).toEqual(await cliData("bridges", "--node", "pve1"));
    expect(one.json.data).toEqual({
      connection: "casa", offlineNodes: [],
      bridges: [{ name: "vmbr0", node: "pve1", active: true, address: "192.168.1.10/24", comment: null }, { name: "vmbr1", node: "pve1", active: false, address: null, comment: "interna" }],
    });
    const all = await fx.call("GET", bridgesUrl("casa"));
    expect(all.json.data).toEqual(await cliData("bridges"));
    expect(all.json.data.bridges).toHaveLength(3);
  });

  // SPECSFY: AC-019
  test("AC-019 the document describes the two routes in the four editions, and only there", () => {
    const paths = ["/api/v1/proxmox/{connection}/images", "/api/v1/proxmox/{connection}/bridges"];
    for (const edition of WITH) {
      const document = openApiDocument(edition).paths as Record<string, any>;
      const [images, bridges] = paths.map((path) => document[path]?.get);
      for (const route of [images, bridges]) {
        expect(route, edition).toBeDefined();
        expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        expect(route.description).toContain("--json");
      }
      const parameters = (route: any) => route.parameters.map((p: { name: string; in: string }) => `${p.in} ${p.name}`).sort();
      expect(parameters(images)).toEqual(["path connection", "query kind", "query node", "query storage"]);
      expect(parameters(bridges)).toEqual(["path connection", "query node"]);
      const data = (route: any) => route.responses["200"].content["application/json"].schema.properties.data.properties;
      expect(Object.keys(data(images).images.items.properties).sort()).toEqual(["format", "kind", "name", "node", "sizeBytes", "storage", "volume"]);
      expect(Object.keys(data(bridges).bridges.items.properties).sort()).toEqual(["active", "address", "comment", "name", "node"]);
      expect(data(bridges).offlineNodes).toBeDefined();
    }
    for (const edition of WITHOUT) for (const path of paths) expect(openApiDocument(edition).paths, edition).not.toHaveProperty([path]);
  });
});

describe("operations of the creation and of the resources", () => {
  // SPECSFY: AC-020
  test("AC-020 the catalog takes the four commands, each one with a real plan", () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && OPERATIONS.includes(e.path.slice(1).join(" ")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 creating a VM and a container run the registered command, without a typed text", async () => {
    await start();
    const vm = await planAndRun("vm create", [], { ...VM, iso: ISO, bios: "ovmf", agent: true, onboot: true, start: false, description: "- web" });
    expect(vm.argv).toEqual(["server", "proxmox", "vm", "create", "--agent", "--bios", "ovmf", "--description=- web", "--disk", "32", "--iso", ISO, "--name", "web01", "--node", "pve1", "--onboot", "--storage", "local-lvm", "--yes", "--json"]);
    const ct = await planAndRun("ct create", [], { ...CT, ip: "192.168.1.50/24", gateway: "192.168.1.1", "ssh-public-key": KEY, swap: 0, nesting: true });
    expect(ct.argv.slice(0, 4)).toEqual(["server", "proxmox", "ct", "create"]);
    expect(ct.options).toMatchObject({ hostname: "app01", template: TEMPLATE, ip: "192.168.1.50/24", gateway: "192.168.1.1", "ssh-public-key": KEY, swap: "0", nesting: true, yes: true });
  });

  // SPECSFY: AC-020
  test("AC-020 changing a guest keeps onboot false and the empty description, and the size keeps its plus sign", async () => {
    await start();
    const head = ["server", "proxmox", "guest"];
    for (const off of [false, "false"]) {
      expect((await planAndRun("guest set", ["100"], { cores: 4, onboot: off, description: "" })).argv).toEqual([...head, "set", "100", "--cores", "4", "--description=", "--onboot", "false", "--yes", "--json"]);
    }
    expect((await planAndRun("guest set", ["100"], { onboot: true })).argv).toEqual([...head, "set", "100", "--onboot", "true", "--yes", "--json"]);
    const resize = await planAndRun("guest resize", ["100"], { disk: "scsi0", size: "+10G" });
    expect(resize.argv).toEqual([...head, "resize", "100", "--disk", "scsi0", "--size", "+10G", "--yes", "--json"]);
    expect(resize.options.size).toBe("+10G");
  });

  // SPECSFY: AC-020
  test("AC-020 a creation without the node fails with the cause and writes nothing", async () => {
    await start("server", realCommand);
    add("casa");
    const { node: _node, ...rest } = VM;
    const failed = await operate("vm create", [], rest);
    expect([failed.status, failed.json.data.status, failed.json.data.plan]).toEqual([201, "failed", null]);
    expect(JSON.stringify(failed.json.data.result)).toContain("--node");
    const run = await operate("vm create", [], rest, { confirm: true, plan_id: failed.json.data.id });
    expect([run.status, run.json.error.code]).toEqual([409, "plan_mismatch"]);
    const wrong = await operate("vm create", [], { ...VM, bridge: "vmbr9" });
    expect(wrong.json.data.status).toBe("failed");
    expect(JSON.stringify(wrong.json.data.result)).toContain("vmbr9");
    // The same request with every field right is planned.
    const right = await operate("vm create", [], VM);
    expect(right.json.data).toMatchObject({ status: "planned", plan: { data: { plan: { vmid: 105, node: "pve1" } } } });
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 a password is an unknown option in every command, and its value is not kept", async () => {
    await start();
    for (const [command, args, options] of [["ct create", [], CT], ["vm create", [], VM], ["guest set", ["100"], { cores: 2 }]] as const) {
      const reply = await operate(command, [...args], { ...options, password: "senha-de-teste" });
      expect([reply.status, reply.json.error.code, reply.json.error.details.option], command).toEqual([400, "unknown_option", "--password"]);
      expect(reply.text).not.toContain("senha-de-teste");
    }
    expect(fx.exec.runs).toEqual([]);
    expect(fx.db.query("SELECT id FROM operations").all()).toEqual([]);
  });
});

describe("errors of the image and bridge routes", () => {
  const routes = [imagesUrl, bridgesUrl];

  // SPECSFY: AC-021
  test("AC-021 without a session or a key it is 401 and nothing reaches the server", async () => {
    await start();
    add("casa");
    for (const url of routes) {
      const reply = await fx.call("GET", url("casa"), { auth: "none" });
      expect([reply.status, reply.json.error.code], url("casa")).toEqual([401, "session_required"]);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 an unknown connection is 404 connection_not_found, before any request", async () => {
    await start();
    add("casa");
    for (const url of routes) {
      const reply = await fx.call("GET", url("sumiu"));
      expect([reply.status, reply.json.error.code], url("sumiu")).toEqual([404, "connection_not_found"]);
      expect(reply.json.error.message).toContain("sumiu");
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 an invalid kind is 400 with the field, without a request", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", imagesUrl("casa", "?kind=disco"));
    expect([reply.status, reply.json.error.code, reply.json.error.details.field]).toEqual([400, "usage", "kind"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 an unknown node or storage is 404 not_found with the ones that exist", async () => {
    await start();
    add("casa");
    for (const url of [bridgesUrl("casa", "?node=pve9"), imagesUrl("casa", "?node=pve9")]) {
      const reply = await fx.call("GET", url);
      expect([reply.status, reply.json.error.code], url).toEqual([404, "not_found"]);
      expect(reply.json.error.message).toContain("pve1");
    }
    const storage = await fx.call("GET", imagesUrl("casa", "?storage=sumiu"));
    expect([storage.status, storage.json.error.code]).toEqual([404, "not_found"]);
  });

  // SPECSFY: AC-021
  test("AC-021 a server that does not answer is 502 with the kind, and a token without permission 403", async () => {
    await start();
    add("escritorio", "down-office");
    add("negada", "denied-home");
    for (const url of routes) {
      const down = await fx.call("GET", url("escritorio"));
      expect([down.status, down.json.error.code, down.json.error.details.kind], url("")).toEqual([502, "unreachable", "unreachable"]);
      expect(down.text).not.toContain("test-secret-0000");
      const denied = await fx.call("GET", url("negada"));
      expect([denied.status, denied.json.error.code], url("")).toEqual([403, "permission"]);
    }
  });
});
