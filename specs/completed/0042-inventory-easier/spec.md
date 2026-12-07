# Especificação integrada: Inventário mais fácil, com explicação, botões e tela por item

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0042 |
| Slug | 0042-inventory-easier |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-07 |
| Effort rationale | Redesenho de um módulo existente nas duas superfícies (web e TUI) em quatro etapas pequenas: explicação e legenda, botões por linha e em lote, uma rota nova `/inventory/:id` com o plano em dry-run vindo da API que já existe e a tela de detalhe da TUI, com textos de fonte única, paridade, manuais e quadros de referência. Sem mudar API, contrato, servidor nem banco. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, módulo web `/inventory`, rota nova `/inventory/:id` e a tela Inventário da TUI |
| Atualizada em | 2026-12-07 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O Luiz pediu, em 07/12/2026: "melhorar muito o design do inventário, deixar
mais fácil, explicar mais, colocar botões, telas para os itens". O módulo
Inventário da web (spec 0034) e a tela da TUI mostram categorias, uma tabela
de itens e um detalhe, mas:

- quem chega não lê em lugar nenhum o que é o inventário: o subtítulo é uma
  frase só e não diz que a lista é o que a SetupVibe instala nesta máquina,
  com versões fixadas;
- os status aparecem como palavra e cor, sem dizer o que cada um quer dizer
  nem o que fazer (por exemplo, "outro gerenciador" e "do init");
- o método aparece como um identificador cru (`mise`, `native`, `installer`,
  `unsupported`), sem explicação;
- as ações dependem de marcar a linha ou de atalhos (`i`, `U`, `r`, `a`,
  `s`): a linha não tem botão, "marcar visíveis" só existe por tecla e a TUI
  mostra os três botões mesmo quando o status não permite a ação;
- não existe tela do item: só o painel lateral, sem endereço próprio, sem o
  que a instalação faz e sem espaço para explicar.

#### Resultado desejado

- Cabeçalho com uma explicação curta do inventário (o que é, de qual sistema,
  o que fazer) e uma legenda dos status com símbolo, cor, palavra e uma frase
  de significado e de próxima ação, na web e na TUI.
- Método de instalação explicado em linguagem simples, um texto por método,
  vindo da fonte única de textos (`shared/tui/i18n.ts`).
- Botões visíveis: na linha (a ação que o status permite e "Ver detalhes"),
  no detalhe (Instalar, Atualizar, Remover, Abrir site) e em lote sobre os
  marcados (com a contagem que cada ação atinge), sem depender de atalho; os
  atalhos continuam. Toda ação passa pelo diálogo de operação existente.
- Tela do item em `/inventory/:id`: cabeçalho com ícone e status,
  explicação, versões, método, site, ações e "O que a instalação faz", com o
  plano do comando em dry-run pedido à API que já existe.
- A TUI ganha o mesmo: explicação, legenda, botões só das ações permitidas e
  uma tela de detalhe do item com as mesmas seções.

#### Métricas de sucesso

- Cada status listado na legenda tem símbolo, cor, palavra e frase nos dois
  idiomas, nas duas superfícies, verificado por teste.
- Nenhuma ação do inventário exige teclado: todas existem como botão na web e
  como botão clicável ou chip na TUI, verificado por teste.
- `/inventory/<id>` abre a tela do item por endereço direto e pela lista.
- Sloplint da Hallmark com 0 FAIL em `/inventory` e `/inventory/<id>`.
- `bun run validate` verde e `bun run docs:coverage` 100% ao fim de cada
  etapa.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: O que a API já entrega por item? → `GET /api/v1/inventory`
  (`shared/service/api/routes/modules.ts`) devolve por item `id`, `name`,
  `description` (pt-BR e en), `version` (fixada), `status`, `method`,
  `homepage`, `installed` e `elsewhere`, e por categoria as contagens. Não
  devolve `versionPolicy` nem a lista de passos de instalação.
- **R-002**: A API já oferece o plano do comando? → sim.
  `POST /api/v1/operations` com `dry_run: true` roda o comando com
  `--dry-run --json` quando a edição registra `--dry-run` para ele e devolve
  `plan.data` com os passos (`plan.preview: true`); sem `--dry-run`, devolve
  só o `argv` (`preview: false`). O plano vale 10 minutos e registra o evento
  `operation_planned` na auditoria. Fonte:
  `shared/service/api/operations/index.ts`; cliente `api.plan` em
  `web/src/lib/api.ts`.
- **R-003**: Quais métodos aparecem nos inventários? → `linux/inventory.json`:
  `archive`, `brew`, `compose`, `composer`, `config`, `gem`, `git`,
  `installer`, `mise`, `native`, `preinstalled`, `unsupported`, `winget`;
  `server/inventory.json` e `omarchy/inventory.json` usam um subconjunto. O
  tipo `InstallEntry.method` de `shared/inventory.ts` lista também `brew`,
  `winget` e `archive` para macOS e Windows.
- **R-004**: Como a TUI mostra status? → `STATUS_GLYPH` em
  `shared/tui/model.ts` (`●` instalado, `↑` desatualizado, `✗` falhou,
  `○` disponível, `◌` gráfico, `◆` do sistema, `◇` do init, `·`
  indisponível, `◐` outro gerenciador) e as palavras `status.*` de
  `shared/tui/i18n.ts`, que `scripts/build-web.ts` exporta para a web em
  `web/src/i18n/messages.gen.json`.

#### Fontes e contexto consultados

- Captura `specs/inbox/processed/2026-12-07-003000-inventario-mais-facil.md` e o brief
  do orquestrador de 07/12/2026.
- `web/src/modules/inventory/` (`InventoryPage`, `CategoryList`,
  `InventoryGrid`, `ItemDetail`, `model.ts`), `web/src/app/App.tsx`,
  `web/src/lib/types.ts`, `web/src/lib/api.ts`, `web/src/lib/i18n.tsx`.
- `shared/tui/screens.ts` (tela Inventário), `shared/tui/model.ts`,
  `shared/tui/i18n.ts`, `shared/inventory.ts`.
- Spec 0034 e o ViewSpec `viewspec/0006-web-inventory/VIEWSPEC.md`.
- `INTERFACE.md`, `DESIGNSYSTEM.MD`, `VIEWSPEC.md`, `TUI.md` da raiz do Hub,
  `AGENTS.md` (paridade TUI e web) e `V2.md` (Specs).

#### Documentação consultada

- Skill Hallmark (tela de aplicação, ajuste dentro do sistema do projeto,
  sloplint).
- `TUI.md` do Hub: anatomia, painéis, estados, listas, ações e tamanhos.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: as fontes são o código do repositório citado em
  R-001 a R-004.

#### Dúvidas respondidas

- Escopo, direção de design, etapas e arquivos permitidos: brief do
  orquestrador de 07/12/2026, que repassa o pedido literal do Luiz.
- O plano de instalação só entra se a API já oferecer: oferece (R-002).
- Dados: só o que o inventário e a API já têm; o método ganha um texto por
  método na fonte de textos.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Web: `web/src/modules/inventory/**` (cabeçalho com explicação, legenda,
  botões por linha, barra de lote, detalhe lateral com link, tela do item),
  a rota `/inventory/:id` em `web/src/app/App.tsx`, textos só da web em
  `web/src/modules/inventory/messages.ts` quando necessários.
- TUI: a tela Inventário em `shared/tui/screens.ts` (explicação, legenda,
  botões das ações permitidas, tela de detalhe do item) e os textos em
  `shared/tui/i18n.ts`.
- Testes: `web/tests/modules/inventory*.test.tsx`,
  `shared/tests/tui-inventory-guide.test.ts`, quadros
  `shared/tests/tui-frames/inventory-*.txt`, a parte do inventário em
  `web/e2e/`.
- Documentação: manuais das edições (seção da tela Inventário, pt-BR e en),
  ViewSpec novo do inventário, seção do inventário em `INTERFACE.md`.

#### Fora de escopo

- API do servidor, contrato, rotas novas no servidor, migrations.
- `versionPolicy` na web: a API não devolve o campo (R-001).
- `web/src/i18n/web-messages.ts`, `web/src/components/auth/**`,
  `web/src/features/auth/**`, `web/src/features/setup/**`,
  `web/src/styles/**`, `package.json` e `bun.lock` (spec 0041, em andamento).
- `CHANGELOG.md`, `version.json`, `ebook/`.

#### Atores

- **Administrador da máquina**: abre o inventário para saber o que está
  instalado e agir, pela web ou pela TUI.
- **Pessoa nova na SetupVibe**: chega ao inventário pela primeira vez e
  precisa entender em segundos o que vê.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra de 06/12/2026): o que uma superfície
  ganha, a outra ganha; as duas rodam os mesmos commands registrados.
- **PR-002**: Toda ação passa pelo diálogo de operação existente na web
  (plano, confirmação, progresso, resultado) e pelo plano com a mesma tecla na
  TUI; nada de caminho paralelo de shell.
- **PR-003**: Textos de fonte única em `shared/tui/i18n.ts`, nos dois idiomas;
  nenhum número ou dado inventado.
- **PR-004**: Design dentro do sistema do projeto (tokens atuais, sem tema
  novo), Floor da Hallmark, ícones `lucide-react`, movimento discreto que para
  em `prefers-reduced-motion`.

### 5. Histórias de usuário

#### US-001 — Entender o inventário em segundos (P1)

Como pessoa que abre o inventário, quero ler o que ele é, o que cada status
quer dizer, como cada item é instalado e o que fazer, para agir sem precisar
de manual.

**Por que P1**: é o "deixar mais fácil" e o "explicar mais" do pedido.
**Teste independente**: `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003, FR-007

#### US-002 — Agir pelos botões, sem atalho (P1)

Como administrador da máquina, quero instalar, atualizar, remover e abrir o
site por botões visíveis na linha, no detalhe e em lote, para não depender de
decorar teclas.

**Por que P1**: é o "colocar botões" do pedido.
**Teste independente**: `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts`.
**Requisitos**: FR-004, FR-006

#### US-003 — Abrir a tela de um item (P2)

Como administrador da máquina, quero uma tela própria para cada item, com
endereço, explicação, versões, método, site, ações e o que a instalação faz,
para decidir com tudo à vista.

**Por que P2**: é o "telas para os itens" do pedido e depende das peças das
histórias anteriores.
**Teste independente**: `bun test web/tests/modules/inventory-item.test.tsx shared/tests/tui-inventory-guide.test.ts`.
**Requisitos**: FR-003, FR-005, FR-006, FR-007

### 6. Cenários BDD de aceite

#### AC-001 — O cabeçalho da web explica o inventário

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Explicação do inventário na web

  Scenario: Abrir o inventário
    Given a sessão aberta e o inventário de uma máquina Debian
    When a pessoa abre "/inventory"
    Then o cabeçalho diz que a lista é o que a SetupVibe instala nesta máquina, com versões fixadas
    And diz o sistema detectado
    And diz em uma frase como agir: marcar ou usar os botões da linha
    And esses textos vêm das chaves de shared/tui/i18n.ts
```

