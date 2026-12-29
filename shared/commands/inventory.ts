/**
 * Inventory commands: `list`, `install`, `remove` and `update` (spec section 8).
 *
 * Installing requires a completed init (section 6). Every command that
 * changes the machine accepts `--dry-run`, records the result in
 * selection.json (or external.json for apps outside the inventory) and exits
 * with PARTIAL when some steps fail.
 */
import { currentUser } from "../system/user.ts";
import { manifest } from "../core/app/manifest.ts";
import { edition } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { blocks, color, section, table } from "../core/cli/format.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import type { Inventory, Item, System } from "../inventory.ts";
import { flagsFor, resolveInstall } from "../inventory.ts";
import { realRunner, runSteps, type Step } from "../exec/runner.ts";
import { detectSystem, type DetectedSystem } from "../system/detect.ts";
import { readState, writeState } from "../state/store.ts";
import { missingPrerequisites, type InitRecord } from "../init/plan.ts";
import { resolveAnswers } from "../auto/answers.ts";
import { selectItems } from "../auto/selection.ts";
import { autoPlan } from "../auto/plan.ts";
import { checkItems } from "../auto/check.ts";
import { confirmSecurity, CONFIRM_SECURITY_OPTION, hasAuthorizedKey } from "./security.ts";
import { executePlan, DRY_RUN_OPTION } from "./execute.ts";
import { applyNetworkOptions, NETWORK_OPTIONS } from "../exec/network.ts";
import { totalMemoryGb } from "../init/requirements.ts";
import { otherManagerPath } from "../ops/other-manager.ts";
import { detectV1Here } from "../legacy/v1.ts";
import { agentAliasesEnabled } from "../shell/config.ts";
import { itemInfo, itemRelations, type ItemInfo } from "../item-info.ts";
import { ChoiceError, effectiveInventory, formatChoice, miseQuery, resolveInventory, UNPINNED_NOTE, type MiseQuery, type ResolvedVersion } from "../languages.ts";
import { miseCmd, omarchyPathSteps } from "../install/methods.ts";
import {
  dependentsOf,
  dropFromSelection,
  externalInstallStep,
  externalRemoveStep,
  reconcileSelectionStatus,
  recordInstalled,
  MISE_TOOL,
  outdatedItems,
  removePlan,
  splitToolSpec,
  type ExternalApp,
  type SelectedItem,
} from "../ops/inventory-ops.ts";

export interface Machine {
  /** The inventory with the language version choices of spec 0077 applied without network. */
  inventory: Inventory;
  /** The inventory as shipped: the recommended versions. */
  base: Inventory;
  detected: DetectedSystem;
  system: System;
  config: Record<string, unknown>;
  selection: SelectedItem[];
}

/** Detects the machine; returns a Result to print when it cannot continue. */
export function machine(needInit: boolean): Machine | Result {
  const inventory = edition().inventory as Inventory;
  const detected = detectSystem(inventory.systems);
  if (!detected.system || detected.unsupportedReason) {
    return { code: ExitCode.UNSUPPORTED_SYSTEM, data: { system: detected }, text: `✗ ${detected.unsupportedReason}` };
  }
  const config = readState<Record<string, unknown>>("config.json", {});
  const init = config.init as InitRecord | undefined;
  if (needInit && (!init?.done || missingPrerequisites(inventory, init).length)) {
    return { code: ExitCode.CONFIG, data: { init: false }, text: `✗ init has not been completed. Run: ${manifest.bin} ${manifest.edition} init` };
  }
  const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}).items ?? [];
  return { inventory: effectiveInventory(inventory, manifest.edition, detected.system, selection), base: inventory, detected, system: detected.system, config, selection };
}

/** Replaceable mise query (spec 0077): tests answer `mise ls-remote` without the network. */
export const languageDeps: { query: (system: System) => MiseQuery } = {
  query: (system) => miseQuery(realRunner(), miseCmd(currentUser().homedir, system)),
};

