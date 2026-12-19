# bat

<!-- setupvibe:catalog:start -->

**bat**: cat with syntax highlighting.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.26.1` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.26.1` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.26.1` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.26.1` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `bat@0.26.1` | - | no |
| `debian` | `mise` | `bat@0.26.1` | - | no |
| `mint` | `mise` | `bat@0.26.1` | - | no |
| `zorin` | `mise` | `bat@0.26.1` | - | no |
| `arch` | `mise` | `bat@0.26.1` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `bat@0.26.1` | - | no |
| `macos` | `mise` | `bat@0.26.1` | - | no |
| `wsl` | `mise` | `bat@0.26.1` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `bat --version` (expected output: `0.26.1`); (`omarchy`) `bat --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/sharkdp/bat)

<!-- setupvibe:catalog:end -->

## What it is

`bat` prints files in the terminal like `cat`, adding syntax highlighting, line numbers and Git change markers in the margin. It pages long files automatically and drops decorations when piped into another command. It is part of the [Base](../../kits/base.md) kit to make reading code, logs and configuration files faster in the terminal.

## How SetupVibe installs it

On `linux`, `remote`, `macos` and `server`, SetupVibe installs `bat` through `mise` at the pinned version `0.26.1` (`bat@0.26.1`), running `mise use --global --yes bat@0.26.1` with `MISE_LOCKFILE=false` and without sudo. No extra dependencies are required beyond `mise` itself from `init`.

On `omarchy`, `bat` is marked as `preinstalled` because it ships with the distribution; SetupVibe leaves it untouched and only verifies that it works.

Verification runs `bat --version` (with `~/.local/bin` and `mise` shims on `PATH`) and checks for `0.26.1` on `mise`-managed editions, or exit code 0 on `omarchy`. Running the install again skips the step automatically when the check already passes (idempotency), unless `--force` is passed.

```bash
setupvibe linux install bat --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** binary under `~/.local/share/mise/installs/bat/0.26.1/`, shim at `~/.local/share/mise/shims/bat` and global entry in `~/.config/mise/config.toml` (with checksum recorded in `~/.config/mise/mise.lock` at the end of `auto`).
- **`omarchy`:** distribution binary at `/usr/bin/bat`.
- **Optional user configuration:** `~/.config/bat/config`, created only if you customize `bat`.

## Practical guide

Check the installed version:

```bash
bat --version
```

Read a file with syntax highlighting, line numbers and paging:

```bash
bat README.md
```

Print plain output without header, line numbers or paging (useful for scripts or copying):

```bash
bat -pp package.json
```

Show only lines changed since the last Git commit with surrounding context:

```bash
bat --diff src/index.ts
```

Force a specific language when a file has no recognized extension:

```bash
bat -l json data
```

List available color themes and try one immediately:

```bash
bat --list-themes
bat --theme=Dracula README.md
```

## Configuration

SetupVibe does not write a configuration file for `bat` and has no settings keys for it. To set a default theme or flags (such as `--style=plain`), create `~/.config/bat/config` (or check the path with `bat --config-file`) with one option per line.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove bat --dry-run
```

On `linux`, `remote`, `macos` and `server`, removal runs `mise unuse --global --yes bat`, taking `bat` out of `mise`'s global configuration and removing its shim. Personal files in `~/.config/bat/` are preserved. On `omarchy`, SetupVibe refuses removal because the binary belongs to the distribution. If `bat` was adopted from a previous installation on the machine, removal requires `--force`.

## Common problems

- **Another `bat` comes first in `PATH`:** `setupvibe linux doctor` reports `other-bat` pointing to a binary outside `mise` (for example in `/usr/bin` or Homebrew). Check with `which -a bat` and remove the older copy or put `~/.local/share/mise/shims` ahead in `PATH`.
- **`bat` command not found after installation:** the shell block has not been loaded in the current session yet. Confirm with `setupvibe linux doctor`, then open a new terminal or run `exec $SHELL -l`.
- **No colors when piping to another command:** `bat` disables colors in pipes by default. Pass `--color=always` when a downstream tool (such as `fzf --preview`) expects ANSI colors.

## Links

- [Official bat repository](https://github.com/sharkdp/bat)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
