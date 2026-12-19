# eza

<!-- setupvibe:catalog:start -->

**eza**: Modern ls.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.23.5` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.23.5` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.23.5` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `eza@0.23.5` | - | no |
| `debian` | `mise` | `eza@0.23.5` | - | no |
| `mint` | `mise` | `eza@0.23.5` | - | no |
| `zorin` | `mise` | `eza@0.23.5` | - | no |
| `arch` | `mise` | `eza@0.23.5` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `eza@0.23.5` | - | no |
| `macos` | `mise` | `eza@0.23.5` | - | no |
| `wsl` | `mise` | `eza@0.23.5` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `eza --version` (expected output: `0.23.5`); (`omarchy`) `eza --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://eza.rocks/), [Official documentation](https://github.com/eza-community/eza)

<!-- setupvibe:catalog:end -->

## What it is

`eza` replaces `ls` with colored output, Nerd Font icons, Git status columns, human-readable metadata and tree views. It is the maintained successor to `exa` and is part of the [Base](../../kits/base.md) kit for inspecting project directories in the terminal.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `eza` through `mise` at the pinned version `0.23.5` (`eza@0.23.5`), running `mise use --global --yes eza@0.23.5` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

On `omarchy`, `eza` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `eza --version` and checks for `0.23.5` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install eza --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary under `~/.local/share/mise/installs/eza/0.23.5/`, shim at `~/.local/share/mise/shims/eza` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/eza`.
- **Optional user theme:** `~/.config/eza/theme.yml`, created only if you customize colors.

## Practical guide

Check the installed version:

```bash
eza --version
```

List files with details, readable sizes and icons:

```bash
eza -l --icons
```

Include hidden files in the long listing:

```bash
eza -la
```

Display a two-level directory tree:

```bash
eza --tree --level=2
```

Show Git status next to each file and sort by most recently modified:

```bash
eza -l --git --sort=modified
```

## Configuration

SetupVibe does not write a configuration file for `eza` and has no settings keys for it. Icons render properly when your terminal uses a font from [Nerd Fonts](../shell/nerd-fonts.md). To alias `ls` or add shortcuts with `--icons`, put them in `~/.zshrc.local` (or `~/.bashrc.local` on Omarchy).

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove eza --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes eza`, removing the tool from `mise`'s global configuration and deleting its shim. Personal files in `~/.config/eza/` remain. On `omarchy`, SetupVibe refuses removal because the package belongs to the distribution. Adopted items require `--force`.

## Common problems

- **Icons render as boxes or missing glyphs:** your terminal emulator is not using a Nerd Font. Install `nerd-fonts` and select a Nerd Font in your terminal preferences.
- **Another `eza` binary comes first in `PATH`:** `setupvibe linux doctor` reports `other-eza`. Confirm with `which -a eza` and remove the older copy or put `~/.local/share/mise/shims` ahead in `PATH`.
- **`eza` command not found after installation:** the shell block has not been reloaded in the current session. Run `exec $SHELL -l` or open a new terminal.

## Links

- [Official eza website](https://eza.rocks/)
- [Official eza repository](https://github.com/eza-community/eza)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
