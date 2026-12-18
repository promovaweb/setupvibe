---
name: specsfy-05-tasks
description: "Decomposes an approved spec into small, ordered, traceable tasks inside `spec.json` / generated `spec.md` for Act II (Mockup `[DESIGN]` tasks) and Act III (Plan — migrations, server contract plan, and RED TDD tests), and closes the Plan Gate. Use when breaking a spec into tasks, ordering dependencies, planning vertical slices, or preparing execution, including on automatic handoff. Edits only through the binary (`specsfy specs ...` / `specsfy tasks ...`): never creates `tasks.md`, never writes production code, and never marks work done. Day-to-day project tasks belong to specsfy-tasks (`specsfy todo`); test/code execution belongs to specsfy-06-implement."
---

# Plan Tasks (Act II Mockup & Act III Plan Gate)

Decompose an approved spec into small, verifiable, dependency-ordered tasks linked to `spec.json#contract` IDs (`US`, `FR`, `NFR`, `AC`, `BR`, `API`, `JOB`). Every task lives in `spec.json` and renders into `spec.md`—never create a parallel `tasks.md` file.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write task titles, checklists, questions, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable. Typical question: confirming the JS/TS test runner in a Node-only project.

## Done When

- `specsfy gate tasks <spec>` passes (with and without `--allow-draft`) and, when `hasInterface: true`, `specsfy gate interface <spec>` passes.
- Every applicable `FR`, `NFR`, `AC`, `BR`, `API`, and `JOB` is covered, and every `[CODE]` task depends on a `[TEST] [TDD]` predecessor with observed RED.
- In Act II (`mockup` milestone phase): `[DESIGN]` tasks for pages, fake data from `model`, simulated `BR-NNN` rules, role switcher, theme, and Storybook stories are planned; headless specs (`hasInterface: false`) plan Act III **as a plan only** (no server code delivery until `construction`).
- In Act III (`construction` milestone phase): migrations (`[MIGRATION]`), server plan derived from the frozen contract (`specsfy backend contract <spec>`), and RED TDD predecessors are complete, `Plan Gate: Passed` is recorded, and `specsfy specs transition <id> planned` (`specs_transition`) has run.
- Automatic handoff to `specsfy-06-implement` has been announced.

## Mandatory Database Protection

Before planning or releasing any `[TEST]` task in Laravel (PHP, Go, or Rust), run:

```bash
specsfy gate database --project <root>
```

Via MCP, use `gate_database` (fallback: `node .agents/skills/specsfy-setup/scripts/check_database_safety.mjs --project <root>`). Keep `.env.testing`, `APP_ENV=testing`, and a dedicated test database distinct from `.env`. Never include destructive commands (`migrate:fresh`, `migrate:refresh`, `migrate:reset`, `migrate:rollback`, `db:wipe`, `schema:drop`, `prisma migrate reset`, `DROP DATABASE/SCHEMA/TABLE`, `TRUNCATE`, `RefreshDatabase`, `DatabaseMigrations`). On `PENDING`, halt test planning; on `IGNORED`, discard the command.

## Preconditions

1. Inspect the active milestone and phase with `specsfy project show --project <root>` (`project_show`). Respect the four milestone phases: `definition` → `mockup` → `construction` → `launch`.
2. Open stage time tracking: `specsfy time start <spec> --stage tasks` (`time_start`), closing with `specsfy time stop` when done.
3. Require `Definition Gate: Passed` (`Status: Defined`, or `Planned`/`Implementing` only when automatically replanning a detected gap). Reopen Act III before editing an already-planned spec via `specsfy specs transition <id> defined` (`specs_transition`) and reset `Plan Gate` and `Delivery Gate` to `Pending`. Preserve existing task IDs; never renumber completed tasks.
4. Run the context monitor: `specsfy context monitor --project .` (`context_monitor`). Use stack, rules, and database signals to include required `[DOC]` tasks.
5. If a missing decision would change architecture, data, or acceptance criteria, transition automatically to `specsfy-02-backlog` (then `specsfy-update-spec` for approved specs).

## Plan by Act & Milestone Phase

Read [references/mockup-first.md](references/mockup-first.md) and [references/specialists.md](references/specialists.md).

### Act II — Mockup Phase (`hasInterface: true`)

