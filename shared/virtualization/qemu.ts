/** Máquinas Debian em Omarchy com mídia verificada, qcow2 próprio, VNC Unix e SSH no loopback. */
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, rmdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { z } from "zod";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Options } from "../core/cli/registry.ts";
import { publicKey, validateRemoteName } from "../init/remote-account.ts";
import { atomicFile, checked, directory, exclusive, regular, requireSystem, type VirtualHost } from "./host.ts";
import { fetchIso, isoFile, isoPattern, listIso } from "./iso.ts";
import { provisionGuest, type GuestExec } from "./guest.ts";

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
const required = [qemu, "qemu-img", "gpg", "curl", "ssh", "vncviewer"];
const vmRoot = (h: VirtualHost) => join(h.root, "qemu", "vms");
const vmDir = (h: VirtualHost, vm: VM) => join(vmRoot(h), vm.name);
const file = (h: VirtualHost, vm: VM, name: string) => join(vmDir(h, vm), name);
const writeVM = (h: VirtualHost, vm: VM) => atomicFile(file(h, vm, "vm.json"), JSON.stringify(vm));

function readVM(h: VirtualHost, name: string) {
  if (!vmName.test(name)) throw error.usage("Use até 40 letras, números, hífens ou sublinhados no nome da VM.");
  const root = vmRoot(h);
  if (!existsSync(root) || !existsSync(join(root, name))) throw error.notFound("VM ausente.", { name });
  directory(root);
  const path = join(directory(join(root, name)), "vm.json");
  regular(path);
  const vm = definition.parse(JSON.parse(readFileSync(path, "utf8")));
  if (vm.name !== name) throw error.config("O nome da definição diverge da pasta.");
  return vm;
}
function all(h: VirtualHost) {
  const root = vmRoot(h);
  if (!existsSync(root)) return [];
  return readdirSync(directory(root)).filter(n => vmName.test(n)).map(n => readVM(h, n));
}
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
    if (!/^[1-9]\d{0,8}$/.test(raw)) throw error.config("PID inválido na pasta da VM.");
    if (matches(Number(raw))) return Number(raw);
  }
  // Um pidfile pode ter sido removido enquanto o monitor e o disco continuam abertos.
  if (existsSync(file(h, vm, "qmp.sock"))) return h.ownPids().find(matches) ?? null;
  return null;
}
function status(h: VirtualHost, vm: VM) {
  const pid = pidOf(h, vm);
  return { ...vm, pid, state: pid ? "running" : "stopped", phase: vm.retired ? "disk-preserved" :
    vm.attached ? "installer" : vm.remote ? "provisioned" : "disk-boot", disk: file(h, vm, "disk.qcow2") };
}
async function inspectDisk(h: VirtualHost, vm: VM) {
  const disk = file(h, vm, "disk.qcow2"); regular(disk);
  const info = JSON.parse(await checked(h, ["qemu-img", "info", "--output=json", disk]));
  if (info.format !== "qcow2" || info["backing-filename"] || info["format-specific"]?.data?.["data-file"]) {
    throw error.config("A VM exige disco qcow2 independente.");
  }
}
function integer(raw: unknown, min: number, max: number, label: string) {
  const s = String(raw);
  if (!/^[1-9][0-9]*$/.test(s) || Number(s) < min || Number(s) > max) throw error.usage("Valor inválido para " + label + ".");
  return Number(s);
}
function capacity(h: VirtualHost, path: string) {
  let dir = path;
  while (!existsSync(dir) && dirname(dir) !== dir) dir = dirname(dir);
  return h.capacity(dir);
}
async function create(h: VirtualHost, name: string, opt: Options) {
  const existing = all(h);
  const found = existing.find(v => v.name === name);
  const media = found && !opt.iso ? found.iso : (await isoFile(h, String(opt.iso ?? "debian"))).name;
  const port = opt["ssh-port"] ? integer(opt["ssh-port"], 1024, 65535, "--ssh-port") : undefined;
  const cpus = integer(opt.cpus ?? found?.cpus ?? "2", 1, 256, "--cpus");
  const mem = /^(\d+)([MG])$/i.exec(String(opt.memory ?? (found ? found.memoryMiB + "M" : "4G")));
  const size = /^(\d+)G$/i.exec(String(opt.disk ?? (found ? found.diskGiB + "G" : "30G")));
  if (!mem || !size) throw error.usage("Informe a memória em M/G e o disco em G.");
  const memoryMiB = integer(Number(mem[1]) * (mem[2]!.toUpperCase() === "G" ? 1024 : 1), 512, 1048576, "--memory");
  const diskGiB = integer(size[1], 2, 65536, "--disk");
  if (found) {
    if (found.iso !== media || found.cpus !== cpus || found.memoryMiB !== memoryMiB || found.diskGiB !== diskGiB || (port && found.port !== port)) {
      throw error.config("O nome já pertence a uma definição com outros recursos.");
    }
    if (found.retired) { await inspectDisk(h, found); found.retired = false; writeVM(h, found); }
    return status(h, found);
  }
  const root = directory(vmRoot(h)), available = capacity(h, root);
  if (available.diskGiB < diskGiB) throw new AppError(ExitCode.DISK_SPACE, "Espaço insuficiente para o disco solicitado.", available);
  if (cpus > available.cpus || memoryMiB > available.memoryMiB) throw error.config("Recursos da VM excedem os disponíveis.", available);
  const used = new Set(existing.map(v => v.port));
  let chosen = port ?? 2222;
  if (!port) while (used.has(chosen) && chosen < 65535) chosen++;
  if (used.has(chosen)) throw error.config("A porta SSH já pertence a outra definição.");
  const vm: VM = { name, uuid: randomUUID(), iso: media, cpus, memoryMiB, diskGiB, port: chosen, attached: true, retired: false };
  const tmp = mkdtempSync(join(root, ".create-"));
  try {
    await checked(h, ["qemu-img", "create", "-f", "qcow2", join(tmp, "disk.qcow2"), diskGiB + "G"]);
    regular(join(tmp, "disk.qcow2"));
    atomicFile(join(tmp, "vm.json"), JSON.stringify(vm));
    renameSync(tmp, vmDir(h, vm));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return status(h, vm);
}

async function start(h: VirtualHost, vm: VM) {
  if (pidOf(h, vm)) return status(h, vm);
  const available = capacity(h, vmDir(h, vm));
  if (!available.kvm) throw error.permission("Confira a virtualização no firmware e o acesso de leitura e escrita a /dev/kvm.");
  if (vm.memoryMiB > available.memoryMiB || vm.cpus > available.cpus) throw error.config("Recursos insuficientes para iniciar a VM.", available);
  const monitor = file(h, vm, "qmp.sock"), vnc = file(h, vm, "vnc.sock");
  if (Buffer.byteLength(monitor) >= 107) throw error.config("Use SETUPVIBE_HOME com um caminho mais curto para os sockets Unix.");
  await inspectDisk(h, vm);
  const escape = (path: string) => path.replaceAll(",", ",,");
  const argv = [qemu, "-nodefaults", "-no-user-config", "-machine", "q35,accel=kvm", "-cpu", "host",
    "-name", vm.name, "-uuid", vm.uuid, "-smp", String(vm.cpus), "-m", String(vm.memoryMiB),
    "-daemonize", "-pidfile", file(h, vm, "qemu.pid"), "-qmp", "unix:" + escape(monitor) + ",server=on,wait=off",
    "-vga", "std", "-vnc", "unix:" + escape(vnc), "-nic", "user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:" + vm.port + "-:22",
    "-drive", "if=virtio,format=qcow2,file=" + escape(file(h, vm, "disk.qcow2"))];
  if (vm.attached) argv.push("-drive", "media=cdrom,readonly=on,format=raw,file=" + escape((await isoFile(h, vm.iso)).path), "-boot", "once=d,order=c");
  await checked(h, argv, { cwd: vmDir(h, vm) });
  if (!pidOf(h, vm)) throw error.config("QEMU iniciou sem um processo identificável.");
  return status(h, vm);
}

async function provision(h: VirtualHost, vm: VM, opt: Options) {
  if (vm.attached) throw error.config("Conclua a instalação e retire a mídia com qemu vm eject.");
  const user = String(opt.user ?? ""); validateRemoteName(user);
  const alias = "setupvibe-" + vm.uuid, known = file(h, vm, "known_hosts");
  if (opt["host-key"]) {
    const key = publicKey(String(opt["host-key"]))!.split(" ").slice(0, 2).join(" ");
    const entry = alias + " " + key + "\n";
    if (existsSync(known) && readFileSync(known, "utf8") !== entry) throw error.credentials("A chave SSH diverge da identidade registrada para esta VM.");
    atomicFile(known, entry);
  }
  if (!existsSync(known)) throw error.credentials("Confira a chave pública de host no console da VM e forneça --host-key.");
  regular(known);
  const ssh = ["ssh", "-F", "/dev/null", "-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", "-o", "UserKnownHostsFile=./known_hosts",
    "-o", "GlobalKnownHostsFile=/dev/null", "-o", "HostKeyAlias=" + alias, "-o", "ConnectTimeout=8", "-p", String(vm.port)];
  if (opt.identity) ssh.push("-o", "IdentitiesOnly=yes", "-i", String(opt.identity));
  ssh.push(user + "@127.0.0.1");
  if (!h.which("ssh")) throw error.notFound("Instale o cliente OpenSSH.");
  const exec: GuestExec = argv => {
    // OpenSSH reúne os argumentos remotos num comando. Só tokens literais entram nesse transporte.
    if (!argv.every(a => /^[a-zA-Z0-9._/@:=+-]+$/.test(a))) throw error.usage("Argumento remoto inválido.");
    return h.run([...ssh, "sudo", "-n", "--", ...argv], { cwd: vmDir(h, vm) });
  };
  const probe = await exec(["id", "-u"]);
  if (probe.code || probe.stdout.trim() !== "0") throw error.credentials("Confira a chave SSH, o usuário e sudo -n no convidado.", { diagnostic: probe.stderr.trim() });
  vm.remote = await provisionGuest(exec, user);
  writeVM(h, vm);
  return status(h, vm);
}

export async function qemuAction(h: VirtualHost, action: string, args: string[], opt: Options, interactive: boolean) {
  requireSystem(h, "omarchy");
  const root = join(h.root, "qemu");
  const doctor = () => {
    const resources = capacity(h, root), missing = required.filter(cmd => !h.which(cmd));
    return { system: "omarchy", arch: "x64", ...resources, missing, ready: resources.kvm && !missing.length };
  };
  if (action === "doctor") return doctor();
  if (action === "iso list") return { items: listIso(h) };
  if (action === "vm list") return { items: all(h).filter(vm => !vm.retired).map(vm => status(h, vm)) };
  if (action === "vm status") return status(h, readVM(h, args[0] ?? ""));
  if (action === "vm console") {
    if (!interactive) throw error.noTty("Abra o console em uma sessão gráfica interativa.");
    const vm = readVM(h, args[0] ?? "");
    if (!pidOf(h, vm)) throw error.config("Inicie a VM antes de abrir o console.");
    await checked(h, ["vncviewer", file(h, vm, "vnc.sock")], { tty: true });
    return status(h, vm);
  }
  return exclusive(root, async () => {
    if (action === "init") {
      if (doctor().missing.length) await checked(h, ["sudo", "-n", "pacman", "-S", "--needed", "--noconfirm",
        "qemu-desktop", "qemu-img", "tigervnc", "openssh", "gnupg", "curl"]);
      const results = doctor();
      if (results.missing.length || !results.kvm) throw new AppError(ExitCode.PARTIAL, "Confira os pacotes e o acesso a /dev/kvm.", results);
      return results;
    }
    if (action === "iso fetch") {
      if (args[0] !== "debian") throw error.usage("O catálogo oferece a mídia debian.");
      return fetchIso(h);
    }
    const name = args[0] ?? "";
    if (!vmName.test(name)) throw error.usage("Nome de VM inválido.");
    if (action === "vm create") return create(h, name, opt);
    const vm = readVM(h, name);
    if (vm.retired && action !== "vm remove") throw error.config("A definição foi removida e o disco está preservado.");
    const pid = pidOf(h, vm);
    switch (action) {
      case "vm start": return start(h, vm);
      case "vm stop":
        if (pid) {
          await h.powerdown(file(h, vm, "qmp.sock"), vm.uuid);
          for (let i = 0; i < 60 && pidOf(h, vm); i++) await h.wait(500);
          if (pidOf(h, vm)) throw new AppError(ExitCode.PARTIAL, "O convidado ainda está desligando. Confira o console e o status.");
        }
        break;
      case "vm eject":
        if (pid) throw error.config("Desligue a VM antes de retirar a mídia.");
        vm.attached = false; writeVM(h, vm); break;
      case "vm provision":
        if (!pid) throw error.config("Inicie a VM e confira o serviço SSH no convidado.");
        return provision(h, vm, opt);
      case "vm remove": {
        if (opt.confirm !== name) throw error.usage("Confirme o nome da VM com --confirm NOME. Para apagar o disco, acrescente --delete-disk.");
        if (pid) throw error.config("Desligue a VM antes de remover a definição.");
        const disk = file(h, vm, "disk.qcow2");
        if (existsSync(disk)) await inspectDisk(h, vm);
        const known = ["disk.qcow2", "known_hosts", "qemu.pid", "vnc.sock", "qmp.sock", "vm.json"];
        if (opt["delete-disk"] && readdirSync(vmDir(h, vm)).some(f => !known.includes(f))) {
          throw error.config("A pasta da VM contém arquivos externos. Confira-os antes de excluir.");
        }
        vm.retired = true; writeVM(h, vm);
        if (opt["delete-disk"]) {
          for (const name of known) rmSync(file(h, vm, name), { force: true });
          rmdirSync(vmDir(h, vm));
        }
        return { name, removed: true, diskPreserved: !opt["delete-disk"], disk };
      }
      default: throw error.usage("Operação QEMU desconhecida.");
    }
    return status(h, vm);
  });
}
