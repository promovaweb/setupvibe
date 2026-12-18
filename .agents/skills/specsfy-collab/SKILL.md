---
name: specsfy-collab
description: "Manages Specsfy 2.0 project collaboration artifacts stored inside the repository (`.specsfy/`): spec and target comments (`specsfy comments *`), project chat channels (`specsfy chat *`), file/image/link attachments with automatic Git LFS above 5 MB (`specsfy attachments *`), structured agent-to-human questions (`specsfy questions *`), and project member roles (`specsfy members *`). Use when reading or posting in project chat, replying to or resolving comments, managing attachments, asking/answering structured questions, or checking project participants. Never exposes global user passwords from `~/.specsfy/users.json`."
---

# Project Collaboration (Comments, Chat, Attachments & Questions)

Operate all project-scoped collaboration channels inside `.specsfy/`:
- **Project chat channels:** `.specsfy/chat/<channel>.json` (people and agents exchange messages with `@mentions`, attachments, and threaded `replyTo`).
- **Comments & discussions:** anchored spec comments (`spec.json` / `.specsfy/comments/`) and general target discussions (`.specsfy/discussions/` on `spec`, `task`, `screen`, `doc`, `brand`, `mvp`, `milestone`).
- **Attachments & references:** `.specsfy/attachments/<id>/` indexed in `.specsfy/attachments.json` with SHA-256 checksums and automatic Git LFS rules in `.gitattributes` for files > 5 MB.
- **Agent questions:** `.specsfy/questions/<id>.json` — uniform structured question protocol across Claude Code, Codex, Antigravity, and OpenCode.
- **Project members:** `.specsfy/members.json` (`owner`, `manager`, `member`, `guest`).

## Mandatory Preparation

Verify the project root via `specsfy-setup` when not already confirmed in the session.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write chat messages, comment replies, questions, attachment descriptions, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Use `specsfy questions ask` (`questions_ask`) directly whenever structured input from a person is needed.

## Commands & MCP Tools

### Project Chat (`.specsfy/chat/`)

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List channels | `specsfy chat channels` | `chat_channels` |
| Create channel | `specsfy chat create <channel> [--topic "<text>"]` | `chat_create` |
| Read messages | `specsfy chat read <channel> [--limit <n>] [--since <iso>]` | `chat_read` |
| Post a message | `specsfy chat send <channel> --text "<text>" [--author-kind user\|agent] [--author <id>] [--author-name "<name>"] [--mention <list>] [--attachment <list>] [--reply-to <id>]` | `chat_send` |

### Comments (`.specsfy/comments/` & `spec.json`)

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List comments | `specsfy comments list [<spec>] [--status open\|planned\|applied\|dismissed]` | `comments_list` |
| Show one comment | `specsfy comments show <id>` | `comments_show` |
| Add a comment | `specsfy comments add <spec> --text "<text>" [...]` | `comments_add` |
| Reply to a comment | `specsfy comments reply <id> --text "<text>"` | `comments_reply` |
| Resolve or dismiss | `specsfy comments set <id> --status <state> --resolution "<text>"` | `comments_set` |

### Attachments & Links (`.specsfy/attachments/`)

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List attachments | `specsfy attachments list [--kind file\|link\|image] [--target-type <type>] [--target-id <id>]` | `attachments_list` |
| Show attachment | `specsfy attachments show <id>` | `attachments_show` |
| Add local file/image | `specsfy attachments add <file> [--name "<name>"] [--kind file\|image] [--target <type:id>] [--description "<text>"] [--author "<name>"]` | `attachments_add` |
| Add external link | `specsfy attachments link <url> [--name "<name>"] [--target <type:id>] [--description "<text>"] [--author "<name>"]` | `attachments_link` |
| Link existing attachment | `specsfy attachments attach <id> <type:id>` | `attachments_attach` |
| Remove attachment | `specsfy attachments remove <id>` (confirm first) | `attachments_remove` |

### Structured Questions (`.specsfy/questions/`)

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| Ask a person | `specsfy questions ask --text "<question>" [--option "<label>"] [--multi] [--free-text] [--spec <spec>] [--agent <name>] [--skill <name>]` | `questions_ask` |
| List questions | `specsfy questions list [--status open\|answered\|cancelled] [--spec <spec>] [--agent <name>]` | `questions_list` |
| Show one question | `specsfy questions show <id>` | `questions_show` |
| Record an answer | `specsfy questions answer <id> [--select <numbers>] [--text "<answer>"] [--author "<name>"]` | `questions_answer` |
| Cancel a question | `specsfy questions cancel <id> [--reason "<text>"]` | `questions_cancel` |
| Wait for answer | `specsfy questions wait <id> [--timeout <ms>] [--interval <ms>]` | `questions_wait` |

### Project Members (`.specsfy/members.json`)

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List / inspect members | `specsfy members list [--role owner\|manager\|member\|guest]` / `specsfy members show <user>` | `members_list`, `members_show` |
| Manage membership | `specsfy members add <user> [--role <role>]`, `specsfy members role <user> <role>`, `specsfy members remove <user>` | `members_add`, `members_role`, `members_remove` |

## Workflows

- **Asking people clearly:** Always provide concise context, 3+ numbered options with the recommended choice first when applicable, and `--spec` / `--skill` provenance so the question appears cleanly in the panel's Attention Inbox.
- **Closing comments with evidence:** Never dismiss or mark a comment `applied` silently; always include a concrete `--resolution`. If a spec comment requests a requirement change, route it through `specsfy-mockup-review` or `specsfy-update-spec`.
- **Attaching references:** Prefer `specsfy attachments add` for local design references, screenshots, or documents so SHA-256 and Git LFS (> 5 MB) are handled automatically, and link them to targets (`spec:0001`, `task:TASK-0001`, `screen:<id>`).
- **Keeping chat focused:** Use dedicated channels (e.g., `general`, `design`, `backend`) and `--reply-to` for threads; identify agent posts with `--author-kind agent --author <agent>`.

## Boundaries

- Never hand-edit `.specsfy/chat/*.json`, `.specsfy/attachments.json`, `.specsfy/questions/*.json`, `.specsfy/members.json`, or `spec.json`.
- Never read or expose `~/.specsfy/users.json` password hashes or secrets.
- Never remove attachments, cancel open questions belonging to another agent, or remove project members without explicit user confirmation.
