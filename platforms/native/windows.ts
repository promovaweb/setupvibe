/**
 * Units of the Windows native kit (spec 0023, batch 5).
 *
 * Git, Node.js LTS and Tailscale come from WinGet, or from Chocolatey when
 * WinGet is missing; a package already registered in Chocolatey is never
 * installed again by WinGet. OpenSSH comes from the `OpenSSH.Client` Windows
 * capability. TypeScript and the optional Promovaweb CLIs come from the npm
 * of the session, called through `node npm-cli.js` so that `cmd.exe` never
 * reinterprets the arguments.
 *
 * Every operation that needs administrator rights demands
 * `--allow-elevation`. WinGet may raise its own UAC prompt in an interactive
 * session; the other providers require an elevated PowerShell of the same
 * user.
 */
import { dirname, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { toolCatalog } from "../../shared/ecosystem/catalog.ts";
import { AppError, error } from "../../shared/core/app/errors.ts";
import type { Context, Result } from "../../shared/core/cli/registry.ts";
import { defaultReviosDeps, REVIOS_ID, reviosDownloadAndOpen, reviosPlan, type ReviosDeps } from "../../shared/windows/revios.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { verifyOutputMatches } from "../../shared/install/methods.ts";
import { windowsPackages } from "./catalog.ts";
import { checked, networkUnit, probe, type Host, type Observation, type Unit } from "./host.ts";

/** Script that exits with 0 only in an elevated session. */
export const ELEVATION_SCRIPT = "if (([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { exit 0 }; exit 1";
/** Script that adds the OpenSSH client capability; exit code 20 asks for a restart. */
export const OPENSSH_SCRIPT = "$ErrorActionPreference='Stop'; $r = Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0; if ($r.RestartNeeded) { exit 20 }";
/** Runs the executable named in an environment variable, so its path is never parsed as PowerShell code. */
export const VERSION_SCRIPT = (variable: string) => `& $env:${variable} --version; exit $LASTEXITCODE`;

function powershell(host: Host): string {
  const path = host.which("powershell.exe") ?? host.which("pwsh.exe");
  if (!path) throw new AppError(ExitCode.NOT_FOUND, "Install PowerShell and open the terminal again.");
  return path;
}

function shellArgs(host: Host, script: string) {
  return [powershell(host), "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script];
}

async function authorize(host: Host, operation: string, permitsUac = false) {
  const resume = `To ${operation}, run the setup with --allow-elevation in an elevated PowerShell of the same user.`;
  if (!host.elevation) throw new AppError(ExitCode.SUDO_PASSWORD, resume);
  if (permitsUac && host.interactive) return;
  const r = await host.runner.exec({ argv: shellArgs(host, ELEVATION_SCRIPT) });
  if (r.code) throw new AppError(ExitCode.SUDO_PASSWORD, resume);
}

async function installPackage(host: Host, id: keyof typeof windowsPackages) {
  const [pkg, chocolatey] = windowsPackages[id];
  const winget = host.which("winget.exe");
  const choco = host.which("choco.exe");
  // A registered package whose binary is gone must be repaired by the same provider.
  if (choco) {
    const found = await host.runner.exec({ argv: [choco, "list", "--exact", chocolatey, "--limit-output"] });
    if (!found.code && found.stdout.split(/\r?\n/).some((line) => line.toLowerCase().startsWith(chocolatey + "|"))) {
      throw new Error(`Chocolatey already registers ${chocolatey}. Check the PATH or repair the package.`);
    }
  }
  if (winget) {
    await authorize(host, `install ${pkg}`, true);
    await checked(host, [winget, "install", "--exact", "--id", pkg, "--source", "winget", "--silent", "--disable-interactivity",
      "--accept-package-agreements", "--accept-source-agreements"]);
  } else if (choco) {
    await authorize(host, `install ${chocolatey}`);
    await checked(host, [choco, "install", chocolatey, "--yes", "--no-progress"]);
  } else throw new Error("Install App Installer (WinGet) or Chocolatey and open the terminal again.");
  host.refresh();
}

/** The JavaScript entry of npm or npx next to the `.cmd` shim of Node.js. */
export function npmCli(host: Host, name: "npm" | "npx"): string | undefined {
  const shim = host.which(name + ".cmd");
  return shim ? join(dirname(shim), "node_modules", "npm", "bin", name + "-cli.js") : undefined;
}

async function nodeKit(host: Host): Promise<Observation> {
  const result = await probe(host, "node");
  if (!result.ok) return result;
  const lts = await host.runner.exec({ argv: [result.path!, "-p", "process.release.lts || ''"], timeoutMs: 10000 });
  if (lts.code || !lts.stdout.trim()) return { ...result, ok: false, detail: "Select Node.js LTS in the existing installation." };
  for (const name of ["npm", "npx"] as const) {
    const script = npmCli(host, name);
    const r = script && await host.runner.exec({ argv: [result.path!, script, "--version"], timeoutMs: 10000 });
    if (!r || r.code) return { ...result, ok: false, detail: `Repair ${name} in the existing Node.js installation.` };
  }
  return result;
}

/** The six units of the kit plus the Tailscale session, in dependency order. */
export function windowsUnits(host: Host): Unit[] {
  const ts = host.inventory.items.find((item) => item.id === "typescript");
  if (!ts || !/^\d+\.\d+\.\d+$/.test(ts.version)) throw new Error("TypeScript version missing from the catalog.");
  const pkg = (id: keyof typeof windowsPackages, inspect = () => probe(host, id, id === "tailscale" ? ["version"] : ["--version"])): Unit => ({
    id, inspect, remedy: `Install or repair ${id} with WinGet or Chocolatey.`, repair: () => installPackage(host, id),
  });
  const ssh: Unit = {
    id: "openssh-client", requires: ["powershell"], remedy: "Add the OpenSSH.Client Windows capability.",
    async inspect() {
      const cli = await probe(host, "ssh", ["-V"]);
      if (cli.ok && !host.which("ssh-keygen")) return { ok: false, detail: "ssh-keygen missing." };
      return cli;
    },
    async repair() {
      await authorize(host, "add the OpenSSH client");
      const r = await host.runner.exec({ argv: shellArgs(host, OPENSSH_SCRIPT) });
      if (r.code === 20) throw new AppError(ExitCode.REBOOT_PENDING, "Restart Windows and run the setup again as the same user.");
      if (r.code) throw new Error(r.stderr || "Failed to add OpenSSH.Client.");
      host.refresh();
    },
  };
  const typescript: Unit = {
    id: "typescript", requires: ["node"], remedy: `Install typescript@${ts.version} with the npm of the session or check the existing version.`,
    async inspect() {
      const path = host.which("tsc.cmd");
      if (!path) return { ok: false, detail: "TypeScript compiler missing." };
      const r = await host.runner.exec({ argv: shellArgs(host, VERSION_SCRIPT("SETUPVIBE_TSC")), env: { SETUPVIBE_TSC: path } });
      return { ok: !r.code && verifyOutputMatches(ts, r.stdout), path, detail: r.stdout.trim() || r.stderr.trim() };
    },
    async repair() {
      const npm = npmCli(host, "npm");
      if (!npm) throw new Error("Check the npm installed with Node.js.");
      await checked(host, [host.which("node")!, npm, "install", "--global", "--ignore-scripts", `typescript@${ts.version}`]);
      host.refresh();
    },
  };
  return [
    { id: "powershell", remedy: "Open Windows PowerShell or install PowerShell 7.",
      inspect: () => probe(host, powershell(host), ["-NoProfile", "-NonInteractive", "-Command", "$PSVersionTable.PSVersion.ToString()"]) },
    ssh, pkg("git"), pkg("node", () => nodeKit(host)), typescript, pkg("tailscale"), networkUnit(host),
  ];
}

/** Finds the asset the launcher already downloaded, so `check` never starts its first download. */
function cachedBinary(host: Host, id: string, version: string): string {
  const key = id.toUpperCase();
  const name = `${id}-windows-x64.exe`;
  if (id === "specsfy") {
    const cache = host.env.SPECSFY_CACHE_DIR || join(host.env.LOCALAPPDATA || join(host.home, "AppData", "Local"), id, "cache");
    return host.env.SPECSFY_BINARY || join(cache, "v" + version, name);
  }
  const cache = host.env[key + "_BINARY_DIR"] || join(host.home, "." + id, "bin", "v" + version);
  return host.env[key + "_BINARY_PATH"] || join(cache, name);
}

/** The optional .NET SDK (spec 0066): WinGet or Chocolatey, checked against the LTS line of the catalog. */
function dotnetUnit(host: Host): Unit[] {
  const item = host.inventory.items.find((i) => i.id === "dotnet");
  if (!item) return [];
  return [{
    id: "dotnet", remedy: `Install or repair ${windowsPackages.dotnet[0]} with WinGet or Chocolatey.`,
    async inspect() {
      const observed = await probe(host, "dotnet");
      return { ...observed, ok: observed.ok && verifyOutputMatches(item, observed.detail) };
    },
    repair: () => installPackage(host, "dotnet"),
  }];
}

/** npm installs only the public launchers whose Windows asset the catalog confirms; the .NET SDK comes from WinGet. */
export function optionalWindowsUnits(host: Host): Unit[] {
  return [...dotnetUnit(host), ...toolCatalog.filter((tool) => tool.nativeWindows).map((tool): Unit => ({
    id: tool.id, requires: ["node"], remedy: `Install ${tool.package}@${tool.version} with the npm of the session.`,
    async inspect(apply) {
      const item = host.inventory.items.find((i) => i.id === tool.id)!;
      const exe = host.which(tool.id + ".exe");
      if (exe) {
        const observed = await probe(host, exe);
        return { ...observed, ok: observed.ok && verifyOutputMatches(item, observed.detail) };
      }
      const path = host.which(tool.id + ".cmd");
      if (!path) return { ok: false, detail: "Optional CLI available to install." };
      // Reading the manifest keeps the launcher from downloading a binary during list or --dry-run.
      let manifest: { name?: string; version?: string };
      try { manifest = JSON.parse(readFileSync(join(dirname(path), "node_modules", tool.package, "package.json"), "utf8")); }
      catch { return { ok: false, path, detail: `Check the package manifest behind ${path}.` }; }
      if (manifest.name !== tool.package || manifest.version !== tool.version) return { ok: false, path, detail: `Check the version of the existing ${tool.id} installation.` };
      const cache = cachedBinary(host, tool.id, tool.version);
      if (!apply && !existsSync(cache)) return { ok: false, path, detail: `npm package present. Run setupvibe windows install ${tool.id} to fetch and verify the binary.` };
      const cmd = apply ? { argv: shellArgs(host, VERSION_SCRIPT("SETUPVIBE_TOOL")), env: { SETUPVIBE_TOOL: path } } :
        { argv: [cache, "--version"], timeoutMs: 10000 };
      const r = await host.runner.exec(cmd);
      return { ok: !r.code && verifyOutputMatches(item, r.stdout), path, detail: r.stdout.trim() || r.stderr.trim() };
    },
    async repair() {
      const npm = npmCli(host, "npm");
      if (!npm) throw new Error("Finish setupvibe windows install node.");
      await checked(host, [host.which("node")!, npm, "install", "--global", "--registry=https://registry.npmjs.org", `${tool.package}@${tool.version}`]);
      host.refresh();
    },
  }))];
}

/** Adds the personal dependencies of each item without widening the request to the whole kit. */
export function selectedWindowsUnits(units: Unit[], ids: string[]): Unit[] {
  const selected = new Set<string>(ids);
  for (const unit of [...units].reverse()) {
    if (selected.has(unit.id)) for (const dependency of unit.requires ?? []) selected.add(dependency);
  }
  return units.filter((unit) => selected.has(unit.id));
}

/**
 * `install revios` (spec 0116): the plan with the warning in `--dry-run`, and
 * otherwise the typed confirmation, the checked download and the AME Wizard
 * opened with no argument. It never runs with other items and never writes
 * the selection, so no mass action or exported environment brings it back.
 */
export async function windowsRevios(ctx: Context, deps: ReviosDeps = defaultReviosDeps()): Promise<Result> {
  const others = ctx.args.filter((id) => id !== REVIOS_ID);
  if (others.length) throw error.usage(`Install revios by itself, after its warning: ${others.join(", ")} must go in another install.`, { items: ctx.args });
  const playbookFile = typeof ctx.options["playbook-file"] === "string" ? ctx.options["playbook-file"] : undefined;
  if (ctx.options["dry-run"]) {
    const plan = reviosPlan(deps.folder, playbookFile);
    return { data: { ...plan, edition: "windows", action: "install", items: [REVIOS_ID] },
      text: ["! ReviOS", ...plan.warning.map((w) => `  ${w}`), "", ...plan.steps.map((s) => `· ${s.description}`), "", `Confirm with: setupvibe windows install revios ${plan.confirmation}`].join("\n") };
  }
  const result = await reviosDownloadAndOpen({ confirm: ctx.options["confirm-revios"], playbookFile }, deps);
  return { data: { ...result, edition: "windows", action: "install", items: [REVIOS_ID] },
    text: [`✓ AME Wizard opened: ${result.ameWizard}`, `✓ Checked Playbook: ${result.playbook}`, result.next].join("\n") };
}
