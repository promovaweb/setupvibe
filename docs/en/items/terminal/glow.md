# glow

<!-- setupvibe:catalog:start -->

**glow**: Markdown reader for the terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `3.0.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `3.0.0` | `exact` | default | `essencial`, `remoto` |
| `linux` | `3.0.0` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `glow@3.0.0` | - | no |
| `debian` | `mise` | `glow@3.0.0` | - | no |
| `mint` | `mise` | `glow@3.0.0` | - | no |
| `zorin` | `mise` | `glow@3.0.0` | - | no |
| `arch` | `mise` | `glow@3.0.0` | - | no |
| `bluefin` | `mise` | `glow@3.0.0` | - | no |
| `macos` | `mise` | `glow@3.0.0` | - | no |
| `wsl` | `mise` | `glow@3.0.0` | - | no |

- **Dependencies:** None.
- **Verify:** `glow --version` (expected output: `3.0.0`)
- **Kits:** None.
- **Official links:** [Official website](https://github.com/charmbracelet/glow)

<!-- setupvibe:catalog:end -->

## What it is

`glow` renders Markdown directly in the terminal with styled headings, lists, tables and syntax-highlighted code blocks. It reads a single file, browses a directory in a TUI, or consumes standard input over a pipe, making it easy to read `README.md` files, changelogs and specs without leaving the terminal.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `glow` through `mise` at the pinned version `3.0.0` (`glow@3.0.0`), running `mise use --global --yes glow@3.0.0` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

Verification runs `glow --version` and checks for `3.0.0`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install glow --dry-run
```

## Where the files go

- **Install and shim (`linux`, `remote` and `macos`):** binary under `~/.local/share/mise/installs/glow/3.0.0/`, shim at `~/.local/share/mise/shims/glow` and global entry in `~/.config/mise/config.toml`.
- **Optional user configuration:** `~/.config/glow/glow.yml` (Linux) or `~/Library/Preferences/glow/glow.yml` (macOS), created only if you run `glow config`.

## Practical guide

Check the installed version:

```bash
glow --version
```

Render a Markdown file directly in the terminal:

```bash
glow README.md
```

Open the interactive Markdown browser for the current folder:

```bash
glow .
```

Render Markdown piped from another command:

```bash
cat CHANGELOG.md | glow -
```

Open the document in the built-in pager with an explicit dark style:

```bash
glow -p -s dark README.md
```

## Configuration

SetupVibe does not write a configuration file for `glow` and defines no settings keys for it. To persist a default style, word-wrap width or pager preference, run `glow config` to edit `glow.yml`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove glow --dry-run
```

Removal runs `mise unuse --global --yes glow`, removing `glow` from `mise`'s global configuration and deleting its shim. Your `glow.yml` file is kept. Adopted items require `--force`.

## Common problems

- **Colors or contrast look off in your terminal theme:** pass `glow -s dark <file>` or `glow -s light <file>`, or set `style` inside `glow.yml`.
- **`glow` command not found after installation:** the current shell has not loaded `~/.local/share/mise/shims` yet. Confirm with `setupvibe linux doctor`, then run `exec $SHELL -l` or open a new terminal.

## Links

- [Official glow repository](https://github.com/charmbracelet/glow)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
