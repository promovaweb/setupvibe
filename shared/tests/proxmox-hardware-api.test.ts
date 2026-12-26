/**
 * HTTP API of the images and of the hardware of Proxmox guests: the catalog of
 * container templates, its errors, the seven operations, the guest detail that
 * the forms read and the OpenAPI document (spec 0095, AC-019 to AC-021).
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
const OPERATIONS = ["guest disk add", "guest disk remove", "guest nic add", "guest nic remove", "guest nic set", "image download", "image remove"];
const ISO = "local:iso/debian.iso";
const DEBIAN = "debian-13-standard_13.0-1_amd64.tar.zst";
const ALPINE = "alpine-3.22-default_20250617_amd64.tar.xz";
const WORDPRESS = "debian-12-turnkey-wordpress_18.0-1_amd64.tar.gz";
const MAC = "BC:24:11:00:00:01";
const DOWNLOAD = { node: "pve1", storage: "local", url: "https://example.org/novo.iso" };
const catalogUrl = (connection: string, query = "") => `/api/v1/proxmox/${connection}/image-catalog${query}`;

const CATALOG = [
  { template: WORDPRESS, package: "debian-12-turnkey-wordpress", version: "18.0-1", section: "turnkeylinux", os: "debian-12", headline: "TurnKey WordPress" },
  { template: DEBIAN, package: "debian-13-standard", version: "13.0-1", section: "system", os: "debian-13", headline: "Debian 13 Trixie" },
  { template: ALPINE, package: "alpine-3.22-default", version: "20250617", section: "system", os: "alpine", headline: "Alpine 3.22" },
];
const IMAGES = [{ volid: ISO, content: "iso", size: 700 }, { volid: `local:vztmpl/${DEBIAN}`, content: "vztmpl", size: 130 }];
const STORAGES = [
  { node: "pve1", storage: "local", plugintype: "dir", content: "iso,vztmpl", status: "available" },
  { node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" },
];
const CONFIG = {
  name: "web", boot: "order=scsi0", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G", unused0: "local-lvm:vm-100-disk-9",
  net0: `virtio=${MAC},bridge=vmbr0,tag=20,firewall=1`,
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];
let polls: number;
const writes = () => requests.filter((r) => !r.startsWith("GET"));

/** Simulated servers: `down-*` does not answer and `denied-*` refuses the token permission. */
const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  if (url.hostname.startsWith("denied")) return Response.json({ message: "Permission check failed" }, { status: 403 });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") return ((polls = 0), ok("UPID:pve1:0001:0002:0003:download::root@pam:"));
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }]);
  if (path === "/cluster/resources") return ok(url.searchParams.get("type") === "storage" ? STORAGES : [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }]);
  if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: "OK" } : { status: "running" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "aplinfo") return ok(CATALOG);
  if (rest === "network") return ok([{ iface: "vmbr0", active: 1 }, { iface: "vmbr1", active: 1 }]);
  if (rest === "storage/local/content") return ok(IMAGES.filter((i) => i.content === url.searchParams.get("content")));
  if (rest === "qemu/100/config") return ok(CONFIG);
  if (rest === "qemu/100/status/current") return ok({ status: "stopped" });
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
}
const add = (name: string, host = name) => addConnection({ name, url: `https://${host}.example.com`, tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });

/** The root the binary parses, with the fake server. */
const cliRoot = () => ({ name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] }) as Command;

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const { command, args, options, path } = parse(cliRoot(), argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Data of `proxmox <argv> --json` over the same database and server. */
const cliData = async (...argv: string[]): Promise<unknown> => JSON.parse(JSON.stringify((await runCommand(["proxmox", ...argv, "--connection", "casa"])).data));

/** Executor of the service that runs the registered command in this process: the events of its log and the envelope, as the binary answers. */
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
      envelope = { ok: true, data: (await runCommand(argv.slice(1))).data };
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

const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra } });
const succeeded = (id: string) => until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status === "succeeded");

