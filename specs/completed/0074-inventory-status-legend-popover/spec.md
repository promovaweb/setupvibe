# Especificação integrada: Legenda de status do Inventário em popover no cabeçalho

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0074 |
| Slug | 0074-inventory-status-legend-popover |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-10 |
| Effort rationale | Remove o colapsável da legenda de status da faixa de resumo do Inventário, move o gatilho para as ações do PageHeader ao lado de "Ler de novo" com popover ancorado no desktop e painel lateral no celular, garante estabilidade das abas, acessibilidade completa, revisão visual em 390 e 1366 px (claro e escuro), testes TDD e atualização de manuais e capturas. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: tela do Inventário (`InventoryPage`, `StatusLegend`) da interface web autenticada |
| Atualizada em | 2026-12-10 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 10/12/2026 o Luiz pediu, nas palavras dele:

> "na tela de inventário, aquele item 'O que cada status quer dizer', colocar colapsável em outro lugar, ali quebrou a aba."

A captura integral está em `specs/inbox/processed/2026-12-10-055130-legenda-de-status-do-inventario-fora-da-faixa-de-resumo.md`.

Hoje, na tela de Inventário (`web/src/modules/inventory/InventoryPage.tsx`), o botão `LegendToggle` ("O que cada status quer dizer") fica dentro do `aside` da faixa de resumo (`SummaryStrip`), ao lado do chip do sistema (`InventoryIntro`, ex.: "Sistema: debian"), e o conteúdo `StatusLegend` é renderizado no slot `after` da mesma faixa. Ao abrir a legenda, a faixa de resumo cresce verticalmente no fluxo do documento, desloca o layout e quebra as abas (`Tabs`) posicionadas logo abaixo. Além disso, o estado aberto/fechado era salvo em `sv.inv.legend`, podendo reabrir automaticamente sobre o topo da tela.

#### Resultado desejado

1. **Faixa de resumo limpa e estável (`SummaryStrip`)**: o slot `aside` da faixa de resumo exibe apenas o chip do sistema (`InventoryIntro`), sem o botão da legenda, e o slot `after` deixa de ser usado no Inventário. A faixa fica somente com os números e o chip do sistema, alinhada como antes.
2. **Gatilho discreto no cabeçalho da página (`PageHeader`)**: um botão discreto (`variant="ghost"`) com ícone de ajuda (`conceptIcon("legend")`, `CircleHelp`) e rótulo `"O que cada status quer dizer"` (`t("guide.legend")`, envolvido em `ActionText` para compactar no celular preservando o nome acessível) fica nas ações do `PageHeader`, ao lado de `"Ler de novo"`, com `aria-expanded` e `aria-controls` corretos.
3. **Popover ancorado no desktop e painel lateral no celular**: ao ativar o botão, a legenda (`[data-legend]`) abre em sobreposição (`shadow-overlay`, `bg-raised`, `border-rule`) sem alterar o fluxo do documento — popover ancorado à direita do cabeçalho em desktop (`sm:` e acima) e painel lateral direito com fundo `bg-scrim` no celular (`< sm`). Fecha com tecla `Escape`, clique fora (ou no fundo escuro no celular), botão de fechar interno ou novo clique no botão gatilho, sempre devolvendo o foco ao botão gatilho quando fechado por teclado ou pelo botão interno. Começa sempre fechada ao carregar a tela.
4. **Abas e faixa imóveis**: com a legenda fechada ou aberta, a posição vertical e a altura da faixa de resumo e das abas logo abaixo permanecem idênticas (deslocamento 0 px).
5. **Paridade com a TUI preservada**: na TUI (`shared/tui/screens.ts`), a legenda de status continua acessível pela tecla `e` no painel dedicado do Inventário, sem necessidade de alteração.
6. **Documentação, capturas e revisão visual**: `INTERFACE.md`, `DESIGNSYSTEM.MD`, `viewspec/0006-web-inventory/VIEWSPEC.md`, `docs/user/12-servico-web-api-e-mcp.md` (e verificação de equivalentes em `docs/en/`), revisão visual em 390 e 1366 px (claro e escuro, fechada e aberta), `bun run docs:coverage` em 100%, `bun run screenshots` e `bun run validate` com 0 falhas.

#### Métricas de sucesso

