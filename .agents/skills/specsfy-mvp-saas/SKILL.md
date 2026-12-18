---
name: specsfy-mvp-saas
description: Defines the SaaS operating model, multitenancy and data isolation, account ownership, onboarding, activation event, subscription lifecycle, support, retention, and allowed manual processes for v1.0. Use during the MVP phase or when refining sections 3, 12, 13, 17, 18, and 19 of .specsfy/mvp.json and MVP.md. Do not use to model plan prices and unit economics (specsfy-mvp-pricing) or choose server stacks (specsfy-mvp-technology).
---

# Specsfy MVP: SaaS Model

Define how customer accounts are structured, isolated, onboarded, activated,
billed, supported, and retained — keeping version 1.0 lean through explicit
assisted or manual operations where automation is premature.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions and recorded summaries in the project language.
- Read `.specsfy/mvp.json` (especially `tenancy`, `sections.audience`, and
  `sections.product`) before asking questions.
- Persist updates to `.specsfy/mvp.json` under `tenancy` and
  `sections.saas_business`, `sections.account_model`, `sections.onboarding`,
  `sections.subscription`, `sections.support_retention`, and
  `sections.manual_processes`. Delegate Markdown rendering to
  `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **two closed questions** during the initial MVP
  interview:
  1. Confirm the tenancy model (`saas.tenancy-model`) — ask explicitly even if
     the initial idea already mentions "multitenant", so the choice is
     persisted as `confirmed`.
  2. If multitenant, ask at most one combined follow-up on tenant unit and
     account administrator. Derive membership, roles, isolation, database
     strategy, and provisioning as `recommended` defaults from context.

## Workflow

1. Confirm whether the product serves multiple organizations/teams inside one
   shared application (`multitenant_shared`), separate installations per
   customer (`dedicated_instance`), single-organization internal use
   (`single_tenant`), or requires comparison (`open_comparison`).
2. When multitenant, read [references/multitenancy.md](references/multitenancy.md)
   and define the tenant unit, account owner role, invitation/membership model,
   data isolation boundary, and provisioning approach.
3. Define the onboarding path from signup or assisted setup to the first
   observable **activation event** and target time-to-value.
4. Define subscription lifecycle rules: plan limits, trial behavior, payment
   method (automated or assisted), delinquency handling, pause/cancellation,
   and post-cancellation data access.
5. Prefer assisted or manual processes in v1.0 (manual onboarding, manual plan
   changes, direct support) whenever they cut build time without hiding product
   learning; record the responsible owner and SLA in `manual_processes`.
6. Keep SaaS operational modules stack-agnostic so they import cleanly as `M01`
   specs across Laravel PHP, Laravel for Go, and Laravel for Rust.
7. Return covered fields, the updated `tenancy` block, and remaining gaps to
   `specsfy-00-mvp`.

## References

- Read [references/multitenancy.md](references/multitenancy.md) whenever
  multiple organizations or teams share the application.
- Read [references/saas-lifecycle.md](references/saas-lifecycle.md) for the
  canonical customer lifecycle stages and minimum recurring-service fields.

## Boundaries

- Never assume multitenancy or discard it without asking `saas.tenancy-model`.
- Do not open separate interview questions for database sharding, custom
  domains, or enterprise SSO during the initial MVP pass.
- Do not set prices or compute break-even counts here (`specsfy-mvp-pricing`).
