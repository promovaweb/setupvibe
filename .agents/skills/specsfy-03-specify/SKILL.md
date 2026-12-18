---
name: specsfy-03-specify
description: "Creates or consolidates a new or Draft specification in Act I (Define) using the Specsfy 2.0 structured contract in `spec.json` and its generated `spec.md` with stable markers. Promotes an inbox capture, backlog brief, project task, or bug round into `specs/draft/NNNN-slug/` and applies MCR-10. Writes structured contract blocks via the binary (`specsfy specs ...`), never editing `spec.json` by hand. For changes to an approved spec use specsfy-update-spec; for zero-question capture use specsfy-01-inbox; for refinement use specsfy-02-backlog; for audit without authoring use specsfy-04-validate."
---

# Build the Single Specification (Act I — Define)

Create or consolidate the feature package `specs/draft/<NNNN>-<slug>/` for **Act I — Define** of the Specsfy 2.0 four-act lifecycle (**I Define → II Mockup → III Plan → IV Deliver**).

In Specsfy 2.0:
- `spec.json` is the canonical structured source of the **contract** (`rules`, `model`, `api`, `jobs`, `permissions`, `navigation`, `emails`, `integrations`, `env`, `viewspec`), four-act gate state (`acts`), tasks, comments, and metadata.
- `spec.md` is **generated** from `spec.json` with stable HTML comment markers (`<!-- specsfy:section:<id> -->` / `<!-- specsfy:section:<id>:end -->`). The parser reads markers, never translated headings. Free-form narrative (context, rationale, decisions) remains in `spec.md`.
- Always write structured spec updates through the binary (`specsfy specs ...` and MCP tools), never hand-editing `spec.json` or generated contract blocks.
- External consulted evidence lives in `research/`. Never create `plan.md`, `research.md`, `data-model.md`, `tasks.md`, or parallel normative files.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write narrative sections, requirements, scenarios, questions, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable.

## Done When

- `specs/draft/<NNNN>-<slug>/spec.json` and its rendered `spec.md` exist with the four-act structure (`define`, `mockup`, `plan`, `deliver`) and zero template placeholders.
- Every applicable contract block in `spec.json#contract` is populated via `specsfy specs ...` (`BR-NNN` rules, typed logical `model`, `API-NNN` endpoints, `JOB-NNN` jobs, `permissions`, `navigation`, `emails`, `integrations`, `env`, and `viewspec` when `hasInterface: true`).
- Specs without user interface explicitly declare `hasInterface: false` with rationale so Act II (`mockup`) is marked `skipped`.
- Each `US`, `FR`, `NFR`, and the feature overall have at least three distinct `AC` scenarios declaring them in `Covers`.
- `specsfy gate spec <spec> --allow-draft` passes.
- Material research is indexed and no `critical` claim remains unverified.
- Automatic transition to `specsfy-04-validate` has been announced.

## Conversation Orchestration

- Within scope: announce the detected gap and resolve it in place.
- Changing responsibility: announce `Automatic transition: specsfy-03-specify → <target> — reason: <reason> — expected outcome: <outcome>` (in the project language) and load the target skill immediately.
- Resuming after a fix: announce `Automatic resume: <source> → specsfy-03-specify — resolved: <result>` and continue.
- Never edit an already-approved spec (`Definition Gate: Passed`) here: announce the pending change and transition automatically to `specsfy-update-spec` (which reopens only the affected spec without touching sibling specs).

## Prepare

1. Resolve the project root from the user's path or current directory; never promote to a parent Git root.
2. Check active milestone and phase via `specsfy project show --project <root>` (MCP `project_show`). Confirm whether this spec belongs to the active milestone (must be in `definition` phase), the next milestone (if the active milestone already passed `definition`), or a standalone hotfix.
3. Open stage time tracking when the binary is installed: resolve ownership via `specsfy agents resolve <spec>` (`agents_resolve`), then `specsfy time start <spec> --stage specify` (`time_start`), closing with `specsfy time stop` when reporting.
4. When creating a new spec, run before writing:

   ```bash
   specsfy specs new \
     --title "<specification title>" [--slug <slug>] [--project <root>]
   ```

   Via MCP, use `spec_create`. Without the binary, fall back to `node <skill-dir>/scripts/iniciar_spec.mjs --title "<title>" [--slug <slug>] [--root <root>]`. When updating an existing Draft spec, reuse its path without re-running `specs new`.
