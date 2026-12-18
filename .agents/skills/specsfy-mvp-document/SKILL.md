---
name: specsfy-mvp-document
description: Generates, updates, and validates MVP.md from .specsfy/mvp.json with all 37 canonical sections marked by stable specsfy:mvp HTML comments, preserving human edits and matching the project language. Use when consolidating or refreshing MVP.md during the MVP phase or before running specsfy milestones import-mvp. Do not use to run the discovery interview (specsfy-00-mvp) or edit spec.md files (specsfy-03-specify).
---

# Specsfy MVP: Document

Consolidate `.specsfy/mvp.json` into a clean, self-contained `MVP.md` at the
project root with all 37 canonical sections and stable HTML markers
`<!-- specsfy:mvp:<id> -->`.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Render all headings, labels, status words (`Confirmed`/`Confirmado`,
  `Recommended`/`Recomendado`, `Hypothesis`/`Hipótese`, `Pending`/`Pendente`),
  and prose in the project language.
- `.specsfy/mvp.json` is the single structured source of truth. `MVP.md` is the
  human-readable projection generated from it.
- Parsers and renderers always locate sections by their invariant marker
  `<!-- specsfy:mvp:<id> -->`, never by localized heading titles.
- Respect template precedence when custom templates exist:
  `.specsfy/templates/custom/MVP.md` over `.specsfy/templates/MVP.md` over
  [templates/MVP.md](templates/MVP.md).

## Workflow

1. Load `.specsfy/mvp.json` and validate its structure against
   [references/mvp-json.md](references/mvp-json.md). If `.specsfy/mvp.json`
   does not exist yet, initialize it with `schema_version: "2.0.0"` and the
   project `language`.
2. If an existing `MVP.md` is present at the project root, inspect each
   `<!-- specsfy:mvp:<id> -->` block before writing so manual narrative edits
   outside regenerated tables are preserved or reconciled into
   `.specsfy/mvp.json`.
3. Render all **37 sections** in canonical order using
   [templates/MVP.md](templates/MVP.md):
   - Preserve exact `<!-- specsfy:mvp:<id> -->` markers.
   - Keep section 10 (`<!-- specsfy:mvp:brand -->`) scoped to **Identity in
     words** with an explicit pointer to the **Brand** area (`specsfy-brand-*`).
   - Populate section 15 (`<!-- specsfy:mvp:modules -->`) with the numbered
     `MVP-NNN` feature list, **Adopted defaults** table, **Screen map**, and
     **Entity map** required by `specsfy milestones import-mvp`.
   - Populate sections 22 (`commercial`) and 23 (`economics`) with the
     **Numbers** summary (plan prices, monthly cost, break-even customers,
     scenarios).
   - Regenerate section 36 (`requirements-analysis`) from `.specsfy/mvp.json`
     (`initial_idea`, `candidate_items`, `questions`, and codebase inspection)
     preserving original user phrasing for traceability.
   - Consolidate section 37 (`requirements-specification`) strictly from
     in-scope items; mark non-applicable topics as `Not applicable to current
     MVP` / `Não se aplica ao MVP atual` and missing essential topics as
     `Pending` / `Pendente` with a specific gap.
4. Compute `document_status`:
   - Set `ready` only when all minimum MVP fields are filled (problem,
     audience, value proposition, main journey, account/tenancy model,
     onboarding, activation, subscription/billing, support, numbered v1.0 scope
     with screen and entity maps, pricing/Numbers, technology, acquisition, and
     metrics).
   - Otherwise set `preliminary` and list open items in section 34
     (`hypotheses-and-gaps`).
5. Validate the rendered `MVP.md` against
   [references/document-rules.md](references/document-rules.md): valid YAML
   frontmatter, all 37 `<!-- specsfy:mvp:<id> -->` markers present in order,
   zero duplicate markers, zero unresolved `[TODO:]` placeholders, and valid
   `MVP-NNN` feature formatting.
6. Increment `document_version` and update `updated_at` in `.specsfy/mvp.json`
   and `MVP.md` frontmatter.

## References and Templates

- Schema of `.specsfy/mvp.json`: [references/mvp-json.md](references/mvp-json.md)
- Document validation rules: [references/document-rules.md](references/document-rules.md)
- Canonical 37-section template: [templates/MVP.md](templates/MVP.md)

## Boundaries

- Do not invent facts to turn a `preliminary` document into `ready`.
- Do not modify `specs/`, `specs/milestones/`, or `.specsfy/project.json` from
  this skill; hand off to `specsfy-00-mvp` for `specsfy milestones import-mvp`.
- Do not emit legacy `<!-- mvpfy:section:* -->` markers in new documents.
