/**
 * Proxmox images: the catalog of container templates, the download and the
 * removal, through the commands and the real parser, over a fake API (spec
 * 0095, AC-001 to AC-009). No test downloads a file.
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

const DEBIAN = "debian-13-standard_13.0-1_amd64.tar.zst";
const ALPINE = "alpine-3.22-default_20250617_amd64.tar.xz";
const WORDPRESS = "debian-12-turnkey-wordpress_18.0-1_amd64.tar.gz";
const ISO = "local:iso/debian.iso";
const URL_ISO = "https://example.org/debian.iso";
const HERE = ["--node", "pve1", "--storage", "local"];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;
let stderr: string[];

/** Simulated cluster of two nodes. `refuse` answers the next writes. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const row = (node: string, storage: string, content: string, shared = 0) => ({ node, storage, plugintype: "dir", content, shared, status: "available" });
  let polls = 0;
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }],
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 102, type: "lxc", name: "app01", status: "running", node: "pve1" },
      { vmid: 103, type: "qemu", name: "db", status: "stopped", node: "pve2" },
    ] as Array<Record<string, unknown>>,
    configs: {
      100: { name: "web", scsi0: "local-lvm:vm-100-disk-0,size=32G" },
      103: { name: "db", scsi0: "local-lvm:vm-103-disk-0,size=32G" },
    } as Record<number, Record<string, unknown>>,
    storages: [
      row("pve1", "local", "backup,iso,vztmpl"), row("pve1", "local-lvm", "images,rootdir"), row("pve1", "ssd", "images"), row("pve1", "isos", "iso"),
      row("pve1", "nas", "iso", 1), row("pve2", "nas", "iso", 1),
    ],
    images: {
      "pve1/local": [{ volid: "local:iso/old.iso", content: "iso", size: 700_000_000 }],
      "pve1/nas": [{ volid: "nas:iso/win11.iso", content: "iso", size: 5_000_000_000 }],
    } as Record<string, Array<Record<string, unknown>>>,
    catalog: [
      { template: WORDPRESS, package: "debian-12-turnkey-wordpress", version: "18.0-1", section: "turnkeylinux", os: "debian-12", headline: "TurnKey WordPress", type: "lxc" },
      { template: DEBIAN, package: "debian-13-standard", version: "13.0-1", section: "system", os: "debian-13", headline: "Debian 13 Trixie (standard)", type: "lxc" },
      { template: ALPINE, package: "alpine-3.22-default", version: "20250617", section: "system", os: "alpine", headline: "LXC default image for alpine 3.22", type: "lxc" },
    ] as Array<Record<string, unknown>>,
    calls: [] as string[], clock: 0, withTask: true, refuse: undefined as { status: number; message: string } | undefined,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Path and form of the only write. */
    sent(): { path: string; body: Record<string, string> } {
      expect(self.writes()).toHaveLength(1);
      const [path, query] = self.writes()[0]!.split("?");
      return { path: path!, body: Object.fromEntries(new URLSearchParams(query)) };
    },
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      const fail = (status: number, message: string) => Response.json({ data: null, message }, { status });
      if (method !== "GET" && self.refuse) return fail(self.refuse.status, self.refuse.message);
      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/resources") return ok(params.type === "storage" ? self.storages : self.guests);
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      const upid = (type: string) => { polls = 0; return ok(self.withTask ? `UPID:${node}:0001:0002:0003:${type}::root@pam:` : null); };
      if (rest === "aplinfo") return method === "GET" ? ok(self.catalog) : upid("download");
      if (method === "POST" && /^storage\/[^/]+\/download-url$/.test(rest)) return upid("download");
      if (method === "DELETE" && /^storage\/[^/]+\/content\/.+$/.test(rest)) return upid("imgdel");
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return ok((self.images[`${node}/${storage}`] ?? []).filter((i) => i.content === params.content));
      const vmid = rest.match(/^qemu\/(\d+)\/config$/)?.[1];
      if (vmid) return self.configs[Number(vmid)] ? ok(self.configs[Number(vmid)]) : fail(595, "no route to host");
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-images-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

