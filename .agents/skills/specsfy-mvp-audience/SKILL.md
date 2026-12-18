---
name: specsfy-mvp-audience
description: Defines the target market, priority segment, account and buying roles (user, owner, buyer, payer, beneficiary), system roles, and up to three actionable personas for the MVP. Use during the MVP phase or when refining sections 6, 7, and 8 of .specsfy/mvp.json and MVP.md. Do not use to define the problem (specsfy-mvp-problem), feature scope (specsfy-mvp-product), or pricing (specsfy-mvp-pricing).
---

# Specsfy MVP: Audience

Define who uses, administers, buys, pays for, and benefits from the product so
that screens, permissions, pricing, and messaging rest on concrete roles.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, persona fields, and summaries in the project
  language.
- Read `.specsfy/mvp.json`, `.specsfy/USER-PROFILE.md`, `PROJECT.md`, and the
  problem context first. Reuse confirmed facts without asking again.
- Persist updates to `.specsfy/mvp.json` under `sections.audience`,
  `sections.buying_roles`, and `sections.personas` with provenance tags
  (`confirmed`, `recommended`, `hypothesis`, `pending`). Delegate Markdown
  rendering to `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview unless the user requests a deeper pass.

## Workflow

1. Separate broad market, priority first segment, daily user, account owner /
   admin, buyer (decision maker), payer, and indirect beneficiary.
2. Clarify what an account represents (an individual, a company, a team, or an
   operational unit) and list the concrete system roles that will later drive
   the screen map and permissions.
3. If the user answers "everyone" or "any company", ask one focused question to
   narrow the priority segment by problem frequency, ease of access, and
   willingness to pay.
4. Build at most **three actionable personas**:
   - primary product persona (daily operator);
   - buyer persona (only when distinct from the daily user);
   - primary marketing persona (only when acquisition messaging requires a
     distinct angle).
   Every persona must directly inform product, pricing, or channel choices.
   Avoid decorative biographies.
5. Record the audience definition, role table, and personas in
   `.specsfy/mvp.json` and return covered fields and remaining gaps to
   `specsfy-00-mvp`.

## Reference

Read [references/audience-map.md](references/audience-map.md) for role
definitions and required persona attributes.

## Boundaries

- Do not invent demographic details that do not change product or GTM choices.
- Do not exceed three personas for version 1.0.
- Do not define pricing tiers (`specsfy-mvp-pricing`) or feature specs
  (`specsfy-03-specify`).
