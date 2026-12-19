# stacksfy

<!-- setupvibe:catalog:start -->

**stacksfy**: Official stacksfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.5` | `exact` | optional | - |
| `macos` | `0.2.5` | `exact` | optional | - |
| `windows` | `0.2.5` | `exact` | optional | - |
| `omarchy` | `0.2.5` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | no |
| `debian` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | no |
| `macos` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | no |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `stacksfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5' -- stacksfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/stacksfy/0.2.5)

<!-- setupvibe:catalog:end -->

## What it is

Stacksfy is Promovaweb's CLI and TUI for managing Docker Swarm stacks: it installs stack skills, provisions VPS nodes via Ansible, validates `stack.yaml` against `system.json`, deploys stacks and verifies cluster convergence. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/stacksfy` automatically (`stacksfy:link`).
- **`windows`:** marked as `unsupported` in the native Windows kit; use the `remote` edition inside WSL (Debian).
- **Version, verify and idempotency:** pinned to `0.2.5` (`exact`). Verify checks `stacksfy --version` against `0.2.5`. Re-running skips the item once verify passes.

```bash
setupvibe remote install stacksfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-stacksfy/0.2.5/` and shim at `~/.local/share/mise/shims/stacksfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/stacksfy`.

## Practical guide

Check the installed version and available subcommands:

```bash
stacksfy --version
stacksfy --help
```

Validate a `stack.yaml` file against a skill's `system.json` reference:

```bash
stacksfy validate --stack stack.yaml --system stacksfy-postgres-v18
```

Launch the interactive Stacksfy TUI:

```bash
stacksfy
```

## Configuration

Stacksfy works against your project's stacks and target server inventory. SetupVibe writes no configuration files for it.

## Remove

```bash
setupvibe remote remove stacksfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/stacksfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/stacksfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-stacksfy`. Check `which -a stacksfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`stacksfy: command not found` on Omarchy:** the symlink in `~/.local/bin/stacksfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install stacksfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Stacksfy official repository](https://github.com/promovaweb/stacksfy) and [npm package](https://registry.npmjs.org/@promovaweb/stacksfy/0.2.5)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
