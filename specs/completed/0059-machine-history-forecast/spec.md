# Especificação integrada: Histórico da máquina minuto a minuto, projeção de 48 h e submenus de Máquina

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0059 |
| Slug | 0059-machine-history-forecast |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-09T18:05:00Z |
| Effort rationale | Fatia vertical completa nas quatro edições com serviço: migration versionada de índices no service.db, motor de projeção de 48 h no servidor (Theil-Sen + sazonalidade diária + banda de incerteza + previsão de disco cheio), rotas da API e OpenAPI, tools MCP, página Máquina com submenus e gráficos interativos ao vivo em SVG, paridade completa na TUI, quadros de referência e manuais em pt-BR e en com 100% de cobertura. |
| ClickUp Task | |
| Milestones | |
| Especialistas | database (sqlite, indexes), interface (ui, data-viz, accessibility), tui (terminal-parity), docs (manuals) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: página Máquina com submenus na web (/machine, /machine/cpu, /machine/memory, /machine/storage, /machine/network, /machine/containers, /machine/processes) e tela Máquina com seções e períodos na TUI |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele: "O Histórico da máquina deve registrar: LOAD, CPU, Disco, Rede, Memória, Serviços Docker pelo nome, 7 dias pelo menos. Exibir um gráfico de projeção para as próximas 48h, registrar minuto a minuto, usar o sqlite do sistema, exibir stats na página Máquina. Separar os itens por menu dentro de Máquina, exibir o gráfico semana, 72, 48 e 24h. Exibir tempo real." A captura integral está em `specs/inbox/processed/2026-12-09-150429-historico-da-maquina-minuto-a-minuto-projecao-de-48-h-e-submenus.md`.

Em 09/12/2026 o Luiz acrescentou, nas palavras dele: "colocar os pontos de dados nos gráficos para cada item". Os gráficos de série da página Máquina (`ForecastChart`) e da Home (`HistoryChart` e `Sparkline`) desenhavam apenas a linha contínua e a projeção tracejada, sem marcadores visíveis de pontos de dados por amostra, sem linha guia vertical nem tooltip interativo por mouse e teclado, e a TUI não resumia último, mínimo e máximo do período por item com marcadores de ponto.

Hoje o serviço já grava séries minuto a minuto em `service.db` por 7 dias, mas a página Máquina mostra apenas leituras instantâneas e sparklines curtas, sem seletor de período (Semana, 72 h, 48 h, 24 h), sem projeção de 48 h, sem histórico de contêineres Docker pelo nome e sem submenus dedicados para Memória e Contêineres. Além disso, as tabelas por item (`disk_samples`, `net_samples`, `container_samples`) só possuem chave primária começando por `ts`, sem índice por `(item, ts)`, o que encarece consultas filtradas por montagem, interface ou nome de contêiner em 7 dias.

#### Resultado desejado

A pessoa que administra a máquina abre Máquina na web ou na TUI e navega por submenus dedicados (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres e Processos). Em cada seção histórica vê os indicadores ao vivo (atualizados pelo WebSocket `stats` sem recarregar), o gráfico do período escolhido (**Semana**, **72 h**, **48 h** ou **24 h**) lido do SQLite do serviço e a projeção das próximas **48 h** desenhada depois do marcador "Agora" com linha tracejada e faixa de incerteza. Em Disco, quando há tendência de crescimento, vê a data estimada em que o volume enche. Quando ainda não há histórico suficiente, o sistema informa isso honestamente sem inventar projeção.

#### Métricas de sucesso

- Coleta minuto a minuto confirmada em `service.db` com retenção de 7 dias na mesma transação, cobrindo load (1, 5, 15), CPU %, memória/swap, disco por montagem, rede por interface e contêineres Docker pelo nome (quando o acesso ao Docker estiver ligado).
- Estimativa de tamanho do banco documentada e controlada com índices compostos por `(item, ts)` via migration versionada `0005_history_indexes`.
- Projeção de 48 h determinística no servidor (`GET /api/v1/stats/forecast`) com faixa de incerteza, data estimada de disco cheio quando aplicável e resposta explícita `insufficient_data` abaixo de 6 h de histórico.
- Submenus de Máquina na sidebar da web e seções equivalentes na TUI, ambos com períodos 24 h, 48 h, 72 h e Semana, atualização ao vivo e paridade verificada.
- `bun run docs:coverage` em 100%, testes verdes e sloplint sem FAIL.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Persistência e coletor (`shared/service/db.ts`, `shared/service/collector.ts`, `migrations/service/0001_metrics.ts`) → `CYCLE_MS = 60_000` (1 min) e `RETENTION_SECONDS = 7 * 86_400` (7 dias) já são aplicados na mesma transação em `insertCycle`, com `PRAGMA incremental_vacuum` horário. As tabelas `samples`, `disk_samples`, `net_samples`, `docker_samples` e `container_samples` já armazenam todas as grandezas pedidas, mas `disk_samples`, `net_samples` e `container_samples` não têm índice secundário começando pelo identificador do item (`mount`, `iface`, `name`).
- **R-002**: Coleta Docker (`shared/service/sources/docker.ts`) → `collect()` grava o nome do contêiner sem barra inicial (`name`), `image`, `state`, `cpu_pct`, `mem_used`, `mem_limit` em `container_samples` a cada minuto quando `dockerAccessEnabled()` está ligado.
- **R-003**: Rotas de estatísticas e MCP (`shared/service/api/routes/stats.ts`, `shared/service/mcp-http/tools.ts`, `shared/service/api/openapi.ts`) → `GET /api/v1/stats/history` já aceita `cpu`, `load1`, `load5`, `load15`, `mem_used`, `swap_used`, `disk_used:<mount>`, `net_rx:<iface>`, `net_tx:<iface>`, `container_cpu:<name>` e `container_mem:<name>`. Faltam: atalho `period` (`24h`, `48h`, `72h`, `7d`), rota `GET /api/v1/stats/forecast` e rota `GET /api/v1/stats/items` (catálogo de montagens, interfaces e contêineres presentes no histórico), além das tools MCP correspondentes.
- **R-004**: Interface web (`web/src/modules/machine/MachinePage.tsx`, `web/src/app/modules.ts`, `web/src/features/dashboard/HistoryChart.tsx`) → Máquina já usa submenus da spec 0046 (`summary`, `cpu`, `storage`, `network`, `processes`). Expandir para `summary` (Visão geral), `cpu` (CPU e load), `memory` (Memória), `storage` (Disco), `network` (Rede), `containers` (Contêineres) e `processes` (Processos) mantém rotas existentes (`/machine/cpu`, `/machine/storage`, `/machine/network`, `/machine/processes`) compatíveis com a Home e testes existentes.
- **R-005**: TUI (`shared/tui/machine.ts`, `shared/parity.ts`) → `machineScreen` já lê `service.db` em modo somente leitura via `statsHistory`. Pode ganhar navegação de seções (`[` / `]` ou `h` / `l`) e alternância de período (`p`: `24h`, `48h`, `72h`, `7d`) com gráfico textual de histórico + projeção de 48 h.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `.specsfy/DATABASE.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `/home/luizeof/hub/TUI.md`.
- `~/.claude/skills/hallmark/references/data-viz.md`.
- `shared/service/db.ts`, `shared/service/collector.ts`, `shared/service/sources/system.ts`, `shared/service/sources/docker.ts`, `shared/service/api/routes/stats.ts`, `shared/service/mcp-http/tools.ts`, `shared/tui/machine.ts`, `shared/parity.ts`, `web/src/modules/machine/MachinePage.tsx`, `web/src/app/modules.ts`.

#### Documentação consultada

- Specs anteriores `0029-service-mode-metrics-store`, `0031-http-api-realtime`, `0034-web-interface-tui-parity-modules` e `0046-web-tabs-submenus`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual método usar na projeção de 48 h? → **A**: Regressão linear robusta (inclinação mediana de Theil-Sen) sobre buckets horários dos últimos 7 dias, somada a perfil sazonal diário de 24 h quando houver >= 48 h de dados, com banda de incerteza crescente baseada no MAD dos resíduos (DEC-001).
- **Q**: Como evitar projeção inventada com pouco histórico? → **A**: Exigir mínimo de 6 horas de cobertura (pelo menos 6 buckets horários); abaixo disso retornar `status: "insufficient_data"` com `points: []` e mensagem clara na interface (DEC-002).
- **Q**: Como organizar os submenus de Máquina sem quebrar links existentes? → **A**: Manter `/machine` (Visão geral), `/machine/cpu` (CPU e load), adicionar `/machine/memory` (Memória), manter `/machine/storage` (Disco), manter `/machine/network` (Rede), adicionar `/machine/containers` (Contêineres) e manter `/machine/processes` (Processos) (DEC-003).
- **Q**: Como preservar a compatibilidade das rotas da Home? → **A**: `GET /api/v1/stats/live`, `GET /api/v1/stats/history`, `GET /api/v1/disks` e `GET /api/v1/directories` mantêm contratos existentes; `period` é opcional em `/stats/history`, e `/stats/forecast` e `/stats/items` são rotas novas (DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Migration versionada `0005_history_indexes` em `migrations/service/` criando índices por `(mount, ts)`, `(iface, ts)` e `(name, ts)` nas tabelas de séries por item, mais atualização de `.specsfy/DATABASE.md`.
- Motor de projeção de 48 h em `shared/service/forecast.ts` com Theil-Sen, sazonalidade diária, faixa de incerteza e estimativa de data de disco cheio.
- Extensão de `GET /api/v1/stats/history` com suporte opcional a `period=24h|48h|72h|7d`, novas rotas `GET /api/v1/stats/forecast` e `GET /api/v1/stats/items`, OpenAPI atualizado e tools MCP `stats_forecast` e `stats_items`.
- Página Máquina na web (`web/src/modules/machine/`) com submenus na sidebar, componente `ForecastChart` em SVG próprio (Hallmark), períodos Semana / 72 h / 48 h / 24 h, projeção de 48 h tracejada com faixa, atualização ao vivo via WebSocket `stats`, marcadores de pontos de dados (sólidos no histórico e vazados na projeção) com controle de densidade, linha guia vertical e tooltip por mouse e teclado, aplicados também em `HistoryChart` (Home) e `Sparkline`.
- Paridade na TUI (`shared/tui/machine.ts`, `shared/parity.ts`) com seções, seletor de período, gráfico textual com projeção, resumo por item (último, mínimo e máximo do período) e marcadores de ponto (`•` histórico / `◦` projeção) adaptados a 80×24, 100×30 e 130×40, além da atualização dos quadros de referência.
- Documentação nas edições com serviço (`linux`, `server`, `omarchy`, `remote` em pt-BR e en), `docs/user/12-servico-web-api-e-mcp.md` e `viewspec/machine/VIEWSPEC.md`.

#### Fora de escopo

- Alteração do Inventário, Kits ou `web/src/components/shell/` (na Home, apenas os gráficos de série `HistoryChart` e `Sparkline` recebem os pontos de dados).
- Retenção superior a 7 dias configurável pelo usuário (fica registrada como mínima de 7 dias).
- Bibliotecas externas de gráficos na web (o projeto usa SVG próprio).
- Build do binário compilado, commits Git ou alterações no ClickUp.

#### Atores

- **Pessoa que administra a máquina**: acompanha métricas ao vivo, histórico de 24 h a 7 dias e projeção de 48 h na web ou na TUI para prevenir saturação de CPU, memória, disco, rede e contêineres Docker.
- **Agente de IA / automação**: consulta histórico, catálogo de itens e projeção de 48 h pela API HTTP ou pelas tools MCP `stats_history`, `stats_forecast` e `stats_items`.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre TUI e web (regra de 06/12/2026): todas as seções, períodos e projeção existem nas duas superfícies lendo os mesmos módulos (`statsHistory`, `statsForecast`, `statsItems`).
- **PR-002**: Nenhum teste toca o `~/.setupvibe/service.db` real da máquina; migrations e consultas rodam sempre em bancos temporários.
- **PR-003**: Gráficos em SVG próprio seguindo `hallmark/references/data-viz.md` e os tokens dos 21 temas do SetupVibe (sem cores literais, algarismos tabulares JetBrains Mono, títulos Space Grotesk, corpo Inter).
- **PR-004**: Honestidade de dados: sem histórico suficiente (< 6 h), nenhuma projeção é inventada.
- **PR-005**: Manuais atualizados no mesmo trabalho, sem travessão, com `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Coleta minuto a minuto e histórico indexado por 7 dias (P1)

