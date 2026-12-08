# Especificação integrada: Pacotes de instalação no Inventário

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0051 |
| Slug | 0051-inventory-bundles |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-08T15:00:00Z |
| Effort rationale | Conceito novo de dado (catálogo, schema e validação), command com três subcommands, rotas da API, duas tools do MCP, operação pela paridade, visão nova na TUI e na web (bento com detalhe e diálogo de operação), manuais em duas línguas, capturas e jornada e2e. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: aba Pacotes do Inventário na web (/inventory, bento e detalhe em ?bundle=) e visão Pacotes do módulo Inventário da TUI |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "quero fazer pacotes de
instalação, por exemplo, base, laravel, go, rust e ferramentas que compoem o
ecosistema, ia, etc. isso aparece num bento grid na home do iventario, numa
aba inicial, nas outras abas continua como esta". A captura está em
`specs/inbox/processed/2026-12-08-094710-pacotes-de-instalacao-no-inventario.md`
e o item refinado em `specs/backlog/0004-pacotes-de-instalacao.md`.

Hoje o Inventário oferece 84 itens soltos em nove categorias (edição linux).
Quem quer preparar a máquina para Laravel precisa saber que o PHP depende de
`php-build-deps`, que o Composer e o instalador do Laravel são itens à parte
e que o front usa Node e pnpm; quem quer "o terminal da Promovaweb" marca
vinte itens um a um. Não existe o conceito de pacote: só os perfis do
`auto` (`essencial`, `remoto`) e o pack de arquivos da Omarchy, que é outra
coisa.

#### Resultado desejado

- Pacotes de instalação como dado do catálogo: Base, Laravel, Node e
  JavaScript, Python, Go, Rust, Ruby e Rails, IA, Docker e DevOps, Rede,
  Segurança, Documentos e Ecossistema Promovaweb, cada um com nome, descrição,
  ícone, itens em ordem e as edições onde vale.
- Na web, a aba inicial Pacotes do Inventário mostra um bento com o progresso
  e o estado de cada pacote; o detalhe permite tirar itens e instalar o que
  falta pelo diálogo de operação. As outras abas ficam como estão.
- Na TUI, o Inventário abre na visão Pacotes, com as ferramentas a uma tecla.
- Na CLI, `bundle list`, `bundle show` e `bundle install`; na API e no MCP, a
  leitura e a instalação em paridade.

#### Métricas de sucesso

- Instalar o ambiente Laravel numa máquina nova é uma ação (um pacote), com
  plano antes e resultado depois, nas três interfaces.
- Nenhuma aba antiga do Inventário muda de endereço ou comportamento.
- Nenhum caminho novo de instalação: o pacote chama o `install` existente.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Inventário → `shared/inventory.ts` (tipos, perfis), `linux/inventory.json`, `server/inventory.json` e `omarchy/inventory.json`; a edição monta o catálogo em `platforms/base.ts` (`developmentCatalog`) e soma o catálogo da Promovaweb em Remote, macOS e Omarchy (`withEcosystemInventory`).
- **R-002**: Commands → `shared/commands/inventory.ts` (`list`, `install` com init exigido, `--dry-run`, checagem do que já está instalado), `shared/commands/ecosystem.ts` (`catalogCommands` embrulha o `install` de Remote, macOS e Omarchy) e `shared/commands/omarchy-pack.ts` (command `pack` da Omarchy, só com o pacote de arquivos `promovaweb`).
- **R-003**: Estado dos itens → `shared/tui/model.ts` (`inventoryModel`, `itemStatus`, `statusCounts`, `actionsFor`) usado pela TUI e por `inventoryData` da API.
- **R-004**: Web → `web/src/modules/inventory/InventoryPage.tsx` (abas de filtro em `?status=`, categoria em `?category=`, item em `?item=`), `OperationDialog` (plano, confirmação, progresso e resultado, com sudo) e o bento da Home em `web/src/features/dashboard/ModuleBento.tsx` (specs 0046 e 0047).
- **R-005**: Paridade e operações → `shared/parity.ts` (linha `inventory`), `shared/service/api/operations/catalog.ts` (catálogo derivado da paridade, `MACHINE_COMMANDS` do MCP pelo HTTP), `shared/service/api/routes/modules.ts` e `openapi.ts`.
- **R-006**: TUI → `shared/tui/screens.ts` (`inventoryScreen`: categorias, ferramentas, plano na primeira tecla, confirmação na segunda, progresso pelo log), `shared/tui/icons.ts` e `TUI.md` do Hub.
- **R-007**: Composição por edição medida com `bundlesFor` sobre os inventários reais (tabela da seção 9).

#### Fontes e contexto consultados

- Brief do orquestrador (lote O), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0034, 0042, 0046, 0047 e 0050, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `TUI.md` do Hub e `laravel-starter-kit/` (usa `pnpm-workspace.yaml`).

#### Documentação consultada

- Código e manuais do próprio repositório, lidos em 2026-12-08; nenhuma documentação externa.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: a composição medida está na seção 9.

#### Dúvidas respondidas

- **Q**: Qual o nome do command? → **A**: `bundle`, porque `pack` já existe na Omarchy com outro sentido (DEC-001).
- **Q**: pnpm ou bun no Laravel? → **A**: pnpm, o gerenciador do Laravel Starter Kit da Promovaweb (DEC-004).
- **Q**: Onde fica o detalhe do pacote na web? → **A**: painel ao lado do bento com endereço próprio, `/inventory?bundle=<id>` (DEC-003).
- **Q**: A composição está fechada? → **A**: não; é o ponto de partida do orquestrador e o Luiz revisa depois (brief).

#### Dúvidas abertas

- Composição final de cada pacote: revisão do Luiz depois da entrega (não bloqueia).

### 3. Escopo e atores

#### Incluído

- Dados: `shared/bundles.json`, `shared/bundles.schema.json` e `shared/bundles.ts` (tipos, validação, estado).
- CLI: `bundle list`, `bundle show <id>` e `bundle install <id>` em linux, remote, macos, omarchy e server.
- API: `GET /api/v1/bundles`, `GET /api/v1/bundles/{id}`, a ação instalar pacote na paridade (operação `bundle install`) e o documento OpenAPI.
- MCP: tools `bundles` e `bundle_install`; `bundle install` em `MACHINE_COMMANDS`.
- Web: aba Pacotes (bento) como inicial do Inventário e detalhe do pacote.
- TUI: visão Pacotes no módulo Inventário, com quadros de referência.
- Documentação: manuais das edições (pt e en), `docs/comandos.md`, `docs/en/commands.md`, manuais do MCP, guia do usuário com a tabela, glossário, capturas.

#### Fora de escopo

- Item novo de catálogo (ferramentas do ecossistema Go e Rust ficam como sugestão na seção 17).
- Remover um pacote inteiro: a remoção segue item a item pelo Inventário.
- Pacotes no Windows e no WSL: o Windows tem um kit nativo de três itens e o WSL só o item `wsl` (DEC-002).
- Pacotes criados pela pessoa: o catálogo é do SetupVibe.
- `CHANGELOG.md`, versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Desenvolvedor na web**: prepara a máquina por pacote no Inventário.
- **Desenvolvedor no terminal**: usa a TUI ou a CLI.
- **Agente ou integração**: lê e instala pacotes pelo MCP ou pela API.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (06/12/2026): a visão Pacotes existe nas duas, com os mesmos commands.
- **PR-002**: Toda mudança na máquina passa por um command registrado com plano, confirmação, progresso e resultado; a web não tem caminho paralelo.
- **PR-003**: Anatomia da spec 0046, tema Petróleo da spec 0047, bento da Home e layout fluido.
- **PR-004**: `TUI.md` do Hub: cartões com medidor, estado com símbolo, cor e palavra, barra de teclas com `?` e `q`.

### 5. Histórias de usuário

#### US-001 — Ver os pacotes no Inventário da web (P1)

Como desenvolvedor, quero abrir o Inventário e ver num bento os pacotes de instalação com o que já tenho e o que falta, para saber de relance o que preparar.

**Por que P1**: é o pedido do Luiz em 08/12/2026.
**Teste independente**: `bun test web/tests/bundles.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-006, FR-008

#### US-002 — Instalar um pacote com plano e escolha de itens (P1)

Como desenvolvedor, quero instalar o que falta de um pacote, podendo tirar itens que não quero, vendo o plano antes e o resultado depois.

**Por que P1**: sem instalar, o pacote é só uma vitrine.
**Teste independente**: `bun test shared/tests/bundle-cli.test.ts`.
**Requisitos**: FR-003, FR-004, FR-006, FR-007

#### US-003 — Pacotes no terminal (P1)

Como desenvolvedor no terminal, quero os mesmos pacotes na TUI e na CLI.

**Por que P1**: regra de paridade TUI e web de 06/12/2026.
**Teste independente**: `bun test shared/tests/tui-bundles.test.ts`.
**Requisitos**: FR-001, FR-003, FR-007, FR-008

#### US-004 — Pacotes para agentes e integrações (P2)

Como agente pelo MCP ou integração pela API, quero ler os pacotes com o estado e instalar um pacote pelo catálogo de operações.

**Por que P2**: completa a paridade das interfaces do binário.
**Teste independente**: `bun test shared/tests/bundle-api-mcp.test.ts`.
**Requisitos**: FR-004, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — O catálogo de pacotes é válido contra os inventários

**Cobre**: US-003, FR-001, NFR-001

```gherkin
@US-003 @FR-001 @NFR-001 @AC-001
Feature: O catálogo de pacotes é válido contra os inventários

  Scenario: Catálogo conferido
    Given o catálogo shared/bundles.json e os inventários das edições linux, remote, macos, omarchy e server
    When bundleProblems confere o catálogo
    Then a lista de problemas é vazia
    And um catálogo com item inexistente, pacote vazio ou id repetido devolve um problema que nomeia o pacote
