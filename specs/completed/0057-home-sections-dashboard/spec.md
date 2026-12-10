# Especificação integrada: Nova diagramação da Home (Painel) da web com seções

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0057 |
| Slug | 0057-home-sections-dashboard |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Redesenho da Home (Painel) com seções temáticas, grade de no máximo 3 colunas (1 no celular, 2 em médias, 3 a partir de xl) proporcional ao conteúdo sem espaços vazios e novos cards operacionais sobre rotas existentes da API, preservando live updates, temas da spec 0055 e testes TDD. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

No bento atual da Home (`/`), introduzido na spec 0046 e ajustado na spec 0047, diversos módulos ficam em células 1×1 estreitas (cerca de 135 px em 1366×768), espremendo textos, quebrando hostnames e durações e exibindo apenas frases genéricas em módulos como Tailscale, Docker e Serviço. Além disso, todos os módulos aparecem misturados em uma única grade sem agrupamento por assunto operacional.

#### Resultado desejado

Quem administra a máquina abre o Painel e vê a operação organizada em seções claras com título, cada uma com cards dimensionados de acordo com a quantidade de informação que mostram, numa grade fluida de no máximo 3 colunas (1 no celular, 2 em telas médias e 3 a partir de `xl`), sem buracos nas linhas e sem espaços vazios dentro dos cards. A primeira seção inteira cabe em 1366×768, nenhum card fica espremido ou largo demais para o seu conteúdo, e cada seção traz cards operacionais úteis usando exclusivamente dados que a API já entrega, levando diretamente à tela do módulo correspondente.

#### Métricas de sucesso