Como pessoa que administra a máquina, quero que o serviço grave minuto a minuto load, CPU, memória, disco por montagem, rede por interface e contêineres Docker pelo nome no SQLite por 7 dias com consultas rápidas, para inspecionar qualquer recurso sem lentidão nem crescimento descontrolado do banco.

**Por que P1**: base de dados de todo o histórico e da projeção.
**Teste independente**: aplicar migrations `0001` a `0005` num banco temporário, inserir ciclos de 7 dias e consultar por montagem, interface e nome de contêiner via `statsHistory` e `statsItems`.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Projeção de 48 h com faixa de incerteza e aviso de disco cheio (P1)

Como pessoa que administra a máquina, quero ver uma projeção explicável das próximas 48 h para cada métrica, com faixa de incerteza e data estimada em que o disco enche quando há crescimento, para agir antes de uma indisponibilidade.

**Por que P1**: entrega principal de antecipação pedida pelo Luiz.
**Teste independente**: chamar `GET /api/v1/stats/forecast` com série sintética de 7 dias (crescimento linear + onda diária) e com série curta (< 6 h), verificando pontos futuros, banda `[low, high]`, `full_at` em disco e `insufficient_data` quando há poucos dados.
**Requisitos**: FR-003, FR-004, FR-005, NFR-003

#### US-003 — Página Máquina com submenus, períodos e tempo real na web (P1)

Como pessoa que administra a máquina pela web, quero navegar pelos submenus de Máquina (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres e Processos), alternar entre Semana, 72 h, 48 h e 24 h, ver a projeção de 48 h após "Agora" e acompanhar os números ao vivo sem recarregar.

**Por que P1**: superfície principal de uso diário no navegador.
**Teste independente**: montar `/machine`, `/machine/cpu`, `/machine/memory`, `/machine/storage`, `/machine/network` e `/machine/containers` nos testes web, alternar períodos, emitir leituras pelo WebSocket falso e validar gráficos e estados vazios.
**Requisitos**: FR-006, FR-007, FR-008, FR-011, FR-012, NFR-004

#### US-004 — Paridade na TUI, API/OpenAPI, MCP e documentação (P1)

Como pessoa que usa o terminal ou um agente de IA, quero acessar as mesmas seções, períodos e projeção de 48 h na TUI, na API documentada no OpenAPI e nas tools MCP, com manuais atualizados.

**Por que P1**: regra de paridade TUI/web e cobertura de documentação do projeto.
**Teste independente**: renderizar `machineScreen` alternando seções e períodos, validar `shared/tests/parity.test.ts`, `shared/tests/service-api-openapi.test.ts`, `shared/tests/service-mcp-tools.test.ts` e `bun run docs:coverage`.
**Requisitos**: FR-009, FR-010, FR-013, NFR-005

### 6. Cenários BDD de aceite

#### AC-001 — Migration 0005 cria índices por item e preserva dados existentes

**Cobre**: US-001, FR-001, NFR-001, NFR-002

- **Dado** um `service.db` temporário migrado até a versão 4 com amostras de 7 dias em `samples`, `disk_samples`, `net_samples` e `container_samples`
- **Quando** `openServiceDb()` aplica a migration `0005_history_indexes`
- **Então** `schema_migrations` registra versão `5` (`history_indexes`), os índices `disk_samples_mount_ts`, `net_samples_iface_ts` e `container_samples_name_ts` existem e todas as linhas anteriores permanecem intactas.

#### AC-002 — Coleta minuto a minuto grava todas as métricas e aplica retenção de 7 dias

**Cobre**: US-001, FR-001, FR-002, NFR-002

- **Dado** o coletor configurado em `CYCLE_MS = 60_000` com fonte de sistema e fonte Docker ligada
- **Quando** um ciclo roda e grava `samples`, `disk_samples`, `net_samples` e `container_samples`
- **Então** load (1, 5, 15), CPU %, memória/swap, disco por montagem, rede por interface e contêineres Docker pelo nome são gravados com o mesmo `ts`, e registros com mais de 7 dias são removidos na mesma transação.

#### AC-003 — Projeção de 48 h calcula tendência robusta, sazonalidade e faixa de incerteza

**Cobre**: US-002, FR-003, FR-004, FR-005, NFR-003

- **Dado** 7 dias de histórico horário de uma métrica (por exemplo `cpu` ou `disk_used:/`) em `service.db`
- **Quando** `GET /api/v1/stats/forecast?metric=<métrica>` é chamado
- **Então** a resposta retorna `status: "ok"`, `horizon_hours: 48`, 48 pontos horários futuros com `low <= value <= high`, faixa crescente com o horizonte e, para `disk_used:<mount>` com tendência positiva, `full_at`, `days_to_full` e `growth_per_day`.

#### AC-004 — Projeção honesta quando há pouco histórico (< 6 h)

**Cobre**: US-002, FR-003, FR-004, NFR-003

- **Dado** menos de 6 horas de histórico gravado para a métrica solicitada
- **Quando** `GET /api/v1/stats/forecast?metric=<métrica>` é chamado
- **Então** a resposta retorna `status: "insufficient_data"`, `points: []`, `min_hours: 6` e `available_hours` real, sem fabricar estimativas.

#### AC-005 — Histórico aceita períodos Semana, 72 h, 48 h e 24 h mantendo compatibilidade

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

- **Dado** amostras de 7 dias no `service.db`
- **Quando** `GET /api/v1/stats/history` é chamado com `period=24h`, `period=48h`, `period=72h` ou `period=7d`, ou com os parâmetros legados `from`, `to` e `step`
- **Então** retorna os pontos agregados no intervalo correto e recusa períodos ou métricas inválidas com HTTP 400 (`usage`).

#### AC-006 — Catálogo de itens lista montagens, interfaces e contêineres Docker do histórico

**Cobre**: US-001, US-002, FR-002, FR-005, NFR-001

- **Dado** amostras gravadas em `disk_samples`, `net_samples` e `container_samples`
- **Quando** `GET /api/v1/stats/items` é chamado
- **Então** retorna as listas `mounts`, `interfaces`, `containers` (pelo nome, com última leitura e estado) e `docker_enabled`.

#### AC-007 — Página Máquina na web exibe submenus, períodos, projeção tracejada e tempo real

**Cobre**: US-003, FR-006, FR-007, FR-008, NFR-004

- **Dado** a pessoa autenticada na interface web com dados históricos e WebSocket `stats` ativo
- **Quando** navega entre Visão geral, CPU e load, Memória, Disco, Rede e Contêineres e alterna o período entre 24 h, 48 h, 72 h e Semana
- **Então** cada seção renderiza o gráfico SVG com série histórica sólida, divisor "Agora", projeção de 48 h tracejada com faixa de incerteza (ou aviso honesto quando insuficiente), atualiza os números e o ponto final ao vivo pelo WebSocket sem recarregar, e exibe estimativa de disco cheio em Disco quando aplicável.

#### AC-008 — Seção Contêineres informa quando o acesso ao Docker está desligado

**Cobre**: US-003, FR-006, FR-007, FR-008, NFR-004

- **Dado** o acesso ao Docker desligado no serviço
- **Quando** a pessoa abre `/machine/containers`
- **Então** a tela exibe `EmptyState` explicando que o acesso ao Docker está desligado e o caminho para habilitá-lo em Configurações, sem erro nem dados inventados.

