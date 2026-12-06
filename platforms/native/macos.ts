/**
 * Units of the macOS native kit (spec 0023, batch 5).
 *
 * The session account is prepared and the executables it already uses are
 * adopted: Command Line Tools (through `softwareupdate`, or the GUI dialog of
 * `xcode-select --install` without `--allow-elevation`), Git, Zsh, the mise
 * of the catalog in `~/.local/bin/mise`, Starship, the SetupVibe blocks in
 * `.zshenv` and `.zshrc`, Homebrew and the Tailscale cask. The official
 * Homebrew installer runs as the session user after its SHA-256 is checked.
 */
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
import { checked, networkUnit, probe, type Host, type Observation, type Unit } from "./host.ts";

/** Homebrew installer pinned by commit and SHA-256. */
export const BREW_INSTALLER = "https://raw.githubusercontent.com/Homebrew/install/e09ddecb4d4f4a3e776c00c62e010276133d1eed/install.sh";
export const BREW_SHA256 = "34090c61925f5d5c4caca7f1f7089efac33056b1603b4d62b4671d8d22f28fb3";

function authorize(host: Host, operation: string) {
  if (!host.elevation) throw new AppError(ExitCode.SUDO_PASSWORD, `To ${operation}, run init again with --allow-elevation.`);
  const blocked = ensureSudo(host.interactive);
  if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, blocked);
}

/** Runs the official Homebrew installer as the session user after checking its SHA-256. */
async function ensureBrew(host: Host) {
  if (host.which("brew")) return;
  const data = new Uint8Array(await (await fetchWithRetries(BREW_INSTALLER, 30000)).arrayBuffer());
  verify(data, BREW_SHA256, "sha256", BREW_INSTALLER);
  const temp = mkdtempSync(join(tmpdir(), "setupvibe-brew-"));
  try {
    const script = join(temp, "install.sh");
    writeFileSync(script, data, { mode: 0o600 });
    await checked(host, ["/bin/bash", script]);
    host.refresh();
    if (!host.which("brew")) throw new Error("Check the Homebrew prefix and run init again.");
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

/** The SetupVibe blocks of the Zsh profile; `ZDOTDIR` is honored. */
export function macosProfileFiles(host: Pick<Host, "home" | "zshDir">) {
  const base = host.zshDir || host.home;
  const path = [
    "typeset -U path PATH",
    'path=("$HOME/.local/bin" "${MISE_DATA_DIR:-$HOME/.local/share/mise}/shims" $path)',
  ].join("\n");
  return [
    { file: join(base, ".zshenv"), body: path },
    { file: join(base, ".zshrc"), body: zshBlock("$HOME", "setupvibe", "macos", true) },
  ];
}

async function apply(host: Host, steps: Step[]) {
  for (const step of steps) {
    // The unit probe already confirmed the absence; skip the second shell check.
    const [result] = await runSteps([{ ...step, skipIf: undefined }], host.runner);
    if (result?.status !== "ok") throw new Error(result?.message ?? step.description);
  }
}

export function macosUnits(host: Host): Unit[] {
  const { inventory, arch, home } = host;
  const item = (id: string) => {
    const entry = inventory.items.find((i) => i.id === id);
    if (!entry) throw new Error(`The macOS catalog needs ${id}.`);
    return entry;
  };
  const steps = (id: string) => itemSteps(item(id), "macos", { inventory, arch, home });
  const localMise = miseCmd(home, "macos");
  const pinned = async (id: string, path: string): Promise<Observation> => {
    const observation = await probe(host, path);
    if (observation.ok && !verifyOutputMatches(item(id), observation.detail)) {
      return { ...observation, ok: false, detail: `${observation.detail}. Catalog version: ${item(id).version}.` };
    }
    return observation;
  };
  return [
    { id: "build-deps", remedy: "Run xcode-select --install in the graphical session, finish the installation and run init again.",
      async inspect() {
        const result = await probe(host, "xcode-select", ["-p"]);
        return result.ok ? result : { ok: false, detail: "Command Line Tools missing." };
      },
      async repair() {
        if (!host.elevation) {
          if (host.interactive) await checked(host, ["xcode-select", "--install"]);
          return;
        }
        authorize(host, "install the Command Line Tools");
        const marker = "/tmp/.com.apple.dt.CommandLineTools.installondemand.in-progress";
        const existed = existsSync(marker);
        try { await apply(host, steps("build-deps")); }
        finally { if (!existed) rmSync(marker, { force: true }); }
      } },
    { id: "git", requires: ["build-deps"], remedy: "Finish the Command Line Tools to use Git.",
      async inspect() {
        // The Apple stub opens a dialog when it runs without the Command Line Tools.
        if (!(await probe(host, "xcode-select", ["-p"])).ok && host.which("git") === "/usr/bin/git") {
          return { ok: false, detail: "Git waits for the Command Line Tools." };
        }
        return probe(host, "git");
      } },
    { id: "zsh", remedy: "Check the system Zsh in /bin/zsh.", inspect: () => probe(host, "zsh") },
    { id: "mise", remedy: "Provide the catalog mise in ~/.local/bin/mise.",
      inspect: () => pinned("mise", localMise),
      async repair() {
        const existing = await pinned("mise", "mise");
        if (existing.path) {
          if (!existing.ok) throw new Error(`Check the mise at ${existing.path}. ${existing.detail}`);
          mkdirSync(dirname(localMise), { recursive: true });
          symlinkSync(existing.path, localMise);
        } else await apply(host, miseSteps(item("mise"), "macos", arch, home));
      } },
    { id: "starship", requires: ["mise"], remedy: "Install the catalog Starship with mise.",
      inspect: () => pinned("starship", "starship"), repair: () => apply(host, steps("starship")) },
    { id: "zsh-profile", requires: ["mise", "zsh", "starship"], remedy: "Write the PATH and Starship in the SetupVibe blocks of the Zsh profile.",
      async inspect() {
        const missing = macosProfileFiles(host).filter(({ file, body }) => {
          const data = existsSync(file) ? readFileSync(file, "utf8") : "";
          return upsertBlock(data, body) !== data;
        });
        return { ok: !missing.length, detail: missing.length ? missing.map((m) => m.file).join(", ") : "Profile configured." };
      },
      async repair() { for (const { file, body } of macosProfileFiles(host)) applyBlock(file, body, home); } },
    { id: "tailscale", requires: ["build-deps"], remedy: "Prepare Homebrew, install the Tailscale cask and approve the app permissions.",
      async inspect() {
        const path = clientPath(host.which, true);
        if (!path) return { ok: false, detail: "Tailscale client missing." };
        // inspectClient reads the version without opening the graphical app.
        const r = await inspectClient(path, host.runner);
        const version = r.stdout.trim();
        return { ok: r.code === 0 && !!version, path, detail: (r.code === 0 && version) || r.stderr.trim() || "Tailscale version unavailable." };
      },
      async repair() {
        authorize(host, host.which("brew") ? "install the Tailscale cask" : "install Homebrew and the Tailscale cask");
        await ensureBrew(host);
        // A pkg waiting for approval may go on after brew ends.
        // The next run probes the bundle before trying the installer again.
        const install = steps("tailscale").map((step) => ({
          ...step, commands: step.commands.map((cmd) => ({ ...cmd, timeoutMs: 300_000, retries: 0 })),
        }));
        await apply(host, install);
      } },
    networkUnit(host),
  ];
}