/** Plans and runs an operation, and returns the argv of the real run after `proxmox`, which the real parser takes. */
async function planAndRun(command: string, args: string[], options: Record<string, unknown>): Promise<string[]> {
  const planned = await operate(command, args, options);
  expect(planned.status, planned.text).toBe(201);
  const run = await operate(command, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  await succeeded(run.json.data.id);
  const { argv } = fx.exec.realRuns().at(-1)!;
  expect(() => parse(cliRoot(), argv.slice(1))).not.toThrow();
  return argv.slice(2);
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  polls = 0;
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("read of the catalog", () => {
  // SPECSFY: AC-019
  test("AC-019 the catalog is the data of proxmox image catalog --json, also with the API key", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", catalogUrl("casa", "?node=pve1"));
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual(await cliData("image", "catalog", "--node", "pve1"));
    expect(reply.json.data).toMatchObject({ connection: "casa", node: "pve1", total: 3 });
    expect(reply.json.data.templates[1]).toEqual({ template: DEBIAN, package: "debian-13-standard", version: "13.0-1", section: "system", os: "debian-13", headline: "Debian 13 Trixie", volume: `local:vztmpl/${DEBIAN}` });
    const keyed = await fx.call("GET", catalogUrl("casa"), { auth: "key" });
    expect(keyed.json.data).toEqual(reply.json.data);
    expect(keyed.text).not.toContain(API_KEY);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-019
  test("AC-019 section and search filter the templates and the total stays", async () => {
    await start();
    add("casa");
    for (const [query, argv, names] of [
      ["?section=system", ["--section", "system"], [ALPINE, DEBIAN]],
      ["?search=debian", ["--search", "debian"], [DEBIAN, WORDPRESS]],
      ["?section=system&search=debian", ["--section", "system", "--search", "debian"], [DEBIAN]],
      ["?search=nada", ["--search", "nada"], []],
    ] as const) {
      const reply = await fx.call("GET", catalogUrl("casa", query));
      expect(reply.status, reply.text).toBe(200);
      expect(reply.json.data.templates.map((t: { template: string }) => t.template), query).toEqual([...names]);
      expect(reply.json.data.total).toBe(3);
      expect(reply.json.data).toEqual(await cliData("image", "catalog", ...argv));
    }
  });

  // SPECSFY: AC-019
  test("AC-019 the document describes the route in the four editions, and only there", () => {
    const path = "/api/v1/proxmox/{connection}/image-catalog";
    for (const edition of WITH) {
      const route = (openApiDocument(edition).paths as Record<string, any>)[path]?.get;
      expect(route, edition).toBeDefined();
      expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
      expect(route.description).toContain("proxmox image catalog --json");
      expect(route.parameters.map((p: { name: string; in: string }) => `${p.in} ${p.name}`).sort()).toEqual(["path connection", "query node", "query search", "query section"]);
      const data = route.responses["200"].content["application/json"].schema.properties.data.properties;
      expect(Object.keys(data).sort()).toEqual(["connection", "node", "templates", "total"]);
      expect(Object.keys(data.templates.items.properties).sort()).toEqual(["headline", "os", "package", "section", "template", "version", "volume"]);
    }
    for (const edition of WITHOUT) expect(openApiDocument(edition).paths, edition).not.toHaveProperty([path]);
  });

  // SPECSFY: AC-019
  test("AC-019 the guest detail brings the firewall, the gateway and the unused disks, as the document says", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", "/api/v1/proxmox/casa/guests/100");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data.guest.networks).toEqual([{ id: "net0", name: null, model: "virtio", mac: MAC, bridge: "vmbr0", vlan: 20, firewall: true, ip: null, gateway: null, ip6: null }]);
    expect(reply.json.data.guest.unusedDisks).toEqual([{ id: "unused0", volume: "local-lvm:vm-100-disk-9" }]);
    expect(reply.json.data.guest.bootDisk).toBe("scsi0");
    expect(reply.json.data.guest.disks.map((d: { id: string }) => d.id)).toEqual(["scsi0", "scsi1"]);
    const guest = (openApiDocument("server").paths as Record<string, any>)["/api/v1/proxmox/{connection}/guests/{vmid}"].get.responses["200"].content["application/json"].schema.properties.data.properties.guest.properties;
    expect(Object.keys(guest.networks.items.properties).sort()).toEqual(Object.keys(reply.json.data.guest.networks[0]).sort());
    expect(Object.keys(guest.unusedDisks.items.properties).sort()).toEqual(["id", "volume"]);
    expect(Object.keys(guest)).toContain("bootDisk");
  });
});

describe("operations of the images, disks and network cards", () => {
  // SPECSFY: AC-020
  test("AC-020 the catalog of operations takes the seven commands, each one with a real plan", () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && OPERATIONS.includes(e.path.slice(1).join(" ")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 each command answers 201 with its plan and writes nothing", async () => {
    await start("server", realCommand);
    add("casa");
    for (const [command, args, options, plan] of [
      ["image download", [], DOWNLOAD, { volume: "local:iso/novo.iso", kind: "iso" }],
      ["image remove", [ISO], { node: "pve1" }, { volume: ISO, node: "pve1" }],
      ["guest disk add", ["100"], { storage: "local-lvm", size: 50 }, { disk: "scsi2", sizeGiB: 50 }],
      ["guest disk remove", ["100"], { disk: "scsi1" }, { disk: "scsi1", destroy: false }],
      ["guest nic add", ["100"], { bridge: "vmbr1", vlan: 30 }, { nic: "net1", bridge: "vmbr1", vlan: 30 }],
      ["guest nic set", ["100"], { nic: "net0", vlan: "none", firewall: false }, { nic: "net0", changes: [{ field: "vlan", current: "20", next: null }, { field: "firewall", current: "yes", next: "no" }] }],
      ["guest nic remove", ["100"], { nic: "net0" }, { nic: "net0" }],
    ] as const) {
      const reply = await operate(command, [...args], options);
      expect([reply.status, reply.json.data?.status], `${command} ${reply.text}`).toEqual([201, "planned"]);
      expect(reply.json.data.plan.data, command).toMatchObject({ dryRun: true, plan });
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-020
  test("AC-020 running the download brings the task in the events and the volume in the result", async () => {
    await start("server", realCommand);
    add("casa");
    const planned = await operate("image download", [], DOWNLOAD);
    const run = await operate("image download", [], DOWNLOAD, { confirm: true, plan_id: planned.json.data.id });
    expect(run.status, run.text).toBe(202);
    await succeeded(run.json.data.id);
    const { data } = (await fx.call("GET", `/api/v1/operations/${run.json.data.id}`)).json;
    expect(JSON.stringify(data.events)).toContain("Task UPID:pve1:");
    expect(JSON.stringify(data.result)).toContain("local:iso/novo.iso");
    expect(writes()).toEqual(["POST /nodes/pve1/storage/local/download-url"]);
  });

  // SPECSFY: AC-020
  test("AC-020 the options reach the registered command, with the limit and a firewall that is off", async () => {
    await start();
    expect(await planAndRun("image download", [], { ...DOWNLOAD, filename: "x.iso", kind: "iso", checksum: "abc", "checksum-algorithm": "sha256", timeout: 3600 })).toEqual([
      "image", "download", "--checksum", "abc", "--checksum-algorithm", "sha256", "--filename", "x.iso", "--kind", "iso", "--node", "pve1", "--storage", "local", "--timeout", "3600", "--url", DOWNLOAD.url, "--yes", "--json",
    ]);
    expect(await planAndRun("guest disk add", ["100"], { storage: "local-lvm", size: 50, bus: "scsi", ssd: true, discard: false, timeout: 60 })).toEqual(["guest", "disk", "add", "100", "--bus", "scsi", "--size", "50", "--ssd", "--storage", "local-lvm", "--timeout", "60", "--yes", "--json"]);
    expect(await planAndRun("guest disk add", ["102"], { storage: "local-lvm", size: 8, path: "/data", "no-backup": true })).toEqual(["guest", "disk", "add", "102", "--no-backup", "--path", "/data", "--size", "8", "--storage", "local-lvm", "--yes", "--json"]);
    for (const [command, own] of [["guest nic add", { bridge: "vmbr1" }], ["guest nic set", { nic: "net0" }]] as const) {
      for (const firewall of [true, false]) expect((await planAndRun(command, ["100"], { ...own, firewall })).join(" "), command).toContain(`--firewall ${firewall}`);
    }
  });

  // SPECSFY: AC-020
  test("AC-020 what deletes data needs the typed text, and detaching a disk does not", async () => {
    await start();
    for (const [command, args, options, typed] of [
      ["image remove", [ISO], {}, ISO],
      ["guest disk remove", ["100"], { disk: "scsi1", destroy: true }, "100"],
      ["guest disk remove", ["100"], { disk: "unused0" }, "100"],
    ] as const) {
      for (const extra of [{}, { confirm: "outro" }, { confirm: true }]) {
        const planned = await operate(command, [...args], { ...options, ...extra });
        const refused = await operate(command, [...args], { ...options, ...extra }, { confirm: true, plan_id: planned.json.data.id });
        expect([refused.status, refused.json.error.code, refused.json.error.details.option], command).toEqual([400, "invalid_argument", "--confirm"]);
      }
      expect((await planAndRun(command, [...args], { ...options, confirm: typed })).join(" ")).toContain(`--confirm ${typed}`);
    }
    expect(await planAndRun("guest disk remove", ["100"], { disk: "scsi1" })).toEqual(["guest", "disk", "remove", "100", "--disk", "scsi1", "--yes", "--json"]);
    expect(await planAndRun("guest nic remove", ["100"], { nic: "net0" })).toEqual(["guest", "nic", "remove", "100", "--nic", "net0", "--yes", "--json"]);
  });
});

describe("errors of the catalog and of the operations", () => {
  // SPECSFY: AC-021
  test("AC-021 without a session or a key it is 401 and nothing reaches the server", async () => {
    await start();
    add("casa");
    const reply = await fx.call("GET", catalogUrl("casa"), { auth: "none" });
    expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 an unknown connection or node is 404 with what is missing", async () => {
    await start();
    add("casa");
    const connection = await fx.call("GET", catalogUrl("nada"));
    expect([connection.status, connection.json.error.code]).toEqual([404, "connection_not_found"]);
    expect(requests).toEqual([]);
    const node = await fx.call("GET", catalogUrl("casa", "?node=pve9"));
    expect([node.status, node.json.error.code]).toEqual([404, "not_found"]);
    expect(node.json.error.message).toContain("pve1");
  });

  // SPECSFY: AC-021
  test("AC-021 a server or a node that does not answer is 502 with the kind, and a token without permission 403", async () => {
    await start();
    add("casa");
    add("escritorio", "down-office");
    add("negada", "denied-home");
    for (const url of [catalogUrl("escritorio"), catalogUrl("casa", "?node=pve2")]) {
      const down = await fx.call("GET", url);
      expect([down.status, down.json.error.code, down.json.error.details.kind], url).toEqual([502, "unreachable", "unreachable"]);
      expect(down.text).not.toContain("test-secret-0000");
    }
    const denied = await fx.call("GET", catalogUrl("negada"));
    expect([denied.status, denied.json.error.code]).toEqual([403, "permission"]);
  });

  // SPECSFY: AC-021
  test("AC-021 an option that the command does not have is 400 and nothing runs", async () => {
    await start();
    for (const [command, args, options, option] of [
      ["guest disk add", ["100"], { storage: "local-lvm", size: 50, password: "senha-de-teste" }, "--password"],
      ["guest disk remove", ["100"], { disk: "scsi1", timeout: 60 }, "--timeout"],
      ["guest nic add", ["100"], { bridge: "vmbr0", nic: "net3" }, "--nic"],
      ["guest nic set", ["100"], { nic: "net0", timeout: 60 }, "--timeout"],
      ["guest nic remove", ["100"], { nic: "net0", confirm: "100" }, "--confirm"],
      ["image download", [], { ...DOWNLOAD, confirm: "x" }, "--confirm"],
      ["image remove", [ISO], { storage: "local" }, "--storage"],
    ] as const) {
      const reply = await operate(command, [...args], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], command).toEqual([400, "unknown_option", option]);
      expect(reply.text).not.toContain("senha-de-teste");
    }
    expect(fx.exec.runs).toEqual([]);
    expect(fx.db.query("SELECT id FROM operations").all()).toEqual([]);
  });

  // SPECSFY: AC-021
  test("AC-021 the route does not exist in an edition without Proxmox", async () => {
    await start("macos");
    expect((await fx.call("GET", catalogUrl("casa"))).status).toBe(404);
    expect(requests).toEqual([]);
  });
});
