# Especificação integrada: Temas de cor selecionáveis com Marinho padrão na web e na TUI

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0055 |
| Slug | 0055-color-themes |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-09T18:43:05.463Z |
| Effort rationale | Escopo ampliado em 2026-12-09 (DEC-007) de 11 para 21 temas oficiais (acréscimo dos 10 temas de `temas-novos.json` aprovados pelo Luiz) e renomeação do nome exibido de `marca` para **SetupVibe** (mantendo o id `marca`). Lotes originais A-E (11 temas) concluídos; novas tarefas T035-T039 cobrem núcleo/TUI, web e documentação para os 21 temas, além da revisão visual web (T027-T029) e validação final (T034). |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: visão Aparência das Configurações na web (/settings/appearance), toda a web via tokens de cor, e TUI em truecolor com seletor na tela Serviço e global (P) |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz decidiu evoluir o sistema de cores do SetupVibe 2 (captura em `specs/inbox/processed/2026-12-09-124622-temas-de-cor-selecionaveis-com-marinho-padrao-na-web-e-na-tui.md` e backlog em `specs/backlog/0005-color-themes.md`):

- Hoje a web oferece apenas a paleta fixa **Petróleo** (spec 0047), definida diretamente em `@theme` e `:root[data-theme="light"]` de `web/src/styles/app.css`.
- A TUI usa paletas fixas Tokyo Night/Day em `shared/core/tui/theme.ts`, totalmente desconectadas da web e sem relação com a paleta escolhida na máquina.
- Não existe na tela Configurações da web nem na TUI um seletor de família de cores separado do modo escuro/claro/sistema, nem uma chave de configuração da máquina que mantenha TUI e web sincronizadas na mesma paleta.

#### Resultado desejado

Quem administra a máquina escolhe um **tema de cores** entre vinte e uma paletas oficiais (`marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`), tanto na visão **Aparência** das Configurações na web (`/settings/appearance`) quanto na TUI (tecla `c` em Serviço e atalho global `P`, com lista rolável nos tamanhos menores). O novo padrão é **Marinho** (marinho profundo pouco saturado, chumbo nos detalhes, verde-limão como único destaque em cinco pontos definidos e sucesso em verde-água separado), preservando **Petróleo** como segunda opção; o tema de ID `marca` passa a ser exibido como **SetupVibe** (pt-BR e en). A escolha é **independente do modo** escuro/claro/sistema, fica salva na configuração da máquina (`tui.palette` em `settings.json`), é lida e gravada pela API do serviço e aplica a mesma família de cores em truecolor na TUI e por tokens (`data-palette` e `data-theme`) na web, com contraste WCAG 2.2 AA verificado por teste automatizado.

#### Métricas de sucesso

- Vinte e um temas de cor disponíveis e funcionais na web e na TUI em truecolor, com `marinho` como padrão, `petroleo` preservado como opção e `marca` exibido como **SetupVibe**.
- Contraste WCAG 2.2 AA aprovado por teste automatizado nos vinte e um temas e nos dois modos (escuro e claro), na web e na TUI: texto normal ≥ 4,5:1 e controles, foco, borda de controle e séries de gráfico ≥ 3:1.
- Zero cores literais em componentes `.tsx`/`.ts` da web ou fora dos blocos de token de `web/src/styles/app.css` (Hallmark).
- Troca de tema de cores preserva integralmente o modo (`dark`/`light`/`system` na web; `night`/`day`/`terminal` na TUI) e sincroniza entre web e TUI pela chave `tui.palette` de `settings.json`.
- Cobertura de documentação (`bun run docs:coverage`) em 100% nas sete edições e dois idiomas, e `bun run validate` verde.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Arquitetura de tokens e testes da spec 0047 → `web/src/styles/app.css` concentra os tokens em `@theme` (escuro padrão) e `:root[data-theme="light"]` (claro), `web/src/lib/theme.ts` gerencia `sv.theme` e `data-theme`, e `web/tests/palette.test.tsx` valida contraste WCAG e ausência de cores literais. Como hoje `button.tsx` usa `bg-accent text-accent-ink` e textos/links usam `text-accent`, no modo claro de temas com preenchimento luminoso (como Marinho, Petróleo, Âmbar, Floresta, Oceano, Ameixa, Vinho e Cobre) é necessário separar `--color-accent-fill` (preenchimento do botão principal com `--color-accent-ink`) de `--color-accent` (texto, links, foco e `chart-1`). Além disso, `web/src/components/shell/ConnectionBadge.tsx` hoje usa `bg-ok text-ok` no ponto `live-dot`; para cumprir a regra do Marinho ("indicador ao vivo" em limão, separado de sucesso `#3DD6A3`), o `live-dot` passa a usar `bg-accent text-accent`.
- **R-002**: Medição de contraste WCAG 2.2 AA dos valores brutos de `temas.json` nos 11 temas × 2 modos → dos 22 conjuntos de cores em `temas.json`, todos os pares de texto (`ink`, `muted`, `accentText`, `accentInk/accentFill`, `warn`, `error`, `sideInk`, `sideMuted`) já passam ≥ 4,5:1, com uma única exceção: `marinho.light.ok` (`#0E8A63`) mede 4,01:1 sobre `paper` (`#F4F6FA`) e 4,34:1 sobre `raised` (`#FFFFFF`). Além disso, `chumbo` escuro em vários temas (ex.: Marinho `#5B6573` = 2,89:1 sobre `#111C2F`) e `chart[1]`/`chart[2]` claros ficam abaixo de 3:1 sobre `raised`. Impacto: preservar os hex exatos de `temas.json` em todos os pares que já passam AA e calibrar minimamente na mesma matiz OKLCH apenas os tokens que precisam atingir os pisos obrigatórios (`marinho.light.ok` → `#0B7A57`, com 4,93:1 sobre `paper` e 5,34:1 sobre `raised`; `rule-strong` e séries `chart-2`/`chart-3` calibrados para ≥ 3:1 sobre `raised` e `paper`; papéis derivados `well`, `ink-2`, `*-soft` e `*-line` calculados para passar AA).
- **R-003**: Configuração da máquina e rotas da API → `shared/core/config/settings.ts` define `SETTINGS_SCHEMA` com `tui.theme` (`night`, `day`, `terminal`), `shared/service/auth/routes-settings.ts` expõe `GET`/`PATCH /api/v1/settings` com `auth: "session"` e auditoria `settings_changed`, `shared/service/api/routes/system.ts` expõe `tui: { language, theme }`, `shared/service/api/openapi.ts` documenta `SETTINGS_VIEW` e `PATCH /api/v1/settings`, e `shared/parity.ts` registra a tabela de paridade TUI/web.
- **R-004**: TUI em truecolor e acessibilidade do cabeçalho no modo claro → `shared/core/tui/theme.ts` hoje guarda valores fixos Tokyo Night/Day e `terminal` em ANSI (`RGBA.fromIndex`). `shared/core/tui/index.ts` desenha o cabeçalho com `bg: theme.barBackground` usando `fg: theme.textDim`, `fg: theme.accent` e `fg: theme.barText`, e cicla `T` com `switchTheme()`. Portanto, no modo `day` da TUI, `barBackground` deve permanecer claro (`well`/`rule` com `barText: ink`) para garantir contraste ≥ 4,5:1 com `textDim` e `accent`. `shared/tui/service.ts` é o par da TUI de `/settings` e tem a tecla `c` livre; globalmente, `Shift+P` (`P`) está livre em `shared/core/tui/index.ts` para oferecer o seletor de temas também nas edições sem serviço (`macos`, `windows`, `wsl`).
- **R-005**: Documentação e cobertura → `shared/docs/coverage.ts` (`bun run docs:coverage`) e `shared/tests/docs-reference.test.ts` exigem que toda chave em `SETTINGS_SCHEMA` (com tipo, padrão e todos os valores aceitos) apareça em `configuration.md` nas sete edições e dois idiomas (14 arquivos), e que toda tecla global (`GLOBAL_KEY_HINTS`) e de tela (`serviceScreen.keys`) apareça em `tui.md` (14 arquivos).
- **R-006**: Ampliação para 21 temas e rolagem do seletor da TUI (2026-12-09) → o Luiz aprovou 10 temas adicionais (`temas-novos.json`, com auditoria WCAG 2.2 AA de 460/460 verificações aprovadas em `contraste.txt`: `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`) e pediu que o nome exibido de `marca` passe para **SetupVibe** (mantendo o id `marca`). Na TUI em 80×24 (22 linhas úteis entre cabeçalho e barra de teclas), 21 linhas fixas excedem a altura; portanto `showPalettePicker` em `shared/core/tui/index.ts` precisa de janela rolável (`paletteScroll`) com indicador de posição e suporte a teclado (`↑`/`↓`/`j`/`k`) e roda do mouse sem cobrir cabeçalho nem barra inferior.

#### Fontes e contexto consultados

- Brief `01-spec-temas.md` e tabela de cores `temas.json` (decisões do Luiz de 2026-12-09).
- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `/home/luizeof/hub/TUI.md`.
- `specs/completed/0047-web-palette-petroleo/spec.md`, `specs/completed/0046-web-tabs-submenus/spec.md`, `specs/completed/0033-web-interface-shell-dashboard/spec.md`.
- `web/src/styles/app.css`, `web/src/lib/theme.ts`, `web/src/app/state.tsx`, `web/src/app/modules.ts`, `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/features/settings/SettingsPage.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/shell/ConnectionBadge.tsx`, `web/src/components/shell/AppSidebar.tsx`, `web/src/components/shell/TopBar.tsx`, `web/tests/palette.test.tsx`.
- `shared/core/config/settings.ts`, `shared/service/auth/routes-settings.ts`, `shared/service/auth/types.ts`, `shared/service/api/routes/system.ts`, `shared/service/api/openapi.ts`, `shared/parity.ts`.
- `shared/core/tui/theme.ts`, `shared/core/tui/index.ts`, `shared/core/tui/keys.ts`, `shared/core/tui/screen.ts`, `shared/tui/style.ts`, `shared/tui/service.ts`, `shared/tui/i18n.ts`.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `viewspec/0005-web-settings/VIEWSPEC.md`.

#### Documentação consultada

- WCAG 2.2, critérios 1.4.3 (contraste de texto ≥ 4,5:1) e 1.4.11 (contraste de componentes de interface e objetos gráficos ≥ 3:1), fórmula de luminância relativa sRGB.
- Padrão de TUI do Hub (`/home/luizeof/hub/TUI.md`, seção Tema e cor e Testes).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As decisões do Luiz e a tabela completa dos onze temas de `temas.json` estão consolidadas nesta spec como fonte normativa única.

#### Dúvidas respondidas

- **Q**: Qual tema é o padrão e o Petróleo continua disponível? → **A**: Marinho (`marinho`) é o padrão; o Petróleo atual (`petroleo`) continua como opção entre os onze temas (DEC-001).
- **Q**: Quais são os vinte e um temas e seus IDs? → **A**: Os onze iniciais (`marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`) seguidos dos dez novos aprovados em 2026-12-09 (`promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`), com `marca` exibido como **SetupVibe** (pt-BR e en) e as cores exatas de `temas.json` e `temas-novos.json` nos modos escuro e claro (DEC-001, DEC-007).
- **Q**: O tema de cores substitui o modo escuro/claro/sistema? → **A**: Não; tema de cores e modo são independentes: tema define a família de cores e modo define a versão escura ou clara dela (DEC-002).
- **Q**: Onde a escolha fica salva e como TUI e web sincronizam? → **A**: Na configuração da máquina (`tui.palette` em `settings.json`), única para todos os usuários; a API do serviço (`GET`/`PATCH /api/v1/settings` e `GET /api/v1/system`) lê e grava, e a TUI lê e grava o mesmo `settings.json` (DEC-003).
- **Q**: Como tratar valores de `temas.json` que medem abaixo de WCAG AA (ex.: `marinho.light.ok` em 4,01:1 e `rule-strong`/`chart-2`/`chart-3` abaixo de 3:1)? → **A**: Preservar os hex exatos de `temas.json` em todos os pares que já atendem AA e calibrar minimamente na mesma matiz OKLCH apenas os tokens abaixo do piso (ex.: `marinho.light.ok` `#0B7A57`, `rule-strong` ≥ 3:1, `chart-2`/`chart-3` ≥ 3:1) para que a regra de contraste AA seja 100% verdadeira em teste (DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Catálogo canônico dos vinte e um temas de cor (`shared/palettes.ts`, com `marca` exibido como **SetupVibe**) e chave de configuração da máquina `tui.palette` em `SETTINGS_SCHEMA` (`shared/core/config/settings.ts`).
- Leitura e gravação da paleta na API do serviço (`GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`), OpenAPI (`shared/service/api/openapi.ts`) e atualização da tabela de paridade (`shared/parity.ts`).
- Tokens dos vinte e um temas em `web/src/styles/app.css` com Marinho escuro em `@theme`, Marinho claro em `:root[data-theme="light"]`, blocos `:root[data-palette="<id>"]` e `:root[data-palette="<id>"][data-theme="light"]` para os outros vinte temas, token `--color-accent-fill`, contenção do limão e indicador ao vivo em acento.
- Gerenciamento independente de paleta (`data-palette`) e modo (`data-theme`) em `web/src/lib/theme.ts` e `web/src/app/state.tsx`.
- Visão **Aparência** em Configurações (`/settings/appearance`, redirecionamento `#aparencia`, submenu na barra lateral e `ViewTabs`) com o componente `PalettePicker` sem cores literais.
- Os vinte e um temas em truecolor na TUI (`shared/core/tui/theme.ts`, `shared/tui/style.ts`), preservando o modo `terminal` ANSI, com seletor rolável nos tamanhos de referência na tela Serviço (`shared/tui/service.ts`, tecla `c`) e atalho global (`P` em `shared/core/tui/index.ts`) e textos em `shared/tui/i18n.ts`.
- Testes automatizados de contrato, contraste WCAG 2.2 AA (21 temas × 2 modos na web e na TUI), varredura Hallmark sem cores literais, independência tema/modo, seletor web e seletor TUI (incluindo rolagem em 80×24).
- Documentação completa: manuais `configuration.md` e `tui.md` nas sete edições (pt-BR e en), `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md`, mantendo `bun run docs:coverage` em 100%.

#### Fora de escopo

- Editor livre ou importação de paletas personalizadas pelo usuário (o catálogo é fechado nos vinte e um temas).
- Alteração de fontes (Inter e JetBrains Mono), escala tipográfica, raios, espaçamentos ou arquitetura de outros módulos além de Configurações e do ponto "Ao vivo".
- Preferência individual de tema de cores por usuário/navegador separada da configuração da máquina.
- Exposição da paleta da máquina antes do login em `/login` e `/setup` (essas telas continuam sem consultar dados da máquina antes da sessão, abrindo em Marinho escuro por `@theme` ou pelo último cache local sem vazar dados do serviço).
- `CHANGELOG.md`, versão em `package.json`, `version.json`, `ebook/`, commits, pushes, tags ou alterações no ClickUp.

#### Atores

- **Administrador da máquina**: escolhe o tema de cores em Configurações da web, na TUI ou via CLI (`config set tui.palette <id>`) e espera que a escolha valha para toda a máquina.
- **Pessoa que já usa Petróleo**: alterna de volta para `petroleo` em um clique ou comando sem perder a paleta anterior.
- **Pessoa com baixa visão ou em monitor de baixo contraste**: depende de contraste ≥ 4,5:1 em texto normal, ≥ 3:1 em controles e foco visível em todos os onze temas e nos dois modos.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra do proprietário de 2026-12-06): os vinte e um temas existem na web e na TUI em truecolor com os mesmos IDs e a mesma chave de configuração da máquina (`tui.palette`).
- **PR-002**: Hallmark (Floor 1): toda cor na web passa por token em `web/src/styles/app.css`; nenhum componente `.tsx`/`.ts` nem folha fora dos blocos de token declara hex, `rgb(`, `hsl(` ou `oklch(`. Na TUI, toda cor sai de `shared/core/tui/theme.ts` e `shared/tui/style.ts`.
- **PR-003**: Contraste WCAG 2.2 AA obrigatório em todos os 42 pares (21 temas × escuro/claro): texto normal ≥ 4,5:1 e controles, foco, borda de controle e séries de gráfico ≥ 3:1.
- **PR-004**: Segurança e CSP intactas: escrita via API somente com `auth: "session"` (nunca chave de API), auditoria em `auth_events`, sem segredos, sem requisição externa e sem `<style>` injetado (`style-src 'self'`).
- **PR-005**: Independência entre tema de cores (`tui.palette` / `data-palette`) e modo (`tui.theme` / `sv.theme` / `data-theme`): alterar um nunca sobrescreve o outro.
- **PR-006**: Regra de documentação: `bun run docs:coverage` deve fechar em 100% nas sete edições e dois idiomas.

### 5. Histórias de usuário

#### US-001 — Persistir e compartilhar o tema de cores da máquina pela configuração e pela API (P1)

Como administrador da máquina, quero que o tema de cores fique salvo numa chave de configuração da máquina (`tui.palette`, padrão `marinho`) e seja lido e gravado pela API do serviço, para que todas as pessoas e interfaces da máquina compartilhem a mesma paleta validada.

**Por que P1**: é o contrato de dados compartilhado que sustenta tanto a web quanto a TUI e a CLI.
**Teste independente**: `bun test shared/tests/palettes.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Escolher entre vinte e um temas na web com Marinho padrão, contenção de destaque e contraste AA (P1)

Como administrador da máquina na web, quero que a web abra em Marinho escuro por padrão, permita escolher entre os vinte e um temas em Configurações (`/settings/appearance`) sem alterar o modo escuro/claro/sistema e mantenha todas as cores por token com contraste WCAG 2.2 AA, para operar o painel com visual limpo, previsível e legível.

**Por que P1**: entrega a experiência web pedida pelo Luiz, mantendo Petróleo e garantindo qualidade visual e acessibilidade.
**Teste independente**: `bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx`.
**Requisitos**: FR-004, FR-005, FR-006, FR-007

#### US-003 — Usar os vinte e um temas em truecolor na TUI com paridade bidirecional com a web (P1)

Como administrador da máquina no terminal, quero os mesmos vinte e um temas em truecolor na TUI (com Marinho padrão e modo `terminal` preservado) e poder escolher o tema na tela de configurações/serviço ou globalmente, com rolagem nos tamanhos menores, para que mudar na web mude na TUI e o contrário.

**Por que P1**: cumpre a regra de paridade TUI e web do SetupVibe 2.
**Teste independente**: `bun test shared/tests/tui-palettes.test.ts`.
**Requisitos**: FR-008, FR-009

#### US-004 — Documentar a nova chave, os vinte e um temas e as teclas com 100% de cobertura (P2)

Como pessoa que consulta os manuais do SetupVibe, quero `tui.palette`, os vinte e um temas (com `marca` exibido como SetupVibe), a visão Aparência e as teclas da TUI documentados nos manuais das sete edições (pt-BR e en), nos guias de usuário e nos documentos do design system, para encontrar a referência exata e manter `docs:coverage` em 100%.

**Por que P2**: garante conformidade de documentação oficial e fechamento do `bun run validate`.
**Teste independente**: `bun run docs:coverage` e `bun test shared/tests/docs-coverage.test.ts shared/tests/docs-reference.test.ts`.
**Requisitos**: FR-010

### 6. Cenários BDD de aceite

#### AC-001 — Catálogo canônico com os vinte e um temas e Marinho padrão

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @AC-001
Feature: Catálogo canônico dos vinte e um temas de cor

  Scenario: Consultar a lista fechada e o padrão
    Given o módulo shared/palettes.ts
    When o teste lê PALETTE_IDS, DEFAULT_PALETTE e PALETTES
    Then PALETTE_IDS contém exatamente marinho, petroleo, marca, monocromo, ambar, fosforo, floresta, oceano, ameixa, vinho, cobre, promovaweb, tokyonight, indigo, ametista, carmim, brasa, farol, fucsia, jade e linho nessa ordem
    And DEFAULT_PALETTE é marinho
    And o nome exibido de marca é SetupVibe em pt-BR e en
    And cada tema define os conjuntos dark e light com todos os papéis de cor passando WCAG 2.2 AA
```

