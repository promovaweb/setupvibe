# PHP build dependencies

<!-- setupvibe:catalog:start -->

**PHP build dependencies**: Bibliotecas de que o mise precisa para compilar o PHP e as extensões.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | sim |
| `debian` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | sim |
| `mint` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | sim |
| `zorin` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | sim |
| `arch` | `native` | `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs` | - | sim |
| `omarchy` | `native` | `base-devel`, `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs` | - | não |
| `bluefin` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libpq` | - | não |
| `macos` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libiconv`, `libpq` | - | não |
| `wsl` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev` | - | sim |

- **Dependências:** [Build dependencies](./build-deps.md)
- **Verificação:** (`remote`, `macos`, `linux`) `command -v re2c >/dev/null && { [ "$(uname)" = Darwin ] \|\| pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium; } && echo ok` (saída esperada: `ok`); (`omarchy`) `m=$(pacman -T base-devel autoconf bison re2c pkgconf libxml2 openssl icu libzip oniguruma curl libpng libjpeg-turbo freetype2 libwebp gmp libsodium readline bzip2 sqlite zlib postgresql-libs); [ -z "$m" ] && echo ok \|\| { echo "missing: $m" >&2; exit 1; }` (saída esperada: `ok`)
- **Kits:** [Laravel](../../kits/laravel.md)
- **Links oficiais:** [Site oficial](https://github.com/jdx/vfox-php)

<!-- setupvibe:catalog:end -->

## O que é

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
