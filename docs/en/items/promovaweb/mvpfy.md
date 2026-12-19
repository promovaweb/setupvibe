# mvpfy

<!-- setupvibe:catalog:start -->

**mvpfy**: Official mvpfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.6` | `exact` | optional | - |
| `macos` | `0.7.6` | `exact` | optional | - |
| `windows` | `0.7.6` | `exact` | optional | - |
| `omarchy` | `0.7.6` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | no |
| `debian` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | no |
| `macos` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | no |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `mvpfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.7\.6(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6' -- mvpfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.7\.6(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/mvpfy/0.7.6)

<!-- setupvibe:catalog:end -->

## What it is

MVPFy plans and tracks a SaaS MVP from the terminal, installing and updating methodology skills in the project with CLI and TUI progress views. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/mvpfy` automatically (`mvpfy:link`).
- **`windows`:** marked as `unsupported` in the native Windows kit; use the `remote` edition inside WSL (Debian).
- **Version, verify and idempotency:** pinned to `0.7.6` (`exact`). Verify checks `mvpfy --version` against `0.7.6`. Re-running skips the item once verify passes.

```bash
setupvibe remote install mvpfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-mvpfy/0.7.6/` and shim at `~/.local/share/mise/shims/mvpfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/mvpfy`.

## Practical guide

Install MVPFy skills and prepare the target project:

```bash
mvpfy install
```

Check project readiness and the `skills` CLI integration:

```bash
mvpfy doctor
```

Track progress across MVP areas or launch the TUI:

```bash
mvpfy progress
mvpfy tui
```

Update MVPFy skills in the project:

```bash
mvpfy update
```

## Configuration

MVPFy operates on the project root (or `--project <path>`). SetupVibe writes no configuration files for it.

## Remove

```bash
setupvibe remote remove mvpfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/mvpfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/mvpfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-mvpfy`. Check `which -a mvpfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`mvpfy: command not found` on Omarchy:** the symlink in `~/.local/bin/mvpfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install mvpfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [MVPFy official repository](https://github.com/promovaweb/mvpfy) and [npm package](https://registry.npmjs.org/@promovaweb/mvpfy/0.7.6)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