5. Read in parallel: origin inbox capture, backlog item/brief, linked project task (`specsfy todo show <id>` if promoted from `.specsfy/tasks/`), `.specsfy/mvp.json`, `.specsfy/brand.json`, `.specsfy/theme.json`, `.specsfy/DATABASE.md`, `.specsfy/STACK.md`, `.specsfy/PACKAGES.md`, and relevant repository files.
6. If problem, actor, or outcome is still unclear, transition automatically to `specsfy-02-backlog` and resume with the resulting brief.
7. Read `references/mcr-10.md` and apply MCR-10 silently to separate statements, inferences, hypotheses, decisions, conflicts, and open questions.
8. If the slice stores or mutates data and `.specsfy/DATABASE.md` is missing domain context, transition to `specsfy-setup` (`data-discovery` mode) first, then follow [Database Contract](#database-contract).
9. If the origin includes bugs (`BUG-NNNN`), inspect them via `specsfy bugs show <bug>` (`bugs_show`), derive ACs and Gherkin from expected/actual and reproduction steps, and link them with `specsfy bugs assign <bug> <spec>` (`bugs_assign`). Never hand-edit `bug.json` or the `Bug round` section.

## Act I Contract (`spec.json#contract` → generated `spec.md`)

Populate the structured contract through `specsfy specs ...` commands so `spec.json` stays canonical and `spec.md` renders with stable `<!-- specsfy:section:<id> -->` markers:

| Section ID | Required content |
| --- | --- |
| `rules` | Business rules `BR-NNN` with severity (`error`, `warning`, `info`), trigger, condition, and observable effect. |
| `model` | Typed logical data model (`string`, `text`, `integer`, `bigint`, `decimal`, `boolean`, `date`, `datetime`, `uuid`, `json`, `enum`), relations (`belongsTo`, `hasMany`, `hasOne`, `belongsToMany`), delete behaviors, and database actions. |
| `api` | Endpoints `API-NNN` with HTTP method, path, auth/permissions, typed request/response payloads (`body`, `query`, `path`, `header`), and error cases. |
| `jobs` | Async jobs & scheduled tasks `JOB-NNN` with queue, trigger, idempotency, retries, and failure behavior. |
| `permissions` | Roles, abilities, policies, and access matrix (drives Act II role switcher and Act III/IV policies). |
| `navigation` | Routes, menu entries, visible labels, breadcrumbs, and direct-access rules. |
| `emails` | Transactional emails and notifications (trigger, recipient, subject, variables, template). |
| `integrations` | External services and webhooks (direction, contract, retry/timeout, fallback). |
| `env` | Required environment variable **keys only** (purpose, example format—never secret values). |
| `viewspec` | Screens, routes, page components, fake-data bindings, variants/states, actions, and catalog components (`hasInterface: true`). |

Mark non-applicable contract sections explicitly with a concrete reason rather than leaving placeholders.

### Database Contract

1. Inspect the database cache with `specsfy database show --project <root>` (`database_show`); sync first with `specsfy database sync` (`database_sync`) if missing or stale (`database_check`).
2. Ask the user only what the cache and `DATABASE.md` do not answer, in plain domain language (never jargon like column/index).
3. Record entities and schema actions (`Create`, `Add`, `Alter`, `Remove`, `Rename` using `old → new`) coherently against `.specsfy/database.json`.
4. After updating the spec, run `specsfy database sync` and verify with `specsfy database show --table <name>`.

### Interface & ViewSpec (`hasInterface: true`)

When the slice has a user interface:
1. Read `.specsfy/STACK.md`, `.specsfy/theme.json`, `.specsfy/brand.json`, `INTERFACE.md`, and [references/mockup-first.md](references/mockup-first.md).
2. Load `specsfy-design` / `specsfy-design-viewspec` (and `specsfy-specialist-interface` + `specsfy-specialist-ui-components`) to define each screen's route, layout, data bindings, states (`default`, `loading`, `empty`, `error`, `permission-denied`), role variations, and component composition.
3. Specsfy 2.0 interfaces use **Inertia React + Tailwind 4** with free visual component systems (**shadcn/ui** primitives, **ReUI**, **Kokonut UI**, and other free React + Tailwind libraries with license and origin recorded). Always look for an existing component in these systems and adapt it to the project theme before designing from scratch.
4. Separate Act II (`mockup`: fake data from `model`, simulated `BR-NNN` rules, role switcher, theme, `[DESIGN]` tasks) from Act III/IV (`plan` & `deliver`: server migrations, controllers/handlers, tests, real persistence).
5. If `hasInterface: false`, declare it explicitly with rationale so Act II is skipped.

### Narrative, Provenance, and Traceability

- Keep narrative sections (context, problem, actors, out-of-scope, assumptions, decisions `DEC-001`) concise in `spec.md` outside the generated contract markers.
- Number items monotonically without reusing removed IDs: `US-001`, `FR-001`, `NFR-001`, `AC-001`, `BR-001`, `API-001`, `JOB-001`, `DEC-001`.
- Write at least three distinct Given/When/Then `AC` scenarios per `US`, `FR`, `NFR`, and for the feature overall (happy path, critical rule/variation, material failure/boundary), declaring covered IDs in `Covers`.
- Never edit the `Schedule` line by hand; manage schedules via `specsfy schedule add|update|cancel`.
- When promoting `specs/backlog/<NNNN>-<slug>.md`, record its path and update the backlog item to `Status: Promoted`. Keep `specs/inbox/` captures untouched until `specsfy-04-validate` processes them.
- Store consulted external docs/snapshots in `research/` and validate claims with `specsfy specs research <spec>` (`spec_research`). Unverified `critical` claims block handoff.

## Self-Validate and Report

Run structural validation while in Draft:

```bash
specsfy gate spec <spec> --allow-draft
```

Via MCP, use `gate_spec` (fallback script: `node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs <spec.md> --allow-draft`). Fix structural errors in at most three cycles. Keep `Status: Draft` and `Definition Gate: Pending` until `specsfy-04-validate` passes the semantic review.

Consult [references/specialists.md](references/specialists.md) and record required specialists and modes in the spec.

Report in the project language:
- spec package path (`specs/draft/<NNNN>-<slug>/`);
- contract blocks populated (`rules`, `model`, `api`, `jobs`, `permissions`, `navigation`, `emails`, `integrations`, `env`, `viewspec`) and `hasInterface` status;
- counts of `US`, `FR`, `NFR`, `AC`, `BR`, `API`, `JOB`;
- research artifacts stored (or `No external artifacts`);
- key assumptions and automatic transition to `specsfy-04-validate`.