- `SummaryStrip` do Inventário contém apenas os números (`[data-strip-figure]`) e `InventoryIntro`, sem botão de legenda e sem `[data-legend]`.
- O botão `"O que cada status quer dizer"` fica dentro de `[data-page-actions]` do `PageHeader` ao lado de `"Ler de novo"`, com `aria-expanded` e `aria-controls` apontando para o `[data-legend]`.
- Abrir e fechar a legenda produz 0 px de variação na geometria da faixa de resumo e das abas (`Tabs`).
- Fechamento funcional por `Escape`, clique fora, botão fechar interno e clique no gatilho, com retorno de foco ao gatilho.
- Zero overflow horizontal em 390 px e 1366 px nos temas claro e escuro (fechada e aberta).
- `bun run docs:coverage` em 100%, `bun run screenshots` e `bun run validate` com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Onde a legenda é renderizada hoje (`web/src/modules/inventory/InventoryPage.tsx`, `StatusLegend.tsx`, `SummaryStrip.tsx`) → `InventoryPage.tsx` linhas 164–171 colocam `LegendToggle` em `SummaryStrip.aside` e `StatusLegend` em `SummaryStrip.after`. Ao expandir, `SummaryStrip` muda de altura no fluxo normal e empurra `<Tabs>` abaixo.
- **R-002**: Stacking context de `PageHeader` e `enter-rise` (`web/src/components/shell/PageHeader.tsx` e `web/src/styles/app.css` linha 4351) → `[data-page] .enter-rise` usa `animation-fill-mode: backwards`, portanto, após a entrada, o `PageHeader` não mantém `transform` nem cria stacking context aprisionador; um popover `absolute top-full right-0 z-50` dentro de um wrapper `relative` nas ações do cabeçalho pinta acima da faixa de resumo e das abas sem precisar alterar `app.css`.
- **R-003**: Paridade na TUI (`shared/tui/screens.ts` linhas 716–727 e `shared/tests/tui-inventory-guide.test.ts`) → A TUI abre e fecha a legenda com a tecla `e`, trocando a área da lista pelo `legendBox` com `guide.legend`, `guide.legendHint` e cada status de `LEGEND_ALWAYS` + `LEGEND_SOMETIMES`. Não há quebra de abas na TUI; a TUI permanece inalterada.
- **R-004**: Testes existentes que consultam a legenda dentro de `summary` → `web/tests/refine.test.tsx` (linhas 290–295, 337–343, 371), `web/tests/bento-stats.test.tsx` (linhas 92–96) e `web/tests/modules/inventory.test.tsx` (linhas 134–165) consultam o botão e `[data-legend]`; os que buscavam `within(summary)` precisarão ser atualizados para refletir a nova posição no cabeçalho (`PageHeader`).
- **R-005**: Documentos que descrevem a legenda na faixa de resumo → `docs/user/12-servico-web-api-e-mcp.md` (linha 466), `DESIGNSYSTEM.MD` (linha 466–467), `INTERFACE.md` (linha 116) e `viewspec/0006-web-inventory/VIEWSPEC.md` (linhas 65–66). Não há menção à legenda da web em `docs/en/`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `.specsfy/Spec.md`, `viewspec/0006-web-inventory/VIEWSPEC.md`.
- `web/src/modules/inventory/InventoryPage.tsx`, `web/src/modules/inventory/StatusLegend.tsx`, `web/src/modules/inventory/InventoryIntro.tsx`, `web/src/modules/inventory/model.ts`.
- `web/src/components/shell/PageHeader.tsx`, `web/src/components/data/SummaryStrip.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/ui/misc.tsx`, `web/src/lib/icons.ts`, `web/src/styles/app.css`.
- `shared/tui/screens.ts`, `shared/tests/tui-inventory-guide.test.ts`.
- `web/tests/refine.test.tsx`, `web/tests/bento-stats.test.tsx`, `web/tests/modules/inventory.test.tsx`.
- `docs/user/12-servico-web-api-e-mcp.md`, `docs/en/`.

#### Documentação consultada

- Fontes locais do repositório, skill `hallmark` (`~/.agents/skills/hallmark/SKILL.md`), skill `setupvibe-docs`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual é o melhor lugar para o controle e o conteúdo da legenda? → **A**: Botão discreto (`variant="ghost"`) com ícone de ajuda (`conceptIcon("legend")`) nas ações do `PageHeader`, ao lado de `"Ler de novo"`, abrindo a legenda em popover ancorado no desktop (`sm:` e acima) e painel lateral direito no celular (`< sm`). Esse posicionamento usa a barra de ações já padronizada do `PageHeader` (com `ActionText` no celular) e mantém a legenda fora do fluxo do documento, garantindo 0 px de deslocamento na faixa de resumo e nas abas.
- **Q**: A legenda deve persistir aberta em `localStorage`? → **A**: Não; sendo uma superfície flutuante (popover/painel), deve sempre iniciar fechada ao abrir a tela para não encobrir a faixa de resumo ou as abas na carga inicial.
- **Q**: A TUI precisa mudar? → **A**: Não; a TUI mantém a tecla `e` e o painel de legenda atuais em `shared/tui/screens.ts`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Remoção de `LegendToggle` e `StatusLegend` dos slots `aside` e `after` de `SummaryStrip` em `web/src/modules/inventory/InventoryPage.tsx`.
- Refatoração de `web/src/modules/inventory/StatusLegend.tsx` para expor o componente de legenda em popover ancorado (desktop) / painel lateral (celular), acionado por botão discreto com ícone de ajuda nas ações do `PageHeader` (ao lado de `"Ler de novo"`), com `aria-expanded`, `aria-controls`, fechamento por `Escape`, clique fora, botão de fechar e toggle, e retorno de foco ao gatilho.
- Testes TDD em `web/tests/inventory-status-legend.test.tsx` com marcadores `SPECSFY:` cobrindo todos os cenários de aceite, e atualização das asserções de posição antiga em `web/tests/refine.test.tsx` e `web/tests/bento-stats.test.tsx`.
- Revisão visual no preview (`web/dev/preview.ts`) em 390 px e 1366 px, temas claro e escuro, legenda fechada e aberta.
- Atualização de `INTERFACE.md`, `DESIGNSYSTEM.MD`, `viewspec/0006-web-inventory/VIEWSPEC.md`, `docs/user/12-servico-web-api-e-mcp.md`, execução de `bun run docs:coverage`, `bun run screenshots` e `bun run validate`.