/** `setupvibe proxmox image <argv>`, from the parser to the result. */
async function image(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
  });
  try {
    const { command, args, options, path } = parse(root, ["image", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: (line) => void stderr.push(line), interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const catalog = (...argv: string[]) => image("catalog", ...argv);
const download = (...argv: string[]) => image("download", ...argv);
const fromUrl = (url: string, ...argv: string[]) => download(...HERE, "--url", url, ...argv);
const remove = (...argv: string[]) => image("remove", ...argv);
const templates = async (...argv: string[]) => (await catalog(...argv, "--json")).data.templates.map((t: any) => t.template);

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox image catalog", () => {
  // SPECSFY: AC-001
  test("AC-001 brings file, package, version, section, system and headline, by section and name", async () => {
    const listed = await catalog("--node", "pve1", "--json");
    expect(listed.code).toBe(0);
    expect(listed.data).toMatchObject({ connection: "casa", node: "pve1" });
    expect(listed.data.templates).toEqual([
      { template: ALPINE, package: "alpine-3.22-default", version: "20250617", section: "system", os: "alpine", headline: "LXC default image for alpine 3.22", volume: null },
      { template: DEBIAN, package: "debian-13-standard", version: "13.0-1", section: "system", os: "debian-13", headline: "Debian 13 Trixie (standard)", volume: null },
      { template: WORDPRESS, package: "debian-12-turnkey-wordpress", version: "18.0-1", section: "turnkeylinux", os: "debian-12", headline: "TurnKey WordPress", volume: null },
    ]);
  });

  // SPECSFY: AC-001
  test("AC-001 the catalog is read once, from the node asked", async () => {
    await catalog("--node", "pve1", "--json");
    expect(pve.calls.filter((c) => c.includes("aplinfo"))).toEqual(["GET /nodes/pve1/aplinfo"]);
  });

  // SPECSFY: AC-001
  test("AC-001 without --node it reads the first node that is online", async () => {
    pve.nodes[0]!.status = "offline";
    expect((await catalog("--json")).data.node).toBe("pve2");
    expect(pve.calls.filter((c) => c.includes("aplinfo"))).toEqual(["GET /nodes/pve2/aplinfo"]);
  });

  // SPECSFY: AC-001
  test("AC-001 the table shows the file, the section and the headline", async () => {
    const { text } = await catalog();
    for (const part of [DEBIAN, "system", "13.0-1", "Debian 13 Trixie"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 filters by section and by text of the name or headline, in any case", async () => {
    expect(await templates("--section", "system")).toEqual([ALPINE, DEBIAN]);
    expect(await templates("--search", "DEBIAN")).toEqual([DEBIAN, WORDPRESS]);
    expect(await templates("--search", "trixie")).toEqual([DEBIAN]);
    expect(await templates("--section", "system", "--search", "alpine")).toEqual([ALPINE]);
  });

  // SPECSFY: AC-002
  test("AC-002 a template already on a storage of the node brings its volume", async () => {
    pve.images["pve1/local"]!.push({ volid: `local:vztmpl/${DEBIAN}`, content: "vztmpl", size: 1 });
    const listed = await catalog("--node", "pve1", "--json");
    expect(listed.data.templates.map((t: any) => t.volume)).toEqual([null, `local:vztmpl/${DEBIAN}`, null]);
  });

  // SPECSFY: AC-002
  test("AC-002 an empty catalog names pveam update and ends with 0; a filter without a match does not", async () => {
    expect((await catalog("--search", "sumiu")).text).toMatch(/no template.*match/i);
    pve.catalog = [];
    const listed = await catalog();
    expect(listed.code).toBe(0);
    expect(listed.data.templates).toEqual([]);
    expect(listed.text).toMatch(/empty.*pveam update/);
  });

  // SPECSFY: AC-002
  test("AC-002 a node that does not exist or is offline is refused with the cause", async () => {
    await refused(catalog("--node", "pve9"), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
    pve.nodes[1]!.status = "offline";
    await refused(catalog("--node", "pve2"), /pve2 is offline/, ExitCode.NETWORK_OR_API);
    pve.nodes[0]!.status = "offline";
    await refused(catalog(), /no node.*online/i, ExitCode.NETWORK_OR_API);
  });
});

describe("proxmox image download", () => {
  // SPECSFY: AC-003
  test("AC-003 the plan of an ISO shows node, storage, kind, file and URL, and writes nothing", async () => {
    const url = "https://cdimage.debian.org/debian-13.1.0-amd64-netinst.iso";
    const plan = await fromUrl(url, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { node: "pve1", storage: "local", kind: "iso", filename: "debian-13.1.0-amd64-netinst.iso", url, template: null, volume: "local:iso/debian-13.1.0-amd64-netinst.iso" } });
    for (const part of ["pve1", "local", "iso", "debian-13.1.0-amd64-netinst.iso", url]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 the kind comes from the extension", async () => {
    for (const [file, kind, content] of [["a.tar.zst", "template", "vztmpl"], ["a.tar.xz", "template", "vztmpl"], ["a.tar.gz", "template", "vztmpl"], ["a.img", "iso", "iso"], ["A.ISO", "iso", "iso"]] as const) {
      const { plan } = (await fromUrl(`https://x.org/dir/${file}?token=1#top`, "--dry-run")).data;
      expect(plan).toMatchObject({ filename: file, kind, params: { content } });
    }
  });

  // SPECSFY: AC-003
  test("AC-003 --filename and --kind replace what the URL says", async () => {
    const { data } = await fromUrl("https://example.org/get?id=5", "--filename", "debian.iso", "--kind", "iso", "--dry-run");
    expect(data.plan).toMatchObject({ filename: "debian.iso", kind: "iso", volume: ISO });
  });

  // SPECSFY: AC-004
  test("AC-004 sends the download, waits for the task and returns the volume", async () => {
    const done = await fromUrl(URL_ISO, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual({ path: "POST /nodes/pve1/storage/local/download-url", body: { content: "iso", filename: "debian.iso", url: URL_ISO } });
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, upid: "UPID:pve1:0001:0002:0003:download::root@pam:", exitStatus: "OK", volume: ISO });
    expect(done.text).toContain(ISO);
    expect(stderr.join("\n")).toMatch(/UPID:.*1800 s/);
  });

  // SPECSFY: AC-004
  test("AC-004 the checksum goes with its algorithm", async () => {
    await fromUrl(URL_ISO, "--checksum", "abc123", "--checksum-algorithm", "sha256", "--yes");
    expect(pve.sent().body).toMatchObject({ checksum: "abc123", "checksum-algorithm": "sha256" });
  });

  // SPECSFY: AC-004
  test("AC-004 a failed task brings the message of Proxmox and the UPID", async () => {
    pve = cluster({ exitstatus: "download failed: 404 Not Found" });
    const failed = await fromUrl(URL_ISO, "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/download failed: 404 Not Found.*UPID:/);
  });

  // SPECSFY: AC-004
  test("AC-004 the time limit is 1800 s or --timeout, and the task goes on", async () => {
    pve = cluster({ polls: 100_000 });
    expect((await fromUrl(URL_ISO, "--yes")).text).toMatch(/1800 s.*continues in Proxmox.*UPID:/);
    pve = cluster({ polls: 100_000 });
    expect((await fromUrl(URL_ISO, "--timeout", "5", "--yes")).text).toMatch(/ 5 s.*continues in Proxmox.*UPID:/);
  });

  // SPECSFY: AC-004
  test("AC-004 without --yes it asks for the confirmation, and a refusal arrives whole", async () => {
    await refused(fromUrl(URL_ISO), /--yes/);
    pve.refuse = { status: 403, message: "Permission check failed (/storage/local, Datastore.AllocateTemplate)" };
    const failed = await fromUrl(URL_ISO, "--yes");
    expect(failed.code).toBe(ExitCode.PERMISSION);
    expect(failed.text).toContain("Datastore.AllocateTemplate");
  });

  // SPECSFY: AC-005
  test("AC-005 needs one source, --url or --template", async () => {
    await refused(download(...HERE, "--yes"), /--url or --template/);
    await refused(fromUrl("https://x.org/a.iso", "--template", DEBIAN, "--yes"), /--url or --template, not both/);
    await refused(download(...HERE, "--template", DEBIAN, "--filename", "a.tar.gz", "--yes"), /--filename only goes with --url/);
  });

  // SPECSFY: AC-005
  test("AC-005 refuses the address, the file name, the extension and the kind that do not fit", async () => {
    await refused(fromUrl("ftp://x/debian.iso", "--yes"), /--url.*http:\/\/ or https:\/\//);
    await refused(fromUrl("https://x/arquivo.zip", "--yes"), /"arquivo\.zip".*\.iso.*\.tar\.zst/);
    await refused(fromUrl("https://x/", "--yes"), /--filename/);
    for (const name of ["../a", "a b.iso", "dir/a.iso", "ação.iso"]) await refused(fromUrl("https://x/a.iso", "--filename", name, "--yes"), /Invalid --filename.*letters, digits/);
    await refused(fromUrl("https://x/a.iso", "--kind", "template", "--yes"), /--kind template.*"a\.iso"/);
    await refused(fromUrl("https://x/a.iso", "--kind", "disco", "--yes"), /--kind.*iso, template/);
  });

  // SPECSFY: AC-005
  test("AC-005 the checksum and its algorithm only go together", async () => {
    await refused(fromUrl("https://x/a.iso", "--checksum", "abc", "--yes"), /--checksum .*--checksum-algorithm/);
    await refused(fromUrl("https://x/a.iso", "--checksum-algorithm", "md5", "--yes"), /--checksum-algorithm .*--checksum/);
    await refused(fromUrl("https://x/a.iso", "--checksum", "abc", "--checksum-algorithm", "crc32", "--yes"), /--checksum-algorithm.*sha256/);
  });

  // SPECSFY: AC-005
  test("AC-005 refuses the node and the storage that cannot take it", async () => {
    const on = (node: string, storage: string) => download("--node", node, "--storage", storage, "--url", "https://x/debian.iso", "--yes");
    await refused(on("pve1", "ssd"), /"ssd" does not take ISOs.*isos, local, nas/);
    await refused(on("pve1", "sumiu"), /No storage "sumiu"/, ExitCode.NOT_FOUND);
    await refused(on("pve9", "local"), /No node "pve9"/, ExitCode.NOT_FOUND);
    pve.storages[0]!.status = "unknown";
    await refused(on("pve1", "local"), /not active/, ExitCode.NETWORK_OR_API);
  });

  // SPECSFY: AC-005
  test("AC-005 a file that already exists is refused, with the way to delete it", async () => {
    pve.images["pve1/local"]!.push({ volid: ISO, content: "iso", size: 1 });
    await refused(fromUrl(URL_ISO, "--yes"), /already.*proxmox image remove local:iso\/debian\.iso/);
  });

  // SPECSFY: AC-005
  test("AC-005 a URL with a user or a password is refused without repeating it", async () => {
    for (const url of ["https://usuario:senha@example.org/debian.iso", "https://usuario@example.org/debian.iso", "ftp://usuario:senha@example.org/debian.iso"]) {
      const r = await fromUrl(url, "--yes");
      expect(r.code).toBe(ExitCode.USAGE);
      expect(r.text).toMatch(/--url/);
      expect(r.text + JSON.stringify(r.data)).not.toMatch(/senha|usuario/);
    }
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 a template of the catalog is sent to aplinfo and its volume comes back", async () => {
    const done = await download(...HERE, "--template", DEBIAN, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual({ path: "POST /nodes/pve1/aplinfo", body: { storage: "local", template: DEBIAN } });
    expect(done.data).toMatchObject({ changed: true, exitStatus: "OK", volume: `local:vztmpl/${DEBIAN}` });
  });

  // SPECSFY: AC-006
  test("AC-006 a template that is not in the catalog is refused before writing", async () => {
    await refused(download(...HERE, "--template", "nao-existe.tar.zst", "--yes"), /"nao-existe\.tar\.zst".*catalog.*proxmox image catalog/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-006
  test("AC-006 a storage that does not take templates is refused, with the ones that do", async () => {
    await refused(download("--node", "pve1", "--storage", "isos", "--template", DEBIAN, "--yes"), /"isos" does not take container templates.*local/);
  });

  // SPECSFY: AC-006
  test("AC-006 a template that is already there is refused", async () => {
    pve.images["pve1/local"]!.push({ volid: `local:vztmpl/${DEBIAN}`, content: "vztmpl", size: 1 });
    await refused(download(...HERE, "--template", DEBIAN, "--yes"), /already/);
  });
});

describe("proxmox image remove", () => {
  beforeEach(() => void pve.images["pve1/local"]!.push({ volid: ISO, content: "iso", size: 734_003_200 }, { volid: `local:vztmpl/${DEBIAN}`, content: "vztmpl", size: 1 }));

  // SPECSFY: AC-007
  test("AC-007 the plan shows volume, kind, storage, node and size, and that there is no way back", async () => {
    const plan = await remove(ISO, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ volume: ISO, kind: "iso", storage: "local", node: "pve1", sizeBytes: 734_003_200, usedBy: [] });
    for (const part of [ISO, "iso", "local", "pve1", "700", "cannot be undone"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 --yes does not replace the typed volume", async () => {
    await refused(remove(ISO, "--yes"), /--confirm local:iso\/debian\.iso/);
  });

  // SPECSFY: AC-007
  test("AC-007 another text in --confirm is refused too", async () => {
    await refused(remove(ISO, "--confirm", "debian.iso"), /--confirm local:iso\/debian\.iso/);
  });

  // SPECSFY: AC-008
  test("AC-008 deletes the volume and waits for the task", async () => {
    const done = await remove(ISO, "--confirm", ISO);
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["DELETE /nodes/pve1/storage/local/content/local:iso/debian.iso"]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, removed: true, exitStatus: "OK", volume: ISO });
    expect(done.text).toMatch(/Removed.*local:iso\/debian\.iso/);
  });

  // SPECSFY: AC-008
  test("AC-008 an answer without a task ends at once", async () => {
    pve.withTask = false;
    const done = await remove(ISO, "--confirm", ISO);
    expect(done.code).toBe(0);
    expect(done.data).toMatchObject({ changed: true, removed: true });
    expect(done.data).not.toHaveProperty("upid");
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 a failed task brings the message of Proxmox and the UPID", async () => {
    const { images } = pve;
    pve = Object.assign(cluster({ exitstatus: "unlink failed: Permission denied" }), { images });
    const failed = await remove(ISO, "--confirm", ISO);
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/unlink failed: Permission denied.*UPID:/);
  });

  // SPECSFY: AC-009
  test("AC-009 what is not an ISO or a template is refused, pointing at backup remove", async () => {
    for (const volume of ["local-lvm:vm-100-disk-0", "local:backup/vzdump-qemu-100.vma.zst", "local:iso/../x.iso", "debian.iso"]) {
      await refused(remove(volume, "--confirm", volume), /ISO.*template.*proxmox backup remove/);
    }
  });

  // SPECSFY: AC-009
  test("AC-009 an image that does not exist is refused, pointing at the list", async () => {
    await refused(remove("local:iso/sumiu.iso", "--confirm", "local:iso/sumiu.iso"), /"local:iso\/sumiu\.iso".*proxmox image list/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan names the VMs whose CD drive has the ISO", async () => {
    pve.configs[100]!.ide2 = `${ISO},media=cdrom,size=700M`;
    // The local storage of pve2 is another one, though the volume has the same name.
    pve.configs[103]!.ide2 = `${ISO},media=cdrom`;
    const plan = await remove(ISO, "--dry-run");
    expect(plan.data.plan.usedBy).toEqual([100]);
    expect(plan.text).toMatch(/! .*VM 100/);
  });

  // SPECSFY: AC-009
  test("AC-009 on a shared storage it looks at every node and names the VM it could not read", async () => {
    pve.configs[100]!.ide2 = "nas:iso/win11.iso,media=cdrom";
    delete pve.configs[103];
    const plan = await remove("nas:iso/win11.iso", "--dry-run");
    expect(plan.data.plan).toMatchObject({ usedBy: [100], unchecked: [103] });
    expect(plan.text).toMatch(/could not.*103/);
  });

  // SPECSFY: AC-009
  test("AC-009 a template does not read the configuration of any guest", async () => {
    expect((await remove(`local:vztmpl/${DEBIAN}`, "--dry-run")).data.plan).toMatchObject({ kind: "template", usedBy: [] });
    expect(pve.calls.filter((c) => c.includes("/config"))).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 the same volume on two nodes is refused, because it does not tell which file", async () => {
    pve.storages.push({ ...pve.storages[0]!, node: "pve2" });
    pve.images["pve2/local"] = [{ volid: ISO, content: "iso", size: 1 }];
    await refused(remove(ISO, "--confirm", ISO), /more than one node.*pve1, pve2.*--node/);
  });

  // SPECSFY: AC-009
  test("AC-009 --node chooses the file when two nodes have the same volume", async () => {
    pve.storages.push({ ...pve.storages[0]!, node: "pve2" });
    pve.images["pve2/local"] = [{ volid: ISO, content: "iso", size: 1 }];
    pve.configs[100]!.ide2 = `${ISO},media=cdrom`;
    expect((await remove(ISO, "--node", "pve2", "--dry-run")).data.plan).toMatchObject({ node: "pve2", sizeBytes: 1, usedBy: [] });
    expect((await remove(ISO, "--node", "pve1", "--dry-run")).data.plan).toMatchObject({ node: "pve1", usedBy: [100] });
    expect(pve.writes()).toEqual([]);
    expect((await remove(ISO, "--node", "pve2", "--confirm", ISO)).data).toMatchObject({ removed: true, volume: ISO });
    expect(pve.writes()).toEqual(["DELETE /nodes/pve2/storage/local/content/local:iso/debian.iso"]);
  });

  // SPECSFY: AC-009
  test("AC-009 --node with a node that does not exist, or without the image, is refused", async () => {
    pve.storages.push({ ...pve.storages[0]!, node: "pve2" });
    await refused(remove(ISO, "--node", "pve9", "--confirm", ISO), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
    await refused(remove(ISO, "--node", "pve2", "--confirm", ISO), /no image "local:iso\/debian\.iso".*on node pve2/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 --node takes any node of a shared storage", async () => {
    pve.images["pve2/nas"] = pve.images["pve1/nas"]!;
    expect((await remove("nas:iso/win11.iso", "--node", "pve2", "--dry-run")).data.plan).toMatchObject({ node: "pve2", volume: "nas:iso/win11.iso" });
  });
});
