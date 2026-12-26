/**
 * Resources and disks of Proxmox VMs and containers, through the commands and
 * the real parser, over a fake API (spec 0094, AC-013 to AC-018).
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

const GIB = 1024 ** 3;
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated node with two VMs, a template and a container. `refuse` is the 500 of the next write. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  let polls = 0;
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 200, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
      { vmid: 9000, type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
    ] as Array<Record<string, any>>,
    // Perl sends numbers as text now and then, and ends the description with a line break.
    configs: {
      100: { name: "web", cores: 2, memory: "2048", description: "antiga\n", scsi0: "local-lvm:vm-100-disk-0,iothread=1,size=32G", ide2: "local:iso/debian-13.iso,media=cdrom,size=700M" },
      200: { hostname: "app01", cores: 1, memory: 512, swap: 512, onboot: 1, rootfs: "local-lvm:vm-200-disk-0,size=8G", mp0: "/srv/dados,mp=/dados" },
      9000: { name: "base", scsi0: "local-lvm:base-9000-disk-0,size=10G" },
    } as Record<number, Record<string, any>>,
    calls: [] as string[], clock: 0, refuse: undefined as string | undefined, withTask: true,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      if (method !== "GET" && self.refuse) return Response.json({ data: null, message: self.refuse }, { status: 500 });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, id, rest] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(status\/current|config|resize)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      const config = self.configs[Number(id)]!;
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      if (method === "GET") return ok(config);
      if (rest === "config") {
        const { delete: gone, ...set } = params;
        Object.assign(config, set);
        if (gone) delete config[gone];
        return ok(null);
      }
      const [, plus, size] = params.size!.match(/^(\+?)(\d+)G$/)!;
      config[params.disk!] = config[params.disk!].replace(/size=(\d+)G/, (_: string, now: string) => `size=${Number(size) + (plus ? Number(now) : 0)}G`);
      polls = 0;
      return ok(self.withTask ? `UPID:pve1:0001:0002:0003:resize:${id}:root@pam:` : null);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-config-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

/** `setupvibe proxmox guest <argv>`, from the parser to the result. */
async function guest(...argv: string[]) {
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
    const { command, args, options, path } = parse(root, ["guest", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const set = (...argv: string[]) => guest("set", ...argv);
const resize = (...argv: string[]) => guest("resize", ...argv);
const grow = (vmid: string, disk: string, size: string, ...rest: string[]) => resize(vmid, "--disk", disk, "--size", size, ...rest);

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox guest set", () => {
  // SPECSFY: AC-013
  test("AC-013 the plan shows before and after, and writes nothing", async () => {
    const plan = await set("100", "--cores", "4", "--memory", "4096", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({
      dryRun: true,
      plan: { vmid: 100, type: "vm", node: "pve1", warning: null, method: "PUT", path: "/nodes/pve1/qemu/100/config", changes: [{ field: "cores", current: "2", next: "4" }, { field: "memory", current: "2048", next: "4096" }] },
    });
    expect(plan.text).toContain("2 → 4");
    expect(plan.text).toContain("2048 → 4096 MiB");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 sends only what changed and returns the new configuration", async () => {
    const done = await set("100", "--cores", "4", "--memory", "2048", "--yes");
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/qemu/100/config?cores=4"]);
    expect(done.data).toMatchObject({ changed: true, config: { cores: 4, memoryMiB: 2048, name: "web", description: "antiga", onBoot: false, swapMiB: null } });
    expect(done.data).not.toHaveProperty("upid");
    expect(done.text).toContain("2 → 4");
  });

  // SPECSFY: AC-013
  test("AC-013 a running guest warns that cores and memory may wait for a restart, and a new name does not", async () => {
    pve.guests[0]!.status = "running";
    for (const option of [["--cores", "4"], ["--memory", "4096"]]) expect((await set("100", ...option, "--dry-run")).text).toMatch(/! .*restart/);
    expect((await set("100", "--name", "web02", "--dry-run")).data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-013
  test("AC-013 what Proxmox leaves out has its default: 1 core in a VM and 512 MiB", async () => {
    pve.configs[100] = { name: "web" };
    pve.configs[200] = { hostname: "app01" };
    expect((await set("100", "--cores", "2", "--memory", "1024", "--dry-run")).data.plan.changes).toEqual([{ field: "cores", current: "1", next: "2" }, { field: "memory", current: "512", next: "1024" }]);
    // A container without a limit uses every core of the node.
    expect((await set("200", "--cores", "2", "--dry-run")).data.plan.changes).toEqual([{ field: "cores", current: null, next: "2" }]);
  });

  // SPECSFY: AC-013
  test("AC-013 without a terminal it asks for --yes, and a refusal arrives whole", async () => {
    await refused(set("100", "--cores", "4"), /--yes/);
    pve.refuse = "MAX 2 vcpus allowed per VM on this node";
    const failed = await set("100", "--cores", "4", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain(pve.refuse);
  });

  // SPECSFY: AC-014
  test("AC-014 each option goes in its field", async () => {
    const rows: Array<[string, string[], string]> = [
      ["100", ["--name", "web02"], "qemu/100/config?name=web02"],
      ["200", ["--name", "app02"], "lxc/200/config?hostname=app02"],
      ["100", ["--description", "loja"], "qemu/100/config?description=loja"],
      ["100", ["--onboot", "true"], "qemu/100/config?onboot=1"],
      ["200", ["--onboot", "false"], "lxc/200/config?onboot=0"],
      ["200", ["--swap", "1024"], "lxc/200/config?swap=1024"],
    ];
    for (const [vmid, options, sent] of rows) {
      pve = cluster();
      expect((await set(vmid, ...options, "--yes")).code, options.join(" ")).toBe(0);
      expect(pve.writes()).toEqual([`PUT /nodes/pve1/${sent}`]);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a container uses the lxc path and returns its swap", async () => {
    const done = await set("200", "--memory", "1024", "--swap", "0", "--yes");
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/lxc/200/config?memory=1024&swap=0"]);
    expect(done.data.config).toMatchObject({ name: "app01", memoryMiB: 1024, swapMiB: 0, onBoot: true });
  });

  // SPECSFY: AC-014
  test("AC-014 an empty description takes the present one out", async () => {
    const done = await set("100", "--description", "", "--yes");
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/qemu/100/config?delete=description"]);
    expect(done.data.config.description).toBeNull();
  });

  // SPECSFY: AC-014
  test("AC-014 a template takes new resources too", async () => {
    expect((await set("9000", "--cores", "2", "--yes")).code).toBe(0);
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/qemu/9000/config?cores=2"]);
  });

  // SPECSFY: AC-015
  test("AC-015 refuses a guest that does not exist and a call without a change", async () => {
    await refused(set("999", "--cores", "2", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(set("100", "--yes"), /nothing to change/i);
  });

  // SPECSFY: AC-015
  test("AC-015 refuses values out of the rule", async () => {
    await refused(set("100", "--cores", "0", "--yes"), /--cores.*whole number, 1 or more/);
    for (const memory of ["dez", "8"]) await refused(set("100", "--memory", memory, "--yes"), /--memory.*whole number of MiB, 16 or more/);
    await refused(set("100", "--swap", "512", "--yes"), /--swap.*container/);
    await refused(set("100", "--onboot", "talvez", "--yes"), /--onboot.*true, false/);
    await refused(set("100", "--name", "web 02", "--yes"), /--name.*letters, digits, hyphens and dots/);
  });

  // SPECSFY: AC-015
  test("AC-015 with everything already as asked nothing is sent and it says so", async () => {
    for (const option of [["--cores", "2"], ["--description", "antiga"], ["--onboot", "false"], ["--name", "web"]]) {
      const same = await set("100", ...option, "--yes");
      expect(same.code).toBe(0);
      expect(same.data.changed).toBe(false);
      expect(same.text).toMatch(/nothing to do/);
    }
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox guest resize", () => {
  // SPECSFY: AC-016
  test("AC-016 the plan shows before and after, that there is no way back and that the partition is apart", async () => {
    const plan = await grow("100", "scsi0", "+10G", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ vmid: 100, disk: "scsi0", size: "+10G", currentGiB: 32, nextGiB: 42, method: "PUT", path: "/nodes/pve1/qemu/100/resize" });
    expect(plan.text).toContain("32 → 42 GiB");
    expect(plan.text).toMatch(/cannot be made smaller/);
    expect(plan.text).toMatch(/partition and the file system/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 sends the size as given, waits for the task and returns the disk", async () => {
    const done = await grow("100", "scsi0", "+10G", "--yes");
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/qemu/100/resize?disk=scsi0&size=%2B10G"]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, upid: "UPID:pve1:0001:0002:0003:resize:100:root@pam:", exitStatus: "OK", disk: { id: "scsi0", sizeBytes: 42 * GIB } });
  });

  // SPECSFY: AC-016
  test("AC-016 a failed task and the time limit bring the message and the UPID", async () => {
    pve = cluster({ exitstatus: "lvextend: insufficient free space" });
    const failed = await grow("100", "scsi0", "+10G", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/insufficient free space.*UPID:/);
    pve = cluster({ polls: 100_000 });
    const late = await grow("100", "scsi0", "+10G", "--timeout", "5", "--yes");
    expect(late.text).toMatch(/5 s.*still running in Proxmox.*UPID:/);
  });

  // SPECSFY: AC-017
  test("AC-017 takes the final size", async () => {
    expect((await grow("100", "scsi0", "50G", "--dry-run")).text).toContain("32 → 50 GiB");
    await grow("100", "scsi0", "50G", "--yes");
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/qemu/100/resize?disk=scsi0&size=50G"]);
  });

  // SPECSFY: AC-017
  test("AC-017 a container uses the lxc path, without the warning of the partition", async () => {
    const plan = await grow("200", "rootfs", "+4G", "--dry-run");
    expect(plan.data.plan).toMatchObject({ currentGiB: 8, nextGiB: 12 });
    expect(plan.text).not.toMatch(/partition/);
    await grow("200", "rootfs", "+4G", "--yes");
    expect(pve.writes()).toEqual(["PUT /nodes/pve1/lxc/200/resize?disk=rootfs&size=%2B4G"]);
  });

  // SPECSFY: AC-017
  test("AC-017 an answer without a task ends at once", async () => {
    pve.withTask = false;
    const done = await grow("100", "scsi0", "+10G", "--yes");
    expect(done.code).toBe(0);
    expect(done.data).not.toHaveProperty("upid");
    expect(done.data.disk.sizeBytes).toBe(42 * GIB);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 a missing option is named, by the parser and by the module", async () => {
    await refused(resize("100", "--size", "+10G", "--yes"), /--disk/);
    await refused(resize("100", "--disk", "scsi0", "--yes"), /--size/);
    const { planGuestResize } = await import("../proxmox/guest-config");
    const transport = { request: async () => { throw new Error("no request expected"); }, update: async () => {} };
    await expect(planGuestResize(transport, { connection: "casa", vmid: 100, size: "+10G" })).rejects.toThrow("--disk");
    await expect(planGuestResize(transport, { connection: "casa", vmid: 100, disk: "scsi0" })).rejects.toThrow("--size");
  });

  // SPECSFY: AC-018
  test("AC-018 refuses a disk that does not exist, a CD, a folder of the node and a template", async () => {
    await refused(grow("100", "scsi9", "+10G", "--yes"), /no disk "scsi9".*scsi0/, ExitCode.NOT_FOUND);
    await refused(grow("100", "ide2", "+1G", "--yes"), /"ide2" is a CD/);
    await refused(grow("200", "mp0", "+1G", "--yes"), /"mp0" is a folder or device of the node/);
    await refused(grow("9000", "scsi0", "+1G", "--yes"), /template/);
    await refused(grow("999", "scsi0", "+1G", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-018
  test("AC-018 refuses a size that is smaller, the same or in another format", async () => {
    await refused(grow("100", "scsi0", "10G", "--yes"), /smaller than the present.*only grows/);
    await refused(grow("100", "scsi0", "32G", "--yes"), /already has 32 GiB/);
    for (const size of ["10", "1T", "+0G", "0G", "1.5G", "10g", "+10"]) await refused(grow("100", "scsi0", size, "--yes"), /50G.*or \+10G/);
    // A value that starts with a hyphen reads as an option, unless it is joined by the equals sign.
    await refused(resize("100", "--disk", "scsi0", "--size=-5G", "--yes"), /50G.*or \+10G/);
    await refused(grow("100", "scsi0", "-5G", "--yes"), /--size.*50G.*\+10G/);
  });

  // SPECSFY: AC-018
  test("AC-018 refuses a disk whose size Proxmox does not tell", async () => {
    pve.configs[100]!.scsi0 = "local-lvm:vm-100-disk-0";
    await refused(grow("100", "scsi0", "+10G", "--yes"), /size of "scsi0"/, ExitCode.NETWORK_OR_API);
  });
});
