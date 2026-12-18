# Brand Manual Outline & PDF Structure

Origin: Adapted from Brandfy `manual-outline.md` and `pdf-build.md` on
2026-12-10 for Specsfy 2.0's built-in PDF engine (`specsfy brand manual --pdf`).

## Canonical 11-Section Structure (`BRAND.md`)

Write all section titles and prose in the project's configured language:

1. **Brand Essence & Origin** — Why the system/company exists, origin story,
   and link to MVP context.
2. **Purpose, Mission, Vision, Values & Principles** — Including expected vs.
   incompatible behaviors for every value.
3. **Audiences, Positioning & Personality** — Target contexts, alternatives,
   bounded promise, differentiator, proof, refusals, and paired personality
   traits.
4. **Naming, Slogan & Verbal Identity** — Brand name, pronunciation, optional
   slogan, constant voice principles, situational tone matrix, core/supporting
   messages, vocabulary, and approved examples/counterexamples.
5. **Logo System** — Concept, all 6 variants (`horizontal`, `vertical`,
   `symbol`, `monochrome-dark`, `monochrome-light`, `favicon`), theme CSS
   variables, clear space, minimum digital/print sizes, and prohibited uses.
6. **Color System & Theme Seed** — Base color origin, color wheel harmony
   scheme, `primary`/`accent`/`neutral` OKLCH seeds, light/dark behavior, and
   WCAG 2.2 AA contrast rules.
7. **Typography** — Selected Specsfy Google Fonts pairing (from
   `specsfy/skills/specsfy-design-system/data/fonts.json`), display/body/mono
   roles, hierarchy, fallbacks, and license.
8. **Visual Language** — Photography, illustration, iconography, layout
   density, and motion principles.
9. **Applications & Channel Templates** — Priority digital, UI, social, email,
   and print applications with dimensions, safe zones, and logo variant rules.
10. **Accessibility, Licenses & Intellectual Property** — WCAG 2.2 compliance,
    font/image licenses, consent records, and indicative trademark check
    summary (with non-legal-advice disclaimer).
11. **Governance, Files & Revision History** — Official file map, manifest
    references, brand owner/approver, review cadence, exception process, and
    version log.

## PDF Engine Integration (`specsfy brand manual --pdf`)

- **Inputs read by the binary:** `BRAND.md`, `.specsfy/brand.json`, and
  referenced relative assets (`brand/logo/*.svg`, `brand/applications/*`).
- **Default output:** `brand/manual/brand-manual.pdf`.
- **Visual contract:** A4 layout, clean cover showing the brand's primary logo
  variant and color seed, automatic table of contents, brand typography from
  the selected Specsfy font pairing, high-resolution vector SVG rendering,
  accessible contrast tables, and running page headers/footers.
- **Verification checklist after build:**
  - Cover displays brand name, subtitle, and crisp vector logo;
  - Table of contents links match all 11 sections;
  - No broken images, clipped SVGs, or overflowing tables;
  - Light and dark logo variants are shown on their intended background
    swatches;
  - Pending `unknowns` are explicitly marked, never faked.
