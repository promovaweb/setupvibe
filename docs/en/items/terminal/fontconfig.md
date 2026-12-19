# Fontconfig

<!-- setupvibe:catalog:start -->

**Fontconfig**: Font lookup for ebook covers.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `fontconfig` | - | yes |
| `debian` | `native` | `fontconfig` | - | yes |
| `mint` | `native` | `fontconfig` | - | yes |
| `zorin` | `native` | `fontconfig` | - | yes |
| `arch` | `native` | `fontconfig` | - | yes |
| `omarchy` | `native` | `fontconfig` | - | no |
| `bluefin` | `preinstalled` | Included in the Fedora base image (fc-list, fc-cache). | - | - |
| `macos` | `brew` | `fontconfig` | - | no |
| `wsl` | `native` | `fontconfig` | - | yes |

- **Dependencies:** [mise](../system/mise.md)
- **Verify:** `fc-match --version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://www.fontconfig.org/)

<!-- setupvibe:catalog:end -->

## What it is

Fontconfig is the library and CLI suite (`fc-match`, `fc-list`, `fc-cache`) that indexes and resolves installed system fonts by family, weight and style. It belongs to the [Documents](../../kits/documents.md) kit because PDF generators, cover builders and tools like WeasyPrint and Playwright rely on it to pick the right font file.

## How SetupVibe installs it

Fontconfig follows the system package manager version (`distro`) on most platforms, with a Conda build on Windows:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `fontconfig` via `apt-get install -y fontconfig` (requires sudo).
- **`linux` (Arch Linux):** installs `fontconfig` via `pacman -S --needed --noconfirm fontconfig` (requires sudo).
- **`omarchy`:** installs `fontconfig` with `omarchy pkg add fontconfig` (no sudo).
- **`macos` (and `linux` edition on macOS):** installs the `fontconfig` formula via Homebrew (`brew install fontconfig`, no sudo).
- **`linux` (Bluefin/Aurora/Bazzite):** marked as `preinstalled`, as it ships in the Fedora base image (`fc-list`, `fc-cache`).
- **`linux` (Windows):** installs through `mise` using the Conda backend at version `2.18.4` (`conda:fontconfig@2.18.4`), which is why the item declares `mise` in `requires` on `linux`, `remote` and `macos`.

Verification runs `fc-match --version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install fontconfig --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy and Bluefin:** binaries at `/usr/bin/fc-match`, `/usr/bin/fc-list` and `/usr/bin/fc-cache`, global config under `/etc/fonts/` and user cache under `~/.cache/fontconfig/`.
- **macOS:** binaries and configuration under the Homebrew prefix (`/opt/homebrew` or `/usr/local`).
- **Windows (`linux` via `mise`):** install under `%LOCALAPPDATA%\mise\installs` and shims in `%LOCALAPPDATA%\mise\shims`.
- **User fonts:** `~/.local/share/fonts/` (where SetupVibe extracts [Nerd Fonts](../shell/nerd-fonts.md)).

## Practical guide

Check the installed version:

```bash
fc-match --version
```

Check which font file the system resolves for a family (useful to verify fonts for WeasyPrint and Playwright):

```bash
fc-match "Inter"
```

List all registered font families without duplicates:

```bash
fc-list : family | sort -u
```

Rebuild the user font cache after copying `.ttf` or `.otf` files into `~/.local/share/fonts/`:

```bash
fc-cache -f
```

## Configuration

SetupVibe does not edit `/etc/fonts/fonts.conf` or write `~/.config/fontconfig/` files, and defines no settings keys for Fontconfig. For custom user font substitution rules, create `~/.config/fontconfig/fonts.conf`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove fontconfig --dry-run
```

On systems using native packages or Homebrew, SetupVibe refuses removal by default and requires `--include-native` (`setupvibe linux remove fontconfig --include-native`), because many GUI and PDF tools depend on it. On `omarchy` and `bluefin`, removal is refused because the package is part of the OS. On Windows (via `mise`), removal runs `mise unuse --global --yes conda:fontconfig`. Fonts stored in `~/.local/share/fonts/` are never deleted.

## Common problems

- **A newly installed font does not show up in PDFs or `fc-list`:** the Fontconfig cache is stale. Run `fc-cache -f` and verify with `fc-match "<font name>"`.
- **WeasyPrint or a cover generator falls back to a generic font:** run `fc-match "<font name>"` to see what resolves; if it returns DejaVu or another fallback, place the font family in `~/.local/share/fonts/` and refresh the cache.

## Links

- [Official Fontconfig website](https://www.fontconfig.org/)
- [Fontconfig source repository](https://gitlab.freedesktop.org/fontconfig/fontconfig)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [mise](../../concepts/mise.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