/**
 * Resolves the language version choices (spec 0077) of the given items with
 * mise: latest, a line or an exact version. Items with the recommended choice
 * keep the inventory version and never ask mise.
 */
async function chosenVersions(m: Machine, ids: string[]): Promise<{ inventory: Inventory; chosen: ResolvedVersion[] } | Result> {
  try {
    return await resolveInventory(m.base, manifest.edition, m.system, ids, languageDeps.query(m.system));
  } catch (e) {
    const message = (e as Error).message;
    return { code: e instanceof ChoiceError ? ExitCode.USAGE : ExitCode.NETWORK_OR_API, data: { error: message }, text: `✗ ${message} Change the choice with: ${manifest.bin} ${manifest.edition} languages set` };
  }
}

const isResult = <T extends object>(m: T | Result): m is Result => "text" in m;

/** Status of an item on this system, for `list` and the TUI. */
export function itemStatus(item: Item, system: System, headless: boolean, selected: SelectedItem[]): string {
  const entry = resolveInstall(item, system);
  if (!entry || entry.method === "unsupported") return "unavailable";
  if (entry.method === "preinstalled") return "system";
  if (item.initOnly) return "init";
  // Spec 0116: an opt-in item has its own state (ReviOS reads the Registry); here it is "unknown", never available or installed.
  if (item.optInOnly) return "unknown";
  const s = selected.find((x) => x.id === item.id);
  if (s) return s.version === item.version ? (s.status === "fail" ? "failed" : "installed") : "outdated";
  if (headless && flagsFor(item, system).includes("gui")) return "gui";
  return "available";
}

/**
 * Status plus the origin of a copy installed by another manager: an item that
 * is not selected but whose command exists outside the mise folders shows
 * `other` and the path (spec section 10).
 */
export function statusWithOrigin(item: Item, system: System, headless: boolean, selected: SelectedItem[], other: (i: Item) => string | undefined = (i) => otherManagerPath(i, system)): { status: string; elsewhere?: string } {
  const status = itemStatus(item, system, headless, selected);
  const elsewhere = status === "available" ? other(item) : undefined;
  return elsewhere ? { status: "other", elsewhere } : { status };
}

