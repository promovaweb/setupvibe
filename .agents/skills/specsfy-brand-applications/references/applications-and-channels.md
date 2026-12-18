# Channel Specifications & Application Guidelines

Origin: Adapted from Brandfy `applications.md` and `channel-guides.md` on
2026-12-10 for Specsfy 2.0.

## Standard Digital Channel Specs

| Channel / Piece | Dimensions (px) | Safe Zone | Key Composition Rules |
| --- | --- | --- | --- |
| Open Graph / Link Card | `1200 × 630` | `64 px` all sides | Single clear headline, crisp `horizontal` logo, high contrast for small social previews |
| Instagram Carousel (Cover & Slide) | `1080 × 1350` | `96 px` all sides | One argument per slide; test center `1080 × 1080` crop for profile grid |
| LinkedIn Post | `1200 × 1200` | `72 px` all sides | Short title + optional support line + discreet signature; leave prose in post caption |
| Email Header | `1200 × 400` | Center half | Keep core message centered; use real HTML text in body for accessibility and translation |
| YouTube Thumbnail | `1280 × 720` | `64 px` all sides | Bold focal element + 3–5 word title; verify readability at `168 × 94` px |
| YouTube Banner | `2560 × 1440` | Central `1546 × 423` | Keep all text and logo strictly inside the central cross-device safe zone |
| Social Avatar / App Icon | `512 × 512` | `64 px` padding | Use `symbol.svg` or `favicon.svg`; test circular crop |

## Additional Touchpoints (When Needed)

- **Digital product:** favicon set, splash screen, branded auth/onboarding
  surfaces (React + Tailwind 4 with shadcn/ui / ReUI / Kokonut UI primitives
  styled by the Theme tokens).
- **Documents & sales:** presentation cover/content slides, proposal template,
  email signature.
- **Physical / print:** business card, letterhead, packaging, event badge/banner
  (document bleed `3–5 mm`, CMYK/print profile, and production specs).
- **Co-branding & sub-brands:** lockup spacing, visual hierarchy, and partner
  logo balance.

## Rules for Agents & Designers

1. Read `.specsfy/brand.json` and `BRAND.md` before editing any template.
2. Never distort the logo or rebuild it as plain `<text>`.
3. Keep one primary idea per piece; avoid cramming paragraphs into images.
4. Keep layout guides in `<g id="layer-guides">` and strip/hide that layer on
   export.
5. Check WCAG contrast (`>= 4.5:1` normal text, `>= 3:1` large text) after
   rendering/rasterization.
6. Provide meaningful alt text for every exported visual piece.
7. Separate editable templates (`brand/templates/`) from final exports
   (`brand/applications/`).
