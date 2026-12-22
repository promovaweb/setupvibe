# Laravel PHP

<!-- setupvibe:catalog:start -->

**Laravel PHP**: Stack PHP e Laravel com Composer, Laravel CLI oficial, Node.js e pnpm para Vite.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [PHP build dependencies](../itens/system/php-build-deps.md) | Sistema | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [PHP](../itens/languages/php.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Composer](../itens/languages/composer.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Laravel CLI](../itens/languages/laravel-installer.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 6 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 7 | [Carbon CLI](../itens/languages/carbon.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `laravel-php` entrega o ambiente completo para criar, rodar e compilar aplicações PHP e Laravel com front-end em Vite sem precisar montar cada dependência separadamente. Ele instala as bibliotecas nativas de compilação do PHP, compila o PHP pelo `mise` com as extensões exigidas pelo Laravel, adiciona o Composer, o Laravel CLI oficial pelo `mise`, o Node.js LTS e o pnpm.

É indicado para equipes e pessoas desenvolvedoras que criam aplicações web, APIs ou painéis em PHP e Laravel nas edições `linux`, `remote`, `macos` ou `omarchy`. O nome antigo `laravel` continua aceito em `bundle show`, `bundle install`, na API, na web e no MCP como alias para `laravel-php`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos` e `omarchy`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` antes de instalar o kit para garantir o `mise` e o diretório `~/.setupvibe/`.
- **Permissões, tempo e disco:** `php-build-deps` instala pacotes nativos com `sudo` em Debian, Ubuntu e Arch. A compilação do PHP pelo `mise` leva alguns minutos e exige espaço livre em disco para os cabeçalhos e a árvore de build.
- **Diferença na Omarchy:** na edição `omarchy`, o PHP é compilado no `mise` isolado em `~/.setupvibe/omarchy/mise`, o Composer vem embutido nesse PHP, o Node.js é o da própria distribuição e o SetupVibe cria links em `~/.local/bin` para `pnpm` e (enquanto `omarchy.exposePhp` estiver `true`, valor padrão) para `php`, `composer` e `laravel`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque `linux` por `remote`, `macos` ou `omarchy` conforme a sua máquina.

### 1. Inspecione o kit e simule a instalação

```bash
setupvibe linux bundle show laravel-php
setupvibe linux bundle install laravel-php --dry-run
```

Você verá a sequência completa de passos sem modificar a máquina: `php-build-deps`, compilação do PHP com as extensões do Laravel, Composer, Laravel CLI pelo `mise`, Node.js LTS e pnpm.

### 2. Instale o kit

```bash
setupvibe linux bundle install laravel-php
```

Se o seu projeto usa `npm` ou `bun` em vez de `pnpm`, omita o `pnpm` com `--exclude`:

```bash
setupvibe linux bundle install laravel-php --exclude pnpm
```

Na Omarchy, se quiser manter outro PHP no `PATH` sem sobrescrever o link:

```bash
setupvibe omarchy config set omarchy.exposePhp false
```

### 3. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` e `~/.local/bin` no `PATH`.

### 4. Crie e rode o primeiro projeto Laravel PHP

```bash
laravel new --php meu-app
cd meu-app
composer run dev
```

O comando `laravel new --php` cria o projeto Laravel em PHP sem perguntar o sabor, e `composer run dev` sobe o servidor PHP, a fila, os logs e o Vite em paralelo.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), escolha o cartão **Laravel PHP** e pressione `Enter`. Desmarque com `espaço` qualquer item que não queira instalar e pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux`, `remote` e `omarchy`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Laravel PHP** (`/inventory/kit-laravel-php`), ajuste os itens desejados e clique em **Instalar**.

## Conferir

Confirme o estado do inventário e da máquina:

```bash
setupvibe linux check
setupvibe linux doctor
```

Valide as versões instaladas:

```bash
php -v
composer --version
laravel --version
pnpm -v
```

## Remover

Remova os itens do kit individualmente conforme a sua necessidade, começando pela prévia com `--dry-run`:

```bash
setupvibe linux remove pnpm --dry-run
setupvibe linux remove laravel-installer composer php pnpm
```

Para remover as bibliotecas nativas de compilação (`php-build-deps`), informe `--include-native`:

```bash
setupvibe linux remove php-build-deps --include-native --dry-run
```

**O que fica na máquina:** projetos Laravel criados, caches do Composer em `~/.cache/composer`, arquivos `php.ini` personalizados pelo usuário e o `node`, caso você opte por mantê-lo para outros kits.

## Problemas comuns

- **O comando `php -v` ainda mostra o PHP da distro (`/usr/bin/php`):** o diretório de shims do `mise` (`~/.local/share/mise/shims`) não está antes de `/usr/bin` no `PATH`. Confirme com `which -a php`, abra um shell novo ou rode `setupvibe linux doctor --fix`.
- **O comando `laravel` executa uma versão antiga do Composer (`~/.config/composer/vendor/bin/laravel`):** o caminho global antigo do Composer precede o shim do `mise`. Confirme com `which -a laravel` e remova o pacote legado com `composer global remove laravel/installer`.
- **Compilação do PHP falha por biblioteca ausente:** o passo `php-build-deps` não foi concluído ou o índice de pacotes estava desatualizado. Confirme com `setupvibe linux check` e reinstale `setupvibe linux install php-build-deps` antes de rodar `setupvibe linux install php`.
- **Na Omarchy, `php` ou `laravel` não aparecem no `PATH`:** verifique se a chave `omarchy.exposePhp` está ligada com `setupvibe omarchy config get omarchy.exposePhp` e confirme que `~/.local/bin` faz parte do `PATH`.

Veja também [Laravel Go](laravel-go.md), [Laravel Rust](laravel-rust.md), [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