#### AC-002 — A legenda da web explica cada status

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-002
Feature: Legenda dos status na web

  Scenario: Ler a legenda
    Given a sessão aberta e itens instalados, desatualizados, com falha, disponíveis e de outro gerenciador
    When a pessoa abre a legenda "O que cada status quer dizer"
    Then cada um desses cinco status aparece com o mesmo selo da tabela (ícone, cor e palavra) e uma frase do que significa e do que fazer
    And cada linha mostra quantos itens têm aquele status
    And os status gráfico, do sistema, do init e indisponível aparecem só quando há item com eles
    And a legenda abre e fecha por botão e por teclado, com aria-expanded
```

#### AC-003 — A TUI explica o inventário, mostra a legenda e o vazio

**Cobre**: US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @FR-007 @NFR-001 @NFR-003 @AC-003
Feature: Explicação e legenda na TUI

  Scenario: Abrir a tela Inventário
    Given a TUI em 100 por 30 com o inventário de uma máquina Debian
    When a pessoa abre a tela Inventário
    Then uma linha explica o que é o inventário com o mesmo texto da web
    And a barra de teclas mostra o chip "e" com a ação de explicar
    When a pessoa aperta "e"
    Then o painel de detalhe mostra a legenda com símbolo, cor, palavra e frase de cada status
    When a pessoa troca o filtro para "problemas" numa categoria sem problemas
    Then a lista diz por que está vazia e como voltar a ver tudo
```

#### AC-004 — O método aparece explicado em linguagem simples

**Cobre**: US-001, US-003, FR-003, NFR-001

```gherkin
@US-001 @US-003 @FR-003 @NFR-001 @AC-004
Feature: Método explicado

  Scenario Outline: Ler o método de um item
    Given um item com o método "<método>"
    When a pessoa abre o detalhe do item na web e na TUI
    Then o método aparece com o nome e uma frase simples de como a SetupVibe instala o item
    And a frase é a mesma nas duas superfícies, da chave "method.<método>"

    Examples:
      | método      |
      | mise        |
      | native      |
      | installer   |
      | unsupported |
```

#### AC-005 — O estado vazio da web explica o motivo e oferece a saída

**Cobre**: US-001, FR-001, FR-007

```gherkin
@US-001 @FR-001 @FR-007 @AC-005
Feature: Vazio explicado na web

  Scenario: Filtro sem resultado
    Given a sessão aberta e uma categoria sem itens com problema
    When a pessoa escolhe o filtro "problemas"
    Then a página diz que nenhum item da categoria falhou ou está desatualizado
    And oferece o botão "Mostrar todos"

  Scenario: Sistema não suportado
    Given a API devolve system nulo e nenhuma categoria
    When a pessoa abre "/inventory"
    Then a página explica que esta máquina não tem um sistema suportado pela edição, sem tabela vazia
```

#### AC-006 — Cada linha da web tem os botões da ação permitida e de detalhes

**Cobre**: US-002, FR-004, FR-006

```gherkin
@US-002 @FR-004 @FR-006 @AC-006
Feature: Botões na linha

  Scenario Outline: Ver a linha de um item
    Given um item com o status "<status>"
    When a pessoa vê a linha dele em "/inventory"
    Then a linha mostra o botão "<ação>" e o botão "Ver detalhes"
    And clicar num botão não abre o detalhe da linha, e clicar no resto da linha abre

    Examples:
      | status    | ação      |
      | available | Instalar  |
      | failed    | Instalar  |
      | outdated  | Atualizar |
      | installed | Remover   |
```

#### AC-007 — A barra de lote mostra o que cada ação atinge

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-007
Feature: Ações em lote

  Scenario: Marcar e agir em lote
    Given a sessão aberta em "/inventory"
    Then existe o botão "Marcar visíveis", sem depender da tecla "a"
    When a pessoa marca dois itens disponíveis e um instalado
    Then a barra de lote anuncia "3 marcados" com role "status"
    And mostra "Instalar (2)", "Remover (1)" e "Atualizar" desabilitado com o motivo
    And "Limpar seleção" desmarca tudo
```

#### AC-008 — Toda ação passa pelo diálogo de operação

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-008
Feature: Diálogo de operação

  Scenario: Instalar pelo botão da linha
    Given a sessão aberta em "/inventory"
    When a pessoa aperta "Instalar" na linha do item "jq"
    Then o diálogo de operação abre e pede o plano com command ["install"] e args ["jq"]
    And nada roda antes da confirmação no diálogo

  Scenario: Remover em lote
    When a pessoa marca dois itens instalados e aperta "Remover (2)"
    Then o diálogo de remoção abre com command ["remove"], os dois ids e o aviso de remoção
```

#### AC-009 — A TUI mostra só os botões das ações permitidas

**Cobre**: US-002, FR-004, NFR-001, NFR-003

```gherkin
@US-002 @FR-004 @NFR-001 @NFR-003 @AC-009
Feature: Botões na TUI

  Scenario: Item instalado selecionado
    Given a TUI na tela Inventário com um item instalado selecionado
    Then o painel de detalhe mostra o botão "r Remover", sem "i Instalar" nem "U Atualizar"
    And a barra de teclas tem os chips "a" e "s" e o painel de itens tem os botões clicáveis "Marcar visíveis" e "Filtro"
    When a pessoa clica em "r Remover"
    Then a TUI mostra o plano em dry-run, como a tecla "r" faz
```

#### AC-010 — A tela do item mostra tudo do item

**Cobre**: US-003, FR-003, FR-005

```gherkin
@US-003 @FR-003 @FR-005 @AC-010
Feature: Tela do item na web

  Scenario: Abrir um item desatualizado pelo endereço
    Given a sessão aberta e o item "node" desatualizado
    When a pessoa abre "/inventory/node"
    Then o cabeçalho mostra o ícone da categoria, o nome, o id e o status com símbolo e palavra
    And a página explica o status e o que fazer
    And mostra a versão fixada e a instalada lado a lado, o método explicado e o site como link externo
    And mostra os botões "Atualizar" e "Remover" e a trilha "Inventário › Categoria › node"
```

#### AC-011 — "O que a instalação faz" vem do plano em dry-run da API

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-011
Feature: Plano do item

  Scenario: Ver o plano a pedido
    Given a tela "/inventory/jq" de um item disponível
    Then nenhum plano é pedido ao abrir a tela
    When a pessoa aperta "Ver o que a instalação faz"
    Then a web pede POST /api/v1/operations com command ["install"], args ["jq"] e dry_run true
    And lista os passos de plan.data

  Scenario: Comando sem prévia
    Given a API devolve plan.preview false
    Then a seção mostra o comando que rodaria, sem inventar passos

  Scenario: Falha do plano
    Given a API responde com erro
    Then a seção diz o que falhou e oferece "Tentar de novo"
```

#### AC-012 — Item inexistente tem estado próprio

**Cobre**: US-003, FR-005, FR-007

```gherkin
@US-003 @FR-005 @FR-007 @AC-012
Feature: Item não encontrado

  Scenario: Endereço com id desconhecido
    Given a sessão aberta
    When a pessoa abre "/inventory/nao-existe"
    Then a página diz que o item não está no inventário desta edição
    And oferece o link "Voltar ao inventário"
```

#### AC-013 — A lista leva ao detalhe lateral e à tela inteira

**Cobre**: US-003, FR-005, FR-006

```gherkin
@US-003 @FR-005 @FR-006 @AC-013
Feature: Da lista ao item

  Scenario: Abrir pela linha
    Given a sessão aberta em "/inventory"
    When a pessoa clica na linha do item "jq" ou a foca e aperta Enter
    Then o detalhe lateral abre com "?item=jq" no endereço
    And o detalhe tem o link "Abrir tela do item" para "/inventory/jq"
    When a pessoa aperta "Ver detalhes" na linha
    Then a tela "/inventory/jq" abre
```

#### AC-014 — A TUI abre o detalhe do item como tela

**Cobre**: US-003, FR-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-003 @FR-005 @NFR-001 @NFR-003 @AC-014
Feature: Detalhe do item na TUI

  Scenario: Abrir e fechar o detalhe
    Given a TUI na tela Inventário com o item "jq" selecionado
    Then o painel de detalhe mostra o botão "Enter Detalhes", ao lado das ações permitidas
    When a pessoa aperta Enter
    Then o detalhe ocupa a área da lista com nome, id, status explicado, versões, método explicado, site e as ações permitidas
    And a barra de teclas mostra "Esc" para voltar à lista
    When a pessoa aperta Esc
    Then a lista volta com "jq" selecionado, sem sair da tela
```

#### AC-015 — Os textos novos existem nos dois idiomas, numa fonte só

**Cobre**: NFR-001, FR-001, FR-002, FR-003

```gherkin
@NFR-001 @FR-001 @FR-002 @FR-003 @AC-015
Feature: Fonte única dos textos

  Scenario: Conferir as chaves
    Given o dicionário de shared/tui/i18n.ts
    Then existem em pt-BR e em inglês as chaves da explicação, da legenda de cada status e de cada método dos inventários
    And a web lê essas chaves de messages.gen.json, sem cópia em web-messages.ts
```

#### AC-016 — Acabamento: acessibilidade, movimento e bundle

**Cobre**: NFR-002, FR-006

```gherkin
@NFR-002 @FR-006 @AC-016
Feature: Acabamento da web

  Scenario: Navegar pelo teclado e com movimento reduzido
    Given "/inventory" e "/inventory/jq" nos temas claro e escuro
    Then todo botão tem nome acessível e foco visível
    And a linha da tabela continua um único link focável, com os botões fora dele
    And as transições usam motion-safe e param com prefers-reduced-motion
    And o bundle da web segue abaixo de 400 KB com gzip, sem endereço externo
```

#### AC-017 — A TUI do inventário cabe nos tamanhos de referência

**Cobre**: NFR-003, FR-002, FR-005

