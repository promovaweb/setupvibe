# Especificação integrada: Redesenho da sidebar e da tipografia da web (Hallmark)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0056 |
| Slug | 0056-sidebar-typography |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Redesenho visual da sidebar com três opções de marcador ativo (padrão implementado + comparativo em capturas) e elevação da escala tipográfica com face de display OFL embutida, restrito à interface web, mantendo os onze temas da spec 0055 e a densidade de 1366×768. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: barra lateral da casca autenticada (`AppSidebar` e `AppShell`) e escala tipográfica global da interface web (`web/src/styles/app.css` e `fonts.css`) |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu o redesenho da sidebar e da tipografia da interface web do SetupVibe 2 (captura em `specs/inbox/processed/2026-12-09-134637-sidebar-typography.md`):

- O indicador atual de item ativo na `AppSidebar` — uma barra vertical fina de 2 px encostada à esquerda (`w-0.5 rounded-full bg-side-signal`) sobre fundo chapado `bg-side-2` — é visualmente fraco e genérico, não agradando ao dono do produto.
- A tipografia atual usa **Inter** tanto para títulos quanto para o corpo, com base de 16 px (`--text-base: 1rem`, `--text-sm: 0.889rem`, `--text-xs: 0.79rem`), o que deixa a hierarquia entre títulos, rótulos da sidebar e texto corrido pouco marcante e ligeiramente pequena em telas modernas (1366 a 1920 px).

#### Resultado desejado

A barra lateral da interface web é redesenhada sob a skill **Hallmark** (verbo `redesign`, escopo `app`, dentro do sistema de tokens e onze temas da spec 0055):

1. O indicador antigo de barra lateral fina é removido e substituído por um novo marcador padrão — **cápsula de ícone preenchida (`icon-badge`)** em `bg-side-signal text-side` combinada com título do item em `font-display font-semibold`, borda sutil `ring-side-rule` e `kbd` destacado — além de duas alternativas estruturalmente distintas (**aba recortada `cutout-tab`** e **marca tipográfica de terminal `typo-prompt`**) capturadas lado a lado em 390, 1366 e 1920 px para escolha final do dono.
2. A tipografia da web sobe um degrau na escala (corpo em `17 px` / `1.0625rem`, rótulos da sidebar em `15 px` / `0.9375rem`, títulos de página em `26 px` / `1.625rem`) e ganha uma face de display técnica com caráter — **Space Grotesk** (Google Fonts, SIL OFL 1.1, embutida em `brand/fonts/` e `web/src/styles/fonts.css`) — mantendo **Inter** no texto corrido e **JetBrains Mono** nos números, chaves, IDs e comandos.
3. A sidebar melhora hierarquia, espaçamento, ritmo, estados (hover, foco, ativo, recolhido, submódulos e celular) usando exclusivamente tokens dos onze temas, mantendo 1366×768 íntegro sem quebrar tabelas, `SummaryStrip` ou o bento do Painel.

#### Métricas de sucesso

- Barra vertical esquerda de 2 px removida da `AppSidebar`; novo marcador padrão `icon-badge` ativo com contraste ≥ 6,5:1 entre `side-signal` e `side` nos onze temas × dois modos (verificado por teste automatizado).
- Três opções de marcador realmente distintas (`icon-badge`, `cutout-tab`, `typo-prompt`) capturadas em 390, 1366 e 1920 px (Marinho escuro, Marinho claro e Petróleo escuro) com `index.html` comparativo lado a lado.
- Escala tipográfica elevada (`--text-base: 1.0625rem`, `--text-sm: 0.9375rem`, `--text-2xl: 1.625rem`, `--text-figure: 1.3125rem`) com `--font-display: "Space Grotesk"` embutida sob SIL OFL 1.1, `--font-body: "Inter"` e `--font-mono: "JetBrains Mono"`.
- Zero regressões em `bun test web/tests/`, zero erros de TypeScript em `web/`, e `sloplint --render --scope app` sem `FAIL`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Contraste do marcador de ícone preenchido nos onze temas × dois modos (`web/src/styles/app.css`) → a razão de contraste WCAG 2.2 entre `--color-side-signal` e `--color-side` varia de **6,54:1** (`cobre` claro) a **20,12:1** (`monocromo` escuro) nas 22 combinações, superando com folga o piso AA de 3:1 para componentes gráficos e 4,5:1 para texto sem alterar nenhum bloco de cor da spec 0055.
- **R-002**: Seleção de face display com licença OFL e embutimento no build (`scripts/build-web.ts`, `web/src/styles/fonts.css`, `brand/fonts/`) → **Space Grotesk** (pesos variáveis 500–700, SIL OFL 1.1, Google Fonts) possui geometria técnica com aberturas nítidas que harmoniza com Inter e JetBrains Mono, pesa ~36 KB somando `latin` + `latin-ext` em woff2 e pode ser servida pelo mesmo pipeline local (`font-src 'self'`).
- **R-003**: Contratos de teste existentes na web (`web/tests/refine.test.tsx`, `web/tests/redesign.test.tsx`, `web/tests/palette.test.tsx`, `web/tests/shell.test.tsx`, `web/tests/views.test.tsx`) → os testes verificam `[data-active-mark]` com classe `.vt-mark` dentro do item ativo da sidebar, `aria-current="page"` / `"true"`, `[data-label]`, `kbd`, `[data-sub]`, `[data-side-list]`, ausência de cores literais fora dos blocos de token e registro das licenças OFL. Preservar `data-active-mark` e `.vt-mark` no novo marcador mantém a view-transition fluida entre rotas e a semântica intacta.
- **R-004**: Densidade em 1366×768 (`web/src/styles/app.css`, `AppShell.tsx`, `PageHeader.tsx`, `SummaryStrip.tsx`) → elevar `--text-base` de 16 px para 17 px (`+6,25%`), `--text-sm` de 14,22 px para 15 px, `--text-2xl` de 22,78 px para 26 px e `--sidebar` de `14.5rem` (232 px) para `15.5rem` (248 px) deixa `1118 px` de área útil em 1366 px, preservando o bento do Painel, as faixas `SummaryStrip` e as tabelas de até seis colunas acima da dobra.

