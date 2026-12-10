# Especificação integrada: Ícones semânticos nas telas web e TUI

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0071 |
| Slug | 0071-semantic-screen-icons |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Mapa semântico unificado web/TUI, extensão de componentes compartilhados e aplicação consistente nas telas web e TUI fora da segunda passada, com revisão visual e testes TDD. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim |
| Atualizada em | 2026-12-10 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Pedido do Luiz em 2026-12-09 (captura `specs/inbox/processed/2026-12-09-200149-icones-semanticos-nas-telas-web-e-tui.md`): "usar mais ícones nas telas, tem telas com poucos ícones, representar muito bem os ícones."

No levantamento das telas atuais na web (via preview `web/dev/preview.ts`) e na TUI, diversas regiões estruturais exibem apenas texto corrido ou rótulos crus sem apoio visual semântico:

- **Cabeçalhos de tela (`PageHeader`)**: nenhum `<h1>` de módulo na web exibe o ícone do módulo ao lado do título.
- **Faixas de métricas (`SummaryStrip`) e medidores (`MeterRow`)**: os rótulos das figuras (CPU, Carga, Memória, Swap, Temperatura, Ligada há, Contas, Administradores, Grupo docker, Pendências, Problemas, Avisos, Em ordem, Estado, IP, Tailnet, Chave expira, Ativas, Paradas, Versão da API, Endereço base) não possuem ícones.
- **Submenus da barra lateral (`AppSidebar`) e abas (`ViewTabs`, `Tabs`)**: as visões filhas de Máquina, Tailscale, Docker e Configurações, bem como as abas internas de Usuários, Doctor e QEMU, não têm ícones representativos.
- **Cabeçalhos de detalhes (`DetailPanel`), alternadores (`AccessToggles`) e botões de erro (`ErrorNote`)**: faltam ícones em `DetailPanel`, nos switches de API/Docker em Configurações (`SwitchRow` já suporta `icon`), no botão "Tentar de novo" de `ErrorNote`, no selo "seguro" do Doctor, nos itens de lista de execuções em Logs, no diretório home dos cards de Usuário e nos painéis de Migração (`PanelTitle` sem `PanelHeader`).
- **TUI**: `shared/tui/migrate.ts` (Encontrado, O que muda, Plano, Nada a migrar), `shared/tui/accounts.ts` (Contas), `shared/tui/virtual.ts` (VMs/Distros, Detalhes, Ações, Plano) não usam ícones nos títulos de painel; `shared/tui/docker.ts` repete o mesmo ícone `docker` para todas as 5 coleções; `shared/tui/tailscale.ts` reutiliza `details`/`services` para Funnel, Configurações, Diagnóstico e Plano; `shared/tui/machine.ts` usa `logs` para Histórico.
- **Falta de mapa centralizado na web**: ícones `lucide-react` estão importados diretamente em cada tela sem um catálogo semântico único que garanta o mesmo ícone para o mesmo conceito em todo o produto.

Acréscimos do Luiz em 2026-12-09 (incorporados à mesma spec):
- **Abas em pills**: "quero abas no formato de pills, com motion na navegação, ícones, um pouco maiores." Atualmente `Tabs` usa linha inferior fina e `Segmented` usa cantos `rounded-md`; na TUI as abas de Docker, Tailscale e Máquina são texto simples sem ícone.
- **Divisor abaixo do título da página**: "coloque um divisor para a barra do título e o início da página." Atualmente `PageHeader` não separa o bloco do título do conteúdo/abas por uma linha divisória de borda a borda, nem a barra de título de módulo na TUI possui linha separadora abaixo.
- **Segunda passada dos ícones (Brief 46, 2026-12-09)**: "aplique o mapa central (`web/src/lib/icons.ts` e `shared/tui/icons.ts`) ao Inventário (`web/src/modules/inventory/**`: lista, filtros, cartões de kit, página do kit, página da ferramenta `ToolPage.tsx`, barra de seleção, legenda de estados) e ao Painel (`web/src/features/dashboard/**` e `HomeSections`: títulos de seção, cabeçalhos de card, métricas). Na TUI, o equivalente no Inventário, nos kits, na ficha do item e na Home. Mesmo ícone para o mesmo conceito; acrescente conceitos ao mapa central quando faltar. Ícone decorativo com `aria-hidden`."
- **Aba ativa em destaque, largura total e sem fundo nas inativas (Brief 46, acréscimos do Luiz em 2026-12-09)**:
  - "usar as cores primárias e secundárias nas abas ativas, a cor em destaque no background" e "mostrar melhor qual aba está ativa": pill ativa em `--color-accent-fill` com texto e ícone em `--color-accent-ink`, contador da aba ativa em `--color-secondary` / `--color-secondary-ink` (com contraste AA nos 21 temas, claro e escuro), peso forte + `aria-selected` e indicador deslizante por `transform`/`opacity`. Na TUI, chip ativo com fundo de destaque do tema e inativos sem fundo.
  - "usar a largura total para abas": trilho `Tabs` ocupa toda a largura da área de conteúdo com pills dividindo o espaço igualmente e rótulos centralizados (e rolagem horizontal no celular em 390 px); `Segmented` dentro de cards mantém largura pelo conteúdo.
  - "acho que podemos não ter background nas abas, apenas na ativa": trilho sem `bg-well`, abas inativas sem fundo (texto e ícone neutros com hover sutil) em `Tabs`, `Segmented` e chips da TUI.
- **Bordas finas no container e em cada aba (Brief 50, pedido do Luiz em 2026-12-10)**: "melhorar as abas, colocar uma borda fina no container da aba e uma borda em linha bem fina com baixo contraste em cada aba."
  - Container (trilho) de `Tabs` e `Segmented`: borda fina de 1 px (`border-rule`), `rounded-full`, fundo transparente e padding interno pequeno (`p-1`).
  - Cada aba inativa: borda de 1 px de baixo contraste (`--color-rule-soft`, definida nos 21 temas claro e escuro), sem fundo, ganhando contraste no hover (`hover:border-rule`).
  - Aba ativa: fundo em `--color-accent-fill`, contador em `--color-secondary`/`--color-secondary-ink` e borda acompanhando o destaque (`border-accent-fill`, sem borda suave sobreposta).
  - Espaço pequeno entre abas (`gap-1.5`) para as bordas não se encostarem; largura total, ícones, movimento do indicador e rolagem horizontal em 390 px preservados.
  - TUI: as faixas de abas em `docker.ts`, `tailscale.ts` e `machine.ts` usam `TextRenderable` de linha única (`height: 1`); molduras em caixa exigiriam 3 linhas e não cabem nos tamanhos de referência (80×24), portanto a TUI não muda (DEC-007).

#### Resultado desejado

Todas as telas da web e da TUI em escopo exibem ícones semânticos bem escolhidos, consistentes e acessíveis — vindos de um mapa centralizado conceito → ícone na web (`web/src/lib/icons.ts` sobre `lucide-react`) e na TUI (`shared/tui/icons.ts` com reserva em símbolos simples e ASCII) — facilitando a leitura rápida de módulos, seções, métricas, abas, listas, ações e estados sem poluição visual.

#### Métricas de sucesso

- 100% dos conceitos compartilhados entre telas usam o mapa centralizado `web/src/lib/icons.ts` na web e `shared/tui/icons.ts` na TUI.
- 100% das chaves `NERD` em `shared/tui/icons.ts` possuem reserva em `PLAIN` e reserva segura para `TERM=dumb`.
- Zero novas dependências adicionadas ao `package.json`.
- 100% dos ícones decorativos levam `aria-hidden="true"` e botões somente com ícone mantêm nome acessível.
- `bun run validate`, `bun run screenshots` e `bun run docs:coverage` (100%) passam sem falhas, e todas as capturas antes/depois em 1366 px (e 390 px nas telas densas) confirmam alinhamento sem estouro horizontal.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Levantamento de todas as telas da web via `web/dev/preview.ts` (porta 7937) em 1366×768 e 390×844 e inspeção de todos os arquivos em `web/src/` e `shared/tui/` → identificadas as lacunas exatas de ícones por tela e por componente compartilhado, bem como a ausência de um módulo central de mapa conceito → ícone na web.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `linux/docs/tui.md`, `shared/tui/icons.ts`, `shared/tests/tui-icons.test.ts`, `web/src/app/modules.ts` e capturas antes em `/tmp/claude-1001/s/553913721093/scratchpad/icones/antes/`.

#### Documentação consultada

- `DESIGNSYSTEM.MD` (v3.2.0, 2026-12-09), `INTERFACE.md`, `VIEWSPEC.md`, `linux/docs/tui.md` (seção Ícones com reserva).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Quais telas ficam para uma segunda passada para evitar conflito com outros agentes em execução? → **A**: Inventário (`web/src/modules/inventory/**`, `shared/tui/bundles.ts`, ficha do item na TUI) e Painel (`web/src/features/dashboard/**`) ficam explicitamente registrados para a segunda passada, sem alteração nos arquivos em uso por outros agentes nem nos arquivos `web/src/i18n/web-messages.ts` e `shared/tui/i18n.ts`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Módulo central `web/src/lib/icons.ts` mapeando conceitos de domínio (`ConceptId`) para ícones `lucide-react`.
- Extensão de `shared/tui/icons.ts` com os mesmos conceitos semânticos, mantendo paridade `NERD` ↔ `PLAIN` e reserva ASCII em `TERM=dumb`.
- Suporte opcional a ícones semânticos em componentes compartilhados da web: `PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`, `AppSidebar` (submenus), `ViewTabs` e `NavView` (`web/src/app/modules.ts`).
- Aplicação dos ícones semânticos nas telas web: **Máquina** (todas as 7 visões), **Usuários** (lista, cards, detalhe, novo usuário), **Doctor**, **Logs**, **Tailscale** (todas as 7 visões), **Docker** (todas as 5 coleções), **QEMU**, **Sobre**, **Migração**, **Configurações** (todas as 4 visões) e **API**.
- Aplicação dos ícones semânticos nas telas TUI: **Migração** (`shared/tui/migrate.ts`), **Contas** (`shared/tui/accounts.ts`), **QEMU/WSL** (`shared/tui/virtual.ts`), **Docker** (`shared/tui/docker.ts`), **Tailscale** (`shared/tui/tailscale.ts`), **Máquina** (`shared/tui/machine.ts`), **Serviço** (`shared/tui/service.ts`) e **Logs/Usuários** em `shared/tui/screens.ts` (fora da seção do Inventário/ficha do item).
- Testes TDD com marcadores `SPECSFY:` cobrindo mapa web, mapa TUI (Nerd/Plain/ASCII), renderização de ícones e acessibilidade (`aria-hidden`).
- Abas em formato pill (`web/src/components/ui/tabs.tsx` e `Segmented` em `web/src/components/ui/misc.tsx`) um pouco maiores, com ícones semânticos, indicador deslizante via `transform`/`opacity`, entrada animada de `TabPanel` e versão parada em `prefers-reduced-motion: reduce`; chips com ícones nas abas da TUI (`docker.ts`, `tailscale.ts`, `machine.ts`).
- Divisor fino de borda a borda em `PageHeader.tsx` (`border-rule`, entre o bloco do título e as abas/conteúdo) e linha separadora abaixo da barra de título de módulo na TUI (`shared/core/tui/index.ts`).
- **Segunda passada (Brief 46)**: aplicação do mapa central `web/src/lib/icons.ts` ao Inventário (`web/src/modules/inventory/**`: lista, filtros, `SummaryStrip`, cartões de kit, página do kit `BundlePage.tsx`, página da ferramenta `ToolPage.tsx`, barra de seleção `SelectionBar.tsx`, legenda de estados `StatusLegend.tsx`, `InventoryIntro.tsx`, `RowActions.tsx`, `categoryIcon.tsx`, `bundles.ts`) e ao Painel (`web/src/features/dashboard/**`: `homeSections.ts`, `HomeSections.tsx`, `SectionCards.tsx`, `LiveGauges.tsx`, `NextStepBanner.tsx`, `ModuleBento.tsx`); e do mapa `shared/tui/icons.ts` na TUI no Inventário, nos kits (`shared/tui/bundles.ts`), na ficha do item (`shared/tui/screens.ts`) e na Home (`shared/tui/home.ts`).

#### Fora de escopo

- `shared/guides/**`, `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER` e `ebook/`.
- Adição de novas bibliotecas de ícones ou uso de emojis como ícones.

#### Atores