#### AC-002 — Chave `tui.palette` na configuração da máquina e CLI

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @AC-002
Feature: Chave tui.palette em settings.json

  Scenario: Ler padrão e gravar tema pela configuração
    Given um diretório de dados isolado sem settings.json
    When o sistema lê defaultSettings() e grava tui.palette como petroleo com convertValue e writeSettings
    Then o padrão de tui.palette em SETTINGS_SCHEMA é marinho com tipo enum e os vinte e um valores aceitos
    And readPalette() devolve marinho antes da gravação e petroleo depois dela
    And tui.theme permanece night sem alteração
```

#### AC-003 — Recusa de valor inválido e fallback seguro na leitura

**Cobre**: US-001, FR-001, FR-002, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-002 @AC-003
Feature: Validação e fallback de tui.palette

  Scenario: Valor desconhecido na CLI e em settings.json editado à mão
    Given a validação de convertValue e um settings.json com tui.palette igual a "roxo"
    When o teste chama convertValue("tui.palette", "roxo") e readPalette()
    Then convertValue lança erro de configuração listando os valores aceitos
    And readPalette() devolve marinho sem lançar exceção
```

#### AC-004 — API expõe o tema de cores da máquina em `/settings` e `/system`

**Cobre**: US-001, FR-003, NFR-002, NFR-003

```gherkin
@US-001 @FR-003 @NFR-002 @NFR-003 @AC-004
Feature: Leitura da paleta pela API do serviço

  Scenario: Consultar settings e system com sessão autenticada
    Given settings.json com tui.palette igual a "oceano" e uma sessão válida
    When a cliente chama GET /api/v1/settings e GET /api/v1/system
    Then GET /api/v1/settings devolve data.palette igual a "oceano"
    And GET /api/v1/system devolve data.tui.palette igual a "oceano"
    And o documento OpenAPI declara palette com os vinte e um valores e shared/parity.ts registra a escolha de tema
```

#### AC-005 — `PATCH /api/v1/settings` grava a paleta em `settings.json` e registra auditoria

**Cobre**: US-001, FR-003, NFR-002

```gherkin
@US-001 @FR-003 @NFR-002 @AC-005
Feature: Gravação da paleta via PATCH /api/v1/settings

  Scenario: Alterar o tema de cores pela API
    Given uma sessão autenticada e settings.json com tui.palette padrão marinho
    When o cliente envia PATCH /api/v1/settings com {"palette":"ambar"}
    Then a resposta é 200 com data.palette igual a "ambar"
    And settings.json no disco grava tui.palette como "ambar" sem alterar apiEnabled, dockerEnabled nem tui.theme
    And auth_events registra settings_changed com field "palette", from "marinho" e to "ambar"
```

#### AC-006 — `PATCH /api/v1/settings` recusa paleta inválida, tipo errado e acesso sem sessão

**Cobre**: US-001, FR-003, NFR-002

```gherkin
@US-001 @FR-003 @NFR-002 @AC-006
Feature: Proteção e validação de PATCH /api/v1/settings para palette

  Scenario: Entradas inválidas e autorização
    Given o serviço com conta criada e chave de API habilitada
    When um cliente envia PATCH /api/v1/settings com palette "desconhecido", com palette 123, sem sessão ou com Bearer da chave de API
    Then "desconhecido" responde 400 com error.fields.palette igual a "invalid_value"
    And 123 responde 400 com error.fields.palette igual a "invalid_type"
    And sem sessão responde 401 e com chave de API responde 403 sem alterar settings.json
```

#### AC-007 — `@theme` declara Marinho escuro como padrão e restringe o limão

**Cobre**: US-002, FR-004, NFR-001, NFR-002

```gherkin
@US-002 @FR-004 @NFR-001 @NFR-002 @AC-007
Feature: Marinho escuro como padrão em app.css e contenção do limão

  Scenario: Ler o bloco padrão @theme e os usos do destaque
    Given web/src/styles/app.css e os componentes de botão, menu, indicador ao vivo e gráfico
    When o teste lê @theme
    Then paper é #0B1424, raised #111C2F, rule #243149, muted #8D97A6, ink #EAF0F7 e side #070E1A
    And accent, accent-fill, focus, side-signal e chart-1 são #C5F23A e accent-ink é #0B1424
    And ok é #3DD6A3, warn #F5B84A e error #FF7A7A, com ok distinto do limão
    And ConnectionBadge usa o token de acento no ponto live-dot em vez de ok
```

#### AC-008 — Marinho claro usa oliva em textos e links e mantém botão principal limão com texto marinho

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-008
Feature: Modo claro do Marinho

  Scenario: Ler o bloco :root[data-theme="light"] e o botão principal
    Given web/src/styles/app.css e web/src/components/ui/button.tsx
    When o teste lê os tokens de :root[data-theme="light"]
    Then paper é #F4F6FA, raised #FFFFFF, rule #D7DDE6, muted #5A6474, ink #0B1424 e side #0B1424
    And --color-accent (textos, links, foco e chart-1) é #4D7C0F
    And --color-accent-fill é #C5F23A com --color-accent-ink #0B1424 e button.tsx primary usa bg-accent-fill e text-accent-ink
    And --color-ok passa 4,5:1 sobre paper e raised
```

#### AC-009 — Todos os vinte e um temas existem por atributos `data-palette` e `data-theme`, preservando Petróleo

**Cobre**: US-002, FR-004, FR-005, NFR-002

```gherkin
@US-002 @FR-004 @FR-005 @NFR-002 @AC-009
Feature: Blocos CSS dos vinte e um temas

  Scenario: Conferir seletores e preservação do Petróleo
    Given web/src/styles/app.css
    When o teste inspeciona os blocos de tokens
    Then existe :root[data-palette="<id>"] e :root[data-palette="<id>"][data-theme="light"] para cada um dos vinte temas além de marinho
    And :root[data-palette="petroleo"] preserva paper #081313, raised #0E1A19, accent #5AE5CE, accent-ink #00201D e ok #87D576
    And :root[data-palette="petroleo"][data-theme="light"] preserva accent-fill #5AE5CE, accent-ink #00201D e accent #00796B
```

#### AC-010 — Contraste WCAG 2.2 AA passa nos vinte e um temas nos dois modos na web

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-010
Feature: Contraste WCAG 2.2 AA em todos os temas da web

  Scenario: Medir todos os pares nos 21 temas × 2 modos
    Given todos os blocos de tokens de web/src/styles/app.css
    When o teste calcula o contraste WCAG 2.2 de cada um dos vinte e um temas nos modos dark e light
    Then ink, ink-2, muted, accent, ok, warn e error passam 4,5:1 sobre paper, raised e well
    And accent-ink sobre accent-fill, ok sobre ok-soft, warn sobre warn-soft, error sobre error-soft, side-ink e side-muted sobre side passam 4,5:1
    And focus, rule-strong, chart-1, chart-2, chart-3 e chart-ref passam 3:1 sobre raised
```