#### Fontes e contexto consultados

- Brief `11-sidebar.md` com o pedido literal do Luiz (2026-12-09).
- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `viewspec/0003-web-shell/VIEWSPEC.md`.
- `web/src/styles/app.css`, `web/src/styles/fonts.css`, `scripts/build-web.ts`, `web/dev/preview.ts`.
- `web/src/components/shell/AppSidebar.tsx`, `AppShell.tsx`, `TopBar.tsx`, `PageHeader.tsx`, `ViewTabs.tsx`.
- `web/tests/shell.test.tsx`, `refine.test.tsx`, `redesign.test.tsx`, `palette.test.tsx`, `color-themes.test.tsx`, `views.test.tsx`.
- Skill Hallmark (`~/.claude/skills/hallmark/SKILL.md` e `references/redesign.md`).

#### Documentação consultada

- WCAG 2.2 (critérios 1.4.3 contraste de texto ≥ 4,5:1, 1.4.11 contraste de controles ≥ 3:1, 2.4.7 foco visível, 2.5.8 alvo de toque ≥ 44 px).
- Google Fonts — Space Grotesk (SIL Open Font License 1.1, `https://fonts.google.com/specimen/Space+Grotesk`).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As capturas comparativas das três opções de marcador e o `index.html` lado a lado são gerados em `/tmp/claude-1001/s/553913721093/scratchpad/sidebar/`.

#### Dúvidas respondidas

- **Q**: Quais são as três opções de marcador de item ativo e qual fica como padrão? → **A**: Opção A `icon-badge` (padrão: cápsula do ícone preenchida em `bg-side-signal text-side` + texto em `font-display font-semibold` + borda sutil `ring-side-rule`), Opção B `cutout-tab` (aba recortada encaixada na borda direita da sidebar com chevron em `text-side-signal`) e Opção C `typo-prompt` (marca tipográfica de terminal `›` em `font-mono text-side-signal` + traço inferior curto + keycap preenchido) (DEC-001).
- **Q**: Qual face de display e qual escala tipográfica adotar? → **A**: Space Grotesk (OFL 1.1, embutida em woff2) como `--font-display` em títulos (`h1`, `h2`, marca, item ativo da sidebar), Inter como `--font-body` e JetBrains Mono como `--font-mono`; escala elevada um degrau com corpo em `1.0625rem` (17 px) e `--sidebar: 15.5rem` (DEC-002).
- **Q**: Esta spec precisa de alterações na TUI para cumprir a regra de paridade? → **A**: Não; é uma exceção explícita de paridade visual restrita à web (tipografia e marcador ativo da sidebar), sem criar, remover ou alterar qualquer dado, módulo, rota, comando ou tecla (DEC-003).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Redesenho Hallmark da `AppSidebar` e ajustes de casca em `web/src/components/shell/` (remoção da barra esquerda de 2 px, novo marcador padrão `icon-badge`, suporte às variantes `cutout-tab` e `typo-prompt` para preview/comparativo, melhoria de hierarquia, ritmo, espaçamento, ícones, grupos, submódulos, rodapé e estados).
- Nova escala tipográfica em `web/src/styles/app.css` (corpo 17 px, rótulos proporcionais, títulos mais marcantes) e embutimento local da face display **Space Grotesk** (`brand/fonts/space-grotesk-*.woff2`, `brand/fonts/OFL-SpaceGrotesk.txt`, `web/src/styles/fonts.css`, `scripts/build-web.ts`).
- Testes TDD em `web/tests/sidebar-typography.test.tsx` e atualização pontual dos testes existentes que verificavam a face display antiga (`web/tests/palette.test.tsx`) sem afrouxar nenhuma asserção.
- Capturas comparativas das três opções de marcador em `/tmp/claude-1001/s/553913721093/scratchpad/sidebar/` (390, 1366 e 1920 px; Marinho escuro, Marinho claro e Petróleo escuro) com `index.html` lado a lado.
- Sweep Hallmark (`sloplint --render --scope app`) sem `FAIL` e atualização de `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `viewspec/0003-web-shell/VIEWSPEC.md`.

#### Fora de escopo

- Alteração nos blocos de cor dos onze temas (spec 0055) em `web/src/styles/app.css`.
- Qualquer mudança em `shared/`, na TUI, na API, nos manuais das edições ou em `shared/service/web/assets.gen.ts`.
- Execução de `bun run build`, `bun run validate`, operações Git (`git add`, commit, push, tag) ou ClickUp.

#### Atores

- **Pessoa administradora**: usa o console web do SetupVibe 2 em celular (390 px), notebook (1366×768) ou monitor largo (1920 px) nos onze temas e modos escuro/claro para navegar entre módulos e ler dados operacionais.

### 4. Princípios e restrições do projeto

- **PR-001**: Zero cores literais ou `font-family` fora dos blocos de token em `web/src/styles/app.css` (Hallmark Floor 1); blocos de cor dos onze temas da spec 0055 permanecem intactos.
- **PR-002**: Movimento apenas em `transform` e `opacity` (nunca `transition: all`, nunca animar `width`/`height`/`top`/`left`), com fallback parado em `prefers-reduced-motion: reduce` (Hallmark Floor 2 e 7).
- **PR-003**: Toda fonte servida pelo próprio binário (`font-src 'self'`), sob licença SIL OFL 1.1, no máximo duas famílias sans mais a mono.
- **PR-004**: Exceção de paridade TUI registrada (DEC-003): mudança estritamente visual da interface web; dados, módulos, teclas de atalho (`1`–`9`, `0`, `Esc`, `?`, `[`, `]`, `M`) e rotas permanecem idênticos à TUI.

### 5. Histórias de usuário

#### US-001 — Novo marcador de item ativo e sidebar redesenhada (P1)

Como pessoa administradora, quero uma barra lateral redesenhada com um marcador de item ativo mais marcante no lugar da barra fina esquerda, para identificar imediatamente o módulo e a visão ativos em qualquer tema e largura de tela.

**Por que P1**: Pedido direto do dono do produto; a sidebar é persistente em todas as telas autenticadas.
**Teste independente**: Montar `AppShell` em `/` e `/machine/cpu` e conferir a remoção da barra vertical esquerda (`w-0.5`), a presença do novo marcador `data-active-mark` com `vt-mark` e `data-marker="icon-badge"`, a preservação de grupos, contadores, submódulos, modo recolhido, foco visível e `aria-current`.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001, NFR-003

#### US-002 — Tipografia mais marcante e escala elevada (P1)

Como pessoa administradora, quero títulos mais marcantes e uma escala tipográfica ligeiramente maior, para ler a sidebar, cabeçalhos e conteúdos com mais conforto sem quebrar o layout de 1366×768.

**Por que P1**: Melhora legibilidade e identidade visual em toda a aplicação web.
**Teste independente**: Inspecionar `web/src/styles/app.css`, `web/src/styles/fonts.css` e `brand/fonts/` para confirmar Space Grotesk OFL em `--font-display`, Inter em `--font-body`, JetBrains Mono em `--font-mono`, `--text-base` em `1.0625rem` (17 px) e capturas sem overflow em 390, 1366 e 1920 px.
**Requisitos**: FR-004, FR-005, NFR-002, NFR-003

#### US-003 — Três opções comparáveis e compatibilidade com os onze temas (P1)

Como dono do produto, quero comparar três opções distintas de marcador de item ativo em capturas lado a lado nos temas Marinho (escuro e claro) e Petróleo (escuro), para escolher a direção definitiva com segurança.

**Por que P1**: Permite decisão visual informada sem retrabalho de arquitetura.
**Teste independente**: Verificar a renderização das três variantes (`icon-badge`, `cutout-tab`, `typo-prompt`), o contraste AA dos tokens da sidebar nos onze temas × dois modos, o `sloplint --render --scope app` sem `FAIL` e o `index.html` comparativo com capturas em 390, 1366 e 1920 px.
**Requisitos**: FR-002, FR-006, NFR-001, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Novo marcador padrão na sidebar expandida, recolhida e com submódulos

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @NFR-003 @NFR-004 @AC-001
Feature: Novo marcador de item ativo na sidebar redesenhada

  Scenario: Item ativo usa o marcador icon-badge no lugar da barra vertical fina
    Given a pessoa administradora está autenticada na interface web
    When abre a rota "/" e depois navega para "/machine/cpu"
    Then o item ativo da sidebar não renderiza a barra vertical esquerda antiga de 2px
    And o item ativo exibe o marcador "icon-badge" com data-active-mark e classe vt-mark
    And o item pai mantém aria-current="true" e o subitem aberto mantém aria-current="page" com seu próprio indicador de subitem
    And ao recolher a sidebar para ícones o marcador permanece legível com aria-current preservado
```

