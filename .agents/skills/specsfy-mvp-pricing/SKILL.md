---
name: specsfy-mvp-pricing
description: Models pricing plans, value metrics, monthly operating costs, contribution margin, break-even customer count (Numbers), and revenue scenarios for the MVP. Use during the MVP phase or when refining sections 22 and 23 of .specsfy/mvp.json and MVP.md. Do not use for competitor discovery (specsfy-mvp-market) or subscription lifecycle mechanics (specsfy-mvp-saas).
---

# Specsfy MVP: Pricing and Numbers

Model the commercial structure and the concrete **Numbers** (`Números`) that
the Specsfy MVP panel displays: plan prices, monthly operating cost, and how
many paying customers cover monthly costs.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, explanations, and currency labels in the
  project language.
- Read `.specsfy/mvp.json` (especially `sections.audience`, `sections.market`,
  `sections.saas_business`, and `sections.technology`) before asking questions.
- Persist updates to `.specsfy/mvp.json` under `sections.commercial`,
  `sections.economics`, and the top-level `numbers` summary block (plan prices,
  monthly cost breakdown, break-even customer count, currency, and scenarios).
  Delegate Markdown rendering to `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview (often combined with market value perception when
  appropriate) unless the user asks for a dedicated pricing workshop.

## Workflow

1. Start from who pays, what outcome they receive, and which value metric
   scales with that outcome. Compare flat per-account, per-seat, usage/volume,
   setup fee, or hybrid models; recommend the simplest billing unit aligned
   with perceived value.
2. Define concrete v1.0 plans (for example: free trial or starter tier plus one
   primary paid tier) with currency, billing cycle, price, and main limits.
3. Calculate and expose the **Numbers** block explicitly:
   - **Plan prices**: list each plan with price and cycle;
   - **Monthly cost**: fixed costs (VPS, domain, database, tools) + variable
     per-account costs (AI tokens, transactional email, storage, payment fees,
     support);
   - **Customers to break even**: fixed monthly cost divided by net
     contribution margin per paying account (rounded up to whole customers).
4. Build three transparent scenarios — `lean`, `base`, and `growth` — showing
   visible assumptions, MRR, ARPA, estimated churn, and margin.
5. When exact numbers are missing, use realistic ranges and tag every estimate
   as `hypothesis` or `recommended` — never present projections as guaranteed
   results.
6. Return covered fields, the `numbers` summary, and any pricing gaps to
   `specsfy-00-mvp`.

## Reference

Read [references/pricing-model.md](references/pricing-model.md) for the exact
formulas, `numbers` fields, and scenario table layout.

## Boundaries

- Never present financial projections as promises or confirmed revenue.
- Do not fabricate competitor benchmarks (`specsfy-mvp-market`).
- Do not design billing gateway code or webhook handlers here.
