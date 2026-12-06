# 0015 PHP compilado pelo mise

Status: done

## Goal

O PHP vinha de repositórios de terceiros (Sury no Debian, PPA do Ondřej no Ubuntu) e quebrou no Debian 13, quando o CDN do Sury passou a responder 404 ao APT 3. O PHP passa a ser um runtime fixado como os outros, compilado pelo mise a partir do código oficial.

## Behavior

`install php` compila o PHP 8.6.0 com as extensões de que o Laravel precisa (mbstring, intl, gd, zip, curl, bcmath, openssl, sodium, pdo_mysql, pdo_pgsql, SQLite e XML) e o FPM, no Debian, Ubuntu, Mint, Zorin, WSL, Omarchy e macOS. A primeira instalação leva alguns minutos. O item `php-build-deps` instala antes as bibliotecas da compilação: pacotes APT, pacotes pacman ou fórmulas do Homebrew. No Windows o item fica como `unsupported`, porque o PHP roda dentro do WSL.

Um command que falha mantém no log e no resumo a linha que nomeia o erro real, e não só as três últimas, para que o `configure: error` de uma compilação apareça.

## Design

O item `php` usa o método `mise` com `versionPolicy: exact`, e o `inventory:bump` passa a acompanhá-lo. `~/.config/mise/mise.lock` lista só a plataforma da máquina e é refeito a cada execução; as instalações do mise rodam com `MISE_LOCKFILE=false`. Um instalador que usa um interpretador instalado na mesma execução (o Composer com o `php`) resolve o caminho com `~/.local/bin` e os shims do mise primeiro no `PATH`.

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Item `php` pelo mise, na versão 8.6.0, e o item `php-build-deps` `#termfy-cli`
- [x] Remoção do repositório Sury e do PPA do Ondřej `#termfy-cli`
- [x] `mise.lock` só com a plataforma da máquina `#termfy-cli`
- [x] Fórmulas do Homebrew que faltavam para compilar o PHP no macOS `#termfy-cli`
- [x] Linha do erro real preservada no log e no resumo `#termfy-cli`

## Tests

- [x] `bun test shared/tests/inventory.test.ts`: versão fixada e dependências do item `php`
- [x] CI da dev.29: PHP e Composer instalados e conferidos no macOS e nos contêineres Debian e Ubuntu

## Notes

- 2026-11-21: entregue em v2.0.0-dev.27, dev.28 e dev.29.
- 2026-11-21: a dev.27 ficou sem GitHub Release porque o CI parou no PHP do Debian 13; as correções dela saíram na dev.28. A mesma dev.27 atualizou o Ruby para 3.4.13 por causa da CVE-2026-132825.
- 2026-12-04: a issue #68 mostrou que o GD do Linux sai sem JPEG, WebP e FreeType. A correção está na spec 0022.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