#### Fora de escopo

- Qualquer alteração em `web/src/components/ui/tabs.tsx` ou nas regras de abas (`.tab-ink`, trilho, `Segmented`) de `web/src/styles/app.css` (outro agente edita abas em paralelo).
- Alterações na TUI (`shared/tui/`), na API ou no serviço HTTP.
- Alterações em `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/`, `shared/service/web/assets.gen.ts` ou build do site.
- Operações de escrita no Git ou alterações no ClickUp.

#### Atores

- **Pessoa administradora**: consulta o significado e a próxima ação de cada status do Inventário a um clique, sem deslocar a faixa de resumo nem quebrar as abas.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre web e TUI: a legenda de status continua disponível tanto na web (botão no `PageHeader` com popover/painel) quanto na TUI (tecla `e` e painel atual em `shared/tui/screens.ts`).
- **PR-002**: Design system Hallmark e tokens de `web/src/styles/app.css`: zero cores literais, zero `transition: all`, superfície de sobreposição com `bg-raised`, `border-rule` e `shadow-overlay`, foco visível imediato (`:focus-visible`), contraste WCAG 2.2 AA e `prefers-reduced-motion` respeitado.
- **PR-003**: Isolamento de arquivos concorrentes: não tocar em `web/src/components/ui/tabs.tsx` nem nas regras de abas de `web/src/styles/app.css`; todo estilo da legenda usa classes utilitárias Tailwind no próprio componente.
- **PR-004**: Documentação e cobertura: `bun run docs:coverage` em 100%, `bun run screenshots` e `bun run validate` com 0 falhas.

### 5. Histórias de usuário

#### US-001 — Legenda de status do Inventário em popover sem deslocar a faixa de resumo nem as abas (P1)

Como pessoa administradora usando a tela de Inventário na interface web, quero abrir a legenda "O que cada status quer dizer" por um botão discreto no cabeçalho da página em um popover (ou painel lateral no celular), para consultar o significado de cada status sem empurrar a faixa de resumo nem quebrar as abas logo abaixo.

**Por que P1**: Pedido direto do proprietário do produto para corrigir a quebra visual das abas causada pela expansão inline da legenda na faixa de resumo.
**Teste independente**: Montar `/inventory`, verificar que `SummaryStrip` tem apenas números e o chip do sistema, abrir e fechar a legenda pelo botão no `PageHeader`, confirmar conteúdo, fechamento por `Escape`/clique fora/toggle, retorno de foco e ausência de deslocamento da faixa e das abas.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001, NFR-002

### 6. Cenários BDD de aceite

#### AC-001 — Faixa de resumo sem legenda e gatilho nas ações do PageHeader

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-001
Feature: Legenda de status do Inventário no cabeçalho

  Scenario: Faixa de resumo exibe apenas números e chip do sistema, enquanto o gatilho da legenda fica no PageHeader
    Given que a pessoa abre a tela de Inventário com itens e sistema detectado
    When a página termina de carregar
    Then a faixa de resumo exibe os números dos status e o chip do sistema
    And a faixa de resumo não contém o botão "O que cada status quer dizer" nem o elemento de legenda
    And o cabeçalho da página exibe o botão "O que cada status quer dizer" com ícone de ajuda ao lado de "Ler de novo"
    And o botão inicia com aria-expanded="false" e aria-controls apontando para a legenda oculta
```

#### AC-002 — Abertura em sobreposição com conteúdo completo e zero deslocamento das abas

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-002
Feature: Legenda de status do Inventário no cabeçalho

  Scenario: Abrir a legenda mostra todos os status esperados em sobreposição sem deslocar faixa ou abas
    Given que a tela de Inventário está aberta com a legenda fechada
    When a pessoa clica no botão "O que cada status quer dizer" no cabeçalho
    Then o botão passa a ter aria-expanded="true"
    And a legenda abre visível fora da faixa de resumo com superfície flutuante (shadow-overlay)
    And exibe o texto de orientação e os cinco status principais mais os status opcionais presentes no escopo com StatusBadge e sem contagens .num
    And a faixa de resumo e a lista de abas logo abaixo mantêm a mesma estrutura e posição sem deslocamento
```

#### AC-003 — Fechamento por Escape, clique fora e novo clique no gatilho com retorno de foco

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-003
Feature: Legenda de status do Inventário no cabeçalho

  Scenario: Fechar a legenda por teclado, clique fora ou botão gatilho restaura estado e foco
    Given que a legenda de status do Inventário está aberta
    When a pessoa pressiona Escape
    Then a legenda fecha com aria-expanded="false" e o foco retorna ao botão gatilho
    When a pessoa abre a legenda novamente e clica fora do popover e do botão
    Then a legenda fecha com aria-expanded="false"
    When a pessoa abre a legenda novamente e clica no próprio botão gatilho
    Then a legenda fecha com aria-expanded="false"
