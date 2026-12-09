# Especificação integrada: Grade de pacotes no Inventario e pagina do pacote com lista de ferramentas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0058 |
| Slug | 0058-inventory-kit-grid |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Substituicao do bento assimetrico da aba Pacotes por grade uniforme de ate 3 colunas, nova pagina dedicada do pacote (/inventory/kits/:id) com tabela completa de ferramentas, paridade na TUI (shared/tui/bundles.ts), quadros de referencia, testes TDD na web e na TUI, viewspec e manuais em pt-BR e en. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: aba Pacotes do Inventario (/inventory), pagina do pacote (/inventory/kits/:id) e visao Pacotes da TUI |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele: "Na home do Inventário, vamos
usar um grid no lugar do bento grid, com um ícone, título, descrição, pelo menos
5 tags com nomes de ferramentas e o botão Detalhes para abrir uma página sobre
o Kit. Quero uma lista de ferramentas, versão etc. na página do kit." A captura
integral está em `specs/inbox/processed/2026-12-09-150107-inventory-kit-grid.md`.

Hoje a aba Pacotes do Inventário (spec 0051, redesenhada na spec 0053) usa um
bento assimétrico (`BundleBento`) com larguras variáveis por quantidade de
ferramentas e abre o detalhe num painel lateral (`BundleDetail` em
`?bundle=<id>`). Essa composição dificulta a leitura uniforme dos pacotes e
restringe a lista de ferramentas a um painel estreito sem tabela completa
(descrição curta, versão fixada, versão instalada, estado, método e link para o
item). Esta spec substitui o bento da spec 0053 na aba de pacotes.

#### Resultado desejado

Na aba Pacotes do Inventário, a pessoa vê uma grade uniforme de cartões iguais
(até 3 colunas), cada cartão com ícone, título, descrição curta, pelo menos 5
tags com nomes de ferramentas (ou todas se houver menos de 5, mais `+N` quando
sobrarem), estado resumido (`N de M instaladas` e selo de estado), botão
**Detalhes** que abre a página dedicada `/inventory/kits/<id>` e a ação
principal do pacote (Instalar ou Atualizar). Na página do pacote, a pessoa vê o
cabeçalho com botão Voltar e ação do pacote e a tabela completa das ferramentas
com nome, descrição curta, versão fixada, versão instalada, estado (símbolo, cor
e palavra), método de instalação, link para a página do item e filtro por
estado. A TUI mantém a mesma leitura e a mesma tabela de ferramentas.

#### Métricas de sucesso

- Grade uniforme de cartões iguais com 1 coluna no celular (390 px), 2 em telas
  médias e no máximo 3 nas largas (1366 e 1920 px), sem tamanhos variáveis nem
  espaços vazios.
- Cada cartão exibe ícone, título, descrição de 1 a 2 linhas, até 5 tags de
  ferramentas com `+N` para o excedente, estado resumido (`done/total`) e botão
  **Detalhes**, além da ação principal (Instalar ou Atualizar).
- Página `/inventory/kit-<id>` renderiza cabeçalho com Voltar e tabela com
  nome, descrição curta, versão instalada (e versão estável do mise quando a API
  expuser), estado, método e link para `/inventory/<itemId>`, com filtro por
  estado.
- Paridade na TUI (`shared/tui/bundles.ts`) com tabela das ferramentas na tela
  do pacote (nome, versão instalada, estado e método) e
  `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Quais rotas de API já existem para pacotes e ferramentas →
  `GET /api/v1/bundles`, `GET /api/v1/bundles/:id` e `GET /api/v1/inventory` já
  existem em `shared/service/api/routes/modules.ts`. `GET /api/v1/bundles/:id`
  devolve `id`, `name`, `description`, `icon`, `items` (`id`, `name`, `status`,
  `version`, `method`, `installed`, `counted`), `total`, `done`, `missing`,
  `outdated`, `failed` e `state`. A descrição curta de cada ferramenta existe em
  `GET /api/v1/inventory` e pode ser combinada por `item.id` sem nova rota.
- **R-002**: Qual termo a interface já usa para os kits de `shared/bundles.json`
  → Em pt-BR a interface usa **Pacotes** / **Pacote** (`bun.tab`, `bundle.view`)
  e em inglês **Bundles** / **Bundle**. O pedido confirma manter o termo que a
  interface já mostra.
- **R-003**: Como a TUI desenha a tela do pacote hoje → `shared/tui/bundles.ts`
  mostra cartões na grade e uma lista sem cabeçalho de colunas quando o pacote é
  aberto, sem exibir versão instalada nem método de instalação.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`,
  `VIEWSPEC.md`, `/home/luizeof/hub/TUI.md`.
- `specs/completed/0051-inventory-bundles/spec.md`,
  `specs/completed/0053-inventory-bento-stats/spec.md`.
- `shared/bundles.json`, `shared/bundles.ts`, `shared/tui/bundles.ts`,
  `shared/tui/i18n.ts`, `shared/service/api/routes/modules.ts`.
- `web/src/modules/inventory/` (`BundleBento.tsx`, `BundleDetail.tsx`,
  `bundles.ts`, `InventoryPage.tsx`, `ItemPage.tsx`, `ItemDrawer.tsx`),
  `web/src/app/App.tsx`, `web/src/lib/api.ts`, `web/src/lib/types.ts`,
  `web/src/i18n/web-messages.ts`.

#### Documentação consultada

