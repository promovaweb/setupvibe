---
name: specsfy-mvp-problem
description: Investigates the concrete situation, current loss, workaround, and validation hypothesis to define the core problem an MVP must solve. Use during the MVP phase or when refining sections 1, 2, 4, and 5 of .specsfy/mvp.json and MVP.md. Do not use to define personas (specsfy-mvp-audience), feature scope (specsfy-mvp-product), or technical specs (specsfy-03-specify).
---

# Specsfy MVP: Problem

Define the concrete problem the MVP must prove before discussing screens,
architecture, or implementation.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, summaries, and recorded text values in the
  project language.
- Read `.specsfy/mvp.json`, `.specsfy/USER-PROFILE.md`, `PROJECT.md`, and any
  existing conversation context first. Never ask again for facts already
  confirmed in those files.
- Persist updates to `.specsfy/mvp.json` under `sections.company_context`,
  `sections.problem`, and `sections.proof_and_hypotheses`, tagging every claim
  with its provenance (`confirmed`, `recommended`, `hypothesis`, or `pending`).
  Delegate Markdown rendering to `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available. It
  records the prompt, options, and answer in `.specsfy/questions/` with a
  consistent experience across all supported code agents and the Specsfy web
  panel.
- **Fallback (Terminal):** When `questions_ask` is unavailable, apply the
  numbered question contract from `.specsfy/Spec.md`: ask strictly one question
  per turn with at least three numbered options plus write-another-answer,
  generate-other-options, and advance options in the project language.
- Limit this area to at most **one essential closed question** during the
  initial MVP interview unless the user explicitly asks to explore deeper.

## Workflow

1. Inspect the initial idea and existing project context for who experiences
   the problem, when it happens, what job they are trying to finish, what loss
   occurs, and how they handle it today.
2. Reject vague formulations such as "lack of a system" or "needs an app".
   Translate them into an observable situation with actor, task, friction,
   measurable consequence, current workaround, and workaround limit.
3. Separate user statements (`confirmed`), observed evidence (quotes, numbers,
   logs), unverified assumptions (`hypothesis`), and agent suggestions
   (`recommended`).
4. If an essential field that changes product direction is still missing, ask a
   single focused question using the Interaction Protocol.
5. Record the canonical problem statement, current alternatives, evidence gaps,
   and the primary validation hypothesis in `.specsfy/mvp.json`.
6. Return to `specsfy-00-mvp` with covered fields, open gaps that affect
   downstream areas, and the updated section statuses.

## Reference

Read [references/problem-map.md](references/problem-map.md) for the structured
investigation fields, canonical statement formula, and provenance rules.

## Boundaries

- Do not invent evidence, metrics, or customer quotes.
- Do not expand into persona tables (`specsfy-mvp-audience`), feature lists
  (`specsfy-mvp-product`), or visual brand work (`specsfy-brand-*`).
- Do not create or modify `specs/` files directly.
