# Especificação integrada: Drawer com a ficha da ferramenta no Inventário

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0052 |
| Slug | 0052-inventory-item-drawer |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T17:00:00Z |
| Effort rationale | Descrição longa escrita para os 84 itens nas duas línguas, campo novo no estado, ficha do item compartilhada por CLI, API, MCP, TUI e web, drawer modal acessível com endereço próprio, redirecionamento da página antiga, manuais, capturas e jornada e2e. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: drawer do item no Inventário da web (/inventory?item=) e tela do item no módulo Inventário da TUI |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "quero exibir mais informações
sobre o app num drawer ao clicar no nome da ferramenta no inventario, sem abrir
uma nova pagina". A captura está em
`specs/inbox/processed/2026-12-08-094817-drawer-com-informacoes-da-ferramenta-no-inventario.md`.

Hoje, na web, a linha do item leva a `?item=<id>`, que abre o `ItemDetail`
num painel ao lado da lista (`DetailPanel`, papel `complementary`), e esse
painel tem um link para `/inventory/<id>`, a página própria do item
(`ItemPage`, com o plano em dry run). O painel mostra uma linha de descrição,
as versões, o método e o site. Não há descrição longa, data de instalação,
caminho do binário, documentação, dependências, dependentes, pacotes nem o
command do terminal. A TUI e a CLI também não mostram esses dados: não existe
command que mostre um item só.

#### Resultado desejado

- Clicar no nome da ferramenta abre um drawer modal por cima da lista, com a
  ficha completa do item, sem trocar de página e sem perder aba, filtro,
  marcação e rolagem; o item fica no endereço.
- A ficha usa só dado real: catálogo (com a nova descrição longa e o link da
  documentação), estado da máquina (versão, data, binário) e relações
  calculadas (dependências, dependentes, pacotes).
- Os mesmos dados chegam à tela do item na TUI, ao command novo `show <id>`,
  ao `list --json`, à API e ao MCP.

#### Métricas de sucesso

- Responder "o que é isso, onde está e de que depende" sem sair da lista.
- Nenhum dado aparece numa interface e falta em outra.
- O link antigo `/inventory/<id>` continua levando ao item.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Web → `web/src/modules/inventory/InventoryPage.tsx` (`?item=` abre `ItemDetail` no `DetailPanel`), `ItemDetail.tsx` (link para `/inventory/:id`), `ItemPage.tsx` e `ItemPlan.tsx` (página e plano), `InventoryGrid.tsx` (linha como link), `BundleDetail.tsx` (spec 0051) e `web/src/app/App.tsx` (rota `/inventory/:id`).
- **R-002**: Catálogo → `shared/inventory.ts` (`Item`: `description` curta, `homepage`, `requires`, `verify.command`), `linux/inventory.json` (84 itens, 32 com `requires`), `server/inventory.json` (44) e `omarchy/inventory.json` (42), 84 ids distintos; macOS, Remote e Windows derivam desses catálogos.
- **R-003**: Estado → `shared/state/schemas.ts` (item de `selection.json` com `id`, `version`, `status` e `adopted`, sem data) e `shared/state/log.ts` (eventos NDJSON por execução com a hora).
- **R-004**: TUI → `shared/tui/screens.ts` (`itemOpen`, tela do item da spec 0042 com descrição, versões, método e site).
- **R-005**: Interfaces de leitura → `shared/commands/inventory.ts` (`list`), `shared/service/api/routes/modules.ts` (`GET /api/v1/inventory`), `shared/mcp/tools.ts` (tool `list`), `shared/parity.ts` e `shared/bundles.ts` (pacotes de um item).

#### Fontes e contexto consultados

- Brief do orquestrador (lote O2), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0034, 0042, 0046, 0047 e 0051, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `TUI.md` do Hub.

#### Documentação consultada

- Código e manuais do repositório, lidos em 2026-12-08. Os links de documentação do catálogo são conferidos por requisição HTTP na escrita.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: O catálogo tem descrição longa? → **A**: não; só uma linha. Entra o campo `details` (pt-BR e en) em todos os itens (DEC-002).
- **Q**: De onde vem "quando foi instalado"? → **A**: do campo novo `at` do item em `selection.json`, gravado por install e update; sem ele, do último evento ok do log; sem os dois, "não registrado" (DEC-003).
- **Q**: O que fazer com `/inventory/<id>`? → **A**: redirecionar com `replace` para `/inventory?status=all&item=<id>`; o plano em dry run da página vai para o drawer, sob demanda (DEC-001).
- **Q**: Qual command mostra um item no terminal? → **A**: `show <id>`, novo; `list --json` ganha os campos (DEC-004).

#### Dúvidas abertas

- Nenhuma que bloqueie; o texto das descrições longas fica para revisão do Luiz.

### 3. Escopo e atores

#### Incluído

- Catálogo: campos `details` (obrigatório) e `docs` (opcional) nos três inventários e no schema.
- Estado: campo `at` opcional no item de `selection.json`, gravado por install e update.
- Ficha do item (`shared/item-info.ts`): relações, pacotes, data, binário e command.
- CLI: `show <id>` e os campos novos em `list --json`.
- API: `GET /api/v1/inventory/{id}`; MCP: tool `item`; paridade.
- TUI: os dados novos na tela do item.
- Web: drawer modal do item no Inventário e no detalhe do pacote; redirecionamento de `/inventory/:id`.
- Documentação, capturas e jornada e2e.

#### Fora de escopo

- Itens novos de catálogo e mudanças nos métodos de instalação.
- Histórico completo de versões de um item.
- `CHANGELOG.md`, versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Desenvolvedor na web**: consulta e age sobre um item sem sair da lista.
- **Desenvolvedor no terminal**: usa a tela do item na TUI ou `show`.
- **Agente ou integração**: lê a ficha pelo MCP ou pela API.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (06/12/2026): os dados novos existem nas duas e na CLI.
- **PR-002**: Toda mudança na máquina passa por um command registrado com plano, confirmação, progresso e resultado.
- **PR-003**: Anatomia da spec 0046 e tema Petróleo da spec 0047; drawer com o `Dialog` lateral existente.
- **PR-004**: Só dado real: nenhum texto inventado sobre um item; links conferidos.

### 5. Histórias de usuário

#### US-001 — Ver a ficha do item num drawer (P1)

Como desenvolvedor na web, quero clicar no nome de uma ferramenta e ler, num drawer por cima da lista, o que ela é, onde está e de que depende, e agir sobre ela, sem perder o lugar na lista.

**Por que P1**: é o pedido do Luiz em 08/12/2026.
**Teste independente**: `bun test web/tests/item-drawer.test.tsx`.
**Requisitos**: FR-001, FR-006

#### US-002 — A mesma ficha no terminal (P1)

Como desenvolvedor no terminal, quero os mesmos dados na tela do item da TUI e num command da CLI.

**Por que P1**: regra de paridade TUI e web de 06/12/2026.
**Teste independente**: `bun test shared/tests/item-show-cli.test.ts`.
**Requisitos**: FR-002, FR-003, FR-005, FR-007

