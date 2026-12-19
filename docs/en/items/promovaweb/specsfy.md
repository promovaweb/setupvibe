# specsfy

<!-- setupvibe:catalog:start -->

**specsfy**: Official specsfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.41.4` | `exact` | optional | - |
| `macos` | `0.41.4` | `exact` | optional | - |
| `windows` | `0.41.4` | `exact` | optional | - |
| `omarchy` | `0.41.4` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | no |
| `debian` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | no |
| `macos` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `specsfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.41\.4(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4' -- specsfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.41\.4(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/specsfy/0.41.4)

<!-- setupvibe:catalog:end -->

## What it is

Specsfy is Promovaweb's spec-driven development framework: it manages specs, tasks, inbox, backlog, quality gates, a TUI and an MCP server for coding agents. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/specsfy` automatically (`specsfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/specsfy@0.41.4` via npm on Windows.
- **Version, verify and idempotency:** pinned to `0.41.4` (`exact`). Verify checks `specsfy --version` against `0.41.4`. Re-running skips the item once verify passes.

```bash
setupvibe remote install specsfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-specsfy/0.41.4/` and shim at `~/.local/share/mise/shims/specsfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/specsfy`.

## Practical guide

Install Specsfy at a project root:

```bash
specsfy install
```

Inspect specs by state, progress, gates and backlog:

```bash
specsfy status
specsfy specs list
```

Check the next task and run policy verification:

```bash
specsfy tasks next
specsfy verify
```

Open the TUI or start the MCP stdio server:

```bash
specsfy
specsfy mcp
```

## Configuration

Specsfy manages `.specsfy/` and `specs/` inside each project along with managed blocks in `AGENTS.md` and `CLAUDE.md`. SetupVibe does not alter project files.

## Remove

```bash
setupvibe remote remove specsfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/specsfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/specsfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-specsfy`. Check `which -a specsfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`specsfy: command not found` on Omarchy:** the symlink in `~/.local/bin/specsfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install specsfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Specsfy official repository](https://github.com/promovaweb/specsfy) and [npm package](https://registry.npmjs.org/@promovaweb/specsfy/0.41.4)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
