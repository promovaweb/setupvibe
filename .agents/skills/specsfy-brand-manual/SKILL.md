---
name: specsfy-brand-manual
description: Compiles and structures the canonical editable brand manual (BRAND.md), operational index (brand/README.md), and PDF manual content in Specsfy 2.0, then invokes the Specsfy binary PDF engine (specsfy brand manual --pdf) to build brand/manual/brand-manual.pdf. Use after strategy, voice, identity, logo, and applications are approved, or whenever brand definitions change. Do not use to invent missing brand strategy or logo assets.
---

# Brand Manual & PDF Generation

## Role

Consolidate every approved decision from `.specsfy/brand.json` and the files in
`brand/` into a clear, decision-oriented brand manual (`BRAND.md`), maintain
the short operational index (`brand/README.md`), and build the distributable
PDF manual (`brand/manual/brand-manual.pdf`) using Specsfy's built-in PDF
engine.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json` (write
  `BRAND.md`, `brand/README.md`, section titles, and captions in the project's
  language).
- **Interaction mode:** `questions` (only when confirming missing metadata,
  custom cover subtitle, or unresolved discrepancies; use `questions_ask` MCP
  tool with the **Numbered Questions Contract** as fallback).

## Sources of Truth

Read before compiling:

- `.specsfy/project.json` — project name and language.
- `.specsfy/brand.json` — canonical structured source for all sections.
- `brand/logo/*.svg` and `brand/logo/manifest.json` — approved logo variants.
- `brand/templates/` and `brand/applications/` — channel templates and exports.
- Existing `BRAND.md` and `brand/README.md` (if present, preserve approved
  custom notes and exceptions).
- [references/manual-outline.md](references/manual-outline.md) — canonical
  11-section structure and PDF contract.

## Workflow

### 1. Verify Readiness

- Check `.specsfy/brand.json` for approved `strategy`, `naming`, `voice`,
  `identity`, and `logo`.
- Inspect the actual SVG files in `brand/logo/` and referenced application
  assets—never cite a file path without confirming it exists and matches the
  described variant.
- Clearly label any still-open item from `unknowns` as pending rather than
  hiding or inventing content.

### 2. Compile `BRAND.md` (Canonical Editable Source)

- Follow the 11-section outline in
  [references/manual-outline.md](references/manual-outline.md).
- Write every rule as a decision tool: principle, concrete application, limit,
  and real example. Remove decorative statements that cannot be linked to a
  file, behavior, proof, or owner.
- Use **relative paths** for all linked SVGs and images (e.g.,
  `brand/logo/horizontal.svg`) so links work identically in Markdown, the
  Specsfy web panel, and the compiled PDF.
- Preserve existing human-authored notes, exceptions, and changelog entries
  when updating an existing `BRAND.md`.

### 3. Maintain `brand/README.md` (Operational Index)

- Keep `brand/README.md` short: link back to `../BRAND.md` and list the
  directories and assets inside `brand/` (`logo/`, `manual/`, `templates/`,
  `applications/`, `archive/`) by purpose.
- Never duplicate the full manual inside `brand/README.md`.

### 4. Generate the PDF Manual via Specsfy Binary

Specsfy's binary includes the built-in PDF engine (merged from Ebookfy) that
renders `BRAND.md`, `.specsfy/brand.json`, and `brand/logo/*.svg` into a
print-ready A4 PDF under `brand/manual/brand-manual.pdf`.

- **CLI command:**

  ```bash
  specsfy brand manual --pdf --project <project-root>
  ```

- **MCP tool (when available):** `brand_manual_pdf` with `{ "project": "<project-root>" }`.
- Optional flags (when supported by the installed binary):
  - `--output brand/manual/brand-manual.pdf` — explicit output path;
  - `--input BRAND.md` — explicit Markdown source.
- If the binary command is not yet available in the current environment, leave
  `BRAND.md`, `brand/README.md`, and `brand/manual/` structure ready, record
  `manual.status = "review"` in `.specsfy/brand.json`, and note the exact
  command to run once the binary is updated.

### 5. Inspect & Update State

- Verify the compiled PDF: cover page, table of contents, page breaks, SVG logo
  rendering on light and dark swatches, typography, tables, relative links,
  headers/footers, and metadata.
- If anything looks wrong in the PDF, fix `BRAND.md`, `.specsfy/brand.json`, or
  the linked SVG—never edit the PDF directly—and re-run
  `specsfy brand manual --pdf`.
- Update `manual` in `.specsfy/brand.json` (`markdownPath`, `indexPath`,
  `pdfPath`, `lastBuiltAt`, `status`).
- Hand off to `specsfy-brand-audit`.

## Guardrails

- Never fabricate missing strategy, licenses, or assets to make the manual look
  complete.
- Keep `BRAND.md` and `.specsfy/brand.json` strictly aligned.
