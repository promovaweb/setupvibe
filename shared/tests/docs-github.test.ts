/**
 * Tests for the GitHub documentation catalog generator and coverage meter
 * (SPEC-0083).
 *
 * Uses small, fixed in-memory catalog fixtures and temporary folders under
 * `node_modules/.tmp-*`, with no network access.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DOCS_LANGUAGES, EDITIONS, type DocsLanguage, type EditionId } from "../core/app/edition.ts";
import type { BundleCatalog } from "../bundles.ts";
import type { Inventory } from "../inventory.ts";
import {
  CATALOG_END,
  CATALOG_START,
  CONCEPT_PAGES,
  EDITION_DOC_FILES,
  ITEM_SECTIONS,
  KIT_SECTIONS,
  PLACEHOLDER_COMMENT,
  commandsIndexPath,
  renderCommandsIndexBlock,
  renderItemBlock,
  renderKitBlock,
  syncCatalogDocs,
  type CatalogSource,
  type CommandIndexEntry,
} from "../docs/catalog-pages.ts";
import { findLegacyLaravelInstaller, measureGithubDocs } from "../docs/coverage.ts";

const TMP_BASE = join(import.meta.dir, "..", "..", "node_modules");
const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  mkdirSync(TMP_BASE, { recursive: true });
  const dir = mkdtempSync(join(TMP_BASE, `.tmp-${prefix}-`));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function fixtureSource(): CatalogSource {
  const linuxInventory: Inventory = {
    schemaVersion: 1,
    edition: "linux",
    updated: "2026-12-19",
    systems: ["ubuntu", "debian", "arch"],
    categories: [
      { id: "system", name: { "pt-BR": "Sistema", en: "System" } },
      { id: "languages", name: { "pt-BR": "Linguagens", en: "Languages" } },
    ],
    repositories: {},
    profiles: {
      essencial: {
        description: { "pt-BR": "Base essencial", en: "Essential base" },
        items: ["mise"],
      },
      completo: {
        description: { "pt-BR": "Ambiente completo", en: "Full setup" },
        extends: "essencial",
        items: ["php", "laravel-installer"],
      },
    },
    items: [
      {
        id: "mise",
        name: "mise",
        category: "system",
        description: {
          "pt-BR": "Gerenciador de runtimes e ferramentas.",
          en: "Runtime and tool manager.",
        },
        details: {
          "pt-BR": "Instala e fixa ferramentas no espaço do usuário.",
          en: "Installs and pins tools in user space.",
        },
        homepage: "https://mise.jdx.dev/",
        docs: "https://mise.jdx.dev/getting-started.html",
        version: "2026.11.6",
        versionPolicy: "exact",
        default: true,
        initOnly: true,
        install: {
          all: {
            method: "installer",
            url: "https://github.com/jdx/mise/releases/download/v{version}/mise-v{version}-{os}-{arch}",
            checksum: "release-sha256sums",
          },
        },
        verify: { command: "mise --version", expect: "2026.11.6" },
      },
      {
        id: "php",
        name: "PHP",
        category: "languages",
        description: {
          "pt-BR": "Interpretador PHP compilado pelo mise.",
          en: "PHP runtime built with mise.",
        },
        details: {
          "pt-BR": "Compila o PHP pelo mise.",
          en: "Builds PHP via mise.",
        },
        homepage: "https://www.php.net/",
        version: "8.6.0",
        versionPolicy: "exact",
        default: false,
        requires: ["mise"],
        install: {
          "debian-family": {
            method: "mise",
            tool: "php@8.6.0",
            systemPackages: ["libxml2-dev"],
          },
          arch: {
            method: "native",
            packages: ["php"],
          },
        },
        verify: { command: "php -v", expect: "PHP 8.6.0" },
      },
      {
        id: "laravel-installer",
        name: "Laravel CLI",
        category: "languages",
        description: {
          "pt-BR": "CLI oficial do Laravel.",
          en: "Official Laravel CLI.",
        },
        details: {
          "pt-BR": "Instalado pelo mise a partir das releases oficiais.",
          en: "Installed through mise from official releases.",
        },
        homepage: "https://laravel.com/",
        docs: "https://laravel.com/docs/installation",
        version: "0.5.5",
        versionPolicy: "exact",
        default: false,
        requires: ["php"],
        install: {
          unix: {
            method: "mise",
            tool: "github:laravel/cli-releases",
          },
        },
        verify: { command: "laravel --version", expect: "Laravel CLI 0.5.5" },
      },
    ],
  };

  const macosInventory: Inventory = {
    schemaVersion: 1,
    edition: "macos",
    updated: "2026-12-19",
    systems: ["macos"],
    categories: linuxInventory.categories,
    repositories: {},
    profiles: {
      essencial: {
        description: { "pt-BR": "Base essencial", en: "Essential base" },
        items: ["mise"],
      },
    },
    items: [
      linuxInventory.items[0]!,
      {
        ...linuxInventory.items[2]!,
        install: {
          macos: {
            method: "mise",
            tool: "github:laravel/cli-releases",
          },
        },
      },
    ],
  };

  const bundles: BundleCatalog = {
    schemaVersion: 1,
    bundles: [
      {
        id: "laravel",
        name: { "pt-BR": "Laravel", en: "Laravel" },
        description: {
          "pt-BR": "Stack PHP e Laravel com Laravel CLI.",
          en: "PHP and Laravel stack with Laravel CLI.",
        },
        icon: "php",
        editions: ["linux", "macos"],
        items: ["mise", "php", "laravel-installer"],
      },
    ],
  };

  const commands: CommandIndexEntry[] = [
    {
      path: "install",
      group: "install",
      description: "Install items from the inventory.",
      editions: ["linux", "macos"],
    },
    {
      path: "config",
      group: "config",
      description: "Manage settings.",
      editions: ["linux", "macos"],
    },
    {
      path: "config set",
      group: "config",
      description: "Set a configuration key.",
      editions: ["linux", "macos"],
    },
  ];

  return {
    inventories: {
      linux: linuxInventory,
      macos: macosInventory,
    },
    bundles,
    commands,
  };
}

function putFile(root: string, relPath: string, content: string): void {
  const full = join(root, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

/** Builds a complete, valid GitHub docs tree for the fixture source in both languages. */
function writeCompleteGithubDocs(source: CatalogSource): string {
  const root = makeTempDir("docs-github");

  // Provide minimal cli.md references for fixture editions so command index anchors resolve.
  const cliStub = [
    "# CLI",
    "",
    "### `{{bin}} install`",
    "",
    "### `{{bin}} config`",
    "",
    "### `{{bin}} config set`",
    "",
  ].join("\n");
  putFile(root, "linux/docs/cli.md", cliStub);
  putFile(root, "linux/docs/en/cli.md", cliStub);
  putFile(root, "platforms/macos/docs/cli.md", cliStub);
  putFile(root, "platforms/macos/docs/en/cli.md", cliStub);
  putFile(root, "docs/comandos.md", "# Comandos\n\nMapa.\n");
  putFile(root, "docs/en/commands.md", "# Commands\n\nMap.\n");

  syncCatalogDocs(root, source, { write: true });

  // Fill every generated placeholder so pages have content.
  const replacePlaceholders = (relPath: string) => {
    const full = join(root, relPath);
    const text = readFileSync(full, "utf8");
    writeFileSync(full, text.replaceAll(PLACEHOLDER_COMMENT, "Documented content."));
  };

  for (const lang of DOCS_LANGUAGES) {
    const itemsBase = lang === "pt-BR" ? "docs/itens" : "docs/en/items";
    const kitsBase = lang === "pt-BR" ? "docs/kits" : "docs/en/kits";
    replacePlaceholders(`${itemsBase}/system/mise.md`);
    replacePlaceholders(`${itemsBase}/languages/php.md`);
    replacePlaceholders(`${itemsBase}/languages/laravel-installer.md`);
    replacePlaceholders(`${kitsBase}/laravel.md`);

    // Root README
    putFile(root, lang === "pt-BR" ? "docs/README.md" : "docs/en/README.md", "# Docs\n\nOverview.\n");

    // Edition folders
    const editionsBase = lang === "pt-BR" ? "docs/edicoes" : "docs/en/editions";
    putFile(root, `${editionsBase}/README.md`, "# Editions\n\nAll editions.\n");
    for (const ed of EDITIONS) {
      for (const file of EDITION_DOC_FILES[lang]) {
        putFile(root, `${editionsBase}/${ed}/${file}`, `# ${ed} ${file}\n\nSteps for ${ed}.\n`);
      }
    }

    // Concept pages
    const conceptsBase = lang === "pt-BR" ? "docs/conceitos" : "docs/en/concepts";
    for (const file of CONCEPT_PAGES[lang]) {
      putFile(root, `${conceptsBase}/${file}`, `# ${file}\n\nConcept explanation.\n`);
    }
  }

  return root;
}

