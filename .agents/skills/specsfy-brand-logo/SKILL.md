---
name: specsfy-brand-logo
description: Conceptualizes and draws clean, editable SVG logos for Specsfy 2.0 with named group layers (g id), vector shapes and outlined text only, and theme CSS variables. Produces horizontal, vertical, symbol, monochrome-dark, monochrome-light, and favicon variants in brand/logo/*.svg plus clear-space and minimum-size rules in .specsfy/brand.json. Use after brand strategy, naming, and visual identity. Do not use for defining color palettes (specsfy-brand-identity) or channel templates (specsfy-brand-applications).
---

# Brand Logo System (Editable SVG)

## Role

Create or refine an original, clean, editable SVG logo system ready for
Specsfy's built-in vector logo editor (selection, pen, shapes, text, layers,
alignment, theme colors, export) and for production across web, app, and print.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json`.
- **Interaction mode:** `questions`.
- Present logo concepts and refinements via the MCP tool `questions_ask`
  (persisted in `.specsfy/questions/`). Fall back to the **Numbered Questions
  Contract** in the terminal if `questions_ask` is unavailable.

## Sources of Truth

Read before drawing:

- `.specsfy/project.json` — project language.
- `.specsfy/brand.json` — `strategy`, `naming` (`brandName`, `slogan`),
  `identity` (`visualDirection`, `palette.seeds`, `typography`), and existing
  `logo`.
- [references/logo-system.md](references/logo-system.md) — strict SVG contract,
  layer naming, CSS variables, variant matrix, and quality checks.
- [assets/logo-source-example.svg](assets/logo-source-example.svg) — reference
  example of clean layered SVG with theme CSS variables.

## Strict Editable SVG Contract

Every SVG written to `brand/logo/*.svg` MUST follow these rules so Specsfy's
vector editor and export pipeline work reliably:

1. **Named layers (`<g id="...">`):** Organize elements into semantic groups:
   - `layer-symbol` — brand mark / geometric icon;
   - `layer-wordmark` — brand name letterforms;
   - `layer-tagline` — optional slogan (only when `naming.slogan.enabled` is
     `true`);
   - `layer-background` — optional container shape (e.g., for `favicon.svg`).
2. **Vector shapes and converted outlines only:**
   - Use clean geometric primitives (`<path>`, `<rect>`, `<circle>`,
     `<ellipse>`, `<polygon>`, `<line>`).
   - Convert wordmark/letterform text to vector `<path>` outlines (never rely
     on `<text>` depending on an unbundled system font in final SVGs).
   - **Forbidden:** embedded raster `<image>` (`data:image/png`, etc.), fragile
     `<filter>` / blur / drop-shadow effects, external `<use href="http...">`,
     or `<script>` tags.
3. **Theme CSS variables for colors:**
   - Bind fills and strokes to theme variables with safe hex fallbacks from
     `.specsfy/brand.json` `identity.palette.seeds`:
     - `var(--brand-primary, <primaryHex>)`
     - `var(--brand-accent, <accentHex>)`
     - `var(--brand-fg, <fgHex>)`
     - `var(--brand-bg, <bgHex>)`
   - Monochrome variants use `currentColor` or explicit monochrome fg/bg
     variables (`var(--brand-mono-dark, #0F172A)` /
     `var(--brand-mono-light, #FFFFFF)`).
4. **Clean `viewBox` and geometry:**
   - Explicit integer `viewBox="0 0 W H"`, balanced optical margins, transparent
     canvas (except `favicon.svg` if a rounded badge is part of the icon), and
     predictable coordinates with at most 2 decimal places.

## Workflow

1. **Category Scan & Cliché Check:** Identify overused symbols in the product's
   category so concepts avoid generic lookalikes.
2. **Propose 3 Distinct Concepts:** Present at least three genuinely different
   visual ideas (not color swaps of one shape). Explain each concept's link to
   `strategy`, silhouette strength, scalability, and potential cliché risk. Ask
   the user to choose via `questions_ask` (or Numbered Questions Contract).
3. **Draw the Required SVG Variants** in `brand/logo/`:
   - `brand/logo/horizontal.svg` — symbol + wordmark side by side (primary web
     header / docs lockup);
   - `brand/logo/vertical.svg` — symbol stacked above wordmark (covers, slides,
     square layouts);
   - `brand/logo/symbol.svg` — standalone mark on a square `viewBox` (avatars,
     app icons, watermarks);
   - `brand/logo/monochrome-dark.svg` — single dark color for light
     backgrounds, print, and stamps;
   - `brand/logo/monochrome-light.svg` — single light color for dark
     backgrounds and overlays;
   - `brand/logo/favicon.svg` — simplified square icon optimized for `16×16`
     and `32×32` px legibility.
4. **Define Protection & Usage Rules:**
   - **Clear space (area of protection):** Define unit (e.g., height of the
     symbol or cap-height `x`) and minimum multiplier (`>= 1x` on all sides).
   - **Minimum size:** Specify digital minimums in `px` (e.g., `horizontal >=
     120px`, `vertical >= 80px`, `symbol >= 24px`, `favicon = 16px`) and print
     minimums in `mm`.
   - **Prohibited uses:** Stretching/skewing, rotating, recoloring outside theme
     tokens, adding drop shadows/outlines, placing dark lockup on dark surface,
     or rebuilding the wordmark with arbitrary text.
5. **Write Manifest & Update `.specsfy/brand.json`:**
   - Write `brand/logo/manifest.json` with variant ID, relative path,
     `viewBox`, intended background (`light` / `dark` / `any`), and SHA-256.
   - Update `logo` in `.specsfy/brand.json` with concept, theme variables,
     layer IDs, clear space, minimum sizes, prohibited uses, and variants.
6. **Verify & Archive:**
   - Archive any superseded logo files to `brand/archive/` before replacing.
   - Confirm every SVG has valid XML, clean `viewBox`, named `<g id>` layers,
     no raster embeds, and survives single-color and `16px` reduction.
   - Hand off to `specsfy-brand-applications` or `specsfy-brand-manual`.

## Guardrails

- Never present an AI-generated raster image as a final logo.
- Prefer the concept that remains recognizable after losing color, gradients,
  and promotional context.