```

#### AC-002 — Cada edição mostra só os itens que tem e esconde o pacote sem item

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: Cada edição mostra só os itens que tem e esconde o pacote sem item

  Scenario: Pacotes da edição omarchy
    Given o pacote laravel com php-build-deps, php, composer, laravel-installer, node e pnpm
    When bundlesFor monta os pacotes da edição omarchy
    Then o pacote laravel lista só php-build-deps, php e node, nessa ordem
    And os pacotes go, rust, python e security não aparecem na omarchy
    And as edições windows e wsl não recebem pacote
```

#### AC-003 — O estado do pacote segue o estado dos itens

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-003
Feature: O estado do pacote segue o estado dos itens

  Scenario Outline: Estado calculado pelas linhas do Inventário
    Given um pacote de três itens com os estados <estados>
    When bundleView calcula o pacote
    Then o estado é <estado> com <feitos> de <total>
    Examples:
      | estados                        | estado      | feitos | total |
      | installed, installed, system   | complete    | 3      | 3     |
      | installed, available, other    | partial     | 1      | 3     |
      | available, available, gui      | missing     | 0      | 2     |
      | installed, outdated, available | attention   | 1      | 3     |
      | unavailable, gui, init         | unavailable | 0      | 0     |
```

#### AC-004 — bundle list mostra cada pacote com progresso e estado

**Cobre**: US-003, FR-003, FR-002

```gherkin
@US-003 @FR-003 @FR-002 @AC-004
Feature: bundle list mostra cada pacote com progresso e estado

  Scenario: Lista em texto e em JSON
    Given a edição linux num Debian com node e pnpm instalados pelo SetupVibe
    When a pessoa roda setupvibe linux bundle list --json
    Then data.bundles traz id, name, description, icon, total, done, missing, outdated, failed e state de cada pacote da edição
    And o pacote javascript mostra done 2 de total 4 e state partial
    And sem --json cada linha mostra o medidor, done/total, o estado e o nome
```

#### AC-005 — bundle show detalha os itens e recusa id desconhecido

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-005
Feature: bundle show detalha os itens e recusa id desconhecido

  Scenario: Detalhe de um pacote
    Given a edição linux
    When a pessoa roda setupvibe linux bundle show laravel --json
    Then data.bundle.items lista os seis itens com status, versão e método, na ordem do catálogo
    And setupvibe linux bundle show nada sai com 6 (NOT_FOUND) e nomeia os pacotes aceitos
```

#### AC-006 — bundle install --dry-run planeja só os itens que faltam pelo install

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-006
Feature: bundle install --dry-run planeja só os itens que faltam pelo install

  Scenario: Plano do pacote
    Given o pacote laravel com php e node instalados e init concluído
    When a pessoa roda setupvibe linux bundle install laravel --dry-run --json
    Then o command chama o install da edição com php-build-deps, composer, laravel-installer e pnpm
    And data.bundle.targets lista esses quatro itens e o plano vem do install
    And nada é executado na máquina
```

#### AC-007 — --exclude tira itens do pacote e recusa item fora dele

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: --exclude tira itens do pacote e recusa item fora dele

  Scenario: Excluir itens
    Given o pacote ai sem nenhum item instalado
    When a pessoa roda setupvibe linux bundle install ai --exclude kimi,hermes --dry-run --json
    Then kimi e hermes não chegam ao install e aparecem em data.bundle.excluded
    And --exclude docker sai com 2 (USAGE) porque docker não pertence ao pacote ai
```

#### AC-008 — Pacote completo não instala nada e sai com 0

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-008
Feature: Pacote completo não instala nada e sai com 0

  Scenario: Instalação idempotente
    Given todos os itens do pacote python instalados nas versões fixadas
    When a pessoa roda setupvibe linux bundle install python
    Then o command não chama o install, informa que o pacote está completo e sai com 0
    And data.bundle.targets é vazio
```

#### AC-009 — bundle não colide com pack do Omarchy e fica fora de Windows e WSL

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: bundle não colide com pack do Omarchy e fica fora de Windows e WSL

  Scenario: Árvore de commands por edição
    Given as sete edições registradas
    When a árvore de commands de cada edição é montada
    Then linux, remote, macos, omarchy e server têm bundle com list, show e install
    And a omarchy mantém pack com o pacote promovaweb, sem mudança
    And windows e wsl não têm bundle
```

#### AC-010 — A API lê os pacotes com o estado

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: A API lê os pacotes com o estado

  Scenario: Leitura pela API
    Given o serviço da edição linux com sessão
    When a web pede GET /api/v1/bundles
    Then a resposta traz system e bundles com os campos de bundle list
    And GET /api/v1/bundles/laravel traz o pacote com os itens
    And GET /api/v1/bundles/nada responde 404 not_found
```

#### AC-011 — bundle install entra no catálogo de operações pela paridade

**Cobre**: US-004, US-002, FR-004, NFR-001

```gherkin
@US-004 @US-002 @FR-004 @NFR-001 @AC-011
Feature: bundle install entra no catálogo de operações pela paridade

  Scenario: Operação do pacote
    Given a linha inventory da tabela de paridade com a ação instalar pacote
    When a web pede POST /api/v1/operations com command ["bundle","install"], args ["laravel"] e options {"exclude":"pnpm"}
    Then validateOperation aceita e monta linux bundle install laravel --exclude pnpm com --dry-run para o plano
    And uma opção fora do command responde unknown_option
```

#### AC-012 — O documento OpenAPI descreve as rotas dos pacotes

**Cobre**: US-004, FR-004, NFR-003

```gherkin
@US-004 @FR-004 @NFR-003 @AC-012
Feature: O documento OpenAPI descreve as rotas dos pacotes

  Scenario: Documento da edição
    Given o documento OpenAPI da edição linux
    When as rotas /api/v1/bundles e /api/v1/bundles/{id} são lidas
    Then cada operação tem tag modules, summary, description e resposta 200 com schema
    And a rota com id declara a resposta 404
```

#### AC-013 — A tool bundles do MCP lista e detalha os pacotes

**Cobre**: US-004, FR-005, NFR-001

```gherkin
@US-004 @FR-005 @NFR-001 @AC-013
Feature: A tool bundles do MCP lista e detalha os pacotes

  Scenario: Leitura pelo MCP
    Given o servidor MCP da edição linux
    When um agente chama a tool bundles sem id e depois com id laravel
    Then a primeira chamada roda bundle list --json e a segunda bundle show laravel --json
    And a tool é somente leitura
```

#### AC-014 — A aba Pacotes é a inicial do Inventário e as abas antigas mantêm os endereços

**Cobre**: US-001, FR-006, NFR-003

```gherkin
@US-001 @FR-006 @NFR-003 @AC-014
Feature: A aba Pacotes é a inicial do Inventário e as abas antigas mantêm os endereços

  Scenario: Abas do Inventário
    Given a web da edição linux
    When a pessoa abre /inventory
    Then a primeira aba, Pacotes, está ativa e mostra o bento
    And as abas Todos, Para instalar, Instalados e Com problema seguem com os filtros de antes
    And /inventory?status=installed, /inventory?category=ai e /inventory?item=docker abrem a lista como antes
```

#### AC-015 — Cada célula do bento mostra ícone, nome, descrição, medidor, estado e ação

**Cobre**: US-001, FR-006, FR-002, NFR-002

```gherkin
@US-001 @FR-006 @FR-002 @NFR-002 @AC-015
Feature: Cada célula do bento mostra ícone, nome, descrição, medidor, estado e ação

  Scenario: Células do bento
    Given os pacotes base completo, laravel parcial e go não instalado
    When a aba Pacotes renderiza
    Then cada célula mostra ícone, nome, descrição curta, medidor feitos de total, o estado em símbolo, cor e palavra e a ação principal
    And a célula de laravel é a maior, com o dobro da largura e a lista do que falta
    And a ação principal de base é Ver, a de laravel é Instalar o que falta e a de go é Instalar
```

#### AC-016 — O bento fecha as linhas e se adapta da tela do celular a 2560 px

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-016
Feature: O bento fecha as linhas e se adapta da tela do celular a 2560 px

  Scenario Outline: Grade sem buraco
    Given a aba Pacotes com os pacotes da edição linux
    When a grade tem <colunas> colunas
    Then a soma das células fecha linhas inteiras
    And nenhum rótulo é cortado
    Examples:
      | colunas |
      | 1       |
      | 4       |
      | 6       |
      | 8       |
```

#### AC-017 — O detalhe do pacote tira itens e instala pelo diálogo de operação

**Cobre**: US-002, FR-006, NFR-001

```gherkin
@US-002 @FR-006 @NFR-001 @AC-017
Feature: O detalhe do pacote tira itens e instala pelo diálogo de operação

  Scenario: Detalhe e instalação
    Given a pessoa na aba Pacotes
    When ela abre o pacote laravel (/inventory?bundle=laravel), desliga o Switch de pnpm e clica em Instalar o que falta
    Then o diálogo de operação abre com command ["bundle","install"], args ["laravel"] e options {"exclude":"pnpm"}
    And o diálogo mostra o plano, pede confirmação, segue o progresso e mostra o resultado
    And Atualizar aparece quando há item desatualizado e chama update com esses itens
```