const listCommand: Command = {
  name: "list",
  description: "Show the inventory with the status of each item on this system.",
  options: [
    { name: "--category", argument: { name: "id" }, description: "Only one category." },
    { name: "--check", description: "Also run each selected item's check." },
  ],
  exitCodes: [ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} list`, `${manifest.bin} list --category ai --json`],
  run: async (ctx) => {
    const m = machine(false);
    if (isResult(m)) return m;
    const category = ctx.options.category as string | undefined;
    const items = m.inventory.items.filter((i) => !category || i.category === category);
    const checks = ctx.options.check ? await checkItems(items.filter((i) => m.selection.some((s) => s.id === i.id)), realRunner()) : [];
    const relations = itemRelations(manifest.edition, m.inventory);
    const rows = items.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      version: i.version,
      default: i.default,
      ...statusWithOrigin(i, m.system, m.detected.headless, m.selection),
      ...(checks.length ? { check: checks.find((c) => c.id === i.id)?.status } : {}),
      // Spec 0052: the long description, the documentation and the relations of the item sheet.
      details: i.details,
      ...(i.docs ? { docs: i.docs } : {}),
      ...relations(i.id),
    }));
    return {
      data: { system: m.system, items: rows },
      text: () =>
        m.inventory.categories
          .filter((c) => rows.some((r) => r.category === c.id))
          .map((c) =>
            blocks(
              section(c.name.en),
              rows
                .filter((r) => r.category === c.id)
                .map((r) => `  ${r.status === "installed" ? color.ok("●") : r.status === "outdated" || r.status === "failed" ? color.warn("●") : r.status === "other" ? color.warn("◐") : color.dim("○")} ${r.id.padEnd(22)} ${r.version.slice(0, 12).padEnd(13)} ${color.dim(r.status)}${r.elsewhere ? color.dim(` (${r.elsewhere})`) : ""}`)
                .join("\n"),
            ),
          )
          .join("\n\n"),
    };
  },
};

/** Text of the sheet of one item, for `show` (spec 0052). */
function sheetText(info: ItemInfo): string {
  const list = (entries: Array<{ id: string; status?: string }>) => (entries.length ? entries.map((e) => (e.status ? `${e.id} (${e.status})` : e.id)).join(", ") : color.dim("none"));
  const facts: Array<[string, string]> = [
    ["Status", info.status],
    ["Category", info.categoryName.en],
    ["Pinned", `${info.version} (${info.versionPolicy})`],
    ["Installed", info.installed ?? color.dim("-")],
    ["Installed on", info.installedAt ?? color.dim("not recorded")],
    ["Method", info.method],
    ["Binary", info.binary ?? color.dim("no program in PATH")],
    ["Verify", info.verify],
    ["Site", info.homepage],
    ...(info.docs ? ([["Documentation", info.docs]] as Array<[string, string]>) : []),
    ...(info.elsewhere ? ([["Other copy", info.elsewhere]] as Array<[string, string]>) : []),
  ];
  const guide = info.guide?.en;
  const guideBlocks = guide
    ? [
        `${section("Purpose")}\n  ${guide.purpose}`,
        `${section("What it does")}\n  ${guide.whatItDoes}`,
        `${section("How to use")}\n${guide.howToUse.map((line) => `  - ${line}`).join("\n")}`,
        `${section("Quick start")}\n${guide.quickStart.map((step, i) => `  ${i + 1}. ${step.title}: ${step.command}\n     ${step.explain}`).join("\n")}`,
        `${section("Tips")}\n${guide.tips.map((tip) => `  - ${tip}`).join("\n")}`,
        ...(info.guide?.links.length ? [`${section("Links")}\n${info.guide.links.map((l) => `  - ${l.label.en}: ${l.url}`).join("\n")}`] : []),
      ]
    : [];
  return blocks(
    `${color.strong(info.name)}  ${color.dim(info.id)}`,
    info.details.en,
    ...guideBlocks,
    table(facts),
    `${section("Requires")}\n  ${list(info.requires)}`,
    `${section("Required by")}\n  ${list(info.requiredBy)}`,
    `${section("Bundles")}\n  ${list(info.bundles)}`,
    `${section("Command")}\n  ${info.command}`,
  );
}

const showCommand: Command = {
  name: "show",
  description: "Show the sheet of one inventory item: long description, versions, install date, program, links, relations and bundles.",
  arguments: [{ name: "item", description: "Inventory item id.", required: true }],
  exitCodes: [ExitCode.NOT_FOUND, ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} show composer`, `${manifest.bin} show docker --json`],
  run: async (ctx) => {
    const m = machine(false);
    if (isResult(m)) return m;
    const id = ctx.args[0] ?? "";
    const info = itemInfo(id, { edition: manifest.edition, inventory: m.inventory, system: m.system, headless: m.detected.headless, selection: m.selection });
    if (!info) return { code: ExitCode.NOT_FOUND, data: { id }, text: `✗ Unknown item: ${id}. Run: ${manifest.bin} ${manifest.edition} list` };
    return { data: { system: m.system, item: info }, text: () => sheetText(info) };
  },
};

/**
 * PATH link/unlink steps to run on Omarchy for items skipped from installation
 * because they already passed their check (spec 0080, issue #78).
 */
export function alreadyInstalledPathSteps(
  items: Item[],
  system: System,
  ctx: { home?: string; exposePhp?: boolean; env?: Record<string, string | undefined> } = {},
): Step[] {
  if (system !== "omarchy") return [];
  return items.flatMap((item) => omarchyPathSteps(item, system, ctx));
}

