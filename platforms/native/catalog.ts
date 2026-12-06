/**
 * Catalog of the Windows native kit. The install policy lives in the host
 * adapter (`windows.ts`); this file only describes the items.
 *
 * | Item | Provider on the machine |
 * | --- | --- |
 * | `powershell` | Windows PowerShell or PowerShell 7 already present |
 * | `openssh-client` | `OpenSSH.Client` Windows capability |
 * | `git`, `node`, `tailscale` | WinGet, or Chocolatey when WinGet is missing |
 * | `typescript` | npm of the session (`npm install --global typescript@<version>`) |
 *
 * The public Promovaweb CLIs with a Windows asset join as optional items,
 * installed by the npm of the session.
 */
import type { Inventory, Item } from "../../shared/inventory.ts";
import { withEcosystemInventory } from "../../shared/ecosystem/catalog.ts";

/** WinGet ID and Chocolatey package of each item installed by a package manager. */
export const windowsPackages = {
  git: ["Git.Git", "git"],
  node: ["OpenJS.NodeJS.LTS", "nodejs-lts"],
  tailscale: ["Tailscale.Tailscale", "tailscale"],
} as const;

export const windowsIds = ["powershell", "openssh-client", "git", "node", "typescript", "tailscale"] as const;
export type WindowsId = typeof windowsIds[number];

/** TypeScript compiler pinned for the Windows kit; installed by the npm of the session. */
export const TYPESCRIPT_ITEM: Item = {
  id: "typescript", name: "TypeScript", category: "languages",
  description: { en: "TypeScript compiler for Node.js.", "pt-BR": "Compilador TypeScript para Node.js." },
  homepage: "https://www.typescriptlang.org/", version: "7.0.2", versionPolicy: "exact",
  default: true, requires: ["node"], install: { windows: { method: "config", action: "npm-global" } },
  verify: { command: "tsc --version", expect: "7.0.2" },
};

/** Builds the Windows kit from the development catalog already filtered for Windows. */
export function windowsNativeCatalog(base: Inventory): Inventory {
  const definition = (id: string) => {
    const item = base.items.find((candidate) => candidate.id === id);
    if (!item) throw new Error(`Item missing from the catalog: ${id}`);
    return item;
  };
  const template = definition("build-deps");
  const system = (id: WindowsId, name: string, homepage: string, command: string): Item => ({
    ...template, id, name, homepage, category: "system", default: true, initOnly: true,
    description: { "pt-BR": name, en: name }, versionPolicy: "system", version: "system",
    install: { windows: { method: "config", action: id } }, verify: { command },
  });
  const items = [
    system("powershell", "PowerShell", "https://learn.microsoft.com/powershell/", "powershell -NoProfile -Command $PSVersionTable.PSVersion"),
    system("openssh-client", "OpenSSH Client", "https://www.openssh.com/", "ssh -V"),
    { ...system("git", "Git", "https://git-scm.com/", "git --version"), install: { windows: { method: "winget", id: windowsPackages.git[0] } } },
    { ...definition("node"), default: true, version: "LTS", versionPolicy: "repository", verify: { command: "node --version" },
      install: { windows: { method: "winget", id: windowsPackages.node[0] } } },
    { ...TYPESCRIPT_ITEM },
    { ...definition("tailscale"), default: true },
  ] satisfies Item[];
  const kit = withEcosystemInventory({ ...base, edition: "windows", systems: ["windows"], repositories: {}, items,
    categories: base.categories.filter((category) => items.some((item) => item.category === category.id)),
    profiles: { essencial: { description: { "pt-BR": "Kit nativo do Windows", en: "Windows native kit" }, items: [...windowsIds] } } });
  // Public CLIs with a Windows asset are installed by npm; the others keep the refusal of the catalog.
  return { ...kit, items: kit.items.map((item) => item.category !== "promovaweb" ? item : {
    ...item, install: { windows: item.install.windows?.method === "unsupported" ? item.install.windows : { method: "config", action: "npm-global" } },
  }) };
}
