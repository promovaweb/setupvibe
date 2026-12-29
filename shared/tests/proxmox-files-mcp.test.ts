/**
 * Files of Proxmox in the MCP: the read and the changes, by default only
 * planned, the closed schemas without the content of a file, the parity with
 * the commands and what only a person asks for (spec 0104, AC-015 to AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxUpload, PveshRun } from "../proxmox/transport";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const READ = "proxmox_files";
const ACTION = "proxmox_files_action";
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
const READ_COMMANDS = { "image list": "images", "image targets": "image-targets", "snippet list": "snippets", "snippet show": "snippets/content" };
const OPERATIONS: Record<string, string | undefined> = { "image download": "--yes", "image template": "--yes", "image remove": undefined, "snippet remove": "--yes", "guest cloudinit set": "--yes" };
const OWN_ROUTES = { "image upload": "POST /api/v1/proxmox/:connection/images/upload", "snippet write": "PUT /api/v1/proxmox/:connection/snippets/content" };
const PASSWORD = "S3nha-do-Snippet";
const DISK = "local:import/noble.qcow2";
const BASE = "local:snippets/base.yaml";
const FREE = "local:snippets/free.yaml";
const TEMPLATE = { resource: "template", action: "create", volume: DISK, name: "ubuntu-24-04", storage: "local-lvm" };

type Row = Record<string, any>;

const DEFINITIONS = [
  { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,import,snippets" },
  { storage: "local-lvm", type: "lvmthin", content: "images,rootdir" },
];
const VOLUMES: Row[] = [
  { volid: "local:iso/debian.iso", content: "iso", size: 700 }, { volid: DISK, content: "import", format: "qcow2", size: 600 },
  { volid: BASE, content: "snippets", size: 210 }, { volid: FREE, content: "snippets", size: 80 },
];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; form: Record<string, string> }>;
let uploads: string[];
let written: Record<string, string>;
let calls: string[][];
let clients: Client[];
let image: string;
let snippet: string;
const sent = () => requests.filter((r) => !r.line.startsWith("GET")).map((r) => [r.line, r.form]);

/** Simulated cluster of one node, as in proxmox-files-api.test.ts. */
function handle(method: string, path: string, form: Record<string, string>): Response {
  requests.push({ line: `${method} ${path}`, form });
  const ok = (data: unknown = null) => Response.json({ data });
  const upid = (type: string) => ok(`UPID:pve1:0001:0002:0003:${type}::root@pam:`);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "10.0.0.1", local: 1, online: 1 }]);
  if (path === "/cluster/nextid") return ok("901");
  if (path === "/cluster/resources") return ok(form.type === "storage" ? DEFINITIONS.map((d) => ({ node: "pve1", storage: d.storage, plugintype: d.type, content: d.content, shared: 0, status: "available" })) : [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }]);
  if (path === "/storage") return ok(DEFINITIONS);
  if (/^\/storage\/[^/]+$/.test(path)) return ok(DEFINITIONS.find((d) => path.endsWith(`/${d.storage}`)));
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "storage") return ok(DEFINITIONS.map((d) => ({ storage: d.storage, active: 1, enabled: 1, total: 2_000_000_000, used: 1_000_000_000, avail: 1_000_000_000 })));
  if (rest === "network") return ok([{ iface: "vmbr0", active: 1 }]);
  const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
  if (storage) return ok(VOLUMES.filter((v) => v.volid.startsWith(`${storage}:`) && (form.content === undefined || v.content === form.content)));
  if (method === "GET" && rest === `storage/local/content/${DISK}`) return ok({ size: 3 * 1024 ** 3, format: "qcow2" });
  if (method === "DELETE" && /^storage\/[^/]+\/content\/.+/.test(rest)) return upid("imgdel");
  if (method === "POST" && /^storage\/[^/]+\/(upload|download-url)$/.test(rest)) return upid("imgcopy");
  if (method === "POST" && rest === "qemu") return upid("qmcreate");
  if (/^qemu\/\d+\/template$/.test(rest)) return upid("qmtemplate");
  if (rest === "qemu/100/cloudinit") return ok(method === "GET" ? [] : null);
  if (rest === "qemu/100/config") return method === "GET" ? ok({ name: "web", ide2: "local-lvm:vm-100-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", cicustom: `user=${BASE}` }) : upid("qmconfig");
  if (rest === "qemu/100/status/current") return ok({ status: "stopped" });
  return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
}
const pathOf = (url: string) => decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""));
const upload: ProxmoxUpload = async (url, init) => {
  const form = await new Response(init.body, { headers: { "Content-Type": init.headers["Content-Type"]! } }).formData();
  const fields: Record<string, string> = {};
  for (const [name, value] of form.entries()) {
    if (typeof value === "string") fields[name] = value;
    else {
      fields[name] = value.name;
      uploads.push(await value.text());
    }
  }
  return handle("POST", pathOf(url), fields);
};
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
/** The node of a local connection: `install` copies the file, and `mv` gives it its name. */
const node: PveshRun = async (argv) => {
  const done = { code: 0, stdout: "", stderr: "" };
  const [program, ...rest] = argv;
  if (program === "install") written[rest.at(-1)!] = await Bun.file(rest.at(-2)!).text();
  if (program === "mv") {
    written[rest.at(-1)!] = written[rest.at(-2)!]!;
    delete written[rest.at(-2)!];
  }
  if (program !== "pvesh") return done;
  const form = Object.fromEntries(argv.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
  const body = (await handle(VERBS[argv[1]!]!, argv[2]!, form).json()) as { data: unknown; message?: string };
  return body.message ? { code: 2, stdout: "", stderr: body.message } : { ...done, stdout: JSON.stringify(body.data) };
};

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (url: string, init: { method: string; body?: string }) => handle(init.method, pathOf(url), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search)));
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, upload, run: node, isRoot: () => true, which: () => true, sleep: async () => {} })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory: the SDK checks each call against the schema, as over stdio. */
async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect())).callTool({ name, arguments: input })) as unknown as Reply;
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, { connection: "casa", ...input }, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-files-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
  image = join(home, "debian-13.iso");
  snippet = join(home, "user.yaml");
  writeFileSync(image, "conteudo-da-imagem");
  writeFileSync(snippet, `#cloud-config\npassword: ${PASSWORD}\n`);
  requests = [];
  uploads = [];
  written = {};
  calls = [];
  clients = [];
});
afterEach(async () => {
  for (const client of clients) await client.close();
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** Each read with the words of its command. */
const READS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "images" }, ["image", "list"]], [{ resource: "images", kind: "disk" }, ["image", "list", "--kind", "disk"]], [{ resource: "images", kind: "iso", storage: "local", node: "pve1" }, ["image", "list", "--kind", "iso", "--storage", "local", "--node", "pve1"]],
  [{ resource: "targets" }, ["image", "targets"]], [{ resource: "targets", node: "pve1" }, ["image", "targets", "--node", "pve1"]],
  [{ resource: "snippets" }, ["snippet", "list"]], [{ resource: "snippets", storage: "local", node: "pve1" }, ["snippet", "list", "--storage", "local", "--node", "pve1"]],
];
/** A call of each action. */
const actions = (): Array<Record<string, unknown>> => [
  { resource: "image", action: "upload", path: image, node: "pve1", storage: "local" }, { resource: "image", action: "download", url: "https://example.org/noble.qcow2", node: "pve1", storage: "local", filename: "novo.qcow2" },
  { resource: "image", action: "remove", volume: DISK, confirm_name: DISK }, TEMPLATE, { connection: "no", resource: "snippet", action: "write", path: snippet, name: "novo.yaml", storage: "local" },
  { resource: "snippet", action: "remove", volume: FREE }, { resource: "cloudinit", action: "set", vmid: 100, custom_user: FREE },
];

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 112", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(54);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools).toHaveLength(112);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command", async () => {
    const client = await connect();
    for (const [input, argv] of READS) {
      const data = succeeded(await call(READ, { connection: "casa", ...input }, client));
      expect(calls.at(-1)!.slice(0, 4), JSON.stringify(input)).toEqual(["server", "proxmox", ...argv.slice(0, 2)]);
      expect(data).toEqual((await runCli(["server", "proxmox", ...argv, "--connection", "casa"])).envelope!.data);
    }
    expect(succeeded(await call(READ, { connection: "casa", resource: "images", kind: "disk" }, client)).images).toMatchObject([{ volume: DISK, kind: "disk", format: "qcow2" }]);
    expect(succeeded(await call(READ, { connection: "casa", resource: "snippets" }, client)).snippets).toMatchObject([{ volume: BASE, usedBy: [{ vmid: 100 }] }, { volume: FREE, usedBy: [] }]);
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 a filter that the resource does not have and a field out of the schema are refused", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "targets", kind: "iso" }, "targets does not take kind"], [{ resource: "targets", storage: "local" }, "targets does not take storage"], [{ resource: "snippets", kind: "disk" }, "snippets does not take kind"],
      [{}, "resource"], [{ resource: "content" }, "resource"], [{ resource: "images", kind: "ova" }, "kind"], [{ resource: "images", node: "--json" }, "node"], [{ resource: "snippets", volume: BASE }, "volume"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await call(READ, input, client), text);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes, without a content", async () => {
    const stdio = await connect();
    const write = { connection: "no", resource: "snippet", action: "write", path: snippet, name: "novo.yaml", storage: "local", ...REAL };
    const inputs = [[READ, { connection: "casa", resource: "snippets" }], [READ, { connection: "casa", resource: "images", kind: "disk" }], [ACTION, { connection: "casa", ...TEMPLATE }], [ACTION, write]] as const;
    for (const [name, input] of inputs) succeeded(await call(name, input, stdio));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT * FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "snippet", "write"]]]);
      expect(JSON.stringify(runs) + fx.log()).not.toContain(PASSWORD);
    } finally {
      await fx.stop();
    }
  });
});