```

#### AC-004 — Responsividade, tokens Hallmark, isolamento de abas e paridade com a TUI

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-004
Feature: Legenda de status do Inventário no cabeçalho

  Scenario: Painel lateral no celular, popover ancorado no desktop, tokens válidos e paridade TUI
    Given a implementação da legenda em StatusLegend.tsx e InventoryPage.tsx
    When inspecionada em 390 px (celular) e 1366 px (desktop), nos temas claro e escuro
    Then o popover usa classes responsivas para painel lateral no celular e popover ancorado no desktop sem overflow horizontal
    And usa apenas tokens do tema sem cores literais nem transition: all e respeita prefers-reduced-motion
    And a legenda na TUI continua acessível pela tecla e sem regressão
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve remover o botão `LegendToggle` e o bloco `StatusLegend` da faixa de resumo (`SummaryStrip`) em `InventoryPage.tsx`, mantendo na faixa apenas as figuras numéricas e o chip do sistema (`InventoryIntro`).
- **FR-002**: O sistema deve posicionar o botão `"O que cada status quer dizer"` com ícone de ajuda (`conceptIcon("legend")`) nas ações do `PageHeader` (ao lado de `"Ler de novo"`), com `aria-expanded` e `aria-controls`, abrindo a legenda em sobreposição (popover ancorado à direita em `sm:` e acima; painel lateral direito com fundo `bg-scrim` abaixo de `sm`), sempre iniciando fechada, fechando com `Escape`, clique fora, botão fechar interno ou novo clique no botão gatilho, e devolvendo o foco ao botão gatilho ao fechar por `Escape` ou pelo botão interno.
- **FR-003**: O sistema deve preservar todo o conteúdo da legenda (`guide.howTo`, os cinco status fixos `installed`, `outdated`, `failed`, `available`, `other` mais os opcionais presentes no escopo com `StatusBadge` e `legend.<status>`, sem elementos `.num`) e manter a paridade com a TUI (`shared/tui/screens.ts`, tecla `e` e painel de legenda atuais).

#### Não funcionais

- **NFR-001**: Abrir ou fechar a legenda não deve causar deslocamento de layout (0 px) na faixa de resumo nem nas abas logo abaixo (`Tabs`), nem gerar overflow horizontal em 390 px e 1366 px (claro e escuro), usando exclusivamente classes Tailwind e tokens existentes sem editar `web/src/components/ui/tabs.tsx` nem regras de abas em `web/src/styles/app.css`. **Verificação**: testes automatizados em `web/tests/inventory-status-legend.test.tsx` e revisão visual via Playwright no preview em 390 e 1366 px (claro e escuro).
- **NFR-002**: O controle e a superfície da legenda devem atender WCAG 2.2 AA (`aria-expanded`, `aria-controls`, nome acessível no celular via `ActionText`, retorno de foco ao gatilho, `:focus-visible` imediato, alvos confortáveis no celular, `prefers-reduced-motion` respeitado) e manter `bun run docs:coverage` em 100%, `bun run screenshots` e `bun run validate` com 0 falhas. **Verificação**: `bun test`, `bun run docs:coverage`, `bun run screenshots` e `bun run validate`.

#### Erros e casos-limite

- **Inventário não suportado ou vazio**: o botão continua seguro quando `scope` está vazio (`legendOf([])` exibe os cinco status fixos sem quebrar); quando `unsupported` é verdadeiro, a legenda pode continuar acessível no cabeçalho ou ser omitida sem erro.
- **Clique dentro do popover**: clicar no texto ou nos selos dentro do popover não deve fechar a legenda (apenas cliques fora do wrapper/popover, no fundo escuro mobile, no botão de fechar ou no botão gatilho).
- **Diálogo modal aberto simultaneamente**: pressionar `Escape` com a legenda aberta fecha apenas a legenda e chama `stopPropagation()` para não disparar atalhos globais da casca.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | Tela web autenticada, popover/painel responsivo e acessibilidade por teclado | specify, implement, validate |
| ui-components | components | Refatoração de `StatusLegend` e composição no `PageHeader` | specify, implement |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a skill especialista no modo indicado.

#### Contexto existente

- Interface web em `web/` (React 19, Tailwind 4, `wouter`, `lucide-react`, testes em `bun test` com Happy DOM e Testing Library).
- `PageHeader` em `web/src/components/shell/PageHeader.tsx` renderiza `actions` dentro de `[data-page-actions]` com suporte a `ActionText` (`max-sm:sr-only`) para ações secundárias no celular.
- `SummaryStrip` em `web/src/components/data/SummaryStrip.tsx` suporta `figures`, `aside` e `after` (este último deixa de ser passado pelo Inventário).
- `web/src/styles/app.css` define `[data-page] .enter-rise` com `animation-fill-mode: backwards`, permitindo que overlays posicionados em `PageHeader` apareçam acima das seções seguintes.

#### Arquitetura e módulos

- **`web/src/modules/inventory/StatusLegend.tsx`**: passa a exportar `StatusLegendPopover` (mantendo `StatusLegend` como corpo interno ou composição limpa) que encapsula estado `open` (iniciando `false`), refs do wrapper e do botão gatilho, ouvintes de `mousedown`/`keydown` (`Escape`), botão `Button` (`variant="ghost"`) com `LegendIcon` (`conceptIcon("legend")`) + `ActionText` (`t("guide.legend")`), `aria-expanded` e `aria-controls`, backdrop mobile (`sm:hidden fixed inset-0 z-40 bg-scrim`) e contêiner `[data-legend]` posicionado como popover ancorado no desktop (`sm:absolute sm:top-full sm:right-0 sm:mt-2 sm:w-[min(42rem,calc(100vw-2rem))]`) e painel lateral direito no celular (`max-sm:fixed max-sm:inset-y-0 max-sm:right-0 max-sm:w-[min(22rem,100vw)] max-sm:rounded-none max-sm:border-y-0 max-sm:border-r-0`).
- **`web/src/modules/inventory/InventoryPage.tsx`**: coloca `<StatusLegendPopover items={scope} />` dentro de `PageHeader.actions` ao lado do botão `"Ler de novo"`, e remove `LegendToggle`, `useLegend`, `legendId` e `after={<StatusLegend ... />}` da `SummaryStrip`, deixando `aside={<InventoryIntro system={data.data?.system ?? null} />}`.

#### Migrations

- Não aplicável (mudança puramente na camada de interface web).

#### Models

- `web/src/modules/inventory/model.ts` permanece inalterado (`legendOf` e `toneOf` continuam sendo reutilizados).

#### Controllers e casos de uso

- Não aplicável (nenhuma rota da API ou comando CLI muda).

#### Views e experiência

- `web/src/modules/inventory/InventoryPage.tsx` e `web/src/modules/inventory/StatusLegend.tsx`: experiência de sobreposição limpa, sem deslocamento de layout, com foco visível e fechamento completo por teclado e ponteiro.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0074-inventory-status-legend-popover/
  spec.md
web/src/modules/inventory/
  StatusLegend.tsx
  InventoryPage.tsx
web/tests/
  inventory-status-legend.test.tsx
  refine.test.tsx
  bento-stats.test.tsx
docs/user/
  12-servico-web-api-e-mcp.md
INTERFACE.md
DESIGNSYSTEM.MD
viewspec/0006-web-inventory/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| StatusLegendState | Estado local em `StatusLegendPopover` | `open: boolean` (inicia `false`), `items: readonly InventoryItem[]` | Consome `legendOf(items)` e `toneOf(status)` de `model.ts` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| StatusLegendState | Fechada (`open = false`) | Clique no botão gatilho | Aberta (`open = true`) | `aria-expanded="true"`, `[data-legend]` visível em sobreposição, 0 px de deslocamento em `SummaryStrip` e `Tabs` |
| StatusLegendState | Aberta (`open = true`) | Tecla `Escape` ou botão fechar interno | Fechada (`open = false`) | `aria-expanded="false"`, `[data-legend]` oculto, foco retorna ao botão gatilho |
| StatusLegendState | Aberta (`open = true`) | Clique fora ou novo clique no botão gatilho | Fechada (`open = false`) | `aria-expanded="false"`, `[data-legend]` oculto |

#### Migração e retenção

- Não aplicável (`sv.inv.legend` deixa de ser lido/gravado; dados antigos no `localStorage` do navegador são simplesmente ignorados).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — tela do Inventário (`/inventory`) na interface web autenticada.

#### Stack e convenções de interface

- React 19, TypeScript, Tailwind 4, `wouter`, `lucide-react` via mapa central `web/src/lib/icons.ts`, primitives em `web/src/components/ui/` (`Button`), tokens em `web/src/styles/app.css`. Testes de componente com `bun test`, Happy DOM e `@testing-library/react`.

#### Telas e responsabilidades

- **Inventário (`/inventory`)** — [viewspec/0006-web-inventory/VIEWSPEC.md](../../../viewspec/0006-web-inventory/VIEWSPEC.md): pessoa administradora consulta pacotes/ferramentas, abre a legenda de status pelo cabeçalho sem deslocar a faixa de resumo nem as abas, e executa operações de instalar/atualizar/remover.

#### Fluxo de informação e navegação

- A pessoa acessa `/inventory` pelo menu lateral (`AppSidebar` → `Inventário`, tecla `2`), vê o `Breadcrumb` no `TopBar` (`<edição> / <hostname> / Inventário`), o `PageHeader` com ações (`O que cada status quer dizer` e `Ler de novo`), a faixa de resumo (`SummaryStrip`) com números e chip do sistema, e logo abaixo as abas (`Tabs`) de Pacotes e filtros de status.

#### Menus e navegação principal

- **Menu**: `AppSidebar` — **Rótulo**: `Inventário` — **Destino**: `/inventory`. Nenhuma rota ou item de menu muda.

#### Formulários e ações

- Ação secundária no `PageHeader`: botão `"O que cada status quer dizer"` (`variant="ghost"`, ícone `CircleHelp` de `conceptIcon("legend")`, texto em `ActionText`) posicionado ao lado de `"Ler de novo"`. Abre popover ancorado (desktop) ou painel lateral direito (celular) sem formulário.

#### Composição e disposição

- `PageHeader` no topo com título, descrição e `[data-page-actions]` contendo `StatusLegendPopover` e o botão `"Ler de novo"`.
- `SummaryStrip` logo abaixo com os números de status (e Kits quando aplicável) e `InventoryIntro` no `aside` (sem `after`).
- `Tabs` imediatamente abaixo da faixa de resumo, imune ao estado da legenda.
- No celular (390 px), o botão no cabeçalho compacta para ícone com nome acessível (`ActionText`), mantendo a linha de ações limpa, e a legenda abre como painel lateral direito com `bg-scrim` e rolagem interna.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário | `StatusLegendPopover` | Botão gatilho no cabeçalho e popover/painel lateral da legenda de status | `web/src/modules/inventory/StatusLegend.tsx` | `Button`, `ActionText`, `StatusBadge` | shadcn/ui + próprio | Refatoração de `StatusLegend` existente para sobreposição fora da faixa de resumo |
| Inventário | `InventoryPage` | Composição da tela com legenda no `PageHeader` e `SummaryStrip` limpa | `web/src/modules/inventory/InventoryPage.tsx` | `PageHeader`, `SummaryStrip`, `InventoryIntro`, `StatusLegendPopover` | próprio | Atualização da composição existente |

#### Estados e acessibilidade

- Estados da legenda: fechada (inicial, `hidden`), aberta (popover ancorado no desktop / painel lateral com scrim no celular), escopo vazio (exibe os 5 status fixos), escopo com status raros (inclui `system`, `gui`, `init`, `unavailable` quando presentes).
- Acessibilidade: `aria-expanded`, `aria-controls`, `role="region"` com `aria-label={t("guide.legend")}`, botão interno de fechar com `aria-label={t("act.close")}`, fechamento por `Escape` com retorno de foco ao gatilho, `:focus-visible` imediato, `motion-safe` nas transições e `Breadcrumb` intacto no shell.

#### Contrato CRUD

- **Operações**: consultar
- A tela de Inventário reutiliza o mesmo `PageHeader` compartilhado da web autenticada.
- **consultar**: botão no `PageHeader` da tela de Inventário para consultar o detalhe dos status em popover ancorado ou painel lateral — Tarefa: T005

Listar, criar, editar e apagar não são alterados por esta spec.

#### Revisão visual durante o desenvolvimento

- Revisão visual obrigatória via Playwright no preview `web/dev/preview.ts` (porta livre entre 7950 e 7999) em 390 px e 1366 px, temas claro e escuro, legenda fechada e aberta, conferindo bordas, espaçamentos, margens, padding e tipografia do sistema, com capturas salvas em `/tmp/claude-1001/s/553913721093/scratchpad/legenda/` e checagem de deslocamento 0 px da faixa e das abas, contraste e overflow horizontal.

#### APIs expostas

- Nenhuma rota de API alterada.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Fontes locais do repositório (`web/src/lib/api.ts`).

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: testes de componente em `web/tests/inventory-status-legend.test.tsx` (Happy DOM + Testing Library) verificando posição no cabeçalho, ausência na faixa de resumo, abertura/fechamento, conteúdo dos status, retorno de foco, estabilidade da faixa/abas e conformidade com tokens/isolamento.
- **Integração/contrato**: suíte existente `web/tests/modules/inventory.test.tsx`, `web/tests/refine.test.tsx`, `web/tests/bento-stats.test.tsx` e `shared/tests/tui-inventory-guide.test.ts`.
- **BDD/aceite**: cenários `AC-001` a `AC-004` da seção 6 orientam os casos TDD com marcadores `SPECSFY:` próprios.
- **Runner TDD**: `bun test` (runner oficial do repositório).
- **E2E**: revisão visual automatizada via Playwright contra `web/dev/preview.ts` em 390 px e 1366 px (claro e escuro, fechada e aberta), medindo também `getBoundingClientRect()` da faixa de resumo e das abas.
- **Verificação manual**: inspeção das capturas geradas em `/tmp/claude-1001/s/553913721093/scratchpad/legenda/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-001 | AC-001 na seção 6 | Caso 1 em `web/tests/inventory-status-legend.test.tsx` com marcador `SPECSFY: SPEC-0074 AC-001 ...` | `bun test web/tests/inventory-status-legend.test.tsx` → FAIL (botão ainda em `[data-inv-summary]`) | `bun test web/tests/inventory-status-legend.test.tsx` → PASS (4 pass, 0 fail) | `bun test --timeout 30000 < /dev/null` → 1702 pass, 0 fail |
| US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-002 | AC-002 na seção 6 | Caso 2 em `web/tests/inventory-status-legend.test.tsx` com marcador `SPECSFY: SPEC-0074 AC-002 ...` | `bun test web/tests/inventory-status-legend.test.tsx` → FAIL (botão ausente em `[data-page-actions]`) | `bun test web/tests/inventory-status-legend.test.tsx` → PASS (4 pass, 0 fail) | `bun test --timeout 30000 < /dev/null` → 1702 pass, 0 fail |
| US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-003 | AC-003 na seção 6 | Caso 3 em `web/tests/inventory-status-legend.test.tsx` com marcador `SPECSFY: SPEC-0074 AC-003 ...` | `bun test web/tests/inventory-status-legend.test.tsx` → FAIL (botão ausente em `[data-page-actions]`) | `bun test web/tests/inventory-status-legend.test.tsx` → PASS (4 pass, 0 fail) | `bun test --timeout 30000 < /dev/null` → 1702 pass, 0 fail |
| US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-004 | AC-004 na seção 6 | Caso 4 em `web/tests/inventory-status-legend.test.tsx` com marcador `SPECSFY: SPEC-0074 AC-004 ...` | `bun test web/tests/inventory-status-legend.test.tsx` → FAIL (botão ausente em `[data-page-actions]`) | `bun test web/tests/inventory-status-legend.test.tsx` → PASS (4 pass, 0 fail) | `bun test --timeout 30000 < /dev/null` → 1702 pass, 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-001 | AC-002 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-001 | AC-003 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-001 | AC-004 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-002 | AC-001 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-002 | AC-002 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-002 | AC-003 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-002 | AC-004 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-003 | AC-001 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-003 | AC-002 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-003 | AC-003 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| FR-003 | AC-004 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-001 | AC-001 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-001 | AC-002 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-001 | AC-003 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-001 | AC-004 | Unidade + Visual | `web/tests/inventory-status-legend.test.tsx` + Playwright preview | Passed: Playwright preview em 390/1366 claro/escuro (0 px shift, 0 overflow) |
| NFR-002 | AC-001 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-002 | AC-002 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-002 | AC-003 | Unidade | `web/tests/inventory-status-legend.test.tsx` | Passed: `bun test web/tests/inventory-status-legend.test.tsx` (4 pass, 0 fail) |
| NFR-002 | AC-004 | Suíte completa | `bun run docs:coverage`, `bun run screenshots`, `bun run validate` | Passed: `docs:coverage` 100%, `screenshots` 390 PNGs, `typecheck` + `bun test --timeout 30000 < /dev/null` (1702 pass, 0 fail) + `build` ok |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0074 --project .`
- **Achados**: 0 erros, 0 avisos (1 US, 3 FR, 2 NFR, 4 AC, 3 DEC).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0074 --project .`
- **Achados**: 0 erros; 4 casos TDD em `web/tests/inventory-status-legend.test.tsx` em RED válido (0 pass, 4 fail).

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate trace 0074 --project . && /home/luizeof/hub/specsfy-cli/dist/specsfy gate acceptance 0074 --project .`
- **Achados**: 10/10 IDs cobertos, 0 falhas em `bun test --timeout 30000 < /dev/null` (1702 pass, 9 skip), `bun run docs:coverage` em 100%, `bun run screenshots` (390 capturas) e `bun run build` concluído (`dist/setupvibe`).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o teste de faixa de resumo limpa e gatilho no PageHeader em web/tests/inventory-status-legend.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e confirmar seletores de `PageHeader` e `SummaryStrip`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0074 AC-001 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002`.
  - [x] **VERIFY**: RED observado com `bun test web/tests/inventory-status-legend.test.tsx` (exit 1; botão ainda em `[data-inv-summary]`).
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa teste automatizado.
  - [x] **EVIDENCE**: Comando `bun test web/tests/inventory-status-legend.test.tsx` → 0 pass, 4 fail.
  - [x] **IMPROVE**: Uso de comparação booleana `=== null` para evitar serialização circular no Happy DOM em falha.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o teste de abertura em sobreposição com conteúdo completo e estabilidade da faixa/abas em web/tests/inventory-status-legend.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 e confirmar os status obrigatórios e opcionais.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0074 AC-002 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002`.
  - [x] **VERIFY**: RED observado com `bun test web/tests/inventory-status-legend.test.tsx` (exit 1; botão ausente em `[data-page-actions]`).
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa teste automatizado.
  - [x] **EVIDENCE**: Comando `bun test web/tests/inventory-status-legend.test.tsx` → 0 pass, 4 fail.
  - [x] **IMPROVE**: Snapshot de `innerHTML` de `[data-inv-summary]` e `[data-page-tabs]` antes e depois da abertura.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o teste de fechamento por Escape, clique fora e toggle com retorno de foco em web/tests/inventory-status-legend.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 e confirmar regras de teclado e foco.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0074 AC-003 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002`.
  - [x] **VERIFY**: RED observado com `bun test web/tests/inventory-status-legend.test.tsx` (exit 1; botão ausente em `[data-page-actions]`).
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa teste automatizado.
  - [x] **EVIDENCE**: Comando `bun test web/tests/inventory-status-legend.test.tsx` → 0 pass, 4 fail.
  - [x] **IMPROVE**: Cobertura explícita de clique interno (mantém aberto) e retorno de foco ao gatilho.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o teste de responsividade, tokens Hallmark e paridade TUI em web/tests/inventory-status-legend.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-004 e confirmar tokens e classes responsivas.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0074 AC-004 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002`.
  - [x] **VERIFY**: RED observado com `bun test web/tests/inventory-status-legend.test.tsx` (exit 1; botão ausente em `[data-page-actions]`).
  - [x] **VISUAL**: Não aplicável porque a tarefa só materializa teste automatizado.
  - [x] **EVIDENCE**: Comando `bun test web/tests/inventory-status-legend.test.tsx` → 0 pass, 4 fail.
  - [x] **IMPROVE**: Verificação de que `sv.inv.legend` legado não reabre o popover na carga inicial.

#### Fase 2 — US-001 Legenda de status em popover no cabeçalho (P1)

**Objetivo**: Remover a legenda da faixa de resumo e movê-la para um popover ancorado / painel lateral acionado nas ações do `PageHeader`, preservando abas, faixa, acessibilidade e paridade TUI.
**Teste independente**: `bun test web/tests/inventory-status-legend.test.tsx web/tests/modules/inventory.test.tsx web/tests/refine.test.tsx web/tests/bento-stats.test.tsx`

- [x] T005 [CODE] [US-001] Refatorar StatusLegend na tela de Inventário em botão no PageHeader e popover/painel lateral para consultar detalhe dos status em web/src/modules/inventory/StatusLegend.tsx e web/src/modules/inventory/InventoryPage.tsx — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004 — Depends: T001, T002, T003, T004
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmado RED em `web/tests/inventory-status-legend.test.tsx` e isolamento de `tabs.tsx` e `app.css`.
  - [x] **EXECUTE**: Implementado `StatusLegendPopover` em `web/src/modules/inventory/StatusLegend.tsx`, movido gatilho para `PageHeader.actions` em `web/src/modules/inventory/InventoryPage.tsx`, removida legenda da `SummaryStrip` e atualizadas asserções antigas em `web/tests/refine.test.tsx`, `web/tests/bento-stats.test.tsx`, `web/tests/semantic-icons.test.tsx` e `web/tests/redesign.test.tsx`.
  - [x] **VERIFY**: `bun test web/tests/inventory-status-legend.test.tsx` → 4 pass, 0 fail.
  - [x] **VISUAL**: Revisão visual via Playwright no preview (`web/dev/preview.ts`, porta 7963) em 390 px e 1366 px, temas claro e escuro, legenda fechada e aberta (`/tmp/claude-1001/s/553913721093/scratchpad/legenda/`): 0 px de deslocamento em `SummaryStrip` e `Tabs`, 0 overflow horizontal, bordas, espaçamentos, margens, padding e tipografia conferidos; 2 achados corrigidos durante a revisão (ícone `X` no botão fechar e `top-(--topbar)` no painel lateral mobile).
  - [x] **EVIDENCE**: GREEN nos testes focais e 8 capturas validadas.
  - [x] **IMPROVE**: Correção imediata dos 2 achados visuais antes do fechamento.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004"],"files":["web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/InventoryPage.tsx","web/tests/inventory-status-legend.test.tsx","web/tests/refine.test.tsx","web/tests/bento-stats.test.tsx","web/tests/semantic-icons.test.tsx","web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/inventory-status-legend.test.tsx","exit":0}]} -->

**Checkpoint**: Tela de Inventário com legenda no cabeçalho, faixa de resumo limpa e abas imóveis verificadas em testes e capturas.

#### Fase final — Documentação, capturas e qualidade

- [x] T006 [TEST] Atualizar documentação, gerar capturas oficiais e executar validação completa em docs/user/12-servico-web-api-e-mcp.md, INTERFACE.md, DESIGNSYSTEM.MD e viewspec/0006-web-inventory/VIEWSPEC.md — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004 — Depends: T005
  - [x] **PREP**: Conferidas referências à legenda nos manuais e no viewspec.
  - [x] **EXECUTE**: Atualizados `docs/user/12-servico-web-api-e-mcp.md` (sem travessão), `INTERFACE.md`, `DESIGNSYSTEM.MD` e `viewspec/0006-web-inventory/VIEWSPEC.md`; executados `bun run docs:coverage` (100%), `bun run screenshots` (390 capturas), `bun run typecheck`, `bun test --timeout 30000 < /dev/null` (1702 pass, 9 skip, 0 fail) e `bun run build` (`dist/setupvibe`); conferido `shared/service/web/assets.gen.ts` limpo.
  - [x] **VERIFY**: 100% em `docs:coverage`, 0 falhas em `typecheck`/`test`/`build` e todos os gates Specsfy aprovados.
  - [x] **VISUAL**: Revisadas as 8 capturas finais do preview em 390 e 1366 px (claro e escuro, fechada e aberta) conferindo bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Comandos registrados nas seções 11–13 e capturas em `/tmp/claude-1001/s/553913721093/scratchpad/legenda/`.
  - [x] **IMPROVE**: Uso de `< /dev/null` no `bun test` evita travamento em teste de prompt síncrono sob pipe.
  <!-- specsfy:evidence {"task":"T006","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004"],"files":["docs/user/12-servico-web-api-e-mcp.md","INTERFACE.md","DESIGNSYSTEM.MD","viewspec/0006-web-inventory/VIEWSPEC.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run typecheck && bun test --timeout 30000 < /dev/null && bun run build","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003/T004 → T005 → T006.
- Tarefas paralelas: T001, T002, T003 e T004 (todas em `web/tests/inventory-status-legend.test.tsx`).
- Estratégia de MVP: US-001 entrega o comportamento completo em uma única fatia coesa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma dependência externa; usa primitives e tokens já presentes em `web/src/`.

#### Riscos

- Conflito de edição com agente paralelo trabalhando em `tabs.tsx` e `app.css` → mitigado não tocando em nenhum arquivo de abas nem em `app.css`, usando somente classes Tailwind nos componentes do Inventário.
- Popover cortado ou atrás de elementos com `enter-rise` → mitigado pelo `animation-fill-mode: backwards` já existente e verificado visualmente via Playwright em 390 e 1366 px.

#### Suposições

- O botão de legenda no cabeçalho usa `ActionText` (como `"Ler de novo"`) para manter a barra de ações em uma única linha no celular (390 px), preservando o nome acessível completo `"O que cada status quer dizer"`.

### 17. Decisões

- **DEC-001**: Mover o gatilho da legenda para `PageHeader.actions` (ao lado de `"Ler de novo"`) abrindo em popover ancorado no desktop e painel lateral no celular — evita deslocar a faixa de resumo e as abas logo abaixo, reaproveita o padrão de ações do cabeçalho e respeita as regras Hallmark de sobreposição (`shadow-overlay`).
- **DEC-002**: Iniciar a legenda sempre fechada (sem persistência em `sv.inv.legend`) — uma superfície flutuante não deve encobrir o conteúdo principal automaticamente ao abrir a tela.
- **DEC-003**: Manter a TUI inalterada — a TUI já exibe a legenda em painel dedicado pela tecla `e` sem quebrar navegação ou abas.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