#### US-003 — A ficha para agentes e integrações (P2)

Como agente pelo MCP ou integração pela API, quero ler a ficha de um item.

**Por que P2**: completa a paridade das interfaces do binário.
**Teste independente**: `bun test shared/tests/item-api-mcp.test.ts`.
**Requisitos**: FR-003, FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Todo item do catálogo tem descrição longa em pt e en e documentação opcional válida

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: Todo item do catálogo tem descrição longa em pt e en e documentação opcional válida

  Scenario: Catálogo completo
    Given os inventários linux, server e omarchy
    When cada item é lido
    Then o campo details tem texto em pt-BR e en, com pelo menos duas frases e diferente de description
    And o campo docs, quando existe, é uma URL https diferente de homepage
```

#### AC-002 — Schema e tipo do item aceitam details e docs

**Cobre**: FR-001, NFR-002, US-002

```gherkin
@FR-001 @NFR-002 @US-002 @AC-002
Feature: Schema e tipo do item aceitam details e docs

  Scenario: Schema do inventário
    Given shared/inventory.schema.json e a interface Item de shared/inventory.ts
    When um item traz details e docs
    Then o schema aceita os dois campos
    And um item sem details é recusado
```

#### AC-003 — A ficha do item calcula dependências, dependentes e pacotes

**Cobre**: US-001, FR-001, FR-005

```gherkin
@US-001 @FR-001 @FR-005 @AC-003
Feature: A ficha do item calcula dependências, dependentes e pacotes

  Scenario: Relações do item
    Given o catálogo da edição linux
    When a ficha de composer é montada
    Then requires lista php e requiredBy lista laravel-installer
    And bundles lista laravel
    And um item sem relação devolve listas vazias
```

#### AC-004 — A ficha traz data de instalação, binário e command equivalente

**Cobre**: US-002, FR-002, FR-005

```gherkin
@US-002 @FR-002 @FR-005 @AC-004
Feature: A ficha traz data de instalação, binário e command equivalente

  Scenario Outline: Fatos da máquina
    Given <estado>
    When a ficha do item é montada
    Then installedAt é <data>
    And binary é o caminho achado no PATH pelo primeiro termo do verify, ou null
    And command é "setupvibe linux install <id>" ou o update ou remove que o status permite
    Examples:
      | estado                                   | data                         |
      | selection.json com at no item            | o valor de at                |
      | sem at e com evento ok no log de execução | a hora do último evento ok   |
      | sem at e sem log                         | null                         |
```

#### AC-005 — install e update gravam a data no item de selection.json

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-005
Feature: install e update gravam a data no item de selection.json

  Scenario: Data gravada
    Given uma instalação de node com executor falso
    When install termina com o item aprovado na verificação
    Then o item de selection.json tem at com a hora ISO da execução
    And update grava a nova hora
    And o schema do estado aceita at opcional
```

#### AC-006 — show mostra a ficha do item em texto e JSON

**Cobre**: US-002, FR-003, FR-002

```gherkin
@US-002 @FR-003 @FR-002 @AC-006
Feature: show mostra a ficha do item em texto e JSON

  Scenario: Ficha no terminal
    Given o item composer na edição linux
    When a pessoa roda "setupvibe linux show composer"
    Then a saída tem nome, status, descrição longa, versões, método, data, binário, site, documentação, dependências, dependentes, pacotes e o command
    And com --json data.item traz os mesmos campos
    And um id desconhecido sai com 6 (NOT_FOUND) e sugere list
```

#### AC-007 — list --json leva os novos dados de cada item

**Cobre**: US-003, FR-003, FR-004, NFR-002

```gherkin
@US-003 @FR-003 @FR-004 @NFR-002 @AC-007
Feature: list --json leva os novos dados de cada item

  Scenario: Lista com relações
    Given a edição linux
    When a pessoa roda "setupvibe linux list --json"
    Then cada item traz details, docs quando houver, requires, requiredBy e bundles
    And os campos de antes seguem iguais
```

#### AC-008 — A API devolve a ficha de um item

**Cobre**: US-003, FR-004, FR-003, NFR-003

```gherkin
@US-003 @FR-004 @FR-003 @NFR-003 @AC-008
Feature: A API devolve a ficha de um item

  Scenario: Leitura pela API
    Given o serviço com sessão ou chave da API
    When o cliente pede GET /api/v1/inventory/composer
    Then a resposta 200 traz a ficha do item
    And um id desconhecido responde 404 not_found
    And o documento OpenAPI descreve a rota
```

#### AC-009 — A tool item do MCP lê a ficha sem alterar a máquina

**Cobre**: US-003, FR-004, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @NFR-002 @NFR-003 @AC-009
Feature: A tool item do MCP lê a ficha sem alterar a máquina

  Scenario: Leitura pelo MCP
    Given o servidor MCP da edição linux
    When o agente chama item com id composer
    Then recebe o envelope de show composer
    And a tool é marcada como somente leitura
    And a linha inventory da paridade lista a leitura da ficha
```

#### AC-010 — A tela do item na TUI mostra os mesmos dados do drawer

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-010
Feature: A tela do item na TUI mostra os mesmos dados do drawer

  Scenario: Item na TUI
    Given o Inventário da TUI na visão de ferramentas
    When a pessoa abre composer com Enter
    Then a tela mostra a descrição longa, data, binário, documentação, dependências, dependentes, pacotes e o command
    And as ações seguem as de antes
```

#### AC-011 — A tela do item cabe nos tamanhos de referência

**Cobre**: US-002, FR-005, FR-007

```gherkin
@US-002 @FR-005 @FR-007 @AC-011
Feature: A tela do item cabe nos tamanhos de referência

  Scenario Outline: Quadros de referência
    Given a TUI em <tamanho>
    When a tela de composer está aberta
    Then nenhum texto passa da borda e j e k rolam o que não cabe
    Examples:
      | tamanho |
      | 80×24   |
      | 100×30  |
      | 130×40  |
```

#### AC-012 — Clicar no nome abre o drawer por cima da lista sem trocar de página

**Cobre**: US-001, FR-006, NFR-001

```gherkin
@US-001 @FR-006 @NFR-001 @AC-012
Feature: Clicar no nome abre o drawer por cima da lista sem trocar de página

  Scenario: Abrir o drawer
    Given o Inventário em ?status=installed com um item marcado
    When a pessoa clica no nome de composer
    Then um diálogo modal com o nome do item se abre por cima da lista
    And o endereço ganha item=composer sem perder status
    And a aba, a marcação e a lista seguem iguais por trás
```

#### AC-013 — O drawer mostra a ficha completa com links seguros

**Cobre**: US-001, FR-006, NFR-003

```gherkin
@US-001 @FR-006 @NFR-003 @AC-013
Feature: O drawer mostra a ficha completa com links seguros

  Scenario: Conteúdo do drawer
    Given o drawer de composer aberto
    Then ele mostra ícone, nome, categoria, estado com símbolo, cor e palavra e a descrição longa
    And versões, data, método e binário
    And site e documentação com target _blank e rel noopener noreferrer
    And dependências e dependentes como botões que abrem aquele item
    And os pacotes como links para ?bundle=
    And o command com o botão copiar
```