// SPECSFY: SPEC-0083 AC-001 AC-002 US-001 US-004 FR-001 FR-002 FR-003 NFR-001
describe("T001 · generated catalog blocks for items and kits", () => {
  test("item block includes editions, version, policy, install methods per system, dependencies, verify, kits and profiles", () => {
    const source = fixtureSource();
    const ptBlock = renderItemBlock(source, "laravel-installer", "pt-BR");
    const enBlock = renderItemBlock(source, "laravel-installer", "en");

    for (const block of [ptBlock, enBlock]) {
      expect(block).toContain(CATALOG_START);
      expect(block).toContain(CATALOG_END);
      expect(block).toContain("Laravel CLI");
      expect(block).toContain("`linux`");
      expect(block).toContain("`macos`");
      expect(block).toContain("`0.5.5`");
      expect(block).toContain("`exact`");
      expect(block).toContain("`completo`");
      expect(block).toContain("`mise`");
      expect(block).toContain("`github:laravel/cli-releases@0.5.5`");
      expect(block).toContain("[PHP](./php.md)");
      expect(block).toContain("`laravel --version`");
      expect(block).toContain("`Laravel CLI 0.5.5`");
      expect(block).toContain("[Laravel](../../kits/laravel.md)");
      expect(block).toContain("https://laravel.com/");
      expect(block).toContain("https://laravel.com/docs/installation");
    }

    // pt-BR and en share the exact same structural shape (same number of tables and lines).
    expect(ptBlock.split("\n").length).toBe(enBlock.split("\n").length);
    expect(ITEM_SECTIONS["pt-BR"].length).toBe(ITEM_SECTIONS.en.length);
  });

  test("item block shows sudo when native package manager or systemPackages requires it", () => {
    const source = fixtureSource();
    const ptBlock = renderItemBlock(source, "php", "pt-BR");
    const enBlock = renderItemBlock(source, "php", "en");

    expect(ptBlock).toContain("`ubuntu`");
    expect(ptBlock).toContain("`arch`");
    expect(ptBlock).toContain("sim");
    expect(enBlock).toContain("yes");
  });

  test("kit block includes editions and items in exact order in both languages", () => {
    const source = fixtureSource();
    const ptBlock = renderKitBlock(source, "laravel", "pt-BR");
    const enBlock = renderKitBlock(source, "laravel", "en");

    for (const block of [ptBlock, enBlock]) {
      expect(block).toContain(CATALOG_START);
      expect(block).toContain(CATALOG_END);
      expect(block).toContain("`linux`");
      expect(block).toContain("`macos`");
      const miseIdx = block.indexOf("mise.md");
      const phpIdx = block.indexOf("php.md");
      const laravelIdx = block.indexOf("laravel-installer.md");
      expect(miseIdx).toBeGreaterThan(-1);
      expect(phpIdx).toBeGreaterThan(miseIdx);
      expect(laravelIdx).toBeGreaterThan(phpIdx);
    }

    expect(ptBlock.split("\n").length).toBe(enBlock.split("\n").length);
    expect(KIT_SECTIONS["pt-BR"].length).toBe(KIT_SECTIONS.en.length);
  });
});

