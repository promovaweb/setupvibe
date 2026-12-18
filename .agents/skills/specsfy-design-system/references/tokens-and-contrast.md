# Tokens, Tailwind 4 Wiring, and Contrast Remediation

## Tailwind 4 Structure

`theme.css` has four parts:

1. `:root` and `.dark` (plus optional `[data-theme="teal"]`): hold all OKLCH
   color values and custom properties.
2. `@theme inline`: maps every semantic variable (`--color-background: var(--background)`,
   `--font-sans: var(--sf-font-sans)`, `--radius-lg: var(--radius)`) so
   Tailwind utilities read live CSS variables without recompilation on theme
   switch.
3. `@theme`: static type scale tokens (`--text-display` .. `--text-code`) and
   easing curves (`--ease-out-quart` .. `--ease-spring`).
4. `@layer base` and `@utility sf-*`: base typography, focus-visible ring,
   `sf-container`, `sf-fluid`, `sf-measure`, `sf-section`, and `sf-figure`.

## Wiring in React + Vite / Inertia

1. Configure `@tailwindcss/vite` in `vite.config.ts`.
2. Import `theme.css` once in the app entry (`resources/js/app.tsx` or
   `src/main.tsx`).
3. Apply `.dark` on `<html>` before first paint using an inline script in the
   HTML shell to prevent theme flash.

## Contrast Remediation Table

| Failing Pair | Light Mode Fix | Dark Mode Fix |
| --- | --- | --- |
| `muted-foreground` on `background`/`card` | Lower `L` to `0.42`–`0.48` (step 700) | Raise `L` to `0.68`–`0.74` (step 400) |
| `primary-foreground` on `primary` | Lower `primary` `L` (step 700/800) or use dark `primary-fill-foreground` for bright fills | Use step 300/400 `primary` with step 950 `primary-foreground` |
| `accent-foreground` on `accent` | Keep `accent` at step 100 (`L >= 0.92`) with step 800 text | Keep `accent` at step 800/900 with step 100 text |
| `destructive`/`success`/`warning`/`info` | Step 600–700 with step 50 foreground; `*-soft` at step 100 | Step 300–400 with step 950 foreground; `*-soft` at step 950 |
| `input` / `border-strong` on `background` | Lower `L` to `<= 0.56` (step 600) for >= 3:1 | Raise `L` to `>= 0.50` (step 500) for >= 3:1 |

Never fix contrast by adding text shadows, increasing font weight outside large
text thresholds, or using opacity to simulate gray text.
