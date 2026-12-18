---
name: specsfy-design-review
description: Specialist in visual QA and Playwright screenshot review for Specsfy 2.0 interfaces. Captures screens across mobile, tablet, desktop, and wide viewports in light and dark themes plus reduced motion, inspects manifest.json (overflowX, console and page errors), examines every PNG image against the screen viewspec and root VIEWSPEC.md, classifies findings by severity, and routes each fix to the owning specialist skill until approved. Use when reviewing UI, auditing screenshots, comparing before/after redesigns, or when specsfy-design calls the final review stage. Do not edit component code directly during review.
---

# Specsfy Design Review

The builder of a screen is the least likely to notice its defects. This skill
inspects finished screens with fresh eyes: captures every required viewport,
theme, and state, reads the capture manifest, examines every PNG against the
viewspec and `VIEWSPEC.md`, and gates closure until high-severity defects are
resolved.

Review points out, classifies, and routes findings—it does **not** edit UI code
directly. Always write review reports and findings in the project's configured
language (`pt-BR` or `en`).

Read [references/severity-and-routing.md](references/severity-and-routing.md)
for severity definitions, specialist routing, and finish-quality criteria.

## Core Rules

1. **Nothing closes without captures.** Every screen viewspec closes only after
   post-fix mobile and desktop captures are recorded in `captures`.
2. **Open and inspect every PNG.** `manifest.json` catches `overflowX` and
   script errors; visual craft only shows up by looking at each screenshot. A
   report without inspecting the PNGs is invalid.
3. **Fresh eyes.** Audit strictly against the screen viewspec, active spec, and
   `VIEWSPEC.md`—not memory of how the screen was built.
4. **Try to fail the screen.** Look for defects actively. Zero findings after
   careful inspection is a valid result; praise is not.
5. **Every finding has an address.** State capture file, screen region, what is
   observed, violated rule (viewspec, `VIEWSPEC.md`, or design rule), severity,
   and owning specialist skill.
6. **Severity governs closure.** `high` blocks closing. `medium` is fixed or
   explicitly waived with rationale. `low` is acknowledged.
7. **Review does not edit UI.** Route each finding to its owning specialist and
   verify the fix with a fresh capture round.
8. **Mobile weighs as much as desktop.** Inspect 390 px captures before 1440 px
   with equal rigor.
9. **States are part of the screen.** Capture and review loading, empty, and
   error states, plus open dialogs/menus.
10. **Audit both light and dark themes** whenever the project supports both.
11. **Real or schema-derived content only.** Lorem ipsum, invented placeholder
    metrics, or broken images are `high`-severity findings.
12. **Recurring defects become rules.** Promote preventable findings to
    `VIEWSPEC.md` with origin `@review`.
13. **Maximum three rounds per screen.** If `high` findings remain after round
    3, stop and escalate to the user with the exact blocker.

## Steps

### 1. Prepare and Verify Server

Read the screen viewspec and relevant sections of `VIEWSPEC.md`. Confirm the
dev/mockup server responds on the target route and list prior runs:

```bash
specsfy capture list
```

### 2. Run Captures

```bash
specsfy capture run <url> --viewport mobile,tablet,desktop,wide --theme light,dark --name <slug>-r1
specsfy capture run <url> --viewport mobile,desktop --reduced-motion --name <slug>-r1-reduced
specsfy capture run <url> --viewport 320x640,1280x800 --fold --name <slug>-r1-fold
```

Also capture loading, empty, error, and open-overlay states. Verify the
manifest shows no unfinished images or exhausted scroll budget.

### 3. Read `manifest.json`

Check `overflowX`, `consoleErrors`, `pageErrors`, `documentHeight`, and image
completion across every capture. Any `overflowX: true` or console/page error is
immediately a `high` finding.

### 4. Inspect PNGs and Route Findings

Examine mobile first, then desktop, tablet, wide, dark mode, and reduced
motion. Produce numbered findings grouped by severity with the owning
specialist (`specsfy-design-system`, `specsfy-design-screens`,
`specsfy-design-content`, `specsfy-design-components`, `specsfy-design-motion`,
`specsfy-design-responsive`, or `specsfy-design-accessibility`).

### 5. Re-Capture and Close

After fixes, run `<slug>-r2` and mark each finding `resolved`, `partial`, or
`open` based on the new PNGs. Once zero `high` findings remain, record the
final capture run in `captures` of the viewspec, mark the review checklist
item, and promote learnings to `VIEWSPEC.md`.

## Output

Report in the project language: capture run names and paths, verdict
(`approved`, `approved with notes`, or `rejected`), numbered findings by
severity with status and owner, new rules added to `VIEWSPEC.md`, and any user
decisions required.