#### AC-014 — As ações do drawer passam pelo diálogo de operação

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-014
Feature: As ações do drawer passam pelo diálogo de operação

  Scenario Outline: Ações por status
    Given o drawer de um item <status>
    Then aparecem as ações <ações>
    And cada ação abre o OperationDialog com o command do terminal
    Examples:
      | status     | ações               |
      | available  | Instalar            |
      | outdated   | Atualizar e Remover |
      | failed     | Instalar e Remover  |
```

#### AC-015 — Foco, Esc, voltar e recarregar seguem o diálogo

**Cobre**: US-001, FR-006, NFR-001

```gherkin
@US-001 @FR-006 @NFR-001 @AC-015
Feature: Foco, Esc, voltar e recarregar seguem o diálogo

  Scenario: Acessibilidade do drawer
    Given o drawer aberto pelo nome de composer
    Then o foco fica preso no drawer e o título nomeia o diálogo por aria-labelledby
    When a pessoa aperta Esc
    Then o drawer fecha, item sai do endereço e o foco volta ao nome clicado
    And voltar do navegador também fecha
    And abrir /inventory?status=all&item=composer reabre o drawer
```

#### AC-016 — Os itens do detalhe de um pacote abrem o drawer

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-016
Feature: Os itens do detalhe de um pacote abrem o drawer

  Scenario: Drawer a partir do pacote
    Given o detalhe do pacote laravel aberto
    When a pessoa clica no nome de composer
    Then o drawer de composer se abre por cima
    And ao fechar volta ao detalhe do pacote
```

#### AC-017 — O endereço antigo da página do item leva ao drawer

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-017
Feature: O endereço antigo da página do item leva ao drawer

  Scenario: Redirecionamento
    Given um link salvo para /inventory/composer
    When a pessoa abre o link
    Then o endereço vira /inventory?status=all&item=composer, sem entrada nova no histórico
    And o drawer de composer está aberto
    And um id desconhecido abre o drawer com o aviso de item não encontrado
```

#### AC-018 — O movimento do drawer tem versão parada e o celular usa a tela inteira

**Cobre**: US-001, FR-006, NFR-001

```gherkin
@US-001 @FR-006 @NFR-001 @AC-018
Feature: O movimento do drawer tem versão parada e o celular usa a tela inteira

  Scenario: Movimento e celular
    Given o código do drawer
    Then toda transição usa motion-safe e os tokens de duração
    And em 390 px o drawer ocupa a tela inteira com o botão fechar visível
```

#### AC-019 — Jornada: abrir, ler, agir e fechar o drawer no serviço de ensaio

**Cobre**: US-001, FR-006, FR-007, NFR-001

```gherkin
@US-001 @FR-006 @FR-007 @NFR-001 @AC-019
Feature: Jornada: abrir, ler, agir e fechar o drawer no serviço de ensaio

  Scenario: Jornada no serviço de ensaio
    Given o serviço na porta 7650 com HOME temporário e executor falso
    When a pessoa abre o drawer de um item instalado, de um não instalado e de um com falha em 390, 1366 e 1920 px, escuro e claro
    Then o drawer abre por cima, sem buraco nem texto cortado, e fecha por Esc com a lista intacta
    And Instalar mostra o plano no diálogo de operação
```

#### AC-020 — Manuais, guia e capturas cobrem a ficha do item

**Cobre**: US-002, FR-007, NFR-002

```gherkin
@US-002 @FR-007 @NFR-002 @AC-020
Feature: Manuais, guia e capturas cobrem a ficha do item

  Scenario: Documentação
    Given os manuais das edições
    Then cli.md documenta show, mcp.md a tool item e tui.md os novos dados da tela do item
    And o capítulo 12 do guia lista GET /api/v1/inventory/{id} e o capítulo 3 mostra a captura do drawer
    And bun run docs:coverage fica em 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Catálogo e ficha: todo item dos inventários linux, server e omarchy ganha `details` (pt-BR e en; duas a quatro frases com fato verificável: o que é, para que serve no ambiente e como o SetupVibe o usa), e `docs` (URL https da documentação oficial) quando ela difere do `homepage`; o schema e a interface `Item` aceitam os dois. `shared/item-info.ts` monta a ficha: campos do catálogo, status, versões, método, `requires`, `requiredBy` (itens da edição que o citam), `bundles` (pacotes da edição que o contêm), `installedAt`, `binary` e `command`.
- **FR-002**: Data: install e update gravam `at` (ISO 8601) no item de `selection.json`; o schema do estado aceita o campo opcional; a ficha usa `at`, depois o último evento ok do item nos logs de execução, depois `null`.
- **FR-003**: CLI: command `show <id>` em todas as edições com inventário, com texto e `--json` (`data.item` com a ficha); id desconhecido sai com 6 (`NOT_FOUND`); sistema sem suporte com 11. `list --json` acrescenta a cada item `details`, `docs`, `requires`, `requiredBy` e `bundles`, sem mudar os campos de antes.
- **FR-004**: API e MCP: `GET /api/v1/inventory/{id}` devolve `{ system, item }` com a ficha (404 `not_found`), descrita no OpenAPI; tool `item` (somente leitura, `id` obrigatório) roda `show`; a linha `inventory` da paridade lista a leitura.
- **FR-005**: TUI: a tela do item mostra a descrição longa, a data, o binário, a documentação, as dependências, os dependentes, os pacotes e o command, com rolagem por `j`/`k` e as ações de antes.
- **FR-006**: Web: clicar no nome (ou na linha) de um item em qualquer aba do Inventário, ou no nome de um item do detalhe de um pacote, abre um drawer modal à direita (tela inteira no celular) com a ficha: ícone, nome, categoria, estado com símbolo, cor e palavra, descrição longa, versões, data, método, binário, site e documentação (nova aba, `rel="noopener noreferrer"`), dependências e dependentes (abrem o item no drawer), pacotes (abrem `?bundle=`), command com copiar, plano em dry run sob demanda e as ações instalar, atualizar e remover pelo `OperationDialog`. O item fica em `?item=<id>`, somado ao endereço atual; Esc, fechar e voltar do navegador fecham e devolvem o foco ao nome. `/inventory/:id` redireciona com `replace` para `/inventory?status=all&item=<id>`.
- **FR-007**: Documentação no mesmo trabalho: manuais das edições com `show`, a tool `item`, os dados da tela do item e a rota; `docs/comandos.md` e `docs/en/commands.md`; guia do usuário com a captura do drawer e a rota; `bun run docs:coverage` em 100%; capturas da TUI e da web.

#### Não funcionais

- **NFR-001**: Acessibilidade e movimento: papel `dialog` com `aria-modal`, título por `aria-labelledby`, foco preso, Esc fecha, foco volta ao nome; entrada e saída pelos tokens de duração com `motion-safe:` e versão parada; botão fechar visível no celular; contraste AA nos dois temas.
- **NFR-002**: Paridade e não regressão: os campos e endereços de antes seguem iguais (`list --json`, `GET /api/v1/inventory`, abas e filtros do Inventário, ações da TUI); os dados novos existem na CLI, na API, no MCP, na TUI e na web.
- **NFR-003**: Segurança e verdade do dado: links externos só https e com `rel="noopener noreferrer"`; a ficha é só leitura; nenhum texto do catálogo afirma algo que a fonte oficial não sustente; o caminho do binário vem do PATH do serviço, sem executar o binário.

