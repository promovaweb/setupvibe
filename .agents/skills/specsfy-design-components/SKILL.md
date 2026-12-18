---
name: specsfy-design-components
description: Specialist in React + Tailwind 4 UI components for Specsfy 2.0 using shadcn/ui primitives, ReUI, Kokonut UI, and free React/Tailwind registries (Origin UI, Magic UI, Aceternity UI free). Selects fragments from the interface catalog, resolves the component source, installs and adapts them to theme.css, implements all interactive and data states, and builds custom components only when no free registry covers the need. Use when building or standardizing buttons, cards, tables, forms, dialogs, menus, or when specsfy-design calls this stage. Do not use for Astro components or backend code.
---

# Specsfy Design Components

A Specsfy component reads `theme.css`, implements every required state, moves
with purpose, and accepts real or schema-derived content through typed React
props. Always write user-facing output and documentation in the project's
configured language (`pt-BR` or `en`).

## Component Source Hierarchy

Before creating any component from scratch, search in this exact order:

| Priority | Source | What It Provides | Install / Origin Recording |
| --- | --- | --- | --- |
| 1 | Project components | Already adopted pieces listed in `INTERFACE.md` / `VIEWSPEC.md` | Import directly |
| 2 | Specsfy registry | Pre-composed system & content blocks with `sf-*` motion | `specsfy components add <item>` |
| 3 | **shadcn/ui** | Accessible Radix/Base UI primitives: button, input, dialog, sheet, tabs, table, switch, dropdown | `npx shadcn@latest add <item>` (MIT) |
| 4 | **ReUI** | Advanced primitives & blocks (`@reui`): data grids, filters, kanban, steppers | `npx shadcn@latest add @reui/<item>` (MIT) |
| 5 | **Kokonut UI** | Polished interactive React + Tailwind blocks & micro-interactions | Copy/install via registry & adapt to `theme.css` (MIT) |
| 6 | Other free registries | **Origin UI**, **Magic UI**, **Aceternity UI (free)** when permissive license allows | Record registry name, URL, and license in component header & `VIEWSPEC.md` |
| 7 | Custom component | Only when none of the above covers the need | Write in project's `components/` folder following this skill |

Read [references/registries-and-states.md](references/registries-and-states.md)
for state coverage, CVA variants, and license recording rules.

## Core Rules

1. **Catalog before code.** Check `specsfy catalog show <id> --json`: `useWhen`
   must hold and `avoidWhen` must not. Cover the anatomy, states, and responsive
   behavior specified in the catalog entry.
2. **React + Tailwind 4 only.** Use TypeScript, semantic HTML, and `cva`
   (`class-variance-authority`) + `cn` (`clsx` + `tailwind-merge`). Never use
   Astro.
3. **Theme tokens only.** Consume semantic utilities (`bg-card`,
   `text-foreground`, `text-muted-foreground`, `bg-primary`, `border-border`,
   `border-input`, `ring-ring`, `rounded-lg`, `font-heading`). Never hardcode
   colors, fixed Tailwind palette classes (`bg-blue-500`), arbitrary colors, or
   `dark:` overrides for semantic roles.
4. **Content via typed props.** No hardcoded placeholder copy inside reusable
   components. Optional slots render nothing when omitted.
5. **Every state covered.** Default, hover, focus-visible, active, disabled,
   loading, and data states (empty, error, selected, partial) listed in the
   viewspec.
6. **Switch instead of checkbox** in system UIs, including table row selection,
   unless the viewspec explicitly declares a deviation.
7. **Accessible primitives and 44 px touch targets.** Keep keyboard navigation,
   ARIA semantics, focus-visible rings (no transition), and minimum 44x44 px
   touch targets on mobile.
8. **Functional motion via `sf-*` utilities first**, then `motion/react` when
   CSS cannot handle exit animations, layout transitions, or gestures. Always
   support `prefers-reduced-motion`.
9. **One icon library (`lucide-react`), one animation library (`motion/react`),
   one form library (`react-hook-form` + `zod`)** per project.
10. **Record origin and license.** Every component adopted from shadcn/ui, ReUI,
    Kokonut UI, Origin UI, Magic UI, or Aceternity UI free carries a brief
    header comment noting source and license, and reusable components are
    registered in `VIEWSPEC.md` (`## Components`).

## Steps

### 1. Read Screen Viewspec and Guide

Inspect `## Structure`, `## States`, and `## Responsive` in the screen viewspec,
plus `## Components` in `VIEWSPEC.md`.

### 2. Resolve Each Fragment's Source

```bash
specsfy catalog show <id> --json
specsfy components list --json
```

Check project components first, then Specsfy registry, shadcn/ui, ReUI, Kokonut
UI, and other free registries.

### 3. Install and Adapt to `theme.css`

Install needed primitives and blocks, then replace any fixed palette classes
with `theme.css` semantic tokens. Run `specsfy theme check`.

### 4. Compose and Implement All States

Compose the screen regions in the order defined in `## Structure`, wiring real
or model-derived props and every state listed in `## States`.

### 5. Verify and Register

Check TypeScript types, build, and Storybook stories (if configured). Mark
assigned checklist items in the screen viewspec and register new reusable
components in `VIEWSPEC.md`.

## Output

Report in the project language: for each fragment, its source registry, license,
file path, and props; installed packages; custom components created; states
implemented; and remaining items handed off to downstream specialists.
