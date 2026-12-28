/**
 * Documentation coverage and interface guide tests for SPEC-0055 (color themes).
 *
 * Covers the three documentation acceptance scenarios of US-004 / FR-010:
 * - AC-021: 100% coverage across all seven editions in pt-BR and en (`tui.palette`,
 *   all eleven values, global `P` key and Service module `c` key).
 * - AC-022: user guides `docs/user/04-a-tui.md` and `docs/user/12-servico-web-api-e-mcp.md`.
 * - AC-023: `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, Hallmark stamp in
 *   `web/src/styles/app.css`, and `designfy viewspec validate 0005`.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DOCS_LANGUAGES, EDITIONS, type EditionId } from "../core/app/edition.ts";
import { isComplete, measureCoverage } from "../docs/coverage.ts";
import { docFolder } from "../docs/folders.ts";
import { DEFAULT_PALETTE, PALETTE_IDS } from "../palettes.ts";

const REPO_ROOT = join(import.meta.dir, "..", "..");
const SERVICE_EDITIONS: readonly EditionId[] = ["remote", "linux", "server", "omarchy"];

/** Reads a repository-relative UTF-8 file, returning an empty string when absent. */
function readRepoFile(relativePath: string): string {
  const fullPath = join(REPO_ROOT, relativePath);
  return existsSync(fullPath) ? readFileSync(fullPath, "utf8") : "";
}

