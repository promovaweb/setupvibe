/**
 * Install bundles: `bundle list`, `bundle show` and `bundle install` (spec 0051).
 *
 * A bundle is a named, ordered group of inventory items (`shared/bundles.json`).
 * Listing and showing read the same statuses as `list`; installing hands the
 * items still missing to the inventory install of this edition, so the plan,
 * the confirmation of the security modules, the dry run, the selection and the
 * exit codes are the ones of `install`. There is no other install path.
 * Installing a complete bundle does nothing and exits 0.
 *
 * The command is `bundle`, not `pack`: the Omarchy edition already has
 * `pack`, for the Omarchy packages (DEC-001).
 */
import { manifest } from "../core/app/manifest.ts";
import { edition } from "../core/app/edition.ts";
import type { EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { color } from "../core/cli/format.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import type { Inventory, System } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { readState } from "../state/store.ts";
import { inventoryModel } from "../tui/model.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { bundlesFor, bundleView, hasBundles, installTargets, resolveBundleId, type BundleRow, type BundleState, type BundleView } from "../bundles.ts";
import { installExitCodes, installItemsFor } from "./inventory.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { CONFIRM_SECURITY_OPTION } from "./security.ts";
import { NETWORK_OPTIONS } from "../exec/network.ts";

/** Replaceable pieces, so the tests record the install instead of running it. */
export const bundleDeps = {
  /**
   * Installs explicit inventory items with the options of the context through
   * the `install` command of this edition (DEC-006), so an edition that
   * replaces `install` keeps its own plan. Loaded on demand: the command
   * tree imports this file.
   */
  install: async (ctx: Context, ids: string[]): Promise<Result> => {
    const { root } = await import("../core/cli/commands.ts");
    const install = root.subcommands?.find((cmd) => cmd.name === "install");
    if (!install?.run) return installItemsFor(ctx, ids, Boolean(ctx.options.force));
    return (await install.run({ ...ctx, args: ids, path: ["install"] })) as Result;
  },
};

/** The bundles of an edition with the state of each item on this system. */
export function bundleViews(id: EditionId, inventory: Inventory, system: System, headless: boolean, selection: readonly SelectedItem[], language: "pt-BR" | "en" = "en"): BundleView[] {
  const rows: BundleRow[] = inventoryModel(inventory, system, headless, [...selection], language).flatMap((category) =>
    category.rows.map((row) => ({ id: row.item.id, name: row.item.name, status: row.status, version: row.item.version, method: row.method, ...(row.installed ? { installed: row.installed } : {}) })),
  );
  return bundlesFor(id, inventory).map((bundle) => bundleView(bundle, rows, language));
}

const STATE_WORDS: Record<BundleState, string> = { complete: "complete", partial: "partial", missing: "not installed", attention: "needs attention", unavailable: "unavailable" };

function stateMark(state: BundleState): string {
  if (state === "complete") return color.ok("●");
  if (state === "attention") return color.warn("●");
  if (state === "partial") return color.warn("◐");
  return color.dim("○");
}

/** The views of this edition, or the Result to print when the system is not supported. */
function views(): BundleView[] | Result {
  const inventory = edition().inventory as Inventory;
  const detected = detectSystem(inventory.systems);
  if (!detected.system || detected.unsupportedReason) {
    return { code: ExitCode.UNSUPPORTED_SYSTEM, data: { system: detected }, text: `✗ ${detected.unsupportedReason ?? "unsupported system"}` };
  }
  const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}).items ?? [];
  return bundleViews(manifest.edition as EditionId, inventory, detected.system, detected.headless, selection, "en");
}

const isResult = (value: BundleView[] | Result): value is Result => !Array.isArray(value);

/** Summary fields of a bundle, without its items. */
const summary = (v: BundleView) => ({ id: v.id, name: v.name, description: v.description, icon: v.icon, total: v.total, done: v.done, missing: v.missing, outdated: v.outdated, failed: v.failed, state: v.state });

function find(all: BundleView[], id: string | undefined): BundleView | Result {
  const resolved = resolveBundleId(id);
  const found = all.find((v) => v.id === resolved);
  if (found) return found;
  const accepted = all.map((v) => v.id);
  return { code: ExitCode.NOT_FOUND, data: { id: id ?? null, accepted }, text: `✗ Unknown bundle "${id ?? ""}". Bundles of this edition: ${accepted.join(", ")}.` };
}
const isView = (value: BundleView | Result): value is BundleView => "items" in value && "state" in value;