#### AC-009 — TUI Máquina tem paridade de seções, períodos, projeção e quadros de referência

**Cobre**: US-004, FR-009, FR-010, NFR-005

- **Dado** a tela Máquina da TUI aberta em uma edição com serviço
- **Quando** a pessoa alterna entre as seções (`[` / `]`) e os períodos (`p`: 24 h, 48 h, 72 h, Semana)
- **Então** a TUI mostra os indicadores ao vivo, o gráfico textual do período e a projeção de 48 h após o marcador "agora" (ou aviso de dados insuficientes), com paridade registrada em `shared/parity.ts` e testes `tui-matrix.test.ts` verdes.

#### AC-010 — OpenAPI, MCP e documentação cobrem 100% das novas rotas e tools

**Cobre**: US-004, FR-004, FR-005, FR-009, FR-010, NFR-005

- **Dado** a implementação concluída das rotas `/api/v1/stats/forecast` e `/api/v1/stats/items` e das tools MCP `stats_forecast` e `stats_items`
- **Quando** os testes de OpenAPI, MCP e `bun run docs:coverage` são executados
- **Então** todas as rotas aparecem no OpenAPI, as tools MCP devolvem os mesmos dados da API e `bun run docs:coverage` fecha em 100% sem travessão nos manuais.

#### AC-011 — Responsividade, temas claro/escuro e WebSocket desconectado na página Máquina

**Cobre**: US-003, FR-006, FR-007, FR-008, NFR-004

- **Dado** a página Máquina aberta nos viewports 390 px, 1366 px e 1920 px nos modos escuro e claro do tema Marinho
- **Quando** o WebSocket desconecta temporariamente ou o usuário alterna tema/período
- **Então** nenhum conteúdo sofre rolagem horizontal, os gráficos mantêm contraste WCAG 2.2 AA usando apenas tokens de tema e o histórico carregado permanece visível enquanto o estado offline é sinalizado.

#### AC-012 — Quadros de referência da TUI e paridade registrados sem regressão

**Cobre**: US-004, FR-009, FR-010, NFR-005

- **Dado** a tela Máquina da TUI atualizada nas quatro edições com serviço
- **Quando** `bun run screenshots` e `bun test shared/tests/parity.test.ts shared/tests/tui-matrix.test.ts` são executados
- **Então** os quadros de referência da TUI são atualizados sem erro e a matriz de testes passa em 80×24, 100×30, 130×40 e 200×60 em pt-BR e en.

#### AC-013 — Marcadores de pontos de dados no histórico e na projeção com controle de densidade

**Cobre**: US-003, FR-007, FR-011, FR-012, NFR-004

- **Dado** os gráficos de série da página Máquina (`ForecastChart` para CPU, load, memória, cada disco, cada interface de rede e cada contêiner) e da Home (`HistoryChart` e `Sparkline`)
- **Quando** uma série é renderizada em 24 h, 48 h, 72 h, Semana ou 6 h
- **Então** os pontos exibidos após a agregação são marcados com círculos sólidos no histórico (`data-point-kind="history"`) e círculos vazados na projeção (`data-point-kind="forecast"`), distinguíveis sem depender apenas de cor, com amostragem de densidade acima de 60 pontos para evitar manchas enquanto todas as amostras permanecem acessíveis ao cursor e ao teclado.

#### AC-014 — Interação por mouse e teclado, linha guia vertical e tooltip acessível

**Cobre**: US-003, FR-007, FR-011, FR-012, NFR-004

- **Dado** um gráfico `ForecastChart` ou `HistoryChart` renderizado com pontos de dados
- **Quando** a pessoa move o ponteiro sobre a área do gráfico ou navega por teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Escape`)
- **Então** o ponto ativo ganha destaque visual (`data-chart-active-point`), uma linha guia vertical (`data-chart-guide`) alinha o instante, e um tooltip acessível (`role="tooltip"`, `data-chart-tooltip`) exibe o nome do item, o valor formatado com unidade e o horário, respeitando tokens de tema nos 21 temas (claro e escuro), foco visível e `prefers-reduced-motion`.

#### AC-015 — Paridade TUI Máquina com último, mínimo, máximo e marcadores de ponto por item

**Cobre**: US-004, FR-009, FR-013, NFR-005

- **Dado** a tela Máquina da TUI aberta nas seções detalhadas (CPU e load, Memória, Disco, Rede e Contêineres) nos tamanhos 80×24, 100×30 e 130×40
- **Quando** há histórico e projeção para os itens
- **Então** cada item exibe o último valor, o mínimo e o máximo do período e marcadores de ponto (`•` para histórico e `◦` para projeção) onde a largura permitir, em substituição ao tooltip da web, sem quebra de layout nem regressão em `tui-matrix.test.ts`.

#### AC-016 — Densidade em Semana/7 dias e acessibilidade nos gráficos da Home e de Máquina

**Cobre**: US-003, FR-011, FR-012, NFR-004

- **Dado** uma série densa de 7 dias (`168` pontos horários) ou 24 h (`288` pontos de 5 min) em `ForecastChart` ou `HistoryChart`
- **Quando** o gráfico renderiza e a pessoa navega até extremos (`Home` / `End`) ou move o ponteiro entre amostras intermediárias
- **Então** os marcadores estáticos respeitam o limite máximo sem virar mancha (`data-chart-sampling="sampled"`), toda amostra agregada continua alcançável e destacada sob o cursor/foco com tooltip dentro dos limites do gráfico sem rolagem horizontal em 390 px, 1366 px e 1920 px.

#### AC-017 — TUI Máquina preserva 80×24, 100×30 e 130×40 com resumo por item em todos os recursos

**Cobre**: US-004, FR-009, FR-013, NFR-005

- **Dado** a tela Máquina da TUI renderizada em 80×24, 100×30 e 130×40 nas seções CPU, Memória, Disco, Rede e Contêineres
- **Quando** a pessoa alterna seções (`[` / `]`) e períodos (`p`)
- **Então** o resumo por item (`últ`, `mín`, `máx`) e os marcadores `•` e `◦` cabem sem corte nem estouro em todas as resoluções de referência, e `tui-matrix.test.ts` permanece verde.

#### AC-018 — Documentação e paridade de pontos de dados na TUI e na web

**Cobre**: US-004, FR-010, FR-013, NFR-005

- **Dado** os pontos de dados implementados na web e o resumo por item na TUI
- **Quando** `bun run docs:coverage` e `bun run validate` são executados
- **Então** os manuais das edições com serviço (pt-BR e en) descrevem os pontos de dados na web e o resumo último/mín/máx na TUI com 100% de cobertura e `bun run validate` conclui sem falhas.

### 7. Requisitos

#### Funcionais

- **FR-001**: Manter coleta minuto a minuto (`60 s`) e retenção mínima de 7 dias em `service.db`, adicionando migration versionada `0005_history_indexes` com índices `(mount, ts)`, `(iface, ts)` e `(name, ts)`.
- **FR-002**: Estender `GET /api/v1/stats/history` com parâmetro opcional `period` (`24h`, `48h`, `72h`, `7d`) mantendo `from`, `to` e `step` 100% compatíveis, e expor `GET /api/v1/stats/items` com montagens, interfaces e contêineres Docker pelo nome.
- **FR-003**: Implementar motor de projeção de 48 h no servidor (`shared/service/forecast.ts`) usando regressão linear robusta (Theil-Sen) + sazonalidade diária de 24 h (quando >= 48 h de dados) + faixa de incerteza baseada no MAD, exigindo mínimo de 6 h de histórico (`insufficient_data` abaixo disso).
- **FR-004**: Expor `GET /api/v1/stats/forecast` (métrica e `horizon` de 1 a 72 h, padrão 48 h), incluindo estimativa de data de disco cheio (`full_at`, `days_to_full`, `growth_per_day`) para `disk_used:<mount>` quando a tendência for crescente.
- **FR-005**: Documentar as novas rotas no OpenAPI (`shared/service/api/openapi.ts`) e expor as tools MCP equivalentes `stats_forecast` e `stats_items` (`shared/service/mcp-http/tools.ts`).
- **FR-006**: Reorganizar os submenus de Máquina na sidebar (`web/src/app/modules.ts`): Visão geral (`/machine`), CPU e load (`/machine/cpu`), Memória (`/machine/memory`), Disco (`/machine/storage`), Rede (`/machine/network`), Contêineres (`/machine/containers`) e Processos (`/machine/processes`).
- **FR-007**: Criar componente de gráfico em SVG próprio (`web/src/modules/machine/ForecastChart.tsx`) com seletor de período **Semana, 72 h, 48 h, 24 h** sincronizado na URL (`?period=`), divisor "Agora", projeção tracejada de 48 h com faixa de incerteza, aviso de disco cheio e estado honesto quando há poucos dados.
- **FR-008**: Atualizar os indicadores e o ponto final do gráfico ao vivo pelo WebSocket `stats` sem recarregar a página, cobrindo estados carregando, vazio, erro e Docker desligado.
- **FR-009**: Atualizar a tela Máquina da TUI (`shared/tui/machine.ts`) com as mesmas seções, seletor de período (`24h`, `48h`, `72h`, `7d`), gráfico textual com projeção de 48 h e números ao vivo, mantendo `shared/parity.ts` sincronizado.
- **FR-010**: Atualizar manuais das edições com serviço (`linux`, `server`, `omarchy`, `remote` em pt-BR e en), `docs/user/12-servico-web-api-e-mcp.md`, `viewspec/machine/VIEWSPEC.md`, `.specsfy/DATABASE.md` e quadros de referência da TUI.
- **FR-011**: Marcar os pontos de dados de cada série exibida nos gráficos da web (`ForecastChart`, `HistoryChart` e `Sparkline`), cobrindo CPU, load, memória, cada disco, cada interface de rede e cada contêiner, com marcadores sólidos no histórico e vazados na projeção (distinguíveis sem depender só de cor) e controle de densidade sobre as amostras agregadas para não virar mancha em 24 h, 48 h, 72 h, Semana e 6 h.
- **FR-012**: Fornecer interação por mouse e teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Escape`) nos gráficos `ForecastChart` e `HistoryChart` com destaque no ponto ativo, linha guia vertical e tooltip acessível contendo item, valor com unidade e horário, usando somente tokens de tema e respeitando `prefers-reduced-motion`.
- **FR-013**: Exibir na TUI Máquina o último valor, mínimo e máximo do período por item e marcadores de ponto (`•` histórico / `◦` projeção) onde a resolução permitir, mantendo compatibilidade em 80×24, 100×30 e 130×40 em paridade com o tooltip da web.

