/**
 * Files of Proxmox, the reads: disk images, upload targets, snippets and the
 * own files of cloud-init, through the commands and the real parser, over a
 * fake API and a fake `pvesh` (spec 0104, AC-001 to AC-004).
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
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const DISK = "local:import/noble-server-cloudimg-amd64.qcow2";
const BASE = "local:snippets/base-user.yaml";
const PASSWORD = "S3nha-do-Snippet";
const HASH = "$6$rounds=4096$abcdefgh$0123456789";
const CONTENT = `#cloud-config\nhostname: web\nusers:\n  - name: deploy\n    hashed_passwd: ${HASH}\npassword: ${PASSWORD}\nchpasswd:\n  list: |\n    root:${PASSWORD}\npackages: [curl]\n`;

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

type Row = Record<string, any>;

/** Simulated cluster of three nodes, the last one offline. */
function cluster() {
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }] as Row[],
    definitions: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,import,snippets" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images,rootdir" },
      { storage: "nas", type: "nfs", path: "/mnt/pve/nas", server: "10.0.0.9", export: "/v", content: "iso,snippets", shared: 1 },
    ] as Row[],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" },
      { vmid: 101, type: "qemu", node: "pve1", name: "db", status: "running" },
      { vmid: 102, type: "lxc", node: "pve1", name: "dns", status: "running" },
      { vmid: 201, type: "qemu", node: "pve2", name: "outra", status: "stopped" },
    ] as Row[],
    configs: {
      100: { name: "web", ide2: "local-lvm:vm-100-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", cicustom: `user=${BASE},network=local:snippets/sumiu.yaml` },
      101: { name: "db", net0: "virtio=BC:24:11:00:00:02,bridge=vmbr0" },
      201: { name: "outra", cicustom: `user=${BASE}` },
    } as Record<number, Row>,
    volumes: {
      "pve1/local": [
        { volid: "local:iso/debian.iso", content: "iso", format: "iso", size: 700 },
        { volid: "local:vztmpl/debian.tar.zst", content: "vztmpl", format: "tzst", size: 130 },
        { volid: DISK, content: "import", format: "qcow2", size: 629145600 },
        { volid: "local:import/appliance.ova", content: "import", format: "ova", size: 9 },
        { volid: BASE, content: "snippets", format: "snippet", size: 210 },
        { volid: "local:snippets/net.yml", content: "snippets", format: "snippet", size: 80 },
      ],
      "pve1/nas": [{ volid: "nas:snippets/comum.json", content: "snippets", format: "snippet", size: 33 }],
    } as Record<string, Row[]>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[], argv: [] as string[],
    storageRows: () => self.nodes.flatMap(({ node, status }) => self.definitions.map((d) => ({ node, storage: d.storage, plugintype: d.type, content: d.content, shared: d.shared ?? 0, status: status === "online" ? "available" : "unknown", disk: 40, maxdisk: 100 }))),
    handle(method: string, path: string, params: Record<string, string>): Response {
      self.calls.push(`${method} ${path}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/resources") return ok(params.type === "storage" ? self.storageRows() : self.guests);
      if (path === "/cluster/status") return ok(self.nodes.map((n) => ({ type: "node", name: n.node, ip: "10.0.0.1", local: n.node === "pve1" ? 1 : 0, online: n.status === "online" ? 1 : 0 })));
      if (path === "/storage") return ok(self.definitions);
      const definition = path.match(/^\/storage\/([^/]+)$/)?.[1];
      if (definition) return ok(self.definitions.find((d) => d.storage === definition));
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (rest === "storage") return ok(self.definitions.map((d) => ({ storage: d.storage, active: 1, enabled: 1, total: 100_000, used: 40_000, avail: 60_000 })));
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return ok((self.volumes[`${node}/${storage}`] ?? []).filter((v) => params.content === undefined || v.content === params.content));
      const config = rest.match(/^qemu\/(\d+)\/config$/)?.[1];
      if (config) return ok(self.configs[Number(config)]);
      if (/^qemu\/\d+\/cloudinit$/.test(rest)) return ok([]);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-files-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** `setupvibe proxmox <argv> --connection <connection>`, from the parser to the result. */
async function on(connection: "casa" | "no", argv: string[], interactive = false) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    run: async (command) => {
      fake.argv.push(command.join(" "));
      if (command[0] === "cat") return { code: 0, stdout: CONTENT, stderr: "" };
      expect(command.slice(0, 2)).toEqual(["pvesh", "get"]);
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await fake.handle("GET", command[2]!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(search)));
    },
  });
  try {
    const { command, args, options, path } = parse(root, [...argv, "--connection", connection]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const api = (...argv: string[]) => on("casa", argv);
const local = (...argv: string[]) => on("no", argv);

async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
}

describe("proxmox image list and targets", () => {
  // SPECSFY: AC-001
  test("AC-001 --kind disk brings volume, kind, format, storage, node and size, without the OVA", async () => {
    const { data } = await api("image", "list", "--kind", "disk", "--json");
    expect(data.images).toEqual([{ volume: DISK, name: "noble-server-cloudimg-amd64.qcow2", kind: "disk", format: "qcow2", storage: "local", node: "pve1", sizeBytes: 629145600 }]);
  });

  // SPECSFY: AC-001
  test("AC-001 without --kind the three kinds are shown", async () => {
    const { data, text } = await api("image", "list");
    expect(data.images.map((i: Row) => i.kind).sort()).toEqual(["disk", "iso", "template"]);
    for (const part of ["local:iso/debian.iso", "local:vztmpl/debian.tar.zst", DISK, "disk (qcow2)"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-001
  test("AC-001 image targets says per node what each storage takes and the free space", async () => {
    const { data, text } = await api("image", "targets", "--json");
    expect(data.targets).toContainEqual({ node: "pve1", storage: "local", type: "dir", contents: ["iso", "vztmpl", "import", "snippets"], folderBased: true, active: true, availableBytes: 60_000, totalBytes: 100_000 });
    expect(data.targets).toContainEqual({ node: "pve2", storage: "nas", type: "nfs", contents: ["iso", "snippets"], folderBased: true, active: true, availableBytes: 60_000, totalBytes: 100_000 });
    expect(data.targets.some((t: Row) => t.storage === "local-lvm")).toBe(false);
    expect(text).toMatch(/pve1.*local.*iso/);
  });
});

describe("proxmox snippet list", () => {
  // SPECSFY: AC-002
  test("AC-002 brings volume, name, storage, node, size and the machines that use each one", async () => {
    const { data } = await api("snippet", "list", "--json");
    expect(data.snippets.map((s: Row) => s.volume)).toEqual([BASE, "nas:snippets/comum.json", "local:snippets/net.yml"]);
    // The storage is not shared: VM 201 of the other node has another file with the same volume.
    expect(data.snippets[0]).toEqual({ volume: BASE, name: "base-user.yaml", storage: "local", node: "pve1", sizeBytes: 210, usedBy: [{ vmid: 100, name: "web", node: "pve1", parts: ["user"] }] });
    expect(data.snippets[2].usedBy).toEqual([]);
  });

  // SPECSFY: AC-002
  test("AC-002 --storage and --node filter, by both connections", async () => {
    expect((await api("snippet", "list", "--storage", "nas")).data.snippets.map((s: Row) => s.volume)).toEqual(["nas:snippets/comum.json"]);
    expect((await local("snippet", "list", "--node", "pve1", "--storage", "local")).data.snippets).toHaveLength(2);
    expect((await api("snippet", "list", "--node", "pve2")).data.snippets).toEqual([]);
  });

  // SPECSFY: AC-002
  test("AC-002 without a storage that takes snippets it says so and how to turn them on", async () => {
    for (const d of pve.definitions) d.content = d.content.replace(/,?snippets/, "");
    const r = await api("snippet", "list");
    expect(r.code).toBe(0);
    expect(r.data.snippets).toEqual([]);
    expect(r.text).toMatch(/no storage takes snippets.*storage set local --content import,iso,vztmpl,snippets/is);
  });
});

describe("proxmox snippet show and the files of cloud-init", () => {
  // SPECSFY: AC-003
  test("AC-003 on the node the content comes with the passwords masked", async () => {
    const r = await local("snippet", "show", BASE, "--json");
    expect(r.code).toBe(0);
    expect(r.data.snippet).toMatchObject({ volume: BASE, path: "/var/lib/vz/snippets/base-user.yaml", masked: true });
    expect(r.all).toContain("packages: [curl]");
    expect(r.all).not.toContain(PASSWORD);
    expect(r.all).not.toContain(HASH);
    expect(pve.argv).toContain("cat -- /var/lib/vz/snippets/base-user.yaml");
  });

  // SPECSFY: AC-003
  test("AC-003 a storage with its own folder for snippets is read from there", async () => {
    pve.definitions[0]!["content-dirs"] = "iso=isos,snippets=meus/trechos";
    expect((await local("snippet", "show", BASE)).data.snippet.path).toBe("/var/lib/vz/meus/trechos/base-user.yaml");
  });

  // SPECSFY: AC-003
  test("AC-003 --reveal shows all of it, only in a terminal", async () => {
    expect((await on("no", ["snippet", "show", BASE, "--reveal"], true)).text).toContain(PASSWORD);
    await refused(local("snippet", "show", BASE, "--reveal"), /--reveal.*terminal/);
    await refused(on("no", ["snippet", "show", BASE, "--reveal", "--json"], true), /--reveal.*terminal/);
  });

  // SPECSFY: AC-003
  test("AC-003 by token it is refused before any request, with the path on the node", async () => {
    await refused(api("snippet", "show", BASE), /API.*does not give the content.*\/var\/lib\/vz\/snippets\/base-user\.yaml/);
    await refused(api("snippet", "show", "nas:snippets/comum.json"), /<path of nas>\/snippets\/comum\.json/);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 guest cloudinit says the volume of each part and whether the file exists", async () => {
    const { data, text } = await api("guest", "cloudinit", "100", "--json");
    expect(data.custom).toEqual({ user: { volume: BASE, exists: true }, network: { volume: "local:snippets/sumiu.yaml", exists: false }, meta: null, vendor: null });
    expect(text).toMatch(/network.*sumiu\.yaml.*does not exist/);
    expect((await api("guest", "cloudinit", "101", "--json")).data.custom).toBeNull();
  });
});

describe("proxmox files, refused reads", () => {
  // SPECSFY: AC-004
  test("AC-004 a snippet that does not exist lists the ones that do", async () => {
    await refused(local("snippet", "show", "local:snippets/nada.yaml"), /nada\.yaml.*base-user\.yaml.*net\.yml/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-004
  test("AC-004 another volume is not a snippet, and an unknown storage or kind is refused", async () => {
    await refused(local("snippet", "show", "local:iso/debian.iso"), /"local:iso\/debian\.iso" is not a snippet/);
    await refused(local("snippet", "show", "local:snippets/../x.yaml"), /is not a snippet/);
    await refused(api("snippet", "list", "--storage", "nada"), /No storage "nada".*local/, ExitCode.NOT_FOUND);
    await refused(api("image", "list", "--kind", "disco"), /--kind.*iso, template, disk/);
  });

  // SPECSFY: AC-004
  test("AC-004 a refusal of Proxmox names the privilege", async () => {
    pve.fail["GET /nodes/pve1/storage/local/content"] = { status: 403, message: "Permission check failed" };
    await refused(api("snippet", "list", "--storage", "local", "--node", "pve1"), /lacks permission.*Datastore\.Audit/, ExitCode.PERMISSION);
    pve.fail["GET /storage"] = { status: 403, message: "Permission check failed" };
    await refused(api("image", "targets"), /lacks permission.*Datastore\.Audit/, ExitCode.PERMISSION);
  });

  // SPECSFY: AC-004
  test("AC-004 an offline node is left out with a warning", async () => {
    for (const argv of [["snippet", "list"], ["image", "targets"]]) {
      const r = await api(...argv);
      expect(r.data.offlineNodes).toEqual(["pve3"]);
      expect(r.text).toMatch(/offline, not read: pve3/i);
    }
  });
});