// SPECSFY: SPEC-0083 AC-006 US-004 FR-002 NFR-001
describe("T002 · missing item page and stale catalog block", () => {
  test("complete fixture tree measures 100% in pt-BR and en", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    for (const lang of DOCS_LANGUAGES) {
      const report = measureGithubDocs(lang, { docsRoot: root, source });
      expect(report.missing).toEqual([]);
      expect(report.percent).toBe(100);
      expect(report.total).toBeGreaterThan(0);
    }
    const check = syncCatalogDocs(root, source, { write: false });
    expect(check.ok).toBe(true);
    expect(check.outdated).toEqual([]);
  });

  test("missing item page drops github coverage below 100%", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    rmSync(join(root, "docs/itens/system/mise.md"));

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(report.missing.some((m) => m.file === "docs/itens/system/mise.md")).toBe(true);
  });

  test("stale catalog block counts as missing and --check fails", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    const target = join(root, "docs/itens/system/mise.md");
    const original = readFileSync(target, "utf8");
    writeFileSync(target, original.replace("2026.11.6", "2020.1.0"));

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(report.missing.some((m) => m.kind === "github-catalog-block" && m.file === "docs/itens/system/mise.md")).toBe(true);

    const check = syncCatalogDocs(root, source, { write: false });
    expect(check.ok).toBe(false);
    expect(check.outdated).toContain("docs/itens/system/mise.md");
  });
});

