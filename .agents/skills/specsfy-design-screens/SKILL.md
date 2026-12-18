---
name: specsfy-design-screens
description: Specialist in system screens for Specsfy 2.0 web applications using React + Tailwind 4, shadcn/ui, ReUI, and Kokonut UI. Designs the application shell (sidebar, header, breadcrumbs), data tables (sorting, filtering, selection, bulk actions), forms (validation, multi-step), dashboards (KPI counters, charts), full CRUD flows, detail pages, settings, and authentication, covering loading, empty, error, and success states for every region. Use when building dashboards, admin panels, tables, forms, CRUD screens, detail views, settings, login, or when specsfy-design calls this stage. Do not use for long-form content articles or Astro pages.
---

# Specsfy Design Screens

A system screen is a daily work tool: people return to it to inspect state and
complete tasks. Design prioritizes scanning, comparing, and acting—with
consistent density, complete data states, and restrained motion.

Always write user-facing output, screen plans, and UI copy in the project's
configured language (`pt-BR` or `en`).

Read [references/screen-patterns.md](references/screen-patterns.md) for the
archetypes (shell, table, form, dashboard, CRUD, detail, settings, auth) and
UI copy/formatting rules.

## Core Rules

1. **Every screen answers one question or completes one task.** State it in
   `## Objective` of the viewspec before selecting components. Remove elements
   that do not serve it.
2. **One primary action per screen**, placed in the page header. Destructive
   actions live in menus and require explicit confirmation naming the object
   and consequence.
3. **Every region implements all data states.** Loading (skeleton matching the
   content shape), first-use empty, filtered empty, error with retry, partial
   failure, and permission denied. A happy-path-only screen is incomplete.
4. **Data dictates the layout.** Specify entities, fields, types, and expected
   volume from the spec's logical data model before designing. A 10-row list and
   a 100,000-row table need different controls (client vs server pagination,
   search, filters).
5. **Screen state lives in the URL.** Filters, sort order, page, active tab, and
   selected record sync with URL query params so reload, back navigation, and
   sharing work.
6. **Never lose user input.** Warn before leaving a dirty form, preserve entered
   values on submission error, and offer undo where safe.
7. **Immediate feedback (<= 100 ms).** Every user action shows progress, state
   update, or toast confirmation within 100 ms.
8. **Fluid workspace layout, single density, Switch over checkbox.** System
   screens use `sf-fluid` across the available width (reading measure stays
   inside cards), avoid right sidebars for single-column workflows, maintain the
   density chosen in `VIEWSPEC.md` (`data/density.json`), and use `Switch`
   instead of checkboxes (including table selection), with 44 px touch targets
   on mobile.
9. **Accessible primitives only.** Dialogs, menus, comboboxes, tabs, sheets, and
   tables come from shadcn/ui, ReUI, or Kokonut UI. Never reimplement keyboard
   or focus-trap mechanics by hand.
10. **Numbers are comparable.** Use `sf-figure` (`font-mono tabular-nums`),
    right-aligned numeric columns, locale formatting (`Intl.NumberFormat`,
    `Intl.DateTimeFormat`), and signed deltas with text.
11. **Restrained motion.** Motion explains state transitions; zero continuous
    decorative loops on operational screens.
12. **Planned mobile behavior.** Tables convert to stacked cards or scroll
    inside their own container, sidebar becomes a slide-over drawer, and
    primary actions stay reachable.
13. **Theme tokens only.** Read `theme.css` (`sidebar-*`, `chart-*`, status
    roles) and pass `specsfy theme check`.
14. **Act II Mockup parity.** In Act II, populate screens with typed fake data
    generated from the spec's logical model, simulate `BR-NNN` rules, and wire
    the role switcher so every permission state is testable.

## Steps

### 1. Read Spec, Viewspec, and Data Model

Read the spec's entities, `BR-NNN` rules, permissions, and UI section, plus
`VIEWSPEC.md` (`## Screen Patterns`, `## Components`, density preset).

### 2. Specify Screen Structure Before Coding

Define columns/filters/actions (for tables), fields/validations/steps (for
forms), or KPIs/charts/drill-downs (for dashboards) and record them in
`## Structure` and `## States` of the screen viewspec.

### 3. Ensure Application Shell

For the first screen of a system, install and compose `app-shell`,
`page-header`, sidebar navigation, breadcrumbs, and role switcher (in mockup
mode).

### 4. Compose Screen and Wire URL State

Build the screen using catalog fragments (`specsfy catalog list --kind <kind>`)
and components from shadcn/ui, ReUI, and Kokonut UI. Sync filters, tabs, sort,
and pagination to URL search parameters.

### 5. Implement and Verify All States

Exercise loading, first-use empty, filtered empty, server error, long strings,
and high row counts. Mark assigned checklist items in the viewspec and hand off
to `specsfy-design-components`, `specsfy-design-motion`,
`specsfy-design-responsive`, and `specsfy-design-accessibility`.

## Output

Report in the project language: screen question/task, data specification,
fragments and their sources, implemented states, URL-synced parameters, mobile
adaptation, and handoff notes.