#### AC-011 — Hallmark: zero cores literais fora dos blocos de token

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-011
Feature: Nenhuma cor literal fora dos tokens

  Scenario: Varredura de estilos e componentes
    Given web/src/styles/app.css sem comentários e sem os blocos de tokens, e todos os arquivos .tsx e .ts de web/src
    When o teste procura literais hex, rgb(, hsl( e oklch(
    Then não encontra nenhuma ocorrência
    And PalettePicker desenha as amostras de cor apenas via data-palette e classes de token, sem style inline de cor
```

#### AC-012 — Tema de cores e modo escuro/claro/sistema são independentes na web

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-012
Feature: Independência entre tema de cores e modo na web

  Scenario: Alternar paleta e modo sem interferência mútua
    Given a web montada com modo light e paleta marinho
    When a pessoa troca a paleta para floresta e depois troca o modo para dark e para system
    Then ao trocar para floresta, data-palette vira "floresta" e data-theme permanece "light"
    And ao trocar o modo para dark ou system, data-theme muda conforme o modo e data-palette permanece "floresta"
```

#### AC-013 — Configurações (`/settings/appearance`) permite escolher entre os vinte e um temas e grava na API

**Cobre**: US-002, FR-006, FR-007, NFR-002

```gherkin
@US-002 @FR-006 @FR-007 @NFR-002 @AC-013
Feature: Escolha de tema em Configurações na web

  Scenario: Selecionar tema na visão Aparência
    Given a pessoa autenticada abre /settings/appearance com paleta inicial marinho
    When ela seleciona a opção "Cobre"
    Then o documento aplica data-palette="cobre" imediatamente
    And o cliente envia PATCH /api/v1/settings com {"palette":"cobre"}
    And a opção "Cobre" fica marcada como aria-checked="true" com anúncio de confirmação em role="status"
```

#### AC-014 — Falha ao salvar tema em Configurações reverte a paleta e mostra alerta

**Cobre**: US-002, FR-006, FR-007, NFR-002

```gherkin
@US-002 @FR-006 @FR-007 @NFR-002 @AC-014
Feature: Recuperação de erro ao gravar tema em Configurações

  Scenario: API recusa ou falha ao salvar paleta
    Given a pessoa em /settings/appearance com paleta ativa petroleo e PATCH /api/v1/settings respondendo erro 500
    When ela tenta selecionar "Vinho"
    Then data-palette volta para "petroleo" e "Petróleo" permanece selecionado
    And uma mensagem de erro aparece em role="alert" junto do seletor
```

#### AC-015 — Navegação, acessibilidade do `radiogroup` e redirecionamento `#aparencia`

**Cobre**: US-002, FR-007, NFR-001

```gherkin
@US-002 @FR-007 @NFR-001 @AC-015
Feature: Navegação e acessibilidade da visão Aparência

  Scenario: Abrir pelo menu, redirecionar âncora e operar por teclado
    Given a barra lateral com Configurações aberta e a âncora /settings#aparencia
    When a pessoa acessa /settings#aparencia e navega no seletor por teclado
    Then /settings#aparencia redireciona com replace para /settings/appearance
    And o item "Aparência" aparece na barra lateral sob Configurações e em ViewTabs
    And o seletor expõe role="radiogroup" com vinte e um itens role="radio" navegáveis por teclado e estado indicado por ícone e texto além de cor
```

#### AC-016 — TUI aplica os vinte e um temas em truecolor com Marinho padrão e preserva modo `terminal`

**Cobre**: US-003, FR-008, NFR-001

```gherkin
@US-003 @FR-008 @NFR-001 @AC-016
Feature: Vinte e um temas em truecolor na TUI

  Scenario: Resolver temas night, day e terminal em shared/core/tui/theme.ts
    Given settings.json sem tui.palette e depois com cada um dos vinte e um IDs
    When o teste chama currentTheme() e themeFor(mode, palette)
    Then sem tui.palette o tema night usa Marinho (background #0B1424, surface #111C2F, accent #C5F23A, ok #3DD6A3)
    And cada um dos vinte e um IDs produz cores truecolor distintas em night e day correspondentes ao catálogo
    And o modo terminal continua devolvendo slots ANSI (RGBA.defaultBackground / RGBA.fromIndex)
```

#### AC-017 — Contraste WCAG 2.2 AA passa nos vinte e um temas da TUI e tecla `T` preserva a paleta

**Cobre**: US-003, FR-008, NFR-001

```gherkin
@US-003 @FR-008 @NFR-001 @AC-017
Feature: Contraste na TUI e independência do modo

  Scenario: Medir contraste de todos os papéis da TUI e alternar modo com T
    Given os vinte e um temas da TUI nos modos night e day
    When o teste mede o contraste dos papéis de texto (text, textDim, textStrong, accent, ok, warn, error sobre background e surface; barText, textDim e accent sobre barBackground; keyText sobre keyBackground) e pressiona T na TUI com paleta ameixa
    Then todos os pares de texto da TUI passam 4,5:1 e borda ativa passa 3:1 nos vinte e um temas e dois modos
    And pressionar T alterna tui.theme (night → day → terminal → night) mantendo tui.palette igual a "ameixa"
```

#### AC-018 — TUI oferece seletor rolável dos vinte e um temas em Serviço (`c`) e globalmente (`P`) com amostras truecolor

**Cobre**: US-003, FR-008, FR-009, NFR-003

```gherkin
@US-003 @FR-008 @FR-009 @NFR-003 @AC-018
Feature: Seletor de temas de cor na TUI

  Scenario: Abrir o seletor em Serviço e globalmente, rolar em telas menores e escolher um tema
    Given a TUI montada no renderizador de teste em português e em inglês nos tamanhos de referência (80×24 a 200×60)
    When a pessoa abre o módulo Serviço e pressiona c (ou pressiona P de qualquer tela), navega até "Oceano" ou "Linho" e confirma com Enter
    Then o seletor lista os vinte e um temas (com rolagem em 80×24 sem cobrir cabeçalho nem barra de teclas) com amostras truecolor geradas por shared/tui/style.ts e exibe marca como SetupVibe
    And tui.palette é gravado em settings.json e a TUI redesenha imediatamente com o tema escolhido
    And a tela Serviço passa a exibir o nome do tema de cores ativo
```

#### AC-019 — Sincronização bidirecional entre web e TUI

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-019
Feature: Paridade e sincronização bidirecional web ↔ TUI

  Scenario: Alterar na web e ler na TUI, depois alterar na TUI e ler na API/web
    Given um HOME temporário compartilhado entre o serviço HTTP e a TUI
    When o cliente envia PATCH /api/v1/settings com {"palette":"floresta"} e a TUI lê currentTheme()
    Then a TUI carrega o tema floresta em truecolor
    And quando a TUI grava tui.palette como "vinho" pelo seletor, GET /api/v1/settings e GET /api/v1/system devolvem "vinho" para a web
```

#### AC-020 — Modo `terminal` e `settings.json` somente leitura não quebram o seletor da TUI

**Cobre**: US-003, FR-009, NFR-002

```gherkin
@US-003 @FR-009 @NFR-002 @AC-020
Feature: Casos-limite do seletor de temas na TUI

  Scenario: Escolher paleta com modo terminal ativo ou arquivo sem permissão de escrita
    Given a TUI em modo terminal e outro cenário com settings.json somente leitura
    When a pessoa escolhe "fosforo" no seletor de temas
    Then no modo terminal, tui.palette é salvo como "fosforo", tui.theme permanece "terminal" e o seletor informa que T alterna para escuro/claro truecolor
    And com settings.json somente leitura, a TUI aplica a paleta na sessão sem lançar erro nem encerrar
```

#### AC-021 — Manuais das sete edições cobrem `tui.palette` e as teclas da TUI em 100%

**Cobre**: US-004, FR-010, NFR-003

```gherkin
@US-004 @FR-010 @NFR-003 @AC-021
Feature: Cobertura de documentação nas sete edições

  Scenario: Rodar o medidor de cobertura de documentação
    Given os manuais configuration.md e tui.md das sete edições em pt-BR e en
    When bun run docs:coverage é executado
    Then todas as 14 combinações (7 edições × 2 idiomas) alcançam 100% sem itens faltantes
    And configuration.md documenta tui.palette, tipo enum, padrão marinho e os vinte e um valores
    And tui.md documenta a tecla global P e a tecla c no módulo Serviço das edições com serviço
```

#### AC-022 — Guias de usuário documentam os vinte e um temas e a independência do modo

**Cobre**: US-004, FR-010, NFR-003

```gherkin
@US-004 @FR-010 @NFR-003 @AC-022
Feature: Guias de usuário da TUI e da web/API

  Scenario: Conferir capítulos 04 e 12 do guia do usuário
    Given docs/user/04-a-tui.md e docs/user/12-servico-web-api-e-mcp.md
    When o teste lê os dois capítulos
    Then 04-a-tui.md explica tui.palette, os vinte e um temas truecolor, Marinho padrão, SetupVibe (id marca), a tecla P e a independência de tui.theme
    And 12-servico-web-api-e-mcp.md documenta Configurações → Aparência (/settings/appearance), os vinte e um temas, SetupVibe (id marca) e o campo palette em GET/PATCH /api/v1/settings
```

#### AC-023 — Documentos do design system e carimbo Hallmark refletem Marinho padrão e vinte e um temas

**Cobre**: US-004, FR-010, NFR-003

```gherkin
@US-004 @FR-010 @NFR-003 @AC-023
Feature: Documentos de interface e carimbo Hallmark

  Scenario: Conferir DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md e o carimbo em app.css
    Given DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md e web/src/styles/app.css
    When o teste verifica a documentação de interface
    Then os documentos registram Marinho (#C5F23A / #0B1424) como padrão, Petróleo (#5AE5CE) entre os vinte e um temas, SetupVibe (id marca), data-palette, PalettePicker e a regra do botão limão no claro
    And o carimbo da Hallmark no topo de app.css cita a spec 0055
    And designfy viewspec validate 0005 passa sem erros no guia nem no viewspec
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Definir o catálogo canônico dos vinte e um temas de cor em `shared/palettes.ts` com os IDs `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade` e `linho`, padrão `marinho`, preservando `petroleo`, exibindo `marca` como **SetupVibe** em pt-BR e en, e contendo as cores exatas de `temas.json` (com DEC-004) e `temas-novos.json` (DEC-007) para `dark` e `light`.
- **FR-002**: Registrar a chave `tui.palette` (`type: "enum"`, `default: "marinho"`, os vinte e um IDs em `values`) em `SETTINGS_SCHEMA` (`shared/core/config/settings.ts`), utilizável via CLI (`config get/set/unset`), igual para todos os usuários da máquina, independente de `tui.theme`, e com fallback seguro para `marinho` quando ausente ou inválida em `settings.json`.
- **FR-003**: Expor `palette` em `GET /api/v1/settings` e `tui.palette` em `GET /api/v1/system`, aceitar `palette` em `PATCH /api/v1/settings` (com `auth: "session"`, validação fechada nos vinte e um IDs, persistência em `settings.json` e auditoria `settings_changed`), atualizar `shared/service/api/openapi.ts` e registrar a paridade em `shared/parity.ts`.
- **FR-004**: Substituir `@theme` e `:root[data-theme="light"]` de `web/src/styles/app.css` pelos tokens do **Marinho** (escuro padrão, claro derivado), introduzindo `--color-accent-fill` para que o botão principal mantenha limão (`#C5F23A`) com texto marinho (`#0B1424`) no modo claro enquanto textos e links usam oliva (`#4D7C0F`); restringir o limão ao botão principal, foco, item ativo do menu, indicador ao vivo (`ConnectionBadge`) e primeira série dos gráficos, com sucesso em verde-água separado (`#3DD6A3` no escuro, `#0B7A57` no claro).
- **FR-005**: Declarar em `web/src/styles/app.css` os blocos por atributo `:root[data-palette="<id>"]` (escuro) e `:root[data-palette="<id>"][data-theme="light"]` (claro) para os outros vinte temas (incluindo `petroleo` e os dez novos temas de `temas-novos.json`), garantindo zero cores literais fora dos blocos de token em CSS, `.tsx` e `.ts`.
- **FR-006**: Manter `data-palette` e `data-theme` independentes em `web/src/lib/theme.ts` e `web/src/app/state.tsx`, sincronizando a paleta da máquina a partir de `GET /api/v1/system` na carga, reconexão e atualização periódica, sem jamais sobrescrever `sv.theme`/`data-theme`.
- **FR-007**: Adicionar a visão **Aparência** (`/settings/appearance`, com redirecionamento de `/settings#aparencia`, item filho em Configurações na barra lateral e em `ViewTabs`) com `PalettePicker` (`role="radiogroup"`, vinte e um cartões `role="radio"` com prévia exclusivamente por tokens sob `data-palette="<id>"`, gravação via `PATCH /api/v1/settings`, confirmação em `role="status"` e reversão com `role="alert"` em erro).
- **FR-008**: Gerar os temas truecolor da TUI em `shared/core/tui/theme.ts` (`themeFor`, `currentTheme`) para os vinte e um temas nos modos `night` e `day` a partir de `tui.palette` (padrão `marinho`), preservando `terminal` em slots ANSI e mantendo `tui.palette` intacto ao alternar `tui.theme` pela tecla `T`, com auxiliar de amostra truecolor em `shared/tui/style.ts`.
- **FR-009**: Exibir o tema de cores ativo e oferecer o seletor rolável dos vinte e um temas em truecolor na tela Serviço/Configurações da TUI (`shared/tui/service.ts`, tecla `c`) e globalmente (`shared/core/tui/index.ts`, tecla `P`, acessível nas sete edições e ajustado aos tamanhos de referência 80×24 a 200×60), com textos em pt-BR e en em `shared/tui/i18n.ts`, gravando em `tui.palette` e sincronizando nos dois sentidos com a web.
- **FR-010**: Atualizar manuais (`configuration.md` e `tui.md` das sete edições em pt-BR e en), guias do usuário (`docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`) e documentos de interface (`DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`) mantendo `bun run docs:coverage` em 100% com os vinte e um temas e o nome **SetupVibe** para `marca`.

#### Não funcionais

- **NFR-001**: Contraste WCAG 2.2 AA verificado por teste automatizado nos vinte e um temas e nos dois modos, na web e na TUI: texto normal ≥ 4,5:1; controles, foco, borda de controle (`rule-strong`) e séries de gráfico ≥ 3:1. **Verificação**: `bun test web/tests/color-themes.test.tsx shared/tests/tui-palettes.test.ts`.
- **NFR-002**: Conformidade Hallmark (zero cores literais fora dos blocos de token), CSP inalterada (zero requisições externas ou `<style>` injetado) e autorização estrita (`auth: "session"` em `GET`/`PATCH /api/v1/settings`, recusa de API key com 403, auditoria em `auth_events`, sem expor configuração da máquina antes do login). **Verificação**: `bun test web/tests/color-themes.test.tsx shared/tests/palettes.test.ts`.
- **NFR-003**: Cobertura de documentação em 100% nas sete edições e dois idiomas, paridade verificada em `shared/parity.ts` e zero regressões na suíte e build. **Verificação**: `bun run docs:coverage` e `bun run validate`.

#### Erros e casos-limite

- `settings.json` ausente ou sem `tui.palette` → usa `marinho` na CLI, TUI e web.
- `settings.json` editado manualmente com `tui.palette: "invalido"` → `readPalette()` devolve `marinho` sem quebrar o serviço nem a TUI.
- `config set tui.palette invalido` → exit `3` (`CONFIG`) listando os 21 valores aceitos.
- `PATCH /api/v1/settings` com `{ "palette": "invalido" }` → `400` com `error.fields.palette = "invalid_value"`.
- `PATCH /api/v1/settings` com `{ "palette": 42 }` ou `{ "palette": null }` → `400` com `error.fields.palette = "invalid_type"`.
- `PATCH /api/v1/settings` sem sessão ou com chave de API (`Bearer svk_...`) → `401` ou `403`, sem alterar `settings.json`.
- Falha de rede ou HTTP ao escolher tema em `/settings/appearance` → reverte `data-palette` para a paleta anterior e anuncia erro em `role="alert"`.
- `localStorage` bloqueado no navegador → a paleta continua funcionando normalmente pela resposta de `GET /api/v1/system` e `GET /api/v1/settings`.
- `settings.json` somente leitura ao escolher tema na TUI → aplica o tema na sessão atual sem lançar exceção nem encerrar a TUI.
- Modo `terminal` ativo na TUI ao escolher um tema de cor → salva `tui.palette` sem alterar `tui.theme` e informa no seletor que `T` alterna para o modo escuro/claro truecolor.
- Sessão encerrada ou tela `/login` e `/setup` → não consulta `/api/v1/settings` antes do login; `@theme` pinta Marinho escuro (ou último cache local sem vazar dados do serviço).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | tokens dos 11 temas, contraste WCAG AA, foco e visão Aparência | specify, tasks, implement, validate |
| ui-components | components | `PalettePicker`, adaptação de `Button` (`accent-fill`) e `ConnectionBadge` | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o desenho segue a Hallmark (escopo `app`), o guia `VIEWSPEC.md`, `viewspec/0005-web-settings/VIEWSPEC.md` e `/home/luizeof/hub/TUI.md`.

#### Contexto existente

- Bun 1.4.5+, TypeScript, OpenTUI 0.9.9 (`shared/core/tui/`, `shared/tui/`), serviço HTTP em `Bun.serve` (`shared/service/`), web em React 19 + `wouter` + Tailwind 4 (`web/src/`).
- `settings.json` é lido e gravado por `shared/core/config/settings.ts` com `SETTINGS_SCHEMA`.
- A web usa `web/src/styles/app.css` com `@theme` (escuro padrão) e `:root[data-theme="light"]` (claro), controlados por `web/src/lib/theme.ts` (`sv.theme`, `data-theme`) e `web/src/app/state.tsx`.
- A tela Configurações (`web/src/features/settings/SettingsPage.tsx`) tem hoje três visões filhas em `VIEWS.settings` (`web/src/app/modules.ts`): Acesso (`/settings`), Segredos (`/settings/secrets`) e Edição (`/settings/edition`).
- Na TUI, `shared/core/tui/theme.ts` define `themes` (`night`, `day`, `terminal`), `shared/core/tui/index.ts` implementa os seletores globais (como `E` para edição) e `shared/tui/service.ts` é o par da TUI de Configurações nas quatro edições com serviço.

#### Arquitetura e módulos

##### Catálogo normativo dos vinte e um temas (`temas.json` + `temas-novos.json`, com calibração AA)

Cada tema define `dark` e `light` com as cores exatas abaixo (fontes: `temas.json` e `temas-novos.json` dos pedidos do Luiz em 2026-12-09). O tema `marca` tem nome exibido **SetupVibe** (pt-BR e en), mantendo o id `marca`. Nos onze temas iniciais, onde um valor bruto de `temas.json` mediu abaixo do piso WCAG AA (`marinho.light.ok` `#0E8A63` em 4,01:1 sobre `paper` e 4,34:1 sobre `raised`; `chumbo` escuro e `chart[1]`/`chart[2]` claros abaixo de 3:1 sobre `raised`), os tokens derivados (`ok` de Marinho claro → `#0B7A57`, `rule-strong`, `chart-2`, `chart-3`, `well`, `ink-2`, `*-soft`, `*-line`) são calibrados minimamente na mesma matiz. Nos dez temas novos de `temas-novos.json`, todos os 460/460 pares de texto e UI já passam WCAG 2.2 AA com os valores exatos do arquivo (auditoria `contraste.txt`).

| ID | Nome | Descrição | Modo | `paper` | `raised` | `rule` | `chumbo` | `muted` | `ink` | `accentFill` | `accentInk` | `accentText` | `ok` | `warn` | `error` | `side` | `sideInk` | `sideMuted` | `chart` (base) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `marinho` | Marinho | Padrão. Marinho profundo, chumbo e limão. | dark | `#0B1424` | `#111C2F` | `#243149` | `#5B6573` | `#8D97A6` | `#EAF0F7` | `#C5F23A` | `#0B1424` | `#C5F23A` | `#3DD6A3` | `#F5B84A` | `#FF7A7A` | `#070E1A` | `#EAF0F7` | `#8D97A6` | `#C5F23A`, `#8FB32A`, `#5B6573` |
| `marinho` | Marinho | Padrão. Marinho profundo, chumbo e limão. | light | `#F4F6FA` | `#FFFFFF` | `#D7DDE6` | `#5B6573` | `#5A6474` | `#0B1424` | `#C5F23A` | `#0B1424` | `#4D7C0F` | `#0B7A57` (calibrado de `#0E8A63`) | `#A2620B` | `#C2312F` | `#0B1424` | `#EAF0F7` | `#8D97A6` | `#4D7C0F`, `#8FB32A`, `#9AA3B0` |
| `petroleo` | Petróleo | O tema atual, mantido para quem já usa. | dark | `#081313` | `#0E1A19` | `#222E2E` | `#5F6C6C` | `#8E9C9B` | `#ECF1F1` | `#5AE5CE` | `#00201D` | `#5AE5CE` | `#87D576` | `#F8C153` | `#FC7A79` | `#030B0B` | `#E3E9E9` | `#889595` | `#5AE5CE`, `#24B6A1`, `#018E7D` |
| `petroleo` | Petróleo | O tema atual, mantido para quem já usa. | light | `#F2F7F7` | `#FFFFFF` | `#D3DEDD` | `#5F6C6C` | `#566565` | `#0B1A1A` | `#5AE5CE` | `#00201D` | `#00796B` | `#2F7D22` | `#9A6200` | `#B8302F` | `#030B0B` | `#E3E9E9` | `#889595` | `#00796B`, `#24B6A1`, `#8FD9CC` |
| `marca` | SetupVibe | As cores oficiais da pasta brand/. | dark | `#001117` | `#03212A` | `#173742` | `#2D4C58` | `#8AA3AD` | `#F2F8F9` | `#7DD3FC` | `#001117` | `#7DD3FC` | `#6EE7B7` | `#FCD34D` | `#FCA5A5` | `#000B10` | `#F2F8F9` | `#8AA3AD` | `#7DD3FC`, `#38A3D1`, `#2D4C58` |
| `marca` | SetupVibe | As cores oficiais da pasta brand/. | light | `#F2F8F9` | `#FFFFFF` | `#C9D6DC` | `#2D4C58` | `#2D4C58` | `#001117` | `#075985` | `#FFFFFF` | `#075985` | `#047857` | `#92400E` | `#B91C1C` | `#001117` | `#F2F8F9` | `#8AA3AD` | `#075985`, `#38A3D1`, `#9CC4D6` |
| `monocromo` | Monocromo | Alto contraste, sem cor de destaque. | dark | `#0A0A0A` | `#141414` | `#2A2A2A` | `#525252` | `#A3A3A3` | `#FAFAFA` | `#FAFAFA` | `#0A0A0A` | `#FAFAFA` | `#4ADE80` | `#FACC15` | `#F87171` | `#000000` | `#FAFAFA` | `#A3A3A3` | `#FAFAFA`, `#A3A3A3`, `#525252` |
| `monocromo` | Monocromo | Alto contraste, sem cor de destaque. | light | `#FFFFFF` | `#F5F5F5` | `#D4D4D4` | `#525252` | `#525252` | `#0A0A0A` | `#0A0A0A` | `#FFFFFF` | `#0A0A0A` | `#15803D` | `#A16207` | `#B91C1C` | `#0A0A0A` | `#FAFAFA` | `#A3A3A3` | `#0A0A0A`, `#737373`, `#BDBDBD` |
| `ambar` | Âmbar | Monitor de fósforo âmbar, quente. | dark | `#120D06` | `#1B1409` | `#33281A` | `#5E513F` | `#A8957A` | `#F6EBDD` | `#FFB000` | `#1A1000` | `#FFB000` | `#8FD16A` | `#FF8A3D` | `#FF6B5E` | `#0B0803` | `#F6EBDD` | `#A8957A` | `#FFB000`, `#C68400`, `#5E513F` |
| `ambar` | Âmbar | Monitor de fósforo âmbar, quente. | light | `#FBF6EE` | `#FFFFFF` | `#E6DACB` | `#5E513F` | `#6B5A44` | `#1E160C` | `#FFB000` | `#1A1000` | `#8A5200` | `#3F7D1F` | `#B34A00` | `#B3261E` | `#1E160C` | `#F6EBDD` | `#A8957A` | `#8A5200`, `#C68400`, `#E6C489` |
| `fosforo` | Fósforo | Terminal clássico de fósforo verde. | dark | `#050A06` | `#0B130D` | `#1C2A1F` | `#3F5544` | `#7E9A84` | `#DDF7E3` | `#3DFF7A` | `#021207` | `#3DFF7A` | `#5EEAD4` | `#F5D547` | `#FF6B6B` | `#020503` | `#DDF7E3` | `#7E9A84` | `#3DFF7A`, `#24B055`, `#3F5544` |
| `fosforo` | Fósforo | Terminal clássico de fósforo verde. | light | `#F3FAF4` | `#FFFFFF` | `#CFE3D3` | `#3F5544` | `#4C6652` | `#08140B` | `#13803B` | `#FFFFFF` | `#13803B` | `#0F766E` | `#8A6A00` | `#B42323` | `#08140B` | `#DDF7E3` | `#7E9A84` | `#13803B`, `#3DBF6A`, `#A8DDB8` |
| `floresta` | Floresta | Verde-mata com areia. | dark | `#0C1510` | `#121D17` | `#24342A` | `#4D5E53` | `#8FA195` | `#EDF3EE` | `#E6C77A` | `#1C1505` | `#E6C77A` | `#6FD49A` | `#F2A65A` | `#F07A6E` | `#07100B` | `#EDF3EE` | `#8FA195` | `#E6C77A`, `#B39550`, `#4D5E53` |
| `floresta` | Floresta | Verde-mata com areia. | light | `#F5F4EE` | `#FFFFFF` | `#DAD9CC` | `#4D5E53` | `#55604F` | `#13201A` | `#E6C77A` | `#1C1505` | `#7A5B12` | `#1F7A47` | `#9C4F0A` | `#B23A2E` | `#13201A` | `#EDF3EE` | `#8FA195` | `#7A5B12`, `#B39550`, `#DCCB9C` |
| `oceano` | Oceano | Azul-petróleo profundo com coral. | dark | `#071722` | `#0C2030` | `#1E3647` | `#46606F` | `#8AA2B3` | `#EAF4FA` | `#FF8A6B` | `#2A0D04` | `#FF8A6B` | `#4FD1B5` | `#F7C55A` | `#FF6F91` | `#041019` | `#EAF4FA` | `#8AA2B3` | `#FF8A6B`, `#C9644A`, `#46606F` |
| `oceano` | Oceano | Azul-petróleo profundo com coral. | light | `#F2F7FA` | `#FFFFFF` | `#D1DFE8` | `#46606F` | `#4E6474` | `#0A1B27` | `#FF8A6B` | `#2A0D04` | `#B5452A` | `#0E7A64` | `#94640A` | `#B8264E` | `#0A1B27` | `#EAF4FA` | `#8AA2B3` | `#B5452A`, `#E07A5F`, `#F2B9A8` |
| `ameixa` | Ameixa | Ameixa escura com rosa. | dark | `#160F1C` | `#1E1626` | `#352A40` | `#5A4D66` | `#A194AD` | `#F4EEF8` | `#FF9EC7` | `#2B0A1B` | `#FF9EC7` | `#7FD7A6` | `#F6C35B` | `#FF7B7B` | `#0E0913` | `#F4EEF8` | `#A194AD` | `#FF9EC7`, `#C9709A`, `#5A4D66` |
| `ameixa` | Ameixa | Ameixa escura com rosa. | light | `#F8F4FA` | `#FFFFFF` | `#E2D7E8` | `#5A4D66` | `#615469` | `#1E1426` | `#FF9EC7` | `#2B0A1B` | `#A3346B` | `#1F7A4C` | `#946100` | `#B42A2A` | `#1E1426` | `#F4EEF8` | `#A194AD` | `#A3346B`, `#D46A9A`, `#EDB6CF` |
| `vinho` | Vinho | Bordô com dourado. | dark | `#1A0C10` | `#231218` | `#3D2229` | `#644A50` | `#AE9399` | `#F8EDEF` | `#E8C170` | `#261A04` | `#E8C170` | `#7FD3A0` | `#F29E5C` | `#FF8A8A` | `#12070A` | `#F8EDEF` | `#AE9399` | `#E8C170`, `#B08F48`, `#644A50` |
| `vinho` | Vinho | Bordô com dourado. | light | `#FAF4F3` | `#FFFFFF` | `#E8D6D6` | `#644A50` | `#6A4F54` | `#24111A` | `#E8C170` | `#261A04` | `#8A5F0A` | `#1E7A49` | `#A04A0C` | `#B3262F` | `#24111A` | `#F8EDEF` | `#AE9399` | `#8A5F0A`, `#B08F48`, `#E3CD9A` |
| `cobre` | Cobre | Carvão quente com cobre. | dark | `#13110F` | `#1C1916` | `#332E29` | `#5A524A` | `#A39A90` | `#F3EEE8` | `#E08A57` | `#2A1206` | `#E08A57` | `#8CCB7A` | `#F0C04E` | `#F06F6F` | `#0C0A09` | `#F3EEE8` | `#A39A90` | `#E08A57`, `#A9653D`, `#5A524A` |
| `cobre` | Cobre | Carvão quente com cobre. | light | `#F7F4F0` | `#FFFFFF` | `#E2DBD2` | `#5A524A` | `#625A51` | `#1E1A16` | `#E08A57` | `#2A1206` | `#A3511F` | `#3A7A2A` | `#8F6400` | `#B42E2E` | `#1E1A16` | `#F3EEE8` | `#A39A90` | `#A3511F`, `#D08257`, `#EDC2A6` |
| `promovaweb` | Promovaweb | Cores oficiais da marca Promovaweb, petróleo profundo e turquesa. | dark | `#00161E` | `#001117` | `#003E51` | `#2D4C58` | `#869EA8` | `#F2F8F9` | `#2AD5BE` | `#00161E` | `#2AD5BE` | `#7BD96C` | `#F5BC42` | `#FF7588` | `#000A0E` | `#FFFFFF` | `#869EA8` | `#2AD5BE`, `#00BCB2`, `#5F7D8C` |
| `promovaweb` | Promovaweb | Cores oficiais da marca Promovaweb, petróleo profundo e turquesa. | light | `#F2F8F9` | `#FFFFFF` | `#C9D6DC` | `#2D4C58` | `#2D4C58` | `#00161E` | `#2AD5BE` | `#00161E` | `#15626A` | `#2A7A22` | `#9A5B00` | `#C2273D` | `#003E51` | `#FFFFFF` | `#B2C6CE` | `#15626A`, `#008B84`, `#5F7D8C` |
| `tokyonight` | Tokyo Night | A paleta clássica da TUI do SetupVibe, em modo escuro e Tokyo Day. | dark | `#1A1B26` | `#1F2335` | `#3B4261` | `#565F89` | `#9AA5CE` | `#C0CAF5` | `#7AA2F7` | `#16161E` | `#7AA2F7` | `#9ECE6A` | `#E0AF68` | `#F7768E` | `#16161E` | `#C0CAF5` | `#A9B1D6` | `#7AA2F7`, `#BB9AF7`, `#6B739E` |
| `tokyonight` | Tokyo Night | A paleta clássica da TUI do SetupVibe, em modo escuro e Tokyo Day. | light | `#E1E2E7` | `#D6D8DF` | `#A8AECB` | `#5F6896` | `#4F5782` | `#1B2A5E` | `#246BD1` | `#FFFFFF` | `#1E58B0` | `#48622B` | `#70501E` | `#B01444` | `#C4C8DA` | `#1B2A5E` | `#2B498F` | `#246BD1`, `#7E43D6`, `#5F6896` |
| `indigo` | Índigo | Ardósia anil com índigo elétrico. | dark | `#0B0D1D` | `#12152B` | `#262B4D` | `#555B80` | `#939AC2` | `#EEF0FB` | `#8B8CFF` | `#090B1C` | `#8B8CFF` | `#42D69E` | `#F2BA49` | `#FF7878` | `#060814` | `#EEF0FB` | `#939AC2` | `#8B8CFF`, `#6568DB`, `#646B96` |
| `indigo` | Índigo | Ardósia anil com índigo elétrico. | light | `#F3F4FC` | `#FFFFFF` | `#D7DAF0` | `#555B80` | `#51577A` | `#0E1129` | `#4346C9` | `#FFFFFF` | `#3E41BF` | `#0D7A56` | `#9A5F08` | `#C22D32` | `#0E1129` | `#EEF0FB` | `#939AC2` | `#3E41BF`, `#686BD9`, `#767C9E` |
| `ametista` | Ametista | Pedra escura com violeta mineral. | dark | `#100D17` | `#181422` | `#2E263D` | `#5B526E` | `#9D94B0` | `#F2EEF8` | `#C194FF` | `#160B26` | `#C194FF` | `#4CD6A0` | `#F2BE4E` | `#FF7A7E` | `#0A0810` | `#F2EEF8` | `#9D94B0` | `#C194FF`, `#9468D9`, `#6C6282` |
| `ametista` | Ametista | Pedra escura com violeta mineral. | light | `#F6F4FA` | `#FFFFFF` | `#DFD9EB` | `#5B526E` | `#5B526B` | `#171124` | `#6F36C9` | `#FFFFFF` | `#6830C2` | `#137A55` | `#966006` | `#C02B36` | `#171124` | `#F2EEF8` | `#9D94B0` | `#6830C2`, `#8F5EDB`, `#817796` |
| `carmim` | Carmim | Obsidiana escura com vermelho carmim. | dark | `#140C0E` | `#1E1316` | `#382429` | `#644C52` | `#AD949A` | `#F8EEF0` | `#FA6B78` | `#24060A` | `#FA6B78` | `#48D69E` | `#F2CA4E` | `#F77EC9` | `#0C0708` | `#F8EEF0` | `#AD949A` | `#FA6B78`, `#C94A57`, `#7A5E65` |
| `carmim` | Carmim | Obsidiana escura com vermelho carmim. | light | `#FAF4F5` | `#FFFFFF` | `#E8D6D9` | `#644C52` | `#694F55` | `#210F13` | `#BD1F32` | `#FFFFFF` | `#B81E30` | `#0E7A54` | `#8F6400` | `#A31E74` | `#210F13` | `#F8EEF0` | `#AD949A` | `#B81E30`, `#D95766`, `#967B81` |
| `brasa` | Brasa | Carvão de forja com laranja vivo. | dark | `#130D09` | `#1C140F` | `#34271E` | `#615044` | `#AA9687` | `#F7EFE8` | `#FF8438` | `#240D02` | `#FF8438` | `#56D98C` | `#F2D44B` | `#FF7096` | `#0B0705` | `#F7EFE8` | `#AA9687` | `#FF8438`, `#CC6324`, `#756254` |
| `brasa` | Brasa | Carvão de forja com laranja vivo. | light | `#FAF5F0` | `#FFFFFF` | `#E6D9CE` | `#615044` | `#665549` | `#21150D` | `#FF8438` | `#240D02` | `#B34204` | `#167A45` | `#826700` | `#B81E4C` | `#21150D` | `#F7EFE8` | `#AA9687` | `#B34204`, `#D96A29`, `#948070` |
| `farol` | Farol | Basalto escuro com amarelo sinalização. | dark | `#11110B` | `#1A1A12` | `#313022` | `#5E5D48` | `#A4A28A` | `#F5F4E9` | `#F2DC3B` | `#1A1804` | `#F2DC3B` | `#4AD6A0` | `#FF9447` | `#FF7373` | `#0A0A06` | `#F5F4E9` | `#A4A28A` | `#F2DC3B`, `#C2AE25`, `#717058` |
| `farol` | Farol | Basalto escuro com amarelo sinalização. | light | `#F8F7F0` | `#FFFFFF` | `#E2E0CE` | `#5E5D48` | `#61604B` | `#1C1B10` | `#F2DC3B` | `#1A1804` | `#786500` | `#0E7A56` | `#B54B06` | `#C22B2B` | `#1C1B10` | `#F5F4E9` | `#A4A28A` | `#786500`, `#9E8900`, `#8A886D` |
| `fucsia` | Fúcsia | Noite fria com magenta vibrante. | dark | `#120B14` | `#1B121F` | `#33233A` | `#5E4B66` | `#A692AF` | `#F6EEF9` | `#F570D4` | `#26051E` | `#F570D4` | `#4ED99E` | `#F2C04B` | `#FF7E61` | `#0B060D` | `#F6EEF9` | `#A692AF` | `#F570D4`, `#C44EA8`, `#735C7D` |
| `fucsia` | Fúcsia | Noite fria com magenta vibrante. | light | `#FAF3FA` | `#FFFFFF` | `#E6D5E8` | `#5E4B66` | `#64506B` | `#1F1024` | `#B31E8D` | `#FFFFFF` | `#A61982` | `#0E7A54` | `#945F00` | `#C23519` | `#1F1024` | `#F6EEF9` | `#A692AF` | `#A61982`, `#CC4EB0`, `#917B99` |
| `jade` | Jade | Ardósia verde com pedra jade. | dark | `#08130E` | `#0F1D16` | `#21362B` | `#4A6356` | `#8BA496` | `#EBF6F0` | `#3ED68A` | `#041F10` | `#3ED68A` | `#74C9FF` | `#F5BC4A` | `#FF7878` | `#040C08` | `#EBF6F0` | `#8BA496` | `#3ED68A`, `#25A666`, `#5A7868` |
| `jade` | Jade | Ardósia verde com pedra jade. | light | `#F1F8F3` | `#FFFFFF` | `#CFE3D6` | `#4A6356` | `#4C6658` | `#091E13` | `#3ED68A` | `#041F10` | `#0B7A45` | `#0E6A9E` | `#965E00` | `#C22D2D` | `#091E13` | `#EBF6F0` | `#8BA496` | `#0B7A45`, `#1C9E60`, `#6B8C7B` |
| `linho` | Linho | Papel creme quente com oliva e barra lateral clara, feito para o claro. | dark | `#14120E` | `#1D1A14` | `#353026` | `#635A4A` | `#A89F8E` | `#F4EFE4` | `#A6CF70` | `#131C06` | `#A6CF70` | `#59D1C7` | `#F2BA4E` | `#F77A74` | `#0D0B08` | `#F4EFE4` | `#A89F8E` | `#A6CF70`, `#7AA346`, `#756B59` |
| `linho` | Linho | Papel creme quente com oliva e barra lateral clara, feito para o claro. | light | `#F4EDE0` | `#FBF8F1` | `#DDD3C0` | `#635A4A` | `#5E5545` | `#211B13` | `#446E24` | `#FBF8F1` | `#3E6620` | `#0F746D` | `#9C5705` | `#BA2B2B` | `#E7DEC9` | `#211B13` | `#544B3B` | `#3E6620`, `#688F42`, `#827762` |

##### Organização em quatro lotes com arquivos disjuntos

- **Lote A — Configuração e API**: `shared/palettes.ts` centraliza a lista fechada dos 11 IDs, as cores e `readPalette`/`writePalette`; `shared/core/config/settings.ts` registra `tui.palette` em `SETTINGS_SCHEMA`; `shared/service/auth/routes-settings.ts` e `types.ts` expõem e validam `palette` em `GET`/`PATCH /api/v1/settings` com auditoria; `shared/service/api/routes/system.ts` expõe `tui.palette`; `shared/service/api/openapi.ts` atualiza o esquema OpenAPI; `shared/parity.ts` registra a paridade.
- **Lote B — Web**: `web/src/styles/app.css` define Marinho escuro em `@theme`, Marinho claro em `:root[data-theme="light"]`, `--color-accent-fill` e os 20 blocos de atributo (`:root[data-palette="<id>"]` e `:root[data-palette="<id>"][data-theme="light"]`) para os outros dez temas; `web/src/lib/theme.ts` e `web/src/app/state.tsx` mantêm `data-palette` independente de `data-theme` e sincronizado com `/api/v1/system`; `button.tsx`, `NextStepBanner.tsx`, `ModuleBento.tsx` e `swagger-theme.css` usam `accent-fill`/`accent-ink` para preenchimento principal; `ConnectionBadge.tsx` usa `bg-accent text-accent` no `live-dot`; `modules.ts`, `SettingsPage.tsx` e `PalettePicker.tsx` entregam `/settings/appearance`.
- **Lote C — TUI**: `shared/core/tui/theme.ts` gera os temas truecolor `night` e `day` a partir de `shared/palettes.ts` (preservando `terminal` em ANSI e mantendo `barBackground` claro no modo `day`); `shared/tui/style.ts` fornece `paletteSwatch` em truecolor; `shared/core/tui/index.ts`, `screen.ts` e `keys.ts` adicionam o seletor global `P` e preservam `tui.palette` ao alternar `T`; `shared/tui/service.ts` exibe a paleta ativa e abre o seletor com `c`; `shared/tui/i18n.ts` fornece todos os textos em pt-BR e en.
- **Lote D — Documentação**: atualiza `configuration.md` e `tui.md` das sete edições (pt-BR e en), `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md`, fechando `bun run docs:coverage` em 100%.

#### Migrations

- Não aplicável: `tui.palette` é armazenada em `settings.json` (arquivo de configuração da máquina), sem alteração em tabelas SQLite de `service.db`.

#### Models

- `PaletteId` e `PaletteDefinition` em `shared/palettes.ts`: catálogo imutável dos onze temas com `id`, `dark` e `light`, invariante de validação fechada (`isPaletteId`) e fallback seguro (`resolvePaletteId` → `"marinho"`).

#### Controllers e casos de uso

- `shared/core/config/settings.ts`: `SETTINGS_SCHEMA` + `convertValue("tui.palette", text)` (CLI `config get/set/unset`).
- `shared/service/auth/routes-settings.ts`: `GET /api/v1/settings` e `PATCH /api/v1/settings` (`auth: "session"`), validando `palette`, gravando em `settings.json` via `writePalette` e registrando `settings_changed`.
- `shared/service/api/routes/system.ts`: `GET /api/v1/system` devolvendo `tui.palette`.

#### Views e experiência

- **Web**: visão `/settings/appearance` (`SettingsPage.tsx` + `PalettePicker.tsx`), com estados carregando (esqueleto), pronto (11 cartões `role="radio"`), salvando (aplicação otimista), sucesso (`role="status"`) e erro (reversão + `role="alert"`). Nenhuma cor literal nos componentes: cada cartão desenha sua amostra sob um contêiner `data-palette={id}` usando classes `bg-paper`, `bg-raised`, `bg-accent-fill` e `bg-ok`.
- **TUI**: tela `serviceScreen` (`shared/tui/service.ts`) exibe o tema de cores ativo e tecla `c`; seletor sobreposto (`openPalettePicker` em `shared/core/tui/index.ts`, tecla global `P` nas sete edições) lista os onze temas com amostras truecolor (`paletteSwatch` de `shared/tui/style.ts`), navegação por `↑`/`↓`/`j`/`k`/mouse, `Enter` para aplicar e `Esc` para cancelar.

#### Queries e repositórios

- `readPalette()` e `writePalette(id)` em `shared/palettes.ts` sobre `readSettings()`/`writeSettings()` de `shared/core/config/settings.ts` (arquivo `~/.setupvibe/settings.json`, permissão `0600`).

#### Jobs e processamento assíncrono

- Não aplicável: leitura e gravação são síncronas/imediatas sobre `settings.json`, e a web reconsulta `GET /api/v1/system` na reconexão e no ciclo já existente de 120 s (`SYSTEM_REFRESH_MS`).

#### Estrutura de arquivos

Lista fechada de arquivos por lote (arquivos estritamente disjuntos):

```text
Lote A (configuração e API):
  shared/palettes.ts
  shared/core/config/settings.ts
  shared/service/auth/types.ts
  shared/service/auth/routes-settings.ts
  shared/service/api/routes/system.ts
  shared/service/api/openapi.ts
  shared/parity.ts
  shared/tests/palettes.test.ts

Lote B (web):
  web/src/styles/app.css
  web/src/lib/theme.ts
  web/src/lib/types.ts
  web/src/lib/api.ts
  web/src/app/modules.ts
  web/src/app/state.tsx
  web/src/components/ui/button.tsx
  web/src/components/shell/ConnectionBadge.tsx
  web/src/features/dashboard/NextStepBanner.tsx
  web/src/features/dashboard/ModuleBento.tsx
  web/src/features/api/swagger-theme.css
  web/src/features/settings/PalettePicker.tsx
  web/src/features/settings/SettingsPage.tsx
  web/src/i18n/web-messages.ts
  web/tests/harness.tsx
  web/tests/palette.test.tsx
  web/tests/color-themes.test.tsx

Lote C (TUI):
  shared/core/tui/theme.ts
  shared/core/tui/screen.ts
  shared/core/tui/keys.ts
  shared/core/tui/index.ts
  shared/tui/style.ts
  shared/tui/service.ts
  shared/tui/i18n.ts
  shared/tests/tui-palettes.test.ts

Lote D (documentação):
  remote/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  linux/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  server/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  omarchy/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  platforms/macos/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  platforms/windows/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  platforms/wsl/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}
  docs/user/04-a-tui.md
  docs/user/12-servico-web-api-e-mcp.md
  DESIGNSYSTEM.MD
  INTERFACE.md
  VIEWSPEC.md
  shared/tests/color-themes-docs.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Tema de cores da máquina | `tui.palette` em `~/.setupvibe/settings.json` | Enum fechado dos 21 IDs (`marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`); padrão `marinho`; `marca` exibido como SetupVibe; único para toda a máquina | Independente de `tui.theme` e `sv.theme` |
| Modo de brilho da TUI | `tui.theme` em `~/.setupvibe/settings.json` | `night` (padrão), `day` ou `terminal` (existente, inalterado) | Combinado em tempo de renderização com `tui.palette` (`themeFor`) |
| Modo de brilho da web | `sv.theme` no `localStorage` | `dark`, `light` ou `system` (existente, inalterado) | Combinado via `data-theme` com `data-palette` |
| Cache local de paleta na web | `sv.palette` no `localStorage` | Último `PaletteId` válido lido do serviço, usado apenas para evitar flash antes da resposta de `/api/v1/system`, sempre sobrescrito pelo valor da máquina ao autenticar | Derivado de `tui.palette` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `tui.palette` | ausente | primeira leitura (`readPalette`) | `marinho` (padrão em memória) | `settings.json` só é criado/atualizado na primeira gravação explícita |
| `tui.palette` | `<id_atual>` | `PATCH /api/v1/settings`, seletor da TUI (`c`/`P`) ou `config set tui.palette <id>` | `<id_novo>` | Valor gravado pertence aos 11 IDs; `tui.theme` nunca muda no evento |
| `tui.palette` | `<id_atual>` | entrada inválida na API ou CLI | `<id_atual>` | Nenhuma escrita ocorre; erro explícito devolvido |
| `data-palette` (DOM web) | `<id_atual>` | seleção em `PalettePicker` com falha na API | `<id_atual>` (revertido) | UI volta à paleta persistida e anuncia erro em `role="alert"` |

#### Migração e retenção

- Retrocompatível sem migração: instalações existentes que não possuem `tui.palette` em `settings.json` passam a usar `marinho` como padrão e podem selecionar `petroleo` em Configurações, na TUI ou pela CLI (`setupvibe <edição> config set tui.palette petroleo`). Nenhuma tabela de `service.db` é alterada.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim — visão **Aparência** das Configurações da web (`/settings/appearance`), tokens de toda a web (`app.css`) e seletor de temas truecolor na TUI (tela Serviço e atalho global `P`). Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md) e ViewSpec da tela Configurações [`viewspec/0005-web-settings/VIEWSPEC.md`](../../../viewspec/0005-web-settings/VIEWSPEC.md).

#### Stack e convenções de interface

- **Web**: React 19, `wouter`, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives shadcn/ui em `web/src/components/ui/`, composições próprias em `web/src/features/settings/`, `lucide-react`, testes com `bun test` + happy-dom + Testing Library. Nenhuma biblioteca nova. Não é Laravel; Octane não se aplica.
- **TUI**: OpenTUI 0.9.9 sobre Bun (`shared/core/tui/`, `shared/tui/`), seguindo `/home/luizeof/hub/TUI.md`.

#### Telas e responsabilidades

| Tela | Rota / Local | ViewSpec | O que muda |
| --- | --- | --- | --- |
| Configurações — Aparência | `/settings/appearance` (âncora `#aparencia` redireciona) | [`viewspec/0005-web-settings/VIEWSPEC.md`](../../../viewspec/0005-web-settings/VIEWSPEC.md) | Nova visão filha com `PalettePicker` para escolher entre os onze temas de cor da máquina |
| Casca e todas as telas web | todas as rotas | [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md) | `@theme` passa a Marinho escuro, suporte a `data-palette` + `data-theme`, botão primário via `accent-fill`, `ConnectionBadge` `live-dot` em acento |
| Serviço / Configurações (TUI) | módulo `service` (`shared/tui/service.ts`) | Não aplicável (TUI, segue `/home/luizeof/hub/TUI.md`) | Exibe o tema de cores ativo e tecla `c` para abrir o seletor dos onze temas |
| Seletor global de temas (TUI) | sobreposição global (`P` em `shared/core/tui/index.ts`) | Não aplicável (TUI, segue `/home/luizeof/hub/TUI.md`) | Disponível nas sete edições; lista os onze temas com amostras truecolor, grava `tui.palette` e redesenha |

#### Fluxo de informação e navegação

- Na web, o `Breadcrumb` da barra superior mantém `<hostname> / Configurações`. A pessoa entra em Configurações pela barra lateral (ou pelo menu Conta → Configurações) e seleciona a visão filha **Aparência** (`/settings/appearance`), ou navega com `[`/`]` e `ViewTabs` no celular/barra recolhida. Acessar `/settings#aparencia` redireciona com `replace` para `/settings/appearance`. Ao escolher um tema, `data-palette` aplica imediatamente, `PATCH /api/v1/settings` grava `tui.palette` e a confirmação aparece em `role="status"`; em erro, o tema volta ao anterior e exibe `role="alert"`.
- Na TUI, a pessoa abre Serviço (`service`) e vê o tema ativo, pressionando `c` para trocar, ou pressiona `P` de qualquer tela em qualquer uma das sete edições. Seleciona com `↑`/`↓`/`j`/`k` ou clique e confirma com `Enter` (`Esc` cancela).

#### Menus e navegação principal

- **Menu**: `AppSidebar` (grupo `service`, sob `Configurações`) e `ViewTabs` — **Rótulo**: `Aparência` (en: `Appearance`) — **Destino**: `/settings/appearance` — **Permissão**: sessão autenticada (`auth: "session"`).
- **Menu**: `TopBar` (`Preferences`) — mantém o seletor de modo (`Escuro`, `Claro`, `Do sistema`) independente do tema de cores.
- **TUI**: barra global de teclas ganha `P` (`Tema de cor` / `Color theme`) em todas as sete edições e `serviceScreen.keys` ganha `c` (`Tema de cor` / `Color theme`).

#### Formulários e ações

- **Web (`PalettePicker`)**: grupo `role="radiogroup"` com onze cartões `role="radio"`, sem botão "Salvar" separado (gravação imediata ao escolher, com reversão em erro, consistente com `AccessToggles` e com o seletor de modo). Cada cartão mostra: amostra de quatro faixas desenhada apenas por tokens sob `data-palette="<id>"` (papel, cartão, acento do botão e estado `ok`), nome do tema, descrição curta, selo "Padrão" no Marinho e marcador "Ativo" (ícone + palavra) no selecionado. Nota informativa lembra que o modo claro/escuro/sistema é independente e que a escolha vale para web e TUI desta máquina.
- **TUI (`openPalettePicker`)**: lista vertical rolável dos vinte e um temas em painel flutuante com borda arredondada (`borderActive`), prévia em blocos truecolor (`paletteSwatch`), nome (`marca` exibido como **SetupVibe**), descrição curta, marcador `▌›` no selecionado, indicação do tema atual e janela rolável com contador de posição quando a altura do terminal (como 80×24) não comporta os 21 itens de uma vez; no modo `terminal`, mostra nota de que `T` alterna para escuro/claro truecolor.

#### Composição e disposição

- **Web**: segue o layout fluido das Configurações (spec 0045 e 0046), dentro de `Section` (`Panel` com `data-setting`, `HeaderIcon` `Palette` à esquerda e grade responsiva à direita em `lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]`): grade dos onze cartões em 1 coluna no celular (390 px), 2 colunas em `sm`/`lg`, 3 colunas em `xl` (1280 px) e 4 colunas a partir de `2xl` (1536 px), com `gap-gutter` (ou `gap-3` interno entre opções da mesma família), sem cartão dentro de cartão (cada opção é um botão de rádio plano sobre `well`/`paper` com borda `rule-strong`, nunca um `Panel` aninhado).
- **TUI**: painel flutuante centralizado como o seletor de edição (`openPicker`), respeitando 80×24, 100×30, 130×40 e 200×60 sem corte nem sobreposição.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Configurações — Aparência | `PalettePicker` | Seleção entre os onze temas de cor, prévia só por tokens, gravação em `PATCH /api/v1/settings`, estados de sucesso e erro | `web/src/features/settings/PalettePicker.tsx` | `radiogroup` acessível com cartões-rádio | próprio | novo bloco de domínio; registrar em `INTERFACE.md` |
| Configurações | `SettingsPage` | Roteamento das quatro visões (`access`, `secrets`, `edition`, `appearance`) e redirecionamento `#aparencia` | `web/src/features/settings/SettingsPage.tsx` | `PageHeader`, `Panel`, `HeaderIcon`, `Skeleton`, `ErrorNote` | próprio | extensão: quarta visão `appearance` |
| Todas | `Button` | Botão primário preenchido com `--color-accent-fill` e `--color-accent-ink` | `web/src/components/ui/button.tsx` | `button` (`shadcn/ui`) | shadcn/ui | extensão: variante `primary` usa `bg-accent-fill` e `border-accent-fill` |
| Barra superior | `ConnectionBadge` | Ponto "Ao vivo" em destaque (`bg-accent text-accent`), separado de `ok` | `web/src/components/shell/ConnectionBadge.tsx` | `live-dot` | próprio | extensão: troca `bg-ok text-ok` por `bg-accent text-accent` |
| Painel | `NextStepBanner`, `ModuleBento` | Ícone preenchido de destaque usa `bg-accent-fill text-accent-ink` | `web/src/features/dashboard/NextStepBanner.tsx`, `ModuleBento.tsx` | destaque preenchido | próprio | extensão: usa `bg-accent-fill` para consistência no modo claro |

#### Estados e acessibilidade

- **Estados**: carregando (esqueleto existente de `SettingsPage`), pronto (sempre há um tema selecionado, padrão Marinho — não há estado vazio), erro de carga (`ErrorNote` com "Tentar de novo"), erro de gravação (reversão + `role="alert"`), sucesso (`role="status"`).
- **Acessibilidade**: `role="radiogroup"` com `aria-label`, onze botões `role="radio"` com `aria-checked`, foco visível (`outline-focus` com 2 px e offset 2 px), navegação por setas/Tab/Espaço/Enter, alvos ≥ 44 px em ponteiro grosso, estado selecionado indicado por ícone + borda + palavra ("Ativo"), amostras de cor marcadas `aria-hidden="true"`, e `Breadcrumb` intacto com item atual `aria-current="page"`.
- **Movimento reduzido**: troca de paleta é imediata; transições de hover/foco usam `motion-safe` e `--dur-micro`, parando em `prefers-reduced-motion`.

#### Contrato CRUD

- **Operações**: editar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **editar**: visão Aparência (`/settings/appearance`) com formulário `PalettePicker` (`role="radiogroup"` com onze botões-rádio como ação para alterar o tema de cores da máquina) gravando via `PATCH /api/v1/settings` — Tarefa: T029

Listar, consultar, criar e apagar não se aplicam a esta spec.

#### Revisão visual durante o desenvolvimento

- Toda tarefa `[CODE]` de interface (Lotes B e C) confere bordas, espaçamentos, margens, padding, tipografia, contraste e foco nos viewports de 390, 1366 e 1920 px (web, nos temas Marinho e Petróleo, escuro e claro) e nos tamanhos 80×24, 100×30, 130×40 e 200×60 (TUI). Tarefas sem superfície visual (Lote A e testes) registram `Não aplicável` com motivo concreto no item `VISUAL`.

#### APIs expostas

- `GET /api/v1/settings` (`auth: "session"`): acrescenta `palette: PaletteId` em `data` (padrão `"marinho"`).
- `PATCH /api/v1/settings` (`auth: "session"`): aceita campo opcional `palette?: PaletteId` junto de `apiEnabled` e `dockerEnabled`. Respostas: `200` com `SettingsView` atualizado; `400` com `error.fields.palette` (`"invalid_type"` ou `"invalid_value"`); `401` sem sessão; `403` com chave de API. Audita `settings_changed` com `{ field: "palette", from, to }`.
- `GET /api/v1/system` (`auth: "session-or-key"`): acrescenta `tui.palette: PaletteId` em `data.tui`.
- `GET /api/v1/openapi.json`: reflete o campo `palette` e o enum dos onze temas em `SETTINGS_VIEW`, `PATCH /api/v1/settings` e `systemSchema`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/openapi.ts` e `shared/service/auth/routes-settings.ts` (contratos internos do próprio SetupVibe).

#### Eventos e outros contratos

- Auditoria `auth_events`: reutiliza o evento existente `settings_changed` com `detail: { field: "palette", from: "<id_anterior>", to: "<id_novo>" }`, sem segredos.
- Paridade (`shared/parity.ts`): registra a escolha do tema de cores nas linhas `preferences` e `service`, ligando `config set tui.palette` / TUI (`c`, `P`) à rota `PATCH /api/v1/settings` e `/settings/appearance`.

### 11. Estratégia TDD

- **Unidade**: catálogo `shared/palettes.ts`, validação `convertValue("tui.palette", ...)`, `readPalette`/`writePalette`, cálculo de contraste WCAG 2.2 AA sobre `app.css` e `shared/core/tui/theme.ts`, varredura de cores literais Hallmark e helper `paletteSwatch`.
- **Integração/contrato**: `GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`, OpenAPI e `shared/parity.ts` (`shared/tests/palettes.test.ts`); fluxo completo da visão `/settings/appearance`, reversão em erro e independência tema/modo (`web/tests/color-themes.test.tsx`); renderizador de teste OpenTUI com seletor `c` em Serviço, atalho `P`, tecla `T` e sincronização via `settings.json` (`shared/tests/tui-palettes.test.ts`).
- **BDD/aceite**: os 23 cenários Gherkin da seção 6 orientam cada caso TDD, com marcador próprio `SPECSFY: SPEC-0055 AC-NNN`; nenhum `.feature` é criado nem executado.
- **Runner TDD**: `bun test`, runner oficial do repositório.
- **E2E**: cobertura pela suíte `bun run validate` e revisão visual das capturas da visão Aparência nos temas Marinho e Petróleo (escuro e claro).
- **Verificação manual**: conferência visual da visão `/settings/appearance` em 390, 1366 e 1920 px (escuro e claro) e da TUI nos tamanhos de referência para validar percepção de destaque e legibilidade.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-003, AC-001 | AC-001 na seção 6 | caso `AC-001` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-001` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1 (`0 pass, 6 fail`): `mod.PALETTE_IDS` retornou `undefined` (`shared/palettes.ts` inexistente). | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail, 1123 expect()`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/service-api-parity-ops.test.ts shared/tests/parity.test.ts shared/tests/service-settings.test.ts shared/tests/service-api-openapi.test.ts shared/tests/service-api-openapi-explorer.test.ts shared/tests/core/config.test.ts` (`45 pass, 0 fail, 2301 expect()`). |
| US-001, FR-001, FR-002, NFR-003, AC-002 | AC-002 na seção 6 | caso `AC-002` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-002` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1: `definitionOf("tui.palette")` retornou `undefined` (`tui.palette` ausente em `SETTINGS_SCHEMA`). | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts` (`14 pass, 0 fail, 1150 expect()`). |
| US-001, FR-001, FR-002, NFR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-003` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1: `convertValue("tui.palette", "roxo")` não lançou erro (chave livre sem enum). | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts` (`14 pass, 0 fail, 1150 expect()`). |
| US-001, FR-003, NFR-002, NFR-003, AC-004 | AC-004 na seção 6 | caso `AC-004` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-004` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1: `GET /api/v1/settings` retornou `data.palette = undefined`. | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/parity.test.ts` (`9 pass, 0 fail, 1165 expect()`) e regressão do Lote A (`45 pass, 0 fail`). |
| US-001, FR-003, NFR-002, AC-005 | AC-005 na seção 6 | caso `AC-005` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-005` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1: `PATCH /api/v1/settings` respondeu 400 (`unknown_field` para `palette`). | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/service-settings.test.ts` (`13 pass, 0 fail, 1220 expect()`). |
| US-001, FR-003, NFR-002, AC-006 | AC-006 na seção 6 | caso `AC-006` em `shared/tests/palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-006` | Observado em 2026-12-09 (Lote A): `bun test shared/tests/palettes.test.ts` saiu com 1: `error.fields.palette` retornou `"unknown_field"` em vez de `"invalid_value"`. | Reexecutado em 2026-12-09: `bun test shared/tests/palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/service-settings.test.ts` (`13 pass, 0 fail, 1220 expect()`). |
| US-002, FR-004, NFR-001, NFR-002, AC-007 | AC-007 na seção 6 | caso `AC-007` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-007` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1 (`0 pass, 9 fail`): `@theme` declarava Petróleo (`#081313`) e `ConnectionBadge` usava `bg-ok`. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail, 2768 expect()`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail, 69050 expect()` em 37 arquivos) e `sloplint.mjs` (`0 FAIL, 6 WARN, 23 WAIVED`). |
| US-002, FR-004, NFR-001, AC-008 | AC-008 na seção 6 | caso `AC-008` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-008` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: `:root[data-theme="light"]` declarava Petróleo (`#F3F8F8`) e faltava `--color-accent-fill`. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx web/tests/api-explorer.test.tsx` (`16 pass, 0 fail, 2855 expect()`) e `bun test web/tests/` (`323 pass, 0 fail`). |
| US-002, FR-004, FR-005, NFR-002, AC-009 | AC-009 na seção 6 | caso `AC-009` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-009` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: bloco `:root[data-palette="petroleo"]` ausente. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx web/tests/settings.test.tsx` (`36 pass, 0 fail, 3750 expect()`). |
| US-002, FR-005, NFR-001, AC-010 | AC-010 na seção 6 | caso `AC-010` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-010` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: `--color-accent-fill` ausente na matriz WCAG 2.2 AA dos 22 conjuntos. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail, 2768 expect()`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail` em 37 arquivos). |
| US-002, FR-005, NFR-002, AC-011 | AC-011 na seção 6 | caso `AC-011` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-011` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: `web/src/features/settings/PalettePicker.tsx` inexistente. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `sloplint.mjs --scope app` (`0 FAIL, 6 WARN, 23 WAIVED`) e `bun test web/tests/` (`323 pass, 0 fail`). |
| US-002, FR-006, NFR-002, AC-012 | AC-012 na seção 6 | caso `AC-012` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-012` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: `role="radiogroup"` (`Tema de cores`) ausente em `/settings/appearance`. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail` em 37 arquivos). |
| US-002, FR-006, FR-007, NFR-002, AC-013 | AC-013 na seção 6 | caso `AC-013` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-013` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: visão `/settings/appearance` e `PalettePicker` ausentes. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail` em 37 arquivos). |
| US-002, FR-006, FR-007, NFR-002, AC-014 | AC-014 na seção 6 | caso `AC-014` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-014` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: seletor e reversão em erro de `PATCH /api/v1/settings` ausentes. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail` em 37 arquivos). |
| US-002, FR-007, NFR-001, AC-015 | AC-015 na seção 6 | caso `AC-015` em `web/tests/color-themes.test.tsx` com marcador `SPECSFY: SPEC-0055 AC-015` | Observado em 2026-12-09 (Lote B): `bun test web/tests/color-themes.test.tsx` saiu com 1: `viewsOf("settings")` sem `"/settings/appearance"`. | Reexecutado em 2026-12-09: `bun test web/tests/color-themes.test.tsx` saiu com 0 (`9 pass, 0 fail`). | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail` em 37 arquivos, incluindo `views.test.tsx`). |
| US-003, FR-008, NFR-001, AC-016 | AC-016 na seção 6 | caso `AC-016` em `shared/tests/tui-palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-016` | Observado em 2026-12-09 (Lote C): `bun test shared/tests/tui-palettes.test.ts` saiu com 1 (`0 pass, 6 fail`): `themeModule.themeFor` retornou `undefined`. | Reexecutado em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` saiu com 0 (`6 pass, 0 fail, 1607 expect()`). | Passou em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-features.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-mouse.test.ts shared/tests/tui-icons.test.ts` (`27 pass, 0 fail, 1650 expect()`). |
| US-003, FR-008, NFR-001, AC-017 | AC-017 na seção 6 | caso `AC-017` em `shared/tests/tui-palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-017` | Observado em 2026-12-09 (Lote C): `bun test shared/tests/tui-palettes.test.ts` saiu com 1: `themeModule.themeFor` indefinido (sem matriz AA truecolor nem preservação em `T`). | Reexecutado em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` saiu com 0 (`6 pass, 0 fail, 1607 expect()`). | Passou em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-matrix.test.ts` (`11 pass, 0 fail, 1585 expect()`). |
| US-003, FR-008, FR-009, NFR-003, AC-018 | AC-018 na seção 6 | caso `AC-018` em `shared/tests/tui-palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-018` | Observado em 2026-12-09 (Lote C): `bun test shared/tests/tui-palettes.test.ts` saiu com 1: `styleModule.paletteSwatch` indefinido e teclas `c`/`P` ausentes. | Reexecutado em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: suíte TUI (`27 pass, 0 fail, 1650 expect()` em 5 arquivos). |
| US-003, FR-009, NFR-003, AC-019 | AC-019 na seção 6 | caso `AC-019` em `shared/tests/tui-palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-019` | Observado em 2026-12-09 (Lote C): `bun test shared/tests/tui-palettes.test.ts` saiu com 1: `currentTheme().background` devolveu `#1a1b26` (Tokyo Night) após `PATCH` com `floresta`. | Reexecutado em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: suíte TUI (`27 pass, 0 fail, 1650 expect()` em 5 arquivos). |
| US-003, FR-009, NFR-002, AC-020 | AC-020 na seção 6 | caso `AC-020` em `shared/tests/tui-palettes.test.ts` com marcador `SPECSFY: SPEC-0055 AC-020` | Observado em 2026-12-09 (Lote C): `bun test shared/tests/tui-palettes.test.ts` saiu com 1: `Shift+P` no modo `terminal` não abriu o seletor nem exibiu orientação sobre `T`. | Reexecutado em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` saiu com 0 (`6 pass, 0 fail`). | Passou em 2026-12-09: suíte TUI (`27 pass, 0 fail, 1650 expect()` em 5 arquivos). |
| US-004, FR-010, NFR-003, AC-021 | AC-021 na seção 6 | caso `AC-021` em `shared/tests/color-themes-docs.test.ts` com marcador `SPECSFY: SPEC-0055 AC-021` | Observado em 2026-12-09 (Lote D): `bun test shared/tests/color-themes-docs.test.ts` saiu com 1 (`0 pass, 3 fail`): `tui.palette` e teclas `P`/`c` ausentes nas 14 combinações de manuais. | Reexecutado em 2026-12-09: `bun run docs:coverage` (`100.0%` nas 14 combinações) e `bun test shared/tests/color-themes-docs.test.ts` (`3 pass, 0 fail, 297 expect()`). | Passou em 2026-12-09: `bun test shared/tests/color-themes-docs.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/remote-docs.test.ts web/tests/palette.test.tsx` (`107 pass, 0 fail, 4895 expect()`). |
| US-004, FR-010, NFR-003, AC-022 | AC-022 na seção 6 | caso `AC-022` em `shared/tests/color-themes-docs.test.ts` com marcador `SPECSFY: SPEC-0055 AC-022` | Observado em 2026-12-09 (Lote D): `bun test shared/tests/color-themes-docs.test.ts` saiu com 1: `docs/user/04-a-tui.md` não continha `tui.palette`. | Reexecutado em 2026-12-09: `bun test shared/tests/color-themes-docs.test.ts` saiu com 0 (`3 pass, 0 fail`) e `markdownlint-cli2 docs/user/12-servico-web-api-e-mcp.md` (`0 issues`). | Passou em 2026-12-09: suíte de documentação (`107 pass, 0 fail, 4895 expect()`). |
| US-004, FR-010, NFR-003, AC-023 | AC-023 na seção 6 | caso `AC-023` em `shared/tests/color-themes-docs.test.ts` com marcador `SPECSFY: SPEC-0055 AC-023` | Observado em 2026-12-09 (Lote D): `bun test shared/tests/color-themes-docs.test.ts` saiu com 1: `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md` ainda sem Marinho padrão / `SPEC-0055`. | Reexecutado em 2026-12-09: `bun test shared/tests/color-themes-docs.test.ts web/tests/palette.test.tsx` (`21 pass, 0 fail, 1235 expect()`) e `designfy viewspec validate 0005 --json` (`valid: true, guide: "valid", errors: []`). | Passou em 2026-12-09: suíte de documentação (`107 pass, 0 fail, 4895 expect()`). |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 | Integração | `bun test shared/tests/palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts` (`6 pass, 0 fail, 1123 expect()`) e regressão do Lote A (`45 pass, 0 fail`). |
| US-002 | AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015 | Integração | `bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx` | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx web/tests/settings.test.tsx web/tests/api-explorer.test.tsx` (`25 pass, 0 fail`); revisão visual com 24 capturas em `/tmp/claude-1001/s/553913721093/scratchpad/aparencia/` (390/1366/1920 px, Marinho/Petróleo/Promovaweb/Tokyo Night, escuro/claro, 0 overflow, 0 defeitos). |
| US-003 | AC-016, AC-017, AC-018, AC-019, AC-020 | Integração | `bun test shared/tests/tui-palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts` (`6 pass, 0 fail, 1607 expect()`) e regressão TUI (`27 pass, 0 fail` em 5 arquivos). |
| US-004 | AC-021, AC-022, AC-023 | Integração | `bun run docs:coverage` e `bun test shared/tests/color-themes-docs.test.ts` | Passou em 2026-12-09: `bun run docs:coverage` (`100.0%` em 14/14), `bun test shared/tests/color-themes-docs.test.ts` (`3 pass, 0 fail, 297 expect()`) e `designfy viewspec validate 0005 --json` (`valid: true`). |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `bun test shared/tests/palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts` (`14 pass, 0 fail, 1150 expect()`). |
| FR-002 | AC-001, AC-002, AC-003 | Unidade | `bun test shared/tests/palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts` (`14 pass, 0 fail, 1150 expect()`). |
| FR-003 | AC-004, AC-005, AC-006 | Integração | `bun test shared/tests/palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/palettes.test.ts shared/tests/service-settings.test.ts` (`13 pass, 0 fail`) e `shared/tests/parity.test.ts` (`9 pass, 0 fail`). |
| FR-004 | AC-007, AC-008, AC-009 | Unidade | `bun test web/tests/color-themes.test.tsx` | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx web/tests/api-explorer.test.tsx` (`16 pass, 0 fail, 2855 expect()`). |
| FR-005 | AC-009, AC-010, AC-011 | Unidade | `bun test web/tests/color-themes.test.tsx` | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx` (`9 pass, 0 fail, 2768 expect()`) e `sloplint.mjs --scope app` (`0 FAIL, 6 WARN, 23 WAIVED`). |
| FR-006 | AC-012, AC-013, AC-014 | Integração | `bun test web/tests/color-themes.test.tsx` | Passou em 2026-12-09: `bun test web/tests/color-themes.test.tsx` (`9 pass, 0 fail`) e `bun test web/tests/` (`323 pass, 0 fail`). |
| FR-007 | AC-013, AC-014, AC-015 | Integração | `bun test web/tests/color-themes.test.tsx` | Passou em 2026-12-09: `bun test web/tests/` (`323 pass, 0 fail, 69050 expect()` em 37 arquivos). |
| FR-008 | AC-016, AC-017, AC-018 | Unidade | `bun test shared/tests/tui-palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-matrix.test.ts` (`11 pass, 0 fail, 1585 expect()`). |
| FR-009 | AC-018, AC-019, AC-020 | Integração | `bun test shared/tests/tui-palettes.test.ts` | Passou em 2026-12-09: `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-features.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-mouse.test.ts shared/tests/tui-icons.test.ts` (`27 pass, 0 fail, 1650 expect()`). |
| FR-010 | AC-021, AC-022, AC-023 | Integração | `bun run docs:coverage` e `bun test shared/tests/color-themes-docs.test.ts` | Passou em 2026-12-09: `bun run docs:coverage` (`100.0%` em 14/14), `bun test shared/tests/color-themes-docs.test.ts` (`3 pass, 0 fail`) e regressão de docs (`107 pass, 0 fail`). |
| NFR-001 | AC-007, AC-008, AC-010, AC-015, AC-016, AC-017 | Unidade | `bun test web/tests/color-themes.test.tsx shared/tests/tui-palettes.test.ts` | Passou em 2026-12-09: contraste WCAG 2.2 AA aprovado em 22 conjuntos web (`9 pass, 0 fail`) e 22 conjuntos TUI (`6 pass, 0 fail`). |
| NFR-002 | AC-003, AC-004, AC-005, AC-006, AC-007, AC-009, AC-011, AC-012, AC-013, AC-014, AC-020 | Integração | `bun test shared/tests/palettes.test.ts web/tests/color-themes.test.tsx shared/tests/tui-palettes.test.ts` | Passou em 2026-12-09: `palettes.test.ts` (`6 pass`), `color-themes.test.tsx` (`9 pass`), `tui-palettes.test.ts` (`6 pass`) e `sloplint.mjs` (`0 FAIL`). |
| NFR-003 | AC-001, AC-002, AC-004, AC-018, AC-019, AC-021, AC-022, AC-023 | Integração | `bun run docs:coverage` e `bun test shared/tests/palettes.test.ts shared/tests/tui-palettes.test.ts shared/tests/color-themes-docs.test.ts` | Passou em 2026-12-09: `shared/tests/docs-coverage.test.ts` (`20 pass, 0 fail`, 100% nas 14 combinações), `parity.test.ts` (`3 pass`), `palettes.test.ts` (`6 pass`), `tui-palettes.test.ts` (`6 pass`) e `color-themes-docs.test.ts` (`3 pass`). |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-09: `gate spec` sem erros nem avisos (US 4, FR 10, NFR 3, AC 23, DEC 6; cobertura mínima ≥ 3 AC por US/FR/NFR verificada); `gate findings` sem achados bloqueantes; ViewSpec `viewspec/0005-web-settings/VIEWSPEC.md` sem erros próprios (erros pré-existentes no guia raiz `VIEWSPEC.md` corrigidos no Lote D).
- **Comando**: `specsfy gate spec 55 --project .` e `specsfy gate findings 55 --project .`
- **Contagens**: US 4, FR 10, NFR 3, AC 23, DEC 6.
- **Achados**: nenhum achado bloqueante; observação registrada em DEC-004 sobre a calibração mínima de AA em `marinho.light.ok` (`#0E8A63` → `#0B7A57`), `rule-strong` e séries `chart-2`/`chart-3`.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-09 (`specsfy specs gate 55 plan Passed` e `specsfy gate tasks 55 --project .` sem erros nem avisos após a conclusão de `T001`–`T023` com RED observado nos 23 casos TDD; `gate interface` OK; transições `defined → planned → in-progress` concluídas pelo CLI).
- **Comando**: `specsfy specs gate 55 plan Passed --project .`, `specsfy gate tasks 55 --project .` e `specsfy gate interface 55 --project .`
- **Achados**: nenhum achado estrutural; os avisos de especialistas não instalados (`specsfy-specialist-ui-components` e `specsfy-specialist-interface`) seguem a convenção do repositório (seção 8).

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-09 (todos os 21 temas na configuração, API, web, TUI e documentação em 100%, revisão visual concluída em 24 capturas Playwright em `/tmp/claude-1001/s/553913721093/scratchpad/aparencia/` e `#r055` fechado em `viewspec/0005-web-settings/VIEWSPEC.md`).
- **Comando**: `specsfy specs gate 0055 delivery Passed --project .`
- **Achados**: `gate spec`, `gate tasks`, `gate trace --full-chain`, `gate acceptance` e `gate evidence` aprovados; revisão visual de `/settings/appearance` em 390, 1366 e 1920 px nos temas Marinho, Petróleo, Promovaweb e Tokyo Night (escuro e claro) sem overflow nem defeitos visuais.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

O trabalho está dividido em **quatro lotes com listas fechadas e estritamente disjuntas de arquivos** (conforme a subseção `Estrutura de arquivos` da seção 8):

- **Lote A (configuração e API)**: `shared/palettes.ts`, `shared/core/config/settings.ts`, `shared/service/auth/types.ts`, `shared/service/auth/routes-settings.ts`, `shared/service/api/routes/system.ts`, `shared/service/api/openapi.ts`, `shared/parity.ts`, `shared/tests/palettes.test.ts`.
- **Lote B (web)**: `web/src/styles/app.css`, `web/src/lib/theme.ts`, `web/src/lib/types.ts`, `web/src/lib/api.ts`, `web/src/app/modules.ts`, `web/src/app/state.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/shell/ConnectionBadge.tsx`, `web/src/features/dashboard/NextStepBanner.tsx`, `web/src/features/dashboard/ModuleBento.tsx`, `web/src/features/api/swagger-theme.css`, `web/src/features/settings/PalettePicker.tsx`, `web/src/features/settings/SettingsPage.tsx`, `web/src/i18n/web-messages.ts`, `web/tests/harness.tsx`, `web/tests/palette.test.tsx`, `web/tests/color-themes.test.tsx`.
- **Lote C (TUI)**: `shared/core/tui/theme.ts`, `shared/core/tui/screen.ts`, `shared/core/tui/keys.ts`, `shared/core/tui/index.ts`, `shared/tui/style.ts`, `shared/tui/service.ts`, `shared/tui/i18n.ts`, `shared/tests/tui-palettes.test.ts`.
- **Lote D (documentação)**: `remote/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `linux/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `server/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `omarchy/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `platforms/macos/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `platforms/windows/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `platforms/wsl/docs/{configuration.md,tui.md,en/configuration.md,en/tui.md}`, `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `shared/tests/color-themes-docs.test.ts`.

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-001 um caso `bun test` falhando sobre o catálogo dos onze temas em shared/tests/palettes.test.ts — Refs: AC-001, US-001, FR-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar os 11 IDs e o padrão `marinho`.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de catálogo e não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Revisar cobertura de ordem e integridade dos 11 temas e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","FR-002","NFR-003"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-002 um caso `bun test` falhando sobre a chave `tui.palette` em SETTINGS_SCHEMA e CLI em shared/tests/palettes.test.ts — Refs: AC-002, US-001, FR-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar `SETTINGS_SCHEMA` e `readPalette`/`writePalette`.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED pela ausência de `tui.palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de configuração e não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Conferir independência entre `tui.palette` e `tui.theme` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002","NFR-003"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-003 um caso `bun test` falhando sobre recusa de valor inválido e fallback para `marinho` em shared/tests/palettes.test.ts — Refs: AC-003, US-001, FR-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar o comportamento de `convertValue` e `readPalette`.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED pela ausência da validação.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de validação e não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Revisar casos de `settings.json` corrompido ou desconhecido e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-002","NFR-002"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-004 um caso `bun test` falhando sobre `GET /api/v1/settings`, `GET /api/v1/system`, OpenAPI e `shared/parity.ts` em shared/tests/palettes.test.ts — Refs: AC-004, US-001, FR-003, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar contratos de `/settings`, `/system`, OpenAPI e paridade.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED pela ausência de `palette` nas rotas e no OpenAPI.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de contrato HTTP e não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Conferir consistência entre schema zod de `/system` e `SETTINGS_VIEW` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-003","NFR-002","NFR-003"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-005 um caso `bun test` falhando sobre `PATCH /api/v1/settings` gravando `palette` e auditando `settings_changed` em shared/tests/palettes.test.ts — Refs: AC-005, US-001, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar a gravação em `settings.json` e o registro em `auth_events`.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED porque `PATCH /api/v1/settings` recusa o campo `palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de API e não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Conferir preservação de `apiEnabled`, `dockerEnabled` e `tui.theme` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-003","NFR-002"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Lote A: derivar do AC-006 um caso `bun test` falhando sobre recusas 400/401/403 em `PATCH /api/v1/settings` para `palette` em shared/tests/palettes.test.ts — Refs: AC-006, US-001, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar os códigos `invalid_value`, `invalid_type`, 401 e 403.
  - [x] **EXECUTE**: Escrever em `shared/tests/palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts` antes da implementação e observar RED pela ausência das validações de `palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de segurança e validação de API.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Conferir que nenhuma escrita ocorre em `settings.json` nas recusas e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-003","NFR-002"],"files":["shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-007 um caso `bun test` falhando sobre `@theme` em Marinho escuro e `ConnectionBadge` em acento em web/tests/color-themes.test.tsx — Refs: AC-007, US-002, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e os valores do Marinho escuro na seção 8.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED porque `@theme` ainda declara Petróleo e `ConnectionBadge` usa `bg-ok`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste unitário de tokens.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Conferir separação entre `ok` (`#3DD6A3`) e limão (`#C5F23A`) e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-004","NFR-001","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-008 um caso `bun test` falhando sobre Marinho claro (oliva `#4D7C0F` em texto/link e botão principal limão com texto marinho) em web/tests/color-themes.test.tsx — Refs: AC-008, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e conferir `--color-accent`, `--color-accent-fill` e `button.tsx`.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência de `--color-accent-fill` e dos tokens do Marinho claro.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de tokens e variante do botão.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Conferir contraste de `ok` no claro do Marinho e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-004","NFR-001"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-009 um caso `bun test` falhando sobre os blocos `:root[data-palette="<id>"]` e `:root[data-palette="<id>"][data-theme="light"]` dos onze temas e preservação do Petróleo em web/tests/color-themes.test.tsx — Refs: AC-009, US-002, FR-004, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e a tabela dos 11 temas na seção 8.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência dos blocos `data-palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste estrutural do CSS.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Conferir que todos os 10 temas além do Marinho têm bloco escuro e claro e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-004","FR-005","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-010 um caso `bun test` falhando medindo contraste WCAG 2.2 AA (≥ 4,5:1 texto, ≥ 3:1 controles/foco/gráficos) nos onze temas e dois modos da web em web/tests/color-themes.test.tsx — Refs: AC-010, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e a fórmula WCAG usada em `web/tests/palette.test.tsx`.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência dos 22 conjuntos de tokens.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste automatizado de contraste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Conferir que `side-ink`, `side-muted`, `accent-ink`/`accent-fill` e `*-soft` também entram na matriz e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005","NFR-001"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-011 um caso `bun test` falhando sobre ausência de cores literais fora dos blocos de token (Hallmark) em web/tests/color-themes.test.tsx — Refs: AC-011, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e a regra Floor 1 da Hallmark.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência de `PalettePicker.tsx` com amostras por `data-palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste estático de código.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Garantir que `style` inline com cor também seja recusado e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-005","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-012 um caso `bun test` falhando sobre independência entre `data-palette` e `data-theme` na web em web/tests/color-themes.test.tsx — Refs: AC-012, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e os contratos de `web/src/lib/theme.ts` e `web/src/app/state.tsx`.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência de `applyPalette` e `data-palette`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de comportamento de estado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Incluir o modo `system` com `matchMedia` no teste e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-006","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-013 um caso `bun test` falhando sobre seleção de tema em `/settings/appearance` gravando via `PATCH /api/v1/settings` em web/tests/color-themes.test.tsx — Refs: AC-013, US-002, FR-006, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e o ViewSpec `viewspec/0005-web-settings/VIEWSPEC.md`.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED porque `/settings/appearance` ainda não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de componente.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Confirmar anúncio em `role="status"` e atualização de `data-palette` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-006","FR-007","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-014 um caso `bun test` falhando sobre reversão de `data-palette` e alerta em erro de gravação em `/settings/appearance` em web/tests/color-themes.test.tsx — Refs: AC-014, US-002, FR-006, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e os estados de erro de `viewspec/0005-web-settings/VIEWSPEC.md`.
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência do seletor e do tratamento de erro.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de recuperação de erro.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Verificar foco/acessibilidade do `role="alert"` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-002","FR-006","FR-007","NFR-002"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Lote B: derivar do AC-015 um caso `bun test` falhando sobre submenu Aparência, redirecionamento `#aparencia` e acessibilidade do `radiogroup` em web/tests/color-themes.test.tsx — Refs: AC-015, US-002, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e a seção 10 (Menus, Acessibilidade e `viewspec/0005-web-settings/VIEWSPEC.md`).
  - [x] **EXECUTE**: Escrever em `web/tests/color-themes.test.tsx` o caso com marcador `SPECSFY: SPEC-0055 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` antes da implementação e observar RED pela ausência do item Aparência e do redirecionamento `#aparencia`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de navegação e acessibilidade.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Conferir operação por teclado (setas/Enter/Espaço) e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","FR-007","NFR-001"],"files":["web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":1,"expect":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-003] Lote C: derivar do AC-016 um caso `bun test` falhando sobre os onze temas truecolor em `shared/core/tui/theme.ts` e preservação do modo `terminal` em shared/tests/tui-palettes.test.ts — Refs: AC-016, US-003, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e os papéis de `Theme` em `shared/core/tui/theme.ts`.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` antes da implementação e observar RED porque `theme.ts` ainda usa Tokyo Night/Day fixos.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de tema da TUI.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Conferir que todos os 11 IDs produzem paletas distintas em `night` e `day` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-003","FR-008","NFR-001"],"files":["shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-003] Lote C: derivar do AC-017 um caso `bun test` falhando medindo contraste WCAG 2.2 AA nos onze temas da TUI e independência da tecla `T` em shared/tests/tui-palettes.test.ts — Refs: AC-017, US-003, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e verificar os pares de texto/borda desenhados pela TUI (incluindo `barBackground` no modo `day`).
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` antes da implementação e observar RED pela ausência dos temas truecolor calibrados e da preservação de `tui.palette` em `T`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste automatizado de contraste e atalho.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11.
  - [x] **IMPROVE**: Conferir também o par `fg(theme.background)` sobre `bg(theme.accent)` da marca no cabeçalho e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-003","FR-008","NFR-001"],"files":["shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-003] Lote C: derivar do AC-018 um caso `bun test` falhando sobre o seletor de temas na tela Serviço (`c`) e globalmente (`P`) com amostras truecolor em shared/tests/tui-palettes.test.ts — Refs: AC-018, US-003, FR-008, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e o padrão de testes em `shared/tests/tui-features.test.ts`.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` antes da implementação e observar RED porque `c` em Serviço e `P` global ainda não existem.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de interação na TUI.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11.
  - [x] **IMPROVE**: Testar em pt-BR e en e conferir `paletteSwatch` sem chaves brutas e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-003","FR-008","FR-009","NFR-003"],"files":["shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-003] Lote C: derivar do AC-019 um caso `bun test` falhando sobre sincronização bidirecional web ↔ TUI via `settings.json` em shared/tests/tui-palettes.test.ts — Refs: AC-019, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e o fluxo de `PATCH /api/v1/settings` + `currentTheme()` + `GET /api/v1/system`.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` antes da implementação e observar RED pela ausência da sincronização.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de integração via diretório temporário.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11.
  - [x] **IMPROVE**: Garantir limpeza do `HOME` temporário no `afterEach` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-003","FR-009","NFR-003"],"files":["shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Lote C: derivar do AC-020 um caso `bun test` falhando sobre modo `terminal` e `settings.json` somente leitura no seletor da TUI em shared/tests/tui-palettes.test.ts — Refs: AC-020, US-003, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e os casos-limite da seção 7.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-palettes.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` antes da implementação e observar RED pela ausência do seletor e da nota de modo `terminal`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de casos-limite.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11.
  - [x] **IMPROVE**: Restaurar permissões do arquivo temporário antes de removê-lo e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-003","FR-009","NFR-002"],"files":["shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts","exit":1,"expect":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-004] Lote D: derivar do AC-021 um caso `bun test` falhando sobre cobertura de `tui.palette` e teclas `P`/`c` nos manuais das sete edições em shared/tests/color-themes-docs.test.ts — Refs: AC-021, US-004, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e `shared/docs/coverage.ts`.
  - [x] **EXECUTE**: Escrever em `shared/tests/color-themes-docs.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/color-themes-docs.test.ts` antes da atualização dos manuais e observar RED porque `tui.palette` e as teclas ainda não constam nos manuais.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de documentação.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11.
  - [x] **IMPROVE**: Conferir os 14 pares (7 edições × 2 idiomas) e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-004","FR-010","NFR-003"],"files":["shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/color-themes-docs.test.ts","exit":1,"expect":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-004] Lote D: derivar do AC-022 um caso `bun test` falhando sobre os guias `docs/user/04-a-tui.md` e `docs/user/12-servico-web-api-e-mcp.md` em shared/tests/color-themes-docs.test.ts — Refs: AC-022, US-004, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e os capítulos 04 e 12 do guia do usuário.
  - [x] **EXECUTE**: Escrever em `shared/tests/color-themes-docs.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/color-themes-docs.test.ts` antes da atualização dos guias e observar RED porque os capítulos ainda descrevem apenas Petróleo e `tui.theme`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de conteúdo dos guias.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11.
  - [x] **IMPROVE**: Conferir que a independência entre paleta e modo está explicada e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-004","FR-010","NFR-003"],"files":["shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/color-themes-docs.test.ts","exit":1,"expect":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-004] Lote D: derivar do AC-023 um caso `bun test` falhando sobre `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e o carimbo Hallmark da spec 0055 em shared/tests/color-themes-docs.test.ts — Refs: AC-023, US-004, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e conferir `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `web/src/styles/app.css`.
  - [x] **EXECUTE**: Escrever em `shared/tests/color-themes-docs.test.ts` o caso com marcador `SPECSFY: SPEC-0055 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/color-themes-docs.test.ts` antes da atualização dos documentos e observar RED porque ainda não citam Marinho padrão nem `SPEC-0055`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste de documentação de design system.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11.
  - [x] **IMPROVE**: Conferir compatibilidade com a asserção de `#5AE5CE` da spec 0047 (Petróleo preservado) e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-004","FR-010","NFR-003"],"files":["shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/color-themes-docs.test.ts","exit":1,"expect":1}]} -->

