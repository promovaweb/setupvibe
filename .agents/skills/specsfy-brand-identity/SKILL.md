---
name: specsfy-brand-identity
description: Defines the brand's visual identity in Specsfy 2.0, including art direction, color wheel palette that becomes the OKLCH 50-950 Theme seed, and typography selected strictly from Specsfy's 12 curated Google Fonts pairings. Updates .specsfy/brand.json for direct handoff to the Interface Theme. Use after strategy and voice to establish the visual system before designing the logo and Theme. Do not use for drawing the SVG logo (specsfy-brand-logo) or editing Tailwind theme.css directly.
---

# Brand Visual Identity (OKLCH Palette Seed & Typography)

## Role

Translate the approved brand strategy and voice into a coherent visual system
that bridges **Brand** and **Interface** in Specsfy 2.0:

1. **Art direction:** visual principles, density, material feel, photography,
   illustration, iconography, and motion rules.
2. **Brand palette → OKLCH Theme seed:** derive a color-wheel-grounded brand
   palette whose `primary`, `accent`, and `neutral` seeds directly feed
   Specsfy's OKLCH 50–950 Theme scale (light and dark modes, WCAG 2.2 AA).
3. **Curated typography:** choose typography **strictly** from Specsfy's 12
   curated Google Fonts pairings stored in
   `specsfy/skills/specsfy-design-system/data/fonts.json`.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json`.
- **Interaction mode:** `questions`.
- Present visual route choices, palette seeds, and typography pairings via the
  MCP tool `questions_ask` (persisted in `.specsfy/questions/`). Fall back to
  the **Numbered Questions Contract** in the terminal if `questions_ask` is
  unavailable.

## Sources of Truth

Read before proposing routes:

- `.specsfy/project.json` — project language.
- `.specsfy/brand.json` — `strategy` (`personality`, `positioning`,
  `audiences`), `naming`, `voice`, and any existing `identity`.
- `specsfy/skills/specsfy-design-system/data/fonts.json` — the authoritative
  catalog of Specsfy's 12 curated Google Fonts sets. Read this file whenever it
  is present in the installation; if not yet present in the local workspace,
  reference its path and record the pending catalog validation in `unknowns`.
- [references/color-and-typography.md](references/color-and-typography.md).

## Workflow

### 1. Translate Strategy into Visual Principles

- Build a translation matrix mapping each strategic personality trait to an
  observable visual principle (contrast, rhythm, density, corner geometry,
  imagery style) and its caricature limit.
- Propose 2–3 genuinely distinct visual routes with equivalent polish, stating
  central idea, strengths, trade-offs, and fit with the audience. Let the user
  pick one via `questions_ask` (or Numbered Questions Contract).

### 2. Define the Brand Palette (Seed for OKLCH Theme Scale)

- **Origin rule (mandatory):** The base hue must come from category/cultural
  research, an existing brand asset, or an explicit user preference—**never**
  from arbitrary agent taste. If neither research nor preference exists, ask
  the user first.
- **Color wheel harmony:** Select a harmony scheme from
  [references/color-and-typography.md](references/color-and-typography.md)
  (`monochromatic`, `analogous`, `complementary`, `split-complementary`,
  `triadic`, or `tetradic`) and derive `primary` and `accent` hues from the
  base hue, plus a balanced `neutral` seed (slightly tinted or pure neutral).
- **OKLCH handoff:** Express each seed in both hex and OKLCH
  (`oklch(L C H)`) and save them in `.specsfy/brand.json` under
  `identity.palette.seeds`. Specsfy's Theme engine (`specsfy-design-system`)
  expands these seeds into full 50–950 OKLCH scales and restricts UI roles to
  contrast-approved steps for both `:root` (light) and `.dark` (dark).
- **Accessibility check:** Verify that the chosen seeds can produce WCAG 2.2 AA
  contrast (`>= 4.5:1` for normal text, `>= 3:1` for large text, icons, and
  focus rings) in both light and dark modes, and that states never rely on
  color alone.

### 3. Select Typography (Strictly from Specsfy's 12 Google Fonts Sets)

- Read `specsfy/skills/specsfy-design-system/data/fonts.json`.
- Evaluate candidate pairings against real product tasks: long-form reading,
  dense UI tables/numbers, headings, code/monospace needs, target language
  diacritics (e.g., Portuguese accents), and brand personality.
- Recommend 2–3 matching sets from the 12 curated pairings and confirm the
  choice with the user.
- Record `catalogPath` (`specsfy/skills/specsfy-design-system/data/fonts.json`),
  `pairingId`, `displayFont`, `bodyFont`, `monoFont`, `rationale`, and
  `license` in `.specsfy/brand.json` under `identity.typography`.
- **Never** invent or pick a font outside Specsfy's 12 Google Fonts sets.

### 4. Document Imagery, Iconography & Motion

- Record concise, actionable rules for `photography`, `illustration`,
  `iconography`, and `motion` in `identity.visualDirection`.
- Verify the system remains recognizable even without the logo and survives
  adverse conditions (grayscale, small mobile screens, low-contrast displays,
  dense data tables, missing photos).

### 5. Persist & Hand Off

- Save all confirmed decisions in `.specsfy/brand.json` under `identity` and
  confirm with the user before setting `identity.status = "approved"`.
- Hand off to `specsfy-brand-logo` (which binds its SVG colors to these theme
  variables) and note readiness for the Interface Theme.

## Guardrails

- Never pick a base color arbitrarily without recording `origin.source`
  (`research`, `user-preference`, or `existing-brand`) and rationale.
- Never bypass `specsfy/skills/specsfy-design-system/data/fonts.json`.
- Do not write `theme.css` directly here; output the structured seeds in
  `.specsfy/brand.json` so the Theme area generates `theme.css` cleanly.
