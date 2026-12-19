# Starship

<!-- setupvibe:catalog:start -->

**Starship**: Cross-shell prompt, gruvbox-rainbow preset.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.27.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.27.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `1.27.0` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.27.0` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `starship@1.27.0` | - | no |
| `debian` | `mise` | `starship@1.27.0` | - | no |
| `mint` | `mise` | `starship@1.27.0` | - | no |
| `zorin` | `mise` | `starship@1.27.0` | - | no |
| `arch` | `mise` | `starship@1.27.0` | - | no |
| `omarchy` | `preinstalled` | Omarchy owns the Starship configuration. | - | - |
| `bluefin` | `mise` | `starship@1.27.0` | - | no |
| `macos` | `mise` | `starship@1.27.0` | - | no |
| `wsl` | `mise` | `starship@1.27.0` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `starship --version` (expected output: `1.27.0`); (`omarchy`) `starship --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://starship.rs/), [Official documentation](https://starship.rs/config/)

<!-- setupvibe:catalog:end -->

## What it is

Starship is a terminal prompt written in Rust that displays the current directory, Git branch and status, active runtime versions and the exit status of the last command. SetupVibe pins version `1.27.0` as the default prompt on `linux`, `remote`, `macos` and `server`, while leaving it preinstalled on `omarchy`.

## How SetupVibe installs it

Starship has no prior dependencies and follows two paths:

- On **Linux, macOS, WSL and Server** (`linux`, `remote`, `macos`, `server`): runs `mise use --global --yes starship@1.27.0` with `MISE_LOCKFILE=false`, without `sudo`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`policy: system`), preserving Omarchy's default Starship installation and configuration.

The `verify` check runs `starship --version` (expecting `1.27.0` outside Omarchy). On a second run, SetupVibe skips installation when `verify` already passes.

```bash
setupvibe linux install starship --dry-run
setupvibe linux shell apply --dry-run
```

## Where the files go

- **Binary and shim (`linux`, `remote`, `macos`, `server`):** `~/.local/share/mise/installs/starship/1.27.0/` and `~/.local/share/mise/shims/starship`.
- **Binary on `omarchy`:** managed by the distribution (`/usr/bin/starship`).
- **Default configuration:** `~/.config/starship.toml` (created by SetupVibe only if it does not already exist).
- **Managed preset (when `--preset` is passed):** `~/.setupvibe/shell/starship.toml`.

## Practical guide

Check the installed Starship version:

```bash
starship --version
```

Inspect why each prompt module is shown and how long it took to render:

```bash
starship explain
```

Preview the rendered prompt without changing your session:

```bash
starship prompt
```

Apply an official preset directly into `~/.config/starship.toml`:

```bash
starship preset gruvbox-rainbow -o ~/.config/starship.toml
```

Or apply a preset through SetupVibe without overwriting `~/.config/starship.toml`:

```bash
setupvibe linux shell apply --preset gruvbox-rainbow --dry-run
```

## Configuration

During `setupvibe <edition> shell apply`:

- **Without `--preset` (outside Omarchy):** writes the `gruvbox-rainbow` preset to `~/.config/starship.toml` only if the file does not exist yet (never overwrites an existing personal file). For `gruvbox-rainbow`, SetupVibe converts rounded corners `╭`/`╰` to `┌`/`└` and adapts ``/`` separators to ``/`` outside `server`.
- **With `--preset <name>` (including Omarchy):** writes the preset to `~/.setupvibe/shell/starship.toml`, and the managed block in `~/.zshrc` (or `~/.bashrc`) exports `STARSHIP_CONFIG="$HOME/.setupvibe/shell/starship.toml"` if `STARSHIP_CONFIG` is not already set.

The shell block activates Starship with `eval "$(starship init zsh)"`. No `settings.json` key changes Starship directly.

## Remove

On `linux`, `remote`, `macos` and `server`, `remove` runs `mise unuse --global --yes starship`. On Omarchy (`preinstalled`), `remove` refuses removal. `~/.config/starship.toml` and `~/.setupvibe/shell/starship.toml` remain on disk until deleted manually, and the shell block skips Starship when the binary is absent.

```bash
setupvibe linux remove starship --dry-run
```

## Common problems

- **Prompt icons render as empty boxes or question marks:** your terminal font lacks Nerd Font glyphs. Install [Nerd Fonts](nerd-fonts.md) and select `JetBrainsMono Nerd Font` or `FiraCode Nerd Font` in your terminal preferences.
- **Edits in `~/.config/starship.toml` do not show up:** `STARSHIP_CONFIG` may point to `~/.setupvibe/shell/starship.toml` (written by `shell apply --preset`). Check with `echo "$STARSHIP_CONFIG"` and remove `~/.setupvibe/shell/starship.toml` or export `STARSHIP_CONFIG="$HOME/.config/starship.toml"` in `~/.zshrc.local`.

## Links

- [Official website](https://starship.rs/)
- [Configuration documentation](https://starship.rs/config/)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [ZSH](zsh.md), [Nerd Fonts](nerd-fonts.md)
- Concepts: [mise](../../concepts/mise.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