#### Fase 2 — Lote A: Configuração e API (US-001, P1)

**Objetivo**: Definir o catálogo canônico dos onze temas, a chave `tui.palette` na configuração da máquina, a leitura e gravação autenticada na API do serviço, o OpenAPI e a tabela de paridade.
**Teste independente**: `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts shared/tests/parity.test.ts` com saída 0.

- [x] T024 [CODE] [US-001] Lote A: criar o catálogo canônico dos onze temas (`shared/palettes.ts`) e registrar a chave `tui.palette` (enum, padrão `marinho`, 11 valores) em `shared/core/config/settings.ts` — Refs: AC-001, AC-002, AC-003, US-001, FR-001, FR-002, NFR-002, NFR-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar o RED de T001–T003, os valores da tabela normativa da seção 8 (incluindo DEC-004) e a lista fechada de arquivos do Lote A; `specsfy-documentator` não roda aqui porque `docs/` é mantido pela skill `setupvibe-docs` no Lote D.
  - [x] **EXECUTE**: Criar `shared/palettes.ts` (`PALETTE_IDS`, `DEFAULT_PALETTE`, `PALETTES`, `isPaletteId`, `resolvePaletteId`, `readPalette`, `writePalette`) e adicionar `tui.palette` em `SETTINGS_SCHEMA` de `shared/core/config/settings.ts`, esclarecendo na descrição de `tui.theme` que ele controla o modo independente da paleta.
  - [x] **VERIFY**: Executar `bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts` e confirmar GREEN para AC-001, AC-002 e AC-003.
  - [x] **VISUAL**: Não aplicável: tarefa de dados e esquema de configuração sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comando nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Revisar se `readPalette` lida com `settings.json` inválido sem lançar exceção e registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","US-001","FR-001","FR-002","NFR-002","NFR-003"],"files":["shared/palettes.ts","shared/core/config/settings.ts","shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts shared/tests/core/config.test.ts","exit":0}]} -->