#### AC-018 — A TUI abre o Inventário na visão Pacotes e alterna para as ferramentas

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-018
Feature: A TUI abre o Inventário na visão Pacotes e alterna para as ferramentas

  Scenario: Visão inicial da TUI
    Given a TUI da edição linux a 130×40
    When a pessoa abre o Inventário pela tecla 1
    Then a visão Pacotes mostra um cartão por pacote com ícone, nome, medidor e estado
    And a tecla v mostra as categorias e as ferramentas como antes
    And v de novo volta para os pacotes
```

#### AC-019 — Instalar um pacote na TUI tem plano, confirmação, progresso e resultado

**Cobre**: US-002, FR-007, NFR-001

```gherkin
@US-002 @FR-007 @NFR-001 @AC-019
Feature: Instalar um pacote na TUI tem plano, confirmação, progresso e resultado

  Scenario: Instalar pela TUI
    Given o pacote laravel aberto com Enter
    When a pessoa marca pnpm com espaço para tirar e aperta i
    Then a TUI roda bundle install laravel --exclude pnpm --dry-run e mostra o plano
    And i de novo confirma e roda o command, com progresso vivo do log
    And o resultado aparece com o código de saída
```

#### AC-020 — A visão Pacotes cabe nos tamanhos de referência

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-020
Feature: A visão Pacotes cabe nos tamanhos de referência

  Scenario Outline: Quadros de referência
    Given a TUI em <tamanho> no tema <tema>
    When a visão Pacotes é desenhada
    Then o cabeçalho, a barra de teclas com v, Enter e i e todos os pacotes visíveis aparecem sem texto cortado no meio de palavra
    Examples:
      | tamanho | tema  |
      | 80×24   | night |
      | 100×30  | day   |
      | 130×40  | night |
      | 200×60  | day   |
```

#### AC-021 — Os manuais cobrem o command, as tools, a tela e o termo pacote

**Cobre**: US-003, FR-008, NFR-003

```gherkin
@US-003 @FR-008 @NFR-003 @AC-021
Feature: Os manuais cobrem o command, as tools, a tela e o termo pacote

  Scenario: Documentação
    Given os manuais das edições, docs/comandos.md, docs/en/commands.md, o guia do usuário e o glossário
    When bun run docs:coverage roda
    Then a cobertura é 100% com bundle list, show e install e as tools bundles e bundle_install
    And o guia traz a tabela dos pacotes e o glossário define pacote
```

#### AC-022 — Jornada: abrir Pacotes, ajustar um pacote e instalar

**Cobre**: US-001, US-002, FR-006, NFR-002

```gherkin
@US-001 @US-002 @FR-006 @NFR-002 @AC-022
Feature: Jornada: abrir Pacotes, ajustar um pacote e instalar

  Scenario: Jornada no serviço de ensaio
    Given o serviço da edição linux na porta 7650 com HOME temporário e executor falso
    When a pessoa abre o Inventário, vê o bento, abre Laravel, desliga um item e confirma Instalar o que falta
    Then o executor falso recebe bundle install laravel --exclude <item> e o resultado aparece
    And as abas Todos e Instalados mostram a lista de antes
```

#### AC-023 — O movimento do bento tem versão parada

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-023
Feature: O movimento do bento tem versão parada

  Scenario: Movimento reduzido
    Given prefers-reduced-motion ligado
    When a aba Pacotes entra
    Then as células usam a classe de entrada dos tokens, que fica parada nesse modo
    And o hover e o foco mudam borda e sombra sem deslocar a célula
```

#### AC-024 — Schema e código aceitam as mesmas edições e ícones

**Cobre**: FR-001, NFR-003

```gherkin
@FR-001 @NFR-003 @AC-024
Feature: Schema e código aceitam as mesmas edições e ícones

  Scenario: Paridade do schema
    Given shared/bundles.schema.json e shared/bundles.ts
    When as listas de edições e ícones são comparadas
    Then o enum de edições do schema é igual a BUNDLE_EDITIONS
    And o enum de ícones é igual a BUNDLE_ICONS e cada ícone tem glifo na TUI e componente na web
```

#### AC-025 — A tool bundle_install é ensaio por padrão

**Cobre**: US-004, FR-005, NFR-001

```gherkin
@US-004 @FR-005 @NFR-001 @AC-025
Feature: A tool bundle_install é ensaio por padrão

  Scenario: Instalação pelo MCP
    Given o servidor MCP da edição linux
    When um agente chama bundle_install com id laravel e exclude ["pnpm"]
    Then a tool roda bundle install laravel --exclude pnpm --dry-run --json
    And só com dry_run false o --dry-run sai do argv
```

#### AC-026 — O MCP pelo HTTP conta bundle install como operação da máquina

**Cobre**: FR-005, FR-008

```gherkin
@FR-005 @FR-008 @AC-026
Feature: O MCP pelo HTTP conta bundle install como operação da máquina

  Scenario: MCP do serviço
    Given o catálogo MACHINE_COMMANDS e o manual do MCP
    When machineCommands monta os commands da edição linux
    Then bundle install está na lista e espera a operação em curso
    And o manual do MCP descreve bundles e bundle_install com finalidade, entrada, saída, efeitos e cinco exemplos
```

#### AC-027 — As capturas da TUI e da web mostram a visão Pacotes

**Cobre**: FR-008, NFR-002, US-001

```gherkin
@FR-008 @NFR-002 @US-001 @AC-027
Feature: As capturas da TUI e da web mostram a visão Pacotes

  Scenario: Capturas versionadas
    Given bun run screenshots e a jornada e2e de capturas
    When as imagens são geradas
    Then docs/images/web traz inventario-pacotes em 1366 × 768 no tema escuro com dados de exemplo
    And as capturas da TUI do Inventário mostram a visão Pacotes
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Catálogo de pacotes como dado em `shared/bundles.json`, descrito por `shared/bundles.schema.json`: `id`, `name` e `description` em pt-BR e en, `icon` de uma lista fechada, `editions` (linux, remote, macos, omarchy, server) e `items` em ordem, todos itens existentes do inventário; um item pode estar em mais de um pacote. `bundleProblems` recusa item desconhecido, pacote vazio numa edição declarada, id repetido ou malformado, ícone ou edição fora da lista.
- **FR-002**: Estado de um pacote nesta máquina pelas linhas do Inventário (`inventoryModel`): itens com status, `total` (itens que o SetupVibe instala ou mantém aqui), `done` (instalados ou do sistema), `missing`, `outdated`, `failed` e `state` entre `complete`, `partial`, `missing`, `attention` (falha ou desatualizado) e `unavailable`. Item indisponível, gráfico numa máquina sem tela ou do init fica listado e fora do total. Em cada edição o pacote mostra só os itens dela; pacote sem item não aparece.
- **FR-003**: Command `bundle` em linux, remote, macos, omarchy e server: `bundle list` (medidor, done/total, estado), `bundle show <id>` (itens com status, versão e método; 6 para id desconhecido) e `bundle install <id>` com `--exclude <ids>` (2 para item fora do pacote), `--force`, `--dry-run`, `--confirm-security` e as opções de rede; instala os itens que faltam pelo command `install` da edição (mesmos exit codes), sai com 0 sem chamar o install quando nada falta; `--json` em todos.
- **FR-004**: API: `GET /api/v1/bundles` e `GET /api/v1/bundles/{id}` (404 para id desconhecido) com o modelo de FR-002, tag `modules`, resumo, descrição e respostas no documento OpenAPI; a linha `inventory` da paridade ganha a leitura e a ação instalar pacote (`bundle install`, operação), de modo que `POST /api/v1/operations` aceite `["bundle","install"]` com `--exclude`, `--force` e `--confirm-security`.
- **FR-005**: MCP: tool `bundles` (somente leitura; `id` opcional; roda `bundle list` ou `bundle show`) e tool `bundle_install` (`id`, `exclude`, `force`, `confirm_security`, `dry_run` verdadeiro por padrão); `bundle install` entra em `MACHINE_COMMANDS` para o MCP pelo HTTP.
- **FR-006**: Web: o Inventário ganha a aba inicial Pacotes (`/inventory` sem `status`, `item` ou `category`); Todos passa a `?status=all` e as outras abas mantêm `?status=`; `?item=` e `?category=` abrem a lista como antes. A aba Pacotes é um bento: célula por pacote com ícone, nome, descrição curta, medidor feitos de total, estado em símbolo, cor e palavra e a ação principal; pacote parcial ou com pendência ocupa a célula maior, com o dobro da largura e a lista do que falta (DEC-009); as linhas fecham sem buraco. Clicar abre o detalhe em `?bundle=<id>`: itens com estado e `Switch` para tirar um item, Instalar o que falta e Atualizar pelo `OperationDialog`.
- **FR-007**: TUI: o módulo Inventário abre na visão Pacotes, uma grade de cartões com ícone, nome, medidor, done/total e estado; setas e `h`/`j`/`k`/`l` movem, `Enter` abre o pacote com os itens, `espaço` tira ou devolve um item, `i` planeja e na segunda vez instala com progresso vivo, `U` atualiza os desatualizados, `v` alterna para as categorias e ferramentas de antes, `Esc` volta; quadros de referência versionados.
- **FR-008**: Documentação no mesmo trabalho: manuais das edições com `bundle` (pt e en), `docs/comandos.md`, `docs/en/commands.md`, manuais do MCP com as tools, manuais da TUI com a visão Pacotes, guia do usuário com a tabela dos pacotes, glossário com "pacote", capturas da TUI e da web; `bun run docs:coverage` em 100%.