- **Administrador / Desenvolvedor**: opera o SetupVibe 2 via interface web ou TUI e depende de pistas visuais consistentes para localizar métricas, módulos, ações e estados rapidamente.

### 4. Princípios e restrições do projeto

- **PR-001**: Usar exclusivamente `lucide-react` na web (já instalado) e `shared/tui/icons.ts` na TUI; nenhuma nova dependência.
- **PR-002**: O mesmo conceito usa sempre o mesmo ícone em todas as telas (ex.: `storage`/`disk` → disco, `network` → rede, `security` → escudo, `ssh`/`pin` → chave, `docker`/`containers` → contêiner).
- **PR-003**: Acessibilidade WCAG 2.2 AA: todo ícone decorativo ao lado de texto usa `aria-hidden="true"`; botões somente com ícone mantêm rótulo acessível (`aria-label`).
- **PR-004**: Paridade TUI e web: toda chave adicionada a `NERD` em `shared/tui/icons.ts` possui reserva em `PLAIN` e funciona em `TERM=dumb`, mantendo layouts TUI válidos em 80×24, 100×30 e 130×40.
- **PR-005**: Respeitar a lista de arquivos fora de escopo (`CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/`, `shared/service/web/assets.gen.ts`). Na segunda passada (Brief 46), Inventário (`web/src/modules/inventory/**`, `shared/tui/bundles.ts`, ficha do item na TUI) e Painel (`web/src/features/dashboard/**`, `shared/tui/home.ts`) passam a consumir o mesmo mapa central.

### 5. Histórias de usuário

#### US-001 — Mapa semântico unificado de ícones na web e na TUI (P1)

Como desenvolvedor e operador do SetupVibe 2, quero que todos os conceitos do produto compartilhem um mapa único de ícones na web e na TUI, para reconhecer imediatamente cada recurso em qualquer tela.

**Por que P1**: É a base que garante consistência visual entre telas e evita escolhas arbitrárias ou duplicadas.
**Teste independente**: Importar `CONCEPT_ICONS` / `conceptIcon` em `web/src/lib/icons.ts` e `icon` em `shared/tui/icons.ts` e verificar que cada conceito devolve o ícone esperado com reserva plain/ASCII na TUI.
**Requisitos**: FR-001, FR-004, NFR-001

#### US-002 — Ícones semânticos nas telas e componentes compartilhados da web (P1)

Como administrador usando o painel web, quero ver ícones bem escolhidos nos títulos de página, métricas, submenus, abas, cards, listas, ações e estados de erro, para escanear cada tela rapidamente em desktop e celular.

**Por que P1**: Atende diretamente ao pedido de enriquecer telas com poucos ícones mantendo o design system limpo e acessível.
**Teste independente**: Renderizar componentes compartilhados (`PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`, `AppSidebar`) e módulos em escopo verificando a presença de ícones com `aria-hidden="true"`.
**Requisitos**: FR-002, NFR-002, NFR-003

#### US-003 — Ícones semânticos nas telas da TUI com reserva de fonte (P1)

Como administrador usando a TUI no terminal, quero que os painéis de Migração, Contas, QEMU/WSL, Docker, Tailscale, Máquina e Serviço exibam ícones semânticos claros com fallback automático sem Nerd Font, para ter a mesma clareza da web em qualquer terminal.

**Por que P1**: Mantém paridade TUI/web e garante legibilidade mesmo em terminais sem Nerd Font ou `TERM=dumb`.
**Teste independente**: Renderizar telas TUI com `SETUPVIBE_ICONS=1`, `SETUPVIBE_ICONS=0` e `TERM=dumb` em 80×24, 100×30 e 130×40.
**Requisitos**: FR-003, FR-004, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Mapa semântico centralizado na web devolve ícones consistentes

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Mapa semântico de ícones na web

  Scenario: Conceitos de domínio resolvem para ícones lucide-react únicos
    Given o módulo central web/src/lib/icons.ts
    When consulto os conceitos storage, network, security, ssh, docker, cpu, memory, logs e migrate
    Then cada conceito devolve um componente de ícone lucide-react válido
    And o mesmo conceito devolve sempre a mesma referência de componente
    And nenhuma dependência externa nova é utilizada
```

#### AC-002 — Componentes compartilhados da web renderizam ícones semânticos acessíveis

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-002
Feature: Ícones em cabeçalhos, métricas, abas e ações da web

  Scenario: PageHeader, SummaryStrip, MeterRow e ErrorNote exibem ícones com aria-hidden
    Given uma tela da web renderizada com PageHeader, SummaryStrip, MeterRow e ErrorNote
    When os componentes recebem seus ícones semânticos do mapa central
    Then os ícones aparecem alinhados ao lado dos títulos, rótulos de métrica e botão de tentar novamente
    And todo ícone decorativo possui aria-hidden="true"
```

#### AC-003 — Telas web em escopo exibem ícones em submenus, abas, métricas e listas

**Cobre**: US-002, FR-001, FR-002, NFR-002, NFR-003

```gherkin
@US-002 @FR-001 @FR-002 @NFR-002 @NFR-003 @AC-003
Feature: Cobertura de ícones nas telas da web

  Scenario: Telas Máquina, Usuários, Doctor, Logs, Tailscale, Docker, QEMU, Sobre, Migração, Configurações e API
    Given a interface web carregada em 1366 px e 390 px
    When navego pelas telas em escopo e seus submenus/abas
    Then submenus da barra lateral, abas da página, figuras do SummaryStrip e cabeçalhos de painel exibem ícones semânticos do mapa central
    And nenhum layout apresenta estouro horizontal
```

#### AC-004 — Mapa semântico da TUI cobre todos os conceitos com reserva plain e ASCII

**Cobre**: US-001, US-003, FR-003, FR-004, NFR-001

```gherkin
@US-001 @US-003 @FR-003 @FR-004 @NFR-001 @AC-004
Feature: Mapa semântico de ícones na TUI com fallback

  Scenario: Paridade NERD, PLAIN e TERM=dumb em shared/tui/icons.ts
    Given o módulo shared/tui/icons.ts atualizado com todos os conceitos semânticos
    When consulto cada conceito com ícones ligados, com SETUPVIBE_ICONS=0 e com TERM=dumb
    Then toda chave de NERD possui entrada correspondente em PLAIN
    And com SETUPVIBE_ICONS=0 e TERM=dumb o retorno contém apenas caracteres ASCII imprimíveis
```

#### AC-005 — Telas da TUI exibem ícones específicos nos painéis sem quebrar dimensões

**Cobre**: US-003, FR-003, FR-004, NFR-003

```gherkin
@US-003 @FR-003 @FR-004 @NFR-003 @AC-005
Feature: Ícones nas telas da TUI

  Scenario: Painéis de Migração, Contas, Virtualização, Docker, Tailscale e Máquina
    Given as telas TUI montadas em 80x24, 100x30 e 130x40
    When renderizo os quadros das telas em escopo
    Then os títulos de painel de Migração, Contas, QEMU/WSL, coleções do Docker e visões do Tailscale exibem seus ícones semânticos
    And os quadros respeitam os limites de largura e altura sem truncamento quebrado
```

#### AC-006 — Fallback seguro e ausência de conflito com arquivos da segunda passada

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-002 @NFR-003 @AC-006
Feature: Limites, fallback de conceito desconhecido e isolamento da segunda passada

  Scenario: Conceito desconhecido devolve fallback seguro e arquivos reservados não são tocados
    Given uma consulta com identificador desconhecido na TUI e na web
    When solicito o ícone
    Then a TUI devolve string vazia sem lançar exceção e a web devolve o ícone padrão configurado
    And os módulos Inventário e Painel permanecem intactos para a segunda passada
```

#### AC-007 — Abas em pills com ícones e motion na web

**Cobre**: US-002, FR-002, FR-005, FR-006, NFR-002, NFR-003

```gherkin
@US-002 @FR-002 @FR-005 @FR-006 @NFR-002 @NFR-003 @AC-007
Feature: Abas em formato pill com motion e ícones na web

  Scenario: Tabs e Segmented usam formato pill maior com indicador deslizante e transição de painel
    Given uma tela com Tabs (Doctor, Usuários, QEMU ou ViewTabs) ou Segmented (Máquina)
    When a pessoa navega entre as abas por clique ou teclado
    Then cada aba e o trilho usam formato pill (rounded-full) com ícone semântico ao lado do rótulo
    And o indicador ativo desliza apenas por transform/opacity e o TabPanel entra com transição curta
    And sob prefers-reduced-motion as animações ficam paradas
```

#### AC-008 — Divisor fino abaixo do título da página na web e na TUI

**Cobre**: US-002, US-003, FR-005, FR-006, NFR-002, NFR-003

```gherkin
@US-002 @US-003 @FR-005 @FR-006 @NFR-002 @NFR-003 @AC-008
Feature: Divisor abaixo da barra de título da página

  Scenario: PageHeader na web e barra de título de módulo na TUI separam cabeçalho e conteúdo
    Given qualquer tela autenticada na web ou módulo aberto na TUI
    When a tela é renderizada em 1366 px, 390 px e nos tamanhos de referência da TUI
    Then existe uma linha divisória usando o token de borda (border-rule na web, theme.border na TUI) entre o bloco do título e o início do conteúdo ou das abas em pills
    And nenhuma cor literal é usada no divisor
```

#### AC-009 — Chips com ícones nas abas da TUI com fallback e integridade responsiva

**Cobre**: US-003, FR-003, FR-004, FR-005, FR-006, NFR-003

```gherkin
@US-003 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-003 @AC-009
Feature: Chips com ícones na TUI e rolagem horizontal em 390 px na web

  Scenario: Abas em chips na TUI respeitam fallback de fonte e dimensões 80x24, 100x30 e 130x40
    Given as telas Docker, Tailscale e Máquina na TUI com Nerd Font e com SETUPVIBE_ICONS=0
    When as abas de navegação são renderizadas
    Then cada aba exibe seu ícone semântico com reserva em texto e destaque de chip na aba ativa
    And o layout permanece íntegro em 80x24, 100x30 e 130x40 na TUI e em 390 px na web
```

#### AC-010 — Ícones do mapa central no Inventário (web e TUI: lista, filtros, kits, ToolPage, ficha do item, seleção e legenda)

**Cobre**: US-001, US-002, US-003, FR-001, FR-007, FR-008, NFR-001, NFR-002, NFR-003

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-007 @FR-008 @NFR-001 @NFR-002 @NFR-003 @AC-010
Feature: Segunda passada de ícones no Inventário (web e TUI)

  Scenario: Inventário, kits, ToolPage, SelectionBar, StatusLegend e ficha TUI usam o mapa central
    Given o Inventário web carregado em /inventory, /inventory?status=all, /inventory/kit-<id> e /inventory/<id> e o Inventário da TUI
    When renderizo o SummaryStrip, as abas de filtro, os cartões de kit, a página do kit, a ToolPage, a barra de seleção, a legenda e a ficha do item na TUI
    Then todos os conceitos (categorias, kits, filtros, ações, guia e legenda) vêm de web/src/lib/icons.ts e shared/tui/icons.ts
    And cada ícone decorativo na web possui aria-hidden="true" sem causar overflow horizontal em 390 px e 1366 px
```

#### AC-011 — Ícones do mapa central no Painel da web e na Home da TUI

**Cobre**: US-001, US-002, US-003, FR-001, FR-007, FR-008, NFR-001, NFR-002, NFR-003

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-007 @FR-008 @NFR-001 @NFR-002 @NFR-003 @AC-011
Feature: Segunda passada de ícones no Painel (web) e na Home (TUI)

  Scenario: HomeSections, SectionCards, LiveGauges, NextStepBanner e Home TUI usam o mapa central
    Given o Painel carregado em "/" em 1366 px e 390 px e a Home da TUI
    When renderizo os títulos de seção, cabeçalhos de card, métricas operacionais e cartões da Home
    Then cada título de seção exibe seu ícone semântico de web/src/lib/icons.ts com aria-hidden="true"
    And os cabeçalhos de card, LiveGauges, NextStepBanner e cartões da Home usam os mapas centrais mantendo o layout fluido sem overflow
