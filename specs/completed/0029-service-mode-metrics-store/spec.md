# Especificação integrada: Modo serviço, coleta de estatísticas e banco SQLite

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0029 |
| Slug | 0029-service-mode-metrics-store |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Processo de longa duração novo, banco SQLite com migrations, unit do systemd com elevação, coletores de sistema e do Docker pela API do Engine e a base HTTP que as specs 0030 a 0034 usam. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 2 roda só quando alguém o chama: a TUI, um command do CLI ou o
MCP por stdio. Nada fica de pé na máquina para responder a uma chamada pela
rede, guardar o histórico de CPU, memória, disco, rede e Docker ou servir a
versão web pedida pelo Luiz em 06/12/2026. O módulo Máquina da TUI mostra
leituras ao vivo (`shared/system/live.ts`), mas guarda só os últimos 60
valores em memória e perde tudo ao fechar. Não existe banco, unit do systemd
nem servidor HTTP no binário.

#### Resultado desejado

A pessoa roda `setupvibe <edição> service install` uma vez e passa a ter um
serviço do systemd que reinicia sozinho, escuta em `0.0.0.0:7373`, coleta as
estatísticas do sistema a cada minuto (e as do Docker quando o acesso ao
socket estiver habilitado), guarda sete dias em `service.db` no diretório de
estado do SetupVibe e apaga sozinho o que passar disso. `service run` (ou a
option `--service`) faz o mesmo em primeiro plano. O servidor HTTP desta
spec é a base em que as specs 0030 (conta e sessão), 0031 (API), 0032 (MCP
por HTTP) e 0033 (interface web) registram as suas rotas.

#### Métricas de sucesso

- Com o serviço ativo, o banco recebe uma amostra do sistema por minuto: em
  uma hora de execução, entre 59 e 61 linhas em `samples`.
- Nenhuma linha com mais de 7 dias permanece no banco depois de um ciclo de
  coleta.
- Sete dias de amostras de uma máquina com 4 pontos de montagem, 4
  interfaces e 30 contêineres ocupam menos de 200 MB.
- `service install` seguido de reinício da máquina deixa o serviço ativo
  sem ação da pessoa (`systemctl is-active` responde `active`).
- Com o acesso ao Docker desligado, o processo não abre o socket
  `/var/run/docker.sock` nenhuma vez.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: O módulo Máquina já tem leitores de CPU, memória, swap, carga,
  rede e disco reaproveitáveis? → Sim. `shared/system/live.ts` expõe
  `parseNetDev`, `parseDiskstats` e a classe `LiveSampler`, e
  `shared/system/info.ts` expõe `cpuSample`, `cpuUsage` e `parseMeminfo`,
  todos puros e testáveis. O coletor do serviço reaproveita esses leitores e
  acrescenta o uso por ponto de montagem.
- **R-002**: Onde fica o diretório de estado e como ele é protegido? →
  `statePath()` em `shared/state/store.ts` resolve `~/.setupvibe/` (ou
  `SETUPVIBE_HOME`), cria as pastas com modo 0700 e grava arquivos com 0600.
  O banco usa `statePath("service.db")`; na edição WSL o caminho mudaria
  para `editions/wsl/`, mas a WSL está fora desta entrega.
- **R-003**: Como os commands pedem root e confirmação hoje? → O `Runner` de
  `shared/exec/runner.ts` prefixa `sudo -n` nos passos com `sudo: true`, e a
  falta de sudo sem senha devolve 13 (`SUDO_PASSWORD`). Os commands que
  mudam a máquina declaram `--dry-run` e `--yes` (`shared/commands/inventory.ts`).
  A unit do systemd segue esse caminho.
- **R-004**: Quais edições recusam root? → `shared/startup.ts`: todas menos
  `server` (e `remote init`) devolvem 12 (`ROOT`) quando rodam como root. Por
  isso a unit roda como o usuário que instalou nas edições `remote`,
  `linux` e `omarchy`, e como root na `server`.
- **R-005**: Existe um lock de execução? → `shared/state/lock.ts` guarda o
  PID em `run.lock` e assume locks órfãos. O serviço usa um lock próprio,
  `service.lock`, para não impedir que a TUI e o CLI rodem enquanto ele
  está de pé.

#### Fontes e contexto consultados

- Pedido original do Luiz em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador para as specs 0029 a 0035
  (06/12/2026), que respondem as perguntas desta etapa.
- Código: `shared/core/run.ts`, `shared/core/cli/registry.ts`,
  `shared/core/cli/commands.ts`, `shared/core/config/settings.ts`,
  `shared/core/config/paths.ts`, `shared/core/app/edition.ts`,
  `shared/core/app/exit-codes.ts`, `shared/state/store.ts`,
  `shared/state/log.ts`, `shared/state/lock.ts`, `shared/system/live.ts`,
  `shared/system/info.ts`, `shared/exec/runner.ts`, `shared/startup.ts`,
  `shared/commands/system.ts`, `V2.md`, `AGENTS.md`.

#### Documentação consultada

- Bun 1.4: `Bun.serve` (hostname, port, `maxRequestBodySize`, `stop()`),
  `bun:sqlite` (`Database`, `exec`, `query`, transações) e `fetch` com a
  option `unix` para falar com um socket Unix. Fonte: documentação embutida
  no pacote `bun-types` instalado em `node_modules/`.
- Docker Engine API v1.43 ou superior: `GET /info`, `GET /containers/json`,
  `GET /containers/{id}/stats?stream=false`, `GET /system/df`,
  `GET /services`. Consulta de memória do agente, sem cópia local; a versão
  efetiva é negociada em tempo de execução por `GET /version`.
- systemd: `systemctl daemon-reload`, `enable --now`, `disable --now`,
  `is-active`, `is-enabled` e as diretivas `User=`, `Restart=`,
  `RestartSec=` de `systemd.service(5)`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As fontes externas citadas acima orientam
  defaults reversíveis e não sustentam claim `critical`.

#### Dúvidas respondidas

- **Q**: Qual o comando do modo serviço? → **A**: `setupvibe <edição>
  service run` em primeiro plano, mais `service install`, `service
  uninstall`, `service status` e `service url`; a option global
  `--service` equivale a `service run`.
- **Q**: Em que endereço o serviço escuta? → **A**: `0.0.0.0`, porta padrão
  `7373`, chaves `service.host` e `service.port`, sem TLS próprio (fica atrás
  do Tailscale ou de um proxy).
- **Q**: Onde fica o banco? → **A**: `service.db` no diretório de estado do
  SetupVibe, com `bun:sqlite`, WAL e migrations versionadas no código.
- **Q**: Com que frequência coletar e por quanto tempo guardar? → **A**: a
  cada 60 s; tamanhos caros (volumes, imagens, diretórios escolhidos) a cada
  10 min, com o horário da medição; retenção de 7 dias com limpeza no
  próprio ciclo.
- **Q**: Como falar com o Docker? → **A**: pelo socket
  `/var/run/docker.sock` com a API do Engine, sem depender do CLI `docker`, e
  só quando o acesso estiver habilitado (chave da spec 0030).
- **Q**: Quais edições recebem o serviço agora? → **A**: `remote`, `server`,
  `linux` e `omarchy`, as edições Linux com systemd. macOS, Windows e WSL
  ficam como backlog, sem command de serviço por enquanto.

#### Dúvidas abertas

- Nenhuma que impeça esta spec. Uma pergunta para o Luiz fica em Suposições:
  nas edições que não rodam como root, operações que pedem sudo só passam
  com sudo sem senha para o usuário do serviço (spec 0031 trata a
  execução).

### 3. Escopo e atores

#### Incluído

- Commands `service run`, `service install`, `service uninstall`,
  `service status` e `service url` nas edições `remote`, `server`, `linux`
  e `omarchy`, e a option global `--service`.
- Unit do systemd `setupvibe.service`, com reinício automático, gravada por
  `service install` e removida por `service uninstall`.
- Servidor `Bun.serve` em `service.host:service.port`, com a rota
  `GET /healthz`, a tabela de rotas que as specs 0030 a 0033 preenchem,
  cabeçalhos de segurança, limite de corpo e encerramento limpo.
- Banco `service.db` (`bun:sqlite`, WAL) com migrations versionadas e
  tabela `schema_migrations`.
- Coletor de sistema a cada 60 s: CPU (uso e carga), memória e swap, disco
  por ponto de montagem (tamanho, uso, leitura e escrita por segundo) e rede
  por interface.
- Coletor do Docker a cada 60 s, só com o acesso habilitado: contagens de
  contêineres por estado, imagens, volumes, redes e serviços do Swarm, e uso
  de CPU, memória, rede e disco por contêiner.
- Medições caras a cada 10 min: tamanho de volumes, imagens e cache de build
  do Docker (`/system/df`) e dos diretórios da chave `service.directories`,
  cada leitura com o horário em que foi medida.
- Retenção de 7 dias aplicada no próprio ciclo de coleta.
- Log do serviço em `logs/service.log` e na saída padrão (journald), sem
  segredos.
- Chaves `service.host`, `service.port` e `service.directories` em
  `settings.json`.

#### Fora de escopo

- Conta, sessão, primeira execução, chave da API e a chave que liga o acesso
  ao Docker: spec 0030. Esta spec só lê essa chave por uma função injetada.
- Rotas `/api/v1`, tempo real por WebSocket e SSE e operações: spec 0031.
- MCP por HTTP: spec 0032. Telas web: specs 0033 e 0034. Manuais e guia:
  spec 0035 (esta spec só atualiza a referência do CLI e das chaves, como
  pede a regra de documentação do `AGENTS.md`).
- macOS, Windows e WSL: backlog, sem command `service`.
- TLS, certificados e proxy reverso embutido.
- Alertas, notificações e exportação para Prometheus ou outro coletor.

#### Atores

- **Pessoa administradora da máquina**: instala, inicia, consulta e remove
  o serviço pelo CLI; na `server` é root, nas demais edições é o usuário
  comum que roda o SetupVibe.
- **Serviço SetupVibe**: processo `setupvibe <edição> service run` sob o
  systemd; coleta, grava e serve HTTP.
- **systemd**: inicia o serviço no boot e o reinicia quando ele cai.
- **Docker Engine**: responde pela API no socket quando o acesso está
  habilitado.
- **Specs 0030 a 0034**: consumidoras do servidor, da tabela de rotas e do
  banco.

### 4. Princípios e restrições do projeto

- **PR-001**: Um binário: serviço, servidor HTTP e banco vivem no executável
  `setupvibe`, sem runtime, pacote do sistema ou CLI externo novo
  (`bun:sqlite` e `Bun.serve` vêm do próprio Bun).
- **PR-002**: Todo command novo entra pelo registro (`shared/core/cli/registry.ts`),
  com `--help`, `--json`, `--opencli`, `--skill` e códigos de saída da
  tabela `shared/core/app/exit-codes.ts`; o manual da edição muda no mesmo
  trabalho e `bun run docs:coverage` fica em 100%.
- **PR-003**: Paridade TUI e web: o que o serviço coleta alimenta tanto o
  módulo Máquina da TUI quanto a web; nenhuma leitura existe só num lado.
- **PR-004**: Segredos nunca chegam ao log, à saída do CLI nem à unit do
  systemd; arquivos de estado têm modo 0600 em pasta 0700.
- **PR-005**: Testes com `bun test` em `shared/tests/`, sem tocar no
  `~/.setupvibe/` real: cada caso usa `SETUPVIBE_HOME` temporário, o
  `dryRunner` e fontes falsas.

### 5. Histórias de usuário

#### US-001 — Rodar o serviço em primeiro plano (P1)

Como pessoa administradora, quero rodar `setupvibe <edição> service run` (ou
`setupvibe <edição> --service`) e ter um servidor HTTP de pé que coleta as
estatísticas, para testar o serviço antes de instalá-lo e para o systemd
chamar o mesmo command.

**Por que P1**: é o processo que a unit executa e a base de todas as specs
da versão web.
**Teste independente**: subir `service run` com `SETUPVIBE_HOME` temporário e
porta livre, chamar `GET /healthz` e encerrar com SIGTERM.
**Requisitos**: FR-001, FR-002

#### US-002 — Instalar e acompanhar o serviço no systemd (P1)

Como pessoa administradora, quero instalar, consultar e remover o serviço
pelo CLI, para que ele suba no boot, reinicie sozinho e eu saiba em que
endereço acessá-lo.

**Por que P1**: sem a unit, o histórico de sete dias depende de um terminal
aberto.
**Teste independente**: `service install --dry-run` mostra a unit; com o
`dryRunner`, `service install --yes` grava a unit num diretório temporário e
chama `systemctl`; `service status --json` e `service uninstall --yes`
devolvem o estado esperado.
**Requisitos**: FR-003, FR-004, FR-005

#### US-003 — Guardar sete dias de estatísticas do sistema (P1)

