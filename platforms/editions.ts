import { windowsNativeCatalog } from "./native/catalog.ts";
import { withEcosystemInventory } from "../shared/ecosystem/catalog.ts";
/** Registra os catálogos específicos sem alterar o inventário histórico do Desktop. */
import { edition, registerEdition, type EditionId } from "../shared/core/app/edition.ts";
import { flagsFor, resolveInstall, type Inventory, type Item, type System } from "../shared/inventory.ts";

const desktop = edition("desktop");
const base = desktop.inventory as Inventory;
const windowsKit = new Set(["build-deps", "mise", "node", "typescript", "pnpm", "tailscale", "windows-essentials", "ripgrep", "jq", "gh", "skills"]);

const typescript: Item = {
  id: "typescript", name: "TypeScript", category: "languages",
  description: { en: "TypeScript compiler for Node.js.", "pt-BR": "Compilador TypeScript para Node.js." },
  homepage: "https://www.typescriptlang.org/", version: "7.0.2", versionPolicy: "exact",
  default: false, requires: ["node"], install: { windows: { method: "mise", tool: "npm:typescript" } },
  verify: { command: "tsc --version", expect: "7.0.2" },
};

/** Resolve as entradas por SO antes de filtrar perfis, categorias e repositórios. */
function catalog(id: EditionId, systems: System[]): Inventory {
  const items: Item[] = [];
  for (const item of [...base.items, typescript]) {
    if (id === "windows" && !windowsKit.has(item.id)) continue;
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
  const ids = new Set(items.map(item => item.id));
  const profiles = Object.fromEntries(Object.entries(base.profiles).map(([name, profile]) =>
    [name, { ...profile, items: profile.items.filter(item => ids.has(item)) }]));
  const repositories = Object.fromEntries(Object.entries(base.repositories).filter(([name]) =>
    items.some(item => Object.values(item.install).some(entry => entry.repository === name))));
  return {
    ...base, edition: id, systems, items, profiles, repositories,
    categories: base.categories.filter(category => items.some(item => item.category === category.id)),
  };
}

/** Os tópicos CLI e inventário recebem a referência gerada pelo núcleo após este texto. */
function platformDocs(id: "windows" | "wsl" | "macos", pt: string, en: string): typeof desktop.docs {
  const bin = "setupvibe " + id;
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
  description: "Ambiente de desenvolvimento no macOS para Intel e Apple Silicon.",
  docs: platformDocs("macos", "Ambiente de desenvolvimento no macOS para Intel e Apple Silicon.", "Development environment for Intel and Apple Silicon Macs."),
  inventory: catalog("macos", ["macos"]),
});
registerEdition({
  ...desktop, id: "windows", title: "SetupVibe Windows",
  description: "Git, Node.js, TypeScript e Tailscale no Windows x64. Para administrar distros, use setupvibe wsl.",
  docs: platformDocs("windows", "Ambiente nativo no Windows cliente x64. Para administrar distros, use setupvibe wsl.", "Native environment for Windows x64 clients. Use setupvibe wsl to manage distributions."),
  inventory: windowsNativeCatalog(catalog("windows", ["windows"])),
});
registerEdition({
  ...desktop, id: "wsl", title: "SetupVibe WSL",
  description: "Administra WSL 2 no host Windows. Para instalar ferramentas Linux, use setupvibe remote dentro da distro.",
  docs: platformDocs("wsl", "Administre as distros no host Windows. No Debian convidado, use setupvibe remote para preparar o stack.", "Manage distributions from the Windows host. Run setupvibe remote inside the Debian guest to prepare its stack."),
  inventory: catalog("wsl", ["windows"]),
});


// O catálogo de ferramentas é optativo e usa as regras de instalação da edição.
for (const id of ["remote", "macos", "omarchy"] as const) {
  const definition = edition(id);
  registerEdition({ ...definition, inventory: withEcosystemInventory(definition.inventory as Inventory) });
}