#### AC-002 — Escala tipográfica elevada e face de display embutida

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @NFR-003 @NFR-004 @AC-002
Feature: Tipografia mais marcante e maior

  Scenario: Tokens tipográficos e fontes locais carregam Space Grotesk, Inter e JetBrains Mono
    Given o arquivo web/src/styles/app.css e os assets locais de fonte
    When o estilo é inspecionado e carregado no navegador
    Then --font-display usa "Space Grotesk", --font-body usa "Inter" e --font-mono usa "JetBrains Mono"
    And os arquivos woff2 e a licença SIL OFL 1.1 de Space Grotesk existem localmente sem URL externa
    And --text-base é 1.0625rem (17px), --text-sm é 0.9375rem (15px), --text-2xl é 1.625rem (26px) e --text-figure é 1.3125rem (21px)
```

#### AC-003 — Três opções distintas de marcador, onze temas, movimento reduzido e sem regressão de layout

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @NFR-003 @NFR-004 @AC-003
Feature: Variantes de marcador, temas e acessibilidade

  Scenario: Três variantes de marcador funcionam nos onze temas sem cores literais e respeitando movimento reduzido
    Given os onze temas de cor nos modos escuro e claro
    When a sidebar renderiza as variantes "icon-badge", "cutout-tab" e "typo-prompt"
    Then cada variante produz marcação visual distinta usando apenas tokens da sidebar
    And o contraste entre side-signal e side permanece >= 4.5:1 em todas as 22 combinações
    And nenhuma animação altera width, height, top ou left e todas param em prefers-reduced-motion: reduce
    And em 390, 1366 e 1920 px não há overflow horizontal nem quebra do Painel, SummaryStrip ou tabelas
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Remover da `AppSidebar` o indicador anterior de barra vertical esquerda de 2 px (`w-0.5 rounded-full bg-side-signal`) tanto nos itens principais quanto nos subitens.
- **FR-002**: Implementar o marcador padrão `icon-badge` (cápsula de ícone preenchida `bg-side-signal text-side` com `data-active-mark=""` e `vt-mark`, texto `font-display font-semibold`, superfície sutil `bg-side-2` com borda `ring-side-rule`) e suportar via prop/parâmetro de preview as variantes alternativas `cutout-tab` e `typo-prompt`, todas com `aria-current`, foco visível e suporte ao modo recolhido e drawer móvel.
- **FR-003**: Refinar hierarquia, espaçamento, ritmo, ícones, grupos, contadores, submódulos e rodapé da `AppSidebar` preservando todos os links, teclas, `data-label`, `data-count`, `data-sub`, `data-side-list`, `data-more-above`, `data-more-below` e o comportamento responsivo (< 60rem em `Dialog` sheet).
- **FR-004**: Adotar **Space Grotesk** (Google Fonts, SIL OFL 1.1, subsets `latin` e `latin-ext` em `brand/fonts/` e `web/src/styles/fonts.css`) em `--font-display`, aplicando-a em `h1`, `h2`, marca na sidebar e rótulo do item ativo, mantendo **Inter** em `--font-body` e **JetBrains Mono** em `--font-mono`.
- **FR-005**: Elevar a escala tipográfica em `@theme` de `web/src/styles/app.css` um degrau (`--text-xs: 0.8125rem`, `--text-sm: 0.9375rem`, `--text-base: 1.0625rem`, `--text-lg: 1.1875rem`, `--text-xl: 1.375rem`, `--text-2xl: 1.625rem`, `--text-3xl: 1.875rem`, `--text-4xl: 2.125rem`, `--text-figure: 1.3125rem`) e ajustar `--sidebar: 15.5rem` para acomodar os rótulos maiores sem truncamento prematuro.
- **FR-006**: Gerar capturas das três opções de marcador em 390, 1366 e 1920 px (Marinho escuro, Marinho claro e Petróleo escuro) em `/tmp/claude-1001/s/553913721093/scratchpad/sidebar/` com `index.html` comparativo lado a lado.

#### Não funcionais

- **NFR-001**: Contraste WCAG 2.2 AA (≥ 4,5:1 texto, ≥ 3:1 controles/ícones) em todos os onze temas × dois modos sem cores literais fora dos blocos de token. **Verificação**: `bun test web/tests/sidebar-typography.test.tsx web/tests/color-themes.test.tsx web/tests/palette.test.tsx`.
- **NFR-002**: Zero fontes ou recursos externos (`font-src 'self'`, `style-src 'self'`), licença SIL OFL 1.1 em `brand/fonts/OFL-SpaceGrotesk.txt`. **Verificação**: `bun test web/tests/sidebar-typography.test.tsx web/tests/palette.test.tsx`.
- **NFR-003**: Movimento restrito a `transform` e `opacity`, durações pelos tokens `--dur-*`, parado em `prefers-reduced-motion: reduce`, e 1366×768 preservado sem overflow horizontal de 390 a 1920 px. **Verificação**: `sloplint.mjs --render --scope app` + inspeção das capturas.
- **NFR-004**: Documentação viva sincronizada (`DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `viewspec/0003-web-shell/VIEWSPEC.md`) e carimbo Hallmark atualizado no topo de `web/src/styles/app.css`. **Verificação**: revisão dos arquivos e testes.

