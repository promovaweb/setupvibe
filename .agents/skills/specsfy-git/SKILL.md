---
name: specsfy-git
description: "Operates Git inside the Specsfy 2.0 Code area using `specsfy git *` commands: repository status, unified/side-by-side/hunk diffs, staging/unstaging/discarding, proposing project-style commit messages (strictly without AI trailers), committing, inspecting history and blame, managing branches/stashes/tags/remotes, and inspecting merge conflicts. Use when reviewing changes, preparing commits, or managing branches in a Specsfy project. Never pushes, discards, or runs destructive Git actions without explicit user confirmation, and never exposes `.env` contents."
---

# Manage Git (Code Area)

Operate Git cleanly through Specsfy's `specsfy git *` commands and MCP tools. Follow the repository's existing commit style, protect sensitive files (`.env`, secrets), and require explicit human confirmation before any push, discard, force operation, or branch deletion.

## Mandatory Preparation

Verify the project root via `specsfy-setup` when not already confirmed in the session. Always operate inside the user's project repository root.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write status summaries, conflict explanations, questions, and replies in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`). Write commit messages in the **repository's established commit language and convention** (inferred from `specsfy git log`), or the project language if the history is empty.
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract when MCP is unavailable, whenever confirmation is needed before committing, pushing, discarding, or resolving ambiguous conflicts.

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| Repository status | `specsfy git status` | `git_status` |
| Inspect diff (staged/unstaged/hunk) | `specsfy git diff [--staged] [--file <path>]` | `git_diff` |
| Stage files or hunks | `specsfy git stage <paths...>` | `git_stage` |
| Unstage files or hunks | `specsfy git unstage <paths...>` | `git_unstage` |
| Discard working-tree changes | `specsfy git discard <paths...>` (requires confirmation) | `git_discard` |
| Propose commit message | `specsfy git commit-message` | `git_commit_message` |
| Create commit | `specsfy git commit --message "<msg>"` | `git_commit` |
| Commit history | `specsfy git log [--limit <n>]` | `git_log` |
| Show one commit & diff | `specsfy git show <rev>` | `git_show` |
| Line blame | `specsfy git blame <file>` | `git_blame` |
| List / create / delete branches | `specsfy git branch [...]` | `git_branch` |
| Switch branch | `specsfy git switch <branch>` | `git_switch` |
| Merge branch | `specsfy git merge <branch>` | `git_merge` |
| Manage stash | `specsfy git stash [...]` | `git_stash` |
| Manage tags | `specsfy git tag [...]` | `git_tag` |
| Remotes, fetch, pull, push | `specsfy git remote\|fetch\|pull\|push` | `git_remote`, `git_fetch`, `git_pull`, `git_push` |
| Inspect merge conflicts | `specsfy git conflicts` | `git_conflicts` |

## Commit Message Rules (Mandatory)

1. Always inspect staged changes (`specsfy git diff --staged`) and recent commits (`specsfy git log --limit 10`) before proposing a message.
2. Match the project's convention (e.g., Conventional Commits `feat(scope): ...`, imperative mood, concise subject line <= 72 chars, optional body explaining *why*).
3. **Never add AI trailers or attribution lines** — strictly forbid `Co-Authored-By: ...` for AI agents, `Generated with ...`, `AI-assisted`, or similar footers.
4. Present the proposed commit message to the user for review unless the user explicitly asked to commit directly with a specified message.

## Workflows

### 1. Review & Prepare a Commit

1. Run `specsfy git status` to inspect staged, modified, untracked, and conflicted files.
2. Verify no secret files (`.env`, private keys, credentials) are staged. If any appear, warn immediately and unstage them (`specsfy git unstage`).
3. Stage intended files (`specsfy git stage`), inspect `specsfy git diff --staged`, and draft a project-style commit message via `specsfy git commit-message` or diff analysis.
4. Commit with `specsfy git commit --message "<msg>"` once confirmed.

### 2. Branches, Remotes, and Conflicts

- Before switching or merging branches, check `specsfy git status` so uncommitted work is not lost.
- `specsfy git fetch` is safe and read-only on the working tree; `specsfy git pull` and `specsfy git merge` require checking for dirty state first.
- **`specsfy git push` always requires explicit user confirmation** (show branch, remote, and commits being pushed). Never force-push (`--force`) to main/default branches.
- When merge conflicts exist, run `specsfy git conflicts`, inspect each conflicting hunk, explain both sides clearly, and confirm the resolution with the user before staging and completing the merge.

## Boundaries

- Never read, display, stage, or leak `.env` or secret file contents through MCP, logs, or commit messages.
- Never include AI co-author or generator trailers in commit messages.
- Never run `discard`, `push`, `reset --hard`, or branch/tag deletion without explicit human confirmation.
- Never bypass pre-commit hooks (`--no-verify`) unless explicitly instructed by the user.