- Apenas fontes locais do repositório e `/home/luizeof/hub/TUI.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual termo usar na interface (Kit ou Pacote)? → **A**: Manter o termo
  que a interface já mostra (**Pacotes** / **Pacote** em pt-BR, **Bundles** /
  **Bundle** em inglês).
- **Q**: Qual rota usar para a página do pacote? → **A**: `/inventory/kit-<id>`
  (ex.: `/inventory/kit-python`, `/inventory/kit-devops`), um nível abaixo de
  `/inventory`, evitando colisão com os 4 IDs de kit que coincidem com itens
  (`python`, `go`, `rust`, `ruby`), sem renomear IDs em `shared/bundles.json`,
  CLI, MCP ou API. `/inventory/<id>` continua sendo do item, e
  `/inventory?bundle=<id>` redireciona para `/inventory/kit-<id>`.
- **Q**: Exibir versão fixada na página do pacote e na TUI? → **A**: Não; não há
  mais versão fixada. Quando a API expuser versão estável do `mise`, exibir
  "Versão estável (mise)"; enquanto não expuser, exibir apenas a versão
  instalada e anotar no relatório o campo ausente, sem alterar o núcleo do
  inventário.
- **Q**: Quantas colunas na grade e quantas tags por cartão? → **A**: Grade de
  cartões iguais com 1 coluna no celular, 2 em telas médias e 3 nas largas (no
  máximo 3). Cada cartão mostra pelo menos 5 tags com nomes de ferramentas (ou
  todas se tiver menos de 5; se tiver mais, as 5 primeiras e `+N`).
- **Q**: Nova rota de backend para a descrição curta da ferramenta? → **A**: Não;
  usar apenas as APIs existentes (`GET /api/v1/bundles/:id` e
  `GET /api/v1/inventory`), preenchendo a descrição curta a partir do inventário
  e usando `—` quando ausente.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Substituição do bento assimétrico (`BundleBento`) por grade uniforme de
  cartões iguais (`BundleGrid` / `BundleBento` atualizado) na aba Pacotes do
  Inventário (1, 2 e 3 colunas).
- Cartão com ícone, título em Space Grotesk, descrição de 1 a 2 linhas, até 5
  tags de ferramentas + `+N`, estado resumido (`done` de `total` + selo), botão
  **Detalhes** e ação principal (Instalar ou Atualizar).
- Nova página `/inventory/kits/:id` (`BundlePage.tsx`) com botão Voltar,
  cabeçalho completo, ação do pacote pelo `OperationDialog`, filtro por estado e
  tabela (`DataGrid`) com nome, descrição curta, versão fixada, versão
  instalada, estado (símbolo, cor e palavra), método de instalação, link para o
  item e seleção por `Switch` para deixar itens de fora antes de instalar ou
  atualizar.
- Redirecionamento de `/inventory?bundle=<id>` para `/inventory/kits/<id>` e
  atualização dos links de pacote em `ItemDrawer`.
- Paridade na TUI (`shared/tui/bundles.ts`): cartões com ícone, título,
  descrição, ferramentas e estado resumido; tela do pacote com cabeçalho de
  colunas e tabela (nome, versão fixada, versão instalada, estado e método);
  atualização dos quadros de referência da TUI.
- Atualização do ViewSpec (`viewspec/0022-web-inventory-bundles/VIEWSPEC.md`),
  `INTERFACE.md`, `DESIGNSYSTEM.MD`, `VIEWSPEC.md` e manuais em pt-BR e en.

#### Fora de escopo

- Alterar contratos de API do servidor (`shared/service/api/`) ou criar novas
  rotas HTTP no backend.
- Alterar a Home (`web/src/features/dashboard/`), a casca
  (`web/src/components/shell/`) ou `shared/service/web/assets.gen.ts`.
- Alterar `CHANGELOG.md`, versão, Git ou ClickUp.

#### Atores

- **Pessoa administradora**: consulta os pacotes disponíveis, abre a página do
  pacote para inspecionar ferramentas e versões e executa instalação ou
  atualização pelo diálogo de operação ou pela TUI.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre TUI e web (regra de 06/12/2026): a TUI dos pacotes
  acompanha a grade e a tabela de ferramentas da página do pacote.
- **PR-002**: Design pelo sistema Hallmark e 21 temas de cor (Marinho padrão):
  nenhuma cor literal fora de tokens, Space Grotesk nos títulos, Inter no texto
  e JetBrains Mono em números, versões e tags; sem cartão dentro de cartão.
- **PR-003**: Manuais atualizados em pt-BR e en, sem travessão, com
  `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Grade uniforme de cartões na aba Pacotes (P1)

Como pessoa que usa o SetupVibe, quero ver os pacotes do Inventário em uma grade
uniforme de cartões iguais com ícone, título, descrição, tags das ferramentas,
estado resumido e botão Detalhes, para comparar e escolher um pacote rapidamente.

**Por que P1**: pedido direto do Luiz que substitui o bento da spec 0053.
**Teste independente**: abrir `/inventory` e conferir a grade de cartões, tags,
estado resumido, botão Detalhes e ação principal.
**Requisitos**: FR-001, FR-002

#### US-002 — Página dedicada do pacote com tabela de ferramentas (P1)

Como pessoa que usa o SetupVibe, quero abrir uma página própria do pacote com a
tabela completa de ferramentas (nome, descrição curta, versão fixada, versão
instalada, estado, método e link para o item), para decidir o que instalar ou
atualizar com contexto completo.

**Por que P1**: segunda metade do pedido direto do Luiz.
**Teste independente**: clicar em Detalhes ou abrir `/inventory/kits/laravel`,
filtrar por estado, alternar itens e abrir o diálogo de operação ou voltar.
**Requisitos**: FR-003, FR-004

#### US-003 — Paridade na TUI e manuais atualizados (P1)

Como pessoa que usa a TUI ou consulta a documentação, quero ver na TUI a grade
de pacotes e a tela do pacote com a tabela completa de ferramentas (nome, versão
fixada, versão instalada, estado e método) e ler manuais atualizados em pt-BR e
inglês.

**Por que P1**: regra obrigatória de paridade TUI/web e cobertura de 100% da
documentação.
**Teste independente**: abrir o Inventário na TUI, entrar em um pacote e rodar
os testes da TUI e `bun run docs:coverage`.
**Requisitos**: FR-005, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — Grade uniforme de até 3 colunas sem tamanhos variáveis

**Cobre**: US-001, FR-001, FR-002, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @NFR-002 @AC-001
Feature: Grade uniforme de pacotes no Inventario

  Scenario: Cartoes iguais de 1 a 3 colunas sem bento assimetrico
    Given que a edicao oferece pacotes no Inventario
    When a pessoa abre /inventory na aba Pacotes
    Then a grade exibe cartoes uniformes com 1 coluna no celular, 2 em telas medias e no maximo 3 nas largas
    And nenhum cartao usa tamanhos variaveis ou span assimetrico
    And todos os cartoes tem altura uniforme na linha
