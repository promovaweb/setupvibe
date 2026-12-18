---
name: specsfy-brand-applications
description: Designs and produces priority brand applications and editable SVG channel templates (Instagram, LinkedIn, Email, YouTube, Open Graph, and UI/print touchpoints) in brand/templates/ and brand/applications/, keeping .specsfy/brand.json updated. Use after logo and visual identity are approved. Do not use for creating the logo itself (specsfy-brand-logo) or compiling the brand manual (specsfy-brand-manual).
---

# Brand Applications & Channel Templates

## Role

Turn the approved brand system (strategy, voice, OKLCH palette seed, curated
typography, and layered SVG logo) into practical, editable channel templates
and priority brand applications that teams and agents can reuse reliably.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json` (all
  template copy placeholders, usage notes, and sample exports use the project
  language).
- **Interaction mode:** `questions`.
- Confirm priority channels with the user via the MCP tool `questions_ask`
  (persisted in `.specsfy/questions/`), falling back to the **Numbered
  Questions Contract** in the terminal if unavailable.

## Sources of Truth

Read before creating templates:

- `.specsfy/project.json` — project language.
- `.specsfy/brand.json` — `strategy`, `voice`, `identity`, `logo`, and
  existing `applications`.
- `brand/logo/*.svg` — approved logo variants (never recreate the logo with
  raw text).
- [references/applications-and-channels.md](references/applications-and-channels.md).

## Workflow

1. **Select Priority Channels from Real Usage:**
   - Choose only the channels the project actually uses (e.g., Open Graph & web
     header, transactional email, LinkedIn, Instagram, YouTube, pitch deck, or
     print). Do not bloat `brand/` with unused formats.
2. **Build Editable SVG Templates in `brand/templates/`:**
   - Use clean layered SVG (`<g id="layer-background">`, `<g id="layer-content">`,
     `<g id="layer-logo">`, `<g id="layer-guides">`).
   - Bind colors to the brand's theme CSS variables (`var(--brand-primary, ...)`,
     `var(--brand-accent, ...)`, `var(--brand-fg, ...)`, `var(--brand-bg, ...)`)
     and reference the selected Specsfy Google Fonts pairing.
   - Keep clear editable fields for headline, supporting line, image slot, CTA,
     and signature, respecting the safe zones and dimensions in
     [references/applications-and-channels.md](references/applications-and-channels.md).
3. **Web & Product UI Touchpoints (Specsfy UI Rule):**
   - Whenever an application is a web preview, landing section, email preview,
     or UI component (e.g., branded header, auth card, social preview), build
     with **React + Tailwind 4** using free component libraries (**shadcn/ui**
     primitives, **ReUI**, **Kokonut UI**, or other permissive free React +
     Tailwind libraries with recorded origin) adapted to the brand's Theme
     tokens—never reinvent primitives from scratch.
4. **Produce Priority Samples in `brand/applications/`:**
   - Generate at least one realistic sample per selected channel using real
     product copy written in the approved `voice` (never Lorem Ipsum).
   - Remove or hide `layer-guides` on exported pieces.
   - Inspect each piece at actual consumption size (mobile feed, email client,
     link preview card, or print proof) for legibility, contrast, safe zone
     compliance, and correct logo variant.
5. **Document & Persist:**
   - Record every template (ID, channel, path, dimensions, `safeZonePx`,
     `logoVariant`) and export in `.specsfy/brand.json` under `applications`.
   - Document character limits, alt text guidance, and usage rules for
     `specsfy-brand-manual` to include in `BRAND.md`.

## Guardrails

- Never stretch, distort, or re-type the logo inside a template; always embed
  the approved SVG geometry from `brand/logo/`.
- Never use unauthorized photography; record source and license for any photo
  placed in an application.
- Test templates with short titles, long titles, and no-photo states so they
  work reliably for both humans and agents.
