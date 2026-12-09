import type { InstallEntry, Inventory, Item } from "../inventory.ts";
import { miseToolSpec } from "../install/methods.ts";

export interface CatalogSkill {
  id: string;
  group: "promovaweb" | "recommended";
  source: string;
  revision: string;
  manifestHash: string;
}

function skill(repository: string, id: string, revision: string, manifestHash: string): CatalogSkill {
  return { id, source: repository, revision, manifestHash, group: repository.startsWith("promovaweb/") ? "promovaweb" : "recommended" };
}

export const skillCatalog: readonly CatalogSkill[] = [
  skill("promovaweb/brandfy", "brandfy-setup", "12f0b575fdd121c1f8045468ee55bc0bed7d1125", "9632fd54a44291d84e883a8e958024b7fb359355fb6b605863f86ee5b042411a"),
  skill("promovaweb/companify", "companify-setup", "34589ee2f1d581a387d53f6656cd9fbc9637868a", "7149b1cbedbc8c33864a176d16ba846881ec09ea9554d6af3c3740b1e4eaaba9"),
  skill("promovaweb/termfy", "termfy-init", "63cf2593def6115709e7ff46771a5b889e8f1518", "3714f2388e934af18fdefa9d60a1f7a18b940ef1a1b893b76fa8f35c7b7667c9"),
  skill("promovaweb/herdrfy", "herdrfy", "66dcb1da0f8ac90d2f7151791f0de58b1aa932c2", "7caee04ac4d08d945c7234177b38426c82f835e5ef20818ec00a1283613476dc"),
  skill("promovaweb/astrofy", "astrofy-setup", "02b709d2e33556a615823014e9dbc02e5b14b212", "8bcd659c1b61d8727da58d91cdd9e55ec50abec68dfef150b5cb2431e5a82aa1"),
  skill("promovaweb/designfy", "designfy", "a15162b3e16ab4e894d2b9de15a040f16d4bea66", "f00d59a0961aa6c6109427cfa73e55a8bee54cf83966d8b0bae8568aa966b9b0"),
  skill("promovaweb/discordfy", "discordfy", "e648a1b184e0ae989d2d908efa465207a767de66", "82117737346ab6313d51afd756f3f0ad1ffae60e3724d3d79f3a80139613c09a"),
  skill("promovaweb/ebookfy", "ebookfy-01-organizar", "bf1d7529942ce16291644b4424b35ee3c22c0e6d", "f19d668c1560be75c0a8296896a8f627047ab5f814a86ac233ebfa271ea997cc"),
  skill("promovaweb/inboundfy", "inboundfy", "f97cf85196cd3086fe311d8f5cfd6038009498f7", "c599c99af4cf3e5f71794787c3b336cc7b1926c487cfc37d7460fe6f5ce9989f"),
  skill("promovaweb/mvpfy", "mvpfy", "b60961ca8ba4362d2b87b595e7e90fef66b1e388", "8c340dfc1957b54a003b0541b473b034f6510f146651fe195111c18fe6c35928"),
  skill("promovaweb/pagespeedfy", "pagespeedfy-otimizar-pagina", "62235ca998edb7ba19fb4c127ea1f71ba2b6b10e", "f45e407281847f417d664599e223764c3aec9ca8251079e9b4d1c296ed4ad7cc"),
  skill("promovaweb/specsfy", "specsfy-setup", "b99f4878c23f0b45d070c62e9aa12bb3f79c3fa4", "c76078a05f0d5f4fe0d86a755c41767df2af3e734780c02a5e8f4de477d2ec96"),
  skill("jakubkrehel/skills", "better-accessibility", "672ae44ace6aaed65b86cbb1e2fd6fbea0e79578", "7f943812c4f3e89372fc2b094f73148dc1eb424676e8532dd57730b89016e32a"),
];

const tools = [
  ["clickupfy", "1.2.0"], ["designfy", "0.2.5"], ["discordfy", "0.1.5"],
  ["inboundfy", "1.0.0"], ["pagespeedfy", "1.0.3"], ["specsfy", "0.41.4"],
  ["astrofy", "0.14.8"], ["ebookfy", "0.6.0"], ["mvpfy", "0.7.6"], ["stacksfy", "0.2.5"],
] as const;

export const toolCatalog = tools.map(([id, version]) => ({
  id, version, package: `@promovaweb/${id}`, source: `https://registry.npmjs.org/@promovaweb/${id}/${version}`,
  license: id === "stacksfy" ? "MIT" : "AGPL-3.0-only", owner: "promovaweb",
  nativeWindows: ["clickupfy", "designfy", "discordfy", "inboundfy", "pagespeedfy", "specsfy"].includes(id),
}));

