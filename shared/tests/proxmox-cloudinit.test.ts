/**
 * Cloud-init of Proxmox VMs: the read and the change, through the commands and
 * the real parser, over a fake API (spec 0097, AC-001 to AC-009).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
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

// Made for the tests, from 32 equal bytes; the fingerprints are the ones of `ssh-keygen -lf`.
const KEY_A = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB luiz@notebook";
const KEY_B = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC ci@build";
const PRINT_A = "SHA256:RXm/ruZ0eTzRXKwi1AQEDynB0VgHQ2ac9KPSFdf/YnA";
const PRINT_B = "SHA256:baqJQcVDEweKmw1OiZxGooCG2MGxYtwsQQzzOstxmiA";
const FAKE_PASSWORD = "FAKE-PASSWORD-VALUE";
const VM = "/nodes/pve1/qemu/100";
const NO_DRIVE = "/nodes/pve1/qemu/110";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated node with a VM with cloud-init, one without the drive, a template and a container. */
function cluster(task: { exitstatus?: string; synchronous?: boolean } = {}) {
  let polls = 0;
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 110, type: "qemu", name: "bare", status: "stopped", node: "pve1" },
      { vmid: 120, type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
      { vmid: 200, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
    ] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web", scsi0: "local-lvm:vm-100-disk-0,size=32G", ide2: "local-lvm:vm-100-cloudinit,media=cdrom,size=4M",
        net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0", net1: "virtio=BC:24:11:AA:BB:CD,bridge=vmbr1",
        ciuser: "deploy", cipassword: FAKE_PASSWORD, sshkeys: encodeURIComponent(`${KEY_A}\n${KEY_B}\n`), ipconfig0: "ip=192.168.1.10/24,gw=192.168.1.1", nameserver: "1.1.1.1",
      },
      110: { name: "bare", scsi0: "local-lvm:vm-110-disk-0,size=10G", net0: "virtio=BC:24:11:AA:BB:CE,bridge=vmbr0", ciuser: "old" },
      120: { name: "base", scsi0: "local-lvm:base-120-disk-0,size=10G", ide2: "local-lvm:vm-120-cloudinit,media=cdrom,size=4M", net0: "virtio=BC:24:11:AA:BB:CF,bridge=vmbr0" },
      200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G" },
    } as Record<number, Record<string, any>>,
    /** Answer of the route of the pending values. */
    pending: [{ key: "ciuser", value: "deploy" }] as unknown,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[], clock: 0,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Writes as path and form. */
    sent: () => self.writes().map((c) => {
      const [path, query] = c.split("?");
      return [path!, Object.fromEntries(new URLSearchParams(query))];
    }),
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, id, rest] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(status\/current|config|cloudinit)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      if (rest === "cloudinit") return ok(method === "GET" ? self.pending : null);
      const config = self.configs[Number(id)]!;
      if (method === "GET") return ok(config);
      const { delete: gone, ...set } = params;
      Object.assign(config, set);
      for (const key of gone?.split(",") ?? []) delete config[key];
      polls = 0;
      return ok(task.synchronous ? null : `UPID:pve1:0001:0002:0003:qmconfig:${id}:root@pam:`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cloudinit-"));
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
const cloudinit = (...argv: string[]) => guest("cloudinit", ...argv);
const set = (...argv: string[]) => cloudinit("set", ...argv);
const run = (vmid: number) => { pve.guests.find((g) => g.vmid === vmid)!.status = "running"; };
const everything = (r: { data: unknown; text: string }) => `${JSON.stringify(r.data)}\n${r.text}`;
/** Everything under the home of the test, with the run logs. */
const written = () => readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; data: unknown; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
  return r;
}

