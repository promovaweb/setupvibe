/** Contrato dos provedores, leitura de WSL localizado e ciclo de VMs com diretórios reais isolados. */
import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { createServer } from "node:net";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { executeVirtual, qemuCommand, wslCommands } from "../commands/virtualization.ts";
import { virtualHost, decodeOutput, exclusive, type VirtualHost } from "../virtualization/host.ts";
import { onlineDistros } from "../virtualization/wsl.ts";
import { requestPowerdown } from "../virtualization/qmp.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Options } from "../core/cli/registry.ts";
import type { CmdResult } from "../exec/runner.ts";
import { fetchIso } from "../virtualization/iso.ts";
import { provisionGuest } from "../virtualization/guest.ts";

const dirs: string[] = [];
const tmp = () => { const dir = mkdtempSync(join(tmpdir(), "svv-")); dirs.push(dir); return dir; };
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const ok = (stdout = "", code = 0): CmdResult => ({ stdout, stderr: "", code });
function host(system: string): VirtualHost {
  return { ...virtualHost(), root: tmp(), system: () => system, which: () => true, wait: async () => {},
    capacity: () => ({ cpus: 8, memoryMiB: 8192, diskGiB: 40, kvm: true }) };
}
const call = (h: VirtualHost, provider: "wsl" | "qemu", path: string, args: string[] = [], options: Options = {}) =>
  executeVirtual(provider, path.split(" "), args, options, { host: h });
const iso = "debian-13.3.0-amd64-netinst";
const digest = (body: string) => createHash("sha256").update(body).digest("hex");
function seed(h: VirtualHost) {
  const dir = join(h.root, "qemu", "iso"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, iso + ".iso"), "mídia");
  writeFileSync(join(dir, iso + ".sha256"), digest("mídia"));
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
    } else throw Error("Comando inesperado: " + argv.join(" "));
    return ok();
  };
  seed(h); return { h, calls, processes };
}

test("parser e guardas rejeitam entradas inválidas, MCP interativo e provedor no host errado", async () => {
  const h = host("linux/debian");
  expect(wslCommands.map(c => c.name)).toEqual(["doctor", "init", "distro"]);
  expect(qemuCommand.name).toBe("qemu");
  for (const provider of ["wsl", "qemu"] as const) await expect(call(h, provider, "doctor")).rejects.toMatchObject({ code: 11 });
  for (const [op, args, options] of [["vm remove", ["dev", "extra"], {}], ["vm remove", ["dev"], { confirm: true }],
    ["vm eject", ["dev"], { yes: true }], ["toString", [], {}], ["vm create", ["dev\n"], {}]] as const)
    await expect(call(h, "qemu", op, [...args], options)).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "wsl", "distro shell", ["Debian"])).rejects.toMatchObject({ code: 8 });
  await expect(call(h, "qemu", "vm console", ["dev"])).rejects.toMatchObject({ code: 8 });
  expect(existsSync(join(h.root, "qemu"))).toBe(false);
});

test("SQLite impede duas mutações concorrentes e libera a reserva depois da falha", async () => {
  const root = tmp();
  await exclusive(root, async () => { await expect(exclusive(root, async () => {})).rejects.toMatchObject({ code: 30 }); });
  await expect(exclusive(root, async () => { throw Error("teste"); })).rejects.toThrow("teste");
  expect(await exclusive(root, async () => "ok")).toBe("ok");
});

test("UTF-16LE e catálogo online localizado preservam caracteres", () => {
  const input = "Padrão Linux\r\n";
  expect(decodeOutput(Uint8Array.from(Buffer.from("\uFEFF" + input, "utf16le")).buffer)).toBe(input);
  expect(decodeOutput(new TextEncoder().encode(input).buffer)).toBe(input);
  expect(onlineDistros("Catálogo disponível:\n\nNOME     NOME AMIGÁVEL\nUbuntu   Ubuntu Linux\nDebian   Debian GNU/Linux")).toEqual([
    { name: "Ubuntu", description: "Ubuntu Linux" }, { name: "Debian", description: "Debian GNU/Linux" }]);
  expect(() => onlineDistros("falha")).toThrow();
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
    return ok();
  };
  return { h, calls, active, pending: () => { reboot = true; } };
}

