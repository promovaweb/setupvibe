---
name: specsfy-design-responsive
description: Specialist in responsive layout for Specsfy 2.0 using Tailwind 4. Plans and adapts every React screen across mobile (390 px), tablet (820 px), desktop (1440 px), and wide (1920 px) with mobile-first breakpoints, container queries, fluid type and spacing, 44 px touch targets, mobile drawers, and contained tables, verified with Playwright captures. Use when fixing mobile layout, horizontal overflow, responsive tables, mobile navigation, or when specsfy-design calls this stage. Do not use for backend or non-visual tasks.
---

# Specsfy Design Responsive

Responsive design is not shrinking desktop: each viewport width has an
intentional layout deciding what stacks, what moves into a drawer, and how
tables and controls stay effortless to operate. Always write user-facing output
and responsive plans in the project's configured language (`pt-BR` or `en`).

Read [references/breakpoints-and-adaptation.md](references/breakpoints-and-adaptation.md)
for viewport ranges, component adaptation patterns, and overflow debugging.

## Core Rules

1. **Mobile-first.** Unprefixed Tailwind classes define the 390 px layout;
   `sm:`, `md:`, `lg:`, `xl:` progressively add columns and space.
2. **Zero horizontal page overflow** from 320 px to 1920 px. Naturally wide
   blocks (data tables, code blocks) scroll inside their own container.
3. **No content disappears on mobile.** Everything accessible on desktop stays
   reachable on mobile (stacked, collapsed, drawer, or detail route). Only
   purely decorative chrome may hide.
4. **44x44 px minimum touch targets** with at least 8 px gap between adjacent
   interactive targets on mobile.
5. **Body text and form inputs >= 16 px on mobile** so iOS/mobile browsers
   never auto-zoom on focus.
6. **Content-driven breakpoints.** Break where the layout strains, not at
   arbitrary device numbers.
7. **Container queries (`@container`)** for reusable components placed inside
   variable-width columns, sidebars, or split panes.
8. **Wide screens have a ceiling.** Content containers stay capped (`sf-container`,
   `sf-measure`) and grids stop adding columns above 1440 px.
9. **DOM order matches mobile reading order.** Never use CSS `order` to shuffle
   semantic reading sequence.
10. **Use `svh` or `dvh`, never `vh`**, for full-height mobile sheets, drawers,
    and auth screens so mobile browser toolbars do not clip actions.
11. **Write the plan in `## Responsive`** of the screen viewspec for 390, 820,
    and 1440 px, and record recurring patterns in `VIEWSPEC.md`.
12. **Playwright captures are the proof.** Every width must pass with
    `overflowX: false` in the capture manifest.

## Steps

### 1. Inspect Current Layout and Capture Baseline

```bash
specsfy capture run <url> --viewport mobile,tablet,desktop,wide --name <slug>-before
```

Inspect `manifest.json` (`overflowX`) and open every captured PNG.

### 2. Plan Region Adaptation

For each region in `## Structure`, define its 390 px, 820 px, and 1440 px
behavior in `## Responsive` of the viewspec.

### 3. Implement Mobile-First Adjustments

Apply base mobile classes first, add breakpoint prefixes, add `@container`
queries on reusable cards/widgets, ensure `min-w-0` / `minmax(0, 1fr)` on grid
and flex children, and verify 44 px touch targets and safe areas.

### 4. Re-Capture Across All Widths and Extremes

```bash
specsfy capture run <url> --viewport mobile,tablet,desktop,wide --name <slug>-after
specsfy capture run <url> --viewport 320x640,360x800,1024x768 --name <slug>-extremes
```

Confirm `overflowX: false` across every viewport, including 320 px. Mark
assigned checklist items in the viewspec.

## Output

Report in the project language: per-region behavior across widths, every
overflow found and its root cause, before/after capture folders, touch target
fixes, and new rules promoted to `VIEWSPEC.md`.
