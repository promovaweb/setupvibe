/**
 * Folders of the embedded reference manuals, one per edition.
 *
 * This is the only place that maps an edition to its documentation folder.
 * The coverage meter (`shared/docs/coverage.ts`, `bun run docs:coverage`) and
 * the documentation tests read it, so a folder moved or added here is picked
 * up everywhere. Each folder holds the eight topics in Portuguese and the same
 * eight in `en/`. A folder or a file that does not exist counts as 0%.
 */
import type { DocsLanguage, EditionId } from "../core/app/edition.ts";

/** Reference folder of each edition, relative to the repository root, in `EDITIONS` order. */
export const DOC_FOLDERS: Readonly<Record<EditionId, string>> = Object.freeze({
  remote: "remote/docs",
  macos: "platforms/macos/docs",
  windows: "platforms/windows/docs",
  wsl: "platforms/wsl/docs",
  omarchy: "omarchy/docs",
  desktop: "desktop/docs",
  server: "server/docs",
});

/** The eight topic files every folder publishes, in both languages. */
export const DOC_FILES = ["README.md", "cli.md", "tui.md", "mcp.md", "configuration.md", "exit-codes.md", "troubleshooting.md", "migration.md"] as const;

export type DocFile = (typeof DOC_FILES)[number];

/** Command map shared by the editions, one file per language. */
export const COMMAND_MAPS: Readonly<Record<DocsLanguage, string>> = Object.freeze({
  "pt-BR": "docs/comandos.md",
  en: "docs/en/commands.md",
});

/** Folder of one edition in one language, relative to the repository root. */
export function docFolder(id: EditionId, language: DocsLanguage): string {
  return language === "en" ? `${DOC_FOLDERS[id]}/en` : DOC_FOLDERS[id];
}

/** Command shown in the headings and examples of an edition (`{{bin}}`). */
export function editionBin(id: EditionId): string {
  return `setupvibe ${id}`;
}

/** Section labels of `cli.md` and `mcp.md`, per language. */
export const DOC_LABELS = Object.freeze({
  "pt-BR": {
    command: ["Sintaxe", "Argumentos e options", "Saída", "Efeitos persistentes", "Permissões", "Recusas e exit codes", "Limites", "Exemplos"],
    mcp: ["Finalidade", "Entrada", "Saída", "Efeitos e permissões", "Recusas e limites", "Exemplos"],
  },
  en: {
    command: ["Syntax", "Arguments and options", "Output", "Persistent effects", "Permissions", "Refusals and exit codes", "Limits", "Examples"],
    mcp: ["Purpose", "Input", "Output", "Effects and permissions", "Refusals and limits", "Examples"],
  },
} as const satisfies Record<DocsLanguage, { command: readonly string[]; mcp: readonly string[] }>);