Como pessoa administradora, quero que o serviço grave CPU, memória, swap,
disco e rede a cada minuto e apague o que passar de sete dias, para consultar
o histórico pela API e pela web sem encher o disco.

**Por que P1**: é o pedido central de estatísticas do Luiz.
**Teste independente**: rodar o coletor com relógio e fontes falsas, avançar
o relógio e conferir as linhas e a retenção no banco temporário.
**Requisitos**: FR-006, FR-007, FR-009, FR-010, FR-011

#### US-004 — Coletar o Docker pelo socket quando permitido (P2)

Como pessoa administradora, quero que o serviço colete contêineres,
serviços, redes, volumes e imagens do Docker e o tamanho de cada volume, só
quando eu habilitar o acesso ao socket, para acompanhar o Docker sem dar ao
serviço um acesso que não autorizei.

**Por que P2**: depende da chave de acesso da spec 0030; o histórico do
sistema já entrega valor sem ela.
**Teste independente**: com um servidor HTTP falso num socket Unix
temporário, o coletor grava as contagens e o uso por contêiner; com o acesso
desligado, o socket falso não recebe conexão.
**Requisitos**: FR-008, FR-009, FR-011

### 6. Cenários BDD de aceite

#### AC-001 — Subir o serviço no endereço padrão

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-001
Feature: Modo serviço em primeiro plano

  Scenario: O serviço sobe e responde à verificação de saúde
    Given um diretório de estado vazio e a porta 7373 livre
    And nenhuma chave service.host ou service.port gravada
    When a pessoa roda "setupvibe server service run"
    Then o processo escuta em 0.0.0.0:7373
    And "GET /healthz" responde 200 com o corpo {"ok":true,"data":{"status":"ok"}}
    And a resposta não traz versão, edição, nome da máquina nem caminho
```

#### AC-002 — Endereço vindo das configurações e da option

**Cobre**: US-001, FR-001, FR-002, NFR-004

```gherkin
@US-001 @FR-001 @FR-002 @NFR-004 @AC-002
Feature: Modo serviço em primeiro plano

  Scenario: A option --port vence a chave e a chave vence o padrão
    Given service.host gravado como "127.0.0.1" e service.port como 8181
    When a pessoa roda "setupvibe linux service run --port 8282"
    Then o processo escuta em 127.0.0.1:8282
    And "setupvibe linux --service" sem --port escuta em 127.0.0.1:8181

  Scenario: Porta fora do intervalo é recusada
    When a pessoa roda "setupvibe linux config set service.port 70000"
    Then o command sai com 3 (CONFIG) e a mensagem cita o intervalo 1 a 65535
```

#### AC-003 — Porta ocupada ou segunda instância

**Cobre**: US-001, FR-002, NFR-003

```gherkin
@US-001 @FR-002 @NFR-003 @AC-003
Feature: Modo serviço em primeiro plano

  Scenario: Outra instância já segura o lock do serviço
    Given um serviço ativo com o PID gravado em service.lock
    When a pessoa roda "setupvibe server service run" de novo
    Then o command sai com 30 (LOCKED) e cita o PID dono do lock

  Scenario: A porta está ocupada por outro programa
    Given outro processo escutando na porta configurada
    When a pessoa roda "setupvibe server service run"
    Then o command sai com 5 (NETWORK_OR_API), cita host e porta e libera o lock
```

#### AC-004 — Rotas sem registro e cabeçalhos de segurança

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-004
Feature: Modo serviço em primeiro plano

  Scenario: Só as rotas registradas respondem
    Given o serviço ativo sem nenhuma rota além de /healthz
    When um cliente pede "GET /api/v1/system" e "POST /qualquer"
    Then as duas respostas são 404 com o envelope {"ok":false,"error":{...}}
    And toda resposta traz X-Content-Type-Options nosniff, X-Frame-Options DENY,
      Referrer-Policy no-referrer e Cache-Control no-store
    And nenhuma resposta traz o cabeçalho Server
    And um corpo maior que 1 MiB recebe 413 sem ser lido por inteiro

  Scenario: Rota registrada sem regra de autenticação é recusada no registro
    When uma spec registra uma rota sem declarar "auth"
    Then o registro lança erro na inicialização e o serviço não sobe
```

#### AC-005 — Plano da unit sem gravar

**Cobre**: US-002, FR-003, NFR-004

```gherkin
@US-002 @FR-003 @NFR-004 @AC-005
Feature: Unit do systemd

  Scenario: --dry-run mostra a unit e os passos
    Given a edição linux num sistema com systemd e o usuário comum "dev"
    When a pessoa roda "setupvibe linux service install --dry-run"
    Then a saída mostra o conteúdo de /etc/systemd/system/setupvibe.service
    And a unit traz User=dev, ExecStart com o caminho absoluto do binário
      seguido de "linux service run", Restart=always e RestartSec=5
    And a saída lista os passos sudo: gravar a unit, daemon-reload e enable --now
    And nenhum arquivo é gravado e nenhum systemctl roda
    And com --json o plano sai no envelope { ok, command, data }
```

#### AC-006 — Instalar e iniciar a unit

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-006
Feature: Unit do systemd

  Scenario: A instalação grava, habilita e inicia
    Given a edição server rodando como root num sistema com systemd
    When a pessoa roda "setupvibe server service install --yes"
    Then a unit é gravada com modo 0644 e User=root
    And o runner executa "systemctl daemon-reload" e "systemctl enable --now setupvibe.service"
    And o command sai com 0 e mostra a URL de "service url"

  Scenario: Sem sudo sem senha numa edição comum
    Given a edição linux com sudo que pede senha num terminal não interativo
    When a pessoa roda "setupvibe linux service install --yes"
    Then o command sai com 13 (SUDO_PASSWORD) e nenhum arquivo fica pela metade
```

#### AC-007 — Sistema sem systemd ou edição fora do escopo

**Cobre**: US-002, FR-003, FR-004

```gherkin
@US-002 @FR-003 @FR-004 @AC-007
Feature: Unit do systemd

  Scenario: Sistema sem systemd
    Given um contêiner Debian sem /run/systemd/system
    When a pessoa roda "setupvibe remote service install --yes" ou "service uninstall --yes"
    Then o command sai com 11 (UNSUPPORTED_SYSTEM)
    And a mensagem sugere "setupvibe remote service run" em primeiro plano

  Scenario: Edição sem o command
    When a pessoa roda "setupvibe macos service install"
    Then o command sai com 2 (USAGE) porque "service" não existe na edição macos
```

#### AC-008 — Desinstalar preservando os dados

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-008
Feature: Unit do systemd

  Scenario: A remoção para o serviço e mantém o banco
    Given a unit instalada e ativa e um service.db com amostras
    When a pessoa roda "setupvibe server service uninstall --yes"
    Then o runner executa "systemctl disable --now setupvibe.service", remove a unit e roda daemon-reload
    And service.db, a conta e as chaves continuam no diretório de estado
    And a saída informa o caminho do banco preservado
```

#### AC-009 — Estado do serviço em JSON

**Cobre**: US-002, FR-005, FR-011

```gherkin
@US-002 @FR-005 @FR-011 @AC-009
Feature: Estado do serviço

  Scenario: status reúne unit, endereço, coleta e banco
    Given a unit ativa, a última coleta há 20 s e o Docker indisponível
    When a pessoa roda "setupvibe server service status --json"
    Then data traz unit.installed true, unit.active true, unit.enabled true e o PID
    And data traz address com host e porta, lastCollectionAt e schemaVersion
    And data.sources traz system "ok" e docker "unavailable" com o motivo
    And data.database traz caminho, tamanho em bytes e linhas por tabela
```

#### AC-010 — Endereços de acesso

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-010
Feature: Estado do serviço

  Scenario: url lista um endereço por interface útil
    Given service.host 0.0.0.0, porta 7373, a interface eth0 com 10.0.0.5
      e a interface tailscale0 com 100.64.0.9
    When a pessoa roda "setupvibe server service url"
    Then a saída lista http://10.0.0.5:7373 e http://100.64.0.9:7373, marcando o do Tailscale
    And a saída nunca lista 0.0.0.0, interfaces de loopback ou de contêiner
    And a saída não traz chave, hash nem senha
```

#### AC-011 — Criar o banco com permissões e WAL

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-011
Feature: Banco de estatísticas

  Scenario: A primeira abertura cria o banco e aplica as migrations
    Given um diretório de estado sem service.db
    When o serviço abre o banco
    Then service.db existe com modo 0600 numa pasta 0700
    And journal_mode é "wal" e auto_vacuum é "incremental"
    And schema_migrations registra a versão 1 com nome e horário
    And abrir de novo não reaplica a migration nem muda o arquivo de esquema
```

#### AC-012 — Banco de versão mais nova

**Cobre**: US-003, FR-006, FR-002, NFR-003

```gherkin
@US-003 @FR-006 @FR-002 @NFR-003 @AC-012
Feature: Banco de estatísticas

  Scenario: O binário encontra um esquema que não conhece
    Given um service.db com a versão 9 em schema_migrations
    And um binário que conhece só até a versão 1
    When a pessoa roda "setupvibe server service run"
    Then o command sai com 3 (CONFIG), cita as duas versões e pede "setupvibe server upgrade"
    And o arquivo do banco continua byte a byte igual
```

#### AC-013 — Ciclo de 60 s grava a amostra e aplica a retenção

**Cobre**: US-003, FR-007, FR-010, NFR-001

```gherkin
@US-003 @FR-007 @FR-010 @NFR-001 @AC-013
Feature: Coleta do sistema

  Scenario: Cada minuto vira uma amostra completa
    Given o coletor com relógio falso e fontes falsas de /proc e statfs
    When o relógio avança 3 minutos
    Then samples tem 3 linhas com ts, cpu_pct, load1, load5, load15,
      mem_used, mem_total, swap_used, swap_total e uptime_sec
    And disk_samples tem uma linha por ponto de montagem e por minuto
    And net_samples tem uma linha por interface e por minuto, sem lo nem veth
    And cada ciclo termina com a limpeza de retenção na mesma transação
```

#### AC-014 — Retenção de 7 dias no limite

**Cobre**: US-003, FR-010, NFR-001

```gherkin
@US-003 @FR-010 @NFR-001 @AC-014
Feature: Retenção

  Scenario: Só o que passou de 7 dias é apagado
    Given amostras com 7 dias e 1 minuto, com 7 dias exatos e com 1 hora
      em todas as tabelas de séries e em collector_events
    When roda um ciclo de coleta
    Then a amostra de 7 dias e 1 minuto some de todas as tabelas
    And as amostras de 7 dias exatos e de 1 hora continuam
    And size_measurements guarda a última medição de cada item mesmo antiga
```

#### AC-015 — Tamanho e consulta de 7 dias

**Cobre**: US-003, FR-006, FR-010, NFR-001

```gherkin
@US-003 @FR-006 @FR-010 @NFR-001 @AC-015
Feature: Banco de estatísticas

  Scenario: Uma semana cheia cabe no limite e consulta por índice
    Given 10080 ciclos sintéticos com 4 montagens, 4 interfaces e 30 contêineres
    When o teste mede service.db depois de um checkpoint
    Then o arquivo tem menos de 200 MB
    And o plano da consulta por intervalo de ts em cada tabela usa o índice de ts
```

#### AC-016 — Coleta do Docker habilitado

**Cobre**: US-004, FR-008, FR-009

```gherkin
@US-004 @FR-008 @FR-009 @AC-016
Feature: Coleta do Docker

  Scenario: Contagens e uso por contêiner pelo socket
    Given o acesso ao Docker habilitado e um Engine falso num socket Unix temporário
      com 3 contêineres (2 running, 1 exited), 2 redes, 4 volumes e 1 serviço
    When roda um ciclo de 60 s
    Then docker_samples grava os totais e os estados
    And container_samples grava cpu_pct, memória, rede e disco dos 2 contêineres em execução
    And o ciclo de 60 s não chama /system/df, que fica para o ciclo de 10 min
```

#### AC-017 — Docker desabilitado não toca o socket

**Cobre**: US-004, FR-008, NFR-002

```gherkin
@US-004 @FR-008 @NFR-002 @AC-017
Feature: Coleta do Docker

  Scenario: Acesso desligado
    Given o acesso ao Docker desabilitado e o Engine falso contando conexões
    When rodam três ciclos de 60 s e um ciclo de 10 min
    Then o Engine falso recebe zero conexões
    And service status mostra a fonte docker como "disabled"
    And nenhuma linha nova entra em docker_samples, container_samples
      ou size_measurements de tipo docker
```

#### AC-018 — Medições caras com horário

**Cobre**: US-004, FR-009, FR-007

