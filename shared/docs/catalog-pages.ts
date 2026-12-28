/**
 * GitHub documentation catalog generator (SPEC-0083).
 *
 * Reads the embedded inventories of all seven editions and `shared/bundles.json`
 * (the exact same data sources the binary uses) to generate deterministic fact
 * blocks for every item and kit page, as well as the category, items and kits
 * index `README.md` files in Portuguese (`pt-BR`) and English (`en`).
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BUNDLES, type Bundle, type BundleCatalog } from "../bundles.ts";
import { DOCS_LANGUAGES, EDITIONS, edition, withEdition, type DocsLanguage, type EditionId } from "../core/app/edition.ts";
import { root } from "../core/cli/commands.ts";
import type { Command } from "../core/cli/registry.ts";
import { docFolder, editionBin } from "./folders.ts";
import { miseToolSpec } from "../install/methods.ts";
import {
  ALL_SYSTEMS,
  profileItems,
  resolveInstall,
  withVersion,
  type InstallEntry,
  type Inventory,
  type Item,
  type Localized,
  type System,
} from "../inventory.ts";

export const CATALOG_START = "<!-- setupvibe:catalog:start -->";
export const CATALOG_END = "<!-- setupvibe:catalog:end -->";
export const PLACEHOLDER_COMMENT = "<!-- escrever -->";

export const ITEM_SECTIONS: Readonly<Record<DocsLanguage, readonly string[]>> = Object.freeze({
  "pt-BR": [
    "O que é",
    "Como o SetupVibe instala",
    "Onde ficam os arquivos",
    "Guia prático",
    "Configuração",
    "Remover",
    "Problemas comuns",
    "Links",
  ],
  en: [
    "What it is",
    "How SetupVibe installs it",
    "Where the files go",
    "Practical guide",
    "Configuration",
    "Remove",
    "Common problems",
    "Links",
  ],
});

export const KIT_SECTIONS: Readonly<Record<DocsLanguage, readonly string[]>> = Object.freeze({
  "pt-BR": [
    "Para quem é",
    "Antes de começar",
    "Passo a passo",
    "Conferir",
    "Remover",
    "Problemas comuns",
  ],
  en: [
    "Who it is for",
    "Before you start",
    "Step by step",
    "Check",
    "Remove",
    "Common problems",
  ],
});

export const EDITION_DOC_FILES: Readonly<Record<DocsLanguage, readonly string[]>> = Object.freeze({
  "pt-BR": ["README.md", "instalacao.md", "configuracao.md"],
  en: ["README.md", "installation.md", "configuration.md"],
});

export const CONCEPT_PAGES: Readonly<Record<DocsLanguage, readonly string[]>> = Object.freeze({
  "pt-BR": [
    "README.md",
    "mise.md",
    "kits.md",
    "perfis-e-inventario.md",
    "canais-e-versoes.md",
    "metodos-de-instalacao.md",
    "shell-e-path.md",
    "configuracao.md",
    "servico-web-e-mcp.md",
    "proxmox.md",
    "ansible.md",
  ],
  en: [
    "README.md",
    "mise.md",
    "kits.md",
    "profiles-and-inventory.md",
    "channels-and-versions.md",
    "install-methods.md",
    "shell-and-path.md",
    "configuration.md",
    "web-service-and-mcp.md",
    "proxmox.md",
    "ansible.md",
  ],
});

export interface CommandIndexEntry {
  path: string;
  group: string;
  description: string;
  editions: EditionId[];
}

export interface CatalogSource {
  inventories: Partial<Record<EditionId, Inventory>>;
  bundles: BundleCatalog;
  /** Optional command list for tests; defaults to the live command registry of all seven editions. */
  commands?: CommandIndexEntry[];
}

export interface AggregatedItem {
  id: string;
  name: string;
  category: string;
  description: Localized;
  homepage: string;
  docs?: string;
  editions: { id: EditionId; inventory: Inventory; item: Item }[];
}

export interface CategorySummary {
  id: string;
  name: Localized;
  items: AggregatedItem[];
}

export interface SyncResult {
  ok: boolean;
  created: string[];
  updated: string[];
  outdated: string[];
  itemCount: number;
  kitCount: number;
}