#### Erros e casos-limite

- Id desconhecido → `show` sai com 6; a API responde 404; o drawer mostra "item não encontrado" com Fechar.
- Item sem `docs` → o drawer mostra só o site.
- Item sem binário (configuração, fonte, plugin) → "sem binário no PATH".
- Item sem data registrada → "não registrado".
- Item de outro gerenciador → a ficha mostra o caminho da outra cópia, como hoje.
- Item que a edição não instala neste sistema → o drawer mostra o motivo e nenhuma ação.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | drawer modal com foco preso, endereço e redirecionamento | specify, implement |
| ui-components | components | Dialog lateral, StatusBadge, MethodNote, ItemPlan, CopyButton e OperationDialog reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`) e as skills `setupvibe-v2-dev` e
`setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5, React 19 com Tailwind 4 e `wouter` na web; OpenTUI 0.9.9 na TUI; serviço HTTP próprio em `shared/service/`.

#### Arquitetura e módulos

- `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/inventory.schema.json`: `details` e `docs`; `shared/inventory.ts`: tipo `Item`.
- `shared/state/schemas.ts`: `at` opcional no item de `selection.json`; `bun run state:schemas`; gravação em `shared/commands/inventory.ts` (install e update).
- `shared/item-info.ts`: `itemInfo(id, model)` com relações, pacotes (`shared/bundles.ts`), data (estado e `shared/state/log.ts`), binário (`Bun.which` do primeiro termo de `verify.command`) e command.
- `shared/commands/inventory.ts`: `show` e os campos novos de `list --json`; registro em `shared/core/cli/commands.ts`.
- `shared/service/api/routes/modules.ts` e `openapi.ts`: rota da ficha; `shared/mcp/tools.ts`: tool `item`; `shared/parity.ts`: leitura na linha `inventory`.
- `shared/tui/screens.ts` e `i18n.ts`: dados novos na tela do item.
- `web/src/modules/inventory/ItemDrawer.tsx` (novo) no lugar do `ItemDetail` no Inventário e no detalhe do pacote; `ItemPage.tsx` vira o redirecionamento; `web/src/lib/api.ts` e `types.ts`.

#### Migrations

- Não aplicável: não há banco. O campo `at` é opcional no JSON de estado e o schema gerado é atualizado por `bun run state:schemas`; arquivos antigos seguem válidos.

#### Models

- Não aplicável: `ItemInfo` é um tipo em `shared/item-info.ts`.

#### Controllers e casos de uso

- `show <id>` é o caso de uso; a API, o MCP, a TUI e a web usam o mesmo `itemInfo`.

#### Views e experiência

- Web: drawer modal. TUI: tela do item ampliada.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável: a ficha é leitura; as ações usam as operações existentes.

#### Estrutura de arquivos

```text
linux/inventory.json                        details e docs
server/inventory.json                       details e docs
omarchy/inventory.json                      details e docs
shared/inventory.schema.json                campos details e docs
shared/inventory.ts                         tipo Item
shared/state/schemas.ts                     at no item de selection.json
shared/item-info.ts                         ficha do item
shared/commands/inventory.ts                show, list --json e gravação de at
shared/service/api/routes/modules.ts        GET /api/v1/inventory/:id
shared/service/api/openapi.ts               texto da rota
shared/mcp/tools.ts                         tool item
shared/parity.ts                            leitura da ficha
shared/tui/screens.ts                       tela do item
web/src/modules/inventory/ItemDrawer.tsx    drawer do item
web/src/modules/inventory/ItemPage.tsx      redirecionamento
shared/tests/item-info.test.ts
shared/tests/item-show-cli.test.ts
shared/tests/item-api-mcp.test.ts
web/tests/item-drawer.test.tsx
shared/tests/tui-item-info.test.ts
shared/tests/docs-item-info.test.ts
web/e2e/item-drawer.e2e.ts
viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item do inventário | `id` | os de antes, mais `details` (pt-BR, en) e `docs` opcional | `requires` aponta outros itens |
| Item da seleção | `id` | `version`, `status`, `adopted` e `at` opcional | um por item instalado |
| Ficha do item | `id` e máquina | catálogo, status, versões, método, `requiredBy`, `bundles`, `installedAt`, `binary`, `command` | derivada do catálogo, do estado, dos logs e do PATH |

#### Estados e transições

- O status do item é o do Inventário (spec 0042); a ficha não cria estado novo.

#### Migração e retenção

- `at` aparece a partir da próxima instalação ou atualização de cada item; antes disso a ficha usa o log ou "não registrado".

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec [`viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md`](../../../viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md).

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens Petróleo, `Dialog` com `variant="side"`, `StatusBadge`, `MethodNote`, `ItemPlan`, `CopyButton`, `OperationDialog`, `RemoveAction`, textos em `web/src/i18n/web-messages.ts`, ícones lucide.
- TUI: OpenTUI, textos em `shared/tui/i18n.ts` (pt-BR e en).

#### Telas e responsabilidades

- **Drawer do item** (`/inventory?…&item=<id>`): ler a ficha e agir sobre o item sem sair da lista.
- **Detalhe do pacote** (`?bundle=<id>`): o nome de cada item abre o drawer.
- **`/inventory/:id`**: redireciona para o drawer.
- **TUI › Inventário › item**: a tela do item com os dados novos.

#### Fluxo de informação e navegação

- A pessoa está numa aba do Inventário, clica no nome de um item; o drawer abre por cima com a ficha; ela lê, copia o command, abre a documentação numa aba nova, pula para uma dependência (o drawer troca de item) ou clica numa ação, que abre o `OperationDialog`; Esc ou fechar devolvem a lista como estava.

#### Menus e navegação principal

- **Menu**: nenhum item novo, porque o drawer é um detalhe e não uma tela de navegação — **Destino**: abre a partir das linhas de todas as abas do Inventário (`/inventory?status=…&item=<id>`) e dos itens do detalhe do pacote (`?bundle=<id>&item=<id>`).

#### Formulários e ações

- Ações: Instalar, Atualizar e Remover conforme o status (`OperationDialog`; Remover com `RemoveAction`), Ver o plano (dry run sob demanda), Copiar o command e Fechar.

#### Composição e disposição

- Drawer à direita com 28 a 32rem de largura sobre um véu; cabeçalho com ícone, nome, categoria e estado; corpo com descrição, fatos em duas colunas, links, relações e command; rodapé com as ações. No celular, tela inteira com o fechar no topo.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário | ItemDrawer | ficha do item e ações | web/src/modules/inventory/ItemDrawer.tsx | Dialog lateral, StatusBadge, MethodNote, Facts, CopyButton | próprio | extensão |
| Inventário | InventoryPage | abrir e fechar pelo endereço | web/src/modules/inventory/InventoryPage.tsx | useUrlState | próprio | extensão |
| Pacote | BundleDetail | nome do item como botão | web/src/modules/inventory/BundleDetail.tsx | Button | próprio | extensão |
| Item | ItemPage | redirecionamento | web/src/modules/inventory/ItemPage.tsx | Redirect | wouter | reuso |

#### Estados e acessibilidade

- Carregando: esqueleto no corpo do drawer. Erro: `RegionState` com Tentar de novo. Item não encontrado: nota com Fechar.
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` no título, foco preso, Esc fecha, foco volta ao nome; links com nome que diz que abrem nova aba.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- A lista do Inventário segue a da spec 0046, com a coluna do id.
- **consultar**: o detalhe do item abre num drawer pelo link do nome ou pela linha inteira, por mouse e teclado, e o botão Fechar volta à lista — Tarefa: T025

