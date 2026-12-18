---
name: specsfy-mvp-progress
description: Reports read-only MVP completion progress by area, tenancy status, Numbers readiness, confirmed vs. open items, and the next priority gap without asking a new question. Use when the user asks "show progress", "what is left?", or from the Specsfy panel/TUI during the MVP phase. Do not use to record answers, edit .specsfy/mvp.json, render MVP.md (specsfy-mvp-document), or ask interview questions (specsfy-00-mvp).
---

# Specsfy MVP: Progress

Provide a concise, read-only status report of the MVP plan grouped by area so
the user or `specsfy-00-mvp` can see what is confirmed, recommended, or still
pending.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write the entire progress report in the project language.
- Read `.specsfy/mvp.json` first (canonical source) and `MVP.md` second (to
  detect drift between structured data and rendered Markdown).
- This skill is strictly **read-only**. Never modify `.specsfy/mvp.json`,
  `MVP.md`, `.specsfy/project.json`, or any file in `specs/`.

## Interaction Protocol

- **No questions:** Never append a new interview question or numbered options
  to a progress report. After reading this output, `specsfy-00-mvp` decides
  whether and what to ask next.

## Workflow

1. Check if `.specsfy/mvp.json` or `MVP.md` exists. If neither exists, report
   that the MVP has not been initialized yet and stop.
2. Compute completion per area using the area-to-section mapping in
   [references/progress-contract.md](references/progress-contract.md). A
   section whose status is `pending` or whose rendered content still contains
   `Pending` / `Pendente` / `TBD` / `A definir` is not complete.
3. Read `tenancy` from `.specsfy/mvp.json` and state its explicit status:
   `pending`, `multitenant_shared`, `dedicated_instance`, `single_tenant`, or
   `open_comparison`.
4. Read `numbers` (plan prices, monthly cost, break-even customers) and state
   whether Numbers are confirmed, estimated (`hypothesis`/`recommended`), or
   pending.
5. Check whether `MVP.md` matches `.specsfy/mvp.json` (`document_version` /
   section markers). If drift exists, flag it clearly so `specsfy-mvp-document`
   can reconcile.
6. Output a short summary in the project language:
   - overall percentage (average across areas);
   - completed, in-progress, and pending areas;
   - SaaS tenancy state and Numbers state;
   - count of confirmed choices vs. open hypotheses/gaps;
   - single highest-impact next gap.

## Reference

Read [references/progress-contract.md](references/progress-contract.md) for the
canonical area mapping and percentage calculation rules.

## Boundaries

- Never invent percentages or treat mere section existence as completion.
- Never upgrade a `recommended` or `hypothesis` item to `confirmed`.
- Never ask a follow-up question in the same turn.