/** Extracts rule IDs (`{#...}`) declared outside `## Aprendizados` in `VIEWSPEC.md`. */
function extractGuideRuleIds(markdown: string): Set<string> {
  const beforeLearnings = markdown.split(/^## Aprendizados$/m)[0] ?? markdown;
  return new Set([...beforeLearnings.matchAll(/\{#([a-z0-9]+)\}/g)].map((m) => m[1]!));
}

/** Extracts bullet entries under `## Aprendizados` in `VIEWSPEC.md`. */
function extractLearningLines(markdown: string): string[] {
  const section = markdown.split(/^## Aprendizados$/m)[1] ?? "";
  return section
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "));
}

describe("SPEC-0055 color themes documentation", () => {
  // SPECSFY: SPEC-0055 AC-021 US-004 FR-010 NFR-003
  test("AC-021 seven edition manuals reach 100% coverage and document tui.palette (21 themes) and P/c keys", () => {
    expect(PALETTE_IDS).toHaveLength(21);
    const reports = measureCoverage();
    const incomplete = reports
      .filter((report) => report.missing.length > 0 || report.percent < 100)
      .map((report) => ({
        edition: report.edition,
        language: report.language,
        percent: report.percent,
        missing: report.missing.map((m) => `${m.file}: ${m.kind} ${m.item}`),
      }));
    expect(incomplete).toEqual([]);
    expect(isComplete(reports)).toBe(true);
    expect(reports.length).toBe(14);

    for (const edition of EDITIONS) {
      for (const language of DOCS_LANGUAGES) {
        const folder = docFolder(edition, language);
        const config = readRepoFile(`${folder}/configuration.md`);
        const paletteRows = config
          .split("\n")
          .filter((line) => line.trim().startsWith("|") && line.includes("`tui.palette`"));

        expect({ folder, hasPaletteRow: paletteRows.length > 0 }).toEqual({ folder, hasPaletteRow: true });
        expect(paletteRows.some((row) => /\benum\b/.test(row))).toBe(true);
        expect(paletteRows.some((row) => row.includes(`\`${DEFAULT_PALETTE}\``))).toBe(true);
        for (const id of PALETTE_IDS) {
          expect({ folder, id, documented: paletteRows.some((row) => row.includes(`\`${id}\``)) }).toEqual({
            folder,
            id,
            documented: true,
          });
        }

        const tui = readRepoFile(`${folder}/tui.md`);
        expect({ folder, hasGlobalP: tui.includes("`P`") }).toEqual({ folder, hasGlobalP: true });
        expect({ folder, hasSetupVibeName: tui.includes("SetupVibe") }).toEqual({ folder, hasSetupVibeName: true });
        expect({ folder, legacyBrandName: /Marca SetupVibe|SetupVibe Brand/.test(tui) }).toEqual({
          folder,
          legacyBrandName: false,
        });

        if (SERVICE_EDITIONS.includes(edition)) {
          const serviceTitle = language === "pt-BR" ? "Serviço" : "Service";
          const hasServiceC = tui
            .split("\n")
            .some((line) => line.includes(serviceTitle) && line.includes("`c`"));
          expect({ folder, hasServiceC }).toEqual({ folder, hasServiceC: true });
        }
      }
    }
  }, 30_000);

  // SPECSFY: SPEC-0055 AC-022 US-004 FR-010 NFR-003
  test("AC-022 user guides 04 and 12 document the twenty-one color themes, SetupVibe name, mode independence and API palette field", () => {
    const tuiGuide = readRepoFile("docs/user/04-a-tui.md");
    expect(tuiGuide).toContain("`tui.palette`");
    expect(tuiGuide).toContain("`tui.theme`");
    expect(tuiGuide).toContain("`P`");
    expect(tuiGuide).toMatch(/Marinho/i);
    expect(tuiGuide).toContain("SetupVibe");
    expect(tuiGuide).not.toContain("Marca SetupVibe");
    expect(tuiGuide).toMatch(/vinte e um|21/i);
    expect(tuiGuide).toMatch(/truecolor/i);
    expect(tuiGuide).toMatch(/independent/i);
    for (const id of PALETTE_IDS) {
      expect({ file: "docs/user/04-a-tui.md", id, present: tuiGuide.includes(`\`${id}\``) }).toEqual({
        file: "docs/user/04-a-tui.md",
        id,
        present: true,
      });
    }

    const webGuide = readRepoFile("docs/user/12-servico-web-api-e-mcp.md");
    expect(webGuide).toContain("/settings/appearance");
    expect(webGuide).toContain("Aparência");
    expect(webGuide).toMatch(/Marinho/i);
    expect(webGuide).toMatch(/Petróleo/i);
    expect(webGuide).toContain("SetupVibe");
    expect(webGuide).not.toContain("Marca SetupVibe");
    expect(webGuide).toMatch(/vinte e um|21/i);
    expect(webGuide).toMatch(/independent/i);
    expect(webGuide).toContain("`palette`");
    expect(webGuide).toMatch(/GET \/api\/v1\/settings[^\n]*palette|palette[^\n]*GET \/api\/v1\/settings/i);
    expect(webGuide).toMatch(/PATCH \/api\/v1\/settings[^\n]*palette|palette[^\n]*PATCH \/api\/v1\/settings/i);
  });

  // SPECSFY: SPEC-0055 AC-023 US-004 FR-010 NFR-003
  test("AC-023 design system docs, Hallmark stamp and VIEWSPEC guide reflect Marinho default, SetupVibe name and twenty-one themes", () => {
    const docs = ["DESIGNSYSTEM.MD", "INTERFACE.md", "VIEWSPEC.md"] as const;
    for (const file of docs) {
      const content = readRepoFile(file);
      expect({ file, hasMarinho: content.includes("Marinho") }).toEqual({ file, hasMarinho: true });
      expect({ file, hasTwentyOne: /vinte e um|21/i.test(content) }).toEqual({ file, hasTwentyOne: true });
      expect({ file, legacyBrandName: /Marca SetupVibe|SetupVibe Brand/.test(content) }).toEqual({
        file,
        legacyBrandName: false,
      });
      expect({ file, hasLime: content.includes("#C5F23A") }).toEqual({ file, hasLime: true });
      expect({ file, hasNavy: content.includes("#0B1424") }).toEqual({ file, hasNavy: true });
      expect({ file, hasPetroleoHex: content.includes("#5AE5CE") }).toEqual({ file, hasPetroleoHex: true });
      expect({ file, hasDataPalette: content.includes("data-palette") }).toEqual({ file, hasDataPalette: true });
      expect({ file, hasPalettePicker: content.includes("PalettePicker") }).toEqual({ file, hasPalettePicker: true });
      expect({ file, hasAccentFill: /--color-accent-fill|accent-fill/.test(content) }).toEqual({
        file,
        hasAccentFill: true,
      });
    }

    const appCssTop = readRepoFile("web/src/styles/app.css").split("\n").slice(0, 40).join("\n");
    expect(appCssTop).toMatch(/Hallmark[^\n]*spec 0055/i);

    // Every entry under ## Aprendizados in VIEWSPEC.md must have a single valid destination.
    const viewspecGuide = readRepoFile("VIEWSPEC.md");
    const ruleIds = extractGuideRuleIds(viewspecGuide);
    const learnings = extractLearningLines(viewspecGuide);
    expect(learnings.length).toBeGreaterThan(0);
    for (const line of learnings) {
      const dest = line.split("→")[1]?.trim() ?? "";
      const singleRule = /^\{\#([a-z0-9]+)\}$/.exec(dest);
      const validDest =
        (singleRule !== null && ruleIds.has(singleRule[1]!)) ||
        dest === "proposta" ||
        /^descartado:\s*\S+/.test(dest);
      expect({ line, dest, validDest }).toEqual({ line, dest, validDest: true });
    }

    // When designfy CLI is installed locally, run the official validator on viewspec 0005.
    const designfyBin = Bun.which("designfy");
    if (designfyBin) {
      const proc = Bun.spawnSync([designfyBin, "viewspec", "validate", "0005", "--json"], {
        cwd: REPO_ROOT,
        env: { ...process.env, PATH: `${process.env.HOME ?? ""}/.bun/bin:${process.env.PATH ?? ""}` },
        stdout: "pipe",
        stderr: "pipe",
      });
      const stdout = new TextDecoder().decode(proc.stdout);
      const parsed = JSON.parse(stdout) as { ok?: boolean; data?: { valid?: boolean; guide?: string; errors?: unknown[] } };
      expect(proc.exitCode).toBe(0);
      expect(parsed.data?.valid).toBe(true);
      expect(parsed.data?.guide).toBe("valid");
      expect(parsed.data?.errors).toEqual([]);
    }
  });
});
