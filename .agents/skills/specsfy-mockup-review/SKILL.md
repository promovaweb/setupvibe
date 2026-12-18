---
name: specsfy-mockup-review
description: "Processes human feedback on Act II mockups and specifications in three modes. Mode `triage` reads open mockup bar suggestions and spec comments, groups them by screen and spec, answers questions, and converts requested changes into review tasks `R`. Mode `apply` executes `R` tasks on specs and Inertia React + Tailwind 4 mockup screens with status/time tracked and closes each item with a resolution. Mode `approve` verifies zero open suggestions, valid theme/visual review, and approved Storybook components, then records milestone mockup approval (`specsfy mockup approve --milestone`) to unlock milestone phase `construction`. Do not use to invent screens outside a spec, write server code during `mockup`, or approve without human sign-off."
---

# Mockup & Spec Review (Act II Gate)

During milestone phase `mockup` (Act II), people review the interactive mockup and specifications in the Specsfy panel. Feedback arrives through two channels: the mockup preview bar (stored in `feedback.json`) and anchored spec/target comments (`spec.json` / `.specsfy/discussions/`). Both turn into review tasks `R` inside the spec. This skill triages, applies, and closes every item until the milestone mockup is ready for human approval.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write triage summaries, comment replies, resolutions, questions, and approval checks in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable.

## Select Mode

| Mode | When to use | Read and follow |
| --- | --- | --- |
| `triage` | Open mockup suggestions or open spec comments exist | [references/triagem.md](references/triagem.md) |
| `apply` | Open or `planned` review tasks `R` exist | [references/aplicacao.md](references/aplicacao.md) |
| `approve` | Human review is finished and the user wants to freeze the milestone contract and unlock `construction` | [references/aprovacao.md](references/aprovacao.md) |

When the mode is not explicit, run `specsfy feedback list --status open` and `specsfy comments list --status open`: with open items choose `triage`; without open items but with pending `R` tasks choose `apply`; with neither choose `approve`.

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List suggestions | `specsfy feedback list [<spec>] [--status <state>] [--route <route>]` | `feedback_list` |
| Show one suggestion | `specsfy feedback show <id>` | `feedback_show` |
| Record a markup item | `specsfy feedback add --route <route> --text <text> [--verdict approved\|rejected\|review] [--kind <kind>] [--viewport <vp>] [--variant <var>]` | `feedback_add` |
| Update suggestion state | `specsfy feedback set <id> --status <state> --resolution <text>` | `feedback_set` |
| List spec comments | `specsfy comments list [<spec>] [--status <state>]` | `comments_list` |
| Reply to a comment | `specsfy comments reply <id> --text <text>` | `comments_reply` |
| Update comment state | `specsfy comments set <id> --status <state> --resolution <text>` | `comments_set` |
| Update `R` task status | `specsfy tasks status <spec> <R> <status> [--flag <text>] [--dismiss <reason>]` | `tasks_status` |
| Resolve `R` task owner | `specsfy agents resolve <spec> <R>` | `agents_resolve` |
| Inspect mockup routes | `specsfy mockup routes [<spec>]`, `specsfy mockup check` | `mockup_routes`, `mockup_check` |
| Run visual/theme gates | `specsfy gate mockup <spec>`, `specsfy gate storybook <spec>`, `specsfy theme check` | `gate_mockup`, `gate_storybook`, `theme_check` |
| Manage Storybook | `specsfy storybook scan`, `specsfy storybook approve <component>` | `storybook_scan`, `storybook_approve` |
| Approve milestone mockup | `specsfy mockup approve --milestone --by <name> [--note <text>]` | `mockup_approve` |
| Advance milestone phase | `specsfy project phase construction` | `project_phase` |
| Notify team in chat | `specsfy chat send <channel> --text "<update>"` | `chat_send` |

States for suggestions and comments: `open`, `planned`, `applied`, `dismissed` (`detached` when the anchored excerpt disappeared). Accepted viewports: `full-hd`, `notebook`, `tablet`, `foldable-open`, `foldable-closed`, `phone`. Calling `feedback_set <id> --status planned` creates the `R` task in `open` state; `apply` opens it with `tasks_status <spec> <R> in_progress`.

## Markup Verdicts

| `verdict` | Initial state | `R` task | Meaning |
| --- | --- | --- | --- |
| `approved` | `applied` | no | Element accepted; do not alter it when applying another suggestion on the same screen without warning. |
| `rejected` | `open` | yes | Element must be redone; text explains why. |
| `review` | `open` | yes | Element needs adjustment; text explains what. |

Items without `verdict` default to `review`. When an active `specsfy-06-implement` session receives a `rejected`/`review` notification from the panel, it hands off to this skill in `apply` mode and resumes once resolved.

## Milestone Approval (`approve` mode)

Before running `specsfy mockup approve --milestone --by <name>`:
1. Confirm zero `open` or `planned` suggestions and comments across all specs in the active milestone.
2. Confirm `specsfy mockup check`, `specsfy theme check`, `specsfy gate mockup <spec>`, and `specsfy gate storybook <spec>` pass for every UI spec in the milestone.
3. Confirm visual review via `specsfy-design-review` (using the project's theme and free React + Tailwind 4 components: shadcn/ui, ReUI, Kokonut UI, etc.).
4. Present the checklist to the user and obtain explicit human confirmation (via `questions_ask` or direct reply). Never approve on the user's behalf.
5. Record approval with `specsfy mockup approve --milestone --by <name>` and advance the milestone phase via `specsfy project phase construction`, which freezes the Act I/II contract and unlocks Act III/IV server construction.

## Boundaries

- Mockup approval belongs strictly to a human. Never self-approve.
- Every dismissed suggestion or comment requires a concrete reason in `--resolution`.
- Any change affecting business rules (`BR-NNN`), data model, or API contracts must update `spec.json` via `specsfy-update-spec` before updating the mockup screen.
- Never create or execute Act IV server tasks during milestone phase `mockup`.
- Never hand-edit `feedback.json`, `spec.json`, or generated contract sections.
