# Skills CLI

<!-- setupvibe:catalog:start -->

**Skills CLI**: Installs agent skills; used by `setupvibe skill`.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.8.1` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.8.1` | `exact` | default | `essencial`, `remoto` |
| `linux` | `1.8.1` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.8.1` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:skills@1.8.1` | - | no |
| `debian` | `mise` | `npm:skills@1.8.1` | - | no |
| `mint` | `mise` | `npm:skills@1.8.1` | - | no |
| `zorin` | `mise` | `npm:skills@1.8.1` | - | no |
| `arch` | `mise` | `npm:skills@1.8.1` | - | no |
| `bluefin` | `mise` | `npm:skills@1.8.1` | - | no |
| `macos` | `mise` | `npm:skills@1.8.1` | - | no |
| `wsl` | `mise` | `npm:skills@1.8.1` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `skills --version` (expected output: `1.8.1`)
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://github.com/vercel-labs/skills)

<!-- setupvibe:catalog:end -->

## What it is

Skills CLI (`skills`, by Vercel Labs) searches, installs, updates and syncs agent skills (`.agents/skills/`, `.claude/skills/`, `.codex/skills/`) tracked in `skills-lock.json`. It is selected by default in the `essencial` and `remoto` profiles and powers `setupvibe <edition> skill`.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server` editions:** installs `npm:skills@1.8.1` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency.
- **Version, verify and idempotency:** pinned to `1.8.1` (`exact`). Verify checks `skills --version` for `1.8.1`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install skills --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-skills/1.8.1/` and shim at `~/.local/share/mise/shims/skills`.
- **Global user skills:** `~/.agents/skills/` (linked into each agent's directory).
- **Per-project skills:** `.agents/skills/` and `skills-lock.json` at the repository root.

## Practical guide

Search public skills:

```bash
skills find git
```

Add skills from a GitHub repository to the current project:

```bash
skills add vercel-labs/agent-skills
```

Install globally across agents (`-g`):

```bash
skills add promovaweb/herdrfy --skill herdrfy -g
```

List installed skills and restore from `skills-lock.json`:

```bash
skills list
skills install
```

## Configuration

Skills CLI records each skill's source and hash in the project's `skills-lock.json`. SetupVibe does not write a separate config file for `skills`, and invokes it when you run `setupvibe <edition> skill install`.

## Remove

```bash
setupvibe linux remove skills --dry-run
```

Removal runs `mise unuse --global --yes npm:skills` while keeping installed skills in `~/.agents/skills/` and project folders.

## Common problems

- **Installed skill is missing from a specific agent:** pass `-a` for the target agents (for example `-a claude-code -a codex -a opencode`) when running `skills add`.
- **GitHub rate limit or network error:** authenticate with `gh auth login` or export `GITHUB_TOKEN` before running `skills add`.

## Links

- [Skills CLI official repository](https://github.com/vercel-labs/skills)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
