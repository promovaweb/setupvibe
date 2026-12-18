# Specsfy 2.0 Agent Contract

Complete specification of a project agent under `.specsfy/agents/<name>/` in Specsfy 2.0.

## 1. Directory Layout

```text
.specsfy/agents/
  _schema.json                  # Project-wide profile schema (standard + custom fields)
  settings.json                 # Global proactive runtime controls (concurrency, pause, window)
  <name>/
    profile.json                # Structured source of truth (specsfy.agent-profile/1)
    SOUL.md                     # Rendered automatically from profile.json (Hermes-compatible)
    config.yaml                 # Runtime (herdr-core, coding agent, model, effort), git flags, MCP, permissions, events
    mcp.json                    # MCP server definitions (includes specsfy stdio server)
    cron/
      jobs.json                 # Scheduled proactive checklist routines
    distribution.yaml           # Hermes export manifest
    memory/
      README.md                 # Memory structure guide
      project.md                # Durable project facts
      user.md                   # User preferences and working agreements
      log/YYYY-MM-DD.md         # Daily execution and conversation logs
    conversations/
      <id>.json                 # Persisted chat sessions (specsfy.agent-conversation/1)
```

Note on `skills/`: new agents do not create per-agent `skills/` folders. Instead, each agent enables skills already installed in the project under `.agents/skills/` (such as `specsfy-*`, `specsfy-specialist-*`, and `designfy*`) via `profile.json` (`skills.enabled: string[]`). Legacy kit agents may still contain a `skills/` folder from earlier versions; preserve it without adding new per-agent skills.

Naming rules for `<name>`:
- Regex: `^[a-z0-9][a-z0-9_-]{0,47}$` (lowercase, no accents, 1 to 48 chars).
- Reserved names rejected by the binary: `settings`, `_shared`.

## 2. `profile.json` Field by Field

Schema ID: `"specsfy.agent-profile/1"`, `schemaVersion: 1`.

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `schema` | string | Yes | Always `"specsfy.agent-profile/1"`. |
| `schemaVersion` | number | Yes | Always `1`. |
| `identity.displayName` | string | Yes | Human-readable name rendered in `# <displayName>`. |
| `identity.title` | string | No | Subtitle rendered after the display name in the header. |
| `identity.role` | string | No | Role label for the agent. |
| `identity.area` | string | Yes | One of: `projeto`, `mvp`, `marca`, `interface`, `sistema`, `codigo`, `testes`, `docs`, `operacao`, `tarefas`, `agentes`, `geral`. |
| `identity.shortDescription` | string | No | One-sentence summary; kept in sync with `distribution.yaml` on save. |
| `identity.language` | string | Yes | Output language code (e.g., `pt-BR`, `en`, or `{{PROJECT_LANGUAGE}}` in kit templates). |
| `identity.runtimeNote` | string | No | Optional paragraph noting runtime execution (`herdr-core`, MCP server, profile directory). |
| `mission` | string (Markdown) | Yes | Core objective of the agent in the project. |
| `responsibilities` | `string[]` | No | Bullet list of direct deliverables and reviews owned by the agent. |
| `sourcing` | `string[]` | No | Output language rules and exact files, specs, or tools the agent must cite. |
| `rules` | `AgentProfileRule[]` | No | List of `{ id, severity: "always" \| "never", title?, text }`. |
| `communication.whereToReply` | `string[]` | No | Where and how the agent posts replies (`agents_reply`, project chat, threads). |
| `communication.whenToAsk` | `string[]` | No | When to ask the user via `.specsfy/questions/` (`questions_ask`). |
| `memory` | `string[]` | No | Which `memory/` files the agent maintains via `agents_memory_write`. |
| `proactiveRoutine.cron` | `AgentProfileCronEntry[]` | No | List of `{ id?, label, schedule, description }` linked to `cron/jobs.json`. |
| `proactiveRoutine.events` | `string[]` | No | Project events that trigger the agent. |
| `proactiveRoutine.notes` | `string[]` | No | Optional extra notes under Proactive Routine. |
| `skills` | `{ enabled: string[] }` (or legacy `AgentProfileSkillEntry[]`) | No | List of project skills installed in `.agents/skills/` (`specsfy-*`, specialists, `designfy*`) enabled for this agent and rendered in `SOUL.md`. Agents do not create new per-agent `skills/` folders. |
| `mcpTools` | `string[]` | No | Optional explicit list of allowed MCP tools. |
| `notes` | string (Markdown) | No | Extra Markdown notes rendered at the end of `SOUL.md`. |
| `custom` | `Record<string, value>` | No | Values for custom fields defined in `_schema.json`. |
| `updatedAt` | string (ISO 8601) | Auto | Set automatically by the binary on save. |

Secret protection: the binary rejects any profile or preview containing patterns matching private keys, OpenAI/Anthropic keys, GitHub tokens, Slack tokens, or AWS access keys.

## 3. Project Schema (`.specsfy/agents/_schema.json`)

Schema ID: `"specsfy.agent-profile-schema/1"`, `schemaVersion: 1`.

Structure:
- `sections`: array of `{ id, label, description?, order, standard? }`. Standard sections (`identity`, `sourcing`, `rules`, `communication`, `proactive`, `capabilities`, `notes`) are always preserved.
- `fields`: array of `{ key, label, help?, type, options?, columns?, required, section, order, standard?, soulHeading? }`.