/** Builds and runs the plan for explicit items, then records the selection. */
async function installItems(ctx: Context, m: Machine, ids: string[], force: boolean): Promise<Result> {
  applyNetworkOptions(ctx.options);
  let selection;
  try {
    selection = selectItems({ inventory: m.inventory, system: m.system, headless: m.detected.headless, ids });
  } catch (e) {
    return { code: ExitCode.USAGE, data: { error: String(e) }, text: `✗ ${(e as Error).message}` };
  }
  // Spec 0077: the language items get the version of their choice before the check and the plan.
  const resolved = await chosenVersions(m, selection.items.map((i) => i.id));
  if (isResult(resolved)) return resolved;
  const chosen = resolved.chosen;
  if (chosen.length) {
    selection = { ...selection, items: selection.items.map((i) => resolved.inventory.items.find((r) => r.id === i.id) ?? i) };
    for (const c of chosen) if (!ctx.json) ctx.stderr(`! ${c.id}: ${c.version} from the choice ${c.choice.policy}${c.choice.value ? ` ${c.choice.value}` : ""} (recommended ${c.recommended}); no pinned hash in the inventory.`);
  }
  const dryRun = Boolean(ctx.options["dry-run"]);
  let alreadyInstalled: Item[] = [];
  if (!force && !dryRun) {
    const already = await checkItems(selection.items.filter((i) => !i.securityModule), realRunner());
    const done = already.filter((c) => c.status === "ok").map((c) => c.id);
    if (done.length) {
      // Reconcile previously failed items that now pass their check (spec 0064, #75).
      const reconciled = reconcileSelectionStatus(
        m.selection,
        done.map((id) => ({ id, status: "ok" as const })),
      );
      if (reconciled.changed) {
        m.selection = reconciled.items;
        const stored = readState<Record<string, unknown>>("selection.json", {});
        writeState("selection.json", { ...stored, items: reconciled.items });
      }
      alreadyInstalled = selection.items.filter((i) => done.includes(i.id));
      selection = { items: selection.items.filter((i) => !done.includes(i.id)), skipped: [...selection.skipped, ...done.map((id) => ({ id, reason: "already installed with the pinned version (use --force to reinstall)" }))] };
    }
  }
  const user = currentUser();
  const plan = autoPlan({
    inventory: m.inventory,
    edition: manifest.edition,
    system: m.system,
    arch: String(m.detected.arch),
    distro: m.detected.distro,
    variant: m.detected.variant,
    user: user.username,
    userHasKey: hasAuthorizedKey(user.homedir),
    initDone: true,
    memoryGb: totalMemoryGb(),
    answers: resolveAnswers({}, {}),
    selection,
    createdNopasswd: false,
    shell: selection.items.some((i) => ["zsh", "tmux", "tpm", "starship", "oh-my-zsh"].includes(i.id)),
    agentAliases: agentAliasesEnabled(m.config),
    legacy: detectV1Here(user.homedir),
    tailscaleInstalled: selection.items.some((i) => i.id === "tailscale") || m.selection.some((s) => s.id === "tailscale") || Boolean(Bun.which("tailscale")),
  });
  const unpinned = new Set(chosen.map((c) => c.id));
  const pathSteps = alreadyInstalledPathSteps(alreadyInstalled, m.system, { home: user.homedir });
  const steps = [
    ...(selection.items.length ? plan.steps.filter((s) => s.id !== "git-identity") : []),
    ...pathSteps,
  ].map((s) => (unpinned.has(s.id) ? { ...s, description: `${s.description} (${UNPINNED_NOTE})` } : s));
  const securityRefusal = await confirmSecurity(ctx, m.detected, plan.security && steps.length > 0, dryRun);
  if (typeof securityRefusal !== "boolean") return securityRefusal;
  for (const s of selection.skipped) if (!ctx.json) ctx.stderr(`- ${s.id}: ${s.reason}`);
  for (const i of selection.items) {
    const elsewhere = otherManagerPath(i, m.system);
    if (elsewhere && !ctx.json) ctx.stderr(`! ${i.id}: another copy exists at ${elsewhere}; SetupVibe installs its own through mise and leaves that one in place. Check which comes first in PATH.`);
  }
  const languages = chosen.map((c) => ({ id: c.id, choice: formatChoice(c.choice), version: c.version, recommended: c.recommended, pinned: c.pinned }));
  const result = await executePlan(ctx, "install", steps, { items: selection.items.map((i) => i.id), skipped: selection.skipped, ...(languages.length ? { languages } : {}) });
  if (!dryRun && !result.results) return result;
  if (!dryRun && selection.items.length) {
    const checked = await checkItems(selection.items.filter((i) => !i.securityModule), realRunner());
    const added = selection.items.map((i) => ({ id: i.id, version: i.version, status: checked.find((c) => c.id === i.id)?.status ?? ("ok" as const) }));
    writeState("selection.json", { items: recordInstalled(m.selection, added) });
    if (checked.some((c) => c.status === "fail")) return { ...result, code: ExitCode.PARTIAL, data: { ...(result.data as object), checks: checked } };
  }
  return result;
}