test("WSL lista inscrições externas sem acordar distro, adota por nome e preserva outras instâncias", async () => {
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
test("WSL cria Debian apenas uma vez e devolve 20 no reinício pendente", async () => {
  const { h, calls, pending } = wslHost();
  expect((await call(h, "wsl", "init")).data).toMatchObject({ name: "Debian", adopted: false });
  expect((await call(h, "wsl", "init")).data).toMatchObject({ adopted: true });
  expect(calls.filter(a => a.includes("--install"))).toHaveLength(1);
  pending(); await expect(call(h, "wsl", "init")).rejects.toMatchObject({ code: 20 });
});

test("WSL sem executável habilita os recursos do host e sinaliza reboot sem instalar distro", async () => {
  const { h, calls } = wslHost();
  const original = h.run; h.which = name => name !== "wsl.exe";
  h.run = async (argv, options) => { if (argv[0] !== "dism.exe") return original(argv, options);
    calls.push(argv); return ok("", 3010); };
  expect((await call(h, "wsl", "doctor")).data).toMatchObject({ installed: false, ready: false });
  await expect(call(h, "wsl", "init")).rejects.toMatchObject({ code: 20 });
  expect(calls.filter(a => a[0] === "dism.exe")).toHaveLength(2);
  expect(calls.some(a => a[0] === "wsl.exe")).toBe(false);
});

test("QEMU cria recursos isolados e rejeita nomes, colisões, recursos inválidos e mídias adulteradas", async () => {
  const { h, calls } = qemuHost();
  for (const name of ["../dev", "-dev", "x;touch"]) await expect(call(h, "qemu", "vm create", [name])).rejects.toMatchObject({ code: 2 });
  for (const opt of [{ cpus: "1;id" }, { memory: "8GB" }, { disk: "-1G" }, { "ssh-port": "65536" }])
    await expect(call(h, "qemu", "vm create", ["dev"], opt)).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "qemu", "vm create", ["dev"], { disk: "50G" })).rejects.toMatchObject({ code: 14 });
  const a = await call(h, "qemu", "vm create", ["dev"]);
  expect((await call(h, "qemu", "vm create", ["dev"])).data).toEqual(a.data);
  expect(calls.filter(argv => argv.includes("create"))).toHaveLength(1);
  await expect(call(h, "qemu", "vm create", ["dev"], { disk: "4G" })).rejects.toMatchObject({ code: 3 });
  await expect(call(h, "qemu", "vm create", ["outra"], { "ssh-port": "2222" })).rejects.toMatchObject({ code: 3 });
  expect((await call(h, "qemu", "vm create", ["outra"])).data).toMatchObject({ port: 2223 });
  writeFileSync(join(h.root, "qemu", "iso", iso + ".iso"), "adulterada");
  await expect(call(h, "qemu", "vm start", ["dev"])).rejects.toMatchObject({ code: 3 });
});
test("QEMU identifica o processo, impede exclusão em execução e preserva discos por padrão", async () => {
  const { h, calls, processes } = qemuHost();
  const { data } = await call(h, "qemu", "vm create", ["dev"]);
  const { disk, uuid } = data as { disk: string; uuid: string };
  await call(h, "qemu", "vm start", ["dev"]);
  await call(h, "qemu", "vm start", ["dev"]);
  expect(calls.filter(a => a[0] === "qemu-system-x86_64")).toHaveLength(1);
  expect(processes.get(2345)).toContain("user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22");
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "dev" })).rejects.toMatchObject({ code: 3 });
  processes.set(2345, ["outro-processo", uuid]);
  expect((await call(h, "qemu", "vm eject", ["dev"])).data).toMatchObject({ state: "stopped", attached: false });
  await expect(call(h, "qemu", "vm remove", ["dev"])).rejects.toMatchObject({ code: 2 });
  expect((await call(h, "qemu", "vm remove", ["dev"], { confirm: "dev" })).data).toMatchObject({ diskPreserved: true });
  expect((await call(h, "qemu", "vm list")).data).toEqual({ items: [] });
  expect(existsSync(disk)).toBe(true);
  expect((await call(h, "qemu", "vm create", ["dev"])).data).toMatchObject({ uuid, phase: "disk-boot" });
  const shared = join(h.root, "outro.qcow2"); linkSync(disk, shared);
  await expect(call(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true })).rejects.toMatchObject({ code: 3 });
  rmSync(shared); await call(h, "qemu", "vm remove", ["dev"], { confirm: "dev", "delete-disk": true });
  expect(existsSync(disk)).toBe(false);
});