#### Erros e casos-limite

- Sidebar em janela baixa (1366×768) com submenu aberto (ex.: Máquina ou Configurações) → lista continua rolando entre a marca e o rodapé, levando o item/subitem ativo à vista com esmaecimento `data-more-above` / `data-more-below`.
- Parâmetro de marcador inválido na URL de preview → cai silenciosamente no marcador padrão `icon-badge`.
- Modo recolhido com item pendente (Migração) ou contador → cápsula do ícone ativo mantém o ponto de pendência e o contador legíveis sem sobreposição destrutiva.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | Redesenho da casca web e escala tipográfica | specify, implement, validate |
| ui-components | components | Alteração de `AppSidebar`, `AppShell` e `PageHeader` | specify, implement, validate |

#### Contexto existente

- Interface web em `web/` (React 19, Tailwind 4 via `bun-plugin-tailwind`, `wouter`, `lucide-react`), servida pelo binário via `scripts/build-web.ts`.
- Onze temas de cor em `web/src/styles/app.css` (`@theme`, `:root[data-theme="light"]`, `:root` com `--pal-*` e seletores `data-palette` + `data-theme`, spec 0055).
- Casca em `web/src/components/shell/` (`AppShell.tsx`, `AppSidebar.tsx`, `TopBar.tsx`, `PageHeader.tsx`, `ViewTabs.tsx`, `ShortcutsDialog.tsx`, `ConnectionBadge.tsx`).

#### Arquitetura e módulos

- `web/src/components/shell/AppSidebar.tsx`: introduz o tipo exportado `SidebarMarker = "icon-badge" | "cutout-tab" | "typo-prompt"` (padrão `"icon-badge"`), lido opcionalmente via prop `marker` (e resolvido em `AppShell` por query `?marker=` somente para visualização comparativa, mantendo `"icon-badge"` como padrão). Remove a barra esquerda de 2 px, refina grupos, espaçamento, ícones, subitens e rodapé.
- `web/src/styles/app.css`: atualiza carimbo Hallmark nas linhas iniciais, troca `--font-display` para `"Space Grotesk"`, sobe a escala `--text-*` um degrau, ajusta `--sidebar` para `15.5rem`, adiciona tracking de display em `h1`/`h2` e estilos de marcador (`data-marker`) usando apenas tokens existentes.
- `web/src/styles/fonts.css` + `brand/fonts/space-grotesk-latin.woff2` + `brand/fonts/space-grotesk-latin-ext.woff2` + `brand/fonts/OFL-SpaceGrotesk.txt` + `scripts/build-web.ts`: embutem Space Grotesk (500–700) no mesmo pipeline local de Inter e JetBrains Mono.

#### Migrations

- Não aplicável (nenhuma tabela ou schema de banco alterado).

#### Models

- Não aplicável (nenhum modelo de domínio ou estado persistido alterado).

#### Controllers e casos de uso

- Não aplicável (nenhum comando, rota da API ou handler de servidor alterado).

#### Views e experiência

- `web/src/components/shell/AppSidebar.tsx`, `AppShell.tsx`, `PageHeader.tsx`, `TopBar.tsx`: estados repouso, hover, ativo, foco visível, recolhido, submenu aberto, desabilitado (Docker), pendente (Migração), contador e drawer móvel; acessibilidade por teclado, `aria-current`, `aria-expanded` e `prefers-reduced-motion`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0056-sidebar-typography/
  spec.md
