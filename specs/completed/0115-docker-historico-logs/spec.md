# Especificação integrada: Docker: histórico local de logs de containers e serviços

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0115 |
| Slug | 0115-docker-historico-logs |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-29 |
| Effort rationale | Estende os logs ao vivo da spec 0087 com guarda local opcional por container ou serviço: migration `0010_docker_log_history.ts` no `service.db`, arquivos de log por fonte e dia em `~/.setupvibe/docker-logs/` (modos 0700 e 0600) com retenção por dias e teto global de tamanho, coletor periódico com cursor e registro de lacunas, commands sob `docker logs history`, rotas de leitura e download na API, operações e tools no MCP (sem desligar nem apagar), páginas web sem query por fonte e por dia com mockup e Storybook, tela na aba Docker da TUI, e manuais de quatro edições em português e inglês. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (páginas de histórico de logs na área Docker da web por fonte e por dia, e tela de histórico na aba Docker da TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Os logs ao vivo de containers e serviços Swarm já existem desde a spec 0087
(`shared/docker/logs.ts`), mas dependem do que a Docker Engine ainda guarda
em memória ou nos arquivos de driver do container. Quando um container é
recriado, removido ou passa do limite de rotação do driver do Docker, o
operador perde o histórico e não consegue investigar falhas passadas.
Guardar tudo de todos os containers por padrão ocuparia disco sem pedido e
poderia gravar dados sensíveis sem ciência da pessoa.

#### Resultado desejado

O operador escolhe quais containers ou serviços Swarm têm histórico de logs
guardado localmente pelo serviço do SetupVibe em `~/.setupvibe/`, define os
dias de retenção (padrão 7, máximo 90) dentro de um teto global de tamanho
(padrão 500 MB, configurável), e consulta, filtra, pagina, baixa em texto ou
apaga esse histórico pela CLI, pela API, pelo MCP, pela web e pela TUI.

#### Métricas de sucesso

- Uma fonte ligada acumula novas linhas entre ciclos do serviço sem duplicar
  nem perder linhas após reinício do processo, e registra lacuna quando a
  Engine já descartou linhas.
- O total em disco nunca passa do limite global configurado, apagando do mais
  antigo primeiro, e cada fonte respeita seus dias de retenção.
- Todos os diretórios de histórico ficam com modo `0700` e todos os arquivos
  com modo `0600`.
- `bun run validate`, `bun run coverage` e `bun run docs:coverage` passam com
  os commands, rotas, tools, telas e manuais novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de `shared/docker/logs.ts` em 29/12/2026: o módulo já resolve
  `container` e `service` via `DockerClient`, aceita `since`, `tail` e
  `timestamps`, demultiplexa frames binários de 8 bytes em `stdout`, `stderr`
  e `tty`, trunca linhas acima de 16 KiB com `[truncated]` e extrai `task` e
  `node` de serviços Swarm usando `details=1`.
- Leitura de `shared/service/collector.ts`, `shared/service/db.ts`,
  `shared/service/server.ts`, `shared/service/sources/docker.ts` e
  `migrations/service/index.ts` em 29/12/2026: o serviço roda em `remote`,
  `server`, `linux` e `omarchy`, abre `~/.setupvibe/service.db` com `0600` e
  WAL, possui 9 migrations até `0009_ansible_runs.ts` (próxima: `0010`), e o
  `Collector` executa ciclos periódicos de 60 segundos com `Clock` injetável,
  isolamento de falhas por fonte e controle de acesso ao socket via
  `dockerAccessEnabled()`.
- Leitura de `shared/commands/docker.ts`, `shared/service/api/routes/docker.ts`,
  `shared/mcp/tools.ts`, `shared/parity.ts`, `shared/tui/docker.ts`,
  `web/src/modules/docker/LogsPage.tsx` e `web/src/modules/docker/routes.ts`
  em 29/12/2026: os logs ao vivo já usam `/docker/logs/:kind/:ref` sem `?`
  (spec 0111), `GET /api/v1/docker/logs`, `docker_logs` no MCP e a tecla `l`
  na aba Docker da TUI.

#### Fontes e contexto consultados

- `specs/completed/0087-swarm-logs-servicos/`, `specs/completed/0029-service-mode-metrics-store/` e `specs/completed/0111-web-enderecos-sem-query/`.
- `shared/docker/logs.ts`, `shared/service/collector.ts`, `shared/service/db.ts`,
  `shared/service/server.ts`, `shared/service/sources/docker.ts`,
  `migrations/service/index.ts`, `shared/core/config/settings.ts`,
  `shared/commands/docker.ts`, `shared/service/api/routes/docker.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/service/api/openapi.ts`,
  `shared/mcp/tools.ts`, `shared/parity.ts`, `shared/tui/docker.ts`,
  `web/src/modules/docker/LogsPage.tsx`, `web/src/modules/docker/routes.ts`,
  `web/src/app/App.tsx` e `mockup/routes.json`.

#### Documentação consultada

- Docker Engine API v1.43+: `GET /containers/{id}/logs` e
  `GET /services/{id}/logs` com parâmetros `stdout=1`, `stderr=1`,
  `timestamps=1`, `since`, `until` e `details=1` (serviços Swarm).

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação da Docker Engine API, citadas acima.

#### Dúvidas respondidas

- Ativação e retenção: desligado por padrão; a pessoa liga por container ou
  serviço, escolhe os dias de retenção (padrão 7, máximo 90) e o limite total
  global tem padrão de 500 MB configurável, apagando do mais antigo (DEC-001).
- Continuidade e lacunas: o serviço lê do último ponto salvo em intervalos,
  sem duplicar nem perder linha no reinício, registra intervalo perdido se a
  Engine descartou linhas, e isola falhas por fonte (DEC-002).
- Armazenamento e privacidade: arquivos em `~/.setupvibe/docker-logs/` com
  pasta `0700` e arquivo `0600`, metadados e cursores em `service.db`
  (`0010_docker_log_history.ts`), e aviso visível de que logs podem conter
  dados sensíveis (DEC-003).
- Consulta, download e limpeza: filtros por fonte, período, texto e saída
  (`stdout`, `stderr`), paginação, download em texto puro, e confirmação para
  apagar o histórico de uma fonte (DEC-004).
- Serviço recriado: containers recriados de um mesmo serviço continuam na
  mesma história, com o nome da tarefa (`task`) salvo em cada linha (DEC-005).
- MCP: lista as fontes, lê com filtro de tempo e limite de linhas, e liga a
  guarda com plano por padrão; não desliga e não apaga histórico (DEC-006).
- Web sem `?`: uma página para a lista de fontes, uma por fonte e uma por
  dia no caminho; filtro de texto e de saída ficam no estado da tela (DEC-007).

#### Dúvidas abertas

Nenhuma que impeça a definição. Todas as escolhas de escopo estão fechadas na
seção 17.

### 3. Escopo e atores

#### Incluído

- Ativar, configurar retenção (1 a 90 dias, padrão 7) e desativar a guarda de
  histórico por container ou serviço Swarm.
- Chave de configuração `service.docker_logs_max_mb` (padrão 500 MB) para o
  teto global de disco do histórico, com poda automática a partir do mais
  antigo.
- Coletor periódico integrado ao serviço do SetupVibe (`startService`), com
  cursor persistido, deduplicação na fronteira do segundo, registro de lacuna
  quando a Engine já descartou linhas e isolamento de erros entre fontes.
- Continuidade da história de um serviço Swarm quando containers são
  recriados, preservando o nome da tarefa (`task`) e do nó (`node`) em cada
  linha.
- Consulta paginada por fonte, período, texto e saída (`stdout`, `stderr`,
  `tty`), download do recorte em texto puro e remoção do histórico de uma
  fonte mediante confirmação.
- Proteção de arquivos em disco (diretório `0700`, arquivos `0600`) em
  `~/.setupvibe/docker-logs/` e aviso de dados sensíveis nas telas.
- CLI, API HTTP (com OpenAPI), MCP (stdio e HTTP), web (páginas sem `?`,
  mockup e Storybook) e TUI nas quatro edições com serviço (`remote`,
  `server`, `linux` e `omarchy`).
- Manuais em português e inglês das quatro edições envolvidas.

#### Fora de escopo

- Envio de logs para servidores externos (Loki, Elasticsearch, S3, syslog).
- Indexação full-text em banco separado ou busca global entre todas as fontes
  ao mesmo tempo.
- Mascaramento automático de qualquer formato desconhecido dentro das linhas
  da aplicação (o SetupVibe exibe o aviso de dado sensível e protege as
  permissões em disco).
- Edições sem serviço (`macos`, `windows` e `wsl`).
- Alterar o comportamento dos logs ao vivo (`docker logs`) da spec 0087.

#### Atores

- Operador: pessoa que administra containers ou serviços Swarm em um servidor
  (por exemplo, um VPS da `staycloud`) ou estação Linux pelo SetupVibe na
  CLI, na TUI, na web ou por um agente no MCP.
- Serviço do SetupVibe (`setupvibe <edição> service run`): processo em
  segundo plano que coleta periodicamente as linhas novas de cada fonte
  ativada e aplica a retenção.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): listar
  fontes, consultar histórico e ligar a guarda existem em CLI, API, MCP, web
  e TUI. Desligar a guarda e apagar o histórico de uma fonte ficam fora do
  MCP por segurança, com indicação explícita da CLI, da TUI ou da web.