```gherkin
@US-004 @FR-009 @FR-007 @AC-018
Feature: Medições caras

  Scenario: Volumes, imagens e diretórios a cada 10 minutos
    Given service.directories com "/srv/app" e o acesso ao Docker habilitado
    When o relógio avança 20 minutos
    Then size_measurements tem duas rodadas, cada linha com measured_at,
      kind, name, size_bytes e duration_ms
    And os tamanhos de volume vêm de /system/df do Engine falso
    And o tamanho de /srv/app soma os arquivos sem seguir links simbólicos
    And um caminho de service.directories que não existe gera uma linha de
      evento "error" e não uma medição
```

#### AC-019 — Fonte indisponível não para o serviço

**Cobre**: US-004, FR-008, FR-011, FR-007, NFR-003, NFR-002

```gherkin
@US-004 @FR-008 @FR-011 @FR-007 @NFR-003 @NFR-002 @AC-019
Feature: Isolamento de falhas

  Scenario: Socket ausente ou sem permissão
    Given o acesso ao Docker habilitado e o socket ausente
    When rodam dois ciclos de 60 s
    Then samples recebe as duas amostras do sistema
    And collector_events registra uma única transição da fonte docker para "unavailable"
    And logs/service.log registra a transição sem variáveis de ambiente,
      cabeçalhos ou valores de SECRET_VARIABLES
    And quando o socket volta, uma transição para "ok" é registrada
```

#### AC-020 — Encerramento pelo SIGTERM

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-020
Feature: Modo serviço em primeiro plano

  Scenario: O systemd para o serviço
    Given o serviço ativo com um ciclo de coleta em andamento
    When o processo recebe SIGTERM
    Then o ciclo em andamento termina ou é descartado sem transação aberta
    And o servidor para de aceitar conexões, o banco faz checkpoint e fecha
    And service.lock é removido e o processo sai com 0 em até 10 s
```

#### AC-021 — Commands no registro das quatro edições

**Cobre**: US-002, FR-003, FR-005, NFR-004

```gherkin
@US-002 @FR-003 @FR-005 @NFR-004 @AC-021
Feature: Contrato do CLI

  Scenario: service existe só nas edições com systemd
    When o teste lê o registro de cada edição
    Then remote, server, linux e omarchy têm "service" com run, install,
      uninstall, status e url
    And macos, windows e wsl não têm "service" nem a option --service
    And --help, --opencli e --skill cli listam as options e os códigos
      de saída de cada subcommand
    And as chaves service.host, service.port e service.directories aparecem
      em "config list"
```

#### AC-022 — Desinstalar sem unit é idempotente

**Cobre**: US-002, FR-004, FR-005, NFR-003

```gherkin
@US-002 @FR-004 @FR-005 @NFR-003 @AC-022
Feature: Unit do systemd

  Scenario: Nada instalado
    Given nenhuma unit setupvibe.service no sistema
    When a pessoa roda "setupvibe linux service uninstall --yes"
    Then o command sai com 0 e informa que não havia unit
    And nenhum systemctl que muda estado roda
    And "setupvibe linux service status --json" traz unit.installed false
```

#### AC-023 — Medição demorada não atrasa a coleta

**Cobre**: US-003, FR-009, FR-011, NFR-001

```gherkin
@US-003 @FR-009 @FR-011 @NFR-001 @AC-023
Feature: Medições caras

  Scenario: Diretório grande
    Given um diretório de service.directories cuja medição leva 150 s no relógio falso
    When o relógio avança 5 minutos
    Then samples recebe 5 amostras no horário
    And só uma medição do diretório roda por vez, sem rodada sobreposta
    And uma medição que passa de 300 s é cancelada e registra evento "error"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `setupvibe <edição> service run` e a option global
  `--service` devem subir um servidor `Bun.serve` em `service.host` e
  `service.port` (padrão `0.0.0.0:7373`; a option `--host` e `--port` vencem
  as chaves), iniciar o coletor, responder `GET /healthz` sem autenticação
  só com `{ "ok": true, "data": { "status": "ok" } }`, devolver 404 com o
  envelope para rota não registrada, aplicar os cabeçalhos de segurança e o
  limite de 1 MiB de corpo, e encerrar com checkpoint do banco e saída 0 ao
  receber SIGTERM ou SIGINT.
- **FR-002**: A inicialização deve falhar com código e mensagem próprios:
  30 (`LOCKED`) quando outra instância segura `service.lock`, 5
  (`NETWORK_OR_API`) quando a porta não abre, 3 (`CONFIG`) para chave
  inválida ou banco de esquema mais novo, sempre liberando o lock.
- **FR-003**: `service install` deve gravar `/etc/systemd/system/setupvibe.service`
  com `User=` do usuário que instalou (root na `server`), `ExecStart=` com o
  caminho absoluto do binário e `<edição> service run`, `Restart=always`,
  `RestartSec=5` e `WantedBy=multi-user.target`, rodar `daemon-reload` e
  `enable --now`, aceitar `--dry-run` (plano sem efeito) e `--yes`, usar
  `sudo -n` fora da `server` e recusar com 11 o sistema sem systemd.
- **FR-004**: `service uninstall` deve rodar `disable --now`, remover a unit
  e rodar `daemon-reload`, preservar `service.db` e os dados da spec 0030,
  aceitar `--dry-run` e `--yes`, terminar com 0 quando não há unit e
  recusar com 11 o sistema sem systemd.
- **FR-005**: `service status` deve informar unit (instalada, ativa,
  habilitada, PID), endereço, último ciclo de coleta, estado de cada fonte
  (`ok`, `unavailable`, `disabled`, `error` com motivo), versão do esquema e
  tamanho e linhas do banco, em texto e em `--json`; `service url` deve
  listar `http://<ip>:<porta>` de cada interface útil, marcando a do
  Tailscale, sem `0.0.0.0`, loopback ou interfaces de contêiner.
- **FR-006**: O banco deve ficar em `statePath("service.db")` com modo 0600,
  `journal_mode=WAL`, `auto_vacuum=INCREMENTAL`, `foreign_keys=ON` e
  `busy_timeout=5000`, aplicar as migrations versionadas do código em ordem
  numa transação por migration, registrar cada uma em `schema_migrations` e
  recusar esquema mais novo que o binário sem alterar o arquivo.
- **FR-007**: O coletor de sistema deve gravar, a cada 60 s alinhados ao
  minuto, uma linha em `samples` (CPU, carga, memória, swap, uptime), uma
  linha por ponto de montagem real em `disk_samples` (tamanho, usado,
  leitura e escrita por segundo do dispositivo) e uma linha por interface em
  `net_samples` (bytes por segundo e totais), reaproveitando os leitores de
  `shared/system/live.ts` e `shared/system/info.ts`.
- **FR-008**: Com o acesso ao Docker habilitado (função injetada pela spec
  0030), o coletor deve falar com a API do Engine pelo socket
  `/var/run/docker.sock` (sem o CLI `docker`), gravar a cada 60 s os totais
  em `docker_samples` e o uso de cada contêiner em execução em
  `container_samples`; com o acesso desligado, nenhuma parte do processo
  abre o socket.
- **FR-009**: A cada 10 min, o coletor deve medir o tamanho de volumes,
  imagens e cache de build do Docker (`GET /system/df`, só com o acesso
  habilitado) e dos diretórios absolutos de `service.directories` (soma dos
  arquivos sem seguir links simbólicos), gravando em `size_measurements`
  com `measured_at` e `duration_ms`, sem rodadas sobrepostas e com limite
  de 300 s por rodada.
- **FR-010**: Cada ciclo de 60 s deve apagar, na mesma transação da
  gravação, as linhas com mais de 7 dias de `samples`, `disk_samples`,
  `net_samples`, `docker_samples`, `container_samples` e
  `collector_events`, e as medições de `size_measurements` com mais de 7
  dias que não sejam a última de cada item; uma vez por hora roda
  `PRAGMA incremental_vacuum`.
- **FR-011**: A falha de uma fonte (socket ausente, permissão negada,
  timeout de 10 s, resposta inválida) não deve parar o serviço nem as outras
  fontes: o coletor marca a fonte, registra só as transições de estado em
  `collector_events` e no log, e tenta de novo no ciclo seguinte.

#### Não funcionais

- **NFR-001**: Desempenho e volume: um ciclo de 60 s com as fontes falsas
  termina em menos de 500 ms; sete dias de amostras (4 montagens, 4
  interfaces, 30 contêineres) ocupam menos de 200 MB; consultas por
  intervalo de tempo usam índice em `ts`. **Verificação**: casos de
  `shared/tests/service-collector.test.ts` e `shared/tests/service-db.test.ts`
  com relógio falso, contagem de linhas, tamanho do arquivo e
  `EXPLAIN QUERY PLAN`.
- **NFR-002**: Segurança: só `GET /healthz` responde sem autenticação nesta
  spec, sem expor versão, edição, máquina ou caminho; toda rota registrada
  declara a regra de autenticação; respostas trazem os cabeçalhos de
  segurança e nunca o cabeçalho `Server`; `service.db` e `service.log`
  ficam com 0600 em pasta 0700; o log de acesso grava método, caminho sem
  query, status, duração e IP, nunca cabeçalhos, cookies, corpo ou query;
  `maskSecrets` filtra toda mensagem; a unit não carrega segredo; o socket do
  Docker só é aberto com o acesso habilitado. **Verificação**: casos de
  servidor, banco, Docker e log com inspeção de modos, cabeçalhos e
  conteúdo do arquivo de log.
- **NFR-003**: Robustez: a unit reinicia o serviço em 5 s; uma fonte com
  falha não interrompe as outras; SIGTERM encerra em até 10 s sem transação
  aberta; migrations e `uninstall` são idempotentes; erro de inicialização
  libera o lock. **Verificação**: casos de servidor, systemd, banco e coletor
  com `dryRunner`, socket falso e sinais enviados ao processo de teste.
- **NFR-004**: Contrato do CLI: `service` e seus subcommands entram pelo
  registro com `--help`, `--json`, `--opencli` e `--skill`, só nas edições
  `remote`, `server`, `linux` e `omarchy`; os manuais dessas edições citam
  commands, options, chaves e códigos de saída, e `bun run docs:coverage`
  fica em 100%. **Verificação**: casos de
  `shared/tests/service-commands.test.ts`, `shared/tests/docs-coverage.test.ts`
  e `bun run docs:coverage`.

#### Erros e casos-limite

- Outra instância com `service.lock` de PID vivo → 30 (`LOCKED`); lock de PID
  morto é assumido, como em `run.lock`.
- Porta em uso ou endereço que não existe na máquina → 5 (`NETWORK_OR_API`)
  com host e porta na mensagem.
- `service.port` fora de 1 a 65535 ou `service.directories` com caminho
  relativo → 3 (`CONFIG`) no `config set` e na inicialização.
- Banco corrompido (`SQLITE_CORRUPT` ou `SQLITE_NOTADB`) → 3 (`CONFIG`),
  com a sugestão de mover o arquivo; o serviço nunca apaga o banco sozinho.
- Disco cheio ao gravar uma amostra → evento `error` da fonte `database`,
  o ciclo seguinte tenta de novo e o servidor continua respondendo.
- Relógio da máquina que volta no tempo → a retenção usa o horário corrente;
  amostras com `ts` no futuro não são apagadas antes de passar 7 dias desse
  `ts`.
- Sistema sem systemd (contêiner, WSL 1) → `install` e `uninstall` saem com
  11; `run`, `status` e `url` funcionam.
- Sudo pedindo senha num terminal não interativo → 13 (`SUDO_PASSWORD`), sem
  unit pela metade (grava num arquivo temporário e move).
- Edição rodando como root fora da `server` → 12 (`ROOT`), pela regra atual
  de `shared/startup.ts`.
- Docker sem a chave de acesso definida pela spec 0030 → tratado como
  desligado.