/** Instalação, atualização e importação passam pelo mesmo plano de itens do inventário. */
export function installExitCodes(): ExitCode[] {
  const codes: ExitCode[] = [ExitCode.PARTIAL, ExitCode.CONFIG, ExitCode.UNSUPPORTED_SYSTEM, ExitCode.SUDO_PASSWORD];
  if (manifest.edition === "server") codes.push(ExitCode.INTERRUPTED);
  return codes;
}

const installCommand: Command = {
  name: "install",
  description: "Install inventory items, or an app outside the inventory with --external.",
  arguments: [{ name: "items", description: "Item ids, or one mise tool with --external (tool or tool@version).", required: true, variadic: true }],
  options: [
    { name: "--external", description: "Install a mise tool that is not in the inventory; the version is pinned and recorded in external.json." },
    { name: "--force", description: "Reinstall items that already pass their check." },
    DRY_RUN_OPTION,
    CONFIRM_SECURITY_OPTION,
    ...NETWORK_OPTIONS,
  ],
  get exitCodes() { return [...installExitCodes(), ExitCode.NOT_FOUND]; },
  examples: [`${manifest.bin} install docker`, `${manifest.bin} install go rust --dry-run`, `${manifest.bin} install --external terraform@1.13.4`],
  run: async (ctx) => {
    const m = machine(true);
    if (isResult(m)) return m;
    if (!ctx.options.external) return installItems(ctx, m, ctx.args, Boolean(ctx.options.force));
    if (manifest.edition === "omarchy") return { code: ExitCode.USAGE, data: {}, text: "✗ Omarchy manages the global mise configuration. Use mise directly for tools outside SetupVibe’s inventory." };

    if (ctx.args.length !== 1 || !MISE_TOOL.test(ctx.args[0]!)) return { code: ExitCode.USAGE, data: {}, text: "✗ --external takes one mise tool, such as terraform or terraform@1.13.4." };
    const { tool, version: given } = splitToolSpec(ctx.args[0]!);
    let version = given;
    if (!version) {
      const latest = await realRunner().exec({ argv: [`${currentUser().homedir}/.local/bin/mise`, "latest", tool] });
      version = latest.stdout.trim();
      if (latest.code !== 0 || !version) return { code: ExitCode.NOT_FOUND, data: { tool }, text: `✗ mise does not know ${tool}.` };
    }
    const result = await executePlan(ctx, "install-external", [externalInstallStep(tool, version)], { tool, version });
    if (!ctx.options["dry-run"] && result.code === ExitCode.SUCCESS) {
      const apps = readState<{ apps?: ExternalApp[] }>("external.json", {}).apps ?? [];
      writeState("external.json", { apps: [...apps.filter((a) => a.tool !== tool), { tool, version, installedAt: new Date().toISOString() }] });
    }
    return result;
  },
};

