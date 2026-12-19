# Calibre

<!-- setupvibe:catalog:start -->

**Calibre**: Conversion to MOBI with ebook-convert.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `calibre` | - | yes |
| `debian` | `native` | `calibre` | - | yes |
| `mint` | `native` | `calibre` | - | yes |
| `zorin` | `native` | `calibre` | - | yes |
| `arch` | `native` | `calibre` | - | yes |
| `omarchy` | `native` | `calibre` | - | no |
| `bluefin` | `unsupported` | Install Calibre from Flathub (com.calibre_ebook.calibre) in Bazaar or the software center; Homebrew casks are macOS only. | - | - |
| `macos` | `brew` | cask `calibre` | - | no |
| `wsl` | `native` | `calibre` | - | yes |

- **Dependencies:** None.
- **Verify:** `ebook-convert --version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://calibre-ebook.com/), [Official documentation](https://manual.calibre-ebook.com/)

<!-- setupvibe:catalog:end -->

## What it is

Calibre manages ebook libraries and ships `ebook-convert`, a CLI tool that converts EPUB files into MOBI, AZW3, PDF and other formats. It is part of the [Documents](../../kits/documents.md) kit to automate ebook conversion in publishing workflows.

## How SetupVibe installs it

Calibre tracks the system package manager version (`distro`) with no pinned release number and requires no prior dependencies:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `calibre` via `apt-get install -y calibre` (requires sudo).
- **`linux` (Arch Linux):** installs `calibre` via `pacman -S --needed --noconfirm calibre` (requires sudo) and then runs the extra step `calibre:python-wrappers`. Because the Arch package ships executables under `/usr/bin` with `#!/usr/bin/env python3`, they break when `mise`'s Python comes ahead of `/usr/bin` in `PATH`. SetupVibe writes managed wrappers in `~/.local/bin/<tool>` for the 20 Calibre executables (including `calibre`, `ebook-convert`, `calibredb`, `ebook-meta`, `ebook-polish` and `ebook-viewer`) that invoke `/usr/bin/python3` directly, leaving any pre-existing non-SetupVibe files untouched.
- **`omarchy`:** installs `calibre` with `omarchy pkg add calibre` (no sudo).
- **`macos` (and `linux` edition on macOS):** installs the `calibre` cask with Homebrew (`brew install --cask calibre`, no sudo).
- **`linux` (Windows):** installs `calibre.calibre` through `winget`.
- **`linux` (Bluefin/Aurora/Bazzite):** marked as `unsupported` because Homebrew casks are macOS-only; the message directs you to install `com.calibre_ebook.calibre` from Flathub (Bazaar or software center).

Verification runs `ebook-convert --version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install calibre --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** system binaries under `/usr/bin/` (including `/usr/bin/ebook-convert`) and libraries under `/usr/lib/calibre/`.
- **Arch Linux (SetupVibe wrappers):** managed scripts in `~/.local/bin/` (such as `~/.local/bin/ebook-convert`, `~/.local/bin/calibre` and `~/.local/bin/calibredb`) containing `# Managed by SetupVibe: system-python-wrapper (calibre)` and executing `/usr/bin/python3`.
- **macOS:** app bundle at `/Applications/calibre.app` with CLI binaries linked in the Homebrew prefix.
- **User configuration:** `~/.config/calibre/` on Linux and `~/Library/Preferences/calibre/` on macOS.

## Practical guide

Check that the command-line converter works:

```bash
ebook-convert --version
```

Convert an EPUB file to MOBI:

```bash
ebook-convert book.epub book.mobi
```

Convert an EPUB while setting a custom cover image:

```bash
ebook-convert book.epub book.mobi --cover cover.jpg
```

Generate a PDF from an EPUB:

```bash
ebook-convert book.epub book.pdf
```

Inspect format-specific options for a given input and output pair:

```bash
ebook-convert book.epub book.mobi --help
```

## Configuration

SetupVibe does not edit Calibre's internal preferences and defines no settings keys for it. On Arch Linux, the only managed files are the `~/.local/bin` wrappers that keep Calibre running on the system Python (`/usr/bin/python3`) when `mise` is active on `PATH`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove calibre --dry-run
```

Because Calibre is installed through the system package manager (`apt-get`, `pacman`, `brew` or `winget`), SetupVibe protects it by default and requires `--include-native` (`setupvibe linux remove calibre --include-native`). On Arch Linux, that removal also deletes the managed `~/.local/bin` wrappers without touching files lacking SetupVibe's marker. On `omarchy`, removal is refused because the distribution owns system packages. Ebook libraries and files under `~/.config/calibre/` are kept.

## Common problems

- **`ModuleNotFoundError` when running `ebook-convert` on Arch Linux with `mise` active:** `/usr/bin/ebook-convert` picked up `mise`'s Python instead of `/usr/bin/python3`. Confirm with `which ebook-convert` and `head -n 2 ~/.local/bin/ebook-convert`. Recreate the wrappers with `setupvibe linux install calibre --force` and make sure `~/.local/bin` precedes `mise` shims in `PATH`.
- **Calibre skipped as unsupported on Bluefin:** Homebrew casks do not run on Linux. Install `com.calibre_ebook.calibre` from Flathub instead.
- **`ebook-convert` not found on macOS after installing the cask:** check that the Homebrew bin folder (`/opt/homebrew/bin` or `/usr/local/bin`) is on `PATH` and run `setupvibe macos check`.

## Links

- [Official Calibre website](https://calibre-ebook.com/)
- [Calibre User Manual](https://manual.calibre-ebook.com/)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [mise](../../concepts/mise.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