- PR-002: web e MCP chamam o command registrado ou as rotas da API do mesmo
  núcleo em `shared/docker/log-history.ts`; nenhum caminho paralelo chama a
  CLI `docker`.
- PR-003: toda ação que muda estado (ligar, alterar retenção, desligar,
  apagar histórico) segue plano, confirmação, progresso e resultado.
- PR-004: nenhuma tela web usa `?` nem parâmetro de consulta no endereço
  (spec 0111); cada fonte e cada dia têm caminho próprio.
- PR-005: nenhum teste chama rede nem Docker real; o socket e o relógio são
  injetados.
- PR-006: código, identificadores, mensagens da CLI e chaves JSON em inglês;
  textos da web e da TUI nos arquivos de i18n em português e inglês.

### 5. Histórias de usuário

#### US-001 — Escolher o que guardar e manter o histórico seguro (P1)

Como operador, quero ligar a guarda de logs só nos containers ou serviços que
me interessam, definindo os dias de retenção e o limite total de espaço, para
ter histórico local sem encher o disco nem expor arquivos a outros usuários.

**Por que P1**: sem coleta confiável, retenção e permissões seguras, não há
histórico para consultar.
**Teste independente**: ligar a guarda de um serviço com retenção de 7 dias,
executar dois ciclos de coleta no serviço simulado e verificar o cursor, a
ausência de duplicatas, o modo `0600` e o teto de tamanho.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001, NFR-002, NFR-003

#### US-002 — Consultar, filtrar, baixar e limpar o histórico (P1)

Como operador, quero consultar o histórico por fonte, período, texto e saída,
acompanhar containers recriados do mesmo serviço pelo nome da tarefa, baixar
o recorte em texto e apagar o histórico com confirmação quando precisar.

**Por que P1**: entrega o valor prático de diagnóstico de incidentes
passados.
**Teste independente**: consultar um recorte paginado por período, texto e
`stderr`, exportar em texto e exigir confirmação ao apagar o histórico.
**Requisitos**: FR-004, FR-005, NFR-001, NFR-002, NFR-004

#### US-003 — Operar o histórico em API, MCP, web e TUI (P1)

Como operador, quero ver as fontes, ligar a guarda e consultar o histórico na
API, no MCP, na web (com endereço por fonte e por dia, sem `?`) e na TUI,
com o aviso de dados sensíveis visível.

**Por que P1**: a paridade entre superfícies é regra do projeto.
**Teste independente**: listar fontes e ler histórico na API e no MCP,
recusar desligar e apagar no MCP, navegar em `/docker/logs/history/:kind/:ref/:day`
na web e abrir o histórico na aba Docker da TUI.
**Requisitos**: FR-006, FR-007, FR-008, FR-009, NFR-001, NFR-003, NFR-004, NFR-005

### 6. Cenários BDD de aceite

#### AC-001 — Ligar, configurar e desligar a guarda por fonte

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Configuração de guarda de logs por fonte

  Scenario: desligado por padrão
    When o operador roda "docker logs history sources --json" antes de ligar qualquer fonte
    Then a lista vem vazia e nenhuma coleta de log roda no serviço

  Scenario: plano para ligar
    When o operador roda "docker logs history enable service app_web --retention-days 14 --dry-run"
    Then o plano mostra o tipo, o nome da fonte, a retenção de 14 dias e o limite global atual, sem gravar nada

  Scenario: ligar com padrão de 7 dias
    When o operador roda "docker logs history enable container web-1 --yes"
    Then a fonte fica ativa com retenção de 7 dias e aparece em "docker logs history sources --json"

  Scenario: desligar mantendo arquivos existentes
    When o operador roda "docker logs history disable container web-1 --yes"
    Then a fonte passa para desativada, o serviço para de coletar linhas novas e os arquivos já salvos permanecem até expirarem ou serem apagados
```

#### AC-002 — Validação de retenção, limite global e erros de configuração

**Cobre**: US-001, FR-001, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-003 @NFR-001 @AC-002
Feature: Validação de retenção e teto de tamanho

  Scenario Outline: valores inválidos recusados antes de gravar
    When o operador roda "<command>"
    Then o command falha com <motivo>
    And nada é alterado no banco nem em disco

    Examples:
      | command                                                               | motivo                            |
      | docker logs history enable container web-1 --retention-days 0 --yes   | retenção menor que 1 dia          |
      | docker logs history enable container web-1 --retention-days 91 --yes  | retenção maior que 90 dias        |
      | docker logs history enable service inexistente --yes                  | fonte inexistente no Docker       |
      | config set service.docker_logs_max_mb 0                               | limite total inválido             |

  Scenario: limite global configurável
    When o operador roda "config set service.docker_logs_max_mb 250"
    Then a chave é aceita e o coletor passa a aplicar o teto de 250 MB

  Scenario: acesso ao Docker desligado
    Given o acesso ao Docker está desligado nas configurações do serviço
    When o operador tenta ligar uma fonte
    Then o command recusa com mensagem clara dizendo para ligar o acesso ao Docker
```

#### AC-003 — Listar fontes configuradas e detalhar dias e uso em disco

**Cobre**: US-001, FR-001, FR-003, NFR-002

```gherkin
@US-001 @FR-001 @FR-003 @NFR-002 @AC-003
Feature: Listagem de fontes e detalhe diário

  Scenario: listar fontes com totais
    When o operador roda "docker logs history sources --json"
    Then a saída traz cada fonte com tipo, nome, estado, retenção em dias, tamanho total em bytes e teto global configurado

  Scenario: detalhar dias e lacunas de uma fonte
    When o operador roda "docker logs history show service app_web --json"
    Then a saída traz os dias com linhas gravadas, a quantidade de linhas e bytes por dia, o cursor atual e eventuais lacunas registradas
```

#### AC-004 — Coleta incremental sem repetir nem perder linha no reinício

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: Coleta periódica incremental

  Scenario: continua de onde parou
    Given a fonte "service app_web" está ativa e o ciclo 1 salvou linhas até 10:00:05.120Z
    When o ciclo 2 roda com novas linhas a partir de 10:00:05.120Z
    Then o coletor pede desde o cursor salvo, descarta a linha já gravada no mesmo timestamp e grava só as novas

  Scenario: reinício do serviço não duplica nem perde
    Given o serviço para e inicia outra instância lendo o mesmo service.db
    When o novo ciclo roda
    Then o coletor retoma pelo cursor persistido em service.db sem repetir linhas já salvas

  Scenario: isolamento entre fontes
    Given há duas fontes ativas e a primeira retorna erro da Engine
    When o ciclo roda
    Then o erro fica registrado só na primeira fonte e a segunda é coletada normalmente