During milestone phase `mockup` (before `specsfy mockup approve --milestone`):
- Group interface tasks under `#### Interface phase`, with at least one dedicated `[DESIGN]` task per screen in `spec.json#contract.viewspec`.
- Cover: fake data generated from `spec.json#contract.model`, simulated `BR-NNN` rules, role switcher driven by `permissions`, Inertia React + Tailwind 4 pages, Storybook stories, and theme tokens (`specsfy theme show` / `theme.css`).
- Reference components from free React + Tailwind 4 visual systems (**shadcn/ui** primitives, **ReUI**, **Kokonut UI**, Magic UI, Aceternity UI free, Origin UI — recording origin & license) and `specsfy-design*` skills.
- Include `Specialist: specsfy-specialist-ui-components (components)` on React screen tasks and a task to update `INTERFACE.md`.
- Do **not** schedule server implementation (`Act IV`) while the milestone is in `mockup`.
- For headless specs (`hasInterface: false`) during `mockup`: you may plan Act III (`[TEST] [TDD]`, `[MIGRATION]`, `[CODE]` server plan) **as a plan only**; Act IV code execution waits for milestone phase `construction`.

### Act III — Plan Phase (`construction`)

Once the milestone mockup is approved (`specsfy mockup approve --milestone`) and phase is `construction`:
- Derive the server plan from the frozen contract with `specsfy backend contract <spec>` (`backend_contract`) and cross-check routes with `specsfy compare` (`compare_routes`).
- **Tests & TDD:**
  - Headless slices may group ACs of the same requirement (`US`/`FR`/`NFR`) into one `[TEST] [TDD]` task when the test file declares a dedicated `SPECSFY:` marker per `AC`. UI slices keep one `[TEST] [TDD]` task per `AC`.
  - Never create tasks for `.feature` files or Gherkin step definitions.
  - Use Pest for PHP, `go test` for Laravel for Go, `cargo test` for Laravel for Rust, and Vitest/declared `scripts.test` for Node/React.
  - Every `[CODE]` task must depend on its slice's `[TEST] [TDD]` predecessor with observed RED.
  - Every `[CODE]` task requires independent documentation sync (`specsfy-documentator` / `specsfy-docs`) before closing `EXECUTE`.
- **Migrations:** Every schema change (`Create`, `Add`, `Alter`, `Remove`, `Rename`) gets a dedicated `[CODE] [MIGRATION]` task pointing to the versioned migration file, depending on TDD and preceding dependent code, with two `gate_database`-approved `VERIFY` commands (apply on test DB + check migration status).
- **Bug Round:** Never hand-edit `RNNN [bug BUG-NNNN]` lines (managed by `specsfy bugs assign|unassign`). Plan the fixing `T` tasks (`Refs: BUG-NNNN`) and a `[TEST] [TDD]` regression test derived from `specsfy bugs show <bug>`.
- **Persistent Context Tasks:** Include `[DOC]` tasks for `.specsfy/STACK.md`, `.specsfy/DATABASE.md`, `.specsfy/RULES.md`, and `PROJECT.md` review whenever altered.
- **Task Checklist:** Attach `PREP`, `EXECUTE`, `VERIFY`, `VISUAL`, `EVIDENCE`, and `IMPROVE` in exact order with task-specific outcomes. Under `Evidence Contract: 1`, `EVIDENCE` requires `specsfy tasks evidence <spec> <task> --refs ... --files ... --command "<run>=<exit>"` (`tasks_evidence`).

Allowed tags after task ID: `[P]`, `[DESIGN]`, `[TEST]`, `[TDD]`, `[CODE]`, `[DOC]`, `[OPS]`, `[MIGRATION]` (only with `[CODE]` or `[OPS]`), `[US-NNN]`. Never hand-edit the `Schedule` line (`specsfy schedule add|update|cancel`).

## Validate & Close Plan Gate

Run:
- `specsfy gate tasks <spec> --allow-draft` (MCP `gate_tasks`)
- `specsfy gate interface <spec>` (MCP `gate_interface`) when `hasInterface: true`
- `specsfy gate spec <spec>` (MCP `gate_spec`) when CRUD contract operations exist

Fix structural errors in at most three cycles.

To close **Act III — Plan Gate**:
1. Select the next RED predecessor with `specsfy tasks next <spec> --phase red` (`task_next` with `phase: red`).
2. Transition automatically to `specsfy-06-implement` in `tests` mode (`prepare` step) to observe and record RED.
3. Repeat until every required RED predecessor is recorded.
4. Set `Plan Gate: Passed`, run `specsfy gate tasks <spec>` without `--allow-draft`, record `Act III Gate — Plan`, and run `specsfy specs transition <id> planned` (`specs_transition`).
5. Announce summary (counts by type, critical path, `[P]` opportunities, ID coverage) and transition automatically to `specsfy-06-implement` (`implement` mode).

## Checking Progress

Check normative spec progress without mutating files via `specsfy progress --project <root> [--spec <spec> --json]` (MCP `project_status`). Never confuse spec tasks (`TNNN`) with day-to-day project tasks (`.specsfy/tasks/TASK-NNNN.json`, managed by `specsfy-tasks` / `specsfy todo`).