```

#### AC-012 — Paridade do mapa central e fallback na TUI (Inventário, kits, ficha do item e Home)

**Cobre**: US-001, US-002, US-003, FR-004, FR-007, FR-008, NFR-001, NFR-003

```gherkin
@US-001 @US-002 @US-003 @FR-004 @FR-007 @FR-008 @NFR-001 @NFR-003 @AC-012
Feature: Paridade de conceitos e fallback na segunda passada (web e TUI)

  Scenario: Novos conceitos da segunda passada têm paridade web/TUI e fallback NERD/PLAIN/ASCII
    Given web/src/lib/icons.ts e shared/tui/icons.ts expandidos com os conceitos da segunda passada
    When consulto os ícones em Nerd Font, SETUPVIBE_ICONS=0 e TERM=dumb e renderizo kits, ficha do item, legenda e Home na TUI
    Then toda chave nova em NERD existe em PLAIN e produz ASCII válido em TERM=dumb
    And os títulos de guia do kit, ficha do item, legenda e cartões da Home exibem ícones semânticos sem quebrar 80x24, 100x30 ou 130x40
```

#### AC-013 — Aba ativa em destaque com tokens primário e secundário em contraste AA nos 21 temas

**Cobre**: US-002, US-003, FR-005, FR-009, NFR-002, NFR-003

```gherkin
@US-002 @US-003 @FR-005 @FR-009 @NFR-002 @NFR-003 @AC-013
Feature: Aba ativa em destaque com cores primárias e secundárias do tema

  Scenario: Pill ativa usa accent-fill/accent-ink, contador usa secondary/secondary-ink e TUI destaca chip ativo
    Given todos os 21 temas (escuro e claro) em web/src/styles/app.css e os componentes Tabs, Segmented e abas da TUI
    When uma aba está ativa
    Then o indicador ativo usa bg-accent-fill com texto e ícone em text-accent-ink e fonte mais forte
    And o contador da aba ativa usa bg-secondary e text-secondary-ink com contraste WCAG AA (>= 4.5:1) em todos os 42 pares
    And na TUI a aba ativa usa fundo de destaque do tema
```

#### AC-014 — Abas de página na largura total divididas igualmente (com rolagem em 390 px)

**Cobre**: US-002, FR-005, FR-009, NFR-002, NFR-003

```gherkin
@US-002 @FR-005 @FR-009 @NFR-002 @NFR-003 @AC-014
Feature: Abas de página em largura total com divisão igual

  Scenario: Tabs ocupa toda a largura em desktop/tablet e rola no celular sem estourar; Segmented segue o conteúdo
    Given uma tela com Tabs (Inventário, Doctor, Usuários, QEMU) e uma tela com Segmented (Máquina)
    When a tela é renderizada em 1366 px e 390 px
    Then o tablist de Tabs usa largura total (w-full) e cada aba divide o espaço igualmente com rótulo centralizado (flex-1 justify-center)
    And em 390 px o trilho rola horizontalmente sem overflow na página
    And Segmented permanece com largura ajustada ao conteúdo
```

#### AC-015 — Trilho e abas inativas sem fundo em Tabs, Segmented e TUI

**Cobre**: US-002, US-003, FR-005, FR-009, NFR-002, NFR-003

```gherkin
@US-002 @US-003 @FR-005 @FR-009 @NFR-002 @NFR-003 @AC-015
Feature: Sem fundo nas abas inativas e no trilho

  Scenario: Apenas a aba ativa recebe fundo colorido; trilho e inativas ficam transparentes
    Given Tabs, Segmented na web e abas em chips na TUI (Docker, Tailscale, Máquina)
    When as abas são renderizadas
    Then o trilho não possui bg-well e as abas inativas não possuem bloco de fundo
    And somente a aba ativa exibe o preenchimento em bg-accent-fill (web) ou bg(theme.accent) (TUI)
```

#### AC-016 — Container das abas com borda fina de 1 px, raio pill, fundo transparente e respiro interno

**Cobre**: US-002, FR-005, FR-010, NFR-002, NFR-003

```gherkin
@US-002 @FR-005 @FR-010 @NFR-002 @NFR-003 @AC-016
Feature: Borda fina no container de Tabs e Segmented

  Scenario: Trilho de Tabs e Segmented recebe borda border-rule, padding interno pequeno e gap entre abas
    Given Tabs (Doctor, Usuários, QEMU, Inventário) e Segmented (Máquina, filtros) na web
    When o componente é renderizado em 1366 px e 390 px nos modos claro e escuro
    Then o container (trilho) tem borda de 1 px em border-rule, formato rounded-full, padding interno pequeno e fundo transparente
    And há espaço entre as abas para que suas bordas não se encostem
    And largura total de Tabs, rolagem horizontal em 390 px e indicador deslizante .tab-ink continuam intactos
```

#### AC-017 — Abas inativas com borda fina de baixo contraste (--color-rule-soft) e hover elevado; aba ativa acompanhando o destaque

**Cobre**: US-002, FR-005, FR-010, NFR-002, NFR-003

```gherkin
@US-002 @FR-005 @FR-010 @NFR-002 @NFR-003 @AC-017
Feature: Borda suave em cada aba inativa e borda de destaque na aba ativa

  Scenario: Aba inativa usa border-rule-soft com hover:border-rule e aba ativa acompanha accent-fill
    Given Tabs e Segmented renderizados com uma aba ativa e ao menos uma aba inativa
    When inspeciono os estilos das abas inativas e da aba ativa
    Then cada aba inativa possui borda de 1 px em border-rule-soft, sem fundo, e hover em border-rule
    And a aba ativa usa border-accent-fill sobre bg-accent-fill sem borda suave aparecendo por cima
    And o foco visível (outline-focus) permanece mais forte que qualquer borda de aba ou container
```

#### AC-018 — Token --color-rule-soft calibrado nos 21 temas (claro e escuro) com visibilidade discreta

**Cobre**: US-002, FR-010, NFR-001, NFR-002, NFR-003

```gherkin
@US-002 @FR-010 @NFR-001 @NFR-002 @NFR-003 @AC-018
Feature: Token --color-rule-soft nos 42 conjuntos de tema (21 paletas x claro/escuro)

  Scenario: Todos os 21 temas definem --color-rule-soft mais suave que --color-rule e visível sobre paper e raised
    Given web/src/styles/app.css com os 21 temas nos modos escuro e claro
    When resolvo --color-rule-soft, --color-rule, --color-paper, --color-raised e --color-focus nos 42 pares
    Then todos os 42 pares definem --color-rule-soft sem hex fora dos blocos de token
    And --color-rule-soft tem contraste mensurável sobre paper e raised, porém estritamente menor que --color-rule
    And --color-focus mantém contraste >= 3:1 (mais forte que --color-rule e --color-rule-soft)
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Centralizar o mapa conceito → ícone da web em `web/src/lib/icons.ts`, cobrindo módulos, hardware/métricas, Docker, Tailscale, usuários/segurança, Doctor, Logs, QEMU, Configurações, Migração, Sobre e API, usando exclusivamente `lucide-react`.
- **FR-002**: Estender `PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`, `NavView`/`AppSidebar`/`ViewTabs` e aplicar o mapa semântico nas telas web em escopo (Máquina, Usuários, Doctor, Logs, Tailscale, Docker, QEMU, Sobre, Migração, Configurações e API).
- **FR-003**: Atualizar as telas da TUI em escopo (`migrate.ts`, `accounts.ts`, `virtual.ts`, `docker.ts`, `tailscale.ts`, `machine.ts`, `service.ts` e painéis de Usuários/Logs em `screens.ts`, sem tocar na ficha do item) para usar ícones semânticos específicos de `shared/tui/icons.ts`.
- **FR-004**: Manter em `shared/tui/icons.ts` paridade exata de chaves entre `NERD` e `PLAIN`, com reserva ASCII válida quando `SETUPVIBE_ICONS=0` e `TERM=dumb`.
- **FR-005**: Renderizar `Tabs` e `Segmented` na web em formato pill (`rounded-full`) um pouco maior com ícone semântico ao lado do rótulo, indicador ativo deslizante via `transform`/`opacity` e entrada suave de `TabPanel` (parados em `prefers-reduced-motion: reduce`), e renderizar as abas da TUI (`docker.ts`, `tailscale.ts`, `machine.ts`) como chips com ícone e reserva em texto.
- **FR-006**: Renderizar uma linha divisória fina de borda a borda (`border-rule`) em `PageHeader.tsx` entre o bloco do título e as abas/conteúdo na web, e uma linha de separação (`theme.border`) abaixo da barra de título de módulo na TUI (`shared/core/tui/index.ts`).
- **FR-007**: Aplicar o mapa central `web/src/lib/icons.ts` (adicionando os conceitos faltantes) ao Inventário (`InventoryPage.tsx`, `BundleBento.tsx`, `BundlePage.tsx`, `bundles.ts`, `categoryIcon.tsx`, `ToolPage.tsx`, `SelectionBar.tsx`, `StatusLegend.tsx`, `InventoryIntro.tsx`, `RowActions.tsx`) e ao Painel (`homeSections.ts`, `HomeSections.tsx`, `SectionCards.tsx`, `LiveGauges.tsx`, `NextStepBanner.tsx`, `ModuleBento.tsx`), garantindo o mesmo ícone para o mesmo conceito e `aria-hidden="true"` em ícones decorativos.
- **FR-008**: Aplicar o mapa central `shared/tui/icons.ts` (com paridade `NERD` ↔ `PLAIN` ↔ `ASCII`) ao equivalente da TUI no Inventário (legenda e ficha do item em `shared/tui/screens.ts`), nos kits (`shared/tui/bundles.ts`, incluindo cabeçalhos do guia) e na Home (`shared/tui/home.ts`).
- **FR-009**: Destacar a aba ativa em `Tabs`, `Segmented` e nas abas da TUI usando `--color-accent-fill`/`--color-accent-ink` (e `bg(theme.accent)`/`fg(theme.keyText)` na TUI), definir `--color-secondary`/`--color-secondary-ink` com contraste WCAG AA nos 21 temas (claro e escuro) para o contador da aba ativa, expandir `Tabs` para a largura total com divisão igual entre as abas (com rolagem horizontal em 390 px, mantendo `Segmented` no tamanho do conteúdo) e remover o fundo do trilho e das abas inativas.
- **FR-010**: Adicionar borda fina de 1 px (`border-rule`), padding interno pequeno (`p-1`), raio `rounded-full` e fundo transparente ao container (trilho) de `Tabs` e `Segmented`, borda fina de baixo contraste (`--color-rule-soft`, definida nos 21 temas claro e escuro, com `hover:border-rule`) em cada aba inativa, borda acompanhando o destaque (`border-accent-fill`) na aba ativa e espaçamento (`gap-1.5`) entre abas para as bordas não se encostarem, mantendo foco visível mais forte que qualquer borda. Na TUI, as abas permanecem em linha única (`height: 1`) porque molduras em caixa não cabem em 80×24.

#### Não funcionais

- **NFR-001**: Nenhuma nova dependência pode ser adicionada ao `package.json`; usar apenas `lucide-react` na web e glifos Nerd/Plain/ASCII na TUI. **Verificação**: `git diff package.json` vazio e teste unitário de mapa de ícones.
- **NFR-002**: Acessibilidade WCAG 2.2 AA preservada: ícones decorativos levam `aria-hidden="true"` e controles somente com ícone mantêm rótulo acessível. **Verificação**: testes em `web/tests/semantic-icons.test.tsx` e suíte `web/tests/`.
- **NFR-003**: Integridade responsiva e de terminal: sem estouro horizontal na web em 1366 px e 390 px, e quadros TUI válidos em 80×24, 100×30 e 130×40. **Verificação**: `bun run validate`, `shared/tests/tui-matrix.test.ts` e capturas antes/depois em `/tmp/claude-1001/s/553913721093/scratchpad/icones/`.

#### Erros e casos-limite

- Identificador desconhecido em `icon(name)` na TUI → retorna `""` sem lançar erro.
- Identificador ausente em `conceptIcon(name)` na web → retorna ícone fallback `Box` sem lançar erro.
- Terminal sem Nerd Font (`SETUPVIBE_ICONS=0` ou `tui.icons=false`) ou `TERM=dumb` → usa símbolos `PLAIN` ou reserva ASCII sem quebrar alinhamento.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| designfy | componentes e revisão visual | Alteração de ícones em telas web React | implement, validate |

#### Contexto existente

- Web em React 19 + Tailwind 4 + `wouter` + `lucide-react` (`web/src/`).
- TUI em OpenTUI (`@opentui/core`) com ícones em `shared/tui/icons.ts`.
- Testes em Bun (`bun test`) cobrindo `shared/tests/` e `web/tests/`.

#### Arquitetura e módulos

