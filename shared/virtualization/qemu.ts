/**
 * Debian virtual machines on Omarchy: verified medium, private qcow2 disk,
 * VNC and QMP over Unix sockets, and SSH forwarded only on the loopback.
 *
 * Every write builds a plan first. `--dry-run` returns that plan without
 * taking the lock or writing a file; the execution follows the same plan
 * under the exclusive lock.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, rmdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { z } from "zod";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Options } from "../core/cli/registry.ts";
import { publicKey, validateRemoteName } from "../init/remote-account.ts";
import { atomicFile, checked, directory, exclusive, preview, regular, requireSystem, type PlanStep, type VirtualHost } from "./host.ts";
import { fetchIso, fetchPreview, isoFile, isoPattern, listIso } from "./iso.ts";
import { guestPlan, provisionGuest, type GuestExec } from "./guest.ts";

const vmName = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/;
const definition = z.object({
  name: z.string().regex(vmName), uuid: z.uuid(), iso: z.string().regex(isoPattern),
  attached: z.boolean(), retired: z.boolean(), cpus: z.number().int().min(1).max(256),
  memoryMiB: z.number().int().min(512).max(1048576), diskGiB: z.number().int().min(2).max(65536),
  port: z.number().int().min(1024).max(65535),
  remote: z.object({ user: z.string(), version: z.string(), arch: z.string(), provisionedAt: z.string() }).optional(),
});
type VM = z.infer<typeof definition>;
const qemu = "qemu-system-x86_64";
/** Programs checked by `qemu doctor`. */
export const QEMU_PROGRAMS = [qemu, "qemu-img", "gpg", "curl", "ssh", "vncviewer"] as const;
/** Packages installed by `qemu init` when a program is missing. */
const PACMAN_ARGV = ["sudo", "-n", "pacman", "-S", "--needed", "--noconfirm", "qemu-desktop", "qemu-img", "tigervnc", "openssh", "gnupg", "curl"];
/** Files SetupVibe creates in a VM folder. Anything else blocks `--delete-disk`. */
const VM_FILES = ["disk.qcow2", "known_hosts", "qemu.pid", "vnc.sock", "qmp.sock", "vm.json"];
const vmRoot = (h: VirtualHost) => join(h.root, "qemu", "vms");
const vmDir = (h: VirtualHost, vm: VM) => join(vmRoot(h), vm.name);
const file = (h: VirtualHost, vm: VM, name: string) => join(vmDir(h, vm), name);
const writeVM = (h: VirtualHost, vm: VM) => atomicFile(file(h, vm, "vm.json"), JSON.stringify(vm));

