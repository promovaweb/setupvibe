/** Provider contract, localized WSL output, the VM life cycle and every dry run, with isolated real folders. */
import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { createServer } from "node:net";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { executeVirtual, qemuCommand, VIRTUAL_ACTIONS, wslCommands } from "../commands/virtualization.ts";
import { wslHostCommands } from "../../platforms/wsl-commands.ts";
import { virtualHost, decodeOutput, exclusive, type VirtualHost } from "../virtualization/host.ts";
import { onlineDistros } from "../virtualization/wsl.ts";
import { requestPowerdown } from "../virtualization/qmp.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Command, Options } from "../core/cli/registry.ts";
import type { CmdResult } from "../exec/runner.ts";
import { DEBIAN_CD_KEY, fetchIso, signedByDebianCd } from "../virtualization/iso.ts";
import { assetDigest, guestPlan, guestRelease, provisionGuest, releaseDigest, type ResolveDigest } from "../virtualization/guest.ts";
import { RELEASES_BASE } from "../repo.ts";

const dirs: string[] = [];
const tmp = () => { const dir = mkdtempSync(join(tmpdir(), "svv-")); dirs.push(dir); return dir; };
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); guestRelease.resolve = offline; });
/** WSL and QEMU provisioning stays offline: the host check returns the digest of the mocked guest binary. */
const offline = guestRelease.resolve = async () => ({ sha256: createHash("sha256").update("bin").digest("hex"), signature: "skipped" as const });
const ok = (stdout = "", code = 0): CmdResult => ({ stdout, stderr: "", code });
function host(system: string): VirtualHost {
  return { ...virtualHost(), root: tmp(), system: () => system, which: () => true, wait: async () => {},
    capacity: () => ({ cpus: 8, memoryMiB: 8192, diskGiB: 40, kvm: true }) };
}
const call = (h: VirtualHost, provider: "wsl" | "qemu", path: string, args: string[] = [], options: Options = {}) =>
  executeVirtual(provider, path.split(" "), args, options, { host: h });
const dry = (h: VirtualHost, provider: "wsl" | "qemu", path: string, args: string[] = [], options: Options = {}) =>
  call(h, provider, path, args, { ...options, "dry-run": true });
type Plan = { dryRun: true; action: string; target: string | null; steps: { id: string; argv?: string[] }[] };
const plan = async (p: Promise<{ data: unknown }>) => (await p).data as Plan;
const iso = "debian-13.3.0-amd64-netinst";
const digest = (body: string) => createHash("sha256").update(body).digest("hex");
const hostKey = (fill: number) => "ssh-ed25519 " + Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from("ssh-ed25519"), Buffer.from([0, 0, 0, 32]), Buffer.alloc(32, fill)]).toString("base64");
function seed(h: VirtualHost) {
  const dir = join(h.root, "qemu", "iso"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, iso + ".iso"), "medium");
  writeFileSync(join(dir, iso + ".sha256"), digest("medium"));
}
function qemuHost() {
  const h = host("omarchy"), processes = new Map<number, string[]>();
  const calls: string[][] = [];
  h.processArgs = pid => processes.get(pid);
  h.run = async argv => {
    calls.push(argv);
    if (argv[0] === "qemu-img" && argv[1] === "create") writeFileSync(argv[4]!, "qcow2");
    else if (argv[0] === "qemu-img" && argv[1] === "info") return ok('{"format":"qcow2"}');
    else if (argv[0] === "qemu-system-x86_64") {
      processes.set(2345, argv); writeFileSync(argv[argv.indexOf("-pidfile") + 1]!, "2345");
    } else throw Error("Unexpected command: " + argv.join(" "));
    return ok();
  };
  seed(h); return { h, calls, processes };
}
/** Every leaf command of a tree. */
function leaves(commands: readonly Command[]): Command[] {
  return commands.flatMap(c => c.subcommands ? leaves(c.subcommands) : [c]);
}

// SPECSFY: SPEC-0023 AC-010 US-004 FR-004 NFR-001
test("every command declares exit codes, required options and --dry-run on its writes", () => {
  expect(wslCommands.map(c => c.name)).toEqual(["doctor", "init", "distro"]);
  expect(wslHostCommands.map(c => c.name)).toEqual(["doctor", "init", "distro", "list", "check"]);
  expect(qemuCommand.name).toBe("qemu");
  for (const leaf of [...leaves(wslHostCommands), ...leaves([qemuCommand])]) expect(leaf.exitCodes?.length).toBeGreaterThan(0);
  const find = (root: readonly Command[], path: string) => path.split(" ").reduce<Command | undefined>(
    (node, name, i) => (i ? node?.subcommands : root)?.find(c => c.name === name), undefined)!;
  const option = (cmd: Command, name: string) => cmd.options?.find(o => o.name === name);
  for (const path of ["init", "distro install", "distro provision", "distro import", "distro remove"]) expect(option(find(wslCommands, path), "--dry-run")).toBeDefined();
  for (const path of ["init", "iso fetch", "vm create", "vm start", "vm stop", "vm eject", "vm provision", "vm remove"]) expect(option(find(qemuCommand.subcommands!, path), "--dry-run")).toBeDefined();
  for (const path of ["distro list", "distro status", "distro shell", "distro export"]) expect(option(find(wslCommands, path), "--dry-run")).toBeUndefined();
  expect(option(find(wslCommands, "distro provision"), "--user")?.required).toBe(true);
  expect(option(find(wslCommands, "distro remove"), "--confirm")?.required).toBe(true);
  expect(option(find(wslCommands, "distro import"), "--dir")?.required).toBe(true);
  expect(option(find(qemuCommand.subcommands!, "vm provision"), "--user")?.required).toBe(true);
  expect(option(find(qemuCommand.subcommands!, "vm remove"), "--confirm")?.required).toBe(true);
  expect(find(qemuCommand.subcommands!, "vm provision").exitCodes).toContain(4);
  expect(find(wslCommands, "init").exitCodes).toContain(20);
  expect(find(qemuCommand.subcommands!, "vm console").interactive).toBe(true);
  expect(Object.keys(VIRTUAL_ACTIONS.qemu)).toHaveLength(14); // spec 0078 adds vm rekey
});

