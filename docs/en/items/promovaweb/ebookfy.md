# ebookfy

<!-- setupvibe:catalog:start -->

**ebookfy**: Official ebookfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.6.0` | `exact` | optional | - |
| `macos` | `0.6.0` | `exact` | optional | - |
| `windows` | `0.6.0` | `exact` | optional | - |
| `omarchy` | `0.6.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `debian` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `macos` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `ebookfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0' -- ebookfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/ebookfy/0.6.0)

<!-- setupvibe:catalog:end -->

## What it is

Ebookfy organizes books into Markdown chapters driven by an `ebook.toml` manifest and builds PDF, EPUB and MOBI with one command, paired with numbered skills, a TUI and a read-only MCP server. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/ebookfy` automatically (`ebookfy:link`).
- **`windows`:** marked as `unsupported` in the native Windows kit; use the `remote` edition inside WSL (Debian).
- **Version, verify and idempotency:** pinned to `0.6.0` (`exact`). Verify checks `ebookfy --version` against `0.6.0`. Re-running skips the item once verify passes.

```bash
setupvibe remote install ebookfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-ebookfy/0.6.0/` and shim at `~/.local/share/mise/shims/ebookfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/ebookfy`.

## Practical guide

Check the version and verify installed converters (Pandoc, WeasyPrint and Calibre):

```bash
ebookfy --version
ebookfy doctor
```

Initialize a new book from the starter kit:

```bash
ebookfy init
```

Inspect the book manifest and table of contents, or build every configured format:

```bash
ebookfy info
ebookfy build
```

Open the interactive terminal UI:

```bash
ebookfy
```

## Configuration

Each book stores its configuration in `ebook.toml` at the book root, and user preferences live in `~/.ebookfy/`. SetupVibe does not write files there.

## Remove

```bash
setupvibe remote remove ebookfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/ebookfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/ebookfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-ebookfy`. Check `which -a ebookfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`ebookfy: command not found` on Omarchy:** the symlink in `~/.local/bin/ebookfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install ebookfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Ebookfy official repository](https://github.com/promovaweb/ebookfy) and [npm package](https://registry.npmjs.org/@promovaweb/ebookfy/0.6.0)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