#### Não funcionais

- **NFR-001**: Um só caminho de instalação: `bundle install` chama o `install` registrado da edição (init, checagem do instalado, plano, sudo, log e `selection.json`), é idempotente e respeita `--dry-run`; MCP e API usam ensaio ou plano antes; nenhum teste instala ou remove algo de verdade (executor falso e `HOME` temporário). **Verificação**: `bun test shared/tests/bundle-cli.test.ts shared/tests/bundle-api-mcp.test.ts`.
- **NFR-002**: Desenho: bento sem buraco em 1366, 1920 e 2560 px, nenhum rótulo cortado em 1366 px, uma coluna em 390 px, tema Petróleo escuro e claro com contraste AA, movimento por tokens com versão parada em `prefers-reduced-motion`; TUI nos tamanhos 80×24, 100×30, 130×40 e 200×60. **Verificação**: `bun test web/tests/bundles.test.tsx shared/tests/tui-bundles.test.ts` e `bun run web/e2e/run.ts bundles`.
- **NFR-003**: Não regressão e paridade: as abas e os endereços antigos do Inventário, as visões de categorias e ferramentas da TUI e os commands existentes seguem iguais; schema e código concordam; `bun run docs:coverage` em 100% e `bun run validate` sem falha. **Verificação**: `bun run validate && bun run docs:coverage`.

#### Erros e casos-limite

- Id de pacote desconhecido → `bundle show` e `bundle install` saem com 6 e listam os aceitos; a API responde 404 `not_found`.
- `--exclude` com item fora do pacote → 2 (`USAGE`) com os itens do pacote.
- Pacote completo → `bundle install` informa e sai com 0 sem chamar o install; a web troca a ação por Ver.
- init não concluído → o `install` sai com 3 (`CONFIG`) e a mensagem de sempre; a web mostra o resultado do diálogo.
- Sistema não suportado → `bundle list` sai com 11, como `list`; a API devolve `system: null` e nenhum pacote.
- Todos os itens tirados no detalhe → Instalar o que falta fica desabilitado com o motivo.
- Item que pede sudo (Docker, Tailscale) → o diálogo de operação pede a senha como no Inventário.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | aba nova com bento, detalhe com Switch, visão nova na TUI | specify, implement |
| ui-components | components | PageHeader, Tabs, OperationDialog, Switch, Meter e o bento da Home reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`) e as skills `setupvibe-v2-dev`,
`setupvibe-docs` e `designfy-webapps`.

#### Contexto existente

- Bun 1.4.5, React 19 com Tailwind 4, shadcn/ui sobre `radix-ui` e `wouter` na web; OpenTUI 0.9.9 na TUI; serviço HTTP próprio em `shared/service/`.

#### Arquitetura e módulos

- `shared/bundles.json`, `shared/bundles.schema.json`, `shared/bundles.ts`: catálogo, schema, `bundleProblems`, `bundlesFor`, `bundleView`, `installTargets`.
- `shared/commands/bundle.ts`: command `bundle` (`list`, `show`, `install`); `install` acha o command `install` da árvore da edição e o executa com os itens que faltam; registrado em `shared/core/cli/commands.ts`.
- `shared/parity.ts`: leitura `GET /api/v1/bundles` e ação `bundle install` na linha `inventory`; o catálogo de operações deriva dela.
- `shared/service/api/routes/modules.ts`: `bundlesData` e as duas rotas; `openapi.ts`: textos das rotas.
- `shared/mcp/tools.ts`: tools `bundles` e `bundle_install`; `operations/catalog.ts`: `bundle install` em `MACHINE_COMMANDS`.
- `shared/tui/bundles.ts`: modelo e desenho da visão Pacotes; `shared/tui/screens.ts`: a visão no `inventoryScreen`, tecla `v`; `shared/tui/icons.ts` e `i18n.ts`.
- `web/src/modules/inventory/`: `BundleBento.tsx`, `BundleDetail.tsx`, `bundles.ts` (regras e ícones) e a aba em `InventoryPage.tsx`; `web/src/lib/api.ts` e `types.ts`.

#### Migrations

- Não aplicável: nada é persistido; o estado vem de `selection.json`, como no Inventário.

#### Models

- Não aplicável: `Bundle` e `BundleView` são tipos em `shared/bundles.ts`.

#### Controllers e casos de uso

- `bundle list|show|install` são os casos de uso; a API, o MCP, a TUI e a web passam por eles ou pelo mesmo modelo.

#### Views e experiência

- Web: aba Pacotes com bento e painel de detalhe. TUI: grade de cartões e tela do pacote.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- A instalação roda como operação do serviço (spec 0031), como a do Inventário.

#### Estrutura de arquivos

```text
shared/bundles.json                        catálogo de pacotes
shared/bundles.schema.json                 schema do catálogo
shared/bundles.ts                          tipos, validação e estado
shared/commands/bundle.ts                  bundle list, show e install
shared/parity.ts                           leitura e operação na linha inventory
shared/service/api/routes/modules.ts       GET /api/v1/bundles e /api/v1/bundles/:id
shared/service/api/openapi.ts              textos das rotas
shared/service/api/operations/catalog.ts   bundle install em MACHINE_COMMANDS
shared/mcp/tools.ts                        tools bundles e bundle_install
shared/tui/bundles.ts                      visão Pacotes da TUI
shared/tui/screens.ts                      tecla v no Inventário
web/src/modules/inventory/BundleBento.tsx  bento da aba Pacotes
web/src/modules/inventory/BundleDetail.tsx detalhe do pacote
web/src/modules/inventory/bundles.ts       regras, tamanhos e ícones
shared/tests/bundles.test.ts
shared/tests/bundle-cli.test.ts
shared/tests/bundle-api-mcp.test.ts
web/tests/bundles.test.tsx
shared/tests/tui-bundles.test.ts
shared/tests/docs-bundles.test.ts
web/e2e/bundles.e2e.ts
viewspec/0022-web-inventory-bundles/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Pacote | `id` | nome e descrição (pt-BR, en), ícone, edições, itens em ordem | agrupa itens do inventário |
| Item do inventário | `id` | o de sempre (`shared/inventory.ts`) | pode estar em vários pacotes |
| Estado do pacote | pacote e máquina | total, done, missing, outdated, failed, state | derivado de `selection.json` e do sistema |

#### Composição inicial por edição

Itens de cada pacote presentes em cada edição (presentes/listados), medidos com `bundlesFor` em 2026-12-08:

| Pacote | linux | remote | macos | omarchy | server |
| --- | --- | --- | --- | --- | --- |
| Base (`base`) | 20/20 | 19/20 | 20/20 | 15/20 | 14/20 |
| Laravel (`laravel`) | 6/6 | 6/6 | 6/6 | 3/6 | — |
| Node e JavaScript (`javascript`) | 4/4 | 4/4 | 4/4 | 1/4 | 1/4 |
| Python (`python`) | 2/2 | 2/2 | 2/2 | — | 1/2 |
| Go (`go`) | 2/2 | 2/2 | 2/2 | — | — |
| Rust (`rust`) | 2/2 | 2/2 | 2/2 | — | — |
| Ruby e Rails (`ruby`) | 3/3 | 3/3 | 3/3 | 1/3 | — |
| IA (`ai`) | 11/11 | 11/11 | 11/11 | 5/11 | 6/11 |
| Docker e DevOps (`devops`) | 6/6 | 6/6 | 6/6 | 3/6 | 5/6 |
| Rede (`network`) | 8/8 | 8/8 | 7/8 | 4/8 | 3/8 |
| Segurança (`security`) | 4/4 | — | — | — | 4/4 |
| Documentos (`documents`) | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| Ecossistema Promovaweb (`promovaweb`) | — | 10/10 | 10/10 | 10/10 | — |

Itens de cada pacote, em ordem:

| Pacote | Itens |
| --- | --- |
| Base | build-deps, mise, zsh, oh-my-zsh, zsh-autosuggestions, zsh-syntax-highlighting, starship, tmux, tpm, bat, eza, zoxide, fzf, ripgrep, fd, jq, neovim, lazygit, unzip, nerd-fonts |
| Laravel | php-build-deps, php, composer, laravel-installer, node, pnpm |
| Node e JavaScript | node, bun, pnpm, pm2 |
| Python | python, uv |
| Go | go, build-deps |
| Rust | rust, build-deps |
| Ruby e Rails | ruby, bundler, rails |
| IA | claude-code, codex, opencode, copilot, kimi, antigravity, skills, herdr, agentlytics, hermes, spec-kit |
| Docker e DevOps | docker, lazydocker, ctop, portainer, ansible, gh |
| Rede | tailscale, openssh-server, mosh, network-tools, gping, bandwhich, trippy, rustscan |
| Segurança | ufw, fail2ban, unattended-upgrades, time-sync |
| Documentos | pandoc, weasyprint, poppler, xmllint, fontconfig, calibre, imagemagick, playwright-chromium |
| Ecossistema Promovaweb | specsfy, clickupfy, designfy, discordfy, inboundfy, pagespeedfy, astrofy, ebookfy, mvpfy, stacksfy |

