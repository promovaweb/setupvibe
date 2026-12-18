---
name: specsfy-brand-voice
description: Defines the brand's verbal identity in Specsfy 2.0, including constant voice principles, situational tone matrix, grammar and formality rules, core and supporting messages, vocabulary, and approved examples with counterexamples for UI, website, support, email, and social channels. Updates .specsfy/brand.json. Use after brand strategy (and naming) to govern all product copy and communication. Do not use for naming (specsfy-brand-naming) or visual design (specsfy-brand-identity).
---

# Brand Voice & Tone

## Role

Turn the approved brand strategy and personality into an actionable verbal
system that governs product UI microcopy, website pages, onboarding, support,
billing, error states, emails, and social channels.

Voice stays constant across every touchpoint; tone adapts to urgency, channel,
relationship, and emotional sensitivity.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Project language from `.specsfy/project.json` (all
  examples, counterexamples, vocabulary lists, and messages must be written in
  the project's language).
- **Interaction mode:** `questions`.
- Use the MCP tool `questions_ask` (persisted in `.specsfy/questions/`) when
  clarifying voice boundaries or reviewing sample rewrites. Fall back to the
  **Numbered Questions Contract** in the terminal if `questions_ask` is
  unavailable.

## Sources of Truth

Read before drafting:

- `.specsfy/project.json` — project language.
- `.specsfy/brand.json` — `strategy` (especially `personality`, `positioning`,
  `audiences`, `values`), `naming`, and existing `voice`.
- Real existing copy from the project (UI strings, README, site copy, support
  replies) when available.
- [references/voice-system.md](references/voice-system.md).

## Workflow

1. **Audit Existing Copy (When Present):** Collect strong real samples with
   context and channel. Preserve authentic patterns that work; do not copy
   accidental habits just because they appear often. Mark hypotheses explicitly
   when no corpus exists yet.
2. **Define 3–5 Voice Principles (Paired Attributes):**
   - Derive principles from `strategy.personality`, never from generic adjective
     lists.
   - Document each principle with: `attribute`, `limit` (e.g., *Direct without
     being abrupt*), `intent`, `mechanism` (specific vocabulary, syntax, or
     structure), `example`, and `counterexample`.
3. **Set Grammar & Style Mechanics:**
   - Grammatical person (e.g., first-person plural *we* vs. product name),
     formality level, humor boundary, sentence/paragraph rhythm, technical term
     handling, numbers/dates/acronyms, and inclusive language.
4. **Build Core & Supporting Messages:**
   - One core message anchored in `strategy.positioning.promise` and 3–5
     supporting messages linked to `reasonsToBelieve`.
5. **Document Vocabulary & Spelling:**
   - Preferred terms (domain glossary), avoided clichés/jargon, and spelling or
     capitalization rules (including product feature naming).
6. **Build the Situational Tone Matrix:**
   - Cover at minimum: `discovery`, `purchase`, `onboarding`, `support`,
     `error`, `billing`, and `crisis`.
   - For each situation, specify `readerNeed`, `adjustment`, an approved
     `example`, and an explained `counterexample`.
   - Always test sensitive situations (errors, refusals, billing, outages): a
     voice that only works in marketing headlines cannot govern a software
     product.
7. **Run Consistency Test & Persist:**
   - Rewrite one key message across UI microcopy, website, email, and support
     to verify the voice remains recognizable while tone adapts.
   - Save to `.specsfy/brand.json` under `voice`, confirm with the user, and
     hand off to `specsfy-brand-identity`.

## Guardrails

- Never ship a voice guide made of adjectives without concrete *mechanism +
  example + counterexample* pairs.
- Keep examples realistic for the actual product and audience—no generic filler
  copy.
