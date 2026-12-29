/**
 * Native commands of the macOS and Windows editions (spec 0023, batch 5).
 *
 * The registry replaces the base development commands of the same name with these:
 *
 * | Command | macOS | Windows |
 * | --- | --- | --- |
 * | `init` | prepares the session account and checks the kit | the same |
 * | `doctor` | inspects the kit; `--fix` repairs it | the same, plus `--repair-windows` (DISM and SFC) |
 * | `ssh key list`, `ssh key create`, `ssh copy-id`, `ssh test` | outgoing SSH | the same |
 * | `install`, `list`, `auto`, `check` | development catalog commands | Windows catalog |
 * | `update`, `remove` | development catalog commands | refused with 11 |
 * | `skill` | catalog skills through mise | catalog skills through the native npx |
 *
 * Every write starts from the same reconciliation: `--dry-run` and plain
 * `doctor` only inspect; `init`, `install`, `auto` and `doctor --fix`
 * repair the missing units under the run lock and record the selection and
 * the `nativeHost` field of `config.json`. The data of `--json` follows the
 * common plan shape `{ dryRun, provider, action, target, steps[] }` with the
 * findings of each unit.
 */
import { hostname, userInfo } from "node:os";
import { writeFileSync } from "node:fs";
import { edition } from "../../shared/core/app/edition.ts";
import { manifest } from "../../shared/core/app/manifest.ts";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import type { Context, Command, OptionDefinition, Result } from "../../shared/core/cli/registry.ts";
import { readAnswersFile, type AnswersFile } from "../../shared/auto/answers.ts";
import { DRY_RUN_OPTION, executePlan } from "../../shared/commands/execute.ts";
import { editionRefusal } from "../../shared/commands/edition.ts";
import { detectSystem } from "../../shared/system/detect.ts";
import { isRoot } from "../../shared/exec/runner.ts";
import type { Inventory } from "../../shared/inventory.ts";
import { acquireLock } from "../../shared/state/lock.ts";
import { readState, writeState } from "../../shared/state/store.ts";
import { mergeSelection, type SelectedItem } from "../../shared/ops/inventory-ops.ts";
import { windowsRepairSteps } from "../../shared/ops/windows-health.ts";
import { inventoryCommands } from "../../shared/commands/inventory.ts";
import { checked, localHost, reconcile, type Host, type NativeEdition, type Unit } from "./host.ts";
import { windowsIds } from "./catalog.ts";
import { windowsCheck, windowsList, windowsSelection } from "./windows-commands.ts";
import { windowsSkillCommand } from "./windows-skills.ts";
import { macosUnits } from "./macos.ts";
import { windowsRevios, windowsUnits } from "./windows.ts";
import { REVIOS_CONFIRMATION, REVIOS_ID, REVIOS_REMOVE_REFUSAL } from "../../shared/windows/revios.ts";
import { nativeSshCommand } from "./ssh.ts";
export { windowsNativeCatalog } from "./catalog.ts";
export type { Host, NativeEdition } from "./host.ts";

type NativeCommand = "init" | "install" | "auto" | "doctor";

/** Codes of the session check: wrong system or Windows Server (11) and, on macOS only, root (12). */
export function sessionCodes(id: NativeEdition): ExitCode[] {
  return id === "macos" ? [ExitCode.UNSUPPORTED_SYSTEM, ExitCode.ROOT] : [ExitCode.UNSUPPORTED_SYSTEM];
}

/** Codes of a reconciliation that may write: the session, the answers file, providers, elevation, restart and the lock. */
export function nativeWriteCodes(id: NativeEdition): ExitCode[] {
  return [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ...sessionCodes(id),
    ExitCode.SUDO_PASSWORD, ExitCode.REBOOT_PENDING, ExitCode.LOCKED].sort((a, b) => a - b);
}

const options: OptionDefinition[] = [DRY_RUN_OPTION,
  { name: "--non-interactive", description: "Run without dialogs." },
  { name: "--allow-elevation", description: "Allow system operations that need sudo or UAC." },
];

/** Validates the system and the account before any probe runs. */
function session(id: NativeEdition, ctx: Context): Host {
  const inventory = edition(id).inventory as Inventory;
  const detected = detectSystem([id]);
  const reason = editionRefusal(id, detected);
  if (reason) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, reason, { edition: id, system: detected.id, arch: detected.arch });
  if (id === "macos" && isRoot()) throw new AppError(ExitCode.ROOT, "Open the terminal as the user of the macOS session.");
  return localHost(id, inventory, detected, ctx.interactive && !ctx.json && !ctx.options["non-interactive"], !!ctx.options["allow-elevation"]);
}