function readVM(h: VirtualHost, name: string) {
  if (!vmName.test(name)) throw error.usage("Use up to 40 letters, digits, hyphens or underscores in the VM name.");
  const root = vmRoot(h);
  if (!existsSync(root) || !existsSync(join(root, name))) throw error.notFound("VM not found.", { name });
  directory(root);
  const path = join(directory(join(root, name)), "vm.json");
  regular(path);
  const vm = definition.parse(JSON.parse(readFileSync(path, "utf8")));
  if (vm.name !== name) throw error.config("The definition name does not match its folder.");
  return vm;
}
function all(h: VirtualHost) {
  const root = vmRoot(h);
  if (!existsSync(root)) return [];
  return readdirSync(directory(root)).filter(n => vmName.test(n)).map(n => readVM(h, n));
}
/** PID of the QEMU process of this VM, matched by binary, UUID and pidfile, never by the pidfile alone. */
function pidOf(h: VirtualHost, vm: VM) {
  const path = file(h, vm, "qemu.pid");
  const matches = (pid: number) => {
    const argv = h.processArgs(pid);
    return argv && basename(argv[0] ?? "") === qemu && argv.includes("-uuid") && argv[argv.indexOf("-uuid") + 1] === vm.uuid &&
      argv.includes("-pidfile") && argv[argv.indexOf("-pidfile") + 1] === path;
  };
  if (existsSync(path)) {
    regular(path);
    const raw = readFileSync(path, "utf8").trim();
    if (!/^[1-9]\d{0,8}$/.test(raw)) throw error.config("Invalid PID in the VM folder.");
    if (matches(Number(raw))) return Number(raw);
  }
  // The pidfile may be gone while the monitor and the disk are still open.
  if (existsSync(file(h, vm, "qmp.sock"))) return h.ownPids().find(matches) ?? null;
  return null;
}
function status(h: VirtualHost, vm: VM) {
  const pid = pidOf(h, vm);
  return { ...vm, pid, state: pid ? "running" : "stopped", phase: vm.retired ? "disk-preserved" :
    vm.attached ? "installer" : vm.remote ? "provisioned" : "disk-boot", disk: file(h, vm, "disk.qcow2") };
}
/** Refuses a disk that is not a standalone qcow2 (backing file, external data file, shared hard link). */
async function inspectDisk(h: VirtualHost, vm: VM) {
  const disk = file(h, vm, "disk.qcow2"); regular(disk);
  const info = JSON.parse(await checked(h, ["qemu-img", "info", "--output=json", disk]));
  if (info.format !== "qcow2" || info["backing-filename"] || info["format-specific"]?.data?.["data-file"]) {
    throw error.config("The VM requires a standalone qcow2 disk.");
  }
}
function integer(raw: unknown, min: number, max: number, label: string) {
  const s = String(raw);
  if (!/^[1-9][0-9]*$/.test(s) || Number(s) < min || Number(s) > max) throw error.usage("Invalid value for " + label + ".");
  return Number(s);
}
function capacity(h: VirtualHost, path: string) {
  let dir = path;
  while (!existsSync(dir) && dirname(dir) !== dir) dir = dirname(dir);
  return h.capacity(dir);
}

