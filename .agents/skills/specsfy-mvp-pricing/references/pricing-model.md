# Pricing Model and Numbers Formulas

Origin: Adapted from MVPfy `mvpfy-pricing/references/pricing-model.md`
(2026-12-10) for Specsfy 2.0, extended with the explicit **Numbers** summary
required by the Specsfy 2.0 MVP panel.

## Core Formulas

- `total_monthly_cost = fixed_costs + variable_costs + ai_costs + email_and_comms + support + payment_fees`
- `net_revenue_per_account = plan_price * (1 - payment_fee_rate)`
- `contribution_margin_per_account = net_revenue_per_account - variable_cost_per_account`
- `break_even_customers = ceil(fixed_costs / contribution_margin_per_account)`
  (when `contribution_margin_per_account > 0`)
- `mrr = active_paying_accounts * arpa`
- `arpa = mrr / active_paying_accounts`
- `churn_rate = canceled_accounts_in_period / accounts_at_start_of_period`

## Required Numbers Summary (`mvp.json -> numbers`)

1. `currency`: ISO 4217 code (e.g., `BRL`, `USD`).
2. `plans`: array of `{ name, price_monthly, price_annual, billing_unit, limits, provenance }`.
3. `monthly_cost_fixed`: sum of fixed infrastructure and tool costs.
4. `monthly_cost_variable_per_customer`: estimated variable cost per active
   paying customer (AI, email, storage, payment fees).
5. `monthly_cost_total_base`: total monthly cost in the `base` scenario.
6. `break_even_customers`: integer count of paying customers needed to cover
   monthly fixed costs at the primary paid plan price.
7. `scenarios`: `lean`, `base`, and `growth` rows with explicit assumptions
   (`customers`, `arpa`, `mrr`, `monthly_cost`, `net_result`, `churn_rate`).

Tag every calculated or assumed figure with `confirmed`, `recommended`, or
`hypothesis`.