```

#### AC-005 — Registro de lacuna quando a Engine já descartou linhas

**Cobre**: US-001, FR-002, FR-004, NFR-001, NFR-002

```gherkin
@US-001 @FR-002 @FR-004 @NFR-001 @NFR-002 @AC-005
Feature: Registro de intervalo perdido

  Scenario: Engine descartou linhas antigas
    Given o cursor salvo da fonte está em 08:00:00Z e o serviço ficou parado
    When o serviço volta e a primeira linha devolvida pela Engine tem timestamp 09:15:00Z após rotação detectada
    Then o coletor grava um registro de lacuna entre 08:00:00Z e 09:15:00Z para aquela fonte

  Scenario: lacuna aparece na consulta
    When o operador consulta o histórico da fonte naquele período
    Then o resultado inclui o aviso do intervalo perdido no período consultado
```

#### AC-006 — Retenção por dias, limite total de tamanho e permissões em disco

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-006
Feature: Retenção, poda por tamanho e permissões

  Scenario: expiração por dias
    Given uma fonte tem retenção de 7 dias e arquivos de 9 dias atrás
    When a rotina de retenção roda
    Then os arquivos com mais de 7 dias são removidos e os recentes permanecem

  Scenario: poda pelo limite total
    Given o limite global está em 1 MB e o total guardado entre duas fontes passa de 1 MB
    When a rotina de poda roda
    Then os blocos mais antigos são apagados primeiro até o total ficar abaixo do limite, atualizando os totais da fonte

  Scenario: permissões 0700 e 0600
    When o coletor cria a pasta em "~/.setupvibe/docker-logs/" e grava um arquivo diário
    Then as pastas têm modo 0700 e os arquivos têm modo 0600
```

#### AC-007 — Continuidade de serviço Swarm com container recriado

**Cobre**: US-002, FR-002, FR-004, NFR-002

```gherkin
@US-002 @FR-002 @FR-004 @NFR-002 @AC-007
Feature: Continuidade de serviço quando containers são recriados

  Scenario: nova tarefa na mesma história
    Given a fonte "service app_web" gravou linhas da tarefa "app_web.1.aaa111"
    When o serviço recria o container e emite linhas da tarefa "app_web.1.bbb222"
    Then as novas linhas entram na mesma história da fonte "service app_web"

  Scenario: nome da tarefa em cada linha
    When o operador consulta o histórico de "service app_web"
    Then cada linha traz o campo "task" com o nome da tarefa que a emitiu
```

#### AC-008 — Consultar histórico com filtros e paginação

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-008
Feature: Consulta de histórico

  Scenario: filtro por período, texto e saída
    When o operador roda "docker logs history read service app_web --from 2026-12-28T00:00:00Z --to 2026-12-28T23:59:59Z --stream stderr --query timeout --limit 50 --json"
    Then a resposta traz apenas linhas de stderr dentro do período que contêm "timeout", até 50 itens

  Scenario: paginação
    Given há 120 linhas compatíveis com o filtro
    When o operador consulta com "--limit 50" e depois usa o cursor da próxima página
    Then as páginas entregam as 120 linhas em ordem cronológica sem repetir nem pular
```

#### AC-009 — Exportar recorte filtrado em texto puro

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-009
Feature: Exportar recorte em texto

  Scenario: exportação com filtros
    When o operador roda "docker logs history export service app_web --from 2026-12-28T00:00:00Z --to 2026-12-28T23:59:59Z --stream stderr --query timeout"
    Then a saída é texto puro com timestamp, saída, tarefa quando houver e mensagem, apenas das linhas compatíveis

  Scenario: recorte vazio
    When nenhum registro atende ao filtro na exportação
    Then o command termina com sucesso e saída vazia
```

#### AC-010 — Apagar histórico de uma fonte com confirmação digitada

**Cobre**: US-002, FR-005, NFR-001, NFR-004

```gherkin
@US-002 @FR-005 @NFR-001 @NFR-004 @AC-010
Feature: Apagar histórico de uma fonte

  Scenario: plano sem apagar
    When o operador roda "docker logs history clear service app_web --dry-run"
    Then o plano mostra a quantidade de dias, linhas e bytes que seriam apagados, sem remover nada

  Scenario: apagar confirmado com o nome da fonte
    When o operador roda "docker logs history clear service app_web --confirm-name app_web"
    Then os arquivos e os registros de histórico de "app_web" são removidos e o tamanho da fonte vai a zero
```

#### AC-011 — Erros e recusas na exportação e limpeza de histórico

**Cobre**: US-002, FR-005, NFR-001, NFR-004

```gherkin
@US-002 @FR-005 @NFR-001 @NFR-004 @AC-011
Feature: Erros na exportação e limpeza

  Scenario Outline: pedido recusado antes de agir
    When o operador roda "<command>"
    Then o command falha com <motivo>
    And nenhum arquivo é removido

    Examples:
      | command                                                            | motivo                                        |
      | docker logs history clear service app_web --yes                    | falta "--confirm-name app_web"                |
      | docker logs history clear service app_web --confirm-name outro     | o nome digitado não bate com a fonte          |
      | docker logs history clear service inexistente --confirm-name nada  | a fonte não existe no histórico               |
      | docker logs history export service app_web --from invalido         | o período informado é inválido                |
```

#### AC-012 — API: listar fontes, detalhe dos dias e leitura paginada

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-012
Feature: Leitura de histórico pela API

  Scenario: listar fontes e detalhe da fonte
    When o cliente lê "GET /api/v1/docker/logs/history" e "GET /api/v1/docker/logs/history/service/app_web"
    Then recebe as fontes, os dias disponíveis, as lacunas e o aviso de dados sensíveis

  Scenario: leitura paginada com filtros
    When o cliente lê "GET /api/v1/docker/logs/history/service/app_web/entries" com período, texto, saída e cursor
    Then recebe as linhas filtradas em JSON e o cursor da próxima página
```

#### AC-013 — API: download em texto streaming, operações e OpenAPI

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-013
Feature: Download e escritas pela API

  Scenario: download do recorte em texto
    When o cliente lê "GET /api/v1/docker/logs/history/service/app_web/download" com filtros
    Then a resposta tem tipo "text/plain; charset=utf-8" e cabeçalho "Content-Disposition" de anexo com o recorte filtrado

  Scenario: operações e OpenAPI
    When o cliente envia ligar, desligar ou apagar histórico em "POST /api/v1/operations"
    Then apagar sem "confirm-name" termina recusado, e todas as rotas constam em "GET /api/v1/openapi.json"
```

#### AC-014 — API: erros de permissão, entrada e ausência

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-014
Feature: Erros nas rotas de histórico da API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                                    | status | código           |
      | leitura sem sessão                                        | 401    | session_required |
      | leitura com acesso ao Docker desligado                    | 403    | docker_disabled  |
      | leitura de uma fonte inexistente no histórico             | 404    | not_found        |
      | consulta com período inválido ou limite acima do máximo   | 400    | invalid_argument |
```

#### AC-015 — MCP: listar fontes e ler histórico com filtro de tempo e limite

**Cobre**: US-003, FR-007, NFR-005

```gherkin
@US-003 @FR-007 @NFR-005 @AC-015
Feature: Leitura de histórico pelo MCP

  Scenario: listar fontes
    When o cliente chama "docker_log_history_sources"
    Then recebe as fontes configuradas, retenção e tamanho usado

  Scenario: ler histórico com filtro de tempo e limite de linhas
    When o cliente chama "docker_log_history_read" com período, texto, saída e limite
    Then a tool respeita o teto de linhas do MCP e responde igual por stdio e por HTTP