Listar, criar, editar e apagar não mudam nesta spec: a lista e as ações seguem as do Inventário.

#### Revisão visual durante o desenvolvimento

- A tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366 e 1920 px, escuro e claro, com item instalado, não instalado e com falha, pelo ensaio da porta 7650, e na TUI nos três tamanhos de referência.

#### APIs expostas

- `GET /api/v1/inventory/{id}`: `{ system, item: ItemInfo }`; sessão ou chave da API; 404 `not_found`.
- Command `show <id>` com `--json`; tool `item`; `list --json` com os campos novos.

#### APIs externas utilizadas

- Nenhuma em tempo de execução.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Nenhum evento novo.

### 11. Estratégia TDD

- **Unidade**: catálogo, ficha do item, data e binário.
- **Integração/contrato**: commands num contexto simulado com executor falso, rota da API, tool do MCP, documento OpenAPI, quadros da TUI, componentes da web e manuais.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/item-drawer.e2e.ts` no serviço de ensaio da porta 7650 com `HOME` temporário e executor falso.
- **Verificação manual**: leitura das capturas de `shots-0052/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso `AC-001` em shared/tests/item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-001` | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 1: módulo `shared/item-info.ts` inexistente e catálogo sem `details`. | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 0: 84 itens com `details` pt/en e `docs` https. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| FR-001, NFR-002, US-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em shared/tests/item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-002` | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 1: schema sem `details` e `docs`. | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 0: schema e tipo aceitam `details` e `docs`. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-001, FR-005, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-003` | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 1: `itemInfo` inexistente. | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 0: `requires`, `requiredBy` e `bundles` calculados. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-002, FR-005, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-004` | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 1: `itemInfo` e `itemInfoDeps` inexistentes. | Observado em 2026-12-08: `bun test shared/tests/item-info.test.ts` saiu com 0: data pela seleção e pelo log, binário e command. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-002, NFR-002, AC-005 | AC-005 na seção 6 | caso `AC-005` em shared/tests/item-show-cli.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-005` | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 1: `recordInstalled` inexistente e schema sem `at`. | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 0: `recordInstalled` grava `at` e o schema o aceita. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-003, FR-002, AC-006 | AC-006 na seção 6 | caso `AC-006` em shared/tests/item-show-cli.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-006` | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 1: command `show` inexistente. | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 0: `show` em texto e JSON, exit 6 para id desconhecido. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-003, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/item-show-cli.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-007` | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 1: `list --json` sem `details`, `requires`, `requiredBy` e `bundles`. | Observado em 2026-12-08: `bun test shared/tests/item-show-cli.test.ts` saiu com 0: `list --json` com `details`, `docs` e relações. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-004, FR-003, NFR-003, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/item-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-008` | Observado em 2026-12-08: `bun test shared/tests/item-api-mcp.test.ts` saiu com 1: rota `GET /api/v1/inventory/:id` inexistente (resposta sem `item`). | Observado em 2026-12-08: `bun test shared/tests/item-api-mcp.test.ts` saiu com 0: `GET /api/v1/inventory/composer`, 404 e OpenAPI. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-004, NFR-002, NFR-003, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/item-api-mcp.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-009` | Observado em 2026-12-08: `bun test shared/tests/item-api-mcp.test.ts` saiu com 1: tool `item` não registrada. | Observado em 2026-12-08: `bun test shared/tests/item-api-mcp.test.ts` saiu com 0: tool `item` só leitura e linha de paridade. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-005, NFR-002, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/tui-item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-010` | Observado em 2026-12-08: `bun test shared/tests/tui-item-info.test.ts` saiu com 1: `shared/item-info.ts` inexistente; tela do item sem os dados novos. | Observado em 2026-12-08: `bun test shared/tests/tui-item-info.test.ts` saiu com 0: tela do item com os mesmos dados. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-005, FR-007, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/tui-item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-011` | Observado em 2026-12-08: `bun test shared/tests/tui-item-info.test.ts` saiu com 1: tela do item sem a ficha. | Observado em 2026-12-08: `bun test shared/tests/tui-item-info.test.ts` saiu com 0: cabe em 80×24, 100×30 e 130×40 e rola. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-001, AC-012 | AC-012 na seção 6 | caso `AC-012` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-012` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: nenhum `dialog[data-item-drawer]` ao clicar no nome. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: o nome abre o drawer sobre a lista com aba e seleção mantidas. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-003, AC-013 | AC-013 na seção 6 | caso `AC-013` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-013` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: drawer e ficha inexistentes. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: ficha completa, links com `noopener noreferrer`, Copiar. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-002, AC-014 | AC-014 na seção 6 | caso `AC-014` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-014` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: drawer sem `data-item-actions`. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: ações pelo diálogo de operação, um diálogo por vez. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-001, AC-015 | AC-015 na seção 6 | caso `AC-015` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-015` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: drawer não abre, Esc não tem o que fechar. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: Esc fecha e devolve o foco, voltar fecha, recarregar reabre. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-002, AC-016 | AC-016 na seção 6 | caso `AC-016` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-016` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: item do pacote sem botão que abra o drawer. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: os itens do detalhe do pacote abrem o drawer. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-002, AC-017 | AC-017 na seção 6 | caso `AC-017` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-017` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: `/inventory/composer` continua na página antiga. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: `/inventory/:id` troca o endereço e id desconhecido avisa. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, NFR-001, AC-018 | AC-018 na seção 6 | caso `AC-018` em web/tests/item-drawer.test.tsx com marcador próprio `SPECSFY: SPEC-0052 AC-018` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: `ItemDrawer.tsx` e `drawer-in` inexistentes. | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 0: `drawer-in` com versão parada e tela cheia no celular. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-006, FR-007, NFR-001, AC-019 | AC-019 na seção 6 | caso `AC-019` em web/e2e/item-drawer.e2e.ts com marcador próprio `SPECSFY: SPEC-0052 AC-019` | Observado em 2026-12-08: `bun test web/tests/item-drawer.test.tsx` saiu com 1: `web/e2e/item-drawer.e2e.ts` inexistente. | Observado em 2026-12-08: `SV_E2E_PORT=7650 bun run web/e2e/run.ts item-drawer` saiu com 0: 33 checks, capturas em shots-0052. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-007, NFR-002, AC-020 | AC-020 na seção 6 | caso `AC-020` em shared/tests/docs-item-info.test.ts com marcador próprio `SPECSFY: SPEC-0052 AC-020` | Observado em 2026-12-08: `bun test shared/tests/docs-item-info.test.ts` saiu com 1: manuais sem `show`, tool `item` e dados novos da tela do item. | Observado em 2026-12-08: `bun test shared/tests/docs-item-info.test.ts` saiu com 0 e `bun run docs:coverage` em 100%. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-003, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019 | Integração e e2e | `bun test shared/tests/item-info.test.ts` e `bun test web/tests/item-drawer.test.tsx` e `bun run web/e2e/run.ts item-drawer` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-002 | AC-002, AC-004, AC-005, AC-006, AC-010, AC-011, AC-020 | Integração | `bun test shared/tests/item-info.test.ts` e `bun test shared/tests/item-show-cli.test.ts` e `bun test shared/tests/tui-item-info.test.ts` e `bun test shared/tests/docs-item-info.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-003 | AC-007, AC-008, AC-009 | Integração | `bun test shared/tests/item-show-cli.test.ts` e `bun test shared/tests/item-api-mcp.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-001 | AC-001, AC-002, AC-003 | Integração | `bun test shared/tests/item-info.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-002 | AC-004, AC-005, AC-006 | Integração | `bun test shared/tests/item-info.test.ts` e `bun test shared/tests/item-show-cli.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-003 | AC-006, AC-007, AC-008 | Integração | `bun test shared/tests/item-show-cli.test.ts` e `bun test shared/tests/item-api-mcp.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-004 | AC-007, AC-008, AC-009 | Integração | `bun test shared/tests/item-show-cli.test.ts` e `bun test shared/tests/item-api-mcp.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-005 | AC-003, AC-004, AC-010, AC-011 | Integração | `bun test shared/tests/item-info.test.ts` e `bun test shared/tests/tui-item-info.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-006 | AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019 | Integração e e2e | `bun test web/tests/item-drawer.test.tsx` e `bun run web/e2e/run.ts item-drawer` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-007 | AC-011, AC-019, AC-020 | Integração e e2e | `bun test shared/tests/tui-item-info.test.ts` e `bun run web/e2e/run.ts item-drawer` e `bun test shared/tests/docs-item-info.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-001 | AC-012, AC-015, AC-018, AC-019 | Integração e e2e | `bun test web/tests/item-drawer.test.tsx` e `bun run web/e2e/run.ts item-drawer` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-002 | AC-002, AC-005, AC-007, AC-009, AC-010, AC-014, AC-016, AC-017, AC-020 | Integração | `bun test shared/tests/item-info.test.ts` e `bun test shared/tests/item-show-cli.test.ts` e `bun test shared/tests/item-api-mcp.test.ts` e `bun test shared/tests/tui-item-info.test.ts` e `bun test web/tests/item-drawer.test.tsx` e `bun test shared/tests/docs-item-info.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-003 | AC-001, AC-008, AC-009, AC-013 | Integração | `bun test shared/tests/item-info.test.ts` e `bun test shared/tests/item-api-mcp.test.ts` e `bun test web/tests/item-drawer.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 20 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 52 --project . --allow-draft` e `specsfy gate findings 52 --project .`
- **Contagens**: US 3, FR 7, NFR 3, AC 20.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08: `gate tasks`, `gate evidence` e `gate trace` sem erros; RED observado nos 20 casos (seção 11).
- **Comando**: `specsfy gate tasks 52 --project .`, `specsfy gate evidence 52 --project .` e `specsfy gate trace 52 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas do drawer, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 52 --project .` e `specsfy gate evidence 52 --delivery --project .`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/item-info.test.ts — Refs: AC-001, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","NFR-003"],"files":["shared/tests/item-info.test.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-002] Derivar do AC-002 um caso `bun test` falhando em shared/tests/item-info.test.ts — Refs: AC-002, FR-001, NFR-002, US-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, FR-001, NFR-002, US-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","FR-001","NFR-002","US-002"],"files":["shared/tests/item-info.test.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/item-info.test.ts — Refs: AC-003, US-001, FR-001, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-005"],"files":["shared/tests/item-info.test.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-002] Derivar do AC-004 um caso `bun test` falhando em shared/tests/item-info.test.ts — Refs: AC-004, US-002, FR-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-002, FR-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-002","FR-002","FR-005"],"files":["shared/tests/item-info.test.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em shared/tests/item-show-cli.test.ts — Refs: AC-005, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-show-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-002","NFR-002"],"files":["shared/tests/item-show-cli.test.ts"],"commands":[{"run":"bun test shared/tests/item-show-cli.test.ts","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em shared/tests/item-show-cli.test.ts — Refs: AC-006, US-002, FR-003, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-003, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-show-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-003","FR-002"],"files":["shared/tests/item-show-cli.test.ts"],"commands":[{"run":"bun test shared/tests/item-show-cli.test.ts","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-003] Derivar do AC-007 um caso `bun test` falhando em shared/tests/item-show-cli.test.ts — Refs: AC-007, US-003, FR-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-003, FR-003, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-show-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-003","FR-003","FR-004","NFR-002"],"files":["shared/tests/item-show-cli.test.ts"],"commands":[{"run":"bun test shared/tests/item-show-cli.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em shared/tests/item-api-mcp.test.ts — Refs: AC-008, US-003, FR-004, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-004, FR-003, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-004","FR-003","NFR-003"],"files":["shared/tests/item-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/item-api-mcp.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/item-api-mcp.test.ts — Refs: AC-009, US-003, FR-004, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-004, NFR-002, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/item-api-mcp.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-004","NFR-002","NFR-003"],"files":["shared/tests/item-api-mcp.test.ts"],"commands":[{"run":"bun test shared/tests/item-api-mcp.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em shared/tests/tui-item-info.test.ts — Refs: AC-010, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-005, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005","NFR-002"],"files":["shared/tests/tui-item-info.test.ts"],"commands":[{"run":"bun test shared/tests/tui-item-info.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em shared/tests/tui-item-info.test.ts — Refs: AC-011, US-002, FR-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-005, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-005","FR-007"],"files":["shared/tests/tui-item-info.test.ts"],"commands":[{"run":"bun test shared/tests/tui-item-info.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-001] Derivar do AC-012 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-012, US-001, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-001, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-001","FR-006","NFR-001"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-001] Derivar do AC-013 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-013, US-001, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-001, FR-006, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-001","FR-006","NFR-003"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-001] Derivar do AC-014 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-014, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-001","FR-006","NFR-002"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-001] Derivar do AC-015 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-015, US-001, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-001, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-001","FR-006","NFR-001"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-001] Derivar do AC-016 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-016, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-001","FR-006","NFR-002"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-001] Derivar do AC-017 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-017, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-001","FR-006","NFR-002"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-001] Derivar do AC-018 um caso `bun test` falhando em web/tests/item-drawer.test.tsx — Refs: AC-018, US-001, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-001, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/item-drawer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0052 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-001","FR-006","NFR-001"],"files":["web/tests/item-drawer.test.tsx"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-001] Derivar do AC-019 um caso `bun test` falhando em web/e2e/item-drawer.e2e.ts — Refs: AC-019, US-001, FR-006, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-001, FR-006, FR-007, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/e2e/item-drawer.e2e.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-001","FR-006","FR-007","NFR-001"],"files":["web/e2e/item-drawer.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts item-drawer","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-002] Derivar do AC-020 um caso `bun test` falhando em shared/tests/docs-item-info.test.ts — Refs: AC-020, US-002, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-002, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/docs-item-info.test.ts` o caso com o marcador `SPECSFY: SPEC-0052 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento (módulo, rota, tool, campo ou texto ainda inexistente). Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-002","FR-007","NFR-002"],"files":["shared/tests/docs-item-info.test.ts"],"commands":[{"run":"bun test shared/tests/docs-item-info.test.ts","exit":1}]} -->

