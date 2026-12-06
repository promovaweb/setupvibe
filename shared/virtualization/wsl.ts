/**
 * WSL 2 administration for the Windows user and Remote preparation inside
 * the chosen Debian distribution.
 *
 * Every write builds a plan first. `--dry-run` returns that plan without
 * taking the lock, writing a receipt or waking a distribution; the execution
 * follows the same plan under the exclusive lock.
 */
import { existsSync, linkSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, win32 } from "node:path";
import { z } from "zod";
import type { Options } from "../core/cli/registry.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { parseOsRelease } from "../system/detect.ts";
import { publicKey, validateRemoteName } from "../init/remote-account.ts";
import { atomicFile, checked, directory, exclusive, preview, requireSystem, type PlanStep, type VirtualHost } from "./host.ts";
import { guestPlan, provisionGuest, requireDebian, type GuestExec } from "./guest.ts";

const ps = ["powershell.exe", "-NoLogo", "-NoProfile", "-NonInteractive", "-Command"];
const prelude = "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); ";
// The registry also lists imported distributions. Reading it does not start a guest.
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
type HostInfo = z.infer<typeof infoSchema>;
const wsl = "wsl.exe";
const fold = (s: string) => s.toLowerCase();
const WSL_FEATURES = ["VirtualMachinePlatform", "Microsoft-Windows-Subsystem-Linux"];
const dismArgv = (feature: string) => ["dism.exe", "/Online", "/Enable-Feature", "/FeatureName:" + feature, "/All", "/NoRestart"];
const installArgv = (name: string) => [wsl, "--install", "--distribution", "Debian", "--no-launch", ...(fold(name) !== "debian" ? ["--name", name] : [])];

/** Reads the Windows host and refuses Windows Server with UNSUPPORTED_SYSTEM (11). */
async function windowsInfo(h: VirtualHost) {
  const info = infoSchema.parse(JSON.parse(await checked(h, [...ps, hostInfo])));
  if (!info.client) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Pick a Windows client host.");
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
  if (!s || !/^[\p{L}\p{N}][\p{L}\p{N}_. -]{0,127}$/u.test(s) || s.trim() !== s) throw error.usage("Give the WSL distribution name.");
  return s;
}
function windowsPath(value?: string) {
  if (!value || !/^[a-z]:[\\/]/i.test(value) || /[\x00-\x1f"*?<>|:]/.test(value.slice(2)) ||
      value.slice(3).split(/[\\/]/).some(part => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part) || /[. ]$/.test(part))) {
    throw error.usage("Give an absolute path on a Windows drive.");
  }
  return win32.normalize(value);
}
function guest(h: VirtualHost, name: string, timeout?: number): GuestExec {
  return argv => h.run([wsl, "--distribution", name, "--user", "root", "--exec", ...argv], { timeout });
}
/** Inspects a running distribution. A stopped one is reported as is and never woken up. */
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

/** Plan of `distro install`: adopt the registered instance by name or install Debian under that name. */
async function planInstall(h: VirtualHost, name: string) {
  const row = (await registered(h)).find(r => fold(r.name) === fold(name));
  if (row && row.version !== 2) throw error.config("The distribution must use WSL 2.", { name: row.name, version: row.version });
  const steps: PlanStep[] = row
    ? [{ id: "adopt", description: "Adopt the registered distribution " + row.name }]
    : [{ id: "install", description: "Install Debian as " + name, argv: installArgv(name) }];
  steps.push({ id: "debian", description: "Check that the distribution runs Debian 12 or 13 and record the receipt" });
  return { row, steps };
}
async function installDebian(h: VirtualHost, name: string) {
  let { row } = await planInstall(h, name);
  const adopted = Boolean(row);
  if (!row) {
    const r = await h.run(installArgv(name));
    if (r.code === 3010) throw rebootRequired();
    if (r.code) throw error.config("Debian installation failed.", { diagnostic: r.stderr || r.stdout });
    row = (await registered(h)).find(r => fold(r.name) === fold(name));
    if (!row) throw new AppError(ExitCode.PARTIAL, "Finish the first start of the distribution in Windows and run init again.", { name });
    if (row.version !== 2) throw error.config("The distribution must use WSL 2.", { name: row.name, version: row.version });
  }
  const distroVersion = await requireDebian(guest(h, row.name));
  const current = view(h, row, await running(h));
  save(h, row, { ...current.receipt, distro: "debian", distroVersion });
  return { ...view(h, row, await running(h)), adopted };
}
function rebootRequired() { return new AppError(ExitCode.REBOOT_PENDING, "Restart Windows, sign in as the same user and run setupvibe wsl init again."); }