// SPECSFY: SPEC-0023 AC-012 US-004 FR-004 NFR-002
test("parser and guards reject invalid input, interactive actions without a TTY and the wrong host", async () => {
  const h = host("linux/debian");
  for (const provider of ["wsl", "qemu"] as const) await expect(call(h, provider, "doctor")).rejects.toMatchObject({ code: 11 });
  for (const [op, args, options] of [["vm remove", ["dev", "extra"], { confirm: "dev" }], ["vm remove", ["dev"], { confirm: true }],
    ["vm remove", ["dev"], {}], ["vm eject", ["dev"], { yes: true }], ["toString", [], {}], ["vm create", ["dev\n"], {}],
    ["vm provision", ["dev"], {}], ["iso fetch", ["ubuntu"], {}], ["vm list", [], { "dry-run": true }], ["vm create", ["dev"], { "dry-run": "yes" }]] as const)
    await expect(call(h, "qemu", op, [...args], options)).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "wsl", "distro provision", ["Debian"])).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "wsl", "distro export", ["Debian", "D:\\x.tar"], { "dry-run": true })).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "wsl", "distro shell", ["Debian"])).rejects.toMatchObject({ code: 8 });
  await expect(call(h, "qemu", "vm console", ["dev"])).rejects.toMatchObject({ code: 8 });
  expect(existsSync(join(h.root, "qemu"))).toBe(false);
});

test("SQLite blocks two concurrent writes and releases the lock after a failure", async () => {
  const root = tmp();
  await exclusive(root, async () => { await expect(exclusive(root, async () => {})).rejects.toMatchObject({ code: 30 }); });
  await expect(exclusive(root, async () => { throw Error("test"); })).rejects.toThrow("test");
  expect(await exclusive(root, async () => "ok")).toBe("ok");
});

test("UTF-16LE and the localized online catalog keep their characters", () => {
  const input = "Padrão Linux\r\n";
  expect(decodeOutput(Uint8Array.from(Buffer.from("\uFEFF" + input, "utf16le")).buffer)).toBe(input);
  expect(decodeOutput(new TextEncoder().encode(input).buffer)).toBe(input);
  expect(onlineDistros("Catálogo disponível:\n\nNOME     NOME AMIGÁVEL\nUbuntu   Ubuntu Linux\nDebian   Debian GNU/Linux")).toEqual([
    { name: "Ubuntu", description: "Ubuntu Linux" }, { name: "Debian", description: "Debian GNU/Linux" }]);
  expect(() => onlineDistros("failure")).toThrow();
});

function wslHost() {
  const h = host("windows"), calls: string[][] = [];
  const rows = [{ id: "{01234567-abcd-abcd-abcd-000000000001}", name: "Linux Aluno", version: 2, defaultUid: 1000 },
    { id: "{01234567-abcd-abcd-abcd-000000000002}", name: "Ubuntu", version: 2, defaultUid: 1000 }];
  const active = new Set(["Ubuntu"]);
  let reboot = false;
  h.background = argv => { calls.push(argv); active.add(argv[2]!); };
  h.run = async argv => {
    calls.push(argv);
    if (argv[0] === "powershell.exe") return ok(JSON.stringify(argv.at(-1)!.includes("Win32_Processor") ?
      { client: true, firmware: true, hypervisor: true, reboot } : rows));
    if (argv[1] === "--list") return ok([...active].join("\r\n"));
    if (argv[1] === "--install") rows.push({ id: "{01234567-abcd-abcd-abcd-000000000003}", name: "Debian", version: 2, defaultUid: 0 });
    if (argv[1] === "--terminate") active.delete(argv[2]!);
    if (argv[1] === "--unregister") rows.splice(rows.findIndex(r => r.name === argv[2]), 1);
    if (argv.includes("/etc/os-release")) return ok("ID=" + (argv[2] === "Ubuntu" ? "ubuntu" : "debian") + "\nVERSION_ID=13");
    if (argv.includes("uname")) return ok("x86_64");
    if (argv.includes("--version")) return ok(manifest.version);
    if (argv.includes("sha256sum")) return ok(digest("bin") + "  /usr/local/bin/setupvibe");
    return ok();
  };
  /** Commands that change the host or wake a guest. */
  const writes = () => calls.filter(a => a[0] === "dism.exe" || ["--install", "--import", "--export", "--unregister", "--terminate", "--set-default-version", "--exec"].some(f => a.includes(f)));
  return { h, calls, active, rows, writes, pending: () => { reboot = true; } };
}