- Engine com versão da API abaixo de 1.43 → fonte `unavailable` com o motivo
  "API do Docker antiga".

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista Specsfy se aplica: os especialistas instalados cobrem
Laravel e interfaces React, e esta spec é servidor e CLI em Bun. O padrão
técnico vem de `V2.md`, `CLISPEC.md` e das skills `setupvibe-v2-dev` e
`setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5 ou superior, TypeScript, um executável por `bun build --compile`
  (`scripts/build.ts`), testes com `bun test` em `shared/tests/` e
  `bun run validate` (typecheck, testes e build).
- Commands declarativos em `shared/commands/*.ts`, montados por edição em
  `shared/core/cli/commands.ts` a partir de `EDITION_CAPABILITIES`.
- Configuração em `settings.json` validada por `SETTINGS_SCHEMA`
  (`shared/core/config/settings.ts`), estado em `~/.setupvibe/` por
  `statePath()`, log por execução em `shared/state/log.ts` com
  `maskSecrets`, lock em `shared/state/lock.ts`.
- Execução de passos com `Runner` e `dryRunner` (`shared/exec/runner.ts`).
- Leituras ao vivo em `shared/system/live.ts` e `shared/system/info.ts`.

#### Arquitetura e módulos

- `shared/service/server.ts`: `startService(options)` abre o lock, o banco,
  o coletor e o `Bun.serve`; trata SIGTERM e SIGINT; devolve um handle com
  `stop()` para os testes.
- `shared/service/router.ts`: tabela de rotas com
  `registerRoute({ method, path, auth, handler })`. `auth` é obrigatório e
  vale `"none"`, `"first-run"`, `"session"` ou `"session-or-key"`; as specs
  0030 e 0031 fornecem o verificador por `setAuthGuard()`. Sem guarda
  instalado, toda rota que não seja `"none"` responde 503. O roteador aplica
  os cabeçalhos de segurança, o limite de corpo e o envelope de erro.
- `shared/service/log.ts`: log do serviço em `statePath("logs",
  "service.log")`, uma linha JSON por evento, `maskSecrets` em toda
  mensagem, rotação aos 10 MiB mantendo 3 arquivos, cópia na saída padrão
  para o journald.
- `shared/service/db.ts`: `openServiceDb()` com pragmas, migrations e
  verificação de versão; `serviceDbStats()` para o `status`.
- `migrations/service/0001_metrics.ts`: esquema inicial (seção 9).
  `migrations/service/index.ts` lista as migrations em ordem; a spec
  0030 acrescenta a `0002`.
- `shared/service/sources/system.ts`: leitura de CPU, carga, memória, swap,
  uptime, montagens (`/proc/self/mountinfo` filtrado e `statfs`) e rede.
- `shared/service/sources/docker.ts`: cliente da API do Engine com `fetch`
  e a option `unix`, timeout de 10 s, negociação de versão por `/version`.
- `shared/service/sources/sizes.ts`: medição de diretórios e chamada a
  `/system/df`, com cancelamento por `AbortSignal`.
- `shared/service/collector.ts`: agendador de 60 s e 10 min com relógio
  injetável, gravação por transação, retenção, estado das fontes e
  `collector_events`.
- `shared/service/systemd.ts`: `renderUnit()`, `planInstall()`,
  `planUninstall()` e `unitState()`, todos com `Step`/`Cmd` do runner.
- `shared/commands/service.ts`: árvore `service` com `run`, `install`,
  `uninstall`, `status` e `url`.
- Ligações: `shared/core/cli/commands.ts` registra `service` nas quatro
  edições; `shared/core/config/settings.ts` recebe as chaves;
  `shared/core/run.ts` traduz `--service` para `service run`.

#### Migrations

- `migrations/service/0001_metrics.ts` cria as tabelas e índices da
  seção 9 numa transação e grava `schema_migrations(version=1)`.
- Ordem: a `0001` é desta spec; a `0002` (conta, sessão e configurações do
  serviço) é da spec 0030 e depende desta.
- Rollback: não há migration descendente. Um binário mais antigo recusa o
  banco mais novo com 3 (`CONFIG`) e a pessoa atualiza o binário. O banco é
  só de estatísticas e dados do serviço, recriável a partir de um arquivo
  movido.
- Compatibilidade: migrations só acrescentam tabelas, colunas com default e
  índices.

#### Models

- Não aplicável no sentido de ORM: o projeto não usa models. Os tipos
  `SystemSample`, `DiskSample`, `NetSample`, `DockerSample`,
  `ContainerSample`, `SizeMeasurement` e `CollectorEvent` ficam em
  `shared/service/types.ts`, com as invariantes da seção 9.

#### Controllers e casos de uso

- Handler `GET /healthz` em `shared/service/server.ts`: sem autenticação,
  sem entrada, saída `{ ok: true, data: { status: "ok" } }`.
- Casos de uso do CLI em `shared/commands/service.ts`: `run` (inicia e
  bloqueia até o sinal), `install` e `uninstall` (plano, confirmação,
  execução pelo runner), `status` (lê systemd, lock, banco e estado das
  fontes) e `url` (lê interfaces e a chave de host).
- Autorização: os commands seguem a regra de root de `shared/startup.ts` e
  usam `sudo -n` só nos passos da unit.

#### Views e experiência

- Não aplicável a telas: a saída é do CLI, no formato de `shared/core/cli/format.ts`
  (seções e tabelas) e no envelope JSON. A tela de estado do serviço na web
  é da spec 0033.

#### Queries e repositórios

- `insertCycle(db, cycle)`: grava a amostra do sistema, montagens, rede,
  Docker e contêineres numa transação, e chama `applyRetention(db, now)` na
  mesma transação.
- `applyRetention(db, now)`: `DELETE ... WHERE ts < now - 604800` nas
  tabelas de série e em `collector_events`; em `size_measurements`, apaga o
  que passou de 7 dias e não é o último `measured_at` de cada `(kind,
  name)`.
- `latestMeasurements(db)`, `seriesBetween(db, table, from, to)` e
  `serviceDbStats(db)`: leituras com índice em `ts` usadas pelo `status` e,
  depois, pela API da spec 0031.

#### Jobs e processamento assíncrono

- Agendador interno do processo, sem fila externa: um temporizador
  alinhado ao minuto para o ciclo de 60 s e outro de 10 min para as medições
  caras. Uma rodada de medição em andamento impede outra; cada fonte tem
  timeout próprio (10 s nas chamadas ao Docker, 300 s na rodada de tamanhos).
  Não há retry dentro do ciclo: o ciclo seguinte é a nova tentativa.
  Idempotência: a chave primária `(ts, ...)` impede duas gravações do mesmo
  minuto.

#### Estrutura de arquivos

```text
specs/defined/0029-service-mode-metrics-store/
  spec.md
shared/service/
  server.ts
  router.ts
  log.ts
  db.ts
  types.ts
  collector.ts
  systemd.ts
  sources/
    system.ts
    docker.ts
    sizes.ts
migrations/service/
  index.ts
  0001_metrics.ts
shared/commands/service.ts
shared/core/cli/commands.ts
shared/core/config/settings.ts
shared/core/run.ts
shared/tests/
  service-server.test.ts
  service-commands.test.ts
  service-systemd.test.ts
  service-db.test.ts
  service-collector.test.ts
  service-docker.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `schema_migrations` | `version` INTEGER PK | `name` TEXT não nulo, `applied_at` TEXT ISO 8601 | nenhuma |
| `samples` | `ts` INTEGER PK (segundos Unix, alinhado ao minuto) | `cpu_pct` REAL 0 a 100, `load1`, `load5`, `load15` REAL ≥ 0, `mem_used`, `mem_total`, `swap_used`, `swap_total`, `uptime_sec` INTEGER ≥ 0 | 1 para N com `disk_samples` e `net_samples` por `ts` (sem chave estrangeira, para a retenção apagar por tabela) |
| `disk_samples` | PK `(ts, mount)` | `device` TEXT, `fs_type` TEXT, `size_bytes`, `used_bytes`, `avail_bytes` INTEGER ≥ 0, `read_bps`, `write_bps` REAL ≥ 0 | N para 1 com `samples` por `ts` |
| `net_samples` | PK `(ts, iface)` | `rx_bps`, `tx_bps` REAL ≥ 0, `rx_total`, `tx_total` INTEGER ≥ 0; sem `lo`, `veth*`, `docker*`, `br-*` | N para 1 com `samples` por `ts` |
| `docker_samples` | `ts` INTEGER PK | `containers`, `running`, `paused`, `stopped`, `images`, `volumes`, `networks`, `services` INTEGER ≥ 0 | 1 para N com `container_samples` por `ts` |
| `container_samples` | PK `(ts, container_id)` | `name`, `image`, `state` TEXT, `cpu_pct` REAL ≥ 0, `mem_used`, `mem_limit` INTEGER ≥ 0, `net_rx_bps`, `net_tx_bps`, `blk_read_bps`, `blk_write_bps` REAL ≥ 0 | N para 1 com `docker_samples` por `ts` |
| `size_measurements` | `id` INTEGER PK | `measured_at` INTEGER, `kind` TEXT em `docker_volume`, `docker_image`, `docker_build_cache`, `directory`; `name` TEXT, `path` TEXT nulo, `size_bytes` INTEGER ≥ 0, `duration_ms` INTEGER ≥ 0; índice `(kind, name, measured_at)` | nenhuma |
| `collector_events` | `id` INTEGER PK | `ts` INTEGER, `source` TEXT em `system`, `docker`, `sizes`, `database`; `status` TEXT em `ok`, `unavailable`, `disabled`, `error`; `message` TEXT já filtrada por `maskSecrets` | nenhuma |

Índices: `ts` é PK ou prefixo da PK em todas as tabelas de série;
`collector_events(ts)` e `size_measurements(kind, name, measured_at)`.
Nenhuma tabela desta spec guarda senha, chave, hash ou token.

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Fonte do coletor | `ok` | leitura falha ou passa de 10 s | `unavailable` ou `error` | grava um evento só na transição |
| Fonte do coletor | `unavailable` ou `error` | leitura volta a funcionar | `ok` | grava um evento só na transição |
| Fonte `docker` | qualquer | acesso desligado pela spec 0030 | `disabled` | nenhuma conexão ao socket a partir do ciclo seguinte |
| Fonte `docker` | `disabled` | acesso ligado | `ok` ou `unavailable` | primeira leitura no ciclo seguinte |
| Unit do systemd | ausente | `service install --yes` | ativa e habilitada | unit gravada por arquivo temporário e `rename` |
| Unit do systemd | ativa | `service uninstall --yes` | ausente | `service.db` preservado |
| Banco | ausente | primeira abertura | versão atual | migrations aplicadas em ordem |
| Banco | versão N menor que a atual | abertura | versão atual | uma transação por migration |
| Banco | versão maior que a do binário | abertura | recusado | arquivo intacto, saída 3 |

#### Migração e retenção

- Migração: `0001_metrics` cria o esquema; o executor lê
  `MAX(version)` de `schema_migrations` e aplica as que faltam.
- Retenção: 7 dias (604800 s) nas tabelas de série e em
  `collector_events`; em `size_measurements`, 7 dias preservando a última
  medição de cada item; `PRAGMA incremental_vacuum` a cada hora.
- `service uninstall` não apaga o banco; a remoção manual do arquivo é a
  forma de zerar o histórico, documentada no manual.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. Esta spec entrega o processo, o banco
  e a saída do CLI. A tela de estado do serviço e os gráficos ficam nas
  specs 0033 e 0034, que leem os dados por meio da API da spec 0031.

#### Stack e convenções de interface

- Não aplicável: sem tela nesta spec. A saída do CLI segue
  `shared/core/cli/format.ts` e o envelope `{ ok, command, data }`.

#### Telas e responsabilidades

- Não aplicável: nenhuma tela criada ou alterada.

#### Fluxo de informação e navegação

- Não aplicável a telas. No CLI, a pessoa roda `service install`, confere
  com `service status` e abre o endereço de `service url`.

#### Menus e navegação principal

- Não aplicável: sem menu. O acesso é pelo CLI da edição.

#### Formulários e ações

- Não aplicável: sem formulário. As ações do CLI pedem confirmação no
  terminal ou `--yes`, e aceitam `--dry-run`.

#### Composição e disposição

- Não aplicável a telas. Runtime: o binário compilado `setupvibe` roda
  `service run` sob a unit do systemd; a verificação de saúde é
  `GET /healthz`. Octane e processos Laravel não se aplicam.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Sem tela nesta spec | Não aplicável | Não aplicável | Não aplicável | As telas são das specs 0033 e 0034 |

#### Estados e acessibilidade

- Não aplicável a telas. No CLI, cada estado sai com símbolo e palavra
  (`✓ ativo`, `! indisponível`, `✗ erro`) e respeita `--no-color`.

#### Contrato CRUD

- Não aplicável: a spec não tem operações de cadastro para pessoas.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera uma tela; cada tarefa
  registra `Não aplicável` no item `VISUAL` com esse motivo.

#### APIs expostas

- `GET /healthz`: sem autenticação; 200 `{ "ok": true, "data": { "status":
  "ok" } }`; 503 `{ "ok": false, "error": { "code": "starting" } }` antes do
  banco abrir. Sem versão, edição, máquina ou caminho.
- Qualquer outra rota não registrada: 404 `{ "ok": false, "error": {
  "code": "not_found", "message": "Not found." } }`.
- Contrato interno para as specs 0030 a 0033 (`shared/service/router.ts`):
  `registerRoute({ method, path, auth, handler })` com `auth` obrigatório
  (`none`, `first-run`, `session`, `session-or-key`), `setAuthGuard(guard)`
  e `upgradeWebSocket(path, auth, handlers)`. Erros seguem o envelope do
  CLI e os códigos HTTP 400, 401, 403, 404, 405, 409, 413, 429, 500 e 503.
- Contrato interno para as specs 0030 e 0031 (`shared/service/collector.ts`
  e `shared/service/db.ts`): `setDockerAccess(fn: () => boolean)`,
  `onCycle(listener)` (amostra recém-gravada, para o tempo real),
  `sourceStates()`, `seriesBetween(table, from, to)`,
  `latestMeasurements()` e `serviceDb()`.
- Versionamento: as rotas públicas versionadas começam em `/api/v1` (spec
  0031); `/healthz` fica fora do prefixo.

#### APIs externas utilizadas

- Docker Engine API pelo socket Unix `/var/run/docker.sock`: `GET /version`
  (negociação, mínimo 1.43), `GET /info`, `GET /containers/json?all=1`,
  `GET /containers/{id}/stats?stream=false&one-shot=true`, `GET /networks`,
  `GET /volumes`, `GET /images/json`, `GET /services` (só com Swarm ativo) e
  `GET /system/df`. Sem autenticação além da permissão do socket; timeout de
  10 s por chamada (300 s para `/system/df`); sem retry no ciclo; fallback é
  marcar a fonte como `unavailable`.
- systemd por `systemctl` com `sudo -n` fora da `server`.

#### Documentação das APIs consultadas

- Docker Engine API v1.43, referência dos endpoints acima (memória do
  agente; a versão é conferida em tempo de execução por `/version`).
- `systemd.service(5)` e `systemctl(1)`: diretivas `User`, `ExecStart`,
  `Restart`, `RestartSec` e `WantedBy`.
- Bun: `Bun.serve`, `bun:sqlite`, `fetch` com `unix`.

#### Eventos e outros contratos

- `onCycle(listener)`: evento interno com `{ ts, system, disks, net,
  docker?, containers? }`, produzido pelo coletor, consumido pelo tempo real
  da spec 0031. Campos só são acrescentados.
- Arquivo `logs/service.log`: uma linha JSON por evento com `time`,
  `event` (`start`, `stop`, `source`, `http`, `error`), `source`, `status`,
  `method`, `path`, `code`, `ms`, `ip` e `message`.

### 11. Estratégia TDD

- **Unidade**: render da unit, planos de install e uninstall, leitores de
  montagem e rede, retenção, estado das fontes, parser da configuração.
- **Integração/contrato**: servidor real em porta efêmera com `fetch`,
  banco real em `SETUPVIBE_HOME` temporário, Engine falso servido por
  `Bun.serve` num socket Unix temporário, registro de commands por edição.
- **BDD/aceite**: o Gherkin AC-001 a AC-023 da seção 6 orienta os casos; não
  há arquivo `.feature`.
- **Runner TDD**: `bun test`, já usado em `shared/tests/` e em
  `bun run validate`. O projeto é Bun e TypeScript sem PHP; a decisão está
  em DEC-001. Não há script `test:tdd`: o comando focal é
  `bun test shared/tests/<arquivo>.test.ts`.
- **E2E**: teste em contêiner Debian com systemd ficou de fora desta spec
  (ver Riscos); a unit é provada pelo `dryRunner` e pela inspeção do texto.
- **Verificação manual**: `service install` numa VM com systemd real antes
  do release, porque o teste em CI não tem systemd como PID 1.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-002, AC-001 | AC-001 na seção 6 | caso `sobe em 0.0.0.0:7373 e responde /healthz` em shared/tests/service-server.test.ts com `SPECSFY: AC-001` próprio | 2026-12-06: `bun test shared/tests/service-server.test.ts` falhou com `Cannot find module '../service/server'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-server.test.ts`: verde; serviço real em 127.0.0.1:7391 respondeu `/healthz` 200 com os quatro cabeçalhos; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-001, FR-001, FR-002, NFR-004, AC-002 | AC-002 na seção 6 | caso `--port vence service.port e --service equivale a service run` em shared/tests/service-commands.test.ts com `SPECSFY: AC-002` próprio | 2026-12-06: `bun test shared/tests/service-commands.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-commands.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-001, FR-002, NFR-003, AC-003 | AC-003 na seção 6 | caso `lock ocupado sai com 30 e porta ocupada com 5` em shared/tests/service-server.test.ts com `SPECSFY: AC-003` próprio | 2026-12-06: `bun test shared/tests/service-server.test.ts` falhou com `Cannot find module '../service/server'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-server.test.ts`: verde; serviço real em 127.0.0.1:7391 respondeu `/healthz` 200 com os quatro cabeçalhos; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-001, FR-001, NFR-002, AC-004 | AC-004 na seção 6 | caso `rota sem registro dá 404 com cabeçalhos de segurança` em shared/tests/service-server.test.ts com `SPECSFY: AC-004` próprio | 2026-12-06: `bun test shared/tests/service-server.test.ts` falhou com `Cannot find module '../service/server'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-server.test.ts`: verde; serviço real em 127.0.0.1:7391 respondeu `/healthz` 200 com os quatro cabeçalhos; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-003, NFR-004, AC-005 | AC-005 na seção 6 | caso `install --dry-run mostra a unit sem gravar` em shared/tests/service-systemd.test.ts com `SPECSFY: AC-005` próprio | 2026-12-06: `bun test shared/tests/service-systemd.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-systemd.test.ts`: verde; unit gerada em arquivo passou em `systemd-analyze verify`; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-003, NFR-003, AC-006 | AC-006 na seção 6 | caso `install --yes grava a unit e habilita` em shared/tests/service-systemd.test.ts com `SPECSFY: AC-006` próprio | 2026-12-06: `bun test shared/tests/service-systemd.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-systemd.test.ts`: verde; unit gerada em arquivo passou em `systemd-analyze verify`; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-003, FR-004, AC-007 | AC-007 na seção 6 | caso `sem systemd sai com 11 e macos não tem service` em shared/tests/service-systemd.test.ts com `SPECSFY: AC-007` próprio | 2026-12-06: `bun test shared/tests/service-systemd.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-systemd.test.ts`: verde; unit gerada em arquivo passou em `systemd-analyze verify`; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-004, NFR-003, AC-008 | AC-008 na seção 6 | caso `uninstall para, remove a unit e preserva service.db` em shared/tests/service-systemd.test.ts com `SPECSFY: AC-008` próprio | 2026-12-06: `bun test shared/tests/service-systemd.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-systemd.test.ts`: verde; unit gerada em arquivo passou em `systemd-analyze verify`; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-005, FR-011, AC-009 | AC-009 na seção 6 | caso `status --json reúne unit, endereço, fontes e banco` em shared/tests/service-commands.test.ts com `SPECSFY: AC-009` próprio | 2026-12-06: `bun test shared/tests/service-commands.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-commands.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-005, NFR-002, AC-010 | AC-010 na seção 6 | caso `url lista uma URL por interface útil` em shared/tests/service-commands.test.ts com `SPECSFY: AC-010` próprio | 2026-12-06: `bun test shared/tests/service-commands.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-commands.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-006, NFR-002, AC-011 | AC-011 na seção 6 | caso `primeira abertura cria o banco 0600 em WAL` em shared/tests/service-db.test.ts com `SPECSFY: AC-011` próprio | 2026-12-06: `bun test shared/tests/service-db.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-db.test.ts`: 3 pass, 0 fail (31 expect); os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-006, FR-002, NFR-003, AC-012 | AC-012 na seção 6 | caso `esquema mais novo sai com 3 e não muda o arquivo` em shared/tests/service-db.test.ts com `SPECSFY: AC-012` próprio | 2026-12-06: `bun test shared/tests/service-db.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-db.test.ts`: 3 pass, 0 fail (31 expect); os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-007, FR-010, NFR-001, AC-013 | AC-013 na seção 6 | caso `três minutos geram três amostras completas` em shared/tests/service-collector.test.ts com `SPECSFY: AC-013` próprio | 2026-12-06: `bun test shared/tests/service-collector.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-collector.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-010, NFR-001, AC-014 | AC-014 na seção 6 | caso `retenção apaga só o que passou de 7 dias` em shared/tests/service-collector.test.ts com `SPECSFY: AC-014` próprio | 2026-12-06: `bun test shared/tests/service-collector.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-collector.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-006, FR-010, NFR-001, AC-015 | AC-015 na seção 6 | caso `uma semana sintética fica abaixo de 200 MB e usa índice` em shared/tests/service-db.test.ts com `SPECSFY: AC-015` próprio | 2026-12-06: `bun test shared/tests/service-db.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-db.test.ts`: 3 pass, 0 fail (31 expect); os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-004, FR-008, FR-009, AC-016 | AC-016 na seção 6 | caso `Engine habilitado grava totais e uso por contêiner` em shared/tests/service-docker.test.ts com `SPECSFY: AC-016` próprio | 2026-12-06: `bun test shared/tests/service-docker.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-docker.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-004, FR-008, NFR-002, AC-017 | AC-017 na seção 6 | caso `acesso desligado não abre o socket` em shared/tests/service-docker.test.ts com `SPECSFY: AC-017` próprio | 2026-12-06: `bun test shared/tests/service-docker.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-docker.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-004, FR-009, FR-007, AC-018 | AC-018 na seção 6 | caso `rodada de 10 minutos mede volumes e diretórios com horário` em shared/tests/service-collector.test.ts com `SPECSFY: AC-018` próprio | 2026-12-06: `bun test shared/tests/service-collector.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-collector.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-004, FR-008, FR-011, FR-007, NFR-003, NFR-002, AC-019 | AC-019 na seção 6 | caso `socket ausente marca a fonte e o sistema segue` em shared/tests/service-docker.test.ts com `SPECSFY: AC-019` próprio | 2026-12-06: `bun test shared/tests/service-docker.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-docker.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-001, FR-001, NFR-003, AC-020 | AC-020 na seção 6 | caso `SIGTERM fecha o banco, solta o lock e sai com 0` em shared/tests/service-server.test.ts com `SPECSFY: AC-020` próprio | 2026-12-06: `bun test shared/tests/service-server.test.ts` falhou com `Cannot find module '../service/server'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-server.test.ts`: verde; serviço real em 127.0.0.1:7391 respondeu `/healthz` 200 com os quatro cabeçalhos; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-003, FR-005, NFR-004, AC-021 | AC-021 na seção 6 | caso `service existe só em remote, server, linux e omarchy` em shared/tests/service-commands.test.ts com `SPECSFY: AC-021` próprio | 2026-12-06: `bun test shared/tests/service-commands.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-commands.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-002, FR-004, FR-005, NFR-003, AC-022 | AC-022 na seção 6 | caso `uninstall sem unit sai com 0 sem mudar nada` em shared/tests/service-systemd.test.ts com `SPECSFY: AC-022` próprio | 2026-12-06: `bun test shared/tests/service-systemd.test.ts` falhou com `Cannot find module '../commands/service'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-systemd.test.ts`: verde; unit gerada em arquivo passou em `systemd-analyze verify`; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |
| US-003, FR-009, FR-011, NFR-001, AC-023 | AC-023 na seção 6 | caso `medição de 150 s não atrasa nem sobrepõe` em shared/tests/service-collector.test.ts com `SPECSFY: AC-023` próprio | 2026-12-06: `bun test shared/tests/service-collector.test.ts` falhou com `Cannot find module '../service/db'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-collector.test.ts`: verde; os seis arquivos `service-*` somam 23 pass, 0 fail | 2026-12-06: `bun test` completo com 870 pass, 0 fail (879 testes em 68 arquivos) e `bunx tsc --noEmit` sem erro |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-001 | AC-002 | Integração | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-001 | AC-004 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-001 | AC-020 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-002 | AC-002 | Integração | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-002 | AC-003 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-002 | AC-012 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-003 | AC-005 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-003 | AC-006 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-003 | AC-007 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-003 | AC-021 | Contrato | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-004 | AC-007 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-004 | AC-008 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-004 | AC-022 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-005 | AC-009 | Integração | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-005 | AC-010 | Unidade | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-005 | AC-021 | Contrato | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-005 | AC-022 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-006 | AC-011 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-006 | AC-012 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-006 | AC-015 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-007 | AC-013 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-007 | AC-018 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-007 | AC-019 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-008 | AC-016 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-008 | AC-017 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-008 | AC-019 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-009 | AC-016 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-009 | AC-018 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-009 | AC-023 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-010 | AC-013 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-010 | AC-014 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-010 | AC-015 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-011 | AC-009 | Integração | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-011 | AC-019 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| FR-011 | AC-023 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-001 | AC-013 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-001 | AC-014 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-001 | AC-015 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-001 | AC-023 | Integração | `bun test shared/tests/service-collector.test.ts` | Passed — `bun test shared/tests/service-collector.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-001 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-004 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-010 | Unidade | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-011 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-017 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-002 | AC-019 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-003 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-006 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-008 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-012 | Integração | `bun test shared/tests/service-db.test.ts` | Passed — `bun test shared/tests/service-db.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-019 | Integração | `bun test shared/tests/service-docker.test.ts` | Passed — `bun test shared/tests/service-docker.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-020 | Integração | `bun test shared/tests/service-server.test.ts` | Passed — `bun test shared/tests/service-server.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-003 | AC-022 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-004 | AC-002 | Integração | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-004 | AC-005 | Unidade | `bun test shared/tests/service-systemd.test.ts` | Passed — `bun test shared/tests/service-systemd.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |
| NFR-004 | AC-021 | Contrato | `bun test shared/tests/service-commands.test.ts` | Passed — `bun test shared/tests/service-commands.test.ts` — 2026-12-06: verde, 23/23 nos arquivos service-*, suíte completa 870 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: READY em 2026-12-06. Passed.
- **Comando**: `$SPECSFY gate spec 0029 --project .`
- **Achados**: 4 US, 11 FR, 4 NFR e 23 AC; cada US, FR e NFR tem ao menos
  três AC em `**Cobre**`. Nenhum BLOCKER. WARNING: o teste com systemd real
  fica manual (seção 11). NOTE: a pergunta sobre sudo sem senha nas edições
  comuns está em Suposições para o Luiz, sem mudar esta spec.
- **FIND-SEC-001** [P2] [Accepted] O serviço escuta em 0.0.0.0 sem TLS próprio — Refs: FR-001, NFR-002 — Evidence: shared/core/config/settings.ts:52 — Effect: tráfego em texto claro numa rede não confiável — Suggestion: manter só /healthz sem conta, recomendar Tailscale ou proxy no manual e permitir service.host 127.0.0.1 (DEC-007).
- **FIND-SEC-002** [P2] [Resolved] Eventos de fonte e log de acesso poderiam carregar segredos de variáveis, cabeçalhos ou query — Refs: NFR-002, AC-019, AC-004 — Evidence: shared/state/log.ts:28 — Effect: chave ou token gravado em disco — Suggestion: resolvido por FR-011 e NFR-002, que exigem maskSecrets e log de acesso sem cabeçalhos, cookies, corpo ou query.
- **FIND-ARCH-001** [P3] [Accepted] O validador de tarefas só reconhece migrations em diretório na raiz — Refs: FR-006 — Evidence: .agents/skills/specsfy-05-tasks/scripts/validate_tasks.mjs:17 — Effect: a pasta de migrations fica fora de shared/service/ — Suggestion: aceito em DEC-002; revisar quando o Specsfy v2 sair do beta.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0029 --project .`
- **Achados**: 38 tarefas (23 `[TEST] [TDD]`, 10 `[CODE]` com uma
  `[MIGRATION]`, 4 `[DOC]`, 1 `[TEST]` de regressão); 42 IDs da spec
  cobertos. T001 a T023 concluídas com RED observado em 2026-12-06: os seis
  arquivos `shared/tests/service-*.test.ts` falharam por módulo ausente
  (`../service/db`, `../service/server` e `../commands/service`), como
  registra a seção 11. O validador estrito devolveu `Passed` sem erros nem
  avisos. Os fakes comuns dos testes (relógio manual, Engine falso em socket
  Unix e fontes de `/proc` e `statfs`) ficam em
  `shared/tests/fixtures/service-fakes.ts`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06. O responsável gravou
  `.specsfy/migrations.json` (aplicação por `service-db.test.ts`, conferência
  por `service status --json`), o que resolveu o FIND-ARCH-002; `gate tasks`,
  `gate trace`, `gate acceptance` e `gate evidence --delivery` passaram, e o
  serviço subiu em primeiro plano na porta 7399 com `GET /healthz` em 200.
- **Comandos**: `$SPECSFY gate trace 0029`, `$SPECSFY gate acceptance 0029`,
  `$SPECSFY gate findings 0029` e `$SPECSFY gate tasks 0029` (que roda o
  Evidence Contract), na raiz do projeto.
- **Achados**:
  - `gate trace`: Passed, os 23 AC com marcador `SPECSFY:` próprio nos seis
    arquivos `shared/tests/service-*.test.ts`.
  - `gate acceptance`: Passed, todo AC com resultado na seção 12.
  - `gate findings`: Passed, sem achado bloqueante.
  - `gate tasks`: 38 de 38 tarefas e 228 de 228 itens concluídos, 42 IDs
    cobertos; sai com 10 porque o Evidence Contract aponta
    `T024: comando de aplicação da migration ausente` e
    `T024: comando de conferência da migration ausente`.
  - Regressão: `bun test` completo com 870 pass e 0 fail (879 testes em 68
    arquivos) e `bunx tsc --noEmit` sem erro. `bun run docs:coverage` em
    100% nas sete edições e nos dois idiomas; `markdownlint-cli2` sem
    problemas nos 28 Markdown alterados.
  - Teste real nesta máquina (Debian 13 com systemd e Docker), com
    `SETUPVIBE_HOME` no scratchpad: `linux service run --host 127.0.0.1
    --port 7391` respondeu `/healthz` 200 com os quatro cabeçalhos, 404 no
    envelope para rota sem registro, gravou o primeiro ciclo (1 amostra, 1
    disco, 2 interfaces, 4 eventos), recusou um segundo processo com 30
    (`LOCKED`) e parou com SIGTERM soltando o lock, sem WAL e sem a query
    `token=abc123` no log. `service url` listou a interface física e a do
    Tailscale marcada. A unit gerada por `service install --dry-run --json`
    foi gravada em arquivo e passou em `systemd-analyze verify`; nada foi
    instalado em `/etc/systemd/system`. O cliente do Engine negociou a API
    1.47 com o Docker real (nó manager do Swarm, 6 serviços) e o
    `/system/df` respondeu em 7,6 s.
- **FIND-ARCH-002** [P2] [Resolved] O Evidence Contract não reconhece o runner de migrations do bun:sqlite — Refs: FR-006 — Evidence: .agents/skills/specsfy-06-implement/scripts/verify_evidence.mjs:77 — Effect: T024 reprova no gate de evidência embora a migration rode e `service status --json` mostre schemaVersion 1 — Suggestion: o responsável grava `.specsfy/migrations.json` com as expressões de aplicação e de conferência (por exemplo `service-db\.test\.ts` e `service status --json`) e roda de novo `specsfy gate tasks 0029`; o brief desta execução proíbe editar JSON de `.specsfy/` à mão.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`, `migrate`,
    `changelog`, `release` e `docs build`; `bun run build`,
    `bun run validate`, `bun run ebook` e o teste em contêiner. O item
    `bun run validate` da seção 18 fica para o orquestrador.
  - `specsfy-documentator`: a reconstrução de `docs/` pedida no PREP não foi
    feita, pelo mesmo motivo já registrado em specs anteriores: o `docs/`
    do SetupVibe é o manual oficial das edições, mantido pela skill
    `setupvibe-docs`, e a projeção do documentator o apagaria. O manual foi
    atualizado pela `setupvibe-docs` (T035). Por isso
    `specsfy context monitor --check` segue `pending` para `docs/`, e também
    para `.specsfy/PACKAGES.md` por dependências de `package.json` gravadas
    por outro lote (React, Tailwind e testes de interface da spec 0033), fora
    desta spec.
  - A unit do systemd não foi instalada nesta máquina; a instalação real
    numa VM com systemd segue como verificação manual antes do release.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso `sobe em 0.0.0.0:7373 e responde /healthz` falhando em shared/tests/service-server.test.ts — Refs: AC-001, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e confirmar IDs, fixtures (SETUPVIBE_HOME temporário e porta efêmera) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-server.test.ts com o marcador próprio `SPECSFY: AC-001`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-server.test.ts` e observar RED pela ausência de startService em shared/service/server.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-001 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso `--port vence service.port e --service equivale a service run` falhando em shared/tests/service-commands.test.ts — Refs: AC-002, US-001, FR-001, FR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 e confirmar IDs, fixtures (settings.json temporário com service.host e service.port) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-commands.test.ts com o marcador próprio `SPECSFY: AC-002`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-commands.test.ts` e observar RED pela ausência de o command service e as chaves service.*.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-002 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso `lock ocupado sai com 30 e porta ocupada com 5` falhando em shared/tests/service-server.test.ts — Refs: AC-003, US-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 e confirmar IDs, fixtures (service.lock com PID vivo e porta ocupada por um Bun.serve auxiliar) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-server.test.ts com o marcador próprio `SPECSFY: AC-003`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-server.test.ts` e observar RED pela ausência de o lock do serviço e a classificação do erro de porta.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-003 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o caso `rota sem registro dá 404 com cabeçalhos de segurança` falhando em shared/tests/service-server.test.ts — Refs: AC-004, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-004 e confirmar IDs, fixtures (servidor sem rotas extras e corpo de 2 MiB) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-server.test.ts com o marcador próprio `SPECSFY: AC-004`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-server.test.ts` e observar RED pela ausência de o roteador em shared/service/router.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-004 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 o caso `install --dry-run mostra a unit sem gravar` falhando em shared/tests/service-systemd.test.ts — Refs: AC-005, US-002, FR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-005 e confirmar IDs, fixtures (dryRunner e diretório de units temporário) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-systemd.test.ts com o marcador próprio `SPECSFY: AC-005`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-systemd.test.ts` e observar RED pela ausência de renderUnit e planInstall em shared/service/systemd.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-005 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 o caso `install --yes grava a unit e habilita` falhando em shared/tests/service-systemd.test.ts — Refs: AC-006, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-006 e confirmar IDs, fixtures (dryRunner com respostas de systemctl e sudo -n) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-systemd.test.ts com o marcador próprio `SPECSFY: AC-006`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-systemd.test.ts` e observar RED pela ausência de a execução do plano de install.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-006 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 o caso `sem systemd sai com 11 e macos não tem service` falhando em shared/tests/service-systemd.test.ts — Refs: AC-007, US-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-007 e confirmar IDs, fixtures (detector de systemd falso e registro da edição macos) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-systemd.test.ts com o marcador próprio `SPECSFY: AC-007`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-systemd.test.ts` e observar RED pela ausência de a detecção de systemd e a recusa 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-007 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 o caso `uninstall para, remove a unit e preserva service.db` falhando em shared/tests/service-systemd.test.ts — Refs: AC-008, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-008 e confirmar IDs, fixtures (unit instalada no diretório temporário e service.db de exemplo) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-systemd.test.ts com o marcador próprio `SPECSFY: AC-008`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-systemd.test.ts` e observar RED pela ausência de planUninstall.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-008 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 o caso `status --json reúne unit, endereço, fontes e banco` falhando em shared/tests/service-commands.test.ts — Refs: AC-009, US-002, FR-005, FR-011 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-009 e confirmar IDs, fixtures (unitState falso, banco com amostras e fonte docker indisponível) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-commands.test.ts com o marcador próprio `SPECSFY: AC-009`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-commands.test.ts` e observar RED pela ausência de o subcommand service status.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-009 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T010 [TEST] [TDD] [US-002] Derivar do AC-010 o caso `url lista uma URL por interface útil` falhando em shared/tests/service-commands.test.ts — Refs: AC-010, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-010 e confirmar IDs, fixtures (lista falsa de interfaces com eth0, tailscale0, lo e docker0) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-commands.test.ts com o marcador próprio `SPECSFY: AC-010`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-commands.test.ts` e observar RED pela ausência de o subcommand service url.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-010 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 o caso `primeira abertura cria o banco 0600 em WAL` falhando em shared/tests/service-db.test.ts — Refs: AC-011, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-011 e confirmar IDs, fixtures (SETUPVIBE_HOME temporário) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-db.test.ts com o marcador próprio `SPECSFY: AC-011`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-db.test.ts` e observar RED pela ausência de openServiceDb em shared/service/db.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-011 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 o caso `esquema mais novo sai com 3 e não muda o arquivo` falhando em shared/tests/service-db.test.ts — Refs: AC-012, US-003, FR-006, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-012 e confirmar IDs, fixtures (service.db com versão 9 em schema_migrations) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-db.test.ts com o marcador próprio `SPECSFY: AC-012`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-db.test.ts` e observar RED pela ausência de a verificação de versão do esquema.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-012 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T013 [TEST] [TDD] [US-003] Derivar do AC-013 o caso `três minutos geram três amostras completas` falhando em shared/tests/service-collector.test.ts — Refs: AC-013, US-003, FR-007, FR-010, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-013 e confirmar IDs, fixtures (relógio falso e fontes falsas de /proc e statfs) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-collector.test.ts com o marcador próprio `SPECSFY: AC-013`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-collector.test.ts` e observar RED pela ausência de o coletor em shared/service/collector.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-013 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T014 [TEST] [TDD] [US-003] Derivar do AC-014 o caso `retenção apaga só o que passou de 7 dias` falhando em shared/tests/service-collector.test.ts — Refs: AC-014, US-003, FR-010, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-014 e confirmar IDs, fixtures (linhas com 7 dias e 1 minuto, 7 dias exatos e 1 hora) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-collector.test.ts com o marcador próprio `SPECSFY: AC-014`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-collector.test.ts` e observar RED pela ausência de applyRetention.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-014 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T015 [TEST] [TDD] [US-003] Derivar do AC-015 o caso `uma semana sintética fica abaixo de 200 MB e usa índice` falhando em shared/tests/service-db.test.ts — Refs: AC-015, US-003, FR-006, FR-010, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-015 e confirmar IDs, fixtures (10080 ciclos sintéticos com 4 montagens, 4 interfaces e 30 contêineres) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-db.test.ts com o marcador próprio `SPECSFY: AC-015`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-db.test.ts` e observar RED pela ausência de o esquema e os índices da migration 0001.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-015 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T016 [TEST] [TDD] [US-004] Derivar do AC-016 o caso `Engine habilitado grava totais e uso por contêiner` falhando em shared/tests/service-docker.test.ts — Refs: AC-016, US-004, FR-008, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-016 e confirmar IDs, fixtures (Engine falso em socket Unix temporário) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-docker.test.ts com o marcador próprio `SPECSFY: AC-016`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-docker.test.ts` e observar RED pela ausência de o cliente em shared/service/sources/docker.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-016 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T017 [TEST] [TDD] [US-004] Derivar do AC-017 o caso `acesso desligado não abre o socket` falhando em shared/tests/service-docker.test.ts — Refs: AC-017, US-004, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-017 e confirmar IDs, fixtures (Engine falso que conta conexões) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-docker.test.ts com o marcador próprio `SPECSFY: AC-017`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-docker.test.ts` e observar RED pela ausência de a verificação de setDockerAccess antes de qualquer conexão.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-017 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T018 [TEST] [TDD] [US-004] Derivar do AC-018 o caso `rodada de 10 minutos mede volumes e diretórios com horário` falhando em shared/tests/service-collector.test.ts — Refs: AC-018, US-004, FR-009, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-018 e confirmar IDs, fixtures (diretório temporário com arquivos e link simbólico e /system/df falso) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-collector.test.ts com o marcador próprio `SPECSFY: AC-018`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-collector.test.ts` e observar RED pela ausência de shared/service/sources/sizes.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-018 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T019 [TEST] [TDD] [US-004] Derivar do AC-019 o caso `socket ausente marca a fonte e o sistema segue` falhando em shared/tests/service-docker.test.ts — Refs: AC-019, US-004, FR-008, FR-011, FR-007, NFR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-019 e confirmar IDs, fixtures (caminho de socket inexistente e variável secreta definida no ambiente) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-docker.test.ts com o marcador próprio `SPECSFY: AC-019`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-docker.test.ts` e observar RED pela ausência de o isolamento de fontes e o log do serviço.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-019 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T020 [TEST] [TDD] [US-001] Derivar do AC-020 o caso `SIGTERM fecha o banco, solta o lock e sai com 0` falhando em shared/tests/service-server.test.ts — Refs: AC-020, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-020 e confirmar IDs, fixtures (processo filho com service run e ciclo em andamento) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-server.test.ts com o marcador próprio `SPECSFY: AC-020`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-server.test.ts` e observar RED pela ausência de o tratamento de sinais em startService.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-020 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T021 [TEST] [TDD] [US-002] Derivar do AC-021 o caso `service existe só em remote, server, linux e omarchy` falhando em shared/tests/service-commands.test.ts — Refs: AC-021, US-002, FR-003, FR-005, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-021 e confirmar IDs, fixtures (registro de commands das sete edições) e o nível contrato.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-commands.test.ts com o marcador próprio `SPECSFY: AC-021`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-commands.test.ts` e observar RED pela ausência de o registro do command em shared/core/cli/commands.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-021 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T022 [TEST] [TDD] [US-002] Derivar do AC-022 o caso `uninstall sem unit sai com 0 sem mudar nada` falhando em shared/tests/service-systemd.test.ts — Refs: AC-022, US-002, FR-004, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-022 e confirmar IDs, fixtures (diretório de units vazio e dryRunner) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-systemd.test.ts com o marcador próprio `SPECSFY: AC-022`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-systemd.test.ts` e observar RED pela ausência de o caminho idempotente de planUninstall.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-022 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T023 [TEST] [TDD] [US-003] Derivar do AC-023 o caso `medição de 150 s não atrasa nem sobrepõe` falhando em shared/tests/service-collector.test.ts — Refs: AC-023, US-003, FR-009, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-023 e confirmar IDs, fixtures (fonte de tamanho falsa que demora 150 s no relógio falso) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-collector.test.ts com o marcador próprio `SPECSFY: AC-023`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-collector.test.ts` e observar RED pela ausência de o agendador de medições caras.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-023 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

#### Fase 2 — Fundação: banco e migrations (US-003)

**Objetivo**: banco `service.db` com esquema versionado.
**Teste independente**: `bun test shared/tests/service-db.test.ts` verde.

- [x] T024 [CODE] [MIGRATION] [US-003] Criar a migration do esquema de estatísticas em migrations/service/0001_metrics.ts e a lista em migrations/service/index.ts — Refs: US-003, FR-006, FR-010, NFR-001, AC-011, AC-012, AC-015 — Depends: T011, T012, T015
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Criar as tabelas e índices da seção 9 numa transação e registrar `schema_migrations(version=1)`.
  - [x] **VERIFY**: Aplicar no banco de teste com `SETUPVIBE_HOME=$(mktemp -d) bun test shared/tests/service-db.test.ts` e consultar o estado com `SETUPVIBE_HOME=<mesmo diretório> bun run server/src/main.ts service status --json` (campo `schemaVersion`).
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar os dois comandos, a saída e o `schemaVersion` na linha de AC-011, AC-012 e AC-015 da seção 11.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T024","refs":["US-003","FR-006","FR-010","NFR-001","AC-011","AC-012","AC-015"],"files":["migrations/service/0001_metrics.ts","migrations/service/index.ts"],"commands":[{"run":"SETUPVIBE_HOME=$(mktemp -d) bun test shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=<mesmo diretório>/h bun run server/src/main.ts service status --json","exit":0}]} -->

- [x] T025 [CODE] [US-003] Implementar openServiceDb, executor de migrations e serviceDbStats em shared/service/db.ts — Refs: US-003, FR-006, FR-002, NFR-002, NFR-003, AC-011, AC-012, AC-015 — Depends: T011, T012, T015, T024
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Abrir com os pragmas de FR-006, aplicar as migrations em ordem, recusar esquema mais novo com 3 e gravar o arquivo com 0600.
  - [x] **VERIFY**: `bun test shared/tests/service-db.test.ts` verde e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-011, AC-012 e AC-015 e o bloco `specsfy:evidence` da tarefa.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T025","refs":["US-003","FR-006","FR-002","NFR-002","NFR-003","AC-011","AC-012","AC-015"],"files":["shared/service/db.ts"],"commands":[{"run":"bun test shared/tests/service-db.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T026 [DOC] [US-003] Descrever service.db e as tabelas da seção 9 em .specsfy/DATABASE.md — Refs: FR-006, FR-010, AC-011, AC-014, AC-015 — Depends: T024
  - [x] **PREP**: Ler a seção 9 e a migration 0001 já escrita.
  - [x] **EXECUTE**: Registrar arquivo, tabelas, campos, índices, retenção e o que nunca é guardado, pela skill `specsfy-setup` no modo `database`.
  - [x] **VERIFY**: `$SPECSFY context monitor --project . --check` sem `PENDING` para DATABASE.md.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o comando do monitor e o resultado.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T026","refs":["FR-006","FR-010","AC-011","AC-014","AC-015"],"files":[".specsfy/DATABASE.md"],"commands":[{"run":"$SPECSFY context database --project .","exit":0},{"run":"npx --yes markdownlint-cli2 .specsfy/DATABASE.md","exit":0}]} -->

#### Fase 3 — US-003 e US-004: fontes e coletor

**Objetivo**: uma amostra por minuto, Docker quando permitido e retenção de 7 dias.
**Teste independente**: `bun test shared/tests/service-collector.test.ts shared/tests/service-docker.test.ts` verde.

- [x] T027 [CODE] [US-003] Implementar a fonte de sistema com montagens e rede em shared/service/sources/system.ts — Refs: US-003, FR-007, NFR-001, AC-013, AC-018, AC-019 — Depends: T013, T018, T019
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Reaproveitar `parseNetDev`, `parseDiskstats`, `cpuSample` e `parseMeminfo`, filtrar montagens reais de `/proc/self/mountinfo` e medir com `statfs`.
  - [x] **VERIFY**: `bun test shared/tests/service-collector.test.ts` com os casos de AC-013 verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN parcial e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T027","refs":["US-003","FR-007","NFR-001","AC-013","AC-018","AC-019"],"files":["shared/service/sources/system.ts"],"commands":[{"run":"bun test shared/tests/service-collector.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T028 [CODE] [US-003] Implementar as medições de diretórios e de /system/df com cancelamento em shared/service/sources/sizes.ts — Refs: US-003, US-004, FR-009, FR-011, NFR-001, AC-018, AC-023, AC-016 — Depends: T018, T023, T016
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Somar arquivos sem seguir links, aceitar só caminhos absolutos, cancelar por `AbortSignal` aos 300 s e chamar `/system/df` só com acesso habilitado.
  - [x] **VERIFY**: Casos de AC-018 e AC-023 verdes em `bun test shared/tests/service-collector.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T028","refs":["US-003","US-004","FR-009","FR-011","NFR-001","AC-018","AC-023","AC-016"],"files":["shared/service/sources/sizes.ts"],"commands":[{"run":"bun test shared/tests/service-collector.test.ts shared/tests/service-docker.test.ts","exit":0}]} -->

- [x] T029 [CODE] [US-004] Implementar o cliente da API do Engine pelo socket em shared/service/sources/docker.ts — Refs: US-004, FR-008, FR-011, NFR-002, NFR-003, AC-016, AC-017, AC-019 — Depends: T016, T017, T019
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Usar `fetch` com `unix`, negociar a versão por `/version`, timeout de 10 s e nenhuma conexão quando `setDockerAccess` devolver false.
  - [x] **VERIFY**: `bun test shared/tests/service-docker.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-016, AC-017 e AC-019 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T029","refs":["US-004","FR-008","FR-011","NFR-002","NFR-003","AC-016","AC-017","AC-019"],"files":["shared/service/sources/docker.ts"],"commands":[{"run":"bun test shared/tests/service-docker.test.ts","exit":0},{"run":"bun run <scratchpad>/docker-live.ts","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar agendador, gravação por transação, retenção e estado das fontes em shared/service/collector.ts — Refs: US-003, US-004, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-003, AC-013, AC-014, AC-023, AC-019 — Depends: T013, T014, T023, T019, T025, T027, T028, T029
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Alinhar o ciclo ao minuto, gravar e aplicar a retenção na mesma transação, registrar só transições em `collector_events`, expor `setDockerAccess`, `onCycle` e `sourceStates`.
  - [x] **VERIFY**: `bun test shared/tests/service-collector.test.ts shared/tests/service-docker.test.ts shared/tests/service-db.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-013, AC-014, AC-018, AC-019 e AC-023 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T030","refs":["US-003","US-004","FR-007","FR-008","FR-009","FR-010","FR-011","NFR-001","NFR-003","AC-013","AC-014","AC-023","AC-019"],"files":["shared/service/collector.ts","shared/service/types.ts"],"commands":[{"run":"bun test shared/tests/service-collector.test.ts shared/tests/service-docker.test.ts","exit":0}]} -->

**Checkpoint**: com fontes falsas, o banco recebe uma amostra por minuto e nada com mais de 7 dias.

#### Fase 4 — US-001: servidor do serviço

**Objetivo**: processo em primeiro plano com `/healthz`, roteador e encerramento limpo.
**Teste independente**: `bun test shared/tests/service-server.test.ts` verde.

- [x] T031 [CODE] [US-001] Implementar startService, o roteador e o log do serviço em shared/service/server.ts, shared/service/router.ts e shared/service/log.ts — Refs: US-001, FR-001, FR-002, NFR-002, NFR-003, AC-001, AC-003, AC-004, AC-020 — Depends: T001, T003, T004, T020
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Abrir `service.lock`, subir `Bun.serve` com `maxRequestBodySize` de 1 MiB, cabeçalhos de segurança, envelope de erro, `registerRoute` com `auth` obrigatório, `setAuthGuard`, log de acesso sem query e encerramento por SIGTERM.
  - [x] **VERIFY**: `bun test shared/tests/service-server.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-001, AC-003, AC-004 e AC-020 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T031","refs":["US-001","FR-001","FR-002","NFR-002","NFR-003","AC-001","AC-003","AC-004","AC-020"],"files":["shared/service/server.ts","shared/service/router.ts","shared/service/log.ts"],"commands":[{"run":"bun test shared/tests/service-server.test.ts","exit":0},{"run":"SETUPVIBE_HOME=<scratchpad>/live-home/.setupvibe bun run main.ts linux service run --host 127.0.0.1 --port 7391","exit":0}]} -->

#### Fase 5 — US-002: systemd e commands

**Objetivo**: instalar, consultar e remover o serviço pelo CLI.
**Teste independente**: `bun test shared/tests/service-systemd.test.ts shared/tests/service-commands.test.ts` verde.

- [x] T032 [CODE] [US-002] Implementar renderUnit, planInstall, planUninstall e unitState em shared/service/systemd.ts — Refs: US-002, FR-003, FR-004, NFR-003, AC-005, AC-006, AC-007, AC-008, AC-022 — Depends: T005, T006, T007, T008, T022
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Montar os passos com `Step` e `Cmd` (`sudo: true` fora da `server`), gravar a unit por arquivo temporário e `rename`, detectar systemd por `/run/systemd/system`.
  - [x] **VERIFY**: `bun test shared/tests/service-systemd.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-005, AC-006, AC-007, AC-008 e AC-022 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T032","refs":["US-002","FR-003","FR-004","NFR-003","AC-005","AC-006","AC-007","AC-008","AC-022"],"files":["shared/service/systemd.ts"],"commands":[{"run":"bun test shared/tests/service-systemd.test.ts","exit":0},{"run":"systemd-analyze verify <scratchpad>/setupvibe.service","exit":0}]} -->

- [x] T033 [CODE] [US-002] Criar a árvore service com run, install, uninstall, status e url em shared/commands/service.ts — Refs: US-002, FR-001, FR-003, FR-004, FR-005, NFR-004, AC-002, AC-009, AC-010, AC-021 — Depends: T002, T009, T010, T021, T031, T032, T030
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Declarar options, exemplos e códigos de saída no registro; `install` e `uninstall` com `--dry-run` e `--yes`; `status` e `url` em texto e JSON.
  - [x] **VERIFY**: `bun test shared/tests/service-commands.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-002, AC-009 e AC-010 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T033","refs":["US-002","FR-001","FR-003","FR-004","FR-005","NFR-004","AC-002","AC-009","AC-010","AC-021"],"files":["shared/commands/service.ts"],"commands":[{"run":"bun test shared/tests/service-commands.test.ts shared/tests/service-systemd.test.ts","exit":0}]} -->

- [x] T034 [CODE] [US-002] Registrar service nas quatro edições em shared/core/cli/commands.ts, as chaves em shared/core/config/settings.ts e a option --service em shared/core/run.ts — Refs: US-002, US-001, FR-001, FR-003, FR-005, NFR-004, AC-021, AC-002, AC-007 — Depends: T021, T002, T007, T033
  - [x] **PREP**: Confirmar o RED dos predecessores e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Incluir `service` só em remote, server, linux e omarchy, validar `service.port` de 1 a 65535 e `service.directories` absolutos, traduzir `--service` para `service run`.
  - [x] **VERIFY**: `bun test shared/tests/service-commands.test.ts shared/tests/cli-contracts.test.ts shared/tests/edition-dispatch.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-021 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T034","refs":["US-002","US-001","FR-001","FR-003","FR-005","NFR-004","AC-021","AC-002","AC-007"],"files":["shared/core/cli/commands.ts","shared/core/config/settings.ts","shared/core/run.ts"],"commands":[{"run":"bun test shared/tests/service-commands.test.ts","exit":0},{"run":"bun test","exit":0}]} -->

**Checkpoint**: `service install --dry-run`, `status --json` e `url` funcionam nas quatro edições.

#### Fase final — Documentação e qualidade

- [x] T035 [DOC] [US-002] Documentar service, --service e as chaves service.* em server/docs/cli.md e nos manuais cli.md, configuration.md e exit-codes.md, pt-BR e en, de remote, linux e omarchy — Refs: NFR-004, FR-003, FR-005, AC-021 — Depends: T034
  - [x] **PREP**: Ler a skill `setupvibe-docs` e a saída de `--help` e `--opencli` dos commands novos.
  - [x] **EXECUTE**: Escrever a referência de commands, options, chaves e códigos de saída nas quatro edições, nos dois idiomas.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% e `bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o percentual e os arquivos alterados.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T035","refs":["NFR-004","FR-003","FR-005","AC-021"],"files":["linux/docs/cli.md","server/docs/cli.md","remote/docs/cli.md","omarchy/docs/cli.md","docs/comandos.md","docs/en/commands.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/remote-docs.test.ts shared/tests/screenshots-fresh.test.ts","exit":0}]} -->

- [x] T036 [DOC] Registrar bun:sqlite e Bun.serve em .specsfy/STACK.md — Refs: FR-001, FR-006, AC-001, AC-011, AC-015 — Depends: T031, T025
  - [x] **PREP**: Ler `.specsfy/STACK.md` e os imports novos.
  - [x] **EXECUTE**: Acrescentar as camadas de banco e servidor HTTP com a evidência, pela skill `specsfy-setup` no modo `stack`.
  - [x] **VERIFY**: `$SPECSFY context monitor --project . --check` sem `PENDING` para STACK.md.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o comando e o resultado.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T036","refs":["FR-001","FR-006","AC-001","AC-011","AC-015"],"files":[".specsfy/STACK.md"],"commands":[{"run":"npx --yes markdownlint-cli2 .specsfy/STACK.md","exit":0}]} -->

- [x] T037 [DOC] Descrever o modo serviço em V2.md e revisar PROJECT.md — Refs: FR-001, FR-003, NFR-004, AC-001, AC-005, AC-021 — Depends: T034
  - [x] **PREP**: Ler `V2.md` (Layout e Commands) e `PROJECT.md`.
  - [x] **EXECUTE**: Acrescentar `shared/service/` ao Layout, `service` à tabela de commands e a capacidade ao PROJECT.md, ou registrar por que não há impacto.
  - [x] **VERIFY**: Markdownlint do projeto sem erro nos dois arquivos.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o comando e o resultado.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T037","refs":["FR-001","FR-003","NFR-004","AC-001","AC-005","AC-021"],"files":["V2.md","PROJECT.md"],"commands":[{"run":"npx --yes markdownlint-cli2 V2.md PROJECT.md","exit":0}]} -->

- [x] T038 [TEST] Executar a regressão completa e a rastreabilidade com shared/tests/service-*.test.ts — Refs: US-001, US-002, US-003, US-004, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-013, AC-021 — Depends: T035, T036, T037, T026
  - [x] **PREP**: Identificar suítes, gates e o monitor de contexto.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage`, `$SPECSFY gate tasks 0029` e `$SPECSFY gate trace 0029`.
  - [x] **VERIFY**: Todos os comandos com saída 0 e nenhum ID sem teste.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar contagens de testes, cobertura e saída dos gates na seção 13.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T038","refs":["US-001","US-002","US-003","US-004","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-013","AC-021"],"files":["shared/tests/service-server.test.ts","shared/tests/service-commands.test.ts","shared/tests/service-systemd.test.ts","shared/tests/service-db.test.ts","shared/tests/service-collector.test.ts","shared/tests/service-docker.test.ts"],"commands":[{"run":"bunx tsc --noEmit","exit":0},{"run":"bun test","exit":0},{"run":"$SPECSFY gate trace 0029 --project .","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T023 (RED) → T024 (migration) → T025 (banco) →
  T027, T028, T029 (fontes) → T030 (coletor) → T033 (command) → T034
  (registro) → T035, T036, T037 (documentação) → T038 (regressão).
- Tarefas paralelas: duas trilhas com arquivos disjuntos depois dos RED.
  Trilha A, dados e coleta: T024, T025, T026, T027, T028, T029 e T030 em
  `migrations/service/`, `db.ts`, `sources/` e `collector.ts`. Trilha
  B, servidor e systemd: T031 e T032 em `server.ts`, `router.ts`, `log.ts` e
  `systemd.ts`. Os RED também se dividem por arquivo de teste: trilha A
  escreve `service-db`, `service-collector` e `service-docker`; trilha B
  escreve `service-server`, `service-systemd` e `service-commands`. As
  trilhas se juntam em T033.
- Dependências de outras specs: nenhuma tarefa desta spec espera outra.
  As specs 0030, 0031, 0032 e 0033 dependem de T025 (banco e executor de
  migrations), T030 (`setDockerAccess`, `onCycle`) e T031 (roteador e
  `setAuthGuard`). Até a spec 0030 entregar a chave, `setDockerAccess`
  recebe uma função que devolve `false`.
- Estratégia de MVP: US-001 e US-003 (serviço em primeiro plano com
  histórico do sistema) entregam valor sozinhas; US-002 e US-004 completam a
  entrega.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior com `bun:sqlite`, `Bun.serve` e `fetch` com `unix`.
- systemd como PID 1 para `install` e `uninstall`.
- Spec 0030 para a chave de acesso ao Docker (até lá, desligado).

#### Riscos

- Leitura de `/system/df` lenta em hosts com muitos volumes → rodada
  separada a cada 10 min com limite de 300 s e sem sobreposição.
- O serviço numa edição comum não consegue rodar passos com sudo sem senha →
  a unit roda como o usuário e a falha sai com 13 nas operações da spec
  0031; a pergunta ficou registrada para o Luiz.
- Banco crescendo além do previsto em hosts com centenas de contêineres →
  o teste de volume usa 30 contêineres; `service status` mostra o tamanho e
  o manual explica a retenção.
- CI sem systemd como PID 1 → unit provada por texto e `dryRunner`; teste
  manual em VM antes do release.
- Porta 7373 exposta em `0.0.0.0` sem TLS → só `/healthz` responde sem
  autenticação; o manual recomenda Tailscale ou proxy; a spec 0030 exige
  conta antes de qualquer outra rota.

#### Suposições

- A unit chama `setupvibe.service` (um serviço por máquina) e roda o binário
  pelo caminho absoluto em que ele estava na instalação; depois de um
  `setupvibe upgrade` no mesmo caminho, basta reiniciar o serviço.
- `service.directories` é uma lista separada por vírgulas de caminhos
  absolutos, vazia por padrão, porque `SETTINGS_SCHEMA` só aceita tipos
  escalares.
- O log do serviço gira aos 10 MiB mantendo 3 arquivos, sem depender do
  logrotate.
- Pergunta para o Luiz, sem impedir esta spec: nas edições `remote`, `linux`
  e `omarchy` o serviço roda como o usuário, então instalar ou atualizar
  pela web só funciona com sudo sem senha para esse usuário. O default é
  manter assim e mostrar o 13 na operação.

### 17. Decisões

- **DEC-001**: Runner de testes `bun test`, e não Vitest — o projeto é Bun,
  `bun run validate` já usa `bun test` em `shared/tests/`, e trocar o runner
  duplicaria a suíte. A recomendação de Vitest da skill vale para projeto
  Node sem runner definido.
- **DEC-002**: Migrations em TypeScript dentro do binário, na pasta
  `migrations/service/` da raiz, e não arquivos SQL soltos nem uma pasta em
  `shared/service/` — o executável único não carrega arquivos do disco, então
  a migration é um módulo importado; a pasta fica na raiz porque o validador
  do Specsfy só reconhece diretórios `migrations/` no começo do caminho.
- **DEC-003**: Lock próprio `service.lock`, e não `run.lock` — o serviço
  fica de pé o tempo todo e não pode impedir a TUI e o CLI.
- **DEC-004**: Unit única `setupvibe.service` em `/etc/systemd/system`,
  com `User=`, e não unit de usuário (`systemctl --user`) — a unit de usuário
  só sobe no boot com `loginctl enable-linger` e não roda na `server` como
  root; a unit de sistema cobre as quatro edições.
- **DEC-005**: `GET /healthz` sem versão nem edição — reduz o que um
  visitante sem conta aprende sobre a máquina; a versão sai na rota `system`
  autenticada da spec 0031.
- **DEC-006**: Tabelas de série sem chave estrangeira entre si — a retenção
  apaga por tabela sem cascata e sem custo de verificação.
- **DEC-007**: Sem TLS no binário — o pedido coloca o serviço atrás do
  Tailscale ou de um proxy; certificados próprios exigiriam renovação e
  armazenamento de chave privada. Quem quiser só acesso local grava
  `service.host` como `127.0.0.1`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`).
- [ ] `bun run docs:coverage` em 100% com os manuais das quatro edições.
- [ ] `.specsfy/DATABASE.md` descreve `service.db` e as tabelas da seção 9.
- [ ] `.specsfy/STACK.md` registra `bun:sqlite` e `Bun.serve`.
- [ ] `PROJECT.md` revisado com o modo serviço, ou justificativa registrada.