// SPECSFY: SPEC-0083 AC-004 US-003 FR-005 FR-006 NFR-002
describe("T003 · folder README and relative link validation", () => {
  test("a folder without README.md counts as missing", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    putFile(root, "docs/sem-readme/nota.md", "# Nota\n\nTexto.\n");

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(report.missing.some((m) => m.kind === "github-folder-readme" && m.file === "docs/sem-readme/README.md")).toBe(true);
  });

  test("broken relative file link and broken anchor link count as missing", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    putFile(
      root,
      "docs/conceitos/mise.md",
      "# mise\n\nVeja [arquivo inexistente](./nao-existe.md) e [seção inexistente](./kits.md#ancora-fantasma).\n",
    );

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(report.missing.some((m) => m.kind === "github-link" && m.file === "docs/conceitos/mise.md" && m.item.includes("./nao-existe.md"))).toBe(true);
    expect(report.missing.some((m) => m.kind === "github-link" && m.file === "docs/conceitos/mise.md" && m.item.includes("#ancora-fantasma"))).toBe(true);
  });
});

// SPECSFY: SPEC-0083 AC-003 AC-005 US-002 US-003 FR-004 FR-005
describe("T012 · edition folders and concept pages", () => {
  test("missing edition files count as missing in pt-BR and en", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    rmSync(join(root, "docs/edicoes/linux/instalacao.md"));
    rmSync(join(root, "docs/en/editions/linux/configuration.md"));

    const ptReport = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(ptReport.missing.some((m) => m.file === "docs/edicoes/linux/instalacao.md")).toBe(true);

    const enReport = measureGithubDocs("en", { docsRoot: root, source });
    expect(enReport.missing.some((m) => m.file === "docs/en/editions/linux/configuration.md")).toBe(true);
  });

  test("missing concept pages count as missing in pt-BR and en", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    rmSync(join(root, "docs/conceitos/shell-e-path.md"));
    rmSync(join(root, "docs/en/concepts/web-service-and-mcp.md"));

    const ptReport = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(ptReport.missing.some((m) => m.file === "docs/conceitos/shell-e-path.md")).toBe(true);

    const enReport = measureGithubDocs("en", { docsRoot: root, source });
    expect(enReport.missing.some((m) => m.file === "docs/en/concepts/web-service-and-mcp.md")).toBe(true);
  });
});

