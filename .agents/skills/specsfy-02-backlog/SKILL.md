---
name: specsfy-02-backlog
description: "Turns a capture from `specs/inbox/`, a project task, an opportunity, a problem, or an existing item into a backlog item ready for Act I specification, including on automatic handoff. Searches duplicates and references, creates or updates `specs/backlog/`, runs adaptive MCR-10 discovery via the MCP question protocol (`questions_ask`), and delivers a testable brief. For quick capture without questions use specsfy-01-inbox; to build the spec contract use specsfy-03-specify; never creates specs, tasks, tests, or code."
---

# Refine and Deepen the Backlog

Transform a vague entry into a clear backlog item and, when ready for specification, deepen decisions into a testable brief. This is the second sequential stage of Specsfy 2.0: it covers registration, refinement, and adaptive discovery without turning the backlog into a normative source.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write questions, backlog entries, briefs, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Always prefer the MCP tool `questions_ask` (CLI `specsfy questions ask`), which records structured questions in `.specsfy/questions/<id>.json` and waits via `questions_wait` when appropriate. When MCP is unavailable, fall back to the **Numbered Questions Contract** in `.specsfy/Spec.md`: one question per round, three or more numbered options (recommended first), plus `Write another answer`, `Generate other options`, and `Advance` (localized to the project language), up to 8 questions per area.
- Never repeat a question already answered in `.specsfy/USER-PROFILE.md`, `.specsfy/mvp.json`, `MVP.md`, `.specsfy/brand.json`, or the current conversation.

## Done When

- Duplicates and references have been searched and recorded.
- The item exists at `specs/backlog/<NNNN>-<slug>.md` with the right `Status`.
- Every applicable gap is decided, marked not applicable, resolved by evidence, or explicitly recorded as open.
- The `Brief ready for specification` has been presented and the next handoff announced.

## Conversation Orchestration

When finishing this stage or detecting work belonging to another stage:
- Within scope: announce the detected gap and resolve it in place.
- Changing responsibility: announce `Automatic transition: specsfy-02-backlog → <target> — reason: <reason> — expected outcome: <outcome>` (in the project language) and load the target skill immediately without asking for confirmation.
- Resuming after a fix: announce `Automatic resume: <source> → specsfy-02-backlog — resolved: <result>` and continue.
Re-evaluate state after every handoff to avoid loops. Sensitive actions still require explicit confirmation.

## Search Duplicates and References

1. Extract domain terms and obvious equivalents from the request.
2. Search in parallel across:
   - `specs/inbox/*.md` (active queue);
   - `specs/inbox/processed/*.md` (historical captures);
   - `specs/backlog/*.md`;
   - `specs/<state>/*/spec.md` and `spec.json`;
   - `.specsfy/tasks/TASK-*.json` (via `specsfy todo list` / `todo_list`);
   - `docs/**/*.md` and `.specsfy/chat/` when relevant.
3. Read only plausible matches and classify each relation: **possible duplicate**, **related backlog**, **related spec**, **related project task**, or **related documentation**.
4. Present material matches with relative paths. On a possible duplicate, ask via `questions_ask` whether to update the existing item or record a distinct scope.
5. Record useful sources under `Related references`. A decision found in a document is evidence, not a user statement. Repeat the search if a later answer materially changes terms, actors, or problem.

## Reuse Confirmed MVP and Brand Context

When the item comes from a milestone derived from `.specsfy/mvp.json` / `MVP.md` or touches brand identity (`.specsfy/brand.json`):

1. Read `specs/milestones/M01.md`, `.specsfy/mvp.json` / `MVP.md`, and the backlog's `Confirmed MVP records` section before the first question.
2. Normalize explicit MVP statements into the corresponding backlog fields while keeping source path and excerpt as provenance.
3. Treat any question already answered by the MVP or Brand context as resolved—do not ask for reconfirmation.
4. Ask only for real gaps, material ambiguities, or contradictions between MVP, existing specs, and the current request.

## Guarantee Minimum Capture

1. Preserve the original formulation from the conversation, `specs/inbox/`, or a promoted project task (`TASK-NNNN`). Separate statement, inference, and open item.
2. Confirm the context clarifies: perceived problem, affected/benefited person, expected outcome/value, and enough context to distinguish it from similar requests.
3. If any essential element is missing or ambiguous, ask one high-impact question per round via `questions_ask`. Do not turn this into a fixed questionnaire.
4. Do not create or update the backlog file while an essential element remains missing.

## Create or Update the Item

