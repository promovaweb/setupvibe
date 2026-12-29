# Especificação integrada: Logs ao vivo e ações de serviço do Docker Swarm na web, na TUI e no MCP

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0087 |
| Slug | 0087-swarm-logs-servicos |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-22T22:04:21.215Z |
| Effort rationale | Logs por SSE e na TUI, três ações de serviço, 17 tools do MCP com teste de paridade, docs pt-BR e en. |
| ClickUp Task | 17tr6jhm6eg |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (tela de logs e ações de serviço na web e na TUI) |
| Atualizada em | 2026-12-22 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O serviço web, a API e a TUI do SetupVibe só leem o Docker: informação do
Engine, contêineres, serviços do Swarm, redes, volumes e imagens. Ver o log de
um contêiner ou de um serviço exige abrir um terminal na máquina e rodar
`docker logs -f` ou `docker service logs -f`. Escalar, reiniciar ou remover um
serviço do Swarm também. O MCP, por stdio e por HTTP, não tem nenhuma tool de
Docker: as leituras e as ações de contêiner, imagem, volume e rede que a CLI e
a web já fazem ficam fora do alcance dos agentes.

#### Resultado desejado

Pela web, pela TUI e pelo MCP, a pessoa acompanha o log de um contêiner ou de
um serviço do Swarm em tempo real e escala, reinicia ou remove um serviço, com
plano, confirmação, progresso e resultado. As três superfícies chamam os
mesmos commands registrados. As leituras e ações de Docker que já existem
ganham as tools do MCP que faltam.

#### Métricas de sucesso

- Uma linha escrita por um contêiner aparece na tela de logs da web e da TUI
  em até 2 segundos.
- As 17 operações de Docker (6 leituras, logs, 4 ações de contêiner, 3 de
  serviço, 3 remoções de imagem, volume e rede) existem na CLI, na TUI, na web
  e no MCP, conferidas por um teste de paridade.
- Nenhuma ação de Docker roda pela web, pela TUI ou pelo MCP com a permissão
  de acesso ao Docker desligada.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: como o SetupVibe fala com o Docker hoje → pela Docker Engine API
  no socket, sem o CLI `docker` (`shared/service/sources/docker.ts`,
  `shared/commands/docker.ts`). Logs e ações de serviço seguem o mesmo cliente.
- **R-002**: como a web recebe dados ao vivo → SSE em `GET /api/v1/events`
  com os tópicos `stats`, `docker`, `operations` e `overview`
  (`shared/service/api/live.ts`). O log ao vivo usa uma rota SSE própria,
  porque é um fluxo por alvo e não um tópico global.
- **R-003**: o que o MCP oferece de Docker → nenhuma tool
  (`shared/mcp/tools.ts`). As tools de ação seguem o padrão da tool `remove`:
  `dry_run` verdadeiro por padrão e `confirm: true` para executar.

#### Fontes e contexto consultados

- Código: `shared/commands/docker.ts`, `shared/commands/swarm.ts`,
  `shared/service/api/routes/docker.ts`, `shared/service/api/live.ts`,
  `shared/service/sources/docker.ts`, `shared/tui/docker.ts`,
  `web/src/modules/docker/DockerPage.tsx`, `shared/mcp/tools.ts`.
- Pedido do Luiz em 22/12/2026, na captura
  `specs/inbox/processed/2026-12-22-170049-gestao-docker-swarm-web.md`.

#### Documentação consultada

