# Especificação integrada: API HTTP completa com tempo real e histórico

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0031 |
| Slug | 0031-http-api-realtime |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-06 |
| Effort rationale | API autenticada que executa commands no servidor, com fila de operações, WebSocket, SSE, OpenAPI e dependência de duas specs em paralelo (0029 e 0030). |
| ClickUp Task | |
| Milestones | |
| Especialistas | specsfy-specialist-application-security (padrão), specsfy-specialist-architecture (web-api) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 2 só é operado pela TUI, pelo CLI e pelo MCP stdio, todos no
terminal da própria máquina. O Luiz quer acompanhar e manipular a máquina de
fora: consultar em tempo real os serviços e contêineres do Docker, as
estatísticas do sistema (CPU, memória, disco, rede), os tamanhos dos volumes
e dos diretórios, as versões dos sistemas, e executar pela rede tudo o que a
TUI executa (instalação, atualização, manutenção, Docker, Tailscale). Hoje
não existe nenhuma interface de rede, e o modo serviço (spec 0029) guarda as
estatísticas sem ter como entregá-las.

#### Resultado desejado

Com o serviço rodando (`setupvibe <edição> service run`, spec 0029) e a API
habilitada (spec 0030), um cliente autenticado consulta pelo prefixo
`/api/v1` cada dado que a TUI mostra, lê o histórico de 7 dias, recebe o
estado vivo por WebSocket ou SSE e executa operações com o mesmo ciclo da
TUI: plano, confirmação, progresso e resultado. A interface web (specs 0033
e 0034) usa exatamente esta API, então a paridade da web com a TUI passa por
aqui. Um documento OpenAPI descreve todas as rotas.

#### Métricas de sucesso

- 100% dos módulos devolvidos por `availableScreens()` em cada edição de
  Linux com systemd (`remote`, `server`, `linux`, `omarchy`) têm rota de
  leitura, medido pelo teste de paridade `shared/tests/service-api-parity.test.ts`.
- 100% das ações que a TUI dessas edições executa têm entrada no catálogo de
  operações, medido pelo mesmo teste.
- Leitura comum (sem Docker e sem subprocesso) com p95 abaixo de 200 ms e
  histórico de 7 dias de uma métrica abaixo de 500 ms, medidos por
  `shared/tests/service-api-read.test.ts` com o banco de fixture.
- Nenhuma resposta, evento ou linha de log contém senha, chave da API, hash
  da URL do MCP ou digest guardado, medido pela varredura de segredos dos
  testes `service-api-auth` e `service-api-operations`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: como o SetupVibe executa commands hoje sem caminho paralelo de
  shell → `shared/mcp/tools.ts` roda o próprio binário com `--json` por
  `Bun.spawn([...selfArgv(), ...args, "--json"])` e lê o último envelope
  (`lastEnvelope`); a TUI faz o mesmo em `shared/tui/screens.ts`. A API
  reaproveita esse executor, garantindo paridade com o terminal.
- **R-002**: como a TUI decide quais módulos existem por edição →
  `availableScreens()` em `shared/core/tui/screens/index.ts` devolve
  `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine` e `about`,
  mais `qemu` na Omarchy e `wsl` no Windows e no WSL. O teste de paridade
  usa essa função como fonte.
- **R-003**: como validar argumentos de um command pela árvore registrada →
  `commandShape(edition, path)` em `shared/core/cli/lookup.ts` devolve as
  opções e argumentos que o command aceita na edição; o MCP stdio já recusa
  campos que o command não aceita com esse helper.
- **R-004**: formato de erro e códigos de saída → `AppError.toJSON()` em
  `shared/core/app/errors.ts` devolve `{ code, name, message, details }` e
  `exit-codes.ts` fixa os nomes (`USAGE`, `NOT_FOUND`, `PERMISSION`,
  `LOCKED`, `SUDO_PASSWORD`...). A API reaproveita os dois.
- **R-005**: leituras vivas existentes → `LiveSampler` em
  `shared/system/live.ts` (CPU total e por núcleo, memória, swap, carga,
  rede, disco, temperaturas, processos), `machineInfo()` em
  `shared/system/info.ts`, `collect()` em `shared/tailscale/status.ts`,
  `doctorFindings()` em `shared/commands/maintenance.ts`, `logFiles()` e
  `logEvents()` em `shared/tui/model.ts`.
- **R-007**: contratos das specs do mesmo lote → a spec 0029 (definida)
  fixa `shared/service/router.ts` (`registerRoute({ method, path, auth,
  handler })`, `auth` em `none`, `first-run`, `session`, `session-or-key`,
  `setAuthGuard`, `upgradeWebSocket`), o envelope de erro com `error.code`
  em texto, o limite de 1 MiB de corpo, `/healthz`, `logs/service.log` com
  eventos `http`, `migrations/service/` com `index.ts`, as tabelas
  `samples`, `disk_samples`, `net_samples`, `docker_samples`,
  `container_samples` e `size_measurements`, e as funções `onCycle`,
  `seriesBetween`, `latestMeasurements`, `serviceDb` e o cliente
  `shared/service/sources/docker.ts`. A spec 0030 (rascunho) fixa o guarda
  em `shared/service/auth/guard.ts`, os códigos `setup_required` (409),
  `session_required` (401), `invalid_key` (401), `api_disabled` (403),
  `cross_origin` (403), o limitador de 5 falhas por IP em 15 min,
  `apiEnabled()` e `dockerAccessEnabled()`. Esta spec segue esses nomes.
- **R-006**: transporte de tempo real disponível sem dependência nova →
  `Bun.serve` aceita `upgrade` de WebSocket e respostas em stream
  (`ReadableStream`) para SSE; zod 4.6 traz `z.toJSONSchema`, suficiente para
  gerar os schemas do OpenAPI 3.1 a partir das rotas.

#### Fontes e contexto consultados

- Pedido original do Luiz em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador de 06/12/2026 (seção "API" e
  "Princípios"), registradas aqui como Decisões.
- Código: `shared/core/run.ts`, `shared/core/cli/registry.ts`,
  `shared/core/cli/lookup.ts`, `shared/core/cli/commands.ts`,
  `shared/core/app/errors.ts`, `shared/core/app/exit-codes.ts`,
  `shared/core/app/edition.ts`, `shared/core/config/paths.ts`,
  `shared/core/tui/screens/index.ts`, `shared/mcp/tools.ts`,
  `shared/mcp/edition-operations.ts`, `shared/system/live.ts`,
  `shared/system/info.ts`, `shared/tui/model.ts`,
  `shared/tailscale/status.ts`, `shared/commands/maintenance.ts`,
  `shared/commands/auto.ts`, `V2.md`, `AGENTS.md`.
- Specs do lote: `specs/defined/0029-service-mode-metrics-store/spec.md`
  e `specs/draft/0030-web-auth-first-run-settings/spec.md` (seções 7, 8 e
  10).

#### Documentação consultada

- Tipos e comentários do `@modelcontextprotocol/sdk` 1.32.2 e do Bun 1.4.5
  instalados em `node_modules/` e no runtime local (servidor HTTP, WebSocket
  e stream), sem fonte externa.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A pesquisa usou só o código e os documentos do
  repositório.

#### Dúvidas respondidas

- **Q**: A API fica sempre ligada? → **A**: Só responde a chamadas com chave
  quando a pessoa habilita a API (spec 0030); a web segue funcionando pela
  sessão mesmo com a API desligada.
- **Q**: Como uma operação é confirmada? → **A**: Primeiro um `POST` com
  `dry_run` devolve o plano e um `id`; a execução real é um `POST` com
  `confirm: true` e `plan_id` desse plano, com o mesmo command e os mesmos
  argumentos.
- **Q**: Qual transporte de tempo real? → **A**: WebSocket em
  `/api/v1/live` e SSE em `/api/v1/events` com os mesmos tópicos.
- **Q**: Quais edições recebem a API nesta entrega? → **A**: As de Linux com
  systemd: `remote`, `server`, `linux` e `omarchy`. macOS, Windows e WSL
  ficam no backlog.

#### Dúvidas abertas

- Nenhuma que impeça a definição. As escolhas que só o Luiz confirma estão
  em Suposições (seção 16) e no relatório do lote.

### 3. Escopo e atores

#### Incluído

- Rotas de leitura em `/api/v1`: `system`, `modules`, `stats/live`,
  `stats/history`, `disks`, `directories`, `docker/info`,
  `docker/containers`, `docker/services`, `docker/networks`,
  `docker/volumes`, `docker/images`, `inventory`, `doctor`, `tailscale`,
  `machine`, `users`, `logs` e `qemu` (só Omarchy).
- Operações: `POST /api/v1/operations` com plano (`dry_run`) e execução
  confirmada, `GET /api/v1/operations`, `GET /api/v1/operations/{id}` e
  `DELETE /api/v1/operations/{id}` para cancelar.
- Catálogo fechado de operações por edição, derivado da árvore de commands e
  conferido contra as ações da TUI.
- Tempo real: WebSocket `/api/v1/live` e SSE `/api/v1/events`, com os
  tópicos `stats`, `docker` e `operations`.
- `GET /api/v1/openapi.json`, OpenAPI 3.1 gerado do registro de rotas.
- Autenticação por sessão da web ou `Authorization: Bearer <chave>`,
  proteção de origem para sessão, limite de tentativas e log de acesso sem
  segredos.
- Tabelas `operations` e `operation_events` no `service.db`, com a migration
  `migrations/service/0003_operations.ts` e retenção de 7 dias.

#### Fora de escopo

- Servidor HTTP, banco, migrations de base, coletor de estatísticas e
  cliente do socket do Docker: spec 0029.
- Conta, sessão, senha, ligar e desligar a API e o Docker, geração e
  revogação da chave da API e da URL do MCP: spec 0030.
- MCP por HTTP: spec 0032.
- Telas web: specs 0033 e 0034. Manuais e prints: spec 0035.
- Edições macOS, Windows e WSL (backlog do modo serviço).
- TLS próprio, várias contas, papéis e permissões por rota.
- Escrita no Docker fora dos commands do SetupVibe (criar ou apagar
  contêiner pela API do Engine).

#### Atores

- **Pessoa administradora (Luiz)**: usa a web pela sessão e pode tudo o que
  a TUI permite.
- **Cliente de automação**: script ou sistema (Hermes, painéis) que usa a
  chave da API; mesmos poderes da sessão quando a API está habilitada.
- **Serviço SetupVibe**: processo `service run` que atende as rotas, executa
  os commands como o usuário do serviço e publica os eventos.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade com a TUI. Toda leitura usa os mesmos módulos que a
  TUI usa e toda ação roda pelo mesmo command registrado (plano com
  `--dry-run`, confirmação, progresso, resultado), nunca por shell paralelo.
- **PR-002**: Um binário. A API vive no executável `setupvibe`, sem runtime
  ou dependência npm nova.
- **PR-003**: Envelope único do serviço. Toda resposta JSON usa `{ ok, data }`
  ou `{ ok, error: { code, message, details? } }`, o mesmo do roteador da
  spec 0029, com `code` em texto; um `AppError` vira o `code` com o nome do
  código de saída em minúsculas e `details.exit_code`.
- **PR-004**: Segredo não sai. Senha, chave, hash da URL do MCP e digests
  nunca aparecem em resposta, evento, OpenAPI ou log.
- **PR-005**: Testes com `bun test` em `shared/tests/`, sem rede externa,
  sem Docker real e sem executar commands de instalação reais.
- **PR-006**: Toda mudança de command, tool, setting, código de saída ou
  variável de ambiente atualiza os manuais na mesma entrega (skill
  `setupvibe-docs`); nesta spec a documentação da API fica com a spec 0035.

### 5. Histórias de usuário

#### US-001 — Consultar o estado da máquina pela API (P1)

Como pessoa administradora ou cliente de automação, quero consultar pela API
o sistema, as estatísticas vivas e o histórico, os discos, os diretórios, o
inventário, o doctor, o Tailscale, a máquina, os usuários e os logs, para
acompanhar tudo o que a TUI mostra sem abrir um terminal.