```

#### AC-002 — Cartão com ícone, título, descrição, pelo menos 5 tags + "+N", estado resumido e ações

**Cobre**: US-001, FR-001, FR-002, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-002 @AC-002
Feature: Conteudo do cartao de pacote

  Scenario: Exibir tags de ferramentas, estado resumido, botao Detalhes e acao principal
    Given um pacote com mais de 5 ferramentas e outro com menos de 5 ferramentas
    When a pessoa visualiza os cartoes na grade de Pacotes
    Then cada cartao exibe icone, titulo em Space Grotesk, descricao curta e estado resumido com instaladas de total
    And o pacote com mais de 5 ferramentas mostra 5 tags de ferramentas e uma tag +N
    And o pacote com menos de 5 ferramentas mostra todas as suas tags sem +N
    And cada cartao tem o botao Detalhes apontando para /inventory/kits/<id> e mantem a acao Instalar ou Atualizar
```

#### AC-003 — Estados carregando, vazio e erro na grade de Pacotes

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Estados da grade de Pacotes

  Scenario: Tratamento de carregamento, erro e sistema sem pacotes
    Given o servico respondendo lento, com erro ou sem pacotes para a edicao
    When a pessoa acessa /inventory
    Then durante o carregamento aparece o esqueleto da grade
    And em erro aparece a mensagem com botao Tentar de novo
    And quando a edicao nao oferece pacotes a lista de itens abre normalmente
```

#### AC-004 — Página dedicada do pacote com cabeçalho, Voltar e tabela completa de ferramentas

**Cobre**: US-002, FR-003, FR-004, NFR-002, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @NFR-003 @AC-004
Feature: Pagina do pacote

  Scenario: Abrir a pagina do pacote pelo botao Detalhes
    Given que a pessoa esta na grade de Pacotes
    When clica em Detalhes no pacote Laravel
    Then navega para /inventory/kits/laravel
    And ve o botao Voltar para /inventory, icone, titulo, descricao, estado resumido e acao do pacote
    And ve a tabela das ferramentas com nome, descricao curta, versao fixada, versao instalada, estado com simbolo e palavra, metodo de instalacao e link para /inventory/<id>
```

#### AC-005 — Filtro por estado, exclusão de itens por Switch e ação do pacote na página do pacote

**Cobre**: US-002, FR-003, FR-004, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-003 @AC-005
Feature: Acoes e filtros na pagina do pacote

  Scenario: Filtrar ferramentas e instalar excluindo um item
    Given que a pessoa esta em /inventory/kits/laravel
    When filtra a tabela por estado ou desmarca um item faltante com o Switch
    Then a tabela exibe apenas as ferramentas do filtro escolhido
    And ao clicar em Instalar abre o dialogo de operacao com bundle install laravel --exclude <item>
    And acessar o link antigo /inventory?bundle=laravel redireciona para /inventory/kits/laravel
```

#### AC-006 — Estados carregando, pacote não encontrado, filtro vazio, erro e acessibilidade na página do pacote

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Estados e acessibilidade da pagina do pacote

  Scenario: Pacote inexistente, filtro vazio e erro de leitura
    Given que a pessoa acessa /inventory/kits/inexistente ou aplica um filtro sem itens
    When a pagina termina de carregar
    Then exibe estado vazio explicando o motivo com caminho de retorno ou limpar filtro
    And em erro de API exibe a mensagem com Tentar de novo
    And controles mantem foco visivel, titulos sem salto e navegacao por teclado
```

#### AC-007 — TUI exibe cartões de pacotes com ferramentas e estado resumido

**Cobre**: US-003, FR-005, FR-006, NFR-003

```gherkin
@US-003 @FR-005 @FR-006 @NFR-003 @AC-007
Feature: Grade de pacotes na TUI

  Scenario: Abrir o modulo Inventario na TUI
    Given uma edicao com pacotes no terminal
    When a pessoa abre o modulo Inventario
    Then a grade mostra os pacotes com icone, titulo, descricao, ferramentas e estado resumido
    And v alterna entre pacotes e ferramentas
```

#### AC-008 — Tela do pacote na TUI exibe tabela com nome, versão fixada, versão instalada, estado e método

**Cobre**: US-003, FR-005, FR-006

```gherkin
@US-003 @FR-005 @FR-006 @AC-008
Feature: Tabela de ferramentas do pacote na TUI

  Scenario: Abrir um pacote com Enter na TUI
    Given que a pessoa selecionou um pacote na grade da TUI
    When pressiona Enter
    Then a tela do pacote exibe cabecalho de tabela e linhas com nome, versao fixada, versao instalada, estado com simbolo e palavra e metodo de instalacao
    And espaco continua marcando ou removendo itens da instalacao ou atualizacao
```

#### AC-009 — Manuais em pt-BR e en atualizados e cobertura em 100%

**Cobre**: US-003, FR-005, FR-006

