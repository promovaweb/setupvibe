/**
 * HTTP API of the files of Proxmox: the reads, the upload that goes through in
 * pieces, the content of a snippet, the operations, the OpenAPI document and the
 * refusals (spec 0104, AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { request as httpRequest, type ClientRequest } from "node:http";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch, ProxmoxUpload, PveshRun } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { checkMutation } from "../service/auth/guard";
import { SESSION_COOKIE, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const DISK = "local:import/noble.qcow2";
const BASE = "local:snippets/base.yaml";
const FREE = "local:snippets/free.yaml";
const PASSWORD = "S3nha-do-Snippet";
const USER_DATA = `#cloud-config\nuser: ana\npassword: ${PASSWORD}\n`;
const UPLOAD = "POST /nodes/pve1/storage/local/upload";
const HERE = "node=pve1&storage=local";

type Row = Record<string, any>;

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: Array<{ line: string; form: Record<string, string> }>;
let failure: number | "down" | undefined;
let volumes: Row[];
/** Bytes that reached the fake Proxmox, by piece, and what the form had besides the file. */
let pieces: number[];
let uploaded: { fields: Record<string, string>; body: string } | undefined;
/** Set when the upload to Proxmox was cut. */
let cut: boolean;
/** Holds the task of the upload open until the test lets it end. */
let taskOpen: boolean;
/** Commands and files of the fake node. */
let argv: string[];
let files: Record<string, string>;
const writes = () => requests.filter((r) => !r.line.startsWith("GET")).map((r) => [r.line, r.form]);

const DEFINITIONS = [
  { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,import,snippets" },
  { storage: "local-lvm", type: "lvmthin", content: "images,rootdir" },
];

/** Simulated cluster of one node. */
function handle(method: string, path: string, form: Record<string, string>): Response {
  requests.push({ line: `${method} ${path}`, form });
  if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
  const ok = (data: unknown = null) => Response.json({ data });
  const upid = (type: string) => ok(`UPID:pve1:0001:0002:0003:${type}::root@pam:`);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "10.0.0.1", local: 1, online: 1 }]);
  if (path === "/cluster/nextid") return ok("901");
  if (path === "/cluster/resources") return ok(form.type === "storage" ? DEFINITIONS.map((d) => ({ node: "pve1", storage: d.storage, plugintype: d.type, content: d.content, shared: 0, status: "available" })) : [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }]);
  if (path === "/storage") return ok(DEFINITIONS);
  if (/^\/storage\/[^/]+$/.test(path)) return ok(DEFINITIONS.find((d) => path.endsWith(`/${d.storage}`)));
  if (path.includes("/tasks/")) return ok(taskOpen ? { status: "running" } : { status: "stopped", exitstatus: "OK" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "storage") return ok(DEFINITIONS.map((d) => ({ storage: d.storage, active: 1, enabled: 1, total: 2_000_000_000, used: 1_000_000_000, avail: 1_000_000_000 })));
  if (rest === "network") return ok([{ iface: "vmbr0", active: 1 }]);
  const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
  if (storage) return ok(volumes.filter((v) => v.volid.startsWith(`${storage}:`) && (form.content === undefined || v.content === form.content)));
  if (method === "GET" && rest === `storage/local/content/${DISK}`) return ok({ size: 3 * 1024 ** 3, format: "qcow2" });
  if (method === "DELETE" && /^storage\/[^/]+\/content\/.+/.test(rest)) return upid("imgdel");
  if (method === "POST" && /^storage\/[^/]+\/(upload|download-url)$/.test(rest)) return upid("imgcopy");
  if (method === "POST" && rest === "qemu") return upid("qmcreate");
  if (/^qemu\/\d+\/template$/.test(rest)) return upid("qmtemplate");
  if (rest === "qemu/100/cloudinit") return ok(method === "GET" ? [] : null);
  if (rest === "qemu/100/config") return method === "GET" ? ok({ name: "web", ide2: "local-lvm:vm-100-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", cicustom: `user=${BASE},network=local:snippets/gone.yaml` }) : upid("qmconfig");
  if (rest === "qemu/100/status/current") return ok({ status: "stopped" });
  return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
}
const pathOf = (url: string) => decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""));
const pve: ProxmoxFetch = async (url, init) => handle(init.method, pathOf(url), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search)));