```

#### AC-016 — MCP: ligar guarda com plano por padrão e confirmação

**Cobre**: US-003, FR-007, NFR-004

```gherkin
@US-003 @FR-007 @NFR-004 @AC-016
Feature: Ligar guarda pelo MCP

  Scenario: plano por padrão
    When o cliente chama "docker_log_history_enable" sem "dry_run: false"
    Then recebe o plano com retenção e teto global sem alterar nada

  Scenario: execução confirmada
    When o cliente chama "docker_log_history_enable" com "dry_run: false" e "confirm: true"
    Then a guarda é ligada para a fonte informada
```

#### AC-017 — MCP: sem desligar nem apagar, edições sem serviço e paridade

**Cobre**: US-003, FR-007, NFR-001, NFR-004, NFR-005

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-004 @NFR-005 @AC-017
Feature: Limites do MCP e paridade

  Scenario: MCP não desliga nem apaga histórico
    When o cliente lista as tools do MCP
    Then não existe tool para desligar a guarda nem para apagar histórico, e qualquer tentativa é recusada indicando a CLI, a TUI ou a web

  Scenario: edições sem serviço
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as três tools de histórico não aparecem

  Scenario: paridade registrada
    Then o teste de paridade valida os commands e rotas de histórico nas quatro edições com serviço
```

#### AC-018 — Web: páginas sem query por fonte e por dia

**Cobre**: US-003, FR-008, NFR-003

```gherkin
@US-003 @FR-008 @NFR-003 @AC-018
Feature: Navegação de histórico na web sem query

  Scenario: lista de fontes
    When o operador abre "/docker/logs/history"
    Then a página mostra o DataGrid em largura total com a coluna ID, o uso global vs teto e o aviso de dados sensíveis

  Scenario: página por fonte e página por dia sem "?"
    When o operador clica na linha de uma fonte e depois em um dia
    Then navega para "/docker/logs/history/service/app_web" e "/docker/logs/history/service/app_web/2026-12-28" sem usar "?" na URL
```

#### AC-019 — Web: filtros locais, download e confirmação digitada para apagar

**Cobre**: US-003, FR-008, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-003 @NFR-004 @AC-019
Feature: Filtros locais, download e ações na web

  Scenario: filtro no estado da tela e download
    When o operador filtra por texto e por saída (stdout ou stderr) na página do dia
    Then o filtro atua no estado da tela sem alterar a URL e o botão Baixar texto exporta o recorte filtrado

  Scenario: ligar, editar retenção e apagar com confirmação
    When o operador cria ou edita a guarda ou aciona Apagar histórico
    Then o formulário exibe o aviso de dados sensíveis e o diálogo de apagar exige digitar o nome da fonte
```

#### AC-020 — Web: estados, acessibilidade, mockup e Storybook

**Cobre**: US-003, FR-008, NFR-001, NFR-005

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-005 @AC-020
Feature: Estados, mockup e Storybook da web

  Scenario: estados completos
    Then as páginas de histórico tratam carregando, vazio, acesso ao Docker desligado, lacuna registrada, erro com tentar de novo e paginação

  Scenario: mockup e Storybook
    Then as três rotas constam em "mockup/routes.json" com variantes default, empty e error, e os componentes novos possuem stories com aprovação válida
```

#### AC-021 — TUI: tela de histórico na aba Docker com fontes, dias e aviso

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-021
Feature: Tela de histórico na TUI

  Scenario: abrir histórico
    When o operador aperta a tecla de histórico na aba Docker da TUI
    Then a tela mostra o aviso de dados sensíveis, a lista de fontes com retenção e tamanho e os dias da fonte selecionada
```

#### AC-022 — TUI: filtrar, paginar e gerenciar fontes com confirmação

**Cobre**: US-003, FR-009, NFR-004

```gherkin
@US-003 @FR-009 @NFR-004 @AC-022
Feature: Ações e filtros de histórico na TUI

  Scenario: consultar e filtrar
    When o operador abre um dia na TUI e aplica filtro de texto e saída
    Then as linhas filtradas aparecem com timestamp, saída e tarefa, com paginação por teclado

  Scenario: ligar, desligar e apagar
    Then ligar e desligar seguem plano e confirmação, e apagar histórico exige confirmar o nome da fonte
