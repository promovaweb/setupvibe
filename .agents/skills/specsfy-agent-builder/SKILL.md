---
name: specsfy-agent-builder
description: "Creates, evolves, and audits Specsfy 2.0 project agents in `.specsfy/agents/` following the complete agent contract (`profile.json`, `_schema.json`, rendered `SOUL.md`, `config.yaml`, `mcp.json`, `cron/jobs.json`, `distribution.yaml`, and skills). Use when the user asks to create a new custom agent, customize or evolve an existing agent profile, extend `.specsfy/agents/_schema.json` with custom fields, design proactive routines, or audit an agent against the Specsfy 2.0 contract. Never hand-edit JSON files under `.specsfy/`; always persist through `specsfy agents` commands or MCP tools."
---

# Specsfy Agent Builder

Create, evolve, and audit project agents under `.specsfy/agents/<name>/` in full compliance with the Specsfy 2.0 agent contract and Hermes export compatibility.

Every agent profile has `profile.json` as its structured source of truth, validated against `.specsfy/agents/_schema.json`. Saving through the `specsfy` binary atomically writes `profile.json` and renders `SOUL.md` from it. Never write `SOUL.md` or `.specsfy/` JSON files by hand.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root if project context has not been verified in this session. Reuse the confirmed project root and stop if setup reports a blocker.

Read [references/agent-contract.md](references/agent-contract.md) before designing or editing any agent field, schema type, permission, or proactive event. Read [references/quality-checklist.md](references/quality-checklist.md) before finalizing any agent.

## Language and Interaction Mode

