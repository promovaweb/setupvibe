# WCAG 2.2 AA Verification Checklist

## Automated Audit (First Pass)

- Zero `critical` and `serious` axe-core violations in light and dark modes.
- `specsfy theme check` exits with 0.
- `lang` attribute present on `<html>` matching project language.

## Manual Keyboard Walkthrough

- Skip link ("Skip to main content") is the first focusable element and moves
  focus to `<main>`.
- Every interactive control is reachable via `Tab` and operable via `Enter` or
  `Space`.
- Focus ring is clearly visible at every stop (`>= 3:1`), never clipped by
  sticky headers or `overflow: hidden`.
- Dialogs and drawers trap focus while open, close on `Escape`, and restore
  focus to the triggering button.
- Menus, tabs, and comboboxes support arrow-key navigation (provided by
  shadcn/ui / Radix / Base UI primitives).

## Semantics, Forms, and Media

- Exactly one `<h1>` per page; headings descend without skipping levels.
- Every `<input>`, `<select>`, `<textarea>`, and `Switch` has a programmatic
  label.
- Error states set `aria-invalid="true"` and link error text via
  `aria-describedby`.
- Informative images have meaningful `alt`; decorative icons and illustrations
  have `aria-hidden="true"` or `alt=""`.
- Charts include a concise text summary or toggleable accessible `<table>`.
- Toast and async status updates use `aria-live="polite"` (or `role="alert"`
  for blocking errors).