/** What each CLI does, for the long description of its sheet (spec 0052); the install sentence is added by toolDetails. */
const toolPurpose: Record<(typeof tools)[number][0], { en: string; "pt-BR": string }> = {
  astrofy: { en: "Astrofy is the Promovaweb CLI and skill set for Astro sites: setup, site specs and checks.", "pt-BR": "O Astrofy é o CLI e o conjunto de skills da Promovaweb para sites em Astro: setup, sitespecs e conferências." },
  clickupfy: { en: "ClickUpfy is the Promovaweb CLI and MCP server for ClickUp tasks, comments and time tracking.", "pt-BR": "O ClickUpfy é o CLI e o servidor MCP da Promovaweb para tarefas, comentários e controle de tempo do ClickUp." },
  designfy: { en: "Designfy is the Promovaweb visual framework: design skills, viewspecs, components and captures, through a CLI, a TUI and an MCP server.", "pt-BR": "O Designfy é o framework visual da Promovaweb: skills de design, viewspecs, componentes e capturas, por CLI, TUI e servidor MCP." },
  discordfy: { en: "Discordfy sends rich messages to named Discord channels through webhooks, from a CLI, a TUI or an MCP server.", "pt-BR": "O Discordfy envia mensagens ricas para canais nomeados do Discord por webhooks, pelo CLI, pela TUI ou pelo servidor MCP." },
  ebookfy: { en: "Ebookfy is the Promovaweb ebook framework: each book project is built from its ebook.toml into the formats it declares.", "pt-BR": "O Ebookfy é o framework de ebooks da Promovaweb: cada projeto de livro é gerado a partir do seu ebook.toml nos formatos que declara." },
  inboundfy: { en: "Inboundfy is the Promovaweb framework of copy, marketing and SEO skills.", "pt-BR": "O Inboundfy é o framework de skills de copy, marketing e SEO da Promovaweb." },
  mvpfy: { en: "mvpfy is a Promovaweb CLI published on npm.", "pt-BR": "O mvpfy é um CLI da Promovaweb publicado no npm." },
  pagespeedfy: { en: "PageSpeedfy measures a page with PageSpeed Insights from the terminal, one page per run.", "pt-BR": "O PageSpeedfy mede uma página no PageSpeed Insights pelo terminal, uma página por execução." },
  specsfy: { en: "Specsfy is the Promovaweb specification system: inbox, backlog, specs, tasks and gates, from the CLI and its MCP server.", "pt-BR": "O Specsfy é o sistema de especificação da Promovaweb: inbox, backlog, specs, tarefas e gates, pelo CLI e pelo servidor MCP." },
  stacksfy: { en: "stacksfy is a Promovaweb CLI published on npm.", "pt-BR": "O stacksfy é um CLI da Promovaweb publicado no npm." },
};

/** Long description of a CLI of the ecosystem (spec 0052): what it does and how SetupVibe installs it. */
function toolDetails(id: (typeof tools)[number][0], pkg: string, version: string): { en: string; "pt-BR": string } {
  return {
    en: `${toolPurpose[id].en} SetupVibe installs ${pkg} ${version} from npm through mise, which keeps the pinned version.`,
    "pt-BR": `${toolPurpose[id]["pt-BR"]} O SetupVibe instala o ${pkg} ${version} do npm pelo mise, que mantém a versão fixada.`,
  };
}

export const otherProjects = [
  { ids: ["brandfy", "companify", "termfy", "herdrfy"], kind: "skills", reason: "Available through the skills catalog." },
];
export const privateDistributionNotice = "Private distributions are excluded from the public catalog.";

export function withEcosystemInventory(inventory: Inventory): Inventory {
  if (!["remote", "linux", "macos", "windows", "omarchy"].includes(inventory.edition)) return inventory;
  const target = inventory.edition;
  const items = toolCatalog.filter(t => !inventory.items.some(i => i.id === t.id)).map((tool): Item => {
    const entry: InstallEntry = {
      method: "mise",
      tool: `npm:${tool.package}@${tool.version}`,
      miseOptions: {
        allow_low_downloads: true,
        trust_policy_excludes: `${tool.package}@{version}`,
      },
    };
    const spec = miseToolSpec(entry, { id: tool.id, version: tool.version });
    const command = target === "omarchy"
      ? `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec '${spec}' -- ${tool.id} --version`
      : `${tool.id} --version`;
    return {
      id: tool.id, name: tool.id, category: "promovaweb", default: false,
      description: { en: `Official ${tool.id} CLI`, "pt-BR": `Official ${tool.id} CLI` },
      details: toolDetails(tool.id, tool.package, tool.version),
      homepage: tool.source, version: tool.version, versionPolicy: "exact", requires: ["node"],
      install: { unix: entry, windows: tool.nativeWindows ? entry : { method: "unsupported", reason: "Outside the native Windows kit. Use Remote on Debian." } },
      verify: { command, expect: `^(?:[^\\r\\n]*?[^0-9A-Za-z.+-])?v?${tool.version.replaceAll(".", "\\.")}(?:\\s|$)` },
    };
  });
  const categories = inventory.categories.some(c => c.id === "promovaweb") ? inventory.categories
    : [...inventory.categories, { id: "promovaweb", name: { en: "Promovaweb", "pt-BR": "Promovaweb" } }];
  return { ...inventory, categories, items: [...inventory.items, ...items] };
}
