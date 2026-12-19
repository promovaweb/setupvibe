# WeasyPrint

<!-- setupvibe:catalog:start -->

**WeasyPrint**: PDF rendering from HTML and CSS.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `weasyprint` | - | yes |
| `debian` | `native` | `weasyprint` | - | yes |
| `mint` | `native` | `weasyprint` | - | yes |
| `zorin` | `native` | `weasyprint` | - | yes |
| `arch` | `native` | `python-weasyprint` | - | yes |
| `omarchy` | `native` | `python-weasyprint` | - | no |
| `bluefin` | `brew` | `weasyprint` | - | no |
| `macos` | `brew` | `weasyprint` | - | no |
| `wsl` | `native` | `weasyprint` | - | yes |

- **Dependencies:** [mise](../system/mise.md)
- **Verify:** `weasyprint --version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://weasyprint.org/), [Official documentation](https://doc.courtbouillon.org/weasyprint/stable/)

<!-- setupvibe:catalog:end -->

## What it is

WeasyPrint converts HTML pages and CSS stylesheets into paginated PDF files, supporting `@page` rules, margins, headers, footers and system fonts. It is part of the [Documents](../../kits/documents.md) kit for rendering final ebook and workbook PDFs.

## How SetupVibe installs it

WeasyPrint tracks the system package manager version (`distro`) on Linux and macOS, and uses Conda through `mise` on Windows:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `weasyprint` with `apt-get install -y weasyprint` (requires sudo).
- **`linux` (Arch Linux):** installs `python-weasyprint` with `pacman -S --needed --noconfirm python-weasyprint` (requires sudo).
- **`omarchy`:** installs `python-weasyprint` with `omarchy pkg add python-weasyprint` (no sudo).
- **`macos` (and `linux` edition on macOS and Bluefin):** installs the `weasyprint` formula via Homebrew (`brew install weasyprint`, no sudo).
- **`linux` (Windows):** installs through `mise` using the Conda backend at version `69.0` (`conda:weasyprint@69.0`), which is why the item declares `mise` in `requires` on `linux`, `remote` and `macos`.

Verification runs `weasyprint --version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install weasyprint --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** executable at `/usr/bin/weasyprint` and Python modules under the system `site-packages` directory.
- **macOS and Bluefin:** executable in the Homebrew prefix (`/opt/homebrew/bin/weasyprint`, `/usr/local/bin/weasyprint` or `/home/linuxbrew/.linuxbrew/bin/weasyprint`).
- **Windows (`linux` via `mise`):** install under `%LOCALAPPDATA%\mise\installs` and shim in `%LOCALAPPDATA%\mise\shims`.

## Practical guide

Check the installed version:

```bash
weasyprint --version
```

Generate a PDF from a local HTML file:

```bash
weasyprint page.html page.pdf
```

Apply an extra CSS stylesheet during rendering:

```bash
weasyprint -s style.css page.html page.pdf
```

Force the `print` media type to apply `@media print` rules:

```bash
weasyprint -m print page.html page.pdf
```

Produce a PDF/A-3B compliant archive file:

```bash
weasyprint --pdf-variant pdf/a-3b page.html page.pdf
```

## Configuration

WeasyPrint has no persistent configuration file and SetupVibe defines no settings keys for it. Font resolution relies on [Fontconfig](fontconfig.md) on the system.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove weasyprint --dry-run
```

On systems using native packages or Homebrew, SetupVibe protects the package by default and requires `--include-native` (`setupvibe linux remove weasyprint --include-native`). On `omarchy`, removal is refused because the distribution owns system packages. On Windows (via `mise`), removal runs `mise unuse --global --yes conda:weasyprint`.

## Common problems

- **Custom fonts do not appear in the generated PDF:** WeasyPrint queries the [Fontconfig](fontconfig.md) cache. Confirm the font resolves with `fc-match "<font name>"` and refresh the cache with `fc-cache -f`.
- **Missing Pango/Cairo/GObject shared library errors:** ensure the full package was installed via SetupVibe by running `setupvibe linux install weasyprint --force` and inspect runtime libraries with `weasyprint --info`.

## Links

- [Official WeasyPrint website](https://weasyprint.org/)
- [WeasyPrint documentation](https://doc.courtbouillon.org/weasyprint/stable/)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [mise](../../concepts/mise.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