/** The upload of Proxmox: it counts the pieces as they come. */
const upload: ProxmoxUpload = async (url, init) => {
  const parts: Uint8Array[] = [];
  try {
    const reader = init.body.getReader();
    for (;;) {
      const aborted = new Promise<never>((_, reject) => init.signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true }));
      aborted.catch(() => {});
      const { done, value } = await Promise.race([reader.read(), aborted]);
      if (done) break;
      parts.push(value);
      pieces.push(value.length);
    }
  } catch (e) {
    cut = true;
    throw e;
  }
  const raw = Buffer.concat(parts);
  expect(init.headers["Content-Length"]).toBe(String(raw.length));
  const form = await new Response(raw, { headers: { "Content-Type": init.headers["Content-Type"]! } }).formData();
  const fields: Record<string, string> = {};
  let body = "";
  for (const [name, value] of form.entries()) {
    if (typeof value === "string") fields[name] = value;
    else {
      fields[name] = value.name;
      body = await value.text();
    }
  }
  uploaded = { fields, body };
  return handle("POST", pathOf(url), fields);
};

const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
/** The node of a local connection: `pvesh`, and the programs that write a file. */
const node: PveshRun = async (command, { input }) => {
  argv.push(command.join(" "));
  const done = { code: 0, stdout: "", stderr: "" };
  const [program, ...rest] = command;
  if (program === "cat") return { ...done, stdout: USER_DATA };
  if (program === "dd") {
    try {
      files[rest.find((word) => word.startsWith("of="))!.slice(3)] = await new Response(input).text();
    } catch (e) {
      return { code: 1, stdout: "", stderr: String(e) };
    }
  }
  if (program === "install") files[rest.at(-1)!] = "";
  if (program === "rm") delete files[rest.at(-1)!];
  if (program === "mv") {
    files[rest.at(-1)!] = files[rest.at(-2)!]!;
    delete files[rest.at(-2)!];
  }
  if (program !== "pvesh") return done;
  const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
  const body = (await handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
  return body.message ? { code: 2, stdout: "", stderr: body.message } : { ...done, stdout: JSON.stringify(body.data) };
};
const DEPS = { fetch: pve, upload, run: node, isRoot: () => true, which: () => true, sleep: () => Bun.sleep(1) };

/** Runs the words after the edition in the registered command. */
async function runCommand(words: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, ...DEPS })] } as Command;
  const { command, args, options, path } = parse(root, words);
  return (await withEdition("server", () => command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process. */
const realCommand: Executor = (words, onLine) => {
  const done = (async () => {
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(words.slice(1).filter((word) => word !== "--json"));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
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

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
  addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
}
const at = (path: string, connection = "casa") => `/api/v1/proxmox/${connection}/${path}`;
const get = (path: string, connection = "casa", auth?: "none" | "key") => fx.call("GET", at(path, connection), auth ? { auth } : {});
const put = (body: unknown, connection = "no", auth?: "none" | "key") => fx.call("PUT", at("snippets/content", connection), { body, ...(auth ? { auth } : {}) });
const operate = (words: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...words.split(" ")], args, options, ...extra } });

/** Plans and runs an operation, and returns it when it ends. */
async function execute(words: string, args: string[], options: Record<string, unknown>) {
  const planned = await operate(words, args, options, { dry_run: true });
  expect(planned.json.data?.status, planned.text).toBe("planned");
  expect(writes(), words).toEqual([]);
  const run = await operate(words, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

/** An upload whose body the test sends piece by piece. */
function open(query: string, length: number, connection = "casa", headers: Record<string, string> = {}) {
  let request!: ClientRequest;
  const reply = new Promise<{ status: number; text: string; json: any }>((resolve, reject) => {
    request = httpRequest(`${fx.url}${at(`images/upload?${query}`, connection)}`, { method: "POST", headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/octet-stream", "Content-Length": length, ...headers } }, (response) => {
      let text = "";
      response.on("data", (chunk) => (text += chunk)).on("end", () => resolve({ status: response.statusCode!, text, json: JSON.parse(text) }));
    });
    request.on("error", reject);
  });
  reply.catch(() => {});
  return { request, reply };
}
/** The whole upload at once. */
function send(query: string, content: string | Uint8Array, connection?: string) {
  const { request, reply } = open(query, Buffer.byteLength(content), connection);
  request.end(content);
  return reply;
}

const operations = () => fx.db.query("SELECT * FROM operations ORDER BY created_at").all() as Row[];
/** Every file of the data folder, with the database, the run logs and the service log, as text. */
const filesText = () => readdirSync(fx.home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
/** The text is in no answer, operation, event, log, file or command. */
function expectHidden(text: string, ...replies: Array<{ text: string }>) {
  const everything = [...replies.map((r) => r.text), JSON.stringify(operations()), JSON.stringify(fx.db.query("SELECT * FROM operation_events").all()), fx.log(), filesText(), argv.join("\n")].join("\n");
  expect(everything).not.toContain(text);
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  failure = undefined;
  volumes = [
    { volid: "local:iso/debian.iso", content: "iso", size: 700 }, { volid: "local:vztmpl/debian.tar.zst", content: "vztmpl", size: 90 }, { volid: DISK, content: "import", format: "qcow2", size: 600 },
    { volid: BASE, content: "snippets", size: 210 }, { volid: FREE, content: "snippets", size: 80 },
  ];
  pieces = [];
  uploaded = undefined;
  cut = false;
  taskOpen = false;
  argv = [];
  files = {};
  Object.assign(proxmoxDeps, DEPS);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 images, targets and snippets bring the data of their commands, with the filters", async () => {
    await start();
    for (const [path, words] of [
      ["images", ["image", "list"]], ["images?kind=disk", ["image", "list", "--kind", "disk"]], ["images?kind=iso&storage=local", ["image", "list", "--kind", "iso", "--storage", "local"]],
      ["image-targets", ["image", "targets"]], ["image-targets?node=pve1", ["image", "targets", "--node", "pve1"]],
      ["snippets", ["snippet", "list"]], ["snippets?storage=local&node=pve1", ["snippet", "list", "--storage", "local", "--node", "pve1"]],
    ] as Array<[string, string[]]>) {
      const reply = await get(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(JSON.parse(JSON.stringify((await runCommand(["proxmox", ...words, "--connection", "casa"])).data)));
    }
    expect((await get("images")).json.data.images.map((i: Row) => [i.kind, i.volume, i.format])).toEqual([["disk", DISK, "qcow2"], ["iso", "local:iso/debian.iso", undefined], ["template", "local:vztmpl/debian.tar.zst", undefined]]);
    expect((await get("image-targets")).json.data.targets).toMatchObject([{ node: "pve1", storage: "local", contents: ["iso", "vztmpl", "import", "snippets"], folderBased: true, availableBytes: 1_000_000_000 }]);
    expect((await get("snippets")).json.data.snippets).toMatchObject([{ volume: BASE, usedBy: [{ vmid: 100, name: "web", parts: ["user"] }] }, { volume: FREE, usedBy: [] }]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the content of a snippet comes masked, only with a session, and by a token is 409 with the path", async () => {
    await start();
    const reply = await get(`snippets/content?volume=${BASE}`, "no");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toMatchObject({ connection: "no", snippet: { volume: BASE, node: "pve1", path: "/var/lib/vz/snippets/base.yaml", masked: true } });
    expect(reply.json.data.snippet.content).toContain("user: ana");
    expectHidden(PASSWORD, reply);
    // Nobody can ask for the passwords here.
    expect((await get(`snippets/content?volume=${BASE}&reveal=true`, "no")).status).toBe(400);
    requests = [];
    const token = await get(`snippets/content?volume=${BASE}`);
    expect([token.status, token.json.error.code, token.json.error.details.path]).toEqual([409, "conflict", "/var/lib/vz/snippets/base.yaml"]);
    expect(requests).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the VM tells its own files by part, beside the text that was there", async () => {
    await start();
    const { cloudInit } = (await get("guests/100")).json.data.guest;
    expect(cloudInit.custom).toBe(`user=${BASE},network=local:snippets/gone.yaml`);
    expect(cloudInit.customFiles).toEqual({ user: { volume: BASE, exists: true }, network: { volume: "local:snippets/gone.yaml", exists: false }, meta: null, vendor: null });
  });

  // SPECSFY: AC-012
  test("AC-012 the document has the routes, their parameters, the binary body and every field of the reads", async () => {
    await start();
    const bodies: Record<string, any> = {};
    for (const [path, reply] of [["images", "images?kind=disk"], ["image-targets", "image-targets"], ["snippets", "snippets"]] as const) bodies[path] = (await get(reply)).json.data;
    bodies["snippets/content"] = (await get(`snippets/content?volume=${BASE}`, "no")).json.data;
    const compare = (schema: any, data: any, where: string) => {
      if (Array.isArray(data)) {
        if (data.length && typeof data[0] === "object") compare(schema.items, data[0], `${where}[]`);
        return;
      }
      expect(Object.keys(schema.properties).sort(), where).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(schema.properties as Record<string, any>)) {
        if (name !== "connection" && !where.startsWith("images")) expect(field.description, `${where}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${where}.${name}`);
      }
    };
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const route = (path: string) => paths[`/api/v1/proxmox/{connection}/${path}`];
      const parameters = (operation: any) => operation.parameters.map((p: { name: string }) => p.name).sort();
      for (const [path, body] of Object.entries(bodies)) {
        const { get: read } = route(path);
        expect(read.summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(read.responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        compare(read.responses["200"].content["application/json"].schema.properties.data, body, path);
      }
      expect(parameters(route("images").get)).toEqual(["connection", "kind", "node", "storage"]);
      expect(route("images").get.parameters.find((p: Row) => p.name === "kind").schema.enum).toEqual(["iso", "template", "disk"]);
      expect(parameters(route("image-targets").get)).toEqual(["connection", "node"]);
      expect(parameters(route("snippets").get)).toEqual(["connection", "node", "storage"]);
      expect(parameters(route("snippets/content").get)).toEqual(["connection", "node", "volume"]);
      expect(Object.keys(route("snippets/content").get.responses)).toContain("409");
      const { post } = route("images/upload");
      expect(parameters(post)).toEqual(["checksum", "checksum_algorithm", "connection", "dry_run", "filename", "kind", "node", "overwrite", "size", "storage"]);
      expect(post.requestBody.content).toEqual({ "application/octet-stream": { schema: { type: "string", format: "binary" } } });
      expect(Object.keys(post.responses)).toEqual(expect.arrayContaining(["200", "201", "400", "401", "403", "404", "409", "411", "502"]));
      const { put: write } = route("snippets/content");
      const fields = write.requestBody.content["application/json"].schema.properties;
      expect(Object.keys(fields).sort()).toEqual(["content", "dry_run", "name", "node", "overwrite", "storage"]);
      expect(fields.content.writeOnly).toBe(true);
      expect(Object.keys(write.responses)).toEqual(expect.arrayContaining(["200", "400", "403", "409", "413", "502"]));
      expect(write.description).toContain("never stored");
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => /snippets|image-targets|images\/upload/.test(p)), edition).toEqual([]);
  });
});

describe("upload", () => {
  // SPECSFY: AC-013
  test("AC-013 each piece reaches Proxmox before the client sends the next one, and the answer is the operation", async () => {
    await start();
    const piece = `conteudo-da-imagem-${"x".repeat(60_000)}`;
    const total = piece.length * 5;
    const { request, reply } = open(`${HERE}&filename=debian-13.iso&checksum=abc123&checksum_algorithm=sha256`, total);
    const received = () => pieces.reduce((sum, n) => sum + n, 0);
    for (let sent = 1; sent <= 5; sent++) {
      request.write(piece);
      // Without this piece going through, the client would never send the next.
      await until(() => received() >= piece.length * sent);
    }
    request.end();
    const { status, json, text } = await reply;
    expect(status, text).toBe(201);
    expect(json.data).toMatchObject({ mode: "run", status: "succeeded", command: ["proxmox", "image", "upload"], args: ["debian-13.iso"], exit_code: 0, result: { ok: true, data: { volume: "local:iso/debian-13.iso", changed: true, exitStatus: "OK" } } });
    expect(uploaded!.fields).toEqual({ content: "iso", "checksum-algorithm": "sha256", checksum: "abc123", filename: "debian-13.iso" });
    expect(uploaded!.body.length).toBe(total);
    expect(pieces.length).toBeGreaterThanOrEqual(7);
    expect(Math.max(...pieces)).toBeLessThan(total / 2);
    // The progress is in the events, as in the other long operations.
    const { events } = (await fx.call("GET", `/api/v1/operations/${json.data.id}`)).json.data;
    const progress = events.map((e: Row) => e.event).filter((e: Row) => e.sentBytes !== undefined);
    expect(progress.length).toBeGreaterThanOrEqual(2);
    expect(progress.at(-1)).toMatchObject({ sentBytes: total, totalBytes: total, percent: 100 });
    expect(events.map((e: Row) => e.event.message).join("\n")).toContain("UPID:pve1");
    // Nothing of it stays here.
    expectHidden("conteudo-da-imagem");
  });

  // SPECSFY: AC-013
  test("AC-013 a file above the limits of the other bodies goes through, and those keep theirs", async () => {
    await start();
    const reply = await send(`${HERE}&filename=big.qcow2`, new Uint8Array(12 * 1024 * 1024));
    expect([reply.status, reply.json.data?.status], reply.text.slice(0, 300)).toEqual([201, "succeeded"]);
    expect(uploaded!.fields.content).toBe("import");
    expect((await fx.call("POST", "/api/v1/operations", { raw: `"${"x".repeat(2 * 1024 * 1024)}"` })).status).toBe(413);
  }, 20_000);

  // SPECSFY: AC-013
  test("AC-013 dry_run answers the plan without reading the body, and leaves no operation", async () => {
    await start();
    const { request, reply } = open(`${HERE}&filename=debian-13.iso&dry_run=true`, 5000);
    request.flushHeaders();
    const { status, json, text } = await reply;
    request.destroy();
    expect(status, text).toBe(200);
    expect(json.data).toMatchObject({ connection: "casa", dryRun: true, changed: false, plan: { kind: "iso", file: null, filename: "debian-13.iso", volume: "local:iso/debian-13.iso", sizeBytes: 5000, exists: false } });
    expect([pieces, writes(), operations()]).toEqual([[], [], []]);
  });

  // SPECSFY: AC-013
  test("AC-013 size gives the plan without a body, and is refused in the upload itself", async () => {
    await start();
    const { status, json, text } = await send(`${HERE}&filename=debian-13.iso&dry_run=true&size=5000`, "");
    expect(status, text).toBe(200);
    expect(json.data).toMatchObject({ dryRun: true, changed: false, plan: { volume: "local:iso/debian-13.iso", sizeBytes: 5000, exists: false } });
    for (const query of ["size=5000", "dry_run=true&size=0", "dry_run=true&size=-1", "dry_run=true&size=1.5", "dry_run=true&size=muito", "dry_run=true&size="]) {
      const refused = await send(`${HERE}&filename=debian-13.iso&${query}`, query === "size=5000" ? "novo" : "");
      expect([query, refused.status, refused.json.error.code, refused.json.error.details.field]).toEqual([query, 400, "invalid_argument", "size"]);
    }
    expect([pieces, writes(), operations()]).toEqual([[], [], []]);
  });

  // SPECSFY: AC-013
  test("AC-013 a file that exists needs overwrite=true, and the API key can send too", async () => {
    await start();
    const refused = await send(`${HERE}&filename=debian.iso`, "novo");
    expect([refused.status, refused.json.error.code, refused.json.error.details.field]).toEqual([409, "conflict", "overwrite"]);
    expect((await send(`${HERE}&filename=debian.iso&dry_run=true`, "novo")).json.data.plan).toMatchObject({ exists: true, overwrite: false });
    expect([writes(), operations()]).toEqual([[], []]);
    const { status, json } = await send(`${HERE}&filename=debian.iso&overwrite=true`, "novo");
    expect([status, json.data.status, uploaded!.body]).toEqual([201, "succeeded", "novo"]);
    const { API_KEY } = await import("./fixtures/service-api");
    const { request, reply } = open(`${HERE}&filename=key.iso`, 4, "casa", { Cookie: "", Authorization: `Bearer ${API_KEY}` });
    request.end("novo");
    const byKey = (await reply).json.data;
    expect([byKey.status, byKey.actor]).toEqual(["succeeded", expect.stringContaining("key:")]);
  });

  // SPECSFY: AC-013
  test("AC-013 on a local connection the pieces go into the folder of the storage, under another name until it is whole", async () => {
    await start();
    const sum = new Bun.CryptoHasher("sha256").update("conteudo-local").digest("hex");
    const { status, json, text } = await send(`${HERE}&filename=local.iso&checksum=${sum}&checksum_algorithm=sha256`, "conteudo-local", "no");
    expect([status, json.data?.status], text).toEqual([201, "succeeded"]);
    expect(files).toEqual({ "/var/lib/vz/template/iso/local.iso": "conteudo-local" });
    const wrong = await send(`${HERE}&filename=other.iso&checksum=00&checksum_algorithm=sha256`, "conteudo-local", "no");
    expect([wrong.status, wrong.json.data.status]).toEqual([201, "failed"]);
    expect(wrong.json.data.result.error.message).toContain("checksum");
    // What was half written is gone.
    expect(Object.keys(files)).toEqual(["/var/lib/vz/template/iso/local.iso"]);
    expectHidden("conteudo-local");
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the writes without content, and each one plans and runs", async () => {
    for (const edition of WITH) {
      const names = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && ["image", "snippet"].includes(e.path[1]!)).map((e) => [e.path.slice(1).join(" "), e.dryRun]);
      expect(names.sort(), edition).toEqual([["image download", true], ["image remove", true], ["image template", true], ["snippet remove", true]]);
    }
    await start("server", realCommand);
    for (const [words, args, options, sent] of [
      ["image download", [], { node: "pve1", storage: "local", url: "https://example.org/debian-13.qcow2", kind: "disk" }, [["POST /nodes/pve1/storage/local/download-url", { content: "import", filename: "debian-13.qcow2", url: "https://example.org/debian-13.qcow2" }]]],
      ["image template", [DISK], { name: "ubuntu-24-04", storage: "local-lvm", vmid: 9000 }, [["POST /nodes/pve1/qemu", expect.objectContaining({ vmid: "9000", scsi0: `local-lvm:0,import-from=${DISK}` })], ["POST /nodes/pve1/qemu/9000/template", {}]]],
      ["image remove", [DISK], { confirm: DISK }, [[`DELETE /nodes/pve1/storage/local/content/${DISK}`, {}]]],
      ["snippet remove", [FREE], {}, [[`DELETE /nodes/pve1/storage/local/content/${FREE}`, {}]]],
      ["snippet remove", [BASE], { force: true }, [[`DELETE /nodes/pve1/storage/local/content/${BASE}`, {}]]],
      ["guest cloudinit set", ["100"], { "custom-user": FREE, "custom-network": "", "custom-vendor": BASE, "no-regenerate": true }, [["POST /nodes/pve1/qemu/100/config", { cicustom: `user=${FREE},vendor=${BASE}` }]]],
    ] as Array<[string, string[], Record<string, unknown>, unknown]>) {
      requests = [];
      const done = await execute(words, args, { connection: "casa", ...options });
      expect(done.status, `${words} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(writes(), words).toEqual(sent as never);
    }
  }, 30_000);

  // SPECSFY: AC-013
  test("AC-013 what is refused by its plan ends as the others: 201, failed, with the reason", async () => {
    await start("server", realCommand);
    for (const [words, args, options, text] of [
      ["image template", ["local:iso/debian.iso"], { name: "x", storage: "local-lvm" }, "not a disk image"], ["image template", [DISK], { name: "x", storage: "nada" }, "nada"],
      ["snippet remove", ["local:snippets/nada.yaml"], {}, "There is no snippet"], ["guest cloudinit set", ["100"], { "custom-user": "local:snippets/nada.yaml" }, "does not exist"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(words, args, { connection: "casa", ...options }, { dry_run: true });
      expect([reply.status, reply.json.data?.status], reply.text).toEqual([201, "failed"]);
      expect(reply.json.data.result.error.message).toContain(text);
    }
    // In use, without force: it can be planned and not run.
    const used = await execute("snippet remove", [BASE], { connection: "casa" });
    expect([used.status, used.result.error.message]).toEqual(["failed", expect.stringContaining("VM 100")]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 the upload and the content of a snippet are 400 there, with the route of each one, and nothing is stored", async () => {
    await start();
    for (const [words, args, options, route] of [
      ["image upload", ["/tmp/a.iso"], { node: "pve1", storage: "local" }, "POST /api/v1/proxmox/:connection/images/upload"],
      ["snippet write", ["user.yaml"], { storage: "local", from: "/tmp/user.yaml" }, "PUT /api/v1/proxmox/:connection/snippets/content"],
      ["snippet write", ["user.yaml"], { storage: "local", content: USER_DATA }, "PUT /api/v1/proxmox/:connection/snippets/content"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(words, args, options);
      expect([reply.status, reply.json.error?.code], reply.text).toEqual([400, "invalid_argument"]);
      expect(reply.json.error.message).toContain(route);
      expectHidden(PASSWORD, reply);
    }
    for (const words of ["image targets", "snippet list", "snippet show"]) expect((await operate(words)).json.error?.code, words).toBe("command_not_allowed");
    expect([operations(), fx.exec.runs]).toEqual([[], []]);
  });

  // SPECSFY: AC-013
  test("AC-013 the content of a snippet is saved with a session, and is in nothing that stays", async () => {
    await start();
    const body = { name: "novo.yaml", storage: "local", node: "pve1", content: USER_DATA };
    const planned = await put({ ...body, dry_run: true });
    expect(planned.status, planned.text).toBe(200);
    expect(planned.json.data).toMatchObject({ connection: "no", dryRun: true, changed: false, plan: { volume: "local:snippets/novo.yaml", from: null, sizeBytes: USER_DATA.length, exists: false } });
    expect(files).toEqual({});
    const saved = await put(body);
    expect([saved.status, saved.json.data?.changed], saved.text).toEqual([200, true]);
    expect(files).toEqual({ "/var/lib/vz/snippets/novo.yaml": USER_DATA });
    expect(argv.find((line) => line.startsWith("install"))).toContain("-m 0600");
    const exists = await put({ ...body, name: "base.yaml" });
    expect([exists.status, exists.json.error.code, exists.json.error.details.field]).toEqual([409, "conflict", "overwrite"]);
    const replaced = await put({ ...body, name: "base.yaml", overwrite: true });
    expect(replaced.json.data.plan).toMatchObject({ exists: true, usedBy: [{ vmid: 100 }] });
    expect(filesText()).toContain("snippet write");
    expectHidden(PASSWORD, planned, saved, exists, replaced);
    expect(operations()).toEqual([]);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 each request has its status and code, and writes nothing", async () => {
    await start();
    const iso = `${HERE}&filename=a.iso`;
    for (const [reply, status, code, field] of [
      [await get("images", "casa", "none"), 401, "session_required"], [await get("image-targets", "casa", "none"), 401, "session_required"], [await get("snippets", "casa", "none"), 401, "session_required"],
      [await get("image-targets", "nada"), 404, "connection_not_found"], [await get("snippets", "nada"), 404, "connection_not_found"], [await send(iso, "x", "nada"), 404, "connection_not_found"],
      [await get(`snippets/content?volume=local:snippets/nada.yaml`, "no"), 404, "not_found"], [await get("snippets/content", "no"), 400, "invalid_argument", "volume"], [await get("snippets/content?volume=local:iso/a.iso", "no"), 400, "invalid_argument", "volume"],
      [await get(`snippets/content?volume=${BASE}`, "no", "key"), 403, "session_required"], [await put({ name: "a.yaml", storage: "local", content: "x" }, "no", "key"), 403, "session_required"],
      [await get("snippets?node=nada"), 404, "not_found"],
      [await send(HERE, "x"), 400, "invalid_argument", "filename"], [await send(`${HERE}&filename=a.txt`, "x"), 400, "invalid_argument", "filename"], [await send(`${HERE}&filename=..%2Fa.iso`, "x"), 400, "invalid_argument", "filename"],
      [await send("storage=local&filename=a.iso", "x"), 400, "invalid_argument", "node"], [await send("node=pve1&filename=a.iso", "x"), 400, "invalid_argument", "storage"], [await send("node=pve1&storage=local-lvm&filename=a.iso", "x"), 400, "invalid_argument", "storage"],
      [await send(`${iso}&kind=ova`, "x"), 400, "invalid_argument", "kind"], [await send(`${iso}&overwrite=sim`, "x"), 400, "invalid_argument", "overwrite"], [await send(`${iso}&dry_run=1`, "x"), 400, "invalid_argument", "dry_run"], [await send(`${iso}&checksum=aa`, "x"), 400, "invalid_argument", "checksum_algorithm"],
      [await send(`${HERE}&filename=a.img&kind=disk`, "x"), 400, "invalid_argument", "filename"], [await send(iso, ""), 400, "invalid_argument", "body"],
      [await put({ name: "a.txt", storage: "local", content: "x" }), 400, "invalid_argument", "name"], [await put({ name: "../a.yaml", storage: "local", content: "x" }), 400, "invalid_argument", "name"], [await put({ name: "a.yaml", storage: "local-lvm", content: "x" }), 400, "invalid_argument", "storage"],
      [await put({ name: "a.yaml", storage: "local", content: "" }), 400, "invalid_argument", "content"],
    ] as Array<[{ status: number; text: string; json: any }, number, string, string?]>) {
      expect([reply.status, reply.json?.error?.code, reply.json?.error?.details?.field], reply.text).toEqual([status, code, field ?? (reply.json?.error?.details?.field as string | undefined)]);
    }
    expect([writes(), files, operations()]).toEqual([[], {}, []]);
  });

  // SPECSFY: AC-014
  test("AC-014 a snippet above 1 MiB is 413, one of 1 MiB is not, and a wrong body never comes back", async () => {
    await start();
    const big = await put({ name: "a.yaml", storage: "local", content: PASSWORD + "x".repeat(1024 * 1024) });
    expect([big.status, big.json.error.code]).toEqual([413, "too_large"]);
    const huge = await put({ name: "a.yaml", storage: "local", content: "x".repeat(7 * 1024 * 1024) });
    expect([huge.status, huge.json.error.code]).toEqual([413, "too_large"]);
    // Each line break takes two bytes in JSON, above the limit of the other bodies.
    expect((await put({ name: "a.yaml", storage: "local", content: "\n".repeat(1024 * 1024) })).status).toBe(200);
    const wrong = await put({ name: "a.yaml", storage: "local", content: USER_DATA, [PASSWORD]: 1 });
    const typed = await put({ name: "a.yaml", storage: 1, content: USER_DATA });
    expect([wrong.status, typed.status, typed.json.error.details.field]).toEqual([400, 400, "storage"]);
    expectHidden(PASSWORD, big, wrong, typed);
    const byToken = await put({ name: "a.yaml", storage: "local", content: USER_DATA }, "casa");
    expect([byToken.status, byToken.json.error.code, byToken.json.error.details.path]).toEqual([409, "conflict", "/var/lib/vz/snippets/a.yaml"]);
    expect(requests.filter((r) => r.line.startsWith("POST"))).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an upload without Content-Length is 411", async () => {
    await start();
    const body = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("x")); c.close(); } });
    const response = await fetch(`${fx.url}${at(`images/upload?${HERE}&filename=a.iso`)}`, { method: "POST", headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/octet-stream" }, body });
    expect([response.status, ((await response.json()) as Row).error.code]).toEqual([411, "length_required"]);
    expect(pieces).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a client that leaves in the middle cuts the upload to Proxmox, and the operation ends cancelled", async () => {
    await start();
    for (const connection of ["casa", "no"]) {
      const { request } = open(`${HERE}&filename=metade.iso`, 200_000, connection);
      request.on("error", () => {});
      request.write("y".repeat(50_000));
      await until(() => operations().at(-1)?.status === "running" && (connection === "no" ? argv.some((line) => line.startsWith("dd ")) : pieces.length > 1));
      request.destroy();
      await until(() => operations().at(-1)!.status !== "running");
      expect(operations().at(-1), connection).toMatchObject({ status: "cancelled", exit_code: 130 });
    }
    expect(cut).toBe(true);
    expect([uploaded, writes(), files]).toEqual([undefined, [], {}]);
    // The way is free for the next one.
    expect((await send(`${HERE}&filename=inteiro.iso`, "tudo")).json.data.status).toBe("succeeded");
  });

  // SPECSFY: AC-014
  test("AC-014 DELETE cancels it too, another change waits its turn, and a client that leaves after the last byte cancels nothing", async () => {
    await start();
    const first = open(`${HERE}&filename=um.iso`, 200_000);
    first.request.write("y".repeat(50_000));
    await until(() => pieces.length > 1);
    const locked = await send(`${HERE}&filename=dois.iso`, "x");
    expect([locked.status, locked.json.error.code]).toEqual([409, "locked"]);
    const cancelled = await fx.call("DELETE", `/api/v1/operations/${operations()[0]!.id}`);
    expect([cancelled.status, cancelled.json.data?.status], cancelled.text).toEqual([200, "cancelled"]);
    first.request.destroy();
    // The file is whole in Proxmox, which goes on with its task.
    taskOpen = true;
    const second = open(`${HERE}&filename=tres.iso`, 4);
    second.request.end("tudo");
    await until(() => uploaded !== undefined);
    second.request.destroy();
    await Bun.sleep(100);
    expect(operations().at(-1)!.status).toBe("running");
    taskOpen = false;
    await until(() => operations().at(-1)!.status !== "running");
    expect(operations().at(-1)!.status).toBe("succeeded");
  });

  // SPECSFY: AC-014
  test("AC-014 a server that is down is 502 with the kind, and one that refuses is 403, before the body is read", async () => {
    await start();
    failure = "down";
    for (const reply of [await get("images"), await get("image-targets"), await get("snippets"), await send(`${HERE}&filename=a.iso`, "x")]) {
      expect([reply.status, reply.json.error.code, reply.json.error.details.kind], reply.text).toEqual([502, "unreachable", "unreachable"]);
    }
    failure = 403;
    for (const reply of [await get("image-targets"), await send(`${HERE}&filename=a.iso`, "x")]) expect([reply.status, reply.json.error.code], reply.text).toEqual([403, "permission"]);
    expect([pieces, operations()]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 the session guard takes a binary body only where the route says so, and never from another site", () => {
    const context = (type: string, headers: Record<string, string> = {}, binary = true) => ({ request: new Request("http://localhost:4000/x", { method: "POST", headers: { "Content-Type": type, Host: "localhost:4000", ...headers }, body: "x" }), url: new URL("http://localhost:4000/x"), params: {}, ip: "127.0.0.1", auth: "session-or-key" as const, ...(binary ? { binaryBody: true } : {}) });
    expect(() => checkMutation(context("application/octet-stream"))).not.toThrow();
    expect(() => checkMutation(context("application/octet-stream", {}, false))).toThrow("application/json");
    // A form of another page can send this one without asking.
    expect(() => checkMutation(context("text/plain"))).toThrow("application/octet-stream");
    expect(() => checkMutation(context("application/octet-stream", { "Sec-Fetch-Site": "cross-site" }))).toThrow("another site");
  });
});