**Por que P1**: é o núcleo do pedido ("uma API completa que me dê todas as
informações") e a base da web.
**Teste independente**: com o serviço de teste e um banco de fixture, cada
rota de leitura devolve `200` com o envelope e os campos do módulo.
**Requisitos**: FR-001, FR-003, FR-004

#### US-002 — Consultar o Docker pela API (P1)

Como pessoa administradora, quero ver pela API as informações do Docker,
contêineres, serviços, redes, volumes com tamanho e imagens, para saber o
que está rodando na máquina.

**Por que P1**: pedido explícito ("serviços do Docker, contêineres, rede,
volumes, tamanho de tudo").
**Teste independente**: com um socket falso do Docker, as rotas
`docker/*` devolvem os dados; com o acesso desligado, nenhuma toca o socket.
**Requisitos**: FR-005

#### US-003 — Executar operações com plano e confirmação (P1)

Como pessoa administradora, quero pedir uma operação (instalar, atualizar,
remover, reparar, Tailscale, QEMU, pack), ver o plano, confirmar e
acompanhar o resultado, para manipular a máquina pela rede com a mesma
segurança da TUI.

**Por que P1**: "o próprio serviço executa os comandos no servidor".
**Teste independente**: com o executor falso, o plano roda só com
`--dry-run` e a execução real só acontece com `confirm: true` e `plan_id`.
**Requisitos**: FR-006, FR-007, FR-010

#### US-004 — Acompanhar em tempo real (P1)

Como pessoa administradora, quero receber as estatísticas, o estado do
Docker e o andamento das operações sem recarregar, por WebSocket ou SSE,
para a web e os painéis ficarem vivos.

**Por que P1**: "totalmente reativa em tempo real" depende deste canal.
**Teste independente**: um cliente WebSocket e um cliente SSE assinam os
tópicos e recebem as mensagens na ordem.
**Requisitos**: FR-008

#### US-005 — Proteger o acesso à API (P1)

Como pessoa administradora, quero que só a minha sessão ou uma chave válida
com a API habilitada acessem as rotas, que tentativas repetidas sejam
barradas e que nada secreto vaze, porque a API executa commands como o
usuário do serviço.

**Por que P1**: a API dá controle total da máquina.
**Teste independente**: chamadas sem credencial, com chave errada, com API
desligada e com origem estranha são recusadas e nada executa.
**Requisitos**: FR-002, FR-010

#### US-006 — Descobrir a API pelo OpenAPI (P2)

Como cliente de automação, quero um documento OpenAPI das rotas da edição,
para gerar clientes e conferir os contratos.

**Por que P2**: acelera integrações, mas a API funciona sem ele.
**Teste independente**: `GET /api/v1/openapi.json` devolve OpenAPI 3.1
válido com todas as rotas registradas.
**Requisitos**: FR-009

### 6. Cenários BDD de aceite

#### AC-001 — Sistema consultado com sessão

**Cobre**: US-001, FR-001, FR-003, NFR-002

```gherkin
@US-001 @FR-001 @FR-003 @NFR-002 @AC-001
Feature: Leitura do sistema pela API

  Scenario: Sessão válida consulta o sistema
    Given o serviço da edição "server" rodando com uma conta e uma sessão válida
    When o cliente envia GET /api/v1/system com o cookie da sessão
    Then a resposta tem status 200 e o corpo { ok: true, data }
    And data traz version, edition, os, kernel, arch e uptime_sec
    And o tempo de resposta fica abaixo de 200 ms no banco de fixture
```

#### AC-002 — Módulos da edição e módulo ausente

**Cobre**: US-001, FR-001, FR-003, NFR-004

```gherkin
@US-001 @FR-001 @FR-003 @NFR-004 @AC-002
Feature: Módulos por edição

  Scenario: A rota de módulos segue a TUI e um módulo ausente devolve 404
    Given o serviço da edição "linux" com sessão válida
    When o cliente envia GET /api/v1/modules
    Then data lista os ids de availableScreens() na mesma ordem, cada um com a rota de leitura
    When o cliente envia GET /api/v1/qemu
    Then a resposta tem status 404 e error.code "not_found"
```

#### AC-003 — Log pedido com caminho estranho

**Cobre**: US-001, FR-001, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-003 @NFR-001 @AC-003
Feature: Leitura de logs

  Scenario: Nome de execução com travessia de diretório é recusado
    Given o serviço com sessão válida e logs em ~/.setupvibe/logs
    When o cliente envia GET /api/v1/logs?run=../../etc/passwd
    Then a resposta tem status 400, error.code "usage" e details.field "run"
    And nenhum arquivo fora de ~/.setupvibe/logs é lido
```

#### AC-004 — Histórico de uma métrica

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-004
Feature: Histórico de estatísticas

  Scenario: Histórico de 7 dias agregado por passo
    Given o banco de fixture com 7 dias de amostras de cpu a cada 60 s
    When o cliente envia GET /api/v1/stats/history?metric=cpu&from=<agora-7d>&to=<agora>&step=3600
    Then data.points tem 168 pontos com at, avg, min e max
    And a resposta chega em menos de 500 ms
```

#### AC-005 — Histórico com parâmetros fora do limite

**Cobre**: FR-001, FR-004, NFR-003

```gherkin
@FR-001 @FR-004 @NFR-003 @AC-005
Feature: Limites do histórico

  Scenario: Intervalo maior que 7 dias, passo menor que 60 s ou métrica desconhecida
    Given o serviço com sessão válida
    When o cliente pede stats/history com from 8 dias atrás
    Then a resposta tem status 400, error.code "usage" e details.field "from"
    When o cliente pede step=10
    Then a resposta tem status 400 com details.field "step"
    When o cliente pede metric=senha
    Then a resposta tem status 400 com details.field "metric" e a lista de métricas aceitas
```

#### AC-006 — Leitura viva antes e depois da primeira coleta

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-006
Feature: Estatística viva

  Scenario: Sem leitura ainda e depois da primeira leitura
    Given o serviço recém-iniciado, sem nenhuma leitura do LiveSampler
    When o cliente envia GET /api/v1/stats/live
    Then a resposta tem status 503, error.code "no_reading" e o cabeçalho Retry-After
    Given a primeira leitura registrada
    When o cliente repete a chamada
    Then a resposta tem status 200 com cpu, per_core, mem, swap, load, net, disks e measured_at
```

#### AC-007 — Docker habilitado

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-007
Feature: Leitura do Docker

  Scenario: Contêineres e volumes com tamanho
    Given o acesso ao Docker habilitado e um socket falso com 2 contêineres e 3 volumes
    When o cliente envia GET /api/v1/docker/containers
    Then data traz id, name, image, state, status, ports, cpu_percent e mem_bytes de cada contêiner
    When o cliente envia GET /api/v1/docker/volumes
    Then cada volume traz name, driver, size_bytes e size_measured_at da última medição
```

#### AC-008 — Docker desligado não toca o socket

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-008
Feature: Docker desabilitado

  Scenario: Rotas do Docker recusadas sem abrir o socket
    Given o acesso ao Docker desligado e um socket falso que conta conexões
    When o cliente envia GET a cada rota docker/*
    Then cada resposta tem status 403 e error.code "docker_disabled"
    And o socket falso registra zero conexões
```

#### AC-009 — Socket do Docker indisponível

**Cobre**: US-002, FR-005, NFR-003

```gherkin
@US-002 @FR-005 @NFR-003 @AC-009
Feature: Docker indisponível

  Scenario: Socket ausente não derruba o resto da API
    Given o acesso ao Docker habilitado e nenhum arquivo em /var/run/docker.sock
    When o cliente envia GET /api/v1/docker/info
    Then a resposta tem status 503 e error.code "docker_unavailable"
    And GET /api/v1/system continua respondendo 200
```

#### AC-010 — Plano de uma operação

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-010
Feature: Plano de operação

  Scenario: dry_run devolve o plano sem executar
    Given o serviço da edição "server" com sessão válida e o executor falso
    When o cliente envia POST /api/v1/operations com { command: ["install"], args: ["docker"], dry_run: true }
    Then a resposta tem status 201 com id, status "planned", plan e expires_at
    And o executor falso recebeu só ["server", "install", "docker", "--dry-run", "--json"]
```

#### AC-011 — Execução confirmada

**Cobre**: US-003, FR-006, FR-007

```gherkin
@US-003 @FR-006 @FR-007 @AC-011
Feature: Execução confirmada

  Scenario: confirm com plan_id executa o mesmo command
    Given um plano "planned" de install docker com menos de 10 minutos
    When o cliente envia POST /api/v1/operations com { command: ["install"], args: ["docker"], confirm: true, plan_id }
    Then a resposta tem status 202 com o id de uma operação "running"
    And o executor falso recebeu ["server", "install", "docker", "--json"]
    And GET /api/v1/operations/{id} termina em status "succeeded" com exit_code 0 e o envelope do command em result
```

#### AC-012 — Pedidos de operação recusados

**Cobre**: US-003, FR-006, FR-010, NFR-001, NFR-003

```gherkin
@US-003 @FR-006 @FR-010 @NFR-001 @NFR-003 @AC-012
Feature: Operação fora do contrato

  Scenario Outline: Nada executa quando o pedido viola o catálogo
    Given o serviço da edição "server" com sessão válida e o executor falso
    When o cliente envia POST /api/v1/operations com <pedido>
    Then a resposta tem status <status> e error.code "<motivo>"
    And o executor falso não recebeu nenhuma chamada sem --dry-run
    And o log de acesso registra a recusa sem os valores dos argumentos

    Examples:
      | pedido                                             | status | motivo            |
      | confirm true sem plan_id                           | 400    | plan_required     |
      | confirm true com plan_id de outro command          | 409    | plan_mismatch     |
      | confirm true com plano de mais de 10 minutos       | 409    | plan_expired      |
      | command ["credentials", "set"]                     | 400    | not_in_catalog    |
      | command ["install"] com option "--shell-hook"      | 400    | unknown_option    |
      | corpo com mais de 64 KiB                           | 413    | body_too_large    |
```

#### AC-013 — Uma operação por vez e cancelamento

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-013
Feature: Concorrência e cancelamento

  Scenario: Segunda operação recusada e cancelamento da primeira
    Given uma operação "running" no executor falso
    When o cliente confirma outra operação
    Then a resposta tem status 409, error.code "locked" e details.running com o id da primeira
    When o cliente envia DELETE /api/v1/operations/{id da primeira}
    Then o processo filho recebe SIGINT e a operação termina em "cancelled" com exit_code 130
```

#### AC-014 — WebSocket com estatísticas e operações

**Cobre**: US-004, FR-007, FR-008

```gherkin
@US-004 @FR-007 @FR-008 @AC-014
Feature: Tempo real por WebSocket

  Scenario: Assinatura de stats e operations
    Given um cliente WebSocket autenticado em /api/v1/live
    When ele envia { type: "subscribe", topics: ["stats", "operations"] }
    Then recebe { topic: "stats", at, data } a cada 2 s
    And ao confirmar uma operação recebe os eventos { topic: "operations", data: { id, seq, event } } com seq crescente
    And a última mensagem da operação traz status final e result
```

#### AC-015 — SSE com os mesmos eventos

**Cobre**: US-004, FR-008, NFR-002

```gherkin
@US-004 @FR-008 @NFR-002 @AC-015
Feature: Tempo real por SSE

  Scenario: Cliente SSE recebe eventos nomeados e keepalive
    Given um cliente autenticado em GET /api/v1/events?topics=stats,operations
    Then a resposta tem Content-Type text/event-stream e começa com "retry: 5000"
    And recebe "event: stats" com o mesmo data do WebSocket em até 2 s
    And recebe um comentário de keepalive a cada 15 s sem tráfego
```

#### AC-016 — Recusas e limites do tempo real

**Cobre**: US-004, US-005, FR-008, NFR-003

```gherkin
@US-004 @US-005 @FR-008 @NFR-003 @AC-016
Feature: Proteção do tempo real

  Scenario: Upgrade sem credencial, origem estranha, excesso de clientes e revogação
    Given o serviço com 32 clientes WebSocket conectados
    When um cliente sem credencial pede o upgrade
    Then recebe 401 com error.code "session_required" antes do upgrade
    When um cliente com sessão e Origin de outro host pede o upgrade
    Then recebe 403 com error.code "cross_origin"
    When o 33º cliente autenticado pede o upgrade
    Then recebe 503 com error.code "too_many_clients"
    When a chave da API de um cliente conectado é revogada
    Then a conexão dele é fechada com o código 4401 em até 5 s
```

#### AC-017 — Chave da API e API desligada

**Cobre**: US-005, FR-002, NFR-001

```gherkin
@US-005 @FR-002 @NFR-001 @AC-017
Feature: Autenticação por chave

  Scenario: Chave aceita com a API ligada e recusada com a API desligada
    Given a API habilitada e uma chave válida
    When o cliente envia GET /api/v1/system com Authorization Bearer
    Then a resposta tem status 200
    Given a API desligada
    When o cliente repete a chamada com a mesma chave
    Then a resposta tem status 403 com error.code "api_disabled"
    And a mesma chamada com o cookie da sessão continua 200
    And nenhuma das respostas contém a chave nem o digest
```

#### AC-018 — Sem conta e chave errada repetida

**Cobre**: US-005, FR-002, NFR-003

```gherkin
@US-005 @FR-002 @NFR-003 @AC-018
Feature: Primeira execução e limite de tentativas

  Scenario: Instalação sem conta e força bruta de chave
    Given o serviço sem conta criada
    When o cliente envia GET /api/v1/system
    Then a resposta tem status 409 com error.code "setup_required"
    Given uma conta criada e a API habilitada
    When o mesmo IP envia 5 chamadas com chaves erradas em menos de 15 minutos
    Then cada uma recebe 401 com error.code "invalid_key"
    And a 6ª chamada recebe 429 com Retry-After, mesmo com uma chave válida
```

#### AC-019 — Sessão com origem estranha em escrita

**Cobre**: US-005, FR-002, FR-006

```gherkin
@US-005 @FR-002 @FR-006 @AC-019
Feature: Proteção contra requisição forjada

  Scenario: POST com cookie de sessão e Origin de outro host
    Given uma sessão válida
    When um POST /api/v1/operations chega com o cookie e Origin "http://evil.example"
    Then a resposta tem status 403 com error.code "cross_origin"
    And o executor falso não recebe nenhuma chamada
```

#### AC-020 — OpenAPI completo

**Cobre**: US-006, FR-009, NFR-004

```gherkin
@US-006 @FR-009 @NFR-004 @AC-020
Feature: Documento OpenAPI

  Scenario: Todas as rotas registradas aparecem
    Given o serviço da edição "server" com sessão válida
    When o cliente envia GET /api/v1/openapi.json
    Then o documento declara openapi "3.1.0" e passa na validação estrutural
    And cada rota do registro aparece com método, parâmetros, schema de resposta e os esquemas de segurança cookieAuth e bearerAuth
```

#### AC-021 — OpenAPI por edição

**Cobre**: US-006, FR-003, FR-009

```gherkin
@US-006 @FR-003 @FR-009 @AC-021
Feature: OpenAPI segue a edição

  Scenario: Rota da Omarchy só no documento da Omarchy
    Given o serviço da edição "omarchy"
    Then o openapi.json lista GET /api/v1/qemu
    Given o serviço da edição "server"
    Then o openapi.json não lista GET /api/v1/qemu
```

#### AC-022 — OpenAPI exige autenticação

**Cobre**: US-006, FR-002, FR-009

```gherkin
@US-006 @FR-002 @FR-009 @AC-022
Feature: OpenAPI protegido

  Scenario: Documento sem credencial
    Given o serviço com conta criada
    When um cliente sem cookie e sem Bearer envia GET /api/v1/openapi.json
    Then a resposta tem status 401 com error.code "session_required" e o corpo não contém nenhuma rota
```

#### AC-023 — Log do serviço sem segredos

**Cobre**: US-005, FR-010, NFR-001

```gherkin
@US-005 @FR-010 @NFR-001 @AC-023
Feature: Log do serviço

  Scenario: Operações registradas e nenhuma credencial no arquivo
    Given o serviço com sessão válida e uma chave válida
    When o cliente planeja e confirma uma operação com cookie e outra com Bearer
    Then logs/service.log ganha os eventos operation_planned, operation_started e operation_finished com id, command, status, actor "session" ou "key:<prefixo>" e ip
    And nenhuma linha do arquivo, inclusive as linhas http da spec 0029, contém o cookie, o cabeçalho Authorization, a chave, o digest ou a query string
```

#### AC-024 — Operação que falha

**Cobre**: US-003, FR-007, FR-010

```gherkin
@US-003 @FR-007 @FR-010 @AC-024
Feature: Falha de operação

  Scenario: Command termina com código diferente de zero
    Given o executor falso configurado para sair com 13 e o envelope de SUDO_PASSWORD
    When o cliente confirma a operação
    Then GET /api/v1/operations/{id} mostra status "failed", exit_code 13 e result.error.name "SUDO_PASSWORD"
    And a tabela operations guarda actor, command, args, started_at e finished_at
```

#### AC-025 — Paridade com a TUI

**Cobre**: FR-003, FR-006, NFR-004

```gherkin
@FR-003 @FR-006 @NFR-004 @AC-025
Feature: Paridade entre TUI e API

  Scenario Outline: Cada módulo e cada ação da TUI existem na API
    Given a edição "<edição>"
    Then cada id de availableScreens() tem rota de leitura em GET /api/v1/modules
    And cada command que a TUI da edição executa tem entrada no catálogo de operações

    Examples:
      | edição  |
      | remote  |
      | server  |
      | linux   |
      | omarchy |
```

#### AC-026 — Preferências e Sobre no system

**Cobre**: US-001, FR-003, NFR-004

```gherkin
@US-001 @FR-003 @NFR-004 @AC-026
Feature: Leituras para a web

  Scenario: Valores iniciais da web
    Given settings.json com idioma "en" e tema "day" e edition.json com "linux"
    When "GET /api/v1/system" é chamado com sessão
    Then data.tui traz language "en" e theme "day" e data.default_edition traz "linux"
    And sem os arquivos os valores são "pt-BR", "night" e null
    And data.binary e data.update trazem os campos da tela Sobre
```

#### AC-027 — Netcheck e ficha da conta

**Cobre**: US-001, FR-003, NFR-004

```gherkin
@US-001 @FR-003 @NFR-004 @AC-027
Feature: Leituras para a web

  Scenario: Leituras das teclas da TUI
    Given o cliente do Tailscale e a conta "ana" no NSS
    When "GET /api/v1/tailscale/netcheck" e "GET /api/v1/users/ana" são chamados
    Then o netcheck traz as leituras ou null sem cliente
    And a ficha traz uid, home, shell, grupos, regras do sudo e passwordStatus
    And "GET /api/v1/users/nobody-here" responde 404 e um nome inválido 400
    And "GET /api/v1/overview" responde 200 com os cartões dos módulos, pela mesma leitura da Home da TUI
```

#### AC-028 — Catálogo pela tabela de paridade

**Cobre**: US-003, FR-006, NFR-001, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-004 @AC-028
Feature: Operações

  Scenario: Command fora da tabela
    Given a tabela de paridade da edição
    When o catálogo é listado
    Then os caminhos são os mesmos de webOperations
    When "self uninstall", "skill install", "credentials set" ou "service api-key create" são pedidos
    Then a resposta é 403 command_not_allowed, nada roda e o log registra a recusa sem os argumentos
```

#### AC-029 — Ações do Docker

**Cobre**: US-002, US-003, FR-006, FR-005

```gherkin
@US-002 @US-003 @FR-006 @FR-005 @AC-029
Feature: Operações

  Scenario: Acesso ao Docker
    Given o acesso ao Docker desligado
    When "docker container stop x1" é pedido
    Then a resposta é 403 docker_disabled
    Given o acesso ligado
    Then start, stop, restart e remove de container, image, volume e network são aceitos
    And remove roda com --yes depois da confirmação
```

#### AC-030 — Login por URL e doctor --fix

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-030
Feature: Operações

  Scenario: Exceções do terminal
    Given a edição Remote
    When "tailscale login" é planejado
    Then o argv traz --url-only
    And "doctor" com fix true roda "doctor --fix"
    And só "qemu vm console" fica no terminal
    And na Server "tailscale login" recebe 403 command_not_allowed
```

#### AC-031 — Segredo pelo stdin

**Cobre**: US-003, FR-011, NFR-001

```gherkin
@US-003 @FR-011 @NFR-001 @AC-031
Feature: Operações com segredo

  Scenario: Criar conta com senha
    Given um plano de "user create ana --sudo"
    When a confirmação chega com stdin_secret
    Then o command roda com --password-stdin e recebe o segredo no stdin
    And o segredo não aparece em operations, operation_events, auth_events, log nem resposta
```

#### AC-032 — Segredo só com sessão

**Cobre**: US-005, FR-011, FR-002, NFR-001

```gherkin
@US-005 @FR-011 @FR-002 @NFR-001 @AC-032
Feature: Operações com segredo

  Scenario: Chave da API
    Given a API ligada e uma chave válida
    When a confirmação de "user create" chega com stdin_secret e a chave
    Then a resposta é 403 session_required e nada roda
```

#### AC-033 — Segredo no command certo

**Cobre**: US-003, FR-011, FR-006

```gherkin
@US-003 @FR-011 @FR-006 @AC-033
Feature: Operações com segredo

  Scenario: Validação do campo
    Given uma sessão válida
    When a confirmação de "user create" chega sem stdin_secret
    Then a resposta é 400 usage com field stdin_secret
    And stdin_secret em "install" ou no plano recebe 400 usage
    And stdin_secret vazio recebe 400
```

#### AC-034 — Lock entre MCP e API

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-034
Feature: Operações

  Scenario: Operação do MCP em andamento
    Given uma linha running do MCP em operations
    When a API pede uma operação nova
    Then a resposta é 409 locked com details.running igual ao id da operação do MCP
```

#### AC-035 — Executor real e envelope indentado

**Cobre**: US-003, FR-006, FR-007, FR-010

```gherkin
@US-003 @FR-006 @FR-007 @FR-010 @AC-035
Feature: Operações

  Scenario: Binário de verdade
    Given o executor que roda main.ts
    When "doctor --fix --dry-run --json" é planejado
    Then o plano é lido do envelope indentado em várias linhas
    And uma execução com eventos NDJSON e envelope indentado termina succeeded com result e os eventos
```

#### AC-036 — Passos ao vivo

**Cobre**: US-004, FR-008, FR-010

```gherkin
@US-004 @FR-008 @FR-010 @AC-036
Feature: Operações

  Scenario: Eventos por passo
    Given um plano de dois passos
    When executePlan roda com --json
    Then cada passo vira uma linha NDJSON no stdout antes do envelope
    And sem --json o stdout não recebe os eventos e as pessoas veem os passos no stderr
```

#### AC-037 — Homepage no inventário

**Cobre**: US-001, FR-003, NFR-004

```gherkin
@US-001 @FR-003 @NFR-004 @AC-037
Feature: Leituras para a web

  Scenario: Link do item
    When "GET /api/v1/inventory" é chamado
    Then cada item traz a homepage com http ou https
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Toda resposta JSON das rotas desta spec deve usar o envelope
  do roteador da spec 0029, `{ ok: true, data }` ou `{ ok: false, error: {
  code, message, details? } }`, com `code` em texto da tabela da seção 10;
  um `AppError` vira `code` igual ao nome do código de saída em minúsculas,
  com `details.exit_code`, e o status HTTP segue a mesma tabela.
- **FR-002**: Toda rota desta spec deve ser registrada com `auth:
  "session-or-key"` no roteador da spec 0029 (exceto nenhuma) e, pelo
  guarda da spec 0030, aceitar sessão válida ou `Authorization: Bearer
  <chave>` válida com a API habilitada, recusando com `409 setup_required`
  antes da conta, `401 session_required` sem credencial, `401 invalid_key`,
  `403 api_disabled`, `403 cross_origin` para sessão com origem estranha em
  escrita e no upgrade, e `429` depois de 5 falhas por IP em 15 min, contando
  também as chaves inválidas.
- **FR-003**: O serviço deve expor as leituras `system`, `modules`, `disks`,
  `directories`, `inventory`, `doctor`, `tailscale`, `machine`, `users`,
  `logs` e, na Omarchy, `qemu`, cada uma lida pelos mesmos módulos que a TUI
  usa, e devolver `404 NOT_FOUND` para um módulo que a edição não tem.
- **FR-004**: O serviço deve expor `stats/live` com a última leitura do
  coletor e `measured_at`, e `stats/history` com `metric`, `from`, `to` e
  `step`, intervalo de no máximo 7 dias, passo mínimo de 60 s, no máximo
  10.080 pontos e métricas da lista publicada pela spec 0029.
- **FR-005**: Com o acesso ao Docker habilitado, o serviço deve expor
  `docker/info`, `docker/containers`, `docker/services`, `docker/networks`,
  `docker/volumes` (com `size_bytes` e `size_measured_at`) e
  `docker/images`; com o acesso desligado, deve responder `403
  docker_disabled` sem abrir o socket; com o socket indisponível, deve
  responder `503 docker_unavailable`.
- **FR-006**: `POST /api/v1/operations` deve aceitar só commands do catálogo
  da edição, com argumentos e opções validados pela árvore registrada;
  com `dry_run` (padrão) deve rodar o command com `--dry-run` e devolver o
  plano com `id` e `expires_at` (10 minutos); com `confirm: true` deve exigir
  `plan_id` de um plano válido do mesmo command, argumentos e opções, e só
  então rodar o command sem `--dry-run`.
- **FR-007**: O serviço deve permitir uma operação em execução por vez
  (`409 locked` para a segunda), guardar cada operação e seus eventos,
  expor `GET /api/v1/operations` (últimas 50) e
  `GET /api/v1/operations/{id}` com `status`, `exit_code`, `events` e
  `result`, e cancelar com `DELETE /api/v1/operations/{id}`, que envia
  SIGINT ao processo e registra `cancelled`.
- **FR-008**: O serviço deve publicar os tópicos `stats` (a cada 2 s, pelo
  `LiveSampler`), `docker` (a cada ciclo do coletor por `onCycle`, só com o
  Docker habilitado) e `operations` (a cada evento) por WebSocket em `/api/v1/live`, com assinatura por mensagem
  `subscribe`, e por SSE em `/api/v1/events?topics=`, com `retry: 5000`,
  keepalive a cada 15 s, no máximo 32 clientes simultâneos e fechamento em
  até 5 s quando a credencial do cliente deixa de valer.
- **FR-009**: `GET /api/v1/openapi.json` deve devolver um documento OpenAPI
  3.1 gerado do registro de rotas da edição em execução, com parâmetros,
  schemas de resposta, envelope de erro e os esquemas `cookieAuth` e
  `bearerAuth`, e exigir autenticação como as demais rotas.
- **FR-010**: O serviço deve registrar em `operations` o ator (`session`,
  `key:<prefixo público da chave>` ou `mcp`), o command e os argumentos
  validados, e gravar em `logs/service.log`, pelo `shared/service/log.ts` da
  spec 0029, os eventos `operation_planned`, `operation_started`,
  `operation_finished` e `operation_refused` com id, command, status, ator e
  IP, sem credencial e sem query string em nenhum dos dois.

- **FR-011**: `POST /api/v1/operations` deve aceitar o campo
  `stdin_secret` (texto de 1 a 4096 caracteres, sem quebra de linha nem
  NUL) só para command cujo argv fixo da tabela de paridade traz
  `--password-stdin` (hoje `user create`), só com sessão (a chave da API e
  o MCP recebem 403 `session_required`) e só na execução confirmada: o plano
  roda sem o segredo, a confirmação de `user create` sem ele recebe 400
  `usage`. O segredo trafega em memória até o stdin do processo e nunca é
  gravado em `operations`, `operation_events`, `auth_events`, log ou
  resposta.

#### Ajustes do lote de integração (2026-12-06)

- FR-003: `GET /api/v1/system` passa a trazer `tui {language, theme}`,
  `default_edition`, `binary {executable, runtime, platform, data_dir}` e
  `update {current, latest, updateAvailable, source}`, os mesmos dados da
  tela Sobre; a atualização é consultada pelo serviço a cada 6 horas e a
  rota lê só o cache. `GET /api/v1/inventory` traz a `homepage` de cada
  item. Entram `GET /api/v1/tailscale/netcheck` (tecla n da TUI, null sem
  cliente) e `GET /api/v1/users/{name}` (Enter numa conta: grupos, home,
  shell, regras do sudo e prazos da senha, como `user list <nome> --json`
  em `data.account`).
- FR-006: o catálogo deixa de ter lista própria e passa a ser derivado das
  ações com `operation: true` de `shared/parity.ts`
  (`webOperations(edition)`), conferidas por `webCommandAllowed`; command
  fora da tabela recebe 403 `command_not_allowed` e a forma inválida de um
  command permitido segue em 400 `not_in_catalog`. Entram as ações do
  Docker (container start, stop, restart e remove; image, volume e network
  remove), só com o acesso ao Docker ligado, `tailscale login --url-only`
  na Remote e `doctor --fix`; só `qemu vm console` fica no terminal. O
  MCP por HTTP usa a mesma derivação somada à sua classificação própria
  (`MACHINE_COMMANDS`).
- FR-006 e FR-010: o resultado é lido por `lastEnvelope` de
  `shared/core/cli/envelope.ts`, a mesma função do MCP, que aceita o
  envelope indentado em várias linhas depois de eventos NDJSON.
- FR-007: o lock considera também uma linha `running` em `operations`
  gravada pelo MCP ou pelo terminal, além do slot do processo; a resposta
  409 `locked` traz `details.running`.
- FR-008: `install`, `remove`, `update`, `user` e `doctor --fix`
  emitem com `--json` um evento NDJSON por passo, pelo mesmo log de
  `auto` e `docker`, e o tópico `operations` mostra os passos ao vivo; a
  saída de texto para pessoas não muda.

#### Não funcionais

- **NFR-001**: Nenhuma resposta, evento, documento OpenAPI ou linha de log
  contém senha, chave da API completa, hash da URL do MCP, digest guardado,
  cookie ou cabeçalho `Authorization`. **Verificação**: varredura de
  segredos nos testes `service-api-auth`, `service-api-operations` e
  `service-api-live`, que procuram os valores semeados em todas as saídas.
- **NFR-002**: Leituras sem Docker e sem subprocesso com p95 abaixo de
  200 ms; histórico de 7 dias de uma métrica abaixo de 500 ms; primeira
  mensagem de `stats` em até 2 s depois da assinatura. **Verificação**:
  medições em `service-api-read.test.ts` e `service-api-live.test.ts` com o
  banco de fixture (100 repetições, p95 calculado no teste).
- **NFR-003**: Corpo de `POST /operations` de no máximo 64 KiB (o roteador
  da spec 0029 limita o resto a 1 MiB), no máximo 32 clientes de tempo real,
  5 falhas de autenticação por IP em 15 min, descarte
  de mensagens `stats` para cliente com mais de 1 MiB em buffer, uma
  operação por vez e erro do Docker isolado do resto da API.
  **Verificação**: testes de limite em `service-api-operations`,
  `service-api-auth`, `service-api-live` e `service-api-docker`.
- **NFR-004**: Paridade: cada módulo de `availableScreens()` das quatro
  edições tem rota de leitura e cada ação da TUI tem entrada no catálogo;
  cada rota do registro aparece no OpenAPI. **Verificação**:
  `service-api-parity.test.ts` e `service-api-openapi.test.ts`.

#### Erros e casos-limite

- Sem conta criada → `409 setup_required` em toda rota desta spec.
- Sessão expirada ou revogada → `401 session_required`; conexão de tempo
  real fechada com `4401`.
- Chave válida com a API desligada → `403 api_disabled`.
- Rota inexistente em `/api/v1` → `404 not_found`; método não aceito →
  `405` com cabeçalho `Allow`, pelo roteador da spec 0029.
- Corpo que não é JSON ou não passa no schema → `400 usage` com
  `details.field`; corpo sem `application/json` em escrita por sessão →
  `415` pelo guarda da spec 0030.
- Corpo de `POST /operations` acima de 64 KiB → `413 body_too_large`.
- Docker desligado (`dockerAccessEnabled()` falso) → `403 docker_disabled`;
  socket ausente ou sem permissão → `503 docker_unavailable` com a causa em
  `details.cause` (`ENOENT` ou `EACCES`).
- Nenhuma leitura viva ainda → `503 no_reading` com `Retry-After: 2`.
- Command fora do catálogo → `400 not_in_catalog`; opção ou argumento não
  declarado → `400 unknown_option` ou `invalid_argument`.
- Confirmação sem plano, com plano de outro pedido ou vencido → `400
  plan_required`, `409 plan_mismatch`, `409 plan_expired`.
- Outra operação em execução, inclusive um `setupvibe` do terminal que
  segura o lock → `409 locked`.
- sudo pedindo senha sem terminal → operação `failed` com `exit_code` 13.
- Serviço reiniciado com operação `running` → ao subir, a operação passa a
  `interrupted` com `finished_at` do início do serviço.
- `logs?run=` com `/`, `..` ou nome fora de `logFiles()` → `400 usage`.
- Mais de 5 falhas de autenticação por IP em 15 min → `429` com
  `Retry-After`, pelo limitador da spec 0030.
- 33º cliente de tempo real → `503 too_many_clients`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-application-security | padrão | Login, chave da API, execução de commands e entrada externa | specify, tasks, implement, validate |
| specsfy-specialist-architecture | web-api | Endpoints HTTP, contrato e OpenAPI | specify, tasks, implement, validate |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. Nenhuma das duas está instalada no
repositório; a instalação por `npx skills add` depende de autorização do
Luiz e está registrada em Dependências.

#### Contexto existente

- Bun 1.4.5 e TypeScript, um binário por `bun build --compile`
  (`scripts/build.ts`), testes com `bun test` em `shared/tests/` e checagem
  com `bun run validate` (typecheck, testes e build).
- Árvore de commands declarativa em `shared/core/cli/registry.ts` e
  `shared/core/cli/commands.ts`, por edição; `commandShape()` resolve opções
  e argumentos aceitos.
- MCP stdio em `shared/core/mcp/server.ts` e `shared/mcp/tools.ts`, que já
  executa o próprio binário com `--json` e segue `dry_run` e `confirm`.
- Dados do usuário em `~/.setupvibe/` (`paths.base()`, sobrescrito por
  `SETUPVIBE_HOME` nos testes).
- Specs em paralelo: 0029 entrega `Bun.serve`, `service.db`, coletor e
  cliente do Docker; 0030 entrega conta, sessão, chave da API e as chaves de
  habilitação.

#### Arquitetura e módulos

- `shared/service/api/routes.ts`: tabela declarativa `API_ROUTES` (método,
  caminho, edições, schema zod de query, corpo e `data`, handler) que
  registra cada rota no roteador da spec 0029 com `registerRoute({ method,
  path, auth: "session-or-key", handler })` e alimenta o OpenAPI;
  `installApi(service)` registra as rotas da edição em execução, o WebSocket
  e o SSE, e é chamado por `startService` depois de `installAuth` da spec
  0030.
- `shared/service/api/errors.ts`: converte `AppError` e as recusas desta
  spec no envelope de erro da spec 0029 (`code` em texto, `details`) e no
  status HTTP da tabela da seção 10.
- `shared/service/api/actor.ts`: lê do guarda da spec 0030 o principal da
  requisição (`session` ou `key` com o prefixo público) e devolve o ator
  gravado nas operações; não autentica nada por conta própria.
- `shared/service/api/audit.ts`: grava os eventos `operation_*` em
  `logs/service.log` pelo `shared/service/log.ts` da spec 0029, com o ator
  e o IP, sem argumentos com valor de credencial.
- `shared/service/api/routes/system.ts`, `routes/stats.ts`,
  `routes/docker.ts`, `routes/modules.ts`: handlers de leitura. Usam
  `machineInfo()`, `detectSystem()`, o `LiveSampler` do hub,
  `seriesBetween()` e `latestMeasurements()` da spec 0029, o cliente
  `shared/service/sources/docker.ts` da spec 0029 com
  `dockerAccessEnabled()` da spec 0030, `inventoryModel`,
  `doctorFindings`, `collect()` do Tailscale, as contas do módulo
  Usuários, `logFiles`, `logEvents` e as leituras do QEMU. As funções de
  dados ficam exportadas para as tools da spec 0032.
- `shared/service/api/operations/catalog.ts`: catálogo fechado de
  operações por edição (caminho do command, se aceita `--dry-run`, ações da
  TUI que o usam), validado por `commandShape()`; nunca inclui `tui`,
  `mcp`, `service`, `completion`, `credentials`, `config` nem
  `edition`.
- `shared/service/api/operations/runner.ts`: executa
  `[...selfArgv(), edição, ...command, ...args, "--json"]` por `Bun.spawn`
  (argv sem shell), lê NDJSON linha a linha, publica eventos, guarda o
  envelope final; aceita um executor injetado nos testes e o ator `mcp` da
  spec 0032.
- `shared/service/api/operations/store.ts`: grava e lê `operations` e
  `operation_events` por `serviceDb()`, marca `interrupted` na subida e
  apaga registros com mais de 7 dias num listener de `onCycle`.
- `shared/service/api/operations/index.ts`: rotas `POST`, `GET` e
  `DELETE` de `/api/v1/operations`.
- `shared/service/api/live.ts`: hub de tópicos (`stats` pelo
  `LiveSampler` a cada 2 s, `docker` por `onCycle`, `operations` pelo
  executor), WebSocket por `upgradeWebSocket("/api/v1/live",
  "session-or-key", handlers)` e SSE por rota `GET` com resposta em stream;
  keepalive, backpressure, limite de 32 clientes e revalidação da credencial
  a cada 5 s.
- `shared/service/api/openapi.ts`: gera o OpenAPI 3.1 de `API_ROUTES` com
  `z.toJSONSchema`.

#### Migrations

- `migrations/service/0003_operations.ts`: cria `operations` e
  `operation_events` com índices por `created_at` e
  `(operation_id, seq)`, registrada em `migrations/service/index.ts`
  depois da `0001` (spec 0029) e da `0002` (spec 0030). Roda pelo executor
  de `openServiceDb()` numa transação e grava `schema_migrations(version=3)`.
  Sem migration descendente, como a regra da spec 0029.

#### Models

- O projeto não usa ORM. Os tipos `Operation` e `OperationEvent` ficam em
  `shared/service/api/operations/store.ts`. `Operation`: id, edição,
  command, args, opções, modo (`plan` ou `run`), `plan_id`, status, ator,
  plano, resultado, `exit_code`, datas. Invariante: `run` pedido pela API
  só existe com um `plan_id` de status `planned` e mesmo pedido; `run`
  vindo do MCP HTTP (spec 0032, ator `mcp`) segue o contrato `dry_run` e
  `confirm` do stdio e grava `plan_id` nulo.
- `OperationEvent`: `operation_id`, `seq` crescente, `at`, evento NDJSON
  do CLI.
- `ApiRoute` (`routes.ts`): definição declarativa que alimenta o registro
  no roteador da spec 0029 e o OpenAPI.

#### Controllers e casos de uso

- Leitura: um handler por rota em `routes/*.ts`, entrada validada por zod,
  saída no envelope, autorização feita antes pelo guarda da spec 0030.
- `createOperation` (`operations/index.ts`): valida catálogo e argumentos,
  cria o plano ou confirma e executa, publica no hub e grava a auditoria.
- `cancelOperation`: envia SIGINT ao filho e grava `cancelled`.
- WebSocket e SSE (`live.ts`): o guarda autentica antes do upgrade e do
  stream; o hub revalida a credencial a cada 5 s.

#### Views e experiência

- Não aplicável: esta spec não tem tela. A web que consome a API é das
  specs 0033 e 0034.

#### Queries e repositórios

- `stats/history`: `seriesBetween(table, from, to)` da spec 0029 sobre
  `samples`, `disk_samples`, `net_samples` ou `container_samples`
  conforme a métrica, agregada por `step` em `avg`, `min` e `max`.
  Métricas aceitas, declaradas em `routes/stats.ts`: `cpu`, `load1`,
  `load5`, `load15`, `mem_used`, `swap_used`, `disk_used:<montagem>`,
  `net_rx:<interface>`, `net_tx:<interface>`, `container_cpu:<nome>` e
  `container_mem:<nome>`.
- `operations`: últimas 50 por `created_at DESC`; eventos por
  `(operation_id, seq)`.
- `directories` e `docker/volumes`: `latestMeasurements()` da spec 0029
  (`kind` `directory` e `docker_volume`).

#### Jobs e processamento assíncrono

- A execução de uma operação é um processo filho acompanhado por uma
  promessa; não há fila persistente. Uma operação por vez; o lock do
  SetupVibe (`shared/state/lock.ts`) segue valendo para o command.
- `LiveSampler` com `tick()` a cada 2 s enquanto o serviço roda;
  publicação de `docker` no listener de `onCycle`.
- Limpeza de operações com mais de 7 dias no listener de `onCycle`.

#### Estrutura de arquivos

```text
specs/draft/0031-http-api-realtime/
  spec.md
shared/service/api/
  routes.ts
  errors.ts
  actor.ts
  audit.ts
  live.ts
  openapi.ts
  routes/system.ts
  routes/stats.ts
  routes/docker.ts
  routes/modules.ts
  operations/catalog.ts
  operations/runner.ts
  operations/store.ts
  operations/index.ts
migrations/service/
  0003_operations.ts
shared/tests/
  service-api-read.test.ts
  service-api-docker.test.ts
  service-api-operations.test.ts
  service-api-live.test.ts
  service-api-auth.test.ts
  service-api-openapi.test.ts
  service-api-parity.test.ts
  service-api-parity-ops.test.ts
  service-api-realauth.test.ts
  fixtures/service-api.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| operations | `id` TEXT (UUID v7) | `edition` TEXT, `command` TEXT (JSON array), `args` TEXT (JSON array), `options` TEXT (JSON objeto), `mode` TEXT `plan`/`run`, `plan_id` TEXT nulo, `status` TEXT, `actor` TEXT (`session`, `key:<prefixo público>` ou `mcp`), `plan` TEXT JSON nulo, `result` TEXT JSON nulo, `exit_code` INTEGER nulo, `created_at`, `started_at`, `finished_at`, `expires_at` TEXT ISO 8601, como as datas da spec 0030 | `plan_id` → `operations.id` (0..1); 1 operação → N eventos |
| operation_events | (`operation_id`, `seq`) | `at` TEXT ISO 8601, `event` TEXT JSON, no máximo 5.000 eventos por operação | N → 1 `operations` |
| `samples`, `disk_samples`, `net_samples`, `container_samples` | spec 0029 | lidas por `stats/history` | nenhuma |
| `size_measurements` | spec 0029 | lidas por `directories` e `docker/volumes` | nenhuma |
| Conta, sessões, `credentials`, configurações do serviço | spec 0030 | lidas só pelo guarda e por `apiEnabled()` e `dockerAccessEnabled()`; nunca devolvidas | nenhuma |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| operations (plan) | nenhum | POST com `dry_run` e plano gerado | planned | `expires_at` = criação + 10 min |
| operations (plan) | planned | `dry-run` falhou | failed | sem execução real |
| operations (plan) | planned | confirmação aceita | consumed | um plano confirma uma única execução |
| operations (plan) | planned | `expires_at` passou | expired | confirmação recusada com `plan_expired` |
| operations (run) | nenhum | confirmação aceita | running | pela API exige `plan_id` válido; pelo MCP HTTP grava `plan_id` nulo; uma por vez |
| operations (run) | running | filho sai com 0 | succeeded | `result` com o envelope |
| operations (run) | running | filho sai com código diferente de 0 | failed | `exit_code` e `result.error` gravados |
| operations (run) | running | DELETE | cancelled | `exit_code` 130 |
| operations (run) | running | serviço reiniciado | interrupted | `finished_at` = início do serviço |

#### Migração e retenção

- Migration `0003_operations` aditiva; não altera tabelas das specs 0029 e
  0030.
- Retenção de 7 dias para `operations` e `operation_events`, apagados por
  `created_at` no listener de `onCycle`.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é uma API HTTP consumida
  pela web (specs 0033 e 0034) e por automações; as telas ficam nessas specs.

#### Stack e convenções de interface

- Não aplicável: sem tela nesta spec. A web consome a API em React 19 e
  Tailwind 4 embutidos (decisão das specs 0033 e 0034).

#### Telas e responsabilidades

- Não aplicável: nenhuma tela é criada ou alterada.

#### Fluxo de informação e navegação

- Não aplicável a pessoas. O fluxo de uma operação pela API é: `POST` com
  `dry_run` → plano → `POST` com `confirm` e `plan_id` → eventos no tópico
  `operations` → `GET /api/v1/operations/{id}` com o resultado.

#### Menus e navegação principal

- Não aplicável: a API não tem menu; o cliente chega às rotas pelo
  `GET /api/v1/modules` e pelo `openapi.json`.

#### Formulários e ações

- Não aplicável: os corpos de requisição estão em APIs expostas.

#### Composição e disposição

- Não aplicável: sem tela. O processo é o binário compilado `setupvibe` em
  `service run` (spec 0029); o healthcheck é o `GET /healthz` da spec 0029,
  fora do prefixo `/api/v1`.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Sem tela nesta spec | Não aplicável | Não aplicável | Não aplicável | Não aplicável |

#### Estados e acessibilidade

- Não aplicável a tela. Os estados da API são os códigos e os
  `error.code` da tabela abaixo, que a web traduz em loading, vazio,
  erro, sucesso e permissão insuficiente.

#### Contrato CRUD

- **Operações**: Não aplicável
- A API não expõe CRUD de tela; operações da máquina seguem plano e
  confirmação.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera interface; cada tarefa
  registra `VISUAL: Não aplicável` com esse motivo.

#### APIs expostas

Prefixo `/api/v1`, JSON UTF-8. Toda rota é registrada com `auth:
"session-or-key"`: cookie `setupvibe_session` (spec 0030) ou
`Authorization: Bearer svk_...` com a API habilitada. Versão nova e incompatível sai em
`/api/v2`; campos novos em `data` não quebram clientes.

| Método e rota | Autenticação | Entrada | `data` na resposta | Erros |
| --- | --- | --- | --- | --- |
| GET `/system` | sessão ou chave | nenhum | `version`, `edition`, `os`, `os_version`, `kernel`, `arch`, `hostname`, `uptime_sec`, `variant` | 401, 403, 429 |
| GET `/modules` | sessão ou chave | nenhum | lista `{ id, title, route }` na ordem de `availableScreens()` | 401, 403 |
| GET `/stats/live` | sessão ou chave | nenhum | `cpu`, `per_core`, `mem`, `swap`, `load`, `net`, `disks`, `temps`, `processes`, `measured_at` | 503 sem leitura |
| GET `/stats/history` | sessão ou chave | `metric`, `from`, `to` (ISO 8601 ou ms), `step` (s) | `metric`, `step`, `points[{ at, avg, min, max }]` | 400 |
| GET `/disks` | sessão ou chave | nenhum | pontos de montagem com `size`, `used`, `available`, `percent`, taxas de leitura e escrita | nenhum |
| GET `/directories` | sessão ou chave | nenhum | `{ path, size_bytes, measured_at }` dos diretórios medidos pela 0029 | nenhum |
| GET `/docker/info` | sessão ou chave | nenhum | versão do Engine, contagens, uso de disco | 403 docker_disabled, 503 docker_unavailable |
| GET `/docker/containers` | sessão ou chave | `all` (bool) | `id`, `name`, `image`, `state`, `status`, `ports`, `cpu_percent`, `mem_bytes`, `created` | idem |
| GET `/docker/services` | sessão ou chave | nenhum | serviços do Swarm (vazio fora do Swarm) | idem |
| GET `/docker/networks` | sessão ou chave | nenhum | `id`, `name`, `driver`, `scope`, contêineres | idem |
| GET `/docker/volumes` | sessão ou chave | nenhum | `name`, `driver`, `mountpoint`, `size_bytes`, `size_measured_at` | idem |
| GET `/docker/images` | sessão ou chave | nenhum | `id`, `tags`, `size_bytes`, `created` | idem |
| GET `/inventory` | sessão ou chave | `category` | categorias e itens de `inventoryModel` com status e versões | 404 sem módulo |
| GET `/doctor` | sessão ou chave | nenhum | achados de `doctorFindings()` | nenhum |
| GET `/tailscale` | sessão ou chave | nenhum | `TailscaleSnapshot` | nenhum |
| GET `/machine` | sessão ou chave | nenhum | `machineInfo()` e a última leitura viva | nenhum |
| GET `/users` | sessão ou chave | nenhum | contas e checklist do módulo Usuários | 404 sem módulo |
| GET `/logs` | sessão ou chave | `run` | `runs` (nomes) e `events` da execução | 400 nome inválido |
| GET `/qemu` | sessão ou chave | nenhum | VMs, ISOs e doctor do QEMU (Omarchy) | 404 fora da Omarchy |
| POST `/operations` | sessão (com Origin) ou chave | `{ command: string[], args?: string[], options?: Record<string, string or boolean>, dry_run?: boolean, confirm?: boolean, plan_id?: string }` | plano: `201 { id, status: "planned", plan, expires_at }`; execução: `202 { id, status: "running" }` | 400, 403, 409, 413 |
| GET `/operations` | sessão ou chave | nenhum | últimas 50 operações sem `events` | nenhum |
| GET `/operations/{id}` | sessão ou chave | nenhum | operação com `events` e `result` | 404 |
| DELETE `/operations/{id}` | sessão (com Origin) ou chave | nenhum | operação com `status: "cancelled"` | 404, 409 se não está `running` |
| GET `/live` (WebSocket) | sessão (com Origin) ou chave no upgrade | mensagens `subscribe` e `unsubscribe` com `topics` | mensagens `{ topic, at, data }` | 401, 403, 503 |
| GET `/events` (SSE) | sessão ou chave | `topics` | `event: <tópico>` e `data: <json>` | 401, 403, 503 |
| GET `/openapi.json` | sessão ou chave | nenhum | documento OpenAPI 3.1 (sem envelope) | 401 |

Códigos de erro (`error.code`) e status: `usage` 400, `not_found` 404,
`locked` 409, `plan_required` 400, `plan_mismatch` 409, `plan_expired` 409,
`not_in_catalog` 400, `unknown_option` 400, `invalid_argument` 400,
`body_too_large` 413, `docker_disabled` 403, `docker_unavailable` 503,
`no_reading` 503, `too_many_clients` 503, `permission` 403, `config` 500,
`generic_error` 500. Um `AppError` sem código próprio usa o nome do código
de saída em minúsculas, com `details.exit_code`. As recusas do guarda vêm
da spec 0030: `setup_required` 409, `session_required` 401, `invalid_key`
401, `api_disabled` 403, `cross_origin` 403, 415 e 429.

O que nunca sai numa resposta: senha, hash de senha, chave da API (só o
prefixo público definido pela spec 0030 aparece em `actor`), digest da chave, hash ou
digest da URL do MCP, cookie de sessão, valores de `credentials.json`.

Exposição na rede: o servidor da spec 0029 escuta em `0.0.0.0:7373` sem TLS.
A chave e o cookie trafegam em texto claro fora do Tailscale ou de um proxy
com TLS; o manual (spec 0035) recomenda Tailscale ou proxy, e o
`service status` da 0029 avisa quando o host não é loopback nem Tailscale.

#### APIs externas utilizadas

- API do Docker Engine pelo socket `/var/run/docker.sock`, pelo cliente da
  spec 0029, com timeout de 5 s por chamada e sem retry; falha vira `503
  docker_unavailable`.
- Nenhum serviço de rede externo.

#### Documentação das APIs consultadas

- Interfaces do cliente do Docker e do coletor a serem publicadas pela spec
  0029; contratos esperados registrados em Dependências e no relatório do
  lote.

#### Eventos e outros contratos

- Mensagem de tempo real: `{ topic: "stats" | "docker" | "operations", at:
  <ISO 8601>, data: <objeto> }`. Para `operations`, `data` é `{ id, seq,
  status, event }` e a última mensagem traz `status` final e `result`.
- Fechamento de WebSocket: `4401` credencial inválida ou revogada, `4408`
  sem pong em 60 s, `1013` excesso de clientes.
- Contrato com a spec 0029 (definida): `registerRoute`, `upgradeWebSocket`,
  envelope de erro e limite de 1 MiB do roteador; `onCycle`,
  `seriesBetween`, `latestMeasurements` e `serviceDb`; cliente
  `shared/service/sources/docker.ts`; `shared/service/log.ts`;
  `migrations/service/index.ts`; `startService` chama `installApi`.
- Contrato pedido à spec 0030 (rascunho): o guarda conta `invalid_key` no
  mesmo limitador por IP do login, expõe `principalOf(request)` com
  `{ kind: "session" }` ou `{ kind: "key", prefix }` para o ator, e avisa a
  revogação de sessão ou chave (evento ou consulta barata) para o hub
  fechar conexões em até 5 s. Os demais nomes (`apiEnabled()`,
  `dockerAccessEnabled()`, códigos de recusa) já estão no rascunho.
- Ajustes da implementação (2026-12-06, `specsfy-update-spec`, DEC-008):
  a mensagem de tempo real traz também `channel` (igual a `topic`) e a
  inscrição aceita `topics` ou `channels`, o nome que a web da spec 0033
  usa; há o tópico `overview` e a rota `GET /api/v1/overview`, que servem o
  resumo de `shared/overview.ts` da spec 0033; `DELETE` de uma operação que
  não está rodando responde `409 not_running`; o roteador da spec 0029
  ganhou `beforeUpgrade` no WebSocket, `checkAuth(rule, ctx)`, os cabeçalhos
  de credencial em `WebSocketData` e `server` no contexto (para o SSE
  desligar o tempo ocioso); `tailscale login` e `qemu vm console` ficam só
  no terminal (`TERMINAL_ONLY`), porque pedem QR ou console gráfico; o
  fechamento `4408` sem pong não foi implementado, o `idleTimeout` do
  `Bun.serve` cobre a conexão parada; a revogação é percebida pela
  revalidação a cada 5 s pelo guarda real, sem aviso da 0030; o ator
  `key:<prefixo>` vem do prefixo público da tabela `credentials`, porque o
  principal da 0030 é `{ kind: "key", credential: "api_key" }`.

### 11. Estratégia TDD

- **Unidade**: envelope e mapeamento de status, validação de query de
  histórico, catálogo e validação de argumentos por `commandShape()`, máquina
  de estados de `operations`, redator do log de acesso, gerador do OpenAPI.
- **Integração/contrato**: servidor de teste com `Bun.serve({ port: 0 })`
  montando `handleApi`, `SETUPVIBE_HOME` temporário, `service.db` de fixture,
  socket falso do Docker (`Bun.listen` em socket Unix temporário) e executor
  falso de commands; clientes `fetch`, `WebSocket` e leitor de SSE.
- **BDD/aceite**: os cenários AC-001 a AC-025 da seção 6 orientam um caso
  TDD por cenário, sem `.feature`.
- **Runner TDD**: `bun test`, o runner já usado em `shared/tests/` e em
  `bun run validate`. O projeto não tem PHP nem Vitest; o script
  `test:tdd` não existe e não será criado nesta spec (achado registrado no
  relatório).
- **E2E**: Não aplicável nesta spec; a jornada pela web é testada com
  Playwright nas specs 0033 e 0034.
- **Verificação manual**: uma rodada no contêiner Debian de
  `tests/containers/` com `service run` real, chamando três rotas e uma
  operação de `check`, porque o systemd e o socket real não existem no
  runner de testes.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-003, NFR-002, AC-001 | AC-001 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-001` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-001, FR-001, FR-003, NFR-004, AC-002 | AC-002 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-002` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-001, FR-001, FR-003, NFR-001, AC-003 | AC-003 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-003` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-001, FR-004, NFR-002, AC-004 | AC-004 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-004` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| FR-001, FR-004, NFR-003, AC-005 | AC-005 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-005` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-001, FR-004, NFR-002, AC-006 | AC-006 na seção 6 | caso em shared/tests/service-api-read.test.ts com marcador `SPECSFY: AC-006` | 2026-12-06: `bun test shared/tests/service-api-read.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-002, FR-005, NFR-002, AC-007 | AC-007 na seção 6 | caso em shared/tests/service-api-docker.test.ts com marcador `SPECSFY: AC-007` | 2026-12-06: `bun test shared/tests/service-api-docker.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-002, FR-005, NFR-001, AC-008 | AC-008 na seção 6 | caso em shared/tests/service-api-docker.test.ts com marcador `SPECSFY: AC-008` | 2026-12-06: `bun test shared/tests/service-api-docker.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-002, FR-005, NFR-003, AC-009 | AC-009 na seção 6 | caso em shared/tests/service-api-docker.test.ts com marcador `SPECSFY: AC-009` | 2026-12-06: `bun test shared/tests/service-api-docker.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-003, FR-006, NFR-004, AC-010 | AC-010 na seção 6 | caso em shared/tests/service-api-operations.test.ts com marcador `SPECSFY: AC-010` | 2026-12-06: `bun test shared/tests/service-api-operations.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-003, FR-006, FR-007, AC-011 | AC-011 na seção 6 | caso em shared/tests/service-api-operations.test.ts com marcador `SPECSFY: AC-011` | 2026-12-06: `bun test shared/tests/service-api-operations.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-003, FR-006, FR-010, NFR-001, NFR-003, AC-012 | AC-012 na seção 6 | caso em shared/tests/service-api-operations.test.ts com marcador `SPECSFY: AC-012` | 2026-12-06: `bun test shared/tests/service-api-operations.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-003, FR-007, NFR-003, AC-013 | AC-013 na seção 6 | caso em shared/tests/service-api-operations.test.ts com marcador `SPECSFY: AC-013` | 2026-12-06: `bun test shared/tests/service-api-operations.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-004, FR-007, FR-008, AC-014 | AC-014 na seção 6 | caso em shared/tests/service-api-live.test.ts com marcador `SPECSFY: AC-014` | 2026-12-06: `bun test shared/tests/service-api-live.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-004, FR-008, NFR-002, AC-015 | AC-015 na seção 6 | caso em shared/tests/service-api-live.test.ts com marcador `SPECSFY: AC-015` | 2026-12-06: `bun test shared/tests/service-api-live.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-004, US-005, FR-008, NFR-003, AC-016 | AC-016 na seção 6 | caso em shared/tests/service-api-live.test.ts com marcador `SPECSFY: AC-016` | 2026-12-06: `bun test shared/tests/service-api-live.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-005, FR-002, NFR-001, AC-017 | AC-017 na seção 6 | caso em shared/tests/service-api-auth.test.ts com marcador `SPECSFY: AC-017` | 2026-12-06: `bun test shared/tests/service-api-auth.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-005, FR-002, NFR-003, AC-018 | AC-018 na seção 6 | caso em shared/tests/service-api-auth.test.ts com marcador `SPECSFY: AC-018` | 2026-12-06: `bun test shared/tests/service-api-auth.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-005, FR-002, FR-006, AC-019 | AC-019 na seção 6 | caso em shared/tests/service-api-auth.test.ts com marcador `SPECSFY: AC-019` | 2026-12-06: `bun test shared/tests/service-api-auth.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-006, FR-009, NFR-004, AC-020 | AC-020 na seção 6 | caso em shared/tests/service-api-openapi.test.ts com marcador `SPECSFY: AC-020` | 2026-12-06: `bun test shared/tests/service-api-openapi.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-006, FR-003, FR-009, AC-021 | AC-021 na seção 6 | caso em shared/tests/service-api-openapi.test.ts com marcador `SPECSFY: AC-021` | 2026-12-06: `bun test shared/tests/service-api-openapi.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-006, FR-002, FR-009, AC-022 | AC-022 na seção 6 | caso em shared/tests/service-api-openapi.test.ts com marcador `SPECSFY: AC-022` | 2026-12-06: `bun test shared/tests/service-api-openapi.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-005, FR-010, NFR-001, AC-023 | AC-023 na seção 6 | caso em shared/tests/service-api-auth.test.ts com marcador `SPECSFY: AC-023` | 2026-12-06: `bun test shared/tests/service-api-auth.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-003, FR-007, FR-010, AC-024 | AC-024 na seção 6 | caso em shared/tests/service-api-operations.test.ts com marcador `SPECSFY: AC-024` | 2026-12-06: `bun test shared/tests/service-api-operations.test.ts` falhou com `Cannot find module '../../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| FR-003, FR-006, NFR-004, AC-025 | AC-025 na seção 6 | caso em shared/tests/service-api-parity.test.ts com marcador `SPECSFY: AC-025` | 2026-12-06: `bun test shared/tests/service-api-parity.test.ts` falhou com `Cannot find module '../service/api/routes'` (rodada das sete suítes: 0 pass, 30 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test` das sete suítes `shared/tests/service-api-{read,docker,operations,live,auth,openapi,parity}.test.ts` → 29 pass, 0 fail, 434 expect; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 977 pass e 3 falhas alheias (overview da spec 0033 em andamento e `credentials set via stdin`, dependente de ordem); `service-api-realauth.test.ts` repete as recusas com o guarda real da 0030 (2 pass) |
| US-001, FR-003, NFR-004, AC-026 | AC-026 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-026` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-001, FR-003, NFR-004, AC-027 | AC-027 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-027` próprio | 2026-12-06: o trecho de `GET /api/v1/overview` foi observado em RED com a correção desfeita: `bun test shared/tests/service-api-parity-ops.test.ts -t AC-027` → Expected 200, Received 500 (a rota passava a edição como retrato da máquina); netcheck e ficha da conta sem RED isolado | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-006, NFR-001, NFR-004, AC-028 | AC-028 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-028` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-002, US-003, FR-006, FR-005, AC-029 | AC-029 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-029` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-006, NFR-004, AC-030 | AC-030 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-030` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-011, NFR-001, AC-031 | AC-031 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-031` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-011, FR-002, NFR-001, AC-032 | AC-032 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-032` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-011, FR-006, AC-033 | AC-033 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-033` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-007, NFR-003, AC-034 | AC-034 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-034` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-003, FR-006, FR-007, FR-010, AC-035 | AC-035 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-035` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-004, FR-008, FR-010, AC-036 | AC-036 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-036` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |
| US-001, FR-003, NFR-004, AC-037 | AC-037 na seção 6 | caso em shared/tests/service-api-parity-ops.test.ts com marcador `SPECSFY: AC-037` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail | Regressão no relatório do lote de integração |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-002 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-003 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-005 | Unidade e integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-017 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-018 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-019 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-022 | Integração | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-001 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-002 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-003 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-021 | Integração | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-025 | Contrato | shared/tests/service-api-parity.test.ts | Passed — `bun test shared/tests/service-api-parity.test.ts` → 4 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-004 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-005 | Unidade | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-006 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-007 | Integração | shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-008 | Integração | shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-009 | Integração | shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-010 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-011 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-012 | Unidade e integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail; `bun test shared/tests/service-api-ssh-key.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-019 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-025 | Contrato | shared/tests/service-api-parity.test.ts | Passed — `bun test shared/tests/service-api-parity.test.ts` → 4 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-011 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-013 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-014 | Integração | shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-024 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-014 | Integração | shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-015 | Integração | shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-016 | Integração | shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-020 | Contrato | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-021 | Contrato | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-022 | Integração | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-012 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail; `bun test shared/tests/service-api-ssh-key.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-023 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-024 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-003 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-008 | Integração | shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-012 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail; `bun test shared/tests/service-api-ssh-key.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-017 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-023 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-001 | Medição | bun test shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-004 | Medição | bun test shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-006 | Medição | bun test shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-007 | Medição | bun test shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-015 | Medição | bun test shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-005 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-009 | Integração | shared/tests/service-api-docker.test.ts | Passed — `bun test shared/tests/service-api-docker.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-012 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail; `bun test shared/tests/service-api-ssh-key.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-013 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-016 | Integração | shared/tests/service-api-live.test.ts | Passed — `bun test shared/tests/service-api-live.test.ts` → 3 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-018 | Integração | shared/tests/service-api-auth.test.ts | Passed — `bun test shared/tests/service-api-auth.test.ts` → 4 pass, 0 fail; `bun test shared/tests/service-api-realauth.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-002 | Integração | shared/tests/service-api-read.test.ts | Passed — `bun test shared/tests/service-api-read.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-010 | Integração | shared/tests/service-api-operations.test.ts | Passed — `bun test shared/tests/service-api-operations.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-020 | Contrato | shared/tests/service-api-openapi.test.ts | Passed — `bun test shared/tests/service-api-openapi.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-025 | Contrato | shared/tests/service-api-parity.test.ts | Passed — `bun test shared/tests/service-api-parity.test.ts` → 4 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-026 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-026 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-027 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-027 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-028 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-028 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-028 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-029 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-029 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-030 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-030 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-031 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-031 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-032 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-032 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-032 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-033 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-033 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-034 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-034 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-035 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-035 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-035 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-036 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-036 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-037 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-037 | Integração | `bun test shared/tests/service-api-parity-ops.test.ts` | Passed — `bun test shared/tests/service-api-parity-ops.test.ts` → 12 pass, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY) em 2026-12-06
- **Comando**: `$SPECSFY gate spec 0031 --project .`
- **Achados**: estrutura sem erro nem aviso (US 6, FR 10, NFR 4, AC 25, DEC 7); cobertura mínima de três AC por feature, US, FR e NFR conferida; nenhum `BLOCKER`; revisão semântica pelas lentes PROD, ARCH e SEC com os achados abaixo; comentários abertos: nenhum. Especialistas `application-security` e `architecture` não instalados: a revisão seguiu `references/review-lenses.md` da skill `specsfy-04-validate`.
- **FIND-SEC-001** [P2] [Accepted] A chave da API e o cookie trafegam sem TLS em `0.0.0.0:7373` — Refs: FR-002, NFR-001 — Evidence: specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md:18 — Effect: quem observa a rede fora do Tailscale lê a credencial — Suggestion: manter o aceite da DEC-007, recomendar Tailscale ou proxy com TLS no manual (spec 0035) e o aviso do `service status` (spec 0029).
- **FIND-SEC-002** [P2] [Accepted] As operações rodam como o usuário do serviço, root na edição server — Refs: FR-006, US-003 — Evidence: shared/commands/auto.ts:187 — Effect: um pedido aceito pela API altera a máquina inteira — Suggestion: manter catálogo fechado, argv sem shell, plano obrigatório (DEC-001) e execução pelo próprio binário (DEC-002).
- **FIND-ARCH-001** [P2] [Resolved] A spec 0030 ainda não expõe três itens que esta spec usa: contar `invalid_key` no limitador por IP, `principalOf(request)` com o prefixo público da chave e o aviso de revogação para fechar conexões de tempo real — Refs: FR-002, FR-008, FR-010 — Evidence: shared/service/auth/guard.ts:187 — Effect: T028 e T039 ficam sem o contrato do guarda; os demais nomes já seguem as specs 0029 e 0030 — Suggestion: o orquestrador leva os três itens para a spec 0030 antes do Plan Gate. Resolvido em 2026-12-06: o guarda real da 0030 expõe o principal, a revogação é coberta pela revalidação de 5 s e `invalid_key` conta no limitador por IP (`keyFailures.fail(ip)`), provado pelo caso AC-018 de `shared/tests/service-api-realauth.test.ts`.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0031 --allow-draft --project .` → sem erros nem avisos (43 tarefas, 25 `[TEST] [TDD]` concluídas, 45 de 45 IDs cobertos); `$SPECSFY gate trace 0031 --project .` → `ok: true`, sete arquivos de teste lidos.
- **Achados**: T001 a T025 concluídas com RED observado em 2026-12-06: os sete arquivos `shared/tests/service-api-*.test.ts` (30 casos, 25 com marcador de AC e um da migration 0003) falharam por módulo ausente (`../../service/api/routes` pela fixture `shared/tests/fixtures/service-api.ts` e `../service/api/routes` no teste de paridade), sem erro de sintaxe ou de fixture. A fixture usa um guarda falso com as decisões da seção 10 da spec 0030 enquanto `installAuth` não chega (FIND-ARCH-001 segue aberto até a entrega da 0030). `specsfy gate database` respondeu sem erros para `bun test shared/tests/service-api-read.test.ts`: o banco dos testes é um `service.db` em `SETUPVIBE_HOME` temporário.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0031`, `gate tasks 0031`,
  `gate trace 0031`, `gate acceptance 0031`, `gate findings 0031`,
  `gate evidence 0031 --delivery` e `verify --spec 0031`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 6 US, 11 FR, 4 NFR, 37 AC e 9 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 57 de 57 tarefas e 342 de 342 itens concluídos, 58 de 58 IDs cobertos.
  - `gate trace`: Passed, 58 de 58 IDs cobertos, oito arquivos de teste lidos.
  - `gate acceptance`: Passed, os 37 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0031`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: dez arquivos com marcador `SPECSFY: SPEC-0031`, cada um rodado com `bun test <arquivo>` em 2026-12-06: 46 pass, 0 fail.
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Seção 12: a tabela ganhou as linhas de AC-026 a AC-037 (lote de integração), por requisito do `@` de cada cenário, com o resultado real de cada arquivo.
  - `gate evidence --delivery` já não acusa T034: a migration `0003_operations` passa pelo Evidence Contract.
  - FIND-ARCH-001 passou a `[Resolved]`: o guarda real conta `invalid_key` no limitador por IP (`shared/service/auth/guard.ts:187`), provado pelo caso AC-018 de `service-api-realauth.test.ts`.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Desvio de processo registrado na seção 11 e mantido aqui: no lote de integração (AC-026 a AC-037) o RED não foi isolado, porque código e casos foram escritos na mesma rodada. O Plan Gate já estava Passed com esse registro; os casos passam hoje e cobrem os AC.
  - Os manuais da API ficam com a spec 0035 (em `draft`); o item da seção 18 segue aberto.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Quando aplicável, inclua logo abaixo da linha da tarefa um item sem checkbox
`Especialista: specsfy-specialist-<nome> (<modo>)` para cada especialista.

Cada tarefa possui exatamente este checklist, atualizado durante a execução:

```markdown
  - [ ] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [ ] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [ ] **VERIFY**: Executar a verificação focal adequada.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema; se não houver interface, registrar `Não aplicável` e o motivo.
  - [ ] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11–13.
  - [ ] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
```

#### Fase 1 — RED TDD informado pelo BDD

Lane A (leitura, Docker e OpenAPI): T001 a T009 e T020 a T022. Lane B (operações, tempo real, autenticação e paridade): T010 a T019 e T023 a T025. Os arquivos de teste das duas lanes são disjuntos; todas dependem só da fixture criada em T001.

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-001, US-001, FR-001, FR-003, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-001 na seção 6, confirmar US-001, FR-001, FR-003, NFR-002 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-001` que prova que GET /api/v1/system com sessão devolve 200, o envelope e version, edition, os, kernel, arch e uptime_sec abaixo de 200 ms; cria também a fixture `shared/tests/fixtures/service-api.ts` (servidor `Bun.serve` na porta 0, `SETUPVIBE_HOME` temporário, `service.db` de fixture, socket falso do Docker e executor falso), sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-001"` e observar RED válido causado pela ausência de `shared/service/api/routes.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-001 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-002, US-001, FR-001, FR-003, NFR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-002 na seção 6, confirmar US-001, FR-001, FR-003, NFR-004 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-002` que prova que GET /api/v1/modules segue `availableScreens()` da edição linux e GET /api/v1/qemu devolve 404 NOT_FOUND, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-002"` e observar RED válido causado pela ausência de `shared/service/api/routes/modules.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-002 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-003, US-001, FR-001, FR-003, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-003 na seção 6, confirmar US-001, FR-001, FR-003, NFR-001 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-003` que prova que GET /api/v1/logs?run=../../etc/passwd devolve 400 com error.code usage e nenhum arquivo fora de `~/.setupvibe/logs` é aberto (espião em `readFileSync`), sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-003"` e observar RED válido causado pela ausência de `shared/service/api/routes/modules.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-003 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-004, US-001, FR-004, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-004 na seção 6, confirmar US-001, FR-004, NFR-002 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-004` que prova que stats/history de 7 dias com step 3600 devolve 168 pontos com at, avg, min e max em menos de 500 ms, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-004"` e observar RED válido causado pela ausência de `shared/service/api/routes/stats.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-004 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T005 [TEST] [TDD] Derivar do AC-005 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-005, FR-001, FR-004, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-005 na seção 6, confirmar FR-001, FR-004, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-005` que prova que stats/history recusa from de 8 dias, step 10 e metric desconhecida com 400, error.code usage e details.field, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-005"` e observar RED válido causado pela ausência de `shared/service/api/routes/stats.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-005 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T006 [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em shared/tests/service-api-read.test.ts — Refs: AC-006, US-001, FR-004, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-006 na seção 6, confirmar US-001, FR-004, NFR-002 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-read.test.ts o caso com marcador próprio `SPECSFY: AC-006` que prova que stats/live devolve 503 no_reading com Retry-After antes da primeira leitura e 200 com measured_at depois, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts -t "AC-006"` e observar RED válido causado pela ausência de `shared/service/api/routes/stats.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-006 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em shared/tests/service-api-docker.test.ts — Refs: AC-007, US-002, FR-005, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-007 na seção 6, confirmar US-002, FR-005, NFR-002 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-docker.test.ts o caso com marcador próprio `SPECSFY: AC-007` que prova que docker/containers e docker/volumes devolvem os campos do contrato com o socket falso habilitado, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-docker.test.ts -t "AC-007"` e observar RED válido causado pela ausência de `shared/service/api/routes/docker.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-007 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em shared/tests/service-api-docker.test.ts — Refs: AC-008, US-002, FR-005, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-008 na seção 6, confirmar US-002, FR-005, NFR-001 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-docker.test.ts o caso com marcador próprio `SPECSFY: AC-008` que prova que com o Docker desligado toda rota docker/* devolve 403 docker_disabled e o socket falso conta zero conexões, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-docker.test.ts -t "AC-008"` e observar RED válido causado pela ausência de `shared/service/api/routes/docker.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-008 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em shared/tests/service-api-docker.test.ts — Refs: AC-009, US-002, FR-005, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-009 na seção 6, confirmar US-002, FR-005, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-docker.test.ts o caso com marcador próprio `SPECSFY: AC-009` que prova que sem socket, docker/info devolve 503 docker_unavailable e /system segue 200, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-docker.test.ts -t "AC-009"` e observar RED válido causado pela ausência de `shared/service/api/routes/docker.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-009 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T010 [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/service-api-operations.test.ts — Refs: AC-010, US-003, FR-006, NFR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-010 na seção 6, confirmar US-003, FR-006, NFR-004 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-operations.test.ts o caso com marcador próprio `SPECSFY: AC-010` que prova que POST /operations com dry_run devolve 201 planned com plan e expires_at e o executor falso recebe só a chamada com `--dry-run`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts -t "AC-010"` e observar RED válido causado pela ausência de `shared/service/api/operations/index.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-010 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em shared/tests/service-api-operations.test.ts — Refs: AC-011, US-003, FR-006, FR-007 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-011 na seção 6, confirmar US-003, FR-006, FR-007 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-operations.test.ts o caso com marcador próprio `SPECSFY: AC-011` que prova que a confirmação com plan_id roda o mesmo argv sem `--dry-run` e a operação termina succeeded com result, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts -t "AC-011"` e observar RED válido causado pela ausência de `shared/service/api/operations/index.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-011 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 um caso `bun test` falhando em shared/tests/service-api-operations.test.ts — Refs: AC-012, US-003, FR-006, FR-010, NFR-001, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-012 na seção 6, confirmar US-003, FR-006, FR-010, NFR-001, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-operations.test.ts o caso com marcador próprio `SPECSFY: AC-012` que prova que as seis linhas de Examples do AC-012 são recusadas com o status e o error.code da tabela, sem chamada real ao executor e com a recusa no log sem valores, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts -t "AC-012"` e observar RED válido causado pela ausência de `shared/service/api/operations/catalog.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-012 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T013 [TEST] [TDD] [US-003] Derivar do AC-013 um caso `bun test` falhando em shared/tests/service-api-operations.test.ts — Refs: AC-013, US-003, FR-007, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-013 na seção 6, confirmar US-003, FR-007, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-operations.test.ts o caso com marcador próprio `SPECSFY: AC-013` que prova que uma segunda confirmação com operação running devolve 409 locked e o DELETE leva a primeira a cancelled com exit_code 130, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts -t "AC-013"` e observar RED válido causado pela ausência de `shared/service/api/operations/runner.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-013 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T014 [TEST] [TDD] [US-004] Derivar do AC-014 um caso `bun test` falhando em shared/tests/service-api-live.test.ts — Refs: AC-014, US-004, FR-007, FR-008 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-014 na seção 6, confirmar US-004, FR-007, FR-008 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-live.test.ts o caso com marcador próprio `SPECSFY: AC-014` que prova que um cliente WebSocket assinado em stats e operations recebe stats a cada 2 s e os eventos da operação com seq crescente e o resultado final, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-live.test.ts -t "AC-014"` e observar RED válido causado pela ausência de `shared/service/api/live.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-014 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T015 [TEST] [TDD] [US-004] Derivar do AC-015 um caso `bun test` falhando em shared/tests/service-api-live.test.ts — Refs: AC-015, US-004, FR-008, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-015 na seção 6, confirmar US-004, FR-008, NFR-002 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-live.test.ts o caso com marcador próprio `SPECSFY: AC-015` que prova que o cliente SSE recebe `retry: 5000`, `event: stats` em até 2 s e keepalive a cada 15 s (relógio falso), sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-live.test.ts -t "AC-015"` e observar RED válido causado pela ausência de `shared/service/api/live.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-015 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T016 [TEST] [TDD] [US-004] Derivar do AC-016 um caso `bun test` falhando em shared/tests/service-api-live.test.ts — Refs: AC-016, US-004, US-005, FR-008, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-016 na seção 6, confirmar US-004, US-005, FR-008, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-live.test.ts o caso com marcador próprio `SPECSFY: AC-016` que prova que upgrade sem credencial recebe 401 session_required, Origin estranha 403 cross_origin, o 33º cliente 503 e a chave revogada fecha a conexão com 4401 em até 5 s, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-live.test.ts -t "AC-016"` e observar RED válido causado pela ausência de `shared/service/api/live.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-016 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T017 [TEST] [TDD] [US-005] Derivar do AC-017 um caso `bun test` falhando em shared/tests/service-api-auth.test.ts — Refs: AC-017, US-005, FR-002, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-017 na seção 6, confirmar US-005, FR-002, NFR-001 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-auth.test.ts o caso com marcador próprio `SPECSFY: AC-017` que prova que a chave aceita com a API ligada, 403 api_disabled com a API desligada, a sessão segue 200 e nenhuma resposta contém a chave ou o digest semeados, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts -t "AC-017"` e observar RED válido causado pela ausência de do registro com `session-or-key` em `shared/service/api/routes.ts` e do guarda da spec 0030, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-017 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T018 [TEST] [TDD] [US-005] Derivar do AC-018 um caso `bun test` falhando em shared/tests/service-api-auth.test.ts — Refs: AC-018, US-005, FR-002, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-018 na seção 6, confirmar US-005, FR-002, NFR-003 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-auth.test.ts o caso com marcador próprio `SPECSFY: AC-018` que prova que sem conta toda rota devolve 409 setup_required, cinco chaves erradas recebem 401 invalid_key e a 6ª chamada do mesmo IP em 15 min devolve 429, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts -t "AC-018"` e observar RED válido causado pela ausência de do registro com `session-or-key` e da contagem de `invalid_key` no limitador da spec 0030, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-018 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T019 [TEST] [TDD] [US-005] Derivar do AC-019 um caso `bun test` falhando em shared/tests/service-api-auth.test.ts — Refs: AC-019, US-005, FR-002, FR-006 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-019 na seção 6, confirmar US-005, FR-002, FR-006 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-auth.test.ts o caso com marcador próprio `SPECSFY: AC-019` que prova que POST /operations com cookie e Origin de outro host devolve 403 cross_origin e o executor falso não é chamado, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts -t "AC-019"` e observar RED válido causado pela ausência de de `shared/service/api/operations/index.ts` registrada no roteador, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-019 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T020 [TEST] [TDD] [US-006] Derivar do AC-020 um caso `bun test` falhando em shared/tests/service-api-openapi.test.ts — Refs: AC-020, US-006, FR-009, NFR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-020 na seção 6, confirmar US-006, FR-009, NFR-004 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-openapi.test.ts o caso com marcador próprio `SPECSFY: AC-020` que prova que openapi.json declara 3.1.0, passa na checagem estrutural e lista cada rota do registro com cookieAuth e bearerAuth, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-openapi.test.ts -t "AC-020"` e observar RED válido causado pela ausência de `shared/service/api/openapi.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-020 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-006","FR-009","NFR-004"],"files":["shared/tests/service-api-openapi.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi.test.ts","exit":0}]} -->

- [x] T021 [TEST] [TDD] [US-006] Derivar do AC-021 um caso `bun test` falhando em shared/tests/service-api-openapi.test.ts — Refs: AC-021, US-006, FR-003, FR-009 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-021 na seção 6, confirmar US-006, FR-003, FR-009 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-openapi.test.ts o caso com marcador próprio `SPECSFY: AC-021` que prova que o documento da Omarchy lista GET /api/v1/qemu e o da server não lista, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-openapi.test.ts -t "AC-021"` e observar RED válido causado pela ausência de `shared/service/api/openapi.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-021 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T022 [TEST] [TDD] [US-006] Derivar do AC-022 um caso `bun test` falhando em shared/tests/service-api-openapi.test.ts — Refs: AC-022, US-006, FR-002, FR-009 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-022 na seção 6, confirmar US-006, FR-002, FR-009 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-openapi.test.ts o caso com marcador próprio `SPECSFY: AC-022` que prova que openapi.json sem credencial devolve 401 session_required sem nenhuma rota no corpo, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-openapi.test.ts -t "AC-022"` e observar RED válido causado pela ausência de `shared/service/api/openapi.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-022 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T023 [TEST] [TDD] [US-005] Derivar do AC-023 um caso `bun test` falhando em shared/tests/service-api-auth.test.ts — Refs: AC-023, US-005, FR-010, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-023 na seção 6, confirmar US-005, FR-010, NFR-001 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-auth.test.ts o caso com marcador próprio `SPECSFY: AC-023` que prova que planejar e confirmar operações gera os eventos operation_* em logs/service.log com actor e ip, e nenhuma linha do arquivo contém cookie, Authorization, chave, digest ou query string, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts -t "AC-023"` e observar RED válido causado pela ausência de `shared/service/api/audit.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-023 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T024 [TEST] [TDD] [US-003] Derivar do AC-024 um caso `bun test` falhando em shared/tests/service-api-operations.test.ts — Refs: AC-024, US-003, FR-007, FR-010 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-024 na seção 6, confirmar US-003, FR-007, FR-010 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-operations.test.ts o caso com marcador próprio `SPECSFY: AC-024` que prova que com o executor falso saindo com 13, a operação fica failed com exit_code 13, result.error.name SUDO_PASSWORD e actor gravado, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts -t "AC-024"` e observar RED válido causado pela ausência de `shared/service/api/operations/store.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-024 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

- [x] T025 [TEST] [TDD] Derivar do AC-025 um caso `bun test` falhando em shared/tests/service-api-parity.test.ts — Refs: AC-025, FR-003, FR-006, NFR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-025 na seção 6, confirmar FR-003, FR-006, NFR-004 e preparar o estado inicial com a fixture de `shared/tests/fixtures/service-api.ts`.
  - [x] **EXECUTE**: Escrever em shared/tests/service-api-parity.test.ts o caso com marcador próprio `SPECSFY: AC-025` que prova que para remote, server, linux e omarchy cada id de `availableScreens()` tem rota em /modules e cada ação da TUI tem entrada no catálogo, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity.test.ts -t "AC-025"` e observar RED válido causado pela ausência de `shared/service/api/operations/catalog.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e os IDs AC-025 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste na fixture compartilhada ou declarar que nenhum foi necessário, com o motivo.

#### Fase 2 — Fundação da API (US-001, US-005)

**Objetivo**: erros, tabela de rotas, ator e auditoria sobre o roteador da spec 0029 e o guarda da spec 0030.
**Teste independente**: `bun test shared/tests/service-api-read.test.ts shared/tests/service-api-auth.test.ts` com os casos de AC-001, AC-003, AC-005, AC-017, AC-018, AC-019 e AC-023 em GREEN (os de autenticação dependem do guarda da spec 0030).

- [x] T026 [P] [CODE] [US-001] Implementar a conversão de `AppError` e das recusas desta spec para o envelope de erro e o status HTTP da spec 0029 em shared/service/api/errors.ts — Refs: FR-001, AC-001, AC-003, AC-005 — Depends: T001, T003, T005
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, T003, T005, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Criar `apiError(code, message, details?)` e `fromAppError(error)` com `code` em texto (nome do código de saída em minúsculas e `details.exit_code`), a tabela de status da seção 10 e a integração com o envelope que o roteador da spec 0029 já emite.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T026","refs":["FR-001","AC-001","AC-003","AC-005"],"files":["shared/service/api/errors.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T027 [CODE] [US-001] Implementar `API_ROUTES`, o registro por edição com `auth: "session-or-key"` e `installApi(service)` em shared/service/api/routes.ts — Refs: FR-001, FR-002, FR-003, AC-001, AC-002, AC-022 — Depends: T001, T002, T022, T026
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, T002, T022, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Declarar cada rota com método, caminho, edições, schemas zod de query, corpo e `data`, registrar no roteador da spec 0029 só as rotas da edição em execução, validar entrada com `400 usage` e `details.field`, e registrar WebSocket e SSE por `live.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts shared/tests/service-api-openapi.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T027","refs":["FR-001","FR-002","FR-003","AC-001","AC-002","AC-022"],"files":["shared/service/api/routes.ts","shared/service/api/runtime.ts","shared/service/router.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts shared/tests/service-api-openapi.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T028 [P] [CODE] [US-005] Implementar o ator da requisição a partir do principal do guarda da spec 0030 em shared/service/api/actor.ts — Refs: FR-002, FR-010, NFR-001, AC-017, AC-018, AC-019 — Depends: T017, T018, T019, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T017, T018, T019, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Ler `principalOf(request)` do guarda da spec 0030 e devolver `session` ou `key:<prefixo público>` sem nunca tocar no valor da chave; nos testes, montar o guarda real da spec 0030 (ou o dublê com a mesma assinatura até a entrega dela) e conferir as recusas `setup_required`, `session_required`, `invalid_key`, `api_disabled`, `cross_origin` e 429.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T028","refs":["FR-002","FR-010","NFR-001","AC-017","AC-018","AC-019"],"files":["shared/service/api/actor.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-auth.test.ts shared/tests/service-api-realauth.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T029 [P] [CODE] [US-005] Implementar os eventos `operation_*` em `logs/service.log` sem credenciais em shared/service/api/audit.ts — Refs: FR-010, NFR-001, AC-023, AC-012, AC-017 — Depends: T012, T017, T023, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T012, T017, T023, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Gravar `operation_planned`, `operation_started`, `operation_finished` e `operation_refused` com id, command, status, ator e IP pelo `shared/service/log.ts` da spec 0029, sem valores de argumentos recusados, cookie, `Authorization`, chave, digest ou query string.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-auth.test.ts shared/tests/service-api-operations.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T029","refs":["FR-010","NFR-001","AC-023","AC-012","AC-017"],"files":["shared/service/api/audit.ts","shared/service/log.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-auth.test.ts shared/tests/service-api-operations.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: As rotas desta spec aparecem no roteador da spec 0029 com `session-or-key` e as recusas do guarda chegam no envelope comum.

#### Fase 3 — US-001 e US-002 Leituras e Docker (P1)

**Objetivo**: cada dado que a TUI mostra disponível em `/api/v1`.
**Teste independente**: `bun test shared/tests/service-api-read.test.ts shared/tests/service-api-docker.test.ts` em GREEN.

- [x] T030 [P] [CODE] [US-001] Implementar GET /system com versão, edição, sistema, kernel, arquitetura e uptime em shared/service/api/routes/system.ts — Refs: FR-003, NFR-002, AC-001 — Depends: T001, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Ler `manifest`, `edition()`, `detectSystem()` e `machineInfo()` e devolver os campos do contrato, sem subprocesso.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T030","refs":["FR-003","NFR-002","AC-001"],"files":["shared/service/api/routes/system.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T031 [P] [CODE] [US-001] Implementar GET /modules, /inventory, /doctor, /tailscale, /machine, /users, /logs e /qemu pelos módulos da TUI em shared/service/api/routes/modules.ts — Refs: FR-003, NFR-001, NFR-004, AC-002, AC-003 — Depends: T002, T003, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T002, T003, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Montar `/modules` a partir de `availableScreens()`, registrar cada leitura só nas edições que têm o módulo, usar `inventoryModel`, `doctorFindings`, `collect`, `machineInfo`, as contas do módulo Usuários, `logFiles` e `logEvents` com `run` restrito aos nomes de `logFiles()`, e as leituras do QEMU na Omarchy; exportar as funções de dados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T031","refs":["FR-003","NFR-001","NFR-004","AC-002","AC-003"],"files":["shared/service/api/routes/modules.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts shared/tests/service-api-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T032 [P] [CODE] [US-001] Implementar GET /stats/live, /stats/history, /disks e /directories com a lista de métricas em shared/service/api/routes/stats.ts — Refs: FR-004, NFR-002, NFR-003, AC-004, AC-005, AC-006 — Depends: T004, T005, T006, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Ler a última leitura do `LiveSampler` do hub (503 `no_reading` com `Retry-After: 2` sem leitura), declarar as métricas da seção 8, validar `from` e `to` em até 7 dias, `step` de no mínimo 60 s e no máximo 10.080 pontos, agregar `seriesBetween()` da spec 0029 e ler `latestMeasurements()` para os diretórios; exportar as funções de dados para a spec 0032.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T032","refs":["FR-004","NFR-002","NFR-003","AC-004","AC-005","AC-006"],"files":["shared/service/api/routes/stats.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T033 [P] [CODE] [US-002] Implementar as seis rotas docker/* com recusa sem tocar o socket e erro isolado em shared/service/api/routes/docker.ts — Refs: FR-005, NFR-001, NFR-002, NFR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T007, T008, T009, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Conferir `dockerAccessEnabled()` da spec 0030 antes de qualquer chamada (403 `docker_disabled`), usar o cliente `shared/service/sources/docker.ts` da spec 0029, juntar o tamanho de `latestMeasurements()` aos volumes e converter `ENOENT` e `EACCES` em 503 `docker_unavailable`; exportar as funções de dados para a spec 0032.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-docker.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T033","refs":["FR-005","NFR-001","NFR-002","NFR-003","AC-007","AC-008","AC-009"],"files":["shared/service/api/routes/docker.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-docker.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: Todas as leituras da edição server respondem no servidor de teste com o banco e o socket de fixture.

#### Fase 4 — US-003 Operações com plano e confirmação (P1)

**Objetivo**: executar pela API os mesmos commands da TUI, com plano, confirmação, progresso e resultado.
**Teste independente**: `bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-parity.test.ts` em GREEN.

- [x] T034 [CODE] [MIGRATION] [US-003] Criar a migration versionada das tabelas `operations` e `operation_events` e registrá-la em migrations/service/index.ts em migrations/service/0003_operations.ts — Refs: FR-007, FR-010, AC-011, AC-013, AC-024 — Depends: T011, T013, T024
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T011, T013 e T024, ler `openServiceDb()` e `migrations/service/index.ts` da spec 0029 e a `0002` da spec 0030, e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Criar as duas tabelas da seção 9 com os índices `operations(created_at)` e `operation_events(operation_id, seq)` numa transação, gravar `schema_migrations(version=3)` e acrescentar a migration em `migrations/service/index.ts` depois da `0002`.
  - [x] **VERIFY**: Aplicar no banco de teste com `bun test shared/tests/service-api-operations.test.ts -t "migration 0003"` (banco em `SETUPVIBE_HOME` temporário) e consultar o estado com `bun -e 'import { Database } from "bun:sqlite"; console.log(new Database(process.argv[1]).query("SELECT version, name FROM schema_migrations ORDER BY version").all())' <service.db de teste>`.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar os dois comandos com `exit: 0`, a saída da consulta e o arquivo da migration no `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar se a migration exigiu ajuste no executor da spec 0029 ou declarar que nenhum foi necessário.
  <!-- specsfy:evidence {"task":"T034","refs":["FR-007","FR-010","AC-011","AC-013","AC-024"],"files":["migrations/service/0003_operations.ts","migrations/service/index.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-operations.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/sv-0031/t034/h bun -e \"openServiceDb()\" (aplica 0001 a 0003 num service.db de teste)","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/sv-0031/t034/h bun -e \"SELECT version, name FROM schema_migrations\" → versões 1, 2 e 3 (operations); tabelas operations, operation_events e índice operations_created","exit":0}]} -->

- [x] T035 [P] [CODE] [US-003] Implementar o catálogo fechado de operações por edição validado por `commandShape()` em shared/service/api/operations/catalog.ts — Refs: FR-006, NFR-001, NFR-004, AC-012, AC-025 — Depends: T010, T012, T025
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T010, T012, T025, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Declarar cada operação (caminho do command, aceita `--dry-run`, ações da TUI que a usam), excluir `tui`, `mcp`, `service`, `completion`, `credentials`, `config` e `edition`, e validar argumentos e opções contra a árvore registrada da edição com recusas `not_in_catalog`, `unknown_option` e `invalid_argument`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-parity.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T035","refs":["FR-006","NFR-001","NFR-004","AC-012","AC-025"],"files":["shared/service/api/operations/catalog.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T036 [CODE] [US-003] Implementar a gravação e a leitura de operações, eventos, estados e retenção em shared/service/api/operations/store.ts — Refs: FR-007, FR-010, AC-011, AC-024 — Depends: T011, T024, T034
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T011, T024, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Criar `createPlan`, `consumePlan`, `startRun`, `appendEvent` (até 5.000 por operação), `finish`, `list(50)`, `get(id)`, `markInterrupted()` na subida e a limpeza de 7 dias num listener de `onCycle`, por `serviceDb()`, gravando o ator e os argumentos validados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T036","refs":["FR-007","FR-010","AC-011","AC-024"],"files":["shared/service/api/operations/store.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-operations.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T037 [P] [CODE] [US-003] Implementar o executor por `Bun.spawn` sem shell, com NDJSON, uma operação por vez e cancelamento em shared/service/api/operations/runner.ts — Refs: FR-006, FR-007, NFR-003, AC-011, AC-013, AC-024 — Depends: T011, T013, T024
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T011, T013, T024, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Executar `[...selfArgv(), edição, ...command, ...args, "--json"]` com stdin ignorado, ler stdout linha a linha, publicar cada evento, extrair o envelope com `lastEnvelope`, recusar a segunda execução com `locked` e cancelar com SIGINT; aceitar um executor injetado nos testes e o ator `mcp` da spec 0032.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T037","refs":["FR-006","FR-007","NFR-003","AC-011","AC-013","AC-024"],"files":["shared/service/api/operations/runner.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-operations.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T038 [CODE] [US-003] Implementar POST, GET e DELETE de /operations ligando catálogo, store, executor, auditoria e hub em shared/service/api/operations/index.ts — Refs: FR-006, FR-007, FR-010, AC-010, AC-011, AC-012, AC-013, AC-019, AC-024 — Depends: T010, T011, T012, T013, T019, T024, T028, T029, T035, T036, T037
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T010, T011, T012, T013, T019, T024, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Com `dry_run` rodar o command com `--dry-run` e devolver 201 planned com `expires_at` de 10 minutos; com `confirm` exigir `plan_id` válido do mesmo pedido (`plan_required`, `plan_mismatch`, `plan_expired`), recusar corpo acima de 64 KiB (`body_too_large`), consumir o plano, iniciar a execução e devolver 202; listar, detalhar e cancelar.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-auth.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T038","refs":["FR-006","FR-007","FR-010","AC-010","AC-011","AC-012","AC-013","AC-019","AC-024"],"files":["shared/service/api/operations/index.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-auth.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: Um `install docker` passa por plano, confirmação e resultado no executor falso, e o teste de paridade fica verde nas quatro edições.

#### Fase 5 — US-004 Tempo real e US-006 OpenAPI

**Objetivo**: estado vivo por WebSocket e SSE e o contrato publicado em OpenAPI.
**Teste independente**: `bun test shared/tests/service-api-live.test.ts shared/tests/service-api-openapi.test.ts` em GREEN.

- [x] T039 [P] [CODE] [US-004] Implementar o hub de tópicos, o WebSocket /live e o SSE /events com limites e revalidação em shared/service/api/live.ts — Refs: FR-007, FR-008, NFR-002, NFR-003, AC-014, AC-015, AC-016 — Depends: T014, T015, T016, T027, T037
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T014, T015, T016, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Registrar `upgradeWebSocket("/api/v1/live", "session-or-key", handlers)` e a rota SSE, aceitar `subscribe` e `unsubscribe`, publicar `stats` a cada 2 s pelo `LiveSampler`, `docker` no listener de `onCycle` com o Docker habilitado e `operations` a cada evento, enviar `retry: 5000` e keepalive de 15 s no SSE, limitar a 32 clientes, descartar `stats` com mais de 1 MiB em buffer e fechar com 4401 em até 5 s quando a credencial deixa de valer.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-live.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T039","refs":["FR-007","FR-008","NFR-002","NFR-003","AC-014","AC-015","AC-016"],"files":["shared/service/api/live.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-live.test.ts shared/tests/service-api-realauth.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T040 [P] [CODE] [US-006] Implementar o gerador OpenAPI 3.1 a partir de `API_ROUTES` da edição em shared/service/api/openapi.ts — Refs: FR-009, NFR-004, AC-020, AC-021, AC-022 — Depends: T020, T021, T022, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T020, T021, T022, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Gerar `paths` das rotas da edição com `z.toJSONSchema` para query, corpo e `data`, o envelope de erro comum, os esquemas `cookieAuth` (`setupvibe_session`) e `bearerAuth`, e servir `GET /api/v1/openapi.json` com `session-or-key`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-openapi.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T040","refs":["FR-009","NFR-004","AC-020","AC-021","AC-022"],"files":["shared/service/api/openapi.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-openapi.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T041 [CODE] [US-005] Chamar `installApi(service)` em `startService` depois de `installAuth` em shared/service/server.ts — Refs: FR-001, FR-002, FR-008, FR-010, AC-001, AC-016, AC-023 — Depends: T001, T016, T023, T027, T028, T029, T039
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, T016, T023, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Acrescentar a chamada a `installApi(service)` e `markInterrupted()` na subida do serviço da spec 0029, depois de `installAuth` da spec 0030 e antes de abrir a porta. Depende da entrega de `shared/service/server.ts` pela spec 0029.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-read.test.ts shared/tests/service-api-auth.test.ts shared/tests/service-api-live.test.ts` com os casos dos ACs em GREEN e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T041","refs":["FR-001","FR-002","FR-008","FR-010","AC-001","AC-016","AC-023"],"files":["shared/service/server.ts","shared/tests/service-server.test.ts","shared/tests/fixtures/service-api.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-server.test.ts shared/tests/service-api-realauth.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: O servidor de teste atende leitura, operação, WebSocket, SSE e OpenAPI na mesma porta.

#### Fase final — Qualidade e contexto persistente

- [x] T042 [DOC] Registrar `operations` e `operation_events`, dono, retenção e índices em .specsfy/DATABASE.md — Refs: FR-007, FR-010, AC-011, AC-024 — Depends: T034
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler a migration de T034 e o quadro atual de `.specsfy/DATABASE.md`.
  - [x] **EXECUTE**: Acrescentar as duas tabelas no quadro de estruturas, a fonte `service.db` (bun:sqlite, WAL) se a spec 0029 ainda não tiver registrado, o dono (spec 0031) e a retenção de 7 dias, sem apagar conteúdo humano.
  - [x] **VERIFY**: Rodar `$SPECSFY context monitor --project . --check --paths .specsfy/DATABASE.md` sem `PENDING` de banco.
  - [x] **VISUAL**: Não aplicável: documento de contexto sem interface.
  - [x] **EVIDENCE**: Registrar o comando do monitor e o trecho alterado na seção 13.
  - [x] **IMPROVE**: Registrar se faltou alguma coluna no quadro ou declarar que nenhum ajuste foi necessário.
  <!-- specsfy:evidence {"task":"T042","refs":["FR-007","FR-010","AC-011","AC-024"],"files":[".specsfy/DATABASE.md","PROJECT.md"],"commands":[{"run":"$SPECSFY context monitor --project . --check --paths .specsfy/DATABASE.md,PROJECT.md,migrations/service/0003_operations.ts,migrations/service/index.ts,shared/service/api/routes.ts,shared/service/server.ts","exit":0}]} -->

- [x] T043 [TEST] Executar a regressão completa dos testes em shared/tests/ com `bun run validate` e os gates trace e evidence — Refs: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-025 — Depends: T026, T027, T028, T029, T030, T031, T032, T033, T035, T036, T037, T038, T039, T040, T041, T042
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Identificar os sete arquivos de teste, o build e os gates da seção 13.
  - [x] **EXECUTE**: Rodar `bun run validate`, `$SPECSFY gate trace 0031` e `$SPECSFY gate evidence 0031 --delivery`, mais a rodada manual no contêiner Debian de `tests/containers/` descrita na seção 11.
  - [x] **VERIFY**: Confirmar 25 marcadores `SPECSFY:` com GREEN, typecheck e build sem erro e nenhum gap de rastreabilidade.
  - [x] **VISUAL**: Não aplicável: a regressão desta spec não tem tela; a revisão visual da web é das specs 0033 e 0034.
  - [x] **EVIDENCE**: Registrar contagens, comandos e saídas na seção 13 e as colunas GREEN e Refactor da seção 11.
  - [x] **IMPROVE**: Registrar a retrospectiva do lote e os achados do beta do Specsfy.
  <!-- specsfy:evidence {"task":"T043","refs":["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-025"],"files":["shared/tests/service-api-realauth.test.ts"],"commands":[{"run":"TMPDIR=~/.cache/sv-0031/tmp bun test shared/tests/service-api-read.test.ts shared/tests/service-api-docker.test.ts shared/tests/service-api-operations.test.ts shared/tests/service-api-live.test.ts shared/tests/service-api-auth.test.ts shared/tests/service-api-openapi.test.ts shared/tests/service-api-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->
- [x] T044 [TEST] [TDD] [US-001] Derivar do AC-026 o caso `GET /api/v1/system traz idioma e tema da TUI, a edição padrão, o binário e a atualização` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-026, US-001, FR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-026 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-026`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-026 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T044","refs":["AC-026","US-001","FR-003","NFR-004"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T045 [TEST] [TDD] [US-001] Derivar do AC-027 o caso `netcheck do Tailscale e ficha de uma conta pelas mesmas leituras da TUI` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-027, US-001, FR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-027 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-027`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-027 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T045","refs":["AC-027","US-001","FR-003","NFR-004"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T046 [TEST] [TDD] [US-003] Derivar do AC-028 o caso `command fora da tabela de paridade recebe 403 command_not_allowed` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-028, US-003, FR-006, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-028 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-028`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-028 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T046","refs":["AC-028","US-003","FR-006","NFR-001","NFR-004"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T047 [TEST] [TDD] [US-002] Derivar do AC-029 o caso `ações do Docker passam no catálogo só com o acesso ao Docker ligado` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-029, US-002, US-003, FR-006, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-029 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-029`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-029 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T047","refs":["AC-029","US-002","US-003","FR-006","FR-005"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T048 [TEST] [TDD] [US-003] Derivar do AC-030 o caso `tailscale login --url-only na Remote e doctor --fix passam; o login interativo fica no terminal` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-030, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-030 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-030`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-030 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T048","refs":["AC-030","US-003","FR-006","NFR-004"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T049 [TEST] [TDD] [US-003] Derivar do AC-031 o caso `o segredo chega ao stdin do command e não fica no banco, no log nem na resposta` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-031, US-003, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-031 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-031`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-031 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T049","refs":["AC-031","US-003","FR-011","NFR-001"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T050 [TEST] [TDD] [US-005] Derivar do AC-032 o caso `stdin_secret só com sessão: a chave da API é recusada sem executar` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-032, US-005, FR-011, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-032 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-032`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-032 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T050","refs":["AC-032","US-005","FR-011","FR-002","NFR-001"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T051 [TEST] [TDD] [US-003] Derivar do AC-033 o caso `user create confirmado exige stdin_secret e os outros commands o recusam` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-033, US-003, FR-011, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-033 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-033`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-033 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T051","refs":["AC-033","US-003","FR-011","FR-006"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T052 [TEST] [TDD] [US-003] Derivar do AC-034 o caso `operação running do MCP no banco faz a API responder locked` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-034, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-034 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-034`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-034 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T052","refs":["AC-034","US-003","FR-007","NFR-003"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T053 [TEST] [TDD] [US-003] Derivar do AC-035 o caso `o executor real lê o envelope de várias linhas e os eventos NDJSON viram eventos da operação` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-035, US-003, FR-006, FR-007, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-035 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-035`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-035 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T053","refs":["AC-035","US-003","FR-006","FR-007","FR-010"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T054 [TEST] [TDD] [US-004] Derivar do AC-036 o caso `executePlan com --json escreve um evento NDJSON por passo antes do envelope e o texto não muda` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-036, US-004, FR-008, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-036 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-036`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-036 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T054","refs":["AC-036","US-004","FR-008","FR-010"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T055 [TEST] [TDD] [US-001] Derivar do AC-037 o caso `cada item do inventário traz a homepage do item` em shared/tests/service-api-parity-ops.test.ts — Refs: AC-037, US-001, FR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-037 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-parity-ops.test.ts com o marcador próprio `SPECSFY: SPEC-0031 AC-037`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-parity-ops.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-037 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T055","refs":["AC-037","US-001","FR-003","NFR-004"],"files":["shared/tests/service-api-parity-ops.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T056 [CODE] [US-003] Derivar o catálogo de shared/parity.ts em shared/service/api/operations/catalog.ts, aceitar stdin_secret e o lock do banco em shared/service/api/operations/index.ts e unificar o envelope em shared/core/cli/envelope.ts — Refs: AC-028, US-003, FR-006, NFR-001, NFR-004, AC-029, US-002, FR-005, AC-030, AC-031, FR-011, AC-032, US-005, FR-002, AC-033, AC-034, FR-007, NFR-003, AC-035, FR-010 — Depends: T046, T047, T048, T049, T050, T051, T052, T053
  - [x] **PREP**: Reler do disco os arquivos centrais tocados e os relatórios das specs 0029 a 0034.
  - [x] **EXECUTE**: `parityEntries`, `command_not_allowed`, `machineCommands` para o MCP por HTTP; `checkFlags` e `runningRow`; `createSpawnExecutor` em shared/service/api/operations/runner.ts; shared/mcp/tools.ts usa o mesmo envelope; o AC-018 com o guarda real fica em shared/tests/service-api-realauth.test.ts.
  - [x] **VERIFY**: `bun test shared/tests/service-api-parity-ops.test.ts`, `bun test shared/tests/service-api-operations.test.ts shared/tests/service-api-realauth.test.ts` verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrado no relatório do lote de integração.
  - [x] **IMPROVE**: Nenhuma melhoria além do escopo: mudanças no menor trecho dos arquivos centrais.
  <!-- specsfy:evidence {"task":"T056","refs":["AC-028","US-003","FR-006","NFR-001","NFR-004","AC-029","US-002","FR-005","AC-030","AC-031","FR-011","AC-032","US-005","FR-002","AC-033","AC-034","FR-007","NFR-003","AC-035","FR-010"],"files":["shared/service/api/operations/catalog.ts","shared/service/api/operations/index.ts","shared/service/api/operations/runner.ts","shared/core/cli/envelope.ts","shared/mcp/tools.ts","shared/service/mcp-http/runner.ts","shared/service/api/errors.ts","shared/service/api/runtime.ts","shared/tests/service-api-realauth.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0}]} -->

- [x] T057 [CODE] [US-001] Ampliar shared/service/api/routes/system.ts e shared/service/api/routes/modules.ts, emitir os eventos em shared/commands/execute.ts e quebrar o ciclo com shared/core/tui/screens/ids.ts — Refs: AC-026, US-001, FR-003, NFR-004, AC-027, AC-036, US-004, FR-008, FR-010, AC-037 — Depends: T044, T045, T054, T055
  - [x] **PREP**: Reler do disco os arquivos centrais tocados e os relatórios das specs 0029 a 0034.
  - [x] **EXECUTE**: system com tui, default_edition, binary e update (cache, consulta a cada 6 horas em shared/service/api/routes.ts); inventory com homepage; rotas tailscale/netcheck e users/:name com `moduleDeps`; `openRunLog(command, { json })`; shared/overview.ts lê os ids sem importar a TUI.
  - [x] **VERIFY**: `bun test shared/tests/service-api-parity-ops.test.ts` e `bun test shared/tests/tailscale-machine.test.ts` (isolado) verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrado no relatório do lote de integração.
  - [x] **IMPROVE**: Nenhuma melhoria além do escopo: mudanças no menor trecho dos arquivos centrais.
  <!-- specsfy:evidence {"task":"T057","refs":["AC-026","US-001","FR-003","NFR-004","AC-027","AC-036","US-004","FR-008","FR-010","AC-037"],"files":["shared/service/api/routes/system.ts","shared/service/api/routes.ts","shared/service/api/routes/modules.ts","shared/commands/execute.ts","shared/commands/service.ts","shared/core/tui/screens/ids.ts","shared/core/tui/screens/index.ts","shared/overview.ts","shared/tests/commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-parity-ops.test.ts","exit":0},{"run":"bun test shared/tests/tailscale-machine.test.ts","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 → T002/T003/T005 → T026 → T027 → T028 → T030 a T033 e T034 → T035/T036/T037 → T038 → T039/T040 → T041 → T042 → T043.
- Tarefas paralelas: depois de T001, a lane A (T002 a T009, T020 a T022) e a lane B (T010 a T019, T023 a T025) escrevem arquivos de teste disjuntos e rodam em dois agentes. Na fase de código, T026 e T029 não compartilham arquivo; T030, T031, T032 e T033 tocam um arquivo cada; T035 e T037 são independentes; T039 e T040 também.
- Dependências de outras specs: T001 (fixture) monta o serviço com `startService` da spec 0029 (porta 0, `SETUPVIBE_HOME` temporário) e o guarda da spec 0030, ou dublês com as mesmas assinaturas enquanto essas entregas não chegam; T027 e T039 usam `registerRoute` e `upgradeWebSocket` da spec 0029; T028 depende do guarda da spec 0030 e do `principalOf(request)` pedido a ela; T029 usa `shared/service/log.ts` da spec 0029; T032 e T033 usam `seriesBetween`, `latestMeasurements` e o cliente do Docker da spec 0029 e `dockerAccessEnabled()` da spec 0030; T034 entra depois das migrations `0001` (spec 0029) e `0002` (spec 0030); T041 edita `shared/service/server.ts` da spec 0029 depois de `installAuth` da spec 0030; a web das specs 0033 e 0034 depende de T038, T039 e T040; o MCP HTTP da spec 0032 reaproveita as funções de dados de T031 a T033 e o executor de T036 e T037.
- Estratégia de MVP: US-005 e US-001 (fundação e leituras) entregam valor sozinhas para painéis; US-002 e US-003 vêm em seguida; US-004 e US-006 fecham a entrega para a web.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0029 (definida): `startService` em `shared/service/server.ts`,
  roteador com `registerRoute`, `setAuthGuard` e `upgradeWebSocket`,
  `openServiceDb` com `migrations/service/index.ts`, `onCycle`,
  `seriesBetween`, `latestMeasurements`, `serviceDb`, cliente
  `shared/service/sources/docker.ts` e `shared/service/log.ts`.
- Spec 0030 (rascunho): guarda instalado por `installAuth`, `apiEnabled()`,
  `dockerAccessEnabled()`, limitador de 5 falhas por IP em 15 min, e os
  acréscimos pedidos por esta spec: contar `invalid_key` no limitador,
  `principalOf(request)` e aviso de revogação de sessão ou chave.
- Instalação das skills `specsfy-specialist-application-security` e
  `specsfy-specialist-architecture`, que depende de autorização do Luiz.

#### Riscos

- A API executa commands como o usuário do serviço (root na `server`) →
  catálogo fechado, argv sem shell, plano obrigatório antes da execução,
  conferência de Origin, limite de tentativas e eventos `operation_*` no log
  do serviço.
- Chave e cookie em texto claro na rede sem TLS → manual recomenda
  Tailscale ou proxy com TLS e o `service status` da 0029 avisa; a chave
  nunca vai na query string.
- Assinaturas das specs 0029 e 0030 mudarem durante a escrita em paralelo →
  o relatório do lote lista os contratos esperados e T001 usa dublês com as
  mesmas assinaturas até a integração.
- A `specsfy-documentator` reconstrói `docs/`, que no SetupVibe guarda os
  manuais das edições → antes de rodar, confirmar com o orquestrador o
  destino da reconstrução para não sobrescrever os manuais.
- Commands sem `--dry-run` no catálogo → o plano é montado pela API no mesmo
  formato, como o MCP já faz em `edition-operations.ts`.

#### Suposições

- A sessão da web e a chave da API têm os mesmos poderes; não há papéis.
- Planos valem 10 minutos e confirmam uma única execução.
- Operações e eventos ficam 7 dias, como as estatísticas.
- `stats` sai a cada 2 s pelo `LiveSampler`, independente da coleta de 60 s
  que grava no banco.
- O healthcheck é o `GET /healthz` da spec 0029; esta spec não cria rota
  sem autenticação.

### 17. Decisões

- **DEC-001**: Confirmação por `plan_id` em vez de só `confirm: true`. A
  escolha do orquestrador pedia `confirm: true`; exigir o plano visto
  garante que a execução é a mesma que a pessoa conferiu, como na TUI.
  Alternativa descartada: confirmar sem plano, que permitiria executar às
  cegas.
- **DEC-002**: Execução pelo próprio binário em subprocesso (`selfArgv()` e
  `--json`), igual ao MCP stdio e à TUI. Garante paridade e o lock do
  SetupVibe; custa um processo por operação.
- **DEC-003**: OpenAPI exige autenticação. Evita expor a lista de rotas e a
  edição na rede; clientes autenticados geram o código normalmente.
- **DEC-004**: Erro no envelope do roteador da spec 0029, com `error.code`
  em texto. Um `AppError` vira o nome do código de saída em minúsculas, com
  `details.exit_code`, e o status HTTP sai da tabela da seção 10. A versão
  anterior desta spec usava `AppError.toJSON()` com `details.reason`; foi
  trocada para que API, autenticação e roteador falem um só formato.
- **DEC-005**: Rotas por edição. Uma rota de módulo ausente na edição não
  existe (404) e não aparece no OpenAPI, seguindo `availableScreens()`.
- **DEC-006**: Leituras em processo (sem subprocesso) quando a TUI também lê
  em processo; subprocesso só para ações, como a TUI faz.
- **DEC-007**: Sem TLS próprio na API, conforme a escolha do orquestrador
  para o modo serviço (spec 0029). O acesso remoto seguro fica com Tailscale
  ou proxy com TLS; a API não aceita credencial na query string e marca as
  respostas com `Cache-Control: no-store`.
- **DEC-008**: Contrato reconciliado com o código real e com as specs 0030
  e 0033 na implementação (seção 10, "Ajustes da implementação"). As
  mudanças acrescentam campos e uma rota de leitura sem retirar nada dos
  cenários AC-001 a AC-025, que seguem em GREEN; a classificação foi
  esclarecimento de contrato pedido no brief do orquestrador, sem reabrir
  o Ato I. O histórico usa agregação SQL por `step` direto nas tabelas da
  spec 0029 em vez de `seriesBetween`, para respeitar `[from, to)` e o
  limite de 500 ms.
- **DEC-009**: Lote de integração de 2026-12-06 — a lista do que a web pode
  executar tem uma fonte só, `shared/parity.ts`; o catálogo da API deriva
  dela, e o argv fixo de cada ação (`--url-only`, `--password-stdin`, `--fix`)
  vem da coluna `command` da tabela. O segredo de `user create` entra como
  campo à parte (`stdin_secret`), nunca como option, para não passar pela
  persistência do argv. O resultado das operações e das tools do MCP usa um
  só leitor de envelope.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`).
- [x] `.specsfy/DATABASE.md` registra `operations` e `operation_events`.
- [x] `PROJECT.md` revisado para a capacidade de API de rede, com
  justificativa registrada se não houver impacto material.
- [ ] Manuais da API atualizados pela spec 0035 antes da release.
