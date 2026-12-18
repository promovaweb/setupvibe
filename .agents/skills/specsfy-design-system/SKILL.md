---
name: specsfy-design-system
description: Specialist in the Specsfy 2.0 design system over Tailwind 4. Creates and maintains theme.css with 65 semantic color roles, OKLCH 50-950 scales, measured WCAG 2.2 and APCA contrast, 12 locked Google Fonts OFL pairings, typographic scales, border radius, density, and motion tokens using the sf- prefix. Use when the user asks for palette, colors, theme, tokens, typography, fonts, spacing, dark mode, or when specsfy theme check fails or specsfy-design calls this stage. Do not use to write page layouts or business logic.
---

# Specsfy Design System

Maintains the single visual source of truth that all React + Tailwind 4
components read: `theme.css`. No component stores literal colors, fonts, radii,
or spacing values—changing the brand means updating `theme.css`.

Always write user-facing output and guide entries in the project's configured
language (`pt-BR` or `en`).

## Machine-Readable Data Rules

The `specsfy` binary reads and enforces the JSON contracts in `data/`:

| File | Contract |
| --- | --- |
| [data/fonts.json](data/fonts.json) | Exactly 12 Google Fonts OFL-1.1 pairings (heading, body, mono, weights, Fontsource packages, adjustments) |
| [data/type-scale.json](data/type-scale.json) | 4 allowed typographic scales (`system-compact`, `system-default`, `editorial`, `expressive`), ratios, line heights, tracking |
| [data/color-rules.json](data/color-rules.json) | OKLCH 50–950 lightness/chroma curve, 6 harmonies, 65 semantic color roles, allowed steps per mode, 36 contrast pairs |
| [data/radius.json](data/radius.json) | 4 radius presets (`sharp`, `technical`, `balanced`, `friendly`) and component mapping |
| [data/density.json](data/density.json) | 3 density presets (`compact`, `comfortable`, `spacious`) with control, table, and shell dimensions |
| [data/motion.json](data/motion.json) | 3 motion characters (`minimal`, `calm`, `expressive`), durations, easings, and reduced-motion rules |

Read [references/tokens-and-contrast.md](references/tokens-and-contrast.md) for
Tailwind 4 wiring, contrast remediation, and dark mode derivation. Use
[assets/theme.css](assets/theme.css) as the starter token stylesheet.

## Core Rules

1. **Single source of values.** All colors, fonts, radii, density, and motion
   tokens live in `theme.css` (`tokensFile` in `VIEWSPEC.md`). Zero literal
   colors, fixed Tailwind palette classes (`bg-teal-600`), or inline
   `font-family` outside `theme.css`.
2. **Use semantic roles, never raw steps.** Components consume `bg-background`,
   `text-foreground`, `bg-card`, `text-muted-foreground`, `bg-primary`,
   `border-border`, `border-input`, `ring-ring`, `bg-sidebar`, `text-success`,
   etc. Never use `dark:` overrides for semantic colors.
3. **OKLCH everywhere.** Express every color token in `oklch(L C H)` clipped to
   sRGB gamut.
4. **Locked data constraints.** Every font pairing must come from
   `data/fonts.json`, every scale from `data/type-scale.json`, every role step
   from `allowedSteps` in `data/color-rules.json`, and every radius, density,
   and motion preset from their respective JSON files.
5. **Measured contrast on every pair.** Normal text >= 4.5:1 (APCA Lc >= 60),
   comfortable primary text >= 7.0:1 (APCA Lc >= 75), large text / icons /
   inputs / focus rings / chart series >= 3.0:1 (APCA Lc >= 45) in both light
   and dark modes. Run `specsfy theme check` after every change.
6. **Tinted neutrals.** Neutral surfaces carry a subtle chroma of the primary
   hue (`0.004`–`0.02`). Avoid pure `#000000`, `#ffffff`, or untinted gray on
   surfaces.
7. **Brand palette feeds the theme.** When a Brand module palette exists in
   `.specsfy/`, derive the primary base color and typography from it.
8. **`sf-` prefix.** Theme font variables and layout utilities use `sf-`:
   `--sf-font-sans`, `--sf-font-heading`, `--sf-font-mono`, `sf-container`,
   `sf-fluid`, `sf-measure`, `sf-section`, `sf-figure`.
9. **Light and dark are derived independently.** Never invert light values;
   assign mode-appropriate OKLCH steps and audit contrast in both modes.
10. **Keep `VIEWSPEC.md` in sync.** Record base color, harmony, measured
    contrast ratios, font preset, type scale, radius, density, and motion
    character in `VIEWSPEC.md`.

## Steps

### 1. Inspect Existing Theme

```bash
specsfy theme show --json
specsfy theme check --json
specsfy viewspec guide --json
```

If no `theme.css` exists, copy [assets/theme.css](assets/theme.css) into the
project's stylesheet directory and import it from the React entry file.

### 2. Generate and Audit Palette

```bash
specsfy palette wheel "<base-color>"
specsfy palette generate --base "<base-color>" --harmony split-complementary --format css
specsfy theme check
```

Verify every pair in `data/color-rules.json` passes WCAG 2.2 AA (and 7:1 for
primary text surfaces). Adjust OKLCH `L` in small steps if any pair fails.

### 3. Configure Typography, Radius, Density, and Motion

- Pick one of the 12 pairings from `data/fonts.json`. Install its Fontsource
  packages or load the Google Fonts stylesheet and map `--sf-font-heading`,
  `--sf-font-sans`, and `--sf-font-mono`.
- Pick one scale from `data/type-scale.json`, one radius from `data/radius.json`,
  one density from `data/density.json`, and one motion preset from
  `data/motion.json`.

### 4. Validate and Record

Run `specsfy theme check` and confirm exit code 0 in both light and dark modes.
Update `VIEWSPEC.md` sections (`## Colors`, `## Typography`, `## Layout`,
`## Shapes`, `## Motion`, and `## Learnings`).

## Output

Report: `theme.css` path, base color and harmony, measured contrast summary for
light and dark modes, selected preset IDs (`fonts`, `type-scale`, `radius`,
`density`, `motion`), and `specsfy theme check` result.