describe("actions with a plan", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run the answer is the plan and nothing is saved", async () => {
    const client = await connect();
    expect(succeeded(await action(TEMPLATE, client))).toMatchObject({ dryRun: true, plan: { name: "ubuntu-24-04", storage: "local-lvm" } });
    // `confirm` alone does not run anything.
    for (const input of actions()) expect(succeeded(await action({ ...input, confirm: true }, client)), JSON.stringify(input)).toMatchObject({ dryRun: true });
    expect(new Set(calls.map((argv) => argv.at(-1)))).toEqual(new Set(["--dry-run"]));
    expect([sent(), uploads, written]).toEqual([[], [], {}]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    const client = await connect();
    const content = "/nodes/pve1/storage/local/content";
    for (const [input, lines] of [
      [{ ...TEMPLATE, node: "pve1", vmid: 9000, memory: 4096, cores: 4, bridge: "vmbr0", disk_size: 20, no_agent: true, no_template: true, timeout: 900 }, [["POST /nodes/pve1/qemu", expect.objectContaining({ vmid: "9000", name: "ubuntu-24-04", memory: "4096", cores: "4" })], ["PUT /nodes/pve1/qemu/9000/resize", { disk: "scsi0", size: "20G" }]]],
      [TEMPLATE, [["POST /nodes/pve1/qemu", expect.objectContaining({ vmid: "901", scsi0: `local-lvm:0,import-from=${DISK}` })], ["POST /nodes/pve1/qemu/901/template", {}]]],
      [{ resource: "image", action: "download", url: "https://example.org/n.qcow2", node: "pve1", storage: "local", filename: "novo.qcow2", kind: "disk", checksum: "ab", checksum_algorithm: "sha256", timeout: 60 }, [["POST /nodes/pve1/storage/local/download-url", { content: "import", filename: "novo.qcow2", url: "https://example.org/n.qcow2", checksum: "ab", "checksum-algorithm": "sha256" }]]],
      [{ resource: "image", action: "remove", volume: DISK, node: "pve1", confirm_name: DISK }, [[`DELETE ${content}/${DISK}`, {}]]],
      [{ resource: "snippet", action: "remove", volume: FREE, node: "pve1" }, [[`DELETE ${content}/${FREE}`, {}]]],
      [{ resource: "cloudinit", action: "set", vmid: 100, custom_user: "", custom_network: FREE, custom_meta: BASE, custom_vendor: FREE, no_regenerate: true }, [["POST /nodes/pve1/qemu/100/config", { cicustom: `network=${FREE},meta=${BASE},vendor=${FREE}` }]]],
    ] as Array<[Record<string, unknown>, unknown]>) {
      requests = [];
      succeeded(await action({ ...input, ...REAL }, client));
      expect(sent(), JSON.stringify(input)).toEqual(lines as never);
    }
  });

  // SPECSFY: AC-016
  test("AC-016 the upload goes by the path on this machine, and its content is in no call and in no answer", async () => {
    const client = await connect();
    const reply = await action({ resource: "image", action: "upload", path: image, node: "pve1", storage: "local", filename: "outro.iso", kind: "iso", checksum: "ab", checksum_algorithm: "sha256", timeout: 60, ...REAL }, client);
    expect(succeeded(reply)).toMatchObject({ volume: "local:iso/outro.iso", changed: true });
    expect(uploads).toEqual(["conteudo-da-imagem"]);
    expect(sent()).toEqual([["POST /nodes/pve1/storage/local/upload", { content: "iso", filename: "outro.iso", checksum: "ab", "checksum-algorithm": "sha256" }]]);
    expect(calls.at(-1)).toContain(image);
    expect(JSON.stringify([reply, calls])).not.toContain("conteudo-da-imagem");
  });

  // SPECSFY: AC-016
  test("AC-016 a snippet is saved from a path, never read, and a content is refused without repeating it", async () => {
    const client = await connect();
    const write = { connection: "no", resource: "snippet", action: "write", path: snippet, name: "novo.yaml", storage: "local", node: "pve1" };
    const reply = await action({ ...write, ...REAL }, client);
    expect(succeeded(reply)).toMatchObject({ changed: true });
    expect(written).toEqual({ "/var/lib/vz/snippets/novo.yaml": `#cloud-config\npassword: ${PASSWORD}\n` });
    const before = calls.length;
    const refused: Reply[] = [];
    for (const field of ["content", "text", "data", "body"]) {
      refused.push(await action({ ...write, [field]: PASSWORD, ...REAL }, client));
      refusedBy(refused.at(-1)!, field, "path");
    }
    for (const input of [{ resource: "snippet", action: "show", volume: BASE }, { resource: "snippet", action: "read", volume: BASE }]) refusedBy(await action(input, client), "action");
    refusedBy(await call(READ, { resource: "snippets", volume: BASE, reveal: true }, client), "reveal");
    expect(calls).toHaveLength(before);
    expect(JSON.stringify([reply, refused, calls])).not.toContain(PASSWORD);
    for (const tool of (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name))) expect(Object.keys(tool.inputSchema.properties!).filter((f) => /content|text|body|data|overwrite|force|reveal/.test(f)), tool.name).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a field of another action is refused, not ignored, also when false or empty, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = {
      path: "/tmp/a.iso", url: "https://example.org/a.iso", volume: DISK, name: "x1", node: "pve1", storage: "local", filename: "a.iso", kind: "iso", checksum: "ab", checksum_algorithm: "sha256", timeout: 60,
      vmid: 100, memory: 512, cores: 1, bridge: "vmbr0", disk_size: 10, no_agent: false, no_template: false, custom_user: "", custom_network: "", custom_meta: "", custom_vendor: "", no_regenerate: false, confirm_name: "x",
    };
    const file = ["node", "storage", "filename", "kind", "checksum", "checksum_algorithm", "timeout"];
    for (const [resource, what, own] of [
      ["image", "upload", ["path", ...file]], ["image", "download", ["url", ...file]], ["image", "remove", ["volume", "node", "confirm_name"]],
      ["template", "create", ["volume", "name", "storage", "node", "vmid", "memory", "cores", "bridge", "disk_size", "no_agent", "no_template", "timeout"]],
      ["snippet", "write", ["path", "name", "storage", "node"]], ["snippet", "remove", ["volume", "node"]], ["cloudinit", "set", ["vmid", "custom_user", "custom_network", "custom_meta", "custom_vendor", "no_regenerate"]],
    ] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource, action: what, [field]: values[field] }, client), `${resource} ${what} does not take ${field}`);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "resource", ...Object.keys(values)].sort());
    expect(calls).toEqual([]);
  });
});