brand/fonts/
  space-grotesk-latin.woff2
  space-grotesk-latin-ext.woff2
  OFL-SpaceGrotesk.txt
scripts/
  build-web.ts
web/src/styles/
  fonts.css
  app.css
web/src/components/shell/
  AppSidebar.tsx
  AppShell.tsx
  PageHeader.tsx
  TopBar.tsx
web/tests/
  sidebar-typography.test.tsx
  palette.test.tsx
viewspec/0003-web-shell/
  VIEWSPEC.md
DESIGNSYSTEM.MD
INTERFACE.md
VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Não aplicável | — | Spec estritamente visual da camada web; não persiste nem altera entidades. | — |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item da sidebar | Inativo | Navegação / clique / atalho | Ativo (`aria-current`) | Exatamente um item principal ativo e, quando houver visões, um subitem com `aria-current="page"`. |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — casca autenticada (`AppSidebar`, `AppShell`, `PageHeader`, `TopBar`) e sistema tipográfico global de todas as rotas da interface web.

#### Stack e convenções de interface

- React 19, TypeScript, Tailwind CSS 4 (`bun-plugin-tailwind`), `wouter`, `lucide-react`, tokens em `web/src/styles/app.css`, fontes locais em `web/src/styles/fonts.css` e `brand/fonts/`, testes em `bun test` com Happy DOM e Testing Library (`web/tests/`).

#### Telas e responsabilidades

- Casca global da aplicação (`/`, `/inventory`, `/users`, `/doctor`, `/logs`, `/tailscale`, `/machine`, `/about`, `/docker`, `/settings`, `/api-docs`) — pessoa administradora navega entre módulos e visões com clique ou teclas da TUI. ViewSpec: [viewspec/0003-web-shell/VIEWSPEC.md](../../../viewspec/0003-web-shell/VIEWSPEC.md).

#### Fluxo de informação e navegação

- A `AppSidebar` exibe grupos de módulos na ordem da TUI, abre subitens sob o módulo ativo quando expandida e leva o item ativo à vista. O `Breadcrumb` na `TopBar` preserva o hostname da máquina (link para `/`) seguido da tela atual com `aria-current="page"`.

#### Menus e navegação principal

- **Menu**: `AppSidebar` — **Rótulo**: `Painel` — **Destino**: `/` (e módulos da edição: `Inventário` → `/inventory`, `Usuários` → `/users`, `Doctor` → `/doctor`, `Logs` → `/logs`, `Tailscale` → `/tailscale`, `Máquina` → `/machine`, `Sobre` → `/about`, `QEMU` → `/qemu`, `Docker` → `/docker`, `Configurações` → `/settings`, `API` → `/api-docs` e `Migração` → `/migrate` quando disponível), com subitens de visão da spec 0046. Abaixo de `60rem`, abre em `Dialog` sheet pelo botão Menu.
- **Menu**: `TopBar` — **Rótulo**: trilha (`Breadcrumb`), idioma, tema e `Conta` — **Destino**: `/` (hostname) e `/settings` (Configurações).

#### Formulários e ações

- Sem novos formulários; apenas os controles existentes da casca (recolher/expandir barra, botão Menu, fechar drawer, atalhos `?`, idioma, tema e menu Conta).

#### Composição e disposição

- Barra lateral fixa à esquerda (`--sidebar: 15.5rem`, recolhida `--sidebar-collapsed: 4rem`), `TopBar` sticky (`--topbar: 3.5rem`) e área principal fluida com `PageHeader` (`h1` em Space Grotesk `text-2xl` / 26 px). Sem breakpoint `md`; layout fluido de 390 a 2560 px.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Casca global | AppSidebar | Navegação principal, grupos, contadores, submódulos, novo marcador ativo e rodapé | `web/src/components/shell/AppSidebar.tsx` | `AppSidebar`, `SidebarMarker` | próprio | Extensão do bloco existente |
| Casca global | AppShell | Layout fixo/sheet, atalhos, estado recolhido e repasse de marcador | `web/src/components/shell/AppShell.tsx` | `AppShell` | próprio | Extensão do bloco existente |
| Casca global | PageHeader | Cabeçalho `h1` em Space Grotesk com tracking ajustado | `web/src/components/shell/PageHeader.tsx` | `PageHeader` | próprio | Extensão do bloco existente |

#### Estados e acessibilidade

- Estados cobertos: repouso, hover, ativo, pressionado (`active:`), foco visível instantâneo (`:focus-visible`), recolhido (`sr-only` + `title`), submenu aberto (`aria-expanded`), desabilitado (Docker), pendente (Migração com `sr-only`), contador com `sr-only`, overflow vertical (`data-more-above`/`data-more-below`) e movimento reduzido (`prefers-reduced-motion: reduce`).
- O `Breadcrumb` na `TopBar` mantém o hostname da máquina visível em `sm+`, com link para `/` e a tela atual em `aria-current="page"`.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: link de navegação na tela pela barra lateral `AppSidebar` para consultar o detalhe de cada módulo e visão da edição — Tarefa: T006

Listar, criar, editar e apagar não se aplicam a esta spec.

#### Revisão visual durante o desenvolvimento

- Toda tarefa `[CODE]` de interface confere bordas, espaçamentos, margens, padding e tipografia do sistema nos viewports de 390, 1366 e 1920 px, nos temas Marinho (escuro e claro) e Petróleo (escuro), via `web/dev/preview.ts` com Playwright e `sloplint.mjs --render --scope app`. Tarefas sem superfície visual registram `Não aplicável` com motivo concreto no item `VISUAL`.

#### APIs expostas

- Não aplicável (nenhuma rota HTTP ou WebSocket criada ou alterada).

#### APIs externas utilizadas