- [x] T025 [CODE] [US-001] Lote A: expor e validar `palette` em `shared/service/auth/types.ts`, `shared/service/auth/routes-settings.ts` (`GET`/`PATCH /api/v1/settings` com `auth: "session"` e auditoria `settings_changed`) e `shared/service/api/routes/system.ts` (`GET /api/v1/system`) — Refs: AC-004, AC-005, AC-006, US-001, FR-003, NFR-002, NFR-003 — Depends: T004, T005, T006, T024
  - [x] **PREP**: Confirmar o RED de T004–T006, o GREEN de T024 e o contrato da seção 10 (sem expor dados da máquina antes do login).
  - [x] **EXECUTE**: Atualizar `SettingsView` e `FieldCode` (`invalid_value`) em `shared/service/auth/types.ts`; ler `palette` em `settingsView()` e validar/gravar `palette` com auditoria `settings_changed` em `PATCH /api/v1/settings` de `shared/service/auth/routes-settings.ts`; incluir `palette` em `tuiPreferences()` e `systemSchema` de `shared/service/api/routes/system.ts`.
  - [x] **VERIFY**: Executar `bun test shared/tests/palettes.test.ts` e os testes existentes de rotas de autenticação/serviço com saída 0.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de rotas HTTP e tipos do serviço sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comando nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir que falhas 400/401/403 não gravam `settings.json` nem `auth_events` indevidamente e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-004","AC-005","AC-006","US-001","FR-003","NFR-002","NFR-003"],"files":["shared/service/auth/types.ts","shared/service/auth/routes-settings.ts","shared/service/api/routes/system.ts","shared/tests/palettes.test.ts","shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts shared/tests/service-settings.test.ts","exit":0}]} -->