#### Fase 2 — Catálogo, estado, ficha, commands, API, MCP, TUI, web e documentação

- [x] T021 [CODE] [US-001] Escrever a descrição longa e o link da documentação de cada item (arquivos de dados, sem banco) em linux/inventory.json, server/inventory.json e omarchy/inventory.json, com os campos no arquivo de validação JSON e no tipo Item — Refs: AC-001, US-001, FR-001, NFR-003, AC-002, NFR-002, US-002 — Depends: T001, T002, T003
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever a descrição longa e o link da documentação de cada item (arquivos de dados, sem banco) em linux/inventory.json, server/inventory.json e omarchy/inventory.json, com os campos no arquivo de validação JSON e no tipo Item.
  - [x] **VERIFY**: `bun test shared/tests/item-info.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T021","refs":["AC-001","US-001","FR-001","NFR-003","AC-002","NFR-002","US-002"],"files":["linux/inventory.json","server/inventory.json","omarchy/inventory.json","shared/inventory.schema.json","shared/inventory.ts","shared/ecosystem/catalog.ts","platforms/native/catalog.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts","exit":0}]} -->

- [x] T022 [CODE] [US-002] Gravar a data no item da seleção (campo opcional at do estado em JSON) em shared/state/schemas.ts e shared/commands/inventory.ts — Refs: AC-005, US-002, FR-002, NFR-002 — Depends: T004, T005, T006
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Gravar a data no item da seleção (campo opcional at do estado em JSON) em shared/state/schemas.ts e shared/commands/inventory.ts.
  - [x] **VERIFY**: `bun test shared/tests/item-show-cli.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T022","refs":["AC-005","US-002","FR-002","NFR-002"],"files":["shared/state/schemas.ts","shared/schemas/selection.schema.json","shared/ops/inventory-ops.ts","shared/commands/inventory.ts"],"commands":[{"run":"bun test shared/tests/item-show-cli.test.ts","exit":0}]} -->

