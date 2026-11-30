/** Administração das inscrições WSL do usuário Windows e preparo da Remote no Debian selecionado. */
import { existsSync, linkSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, win32 } from "node:path";
import { z } from "zod";
import type { Options } from "../core/cli/registry.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { parseOsRelease } from "../system/detect.ts";
import { publicKey, validateRemoteName } from "../init/remote-account.ts";
import { atomicFile, checked, directory, exclusive, requireSystem, type VirtualHost } from "./host.ts";
import { provisionGuest, requireDebian, type GuestExec } from "./guest.ts";

const ps = ["powershell.exe", "-NoLogo", "-NoProfile", "-NonInteractive", "-Command"];
const prelude = "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); ";
// O registro identifica inclusive distribuições importadas. Consultá-lo não inicia o convidado.
const registrations = prelude + String.raw`
$p='HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss'
$rows=@(if(Test-Path $p){foreach($k in Get-ChildItem $p){$v=Get-ItemProperty $k.PSPath
if($null -ne $v.DistributionName){[pscustomobject]@{id=$k.PSChildName;name=$v.DistributionName;version=$v.Version;defaultUid=$v.DefaultUid}}}})
ConvertTo-Json -InputObject $rows -Compress`;
const hostInfo = prelude + String.raw`
$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1
$sys=Get-CimInstance Win32_ComputerSystem
$os=Get-CimInstance Win32_OperatingSystem
[pscustomobject]@{client=($os.ProductType -eq 1);firmware=$cpu.VirtualizationFirmwareEnabled;hypervisor=$sys.HypervisorPresent;reboot=((Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired'))}|ConvertTo-Json -Compress`;
const rowSchema = z.object({ id: z.string().regex(/^\{[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\}$/i),
  name: z.string().min(1), version: z.number().int(), defaultUid: z.number().int().nullable() });
const infoSchema = z.object({ client: z.boolean(), firmware: z.boolean().nullable(), hypervisor: z.boolean().nullable(), reboot: z.boolean() });
type Registration = z.infer<typeof rowSchema>;
const wsl = "wsl.exe";
const fold = (s: string) => s.toLowerCase();

async function windowsInfo(h: VirtualHost) {
  const info = infoSchema.parse(JSON.parse(await checked(h, [...ps, hostInfo])));
  if (!info.client) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Selecione um host Windows cliente.");
  return info;
}
async function registered(h: VirtualHost) {
  return z.array(rowSchema).parse(JSON.parse(await checked(h, [...ps, registrations])));
}
async function running(h: VirtualHost) {
  const output = await checked(h, [wsl, "--list", "--running", "--quiet"]);
  return new Set(output.split(/\r?\n/).map(s => fold(s.trim())));
}
function receiptPath(h: VirtualHost, row: Registration) { return join(h.root, "wsl", row.id + ".json"); }
function view(h: VirtualHost, row: Registration, active: Set<string>) {
  const path = receiptPath(h, row);
  const receipt = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  const isRunning = active.has(fold(row.name));
  return { ...row, state: isRunning ? "running" : "stopped", nextAction: isRunning ? "distro status" : "distro start", receipt,
    distro: receipt?.distro ?? null, user: receipt?.user ?? null, remote: receipt?.version ?? null };
}
function save(h: VirtualHost, row: Registration, data: object) {
  directory(join(h.root, "wsl"));
  atomicFile(receiptPath(h, row), JSON.stringify(data));
}
function distroName(s?: string) {
  if (!s || !/^[\p{L}\p{N}][\p{L}\p{N}_. -]{0,127}$/u.test(s) || s.trim() !== s) throw error.usage("Informe o nome da distribuição WSL.");
  return s;
}
function windowsPath(value?: string) {
  if (!value || !/^[a-z]:[\\/]/i.test(value) || /[\x00-\x1f"*?<>|:]/.test(value.slice(2)) ||
      value.slice(3).split(/[\\/]/).some(part => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part) || /[. ]$/.test(part))) {
    throw error.usage("Informe um caminho absoluto em uma unidade Windows.");
  }
  return win32.normalize(value);
}
function guest(h: VirtualHost, name: string, timeout?: number): GuestExec {
  return argv => h.run([wsl, "--distribution", name, "--user", "root", "--exec", ...argv], { timeout });
}
async function describe(h: VirtualHost, row: Registration, current: ReturnType<typeof view>) {
  const target = row.name, exec = guest(h, target, 5000);
  if (current.state !== "running") return { ...current, inspected: false };
  const [login, init, os, binary, network, services] = await Promise.all([
    h.run([wsl, "-d", target, "--exec", "id", "-un"], { timeout: 5000 }), exec(["cat", "/proc/1/comm"]),
    exec(["cat", "/etc/os-release"]), exec(["/usr/local/bin/setupvibe", "--version"]),
    exec(["wslinfo", "--networking-mode"]), exec(["systemctl", "is-system-running"])]);
  return { ...current, inspected: true, distro: os.code ? null : parseOsRelease(os.stdout).ID,
    networkMode: network.code ? null : network.stdout.trim(), systemd: services.stdout.trim() || null,
    defaultUser: login.code ? null : login.stdout.trim(), init: init.code ? null : init.stdout.trim(),
    osRelease: os.code ? null : os.stdout.trim(), remote: binary.code ? null : binary.stdout.trim() };
}

async function installDebian(h: VirtualHost, name: string) {
  const rows = await registered(h);
  let row = rows.find(r => fold(r.name) === fold(name));
  const adopted = Boolean(row);
  if (!row) {
    const argv = [wsl, "--install", "--distribution", "Debian", "--no-launch"];
    if (fold(name) !== "debian") argv.push("--name", name);
    const r = await h.run(argv);
    if (r.code === 3010) throw rebootRequired();
    if (r.code) throw error.config("Falha na instalação de Debian.", { diagnostic: r.stderr || r.stdout });
    row = (await registered(h)).find(r => fold(r.name) === fold(name));
    if (!row) throw new AppError(ExitCode.PARTIAL, "Conclua o primeiro início da distribuição no Windows e retome o init.", { name });
  }
  if (row.version !== 2) throw error.config("A distribuição precisa usar WSL 2.", { name: row.name, version: row.version });
  const distroVersion = await requireDebian(guest(h, row.name));
  const current = view(h, row, await running(h));
  save(h, row, { ...current.receipt, distro: "debian", distroVersion });
  return { ...view(h, row, await running(h)), adopted };
}
function rebootRequired() { return new AppError(ExitCode.REBOOT_PENDING, "Reinicie o Windows, entre com o mesmo usuário e retome setupvibe wsl init."); }

/** O catálogo online possui um cabeçalho localizado seguido por linhas tabulares. */
export function onlineDistros(raw: string) {
  const lines = raw.split(/\r?\n/);
  const debian = lines.findIndex(l => /^\s*Debian\s{2,}\S/i.test(l));
  if (debian < 0) throw error.config("Formato inesperado no catálogo online do WSL.");
  const item = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s{2,}(.+?)\s*$/;
  let start = debian;
  while (start > 0 && item.test(lines[start - 1]!)) start--;
  // A primeira linha tabular antes dos dados é o cabeçalho do wsl.exe.
  if (start < debian && /NAME|NOM|NOME|名称|NOMBRE|NAMEN/i.test(lines[start]!)) start++;
  return lines.slice(start).map(line => item.exec(line)).filter(m => m !== null).map(m => ({ name: m[1]!, description: m[2]! }));
}

export async function wslAction(h: VirtualHost, action: string, args: string[], opt: Options, interactive: boolean) {
  requireSystem(h, "windows");
  const info = await windowsInfo(h);
  const installed = h.which(wsl);
  if (action === "doctor") {
    const status = installed ? await h.run([wsl, "--status"]) : null;
    const version = installed ? await h.run([wsl, "--version"]) : null;
    return { ...info, installed, ready: status?.code === 0 && !info.reboot && Boolean(info.firmware || info.hypervisor), status: status?.stdout.trim(), version: version?.stdout.trim() };
  }
  if (info.reboot && action === "init") throw rebootRequired();
  if (!installed && action !== "init") throw error.notFound("Instale o componente WSL no Windows e retome setupvibe wsl init.");
  if (action === "distro list") {
    if (opt.available) return { items: onlineDistros(await checked(h, [wsl, "--list", "--online"])), source: "online" };
    const rows = await registered(h);
    const active = rows.length ? await running(h) : new Set<string>();
    const items = [];
    for (const row of rows) {
      const current = view(h, row, active);
      items.push(await describe(h, row, current));
    }
    return { items, source: "installed" };
  }
  const name = distroName(args[0] ?? (action === "init" ? "Debian" : undefined));
  const operate = async () => {
    if (action === "init") {
      if (info.firmware === false && info.hypervisor === false) throw error.config("Habilite a virtualização no firmware.");
      if (!installed) {
        if (!h.which("dism.exe")) throw error.notFound("Instale o componente WSL do Windows.");
        let restart = false;
        for (const feature of ["VirtualMachinePlatform", "Microsoft-Windows-Subsystem-Linux"]) {
          const r = await h.run(["dism.exe", "/Online", "/Enable-Feature", "/FeatureName:" + feature, "/All", "/NoRestart"]);
          if (r.code === 3010) restart = true;
          else if (r.code === 740 || r.code === 5) throw error.permission("Abra o PowerShell elevado como o mesmo usuário e retome o init.");
          else if (r.code) throw error.config("Falha ao habilitar o recurso Windows.", { feature, exit: r.code });
        }
        if (restart || (await windowsInfo(h)).reboot) throw rebootRequired();
        if (!h.which(wsl)) throw new AppError(ExitCode.PARTIAL, "Conclua a instalação do WSL pelo Windows e retome o init.");
      }
      if ((await h.run([wsl, "--status"])).code) {
        const installed = await h.run([wsl, "--install", "--no-distribution"]);
        if (installed.code === 3010 || (await windowsInfo(h)).reboot) throw rebootRequired();
        if (installed.code) throw error.config("Falha na habilitação do WSL. Confira a elevação no host.", { diagnostic: installed.stderr || installed.stdout });
      }
      await checked(h, [wsl, "--set-default-version", "2"]);
      return installDebian(h, name);
    }
    if (action === "distro install") return installDebian(h, name);
    const rows = await registered(h);
    const row = rows.find(x => fold(x.name) === fold(name));
    if (action === "distro import") {
      const file = windowsPath(args[1]), dir = windowsPath(String(opt.dir ?? ""));
      if (row) {
        const current = view(h, row, await running(h));
        const imported = current.receipt?.imported;
        if (imported && fold(imported.file) === fold(file) && fold(imported.directory) === fold(dir)) {
          const st = lstatSync(h.localPath(file));
          if (st.isFile() && st.size === imported.size && st.mtimeMs === imported.mtimeMs) return current;
        }
        throw error.config("O nome já pertence a uma distribuição.", { name });
      }
      const st = lstatSync(h.localPath(file));
      if (!st.isFile()) throw error.usage("Informe um arquivo de exportação.");
      if (existsSync(h.localPath(dir)) && (!lstatSync(h.localPath(dir)).isDirectory() || readdirSync(h.localPath(dir)).length)) throw error.config("Escolha uma pasta de importação vazia.");
      await checked(h, [wsl, "--import", name, dir, file, "--version", "2"]);
      const imported = (await registered(h)).find(x => fold(x.name) === fold(name));
      if (!imported) throw error.config("Inscrição WSL ausente após importação.");
      save(h, imported, { imported: { file, directory: dir, size: st.size, mtimeMs: st.mtimeMs } });
      return view(h, imported, await running(h));
    }
    if (!row) throw error.notFound("Distribuição WSL ausente.", { name });
    const current = view(h, row, await running(h));
    const target = row.name, exec = guest(h, target);
    switch (action) {
      case "distro status": return describe(h, row, current);
      case "distro start":
        if (current.state === "stopped") {
          h.background([wsl, "-d", target, "--user", "root", "--exec", "/bin/sleep", "infinity"]);
          for (let i = 0; i < 100; i++) { if ((await running(h)).has(fold(target))) break; await h.wait(300); }
        }
        break;
      case "distro stop":
        if (current.state === "running") {
          await checked(h, [wsl, "--terminate", target]);
          for (let i = 0; i < 30 && (await running(h)).has(fold(target)); i++) await h.wait(200);
        }
        break;
      case "distro shell":
        if (!interactive) throw error.noTty("Abra o shell WSL em um terminal interativo.");
        await checked(h, [wsl, "--distribution", target], { tty: true }); break;
      case "distro provision": {
        if (row.version !== 2) throw error.config("Selecione uma distribuição WSL 2.");
        const user = String(opt.user ?? ""); validateRemoteName(user);
        const key = publicKey(opt["ssh-key"] as string | undefined);
        const extra = key ? ["--ssh-key", key] : [];
        if (opt.nopasswd) extra.push("--nopasswd");
        const receipt = await provisionGuest(exec, user, extra);
        save(h, row, { ...current.receipt, ...receipt, distro: "debian" });
        break;
      }
      case "distro export": {
        const file = windowsPath(args[1]);
        if (existsSync(h.localPath(file))) throw error.config("O arquivo de destino já existe.");
        const stage = mkdtempSync(join(dirname(h.localPath(file)), ".setupvibe-export-"));
        const tmp = join(stage, "export.tar");
        try {
          await checked(h, [wsl, "--export", target, tmp]);
          const stat = lstatSync(tmp);
          if (!stat.isFile() || !stat.size) throw error.config("O WSL produziu uma exportação vazia.");
          linkSync(tmp, h.localPath(file));
        }
        finally { rmSync(stage, { recursive: true, force: true }); }
        return { name: target, file };
      }
      case "distro remove":
        if (opt.confirm !== target) throw error.usage("Unregister apaga os dados. Exporte a distribuição e confirme com --confirm NOME.", { name: target });
        await checked(h, [wsl, "--unregister", target]);
        if ((await registered(h)).some(x => x.id === row.id)) throw error.config("A inscrição WSL ainda existe.");
        rmSync(receiptPath(h, row), { force: true });
        return { name: target, removed: true };
      default: throw error.usage("Operação WSL desconhecida.");
    }
    const after = view(h, row, await running(h));
    if ((action === "distro start" && after.state !== "running") || (action === "distro stop" && after.state !== "stopped")) throw error.config("O estado observado diverge da operação.", after);
    return after;
  };
  return ["distro status", "distro shell"].includes(action) ? operate() : exclusive(join(h.root, "wsl"), operate);
}
