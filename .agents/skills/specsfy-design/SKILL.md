---
name: specsfy-design
description: Orchestrator for the Specsfy 2.0 design system and interface workflow (React + Tailwind 4 + shadcn/ui, ReUI, Kokonut UI, and free React/Tailwind registries). Reads the project, spec, and root VIEWSPEC.md guide, classifies the screen (dashboard, table, form, CRUD, detail, settings, auth, content, docs), selects catalog fragments, builds the screen viewspec, and runs each specialist skill in order through Playwright capture review. Use when the user asks to design, build, or redesign a screen, page, section, or UI component in a Specsfy project. Do not use for backend logic or specs without UI.
---

# Specsfy Design Orchestrator

Entry skill for the `specsfy-design-*` family. It never improvises UI on its
own: it reads the project context and active spec, ensures the root
`VIEWSPEC.md` guide exists, writes the screen viewspec, and coordinates each
specialist skill in sequence until Playwright captures pass review.

Always write user-facing output, viewspecs, reports, and UI copy in the
project's configured language (`pt-BR` or `en`).

## Specialist Roster

| Skill | Responsibility |
| --- | --- |
| `specsfy-design-viewspec` | Create and maintain the root `VIEWSPEC.md` guide and per-screen `viewspec/<id>-<slug>/VIEWSPEC.md` |
| `specsfy-design-system` | Tailwind 4 `theme.css`, OKLCH 50–950 palettes, 65 semantic color roles, contrast, 12 Google Fonts pairings, type scale, radius, density, motion tokens |
| `specsfy-design-components` | Select, install, adapt, and compose React + Tailwind 4 components from shadcn/ui, ReUI, Kokonut UI, and free registries |
| `specsfy-design-screens` | System screens: app shell, data tables, forms, dashboards, CRUD, detail views, settings, authentication |
| `specsfy-design-content` | Content and documentation pages: long-form prose, TOC, reading progress, embeds, listings, 3-column docs |
| `specsfy-design-motion` | Functional motion with CSS, `sf-*` utilities, and `motion/react`, always with `prefers-reduced-motion` parity |
| `specsfy-design-responsive` | Mobile-first layouts across 390, 820, 1440, and 1920 px with container queries and 44 px touch targets |
| `specsfy-design-accessibility` | WCAG 2.2 AA compliance via axe + Playwright, keyboard navigation, focus, semantics, and screen readers |
| `specsfy-design-review` | Visual QA with Playwright captures across viewports, themes, and reduced motion; severity routing |

Read [references/workflow.md](references/workflow.md) for routing tables,
Act II Mockup integration, and handoff contracts.

## Core Rules

1. **The spec is the normative source.** In a Specsfy project, every screen
   derives from its spec (`specs/<state>/<NNNN>-<slug>/spec.json` and
   `spec.md`). Never invent fields, actions, or business rules outside the spec.
2. **Root `VIEWSPEC.md` comes first.** Read `VIEWSPEC.md` before any visual
   decision. If missing, run `specsfy-design-viewspec` in `guide` mode first.
3. **User instructions in the session override defaults.** If a request
   conflicts with a `@person` rule in `VIEWSPEC.md`, ask once whether the change
   applies project-wide or to this screen only, and record the decision.
4. **Every screen has a viewspec.** Write `viewspec/<id>-<slug>/VIEWSPEC.md`
   with all nine sections and specialist-assigned checklist items before writing
   component code.
5. **Reuse free React + Tailwind 4 component systems first.** Search existing
   project components, then **shadcn/ui** (primitives), **ReUI**, **Kokonut UI**,
   and free registries (Origin UI, Magic UI, Aceternity UI free) before building
   from scratch. Record license and origin. Never use Astro.
6. **Single theme, locked data rules.** All tokens live in the project's
   Tailwind 4 `theme.css` using the `sf-` prefix (`--sf-font-*`, `sf-container`,
   `sf-fluid`, `sf-measure`, `sf-figure`) and the data rules in
   `specsfy-design-system/data/`. Zero literal hex colors, palette utility
   classes (`bg-indigo-500`), or inline font families.
7. **Functional motion by default.** Every screen has purposeful motion with a
   static `prefers-reduced-motion: reduce` state.
8. **Real or schema-derived content.** In Act II Mockup, generate realistic
   typed fixture data from the spec's logical data model; never use lorem ipsum
   or invented metrics.
9. **One specialist at a time, in viewspec order.** Each specialist executes its
   assigned checklist items and marks them done only after verification.
10. **No screen closes without Playwright captures.** Run `specsfy capture run`
    on mobile and desktop and complete `specsfy-design-review` before closing.
11. **The guide learns.** Record every new preference, choice, and review
    finding in `## Learnings` of `VIEWSPEC.md` before finishing.

## Steps

### 1. Inspect Project and Spec

Run CLI commands (or MCP tools `project_status`, `viewspec_guide`, `theme_show`):

```bash
specsfy status --json
specsfy viewspec guide --json
specsfy viewspec progress --json
specsfy theme show --json
```

Read the active spec's UI section and `VIEWSPEC.md`.

### 2. Classify the Request

Determine screen `kind` (`dashboard`, `table`, `form`, `crud`, `detail`,
`settings`, `auth`, `docs-page`, `blog-post`, `blog-index`, `other`), route,
primary action, data entities, and missing content. Ask at most three clarifying
questions in a single round if structure is ambiguous.

### 3. Ensure Root Guide and Theme

- If `VIEWSPEC.md` is missing, invoke `specsfy-design-viewspec` (`guide` mode).
- If `theme.css` is missing or `specsfy theme check` fails, invoke
  `specsfy-design-system`.

### 4. Select Fragments and Create Screen Viewspec

Query the interface catalog (`specsfy catalog list --kind <kind> --json`,
`specsfy components list --json`) and invoke `specsfy-design-viewspec`
(`create` mode) linking `trackedBy` to the active Specsfy spec.

### 5. Execute Specialists in Order

1. `specsfy-design-system` (if new tokens or theme adjustments are needed)
2. `specsfy-design-screens` or `specsfy-design-content` (layout & domain structure)
3. `specsfy-design-components` (install, adapt, and compose fragments + states)
4. `specsfy-design-motion` (transitions, reveals, reduced motion)
5. `specsfy-design-responsive` (390, 820, 1440, 1920 px verification)
6. `specsfy-design-accessibility` (WCAG 2.2 AA audit and keyboard pass)

Verify each specialist's checklist items and check that the app builds cleanly.

### 6. Visual Review and Close

Invoke `specsfy-design-review` with Playwright captures. Route any findings back
to the owning specialist and recapture until zero high-severity issues remain.
Close the viewspec via `specsfy-design-viewspec` (`close` mode) and update
`## Learnings` in `VIEWSPEC.md`.

## Output

Report in the project language: viewspec path and `id`, linked spec `id`, route,
fragments and their source registries (with license), modified files, capture
run folder, resolved and remaining findings, and new guide rules.