describe("editions, parity and refusals", () => {
  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const [name, input] of [[READ, { resource: "images" }], [ACTION, TEMPLATE]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the commands of images and snippets in the four editions, each one with its route or operation", async () => {
    for (const edition of WITH) {
      const { actions: rows } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const row = (name: string) => rows.find((a) => (a.command?.join(" ") ?? a.label) === `proxmox ${name}`);
      for (const name of [...Object.keys(READ_COMMANDS), ...Object.keys(OPERATIONS), ...Object.keys(OWN_ROUTES)]) expect(commandShape(edition, ["proxmox", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
      for (const [name, route] of Object.entries(READ_COMMANDS)) expect(row(name), `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/${route}`, changes: false });
      for (const [name, option] of Object.entries(OPERATIONS)) expect(row(name), `${edition} ${name}`).toMatchObject({ operation: true, changes: true, ...(option ? { required: [option] } : {}) });
      for (const [name, route] of Object.entries(OWN_ROUTES)) {
        expect(row(name), `${edition} ${name}`).toMatchObject({ route, changes: true });
        expect(row(name)!.operation, name).toBeUndefined();
      }
    }
    const client = await connect();
    for (const [input] of READS) await call(READ, { connection: "casa", ...input }, client);
    for (const input of actions()) await action(input, client);
    // All but the content of a snippet, which no agent reads.
    const names = [...Object.keys(READ_COMMANDS), ...Object.keys(OPERATIONS), ...Object.keys(OWN_ROUTES)];
    expect([...new Set(calls.map((argv) => names.find((name) => argv.slice(2).join(" ").startsWith(name))))].sort()).toEqual(names.filter((n) => n !== "snippet show").sort());
  });

  // SPECSFY: AC-017
  test("AC-017 overwrite, force and reveal are left to a person, in the CLI, in the TUI or in the web", async () => {
    const client = await connect();
    for (const field of ["overwrite", "force", "reveal"]) for (const value of [true, false]) for (const input of actions()) refusedBy(await action({ ...input, [field]: value, ...REAL }, client), field, "CLI", "TUI", "web");
    expect(calls).toEqual([]);
    // What would need one of them says the same.
    const write = { connection: "no", resource: "snippet", action: "write", path: snippet, name: "base.yaml", storage: "local" };
    for (const input of [{ resource: "image", action: "upload", path: image, node: "pve1", storage: "local", filename: "debian.iso" }, write, { resource: "snippet", action: "remove", volume: BASE }]) refusedBy(await action({ ...input, ...REAL }, client), "A person", "TUI", "web");
    expect([sent(), uploads, written]).toEqual([[], [], {}]);
    // The plan tells it before.
    expect((await action(write, client)).structuredContent).toMatchObject({ data: { plan: { exists: true } }, note: expect.stringContaining("person") });
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, a real run needs confirm, and a removed image its name", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "image" }, "action"], [{ action: "remove", volume: FREE }, "resource"], [{ resource: "image", action: "upload" }, "needs path and node and storage"], [{ resource: "image", action: "download", node: "pve1", storage: "local" }, "needs url"], [{ resource: "image", action: "remove" }, "needs volume"],
      [{ resource: "template", action: "create", volume: DISK }, "needs name and storage"], [{ resource: "snippet", action: "write", path: snippet }, "needs name and storage"], [{ resource: "snippet", action: "remove" }, "needs volume"], [{ resource: "cloudinit", action: "set" }, "needs vmid"], [{ resource: "cloudinit", action: "set", vmid: 100 }, "Nothing to change"],
      [{ resource: "image", action: "upload", path: "debian.iso", node: "pve1", storage: "local" }, "whole path"], [{ resource: "snippet", action: "write", path: "user.yaml", name: "a.yaml", storage: "local" }, "whole path"],
      [{ resource: "image", action: "write" }, "image takes upload, download, remove, not write"], [{ resource: "template", action: "remove" }, "template takes create, not remove"], [{ resource: "snippet", action: "upload" }, "snippet takes write, remove, not upload"], [{ resource: "cloudinit", action: "remove" }, "cloudinit takes set, not remove"],
      [{ resource: "image", action: "remove", volume: DISK, ...REAL }, "confirm_name"], [{ resource: "image", action: "remove", volume: DISK, confirm_name: "outra", ...REAL }, "confirm_name"],
      ...actions().map((input) => [{ ...input, dry_run: false }, "confirm: true"]),
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "image", action: "upload", path: join(home, "notas.txt"), node: "pve1", storage: "local" }, "notas.txt"], [{ resource: "image", action: "upload", path: join(home, "nada.iso"), node: "pve1", storage: "local" }, "nada.iso"], [{ resource: "image", action: "upload", path: image, node: "pve1", storage: "local", filename: "a.txt" }, ".iso"],
      [{ ...TEMPLATE, volume: "local:iso/debian.iso" }, "not a disk image"], [{ resource: "snippet", action: "write", path: snippet, name: "a.yaml", storage: "local" }, "/var/lib/vz/snippets/a.yaml"], [{ resource: "snippet", action: "remove", volume: "local:snippets/nada.yaml" }, "There is no snippet"], [{ resource: "cloudinit", action: "set", vmid: 100, custom_user: "local:snippets/nada.yaml" }, "does not exist"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action({ ...input, ...REAL }, client), text);
    expect([sent(), uploads, written]).toEqual([[], [], {}]);
  });
});
