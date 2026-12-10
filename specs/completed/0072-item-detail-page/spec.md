# Especificação integrada: Página própria de detalhes da ferramenta

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0072 |
| Slug | 0072-item-detail-page |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Substitui o ItemDrawer e ?item=<id> por página dedicada /inventory/<id>, cria shared/guides.ts e shared/guides.schema.json embutindo os 84 guias de shared/guides/*.json sem rede, expõe guide e verify em itemInfo/API/OpenAPI/CLI/MCP, atualiza a ficha do item na TUI com as mesmas seções e rolagem j/k, atualiza manuais pt-BR/en e valida em 390, 1366 e 1920 px. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: página de detalhes da ferramenta (/inventory/<id>), lista do Inventário (/inventory), página do kit (/inventory/kit-<id>) e ficha do item na TUI |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele:

> "não quero que os detalhes de uma ferramenta seja um Drawer, quero que tenha página própria de detalhes, com o conteúdo, links, para que serve, como usar, guia rápido de primeiro uso etc."

A captura integral está em `specs/inbox/processed/2026-12-09-201347-item-detail-page.md`.

Hoje, após a spec 0052, clicar em uma ferramenta no Inventário abre o `ItemDrawer` lateral sobre a página usando `?item=<id>`, e a rota `/inventory/<id>` redireciona para `/inventory?status=all&item=<id>`. O espaço estreito do drawer não comporta um guia de uso rico (para que serve, o que faz, como usar, guia rápido de primeiro uso com comandos copiáveis, dicas, links e ficha técnica completa). Além disso, `shared/guides/<id>.json` já armazena o guia bilíngue (`pt-BR` e `en`) das 84 ferramentas do catálogo, mas ainda não há carregador embutido no binário, validação de schema nem exposição na API, OpenAPI, MCP, web e TUI.

#### Resultado desejado

1. **Guias embutidos e validados (`shared/guides.ts` e `shared/guides.schema.json`)**: carrega todos os 84 arquivos `shared/guides/<id>.json` embutidos no binário (sem rede), valida a estrutura contra o schema e falha se algum `id` não existir em nenhum inventário. Guia ausente é tratado com elegância sem erro.
2. **Exposição em API, OpenAPI, CLI e MCP**: `shared/item-info.ts` adiciona `guide` (quando disponível) e `verify` (comando de verificação do item) ao objeto `ItemInfo`, alimentando `GET /api/v1/inventory/:id`, o documento OpenAPI, `show <id>` e a tool MCP `item`.
3. **Página dedicada `/inventory/<id>` na web**: remove `ItemDrawer.tsx` e o uso de `?item=<id>` nas listas; links antigos `/inventory?item=<id>` redirecionam com `replace` para `/inventory/<id>`. Linha, cartão e nome da ferramenta no Inventário e na página do kit levam a `/inventory/<id>`. A página traz cabeçalho com ícone, nome, estado, versão instalada, método e ações pelo mesmo `OperationDialog`, seções "Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso" (passos numerados com comando copiável e explicação), "Dicas", "Links" (nova aba, `rel="noopener"`), e ficha técnica (binário, verificação, kits, relações e comando/plano). Quando o guia não existe, a página mostra `description`, `details` e `homepage` do inventário. Botão Voltar retorna à lista de onde a pessoa veio.
4. **Paridade na TUI**: a ficha aberta do item (`shared/tui/screens.ts`) exibe as mesmas seções do guia com rolagem por `j`/`k`, preservando 80×24, 100×30 e 130×40.
5. **Documentação e qualidade**: manuais das edições atualizados em pt-BR e en com `bun run docs:coverage` em 100%, `bun run validate` verde e revisão visual em 390, 1366 e 1920 px.

#### Métricas de sucesso

- Todos os 84 arquivos em `shared/guides/*.json` validados contra `shared/guides.schema.json`, embutidos no binário via `shared/guides.ts`, com teste que falha se um `id` não existir nos inventários.
- `GET /api/v1/inventory/:id`, OpenAPI, CLI `show <id>` e MCP `item` retornam `guide` (quando existe) e `verify`.
- `ItemDrawer.tsx` removido; `/inventory/<id>` renderiza a página completa; `/inventory?item=<id>` redireciona para `/inventory/<id>`; todas as listas de ferramentas apontam para `/inventory/<id>`.
- Ficha do item na TUI exibe as seções do guia com rolagem `j`/`k` mantendo 80×24, 100×30 e 130×40.
- `bun run validate` e `bun run docs:coverage` (100%) passam; revisão visual de 3 ferramentas (com guia completo, sem guia e dependência nativa) em 390, 1366 e 1920 px com zero overflow horizontal.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Formato real dos arquivos em `shared/guides/*.json` → Os 84 arquivos já presentes seguem o formato `{ id, "pt-BR": { purpose, whatItDoes, howToUse[], quickStart[{ title, command, explain }], tips[] }, "en": { ... }, links[{ label: { "pt-BR", en }, url }] }`, cobrindo exatamente os 84 IDs únicos de `linux/inventory.json`, `server/inventory.json` e `omarchy/inventory.json`.
- **R-002**: Como embutir os guias no binário Bun sem rede → Importações estáticas JSON em `shared/guides.ts` (mesmo padrão de `shared/bundles.ts`), garantindo que `bun build --compile` empacote todos os guias no executável. Um teste lê `readdirSync("shared/guides")` para garantir que nenhum arquivo fique fora do registro.
- **R-003**: Como `ItemInfo` alimenta API, CLI, MCP e TUI → `shared/item-info.ts` (`itemInfo()`) é a fonte única usada por `shared/service/api/routes/modules.ts` (`GET /api/v1/inventory/:id`), `shared/commands/inventory.ts` (`show`), `shared/mcp/tools.ts` (tool `item` via `["show"]`) e `shared/tui/screens.ts`.
- **R-004**: Como o roteamento de `/inventory/:id` funciona hoje → `web/src/modules/inventory/ItemPage.tsx` já é o dispatcher montado em `/inventory/:id` em `web/src/app/App.tsx`: prefixo `kit-` renderiza `BundlePage`, e os demais IDs hoje redirecionam para `/inventory?status=all&item=<id>`. Passará a renderizar `ToolPage`. Em `InventoryPage.tsx`, `?item=<id>` redireciona com `replace` para `/inventory/<id>`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `.specsfy/Spec.md`.
- `specs/completed/0067-kit-detail-content/spec.md`, `specs/inbox/processed/2026-12-09-201347-item-detail-page.md`.
- `shared/guides/*.json`, `shared/item-info.ts`, `shared/bundles.ts`, `shared/commands/inventory.ts`, `shared/mcp/tools.ts`, `shared/service/api/routes/modules.ts`, `shared/tui/screens.ts`, `shared/tui/i18n.ts`.
- `web/src/modules/inventory/{InventoryPage,ItemDrawer,ItemPage,InventoryGrid,RowActions,BundlePage}.tsx`, `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts`, `web/tests/modules/fixtures.ts`, `web/dev/preview.ts`.

#### Documentação consultada

- Fontes locais do repositório, skill `hallmark` e skill `setupvibe-docs`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual número de spec usar? → **A**: `0072-item-detail-page`, pois 0070 já está concluída e 0071 está em andamento.
- **Q**: Como preservar a origem ao clicar em Voltar? → **A**: Aceitar retorno pela lista anterior via `from` na query (validado apenas para caminhos internos `/inventory...`), com fallback seguro para `/inventory?status=all`.
- **Q**: Tocar em `web/src/components/ui/tabs.tsx` ou telas fora do Inventário? → **A**: Não; outro agente está alterando `tabs.tsx` e telas fora do Inventário.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `shared/guides.schema.json` e `shared/guides.ts` com carregamento embutido dos 84 guias e validação (`guideProblems`, `guideOf`, `GUIDES`).
- Inclusão de `guide` (opcional) e `verify` em `ItemInfo` (`shared/item-info.ts`), `GET /api/v1/inventory/:id`, OpenAPI (`shared/service/api/routes/modules.ts`), CLI `show` (`shared/commands/inventory.ts`) e tool MCP `item` (`shared/mcp/tools.ts`).
- Remoção de `web/src/modules/inventory/ItemDrawer.tsx` e do padrão `?item=<id>` nas listas; redirecionamento legado de `/inventory?item=<id>` para `/inventory/<id>`.
- Página própria de detalhes da ferramenta em `web/src/modules/inventory/ToolPage.tsx` (despachada por `ItemPage.tsx`), com cabeçalho, ações (`OperationDialog`), seções do guia, fallback elegante sem guia, links externos e ficha técnica completa.
- Atualização de `InventoryPage.tsx`, `InventoryGrid.tsx`, `RowActions.tsx` e `BundlePage.tsx` para navegar a `/inventory/<id>`.
- Atualização da ficha do item na TUI (`shared/tui/screens.ts` e `shared/tui/i18n.ts`) com as mesmas seções do guia e rolagem `j`/`k`.
- Atualização de `INTERFACE.md`, fixtures, `web/dev/preview.ts`, manuais das edições (pt-BR e en) e cobertura de documentação em 100%.

#### Fora de escopo

- Editar `shared/guides/*.json`, `web/src/components/ui/tabs.tsx`, telas fora do Inventário, `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/` ou manter alterações em `shared/service/web/assets.gen.ts`.
- Executar build do site, operações Git de escrita ou atualizações no ClickUp.

#### Atores

- **Pessoa administradora**: abre `/inventory/<id>` na web ou pressiona `Enter` na TUI para entender para que serve uma ferramenta, como usar, seguir o guia rápido com comandos copiáveis, consultar ficha técnica e executar instalar/atualizar/remover.
- **Agente ou cliente de API/MCP**: consulta `GET /api/v1/inventory/:id`, `show <id> --json` ou a tool MCP `item` para obter a ficha completa da ferramenta com seu guia embutido.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre web e TUI: ambas exibem as mesmas seções do guia ("Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso", "Dicas", "Links") e a ficha técnica a partir de `shared/item-info.ts`.
- **PR-002**: Design system Hallmark e tokens em `web/src/styles/app.css`: zero cores literais, zero cartão dentro de cartão, zero `transition: all`, foco visível imediato (`:focus-visible`), `prefers-reduced-motion` respeitado.
- **PR-003**: Guias 100% embutidos no binário (sem rede) e fallback elegante quando um item não tem guia.
- **PR-004**: Documentação em pt-BR e en sem travessão, com `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Guias embutidos e expostos em API, CLI e MCP (P1)

Como pessoa ou agente que consulta uma ferramenta do catálogo, quero que `shared/guides.ts` valide e embuta os guias no binário e que `GET /api/v1/inventory/:id`, OpenAPI, CLI `show` e MCP `item` devolvam `guide` e `verify`, para ter o conteúdo completo offline sem rede.

**Por que P1**: base de dados única para web, TUI, API, CLI e MCP.
**Teste independente**: executar `guideProblems` sobre todos os guias e consultar `GET /api/v1/inventory/bat`, `show bat --json` e tool MCP `item`, confirmando `guide` e `verify`.
**Requisitos**: FR-001, FR-002

#### US-002 — Página própria de detalhes da ferramenta na web (P1)

Como pessoa que usa a interface web, quero abrir `/inventory/<id>` em página própria (em vez de um drawer) ao clicar em qualquer ferramenta no Inventário ou num kit, com cabeçalho de ações, guia completo com comandos copiáveis, links externos, ficha técnica, fallback sem guia e botão Voltar para a origem.

**Por que P1**: pedido direto do Luiz.
**Teste independente**: abrir `/inventory`, clicar numa ferramenta e validar `/inventory/<id>` com todas as seções, ações via `OperationDialog`, redirecionamento de `/inventory?item=<id>` e ausência de `ItemDrawer`.
**Requisitos**: FR-003, FR-004, FR-005

#### US-003 — Paridade na TUI e manuais atualizados (P1)

Como pessoa que usa a TUI ou lê a documentação oficial, quero ver as mesmas seções do guia na ficha do item da TUI (com rolagem `j`/`k` em 80×24, 100×30 e 130×40) e encontrar a página própria e o campo `guide` descritos nos manuais pt-BR e en.

**Por que P1**: regra de paridade TUI/web e cobertura de 100% da documentação.
**Teste independente**: abrir a ficha do item na TUI com `Enter`, rolar com `j`/`k` em 80×24, 100×30 e 130×40, e rodar `bun run docs:coverage`.
**Requisitos**: FR-006

### 6. Cenários BDD de aceite

#### AC-001 — Validação e embutimento dos guias em `shared/guides.ts`

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
Dado os arquivos JSON em shared/guides/ e o schema shared/guides.schema.json
Quando shared/guides.ts carrega os guias embutidos e executa guideProblems contra os inventários
Então todos os 84 guias são carregados sem rede e passam na validação sem erros
E um guia cujo id não exista em nenhum inventário é rejeitado por guideProblems
E guideOf("id-inexistente") retorna undefined sem lançar erro
```

#### AC-002 — API `GET /api/v1/inventory/:id` e OpenAPI devolvem `guide` e `verify`

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
Dado o serviço web autenticado da edição Linux
Quando o cliente solicita GET /api/v1/inventory/bat e GET /api/v1/openapi.json
Então GET /api/v1/inventory/bat retorna item.guide com pt-BR, en e links, além de item.verify
E GET /api/v1/openapi.json documenta o campo guide na rota /api/v1/inventory/{id}
```

#### AC-003 — CLI `show` e MCP `item` devolvem `guide` e `verify`

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
Dado a edição Linux com inventário carregado
Quando um agente chama a tool MCP item ou o CLI show com o id bat
Então o retorno JSON inclui item.guide (pt-BR, en, links) e item.verify
E a saída textual de show inclui as seções do guia quando presentes
```

#### AC-004 — Remoção do `ItemDrawer` e redirecionamento legado de `?item=<id>`

**Cobre**: US-002, FR-003, NFR-001

```gherkin
Dado a interface web autenticada
Quando a pessoa acessa /inventory?item=bat ou /inventory?status=all&item=bat
Então a aplicação redireciona com replace para /inventory/bat
E não existe mais drawer lateral [data-item-drawer] aberto sobre a lista
```

#### AC-005 — Navegação das listas para `/inventory/<id>` e retorno à origem

**Cobre**: US-002, FR-003, FR-004, FR-005, NFR-001

```gherkin
Dado a pessoa na lista do Inventário ou na página de um kit (/inventory/kit-laravel)
Quando clica na linha, no nome ou no botão de detalhes de uma ferramenta
Então o navegador abre /inventory/<id>
E o botão Voltar leva de volta à lista ou ao kit de onde a pessoa veio
```

#### AC-006 — Página própria `/inventory/<id>` com guia completo, comandos copiáveis, links e ações

**Cobre**: US-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
Dado uma ferramenta com guia completo em /inventory/bat
Quando a página carrega
Então o cabeçalho exibe ícone, nome, estado, versão instalada, método e ações pelo OperationDialog
E a página exibe "Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso" (passos numerados com comando copiável e explicação), "Dicas", "Links" (nova aba com rel="noopener") e a ficha técnica (binário, verificação, kits, relações)
```

#### AC-007 — Fallback elegante quando o guia está ausente

**Cobre**: US-002, FR-004, FR-005, NFR-002

```gherkin
Dado uma ferramenta retornada pela API sem o campo guide
Quando a pessoa abre /inventory/<id>
Então a página renderiza sem erro exibindo description, details, homepage e a ficha técnica
E omite as seções exclusivas do guia sem deixar blocos vazios
```

#### AC-008 — Ficha do item na TUI com seções do guia e rolagem `j`/`k`

**Cobre**: US-003, FR-006, NFR-001, NFR-003

```gherkin
Dado a TUI no módulo Inventário nos tamanhos 80x24, 100x30 e 130x40
Quando a pessoa abre a ficha de uma ferramenta com Enter e pressiona j e k
Então a ficha exibe as seções "Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso", "Dicas" e "Links" (no idioma ativo)
E a rolagem por j/k desloca o conteúdo mantendo cabeçalho e barra de teclas íntegros
```

#### AC-009 — Ficha do item na TUI sem guia e fallback elegante

**Cobre**: US-003, FR-006, NFR-002, NFR-003

```gherkin
Dado a TUI no módulo Inventário com um item sem guia associado
Quando a pessoa abre a ficha do item com Enter
Então a ficha exibe a descrição, os detalhes, os dados da máquina e as relações sem erro
E omite os cabeçalhos exclusivos do guia sem linhas quebradas
```

#### AC-010 — Manuais pt-BR e en atualizados e cobertura em 100%

**Cobre**: US-003, FR-006, NFR-002, NFR-003

```gherkin
Dado os manuais das edições e o guia do usuário em pt-BR e en
Quando bun run docs:coverage é executado após a atualização
Então a cobertura sai em 100% nas sete edições e nos dois idiomas
E os manuais descrevem a página própria /inventory/<id> e o campo guide na API, MCP e TUI
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Criar `shared/guides.schema.json` e `shared/guides.ts` com todos os guias de `shared/guides/*.json` embutidos estaticamente, funções `guideOf(id)` e `guideProblems(guides, inventories)` que falha se algum `id` não existir em nenhum inventário ou violar o schema.
- **FR-002**: Estender `ItemInfo` em `shared/item-info.ts` com `verify: string` e `guide?: ItemGuide`, expondo-os em `GET /api/v1/inventory/:id`, OpenAPI (`/api/v1/inventory/{id}`), CLI `show <id>` e MCP `item`.
- **FR-003**: Remover `ItemDrawer.tsx` e o estado `?item=<id>` das listas; redirecionar `/inventory?item=<id>` para `/inventory/<id>` com `replace`; apontar todas as linhas/nomes/botões de detalhes no Inventário e na página do kit para `/inventory/<id>`.
- **FR-004**: Implementar a página própria de detalhes em `/inventory/<id>` com cabeçalho (ícone, nome, estado, versão instalada, método e ações via `OperationDialog`), seções do guia ("Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso" com passos numerados, comando copiável e explicação, "Dicas", "Links" com `target="_blank" rel="noopener noreferrer"`) e ficha técnica (binário, verificação, versões, data de instalação, método, kits, relações com links para `/inventory/<id>`, comando e plano sob demanda).
- **FR-005**: Tratar guia ausente com elegância exibindo `description`, `details`, `homepage` e ficha técnica; oferecer botão Voltar que retorna à lista ou kit de origem.
- **FR-006**: Atualizar a ficha do item na TUI (`shared/tui/screens.ts`) para exibir as mesmas seções do guia com rolagem `j`/`k` em 80×24, 100×30 e 130×40, e atualizar os manuais pt-BR e en com `bun run docs:coverage` em 100%.

#### Não funcionais

- **NFR-001**: Responsividade sem overflow horizontal em 390, 1366 e 1920 px; foco visível imediato (`:focus-visible`) em todos os controles; links externos com `rel="noopener noreferrer"`; hierarquia semântica `h1` → `h2` → `h3`.
- **NFR-002**: Aderência ao Design System Hallmark e aos 21 temas de cor (Marinho padrão) via tokens de `web/src/styles/app.css`: zero cores literais, zero cartão dentro de cartão, zero `transition: all`, `prefers-reduced-motion` respeitado.
- **NFR-003**: Guias embutidos sem chamadas de rede nem leitura de disco em runtime; suíte completa (`bun run validate`) e `bun run docs:coverage` (100%) sem falhas.

#### Erros e casos-limite

- ID inexistente em `/inventory/<id>` exibe `EmptyNote` com ação Voltar (404 da API).
- Falha de rede ou 500 na API exibe `ErrorRegion`/`EmptyNote` com botão "Tentar de novo".
- Item sem `guide` exibe `description`, `details`, `homepage` e ficha técnica sem seções vazias.
- Parâmetro `from` fora de `/inventory` é ignorado em favor de `/inventory?status=all` (evita open redirect).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

- `specsfy-specialist-interface` (`ui`, `accessibility`): arquitetura de informação, responsividade em 390/1366/1920 px e acessibilidade.
- `specsfy-specialist-ui-components` (`components`): composição de `ToolPage.tsx`, `ItemPage.tsx`, `InventoryPage.tsx` e `RowActions.tsx` sobre `PageHeader`, `Panel`, `Facts`, `CopyCommand`, `OperationDialog`.

#### Contexto existente

- `shared/item-info.ts` produz `ItemInfo` para API, CLI, MCP e TUI.
- `shared/bundles.ts` é a referência de carregamento estático + validação de catálogo JSON embutido no binário.
- `web/src/modules/inventory/BundlePage.tsx` é a referência de página dedicada de conteúdo sob `/inventory/:id`.
- `web/src/modules/inventory/ItemPage.tsx` já roteia `/inventory/kit-<id>` e `/inventory/<id>`.

#### Arquitetura e módulos

- **Catálogo de guias**: `shared/guides.schema.json` + `shared/guides.ts` (imports estáticos dos 84 JSONs + `guideOf()` + `guideProblems()`).
- **Domínio de ficha do item**: `shared/item-info.ts` inclui `verify: item.verify.command` e `guide: guideOf(item.id)` (quando presente).
- **API, OpenAPI, CLI e MCP**: `shared/service/api/routes/modules.ts`, `shared/commands/inventory.ts` e `shared/mcp/tools.ts` consomem `itemInfo()` e documentam `guide` e `verify`.
- **Web**: `web/src/modules/inventory/ToolPage.tsx` implementa a página dedicada; `ItemPage.tsx` despacha `kit-` → `BundlePage` e demais IDs → `ToolPage`; `InventoryPage.tsx` remove `ItemDrawer` e redireciona `?item=<id>`; `RowActions.tsx` e `InventoryGrid.tsx` apontam para `/inventory/<id>`.
- **TUI**: `shared/tui/screens.ts` renderiza as seções do guia na ficha do item com rolagem `j`/`k`.

#### Migrations

- Nenhuma (sem alteração em `service.db` nem arquivos em `~/.setupvibe/`).

#### Models

- Novos tipos `ItemGuide`, `ItemGuideLocale`, `ItemGuideQuickStart`, `ItemGuideLink` em `shared/guides.ts` e espelhados em `web/src/lib/types.ts`.
- Extensão de `ItemInfo` em `shared/item-info.ts` e `web/src/lib/types.ts` com `verify: string` e `guide?: ItemGuide`.

#### Controllers e casos de uso

- `itemInfo()` em `shared/item-info.ts`.
- `itemData()` e `moduleRoutes` em `shared/service/api/routes/modules.ts`.
- `showCommand` e `sheetText()` em `shared/commands/inventory.ts`.
- Tool MCP `item` em `shared/mcp/tools.ts`.

#### Views e experiência

- `web/src/modules/inventory/ToolPage.tsx` (nova página própria da ferramenta).
- `web/src/modules/inventory/ItemPage.tsx`, `InventoryPage.tsx`, `InventoryGrid.tsx`, `RowActions.tsx`, `BundlePage.tsx`.
- Remoção de `web/src/modules/inventory/ItemDrawer.tsx`.
- `shared/tui/screens.ts` (ficha do item na TUI).

#### Queries e repositórios

- Somente leitura em memória via imports estáticos JSON em `shared/guides.ts`.

#### Jobs e processamento assíncrono

- Nenhum novo job; ações continuam executando via `POST /api/v1/operations` e WebSocket (`OperationDialog`).

#### Estrutura de arquivos

| Arquivo | Papel |
| --- | --- |
| `shared/guides.schema.json` | JSON Schema dos guias de ferramentas |
| `shared/guides.ts` | Registro embutido dos 84 guias, `guideOf()` e `guideProblems()` |
| `shared/item-info.ts` | Adiciona `verify` e `guide` a `ItemInfo` |
| `shared/commands/inventory.ts` | Inclui seções do guia em `sheetText()` de `show` |
| `shared/service/api/routes/modules.ts` | Atualiza resumo/OpenAPI de `GET /api/v1/inventory/:id` |
| `shared/mcp/tools.ts` | Atualiza descrição da tool MCP `item` |
| `shared/tui/screens.ts`, `shared/tui/i18n.ts` | Exibe seções do guia na ficha do item com rolagem `j`/`k` |
| `web/src/modules/inventory/ToolPage.tsx` | Página dedicada `/inventory/<id>` |
| `web/src/modules/inventory/ItemPage.tsx` | Dispatcher `kit-` → `BundlePage` e `<id>` → `ToolPage` |
| `web/src/modules/inventory/InventoryPage.tsx`, `InventoryGrid.tsx`, `RowActions.tsx`, `BundlePage.tsx` | Links para `/inventory/<id>`, remoção do `ItemDrawer`, redirect de `?item=<id>` |
| `web/src/modules/inventory/ItemDrawer.tsx` | Removido |
| `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts` | Tipos e textos pt-BR/en da página de item |
| `web/tests/modules/fixtures.ts`, `web/dev/preview.ts` | Fixtures e preview com 3 perfis de item (guia completo, sem guia, dependência nativa) |
| `shared/tests/guides.test.ts`, `web/tests/item-detail-page.test.tsx` | Testes TDD com marcadores `SPECSFY:` |

### 9. Modelo de dados

#### Entidades

- `ItemGuide`: `{ id: string, "pt-BR": ItemGuideLocale, en: ItemGuideLocale, links: ItemGuideLink[] }`.
- `ItemGuideLocale`: `{ purpose: string, whatItDoes: string, howToUse: string[], quickStart: Array<{ title: string, command: string, explain: string }>, tips: string[] }`.
- `ItemGuideLink`: `{ label: { "pt-BR": string, en: string }, url: string }`.
- `ItemInfo`: ganha `verify: string` e `guide?: ItemGuide`.

#### Estados e transições

- Estados da tela `/inventory/<id>`: `loading` → `ready` (com `guide` ou fallback sem `guide`) | `missing` (404) | `failed` (erro com tentar de novo).
- Ações da ferramenta (`install`, `update`, `remove`): executadas pelo `OperationDialog`, recarregando `api.item(id)` ao finalizar com sucesso.

#### Migração e retenção

- Sem persistência nova. Links antigos `/inventory?item=<id>` redirecionam com `replace` para `/inventory/<id>`.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — página própria da ferramenta (`/inventory/<id>`), listas do Inventário (`/inventory`) e do kit (`/inventory/kit-<id>`), e ficha do item na TUI.

#### Stack e convenções de interface

- React 19, Tailwind 4, `wouter`, `lucide-react`, tokens de `web/src/styles/app.css` (21 temas, Marinho padrão), Space Grotesk em títulos, Inter no texto, JetBrains Mono em comandos/IDs/versões; OpenTUI 0.9.9 na TUI.

#### Telas e responsabilidades

- **Página da ferramenta (`/inventory/<id>`) e listas do Inventário (`/inventory`, `/inventory/kit-<id>`)**: exibe cabeçalho com ícone, nome, estado, versão instalada, método e ações; seções do guia ("Para que serve", "O que faz", "Como usar", "Guia rápido de primeiro uso" com comando copiável e explicação, "Dicas", "Links") e ficha técnica (binário, verificação, kits, relações, comando e plano sob demanda); listas navegam para `/inventory/<id>` e `/inventory?item=<id>` redireciona. ViewSpec: `../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md`.
- **TUI — Ficha do item**: `Enter` na lista abre a ficha com as mesmas seções do guia e rolagem por `j`/`k`.

#### Fluxo de informação e navegação

- Lista do Inventário ou tabela de um kit → clique na linha/nome/ícone de detalhes → `/inventory/<id>`.
- Dentro de `/inventory/<id>`, clicar numa relação (`Depende de` / `Usado por`) navega para `/inventory/<outro-id>`; clicar num kit navega para `/inventory/kit-<kit-id>`; clicar em Voltar retorna à origem.
- Ações (Instalar, Atualizar, Remover) abrem `OperationDialog` sobre a página e recarregam a ficha ao concluir.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Inventário — **Destino**: `/inventory` (permanece ativo em `/inventory/:id`).
- **Voltar**: botão Voltar no cabeçalho de `/inventory/<id>` → lista ou kit de origem (fallback `/inventory?status=all`).

#### Formulários e ações

- Sem formulário novo; ações de ferramenta passam pelo `OperationDialog` e botão de prévia do plano (`ItemPlan`).

#### Composição e disposição

- `PageHeader` com ícone de categoria, status (`StatusBadge`), versão instalada e método em `meta`, e Voltar + ações (`primary`/`danger`) + Recarregar em `actions`.
- Corpo em `data-layout="fluid"` com `grid grid-cols-1 gap-gutter xl:grid-cols-12`:
  - Coluna principal (`xl:col-span-8 flex flex-col gap-gutter`): `Panel` de visão geral ("Para que serve" e "O que faz"), `Panel` "Guia rápido de primeiro uso" (lista ordenada de passos com título, comando em `CopyCommand` e explicação), `Panel` "Como usar" e `Panel` "Dicas".
  - Coluna auxiliar (`xl:col-span-4 flex flex-col gap-gutter`): `Panel` "Ficha técnica" (`Facts` com versões, instalação, método, binário, verificação, kits e relações como links, além de comando e prévia do plano) e `Panel` "Links" (links do guia + site oficial + documentação, todos com `ExternalLink`, `target="_blank" rel="noopener noreferrer"`).

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Página da ferramenta (`/inventory/<id>`) | ToolPage | Cabeçalho, seções do guia, fallback sem guia, ficha técnica, links e ações | web/src/modules/inventory/ToolPage.tsx | PageHeader, Panel, PanelHeader, Facts, StatusBadge, MethodNote, CopyCommand, InlineCode, ItemPlan, Button, EmptyNote, OperationDialog | shadcn/ui e próprio | Substitui ItemDrawer |
| Dispatcher `/inventory/:id` | ItemPage | Roteia `kit-<id>` para BundlePage e `<id>` para ToolPage | web/src/modules/inventory/ItemPage.tsx | BundlePage, ToolPage | próprio | Estende ItemPage |
| Inventário (`/inventory`) | InventoryPage, RowActions | Remove ItemDrawer, redireciona `?item=<id>` e aponta linhas para `/inventory/<id>` | web/src/modules/inventory/InventoryPage.tsx, RowActions.tsx | DataGrid, Button, Link | shadcn/ui e próprio | Atualiza InventoryPage |

#### Estados e acessibilidade

- Loading (`Skeleton`), 404 (`EmptyNote` com ação Voltar), erro de carregamento com "Tentar de novo", guia ausente (fallback elegante com `description`, `details`, `homepage` e ficha técnica) e ferramenta sem ações permitidas.
- Foco visível (`:focus-visible`), hierarquia `h1` → `h2` → `h3`, `CopyCommand` com anúncio `aria-live`, links externos com `rel="noopener noreferrer"`.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas `/inventory`, `/inventory/kit-<id>` e `/inventory/<id>` reutilizam o mesmo `PageHeader` compartilhado.
- **listar**: `DataGrid` em largura total com coluna `ID` em `/inventory` e tabela de ferramentas em `/inventory/kit-<id>` — Tarefa: T006
- **consultar**: linha inteira, nome e botão de detalhes abrem a tela de detalhe `/inventory/<id>` por mouse e teclado — Tarefa: T006

#### Revisão visual durante o desenvolvimento

- Revisão visual obrigatória em 390, 1366 e 1920 px via `web/dev/preview.ts` (porta livre entre 7900 e 7949) para 3 ferramentas (com guia completo, sem guia e dependência nativa), com capturas em `/tmp/claude-1001/s/553913721093/scratchpad/item-page/`, conferindo bordas, espaçamentos, margens, padding, tipografia, alinhamento, foco visível e ausência de overflow horizontal.

#### APIs expostas

- `GET /api/v1/inventory/:id`: retorna `item.guide` (opcional, com `id`, `pt-BR`, `en`, `links`) e `item.verify` (comando de verificação).
- OpenAPI (`/api/v1/openapi.json`): documenta `guide` e `verify` na rota `GET /api/v1/inventory/{id}`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/routes/modules.ts`, `shared/service/api/openapi.ts`, `shared/mcp/tools.ts`.

#### Eventos e outros contratos

- Tool MCP `item`: executa `show <id>` e retorna `item.guide` e `item.verify` no envelope JSON.

### 11. Estratégia TDD

- **Unidade e contrato**: `shared/tests/guides.test.ts` (validação do schema, completude dos 84 guias, falha para `id` fora dos inventários, fallback de guia ausente, `itemInfo` com `guide` e `verify`, `GET /api/v1/inventory/:id`, OpenAPI, CLI `show`, MCP `item`, ficha TUI com seções do guia e rolagem `j`/`k`, fallback TUI sem guia e manuais atualizados).
- **Integração web**: `web/tests/item-detail-page.test.tsx` (página `/inventory/<id>` com guia completo, comandos copiáveis, links com `rel="noopener"`, ações via `OperationDialog`, fallback sem guia, redirecionamento de `/inventory?item=<id>`, ausência de `ItemDrawer`, navegação das listas e botão Voltar).
- **Runner TDD**: `bun test`.
- **Verificação visual**: capturas em 390, 1366 e 1920 px em `/tmp/claude-1001/s/553913721093/scratchpad/item-page/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-003, AC-001 | AC-001 na seção 6 | `shared/tests/guides.test.ts` (AC-001) | RED observado (`shared/guides.schema.json` ausente) | GREEN em `bun test shared/tests/guides.test.ts` | 84 guias validados e embutidos no binário |
| US-001, FR-001, FR-002, NFR-003, AC-002 | AC-002 na seção 6 | `shared/tests/guides.test.ts` (AC-002) | RED observado (`item.verify` e `item.guide` indefinidos na API) | GREEN em `bun test shared/tests/guides.test.ts` | `GET /api/v1/inventory/:id` + OpenAPI ok |
| US-001, FR-001, FR-002, NFR-003, AC-003 | AC-003 na seção 6 | `shared/tests/guides.test.ts` (AC-003) | RED observado (`verify` e `guide` ausentes em `itemInfo`) | GREEN em `bun test shared/tests/guides.test.ts` | `itemInfo`, `show` (inclusive binário em `/tmp`) e MCP `item` ok |
| US-002, FR-003, NFR-001, AC-004 | AC-004 na seção 6 | `web/tests/item-detail-page.test.tsx` (AC-004) | RED observado (`ItemDrawer.tsx` ainda existe) | GREEN em `bun test web/tests/item-detail-page.test.tsx` | `ItemDrawer.tsx` removido, `?item=` redireciona |
| US-002, FR-003, FR-004, FR-005, NFR-001, AC-005 | AC-005 na seção 6 | `web/tests/item-detail-page.test.tsx` (AC-005) | RED observado (links do Inventário ainda usam `?item=`) | GREEN em `bun test web/tests/item-detail-page.test.tsx` | Inventário e kit apontam `/inventory/<id>` + Voltar ok |
| US-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-006 | AC-006 na seção 6 | `web/tests/item-detail-page.test.tsx` (AC-006) | RED observado (`/inventory/bat` redireciona em vez de abrir página) | GREEN em `bun test web/tests/item-detail-page.test.tsx` | 9 capturas em 390/1366/1920 px sem overflow |
| US-002, FR-004, FR-005, NFR-002, AC-007 | AC-007 na seção 6 | `web/tests/item-detail-page.test.tsx` (AC-007) | RED observado (`/inventory/composer` redireciona em vez de abrir página) | GREEN em `bun test web/tests/item-detail-page.test.tsx` | Fallback sem guia verificado em `composer` |
| US-003, FR-006, NFR-001, NFR-003, AC-008 | AC-008 na seção 6 | `shared/tests/guides.test.ts` (AC-008) | RED observado (seções do guia ausentes na ficha TUI) | GREEN em `bun test shared/tests/guides.test.ts` | Ficha TUI 80×24, 100×30 e 130×40 com `j`/`k` ok |
| US-003, FR-006, NFR-002, NFR-003, AC-009 | AC-009 na seção 6 | `shared/tests/guides.test.ts` (AC-009) | RED observado (`shared/guides.ts` ausente) | GREEN em `bun test shared/tests/guides.test.ts` | Fallback sem guia ok |
| US-003, FR-006, NFR-002, NFR-003, AC-010 | AC-010 na seção 6 | `shared/tests/guides.test.ts` (AC-010) | RED observado (`linux/docs/mcp.md` sem `guide`) | GREEN em `bun test shared/tests/guides.test.ts` | `bun run docs:coverage` em 100% nas 7 edições e 2 idiomas |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade/Contrato | `bun test shared/tests/guides.test.ts` | Passed (6 pass, 0 fail) |
| FR-002 | AC-001, AC-002, AC-003 | Contrato | `bun test shared/tests/guides.test.ts` | Passed (6 pass, 0 fail) |
| FR-003 | AC-004, AC-005, AC-006 | Integração | `bun test web/tests/item-detail-page.test.tsx` | Passed (4 pass, 0 fail) |
| FR-004 | AC-005, AC-006, AC-007 | Integração | `bun test web/tests/item-detail-page.test.tsx` | Passed (4 pass, 0 fail) |
| FR-005 | AC-005, AC-006, AC-007 | Integração | `bun test web/tests/item-detail-page.test.tsx` | Passed (4 pass, 0 fail) |
| FR-006 | AC-008, AC-009, AC-010 | Integração/Contrato | `bun test shared/tests/guides.test.ts` e `bun run docs:coverage` | Passed (100% nas 7 edições e 2 idiomas) |
| NFR-001 | AC-004, AC-005, AC-006, AC-008 | Integração/Visual | `bun test web/tests/item-detail-page.test.tsx` e capturas em 390, 1366 e 1920 px | Passed (9 capturas em `scratchpad/item-page/`, 0 overflow) |
| NFR-002 | AC-006, AC-007, AC-009, AC-010 | Contrato/Visual | `bun test web/tests/item-detail-page.test.tsx` e inspeção Hallmark | Passed (ajuste de quebra nos chips de relação verificado) |
| NFR-003 | AC-001, AC-002, AC-003, AC-008, AC-009, AC-010 | Regressão | `bun run build`, `bun test` e `bun run docs:coverage` | Passed (binário `dist/setupvibe` compilado com 84 guias) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0072 --project .`
- **Achados**: 0 erros, 0 avisos.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0072 --project .`
- **Achados**: 0 erros, 0 avisos; 10 testes TDD RED materializados com 22/22 requisitos cobertos.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate acceptance 0072 --project .`
- **Achados**: Todos os 10 cenários BDD verdes, 71/71 testes web relacionados + `refine.test.tsx`/`bundles.test.tsx`/`inline-code.test.tsx`/`mcp-stdio-parity.test.ts` verdes, `bun run docs:coverage` em 100%, `dist/setupvibe` compilado e 9 capturas visuais em 390, 1366 e 1920 px aprovadas sem overflow.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Criar casos TDD falhando (AC-001, AC-002, AC-003) para carregador de guias embutidos, API, OpenAPI, CLI show e MCP item em shared/tests/guides.test.ts — Refs: US-001, FR-001, FR-002, NFR-003, AC-001, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Ler os cenários AC-001 a AC-003 e os contratos de `shared/item-info.ts` e `shared/service/api/routes/modules.ts`.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` em `shared/tests/guides.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/guides.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir validação de todos os 84 guias e falha para ID fora dos inventários.

- [x] T002 [TEST] [TDD] [US-002] Criar casos TDD falhando (AC-004, AC-005, AC-006, AC-007) para página própria /inventory/<id>, remoção do ItemDrawer, redirect de ?item=<id> e fallback sem guia em web/tests/item-detail-page.test.tsx — Refs: US-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-004, AC-005, AC-006, AC-007 — Depends: none
  - [x] **PREP**: Ler os cenários AC-004 a AC-007 e o padrão de `web/tests/kit-detail-content.test.tsx`.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` em `web/tests/item-detail-page.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/item-detail-page.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Cobrir guia completo, sem guia, links externos com `rel="noopener"`, ações e Voltar.

- [x] T003 [TEST] [TDD] [US-003] Criar casos TDD falhando (AC-008, AC-009, AC-010) para ficha do item na TUI com seções do guia, rolagem j/k, fallback sem guia e manuais em shared/tests/guides.test.ts — Refs: US-003, FR-006, NFR-001, NFR-002, NFR-003, AC-008, AC-009, AC-010 — Depends: none
  - [x] **PREP**: Ler os cenários AC-008 a AC-010 e `shared/tests/tui-item-info.test.ts`.
  - [x] **EXECUTE**: Escrever os casos TDD com marcadores `SPECSFY:` em `shared/tests/guides.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/guides.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa testes RED.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Cobrir 80×24, 100×30 e 130×40 na TUI e manuais pt-BR e en.

#### Fase 2 — Guias embutidos, API, OpenAPI, CLI e MCP

- [x] T004 [CODE] [US-001] Criar validador JSON e carregador embutido dos 84 guias em shared/guides.ts e arquivo de contrato em shared/ — Refs: US-001, FR-001, NFR-003, AC-001 — Depends: T001, T002, T003
  - [x] **PREP**: Conferir todas as chaves dos 84 JSONs em `shared/guides/` e o padrão de `shared/bundles.ts`.
  - [x] **EXECUTE**: Criar `shared/guides.schema.json` e `shared/guides.ts` com imports estáticos JSON, `guideOf()` e `guideProblems()`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/guides.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera somente dados JSON e tipos.
  - [x] **EVIDENCE**: Registrar arquivos criados e saída dos testes.
  - [x] **IMPROVE**: Garantir falha em `guideProblems` quando algum `id` não existir nos inventários.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","NFR-003","AC-001"],"files":["shared/guides.schema.json","shared/guides.ts"],"commands":[{"run":"bun test shared/tests/guides.test.ts","exit":0}]} -->

- [x] T005 [CODE] [US-001] Expor guide e verify em shared/item-info.ts, GET /api/v1/inventory/:id, OpenAPI, CLI show e MCP item — Refs: US-001, FR-002, NFR-003, AC-002, AC-003 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Revisar `shared/item-info.ts`, `shared/commands/inventory.ts`, `shared/service/api/routes/modules.ts` e `shared/mcp/tools.ts`.
  - [x] **EXECUTE**: Adicionar `verify` e `guide` a `ItemInfo`, incluir seções do guia em `sheetText()` de `show` e atualizar resumos da rota API/OpenAPI e da tool MCP `item`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/guides.test.ts shared/tests/item-info.test.ts shared/tests/item-api-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera somente API, CLI e MCP.
  - [x] **EVIDENCE**: Registrar arquivos alterados e saída dos testes.
  - [x] **IMPROVE**: Conferir retrocompatibilidade quando `guide` é indefinido.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-002","NFR-003","AC-002","AC-003"],"files":["shared/item-info.ts","shared/commands/inventory.ts","shared/service/api/routes/modules.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/guides.test.ts shared/tests/item-info.test.ts shared/tests/item-api-mcp.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T006 [CODE] [US-002] Remover ItemDrawer, redirecionar ?item=<id> e implementar página de detalhe /inventory/<id> com link na DataGrid com coluna ID em web/src/modules/inventory/{ToolPage,ItemPage,InventoryPage,InventoryGrid,RowActions,BundlePage}.tsx — Refs: US-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-004, AC-005, AC-006, AC-007 — Depends: T001, T002, T003, T005
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Revisar `DESIGNSYSTEM.MD`, `INTERFACE.md`, `BundlePage.tsx` e `web/src/styles/app.css`.
  - [x] **EXECUTE**: Criar `ToolPage.tsx`, atualizar `ItemPage.tsx`, remover `ItemDrawer.tsx`, redirecionar `?item=<id>` em `InventoryPage.tsx`, atualizar links da `DataGrid` (coluna ID) e `RowActions.tsx`, atualizar `types.ts`, `web-messages.ts`, `fixtures.ts`, `preview.ts` e `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/item-detail-page.test.tsx web/tests/modules/`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tipografia, foco visível e ausência de overflow em 390, 1366 e 1920 px via `web/dev/preview.ts` para 3 ferramentas (`bat`, `composer`, `build-deps`) em `/tmp/claude-1001/s/553913721093/scratchpad/item-page/`. Ajuste aplicado nos chips de relação (`flex-wrap whitespace-normal`) para eliminar quebra na borda em 1366 px.
  - [x] **EVIDENCE**: Registrar arquivos alterados, testes (71 pass, 0 fail) e 9 capturas aprovadas.
  - [x] **IMPROVE**: Confirmar zero cores literais, zero cartão dentro de cartão e `rel="noopener noreferrer"`.
  <!-- specsfy:evidence {"task":"T006","refs":["US-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-004","AC-005","AC-006","AC-007"],"files":["web/src/modules/inventory/ToolPage.tsx","web/src/modules/inventory/ItemPage.tsx","web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/BundlePage.tsx","web/src/lib/types.ts","web/src/i18n/web-messages.ts","INTERFACE.md"],"commands":[{"run":"bun test web/tests/item-detail-page.test.tsx","exit":0}]} -->

- [x] T007 [CODE] [US-003] Exibir seções do guia na tela de detalhe do item na TUI com rolagem j/k e atualizar manuais das edições em pt-BR e en — Refs: US-003, FR-006, NFR-001, NFR-002, NFR-003, AC-008, AC-009, AC-010 — Depends: T001, T002, T003, T005
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Revisar `shared/tui/screens.ts`, `shared/tui/i18n.ts`, `shared/tests/tui-item-info.test.ts` e manuais afetados.
  - [x] **EXECUTE**: Renderizar as seções do guia na ficha do item na TUI com fallback sem guia e rolagem `j`/`k`; atualizar manuais em pt-BR e en; rodar `bun run docs:coverage`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/guides.test.ts shared/tests/tui-item-info.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros da TUI em 80×24, 100×30 e 130×40 sem corte nem sobreposição.
  - [x] **EVIDENCE**: Registrar arquivos alterados e cobertura de documentação em 100%.
  - [x] **IMPROVE**: Conferir ausência de travessões nos manuais.
  <!-- specsfy:evidence {"task":"T007","refs":["US-003","FR-006","NFR-001","NFR-002","NFR-003","AC-008","AC-009","AC-010"],"files":["shared/tui/screens.ts","shared/tui/i18n.ts","linux/docs/mcp.md","linux/docs/en/mcp.md","linux/docs/tui.md","linux/docs/en/tui.md","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase final — Qualidade e validação

- [x] T008 [TEST] Executar regressão completa, revisão visual e gates finais em web/tests/item-detail-page.test.tsx e shared/tests/guides.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010 — Depends: T006, T007
  - [x] **PREP**: Conferir que todas as tarefas T001–T007 foram concluídas e que arquivos proibidos não foram modificados.
  - [x] **EXECUTE**: Rodar suíte completa de testes, `bun run docs:coverage`, `bun run build`, capturas visuais em 390, 1366 e 1920 px e gates do Specsfy.
  - [x] **VERIFY**: Confirmar zero falhas nos testes da entrega, 100% em `docs:coverage` e build íntegro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas 9 capturas finais em `/tmp/claude-1001/s/553913721093/scratchpad/item-page/`.
  - [x] **EVIDENCE**: Registrar comandos e resultados na spec e no relatório final.
  - [x] **IMPROVE**: Registrar lições aprendidas.
  <!-- specsfy:evidence {"task":"T008","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010"],"files":["shared/tests/guides.test.ts","web/tests/item-detail-page.test.tsx"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T006/T007 → T008.
- Tarefas paralelas: T001, T002 e T003; depois T006 (web) e T007 (TUI e manuais).
- Estratégia de MVP: entregar T004–T007 juntos para manter paridade web/TUI/API/MCP e cobertura de 100% da documentação.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Arquivos JSON de guias em `shared/guides/*.json` (84 ferramentas) mantidos somente leitura.
- Preview server em `web/dev/preview.ts` e Playwright/Chromium para revisão visual.

#### Riscos

- Outro agente trabalha em `web/src/components/ui/tabs.tsx` e telas fora do Inventário: evitar qualquer edição fora do escopo do Inventário e camadas compartilhadas do item.
- `bun run build` regenera `shared/service/web/assets.gen.ts`: restaurar com `git checkout shared/service/web/assets.gen.ts` se mudar.

#### Suposições

- Os 84 arquivos de `shared/guides/*.json` permanecem estáveis durante a execução deste brief.

### 17. Decisões

- **DEC-001**: Embutir os 84 arquivos `shared/guides/*.json` via imports estáticos JSON em `shared/guides.ts` (mesmo padrão de `shared/bundles.ts`), mantendo compatibilidade com `bun build --compile` e verificando completude contra o diretório em teste unitário.
- **DEC-002**: Manter `ItemPage.tsx` como dispatcher em `/inventory/:id`: prefixo `kit-` renderiza `BundlePage`, demais IDs renderizam `ToolPage`.
- **DEC-003**: Passar o endereço de retorno opcional via query `?from=` validada apenas para caminhos internos `/inventory...`, com fallback padrão `/inventory?status=all`.
- **DEC-004**: Layout da página `/inventory/<id>` em grade fluida (`data-layout="fluid"`, `xl:grid-cols-12`): coluna principal `xl:col-span-8` com o guia e coluna lateral `xl:col-span-4` com a ficha técnica e links; quando sem guia, exibe descrição/detalhes e ficha técnica sem blocos vazios.

### 18. Definition of Done

- [x] Todos os 84 guias validados e embutidos em `shared/guides.ts` com `shared/guides.schema.json`.
- [x] `GET /api/v1/inventory/:id`, OpenAPI, CLI `show` e MCP `item` devolvendo `guide` e `verify`.
- [x] `ItemDrawer.tsx` removido, `/inventory/<id>` completo, `/inventory?item=<id>` redirecionando e listas navegando para `/inventory/<id>`.
- [x] Ficha do item na TUI com as mesmas seções do guia e rolagem `j`/`k` em 80×24, 100×30 e 130×40.
- [x] Manuais pt-BR e en atualizados com `bun run docs:coverage` em 100% e suíte de testes sem falhas.
- [x] Revisão visual concluída para 3 ferramentas em 390, 1366 e 1920 px com capturas salvas.
