# Problem Investigation Map

Origin: Adapted from MVPfy `mvpfy-problem/references/problem-map.md` (2026-12-10)
for Specsfy 2.0 (`.specsfy/mvp.json` and bilingual output).

## Core Fields

| Field (`mvp.json`) | Plain question to answer |
| --- | --- |
| `situation` | When and in what context does the problem happen? |
| `actor` | Who directly experiences the pain? |
| `job` | What task or outcome is that person trying to complete? |
| `friction` | What blocks or slows down the result? |
| `consequence` | What time, money, quality, or opportunity is lost? |
| `workaround` | How do they solve or work around it today? |
| `workaround_limit` | Why does the current workaround fail or stop scaling? |
| `evidence` | What quote, number, or direct observation supports this? |
| `primary_hypothesis` | What must the MVP prove in real usage? |

## Canonical Statement Formula

Compose the problem statement in the project language (`pt-BR` or `en`):

- **en:** "For [actor], who needs to [job], the problem is [friction], causing
  [consequence]. Today they use [workaround], which fails because
  [workaround_limit]. The MVP must validate [primary_hypothesis]."
- **pt-BR:** "Para [actor], que precisa [job], o problema é [friction],
  causando [consequence]. Hoje usa [workaround], que falha por
  [workaround_limit]. O MVP precisa verificar [primary_hypothesis]."

## Provenance Rules

- `confirmed`: stated directly by the user or backed by project evidence.
- `recommended`: proposed by the agent when the user delegates or skips.
- `hypothesis`: assumption that still requires real-world validation.
- `pending`: essential gap still open.
