---
name: specsfy-mvp-product
description: Defines the value proposition, positioning, verbal identity pointer to the Brand area, main user journey, v1.0 functional scope, numbered MVP-NNN features, permissions, business rules, and out-of-MVP exclusions. Use during the MVP phase or when refining sections 9, 10, 11, 14, 15, 16, and 20 of .specsfy/mvp.json and MVP.md. Do not use for visual branding or logo work (specsfy-brand-*), pricing (specsfy-mvp-pricing), or detailed feature specs (specsfy-03-specify).
---

# Specsfy MVP: Product

Turn the confirmed problem and audience into a sharp version 1.0 promise, a
single core user journey from entry to first value, a numbered `MVP-NNN`
feature list, and explicit out-of-scope boundaries.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, feature descriptions, and scope entries in the
  project language.
- Read `.specsfy/mvp.json`, `.specsfy/USER-PROFILE.md`, and any existing code
  inspection report before asking questions.
- Persist updates to `.specsfy/mvp.json` under `sections.value_and_positioning`,
  `sections.identity_in_words`, `sections.main_journey`, `sections.scope`,
  `sections.modules`, `sections.permissions`, and `sections.out_of_mvp`, plus
  the structured `features` array (`MVP-NNN`). Delegate Markdown rendering to
  `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview unless the user asks to refine scope further.

## Workflow

1. Anchor on one audience, one problem, one central promise, and one primary
   journey from first entry to first perceived value.
2. Draft **Identity in words** (`sections.identity_in_words`, mapped to section
   10 `brand` in `MVP.md`) from the gathered context without spending an
   interview question on it: working name, product category, one-sentence
   positioning, voice/personality cues, and slogan candidates. Always mark them
   as provisional and explicitly point to the **Brand** area (`specsfy-brand-*`)
   for full brand strategy, naming validation, visual identity, logo, palette,
   typography, and brand guidelines.
3. Review every candidate item mentioned in the initial idea. Classify each
   feature as:
   - `essential`: delivers the core promise;
   - `operational`: required for accounts, access, safety, or basic support;
   - `later`: valuable, but deferred to post-MVP (`out_of_mvp`);
   - `out`: does not serve the priority problem (`out_of_mvp`).
4. Write v1.0 features as numbered `MVP-NNN` items with a short bold subject
   title (2–4 words, becomes the spec folder slug) and an observable outcome
   sentence naming the role and result. Mark non-software actions with
   `[business]` / `[negócio]` so `specsfy milestones import-mvp` keeps them in
   `MVP.md` only.
5. Keep SaaS modules stack-agnostic at the feature level so `M01` specs work
   identically across Laravel PHP, Laravel for Go, and Laravel for Rust.
6. Record roles, permissions, critical business rules, and explicit exclusions
   (with reason to defer and trigger to revisit) in `.specsfy/mvp.json`.
7. When scope grows, ask one focused question about which end-to-end outcome
   must work first and move the rest to `out_of_mvp`.

## Reference

Read [references/product-scope.md](references/product-scope.md) for the scope
classification matrix, feature format, and verbal identity handoff rules.

## Boundaries

- Do not design visual identity, logos, color palettes, or typography here;
  point to the **Brand** area (`specsfy-brand-*`).
- Do not write technical implementation plans, database migrations, or code.
- Do not silently convert every idea mentioned in free text into approved v1.0
  requirements.