- `web/src/lib/icons.ts`: catálogo tipado `CONCEPT_ICONS` e helper `conceptIcon(id)` mapeando cada conceito de domínio para seu ícone `lucide-react`.
- `shared/tui/icons.ts`: ampliação dos mapas `NERD`, `PLAIN` e `ASCII` com os mesmos conceitos semânticos (ex.: `migrate`, `api`, `key`, `shield`, `funnel`, `radar`, `settings`, `volumes`, `images`, `containers`, `history`, `temp`, `load`, `swap`, `home`, `found`, `changes`, `safe`, `vm`, `iso`, `endpoint`, `palette`, `edition`, `pin`, `secrets`, `refresh`).
- Componentes compartilhados da web (`PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`, `AppSidebar`, `ViewTabs`, `modules.ts`) recebem suporte opcional a `icon?: LucideIcon` (com `PageHeader` inferindo automaticamente o ícone do módulo ativo via `ShellViewContext` quando não passado explicitamente, para que todas as telas ganhem ícone no título sem duplicação!).

#### Migrations

- Não aplicável (sem alteração de banco de dados).

#### Models

- Não aplicável (sem alteração de modelos persistidos).

#### Controllers e casos de uso

- Não aplicável (sem alteração de rotas de API ou comandos CLI).

#### Views e experiência

- **Web**:
  - `PageHeader`: exibe o ícone do módulo (via prop `icon` ou `ShellViewContext`) ao lado do `<h1>` com `aria-hidden="true"`, alinhado pelos tokens do design system.
  - `SummaryStrip`: `StripFigure` aceita `icon?: LucideIcon`, renderizado em 13–14 px `text-muted` ao lado do `<dt>` de cada métrica.
  - `MeterRow`: aceita `icon?: LucideIcon` ao lado do rótulo.
  - `DetailPanel`: aceita `icon?: LucideIcon` ao lado do `<h2>`.
  - `ErrorNote`: botão "Tentar de novo" exibe ícone `RefreshCw` (`aria-hidden="true"`).
  - `AppSidebar` & `ViewTabs` (`web/src/app/modules.ts`): cada `NavView` recebe `icon: LucideIcon` do mapa central, exibido nas visões filhas da sidebar e nas `ViewTabs`.
  - Telas atualizadas: `MachinePage`, `UsersPage`, `UsersDashboard`, `UserCardGrid`, `UserDetailPage`, `DoctorPage`, `LogsPage`, `TailscalePage`, `DockerPage`, `collections.tsx`, `QemuPage`, `AboutPage`, `MigratePage`, `SettingsPage`, `AccessToggles`, `ApiPage`.
- **TUI**:
  - `migrate.ts`: ícones nos painéis Encontrado (`found`), O que muda (`changes`), Plano (`plan`) e Nada a migrar (`migrate`).
  - `accounts.ts`: ícone `user` no painel Contas.
  - `virtual.ts`: ícones nos painéis de instâncias (`wsl`/`qemu`), detalhes (`details`), ações (`plan`) e plano (`plan`).
  - `docker.ts`: ícone específico por coleção (`containers`, `services`, `network`, `volumes`, `images`).
  - `tailscale.ts`: ícones específicos para Funnel (`funnel`), Configurações (`settings`), Diagnóstico (`health`) e Plano (`plan`).
  - `machine.ts`: ícone `history` no painel de Histórico.
  - `service.ts`: ícones `service`, `security` e `key` nos painéis Estado, Acessos e Ações.
  - `screens.ts` (somente Usuários/Logs, fora da ficha do item do Inventário): ícone inicial no painel Checklist e Eventos.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0071-semantic-screen-icons/
  spec.md
web/src/lib/icons.ts
web/src/app/modules.ts
web/src/components/shell/PageHeader.tsx
web/src/components/shell/AppSidebar.tsx
web/src/components/shell/ViewTabs.tsx
web/src/components/data/SummaryStrip.tsx
web/src/components/data/DetailPanel.tsx
web/src/components/ui/misc.tsx
web/src/components/viz/MeterRow.tsx
web/src/modules/{machine,users,doctor,logs,tailscale,docker,qemu,about,migrate}/
web/src/features/{settings,api}/
shared/tui/{icons,migrate,accounts,virtual,docker,tailscale,machine,service,screens}.ts
web/tests/semantic-icons.test.tsx
shared/tests/tui-semantic-icons.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| ConceptIconMap (web) | `ConceptId` | Mapeia conceito de domínio para `LucideIcon` imutável | Consumido por módulos e componentes web |
| TuiIconMap (TUI) | chave string | Pares `NERD`, `PLAIN` e `ASCII` em `shared/tui/icons.ts` | Consumido por todas as telas TUI |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| TuiIcons | Nerd Font ativo | `SETUPVIBE_ICONS=0` ou `tui.icons=false` | Símbolos `PLAIN` | Toda chave de `NERD` existe em `PLAIN` |
| TuiIcons | Símbolos `PLAIN` | `TERM=dumb` | Reserva `ASCII` | Apenas caracteres ASCII 0x20–0x7E |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — interface web autenticada (React 19 + Tailwind 4) e TUI (OpenTUI).

#### Stack e convenções de interface

- Web: React 19, Tailwind 4, `wouter`, `lucide-react` (1.88.0), tokens em `web/src/styles/app.css`, regras em `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md`.
- TUI: OpenTUI (`@opentui/core` 0.9.9), `shared/tui/icons.ts`, `shared/core/tui/components.ts`.

#### Telas e responsabilidades

- `/machine/*` (Visão geral, CPU, Memória, Disco, Rede, Contêineres, Processos) — monitoramento ao vivo e histórico.
- `/users`, `/users/new`, `/users/:login` — contas Linux e checklist do usuário de trabalho.
- `/doctor` — diagnóstico de problemas, avisos e itens em ordem.
- `/logs` — histórico de execuções e eventos.
- `/tailscale/*` (Esta máquina, Serviços, Funnel, Painel, Configurações, Máquinas, Diagnóstico) — gestão da tailnet.
- `/docker/*` (Contêineres, Serviços, Redes, Volumes, Imagens) — gestão do Docker local.
- `/qemu` — VMs QEMU e host KVM.
- `/about` — binário, projeto, créditos e padrões.
- `/migrate` — migração do SetupVibe 1 para o SetupVibe 2.
- `/settings/*` (Acesso, Segredos, Edição, Aparência) — configuração do serviço.
- `/api-docs` — explorador OpenAPI/Swagger.
- **Segunda passada (não alteradas nesta spec)**: `/` (Painel/Dashboard) e `/inventory/*` (Inventário).

#### Fluxo de informação e navegação

- O `Breadcrumb` existente em `TopBar` permanece intacto; submenus da `AppSidebar` e `ViewTabs` ganham ícones semânticos mantendo rotas, teclas e foco idênticos.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Máquina (e visões Visão geral, CPU e load, Memória, Disco, Rede, Contêineres, Processos) — **Destino**: `/machine` e `/machine/:view`.
- **Menu**: AppSidebar — **Rótulo**: Usuários — **Destino**: `/users`.
- **Menu**: AppSidebar — **Rótulo**: Doctor — **Destino**: `/doctor`.
- **Menu**: AppSidebar — **Rótulo**: Logs — **Destino**: `/logs`.
- **Menu**: AppSidebar — **Rótulo**: Tailscale (e visões Esta máquina, Serviços, Funnel, Painel, Configurações, Máquinas, Diagnóstico) — **Destino**: `/tailscale` e `/tailscale/:view`.
- **Menu**: AppSidebar — **Rótulo**: Docker (e visões Contêineres, Serviços, Redes, Volumes, Imagens) — **Destino**: `/docker` e `/docker/:view`.
- **Menu**: AppSidebar — **Rótulo**: QEMU — **Destino**: `/qemu`.
- **Menu**: AppSidebar — **Rótulo**: Sobre — **Destino**: `/about`.
- **Menu**: AppSidebar — **Rótulo**: Migração — **Destino**: `/migrate`.
- **Menu**: AppSidebar — **Rótulo**: Configurações (e visões Acesso, Segredos, Edição, Aparência) — **Destino**: `/settings` e `/settings/:view`.
- **Menu**: AppSidebar — **Rótulo**: API — **Destino**: `/api-docs`.

#### Formulários e ações

- `AccessToggles` em Configurações passa a exibir os ícones `Plug` (API) e `Container` (Docker) em `SwitchRow`; `ErrorNote` exibe `RefreshCw` no botão "Tentar de novo"; botões de ação mantêm ícone + rótulo.

#### Composição e disposição

- Mantém layout fluido (`data-layout="fluid"`), `gap-gutter` (20 px), superfície `raised`, sem cartão dentro de cartão, sem novas cores literais e sem quebrar altura dos cartões na mesma linha.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Todas | `conceptIcon` / `CONCEPT_ICONS` | Mapa único conceito → ícone `lucide-react` | `web/src/lib/icons.ts` | próprio | próprio | Novo módulo central |
| Todas | `PageHeader` | Ícone do módulo ao lado do `<h1>` | `web/src/components/shell/PageHeader.tsx` | próprio | próprio | Extensão compatível |
| Métricas | `SummaryStrip` | Ícone opcional por figura no `<dt>` | `web/src/components/data/SummaryStrip.tsx` | próprio | próprio | Extensão compatível |
| Detalhes | `DetailPanel` | Ícone opcional ao lado do `<h2>` | `web/src/components/data/DetailPanel.tsx` | próprio | próprio | Extensão compatível |
| Medidores | `MeterRow` | Ícone opcional ao lado do rótulo | `web/src/components/viz/MeterRow.tsx` | próprio | próprio | Extensão compatível |
| Erros | `ErrorNote` | Ícone `RefreshCw` no botão de tentar novamente | `web/src/components/ui/misc.tsx` | próprio | próprio | Extensão compatível |
| Navegação | `AppSidebar` / `ViewTabs` | Ícones nas visões filhas (`NavView.icon`) | `web/src/components/shell/AppSidebar.tsx`, `ViewTabs.tsx` | próprio | próprio | Extensão compatível |

#### Estados e acessibilidade

- Loading, vazio, erro e sucesso preservados; todos os ícones decorativos usam `aria-hidden="true"`; botões somente com ícone preservam `aria-label`; foco visível e navegação por teclado inalterados.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: link de navegação na tela para consultar o detalhe de cada módulo e visão em escopo com ícones do mapa central — Tarefa: T005

Listar, criar, editar e apagar não se aplicam a esta spec.

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre durante a implementação em 1366×768 e 390×844 com capturas antes e depois em `/tmp/claude-1001/s/553913721093/scratchpad/icones/`, conferindo bordas, espaçamentos, margens, padding e tipografia do sistema, além de contraste, alinhamento dos ícones e ausência de overflow horizontal.

#### APIs expostas

