---
name: specsfy-milestones
description: "Manages Specsfy 2.0 milestones and their four phases (`definition`, `mockup`, `construction`, `launch`) in three modes. Mode `mvp` imports `.specsfy/mvp.json` / `MVP.md` as Milestone 1.0 (`M01`), creating backlog and Draft specs for development requirements while keeping business context in the source. Mode `roadmap` interviews post-MVP evolution via `questions_ask` and proposes subsequent milestones with goal, exit condition, and dependencies. Mode `sync` projects milestone status and phase readiness via `specsfy milestones sync` and `specsfy project show`, highlighting missing links or phase blockers. Do not use to implement code, approve gates, edit completed specs (use specsfy-update-spec), or close milestones without human confirmation."
---

# Project Milestones (2.0 Phase Governance)

Manage the project's milestones from MVP import (`M01`) through post-MVP roadmap planning and ongoing phase synchronization. In Specsfy 2.0, **one milestone is active at a time** in `.specsfy/project.json` (`milestone: { id, phase, history }`) and moves sequentially through four phases:

```text
definition → mockup → construction → launch
```

- **`definition`**: Specs for the milestone are written and validated in Act I (`Definition Gate: Passed`).
- **`mockup`**: UI specs (`hasInterface: true`) execute Act II (`mockup`) with fake data, simulated rules, role switcher, and theme. Headless specs (`hasInterface: false`) may run Act III (`plan`) **as a plan only** (no server code / Act IV delivery). Leaving `mockup` requires `specsfy mockup approve --milestone` and zero open mockup suggestions.
- **`construction`**: All milestone specs execute Act III (server plan + RED tests) and Act IV (implementation, GREEN tests, Delivery Gate).
- **`launch`**: All milestone specs are complete, release version is freely chosen (`specsfy release`), and the milestone closes with human confirmation.

Late specs arriving after `definition` go to the **next milestone**. Urgent production fixes are standalone **hotfix** specs outside the active milestone and produce a patch version.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write milestone files, questions, phase summaries, and replies in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable.

## Select Mode

| Mode | When to use | Read and follow |
| --- | --- | --- |
| `mvp` | `.specsfy/mvp.json` or `MVP.md` exists to import as `M01`, creating initial backlog and Draft specs | [references/mvp.md](references/mvp.md) |
| `roadmap` | The MVP is accepted and the user wants to plan subsequent milestones (`M02`, `M03`, ...) | [references/roadmap.md](references/roadmap.md) |
| `sync` | Audit milestone progress, spec/backlog links, and phase readiness (`definition` → `mockup` → `construction` → `launch`) | [references/sync.md](references/sync.md) |

1. Inspect `specs/milestones/`, `.specsfy/project.json` (`specsfy project show`), and `.specsfy/mvp.json` / `MVP.md` when the mode is not explicit. Without `M01.md` and with an MVP present, choose `mvp`. With `M01` accepted and evolution requested, choose `roadmap`. Otherwise choose `sync`.
2. If more than one reading is plausible, ask via `questions_ask`.
3. Modes chain naturally: `mvp` finishes with `sync`; `sync` routes missing MVP discovery to `mvp` and post-MVP planning to `roadmap`. Always read the target mode reference before switching.

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| Import MVP as `M01` | `specsfy milestones import-mvp --project <root>` | `milestones_import_mvp` |
| Import legacy `.mvpfy/` project | `specsfy mvp import-mvpfy --apply --project <root>` | `mvp_import_mvpfy` |
| Project milestone state & links | `specsfy milestones sync --project <root>` | `milestones_sync` |
| Inspect active milestone & phase | `specsfy project show --project <root>` | `project_show` |
| Advance milestone phase | `specsfy project phase <phase> --project <root>` | `project_phase` |
| List project tasks linked to milestone | `specsfy todo list --milestone <id>` | `todo_list` |
| Announce milestone update in chat | `specsfy chat send <channel> --text "<update>"` | `chat_send` |

Fallback when the binary is not installed: `node .agents/skills/specsfy-milestones/scripts/importar_mvp.mjs --root <root>` for MVP import.

## Boundaries

- Never invent goals, exit conditions, out-of-scope items, or spec links for a milestone.
- Never overwrite `M01` or alter an accepted MVP without explicit confirmation.
- Never advance a milestone phase out of order or bypass failing phase conditions without explicit user instruction and recorded reason.
- Never hand-edit `.specsfy/project.json` or `spec.json`; always use `specsfy` commands/MCP tools.
- Never implement code, execute spec tasks, or close a milestone without human confirmation.