Ausências por edição: Base no remote sem `nerd-fonts` (gráfico); na omarchy sem zsh, Oh My Zsh, plugins e tpm (a distribuição traz o próprio shell); no server sem eza, ripgrep, fd, Neovim, lazygit e `nerd-fonts`. Laravel na omarchy sem composer, instalador e pnpm. Node e JavaScript na omarchy e no server só com node. Python no server só com uv. Ruby na omarchy só com ruby. IA na omarchy sem kimi, antigravity, skills, agentlytics, hermes e spec-kit; no server sem kimi, antigravity, agentlytics, hermes e spec-kit. Docker e DevOps na omarchy sem ctop, Portainer e Ansible; no server sem lazydocker. Rede no macOS sem `openssh-server`; na omarchy sem gping, bandwhich, trippy e rustscan; no server sem mosh e as quatro de diagnóstico.

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Pacote | missing | instalar parte dos itens | partial | total não muda |
| Pacote | partial | instalar o que falta | complete | done = total |
| Pacote | complete | inventário fixa versão nova | attention | outdated lista os itens |
| Pacote | attention | update dos desatualizados | complete | |
| Pacote | qualquer | sistema sem nenhum item instalável | unavailable | total = 0 |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec [`viewspec/0022-web-inventory-bundles/VIEWSPEC.md`](../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md).

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens Petróleo, `PageHeader`, `Tabs`, `Panel`, `Meter`, `StateBadge`, `Switch`, `OperationDialog`, textos em `web/src/i18n/web-messages.ts`, ícones lucide.
- TUI: OpenTUI, `panel`, `meter` de `style.ts`, ícones de `icons.ts`, textos em `shared/tui/i18n.ts` (pt-BR e en).

#### Telas e responsabilidades

- **Inventário › Pacotes** (`/inventory`): ver os pacotes, o progresso e o estado, e chegar à ação principal de cada um.
- **Detalhe do pacote** (`/inventory?bundle=<id>`): ver os itens com estado, tirar itens, instalar o que falta e atualizar.
- **Inventário › Todos, Acionáveis, Instalados, Problemas**: a lista de antes.
- **TUI › Inventário › Pacotes**: a grade de cartões e a tela do pacote; `v` leva às ferramentas.

#### Fluxo de informação e navegação

- A pessoa abre o Inventário (tecla 1 ou barra lateral), vê o bento, clica numa célula ou na ação; no detalhe, desliga os itens que não quer e clica em Instalar o que falta; o diálogo mostra o plano, pede confirmação, segue o progresso e mostra o resultado; ao fechar, o bento recarrega.

#### Menus e navegação principal

- **Menu**: abas do Inventário — **Rótulo**: Pacotes — **Destino**: `/inventory`, antes de Todos (`/inventory?status=all`).

#### Formulários e ações

- Detalhe: um `Switch` por item instalável (ligado = entra na instalação), Instalar o que falta (primária, desabilitada sem alvo), Atualizar (quando há desatualizado), Ver na lista (abre `?item=`) e Fechar.

#### Composição e disposição

- `PageHeader` do Inventário; faixa de abas; o bento ocupa a largura; com o detalhe aberto, o bento à esquerda e o painel à direita a partir de `lg`, um embaixo do outro no telefone.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Pacotes | BundleBento | grade, tamanhos e células | web/src/modules/inventory/BundleBento.tsx | grade do ModuleBento, Meter, StateBadge | próprio | extensão do padrão |
| Pacotes | BundleDetail | itens, Switch, ações | web/src/modules/inventory/BundleDetail.tsx | Panel, Switch, Button | shadcn/ui | reuso |
| Pacotes | bundles.ts | estado, tamanho, ícone e ação | web/src/modules/inventory/bundles.ts | regras puras | próprio | novo |
| Inventário | InventoryPage | aba Pacotes e endereços | web/src/modules/inventory/InventoryPage.tsx | Tabs | próprio | extensão |

#### Estados e acessibilidade

- Carregando: esqueleto com a forma das células. Erro: `RegionState` com Tentar de novo. Sistema não suportado: `EmptyNote`. Nenhum pacote: `EmptyNote` com o motivo.
- Cada célula é um link com nome acessível (nome do pacote, done de total e estado); o `Switch` tem rótulo com o nome do item; o foco visível usa o anel do tema; ordem de foco segue a leitura.
- Contraste AA nos dois temas; estado com símbolo, cor e palavra.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- O bento da aba Pacotes não é listagem CRUD: o pedido é um bento grid; a lista de itens de cada pacote, no detalhe, mostra o `id` do item.
- **consultar**: o detalhe do pacote abre pela célula inteira, link por mouse e teclado — Tarefa: T033

Listar (como tabela), criar, editar e apagar não se aplicam: o catálogo é do SetupVibe.

#### Revisão visual durante o desenvolvimento

- A tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366, 1920 e 2560 px, escuro e claro, pelo ensaio da porta 7650, e na TUI nos quatro tamanhos de referência.

#### APIs expostas

- `GET /api/v1/bundles`: `{ system, bundles: BundleView[] }`; sessão ou chave da API.
- `GET /api/v1/bundles/{id}`: `{ system, bundle: BundleView }`; 404 `not_found`.
- `POST /api/v1/operations` com `["bundle","install"]`.
- Commands `bundle list|show|install` com `--json`; tools `bundles` e `bundle_install`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Nenhum evento novo; o progresso da operação usa os tópicos existentes.

### 11. Estratégia TDD

