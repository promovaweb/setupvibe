# Component Registries, License Recording, and States

## Adapting External Free Registries

When pulling a component from shadcn/ui, ReUI, Kokonut UI, Origin UI, Magic UI,
or Aceternity UI (free):

1. Verify the component is under a permissive open license (MIT, Apache-2.0,
   BSD, ISC). Never copy paid or proprietary components.
2. Add a concise provenance comment at the top of the file:
   ```tsx
   /**
    * Adapted from Kokonut UI (MIT) - https://kokonutui.com
    * Tokens aligned to project theme.css.
    */
   ```
3. Strip hardcoded Tailwind palette classes (`slate-*`, `zinc-*`, `blue-*`,
   `emerald-*`) and `dark:*` color overrides; map them to semantic tokens
   (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`,
   `bg-primary`, `text-primary-foreground`, `bg-success-soft`, `text-success`).
4. Replace arbitrary spacing or radii with Tailwind scale steps and theme radius
   tokens (`rounded-md`, `rounded-lg`, `rounded-xl`).

## Required State Matrix

| Category | States to Cover |
| --- | --- |
| Interactive control | `default`, `hover`, `focus-visible`, `active`, `disabled`, `loading` |
| Data container | `loading` (skeleton matching layout shape), `empty` (first-use & filtered), `error` (inline retry), `partial`, `populated` |
| Selection / toggle | `unselected`, `selected`, `indeterminate` (where applicable), `read-only` |
| Form input | `default`, `focus`, `filled`, `invalid` (message + `aria-invalid` + `aria-describedby`), `disabled` |

## Component Authoring Conventions

- Named exports (`export function MetricCard(...)`), typed `interface` props.
- Use `cva` for explicit, bounded variants (never arbitrary prop-to-class string
  interpolation).
- Forward `className` and merge with `cn(...)` so layouts can adjust spacing
  without mutating internals.
- Wrap `sf-*` utilities for subtle press/lift feedback and respect
  `motion-reduce:transition-none`.
