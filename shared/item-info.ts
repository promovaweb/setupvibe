/**
 * Sheet of one inventory item (spec 0052).
 *
 * The Inventory knew the status, the versions, the method and the site of an
 * item. The sheet adds what the drawer of the web, the item screen of the TUI,
 * `show <id>`, `GET /api/v1/inventory/{id}` and the `item` tool of the MCP
 * show from the same function:
 *
 * - the long description and the documentation link of the catalog;
 * - the items it requires and the items of the edition that require it;
 * - the install bundles of the edition that hold it (spec 0051);
 * - when SetupVibe installed or updated it: the `at` of selection.json, or
 *   the last `ok` event of the item in the run logs, or null;
 * - where its program is, looked up in PATH by the first word of its check,
 *   without running it;
 * - the terminal command of its main action.
 *
 * Nothing here changes the machine.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import type { EditionId } from "./core/app/edition.ts";
import { manifest } from "./core/app/manifest.ts";
import { bundlesFor, hasBundles } from "./bundles.ts";
import { guideOf, type ItemGuide } from "./guides.ts";
import { itemStatus, statusWithOrigin } from "./commands/inventory.ts";
import type { Inventory, Item, Localized, System, VersionPolicy } from "./inventory.ts";
import { resolveInstall } from "./inventory.ts";
import type { SelectedItem } from "./ops/inventory-ops.ts";
import { statePath } from "./state/store.ts";
import { effectiveInventory, languageRows, type LanguageRow } from "./languages.ts";

/** An item linked to another one, with its status on this machine. */
export interface ItemRelation {
  id: string;
  name: string;
  status: string;
}

/** Action of the Inventory over an item, in the order of the buttons (spec 0042). */
export type ItemAction = "install" | "update" | "remove";

export interface ItemInfo {
  id: string;
  /** Spec 0077: the version choice of a language installed by mise (recommended, latest, line, exact). */
  language?: LanguageRow;
  name: string;
  category: string;
  categoryName: Localized;
  description: Localized;
  details: Localized;
  homepage: string;
  docs?: string;
  status: string;
  method: string;
  version: string;
  versionPolicy: VersionPolicy;
  /** Version recorded when SetupVibe installed it. */
  installed?: string;
  /** Path of a copy installed by another manager. */
  elsewhere?: string;
  /** When SetupVibe installed or updated it, ISO 8601; null when nothing recorded it. */
  installedAt: string | null;
  installedAtSource: "selection" | "log" | null;
  /** Path of its program in PATH; null when the item has no program or it is not found. */
  binary: string | null;
  /** Command used by SetupVibe to verify the installation of this item (spec 0072). */
  verify: string;
  /** Embedded bilingual usage guide, when available (spec 0072). */
  guide?: ItemGuide;
  requires: ItemRelation[];
  requiredBy: ItemRelation[];
  bundles: Array<{ id: string; name: Localized }>;
  actions: ItemAction[];
  /** Terminal command of the main action, or of `show` when no action applies. */
  command: string;
}

export interface ItemInfoContext {
  edition: EditionId;
  inventory: Inventory;
  system: System;
  headless: boolean;
  selection: SelectedItem[];
}

/** Words of a check that are not the program of the item. */
const NOT_A_PROGRAM = new Set(["test", "command", "systemctl", "loginctl", "swapon", "timedatectl", "fc-list", "["]);
/** Items whose check calls a program of another package (build-deps checks git). */
const CHECKED_BY_ANOTHER = new Set(["build-deps"]);
/** Methods that install no program of their own. */
const NO_PROGRAM_METHODS = new Set(["config", "compose", "unsupported"]);

/** Folders searched besides PATH: the service may start with a shorter PATH than the shell of the person. */
function searchPath(): string {
  const home = homedir();
  const extra = [join(home, ".local", "share", "mise", "shims"), join(home, ".local", "bin"), "/usr/local/bin", "/usr/bin", "/usr/sbin", "/sbin", "/opt/homebrew/bin"];
  return [...(process.env.PATH ?? "").split(delimiter), ...extra].filter(Boolean).join(delimiter);
}

/** Replaceable in tests. */
export const itemInfoDeps = {
  which: (name: string): string | null => Bun.which(name, { PATH: searchPath() }) ?? null,
  /** Run log files, newest first. */
  logs: (): string[] => {
    const dir = statePath("logs");
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((file) => file.endsWith(".log")).sort().reverse();
  },
};

/** Actions each status allows; the same rule as `actionsFor` of the TUI. */
function actionsOf(status: string): ItemAction[] {
  const actions: ItemAction[] = [];
  if (["available", "failed", "other"].includes(status)) actions.push("install");
  if (status === "outdated") actions.push("update");
  if (["installed", "outdated", "failed"].includes(status)) actions.push("remove");
  return actions;
}

