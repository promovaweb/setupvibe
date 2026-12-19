# inboundfy

<!-- setupvibe:catalog:start -->

**inboundfy**: Official inboundfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.0` | `exact` | optional | - |
| `macos` | `1.0.0` | `exact` | optional | - |
| `windows` | `1.0.0` | `exact` | optional | - |
| `omarchy` | `1.0.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | no |
| `debian` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | no |
| `macos` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `inboundfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0' -- inboundfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.0(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/inboundfy/1.0.0)

<!-- setupvibe:catalog:end -->

## What it is

Inboundfy is the CLI for Promovaweb's copy, marketing, SEO and editorial operations framework: it installs and maintains skills, project context, raw source material, channel pieces and the editorial calendar. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/inboundfy` automatically (`inboundfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/inboundfy@1.0.0` via npm on Windows.
- **Version, verify and idempotency:** pinned to `1.0.0` (`exact`). Verify checks `inboundfy --version` against `1.0.0`. Re-running skips the item once verify passes.

```bash
setupvibe remote install inboundfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-inboundfy/1.0.0/` and shim at `~/.local/share/mise/shims/inboundfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/inboundfy`.

## Practical guide

Install Inboundfy in a project and inspect its integrity status:

```bash
inboundfy install
inboundfy status
```

Run a read-only diagnostic check:

```bash
inboundfy doctor
```

Update managed files or repair drift in the project:

```bash
inboundfy update
inboundfy repair
```

Explore the editorial command groups (`context`, `acervo`, `content`, `calendario`):

```bash
inboundfy --help
```

## Configuration

Inboundfy operates on the current project directory (or `--project <path>`). SetupVibe does not write configuration files for it.

## Remove

```bash
setupvibe remote remove inboundfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/inboundfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/inboundfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-inboundfy`. Check `which -a inboundfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`inboundfy: command not found` on Omarchy:** the symlink in `~/.local/bin/inboundfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install inboundfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Inboundfy official repository](https://github.com/promovaweb/inboundfy) and [npm package](https://registry.npmjs.org/@promovaweb/inboundfy/1.0.0)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