- **Unidade**: catálogo, estado, regras do bento e da TUI.
- **Integração/contrato**: commands num contexto simulado com executor falso, rotas da API, catálogo de operações, tools do MCP, documento OpenAPI, quadros da TUI, componentes da web e manuais.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/bundles.e2e.ts` no serviço de ensaio da porta 7650 com `HOME` temporário e executor falso.
- **Verificação manual**: leitura das capturas de `shots-0051/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-003, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | caso `AC-001` em shared/tests/bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-001` | Verde desde a primeira execução: os dados (T028) foram escritos no desenho para medir a composição; registrado como exceção honesta, sem RED observado. | GREEN: `bun test shared/tests/bundles.test.ts` com 4 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-001, FR-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em shared/tests/bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-002` | Verde desde a primeira execução, pelo mesmo motivo do AC-001. | GREEN: `bun test shared/tests/bundles.test.ts` com 4 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-003` | Verde desde a primeira execução, pelo mesmo motivo do AC-001. | GREEN: `bun test shared/tests/bundles.test.ts` com 4 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-003, FR-002, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-004` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-003, AC-005 | AC-005 na seção 6 | caso `AC-005` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-005` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-002, FR-003, NFR-001, AC-006 | AC-006 na seção 6 | caso `AC-006` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-006` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-002, FR-003, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-007` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-002, FR-003, NFR-001, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-008` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-003, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/bundle-cli.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-009` | RED: Cannot find module '../commands/bundle' (exit 1). | GREEN: `bun test shared/tests/bundle-cli.test.ts` com 7 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-004, FR-004, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-010` | RED: GET /api/v1/bundles responde 404 not_found (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-004, US-002, FR-004, NFR-001, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-011` | RED: bundle install fora de webOperations (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-004, FR-004, NFR-003, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-012` | RED: /api/v1/bundles ausente do OpenAPI (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-004, FR-005, NFR-001, AC-013 | AC-013 na seção 6 | caso `AC-013` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-013` | RED: tool bundles não registrada (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-006, NFR-003, AC-014 | AC-014 na seção 6 | caso `AC-014` em web/tests/bundles.test.tsx com marcador próprio `SPECSFY: SPEC-0051 AC-014` | RED: Cannot find module '../src/modules/inventory/bundles.ts' (exit 1). | GREEN: `bun test web/tests/bundles.test.tsx` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-006, FR-002, NFR-002, AC-015 | AC-015 na seção 6 | caso `AC-015` em web/tests/bundles.test.tsx com marcador próprio `SPECSFY: SPEC-0051 AC-015` | RED: Cannot find module '../src/modules/inventory/bundles.ts' (exit 1). | GREEN: `bun test web/tests/bundles.test.tsx` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-006, NFR-002, AC-016 | AC-016 na seção 6 | caso `AC-016` em web/tests/bundles.test.tsx com marcador próprio `SPECSFY: SPEC-0051 AC-016` | RED: Cannot find module '../src/modules/inventory/bundles.ts' (exit 1). | GREEN: `bun test web/tests/bundles.test.tsx` com 6 pass, 0 fail (exit 0), em 2026-12-08. No serviço de ensaio, o e2e confere a grade sem buraco em 390, 1366, 1920 e 2560 px (DEC-009). | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-002, FR-006, NFR-001, AC-017 | AC-017 na seção 6 | caso `AC-017` em web/tests/bundles.test.tsx com marcador próprio `SPECSFY: SPEC-0051 AC-017` | RED: Cannot find module '../src/modules/inventory/bundles.ts' (exit 1). | GREEN: `bun test web/tests/bundles.test.tsx` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-007, NFR-003, AC-018 | AC-018 na seção 6 | caso `AC-018` em shared/tests/tui-bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-018` | RED: Cannot find module '../tui/bundles.ts' (exit 1). | GREEN: `bun test shared/tests/tui-bundles.test.ts` com 3 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-002, FR-007, NFR-001, AC-019 | AC-019 na seção 6 | caso `AC-019` em shared/tests/tui-bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-019` | RED: Cannot find module '../tui/bundles.ts' (exit 1). | GREEN: `bun test shared/tests/tui-bundles.test.ts` com 3 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-007, NFR-002, AC-020 | AC-020 na seção 6 | caso `AC-020` em shared/tests/tui-bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-020` | RED: Cannot find module '../tui/bundles.ts' (exit 1). | GREEN: `bun test shared/tests/tui-bundles.test.ts` com 3 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-003, FR-008, NFR-003, AC-021 | AC-021 na seção 6 | caso `AC-021` em shared/tests/docs-bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-021` | RED: linux/docs/cli.md sem `bundle list` (exit 1). | GREEN: `bun test shared/tests/docs-bundles.test.ts` com 2 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, US-002, FR-006, NFR-002, AC-022 | AC-022 na seção 6 | caso `AC-022` em web/e2e/bundles.e2e.ts com marcador próprio `SPECSFY: SPEC-0051 AC-022` | RED: e2e depende da aba Pacotes; o seletor [data-bundle-bento] não existe (jornada não pode passar antes da implementação). | GREEN: `SV_E2E_PORT=7650 bun run web/e2e/run.ts bundles` com 23 pass, 0 fail (exit 0): bento sem buraco nem rótulo cortado em 390, 1366, 1920 e 2560 px, escuro e claro; detalhe de Laravel sem composer e plano pelo diálogo; abas antigas. O caso AC-022 de `web/tests/bundles.test.tsx` (6 pass) mantém a jornada ligada ao runner. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-001, FR-006, NFR-002, AC-023 | AC-023 na seção 6 | caso `AC-023` em web/tests/bundles.test.tsx com marcador próprio `SPECSFY: SPEC-0051 AC-023` | RED: Cannot find module '../src/modules/inventory/bundles.ts' (exit 1). | GREEN: `bun test web/tests/bundles.test.tsx` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| FR-001, NFR-003, AC-024 | AC-024 na seção 6 | caso `AC-024` em shared/tests/bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-024` | RED: `icon("php")` vazio, sem entrada de ícone para os pacotes (exit 1). | GREEN: `bun test shared/tests/bundles.test.ts` com 4 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| US-004, FR-005, NFR-001, AC-025 | AC-025 na seção 6 | caso `AC-025` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-025` | RED: tool bundle_install não registrada (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| FR-005, FR-008, AC-026 | AC-026 na seção 6 | caso `AC-026` em shared/tests/bundle-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-026` | RED: bundle install fora de machineCommands (exit 1). | GREEN: `bun test shared/tests/bundle-api-mcp.test.ts` com 6 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |
| FR-008, NFR-002, US-001, AC-027 | AC-027 na seção 6 | caso `AC-027` em shared/tests/docs-bundles.test.ts com marcador próprio `SPECSFY: SPEC-0051 AC-027` | RED: docs/images/web/inventario-pacotes.png ausente (exit 1). | GREEN: `bun test shared/tests/docs-bundles.test.ts` com 2 pass, 0 fail (exit 0), em 2026-12-08. | `bun run validate` (typecheck, testes e build): 1482 pass, 0 fail, 9 skip, exit 0; `bun run docs:coverage` 100% nas 7 edições e 2 línguas; markdownlint 0 problemas em 45 arquivos. |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-002, AC-003, AC-014, AC-015, AC-016, AC-022, AC-023, AC-027 | Integração e e2e | `bun test shared/tests/bundles.test.ts` e `bun test web/tests/bundles.test.tsx` e `bun run web/e2e/run.ts bundles` e `bun test shared/tests/docs-bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| US-002 | AC-006, AC-007, AC-008, AC-011, AC-017, AC-019, AC-022 | Integração e e2e | `bun test shared/tests/bundle-cli.test.ts` e `bun test shared/tests/bundle-api-mcp.test.ts` e `bun test web/tests/bundles.test.tsx` e `bun test shared/tests/tui-bundles.test.ts` e `bun run web/e2e/run.ts bundles` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| US-003 | AC-001, AC-004, AC-005, AC-009, AC-018, AC-020, AC-021 | Integração | `bun test shared/tests/bundles.test.ts` e `bun test shared/tests/bundle-cli.test.ts` e `bun test shared/tests/tui-bundles.test.ts` e `bun test shared/tests/docs-bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| US-004 | AC-010, AC-011, AC-012, AC-013, AC-025 | Integração | `bun test shared/tests/bundle-api-mcp.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-001 | AC-001, AC-002, AC-024 | Integração | `bun test shared/tests/bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-002 | AC-002, AC-003, AC-004, AC-015 | Integração | `bun test shared/tests/bundles.test.ts` e `bun test shared/tests/bundle-cli.test.ts` e `bun test web/tests/bundles.test.tsx` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-003 | AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 | Integração | `bun test shared/tests/bundle-cli.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-004 | AC-010, AC-011, AC-012 | Integração | `bun test shared/tests/bundle-api-mcp.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-005 | AC-013, AC-025, AC-026 | Integração | `bun test shared/tests/bundle-api-mcp.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-006 | AC-014, AC-015, AC-016, AC-017, AC-022, AC-023 | Integração e e2e | `bun test web/tests/bundles.test.tsx` e `bun run web/e2e/run.ts bundles` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-007 | AC-018, AC-019, AC-020 | Integração | `bun test shared/tests/tui-bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| FR-008 | AC-021, AC-026, AC-027 | Integração | `bun test shared/tests/docs-bundles.test.ts` e `bun test shared/tests/bundle-api-mcp.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| NFR-001 | AC-001, AC-006, AC-008, AC-011, AC-013, AC-017, AC-019, AC-025 | Integração | `bun test shared/tests/bundles.test.ts` e `bun test shared/tests/bundle-cli.test.ts` e `bun test shared/tests/bundle-api-mcp.test.ts` e `bun test web/tests/bundles.test.tsx` e `bun test shared/tests/tui-bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| NFR-002 | AC-015, AC-016, AC-020, AC-022, AC-023, AC-027 | Integração e e2e | `bun test web/tests/bundles.test.tsx` e `bun test shared/tests/tui-bundles.test.ts` e `bun run web/e2e/run.ts bundles` e `bun test shared/tests/docs-bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |
| NFR-003 | AC-012, AC-014, AC-018, AC-021, AC-024 | Integração | `bun test shared/tests/bundle-api-mcp.test.ts` e `bun test web/tests/bundles.test.tsx` e `bun test shared/tests/tui-bundles.test.ts` e `bun test shared/tests/docs-bundles.test.ts` e `bun test shared/tests/bundles.test.ts` | Passou: `bun run validate` exit 0 (1482 pass, 0 fail) e os casos com marcador `SPECSFY: SPEC-0051` verdes nos arquivos da linha. |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 27 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 51 --project . --allow-draft` e `specsfy gate findings 51 --project .`
- **Contagens**: US 4, FR 8, NFR 3, AC 27.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed — 2026-12-08: gate tasks, evidence e trace aprovados; RED observado em 24 de 27 AC (AC-001 a 003 verdes por exceção registrada).
- **Comando**: `specsfy gate tasks 51 --project .`, `specsfy gate evidence 51 --project .` e `specsfy gate trace 51 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da aba Pacotes e do detalhe, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 51 --project .` e `specsfy gate evidence 51 --delivery --project .`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-003] Derivar do AC-001 um caso `bun test` falhando em shared/tests/bundles.test.ts — Refs: AC-001, US-003, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-003, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-003","FR-001","NFR-001"],"files":["shared/tests/bundles.test.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts","exit":0}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em shared/tests/bundles.test.ts — Refs: AC-002, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002"],"files":["shared/tests/bundles.test.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts","exit":0}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/bundles.test.ts — Refs: AC-003, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-002"],"files":["shared/tests/bundles.test.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts","exit":0}]} -->

