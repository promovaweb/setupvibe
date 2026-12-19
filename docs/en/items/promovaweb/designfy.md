# designfy

<!-- setupvibe:catalog:start -->

**designfy**: Official designfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.5` | `exact` | optional | - |
| `macos` | `0.2.5` | `exact` | optional | - |
| `windows` | `0.2.5` | `exact` | optional | - |
| `omarchy` | `0.2.5` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | no |
| `debian` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | no |
| `macos` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `designfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5' -- designfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/designfy/0.2.5)

<!-- setupvibe:catalog:end -->

## What it is

Designfy is Promovaweb's visual framework for web projects: it manages design systems, React and Astro components with Tailwind, shadcn and motion, per-screen viewspecs, palettes and Playwright captures via CLI, TUI and MCP server. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/designfy` automatically (`designfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/designfy@0.2.5` via npm on Windows.
- **Version, verify and idempotency:** pinned to `0.2.5` (`exact`). Verify checks `designfy --version` against `0.2.5`. Re-running skips the item once verify passes.

```bash
setupvibe remote install designfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-designfy/0.2.5/` and shim at `~/.local/share/mise/shims/designfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/designfy`.

## Practical guide

Detect the web project and create `designfy.json` at the root:

```bash
designfy init
designfy status
```

List or install Designfy catalog skills:

```bash
designfy skills list
```

Inspect the Tailwind theme and check semantic contrast:

```bash
designfy theme check
```

Validate project viewspecs or inspect browser captures:

```bash
designfy viewspec validate
designfy capture list
```

Open the TUI or start the MCP stdio server:

```bash
designfy
designfy mcp
```

## Configuration

Designfy writes `designfy.json` at each project root and stores preferences and encrypted credentials in `~/.designfy/` (`settings.json` and `credentials.json`). SetupVibe does not modify them.

## Remove

```bash
setupvibe remote remove designfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/designfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/designfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-designfy`. Check `which -a designfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`designfy: command not found` on Omarchy:** the symlink in `~/.local/bin/designfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install designfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Designfy official repository](https://github.com/promovaweb/designfy) and [npm package](https://registry.npmjs.org/@promovaweb/designfy/0.2.5)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
