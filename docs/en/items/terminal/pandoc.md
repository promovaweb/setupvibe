# Pandoc

<!-- setupvibe:catalog:start -->

**Pandoc**: Markdown conversion to HTML and EPUB.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `pandoc` | - | yes |
| `debian` | `native` | `pandoc` | - | yes |
| `mint` | `native` | `pandoc` | - | yes |
| `zorin` | `native` | `pandoc` | - | yes |
| `arch` | `native` | `pandoc-cli` | - | yes |
| `omarchy` | `native` | `pandoc-cli` | - | no |
| `bluefin` | `brew` | `pandoc` | - | no |
| `macos` | `brew` | `pandoc` | - | no |
| `wsl` | `native` | `pandoc` | - | yes |

- **Dependencies:** None.
- **Verify:** `pandoc --version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://pandoc.org/), [Official documentation](https://pandoc.org/MANUAL.html)

<!-- setupvibe:catalog:end -->

## What it is

Pandoc is a universal command-line document converter that transforms Markdown into HTML, EPUB, DOCX, LaTeX and dozens of other formats. It is part of the [Documents](../../kits/documents.md) kit as the foundation for building ebooks, workbooks and manuals.

## How SetupVibe installs it

Pandoc tracks the system package manager version (`distro`), with no pinned release number and no extra dependencies required before it:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `pandoc` with `apt-get install -y pandoc` (requires sudo).
- **`linux` (Arch Linux):** installs `pandoc-cli` with `pacman -S --needed --noconfirm pandoc-cli` (requires sudo).
- **`omarchy`:** installs `pandoc-cli` with `omarchy pkg add pandoc-cli` (no sudo).
- **`macos` (and `linux` edition on macOS and Bluefin):** installs the `pandoc` formula via Homebrew (`brew install pandoc`, no sudo).
- **`linux` (Windows):** installs `JohnMacFarlane.Pandoc` through `winget`.

Verification runs `pandoc --version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install pandoc --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** binary at `/usr/bin/pandoc` and default data under `/usr/share/pandoc/`.
- **macOS and Bluefin:** binary in the Homebrew prefix (`/opt/homebrew/bin/pandoc`, `/usr/local/bin/pandoc` or `/home/linuxbrew/.linuxbrew/bin/pandoc`).
- **Windows:** folder installed by `winget` (`JohnMacFarlane.Pandoc`) added to `PATH`.
- **User templates and filters:** `~/.local/share/pandoc/`, created only if you store custom templates or Lua filters.

## Practical guide

Check the installed version:

```bash
pandoc --version
```

Convert a Markdown file to HTML:

```bash
pandoc book.md -o book.html
```

Build an EPUB ebook from Markdown:

```bash
pandoc book.md -o book.epub
```

Convert Markdown to Word (DOCX):

```bash
pandoc book.md -o book.docx
```

Apply a custom HTML template during conversion:

```bash
pandoc book.md --template=template.html -o book.html
```

List supported input and output formats:

```bash
pandoc --list-input-formats
pandoc --list-output-formats | head
```

## Configuration

SetupVibe does not write a configuration file for Pandoc and defines no settings keys for it. Custom templates, Lua filters and `defaults` files can live under `~/.local/share/pandoc/` or be passed with flags (`--defaults`, `--template`).

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove pandoc --dry-run
```

Because Pandoc is installed through the system package manager (`apt-get`, `pacman`, `brew` or `winget`), SetupVibe protects it by default and requires `--include-native` (`setupvibe linux remove pandoc --include-native`). On `omarchy`, removal is refused because the distribution owns system packages. Personal files in `~/.local/share/pandoc/` are kept.

## Common problems

- **Error when outputting PDF directly (`pdflatex not found`):** Pandoc defaults to LaTeX for `.pdf`, whereas the [Documents](../../kits/documents.md) kit builds PDFs from HTML/CSS with [WeasyPrint](weasyprint.md). Pass `--pdf-engine=weasyprint` (for example `pandoc book.md --pdf-engine=weasyprint -o book.pdf`) or convert to HTML first and pass it to `weasyprint`.
- **Flag differences between APT's version and upstream docs:** LTS distributions may ship an older Pandoc release. Check your version with `pandoc --version` and supported flags with `pandoc --help`.

## Links

- [Official Pandoc website](https://pandoc.org/)
- [Official Pandoc manual](https://pandoc.org/MANUAL.html)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