```

#### AC-023 — TUI: teclas, estados, quadros de referência e paridade

**Cobre**: US-003, FR-009, NFR-001, NFR-005

```gherkin
@US-003 @FR-009 @NFR-001 @NFR-005 @AC-023
Feature: Teclas, quadros e paridade na TUI

  Scenario: barra de teclas e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda da aba Docker, sem quebrar nenhuma tecla existente

  Scenario: quadros de referência e paridade
    Then os quadros em 80x24, 100x30, 120x40 e 200x60 renderizam sem overflow e "shared/parity.ts" inclui todas as ações novas
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `docker logs history sources`, `show`, `enable` e `disable` devem listar as fontes configuradas, detalhar dias e uso em disco, ativar a guarda por container ou serviço (desligada por padrão, retenção de 1 a 90 dias com padrão 7) e desativar a guarda sem perder os arquivos já salvos.
- **FR-002**: O serviço do SetupVibe deve coletar periodicamente as linhas novas de cada fonte ativa a partir do cursor persistido, sem duplicar nem perder linhas no reinício, registrando lacunas quando a Engine já descartou linhas, isolando falhas entre fontes e mantendo a mesma história quando um container de serviço Swarm é recriado (com `task` em cada linha).
- **FR-003**: A retenção deve remover dados mais antigos que os dias configurados de cada fonte e aplicar o limite global `service.docker_logs_max_mb` (padrão 500 MB, configurável) apagando do bloco mais antigo primeiro, mantendo pasta `0700` e arquivos `0600` em `~/.setupvibe/docker-logs/`.
- **FR-004**: `docker logs history read` deve consultar linhas por fonte, período (`--from`, `--to` ou `--day`), texto (`--query`) e saída (`--stream stdout|stderr|tty`), com paginação por cursor e limite, exibindo também eventuais lacunas no período.
- **FR-005**: `docker logs history export` deve exportar o recorte filtrado em texto puro, e `docker logs history clear` deve apagar todo o histórico da fonte exigindo confirmação com `--confirm-name <fonte>`.
- **FR-006**: A API do serviço deve expor leitura de fontes (`GET /api/v1/docker/logs/history`), detalhe e dias da fonte (`GET /api/v1/docker/logs/history/:kind/:ref`), leitura paginada (`GET /api/v1/docker/logs/history/:kind/:ref/entries`) e download em texto (`GET /api/v1/docker/logs/history/:kind/:ref/download`), aceitar ligar, desligar e apagar via `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-007**: O MCP deve registrar `docker_log_history_sources`, `docker_log_history_read` (com filtro de tempo e teto de linhas) e `docker_log_history_enable` (plano por padrão, `confirm: true`), por stdio e HTTP, nas quatro edições com serviço, sem expor desligar nem apagar histórico.
- **FR-008**: A web deve expor `/docker/logs/history`, `/docker/logs/history/:kind/:ref` e `/docker/logs/history/:kind/:ref/:day` sem `?` no endereço, com filtro de texto e saída no estado da tela, paginação, download em texto, aviso de dados sensíveis, ativação/desativação, remoção com nome digitado, mockup e Storybook.
- **FR-009**: A aba Docker da TUI deve oferecer a tela de histórico com lista de fontes, dias, leitura filtrada por texto e saída, paginação, aviso de dados sensíveis, ligar/desligar guarda e apagar com confirmação.

#### Não funcionais

- **NFR-001**: validação antes de gravar e mensagens de erro claras para retenção fora de 1 a 90 dias, teto inválido, fonte inexistente, acesso ao Docker desligado, período inválido ou confirmação ausente, com segredos mascarados em erros do sistema.
- **NFR-002**: integridade do histórico: sem duplicação na fronteira de cursor, registro explícito de lacunas quando a Engine descarta linhas, preservação de `task` em serviços Swarm e falha isolada por fonte.
- **NFR-003**: segurança e privacidade: diretórios com modo `0700` e arquivos com modo `0600` em `~/.setupvibe/docker-logs/`, além de aviso visível em web, TUI e ajuda da CLI de que logs podem conter dados sensíveis.
- **NFR-004**: confirmações e limites de escrita: apagar histórico exige nome da fonte digitado (`--confirm-name`); no MCP, ligar exige plano e confirmação, e desligar ou apagar não existem.
- **NFR-005**: paridade e cobertura: `shared/parity.ts` cobre as ações novas nas quatro edições (`remote`, `server`, `linux`, `omarchy`), sem chamadas a Docker real ou rede nos testes, e manuais em pt-BR e en com `docs:coverage` em 100%.

#### Erros e casos-limite

- Container recriado de serviço Swarm: a fonte é identificada por `(kind="service", source_key=<nome do serviço>)`; a Engine entrega linhas de todas as tarefas com `details=1`, e `parseLogLine` já extrai `task` e `node`. Se o ID interno do serviço mudar após recriação com o mesmo nome, a resolução reencontra pelo nome e mantém a mesma história.
- Container avulso removido: se o container não existe mais na Engine, o coletor registra o erro só nessa fonte (sem atrapalhar as outras), e o histórico já gravado continua consultável até expirar ou ser apagado.
- Linha no mesmo segundo do cursor: a Docker Engine aceita `since` em segundos inteiros; o coletor guarda o último timestamp completo em nanossegundos e o hash da última entrada gravada para pular exatamente o que já foi salvo no mesmo segundo.
- Detecção de lacuna: se a Engine não devolve a linha do cursor anterior ao consultar a partir do segundo do cursor (por exemplo, após rotação de arquivo de log do Docker ou queda longa do serviço) e a primeira linha disponível é posterior ao cursor, o coletor registra uma entrada em `docker_log_gaps` com `from_ts`, `to_ts` e motivo.
- Limite global pequeno: se uma única fonte gera mais do que o teto global, a poda apaga os blocos/dias mais antigos dela e preserva ao menos a janela mais recente dentro do limite, registrando o corte.
- Caracteres especiais no nome da fonte: o nome de pasta em disco usa chave segura normalizada (ou hash curto com nome sanitizado) para impedir path traversal em `~/.setupvibe/docker-logs/`.
- Download grande: o endpoint de download faz streaming das linhas correspondentes ao filtro, sem carregar todos os arquivos da fonte em memória.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente por lote com arquivos disjuntos, alternando
Claude Opus 5.5 e agy Neon medium, com revisão do orquestrador.

#### Contexto existente

`shared/docker/logs.ts` já decodifica logs de containers e serviços Swarm e
extrai `task` e `node`. `shared/service/collector.ts` já orquestra ciclos
periódicos com `Clock` injetável e `dockerAccessEnabled()`.
`shared/service/db.ts` já gerencia migrations em `migrations/service/`.
`web/src/modules/docker/routes.ts` e `LogsPage.tsx` já seguem endereços sem
`?` (spec 0111).

#### Arquitetura e módulos

- `migrations/service/0010_docker_log_history.ts`: tabelas de fontes
  (`docker_log_sources`), blocos diários (`docker_log_days`) e lacunas
  (`docker_log_gaps`) no `service.db`, registrada em `migrations/service/index.ts`.
- `shared/docker/log-history.ts`: persistência de arquivos JSONL por fonte e
  dia em `~/.setupvibe/docker-logs/` (`0700`/`0600`), coletor incremental com
  cursor e detecção de lacunas, retenção por dias e poda global por tamanho,
  consulta paginada com filtros, exportação em texto e limpeza segura.
- `shared/core/config/settings.ts`: chave `service.docker_logs_max_mb`
  (inteiro positivo, padrão 500).
- `shared/service/collector.ts` e `shared/service/server.ts`: integração do
  ciclo de coleta de logs ao serviço em execução (com `Clock` e `DockerClient`
  injetáveis).
- `shared/commands/docker.ts`: subgrupo `docker logs history` (`sources`,
  `show`, `enable`, `disable`, `read`, `export`, `clear`).

#### Migrations

- `migrations/service/0010_docker_log_history.ts` (versão 10 em
  `migrations/service/index.ts`), criando `docker_log_sources`,
  `docker_log_days` e `docker_log_gaps` com índices por fonte e data.

#### Models

Sem ORM: funções tipadas sobre `bun:sqlite` em `shared/docker/log-history.ts`
e atualização de `SERVICE_TABLES` em `shared/service/db.ts` se aplicável.

#### Controllers e casos de uso

Rotas de leitura e download em `shared/service/api/routes/docker.ts`:
`GET /api/v1/docker/logs/history`,
`GET /api/v1/docker/logs/history/:kind/:ref`,
`GET /api/v1/docker/logs/history/:kind/:ref/entries` e
`GET /api/v1/docker/logs/history/:kind/:ref/download`.
Escritas (`enable`, `disable`, `clear`) passam por `POST /api/v1/operations`
via `shared/service/api/operations/catalog.ts`, com `confirm-name` exigido em
`clear`.

#### Views e experiência

Web: `LogHistorySourcesPage.tsx`, `LogHistorySourcePage.tsx`,
`LogHistoryDayPage.tsx`, `LogHistoryDialogs.tsx` e helpers em
`web/src/modules/docker/`, ligados em `web/src/app/App.tsx` e
`web/src/modules/docker/routes.ts`.
TUI: `shared/tui/docker-log-history.ts`, ligado em `shared/tui/docker.ts` e
`shared/tui/i18n.ts`.

#### Queries e repositórios

Consultas de estado de fontes, lista de dias e lacunas no `service.db`;
leitura sequencial paginada dos arquivos `.jsonl` do período solicitado em
`~/.setupvibe/docker-logs/`.

#### Jobs e processamento assíncrono

A coleta de histórico roda a cada ciclo do `Collector` (60 s) quando há ao
menos uma fonte ativa e `dockerAccessEnabled()` está ligado, sem sobrepor
ciclos anteriores e com cancelamento limpo no `stop()` do serviço.

#### Estrutura de arquivos

```text
migrations/service/0010_docker_log_history.ts
migrations/service/index.ts
shared/core/config/settings.ts
shared/docker/log-history.ts
shared/service/collector.ts
shared/service/server.ts
shared/commands/docker.ts
shared/service/api/{routes/docker,operations/catalog,openapi}.ts
shared/mcp/tools.ts
shared/parity.ts
shared/tui/{docker,docker-log-history,i18n}.ts
shared/tests/docker-log-history{,-api,-mcp}.test.ts
shared/tests/tui-docker-log-history.test.ts
web/src/modules/docker/{routes,LogHistorySourcesPage,LogHistorySourcePage,LogHistoryDayPage,LogHistoryDialogs}.tsx
web/src/app/App.tsx
web/src/lib/{api,types}.ts
mockup/routes.json
mockup/data/docker.ts
web/tests/modules/docker-log-history.test.tsx
```

### 9. Modelo de dados

#### Entidades

- `docker_log_sources`: `id`, `kind` (`container` | `service`), `source_key`
  (nome estável do serviço ou container), `target_id` (último ID conhecido),
  `enabled` (0 ou 1), `retention_days` (1..90, padrão 7), `cursor_ts` (ISO
  8601 com nanossegundos), `cursor_hash` (SHA-256 da última linha no
  cursor), `last_collected_at`, `last_error`, `created_at`, `updated_at`.
  Chave única `(kind, source_key)`.
- `docker_log_days`: `source_id`, `day` (`YYYY-MM-DD` em UTC), `file_rel`
  (caminho relativo dentro de `~/.setupvibe/docker-logs/`), `line_count`,
  `size_bytes`, `first_ts`, `last_ts`, `updated_at`. Chave primária
  `(source_id, day)`.
- `docker_log_gaps`: `id`, `source_id`, `from_ts`, `to_ts`, `reason`,
  `recorded_at`.

#### Estados e transições

Uma fonte nasce desativada (inexistente até o primeiro `enable`), passa para
`enabled = 1` ao ligar, pode ter `retention_days` ajustado, passa para
`enabled = 0` ao desligar (mantendo os dias salvos) e tem seus dias e lacunas
zerados no `clear`.

#### Migração e retenção

Migration `0010_docker_log_history.ts` cria as três tabelas e índices em uma
transação. A retenção apaga primeiro arquivos de dias anteriores a
`hoje - retention_days` de cada fonte e, em seguida, apaga os arquivos mais
antigos globalmente até o total de `size_bytes` ficar menor ou igual a
`service.docker_logs_max_mb * 1024 * 1024`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: páginas de histórico de logs na área Docker da web (lista de fontes,
página por fonte e página por dia, sem `?`) e tela de histórico na aba Docker
da TUI.

#### Stack e convenções de interface

Web atual (React 19, Tailwind 4, componentes de `web/src/components`, `wouter`
sem query params) e TUI (`TUI.md`, tokens de tema, `shared/tui/i18n.ts`).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/docker/logs/history` | listar fontes configuradas, uso total vs teto global, aviso de dados sensíveis e ação de ligar nova fonte |
| `/docker/logs/history/:kind/:ref` | detalhe da fonte, retenção, ligar/desligar, apagar histórico com nome digitado, lacunas e lista de dias disponíveis |
| `/docker/logs/history/:kind/:ref/:day` | linhas do dia com tarefa (`task`), filtro local por texto e saída (`stdout`/`stderr`), paginação, lacunas do dia e botão de baixar recorte em texto |
| Aba Docker → Histórico (TUI) | listar fontes, escolher dia, filtrar por texto e saída, paginar, ligar/desligar e apagar com confirmação |