/** Plan of `init`: Windows features, the WSL 2 backend and the Debian distribution. */
async function planInit(h: VirtualHost, info: HostInfo, installed: boolean, name: string) {
  if (info.firmware === false && info.hypervisor === false) throw error.config("Enable virtualization in the firmware.");
  const steps: PlanStep[] = [];
  if (!installed) {
    if (!h.which("dism.exe")) throw error.notFound("Install the Windows WSL component.");
    for (const feature of WSL_FEATURES) steps.push({ id: "feature", description: "Enable the Windows feature " + feature, argv: dismArgv(feature) });
    steps.push({ id: "backend", description: "Enable the WSL backend", argv: [wsl, "--install", "--no-distribution"] });
  } else if ((await h.run([wsl, "--status"])).code) {
    steps.push({ id: "backend", description: "Enable the WSL backend", argv: [wsl, "--install", "--no-distribution"] });
  }
  steps.push({ id: "default", description: "Make WSL 2 the default version", argv: [wsl, "--set-default-version", "2"] });
  if (installed) steps.push(...(await planInstall(h, name)).steps);
  else steps.push({ id: "install", description: "Create or adopt the distribution " + name, argv: installArgv(name) });
  return steps;
}

/** Plan of `distro provision`: WSL 2, personal login, SSH key and the guest steps. */
function planProvision(row: Registration, opt: Options) {
  if (row.version !== 2) throw error.config("Pick a WSL 2 distribution.");
  const user = String(opt.user ?? ""); validateRemoteName(user);
  const key = publicKey(opt["ssh-key"] as string | undefined);
  const extra = key ? ["--ssh-key", key] : [];
  if (opt.nopasswd) extra.push("--nopasswd");
  return { user, extra, steps: guestPlan(user, extra) };
}

/** Plan of `distro import`: a new name, an export file and an empty target folder. */
function planImport(h: VirtualHost, name: string, row: Registration | undefined, current: ReturnType<typeof view> | undefined, args: string[], opt: Options) {
  const file = windowsPath(args[1]), dir = windowsPath(String(opt.dir ?? ""));
  if (row) {
    const imported = current?.receipt?.imported;
    if (imported && fold(imported.file) === fold(file) && fold(imported.directory) === fold(dir)) {
      const st = lstatSync(h.localPath(file));
      if (st.isFile() && st.size === imported.size && st.mtimeMs === imported.mtimeMs) return { file, dir, done: true as const, steps: [] as PlanStep[] };
    }
    throw error.config("The name already belongs to a distribution.", { name });
  }
  const st = lstatSync(h.localPath(file));
  if (!st.isFile()) throw error.usage("Give an export file.");
  if (existsSync(h.localPath(dir)) && (!lstatSync(h.localPath(dir)).isDirectory() || readdirSync(h.localPath(dir)).length)) throw error.config("Pick an empty import folder.");
  const argv = [wsl, "--import", name, dir, file, "--version", "2"];
  return { file, dir, st, done: false as const, argv, steps: [{ id: "import", description: "Import " + file + " as " + name + " into " + dir, argv }] };
}

/** Plan of `distro remove`: the exact registered name confirms that the data will be erased. */
function planRemove(row: Registration, opt: Options) {
  const target = row.name;
  if (opt.confirm !== target) throw error.usage("Unregister erases the data. Export the distribution and confirm with --confirm NAME.", { name: target });
  return [{ id: "unregister", description: "Unregister " + target + " and erase its virtual disk", argv: [wsl, "--unregister", target] },
    { id: "receipt", description: "Delete the SetupVibe receipt of " + target }];
}

/** The online catalog has a localized header followed by tabular rows. */
export function onlineDistros(raw: string) {
  const lines = raw.split(/\r?\n/);
  const debian = lines.findIndex(l => /^\s*Debian\s{2,}\S/i.test(l));
  if (debian < 0) throw error.config("Unexpected format in the WSL online catalog.");
  const item = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s{2,}(.+?)\s*$/;
  let start = debian;
  while (start > 0 && item.test(lines[start - 1]!)) start--;
  // The first tabular line before the data is the wsl.exe header.
  if (start < debian && /NAME|NOM|NOME|名称|NOMBRE|NAMEN/i.test(lines[start]!)) start++;
  return lines.slice(start).map(line => item.exec(line)).filter(m => m !== null).map(m => ({ name: m[1]!, description: m[2]! }));
}

/** Writes that accept `--dry-run`. */
export const WSL_DRY_RUN_ACTIONS = ["init", "distro install", "distro provision", "distro import", "distro remove"] as const;

