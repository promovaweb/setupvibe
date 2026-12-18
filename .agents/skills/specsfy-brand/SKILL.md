---
name: specsfy-brand
description: Orchestrates the Brand area of Specsfy 2.0, bridging MVP and Interface. Coordinates brand strategy, naming and slogan, voice and tone, editable SVG logo design, OKLCH-seed palette and typography identity, channel applications, PDF brand manual generation, and brand audit. Maintains .specsfy/brand.json, BRAND.md, and brand/. Use when creating, refining, or auditing a project's brand in Specsfy. Do not use for MVP product definition (specsfy-00-mvp), UI mockup screens, or application code implementation.
---

# Specsfy Brand Orchestrator

## Role

`specsfy-brand` is the single conversational entry point for the **Brand** area
in Specsfy 2.0, sitting between **MVP** and **Interface** in the project flow
(`MVP → Brand → Specs → Mockup + Theme → System`).

Because a software system is often the company itself, the brand defines the
purpose, positioning, language, and visual seed of the system. You coordinate
the eight specialist skills in the `specsfy-brand-*` family, route context
between them, keep `.specsfy/brand.json` and `BRAND.md` synchronized, and
enforce the exit gate.

Do not ask the user to invoke specialist skills manually. When a stage requires
a specialist, load and execute that skill within the flow and report what
changed.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Always write generated brand documents, questions,
  summaries, and user-facing artifacts in the project's configured language
  (from `.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- When asking the user questions, prefer the MCP tool `questions_ask` (which
  records answers in `.specsfy/questions/`). When `questions_ask` is not
  available, fall back to the **Numbered Questions Contract** in the terminal:
  one question per round, three or more numbered options (recommended first),
  plus `Write another answer`, `Generate other options`, and `Advance` (localized
  to the project language), up to 8 questions per area.
- Never repeat a question whose answer is already confirmed in
  `.specsfy/mvp.json`, `MVP.md`, `.specsfy/brand.json`,
  `.specsfy/USER-PROFILE.md`, or the current conversation.

## Sources of Truth

Read before acting:

- `.specsfy/project.json` — project language, phase, and milestone.
- `.specsfy/mvp.json` and `MVP.md` (when present) — product, audience, problem,
  value proposition, and initial naming/positioning context. Never modify
  `MVP.md` from the Brand area.
- `.specsfy/brand.json` — canonical structured source for all brand data. See
  [references/brand-json.md](references/brand-json.md).
- `BRAND.md` — canonical editable brand manual at the project root.
- `brand/README.md` — short operational index of files inside `brand/`.
- [references/brand-methodology.md](references/brand-methodology.md) — four
  movements, seven cross-cutting criteria, and stage gates.

## Coordinated Flow

Execute only the stages needed to close gaps. An existing brand may skip an
already-approved stage when its source is recorded in `.specsfy/brand.json`.

1. **Bootstrap & Context Check**
   - Verify the project root and run `specsfy-setup` first if project context is
     missing.
   - Read `.specsfy/mvp.json` / `MVP.md` (if present) and `.specsfy/brand.json`
     (initialize from the schema in
     [references/brand-json.md](references/brand-json.md) if absent).
   - Ensure `brand/` directory structure exists (`brand/logo/`, `brand/manual/`,
     `brand/templates/`, `brand/applications/`, `brand/archive/`).
   - Show the user what was imported from MVP, what already exists, and what is
     still open.

2. **Strategy, Diagnosis & Interview** — invoke `specsfy-brand-strategy`
   - Audit existing brand materials if any, import MVP context, interview only
     for unresolved gaps, and define purpose, mission, vision, values,
     positioning, personality, and proof.

3. **Naming & Slogan** — invoke `specsfy-brand-naming`
   - Run when the brand name is open/provisional or when a verbal signature
     (slogan) is needed. Skip if both are already approved.

4. **Voice & Tone** — invoke `specsfy-brand-voice`
   - Define constant voice principles, situational tone matrix, vocabulary,
     core/supporting messages, and approved examples/counterexamples.

5. **Visual Identity (Palette Seed & Typography)** — invoke
   `specsfy-brand-identity`
   - Define visual direction, base color from research or user preference,
     color wheel harmony, and OKLCH palette seed that feeds Specsfy's Theme.
   - Select typography strictly from Specsfy's 12 curated Google Fonts pairings
     (`specsfy/skills/specsfy-design-system/data/fonts.json`).

6. **Logo System (Editable SVG)** — invoke `specsfy-brand-logo`
   - Design and draw the logo in clean, editable SVG with named `<g id>` layers,
     vector paths only, and theme CSS variables, producing `horizontal`,
     `vertical`, `symbol`, `monochrome-dark`, `monochrome-light`, and `favicon`
     variants in `brand/logo/*.svg`, plus clear-space and minimum-size rules.

7. **Applications & Channel Templates** — invoke `specsfy-brand-applications`
   - Create priority channel templates (`brand/templates/`) and real
     applications (`brand/applications/`) aligned with the brand's routine.

8. **Brand Manual & PDF** — invoke `specsfy-brand-manual`
   - Consolidate `BRAND.md` and `brand/README.md` from `.specsfy/brand.json`
     and approved assets, then compile the PDF via `specsfy brand manual --pdf`.

9. **Audit** — invoke `specsfy-brand-audit`
   - Verify the evidence chain across `.specsfy/brand.json`, SVGs, palette,
     typography, voice, applications, `BRAND.md`, and the compiled PDF.

## Scope & Idempotency

- Preserve approved sections and assets; archive superseded files under
  `brand/archive/` with date stamps before replacing them.
- Keep all brand data inside the user's project (`.specsfy/brand.json`,
  `BRAND.md`, `brand/`). Never store project brand artifacts outside the repo.
- Never silently overwrite user-edited files without reporting the diff and
  getting confirmation.

## Exit Gate

Do not declare the Brand area complete when any of the following remain:

- Core strategy fields (`purpose`, `positioning`, `personality`) unconfirmed;
- Brand name unconfirmed or unresolved trademark blocker;
- Palette seed or WCAG 2.2 contrast unverified;
- Typography pairing outside the 12 Specsfy Google Fonts sets;
- Missing required SVG logo variants in `brand/logo/` or dirty SVGs (embedded
  rasters, unnamed layers, hardcoded non-theme colors);
- `BRAND.md` out of sync with `.specsfy/brand.json` or `brand/README.md`;
- Unresolved `Blocker` or `Fix` findings from `specsfy-brand-audit`.

When closing, present a concise summary in the project language listing
created/updated files, confirmed decisions, Theme handoff readiness (palette
seed + font pairing), open items with owners, and audit status.