- [x] T004 [P] [TEST] [TDD] [US-003] Derivar do AC-004 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-004, US-003, FR-003, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-003, FR-003, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-003","FR-003","FR-002"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-003] Derivar do AC-005 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-005, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-003, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-003","FR-003"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-006, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-003","NFR-001"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-003"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-008, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-003","NFR-001"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/bundle-cli.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-003"],"files":["shared/tests/bundle-cli.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-004] Derivar do AC-010 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-004, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-004","FR-004"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-004] Derivar do AC-011 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-011, US-004, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-004, US-002, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-004","US-002","FR-004","NFR-001"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-004] Derivar do AC-012 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-012, US-004, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-004, FR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-004","FR-004","NFR-003"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-004] Derivar do AC-013 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-013, US-004, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-004, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-004","FR-005","NFR-001"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-001] Derivar do AC-014 um caso `bun test` falhando em web/tests/bundles.test.tsx — Refs: AC-014, US-001, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-001, FR-006, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bundles.test.tsx` o caso com o marcador `SPECSFY: SPEC-0051 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-001","FR-006","NFR-003"],"files":["web/tests/bundles.test.tsx"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-001] Derivar do AC-015 um caso `bun test` falhando em web/tests/bundles.test.tsx — Refs: AC-015, US-001, FR-006, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-001, FR-006, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bundles.test.tsx` o caso com o marcador `SPECSFY: SPEC-0051 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-001","FR-006","FR-002","NFR-002"],"files":["web/tests/bundles.test.tsx"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-001] Derivar do AC-016 um caso `bun test` falhando em web/tests/bundles.test.tsx — Refs: AC-016, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bundles.test.tsx` o caso com o marcador `SPECSFY: SPEC-0051 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-001","FR-006","NFR-002"],"files":["web/tests/bundles.test.tsx"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-002] Derivar do AC-017 um caso `bun test` falhando em web/tests/bundles.test.tsx — Refs: AC-017, US-002, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-002, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bundles.test.tsx` o caso com o marcador `SPECSFY: SPEC-0051 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-002","FR-006","NFR-001"],"files":["web/tests/bundles.test.tsx"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-003] Derivar do AC-018 um caso `bun test` falhando em shared/tests/tui-bundles.test.ts — Refs: AC-018, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-003, FR-007, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-003","FR-007","NFR-003"],"files":["shared/tests/tui-bundles.test.ts"],"commands":[{"run":"bun test shared/tests/tui-bundles.test.ts","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-002] Derivar do AC-019 um caso `bun test` falhando em shared/tests/tui-bundles.test.ts — Refs: AC-019, US-002, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-002, FR-007, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-002","FR-007","NFR-001"],"files":["shared/tests/tui-bundles.test.ts"],"commands":[{"run":"bun test shared/tests/tui-bundles.test.ts","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Derivar do AC-020 um caso `bun test` falhando em shared/tests/tui-bundles.test.ts — Refs: AC-020, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-003, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-003","FR-007","NFR-002"],"files":["shared/tests/tui-bundles.test.ts"],"commands":[{"run":"bun test shared/tests/tui-bundles.test.ts","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-003] Derivar do AC-021 um caso `bun test` falhando em shared/tests/docs-bundles.test.ts — Refs: AC-021, US-003, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-003, FR-008, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/docs-bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-003","FR-008","NFR-003"],"files":["shared/tests/docs-bundles.test.ts"],"commands":[{"run":"bun test shared/tests/docs-bundles.test.ts","exit":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-001] Derivar do AC-022 um caso `bun test` falhando em web/e2e/bundles.e2e.ts — Refs: AC-022, US-001, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-001, US-002, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/e2e/bundles.e2e.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-001","US-002","FR-006","NFR-002"],"files":["web/e2e/bundles.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts bundles","exit":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-001] Derivar do AC-023 um caso `bun test` falhando em web/tests/bundles.test.tsx — Refs: AC-023, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bundles.test.tsx` o caso com o marcador `SPECSFY: SPEC-0051 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-001","FR-006","NFR-002"],"files":["web/tests/bundles.test.tsx"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":1}]} -->

- [x] T024 [P] [TEST] [TDD] [US-001] Derivar do AC-024 um caso `bun test` falhando em shared/tests/bundles.test.ts — Refs: AC-024, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, FR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-024 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","FR-001","NFR-003"],"files":["shared/tests/bundles.test.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts","exit":1}]} -->

- [x] T025 [P] [TEST] [TDD] [US-004] Derivar do AC-025 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-025, US-004, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-004, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-025 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-004","FR-005","NFR-001"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T026 [P] [TEST] [TDD] [US-001] Derivar do AC-026 um caso `bun test` falhando em shared/tests/bundle-api-mcp.test.ts — Refs: AC-026, FR-005, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, FR-005, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bundle-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-026 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","FR-005","FR-008"],"files":["shared/tests/bundle-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":1}]} -->

- [x] T027 [P] [TEST] [TDD] [US-001] Derivar do AC-027 um caso `bun test` falhando em shared/tests/docs-bundles.test.ts — Refs: AC-027, FR-008, NFR-002, US-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, FR-008, NFR-002, US-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/docs-bundles.test.ts` o caso com o marcador `SPECSFY: SPEC-0051 AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-027 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","FR-008","NFR-002","US-001"],"files":["shared/tests/docs-bundles.test.ts"],"commands":[{"run":"bun test shared/tests/docs-bundles.test.ts","exit":1}]} -->

#### Fase 2 — Dados, commands, API, MCP, TUI, web e documentação

- [x] T028 [CODE] [US-003] Escrever o catálogo, a validação JSON e o modelo dos pacotes (arquivos de dados, sem banco) em shared/bundles.json, shared/bundles.schema.json e shared/bundles.ts — Refs: AC-001, US-003, FR-001, NFR-001, AC-002, US-001, FR-002, AC-003, AC-024, NFR-003 — Depends: T001, T002, T003, T024
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever o catálogo, a validação JSON e o modelo dos pacotes (arquivos de dados, sem banco) em shared/bundles.json, shared/bundles.schema.json e shared/bundles.ts.
  - [x] **VERIFY**: `bun test shared/tests/bundles.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T028","refs":["AC-001","US-003","FR-001","NFR-001","AC-002","US-001","FR-002","AC-003","AC-024","NFR-003"],"files":["shared/bundles.json","shared/bundles.schema.json","shared/bundles.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts","exit":0}]} -->

- [x] T029 [CODE] [US-002] Criar o command bundle (list, show, install) em shared/commands/bundle.ts e registrá-lo em shared/core/cli/commands.ts — Refs: AC-004, US-003, FR-003, FR-002, AC-005, AC-006, US-002, NFR-001, AC-007, AC-008, AC-009 — Depends: T028, T004, T005, T006, T007, T008, T009
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar o command bundle (list, show, install) em shared/commands/bundle.ts e registrá-lo em shared/core/cli/commands.ts.
  - [x] **VERIFY**: `bun test shared/tests/bundle-cli.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","US-003","FR-003","FR-002","AC-005","AC-006","US-002","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/commands/bundle.ts","shared/core/cli/commands.ts"],"commands":[{"run":"bun test shared/tests/bundle-cli.test.ts","exit":0}]} -->

- [x] T030 [CODE] [US-004] Ligar a API (rotas e documento), a paridade e o MCP em shared/service/api/routes/modules.ts, shared/service/api/openapi.ts, shared/parity.ts, shared/service/api/operations/catalog.ts e shared/mcp/tools.ts — Refs: AC-010, US-004, FR-004, AC-011, US-002, NFR-001, AC-012, NFR-003, AC-013, FR-005, AC-025, AC-026, FR-008 — Depends: T029, T010, T011, T012, T013, T025, T026
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ligar a API (rotas e documento), a paridade e o MCP em shared/service/api/routes/modules.ts, shared/service/api/openapi.ts, shared/parity.ts, shared/service/api/operations/catalog.ts e shared/mcp/tools.ts.
  - [x] **VERIFY**: `bun test shared/tests/bundle-api-mcp.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T030","refs":["AC-010","US-004","FR-004","AC-011","US-002","NFR-001","AC-012","NFR-003","AC-013","FR-005","AC-025","AC-026","FR-008"],"files":["shared/service/api/routes/modules.ts","shared/service/api/openapi.ts","shared/parity.ts","shared/service/api/operations/catalog.ts","shared/mcp/tools.ts","shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap","shared/tests/mcp-tools.test.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts","exit":0}]} -->

- [x] T031 [CODE] [US-003] Criar a visão Pacotes da TUI em shared/tui/bundles.ts e ligá-la ao módulo Inventário em shared/tui/screens.ts, com ícones e textos — Refs: AC-018, US-003, FR-007, NFR-003, AC-019, US-002, NFR-001, AC-020, NFR-002 — Depends: T029, T018, T019, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a visão Pacotes da TUI em shared/tui/bundles.ts e ligá-la ao módulo Inventário em shared/tui/screens.ts, com ícones e textos.
  - [x] **VERIFY**: `bun test shared/tests/tui-bundles.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da visão Pacotes nos quadros 80×24, 100×30, 130×40 e 200×60, nos temas night e day.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T031","refs":["AC-018","US-003","FR-007","NFR-003","AC-019","US-002","NFR-001","AC-020","NFR-002"],"files":["shared/tui/bundles.ts","shared/tui/screens.ts","shared/tui/icons.ts","shared/tui/i18n.ts","shared/tests/tui-frames/bundles-80x24.txt","shared/tests/tui-frames/bundles-100x30.txt","shared/tests/tui-frames/bundles-130x40.txt"],"commands":[{"run":"bun test shared/tests/tui-bundles.test.ts","exit":0}]} -->

- [x] T032 [CODE] [US-001] Ligar os dados da web aos pacotes em web/src/lib/api.ts e web/src/lib/types.ts — Refs: AC-014, US-001, FR-006, NFR-003, AC-015, FR-002, NFR-002 — Depends: T030, T014, T015
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ligar os dados da web aos pacotes em web/src/lib/api.ts e web/src/lib/types.ts.
  - [x] **VERIFY**: `bun test web/tests/bundles.test.tsx` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T032","refs":["AC-014","US-001","FR-006","NFR-003","AC-015","FR-002","NFR-002"],"files":["web/src/lib/api.ts","web/src/lib/types.ts"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":0}]} -->

