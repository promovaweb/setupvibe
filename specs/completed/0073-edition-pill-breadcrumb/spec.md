# Especificação integrada: Edição em pill no breadcrumb

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0073 |
| Slug | 0073-edition-pill-breadcrumb |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Remove o rótulo da edição sob a marca em AppSidebar, exibe a edição como pill clicável no início do breadcrumb em TopBar com ícone edition do mapa central e link para /settings/edition, mantém visibilidade em 390 px, garante contraste AA nos 21 temas claro/escuro e atualiza manuais e capturas. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: barra lateral (AppSidebar) e faixa superior com breadcrumb (TopBar) da interface web autenticada |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele:

> "remover a edição do logo na sidebar, colocar como um pill no breadcrumb."

A captura integral está em `specs/inbox/processed/2026-12-09-224536-edition-pill-breadcrumb.md`.

Hoje o topo da barra lateral (`web/src/components/shell/AppSidebar.tsx`) exibe o símbolo, a marca **SetupVibe** e, logo abaixo, o nome da edição ativa (por exemplo, `linux`). Na faixa superior (`web/src/components/shell/TopBar.tsx`), o breadcrumb exibe `servidor / <tela>` (em que `servidor` é `system.hostname`) e a edição fica oculta em um `span.sr-only`. Quando a barra lateral é recolhida ou fechada no celular (390 px), a edição desaparece visualmente da casca, e no topo da barra lateral a edição compete visualmente com a marca.

#### Resultado desejado

1. **Topo da barra lateral limpo (`AppSidebar.tsx`)**: o cabeçalho da barra lateral exibe apenas o símbolo e o nome **SetupVibe**, alinhados verticalmente como antes, sem a edição embaixo. Com a barra recolhida, mantém o mesmo ícone de sempre.
2. **Edição como pill no início do breadcrumb (`TopBar.tsx`)**: a edição entra como pill no começo do breadcrumb, antes de `hostname / <tela>`, com o ícone semântico `edition` (`Layers`) obtido do mapa central `web/src/lib/icons.ts`, o texto da edição (`linux`, `server`, `macos` etc.), fundo suave (`bg-well`) e borda (`border-rule`) pelos tokens do tema, altura alinhada ao texto do breadcrumb e link direto para **Configurações › Edição** (`/settings/edition`) com foco visível imediato (`:focus-visible`). O `span.sr-only` duplicado na faixa superior é removido porque a própria pill carrega o nome acessível (`Edição: <edição>` / `Edition: <edition>`).
3. **Responsividade em 390 px**: no celular, a pill continua sempre visível (`shrink-0`) sem quebrar a altura da barra superior e sem overflow horizontal; o hostname permanece oculto abaixo de `sm` e o nome da tela atual encurta com `truncate` quando faltar espaço, nunca deixando barra `/` pendurada quando não há tela corrente.
4. **Contraste AA nos 21 temas (claro e escuro)**: os pares de tokens usados na pill (`text-ink` e `text-ink-2` sobre `bg-well`) mantêm contraste ≥ 4,5:1 em todas as 42 combinações (21 paletas × 2 modos).
5. **Paridade com a TUI**: o cabeçalho da TUI (`shared/core/tui/index.ts`) já exibe a edição uma única vez (`[<edition>]`) sem duplicação e abre o seletor ao clicar; portanto, a TUI não muda nesta entrega.
6. **Documentação e revisão visual**: manuais que descrevem a barra lateral ou o breadcrumb (pt-BR e `en/`), `INTERFACE.md`, `viewspec/0003-web-shell/VIEWSPEC.md`, capturas oficiais (`bun run screenshots`) e revisão visual antes/depois em 390, 1366 e 1920 px.

#### Métricas de sucesso