1. If the user only wants to explore without recording, discuss first and confirm before writing.
2. If a matching item exists, update it without changing its ID and preserve earlier wording.
3. If originating from `specs/inbox/`, link the capture path in `Related references` without modifying or moving it. If originating from a project task (`TASK-NNNN`), link the task ID via `specsfy todo update` / `todo_update` once promoted.
4. To create a new item, run:

   ```bash
   specsfy backlog start \
     --title "<short title>" \
     --idea "<original formulation>" \
     --problem "<perceived problem>" \
     --person "<affected or benefited person>" \
     --result "<expected outcome or value>" \
     --context "<distinguishing context>" \
     [--slug <slug>] [--project <root>]
   ```

   Via MCP, use `backlog_start`. Without the binary, fall back to `node <skill-dir>/scripts/iniciar_backlog.mjs` with the equivalent flags.

## Organize, Prioritize, and Deepen

Read `references/backlog-quality.md` when structuring, prioritizing, or evaluating readiness.

- Check the active milestone and phase (`specsfy project show` / `project_show`). Remember Specsfy 2.0 milestone discipline: one active milestone at a time (`definition` → `mockup` → `construction` → `launch`). Late ideas for a milestone already past `definition` go to the next milestone unless explicitly declared a standalone hotfix.
- Classify by Product → Epic → Feature → Item when known; separate type (`epic`, `story`, `rule`, `technical`, `improvement`) from priority.
- Order by value, risk, dependencies, urgency, effort, unblocking impact, and uncertainty.
- Read `references/discovery-map.md` and `../specsfy-03-specify/references/mcr-10.md` silently before deepening for specification.
- Consult [references/specialists.md](references/specialists.md) to record likely specialists, modes, and reasons.

### Interface Area

When the slice has a user interface (`hasInterface: true` — any screen, dashboard, list, form, visual flow, or CRUD), treat **Interface** as a dedicated discovery area:

1. Inspect `.specsfy/STACK.md`, `.specsfy/theme.json`, `.specsfy/brand.json`, and existing screens. Specsfy 2.0 interfaces use **Inertia React + Tailwind 4** with free visual component systems (**shadcn/ui** primitives, **ReUI**, **Kokonut UI**, and other free React + Tailwind libraries with license & origin recorded).
2. Ask about screens, information flow, primary navigation/menus, forms, action patterns (modal vs. sheet vs. page), roles/permissions (for Act II role switcher), and states.
3. Load `specsfy-specialist-interface` (and `specsfy-specialist-ui-components` for CRUD/catalog composition) before closing this area. Record component choices as documentary decisions; install components only during authorized execution.
4. If the slice has no user interface (`hasInterface: false`), record why so Act II (`mockup`) is cleanly marked `skipped`.

## Adaptive Discovery Cycle

Run up to 8 questions per area via `questions_ask` (or the Numbered Questions Contract):

1. Before each round, re-read the entry, confirmed decisions, MVP/Brand records, and recent answers.
2. Reclassify gaps and dependencies; stop as soon as every applicable gap is decided, not applicable, or resolved by evidence.
3. Pick the single real gap with highest `impact × uncertainty`.
4. Record the raw answer, normalized decision, and effects.

When reaching 8 questions, present a synthesis, record open gaps, and stop unless the user explicitly requests more rounds. Support `Advance` from round 1: confirm whether to close the area permanently, defer it, or keep answering; never fill skipped answers by inference. If the user explicitly delegates a decision, apply the recommended option within scope and record it as `Delegated choice` with authorization source and scope.

When the journey depends on persisted domain data not yet captured in `.specsfy/DATABASE.md`, transition automatically to `specsfy-setup` (`data-discovery` mode) and resume once confirmed.

## Maintain Status and Close

Keep `specs/backlog/<NNNN>-<slug>.md` status aligned: `Captured`, `Refining`, `Ready for specification`, or `Promoted`.

Present a `Brief ready for specification` covering:
1. Problem and objective.
2. Actors and roles.
3. In-scope and out-of-scope (plus target milestone or hotfix flag).
4. Core journeys, business rules (`BR-*` candidates), and whether the slice has a UI (`hasInterface`).
5. Acceptance criteria in Given/When/Then.
6. Technical, data, API/job, integration, security, and quality constraints.
7. Reversible assumptions.
8. Open decisions or `No applicable gaps`.
9. Ambiguous vocabulary and confirmed inferences.

After presenting the brief (or on `Advance`):
- If called for a late change to an approved spec, transition automatically to `specsfy-update-spec`.
- Otherwise, transition automatically to `specsfy-03-specify`.

## Boundaries

- Never edit, move, or delete `specs/inbox/` captures.
- Never create `spec.md`, `spec.json`, tasks, research, tests, or code.
- Never invent stakeholders, integrations, constraints, or decisions.
- Never turn technical hypotheses into confirmed requirements.