- Nenhuma rota de API alterada.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Nenhuma.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: testar `web/src/lib/icons.ts` (todos os conceitos, consistência e fallback), componentes web (`PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`, `ViewTabs`, `AppSidebar`) e `shared/tui/icons.ts` (paridade `NERD`/`PLAIN`, `SETUPVIBE_ICONS=0`, `TERM=dumb`, fallback).
- **Integração/contrato**: renderizar páginas web (`MachinePage`, `UsersPage`, `DoctorPage`, `LogsPage`, `TailscalePage`, `DockerPage`, `QemuPage`, `AboutPage`, `MigratePage`, `SettingsPage`, `ApiPage`) e telas TUI (`migrateScreen`, `dockerScreen`, `tailscaleScreen`, `machineScreen`, `createVirtualScreen`) verificando presença dos ícones e acessibilidade.
- **BDD/aceite**: cenários `AC-001` a `AC-006` da seção 6.
- **Runner TDD**: `bun test` (runner oficial do repositório).
- **E2E**: capturas visuais Playwright antes e depois em 1366 px e 390 px via `web/dev/preview.ts`.
- **Verificação manual**: inspeção visual das capturas antes/depois em `/tmp/claude-1001/s/553913721093/scratchpad/icones/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 1, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `Cannot find module '../src/lib/icons.ts'` | `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) | `bun test web/tests/...` (196 pass, 0 fail) |
| US-002, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 2, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `Cannot find module '../src/lib/icons.ts'` | `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) | `bun test web/tests/...` (196 pass, 0 fail) |
| US-002, FR-001, FR-002, NFR-002, NFR-003, AC-003 | AC-003 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 3, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `Cannot find module '../src/lib/icons.ts'` | `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) | `bun test web/tests/...` (196 pass, 0 fail) |
| US-001, US-003, FR-003, FR-004, NFR-001, AC-004 | AC-004 na seção 6 | `shared/tests/tui-semantic-icons.test.ts` (caso 4, marcador `SPECSFY:`) | `bun test shared/tests/tui-semantic-icons.test.ts` falhou (exit 1): `icon("migrate")` retornou `""` (length 0) | `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) | `bun test shared/tests/tui-*.test.ts` (65 pass, 0 fail) |
| US-003, FR-003, FR-004, NFR-003, AC-005 | AC-005 na seção 6 | `shared/tests/tui-semantic-icons.test.ts` (caso 5, marcador `SPECSFY:`) | `bun test shared/tests/tui-semantic-icons.test.ts` falhou (exit 1): `migrate.ts` não contém `icon("found")` | `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) | `bun test shared/tests/tui-*.test.ts` (65 pass, 0 fail) |
| US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-006 | AC-006 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 6, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `Cannot find module '../src/lib/icons.ts'` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 7 pass) | `bun run build` e `bun run docs:coverage` (100%) |
| US-002, FR-002, FR-005, FR-006, NFR-002, NFR-003, AC-007 | AC-007 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 7, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `tablist` não possui `rounded-full` | `bun test web/tests/semantic-icons.test.tsx` (exit 0, 6 pass) | `bun test web/tests/views.test.tsx web/tests/redesign.test.tsx` (135 pass total) |
| US-002, US-003, FR-005, FR-006, NFR-002, NFR-003, AC-008 | AC-008 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 8, marcador `SPECSFY:`) | `bun test` falhou (exit 1): `[data-page-divider]` ausente na web e `border: ["bottom"]` ausente em `moduleBar` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 11 pass) | `bun run build` e `bun run docs:coverage` (100%) |
| US-003, FR-003, FR-004, FR-005, FR-006, NFR-003, AC-009 | AC-009 na seção 6 | `shared/tests/tui-semantic-icons.test.ts` (caso 9, marcador `SPECSFY:`) | `bun test shared/tests/tui-semantic-icons.test.ts` falhou (exit 1): abas da TUI sem `icon(` | `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 5 pass) | `bun test shared/tests/tui-matrix.test.ts tui-docker.test.ts tui-tailscale-manage.test.ts` (pass) |
| US-001, US-002, FR-001, FR-007, NFR-001, NFR-002, NFR-003, AC-010 | AC-010 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 10, marcador `SPECSFY:`) | `bun test` falhou (exit 1): 0 `[data-figure-icon]` no Inventário e `screens.ts` sem `icon("legend")` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 17 pass) | `bun run validate` (1688 pass, 0 fail) |
| US-001, US-002, FR-001, FR-007, NFR-001, NFR-002, NFR-003, AC-011 | AC-011 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 11, marcador `SPECSFY:`) | `bun test` falhou (exit 1): `HOME_SECTIONS` sem `icon` e `home.ts` sem `icon("nextStep")` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 17 pass) | `bun run validate` (1688 pass, 0 fail) |
| US-001, US-003, FR-004, FR-008, NFR-001, NFR-003, AC-012 | AC-012 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 12, marcador `SPECSFY:`) | `bun test` falhou (exit 1): conceitos novos ausentes em `CONCEPT_ICONS` e `shared/tui/icons.ts` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 17 pass) | `bun run validate` (1688 pass, 0 fail) |
| US-002, US-003, FR-005, FR-009, NFR-002, NFR-003, AC-013 | AC-013 na seção 6 | `web/tests/semantic-icons.test.tsx` e `web/tests/color-themes.test.tsx` (caso 13, marcador `SPECSFY:`) | `bun test` falhou (exit 1): pill ativa sem `bg-accent-fill` e `--color-secondary` ausente | `bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx` (exit 0, 21 pass) | `bun run validate` (1692 pass, 0 fail) |
| US-002, FR-005, FR-009, NFR-002, NFR-003, AC-014 | AC-014 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 14, marcador `SPECSFY:`) | `bun test` falhou (exit 1): `tablist` sem `w-full` | `bun test web/tests/semantic-icons.test.tsx` (exit 0, 12 pass) | `bun run validate` (1692 pass, 0 fail) |
| US-002, US-003, FR-005, FR-009, NFR-002, NFR-003, AC-015 | AC-015 na seção 6 | `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts` (caso 15, marcador `SPECSFY:`) | `bun test` falhou (exit 1): trilho ainda com `bg-well` e TUI sem `bg(theme.keyBackground)` | `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 21 pass) | `bun run validate` (1692 pass, 0 fail) |
| US-002, FR-005, FR-010, NFR-002, NFR-003, AC-016 | AC-016 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 16, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): `tablist` sem `border` (`border-rule`) | `bun test web/tests/semantic-icons.test.tsx` (exit 0, AC-016 pass) | `bun test --timeout 30000` (1698 pass; 0 falhas nos arquivos da spec) e `bun run build` (exit 0) |
| US-002, FR-005, FR-010, NFR-002, NFR-003, AC-017 | AC-017 na seção 6 | `web/tests/semantic-icons.test.tsx` (caso 17, marcador `SPECSFY:`) | `bun test web/tests/semantic-icons.test.tsx` falhou (exit 1): aba inativa sem `border` (`border-rule-soft`) | `bun test web/tests/semantic-icons.test.tsx` (exit 0, AC-017 pass) | `bun test --timeout 30000` (1698 pass; 0 falhas nos arquivos da spec) e `bun run build` (exit 0) |
| US-002, FR-010, NFR-001, NFR-002, NFR-003, AC-018 | AC-018 na seção 6 | `web/tests/color-themes.test.tsx` (caso 18, marcador `SPECSFY:`) | `bun test web/tests/color-themes.test.tsx` falhou (exit 1): `--color-rule-soft` ausente nos 21 temas | `bun test web/tests/color-themes.test.tsx` (exit 0, 10 pass) | `bun test --timeout 30000` (1698 pass; 0 falhas nos arquivos da spec) e `bun run docs:coverage` (100%) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-001 | AC-003 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-001 | AC-006 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-002 | AC-002 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-002 | AC-003 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-002 | AC-006 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| FR-003 | AC-004 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| FR-003 | AC-005 | Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| FR-003 | AC-006 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| FR-004 | AC-004 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| FR-004 | AC-005 | Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| FR-004 | AC-006 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| NFR-001 | AC-001 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-001 | AC-004 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| NFR-001 | AC-006 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-002 | AC-002 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-002 | AC-003 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-002 | AC-006 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-003 | AC-003 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 4 pass) |
| NFR-003 | AC-005 | Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 3 pass) |
| NFR-003 | AC-006 | Integração | `bun run build` / `bun test` | Passed: `bun run build` (exit 0) e `bun run docs:coverage` (100%) |
| FR-005 | AC-007 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 6 pass) |
| FR-005 | AC-008 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 6 pass) |
| FR-005 | AC-009 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 5 pass) |
| FR-006 | AC-007 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 6 pass) |
| FR-006 | AC-008 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 6 pass) |
| FR-006 | AC-009 | Unidade | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 5 pass) |
| FR-007 | AC-010 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 9 pass) |
| FR-007 | AC-011 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 9 pass) |
| FR-007 | AC-012 | Unidade | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 9 pass) |
| FR-008 | AC-010 | Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 8 pass) |
| FR-008 | AC-011 | Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 8 pass) |
| FR-008 | AC-012 | Unidade/Integração | `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test shared/tests/tui-semantic-icons.test.ts` (exit 0, 8 pass) |
| FR-009 | AC-013 | Unidade/Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx` (exit 0, 21 pass) |
| FR-009 | AC-014 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, 12 pass) |
| FR-009 | AC-015 | Integração | `web/tests/semantic-icons.test.tsx`, `shared/tests/tui-semantic-icons.test.ts` | Passed: `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` (exit 0, 21 pass) |
| FR-010 | AC-016 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, AC-016 pass) |
| FR-010 | AC-017 | Integração | `web/tests/semantic-icons.test.tsx` | Passed: `bun test web/tests/semantic-icons.test.tsx` (exit 0, AC-017 pass) |
| FR-010 | AC-018 | Unidade | `web/tests/color-themes.test.tsx` | Passed: `bun test web/tests/color-themes.test.tsx` (exit 0, 10 pass) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0071 --allow-draft --project .`
- **Achados**: 0 erros, 0 avisos; 3 US, 10 FR, 3 NFR, 18 AC, 7 DEC.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0071 --project .`
- **Achados**: 0 erros, 0 avisos; 27 tarefas, 34/34 IDs cobertos, RED observado em T023–T025.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate trace 0071 --project .`
- **Achados**: Rastreabilidade, aceite e evidências completas; 90/90 testes em `semantic-icons.test.tsx`, `color-themes.test.tsx`, `views.test.tsx` e `redesign.test.tsx` (antes de edições paralelas em `StatusLegend.tsx`), 1698 pass na suíte completa com `--timeout 30000` (4 falhas externas de agentes paralelos documentadas no relatório 50), `docs:coverage` 100%, `dist/setupvibe` compilado (317.2 KB gzip), 20 capturas antes e 20 capturas depois em 390/1366 px (claro e escuro, 0 overflow).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar de AC-001, AC-002, AC-003 e AC-006 os testes TDD da web em web/tests/semantic-icons.test.tsx — Refs: US-001, US-002, FR-001, FR-002, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-006 — Depends: none
  - [x] **PREP**: Ler os cenários AC-001, AC-002, AC-003 e AC-006 na seção 6.
  - [x] **EXECUTE**: Criar `web/tests/semantic-icons.test.tsx` com marcadores próprios `SPECSFY:` para cada caso.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx` e observar RED válido (exit 1: `Cannot find module '../src/lib/icons.ts'`).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Cobertura inclui mapa central, componentes compartilhados, telas em escopo e fallback.
  <!-- specsfy:evidence {"task":"T001","refs":["US-001","US-002","FR-001","FR-002","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-006"],"files":["web/tests/semantic-icons.test.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":1}]} -->

- [x] T002 [TEST] [TDD] [US-003] Derivar de AC-004, AC-005 e AC-006 os testes TDD da TUI em shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-003, FR-003, FR-004, NFR-001, NFR-003, AC-004, AC-005, AC-006 — Depends: none
  - [x] **PREP**: Ler os cenários AC-004, AC-005 e AC-006 na seção 6.
  - [x] **EXECUTE**: Criar `shared/tests/tui-semantic-icons.test.ts` com marcadores próprios `SPECSFY:` para cada caso.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-semantic-icons.test.ts` e observar RED válido (exit 1: AC-004 e AC-005 falhando).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Cobertura valida Nerd Font, `SETUPVIBE_ICONS=0` e `TERM=dumb`.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","US-003","FR-003","FR-004","NFR-001","NFR-003","AC-004","AC-005","AC-006"],"files":["shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

#### Fase 2 — US-001 Mapa semântico unificado (P1)

**Objetivo**: Criar o mapa central de ícones na web e expandir o mapa da TUI com paridade total.
**Teste independente**: `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts shared/tests/tui-icons.test.ts`.

- [x] T003 [CODE] [US-001] Criar mapa semântico central web/src/lib/icons.ts e expandir shared/tui/icons.ts com reserva plain e ASCII — Refs: US-001, FR-001, FR-004, NFR-001, AC-001, AC-004, AC-006 — Depends: T001, T002
  - [x] **PREP**: Confirmar RED de T001 e T002 e conferir glifos Nerd Font disponíveis.
  - [x] **EXECUTE**: Criar `web/src/lib/icons.ts` e adicionar os conceitos correspondentes em `NERD`, `PLAIN` e `ASCII` em `shared/tui/icons.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-icons.test.ts shared/tests/tui-semantic-icons.test.ts web/tests/semantic-icons.test.tsx` (pass).
  - [x] **VISUAL**: Não aplicável — tarefa cria apenas o catálogo de mapeamento sem superfície visual direta.
  - [x] **EVIDENCE**: Registrados `web/src/lib/icons.ts` e `shared/tui/icons.ts`; paridade `NERD` ↔ `PLAIN` e glifos Nerd Font validados.
  - [x] **IMPROVE**: Fallback seguro `Box` na web e string vazia / ASCII na TUI garantidos.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-001","FR-004","NFR-001","AC-001","AC-004","AC-006"],"files":["web/src/lib/icons.ts","shared/tui/icons.ts"],"commands":[{"run":"bun test shared/tests/tui-icons.test.ts shared/tests/tui-semantic-icons.test.ts web/tests/semantic-icons.test.tsx","exit":0}]} -->