// SPECSFY: SPEC-0083 AC-007 US-001 FR-007
describe("T013 · legacy laravel-installer Composer text check", () => {
  test("flags text describing laravel-installer as a Composer global package or composer global require", () => {
    const badPt = "O SetupVibe instala o `laravel-installer` (pacote global do Composer) junto com o PHP.";
    const badCmd = "Instale com `composer global require laravel/installer` para ter o comando.";
    const badEn = "SetupVibe installs `laravel-installer` as a global Composer package.";

    expect(findLegacyLaravelInstaller(badPt, "docs/conceitos/kits.md").length).toBeGreaterThan(0);
    expect(findLegacyLaravelInstaller(badCmd, "docs/conceitos/kits.md").length).toBeGreaterThan(0);
    expect(findLegacyLaravelInstaller(badEn, "docs/en/concepts/kits.md").length).toBeGreaterThan(0);
  });

  test("allows migration notes and changelog files", () => {
    const migrationPt = "Na migração da spec 0081, o antigo `laravel/installer` do Composer foi removido e trocado pelo Laravel CLI pelo mise.";
    const migrationEn = "During migration, SetupVibe removes the legacy Composer `laravel/installer` package installed by `composer global require laravel/installer`.";

    expect(findLegacyLaravelInstaller(migrationPt, "docs/conceitos/kits.md")).toEqual([]);
    expect(findLegacyLaravelInstaller(migrationEn, "docs/en/concepts/kits.md")).toEqual([]);
    expect(findLegacyLaravelInstaller("Instale com `composer global require laravel/installer`.", "CHANGELOG.md")).toEqual([]);
  });

  test("coverage meter reports stale laravel-installer text in docs", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    putFile(root, "docs/conceitos/kits.md", "# Kits\n\nO kit instala `laravel-installer` como pacote global do Composer.\n");

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(report.missing.some((m) => m.kind === "github-stale-text" && m.file === "docs/conceitos/kits.md")).toBe(true);
  });
});

// SPECSFY: SPEC-0083 AC-004 US-003 FR-005
describe("T005 · commands index generation and coverage", () => {
  test("commands index groups commands with edition columns in R, M, W, WS, O, L, S order and real cli.md anchors", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);

    for (const lang of DOCS_LANGUAGES) {
      const file = commandsIndexPath(lang);
      const text = readFileSync(join(root, file), "utf8");
      expect(text).toContain(CATALOG_START);
      expect(text).toContain(CATALOG_END);
      expect(text).toContain("| R | M | W | WS | O | L | S |");
      expect(text).toContain("### `install`");
      expect(text).toContain("### `config`");
      const prefix = lang === "pt-BR" ? "../../" : "../../../";
      const suffix = lang === "pt-BR" ? "" : "/en";
      expect(text).toContain(`[L](${prefix}linux/docs${suffix}/cli.md#bin-install)`);
      expect(text).toContain(`[M](${prefix}platforms/macos/docs${suffix}/cli.md#bin-config-set)`);
    }

    const block = renderCommandsIndexBlock(root, source.commands!, "pt-BR");
    expect(block).toContain("| `config set` |");
  });

  test("missing command in commands index drops github coverage below 100%", () => {
    const source = fixtureSource();
    const root = writeCompleteGithubDocs(source);
    const ptIndex = join(root, "docs/comandos/README.md");
    const content = readFileSync(ptIndex, "utf8").replace(/^\| `config set` \|.*$/m, "");
    writeFileSync(ptIndex, content);

    const report = measureGithubDocs("pt-BR", { docsRoot: root, source });
    expect(report.percent).toBeLessThan(100);
    expect(
      report.missing.some((m) => m.kind === "github-commands-index" && m.file === "docs/comandos/README.md" && m.item === "linux: config set"),
    ).toBe(true);
  });
});
