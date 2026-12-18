# Color Wheel, OKLCH Theme Seed & Typography Reference

Origin: Adapted from Brandfy `visual-system.md`, `circulo-cromatico.md`, and
`webfonts.md`, aligned with Specsfy 2.0 OKLCH Theme and curated Google Fonts
architecture on 2026-12-10.

## Color Wheel Harmony Schemes

Hue lives on a 360° wheel. Choose a harmony scheme before locking hex/OKLCH
values so the relationship between `primary` and `accent` is intentional and
reproducible:

| Scheme | Angular Relationship | Visual Effect | Best For |
| --- | --- | --- | --- |
| `monochromatic` | Same hue, varying lightness/chroma | Maximum unity, calm hierarchy | Brands whose contrast comes from typography and layout |
| `analogous` | Neighboring hues (`±30°`) | Natural, smooth cohesion | Systems avoiding sharp chromatic tension |
| `complementary` | Opposite hues (`180° ± 15°`) | Maximum contrast and energy | Clear call-to-action accents standing out from primary |
| `split-complementary` | Base + two neighbors of opposite (`150°`/`210°`) | Vibrant contrast with less tension | Expressive products needing high accent legibility |
| `triadic` | Three hues `120°` apart | Balanced variety (pick one dominant) | Multi-surface products with distinct functional accents |
| `tetradic` | Two complementary pairs (`60°`/`180°`/`240°`) | Rich palette (strict dominance required) | Large ecosystems with multiple product lines |

## From Brand Seed to OKLCH 50–950 Scale

Specsfy's Theme system uses **OKLCH** (`oklch(L C H)`) because OKLCH provides
perceptual uniformity across hues—unlike HSL, where yellow and blue at the same
lightness have wildly different contrast ratios.

- `specsfy-brand-identity` owns the **brand seeds**:
  - `primary` seed (brand anchor color);
  - `accent` seed (derived by the chosen harmony scheme);
  - `neutral` seed (pure or subtly primary-tinted neutral for surfaces/text).
- The Interface Theme (`specsfy-design-system`) expands these seeds into the
  50–950 OKLCH scales and assigns semantic roles (`background`, `surface`,
  `foreground`, `muted`, `border`, `primary`, `accent`, `ring`, `success`,
  `warning`, `destructive`) only from contrast-approved steps in light and dark
  modes.

## WCAG 2.2 Minimum Contrast Targets

- **Normal text:** `>= 4.5:1`
- **Large text (`>= 18pt` / `24px`, or `>= 14pt` / `18.66px` bold):** `>= 3:1`
- **UI components, icons, and focus indicators:** `>= 3:1`
- **Brand logo mark:** Exempt from WCAG text contrast strictly as logotype,
  but must still remain legible on both light and dark surfaces via dedicated
  variants.

## Curated Typography Rule (12 Google Fonts Sets)

Specsfy standardizes typography around **12 curated Google Fonts pairings**
defined in:

```text
specsfy/skills/specsfy-design-system/data/fonts.json
```

When selecting a pairing:
1. Verify diacritic coverage for the project and product languages (e.g.,
   `á, à, â, ã, ç, é, ê, í, ó, ô, õ, ú` for Portuguese).
2. Check tabular numerals and UI readability at `12px–14px` for software
   interfaces.
3. Confirm open-source licensing (e.g., SIL OFL 1.1 / Apache 2.0) as recorded in
   `fonts.json`.
4. Never introduce custom or uncurated fonts into `.specsfy/brand.json`
   `identity.typography`.

## Adverse-Condition Checklist

Before approving the visual identity, verify it holds up under:
- Single-color / grayscale output;
- Light mode, dark mode, and photographic backgrounds;
- Mobile viewports and distant projection;
- Long translated strings and dense numeric tables;
- Keyboard focus rings and color-blindness simulation;
- Absence of photography (typographic and geometric strength alone).
