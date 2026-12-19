# lazygit

<!-- setupvibe:catalog:start -->

**lazygit**: Terminal UI for Git.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.66.3` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.66.3` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.66.3` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `lazygit@0.66.3` | - | no |
| `debian` | `mise` | `lazygit@0.66.3` | - | no |
| `mint` | `mise` | `lazygit@0.66.3` | - | no |
| `zorin` | `mise` | `lazygit@0.66.3` | - | no |
| `arch` | `mise` | `lazygit@0.66.3` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `lazygit@0.66.3` | - | no |
| `macos` | `mise` | `lazygit@0.66.3` | - | no |
| `wsl` | `mise` | `lazygit@0.66.3` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `lazygit --version` (expected output: `0.66.3`); (`omarchy`) `lazygit --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/jesseduffield/lazygit)

<!-- setupvibe:catalog:end -->

## What it is

`lazygit` is a terminal user interface (TUI) for Git that lets you stage files or individual lines, switch branches, run interactive rebases, manage stashes and resolve conflicts with single-key shortcuts. It is part of the [Base](../../kits/base.md) kit and works in any local or SSH terminal.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `lazygit` through `mise` at the pinned version `0.66.3` (`lazygit@0.66.3`), running `mise use --global --yes lazygit@0.66.3` with `MISE_LOCKFILE=false` and without sudo. No extra dependencies are declared beyond `mise`.

On `omarchy`, `lazygit` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `lazygit --version` and checks for `0.66.3` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install lazygit --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary under `~/.local/share/mise/installs/lazygit/0.66.3/`, shim at `~/.local/share/mise/shims/lazygit` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/lazygit`.
- **Optional user configuration:** `~/.config/lazygit/config.yml` (Linux) or `~/Library/Application Support/lazygit/config.yml` (macOS), created by `lazygit` when you open or edit preferences.

## Practical guide

Check the installed version:

```bash
lazygit --version
```

Open `lazygit` in the current Git repository (press `?` inside the UI to list all keybindings):

```bash
lazygit
```

Open `lazygit` for another repository without changing directories:

```bash
lazygit -p ~/projects/my-app
```

Print the configuration directory used on this machine:

```bash
lazygit --print-config-dir
```

## Configuration

SetupVibe does not create or edit `lazygit`'s `config.yml` and has no settings keys for it. To change themes, the default editor or custom commands, edit the file inside the folder returned by `lazygit --print-config-dir`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove lazygit --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes lazygit`, taking `lazygit` out of `mise`'s global configuration and removing its shim. Preference files under `~/.config/lazygit/` are preserved. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **Message saying the current folder is not a Git repository:** run `lazygit` inside a directory with `.git` or pass the path with `lazygit -p <folder>`.
- **Another `lazygit` binary answers first in `PATH`:** `setupvibe linux doctor` reports `other-lazygit`. Confirm with `which -a lazygit` and remove the external copy or place `~/.local/share/mise/shims` first in `PATH`.
- **Broken icons in the UI:** select a [Nerd Fonts](../shell/nerd-fonts.md) typeface in your terminal emulator or disable icons in `config.yml`.

## Links

- [Official lazygit repository](https://github.com/jesseduffield/lazygit)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