- [x] T023 [CODE] [US-001] Montar a ficha do item em shared/item-info.ts e ligar show e list --json em shared/commands/inventory.ts e shared/core/cli/commands.ts — Refs: AC-003, US-001, FR-001, FR-005, AC-004, US-002, FR-002, AC-006, FR-003, AC-007, US-003, FR-004, NFR-002 — Depends: T021, T022, T003, T004, T006, T007
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Montar a ficha do item em shared/item-info.ts e ligar show e list --json em shared/commands/inventory.ts e shared/core/cli/commands.ts.
  - [x] **VERIFY**: `bun test shared/tests/item-info.test.ts shared/tests/item-show-cli.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T023","refs":["AC-003","US-001","FR-001","FR-005","AC-004","US-002","FR-002","AC-006","FR-003","AC-007","US-003","FR-004","NFR-002"],"files":["shared/item-info.ts","shared/commands/inventory.ts"],"commands":[{"run":"bun test shared/tests/item-info.test.ts shared/tests/item-show-cli.test.ts","exit":0}]} -->

- [x] T024 [CODE] [US-003] Ligar a rota da ficha, o documento OpenAPI, a tool item e a paridade em shared/service/api/routes/modules.ts, shared/service/api/openapi.ts, shared/mcp/tools.ts e shared/parity.ts — Refs: AC-008, US-003, FR-004, FR-003, NFR-003, AC-009, NFR-002 — Depends: T023, T008, T009
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ligar a rota da ficha, o documento OpenAPI, a tool item e a paridade em shared/service/api/routes/modules.ts, shared/service/api/openapi.ts, shared/mcp/tools.ts e shared/parity.ts.
  - [x] **VERIFY**: `bun test shared/tests/item-api-mcp.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T024","refs":["AC-008","US-003","FR-004","FR-003","NFR-003","AC-009","NFR-002"],"files":["shared/service/api/routes/modules.ts","shared/service/api/openapi.ts","shared/mcp/tools.ts","shared/parity.ts","shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap"],"commands":[{"run":"bun test shared/tests/item-api-mcp.test.ts","exit":0}]} -->

