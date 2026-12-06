/**
 * Registers the macOS, Windows and WSL editions and narrows the Remote
 * inventory, without changing the historical Desktop inventory.
 *
 * Each inventory is derived from the Desktop one by resolving the install
 * entry of every item per target system:
 *
 * | Edition | Systems | Items |
 * | --- | --- | --- |
 * | `remote` | debian, ubuntu, wsl | Desktop items without `gui` flags and without the security module |
 * | `macos` | macos | Desktop items with a macOS entry |
 * | `windows` | windows | the native kit of `platforms/native/catalog.ts`: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript and Tailscale, plus the public Promovaweb CLIs with a Windows asset |
 * | `wsl` | windows | only the `wsl` item |
 *
 * Omarchy keeps its own inventory. The optional Promovaweb catalog joins
 * Remote, macOS and Omarchy and follows the install rules of each edition;
 * the Windows kit adds it itself, installed by the npm of the session.
 */
import { edition, registerEdition, type EditionDocs, type EditionId } from "../shared/core/app/edition.ts";
import { withEcosystemInventory } from "../shared/ecosystem/catalog.ts";
import { windowsNativeCatalog } from "./native/catalog.ts";
import { flagsFor, resolveInstall, type Inventory, type Item, type System } from "../shared/inventory.ts";

const desktop = edition("desktop");
const base = desktop.inventory as Inventory;

/** Desktop items the native Windows kit is built from (`windowsNativeCatalog` replaces their install entries). */
const WINDOWS_KIT = new Set(["build-deps", "node", "tailscale"]);

/** Resolves the install entries per system before filtering profiles, categories and repositories. */
function catalog(id: EditionId, systems: System[]): Inventory {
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

/** Short embedded documentation; the core appends the generated reference to the CLI topics. */
function platformDocs(id: "windows" | "wsl" | "macos", pt: string, en: string): Record<"pt-BR" | "en", EditionDocs> {
  const bin = `setupvibe ${id}`;
  return {
    "pt-BR": {
      overview: pt,
      cli: `Use ${bin} --help para listar os comandos desta edição.`,
      tui: `Abra ${bin} tui em um terminal. A tecla E abre a escolha de edição.`,
      mcp: `Inicie o servidor com ${bin} mcp. O campo edition seleciona a edição de cada chamada.`,
      config: `Consulte as preferências com ${bin} config list.`,
      exitCodes: desktop.docs["pt-BR"].exitCodes,
      troubleshooting: `Confira o host com ${bin} system --no-update-check. O código 11 indica um sistema incompatível.`,
      migration: `Consulte a preferência com setupvibe edition e confirme a troca com setupvibe edition set ${id}.`,
    },
    en: {
      overview: en,
      cli: `Run ${bin} --help to list commands for this edition.`,
      tui: `Open ${bin} tui in a terminal. Press E to select an edition.`,
      mcp: `Start the server with ${bin} mcp. The edition field selects the edition for each request.`,
      config: `Run ${bin} config list to inspect your settings.`,
      exitCodes: desktop.docs.en.exitCodes,
      troubleshooting: `Check the host with ${bin} system --no-update-check. Exit code 11 indicates an incompatible system.`,
      migration: `Run setupvibe edition to inspect your saved choice and setupvibe edition set ${id} to change it.`,
    },
  };
}

registerEdition({ ...edition("remote"), inventory: catalog("remote", ["debian", "ubuntu", "wsl"]) });
registerEdition({
  ...desktop, id: "macos", title: "SetupVibe macOS",
  description: "Development environment on macOS for Intel and Apple Silicon.",
  docs: platformDocs("macos", "Ambiente de desenvolvimento no macOS para Intel e Apple Silicon.", "Development environment for Intel and Apple Silicon Macs."),
  inventory: catalog("macos", ["macos"]),
});
registerEdition({
  ...desktop, id: "windows", title: "SetupVibe Windows",
  description: "Development tools on Windows x64 clients. To manage distributions, use setupvibe wsl.",
  docs: platformDocs("windows", "Ambiente nativo no Windows cliente x64. Para administrar distros, use setupvibe wsl.", "Native environment for Windows x64 clients. Use setupvibe wsl to manage distributions."),
  inventory: windowsNativeCatalog(catalog("windows", ["windows"])),
});
registerEdition({
  ...desktop, id: "wsl", title: "SetupVibe WSL",
  description: "Manages WSL 2 on the Windows host. To install Linux tools, run setupvibe remote inside the distribution.",
  docs: platformDocs("wsl", "Administre as distros no host Windows. No Debian convidado, use setupvibe remote para preparar o stack.", "Manage distributions from the Windows host. Run setupvibe remote inside the Debian guest to prepare its stack."),
  inventory: catalog("wsl", ["windows"]),
});

// The Promovaweb catalog is optional: `auto` never selects its category.
for (const id of ["remote", "macos", "omarchy"] as const) {
  const definition = edition(id);
  registerEdition({ ...definition, inventory: withEcosystemInventory(definition.inventory as Inventory) });
}
