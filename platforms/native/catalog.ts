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
 * | `dotnet` | optional, WinGet `Microsoft.DotNet.SDK.10` (the current LTS line), or Chocolatey (spec 0066) |
 * | `revios` | opt-in only (spec 0116): downloads and checks the AME Wizard and the ReviOS Playbook, then opens the wizard; never applies it |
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
  dotnet: ["Microsoft.DotNet.SDK.10", "dotnet-10.0-sdk"],
} as const;

export const windowsIds = ["powershell", "openssh-client", "git", "node", "typescript", "tailscale"] as const;
export type WindowsId = typeof windowsIds[number];

/** TypeScript compiler pinned for the Windows kit; installed by the npm of the session. */
export const TYPESCRIPT_ITEM: Item = {
  id: "typescript", name: "TypeScript", category: "languages",
  description: { en: "TypeScript compiler for Node.js.", "pt-BR": "Compilador TypeScript para Node.js." },
  details: {
    en: "The TypeScript compiler, tsc, checks types and turns TypeScript into JavaScript. SetupVibe installs it globally with the npm of Node.js, at the pinned version.",
    "pt-BR": "O compilador TypeScript, tsc, confere os tipos e transforma TypeScript em JavaScript. O SetupVibe o instala de forma global pelo npm do Node.js, na versão fixada.",
  },
  homepage: "https://www.typescriptlang.org/", version: "7.0.2", versionPolicy: "exact",
  default: true, requires: ["node"], install: { windows: { method: "config", action: "npm-global" } },
  verify: { command: "tsc --version", expect: "7.0.2" },
};

/**
 * ReviOS (spec 0116): opt-in only, outside every kit. SetupVibe downloads the
 * AME Wizard and the Playbook, checks their official SHA-256 and opens the
 * wizard; the person applies the Playbook. Its check reads the documented
 * Registry signals, so it never claims "installed" without them.
 */
export const REVIOS_ITEM: Item = {
  id: "revios", name: "ReviOS", category: "system",
  description: { en: "Downloads and checks the ReviOS Playbook and opens the AME Wizard.", "pt-BR": "Baixa e confere o Playbook do ReviOS e abre o AME Wizard." },
  details: {
    en: "ReviOS is a Windows modification applied by the AME Wizard; it changes the whole system and SetupVibe cannot undo it. SetupVibe only downloads the AME Wizard and the ReviOS Playbook from the official releases, checks their SHA-256 and opens the wizard after you type REVIOS. You review and apply the Playbook yourself, after a backup.",
    "pt-BR": "O ReviOS é uma modificação do Windows aplicada pelo AME Wizard; ele muda o sistema inteiro e o SetupVibe não consegue desfazer. O SetupVibe só baixa o AME Wizard e o Playbook do ReviOS das releases oficiais, confere o SHA-256 e abre o assistente depois que você digita REVIOS. Você revisa e aplica o Playbook por conta própria, depois de um backup.",
  },
  homepage: "https://revi.cc/", docs: "https://revi.cc/revios/download", version: "latest", versionPolicy: "repository",
  default: false, optInOnly: true, install: { windows: { method: "config", action: "revios" } },
  verify: { command: "reg query \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\" /v EditionSubVersion", expect: "ReviOS" },
};

/** Builds the Windows kit from the development catalog already filtered for Windows. */
export function windowsNativeCatalog(base: Inventory): Inventory {
  const definition = (id: string) => {
    const item = base.items.find((candidate) => candidate.id === id);
    if (!item) throw new Error(`Item missing from the catalog: ${id}`);
    return item;
  };
  const template = definition("build-deps");
  const system = (id: WindowsId, name: string, homepage: string, command: string, details: Item["details"]): Item => ({
    ...template, id, name, homepage, category: "system", default: true, initOnly: true,
    description: { "pt-BR": name, en: name }, details, versionPolicy: "system", version: "system",
    install: { windows: { method: "config", action: id } }, verify: { command },
  });
  const items = [
    system("powershell", "PowerShell", "https://learn.microsoft.com/powershell/", "powershell -NoProfile -Command $PSVersionTable.PSVersion", {
      en: "Windows PowerShell comes with Windows and runs the SetupVibe kit. SetupVibe only checks that it answers.",
      "pt-BR": "O Windows PowerShell vem com o Windows e roda o kit do SetupVibe. O SetupVibe só confere se ele responde.",
    }),
    system("openssh-client", "OpenSSH Client", "https://www.openssh.com/", "ssh -V", {
      en: "The OpenSSH client of Windows opens SSH sessions to servers. SetupVibe adds the OpenSSH.Client Windows capability when it is missing.",
      "pt-BR": "O cliente OpenSSH do Windows abre sessões SSH com servidores. O SetupVibe adiciona a capacidade OpenSSH.Client do Windows quando ela falta.",
    }),
    { ...system("git", "Git", "https://git-scm.com/", "git --version", {
      en: "Git for Windows brings git and Git Bash. SetupVibe installs it with WinGet or Chocolatey.",
      "pt-BR": "O Git for Windows traz o git e o Git Bash. O SetupVibe o instala pelo WinGet ou pelo Chocolatey.",
    }), install: { windows: { method: "winget", id: windowsPackages.git[0] } } },
    { ...definition("node"), default: true, version: "LTS", versionPolicy: "repository", verify: { command: "node --version" },
      install: { windows: { method: "winget", id: windowsPackages.node[0] } } },
    { ...TYPESCRIPT_ITEM },
    { ...definition("tailscale"), default: true },
    // Spec 0066: optional .NET SDK; WinGet installs the newest patch of the LTS line, so the check takes the line.
    { ...definition("dotnet"), default: false, versionPolicy: "repository", verify: { command: "dotnet --version", expect: "10.0." },
      install: { windows: { method: "winget", id: windowsPackages.dotnet[0] } } },
    { ...REVIOS_ITEM },
  ] satisfies Item[];
  const kit = withEcosystemInventory({ ...base, edition: "windows", systems: ["windows"], repositories: {}, items,
    categories: base.categories.filter((category) => items.some((item) => item.category === category.id)),
    profiles: { essencial: { description: { "pt-BR": "Kit nativo do Windows", en: "Windows native kit" }, items: [...windowsIds] } } });
  // Public CLIs with a Windows asset are installed by npm; the others keep the refusal of the catalog.
  return { ...kit, items: kit.items.map((item) => item.category !== "promovaweb" ? item : {
    ...item, install: { windows: item.install.windows?.method === "unsupported" ? item.install.windows : { method: "config", action: "npm-global" } },
  }) };
}
