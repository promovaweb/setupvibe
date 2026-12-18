---
name: specsfy-design-accessibility
description: Specialist in WCAG 2.2 Level AA accessibility for Specsfy 2.0 React + Tailwind 4 interfaces. Audits and fixes contrast, visible focus, keyboard navigation, semantic landmarks, accessible names, screen reader announcements, forms, interactive widgets (dialog, menu, tabs, combobox, table), media, motion, and touch targets using automated axe-core in Playwright plus manual keyboard checks. Use when running accessibility audits, fixing WCAG or ARIA issues, or when specsfy-design calls this stage. Do not use for backend logic.
---

# Specsfy Design Accessibility

An accessible interface works smoothly for keyboard users, screen reader users,
zoom/high-contrast users, voice control, and one-handed mobile use. This skill
audits every screen against WCAG 2.2 Level AA and resolves blockers in priority
order. Always write user-facing output and audit reports in the project's
configured language (`pt-BR` or `en`).

Read [references/wcag-checklist.md](references/wcag-checklist.md) for the
keyboard walkthrough, ARIA widget contracts, and manual verification script.

## Core Rules

1. **Native HTML first.** Use `<button>`, `<a>`, `<input>`, `<select>`,
   `<dialog>`, `<details>`, and `<table>` before reaching for ARIA.
2. **Full keyboard parity.** Everything clickable works via keyboard (`Tab`,
   `Shift+Tab`, `Enter`, `Space`, `Escape`, arrow keys) with zero focus traps
   and tab order matching visual order.
3. **Always-visible focus.** `:focus-visible` ring has >= 3:1 contrast, never
   animates, and is never obscured behind sticky headers (`scroll-padding-top`).
4. **Every control has an accessible name.** Icon-only buttons require
   `aria-label` or `sr-only` text; visible label text must be part of the
   accessible name.
5. **Measured contrast in both themes.** 4.5:1 normal text (7:1 primary text
   target), 3:1 large text, functional icons, form borders, focus rings, and
   chart series (`specsfy theme check`).
6. **Never convey information by color alone.** Pair status colors with text,
   icon, or pattern; charts include direct labels or accessible data tables.
7. **Machine-readable structure.** One `<h1>` per screen, no skipped heading
   levels, proper landmarks (`header`, `nav`, `main`, `footer`), skip-to-main
   link, and real lists/tables.
8. **Accessible forms.** Every input has a linked `<label>`, helper text and
   errors bound via `aria-describedby`, `aria-invalid="true"` on invalid fields,
   and error text explaining how to fix the input.
9. **Announce dynamic changes.** Search results, async errors, toasts, and
   loading completions announce via `aria-live="polite"` (or `role="alert"` for
   critical errors) without stealing focus unexpectedly.
10. **Controlled motion.** `prefers-reduced-motion: reduce` support, pause
    control for > 5 s loops, nothing flashes > 3 times/second.
11. **Target size.** Minimum 24x24 px (WCAG 2.2) and 44x44 px on touch
    (Specsfy rule).
12. **Zoom resilience.** 200% text resize and 400% viewport zoom without losing
    content or causing 2D scrolling.
13. **Automated tools find only ~30% of issues.** Always follow axe-core with a
    manual keyboard, landmark, and screen-reader check.

## Steps

### 1. Read Accessibility Context

Read `## Accessibility` in the screen viewspec and `VIEWSPEC.md`.

### 2. Run Automated Checks

```bash
specsfy theme check
```

Run axe-core via Playwright against the screen URL in both light and dark modes
and at mobile and desktop viewports. Fix all `critical` and `serious` violations
first.

### 3. Perform Manual Keyboard & Structure Walkthrough

Follow [references/wcag-checklist.md](references/wcag-checklist.md):

1. Tab from top to bottom, operating every button, link, menu, dialog, tab, and
   form field; confirm focus returns to trigger on dialog/drawer close.
2. Verify landmarks, single `<h1>`, heading outline, `alt` text, and `aria-live`
   regions.
3. Verify form validation errors, status badges without color, and 200% zoom.

### 4. Record Findings and Update Guide

Mark assigned checklist items in the screen viewspec, log any recurring rules
in `## Accessibility` of `VIEWSPEC.md`, and hand off to `specsfy-design-review`.

## Output

Report in the project language: audited URLs, viewports, and themes; automated
and manual findings by severity with applied fixes; any open items with
rationale; and new rules added to `VIEWSPEC.md`.