- Docker Engine API v1.47: `GET /containers/{id}/logs`,
  `GET /services/{id}/logs`, `POST /services/{id}/update`,
  `DELETE /services/{id}` (https://docs.docker.com/reference/api/engine/version/v1.47/).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A documentação da Engine API é referência de
  implementação e o comportamento é provado pelos testes com o socket falso.

#### Dúvidas respondidas

- **Q**: uma spec grande ou várias? → **A**: três specs em sequência (escolha
  do Luiz em 22/12/2026): 0087 com logs e ações de serviço, 0088 com stacks,
  0089 com nós, redes, volumes, segredos e configs.
- **Q**: o MCP entra? → **A**: sim, "tudo tem que ter paridade com o mcp"
  (Luiz, 22/12/2026). Os logs no MCP saem como as últimas linhas com filtro
  de tempo.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Command `docker logs <container|service> <ref>` com `--follow`,
  `--tail <n>`, `--since <duração>` e `--timestamps`.
- Rota `GET /api/v1/docker/logs` (últimas linhas) e rota SSE
  `GET /api/v1/docker/logs/stream` (fluxo ao vivo).
- Commands `docker service scale <ref> <réplicas>`,
  `docker service restart <ref>` e `docker service remove <ref>`, com
  `--dry-run` e `--yes`.
- Tela de logs ao vivo na web e na TUI, aberta a partir do contêiner ou do
  serviço, com pausa, filtro de texto, stdout e stderr distintos e quebra de
  linha.
- Ações de serviço na lista de serviços da web e da TUI.
- Tools do MCP para as 17 operações de Docker, inclusive as que já existem
  na CLI e na web sem tool.
- Manuais em pt-BR e en, OpenAPI e cobertura do `docs:coverage`.

#### Fora de escopo

- Stacks: listar, criar, editar o YAML, fazer deploy e remover (spec 0088).
- Nós, redes do Swarm, volumes, segredos e configs além das remoções que já
  existem (spec 0089).
- Executar comando dentro do contêiner (`exec`) e terminal remoto.
- Guardar log no banco do serviço: o log vem sempre do Engine.

#### Atores

- **Operador**: pessoa com conta no serviço web ou na TUI da máquina; vê
  logs e executa ações quando o acesso ao Docker está ligado.
- **Agente**: cliente do MCP por stdio ou por HTTP (URL com hash); lê logs e
  executa ações com `confirm: true` depois de mostrar o plano à pessoa.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade TUI, web e MCP: as três superfícies chamam o mesmo
  command registrado, sem caminho de shell paralelo (`AGENTS.md`).
- **PR-002**: ações nunca forçam: um serviço que pertence a uma stack não é
  removido sozinho, e a mensagem do Engine volta para a pessoa.
- **PR-003**: o acesso ao socket do Docker é a permissão do serviço; desligada,
  leituras e ações de Docker respondem com o erro de permissão.

### 5. Histórias de usuário

#### US-001 — Log ao vivo (P1)

Como operador, quero acompanhar o log de um contêiner ou de um serviço em
tempo real pela web e pela TUI, para diagnosticar sem abrir um terminal na
máquina.

**Por que P1**: é o que mais falta hoje para operar a VPS pelo navegador.
**Teste independente**: um contêiner de teste escreve uma linha e ela aparece
na tela de logs.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001

#### US-002 — Ações de serviço do Swarm (P1)

Como operador, quero escalar, reiniciar e remover um serviço do Swarm com
plano e confirmação, para operar o cluster pelo painel.

**Por que P1**: completa a gestão de serviços sem depender do terminal.
**Teste independente**: escalar um serviço replicado de 1 para 2 réplicas e
ver o novo valor na lista.
**Requisitos**: FR-004, FR-005, FR-006, NFR-002

#### US-003 — Docker no MCP (P1)

Como agente, quero as mesmas leituras, logs e ações de Docker da web e da TUI
como tools do MCP, para operar a máquina pela conversa.

**Por que P1**: regra de paridade com o MCP de 22/12/2026.
**Teste independente**: `tools/list` traz as 17 tools e `docker_logs` devolve
as últimas linhas de um contêiner.
**Requisitos**: FR-007, FR-008, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Log ao vivo na web e na TUI

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Log ao vivo de contêiner e serviço

  Scenario: linha nova aparece em tempo real
    Given o acesso ao Docker ligado e o contêiner "web-1" em execução
    When o operador abre os logs de "web-1" na web
    Then a tela mostra as últimas 200 linhas
    And uma linha nova escrita pelo contêiner aparece em até 2 segundos
```

#### AC-002 — Log de serviço com várias réplicas

**Cobre**: US-001, FR-001, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-003 @NFR-001 @AC-002
Feature: Log ao vivo de contêiner e serviço

  Scenario: serviço com duas réplicas
    Given o serviço "app_web" com duas tarefas em execução num manager do Swarm
    When o operador abre os logs do serviço na TUI
    Then cada linha mostra a tarefa de origem
    And as linhas de stderr aparecem destacadas das de stdout
```

#### AC-003 — Log sem acesso ou alvo inexistente

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-003
Feature: Log ao vivo de contêiner e serviço

  Scenario: acesso desligado ou contêiner removido
    Given o acesso ao Docker desligado nas permissões do serviço
    When alguém pede os logs de um contêiner pela API
    Then a resposta é o erro de permissão, sem ler o socket
    And quando o contêiner some durante o fluxo, a tela avisa o fim e para de esperar linhas
```

#### AC-004 — Escalar serviço replicado

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-004
Feature: Ações de serviço do Swarm

  Scenario: escalar de 1 para 3 réplicas
    Given o serviço replicado "app_web" com 1 réplica
    When o operador escolhe escalar para 3 e confirma o plano
    Then o Engine recebe a atualização com 3 réplicas e a versão atual do serviço
    And a lista de serviços mostra 3 réplicas desejadas
```

#### AC-005 — Reiniciar e remover com as regras

**Cobre**: US-002, FR-005, FR-006, NFR-002

```gherkin
@US-002 @FR-005 @FR-006 @NFR-002 @AC-005
Feature: Ações de serviço do Swarm

  Scenario: reiniciar e remover
    Given o serviço avulso "worker" e o serviço "portainer_portainer" da stack "portainer"
    When o operador reinicia "worker"
    Then o Engine recebe a atualização com ForceUpdate incrementado
    When o operador tenta remover "portainer_portainer"
    Then a remoção é recusada com a mensagem de que o serviço pertence à stack "portainer"
```

#### AC-006 — Ação inválida para o modo do serviço

**Cobre**: US-002, FR-004, FR-006

```gherkin
@US-002 @FR-004 @FR-006 @AC-006
Feature: Ações de serviço do Swarm

  Scenario: escalar serviço global ou fora do Swarm
    Given o serviço global "portainer_agent"
    When o operador pede para escalar
    Then a ação é recusada dizendo que serviço global não tem réplicas
    And numa máquina fora de um manager do Swarm as ações de serviço respondem que o Swarm não está ativo
```

#### AC-007 — Tools de Docker no MCP

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-007
Feature: Docker no MCP

  Scenario: catálogo completo
    Given o MCP por stdio e por HTTP
    When o agente lista as tools
    Then aparecem as 17 tools de Docker, cada uma ligada ao command registrado
```

#### AC-008 — Logs pelo MCP

**Cobre**: US-003, FR-008, FR-001

```gherkin
@US-003 @FR-008 @FR-001 @AC-008
Feature: Docker no MCP

  Scenario: últimas linhas com filtro de tempo
    Given o contêiner "web-1" com 5000 linhas de log
    When o agente chama docker_logs com tail 100 e since "10m"
    Then recebe no máximo 100 linhas dos últimos 10 minutos, com stream e horário
```

#### AC-009 — Ação pelo MCP exige confirmação

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-009
Feature: Docker no MCP

  Scenario: remover sem confirmar
    Given o serviço "worker"
    When o agente chama docker_service_remove com dry_run false e sem confirm
    Then a tool recusa com código 2 e pede para mostrar o plano à pessoa
    And com dry_run verdadeiro a tool devolve o plano sem mudar nada
```

#### AC-010 — Log de serviço pela API e pelo MCP

**Cobre**: US-001, US-003, FR-002, FR-003, FR-008

```gherkin
@US-001 @US-003 @FR-002 @FR-003 @FR-008 @AC-010
Feature: Log ao vivo de contêiner e serviço

  Scenario: fluxo SSE e últimas linhas de um serviço
    Given o serviço "app_web" com duas tarefas em nós diferentes
    When um cliente abre GET /api/v1/docker/logs/stream?kind=service&ref=app_web
    Then cada evento line traz a tarefa, o nó, o stream e o horário
    And a tool docker_logs do mesmo serviço devolve as linhas com a tarefa e o nó
```

#### AC-011 — Reiniciar pelas três superfícies

**Cobre**: US-002, US-003, FR-005, FR-007, NFR-002, NFR-003

```gherkin
@US-002 @US-003 @FR-005 @FR-007 @NFR-002 @NFR-003 @AC-011
Feature: Ações de serviço do Swarm

  Scenario: mesma ação na web, na TUI e no MCP
    Given o serviço avulso "worker"
    When o operador reinicia pela web, depois pela TUI, e o agente chama docker_service_restart com confirm true
    Then as três chamadas rodam o command "docker service restart worker"
    And cada uma mostra plano, progresso e resultado e grava o log da operação
```

#### AC-012 — Conflito de versão e remoção aceita

**Cobre**: US-002, FR-004, FR-005, FR-006, NFR-002

```gherkin
@US-002 @FR-004 @FR-005 @FR-006 @NFR-002 @AC-012
Feature: Ações de serviço do Swarm

  Scenario: serviço mudou entre o plano e a execução
    Given o plano de escalar "app_web" lido na versão 10
    And o serviço já está na versão 11
    When o operador confirma
    Then a ação falha com a mensagem do Engine e pede para ler de novo
    And remover o serviço avulso "worker" depois da confirmação tira o serviço da lista
```

#### AC-013 — Limites do log

**Cobre**: US-001, US-003, FR-001, FR-003, FR-008, NFR-001

```gherkin
@US-001 @US-003 @FR-001 @FR-003 @FR-008 @NFR-001 @AC-013
Feature: Log ao vivo de contêiner e serviço

  Scenario: pedidos acima dos limites
    Given um serviço que escreve linhas de 20 KiB
    When o agente pede docker_logs com tail 5000
    Then recebe no máximo 1000 linhas, cada uma cortada em 16 KiB com a marca de corte e a tarefa de origem
    And a tela da web guarda no máximo 5000 linhas, descartando as mais antigas
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve ler o log de contêiner e de serviço pela Docker
  Engine API, separando stdout e stderr, com `tail` (padrão 200, máximo 5000),
  `since` e horário de cada linha.
- **FR-002**: O sistema deve transmitir o log ao vivo por SSE em
  `GET /api/v1/docker/logs/stream`, exigir sessão e acesso ao Docker, e
  encerrar o fluxo com um evento `end` quando o alvo sumir ou a conexão cair.
- **FR-003**: No log de serviço, cada linha deve trazer a tarefa e o nó de
  origem.
- **FR-004**: O command `docker service scale` deve atualizar as réplicas de
  um serviço replicado com a versão atual do serviço, e recusar serviço
  global.
- **FR-005**: O command `docker service restart` deve reiniciar as tarefas
  incrementando `TaskTemplate.ForceUpdate`.
- **FR-006**: O command `docker service remove` deve remover só serviço avulso
  e recusar serviço com o rótulo `com.docker.stack.namespace`.
- **FR-007**: O MCP deve oferecer as 17 tools de Docker; as de ação têm
  `dry_run` verdadeiro por padrão e exigem `confirm: true` para executar.
- **FR-008**: A tool `docker_logs` deve devolver as últimas linhas com `tail`
  (máximo 1000) e `since`, sem fluxo.

#### Não funcionais

- **NFR-001**: Linha nova chega à web e à TUI em até 2 s, e a tela guarda no
  máximo 5000 linhas, descartando as mais antigas. **Verificação**: teste com
  socket falso e medição na revisão visual.
- **NFR-002**: Toda ação de serviço passa por plano, confirmação, progresso e
  resultado, e grava o log da operação. **Verificação**: testes dos commands e
  da rota de operações.
- **NFR-003**: Um teste de paridade falha quando uma operação de Docker existe
  numa superfície e falta em outra. **Verificação**: teste automatizado.

#### Erros e casos-limite

- Acesso ao Docker desligado → erro de permissão em todas as superfícies.
- Socket ausente ou Engine parado → erro do Docker com a mensagem do Engine.
- Fora de um manager do Swarm → ações e logs de serviço respondem que o
  Swarm não está ativo.
- Versão do serviço mudou entre o plano e a execução → a ação falha com a
  mensagem do Engine e pede para ler de novo.
- Contêiner com TTY → o log vem sem a separação de stdout e stderr, marcado
  como `tty`.
- Linha maior que 16 KiB → cortada com a marca de corte.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5, binário único, Termfy e OpenTUI 0.9.9 na TUI, React com
  Tailwind na web embutida, MCP por stdio e por HTTP (`shared/mcp/`).
- Cliente da Docker Engine API pelo socket em `shared/service/sources/docker.ts`;
  leituras e ações de contêiner, imagem, volume e rede em
  `shared/commands/docker.ts`; rotas de leitura em
  `shared/service/api/routes/docker.ts`; SSE em `shared/service/api/live.ts`.

#### Arquitetura e módulos

- `shared/docker/logs.ts` (novo): lê `/containers/{id}/logs` e
  `/services/{id}/logs` com `follow`, `tail`, `since` e `timestamps`,
  demultiplexa o quadro de 8 bytes de stdout e stderr, corta linha acima de
  16 KiB e devolve `{ ts, stream, line, task?, node? }`.
- `shared/commands/docker.ts`: commands `logs` e `service scale|restart|remove`,
  com as mesmas regras de permissão e de plano das ações de contêiner.
- `shared/service/api/routes/docker.ts`: `GET /api/v1/docker/logs` e a rota
  SSE `GET /api/v1/docker/logs/stream`; ações pelo `POST /api/v1/operations`
  já existente.
- `shared/mcp/tools.ts`: 17 tools de Docker que chamam os commands.
- `shared/tui/docker.ts` e `web/src/modules/docker/`: telas.

#### Migrations

- Não aplicável: nada é gravado no `service.db`.

#### Models

- Não aplicável: sem entidade persistida.

#### Controllers e casos de uso

- Rotas de logs: exigem sessão ou chave de API e o acesso ao Docker ligado.
- Commands de serviço: leem o serviço, montam o plano, pedem confirmação e
  chamam `POST /services/{id}/update?version=N` ou `DELETE /services/{id}`.

#### Views e experiência

- Ver seção 10.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável: o fluxo de logs vive enquanto a conexão SSE está aberta e
  fecha o pedido ao Engine quando ela cai.

#### Estrutura de arquivos

```text
shared/docker/logs.ts
shared/commands/docker.ts
shared/service/api/routes/docker.ts
shared/service/api/openapi.ts
shared/mcp/tools.ts
shared/tui/docker.ts
shared/tui/i18n.ts
web/src/modules/docker/LogsPage.tsx
web/src/modules/docker/ScaleDialog.tsx
web/src/modules/docker/collections.tsx
web/src/components/data/log-stream.tsx
shared/tests/docker-logs.test.ts
shared/tests/docker-logs-api.test.ts
shared/tests/docker-service-actions.test.ts
shared/tests/docker-mcp-parity.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| LogLine (em memória) | posição no fluxo | ts, stream (stdout, stderr, tty), line até 16 KiB, task e node no log de serviço | pertence a um contêiner ou serviço |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Fluxo de logs | aberto | alvo parou, sumiu ou conexão caiu | encerrado | evento `end` enviado uma vez |

#### Migração e retenção

- Não aplicável: o log não é guardado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Tela de logs ao vivo e ações na lista de serviços, na web (módulo Docker) e na TUI (tela Docker).

#### Stack e convenções de interface

- Web: React com Tailwind, embutida no binário (`web/`), módulos em
  `web/src/modules/`, componentes próprios em `web/src/components/` (ui,
  data, operation, state, shell), dados ao vivo por SSE. O módulo afetado é
  `web/src/modules/docker/` (`DockerPage.tsx`, `collections.tsx`).
- TUI: OpenTUI pelo Termfy, tela `shared/tui/docker.ts`, padrão de
  `TUI.md` (chips de teclas, painéis com título na borda, ação com plano,
  confirmação, progresso e resultado).
- Ações seguem o diálogo de operação existente (`web/src/components/operation`)
  e `POST /api/v1/operations`, como as ações de contêiner já fazem.

#### Telas e responsabilidades

- **Docker da web** (`/docker`, já existe): a lista de serviços ganha as
  ações Escalar, Reiniciar e Remover; contêineres e serviços ganham a ação
  Logs.
- **Logs da web** (`/docker/logs/:kind/:ref`, nova): log ao vivo de um
  contêiner ou de um serviço, com pausa, filtro de texto, stdout e stderr,
  horário e quebra de linha.
- **Docker da TUI** (já existe): tecla `l` abre os logs do item selecionado;
  na coleção de serviços, `s` escala, `r` reinicia e `x` remove.
- **Logs da TUI** (nova, painel da tela Docker): mesmo conteúdo da web, com
  `p` para pausar, `/` para filtrar e `Esc` para voltar.

#### Fluxo de informação e navegação

- Web: Docker → linha do contêiner ou serviço → Logs. Breadcrumb:
  `SetupVibe › Docker › Logs de <nome>`. Voltar retorna à coleção de origem.
- Web: Docker → Serviços → ação → diálogo de operação com o plano → confirmar
  → progresso → resultado → a lista lê de novo.
- TUI: tela Docker → `l` abre o painel de logs no lugar dos detalhes; `Esc`
  volta à lista com a seleção preservada.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Docker — **Destino**:
  `/docker` (sem mudança). A tela de logs não ganha item próprio: abre pela
  ação da linha e por link direto.
- **Menu**: Home da TUI — **Rótulo**: Docker — **Destino**: tela Docker
  (sem mudança).

#### Formulários e ações

- Escalar: diálogo com o campo Réplicas (inteiro de 0 a 100, obrigatório,
  valor atual preenchido) e o plano da operação; ação principal Escalar.
- Reiniciar e Remover: diálogo de operação com o plano e a confirmação;
  Remover usa o botão destrutivo e cita o nome do serviço.
- Logs: barra com Pausar ou Continuar, campo de filtro, seleção de linhas
  iniciais (100, 200, 1000) e Limpar a tela.

#### Composição e disposição

- Logs da web: `PageHeader` com nome, tipo e estado do alvo; barra de
  controles; área de log em fonte monoespaçada ocupando a largura e a altura
  restantes, com rolagem que segue o fim enquanto não pausada. Em telas
  estreitas, a barra de controles quebra em duas linhas.
- Lista de serviços: as ações ficam no menu da linha, como nas ações de
  contêiner.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Logs da web | `LogsPage` | Rota, cabeçalho e fluxo SSE | `web/src/modules/docker/LogsPage.tsx` | `PageHeader` | próprio | reuso do cabeçalho comum |
| Logs da web | `LogStream` | Lista de linhas, pausa, filtro e limite de 5000 | `web/src/components/data/log-stream.tsx` | componente novo | próprio | novo: nenhum bloco atual mostra fluxo de texto |
| Docker da web | `ScaleDialog` | Campo de réplicas e plano | `web/src/modules/docker/ScaleDialog.tsx` | `Dialog`, `Field`, `Input` | próprio (`web/src/components/ui`) | reuso das primitives |
| Docker da web | ações de serviço | Escalar, reiniciar e remover | `web/src/modules/docker/collections.tsx` | diálogo de operação | próprio (`components/operation`) | extensão das ações de contêiner |

- A web do SetupVibe não usa Laravel nem ReUI: as primitives próprias de
  `web/src/components/ui` cumprem o papel do shadcn/ui, e o bloco novo entra
  em `INTERFACE.md`.

#### Estados e acessibilidade

- Logs: carregando (primeiras linhas), vazio ("sem linhas no período"),
  erro (mensagem do Engine), fim do fluxo (alvo parou ou sumiu), pausado
  (contador de linhas novas), sem permissão (acesso ao Docker desligado,
  com link para as permissões do serviço).
- Área de log com `role="log"` e `aria-live="polite"` só quando pausada a
  rolagem automática; teclado: `Espaço` pausa, `/` foca o filtro.
- Breadcrumb com links válidos e a tela atual marcada com
  `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (ID do serviço) na coleção de serviços do Docker — Tarefa: T019
- **consultar**: a linha inteira é link por mouse e teclado e abre o detalhe do serviço, com a ação Logs que abre o log ao vivo — Tarefa: T020
- **editar**: controle de edição Escalar (formulário com o campo Réplicas) e ação Reiniciar no menu da linha, que alteram o serviço com plano e confirmação — Tarefa: T021
- **apagar**: ação de exclusão Remover na linha e no detalhe, independente, com confirmação da consequência antes de executar — Tarefa: T022

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web e nos tamanhos de
  referência da TUI, com os quadros versionados regerados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

- **API-001** `GET /api/v1/docker/logs?kind=container|service&ref=<id>&tail=<n>&since=<duração>&timestamps=true`: sessão ou chave de API, acesso ao Docker; responde `{ ok, data: { lines: LogLine[], truncated } }`; erros 403 (permissão), 404 (alvo), 409 (Swarm inativo), 502 (Engine).
- **API-002** `GET /api/v1/docker/logs/stream` com os mesmos parâmetros: SSE com eventos `line` (LogLine) e `end` (`{ reason }`); mesmos erros antes de abrir o fluxo.
- Ações de serviço pelo `POST /api/v1/operations` existente, com o command e os argumentos.

#### APIs externas utilizadas

- Docker Engine API pelo socket local (versão negociada pelo cliente atual): logs de contêiner e de serviço, atualização e remoção de serviço; sem retry automático, erro do Engine devolvido à pessoa.

#### Documentação das APIs consultadas

- Docker Engine API v1.47 (docs.docker.com): formato multiplexado do log sem TTY, `version` obrigatório no update de serviço e `ForceUpdate` para reiniciar.

#### Eventos e outros contratos

- Tools do MCP: `docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes`, `docker_images`, `docker_logs`, `docker_container_start`, `docker_container_stop`, `docker_container_restart`, `docker_container_remove`, `docker_service_scale`, `docker_service_restart`, `docker_service_remove`, `docker_image_remove`, `docker_volume_remove`, `docker_network_remove`.

### 11. Estratégia TDD

Quatro arquivos de teste sem rede nem Docker real, com um socket falso que
responde como a Engine API: `docker-logs`, `docker-logs-api`,
`docker-service-actions` e `docker-mcp-parity`. RED antes do código. Cada
caso declara seu marcador `SPECSFY:`.

#### Evidência RED-GREEN-REFACTOR

- Pending.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-008, AC-013 | Unidade | `shared/tests/docker-logs.test.ts` | Pending |
| FR-002 | AC-001, AC-003, AC-010 | Integração | `shared/tests/docker-logs-api.test.ts` | Pending |
| FR-003 | AC-002, AC-010, AC-013 | Unidade | `shared/tests/docker-logs.test.ts` | Pending |
| FR-004 | AC-004, AC-006, AC-012 | Unidade | `shared/tests/docker-service-actions.test.ts` | Pending |
| FR-005 | AC-005, AC-011, AC-012 | Unidade | `shared/tests/docker-service-actions.test.ts` | Pending |
| FR-006 | AC-005, AC-006, AC-012 | Unidade | `shared/tests/docker-service-actions.test.ts` | Pending |
| FR-007 | AC-007, AC-009, AC-011 | Integração | `shared/tests/docker-mcp-parity.test.ts` | Pending |
| FR-008 | AC-008, AC-010, AC-013 | Integração | `shared/tests/docker-mcp-parity.test.ts` | Pending |
| NFR-001 | AC-001, AC-003, AC-013 | Unidade | `shared/tests/docker-logs-api.test.ts` | Pending |
| NFR-002 | AC-004, AC-005, AC-011 | Integração | `shared/tests/docker-service-actions.test.ts` | Pending |
| NFR-003 | AC-007, AC-009, AC-011 | Regressão | `shared/tests/docker-mcp-parity.test.ts` | Pending |

### 13. Validações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-logs.test.ts shared/tests/docker-logs-api.test.ts shared/tests/docker-service-actions.test.ts shared/tests/docker-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run validate < /dev/null)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: recorte em três specs, paridade com o MCP e escopo escolhidos pelo Luiz em 22/12/2026; specsfy gate spec sem erros.

#### Gate do Ato II — Plano

Passed: plano técnico, 13 tarefas TDD (uma por cenário), 9 de código, documentação e regressão revisados em 22/12/2026.

#### Gate do Ato III — Entrega

Pending

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (log ao vivo na web e na tui) em `shared/tests/docker-logs-api.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (log de serviço com várias réplicas) em `shared/tests/docker-logs.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (log sem acesso ou alvo inexistente) em `shared/tests/docker-logs-api.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (escalar serviço replicado) em `shared/tests/docker-service-actions.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-service-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (reiniciar e remover com as regras) em `shared/tests/docker-service-actions.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-service-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (ação inválida para o modo do serviço) em `shared/tests/docker-service-actions.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-service-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-003] Escrever o teste RED de AC-007 (tools de docker no mcp) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-003] Escrever o teste RED de AC-008 (logs pelo mcp) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-003, FR-008, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-003] Escrever o teste RED de AC-009 (ação pelo mcp exige confirmação) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-001] Escrever o teste RED de AC-010 (log de serviço pela api e pelo mcp) em `shared/tests/docker-logs-api.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-001, US-003, FR-002, FR-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (reiniciar pelas três superfícies) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, US-003, FR-005, FR-007, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (conflito de versão e remoção aceita) em `shared/tests/docker-service-actions.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-004, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-service-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-001] Escrever o teste RED de AC-013 (limites do log) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-001, US-003, FR-001, FR-003, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [CODE] [US-001] Implementar a leitura de logs (demultiplexação, tail, since, corte em 16 KiB, tarefa e nó) em `shared/docker/logs.ts` e o command `docker logs` em `shared/commands/docker.ts` — Refs: US-001, FR-001, FR-003, NFR-001 — Depends: T001, T002, T003, T008, T010, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [CODE] [US-001] Implementar as rotas de logs e o fluxo SSE em `shared/service/api/routes/docker.ts`, com a OpenAPI em `shared/service/api/openapi.ts` — Refs: US-001, FR-002, FR-003, NFR-001 — Depends: T001, T002, T003, T010, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [CODE] [US-002] Implementar `docker service scale|restart|remove` com plano, `--dry-run`, `--yes` e as recusas em `shared/commands/docker.ts` — Refs: US-002, FR-004, FR-005, FR-006, NFR-002 — Depends: T004, T005, T006, T011, T012
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-service-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [CODE] [US-003] Implementar as 17 tools de Docker em `shared/mcp/tools.ts`, com `dry_run` e `confirm` nas de ação — Refs: US-003, FR-007, FR-008, NFR-003 — Depends: T007, T008, T009, T010, T011, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [CODE] [US-001] Implementar o painel de logs ao vivo e as teclas de serviço (`l`, `s`, `r`, `x`) na TUI em `shared/tui/docker.ts` e `shared/tui/i18n.ts` — Refs: US-001, US-002, FR-001, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T008, T010, T011, T012, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-logs.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia dos painéis e chips de teclas nos tamanhos de referência da TUI e regerar os quadros de `shared/tests/tui-frames/`.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [CODE] [US-002] Implementar o DataGrid de serviços com a coluna ID e o menu de ações da linha em `web/src/modules/docker/collections.tsx` — Refs: US-002, FR-004, FR-005, FR-006 — Depends: T004, T005, T006, T011, T012
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e 390 px, nos temas terminal, night e day, nos estados carregando, vazio, erro, pausado e sem permissão.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [CODE] [US-001] Implementar o acesso ao detalhe e a tela de logs ao vivo em `web/src/modules/docker/LogsPage.tsx` e `web/src/components/data/log-stream.tsx` — Refs: US-001, FR-001, FR-002, FR-003, NFR-001 — Depends: T001, T002, T003, T008, T010, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e 390 px, nos temas terminal, night e day, nos estados carregando, vazio, erro, pausado e sem permissão.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [CODE] [US-002] Implementar o controle de edição Escalar e a ação Reiniciar em `web/src/modules/docker/ScaleDialog.tsx` e `web/src/modules/docker/collections.tsx` — Refs: US-002, FR-004, FR-005, NFR-002 — Depends: T004, T005, T006, T011, T012
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e 390 px, nos temas terminal, night e day, nos estados carregando, vazio, erro, pausado e sem permissão.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [CODE] [US-002] Implementar a ação de exclusão Remover com confirmação destrutiva em `web/src/modules/docker/collections.tsx` — Refs: US-002, FR-006, NFR-002 — Depends: T004, T005, T006, T011, T012
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e 390 px, nos temas terminal, night e day, nos estados carregando, vazio, erro, pausado e sem permissão.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [DOC] [US-003] Escrever os manuais de logs, ações de serviço e tools do MCP em `docs/`, `docs/en/`, `docs/user/` e `linux/docs/`, e regerar as capturas — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-007, NFR-003 — Depends: T014, T015, T016, T017, T018, T019, T020, T021, T022
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [US-003] Rodar `bun run validate`, `docs:coverage` e `screenshots` pelo orquestrador em `shared/tests/docker-mcp-parity.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003 — Depends: T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o agy `gemini-4-neon-medium`:

1. Lote 1 (servidor e MCP): T001 a T017.
2. Lote 2 (interface): T018 a T022.
3. Lote 3 (documentação e capturas): T023.

T024 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0084 (Swarm e Portainer como stack) concluída.

#### Riscos

- Fluxo SSE aberto prende recursos → o pedido ao Engine fecha quando a conexão cai, e cada sessão abre no máximo 4 fluxos.
- Remover serviço de uma stack quebra a stack → recusado; fica para a spec 0088.

#### Suposições

- O serviço roda no manager do Swarm quando há ações de serviço.

### 17. Decisões

- **DEC-001**: logs pela Engine API e SSE próprio por alvo — o tópico global de `/api/v1/events` misturaria fluxos; WebSocket exigiria um canal novo sem ganho.
- **DEC-002**: recusar remover serviço de stack — a stack é a unidade de gestão (spec 0088); remover um serviço dela deixa a stack inconsistente.
- **DEC-003**: MCP sem fluxo, com últimas linhas e `since` — o MCP responde por chamada; o agente repete a chamada com `since` para acompanhar.

### 18. Definition of Done

- [ ] `Definition Gate` está `Passed`.
- [ ] `Plan Gate` está `Passed`.
- [ ] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-22T22:04:21.215Z: 1 → 6. Logs por SSE e na TUI, três ações de serviço, 17 tools do MCP com teste de paridade, docs pt-BR e en.