const DEBIAN_FAMILY: readonly System[] = ["ubuntu", "debian", "mint", "zorin", "wsl"];

/** Loads the live catalog source from the registered editions and `shared/bundles.json`. */
export function loadCatalogSource(): CatalogSource {
  const inventories: Partial<Record<EditionId, Inventory>> = {};
  for (const id of EDITIONS) {
    inventories[id] = edition(id).inventory as Inventory;
  }
  return { inventories, bundles: BUNDLES };
}

/** Collects all unique items across the provided edition inventories in deterministic order. */
export function collectItems(source: CatalogSource): Map<string, AggregatedItem> {
  const items = new Map<string, AggregatedItem>();
  for (const id of EDITIONS) {
    const inventory = source.inventories[id];
    if (!inventory) continue;
    for (const item of inventory.items) {
      const existing = items.get(item.id);
      if (existing) {
        existing.editions.push({ id, inventory, item });
        if (!existing.docs && item.docs) existing.docs = item.docs;
      } else {
        items.set(item.id, {
          id: item.id,
          name: item.name,
          category: item.category,
          description: item.description,
          homepage: item.homepage,
          docs: item.docs,
          editions: [{ id, inventory, item }],
        });
      }
    }
  }
  return items;
}

/** Collects all categories with their items in deterministic order. */
export function collectCategories(source: CatalogSource): CategorySummary[] {
  const catNames = new Map<string, Localized>();
  for (const id of EDITIONS) {
    const inventory = source.inventories[id];
    if (!inventory) continue;
    for (const cat of inventory.categories) {
      if (!catNames.has(cat.id)) catNames.set(cat.id, cat.name);
    }
  }
  const byCat = new Map<string, AggregatedItem[]>();
  for (const item of collectItems(source).values()) {
    const list = byCat.get(item.category) ?? [];
    list.push(item);
    byCat.set(item.category, list);
  }
  const out: CategorySummary[] = [];
  for (const [id, name] of catNames) {
    const list = byCat.get(id);
    if (list && list.length > 0) out.push({ id, name, items: list });
  }
  for (const [id, list] of byCat) {
    if (!catNames.has(id) && list.length > 0) {
      out.push({ id, name: { "pt-BR": id, en: id }, items: list });
    }
  }
  return out;
}

