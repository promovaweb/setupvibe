---
name: specsfy-brand-naming
description: Researches, creates, screens, and compares brand names with indicative trademark/domain checks, and optionally crafts and tests a brand slogan. Persists decisions and eliminated candidates in .specsfy/brand.json. Use when a project needs a brand name, wants to rename, or wants to create or review a verbal signature (slogan). Do not use for strategic positioning (specsfy-brand-strategy) or full voice guidelines (specsfy-brand-voice).
---

# Brand Naming & Slogan

## Role

Create, screen, and validate brand name candidates and optional verbal
signatures (slogans) grounded in the approved brand strategy. Record both the
selected option and eliminated candidates (with reasons) in
`.specsfy/brand.json` under `naming` so the team never repeats discarded ideas.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json`.
- **Interaction mode:** `questions`.
- Ask selection and clarification questions through the MCP tool
  `questions_ask` (persisted in `.specsfy/questions/`). If unavailable, fall
  back to the **Numbered Questions Contract** in the terminal (one question per
  round, 3+ numbered options with the recommended option first, plus `Write
  another answer`, `Generate other options`, and `Advance`, up to 8 questions).

## Sources of Truth

Read before starting:

- `.specsfy/project.json` — project language and context.
- `.specsfy/brand.json` — `strategy`, `naming` (including
  `eliminatedCandidates` and prior `indicativeChecks`), and `unknowns`.
- `.specsfy/mvp.json` / `MVP.md` (when present) — provisional name or product
  domain hints.
- [references/naming-and-slogan.md](references/naming-and-slogan.md).

## Workflow

### Part A — Naming (Skip if `brandName` Is Already Approved)

1. **Derive 3–5 Semantic Territories** from `strategy` (linking audience,
   promise, personality, and category). State what each territory communicates
   and what confusion it risks.
2. **Generate Diverse Candidates** across distinct mechanisms (existing word in
   new context, compound, evocative, pronounceable neologism, founder/origin
   reference, functional/descriptive). Never present variations of a single
   root as independent routes.
3. **Screen & Eliminate** using the nine criteria in
   [references/naming-and-slogan.md](references/naming-and-slogan.md):
   alignment, distinction, pronunciation, dictation/spelling, memorability,
   elasticity (sub-brands/regions), cultural/language meaning, digital clarity,
   and indicative protection. Record rejected candidates and reasons in
   `naming.eliminatedCandidates`.
4. **Run Indicative Availability Checks** on the top 3–5 shortlist candidates:
   - Identify actual products/services and applicable Nice Classification
     classes before searching.
   - Check exact matches, roots, phonetic equivalents, and related-activity
     conflicts in the relevant trademark registry (e.g., INPI in Brazil, USPTO,
     EUIPO) when web search is available; otherwise log the exact check to run
     in `unknowns`.
   - Check primary domains (`.com`, country TLD, `.app`/`.dev` as relevant),
     search engine collisions, and priority social handles.
   - Record date, registry, Nice classes, query, observed result, and the
     mandatory legal disclaimer in `naming.indicativeChecks`.
5. **Present Shortlist & Select** via `questions_ask` (or Numbered Questions
   Contract). Present 3–5 viable options with concept, pronunciation, trade-offs,
   and check results. A serious trademark or cultural conflict acts as a **veto**
   and cannot be offset by high scores elsewhere.

### Part B — Slogan / Verbal Signature (Optional)

1. **Assess Necessity First:** A slogan is optional. Recommend *no fixed
   slogan* (`naming.slogan.enabled = false`) when the name already carries the
   meaning or when candidates rely on clichés, superlatives, or unverifiable
   guarantees.
2. **Define the Slogan's Role:** Clarify category, condense promise, build
   memory, or anchor a specific campaign.
3. **Draft Distinct Families** in everyday language derived from `strategy` and
   `voice` (if already defined). Avoid forced rhymes, empty superlatives, and
   lines any competitor could sign.
4. **Stress-Test Candidates** against [references/naming-and-slogan.md](references/naming-and-slogan.md):
   read aloud, over the phone, beside the name, standalone, in small UI/avatar
   sizes, and across project/product languages.
5. **Record Decision:** Save `naming.slogan` (`enabled`, `primary`, `role`,
   `campaignAlternatives`, `prohibitedUses`) in `.specsfy/brand.json`.

## Guardrails

- **Not Legal Advice:** Indicative searches never guarantee that a name is free,
  registrable, or legally protected. Always state that professional trademark
  counsel and official registry examination are required before major
  investment.
- Never replace an approved `brandName` or `slogan.primary` without recording
  the previous value and rationale.
- Hand off to `specsfy-brand-voice` after confirmation.
