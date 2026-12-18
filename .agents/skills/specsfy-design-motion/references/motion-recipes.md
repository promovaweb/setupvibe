# Motion Recipes (CSS, `sf-*`, and `motion/react`)

## Standard `sf-*` Utility Patterns

- `sf-press`: `active:scale-[0.98] transition-transform duration-(--duration-fast) ease-out-quart motion-reduce:transform-none`
- `sf-lift`: `hover:-translate-y-0.5 transition-transform duration-(--duration-fast) ease-out-quart motion-reduce:transform-none`
- `animate-sf-fade-up`: opacity `0 -> 1` and `translateY(var(--reveal-distance)) -> 0` over `--duration-slow` with `--ease-out-expo`; disabled under `prefers-reduced-motion: reduce`.
- `sf-collapse`: CSS grid-row `0fr -> 1fr` or `@starting-style` fade/slide for accordions and disclosures.

## `motion/react` Presets

Use `motion/react` only when CSS cannot express the transition (exit animations,
shared `layoutId` tab indicators, drag/reorder, spring brand moments). Always
wrap the app root in `<MotionConfig reducedMotion="user">`.

```tsx
export const sfTransitions = {
  fast: { duration: 0.15, ease: [0.25, 1, 0.5, 1] as const },
  base: { duration: 0.22, ease: [0.25, 1, 0.5, 1] as const },
  arrive: { duration: 0.36, ease: [0.16, 1, 0.3, 1] as const },
  exit: { duration: 0.16, ease: [0.7, 0, 0.84, 0] as const },
};
```

## Anti-Patterns to Reject

- `transition-all` on any element.
- Replaying scroll reveals when scrolling back up (`viewport={{ once: true }}`
  is mandatory).
- Bouncy springs on buttons, dialogs, or table rows.
- Animating `height`, `width`, `margin`, or `padding` on hover or open.
- Staggering more than 8 items individually (group remaining items together so
  total stagger stays <= 500 ms).
