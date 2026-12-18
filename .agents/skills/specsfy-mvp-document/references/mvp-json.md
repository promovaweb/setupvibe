# Schema of `.specsfy/mvp.json`

Origin: Designed for Specsfy 2.0 (2026-12-10), superseding MVPfy's
`.mvpfy/state.json` + `.mvpfy/answers.jsonl` with a single versioned JSON
source of truth inside `.specsfy/`.

## Purpose

`.specsfy/mvp.json` is the canonical structured record of the project's MVP.
The Specsfy web panel, TUI, CLI (`specsfy milestones import-mvp`), and all
`specsfy-mvp-*` skills read and write this file. `MVP.md` at the project root
is generated from it with stable `<!-- specsfy:mvp:<id> -->` markers.

## Top-Level Structure

```json
{
  "schema_version": "2.0.0",
  "project_id": "uuid-or-slug",
  "project_name": "Agenda Clara",
  "language": "pt-BR",
  "mode": "interview",
  "document_status": "preliminary",
  "interview_status": "in_progress",
  "document_version": 1,
  "created_at": "2026-12-10T12:00:00Z",
  "updated_at": "2026-12-10T12:30:00Z",
  "interview": {
    "stage": "initial_idea",
    "closed_question_count": 0,
    "max_closed_questions": 8,
    "stage_question_counts": {
      "problem": 0,
      "audience": 0,
      "product": 0,
      "saas": 0,
      "market": 0,
      "pricing": 0,
      "technology": 0,
      "marketing": 0
    },
    "initial_idea": null,
    "initial_idea_parts": [],
    "candidate_items": [],
    "question_refs": []
  },
  "tenancy": {
    "status": "pending",
    "model": null,
    "tenant_unit": null,
    "owner_role": null,
    "membership_model": null,
    "cross_tenant_membership": null,
    "isolation_strategy": null,
    "database_strategy": null,
    "provisioning": null
  },
  "numbers": {
    "status": "pending",
    "currency": "BRL",
    "plans": [],
    "monthly_cost_fixed": null,
    "monthly_cost_variable_per_customer": null,
    "monthly_cost_total_base": null,
    "break_even_customers": null,
    "scenarios": {
      "lean": null,
      "base": null,
      "growth": null
    }
  },
  "technology_stack": {
    "server": null,
    "frontend": "inertia-react-tailwind4",
    "ui_libraries": ["shadcn-ui", "reui", "kokonut-ui"],
    "provenance": "recommended"
  },
  "features": [],
  "adopted_defaults": [],
  "screens": [],
  "entities": [],
  "existing_code": {
    "status": "empty",
    "analyzed_at": null,
    "summary": null
  },
  "sections": {}
}
```

## Field Definitions

### Metadata

| Field | Type | Values / Notes |
| --- | --- | --- |
| `schema_version` | string | SemVer of the JSON contract (`"2.0.0"`). |
| `project_id` | string | Stable identifier matching `.specsfy/project.json`. |
| `project_name` | string | Working or confirmed product name. |
| `language` | string | `"pt-BR"` or `"en"`, synced from `.specsfy/project.json`. |
| `mode` | string | `"interview"`, `"code"`, or `"skipped"`. |
| `document_status` | string | `"preliminary"` or `"ready"`. |
| `interview_status` | string | `"not_started"`, `"in_progress"`, `"finalization"`, `"completed"`. |
| `document_version` | integer | Monotonically incremented each time `MVP.md` is rendered. |
| `created_at` / `updated_at` | string | ISO-8601 UTC timestamps. |

### `interview`

- `stage`: current interview stage (`initial_idea`, `tenancy`, `problem`,
  `audience`, `product`, `saas`, `market`, `pricing`, `technology`,
  `marketing`, `finalization`).
- `closed_question_count` / `max_closed_questions`: enforces the global cap of
  8 closed questions.
- `initial_idea` / `initial_idea_parts`: original free-text idea preserved for
  section 36 traceability.
- `candidate_items`: array of `{ id, label, category, decision }` where
  `decision` is `"pending"`, `"mvp"`, `"later"`, or `"out"`.
