# Ecossistema Promovaweb

<!-- setupvibe:catalog:start -->

**Ecossistema Promovaweb**: CLIs internos da Promovaweb: Specsfy, ClickUpfy, Designfy, Inboundfy, Astrofy e mais.

- **Edições:** `remote`, `macos`, `omarchy`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [specsfy](../itens/promovaweb/specsfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 2 | [clickupfy](../itens/promovaweb/clickupfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 3 | [designfy](../itens/promovaweb/designfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 4 | [discordfy](../itens/promovaweb/discordfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 5 | [inboundfy](../itens/promovaweb/inboundfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 6 | [pagespeedfy](../itens/promovaweb/pagespeedfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 7 | [astrofy](../itens/promovaweb/astrofy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 8 | [ebookfy](../itens/promovaweb/ebookfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 9 | [mvpfy](../itens/promovaweb/mvpfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 10 | [stacksfy](../itens/promovaweb/stacksfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `promovaweb` instala em um único passo os dez CLIs oficiais da Promovaweb publicados no npm (`@promovaweb/*`) nas versões exatas fixadas em `shared/ecosystem/catalog.ts`, deixando cada CLI e seu servidor MCP acessíveis no terminal.

É destinado à equipe da Promovaweb e a quem utiliza os frameworks Specsfy, ClickUpfy, Designfy, Discordfy, Inboundfy, Pagespeedfy, Astrofy, Ebookfy, MVPFy e Stacksfy nas edições `remote`, `macos` ou `omarchy`.

## Antes de começar

- **Edições aceitas:** `remote`, `macos` e `omarchy`.
- **Pré-requisito do SetupVibe:** conclua `setupvibe <edição> init` antes de instalar o kit. Todos os pacotes do kit rodam sobre o runtime `node` pelo `mise`; se o `node` ainda não estiver instalado, o plano do SetupVibe o inclui automaticamente antes dos CLIs.
- **Permissões e rede:** acesso ao registro público do npm. Todos os itens rodam no espaço do usuário pelo `mise` e não exigem `sudo`.
- **Diferença na Omarchy:** na `omarchy`, o SetupVibe instala os pacotes no `mise` isolado em `~/.setupvibe/omarchy/mise` e cria automaticamente o link simbólico de cada CLI em `~/.local/bin`.

## Passo a passo

Os exemplos abaixo usam `remote`. Troque por `macos` ou `omarchy` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe remote bundle show promovaweb
```

A saída mostra os dez CLIs da Promovaweb, as versões exatas fixadas no catálogo e o status de cada um na máquina.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe remote bundle install promovaweb --dry-run
```

O comando lista a instalação do `node` (quando ausente) e cada pacote `npm:@promovaweb/<cli>@<versão>` pelo `mise` sem modificar a máquina. Se já existir uma cópia global instalada via `npm` (por exemplo em `~/.npm-global/bin`), o plano exibe um aviso de precedência no `PATH`.

### 3. Leia o plano

Confira os dez CLIs agrupados por função:

- **Especificação e gestão:** [specsfy](../itens/promovaweb/specsfy.md) conduz especificações de software; [clickupfy](../itens/promovaweb/clickupfy.md) opera tarefas e horas no ClickUp; [mvpfy](../itens/promovaweb/mvpfy.md) estrutura projetos de MVP; [stacksfy](../itens/promovaweb/stacksfy.md) gerencia stacks de infraestrutura.
- **Interface, sites e desempenho:** [designfy](../itens/promovaweb/designfy.md) organiza design systems e viewspecs; [astrofy](../itens/promovaweb/astrofy.md) estrutura sites em Astro e sitespecs; [pagespeedfy](../itens/promovaweb/pagespeedfy.md) mede e audita desempenho no PageSpeed Insights.
- **Conteúdo e comunicação:** [inboundfy](../itens/promovaweb/inboundfy.md) apoia fluxos de copy, marketing e SEO; [ebookfy](../itens/promovaweb/ebookfy.md) compila ebooks; [discordfy](../itens/promovaweb/discordfy.md) envia anúncios e mensagens para canais do Discord.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe remote bundle install promovaweb
```

Se você não usa algum dos CLIs na máquina atual, deixe-o de fora com `--exclude`:

```bash
setupvibe remote bundle install promovaweb --exclude ebookfy
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` (e `~/.local/bin` na Omarchy) no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Ecossistema Promovaweb** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar CLIs que não usa e pressione `i` para confirmar o plano.
- **Na interface web** (`remote` e `omarchy`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Ecossistema Promovaweb** (`/inventory/kit-promovaweb`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide os itens e o ambiente com o SetupVibe:

```bash
setupvibe remote check
setupvibe remote doctor
```

Confirme as versões e o diagnóstico interno dos CLIs principais:

```bash
specsfy --version
clickupfy --version
designfy --version
specsfy doctor
clickupfy doctor
```

Todos os comandos `--version` devem responder com a versão exata declarada no catálogo.

## Remover

Remova cada CLI individualmente, conferindo antes com `--dry-run`:

```bash
setupvibe remote remove specsfy --dry-run
setupvibe remote remove ebookfy mvpfy
```

**O que fica na máquina:** cofres cifrados e credenciais salvos por cada ferramenta na pasta pessoal (como `~/.clickupfy/`, `~/.discordfy/`, `~/.pagespeedfy/`), especificações nos seus repositórios (`specs/`, `.sitespec/`, `viewspec/`) e o runtime `node` compartilhado.

## Problemas comuns

- **O CLI executa uma cópia antiga instalada em `~/.npm-global/bin` em vez da versão do `mise`:** uma instalação anterior com `npm install -g` precede os shims do `mise` no `PATH`. Confirme com `which -a specsfy clickupfy` e remova o pacote global antigo com `npm uninstall -g @promovaweb/<cli>` ou ajuste o `PATH`.
- **Erro `bundle not available` ao tentar instalar na edição `linux` ou `server`:** o kit `promovaweb` está disponível apenas em `remote`, `macos` e `omarchy`. Confirme os kits da sua edição com `setupvibe <edição> bundle list`.
- **`clickupfy doctor` ou `discordfy` reclama de credencial ausente:** o kit instala o binário na versão fixada, mas as chaves e tokens são configurados por usuário no cofre local da ferramenta. Confirme com `<cli> --help` e rode o fluxo de autenticação do respectivo CLI.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