#### Fluxo de informação e navegação

`/docker` → botão Histórico de logs (ou da página de logs ao vivo
`/docker/logs/:kind/:ref`) → `/docker/logs/history` → clicar numa fonte →
`/docker/logs/history/:kind/:ref` → clicar num dia →
`/docker/logs/history/:kind/:ref/:day` → filtrar texto/saída no estado da
tela → baixar texto ou voltar para a fonte. Na TUI: aba Docker → tecla `H`
(histórico) → lista de fontes → Enter abre dias/linhas → `/` filtra texto,
`s` alterna saída, `e` liga/configura, `d` desliga, `x` apaga com confirmação.

#### Menus e navegação principal

- **Menu**: área Docker na barra lateral. **Rótulo**: Histórico de logs.
  **Destino**: `/docker/logs/history`, nas edições `remote`, `server`,
  `linux` e `omarchy`.
- **Menu**: cabeçalho da tela `/docker/logs/:kind/:ref`. **Rótulo**: Ver
  histórico. **Destino**: `/docker/logs/history/:kind/:ref`.
- **Menu**: aba Docker na TUI. **Rótulo**: Histórico (`H`). **Destino**:
  tela de histórico de logs do Docker.

#### Formulários e ações

- Ligar ou editar retenção: escolha do container ou serviço (na tela geral) e
  dias de retenção (1 a 90, padrão 7), com aviso de que logs podem conter
  dados sensíveis antes de confirmar.
- Desligar guarda: ação com plano informando que os arquivos já salvos
  permanecem até expirar ou serem apagados.
- Apagar histórico: ação independente com diálogo que exige digitar o nome da
  fonte (`--confirm-name`).
- Filtros de consulta na tela do dia: campo de texto e seletor de saída
  (`todas`, `stdout`, `stderr`), mantidos apenas no estado do componente React
  (nunca na URL).

#### Composição e disposição

Todas as três telas usam `PageHeader` e breadcrumb. Em `/docker/logs/history`,
um banner de aviso de dados sensíveis e um medidor de uso global (`usado / teto`)
ficam acima de um `DataGrid` em largura total com a coluna `ID` (identificador
da fonte), tipo, estado, retenção, último ciclo e tamanho. Na página da fonte,
o cabeçalho traz ações de configurar retenção, desligar e apagar, seguido dos
dias disponíveis em tabela/lista navegável e de eventuais lacunas. Na página do
dia, a barra de filtro local (texto + saída + botão Baixar texto) fica acima
da lista paginada de linhas monoespaçadas com coluna de timestamp, badge de
saída e nome da tarefa. Em 390 px as tabelas viram cartões e os controles
empilham sem overflow horizontal.

#### Blocos React e componentes selecionados

Componentes existentes em `web/src/components` (`PageHeader`, `DataGrid`,
`StatusBadge`, `RegionState`, diálogos e botões) e novos componentes de
domínio em `web/src/modules/docker/` com stories próprias no Storybook.

#### Estados e acessibilidade

Carregando, vazio (nenhuma fonte ativa ou dia sem linhas), acesso ao Docker
desligado, erro de leitura com tentar de novo, lacuna de coleta destacada com
ícone e texto, plano, executando e resultado. Cada badge de saída (`stdout`,
`stderr`) usa cor e rótulo textual; linhas da tabela de fontes e dias são
links alcançáveis por mouse e teclado; o aviso de dados sensíveis usa região
semântica acessível.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: `DataGrid` em largura total com a coluna ID em `/docker/logs/history` — Tarefa: T029
- **consultar**: link na linha da fonte que abre a tela de detalhe `/docker/logs/history/:kind/:ref` e cada dia em `/docker/logs/history/:kind/:ref/:day` por mouse e teclado — Tarefa: T029
- **criar**: ação de criação que abre o formulário para criar a guarda de histórico de uma fonte — Tarefa: T030
- **editar**: ação de edição que abre o formulário para editar a retenção ou desligar a guarda da fonte — Tarefa: T030
- **apagar**: botão independente de exclusão para apagar o histórico da fonte com confirmação do nome digitado — Tarefa: T030

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e mockup)
  e nos quadros 80x24, 100x30, 120x40 e 200x60 da TUI.
- Registrar método, viewport, estados, achados e ajustes no relatório do lote.

#### APIs expostas

Seção 7, FR-006 e FR-007.

#### APIs externas utilizadas

Docker Engine API local via socket Unix (`DockerClient`), pelas rotas da
seção 2.

#### Documentação das APIs consultadas

Documentação da Docker Engine API v1.43+, citada na seção 2.

#### Eventos e outros contratos

As escritas (`enable`, `disable`, `clear`) usam o registro de operações
existente em `POST /api/v1/operations`.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do código.
Todos os testes usam `DockerClient` ou transporte de socket falso injetado,
relógio falso (`Clock`) e diretório temporário (`SETUPVIBE_HOME`), sem nunca
tocar no Docker real nem em `~/.setupvibe/`.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-002 | AC-004, AC-005, AC-007 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-003 | AC-002, AC-003, AC-006 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-004 | AC-005, AC-007, AC-008 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-005 | AC-009, AC-010, AC-011 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-006 | AC-012, AC-013, AC-014 | Integração | `shared/tests/docker-log-history-api.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-007 | AC-015, AC-016, AC-017 | Integração | `shared/tests/docker-log-history-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-008 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/docker-log-history.test.tsx` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; o RED original de AC-018 a AC-020 não foi guardado, e as guardas contra resposta atrasada foram provadas por mutação |
| FR-009 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-001 | AC-002, AC-005, AC-010, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-002 | AC-003, AC-004, AC-005, AC-007, AC-008, AC-009, AC-012 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-003 | AC-006, AC-018, AC-019, AC-021 | Unidade | `shared/tests/docker-log-history.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-004 | AC-010, AC-011, AC-013, AC-016, AC-017, AC-019, AC-022 | Integração | `shared/tests/docker-log-history-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-005 | AC-015, AC-017, AC-020, AC-023 | Integração | `shared/tests/docker-log-history-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docker-log-history.test.ts shared/tests/docker-log-history-api.test.ts shared/tests/docker-log-history-mcp.test.ts web/tests/modules/docker-log-history.test.tsx shared/tests/tui-docker-log-history.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Pending.