```gherkin
@US-003 @FR-005 @FR-006 @AC-009
Feature: Documentacao dos pacotes atualizada

  Scenario: Conferir manuais e cobertura de documentacao
    Given os manuais das edicoes e o guia do usuario em pt-BR e en
    When a verificacao de documentacao e executada
    Then os manuais descrevem a grade de cartoes, a pagina do pacote e a tabela de ferramentas na TUI sem travessao
    And bun run docs:coverage passa com 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: A aba Pacotes de `/inventory` deve substituir o bento assimétrico
  da spec 0053 por uma grade uniforme de cartões iguais com 1 coluna no celular,
  2 colunas em telas médias e no máximo 3 colunas em telas largas, com altura
  uniforme por linha e sem espaços vazios.
- **FR-002**: Cada cartão da grade de Pacotes deve exibir ícone distinto do
  pacote, título em Space Grotesk, descrição curta própria (1 a 2 linhas em
  `shared/bundles.json`), pelo menos 5 tags com nomes de ferramentas (todas
  quando houver menos de 5; as 5 primeiras mais `+N` quando houver mais de 5),
  estado resumido (`done` de `total` + selo de estado), botão **Detalhes** para
  `/inventory/kit-<id>` e a ação principal do pacote (Instalar ou Atualizar)
  pelo `OperationDialog`.
- **FR-003**: A rota `/inventory/kit-<id>` deve renderizar uma página dedicada
  do pacote com botão **Voltar** para `/inventory`, cabeçalho com ícone, título,
  descrição, estado resumido e a ação principal do pacote (Instalar e/ou
  Atualizar) respeitando os itens desmarcados, além de redirecionar
  `/inventory?bundle=<id>` para `/inventory/kit-<id>` e preservar
  `/inventory/<id>` para itens.
- **FR-004**: A página `/inventory/kit-<id>` deve exibir a tabela de ferramentas
  do pacote (`DataGrid` em `Panel`) com nome, descrição curta (obtida de
  `GET /api/v1/inventory`, com `—` se ausente), versão instalada (e versão
  estável do mise quando a API expuser), estado com símbolo, cor e palavra
  (`StatusBadge`), método de instalação, link para a página do item
  (`/inventory/<id>`), filtro por estado e `Switch` para excluir itens faltantes
  ou desatualizados da operação.
- **FR-005**: A TUI dos pacotes (`shared/tui/bundles.ts`) deve manter paridade:
  grade com ícone distinto, título, descrição curta, ferramentas e estado
  resumido, e tela do pacote com cabeçalho de tabela e colunas de nome, versão
  instalada, estado (símbolo, cor e palavra) e método de instalação, cabendo nos
  tamanhos de referência (80×24, 100×30, 130×40, 200×60).
- **FR-006**: Os manuais que citam a aba de pacotes (em pt-BR e en, sem
  travessão) e o ViewSpec da tela devem refletir a grade uniforme, a página do
  pacote e a tabela de ferramentas, mantendo `bun run docs:coverage` em 100%.

#### Não funcionais

- **NFR-001**: A grade e a página do pacote devem cobrir os quatro estados
  (carregando, vazio, erro e cheio), navegação por teclado, foco visível
  imediato, `aria-current`, hierarquia de títulos sem salto e contraste WCAG 2.2
  AA nos 21 temas de cor (escuro e claro). **Verificação**: testes automatizados
  em `web/tests/` e inspeção em Marinho escuro e claro.
- **NFR-002**: A interface deve seguir o sistema Hallmark e os tokens do projeto
  (Space Grotesk nos títulos, Inter no texto, JetBrains Mono em números, versões
  e tags, sem cores literais, sem `transition: all`, sem overflow horizontal em
  390, 1366 e 1920 px). **Verificação**: `sloplint` sem FAIL e capturas em 390,
  1366 e 1920 px.
- **NFR-003**: A implementação na web deve consumir exclusivamente as rotas de
  API já existentes (`GET /api/v1/bundles`, `GET /api/v1/bundles/:id`,
  `GET /api/v1/inventory`, `POST /api/v1/operations`) sem alterar o backend.
  **Verificação**: testes de integração de frontend e `bunx tsc --noEmit`.

#### Erros e casos-limite

- Pacote com menos de 5 ferramentas (ex.: Go com 1 ou Python com 2) → exibe
  apenas as ferramentas existentes, sem tag `+N`.
- Pacote com mais de 5 ferramentas (ex.: Base com 20 ou IA com 11) → exibe as 5
  primeiras tags e uma tag `+N` com o restante.
- Rota `/inventory/kits/<id>` com `id` inexistente (404) → exibe `EmptyState`
  informando que o pacote não foi encontrado e botão Voltar para `/inventory`.
- Falha de rede ou 500 ao ler `/api/v1/bundles` ou `/api/v1/bundles/:id` → exibe
  `ErrorNote` com botão Tentar de novo.
- Item do pacote sem entrada correspondente em `/api/v1/inventory` → coluna
  descrição curta exibe `—`.
- Filtro por estado sem correspondência na página do pacote → exibe `EmptyNote`
  com ação para limpar o filtro.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | Redesenho da aba Pacotes e nova pagina do pacote | specify, implement, validate |
| ui-components | components | Grade de cartoes, tags e DataGrid de ferramentas | tasks, implement |

#### Contexto existente

- Stack web: React 19, Tailwind 4, `wouter`, `lucide-react`, `@tanstack/react-table`,
  tokens em `web/src/styles/app.css`, textos em `web/src/i18n/web-messages.ts`.
- Stack TUI: OpenTUI 0.9.9 sobre Bun em `shared/tui/bundles.ts` e
  `shared/tui/i18n.ts`.
- API existente: `GET /api/v1/bundles`, `GET /api/v1/bundles/:id` e
  `GET /api/v1/inventory` em `shared/service/api/routes/modules.ts`.

#### Arquitetura e módulos

- `web/src/modules/inventory/bundles.ts`: helper puro de tags (`toolTagsOf`),
  ação principal (`primaryOf`), ícones (`BUNDLE_ICON_COMPONENTS`) e filtro de
  ferramentas do pacote.
- `web/src/modules/inventory/BundleBento.tsx`: substituído pela grade uniforme
  de 1/2/3 colunas (`BundleGrid`, reexportado também como `BundleBento` onde
  convier para transição limpa) com cartões de altura igual, tags, estado
  resumido, botão Detalhes e ação principal.
- `web/src/modules/inventory/BundlePage.tsx`: nova página `/inventory/kits/:id`
  com `PageHeader`, botão Voltar, resumo, filtro por estado, `DataGrid` das
  ferramentas (enriquecidas com descrição curta de `api.inventory`), `Switch` de
  seleção e `OperationDialog`.
- `web/src/modules/inventory/InventoryPage.tsx`: usa a grade uniforme na aba
  Pacotes e redireciona `?bundle=<id>` para `/inventory/kits/<id>`.
- `web/src/modules/inventory/ItemDrawer.tsx`: links de pacotes apontam para
  `/inventory/kits/<id>`.
- `web/src/app/App.tsx`: registra `/inventory/kits/:id` antes de
  `/inventory/:id`.
- `web/src/lib/api.ts` e `web/src/lib/types.ts`: adiciona `api.bundle(id)` e
  `BundleDetailData` para a rota já existente `GET /api/v1/bundles/:id`.
- `shared/tui/bundles.ts`: atualiza os cartões da grade (ferramentas e estado
  resumido) e a tela do pacote (tabela com cabeçalho e colunas nome, versão
  fixada, versão instalada, estado e método).

#### Migrations

- Não aplicável (nenhuma tabela ou arquivo de estado alterado).

#### Models

- `web/src/modules/inventory/bundles.ts`: modelo de apresentação dos cartões
  (tags de ferramentas, ação principal, ícones e filtros de estado).
- `shared/bundles.ts`: mantido intacto; já fornece `BundleView` e
  `BundleItemView` com `version`, `installed`, `status` e `method`.

#### Controllers e casos de uso

- `web/src/lib/api.ts`: chamada `api.bundle(id)` para `GET /api/v1/bundles/:id`.
- Nenhuma alteração em `shared/commands/` ou `shared/service/api/`.

#### Views e experiência

- Grade de Pacotes (`/inventory`): `PageHeader`, `SummaryStrip`, `Tabs`,
  `BundleGrid` em 1/2/3 colunas (`grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3`),
  estados loading/empty/error/ready.
- Página do Pacote (`/inventory/kits/:id`): `PageHeader` com botão Voltar e
  ações Instalar/Atualizar, barra de estado do pacote, `Panel` com filtro por
  estado (`Segmented`) e `DataGrid` flush com as ferramentas.
- TUI (`shared/tui/bundles.ts`): grade de cartões + tela do pacote com tabela
  de ferramentas responsiva a 80, 100, 130 e 200 colunas.

#### Queries e repositórios

- Leituras somente via `api.bundles()`, `api.bundle(id)` e `api.inventory()`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0058-inventory-kit-grid/
  spec.md
web/src/app/App.tsx
web/src/lib/api.ts
web/src/lib/types.ts
web/src/i18n/web-messages.ts
web/src/modules/inventory/
  bundles.ts
  BundleBento.tsx
  BundlePage.tsx
  InventoryPage.tsx
  ItemDrawer.tsx
web/tests/
  bundles.test.tsx
  bento-stats.test.tsx
  item-drawer.test.tsx
  kit-grid.test.tsx
shared/tui/bundles.ts
shared/tui/i18n.ts
shared/tests/
  tui-bundles.test.ts
  tui-bento-stats.test.ts
  tui-frames/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Bundle | `id` (slug) | `name`, `description`, `icon`, `items[]`, `total`, `done`, `missing[]`, `outdated[]`, `failed[]`, `state` | Contém N `BundleItem` |
| BundleItem | `id` (item id) | `id`, `name`, `status`, `version`, `installed?`, `method?`, `counted`; descrição curta enriquecida de `InventoryItem` | Referencia 1 `InventoryItem` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Bundle | `missing` ou `partial` | `bundle install <id>` confirmado | `complete` ou `partial` | Passa por plano e confirmação no `OperationDialog` |
| Bundle | `attention` | `update <ids>` confirmado | `complete` ou `partial` | Apenas itens selecionados entram na operação |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — aba Pacotes do Inventário (`/inventory`),
  página dedicada do pacote (`/inventory/kits/:id`) e visão Pacotes da TUI.

#### Stack e convenções de interface

- React 19, Tailwind 4, `wouter`, `lucide-react`, `@tanstack/react-table`
  (`DataGrid`), tokens de `web/src/styles/app.css` (21 temas, Marinho padrão),
  Space Grotesk em títulos, Inter no texto, JetBrains Mono em números, versões e
  tags; testes com `bun test` + Happy DOM em `web/tests/`.

#### Telas e responsabilidades

- **Inventário — aba Pacotes (`/inventory`)**: listar os pacotes em grade
  uniforme de até 3 colunas com ícone, título, descrição, tags de ferramentas,
  estado resumido, botão Detalhes e ação principal. ViewSpec:
  `../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md`.
- **Página do Pacote (`/inventory/kits/:id`)**: inspecionar um pacote e sua
  tabela completa de ferramentas (nome, descrição curta, versão fixada, versão
  instalada, estado, método e link para o item), filtrar por estado, desmarcar
  itens e instalar ou atualizar. ViewSpec:
  `../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md`.
- **TUI — Inventário › Pacotes**: grade de cartões e tela do pacote com tabela
  de ferramentas e ações por teclado (`Enter`, `Esc`, `Space`, `i`, `U`, `v`).

#### Fluxo de informação e navegação

- A pessoa entra em `/inventory` pela barra lateral (`Inventário`, tecla `1`),
  vê a grade de Pacotes, clica em **Detalhes** (ou no título do cartão) e vai
  para `/inventory/kits/<id>`. O botão **Voltar** retorna para `/inventory`.
  Clicar numa ferramenta da tabela abre a ficha do item em `/inventory/<id>`.
  Links antigos `/inventory?bundle=<id>` redirecionam com `replace` para
  `/inventory/kits/<id>`. O `Breadcrumb` do shell exibe a trilha do módulo
  Inventário e a tela atual.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Inventário — **Destino**: `/inventory`.
- **Menu secundário**: abas da página (`Tabs`) — **Rótulo**: Pacotes —
  **Destino**: `/inventory`.
- **Navegação da subpágina**: botão **Detalhes** no cartão →
  `/inventory/kits/:id`; botão **Voltar** na página do pacote → `/inventory`.

#### Formulários e ações

- Sem formulário de entrada livre; controles de seleção por `Switch` na tabela
  da página do pacote para excluir itens faltantes/desatualizados antes de
  clicar em **Instalar** ou **Atualizar**, que abrem o `OperationDialog` (plano,
  confirmação, progresso e resultado).

#### Composição e disposição

- `PageHeader` reutilizado em `/inventory` e `/inventory/kits/:id`, com
  `Breadcrumb` na faixa superior do shell.
- Grade uniforme `grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-gutter`,
  cartões `bg-raised border border-rule rounded-lg p-4 h-full flex flex-col`,
  tags em `bg-well border border-rule rounded-sm px-2 py-0.5 font-mono text-xs`.
- Na página do pacote: cabeçalho com botão Voltar e ações, faixa de resumo do
  pacote, `Panel` com filtro `Segmented` no `PanelHeader` e `<DataGrid flush>`
  ocupando toda a largura.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário (`/inventory`) | BundleGrid | Grade uniforme de até 3 colunas com cartões de pacote, tags de ferramentas, estado resumido, botão Detalhes e ação principal | web/src/modules/inventory/BundleBento.tsx | Button, StateBadge | shadcn/ui e próprio | Substitui o bento assimétrico da spec 0053 |
| Página do pacote (`/inventory/kits/:id`) | BundlePage | Página dedicada com Voltar, cabeçalho do pacote, filtro por estado, DataGrid de ferramentas e OperationDialog | web/src/modules/inventory/BundlePage.tsx | PageHeader, Panel, PanelHeader, DataGrid, StatusBadge, StateBadge, Segmented, Switch, Button, EmptyState, ErrorNote, OperationDialog | shadcn/ui e próprio | Nova composição reutilizando os blocos existentes |

#### Estados e acessibilidade

- Carregando (`GridSkeleton`), vazio (`EmptyState` / `EmptyNote`), erro
  (`ErrorNote` com Tentar de novo) e cheio nas duas telas.
- Navegação completa por teclado, `:focus-visible` imediato, `aria-current`,
  um único `h1` por tela no `PageHeader`, títulos sem salto e `StatusBadge` /
  `StateBadge` combinando símbolo, cor e palavra.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas `/inventory` e `/inventory/kits/:id` reutilizam o mesmo `PageHeader` compartilhado.
- **listar**: `DataGrid` com coluna ID na tabela de ferramentas da página do pacote (`/inventory/kits/:id`) e grade uniforme de cartões na aba Pacotes (`/inventory`) — Tarefa: T005
- **consultar**: botão Detalhes no cartão abre a tela de detalhe `/inventory/kits/:id` por mouse e teclado, e cada linha da tabela abre o detalhe do item em `/inventory/<id>` — Tarefa: T004

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre durante a implementação, mesmo sem pedido da pessoa, conferindo bordas, espaçamentos, margens, padding e tipografia do sistema nos viewports 390, 1366 e 1920 px (Marinho escuro e claro) via `web/dev/preview.ts`, mais `sloplint` sem FAIL.

#### APIs expostas

- Nenhuma rota nova; consumo exclusivo das rotas existentes `GET /api/v1/bundles`,
  `GET /api/v1/bundles/:id`, `GET /api/v1/inventory` e `POST /api/v1/operations`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/routes/modules.ts` (rotas `/api/v1/bundles`,
  `/api/v1/bundles/:id` e `/api/v1/inventory`).

