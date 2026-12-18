# MVP.md Document Rules

Origin: Adapted from MVPfy `mvpfy-document/references/document-rules.md`
(2026-12-10) for Specsfy 2.0.

## Structural Contract

1. The rendered file at the project root is always `MVP.md`.
2. YAML frontmatter must be valid and contain: `document_type: specsfy_mvp`,
   `schema_version: 2.0.0`, `project_id`, `project_name`, `document_status`,
   `interview_status`, `document_version`, `created_at`, `updated_at`, and
   `language` (`pt-BR` or `en`).
3. Every canonical section starts with its invariant HTML marker:
   `<!-- specsfy:mvp:<id> -->` immediately above the localized `##` heading.
4. Parsers read the `<!-- specsfy:mvp:<id> -->` marker, never the localized
   heading text.
5. All 37 markers must appear exactly once, in canonical order (`1` through
   `37`). Never emit legacy `<!-- mvpfy:section:* -->` markers.

## Preservation and Traceability

- Preserve provenance labels in the project language:
  - `en`: `Confirmed`, `Recommended`, `Hypothesis`, `Pending`, `Not applicable
    to current MVP`.
  - `pt-BR`: `Confirmado`, `Recomendado`, `Hipótese`, `Pendente`, `Não se
    aplica ao MVP atual`.
- Preserve user narrative edits inside a section when regenerating from
  `.specsfy/mvp.json`, or reconcile them into `sections.<id>.narrative` before
  overwriting.
- Section 10 (`<!-- specsfy:mvp:brand -->`) holds only **Identity in words**
  and must explicitly reference the **Brand** area (`specsfy-brand-*`) for
  visual identity, logo, palette, typography, and brand manual.
- Section 15 (`<!-- specsfy:mvp:modules -->`) must include the numbered
  `MVP-NNN` features, **Adopted defaults**, **Screen map**, and **Entity map**
  so `specsfy milestones import-mvp` can generate `M01`, backlog items, and
  draft specs without a second document.

## Readiness Gate (`document_status`)

- Use `preliminary` whenever any essential section is still `pending`.
- Use `ready` only after confirming: `problem`, `audience`,
  `value-and-positioning`, `main-journey`, `account-model` (with `tenancy`
  resolved), `onboarding`, `subscription`, `support-retention`, `scope`,
  `modules` (numbered `MVP-NNN` + screen map + entity map), `commercial`,
  `economics` (Numbers), `technology`, `marketing`, and `metrics`.