```gherkin
@NFR-003 @FR-002 @FR-005 @AC-017
Feature: Tamanhos da TUI

  Scenario Outline: Montar a tela
    Given a TUI em <largura> por <altura>
    When a pessoa abre a tela Inventário, a legenda e o detalhe do item
    Then nada é cortado nem se sobrepõe
    And os quadros de referência inventory-80x24 e inventory-100x30 conferem

    Examples:
      | largura | altura |
      | 80      | 24     |
      | 100     | 30     |
      | 130     | 40     |
      | 200     | 60     |
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O inventário deve abrir com uma explicação curta, na web (cabeçalho do `PageHeader`) e na TUI (uma linha no painel de itens): o que é a lista (o que a SetupVibe instala nesta máquina, com versões fixadas), o sistema detectado e como agir. Os textos ficam em `shared/tui/i18n.ts`.
- **FR-002**: O inventário deve ter uma legenda dos status com símbolo e cor da superfície (na web, o mesmo `StatusBadge` da tabela; na TUI, `STATUS_GLYPH`), palavra e uma frase de significado e próxima ação, com a contagem de cada status: sempre instalado, desatualizado, falhou, disponível e outro gerenciador; gráfico, do sistema, do init e indisponível só quando houver item com eles. Na web, um painel recolhível acima da tabela; na TUI, a tecla `e` mostra a legenda no painel de detalhe.
- **FR-003**: O método de instalação deve aparecer com o nome e uma frase simples por método (`method.<método>` em `shared/tui/i18n.ts`) para todos os métodos de `InstallEntry.method`, no detalhe lateral, na tela do item e no detalhe da TUI.
- **FR-004**: As ações devem existir como botões visíveis: na linha da web, a ação principal permitida pelo status (Instalar para disponível, falhou e outro gerenciador; Atualizar para desatualizado; Remover para instalado) e "Ver detalhes"; no detalhe e na tela do item, Instalar, Atualizar, Remover e Abrir site conforme o status; em lote, "Marcar visíveis", "Instalar (n)", "Atualizar (n)", "Remover (n)" com a contagem de marcados que cada ação atinge e "Limpar seleção". Na TUI, o detalhe mostra só os botões das ações permitidas, e "Marcar visíveis" e "Filtro" ganham botões clicáveis. As regras de ação por status são as de `canInstall`, `canUpdate` e `canRemove`, iguais nas duas superfícies. Toda ação abre o diálogo de operação (web) ou o plano da mesma tecla (TUI); os atalhos continuam.
- **FR-005**: A web deve ter a rota `/inventory/:id` com a tela do item: trilha, cabeçalho com ícone da categoria, nome, id e status; explicação do status; versões fixada e instalada; método explicado; site; outra cópia, quando houver; ações; e "O que a instalação faz", que pede a pedido `POST /api/v1/operations` com `dry_run: true` e lista os passos de `plan.data`, ou o `argv` quando `plan.preview` for falso. Id desconhecido mostra o estado "não encontrado". A TUI deve abrir, com Enter, o detalhe do item ocupando a área da lista, com as mesmas seções e o plano pela tecla da ação; Esc volta à lista.
- **FR-006**: A linha da tabela continua inteira clicável por mouse e teclado e abre o detalhe lateral (`?item=`); o detalhe lateral ganha o link "Abrir tela do item"; os botões da linha ficam fora do link da linha e não o disparam.
- **FR-007**: Todo vazio deve explicar o motivo e a saída: filtro sem resultado (por filtro), categoria vazia, sistema não suportado (`system` nulo) e item inexistente, na web e na TUI.

#### Não funcionais

- **NFR-001**: Paridade e fonte única: tudo o que a web ganha nesta spec a TUI ganha (explicação, legenda, método, botões, detalhe do item) e o inverso; os textos novos ficam em `shared/tui/i18n.ts` em pt-BR e inglês e chegam à web por `messages.gen.json`. **Verificação**: `shared/tests/tui-inventory-guide.test.ts` e `web/tests/modules/inventory.test.tsx`.
- **NFR-002**: Segurança e acabamento: nenhuma ação fora do diálogo de operação; nenhum plano pedido sem gesto da pessoa; nome acessível e foco visível em todo botão; AA nos dois temas; movimento só com `motion-safe`; sloplint da Hallmark com 0 FAIL nas duas rotas; bundle abaixo de 400 KB sem URL externa. **Verificação**: `web/tests/modules/inventory*.test.tsx`, `shared/tests/web-build.test.ts` e o sloplint.
- **NFR-003**: A tela Inventário da TUI, a legenda e o detalhe do item cabem em 80 × 24, 100 × 30, 130 × 40 e 200 × 60 sem corte nem sobreposição, com quadros de referência versionados. **Verificação**: `shared/tests/tui-inventory-guide.test.ts` e `shared/tests/tui-frames/inventory-*.txt`.

#### Erros e casos-limite

- Item sem `homepage` → sem botão "Abrir site" e sem linha de site.
- Item com `elsewhere` → "outro gerenciador" com o caminho da outra cópia e a frase de próxima ação.
- Versão fixada como hash de 40 caracteres → os sete primeiros, com o hash inteiro no título.
- Marcados que nenhuma ação atinge (do sistema, do init, indisponível) → a caixa não aparece, como hoje (`markable`).
- Plano expirado depois de 10 minutos → o diálogo de operação pede outro, como hoje.
- `/inventory/<id>` enquanto o inventário carrega → esqueleto da tela; erro de carga → estado de erro com "Tentar de novo".
- TUI curta (menos de 32 linhas) → a legenda e o detalhe do item reduzem espaços, sem cortar a última linha.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | módulo web `/inventory`, rota `/inventory/:id` e tela da TUI | specify, implement |
| ui-components | components | botões, legenda, barra de lote e tela do item | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark, as skills `designfy-*` e `TUI.md`.

#### Contexto existente

- Web React 19 com Tailwind 4, primitives no formato do shadcn/ui em
  `web/src/components/ui/` (`web/components.json`), `DataGrid`,
  `DetailPanel`, `StatusBadge`, `OperationDialog`, `RemoveAction`,
  `PageHeader`, `FilterBar`, `RegionState`, roteamento `wouter`, estado na URL
  por `useUrlState`.
- TUI OpenTUI com `panel`, `button`, `line`, `scrollBox` e o tema por tokens;
  a tela Inventário já tem plano com a mesma tecla e progresso vivo.

#### Arquitetura e módulos

- `shared/tui/i18n.ts`: chaves `inv.intro`, `inv.system`, `inv.howTo`,
  `legend.*` (título e frase por status), `method.*` (uma frase por método),
  `empty.*` (vazios), rótulos dos botões novos.
- `shared/tui/model.ts`: regra única das ações por status
  (`actionsFor(status)`), usada pela TUI; a web mantém `canInstall`,
  `canUpdate` e `canRemove` em `web/src/modules/inventory/model.ts` com os
  mesmos conjuntos, conferidos por teste de paridade.
- Web: `InventoryIntro.tsx` (explicação), `StatusLegend.tsx` (legenda),
  `RowActions.tsx` (botões da linha), `SelectionBar.tsx` (lote),
  `ItemPage.tsx` (tela do item), `ItemPlan.tsx` (o que a instalação faz),
  `MethodNote.tsx` (método explicado), ajustes em `InventoryPage.tsx`,
  `InventoryGrid.tsx`, `ItemDetail.tsx` e `model.ts`.
- `web/src/app/App.tsx`: a rota `/inventory/:id` antes das rotas de módulo.
- TUI: em `shared/tui/screens.ts`, a linha de explicação, a legenda (`e`), os
  botões por status, os botões de marcar e filtro e o modo detalhe (Enter,
  Esc).

#### Migrations

- Não aplicável: a spec não muda banco.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhuma rota do servidor muda. A web usa `api.inventory`,
  `api.plan` e o `OperationDialog` existentes.

#### Views e experiência

- Ver seção 10 e o ViewSpec novo `viewspec/0018-web-inventory-item/VIEWSPEC.md`,
  com o ViewSpec `viewspec/0006-web-inventory/VIEWSPEC.md` atualizado.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
shared/tui/i18n.ts, shared/tui/model.ts, shared/tui/screens.ts
web/src/modules/inventory/{InventoryPage,InventoryGrid,ItemDetail,CategoryList}.tsx
web/src/modules/inventory/{InventoryIntro,StatusLegend,RowActions,SelectionBar,ItemPage,ItemPlan,MethodNote}.tsx
web/src/modules/inventory/{model,messages}.ts
web/src/app/App.tsx
web/tests/modules/inventory.test.tsx, web/tests/modules/inventory-item.test.tsx
shared/tests/tui-inventory-guide.test.ts, shared/tests/tui-frames/inventory-{80x24,100x30}.txt
web/e2e/modules.e2e.ts, web/e2e/screens.ts (parte do inventário)
viewspec/0006-web-inventory/VIEWSPEC.md, viewspec/0018-web-inventory-item/VIEWSPEC.md, INTERFACE.md
manuais das edições: linux/docs/tui.md, platforms/*/docs/tui.md, docs/user/04-a-tui.md e equivalentes em inglês
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda. A tela lê
  `InventoryItem` e `InventoryCategory` de `GET /api/v1/inventory` e
  `OperationView` de `POST /api/v1/operations`.

#### Estados e transições

- Plano do item na web: ocioso → pedindo → (passos | comando sem prévia |
  erro) → ocioso ao trocar de item.
- TUI: lista ↔ detalhe do item (Enter, Esc); legenda liga e desliga com `e`.

#### Migração e retenção

- Não aplicável. O plano pedido pela tela do item expira em 10 minutos, como
  todo plano da API.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, `/inventory`, `/inventory/:id` e a tela
  Inventário da TUI. ViewSpecs em
  [`viewspec/0006-web-inventory/VIEWSPEC.md`](../../../viewspec/0006-web-inventory/VIEWSPEC.md)
  e `viewspec/0018-web-inventory-item/VIEWSPEC.md` (criado na tarefa T026).

#### Stack e convenções de interface

- React 19, Tailwind 4 com os tokens atuais, primitives do shadcn/ui do
  projeto (`web/components.json`) e composições gratuitas do ReUI quando
  servirem, ícones `lucide-react`, `wouter`. TUI OpenTUI com tokens de tema.
  Não é Laravel; Octane não se aplica.

#### Telas e responsabilidades

| Tela | Rota | Tarefa principal |
| --- | --- | --- |
| Inventário | `/inventory` | Entender o que a SetupVibe instala, filtrar e agir sobre um ou vários itens |
| Item do inventário | `/inventory/:id` | Ver tudo de um item e agir sobre ele |
| Inventário (TUI) | tecla do módulo | O mesmo da web, com a legenda em `e` e o detalhe em Enter |

#### Fluxo de informação e navegação

- `/inventory` → linha (clique ou Enter) → detalhe lateral `?item=<id>` →
  "Abrir tela do item" → `/inventory/<id>`; "Ver detalhes" na linha leva
  direto à tela. Na tela do item, a trilha `Inventário › <categoria> › <id>`
  volta à lista (a categoria abre `?category=`). Ações abrem o diálogo de
  operação e, ao fechar com mudança, os dados recarregam.

#### Menus e navegação principal

- O item "Inventário" da navegação lateral da casca continua o destino da
  lista e fica ativo também em `/inventory/:id`. A tela do item não ganha
  item de menu próprio: chega-se a ela pela lista ou pelo endereço. Em
  telas estreitas, o menu da casca segue o comportamento atual.

#### Formulários e ações

- Não há formulário de dados. As ações são botões: Instalar, Atualizar,
  Remover, Abrir site, Ver detalhes, Marcar visíveis, Limpar seleção,
  Ver o que a instalação faz, Reler. Padrão de execução: diálogo de operação
  (modal) para as ações que mudam a máquina; Abrir site é link externo em
  nova aba.

#### Composição e disposição

- `/inventory` a partir de 60rem: cabeçalho com explicação; legenda
  recolhível acima da tabela; categorias à esquerda; tabela no meio com a
  coluna de ações à direita; detalhe lateral à direita. Abaixo de 60rem: as
  categorias viram seletor, a coluna de ações fica só com o botão principal e
  "Ver detalhes" vira ícone com rótulo acessível, o detalhe abre como folha.
- `/inventory/:id`: trilha; cabeçalho com ícone, nome, id, status e ações à
  direita (abaixo do título no celular); coluna principal com explicação,
  método e "O que a instalação faz"; coluna lateral de fatos (versões, site,
  outra cópia). Uma coluna abaixo de 60rem.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário | InventoryIntro | Explicação curta e sistema detectado | `web/src/modules/inventory/InventoryIntro.tsx` | PageHeader | próprio | Novo, dentro do cabeçalho existente |
| Inventário | StatusLegend | Legenda recolhível com contagens | `web/src/modules/inventory/StatusLegend.tsx` | StatusBadge, Button | shadcn/ui e próprio | Novo |
| Inventário | RowActions | Botão da ação principal e "Ver detalhes" | `web/src/modules/inventory/RowActions.tsx` | Button | shadcn/ui | Novo, coluna do DataGrid |
| Inventário | SelectionBar | Lote com contagem por ação | `web/src/modules/inventory/SelectionBar.tsx` | Button | shadcn/ui | Extraído de InventoryPage |
| Inventário e Item | MethodNote | Método com a frase simples | `web/src/modules/inventory/MethodNote.tsx` | Facts | próprio | Novo |
| Inventário | ItemDetail | Detalhe lateral com link para a tela | `web/src/modules/inventory/ItemDetail.tsx` | DetailPanel, Facts | próprio | Existente, ampliado |
| Item | ItemPage | Tela inteira do item | `web/src/modules/inventory/ItemPage.tsx` | PageHeader, Facts, StatusBadge, Button | próprio e shadcn/ui | Novo |
| Item | ItemPlan | Plano em dry-run a pedido | `web/src/modules/inventory/ItemPlan.tsx` | RegionState, Button | próprio | Novo |

#### Estados e acessibilidade

- Carregando (esqueleto com `aria-busy`), vazio por motivo, erro por região
  com "Tentar de novo", item não encontrado, plano pedindo, plano com passos,
  comando sem prévia, plano com erro.
- Legenda com `aria-expanded` e `aria-controls`; barra de lote com
  `role="status"`; botões com nome que inclui o item ("Instalar jq"); a
  linha é um link e os botões ficam fora dele; foco visível imediato; alvos de
  pelo menos 40 px no toque; status sempre com símbolo e palavra.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas incluídas usam o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` em largura total com a coluna `ID`, filtro de status, categorias e a coluna de ações — Tarefa: T014