- Nenhuma em runtime (os arquivos woff2 da Space Grotesk são baixados uma única vez no desenvolvimento e embutidos localmente em `brand/fonts/`).

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `bun test web/tests/sidebar-typography.test.tsx` (marcador padrão `icon-badge`, remoção da barra fina `w-0.5`, variantes `cutout-tab` e `typo-prompt`, modo recolhido, subitens, escala tipográfica, face Space Grotesk + OFL, contraste nos 11 temas × 2 modos).
- **Integração/contrato**: `bun test web/tests/` (suíte completa da web, incluindo `shell.test.tsx`, `refine.test.tsx`, `redesign.test.tsx`, `palette.test.tsx`, `color-themes.test.tsx` e `views.test.tsx`).
- **BDD/aceite**: Cenários AC-001, AC-002 e AC-003 da seção 6 derivados em casos TDD com marcador `SPECSFY: SPEC-0056`.
- **Runner TDD**: `bun test`.
- **E2E**: Renderização real no servidor `web/dev/preview.ts` com `sloplint.mjs --render --scope app` e capturas Playwright em 390, 1366 e 1920 px.
- **Verificação manual**: Inspeção visual das capturas lado a lado das três opções de marcador no `index.html` gerado.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-003, NFR-001, AC-001 | AC-001 na seção 6 | `web/tests/sidebar-typography.test.tsx` (`SPECSFY: SPEC-0056 AC-001`) | `bun test web/tests/sidebar-typography.test.tsx` falhou (`Expected: "icon-badge", Received: null`) | `bun test web/tests/sidebar-typography.test.tsx` passou (3 pass, 0 fail) | `bun test web/tests/` (103/103 nos arquivos de shell/paleta/temas/redesign/refine) |
| US-002, FR-004, FR-005, NFR-002, AC-002 | AC-002 na seção 6 | `web/tests/sidebar-typography.test.tsx` (`SPECSFY: SPEC-0056 AC-002`) | `bun test web/tests/sidebar-typography.test.tsx` falhou (`space-grotesk-latin.woff2` ausente) | `bun test web/tests/sidebar-typography.test.tsx` passou (3 pass, 0 fail) | `bun test web/tests/palette.test.tsx` verde |
| US-001, US-002, US-003, FR-002, FR-006, NFR-001, NFR-003, NFR-004, AC-003 | AC-003 na seção 6 | `web/tests/sidebar-typography.test.tsx` (`SPECSFY: SPEC-0056 AC-003`) | `bun test web/tests/sidebar-typography.test.tsx` falhou (`data-sidebar-marker` ausente) | `bun test web/tests/sidebar-typography.test.tsx` passou (3 pass, 0 fail) | `sloplint --kept`: 0 FAIL, 0 REFLEX; 36 capturas com 0 overflows |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `web/tests/sidebar-typography.test.tsx` | Passed (`bun test web/tests/sidebar-typography.test.tsx`, 3 pass, 0 fail) |
| FR-002 | AC-001 | Unidade | `web/tests/sidebar-typography.test.tsx` | Passed (`bun test web/tests/sidebar-typography.test.tsx`, 3 pass, 0 fail) |
| FR-002 | AC-003 | Unidade | `web/tests/sidebar-typography.test.tsx` | Passed (`bun test web/tests/sidebar-typography.test.tsx`, 3 pass, 0 fail) |
| FR-003 | AC-001 | Integração | `web/tests/shell.test.tsx` | Passed (`bun test web/tests/shell.test.tsx`) |
| FR-004 | AC-002 | Unidade | `web/tests/sidebar-typography.test.tsx` | Passed (`bun test web/tests/sidebar-typography.test.tsx`, 3 pass, 0 fail) |
| FR-005 | AC-002 | Unidade | `web/tests/sidebar-typography.test.tsx` | Passed (`bun test web/tests/sidebar-typography.test.tsx`, 3 pass, 0 fail) |
| FR-006 | AC-003 | E2E / Visual | `/tmp/claude-1001/s/553913721093/scratchpad/sidebar/index.html` | Passed (36 capturas Playwright: 390, 1366, 1366-sub, 1920; Marinho escuro/claro, Petróleo escuro; 0 overflows) |
| NFR-001 | AC-001, AC-003 | Unidade | `bun test web/tests/sidebar-typography.test.tsx web/tests/color-themes.test.tsx` | Passed (contraste `side-signal`/`side` ≥ 6,54:1 nos 22 pares) |
| NFR-002 | AC-002 | Unidade | `bun test web/tests/sidebar-typography.test.tsx web/tests/palette.test.tsx` | Passed (Space Grotesk OFL 1.1 local, sem URL externa) |
| NFR-003 | AC-003 | E2E / Visual | `sloplint.mjs --render --scope app` | Passed (`0 FAIL, 0 REFLEX, kept: links 4/4, handlers 10/10`) |
| NFR-004 | AC-003 | Revisão | `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `viewspec/0003-web-shell/VIEWSPEC.md` | Passed (documentos e carimbo Hallmark atualizados) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `../specsfy-cli/dist/specsfy gate spec 0056`
- **Achados**: Nenhum bloqueador.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `../specsfy-cli/dist/specsfy gate tasks 0056`
- **Achados**: Nenhum bloqueador.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `../specsfy-cli/dist/specsfy gate trace 0056`
- **Achados**: Nenhum bloqueador.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 os testes TDD falhando em `web/tests/sidebar-typography.test.tsx` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004, AC-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e confirmar seletores da sidebar e marcadores.
  - [x] **EXECUTE**: Escrever o teste TDD com marcador `SPECSFY: SPEC-0056 AC-001` em `web/tests/sidebar-typography.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/sidebar-typography.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste automatizado.
  - [x] **EVIDENCE**: Registrar saída do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar clareza das asserções.

