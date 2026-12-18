---
name: specsfy-04-validate
description: "Audits whether a slice's `spec.json` contract and generated `spec.md` follow Specsfy 2.0 and are ready to leave Act I (Define), records the Definition Gate via the binary, and conducts final Act IV acceptance in review. Use when the user asks to validate, review, audit, or check a spec, or on automatic handoff for Definition Gate proof, post-fix revalidation, or delivery acceptance. Never decides requirements or creates parallel checklists/reports: missing decisions go to specsfy-02-backlog, changes to approved specs go to specsfy-update-spec, Act II mockup goes to specsfy-05-tasks/specsfy-06-implement."
---

# Validate the Specification (Act I Gate & Final Acceptance)

Prove with automated gates and semantic review that the specification contract (`spec.json` and its generated `spec.md`) is clear, complete, consistent, and testable before leaving **Act I — Define**, and conduct final acceptance in **Act IV — Deliver**. Treat the spec as executable natural-language code: verify rigid structure first, then meaning. Record every gate result via the binary—never hand-edit `spec.json` or create parallel review files.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write findings, gate summaries, questions, and replies in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable. Typical question: which spec to validate when multiple candidates exist.

## Done When

- `specsfy gate spec <spec>` passes without structural errors (with `--allow-draft` during analysis, without it after transition).
- The verdict is strictly `READY` or `NOT READY`, with counts, minimum `3 ACs` coverage, and the top three findings.
- Act I `Definition Gate` result, date, and findings are recorded via the binary (`specsfy specs ...` / `specs_gate`).
- On `READY`, the spec transitions via `specsfy specs transition <id> defined` (MCP `specs_transition`), exhausted inbox captures are processed via `specsfy inbox process`, and the next skill is loaded (`specsfy-05-tasks` for planning Act II mockup or Act III plan).

## Conversation Orchestration

- Within scope: announce the detected gap and resolve it in place.
- Changing responsibility: announce `Automatic transition: specsfy-04-validate → <target> — reason: <reason> — expected outcome: <outcome>` (in the project language) and load the target skill immediately.
- Resuming after a fix: announce `Automatic resume: <source> → specsfy-04-validate — resolved: <result>` and continue.

## Run Validation

Read in parallel: `spec.json`, `spec.md`, `research/`, [references/quality-gates.md](references/quality-gates.md), and [references/specialists.md](references/specialists.md). Then follow this order:

1. Resolve the spec by number, folder name, slug, or path. If multiple specs exist and none was named, ask via `questions_ask`.
2. Open stage time tracking when the binary is installed: `specsfy agents resolve <spec>` (`agents_resolve`), then `specsfy time start <spec> --stage validate` (`time_start`), closing with `specsfy time stop` when recording the gate.
3. Verify the Specsfy 2.0 four-act contract structure:
   - `spec.json` is valid and `spec.md` matches its generated `<!-- specsfy:section:<id> -->` markers;
   - the package contains only `spec.json`, `spec.md`, and optional `research/`;
   - external API/doc claims are backed by local artifacts in `research/` and indexed (`specsfy specs research <spec>` / `spec_research`).
4. Check open comments and discussions:
   - Run `specsfy comments list <spec> --status open` (`comments_list`).
   - Any `open` or `planned` comment fails the Definition Gate: transition automatically to `specsfy-update-spec` (or `specsfy-03-specify` while still Draft) to resolve it first.
5. Run structural gate validation while Draft:

   ```bash
   specsfy gate spec <spec> --allow-draft
   ```

   Via MCP, use `gate_spec`. Without the binary, fall back to `node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs <spec.md> --allow-draft`.
6. Perform semantic review using [references/quality-gates.md](references/quality-gates.md).
7. Audit the structured Act I contract blocks in `spec.json#contract`:
   - `rules` (`BR-NNN`), `model` (typed logical schema), `api` (`API-NNN`), `jobs` (`JOB-NNN`), `permissions`, `navigation`, `emails`, `integrations`, `env` (keys only—never secret values), and `viewspec`.
   - Confirm `hasInterface` matches reality:
     - When `hasInterface: true`: require `viewspec` screens, routes, data bindings, role variations, states, navigation/menus, forms/actions, and free React + Tailwind 4 component references (shadcn/ui, ReUI, Kokonut UI, etc.) coherent with `.specsfy/theme.json` and `specsfy-design-viewspec`. Missing interface decisions are a `BLOCKER` → return to `specsfy-02-backlog`.
     - When `hasInterface: false`: confirm explicit rationale so Act II (`mockup`) is cleanly `skipped`.
   - Confirm database contract coherence against `.specsfy/database.json` (`specsfy database check` / `database_sync`). Any unmodeled schema change or conflicting action (`Create`/`Add` on an already-applied table/column) is a `BLOCKER`.