- **consultar**: detalhe lateral pela linha inteira (mouse e teclado) e a tela `/inventory/:id` — Tarefa: T022
- Instalar, atualizar e remover não são criar, editar e apagar do CRUD: são commands da edição, executados pelo diálogo de operação.

#### Revisão visual durante o desenvolvimento

- Capturas em 1366 × 768 e 390 × 844, claro e escuro, de `/inventory` (com e
  sem legenda aberta, com marcados, vazio) e `/inventory/<id>` (com plano,
  sem prévia, não encontrado), e da TUI em 80 × 24 e 100 × 30, com serviço de
  ensaio numa porta acima de 7700 e `SETUPVIBE_HOME` temporário, em
  `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-N/`,
  conferindo bordas, espaçamentos, margens, padding e tipografia; sloplint
  `--scope app`.
- Etapa 2, 2026-12-07: capturas da web pelo preview `web/dev/preview.ts` na
  porta 7742 (API simulada com os dados das fixtures, nada gravado nem
  executado) e da TUI pelo renderizador de teste com `SETUPVIBE_HOME`
  temporário, em 80 × 24, 100 × 30, 130 × 40 e 200 × 60, pt-BR e inglês.
  Ajustes: a legenda da web usa o mesmo `StatusBadge` da tabela; o detalhe
  ganhou coluna com espaçamento próprio, porque a folha do celular empilhava
  os blocos colados; a linha de resumo da TUI quebra em duas no vazio; a
  tecla `e` fica logo depois de `j/k`, para caber em 100 colunas. sloplint
  `--scope app`: 0 FAIL, 2 REFLEX em `CategoryList.tsx` (arquivo anterior,
  sem mudança nesta etapa). Pendente para a etapa 3: o grupo de filtros passa
  da largura em 390 px, como antes desta spec (resolvido na etapa 3).
- Etapa 3, 2026-12-07: capturas da web (linhas, lote misto, foco no botão da linha,
  diálogo de remoção) em 1366 × 768 e 390 × 844, claro e escuro, pelo mesmo
  preview, e da TUI com item instalado, desatualizado e disponível em 80 × 24,
  100 × 30 e 200 × 60, pt-BR e inglês. Ajustes: os botões da linha ficam
  neutros (outline), porque uma lista longa virava uma coluna de azul e
  vermelho; a cor de destaque e a de perigo ficam na barra de lote e no
  diálogo. No celular, o botão da linha encolhe e o grupo de filtros rola na
  própria caixa, e a página não rola mais para o lado. Na TUI, a contagem da
  lista fica só com símbolo e número abaixo de 110 colunas, para os botões
  Marcar visíveis e Filtro caberem. sloplint `--scope app`: 0 FAIL, 1 REFLEX
  em `CategoryList.tsx` (sem mudança nesta spec).
- Etapa 4, 2026-12-07: capturas da web (`/inventory/node`, `/inventory/jq` com
  plano aberto, `/inventory/nao-existe`, `/inventory?item=jq`) em 1366 × 768 e
  390 × 844, claro e escuro, via `web/dev/preview.ts` na porta 7642 com
  `SETUPVIBE_HOME` temporário, e da TUI (detalhe do item aberto com Enter,
  plano com U e retorno com Esc) em 80 × 24, 100 × 30, 130 × 40 e 200 × 60, em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-4/`. Ajustes:
  o estado "item não encontrado" de `ItemPage.tsx` ganhou `PageHeader` com `h1`
  ("Inventário"), alinhando ao `DESIGNSYSTEM.MD` e à jornada E2E; o detalhe do
  item na TUI (`shared/tui/screens.ts`) passou a exibir `Site` e `Outra cópia`
  em linhas independentes quando ambos existem; `ItemPlan.tsx` passou a manter
  `fixed: ["--yes"]` no fallback de comando para `remove`.
- Etapa 5, 2026-12-07: capturas finais da web (`/inventory` com legenda e lote,
  filtro vazio, `/inventory/node`, `/inventory/jq` com plano) em 1366 × 768 e
  390 × 844, claro e escuro (0 overflow horizontal em todos os viewports), e
  da TUI (lista, legenda e detalhe do item) em 80 × 24, 100 × 30, 130 × 40 e
  200 × 60, em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-5/`.
  Ajustes: `StatusLegend.tsx` e `CategoryList.tsx` passaram a usar
  `motion-safe:` em `transition-colors` (AC-016); na TUI em 80 × 24, `listTools`
  passa a ocultar-se enquanto a legenda (`e`) está aberta (liberando a largura
  do título "O que cada status quer dizer") e o painel de detalhe usa separador
  compacto e coluna de fatos de 31 colunas abaixo de 100 colunas, eliminando a
  sobreposição entre `Enter Detalhes` e `Site`. Sweep da Hallmark (sloplint,
  finish review e carimbo) pendente para o orquestrador na T030.
- Sweep da Hallmark (T030), 2026-12-07: sloplint `--render` nas rotas `/inventory`,
  `/inventory/jq`, `/inventory/nao-existe` e `/inventory?item=jq`, finish review em
  contexto novo em duas passagens e capturas em 1366 × 768, 1920 × 1080 e
  390 × 844 (celular com toque emulado), claro e escuro, de lista, legenda,
  marcados, detalhe lateral, filtro vazio, item, item com plano e item não
  encontrado, em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/hallmark/`. Medido em todas as 48 capturas: nenhuma
  rolagem lateral da página, nenhuma tabela transbordando, nenhuma célula
  cortada e nenhum `<style>`. Ajustes na seção 17 (DEC-009 e DEC-010).

#### APIs expostas

- Nenhuma nova. Consome `GET /api/v1/inventory` e `POST /api/v1/operations`
  (`dry_run: true` para o plano; o diálogo de operação faz o resto) sem
  mudança.

#### APIs externas utilizadas

- Nenhuma. "Abrir site" é um link para o `homepage` do item, aberto pelo
  navegador da pessoa.

#### Documentação das APIs consultadas

- `shared/service/api/operations/index.ts` e `shared/service/api/routes/modules.ts`
  (R-001 e R-002).

#### Eventos e outros contratos

- O plano pedido pela tela do item registra `operation_planned` na auditoria,
  como qualquer plano da API.

### 11. Estratégia TDD

- **Unidade**: regra de ações por status, explicação do método, chaves dos
  textos nos dois idiomas.
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx`; tela da TUI no renderizador de teste com o executor
  de processos trocado.
- **BDD/aceite**: os cenários AC-001 a AC-017 orientam os casos; o Gherkin
  não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: jornada `modules` do Playwright (`bun run web/e2e/run.ts modules`)
  com a tela do item, serviço real numa porta acima de 7700 e
  `SETUPVIBE_HOME` temporário.
