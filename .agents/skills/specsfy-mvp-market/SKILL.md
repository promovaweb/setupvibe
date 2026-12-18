---
name: specsfy-mvp-market
description: Researches direct competitors, indirect alternatives, manual workarounds, and observable market pricing to anchor MVP positioning and commercial model. Use during the MVP phase or when refining section 21 of .specsfy/mvp.json and MVP.md. Do not use to build financial projections or unit economics (specsfy-mvp-pricing) or GTM channel plans (specsfy-mvp-marketing).
---

# Specsfy MVP: Market

Map direct competitors, indirect solutions, and manual alternatives so
positioning, scope, and pricing rest on real market references rather than
guesses.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, table entries, and summaries in the project
  language.
- Read `.specsfy/mvp.json`, `.specsfy/USER-PROFILE.md`, and `PROJECT.md` first.
- Persist updates to `.specsfy/mvp.json` under `sections.market` and
  `sections.sources` (recording URL, access date, currency, billing cycle, and
  limits). Delegate Markdown rendering to `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview unless the user requests deeper competitor research.

## Workflow

1. Run external research only when the user supplies a URL, names competitors,
   or explicitly asks for current market references. Prioritize official
   product, plans, and pricing pages.
2. Separate references into three categories:
   - `direct`: solves the same problem for the same segment;
   - `indirect`: solves part of the job with a broader or adjacent tool;
   - `manual`: spreadsheets, chats, paper, phone calls, or agencies.
3. For every consulted reference, record source URL, observation date, currency,
   billing periodicity (monthly/annual), tier limits, and whether pricing is
   public or "contact sales". Never invent missing prices.
4. When no clear software competitor exists, estimate the cost of the current
   manual workaround using hours spent, tools paid for, headcount, and error
   losses reported by the user (tagged as `hypothesis` or `confirmed`).
5. Summarize concrete implications for positioning, v1.0 scope, and pricing,
   separating verified facts from inferences, and return to `specsfy-00-mvp`.

## Reference

Read [references/market-research.md](references/market-research.md) for the
comparison table structure and source-citation rules.

## Boundaries

- Do not fabricate competitor prices, limits, or feature claims.
- Do not compute MRR, monthly operating cost, or break-even customer counts
  here; hand those to `specsfy-mvp-pricing`.
