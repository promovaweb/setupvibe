# Brand Voice & Tone System

Origin: Adapted from Brandfy `voice-system.md` on 2026-12-10 for Specsfy 2.0.

## Voice vs. Tone

- **Voice** is constant: it reflects the brand's character and stays recognizable
  whether the user is reading a landing page, a validation error, or an invoice.
- **Tone** is situational: it adjusts emotional register, pacing, and level of
  detail to match what the reader needs in that moment.

## Principle Architecture

Every voice principle recorded in `.specsfy/brand.json` (`voice.principles[]`)
must fill all six fields:

| Field | What to specify |
| --- | --- |
| `attribute` | Core trait derived from strategy (e.g., Clear). |
| `limit` | Excess or caricature to avoid (e.g., without oversimplifying). |
| `intent` | Effect the language aims to create for the reader. |
| `mechanism` | Concrete syntax, vocabulary, or structural rule (e.g., name owner, next step, and deadline). |
| `example` | Real-world sentence demonstrating the principle. |
| `counterexample` | Off-brand sentence with a brief note explaining why it fails. |

## Required Situational Tone Matrix

| Situation | Reader Need | Expected Tone Adjustment |
| --- | --- | --- |
| `discovery` | Understand category and value quickly | More context, concrete examples, zero hype |
| `purchase` | Compare risk, price, and outcome | Precision, transparent limits, verifiable proof |
| `onboarding` | Complete the first action smoothly | Step-by-step clarity, encouraging without fluff |
| `support` | Unblock a real problem | Listening, objectivity, clear ownership |
| `error` | Understand impact and how to recover | Plain explanation, zero blame, concrete recovery step |
| `billing` | Know obligation, amount, and deadline | Firm, respectful, transparent, never shaming |
| `crisis` | Receive verified facts fast | Calm sobriety, confirmed facts only, next update time |

## Consistency & Handoff Test

Write the same core update for four surfaces: in-app UI banner, website copy,
transactional email, and support reply. Form and length should adapt; the
relationship with the reader, principles, and promise must remain unmistakable.
If a writer needs insider knowledge of the founders to apply the guide, add
clearer mechanisms and counterexamples.
