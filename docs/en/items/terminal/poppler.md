# Poppler

<!-- setupvibe:catalog:start -->

**Poppler**: PDF text, fonts and page images.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `poppler-utils` | - | yes |
| `debian` | `native` | `poppler-utils` | - | yes |
| `mint` | `native` | `poppler-utils` | - | yes |
| `zorin` | `native` | `poppler-utils` | - | yes |
| `arch` | `native` | `poppler` | - | yes |
| `omarchy` | `native` | `poppler` | - | no |
| `bluefin` | `brew` | `poppler` | - | no |
| `macos` | `brew` | `poppler` | - | no |
| `wsl` | `native` | `poppler-utils` | - | yes |

- **Dependencies:** None.
- **Verify:** `pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v` (expected output: `^pdftocairo version`)
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://poppler.freedesktop.org/)

<!-- setupvibe:catalog:end -->

## What it is

Poppler is the PDF rendering library and command-line toolset (`pdftocairo`, `pdfunite`, `pdftoppm`, `pdffonts`, `pdftotext` and `pdfinfo`). It is part of the [Documents](../../kits/documents.md) kit for rasterizing PDF pages to images, merging files, extracting text and auditing embedded fonts.

## How SetupVibe installs it

Poppler tracks the system package manager version (`distro`), with no pinned release number and no extra dependencies required before it:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `poppler-utils` with `apt-get install -y poppler-utils` (requires sudo).
- **`linux` (Arch Linux):** installs `poppler` with `pacman -S --needed --noconfirm poppler` (requires sudo).
- **`omarchy`:** installs `poppler` with `omarchy pkg add poppler` (no sudo).
- **`macos` (and `linux` edition on macOS and Bluefin):** installs the `poppler` formula via Homebrew (`brew install poppler`, no sudo).
- **`linux` (Windows):** installs `oschwartz10612.Poppler` through `winget`.

Verification runs `pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v` and matches `^pdftocairo version` in the output. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install poppler --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** binaries in `/usr/bin/` (`pdftocairo`, `pdfunite`, `pdftoppm`, `pdffonts`, `pdftotext`, `pdfinfo`).
- **macOS and Bluefin:** binaries in the Homebrew prefix (`/opt/homebrew/bin`, `/usr/local/bin` or `/home/linuxbrew/.linuxbrew/bin`).
- **Windows:** binaries installed by `winget` (`oschwartz10612.Poppler`) added to `PATH`.

## Practical guide

Verify all four binaries checked by SetupVibe:

```bash
pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v
```

Render the first page of a PDF as a PNG image (useful for thumbnails and layout checks):

```bash
pdftoppm -png -f 1 -l 1 file.pdf cover
```

Merge two or more PDF files into one:

```bash
pdfunite part1.pdf part2.pdf combined.pdf
```

List the fonts used in a PDF and whether they are embedded:

```bash
pdffonts file.pdf
```

Extract plain text from a PDF to standard output:

```bash
pdftotext file.pdf -
```

## Configuration

Poppler has no persistent configuration file and SetupVibe defines no settings keys for it.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove poppler --dry-run
```

Because Poppler is installed through the system package manager (`apt-get`, `pacman`, `brew` or `winget`), SetupVibe protects it by default and requires `--include-native` (`setupvibe linux remove poppler --include-native`). On `omarchy`, removal is refused because the distribution owns system packages.

## Common problems

- **Fonts look substituted when rendering pages with `pdftoppm` or `pdftocairo`:** the font is not embedded in the PDF and is missing locally. Check with `pdffonts file.pdf` (the `emb` column) and inspect local fonts with `fc-match` from [Fontconfig](fontconfig.md).
- **`pdfunite` refuses an encrypted PDF:** Poppler cannot merge password-protected PDFs without credentials. Inspect encryption metadata with `pdfinfo file.pdf`.

## Links

- [Official Poppler website](https://poppler.freedesktop.org/)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