- [x] T026 [CODE] [US-001] Lote A: atualizar o documento OpenAPI em `shared/service/api/openapi.ts` e a tabela de paridade em `shared/parity.ts` — Refs: AC-004, AC-005, AC-006, US-001, FR-003, NFR-003 — Depends: T004, T005, T006, T025
  - [x] **PREP**: Confirmar T025 verde e ler `SETTINGS_VIEW` e `SERVICE_ROUTES` em `shared/service/api/openapi.ts` e `ROWS` em `shared/parity.ts`.
  - [x] **EXECUTE**: Declarar `palette` (enum dos onze temas) em `SETTINGS_VIEW` e no `requestBody` de `PATCH /api/v1/settings` em `shared/service/api/openapi.ts`, e atualizar as entradas `preferences` e `service` em `shared/parity.ts` com a escolha de tema de cores.
  - [x] **VERIFY**: Executar `bun test shared/tests/palettes.test.ts shared/tests/parity.test.ts` e os testes de validação OpenAPI com saída 0.
  - [x] **VISUAL**: Não aplicável: tarefa de contrato OpenAPI e tabela de dados de paridade sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comando nas seções 11–13 e no bloco `specsfy:evidence`; `PROJECT.md` sem impacto material (nenhuma capacidade nova fora de preferências/aparência).
  - [x] **IMPROVE**: Conferir que a validação `@apidevtools/swagger-parser` segue verde e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-004","AC-005","AC-006","US-001","FR-003","NFR-003"],"files":["shared/service/api/openapi.ts","shared/parity.ts","shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts shared/tests/parity.test.ts","exit":0}]} -->