test("cache ISO verifica assinatura e bytes, retenta download interrompido e reaproveita imagem íntegra", async () => {
  const h = host("omarchy"), calls: string[][] = [];
  let trusted = false, interrupted = true;
  h.run = async argv => {
    calls.push(argv);
    if (argv[0] === "gpg") return ok(trusted ? "[GNUPG:] VALIDSIG ... DF9B9C49EAA9298432589D76DA87E80D6294BE9B" : "");
    const path = argv[argv.indexOf("-o") + 1]!;
    if (path.endsWith(".iso") && interrupted) { writeFileSync(path, "parcial"); return ok("", 23); }
    writeFileSync(path, path.endsWith("SHA256SUMS") ? digest("netinst") + "  " + iso + ".iso\n" : "netinst"); return ok();
  };
  await expect(fetchIso(h)).rejects.toThrow("Assinatura");
  trusted = true; await expect(fetchIso(h)).rejects.toThrow("curl");
  expect((await call(h, "qemu", "iso list")).data).toEqual({ items: [] });
  interrupted = false; expect(await fetchIso(h)).toMatchObject({ name: iso, cached: false });
  expect(await fetchIso(h)).toMatchObject({ cached: true });
  expect(calls.filter(a => a[0] === "curl" && a.at(-1)!.endsWith(".iso"))).toHaveLength(2);
});

test("upgrade no guest interrompe no checksum incorreto e propaga saída parcial da Remote", async () => {
  const calls: string[][] = [];
  let valid = false;
  const exec = async (argv: string[]) => {
    calls.push(argv);
    if (argv.includes("/etc/os-release")) return ok("ID=debian\nVERSION_ID=13");
    if (argv[0] === "uname") return ok("aarch64");
    if (argv.includes("--version")) return ok("", 127);
    if (argv[0] === "mktemp") return ok(argv.at(-1)!.replace("XXXXXXXXXX", "abcdefghij"));
    if (argv[0] === "cat") return ok(digest("bin") + "  setupvibe-linux-arm64");
    if (argv[0] === "sha256sum") return ok(valid ? digest("bin") : "bad");
    if (argv.includes("remote")) return ok('{"error":{"message":"Aguardando aprovação"}}', 10);
    return ok();
  };
  await expect(provisionGuest(exec, "dev")).rejects.toThrow("SHA-256");
  expect(calls.some(a => a[0] === "mv")).toBe(false);
  valid = true; await expect(provisionGuest(exec, "dev")).rejects.toMatchObject({ code: 10 });
  expect(calls.some(a => a[0] === "mv")).toBe(true);
});

test("QMP em socket Unix só solicita ACPI depois de conferir a identidade", async () => {
  const path = join(tmp(), "qmp.sock"), calls: string[] = [];
  const server = createServer(socket => {
    socket.write('{"QMP":{}}\n');
    socket.on("data", raw => { const { execute, id } = JSON.parse(raw.toString()); calls.push(execute);
      socket.write(JSON.stringify({ return: execute === "query-uuid" ? { UUID: "esperada" } : {}, id }) + "\n"); });
  });
  await new Promise<void>(resolve => server.listen(path, resolve));
  try {
    await expect(requestPowerdown(path, "outra")).rejects.toThrow("UUID");
    expect(calls).not.toContain("system_powerdown");
    await requestPowerdown(path, "esperada");
    expect(calls.at(-1)).toBe("system_powerdown");
  } finally { server.close(); }
});


