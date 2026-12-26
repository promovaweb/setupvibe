/**
 * Proxmox images and bridges, and the creation of VMs and containers, through
 * the commands and the real parser, over a fake API (spec 0094, AC-001 to
 * AC-012).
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

const ISO = "local:iso/debian-13.iso";
const TEMPLATE = "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst";
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGZha2VrZXlmYWtla2V5ZmFrZWtleWZha2VrZXlmYWtl luiz";
const VM = ["--node", "pve1", "--name", "web01", "--storage", "local-lvm", "--disk", "32"];
const CT = ["--node", "pve1", "--hostname", "app01", "--template", TEMPLATE, "--storage", "local-lvm", "--disk", "8"];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;
let stderr: string[];

/** Simulated cluster of two nodes. `refuse` answers the next writes. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const row = (node: string, storage: string, plugintype: string, content: string, shared = 0) => ({ node, storage, plugintype, content, shared, status: "available" });
  let polls = 0;
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }],
    guests: [{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }] as Array<Record<string, unknown>>,
    storages: [
      row("pve1", "local", "dir", "backup,iso,vztmpl"), row("pve1", "local-lvm", "lvmthin", "images,rootdir"), row("pve1", "ssd", "lvmthin", "images"),
      row("pve1", "nas", "nfs", "iso", 1), row("pve2", "nas", "nfs", "iso", 1), row("pve2", "local", "dir", "iso,vztmpl"),
    ],
    images: {
      "pve1/local": [{ volid: ISO, content: "iso", size: 700_000_000 }, { volid: TEMPLATE, content: "vztmpl", size: "130000000" }],
      "pve1/nas": [{ volid: "nas:iso/win11.iso", content: "iso", size: 5_000_000_000 }],
      "pve2/nas": [{ volid: "nas:iso/win11.iso", content: "iso", size: 5_000_000_000 }],
      "pve2/local": [{ volid: "local:iso/alpine.iso", content: "iso" }],
    } as Record<string, Array<Record<string, unknown>>>,
    bridges: {
      pve1: [{ iface: "vmbr1", type: "bridge", comments: "interna\n" }, { iface: "vmbr0", type: "bridge", active: 1, cidr: "192.168.1.10/24", address: "192.168.1.10" }],
      pve2: [{ iface: "vmbr0", type: "bridge", active: "1", address: "192.168.1.11" }],
    } as Record<string, Array<Record<string, unknown>>>,
    calls: [] as string[], clock: 0, refuse: undefined as { status: number; message: string } | undefined,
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
      if (path === "/cluster/nextid") return ok("105");
      if (path === "/cluster/resources") return ok(params.type === "storage" ? self.storages : self.guests);
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (rest === "network") return self.nodes.some((n) => n.node === node && n.status === "online") ? ok(self.bridges[node] ?? []) : fail(500, `hostname lookup '${node}' failed`);
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return ok((self.images[`${node}/${storage}`] ?? []).filter((i) => i.content === params.content));
      if (method === "POST" && (rest === "qemu" || rest === "lxc")) {
        polls = 0;
        self.guests.push({ vmid: Number(params.vmid), type: rest, name: params.name ?? params.hostname, node, status: params.start ? "running" : "stopped" });
        return ok(`UPID:${node}:0001:0002:0003:${rest === "qemu" ? "qmcreate" : "vzcreate"}:${params.vmid}:root@pam:`);
      }
      const vmid = rest.match(/^(?:qemu|lxc)\/(\d+)\/status\/current$/)?.[1];
      if (vmid) return ok({ status: self.guests.find((g) => g.vmid === Number(vmid))!.status });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-create-"));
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

/** `setupvibe proxmox <argv>`, from the parser to the result. */
async function proxmox(...argv: string[]) {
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
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: (line) => void stderr.push(line), interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const images = (...argv: string[]) => proxmox("image", "list", ...argv);
const bridges = (...argv: string[]) => proxmox("bridges", ...argv);
const vm = (...argv: string[]) => proxmox("vm", "create", ...argv);
const ct = (...argv: string[]) => proxmox("ct", "create", ...argv);
const volumes = async (...argv: string[]) => (await images(...argv, "--json")).data.images.map((i: any) => i.volume);

/** `argv` without an option and its value. */
function without(argv: string[], option: string): string[] {
  const at = argv.indexOf(option);
  return [...argv.slice(0, at), ...argv.slice(at + 2)];
}

/** `argv` with another value in an option. */
function withValue(argv: string[], option: string, value: string): string[] {
  const at = argv.indexOf(option);
  return [...argv.slice(0, at + 1), value, ...argv.slice(at + 2)];
}

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox image list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings volume, file name, kind, storage, node and size, by kind and name", async () => {
    pve.storages = pve.storages.slice(0, 3);
    const listed = await images("--json");
    expect(listed.code).toBe(0);
    expect(listed.data).toEqual({
      connection: "casa",
      images: [
        { volume: ISO, name: "debian-13.iso", kind: "iso", storage: "local", node: "pve1", sizeBytes: 700_000_000 },
        { volume: TEMPLATE, name: "debian-13-standard_13.0-1_amd64.tar.zst", kind: "template", storage: "local", node: "pve1", sizeBytes: 130_000_000 },
      ],
    });
  });

  // SPECSFY: AC-001
  test("AC-001 reads each accepted kind once, and never a storage without images", async () => {
    await images();
    const reads = pve.calls.filter((c) => c.includes("/content"));
    expect(reads).toContain("GET /nodes/pve1/storage/local/content?content=iso");
    expect(reads).toContain("GET /nodes/pve1/storage/local/content?content=vztmpl");
    expect(reads.filter((c) => /ssd|local-lvm|nas.*vztmpl/.test(c))).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 a shared storage is read once, from a node that is online", async () => {
    expect((await volumes()).filter((v: string) => v.startsWith("nas:"))).toHaveLength(1);
    pve.nodes[0]!.status = "offline";
    pve.calls.length = 0;
    expect((await images()).data.images.map((i: any) => i.node)).toEqual(["pve2", "pve2"]);
    expect(pve.calls.filter((c) => c.includes("/nas/"))).toEqual(["GET /nodes/pve2/storage/nas/content?content=iso"]);
  });

  // SPECSFY: AC-001
  test("AC-001 the table shows the volume, the kind and where it is", async () => {
    const { text } = await images();
    for (const part of [ISO, TEMPLATE, "iso", "template", "pve1", "nas"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 filters by kind, storage and node", async () => {
    expect(await volumes("--kind", "iso")).toEqual(["local:iso/alpine.iso", ISO, "nas:iso/win11.iso"]);
    expect(await volumes("--kind", "template")).toEqual([TEMPLATE]);
    expect(await volumes("--storage", "local")).toEqual(["local:iso/alpine.iso", ISO, TEMPLATE]);
    expect(await volumes("--node", "pve2")).toEqual(["local:iso/alpine.iso", "nas:iso/win11.iso"]);
  });

  // SPECSFY: AC-002
  test("AC-002 without an image it says how to upload one and ends with 0", async () => {
    pve.images = {};
    const listed = await images();
    expect(listed.code).toBe(0);
    expect(listed.data.images).toEqual([]);
    expect(listed.text).toMatch(/no iso.*template/i);
    expect(listed.text).toMatch(/upload/i);
  });

  // SPECSFY: AC-002
  test("AC-002 another kind is refused, naming the accepted ones", async () => {
    await refused(images("--kind", "disco"), /--kind.*iso, template/);
  });

  // SPECSFY: AC-002
  test("AC-002 a storage or a node that cannot have images is refused with the cause", async () => {
    await refused(images("--storage", "sumiu"), /No storage "sumiu".*local, nas/, ExitCode.NOT_FOUND);
    await refused(images("--storage", "ssd"), /"ssd" does not take/);
    await refused(images("--node", "pve9"), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
    pve.nodes[1]!.status = "offline";
    await refused(images("--node", "pve2"), /pve2 is offline/, ExitCode.NETWORK_OR_API);
  });
});

describe("proxmox bridges", () => {
  // SPECSFY: AC-003
  test("AC-003 brings name, node, state, address and comment, in a single request", async () => {
    const listed = await bridges("--node", "pve1", "--json");
    expect(listed.data).toEqual({
      connection: "casa",
      bridges: [
        { name: "vmbr0", node: "pve1", active: true, address: "192.168.1.10/24", comment: null },
        { name: "vmbr1", node: "pve1", active: false, address: null, comment: "interna" },
      ],
      offlineNodes: [],
    });
    expect(pve.calls).toEqual(["GET /nodes/pve1/network?type=any_bridge"]);
  });

  // SPECSFY: AC-003
  test("AC-003 without --node brings the bridges of every node", async () => {
    const { data } = await bridges("--json");
    expect(data.bridges.map((b: any) => `${b.node}/${b.name}`)).toEqual(["pve1/vmbr0", "pve1/vmbr1", "pve2/vmbr0"]);
    expect(data.bridges[2]).toMatchObject({ active: true, address: "192.168.1.11" });
  });

  // SPECSFY: AC-003
  test("AC-003 the table shows the state, the address and the comment", async () => {
    const { text } = await bridges("--node", "pve1");
    for (const part of ["vmbr0", "vmbr1", "192.168.1.10/24", "yes", "no", "interna"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-004
  test("AC-004 a node that does not exist is refused, naming the ones that do", async () => {
    await refused(bridges("--node", "pve9"), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-004
  test("AC-004 a node without a bridge says so and ends with 0", async () => {
    pve.bridges = {};
    const listed = await bridges("--node", "pve1");
    expect(listed.code).toBe(0);
    expect(listed.data.bridges).toEqual([]);
    expect(listed.text).toMatch(/pve1 has no bridge/);
  });

  // SPECSFY: AC-004
  test("AC-004 a node that is offline is named and the others are shown", async () => {
    pve.nodes[1]!.status = "offline";
    const listed = await bridges();
    expect(listed.code).toBe(0);
    expect(listed.data.offlineNodes).toEqual(["pve2"]);
    expect(listed.data.bridges.map((b: any) => b.node)).toEqual(["pve1", "pve1"]);
    expect(listed.text).toMatch(/offline.*pve2/i);
    await refused(bridges("--node", "pve2"), /pve2 is offline/, ExitCode.NETWORK_OR_API);
  });
});

describe("proxmox vm create", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan shows the free id, the defaults and what was asked, and writes nothing", async () => {
    const plan = await vm(...VM, "--iso", ISO, "--dry-run");
    expect(plan.code).toBe(0);
    expect(pve.calls).toContain("GET /cluster/nextid");
    expect(plan.data).toMatchObject({
      dryRun: true,
      plan: { connection: "casa", type: "vm", vmid: 105, node: "pve1", name: "web01", cores: 2, memoryMiB: 2048, storage: "local-lvm", diskGiB: 32, iso: ISO, bridge: "vmbr0", bios: "seabios", ostype: "l26", warning: null, method: "POST", path: "/nodes/pve1/qemu" },
    });
    for (const part of ["105", "pve1", "web01", "2048 MiB", "32 GiB", "local-lvm", ISO, "vmbr0", "seabios"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 --vmid is used as given, without asking for the next one", async () => {
    expect((await vm(...VM, "--vmid", "150", "--dry-run")).data.plan.vmid).toBe(150);
    expect(pve.calls).not.toContain("GET /cluster/nextid");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 without a terminal it asks for --yes, with what would be created", async () => {
    await refused(vm(...VM), /Create vm 105 \(web01\).*--yes/);
  });

  // SPECSFY: AC-006
  test("AC-006 sends the whole form, waits for the task and returns the guest", async () => {
    const done = await vm(...VM, "--vmid", "150", "--iso", ISO, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual({
      path: "POST /nodes/pve1/qemu",
      body: {
        vmid: "150", name: "web01", cores: "2", memory: "2048", ostype: "l26", scsihw: "virtio-scsi-single",
        scsi0: "local-lvm:32", ide2: `${ISO},media=cdrom`, net0: "virtio,bridge=vmbr0", boot: "order=scsi0;ide2;net0",
      },
    });
    expect(done.data).toMatchObject({ changed: true, upid: "UPID:pve1:0001:0002:0003:qmcreate:150:root@pam:", exitStatus: "OK", guest: { vmid: 150, name: "web01", type: "vm", node: "pve1", status: "stopped" } });
  });

  // SPECSFY: AC-006
  test("AC-006 says that it waits for the task, with the UPID", async () => {
    await vm(...VM, "--vmid", "150", "--yes");
    expect(stderr.join("\n")).toMatch(/UPID:pve1:0001:0002:0003:qmcreate:150:root@pam: started; waiting up to 600 s/);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
  });

  // SPECSFY: AC-006
  test("AC-006 the text says what was created and where", async () => {
    const { text } = await vm(...VM, "--start", "--yes");
    for (const part of ["vm 105 (web01)", "pve1", "running", "UPID:"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-006
  test("AC-006 a failure to read the new guest does not turn the creation into an error", async () => {
    const { handle } = pve;
    pve.handle = (method, path, params) => (path.endsWith("/status/current") ? Response.json({ data: null, message: "busy" }, { status: 500 }) : handle(method, path, params));
    const done = await vm(...VM, "--yes");
    expect(done.code).toBe(0);
    expect(done.data.guest).toMatchObject({ vmid: 105, status: "unknown" });
  });

  // SPECSFY: AC-007
  test("AC-007 each option goes in its field", async () => {
    const rows: Array<[string[], Record<string, string>]> = [
      [["--cores", "4", "--memory", "8192"], { cores: "4", memory: "8192" }],
      [["--bios", "ovmf"], { bios: "ovmf", machine: "q35", efidisk0: "local-lvm:1,efitype=4m,pre-enrolled-keys=1" }],
      [["--bridge", "vmbr1"], { net0: "virtio,bridge=vmbr1" }],
      [["--ostype", "win11"], { ostype: "win11" }],
      [["--agent"], { agent: "1" }],
      [["--onboot"], { onboot: "1" }],
      [["--start"], { start: "1" }],
      [["--description", "loja"], { description: "loja" }],
    ];
    for (const [options, fields] of rows) {
      pve = cluster();
      expect((await vm(...VM, ...options, "--yes")).code, options.join(" ")).toBe(0);
      expect(pve.sent().body).toMatchObject(fields);
    }
  });

  // SPECSFY: AC-007
  test("AC-007 what was not asked is not sent", async () => {
    await vm(...VM, "--bios", "seabios", "--yes");
    for (const field of ["bios", "machine", "efidisk0", "agent", "onboot", "start", "description"]) expect(pve.sent().body).not.toHaveProperty(field);
  });

  // SPECSFY: AC-007
  test("AC-007 without an ISO there is no ide2 and the plan warns", async () => {
    const plan = await vm(...VM, "--dry-run");
    expect(plan.data.plan.iso).toBeNull();
    expect(plan.text).toMatch(/! .*without installation media/);
    await vm(...VM, "--yes");
    expect(pve.sent().body).not.toHaveProperty("ide2");
    expect(pve.sent().body.boot).toBe("order=scsi0;net0");
  });

  // SPECSFY: AC-008
  test("AC-008 a missing option is named", async () => {
    for (const option of ["--node", "--name", "--storage", "--disk"]) await refused(vm(...without(VM, option), "--yes"), new RegExp(option));
  });

  // SPECSFY: AC-008
  test("AC-008 the module names the missing option too, for who does not go through the parser", async () => {
    const { planVmCreate } = await import("../proxmox/provision");
    const transport = { request: async () => { throw new Error("no request expected"); }, update: async () => {} };
    const whole = { connection: "casa", node: "pve1", name: "web01", storage: "local-lvm", disk: "32" };
    for (const field of ["node", "name", "storage", "disk"]) {
      await expect(planVmCreate(transport, { ...whole, [field]: undefined })).rejects.toThrow(`--${field}`);
      await expect(planVmCreate(transport, { ...whole, [field]: " " })).rejects.toThrow(`--${field}`);
    }
  });

  // SPECSFY: AC-008
  test("AC-008 refuses an invalid name", async () => {
    for (const name of ["web 01", "web_01", "web01-", ".web", "a..b", "a".repeat(64)]) await refused(vm(...withValue(VM, "--name", name), "--yes"), /letters, digits, hyphens and dots/);
  });

  // SPECSFY: AC-008
  test("AC-008 refuses a node or a storage that does not fit", async () => {
    await refused(vm(...withValue(VM, "--node", "pve9"), "--yes"), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
    await refused(vm(...withValue(VM, "--storage", "local"), "--yes"), /"local" does not take VM disks/);
    await refused(vm(...withValue(VM, "--storage", "sumiu"), "--yes"), /No storage "sumiu"/, ExitCode.NOT_FOUND);
    pve.storages[1]!.status = "unknown";
    await refused(vm(...VM, "--yes"), /not active/, ExitCode.NETWORK_OR_API);
  });

  // SPECSFY: AC-008
  test("AC-008 refuses numbers out of the rule", async () => {
    for (const disk of ["0", "1.5", "32G", "dez"]) await refused(vm(...withValue(VM, "--disk", disk), "--yes"), /--disk.*whole number of GiB, 1 or more/);
    for (const memory of ["8", "2G"]) await refused(vm(...VM, "--memory", memory, "--yes"), /--memory.*whole number of MiB, 16 or more/);
    await refused(vm(...VM, "--cores", "0", "--yes"), /--cores.*whole number, 1 or more/);
  });

  // SPECSFY: AC-008
  test("AC-008 refuses an id in use, an ISO or a bridge that does not exist, and another firmware or system", async () => {
    await refused(vm(...VM, "--vmid", "100", "--yes"), /id 100 is already in use/);
    await refused(vm(...VM, "--vmid", "99", "--yes"), /100 to 999999999/);
    await refused(vm(...VM, "--iso", "local:iso/x.iso", "--yes"), /no ISO "local:iso\/x.iso"/i, ExitCode.NOT_FOUND);
    await refused(vm(...VM, "--iso", TEMPLATE, "--yes"), /no ISO/i, ExitCode.NOT_FOUND);
    await refused(vm(...VM, "--iso", "debian.iso", "--yes"), /--iso.*storage:iso/);
    await refused(vm(...VM, "--bridge", "vmbr9", "--yes"), /No bridge "vmbr9" on node pve1.*vmbr0, vmbr1/, ExitCode.NOT_FOUND);
    await refused(vm(...VM, "--bios", "uefi", "--yes"), /--bios.*seabios, ovmf/);
    await refused(vm(...VM, "--ostype", "dos", "--yes"), /--ostype.*l26/);
  });
});

describe("proxmox ct create", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan shows the defaults, DHCP and that it is unprivileged, and writes nothing", async () => {
    const plan = await ct(...CT, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ type: "lxc", vmid: 105, node: "pve1", name: "app01", template: TEMPLATE, cores: 1, memoryMiB: 512, swapMiB: 512, storage: "local-lvm", diskGiB: 8, bridge: "vmbr0", ip: "dhcp", gateway: null, unprivileged: true });
    for (const part of ["105", "pve1", "app01", TEMPLATE, "512 MiB", "8 GiB", "vmbr0", "dhcp", "unprivileged"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 sends the whole form", async () => {
    await ct(...CT, "--vmid", "200", "--yes");
    expect(pve.sent()).toEqual({
      path: "POST /nodes/pve1/lxc",
      body: { vmid: "200", hostname: "app01", ostemplate: TEMPLATE, cores: "1", memory: "512", swap: "512", rootfs: "local-lvm:8", net0: "name=eth0,bridge=vmbr0,ip=dhcp", unprivileged: "1" },
    });
  });

  // SPECSFY: AC-009
  test("AC-009 waits for the task and returns the guest", async () => {
    const done = await ct(...CT, "--vmid", "200", "--yes");
    expect(done.code).toBe(0);
    expect(done.data).toMatchObject({ changed: true, upid: "UPID:pve1:0001:0002:0003:vzcreate:200:root@pam:", exitStatus: "OK", guest: { vmid: 200, name: "app01", type: "lxc", node: "pve1", status: "stopped" } });
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
  });

  // SPECSFY: AC-010
  test("AC-010 each option goes in its field", async () => {
    const rows: Array<[string[], Record<string, string>]> = [
      [["--ip", "192.168.1.50/24", "--gateway", "192.168.1.1"], { net0: "name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1" }],
      [["--ip", "192.168.1.50/24", "--bridge", "vmbr1"], { net0: "name=eth0,bridge=vmbr1,ip=192.168.1.50/24" }],
      [["--cores", "2", "--memory", "1024", "--swap", "0"], { cores: "2", memory: "1024", swap: "0" }],
      [["--ssh-public-key", KEY], { "ssh-public-keys": KEY }],
      [["--privileged"], { unprivileged: "0" }],
      [["--nesting"], { features: "nesting=1" }],
      [["--onboot", "--start"], { onboot: "1", start: "1" }],
    ];
    for (const [options, fields] of rows) {
      pve = cluster();
      expect((await ct(...CT, ...options, "--yes")).code, options.join(" ")).toBe(0);
      expect(pve.sent().body).toMatchObject(fields);
    }
  });

  // SPECSFY: AC-010
  test("AC-010 without a public key the plan points to the console of the node; with one it does not", async () => {
    const plan = await ct(...CT, "--dry-run");
    expect(plan.data.plan.warning).toMatch(/no password.*console/i);
    expect(plan.text).toContain(plan.data.plan.warning);
    expect((await ct(...CT, "--ssh-public-key", KEY, "--dry-run")).data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-010
  test("AC-010 a privileged container warns about what the token needs, and about nesting", async () => {
    const privileged = await ct(...CT, "--ssh-public-key", KEY, "--privileged", "--dry-run");
    expect(privileged.data.plan.warning).toMatch(/Sys\.Modify on \//);
    const both = await ct(...CT, "--ssh-public-key", KEY, "--privileged", "--nesting", "--dry-run");
    expect(both.data.plan.warning).toMatch(/root@pam.*nesting/);
    expect(both.data.plan.warning).not.toMatch(/Sys\.Modify/);
    expect((await ct(...CT, "--ssh-public-key", KEY, "--nesting", "--dry-run")).data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-010
  test("AC-010 there is no password option", async () => {
    await refused(ct(...CT, "--password", "x", "--yes"), /Unknown option: --password/);
  });

  // SPECSFY: AC-011
  test("AC-011 a missing option is named, by the parser and by the module", async () => {
    for (const option of ["--template", "--hostname", "--node", "--storage", "--disk"]) await refused(ct(...without(CT, option), "--yes"), new RegExp(option));
    const { planCtCreate } = await import("../proxmox/provision");
    const transport = { request: async () => { throw new Error("no request expected"); }, update: async () => {} };
    const whole = { connection: "casa", node: "pve1", name: "app01", template: TEMPLATE, storage: "local-lvm", disk: "8" };
    await expect(planCtCreate(transport, { ...whole, name: undefined })).rejects.toThrow("--hostname");
    await expect(planCtCreate(transport, { ...whole, template: undefined })).rejects.toThrow("--template");
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a template, a storage, a name or an id that does not fit", async () => {
    await refused(ct(...withValue(CT, "--template", "local:vztmpl/x.tar.zst"), "--yes"), /no template "local:vztmpl\/x.tar.zst"/i, ExitCode.NOT_FOUND);
    await refused(ct(...withValue(CT, "--template", ISO), "--yes"), /no template/i, ExitCode.NOT_FOUND);
    await refused(ct(...withValue(CT, "--storage", "local"), "--yes"), /"local" does not take container disks/);
    await refused(ct(...withValue(CT, "--hostname", "app_01"), "--yes"), /--hostname.*letters, digits, hyphens and dots/);
    await refused(ct(...CT, "--vmid", "100", "--yes"), /id 100 is already in use/);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses an address that is not DHCP nor a CIDR, and a gateway without a fixed one", async () => {
    for (const ip of ["192.168.1.50", "192.168.1.500/24", "192.168.1.50/33", "192.168.1.50/0", "fd00::1/64", "auto"]) await refused(ct(...CT, "--ip", ip, "--yes"), /--ip.*dhcp.*192\.168\.1\.50\/24/);
    await refused(ct(...CT, "--gateway", "192.168.1.1", "--yes"), /--gateway.*fixed address.*--ip/);
    await refused(ct(...CT, "--ip", "192.168.1.50/24", "--gateway", "roteador", "--yes"), /--gateway.*IPv4/);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a public key in another format, without repeating it", async () => {
    for (const key of ["abc", "ssh-ed25519", "ssh-ed25519 !!!", "ssh-dss AAAAB3NzaC1kc3MAAACB", "BEGIN OPENSSH PRIVATE KEY segredo", `${KEY}\n${KEY}`]) {
      const result = ct(...CT, "--ssh-public-key", key, "--yes");
      await refused(result, /--ssh-public-key.*OpenSSH/);
      expect((await result).text).not.toContain(key);
    }
    for (const swap of ["1.5", "x"]) await refused(ct(...CT, "--swap", swap, "--yes"), /--swap.*whole number of MiB, 0 or more/);
  });
});

describe("creation tasks that do not end well", () => {
  // SPECSFY: AC-012
  test("AC-012 a failed task brings the whole message and the UPID", async () => {
    const reason = "unable to create VM 150 - no such logical volume";
    pve = cluster({ exitstatus: reason });
    const failed = await vm(...VM, "--vmid", "150", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain(reason);
    expect(failed.text).toContain("UPID:pve1:0001:0002:0003:qmcreate:150:root@pam:");
  });

  // SPECSFY: AC-012
  test("AC-012 at the time limit it says that the task goes on, with the UPID", async () => {
    pve = cluster({ polls: 100_000 });
    const late = await ct(...CT, "--vmid", "200", "--yes");
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/creation.*600 s.*continues in Proxmox.*UPID:pve1:0001:0002:0003:vzcreate:200:root@pam:/);
    expect(pve.clock).toBe(600_000);
    pve = cluster({ polls: 100_000 });
    expect((await vm(...VM, "--timeout", "5", "--yes")).text).toContain("5 s");
  });

  // SPECSFY: AC-012
  test("AC-012 a refusal at once arrives whole, with the missing permission", async () => {
    const reason = "Permission check failed (/vms/150, VM.Allocate)";
    pve.refuse = { status: 403, message: reason };
    const denied = await vm(...VM, "--vmid", "150", "--yes");
    expect(denied.code).toBe(ExitCode.PERMISSION);
    expect(denied.text).toContain(reason);
    pve.refuse = { status: 500, message: "storage 'local-lvm' is full" };
    const failed = await ct(...CT, "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain("storage 'local-lvm' is full");
  });
});
