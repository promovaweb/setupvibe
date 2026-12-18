---
name: specsfy-design-motion
description: Specialist in functional UI motion for Specsfy 2.0 using Tailwind 4, sf-* motion utilities, modern CSS (scroll-driven animations, view transitions, @starting-style), and motion/react. Implements page entry, scroll reveals, staggered lists, hover and press feedback, state transitions, collapse/expand, and animated counters, always with prefers-reduced-motion static parity. Use when adding animations, transitions, micro-interactions, or when specsfy-design calls this stage. Do not use for purely decorative loops on operational screens.
---

# Specsfy Design Motion

Motion is the default in Specsfy 2.0: every screen moves with a clear function
to communicate arrival, response, state change, continuity, or calm attention.
Always write user-facing output and motion plans in the project's configured
language (`pt-BR` or `en`).

Read `specsfy-design-system/data/motion.json` for locked character presets
(`minimal`, `calm`, `expressive`), durations, easings, and property rules, and
[references/motion-recipes.md](references/motion-recipes.md) for CSS and
`motion/react` recipes.

## Core Rules

1. **Every screen moves, unless `VIEWSPEC.md` says otherwise.** Static screens
   require an explicit rule in `VIEWSPEC.md`.
2. **Every animation has a function.** Before animating, state what it
   communicates: arrival, response, state change, continuity, or attention. If
   none applies, cut it.
3. **Lightest tool first.** Order: Tailwind 4 CSS transitions -> `sf-*` CSS
   utilities (`sf-press`, `sf-lift`, `sf-collapse`, `animate-sf-fade-up`) ->
   modern CSS (`@starting-style`, scroll-driven animations, View Transitions) ->
   `motion/react` (only for exit presence `AnimatePresence`, shared layout,
   reordering, gestures, or springs).
4. **Animate compositor properties only.** Only `transform` and `opacity` (plus
   `clip-path`, `mask`, `background-position` when smooth). Never animate
   `width`, `height`, `top`, `left`, `margin`, or `padding`. Never use
   `transition-all`.
5. **Tokens from `theme.css` and `data/motion.json`.** Use `--duration-instant`
   through `--duration-slower`, `--stagger`, `--reveal-distance`, and
   `ease-out-quart` / `ease-out-expo` / `ease-in-quart` / `ease-in-out-quart`.
   Arrivals use out-curves; exits use in-curves at 60%–75% of entry duration.
   Interactive waits never exceed 300 ms; system interactions stay <= 400 ms.
6. **Content stays visible without JS.** Reveals either hide only under `.js`
   or animate from a visible baseline.
7. **Always provide `prefers-reduced-motion: reduce` parity.** Final states
   appear immediately with zero displacement; progress indicators keep running
   without translation.
8. **Continuous loops have brakes.** Pause on hover, focus, and off-screen.
   Any loop > 5 s carrying content has a pause control. Operational screens
   (`minimal` character) allow zero decorative loops.
9. **Reveal once per element.** Never replay entrance animations on scroll-up,
   and never stack translate + scale + blur on the same element.
10. **One hover signal per interactive container.** Non-interactive elements
    never react to hover.
11. **No bounce on UI state changes.** Reserve `--ease-spring` for at most one
    brand moment per screen.
12. **Focus rings never animate.** `:focus-visible` outlines appear instantly.
13. **Document in `## Motion` of the viewspec** and promote reusable patterns
    to `VIEWSPEC.md`.

## Steps

### 1. Read Motion Context

Read `## Motion` in the screen viewspec, `## Motion` in `VIEWSPEC.md`, and run:

```bash
specsfy theme show --group motion --json
```

### 2. Plan Motion by Region

List each moving element: trigger, property (`transform`/`opacity`), duration
token, easing token, tool (CSS / `sf-*` / `motion/react`), and reduced-motion
behavior. Record the plan in `## Motion` of the viewspec.

### 3. Implement Lightest-First

1. State transitions on interactive controls (`transition-colors`, `sf-press`,
   `sf-lift`).
2. First-fold entrance (`animate-sf-fade-up` with controlled stagger <= 500 ms
   total).
3. Section reveals (`data-sf-reveal`, `data-sf-stagger`).
4. Open/close and mount/unmount (`sf-collapse`, `starting:`, or
   `AnimatePresence` from `motion/react`).
5. Scroll-linked progress or view transitions where applicable.

### 4. Verify Moving and Reduced-Motion Captures

```bash
specsfy capture run <url> --viewport mobile,desktop --name <slug>-motion
specsfy capture run <url> --viewport mobile,desktop --reduced-motion --name <slug>-reduced
```

Confirm `--reduced-motion` renders every element in its final visible state.
Mark assigned checklist items in the viewspec.

## Output

Report in the project language: list of animated elements (trigger, duration,
easing, tool), modified files, reduced-motion capture result, and any new
motion rules added to `VIEWSPEC.md`.