/** `git.name` and `git.email` of the answers file fill the global Git settings when they are missing. */
function gitUnits(host: Host, identity: AnswersFile["git"]): Unit[] {
  if (identity === undefined) return [];
  if (!identity || typeof identity !== "object" || Array.isArray(identity)) throw error.config("The git field must hold name or email.");
  const units: Unit[] = [];
  for (const field of ["name", "email"] as const) {
    const value = identity[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || !value.trim() || /[\r\n\0]/.test(value)) throw error.config(`Check git.${field} in the answers file.`);
    const key = "user." + field;
    units.push({ id: "git-" + field, requires: ["git"], remedy: `Fill ${key} when the global settings lack it.`,
      async inspect() {
        const git = host.which("git");
        if (!git) return { ok: false, detail: "Git missing." };
        const r = await host.runner.exec({ argv: [git, "config", "--global", "--get", key] });
        if (r.code > 1) throw new Error(`Check the global setting ${key}.`);
        return { ok: !r.code && !!r.stdout.trim(), detail: r.code ? "Setting missing." : "Setting present." };
      },
      repair: () => checked(host, [host.which("git")!, "config", "--global", key, value]) });
  }
  return units;
}

/** Runs the policy of the given host. The registry picks and validates the real session. */
export async function runNativeHost(host: Host, ctx: Context, command: NativeCommand): Promise<Result> {
  const planFile = command === "auto" && typeof ctx.options.plan === "string" ? ctx.options.plan : undefined;
  const dry = !!ctx.options["dry-run"] || !!planFile;
  const apply = !dry && (command !== "doctor" || !!ctx.options.fix);
  let units = host.edition === "macos" ? macosUnits(host) : windowsUnits(host);
  let file: AnswersFile = {};
  try { if (typeof ctx.options.config === "string") file = readAnswersFile(ctx.options.config); }
  catch { throw error.config("Check the JSON answers file and remove the credentials from it."); }
  if (command === "install" || command === "auto") units = windowsSelection(host, ctx, command, file);
  if (file.git) units.push(...gitUnits(host, file.git));
  const release = apply ? acquireLock() : undefined;
  if (apply && !release) throw new AppError(ExitCode.LOCKED, "Another setup is running.");
  try {
    const config = apply ? readState<Record<string, unknown>>("config.json", {}) : {};
    const selection = apply ? readState<{ items?: SelectedItem[] }>("selection.json", {}) : {};
    const findings = await reconcile(units, apply, ctx.json && process.env.SETUPVIBE_VERBOSE !== "1" ? undefined : ctx.stderr);
    const pending = findings.filter((f) => !f.ok);
    const code = !pending.length || dry ? ExitCode.SUCCESS : pending.find((f) => f.code)?.code ?? ExitCode.PARTIAL;
    const target = { host: hostname(), user: userInfo().username, arch: host.arch, home: host.home };
    if (apply) {
      const items = findings.filter((f) => f.ok && host.inventory.items.some((i) => i.id === f.id)).map((f) => {
        const item = host.inventory.items.find((i) => i.id === f.id)!;
        const previous = selection.items?.find((i) => i.id === f.id);
        return { id: f.id, version: item.version, status: "ok" as const, adopted: !f.changed && (previous?.adopted ?? !previous) };
      });
      writeState("selection.json", { ...selection, items: mergeSelection(selection.items ?? [], items) });
      const init = { done: !pending.length, at: new Date().toISOString(), version: manifest.version, system: host.edition,
        prerequisites: findings.filter((f) => f.ok && host.inventory.items.some((i) => i.id === f.id && i.initOnly)).map((f) => f.id) };
      // install and a partial auto do not prepare the whole kit, so they keep the previous init record.
      const partialSelection = command === "install" || (command === "auto" && !windowsIds.every((id) => units.some((u) => u.id === id)));
      writeState("config.json", { ...config, edition: host.edition, system: host.edition, user: target.user,
        ...(partialSelection ? {} : { init }), nativeHost: { target, findings } });
    }
    const nextAction = pending[0]?.action;
    const steps = units.filter((u) => findings.some((f) => f.id === u.id && (!f.ok || f.changed)))
      .map((u) => ({ id: u.id, description: u.remedy }));
    const data = { code, edition: host.edition, system: host.detected, provider: "native", action: command, target, dryRun: dry,
      ready: !pending.length, items: units.map((u) => u.id).filter((id) => host.inventory.items.some((i) => i.id === id)), steps, findings, nextAction };
    if (planFile) writeFileSync(planFile, JSON.stringify(data, null, 2) + "\n");
    return { code, data,
      text: findings.map((f) => `${f.ok ? "✓" : "·"} ${f.id}  ${f.detail}${f.action ? "\n  " + f.action : ""}`).join("\n") };
  } finally { release?.(); }
}

/**
 * Commands that replace the base development ones of the same name. macOS keeps the
 * shared catalog commands; Windows gets its own catalog.
 */