8. Verify traceability minimums: at least three distinct `AC` scenarios for the feature overall and for every `US`, `FR`, and `NFR`, plus clear verification methods for NFRs.
9. When product, architecture, or security risks are material, read [references/review-lenses.md](references/review-lenses.md), record findings via `specsfy findings add` (`findings_add`), and run `specsfy gate findings <spec>` (`gate_findings`). Any `P1 Open` finding blocks the gate.
10. Check persistent context expectations in Definition of Done (`.specsfy/STACK.md`, `.specsfy/DATABASE.md`, `.specsfy/RULES.md`, `PROJECT.md`) and verify all listed specialists in [references/specialists.md](references/specialists.md) are installed and applied.
11. For final Act IV acceptance in `review`, run `specsfy gate evidence <spec> --delivery` (`gate_evidence`), `specsfy gate trace <spec>` (`gate_trace`), and `specsfy gate acceptance <spec>` (`gate_acceptance`), verifying every `[MIGRATION]` task has its file, apply command, and state check.

## Classify Findings

| Level | When to use |
| --- | --- |
| `BLOCKER` | Prevents correct planning, mockup, or testing: contradictory requirement, non-observable behavior, missing high-impact decision, unmodeled DB/UI contract, or missing `3 AC` coverage. |
| `WARNING` | Increases rework or risk while still allowing safe progress. |
| `NOTE` | Editorial improvement with no material impact. |

For every finding, cite section/ID, explain impact, and propose a concrete fix.

## Verdict & Transitions

Return strictly `READY` or `NOT READY` with counts, `US/FR/NFR ↔ 3 ACs` coverage, top three findings, and automatic transition:

- `READY` (Act I) → record `Definition Gate: Passed` via the binary, run `specsfy specs transition <id> defined` (`specs_transition`), re-run `specsfy gate spec <spec>` without `--allow-draft`, process exhausted inbox captures, and load `specsfy-05-tasks`.
- `NOT READY` (missing decision) → record `Definition Gate: Failed` (keeping `Status: Draft`) and transition to `specsfy-02-backlog`. If the user previously chose `Advance`, record `NOT READY` without reopening the same loop.
- `NOT READY` (decided fix) → transition to `specsfy-update-spec` (previously approved spec) or `specsfy-03-specify` (Draft).

### Process Exhausted Inbox Captures

After transitioning a spec to `defined`:
1. Inspect every `specs/inbox/` capture referenced by the spec or its origin backlog.
2. If specs with `Definition Gate: Passed` now cover the entire original request, run `specsfy inbox process <capture> --spec <id>` (repeating `--spec` as needed).
3. If any part of the original request remains uncovered, leave the capture in `specs/inbox/` and report what remains. Never manually move or delete captures.

### Final Act IV Acceptance (`review`)

Before closing a spec in `review`, check whether open questions or effort changes require `specsfy-interviewer`. Once `Delivery Gate: Passed`, all `T` and `R` tasks are `done`, and DoD is proven, run `specsfy specs transition <id> completed` (`specs_transition`). Optionally notify the project channel via `specsfy chat send` (`chat_send`) when team visibility is requested.

## Repository Enforcement

Use the same verifier locally and in CI:

```bash
specsfy verify --boundary local --timeout-seconds 300 --max-output-bytes 65536
```

Via MCP, use `verify` (fallback: `node .agents/skills/specsfy-04-validate/scripts/verify_repo.mjs . --boundary local --timeout-seconds 300 --max-output-bytes 65536`). Enforce uniform behavior across `local`, `git`, and `ci` boundaries; Gherkin in `spec.md` is a reference contract (never execute `.feature` files).