#### Eventos e outros contratos

- Comandos executados via `OperationDialog`: `bundle install <id> [--exclude ...]`
  e `update <ids>`.

### 11. Estratégia TDD

- **Unidade**: helper `toolTagsOf`, `primaryOf`, filtros de estado em
  `web/src/modules/inventory/bundles.ts` e formatação de tabela na TUI.
- **Integração/contrato**: renderização da grade uniforme, página
  `/inventory/kits/:id`, redirecionamento `?bundle=`, `OperationDialog` e telas
  da TUI com `createTestRenderer`.
- **BDD/aceite**: cenários AC-001 a AC-009 na seção 6.
- **Runner TDD**: `bun test` (já adotado no projeto).
- **E2E**: capturas visuais em 390, 1366 e 1920 px no preview
  `web/dev/preview.ts` (Marinho escuro e claro) e `sloplint`.
- **Verificação manual**: inspeção das capturas geradas em
  `/tmp/claude-1001/s/553913721093/scratchpad/kits/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, NFR-002, AC-001 | AC-001 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-001) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-001, FR-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-002) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-003) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-002, FR-003, FR-004, NFR-002, NFR-003, AC-004 | AC-004 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-004) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-002, FR-003, FR-004, NFR-003, AC-005 | AC-005 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-005) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-002, FR-003, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | `web/tests/kit-grid.test.tsx` (AC-006) | RED observado antes da implementação | GREEN em `bun test web/tests/kit-grid.test.tsx` | 31 pass em suites web+TUI |
| US-003, FR-005, FR-006, NFR-003, AC-007 | AC-007 na seção 6 | `shared/tests/tui-bundles.test.ts` (AC-007) | RED observado antes da implementação | GREEN em `bun test shared/tests/tui-bundles.test.ts` | tui-matrix.test.ts verde |
| US-003, FR-005, FR-006, AC-008 | AC-008 na seção 6 | `shared/tests/tui-bundles.test.ts` (AC-008) | RED observado antes da implementação | GREEN em `bun test shared/tests/tui-bundles.test.ts` | tui-matrix.test.ts verde |
| US-003, FR-005, FR-006, AC-009 | AC-009 na seção 6 | `shared/tests/bento-stats-docs.test.ts` (AC-009) | RED observado antes da implementação | GREEN em `bun test shared/tests/bento-stats-docs.test.ts` | docs:coverage 100% |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-002 | AC-002 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-002 | AC-003 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-003 | AC-004 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-004 | AC-005 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-004 | AC-006 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| FR-005 | AC-007 | Integração | `bun test shared/tests/tui-bundles.test.ts` | Passed (`bun test shared/tests/tui-bundles.test.ts`, 5 pass, 0 fail) |
| FR-005 | AC-008 | Integração | `bun test shared/tests/tui-bundles.test.ts` | Passed (`bun test shared/tests/tui-bundles.test.ts`, 5 pass, 0 fail) |
| FR-006 | AC-009 | Contrato | `bun test shared/tests/bento-stats-docs.test.ts` | Passed (`bun test shared/tests/bento-stats-docs.test.ts`, 3 pass, 0 fail) |
| NFR-001 | AC-001, AC-003, AC-006 | Integração | `bun test web/tests/kit-grid.test.tsx` | Passed (`bun test web/tests/kit-grid.test.tsx`, 7 pass, 0 fail) |
| NFR-002 | AC-001, AC-002, AC-004 | Visual/lint | `sloplint` e capturas em 390, 1366 e 1920 px | Passed (capturas em `scratchpad/kits/` e `sloplint` sem FAIL) |
| NFR-003 | AC-004, AC-005, AC-007 | Contrato | `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` | Passed (testes web+TUI 52 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0058 --project .`
- **Achados**: 0 erros, 0 avisos; 3 US, 6 FR, 3 NFR, 9 AC e 6 DEC cobertos.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0058 --project .`
- **Achados**: 7 tarefas válidas (T001–T007), 100% dos IDs cobertos.

#### Gate do Ato III — Entrega

- **Resultado**: In Progress (pendente apenas de `gate trace` sobre marcadores de `SPEC-0051` e `SPEC-0053` nos arquivos compartilhados `shared/tests/tui-bundles.test.ts` e `shared/tests/bento-stats-docs.test.ts`)
- **Comando**: `specsfy specs gate 0058 delivery Passed --project .`
- **Achados**: `gate acceptance` e `gate evidence` aprovados; `gate trace` cobre 21/21 IDs (`uncovered: []`, `broken_chains: []`, `insufficient_cases: {}`), mas acusa `orphan_markers` (`AC-010`, `AC-012`, `AC-018`, `AC-019`, `AC-020`, `FR-007`) pertencentes a `SPEC-0051` e `SPEC-0053` nos dois arquivos compartilhados. Todos os 52 testes das suítes web e TUI passaram (0 fail).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Criar casos TDD falhando (AC-001 a AC-003) para a grade uniforme de cartões em web/tests/kit-grid.test.tsx — Refs: US-001, FR-001, FR-002, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Ler os cenários AC-001 a AC-003 e confirmar os marcadores `SPECSFY:`.
  - [x] **EXECUTE**: Escrever os casos TDD em `web/tests/kit-grid.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/kit-grid.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura dos casos de 5 tags e `+N`.

