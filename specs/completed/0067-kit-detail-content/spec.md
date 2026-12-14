# Especificação integrada: Cartão de kit clicável e página do kit com texto completo

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0067 |
| Slug | 0067-kit-detail-content |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Cartão de kit inteiro clicável na web (sem link aninhado, mantendo Instalar isolado), texto completo bilíngue estruturado em 6 seções para todos os 13 kits em shared/bundles.json com fatos reais dos inventários, exposição na API GET /api/v1/bundles/:id, OpenAPI, CLI bundle show e MCP bundles, exibição na página /inventory/kit-<id> e na ficha da TUI (paridade web e TUI), testes TDD e manuais atualizados com 100% de cobertura. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: aba Pacotes do Inventário (/inventory), página do kit (/inventory/kit-<id>) e ficha do kit na TUI |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele:

1. "o card tem que ser clicavel no inventario, o instalar é um link diferente, mas o card e o detalhes vao para o mesmo lugar."
2. "quero mais detalhes, mais texto, para que serve, o que faz, etc na pagina de detalhes."

A captura integral está em `specs/inbox/processed/2026-12-09-163152-kit-detail-content.md`.

Hoje, após a spec 0058 (`specs/completed/0058-inventory-kit-grid/spec.md`), na grade de kits da aba Pacotes (`/inventory`), apenas o título do cartão e o botão **Detalhes** levam a `/inventory/kit-<id>` — clicar na área do cartão (ícone, descrição, tags ou espaço interno) não abre a página do kit. Além disso, a página `/inventory/kit-<id>` exibe apenas a descrição curta de uma linha no cabeçalho e a tabela de ferramentas, sem explicar em profundidade para que o kit serve, o que faz na máquina, para quem é indicado, o que vem incluído por papel, o que o SetupVibe configura e quais são os primeiros passos depois da instalação. Na TUI (`shared/tui/bundles.ts`), a ficha aberta do kit também mostra só a descrição curta e a lista de itens.

#### Resultado desejado

1. **Cartão clicável**: na web (`BundleBento.tsx`/`BundleGrid`), o cartão inteiro leva a `/inventory/kit-<id>` por mouse e teclado, usando um link principal com área estendida (`::after`) sem link dentro de link. O botão **Detalhes** aponta para o mesmo destino `/inventory/kit-<id>`. A ação **Instalar** (ou **Atualizar**) continua isolada acima da camada do link estendido e nunca dispara a navegação do cartão. Na TUI (`shared/tui/bundles.ts`), `Enter` no kit abre a ficha do kit e `i`/`U` seguem em suas teclas.
2. **Conteúdo completo dos 13 kits**: cada um dos 13 kits de `shared/bundles.json` ganha o campo estruturado `details` em português (`pt-BR`) e inglês (`en`), escrito com fatos reais dos inventários (`linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`), contendo seis blocos: `purpose` (para que serve), `whatItDoes` (o que faz na máquina), `audience` (para quem é), `included` (o que vem incluído por papel: linguagem, gerenciador, ferramentas), `configures` (o que o SetupVibe configura) e `firstSteps` (primeiros passos depois de instalar).
3. **Exposição em API, OpenAPI, CLI, MCP, Web e TUI**: `GET /api/v1/bundles/:id`, o documento OpenAPI, `bundle show --json` e a tool MCP `bundles` (com `id`) expõem `details`. A página `/inventory/kit-<id>` (`BundlePage.tsx`) apresenta esse conteúdo em seções legíveis acima da tabela de ferramentas; a ficha do kit na TUI (`shared/tui/bundles.ts`) exibe os mesmos seis blocos em paridade.

#### Métricas de sucesso

