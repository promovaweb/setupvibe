# Nerd Fonts

<!-- setupvibe:catalog:start -->

**Nerd Fonts**: FiraCode and JetBrains Mono Nerd Fonts. On remote machines they belong on the client computer.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `macos` | `3.5.1` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `3.5.1` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `archive` | - | 2 sha256 | no |
| `debian` | `archive` | - | 2 sha256 | no |
| `mint` | `archive` | - | 2 sha256 | no |
| `zorin` | `archive` | - | 2 sha256 | no |
| `arch` | `archive` | - | 2 sha256 | no |
| `omarchy` | `preinstalled` | Omarchy ships JetBrains Mono Nerd Font. | - | - |
| `bluefin` | `archive` | - | 2 sha256 | no |
| `macos` | `archive` | - | 2 sha256 | no |

- **Dependencies:** None.
- **Verify:** `fc-list \| grep -i 'Nerd Font'`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://www.nerdfonts.com/), [Official documentation](https://github.com/ryanoasis/nerd-fonts)

<!-- setupvibe:catalog:end -->

## What it is

Nerd Fonts are monospace developer fonts (`FiraCode` and `JetBrainsMono`) patched with thousands of icons for languages, Git, files and UI elements. SetupVibe includes them so [Starship](starship.md), the SetupVibe TUI, `eza`, `lazygit` and `tmux` render glyphs properly in your terminal.

## How SetupVibe installs it

`nerd-fonts` has no prior dependencies and installs fonts in user space without `sudo`:

- On **Linux and WSL** (`linux`): uses `method: archive` pinned at `3.5.1`. Downloads `FiraCode.zip` and `JetBrainsMono.zip` from official GitHub releases into `~/.setupvibe/tmp/`, checks each file's pinned SHA-256 and extracts with `unzip -o -q` into `~/.local/share/fonts`.
- On **macOS** (`macos`): uses the same SHA-256-verified `archive` method and extracts into `~/Library/Fonts`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`policy: system`) because Omarchy ships JetBrains Mono Nerd Font out of the box.
- On **Windows** (when resolved through the `linux` catalog): uses `winget` with `DEVCOM.JetBrainsMonoNerdFont`.

The `verify` check runs `fc-list | grep -i 'Nerd Font'`. On a second run, SetupVibe skips downloading and extracting when a Nerd Font is already registered in the font cache.

```bash
setupvibe linux install nerd-fonts --dry-run
```

## Where the files go

- **Linux and WSL:** `~/.local/share/fonts/`
- **macOS:** `~/Library/Fonts/`
- **Omarchy:** system fonts directory (`/usr/share/fonts/`)

## Practical guide

Check which Nerd Font families are recognized by the system:

```bash
fc-list | grep -i 'Nerd Font' | head -n 10
```

Refresh the Linux font cache if your terminal does not list the new fonts yet:

```bash
fc-cache -fv
```

List the extracted font files in your user font folder on Linux:

```bash
ls ~/.local/share/fonts | grep -iE 'FiraCode|JetBrains'
```

After installation, select `JetBrainsMono Nerd Font` or `FiraCode Nerd Font` in your terminal emulator settings (Alacritty, Ghostty, Kitty, WezTerm, Terminal or Windows Terminal).

## Configuration

SetupVibe does not edit your terminal emulator's configuration. In SetupVibe's TUI, `tui.icons` in `settings.json` (default `true`) enables Nerd Font icons; if your terminal does not have a Nerd Font configured, switch to plain symbols with:

```bash
setupvibe linux config set tui.icons false
```

## Remove

Because `nerd-fonts` uses `method: archive` (or `preinstalled` on Omarchy), `remove` refuses automatic removal so it does not delete personal fonts from your fonts directory. To remove manually on Linux, delete `FiraCode*` and `JetBrainsMono*` from `~/.local/share/fonts/` and run `fc-cache -fv`.

```bash
setupvibe linux remove nerd-fonts --dry-run
```

## Common problems

- **`fc-list` does not show the fonts right after extracting on Linux:** Fontconfig's cache has not been refreshed or `fontconfig` is missing. Run `fc-cache -fv` and rerun `fc-list | grep -i 'Nerd Font'`.
- **Icons remain broken even after installing the fonts:** installing fonts on a remote Linux host does not change the font of your local terminal emulator (on macOS or Windows). Set `JetBrainsMono Nerd Font` in your local terminal or disable TUI icons with `setupvibe linux config set tui.icons false`.

## Links

- [Official website](https://www.nerdfonts.com/)
- [Official repository](https://github.com/ryanoasis/nerd-fonts)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [Starship](starship.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Configuration](../../concepts/configuration.md)
- Command reference: [Linux CLI (`config`)](../../../../linux/docs/en/cli.md#bin-config)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