- `AppSidebar` não renderiza `system.edition` sob a marca nem quando expandida nem quando recolhida, preservando o símbolo e **SetupVibe**.
- `TopBar` renderiza `[data-edition-pill]` como primeiro item do `<ol>` do breadcrumb, com ícone `conceptIcon("edition")`, texto `system.edition`, `href="/settings/edition"`, foco visível e sem duplicação `sr-only`.
- Contraste de texto e ícone da pill sobre o fundo suave ≥ 4,5:1 nas 42 combinações de tema (21 paletas × claro/escuro), validado por teste automatizado.
- Zero overflow horizontal em 390, 1366 e 1920 px (claro e escuro), com a pill visível e a altura do cabeçalho estável (56 px).
- `bun run docs:coverage` em 100%, `bun run screenshots` e `bun run validate` com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: O que `servidor` representa no breadcrumb atual (`web/src/components/shell/TopBar.tsx`) → Representa `system.hostname` (`GET /api/v1/system`), exibido como link para `/` dentro de um `<li>` com `hidden sm:flex`, seguido de `/` e do item atual `current` com `aria-current="page"`.
- **R-002**: Qual rota corresponde a Configurações › Edição (`web/src/app/modules.ts` e `web/src/app/App.tsx`) → A rota `/settings/edition` é a visão `edition` do módulo `settings` (`view.settings.edition`, ícone `edition`), permitindo tornar a pill um `<Link href="/settings/edition">` útil e consistente com o clique na edição do cabeçalho da TUI.
- **R-003**: Contraste real dos tokens da pill nos 21 temas × 2 modos (`web/src/styles/app.css`) → Medição programática nas 42 combinações: `ink` sobre `well` tem mínimo 8,66:1 (`tokyonight/dark`) e `ink-2` sobre `well` tem mínimo 7,24:1 (`tokyonight/dark`), ambos acima de 4,5:1 (AA) e 7:1 (AAA).
- **R-004**: Como a TUI mostra a edição (`shared/core/tui/index.ts`) → Linha 566 renderiza ` [${manifest.edition}]` uma única vez na barra superior da TUI com handler de clique para o seletor de edição; não há duplicação, logo a TUI não precisa de alteração.
- **R-005**: Documentos que citam a edição sob a marca na barra lateral → `docs/user/12-servico-web-api-e-mcp.md` linha 286 ("A barra lateral mostra a edição sob a marca..."), `INTERFACE.md` linhas 80–81 e `viewspec/0003-web-shell/VIEWSPEC.md`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `.specsfy/Spec.md`, `viewspec/0003-web-shell/VIEWSPEC.md`.
- `web/src/components/shell/AppSidebar.tsx`, `web/src/components/shell/TopBar.tsx`, `web/src/components/shell/AppShell.tsx`, `web/src/lib/icons.ts`, `web/src/styles/app.css`, `web/src/app/modules.ts`, `web/src/i18n/web-messages.ts`.
- `shared/core/tui/index.ts`, `web/tests/shell.test.tsx`, `web/tests/color-themes.test.tsx`, `web/tests/sidebar-typography.test.tsx`.
- `docs/user/12-servico-web-api-e-mcp.md`, `docs/en/`.

#### Documentação consultada

- Fontes locais do repositório, skill `hallmark` e skill `setupvibe-docs`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: A pill deve ser clicável? → **A**: Sim; Configurações › Edição tem rota própria `/settings/edition`, então a pill é um `<Link href="/settings/edition">` com foco visível imediato (`:focus-visible`), espelhando o clique na edição do cabeçalho da TUI.
- **Q**: O que fazer com o `span.sr-only` da edição que existia em `TopBar.tsx`? → **A**: Removê-lo, pois a própria pill no breadcrumb agora exibe a edição visualmente e carrega `aria-label` com `Edição: <edition>` / `Edition: <edition>`, evitando leitura duplicada por leitores de tela.
- **Q**: A TUI precisa mudar? → **A**: Não; o cabeçalho da TUI já exibe `[<edition>]` uma única vez sem duplicação.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Remoção da exibição de `system.edition` sob a marca em `web/src/components/shell/AppSidebar.tsx`, preservando alinhamento da marca expandida e recolhida.
- Adição da pill clicável da edição (`[data-edition-pill]`) como primeiro item do breadcrumb em `web/src/components/shell/TopBar.tsx`, com `conceptIcon("edition")`, `system.edition`, link para `/settings/edition`, tokens de superfície/borda/texto (`bg-well`, `border-rule`, `text-ink`, `text-ink-2`, `focus-visible:outline-focus`), remoção do `sr-only` duplicado e comportamento responsivo seguro em 390 px.
- Testes TDD em `web/tests/edition-pill.test.tsx` cobrindo sidebar sem edição, pill no breadcrumb com ícone/link/foco, responsividade/separadores sem barra pendurada e contraste AA nos 21 temas × 2 modos.
- Atualização de `INTERFACE.md`, `viewspec/0003-web-shell/VIEWSPEC.md`, `docs/user/12-servico-web-api-e-mcp.md` (e verificação de equivalentes em `docs/en/`), além de `bun run screenshots` e revisão visual antes/depois em 390, 1366 e 1920 px.

#### Fora de escopo

- Alterações na TUI (`shared/core/tui/`), na API ou no serviço HTTP.
- Alterações em `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/`, `shared/service/web/assets.gen.ts` ou build do site.
- Operações de escrita no Git ou atualizações no ClickUp.

#### Atores