#### Gate do Ato II — Plano

Pending.

#### Gate do Ato III — Entrega

Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (ligar, configurar e desligar a guarda por fonte) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (validação de retenção, limite global e erros de configuração) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (listar fontes configuradas e detalhar dias e uso em disco) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (coleta incremental sem repetir nem perder linha no reinício) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (registro de lacuna quando a Engine já descartou linhas) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (retenção por dias, limite total de tamanho e permissões em disco) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (continuidade de serviço Swarm com container recriado e campo task) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (consultar histórico com filtros e paginação) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (exportar recorte filtrado em texto puro) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (apagar histórico de uma fonte com confirmação digitada) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-005, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (erros e recusas na exportação e limpeza de histórico) em `shared/tests/docker-log-history.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-005, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (API: listar fontes, detalhe dos dias e leitura paginada) em `shared/tests/docker-log-history-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-api.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (API: download em texto streaming, operações e OpenAPI) em `shared/tests/docker-log-history-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-api.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (API: erros de permissão, entrada e ausência) em `shared/tests/docker-log-history-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-api.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (MCP: listar fontes e ler histórico com filtro de tempo e limite) em `shared/tests/docker-log-history-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-007, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (MCP: ligar guarda com plano por padrão e confirmação) em `shared/tests/docker-log-history-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (MCP: sem desligar nem apagar, edições sem serviço e paridade) em `shared/tests/docker-log-history-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-007, NFR-001, NFR-004, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: páginas sem query por fonte e por dia) em `web/tests/modules/docker-log-history.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: filtros locais, download e confirmação digitada para apagar) em `web/tests/modules/docker-log-history.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-008, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados, acessibilidade, mockup e Storybook) em `web/tests/modules/docker-log-history.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-008, NFR-001, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (TUI: tela de histórico na aba Docker com fontes, dias e aviso) em `shared/tests/tui-docker-log-history.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (TUI: filtrar, paginar e gerenciar fontes com confirmação) em `shared/tests/tui-docker-log-history.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-009, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (TUI: teclas, estados, quadros de referência e paridade) em `shared/tests/tui-docker-log-history.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-009, NFR-001, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [MIGRATION] [US-001] Criar a migration `migrations/service/0010_docker_log_history.ts` e registrá-la em `migrations/service/index.ts` com as tabelas `docker_log_sources`, `docker_log_days` e `docker_log_gaps` — Refs: AC-001, AC-003, AC-004, AC-005, AC-006, US-001, FR-001, FR-002, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler `migrations/service/index.ts` e `shared/service/db.ts`.
  - [x] **EXECUTE**: Criar a migration e registrar em `SERVICE_MIGRATIONS`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts` e conferir schema no banco de teste.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos, consulta de estado da migration e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-003","AC-004","AC-005","AC-006","US-001","FR-001","FR-002","FR-003"],"files":["migrations/service/0010_docker_log_history.ts","migrations/service/index.ts"],"commands":[{"run":"bun test ./shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/tmp/m0115 bun linux/src/main.ts linux service status --json","exit":0},{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T025 [CODE] [US-001] Implementar `shared/docker/log-history.ts` (armazenamento `0700`/`0600` em `~/.setupvibe/docker-logs/`, coletor incremental com cursor e detecção de lacunas, isolamento por fonte, retenção por dias e poda global por `service.docker_logs_max_mb`), adicionar a chave em `shared/core/config/settings.ts` e integrar no `Collector` (`shared/service/collector.ts` e `shared/service/server.ts`) — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, US-001, FR-001, FR-002, FR-003, NFR-001, NFR-002, NFR-003 — Depends: T024
  - [x] **PREP**: Ler `shared/docker/logs.ts`, `shared/service/collector.ts` e `shared/core/config/settings.ts`.
  - [x] **EXECUTE**: Implementar o módulo e ligar no coletor do serviço.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","US-001","FR-001","FR-002","FR-003","NFR-001","NFR-002","NFR-003"],"files":["shared/docker/log-history.ts","shared/core/config/settings.ts","shared/service/collector.ts","shared/service/server.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T026 [CODE] [US-002] Implementar consulta paginada com filtros (`from`, `to`, `day`, `query`, `stream`), exportação em texto e limpeza com `--confirm-name` em `shared/docker/log-history.ts`, e registrar os commands `docker logs history sources|show|enable|disable|read|export|clear` em `shared/commands/docker.ts` — Refs: AC-001, AC-002, AC-003, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-004, FR-005, NFR-001, NFR-002, NFR-004 — Depends: T025
  - [x] **PREP**: Ler `shared/commands/docker.ts` e `shared/docker/log-history.ts`.
  - [x] **EXECUTE**: Implementar leitura, exportação, limpeza e os subcommands CLI.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history.test.ts` e `bun run typecheck`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-004","FR-005","NFR-001","NFR-002","NFR-004"],"files":["shared/docker/log-history.ts","shared/commands/docker.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura e download de histórico em `shared/service/api/routes/docker.ts`, aceitar `enable`, `disable` e `clear` (com `confirm-name`) em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-012, AC-013, AC-014, US-003, FR-006, NFR-001, NFR-002, NFR-004 — Depends: T026
  - [x] **PREP**: Ler `shared/service/api/routes/docker.ts`, `catalog.ts` e `openapi.ts`.
  - [x] **EXECUTE**: Implementar as rotas, o download streaming em texto e o schema OpenAPI.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-012","AC-013","AC-014","US-003","FR-006","NFR-001","NFR-002","NFR-004"],"files":["shared/service/api/routes/docker.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar `docker_log_history_sources`, `docker_log_history_read` e `docker_log_history_enable` em `shared/mcp/tools.ts` (sem desligar nem apagar) e adicionar as ações novas em `shared/parity.ts` — Refs: AC-015, AC-016, AC-017, US-003, FR-007, NFR-001, NFR-004, NFR-005 — Depends: T027
  - [x] **PREP**: Ler `shared/mcp/tools.ts` e `shared/parity.ts`.
  - [x] **EXECUTE**: Registrar as três tools MCP e atualizar a tabela de paridade.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-log-history-mcp.test.ts shared/tests/parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-015","AC-016","AC-017","US-003","FR-007","NFR-001","NFR-004","NFR-005"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem de fontes em `DataGrid` em largura total com a coluna ID e a linha como link para a tela de detalhe da fonte e do dia com caminhos próprios em `web/src/modules/docker/LogHistorySourcesPage.tsx`, `web/src/modules/docker/LogHistorySourcePage.tsx` e `web/src/modules/docker/LogHistoryDayPage.tsx`, atualizar `web/src/modules/docker/routes.ts`, `web/src/app/App.tsx`, `web/src/lib/api.ts`, `web/src/lib/types.ts`, `mockup/routes.json` e `mockup/data/docker.ts`, com stories no Storybook — Refs: AC-018, AC-019, AC-020, US-003, FR-008, NFR-001, NFR-003, NFR-005 — Depends: T028
  - [x] **PREP**: Ler `web/src/modules/docker/LogsPage.tsx`, `routes.ts`, `INTERFACE.md` e `DESIGNSYSTEM.MD`.
  - [x] **EXECUTE**: Implementar as três telas, rotas, cliente API, dados de mockup e stories.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`, `night` e `day`, nas larguras 1440, 1024 e 390, e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-018","AC-019","AC-020","US-003","FR-008","NFR-001","NFR-003","NFR-005"],"files":["web/src/modules/docker/LogHistorySourcesPage.tsx","web/src/modules/docker/LogHistorySourcePage.tsx","web/src/modules/docker/LogHistoryDayPage.tsx","web/src/modules/docker/routes.ts","web/src/app/App.tsx","web/src/lib/api.ts","web/src/lib/types.ts","mockup/routes.json","mockup/data/docker.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar o formulário para criar a guarda de histórico, o formulário para editar a retenção ou desligar e o botão independente de exclusão para apagar histórico com nome digitado em `web/src/modules/docker/LogHistoryDialogs.tsx` com stories no Storybook — Refs: AC-018, AC-019, AC-020, US-003, FR-008, NFR-003, NFR-004 — Depends: T029
  - [x] **PREP**: Ler os diálogos existentes de `web/src/modules/docker/` e `INTERFACE.md`.
  - [x] **EXECUTE**: Implementar os diálogos e suas stories.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-log-history.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`, `night` e `day`, nas larguras 1440, 1024 e 390, e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-018","AC-019","AC-020","US-003","FR-008","NFR-003","NFR-004"],"files":["web/src/modules/docker/LogHistoryDialogs.tsx"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a tela de histórico de logs na aba Docker da TUI em `shared/tui/docker-log-history.ts`, ligada em `shared/tui/docker.ts` e `shared/tui/i18n.ts`, com aviso de dados sensíveis, filtros, paginação, ações com confirmação e quadros de referência — Refs: AC-021, AC-022, AC-023, US-003, FR-009, NFR-001, NFR-003, NFR-004, NFR-005 — Depends: T028
  - [x] **PREP**: Ler `shared/tui/docker.ts` e `shared/tui/i18n.ts`.
  - [x] **EXECUTE**: Implementar a tela TUI, ligar a tecla `H`, adicionar textos pt-BR/en e gerar quadros.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-log-history.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos 80x24, 100x30, 120x40 e 200x60, e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-021","AC-022","AC-023","US-003","FR-009","NFR-001","NFR-003","NFR-004","NFR-005"],"files":["shared/tui/docker-log-history.ts","shared/tui/docker.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T032 [DOC] [US-003] Documentar os commands `docker logs history`, a chave `service.docker_logs_max_mb`, as rotas, as tools MCP e as telas web e TUI nos manuais em português e inglês das quatro edições (`linux`, `server`, `omarchy`, `remote`), em `docs/comandos.md` e em `docs/conceitos/servico-web-e-mcp.md` — Refs: AC-001, AC-012, AC-015, AC-018, AC-021, US-003, NFR-005 — Depends: T030, T031
  - [x] **PREP**: Ler os manuais atuais das quatro edições e `shared/tests/docs-cli-reference.test.ts`.
  - [x] **EXECUTE**: Atualizar os manuais em pt-BR e en com cinco exemplos por command e tool.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa altera apenas documentação Markdown.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-001","AC-012","AC-015","AC-018","AC-021","US-003","NFR-005"],"files":["docs/comandos.md","docs/conceitos/servico-web-e-mcp.md"],"commands":[{"run":"bun test ./shared/tests/docker-log-history-mcp.test.ts ./shared/tests/tui-docker-log-history.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-log-history.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T033 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/docker-log-history-mcp.test.ts`, e registrar as evidências na seção 12 — Refs: AC-015, AC-017, AC-020, AC-023, US-003, NFR-005 — Depends: T032
  - [x] **PREP**: Revisar todos os diffs dos lotes anteriores.
  - [x] **EXECUTE**: Executar a suíte completa, cobertura e cobertura de documentação.
  - [x] **VERIFY**: Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados na seção 12 e no relatório final.
  - [x] **IMPROVE**: Corrigir eventuais desvios antes de fechar o Delivery Gate.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-015","AC-017","AC-020","AC-023","US-003","NFR-005"],"files":["shared/tests/docker-log-history-mcp.test.ts"],"commands":[{"run":"bun run validate, em partes na cópia limpa de 2a7a0d51: 6.086 testes, 0 falhas","exit":0},{"run":"bun run coverage: linhas 95,93%, funções 88,85%","exit":0},{"run":"bun run docs:coverage: 100%","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez (ou em paralelo onde os arquivos forem disjuntos), alternando