- [x] T002 [TEST] [TDD] [US-002] Derivar do AC-002 os testes TDD falhando em `web/tests/sidebar-typography.test.tsx` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004, AC-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 e confirmar tokens tipográficos e assets locais de fonte.
  - [x] **EXECUTE**: Escrever o teste TDD com marcador `SPECSFY: SPEC-0056 AC-002` em `web/tests/sidebar-typography.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/sidebar-typography.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste automatizado.
  - [x] **EVIDENCE**: Registrar saída do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar clareza das asserções.

- [x] T003 [TEST] [TDD] [US-003] Derivar do AC-003 os testes TDD falhando em `web/tests/sidebar-typography.test.tsx` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004, AC-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 e confirmar variantes de marcador, 11 temas e movimento reduzido.
  - [x] **EXECUTE**: Escrever o teste TDD com marcador `SPECSFY: SPEC-0056 AC-003` em `web/tests/sidebar-typography.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/sidebar-typography.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste automatizado.
  - [x] **EVIDENCE**: Registrar saída do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar clareza das asserções.

#### Fase 2 — Tipografia e fontes locais (US-002)

**Objetivo**: Embutir Space Grotesk (SIL OFL 1.1) como face display e subir a escala tipográfica um degrau em `web/src/styles/app.css`.
**Teste independente**: `bun test web/tests/sidebar-typography.test.tsx web/tests/palette.test.tsx` verde.

- [x] T004 [CODE] [US-002] Embutir Space Grotesk OFL em `brand/fonts/`, declarar em `web/src/styles/fonts.css` e incluir em `scripts/build-web.ts` — Refs: US-002, FR-004, NFR-002, AC-002 — Depends: T001, T002, T003
  - Especialista: specsfy-specialist-interface (ui)
  - [x] **PREP**: Confirmar subsets `latin` e `latin-ext` (pesos 500–700) e texto da SIL OFL 1.1.
  - [x] **EXECUTE**: Salvar `space-grotesk-latin.woff2`, `space-grotesk-latin-ext.woff2` e `OFL-SpaceGrotesk.txt` em `brand/fonts/`, declarar `@font-face` em `web/src/styles/fonts.css` e listar em `scripts/build-web.ts`.
  - [x] **VERIFY**: Conferir carregamento local das fontes via `web/dev/preview.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos títulos com Space Grotesk sem fallback para sistema.
  - [x] **EVIDENCE**: Registrar arquivos e resultado.
  - [x] **IMPROVE**: Confirmar tamanho enxuto em bytes (22 KB latin + 19 KB latin-ext).
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-004","NFR-002","AC-002"],"files":["brand/fonts/space-grotesk-latin.woff2","brand/fonts/space-grotesk-latin-ext.woff2","brand/fonts/OFL-SpaceGrotesk.txt","web/src/styles/fonts.css","scripts/build-web.ts"],"commands":[{"run":"bun test web/tests/sidebar-typography.test.tsx","exit":0}]} -->

- [x] T005 [CODE] [US-002] Atualizar escala tipográfica, `--font-display`, `--sidebar` e carimbo Hallmark em `web/src/styles/app.css` e ajustar `web/src/components/shell/PageHeader.tsx` — Refs: US-002, FR-004, FR-005, NFR-001, NFR-003, AC-002 — Depends: T001, T002, T003, T004
  - Especialista: specsfy-specialist-interface (ui)
  - [x] **PREP**: Verificar todos os tokens `--text-*` e garantir que nenhum bloco de cor dos 11 temas seja alterado.
  - [x] **EXECUTE**: Atualizar `--font-display`, `--text-*`, `--sidebar`, tracking de `h1`/`h2` e carimbo Hallmark em `web/src/styles/app.css`.
  - [x] **VERIFY**: Rodar `bun test web/tests/sidebar-typography.test.tsx web/tests/palette.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia (corpo 17 px, títulos 26 px) e encaixe em 1366×768.
  - [x] **EVIDENCE**: Registrar saída dos testes.
  - [x] **IMPROVE**: Verificar que `SummaryStrip`, tabelas e bento não quebram.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","FR-004","FR-005","NFR-001","NFR-003","AC-002"],"files":["web/src/styles/app.css"],"commands":[{"run":"bun test web/tests/sidebar-typography.test.tsx web/tests/palette.test.tsx","exit":0}]} -->

#### Fase 3 — Redesenho da sidebar e três opções de marcador (US-001, US-003)

**Objetivo**: Remover o indicador antigo de barra vertical de 2 px, implementar `icon-badge` como padrão e oferecer as variantes `cutout-tab` e `typo-prompt`, refinando ritmo, hierarquia e estados da `AppSidebar`.
**Teste independente**: `bun test web/tests/sidebar-typography.test.tsx web/tests/shell.test.tsx web/tests/refine.test.tsx web/tests/redesign.test.tsx` verde.