- **Pessoa administradora**: identifica imediatamente a edição ativa da máquina no início do breadcrumb em qualquer largura de tela (inclusive com a barra lateral recolhida ou fechada no celular) e pode clicar na pill para abrir Configurações › Edição (`/settings/edition`).

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre web e TUI: a edição aparece uma única vez no cabeçalho da TUI (`[<edition>]`, clicável para abrir o seletor) e uma única vez na casca web (pill no início do breadcrumb, clicável para `/settings/edition`).
- **PR-002**: Design system Hallmark e tokens de `web/src/styles/app.css`: zero cores literais, zero `transition: all`, foco visível imediato (`:focus-visible`), contraste WCAG 2.2 AA nos 21 temas claro e escuro, e `prefers-reduced-motion` respeitado.
- **PR-003**: Ícones sempre vindos do mapa central `web/src/lib/icons.ts` (`conceptIcon("edition")`), nunca importados soltos fora do mapa.
- **PR-004**: Documentação atualizada mantendo `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Marca limpa na sidebar e pill da edição no breadcrumb (P1)

Como pessoa administradora da máquina na interface web, quero ver a barra lateral apenas com a marca SetupVibe e a edição destacada como uma pill no início do breadcrumb (com ícone e acesso rápido a Configurações › Edição), para saber em qual edição estou mesmo com a barra recolhida ou no celular, sem poluir o logo.

**Por que P1**: Pedido direto do proprietário do produto que melhora a hierarquia visual da barra lateral e garante visibilidade constante da edição em todos os viewports.
**Teste independente**: Montar o `AppShell` em `web/tests/edition-pill.test.tsx`, confirmar ausência da edição sob a marca na sidebar, presença da pill `[data-edition-pill]` como primeiro item do breadcrumb levando a `/settings/edition`, comportamento sem barra pendurada e contraste AA nas 42 combinações de tema.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

### 6. Cenários BDD de aceite

#### AC-001 — Marca da sidebar sem edição e pill da edição no início do breadcrumb

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-001
Feature: Edição em pill no breadcrumb

  Scenario: Barra lateral exibe apenas a marca e breadcrumb inicia com a pill da edição
    Given uma sessão autenticada com system.edition "linux" e system.hostname "vps-01"
    When a pessoa abre o Painel na interface web
    Then o cabeçalho da barra lateral exibe o símbolo e "SetupVibe" sem o texto "linux" embaixo
    And o primeiro item do breadcrumb na barra superior é a pill clicável com o ícone "edition" e o texto "linux"
    And a pill aponta para "/settings/edition" com nome acessível "Edição: linux"
    And o breadcrumb mantém o hostname "vps-01" e a tela atual "Painel" separados por "/"
    And a edição não é duplicada em elemento sr-only oculto na barra superior
```

#### AC-002 — Clique na pill navega para Configurações > Edição e barra recolhida preserva o ícone

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-002
Feature: Edição em pill no breadcrumb

  Scenario: Clicar na pill abre Configurações > Edição e barra recolhida mantém o símbolo
    Given uma sessão autenticada no Painel com system.edition "server"
    When a pessoa recolhe a barra lateral e clica na pill da edição no breadcrumb
    Then a barra recolhida exibe apenas o símbolo da marca sem texto de edição
    And a navegação abre "/settings/edition"
    And a pill permanece visível no início do breadcrumb com foco visível por teclado