- **Verificação manual**: capturas revisadas e sloplint.
- **RED por etapa**: cada etapa escreve e roda os casos das suas AC antes de
  implementar e termina verde, para que cada release saia com
  `bun run validate` verde (DEC-001).

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-001` | RED 2026-12-07: a explicação e o sistema não existiam (`guide.system` ausente); falha de asserção, não de import | GREEN 2026-12-07: `bun test web/tests/modules/inventory.test.tsx` 8 pass, 0 fail | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| US-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-002` | RED 2026-12-07: a página não tinha o botão nem a região da legenda | GREEN 2026-12-07: legenda com o selo da tabela, frase e contagem; abre e fecha com `aria-expanded` | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003, AC-003 | AC-003 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-003` | RED 2026-12-07: subtítulo antigo na barra do módulo e sem a tecla `e` | GREEN 2026-12-07: `bun test shared/tests/tui-inventory-guide.test.ts` 3 pass, 0 fail, em 100 × 30 | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| US-001, US-003, FR-003, NFR-001, AC-004 | AC-004 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-004` | RED 2026-12-07: o detalhe mostrava só `mise node`, sem a frase do método | GREEN 2026-12-07: frase `method.mise` no detalhe, igual à do `messages.gen.json` | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| US-001, FR-001, FR-007, AC-005 | AC-005 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-005` | RED 2026-12-07: a lista vazia mostrava o texto genérico de antes | GREEN 2026-12-07: vazio por motivo com o botão Mostrar todos | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| NFR-001, FR-001, FR-002, FR-003, AC-015 | AC-015 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-015` | RED 2026-12-07: as chaves `guide.*`, `legend.*`, `method.*` e `empty.*` não existiam | GREEN 2026-12-07: chaves nas duas línguas, no `messages.gen.json` e fora do `web-messages.ts`; legenda e método com até 60 caracteres | `TMPDIR=… bun run validate`: 1198 pass, 9 skip, 0 fail; `bun run docs:coverage` 100% |
| US-002, FR-004, FR-006, AC-006 | AC-006 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-006` | RED 2026-12-07: a linha não tinha botão de ação nem Ver detalhes | GREEN 2026-12-07: botão da ação permitida e Ver detalhes por linha; clique no botão abre o diálogo sem abrir o detalhe; web e TUI permitem as mesmas ações por status | `bun test web/tests/modules` 129/0 e TUI 97/0; `bun run docs:coverage` 100% |
| US-002, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-007` | RED 2026-12-07: não havia o botão Marcar visíveis | GREEN 2026-12-07: "3 marcados" em role status, "Instalar (2)", "Remover (1)", Atualizar desabilitado com o motivo e Limpar seleção | `bun test web/tests/modules` 129/0 e TUI 97/0; `bun run docs:coverage` 100% |
| US-002, FR-004, NFR-002, AC-008 | AC-008 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-008` | RED 2026-12-07: a linha não tinha o botão Instalar | GREEN 2026-12-07: plano com command ["install"] e args ["jq"] e remoção em lote com o aviso, sem confirmação enviada | `bun test web/tests/modules` 129/0 e TUI 97/0; `bun run docs:coverage` 100% |
| US-002, FR-004, NFR-001, NFR-003, AC-009 | AC-009 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-009` | RED 2026-12-07: o detalhe mostrava i, r e U para um item instalado | GREEN 2026-12-07: só "r Remover" no instalado, U e r no desatualizado; Marcar visíveis e Filtro clicáveis; o clique em r pede o dry-run | `bun test web/tests/modules` 129/0 e TUI 97/0; `bun run docs:coverage` 100% |
| US-003, FR-003, FR-005, AC-010 | AC-010 na seção 6 | caso em `web/tests/modules/inventory-item.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-010` | RED 2026-12-07 (sessão anterior da etapa 4): rota `/inventory/:id` e `ItemPage.tsx` inexistentes | GREEN 2026-12-07: `bun test web/tests/modules/inventory-item.test.tsx` 3 pass, 0 fail (trilha, ícone da categoria, nome, id, status com ícone e palavra, versões lado a lado, método, site e botões) | `bun test web/tests/modules`: 65/0; `SV_E2E_PORT=7642 bun run web/e2e/run.ts modules`: 24/0; `bun run docs:coverage`: 100% |
| US-003, FR-005, NFR-002, AC-011 | AC-011 na seção 6 | caso em `web/tests/modules/inventory-item.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-011` | RED 2026-12-07 (sessão anterior da etapa 4): `ItemPlan.tsx` e suporte a `noPreview` no harness inexistentes | GREEN 2026-12-07: abertura sem chamada à API; clique pede `dry_run: true`, lista passos, trata `preview: false` e erro com Tentar de novo | `bun test web/tests/modules`: 65/0; `SV_E2E_PORT=7642 bun run web/e2e/run.ts modules`: 24/0 |
| US-003, FR-005, FR-007, AC-012 | AC-012 na seção 6 | caso em `web/tests/modules/inventory-item.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-012` | RED 2026-12-07 (sessão anterior da etapa 4): `/inventory/nao-existe` sem estado próprio de item ausente | GREEN 2026-12-07: `PageHeader` + `EmptyNote` com `item.notFound` e link `Voltar ao inventário` para `/inventory` | `bun test web/tests/modules`: 65/0; `SV_E2E_PORT=7642 bun run web/e2e/run.ts modules`: 24/0 |
| US-003, FR-005, FR-006, AC-013 | AC-013 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-013` | RED 2026-12-07 (sessão anterior da etapa 4): `ItemDetail` sem `Abrir tela do item` e `Ver detalhes` apontava para `?item=` | GREEN 2026-12-07: linha e Enter abrem `?item=`; detalhe liga para `/inventory/<id>`; `Ver detalhes` abre `/inventory/<id>` | `bun test web/tests/modules/inventory.test.tsx`: 13 pass, 0 fail |
| US-003, FR-003, FR-005, NFR-001, NFR-003, AC-014 | AC-014 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-014` | RED 2026-12-07 (sessão anterior da etapa 4): Enter não abria o detalhe do item e faltava `Enter Detalhes` / `esc voltar à lista` | GREEN 2026-12-07: `Enter` abre o item no lugar da lista com status, versões, método, site e ações; `Esc` volta à lista no mesmo item | `bun test shared/tests/tui-inventory-guide.test.ts`: 9 pass, 0 fail; `bun run docs:coverage`: 100% |
| NFR-002, FR-006, AC-016 | AC-016 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: SPEC-0042 AC-016` | RED 2026-12-07: `StatusLegend.tsx` e `CategoryList.tsx` tinham `transition-colors` sem `motion-safe:`; caso verificado antes do acabamento | GREEN 2026-12-07: botões nomeados e focáveis, link da linha separado das ações, 100% das transições em `motion-safe:`, sem URL externa e `web-build.test.ts` < 400 KB gzip | `bun test web/tests/modules/inventory.test.tsx shared/tests/web-build.test.ts`: 16 pass, 0 fail; sweep da Hallmark na T030: sloplint 0 FAIL, 0 REFLEX, F18 respondido nas duas rotas; `bun run validate` 1224 pass, 9 skip, 0 fail |
| NFR-003, FR-002, FR-005, AC-017 | AC-017 na seção 6 | caso em `shared/tests/tui-inventory-guide.test.ts` com marcador `SPECSFY: SPEC-0042 AC-017` | RED 2026-12-07: `inventory-80x24.txt` e `inventory-100x30.txt` ausentes; em 80×24 o título da legenda cortava por causa de `listTools` e `Enter Details` encostava em `Site` | GREEN 2026-12-07: todos os 4 tamanhos (80×24, 100×30, 130×40, 200×60) sem corte nem sobreposição e quadros `shared/tests/tui-frames/inventory-{80x24,100x30}.txt` conferindo | `bun test shared/tests/tui-inventory-guide.test.ts`: 9 pass, 0 fail; `bun run validate`: 1222 pass, 9 skip, 1 fail externa (`docs/images/tui` desatualizado fora do escopo do lote); na T030, depois das imagens regravadas pelo orquestrador, 1224 pass, 9 skip, 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005 | Integração | `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-001, AC-002, AC-003, AC-004, AC-005 verde em 2026-12-07 (etapa 2) |
| US-002 | AC-006, AC-007, AC-008, AC-009 | Integração | `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-006, AC-007, AC-008, AC-009 verde em 2026-12-07 (etapa 3) |
| US-003 | AC-004, AC-010, AC-011, AC-012, AC-013, AC-014 | Integração e E2E | `bun test web/tests/modules shared/tests/tui-inventory-guide.test.ts`, `bun run web/e2e/run.ts modules` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-004 (etapa 2) e AC-010 a AC-014 + jornada E2E `modules` (24/0) verdes em 2026-12-07 |
| FR-001 | AC-001, AC-003, AC-005, AC-015 | Integração | `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-001, AC-003, AC-005, AC-015 verde em 2026-12-07 (etapa 2) |
| FR-002 | AC-002, AC-003, AC-015, AC-017 | Integração | `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-002, AC-003, AC-015 (etapa 2) e AC-017 (etapa 5) verdes em 2026-12-07 |
| FR-003 | AC-004, AC-010, AC-014, AC-015 | Integração | `bun test web/tests/modules shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-004, AC-015 (etapa 2) e AC-010, AC-014 (etapa 4) verdes em 2026-12-07 |
| FR-004 | AC-006, AC-007, AC-008, AC-009 | Integração | `bun test web/tests/modules/inventory.test.tsx shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-006, AC-007, AC-008, AC-009 verde em 2026-12-07 (etapa 3) |
| FR-005 | AC-010, AC-011, AC-012, AC-013, AC-014, AC-017 | Integração e E2E | `bun test web/tests/modules shared/tests/tui-inventory-guide.test.ts`, `bun run web/e2e/run.ts modules` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-010 a AC-014, AC-017 e E2E `modules` verdes em 2026-12-07 |
| FR-006 | AC-006, AC-013, AC-016 | Integração | `bun test web/tests/modules/inventory.test.tsx` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-006 (etapa 3), AC-013 (etapa 4) e AC-016 (etapa 5) verdes em 2026-12-07 |
| FR-007 | AC-003, AC-005, AC-012 | Integração | `bun test web/tests/modules shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-003, AC-005 (etapa 2) e AC-012 (etapa 4) verdes em 2026-12-07 |
| NFR-001 | AC-001, AC-003, AC-004, AC-009, AC-014, AC-015 | Integração | `bun test shared/tests/tui-inventory-guide.test.ts web/tests/modules/inventory.test.tsx` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-001, AC-003, AC-004, AC-009, AC-014, AC-015 todos verdes em 2026-12-07 |
| NFR-002 | AC-002, AC-007, AC-008, AC-011, AC-016 | Integração | `bun test web/tests/modules shared/tests/web-build.test.ts` e sloplint | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-002, AC-007, AC-008, AC-011, AC-016 e `web-build.test.ts` verdes em 2026-12-07; sloplint Hallmark na T030: 0 FAIL, 0 REFLEX, F18 respondido |
| NFR-003 | AC-003, AC-009, AC-014, AC-017 | Integração | `bun test shared/tests/tui-inventory-guide.test.ts` | Passed: `bun test web/tests` 143 pass, 0 fail; `bun run validate` 1224 pass, 9 skip, 0 fail; jornada `modules` 24 pass, 0 fail (2026-12-07, T030); AC-003, AC-009, AC-014, AC-017 e quadros `shared/tests/tui-frames/inventory-{80x24,100x30}.txt` verdes em 2026-12-07 |

 verdes em 2026-12-07 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-07: `gate spec` sem erros nem avisos; `gate findings` sem pendência; `verify --spec 42` PASSED (avisos só de especialistas não instalados, como nas specs 0037 e 0040).