test("exportação WSL só publica arquivo completo e importação preserva nomes e pastas ocupadas", async () => {
  const { h } = wslHost(), original = h.run;
  const archive = String.raw`D:\backup\aluno teste.tar`, folder = String.raw`D:\guests\nova`;
  h.localPath = path => join(h.root, path === archive ? "teste.tar" : "nova");
  let fail = true, imported = false;
  h.run = async (argv, options) => {
    if (argv.includes("--export")) {
      writeFileSync(argv.at(-1)!, "arquivo tar de teste");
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
  await call(h, "wsl", "distro export", ["Ubuntu", archive]); expect(readFileSync(h.localPath(archive), "utf8")).toBe("arquivo tar de teste");
  await expect(call(h, "wsl", "distro export", ["Ubuntu", archive])).rejects.toMatchObject({ code: 3 });
  await expect(call(h, "wsl", "distro import", ["Ubuntu", archive], { dir: folder })).rejects.toMatchObject({ code: 3 });
  mkdirSync(h.localPath(folder)); const existing = join(h.localPath(folder), "externo"); writeFileSync(existing, "manter");
  await expect(call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).rejects.toMatchObject({ code: 3 });
  expect(readFileSync(existing, "utf8")).toBe("manter"); rmSync(existing);
  expect((await call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).data).toMatchObject({ name: "Nova" });
  expect((await call(h, "wsl", "distro import", ["Nova", archive], { dir: folder })).data).toMatchObject({ name: "Nova" });
  await expect(call(h, "wsl", "distro export", ["Ubuntu", String.raw`C:\CON.tar`])).rejects.toMatchObject({ code: 2 });
});

test("QEMU prepara a Remote por SSH com identidade fixada e desliga somente a VM indicada", async () => {
  const { h, processes } = qemuHost();
  const original = h.run, ssh: string[][] = [];
  h.run = async (argv, options) => {
    if (argv[0] !== "ssh") return original(argv, options);
    ssh.push(argv);
    if (argv.includes("id")) return ok("0");
    if (argv.includes("uname")) return ok("x86_64");
    if (argv.includes("cat")) return ok("ID=debian\nVERSION_ID=13");
    if (argv.includes("--version")) return ok(manifest.version);
    return ok();
  };
  const vm = (await call(h, "qemu", "vm create", ["dev"])).data as { uuid: string };
  await call(h, "qemu", "vm eject", ["dev"]); await call(h, "qemu", "vm start", ["dev"]);
  await expect(call(h, "qemu", "vm provision", ["dev"], { user: "dev" })).rejects.toMatchObject({ code: 4 });
  const key = (fill: number) => "ssh-ed25519 " + Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from("ssh-ed25519"), Buffer.from([0, 0, 0, 32]), Buffer.alloc(32, fill)]).toString("base64");
  expect((await call(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": key(1) })).data).toMatchObject({ phase: "provisioned", remote: { user: "dev" } });
  expect(ssh.every(a => a.includes("StrictHostKeyChecking=yes") && a.includes("HostKeyAlias=setupvibe-" + vm.uuid) && a.includes("dev@127.0.0.1"))).toBe(true);
  await expect(call(h, "qemu", "vm provision", ["dev"], { user: "dev", "host-key": key(2) })).rejects.toMatchObject({ code: 4 });
  h.powerdown = async (path, uuid) => { expect(uuid).toBe(vm.uuid); expect(path).toBe(join(h.root, "qemu", "vms", "dev", "qmp.sock")); };
  await expect(call(h, "qemu", "vm stop", ["dev"])).rejects.toMatchObject({ code: 10 });
  h.powerdown = async () => { processes.clear(); };
  expect((await call(h, "qemu", "vm stop", ["dev"])).data).toMatchObject({ state: "stopped" });
});

test.skipIf(process.platform !== "linux" || !Bun.which("qemu-system-x86_64") || !Bun.which("qemu-img"))("QEMU e qcow2 reais em TCG no teste isolado de processo e porta", async () => {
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