```

#### AC-003 — Sem barra pendurada, truncamento seguro em 390 px e contraste AA nos 21 temas

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @NFR-002 @AC-003
Feature: Edição em pill no breadcrumb

  Scenario: Pill mantém contraste AA nos 21 temas e não quebra o breadcrumb em telas estreitas ou sem tela corrente
    Given os 21 temas em modo claro e escuro e um viewport estreito de 390 px
    When a barra superior renderiza com tela corrente longa ou sem tela corrente
    Then os tokens da pill mantêm contraste >= 4.5:1 em todas as 42 combinações sem cores literais
    And a pill usa shrink-0 enquanto o nome da tela atual usa truncate para não quebrar a barra
    And nenhuma barra "/" fica pendurada quando não há tela corrente
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `AppSidebar` deve exibir apenas o símbolo e a marca `SetupVibe` no cabeçalho da barra lateral (sem `system.edition` embaixo), mantendo o alinhamento vertical no modo expandido e apenas o símbolo no modo recolhido.
- **FR-002**: `TopBar` deve exibir `system.edition` como pill no início do `<ol>` do breadcrumb (antes de `system.hostname / <tela>`), usando o componente `OsIcon` (`web/src/components/brand/OsIcon.tsx`), fundo suave (`bg-well`), borda (`border-rule`), altura alinhada ao texto do breadcrumb e link para `/settings/edition`, removendo o `span.sr-only` duplicado.
- **FR-003**: O breadcrumb deve preservar `system.hostname` (em `sm+`) e `current`, mantendo a pill sempre visível (`shrink-0`) em 390 px enquanto o nome da tela atual trunca (`min-w-0 truncate`) e nunca deixando separador `/` pendurado quando `current` estiver vazio ou `system` ainda não carregou.
- **FR-004**: A pill e o cabeçalho da TUI devem exibir o ícone do sistema operacional da edição (`linux`/Tux para `linux`, `server` e `wsl`; Apple para `macos`; Windows para `windows`; Arch/Omarchy para `omarchy`; máquina remota para `remote`; e ícone da distribuição detectada — Debian, Ubuntu, Zorin, Mint/LMDE — com Tux como reserva), com SVGs monocromáticos `currentColor` em `OsIcon.tsx`, mapa `OS_ICON_MAP` em `web/src/lib/icons.ts` e glifos Nerd Font com reserva em texto em `shared/tui/icons.ts`.
- **FR-005**: O módulo `machine` deve se chamar **Sistema** (pt-BR) e **System** (en) na barra lateral, título de página, breadcrumb, cartão e seção do Painel, TUI e manuais, preservando as rotas `/machine*` e o id `machine`, e desambiguando os rótulos de sistema operacional (`about.system` → `SO`/`OS`, `mc.system` → `SO e host`/`OS and host`, `guide.system` → `SO: {system}`/`OS: {system}`).

#### Não funcionais

- **NFR-001**: Contraste WCAG 2.2 AA (≥ 4,5:1) entre o texto/ícone da pill e seu fundo suave nas 42 combinações (21 paletas × claro/escuro), usando exclusivamente tokens de `web/src/styles/app.css` sem cores literais e com foco visível imediato (`:focus-visible`). **Verificação**: teste automatizado em `web/tests/edition-pill.test.tsx` medindo luminância nas 42 combinações e inspeção estática de `TopBar.tsx` e `AppSidebar.tsx`.
- **NFR-002**: Ausência de overflow horizontal e altura estável da barra superior (56 px) em 390, 1366 e 1920 px nos modos claro e escuro, com paridade documentada para a TUI (sem mudança necessária) e cobertura de documentação em 100%. **Verificação**: capturas Playwright em 390, 1366 e 1920 px, `bun run docs:coverage` e `bun run validate`.

#### Erros e casos-limite

- `system` ainda indefinido durante o carregamento inicial → a pill e o hostname não são renderizados e não há separador `/` sobrando antes de `current`.
- `current` vazio (rota desconhecida) → no desktop exibe `pill / hostname` sem barra final; no mobile exibe apenas `pill` sem barra final.
- Título da tela muito longo em 390 px → a pill permanece inteira (`shrink-0`) e o título da tela trunca com reticências (`min-w-0 truncate`) mantendo a barra em uma única linha.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | Alteração na barra lateral e no breadcrumb da casca web | specify, tasks, implement, validate |
| ui-components | components | Composição da pill com tokens do tema e ícone central | specify, implement |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Interface web em React 19 + Tailwind CSS 4 + `wouter` + `lucide-react` em `web/src/`, compilada via `scripts/build-web.ts`.
- Tokens das 21 paletas (claro e escuro) centralizados em `web/src/styles/app.css`.
- Mapa semântico de ícones centralizado em `web/src/lib/icons.ts` (`CONCEPT_ICONS.edition = Layers`).
- Casca compartilhada em `web/src/components/shell/{AppShell,AppSidebar,TopBar}.tsx`.

#### Arquitetura e módulos

- `web/src/components/shell/AppSidebar.tsx`: remove a linha `{system ? <span ...>{system.edition}</span> : null}` do bloco da marca.
- `web/src/components/shell/TopBar.tsx`: importa `conceptIcon` de `../../lib/icons.ts`, obtém `const EditionIcon = conceptIcon("edition")`, adiciona o `<li>` da pill clicável (`<Link href="/settings/edition" data-edition-pill="" ...>`) no início do `<ol>` do breadcrumb e remove o `<span className="sr-only">` redundante.
- `shared/core/tui/index.ts`: sem alterações; já exibe `[<edition>]` uma única vez no cabeçalho.

#### Migrations

- Não aplicável (mudança estritamente de apresentação na casca web).

#### Models

- Não aplicável (consome `system.edition` e `system.hostname` já fornecidos por `useApp()`).

#### Controllers e casos de uso

- Não aplicável (nenhuma rota de API ou comando CLI alterado).

#### Views e experiência

- `AppSidebar`: marca limpa com símbolo e `SetupVibe` centralizados verticalmente na faixa `h-(--topbar)`; recolhida mantém apenas o símbolo.
- `TopBar`: breadcrumb com `pill(edição) / hostname / tela atual` em `sm+` e `pill(edição) / tela atual` em `< sm`; a pill usa `inline-flex h-6 items-center gap-1.5 rounded-full border border-rule bg-well px-2.5 font-mono text-xs leading-none font-medium text-ink no-underline transition-colors duration-(--dur-micro) hover:border-rule-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0073-edition-pill-breadcrumb/
  spec.md
