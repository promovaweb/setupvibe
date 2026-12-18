---
name: specsfy-brand-strategy
description: Runs brand diagnosis, MVP context import, adaptive stakeholder interview, and strategic definition (origin, purpose, mission, vision, values, principles, audiences, positioning, personality, and proof) in Specsfy 2.0. Updates .specsfy/brand.json without altering MVP.md. Use as the first specialist step of the Brand area or when repositioning an existing project brand. Do not use for naming (specsfy-brand-naming), voice guidelines (specsfy-brand-voice), or visual identity (specsfy-brand-identity).
---

# Brand Strategy, Diagnosis & Interview

## Role

Define the strategic foundation of the brand in Specsfy 2.0. Because a software
product is often the company itself, the brand strategy defines the purpose of
the system, who it serves, what alternatives it competes against, what it
promises, and what it refuses to become.

This skill unifies four responsibilities:
1. Importing confirmed context from `.specsfy/mvp.json` and `MVP.md` (read-only);
2. Diagnosing existing brand files and usages when the project already has a brand;
3. Running an adaptive interview strictly for unresolved gaps;
4. Consolidating strategy into `.specsfy/brand.json` (`strategy`, `mvpSource`,
   `governance`, `unknowns`).

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json`.
- **Interaction mode:** `questions`.
- Ask questions through the MCP tool `questions_ask` (persisted in
  `.specsfy/questions/`). If unavailable, fall back to the **Numbered Questions
  Contract** in the terminal (one question per round, 3+ numbered options with
  the recommended option first, plus `Write another answer`, `Generate other
  options`, and `Advance`, up to 8 questions per area).

## Sources of Truth

Read before asking anything:

- `.specsfy/project.json` — language and project metadata.
- `.specsfy/mvp.json` and `MVP.md` (when present) — problem, audience, offer,
  initial positioning, and provisional naming. Never edit `MVP.md`.
- `.specsfy/brand.json` — current brand state and `unknowns`.
- `.specsfy/USER-PROFILE.md` — confirmed user preferences and prior answers.
- Existing files in `brand/` or `BRAND.md` (for existing brands).
- [references/strategy-framework.md](references/strategy-framework.md) and
  [references/interview-method.md](references/interview-method.md).

## Workflow

### 1. Import MVP Context (Read-Only)

- If `.specsfy/mvp.json` or `MVP.md` exists, extract confirmed facts (product
  scope, target users, core problem, business model, provisional name) and record
  `mvpSource` in `.specsfy/brand.json`.
- Treat provisional MVP names, pricing guesses, or suggested personality traits
  as `hypothesis` until explicitly confirmed by the user.
- Present a concise summary of what came from MVP so the user never answers the
  same question twice.

### 2. Diagnose Existing Brand Assets (When Present)

- If the project already has a brand (`BRAND.md`, logos, colors, fonts, website,
  or decks), inspect the actual files—never trust filenames alone.
- Classify four types of existing equity:
  1. **Recognition to preserve** (what users already know and trust);
  2. **Inconsistency causing noise** (divergent colors, logos, or claims);
  3. **Absence blocking execution** (missing vector sources, rules, or licenses);
  4. **Constraint limiting change** (regulatory, contractual, or platform limits).
- Do not move, rename, or overwrite existing assets during diagnosis.

### 3. Adaptive Interview (Gaps Only)

- Follow [references/interview-method.md](references/interview-method.md).
- Move from concrete to abstract: recent reality and offer → audience situations
  and current alternatives → promised outcome, differentiator, and proof →
  personality and refusals → governance and approver.
- Ask one question per round, only for gaps not answered by MVP or existing
  files. Prefer real episodes over abstract opinions ("describe the last time a
  customer chose you" rather than "is quality important?").
- Separate `fact`, `evidence`, `interpretation`, `hypothesis`, `preference`,
  `decision`, and `unknown`. Never fill a gap by plausibility.
- When two answers conflict, surface the tension and ask the user to decide or
  record a hypothesis to validate.

### 4. Formulate & Stress-Test Strategy

- Follow [references/strategy-framework.md](references/strategy-framework.md) to
  build the unbroken chain:
  `audience context → need → alternatives → promise → differentiator → proof → behavior`.
- Define:
  - **Origin & Purpose:** Why the system/company exists beyond a single feature.
  - **Mission:** Present work, audience served, and verifiable benefit.
  - **Vision:** Future state with horizon and observable progress signals.
  - **Values & Principles:** Each value must include an `expectedBehavior`, an
    `incompatibleBehavior`, and a concrete `example`.
  - **Audiences:** Context, trigger situation, current alternatives (including
    doing nothing), and evidence level (`fact`, `evidence`, or `hypothesis`).
  - **Positioning:** Category, clear bounded promise, hard-to-copy
    differentiator, reasons to believe, and explicit `refusals`.
  - **Personality:** 3–5 paired traits (`trait` + `antiTrait` + `behavior`),
    e.g., direct without being blunt.
- Stress-test before approval: the strategy must concretely decide at least one
  priority offer, one partnership/request to refuse, one message to remove, and
  one visual/verbal direction that does not fit. If a phrase changes no
  decision, rewrite or cut it.

### 5. Persist & Confirm

- Write confirmed results to `.specsfy/brand.json` under `strategy`,
  `governance`, `mvpSource`, and `unknowns`.
- Ask the user to confirm the synthesis before marking `strategy.status` as
  `approved`.
- Hand off to `specsfy-brand-naming` (if name/slogan is open) or
  `specsfy-brand-voice`.

## Guardrails

- Never invent customer research, statistics, or testimonials.
- Never promote ambition into current proof: vision points forward, while
  mission and promise must be credible today.
- Never silently overwrite approved strategy statements.