export function nativeHostCommands(id: NativeEdition, get = (ctx: Context) => session(id, ctx)): Command[] {
  const bin = manifest.bin;
  const writeCodes = nativeWriteCodes(id);
  const session = sessionCodes(id);
  const commands: Command[] = [
    { name: "init", description: "Prepare the current account and check the components of the native kit.",
      options: [...options, { name: "--config", argument: { name: "file" }, description: "JSON answers with optional git.name and git.email." }],
      exitCodes: writeCodes,
      examples: [`${bin} init --dry-run`, `${bin} init --allow-elevation`],
      run: (ctx) => runNativeHost(get(ctx), ctx, "init") },
    { name: "doctor", description: "Inspect the executables, the environment and the Tailscale connection; --fix repairs the kit.",
      options: [...options, { name: "--fix", description: "Apply the supported repairs and inspect the results." },
        ...(id === "windows" ? [{ name: "--repair-windows", description: "Repair the Windows components with DISM and SFC in the elevated session." }] : [])],
      exitCodes: writeCodes,
      examples: [`${bin} doctor`, `${bin} doctor --fix --allow-elevation`, ...(id === "windows" ? [`${bin} doctor --repair-windows --dry-run`] : [])],
      run: (ctx) => {
        const host = get(ctx);
        if (ctx.options["repair-windows"]) return executePlan(ctx, "windows-repair", windowsRepairSteps());
        return runNativeHost(host, ctx, "doctor");
      } },
    nativeSshCommand(get, bin, session),
  ];
  if (id !== "windows") return commands;
  const refused = inventoryCommands().filter((c) => c.name === "update" || c.name === "remove").map((c): Command => ({
    name: c.name, description: `${c.name} is not available yet for the Windows catalog.`,
    arguments: [{ name: "items", variadic: true, description: "IDs of the Windows catalog." }], options: c.options,
    exitCodes: [ExitCode.UNSUPPORTED_SYSTEM], run: (ctx) => {
      get(ctx);
      // Spec 0116: ReviOS changes the operating system and has no way back through SetupVibe.
      if (ctx.args.includes(REVIOS_ID)) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, REVIOS_REMOVE_REFUSAL,
        { edition: id, operation: c.name, items: ctx.args, reason: "revios-no-undo", nextAction: REVIOS_REMOVE_REFUSAL });
      const action = "Use the provider the item came from (WinGet, Chocolatey, Windows capability or npm) and confirm with setupvibe windows check.";
      throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, `The ${c.name} operation is not available in the Windows adapter. ${action}`,
        { edition: id, operation: c.name, items: ctx.args, reason: "unsupported-operation", nextAction: action });
    },
  }));
  commands.push(
    { name: "install", description: "Install or adopt items of the Windows catalog.",
      arguments: [{ name: "items", required: true, variadic: true, description: "Items of the native catalog." }],
      options: [...options,
        { name: "--confirm-revios", argument: { name: "text" }, description: `Type ${REVIOS_CONFIRMATION} to download, check and open ReviOS after reading its warning (spec 0116).` },
        { name: "--playbook-file", argument: { name: "file" }, description: "ReviOS Playbook (.apbx) downloaded from the official page, checked against the SHA-256 of the release." }],
      exitCodes: writeCodes,
      examples: [`${bin} install node typescript --dry-run`, `${bin} install git --allow-elevation`, `${bin} install revios --dry-run`,
        `${bin} install revios --confirm-revios ${REVIOS_CONFIRMATION} --playbook-file ReviOS.apbx`],
      run: (ctx) => {
        const host = get(ctx);
        // ReviOS goes by itself through its warning and typed confirmation; the kit reconciliation never sees it.
        if (ctx.args.includes(REVIOS_ID)) return windowsRevios(ctx);
        return runNativeHost(host, ctx, "install");
      } },
    { name: "list", description: "List the kit and the optional CLIs on Windows, with the state each item shows on this machine.",
      // The Windows list always inspects each item, so it has no --check.
      options: [{ name: "--category", argument: { name: "category" }, description: "Filter by category, such as promovaweb." }],
      exitCodes: session,
      examples: [`${bin} list`, `${bin} list --category promovaweb --json`],
      run: (ctx) => windowsList(get(ctx), ctx) },
    { name: "auto", description: "Prepare the Windows selection without dialogs.",
      options: [...options,
        { name: "--config", argument: { name: "file" }, description: "Use the answers of config export." },
        { name: "--plan", argument: { name: "file" }, description: "Save the preview of the selection as JSON." },
        { name: "--profile", argument: { name: "profile" }, description: "Start from the essencial kit or the empty profile none." },
        { name: "--only", argument: { name: "ids" }, description: "Add the comma-separated IDs." },
        { name: "--exclude", argument: { name: "ids" }, description: "Remove the comma-separated IDs." }],
      exitCodes: writeCodes,
      examples: [`${bin} auto --dry-run`, `${bin} auto --only clickupfy --plan plan.json`],
      run: (ctx) => runNativeHost(get({ ...ctx, interactive: false }), ctx, "auto") },
    { name: "check", description: "Check the version and the executable of each selected item on Windows.",
      arguments: [{ name: "items", variadic: true, description: "Catalog IDs. The default uses the saved selection or the essencial kit." }],
      exitCodes: [ExitCode.NOT_FOUND, ExitCode.PARTIAL, ...session],
      examples: [`${bin} check`, `${bin} check node typescript --json`],
      run: (ctx) => windowsCheck(get(ctx), ctx) },
    ...refused,
    windowsSkillCommand(get),
  );
  return commands;
}