- **Comando**: `$SPECSFY gate spec 0042 --project . --allow-draft` e `$SPECSFY gate findings 0042 --project .`
- **Contagens**: US 3, FR 7, NFR 3, AC 17, DEC 6 (DEC-006 registrada na etapa 3).
- **Achados**: nenhum aberto.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-07: o plano das seções 14 e 15 está escrito e `gate tasks` passa; o RED é
  observado por etapa (DEC-001).
- **Comando**: `$SPECSFY gate tasks 0042 --project .`, `$SPECSFY gate evidence 0042 --project .` e `$SPECSFY gate trace 0042 --project .`
- **Achados**: nenhum aberto.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07, aprovado pelo orquestrador depois de `bun run validate` (1224 pass, 9 skip, 0 fail) e `bun run docs:coverage` (100%): as tarefas T001 a T030 estão concluídas; em 2026-12-07 `gate spec`, `gate tasks`, `gate acceptance`, `gate findings`, `gate evidence --delivery` e `verify --spec 42` foram rodados (resultados no relatório da T030); `gate trace` cobre 30 de 30 IDs e acusa só o marcador órfão `NFR-004`, que é da spec 0034 (`SPEC-0034` em `web/tests/modules/inventory.test.tsx:10`) e o CLI não separa por spec. A aprovação fica com o orquestrador.
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 0042 --project .`, `gate evidence 0042 --delivery` e `verify --spec 42`
- **Achados**: frase do vazio com categoria (`empty.<filtro>` em `shared/tui/i18n.ts`, texto comum com a TUI) enviada ao orquestrador para paridade (DEC-010).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Cada etapa abre com os seus casos RED e fecha verde, numa release própria (DEC-001).

#### Fase 1 — Etapa 2: explicação e legenda (US-001)

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, NFR-001) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-002, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-002, NFR-002) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-003, US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-004, US-001, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, US-003, FR-003, NFR-001) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-005, US-001, FR-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-001, FR-007) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T006 [P] [TEST] [TDD] Derivar do AC-015 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-015, NFR-001, FR-001, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, NFR-001, FR-001, FR-002, FR-003) e nível de teste, no início da etapa 2.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T007 [CODE] [US-001] Escrever em shared/tui/i18n.ts as chaves da explicação, da legenda de cada status, de cada método e dos vazios, em pt-BR e inglês — Refs: AC-004, AC-015, FR-001, FR-002, FR-003, NFR-001 — Depends: T001, T004, T006
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T004, T006, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever em shared/tui/i18n.ts as chaves da explicação, da legenda de cada status, de cada método e dos vazios, em pt-BR e inglês. A regra única de ações por status (`actionsFor`) passou para a T016, onde os botões da TUI a usam (mudança só de plano, registrada em 2026-12-07).
  - [x] **VERIFY**: `bun test shared/tests/tui-inventory-guide.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve textos e regras sem desenhar tela; a conferência visual fica nas tarefas T008 e T009.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-004","AC-015","FR-001","FR-002","FR-003","NFR-001"],"files":["shared/tui/i18n.ts","web/src/i18n/messages.gen.json"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0}]} -->

- [x] T008 [CODE] [US-001] Implementar na web a explicação do cabeçalho, a legenda recolhível com contagens, o método explicado no detalhe lateral e os vazios por motivo em web/src/modules/inventory/ (InventoryIntro, StatusLegend, MethodNote, InventoryPage, ItemDetail) — Refs: AC-001, AC-002, AC-004, AC-005, US-001, FR-001, FR-002, FR-003, FR-007, NFR-002 — Depends: T001, T002, T005, T007
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T005, T007, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar na web a explicação do cabeçalho, a legenda recolhível com contagens, o método explicado no detalhe lateral e os vazios por motivo em web/src/modules/inventory/ (InventoryIntro, StatusLegend, MethodNote, InventoryPage, ItemDetail).
  - [x] **VERIFY**: `bun test web/tests/modules/inventory.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, com a legenda fechada e aberta, o detalhe lateral, o filtro vazio e o sistema não suportado; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-2/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-001","AC-002","AC-004","AC-005","FR-001","FR-002","FR-003","FR-007","NFR-002"],"files":["web/src/modules/inventory/InventoryIntro.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/MethodNote.tsx","web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/ItemDetail.tsx","web/src/modules/inventory/model.ts","web/tests/modules/inventory.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0},{"run":"TMPDIR=/home/luizeof/.cache/setupvibe-test-tmp bun run validate","exit":0}]} -->

- [x] T009 [CODE] [US-001] Implementar na TUI a linha de explicação, a legenda na tecla e, o método explicado no detalhe e os vazios por motivo em shared/tui/screens.ts, com os manuais da tecla nova — Refs: AC-003, AC-004, US-001, FR-001, FR-002, FR-003, FR-007, NFR-001, NFR-003 — Depends: T003, T004, T007
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T003, T004, T007, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar na TUI a linha de explicação, a legenda na tecla e, o método explicado no detalhe e os vazios por motivo em shared/tui/screens.ts, com os manuais da tecla nova.
  - [x] **VERIFY**: `bun test shared/tests/tui-inventory-guide.test.ts && bun run docs:coverage` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia (negrito, cor por token, quebra de texto) e os títulos dentro da borda da TUI em 80 × 24 e 100 × 30, com a legenda ligada e desligada e o filtro vazio; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-2/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-003","AC-004","FR-001","FR-002","FR-003","FR-007","NFR-001","NFR-003"],"files":["shared/tui/screens.ts","shared/tests/tui-inventory-guide.test.ts","shared/tests/tui-states.test.ts","linux/docs/tui.md","linux/docs/en/tui.md","docs/user/04-a-tui.md"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 2 — Etapa 3: botões na linha e em lote (US-002)

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-006, US-002, FR-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-004, FR-006) e nível de teste, no início da etapa 3.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-007, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-004, NFR-002) e nível de teste, no início da etapa 3.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-008, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-004, NFR-002) e nível de teste, no início da etapa 3.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T013 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-009, US-002, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-004, NFR-001, NFR-003) e nível de teste, no início da etapa 3.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.

- [x] T014 [CODE] [US-002] Listar os itens no DataGrid com coluna ID e a nova coluna de ações na web: botão da ação permitida e Ver detalhes por linha, fora do link da linha, em web/src/modules/inventory/RowActions.tsx e InventoryGrid.tsx — Refs: AC-006, AC-008, US-002, FR-004, FR-006 — Depends: T010, T011, T012, T008
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T010, T011, T012, T008, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Listar os itens no DataGrid com coluna ID e a nova coluna de ações na web: botão da ação permitida e Ver detalhes por linha, fora do link da linha, em web/src/modules/inventory/RowActions.tsx e InventoryGrid.tsx.
  - [x] **VERIFY**: `bun test web/tests/modules/inventory.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, com linhas de cada status, foco num botão da linha e hover; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-3/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-006","AC-008","FR-004","FR-006"],"files":["web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/src/modules/inventory/model.ts","web/tests/modules/inventory.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0}]} -->

- [x] T015 [CODE] [US-002] Implementar a barra de lote com Marcar visíveis, contagem por ação, motivo do botão desabilitado e Limpar seleção em web/src/modules/inventory/SelectionBar.tsx, ligada ao diálogo de operação — Refs: AC-007, AC-008, US-002, FR-004, NFR-002 — Depends: T011, T012, T014
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T011, T012, T014, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar a barra de lote com Marcar visíveis, contagem por ação, motivo do botão desabilitado e Limpar seleção em web/src/modules/inventory/SelectionBar.tsx, ligada ao diálogo de operação.
  - [x] **VERIFY**: `bun test web/tests/modules/inventory.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, sem marcados, com marcados de status mistos e com o diálogo de operação aberto; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-3/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-007","AC-008","FR-004","NFR-002"],"files":["web/src/modules/inventory/SelectionBar.tsx","web/src/modules/inventory/InventoryPage.tsx","web/tests/modules/operation.test.tsx","web/e2e/modules.e2e.ts"],"commands":[{"run":"bun test web/tests/modules","exit":0}]} -->

- [x] T016 [CODE] [US-002] Escrever a regra única de ações por status (`actionsFor`) em shared/tui/model.ts e mostrar na TUI só os botões das ações permitidas, o botão Detalhes e os botões clicáveis Marcar visíveis e Filtro em shared/tui/screens.ts, com os manuais — Refs: AC-009, US-002, FR-004, NFR-001, NFR-003 — Depends: T013, T009
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T013, T009, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever `actionsFor` em shared/tui/model.ts e mostrar na TUI só os botões das ações permitidas e os botões clicáveis Marcar visíveis e Filtro em shared/tui/screens.ts, com os manuais. O botão "Enter Detalhes" passou para o AC-014 (etapa 4), onde Enter abre o detalhe; aqui ele não teria ação.
  - [x] **VERIFY**: `bun test shared/tests/tui-inventory-guide.test.ts && bun run docs:coverage` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia (negrito, cor por token, quebra de texto) e os títulos dentro da borda da TUI em 80 × 24 e 100 × 30, com item instalado, desatualizado e disponível selecionados; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0042/etapa-3/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-009","FR-004","NFR-001","NFR-003"],"files":["shared/tui/model.ts","shared/tui/screens.ts","shared/tui/i18n.ts","web/src/i18n/messages.gen.json","shared/tests/tui-inventory-guide.test.ts","linux/docs/tui.md","docs/user/04-a-tui.md"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 3 — Etapa 4: tela do item (US-003)

- [x] T017 [P] [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em web/tests/modules/inventory-item.test.tsx — Refs: AC-010, US-003, FR-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-003, FR-003, FR-005) e nível de teste, no início da etapa 4.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory-item.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-010","US-003","FR-003","FR-005"],"files":["web/tests/modules/inventory-item.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory-item.test.tsx","exit":0}]} -->

- [x] T018 [P] [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em web/tests/modules/inventory-item.test.tsx — Refs: AC-011, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-003, FR-005, NFR-002) e nível de teste, no início da etapa 4.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory-item.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-011","US-003","FR-005","NFR-002"],"files":["web/tests/modules/inventory-item.test.tsx","web/tests/harness.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory-item.test.tsx","exit":0}]} -->

- [x] T019 [P] [TEST] [TDD] [US-003] Derivar do AC-012 um caso `bun test` falhando em web/tests/modules/inventory-item.test.tsx — Refs: AC-012, US-003, FR-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-003, FR-005, FR-007) e nível de teste, no início da etapa 4.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory-item.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-012","US-003","FR-005","FR-007"],"files":["web/tests/modules/inventory-item.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory-item.test.tsx","exit":0}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Derivar do AC-013 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-013, US-003, FR-005, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-003, FR-005, FR-006) e nível de teste, no início da etapa 4.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-013","US-003","FR-005","FR-006"],"files":["web/tests/modules/inventory.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0}]} -->

- [x] T021 [P] [TEST] [TDD] [US-003] Derivar do AC-014 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-014, US-003, FR-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-003, FR-003, FR-005, NFR-001, NFR-003) e nível de teste, no início da etapa 4.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-014","US-003","FR-003","FR-005","NFR-001","NFR-003"],"files":["shared/tests/tui-inventory-guide.test.ts"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0}]} -->

- [x] T022 [CODE] [US-003] Consultar um item com acesso ao detalhe na rota /inventory/:id, com trilha, cabeçalho, explicação, versões, método, site, ações e o estado de item ausente na tela do item em web/src/modules/inventory/ItemPage.tsx e web/src/app/App.tsx — Refs: AC-010, AC-012, US-003, FR-003, FR-005, FR-007 — Depends: T017, T019, T015
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T017, T019, T015, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Consultar um item com acesso ao detalhe na rota /inventory/:id, com trilha, cabeçalho, explicação, versões, método, site, ações e o estado de item ausente (com `PageHeader` + `EmptyNote`) na tela do item em web/src/modules/inventory/ItemPage.tsx, categoryIcon.tsx e web/src/app/App.tsx.
  - [x] **VERIFY**: `bun test web/tests/modules/inventory-item.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, com item desatualizado, disponível e não encontrado (0 overflow horizontal); resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-4/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17 (DEC-008); `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-010","AC-012","FR-003","FR-005","FR-007"],"files":["web/src/modules/inventory/ItemPage.tsx","web/src/modules/inventory/categoryIcon.tsx","web/src/app/App.tsx","shared/tui/i18n.ts","web/src/i18n/messages.gen.json","web/tests/modules/inventory-item.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory-item.test.tsx","exit":0}]} -->

- [x] T023 [CODE] [US-003] Pedir a pedido o plano em dry-run e listar os passos, o comando sem prévia ou o erro em web/src/modules/inventory/ItemPlan.tsx — Refs: AC-011, US-003, FR-005, NFR-002 — Depends: T018, T022
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T018, T022, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Pedir a pedido o plano em dry-run e listar os passos, o comando sem prévia ou o erro em web/src/modules/inventory/ItemPlan.tsx.
  - [x] **VERIFY**: `bun test web/tests/modules/inventory-item.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, com o plano ocioso e com passos listados; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-4/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-011","FR-005","NFR-002"],"files":["web/src/modules/inventory/ItemPlan.tsx","web/tests/modules/inventory-item.test.tsx","web/tests/harness.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory-item.test.tsx","exit":0}]} -->

