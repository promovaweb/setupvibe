# Node e JavaScript

<!-- setupvibe:catalog:start -->

**Node e JavaScript**: Runtimes e gerenciadores JavaScript/TypeScript: Node.js LTS, Bun, pnpm e PM2.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [Bun](../itens/languages/bun.md) | Linguagens | `linux`, `remote`, `macos` |
| 3 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [PM2](../itens/devops/pm2.md) | DevOps | `linux`, `remote`, `macos` |
| 5 | [Astro CLI](../itens/languages/astro.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `javascript` reúne os runtimes e gerenciadores modernos de JavaScript e TypeScript: Node.js na linha LTS, Bun, pnpm e PM2. Ele prepara a máquina para desenvolver front-ends (React, Astro, Next.js), APIs em Node.js ou Bun e serviços persistentes em segundo plano sem conflitar com pacotes do sistema operacional.

É indicado para desenvolvimento web, scripts de automação e servidores que rodam aplicações Node.js ou Bun.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para preparar o `mise` e o diretório de estado `~/.setupvibe/`.
- **Permissões e rede:** acesso à internet. Os quatro itens são instalados no espaço do usuário pelo `mise` e não pedem `sudo`.
- **Diferenças por edição:** na `omarchy`, o kit usa o Node.js da distribuição e instala `pnpm` pelo `mise` isolado com link em `~/.local/bin` (`bun` e `pm2` não entram nessa edição). Na `server`, o kit instala apenas `node`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show javascript
```

A saída mostra o propósito do kit, os itens presentes na edição ativa, as versões fixadas e o estado atual de cada um.

### 2. Simule o plano com `--dry-run`

```bash
setupvibe linux bundle install javascript --dry-run
```

O comando lista os passos de instalação via `mise` sem alterar a máquina e avisa se já existe outra cópia de `node`, `bun`, `pnpm` ou `pm2` no `PATH` (por exemplo em `~/.bun/bin` ou `~/.npm-global/bin`).

### 3. Leia o plano

Confira a ordem e o papel de cada item do kit:

- [Node.js](../itens/languages/node.md): instala o runtime JavaScript na linha LTS com `npm` e `npx` gerenciados pelo `mise`.
- [Bun](../itens/languages/bun.md): adiciona o runtime, bundler e executor de testes rápido em JavaScript e TypeScript.
- [pnpm](../itens/languages/pnpm.md): instala o gerenciador de pacotes com store compartilhado para monorepos e projetos front-end.
- [PM2](../itens/devops/pm2.md): fornece o gerenciador de processos para manter serviços Node.js ativos em segundo plano (o hook de inicialização no boot permanece opcional).

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install javascript
```

Em uma estação de desenvolvimento onde você não precisa gerenciar processos em segundo plano, deixe o PM2 de fora:

```bash
setupvibe linux bundle install javascript --exclude pm2
```

### 5. Abra um shell novo

Abra um novo terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Node e JavaScript** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar itens indesejados e pressione `i` para confirmar o plano.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Node e JavaScript** (`/inventory/kit-javascript`), ajuste as chaves dos itens e clique em **Instalar**.

## Conferir

Rode a verificação do SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme os binários e crie um projeto de teste curto com `bun` ou `pnpm`:

```bash
node -v
bun --version
pnpm -v
pm2 --version
mkdir -p /tmp/teste-js && cd /tmp/teste-js && bun init -y
```

Se preferir testar um projeto front-end com Vite, rode `pnpm create vite /tmp/teste-vite --template vanilla-ts`. Apague a pasta em `/tmp` ao terminar.

## Remover

Remova os itens do kit individualmente. Sempre confira antes com `--dry-run`:

```bash
setupvibe linux remove pm2 --dry-run
setupvibe linux remove pm2 bun pnpm
```

Se outro kit instalado depender do `node` (como `laravel` ou `promovaweb`), o SetupVibe avisa antes de remover.

**O que fica na máquina:** pastas `node_modules` dos projetos, caches globais do `pnpm` (`~/.local/share/pnpm/store`), pacotes instalados manualmente fora do `mise` e processos já registrados no `~/.pm2` caso você não tenha executado `pm2 kill` antes.

## Problemas comuns

- **`bun` ou `pnpm` responde de uma instalação antiga (`~/.bun/bin` ou `~/.npm-global/bin`):** outro instalador colocou o binário antes dos shims do `mise` no `PATH`. Confirme com `which -a bun pnpm` e ajuste o `PATH` no seu arquivo `.local` ou remova a cópia antiga.
- **Precisa trocar a versão global do Node.js sem editar arquivos na mão:** consulte as linhas disponíveis com `setupvibe linux languages versions node`, defina a desejada com `setupvibe linux languages set node <versão>` e aplique com `setupvibe linux update node`.
- **PM2 não reinicia os processos após o reboot:** o kit instala o binário `pm2`, mas mantém o hook de boot opcional. Confirme com `pm2 list` e, se quiser persistir no boot, rode `pm2 startup` e `pm2 save`.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