- Clicar em qualquer região do cartão de kit (título, ícone, descrição, tags ou corpo) ou ativar seu link principal por teclado navega para `/inventory/kit-<id>`; clicar em **Detalhes** vai ao mesmo destino; clicar em **Instalar** ou **Atualizar** abre apenas o `OperationDialog`, sem navegar; zero links aninhados (`a a`).
- Todos os 13 kits de `shared/bundles.json` possuem `details` completo e não vazio em `pt-BR` e `en` nas seis chaves (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`), validado por `shared/bundles.schema.json` e `bundleProblems()`.
- `GET /api/v1/bundles/:id`, OpenAPI (`/api/v1/bundles/{id}`), CLI `bundle show` e MCP `bundles` retornam `details`; `BundlePage.tsx` e a ficha do kit na TUI (`shared/tui/bundles.ts`) exibem as seis seções com legibilidade em 390, 1366 e 1920 px (web) e 80×24, 100×30, 130×40 e 200×60 (TUI).
- `bun run validate` e `bun run docs:coverage` (100%) passam sem falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Como `BundleBento.tsx` renderiza o cartão hoje → `BundleBento.tsx` coloca um `<Link>` no `<h3>` e outro `<Link>` no botão Detalhes, sem área estendida no `<article>`. Um link principal com `after:absolute after:inset-0 after:z-0` no título dentro de `<article className="relative ...">`, mantendo o rodapé de ações em `relative z-10`, torna o cartão inteiro clicável sem link dentro de link e mantém foco visível em `:focus-visible`.
- **R-002**: Onde vivem os dados dos 13 kits e os fatos reais das ferramentas → Os 13 kits (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`, `devops`, `network`, `security`, `documents`, `promovaweb`) vivem em `shared/bundles.json` (validado por `shared/bundles.schema.json` e `shared/bundles.ts`). Os itens reais e suas descrições vivem em `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`.
- **R-003**: Como API, OpenAPI, CLI e MCP devolvem um kit hoje → `shared/bundles.ts` (`bundleView`) produz `BundleView` usado por `shared/commands/bundle.ts` (`bundle show`), pela tool MCP `bundles` (`shared/mcp/tools.ts`, que chama `bundle show <id>`) e por `shared/service/api/routes/modules.ts` (`bundlesData`, que serve `GET /api/v1/bundles` e `GET /api/v1/bundles/:id`). O OpenAPI é montado em `shared/service/api/openapi.ts`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `/home/luizeof/hub/TUI.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `.specsfy/Spec.md`.
- `specs/completed/0058-inventory-kit-grid/spec.md`, `specs/inbox/processed/2026-12-09-163152-kit-detail-content.md`.
- `shared/bundles.json`, `shared/bundles.schema.json`, `shared/bundles.ts`, `shared/commands/bundle.ts`, `shared/mcp/tools.ts`, `shared/service/api/routes/modules.ts`, `shared/service/api/openapi.ts`, `shared/tui/bundles.ts`, `shared/tui/i18n.ts`.
- `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`, `shared/ecosystem/catalog.ts`.
- `web/src/modules/inventory/BundleBento.tsx`, `web/src/modules/inventory/BundlePage.tsx`, `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts`, `web/tests/modules/fixtures.ts`.

#### Documentação consultada

- Fontes locais do repositório e `/home/luizeof/hub/TUI.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Estender a 0058 ou criar a 0067? → **A**: Criar a nova spec `0067-kit-detail-content` conforme autorizado pelo pedido, pois a 0058 tinha backend/API fora de escopo e esta evolução adiciona contrato de dados em `shared/bundles.json`, API `GET /api/v1/bundles/:id`, OpenAPI, MCP e TUI.
- **Q**: Qual estrutura usar para o texto longo dos kits? → **A**: Campo `details` estruturado em `shared/bundles.json` com seis campos localizados (`pt-BR` e `en`): `purpose`, `whatItDoes`, `audience`, `included`, `configures` e `firstSteps`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Cartão de kit clicável por inteiro em `web/src/modules/inventory/BundleBento.tsx` (mouse e teclado, link principal estendido sem link aninhado, **Detalhes** com mesmo destino, **Instalar**/**Atualizar** isolados com `z-10`).
- Campo `details` bilíngue (`pt-BR` e `en`) com 6 seções (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`) para todos os 13 kits em `shared/bundles.json`, schema em `shared/bundles.schema.json` e validação em `shared/bundles.ts`.
- Exposição de `details` em `BundleView` (`shared/bundles.ts`), `bundle show` (`shared/commands/bundle.ts`), tool MCP `bundles` (`shared/mcp/tools.ts`), rota `GET /api/v1/bundles/:id` (`shared/service/api/routes/modules.ts`) e OpenAPI (`shared/service/api/openapi.ts`).
- Exibição das 6 seções de `details` em `web/src/modules/inventory/BundlePage.tsx` acima da tabela de ferramentas (com `InlineCode` para comandos e medida legível) e na ficha do kit na TUI (`shared/tui/bundles.ts`).
- Atualização de textos (`web/src/i18n/web-messages.ts`, `shared/tui/i18n.ts`), fixtures (`web/tests/modules/fixtures.ts`), `INTERFACE.md`, `viewspec/0022-web-inventory-bundles/VIEWSPEC.md` e manuais das edições que descrevem kits (TUI, MCP, API), mantendo `bun run docs:coverage` em 100%.

#### Fora de escopo

- Alterar `remote/docs/troubleshooting.md`, `remote/docs/en/troubleshooting.md`, `CHANGELOG.md`, `package.json`, `version.json`, `ebook/` ou `shared/service/web/assets.gen.ts`.
- Alterar o comportamento de instalação de `bundle install` ou adicionar novos kits além dos 13 existentes.
- Executar operações de escrita Git ou ClickUp.

#### Atores

- **Pessoa administradora**: explora os kits no Inventário (web ou TUI), clica no cartão ou em Detalhes para entender o kit em profundidade e decide o que instalar ou atualizar.
- **Agente ou cliente de API/MCP**: consulta `GET /api/v1/bundles/:id` ou a tool MCP `bundles` com `id` para ler o guia completo do kit junto com seus itens.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre web e TUI: tanto a página `/inventory/kit-<id>` quanto a ficha aberta do kit na TUI mostram as seis seções de detalhes do kit e mantêm Enter para abrir e a tecla/botão próprio para instalar.
- **PR-002**: Fatos estritamente reais do inventário: nenhum número de versão, recurso ou ferramenta inventada no texto dos 13 kits.
- **PR-003**: Design system Hallmark e 21 temas de cor (Marinho padrão): somente tokens em `app.css`, sem cores literais, sem `transition: all`, sem cartão dentro de cartão, foco visível imediato (`:focus-visible`), sem link dentro de link.
- **PR-004**: Documentação em pt-BR e en sem travessão e com `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Cartão de kit clicável no Inventário (P1)

Como pessoa que usa o SetupVibe, quero clicar em qualquer parte do cartão de um kit no Inventário para abrir `/inventory/kit-<id>` (mesmo destino de Detalhes), enquanto Instalar ou Atualizar continua sendo uma ação separada, para navegar com rapidez por mouse ou teclado.

**Por que P1**: pedido direto do Luiz.
**Teste independente**: abrir `/inventory`, clicar no corpo do cartão (ícone, descrição ou tags) e confirmar navegação para `/inventory/kit-<id>`; voltar e clicar em Instalar confirmando que abre o diálogo de operação sem navegar.
**Requisitos**: FR-001, FR-002

#### US-002 — Conteúdo completo dos 13 kits em dados, API, OpenAPI e MCP (P1)

Como pessoa ou agente que consulta um kit, quero que os 13 kits em `shared/bundles.json` tenham texto completo bilíngue (`pt-BR` e `en`) com para que serve, o que faz na máquina, para quem é, o que vem incluído, o que o SetupVibe configura e primeiros passos, devolvido por `GET /api/v1/bundles/:id`, OpenAPI, CLI `bundle show` e MCP `bundles`.

**Por que P1**: fonte única de verdade para a página do kit, a TUI, a API e o MCP.
**Teste independente**: validar `shared/bundles.json` com `bundleProblems()`, chamar `GET /api/v1/bundles/laravel`, inspecionar o OpenAPI e chamar `bundle show laravel --json` / tool MCP `bundles`.
**Requisitos**: FR-003, FR-004

#### US-003 — Exibição completa na página do kit, na TUI e nos manuais (P1)

Como pessoa que usa a web ou a TUI, quero ler as seis seções de detalhes do kit na página `/inventory/kit-<id>` e na ficha do kit na TUI, com os manuais atualizados em pt-BR e inglês, para entender o kit antes de instalar.

**Por que P1**: segunda metade do pedido direto do Luiz com paridade web/TUI e documentação em 100%.
**Teste independente**: abrir `/inventory/kit-laravel` na web (390, 1366 e 1920 px), abrir um kit na TUI (`Enter`) nos tamanhos de referência e rodar `bun run docs:coverage`.
**Requisitos**: FR-005, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — Cartão inteiro clicável por mouse e teclado sem link aninhado

**Cobre**: US-001, FR-001, FR-002, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @NFR-002 @AC-001
Feature: Cartao de kit clicavel no Inventario

  Scenario: Clicar no corpo do cartao ou em Detalhes navega para a pagina do kit
    Given que a pessoa esta na aba Pacotes de /inventory
    When clica na descricao, icone ou corpo do cartao de um kit
    Then navega para /inventory/kit-<id>, mesmo destino do botao Detalhes
    And o DOM do cartao nao contem link dentro de link
    And o link principal possui foco visivel imediato pelo teclado
```

#### AC-002 — Ação Instalar/Atualizar no cartão não dispara navegação do cartão

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Acao separada no cartao de kit

  Scenario: Clicar em Instalar ou Atualizar abre o dialogo sem sair de /inventory
    Given que a pessoa esta na aba Pacotes de /inventory
    When clica no botao Instalar ou Atualizar de um cartao de kit
    Then o OperationDialog abre para a acao escolhida
    And o endereco permanece em /inventory sem navegar para /inventory/kit-<id>
```

#### AC-003 — Paridade de abertura e instalação na TUI dos kits

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @AC-003
Feature: Abertura e instalacao de kit na TUI

  Scenario: Enter abre a ficha do kit e i inicia o plano de instalacao
    Given que a pessoa esta na grade de pacotes da TUI
    When pressiona Enter sobre um kit selecionado
    Then a ficha do kit abre com sua tabela e detalhes
    And a tecla i continua acionando o plano de instalacao do kit
```

#### AC-004 — Catálogo dos 13 kits com texto completo bilíngue validado por schema

**Cobre**: US-002, FR-003, FR-004, NFR-002, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @NFR-003 @AC-004
Feature: Conteudo completo dos 13 kits em shared/bundles.json

  Scenario: Todos os 13 kits possuem as seis secoes em pt-BR e en
    Given o catalogo shared/bundles.json e seu schema shared/bundles.schema.json
    When a validacao do catalogo e executada
    Then todos os 13 kits possuem details com purpose, whatItDoes, audience, included, configures e firstSteps em pt-BR e en
    And bundleProblems retorna lista vazia
```

#### AC-005 — Rota GET /api/v1/bundles/:id e OpenAPI expõem os detalhes do kit

**Cobre**: US-002, FR-003, FR-004, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-003 @AC-005
Feature: Exposicao de details na API e no OpenAPI

  Scenario: Consultar um kit pela API e inspecionar o OpenAPI
    Given o servico rodando com uma edicao que oferece pacotes
    When um cliente chama GET /api/v1/bundles/laravel e le o documento OpenAPI
    Then a resposta 200 inclui bundle.details com as seis secoes bilingues
    And o OpenAPI descreve os detalhes completos do kit em GET /api/v1/bundles/{id}
```

#### AC-006 — CLI bundle show e tool MCP bundles devolvem os detalhes do kit

**Cobre**: US-002, FR-003, FR-004, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-003 @AC-006
Feature: Exposicao de details no CLI e no MCP

  Scenario: Consultar um kit pelo CLI ou pela tool MCP bundles
    Given a edicao ativa com pacotes
    When a pessoa ou agente executa bundle show laravel --json ou a tool MCP bundles com id laravel
    Then o payload inclui bundle.details com purpose, whatItDoes, audience, included, configures e firstSteps
    And a descricao da tool MCP bundles documenta o retorno dos detalhes do kit
```

#### AC-007 — Página /inventory/kit-<id> exibe as seis seções legíveis acima da tabela

**Cobre**: US-003, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-007
Feature: Pagina do kit com texto completo na web

  Scenario: Ler o guia completo do kit em /inventory/kit-laravel
    Given que a pessoa abre /inventory/kit-laravel
    When a pagina termina de carregar
    Then exibe as secoes Para que serve, O que faz na maquina, Para quem e, O que vem incluido, O que o SetupVibe configura e Primeiros passos acima da tabela de ferramentas
    And alterna o idioma para ingles exibindo os textos correspondentes em en
    And mantem hierarquia de titulos sem salto e sem overflow horizontal em 390, 1366 e 1920 px
```

#### AC-008 — Ficha do kit na TUI exibe os detalhes completos em paridade com a web

**Cobre**: US-003, FR-005, FR-006, NFR-001

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @AC-008
Feature: Ficha do kit na TUI com detalhes completos

  Scenario: Abrir um kit na TUI e ler o texto completo
    Given que a pessoa abriu um kit com Enter na TUI do Inventario
    When inspeciona a ficha do kit ou alterna para o guia do kit
    Then visualiza para que serve, o que faz na maquina, para quem e, o que vem incluido, o que o SetupVibe configura e os primeiros passos
    And a tela cabe nos tamanhos de referencia sem sobreposicao
```

#### AC-009 — Manuais das edições atualizados com 100% de cobertura

**Cobre**: US-003, FR-005, FR-006, NFR-002

```gherkin
@US-003 @FR-005 @FR-006 @NFR-002 @AC-009
Feature: Documentacao dos detalhes de kits atualizada

  Scenario: Conferir manuais de TUI, MCP e API e cobertura de documentacao
    Given os manuais das edicoes em pt-BR e en que descrevem pacotes
    When a verificacao de documentacao e executada
    Then os manuais descrevem o cartao clicavel, a ficha com texto completo na TUI e os campos details na API e no MCP sem travessao
    And bun run docs:coverage passa com 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Na aba Pacotes (`/inventory`), o cartão de kit inteiro em `web/src/modules/inventory/BundleBento.tsx` deve ser clicável por mouse e teclado levando a `/inventory/kit-<id>` por meio de um link principal com área estendida (`::after`), sem link dentro de link, com hover e `:focus-visible` conforme o design system.
- **FR-002**: O botão **Detalhes** no cartão deve apontar para `/inventory/kit-<id>` (mesmo destino do cartão), enquanto **Instalar** e **Atualizar** devem permanecer em camada superior (`z-10`) como ações independentes que abrem o `OperationDialog` sem disparar navegação; na TUI (`shared/tui/bundles.ts`), `Enter` abre a ficha e `i`/`U` acionam instalar/atualizar.
- **FR-003**: Cada um dos 13 kits em `shared/bundles.json` deve possuir o objeto `details` com seis campos localizados (`pt-BR` e `en`): `purpose`, `whatItDoes`, `audience`, `included`, `configures` e `firstSteps`, redigidos apenas com fatos reais dos inventários (`linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`), validados por `shared/bundles.schema.json` e `bundleProblems()`.
- **FR-004**: `BundleView` (`shared/bundles.ts`), `bundle show` (`shared/commands/bundle.ts`), a rota `GET /api/v1/bundles/:id` (`shared/service/api/routes/modules.ts`), o documento OpenAPI (`shared/service/api/openapi.ts`) e a tool MCP `bundles` (`shared/mcp/tools.ts`) devem devolver e documentar o campo `details`.
- **FR-005**: A página `/inventory/kit-<id>` (`web/src/modules/inventory/BundlePage.tsx`) deve renderizar as seis seções de `details` acima da tabela de ferramentas em um painel legível (com `InlineCode` para comandos entre crases e textos em `pt-BR` e `en`), e a ficha aberta do kit na TUI (`shared/tui/bundles.ts`) deve exibir o mesmo conteúdo em paridade, acessível por teclado.
- **FR-006**: Os manuais das edições que descrevem kits (TUI, MCP e API, em pt-BR e en, sem travessão), `INTERFACE.md` e `viewspec/0022-web-inventory-bundles/VIEWSPEC.md` devem refletir o cartão clicável e o conteúdo completo do kit, mantendo `bun run docs:coverage` em 100%.

#### Não funcionais

- **NFR-001**: Acessibilidade e responsividade: zero links aninhados, foco visível imediato em todos os elementos interativos, hierarquia de títulos sem salto (`h1` → `h2` → `h3`), contraste WCAG 2.2 AA em escuro e claro, sem overflow horizontal em 390, 1366 e 1920 px na web e sem corte nos tamanhos de referência da TUI (80×24, 100×30, 130×40, 200×60). **Verificação**: testes automatizados web/TUI e capturas visuais em 390, 1366 e 1920 px.
- **NFR-002**: Conformidade visual Hallmark e qualidade factual: uso estrito de tokens de `app.css` sem cores literais, sem `transition: all`, sem cartão dentro de cartão, e conteúdo dos 13 kits baseado apenas nos itens reais do inventário sem inventar versões ou recursos. **Verificação**: inspeção das capturas em Marinho escuro e claro e testes sobre `shared/bundles.json`.
- **NFR-003**: Retrocompatibilidade e validação integral: `GET /api/v1/bundles` continua leve e compatível, `GET /api/v1/bundles/:id` e `bundle show` preservam todos os campos existentes ao acrescentar `details`, e `bun run validate` passa integralmente. **Verificação**: `bun run validate` (typecheck, testes, build) e `bun run docs:coverage`.

#### Erros e casos-limite

- Kit sem `details` (ex.: serviço mais antigo ou fixture parcial) → `BundlePage.tsx` e a TUI omitem o painel de detalhes longos sem quebrar a página nem a tabela.
- Clique em **Instalar** ou **Atualizar** no cartão → `e.stopPropagation()` e `z-10` garantem que o clique não acione o link estendido do cartão.
- Textos longos em 390 px (celular) → seções empilham em uma coluna com `break-words` e `measure`, sem rolagem horizontal.
- Terminal curto (80×24) na TUI → o guia do kit na ficha aberta usa `ScrollBoxRenderable` com alternância simples por tecla (`d`) para não esmagar a tabela de ferramentas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | Cartão clicável e painel de detalhes longos do kit | specify, implement, validate |
| ui-components | components | Link estendido em BundleGrid e seções de leitura em BundlePage | tasks, implement |

#### Contexto existente

- `shared/bundles.json` contém 13 kits (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`, `devops`, `network`, `security`, `documents`, `promovaweb`).
- `shared/bundles.ts` exporta `Bundle`, `BundleView`, `bundleProblems` e `bundleView`.
- `shared/service/api/routes/modules.ts` implementa `bundlesData(edition, id?)`; `shared/service/api/openapi.ts` gera o documento OpenAPI; `shared/mcp/tools.ts` registra a tool `bundles`.
- `web/src/modules/inventory/BundleBento.tsx` renderiza `BundleGrid`; `web/src/modules/inventory/BundlePage.tsx` renderiza `/inventory/kit-<id>`.
- `shared/tui/bundles.ts` renderiza a grade de pacotes e a ficha aberta do pacote na TUI.

#### Arquitetura e módulos

- `shared/bundles.schema.json` e `shared/bundles.ts`: adicionar `BundleDetails` (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`, cada um `Localized`), validar em `bundleProblems()` e incluir `details: BundleDetailsText` (strings no idioma escolhido) em `BundleView`.
- `shared/bundles.json`: preencher `details` em `pt-BR` e `en` para os 13 kits com fatos reais de `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`.
- `shared/commands/bundle.ts`: `bundle show` inclui `details` no JSON (`data.bundle.details`) e exibe um resumo estruturado na saída textual.
- `shared/service/api/routes/modules.ts` e `shared/service/api/openapi.ts`: `bundlesData` devolve `details: source.details` (bilíngue) em `GET /api/v1/bundles/:id` (e em `GET /api/v1/bundles`), e `openapi.ts` documenta os campos de `details` em `GET /api/v1/bundles/{id}`.
- `shared/mcp/tools.ts`: atualizar descrição da tool `bundles` para documentar o retorno de `details` quando `id` é informado.
- `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts` e `web/tests/modules/fixtures.ts`: adicionar `BundleDetails` em `Bundle`, chaves `bun.detail.*` em `pt-BR` e `en` e `details` nos fixtures.
- `web/src/modules/inventory/BundleBento.tsx`: tornar `<article>` clicável via link principal estendido (`after:absolute after:inset-0 after:z-0`) com fallback de clique fora de `a, button`, mantendo rodapé de ações em `relative z-10`.
- `web/src/modules/inventory/BundlePage.tsx`: adicionar `Panel` de visão geral do kit acima da tabela de ferramentas com as seis seções (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`), usando `InlineCode` para comandos e grade fluida em duas colunas no desktop (`xl:grid-cols-2`) e uma coluna no celular.
- `shared/tui/bundles.ts` e `shared/tui/i18n.ts`: exibir os seis blocos de detalhes na ficha aberta do kit (alternando entre a tabela de ferramentas e o guia detalhado com a tecla `d`, além de resumo no painel inferior), mantendo `Enter` para abrir e `i`/`U` para instalar/atualizar.

#### Migrations

- Não aplicável (nenhuma tabela ou arquivo de estado alterado).

#### Models

- `shared/bundles.ts`: `BundleDetails`, `BundleDetailsText`, extensão de `Bundle` e `BundleView`.
- `web/src/lib/types.ts`: `BundleDetails` em `Bundle`.

#### Controllers e casos de uso

- `shared/commands/bundle.ts`: `showCommand` inclui `details` no payload e texto.
- `shared/service/api/routes/modules.ts`: `bundlesData` inclui `details` bilíngue.

#### Views e experiência

- Web `/inventory`: cartões em `BundleGrid` inteiramente clicáveis com hover de borda e elevação sutil, foco visível no link e no cartão, botões de ação isolados em `z-10`.
- Web `/inventory/kit-<id>`: `PageHeader` + `Panel` "Sobre este kit" em 2 colunas a partir de `xl` com as seis seções + `Panel` da tabela de ferramentas (`DataGrid`).
- TUI Inventário › Pacotes: `Enter` abre a ficha do kit; tecla `d` alterna entre a tabela de ferramentas e o guia completo com as seis seções em `ScrollBoxRenderable`.

#### Queries e repositórios

- Leituras via `GET /api/v1/bundles`, `GET /api/v1/bundles/:id`, `GET /api/v1/inventory` e `bundle show`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0067-kit-detail-content/spec.md
shared/bundles.json
shared/bundles.schema.json
shared/bundles.ts
shared/commands/bundle.ts
shared/mcp/tools.ts
shared/service/api/routes/modules.ts
shared/service/api/openapi.ts
shared/tui/bundles.ts
shared/tui/i18n.ts
web/src/lib/types.ts
web/src/i18n/web-messages.ts
web/src/modules/inventory/BundleBento.tsx
web/src/modules/inventory/BundlePage.tsx
web/tests/modules/fixtures.ts
web/tests/kit-detail-content.test.tsx
shared/tests/kit-detail-content.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Bundle | `id` (slug) | `name`, `description`, `details` (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`), `icon`, `editions`, `items` | Contém N `BundleItem` e 1 `BundleDetails` |
| BundleDetails | embutido em `Bundle` | 6 campos obrigatórios `Localized` (`pt-BR` e `en`, `minLength: 1`) | Pertence a 1 `Bundle` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Ficha do kit (TUI) | `tools` (tabela de itens) | Tecla `d` | `guide` (texto completo do kit) | `Esc` fecha a ficha; `i`/`U` seguem disponíveis |

#### Migração e retenção

- Não aplicável (`shared/bundles.json` é dado estático versionado no repositório).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — aba Pacotes do Inventário (`/inventory`), página do kit (`/inventory/kit-<id>`) e ficha do kit na TUI.

#### Stack e convenções de interface

- React 19, Tailwind 4, `wouter`, `lucide-react`, `@tanstack/react-table`, tokens de `web/src/styles/app.css` (21 temas, Marinho padrão), Space Grotesk em títulos, Inter no texto, JetBrains Mono em comandos/tags; OpenTUI 0.9.9 na TUI.

#### Telas e responsabilidades

- **Inventário — aba Pacotes (`/inventory`)**: cartões uniformes inteiramente clicáveis levando a `/inventory/kit-<id>`, mantendo **Instalar**/**Atualizar** separados. ViewSpec: `../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md`.
- **Página do kit (`/inventory/kit-<id>`)**: exibe o guia completo do kit (6 seções) acima da tabela completa de ferramentas. ViewSpec: `../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md`.
- **TUI — Inventário › Pacotes**: `Enter` abre a ficha do kit com tabela de ferramentas e guia completo (`d`).

#### Fluxo de informação e navegação

- A pessoa clica em qualquer área do cartão do kit ou em **Detalhes** → `/inventory/kit-<id>`. Clicar em **Instalar** ou **Atualizar** no cartão abre o `OperationDialog` em `/inventory`. Na página do kit, lê as seis seções e consulta/filtra a tabela de ferramentas abaixo.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Inventário — **Destino**: `/inventory`.
- **Cartão**: link principal estendido e botão **Detalhes** → `/inventory/kit-<id>`.
- **Voltar**: botão Voltar na página do kit → `/inventory`.

#### Formulários e ações

- Sem formulário novo; ações **Instalar** e **Atualizar** permanecem via `OperationDialog`.

#### Composição e disposição

- Cartão em `BundleBento.tsx`: `<article className="relative ...">`, título `<h3><Link data-bundle-card-link="" className="... after:absolute after:inset-0 after:z-0 after:content-[''] ...">` e rodapé de ações em `relative z-10`.
- Painel de detalhes em `BundlePage.tsx`: um único `<Panel>` ("Sobre este kit") acima do `<Panel>` da tabela, organizado em `<dl>` / seções `grid grid-cols-1 gap-5 xl:grid-cols-2`, sem cartões aninhados, com títulos `<h3>` legíveis e corpo `text-sm leading-relaxed text-ink-2` com `InlineCode`.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário (`/inventory`) | BundleGrid | Grade uniforme com cartões inteiramente clicáveis e ações isoladas | web/src/modules/inventory/BundleBento.tsx | Button, StateBadge | shadcn/ui e próprio | Estende BundleGrid da spec 0058 |
| Página do kit (`/inventory/kit-<id>`) | BundlePage | Cabeçalho, painel com 6 seções de detalhes do kit e DataGrid de ferramentas | web/src/modules/inventory/BundlePage.tsx | PageHeader, Panel, PanelHeader, InlineCode, DataGrid, Button, StateBadge, StatusBadge, Segmented, OperationDialog | shadcn/ui e próprio | Estende BundlePage da spec 0058 |

#### Estados e acessibilidade

- Foco visível imediato (`:focus-visible`) no link principal do cartão, no botão Detalhes e nas ações; zero links aninhados; hierarquia `h1` → `h2` → `h3`; fallback limpo quando `bundle.details` estiver ausente.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas `/inventory` e `/inventory/kit-<id>` reutilizam o mesmo `PageHeader` compartilhado.
- **listar**: grade de cartões clicáveis em `/inventory` e `DataGrid` com coluna ID na tabela de ferramentas em `/inventory/kit-<id>` — Tarefa: T006
- **consultar**: o cartão inteiro e o botão Detalhes abrem `/inventory/kit-<id>` por mouse e teclado, exibindo as 6 seções de detalhes e a tabela de ferramentas — Tarefa: T006

#### Revisão visual durante o desenvolvimento

- Revisão visual obrigatória em 390, 1366 e 1920 px via `web/dev/preview.ts` (porta livre entre 7900 e 7949), com capturas salvas em `/tmp/claude-1001/s/553913721093/scratchpad/kits2/` conferindo bordas, espaçamentos, margens, padding, tipografia, hover/foco e ausência de overflow horizontal.

#### APIs expostas

- `GET /api/v1/bundles/:id`: passa a incluir `bundle.details` com `{ purpose, whatItDoes, audience, included, configures, firstSteps }` em `pt-BR` e `en`.
- OpenAPI (`/api/v1/openapi.json`): documenta `details` na descrição de `GET /api/v1/bundles/{id}`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/routes/modules.ts`, `shared/service/api/openapi.ts`, `shared/mcp/tools.ts`.

#### Eventos e outros contratos

- Tool MCP `bundles` (com `id`): executa `bundle show <id>` e retorna `details` no objeto `bundle`.

### 11. Estratégia TDD

- **Unidade e contrato**: `shared/tests/kit-detail-content.test.ts` cobrindo schema e validação dos 13 kits, `GET /api/v1/bundles/:id`, OpenAPI, CLI `bundle show`, MCP `bundles`, ficha da TUI com detalhes completos e manuais atualizados.
- **Integração web**: `web/tests/kit-detail-content.test.tsx` cobrindo cartão clicável sem link aninhado, ação Instalar isolada, exibição das 6 seções em pt-BR e en em `/inventory/kit-<id>` e acessibilidade.
- **Runner TDD**: `bun test`.
- **Verificação visual**: capturas em 390, 1366 e 1920 px em `/tmp/claude-1001/s/553913721093/scratchpad/kits2/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, NFR-002, AC-001 | AC-001 na seção 6 | `web/tests/kit-detail-content.test.tsx` (AC-001) | RED observado (`[data-bundle-card-link]` ausente) | GREEN em `bun test web/tests/kit-detail-content.test.tsx` | 1632 pass em `bun run validate` |
| US-001, FR-001, FR-002, NFR-001, AC-002 | AC-002 na seção 6 | `web/tests/kit-detail-content.test.tsx` (AC-002) | RED observado (`[data-bundle-card-link]` ausente) | GREEN em `bun test web/tests/kit-detail-content.test.tsx` | 1632 pass em `bun run validate` |
| US-001, FR-001, FR-002, NFR-003, AC-003 | AC-003 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-003) | Validado na fase RED (`Enter` e `i` na TUI) | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | 1632 pass em `bun run validate` |
| US-002, FR-003, FR-004, NFR-002, NFR-003, AC-004 | AC-004 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-004) | RED observado (`details` ausente no schema/bundles.json) | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | 1632 pass em `bun run validate` |
| US-002, FR-003, FR-004, NFR-003, AC-005 | AC-005 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-005) | RED observado (`bundle.details` indefinido na API) | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | 1632 pass em `bun run validate` |
| US-002, FR-003, FR-004, NFR-003, AC-006 | AC-006 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-006) | RED observado (`bundle.details` ausente no `bundle show`) | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | 1632 pass em `bun run validate` |
| US-003, FR-005, FR-006, NFR-001, NFR-002, AC-007 | AC-007 na seção 6 | `web/tests/kit-detail-content.test.tsx` (AC-007) | RED observado (`[data-kit-details]` ausente) | GREEN em `bun test web/tests/kit-detail-content.test.tsx` | 1632 pass em `bun run validate` |
| US-003, FR-005, FR-006, NFR-001, AC-008 | AC-008 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-008) | RED observado (`view.onKey("d")` retornou `false`) | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | 1632 pass em `bun run validate` |
| US-003, FR-005, FR-006, NFR-002, AC-009 | AC-009 na seção 6 | `shared/tests/kit-detail-content.test.ts` (AC-009) | Manuais revisados e ampliados em 5 edições | GREEN em `bun test shared/tests/kit-detail-content.test.ts` | `bun run docs:coverage` em 100% |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Integração | `bun test web/tests/kit-detail-content.test.tsx shared/tests/kit-detail-content.test.ts` | Passed (9 pass, 0 fail) |
| FR-002 | AC-001, AC-002, AC-003 | Integração | `bun test web/tests/kit-detail-content.test.tsx shared/tests/kit-detail-content.test.ts` | Passed (9 pass, 0 fail) |
| FR-003 | AC-004, AC-005, AC-006 | Contrato | `bun test shared/tests/kit-detail-content.test.ts` | Passed (6 pass, 0 fail) |
| FR-004 | AC-004, AC-005, AC-006 | Contrato | `bun test shared/tests/kit-detail-content.test.ts` | Passed (6 pass, 0 fail) |
| FR-005 | AC-007, AC-008, AC-009 | Integração | `bun test web/tests/kit-detail-content.test.tsx shared/tests/kit-detail-content.test.ts` | Passed (9 pass, 0 fail) |
| FR-006 | AC-007, AC-008, AC-009 | Contrato | `bun test shared/tests/kit-detail-content.test.ts` e `bun run docs:coverage` | Passed (100% em todas as edições e idiomas) |
| NFR-001 | AC-001, AC-002, AC-007, AC-008 | Integração/Visual | `bun test web/tests/kit-detail-content.test.tsx` e capturas em 390, 1366 e 1920 px | Passed (capturas em `scratchpad/kits2/`, 0 overflow) |
| NFR-002 | AC-001, AC-004, AC-007, AC-009 | Contrato/Visual | `bun test shared/tests/kit-detail-content.test.ts` e inspeção visual | Passed (13 kits validados, Hallmark conferido) |
| NFR-003 | AC-003, AC-004, AC-005, AC-006 | Regressão | `bun run validate` | Passed (1632 pass, 0 fail, build ok) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0067 --project .`
- **Achados**: 0 erros, 0 avisos; 3 US, 6 FR, 3 NFR, 9 AC e 4 DEC cobertos.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0067 --project .`
- **Achados**: 8 tarefas válidas (T001–T008), 21/21 IDs cobertos.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy specs gate 0067 delivery Passed --project .`
- **Achados**: `bun run validate` (1632 pass, 0 fail, build ok), `bun run docs:coverage` (100%) e capturas visuais em 390, 1366 e 1920 px aprovados.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Criar casos TDD falhando (AC-001, AC-002, AC-003) para cartão clicável e abertura/instalação na TUI em web/tests/kit-detail-content.test.tsx e shared/tests/kit-detail-content.test.ts — Refs: US-001, FR-001, FR-002, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Ler os cenários AC-001 a AC-003 e confirmar os marcadores `SPECSFY:`.
  - [x] **EXECUTE**: Escrever os casos TDD em `web/tests/kit-detail-content.test.tsx` e `shared/tests/kit-detail-content.test.ts`.
  - [x] **VERIFY**: Rodar os testes e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura de clique no corpo, teclado e ação isolada.

- [x] T002 [TEST] [TDD] [US-002] Criar casos TDD falhando (AC-004, AC-005, AC-006) para catálogo dos 13 kits, API, OpenAPI, CLI e MCP em shared/tests/kit-detail-content.test.ts — Refs: US-002, FR-003, FR-004, NFR-002, NFR-003, AC-004, AC-005, AC-006 — Depends: none
  - [x] **PREP**: Ler os cenários AC-004 a AC-006 e os contratos existentes.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` em `shared/tests/kit-detail-content.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kit-detail-content.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir verificação dos 13 kits nos dois idiomas.

- [x] T003 [TEST] [TDD] [US-003] Criar casos TDD falhando (AC-007, AC-008, AC-009) para exibição das 6 seções na web, na TUI e nos manuais em web/tests/kit-detail-content.test.tsx e shared/tests/kit-detail-content.test.ts — Refs: US-003, FR-005, FR-006, NFR-001, NFR-002, AC-007, AC-008, AC-009 — Depends: none
  - [x] **PREP**: Ler os cenários AC-007 a AC-009 e os manuais das edições.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` em `web/tests/kit-detail-content.test.tsx` e `shared/tests/kit-detail-content.test.ts`.
  - [x] **VERIFY**: Rodar os testes e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de pt-BR, en e fallback sem `details`.