/** Entry point of every WSL command. `interactive=false` for MCP and `--json`. */
export async function wslAction(h: VirtualHost, action: string, args: string[], opt: Options, interactive: boolean) {
  requireSystem(h, "windows");
  const info = await windowsInfo(h);
  const installed = h.which(wsl);
  const dry = opt["dry-run"] === true;
  if (action === "doctor") {
    const status = installed ? await h.run([wsl, "--status"]) : null;
    const version = installed ? await h.run([wsl, "--version"]) : null;
    return { ...info, installed, ready: status?.code === 0 && !info.reboot && Boolean(info.firmware || info.hypervisor), status: status?.stdout.trim(), version: version?.stdout.trim() };
  }
  if (info.reboot && action === "init") throw rebootRequired();
  if (!installed && action !== "init") throw error.notFound("Install the Windows WSL component and run setupvibe wsl init again.");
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
  if (dry) {
    if (action === "init") return preview("wsl", action, name, await planInit(h, info, installed, name), { system: info, installed });
    if (action === "distro install") return preview("wsl", action, name, (await planInstall(h, name)).steps);
    const row = (await registered(h)).find(x => fold(x.name) === fold(name));
    const current = row ? view(h, row, await running(h)) : undefined;
    if (action === "distro import") return preview("wsl", action, name, planImport(h, name, row, current, args, opt).steps, { current: current ?? null });
    if (!row) throw error.notFound("WSL distribution not found.", { name });
    if (action === "distro provision") return preview("wsl", action, row.name, planProvision(row, opt).steps, { current });
    if (action === "distro remove") return preview("wsl", action, row.name, planRemove(row, opt), { current });
    throw error.usage("This action has no dry run.");
  }
  const operate = async () => {
    if (action === "init") {
      await planInit(h, info, installed, name);
      if (!installed) {
        let restart = false;
        for (const feature of WSL_FEATURES) {
          const r = await h.run(dismArgv(feature));
          if (r.code === 3010) restart = true;
          else if (r.code === 740 || r.code === 5) throw error.permission("Open an elevated PowerShell as the same user and run init again.");
          else if (r.code) throw error.config("Could not enable the Windows feature.", { feature, exit: r.code });
        }
        if (restart || (await windowsInfo(h)).reboot) throw rebootRequired();
        if (!h.which(wsl)) throw new AppError(ExitCode.PARTIAL, "Finish the WSL installation in Windows and run init again.");
      }
      if ((await h.run([wsl, "--status"])).code) {
        const backend = await h.run([wsl, "--install", "--no-distribution"]);
        if (backend.code === 3010 || (await windowsInfo(h)).reboot) throw rebootRequired();
        if (backend.code) throw error.config("Could not enable WSL. Check elevation on the host.", { diagnostic: backend.stderr || backend.stdout });
      }
      await checked(h, [wsl, "--set-default-version", "2"]);
      return installDebian(h, name);
    }
    if (action === "distro install") return installDebian(h, name);
    const rows = await registered(h);
    const row = rows.find(x => fold(x.name) === fold(name));
    if (action === "distro import") {
      const current = row ? view(h, row, await running(h)) : undefined;
      const plan = planImport(h, name, row, current, args, opt);
      if (plan.done) return current!;
      await checked(h, plan.argv);
      const imported = (await registered(h)).find(x => fold(x.name) === fold(name));
      if (!imported) throw error.config("The WSL registration is missing after the import.");
      save(h, imported, { imported: { file: plan.file, directory: plan.dir, size: plan.st.size, mtimeMs: plan.st.mtimeMs } });
      return view(h, imported, await running(h));
    }
    if (!row) throw error.notFound("WSL distribution not found.", { name });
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
        if (!interactive) throw error.noTty("Open the WSL shell in an interactive terminal.");
        await checked(h, [wsl, "--distribution", target], { tty: true }); break;
      case "distro provision": {
        const plan = planProvision(row, opt);
        const receipt = await provisionGuest(exec, plan.user, plan.extra);
        save(h, row, { ...current.receipt, ...receipt, distro: "debian" });
        break;
      }
      case "distro export": {
        const file = windowsPath(args[1]);
        if (existsSync(h.localPath(file))) throw error.config("The target file already exists.");
        const stage = mkdtempSync(join(dirname(h.localPath(file)), ".setupvibe-export-"));
        const tmp = join(stage, "export.tar");
        try {
          await checked(h, [wsl, "--export", target, tmp]);
          const stat = lstatSync(tmp);
          if (!stat.isFile() || !stat.size) throw error.config("WSL produced an empty export.");
          // A hard link publishes the complete file at once and fails if the target appeared meanwhile.
          linkSync(tmp, h.localPath(file));
        }
        finally { rmSync(stage, { recursive: true, force: true }); }
        return { name: target, file };
      }
      case "distro remove":
        planRemove(row, opt);
        await checked(h, [wsl, "--unregister", target]);
        if ((await registered(h)).some(x => x.id === row.id)) throw error.config("The WSL registration still exists.");
        rmSync(receiptPath(h, row), { force: true });
        return { name: target, removed: true };
      default: throw error.usage("Unknown WSL operation.");
    }
    const after = view(h, row, await running(h));
    if ((action === "distro start" && after.state !== "running") || (action === "distro stop" && after.state !== "stopped")) throw error.config("The observed state does not match the operation.", after);
    return after;
  };
  return ["distro status", "distro shell"].includes(action) ? operate() : exclusive(join(h.root, "wsl"), operate);
}
