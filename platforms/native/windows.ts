/** Prepara o cliente Windows com os provedores presentes na máquina e o npm do usuário. */
import { dirname, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { toolCatalog } from "../../shared/ecosystem/catalog.ts";
import { AppError } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { verifyOutputMatches } from "../../shared/install/methods.ts";
import { windowsPackages } from "./catalog.ts";
import { checked, networkUnit, probe, type Host, type Observation, type Unit } from "./host.ts";

function powershell(host: Host): string {
  const path = host.which("powershell.exe") ?? host.which("pwsh.exe");
  if (!path) throw new AppError(ExitCode.NOT_FOUND, "Instale o PowerShell e reabra o terminal.");
  return path;
}

function shellArgs(host: Host, script: string) {
  return [powershell(host), "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script];
}

async function authorize(host: Host, operation: string, permitsUac = false) {
  const resume = `Para ${operation}, execute o preparo com --allow-elevation em um PowerShell elevado do mesmo usuário.`;
  if (!host.elevation) throw new AppError(ExitCode.SUDO_PASSWORD, resume);
  if (permitsUac && host.interactive) return;
  const r = await host.runner.exec({ argv: shellArgs(host, "if (([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { exit 0 }; exit 1") });
  if (r.code) throw new AppError(ExitCode.SUDO_PASSWORD, resume);
}

async function installPackage(host: Host, id: keyof typeof windowsPackages) {
  const [pkg, chocolatey] = windowsPackages[id];
  const winget = host.which("winget.exe");
  const choco = host.which("choco.exe");
  // Um pacote já registrado cujo binário sumiu deve ser reparado pelo mesmo provedor.
  if (choco) {
    const found = await host.runner.exec({ argv: [choco, "list", "--exact", chocolatey, "--limit-output"] });
    if (!found.code && found.stdout.split(/\r?\n/).some(line => line.toLowerCase().startsWith(chocolatey + "|"))) {
      throw new Error(`O Chocolatey já registra ${chocolatey}. Confira o PATH ou repare o pacote.`);
    }
  }
  if (winget) {
    await authorize(host, pkg, true);
    await checked(host, [winget, "install", "--exact", "--id", pkg, "--source", "winget", "--silent", "--disable-interactivity",
      "--accept-package-agreements", "--accept-source-agreements"]);
  } else if (choco) {
    await authorize(host, chocolatey);
    await checked(host, [choco, "install", chocolatey, "--yes", "--no-progress"]);
  } else throw new Error("Instale o App Installer (WinGet) ou Chocolatey e reabra o terminal.");
  host.refresh();
}

export function npmCli(host: Host, name: "npm" | "npx"): string | undefined {
  const shim = host.which(name + ".cmd");
  return shim ? join(dirname(shim), "node_modules", "npm", "bin", name + "-cli.js") : undefined;
}

async function nodeKit(host: Host): Promise<Observation> {
  const result = await probe(host, "node");
  if (!result.ok) return result;
  const lts = await host.runner.exec({ argv: [result.path!, "-p", "process.release.lts || ''"], timeoutMs: 10000 });
  if (lts.code || !lts.stdout.trim()) return { ...result, ok: false, detail: "Selecione Node.js LTS na instalação existente." };
  for (const name of ["npm", "npx"] as const) {
    const script = npmCli(host, name);
    const r = script && await host.runner.exec({ argv: [result.path!, script, "--version"], timeoutMs: 10000 });
    if (!r || r.code) return { ...result, ok: false, detail: `Repare ${name} na instalação existente do Node.js.` };
  }
  return result;
}

export function windowsUnits(host: Host): Unit[] {
  const ts = host.inventory.items.find(item => item.id === "typescript");
  if (!ts || !/^\d+\.\d+\.\d+$/.test(ts.version)) throw new Error("Versão de TypeScript ausente no catálogo.");
  const pkg = (id: keyof typeof windowsPackages, inspect = () => probe(host, id, id === "tailscale" ? ["version"] : ["--version"])): Unit => ({
    id, inspect, remedy: `Instalar ou reparar ${id} com WinGet ou Chocolatey.`, repair: () => installPackage(host, id),
  });
  const ssh: Unit = {
    id: "openssh-client", requires: ["powershell"], remedy: "Adicionar o recurso OpenSSH.Client do Windows.",
    async inspect() {
      const cli = await probe(host, "ssh", ["-V"]);
      if (cli.ok && !host.which("ssh-keygen")) return { ok: false, detail: "ssh-keygen ausente." };
      return cli;
    },
    async repair() {
      await authorize(host, "adicionar o cliente OpenSSH");
      const r = await host.runner.exec({ argv: shellArgs(host, "$ErrorActionPreference='Stop'; $r = Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0; if ($r.RestartNeeded) { exit 20 }") });
      if (r.code === 20) throw new AppError(ExitCode.REBOOT_PENDING, "Reinicie o Windows e repita o preparo como o mesmo usuário.");
      if (r.code) throw new Error(r.stderr || "Falha ao adicionar OpenSSH.Client.");
      host.refresh();
    },
  };
  const typescript: Unit = {
    id: "typescript", requires: ["node"], remedy: `Instalar typescript@${ts.version} com o npm da sessão ou conferir a versão existente.`,
    async inspect() {
      const path = host.which("tsc.cmd");
      if (!path) return { ok: false, detail: "Compilador TypeScript ausente." };
      const r = await host.runner.exec({ argv: shellArgs(host, "& $env:SETUPVIBE_TSC --version; exit $LASTEXITCODE"), env: { SETUPVIBE_TSC: path } });
      return { ok: !r.code && verifyOutputMatches(ts, r.stdout), path, detail: r.stdout.trim() || r.stderr.trim() };
    },
    async repair() {
      const npm = npmCli(host, "npm");
      if (!npm) throw new Error("Confira a instalação do npm junto ao Node.js.");
      await checked(host, [host.which("node")!, npm, "install", "--global", "--ignore-scripts", `typescript@${ts.version}`]);
      host.refresh();
    },
  };
  return [
    { id: "powershell", remedy: "Abra o Windows PowerShell ou instale o PowerShell 7.",
      inspect: () => probe(host, powershell(host), ["-NoProfile", "-NonInteractive", "-Command", "$PSVersionTable.PSVersion.ToString()"]) },
    ssh, pkg("git"), pkg("node", () => nodeKit(host)), typescript, pkg("tailscale"), networkUnit(host),
  ];
}

/** Localiza o asset já baixado pelo launcher para executar check sem disparar seu primeiro download. */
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

/** O npm instala apenas os launchers públicos com um asset Windows confirmado no catálogo. */
export function optionalWindowsUnits(host: Host): Unit[] {
  return toolCatalog.filter(tool => tool.nativeWindows).map(tool => ({
    id: tool.id, requires: ["node"], remedy: `Instalar ${tool.package}@${tool.version} pelo npm da sessão.`,
    async inspect(apply) {
      const exe = host.which(tool.id + ".exe");
      if (exe) {
        const observed = await probe(host, exe);
        return { ...observed, ok: observed.ok && verifyOutputMatches(host.inventory.items.find(i => i.id === tool.id)!, observed.detail) };
      }
      const path = host.which(tool.id + ".cmd");
      if (!path) return { ok: false, detail: "CLI opcional disponível para instalação." };
      // Consultar o manifesto evita que o launcher baixe um binário durante list ou --dry-run.
      let pkg;
      try { pkg = JSON.parse(readFileSync(join(dirname(path), "node_modules", tool.package, "package.json"), "utf8")); }
      catch { return { ok: false, path, detail: `Confira o manifesto do pacote associado a ${path}.` }; }
      if (pkg.name !== tool.package || pkg.version !== tool.version) return { ok: false, path, detail: `Confira a versão da instalação existente de ${tool.id}.` };
      const cache = cachedBinary(host, tool.id, tool.version);
      if (!apply && !existsSync(cache)) return { ok: false, path, detail: `Pacote npm presente. Execute setupvibe windows install ${tool.id} para obter e verificar o binário.` };
      const cmd = apply ? { argv: shellArgs(host, "& $env:SETUPVIBE_TOOL --version; exit $LASTEXITCODE"), env: { SETUPVIBE_TOOL: path } } :
        { argv: [cache, "--version"], timeoutMs: 10000 };
      const r = await host.runner.exec(cmd);
      const item = host.inventory.items.find(i => i.id === tool.id)!;
      return { ok: !r.code && verifyOutputMatches(item, r.stdout), path, detail: r.stdout.trim() || r.stderr.trim() };
    },
    async repair() {
      const npm = npmCli(host, "npm");
      if (!npm) throw new Error("Conclua setupvibe windows install node.");
      await checked(host, [host.which("node")!, npm, "install", "--global", "--registry=https://registry.npmjs.org", `${tool.package}@${tool.version}`]);
      host.refresh();
    },
  }));
}

/** Inclui as dependências pessoais do item sem expandir o pedido para o kit inteiro. */
export function selectedWindowsUnits(units: Unit[], ids: string[]): Unit[] {
  const selected = new Set<string>(ids);
  for (const unit of [...units].reverse()) {
    if (selected.has(unit.id)) for (const dependency of unit.requires ?? []) selected.add(dependency);
  }
  return units.filter(unit => selected.has(unit.id));
}