test("WSL lists external registrations without waking them, adopts by name and keeps other instances", async () => {
  const { h, calls, active } = wslHost();
  expect((await call(h, "wsl", "distro list")).data).toMatchObject({ items: [
    { name: "Linux Aluno", state: "stopped", remote: null }, { name: "Ubuntu", state: "running" }] });
  expect(calls.filter(a => a.includes("--exec") && a.includes("Linux Aluno"))).toHaveLength(0);
  expect((await call(h, "wsl", "init", ["linux aluno"])).data).toMatchObject({ name: "Linux Aluno", adopted: true, distro: "debian" });
  await expect(call(h, "wsl", "distro install", ["Ubuntu"])).rejects.toMatchObject({ code: 11 });
  expect((await call(h, "wsl", "distro start", ["Linux Aluno"])).data).toMatchObject({ state: "running" });
  await call(h, "wsl", "distro start", ["Linux Aluno"]);
  expect(calls.filter(a => a.includes("infinity")).length).toBe(1);
  expect((await call(h, "wsl", "distro stop", ["Linux Aluno"])).data).toMatchObject({ state: "stopped" });
  expect(active.has("Ubuntu")).toBe(true);
  expect((await call(h, "wsl", "distro provision", ["Linux Aluno"], { user: "dev" })).data).toMatchObject({ remote: manifest.version });
  expect(calls.find(a => a.includes("remote"))).toContain("--non-interactive");
  await expect(call(h, "wsl", "distro remove", ["Linux Aluno"], { confirm: "Ubuntu" })).rejects.toMatchObject({ code: 2 });
  await call(h, "wsl", "distro remove", ["Linux Aluno"], { confirm: "Linux Aluno" });
  expect(calls.filter(a => a.includes("--unregister"))).toEqual([["wsl.exe", "--unregister", "Linux Aluno"]]);
  expect((await call(h, "wsl", "distro list")).data).toMatchObject({ items: [{ name: "Ubuntu" }] });
});

test("WSL creates Debian only once and returns 20 when a restart is pending", async () => {
  const { h, calls, pending } = wslHost();
  expect((await call(h, "wsl", "init")).data).toMatchObject({ name: "Debian", adopted: false });
  expect((await call(h, "wsl", "init")).data).toMatchObject({ adopted: true });
  expect(calls.filter(a => a.includes("--install"))).toHaveLength(1);
  pending(); await expect(call(h, "wsl", "init")).rejects.toMatchObject({ code: 20 });
});

test("WSL without the executable enables the host features and signals a restart without installing a distro", async () => {
  const { h, calls } = wslHost();
  const original = h.run; h.which = name => name !== "wsl.exe";
  h.run = async (argv, options) => { if (argv[0] !== "dism.exe") return original(argv, options);
    calls.push(argv); return ok("", 3010); };
  expect((await call(h, "wsl", "doctor")).data).toMatchObject({ installed: false, ready: false });
  await expect(call(h, "wsl", "init")).rejects.toMatchObject({ code: 20 });
  expect(calls.filter(a => a[0] === "dism.exe")).toHaveLength(2);
  expect(calls.some(a => a[0] === "wsl.exe")).toBe(false);
});

// SPECSFY: SPEC-0023 AC-010 US-004 FR-004 NFR-001
test("WSL init --dry-run shows the plan of the execution without installing or writing", async () => {
  const { h, writes, pending } = wslHost();
  const preview = await plan(dry(h, "wsl", "init"));
  expect(preview).toMatchObject({ dryRun: true, action: "init", target: "Debian" });
  expect(preview.steps.map(s => s.id)).toEqual(["default", "install", "debian"]);
  expect(preview.steps.find(s => s.id === "install")?.argv).toEqual(["wsl.exe", "--install", "--distribution", "Debian", "--no-launch"]);
  expect((await plan(dry(h, "wsl", "init", ["Linux Aluno"]))).steps.map(s => s.id)).toEqual(["default", "adopt", "debian"]);
  expect(writes()).toEqual([]);
  expect(readdirSync(h.root)).toEqual([]);
  h.which = name => name !== "wsl.exe";
  expect((await plan(dry(h, "wsl", "init"))).steps.filter(s => s.id === "feature").map(s => s.argv?.[3]))
    .toEqual(["/FeatureName:VirtualMachinePlatform", "/FeatureName:Microsoft-Windows-Subsystem-Linux"]);
  pending(); await expect(dry(h, "wsl", "init")).rejects.toMatchObject({ code: 20 });
  expect(writes()).toEqual([]);
});