- [x] T024 [CODE] [US-003] Ligar o detalhe lateral à tela do item com o link Abrir tela do item e o botão Ver detalhes da linha em web/src/modules/inventory/ItemDetail.tsx e RowActions.tsx — Refs: AC-013, US-003, FR-005, FR-006 — Depends: T020, T022
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T020, T022, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ligar o detalhe lateral à tela do item com o link Abrir tela do item e o botão Ver detalhes da linha em web/src/modules/inventory/ItemDetail.tsx, RowActions.tsx e InventoryGrid.tsx.
  - [x] **VERIFY**: `bun test web/tests/modules/inventory.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, com o detalhe lateral aberto e o link `Abrir tela do item →`; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-4/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-013","FR-005","FR-006"],"files":["web/src/modules/inventory/ItemDetail.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/tests/modules/inventory.test.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0}]} -->

- [x] T025 [CODE] [US-003] Abrir na TUI o detalhe do item com Enter, ocupando a área da lista, e voltar com Esc em shared/tui/screens.ts, com os manuais — Refs: AC-014, US-003, FR-003, FR-005, NFR-001, NFR-003 — Depends: T021, T016
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T021, T016, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Abrir na TUI o detalhe do item com Enter, ocupando a área da lista (exibindo `Site` e `Outra cópia` separadamente quando presentes), e voltar com Esc/Backspace em shared/tui/screens.ts, com os manuais das edições do escopo.
  - [x] **VERIFY**: `bun test shared/tests/tui-inventory-guide.test.ts && bun run docs:coverage` com saída 0.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding, tipografia (negrito e peso do texto), cor por token, quebra de texto e títulos dentro da borda da TUI em 80 × 24, 100 × 30, 130 × 40 e 200 × 60, com o detalhe aberto, com plano e no retorno à lista; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-4/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17 (DEC-008); `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-014","FR-003","FR-005","NFR-001","NFR-003"],"files":["shared/tui/screens.ts","shared/tui/i18n.ts","shared/tests/tui-inventory-guide.test.ts","linux/docs/tui.md","linux/docs/en/tui.md","docs/user/04-a-tui.md"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase de interface

- [x] T026 [DOC] Criar o ViewSpec viewspec/0018-web-inventory-item/VIEWSPEC.md, atualizar viewspec/0006-web-inventory/VIEWSPEC.md e a seção do inventário em INTERFACE.md — Refs: US-001, US-002, US-003, FR-004, FR-005 — Depends: T022, T024
  - [x] **PREP**: Confirmar o RED das tarefas T022, T024, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar `viewspec/0018-web-inventory-item/VIEWSPEC.md`, atualizar `viewspec/0006-web-inventory/VIEWSPEC.md` e redigir o texto pronto da seção do inventário de `INTERFACE.md` em `INTERFACE.md` para integração pelo orquestrador (sem editar `INTERFACE.md`, em uso paralelo pelo lote 0041).
  - [x] **VERIFY**: `npx markdownlint-cli2 viewspec/0018-web-inventory-item/VIEWSPEC.md viewspec/0006-web-inventory/VIEWSPEC.md INTERFACE.md` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T026","refs":["US-001","US-002","US-003","FR-004","FR-005"],"files":["viewspec/0018-web-inventory-item/VIEWSPEC.md","viewspec/0006-web-inventory/VIEWSPEC.md","INTERFACE.md"],"commands":[{"run":"npx markdownlint-cli2 viewspec/0018-web-inventory-item/VIEWSPEC.md viewspec/0006-web-inventory/VIEWSPEC.md INTERFACE.md","exit":0}]} -->