/** Program of an item: the first word of its check, looked up in PATH. */
function binaryOf(item: Item, method: string): string | null {
  if (NO_PROGRAM_METHODS.has(method) || CHECKED_BY_ANOTHER.has(item.id)) return null;
  const first = item.verify.command.trim().split(/\s+/)[0] ?? "";
  if (!first || NOT_A_PROGRAM.has(first) || first.includes("/") || first.includes("$")) return null;
  return itemInfoDeps.which(first);
}

/** Time of the last `ok` event of the item in the run logs (at most 100 files). */
function loggedAt(id: string): string | null {
  for (const file of itemInfoDeps.logs().slice(0, 100)) {
    let text: string;
    try {
      text = readFileSync(statePath("logs", file), "utf8");
    } catch {
      continue;
    }
    let found: string | null = null;
    for (const line of text.split("\n")) {
      if (!line.includes(`"${id}"`)) continue;
      try {
        const event = JSON.parse(line) as { time?: string; item?: string; status?: string; action?: string };
        if (event.item === id && event.status === "ok" && event.action !== "remove" && event.time) found = event.time;
      } catch {
        // A line that is not JSON is skipped, as in the Logs module.
      }
    }
    if (found) return found;
  }
  return null;
}

/**
 * The relations of every item of an edition: what each one requires, what
 * requires it and the bundles that hold it, by id. Used by `list --json`.
 */
export function itemRelations(edition: EditionId, inventory: Inventory): (id: string) => { requires: string[]; requiredBy: string[]; bundles: string[] } {
  const bundles = hasBundles(edition) ? bundlesFor(edition, inventory) : [];
  const ids = new Set(inventory.items.map((item) => item.id));
  return (id) => ({
    requires: (inventory.items.find((item) => item.id === id)?.requires ?? []).filter((r) => ids.has(r)),
    requiredBy: inventory.items.filter((item) => (item.requires ?? []).includes(id)).map((item) => item.id),
    bundles: bundles.filter((bundle) => bundle.items.includes(id)).map((bundle) => bundle.id),
  });
}

/** Sheet of one item of the edition; undefined when the inventory has no such id. */
export function itemInfo(id: string, base: ItemInfoContext): ItemInfo | undefined {
  // Spec 0077: the sheet shows and judges the version of the language choice.
  const ctx = { ...base, inventory: effectiveInventory(base.inventory, base.edition, base.system, base.selection) };
  const language = languageRows(base.inventory, base.edition, base.system, base.selection).find((row) => row.id === id);
  const item = ctx.inventory.items.find((entry) => entry.id === id);
  if (!item) return undefined;
  const { status, elsewhere } = statusWithOrigin(item, ctx.system, ctx.headless, ctx.selection);
  const entry = resolveInstall(item, ctx.system);
  const method = entry ? (entry.method === "mise" ? `mise ${(entry.tool ?? item.id).replaceAll("{version}", item.version)}` : entry.method) : "-";
  const selected = ctx.selection.find((s) => s.id === id);
  const relation = (other: Item): ItemRelation => ({ id: other.id, name: other.name, status: itemStatus(other, ctx.system, ctx.headless, ctx.selection) });
  const byId = new Map(ctx.inventory.items.map((entry) => [entry.id, entry]));
  const category = ctx.inventory.categories.find((c) => c.id === item.category);
  const bundles = hasBundles(ctx.edition) ? bundlesFor(ctx.edition, ctx.inventory).filter((b) => b.items.includes(id)) : [];
  const logged = selected?.at ? null : selected || status === "installed" ? loggedAt(id) : null;
  const actions = actionsOf(status);
  const guide = guideOf(item.id);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    categoryName: category?.name ?? { en: item.category, "pt-BR": item.category },
    description: item.description,
    details: item.details,
    homepage: item.homepage,
    ...(item.docs ? { docs: item.docs } : {}),
    status,
    method,
    version: item.version,
    versionPolicy: item.versionPolicy,
    ...(language ? { language } : {}),
    ...(selected ? { installed: selected.version } : {}),
    ...(elsewhere ? { elsewhere } : {}),
    installedAt: selected?.at ?? logged,
    installedAtSource: selected?.at ? "selection" : logged ? "log" : null,
    binary: binaryOf(item, entry?.method ?? "unsupported"),
    verify: item.verify.command,
    ...(guide ? { guide } : {}),
    requires: (item.requires ?? []).flatMap((r) => (byId.has(r) ? [relation(byId.get(r)!)] : [])),
    requiredBy: ctx.inventory.items.filter((other) => (other.requires ?? []).includes(id)).map(relation),
    bundles: bundles.map((b) => ({ id: b.id, name: b.name })),
    actions,
    command: `${manifest.bin} ${ctx.edition} ${actions[0] ?? "show"} ${id}`,
  };
}