- [x] T006 [CODE] [US-001] Redesenhar `web/src/components/shell/AppSidebar.tsx` e `web/src/components/shell/AppShell.tsx` (link de navegação para consultar o detalhe de cada módulo e visão, marcador padrão `icon-badge` e variantes `cutout-tab` e `typo-prompt`) — Refs: US-001, US-003, FR-001, FR-002, FR-003, NFR-001, NFR-003, AC-001, AC-003 — Depends: T001, T002, T003, T005
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar contratos de `AppSidebar` (`aria-current`, `data-active-mark`, `vt-mark`, `data-label`, `data-sub`, `data-count`, `kbd`, recolhido, sheet móvel).
  - [x] **EXECUTE**: Implementar os três marcadores distintos (padrão `icon-badge`), refinar ritmo, espaçamento, cabeçalho da marca, grupos, submódulos e rodapé usando apenas tokens da sidebar.
  - [x] **VERIFY**: Rodar `bun test web/tests/sidebar-typography.test.tsx web/tests/shell.test.tsx web/tests/refine.test.tsx web/tests/redesign.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos estados repouso, hover, foco, ativo, recolhido, submódulos e celular.
  - [x] **EVIDENCE**: Registrar GREEN dos testes e arquivos alterados.
  - [x] **IMPROVE**: Substituir `›` em `typo-prompt` por cursor de bloco de terminal após `sloplint` apontar gate 63.
  <!-- specsfy:evidence {"task":"T006","refs":["US-001","US-003","FR-001","FR-002","FR-003","NFR-001","NFR-003","AC-001","AC-003"],"files":["web/src/components/shell/AppSidebar.tsx","web/src/components/shell/AppShell.tsx"],"commands":[{"run":"bun test web/tests/sidebar-typography.test.tsx web/tests/shell.test.tsx web/tests/refine.test.tsx web/tests/redesign.test.tsx","exit":0}]} -->

#### Fase 4 — Capturas comparativas, sloplint, documentação e regressão (US-003)

- [x] T007 [CODE] [US-003] Capturar as três opções de marcador em 390, 1366 e 1920 px (Marinho escuro/claro e Petróleo escuro), montar `index.html` comparativo e rodar `sloplint --render --scope app` — Refs: US-003, FR-006, NFR-003, AC-003 — Depends: T001, T002, T003, T006
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Subir `web/dev/preview.ts` numa porta livre entre 7650 e 7699 (porta 7662).
  - [x] **EXECUTE**: Gerar 36 capturas das três opções em `/tmp/claude-1001/s/553913721093/scratchpad/sidebar/`, criar `index.html` comparativo e rodar `sloplint.mjs --render --kept --scope app`.
  - [x] **VERIFY**: Confirmar `0 FAIL, 0 REFLEX` no sloplint e inspecionar visualmente as capturas geradas.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1366×768 e 1920 px, Marinho escuro/claro e Petróleo escuro.
  - [x] **EVIDENCE**: Registrar saída do sloplint e lista de capturas.
  - [x] **IMPROVE**: Confirmar zero overflow horizontal em todas as 36 capturas.
  <!-- specsfy:evidence {"task":"T007","refs":["US-003","FR-006","NFR-003","AC-003"],"files":["web/src/styles/app.css","web/src/components/shell/AppSidebar.tsx"],"commands":[{"run":"node ~/.claude/skills/hallmark/scripts/sloplint.mjs web/src/styles/app.css web/src/components/shell/AppSidebar.tsx web/src/components/shell/AppShell.tsx --genre modern-minimal --scope app --render --kept --url http://127.0.0.1:7662/","exit":0}]} -->

- [x] T008 [TEST] Atualizar documentação viva (`DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `viewspec/0003-web-shell/VIEWSPEC.md`) e rodar regressão completa `bun test web/tests/` e `bunx tsc --noEmit -p web` — Refs: US-001, US-002, US-003, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-002, AC-003 — Depends: T007
  - [x] **PREP**: Conferir todas as mudanças finais de tokens, fontes e `AppSidebar`.
  - [x] **EXECUTE**: Atualizar os quatro documentos de interface/viewspec e rodar a suíte completa de testes e checagem de tipos.
  - [x] **VERIFY**: Confirmar `bun test web/tests/` verde em todos os arquivos afetados e zero erros de TypeScript em `web/`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais e na documentação.
  - [x] **EVIDENCE**: Registrar contagens e comandos nas seções 11–13.
  - [x] **IMPROVE**: Carimbo Hallmark atualizado em `web/src/styles/app.css`.
  <!-- specsfy:evidence {"task":"T008","refs":["US-001","US-002","US-003","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-002","AC-003"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","viewspec/0003-web-shell/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/sidebar-typography.test.tsx","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T006 → T007 → T008.
- Tarefas paralelas: Nenhuma (cada etapa alimenta a seguinte).
- Estratégia de MVP: US-001 + US-002 + US-003 entregues juntas numa única fatia coesa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0055 (`specs/in-progress/0055-color-themes/`) já aplicada em `web/src/styles/app.css` fornecendo os onze temas via `data-palette` + `data-theme`.

#### Riscos

- Aumentar o corpo de 16 px para 17 px pode apertar colunas em tabelas ou cartões do bento em 1366×768 → mitigado mantendo `--text-figure` compacto (`1.3125rem` / 21 px), ajustando `--sidebar` para `15.5rem` e conferindo nas capturas reais em 1366×768.
- Testes legados da spec 0047 (`web/tests/palette.test.tsx`) esperam `--font-display: "Inter"` → mitigado atualizando apenas as asserções de `--font-display` para `"Space Grotesk"` e mantendo todas as demais asserções intactas (OFL, Inter em body, JetBrains Mono em mono, contraste AA e zero cores literais).

#### Suposições

- O dono do produto escolherá entre as três opções de marcador apresentadas no `index.html` comparativo; até lá, `icon-badge` fica ativa como padrão.

### 17. Decisões

- **DEC-001**: Três opções de marcador ativo na sidebar (`icon-badge` como padrão, `cutout-tab` e `typo-prompt` como alternativas comparáveis) — remove a barra vertical esquerda de 2 px que o dono rejeitou; `icon-badge` usa `bg-side-signal text-side` (contraste ≥ 6,54:1 nos 22 pares de temas) com moderação (apenas na cápsula do ícone) e funciona de forma coesa expandida, recolhida e no celular.
- **DEC-002**: Adotar **Space Grotesk** (Google Fonts, SIL OFL 1.1, embutida em `brand/fonts/` e `web/src/styles/fonts.css`) como `--font-display` e elevar a escala tipográfica para corpo `17 px` (`1.0625rem`) — dá personalidade técnica marcante aos títulos (`h1`, `h2`, marca, item ativo) mantendo Inter no texto corrido e JetBrains Mono nos números (duas famílias sans + mono).
- **DEC-003**: Exceção explícita de paridade TUI — este pedido altera apenas a aparência web (marcador visual da sidebar e escala/face tipográfica), sem adicionar, remover ou modificar qualquer módulo, dado, rota, ação ou tecla de atalho da TUI.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