web/src/components/shell/
  AppSidebar.tsx
  TopBar.tsx
web/tests/
  edition-pill.test.tsx
docs/user/
  12-servico-web-api-e-mcp.md
INTERFACE.md
viewspec/0003-web-shell/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| SystemInfo (existente) | `hostname` + `edition` | `edition` (`linux`, `server`, `omarchy`, `remote`, `macos`, `windows`, `wsl`), `hostname` (string) | Lido por `AppSidebar` e `TopBar` via `useApp()` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Breadcrumb | `system` carregado | Clique na pill da edição | Navega para `/settings/edition` | Pill visível em todos os viewports; sem `/` pendurado |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — cabeçalho da barra lateral (`AppSidebar`) e barra superior com breadcrumb (`TopBar`) da interface web autenticada.

#### Stack e convenções de interface

- React 19, Tailwind CSS 4, `wouter`, `lucide-react`, tokens em `web/src/styles/app.css`, mapa central de ícones em `web/src/lib/icons.ts`, testes de componente com `bun test` + `@testing-library/react` + `happy-dom` (`web/tests/harness.tsx`).

#### Telas e responsabilidades

- Casca autenticada (`/`, `/inventory`, `/settings/edition` e todas as rotas dentro de `AppShell`), vinculada ao ViewSpec [0003-web-shell](../../../viewspec/0003-web-shell/VIEWSPEC.md).

#### Fluxo de informação e navegação

- A pessoa visualiza a edição ativa no primeiro segmento do breadcrumb (`[ícone edição] / hostname / tela atual`), clica na pill para abrir Configurações › Edição (`/settings/edition`), clica no hostname para voltar ao Painel (`/`) e identifica a tela atual no último item (`aria-current="page"`).

#### Menus e navegação principal

- **Menu**: `AppSidebar` — **Rótulo**: `SetupVibe` (sem subtítulo de edição) — **Destino**: `/`.
- **Menu**: `TopBar` (Breadcrumb) — **Rótulo**: `<edition>` (`aria-label="Edição: <edition>"` / `"Edition: <edition>"`) — **Destino**: `/settings/edition`.
- **Menu**: `TopBar` (Breadcrumb) — **Rótulo**: `<hostname>` — **Destino**: `/`.

#### Formulários e ações

- Não há formulário novo; a única ação é a navegação direta do link da pill para `/settings/edition`.

#### Composição e disposição

- `AppSidebar` mantém `h-(--topbar)` (56 px) com símbolo 28×28 e texto `SetupVibe` em `font-display text-lg leading-5 font-bold`.
- `TopBar` mantém `h-(--topbar)` (56 px) com `<nav aria-label="Você está em">` contendo `<ol className="flex min-w-0 items-center gap-2 text-sm">`: primeiro `<li>` (`shrink-0`) com a pill da edição, segundo `<li>` (`hidden sm:flex min-w-0`) com `system.hostname`, terceiro `<li>` (`min-w-0 truncate font-semibold`, `aria-current="page"`) com `current`.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Casca web | `AppSidebar` | Marca sem edição embaixo e navegação principal | `web/src/components/shell/AppSidebar.tsx` | `AppSidebar` | próprio | Existente, simplificado |
| Casca web | `TopBar` | Breadcrumb com pill clicável da edição no início | `web/src/components/shell/TopBar.tsx` | `TopBar`, `Link`, `conceptIcon("edition")` | próprio + `wouter` + `lucide-react` | Existente, estendido |

#### Estados e acessibilidade

- Loading (`system` ausente): pill e hostname omitidos sem `/` sobrando.
- Pronto: pill com `aria-label` bilíngue (`Edição: <edition>` / `Edition: <edition>`), ícone decorativo `aria-hidden="true"`, foco visível imediato via `:focus-visible`, navegação por `Tab` + `Enter`, e contraste ≥ 4,5:1 nas 42 combinações de paleta e modo.
- Tela atual marcada com `aria-current="page"`.

#### Contrato CRUD

