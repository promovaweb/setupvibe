# Breakpoints, Adaptation Patterns, and Overflow Fixes

## Viewport Matrix

| Band | Width | Primary Layout Goal |
| --- | --- | --- |
| Small mobile | `320`–`390 px` | Single column, full-width primary buttons, 44 px touch targets, drawer sidebar, 16 px inputs |
| Tablet | `768`–`820 px` | Two-column KPI/card grids, collapsible sidebar or top drawer, contained horizontal scroll on dense tables |
| Desktop | `1280`–`1440 px` | Full app shell, multi-column workspace, side-by-side form sections |
| Wide | `1920 px` | Margins grow around capped content (`sf-container`, `sf-measure`); grids do not stretch beyond readable column counts |

## Component Adaptation Table

| Component | Mobile (`390 px`) | Tablet (`820 px`) | Desktop (`1440 px`) |
| --- | --- | --- | --- |
| App Sidebar | Slide-over Sheet drawer | Collapsible rail or drawer | Fixed `--sidebar-width` |
| Page Header | Title stacked above full-width primary CTA | Single row, wrapped secondary actions | Single row with breadcrumbs & actions |
| Data Table | Stacked summary cards OR horizontal scroll wrapper (`overflow-x-auto`) with sticky first column | Scrollable wrapper with key columns visible | Full column grid |
| Sectioned Form | Single column (explanation above inputs) | Single or 2-column compact | 2-column (explanation left, inputs right) |
| KPI Strip | 2-column grid (`grid-cols-2`) | 2 or 4 columns | 4 columns |

## Common Horizontal Overflow Causes

1. Flex or grid children missing `min-w-0` (long URLs, emails, or code push the
   track wider than the viewport).
2. Using `w-screen` (`100vw`) instead of `w-full` (includes scrollbar width).
3. Uncontained `<table>` or `<pre>` without `overflow-x-auto`.
4. Fixed pixel widths on charts or modals instead of responsive containers.