describe("proxmox guest cloudinit", () => {
  // SPECSFY: AC-001
  test("AC-001 brings the drive, the user, the keys with their fingerprints, the networks and the DNS", async () => {
    const read = await cloudinit("100", "--json");
    expect(read.code).toBe(0);
    expect(read.data).toEqual({
      connection: "casa", vmid: 100,
      drive: { id: "ide2", volume: "local-lvm:vm-100-cloudinit", storage: "local-lvm" },
      user: "deploy", passwordSet: true,
      sshKeys: [{ type: "ssh-ed25519", comment: "luiz@notebook", fingerprint: PRINT_A, key: KEY_A }, { type: "ssh-ed25519", comment: "ci@build", fingerprint: PRINT_B, key: KEY_B }],
      networks: [
        { net: "net0", bridge: "vmbr0", configured: true, ip: "192.168.1.10/24", gateway: "192.168.1.1", ip6: null, gateway6: null },
        { net: "net1", bridge: "vmbr1", configured: false, ip: null, gateway: null, ip6: null, gateway6: null },
      ],
      nameserver: "1.1.1.1", searchdomain: null, upgrade: true, type: null, custom: null, pending: [], warning: null,
    });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 the text has one line per field and one per network card", async () => {
    const { text } = await cloudinit("100");
    for (const line of [/^Drive +ide2 \(local-lvm:vm-100-cloudinit\)$/m, /^User +deploy$/m, /^Nameserver +1\.1\.1\.1$/m, /^Upgrade +yes$/m, /net0 +vmbr0 +192\.168\.1\.10\/24, gateway 192\.168\.1\.1/]) expect(text).toMatch(line);
    expect(text).toContain(PRINT_A);
  });

  // SPECSFY: AC-001
  test("AC-001 a card without ipconfig shows as not configured", async () => {
    expect((await cloudinit("100")).text).toMatch(/net1 +vmbr1 +not configured/);
  });

  // SPECSFY: AC-001
  test("AC-001 a stored key that cannot be read has no fingerprint, and the other fields are read", async () => {
    Object.assign(pve.configs[100]!, { sshkeys: encodeURIComponent("garbage"), ciupgrade: "0", citype: "nocloud", cicustom: "user=local:snippets/u.yaml", ipconfig1: "ip6=auto" });
    const { data } = await cloudinit("100");
    expect(data).toMatchObject({ sshKeys: [{ type: "unknown", comment: null, fingerprint: null, key: null }], upgrade: false, type: "nocloud", custom: { user: { volume: "local:snippets/u.yaml", exists: null }, network: null, meta: null, vendor: null } });
    expect(data.networks[1]).toMatchObject({ configured: true, ip: null, ip6: "auto" });
  });

  // SPECSFY: AC-002
  test("AC-002 without the drive it says so and how to make one, and still shows the fields", async () => {
    const read = await cloudinit("110");
    expect(read.data).toMatchObject({ drive: null, user: "old", pending: [] });
    expect(read.text).toMatch(/no cloud-init drive.*guest cloudinit drive 110 --storage/);
    expect(read.text).toMatch(/^User +old$/m);
    expect(pve.calls).not.toContain(`GET ${NO_DRIVE}/cloudinit`);
  });

  // SPECSFY: AC-002
  test("AC-002 lists what changed after the last image, with the names of the read", async () => {
    pve.pending = [
      { key: "ciuser", value: "deploy", pending: "admin" }, { key: "cipassword", value: "**********", pending: "**********" }, { key: "nameserver", value: "1.1.1.1" },
      { key: "ciupgrade", pending: 0 }, { key: "ipconfig0", pending: "ip=dhcp" }, { key: "sshkeys", delete: 1 }, { key: "searchdomain", pending: null },
    ];
    const read = await cloudinit("100");
    expect(read.data.pending).toEqual(["user", "password", "upgrade", "network:net0", "sshKeys"]);
    expect(read.text).toMatch(/^Pending +user, password, upgrade, network:net0, sshKeys$/m);
  });

  // SPECSFY: AC-002
  test("AC-002 a Proxmox without the route of the pending values is read with a warning", async () => {
    pve.fail[`GET ${VM}/cloudinit`] = { status: 501, message: `Method 'GET ${VM}/cloudinit' not implemented` };
    const read = await cloudinit("100");
    expect(read.code).toBe(0);
    expect(read.data).toMatchObject({ user: "deploy", pending: null });
    expect(read.data.warning).toMatch(/does not tell/);
    expect(read.text).toContain(`! ${read.data.warning}`);
  });

  // SPECSFY: AC-002
  test("AC-002 refuses a container and a guest that does not exist", async () => {
    await refused(cloudinit("200"), /200 is a container.*cloud-init/);
    await refused(cloudinit("999"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-003
  test("AC-003 says that there is a password and never brings what Proxmox answered", async () => {
    for (const argv of [["100"], ["100", "--json"]]) {
      const read = await cloudinit(...argv);
      expect(read.data.passwordSet).toBe(true);
      expect(everything(read)).not.toContain(FAKE_PASSWORD);
      expect(everything(read)).not.toContain("cipassword");
    }
  });

  // SPECSFY: AC-003
  test("AC-003 without a password it is false", async () => {
    const read = await cloudinit("110");
    expect(read.data.passwordSet).toBe(false);
    expect(read.text).toMatch(/^Password +not set$/m);
  });

  // SPECSFY: AC-003
  test("AC-003 the detail of the guest has the same data, without the password, and null on a container", async () => {
    const { connection: _c, vmid: _v, ...expected } = (await cloudinit("100")).data;
    const show = await guest("show", "100", "--json");
    expect(show.data.guest.cloudInit).toEqual(expected);
    expect(everything(show)).not.toContain(FAKE_PASSWORD);
    expect(show.text).toMatch(/^Cloud-init +ide2, user deploy, 2 SSH keys$/m);
    const container = await guest("show", "200");
    expect(container.data.guest.cloudInit).toBeNull();
    expect(container.text).not.toContain("Cloud-init");
  });

  // SPECSFY: AC-003
  test("AC-003 a failure to read the pending values does not take the detail down", async () => {
    pve.fail[`GET ${VM}/cloudinit`] = { status: 403, message: "Permission check failed" };
    const show = await guest("show", "100");
    expect(show.code).toBe(0);
    expect(show.data.guest.cloudInit).toMatchObject({ user: "deploy", pending: null });
    expect(show.data.guest.cloudInit.warning).toMatch(/could not be read \(forbidden\)/);
  });
});

describe("proxmox guest cloudinit set", () => {
  // SPECSFY: AC-004
  test("AC-004 the plan has the present and the new value of each field, and writes nothing", async () => {
    const plan = await set("100", "--user", "admin", "--nameserver", "9.9.9.9", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({
      dryRun: true,
      plan: { vmid: 100, name: "web", node: "pve1", regenerates: true, warning: null, changes: [{ field: "user", from: "deploy", to: "admin" }, { field: "nameserver", from: "1.1.1.1", to: "9.9.9.9" }] },
    });
    for (const part of ["vm 100 (web)", "deploy → admin", "1.1.1.1 → 9.9.9.9"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 a running VM applies the change at its next start", async () => {
    run(100);
    expect((await set("100", "--user", "admin", "--dry-run")).text).toMatch(/! .*running.*next start/);
  });

  // SPECSFY: AC-004
  test("AC-004 the values that are already there send nothing", async () => {
    const same = await set("100", "--user", "deploy", "--nameserver", "1.1.1.1", "--upgrade", "on", "--ssh-key", KEY_A, "--ssh-key", KEY_B, "--ip", "net0=192.168.1.10/24,gw=192.168.1.1", "--yes");
    expect(same.code).toBe(0);
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 the keys show as counts and fingerprints, never as their whole text", async () => {
    const plan = await set("100", "--ssh-key", KEY_B, "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "sshKeys", from: { count: 2, fingerprints: [PRINT_A, PRINT_B] }, to: { count: 1, fingerprints: [PRINT_B] } }]);
    expect(everything(plan)).not.toContain("AAAAC3Nza");
  });

  // SPECSFY: AC-005
  test("AC-005 writes the user and the DNS, waits for the task and regenerates the image", async () => {
    const done = await set("100", "--user", "admin", "--nameserver", "9.9.9.9,2606:4700::1111", "--searchdomain", "casa.lan", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${VM}/config`, { ciuser: "admin", nameserver: "9.9.9.9 2606:4700::1111", searchdomain: "casa.lan" }], [`PUT ${VM}/cloudinit`, {}]]);
    const at = (part: string) => pve.calls.findLastIndex((c) => c.includes(part));
    expect(at("/tasks/")).toBeGreaterThan(at("POST "));
    expect(at("PUT ")).toBeGreaterThan(at("/tasks/"));
    expect(done.data).toMatchObject({ changed: true, regenerated: true, exitStatus: "OK", cloudInit: { user: "admin", searchdomain: "casa.lan" } });
    expect(done.data.upid).toStartWith("UPID:");
  });

  // SPECSFY: AC-005
  test("AC-005 --no-regenerate only writes the configuration", async () => {
    const done = await set("100", "--user", "admin", "--no-regenerate", "--yes");
    expect(pve.sent()).toEqual([[`POST ${VM}/config`, { ciuser: "admin" }]]);
    expect(done.data.regenerated).toBe(false);
    expect(done.text).toMatch(/guest cloudinit regenerate 100/);
  });

  // SPECSFY: AC-005
  test("AC-005 an empty value takes the field out, several in one list", async () => {
    await set("100", "--user=", "--nameserver", "", "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { delete: "ciuser,nameserver" }]);
  });

  // SPECSFY: AC-005
  test("AC-005 --upgrade off sends 0 and on sends 1", async () => {
    pve = cluster({ synchronous: true });
    const off = await set("100", "--upgrade", "off", "--yes");
    expect(off.data).not.toHaveProperty("upid");
    await set("100", "--upgrade", "on", "--yes");
    expect(pve.sent().filter(([path]) => (path as string).startsWith("POST"))).toEqual([[`POST ${VM}/config`, { ciupgrade: "0" }], [`POST ${VM}/config`, { ciupgrade: "1" }]]);
  });

  // SPECSFY: AC-005
  test("AC-005 a refused image says that the configuration was saved; a failed task does not reach the image", async () => {
    pve.fail[`PUT ${VM}/cloudinit`] = { status: 500, message: "genisoimage failed" };
    const failed = await set("100", "--user", "admin", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/configuration was saved.*genisoimage failed/);
    pve = cluster({ exitstatus: "can't lock file" });
    expect((await set("100", "--user", "admin", "--yes")).text).toMatch(/can't lock file.*UPID:/);
    expect(pve.writes()).toHaveLength(1);
  });

  // SPECSFY: AC-006
  test("AC-006 --ssh-key repeats and replaces the list, one key per line, encoded as Proxmox asks", async () => {
    delete pve.configs[100]!.sshkeys;
    await set("100", "--ssh-key", KEY_A, "--ssh-key", KEY_B, "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { sshkeys: encodeURIComponent(`${KEY_A}\n${KEY_B}`) }]);
    expect((await cloudinit("100")).data.sshKeys.map((k: { fingerprint: string }) => k.fingerprint)).toEqual([PRINT_A, PRINT_B]);
  });

  // SPECSFY: AC-006
  test("AC-006 --no-ssh-keys takes them all out", async () => {
    await set("100", "--no-ssh-keys", "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { delete: "sshkeys" }]);
  });

  // SPECSFY: AC-006
  test("AC-006 refuses what is not a public key, without repeating it", async () => {
    for (const bad of ["isto-nao-e-chave", "ssh-ed25519 not*base64", "ssh-foo AAAA"]) {
      const r = await refused(set("100", "--ssh-key", bad, "--yes"), /not an SSH public key/);
      expect(everything(r)).not.toContain(bad);
    }
    await refused(set("100", "--ssh-key", "ssh-ed25519", "--yes"), /not an SSH public key/);
    await refused(set("100", "--ssh-key", "", "--yes"), /--no-ssh-keys/);
  });

  // SPECSFY: AC-006
  test("AC-006 refuses a private key without repeating its text, in the answer or in the logs", async () => {
    const secret = "FAKEPRIVATEKEYBODY";
    const r = await refused(set("100", `--ssh-key=-----BEGIN OPENSSH PRIVATE KEY-----\n${secret}\n-----END OPENSSH PRIVATE KEY-----`, "--yes"), /private key/);
    expect(everything(r)).not.toContain(secret);
    expect(r.text).not.toContain("BEGIN");
    expect(written()).not.toContain(secret);
  });

  // SPECSFY: AC-006
  test("AC-006 --ssh-key does not go with --no-ssh-keys", async () => {
    await refused(set("100", "--ssh-key", KEY_A, "--no-ssh-keys", "--yes"), /--ssh-key or --no-ssh-keys, not both/);
  });

  // SPECSFY: AC-007
  test("AC-007 a fixed address with its gateway, on two cards", async () => {
    await set("100", "--ip", "net0=192.168.1.20/24,gw=192.168.1.1", "--ip", "net1=10.0.0.5/8", "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { ipconfig0: "ip=192.168.1.20/24,gw=192.168.1.1", ipconfig1: "ip=10.0.0.5/8" }]);
  });

  // SPECSFY: AC-007
  test("AC-007 DHCP with automatic IPv6; a fixed IPv6 with its gateway", async () => {
    await set("100", "--ip", "net0=dhcp", "--ip6", "net0=auto", "--ip6", "net1=2001:db8::5/64,gw=2001:db8::1", "--yes");
    expect(pve.sent()[0]![1]).toEqual({ ipconfig0: "ip=dhcp,ip6=auto", ipconfig1: "ip6=2001:db8::5/64,gw6=2001:db8::1" });
  });

  // SPECSFY: AC-007
  test("AC-007 a change of one family keeps the other", async () => {
    pve.configs[100]!.ipconfig0 = "ip=dhcp,ip6=auto";
    const plan = await set("100", "--ip", "net0=10.0.0.5/24", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "network:net0", from: "ip=dhcp,ip6=auto", to: "ip=10.0.0.5/24,ip6=auto" }]);
    await set("100", "--ip", "net0=10.0.0.5/24", "--yes");
    await set("100", "--ip6", "net0=dhcp", "--yes");
    expect(pve.sent().filter(([, form]) => "ipconfig0" in (form as object)).map(([, form]) => (form as Record<string, string>).ipconfig0)).toEqual(["ip=10.0.0.5/24,ip6=auto", "ip=10.0.0.5/24,ip6=dhcp"]);
  });

  // SPECSFY: AC-007
  test("AC-007 both families empty take the configuration of the card out", async () => {
    await set("100", "--ip", "net0=", "--ip6", "net0=", "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { delete: "ipconfig0" }]);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses a card that the VM does not have and an address that is not right", async () => {
    await refused(set("100", "--ip", "net7=dhcp", "--yes"), /no network card "net7".*net0, net1/, ExitCode.NOT_FOUND);
    const cases: Array<[string, string, RegExp]> = [
      ["--ip", "net0=192.168.1.20", /size of the network.*\/24/],
      ["--ip", "net0=dhcp,gw=192.168.1.1", /gateway.*fixed address/],
      ["--ip", "net0=192.168.1.20/33", /8 to 32/],
      ["--ip", "net0=192.168.1.20/24,gw=nope", /gateway.*IPv4/],
      ["--ip", "net0=192.168.1.20/24,bridge=vmbr0", /gw=/],
      ["--ip6", "net0=192.168.1.20/24", /not an IPv6/],
      ["--ip6", "net0=auto,gw=2001:db8::1", /gateway.*fixed address/],
      ["--ip", "net0", /<card>=<value>/],
    ];
    for (const [option, value, message] of cases) await refused(set("100", option, value, "--yes"), message);
    await refused(set("100", "--ip", "net0=dhcp", "--ip", "net0=10.0.0.5/24", "--yes"), /net0.*twice/);
  });

  // SPECSFY: AC-008
  test("AC-008 refuses a request without a change and values that are not right", async () => {
    await refused(set("100", "--yes"), /Nothing to change/);
    await refused(set("100", "--no-regenerate", "--yes"), /Nothing to change/);
    await refused(set("100", "--user", "nome com espaço", "--yes"), /user name/);
    await refused(set("100", "--nameserver", "nao-e-ip", "--yes"), /not an IP address/);
    await refused(set("100", "--searchdomain", "casa lan", "--yes"), /domain/);
    await refused(set("100", "--upgrade", "talvez", "--yes"), /on, off/);
  });

  // SPECSFY: AC-008
  test("AC-008 refuses a container, a guest that does not exist and a run without --yes", async () => {
    await refused(set("200", "--user", "admin", "--yes"), /200 is a container.*cloud-init/);
    await refused(set("999", "--user", "admin", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(set("100", "--user", "admin"), /--yes/);
  });

  // SPECSFY: AC-008
  test("AC-008 a template takes the change, which goes to its clones", async () => {
    expect((await set("120", "--user", "admin", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/qemu/120/config", { ciuser: "admin" }], ["PUT /nodes/pve1/qemu/120/cloudinit", {}]]);
  });

  // SPECSFY: AC-008
  test("AC-008 without the drive it writes, regenerates nothing and says what is missing", async () => {
    const done = await set("110", "--user", "admin", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NO_DRIVE}/config`, { ciuser: "admin" }]]);
    expect(done.data).toMatchObject({ changed: true, regenerated: false, plan: { regenerates: false } });
    expect(done.data.plan.warning).toMatch(/no cloud-init drive/);
    expect(done.text).toMatch(/no cloud-init drive/);
  });

  // SPECSFY: AC-009
  test("AC-009 there is no option for a password, and its text is not repeated", async () => {
    for (const argv of [["--password", FAKE_PASSWORD], [`--password=${FAKE_PASSWORD}`], [`--cipassword=${FAKE_PASSWORD}`]]) {
      const r = await refused(set("100", ...argv, "--yes"), /Unknown option: --(ci)?password/);
      expect(everything(r)).not.toContain(FAKE_PASSWORD);
    }
    expect(written()).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-009
  test("AC-009 --clear-password takes the stored one out, without showing it", async () => {
    const plan = await set("100", "--clear-password", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "password", from: true, to: false }]);
    const done = await set("100", "--clear-password", "--yes");
    expect(pve.sent()[0]).toEqual([`POST ${VM}/config`, { delete: "cipassword" }]);
    expect(done.data.cloudInit.passwordSet).toBe(false);
    for (const r of [plan, done]) expect(everything(r)).not.toContain(FAKE_PASSWORD);
    expect(written()).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-009
  test("AC-009 --clear-password without a stored one sends nothing", async () => {
    const same = await set("110", "--clear-password", "--yes");
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 an error of Proxmox that quotes a password comes out masked", async () => {
    pve.fail[`POST ${VM}/config`] = { status: 500, message: `password: ${FAKE_PASSWORD}` };
    const failed = await set("100", "--user", "admin", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(everything(failed)).not.toContain(FAKE_PASSWORD);
    expect(written()).not.toContain(FAKE_PASSWORD);
  });
});