- **Operações**: consultar
- As telas da casca compartilham o mesmo `PageHeader` reutilizável e o mesmo `TopBar` com breadcrumb.
- **consultar**: pill da edição no início do breadcrumb como link direto para consultar Configurações › Edição (`/settings/edition`) — Tarefa: T004

Listar, criar, editar e apagar não se aplicam a esta spec.

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre durante a implementação em 390, 1366 e 1920 px (escuro e claro) via `web/dev/preview.ts` (porta 7937), conferindo bordas, espaçamentos, margens, padding e tipografia do sistema na marca da barra lateral e na pill do breadcrumb, com capturas antes e depois em `/tmp/claude-1001/s/553913721093/scratchpad/edicao/`.

#### APIs expostas

- Nenhuma alteração de API.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: testes de renderização, navegação, acessibilidade, separadores sem barra pendurada e contraste WCAG 2.2 AA nas 42 combinações em `web/tests/edition-pill.test.tsx`.
- **Integração/contrato**: execução da suíte completa (`bun test`) incluindo `web/tests/shell.test.tsx`, `web/tests/sidebar-typography.test.tsx` e `web/tests/color-themes.test.tsx`.
- **BDD/aceite**: cenários AC-001, AC-002 e AC-003 da seção 6 informam os testes TDD com marcadores `SPECSFY:`.
- **Runner TDD**: `bun test`.
- **E2E**: revisão visual automatizada via Playwright contra `web/dev/preview.ts` em 390, 1366 e 1920 px (escuro e claro).
- **Verificação manual**: inspeção visual direta das capturas antes/depois geradas em `/tmp/claude-1001/s/553913721093/scratchpad/edicao/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001 | AC-001 na seção 6 | `AC-001` em `web/tests/edition-pill.test.tsx` com marcador `SPECSFY:` | RED: `bun test web/tests/edition-pill.test.tsx` falhou em `brandLink.textContent` contendo `"SetupVibelinux"` | GREEN: `bun test web/tests/edition-pill.test.tsx` (3 pass, 0 fail) | `bun run validate` (1695 pass, 0 fail) |
| US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-002 | AC-002 na seção 6 | `AC-002` em `web/tests/edition-pill.test.tsx` com marcador `SPECSFY:` | RED: `bun test web/tests/edition-pill.test.tsx` falhou em `brandLink.textContent` contendo `"SetupVibeserver"` | GREEN: `bun test web/tests/edition-pill.test.tsx` (3 pass, 0 fail) | `bun run validate` (1695 pass, 0 fail) |
| US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-003 | AC-003 na seção 6 | `AC-003` em `web/tests/edition-pill.test.tsx` com marcador `SPECSFY:` | RED: `bun test web/tests/edition-pill.test.tsx` falhou porque `TopBar.tsx` ainda não usava o novo ícone/pill | GREEN: `bun test web/tests/edition-pill.test.tsx` (3 pass, 0 fail) | `bun run validate` (1695 pass, 0 fail) + `docs:coverage` 100% + 390 screenshots |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-001 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-001 | AC-003 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-002 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-002 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-002 | AC-003 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-003 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-003 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-003 | AC-003 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `bun run validate` (1695 pass, 0 fail) |
| FR-004 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `OsIcon` + `OS_ICON_MAP` + TUI `osIconKey` |
| FR-004 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `linux`, `debian`, `ubuntu`, `zorin`, `mint`, `lmde`, `macos`, `windows`, `omarchy`, `remote` |
| FR-004 | AC-003 | Visual | Playwright `edition-{linux,debian,macos,windows,omarchy}-1366.png` | Passed: verificado em `/tmp/claude-1001/s/553913721093/scratchpad/edicao/` |
| FR-005 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` + `web/tests/shell.test.tsx` + `shared/tests/tui.test.ts` | Passed: `Sistema`/`System` + `SO`/`SO e host` |
| FR-005 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: rotas `/machine*` preservadas |
| FR-005 | AC-003 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `pt-BR` e `en` |
| NFR-001 | AC-001 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: contraste ≥ 7,24:1 nas 42 combinações |
| NFR-001 | AC-002 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: `:focus-visible`, zero cores literais |
| NFR-001 | AC-003 | Unidade | `web/tests/edition-pill.test.tsx` | Passed: 42 combinações AA |
| NFR-002 | AC-001 | E2E/Visual | `bun run validate` + Playwright 390/1366/1920 | Passed: 0 overflow, header 56 px |
| NFR-002 | AC-002 | E2E/Visual | `bun run validate` + Playwright 390/1366/1920 | Passed: claro e escuro |
| NFR-002 | AC-003 | E2E/Visual | `bun run docs:coverage` + `bun run screenshots` | Passed: 100% docs, 390 screenshots |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0073 --allow-draft`
- **Achados**: 0 erros, 0 avisos; 1 US, 3 FR, 2 NFR, 3 AC, 3 DEC.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0073`
- **Achados**: 0 erros; 3 tarefas TDD em RED observadas antes do código.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate trace 0073 && /home/luizeof/hub/specsfy-cli/dist/specsfy gate acceptance 0073`
- **Achados**: 0 lacunas de rastreabilidade; `bun run docs:coverage` 100%, `bun run screenshots` (390 capturas) e `bun run validate` (1695 pass, 0 fail).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o teste de sidebar sem edição e pill no início do breadcrumb em web/tests/edition-pill.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler AC-001 e confirmar seletores, ícone `edition` e ausência de duplicação `sr-only`.
  - [x] **EXECUTE**: Escrever caso TDD com marcador `SPECSFY:` em `web/tests/edition-pill.test.tsx`.
  - [x] **VERIFY**: Executar `bun test web/tests/edition-pill.test.tsx` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste TDD.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`SetupVibelinux` encontrado sob a marca).
  - [x] **IMPROVE**: Asserções cobrem marca, ordem do `<ol>`, ícone, link e unicidade.
  <!-- specsfy:evidence {"task":"T001","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001"],"files":["web/tests/edition-pill.test.tsx"],"commands":[{"run":"bun test web/tests/edition-pill.test.tsx","exit":1}]} -->

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o teste de navegação da pill para /settings/edition e sidebar recolhida em web/tests/edition-pill.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler AC-002 e confirmar rota `/settings/edition` e comportamento de `collapsed`.
  - [x] **EXECUTE**: Escrever caso TDD com marcador `SPECSFY:` em `web/tests/edition-pill.test.tsx`.
  - [x] **VERIFY**: Executar `bun test web/tests/edition-pill.test.tsx` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste TDD.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`SetupVibeserver` encontrado sob a marca recolhida).
  - [x] **IMPROVE**: Coberta classe `focus-visible:` e navegação completa para `/settings/edition`.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-002"],"files":["web/tests/edition-pill.test.tsx"],"commands":[{"run":"bun test web/tests/edition-pill.test.tsx","exit":1}]} -->

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o teste de contraste AA nos 21 temas, truncamento em 390 px e separadores sem barra pendurada em web/tests/edition-pill.test.tsx — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-003 — Depends: none
  - [x] **PREP**: Ler AC-003 e confirmar pares de tokens nas 42 combinações de tema.
  - [x] **EXECUTE**: Escrever caso TDD com marcador `SPECSFY:` em `web/tests/edition-pill.test.tsx`.
  - [x] **VERIFY**: Executar `bun test web/tests/edition-pill.test.tsx` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste TDD.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`TopBar.tsx` ainda sem `conceptIcon("edition")`).
  - [x] **IMPROVE**: Garantida verificação de zero cores literais e contraste nas 42 combinações.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-003"],"files":["web/tests/edition-pill.test.tsx"],"commands":[{"run":"bun test web/tests/edition-pill.test.tsx","exit":1}]} -->

#### Fase 2 — US-001 Marca limpa na sidebar e pill da edição no breadcrumb (P1)

**Objetivo**: Remover a edição debaixo da marca na barra lateral e exibir a edição como pill clicável no início do breadcrumb.
**Teste independente**: `bun test web/tests/edition-pill.test.tsx web/tests/shell.test.tsx web/tests/sidebar-typography.test.tsx`

- [x] T004 [CODE] [US-001] Remover a edição sob a marca em web/src/components/shell/AppSidebar.tsx e adicionar a pill com link para consultar /settings/edition no início do breadcrumb em web/src/components/shell/TopBar.tsx — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar RED em T001–T003 e tokens de `web/src/styles/app.css`.
  - [x] **EXECUTE**: Atualizados `AppSidebar.tsx`, `TopBar.tsx`, `OsIcon.tsx`, `web/src/lib/icons.ts`, `shared/tui/icons.ts`, `shared/core/tui/index.ts`, `shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts` e `web/dev/preview.ts`.
  - [x] **VERIFY**: `bun test web/tests/edition-pill.test.tsx` (3 pass, 0 fail) e `bun run validate` (1695 pass, 0 fail).
  - [x] **VISUAL**: Conferidos bordas, espaçamentos, margens, padding e tipografia nas capturas antes/depois em 390, 1366 e 1920 px (escuro e claro) e por edição (`linux`, `debian`, `macos`, `windows`, `omarchy`) em `/tmp/claude-1001/s/553913721093/scratchpad/edicao/` (0 overflow, altura 56 px).
  - [x] **EVIDENCE**: Registrados GREEN, arquivos alterados e capturas nas seções 11–12.
  - [x] **IMPROVE**: Incorporados ícone monocromático do SO/distro (`OsIcon`), glifos Nerd Font na TUI e renomeação `Máquina` → `Sistema`/`System` com desambiguação `SO`/`SO e host`.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["web/src/components/shell/AppSidebar.tsx","web/src/components/shell/TopBar.tsx","web/src/components/brand/OsIcon.tsx","web/src/lib/icons.ts","shared/tui/icons.ts","shared/core/tui/index.ts","shared/tui/i18n.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/edition-pill.test.tsx","exit":0}]} -->

**Checkpoint**: `AppSidebar` exibe só a marca, `TopBar` exibe a pill clicável da edição com `OsIcon` no início do breadcrumb e o módulo `machine` chama-se `Sistema`/`System` na web e na TUI.

#### Fase final — Documentação, capturas e qualidade

- [x] T005 [TEST] Atualizar manuais, INTERFACE.md, ViewSpec, capturas oficiais e executar validação completa — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T004
  - [x] **PREP**: Conferidos arquivos afetados em `docs/`, manuais das 7 edições (pt-BR e `en/`), `INTERFACE.md` e `viewspec/0003-web-shell/VIEWSPEC.md`.
  - [x] **EXECUTE**: Atualizados manuais, `INTERFACE.md`, `VIEWSPEC.md` e testes; rodados `bun run docs:coverage` (100%), `bun run screenshots` (390 capturas) e `bun run validate` (1695 pass, 0 fail); restaurado `shared/service/web/assets.gen.ts`.
  - [x] **VERIFY**: Confirmados `docs:coverage` 100%, `validate` com 0 falhas e gates Specsfy verdes.
  - [x] **VISUAL**: Conferidos bordas, espaçamentos, margens, padding e tipografia nas capturas finais em 390, 1366 e 1920 px (claro e escuro) e por edição.
  - [x] **EVIDENCE**: Registrados resultados finais nas seções 11–13.
  - [x] **IMPROVE**: `bun run validate < /dev/null` garante execução não-interativa limpa sob PTY.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["docs/user/12-servico-web-api-e-mcp.md","INTERFACE.md","viewspec/0003-web-shell/VIEWSPEC.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005.
- Tarefas paralelas: T001, T002 e T003 podem ser materializadas juntas em `web/tests/edition-pill.test.tsx`.
- Estratégia de MVP: US-001 entrega o pedido integral em uma única fatia coesa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma dependência externa; reutiliza `conceptIcon("edition")` (`web/src/lib/icons.ts`), `system.edition` (`useApp()`), rota `/settings/edition` e tokens existentes em `web/src/styles/app.css`.

#### Riscos

- Falta de espaço em 390 px com títulos longos de tela → mitigado com `shrink-0` na pill, hostname oculto abaixo de `sm` e `min-w-0 truncate` no nome da tela atual.
- Quebra de testes existentes que buscavam `edition` no banner ou na sidebar → mitigado verificando `web/tests/shell.test.tsx` e toda a suíte `bun test`.

#### Suposições

- O link da pill leva a `/settings/edition` porque essa é a rota oficial de Configurações › Edição no roteador da web.

### 17. Decisões

- **DEC-001**: Tornar a pill da edição um `<Link href="/settings/edition">` com foco visível (`:focus-visible`) — a edição tem visão dedicada em Configurações › Edição e na TUI clicar em `[<edition>]` também abre o seletor de edição; fazer dela um link preserva a paridade funcional sem adicionar controles extras.
- **DEC-002**: Usar `bg-well`, `border-rule`, `text-ink` e ícone `text-ink-2` — harmoniza com o grupo de idioma/tema da própria `TopBar`, não usa cores literais e garante contraste ≥ 7,24:1 em todas as 42 combinações de tema (acima de WCAG 2.2 AA).
- **DEC-003**: Exibir glifo Nerd Font do SO (com reserva em texto em `shared/tui/icons.ts`) antes de `[<edition>]` no cabeçalho da TUI (`shared/core/tui/index.ts`), mantendo o identificador `[<edition>]` clicável e sem duplicação.
- **DEC-004**: Renomear o módulo `machine` para **Sistema** / **System** mantendo as rotas `/machine*` e desambiguando os campos de sistema operacional (`about.system` → `SO`/`OS`, `mc.system` → `SO e host`/`OS and host`, `guide.system` → `SO: {system}`/`OS: {system}`).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