Claude Opus 5.5 e agy Neon medium:

1. Lote 1 (núcleo, migration e CLI, Claude Opus 5.5): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP, agy Neon medium): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook, Claude Opus 5.5): T018 a T020, T029 e T030.
4. Lote 4 (TUI, agy Neon medium): T021 a T023 e T031.
5. Lote 5 (manuais, Claude Opus 5.5): T032.

T033 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0087 (`shared/docker/logs.ts` e logs ao vivo).
- Spec 0029 (`shared/service/collector.ts` e `service.db`) e migrations até
  `0009_ansible_runs.ts`.
- Spec 0111 (endereços web sem query params).

#### Riscos

- Disco cheio por container com saída intensa → teto global
  `service.docker_logs_max_mb` (padrão 500 MB) com poda do mais antigo e
  retenção por fonte (padrão 7 dias, máximo 90).
- Dados sensíveis em logs gravados no disco → desligado por padrão, pasta
  `0700` e arquivos `0600` em `~/.setupvibe/docker-logs/`, e aviso explícito
  nas telas.
- Duplicação ou perda de linha no reinício do serviço → cursor persistido em
  `service.db` com timestamp completo e hash da última linha, mais registro
  de lacuna quando a Engine já descartou linhas.
- Uma fonte problemática travar as demais → coleta isolada por fonte com
  timeout e registro do erro apenas na fonte afetada.
- Agente apagar histórico ou desligar coleta sem supervisão → MCP só lista,
  lê e liga (com plano e confirmação); desligar e apagar ficam fora do MCP.

#### Suposições

- O operador já ativou o acesso ao Docker nas configurações do serviço para
  ligar a coleta de histórico.
- A Docker Engine responde com timestamps RFC3339Nano quando `timestamps=1` é
  enviado.

### 17. Decisões

- **DEC-001**: a guarda de histórico é opt-in por container ou serviço Swarm,
  desligada por padrão; retenção configurável de 1 a 90 dias (padrão 7) e
  limite total global via `service.docker_logs_max_mb` (padrão 500 MB),
  apagando do mais antigo primeiro.
- **DEC-002**: a coleta periódica roda integrada ao `Collector` do serviço
  com cursor persistido, deduplicação na fronteira do segundo, registro de
  lacunas quando a Engine descarta linhas e isolamento de falhas por fonte.
- **DEC-003**: metadados, cursores, índice diário e lacunas ficam em
  `service.db` (migration `0010_docker_log_history.ts`), enquanto as linhas
  ficam em arquivos JSONL por fonte e dia em `~/.setupvibe/docker-logs/`
  com permissões `0700` na pasta e `0600` nos arquivos, mantendo o banco leve
  e a poda direta.
- **DEC-004**: consulta paginada por fonte, período, texto e saída
  (`stdout`, `stderr`, `tty`), download em texto puro e remoção do histórico
  exigindo `--confirm-name <fonte>`.
- **DEC-005**: containers recriados de um mesmo serviço Swarm continuam na
  mesma história da fonte `service`, com o nome da tarefa (`task`) salvo em
  cada linha.
- **DEC-006**: no MCP existem `docker_log_history_sources`,
  `docker_log_history_read` e `docker_log_history_enable` (com `dry_run: true`
  por padrão e `confirm: true`); desligar e apagar não existem no MCP.
- **DEC-007**: na web, os endereços são `/docker/logs/history`,
  `/docker/logs/history/:kind/:ref` e `/docker/logs/history/:kind/:ref/:day`,
  sem `?`; filtro de texto e saída ficam apenas no estado da tela.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-29 | 8 | Estimativa inicial: migration `0010`, armazenamento `0700`/`0600` em `~/.setupvibe/docker-logs/`, coletor com cursor e lacunas, retenção por dias e teto global, CLI, API com download, MCP parcial, três páginas web sem `?` com mockup e Storybook, tela TUI e manuais em quatro edições. |