const listCommand: Command = {
  name: "list",
  description: "Show the install bundles of this edition with the progress of each one.",
  exitCodes: [ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} bundle list`, `${manifest.bin} bundle list --json`],
  run: async () => {
    const all = views();
    if (isResult(all)) return all;
    return {
      data: { bundles: all.map(summary) },
      text: () =>
        all
          .map((v) => `  ${stateMark(v.state)} ${v.id.padEnd(12)} ${v.name.padEnd(24)} ${`${v.done}/${v.total}`.padStart(5)}  ${color.dim(STATE_WORDS[v.state])}${v.missing.length ? color.dim(` · missing: ${v.missing.join(", ")}`) : ""}`)
          .join("\n"),
    };
  },
};

const showCommand: Command = {
  name: "show",
  description: "Show the items of one bundle, in order, with the status of each one.",
  arguments: [{ name: "id", description: "Bundle id, as bundle list shows it.", required: true }],
  exitCodes: [ExitCode.NOT_FOUND, ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} bundle show laravel`, `${manifest.bin} bundle show ai --json`],
  run: async (ctx) => {
    const all = views();
    if (isResult(all)) return all;
    const found = find(all, ctx.args[0]);
    if (!isView(found)) return found;
    return {
      data: { bundle: found },
      text: () =>
        [
          `${found.name} · ${found.done}/${found.total} · ${STATE_WORDS[found.state]}`,
          color.dim(found.description),
          ...(found.details
            ? [
                "",
                `  Purpose: ${found.details.purpose}`,
                `  What it does: ${found.details.whatItDoes}`,
                `  Audience: ${found.details.audience}`,
                `  Included: ${found.details.included}`,
                `  Configures: ${found.details.configures}`,
                `  First steps: ${found.details.firstSteps}`,
              ]
            : []),
          "",
          ...found.items.map((i) => `  ${i.status === "installed" || i.status === "system" ? color.ok("●") : i.status === "outdated" || i.status === "failed" ? color.warn("●") : color.dim("○")} ${i.id.padEnd(24)} ${i.version.slice(0, 12).padEnd(13)} ${color.dim(i.status)}`),
        ].join("\n"),
    };
  },
};

const installCommand: Command = {
  name: "install",
  description: "Install the items of a bundle that are still missing, through the inventory install.",
  arguments: [{ name: "id", description: "Bundle id, as bundle list shows it.", required: true }],
  options: [
    { name: "--exclude", argument: { name: "items" }, description: "Items of the bundle to leave out, separated by commas." },
    { name: "--force", description: "Reinstall items that already pass their check." },
    DRY_RUN_OPTION,
    CONFIRM_SECURITY_OPTION,
    ...NETWORK_OPTIONS,
  ],
  get exitCodes() { return [...installExitCodes(), ExitCode.NOT_FOUND, ExitCode.USAGE]; },
  examples: [`${manifest.bin} bundle install laravel --dry-run`, `${manifest.bin} bundle install ai --exclude kimi,hermes`, `${manifest.bin} bundle install base`],
  run: async (ctx) => {
    const all = views();
    if (isResult(all)) return all;
    const found = find(all, ctx.args[0]);
    if (!isView(found)) return found;
    const excluded = String(ctx.options.exclude ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const outside = excluded.filter((id) => !found.items.some((i) => i.id === id));
    if (outside.length) return { code: ExitCode.USAGE, data: { outside, items: found.items.map((i) => i.id) }, text: `✗ Not in the ${found.id} bundle: ${outside.join(", ")}. Items: ${found.items.map((i) => i.id).join(", ")}.` };
    const targets = installTargets(found, excluded);
    const bundle = { id: found.id, name: found.name, targets, excluded, state: found.state };
    if (!targets.length) return { data: { bundle, steps: [] }, text: `${color.ok("✓")} ${found.name} is complete: nothing to install.` };
    const { exclude: _exclude, ...options } = ctx.options;
    const result = await bundleDeps.install({ ...ctx, options }, targets);
    return { ...result, data: { ...(result.data as object), bundle } };
  },
};

/** `bundle`, for the editions whose inventory offers bundles (not Windows nor WSL, DEC-002). */
export function bundleCommand(id: EditionId = manifest.edition as EditionId): Command | undefined {
  if (!hasBundles(id)) return undefined;
  return {
    name: "bundle",
    description: "Install bundles: named groups of inventory items, such as base, laravel or ai.",
    subcommands: [listCommand, showCommand, installCommand],
    examples: [`${manifest.bin} bundle list`, `${manifest.bin} bundle show laravel`, `${manifest.bin} bundle install laravel --dry-run`],
  };
}
