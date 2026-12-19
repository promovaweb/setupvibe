# UnZip

<!-- setupvibe:catalog:start -->

**UnZip**: EPUB archive inspection.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `unzip` | - | yes |
| `debian` | `native` | `unzip` | - | yes |
| `mint` | `native` | `unzip` | - | yes |
| `zorin` | `native` | `unzip` | - | yes |
| `arch` | `native` | `unzip` | - | yes |
| `omarchy` | `native` | `unzip` | - | no |
| `bluefin` | `preinstalled` | Included in the Fedora base image as /usr/bin/unzip. | - | - |
| `macos` | `preinstalled` | Included in macOS as /usr/bin/unzip. | - | - |
| `wsl` | `native` | `unzip` | - | yes |

- **Dependencies:** None.
- **Verify:** `unzip -v`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://infozip.sourceforge.net/)

<!-- setupvibe:catalog:end -->

## What it is

UnZip (`unzip`) lists, tests and extracts ZIP archives. It is part of the [Base](../../kits/base.md) kit because SetupVibe itself runs `unzip -o -q` for items installed through the `archive` method (such as [Nerd Fonts](../shell/nerd-fonts.md)) and because EPUB files are ZIP packages inspected during ebook checks.

## How SetupVibe installs it

UnZip tracks the system package manager version (`distro`) with no extra dependencies required before it:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `unzip` with `apt-get install -y unzip` (requires sudo).
- **`linux` (Arch Linux):** installs `unzip` with `pacman -S --needed --noconfirm unzip` (requires sudo).
- **`omarchy`:** installs `unzip` with `omarchy pkg add unzip` (no sudo).
- **`macos` and `bluefin` (`macos` and `linux` editions):** marked as `preinstalled`, as `/usr/bin/unzip` ships with macOS and the Fedora base image.
- **`linux` (Windows):** installs `GnuWin32.UnZip` through `winget`.

Verification runs `unzip -v`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install unzip --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy, macOS and Bluefin:** binary at `/usr/bin/unzip`.
- **Windows:** folder installed by `winget` (`GnuWin32.UnZip`) added to `PATH`.

## Practical guide

Check the installed version and build details:

```bash
unzip -v
```

List files inside a ZIP archive or EPUB ebook without extracting:

```bash
unzip -l book.epub
```

Extract all contents into a target directory:

```bash
unzip archive.zip -d output
```

Print a single entry to standard output (useful for inspecting EPUB metadata with `xmllint`):

```bash
unzip -p book.epub META-INF/container.xml
```

Test archive integrity without writing files to disk:

```bash
unzip -t archive.zip
```

## Configuration

UnZip has no persistent configuration file and SetupVibe defines no settings keys for it.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove unzip --dry-run
```

Because UnZip is installed through the system package manager (`apt-get`, `pacman` or `winget`), SetupVibe protects it by default and requires `--include-native` (`setupvibe linux remove unzip --include-native`). On `macos`, `bluefin` and `omarchy`, removal is refused because the binary belongs to the OS. Keep in mind that `archive`-based items (such as `nerd-fonts`) require `unzip`.

## Common problems

- **Extracting `nerd-fonts` or another `archive` item fails (`unzip: not found`):** install `unzip` first with `setupvibe linux install unzip` and retry the item.
- **Accented filenames look garbled in ZIPs created on Windows:** pass `-O cp850` or `-O utf-8` where supported, or inspect filenames first with `unzip -l`.

## Links

- [Official Info-ZIP (UnZip) website](https://infozip.sourceforge.net/)
- Kit: [Base](../../kits/base.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
