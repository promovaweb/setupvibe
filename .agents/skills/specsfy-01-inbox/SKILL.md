---
name: specsfy-01-inbox
description: "Captures an idea, need, opportunity, or free-form note into `specs/inbox/` without asking questions. Use when the user wants to store, jot down, capture, or revisit a thought later: preserves the original input verbatim, runs silent preprocessing, and creates a timestamped file. Do not use to refine the idea (use specsfy-02-backlog), manage day-to-day tasks (use specsfy-tasks), or create specs, tasks, tests, or code."
---

# Capture an Inbox Entry

Record the received text in `specs/inbox/` in the same turn, with zero questions. The Inbox is a durable pre-backlog entry point: it preserves original intent and organizes useful signals without deciding requirements or authorizing implementation.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the root confirmed in the conversation and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write the captured summary, extracted signals, and final reply in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`). Preserve the user's original input verbatim in whatever language it was written.
- **Interaction mode:** `no-questions`.
  Never ask questions or request confirmation, even if the idea is vague, contradictory, or incomplete. Gaps become `Items to review later`. Duplicates, missing context, or uncertainty never block saving.

## Done When

- A new `specs/inbox/YYYY-MM-DD-HHMMSS-<slug>.md` file exists, created via the binary (`specsfy inbox capture` / MCP `inbox_capture`).
- The original input is preserved verbatim without edits.
- The analysis separates explicit statements, inferences, and items to review.
- The reply reports only the file path, a short summary of what was processed, and optional next steps without starting them.

## Preserve and Preprocess

Perform these steps silently, in order:

1. Check for obvious credentials, tokens, private keys, or sensitive personal data. If found, do not write the file and do not ask questions: inform the user that the privacy policy requires removing the sensitive data and resending the idea.
2. Take the full input expressing the idea verbatim as the original text. Do not rewrite or fix wording.
3. Derive a short, concrete, faithful title; the slug is derived from it.
4. Classify extracted content:
   - **Statement:** explicitly stated in the original text.
   - **Inference:** plausible interpretation, always labeled as inference.
   - **To review:** gap, conflict, or decision to revisit later.
5. Extract only what is grounded in the text:
   - one-sentence summary;
   - problem or opportunity;
   - affected or benefited people;
   - expected outcome or value;
   - scope, rule, constraint, channel, or solution signals mentioned;
   - obvious risks, dependencies, and relations;
   - possible backlog, spec, or project-task directions without promoting them;
   - data signals (information the system may need to store, query, share, or delete) for future discovery.
6. When there is no basis in the text, write `Not identified in the original text.` (localized to the project language). Never invent stakeholders, priorities, deadlines, rules, solutions, or acceptance criteria.

## Create the Entry

Run once via the binary:

```bash
specsfy inbox capture \
  --input "<verbatim original text>" \
  --title "<derived title>" \
  --summary "<summary>" \
  --problem "<problem or opportunity>" \
  --people "<affected people>" \
  --value "<expected outcome or value>" \
  --signals "<extracted signals>" \
  --data "<data signals>" \
  --risks "<risks or dependencies>" \
  --directions "<possible future directions>" \
  --review "<items to review later>" \
  [--project <root>]
```

Via MCP, use `inbox_capture`. When the binary is not installed, fall back to:

```bash
node <skill-dir>/scripts/capturar_inbox.mjs \
  --input "<verbatim original text>" \
  --title "<derived title>" \
  --summary "<summary>" \
  --problem "<problem or opportunity>" \
  --people "<affected people>" \
  --value "<expected outcome or value>" \
  --signals "<extracted signals>" \
  --data "<data signals>" \
  --risks "<risks or dependencies>" \
  --directions "<possible future directions>" \
  --review "<items to review later>" \
  [--root <root>]
```

The command resolves `.specsfy/templates/custom/Inbox.md` first and falls back to `.specsfy/templates/Inbox.md`. It creates `specs/inbox/YYYY-MM-DD-HHMMSS-<slug>.md` and never overwrites existing captures. If no template exists, report the incomplete installation instead of creating a parallel template.

## Capture Lifecycle

A capture starts with `Status: Captured` in `specs/inbox/` (the active queue) while any part of the request remains unassigned. Once specs with Act I `Definition Gate: Passed` cover the entire request, `specsfy-04-validate` runs `specsfy inbox process`, moving the capture to `specs/inbox/processed/` with `Status: Processed`, the original text intact, and derived specs linked. This skill never runs `specsfy inbox process`.

## Conversation Orchestration

This skill is an intentional exception to automatic handoff: capturing is the final outcome. After saving, suggest only optional next steps:

- keep the entry in the Inbox;
- use `specsfy-02-backlog` to refine or deepen it into a testable brief;
- use `specsfy-tasks` if it is a day-to-day operational task rather than a product specification;
- use `specsfy-setup` in `data-discovery` mode if the entry signals domain data that should be recorded in `.specsfy/DATABASE.md`.

Load another skill only if the same user request explicitly orders that follow-up. In that case, after saving the capture, announce:
`Automatic transition: specsfy-01-inbox → <target> — reason: <reason> — expected outcome: <outcome>` (in the project language).

## Boundaries

- Do not search for duplicates before saving.
- Do not edit, move, or delete existing captures. Never move a capture to `specs/inbox/processed/`.
- Do not turn inferences into user statements.
- Do not create `specs/backlog/`, spec folders, project tasks, research, tests, or code.
- Do not treat an inbox capture as a normative source of behavior.