#### Fase 3 — US-002 Ícones nos componentes e telas da web (P1)

**Objetivo**: Levar o mapa semântico aos componentes compartilhados e a todas as telas web em escopo.
**Teste independente**: `bun test web/tests/semantic-icons.test.tsx` e revisão visual em 1366 px e 390 px.

- [x] T004 [CODE] [US-002] Estender componentes compartilhados (PageHeader, SummaryStrip, DetailPanel, MeterRow, ErrorNote, AppSidebar, ViewTabs, modules.ts) com suporte a ícones semânticos — Refs: US-002, FR-002, NFR-002, NFR-003, AC-002, AC-003, AC-006 — Depends: T003
  - [x] **PREP**: Conferir contratos atuais de props e tokens em `DESIGNSYSTEM.MD` e `INTERFACE.md`.
  - [x] **EXECUTE**: Atualizar `web/src/app/modules.ts`, `PageHeader.tsx`, `AppSidebar.tsx`, `ViewTabs.tsx`, `SummaryStrip.tsx`, `DetailPanel.tsx`, `MeterRow.tsx` e `misc.tsx` (`ErrorNote`).
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx` (4 pass, 0 fail) e `bun run typecheck` (0 erros nos arquivos da spec).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema, alinhamento vertical, tamanho (14–20 px), cor (`text-muted` / `text-ink-2`), `aria-hidden="true"` e ausência de overflow.
  - [x] **EVIDENCE**: Todos os 8 componentes compartilhados atualizados e validados em teste e preview.
  - [x] **IMPROVE**: `PageHeader` infere automaticamente o ícone do módulo ativo via `ShellViewContext`, cobrindo todas as rotas sem duplicação.
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-002","NFR-002","NFR-003","AC-002","AC-003","AC-006"],"files":["web/src/app/modules.ts","web/src/components/shell/PageHeader.tsx","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/ViewTabs.tsx","web/src/components/data/SummaryStrip.tsx","web/src/components/data/DetailPanel.tsx","web/src/components/viz/MeterRow.tsx","web/src/components/ui/misc.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":0}]} -->

- [x] T005 [CODE] [US-002] Aplicar ícones do mapa central em web/src/modules/machine/MachinePage.tsx e nas demais telas web em escopo (link de navegação para consultar o detalhe de Máquina, Usuários, Doctor, Logs, Tailscale, Docker, QEMU, Sobre, Migração, Configurações e API) — Refs: US-002, FR-001, FR-002, NFR-002, NFR-003, AC-002, AC-003, AC-006 — Depends: T004
  - [x] **PREP**: Revisar o levantamento tela a tela e confirmar lista de arquivos permitidos (sem `inventory/**` nem `dashboard/**`).
  - [x] **EXECUTE**: Aplicar `conceptIcon` nas métricas, abas, cabeçalhos, listas, toggles e badges das telas em escopo e atualizar `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx web/tests/sidebar-typography.test.tsx web/tests/shell.test.tsx web/tests/views.test.tsx web/tests/refine.test.tsx web/tests/redesign.test.tsx web/tests/modules/` (196 pass, 0 fail).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema nas capturas depois em 1366 px e 390 px em `/tmp/claude-1001/s/553913721093/scratchpad/icones/depois/` comparadas com `/antes/`.
  - [x] **EVIDENCE**: 36 capturas antes e 36 capturas depois inspecionadas sem estouro horizontal; `INTERFACE.md` atualizado.
  - [x] **IMPROVE**: Eliminado `PanelTitle` redundante em `MigratePage.tsx`, padronizado com `PanelHeader`.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","FR-001","FR-002","NFR-002","NFR-003","AC-002","AC-003","AC-006"],"files":["web/src/modules/machine/MachinePage.tsx","web/src/modules/users/UsersDashboard.tsx","web/src/modules/users/UsersPage.tsx","web/src/modules/users/UserCardGrid.tsx","web/src/modules/doctor/DoctorPage.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/docker/DockerPage.tsx","web/src/modules/qemu/QemuPage.tsx","web/src/modules/migrate/MigratePage.tsx","web/src/modules/about/AboutPage.tsx","web/src/features/settings/AccessToggles.tsx","web/src/features/api/ApiPage.tsx","INTERFACE.md"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":0}]} -->

#### Fase 4 — US-003 Ícones nas telas da TUI (P1)

**Objetivo**: Aplicar os mesmos ícones semânticos nas telas TUI em escopo mantendo fallback e dimensões.
**Teste independente**: `bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts`.

- [x] T006 [CODE] [US-003] Aplicar ícones do mapa central em shared/tui/migrate.ts, shared/tui/accounts.ts, shared/tui/virtual.ts, shared/tui/docker.ts, shared/tui/tailscale.ts, shared/tui/machine.ts, shared/tui/service.ts e shared/tui/screens.ts (fora do Inventário) — Refs: US-003, FR-003, FR-004, NFR-003, AC-004, AC-005, AC-006 — Depends: T003
  - [x] **PREP**: Conferir os painéis sem ícone e garantir que `bundles.ts` e a ficha do item na TUI permaneçam intactos.
  - [x] **EXECUTE**: Atualizar `shared/tui/migrate.ts`, `accounts.ts`, `virtual.ts`, `docker.ts`, `tailscale.ts`, `machine.ts`, `service.ts` e painéis de Usuários/Logs em `screens.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-migration.test.ts shared/tests/tui-docker.test.ts shared/tests/tui-virtual.test.ts` (65 pass, 0 fail).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros TUI em 80×24, 100×30 e 130×40 com Nerd Font e com `SETUPVIBE_ICONS=0`.
  - [x] **EVIDENCE**: Todos os 8 arquivos TUI atualizados e quadros de referência `migration-*` e `qemu-*`/`wsl-*` sincronizados.
  - [x] **IMPROVE**: Coleções do Docker e visões do Tailscale agora distinguem cada conceito com ícone próprio.
  <!-- specsfy:evidence {"task":"T006","refs":["US-003","FR-003","FR-004","NFR-003","AC-004","AC-005","AC-006"],"files":["shared/tui/migrate.ts","shared/tui/accounts.ts","shared/tui/virtual.ts","shared/tui/docker.ts","shared/tui/tailscale.ts","shared/tui/machine.ts","shared/tui/service.ts","shared/tui/screens.ts"],"commands":[{"run":"bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-migration.test.ts shared/tests/tui-docker.test.ts shared/tests/tui-virtual.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T007 [TEST] Executar validação completa, capturas, docs:coverage e gates Specsfy sobre web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T005, T006
  - [x] **PREP**: Verificar `git status` para confirmar que nenhum arquivo proibido ou `assets.gen.ts` foi alterado.
  - [x] **EXECUTE**: Rodar suíte de testes web e TUI, `bun run build`, `bun run screenshots`, `bun run docs:coverage` (100%) e os gates `trace`, `acceptance` e `evidence` do Specsfy.
  - [x] **VERIFY**: Confirmar zero falhas nos arquivos da spec, 100% em `docs:coverage` e todas as 36 capturas depois verificadas.
  - [x] **VISUAL**: Repassar a conferência visual final de bordas, espaçamentos, margens, padding e tipografia nas capturas antes e depois em 1366 px e 390 px e registrar o comparativo no relatório final.
  - [x] **EVIDENCE**: 196 testes web pass, 65 testes TUI pass, `dist/setupvibe` compilado (310.8 KB gzip), `docs:coverage` 100%, `bun run screenshots` 390 capturas.
  - [x] **IMPROVE**: Segunda passada (Inventário e Painel) documentada com o mesmo mapa `web/src/lib/icons.ts` pronto para reuso.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0},{"run":"bun run screenshots","exit":0}]} -->

#### Fase 5 — Acréscimos: abas em pills e divisor abaixo do título

- [x] T008 [TEST] [TDD] [US-002] Derivar de AC-007, AC-008 e AC-009 os testes TDD de abas em pills, motion, chips TUI e divisor do cabeçalho em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-002, US-003, FR-005, FR-006, NFR-002, NFR-003, AC-007, AC-008, AC-009 — Depends: T007
  - [x] **PREP**: Ler AC-007, AC-008 e AC-009 na seção 6.
  - [x] **EXECUTE**: Adicionar casos TDD com marcadores próprios `SPECSFY:` em `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` e observar RED válido (4 falhas: AC-007, AC-008 web, AC-008 TUI, AC-009 TUI).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de `prefers-reduced-motion` e tokens de borda.
  <!-- specsfy:evidence {"task":"T008","refs":["US-002","US-003","FR-005","FR-006","NFR-002","NFR-003","AC-007","AC-008","AC-009"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

- [x] T009 [CODE] [US-002] Implementar abas em pills com motion e divisor de PageHeader em web/src/components/ui/tabs.tsx, web/src/components/ui/misc.tsx, web/src/components/shell/PageHeader.tsx e web/src/styles/app.css — Refs: US-002, FR-005, FR-006, NFR-002, NFR-003, AC-007, AC-008 — Depends: T008
  - [x] **PREP**: Conferir testes existentes (`views.test.tsx`, `refine.test.tsx`) e tokens de `app.css`.
  - [x] **EXECUTE**: Atualizar `tabs.tsx` (pills maiores, indicador deslizante `.tab-ink`, transição de `TabPanel`), `misc.tsx` (`Segmented` em pills), `PageHeader.tsx` (`data-page-divider` entre título e abas/conteúdo) e `app.css` (`.tab-panel-in` e `prefers-reduced-motion`).
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx` (100% pass).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das pills e do divisor em 1366 px e 390 px, claro e escuro.
  - [x] **EVIDENCE**: Todos os 4 arquivos web atualizados e validados em capturas 1366 px e 390 px.
  - [x] **IMPROVE**: Mantido `data-tab-ink` em `.tab-ink` para compatibilidade total com `views.test.tsx` e `prefers-reduced-motion`.
  <!-- specsfy:evidence {"task":"T009","refs":["US-002","FR-005","FR-006","NFR-002","NFR-003","AC-007","AC-008"],"files":["web/src/components/ui/tabs.tsx","web/src/components/ui/misc.tsx","web/src/components/shell/PageHeader.tsx","web/src/styles/app.css"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx","exit":0}]} -->

- [x] T010 [CODE] [US-003] Implementar chips com ícones nas abas e linha divisória abaixo do cabeçalho na TUI em shared/core/tui/index.ts, shared/tui/docker.ts, shared/tui/tailscale.ts e shared/tui/machine.ts — Refs: US-003, FR-003, FR-004, FR-005, FR-006, NFR-003, AC-008, AC-009 — Depends: T008
  - [x] **PREP**: Conferir alturas das telas TUI em 80×24, 100×30 e 130×40 e quadros de referência.
  - [x] **EXECUTE**: Adicionar borda inferior (`theme.border`) em `moduleBar` de `shared/core/tui/index.ts` e ícones semânticos nas abas em chips de `docker.ts`, `tailscale.ts` e `machine.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-docker.test.ts shared/tests/tui-tailscale-manage.test.ts shared/tests/tui-machine-history.test.ts` (100% pass).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros TUI em 80×24, 100×30 e 130×40 com Nerd Font e `SETUPVIBE_ICONS=0`.
  - [x] **EVIDENCE**: Todos os 4 arquivos TUI atualizados e quadros de referência sincronizados.
  - [x] **IMPROVE**: Preservada altura útil em 80×24 usando `marginTop: 0` com `border: ["bottom"]`.
  <!-- specsfy:evidence {"task":"T010","refs":["US-003","FR-003","FR-004","FR-005","FR-006","NFR-003","AC-008","AC-009"],"files":["shared/core/tui/index.ts","shared/tui/docker.ts","shared/tui/tailscale.ts","shared/tui/machine.ts"],"commands":[{"run":"bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-docker.test.ts shared/tests/tui-tailscale-manage.test.ts","exit":0}]} -->

- [x] T011 [TEST] Executar validação final, capturas depois, screenshots da doc e gates Specsfy em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 — Depends: T009, T010
  - [x] **PREP**: Confirmar que nenhum arquivo proibido foi tocado.
  - [x] **EXECUTE**: Rodar 135 testes web/TUI, `bun run build`, `bun run screenshots`, `bun run docs:coverage` (100%), capturas em `/tmp/claude-1001/s/553913721093/scratchpad/icones/depois/` e gates Specsfy.
  - [x] **VERIFY**: Confirmar tudo verde e restaurar `shared/service/web/assets.gen.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das novas capturas em 1366 px e 390 px.
  - [x] **EVIDENCE**: 135 pass (0 fail), `dist/setupvibe` (312.0 KB gzip), `docs:coverage` 100%, relatório 41 atualizado.
  - [x] **IMPROVE**: Abas em pills e divisor de cabeçalho padronizados em todo o produto.
  <!-- specsfy:evidence {"task":"T011","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun run build","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 6 — Segunda passada: Inventário e Painel (web e TUI)

- [x] T012 [TEST] [TDD] [US-002] Derivar de AC-010 o teste TDD de ícones do Inventário (web e TUI) em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-007, FR-008, NFR-001, NFR-002, NFR-003, AC-010 — Depends: T011
  - [x] **PREP**: Ler AC-010 na seção 6 e conferir os arquivos atuais do Inventário na web e na TUI.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador próprio `SPECSFY:` para AC-010 em `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir asserções sobre mapa central e `aria-hidden="true"`.
  <!-- specsfy:evidence {"task":"T012","refs":["US-001","US-002","US-003","FR-001","FR-007","FR-008","NFR-001","NFR-002","NFR-003","AC-010"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

- [x] T013 [TEST] [TDD] [US-002] Derivar de AC-011 o teste TDD de ícones do Painel (web) e Home (TUI) em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-007, FR-008, NFR-001, NFR-002, NFR-003, AC-011 — Depends: T011
  - [x] **PREP**: Ler AC-011 na seção 6 e conferir `HomeSections.tsx`, `SectionCards.tsx`, `LiveGauges.tsx` e `shared/tui/home.ts`.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador próprio `SPECSFY:` para AC-011 em `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de títulos de seção, cabeçalhos de card e métricas.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","US-002","US-003","FR-001","FR-007","FR-008","NFR-001","NFR-002","NFR-003","AC-011"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

- [x] T014 [TEST] [TDD] [US-003] Derivar de AC-012 o teste TDD de paridade e fallback NERD/PLAIN/ASCII da segunda passada em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-004, FR-007, FR-008, NFR-001, NFR-003, AC-012 — Depends: T011
  - [x] **PREP**: Ler AC-012 na seção 6 e conferir `shared/tui/icons.ts` e `web/src/lib/icons.ts`.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador próprio `SPECSFY:` para AC-012 em `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir paridade `NERD`/`PLAIN`/`ASCII` em `TERM=dumb`.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","US-002","US-003","FR-004","FR-007","FR-008","NFR-001","NFR-003","AC-012"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

- [x] T015 [CODE] [US-002] Expandir web/src/lib/icons.ts e aplicar ícones semânticos no Inventário (web/src/modules/inventory/**) e no Painel (web/src/features/dashboard/**) — Refs: US-001, US-002, FR-001, FR-007, NFR-001, NFR-002, NFR-003, AC-010, AC-011, AC-012 — Depends: T012, T013, T014
  - [x] **PREP**: Confirmar RED em T012–T014 e capturar estado antes em 390 px e 1366 px.
  - [x] **EXECUTE**: Adicionar conceitos faltantes em `web/src/lib/icons.ts`, migrar `categoryIcon.tsx`, `bundles.ts`, `InventoryPage.tsx`, `BundleBento.tsx`, `BundlePage.tsx`, `ToolPage.tsx`, `SelectionBar.tsx`, `StatusLegend.tsx`, `InventoryIntro.tsx`, `RowActions.tsx`, `homeSections.ts`, `HomeSections.tsx`, `SectionCards.tsx`, `LiveGauges.tsx`, `NextStepBanner.tsx`, `ModuleBento.tsx` e atualizar `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx web/tests/modules/inventory.test.tsx web/tests/item-detail-page.test.tsx` (100% pass).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema nas capturas antes/depois em 390 px e 1366 px em `/tmp/claude-1001/s/553913721093/scratchpad/pendencias/` (0 overflow).
  - [x] **EVIDENCE**: Todos os arquivos de Inventário e Painel migrados para o mapa central `web/src/lib/icons.ts`.
  - [x] **IMPROVE**: Garantir zero cores literais, zero emojis e `aria-hidden="true"` em todos os ícones decorativos.
  <!-- specsfy:evidence {"task":"T015","refs":["US-001","US-002","FR-001","FR-007","NFR-001","NFR-002","NFR-003","AC-010","AC-011","AC-012"],"files":["web/src/lib/icons.ts","web/src/modules/inventory/categoryIcon.tsx","web/src/modules/inventory/bundles.ts","web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/BundlePage.tsx","web/src/modules/inventory/ToolPage.tsx","web/src/modules/inventory/SelectionBar.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/InventoryIntro.tsx","web/src/modules/inventory/RowActions.tsx","web/src/features/dashboard/homeSections.ts","web/src/features/dashboard/HomeSections.tsx","web/src/features/dashboard/SectionCards.tsx","web/src/features/dashboard/LiveGauges.tsx","web/src/features/dashboard/NextStepBanner.tsx","web/src/features/dashboard/ModuleBento.tsx","INTERFACE.md"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":0}]} -->

- [x] T016 [CODE] [US-003] Expandir shared/tui/icons.ts e aplicar ícones semânticos na TUI no Inventário, kits, ficha do item e Home (shared/tui/screens.ts, shared/tui/bundles.ts, shared/tui/home.ts) — Refs: US-001, US-003, FR-004, FR-008, NFR-001, NFR-003, AC-010, AC-011, AC-012 — Depends: T012, T013, T014
  - [x] **PREP**: Confirmar RED em T012–T014 e checar glifos Nerd Font / Plain / ASCII.
  - [x] **EXECUTE**: Adicionar conceitos faltantes em `shared/tui/icons.ts` e aplicar nos títulos do guia de kits (`bundles.ts`), ficha do item e legenda (`screens.ts`) e Home (`home.ts`).
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-bundles.test.ts` (100% pass).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros TUI em 80×24, 100×30 e 130×40 com Nerd Font e `SETUPVIBE_ICONS=0`.
  - [x] **EVIDENCE**: 9 novos conceitos em `shared/tui/icons.ts` com paridade Nerd/Plain/ASCII e aplicados em `bundles.ts`, `screens.ts` e `home.ts`.
  - [x] **IMPROVE**: Garantir que nenhuma dimensão de terminal quebre ou trunque rótulos essenciais.
  <!-- specsfy:evidence {"task":"T016","refs":["US-001","US-003","FR-004","FR-008","NFR-001","NFR-003","AC-010","AC-011","AC-012"],"files":["shared/tui/icons.ts","shared/tui/bundles.ts","shared/tui/screens.ts","shared/tui/home.ts"],"commands":[{"run":"bun test shared/tests/tui-semantic-icons.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-bundles.test.ts","exit":0}]} -->

- [x] T017 [TEST] Executar validação completa da segunda passada (capturas depois, docs:coverage, screenshots, validate e fechamento Specsfy) sobre web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-004, FR-007, FR-008, NFR-001, NFR-002, NFR-003, AC-010, AC-011, AC-012 — Depends: T015, T016
  - [x] **PREP**: Confirmar que nenhum arquivo proibido foi tocado e restaurar `shared/service/web/assets.gen.ts`.
  - [x] **EXECUTE**: Rodar `bun run docs:coverage` (100%), `bun run screenshots` (390 capturas), `bun run validate` (1688 pass, 0 fail) e todos os gates Specsfy.
  - [x] **VERIFY**: Confirmar exit 0 em todas as validações e 0 overflow nas capturas 390/1366 px.
  - [x] **VISUAL**: Comparar capturas antes e depois em `/tmp/claude-1001/s/553913721093/scratchpad/pendencias/` confirmando bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: `bun run validate` (1688 pass, 0 fail), `docs:coverage` 100%, `screenshots` 390/390, relatório em `/tmp/claude-1001/s/553913721093/scratchpad/briefs/46-relatorio.md`.
  - [x] **IMPROVE**: Fechar spec 0071 em `completed` pelo CLI do Specsfy.
  <!-- specsfy:evidence {"task":"T017","refs":["US-001","US-002","US-003","FR-001","FR-004","FR-007","FR-008","NFR-001","NFR-002","NFR-003","AC-010","AC-011","AC-012"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 7 — Acréscimos nas abas: destaque com primária/secundária, largura total e inativas sem fundo

- [x] T018 [TEST] [TDD] [US-002] Derivar de AC-013 os testes TDD de destaque da aba ativa e tokens secundários nos 21 temas em web/tests/semantic-icons.test.tsx e web/tests/color-themes.test.tsx — Refs: US-002, US-003, FR-005, FR-009, NFR-002, NFR-003, AC-013 — Depends: T017
  - [x] **PREP**: Ler AC-013 na seção 6 e conferir `tabs.tsx`, `misc.tsx` e `app.css`.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/semantic-icons.test.tsx` e checagem AA de `--color-secondary`/`--color-secondary-ink` em `web/tests/color-themes.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de todos os 42 conjuntos (21 temas × claro/escuro).
  <!-- specsfy:evidence {"task":"T018","refs":["US-002","US-003","FR-005","FR-009","NFR-002","NFR-003","AC-013"],"files":["web/tests/semantic-icons.test.tsx","web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx","exit":1}]} -->

- [x] T019 [TEST] [TDD] [US-002] Derivar de AC-014 o teste TDD de abas em largura total e Segmented compacto em web/tests/semantic-icons.test.tsx — Refs: US-002, FR-005, FR-009, NFR-002, NFR-003, AC-014 — Depends: T017
  - [x] **PREP**: Ler AC-014 na seção 6.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/semantic-icons.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Verificar divisão igual (`flex-1 justify-center`) e rolagem horizontal em 390 px.
  <!-- specsfy:evidence {"task":"T019","refs":["US-002","FR-005","FR-009","NFR-002","NFR-003","AC-014"],"files":["web/tests/semantic-icons.test.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":1}]} -->

- [x] T020 [TEST] [TDD] [US-003] Derivar de AC-015 o teste TDD de trilho e abas inativas sem fundo em web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-002, US-003, FR-005, FR-009, NFR-002, NFR-003, AC-015 — Depends: T017
  - [x] **PREP**: Ler AC-015 na seção 6.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/semantic-icons.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Confirmar ausência de `bg-well`/`border-rule` no trilho e destaque em `bg(theme.accent)` na TUI.
  <!-- specsfy:evidence {"task":"T020","refs":["US-002","US-003","FR-005","FR-009","NFR-002","NFR-003","AC-015"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx shared/tests/tui-semantic-icons.test.ts","exit":1}]} -->

- [x] T021 [CODE] [US-002] Implementar tokens secundários nos 21 temas e atualizar Tabs, Segmented e abas da TUI em web/src/styles/app.css, web/src/components/ui/tabs.tsx, web/src/components/ui/misc.tsx, shared/tui/docker.ts, shared/tui/tailscale.ts e shared/tui/machine.ts — Refs: US-002, US-003, FR-005, FR-009, NFR-002, NFR-003, AC-013, AC-014, AC-015 — Depends: T018, T019, T020
  - [x] **PREP**: Confirmar RED em T018–T020.
  - [x] **EXECUTE**: Adicionar `--color-secondary` e `--color-secondary-ink` nos 42 conjuntos de `app.css`, atualizar `tabs.tsx` (largura total, divisão igual, sem fundo nas inativas/trilho, ativa em `bg-accent-fill`/`text-accent-ink`, contador em `bg-secondary`/`text-secondary-ink`), atualizar `Segmented` em `misc.tsx` (sem fundo no trilho/inativas, ativa em `bg-accent-fill`/`text-accent-ink`) e atualizar chips ativos na TUI (`docker.ts`, `tailscale.ts`, `machine.ts`).
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts` (111 pass, 0 fail).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema nas capturas de Doctor, Usuários, QEMU e Inventário em 390 e 1366 px (escuro e claro) em `/tmp/claude-1001/s/553913721093/scratchpad/pendencias/depois/` (20 capturas, 0 overflow).
  - [x] **EVIDENCE**: Todos os 6 arquivos alterados e 42/42 pares AA validados.
  - [x] **IMPROVE**: Garantir movimento suave apenas em `transform`/`opacity` e versão parada em `prefers-reduced-motion`.
  <!-- specsfy:evidence {"task":"T021","refs":["US-002","US-003","FR-005","FR-009","NFR-002","NFR-003","AC-013","AC-014","AC-015"],"files":["web/src/styles/app.css","web/src/components/ui/tabs.tsx","web/src/components/ui/misc.tsx","shared/tui/docker.ts","shared/tui/tailscale.ts","shared/tui/machine.ts"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx shared/tests/tui-semantic-icons.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

- [x] T022 [TEST] Executar validação final completa (docs:coverage, screenshots, validate e gates Specsfy) sobre web/tests/semantic-icons.test.tsx e shared/tests/tui-semantic-icons.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-004, FR-005, FR-007, FR-008, FR-009, NFR-001, NFR-002, NFR-003, AC-013, AC-014, AC-015 — Depends: T021
  - [x] **PREP**: Restaurar `shared/service/web/assets.gen.ts`.
  - [x] **EXECUTE**: Rodar `bun run docs:coverage` (100%), `bun run screenshots` (390 capturas), `bun run validate` (1692 pass, 0 fail) e todos os gates Specsfy.
  - [x] **VERIFY**: Confirmar exit 0 em todas as validações.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais claro/escuro em 390 e 1366 px sem overflow.
  - [x] **EVIDENCE**: Relatório 46 atualizado e spec 0071 fechada em `completed`.
  - [x] **IMPROVE**: Avisar o orquestrador via `hc send`.
  <!-- specsfy:evidence {"task":"T022","refs":["US-001","US-002","US-003","FR-001","FR-004","FR-005","FR-007","FR-008","FR-009","NFR-001","NFR-002","NFR-003","AC-013","AC-014","AC-015"],"files":["web/tests/semantic-icons.test.tsx","shared/tests/tui-semantic-icons.test.ts"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 8 — Acréscimo nas abas: borda fina no container e borda suave em cada aba (Brief 50)

- [x] T023 [TEST] [TDD] [US-002] Derivar de AC-016 o teste TDD de borda fina no container, padding interno e espaço entre abas em web/tests/semantic-icons.test.tsx — Refs: US-002, FR-005, FR-010, NFR-002, NFR-003, AC-016 — Depends: T022
  - [x] **PREP**: Ler AC-016 na seção 6 e conferir `web/src/components/ui/tabs.tsx` e `web/src/components/ui/misc.tsx`.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/semantic-icons.test.tsx` e ajustar AC-015 para focar na ausência de fundo.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx` e observar RED válido (exit 1: `tablist` sem `border`).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir asserções sobre `border-rule`, `rounded-full`, padding interno, ausência de `bg-well` e espaçamento entre abas.
  <!-- specsfy:evidence {"task":"T023","refs":["US-002","FR-005","FR-010","NFR-002","NFR-003","AC-016"],"files":["web/tests/semantic-icons.test.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":1}]} -->

- [x] T024 [TEST] [TDD] [US-002] Derivar de AC-017 o teste TDD de borda suave nas abas inativas com hover e borda de destaque na aba ativa em web/tests/semantic-icons.test.tsx — Refs: US-002, FR-005, FR-010, NFR-002, NFR-003, AC-017 — Depends: T022
  - [x] **PREP**: Ler AC-017 na seção 6.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/semantic-icons.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/semantic-icons.test.tsx` e observar RED válido (exit 1: aba inativa sem `border`).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Verificar `border-rule-soft`, `hover:border-rule`, `border-accent-fill` na ativa e preservação de `focus-visible:outline-focus`.
  <!-- specsfy:evidence {"task":"T024","refs":["US-002","FR-005","FR-010","NFR-002","NFR-003","AC-017"],"files":["web/tests/semantic-icons.test.tsx"],"commands":[{"run":"bun test web/tests/semantic-icons.test.tsx","exit":1}]} -->

- [x] T025 [TEST] [TDD] [US-002] Derivar de AC-018 o teste TDD do token --color-rule-soft nos 21 temas (claro e escuro) em web/tests/color-themes.test.tsx — Refs: US-002, FR-010, NFR-001, NFR-002, NFR-003, AC-018 — Depends: T022
  - [x] **PREP**: Ler AC-018 na seção 6 e conferir `web/tests/color-themes.test.tsx`.
  - [x] **EXECUTE**: Adicionar caso TDD com marcador `SPECSFY:` em `web/tests/color-themes.test.tsx` verificando `--color-rule-soft` nos 42 conjuntos.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` e observar RED válido (exit 1: `--color-rule-soft` ausente).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas testes automatizados.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir que `--color-rule-soft` seja visível em `paper` e `raised`, mais suave que `--color-rule` e bem abaixo de `--color-focus`.
  <!-- specsfy:evidence {"task":"T025","refs":["US-002","FR-010","NFR-001","NFR-002","NFR-003","AC-018"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1}]} -->

- [x] T026 [CODE] [US-002] Adicionar --color-rule-soft nos 21 temas (claro e escuro) em web/src/styles/app.css e aplicar bordas finas em Tabs (web/src/components/ui/tabs.tsx) e Segmented (web/src/components/ui/misc.tsx) — Refs: US-002, FR-005, FR-010, NFR-001, NFR-002, NFR-003, AC-016, AC-017, AC-018 — Depends: T023, T024, T025
  - [x] **PREP**: Confirmar RED em T023–T025 e conferir capturas antes em `/tmp/claude-1001/s/553913721093/scratchpad/abas-bordas/antes/`.
  - [x] **EXECUTE**: Adicionar `--color-rule-soft` nos 42 blocos de paleta de `web/src/styles/app.css`, atualizar `Tabs` (`tabs.tsx`) e `Segmented` (`misc.tsx`) com borda `border-rule` no trilho, padding `p-1`, `gap-1.5`, `border-rule-soft` + `hover:border-rule` nas abas inativas, `border-accent-fill` na aba ativa e `max-w-full` no `<fieldset>` de `Segmented`, e atualizar `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test --timeout 30000 web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx` (90 pass, 0 fail).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas antes/depois em 390 px e 1366 px (claro e escuro) para Doctor, Usuários, QEMU, Inventário e Sistema em `/tmp/claude-1001/s/553913721093/scratchpad/abas-bordas/depois/` (20/20 capturas, 0 overflow, bordas alinhadas com `.tab-ink`).
  - [x] **EVIDENCE**: 4 arquivos alterados (`app.css`, `tabs.tsx`, `misc.tsx`, `INTERFACE.md`), 42/42 temas calibrados e validados.
  - [x] **IMPROVE**: Adicionado `max-w-full` no `<fieldset>` de `Segmented` após inspeção em 390 px para evitar que o trilho encostasse na borda do cartão em `/machine/cpu`.
  <!-- specsfy:evidence {"task":"T026","refs":["US-002","FR-005","FR-010","NFR-001","NFR-002","NFR-003","AC-016","AC-017","AC-018"],"files":["web/src/styles/app.css","web/src/components/ui/tabs.tsx","web/src/components/ui/misc.tsx","INTERFACE.md"],"commands":[{"run":"bun test --timeout 30000 web/tests/semantic-icons.test.tsx web/tests/color-themes.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx","exit":0}]} -->

- [x] T027 [TEST] Executar validação final completa (screenshots, validate, docs:coverage e gates Specsfy) sobre web/tests/semantic-icons.test.tsx e web/tests/color-themes.test.tsx — Refs: US-001, US-002, US-003, FR-001, FR-004, FR-005, FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, AC-016, AC-017, AC-018 — Depends: T026
  - [x] **PREP**: Confirmar que nenhum arquivo proibido foi tocado e que `shared/service/web/assets.gen.ts` permanece inalterado.
  - [x] **EXECUTE**: Rodar `bun run typecheck`, `bun test --timeout 30000 < /dev/null`, `bun run build`, `bun run docs:coverage` (100%) e os gates Specsfy (`trace`, `acceptance`, `evidence`).
  - [x] **VERIFY**: Confirmar `typecheck` exit 0, `build` exit 0 (`317.2 KB` gzip), `docs:coverage` 100%, 1698 pass na suíte completa (4 falhas externas causadas por agentes paralelos no mesmo working tree documentadas no relatório 50).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas 20 capturas finais claro/escuro em 390 e 1366 px (0 overflow) e registrar no relatório 50.
  - [x] **EVIDENCE**: Relatório em `/tmp/claude-1001/s/553913721093/scratchpad/briefs/50-relatorio.md` e spec 0071 fechada em `completed`.
  - [x] **IMPROVE**: Avisar o orquestrador via `hc send`.
  <!-- specsfy:evidence {"task":"T027","refs":["US-001","US-002","US-003","FR-001","FR-004","FR-005","FR-007","FR-008","FR-009","FR-010","NFR-001","NFR-002","NFR-003","AC-016","AC-017","AC-018"],"files":["web/tests/semantic-icons.test.tsx","web/tests/color-themes.test.tsx"],"commands":[{"run":"bun run typecheck","exit":0},{"run":"bun run build","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002 → T003 → T004 → T005 → T007 (e T003 → T006 → T007).
- Tarefas paralelas: T001 e T002; T004/T005 (web) e T006 (TUI) após T003.
- Estratégia de MVP: Mapa central web/TUI + componentes compartilhados + aplicação nas telas em escopo, deixando Inventário e Painel documentados para a segunda passada.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- `lucide-react` 1.88.0 já instalado no `package.json`.
- `shared/tui/icons.ts` já presente no repositório.

#### Riscos

- Colisão de edição com agentes paralelos → mitigada pela lista explícita de arquivos proibidos (`inventory/**`, `dashboard/**`, `bundles.ts`, ficha do item na TUI, `guides/**`, `web-messages.ts`, `tui/i18n.ts`).
- Glifo Nerd Font ausente na fonte instalada → mitigado pela checagem de `shared/tests/tui-matrix.test.ts` e `shared/tests/tui-icons.test.ts`.

#### Suposições

- `PageHeader` pode inferir o ícone da tela pelo `ShellViewContext` quando `icon` não é passado explicitamente, evitando duplicação e cobrindo inclusive rotas que renderizam `PageHeader` sem prop nova.

### 17. Decisões

- **DEC-001**: Centralizar todos os ícones semânticos da web em `web/src/lib/icons.ts` sobre `lucide-react` — garante consistência entre telas e zero novas dependências.
- **DEC-002**: Manter Inventário e Painel para a segunda passada — evita conflito com agentes ativos nessas áreas enquanto já prepara os componentes compartilhados (`PageHeader`, `SummaryStrip`, `DetailPanel`, `MeterRow`, `ErrorNote`) para uso imediato por eles depois.
- **DEC-003**: Não adicionar chaves novas em `web-messages.ts` ou `shared/tui/i18n.ts` — reutilizar textos já existentes e registrar no relatório se alguma chave extra for útil na segunda passada.
- **DEC-004**: Adotar abas em formato pill (`rounded-full`) com indicador deslizante via `transform`/`opacity` e transição curta em `TabPanel`, além de divisor fino (`border-rule`) em `PageHeader` entre o bloco do título e as abas/conteúdo (com equivalente na TUI) — atende diretamente aos dois acréscimos do Luiz de 2026-12-09 preservando contraste AA nos 21 temas e `prefers-reduced-motion`.
- **DEC-005**: Incorporar a segunda passada (Brief 46) diretamente na `SPEC-0071` via `specsfy-update-spec`, estendendo o mesmo mapa central (`web/src/lib/icons.ts` e `shared/tui/icons.ts`) ao Inventário e ao Painel na web e na TUI, preservando todos os IDs e evidências da primeira passada.
- **DEC-006**: Incorporar os três acréscimos do Luiz nas abas (`FR-009`, `AC-013`–`AC-015`): pill ativa em `bg-accent-fill`/`text-accent-ink`, contador ativo em `--color-secondary`/`--color-secondary-ink` (calibrado para AA nos 42 conjuntos), abas de página em largura total com divisão igual e rolagem horizontal em 390 px, e trilho/abas inativas sem fundo em `Tabs`, `Segmented` e chips da TUI.
- **DEC-007**: Incorporar o pedido do Luiz de 2026-12-10 (`FR-010`, `AC-016`–`AC-018`): criar o token `--color-rule-soft` nos 21 temas (claro e escuro) em `web/src/styles/app.css` (mistura suave entre `paper` e `rule`, visível em `paper` e `raised` e estritamente abaixo de `--color-rule`), aplicar borda `1px` `border-rule` + `p-1` + `gap-1.5` no trilho transparente de `Tabs` e `Segmented`, `border-rule-soft` + `hover:border-rule` nas abas inativas e `border-accent-fill` na aba ativa. Na TUI (`docker.ts`, `tailscale.ts`, `machine.ts`), a barra de abas ocupa 1 linha (`height: 1`); molduras em caixa exigiriam 3 linhas e não cabem nos tamanhos de referência (80×24), portanto a TUI não muda.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
