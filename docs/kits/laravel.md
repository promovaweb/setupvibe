# Laravel

<!-- setupvibe:catalog:start -->

**Laravel**: Stack PHP e Laravel com Composer, Laravel CLI oficial, Node.js e pnpm para Vite.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [PHP build dependencies](../itens/system/php-build-deps.md) | Sistema | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [PHP](../itens/languages/php.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Composer](../itens/languages/composer.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Laravel CLI](../itens/languages/laravel-installer.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 6 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `laravel` entrega o ambiente completo para criar, rodar e compilar aplicações PHP e Laravel com front-end em Vite sem precisar montar cada dependência separadamente. Ele instala as bibliotecas nativas de compilação do PHP, compila o PHP pelo `mise` com as extensões exigidas pelo Laravel, adiciona o Composer, o Laravel CLI oficial pelo `mise`, o Node.js LTS e o pnpm.

É indicado para equipes e pessoas desenvolvedoras que criam aplicações web, APIs ou painéis em PHP e Laravel nas edições `linux`, `remote`, `macos` ou `omarchy`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos` e `omarchy`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` antes de instalar o kit para garantir o `mise` e o diretório `~/.setupvibe/`.
- **Permissões, tempo e disco:** `php-build-deps` instala pacotes nativos com `sudo` em Debian, Ubuntu e Arch. A compilação do PHP pelo `mise` leva alguns minutos e exige espaço livre em disco para os cabeçalhos e a árvore de build.
- **Diferença na Omarchy:** na edição `omarchy`, o PHP é compilado no `mise` isolado em `~/.setupvibe/omarchy/mise`, o Composer vem embutido nesse PHP, o Node.js é o da própria distribuição e o SetupVibe cria links em `~/.local/bin` para `pnpm` e (enquanto `omarchy.exposePhp` estiver `true`, valor padrão) para `php`, `composer` e `laravel`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque `linux` por `remote`, `macos` ou `omarchy` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show laravel
```

Na saída aparecem a descrição do kit, o texto específico da edição (na Omarchy, detalhando o `mise` isolado e `omarchy.exposePhp`) e os seis itens na ordem exata de instalação.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install laravel --dry-run
```

Você verá a sequência completa de passos sem modificar a máquina, incluindo a instalação de `php-build-deps`, a compilação do PHP com as flags de extensão, o Composer, o Laravel CLI via `mise` e o `node` com `pnpm`. Se já houver um `/usr/bin/php` ou um antigo `laravel/installer` do Composer, o aviso aparece no topo do plano.

### 3. Leia o plano

Verifique os pacotes nativos que pedem `sudo` e confira o papel de cada item do kit:

- [PHP build dependencies](../itens/system/php-build-deps.md): instala as bibliotecas C e cabeçalhos exigidos para compilar o PHP com as extensões do Laravel.
- [PHP](../itens/languages/php.md): compila e gerencia o interpretador PHP via `mise`, isolado do pacote da distribuição.
- [Composer](../itens/languages/composer.md): instala o gerenciador de pacotes PHP no `PATH` do usuário (na Omarchy, aproveita o Composer embutido no PHP do `mise`).
- [Laravel CLI](../itens/languages/laravel-installer.md): instala o binário oficial `laravel` pelo `mise` e limpa o antigo pacote global `laravel/installer` do Composer quando encontrado.
- [Node.js](../itens/languages/node.md): fornece o runtime JavaScript LTS para o ecossistema front-end (na Omarchy, usa o Node.js do sistema).
- [pnpm](../itens/languages/pnpm.md): gerencia dependências front-end e executa builds do Vite.

### 4. Instale o kit

```bash
setupvibe linux bundle install laravel
```

Se o seu projeto usa `npm` ou `bun` em vez de `pnpm`, você pode omitir o `pnpm` com `--exclude`:

```bash
setupvibe linux bundle install laravel --exclude pnpm
```

Na Omarchy, se quiser manter outro PHP no `PATH` sem sobrescrever o link, defina antes ou depois:

```bash
setupvibe omarchy config set omarchy.exposePhp false
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` e `~/.local/bin` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), escolha o pacote **Laravel** na visão **Pacotes** e pressione `Enter`. Desmarque com `espaço` qualquer item que não queira instalar e pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux`, `remote` e `omarchy`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Laravel** (`/inventory/kit-laravel`), ajuste as chaves dos itens desejados e clique em **Instalar**.

## Conferir

Confirme o estado do inventário e da máquina:

```bash
setupvibe linux check
setupvibe linux doctor
```

Valide as versões e crie um projeto de teste curto em uma pasta temporária:

```bash
php -v
composer --version
laravel --version
pnpm -v
laravel new /tmp/teste-laravel --no-interaction
```

Remova `/tmp/teste-laravel` após confirmar que o scaffold terminou sem erros.

## Remover

Remova os itens do kit individualmente conforme a sua necessidade, começando sempre pela prévia com `--dry-run`:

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

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