#### Não funcionais

- **NFR-001**: Consultas de histórico de 7 dias por item e catálogo de itens respondem em menos de 100 ms em `service.db` com 7 dias de amostras (10.080 minutos).
- **NFR-002**: Crescimento do `service.db` limitado pela retenção de 7 dias na mesma transação e `PRAGMA incremental_vacuum` horário (~1,5 MB/dia sem Docker; ~5,0 MB/dia com 10 contêineres ativos; teto ~35 MB em 7 dias).
- **NFR-003**: Projeção de 48 h executada puramente em memória no servidor em < 20 ms sobre 168 buckets horários, determinística para a mesma entrada.
- **NFR-004**: Interface web responsiva (390 px, 1366 px, 1920 px), sem rolagem horizontal, contraste WCAG 2.2 AA nos 21 temas (claro e escuro), respeitando `prefers-reduced-motion` e sem cores literais.
- **NFR-005**: `bun run docs:coverage` em 100%, `bun test shared/tests/tui-matrix.test.ts` verde e sloplint sem FAIL.

#### Erros e casos-limite

- Métrica desconhecida ou `horizon` fora de `1..72` em `/api/v1/stats/forecast` → HTTP 400 (`usage`).
- Período inválido em `/api/v1/stats/history` → HTTP 400 (`usage`).
- Menos de 6 h de histórico → HTTP 200 com `status: "insufficient_data"` e `points: []`.
- Disco estável ou diminuindo (`slope <= 0`) ou disco cheio só além de 365 dias → `full_at: null`, sem alarme falso.
- Acesso ao Docker desligado → `stats/items` devolve `docker_enabled: false` e `containers: []`; `/machine/containers` exibe `EmptyState` orientando ligar em Configurações.
- WebSocket desconectado → indicadores mostram estado offline/reconectando sem perder o gráfico histórico já carregado.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

- `database`: migration `0005_history_indexes`, estimativa de bytes/dia, atualização de `.specsfy/DATABASE.md`.
- `interface`: `ForecastChart` em SVG próprio seguindo `hallmark/references/data-viz.md` e `VIEWSPEC.md`, submenus em `MachinePage.tsx`.
- `tui`: seções, períodos e gráfico textual com projeção em `shared/tui/machine.ts`, seguindo `/home/luizeof/hub/TUI.md`.
- `docs`: manuais das 4 edições com serviço (pt-BR e en) e `docs/user/12-servico-web-api-e-mcp.md`.

#### Contexto existente

- `shared/service/db.ts` já executa `SERVICE_MIGRATIONS` em transação e aplica `applyRetention` (7 dias) dentro de `insertCycle`.
- `shared/service/collector.ts` já coleta a cada 60 s (`CYCLE_MS = 60_000`).
- `shared/service/api/routes/stats.ts` já implementa `statsLive`, `statsHistory`, `disksData` e `directoriesData`.
- `web/src/modules/machine/MachinePage.tsx` já assina o tópico WebSocket `stats` e usa `viewIdOf(path, "/machine")`.

#### Arquitetura e módulos

1. `migrations/service/0005_history_indexes.ts` + registro em `migrations/service/index.ts`.
2. `shared/service/forecast.ts`: motor puro de projeção de 48 h (`computeForecast`) + consultas auxiliares em `shared/service/api/routes/stats.ts` (`statsForecast`, `statsItems`).
3. `shared/service/api/routes/stats.ts` + `shared/service/api/openapi.ts` + `shared/service/mcp-http/tools.ts`: rotas HTTP, schema OpenAPI e tools MCP.
4. `web/src/app/modules.ts`, `web/src/lib/types.ts`, `web/src/lib/api.ts`, `web/src/i18n/web-messages.ts`, `web/src/modules/machine/ForecastChart.tsx`, `web/src/modules/machine/MachinePage.tsx`, `web/src/styles/app.css` (bloco `spec 0059` no fim).
5. `shared/tui/machine.ts`, `shared/tui/i18n.ts`, `shared/parity.ts`.
6. `web/dev/preview.ts` (dados de exemplo de 7 dias para `/stats/history`, `/stats/forecast` e `/stats/items` para capturas).

#### Migrations

- `migrations/service/0005_history_indexes.ts` (`version: 5`, `name: "history_indexes"`):
  - `CREATE INDEX IF NOT EXISTS disk_samples_mount_ts ON disk_samples (mount, ts);`
  - `CREATE INDEX IF NOT EXISTS net_samples_iface_ts ON net_samples (iface, ts);`
  - `CREATE INDEX IF NOT EXISTS container_samples_name_ts ON container_samples (name, ts);`

#### Models

- Sem ORM; tipos TypeScript em `shared/service/forecast.ts` (`ForecastPoint`, `ForecastResult`, `ForecastOptions`) e `web/src/lib/types.ts` (`MachinePeriod`, `ForecastSeries`, `StatsItems`).

#### Controllers e casos de uso

- `statsHistory(db, query, nowMs)`: aceita `period` (`24h`, `48h`, `72h`, `7d`) além de `from`, `to`, `step`.
- `statsForecast(db, query, nowMs)`: agrega até 7 dias em buckets horários, identifica capacidade para `disk_used:<mount>` / `mem_used` / `swap_used` e chama `computeForecast`.
- `statsItems(db, dockerEnabled, nowMs)`: lista montagens, interfaces e contêineres Docker vistos nos últimos 7 dias com a última amostra de cada um.

#### Views e experiência

- Web: 7 submenus em Máquina na sidebar (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres, Processos). Cada seção de recurso tem faixa de resumo ao vivo, seletor de período (`24 h`, `48 h`, `72 h`, `Semana`) e `ForecastChart` em SVG próprio com divisor "Agora" e projeção tracejada + faixa.
- TUI: barra de seções na tela Máquina (`Visão geral`, `CPU e load`, `Memória`, `Disco`, `Rede`, `Contêineres`), alternância por `[` / `]` e período por `p` (`24h`, `48h`, `72h`, `7d`), mantendo a Visão geral completa na abertura.

#### Queries e repositórios

- `SELECT mount, device, size_bytes, used_bytes, avail_bytes FROM disk_samples` usando o último `ts` por montagem via índice `disk_samples_mount_ts`.
- `SELECT iface, rx_bps, tx_bps FROM net_samples` usando índice `net_samples_iface_ts`.
- `SELECT name, image, state, cpu_pct, mem_used, mem_limit, ts FROM container_samples` agrupado pelo maior `ts` por `name` via índice `container_samples_name_ts`.

#### Jobs e processamento assíncrono

- O coletor existente (`shared/service/collector.ts`) já roda em timer alinhado ao minuto (`60 s`) e aplica retenção de 7 dias + `PRAGMA incremental_vacuum` horário.

#### Estrutura de arquivos

- `migrations/service/0005_history_indexes.ts` (novo)
- `migrations/service/index.ts` (alterado)
- `shared/service/forecast.ts` (novo)
- `shared/service/api/routes/stats.ts` (alterado)
- `shared/service/api/openapi.ts` (alterado)
- `shared/service/mcp-http/tools.ts` (alterado)
- `shared/tui/machine.ts`, `shared/tui/i18n.ts`, `shared/parity.ts` (alterados)
- `web/src/app/modules.ts`, `web/src/lib/types.ts`, `web/src/lib/api.ts`, `web/src/i18n/web-messages.ts`, `web/src/styles/app.css` (alterados)
- `web/src/modules/machine/ForecastChart.tsx` (novo)
- `web/src/modules/machine/MachinePage.tsx` (alterado)
- `web/dev/preview.ts` (alterado para servir 7 dias de exemplo no preview)
- `viewspec/machine/VIEWSPEC.md` (novo/atualizado)
- Manuais em `linux/docs/`, `server/docs/`, `omarchy/docs/`, `remote/docs/` e `docs/user/12-servico-web-api-e-mcp.md`.

### 9. Modelo de dados

#### Entidades

As tabelas de séries já existem desde a migration `0001_metrics`:

- `samples` (`ts`, `cpu_pct`, `load1`, `load5`, `load15`, `mem_used`, `mem_total`, `swap_used`, `swap_total`, `uptime_sec`)
- `disk_samples` (`ts`, `mount`, `device`, `fs_type`, `size_bytes`, `used_bytes`, `avail_bytes`, `read_bps`, `write_bps`) + índice `disk_samples_mount_ts (mount, ts)`
- `net_samples` (`ts`, `iface`, `rx_bps`, `tx_bps`, `rx_total`, `tx_total`) + índice `net_samples_iface_ts (iface, ts)`
- `container_samples` (`ts`, `container_id`, `name`, `image`, `state`, `cpu_pct`, `mem_used`, `mem_limit`, `net_rx_bps`, `net_tx_bps`, `blk_read_bps`, `blk_write_bps`) + índice `container_samples_name_ts (name, ts)`

#### Estados e transições

- Estado da projeção: `insufficient_data` (< 6 h de histórico) → `ok` (>= 6 h, linear Theil-Sen; >= 48 h, Theil-Sen + sazonalidade diária de 24 h).

#### Migração e retenção