- `question_refs`: array of question IDs persisted in `.specsfy/questions/` via
  the MCP `questions_ask` tool (or terminal fallback records).

### `tenancy`

- `status`: `"pending"`, `"confirmed"`, `"recommended"`.
- `model`: `"multitenant_shared"`, `"dedicated_instance"`, `"single_tenant"`,
  `"open_comparison"`, or `null`.
- `tenant_unit`, `owner_role`, `membership_model`, `cross_tenant_membership`,
  `isolation_strategy`, `database_strategy`, `provisioning`: strings or `null`.

### `numbers`

Structured summary backing the **Numbers** (`Números`) view of the MVP panel
and sections 22–23 of `MVP.md`:

- `currency`: ISO 4217 code (`"BRL"`, `"USD"`, etc.).
- `plans`: array of `{ name, price_monthly, price_annual, billing_unit, limits, provenance }`.
- `monthly_cost_fixed`: number or `null`.
- `monthly_cost_variable_per_customer`: number or `null`.
- `monthly_cost_total_base`: number or `null`.
- `break_even_customers`: integer or `null`.
- `scenarios`: `{ lean, base, growth }`, each `{ customers, arpa, mrr, monthly_cost, net_result, churn_rate, provenance }`.

### `technology_stack`

- `server`: `"laravel-php"`, `"laravel-go"`, `"laravel-rust"`, or `"other"`.
- `frontend`: `"inertia-react-tailwind4"` (or detected existing frontend).
- `ui_libraries`: free React + Tailwind libraries with recorded provenance
  (default `["shadcn-ui", "reui", "kokonut-ui"]`).

### `features` (drives `specsfy milestones import-mvp`)

Array of numbered features:

```json
{
  "id": "MVP-001",
  "title": "Clinic account",
  "outcome": "The owner creates a clinic account with email and password and confirms their email.",
  "status": "planned",
  "kind": "software",
  "class": "essential",
  "roles": ["owner"],
  "sources": [],
  "provenance": "confirmed"
}
```

- `status`: `"planned"`, `"partial"`, or `"existing"`.
- `kind`: `"software"` or `"business"` (`[business]` / `[negócio]`).
- `class`: `"essential"` or `"operational"`.

### `adopted_defaults`, `screens`, and `entities`

- `adopted_defaults`: array of `{ topic, default_value, reason, status }` where
  `status` is `"adopted"`, `"swapped"`, or `"found_in_code"`.
- `screens`: array of `{ name, route, roles, features, states, ui_components }`.
- `entities`: array of `{ name, fields, relations, states }`.

### `sections` (all 37 canonical sections)

Map keyed by the 37 canonical section IDs (matching `<!-- specsfy:mvp:<id> -->`
in `MVP.md`). Each entry follows:

```json
{
  "status": "confirmed | recommended | hypothesis | pending | not_applicable",
  "updated_at": "2026-12-10T12:30:00Z",
  "provenance": "confirmed | recommended | hypothesis | pending",
  "data": {},
  "narrative": "Localized summary text rendered into MVP.md"
}
```

## Canonical 37 Section IDs

1. `executive-summary`
2. `company-context`
3. `saas-business`
4. `problem`
5. `proof-and-hypotheses`
6. `audience`
7. `buying-roles`
8. `personas`
9. `value-and-positioning`
10. `brand` (Identity in words — points to Brand area `specsfy-brand-*`)
11. `main-journey`
12. `account-model`
13. `onboarding`
14. `scope`
15. `modules` (includes numbered `MVP-NNN` features, adopted defaults, screen
    map, and entity map)
16. `permissions`
17. `subscription`
18. `support-retention`
19. `manual-processes`
20. `out-of-mvp`
21. `market`
22. `commercial`
23. `economics`
24. `technology`
25. `infrastructure`
26. `ai`
27. `website`
28. `marketing`
29. `sales`
30. `metrics`
31. `threats-and-validation`
32. `execution`
33. `confirmed-choices`
34. `hypotheses-and-gaps`
35. `sources`
36. `requirements-analysis`
37. `requirements-specification`