test("WSL distro install, provision, import and remove --dry-run follow the same checks and change nothing", async () => {
  const { h, writes, rows } = wslHost();
  const archive = String.raw`D:\backup\aluno.tar`, folder = String.raw`D:\guests\nova`;
  h.localPath = path => join(h.root, path === archive ? "aluno.tar" : "nova");
  expect((await plan(dry(h, "wsl", "distro install", ["Debian"]))).steps[0]).toMatchObject({ id: "install" });
  expect((await plan(dry(h, "wsl", "distro install", ["linux aluno"]))).steps[0]).toMatchObject({ id: "adopt" });
  const provision = await plan(dry(h, "wsl", "distro provision", ["Linux Aluno"], { user: "dev", nopasswd: true }));
  expect(provision.steps.at(-1)?.argv).toEqual(["/usr/local/bin/setupvibe", "remote", "init", "--user", "dev", "--non-interactive", "--yes", "--json", "--nopasswd"]);
  await expect(dry(h, "wsl", "distro provision", ["Linux Aluno"], { user: "root" })).rejects.toMatchObject({ code: 2 });
  await expect(dry(h, "wsl", "distro provision", ["Ausente"], { user: "dev" })).rejects.toMatchObject({ code: 6 });
  await expect(dry(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).rejects.toMatchObject({ code: 6 });
  writeFileSync(h.localPath(archive), "tar");
  expect((await plan(dry(h, "wsl", "distro import", ["Nova", archive], { dir: folder }))).steps[0]?.argv)
    .toEqual(["wsl.exe", "--import", "Nova", folder, archive, "--version", "2"]);
  await expect(dry(h, "wsl", "distro import", ["Ubuntu", archive], { dir: folder })).rejects.toMatchObject({ code: 3 });
  await expect(dry(h, "wsl", "distro remove", ["Ubuntu"], { confirm: "ubuntu" })).rejects.toMatchObject({ code: 2 });
  expect((await plan(dry(h, "wsl", "distro remove", ["ubuntu"], { confirm: "Ubuntu" }))).steps[0]?.argv).toEqual(["wsl.exe", "--unregister", "Ubuntu"]);
  expect(writes()).toEqual([]);
  expect(rows.map(r => r.name)).toEqual(["Linux Aluno", "Ubuntu"]);
  expect(readdirSync(h.root).sort()).toEqual(["aluno.tar"]);
});

// SPECSFY: SPEC-0023 AC-012 US-004 FR-004 NFR-002
test("QEMU creates isolated resources and rejects names, collisions, invalid resources and tampered media", async () => {
  const { h, calls } = qemuHost();
  for (const name of ["../dev", "-dev", "x;touch"]) await expect(call(h, "qemu", "vm create", [name])).rejects.toMatchObject({ code: 2 });
  for (const opt of [{ cpus: "1;id" }, { memory: "8GB" }, { disk: "-1G" }, { "ssh-port": "65536" }])
    await expect(call(h, "qemu", "vm create", ["dev"], opt)).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "qemu", "vm create", ["dev"], { disk: "50G" })).rejects.toMatchObject({ code: 14 });
  const a = await call(h, "qemu", "vm create", ["dev"]);
  expect((await call(h, "qemu", "vm create", ["dev"])).data).toEqual(a.data);
  expect(calls.filter(argv => argv.includes("create"))).toHaveLength(1);
  await expect(call(h, "qemu", "vm create", ["dev"], { disk: "4G" })).rejects.toMatchObject({ code: 3 });
  await expect(call(h, "qemu", "vm create", ["other"], { "ssh-port": "2222" })).rejects.toMatchObject({ code: 3 });
  expect((await call(h, "qemu", "vm create", ["other"])).data).toMatchObject({ port: 2223 });
  writeFileSync(join(h.root, "qemu", "iso", iso + ".iso"), "tampered");
  await expect(call(h, "qemu", "vm start", ["dev"])).rejects.toMatchObject({ code: 3 });
});

test("QEMU identifies the process, refuses removal while running and keeps disks by default", async () => {
  const { h, calls, processes } = qemuHost();
  const { data } = await call(h, "qemu", "vm create", ["dev"]);
  const { disk, uuid } = data as { disk: string; uuid: string };
  await call(h, "qemu", "vm start", ["dev"]);
  await call(h, "qemu", "vm start", ["dev"]);
  expect(calls.filter(a => a[0] === "qemu-system-x86_64")).toHaveLength(1);
  expect(processes.get(2345)).toContain("user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22");
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "dev" })).rejects.toMatchObject({ code: 3 });
  processes.set(2345, ["other-process", uuid]);
  expect((await call(h, "qemu", "vm eject", ["dev"])).data).toMatchObject({ state: "stopped", attached: false });
  await expect(call(h, "qemu", "vm remove", ["dev"])).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "Dev" })).rejects.toMatchObject({ code: 2 });
  expect((await call(h, "qemu", "vm remove", ["dev"], { confirm: "dev" })).data).toMatchObject({ diskPreserved: true });
  expect((await call(h, "qemu", "vm list")).data).toEqual({ items: [] });
  expect(existsSync(disk)).toBe(true);
  expect((await call(h, "qemu", "vm create", ["dev"])).data).toMatchObject({ uuid, phase: "disk-boot" });
  const shared = join(h.root, "other.qcow2"); linkSync(disk, shared);
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true })).rejects.toMatchObject({ code: 3 });
  rmSync(shared);
  writeFileSync(join(h.root, "qemu", "vms", "dev", "notes.txt"), "keep");
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true })).rejects.toMatchObject({ code: 3 });
  rmSync(join(h.root, "qemu", "vms", "dev", "notes.txt"));
  await call(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true });
  expect(existsSync(disk)).toBe(false);
});

