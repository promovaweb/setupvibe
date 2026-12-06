# 0022 PHP no Linux com GD completo e memory_limit de desenvolvimento

Status: done

## Goal

No Linux, o item `php` instala um PHP cujo GD só tem PNG: `imagejpeg()` e
`imagewebp()` não existem, e o item aparece como instalado
([issue #68](https://github.com/promovaweb/setupvibe/issues/68)). Um projeto
Laravel que gera miniaturas quebra nos testes de upload. O `conf.d/php.ini`
vem só com um comentário, então o `memory_limit` fica em 128M e uma suíte
média do Pest morre por falta de memória. Depois desta spec, o PHP do Linux
sai com JPEG, WebP e FreeType no GD, com um `memory_limit` próprio para a
linha de comando, e o `check` acusa o GD incompleto.

Contribuir com o plugin `jdx/vfox-php` para detectar as bibliotecas pelo
`pkg-config` fica fora desta spec.

## Behavior

`setupvibe <edição> install php` compila o PHP no Linux com
`--with-jpeg --with-webp --with-freetype`. `php -r 'print_r(gd_info());'`
mostra `JPEG Support`, `WebP Support` e `FreeType Support` em `true`. O
`conf.d/php.ini` da instalação traz `memory_limit = 2G`, que vale para a
linha de comando e para o FPM.

`setupvibe <edição> check php` falha quando o GD não tem JPEG ou WebP, com a
saída do teste e o que era esperado, e o item fica com status `failed` em
`list` e na screen `inventory`. Numa máquina que já tem o PHP sem essas
opções, o `doctor` mostra o achado com o command que recompila, e
`doctor --fix` recompila o PHP. O `update` não recompila sozinho.

O macOS não muda: o plugin já passa as três opções pelo Homebrew.

## Design

A causa está em `hooks/post_install.lua` do `jdx/vfox-php`: `configure_linux`
não acrescenta as opções de GD, e o mesmo arquivo lê a variável
`PHP_EXTRA_CONFIGURE_OPTIONS`. O item `php-build-deps` já instala
`libjpeg-dev`, `libwebp-dev`, `libfreetype-dev` e `libpng-dev`.

O método `mise` de `shared/install/methods.ts` hoje só define
`MISE_LOCKFILE` no `env` do passo. A entrada `install` do inventário ganha um
campo opcional de variáveis de ambiente por sistema, validado em
`shared/inventory.schema.json` e repassado ao `env` do passo, e o item `php`
dos inventários que o trazem (`desktop/inventory.json` e `omarchy/inventory.json`) usa esse campo no
Linux. O `verify` do item passa a rodar um teste de `gd_info()` além da
versão. A gravação do `conf.d/php.ini` entra como passo depois do
`mise use`, sem sobrescrever um arquivo que a pessoa já editou. A edição
Remote usa o inventário do desktop (`desktop/src/edition.ts`), então a
mudança no item `php` de `desktop/inventory.json` cobre a Remote.

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Campo de variáveis de ambiente na entrada `install` do inventário, no schema e no método `mise` `#termfy-cli`
- [x] Item `php` com `PHP_EXTRA_CONFIGURE_OPTIONS` no Linux, em cada inventário que traz o item `#termfy-cli`
- [x] `verify` do item `php` confere JPEG, WebP e FreeType no GD `#termfy-cli`
- [x] Passo que grava `memory_limit = 2G` no `conf.d/php.ini` da instalação `#termfy-cli`
- [x] Achado no `doctor` para o PHP já instalado sem as opções, com o command de correção, e a recompilação em `doctor --fix` `#termfy-cli`
- [x] Documentação do inventário e entrada no `CHANGELOG.md` `#termfy-docs`

## Tests

- [x] `bun test shared/tests/inventory.test.ts` aceita o campo novo e recusa variável fora da forma do schema
- [x] `setupvibe desktop install php --dry-run --json` mostra o passo do mise com `PHP_EXTRA_CONFIGURE_OPTIONS` no Linux e sem ela no macOS
- [x] `bun run scripts/container-test.ts --system debian:13`: o passo `php GD has JPEG, WebP and FreeType` confere `imagejpeg`, `imagewebp` e `imagettftext`
- [x] No mesmo contêiner, o passo `php memory_limit is 2G` passa
- [x] `bun test shared/tests/init-security.test.ts shared/tests/maintenance.test.ts`: o teste do GD usado pelo `verify` e pelo `doctor` sai com 1 e nomeia o que falta num PHP sem JPEG, WebP ou FreeType
- [x] `setupvibe desktop doctor --fix --dry-run` mostra `php:rebuild` e `php:ini` quando o GD está incompleto, com um PHP simulado em `HOME` temporário, e não grava nada

## Notes

- 2026-12-05: spec aberta a partir da issue #68, sem entrevista.
- 2026-12-05: respostas do Luiz. O `memory_limit` é `2G`, para a linha de
  comando e para o FPM. Na máquina que já tem o PHP 8.6.0 sem as opções, o
  `doctor` avisa e `doctor --fix` recompila; o `update` não recompila. A
  recompilação leva cerca de três minutos e meio e recria a pasta da versão,
  então o passo do `conf.d/php.ini` roda de novo depois dela.
- 2026-12-05: a issue foi reproduzida em Debian 13 x64 na edição Remote, que
  usa o inventário do desktop. O comportamento em Ubuntu e em arm64 ainda
  precisa de teste.
- 2026-12-05: entregue em v2.0.0-dev.42. O campo do inventário se chama
  `env`; o passo novo é `php:ini` e o achado do doctor é `php-gd`, com
  `php:rebuild` em `doctor --fix`. O código ficou em
  `shared/install/php.ts`. Implementação por subagente Claude Opus 5.5,
  com revisão do diff pelo orquestrador.
- 2026-12-05: teste real em contêiner Debian 13 x64 aprovado, com o PHP
  compilado, o GD completo e o `memory_limit` em 2G. Um PHP real sem JPEG
  não foi montado: o caso é coberto por teste de unidade com binário
  simulado. Ubuntu, arm64, Omarchy e macOS ficam para o CI e para teste em
  máquina.
- 2026-12-05: o manual da Remote não ganhou a seção de solução de problemas
  do PHP, por causa do limite de linhas dos testes de documentação da Remote.
