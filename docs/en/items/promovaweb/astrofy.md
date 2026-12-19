# astrofy

<!-- setupvibe:catalog:start -->

**astrofy**: Official astrofy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.14.8` | `exact` | optional | - |
| `macos` | `0.14.8` | `exact` | optional | - |
| `windows` | `0.14.8` | `exact` | optional | - |
| `omarchy` | `0.14.8` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | no |
| `debian` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | no |
| `macos` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | no |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `astrofy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.14\.8(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8' -- astrofy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.14\.8(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/astrofy/0.14.8)

<!-- setupvibe:catalog:end -->

## What it is

Astrofy is Promovaweb's framework and CLI for building, auditing, validating design tokens, reviewing pages and maintaining Astro websites with versioned sitespecs. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/astrofy` automatically (`astrofy:link`).
- **`windows`:** marked as `unsupported` in the native Windows kit; use the `remote` edition inside WSL (Debian).
- **Version, verify and idempotency:** pinned to `0.14.8` (`exact`). Verify checks `astrofy --version` against `0.14.8`. Re-running skips the item once verify passes.

```bash
setupvibe remote install astrofy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-astrofy/0.14.8/` and shim at `~/.local/share/mise/shims/astrofy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/astrofy`.

## Practical guide

Inspect an Astro site and run validation checks:

```bash
astrofy status
astrofy check
```

Validate visual tokens and scan internal links:

```bash
astrofy tokens check
astrofy links scan
```

List sitespecs or open the terminal UI:

```bash
astrofy sitespec list --json
astrofy tui
```

## Configuration

Astrofy reads project settings and sitespecs (`.sitespec/`) from the current Astro workspace. SetupVibe writes no extra config files for it.

## Remove

```bash
setupvibe remote remove astrofy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/astrofy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/astrofy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-astrofy`. Check `which -a astrofy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`astrofy: command not found` on Omarchy:** the symlink in `~/.local/bin/astrofy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install astrofy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Astrofy official repository](https://github.com/promovaweb/astrofy) and [npm package](https://registry.npmjs.org/@promovaweb/astrofy/0.14.8)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