test("QEMU init and iso fetch --dry-run list the steps without installing, downloading or locking", async () => {
  const h = host("omarchy"), calls: string[][] = [];
  h.run = async argv => { calls.push(argv); return ok(); };
  expect((await plan(dry(h, "qemu", "init"))).steps).toEqual([]);
  h.which = name => name !== "vncviewer";
  expect((await plan(dry(h, "qemu", "init"))).steps[0]?.argv).toContain("pacman");
  const fetch = await plan(dry(h, "qemu", "iso fetch", ["debian"]));
  expect(fetch.steps.map(s => s.id)).toEqual(["manifest", "key", "verify", "image", "checksum"]);
  expect(fetch).toMatchObject({ cached: [] });
  expect(calls).toEqual([]);
  expect(readdirSync(h.root)).toEqual([]);
});

// SPECSFY: SPEC-0023 AC-010 US-004 FR-004 NFR-001
test("QEMU vm --dry-run follows the plan of each write and leaves definitions, disks and processes untouched", async () => {
  const { h, calls, processes } = qemuHost();
  const created = await plan(dry(h, "qemu", "vm create", ["dev"], { memory: "2G" }));
  expect(created.steps[0]?.argv).toEqual(["qemu-img", "create", "-f", "qcow2", "disk.qcow2", "30G"]);
  await expect(dry(h, "qemu", "vm create", ["dev"], { disk: "50G" })).rejects.toMatchObject({ code: 14 });
  expect(existsSync(join(h.root, "qemu", "vms"))).toBe(false);
  await expect(dry(h, "qemu", "vm start", ["dev"])).rejects.toMatchObject({ code: 6 });
  await call(h, "qemu", "vm create", ["dev"]);
  expect((await plan(dry(h, "qemu", "vm create", ["dev"]))).steps).toEqual([]);
  const before = calls.length;
  const start = await plan(dry(h, "qemu", "vm start", ["dev"]));
  expect(start.steps[0]?.argv?.[0]).toBe("qemu-system-x86_64");
  expect(start.steps[0]?.argv).toContain("media=cdrom,readonly=on,format=raw,file=" + join(h.root, "qemu", "iso", iso + ".iso"));
  expect((await plan(dry(h, "qemu", "vm stop", ["dev"]))).steps).toEqual([]);
  expect((await plan(dry(h, "qemu", "vm eject", ["dev"]))).steps.map(s => s.id)).toEqual(["eject"]);
  await expect(dry(h, "qemu", "vm provision", ["dev"], { user: "dev" })).rejects.toMatchObject({ code: 3 });
  expect((await plan(dry(h, "qemu", "vm remove", ["dev"], { confirm: "dev" }))).steps.map(s => s.id)).toEqual(["retire", "preserve"]);
  expect((await plan(dry(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true }))).steps.map(s => s.id)).toEqual(["retire", "delete"]);
  await expect(dry(h, "qemu", "vm remove", ["dev"], { confirm: "other" })).rejects.toMatchObject({ code: 2 });
  expect(calls.slice(before).every(a => a[0] === "qemu-img" && a[1] === "info")).toBe(true);
  expect(processes.size).toBe(0);
  expect((await call(h, "qemu", "vm status", ["dev"])).data).toMatchObject({ attached: true, retired: false, state: "stopped" });
  expect(existsSync(join(h.root, "qemu", "lock.sqlite"))).toBe(true);

  await call(h, "qemu", "vm eject", ["dev"]); await call(h, "qemu", "vm start", ["dev"]);
  const powered: string[] = []; h.powerdown = async (_path, uuid) => { powered.push(uuid); };
  expect((await plan(dry(h, "qemu", "vm stop", ["dev"]))).steps.map(s => s.id)).toEqual(["powerdown"]);
  await expect(dry(h, "qemu", "vm eject", ["dev"])).rejects.toMatchObject({ code: 3 });
  await expect(dry(h, "qemu", "vm remove", ["dev"], { confirm: "dev" })).rejects.toMatchObject({ code: 3 });
  await expect(dry(h, "qemu", "vm provision", ["dev"], { user: "dev" })).rejects.toMatchObject({ code: 4 });
  const provision = await plan(dry(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": hostKey(1) }));
  expect(provision.steps.map(s => s.id)).toEqual(["host-key", "probe", "debian", "signature", "binary", "remote"]);
  expect(provision.steps[1]?.argv).toContain("StrictHostKeyChecking=yes");
  expect(existsSync(join(h.root, "qemu", "vms", "dev", "known_hosts"))).toBe(false);
  expect(powered).toEqual([]);
  expect(calls.some(a => a[0] === "ssh")).toBe(false);
});

test("the ISO cache checks the signature and the bytes, retries an interrupted download and reuses an intact image", async () => {
  const h = host("omarchy"), calls: string[][] = [];
  let trusted = false, interrupted = true;
  h.run = async argv => {
    calls.push(argv);
    if (argv[0] === "gpg") return ok(trusted ? "[GNUPG:] GOODSIG DA87E80D6294BE9B Debian CD\n[GNUPG:] VALIDSIG 1 2 3 4 5 6 7 8 00 " + DEBIAN_CD_KEY : "");
    const path = argv[argv.indexOf("-o") + 1]!;
    if (path.endsWith(".iso") && interrupted) { writeFileSync(path, "partial"); return ok("", 23); }
    writeFileSync(path, path.endsWith("SHA256SUMS") ? digest("netinst") + "  " + iso + ".iso\n" : "netinst"); return ok();
  };
  await expect(fetchIso(h)).rejects.toThrow("signature");
  trusted = true; await expect(fetchIso(h)).rejects.toMatchObject({ code: 5, message: expect.stringContaining("Could not download") }); // spec 0078: network failure
  expect((await call(h, "qemu", "iso list")).data).toEqual({ items: [] });
  interrupted = false; expect(await fetchIso(h)).toMatchObject({ name: iso, cached: false });
  expect(await fetchIso(h)).toMatchObject({ cached: true });
  expect(calls.filter(a => a[0] === "curl" && a.at(-1)!.endsWith(".iso"))).toHaveLength(2);
});

test("the signature check accepts only the pinned Debian CD key and refuses revoked or bad signatures", () => {
  const valid = "[GNUPG:] VALIDSIG AAAA 2026-01-01 1 0 4 0 1 10 00 " + DEBIAN_CD_KEY;
  expect(signedByDebianCd(valid)).toBe(true);
  expect(signedByDebianCd(valid.replace(DEBIAN_CD_KEY, "0".repeat(40)))).toBe(false);
  expect(signedByDebianCd("[GNUPG:] REVKEYSIG DA87E80D6294BE9B Debian\n" + valid)).toBe(false);
  expect(signedByDebianCd("[GNUPG:] BADSIG DA87E80D6294BE9B Debian\n" + valid)).toBe(false);
  // An expired Debian CD key still yields VALIDSIG; the expiry status refuses it.
  expect(signedByDebianCd("[GNUPG:] EXPKEYSIG DA87E80D6294BE9B Debian\n" + valid)).toBe(false);
  expect(signedByDebianCd("[GNUPG:] EXPSIG DA87E80D6294BE9B Debian\n" + valid)).toBe(false);
  expect(signedByDebianCd("[GNUPG:] GOODSIG DA87E80D6294BE9B " + DEBIAN_CD_KEY)).toBe(false);
});

/** Guest mock: Debian 13 on arm64, with the installed binary and the downloaded asset under test control. */
function guest(state: { installed?: string; version?: string; download: string }) {
  const calls: string[][] = [];
  const exec = async (argv: string[]) => {
    calls.push(argv);
    if (argv.includes("/etc/os-release")) return ok("ID=debian\nVERSION_ID=13");
    if (argv[0] === "uname") return ok("aarch64");
    if (argv.includes("--version")) return state.version ? ok("setupvibe " + state.version) : ok("", 127);
    if (argv[0] === "mktemp") return ok(argv.at(-1)!.replace("XXXXXXXXXX", "abcdefghij"));
    if (argv[0] === "sha256sum") {
      const body = argv[1] === "/usr/local/bin/setupvibe" ? state.installed : state.download;
      return body === undefined ? ok("", 1) : ok(digest(body) + "  " + argv[1]);
    }
    if (argv.includes("remote")) return ok('{"ok":true}');
    return ok();
  };
  return { calls, exec };
}
const signed = (body: string, signature: "verified" | "skipped" = "verified"): ResolveDigest => async () => ({ sha256: digest(body), signature });

test("the guest upgrade stops on a wrong checksum and passes on the partial exit of the Remote", async () => {
  const { calls, exec } = guest({ download: "tampered" });
  await expect(provisionGuest(exec, "dev", [], signed("bin"))).rejects.toThrow("SHA-256");
  expect(calls.some(a => a[0] === "mv")).toBe(false);
  // The guest downloads only the asset: SHA256SUMS is read and checked on the host.
  expect(calls.flat().some(a => a.includes("SHA256SUMS"))).toBe(false);
  const partial = async (argv: string[]) => argv.includes("remote") ? ok('{"error":{"message":"Waiting for approval"}}', 10) : (await guest({ download: "bin" }).exec(argv));
  await expect(provisionGuest(partial, "dev", [], signed("bin"))).rejects.toMatchObject({ code: 10, message: "Waiting for approval" });
});

test("a guest binary with the right version is kept only when its SHA-256 matches the host check", async () => {
  const version = manifest.version;
  const match = guest({ version, installed: "bin", download: "bin" });
  const kept = await provisionGuest(match.exec, "dev", [], signed("bin"));
  expect(kept).toMatchObject({ binary: "kept", signature: "verified", sha256: digest("bin"), version, arch: "arm64" });
  expect(match.calls.some(a => a[0] === "curl" && a.includes("-o"))).toBe(false);

  const swapped = guest({ version, installed: "other bytes", download: "bin" });
  const replaced = await provisionGuest(swapped.exec, "dev", [], signed("bin", "skipped"));
  expect(replaced).toMatchObject({ binary: "installed", signature: "skipped" });
  const download = swapped.calls.find(a => a[0] === "curl" && a.includes("-o"))!;
  expect(download.at(-1)).toBe(RELEASES_BASE + "/v" + version + "/setupvibe-linux-arm64");
  expect(swapped.calls.some(a => a[0] === "mv" && a.at(-1) === "/usr/local/bin/setupvibe")).toBe(true);
});

// SPECSFY: SPEC-0023 AC-012 US-004 FR-004 NFR-002
test("SHA256SUMS of the guest binary is verified on the host: invalid refuses, no cosign is reported as skipped", async () => {
  const version = "2.0.0-dev.45", asset = "setupvibe-linux-x64";
  const sums = digest("bin") + "  " + asset + "\n" + digest("mac") + "  setupvibe-darwin-arm64\n";
  const urls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL) => { urls.push(String(url)); return new Response(String(url).endsWith(".sigstore.json") ? "{}" : sums); }) as typeof fetch;
  try {
    expect(await releaseDigest(asset, version, null)).toEqual({ sha256: digest("bin"), signature: "skipped" });
    expect(urls).toEqual([RELEASES_BASE + "/v" + version + "/SHA256SUMS"]);
    // cosign stand-ins: one that accepts and one that refuses the bundle.
    expect(await releaseDigest(asset, version, Bun.which("true"))).toEqual({ sha256: digest("bin"), signature: "verified" });
    expect(urls.at(-1)).toBe(RELEASES_BASE + "/v" + version + "/SHA256SUMS.sigstore.json");
    await expect(releaseDigest(asset, version, Bun.which("false"))).rejects.toMatchObject({ code: 5, details: { signature: "invalid" } });
  } finally { globalThis.fetch = original; }
  expect(() => assetDigest(sums, "setupvibe-linux-arm64")).toThrow("exactly once");
  expect(() => assetDigest(sums + sums, asset)).toThrow("exactly once");
  // The plan says which check applies before anything runs.
  expect(guestPlan("dev", [], null).find(s => s.id === "signature")!.description).toContain("signature is skipped");
  expect(guestPlan("dev", [], "/usr/bin/cosign").find(s => s.id === "signature")!.description).toContain("verify its Sigstore signature with cosign");
});

