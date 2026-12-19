# ffmpeg and ImageMagick

<!-- setupvibe:catalog:start -->

**ffmpeg and ImageMagick**: Audio, video and image conversion.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | - |
| `macos` | `distro` | `distro` | optional | - |
| `omarchy` | `distro` | `distro` | optional | - |
| `linux` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ffmpeg` | - | yes |
| `debian` | `native` | `ffmpeg` | - | yes |
| `mint` | `native` | `ffmpeg` | - | yes |
| `zorin` | `native` | `ffmpeg` | - | yes |
| `arch` | `native` | `ffmpeg` | - | yes |
| `omarchy` | `native` | `ffmpeg` | - | no |
| `bluefin` | `brew` | `ffmpeg` | - | no |
| `macos` | `brew` | `ffmpeg` | - | no |
| `wsl` | `native` | `ffmpeg` | - | yes |

- **Dependencies:** [ImageMagick](./imagemagick.md)
- **Verify:** `ffmpeg -version`
- **Kits:** None.
- **Official links:** [Official website](https://ffmpeg.org/), [Official documentation](https://ffmpeg.org/documentation.html)

<!-- setupvibe:catalog:end -->

## What it is

The `media-tools` item is a group that installs the two core command-line media processing tools:

- **`ffmpeg`:** converts, trims, resizes, extracts tracks and transcodes audio and video (installed directly by this item, along with `ffprobe`).
- **[ImageMagick](imagemagick.md) (`magick`):** converts, crops and resizes images (pulled in automatically through `requires: ["imagemagick"]`).

Together they cover video, audio and image conversions without opening a GUI application.

## How SetupVibe installs it

Before installing `ffmpeg`, SetupVibe resolves the `imagemagick` dependency (which in turn requires `mise` where applicable). It then installs `ffmpeg` at the system package manager version (`distro`):

- **`linux` and `remote` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `ffmpeg` with `apt-get install -y ffmpeg` (requires sudo).
- **`linux` (Arch Linux):** installs `ffmpeg` with `pacman -S --needed --noconfirm ffmpeg` (requires sudo).
- **`omarchy`:** installs `ffmpeg` with `omarchy pkg add ffmpeg` (no sudo).
- **`macos` (and `linux` edition on macOS and Bluefin):** installs the `ffmpeg` formula via Homebrew (`brew install ffmpeg`, no sudo).
- **`linux` (Windows):** installs `Gyan.FFmpeg` through `winget`.

Verification for this item runs `ffmpeg -version` (ImageMagick has its own `magick -version` check on the `imagemagick` item). On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install media-tools --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** `ffmpeg` and `ffprobe` binaries in `/usr/bin/`.
- **macOS and Bluefin:** binaries under the Homebrew prefix (`/opt/homebrew/bin`, `/usr/local/bin` or `/home/linuxbrew/.linuxbrew/bin`).
- **Windows:** folder installed by `winget` (`Gyan.FFmpeg`) added to `PATH`.
- **ImageMagick:** follows the paths documented on the [ImageMagick](imagemagick.md) page.

## Practical guide

Check the installed versions of both tools in the group:

```bash
ffmpeg -version
magick -version
```

Convert a MOV video to MP4:

```bash
ffmpeg -i input.mov output.mp4
```

Extract only the audio track from a video:

```bash
ffmpeg -i video.mp4 -vn audio.m4a
```

Resize a photo to a maximum width of 1200 px with ImageMagick:

```bash
magick photo.jpg -resize 1200x photo-1200.jpg
```

Convert a PNG image to WebP:

```bash
magick photo.png photo.webp
```

List the formats supported by `ffmpeg`:

```bash
ffmpeg -formats
```

## Configuration

SetupVibe does not write a configuration file for `ffmpeg` or `media-tools` and defines no settings keys for it.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove media-tools --dry-run
```

Because `ffmpeg` is installed through the system package manager (`apt-get`, `pacman`, `brew` or `winget`), SetupVibe protects it by default and requires `--include-native` (`setupvibe linux remove media-tools --include-native`). On `omarchy`, removal is refused because the distribution owns system packages. Removing `media-tools` removes only `ffmpeg`; `imagemagick` stays installed until you remove it separately with `setupvibe linux remove imagemagick`.

## Common problems

- **Missing codec when transcoding (`Unknown encoder`):** the distribution build may omit proprietary encoders. Check available encoders with `ffmpeg -encoders | grep <codec>` or pick a supported open codec (such as `libx264` or `libvpx-vp9`).
- **`magick` not found even though `ffmpeg` works:** the `imagemagick` item failed or `mise` shims are not in `PATH`. Run `setupvibe linux check` and `setupvibe linux install imagemagick`.

## Links

- [Official ffmpeg website](https://ffmpeg.org/)
- [ffmpeg documentation](https://ffmpeg.org/documentation.html)
- [Official ImageMagick website](https://imagemagick.org/)
- Included dependency: [ImageMagick](imagemagick.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