- [x] T025 [CODE] [US-001] Criar o drawer de detalhe do item (consultar pelo link do nome ou pela linha) em web/src/modules/inventory/ItemDrawer.tsx e ligá-lo em InventoryPage.tsx, BundleDetail.tsx e ItemPage.tsx, com web/src/lib/api.ts e web/src/lib/types.ts — Refs: AC-012, US-001, FR-006, NFR-001, AC-013, NFR-003, AC-014, NFR-002, AC-015, AC-016, AC-017, AC-018 — Depends: T024, T012, T013, T014, T015, T016, T017, T018
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar o drawer de detalhe do item (consultar pelo link do nome ou pela linha) em web/src/modules/inventory/ItemDrawer.tsx e ligá-lo em InventoryPage.tsx, BundleDetail.tsx e ItemPage.tsx, com web/src/lib/api.ts e web/src/lib/types.ts.
  - [x] **VERIFY**: `bun test web/tests/item-drawer.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do drawer em 390, 1366 e 1920 px, escuro e claro, com item instalado, não instalado e com falha, pelo ensaio da porta 7650.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T025","refs":["AC-012","US-001","FR-006","NFR-001","AC-013","NFR-003","AC-014","NFR-002","AC-015","AC-016","AC-017","AC-018"],"files":["web/src/modules/inventory/ItemDrawer.tsx","web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/BundleDetail.tsx","web/src/modules/inventory/ItemPage.tsx","web/src/components/ui/dialog.tsx","web/src/styles/app.css","web/src/lib/api.ts","web/src/lib/types.ts","web/src/i18n/web-messages.ts","web/src/i18n/messages.gen.json"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":0}]} -->

- [x] T026 [CODE] [US-002] Mostrar a ficha na tela do item da TUI em shared/tui/screens.ts e shared/tui/i18n.ts, com os quadros de referência — Refs: AC-010, US-002, FR-005, NFR-002, AC-011, FR-007 — Depends: T023, T010, T011
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Mostrar a ficha na tela do item da TUI em shared/tui/screens.ts e shared/tui/i18n.ts, com os quadros de referência.
  - [x] **VERIFY**: `bun test shared/tests/tui-item-info.test.ts` com saída 0.
  - [x] **VISUAL**: Conferidos bordas, espaçamentos, margens, padding e tipografia da tela do item nos quadros de texto 80×24, 100×30 e 130×40 do teste: rótulos alinhados, nenhuma linha passa da largura, descrição longa quebrada e rolagem com j; as cores seguem os tokens do tema já usados na tela, sem estilo novo.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T026","refs":["AC-010","US-002","FR-005","NFR-002","AC-011","FR-007"],"files":["shared/tui/screens.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-item-info.test.ts","exit":0}]} -->

- [x] T027 [CODE] [US-001] Escrever a jornada e2e e as capturas do drawer em web/e2e/item-drawer.e2e.ts e web/e2e/run.ts — Refs: AC-019, US-001, FR-006, FR-007, NFR-001 — Depends: T025, T019
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever a jornada e2e e as capturas do drawer em web/e2e/item-drawer.e2e.ts e web/e2e/run.ts.
  - [x] **VERIFY**: `bun run web/e2e/run.ts item-drawer` com saída 0.
  - [x] **VISUAL**: Ler as capturas de shots-0052/ em 390, 1366 e 1920 px, escuro e claro, conferindo bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T027","refs":["AC-019","US-001","FR-006","FR-007","NFR-001"],"files":["web/e2e/item-drawer.e2e.ts","web/e2e/run.ts","web/e2e/modules.e2e.ts","docs/images/web/inventario-drawer.png"],"commands":[{"run":"bun run web/e2e/run.ts item-drawer","exit":0}]} -->

- [x] T028 [DOC] [US-002] Atualizar os manuais das edições, docs/comandos.md, docs/en/commands.md, o guia do usuário e as capturas — Refs: AC-020, US-002, FR-007, NFR-002 — Depends: T026, T027, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais das edições, docs/comandos.md, docs/en/commands.md, o guia do usuário e as capturas.
  - [x] **VERIFY**: `bun test shared/tests/docs-item-info.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T028","refs":["AC-020","US-002","FR-007","NFR-002"],"files":["docs/comandos.md","docs/en/commands.md","docs/user/03-itens-e-versoes.md","docs/user/12-servico-web-api-e-mcp.md","linux/docs/cli.md","linux/docs/mcp.md","linux/docs/tui.md","docs/images/cli/manifest.json"],"commands":[{"run":"bun test shared/tests/docs-item-info.test.ts","exit":0}]} -->

- [x] T029 [DOC] [US-001] Registrar o drawer em INTERFACE.md, DESIGNSYSTEM.MD, VIEWSPEC.md e viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md e rodar o sweep da Hallmark — Refs: AC-013, US-001, FR-006, NFR-003, AC-015, NFR-001, AC-018 — Depends: T025
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Registrar o drawer em INTERFACE.md, DESIGNSYSTEM.MD, VIEWSPEC.md e viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md e rodar o sweep da Hallmark.
  - [x] **VERIFY**: `bun test web/tests/item-drawer.test.tsx` com saída 0.
  - [x] **VISUAL**: Sweep da Hallmark sobre as capturas do drawer: bordas, espaçamentos, margens, padding, tipografia, hierarquia, contraste e movimento parado.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T029","refs":["AC-013","US-001","FR-006","NFR-003","AC-015","NFR-001","AC-018"],"files":["INTERFACE.md","DESIGNSYSTEM.MD","VIEWSPEC.md","viewspec/0023-web-inventory-item-drawer/VIEWSPEC.md","PROJECT.md"],"commands":[{"run":"bun test web/tests/item-drawer.test.tsx","exit":0}]} -->

- [x] T030 [TEST] [US-002] Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0052-inventory-item-drawer/spec.md — Refs: AC-007, US-003, FR-003, FR-004, NFR-002, AC-009, NFR-003, AC-012, US-001, FR-006, NFR-001, AC-020, US-002, FR-007 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0052-inventory-item-drawer/spec.md.
  - [x] **VERIFY**: `bun run validate` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (dados, commands, API, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Inventário ganha a ficha do item).
  <!-- specsfy:evidence {"task":"T030","refs":["AC-007","US-003","FR-003","FR-004","NFR-002","AC-009","NFR-003","AC-012","US-001","FR-006","NFR-001","AC-020","US-002","FR-007"],"files":["specs/in-progress/0052-inventory-item-drawer/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T020 (RED) → T021 (catálogo) e T022 (data) → T023 (ficha, show e list) → T024 (API, MCP e paridade) → T025 (drawer) e T026 (TUI) → T027 (e2e e capturas) → T028 (manuais) → T029 (documentos de interface e sweep) → T030 (regressão).
- Tarefas paralelas: T001 a T020; T021 e T022 tocam arquivos disjuntos; T025 e T026 também. As tarefas de código são feitas por um só agente (lote O2).
- Estratégia de MVP: T021 a T023 entregam a ficha na CLI; T024 a T027 completam a paridade e o drawer.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0051 (pacotes): a ficha lista os pacotes do item e o detalhe do pacote abre o drawer.
- Spec 0046 (anatomia da web) e 0047 (tema Petróleo).

#### Riscos

- Texto do catálogo afirmar o que a fonte não sustenta → cada `details` descreve só o que o site oficial e o próprio catálogo dizem; o Luiz revisa depois.
- Link de documentação quebrado → cada `docs` é conferido por requisição HTTP na escrita; sem página própria, fica só o `homepage`.
- O drawer modal esconder a lista e a pessoa se perder → o endereço guarda o item, Esc e voltar fecham, e o foco volta ao nome.
- Quebrar links salvos para `/inventory/<id>` → redirecionamento com `replace` (DEC-001).

#### Suposições

- O PATH do processo do serviço é o da pessoa que o iniciou, o mesmo que a TUI e a CLI usam.

### 17. Decisões

- **DEC-001**: `/inventory/:id` deixa de ser uma página e redireciona com `replace` para `/inventory?status=all&item=<id>`; o plano em dry run que a página mostrava passa ao drawer, sob demanda (botão Ver o plano). Uma tela só para o item evita duas fichas divergentes.
- **DEC-002**: O catálogo ganha `details` (obrigatório, pt-BR e en) em todos os itens e `docs` (opcional) só quando a documentação oficial tem endereço próprio, diferente do `homepage`.
- **DEC-003**: A data vem do campo novo `at` do item de `selection.json` (install e update gravam); para o que já estava instalado, do último evento ok do item nos logs de execução; sem os dois, "não registrado". Nenhuma data é estimada.
- **DEC-004**: O command novo é `show <id>`, no nível da edição como `list` e `check`; não colide com `bundle show`. `list --json` ganha os campos para quem já lê a lista.
- **DEC-005**: O drawer é modal (`role="dialog"`), por cima da lista, no lugar do painel lateral `complementary` da spec 0034: o pedido é "num drawer, sem abrir uma nova página", e a ficha completa não cabe ao lado da tabela em 1366 px.
- **DEC-006**: O caminho do binário vem do PATH (`Bun.which` do primeiro termo de `verify.command`); o binário não é executado para isso.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