**Checkpoint (Lote A)**: `bun test shared/tests/palettes.test.ts shared/tests/parity.test.ts` verde com `tui.palette` lida/gravada via CLI e API.

#### Fase de interface

**Lote B (Web, US-002, P1)** — **Objetivo**: Entregar os onze temas por tokens e a visão Aparência (`/settings/appearance`) na web em arquivos estritamente disjuntos dos demais lotes (o registro final de `PalettePicker`, `Button`, `ConnectionBadge` e `SettingsPage` em `INTERFACE.md` fica isolado no Lote D, tarefa `T033`, para manter as listas de arquivos disjuntas).
**Teste independente**: `bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx web/tests/settings.test.tsx`.

- [x] T027 [P] [CODE] [US-002] Lote B (Web): aplicar Marinho escuro em `@theme`, Marinho claro em `:root[data-theme="light"]`, `--color-accent-fill` e os vinte blocos `:root[data-palette="<id>"]` / `[data-theme="light"]` em `web/src/styles/app.css` e `web/src/features/api/swagger-theme.css`, atualizando `web/src/components/ui/button.tsx`, `web/src/components/shell/ConnectionBadge.tsx`, `web/src/features/dashboard/NextStepBanner.tsx` e `web/src/features/dashboard/ModuleBento.tsx` — Refs: AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-004, FR-005, NFR-001, NFR-002 — Depends: T007, T008, T009, T010, T011
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED de T007–T011, ler a tabela normativa dos 11 temas na seção 8, o ViewSpec `viewspec/0005-web-settings/VIEWSPEC.md` (itens `#c055`, `#t055`) e as regras das skills `designfy-design-system` e `designfy-components`; `specsfy-documentator` não roda aqui porque `docs/` é mantido no Lote D.
  - [x] **EXECUTE**: Reescrever `@theme` com Marinho escuro e `:root[data-theme="light"]` com Marinho claro (`--color-accent: #4D7C0F`, `--color-accent-fill: #C5F23A`, `--color-accent-ink: #0B1424`, `--color-ok: #0B7A57`); declarar `:root[data-palette="<id>"]` e `:root[data-palette="<id>"][data-theme="light"]` para os outros 10 temas (calibrando `rule-strong`, `chart-2`/`chart-3`, `well`, `ink-2`, `*-soft`, `*-line` para AA); adicionar carimbo Hallmark da spec 0055 no topo de `app.css`; trocar botão primário (`button.tsx`, `swagger-theme.css`) e ícones preenchidos (`NextStepBanner.tsx`, `ModuleBento.tsx`) para `accent-fill`/`accent-ink`; trocar `live-dot` de `ConnectionBadge.tsx` para `bg-accent text-accent`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` (AC-007 a AC-011 verdes) e `bun test web/tests/api-explorer.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia, contraste, foco, botão principal (limão no escuro e no claro com texto marinho), textos oliva no claro, item ativo da barra lateral e indicador "Ao vivo" nos viewports 390, 1366 e 1920 px nos temas Marinho, Petróleo, Promovaweb e Tokyo Night (escuro e claro), seguindo `designfy-review` — concluído via Playwright sobre `web/dev/preview.ts` (porta 7921), 24 capturas em `/tmp/claude-1001/s/553913721093/scratchpad/aparencia/`, 0 overflow, 0 defeitos.
  - [x] **EVIDENCE**: Registrar GREEN, comando e arquivos alterados nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir `sloplint` Hallmark (0 cores literais fora dos blocos de token) e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-004","FR-005","NFR-001","NFR-002"],"files":["web/src/styles/app.css","web/src/features/api/swagger-theme.css","web/src/features/api/swagger.ts","web/src/components/ui/button.tsx","web/src/components/shell/ConnectionBadge.tsx","web/src/features/dashboard/NextStepBanner.tsx","web/src/features/dashboard/ModuleBento.tsx","web/tests/color-themes.test.tsx","web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx web/tests/api-explorer.test.tsx","exit":0}]} -->

- [x] T028 [CODE] [US-002] Lote B (Web): implementar gestão independente de `data-palette` e `data-theme` em `web/src/lib/theme.ts`, atualizar `web/src/lib/types.ts`, `web/src/lib/api.ts`, `web/src/app/state.tsx`, `web/src/app/modules.ts` (visão `appearance`) e `web/src/i18n/web-messages.ts` — Refs: AC-012, AC-013, AC-014, AC-015, US-002, FR-006, FR-007, NFR-002 — Depends: T012, T013, T014, T015, T027
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar T027 verde, o RED de T012–T015 e o contrato de `viewspec/0005-web-settings/VIEWSPEC.md` (`#a055`) com as skills `designfy-systems` e `designfy-accessibility`.
  - [x] **EXECUTE**: Adicionar `PALETTE_IDS`, `DEFAULT_PALETTE`, `PaletteId`, `PALETTE_KEY`, `isPaletteId`, `initialPalette` e `applyPalette` em `web/src/lib/theme.ts` sem alterar `applyTheme`/`data-theme`; adicionar `palette` em `SettingsView` e `SystemInfo.tui` (`types.ts`) e em `api.patchSettings` (`api.ts`); expor `palette` e `setPalette` em `AppProvider` (`state.tsx`) sincronizando de `GET /api/v1/system` na carga, reconexão e ciclo de 120 s; adicionar `["appearance", "view.settings.appearance"]` em `VIEWS.settings` (`modules.ts`); adicionar textos pt-BR e en dos onze temas e da visão Aparência em `web-messages.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/color-themes.test.tsx` (AC-012 verde) e `bun run typecheck` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do item "Aparência" sob Configurações na barra lateral (`AppSidebar`) e em `ViewTabs` nos viewports 390, 1366 e 1920 px (alinhamento e foco) — concluído via Playwright sobre `web/dev/preview.ts` (porta 7921), 24 capturas em `/tmp/claude-1001/s/553913721093/scratchpad/aparencia/`, item Aparência alinhado na sidebar (1366/1920) e em `ViewTabs` (390), 0 overflow.
  - [x] **EVIDENCE**: Registrar GREEN, comando e arquivos alterados nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Confirmar que `localStorage` bloqueado não impede o carregamento da paleta vinda do serviço e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-012","AC-013","AC-014","AC-015","US-002","FR-006","FR-007","NFR-002"],"files":["web/src/lib/theme.ts","web/src/lib/types.ts","web/src/lib/api.ts","web/src/app/state.tsx","web/src/app/modules.ts","web/src/i18n/web-messages.ts","web/tests/color-themes.test.tsx"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx","exit":0}]} -->

- [x] T029 [CODE] [US-002] Lote B (Web): implementar a visão Aparência (`/settings/appearance`, operação editar do Contrato CRUD) com formulário `PalettePicker` (`role="radiogroup"` dos onze temas só por tokens) em `web/src/features/settings/PalettePicker.tsx` e `web/src/features/settings/SettingsPage.tsx`, e atualizar `web/tests/harness.tsx` e `web/tests/palette.test.tsx` — Refs: AC-012, AC-013, AC-014, AC-015, US-002, FR-006, FR-007, NFR-001, NFR-002 — Depends: T012, T013, T014, T015, T028
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar T028 verde, ler `viewspec/0005-web-settings/VIEWSPEC.md` (itens `#c055`, `#t055`, `#a055`, `#r055`) e aplicar as skills `designfy-components`, `designfy-systems`, `designfy-responsive`, `designfy-accessibility` e `designfy-review`.
  - [x] **EXECUTE**: Criar `web/src/features/settings/PalettePicker.tsx` (formulário de edição com `role="radiogroup"`, onze botões `role="radio"`, amostras de quatro faixas desenhadas apenas por tokens sob `data-palette="<id>"` sem cores literais nem `style` inline, selo "Padrão" no Marinho, marcador "Ativo" por ícone e texto, gravação via `api.patchSettings({ palette })`, confirmação em `role="status"` e reversão + `role="alert"` em erro); integrar visão `appearance` e redirecionamento `/settings#aparencia` → `/settings/appearance` em `SettingsPage.tsx`; atualizar `web/tests/harness.tsx` (suporte a `palette` no mundo falso) e `web/tests/palette.test.tsx` (Marinho em `@theme` e Petróleo em `:root[data-palette="petroleo"]`).
  - [x] **VERIFY**: Rodar `bun test web/tests` completo com saída 0 (todos os casos AC-007 a AC-015 e suíte legada verdes).
  - [x] **VISUAL**: Conferir `PageHeader` reutilizado, grade fluida de 1/2/3/4 colunas sem rolagem horizontal, bordas, espaçamentos, margens, padding e tipografia, alvos ≥ 44 px, foco visível e amostras dos vinte e um temas em 390, 1366 e 1920 px nos modos escuro e claro; atualizar checkboxes `#c055`–`#r055` em `viewspec/0005-web-settings/VIEWSPEC.md` — concluído via Playwright sobre `web/dev/preview.ts` (porta 7921), 24 capturas (1 col em 390, 3 cols em 1366, 4 cols em 1920, altura mínima 114–132 px, 0 overflow, `#r055` fechado).
  - [x] **EVIDENCE**: Registrar GREEN, método/viewports da revisão visual, comando e arquivos alterados nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir se a troca de tema funciona em teclado sem saltar foco e registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-012","AC-013","AC-014","AC-015","US-002","FR-006","FR-007","NFR-001","NFR-002"],"files":["web/src/features/settings/PalettePicker.tsx","web/src/features/settings/SettingsPage.tsx","web/tests/harness.tsx","web/tests/palette.test.tsx","web/tests/color-themes.test.tsx","web/tests/setup.test.tsx","web/tests/views.test.tsx","web/tests/redesign-routes.json"],"commands":[{"run":"bun test web/tests/","exit":0}]} -->

**Checkpoint (Lote B)**: Web (`/settings/appearance` + 11 temas AA + zero cores literais) verde de forma independente; componentes prontos para o registro em `INTERFACE.md` no Lote D (`T033`).

#### Fase 3 — Lote C: TUI (US-003, P1)

**Objetivo**: Entregar os onze temas em truecolor na TUI com seletor na tela Serviço (`c`) e global (`P`) e sincronização bidirecional via `settings.json`, em paralelo com o Lote B sobre arquivos disjuntos.
**Teste independente**: `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-features.test.ts shared/tests/tui-matrix.test.ts`.

- [x] T030 [P] [CODE] [US-003] Lote C (TUI): implementar os onze temas em truecolor (`themeFor`, `currentTheme` com Marinho padrão, `barBackground` acessível no modo `day` e modo `terminal` ANSI preservado) em `shared/core/tui/theme.ts` e o auxiliar `paletteSwatch` em `shared/tui/style.ts` — Refs: AC-016, AC-017, AC-018, US-003, FR-008, NFR-001 — Depends: T016, T017, T018, T024
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED de T016–T018, o GREEN de T024 (`shared/palettes.ts`) e `/home/luizeof/hub/TUI.md` (seção Tema e cor).
  - [x] **EXECUTE**: Refatorar `shared/core/tui/theme.ts` para construir os temas `night` e `day` em truecolor a partir de `PALETTES[palette]` de `shared/palettes.ts` (com `barBackground` claro em `day` para contraste ≥ 4,5:1 com `textDim`, `accent` e `barText`, `terminal` em ANSI preservado, `currentTheme()` lendo `tui.theme` e `tui.palette` com padrão `marinho`, e `themes` padrão em Marinho); adicionar `paletteSwatch(paletteId, mode)` em `shared/tui/style.ts` retornando `TextChunk[]` em truecolor.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts` (AC-016 e AC-017 de contraste verdes) e `bun test shared/tests/tui-matrix.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros de teste de 80×24, 100×30, 130×40 e 200×60 para que cabeçalho, painéis, bordas ativas e barra de teclas mantenham hierarquia e legibilidade em Marinho e Petróleo (`night`, `day` e `terminal`).
  - [x] **EVIDENCE**: Registrar GREEN, comando e arquivos alterados nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir se `tint()` em `shared/tui/style.ts` mantém compatibilidade com `RGBA` no modo `terminal` e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-016","AC-017","AC-018","US-003","FR-008","NFR-001"],"files":["shared/core/tui/theme.ts","shared/tui/style.ts","shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

- [x] T031 [CODE] [US-003] Lote C (TUI): implementar seletor dos onze temas na tela Serviço (`shared/tui/service.ts`, tecla `c`) e globalmente (`shared/core/tui/index.ts`, `shared/core/tui/screen.ts`, `shared/core/tui/keys.ts`, tecla `P`), preservar `tui.palette` na tecla `T` e adicionar textos pt-BR/en em `shared/tui/i18n.ts` — Refs: AC-017, AC-018, AC-019, AC-020, US-003, FR-008, FR-009, NFR-002, NFR-003 — Depends: T017, T018, T019, T020, T030
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar T030 verde, o RED de T017–T020 e a lista fechada de arquivos do Lote C.
  - [x] **EXECUTE**: Adicionar `openPalettePicker?: () => void` em `shared/core/tui/screen.ts`; adicionar `{ key: "P", action: tr("global.palette"), press: "P" }` em `shared/core/tui/keys.ts`; implementar `openPalettePicker()` em `shared/core/tui/index.ts` (painel flutuante com os 11 temas, amostras `paletteSwatch`, `↑`/`↓`/`j`/`k`/mouse/`Enter`/`Esc`, gravação via `writePalette` sem alterar `tui.theme`, nota no modo `terminal`, tratamento de erro em arquivo somente leitura, tecla `Shift+P` e entrada na ajuda `?`, e `switchTheme()` preservando `tui.palette` ao pressionar `T`); exibir o tema de cores ativo e tecla `c` em `shared/tui/service.ts`; adicionar todas as chaves pt-BR e en em `shared/tui/i18n.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-features.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-mouse.test.ts shared/tests/tui-icons.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do painel do seletor de temas e da tela Serviço nos quatro tamanhos de referência (80×24 a 200×60), em português (`night`) e inglês (`day`), sem corte, sobreposição nem chave de texto crua.
  - [x] **EVIDENCE**: Registrar GREEN, comando e arquivos alterados nas seções 11–13 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir se todas as teclas cabem na barra inferior com `fitKeys` em 80 colunas e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-017","AC-018","AC-019","AC-020","US-003","FR-008","FR-009","NFR-002","NFR-003"],"files":["shared/core/tui/screen.ts","shared/core/tui/keys.ts","shared/core/tui/index.ts","shared/tui/service.ts","shared/tui/i18n.ts","shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts shared/tests/tui-features.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-mouse.test.ts shared/tests/tui-icons.test.ts","exit":0}]} -->

**Checkpoint (Lote C)**: TUI (11 temas truecolor + `c`/`P` + sincronização bidirecional) verde de forma independente.

#### Fase 4 — Lote D: Documentação (US-004, P2)

**Objetivo**: Atualizar todos os manuais das sete edições (pt-BR e en), os guias do usuário e os documentos de design system para refletir `tui.palette`, os onze temas, Marinho padrão e as teclas `P`/`c`, atingindo `bun run docs:coverage` em 100%.
**Teste independente**: `bun run docs:coverage` e `bun test shared/tests/color-themes-docs.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-reference.test.ts` com saída 0.

- [x] T032 [DOC] [US-004] Lote D (Documentação): atualizar `configuration.md` e `tui.md` (pt-BR e en) das sete edições e os guias `docs/user/04-a-tui.md` e `docs/user/12-servico-web-api-e-mcp.md` pela skill `setupvibe-docs`, atingindo `bun run docs:coverage` em 100% — Refs: AC-021, AC-022, US-004, FR-010, NFR-003 — Depends: T021, T022, T026, T029, T031
  - [x] **PREP**: Ler a skill `setupvibe-docs` e confirmar o RED de T021–T022 e o GREEN dos Lotes A, B e C.
  - [x] **EXECUTE**: Documentar `tui.palette` (`enum`, padrão `marinho`, 11 valores) nos 14 arquivos `configuration.md` (`remote`, `linux`, `server`, `omarchy`, `platforms/macos`, `platforms/windows`, `platforms/wsl`, pt-BR e en); documentar os 11 temas truecolor, a tecla global `P` nos 14 arquivos `tui.md` e a tecla `c` do módulo Serviço nas 4 edições com serviço; atualizar `docs/user/04-a-tui.md` e `docs/user/12-servico-web-api-e-mcp.md` (visão `/settings/appearance` e campo `palette` em `/api/v1/settings`).
  - [x] **VERIFY**: Executar `bun run docs:coverage` (100% nas 14 combinações) e `bun test shared/tests/color-themes-docs.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-reference.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: tarefa de documentação Markdown sem alteração em componentes renderizados.
  - [x] **EVIDENCE**: Registrar saída de `bun run docs:coverage` e arquivos alterados nas seções 11–13.
  - [x] **IMPROVE**: Conferir conformidade Markdown (`MARKDOWN.md`) nos arquivos editados e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-021","AC-022","US-004","FR-010","NFR-003"],"files":["remote/docs/configuration.md","remote/docs/tui.md","linux/docs/configuration.md","linux/docs/tui.md","server/docs/configuration.md","server/docs/tui.md","omarchy/docs/configuration.md","omarchy/docs/tui.md","platforms/macos/docs/configuration.md","platforms/macos/docs/tui.md","platforms/windows/docs/configuration.md","platforms/windows/docs/tui.md","platforms/wsl/docs/configuration.md","platforms/wsl/docs/tui.md","docs/user/04-a-tui.md","docs/user/12-servico-web-api-e-mcp.md","shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/color-themes-docs.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-reference.test.ts","exit":0}]} -->

- [x] T033 [DOC] [US-004] Lote D (Documentação): atualizar `DESIGNSYSTEM.MD`, `INTERFACE.md` (registrando `PalettePicker`, `--color-accent-fill` e `ConnectionBadge`) e `VIEWSPEC.md` (regra dos onze temas com Marinho padrão e correção das linhas de `Aprendizados`) — Refs: AC-023, US-004, FR-010, NFR-003 — Depends: T023, T029, T032
  - [x] **PREP**: Confirmar T029 e T032 verdes e ler `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md`.
  - [x] **EXECUTE**: Atualizar `DESIGNSYSTEM.MD` com a versão dos onze temas (Marinho padrão `#C5F23A` / `#0B1424`, Petróleo `#5AE5CE` preservado, tabela de contraste e exceção datada de 2026-12-09); registrar `PalettePicker` (finalidade, arquivo, API, estados, acessibilidade, consumidores e reuso) e as atualizações de `Button`, `ConnectionBadge` e `SettingsPage` em `INTERFACE.md`; atualizar `VIEWSPEC.md` com os onze temas e corrigir as linhas de `## Aprendizados` apontadas por `designfy viewspec validate 0005`.
  - [x] **VERIFY**: Executar `bun test shared/tests/color-themes-docs.test.ts web/tests/palette.test.tsx` e `designfy viewspec validate 0005 --json` (guia e viewspec válidos sem erros).
  - [x] **VISUAL**: Não aplicável: tarefa de atualização de documentos de design system sem alteração em componentes renderizados.
  - [x] **EVIDENCE**: Registrar resultado de `designfy viewspec validate 0005` e arquivos alterados nas seções 11–13.
  - [x] **IMPROVE**: Confirmar preservação da referência a `#5AE5CE` (Petróleo) para manter compatibilidade com os testes existentes e registrar aprendizado ou ausência justificada.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-023","US-004","FR-010","NFR-003"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/color-themes-docs.test.ts web/tests/palette.test.tsx","exit":0},{"run":"designfy viewspec validate 0005 --json","exit":0}]} -->

