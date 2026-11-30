/** Catálogo do kit Windows. A política de instalação fica no adaptador do host. */
import type { Inventory, Item } from "../../shared/inventory.ts";
import { withEcosystemInventory } from "../../shared/ecosystem/catalog.ts";

export const windowsPackages = {
  git: ["Git.Git", "git"],
  node: ["OpenJS.NodeJS.LTS", "nodejs-lts"],
  tailscale: ["Tailscale.Tailscale", "tailscale"],
} as const;

export const windowsIds = ["powershell", "openssh-client", "git", "node", "typescript", "tailscale"] as const;
export type WindowsId = typeof windowsIds[number];

/** Recebe o catálogo Windows já filtrado e substitui as entradas herdadas do Desktop. */
export function windowsNativeCatalog(base: Inventory): Inventory {
  const definition = (id: string) => {
    const item = base.items.find(candidate => candidate.id === id);
    if (!item) throw new Error(`Item ausente no catálogo: ${id}`);
    return item;
  };
  const git = base.items.find(i => i.id === "git") ?? definition("build-deps");
  const shell = (id: WindowsId, name: string, homepage: string, command: string): Item => ({
    ...git, id, name, homepage, category: "system", default: true, initOnly: true,
    description: { "pt-BR": name, en: name }, versionPolicy: "system", version: "system",
    install: { windows: { method: "config", action: id } }, verify: { command },
  });
  const items = [
    shell("powershell", "PowerShell", "https://learn.microsoft.com/powershell/", "powershell -NoProfile -Command $PSVersionTable.PSVersion"),
    shell("openssh-client", "OpenSSH Client", "https://www.openssh.com/", "ssh -V"),
    { ...shell("git", "Git", "https://git-scm.com/", "git --version"), install: { windows: { method: "winget", id: windowsPackages.git[0] } } },
    { ...definition("node"), default: true, version: "LTS", versionPolicy: "repository", verify: { command: "node --version" },
      install: { windows: { method: "winget", id: windowsPackages.node[0] } } },
    { ...definition("typescript"), default: true, install: { windows: { method: "config", action: "npm-global" } } },
    { ...definition("tailscale"), default: true },
  ] satisfies Item[];
  const kit = withEcosystemInventory({ ...base, edition: "windows", systems: ["windows"], repositories: {}, items,
    categories: base.categories.filter(category => items.some(item => item.category === category.id)),
    profiles: { essencial: { description: { "pt-BR": "Kit nativo do Windows", en: "Windows native kit" }, items: [...windowsIds] } } });
  return { ...kit, items: kit.items.map(item => item.category !== "promovaweb" ? item : {
    ...item, install: { windows: item.install.windows?.method === "unsupported" ? item.install.windows : { method: "config", action: "npm-global" } },
  }) };
}
