# PHP

<!-- setupvibe:catalog:start -->

**PHP**: PHP compilado pelo mise a partir do código oficial, com GD, pgsql e extensões PECL (xdebug, redis, mongodb, imagick, yaml). O Composer é um item à parte.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `8.6.0` | `exact` | opcional | - |
| `macos` | `8.6.0` | `exact` | opcional | - |
| `omarchy` | `8.6.0` | `exact` | opcional | - |
| `linux` | `8.6.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `php@8.6.0` | - | não |
| `debian` | `mise` | `php@8.6.0` | - | não |
| `mint` | `mise` | `php@8.6.0` | - | não |
| `zorin` | `mise` | `php@8.6.0` | - | não |
| `arch` | `mise` | `php@8.6.0` | - | não |
| `omarchy` | `mise` | `php@8.6.0` | - | não |
| `bluefin` | `mise` | `php@8.6.0` | - | não |
| `macos` | `mise` | `php@8.6.0` | - | não |
| `wsl` | `mise` | `php@8.6.0` | - | não |

- **Dependências:** [Build dependencies](../system/build-deps.md), [PHP build dependencies](../system/php-build-deps.md)
- **Verificação:** (`remote`, `macos`, `linux`) `php --version && php -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (saída esperada: `8.6.0`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/{version}/bin/php"; "$p" --version && "$p" -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (saída esperada: `8.6.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Links oficiais:** [Site oficial](https://www.php.net/), [Documentação oficial](https://www.php.net/manual/en/)

<!-- setupvibe:catalog:end -->

## O que é

O PHP é o runtime de servidor usado por projetos Laravel, WordPress e aplicações web em PHP. Ele está no SetupVibe compilado pelo `mise` na versão exata `8.6.0` com as extensões comuns de produção e suporte completo de imagem na extensão GD (JPEG, WebP e FreeType), sem depender de PPAs externos nem de pacotes antigos da distribuição.

## Como o SetupVibe instala

O SetupVibe instala o PHP pelo `mise` (`vfox-php`) nas edições `linux`, `remote`, `macos` e `omarchy` (em Windows nativo o item é `unsupported` porque o PHP roda dentro do WSL), exigindo antes [Build dependencies](../system/build-deps.md) e [PHP build dependencies](../system/php-build-deps.md):

- Em **Linux e WSL** (`linux`, `remote`): roda `mise use --global --yes php@8.6.0` com `MISE_LOCKFILE=false` e `PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype --with-pgsql"`, sem `sudo` (o `sudo` só é pedido nas dependências nativas). Em seguida, executa `php:ini` para gravar `memory_limit = 2G ; managed by SetupVibe` em `conf.d/php.ini` e `php:extensions` para instalar e habilitar via PECL `xdebug`, `redis`, `mongodb`, `imagick` e `yaml`.
- No **macOS** (`macos`): roda `mise use --global --yes php@8.6.0` com `PHP_EXTRA_CONFIGURE_OPTIONS="--with-pgsql"`, sem `sudo`, usando as bibliotecas do Homebrew instaladas por `php-build-deps`, e aplica os passos `php:ini` e `php:extensions`.
- Na **Omarchy** (`omarchy`): roda `mise install --yes php@8.6.0` no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype --with-pgsql"`, aplica `php:ini` e `php:extensions` e, enquanto `omarchy.exposePhp` estiver ativo (padrão `true`), cria os links simbólicos `php` e `composer` em `~/.local/bin`.

O `verify` confere `php --version` (esperando `8.6.0`) e executa uma sonda em PHP validando que `gd_info()` tem `JPEG Support`, `WebP Support` e `FreeType Support`. Numa segunda execução, se o `verify` já passar, o SetupVibe pula a compilação.

```bash
setupvibe linux install php --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** instalação em `~/.local/share/mise/installs/php/8.6.0/`, shims em `~/.local/share/mise/shims/php` e `php.ini` gerenciado em `~/.local/share/mise/installs/php/8.6.0/conf.d/php.ini`.
- **`omarchy`:** instalação isolada em `~/.setupvibe/omarchy/mise/installs/php/8.6.0/`, `php.ini` em `~/.setupvibe/omarchy/mise/installs/php/8.6.0/conf.d/php.ini` e links `php` e `composer` em `~/.local/bin/` (quando `omarchy.exposePhp` é `true`).

## Guia prático

Confira a versão instalada e o suporte de JPEG, WebP e FreeType na extensão GD:

```bash
php --version
php -r 'var_dump(gd_info());'
```

Liste todas as extensões compiladas e carregadas:

```bash
php -m
```

Confirme qual `php.ini` está sendo lido e qual é o limite de memória ativo:

```bash
php --ini
php -i | grep memory_limit
```

Suba o servidor embutido de desenvolvimento na porta 8000:

```bash
php -S 127.0.0.1:8000
```

Execute um script ou expressão rápida pelo terminal:

```bash
php -r 'echo PHP_VERSION . PHP_EOL;'
```

## Configuração

O SetupVibe escreve uma única linha gerenciada em `<install>/conf.d/php.ini`:

```ini
memory_limit = 2G ; managed by SetupVibe
```

Se você já definiu uma linha `memory_limit = ...` manualmente no mesmo arquivo, o SetupVibe preserva o seu valor e não a sobrescreve. As outras diretivas do arquivo também são preservadas.

Na edição `omarchy`, a chave `omarchy.exposePhp` em `settings.json` (padrão `true`) controla se os links `php` e `composer` são criados em `~/.local/bin`. Para preservar outro PHP no `PATH`, rode `setupvibe omarchy config set omarchy.exposePhp false` e reaplique com `setupvibe omarchy install php`.

## Remover

O `remove` remove o PHP do `mise` (`mise unuse --global --yes php`, ou `mise uninstall php@8.6.0` na Omarchy junto com os links `php` e `composer` em `~/.local/bin` que apontam para `~/.setupvibe/omarchy/mise`). Se `composer` estiver selecionado, o SetupVibe bloqueia a remoção sem `--force`. Os pacotes de `php-build-deps` permanecem no sistema.

```bash
setupvibe linux remove php --dry-run
```

## Problemas comuns

- **PHP compilado sem JPEG, WebP ou FreeType na extensão GD:** o `setupvibe linux doctor` reporta o achado `php-gd`. Confirme que `php-build-deps` está instalado e rode `setupvibe linux doctor --fix`, que recompila o PHP com `mise install --force --yes` e reescreve o `conf.d/php.ini`.
- **Na Omarchy, `php` não aparece no `PATH`:** o `setupvibe omarchy doctor` mostra `omarchy-path-php`. Ative `setupvibe omarchy config set omarchy.exposePhp true` e rode `setupvibe omarchy install php`, ou execute pelo mise isolado com `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- php -v`.
- **Outro PHP do sistema (`/usr/bin/php`) responde antes do `mise`:** o `doctor` reporta `other-php`. Remova o pacote antigo da distro ou coloque `~/.local/share/mise/shims` antes no `PATH`.

## Links

- [Site oficial](https://www.php.net/)
- [Documentação oficial](https://www.php.net/manual/en/)
- Kits que incluem este item: [Laravel PHP](../../kits/laravel-php.md)
- Itens relacionados: [PHP build dependencies](../system/php-build-deps.md), [Composer](composer.md), [Laravel CLI](laravel-installer.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
