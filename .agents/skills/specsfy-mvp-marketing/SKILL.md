---
name: specsfy-mvp-marketing
description: Plans the initial go-to-market message, website conversion assets, acquisition channels, assisted sales launch, SaaS validation metrics, threats, and execution milestones for the MVP. Use during the MVP phase or when refining sections 27, 28, 29, 30, 31, and 32 of .specsfy/mvp.json and MVP.md. Do not use for full inbound content production (inboundfy-*) or competitor pricing research (specsfy-mvp-market).
---

# Specsfy MVP: Marketing and Launch

Build a focused, realistic go-to-market and validation plan for the first
customers — matching channels, conversion assets, assisted sales, and success
metrics to the team's real capacity.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, channel plans, and metrics in the project
  language.
- Read `.specsfy/mvp.json` (especially `sections.problem`, `sections.audience`,
  `sections.value_and_positioning`, and `sections.commercial`) before asking.
- Persist updates to `.specsfy/mvp.json` under `sections.website`,
  `sections.marketing`, `sections.sales`, `sections.metrics`,
  `sections.threats_and_validation`, and `sections.execution`. Delegate
  Markdown rendering to `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview (first acquisition channel and how the first paying
  customers will be reached).

## Workflow

1. Choose **two or three acquisition channels** aligned with the priority
   segment, ticket size, and team capacity (e.g., direct outreach, communities,
   inbound content, social, email, demos, or assisted sales).
2. Define minimal website and conversion assets in `sections.website`: core
   landing page message, proof points, lead/demo form, and primary CTA.
3. Define the launch and first-customer motion in `sections.sales`: initial
   offer, assisted onboarding/sales steps, how early support feeds back into
   product decisions, and the launch milestone.
4. Define measurable validation metrics in `sections.metrics` (activation,
   acquisition, conversion, retention) with definition, data source, initial
   target, and review cadence.
5. Capture top threats, dependencies, and concrete validation actions in
   `sections.threats_and_validation`, and map the high-level execution stages
   (Discovery, Foundation, Core Journey, Operation, Launch) in
   `sections.execution`.
6. Tag non-software GTM tasks as `[business]` / `[negócio]` if referenced in
   the feature list, and return covered fields and gaps to `specsfy-00-mvp`.

## Reference

Read [references/go-to-market.md](references/go-to-market.md) for the channel
plan template and launch validation checklist.

## Boundaries

- Do not plan ten channels at once for a lean v1.0 team.
- Do not fabricate traffic, conversion rate, or revenue guarantees; tag targets
  as `hypothesis` or `recommended`.
- Do not write full marketing copy campaigns here.