test("QMP over a Unix socket requests ACPI only after checking the identity", async () => {
  const path = join(tmp(), "qmp.sock"), calls: string[] = [];
  const server = createServer(socket => {
    socket.write('{"QMP":{}}\n');
    socket.on("data", raw => { const { execute, id } = JSON.parse(raw.toString()); calls.push(execute);
      socket.write(JSON.stringify({ return: execute === "query-uuid" ? { UUID: "expected" } : {}, id }) + "\n"); });
  });
  await new Promise<void>(resolve => server.listen(path, resolve));
  try {
    await expect(requestPowerdown(path, "other")).rejects.toThrow("UUID");
    expect(calls).not.toContain("system_powerdown");
    await requestPowerdown(path, "expected");
    expect(calls.at(-1)).toBe("system_powerdown");
  } finally { server.close(); }
});

test("WSL export publishes only a complete file and import protects names and occupied folders", async () => {
  const { h } = wslHost(), original = h.run;
  const archive = String.raw`D:\backup\aluno teste.tar`, folder = String.raw`D:\guests\nova`;
  h.localPath = path => join(h.root, path === archive ? "teste.tar" : "nova");
  let fail = true, imported = false;
  h.run = async (argv, options) => {
    if (argv.includes("--export")) {
      writeFileSync(argv.at(-1)!, "test tar file");
      return ok("", fail ? 1 : 0);
    }
    if (argv.includes("--import")) { expect(argv).toEqual(["wsl.exe", "--import", "Nova", folder, archive, "--version", "2"]); imported = true; }
    const response = await original(argv, options);
    if (imported && argv[0] === "powershell.exe" && argv.at(-1)!.includes("Lxss")) {
      const list = JSON.parse(response.stdout); list.push({ ...list[0], name: "Nova" }); return ok(JSON.stringify(list));
    }
    return response;
  };
  await expect(call(h, "wsl", "distro export", ["Ubuntu", archive])).rejects.toMatchObject({ code: 3 });
  expect(existsSync(h.localPath(archive))).toBe(false); fail = false;
  await call(h, "wsl", "distro export", ["Ubuntu", archive]); expect(readFileSync(h.localPath(archive), "utf8")).toBe("test tar file");
  await expect(call(h, "wsl", "distro export", ["Ubuntu", archive])).rejects.toMatchObject({ code: 3 });
  await expect(call(h, "wsl", "distro import", ["Ubuntu", archive], { dir: folder })).rejects.toMatchObject({ code: 3 });
  mkdirSync(h.localPath(folder)); const existing = join(h.localPath(folder), "external"); writeFileSync(existing, "keep");
  await expect(call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).rejects.toMatchObject({ code: 3 });
  expect(readFileSync(existing, "utf8")).toBe("keep"); rmSync(existing);
  expect((await call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).data).toMatchObject({ name: "Nova" });
  expect((await call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).data).toMatchObject({ name: "Nova" });
  await expect(call(h, "wsl", "distro export", ["Ubuntu", String.raw`C:\CON.tar`])).rejects.toMatchObject({ code: 2 });
});