- [x] T033 [CODE] [US-001] Criar a aba Pacotes (listar pacotes no bento e consultar o detalhe pelo link da célula inteira) em web/src/modules/inventory/BundleBento.tsx, BundleDetail.tsx, bundles.ts e InventoryPage.tsx — Refs: AC-014, US-001, FR-006, NFR-003, AC-015, FR-002, NFR-002, AC-016, AC-017, US-002, NFR-001, AC-023 — Depends: T032, T014, T015, T016, T017, T023
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a aba Pacotes (listar pacotes no bento e consultar o detalhe pelo link da célula inteira) em web/src/modules/inventory/BundleBento.tsx, BundleDetail.tsx, bundles.ts e InventoryPage.tsx.
  - [x] **VERIFY**: `bun test web/tests/bundles.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da aba Pacotes e do detalhe em 390, 1366, 1920 e 2560 px, escuro e claro, pelo ensaio da porta 7650.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T033","refs":["AC-014","US-001","FR-006","NFR-003","AC-015","FR-002","NFR-002","AC-016","AC-017","US-002","NFR-001","AC-023"],"files":["web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/BundleDetail.tsx","web/src/modules/inventory/bundles.ts","web/src/modules/inventory/InventoryPage.tsx","web/src/i18n/web-messages.ts","web/tests/harness.tsx","web/tests/modules/fixtures.ts"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":0}]} -->

- [x] T034 [CODE] [US-002] Escrever a jornada e2e e as capturas da aba Pacotes em web/e2e/bundles.e2e.ts e web/e2e/run.ts — Refs: AC-022, US-001, US-002, FR-006, NFR-002, AC-027, FR-008 — Depends: T033, T022
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever a jornada e2e e as capturas da aba Pacotes em web/e2e/bundles.e2e.ts e web/e2e/run.ts.
  - [x] **VERIFY**: `bun run web/e2e/run.ts bundles` com saída 0.
  - [x] **VISUAL**: Ler as capturas de shots-0051/ em 390, 1366, 1920 e 2560 px, escuro e claro, e as abas antigas, conferindo bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T034","refs":["AC-022","US-001","US-002","FR-006","NFR-002","AC-027","FR-008"],"files":["web/e2e/bundles.e2e.ts","web/e2e/run.ts","web/e2e/screens.ts","web/e2e/modules.e2e.ts","docs/images/web/inventario-pacotes.png","docs/images/web/inventario-pacote.png"],"commands":[{"run":"bun run web/e2e/run.ts bundles","exit":0}]} -->

- [x] T035 [DOC] [US-003] Atualizar os manuais das edições, docs/comandos.md, docs/en/commands.md, os manuais do MCP e da TUI, o guia do usuário com a tabela e o glossário — Refs: AC-021, US-003, FR-008, NFR-003, AC-026, FR-005, AC-027, NFR-002, US-001 — Depends: T031, T034, T021, T027
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais das edições, docs/comandos.md, docs/en/commands.md, os manuais do MCP e da TUI, o guia do usuário com a tabela e o glossário.
  - [x] **VERIFY**: `bun test shared/tests/docs-bundles.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T035","refs":["AC-021","US-003","FR-008","NFR-003","AC-026","FR-005","AC-027","NFR-002","US-001"],"files":["docs/comandos.md","docs/en/commands.md","linux/docs/cli.md","linux/docs/mcp.md","linux/docs/tui.md","docs/user/03-itens-e-versoes.md","docs/user/11-problemas-e-glossario.md","docs/user/12-servico-web-api-e-mcp.md","scripts/screenshot-capture.ts","docs/images/tui/linux-inventario-pacotes.png"],"commands":[{"run":"bun test shared/tests/docs-bundles.test.ts","exit":0}]} -->

- [x] T036 [DOC] [US-001] Registrar o bento dos pacotes em INTERFACE.md, DESIGNSYSTEM.MD, VIEWSPEC.md e viewspec/0022-web-inventory-bundles/VIEWSPEC.md e rodar o sweep da Hallmark — Refs: AC-015, US-001, FR-006, FR-002, NFR-002, AC-016, AC-023 — Depends: T033
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Registrar o bento dos pacotes em INTERFACE.md, DESIGNSYSTEM.MD, VIEWSPEC.md e viewspec/0022-web-inventory-bundles/VIEWSPEC.md e rodar o sweep da Hallmark.
  - [x] **VERIFY**: `bun test web/tests/bundles.test.tsx` com saída 0.
  - [x] **VISUAL**: Sweep da Hallmark sobre as capturas da aba Pacotes: bordas, espaçamentos, margens, padding, tipografia, hierarquia, contraste e movimento parado.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T036","refs":["AC-015","US-001","FR-006","FR-002","NFR-002","AC-016","AC-023"],"files":["INTERFACE.md","DESIGNSYSTEM.MD","VIEWSPEC.md","viewspec/0022-web-inventory-bundles/VIEWSPEC.md","PROJECT.md"],"commands":[{"run":"bun test web/tests/bundles.test.tsx","exit":0}]} -->

- [x] T037 [TEST] [US-003] Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0051-inventory-bundles/spec.md — Refs: AC-012, US-004, FR-004, NFR-003, AC-014, US-001, FR-006, AC-018, US-003, FR-007, AC-021, FR-008, AC-024, FR-001 — Depends: T028, T029, T030, T031, T032, T033, T034, T035, T036
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0051-inventory-bundles/spec.md.
  - [x] **VERIFY**: `bun run validate` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha os pacotes).
  <!-- specsfy:evidence {"task":"T037","refs":["AC-012","US-004","FR-004","NFR-003","AC-014","US-001","FR-006","AC-018","US-003","FR-007","AC-021","FR-008","AC-024","FR-001"],"files":["specs/in-progress/0051-inventory-bundles/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T027 (RED) → T028 (dados) → T029 (command) → T030 (API, paridade e MCP) → T031 (TUI) → T032 e T033 (web) → T034 (e2e e capturas) → T035 (manuais) → T036 (documentos de interface e sweep) → T037 (regressão).
- Tarefas paralelas: T001 a T027; T031 e T032 tocam arquivos disjuntos. As tarefas de código são feitas por um só agente (lote O).
- Estratégia de MVP: T028 e T029 entregam os pacotes na CLI; T030 a T034 completam a paridade.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Inventário e `install` (specs 0001 a 0026), operações e paridade (specs 0031 e 0034), Inventário da web (specs 0042 e 0046), bento da Home (specs 0046 e 0047), Petróleo (spec 0047).

#### Riscos

- A aba nova mudar o endereço de Todos quebra links salvos → `/inventory?item=` e `?category=` sem `status` continuam abrindo a lista; só `/inventory` puro vira Pacotes (DEC-003).
- A visão nova da TUI quebrar os testes de quadro do Inventário → os testes antigos entram na visão de ferramentas com `v`, e os quadros novos cobrem a visão Pacotes.
- Instalar um pacote grande pedir sudo no meio → o `install` existente já agrupa o sudo; a web usa o diálogo com senha.

#### Suposições

- O `install` de cada edição resolve as dependências entre os itens (por exemplo `php` puxa `php-build-deps`), como hoje.

### 17. Decisões

- **DEC-001**: O command chama-se `bundle` (`bundle list|show|install`), não `pack`: a Omarchy já tem `pack` para o pacote de arquivos `promovaweb`, com outra semântica (componentes copiados para `~/.config`). Em português a interface diz "pacote".
- **DEC-002**: Pacotes valem em linux, remote, macos, omarchy e server. Windows (kit nativo de três itens, `install` próprio) e WSL (só o item `wsl`) ficam de fora.
- **DEC-003**: Pacotes é a aba de `/inventory` sem parâmetros. Todos passa a `?status=all`; Para instalar, Instalados e Com problema mantêm `?status=`; `?item=` e `?category=` sem `status` abrem a lista de Todos como antes. O detalhe do pacote é `?bundle=<id>`, painel ao lado do bento (mesmo padrão do item), endereço próprio para compartilhar.
- **DEC-004**: Ajustes no conjunto inicial do brief, com motivo: Laravel usa pnpm (o Laravel Starter Kit da Promovaweb tem `pnpm-workspace.yaml`); Go e Rust levam `build-deps` (cgo e o linker do cargo precisam do compilador C) e não levam ferramentas escritas em Go ou Rust (lazygit, ripgrep, bat), que não são do ecossistema de desenvolvimento dessas linguagens; Base inclui `unzip` e `nerd-fonts` onde a edição tem; acrescentado o pacote Ecossistema Promovaweb (os dez CLIs do catálogo de Remote, macOS e Omarchy), parte do "ferramentas que compõem o ecossistema" do pedido; Segurança só em linux e server, onde os itens existem.
- **DEC-005**: Itens que faltam no catálogo, sugeridos para uma spec seguinte: Go (gopls, golangci-lint, delve, air), Rust (rust-analyzer, cargo-watch, cargo-nextest, sccache), Python (ruff, pipx), Node (tsx, typescript fora do Windows), Laravel (Valet ou Herd não se aplicam; sugerido `laravel/pint` global e `mysql-client`/`postgresql-client`), Docker (`dive`, `hadolint`).
- **DEC-006**: `bundle install` executa o command `install` da própria árvore da edição (com o embrulho do catálogo em Remote, macOS e Omarchy e o nativo do macOS), em vez de chamar `installItemsFor`: o pacote herda exatamente as regras, os exit codes e o log do Inventário.
- **DEC-007**: Item indisponível, gráfico sem tela ou do init fica listado no pacote, mas fora do total: o medidor mede o que o SetupVibe pode fazer nesta máquina. Item do sistema (`preinstalled`) conta como feito.
- **DEC-008**: Na TUI, `v` alterna entre Pacotes e ferramentas: as teclas `c`, `f`, `s`, `a`, `e` e `r` continuam com o sentido de antes na visão de ferramentas; na visão Pacotes, `espaço` tira um item no detalhe e `i` instala o que falta.
- **DEC-009**: A célula maior do bento tem o dobro da largura (4 colunas) e uma linha de altura, com a lista do que falta em duas colunas, no lugar de 2 × 2. Com 2 × 2, a colocação densa deixava buraco a partir de 1920 px (16 e depois 2 células vazias no ensaio da porta 7650); com toda célula de uma linha, `bundleSizes` reproduz a colocação e alarga a última célula de cada linha aberta, e o ensaio fecha sem buraco em 390, 1366, 1920 e 2560 px.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