const removeCommand: Command = {
  name: "remove",
  description: "Remove inventory items, or an app installed with install --external.",
  arguments: [{ name: "items", description: "Item ids, or one tool with --external.", required: true, variadic: true }],
  options: [
    { name: "--external", description: "Remove an app installed outside the inventory." },
    { name: "--include-native", description: "Also remove packages installed by the system package manager." },
    { name: "--force", description: "Remove even when other selected items require it, or when init found the item on the machine before SetupVibe." },
    { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." },
    DRY_RUN_OPTION,
  ],
  exitCodes: [ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM, ExitCode.INTERRUPTED, ExitCode.SUDO_PASSWORD, ExitCode.NOT_FOUND],
  examples: [`${manifest.bin} remove go --yes`, `${manifest.bin} remove docker --include-native --dry-run`, `${manifest.bin} remove --external terraform --yes`],
  run: async (ctx) => {
    const m = machine(false);
    if (isResult(m)) return m;
    const dryRun = Boolean(ctx.options["dry-run"]);
    const ask = async (what: string): Promise<Result | undefined> => {
      if (dryRun || ctx.options.yes) return undefined;
      if (!ctx.interactive) return { code: ExitCode.USAGE, data: {}, text: "✗ Removal needs confirmation. Pass --yes in non-interactive runs." };
      return (await confirm(`Remove ${what}?`)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
    };

    if (ctx.options.external) {
      if (manifest.edition === "omarchy") return { code: ExitCode.USAGE, data: {}, text: "✗ Omarchy manages the global mise configuration. Use mise directly for tools outside SetupVibe’s inventory." };
      const tool = ctx.args[0]!;
      const apps = readState<{ apps?: ExternalApp[] }>("external.json", {}).apps ?? [];
      if (!apps.some((a) => a.tool === tool)) return { code: ExitCode.NOT_FOUND, data: { tool }, text: `✗ ${tool} was not installed with install --external.` };
      const stop = await ask(tool);
      if (stop) return stop;
      const result = await executePlan(ctx, "remove-external", [externalRemoveStep(tool)], { tool });
      if (!dryRun && result.code === ExitCode.SUCCESS) writeState("external.json", { apps: apps.filter((a) => a.tool !== tool) });
      return result;
    }

    const unknown = ctx.args.filter((id) => !m.inventory.items.some((i) => i.id === id));
    if (unknown.length) return { code: ExitCode.USAGE, data: { unknown }, text: `✗ Unknown items: ${unknown.join(", ")}` };
    const selectedIds = m.selection.map((s) => s.id);
    if (!ctx.options.force) {
      const blocked = ctx.args.map((id) => ({ id, by: dependentsOf(id, selectedIds.filter((s) => !ctx.args.includes(s)), m.inventory) })).filter((b) => b.by.length);
      if (blocked.length) return { code: ExitCode.USAGE, data: { blocked }, text: blocked.map((b) => `✗ ${b.id} is required by ${b.by.join(", ")}. Remove those too, or pass --force.`).join("\n") };
    }
    // Items init found on the machine stay unless --force: SetupVibe did not install them.
    const adopted = ctx.options.force ? [] : m.selection.filter((s) => s.adopted && ctx.args.includes(s.id)).map((s) => s.id);
    const items = m.inventory.items.filter((i) => ctx.args.includes(i.id) && !adopted.includes(i.id));
    const plan = removePlan(items, m.system, { includeNative: Boolean(ctx.options["include-native"]) });
    plan.refused.push(...adopted.map((id) => ({ id, reason: "was on the machine before SetupVibe; pass --force to remove it" })));
    for (const r of plan.refused) if (!ctx.json) ctx.stderr(`- ${r.id}: ${r.reason}`);
    if (!plan.steps.length) return { code: plan.refused.length ? ExitCode.PARTIAL : ExitCode.SUCCESS, data: { refused: plan.refused }, text: "Nothing removed." };
    const stop = await ask(plan.steps.map((s) => s.id).join(", "));
    if (stop) return stop;
    const result = await executePlan(ctx, "remove", plan.steps, { refused: plan.refused });
    if (!dryRun) {
      const removed = (result.results ?? []).filter((r) => r.status === "ok").map((r) => r.id);
      writeState("selection.json", { items: dropFromSelection(m.selection, removed) });
    }
    return plan.refused.length && result.code === ExitCode.SUCCESS ? { ...result, code: ExitCode.PARTIAL } : result;
  },
};

const updateCommand: Command = {
  name: "update",
  description: "Update the selected items whose pinned version changed in this SetupVibe's inventory.",
  // Optional ids (spec 0034): the Inventory of the TUI and the web update only the marked items.
  arguments: [{ name: "items", description: "Item ids to update; without them, every selected item whose pinned version changed.", variadic: true }],
  options: [DRY_RUN_OPTION, CONFIRM_SECURITY_OPTION, ...NETWORK_OPTIONS],
  get exitCodes() { return installExitCodes(); },
  examples: [`${manifest.bin} update --dry-run`, `${manifest.bin} update`, `${manifest.bin} update node --dry-run`],
  run: async (ctx) => {
    const m = machine(true);
    if (isResult(m)) return m;
    // Spec 0077: latest and a line move with mise; resolve them before comparing.
    const resolved = await chosenVersions(m, m.selection.map((s) => s.id));
    if (isResult(resolved) && !ctx.json) ctx.stderr(`! ${(resolved.data as { error: string }).error}`);
    const effective = isResult(resolved) ? m.inventory : { ...m.inventory, items: m.inventory.items.map((i) => resolved.inventory.items.find((r) => r.id === i.id && resolved.chosen.some((c) => c.id === i.id)) ?? i) };
    // Spec 0116: an update of everything leaves the opt-in items out; they update only by name.
    const all = outdatedItems(m.selection, effective).filter((o) => !o.item.optInOnly || ctx.args.includes(o.item.id));
    const outdated = ctx.args.length ? all.filter((o) => ctx.args.includes(o.item.id)) : all;
    const current = ctx.args.filter((id) => !outdated.some((o) => o.item.id === id));
    if (current.length && !ctx.json) ctx.stderr(`${color.ok("✓")} Already matching the inventory or not selected: ${current.join(", ")}`);
    if (!outdated.length) return { data: { outdated: [] }, text: `${color.ok("✓")} Every selected item matches the inventory.` };
    if (!ctx.json) for (const o of outdated) ctx.stderr(`↑ ${o.item.id}: ${o.from} → ${o.to}`);
    const result = await installItems(ctx, m, outdated.map((o) => o.item.id), true);
    return { ...result, data: { ...(result.data as object), outdated: outdated.map((o) => ({ id: o.item.id, from: o.from, to: o.to })) } };
  },
};

/** Installs explicit items after the usual checks; used by config import. */
export async function installItemsFor(ctx: Context, ids: string[], force = false): Promise<Result> {
  const m = machine(true);
  if (isResult(m)) return m;
  return installItems(ctx, m, ids, force);
}

/** O mise global da Omarchy pertence à distribuição. */
export function inventoryCommands(): Command[] {
  if (manifest.edition !== "omarchy") return [listCommand, showCommand, installCommand, removeCommand, updateCommand];
  const inventoryOnly = (command: Command, description: string): Command => ({
    ...command,
    description,
    arguments: [{ name: "items", description: "Inventory item ids.", required: true, variadic: true }],
    options: command.options?.filter(option => option.name !== "--external"),
    examples: command.examples?.filter(example => !example.includes("--external")),
    exitCodes: command.exitCodes?.filter(code => code !== ExitCode.NOT_FOUND),
  });
  return [
    listCommand,
    showCommand,
    inventoryOnly(installCommand, "Install inventory items and their dependencies."),
    inventoryOnly(removeCommand, "Remove inventory items."),
    updateCommand,
  ];
}

/** Re-exported for tests. */
export { runSteps };
