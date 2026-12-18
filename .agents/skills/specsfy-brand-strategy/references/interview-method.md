# Adaptive Brand Interview Method

Origin: Adapted from Brandfy `interview-method.md` and GOV.UK User Research
guidelines on 2026-12-10 for Specsfy 2.0.

## Principles

1. **Ask for episodes, not opinions:** Prefer "walk through the last time a
   user hesitated to buy" over "do users trust you?".
2. **Separate epistemic layers:** Store `fact`, `evidence`, `interpretation`,
   `hypothesis`, `preference`, `decision`, and `unknown` distinctly.
3. **Explore contrast:** Always ask what the brand refuses to be.
4. **Anchor promises to proof:** Connect every claim to a product mechanism,
   process, result, or verifiable record.
5. **Surface tensions:** Growth vs. exclusivity, warmth vs. authority,
   expressiveness vs. accessibility.
6. **Confirm syntheses:** Play back a concise summary at the end of each block
   and allow corrections before writing to `.specsfy/brand.json`.
7. **Minimize personal data:** Do not record unnecessary personal or
   confidential details without purpose and consent.

## Adaptive Sequence (Concrete → Abstract)

Skip any item already confirmed in `.specsfy/mvp.json`, `MVP.md`, or
`.specsfy/brand.json`:

1. Recent story, current offer, and stage of the system/company;
2. Real audience situations and current alternatives (including workarounds);
3. Promised outcome, differentiator, and available proof;
4. Personality, boundaries, and refusals;
5. Language, sensitive situations, and verbal constraints;
6. Visual impressions, existing assets, and priority channels;
7. Ownership, approver, and review cadence.

## Branching Rules

- **Existing brand:** Probe what users recognize, where inconsistency hurts,
  and what equity must be preserved.
- **New brand / pre-launch:** Mark unvalidated audience assumptions as
  `hypothesis` and focus on minimum trust signals and category clarity.
- **Regulated sector:** Surface legal and copy restrictions early.
- **No customers yet:** Never disguise founder assumptions as user research.

## Question Delivery

1. Prefer the MCP tool `questions_ask` so answers persist in
   `.specsfy/questions/` identically across all coding agents.
2. When `questions_ask` is unavailable, use the **Numbered Questions Contract**
   in the terminal: one question per round, 3+ numbered options (recommended
   first), plus `Write another answer`, `Generate other options`, and `Advance`
   (in the project language), capping at 8 questions per area.
3. Pause rather than guess if the user lacks authority or needs to verify an
   external fact; record the gap in `.specsfy/brand.json` under `unknowns`.