Locked standard fields (cannot be removed; only `help` and `order` may be adjusted):
`identity`, `mission`, `responsibilities`, `rules`, `sourcing`, `communication`, `memory`, `proactiveRoutine`, `skills`, `mcpTools`, `notes`.

Supported custom field types:

| Type | Value Shape in `profile.custom[key]` | Extra Schema Requirement | Rendered in `SOUL.md` |
| --- | --- | --- | --- |
| `text` | `string` | None | Paragraph under `## <heading>` |
| `markdown` | `string` | None | Raw Markdown block under `## <heading>` |
| `list` | `string[]` | None | Bullet list under `## <heading>` |
| `number` | `number` | None | Numeric value under `## <heading>` |
| `boolean` | `boolean` | None | `Yes` or `No` under `## <heading>` |
| `select` | `string` | `options: string[]` (non-empty) | Selected value under `## <heading>` |
| `table` | `Array<Record<string, string>>` | `columns: Array<{ key, label }>` (non-empty) | Markdown table under `## <heading>` |

Orphan preservation: removing a custom field from `_schema.json` does not delete saved values in existing agents. Those keys appear in `orphanKeys` and continue to be rendered in `SOUL.md` until explicitly cleared.

## 4. `SOUL.md` Rendering and Legacy Conversion

- `renderSoul(profile, schema)` is pure and deterministic.
- Line 1 is always `<!-- specsfy:generated-from=profile.json schemaVersion=1 -->`.
- Top block renders `# <displayName> — <title>` (or `# <displayName>`), followed by `mission`, optional `runtimeNote`, and `responsibilities`.
- Standard and custom sections follow `sections` order, then `fields` order within each section.
- Legacy or Hermes-imported agents that only have `SOUL.md` are parsed in memory (`convertedFromSoul: true`) via `parseSoul`. Any unknown `##` section becomes a custom `markdown` field in `inferredCustomFields` so zero content is lost. Running `specsfy agents profile convert <name>` persists `profile.json`, registers inferred custom fields in `_schema.json`, and re-renders `SOUL.md`.

## 5. Supporting Configuration Files

### `config.yaml`

```yaml
runtime:
  runner: "herdr-core"
  agent: "claude-code"   # claude-code | codex | antigravity-cli | opencode
  model: "sonnet"        # optional model string or null
  effort: "medium"       # optional effort string or null
  cwd: "<project-dir>"
  writes: false          # false (read-only advisory) by default
memory:
  git: false             # when false, .gitignore ignores memory/
conversations:
  git: false             # when false, .gitignore ignores conversations/
terminal:
  backend: "local"
  cwd: "<project-dir>"
mcp_servers:
  specsfy:
    command: "<specsfy-bin>"
    args: ["mcp"]
    cwd: "<project-dir>"
permissions:
  writes: false
  allowedTools: []       # optional allowlist of MCP tool names
  blockedPaths: []       # optional blocked relative path patterns
events: []               # optional list of runtime proactive event types
```

### `mcp.json`

JSON object with `mcpServers`. Always includes the local `specsfy` stdio server (`command`, `args: ["mcp"]`, `cwd`).

### `cron/jobs.json`

JSON object with `jobs: Array<{ id, name, schedule, prompt, skills, workdir?, deliver?, enabled? }>`. Standard 5-field cron expressions (`minute hour day month weekday`).

### `distribution.yaml`

Hermes-compatible export manifest containing `name`, `version`, `description`, `hermes_requires: ">=0.23.0"`, `author`, `license`, and `env_requires`.

## 6. Proactive Events

Runtime dispatcher events accepted in `config.yaml` `events` (validated by `PROACTIVE_EVENT_TYPES`):
- `spec_changed`
- `test_failed`
- `gate_failed`
- `comment_added`
- `task_overdue`
- `question_unanswered`

Catalog descriptive event labels used in `agents/catalog.json` and `profile.json` `proactiveRoutine.events` include dot-separated domain events such as `spec.changed`, `test.failed`, `gate.failed`, `comment.created`, `mockup.feedback`, `brand.updated`, `mvp.updated`, `milestone.changed`, `migration.added`, `dependency.changed`, `release.planned`, `task.assigned`, `task.completed`, `task.overdue`, `question.unanswered`, and `proposal.approved`.

## 7. Permissions, Shared Skills, and Hermes Compatibility

- **Default permissions:** `writes: false`. Every change to code, specs, brand, docs, or configuration must go through `proposals_create` and human approval.
- **Spec locks:** When a person or another session holds a lock on a spec, proactive agents stay strictly read-only.
- **Shared skills:** Every kit agent receives three shared skills copied from `agents/_shared/skills/`:
  - `specsfy-agent-autonomy`: non-negotiable autonomy, proposals, spec locks, `agents_reply`, and structured questions;
  - `specsfy-agent-findings`: `findings_run` and `findings_add` protocol for checklists;
  - `specsfy-agent-memory`: reading and writing `memory/project.md`, `memory/user.md`, and `memory/log/YYYY-MM-DD.md` via `agents_memory_write`.
- **Hermes compatibility:** Because `SOUL.md`, `config.yaml`, `mcp.json`, `cron/jobs.json`, `distribution.yaml`, and `skills/` follow the Hermes profile layout, any Specsfy agent can be exported with `specsfy agents export <name>` and imported with `specsfy agents import <dir>`.
