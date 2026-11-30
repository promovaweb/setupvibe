/** Prepara a conta da sessão macOS e adota os executáveis que ela já utiliza. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fetchWithRetries, itemSteps, miseCmd, miseSteps, verifyOutputMatches } from "../../shared/install/methods.ts";
import { clientPath, inspectClient } from "../../shared/tailscale/client.ts";
import { verify } from "../../shared/state/checksum.ts";
import { applyBlock, upsertBlock, zshBlock } from "../../shared/shell/config.ts";
import { ensureSudo } from "../../shared/commands/execute.ts";
import { AppError } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { runSteps, type Step } from "../../shared/exec/runner.ts";
import { checked, networkUnit, probe, type Host, type Unit } from "./host.ts";

const brewInstaller = "https://raw.githubusercontent.com/Homebrew/install/e09ddecb4d4f4a3e776c00c62e010276133d1eed/install.sh";
const brewSha256 = "34090c61925f5d5c4caca7f1f7089efac33056b1603b4d62b4671d8d22f28fb3";

function authorize(host: Host, operation: string) {
  if (!host.elevation) throw new AppError(ExitCode.SUDO_PASSWORD, `Para ${operation}, repita o init com --allow-elevation.`);
  const blocked = ensureSudo(host.interactive);
  if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, blocked);
}

/** O instalador oficial do Homebrew roda como o usuário da sessão após verificar o SHA-256. */
async function ensureBrew(host: Host) {
  if (host.which("brew")) return;
  const data = new Uint8Array(await (await fetchWithRetries(brewInstaller, 30000)).arrayBuffer());
  verify(data, brewSha256, "sha256", brewInstaller);
  const temp = mkdtempSync(join(tmpdir(), "setupvibe-brew-"));
  try {
    const script = join(temp, "install.sh");
    writeFileSync(script, data, { mode: 0o600 });
    await checked(host, ["/bin/bash", script]);
    host.refresh();
    if (!host.which("brew")) throw new Error("Confira o prefixo do Homebrew e repita o init.");
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

function localFiles(host: Host) {
  const base = host.zshDir || host.home;
  const path = [
    'typeset -U path PATH',
    'path=("$HOME/.local/bin" "${MISE_DATA_DIR:-$HOME/.local/share/mise}/shims" $path)',
  ].join("\n");
  return [
    { file: join(base, ".zshenv"), body: path },
    { file: join(base, ".zshrc"), body: zshBlock("$HOME", "setupvibe", "macos", true) },
  ];
}

async function apply(host: Host, steps: Step[]) {
  for (const step of steps) {
    // A sondagem da unidade já confirmou a ausência. Evita uma segunda consulta via shell.
    const [result] = await runSteps([{ ...step, skipIf: undefined }], host.runner);
    if (result?.status !== "ok") throw new Error(result?.message ?? step.description);
  }
}

export function macosUnits(host: Host): Unit[] {
  const { inventory, arch, home } = host;
  const item = (id: string) => {
    const entry = inventory.items.find(i => i.id === id);
    if (!entry) throw new Error(`O catálogo macOS precisa de ${id}.`);
    return entry;
  };
  const steps = (id: string) => itemSteps(item(id), "macos", { inventory, arch, home });
  const localMise = miseCmd(home, "macos");
  const pinned = async (id: string, path: string) => {
    const observation = await probe(host, path);
    if (observation.ok && !verifyOutputMatches(item(id), observation.detail)) {
      return { ...observation, ok: false, detail: `${observation.detail}. Versão do catálogo: ${item(id).version}.` };
    }
    return observation;
  };
  return [
    { id: "build-deps", remedy: "Execute xcode-select --install na sessão gráfica, conclua a instalação e repita o init.",
      async inspect() {
        const result = await probe(host, "xcode-select", ["-p"]);
        return result.ok ? result : { ok: false, detail: "Command Line Tools ausentes." };
      },
      async repair() {
        if (!host.elevation) {
          if (host.interactive) await checked(host, ["xcode-select", "--install"]);
          return;
        }
        authorize(host, "instalar as Command Line Tools");
        const marker = "/tmp/.com.apple.dt.CommandLineTools.installondemand.in-progress";
        const existed = existsSync(marker);
        try { await apply(host, steps("build-deps")); }
        finally { if (!existed) rmSync(marker, { force: true }); }
      } },
    { id: "git", requires: ["build-deps"], remedy: "Conclua o preparo das Command Line Tools para usar Git.",
      async inspect() {
        // O stub da Apple abre um diálogo ao ser chamado sem as CLT.
        if (!(await probe(host, "xcode-select", ["-p"])).ok && host.which("git") === "/usr/bin/git") {
          return { ok: false, detail: "Git aguarda as Command Line Tools." };
        }
        return probe(host, "git");
      } },
    { id: "zsh", remedy: "Confira o Zsh do sistema em /bin/zsh.", inspect: () => probe(host, "zsh") },
    { id: "mise", remedy: "Disponibilizar o mise do catálogo em ~/.local/bin/mise.",
      inspect: () => pinned("mise", localMise),
      async repair() {
        const existing = await pinned("mise", "mise");
        if (existing.path) {
          if (!existing.ok) throw new Error(`Confira o mise em ${existing.path}. ${existing.detail}`);
          mkdirSync(dirname(localMise), { recursive: true });
          symlinkSync(existing.path, localMise);
        } else await apply(host, miseSteps(item("mise"), "macos", arch, home));
      } },
    { id: "starship", requires: ["mise"], remedy: "Instalar o Starship selecionado no catálogo com mise.",
      inspect: () => pinned("starship", "starship"), repair: () => apply(host, steps("starship")) },
    { id: "zsh-profile", requires: ["mise", "zsh", "starship"], remedy: "Configurar o PATH e o Starship nos blocos do SetupVibe no perfil Zsh.",
      async inspect() {
        const missing = localFiles(host).filter(({ file, body }) => {
          const data = existsSync(file) ? readFileSync(file, "utf8") : "";
          return upsertBlock(data, body) !== data;
        });
        return { ok: !missing.length, detail: missing.length ? missing.map(m => m.file).join(", ") : "Perfil configurado." };
      },
      async repair() { for (const { file, body } of localFiles(host)) applyBlock(file, body, home); } },
    { id: "tailscale", requires: ["build-deps"], remedy: "Preparar o Homebrew, instalar o cask Tailscale e aprovar as permissões do aplicativo.",
      async inspect() {
        const path = clientPath(host.which, true);
        if (!path) return { ok: false, detail: "Cliente Tailscale ausente." };
        const r = await inspectClient(path, host.runner);
        const version = r.stdout.trim();
        return { ok: r.code === 0 && !!version, path, detail: (r.code === 0 && version) || r.stderr.trim() || "Versão do Tailscale indisponível." };
      },
      async repair() {
        authorize(host, host.which("brew") ? "instalar o cask Tailscale" : "instalar o Homebrew e o cask Tailscale");
        await ensureBrew(host);
        // Um pkg que aguarda aprovação pode continuar depois que brew termina.
        // A próxima execução sonda o bundle antes de tentar o instalador de novo.
        const install = steps("tailscale").map(step => ({
          ...step, commands: step.commands.map(cmd => ({ ...cmd, timeoutMs: 300_000, retries: 0 })),
        }));
        await apply(host, install);
      } },
    networkUnit(host),
  ];
}