/** Plan of `vm create`: validates every option and decides between new, unchanged and restored. */
async function planCreate(h: VirtualHost, name: string, opt: Options) {
  const existing = all(h);
  const found = existing.find(v => v.name === name);
  const media = found && !opt.iso ? found.iso : (await isoFile(h, String(opt.iso ?? "debian"))).name;
  const port = opt["ssh-port"] ? integer(opt["ssh-port"], 1024, 65535, "--ssh-port") : undefined;
  const cpus = integer(opt.cpus ?? found?.cpus ?? "2", 1, 256, "--cpus");
  const mem = /^(\d+)([MG])$/i.exec(String(opt.memory ?? (found ? found.memoryMiB + "M" : "4G")));
  const size = /^(\d+)G$/i.exec(String(opt.disk ?? (found ? found.diskGiB + "G" : "30G")));
  if (!mem || !size) throw error.usage("Give the memory in M or G and the disk in G.");
  const memoryMiB = integer(Number(mem[1]) * (mem[2]!.toUpperCase() === "G" ? 1024 : 1), 512, 1048576, "--memory");
  const diskGiB = integer(size[1], 2, 65536, "--disk");
  if (found) {
    if (found.iso !== media || found.cpus !== cpus || found.memoryMiB !== memoryMiB || found.diskGiB !== diskGiB || (port && found.port !== port)) {
      throw error.config("The name already belongs to a definition with other resources.");
    }
    const steps: PlanStep[] = found.retired
      ? [{ id: "disk", description: "Check that the preserved disk is a standalone qcow2" }, { id: "restore", description: "Restore the definition of " + name }]
      : [];
    return { vm: found, found: true, steps };
  }
  const available = capacity(h, vmRoot(h));
  if (available.diskGiB < diskGiB) throw new AppError(ExitCode.DISK_SPACE, "Not enough free space for the requested disk.", available);
  if (cpus > available.cpus || memoryMiB > available.memoryMiB) throw error.config("The VM resources exceed what the host has available.", available);
  const used = new Set(existing.map(v => v.port));
  let chosen = port ?? 2222;
  if (!port) while (used.has(chosen) && chosen < 65535) chosen++;
  if (used.has(chosen)) throw error.config("The SSH port already belongs to another definition.");
  const vm: VM = { name, uuid: randomUUID(), iso: media, cpus, memoryMiB, diskGiB, port: chosen, attached: true, retired: false };
  const steps: PlanStep[] = [
    { id: "disk", description: "Create a " + diskGiB + " GiB qcow2 disk", argv: ["qemu-img", "create", "-f", "qcow2", "disk.qcow2", diskGiB + "G"] },
    { id: "definition", description: "Write the definition with " + cpus + " CPUs, " + memoryMiB + " MiB, medium " + media + " and SSH on 127.0.0.1:" + chosen },
  ];
  return { vm, found: false, steps };
}
async function create(h: VirtualHost, name: string, opt: Options) {
  const plan = await planCreate(h, name, opt);
  const vm = plan.vm;
  if (plan.found) {
    if (vm.retired) { await inspectDisk(h, vm); vm.retired = false; writeVM(h, vm); }
    return status(h, vm);
  }
  const root = directory(vmRoot(h));
  const tmp = mkdtempSync(join(root, ".create-"));
  try {
    await checked(h, ["qemu-img", "create", "-f", "qcow2", join(tmp, "disk.qcow2"), vm.diskGiB + "G"]);
    regular(join(tmp, "disk.qcow2"));
    atomicFile(join(tmp, "vm.json"), JSON.stringify(vm));
    renameSync(tmp, vmDir(h, vm));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return status(h, vm);
}

/** Plan of `vm start`: KVM, resources, disk and medium checked, and the exact QEMU argv. */
async function planStart(h: VirtualHost, vm: VM) {
  if (pidOf(h, vm)) return { argv: null, steps: [] as PlanStep[] };
  const available = capacity(h, vmDir(h, vm));
  if (!available.kvm) throw error.permission("Check virtualization in the firmware and read and write access to /dev/kvm.");
  if (vm.memoryMiB > available.memoryMiB || vm.cpus > available.cpus) throw error.config("Not enough resources to start the VM.", available);
  const monitor = file(h, vm, "qmp.sock"), vnc = file(h, vm, "vnc.sock");
  if (Buffer.byteLength(monitor) >= 107) throw error.config("Use a shorter SETUPVIBE_HOME path for the Unix sockets.");
  await inspectDisk(h, vm);
  const escape = (path: string) => path.replaceAll(",", ",,");
  const argv = [qemu, "-nodefaults", "-no-user-config", "-machine", "q35,accel=kvm", "-cpu", "host",
    "-name", vm.name, "-uuid", vm.uuid, "-smp", String(vm.cpus), "-m", String(vm.memoryMiB),
    "-daemonize", "-pidfile", file(h, vm, "qemu.pid"), "-qmp", "unix:" + escape(monitor) + ",server=on,wait=off",
    "-vga", "std", "-vnc", "unix:" + escape(vnc), "-nic", "user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:" + vm.port + "-:22",
    "-drive", "if=virtio,format=qcow2,file=" + escape(file(h, vm, "disk.qcow2"))];
  if (vm.attached) argv.push("-drive", "media=cdrom,readonly=on,format=raw,file=" + escape((await isoFile(h, vm.iso)).path), "-boot", "once=d,order=c");
  return { argv, steps: [{ id: "start", description: "Start QEMU with KVM" + (vm.attached ? " and the installer medium" : ""), argv }] };
}
async function start(h: VirtualHost, vm: VM) {
  const { argv } = await planStart(h, vm);
  if (!argv) return status(h, vm);
  await checked(h, argv, { cwd: vmDir(h, vm) });
  if (!pidOf(h, vm)) throw error.config("QEMU started without an identifiable process.");
  return status(h, vm);
}

/**
 * Plan of `vm provision`. The SSH host key is never trusted on first use: the
 * person reads it on the VM console and passes it with `--host-key`. A key
 * that differs from the one already pinned for this VM throws CREDENTIALS (4).
 */
function planProvision(h: VirtualHost, vm: VM, opt: Options, running: boolean) {
  if (!running) throw error.config("Start the VM and check the SSH service in the guest.");
  if (vm.attached) throw error.config("Finish the installation and remove the medium with qemu vm eject.");
  const user = String(opt.user ?? ""); validateRemoteName(user);
  const alias = "setupvibe-" + vm.uuid, known = file(h, vm, "known_hosts");
  let entry: string | undefined;
  if (opt["host-key"]) {
    const key = publicKey(String(opt["host-key"]))!.split(" ").slice(0, 2).join(" ");
    entry = alias + " " + key + "\n";
    if (existsSync(known) && readFileSync(known, "utf8") !== entry) throw error.credentials("The SSH host key differs from the identity pinned for this VM.");
  }
  if (!entry && !existsSync(known)) throw error.credentials("Read the SSH host public key on the VM console and pass it with --host-key.");
  const ssh = ["ssh", "-F", "/dev/null", "-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", "-o", "UserKnownHostsFile=./known_hosts",
    "-o", "GlobalKnownHostsFile=/dev/null", "-o", "HostKeyAlias=" + alias, "-o", "ConnectTimeout=8", "-p", String(vm.port)];
  if (opt.identity) ssh.push("-o", "IdentitiesOnly=yes", "-i", String(opt.identity));
  ssh.push(user + "@127.0.0.1");
  const steps: PlanStep[] = [
    ...(entry && !existsSync(known) ? [{ id: "host-key", description: "Pin the SSH host key for " + alias }] : []),
    { id: "probe", description: "Check SSH login and sudo -n in the guest", argv: [...ssh, "sudo", "-n", "--", "id", "-u"] },
    ...guestPlan(user),
  ];
  return { user, known, entry, ssh, steps };
}
async function provision(h: VirtualHost, vm: VM, opt: Options) {
  const plan = planProvision(h, vm, opt, Boolean(pidOf(h, vm)));
  if (plan.entry) atomicFile(plan.known, plan.entry);
  regular(plan.known);
  if (!h.which("ssh")) throw error.notFound("Install the OpenSSH client.");
  const exec: GuestExec = argv => {
    // OpenSSH joins the remote arguments into one command line. Only literal tokens go through this transport.
    if (!argv.every(a => /^[a-zA-Z0-9._/@:=+-]+$/.test(a))) throw error.usage("Invalid remote argument.");
    return h.run([...plan.ssh, "sudo", "-n", "--", ...argv], { cwd: vmDir(h, vm) });
  };
  const probe = await exec(["id", "-u"]);
  if (probe.code || probe.stdout.trim() !== "0") throw error.credentials("Check the SSH key, the user and sudo -n in the guest.", { diagnostic: probe.stderr.trim() });
  vm.remote = await provisionGuest(exec, plan.user);
  writeVM(h, vm);
  return status(h, vm);
}

/** OpenSSH SHA-256 fingerprint (`SHA256:...`) of a `type base64` public key. */
export function hostKeyFingerprint(key: string) {
  const blob = Buffer.from(key.trim().split(" ")[1] ?? "", "base64");
  return "SHA256:" + createHash("sha256").update(blob).digest("base64").replace(/=+$/, "");
}

/**
 * Plan of `vm rekey`: replaces the SSH host key pinned for a VM, for example
 * after the guest was reinstalled. The person reads the new key on the VM
 * console, passes it with `--host-key` and repeats the VM name in `--confirm`.
 * The plan names the old and the new fingerprint; nothing is trusted on first use.
 */
function planRekey(h: VirtualHost, vm: VM, name: string, opt: Options) {
  if (opt.confirm !== name) throw error.usage("Confirm the VM name with --confirm NAME.");
  const known = file(h, vm, "known_hosts");
  if (!existsSync(known)) throw error.config("No SSH host key is pinned for this VM. Pin the first one with qemu vm provision --host-key.");
  regular(known);
  const pinned = readFileSync(known, "utf8").trim().split(" ").slice(1, 3).join(" ");
  const key = publicKey(String(opt["host-key"] ?? ""))!.split(" ").slice(0, 2).join(" ");
  const entry = "setupvibe-" + vm.uuid + " " + key + "\n";
  const previous = { fingerprint: hostKeyFingerprint(pinned), type: pinned.split(" ")[0] };
  const next = { fingerprint: hostKeyFingerprint(key), type: key.split(" ")[0] };
  const changed = previous.fingerprint !== next.fingerprint;
  const steps: PlanStep[] = changed
    ? [{ id: "host-key", description: "Replace the pinned SSH host key " + previous.fingerprint + " with " + next.fingerprint }]
    : [];
  return { known, entry, previous, next, changed, steps };
}

/** Plan of `vm remove`: exact name, VM stopped, disk preserved unless `--delete-disk`. */
async function planRemove(h: VirtualHost, vm: VM, name: string, opt: Options, running: boolean) {
  if (opt.confirm !== name) throw error.usage("Confirm the VM name with --confirm NAME. To delete the disk too, add --delete-disk.");
  if (running) throw error.config("Shut the VM down before removing its definition.");
  const disk = file(h, vm, "disk.qcow2");
  if (existsSync(disk)) await inspectDisk(h, vm);
  if (opt["delete-disk"] && readdirSync(vmDir(h, vm)).some(f => !VM_FILES.includes(f))) {
    throw error.config("The VM folder holds other files. Check them before deleting.");
  }
  const steps: PlanStep[] = [{ id: "retire", description: "Mark the definition of " + name + " as removed" }];
  steps.push(opt["delete-disk"]
    ? { id: "delete", description: "Delete the disk and the VM folder", argv: ["rm", disk] }
    : { id: "preserve", description: "Keep the disk at " + disk });
  return { disk, steps };
}

/** Entry point of every `qemu` command. `interactive=false` for MCP and `--json`. */
export async function qemuAction(h: VirtualHost, action: string, args: string[], opt: Options, interactive: boolean) {
  requireSystem(h, "omarchy");
  const root = join(h.root, "qemu");
  const dry = opt["dry-run"] === true;
  const doctor = () => {
    const resources = capacity(h, root), missing = QEMU_PROGRAMS.filter(cmd => !h.which(cmd));
    return { system: "omarchy", arch: "x64", ...resources, missing, ready: resources.kvm && !missing.length };
  };
  if (action === "doctor") return doctor();
  if (action === "iso list") return { items: listIso(h) };
  if (action === "vm list") return { items: all(h).filter(vm => !vm.retired).map(vm => status(h, vm)) };
  if (action === "vm status") return status(h, readVM(h, args[0] ?? ""));
  if (action === "vm console") {
    if (!interactive) throw error.noTty("Open the console in an interactive graphical session.");
    const vm = readVM(h, args[0] ?? "");
    if (!pidOf(h, vm)) throw error.config("Start the VM before opening the console.");
    await checked(h, ["vncviewer", file(h, vm, "vnc.sock")], { tty: true });
    return status(h, vm);
  }
  if (action === "init" && dry) {
    const current = doctor();
    return preview("qemu", "init", null, current.missing.length ? [{ id: "packages", description: "Install the missing programs", argv: PACMAN_ARGV }] : [], { current });
  }
  if (action === "iso fetch") {
    if (args[0] !== "debian") throw error.usage("The catalog offers the debian medium.");
    if (dry) return fetchPreview(h);
  }
  const name = args[0] ?? "";
  const vmAction = action.startsWith("vm ");
  if (vmAction && !vmName.test(name)) throw error.usage("Invalid VM name.");
  if (dry && vmAction) return planVm(h, action, name, opt);
  return exclusive(root, async () => {
    if (action === "init") {
      if (doctor().missing.length) await checked(h, PACMAN_ARGV);
      const results = doctor();
      if (results.missing.length || !results.kvm) throw new AppError(ExitCode.PARTIAL, "Check the packages and access to /dev/kvm.", results);
      return results;
    }
    if (action === "iso fetch") return fetchIso(h);
    if (action === "vm create") return create(h, name, opt);
    const vm = readVM(h, name);
    if (vm.retired && action !== "vm remove") throw error.config("The definition was removed and the disk is preserved.");
    const pid = pidOf(h, vm);
    switch (action) {
      case "vm start": return start(h, vm);
      case "vm stop":
        if (pid) {
          await h.powerdown(file(h, vm, "qmp.sock"), vm.uuid);
          for (let i = 0; i < 60 && pidOf(h, vm); i++) await h.wait(500);
          if (pidOf(h, vm)) throw new AppError(ExitCode.PARTIAL, "The guest is still shutting down. Check the console and the status.");
        }
        break;
      case "vm eject":
        if (pid) throw error.config("Shut the VM down before removing the medium.");
        vm.attached = false; writeVM(h, vm); break;
      case "vm provision": return provision(h, vm, opt);
      case "vm rekey": {
        const plan = planRekey(h, vm, name, opt);
        if (plan.changed) atomicFile(plan.known, plan.entry);
        return { name, previous: plan.previous, current: plan.next, changed: plan.changed };
      }
      case "vm remove": {
        const { disk } = await planRemove(h, vm, name, opt, Boolean(pid));
        vm.retired = true; writeVM(h, vm);
        if (opt["delete-disk"]) {
          for (const item of VM_FILES) rmSync(file(h, vm, item), { force: true });
          rmdirSync(vmDir(h, vm));
        }
        return { name, removed: true, diskPreserved: !opt["delete-disk"], disk };
      }
      default: throw error.usage("Unknown QEMU operation.");
    }
    return status(h, vm);
  });
}

/** Dry run of the `vm` writes: the same checks and plan as the execution, with no lock and no write. */
async function planVm(h: VirtualHost, action: string, name: string, opt: Options) {
  if (action === "vm create") {
    const plan = await planCreate(h, name, opt);
    return preview("qemu", action, name, plan.steps, { vm: plan.found ? status(h, plan.vm) : { ...plan.vm, state: "absent" } });
  }
  const vm = readVM(h, name);
  if (vm.retired && action !== "vm remove") throw error.config("The definition was removed and the disk is preserved.");
  const current = status(h, vm), running = current.state === "running";
  switch (action) {
    case "vm start": return preview("qemu", action, name, (await planStart(h, vm)).steps, { current });
    case "vm stop":
      return preview("qemu", action, name, running ? [{ id: "powerdown", description: "Request an ACPI powerdown through QMP after checking the UUID " + vm.uuid }] : [], { current });
    case "vm eject":
      if (running) throw error.config("Shut the VM down before removing the medium.");
      return preview("qemu", action, name, vm.attached ? [{ id: "eject", description: "Boot from the disk on the next start" }] : [], { current });
    case "vm provision": return preview("qemu", action, name, planProvision(h, vm, opt, running).steps, { current });
    case "vm rekey": {
      const plan = planRekey(h, vm, name, opt);
      return preview("qemu", action, name, plan.steps, { current, previous: plan.previous, next: plan.next, changed: plan.changed });
    }
    case "vm remove": return preview("qemu", action, name, (await planRemove(h, vm, name, opt, running)).steps, { current });
    default: throw error.usage("Unknown QEMU operation.");
  }
}