- **Skill language:** English.
- **Output language:** Communicate with the user (questions, summaries, audit notes) in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`). Write agent profile instructions (`profile.json` rules, mission, skills) in English while instructing the agent to reply in the project language (`{{PROJECT_LANGUAGE}}` or `.specsfy/project.json`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract in `.specsfy/Spec.md` (maximum 8 numbered questions, one question per round, at least three numbered options plus `Escrever outra resposta`, `Gere outras opcoes`, and `Avancar`) when MCP is unavailable. Never repeat answers already present in the user request, `PROJECT.md`, or `.specsfy/USER-PROFILE.md`.

## Binary Commands and MCP Tools

Always read and write agent state through the `specsfy` binary or its MCP tools:

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List installed agents | `specsfy agents list --json` | `agents_v2_list` |
| Show full agent config | `specsfy agents show <name> --json` | `agents_v2_show` |
| Create agent | `specsfy agents create <name> --description "..." [--coding-agent ...] [--model ...] [--writes false] [--json]` | `agents_v2_create` |
| Edit runtime, cron, events, skills | `specsfy agents edit <name> [--coding-agent ...] [--model ...] [--events ...] [--json]` | `agents_v2_edit` |
| Show structured profile | `specsfy agents profile show <name> --json` | `agents_profile_show` |
| Save structured profile and render SOUL.md | `specsfy agents profile set <name> --data '<json>' --json` | `agents_profile_set` |
| Convert legacy SOUL.md to profile.json | `specsfy agents profile convert <name> --json` | `agents_profile_convert` |
| Show project agent schema | `specsfy agents schema show --json` | `agents_schema_show` |
| Update project agent schema | `specsfy agents schema set --data '<json>' --json` | `agents_schema_set` |
| Test short chat turn | `specsfy agents chat <name> --message "<prompt>" --json` | `agents_v2_chat` |
| Export for Hermes | `specsfy agents export <name> --json` | `agents_v2_export` |

## Workflow: Create or Evolve an Agent

### 1. Inspect Existing Agents and Schema

1. Run `specsfy agents list --json` and `specsfy agents schema show --json`.
2. Check whether an installed agent already covers the requested role. If an existing agent overlaps heavily, ask whether to evolve that agent instead of creating a duplicate.
3. When evolving an existing agent, run `specsfy agents profile show <name> --json`. If `convertedFromSoul` is `true`, plan to persist the conversion via `specsfy agents profile set` after review.

### 2. Interview the Role (Up to 8 Numbered Questions)

Skip any topic already answered by the user. Cover only missing decisions, one numbered question per round, at most 8 questions total:

1. **Name and identity:** lowercase slug (letters, digits, hyphen, underscore, max 48 chars, not `settings` or `_shared`) and target Specsfy area (`projeto`, `mvp`, `marca`, `interface`, `sistema`, `codigo`, `testes`, `docs`, `operacao`, `tarefas`, `agentes`, `geral`).
2. **Mission and core responsibilities:** what distinct problem this agent owns and what stays outside its scope.
3. **Sources of truth:** exact project files, specs, directories, or MCP tools the agent must read and cite.
4. **Autonomy and write mode:** read-only advisory (`writes: false`, recommended default) or write-after-approval (`writes: true`), plus any blocked paths or allowed MCP tools.
5. **Proactive routine:** whether it needs a scheduled cron checklist (frequency and items) and which project events should trigger it.
6. **Enabled skills:** which skills already installed in the project (`.agents/skills/`, such as `specsfy-*`, `specsfy-specialist-*`, and `designfy*`) this agent should enable in `profile.json` (`skills.enabled`), in addition to the three shared skills (`specsfy-agent-autonomy`, `specsfy-agent-findings`, `specsfy-agent-memory`). Do not create new per-agent `skills/` folders.
7. **Custom schema fields (optional):** whether this project needs extra structured fields in `_schema.json` (using `text`, `markdown`, `list`, `number`, `boolean`, `select`, or `table`).
8. **Runtime preferences (optional):** coding agent (`claude-code`, `codex`, `antigravity-cli`, `opencode`), model, effort, and whether `memory.git` or `conversations.git` should be tracked.

### 3. Update Project Schema (If Custom Fields Are Needed)

1. Never remove any of the 11 locked standard fields (`identity`, `mission`, `responsibilities`, `rules`, `sourcing`, `communication`, `memory`, `proactiveRoutine`, `skills`, `mcpTools`, `notes`).
2. Add custom fields using valid types (`text`, `markdown`, `list`, `number`, `boolean`, `select` with `options`, `table` with `columns`).
3. Persist through `specsfy agents schema set --data '<json>' --json` (`agents_schema_set`).

### 4. Draft, Validate, and Persist the Agent

1. For a new agent, initialize the directory through `specsfy agents create <name> --description "<shortDescription>" --writes false --json` (or `writes: true` only when explicitly requested).
2. Assemble the complete `profile.json` payload matching `specsfy.agent-profile/1` (see [references/agent-contract.md](references/agent-contract.md)). Include mandatory safety rules:
   - nothing changes without approval (`proposals_create`);
   - respect spec locks;
   - no Git commit, push, tag, or release;
   - never leak secrets or credentials.
3. Persist and render `SOUL.md` atomically via `specsfy agents profile set <name> --data '<json>' --json` (`agents_profile_set`).
4. Configure proactive events, cron jobs, and runtime settings via `specsfy agents edit <name>` (`agents_v2_edit`). Enable existing project skills in `profile.json` (`skills.enabled`) instead of creating per-agent `SKILL.md` files.

### 5. Inspect Rendered Output and Run Quality Checklist

1. Run `specsfy agents profile show <name> --json` and `specsfy agents show <name> --json`.
2. Confirm `validation.valid` is `true`, `validation.issues` is empty, `SOUL.md` starts with `<!-- specsfy:generated-from=profile.json schemaVersion=1 -->`, and no `{{...}}` placeholders remain.
3. Audit every item in [references/quality-checklist.md](references/quality-checklist.md): unique role, safety rules, explicit sources, useful non-noisy routine, and correct language rules.

### 6. Run a Short Smoke Conversation

1. Test the agent with a short, read-only prompt covering its core mission and sources, using `specsfy agents chat <name> --message "<short test prompt>" --json` (when `herdr-core` is active) or by validating the assembled instructions and `SOUL.md` preview when offline.
2. Confirm the agent replies in the project's configured language, cites concrete project sources, and respects its read-only or proposal boundaries.
3. Summarize the created or updated agent, its files, routine, skills, and any follow-up suggestions in the project language.

## Boundaries

- Never hand-edit `.specsfy/agents/_schema.json`, `.specsfy/agents/<name>/profile.json`, `SOUL.md`, `config.yaml`, `mcp.json`, `cron/jobs.json`, or `distribution.yaml` directly; always use `specsfy agents *` commands or MCP tools.
- Never store API keys, tokens, passwords, or `.env` values in any profile field, schema default, or skill file.
- Never remove standard locked fields from `_schema.json`.
- Never create new per-agent `skills/` folders; agents enable skills already installed in the project (`.agents/skills/`) through `profile.json` (`skills.enabled`).
- Never enable `writes: true` silently; require explicit user confirmation.
- Never run `git commit`, `git push`, `git tag`, or publish releases.
