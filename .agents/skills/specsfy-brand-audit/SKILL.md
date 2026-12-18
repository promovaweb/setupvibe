---
name: specsfy-brand-audit
description: Audits the integrity, consistency, accessibility, SVG cleanliness, font-catalog compliance, and manual/PDF parity of a Specsfy 2.0 brand across .specsfy/brand.json, brand/logo/*.svg, brand/templates/, BRAND.md, and brand/manual/brand-manual.pdf. Writes .specsfy/brand-audit.md without silently editing approved files. Use before declaring the Brand area complete or after major brand updates. Do not use to create strategy or assets from scratch.
---

# Brand Integrity & Consistency Audit

## Role

Verify the complete evidence chain of the project's brand before sign-off:

```text
definition (.specsfy/brand.json) → source files (brand/logo/*.svg, templates) → exports → applications → documentation (BRAND.md & PDF)
```

File presence alone proves nothing. Open and inspect the actual files to confirm
that strategy, voice, palette seeds, typography, SVGs, templates, `BRAND.md`,
and `brand/manual/brand-manual.pdf` strictly agree.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json` (write
  `.specsfy/brand-audit.md` and the final summary in the project language).
- **Interaction mode:** `audit` (non-interactive by default; report findings
  clearly and never silently modify approved brand files).

## Sources of Truth

Read and cross-check:

- `.specsfy/project.json` — project language.
- `.specsfy/brand.json` — canonical structured definitions.
- `BRAND.md` and `brand/README.md` — manual and index.
- `brand/logo/*.svg` and `brand/logo/manifest.json` — vector logo sources.
- `brand/templates/` and `brand/applications/` — channel templates and samples.
- `brand/manual/brand-manual.pdf` — compiled PDF (when built).
- `specsfy/skills/specsfy-design-system/data/fonts.json` — Specsfy's 12 curated
  Google Fonts pairings (when present).
- [references/audit-rubric.md](references/audit-rubric.md).

## Audit Checklist

### 1. Data & Strategy Completeness (`.specsfy/brand.json`)

- Confirm `schemaVersion`, `projectLanguage`, `governance.approver`, and no
  untracked placeholders.
- Confirm `strategy` has consistent `purpose`, `mission`, `values` (with
  expected + incompatible behaviors), `positioning`, `personality` (with
  anti-traits), and explicit `unknowns` for any open gap.
- Confirm `naming` has an approved `brandName` and indicative trademark check
  records with the mandatory non-legal-advice disclaimer.

### 2. Voice & Verbal Consistency

- Confirm `voice.principles` each include `limit`, `mechanism`, `example`, and
  `counterexample`, and `toneMatrix` covers sensitive states (`error`,
  `support`, `billing`, `crisis`).
- Spot-check sample copy in `BRAND.md` and `brand/applications/` against the
  voice rules.

### 3. Palette Seed, Accessibility & Typography

- Confirm `identity.palette.origin.source` is `research`, `user-preference`, or
  `existing-brand` (never arbitrary/unexplained).
- Confirm `identity.palette.harmony` and `seeds` (`primary`, `accent`,
  `neutral`) include valid hex and OKLCH values capable of meeting WCAG 2.2 AA
  contrast (`4.5:1` normal text, `3:1` large text/UI) in both light and dark
  modes.
- Confirm `identity.typography.pairingId` matches one of the 12 curated sets in
  `specsfy/skills/specsfy-design-system/data/fonts.json` (or flag as `Fix` if
  outside the catalog, or `Note` if the catalog file is not yet installed).

### 4. Editable SVG Logo Quality (`brand/logo/*.svg`)

- Confirm all 6 required variants exist (`horizontal`, `vertical`, `symbol`,
  `monochrome-dark`, `monochrome-light`, `favicon`) and match
  `brand/logo/manifest.json`.
- Inspect every SVG file directly for:
  - Valid XML and explicit integer `viewBox`;
  - Named `<g id="...">` layers (`layer-symbol`, `layer-wordmark`, etc.);
  - Zero `<image>`, `<filter>`, `<script>`, or unoutlined `<text>` tags;
  - Theme CSS variables (`var(--brand-*, #fallback)` or `currentColor`)
    matching `.specsfy/brand.json` `logo.themeVariables`.
- Confirm clear-space, minimum-size, and prohibited-use rules are recorded in
  both `.specsfy/brand.json` and `BRAND.md`.

### 5. Applications, Manual & PDF Parity

- Confirm every relative link in `BRAND.md` and `brand/README.md` resolves to
  an existing file.
- Confirm `brand/README.md` remains a concise index (not a duplicate manual).
- Confirm channel templates in `brand/templates/` respect safe zones, use the
  approved logo geometry, and strip `layer-guides` on exports.
- Confirm `brand/manual/brand-manual.pdf` exists and matches the current
  `BRAND.md` (or record a `Fix` if outdated or missing after final edits).

## Output & Severity Classification

Classify every finding using [references/audit-rubric.md](references/audit-rubric.md):

- **Blocker** — Trademark/legal risk, broken core SVG/file, critical WCAG
  failure, or unauthorized asset. Blocks Brand sign-off.
- **Fix** — Consistency mismatch between `.specsfy/brand.json`, SVGs,
  `BRAND.md`, templates, or PDF; font outside the 12 Specsfy sets. Fix before
  delivery.
- **Improvement** — Functional system with minor gaps or hardening
  opportunities.
- **Note** — Governance context requiring no immediate change.

Write the full report to `.specsfy/brand-audit.md` (evidence, file path, rule
violated, severity, owner, expected fix, and re-test step) and update `audit`
in `.specsfy/brand.json`.

## Guardrails

- Never silently edit approved brand files during an audit. Report findings and
  route fixes back to the responsible `specsfy-brand-*` skill.
- Close a finding only after re-opening and verifying the corrected file.
