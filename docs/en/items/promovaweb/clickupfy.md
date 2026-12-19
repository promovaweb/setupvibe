# clickupfy

<!-- setupvibe:catalog:start -->

**clickupfy**: Official clickupfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.0` | `exact` | optional | - |
| `macos` | `1.2.0` | `exact` | optional | - |
| `windows` | `1.2.0` | `exact` | optional | - |
| `omarchy` | `1.2.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | no |
| `debian` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | no |
| `macos` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `clickupfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.2\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0' -- clickupfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.2\.0(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/clickupfy/1.2.0)

<!-- setupvibe:catalog:end -->

## What it is

ClickUpfy is Promovaweb's CLI, TUI and MCP stdio server for managing ClickUp tasks, subtasks, checklists, comments, Docs, Sprints and time tracking directly from the terminal. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/clickupfy` automatically (`clickupfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/clickupfy@1.2.0` via npm on Windows.
- **Version, verify and idempotency:** pinned to `1.2.0` (`exact`). Verify checks `clickupfy --version` against `1.2.0`. Re-running skips the item once verify passes.

```bash
setupvibe remote install clickupfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-clickupfy/1.2.0/` and shim at `~/.local/share/mise/shims/clickupfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/clickupfy`.

## Practical guide

Configure a profile with your ClickUp API key and bind a workspace:

```bash
clickupfy setup
```

Validate authentication and inspect the active profile:

```bash
clickupfy whoami
clickupfy status
```

List tasks or inspect one task with its addressable execution queue:

```bash
clickupfy task list
clickupfy task get <task-id>
```

Start and stop the time tracker on a task:

```bash
clickupfy time start <task-id>
clickupfy time stop
```

Open the interactive TUI or start the MCP stdio server:

```bash
clickupfy
clickupfy mcp
```

## Configuration

ClickUpfy stores preferences and encrypted profiles (AES-256-GCM) in `~/.clickupfy/` (`settings.json` and `credentials.json`). SetupVibe does not write credentials there.

## Remove

```bash
setupvibe remote remove clickupfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/clickupfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/clickupfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-clickupfy`. Check `which -a clickupfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`clickupfy: command not found` on Omarchy:** the symlink in `~/.local/bin/clickupfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install clickupfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [ClickUpfy official repository](https://github.com/promovaweb/clickupfy) and [npm package](https://registry.npmjs.org/@promovaweb/clickupfy/1.2.0)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
