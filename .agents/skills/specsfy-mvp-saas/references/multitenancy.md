# Multitenancy Track

Origin: Adapted from MVPfy `mvpfy-saas/references/multitenancy.md` (2026-12-10)
for Specsfy 2.0 (stack-agnostic across Laravel PHP, Laravel for Go, and Laravel
for Rust).

## Mandatory Confirmation (`saas.tenancy-model`)

Before architecture or billing details, confirm whether the application serves
multiple separate companies or teams inside the same instance:

- Option 1: Yes — multiple customers share one application with isolated data
  (`multitenant_shared`).
- Option 2: No — each customer gets a separate installation or single internal
  organization (`dedicated_instance` or `single_tenant`).
- Option 3: Not sure yet — compare both models (`open_comparison`).

Ask via `questions_ask` (or the terminal numbered question contract in the
project language).

## Single Optional Follow-Up (When Multitenant)

If the tenant unit and administrator are still unclear, ask at most one
combined question:

- What does each customer workspace represent and who administers it?
  1. A company, administered by an account owner.
  2. A team or operational unit, administered by a manager.
  3. Not sure yet (use recommended default).

Derive membership model, cross-tenant membership, logical isolation strategy,
database strategy, and provisioning as `recommended` entries in
`.specsfy/mvp.json -> tenancy` without adding extra questions.

## Stack Notes

- Record the data isolation boundary (tenant key on every scoped table,
  authorized queries, invitation flow) in stack-agnostic terms so the resulting
  `M01` specs apply equally to **Laravel PHP**, **Laravel for Go**, and
  **Laravel for Rust**.
- When Laravel PHP is selected in `specsfy-mvp-technology`, note whether Teams
  support is used, adapted, or replaced; Teams organizes membership, but never
  replaces explicit tenant isolation rules.

## Persisted Block (`.specsfy/mvp.json -> tenancy`)

```json
{
  "status": "confirmed",
  "model": "multitenant_shared",
  "tenant_unit": "company",
  "owner_role": "account_admin",
  "membership_model": "invitation",
  "cross_tenant_membership": "allowed",
  "isolation_strategy": "logical",
  "database_strategy": "shared_postgresql",
  "provisioning": "assisted"
}
```
