/**
 * Development base shared by the Linux, Remote, macOS, Windows and WSL
 * editions (spec 0026).
 *
 * The development catalog lives in one file, `linux/inventory.json`, with the
 * install entries of every system SetupVibe supports for development. No
 * edition is built from another one: each edition takes this base and keeps
 * only its own systems.
 *
 * | Export | Use |
 * | --- | --- |
 * | `DEVELOPMENT_INVENTORY` | the catalog as stored, with every system, profile, category and repository |
 * | `LINUX_SYSTEMS` | Linux systems with a graphical session served by the `linux` edition |
 * | `baseInventory(id, systems)` | the base narrowed to the edition id and its systems, items and install entries unchanged |
 * | `developmentCatalog(id, systems)` | the base with the install entries resolved per system and the items of each edition |
 */
import type { EditionId } from "../shared/core/app/edition.ts";
import { flagsFor, resolveInstall, type Inventory, type Item, type System } from "../shared/inventory.ts";
import inventory from "../linux/inventory.json" with { type: "json" };

/** The development catalog as stored in `linux/inventory.json`. */
export const DEVELOPMENT_INVENTORY = inventory as unknown as Inventory;

/** Systems of the `linux` edition: Debian, Ubuntu, Linux Mint, Zorin, the Arch family (spec 0075) and the Universal Blue images (spec 0079). */
export const LINUX_SYSTEMS: readonly System[] = ["ubuntu", "debian", "mint", "zorin", "arch", "bluefin"];

/** Base items the native Windows kit is built from (`windowsNativeCatalog` replaces their install entries). */
const WINDOWS_KIT = new Set(["build-deps", "node", "tailscale", "dotnet"]);

/**
 * The base for one edition with every item and install entry as stored, so
 * the edition keeps the security module and the family entries
 * (`debian-family`, `linux`, `unix`, `all`).
 */
export function baseInventory(id: EditionId, systems: readonly System[]): Inventory {
  return { ...DEVELOPMENT_INVENTORY, edition: id, systems: [...systems] };
}

/**
 * Resolves the install entries per system before filtering profiles,
 * categories and repositories. Remote drops items flagged `gui`, Windows keeps
 * the native kit, WSL keeps only the `wsl` item and none of them takes the
 * security module.
 */
export function developmentCatalog(id: EditionId, systems: System[]): Inventory {
  const base = DEVELOPMENT_INVENTORY;
  const items: Item[] = [];
  for (const item of base.items) {
    if (id === "windows" && !WINDOWS_KIT.has(item.id)) continue;
    if (id === "wsl" && item.id !== "wsl") continue;
    if (item.securityModule) continue;
    const install: Item["install"] = {};
    for (const system of systems) {
      const entry = resolveInstall(item, system);
      if (!entry || entry.method === "unsupported") continue;
      if (id === "remote" && flagsFor(item, system).includes("gui")) continue;
      install[system] = entry;
    }
    if (Object.keys(install).length) items.push({ ...item, install });
  }
  const ids = new Set(items.map((item) => item.id));
  const profiles = Object.fromEntries(Object.entries(base.profiles).map(([name, profile]) =>
    [name, { ...profile, items: profile.items.filter((item) => ids.has(item)) }]));
  const repositories = Object.fromEntries(Object.entries(base.repositories).filter(([name]) =>
    items.some((item) => Object.values(item.install).some((entry) => entry.repository === name))));
  return {
    ...base, edition: id, systems, items, profiles, repositories,
    categories: base.categories.filter((category) => items.some((item) => item.category === category.id)),
  };
}
