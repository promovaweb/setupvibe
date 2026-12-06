/**
 * Registers the Remote, macOS, Windows and WSL editions from the development
 * base of `platforms/base.ts`, without building any of them from another
 * edition.
 *
 * Each inventory resolves the install entry of every base item per target
 * system:
 *
 * | Edition | Systems | Items |
 * | --- | --- | --- |
 * | `remote` | debian, ubuntu, wsl | base items without `gui` flags and without the security module |
 * | `macos` | macos | base items with a macOS entry |
 * | `windows` | windows | the native kit of `platforms/native/catalog.ts`: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript and Tailscale, plus the public Promovaweb CLIs with a Windows asset |
 * | `wsl` | windows | only the `wsl` item |
 *
 * The Linux edition (`linux/src/edition.ts`) keeps the base as stored,
 * narrowed to its systems. Omarchy and Server keep their own inventories. The
 * optional Promovaweb catalog joins Remote, macOS and Omarchy and follows the
 * install rules of each edition; the Windows kit adds it itself, installed by
 * the npm of the session.
 */
import { edition, registerEdition } from "../shared/core/app/edition.ts";
import { withEcosystemInventory } from "../shared/ecosystem/catalog.ts";
import type { Inventory } from "../shared/inventory.ts";
import { remoteDocs } from "../remote/src/docs.ts";
import { developmentCatalog } from "./base.ts";
import { windowsNativeCatalog } from "./native/catalog.ts";
import { macosDocs } from "./macos/docs.ts";
import { windowsDocs } from "./windows/docs.ts";
import { wslDocs } from "./wsl/docs.ts";

registerEdition({
  id: "remote", title: "SetupVibe Remote",
  description: "Remote development environment on Debian and Ubuntu.",
  docs: remoteDocs,
  inventory: developmentCatalog("remote", ["debian", "ubuntu", "wsl"]),
});
registerEdition({
  id: "macos", title: "SetupVibe macOS",
  description: "Development environment on macOS for Intel and Apple Silicon.",
  docs: macosDocs,
  inventory: developmentCatalog("macos", ["macos"]),
});
registerEdition({
  id: "windows", title: "SetupVibe Windows",
  description: "Development tools on Windows x64 clients. To manage distributions, use setupvibe wsl.",
  docs: windowsDocs,
  inventory: windowsNativeCatalog(developmentCatalog("windows", ["windows"])),
});
registerEdition({
  id: "wsl", title: "SetupVibe WSL",
  description: "Manages WSL 2 on the Windows host. To install Linux tools, run setupvibe remote inside the distribution.",
  docs: wslDocs,
  inventory: developmentCatalog("wsl", ["windows"]),
});

// The Promovaweb catalog is optional: `auto` never selects its category.
for (const id of ["remote", "macos", "omarchy"] as const) {
  const definition = edition(id);
  registerEdition({ ...definition, inventory: withEcosystemInventory(definition.inventory as Inventory) });
}
