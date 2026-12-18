---
name: specsfy-tasks
description: "Manages day-to-day project tasks stored in `.specsfy/tasks/TASK-NNNN.json` using `specsfy todo *` (MCP `todo_*`), separate from normative spec implementation tasks (`TNNN`). Use to create, list, filter, update, check off, comment on, or remove operational tasks, promote a project task into a backlog/spec (`specsfy-02-backlog` / `specsfy-03-specify`), or hand off a task to a project agent (`specsfy agents run`). Do not use to decompose spec tasks inside `spec.json`/`spec.md` (use specsfy-05-tasks) or to sync with external task trackers."
---

# Manage Project Tasks (Tasks Area)

Manage day-to-day project tasks in `.specsfy/tasks/TASK-NNNN.json`. Project tasks are intentionally separate from spec tasks (`TNNN` inside `spec.json` / `spec.md`): they track operational work, follow-ups, chores, and assignments for people (`user`) or project agents (`agent`), with priorities, due dates, checklists, comments, attachments, and optional links to specs and milestones. Everything lives locally inside the user's project with zero external tracker sync.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root if project context has not been verified in this session. Reuse the confirmed project root.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write task titles, descriptions, comments, questions, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` only when MCP is unavailable. Ask only when a required field (such as target task or ambiguity on promotion/assignment) cannot be inferred.

## Commands & MCP Tools

The CLI command group is `specsfy todo` (named to avoid colliding with `specsfy tasks` for spec tasks):

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List / filter tasks | `specsfy todo list [--status todo\|doing\|review\|done\|blocked] [--priority low\|medium\|high\|urgent] [--assignee <id>] [--assignee-kind user\|agent] [--spec <spec>] [--milestone <id>] [--query <text>]` | `todo_list` |
| Show task details | `specsfy todo show <id>` | `todo_show` |
| Create a task | `specsfy todo add --title "<title>" [--description "<text>"] [--assignee <id>] [--assignee-kind user\|agent] [--due YYYY-MM-DD] [--priority low\|medium\|high\|urgent] [--status todo\|doing\|review\|done\|blocked] [--spec <spec>] [--milestone <id>] [--checklist "<i1,i2>"]` | `todo_add` |
| Update a task | `specsfy todo update <id> [--title ...] [--description ...] [--status ...] [--priority ...] [--assignee ...] [--assignee-kind ...] [--due ...] [--spec ...] [--milestone ...]` | `todo_update` |
| Toggle checklist item | `specsfy todo check <id> <item-id> [--undone]` | `todo_check` |
| Add task comment | `specsfy todo comment <id> --text "<text>" [--author "<name>"]` | `todo_comment` |
| Remove a task | `specsfy todo remove <id>` | `todo_remove` |
| Attach file or link | `specsfy attachments add <file> --target task:<id>` / `specsfy attachments link <url> --target task:<id>` | `attachments_add`, `attachments_link` |
| Hand off to an agent | `specsfy agents list` / `specsfy agents run <agent>` | `agents_v2_list`, `agents_v2_run` |

## Workflows

### 1. Create, Organize, and Track Tasks

1. Before creating a new task, check `specsfy todo list --query "<terms>"` (`todo_list`) to avoid obvious duplicates.
2. Create or update the task via `specsfy todo add` / `specsfy todo update` (`todo_add` / `todo_update`), linking `--spec` and `--milestone` whenever applicable.
3. For "my tasks" or board views, filter by `--assignee`, `--status`, or `--priority` and present a concise summary grouped by status.
4. Confirm before running `specsfy todo remove <id>` (`todo_remove`).

### 2. Promote a Project Task into a Spec

When a project task grows into product behavior that needs formal acceptance criteria, data model changes, or UI mockups:
1. Read the full task with `specsfy todo show <id>` (`todo_show`), including checklist, comments, and linked attachments (`specsfy attachments list --target-type task --target-id <id>`).
2. Announce `Automatic transition: specsfy-tasks → specsfy-02-backlog — reason: promoting TASK-NNNN to formal specification — expected outcome: testable brief and Draft spec` (in the project language).
3. Load `specsfy-02-backlog` (or `specsfy-03-specify` when requirements are already unambiguous) carrying the task's title, description, checklist, and references as original input.
4. Once the spec ID is allocated, link it back on the task via `specsfy todo update <id> --spec <SPEC-NNNN>` (`todo_update`) and note the promotion with `specsfy todo comment <id>`.

### 3. Assign and Hand Off a Task to a Project Agent

When the user asks an agent to execute a project task:
1. Inspect available project agents with `specsfy agents list` (`agents_v2_list`).
2. Assign the task with `specsfy todo update <id> --assignee <agent> --assignee-kind agent --status doing` (`todo_update`).
3. Launch or notify the agent via `specsfy agents run <agent>` (`agents_v2_run`) or `specsfy agents chat <agent> --message "<brief with TASK-NNNN>"` (`agents_v2_chat`). Remember Specsfy 2.0 agent autonomy: agents propose structural changes via `proposals_create` unless explicitly approved.
4. Optionally post a brief update in the project chat via `specsfy chat send` (`chat_send`).

## Boundaries

- Never hand-edit `.specsfy/tasks/TASK-NNNN.json`; always use `specsfy todo *` / `todo_*`.
- Never confuse project tasks (`TASK-NNNN`) with spec implementation tasks (`TNNN` in `spec.json`/`spec.md`).
- Never invent external tracker integrations (Jira, ClickUp, Linear, GitHub Issues); Specsfy 2.0 tasks are self-contained inside the project.
- Never remove a task without explicit user confirmation.