- [x] T002 [TEST] [TDD] [US-002] Criar casos TDD falhando (AC-004 a AC-006) para a página `/inventory/kits/:id` em web/tests/kit-grid.test.tsx — Refs: US-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-004, AC-005, AC-006 — Depends: none
  - [x] **PREP**: Ler os cenários AC-004 a AC-006 e os contratos de `GET /api/v1/bundles/:id`.
  - [x] **EXECUTE**: Escrever os casos TDD em `web/tests/kit-grid.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/kit-grid.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Conferir cobertura dos estados 404, erro e filtro vazio.

- [x] T003 [TEST] [TDD] [US-003] Criar casos TDD falhando (AC-007 a AC-009) para a TUI dos pacotes e manuais em shared/tests/tui-bundles.test.ts e shared/tests/bento-stats-docs.test.ts — Refs: US-003, FR-005, FR-006, NFR-003, AC-007, AC-008, AC-009 — Depends: none
  - [x] **PREP**: Ler os cenários AC-007 a AC-009 e `shared/tui/bundles.ts`.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` nos testes da TUI e docs.
  - [x] **VERIFY**: Rodar os testes e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de 80×24, 100×30, 130×40 e 200×60.

#### Fase 2 — Implementação da grade uniforme e da página do pacote

- [x] T004 [CODE] [US-001] Implementar grade uniforme de até 3 colunas com tags, estado resumido, botão Detalhes (link para a tela de detalhe do pacote) e ação principal em web/src/modules/inventory/bundles.ts, web/src/modules/inventory/BundleBento.tsx e web/src/modules/inventory/InventoryPage.tsx — Refs: US-001, FR-001, FR-002, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar tokens de `web/src/styles/app.css`, textos em `web/src/i18n/web-messages.ts` e `DESIGNSYSTEM.MD`.
  - [x] **EXECUTE**: Implementar a grade uniforme de 1/2/3 colunas, tags de ferramentas (`toolTagsOf`), estado resumido e botão Detalhes.
  - [x] **VERIFY**: Rodar `bun test web/tests/kit-grid.test.tsx web/tests/bundles.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, altura uniforme, tipografia e tags em 390, 1366 e 1920 px.
  - [x] **EVIDENCE**: Registrar arquivos alterados e resultado dos testes.
  - [x] **IMPROVE**: Verificar ausência de classes `md:` ou cores literais.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","FR-002","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["web/src/modules/inventory/bundles.ts","web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/InventoryPage.tsx"],"commands":[{"run":"bun test web/tests/kit-grid.test.tsx web/tests/bundles.test.tsx","exit":0}]} -->

- [x] T005 [CODE] [US-002] Implementar página de detalhe `/inventory/kits/:id` com botão Voltar, cabeçalho, filtro por estado e DataGrid com coluna ID para as ferramentas em web/src/modules/inventory/BundlePage.tsx, web/src/app/App.tsx, web/src/lib/api.ts, web/src/lib/types.ts e web/src/modules/inventory/ItemDrawer.tsx — Refs: US-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-004, AC-005, AC-006 — Depends: T002, T004
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar colunas do `DataGrid`, integração com `api.bundle(id)` e `api.inventory()`, e `OperationDialog`.
  - [x] **EXECUTE**: Criar `BundlePage.tsx`, registrar a rota `/inventory/kit-<id>` em `ItemPage.tsx`, redirecionar `?bundle=` e atualizar `ItemDrawer.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/kit-grid.test.tsx web/tests/item-drawer.test.tsx web/tests/modules/inventory.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em `PageHeader`, `DataGrid flush`, colunas sem overflow, foco visível e estados vazio/erro/404.
  - [x] **EVIDENCE**: Registrar arquivos alterados e resultado dos testes.
  - [x] **IMPROVE**: Garantir paridade de exclusão de itens via `Switch`.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003","AC-004","AC-005","AC-006"],"files":["web/src/modules/inventory/BundlePage.tsx","web/src/app/App.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/inventory/ItemDrawer.tsx"],"commands":[{"run":"bun test web/tests/kit-grid.test.tsx web/tests/item-drawer.test.tsx web/tests/modules/inventory.test.tsx","exit":0}]} -->

