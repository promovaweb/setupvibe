# PHP build dependencies

<!-- setupvibe:catalog:start -->

**PHP build dependencies**: Libraries that mise needs to compile PHP and its extensions.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | - |
| `macos` | `distro` | `distro` | optional | - |
| `omarchy` | `distro` | `distro` | optional | - |
| `linux` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | yes |
| `debian` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | yes |
| `mint` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | yes |
| `zorin` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | yes |
| `arch` | `native` | `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs`, `imagemagick`, `libyaml` | - | yes |
| `omarchy` | `native` | `base-devel`, `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs`, `imagemagick`, `libyaml` | - | no |
| `bluefin` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libpq`, `imagemagick`, `libyaml` | - | no |
| `macos` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libiconv`, `libpq`, `imagemagick`, `libyaml` | - | no |
| `wsl` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | yes |

- **Dependencies:** [Build dependencies](./build-deps.md)
- **Verify:** (`remote`, `macos`, `linux`) `command -v re2c >/dev/null && { [ "$(uname)" = Darwin ] \|\| pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium; } && echo ok` (expected output: `ok`); (`omarchy`) `m=$(pacman -T base-devel autoconf bison re2c pkgconf libxml2 openssl icu libzip oniguruma curl libpng libjpeg-turbo freetype2 libwebp gmp libsodium readline bzip2 sqlite zlib postgresql-libs imagemagick libyaml); [ -z "$m" ] && echo ok \|\| { echo "missing: $m" >&2; exit 1; }` (expected output: `ok`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Official links:** [Official website](https://github.com/jdx/vfox-php)

<!-- setupvibe:catalog:end -->

## What it is

`php-build-deps` provides the parser generators (`re2c`, `bison`, `autoconf`) and development libraries required by the `vfox-php` `mise` plugin to compile PHP from source with the full Laravel extension set: `curl`, `intl` (ICU), `zip`, `mbstring` (Oniguruma), `gd` (PNG, JPEG, WebP and FreeType), `gmp`, `sodium`, `pdo_pgsql` (`libpq`) and `pdo_sqlite`.

## How SetupVibe installs it

SetupVibe installs this package set before `php`, requiring [Build dependencies](build-deps.md) first, without pinning individual versions (`policy: distro`):

- On **Ubuntu, Debian, Mint, Zorin and WSL** (`linux`, `remote`): runs `apt-get install -y` with `sudo` for the `-dev` packages in the catalog.
- On **Arch Linux** (`linux`): runs `pacman -S --needed --noconfirm` with `sudo`.
- On **Omarchy** (`omarchy`): runs `omarchy pkg add` without `sudo`, including `base-devel` and the Arch libraries.
- On **Bluefin** and **macOS** (`linux`, `macos`): installs the Homebrew formulas (`brew install`) without `sudo`, adding `libiconv` on macOS.

The `verify` check confirms `re2c` is available and, outside macOS, validates `libcurl`, `oniguruma`, `libzip`, `icu-i18n` and `libsodium` with `pkg-config` (on Omarchy, it checks the full package list with `pacman -T`). On a second run, SetupVibe skips installation when `verify` already returns `ok`, unless `--force` is passed.

```bash
setupvibe linux install php-build-deps --dry-run
```

## Where the files go

Headers and libraries live in each package manager's standard paths:

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** `/usr/bin` (`re2c`, `pkg-config`), `/usr/include` and `/usr/lib`.
- **Bluefin and macOS:** Homebrew prefix (`/home/linuxbrew/.linuxbrew`, `/opt/homebrew` or `/usr/local`).

## Practical guide

This item is a direct dependency of [PHP](../languages/php.md) and is installed automatically with the [Laravel PHP](../../kits/laravel-php.md) kit.

Confirm that `re2c` is installed:

```bash
re2c --version
```

On Linux (Debian, Ubuntu or Arch), verify that `pkg-config` finds the core PHP libraries:

```bash
pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium && echo ok
```

Check the graphics libraries required by the GD extension (JPEG, WebP and FreeType):

```bash
pkg-config --modversion libpng libjpeg libwebp freetype2
```

On macOS, check that Homebrew installed the core formulas:

```bash
brew list --versions re2c icu4c libzip oniguruma freetype webp
```

## Configuration

SetupVibe does not write a configuration file for `php-build-deps`, and no `settings.json` key affects it.

## Remove

Because `php-build-deps` is installed by the system package manager (or Homebrew), `remove` refuses to uninstall it by default to avoid breaking other packages; outside Omarchy you must pass `--include-native`. If `php` is selected, SetupVibe also blocks removal unless `--force` is given. On Omarchy, SetupVibe never removes native system packages.

```bash
setupvibe linux remove php-build-deps --dry-run
setupvibe linux remove php-build-deps --include-native --dry-run
```

## Common problems

- **PHP build fails complaining about missing `oniguruma`, `libzip` or `libpq`:** occurs when `php-build-deps` was not installed or is incomplete. Confirm with `setupvibe linux check` and run `setupvibe linux install php-build-deps`.
- **PHP compiled without JPEG, WebP or FreeType in GD:** `setupvibe linux doctor` reports the `php-gd` finding. Reinstall `php-build-deps` and run `setupvibe linux doctor --fix` to rebuild PHP with complete GD support.
- **`pacman -T` fails on Omarchy listing missing packages:** the `verify` output prints `missing: ...` with the exact package names. Run `setupvibe omarchy install php-build-deps` to install them through `omarchy pkg add`.

## Links

- [vfox-php official repository](https://github.com/jdx/vfox-php)
- Kits that include this item: [Laravel PHP](../../kits/laravel-php.md)
- Related items: [Build dependencies](build-deps.md), [PHP](../languages/php.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [System](README.md) or to the [main documentation](../../README.md).
