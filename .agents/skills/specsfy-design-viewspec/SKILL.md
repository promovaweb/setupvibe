---
name: specsfy-design-viewspec
description: Specialist in Specsfy 2.0 viewspecs. Creates and maintains the root project guide VIEWSPEC.md (visual preferences, rules, patterns, and learnings) and writes, executes, validates, and closes per-screen viewspecs in viewspec/id-slug/VIEWSPEC.md with nine fixed sections, specialist-assigned checklists, and trackedBy links to Specsfy specs. Use when specifying a screen, creating or updating the project design guide, recording a design preference or learning, resuming an open viewspec, or when specsfy-design calls this stage. Do not write UI component code in this skill.
---

# Specsfy Design Viewspec

Viewspecs operate at two levels:

1. **Project Guide (`VIEWSPEC.md` at project root):** defines visual
   preferences, locked rules, patterns, and chronological learnings that apply
   to every screen.
2. **Screen Viewspec (`viewspec/<id>-<slug>/VIEWSPEC.md`):** defines one
   screen's objective, content, structure, states, responsive behavior, motion,
   accessibility, specialist checklist, and execution notes, linked via
   `trackedBy` to the normative Specsfy spec.

The `specsfy` binary reads and validates viewspecs; this skill authors and
updates them. Always write viewspec prose and user-facing output in the
project's configured language (`pt-BR` or `en`).

Read [references/viewspec-contract.md](references/viewspec-contract.md) for the
exact YAML frontmatter schema, 14 guide sections, 9 screen sections, `{#id}`
rule syntax, and validation commands.

## Modes

| Mode | Trigger | Outcome |
| --- | --- | --- |
| `guide` | Root `VIEWSPEC.md` is missing or a project-wide rule/pattern changes | `VIEWSPEC.md` created or updated and validated |
| `create` | New screen or redesign | `viewspec/<id>-<slug>/VIEWSPEC.md` created in `draft` |
| `execute` | Open viewspec in `draft` or `in_progress` | Checklist items checked off as verified, `relatedFiles` & `updatedAt` updated |
| `close` | All checklist items done and Playwright captures approved | Status set to `done`, `captures` recorded, learnings promoted to `VIEWSPEC.md` |
| `audit` | User asks to validate or list viewspecs | Status report of open, blocked, or invalid viewspecs |

## Core Rules

1. **The root guide exists before the first screen.** If `VIEWSPEC.md` is
   missing, stop `create` mode and run `guide` mode first.
2. **The Specsfy spec is normative.** In any conflict between a screen viewspec
   and `specs/<state>/<NNNN>-<slug>/spec.json`/`spec.md`, the spec wins. Always
   set `trackedBy` to the active spec.
3. **Values live in `theme.css`.** `VIEWSPEC.md` names roles and explains
   decisions while pointing `tokensFile` to `theme.css`. If they diverge,
   `theme.css` wins and `VIEWSPEC.md` is updated immediately.
4. **Every guide rule is verifiable.** One line stating what to do, why, origin
   (`@person`, `@agent`, or `@review`), and unique `{#id}` (e.g. `{#c014}`).
5. **`@person` rules change only with user approval.** `@agent` rules may be
   revised with a new dated entry in `## Learnings`.
6. **Never delete a `## Learnings` entry.** Record superseding decisions as new
   dated entries referencing the previous rule `{#id}`.
7. **No empty sections.** All 9 screen sections contain concrete screen
   specifics or `Not applicable.` with reason. Generic filler ("responsive
   layout", "smooth animations") counts as empty.
8. **Every checklist item has an owner and 4-char `{#id}`.** Tag items with
   `` `#specsfy-design-<specialist>` `` and a permanent `{#a1b2}` identifier.
9. **Check off items only after browser/build verification.** Reverted items
   return to `[ ]` with a dated note.
10. **`done` requires 100% checked items and recorded `captures`.**
11. **Declare every guide deviation** in `deviations` frontmatter and explain
    why in `## Notes`.
12. **Validate after every edit:** `specsfy viewspec validate`.

## Steps

### `guide` Mode

1. Inspect `specsfy theme show --json`, `specsfy status --json`, existing
   components, and any brand/MVP documents in `.specsfy/`.
2. Ask at most 3 questions in one message only for gaps not answered by the
   project (personality, density preset, motion character).
3. Write root `VIEWSPEC.md` with all 14 sections and run
   `specsfy viewspec validate` and `specsfy viewspec guide`.

### `create` Mode

1. Run `specsfy viewspec progress --json` to get `nextId`.
2. Read `VIEWSPEC.md` and collect applicable `guideRules`.
3. Create `viewspec/<id>-<slug>/VIEWSPEC.md` with valid frontmatter (`scope: view`,
   `framework: react-vite`, `trackedBy`, ordered `skills`), all 9 sections, and
   specialist-tagged checklist items.
4. Run `specsfy viewspec validate <id>`.

### `execute` and `close` Modes

- Transition `status` to `in_progress`, check off verified items, keep
  `relatedFiles` and `updatedAt` current, and append dated `## Notes`.
- On `close`, verify 100% checklist completion and approved captures, record
  `captures`, set `status: done`, promote learnings to `VIEWSPEC.md`, and run
  `specsfy viewspec validate`.

## Output

Report in the project language: viewspec path and `id`, status, checklist
progress (`done/total`), applied and deviated guide rules, content gaps, new
`## Learnings` entries, and `specsfy viewspec validate` result.
