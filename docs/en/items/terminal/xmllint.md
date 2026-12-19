# xmllint

<!-- setupvibe:catalog:start -->

**xmllint**: XML validation for EPUB files.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `libxml2-utils` | - | yes |
| `debian` | `native` | `libxml2-utils` | - | yes |
| `mint` | `native` | `libxml2-utils` | - | yes |
| `zorin` | `native` | `libxml2-utils` | - | yes |
| `arch` | `native` | `libxml2` | - | yes |
| `omarchy` | `native` | `libxml2` | - | no |
| `bluefin` | `preinstalled` | Included in the Fedora base image as /usr/bin/xmllint. | - | - |
| `macos` | `preinstalled` | Included in macOS as /usr/bin/xmllint. | - | - |
| `wsl` | `native` | `libxml2-utils` | - | yes |

- **Dependencies:** [mise](../system/mise.md)
- **Verify:** `xmllint --version`
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://gitlab.gnome.org/GNOME/libxml2)

<!-- setupvibe:catalog:end -->

## What it is

`xmllint`, shipped as part of `libxml2`, checks whether XML and XHTML files are well-formed, formats indentation and validates documents against XSD or DTD schemas. It belongs to the [Documents](../../kits/documents.md) kit to validate internal files inside EPUB packages (`META-INF/container.xml`, `content.opf` and XHTML chapters).

## How SetupVibe installs it

`xmllint` follows the native or preinstalled system package (`distro`) on Linux and macOS, and uses Conda through `mise` on Windows:

- **`linux`, `remote` and `server` (Debian, Ubuntu, Mint, Zorin and WSL):** installs `libxml2-utils` with `apt-get install -y libxml2-utils` (requires sudo).
- **`linux` (Arch Linux):** installs `libxml2` with `pacman -S --needed --noconfirm libxml2` (requires sudo).
- **`omarchy`:** installs `libxml2` with `omarchy pkg add libxml2` (no sudo).
- **`macos` and `bluefin` (`macos` and `linux` editions):** marked as `preinstalled`, as `/usr/bin/xmllint` ships with macOS and the Fedora base image.
- **`linux` (Windows):** installs through `mise` using the Conda backend at version `2.13.9` (`conda:libxml2@2.13.9`), which is why the item declares `mise` in `requires` on `linux`, `remote` and `macos`.

Verification runs `xmllint --version`. On a second run, if the command already exits with 0, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install xmllint --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy, macOS and Bluefin:** binary at `/usr/bin/xmllint`.
- **Windows (`linux` via `mise`):** install under `%LOCALAPPDATA%\mise\installs` and shim in `%LOCALAPPDATA%\mise\shims`.

## Practical guide

Check the linked `libxml2` version:

```bash
xmllint --version
```

Check whether an XML file is well-formed without printing its contents (`--noout`):

```bash
xmllint --noout file.xml
```

Pretty-print and indent an XML file:

```bash
xmllint --format file.xml
```

Inspect and format an EPUB container manifest combined with `unzip`:

```bash
unzip -p book.epub META-INF/container.xml | xmllint --format -
```

Validate an XML file against an XSD schema:

```bash
xmllint --noout --schema schema.xsd file.xml
```

## Configuration

`xmllint` has no persistent configuration file and SetupVibe defines no settings keys for it. You can control indentation for `--format` through the `XMLLINT_INDENT` environment variable.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove xmllint --dry-run
```

On systems using native packages (`apt-get` or `pacman`), SetupVibe protects the package by default and requires `--include-native` (`setupvibe linux remove xmllint --include-native`). On Arch Linux, avoid removing `libxml2` because many system packages depend on the library. On `macos`, `bluefin` and `omarchy`, removal is refused because the binary belongs to the OS. On Windows (via `mise`), removal runs `mise unuse --global --yes conda:libxml2`.

## Common problems

- **Failure fetching an external DTD or entity during validation:** network lookups fail offline or under `--nonet`. Use `--noout` to verify well-formedness without fetching remote DTDs.
- **Full XML contents flood the terminal during checks:** pass `--noout` so `xmllint` prints only errors and exits non-zero when invalid.

## Links

- [Official libxml2 repository](https://gitlab.gnome.org/GNOME/libxml2)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [mise](../../concepts/mise.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
