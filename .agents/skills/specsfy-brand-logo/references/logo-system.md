# Editable SVG Logo System Reference

Origin: Adapted from Brandfy `logo-system.md` and `export-matrix.md` on
2026-12-10 for Specsfy 2.0's vector logo editor and OKLCH Theme integration.

## Required Variant Matrix (`brand/logo/`)

| Variant ID | File Path | Intended Surface | Notes |
| --- | --- | --- | --- |
| `horizontal` | `brand/logo/horizontal.svg` | Light & dark (via CSS vars) | Primary navbar, header, and document lockup |
| `vertical` | `brand/logo/vertical.svg` | Light & dark (via CSS vars) | Stacked symbol + wordmark for covers and cards |
| `symbol` | `brand/logo/symbol.svg` | Any | Square `viewBox` (e.g., `0 0 128 128`) for avatars and badges |
| `monochrome-dark` | `brand/logo/monochrome-dark.svg` | Light / print | Single dark ink (`var(--brand-mono-dark, #0F172A)`) |
| `monochrome-light` | `brand/logo/monochrome-light.svg` | Dark / photo overlay | Single light ink (`var(--brand-mono-light, #FFFFFF)`) |
| `favicon` | `brand/logo/favicon.svg` | Browser tab / app icon | Simplified bold geometry legible at `16×16` px |

## Layer & Markup Specification

- Root `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H" role="img" aria-labelledby="logo-title">`.
- Include `<title id="logo-title">Brand Name — Variant</title>`.
- Use semantic `<g id="...">` groups:
  - `layer-background` (optional, e.g., favicon container)
  - `layer-symbol` (mark geometry)
  - `layer-wordmark` (outlined `<path>` letterforms)
  - `layer-tagline` (outlined `<path>` slogan, only if enabled)
- Remove any `layer-guides` group before saving final variants.
- Define colors via theme CSS variables with hex fallbacks so the SVG responds
  automatically to Specsfy Theme changes and light/dark mode switches:

```xml
<path d="..." fill="var(--brand-primary, #2563EB)" />
<path d="..." fill="var(--brand-accent, #D97706)" />
<path d="..." fill="var(--brand-fg, #0F172A)" />
```

## Clear Space & Minimum Size Guidelines

- **Clear space:** Minimum `1×` the defined construction unit (typically the
  height of the symbol or cap-height `x` of the wordmark) on all four sides. No
  text, border, or graphic element may enter this zone.
- **Minimum digital sizes (baseline, adjust to geometry):**
  - `horizontal`: `120 px` width
  - `vertical`: `80 px` width
  - `symbol`: `24 px` width
  - `favicon`: `16 px` width
- **Minimum print sizes:**
  - `horizontal`: `30 mm` width
  - `vertical`: `20 mm` width
  - `symbol`: `8 mm` width

## Quality & Reduction Checklist

Verify every variant before approval:
1. Valid XML, explicit `viewBox`, no `width`/`height` mismatch.
2. All elements grouped under named `<g id>` layers.
3. Zero `<image>`, `<filter>`, `<script>`, or unoutlined `<text>` tags.
4. Colors use `var(--brand-*, #fallback)` or `currentColor`.
5. Silhouette stays unmistakable in single-color monochrome and at `16×16` px.
6. `brand/logo/manifest.json` lists every variant with path, `viewBox`,
   background, and SHA-256.