function escapeCell(text: string): string {
  const flat = text.replaceAll("|", "\\|").replaceAll("\n", " ").trim();
  // Escape angle-bracket placeholders like <version> outside inline code so MD033 does not treat them as HTML.
  return flat
    .split(/(`[^`]*`)/g)
    .map((part, idx) => (idx % 2 === 1 ? part : part.replace(/<([a-zA-Z][\w-]*)>/g, "\\<$1\\>")))
    .join("");
}

function code(text: string): string {
  const escaped = escapeCell(text);
  return escaped.includes("`") ? `\`\` ${escaped} \`\`` : `\`${escaped}\``;
}

function formatEntryOrigin(entry: InstallEntry, item: Item): string {
  const parts: string[] = [];
  if (entry.method === "mise") {
    const spec = miseToolSpec(entry, item);
    parts.push(code(spec));
  } else if (entry.method === "native") {
    const pkgs = entry.packages ?? [];
    if (pkgs.length > 0) parts.push(pkgs.map(code).join(", "));
    if (entry.repository) parts.push(`repo ${code(entry.repository)}`);
  } else if (entry.method === "brew") {
    const formulas = entry.formula ? (Array.isArray(entry.formula) ? entry.formula : [entry.formula]) : [];
    if (formulas.length > 0) parts.push(formulas.map(code).join(", "));
    if (entry.cask) parts.push(`cask ${code(entry.cask)}`);
  } else if (entry.method === "winget") {
    const ids = entry.id ? (Array.isArray(entry.id) ? entry.id : [entry.id]) : [];
    if (ids.length > 0) parts.push(ids.map(code).join(", "));
  } else if (entry.method === "installer" || entry.method === "archive") {
    if (entry.url) parts.push(code(withVersion(entry.url, item)));
    if (entry.interpreter) parts.push(`(${code(entry.interpreter)})`);
  } else if (entry.method === "git") {
    if (entry.repo) parts.push(code(entry.repo));
    if (entry.path) parts.push(`-> ${code(entry.path)}`);
  } else if (entry.method === "composer") {
    if (entry.package) parts.push(code(entry.package));
  } else if (entry.method === "gem") {
    if (entry.gem) parts.push(code(entry.gem));
  } else if (entry.method === "stack") {
    if (entry.image) parts.push(code(withVersion(entry.image, item)));
    if (entry.port) parts.push(`:${entry.port}`);
  } else if (entry.method === "config") {
    if (entry.action) parts.push(code(entry.action));
  } else if (entry.method === "preinstalled") {
    if (entry.note) parts.push(escapeCell(entry.note));
  } else if (entry.method === "unsupported") {
    if (entry.reason) parts.push(escapeCell(entry.reason));
  }

  if (entry.systemPackages && entry.systemPackages.length > 0) {
    parts.push(`sys: ${entry.systemPackages.map(code).join(", ")}`);
  }
  if (entry.services && entry.services.length > 0) {
    parts.push(`systemd: ${entry.services.map(code).join(", ")}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "-";
}

function formatChecksum(entry: InstallEntry): string {
  if (entry.checksum) {
    const label = entry.checksumAlgorithm ? `${entry.checksumAlgorithm}:${entry.checksum}` : entry.checksum;
    return code(label);
  }
  if (entry.files && entry.files.length > 0) {
    return `${entry.files.length} sha256`;
  }
  return "-";
}

function formatSudo(entry: InstallEntry, system: System, language: DocsLanguage): string {
  if (entry.method === "unsupported" || entry.method === "preinstalled" || entry.method === "config") {
    return "-";
  }
  const needsNativeSudo = DEBIAN_FAMILY.includes(system) || system === "arch";
  const usesSudo =
    (entry.method === "native" && needsNativeSudo) ||
    Boolean(entry.repository) ||
    Boolean(entry.services && entry.services.length > 0) ||
    Boolean(entry.systemPackages && entry.systemPackages.length > 0 && needsNativeSudo);
  if (language === "pt-BR") return usesSudo ? "sim" : "não";
  return usesSudo ? "yes" : "no";
}

function itemProfiles(inventory: Inventory, itemId: string): string[] {
  const names: string[] = [];
  for (const name of Object.keys(inventory.profiles)) {
    if (profileItems(inventory, name).includes(itemId)) names.push(name);
  }
  return names;
}

/** Renders the generated catalog fact block for an item in the requested language. */
export function renderItemBlock(source: CatalogSource, itemId: string, language: DocsLanguage): string {
  const allItems = collectItems(source);
  const aggregated = allItems.get(itemId);
  if (!aggregated) throw new Error(`Unknown item "${itemId}" in catalog source.`);
  const pt = language === "pt-BR";

  const lines: string[] = [
    CATALOG_START,
    "",
    `**${aggregated.name}**: ${aggregated.description[language]}`,
    "",
    pt
      ? "| Edição | Versão | Política | Seleção | Perfis |"
      : "| Edition | Version | Policy | Selection | Profiles |",
    "| --- | --- | --- | --- | --- |",
  ];

  for (const { id, inventory, item } of aggregated.editions) {
    const selection = item.default ? (pt ? "padrão" : "default") : pt ? "opcional" : "optional";
    const profiles = itemProfiles(inventory, item.id);
    const profilesText = profiles.length > 0 ? profiles.map(code).join(", ") : "-";
    lines.push(`| ${code(id)} | ${code(item.version)} | ${code(item.versionPolicy)} | ${selection} | ${profilesText} |`);
  }

  // Install table by system (grouped when editions agree, tagged by edition when they differ).
  const bySystem = new Map<System, Map<string, { editions: EditionId[]; entry: InstallEntry; item: Item }>>();
  for (const { id, inventory, item } of aggregated.editions) {
    for (const system of inventory.systems) {
      const entry = resolveInstall(item, system);
      if (!entry) continue;
      const serialized = JSON.stringify({ entry, version: item.version });
      const sysMap = bySystem.get(system) ?? new Map();
      const existing = sysMap.get(serialized);
      if (existing) {
        if (!existing.editions.includes(id)) existing.editions.push(id);
      } else {
        sysMap.set(serialized, { editions: [id], entry, item });
      }
      bySystem.set(system, sysMap);
    }
  }

  lines.push(
    "",
    pt
      ? "| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |"
      : "| System | Method | Package, tool or source | Checksum | Sudo |",
    "| --- | --- | --- | --- | --- |",
  );

  for (const system of ALL_SYSTEMS) {
    const variants = bySystem.get(system);
    if (!variants || variants.size === 0) continue;
    const multiple = variants.size > 1;
    for (const { editions: eds, entry, item } of variants.values()) {
      const sysCell = multiple ? `${code(system)} (${eds.map(code).join(", ")})` : code(system);
      lines.push(
        `| ${sysCell} | ${code(entry.method)} | ${formatEntryOrigin(entry, item)} | ${formatChecksum(entry)} | ${formatSudo(entry, system, language)} |`,
      );
    }
  }

  // Dependencies (`requires`).
  const reqIds: string[] = [];
  for (const { item } of aggregated.editions) {
    for (const dep of item.requires ?? []) {
      if (!reqIds.includes(dep)) reqIds.push(dep);
    }
  }
  const reqText =
    reqIds.length > 0
      ? reqIds
          .map((depId) => {
            const dep = allItems.get(depId);
            if (!dep) return code(depId);
            const rel = dep.category === aggregated.category ? `./${dep.id}.md` : `../${dep.category}/${dep.id}.md`;
            return `[${dep.name}](${rel})`;
          })
          .join(", ")
      : pt
        ? "Nenhuma."
        : "None.";

  // Verify commands (grouped when identical across editions).
  const verifies = new Map<string, { command: string; expect?: string; editions: EditionId[] }>();
  for (const { id, item } of aggregated.editions) {
    const key = `${item.verify.command}\0${item.verify.expect ?? ""}`;
    const existing = verifies.get(key);
    if (existing) existing.editions.push(id);
    else verifies.set(key, { command: item.verify.command, expect: item.verify.expect, editions: [id] });
  }
  const verifyParts: string[] = [];
  for (const v of verifies.values()) {
    const prefix = verifies.size > 1 ? `(${v.editions.map(code).join(", ")}) ` : "";
    const expectPart = v.expect ? (pt ? ` (saída esperada: ${code(v.expect)})` : ` (expected output: ${code(v.expect)})`) : "";
    verifyParts.push(`${prefix}${code(v.command)}${expectPart}`);
  }

  // Kits that include this item.
  const kits = source.bundles.bundles.filter((b) => b.items.includes(itemId));
  const kitsText =
    kits.length > 0
      ? kits.map((b) => `[${b.name[language]}](../../kits/${b.id}.md)`).join(", ")
      : pt
        ? "Nenhum."
        : "None.";

  // Official links.
  const officialLinks = [
    pt ? `[Site oficial](${aggregated.homepage})` : `[Official website](${aggregated.homepage})`,
  ];
  if (aggregated.docs) {
    officialLinks.push(pt ? `[Documentação oficial](${aggregated.docs})` : `[Official documentation](${aggregated.docs})`);
  }

  lines.push(
    "",
    pt ? `- **Dependências:** ${reqText}` : `- **Dependencies:** ${reqText}`,
    pt ? `- **Verificação:** ${verifyParts.join("; ")}` : `- **Verify:** ${verifyParts.join("; ")}`,
    `- **Kits:** ${kitsText}`,
    pt ? `- **Links oficiais:** ${officialLinks.join(", ")}` : `- **Official links:** ${officialLinks.join(", ")}`,
    "",
    CATALOG_END,
  );

  return lines.join("\n");
}

/** Renders the generated catalog fact block for a kit in the requested language. */
export function renderKitBlock(source: CatalogSource, bundleId: string, language: DocsLanguage): string {
  const bundle = source.bundles.bundles.find((b) => b.id === bundleId);
  if (!bundle) throw new Error(`Unknown kit "${bundleId}" in catalog source.`);
  const allItems = collectItems(source);
  const categories = new Map<string, Localized>(collectCategories(source).map((c) => [c.id, c.name]));
  const pt = language === "pt-BR";
  const itemsDir = pt ? "itens" : "items";

  const lines: string[] = [
    CATALOG_START,
    "",
    `**${bundle.name[language]}**: ${bundle.description[language]}`,
    "",
    pt
      ? `- **Edições:** ${bundle.editions.map(code).join(", ")}`
      : `- **Editions:** ${bundle.editions.map(code).join(", ")}`,
    "",
    pt ? "| Ordem | Item | Categoria | Edições |" : "| Order | Item | Category | Editions |",
    "| --- | --- | --- | --- |",
  ];

  bundle.items.forEach((itemId, index) => {
    const item = allItems.get(itemId);
    const catName = item ? (categories.get(item.category)?.[language] ?? item.category) : "-";
    const itemCell = item ? `[${item.name}](../${itemsDir}/${item.category}/${item.id}.md)` : code(itemId);
    const itemEditions = bundle.editions.filter((ed) => source.inventories[ed]?.items.some((i) => i.id === itemId));
    const editionsCell = itemEditions.length > 0 ? itemEditions.map(code).join(", ") : "-";
    lines.push(`| ${index + 1} | ${itemCell} | ${escapeCell(catName)} | ${editionsCell} |`);
  });

  lines.push("", CATALOG_END);
  return lines.join("\n");
}

/** Renders the initial template for an item page that does not exist yet. */
export function renderItemPageTemplate(source: CatalogSource, itemId: string, language: DocsLanguage): string {
  const item = collectItems(source).get(itemId);
  if (!item) throw new Error(`Unknown item "${itemId}" in catalog source.`);
  const lines: string[] = [`# ${item.name}`, "", renderItemBlock(source, itemId, language), ""];
  for (const section of ITEM_SECTIONS[language]) {
    lines.push(`## ${section}`, "", PLACEHOLDER_COMMENT, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/** Renders the initial template for a kit page that does not exist yet. */
export function renderKitPageTemplate(source: CatalogSource, bundleId: string, language: DocsLanguage): string {
  const bundle = source.bundles.bundles.find((b) => b.id === bundleId);
  if (!bundle) throw new Error(`Unknown kit "${bundleId}" in catalog source.`);
  const lines: string[] = [`# ${bundle.name[language]}`, "", renderKitBlock(source, bundleId, language), ""];
  for (const section of KIT_SECTIONS[language]) {
    lines.push(`## ${section}`, "", PLACEHOLDER_COMMENT, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/** Extracts the catalog block from a Markdown file, or returns undefined when markers are missing. */
export function extractCatalogBlock(markdown: string): string | undefined {
  const start = markdown.indexOf(CATALOG_START);
  const end = markdown.indexOf(CATALOG_END);
  if (start < 0 || end < 0 || end < start) return undefined;
  return markdown.slice(start, end + CATALOG_END.length);
}

/** Replaces the catalog block inside an existing Markdown file, preserving surrounding prose. */
export function replaceCatalogBlock(markdown: string, newBlock: string): string {
  const start = markdown.indexOf(CATALOG_START);
  const end = markdown.indexOf(CATALOG_END);
  if (start >= 0 && end >= start) {
    return `${markdown.slice(0, start)}${newBlock}${markdown.slice(end + CATALOG_END.length)}`;
  }
  const headingMatch = /^# .+$/m.exec(markdown);
  if (headingMatch && headingMatch.index !== undefined) {
    const insertAt = headingMatch.index + headingMatch[0].length;
    return `${markdown.slice(0, insertAt)}\n\n${newBlock}${markdown.slice(insertAt)}`;
  }
  return `${newBlock}\n\n${markdown}`;
}

/** Renders the generated `README.md` of one item category folder. */
export function renderCategoryReadme(category: CategorySummary, language: DocsLanguage): string {
  const pt = language === "pt-BR";
  const lines: string[] = [
    `# ${category.name[language]}`,
    "",
    pt
      ? `Itens da categoria ${category.name[language]} no catálogo do SetupVibe.`
      : `Items in the ${category.name[language]} category of the SetupVibe catalog.`,
    "",
    pt ? "| Item | Edições | Descrição |" : "| Item | Editions | Description |",
    "| --- | --- | --- |",
  ];
  for (const item of category.items) {
    const eds = item.editions.map((e) => code(e.id)).join(", ");
    lines.push(`| [${item.name}](./${item.id}.md) | ${eds} | ${escapeCell(item.description[language])} |`);
  }
  lines.push("");
  return lines.join("\n");
}

/** Renders the generated `docs/itens/README.md` or `docs/en/items/README.md`. */
export function renderItemsIndexReadme(categories: readonly CategorySummary[], language: DocsLanguage): string {
  const pt = language === "pt-BR";
  const total = categories.reduce((acc, cat) => acc + cat.items.length, 0);
  const lines: string[] = [
    pt ? "# Itens do catálogo" : "# Catalog items",
    "",
    pt
      ? `Catálogo completo das sete edições do SetupVibe (${total} itens em ${categories.length} categorias).`
      : `Complete catalog across all seven SetupVibe editions (${total} items in ${categories.length} categories).`,
    "",
    pt ? "| Categoria | Itens | Pasta |" : "| Category | Items | Folder |",
    "| --- | --- | --- |",
  ];
  for (const cat of categories) {
    lines.push(`| [${cat.name[language]}](./${cat.id}/README.md) | ${cat.items.length} | ${code(cat.id)} |`);
  }
  lines.push("");
  return lines.join("\n");
}

/** Renders the generated `docs/kits/README.md` or `docs/en/kits/README.md`. */
export function renderKitsIndexReadme(bundles: readonly Bundle[], language: DocsLanguage): string {
  const pt = language === "pt-BR";
  const lines: string[] = [
    "# Kits",
    "",
    pt
      ? `Kits prontos do SetupVibe (${bundles.length} kits).`
      : `Ready-made SetupVibe kits (${bundles.length} kits).`,
    "",
    pt ? "| Kit | Edições | Itens | Descrição |" : "| Kit | Editions | Items | Description |",
    "| --- | --- | --- | --- |",
  ];
  for (const bundle of bundles) {
    const eds = bundle.editions.map(code).join(", ");
    lines.push(
      `| [${bundle.name[language]}](./${bundle.id}.md) | ${eds} | ${bundle.items.length} | ${escapeCell(bundle.description[language])} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

/** Relative path of an item page for a given language. */
export function itemPagePath(category: string, itemId: string, language: DocsLanguage): string {
  return language === "pt-BR" ? `docs/itens/${category}/${itemId}.md` : `docs/en/items/${category}/${itemId}.md`;
}

/** Relative path of a kit page for a given language. */
export function kitPagePath(bundleId: string, language: DocsLanguage): string {
  return language === "pt-BR" ? `docs/kits/${bundleId}.md` : `docs/en/kits/${bundleId}.md`;
}

export const EDITION_LETTERS: Readonly<Record<EditionId, string>> = Object.freeze({
  remote: "R",
  macos: "M",
  windows: "W",
  wsl: "WS",
  omarchy: "O",
  linux: "L",
  server: "S",
});

/** Computes a GitHub-style heading anchor from heading text. */
export function githubHeadingAnchor(headingText: string): string {
  return headingText
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

/** Collects all public commands across the seven editions from the live CLI registry (same source as `--opencli`). */
export function loadCommandIndex(): CommandIndexEntry[] {
  const byPath = new Map<string, CommandIndexEntry>();
  for (const id of EDITIONS) {
    withEdition(id, () => {
      const walk = (parent: Command, prefix: string[]) => {
        for (const cmd of parent.subcommands ?? []) {
          if (cmd.hidden) continue;
          const parts = [...prefix, cmd.name];
          const path = parts.join(" ");
          const existing = byPath.get(path);
          if (existing) {
            if (!existing.editions.includes(id)) existing.editions.push(id);
          } else {
            byPath.set(path, {
              path,
              group: parts[0]!,
              description: cmd.description,
              editions: [id],
            });
          }
          walk(cmd, parts);
        }
      };
      walk(root, []);
    });
  }
  return [...byPath.values()];
}

/** Finds the real GitHub anchor for a command section in `<edition>/cli.md`, falling back to the standard convention. */
function findCommandAnchor(
  docsRoot: string,
  id: EditionId,
  language: DocsLanguage,
  commandPath: string,
  cliCache: Map<string, string | null>,
): string {
  const relCli = `${docFolder(id, language)}/cli.md`;
  let text = cliCache.get(relCli);
  if (text === undefined) {
    const absCli = join(docsRoot, relCli);
    text = existsSync(absCli) ? readFileSync(absCli, "utf8") : null;
    cliCache.set(relCli, text);
  }
  const bin = commandPath.startsWith("edition") && (commandPath === "edition" || commandPath.startsWith("edition "))
    ? "setupvibe"
    : editionBin(id);
  if (text !== null) {
    const targetFull = `### \`${bin} ${commandPath}\``;
    const targetShort = `### \`${commandPath}\``;
    for (const line of text.split("\n")) {
      const trimmed = line.trimEnd();
      if (trimmed === targetShort || trimmed.replaceAll("{{bin}}", bin) === targetFull) {
        return githubHeadingAnchor(trimmed.slice(4));
      }
    }
  }
  if (id === "remote") return githubHeadingAnchor(commandPath);
  if (bin === "setupvibe") return githubHeadingAnchor(`setupvibe ${commandPath}`);
  return githubHeadingAnchor(`{{bin}} ${commandPath}`);
}

/** Relative path of the commands index README for a given language. */
export function commandsIndexPath(language: DocsLanguage): string {
  return language === "pt-BR" ? "docs/comandos/README.md" : "docs/en/commands/README.md";
}

/** Renders the generated catalog block for `docs/comandos/README.md` or `docs/en/commands/README.md`. */
export function renderCommandsIndexBlock(
  docsRoot: string,
  commands: readonly CommandIndexEntry[],
  language: DocsLanguage,
): string {
  const pt = language === "pt-BR";
  const prefix = pt ? "../../" : "../../../";
  const cliCache = new Map<string, string | null>();
  const byGroup = new Map<string, CommandIndexEntry[]>();
  for (const cmd of commands) {
    const list = byGroup.get(cmd.group) ?? [];
    list.push(cmd);
    byGroup.set(cmd.group, list);
  }

  const lines: string[] = [
    CATALOG_START,
    "",
    pt
      ? "Legenda das edições: `R` = Remote, `M` = macOS, `W` = Windows, `WS` = WSL, `O` = Omarchy, `L` = Linux, `S` = Server. Cada sigla abre a seção do command na referência da edição; `–` indica que o command não existe naquela edição."
      : "Edition legend: `R` = Remote, `M` = macOS, `W` = Windows, `WS` = WSL, `O` = Omarchy, `L` = Linux, `S` = Server. Each label links to the command section in that edition's reference; `–` means the command is not registered in that edition.",
  ];

  for (const [group, entries] of byGroup) {
    lines.push(
      "",
      `### \`${group}\``,
      "",
      pt
        ? "| Command | Descrição | R | M | W | WS | O | L | S |"
        : "| Command | Description | R | M | W | WS | O | L | S |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const entry of entries) {
      const cells = EDITIONS.map((id) => {
        if (!entry.editions.includes(id)) return "–";
        const anchor = findCommandAnchor(docsRoot, id, language, entry.path, cliCache);
        const rel = `${prefix}${docFolder(id, language)}/cli.md#${anchor}`;
        return `[${EDITION_LETTERS[id]}](${rel})`;
      });
      lines.push(`| ${code(entry.path)} | ${escapeCell(entry.description)} | ${cells.join(" | ")} |`);
    }
  }

  lines.push("", CATALOG_END);
  return lines.join("\n");
}

/** Renders the initial template for `docs/comandos/README.md` or `docs/en/commands/README.md`. */
export function renderCommandsIndexTemplate(
  docsRoot: string,
  commands: readonly CommandIndexEntry[],
  language: DocsLanguage,
): string {
  const pt = language === "pt-BR";
  const block = renderCommandsIndexBlock(docsRoot, commands, language);
  if (pt) {
    return [
      "# Comandos do SetupVibe 2",
      "",
      "A linha de comando segue a gramática `setupvibe [edição] <command> [subcommand] [argumentos] [options]`. A edição define quais commands existem e o que cada um faz. As options globais (`--help`, `--version`, `--json`, `--skill [topic]`, `--opencli`, `--no-color` e `--service` nas edições com serviço) valem em qualquer posição. Para a explicação completa da gramática e da disponibilidade resumida, veja o [mapa de commands](../comandos.md).",
      "",
      "## Índice por grupo",
      "",
      block,
      "",
      "Voltar para a [documentação principal](../README.md).",
      "",
    ].join("\n");
  }
  return [
    "# SetupVibe 2 commands",
    "",
    "The command line follows the grammar `setupvibe [edition] <command> [subcommand] [arguments] [options]`. The edition defines which commands exist and what each one does. Global options (`--help`, `--version`, `--json`, `--skill [topic]`, `--opencli`, `--no-color` and `--service` on editions with the service) work in any position. For the full grammar and summary availability table, see the [command map](../commands.md).",
    "",
    "## Index by group",
    "",
    block,
    "",
    "Back to the [documentation home](../README.md).",
    "",
  ].join("\n");
}

/**
 * Generates or verifies all item pages, kit pages, commands index and catalog READMEs.
 *
 * With `write: false` (`--check`), writes nothing and reports any missing or
 * outdated file in `outdated`.
 */
export function syncCatalogDocs(
  docsRoot: string,
  source: CatalogSource = loadCatalogSource(),
  options: { write: boolean } = { write: true },
): SyncResult {
  const items = collectItems(source);
  const categories = collectCategories(source);
  const bundles = source.bundles.bundles;
  const commands = source.commands ?? loadCommandIndex();

  const created: string[] = [];
  const updated: string[] = [];
  const outdated: string[] = [];

  const syncGeneratedFile = (relPath: string, expected: string) => {
    const fullPath = join(docsRoot, relPath);
    if (!existsSync(fullPath)) {
      outdated.push(relPath);
      if (options.write) {
        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, expected);
        created.push(relPath);
      }
      return;
    }
    const current = readFileSync(fullPath, "utf8");
    if (current !== expected) {
      outdated.push(relPath);
      if (options.write) {
        writeFileSync(fullPath, expected);
        updated.push(relPath);
      }
    }
  };

  const syncBlockPage = (relPath: string, block: string, template: string) => {
    const fullPath = join(docsRoot, relPath);
    if (!existsSync(fullPath)) {
      outdated.push(relPath);
      if (options.write) {
        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, template);
        created.push(relPath);
      }
      return;
    }
    const current = readFileSync(fullPath, "utf8");
    const existingBlock = extractCatalogBlock(current);
    if (existingBlock !== block) {
      outdated.push(relPath);
      if (options.write) {
        writeFileSync(fullPath, replaceCatalogBlock(current, block));
        updated.push(relPath);
      }
    }
  };

  for (const language of DOCS_LANGUAGES) {
    const itemsBase = language === "pt-BR" ? "docs/itens" : "docs/en/items";
    const kitsBase = language === "pt-BR" ? "docs/kits" : "docs/en/kits";

    syncGeneratedFile(`${itemsBase}/README.md`, renderItemsIndexReadme(categories, language));
    for (const category of categories) {
      syncGeneratedFile(`${itemsBase}/${category.id}/README.md`, renderCategoryReadme(category, language));
      for (const item of category.items) {
        syncBlockPage(
          itemPagePath(category.id, item.id, language),
          renderItemBlock(source, item.id, language),
          renderItemPageTemplate(source, item.id, language),
        );
      }
    }

    syncGeneratedFile(`${kitsBase}/README.md`, renderKitsIndexReadme(bundles, language));
    for (const bundle of bundles) {
      syncBlockPage(
        kitPagePath(bundle.id, language),
        renderKitBlock(source, bundle.id, language),
        renderKitPageTemplate(source, bundle.id, language),
      );
    }

    syncBlockPage(
      commandsIndexPath(language),
      renderCommandsIndexBlock(docsRoot, commands, language),
      renderCommandsIndexTemplate(docsRoot, commands, language),
    );
  }

  return {
    ok: options.write ? true : outdated.length === 0,
    created,
    updated,
    outdated,
    itemCount: items.size,
    kitCount: bundles.length,
  };
}
