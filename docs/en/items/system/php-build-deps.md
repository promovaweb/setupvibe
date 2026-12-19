# PHP build dependencies

<!-- setupvibe:catalog:start -->

**PHP build dependencies**: Libraries that mise needs to compile PHP and its extensions.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | yes |
| `debian` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | yes |
| `mint` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | yes |
| `zorin` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | yes |
| `arch` | `native` | `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs` | - | yes |
| `omarchy` | `native` | `base-devel`, `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs` | - | no |
| `bluefin` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libpq` | - | no |
| `macos` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libiconv`, `libpq` | - | no |
| `wsl` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | yes |

- **Dependencies:** [Build dependencies](./build-deps.md)
- **Verify:** (`remote`, `macos`, `linux`) `command -v re2c >/dev/null && { [ "$(uname)" = Darwin ] \|\| pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium; } && echo ok` (expected output: `ok`); (`omarchy`) `m=$(pacman -T base-devel autoconf bison re2c pkgconf libxml2 openssl icu libzip oniguruma curl libpng libjpeg-turbo freetype2 libwebp gmp libsodium readline bzip2 sqlite zlib postgresql-libs); [ -z "$m" ] && echo ok \|\| { echo "missing: $m" >&2; exit 1; }` (expected output: `ok`)
- **Kits:** [Laravel](../../kits/laravel.md)
- **Official links:** [Official website](https://github.com/jdx/vfox-php)

<!-- setupvibe:catalog:end -->

## What it is

<!-- escrever -->

## How SetupVibe installs it

<!-- escrever -->

## Where the files go

<!-- escrever -->

## Practical guide

<!-- escrever -->

## Configuration

<!-- escrever -->

## Remove

<!-- escrever -->

## Common problems

<!-- escrever -->

## Links

<!-- escrever -->