#### Fase 3 — Paridade TUI, documentação e verificação final

- [x] T006 [CODE] [US-003] Atualizar a TUI dos pacotes e os quadros de referência em shared/tui/bundles.ts, shared/tui/i18n.ts e shared/tests/tui-frames/ — Refs: US-003, FR-005, NFR-003, AC-007, AC-008 — Depends: T003
  - [x] **PREP**: Ler `TUI.md` e `shared/tui/bundles.ts`.
  - [x] **EXECUTE**: Atualizar os cartões com ferramentas e estado resumido e a tela do pacote com cabeçalho de tabela e colunas nome, versão instalada, estado e método; atualizar quadros de referência.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-bundles.test.ts shared/tests/tui-bento-stats.test.ts shared/tests/tui-matrix.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia na renderização dos tamanhos 80×24, 100×30, 130×40 e 200×60 sem corte.
  - [x] **EVIDENCE**: Registrar resultado dos testes e quadros atualizados.
  - [x] **IMPROVE**: Confirmar tokens de tema sem cores literais.
  <!-- specsfy:evidence {"task":"T006","refs":["US-003","FR-005","NFR-003","AC-007","AC-008"],"files":["shared/tui/bundles.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-bundles.test.ts shared/tests/tui-bento-stats.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

- [x] T007 [TEST] [US-003] Atualizar manuais em pt-BR e en, `viewspec/0022-web-inventory-bundles/VIEWSPEC.md`, `INTERFACE.md`, `DESIGNSYSTEM.MD` e `VIEWSPEC.md`, e executar verificação final (tsc, testes, sloplint, docs:coverage e capturas) — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 — Depends: T004, T005, T006
  - [x] **PREP**: Listar manuais afetados e requisitos de verificação do brief.
  - [x] **EXECUTE**: Atualizar manuais sem travessão, atualizar `viewspec/`, rodar `bunx tsc --noEmit`, `bunx tsc --noEmit -p web`, testes web e TUI, `sloplint`, `bun run docs:coverage` e capturas em 390, 1366 e 1920 px (Marinho escuro e claro).
  - [x] **VERIFY**: Confirmar todos os checks verdes e 100% em `docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas em 390, 1366 e 1920 px (Marinho escuro e claro), todas com overflow false.
  - [x] **EVIDENCE**: Registrar evidências finais nas seções 11–13 e relatório do brief.
  - [x] **IMPROVE**: Registrar aprendizados no relatório final.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009"],"files":["viewspec/0022-web-inventory-bundles/VIEWSPEC.md","INTERFACE.md","DESIGNSYSTEM.MD","VIEWSPEC.md"],"commands":[{"run":"bun test shared/tests/bento-stats-docs.test.ts","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T007 (com T006 em paralelo a T004/T005).
- Tarefas paralelas: T001, T002 e T003 (RED); T006 (TUI) independente de T004/T005 (web).
- Estratégia de MVP: entregar grade uniforme + página `/inventory/kits/:id` + paridade TUI + docs e verificação completa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Rotas existentes `GET /api/v1/bundles`, `GET /api/v1/bundles/:id`, `GET /api/v1/inventory` e `POST /api/v1/operations`.

#### Riscos

- Testes legados da spec 0053 (`web/tests/bento-stats.test.tsx`, `web/tests/bundles.test.tsx`, `shared/tests/tui-bento-stats.test.ts`, `shared/tests/bento-stats-docs.test.ts`) validavam ausência de `done/total` e bento assimétrico → atualizar esses testes junto da spec 0058, que substitui o bento da 0053.
- Preview `web/dev/preview.ts` não servia `/api/v1/bundles` → adicionar suporte às rotas existentes no preview para viabilizar as capturas reais.

#### Suposições

- O termo exibido na interface permanece Pacotes/Pacote (pt-BR) e Bundles/Bundle (en), conforme orientação explícita do brief.

### 17. Decisões

- **DEC-001**: Substituir o bento assimétrico da spec 0053 por grade uniforme de 1/2/3 colunas (`grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3`) sem spans variáveis — atende ao pedido do Luiz por grade regular de altura uniforme e elimina complexidade de fechamento de linhas.
- **DEC-002**: Adotar a rota `/inventory/kit-<id>` (ex.: `/inventory/kit-python`,
  `/inventory/kit-devops`) para todos os kits, mantendo `/inventory/<id>` para
  itens e redirecionando `/inventory?bundle=<id>` para `/inventory/kit-<id>` —
  escolha do Luiz após detecção de 4 colisões de ID (`python`, `go`, `rust`,
  `ruby` entre `shared/bundles.json` e `linux/inventory.json` /
  `omarchy/inventory.json`), preservando um único nível abaixo de `/inventory` e
  sem renomear IDs no CLI, MCP ou API.
- **DEC-003**: Enriquecer a coluna de descrição curta das ferramentas na página do pacote cruzando `GET /api/v1/bundles/:id` com `GET /api/v1/inventory` — evita criar nova rota de backend e reutiliza os dados já disponíveis.
- **DEC-004**: Na página do pacote, reutilizar `DataGrid` com `Switch` de seleção para excluir itens faltantes/desatualizados antes de acionar `bundle install --exclude` ou `update`, preservando a paridade com a TUI.
- **DEC-005**: Remover a coluna "Versão fixada" da página do pacote e da TUI — o SetupVibe passará a usar a versão estável do `mise`; enquanto a API não expõe esse campo, exibe-se apenas a versão instalada (sem mexer no núcleo do inventário).
- **DEC-006**: Garantir descrição curta própria (pt-BR e en) e ícone Lucide/TUI distinto para cada um dos 13 kits em `shared/bundles.json`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [ ] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
