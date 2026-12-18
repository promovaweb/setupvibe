# Progress Calculation Contract

Origin: Adapted from MVPfy `mvpfy-progress/references/progress-contract.md`
(2026-12-10) for Specsfy 2.0 (`.specsfy/mvp.json` + 37 `specsfy:mvp:*`
sections).

## Reading Order

1. `.specsfy/project.json` (detect `language` and current `milestone.phase`).
2. `.specsfy/mvp.json` (canonical structured state).
3. `MVP.md` (rendered document, checked for drift).

## Area Mapping

| Area | Section IDs (`<!-- specsfy:mvp:<id> -->`) |
| --- | --- |
| Problem | `company-context`, `problem`, `proof-and-hypotheses` |
| Audience | `audience`, `buying-roles`, `personas` |
| Product | `value-and-positioning`, `brand`, `main-journey`, `scope`, `modules`, `permissions`, `out-of-mvp` |
| SaaS | `saas-business`, `account-model`, `onboarding`, `subscription`, `support-retention`, `manual-processes` |
| Market & Pricing | `market`, `commercial`, `economics` |
| Technology | `technology`, `infrastructure`, `ai` |
| Marketing & Launch | `website`, `marketing`, `sales` |
| Validation & Specs | `metrics`, `threats-and-validation`, `execution`, `confirmed-choices`, `hypotheses-and-gaps`, `sources`, `requirements-analysis`, `requirements-specification` |

## Scoring Rules

- Each section scores:
  - `100` when status is `confirmed` or `not_applicable`;
  - `60` when status is `recommended` or `hypothesis` (filled, awaiting user
    confirmation or validation);
  - `0` when status is `pending` or missing.
- Each area's percentage is the arithmetic mean of its sections.
- Overall MVP percentage is the arithmetic mean of all areas (rounded to an
  integer).

## Output Shape (Localized to Project Language)

Example (`en`):

```text
MVP Progress: 58%

Completed: Problem, Audience, Product
In progress: SaaS (multitenant_shared), Market & Pricing (Numbers estimated)
Pending: Technology, Marketing & Launch
Next gap: Confirm server stack (Laravel PHP, Go, or Rust) and initial hosting cost.
```

Example (`pt-BR`):

```text
Progresso do MVP: 58%

Concluído: Problema, Público, Produto
Em andamento: SaaS (multitenante compartilhado), Mercado e Preço (Números estimados)
Pendente: Tecnologia, Marketing e Lançamento
Próximo ponto: Confirmar a stack de servidor (Laravel PHP, Go ou Rust) e o custo mensal inicial.
```
