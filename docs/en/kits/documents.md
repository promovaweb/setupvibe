# Documents

<!-- setupvibe:catalog:start -->

**Documents**: Document and media conversion: Pandoc, WeasyPrint, Poppler, Calibre and ImageMagick.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Pandoc](../items/terminal/pandoc.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [WeasyPrint](../items/terminal/weasyprint.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [Poppler](../items/terminal/poppler.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 4 | [xmllint](../items/terminal/xmllint.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [Fontconfig](../items/terminal/fontconfig.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 6 | [Calibre](../items/terminal/calibre.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 7 | [ImageMagick](../items/terminal/imagemagick.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [Playwright Chromium](../items/terminal/playwright-chromium.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [markdownlint-cli](../items/terminal/markdownlint-cli.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `documents` kit assembles the complete CLI pipeline for producing, validating and converting documents, reports, HTML/CSS-styled PDFs, ebooks (EPUB and MOBI) and images. It brings together Pandoc, WeasyPrint, Poppler, `xmllint`, Fontconfig, Calibre (`ebook-convert`), ImageMagick and headless Playwright Chromium.

It is built for authors, technical writers and automated pipelines generating ebooks, documentation, PDFs, covers or batch media conversions.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** complete `setupvibe <edition> init` before installing the kit.
- **Permissions, disk space and network:** several items (`pandoc`, `weasyprint`, `poppler`, `xmllint`, `fontconfig`, `calibre`) are native packages that require `sudo` on Linux (`root` on `server`). `calibre` and `playwright-chromium` download large payloads (hundreds of megabytes), so ensure free disk space and a stable connection.
- **OS compatibility:** on systems without a supported native Calibre package, the catalog marks `calibre` as `unsupported` and shows the reason in the plan.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your machine.

### 1. Inspect the kit

```bash
setupvibe linux bundle show documents
```

The output displays the kit summary, the eight items in install order and the current status of each tool.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install documents --dry-run
```

This lists native packages, the ImageMagick `mise` step and the Playwright Chromium download without modifying the host.

### 3. Read the plan

Check which steps need `sudo` and what each item does:

- **Text and ebook conversion:** [Pandoc](../items/terminal/pandoc.md) converts across Markdown, HTML, DOCX, EPUB and PDF; [WeasyPrint](../items/terminal/weasyprint.md) renders HTML and CSS into editorial PDFs; [Calibre](../items/terminal/calibre.md) provides `ebook-convert` for EPUB and MOBI output; [xmllint](../items/terminal/xmllint.md) validates XML, XHTML and SVG files.
- **Inspection, fonts and media:** [Poppler](../items/terminal/poppler.md) supplies `pdfinfo`, `pdftoppm` and `pdftotext` for inspecting and rasterizing PDFs; [Fontconfig](../items/terminal/fontconfig.md) manages font discovery and caches (`fc-list`, `fc-cache`); [ImageMagick](../items/terminal/imagemagick.md) converts and processes images via `magick`; [Playwright Chromium](../items/terminal/playwright-chromium.md) installs the headless browser for screenshots and page rendering.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install documents
```

If you only need Pandoc and WeasyPrint for PDFs and want to skip the larger Calibre or Chromium downloads, exclude them with `--exclude`:

```bash
setupvibe linux bundle install documents --exclude calibre
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` so `mise` shims (`magick`) and installed binaries load into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Documents** in the **Packages** view and press `Enter`. Press `space` to uncheck items (such as `calibre` or `playwright-chromium`), then press `i` to confirm.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Documents** card (`/inventory/kit-documents`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm tool versions and render a short test PDF in `/tmp`:

```bash
pandoc --version
weasyprint --version
ebook-convert --version
magick --version
printf '<h1>SetupVibe Test</h1>\n' | weasyprint - /tmp/test-doc.pdf
pdfinfo /tmp/test-doc.pdf | head -n 6
```

Remove `/tmp/test-doc.pdf` once you confirm the file renders and `pdfinfo` reads it.

## Remove

Remove items individually, starting with `--dry-run`. For `mise`-managed items (such as `imagemagick`):

```bash
setupvibe linux remove imagemagick --dry-run
setupvibe linux remove imagemagick
```

For native OS packages (`pandoc`, `weasyprint`, `poppler`, `xmllint`, `fontconfig`, `calibre`), pass `--include-native`:

```bash
setupvibe linux remove pandoc --include-native --dry-run
```

**What remains on the machine:** fonts installed manually in `~/.local/share/fonts`, documents and PDFs created in your projects and the browser cache under `~/.cache/ms-playwright` unless deleted manually.

## Common problems

- **PDF rendered by WeasyPrint falls back to the default font:** Fontconfig has not indexed the font or it is missing from `~/.local/share/fonts`. Confirm with `fc-list | grep -i <font-name>` and refresh the cache with `fc-cache -f`.
- **ImageMagick fails on PDF conversion with `not authorized`:** an older distro ImageMagick policy blocks PDF reads. Confirm with `which -a magick` that you are invoking the `mise`-installed binary rather than the restricted OS package.
- **Playwright Chromium fails to launch due to missing shared libraries:** a minimal VPS may lack graphical system libraries. Check with `setupvibe linux doctor` and reinstall with `setupvibe linux install playwright-chromium`.

See also [Kits](../concepts/kits.md) and [Install methods](../concepts/install-methods.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