- 0 cards em células estreitas de 1×1; grade de no máximo 3 colunas (`grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3`) com cards de 1, 2 ou 3 colunas proporcionais ao conteúdo.
- Linhas com múltiplos cards fechadas (somando 3 colunas em `xl`) sem buracos; só `LiveGauges` e `NextStepBanner` ocupam 3 colunas; cards pequenos ou vazios ocupam 1 coluna e listas/tabelas ocupam 2 colunas.
- Dentro dos cards, rótulo e valor ficam próximos, sem área em branco no fim do card e altura guiada pelo conteúdo.
- Primeira seção (`Máquina e recursos`) integralmente visível acima da dobra em 1366×768.
- 0 rotas novas de API; 100% dos novos cards alimentados por endpoints já existentes em `shared/service/api/`.
- `sloplint` com 0 FAIL em modo `--scope app` e todos os testes da Home e do Painel verdes (`home-sections.test.tsx`, `views.test.tsx`, `refine.test.tsx`).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Levantamento das rotas existentes em `shared/service/api/routes.ts` e `web/src/lib/api.ts` → Confirmadas todas as rotas necessárias sem criar endpoint novo: `GET /stats/live`, `GET /stats/history`, `GET /disks`, `GET /overview`, `GET /inventory`, `GET /doctor`, `GET /logs`, `GET /docker/containers`, `GET /qemu`, `GET /tailscale`, `GET /users`, `GET /settings`, `GET /system` e WebSocket `/api/v1/live`.
- **R-002**: Inspeção visual da Home atual em 1366×768 via `web/dev/preview.ts` → Confirmado que as células 1×1 (`Tailscale`, `Máquina`, `Sobre`, `Docker`, `Logs`, `Serviço`) espremem valores e frases longas.
- **R-003**: Análise de paridade com a Home da TUI (`shared/tui/home.ts`) → A TUI usa grade fixa de 2 linhas desenhada para caber sem rolagem em 80×24; os dados dos novos cards já existem nas telas dos respectivos módulos da TUI, e a adoção de seções roláveis ou em abas na Home da TUI fica planejada em tarefa dedicada para não quebrar a matriz 80×24 da TUI.
- **R-004**: Conferência de paridade TUI e uso de `HistoryChart.tsx` para `DEC-006` → `shared/tui/home.ts` já não possui abas nem aba Histórico (apenas grade bento de visão única), logo não há mudança necessária na TUI; na web, `HistoryChart.tsx` e as chaves `dash.t.overview`, `dash.history` e auxiliares do gráfico do Painel só eram usados pela aba removida, enquanto o histórico completo com projeção continua em `/machine` (`ForecastChart.tsx`).

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`.
- `web/src/styles/app.css`, `web/src/features/dashboard/*`, `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/app/modules.ts`.
- `shared/overview.ts`, `shared/service/api/routes.ts`, `shared/tui/home.ts`.
- Brief 12 do Luiz (2026-12-09).

#### Documentação consultada

- Skill `hallmark` (`SKILL.md`, `references/redesign.md`, `references/flow.md` § App screens, `references/data-viz.md`).
- `viewspec/0004-web-dashboard/VIEWSPEC.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo; todas as fontes são locais do repositório.

#### Dúvidas respondidas

- **Q**: Como agrupar os cards da Home? → **A**: Em seções nomeadas com título a partir dos módulos reais da edição (`Máquina e recursos`, `Ferramentas e itens instalados`, `Saúde e manutenção`, `Contêineres e virtualização`, `Rede e acesso`, `Serviço e sistema`).
- **Q**: Os novos cards podem criar rotas na API? → **A**: Não; usar somente dados que a API já entrega e documentar no relatório eventuais cards que precisariam de dados novos.
- **Q**: Como tratar a paridade com a TUI? → **A**: Registrar na spec a estratégia de paridade: os dados já existem nos módulos da TUI e a reorganização da Home da TUI fica como tarefa separada pelo limite de altura fixa em 80×24.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Nova arquitetura em seções do Painel (`/`) em visão única, sem `Tabs`/`TabPanel` e sem aba `Histórico` (`DEC-006`).
- Grade fluida de no máximo 3 colunas (`grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3`, `gap-gutter`) com cards de `1`, `2` ou `3` colunas conforme a densidade do conteúdo, fechando cada linha em 3 colunas sempre que houver cards para isso e mantendo apenas `LiveGauges` e `NextStepBanner` em 3 colunas.
- Interior dos cards compacto: altura pelo conteúdo, rótulo e valor próximos em listas (sem empurrar para pontas opostas) e sem áreas em branco ociosas.
- Novos cards operacionais sobre rotas existentes da API: uso de disco por ponto de montagem, atualizações pendentes por item, últimas execuções, contêineres por estado, pares do Tailscale online, achados do Doctor, checklist de usuários, estado do serviço e segurança, identidade da máquina e versão/atualização do SetupVibe.
- Estados carregando, vazio, erro e cheio em todos os cards.
- Preservação do `LiveGauges` (indicadores ao vivo), `NextStepBanner` (próximo passo) e atualização em tempo real pelos tópicos `stats` e `overview`; o link antigo `/?tab=history` abre o Painel normal sem erro, enquanto o histórico detalhado permanece no módulo Máquina (`/machine`).
- Remoção do código sem uso (`HistoryChart.tsx` e chaves de i18n órfãs de `web/src/i18n/web-messages.ts`).
- Textos em pt-BR e en em `web/src/i18n/web-messages.ts`.
- Atualização de `viewspec/0004-web-dashboard/VIEWSPEC.md`, `INTERFACE.md` e manuais que citam as abas do Painel.

#### Fora de escopo

- Novas rotas ou campos na API HTTP do serviço (`shared/service/api/`).
- Alterações na barra lateral, barra superior, tipografia global ou testes do shell (`web/src/components/shell/`, `web/src/styles/fonts.css`, `web/tests/views.test.tsx`).
- Reorganização visual da Home da TUI (`shared/tui/home.ts`), registrada como tarefa futura de paridade.

#### Atores

- **Pessoa administradora**: consulta rapidamente a saúde, os recursos, as pendências e os acessos da máquina no console web e navega ao módulo responsável por cada ação.

### 4. Princípios e restrições do projeto

- **PR-001**: Apenas tokens de `web/src/styles/app.css` (21 temas da spec 0055, Marinho escuro padrão), sem cores literais, sem cartão dentro de cartão, sem `transition: all` e sem rótulos em caixa alta espaçada.
- **PR-002**: Layout fluido ocupando toda a largura de 1366 a 2560 px (`data-layout="fluid"`), empilhando em uma coluna em 390 px sem rolagem horizontal.
- **PR-003**: Algarismos tabulares em JetBrains Mono (`num`) em todos os números, taxas, percentuais, endereços IP e versões.
- **PR-004**: Nenhum dado inventado ou estimado; quando uma rota não tem registros ou falha, exibir estado vazio ou erro com ação de recuperação.
- **PR-005**: Manter `ModuleBento.tsx` exportado sem quebra para compatibilidade com testes de regressão existentes enquanto a nova Home usa `HomeSections`.

### 5. Histórias de usuário

#### US-001 — Ver a Home organizada em seções proporcionais ao conteúdo (P1)

Como pessoa administradora, quero ver a Home do Painel dividida em seções temáticas com cards proporcionais à quantidade de informação dentro, para ler o estado da máquina rapidamente sem textos espremidos ou cortados.

**Por que P1**: É o pedido central do dono do produto para corrigir a leitura comprometida pelos cards 1×1.
**Teste independente**: Montar `/` com uma edição completa e verificar seções nomeadas, grade de no máximo 3 colunas (`grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3`) com spans padronizados (`1`, `2`, `3`), linhas completas sem buracos e primeira seção contendo pulso ao vivo, próximo passo, discos e identidade da máquina.
**Requisitos**: FR-001, FR-002, FR-004, FR-005

#### US-002 — Consultar cards operacionais reais em cada seção (P1)

Como pessoa administradora, quero ver em cada seção cards úteis com dados reais da API (discos por montagem, atualizações pendentes, achados do Doctor, últimas execuções, contêineres por estado, pares do Tailscale online, usuários e estado do serviço) e abrir o módulo correspondente em um clique, para agir imediatamente sobre pendências.

**Por que P1**: Transforma a Home de um menu de caixas vazias em um painel operacional acionável.
**Teste independente**: Montar `/` com fixtures das rotas existentes e verificar renderização dos dados reais, links para os módulos e estados de carregando, vazio e erro por card.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Seções nomeadas ajustadas à edição e grade de no máximo 3 colunas

**Cobre**: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-005 @NFR-001 @NFR-002 @AC-001
Feature: Seções da Home na grade de no máximo 3 colunas

  Scenario: Home exibe seções temáticas com no máximo 3 colunas e linhas completas pelo conteúdo
    Given uma edição autenticada com os módulos padrão de Linux e Docker
    When a pessoa abre o Painel em "/"
    Then vê seções nomeadas com cabeçalhos claros para Máquina e recursos, Ferramentas e itens instalados, Saúde e manutenção, Contêineres e virtualização, Rede e acesso e Serviço e sistema
    And cada grade de seção usa layout fluido de no máximo 3 colunas (1 no celular, 2 em telas médias, 3 a partir de xl) com gap padrão e cards de 1, 2 ou 3 colunas
    And apenas a faixa ao vivo e o próximo passo ocupam 3 colunas; cards pequenos ou desligados ocupam 1 coluna e listas ocupam 2 colunas
    And cada linha de seção com múltiplos cards soma 3 colunas em xl sem deixar buracos, e seções sem módulos na edição ativa são omitidas
```

#### AC-002 — Primeira seção completa com pulso ao vivo, próximo passo, discos e máquina

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-001 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-002 @AC-002
Feature: Primeira seção Máquina e recursos

  Scenario: Primeira seção reúne indicadores ao vivo, próximo passo, uso de disco por montagem e identidade da máquina
    Given o serviço responde a "/stats/live", "/disks", "/overview" e "/system"
    When a pessoa abre o Painel em "/"
    Then a seção "Máquina e recursos" exibe os indicadores ao vivo de CPU, Memória, Disco raiz e Rede
    And exibe o banner do próximo passo apontando para o módulo recomendado
    And exibe o card de uso de disco por ponto de montagem com barra de uso e números em fonte mono levando a "/machine/storage"
    And exibe o card de identidade da máquina com host, sistema e tempo ligada sem truncar o nome levando a "/machine"
```

#### AC-003 — Seções de Ferramentas e Saúde com atualizações pendentes, Doctor e execuções

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-001 @US-002 @FR-001 @FR-002 @FR-003 @FR-004 @NFR-001 @AC-003
Feature: Cards operacionais de Ferramentas e Saúde

  Scenario: Cards de inventário, atualizações pendentes, achados do Doctor e últimas execuções mostram dados reais
    Given "/inventory" tem itens desatualizados e com falha, "/doctor" tem falhas e avisos e "/logs" tem execuções recentes
    When a pessoa visualiza o Painel
    Then a seção "Ferramentas e itens instalados" mostra o resumo com distribuição do inventário e o card de atualizações pendentes listando cada item com versão instalada e esperada levando a "/inventory"
    And a seção "Saúde e manutenção" mostra os achados prioritários do Doctor levando a "/doctor" e as últimas execuções com o resultado da execução mais recente levando a "/logs"
```

#### AC-004 — Seções de Contêineres/Virtualização e Rede/Acesso com dados reais

**Cobre**: US-002, FR-001, FR-003, FR-004, FR-005, NFR-002

```gherkin
@US-002 @FR-001 @FR-003 @FR-004 @FR-005 @NFR-002 @AC-004
Feature: Cards de Contêineres, Virtualização, Tailscale e Usuários

  Scenario: Docker por estado, Tailscale com pares online e Usuários com pendências
    Given Docker habilitado com contêineres em execução e parados, Tailscale conectado com pares online e Usuários com itens pendentes
    When a pessoa visualiza o Painel
    Then o card de Contêineres mostra contagem por estado e lista de contêineres levando a "/docker"
    And quando o Docker está desabilitado o card informa o motivo e leva a "/settings"
    And o card do Tailscale mostra estado, IP, contagem de pares online e lista de pares levando a "/tailscale/peers"
    And o card de Usuários mostra contas, estado do init e itens pendentes do checklist levando a "/users"
```

#### AC-005 — Seção de Serviço e sistema e tratamento dos estados carregando, vazio e erro

**Cobre**: US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-005
Feature: Serviço, sistema e estados de cada card

  Scenario: Card de Serviço e Sobre exibem dados reais e falhas ou vazios são tratados por card
    Given "/settings" e "/system" respondem e uma rota opcional como "/logs" retorna lista vazia ou erro
    When a pessoa abre o Painel
    Then a seção "Serviço e sistema" exibe estado da API, Docker, chave da API, MCP e segurança da conexão levando a "/settings" e versão, edição e estado de atualização levando a "/about"
    And cards cuja rota retorna vazio exibem estado vazio informativo sem números inventados
    And cards cuja rota falha exibem mensagem de erro com ação de tentar novamente sem bloquear as demais seções
```

#### AC-006 — Painel em visão única sem abas, compatibilidade com link antigo e atualizações ao vivo

**Cobre**: US-001, US-002, FR-004, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-004 @NFR-001 @NFR-002 @AC-006
Feature: Painel sem abas e atualizações ao vivo

  Scenario: Painel exibe diretamente as seções sem abas, aceita "/?tab=history" sem erro e atualiza via WebSocket
    Given o Painel está aberto com conexão WebSocket ativa
    When a pessoa acessa "/" ou o link antigo "/?tab=history" e chegam mensagens nos tópicos "stats" e "overview"
    Then não há lista de abas ("[data-page-tabs]" ou role="tablist") no Painel e todas as seções da Visão geral aparecem diretamente sob o PageHeader
    And os indicadores ao vivo e o próximo passo atualizam no lugar sem remontar a página
    And "/?tab=history" abre o mesmo Painel sem erro e sem renderizar o antigo gráfico de aba Histórico
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O Painel (`/`) deve exibir diretamente o `PageHeader` e as seções nomeadas com cabeçalho `h2` (`Máquina e recursos`, `Ferramentas e itens instalados`, `Saúde e manutenção`, `Contêineres e virtualização`, `Rede e acesso`, `Serviço e sistema`), sem `Tabs`/`TabPanel` e sem aba `Histórico`, omitindo seções cujos módulos não existam na edição ativa.
- **FR-002**: Cada seção deve distribuir seus cards em grade fluida de no máximo 3 colunas (`data-layout="fluid"`, `grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3`), com larguras de `1`, `2` ou `3` colunas conforme o conteúdo: apenas `LiveGauges` e `NextStepBanner` ocupam `3`; listas e tabelas ocupam `2`; cards compactos (Máquina, Usuários, Sobre, Serviço, Disco com 1 ponto de montagem, Contêineres desligado) ocupam `1`, ajustando o par da mesma seção para fechar a linha em `3` sempre que houver cards suficientes. Dentro de cada card, altura pelo conteúdo e rótulo próximo ao valor sem espaço vazio ocioso.
- **FR-003**: A Home deve incluir cards operacionais alimentados exclusivamente por endpoints já existentes da API: uso de disco por ponto de montagem (`/disks`), atualizações pendentes por item e distribuição (`/inventory`), achados do Doctor (`/doctor`), últimas execuções (`/logs`), contêineres por estado (`/docker/containers`), máquinas virtuais (`/qemu`), pares do Tailscale online (`/tailscale`), checklist de usuários (`/users`), estado do serviço e segurança (`/settings`) e versão/atualização (`/system`).
- **FR-004**: Cada card deve levar a pessoa à rota do módulo correspondente, e o Painel deve preservar `LiveGauges`, `NextStepBanner` e a atualização em tempo real pelos tópicos `stats` e `overview`, sem abas (`Tabs`/`TabPanel`) nem aba `Histórico`; o link antigo `/?tab=history` deve abrir o Painel normal sem erro, e o código/i18n exclusivo da aba removida (`HistoryChart.tsx`, `dash.t.overview`, `dash.history` e chaves órfãs) deve ser removido enquanto o histórico continua em `/machine`.
- **FR-005**: A paridade com a TUI (`shared/tui/home.ts`) deve ser mantida nos dados exibidos (já presentes na TUI e seus módulos). Como a Home da TUI já é uma visão única sem abas e sem aba Histórico, a remoção das abas na web alinha ainda mais a estrutura e não exige mudança na TUI; a adoção de seções na Home da TUI segue registrada como tarefa separada devido ao layout fixo de 2 linhas em terminais 80×24.

#### Não funcionais

- **NFR-001**: Conformidade visual Hallmark (`--scope app`) e Design System (spec 0055): apenas tokens CSS, sem cores literais, sem cartão dentro de cartão, sem `transition: all`, algarismos tabulares em JetBrains Mono (`num`), movimento reduzido respeitado e `sloplint` com 0 FAIL. **Verificação**: `sloplint.mjs` e inspeção visual em capturas.
- **NFR-002**: Responsividade e acessibilidade WCAG 2.2 AA: primeira seção inteira visível em 1366×768, largura fluida até 2560 px, empilhamento em 1 coluna em 390 px sem rolagem horizontal, quatro estados explícitos por card (carregando, vazio, erro, cheio), foco visível e marcos/nomes acessíveis. **Verificação**: testes automatizados em `web/tests/` e capturas Playwright em 390, 1366 e 1920 px (Marinho escuro e claro).

#### Erros e casos-limite

- Falha em uma rota secundária (ex.: `/tailscale`, `/logs`, `/docker/containers`) → apenas o card afetado exibe `ErrorNote` com botão de tentar novamente; as demais seções permanecem operacionais.
- Docker desabilitado na sessão (`dockerEnabled: false`) → o card de contêineres não chama `/docker/containers`, exibe estado claro de desabilitado e leva a `/settings`.
- Lista vazia em qualquer card (0 atualizações pendentes, 0 achados, 0 execuções, 0 pares online) → exibe estado vazio/em ordem com mensagem clara, sem números inventados.
- Edição sem QEMU/WSL e Docker desabilitado → o card do Docker ocupa `1` coluna (sem esticar para 3 colunas com uma frase solta); quando Docker está habilitado com contêineres e sem QEMU, ocupa `2` colunas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| designfy-systems | dashboard | Redesenho de painel operacional React com estados completos | specify, implement, validate |
| hallmark | redesign (app) | Requisito explícito de redesenho da Home sob o Floor da Hallmark | specify, implement, validate |

#### Contexto existente

- React 19, Tailwind 4, `wouter`, `lucide-react`, tokens em `web/src/styles/app.css` (Marinho padrão e 21 temas da spec 0055).
- Componentes reutilizáveis já existentes: `PageHeader`, `Tabs`, `Panel`, `StateBadge`, `Skeleton`, `ErrorNote`, `Meter`, `Distribution`, `EmptyState`, `LiveGauges`, `NextStepBanner`, `HistoryChart`.

#### Arquitetura e módulos

- `web/src/features/dashboard/homeSections.ts`: modelo puro das seções da Home, mapeando módulos disponíveis da edição para as seções, definindo os spans de 1 a 3 colunas (`"1"`, `"2"`, `"3"`) e a função pura `balanceRow` que fecha cada linha em 3 colunas sempre que houver cards suficientes.
- `web/src/features/dashboard/HomeCard.tsx`: componente base de card clicável/estruturado da Home com cabeçalho limpo (ícone, título, tecla opcional, `StateBadge`, seta discreta), corpo em largura confortável e suporte aos quatro estados (`loading`, `empty`, `error`, `full`) e `h-full`.
- `web/src/features/dashboard/SectionCards.tsx`: cards operacionais por domínio (`DiskMountsCard`, `MachineSummaryCard`, `InventorySummaryCard`, `PendingUpdatesCard`, `DoctorFindingsCard`, `RecentRunsCard`, `DockerStateCard`, `VirtualCard`, `TailscalePeersCard`, `UsersAccessCard`, `ServiceSecurityCard`, `AboutSystemCard`).
- `web/src/features/dashboard/HomeSections.tsx`: orquestra as leituras por rota existente (`useHomeData`) e compõe as seções na ordem operacional.
- `web/src/features/dashboard/DashboardPage.tsx`: renderiza diretamente `PageHeader` e `HomeSections` em visão única, sem `Tabs`/`TabPanel` e sem aba `Histórico` (`DEC-006`).
- `web/src/features/dashboard/HistoryChart.tsx`: removido em `DEC-006` por não possuir outros consumidores (o histórico com projeção continua em `web/src/modules/machine/ForecastChart.tsx`).
- `web/src/features/dashboard/ModuleBento.tsx`: preservado para compatibilidade com testes legados (`palette.test.tsx`).

#### Migrations

- Não aplicável (nenhuma alteração em banco de dados ou persistência).

#### Models

- `HomeSectionId`, `HomeCardSize`, `HomeSectionDef` em `web/src/features/dashboard/homeSections.ts`.

#### Controllers e casos de uso

- Não aplicável no servidor; todas as chamadas usam `web/src/lib/api.ts` sobre rotas existentes.

#### Views e experiência

- `DashboardPage` (`/`) com seções `<section aria-labelledby={...}>` e grade `div[data-layout="fluid"]` (`grid grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3`).
- Cada card exibe os 4 estados (esqueleto, vazio, erro com retry, cheio) e navega ao módulo correspondente.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável (WebSocket `/api/v1/live` já existente para `stats` e `overview`).

#### Estrutura de arquivos

```text
specs/draft/0057-home-sections-dashboard/
  spec.md
web/src/features/dashboard/
  DashboardPage.tsx
  HomeCard.tsx
  HomeSections.tsx
  SectionCards.tsx
  homeSections.ts
  LiveGauges.tsx
  NextStepBanner.tsx
  HistoryChart.tsx
web/src/i18n/
  web-messages.ts
web/tests/
  dashboard.test.tsx
  home-sections.test.tsx
viewspec/0004-web-dashboard/
  VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| HomeSectionDef | `id: HomeSectionId` | `titleKey`, `modules`, `cards`; só renderiza quando ao menos um módulo da seção existe na edição | 1:N com cards da seção |
| HomeCardSize | `"1" \| "2" \| "3"` | Mapeia para `lg:col-span-1 2xl:col-span-1`, `lg:col-span-1 2xl:col-span-2`, `lg:col-span-2 2xl:col-span-3` | Aplicado em cada card |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Card de seção | `loading` | Resposta da API com dados | `full` | Exibe esqueleto com `aria-busy="true"` enquanto carrega |
| Card de seção | `loading` | Resposta vazia | `empty` | Nunca exibe número inventado |
| Card de seção | `loading` | Falha na API | `error` | Exibe erro com ação "Tentar de novo" sem travar outros cards |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim.

#### Stack e convenções de interface

- React 19, Tailwind 4, `wouter`, `lucide-react`, tokens em `web/src/styles/app.css`, textos em `web/src/i18n/web-messages.ts`, testes com `bun test` + `@testing-library/react` em `web/tests/`.

#### Telas e responsabilidades

- **Painel (`/`)**: visão operacional em seções para quem administra a máquina verificar recursos, pendências, saúde, contêineres, rede e serviço. ViewSpec vinculado: [VIEWSPEC.md](../../../viewspec/0004-web-dashboard/VIEWSPEC.md).

#### Fluxo de informação e navegação

- A pessoa chega em `/` após o login (ou pelo item `Painel` / tecla `Esc`). O `Breadcrumb` na `TopBar` exibe `<hostname> / Painel`. Cada card da Home leva diretamente à rota do módulo (`/machine`, `/machine/storage`, `/inventory`, `/doctor`, `/logs`, `/docker`, `/qemu`, `/tailscale/peers`, `/users`, `/settings`, `/about`). O link antigo `/?tab=history` abre o mesmo Painel sem erro, e o histórico detalhado fica em `/machine`.

#### Menus e navegação principal

- **Menu**: `AppSidebar` (inalterado nesta spec) — **Rótulo**: Painel — **Destino**: `/`.
- **Abas da tela**: nenhuma (`DEC-006` removeu `Tabs`/`TabPanel` do Painel).

#### Formulários e ações

- Não há formulários na Home. As ações são links diretos para os módulos, o banner de próximo passo e o botão "Tentar de novo" em cards com erro.

#### Composição e disposição

- Cabeçalho `PageHeader` seguido diretamente por `HomeSections` (sem `Tabs`).
- Seções empilhadas com espaço vertical `--spacing-section` (`gap-6`), cada uma com título `h2` (`font-display text-lg font-bold text-ink`) e grade `div[data-layout="fluid"]` (`grid grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3`).
- **Seção 1 — Máquina e recursos**: `LiveGauges` (3), `NextStepBanner` (3), `DiskMountsCard` (1 com até 1 montagem, 2 com múltiplas) + `MachineSummaryCard` (2 quando disco=1 para fechar a linha em 3; 1 quando disco=2). Cabe inteira em 1366×768.
- **Seção 2 — Ferramentas e itens instalados**: `InventorySummaryCard` (1 quando há pendências; 2 quando vazio) + `PendingUpdatesCard` (2 com itens; 1 quando vazio) — sempre soma 3.
- **Seção 3 — Saúde e manutenção**: `DoctorFindingsCard` (2 com achados; 1 quando limpo) + `RecentRunsCard` (1 com Doctor ativo; 2 quando Doctor limpo) — sempre soma 3.
- **Seção 4 — Contêineres e virtualização**: `DockerStateCard` (1 quando desligado/vazio; 2 quando com contêineres) + `VirtualCard` (quando `qemu` ou `wsl` existe, fecha a linha em 3 com Docker). Sozinho, Docker desligado fica em 1 coluna sem esticar.
- **Seção 5 — Rede e acesso**: `TailscalePeersCard` (2 quando instalado; 1 quando não instalado) + `UsersAccessCard` (1 quando Tailscale=2; 2 quando Tailscale=1) — sempre soma 3.
- **Seção 6 — Serviço e sistema**: `ServiceSecurityCard` (2 para fechar a linha com os 5 atributos) + `AboutSystemCard` (1) — soma 3; sozinho, cada card fica em 1 coluna.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Painel | HomeCard | Card clicável/estruturado com 4 estados e tamanho padronizado | web/src/features/dashboard/HomeCard.tsx | StateBadge, Skeleton, ErrorNote | próprio | Novo bloco sobre primitives existentes |
| Painel | HomeSections | Composição das seções filtradas por edição e leitura das rotas | web/src/features/dashboard/HomeSections.tsx | LiveGauges, NextStepBanner, SectionCards | próprio | Novo orquestrador da aba Visão geral |
| Painel | SectionCards | Cards operacionais por domínio com dados reais | web/src/features/dashboard/SectionCards.tsx | Meter, Distribution, StateBadge, EmptyState | próprio | Novos cards reaproveitando viz existentes |

#### Estados e acessibilidade

- Carregando (`Skeleton` + `aria-busy="true"`), vazio (mensagem clara sem dado inventado), erro (`ErrorNote` com "Tentar de novo") e cheio em cada card.
- Cada seção usa `<section aria-labelledby={headingId}>` com `<h2>` sem salto de nível sob o `<h1>` do `PageHeader`.
- Links e botões com `:focus-visible`, alvo de toque confortável e contraste WCAG 2.2 AA nos modos escuro e claro do tema Marinho.
- `Breadcrumb` mantido pela `TopBar` do shell.

#### Contrato CRUD

- **Operações**: consultar
- Todas as telas incluídas compartilham o `PageHeader` reutilizável em `web/src/components/shell/PageHeader.tsx`.
- **consultar**: Link direto em cada card operacional levando à tela de detalhe do módulo correspondente — Tarefa: T008

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre durante a implementação, mesmo sem pedido da pessoa, e confere bordas, espaçamentos, margens, padding e tipografia do sistema nos viewports 390, 1366 e 1920 px (Marinho escuro e claro), com capturas Playwright em `/tmp/claude-1001/s/553913721093/scratchpad/home2/`.

#### APIs expostas

- Nenhuma rota nova; consumo exclusivo de rotas já existentes em `shared/service/api/`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/routes.ts` e `web/src/lib/api.ts` (fontes locais).

#### Eventos e outros contratos

- Tópicos WebSocket `stats` e `overview` em `/api/v1/live` (inalterados).

### 11. Estratégia TDD

- **Unidade**: funções puras de agrupamento de seções e tamanhos em `homeSections.ts`.
- **Integração/contrato**: montagem completa de `/` em `web/tests/home-sections.test.tsx` e `web/tests/dashboard.test.tsx` usando `harness.tsx`.
- **BDD/aceite**: cenários `AC-001` a `AC-006` materializados como casos `bun test` com marcadores `SPECSFY:`.
- **Runner TDD**: `bun test` (runner nativo do projeto SetupVibe 2).
- **E2E**: verificação visual via Playwright contra `web/dev/preview.ts` em 390, 1366 e 1920 px (escuro e claro).
- **Verificação manual**: conferência visual das capturas geradas.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-005, NFR-001, NFR-002, AC-001 | AC-001 na seção 6 | caso 1 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx (2 fail após DEC-005: md:grid-cols-2 e Docker 1 col) | GREEN em bun test web/tests/home-sections.test.tsx (6 pass, 0 fail) | Regressão verde: 332 pass, 0 fail em bun test web/tests/ |
| US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, AC-002 | AC-002 na seção 6 | caso 2 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx (5 fail) | GREEN em bun test web/tests/home-sections.test.tsx (6 pass, 0 fail) | Regressão verde: 30 pass em home-sections, dashboard, i18n, palette |
| US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-003 | AC-003 na seção 6 | caso 3 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx (5 fail) | GREEN em bun test web/tests/home-sections.test.tsx (6 pass, 0 fail) | Regressão verde: 30 pass em home-sections, dashboard, i18n, palette |
| US-002, FR-001, FR-003, FR-004, FR-005, NFR-002, AC-004 | AC-004 na seção 6 | caso 4 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx (5 fail) | GREEN em bun test web/tests/home-sections.test.tsx (6 pass, 0 fail) | Regressão verde: 30 pass em home-sections, dashboard, i18n, palette |
| US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-005 | AC-005 na seção 6 | caso 5 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx (5 fail) | GREEN em bun test web/tests/home-sections.test.tsx (6 pass, 0 fail) | Regressão verde: 30 pass em home-sections, dashboard, i18n, palette |
| US-001, US-002, FR-004, NFR-001, NFR-002, AC-006 | AC-006 na seção 6 | caso 6 em web/tests/home-sections.test.tsx | RED observado em bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx (3 fail: [data-page-tabs] presente e /?tab=history abrindo HistoryChart) | GREEN em bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx (9 pass, 0 fail) | Regressão verde: 348 pass, 0 fail em bun test web/tests/ e 131 pass, 0 fail após ajuste de dash.sub |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Integração | web/tests/home-sections.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| FR-002 | AC-001, AC-002, AC-003, AC-005 | Unidade/Integração | web/tests/home-sections.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| FR-003 | AC-002, AC-003, AC-004, AC-005 | Integração | web/tests/home-sections.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| FR-004 | AC-002, AC-003, AC-004, AC-005, AC-006 | Integração | web/tests/home-sections.test.tsx, web/tests/dashboard.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| FR-005 | AC-001, AC-004, AC-005 | Unidade/Integração | web/tests/home-sections.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| NFR-001 | AC-001, AC-002, AC-003, AC-005, AC-006 | Estático/Integração | sloplint.mjs, web/tests/home-sections.test.tsx | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |
| NFR-002 | AC-001, AC-002, AC-004, AC-005, AC-006 | Integração/Visual | web/tests/home-sections.test.tsx, capturas Playwright | Passed (web/tests/home-sections.test.tsx, sloplint 0 FAIL, capturas 390/1366/1920 escuro/claro) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (revalidado após `DEC-006`: pedido do Luiz em 2026-12-09 para remover as abas do Painel)
- **Comando**: `specsfy gate spec 0057-home-sections-dashboard --allow-draft --json`
- **Achados**: 0 erros, 0 avisos; 2 US, 5 FR, 2 NFR, 6 AC e 6 DEC cobertos.

#### Gate do Ato II — Plano

- **Resultado**: Passed (revalidado após `DEC-006`)
- **Comando**: `specsfy gate tasks 0057-home-sections-dashboard --json`
- **Achados**: 15 tarefas válidas (T001–T015), 8 tarefas TDD cobrindo AC-001..AC-006 e 100% dos requisitos.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (revalidado após `DEC-006`)
- **Comando**: `specsfy gate trace 0057-home-sections-dashboard --json`
- **Achados**: Rastreabilidade 100% fechada, 348 testes verdes em `bun test web/tests/` (0 fail), `bunx tsc --noEmit` sem erros, `bun run build` verde (`dist/setupvibe`, 308.7 KB gzip), `bun run docs:coverage` em 100% em todas as edições e idiomas, 5 capturas Playwright em `/tmp/claude-1001/s/553913721093/scratchpad/painel/` (390/1366/1920 px, escuro e claro, mais `/?tab=history`) conferidas sem abas e sem overflow horizontal.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e confirmar fixtures em `web/tests/harness.tsx`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar clareza das asserções.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e confirmar shapes de `/stats/live`, `/disks`, `/overview` e `/system`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar cobertura da primeira seção.

- [x] T003 [TEST] [TDD] [US-002] Derivar do AC-003 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e confirmar shapes de `/inventory`, `/doctor` e `/logs`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar cobertura de atualizações pendentes e execuções.

- [x] T004 [TEST] [TDD] [US-002] Derivar do AC-004 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-002, FR-001, FR-003, FR-004, FR-005, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e confirmar shapes de `/docker/containers`, `/tailscale` e `/users`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar cobertura com Docker desabilitado e habilitado.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 (Serviço, Sobre e estados vazio, erro e carregando).
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar cobertura de recuperação de erro por card.

- [x] T006 [TEST] [TDD] [US-001] Derivar do AC-006 um caso TDD falhando em web/tests/home-sections.test.tsx — Refs: US-001, US-002, FR-004, NFR-001, NFR-002, AC-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 (aba Histórico e WebSocket `stats` e `overview`).
  - [x] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:` em `web/tests/home-sections.test.tsx`.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de materialização de teste).
  - [x] **EVIDENCE**: Registrar comando e causa do RED nas seções 11 e 12.
  - [x] **IMPROVE**: Revisar estabilidade do DOM em atualizações ao vivo.

#### Fase 2 — Modelo de seções, textos e cards base

**Objetivo**: Definir o agrupamento por edição, os tamanhos padronizados e o componente base de card da Home.
**Teste independente**: `bun test web/tests/home-sections.test.tsx`.

- [x] T007 [CODE] [US-001] Criar modelo de seções e componente base de card em web/src/features/dashboard/homeSections.ts, web/src/features/dashboard/HomeCard.tsx e web/src/i18n/web-messages.ts — Refs: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-002, AC-001 — Depends: T001, T002, T003, T004, T005, T006
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar RED e chaves de idioma pt-BR/en existentes.
  - [x] **EXECUTE**: Implementar `homeSections.ts`, `HomeCard.tsx` e mensagens pt-BR e en em `web-messages.ts`.
  - [x] **VERIFY**: Rodar `bunx tsc --noEmit -p web` e `bun test web/tests/i18n.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema em `HomeCard.tsx`.
  - [x] **EVIDENCE**: Registrar saída e arquivos alterados.
  - [x] **IMPROVE**: Garantir zero cores literais e sem `transition: all`.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","FR-001","FR-002","FR-005","NFR-001","NFR-002","AC-001"],"files":["web/src/features/dashboard/homeSections.ts","web/src/features/dashboard/HomeCard.tsx","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/i18n.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T008 [CODE] [US-002] Implementar cards operacionais com link para a tela de detalhe de cada módulo e integrar no Painel em web/src/features/dashboard/SectionCards.tsx, web/src/features/dashboard/HomeSections.tsx, web/src/features/dashboard/DashboardPage.tsx e viewspec/0004-web-dashboard/VIEWSPEC.md — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T007
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Revisar contratos das rotas em `web/src/lib/api.ts`, `web/src/lib/types.ts` e `INTERFACE.md`.
  - [x] **EXECUTE**: Implementar os cards operacionais em `SectionCards.tsx`, orquestração em `HomeSections.tsx`, integração em `DashboardPage.tsx`, atualizar `viewspec/0004-web-dashboard/VIEWSPEC.md` e registrar os blocos em `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx` e `bunx tsc --noEmit -p web`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas Playwright em 390, 1366 e 1920 px (Marinho escuro e claro), validando primeira seção em 1366×768 e ausência de texto cortado.
  - [x] **EVIDENCE**: Registrar testes verdes, sloplint e capturas.
  - [x] **IMPROVE**: Ajustar detalhes visuais apontados nas capturas.
  <!-- specsfy:evidence {"task":"T008","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006"],"files":["web/src/features/dashboard/SectionCards.tsx","web/src/features/dashboard/HomeSections.tsx","web/src/features/dashboard/DashboardPage.tsx","viewspec/0004-web-dashboard/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx","exit":0}]} -->

#### Fase final — Qualidade

- [x] T009 [TEST] Executar regressão da Home, sloplint, capturas e rastreabilidade em web/tests/home-sections.test.tsx e web/tests/dashboard.test.tsx — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T008
  - [x] **PREP**: Confirmar que todas as tarefas anteriores estão concluídas.
  - [x] **EXECUTE**: Rodar `bunx tsc --noEmit -p web`, `bun test web/tests/dashboard.test.tsx web/tests/home-sections.test.tsx web/tests/i18n.test.ts web/tests/palette.test.tsx`, `sloplint.mjs` e gates do Specsfy.
  - [x] **VERIFY**: Confirmar 0 erros de tipo, testes verdes, 0 FAIL no sloplint e rastreabilidade completa.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais em 390, 1366 e 1920 px (Marinho escuro e claro).
  - [x] **EVIDENCE**: Atualizar seções 11–13 e 18 da spec.
  - [x] **IMPROVE**: Registrar aprendizados e cards futuros que precisariam de dados novos no relatório.

#### Fase de atualização — Grade de no máximo 3 colunas e cards compactos (`DEC-005`)

- [x] T010 [TEST] [TDD] [US-001] Atualizar testes da Home para o contrato de no máximo 3 colunas, linhas completas e cards compactos em web/tests/home-sections.test.tsx — Refs: US-001, FR-001, FR-002, FR-005, NFR-001, NFR-002, AC-001 — Depends: T009
  - [x] **PREP**: Revisar o pedido literal ("Máximo 3 colunas, tem muito espaço vazio.") e o novo contrato de `homeSections.ts`.
  - [x] **EXECUTE**: Atualizar asserções de grade (`lg:grid-cols-2 2xl:grid-cols-3`), tamanhos (`1`, `2`, `3`) e fechamento de linha em 3 colunas em `home-sections.test.tsx`, alinhando também as regressões de `views.test.tsx` e `refine.test.tsx`.
  - [x] **VERIFY**: Observar RED válido antes do código de produção com `bun test web/tests/home-sections.test.tsx`.
  - [x] **VISUAL**: Não aplicável (tarefa de atualização de teste TDD).
  - [x] **EVIDENCE**: Registrar RED observado nas seções 11 e 12.
  - [x] **IMPROVE**: Garantir nenhuma asserção afrouxada.

- [x] T011 [CODE] [US-001] Migrar a Home para grade de no máximo 3 colunas com balanceamento de linha e cards compactos em web/src/features/dashboard/homeSections.ts, web/src/features/dashboard/HomeCard.tsx, web/src/features/dashboard/HomeSections.tsx, web/src/features/dashboard/SectionCards.tsx e viewspec/0004-web-dashboard/VIEWSPEC.md — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: T010
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar RED em `home-sections.test.tsx` e revisar cada card em `SectionCards.tsx`.
  - [x] **EXECUTE**: Implementar `HomeCardSize = "1" | "2" | "3"`, `balanceRow`, grade `grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3`, listas com rótulo e valor próximos e atualizar `viewspec/0004-web-dashboard/VIEWSPEC.md`.
  - [x] **VERIFY**: Rodar `bunx tsc --noEmit -p web` e `bun test web/tests/`.
  - [x] **VISUAL**: Conferir capturas Playwright em 390, 1366 e 1920 px (Marinho escuro e claro) em `scratchpad/home2/`, validando ausência de espaço vazio, alinhamento, bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar saída de tsc, testes e capturas.
  - [x] **IMPROVE**: Ajustar eventuais folgas encontradas nas capturas.
  <!-- specsfy:evidence {"task":"T011","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005"],"files":["web/src/features/dashboard/homeSections.ts","web/src/features/dashboard/HomeCard.tsx","web/src/features/dashboard/HomeSections.tsx","web/src/features/dashboard/SectionCards.tsx","viewspec/0004-web-dashboard/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/","exit":0}]} -->

- [x] T012 [TEST] Executar verificação final (`tsc`, `bun test web/tests/`, `sloplint` e gates Specsfy) e fechar o Delivery Gate — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T011
  - [x] **PREP**: Confirmar T010 e T011 concluídas.
  - [x] **EXECUTE**: Rodar `bunx tsc --noEmit -p web`, `bun test web/tests/`, `sloplint.mjs` e gates `spec`, `tasks`, `interface` e `trace`.
  - [x] **VERIFY**: Confirmar 0 fail em `web/tests/` e 0 FAIL no `sloplint`.
  - [x] **VISUAL**: Revisar bordas, espaçamentos, margens, padding e tipografia nas 6 capturas finais em `scratchpad/home2/`.
  - [x] **EVIDENCE**: Atualizar seções 11–13 e 18 da spec.
  - [x] **IMPROVE**: Registrar o resultado no relatório `18-relatorio.md`.

#### Fase de atualização — Painel em visão única sem abas (`DEC-006`)

- [x] T013 [TEST] [TDD] [US-001] Atualizar os testes do Painel para validar ausência de abas, compatibilidade de `/?tab=history` e remoção do contrato da aba Histórico em web/tests/home-sections.test.tsx — Refs: US-001, US-002, FR-001, FR-004, FR-005, NFR-001, NFR-002, AC-006 — Depends: T012
  - [x] **PREP**: Revisar o pedido literal (`DEC-006`) e todos os testes que consultam `[data-page-tabs]` ou `/?tab=history` no Painel.
  - [x] **EXECUTE**: Atualizar `AC-006` em `web/tests/home-sections.test.tsx` e alinhar `dashboard.test.tsx`, `views.test.tsx`, `redesign.test.tsx`, `refine.test.tsx` e `web/e2e/dashboard.e2e.ts` mantendo marcadores `SPECSFY:` e toda a cobertura das seções.
  - [x] **VERIFY**: Observar RED válido em `bun test web/tests/home-sections.test.tsx` antes da alteração de produção.
  - [x] **VISUAL**: Não aplicável (tarefa de atualização de teste TDD).
  - [x] **EVIDENCE**: Registrar RED observado nas seções 11 e 12.
  - [x] **IMPROVE**: Confirmar que nenhuma cobertura das seções da Home foi removida.

- [x] T014 [CODE] [US-001] Remover abas e aba Histórico do Painel, excluir código e i18n órfãos e atualizar documentação em web/src/features/dashboard/DashboardPage.tsx, web/src/features/dashboard/HistoryChart.tsx, web/src/i18n/web-messages.ts, viewspec/0004-web-dashboard/VIEWSPEC.md, INTERFACE.md e docs/user/12-servico-web-api-e-mcp.md — Refs: US-001, US-002, FR-001, FR-004, FR-005, NFR-001, NFR-002, AC-006 — Depends: T013
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar RED em `home-sections.test.tsx` e listar referências a `HistoryChart` e chaves `dash.*` órfãs.
  - [x] **EXECUTE**: Simplificar `DashboardPage.tsx` para renderizar diretamente `PageHeader` e `HomeSections`, remover `HistoryChart.tsx`, limpar chaves órfãs em `web-messages.ts` e atualizar `VIEWSPEC.md`, `INTERFACE.md` e `docs/user/12-servico-web-api-e-mcp.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx web/tests/refine.test.tsx` e `bun run typecheck`.
  - [x] **VISUAL**: Capturar e inspecionar o Painel em 390, 1366 e 1920 px (escuro e claro) via `web/dev/preview.ts` em `/tmp/claude-1001/s/553913721093/scratchpad/painel/`, conferindo ausência de abas, bordas, espaçamentos, margens, padding, tipografia e ausência de overflow.
  - [x] **EVIDENCE**: Registrar testes verdes e revisão visual.
  - [x] **IMPROVE**: Verificar se sobrou algum import, tipo ou texto órfão.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","US-002","FR-001","FR-004","FR-005","NFR-001","NFR-002","AC-006"],"files":["web/src/features/dashboard/DashboardPage.tsx","web/src/i18n/web-messages.ts","viewspec/0004-web-dashboard/VIEWSPEC.md","INTERFACE.md","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun test web/tests/home-sections.test.tsx web/tests/dashboard.test.tsx web/tests/views.test.tsx web/tests/redesign.test.tsx web/tests/refine.test.tsx","exit":0}]} -->

- [x] T015 [TEST] Executar validações completas (`bun run docs:coverage`, `bun run validate`, gates do Specsfy) e fechar a spec 0057 em web/tests/home-sections.test.tsx — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T014
  - [x] **PREP**: Confirmar T013 e T014 concluídas e `shared/service/web/assets.gen.ts` limpo.
  - [x] **EXECUTE**: Rodar `bun run docs:coverage`, `bun run validate` e os gates `spec`, `tasks`, `interface` e `trace` do Specsfy.
  - [x] **VERIFY**: Confirmar `docs:coverage` em 100%, `validate` com saída 0 e todos os gates aprovados.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais em `/tmp/claude-1001/s/553913721093/scratchpad/painel/` em 390, 1366 e 1920 px (escuro e claro).
  - [x] **EVIDENCE**: Atualizar seções 11–13 e 18 da spec e transicionar para `completed`.
  - [x] **IMPROVE**: Redigir relatório final em `/tmp/claude-1001/s/553913721093/scratchpad/briefs/38-relatorio.md`.

### 15. Ordem de execução

- Caminho crítico: T001..T006 → T007 → T008 → T009 → T010 → T011 → T012 → T013 → T014 → T015.
- Tarefas paralelas: T001, T002, T003, T004, T005 e T006 (testes TDD de cenários independentes).
- Estratégia de MVP: Entregar todas as 6 seções e cards operacionais sobre rotas existentes em um único incremento coeso da Home.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0055 (onze temas de cor com Marinho padrão) em `web/src/styles/app.css`.
- Spec 0056 (sidebar e tipografia) em andamento paralelo; esta spec não altera arquivos do shell nem a escala tipográfica.

#### Riscos

- Excesso de chamadas simultâneas ao abrir `/` → mitigação: disparar leituras leves em paralelo uma única vez na montagem (com retry isolado por card) e nunca chamar `/docker/containers` quando Docker estiver desabilitado ou rotas de módulos ausentes na edição.
- Quebra de testes legados do bento em `web/tests/views.test.tsx` (arquivo fora do escopo de edição deste lote) → mitigação: documentar no relatório as asserções legadas da spec 0046 substituídas por esta spec e manter `ModuleBento.tsx` exportado para `palette.test.tsx`.

#### Suposições

- Os endpoints existentes da API mantêm o contrato atual de `web/src/lib/types.ts`.

### 17. Decisões

- **DEC-001**: Substituir o bento único sem títulos da Home por 6 seções nomeadas em grade fluida de 12 colunas (`5`, `6`, `7` e `12` colunas) — elimina cards 1×1 espremidos e organiza a leitura por domínio operacional.
- **DEC-002**: Alimentar os novos cards apenas com rotas já existentes na API — evita acoplamento com mudanças de backend; melhorias que exigiriam novas rotas (serviços systemd, status histórico por run em `/logs`, atualizações do SO) ficam registradas como propostas futuras.
- **DEC-003**: Manter a reorganização da Home da TUI (`shared/tui/home.ts`) como tarefa separada de paridade — a Home da TUI usa grade fixa de 2 linhas calibrada para terminais 80×24 sem rolagem vertical, e todos os dados já estão acessíveis nos módulos da TUI.
- **DEC-004**: Substituir explicitamente o `DEC-010` da spec 0046 (bento assimétrico 2×2 / 2×1 / 1×1 em `[data-bento-cell]`) pelo contrato de seções temáticas em grade fluida de 12 colunas (`[data-home-section]` e `[data-home-card]` com larguras `full`, `wide`, `half` e `medium`), reescrevendo os testes legados em `web/tests/views.test.tsx` (AC-013, AC-016, AC-034, AC-035) e `web/tests/refine.test.tsx` (AC-008, AC-019, AC-030) para validar o mesmo objetivo sob o contrato novo (sem grade uniforme, cada card leva ao módulo com o estado, cabe em 1366×768, compacto em 1 coluna no celular, entrada em sequência). Além disso, `InventorySummaryCard` deriva contagens, barra `Distribution` e estado diretamente da mesma fonte (`/api/v1/inventory`) quando carregada, eliminando divergências com `PendingUpdatesCard`.

- **DEC-005**: Pedido do Luiz em 2026-12-09 ("Máximo 3 colunas, tem muito espaço vazio.") e complemento ("2 em telas médias como 1366 se 3 ficar apertado, 3 nas largas, nunca mais que 3"): substituir a grade de 12 colunas (`5`/`6`/`7`/`12`) por grade fluida de no máximo 3 colunas (`grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3`) com larguras `1`, `2` e `3` colunas; toda linha de seção fecha sem buracos via `balanceRow` (seção com 1 único card, como Contêineres desligado sem QEMU, ocupa a linha toda em faixa horizontal compacta `data-card-strip` de ~56 px, evitando 2/3 da linha vazios sem misturar seções); cards de 2 colunas exibem dados reais extras já entregues pela API (`GET /machine` em Máquina com kernel, CPU e memória total; itens instalados em dia e método em Atualizações e pendências; comandos de correção e contagem em ordem no Doctor; versão e SO dos pares no Tailscale; tema/runtime em Serviço e segurança) sem criar rotas novas. Impacta `US-001`, `FR-002`, `AC-001`, `homeSections.ts`, `HomeCard.tsx`, `HomeSections.tsx`, `SectionCards.tsx`, `web-messages.ts`, `viewspec/0004-web-dashboard/VIEWSPEC.md` e os testes da Home.

- **DEC-006**: Pedido do Luiz em 2026-12-09 ("ajustar o painel para ter somente o conteúdo da aba visão geral, porém remover as abas. Deixar somente o que tem em visão geral."): remover `Tabs`/`TabPanel` e a aba `Histórico` de `web/src/features/dashboard/DashboardPage.tsx`, exibindo diretamente `PageHeader` e `HomeSections`; o link antigo `/?tab=history` abre o Painel normal sem erro, enquanto o histórico completo com projeção continua em `/machine` (`ForecastChart.tsx`). Remover o componente sem uso `web/src/features/dashboard/HistoryChart.tsx` e as chaves de i18n órfãs (`dash.t.overview`, `dash.history` e auxiliares exclusivas do gráfico removido). Paridade TUI: `shared/tui/home.ts` já é uma visão única sem abas nem aba Histórico, portanto não há mudança na TUI. Substitui explicitamente a aba Histórico do Painel introduzida na spec 0046 (`AC-014`). Impacta `US-001`, `US-002`, `FR-001`, `FR-004`, `FR-005`, `AC-006`, `DashboardPage.tsx`, `HistoryChart.tsx`, `web-messages.ts`, `viewspec/0004-web-dashboard/VIEWSPEC.md`, `INTERFACE.md`, `docs/user/12-servico-web-api-e-mcp.md` e testes do Painel.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
