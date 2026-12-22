# PHP build dependencies

<!-- setupvibe:catalog:start -->

**PHP build dependencies**: Bibliotecas de que o mise precisa para compilar o PHP e as extensões.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | - |
| `macos` | `distro` | `distro` | opcional | - |
| `omarchy` | `distro` | `distro` | opcional | - |
| `linux` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | sim |
| `debian` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | sim |
| `mint` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | sim |
| `zorin` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | sim |
| `arch` | `native` | `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs`, `imagemagick`, `libyaml` | - | sim |
| `omarchy` | `native` | `base-devel`, `autoconf`, `bison`, `re2c`, `pkgconf`, `libxml2`, `openssl`, `icu`, `libzip`, `oniguruma`, `curl`, `libpng`, `libjpeg-turbo`, `freetype2`, `libwebp`, `gmp`, `libsodium`, `readline`, `bzip2`, `sqlite`, `zlib`, `postgresql-libs`, `imagemagick`, `libyaml` | - | não |
| `bluefin` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libpq`, `imagemagick`, `libyaml` | - | não |
| `macos` | `brew` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2`, `openssl@3`, `icu4c`, `krb5`, `libedit`, `zlib`, `libzip`, `oniguruma`, `sqlite`, `curl`, `freetype`, `jpeg-turbo`, `libpng`, `webp`, `gd`, `gmp`, `libsodium`, `gettext`, `readline`, `bzip2`, `libiconv`, `libpq`, `imagemagick`, `libyaml` | - | não |
| `wsl` | `native` | `autoconf`, `bison`, `re2c`, `pkg-config`, `libxml2-dev`, `libssl-dev`, `libicu-dev`, `libzip-dev`, `libonig-dev`, `libcurl4-openssl-dev`, `libpng-dev`, `libjpeg-dev`, `libfreetype-dev`, `libwebp-dev`, `libgmp-dev`, `libsodium-dev`, `libreadline-dev`, `libbz2-dev`, `libsqlite3-dev`, `zlib1g-dev`, `libpq-dev`, `libmagickwand-dev`, `libyaml-dev` | - | sim |

- **Dependências:** [Build dependencies](./build-deps.md)
- **Verificação:** (`remote`, `macos`, `linux`) `command -v re2c >/dev/null && { [ "$(uname)" = Darwin ] \|\| pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium; } && echo ok` (saída esperada: `ok`); (`omarchy`) `m=$(pacman -T base-devel autoconf bison re2c pkgconf libxml2 openssl icu libzip oniguruma curl libpng libjpeg-turbo freetype2 libwebp gmp libsodium readline bzip2 sqlite zlib postgresql-libs imagemagick libyaml); [ -z "$m" ] && echo ok \|\| { echo "missing: $m" >&2; exit 1; }` (saída esperada: `ok`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Links oficiais:** [Site oficial](https://github.com/jdx/vfox-php)

<!-- setupvibe:catalog:end -->

## O que é

`php-build-deps` reúne os compiladores de parser (`re2c`, `bison`, `autoconf`) e as bibliotecas de desenvolvimento exigidas pelo plugin `vfox-php` do `mise` para compilar o PHP a partir do código-fonte com todas as extensões do ecossistema Laravel: `curl`, `intl` (ICU), `zip`, `mbstring` (Oniguruma), `gd` (PNG, JPEG, WebP e FreeType), `gmp`, `sodium`, `pdo_pgsql` (`libpq`) e `pdo_sqlite`.

## Como o SetupVibe instala

O SetupVibe instala esse conjunto antes do item `php`, exigindo primeiro [Build dependencies](build-deps.md), sem fixar versão individual (`policy: distro`):

- Em **Ubuntu, Debian, Mint, Zorin e WSL** (`linux`, `remote`): usa `apt-get install -y` com `sudo` para os pacotes `-dev` da lista do catálogo.
- Em **Arch Linux** (`linux`): usa `pacman -S --needed --noconfirm` com `sudo`.
- Na **Omarchy** (`omarchy`): usa `omarchy pkg add` sem pedir `sudo`, incluindo `base-devel` e as bibliotecas do Arch.
- No **Bluefin** e no **macOS** (`linux`, `macos`): instala as fórmulas pelo Homebrew (`brew install`) sem `sudo`, incluindo `libiconv` no macOS.

O `verify` confere a presença de `re2c` e, fora do macOS, valida `libcurl`, `oniguruma`, `libzip`, `icu-i18n` e `libsodium` pelo `pkg-config` (na Omarchy, usa `pacman -T` sobre a lista completa de pacotes). Numa segunda execução, se o `verify` já retornar `ok`, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install php-build-deps --dry-run
```

## Onde ficam os arquivos

Os cabeçalhos e bibliotecas ficam nos caminhos padrão do gerenciador de pacotes de cada sistema:

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** `/usr/bin` (`re2c`, `pkg-config`), `/usr/include` e `/usr/lib`.
- **Bluefin e macOS:** prefixo do Homebrew (`/home/linuxbrew/.linuxbrew`, `/opt/homebrew` ou `/usr/local`).

## Guia prático

Esse item é dependência direta de [PHP](../languages/php.md) e entra automaticamente ao instalar o kit [Laravel PHP](../../kits/laravel-php.md).

Confirme que o `re2c` está instalado:

```bash
re2c --version
```

No Linux (Debian, Ubuntu ou Arch), verifique se o `pkg-config` enxerga as bibliotecas principais do PHP:

```bash
pkg-config --exists libcurl oniguruma libzip icu-i18n libsodium && echo ok
```

Verifique também as bibliotecas gráficas usadas pela extensão GD (JPEG, WebP e FreeType):

```bash
pkg-config --modversion libpng libjpeg libwebp freetype2
```

No macOS, confira se o Homebrew instalou as fórmulas principais:

```bash
brew list --versions re2c icu4c libzip oniguruma freetype webp
```

## Configuração

O SetupVibe não cria arquivo de configuração próprio para `php-build-deps`, e nenhuma chave de `settings.json` altera esse item.

## Remover

Como `php-build-deps` é instalado pelo gerenciador nativo do sistema (ou Homebrew), o `remove` recusa a remoção por padrão para não quebrar outros pacotes; para remover fora da Omarchy é preciso passar `--include-native`. Além disso, se `php` estiver selecionado, o SetupVibe bloqueia a remoção sem `--force`. Na Omarchy, o SetupVibe nunca remove pacotes nativos.

```bash
setupvibe linux remove php-build-deps --dry-run
setupvibe linux remove php-build-deps --include-native --dry-run
```

## Problemas comuns

- **Compilação do PHP falha indicando falta de `oniguruma`, `libzip` ou `libpq`:** acontece quando `php-build-deps` não foi instalado ou está incompleto. Confirme com `setupvibe linux check` e rode `setupvibe linux install php-build-deps`.
- **PHP compilado sem JPEG, WebP ou FreeType na extensão GD:** o `setupvibe linux doctor` reporta o achado `php-gd`. Reinstale `php-build-deps` e rode `setupvibe linux doctor --fix` para recompilar o PHP com suporte completo a GD.
- **Erro no `pacman -T` na Omarchy listando pacotes ausentes:** a saída do `verify` mostra exatamente quais pacotes faltam em `missing: ...`. Rode `setupvibe omarchy install php-build-deps` para adicioná-los via `omarchy pkg add`.

## Links

- [Repositório oficial do vfox-php](https://github.com/jdx/vfox-php)
- Kits que incluem este item: [Laravel PHP](../../kits/laravel-php.md)
- Itens relacionados: [Build dependencies](build-deps.md), [PHP](../languages/php.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