test("QEMU prepares the Remote over SSH with a pinned identity and shuts down only the given VM", async () => {
  const { h, processes } = qemuHost();
  const original = h.run, ssh: string[][] = [];
  h.run = async (argv, options) => {
    if (argv[0] !== "ssh") return original(argv, options);
    ssh.push(argv);
    if (argv.includes("id")) return ok("0");
    if (argv.includes("uname")) return ok("x86_64");
    if (argv.includes("cat")) return ok("ID=debian\nVERSION_ID=13");
    if (argv.includes("--version")) return ok(manifest.version);
    if (argv.includes("sha256sum")) return ok(digest("bin") + "  /usr/local/bin/setupvibe");
    return ok();
  };
  const vm = (await call(h, "qemu", "vm create", ["dev"])).data as { uuid: string };
  await call(h, "qemu", "vm eject", ["dev"]);
  await expect(call(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": hostKey(1) })).rejects.toMatchObject({ code: 3 });
  await call(h, "qemu", "vm start", ["dev"]);
  await expect(call(h, "qemu", "vm provision", ["dev"], { user: "dev" })).rejects.toMatchObject({ code: 4 });
  expect((await call(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": hostKey(1) })).data).toMatchObject({ phase: "provisioned", remote: { user: "dev" } });
  expect(ssh.every(a => a.includes("StrictHostKeyChecking=yes") && a.includes("HostKeyAlias=setupvibe-" + vm.uuid) && a.includes("dev@127.0.0.1"))).toBe(true);
  await expect(call(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": hostKey(2) })).rejects.toMatchObject({ code: 4 });
  await expect(dry(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": hostKey(2) })).rejects.toMatchObject({ code: 4 });
  expect((await plan(dry(h, "qemu", "vm provision", ["dev"], { user: "dev" }))).steps[0]?.id).toBe("probe");
  h.powerdown = async (path, uuid) => { expect(uuid).toBe(vm.uuid); expect(path).toBe(join(h.root, "qemu", "vms", "dev", "qmp.sock")); };
  await expect(call(h, "qemu", "vm stop", ["dev"])).rejects.toMatchObject({ code: 10 });
  h.powerdown = async () => { processes.clear(); };
  expect((await call(h, "qemu", "vm stop", ["dev"])).data).toMatchObject({ state: "stopped" });
});

test.skipIf(process.platform !== "linux" || !Bun.which("qemu-system-x86_64") || !Bun.which("qemu-img"))("real QEMU and qcow2 under TCG in the isolated process and port test", async () => {
  const h = host("omarchy"), real = virtualHost(); seed(h);
  h.which = real.which;
  h.processArgs = real.processArgs;
  h.run = (argv, opt) => real.run(argv.map(a => a === "q35,accel=kvm" ? "q35,accel=tcg" : a === "host" ? "max" : a), opt);
  const occupied = createServer();
  await new Promise<void>((resolve, reject) => occupied.once("error", reject).listen(0, "127.0.0.1", resolve));
  const address = occupied.address() as { port: number };
  let disk: string;
  try {
    const result = await call(h, "qemu", "vm create", ["real"], { memory: "512M", disk: "2G", cpus: "1", "ssh-port": String(address.port) });
    disk = (result.data as { disk: string }).disk;
    const img = await real.run(["qemu-img", "info", "--output=json", disk]);
    expect(JSON.parse(img.stdout).format).toBe("qcow2");
    await call(h, "qemu", "vm eject", ["real"]);
    await expect(call(h, "qemu", "vm start", ["real"])).rejects.toMatchObject({ code: 3 });
    expect((await call(h, "qemu", "vm status", ["real"])).data).toMatchObject({ state: "stopped" });
  } finally { await new Promise<void>(resolve => occupied.close(() => resolve())); }
  let pid: number | undefined;
  try {
    const started = (await call(h, "qemu", "vm start", ["real"])).data as { state: string; pid: number }; pid = started.pid;
    expect(started.state).toBe("running");
    await expect(call(h, "qemu", "vm remove", ["real"], { confirm: "real" })).rejects.toMatchObject({ code: 3 });
    rmSync(join(h.root, "qemu", "vms", "real", "qemu.pid"));
    expect((await call(h, "qemu", "vm status", ["real"])).data).toMatchObject({ pid, state: "running" });
  } finally {
    if (pid) process.kill(pid, "SIGTERM");
    for (let i = 0; i < 60 && pid && h.processArgs(pid)?.length; i++) await Bun.sleep(50);
  }
  await call(h, "qemu", "vm remove", ["real"], { confirm: "real", "delete-disk": true });
  expect(existsSync(disk)).toBe(false);
});