- [x] T027 [DOC] Atualizar a seção da tela Inventário nos manuais das edições, em pt-BR e inglês (linux/docs/tui.md, platforms/*/docs/tui.md, docs/user/04-a-tui.md e a versão em inglês), com a explicação, a legenda, os botões e a tela do item — Refs: US-001, US-002, US-003, NFR-001 — Depends: T025
  - [x] **PREP**: Confirmar o RED das tarefas T025, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar a seção da tela Inventário nos manuais das edições permitidas pelo lote, em pt-BR e inglês (`linux/docs/tui.md`, `linux/docs/en/tui.md`, `platforms/macos/docs/tui.md`, `platforms/macos/docs/en/tui.md`, `platforms/windows/docs/tui.md`, `platforms/windows/docs/en/tui.md`, `docs/user/04-a-tui.md`; `platforms/wsl` não tem módulo Inventário; `server/docs`, `omarchy/docs` e `remote/docs` ficam fora da lista fechada do lote e foram sinalizados no relatório).
  - [x] **VERIFY**: `bun run docs:coverage` (100% em todas as edições e idiomas) e `npx markdownlint-cli2` nos 7 arquivos com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve manuais, sem mudar tela renderizada.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T027","refs":["US-001","US-002","US-003","NFR-001"],"files":["linux/docs/tui.md","linux/docs/en/tui.md","platforms/macos/docs/tui.md","platforms/macos/docs/en/tui.md","platforms/windows/docs/tui.md","platforms/windows/docs/en/tui.md","docs/user/04-a-tui.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"npx markdownlint-cli2 linux/docs/tui.md linux/docs/en/tui.md platforms/macos/docs/tui.md platforms/macos/docs/en/tui.md platforms/windows/docs/tui.md platforms/windows/docs/en/tui.md docs/user/04-a-tui.md","exit":0}]} -->

#### Fase final — Etapa 5: acabamento e qualidade

- [x] T028 [P] [TEST] [TDD] Derivar do AC-016 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-016, NFR-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, NFR-002, FR-006) e nível de teste, no início da etapa 5.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: SPEC-0042 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo e validar acessibilidade dos botões, separação do link da linha, `motion-safe:` em todas as transições de `web/src/modules/inventory/*.tsx` e ausência de URL externa, além de `shared/tests/web-build.test.ts` (< 400 KB gzip).
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-016","NFR-002","FR-006"],"files":["web/tests/modules/inventory.test.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/CategoryList.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx shared/tests/web-build.test.ts","exit":0}]} -->

- [x] T029 [P] [TEST] [TDD] Derivar do AC-017 um caso `bun test` falhando em shared/tests/tui-inventory-guide.test.ts — Refs: AC-017, NFR-003, FR-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, NFR-003, FR-002, FR-005) e nível de teste, no início da etapa 5.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-guide.test.ts` o caso com o marcador `SPECSFY: SPEC-0042 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da geração dos quadros e observar RED por ausência de `inventory-80x24.txt` e `inventory-100x30.txt`, corte do título da legenda e sobreposição dos botões no detalhe em 80 × 24.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-017","NFR-003","FR-002","FR-005"],"files":["shared/tests/tui-inventory-guide.test.ts"],"commands":[{"run":"bun test shared/tests/tui-inventory-guide.test.ts","exit":0}]} -->

- [x] T030 [TEST] Fazer o acabamento Hallmark nas duas rotas, gravar os quadros shared/tests/tui-frames/inventory-*.txt, levar a tela do item à jornada web/e2e/modules.e2e.ts e executar regressão, sloplint e capturas — Refs: AC-016, AC-017, US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T026, T027, T028, T029
  - [x] **PREP**: Confirmar o RED das tarefas T026, T027, T028, T029, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Concluído no Lote B: quadros `shared/tests/tui-frames/inventory-80x24.txt` e `inventory-100x30.txt` gravados, tela do item na jornada `web/e2e/modules.e2e.ts` (24/0), regressão e capturas em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-5/`. Imagens `docs/images/tui/` regravadas pelo orquestrador na v2.0.0-dev.62. Sweep da Hallmark no Lote C: sloplint `--genre modern-minimal --scope app --render` nas rotas `/inventory`, `/inventory/jq`, `/inventory/nao-existe` e `/inventory?item=jq`; primeira rodada com 0 FAIL, 2 REFLEX (39b, botões de ordenação de 21 px; 26b, sem `:active` nem `:disabled`) e 2 WARN (F18); correções: botões de ordenação com 32 px no cabeçalho de 40 px, `:active` na legenda, nas categorias, na ordenação e na linha com link, `:disabled` nas caixas de marcar; F18 respondido (`data-slot="button"` é atributo do shadcn/ui). Finish review por subagente em contexto novo, duas passagens: a primeira pediu `recapture` (a captura do filtro vazio mostrava a lista cheia, porque `?q=` não existe) e deixou 8 achados provisórios; a segunda respondeu `fix` com 8 achados; ajustes na DEC-009, respostas na DEC-010. Carimbo nas linhas 16 a 19 de `web/src/styles/app.css` e entrada em `.hallmark/log.json`; ViewSpecs 0006 e 0018, `INTERFACE.md` e `DESIGNSYSTEM.MD` (1.3.0) atualizados.
  - [x] **VERIFY**: `bun run typecheck` (exit 0), `bun run docs:coverage` (100%), `SV_E2E_PORT=7642 bun run web/e2e/run.ts modules` (24/0), `bun test web/tests/modules shared/tests` (1130 pass, 9 skip, 1 fail externa em `screenshots-fresh.test.ts` por `docs/images/tui/` fora do lote), `bun run validate` (1222 pass, 9 skip, mesma única falha em `docs/images/tui/`). Resultado final em 2026-12-07 (Lote C): sloplint nas quatro rotas 0 FAIL, 0 REFLEX, 0 WARN, 2 ANSWERED (F18) com `app.css` no conjunto; `bun test web/tests` 143 pass, 0 fail; `bun run typecheck` limpo; `SV_E2E_PORT=7641 bun run web/e2e/run.ts modules` 24 pass, 0 fail (o passo do AC-002 da 0034 passou a procurar "Para instalar" só no grupo de filtros, porque o select do celular tem as mesmas palavras); `first-run` 12 pass, 0 fail; `bun run docs:coverage` 100%; `bun run validate` 1224 pass, 9 skip, 0 fail, bundle de 208,6 KB com gzip.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 e 390 × 844, claro e escuro, em `/inventory` (legenda, lote, filtro vazio) e `/inventory/<id>` (detalhe e plano), mais a TUI em 80 × 24, 100 × 30, 130 × 40 e 200 × 60; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/etapa-5/`. No sweep: 48 capturas em 1366 × 768, 1920 × 1080 e 390 × 844 com toque, claro e escuro, em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0042/hallmark/` (`render-final/` com os renders do sloplint): sem rolagem lateral, tabela sem transbordo e sem célula cortada; no celular, legenda fechada, filtros de status logo abaixo das categorias, botões da linha e caixas de marcar com 44 px e borda reta; com o detalhe aberto em 1366, Status, Instalada e Fixada visíveis; na tela do item, a linha de categoria, id e status acima das ações.
  - [x] **EVIDENCE**: Comandos, contagens do sloplint, resultado do finish review e capturas registrados nas seções 10 a 13 e no relatório do Lote C.
  - [x] **IMPROVE**: A frase do vazio com categoria fica para o orquestrador (DEC-010); `PROJECT.md` revisado na etapa: sem impacto material porque as capacidades do inventário não mudam, só a explicação, os botões e a tela do item.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-016","AC-017","US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003"],"files":["web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/ItemDetail.tsx","web/src/modules/inventory/ItemPage.tsx","web/src/components/data/DataGrid.tsx","web/src/components/shell/PageHeader.tsx","web/src/components/state/RegionState.tsx","web/src/styles/app.css","web/e2e/modules.e2e.ts","shared/tests/tui-frames/inventory-80x24.txt","shared/tests/tui-frames/inventory-100x30.txt",".hallmark/log.json"],"commands":[{"run":"bun test web/tests","exit":0},{"run":"bun run typecheck","exit":0},{"run":"SV_E2E_PORT=7641 bun run web/e2e/run.ts modules","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Etapa 2: T001 a T006 (RED) → T007 → T008 e T009 (arquivos distintos).
- Etapa 3: T010 a T013 (RED) → T014 → T015; T016 em paralelo com T014 e
  T015.
- Etapa 4: T017 a T021 (RED) → T022 → T023 e T024; T025 em paralelo com a
  web.
- Etapa 5: T028 e T029 (RED) → T026 e T027 → T030.
- Caminho crítico: T007 → T008 → T014 → T015 → T022 → T024 → T026 → T030.
- Estratégia de MVP: a etapa 2 (US-001) já resolve "deixar mais fácil" e
  "explicar mais"; as etapas 3 e 4 entregam os botões e as telas; a etapa 5
  fecha o acabamento. Cada etapa sai numa release pequena, com commit do
  orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0041, em andamento por outro subagente, dona de
  `web/src/i18n/web-messages.ts`, `web/src/styles/**`, `package.json` e
  `bun.lock`: esta spec não toca nesses arquivos; texto só da web vai para
  `web/src/modules/inventory/messages.ts`.
- `scripts/build-web.ts` exporta as chaves novas de `shared/tui/i18n.ts`
  para `messages.gen.json` no build da web.

#### Riscos

- Botões dentro da linha disputarem o clique com o link da linha → os botões
  ficam fora do link e param a propagação (AC-006, AC-016).
- Pedir o plano ao abrir a tela encheria a auditoria de `operation_planned`
  → o plano é pedido só pelo botão (AC-011, DEC-002).
- A coluna de ações estreitar a tabela no celular → só o botão principal e o
  ícone de detalhes abaixo de 60rem (seção 10).
- Esc da TUI ir para a Home em vez de fechar o detalhe → a tela consome o Esc
  enquanto o detalhe está aberto (AC-014).
- Texto longo das frases da legenda cortar na TUI de 80 colunas → frases de
  até 60 caracteres e conferência nos quatro tamanhos (AC-017).

#### Suposições

- As frases por método valem para todos os sistemas da edição; onde o método
  varia por sistema (`native` é apt no Debian e pacman no Arch), a frase cita
  o gerenciador de pacotes do sistema sem fixar um só.

### 17. Decisões

- **DEC-001**: RED por etapa — cada etapa escreve e observa o RED das suas AC
  e termina verde, porque o Luiz pediu commit por commit e releases pequenas,
  e `bun run validate` precisa sair verde em cada uma; o Plan Gate passa
  quando o RED da última etapa for observado, com o histórico de cada etapa
  na seção 11.
- **DEC-002**: "O que a instalação faz" usa o plano em dry-run que a API já
  oferece, pedido só pelo botão — sem rota nova no servidor e sem plano
  automático na auditoria; sem prévia, mostra o `argv` em vez de inventar
  passos.
- **DEC-003**: Legenda na TUI pela tecla `e` (explicar), no painel de
  detalhe — `?` é a ajuda global e o painel de detalhe já troca de
  identidade por estado (`TUI.md`).
- **DEC-004**: "Abrir site" na TUI mostra o endereço completo no detalhe, em
  `accentSecondary`, sem abrir navegador — a TUI roda também em servidor sem
  interface gráfica e não abre processo fora dos commands registrados; é a
  forma da TUI para a mesma informação, não uma ação ausente.
- **DEC-005**: A web não mostra `versionPolicy` porque a API não devolve o
  campo e esta spec não muda o servidor; a TUI segue mostrando, como hoje.
- **DEC-006**: Os botões da linha da web ficam neutros (outline) e só a
  barra de lote e o diálogo usam a cor de destaque e a de perigo — numa lista
  longa, um botão colorido por linha competia com os status; o botão
  "Enter Detalhes" da TUI é verificado no AC-014, junto da tecla Enter que
  abre o detalhe, para não aparecer sem ação na etapa 3 (registrado em
  2026-12-07).
- **DEC-007**: Os quadros de referência da TUI do Inventário ficam em
  `shared/tests/tui-frames/inventory-80x24.txt` e
  `shared/tests/tui-frames/inventory-100x30.txt`, gerados e conferidos por
  `shared/tests/tui-inventory-guide.test.ts` (mesmo padrão de
  `tui-docker.test.ts` e `tui-virtual.test.ts`, com
  `SETUPVIBE_UPDATE_INVENTORY_FRAMES=1` e `otherManagerPath` mockado para
  determinismo entre máquinas). Os 12 arquivos `linux/tui-update-*.txt`
  encontrados sem rastreio eram capturas temporárias de revisão visual de uma
  sessão interrompida e foram removidos (registrado em 2026-12-07).
- **DEC-008**: O estado "item não encontrado" de `/inventory/:id` renderiza
  `PageHeader` ("Inventário") acima de `EmptyNote`, preservando um único `h1`
  em toda rota autenticada (`DESIGNSYSTEM.MD` e `web/e2e/harness.ts`); na TUI
  em 80 colunas, o painel de detalhe usa separador curto e coluna de fatos de
  31 colunas e oculta os botões `Marcar visíveis` e `Filtro` enquanto a legenda
  (`e`) está aberta, evitando corte do título da legenda e sobreposição entre
  `Enter Detalhes` e `Site` (registrado em 2026-12-07).
- **DEC-009**: Ajustes do sweep da Hallmark (T030), só de apresentação na web: os botões da linha seguem a largura da coluna da tabela por container query (`@container` na coluna, "Ver detalhes" vira ícone abaixo de 42rem de coluna), têm uma largura mínima comum e 44 px com ponteiro grosso; a célula da caixa de marcar é o alvo inteiro; com o detalhe lateral aberto, as categorias viram select abaixo de 96rem e a coluna Nome sai (o painel abre com o nome e o id diz quase o mesmo); no celular, as células ficam com 6 px de margem, os filtros de status viram select logo abaixo do de categorias e a legenda começa fechada até a pessoa escolher, como a legenda da TUI, que abre pela tecla `e`; o detalhe lateral e a tela do item mostram o selo do status uma vez só; na tela do item, a linha de categoria, id e status passa para `meta` do `PageHeader`, acima das ações; a nota do vazio ocupa a largura da tabela (registrado em 2026-12-07).
- **DEC-010**: Respostas do finish review: a frase do vazio com categoria ("Nenhum item instalado ainda." com DevOps em 3/5) vem de `empty.<filtro>` em `shared/tui/i18n.ts`, texto comum com a TUI, e fica para o orquestrador decidir com paridade; o id na trilha e na linha do título ficam porque o AC-010 pede os dois; nomes como "Jq" e descrições "jq em português" vêm da fixture `web/tests/modules/fixtures.ts`, não do catálogo; a assinatura do carimbo (o pulso) pertence ao painel e não é devida pelo Inventário (registrado em 2026-12-07).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornada `modules`) ao fim de cada etapa.
- [x] Sloplint da Hallmark com 0 FAIL em `/inventory` e `/inventory/<id>`.
- [x] Manuais das edições, `INTERFACE.md` e os ViewSpecs do inventário atualizados.