- Retenção: 7 dias (`RETENTION_SECONDS = 604_800`), aplicada na mesma transação de `insertCycle`.
- **Estimativa de tamanho do banco por dia** (1.440 ciclos/dia):
  - `samples`: ~96 B/linha → ~138 KB/dia (~0,97 MB em 7 dias).
  - `disk_samples` (3 montagens): ~130 B/linha + ~48 B índice → ~770 KB/dia (~5,4 MB em 7 dias).
  - `net_samples` (3 interfaces): ~96 B/linha + ~44 B índice → ~605 KB/dia (~4,2 MB em 7 dias).
  - `docker_samples`: ~80 B/linha → ~115 KB/dia (~0,8 MB em 7 dias).
  - `container_samples` (10 contêineres ativos): ~180 B/linha + ~56 B índice → ~3,4 MB/dia (~23,8 MB em 7 dias).
  - **Total estimado**: ~1,5 MB/dia sem Docker (~10,5 MB em 7 dias) e ~5,0 MB/dia com 10 contêineres ativos (~35 MB em 7 dias).

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: página Máquina com submenus na web e tela Máquina com seções e períodos na TUI.

#### Stack e convenções de interface

React 19 + Tailwind 4 + tokens dos 21 temas (`web/src/styles/app.css`), Space Grotesk nos títulos, Inter no corpo, JetBrains Mono em números (`num`), SVG próprio para gráficos (`hallmark/references/data-viz.md`), sem biblioteca externa de gráficos. Na TUI, OpenTUI + Termfy seguindo `/home/luizeof/hub/TUI.md`.

#### Telas e responsabilidades

- `/machine` (**Visão geral**): faixa de resumo ao vivo (CPU, Load, Memória, Swap, Temperatura, Uptime) + fatos do sistema + links diretos para as seções.
- `/machine/cpu` (**CPU e load**): resumo ao vivo + gráfico histórico e projeção 48 h de CPU % e Load (1, 5, 15) + barras por núcleo (`Bars`).
- `/machine/memory` (**Memória**): resumo ao vivo de RAM e Swap + gráfico histórico e projeção 48 h de Memória (%) e Swap (%).
- `/machine/storage` (**Disco**): seletor de montagem + gráfico histórico e projeção 48 h de uso do disco com aviso de data estimada de disco cheio + tabelas de Armazenamento e I/O de disco.
- `/machine/network` (**Rede**): seletor de interface + gráfico histórico e projeção 48 h de RX e TX (bytes/s) + tabelas de Rede ao vivo e Endereços.
- `/machine/containers` (**Contêineres**): seletor de contêiner Docker pelo nome + gráfico histórico e projeção 48 h de CPU % e Memória + tabela de contêineres registrados; `EmptyState` quando Docker estiver desligado.
- `/machine/processes` (**Processos**): tabela ao vivo de processos por CPU e RAM.

#### Fluxo de informação e navegação

Sidebar → Máquina → filhos (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres, Processos). O período selecionado (`24h`, `48h`, `72h`, `7d`) fica na URL (`?period=24h`) e persiste ao trocar de visão dentro de Máquina.

#### Menus e navegação principal

`VIEWS.machine` em `web/src/app/modules.ts` mapeia o menu **Máquina** na sidebar para os 7 itens filhos e seus destinos:

| Item do menu | Destino (rota) |
| --- | --- |
| Visão geral | `/machine` |
| CPU e load | `/machine/cpu` |
| Memória | `/machine/memory` |
| Disco | `/machine/storage` |
| Rede | `/machine/network` |
| Contêineres | `/machine/containers` |
| Processos | `/machine/processes` |

Na TUI, a barra de seções no topo da tela Máquina lista as mesmas seções com atalhos `[` / `]` e `p` para o período.

#### Formulários e ações

Sem formulários de escrita; apenas controles de leitura (`Segmented` para período e métrica/sub-item, botão de tentar novamente em erro).

#### Composição e disposição

Layout fluido (`data-layout="fluid"`), grade de 12 colunas em desktop, `SummaryStrip` no topo seguido do `Panel` com `ForecastChart` e tabela de apoio.

#### Blocos React e componentes selecionados

`PageHeader`, `SummaryStrip`, `Panel`, `PanelHeader`, `Segmented`, `DataGrid`, `Facts`, `Bars`, `RegionState`, `EmptyState`, `ErrorNote`, `Skeleton` (já existentes) + novo `ForecastChart` (`web/src/modules/machine/ForecastChart.tsx`).

#### Estados e acessibilidade

Carregando (`Skeleton`), vazio (`EmptyState`), erro (`ErrorNote` com retry), projeção insuficiente (aviso textual honesto), Docker desligado (`EmptyState` com link para Configurações). SVG com `role="img"` e `aria-label` descritivo; números tabulares; contraste WCAG 2.2 AA nos 21 temas; respeito a `prefers-reduced-motion`.

#### Contrato CRUD

A tela usa `PageHeader` e `DataGrid` (com `ID` estável por montagem, interface, nome de contêiner ou PID). Ações de criar, editar e apagar não se aplicam porque Máquina é uma superfície de observabilidade somente leitura; ações de gestão de contêineres continuam no módulo Docker (`/docker`).

#### Revisão visual durante o desenvolvimento

Capturas via Playwright em 390 px, 1366 px e 1920 px, Marinho escuro e claro, da Visão geral e de uma seção com projeção (Disco/CPU), servidas por `web/dev/preview.ts` com 7 dias de dados de exemplo, conferindo bordas, espaçamentos, margens, padding, tipografia (Space Grotesk, Inter e JetBrains Mono tabular), contraste, alinhamento e ausência de overflow horizontal antes de fechar a entrega.

#### APIs expostas

- `GET /api/v1/stats/history?metric=<m>&period=24h|48h|72h|7d` (ou `from`, `to`, `step`) — compatível com o contrato anterior.
- `GET /api/v1/stats/forecast?metric=<m>&horizon=48` — retorna `{ metric, status, method, horizon_hours, available_hours, min_hours, slope_per_day, capacity?, full_at?, days_to_full?, growth_per_day?, points: [{ at, value, low, high }] }`.
- `GET /api/v1/stats/items` — retorna `{ docker_enabled, mounts, interfaces, containers }`.

#### APIs externas utilizadas

Nenhuma nova; Docker Engine API local via socket Unix já usada pelo coletor.

#### Documentação das APIs consultadas

`shared/service/api/openapi.ts` (geração automática a partir de `ApiRoute`).

#### Eventos e outros contratos

- WebSocket `/api/v1/live` tópico `stats` continua emitindo leituras a cada 2 s; o cliente atualiza os indicadores e o ponto "Agora" do gráfico.
- MCP HTTP: novas tools `stats_forecast` e `stats_items` em `shared/service/mcp-http/tools.ts`.

### 11. Estratégia TDD

#### Evidência RED-GREEN-REFACTOR

- Fase 1 escreve testes antes da implementação cobrindo migration `0005`, motor de projeção (`forecast.ts`), rotas `/stats/forecast`, `/stats/items` e `period` em `/stats/history`, tools MCP, `MachinePage` com submenus/períodos/projeção e `machineScreen` na TUI.
- Cada lote roda os testes em RED, implementa o mínimo limpo até GREEN e refatora mantendo `tsc --noEmit` limpo.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, NFR-002 | AC-001 | Integração | `bun test shared/tests/service-db.test.ts shared/tests/machine-history-forecast.test.ts` | Passed (`service-db.test.ts` 3 pass, `machine-history-forecast.test.ts` 9 pass, 0 fail) |
| US-001, FR-001, FR-002, NFR-002 | AC-002 | Integração | `bun test shared/tests/machine-history-forecast.test.ts` | Passed (`bun test shared/tests/machine-history-forecast.test.ts`, 9 pass, 0 fail) |
| US-002, FR-003, FR-004, FR-005, NFR-003 | AC-003 | Integração | `bun test shared/tests/machine-history-forecast.test.ts` | Passed (`bun test shared/tests/machine-history-forecast.test.ts`, 9 pass, 0 fail) |
| US-002, FR-003, FR-004, NFR-003 | AC-004 | Integração | `bun test shared/tests/machine-history-forecast.test.ts` | Passed (`bun test shared/tests/machine-history-forecast.test.ts`, 9 pass, 0 fail) |
| US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 | AC-005 | Integração | `bun test shared/tests/machine-history-forecast.test.ts` | Passed (`bun test shared/tests/machine-history-forecast.test.ts`, 9 pass, 0 fail) |
| US-001, US-002, FR-002, FR-005, NFR-001 | AC-006 | Integração | `bun test shared/tests/machine-history-forecast.test.ts` | Passed (`bun test shared/tests/machine-history-forecast.test.ts`, 9 pass, 0 fail) |
| US-003, FR-006, FR-007, FR-008, NFR-004 | AC-007 | Integração | `bun test web/tests/modules/machine.test.tsx web/tests/modules/machine-history.test.tsx` | Passed (`machine.test.tsx` 3 pass, `machine-history.test.tsx` 3 pass, 0 fail) |
| US-003, FR-006, FR-007, FR-008, NFR-004 | AC-008 | Integração | `bun test web/tests/modules/machine-history.test.tsx` | Passed (`machine-history.test.tsx` 3 pass, 0 fail) |
| US-004, FR-009, NFR-005 | AC-009 | Integração | `bun test shared/tests/tailscale-machine.test.ts shared/tests/tui-matrix.test.ts shared/tests/parity.test.ts` | Passed (`tailscale-machine.test.ts` 10 pass, `tui-matrix.test.ts` 5 pass, `parity.test.ts` 3 pass, 0 fail) |
| US-004, FR-004, FR-005, FR-010, NFR-005 | AC-010 | Contrato | `bun test shared/tests/machine-history-forecast.test.ts shared/tests/service-api-openapi.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/docs-coverage.test.ts shared/tests/service-docs-chapter.test.ts` | Passed (OpenAPI 3 pass, MCP 8 pass, docs-coverage 20 pass, service-docs-chapter 12 pass, 0 fail) |
| US-003, FR-006, FR-007, FR-008, NFR-004 | AC-011 | Integração | `bun test web/tests/modules/machine-history.test.tsx` | Passed (`machine-history.test.tsx` 3 pass, 0 fail) |
| US-004, FR-009, FR-010, NFR-005 | AC-012 | Contrato | `bun test shared/tests/parity.test.ts shared/tests/docs-coverage.test.ts` | Passed (`parity.test.ts` 3 pass, `docs-coverage.test.ts` 20 pass, 0 fail) |
| US-003, FR-007, FR-011, FR-012, NFR-004 | AC-013 | Integração | `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` | Passed (`machine-history.test.tsx` 6 pass, `dashboard.test.tsx` 6 pass, 0 fail) |
| US-003, FR-007, FR-011, FR-012, NFR-004 | AC-014 | Integração | `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` | Passed (`machine-history.test.tsx` 6 pass, `dashboard.test.tsx` 6 pass, 0 fail) |
| US-004, FR-009, FR-013, NFR-005 | AC-015 | Integração | `bun test shared/tests/machine-history-forecast.test.ts shared/tests/tui-matrix.test.ts` | Passed (`machine-history-forecast.test.ts` 12 pass, `tui-matrix.test.ts` 5 pass, 0 fail) |
| US-003, FR-011, FR-012, NFR-004 | AC-016 | Integração | `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` | Passed (`machine-history.test.tsx` 6 pass, 0 fail) |
| US-004, FR-009, FR-013, NFR-005 | AC-017 | Integração | `bun test shared/tests/machine-history-forecast.test.ts shared/tests/tui-matrix.test.ts` | Passed (`machine-history-forecast.test.ts` 12 pass, `tui-matrix.test.ts` 5 pass, 0 fail) |
| US-004, FR-010, FR-013, NFR-005 | AC-018 | Contrato | `bun test shared/tests/docs-coverage.test.ts` | Passed (`bun run docs:coverage` 100% nas 7 edições em pt-BR e en) |

