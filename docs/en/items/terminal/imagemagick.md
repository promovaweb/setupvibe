# ImageMagick

<!-- setupvibe:catalog:start -->

**ImageMagick**: Image cropping and conversion.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |
| `debian` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |
| `mint` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |
| `zorin` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |
| `arch` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |
| `omarchy` | `native` | `imagemagick` | - | no |
| `bluefin` | `brew` | `imagemagick` | - | no |
| `macos` | `brew` | `imagemagick` | - | no |
| `wsl` | `mise` | `conda:imagemagick@7.1.2_31` | - | no |

- **Dependencies:** [mise](../system/mise.md)
- **Verify:** `magick -version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://imagemagick.org/), [Official documentation](https://imagemagick.org/script/command-line-processing.php)

<!-- setupvibe:catalog:end -->

## What it is

ImageMagick converts, resizes, crops and composites images from the command line using the `magick` binary (ImageMagick 7). It is part of the [Documents](../../kits/documents.md) kit and a dependency of [ffmpeg and ImageMagick](media-tools.md), powering cover, thumbnail and figure generation in editorial scripts.

## How SetupVibe installs it

The item declares `mise` in `requires` across all editions and selects the method per system so the `magick` (version 7) binary is available:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin, WSL and Arch Linux):** installs through `mise` using the Conda backend at version `7.1.2_31` (`conda:imagemagick@7.1.2_31`), running `mise use --global --yes conda:imagemagick@7.1.2_31` with `MISE_LOCKFILE=false` and without sudo. The Conda backend provides ImageMagick 7 even on distributions whose APT repositories still ship version 6 (`convert`).
- **`macos` (and `linux` edition on macOS and Bluefin):** installs the `imagemagick` formula with Homebrew (`brew install imagemagick`, no sudo).
- **`omarchy`:** installs `imagemagick` with `omarchy pkg add imagemagick` (no sudo).
- **`linux` (Windows):** installs `ImageMagick.ImageMagick` through `winget`.

Verification runs `magick -version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install imagemagick --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL and Arch (`mise`):** install under `~/.local/share/mise/installs/conda-imagemagick/7.1.2_31/`, shim at `~/.local/share/mise/shims/magick` and entry in `~/.config/mise/config.toml`.
- **macOS and Bluefin (`brew`):** `magick` binary in the Homebrew prefix (`/opt/homebrew/bin`, `/usr/local/bin` or `/home/linuxbrew/.linuxbrew/bin`).
- **Omarchy (`native`):** binary at `/usr/bin/magick`.
- **Windows (`winget`):** default ImageMagick installation folder added to Windows `PATH`.

## Practical guide

Check the installed version and enabled delegates (JPEG, PNG, WebP, SVG):

```bash
magick -version
```

Resize an image while preserving aspect ratio (800 px width):

```bash
magick input.png -resize 800x output.png
```

Crop and center a 400x400 square thumbnail:

```bash
magick input.png -resize 400x400^ -gravity center -extent 400x400 thumb.png
```

Convert from PNG to JPG or WebP:

```bash
magick cover.png cover.jpg
```

List all supported image formats:

```bash
magick -list format
```

Resize a batch of images in the current folder with `mogrify`:

```bash
magick mogrify -resize 50% *.jpg
```

## Configuration

SetupVibe does not write a configuration file for ImageMagick and defines no settings keys for it. To change memory, disk or security policies (such as PDF decoding), inspect active rules with `magick -list policy` and edit the corresponding `policy.xml`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove imagemagick --dry-run
```

If `media-tools` is selected in the inventory, SetupVibe warns that it depends on `imagemagick` and requires `--force` (or removing `media-tools` first). On `mise`-based systems, removal runs `mise unuse --global --yes conda:imagemagick`. On `brew` or `winget` systems, it requires `--include-native`. On `omarchy`, removal is refused because the distribution owns system packages.

## Common problems

- **`magick: command not found` on systems that only have ImageMagick 6 (`convert`):** APT's ImageMagick 6 does not ship `magick`. Verify `mise` shims are in `PATH` with `which magick` and `setupvibe linux doctor`, or reinstall with `setupvibe linux install imagemagick --force`.
- **Security policy error when reading PDF or PS (`attempt to perform an operation not allowed by the security policy`):** some builds disable PDF in `policy.xml`. Inspect with `magick -list policy` or use [Poppler](poppler.md) (`pdftoppm` / `pdftocairo`) to rasterize PDF pages.

## Links

- [Official ImageMagick website](https://imagemagick.org/)
- [Command-line processing documentation](https://imagemagick.org/script/command-line-processing.php)
- [Official ImageMagick repository](https://github.com/ImageMagick/ImageMagick)
- Kit: [Documents](../../kits/documents.md)
- Related item: [ffmpeg and ImageMagick](media-tools.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