#### Fase 5 — Ampliação para 21 temas e renomeação exibida de `marca` → SetupVibe (DEC-007)

**Objetivo**: Acrescentar os 10 novos temas de `temas-novos.json` (`promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`), renomear o nome exibido de `marca` para **SetupVibe** (mantendo id `marca`) e garantir rolagem do seletor da TUI nos tamanhos de referência.
**Teste independente**: `bun test shared/tests/palettes.test.ts shared/tests/tui-palettes.test.ts shared/tests/service-api-parity-ops.test.ts shared/tests/tui-matrix.test.ts`.

- [x] T035 [TEST] [TDD] [US-001] Atualizar os testes RED para exigir os 21 temas na ordem oficial, contraste WCAG 2.2 AA nos 42 pares, nome exibido `SetupVibe` para `marca`, rolagem do seletor da TUI em 80×24 e documentação com 21 temas em `shared/tests/palettes.test.ts`, `shared/tests/tui-palettes.test.ts` e `shared/tests/color-themes-docs.test.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-016, AC-017, AC-018, AC-021, AC-022, AC-023, US-001, US-003, US-004, FR-001, FR-002, FR-008, FR-009, FR-010, NFR-001 — Depends: T024, T031, T032
  - [x] **PREP**: Ler `temas-novos.json`, `contraste.txt`, `AC-001`–`AC-023` atualizados e os três arquivos de teste.
  - [x] **EXECUTE**: Atualizar `EXPECTED_IDS` para 21 IDs, checar `PALETTES.marca.name` = `"SetupVibe"` (pt-BR e en) em `palettes.test.ts`; testar rolagem do seletor de 21 temas em 80×24 e seleção de tema no fim da lista (`linho`) em `tui-palettes.test.ts`; exigir 21 temas e `SetupVibe` nos manuais em `color-themes-docs.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts shared/tests/tui-palettes.test.ts shared/tests/color-themes-docs.test.ts` antes da implementação e observar RED (`6 pass, 9 fail`).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de testes automatizados.
  - [x] **EVIDENCE**: Registrar RED observado na seção 11 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Conferir cobertura dos novos IDs e do nome exibido `SetupVibe`.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-001","AC-002","AC-003","AC-004","AC-016","AC-017","AC-018","AC-021","AC-022","AC-023","US-001","US-003","US-004","FR-001","FR-002","FR-008","FR-009","FR-010","NFR-001"],"files":["shared/tests/palettes.test.ts","shared/tests/tui-palettes.test.ts","shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts shared/tests/tui-palettes.test.ts shared/tests/color-themes-docs.test.ts","exit":1,"expect":1}]} -->

- [x] T036 [CODE] [US-001] Expandir `shared/palettes.ts` para os 21 temas com os valores exatos de `temas-novos.json`, renomear o nome exibido de `marca` para `SetupVibe` (pt-BR e en) e atualizar o enum `tui.palette` em `shared/core/config/settings.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, US-001, FR-001, FR-002, FR-003, NFR-001 — Depends: T035
  - [x] **PREP**: Confirmar RED de `T035` e conferir todos os hex de `temas-novos.json` sem alteração.
  - [x] **EXECUTE**: Adicionar os 10 temas na ordem do JSON em `PALETTE_IDS` e `PALETTES`, alterar `PALETTES.marca.name` para `{ "pt-BR": "SetupVibe", en: "SetupVibe" }`, e atualizar `values` de `tui.palette` em `SETTINGS_SCHEMA` (`shared/core/config/settings.ts`).
  - [x] **VERIFY**: Rodar `bun test shared/tests/palettes.test.ts shared/tests/service-api-parity-ops.test.ts shared/tests/parity.test.ts shared/tests/core/config.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: catálogo de dados e schema de configuração sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos na seção 11 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Confirmar que OpenAPI e rotas de serviço herdam automaticamente os 21 IDs de `PALETTE_IDS`.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","US-001","FR-001","FR-002","FR-003","NFR-001"],"files":["shared/palettes.ts","shared/core/config/settings.ts","shared/tests/palettes.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T037 [CODE] [US-003] Adaptar o seletor de temas da TUI (`shared/core/tui/index.ts`), `shared/core/tui/theme.ts` e `shared/tui/i18n.ts` para os 21 temas com janela rolável nos tamanhos de referência (80×24 a 200×60) e amostras truecolor — Refs: AC-016, AC-017, AC-018, AC-019, AC-020, US-003, FR-008, FR-009, NFR-001 — Depends: T035, T036
  - [x] **PREP**: Confirmar `T036` verde, revisar `TUI.md` e verificar altura útil em 80×24 (inclusive em modo `terminal`).
  - [x] **EXECUTE**: Implementar janela rolável (`paletteScroll`) em `showPalettePicker` de `shared/core/tui/index.ts` com contador/setas de rolagem, mantendo cabeçalho e barra de teclas intactos; atualizar comentário em `shared/core/tui/theme.ts` (todos os 42 pares já passam AA sem alteração de cálculo); atualizar `help.palette` (21 paletas) em `shared/tui/i18n.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-palettes.test.ts shared/tests/tui-matrix.test.ts` com saída 0 e `bunx tsc --noEmit` (0 erros fora do `assets.gen.ts` pré-existente).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do seletor rolável em 80×24, 100×30, 130×40 e 200×60 (`night`, `day`, `terminal`), garantindo cabeçalho, barra inferior, contraste ≥ 2:1, rolagem até `Linho`/`Linen` e retorno ao topo sem corte nem sobreposição.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos na seção 11 e no bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Verificar navegação por mouse (clique e roda) com janela rolada.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-016","AC-017","AC-018","AC-019","AC-020","US-003","FR-008","FR-009","NFR-001"],"files":["shared/core/tui/index.ts","shared/core/tui/theme.ts","shared/tui/i18n.ts","shared/tests/tui-palettes.test.ts"],"commands":[{"run":"bun test shared/tests/tui-palettes.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

- [x] T038 [P] [CODE] [US-002] Web: adicionar os 10 novos temas em `web/src/styles/app.css`, `web/src/lib/theme.ts`, `web/src/i18n/web-messages.ts` e `PalettePicker.tsx` (renomeando `marca` para `SetupVibe`), com testes em `web/tests/color-themes.test.tsx` — Refs: AC-009, AC-010, AC-013, AC-015, US-002, FR-005, FR-007, NFR-001 — Depends: T036
  - [x] **PREP**: Lido `shared/palettes.ts` (21 temas), `web/src/styles/app.css`, `web/src/lib/theme.ts`, `web/src/i18n/web-messages.ts`, `PalettePicker.tsx`, `INTERFACE.md`, `DESIGNSYSTEM.MD`, `VIEWSPEC.md` e `viewspec/0005-web-settings/VIEWSPEC.md`.
  - [x] **EXECUTE**: Adicionados os 10 novos temas (`promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho`) em `:root` e blocos `[data-palette]`/`[data-theme="light"]` de `web/src/styles/app.css` com cores idênticas a `shared/palettes.ts`, expandido `PALETTE_IDS` em `web/src/lib/theme.ts`, adicionadas mensagens pt-BR/en e renomeado `marca` para `SetupVibe` em `web/src/i18n/web-messages.ts`, e atualizados `PalettePicker.tsx`, `web/tests/color-themes.test.tsx`, `INTERFACE.md`, `DESIGNSYSTEM.MD`, `VIEWSPEC.md` e `viewspec/0005-web-settings/VIEWSPEC.md`.
  - [x] **VERIFY**: `bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx shared/tests/color-themes-docs.test.ts` (30 pass, 0 fail, 42 pares WCAG 2.2 AA aprovados) e `bunx tsc --noEmit -p web` (0 erros em `web/`).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia na grade fluida de 21 opções (`sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4`, 7 linhas de 3 em 1366 px) e o contraste AA dos 42 pares (incluindo barras laterais claras de `tokyonight` e `linho` no modo claro), zero cores literais fora dos blocos de token e `sloplint` sem FAIL.
  - [x] **EVIDENCE**: Registrada evidência no bloco `specsfy:evidence` e no relatório `15-relatorio.md`.
  - [x] **IMPROVE**: Verificada conformidade Hallmark (`sloplint`) e `designfy viewspec validate 0005 --json` sem erros.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-009","AC-010","AC-013","AC-015","US-002","FR-005","FR-007","NFR-001"],"files":["web/src/styles/app.css","web/src/lib/theme.ts","web/src/i18n/web-messages.ts","web/src/features/settings/PalettePicker.tsx","web/tests/color-themes.test.tsx","INTERFACE.md","DESIGNSYSTEM.MD","VIEWSPEC.md","viewspec/0005-web-settings/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/color-themes.test.tsx web/tests/palette.test.tsx shared/tests/color-themes-docs.test.ts","exit":0}]} -->

- [x] T039 [P] [DOC] [US-004] Documentação: atualizar os manuais das 7 edições, `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md` para os 21 temas e o nome exibido `SetupVibe` (id `marca`) — Refs: AC-021, AC-022, AC-023, US-004, FR-010, NFR-003 — Depends: T036, T037
  - [x] **PREP**: Lote separado de documentação (executado em paralelo por agente de documentação).
  - [x] **EXECUTE**: Atualizar `configuration.md`, `tui.md`, `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md` e `VIEWSPEC.md`.
  - [x] **VERIFY**: Rodar `bun run docs:coverage` (100%) e `bun test shared/tests/color-themes-docs.test.ts`.
  - [x] **VISUAL**: Não aplicável: documentação Markdown.
  - [x] **EVIDENCE**: Registrar saída de `docs:coverage` e testes de documentação.
  - [x] **IMPROVE**: Conferir conformidade `MARKDOWN.md`.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-021","AC-022","AC-023","US-004","FR-010","NFR-003"],"files":["docs/user/04-a-tui.md","docs/user/12-servico-web-api-e-mcp.md","DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md"],"commands":[{"run":"bun test shared/tests/color-themes-docs.test.ts shared/tests/docs-coverage.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T034 [TEST] Executar regressão completa, rastreabilidade, cobertura de documentação e build final sobre shared/tests/palettes.test.ts, web/tests/color-themes.test.tsx, shared/tests/tui-palettes.test.ts e shared/tests/color-themes-docs.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023 — Depends: T026, T029, T031, T033, T037, T038, T039
  - [x] **PREP**: Confirmar que os quatro lotes (T024–T033) estão concluídos e revisar o diff consolidado.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage`, `bun run scripts/tui-smoke.ts --bin dist/setupvibe` e os gates Specsfy (`gate spec`, `gate tasks`, `gate trace`, `gate acceptance`, `gate evidence --delivery`, `gate findings`).
  - [x] **VERIFY**: Confirmar saída 0 em todas as suítes, 100% em `docs:coverage`, `context monitor --check` em `current` e zero marcadores órfãos em `gate trace`.
  - [x] **VISUAL**: Repassar a conferência visual final de bordas, espaçamentos, margens, padding e tipografia da visão `/settings/appearance` (390, 1366 e 1920 px, Marinho e Petróleo, escuro e claro) e do seletor TUI antes do Delivery Gate.
  - [x] **EVIDENCE**: Registrar contagens, comandos e evidência final na seção 13 e fechar a Definition of Done (seção 18).
  - [x] **IMPROVE**: Registrar retrospectiva curta na seção 17 sobre eventuais ajustes de contraste ou paridade.
  <!-- specsfy:evidence {"task":"T034","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023"],"files":["viewspec/0005-web-settings/VIEWSPEC.md","shared/tests/palettes.test.ts","web/tests/color-themes.test.tsx","shared/tests/tui-palettes.test.ts","shared/tests/color-themes-docs.test.ts"],"commands":[{"run":"bun test shared/tests/palettes.test.ts web/tests/color-themes.test.tsx shared/tests/tui-palettes.test.ts shared/tests/color-themes-docs.test.ts","exit":0}]} -->

### 15. Ordem de execução

- **Caminho crítico**: Fase 1 RED (`T001`–`T023`) → Lote A (`T024` → `T025` → `T026`) → Lote B (`T027` → `T028` → `T029`) e Lote C (`T030` → `T031`) → Lote D (`T032` → `T033`) → Qualidade final (`T034`).
- **Tarefas paralelas**:
  - Os testes RED de Fase 1 (`T001`–`T023`) podem ser abertos por lote em paralelo, pois cada lote escreve em seu próprio arquivo de teste (`shared/tests/palettes.test.ts`, `web/tests/color-themes.test.tsx`, `shared/tests/tui-palettes.test.ts`, `shared/tests/color-themes-docs.test.ts`).
  - **Lote B (Web)** não importa `shared/` e pode rodar em paralelo com **Lote A** (assim que o contrato da spec estiver aprovado) e em paralelo com **Lote C (TUI)** (que depende apenas de `T024` / `shared/palettes.ts` do Lote A).
  - **Lote D (Documentação)** roda após Lotes A, B e C para validar `bun run docs:coverage` em 100% contra a `SETTINGS_SCHEMA` e as teclas finais da TUI.
- **Estratégia de MVP**: Lote A + Lote B já entregam a chave de máquina, a API e os onze temas na web; Lote C completa a paridade truecolor obrigatória na TUI e Lote D fecha a cobertura de documentação de 100%.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0047 (`specs/completed/0047-web-palette-petroleo/spec.md`) como base dos tokens CSS e da suíte de contraste em `web/tests/palette.test.tsx`.
- Spec 0046 (`specs/completed/0046-web-tabs-submenus/spec.md`) para a estrutura de visões filhas de Configurações na barra lateral e em `ViewTabs`.
- Spec 0033 (`specs/completed/0033-web-interface-shell-dashboard/spec.md`) e spec 0030 (`specs/completed/0030-web-auth-first-run-settings/spec.md`) para `GET`/`PATCH /api/v1/settings`, `GET /api/v1/system` e `shared/tui/service.ts`.

#### Riscos

- Testes legados da spec 0047 (`web/tests/palette.test.tsx`) esperam Petróleo diretamente no `@theme` → atualizar no Lote B para conferir Marinho no `@theme` e Petróleo em `:root[data-palette="petroleo"]`, mantendo a prova de preservação do Petróleo.
- Contraste insuficiente no cabeçalho da TUI no modo `day` se `barBackground` for escuro enquanto `textDim` e `accent` são escuros → no modo `day` da TUI, `barBackground` usa tom claro (`well`/`rule` com `barText: ink`), garantindo ≥ 4,5:1 em todos os textos do cabeçalho e da barra de teclas (testado por `AC-017` e `tui-matrix.test.ts`).
- Valores brutos de `temas.json` abaixo do piso AA (`marinho.light.ok` `#0E8A63` = 4,01:1; `chumbo` escuro e `chart[1]`/`chart[2]` claros < 3:1) → calibração mínima na mesma matiz OKLCH (DEC-004), garantindo que o teste AA (NFR-001) passe sem exceção.
- Cobertura de documentação (`bun run docs:coverage`) quebrar após adicionar `tui.palette` e as teclas `P`/`c` → Lote D atualiza todos os 28 arquivos de manuais das sete edições e valida 100% antes do fechamento.

#### Suposições

- `sv.palette` no `localStorage` funciona apenas como cache rápido de primeira pintura entre recarregamentos e é sempre sobrescrito pelo `tui.palette` devolvido por `GET /api/v1/system` e `GET /api/v1/settings`; a única fonte canônica é `settings.json` da máquina.
- As telas não autenticadas (`/login` e `/setup`) não consultam a configuração da máquina antes do login (regra da spec 0041), abrindo em Marinho escuro por `@theme` ou no último `sv.palette` salvo no navegador.

### 17. Decisões

- **DEC-001**: Adotar onze temas fechados (`marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`) com Marinho como padrão e Petróleo preservado — decisão direta do Luiz (2026-12-09) usando as paletas de `temas.json`; alternativa descartada: substituir Petróleo sem mantê-lo ou abrir editor livre de hex.
- **DEC-002**: Manter tema de cores (`tui.palette` / `data-palette`) estritamente independente do modo escuro/claro/sistema (`tui.theme` / `sv.theme` / `data-theme`) — decisão do Luiz; evita acoplar família cromática à preferência de brilho do ambiente ou do sistema operacional.
- **DEC-003**: Persistir a paleta em `tui.palette` no `settings.json` da máquina, lida por `GET /api/v1/settings` e `GET /api/v1/system` e gravada por `PATCH /api/v1/settings` (`auth: "session"`), compartilhada entre TUI, CLI e web — decisão do Luiz; alternativa descartada: guardar apenas em `localStorage` do navegador (quebraria a paridade com a TUI e entre usuários da máquina).
- **DEC-004**: Separar `--color-accent-fill` (preenchimento do botão primário com `--color-accent-ink`) de `--color-accent` (texto, links, foco e `chart-1`) e calibrar minimamente na mesma matiz OKLCH os únicos valores brutos de `temas.json` abaixo do piso WCAG AA (`marinho.light.ok` `#0E8A63` → `#0B7A57`, `rule-strong` ≥ 3:1 e `chart-2`/`chart-3` ≥ 3:1) — permite cumprir simultaneamente a regra do botão limão com texto marinho e textos oliva no claro do Marinho e o requisito de contraste AA verificado em teste nos onze temas e dois modos.
- **DEC-005**: Colocar o seletor de temas web na quarta visão filha **Aparência** (`/settings/appearance`, com redirecionamento de `/settings#aparencia`) e oferecer na TUI tanto a tecla `c` em Serviço quanto o atalho global `P` — segue o princípio "um foco por visão" da spec 0046 sem sobrecarregar Acesso (`/settings`) e garante escolha de tema nas sete edições da TUI (incluindo `macos`, `windows` e `wsl`, que não têm o módulo Serviço).
- **DEC-006**: Mudar `live-dot` em `ConnectionBadge.tsx` de `bg-ok text-ok` para `bg-accent text-accent` — atende à regra do Marinho de que o indicador ao vivo usa o destaque limão (oliva no claro para contraste), separado do estado de sucesso `#3DD6A3`.
- **DEC-007**: Ampliar o catálogo fechado de 11 para 21 temas oficiais acrescentando, após os 11 iniciais e na ordem exata de `temas-novos.json`, os temas `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade` e `linho` (460/460 verificações WCAG 2.2 AA aprovadas em `contraste.txt`), e renomear o nome exibido de `marca` de "Marca SetupVibe" / "SetupVibe Brand" para **SetupVibe** em pt-BR e en (preservando o id `marca` para compatibilidade) — decisão direta do Luiz em 2026-12-09 (Brief 13). Impacta US-001..US-004, FR-001..FR-003, FR-005, FR-007..FR-010, NFR-001, AC-001..AC-004, AC-009..AC-010, AC-013, AC-015..AC-018, AC-021..AC-023 e adiciona tarefas T035–T039 (incluindo janela rolável no seletor da TUI para 21 itens em 80×24).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os 23 cenários `AC` passam com marcadores `SPECSFY:` próprios.
- [x] Contraste WCAG 2.2 AA verificado por teste nos vinte e um temas e dois modos na web e na TUI.
- [x] Varredura Hallmark confirma zero cores literais fora dos blocos de token.
- [x] `bun run docs:coverage` atinge 100% nas sete edições e dois idiomas (com os 21 temas).
- [x] `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `viewspec/0005-web-settings/VIEWSPEC.md` atualizados; revisão de `PROJECT.md` registrada (sem impacto material).
- [x] Todas as tarefas na seção 14 estão concluídas nos lotes disjuntos.

## Effort history

- 2026-12-09T18:43:05.463Z: 7 → 7. Execução concluída em cinco lotes (A-E) cobrindo 11 temas na configuração/API, web (tokens AA + PalettePicker), TUI truecolor, contratos legados e documentação 100% nas sete edições em dois idiomas; restam revisão visual web (T027-T029) e validação final (T034).
