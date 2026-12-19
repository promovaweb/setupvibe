# qrcode

<!-- setupvibe:catalog:start -->

**qrcode**: `qr` command to print QR codes in the terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `8.2` | `exact` | optional | - |
| `macos` | `8.2` | `exact` | optional | - |
| `linux` | `8.2` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:qrcode@8.2` | - | no |
| `debian` | `mise` | `pipx:qrcode@8.2` | - | no |
| `mint` | `mise` | `pipx:qrcode@8.2` | - | no |
| `zorin` | `mise` | `pipx:qrcode@8.2` | - | no |
| `arch` | `mise` | `pipx:qrcode@8.2` | - | no |
| `bluefin` | `mise` | `pipx:qrcode@8.2` | - | no |
| `macos` | `mise` | `pipx:qrcode@8.2` | - | no |
| `wsl` | `mise` | `pipx:qrcode@8.2` | - | no |

- **Dependencies:** [uv](../languages/uv.md)
- **Verify:** `qr --help`
- **Kits:** None.
- **Official links:** [Official website](https://github.com/lincolnloop/python-qrcode)

<!-- setupvibe:catalog:end -->

## What it is

The `qrcode` (`python-qrcode`) package provides the `qr` command, which prints QR codes right in the terminal or exports PNG and SVG images from any text or URL. It helps move links from a machine to a phone or generate codes in scripts without calling external services.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `qrcode` through `mise` using the `pipx` backend at the pinned version `8.2` (`pipx:qrcode@8.2`), running `mise use --global --yes pipx:qrcode@8.2` with `MISE_LOCKFILE=false` and without sudo. The item declares `uv` in `requires`, so SetupVibe installs `uv` first to create the isolated Python tool environment.

Verification runs `qr --help` and checks for exit code 0. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install qrcode --dry-run
```

## Where the files go

- **Install and shim (`linux`, `remote` and `macos`):** isolated environment under `~/.local/share/mise/installs/pipx-qrcode/8.2/`, shim at `~/.local/share/mise/shims/qr` and global entry in `~/.config/mise/config.toml`.

## Practical guide

Check available options for `qr`:

```bash
qr --help
```

Print a scannable QR code directly in the terminal:

```bash
qr "https://promovaweb.com"
```

Save the QR code as an SVG file (no Pillow dependency required):

```bash
qr "https://promovaweb.com" --factory=svg --output=site.svg
```

Generate a QR code with the highest error correction level (`H`):

```bash
qr "https://promovaweb.com" --error-correction=H --factory=svg --output=site-h.svg
```

## Configuration

`qrcode` has no persistent configuration file and SetupVibe defines no settings keys for it. All behavior is controlled via command-line flags on `qr`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove qrcode --dry-run
```

Removal runs `mise unuse --global --yes pipx:qrcode`, removing the package and its `qr` shim from `mise`. Items adopted from a previous installation require `--force`.

## Common problems

- **Error exporting PNG (`ModuleNotFoundError: No module named 'PIL'`):** the base `qrcode` package supports terminal ASCII and SVG without extra libraries, whereas PNG needs Pillow (`pil`). Use `--factory=svg --output=code.svg` and convert to PNG with `magick code.svg code.png` from [ImageMagick](imagemagick.md) if needed.
- **QR code wraps or looks distorted in the terminal:** the terminal window is narrower than the encoded matrix. Widen the terminal or write an SVG file with `--factory=svg`.
- **Install fails because `uv` is missing:** confirm with `uv --version` and install `uv` first with `setupvibe linux install uv`.

## Links

- [Official python-qrcode repository](https://github.com/lincolnloop/python-qrcode)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