#### Fase 2 — Catálogo dos 13 kits, API, OpenAPI, CLI e MCP

- [x] T004 [CODE] [US-002] Adicionar texto completo bilíngue em shared/bundles.json e validação de detalhes em shared/bundles.ts — Refs: US-002, FR-003, NFR-002, NFR-003, AC-004 — Depends: T001, T002, T003
  - [x] **PREP**: Consultar os itens reais de cada kit em `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`.
  - [x] **EXECUTE**: Adicionar `details` (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`) em `pt-BR` e `en` para os 13 kits, atualizar `shared/bundles.schema.json` e `shared/bundles.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/bundles.test.ts shared/tests/kit-detail-content.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera somente dados JSON e tipos.
  - [x] **EVIDENCE**: Registrar arquivos alterados e resultado dos testes.
  - [x] **IMPROVE**: Conferir ausência de versões ou recursos inventados.
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-003","NFR-002","NFR-003","AC-004"],"files":["shared/bundles.json","shared/bundles.schema.json","shared/bundles.ts"],"commands":[{"run":"bun test shared/tests/bundles.test.ts shared/tests/kit-detail-content.test.ts","exit":0}]} -->

- [x] T005 [CODE] [US-002] Expor details em GET /api/v1/bundles/:id, OpenAPI, CLI bundle show e MCP bundles em shared/commands/bundle.ts, shared/service/api/routes/modules.ts, shared/service/api/openapi.ts e shared/mcp/tools.ts — Refs: US-002, FR-004, NFR-003, AC-005, AC-006 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Revisar `bundlesData`, `openApiDocument`, `showCommand` e a definição da tool `bundles`.
  - [x] **EXECUTE**: Expor `details` na API, atualizar o OpenAPI, `bundle show` e a descrição da tool MCP `bundles`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/bundle-api-mcp.test.ts shared/tests/kit-detail-content.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera somente API, CLI e MCP.
  - [x] **EVIDENCE**: Registrar arquivos alterados e saída dos testes.
  - [x] **IMPROVE**: Verificar retrocompatibilidade dos payloads existentes.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","FR-004","NFR-003","AC-005","AC-006"],"files":["shared/commands/bundle.ts","shared/service/api/routes/modules.ts","shared/service/api/openapi.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/bundle-api-mcp.test.ts shared/tests/kit-detail-content.test.ts","exit":0}]} -->

#### Fase 3 — Interface Web e Paridade TUI

- [x] T006 [CODE] [US-001] Implementar cartão de kit clicável com link para a tela de detalhe e página /inventory/kit-<id> com seções completas e DataGrid com coluna ID em web/src/modules/inventory/BundleBento.tsx, web/src/modules/inventory/BundlePage.tsx, web/src/lib/types.ts, web/src/i18n/web-messages.ts e web/tests/modules/fixtures.ts — Refs: US-001, US-003, FR-001, FR-002, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-007 — Depends: T001, T002, T003, T005
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Revisar `DESIGNSYSTEM.MD`, `INTERFACE.md`, `BundleBento.tsx` e `BundlePage.tsx`.
  - [x] **EXECUTE**: Implementar link estendido sem link aninhado no cartão (com ações em `z-10`) e o painel com as seis seções em `BundlePage.tsx`, atualizando `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/kit-detail-content.test.tsx web/tests/kit-grid.test.tsx web/tests/bundles.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tipografia, foco visível, hover e ausência de overflow em 390, 1366 e 1920 px via `web/dev/preview.ts` com capturas em `/tmp/claude-1001/s/553913721093/scratchpad/kits2/`.
  - [x] **EVIDENCE**: Registrar arquivos alterados, testes e capturas.
  - [x] **IMPROVE**: Confirmar zero cores literais e zero links aninhados.
  <!-- specsfy:evidence {"task":"T006","refs":["US-001","US-003","FR-001","FR-002","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-007"],"files":["web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/BundlePage.tsx","web/src/lib/types.ts","web/src/i18n/web-messages.ts","web/tests/modules/fixtures.ts","INTERFACE.md"],"commands":[{"run":"bun test web/tests/kit-detail-content.test.tsx web/tests/kit-grid.test.tsx web/tests/bundles.test.tsx","exit":0}]} -->

- [x] T007 [CODE] [US-003] Exibir detalhes completos na ficha do kit na TUI e atualizar manuais em shared/tui/bundles.ts, shared/tui/i18n.ts e manuais das edições (TUI, MCP, API) — Refs: US-001, US-003, FR-002, FR-005, FR-006, NFR-001, NFR-002, AC-003, AC-008, AC-009 — Depends: T001, T002, T003, T005
  - [x] **PREP**: Revisar `shared/tui/bundles.ts`, `shared/tui/i18n.ts` e os manuais que mencionam pacotes/bundles.
  - [x] **EXECUTE**: Adicionar visualização das 6 seções na ficha aberta do kit na TUI (tecla `d`) e atualizar os manuais das edições em pt-BR e en (sem tocar em `remote/docs/troubleshooting.md` nem `remote/docs/en/troubleshooting.md`).
  - [x] **VERIFY**: Rodar `bun test shared/tests/kit-detail-content.test.ts shared/tests/tui-bundles.test.ts shared/tests/tui-matrix.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros da TUI em 80×24, 100×30, 130×40 e 200×60 sem corte nem sobreposição.
  - [x] **EVIDENCE**: Registrar arquivos alterados e resultados.
  - [x] **IMPROVE**: Conferir ausência de travessões nos manuais.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","US-003","FR-002","FR-005","FR-006","NFR-001","NFR-002","AC-003","AC-008","AC-009"],"files":["shared/tui/bundles.ts","shared/tui/i18n.ts","linux/docs/tui.md","linux/docs/en/tui.md","linux/docs/mcp.md","linux/docs/en/mcp.md","server/docs/tui.md","server/docs/en/tui.md","server/docs/mcp.md","server/docs/en/mcp.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase final — Qualidade e validação

- [x] T008 [TEST] Executar regressão completa, revisão visual e gates finais em web/tests/kit-detail-content.test.tsx e shared/tests/kit-detail-content.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 — Depends: T006, T007
  - [x] **PREP**: Conferir que todas as tarefas T001–T007 foram concluídas e que arquivos proibidos não foram modificados.
  - [x] **EXECUTE**: Rodar `PATH=$HOME/.bun/bin:$PATH bun run validate`, `bun run docs:coverage`, capturas visuais em 390, 1366 e 1920 px e gates do Specsfy.
  - [x] **VERIFY**: Confirmar zero falhas em typecheck, testes, build e 100% em `docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais em `/tmp/claude-1001/s/553913721093/scratchpad/kits2/` (cartão clicável e página do kit em 390, 1366 e 1920 px).
  - [x] **EVIDENCE**: Registrar comandos e resultados na spec e no relatório final.
  - [x] **IMPROVE**: Registrar lições aprendidas.

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T006/T007 → T008.
- Tarefas paralelas: T001, T002 e T003; depois T006 (web) e T007 (TUI e manuais).
- Estratégia de MVP: entregar T004–T007 juntos para manter paridade web/TUI/API/MCP e cobertura de 100% da documentação.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0058 (`specs/completed/0058-inventory-kit-grid/spec.md`) já entregue com `BundleGrid` e `BundlePage`.

#### Riscos

- Quebrar testes existentes de `shared/tests/tui-bundles.test.ts` ou `shared/tests/tui-matrix.test.ts` ao alterar a ficha do kit → manter a tabela como visão inicial da ficha e usar a tecla `d` para alternar o guia completo, preservando o layout da tabela.
- `assets.gen.ts` ser modificado por `bun run validate` → conferir `git status` e restaurar `shared/service/web/assets.gen.ts` se mudar.
- Desvio factual nos textos dos 13 kits → extrair todos os fatos diretamente de `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`.

#### Suposições

- Todos os 13 kits de `shared/bundles.json` são estáveis e devem receber o bloco `details` completo.

### 17. Decisões

- **DEC-001**: Criar `SPEC-0067` (`0067-kit-detail-content`) em vez de reabrir a 0058 — a 0058 teve backend/API fora de escopo e arquivos de teste compartilhados com a 0051/0053; uma spec própria permite rastreabilidade limpa e fechamento completo de todos os gates.
- **DEC-002**: Estruturar `details` em 6 campos localizados (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`) — garante cobertura homogênea de tudo o que o Luiz pediu nos 13 kits, validação automática em `bundleProblems()` e renderização limpa na web e na TUI.
- **DEC-003**: Cartão clicável por link principal estendido (`after:absolute after:inset-0 after:z-0`) com ações em `relative z-10` — padrão acessível sem link dentro de link, mantendo **Instalar**/**Atualizar** independentes e **Detalhes** apontando para `/inventory/kit-<id>`.
- **DEC-004**: Exibir o guia completo na TUI dentro da ficha aberta do kit com alternância por tecla `d` — preserva a tabela de ferramentas em terminais curtos (80×24) e oferece leitura confortável com rolagem em todos os tamanhos.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
