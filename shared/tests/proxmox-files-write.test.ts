/**
 * Files of Proxmox, the writes: upload of images, disk images by URL, template
 * from an image, snippets and the own files of cloud-init, through the commands
 * and the real parser, over a fake API and a fake `pvesh` (spec 0104, AC-005 to
 * AC-011). The files sent are small ones, in the folder of each test.
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { maskSecrets } from "../proxmox/cloudinit";
import { planSnippetWrite } from "../proxmox/files";
import { apiTransport, localTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const SECRET = "test-secret-0000";
const DISK = "local:import/noble-server-cloudimg-amd64.qcow2";
const BASE = "local:snippets/base-user.yaml";
const PASSWORD = "S3nha-do-Snippet";
const HERE = ["--node", "pve1", "--storage", "local"];
const UPLOAD = "POST /nodes/pve1/storage/local/upload";
const SNIPPETS = "/var/lib/vz/snippets";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;
let stderr: string[];

type Row = Record<string, any>;

/** Simulated cluster of two nodes; the local connection is on `pve1`. */
function cluster() {
  const self = {
    definitions: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,import,snippets" },
      { storage: "local-lvm", type: "lvmthin", content: "images,rootdir" },
      { storage: "isos", type: "dir", path: "/srv/isos", content: "iso" },
      { storage: "esxi", type: "esxi", content: "import" },
    ] as Row[],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" },
      { vmid: 101, type: "qemu", node: "pve1", name: "db", status: "stopped" },
      { vmid: 900, type: "qemu", node: "pve1", name: "modelo", status: "stopped", template: 1 },
    ] as Row[],
    configs: {
      100: { name: "web", ide2: "local-lvm:vm-100-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", cicustom: "network=local:snippets/net.yml" },
      101: { name: "db", ide2: "local-lvm:vm-101-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:02,bridge=vmbr0", cicustom: `user=${BASE}` },
      900: { name: "modelo", template: 1, description: `Template made by SetupVibe from the image ${DISK}` },
    } as Record<number, Row>,
    volumes: [
      { volid: "local:iso/debian.iso", content: "iso", size: 700 },
      { volid: DISK, content: "import", format: "qcow2", size: 600 },
      { volid: BASE, content: "snippets", size: 210 },
      { volid: "local:snippets/net.yml", content: "snippets", size: 80 },
    ] as Row[],
    available: 1_000_000,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Record<string, string> }>,
    argv: [] as string[],
    /** Files the fake node received, by path. */
    files: {} as Record<string, string>,
    chunks: [] as number[], clock: 0, tasks: 0,
    /** Writes as `METHOD path` and form. */
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map(({ line, form }) => [line, form] as const),
    /** Anything that changes the server or the disk of the node. */
    changes: () => [...self.sent(), ...self.argv.filter((a) => /^(install|mv|mkdir|cp|rm) /.test(a))],
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (data: unknown = null) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      const upid = (type: string) => ok(`UPID:pve1:0001:0002:000${++self.tasks}:${type}::root@pam:`);
      if (path === "/nodes") return ok(["pve1", "pve2"].map((node) => ({ node, status: "online" })));
      if (path === "/cluster/status") return ok(["pve1", "pve2"].map((name) => ({ type: "node", name, ip: "10.0.0.1", local: name === "pve1" ? 1 : 0, online: 1 })));
      if (path === "/cluster/nextid") return ok("901");
      if (path === "/cluster/resources") return ok(form.type === "storage" ? ["pve1", "pve2"].flatMap((node) => self.definitions.map((d) => ({ node, storage: d.storage, plugintype: d.type, content: d.content, shared: 0, status: "available" }))) : self.guests);
      if (path === "/storage") return ok(self.definitions);
      const definition = path.match(/^\/storage\/([^/]+)$/)?.[1];
      if (definition) return ok(self.definitions.find((d) => d.storage === definition));
      if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
      const rest = path.replace(/^\/nodes\/pve\d\//, "");
      if (rest === "storage") return ok(self.definitions.map((d) => ({ storage: d.storage, active: 1, enabled: 1, total: 2_000_000, used: 1_000_000, avail: self.available })));
      if (rest === "network") return ok([{ iface: "vmbr0", active: 1 }]);
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      // The storages are not shared, so only `pve1` has the files.
      if (storage) return ok(self.volumes.filter((v) => path.startsWith("/nodes/pve1/") && v.volid.startsWith(`${storage}:`) && (form.content === undefined || v.content === form.content)));
      if (method === "GET" && rest === `storage/local/content/${DISK}`) return ok({ size: 3 * 1024 ** 3, format: "qcow2", path: "/var/lib/vz/import/x" });
      if (method === "DELETE" && /^storage\/[^/]+\/content\/.+/.test(rest)) return upid("imgdel");
      if (method === "POST" && /^storage\/[^/]+\/(upload|download-url)$/.test(rest)) return upid("imgcopy");
      if (method === "POST" && rest === "qemu") return upid("qmcreate");
      if (/^qemu\/\d+\/(resize|template)$/.test(rest)) return upid("qm");
      if (/^qemu\/\d+\/cloudinit$/.test(rest)) return ok(method === "GET" ? [] : null);
      const config = rest.match(/^qemu\/(\d+)\/config$/)?.[1];
      if (config) return method === "GET" ? ok(self.configs[Number(config)]) : upid("qmconfig");
      if (/^qemu\/\d+\/status\/current$/.test(rest)) return ok({ status: "stopped" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-files-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: SECRET }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
  pve = cluster();
  stderr = [];
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** A file of the operator; returns its path. */
function file(name: string, content: string | Uint8Array = "conteudo"): string {
  const path = join(home, name);
  writeFileSync(path, content);
  return path;
}

const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox <argv> --connection <connection>`, from the parser to the result. */
async function on(connection: "casa" | "no", argv: string[]) {
  const fake = pve;
  const pathOf = (url: string) => decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""));
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    run: async (command) => {
      fake.argv.push(command.join(" "));
      const done = { code: 0, stdout: "", stderr: "" };
      if (command[0] === "install") fake.files[command.at(-1)!] = readFileSync(command.at(-2)!, "utf8");
      if (command[0] === "mv") {
        fake.files[command.at(-1)!] = fake.files[command.at(-2)!]!;
        delete fake.files[command.at(-2)!];
      }
      if (command[0] !== "pvesh") return done;
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await fake.handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { ...done, stdout: JSON.stringify(body.data) };
    },
    fetch: async (url, init) => fake.handle(init.method, pathOf(url), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search))),
    upload: async (url, init) => {
      const parts: Uint8Array[] = [];
      for await (const chunk of init.body) parts.push(chunk);
      fake.chunks = parts.map((p) => p.length);
      const raw = Buffer.concat(parts);
      expect(init.headers["Content-Length"]).toBe(String(raw.length));
      const form = await new Response(raw, { headers: { "Content-Type": init.headers["Content-Type"]! } }).formData();
      const fields: Record<string, string> = {};
      for (const [name, value] of form.entries()) {
        if (typeof value === "string") fields[name] = value;
        else Object.assign(fields, { [name]: value.name, body: await value.text() });
      }
      return fake.handle("POST", pathOf(url), fields);
    },
    clock: () => fake.clock,
    sleep: async (ms) => { fake.clock += ms; },
  });
  try {
    const { command, args, options, path } = parse(root, [...argv, "--connection", connection]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: (line) => void stderr.push(line), interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const api = (...argv: string[]) => on("casa", argv);
const local = (...argv: string[]) => on("no", argv);

/** Refused with the message and without a change. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE, connection: "casa" | "no" = "casa") {
  const before = pve.changes().length;
  const r = await on(connection, argv);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.changes()).toHaveLength(before);
  return r;
}

const logs = () => readdirSync(join(home, ".setupvibe"), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

describe("proxmox image upload", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan says file, size, kind, destination and free space, and sends nothing", async () => {
    const { data, text } = await api("image", "upload", file("debian-13.iso"), ...HERE, "--dry-run");
    expect(data.plan).toMatchObject({ node: "pve1", storage: "local", kind: "iso", filename: "debian-13.iso", sizeBytes: 8, volume: "local:iso/debian-13.iso", availableBytes: 1_000_000, exists: false });
    expect(text).toContain("local:iso/debian-13.iso");
    expect(text).toMatch(/Free/);
    expect(pve.changes()).toEqual([]);
    await refused(["image", "upload", file("debian-13.iso"), ...HERE], /needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 --yes sends the multipart form, with the checksum, and follows the task", async () => {
    const r = await api("image", "upload", file("debian-13.iso"), ...HERE, "--checksum", "abc123", "--checksum-algorithm", "sha256", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([[UPLOAD, { content: "iso", "checksum-algorithm": "sha256", checksum: "abc123", filename: "debian-13.iso", body: "conteudo" }]]);
    expect(r.data).toMatchObject({ volume: "local:iso/debian-13.iso", exitStatus: "OK" });
    expect(stderr.join("\n")).toMatch(/Sent .*100%/);
  });

  // SPECSFY: AC-005
  test("AC-005 the kind comes from the extension, and an .img disk gets the name of its format", async () => {
    const kindOf = async (...argv: string[]) => {
      const { data } = await api("image", "upload", ...argv, ...HERE, "--dry-run");
      return [data.plan.kind, data.plan.volume];
    };
    expect(await kindOf(file("a.tar.zst"))).toEqual(["template", "local:vztmpl/a.tar.zst"]);
    expect(await kindOf(file("a.qcow2"))).toEqual(["disk", "local:import/a.qcow2"]);
    expect(await kindOf(file("a.img"))).toEqual(["iso", "local:iso/a.img"]);
    expect(await kindOf(file("b.img", "QFI\xfb0000"), "--kind", "disk")).toEqual(["disk", "local:import/b.raw"]);
    expect(await kindOf(file("c.img", new Uint8Array([0x51, 0x46, 0x49, 0xfb, 0, 0])), "--kind", "disk")).toEqual(["disk", "local:import/c.qcow2"]);
  });

  // SPECSFY: AC-005
  test("AC-005 the body goes in pieces, never whole in memory, and tells the bytes sent", async () => {
    const size = 1000;
    let pulled = 0;
    let most = 0;
    let read = 0;
    const source = {
      size,
      arrayBuffer: () => { throw new Error("the whole file was read"); },
      stream: () => new ReadableStream<Uint8Array>({ pull(c) { if (pulled === 10) c.close(); else { pulled++; c.enqueue(new Uint8Array(100)); } } }, { highWaterMark: 0 }),
    };
    const progress: Array<[number, number]> = [];
    const transport = apiTransport({
      url: "https://192.0.2.10:8006", tokenId: "a@pam!b", secret: SECRET, tlsVerify: true,
      upload: async (_url, init) => {
        let pieces = 0;
        for await (const chunk of init.body) {
          read += chunk.length;
          pieces++;
          most = Math.max(most, pulled - (pieces - 1));
        }
        expect(pieces).toBeGreaterThanOrEqual(10);
        return Response.json({ data: "UPID:pve1:1" });
      },
    });
    expect(await transport.upload!("/nodes/pve1/storage/local/upload", { content: "iso" }, "a.iso", source, { timeoutMs: 1000, onProgress: (sent, total) => progress.push([sent, total]) })).toBe("UPID:pve1:1");
    expect(most).toBeLessThanOrEqual(2);
    expect(read).toBeGreaterThan(size);
    expect(progress).toHaveLength(10);
    expect(progress.at(-1)).toEqual([size, size]);
  });

  // SPECSFY: AC-005
  test("AC-005 on the node the file is copied into the folder of the content", async () => {
    const path = file("debian-13.iso");
    const r = await local("image", "upload", path, ...HERE, "--yes");
    expect(r.code).toBe(0);
    expect(pve.files).toEqual({ "/var/lib/vz/template/iso/debian-13.iso": "conteudo" });
    expect(pve.sent()).toEqual([]);
    const sum = new Bun.CryptoHasher("sha256").update("conteudo").digest("hex");
    expect((await local("image", "upload", file("x.tar.gz"), ...HERE, "--checksum", sum, "--checksum-algorithm", "sha256", "--yes")).code).toBe(0);
    expect(Object.keys(pve.files)).toContain("/var/lib/vz/template/cache/x.tar.gz");
    await refused(["image", "upload", file("y.iso"), ...HERE, "--checksum", "00", "--checksum-algorithm", "sha256", "--yes"], /checksum/i, ExitCode.USAGE, "no");
  });
});

describe("proxmox image download --kind disk", () => {
  const from = (url: string, ...argv: string[]) => ["image", "download", ...HERE, "--url", url, "--kind", "disk", ...argv];

  // SPECSFY: AC-006
  test("AC-006 a disk image goes to the import content", async () => {
    await api(...from("https://example.org/debian-13.qcow2", "--yes"));
    expect(pve.sent()).toEqual([["POST /nodes/pve1/storage/local/download-url", { content: "import", filename: "debian-13.qcow2", url: "https://example.org/debian-13.qcow2" }]]);
  });

  // SPECSFY: AC-006
  test("AC-006 another extension is refused, and an .img asks for the name of its format", async () => {
    await refused(from("https://example.org/debian.iso", "--yes"), /--kind disk does not match.*debian\.iso/);
    await refused(from("https://example.org/noble.img", "--yes"), /noble\.img.*--filename.*\.qcow2/);
    expect((await api(...from("https://example.org/noble.img", "--filename", "noble.qcow2", "--dry-run"))).data.plan.volume).toBe("local:import/noble.qcow2");
  });

  // SPECSFY: AC-006
  test("AC-006 a storage that does not take disk images is refused with the ones that do", async () => {
    const url = "https://example.org/a.qcow2";
    await refused(["image", "download", "--node", "pve1", "--storage", "isos", "--url", url, "--kind", "disk", "--yes"], /"isos" does not take disk images.*local/);
    await refused(from("https://example.org/noble-server-cloudimg-amd64.qcow2", "--yes"), /already exists/);
  });
});

describe("proxmox image template", () => {
  const TEMPLATE = ["image", "template", DISK, "--vmid", "9000", "--name", "ubuntu-24-04", "--storage", "local-lvm"];
  const CREATE = { vmid: "9000", name: "ubuntu-24-04", memory: "2048", cores: "2", ostype: "l26", scsihw: "virtio-scsi-single", scsi0: `local-lvm:0,import-from=${DISK}`, ide2: "local-lvm:cloudinit", serial0: "socket", vga: "serial0", boot: "order=scsi0", agent: "1", net0: "virtio,bridge=vmbr0", description: `Template made by SetupVibe from the image ${DISK}` };

  // SPECSFY: AC-007
  test("AC-007 the plan shows the steps, the memory, the cores, the bridge and the disk", async () => {
    const { data, text } = await api(...TEMPLATE, "--disk-size", "20", "--dry-run");
    expect(data.plan).toMatchObject({ vmid: 9000, memoryMiB: 2048, cores: 2, bridge: "vmbr0", diskGiB: 20, node: "pve1" });
    expect(data.plan.runs.map((r: Row) => `${r.method} ${r.path}`)).toEqual(["POST /nodes/pve1/qemu", "PUT /nodes/pve1/qemu/9000/resize", "POST /nodes/pve1/qemu/9000/template"]);
    expect(text).toMatch(/1\. .*\n.*2\. .*\n.*3\. /);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 creates the VM from the image, grows the disk and only then converts it", async () => {
    const r = await api(...TEMPLATE, "--disk-size", "20", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/qemu", CREATE], ["PUT /nodes/pve1/qemu/9000/resize", { disk: "scsi0", size: "20G" }], ["POST /nodes/pve1/qemu/9000/template", {}]]);
    expect(r.data.steps.map((s: Row) => s.state)).toEqual(["done", "done", "done"]);
    expect(r.data.template).toBe(true);
  });

  // SPECSFY: AC-007
  test("AC-007 --no-template and --no-agent leave an ordinary VM without the agent", async () => {
    await api(...TEMPLATE, "--no-template", "--no-agent", "--memory", "4096", "--yes");
    const { agent: _, description: __, ...rest } = CREATE;
    expect(pve.sent()).toEqual([["POST /nodes/pve1/qemu", { ...rest, memory: "4096" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 a step that fails stops there and says how to finish or delete, without deleting", async () => {
    pve.fail["POST /nodes/pve1/qemu/9000/template"] = { status: 500, message: "storage is busy" };
    const r = await api(...TEMPLATE, "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.data.steps.map((s: Row) => s.state)).toEqual(["done", "failed"]);
    expect(r.text).toMatch(/VM 9000 was created.*not a template.*storage is busy/s);
    expect(r.text).toContain("qm template 9000");
    expect(r.text).toMatch(/proxmox guest remove 9000 --confirm 9000/);
    expect(pve.sent().some(([line]) => line.startsWith("DELETE"))).toBe(false);
    pve.fail = { "PUT /nodes/pve1/qemu/9000/resize": { status: 500, message: "no space" } };
    const second = await api(...TEMPLATE, "--disk-size", "20", "--yes");
    expect(second.data.steps.map((s: Row) => s.state)).toEqual(["done", "failed", "not-run"]);
    expect(second.text).toMatch(/guest resize 9000 --disk scsi0 --size 20/);
  });

  // SPECSFY: AC-007
  test("AC-007 each command that finishes it is only the command, and the node of the ones that run there is apart", async () => {
    pve.fail["POST /nodes/pve1/qemu/9000/template"] = { status: 500, message: "storage is busy" };
    const r = await api(...TEMPLATE, "--yes");
    expect(r.data.failure).toMatchObject({ finish: ["qm template 9000"], finishNode: "pve1" });
    expect(r.text).toMatch(/On node pve1.*\n +qm template 9000$/m);
    pve.fail = { "PUT /nodes/pve1/qemu/9000/resize": { status: 500, message: "no space" } };
    // Only the resize is left, which runs here.
    const second = await api(...TEMPLATE, "--disk-size", "20", "--no-template", "--yes");
    expect(second.data.failure.finish).toHaveLength(1);
    expect(second.data.failure.finishNode).toBeNull();
    expect(second.text).not.toContain("On node");
  });
});

describe("proxmox snippet write and remove", () => {
  const SOURCE = `#cloud-config\npassword: ${PASSWORD}\n`;
  const write = (name: string, ...argv: string[]) => ["snippet", "write", name, "--storage", "local", "--from", file("user.yaml", SOURCE), ...argv];

  // SPECSFY: AC-008
  test("AC-008 the plan has the destination, the size and the machines, and never the content", async () => {
    const r = await local(...write("base-user.yaml", "--dry-run"));
    expect(r.data.plan).toMatchObject({ volume: BASE, path: `${SNIPPETS}/base-user.yaml`, sizeBytes: SOURCE.length, exists: true, usedBy: [{ vmid: 101 }] });
    expect(r.text).toMatch(/VM 101/);
    expect(r.all).not.toContain(PASSWORD);
    expect(pve.changes()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 --yes writes it with a restricted permission, and the content is in no output, argument or log", async () => {
    const r = await local(...write("novo.yaml", "--yes"));
    expect(r.code).toBe(0);
    expect(pve.files).toEqual({ [`${SNIPPETS}/novo.yaml`]: SOURCE });
    expect(pve.argv.find((a) => a.startsWith("install "))).toContain("-m 0600");
    expect([r.all, ...pve.argv, ...stderr, logs()].join("\n")).not.toContain(PASSWORD);
  });

  // SPECSFY: AC-008
  test("AC-008 a content that still has the text of the mask is refused, from a file or whole, and nothing is written", async () => {
    pve.files[`${SNIPPETS}/base-user.yaml`] = SOURCE;
    const key = "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----";
    const masked = [
      maskSecrets(SOURCE),
      '#cloud-config\npassword: "(oculta)"\n',
      `#cloud-config\nkey: ${key.replace(/[\s\S]+/, "(chave privada oculta)")}\n`,
    ];
    for (const content of masked) {
      await refused(["snippet", "write", "novo.yaml", "--storage", "local", "--from", file("masked.yaml", content), "--yes"], /hidden.*true value/i, ExitCode.USAGE, "no");
      const transport = localTransport({ run: async () => ({ code: 0, stdout: "[]", stderr: "" }), isRoot: () => true } as never);
      await expect(planSnippetWrite(transport, { connection: "no", name: "novo.yaml", storage: "local", content })).rejects.toThrow(/hidden.*true value/i);
    }
    expect(pve.changes()).toEqual([]);
    expect((await local("snippet", "write", "novo.yaml", "--storage", "local", "--from", file("ok.yaml", "#cloud-config\n# a senha fica (oculta) no painel\n"), "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-008
  test("AC-008 a file of 1 MiB with only empty lines or blanks is checked at once", async () => {
    const started = performance.now();
    for (const fill of ["\n", " ", "-", ":"]) {
      const planned = await local("snippet", "write", "novo.yaml", "--storage", "local", "--from", file("blank.yaml", fill.repeat(1024 * 1024)), "--dry-run");
      expect(planned.code).toBe(0);
    }
    expect(performance.now() - started).toBeLessThan(5_000);
  }, 20_000);

  // SPECSFY: AC-008
  test("AC-008 one that exists needs --overwrite", async () => {
    await refused(write("base-user.yaml", "--yes"), /already exists.*--overwrite/, ExitCode.USAGE, "no");
    expect((await local(...write("base-user.yaml", "--overwrite", "--yes"))).code).toBe(0);
    expect(pve.files[`${SNIPPETS}/base-user.yaml`]).toBe(SOURCE);
  });

  // SPECSFY: AC-008
  test("AC-008 by token the write is refused before any request, with the reason and the path", async () => {
    await refused(write("novo.yaml", "--yes"), /API.*does not take snippets.*\/var\/lib\/vz\/snippets\/novo\.yaml/);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 a removal in use needs --force; Proxmox deletes a snippet by both connections", async () => {
    await refused(["snippet", "remove", BASE, "--yes"], /in use.*VM 101.*--force/i);
    for (const connection of ["casa", "no"] as const) {
      pve = cluster();
      expect((await on(connection, ["snippet", "remove", BASE, "--force", "--yes"])).code).toBe(0);
      expect(pve.sent()).toEqual([[`DELETE /nodes/pve1/storage/local/content/${BASE}`, {}]]);
    }
    await refused(["snippet", "remove", "local:snippets/nada.yaml", "--yes"], /nada\.yaml.*base-user\.yaml/, ExitCode.NOT_FOUND, "no");
  });
});

describe("proxmox guest cloudinit set --custom-*", () => {
  const CONFIG = "POST /nodes/pve1/qemu/100/config";

  // SPECSFY: AC-009
  test("AC-009 the plan shows the part, both values and what stops being used", async () => {
    const { data, text } = await api("guest", "cloudinit", "set", "100", "--custom-user", BASE, "--dry-run");
    expect(data.plan.changes).toEqual([{ field: "custom:user", from: null, to: BASE }]);
    expect(text).toMatch(/replaces.*user.*password.*keys/i);
    expect(text).toContain(`none → ${BASE}`);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 the other parts stay as they are", async () => {
    await api("guest", "cloudinit", "set", "100", "--custom-user", BASE, "--yes");
    expect(pve.sent()[0]).toEqual([CONFIG, { cicustom: `user=${BASE},network=local:snippets/net.yml` }]);
  });

  // SPECSFY: AC-009
  test("AC-009 an empty value takes the part out, and the option when it was the last one", async () => {
    await api("guest", "cloudinit", "set", "100", "--custom-network=", "--yes");
    expect(pve.sent()[0]).toEqual([CONFIG, { delete: "cicustom" }]);
    pve = cluster();
    pve.configs[100]!.cicustom = `user=${BASE},network=local:snippets/net.yml`;
    await api("guest", "cloudinit", "set", "100", "--custom-user=", "--yes");
    expect(pve.sent()[0]).toEqual([CONFIG, { cicustom: "network=local:snippets/net.yml" }]);
  });
});

describe("proxmox image remove of a disk image", () => {
  // SPECSFY: AC-010
  test("AC-010 the plan has the volume, the size and the templates made from it", async () => {
    const { data, text } = await api("image", "remove", DISK, "--dry-run");
    expect(data.plan).toMatchObject({ volume: DISK, kind: "disk", sizeBytes: 600, templates: [900] });
    expect(text).toMatch(/900.*do not depend on the file/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 the typed confirmation deletes it", async () => {
    await refused(["image", "remove", DISK, "--yes"], /--confirm/);
    expect((await api("image", "remove", DISK, "--confirm", DISK)).code).toBe(0);
    expect(pve.sent()).toEqual([[`DELETE /nodes/pve1/storage/local/content/${DISK}`, {}]]);
  });

  // SPECSFY: AC-010
  test("AC-010 one that does not exist is refused with the ones that do", async () => {
    await refused(["image", "remove", "local:import/nada.qcow2", "--confirm", "local:import/nada.qcow2"], /nada\.qcow2.*noble-server-cloudimg-amd64\.qcow2/, ExitCode.NOT_FOUND);
  });
});

describe("proxmox files, refused writes", () => {
  const upload = (path: string, ...argv: string[]) => ["image", "upload", path, ...HERE, "--yes", ...argv];

  // SPECSFY: AC-011
  test("AC-011 an upload is refused by the file, the name, the storage, the space and the one that exists", async () => {
    await refused(upload(join(home, "sumiu.iso")), /sumiu\.iso.*does not exist/);
    await refused(upload(home), /is not a file/);
    await refused(upload(file("notas.txt")), /notas\.txt.*\.iso.*\.qcow2/);
    await refused(upload(file("a.ova")), /a\.ova/);
    await refused(upload(file("vazio.iso", "")), /is empty/);
    await refused(upload(file("a.iso"), "--filename", "../x.iso"), /Invalid --filename/);
    await refused(upload(file("a.iso"), "--kind", "disk"), /--kind disk does not match/);
    await refused(["image", "upload", file("a.iso"), "--node", "pve1", "--storage", "local-lvm", "--yes"], /"local-lvm" does not take ISOs.*local/);
    await refused(["image", "upload", file("a.qcow2"), "--node", "pve1", "--storage", "esxi", "--yes"], /esxi.*folder/);
    await refused(upload(file("debian.iso")), /already exists.*--overwrite/);
    pve.available = 3;
    await refused(upload(file("a.iso")), /free space/i);
  });

  // SPECSFY: AC-011
  test("AC-011 --overwrite sends over the one that exists", async () => {
    expect((await api(...upload(file("debian.iso"), "--overwrite"))).data.plan.exists).toBe(true);
    expect(pve.sent()).toHaveLength(1);
  });

  // SPECSFY: AC-011
  test("AC-011 a template is refused by the volume, the id, the storage, the bridge and the size", async () => {
    const template = (volume: string, ...argv: string[]) => ["image", "template", volume, "--name", "x", "--storage", "local-lvm", "--yes", ...argv];
    await refused(template("local:iso/debian.iso"), /is not a disk image/);
    await refused(template("local:import/nada.qcow2"), /nada\.qcow2.*noble/, ExitCode.NOT_FOUND);
    await refused(template(DISK, "--vmid", "100"), /100 is already in use/);
    await refused(["image", "template", DISK, "--name", "x", "--storage", "local", "--yes"], /"local" does not take VM disks.*local-lvm/);
    await refused(template(DISK, "--bridge", "vmbr9"), /No bridge "vmbr9"/, ExitCode.NOT_FOUND);
    await refused(template(DISK, "--disk-size", "2"), /--disk-size.*3 GiB.*only grows/);
  });

  // SPECSFY: AC-011
  test("AC-011 a snippet is refused by its name, its size and the node", async () => {
    const write = (name: string, from: string, ...argv: string[]) => ["snippet", "write", name, "--storage", "local", "--from", from, "--yes", ...argv];
    const good = file("user.yaml", "a: 1\n");
    await refused(write("a.txt", good), /\.yaml, \.yml or \.json/, ExitCode.USAGE, "no");
    await refused(write("../a.yaml", good), /Invalid name/, ExitCode.USAGE, "no");
    await refused(write("a.yaml", file("grande.yaml", "x".repeat(1024 * 1024 + 1))), /1 MiB/, ExitCode.USAGE, "no");
    await refused(write("a.yaml", good, "--node", "pve2"), /pve1.*pve2/, ExitCode.USAGE, "no");
    await refused(["snippet", "write", "a.yaml", "--storage", "isos", "--from", good, "--yes"], /"isos" does not take snippets.*local/, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-011
  test("AC-011 an own file of cloud-init has to be a snippet that exists", async () => {
    const custom = (volume: string) => ["guest", "cloudinit", "set", "100", "--custom-user", volume, "--yes"];
    await refused(custom("local:iso/debian.iso"), /--custom-user.*is not a snippet/);
    await refused(custom("local:snippets/nada.yaml"), /nada\.yaml.*does not exist.*base-user\.yaml/s, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-011
  test("AC-011 an error of Proxmox in the upload arrives whole, without the secret", async () => {
    pve.fail[UPLOAD] = { status: 500, message: `can't activate storage 'local': token ${SECRET}` };
    const r = await api(...upload(file("a.iso")));
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("can't activate storage 'local'");
    expect(r.all).not.toContain(SECRET);
  });
});
