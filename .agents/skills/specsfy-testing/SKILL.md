---
name: specsfy-testing
description: "Operates the Specsfy 2.0 Testing area across `laravel-php`, `laravel-go`, and `laravel-rust` plus Storybook/Playwright using `specsfy testing *` and `specsfy test` (MCP `testing_*`, `project_test`). Manages `unit`, `feature`, `contract` (OpenAPI route coverage), and `visual` (Storybook + mockup baseline/diff) suites, inspects persisted `.specsfy/test-runs/` history and coverage, and enforces database safety via `specsfy gate database`. Do not use to write production features (use specsfy-06-implement) or run destructive database commands."
---

# Operate Project Testing (Testing Area)

Run, inspect, and diagnose the project's test suites across all three supported server stacks (`laravel-php`, `laravel-go`, `laravel-rust`) and React/Storybook UI through `specsfy testing *` and `specsfy test`. Every run is persisted as `specsfy.test-run/1` in `.specsfy/test-runs/<id>.json` with normalized file/line diagnostics and coverage summaries.

## Mandatory Preparation

Verify the project root via `specsfy-setup` when not already confirmed in the session.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write test summaries, failure diagnostics, questions, and next steps in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract when MCP is unavailable.

## Mandatory Database Protection

Before running any `unit`, `feature`, `all`, or `specsfy test` suite, verify database safety:

```bash
specsfy gate database --project <root>
```

Via MCP, use `gate_database`. Proceed only when `SAFE`. Tests must always target the isolated test database in `.env.testing` (`APP_ENV=testing`) and never run destructive commands against development data.

## Mandatory Test Execution Queue

Always run tests through `specsfy testing run` (`testing_run`) or `specsfy test` (`project_test`)—**never** invoke the underlying runner directly (`php artisan test`, `go test`, `cargo test`, `bun test`, `npm test`, `vitest`, or `playwright`).

- **Machine-wide & per-project serialization:** Specsfy coordinates a global slot pool (`tests.maxConcurrent`, default `1` across all projects on the machine) and a per-project lock (`.specsfy/run/test.lock`), so concurrent agents never overload the machine.
- **Fair FIFO wait:** When another run is active, your command registers in the FIFO queue, prints its position, and waits automatically until a slot frees up—do not abort or bypass it.
- **Dead-process protection:** Active runs refresh a heartbeat every 15 seconds. Dead PIDs or expired heartbeats (`tests.staleSeconds`, default `120`) are cleaned automatically. Inspect active runs and waiters with `specsfy testing queue` (`testing_queue`), or clean stale locks with `specsfy testing unlock --stale` (`testing_unlock`).

## Supported Suites

| Suite | Scope | How it runs |
| --- | --- | --- |
| `unit` | Unit tests (`tests/Unit`, `*_test.go`, `src/*_test.rs`) | Stack runner filtered to unit tests |
| `feature` | Feature/integration tests (`tests/Feature`, `tests/integration`, `tests/*.rs`) | Stack runner filtered to feature tests |
| `contract` | OpenAPI contract coverage vs. test files | Static analyzer (`specsfy testing contract`) |
| `visual` | Storybook stories, `mockup/routes.json` screens, and `.specsfy/visual/{baseline,current,diff}` captures | Visual regression inspector (`specsfy testing visual`) |

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| Overview of suites & latest runs | `specsfy testing overview` | `testing_overview` |
| Run a suite or single file | `specsfy testing run --suite all\|unit\|feature\|contract\|visual [--file <path>]` | `testing_run` |
| Run main project suite (with DB guard) | `specsfy test` | `project_test` |
| Inspect run history or one run | `specsfy testing history [--suite <suite>] [--limit <n>] [--id <id>]` | `testing_history` |
| Audit OpenAPI contract coverage | `specsfy testing contract [--openapi <path>]` | `testing_contract` |
| Inspect visual regression & stories | `specsfy testing visual` | `testing_visual` |
| Inspect active test slots & waiting queue | `specsfy testing queue` | `testing_queue` |
| Clean stale locks or force-unlock project | `specsfy testing unlock --stale\|--force --confirm` | `testing_unlock` |
| Audit spec traceability & acceptance | `specsfy gate trace <spec>`, `specsfy gate acceptance <spec>` | `gate_trace`, `gate_acceptance` |

## Workflows

### 1. Triage Test Health

1. Run `specsfy testing overview` (`testing_overview`) to inspect all four suites (`unit`, `feature`, `contract`, `visual`), last run status, and coverage percentages.
2. For recent failures, inspect `specsfy testing history --limit 10` (`testing_history`) and open specific runs with `--id <id>` to read extracted `file` and `line` diagnostics.
3. Run targeted re-checks with `specsfy testing run --file <path>` (`testing_run`) instead of running heavy full suites unnecessarily.

### 2. Contract & Visual Coverage Audits

- **Contract:** Run `specsfy testing contract` (`testing_contract`) to list OpenAPI routes with and without test coverage. Coordinate with `specsfy-system` if `openapi.json` needs refreshing (`specsfy system api --generate`).
- **Visual:** Run `specsfy testing visual` (`testing_visual`) to compare Storybook stories, `mockup/routes.json` screens, and `.specsfy/visual/` baselines/diffs. Route visual defects to `specsfy-mockup-review` or `specsfy-design-review`.

### 3. Fix Failures Through the Method

- When a test fails due to a regression or defect, either hand off to `specsfy-06-implement` (`tests` / `implement` mode) for an active spec, or open a structured bug via `specsfy-bug-report` (`specsfy bugs new`).
- Remember Gherkin in `spec.md` is a reference contract—never execute `.feature` files.

## Boundaries

- Never run tests against the development database or bypass `specsfy gate database`.
- Never invoke stack test runners (`php artisan test`, `go test`, `cargo test`, `bun test`, `npm test`, `vitest`, `playwright`) directly; always run tests through `specsfy testing run` or `specsfy test`.
- Never execute `.feature` files directly.
- Never fake passing test output or hand-edit `.specsfy/test-runs/*.json`.
- Never silently weaken assertions to make a failing test pass; if expected behavior changed, route through `specsfy-update-spec`.