### 13. Validações

#### Gate do Ato I — Definição

- `Definition Gate`: Passed (`specsfy gate spec 0059 --allow-draft`, 0 erros, 0 avisos, 4 US, 13 FR, 5 NFR, 18 AC, 7 DEC).

#### Gate do Ato II — Plano

- `Plan Gate`: Passed (2026-12-09; T015–T020 executadas em RED antes de T021–T023).

#### Gate do Ato III — Entrega

- `Delivery Gate`: Passed (2026-12-09).
  - Evidências anteriores de T001–T014 preservadas.
  - Pontos de dados na web (`SeriesPoints`, `ForecastChart`, `HistoryChart`, `Sparkline`): marcadores sólidos no histórico e vazados na projeção, controle de amostragem acima de 60 pontos (histórico) e 24 pontos (projeção), linha guia vertical, navegação por ponteiro e teclado (`ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, `End`, `Escape`) e tooltip acessível com item, valor, unidade, faixa e horário.
  - Paridade TUI Máquina (`shared/tui/machine.ts`, `shared/tui/i18n.ts`): último valor, mínimo e máximo do período por item com marcadores `•` e `◦` em 80×24, 100×30 e 130×40; `bun run screenshots` atualizado (390 quadros).
  - Revisão visual Playwright em 390, 1366 e 1920 px (24 h e Semana, CPU, Disco e Histórico da Home) salva em `/tmp/claude-1001/s/553913721093/scratchpad/pontos/` com 0 overflow e 0 erros.
  - `bun run docs:coverage` em 100% nas 7 edições (pt-BR e en); `bun run validate` verde (1662 pass, 0 fail, 9 skip, `dist/setupvibe` compilado).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Escrever caso RED de migration 0005 e índices por item em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-001, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler AC-001 na seção 6 e `migrations/service/index.ts`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-001` validando migration `0005_history_indexes` em banco temporário.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Conferir preservação de dados anteriores.

- [x] T002 [P] [TEST] [TDD] [US-001] Escrever caso RED de coleta minuto a minuto e retenção de 7 dias em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-002, US-001, FR-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler AC-002 e `shared/service/collector.ts`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-002` para gravação por minuto e retenção na mesma transação.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Garantir cobertura de contêineres pelo nome.

- [x] T003 [P] [TEST] [TDD] [US-002] Escrever caso RED de projeção 48 h, banda de incerteza e disco cheio em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-003, US-002, FR-003, FR-004, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler AC-003 e DEC-001.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-003` para `computeForecast` e `GET /api/v1/stats/forecast`.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Validar `low <= value <= high` e `full_at`.

- [x] T004 [P] [TEST] [TDD] [US-002] Escrever caso RED de projeção honesta com menos de 6 h de histórico em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-004, US-002, FR-003, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler AC-004 e DEC-002.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-004` esperando `status: "insufficient_data"` e `points: []`.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Confirmar ausência de pontos fabricados.

- [x] T005 [P] [TEST] [TDD] [US-001] Escrever caso RED de períodos 24 h / 48 h / 72 h / Semana em `/api/v1/stats/history` em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-005, US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler AC-005 e `shared/service/api/routes/stats.ts`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-005` cobrindo `period=24h|48h|72h|7d` e erro 400.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Conferir compatibilidade com `from`/`to`/`step`.

- [x] T006 [P] [TEST] [TDD] [US-001] Escrever caso RED de catálogo de itens `/api/v1/stats/items` em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-006, US-001, US-002, FR-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-006.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0059 AC-006` validando `mounts`, `interfaces`, `containers` e `docker_enabled`.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Garantir retorno rápido por índice.

- [x] T007 [P] [TEST] [TDD] [US-003] Escrever casos RED da página Máquina na web (submenus, períodos, projeção, WebSocket, Docker desligado e responsividade) em `web/tests/modules/machine-history.test.tsx` — Refs: AC-007, AC-008, AC-011, US-003, FR-006, FR-007, FR-008, NFR-004 — Depends: none
  - [x] **PREP**: Ler AC-007, AC-008, AC-011 e `web/tests/modules/machine.test.tsx`.
  - [x] **EXECUTE**: Escrever casos `SPECSFY: SPEC-0059 AC-007`, `AC-008`, `AC-011`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine-history.test.tsx` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Cobrir também WebSocket desconectado.

- [x] T008 [P] [TEST] [TDD] [US-004] Escrever casos RED de paridade TUI, OpenAPI, MCP e documentação em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-009, AC-010, AC-012, US-004, FR-004, FR-005, FR-009, FR-010, NFR-005 — Depends: none
  - [x] **PREP**: Ler AC-009, AC-010, AC-012.
  - [x] **EXECUTE**: Escrever casos `SPECSFY: SPEC-0059 AC-009`, `AC-010`, `AC-012`.
  - [x] **VERIFY**: Rodar o teste em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrar saída RED na seção 11.
  - [x] **IMPROVE**: Conferir ferramentas MCP `stats_forecast` e `stats_items`.

#### Fase 2 — US-001 e US-002 Banco, projeção, API e MCP (P1)

- [x] T009 [CODE] [MIGRATION] [US-001] Criar `migrations/service/0005_history_indexes.ts`, registrar em `migrations/service/index.ts`, aplicar em banco de teste e atualizar `.specsfy/DATABASE.md` — Refs: AC-001, AC-002, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T005
  - [x] **PREP**: Ler `migrations/service/index.ts` e `.specsfy/DATABASE.md`.
  - [x] **EXECUTE**: Implementar `0005_history_indexes.ts` com os 3 índices compostos, aplicar em banco de teste e atualizar `.specsfy/DATABASE.md`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-db.test.ts shared/tests/machine-history-forecast.test.ts`.
  - [x] **VISUAL**: Não aplicável: tarefa de esquema SQLite.
  - [x] **EVIDENCE**: Registrar consulta `sqlite_master` dos índices no banco de teste.
  - [x] **IMPROVE**: Confirmar zero toque no `service.db` real.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-001","AC-002","US-001","FR-001","NFR-001","NFR-002"],"files":["migrations/service/0005_history_indexes.ts","migrations/service/index.ts",".specsfy/DATABASE.md"],"commands":[{"run":"bun test shared/tests/service-db.test.ts shared/tests/machine-history-forecast.test.ts","exit":0},{"run":"SETUPVIBE_HOME=node_modules/.tmp-m0059 bun main.ts server service status --json","exit":0}]} -->

- [x] T010 [CODE] [US-002] Implementar motor de projeção de 48 h em `shared/service/forecast.ts` — Refs: AC-003, AC-004, US-002, FR-003, NFR-003 — Depends: T003, T004, T005
  - [x] **PREP**: Ler DEC-001 e DEC-002.
  - [x] **EXECUTE**: Implementar `computeForecast` com Theil-Sen, sazonalidade diária 24 h, banda MAD e estimativa `full_at`.
  - [x] **VERIFY**: Rodar testes de projeção em GREEN.
  - [x] **VISUAL**: Não aplicável: módulo de cálculo no servidor.
  - [x] **EVIDENCE**: Registrar saída GREEN na seção 11.
  - [x] **IMPROVE**: Garantir determinismo e clamp de limites.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-003","AC-004","US-002","FR-003","NFR-003"],"files":["shared/service/forecast.ts"],"commands":[{"run":"bun test shared/tests/machine-history-forecast.test.ts","exit":0}]} -->

- [x] T011 [CODE] [US-002] Estender `shared/service/api/routes/stats.ts`, atualizar `shared/service/api/openapi.ts` e adicionar tools MCP `stats_forecast` e `stats_items` em `shared/service/mcp-http/tools.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-010, US-001, US-002, US-004, FR-002, FR-004, FR-005, NFR-001, NFR-003 — Depends: T005, T006, T008, T009, T010
  - [x] **PREP**: Ler `shared/service/api/routes/stats.ts` e `shared/service/mcp-http/tools.ts`.
  - [x] **EXECUTE**: Adicionar `period` em `/stats/history`, criar `/stats/forecast` e `/stats/items`, atualizar OpenAPI e MCP.
  - [x] **VERIFY**: Rodar testes de serviço, API, OpenAPI e MCP em GREEN.
  - [x] **VISUAL**: Não aplicável: API e MCP.
  - [x] **EVIDENCE**: Registrar saída GREEN.
  - [x] **IMPROVE**: Manter compatibilidade com a Home.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-003","AC-004","AC-005","AC-006","AC-010","US-001","US-002","US-004","FR-002","FR-004","FR-005","NFR-001","NFR-003"],"files":["shared/service/api/routes/stats.ts","shared/service/api/openapi.ts","shared/service/mcp-http/tools.ts"],"commands":[{"run":"bun test shared/tests/machine-history-forecast.test.ts shared/tests/service-api-openapi.test.ts shared/tests/service-mcp-tools.test.ts","exit":0}]} -->

#### Fase de interface — US-003 e US-004 Web e TUI (P1)

- [x] T012 [CODE] [US-003] Implementar submenus, `ForecastChart`, `MachinePage.tsx`, i18n, bloco CSS `spec 0059` e dados de 7 dias em `web/dev/preview.ts` — Refs: AC-007, AC-008, AC-011, US-003, FR-006, FR-007, FR-008, NFR-004 — Depends: T007, T011
  - [x] **PREP**: Ler `DESIGNSYSTEM.MD`, `VIEWSPEC.md` e `hallmark/references/data-viz.md`.
  - [x] **EXECUTE**: Atualizar `modules.ts`, `types.ts`, `api.ts`, `web-messages.ts`, `app.css`, criar `ForecastChart.tsx` e atualizar `MachinePage.tsx` e `preview.ts`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine.test.tsx web/tests/modules/machine-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas Playwright em 390, 1366 e 1920 px, Marinho escuro e claro.
  - [x] **EVIDENCE**: Registrar saída GREEN e capturas.
  - [x] **IMPROVE**: Garantir zero cor literal e zero overflow horizontal.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-007","AC-008","AC-011","US-003","FR-006","FR-007","FR-008","NFR-004"],"files":["web/src/modules/machine/ForecastChart.tsx","web/src/modules/machine/MachinePage.tsx","web/src/app/modules.ts","web/src/lib/api.ts","web/src/lib/types.ts","web/src/i18n/web-messages.ts","web/src/styles/app.css","web/dev/preview.ts"],"commands":[{"run":"bun test web/tests/modules/machine.test.tsx web/tests/modules/machine-history.test.tsx","exit":0}]} -->

- [x] T013 [CODE] [US-004] Implementar paridade na TUI em `shared/tui/machine.ts`, `shared/tui/i18n.ts` e `shared/parity.ts` e atualizar quadros de referência — Refs: AC-009, AC-012, US-004, FR-009, NFR-005 — Depends: T008, T011, T018, T019, T024
  - [x] **PREP**: Ler `/home/luizeof/hub/TUI.md` e `shared/tui/machine.ts`.
  - [x] **EXECUTE**: Adicionar seções, seletor de período, gráfico textual com projeção 48 h e atualizar `shared/parity.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-machine.test.ts shared/tests/parity.test.ts shared/tests/tui-matrix.test.ts` e `bun run screenshots`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros renderizados da TUI em 80×24 a 200×60.
  - [x] **EVIDENCE**: Registrar saída GREEN e screenshots atualizados.
  - [x] **IMPROVE**: Garantir limpeza do timer em `onLeave`.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-009","AC-012","US-004","FR-009","NFR-005"],"files":["shared/tui/machine.ts","shared/tui/i18n.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/tailscale-machine.test.ts shared/tests/parity.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

#### Fase final — Qualidade e documentação

- [x] T014 [TEST] [US-004] Atualizar manuais das edições com serviço (pt-BR e en), `docs/user/12-servico-web-api-e-mcp.md` e `viewspec/machine/VIEWSPEC.md` e rodar verificação final — Refs: AC-010, AC-012, US-004, FR-010, NFR-005 — Depends: T012, T013
  - [x] **PREP**: Ler `setupvibe-docs` e `docs/user/12-servico-web-api-e-mcp.md`.
  - [x] **EXECUTE**: Atualizar manuais sem travessão, `viewspec/machine/VIEWSPEC.md` e rodar toda a matriz de verificação (tsc, testes, `docs:coverage` 100%, sloplint, Playwright).
  - [x] **VERIFY**: Confirmar `bun run docs:coverage` em 100%, sloplint sem FAIL e todos os testes verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas finais em `/tmp/claude-1001/s/553913721093/scratchpad/maquina/`.
  - [x] **EVIDENCE**: Registrar resultados na seção 13 e gerar relatório final.
  - [x] **IMPROVE**: Conferir que nenhum arquivo proibido foi tocado.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-010","AC-012","US-004","FR-010","NFR-005"],"files":["docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun test shared/tests/docs-coverage.test.ts shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

#### Fase 3 — Pontos de dados nos gráficos (Web e TUI)

- [x] T015 [P] [TEST] [TDD] [US-003] Escrever caso RED de marcadores sólidos no histórico e vazados na projeção em `web/tests/modules/machine-history.test.tsx` — Refs: AC-013, US-003, FR-007, FR-011, FR-012, NFR-004 — Depends: none
  - [x] **PREP**: Ler AC-013, `ForecastChart.tsx` e `HistoryChart.tsx`.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-013` cobrindo pontos de histórico (`data-point-kind="history"`) e projeção (`data-point-kind="forecast"`) em Máquina e na Home.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado (7 fail antes da implementação) e GREEN após T021.
  - [x] **IMPROVE**: Garantir distinção visual sem depender só de cor.

- [x] T016 [P] [TEST] [TDD] [US-003] Escrever caso RED de interação por mouse e teclado, linha guia vertical e tooltip acessível em `web/tests/modules/machine-history.test.tsx` e `web/tests/dashboard.test.tsx` — Refs: AC-014, US-003, FR-007, FR-011, FR-012, NFR-004 — Depends: none
  - [x] **PREP**: Ler AC-014 e requisitos de acessibilidade.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-014` cobrindo `ArrowLeft`, `ArrowRight`, `Home`, `End`, `Escape`, linha guia (`data-chart-guide`) e tooltip (`role="tooltip"`).
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado e GREEN após T021.
  - [x] **IMPROVE**: Conferir item, valor com unidade e horário no tooltip.

- [x] T017 [P] [TEST] [TDD] [US-003] Escrever caso RED de controle de densidade em séries longas (Semana/24 h) em `web/tests/modules/machine-history.test.tsx` — Refs: AC-016, US-003, FR-011, FR-012, NFR-004 — Depends: none
  - [x] **PREP**: Ler AC-016 e DEC-006.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-016` validando amostragem `data-chart-sampling="sampled"` acima de 60 pontos com todos os pontos alcançáveis pelo teclado/cursor.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine-history.test.tsx` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado e GREEN após T021.
  - [x] **IMPROVE**: Verificar inclusão do primeiro e último ponto.

- [x] T018 [P] [TEST] [TDD] [US-004] Escrever caso RED de resumo último/mín/máx e marcadores `•`/`◦` na TUI Máquina em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-015, US-004, FR-009, FR-013, NFR-005 — Depends: none
  - [x] **PREP**: Ler AC-015 e `shared/tui/machine.ts`.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-015` validando último, mínimo e máximo por item e marcadores de ponto.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado (`TypeError: formatSeriesStats is not a function`) e GREEN após T022.
  - [x] **IMPROVE**: Cobrir CPU, memória, disco, rede e contêineres.

- [x] T019 [P] [TEST] [TDD] [US-004] Escrever caso RED de layout TUI Máquina em 80×24, 100×30 e 130×40 em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-017, US-004, FR-009, FR-013, NFR-005 — Depends: none
  - [x] **PREP**: Ler AC-017 e `shared/tests/tui-matrix.test.ts`.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-017` garantindo encaixe sem corte em 80×24, 100×30 e 130×40.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado e GREEN após T022.
  - [x] **IMPROVE**: Validar pt-BR e en.

- [x] T020 [P] [TEST] [TDD] [US-004] Escrever caso RED de documentação e paridade de pontos de dados em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-018, US-004, FR-010, FR-013, NFR-005 — Depends: none
  - [x] **PREP**: Ler AC-018 e manuais de Máquina.
  - [x] **EXECUTE**: Escrever caso `SPECSFY: SPEC-0059 AC-018` verificando menção aos pontos de dados e resumo na TUI nos manuais.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts` em RED.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: RED observado e GREEN após T023.
  - [x] **IMPROVE**: Conferir pt-BR e en.

- [x] T024 [P] [TEST] [TDD] [US-004] Escrever caso TDD de quadros de referência da TUI e paridade sem regressão em `shared/tests/machine-history-forecast.test.ts` — Refs: AC-012, US-004, FR-009, FR-010, NFR-005 — Depends: none
  - [x] **PREP**: Ler AC-012 e os quadros de referência da TUI em `shared/tests/machine-history-forecast.test.ts`.
  - [x] **EXECUTE**: Garantir marcador `SPECSFY: SPEC-0059 AC-012` no caso de paridade e quadros da TUI em `shared/tests/machine-history-forecast.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts`.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste.
  - [x] **EVIDENCE**: Registrado GREEN após T013.
  - [x] **IMPROVE**: Manter paridade entre TUI e web coberta por teste.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-012","US-004","FR-009","FR-010","NFR-005"],"files":["shared/tests/machine-history-forecast.test.ts"],"commands":[{"run":"bun test shared/tests/machine-history-forecast.test.ts","exit":0}]} -->

- [x] T021 [CODE] [US-003] Implementar `SeriesPoints` e atualizar `ForecastChart.tsx`, `HistoryChart.tsx`, `Sparkline.tsx`, `MachinePage.tsx`, `web-messages.ts` e `app.css` com pontos de dados, controle de densidade, linha guia e tooltip acessível — Refs: AC-013, AC-014, AC-016, US-003, FR-007, FR-011, FR-012, NFR-004 — Depends: T015, T016, T017
  - [x] **PREP**: Ler `hallmark/references/data-viz.md`, `DESIGNSYSTEM.MD`, `ForecastChart.tsx` e `HistoryChart.tsx`.
  - [x] **EXECUTE**: Criar `web/src/components/viz/SeriesPoints.tsx` e integrar em `ForecastChart`, `HistoryChart`, `Sparkline` e `MachinePage` com tokens e `prefers-reduced-motion`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx` em GREEN.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas 9 capturas Playwright em 390, 1366 e 1920 px (24 h e Semana, CPU, Disco e Histórico da Home), 0 overflow, 0 erros, ajuste fino no limite estático da projeção (24 pontos) aplicado e recapturado.
  - [x] **EVIDENCE**: 15 pass / 0 fail em `machine-history.test.tsx`, `machine.test.tsx` e `dashboard.test.tsx`; capturas em `/tmp/claude-1001/s/553913721093/scratchpad/pontos/`.
  - [x] **IMPROVE**: Confirmado zero cor literal, círculos perfeitos sem distorção elíptica e zero overflow horizontal.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-013","AC-014","AC-016","US-003","FR-007","FR-011","FR-012","NFR-004"],"files":["web/src/components/viz/SeriesPoints.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/modules/machine/MachinePage.tsx","web/src/components/viz/Sparkline.tsx","web/src/i18n/web-messages.ts","web/src/styles/app.css"],"commands":[{"run":"bun test web/tests/modules/machine-history.test.tsx web/tests/dashboard.test.tsx","exit":0}]} -->

- [x] T022 [CODE] [US-004] Implementar resumo último/mín/máx e marcadores de ponto (`•`/`◦`) por item em `shared/tui/machine.ts` e `shared/tui/i18n.ts` — Refs: AC-015, AC-017, US-004, FR-009, FR-013, NFR-005 — Depends: T018, T019, T020
  - [x] **PREP**: Ler `shared/tui/machine.ts` e `shared/tui/i18n.ts`.
  - [x] **EXECUTE**: Adicionar resumo último/mín/máx e marcadores de ponto por item nas seções de `machineScreen`, respeitando 80×24, 100×30 e 130×40.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machine-history-forecast.test.ts shared/tests/tui-matrix.test.ts` em GREEN e `bun run screenshots`.
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nos quadros 80×24, 100×30 e 130×40 (390 screenshots atualizados).
  - [x] **EVIDENCE**: `machine-history-forecast.test.ts` (12 pass), `tui-matrix.test.ts` (5 pass), `bun run screenshots` exit 0.
  - [x] **IMPROVE**: Paridade documentada com o tooltip da web.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-015","AC-017","US-004","FR-009","FR-013","NFR-005"],"files":["shared/tui/machine.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/machine-history-forecast.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

- [x] T023 [TEST] [US-004] Atualizar `INTERFACE.md`, manuais das edições que descrevem a Máquina (pt-BR e `en/`), rodar `bun run docs:coverage` em 100% e `bun run validate` — Refs: AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, US-004, FR-010, FR-011, FR-012, FR-013, NFR-004, NFR-005 — Depends: T021, T022
  - [x] **PREP**: Ler manuais de Máquina em `linux/docs/`, `server/docs/`, `omarchy/docs/`, `remote/docs/` e `INTERFACE.md`.
  - [x] **EXECUTE**: Documentar pontos de dados, tooltip e paridade TUI nos manuais (pt-BR e en), `docs/user/12-servico-web-api-e-mcp.md` e `INTERFACE.md`, e rodar validações finais.
  - [x] **VERIFY**: Confirmado `bun run docs:coverage` em 100% e `bun run validate` verde (1662 pass, 0 fail).
  - [x] **VISUAL**: Conferidas bordas, espaçamentos, margens, padding e tipografia nas capturas finais em `/tmp/claude-1001/s/553913721093/scratchpad/pontos/`.
  - [x] **EVIDENCE**: `bun run docs:coverage` 100%, `bun run validate` exit 0, `assets.gen.ts` restaurado.
  - [x] **IMPROVE**: Nenhum arquivo proibido foi tocado.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","US-004","FR-010","FR-011","FR-012","FR-013","NFR-004","NFR-005"],"files":["INTERFACE.md","linux/docs/tui.md","linux/docs/en/tui.md","server/docs/tui.md","server/docs/en/tui.md","omarchy/docs/tui.md","omarchy/docs/en/tui.md","remote/docs/tui.md","remote/docs/en/tui.md","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

1. T001–T008 (Fase 1 RED TDD em paralelo)
2. T009 (`[MIGRATION]`) → T010 → T011 (Backend, API, OpenAPI e MCP GREEN)
3. T012 (Web Máquina) e T013 (TUI Máquina + screenshots)
4. T014 (Documentação 100%, verificação final, sloplint e capturas Playwright)
5. T015–T020 (Fase 3 RED TDD em paralelo para pontos de dados Web e TUI)
6. T021 (Web `SeriesPoints`, `ForecastChart`, `HistoryChart`, `Sparkline`, i18n, CSS) e T022 (TUI Máquina último/mín/máx e marcadores `•`/`◦`)
7. T023 (Manuais pt-BR/en, `INTERFACE.md`, capturas Playwright 390/1366/1920, `docs:coverage` 100% e `bun run validate`)

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Tabelas de séries criadas pela spec 0029 (`0001_metrics.ts`) e coletor de 60 s (`shared/service/collector.ts`).
- WebSocket `stats` da spec 0031 e submenus da spec 0046.

#### Riscos

- **Risco 1**: Crescimento do banco com muitos contêineres ativos → mitigado pela retenção de 7 dias na mesma transação, `PRAGMA incremental_vacuum` horário e índices compactos.
- **Risco 2**: Projeção ruidosa com picos pontuais de CPU → mitigado pelo estimador robusto de Theil-Sen (mediana das inclinações) e banda pelo MAD.
- **Risco 3**: Quebra de links ou testes existentes apontando para `/machine/storage`, `/machine/cpu`, `/machine/network` ou `/machine/processes` → mitigado preservando todas essas rotas.

#### Suposições

- O relógio do servidor é monotônico em segundos Unix (alinhado ao minuto pelo coletor).

### 17. Decisões

- **DEC-001**: Método de projeção de 48 h — regressão linear robusta (Theil-Sen) sobre buckets horários de até 7 dias, acrescida de perfil sazonal diário de 24 h quando houver >= 48 h de dados, com faixa de incerteza crescente via MAD (`z = 1.28`). Simples, determinístico, sem dependências externas e imune a picos isolados.
- **DEC-002**: Limiar mínimo de dados — mínimo de 6 horas de cobertura (pelo menos 6 buckets horários) para emitir projeção; abaixo disso retorna `status: "insufficient_data"` e `points: []`, garantindo zero dado inventado.
- **DEC-003**: Rotas dos submenus de Máquina — `/machine` (Visão geral), `/machine/cpu` (CPU e load), `/machine/memory` (Memória), `/machine/storage` (Disco), `/machine/network` (Rede), `/machine/containers` (Contêineres) e `/machine/processes` (Processos), preservando 100% de compatibilidade com a Home e testes existentes.
- **DEC-004**: Compatibilidade da API — `period` é opcional em `GET /api/v1/stats/history` sem alterar `from`/`to`/`step`; `/api/v1/stats/forecast` e `/api/v1/stats/items` são rotas novas acompanhadas pelas tools MCP `stats_forecast` e `stats_items`.
- **DEC-005**: Migration `0005_history_indexes` adiciona índices `(mount, ts)`, `(iface, ts)` e `(name, ts)` sem alterar tabelas existentes, acelerando consultas por item e catálogo em 7 dias.
- **DEC-006**: Pontos de dados na web — camada de marcadores circulares posicionados por porcentagem sobre o `<svg preserveAspectRatio="none">` (evitando distorção elíptica em 390, 1366 e 1920 px), sólidos para histórico (`bg-chart-1` com anel `border-raised`) e vazados para projeção (`bg-raised` com borda `border-chart-2`), com limiar de densidade de 60 amostras (acima disso exibe até 48 marcadores espaçados incluindo extremos, mantendo 100% das amostras acessíveis por mouse e teclado com linha guia vertical e tooltip acessível).
- **DEC-007**: Paridade TUI para pontos de dados — em vez de tooltip por ponteiro, a tela Máquina na TUI exibe por item o último valor, o mínimo e o máximo do período selecionado junto do gráfico de caracteres, marcando a série histórica com `•` e a projeção de 48 h com `◦`, preservando 80×24, 100×30 e 130×40.

### 18. Definition of Done

- [x] Migration `0005_history_indexes` aplicada em banco de teste e `.specsfy/DATABASE.md` atualizado.
- [x] Motor de projeção de 48 h, rotas `/stats/history?period=`, `/stats/forecast`, `/stats/items`, OpenAPI e MCP cobertos por testes verdes.
- [x] Página Máquina na web com 7 submenus, gráficos SVG com períodos 24 h / 48 h / 72 h / Semana, projeção de 48 h tracejada com faixa e tempo real via WebSocket.
- [x] Tela Máquina na TUI com paridade de seções, períodos, projeção e quadros de referência atualizados.
- [x] Manuais atualizados sem travessão e `bun run docs:coverage` em 100%.
- [x] `tsc --noEmit`, `tsc --noEmit -p web`, testes do serviço/API/paridade/Máquina/TUI, `tui-matrix.test.ts`, sloplint sem FAIL e capturas Playwright concluídas.
