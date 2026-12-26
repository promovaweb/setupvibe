# Especificação integrada: Proxmox VE: agendamento de backups, retenção, proteção e notas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0093 |
| Slug | 0093-proxmox-agendamento-backups |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0092 com os agendamentos de backup do cluster: um módulo de lógica novo, a operação de alteração no transporte, sete commands, três rotas de leitura, quatro tools do MCP, seção nova na web com mockup e Storybook, painel novo na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmp02 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Agendamentos e edição do backup na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0092 entregou backups, restauração e migração no SetupVibe 2, mas
todo backup ainda nasce de um pedido manual. Para a máquina ser copiada
toda noite, para escolher quantas cópias ficam guardadas, para proteger o
backup que não pode sumir ou para corrigir a nota de um backup, o operador
precisa abrir a interface do Proxmox. Também não há como ver, pelo
SetupVibe, quais máquinas ficaram fora de todo agendamento. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer"; a 0092 deixou o agendamento, a
retenção, a proteção e as notas para esta spec.

#### Resultado desejado

O operador vê os agendamentos de backup do cluster e as máquinas que cada
um cobre, cria um agendamento com horário, máquinas e retenção, altera,
liga, desliga e apaga, descobre as máquinas sem backup agendado e muda as
notas e a proteção de um backup existente, sempre com plano antes. Tudo
existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado.

#### Métricas de sucesso

- Um agendamento diário com retenção é criado sem abrir a interface do
  Proxmox.
- As máquinas sem backup agendado aparecem numa leitura só.
- Nenhum agendamento é apagado e nenhum backup é desprotegido sem o ID ou o
  volume digitado, em nenhuma superfície.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0092 em 26/12/2026:
  `shared/proxmox/transport.ts` faz `get`, `create` e `delete` (os
  métodos são `GET`, `POST` e `DELETE`; não há alteração);
  `shared/proxmox/actions.ts` tem a trava por conexão
  (`withConnectionLock`); `shared/proxmox/backups.ts` lê os backups, valida
  o armazenamento (`requireStorage`) e guarda os modos e as compressões
  aceitos; `shared/proxmox/resources.ts` lê nós, guests e armazenamentos; o
  catálogo de operações aceita a confirmação digitada condicional
  (`{ option, when }`).

#### Fontes e contexto consultados

- `specs/completed/0090-proxmox-base/spec.md`,
  `specs/completed/0091-proxmox-snapshots-clone-remocao/spec.md`,
  `specs/completed/0092-proxmox-backups-migracao/spec.md` e os relatórios
  dos lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/routes/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`,
  `shared/tui/proxmox-backups.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): agendamentos em `GET|POST
  /cluster/backup` e `GET|PUT|DELETE /cluster/backup/{id}`, com os campos
  `id`, `schedule` (evento de calendário, como `mon..fri 02:00`),
  `enabled`, `storage`, `vmid`, `all`, `exclude`, `pool`, `node`,
  `mode`, `compress`, `prune-backups` (como `keep-daily=7,keep-weekly=4`),
  `notes-template`, `comment` e, na leitura, `next-run`; o `PUT` aceita
  `delete` com os campos a limpar. Essas escritas respondem na hora, sem
  UPID. Máquinas fora de todo agendamento em
  `GET /cluster/backup-info/not-backed-up`. Notas e proteção de um volume
  em `PUT /nodes/{node}/storage/{storage}/content/{volume}` (`notes` e
  `protected`).
- `pvesh get|create|set|delete <caminho>` usa os mesmos caminhos no próprio
  nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: agendamento, retenção do agendamento, proteção e notas ficam
  nesta spec; armazenamento, redes, console e cluster vão para as seguintes
  (DEC-001).
- Confirmação: apagar agendamento e desproteger backup pedem o ID ou o
  volume digitado, e `--yes` não o substitui (DEC-002).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Agendamentos de backup do cluster: listar, ver, criar, alterar, ligar,
  desligar e apagar, com a retenção de cada um.
- Máquinas sem backup agendado.
- Notas e proteção de um backup existente.
- A operação de alteração no transporte (API e local).
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Rodar um agendamento agora, fora do horário.
- Limpeza manual pela retenção de um armazenamento e a retenção padrão do
  armazenamento.
- Verificação e sincronização no Proxmox Backup Server.
- Avisos por e-mail e notificações do agendamento.
- Restauração de arquivos avulsos de dentro de um backup.
- Console, armazenamento, redes, cluster, usuários e firewall do Proxmox.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e cada ação desta spec existe nas três superfícies e na CLI.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e resultado.
- PR-004: ação que apaga dado, ou que abre caminho para ele ser apagado
  sozinho, pede a confirmação digitada.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Saber o que está agendado e o que ficou de fora (P1)

Como operador, quero ver os agendamentos de backup, as máquinas que cada um
cobre e as máquinas sem agendamento, para descobrir o que não está sendo
copiado antes de precisar.

**Por que P1**: máquina fora do agendamento só é notada quando o backup faz
falta.
**Teste independente**: `backup job list --json` trazer os agendamentos e
`backup uncovered --json` trazer as máquinas descobertas.
**Requisitos**: FR-001, FR-002

#### US-002 — Agendar e manter o backup automático (P1)

Como operador, quero criar um agendamento com horário, máquinas e retenção,
alterar, ligar, desligar e apagar, para que o backup aconteça sem eu
lembrar.

**Por que P1**: backup manual depende da memória de quem opera.
**Teste independente**: `backup job create --schedule 'mon..fri 02:00'
--storage pbs --vmid 100 --dry-run` mostrar o plano e `backup job remove
<id> --yes` recusar sem `--confirm`.
**Requisitos**: FR-003, FR-004, FR-005, NFR-001, NFR-002

#### US-003 — Proteger e anotar um backup (P2)

Como operador, quero mudar a nota e a proteção de um backup existente, para
marcar a cópia que não pode ser apagada pela retenção.

**Por que P2**: é um ajuste sobre backups que já existem.
**Teste independente**: `backup update <volume> --protected true --yes`
enviar a alteração e `--protected false --yes` recusar sem `--confirm`.
**Requisitos**: FR-006, NFR-001, NFR-002

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as quatro tools novas aparecem no MCP e a seção
Agendamentos aparece na web e na aba Proxmox da TUI.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Lista dos agendamentos de backup

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Agendamentos do cluster

  Scenario: dois agendamentos
    Given os agendamentos "backup-1a2b3c4d-5e6f" (ligado) e "backup-9f8e7d6c-5b4a" (desligado) no cluster
    When o operador roda "proxmox backup job list --json"
    Then a saída traz, por agendamento, id, horário, se está ligado, armazenamento, seleção de máquinas, nó, modo, compressão, retenção, comentário e a próxima execução
    And a única requisição foi GET /cluster/backup
```

#### AC-002 — Lista vazia e agendamento desligado

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Estados da lista

  Scenario: nenhum agendamento
    Given o cluster sem agendamento de backup
    When o operador roda "proxmox backup job list"
    Then a saída diz que não há agendamento e o command termina com 0

  Scenario: agendamento desligado
    Given um agendamento com enabled igual a 0
    When o operador roda "proxmox backup job list"
    Then a linha dele aparece como desligado e sem próxima execução
```

#### AC-003 — Detalhe do agendamento com as máquinas cobertas

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Detalhe do agendamento

  Scenario: seleção por lista
    Given o agendamento "backup-1a2b3c4d-5e6f" com vmid "100,101"
    When o operador roda "proxmox backup job show backup-1a2b3c4d-5e6f --json"
    Then a saída traz os campos do agendamento e as máquinas 100 e 101 com nome, tipo e nó
    And as requisições foram GET /cluster/backup/backup-1a2b3c4d-5e6f e a leitura dos guests

  Scenario: todas menos as excluídas
    Given um agendamento com all igual a 1 e exclude "105"
    When o operador pede o detalhe
    Then as máquinas cobertas são todas as do cluster menos a 105

  Scenario: agendamento que não existe
    When o operador roda "proxmox backup job show backup-nao-existe"
    Then o command falha dizendo que o agendamento não existe
```

#### AC-004 — Máquinas sem backup agendado

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Máquinas fora de todo agendamento

  Scenario: duas máquinas descobertas
    Given GET /cluster/backup-info/not-backed-up devolve as máquinas 102 e 200
    When o operador roda "proxmox backup uncovered --json"
    Then a saída traz vmid, nome e tipo das duas

  Scenario: tudo coberto
    Given a mesma leitura devolve uma lista vazia
    When o operador roda "proxmox backup uncovered"
    Then a saída diz que toda máquina está em algum agendamento e o command termina com 0
```

#### AC-005 — Criar agendamento com plano

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-005
Feature: Criar agendamento

  Scenario: plano
    When o operador roda "proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,101 --dry-run"
    Then o plano mostra o horário, o armazenamento, as máquinas 100 e 101 com nome, o modo "snapshot", a compressão "zstd" e que a retenção será a do armazenamento
    And nenhuma requisição de escrita é feita

  Scenario: execução
    When o operador roda o mesmo command com "--yes" no lugar de "--dry-run"
    Then o command envia POST /cluster/backup com id, schedule, storage, vmid, mode, compress e enabled igual a 1
    And o id enviado tem o formato "backup-" seguido de oito e de quatro dígitos hexadecimais
    And o resultado devolve o id do agendamento criado
```

#### AC-006 — Seleção das máquinas do agendamento

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-006
Feature: Quem entra no agendamento

  Scenario Outline: três formas de escolher
    When o operador roda "proxmox backup job create --schedule 'sat 03:00' --storage pbs <seleção> --yes"
    Then o corpo da requisição traz <enviado>

    Examples:
      | seleção               | enviado                     |
      | --vmid 100            | vmid igual a "100"          |
      | --all                 | all igual a 1               |
      | --all --exclude 105   | all igual a 1 e exclude 105 |
      | --pool producao       | pool igual a "producao"     |

  Scenario: nó, notas, comentário e agendamento criado desligado
    When o operador acrescenta "--node pve1 --notes-template '{{guestname}}' --comment 'noturno' --disabled"
    Then o corpo traz node, notes-template, comment e enabled igual a 0
```

#### AC-007 — Validação ao criar agendamento

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-007
Feature: Entrada inválida ao criar agendamento

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox backup job create <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opções                                                     | motivo                                                  |
      | --storage pbs --vmid 100                                   | falta o horário em --schedule                           |
      | --schedule 'sat 03:00' --vmid 100                          | falta o armazenamento em --storage                      |
      | --schedule 'sat 03:00' --storage pbs                       | escolha as máquinas com --vmid, --all ou --pool         |
      | --schedule 'sat 03:00' --storage pbs --vmid 100 --all      | use só uma forma de escolher as máquinas                |
      | --schedule 'sat 03:00' --storage pbs --vmid 100 --exclude 5 | --exclude só vale com --all                             |
      | --schedule 'sat 03:00' --storage pbs --vmid 999            | o guest 999 não existe                                  |
      | --schedule 'sat 03:00' --storage ssd --vmid 100            | o armazenamento "ssd" não aceita backups                |
      | --schedule 'sat 03:00' --storage pbs --vmid 100 --mode x   | o modo é snapshot, suspend ou stop                      |
      | --schedule 'sat 03:00' --storage pbs --vmid 100 --node pve9 | o nó "pve9" não existe no cluster                       |
```

#### AC-008 — Retenção do agendamento

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Quantos backups o agendamento guarda

  Scenario: regras de retenção
    When o operador roda "proxmox backup job create --schedule 'daily' --storage pbs --all --keep-daily 7 --keep-weekly 4 --yes"
    Then o corpo traz prune-backups igual a "keep-daily=7,keep-weekly=4"
    And o plano avisa que os backups além dessas regras são apagados a cada execução, menos os protegidos

  Scenario: guardar todos
    When o operador usa "--keep-all"
    Then o corpo traz prune-backups igual a "keep-all=1"

  Scenario Outline: retenção inválida
    When o operador usa <opção>
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opção                      | motivo                                           |
      | --keep-daily -1            | a retenção é um número inteiro a partir de 0     |
      | --keep-daily sete          | a retenção é um número inteiro a partir de 0     |
      | --keep-all --keep-last 3   | --keep-all não combina com as outras regras      |
```

#### AC-009 — Alterar agendamento

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-009
Feature: Alterar agendamento

  Scenario: plano com o antes e o depois
    Given o agendamento "backup-1a2b3c4d-5e6f" com horário "mon..fri 02:00" e vmid "100,101"
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'daily' --dry-run"
    Then o plano mostra o horário atual e o novo, e nenhuma requisição de escrita é feita

  Scenario: execução manda só o que mudou
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'daily' --yes"
    Then o command envia PUT /cluster/backup/backup-1a2b3c4d-5e6f com schedule igual a "daily" e nenhum outro campo de configuração

  Scenario: trocar a forma de escolher as máquinas
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --all --exclude 105 --yes"
    Then o corpo traz all igual a 1, exclude 105 e delete igual a "vmid"
```

#### AC-010 — Ligar e desligar agendamento

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-010
Feature: Ligar e desligar

  Scenario: desligar
    Given um agendamento ligado
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --disable --yes"
    Then o command envia PUT com enabled igual a 0
    And o plano avisa que as máquinas dele ficam sem backup automático enquanto estiver desligado

  Scenario: ligar
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes"
    Then o command envia PUT com enabled igual a 1

  Scenario: já está no estado pedido
    Given um agendamento desligado
    When o operador roda o update com "--disable --yes"
    Then nenhuma requisição de escrita é feita e a saída diz que ele já está desligado
```

#### AC-011 — Limpar opções e validação ao alterar

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-011
Feature: Limpar e validar na alteração

  Scenario: limpar retenção e comentário
    When o operador roda "proxmox backup job update backup-1a2b3c4d-5e6f --clear retention,comment --yes"
    Then o corpo traz delete igual a "prune-backups,comment"

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox backup job update <id> <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | id                     | opções               | motivo                                                    |
      | backup-nao-existe      | --schedule daily     | o agendamento não existe                                  |
      | backup-1a2b3c4d-5e6f   |                      | nada a alterar                                            |
      | backup-1a2b3c4d-5e6f   | --enable --disable   | use --enable ou --disable, não os dois                    |
      | backup-1a2b3c4d-5e6f   | --clear horario      | --clear aceita retention, comment, notes-template e node  |
      | backup-1a2b3c4d-5e6f   | --storage ssd        | o armazenamento "ssd" não aceita backups                  |
```

#### AC-012 — Apagar agendamento com o ID digitado

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-012
Feature: Apagar agendamento

  Scenario: plano
    When o operador roda "proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run"
    Then o plano mostra o horário, as máquinas que ficam sem backup automático e que os backups já feitos são mantidos

  Scenario: sem o ID digitado
    When o operador roda "proxmox backup job remove backup-1a2b3c4d-5e6f --yes"
    Then o command falha pedindo "--confirm backup-1a2b3c4d-5e6f" e nenhuma requisição de escrita é feita

  Scenario: com o ID digitado
    When o operador roda "proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f"
    Then o command envia DELETE /cluster/backup/backup-1a2b3c4d-5e6f e confirma que o agendamento saiu da lista
```

#### AC-013 — Notas de um backup existente

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-013
Feature: Notas do backup

  Scenario: plano
    Given o backup "local:backup/vzdump-qemu-100-2026_12_20-02_00_00.vma.zst" com a nota "semanal"
    When o operador roda "proxmox backup update <volume> --notes 'antes da troca de disco' --dry-run"
    Then o plano mostra a nota atual e a nova, sem requisição de escrita

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then o command envia PUT /nodes/pve1/storage/local/content/<volume> com notes igual a "antes da troca de disco"
    And o resultado devolve o backup com a nota nova
```

#### AC-014 — Proteger e desproteger um backup

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-014
Feature: Proteção do backup

  Scenario: proteger
    Given um backup sem proteção
    When o operador roda "proxmox backup update <volume> --protected true --yes"
    Then o command envia PUT com protected igual a 1

  Scenario: desproteger sem o volume digitado
    Given um backup protegido
    When o operador roda "proxmox backup update <volume> --protected false --yes"
    Then o command falha pedindo "--confirm <volume>" e nenhuma requisição de escrita é feita

  Scenario: desproteger com o volume digitado
    When o operador roda "proxmox backup update <volume> --protected false --confirm <volume>"
    Then o command envia PUT com protected igual a 0
    And o plano avisa que o backup passa a poder ser apagado, inclusive pela retenção de um agendamento
```

#### AC-015 — Validação ao alterar um backup

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-015
Feature: Entrada inválida ao alterar backup

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox backup update <volume> <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | volume                          | opções              | motivo                                   |
      | local:backup/nao-existe.vma.zst | --notes x           | o backup não existe                      |
      | <volume existente>              |                     | informe --notes ou --protected           |
      | <volume existente>              | --protected talvez  | --protected aceita true ou false         |

  Scenario: já está no estado pedido
    Given um backup protegido
    When o operador roda o update com "--protected true --yes"
    Then nenhuma requisição de escrita é feita e a saída diz que ele já está protegido
```

#### AC-016 — Alteração pelo transporte da API e pelo transporte local

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-016
Feature: Transporte com alteração

  Scenario: pela API
    Given uma conexão por API com token
    When o módulo chama update em "/cluster/backup/backup-1a2b3c4d-5e6f" com schedule "daily"
    Then a requisição é PUT em /api2/json/cluster/backup/backup-1a2b3c4d-5e6f, com o corpo em formulário e o cabeçalho do token

  Scenario: no próprio nó
    Given uma conexão local
    When o módulo chama o mesmo update
    Then o processo executado é "pvesh set /cluster/backup/backup-1a2b3c4d-5e6f --schedule daily --output-format json"

  Scenario: erro do servidor
    When o Proxmox responde 500 com "invalid calendar event"
    Then o erro chega com a mensagem do Proxmox inteira
```

#### AC-017 — Rotas de leitura dos agendamentos

**Cobre**: US-004, FR-007, FR-002

```gherkin
@US-004 @FR-007 @FR-002 @AC-017
Feature: Leitura pela API do serviço

  Scenario: lista
    When o cliente chama GET /api/v1/proxmox/casa/backup-jobs com sessão
    Then a resposta é 200 com os agendamentos no mesmo formato de "proxmox backup job list --json"

  Scenario: detalhe
    When o cliente chama GET /api/v1/proxmox/casa/backup-jobs/backup-1a2b3c4d-5e6f
    Then a resposta é 200 com o agendamento e as máquinas cobertas

  Scenario: máquinas sem backup agendado
    When o cliente chama GET /api/v1/proxmox/casa/backup-jobs/uncovered
    Then a resposta é 200 com as máquinas fora de todo agendamento

  Scenario: OpenAPI
    When o cliente lê o documento OpenAPI
    Then as três rotas estão descritas
```

#### AC-018 — Operações novas pela API

**Cobre**: US-004, FR-007, NFR-001

```gherkin
@US-004 @FR-007 @NFR-001 @AC-018
Feature: Escrita pela rota de operações

  Scenario Outline: commands aceitos
    When o cliente envia POST /api/v1/operations com o command <command>
    Then a operação é aceita e roda o command registrado

    Examples:
      | command                    |
      | proxmox backup job create  |
      | proxmox backup job update  |
      | proxmox backup job remove  |
      | proxmox backup update      |

  Scenario: apagar agendamento sem o ID digitado
    When o cliente envia "proxmox backup job remove" sem confirm
    Then a resposta é 400 pedindo a confirmação digitada e nada é executado

  Scenario: desproteger backup sem o volume digitado
    When o cliente envia "proxmox backup update" com protected false e sem confirm
    Then a resposta é 400 pedindo a confirmação digitada e nada é executado

  Scenario: proteger não pede o volume digitado
    When o cliente envia "proxmox backup update" com protected true e sem confirm
    Then a operação é aceita
```

#### AC-019 — Erros das rotas dos agendamentos

**Cobre**: US-004, FR-007, NFR-002

```gherkin
@US-004 @FR-007 @NFR-002 @AC-019
Feature: Erros da API

  Scenario Outline: respostas de erro
    When o cliente chama <rota> <condição>
    Then a resposta é <status> com o código <código>

    Examples:
      | rota                                              | condição                    | status | código            |
      | GET /api/v1/proxmox/casa/backup-jobs              | sem sessão                  | 401    | session_required  |
      | GET /api/v1/proxmox/sumiu/backup-jobs             | conexão que não existe      | 404    | connection_not_found |
      | GET /api/v1/proxmox/casa/backup-jobs/nao-existe   | agendamento que não existe  | 404    | not_found         |
      | GET /api/v1/proxmox/casa/backup-jobs              | servidor fora do ar         | 502    | unreachable         |
```

#### AC-020 — Tools novas no MCP

**Cobre**: US-004, FR-008, FR-002, NFR-003

```gherkin
@US-004 @FR-008 @FR-002 @NFR-003 @AC-020
Feature: Tools do MCP

  Scenario: registro
    When um cliente lista as tools por stdio e por HTTP
    Then aparecem "proxmox_backup_jobs", "proxmox_backup_job_action", "proxmox_backup_update" e "proxmox_backup_uncovered"

  Scenario: leitura
    When o cliente chama "proxmox_backup_jobs" sem id
    Then recebe a lista dos agendamentos
    When chama com o id de um agendamento
    Then recebe o detalhe com as máquinas cobertas

  Scenario: máquinas sem backup
    When o cliente chama "proxmox_backup_uncovered"
    Then recebe as máquinas fora de todo agendamento
```

#### AC-021 — Plano por padrão e confirmação no MCP

**Cobre**: US-004, FR-008, NFR-001

```gherkin
@US-004 @FR-008 @NFR-001 @AC-021
Feature: Escrita pelo MCP

  Scenario: dry_run verdadeiro por padrão
    When o cliente chama "proxmox_backup_job_action" com action "create" e sem dry_run
    Then recebe o plano e nenhuma requisição de escrita é feita

  Scenario: criar de verdade
    When o cliente chama com dry_run falso
    Then o agendamento é criado e o id volta na resposta

  Scenario: apagar sem confirm_name
    When o cliente chama com action "remove", dry_run falso e sem confirm_name
    Then a tool recusa pedindo o ID do agendamento em confirm_name

  Scenario: desproteger sem confirm_name
    When o cliente chama "proxmox_backup_update" com protected falso, dry_run falso e sem confirm_name
    Then a tool recusa pedindo o volume em confirm_name
```

#### AC-022 — Paridade dos commands novos

**Cobre**: US-004, FR-008, NFR-003

```gherkin
@US-004 @FR-008 @NFR-003 @AC-022
Feature: Paridade

  Scenario: quatro edições e quatro superfícies
    When o teste de paridade lê o registro
    Then "proxmox backup job list", "job show", "job create", "job update", "job remove", "proxmox backup update" e "proxmox backup uncovered" aparecem na CLI, na TUI, na web e no MCP das edições remote, omarchy, linux e server

  Scenario: edição sem Proxmox
    When o teste lê uma edição sem o módulo Proxmox
    Then nenhuma das tools novas é registrada
```

#### AC-023 — Seção Agendamentos na web

**Cobre**: US-004, FR-009, FR-001, NFR-003

```gherkin
@US-004 @FR-009 @FR-001 @NFR-003 @AC-023
Feature: Agendamentos na página Proxmox

  Scenario: tabela
    Given dois agendamentos na conexão
    When a página /proxmox carrega
    Then a seção Agendamentos mostra um DataGrid em largura total com as colunas ID, horário, máquinas, armazenamento, retenção, próxima execução e ligado

  Scenario: detalhe pelo link da linha
    When o operador ativa a linha de um agendamento com o mouse ou com Enter
    Then o painel de detalhe abre na mesma tela com as máquinas cobertas

  Scenario: vazio
    Given nenhuma conexão com agendamento
    Then a seção mostra o estado vazio com a ação Novo agendamento

  Scenario: erro
    Given a leitura falha
    Then a seção mostra o erro com a causa e a ação de tentar de novo
```

#### AC-024 — Criar e editar agendamento na web

**Cobre**: US-004, FR-009, FR-003, FR-004

```gherkin
@US-004 @FR-009 @FR-003 @FR-004 @AC-024
Feature: Formulário do agendamento

  Scenario: criar
    When o operador abre Novo agendamento, escolhe horário, armazenamento e duas máquinas e confirma o plano
    Then a operação enviada é "proxmox backup job create" com os mesmos campos
    And a lista mostra o agendamento novo

  Scenario: campos obrigatórios
    When o operador tenta avançar sem horário ou sem máquina escolhida
    Then o formulário aponta o campo que falta e não envia nada

  Scenario: editar
    When o operador abre Editar num agendamento e muda o horário
    Then o formulário abre com os valores atuais
    And a operação enviada é "proxmox backup job update" só com o horário novo
```

#### AC-025 — Ligar, desligar, apagar e máquinas sem backup na web

**Cobre**: US-004, FR-009, FR-005, FR-002, NFR-001

```gherkin
@US-004 @FR-009 @FR-005 @FR-002 @NFR-001 @AC-025
Feature: Ações do agendamento e cobertura

  Scenario: ligar e desligar pelo toggle
    When o operador aciona o toggle de um agendamento ligado
    Then a operação enviada é "proxmox backup job update" com disable
    And o toggle volta ao estado anterior se a operação falhar

  Scenario: apagar pede o ID digitado
    When o operador abre Apagar num agendamento
    Then o botão de apagar fica desabilitado até o ID digitado conferir
    And o diálogo diz que os backups já feitos são mantidos

  Scenario: máquinas sem backup agendado
    Given duas máquinas fora de todo agendamento
    Then a seção mostra o aviso com as duas e a ação Novo agendamento já com elas escolhidas

  Scenario: tudo coberto
    Given nenhuma máquina descoberta
    Then o aviso não aparece
```

#### AC-026 — Notas e proteção do backup na web

**Cobre**: US-004, FR-009, FR-006, NFR-001

```gherkin
@US-004 @FR-009 @FR-006 @NFR-001 @AC-026
Feature: Editar um backup

  Scenario: notas
    When o operador abre Editar no painel de detalhe de um backup, muda a nota e confirma
    Then a operação enviada é "proxmox backup update" com a nota nova

  Scenario: proteger
    When o operador liga o toggle Protegido de um backup sem proteção e confirma
    Then a operação enviada traz protected true, sem pedir o volume digitado

  Scenario: desproteger pede o volume digitado
    When o operador desliga o toggle Protegido de um backup protegido
    Then o botão de confirmar fica desabilitado até o volume digitado conferir
    And o diálogo avisa que o backup passa a poder ser apagado pela retenção
```

#### AC-027 — Painel de agendamentos na TUI

**Cobre**: US-004, FR-010, FR-001

```gherkin
@US-004 @FR-010 @FR-001 @AC-027
Feature: Agendamentos na aba Proxmox

  Scenario: abrir o painel
    Given a aba Proxmox com uma conexão que tem dois agendamentos
    When o operador aperta a tecla dos agendamentos
    Then o painel lista id, horário, máquinas, retenção, próxima execução e o estado com símbolo, cor e palavra
    And a barra de teclas mostra as ações do painel, "?" e "q"

  Scenario: máquinas sem backup
    Given duas máquinas fora de todo agendamento
    Then o painel mostra a faixa com as duas

  Scenario: vazio e erro
    Then o painel mostra o estado vazio com o próximo passo, e o erro com a causa

  Scenario Outline: tamanhos de referência
    When a tela é desenhada em <tamanho>
    Then o quadro confere com a referência versionada

    Examples:
      | tamanho |
      | 80x24   |
      | 120x40  |
      | 200x60  |
```

#### AC-028 — Criar, alterar, ligar e apagar agendamento na TUI

**Cobre**: US-004, FR-010, FR-003, FR-004, FR-005, NFR-001

```gherkin
@US-004 @FR-010 @FR-003 @FR-004 @FR-005 @NFR-001 @AC-028
Feature: Ações do painel de agendamentos

  Scenario: criar
    When o operador abre o formulário, preenche horário, armazenamento e máquinas e confirma o plano
    Then o command executado é "proxmox backup job create" e o painel mostra o progresso e o resultado

  Scenario: alterar
    When o operador edita o agendamento selecionado e muda o horário
    Then o command executado é "proxmox backup job update" só com o horário

  Scenario: ligar e desligar
    When o operador aciona a tecla de ligar e desligar
    Then o command executado é "proxmox backup job update" com enable ou disable

  Scenario: apagar pede o ID digitado
    When o operador pede para apagar
    Then o diálogo só libera a execução depois do ID digitado e mostra as máquinas que ficam sem backup automático
```

#### AC-029 — Notas e proteção do backup na TUI

**Cobre**: US-004, FR-010, FR-006, NFR-001

```gherkin
@US-004 @FR-010 @FR-006 @NFR-001 @AC-029
Feature: Editar um backup pela TUI

  Scenario: notas
    Given o painel de backups com um backup selecionado
    When o operador abre a edição e muda a nota
    Then o command executado é "proxmox backup update" com a nota nova

  Scenario: proteger
    When o operador liga a proteção de um backup sem proteção
    Then o command executado traz protected true depois da confirmação simples

  Scenario: desproteger pede o volume digitado
    When o operador desliga a proteção de um backup protegido
    Then o diálogo só libera a execução depois do volume digitado
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox backup job list` deve listar os agendamentos de backup do cluster, com id, horário, ligado, armazenamento, seleção de máquinas, nó, modo, compressão, retenção, comentário e próxima execução. `proxmox backup job show <id>` deve trazer o agendamento e as máquinas que ele cobre, com nome, tipo e nó. Os dois aceitam `--connection` e `--json`.
- **FR-002**: `proxmox backup uncovered` deve listar as máquinas que não estão em nenhum agendamento, com vmid, nome e tipo.
- **FR-003**: `proxmox backup job create` deve criar o agendamento com `--schedule`, `--storage` e uma forma de escolher as máquinas (`--vmid`, `--all` com `--exclude` opcional, ou `--pool`), e aceitar `--node`, `--mode` (padrão `snapshot`), `--compress` (padrão `zstd`), `--keep-last|hourly|daily|weekly|monthly|yearly <n>` ou `--keep-all`, `--notes-template`, `--comment` e `--disabled`. Mostra o plano, pede confirmação (`--yes` dispensa) e devolve o id criado.
- **FR-004**: `proxmox backup job update <id>` deve alterar o agendamento enviando só o que mudou, com as mesmas opções da criação, `--enable`, `--disable` e `--clear retention,comment,notes-template,node`. O plano mostra o antes e o depois.
- **FR-005**: `proxmox backup job remove <id>` deve apagar o agendamento, com `--confirm <id>`. O plano mostra as máquinas que ficam sem backup automático e diz que os backups já feitos são mantidos.
- **FR-006**: `proxmox backup update <volume>` deve alterar as notas (`--notes`) e a proteção (`--protected true|false`) de um backup existente. Desproteger exige `--confirm <volume>`. O transporte ganha a operação de alteração: `PUT` pela API e `pvesh set` no próprio nó.
- **FR-007**: A API do serviço deve expor `GET /api/v1/proxmox/:connection/backup-jobs`, `GET /api/v1/proxmox/:connection/backup-jobs/:id` e `GET /api/v1/proxmox/:connection/backup-jobs/uncovered`, e aceitar os quatro commands de escrita em `POST /api/v1/operations`, descritos no OpenAPI.
- **FR-008**: O MCP deve registrar `proxmox_backup_jobs`, `proxmox_backup_job_action`, `proxmox_backup_update` e `proxmox_backup_uncovered`, por stdio e HTTP, nas quatro edições com Proxmox. As tools de escrita vêm com `dry_run` verdadeiro e pedem `confirm_name` para apagar um agendamento e para desproteger um backup.
- **FR-009**: A web deve mostrar a seção Agendamentos na página Proxmox, com criar, editar, ligar e desligar por toggle, apagar e o aviso das máquinas sem backup agendado, e a edição de notas e proteção no detalhe de um backup, cada ação com plano e resultado.
- **FR-010**: A aba Proxmox da TUI deve mostrar o painel de agendamentos, com criar, alterar, ligar, desligar e apagar, e a edição de notas e proteção no painel de backups, com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: apagar um agendamento e desproteger um backup exigem a confirmação digitada do ID ou do volume em toda superfície; `--yes` não a substitui.
- **NFR-002**: erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; o horário recusado pelo Proxmox chega com a mensagem dele inteira.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Horário que o Proxmox não entende: o SetupVibe só confere se veio
  preenchido; a recusa do Proxmox chega com a mensagem inteira.
- Agendamento por pool: o detalhe mostra o nome do pool e as máquinas dele
  lidas do cluster; pool que não existe mais aparece sem máquinas.
- Agendamento sem retenção própria: o plano e o detalhe dizem que vale a
  retenção do armazenamento.
- Diminuir a retenção apaga backups na próxima execução: o plano da
  alteração avisa.
- Armazenamento do tipo Proxmox Backup Server não usa `--compress`: a opção
  fica fora do corpo, com o motivo no plano.
- Servidor sem cluster: os agendamentos existem do mesmo jeito, no único nó.
- Token sem `Sys.Audit` (ler agendamentos), `Sys.Modify` (criar, alterar e
  apagar) ou `Datastore.Allocate` (proteção do backup): a ação falha com a
  permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0092 é a base: transporte com
leitura, criação e exclusão, conexões, leitura de guests e de
armazenamentos, backups, plano e trava por conexão.

#### Arquitetura e módulos

- `shared/proxmox/transport.ts`: operação `update` (`PUT` pela API e
  `pvesh set` local).
- `shared/proxmox/backup-jobs.ts`: leitura, detalhe com as máquinas
  cobertas, máquinas sem agendamento, criação, alteração e remoção, usando
  `withConnectionLock`.
- `shared/proxmox/backups.ts`: alteração de notas e proteção.
- `shared/commands/proxmox.ts`: os sete commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

`shared/service/api/routes/proxmox.ts` ganha as três leituras; as escritas
seguem pela rota de operações.

#### Views e experiência

Web: `JobList`, `JobForm`, `JobRemoveDialog`, `JobSection` e
`BackupEditDialog` em `web/src/modules/proxmox/`, ligados em `ProxmoxPage`
e `BackupSection`. TUI: painel de agendamentos em
`shared/tui/proxmox-jobs.ts` e edição do backup em
`shared/tui/proxmox-backups.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: os agendamentos rodam no próprio Proxmox, e as
escritas desta spec respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/{transport,backup-jobs,backups}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-jobs,proxmox-backups}.ts
shared/tests/proxmox-{backup-jobs,backup-update,jobs-api,jobs-mcp}.test.ts
shared/tests/tui-proxmox-jobs.test.ts
web/src/modules/proxmox/{JobList,JobForm,JobRemoveDialog,JobSection,BackupEditDialog}.tsx
web/tests/modules/proxmox-jobs.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Agendamentos e backups vivem no Proxmox e são lidos a
cada chamada.

#### Estados e transições

Agendamento: ligado ou desligado. Backup: protegido ou não.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: seção Agendamentos na página Proxmox, edição de notas e proteção no
detalhe de um backup, e os mesmos dados e ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento, backups e agendamentos |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com os backups dele e a edição de cada um |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

`/proxmox` → seção Agendamentos → Novo agendamento, Editar ou Apagar. O
aviso das máquinas sem backup agendado leva ao formulário já com elas
escolhidas. `/proxmox` → seção Backups → detalhe do backup → Editar.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: cabeçalho da seção Agendamentos — **Rótulo**: Novo agendamento —
  **Destino**: formulário do agendamento.
- **Menu**: painel de detalhe do backup — **Rótulo**: Editar — **Destino**:
  diálogo de notas e proteção.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Agendamento: horário (com exemplos prontos de todo dia, dias úteis e
semanal), armazenamento, máquinas (lista com seleção múltipla, todas com
exceções, ou pool), nó, modo, compressão, retenção (guardar todos ou
quantidades por última, dia, semana, mês e ano), modelo de notas,
comentário e ligado. Apagar agendamento: campo para digitar o ID, com o
botão liberado só quando o texto confere. Editar backup: nota e toggle
Protegido; ao desligar a proteção, campo para digitar o volume.

#### Composição e disposição

Em `/proxmox` a seção Agendamentos fica abaixo dos Backups: o aviso das
máquinas sem backup agendado no topo, quando houver, e a tabela com ID,
horário, máquinas, armazenamento, retenção, próxima execução e o toggle de
ligado. O botão Novo agendamento fica no cabeçalho da seção. Em 390 px a
tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (DataGrid, diálogo de plano das
operações, formulário, toggle, estado vazio) e os do módulo Proxmox das
specs 0091 e 0092. Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem agendamento), erro do servidor, agendamento
desligado (sem próxima execução), toggle em andamento e operação que
falhou (o toggle volta). Ações com nome acessível, foco visível e diálogo
com foco preso.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Agendamentos — Tarefa: T036
- **consultar**: a linha do agendamento é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T040
- **criar**: formulário de criação do agendamento — Tarefa: T037
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T038
- **apagar**: ação de exclusão do agendamento, independente, com o ID digitado — Tarefa: T039

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-007 e FR-008.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0092: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-023, AC-027 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-004, AC-017, AC-020, AC-025 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-005, AC-006, AC-007, AC-008, AC-024, AC-028 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-009, AC-010, AC-011, AC-024, AC-028 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-012, AC-025, AC-028 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-013, AC-014, AC-015, AC-016, AC-026, AC-029 | Unidade | `shared/tests/proxmox-backup-update.test.ts` | Passed: `bun test shared/tests/proxmox-backup-update.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-017, AC-018, AC-019 | Integração | `shared/tests/proxmox-jobs-api.test.ts` | Passed: `bun test shared/tests/proxmox-jobs-api.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-020, AC-021, AC-022 | Integração | `shared/tests/proxmox-jobs-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-jobs-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-009 | AC-023, AC-024, AC-025, AC-026 | Componente | `web/tests/modules/proxmox-jobs.test.tsx` | Passed: `bun test web/tests/modules/proxmox-jobs.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| FR-010 | AC-027, AC-028, AC-029 | Componente | `shared/tests/tui-proxmox-jobs.test.ts` | Passed: `bun test shared/tests/tui-proxmox-jobs.test.ts` com 71 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-012, AC-014, AC-018, AC-021, AC-025, AC-026, AC-028, AC-029 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-007, AC-011, AC-015, AC-019 | Unidade | `shared/tests/proxmox-backup-jobs.test.ts` | Passed: `bun test shared/tests/proxmox-backup-jobs.test.ts` com 54 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-020, AC-022, AC-023 | Integração | `shared/tests/proxmox-jobs-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-jobs-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2695 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts shared/tests/proxmox-jobs-api.test.ts shared/tests/proxmox-jobs-mcp.test.ts web/tests/modules/proxmox-jobs.test.tsx shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: 4 histórias, 29 cenários, 10 requisitos funcionais e 3 não funcionais conferidos pelo `gate spec` em 26/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico sem tabela nova, 43 tarefas com TDD por cenário, código, documentação e regressão conferidos pelo `gate tasks` em 26/12/2026.

#### Gate do Ato III — Entrega

Passed: 43 tarefas concluídas; `bun run validate` com 2695 passando, 8 ignorados e 0 falhas em 258 arquivos; cobertura de linhas em 95,26% e de funções em 90,49%; `docs:coverage` em 100%; 390 capturas sem mudança; revisão visual da web em 1440, 1024 e 390 px nos temas day e night e da TUI por quadros em texto nos quatro tamanhos de referência, registrada nos relatórios dos lotes 3 e 4, em 26/12/2026. Nenhum command rodou contra um servidor Proxmox real; o toggle com falha e o cancelado foram conferidos só por teste.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (lista dos agendamentos de backup) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (lista vazia e agendamento desligado) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (detalhe do agendamento com as máquinas cobertas) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (máquinas sem backup agendado) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar agendamento com plano) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (seleção das máquinas do agendamento) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (validação ao criar agendamento) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (retenção do agendamento) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (alterar agendamento) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (ligar e desligar agendamento) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (limpar opções e validação ao alterar) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (apagar agendamento com o id digitado) em `shared/tests/proxmox-backup-jobs.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (notas de um backup existente) em `shared/tests/proxmox-backup-update.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (proteger e desproteger um backup) em `shared/tests/proxmox-backup-update.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (validação ao alterar um backup) em `shared/tests/proxmox-backup-update.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (alteração pelo transporte da api e pelo transporte local) em `shared/tests/proxmox-backup-update.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (rotas de leitura dos agendamentos) em `shared/tests/proxmox-jobs-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-007, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (operações novas pela api) em `shared/tests/proxmox-jobs-api.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-004] Escrever o teste RED de AC-019 (erros das rotas dos agendamentos) em `shared/tests/proxmox-jobs-api.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-004, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-004] Escrever o teste RED de AC-020 (tools novas no mcp) em `shared/tests/proxmox-jobs-mcp.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-004, FR-008, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-004] Escrever o teste RED de AC-021 (plano por padrão e confirmação no mcp) em `shared/tests/proxmox-jobs-mcp.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-004, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-004] Escrever o teste RED de AC-022 (paridade dos commands novos) em `shared/tests/proxmox-jobs-mcp.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-004, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-004] Escrever o teste RED de AC-023 (seção agendamentos na web) em `web/tests/modules/proxmox-jobs.test.tsx`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-004, FR-009, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-004] Escrever o teste RED de AC-024 (criar e editar agendamento na web) em `web/tests/modules/proxmox-jobs.test.tsx`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-004, FR-009, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-004] Escrever o teste RED de AC-025 (ligar, desligar, apagar e máquinas sem backup na web) em `web/tests/modules/proxmox-jobs.test.tsx`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-004, FR-009, FR-005, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-004] Escrever o teste RED de AC-026 (notas e proteção do backup na web) em `web/tests/modules/proxmox-jobs.test.tsx`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-004, FR-009, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-004] Escrever o teste RED de AC-027 (painel de agendamentos na tui) em `shared/tests/tui-proxmox-jobs.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-004, FR-010, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-jobs.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-004] Escrever o teste RED de AC-028 (criar, alterar, ligar e apagar agendamento na tui) em `shared/tests/tui-proxmox-jobs.test.ts`, com o marcador `SPECSFY: AC-028` — Refs: AC-028, US-004, FR-010, FR-003, FR-004, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-jobs.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-004] Escrever o teste RED de AC-029 (notas e proteção do backup na tui) em `shared/tests/tui-proxmox-jobs.test.ts`, com o marcador `SPECSFY: AC-029` — Refs: AC-029, US-004, FR-010, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-jobs.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T030 [CODE] [US-001] Implementar a leitura dos agendamentos, o detalhe com as máquinas cobertas (lista, todas menos as excluídas e pool) e as máquinas sem backup agendado em `shared/proxmox/backup-jobs.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-017, AC-020, AC-023, AC-025, AC-027, US-001, FR-001, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-002","AC-003","AC-004","AC-017","AC-020","AC-023","AC-025","AC-027","US-001","FR-001","FR-002"],"files":["shared/proxmox/backup-jobs.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-002] Implementar a criação, a alteração (só o que mudou, troca da seleção, limpar opções, ligar e desligar) e a remoção do agendamento, com validação, retenção, plano e id gerado, em `shared/proxmox/backup-jobs.ts` — Refs: AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-018, AC-019, AC-021, AC-024, AC-025, AC-026, AC-028, AC-029, US-002, FR-003, FR-004, FR-005, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-018","AC-019","AC-021","AC-024","AC-025","AC-026","AC-028","AC-029","US-002","FR-003","FR-004","FR-005","NFR-001","NFR-002"],"files":["shared/proxmox/backup-jobs.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Acrescentar a operação de alteração ao transporte (`PUT` pela API e `pvesh set` local) em `shared/proxmox/transport.ts` e a alteração de notas e proteção de um backup em `shared/proxmox/backups.ts` — Refs: AC-007, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-018, AC-019, AC-021, AC-025, AC-026, AC-028, AC-029, US-003, FR-006, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-007","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-018","AC-019","AC-021","AC-025","AC-026","AC-028","AC-029","US-003","FR-006","NFR-001","NFR-002"],"files":["shared/proxmox/transport.ts","shared/proxmox/backups.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-002] Registrar os commands `proxmox backup job list|show|create|update|remove`, `proxmox backup update` e `proxmox backup uncovered` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run`, `--yes` e `--confirm` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-020, AC-021, AC-023, AC-024, AC-025, AC-026, AC-027, AC-028, AC-029, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backup-jobs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-020","AC-021","AC-023","AC-024","AC-025","AC-026","AC-027","AC-028","AC-029","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-004] Implementar as três rotas de leitura dos agendamentos em `shared/service/api/routes/proxmox.ts`, descrevê-las em `shared/service/api/openapi.ts` e aceitar os quatro commands de escrita em `shared/service/api/operations/catalog.ts`, com a confirmação digitada ao apagar agendamento e ao desproteger backup — Refs: AC-007, AC-011, AC-012, AC-014, AC-015, AC-017, AC-018, AC-019, AC-021, AC-025, AC-026, AC-028, AC-029, US-004, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-007","AC-011","AC-012","AC-014","AC-015","AC-017","AC-018","AC-019","AC-021","AC-025","AC-026","AC-028","AC-029","US-004","FR-007","NFR-001","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts","shared/service/api/operations/catalog.ts"],"commands":[{"run":"bun test shared/tests/proxmox-jobs-api.test.ts shared/tests/proxmox-jobs-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-004] Registrar as quatro tools novas em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão e `confirm_name` ao apagar agendamento e ao desproteger backup — Refs: AC-012, AC-014, AC-018, AC-020, AC-021, AC-022, AC-023, AC-025, AC-026, AC-028, AC-029, US-004, FR-008, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-jobs-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-012","AC-014","AC-018","AC-020","AC-021","AC-022","AC-023","AC-025","AC-026","AC-028","AC-029","US-004","FR-008","NFR-001","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-jobs-api.test.ts shared/tests/proxmox-jobs-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T036 [CODE] [US-004] Implementar a listagem dos agendamentos com DataGrid em largura total e a coluna ID em `web/src/modules/proxmox/JobList.tsx`, com story, e os dados em `mockup/data/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-023, AC-024, AC-025, AC-026, AC-027, US-004, FR-009, FR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-001","AC-002","AC-003","AC-023","AC-024","AC-025","AC-026","AC-027","US-004","FR-009","FR-001"],"files":["web/src/modules/proxmox/JobList.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-jobs.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T037 [CODE] [US-004] Implementar o formulário de criação do agendamento (horário, armazenamento, máquinas, modo, compressão, retenção, notas e comentário) em `web/src/modules/proxmox/JobForm.tsx`, com story — Refs: AC-005, AC-006, AC-007, AC-008, AC-023, AC-024, AC-025, AC-026, AC-028, US-004, FR-009, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-005","AC-006","AC-007","AC-008","AC-023","AC-024","AC-025","AC-026","AC-028","US-004","FR-009","FR-003"],"files":["web/src/modules/proxmox/JobForm.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-jobs.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T038 [CODE] [US-004] Implementar a ação de edição do agendamento, que abre o `JobForm` com os valores atuais e libera o botão de atualizar quando algo mudou, o toggle de ligar e desligar na linha e a edição de notas e proteção do backup em `web/src/modules/proxmox/BackupEditDialog.tsx`, com story — Refs: AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-018, AC-021, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-004, FR-009, FR-004, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-018","AC-021","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-004","FR-009","FR-004","FR-006","NFR-001"],"files":["web/src/modules/proxmox/BackupEditDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-jobs.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T039 [CODE] [US-004] Implementar a ação de exclusão do agendamento, com o ID digitado e as máquinas que perdem o backup automático, em `web/src/modules/proxmox/JobRemoveDialog.tsx`, com story — Refs: AC-012, AC-014, AC-018, AC-021, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-004, FR-009, FR-005, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-012","AC-014","AC-018","AC-021","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-004","FR-009","FR-005","NFR-001"],"files":["web/src/modules/proxmox/JobRemoveDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-jobs.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T040 [CODE] [US-004] Ligar a seção Agendamentos em `web/src/modules/proxmox/JobSection.tsx` e em `web/src/modules/proxmox/ProxmoxPage.tsx`, com o link da linha abrindo o painel de detalhe do agendamento, o aviso das máquinas fora de todo agendamento, a entrada da edição de notas e proteção no detalhe do backup em `web/src/modules/proxmox/BackupSection.tsx`, as leituras em `web/src/lib/api.ts` e os textos em `web/src/i18n/web-messages.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-017, AC-020, AC-023, AC-024, AC-025, AC-026, AC-027, US-004, FR-009, FR-001, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-jobs.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-001","AC-002","AC-003","AC-004","AC-017","AC-020","AC-023","AC-024","AC-025","AC-026","AC-027","US-004","FR-009","FR-001","FR-002"],"files":["web/src/modules/proxmox/JobSection.tsx","web/src/modules/proxmox/ProxmoxPage.tsx","web/src/modules/proxmox/BackupSection.tsx","web/src/lib/api.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-jobs.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T041 [CODE] [US-004] Implementar o painel de agendamentos e as ações criar, alterar, ligar, desligar e apagar em `shared/tui/proxmox-jobs.ts`, a edição de notas e proteção em `shared/tui/proxmox-backups.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-012, AC-014, AC-018, AC-021, AC-025, AC-026, AC-027, AC-028, AC-029, US-004, FR-010, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-jobs.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-012","AC-014","AC-018","AC-021","AC-025","AC-026","AC-027","AC-028","AC-029","US-004","FR-010","NFR-001"],"files":["shared/tui/proxmox-jobs.ts","shared/tui/proxmox-backups.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-jobs.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T042 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, US-004, FR-007, FR-008 — Depends: T030, T031, T032, T033, T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T042","refs":["AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","US-004","FR-007","FR-008"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T043 [TEST] [US-004] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-jobs-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-020, AC-022, AC-023, US-004, NFR-003 — Depends: T042
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T016 e T030 a T033.
2. Lote 2 (API e MCP): T017 a T022, T034 e T035.
3. Lote 3 (web, mockup e Storybook): T023 a T026 e T036 a T040.
4. Lote 4 (TUI): T027 a T029 e T041.
5. Lote 5 (manuais): T042.

T043 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090, 0091 e 0092 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.106`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Apagar o agendamento errado ou desproteger o backup errado → plano com o
  que fica sem cobertura e confirmação digitada do ID ou do volume em toda
  superfície, sem atalho por `--yes`.
- Retenção menor apagar backups na execução seguinte → o plano da criação e
  da alteração diz o que a regra guarda e que o resto é apagado, menos os
  protegidos.
- Horário escrito errado → exemplos prontos na web e na TUI, e a recusa do
  Proxmox chega inteira.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem os privilégios `Sys.Audit`, `Sys.Modify`,
  `Datastore.Audit` e `Datastore.Allocate` para o que for usar. A lista
  vem da documentação da API e não foi conferida num servidor.

### 17. Decisões

- **DEC-001**: esta spec cobre agendamento, retenção do agendamento,
  proteção e notas; rodar agora, limpeza manual, armazenamento, redes,
  console e cluster vão para as seguintes — o conjunto inteiro passaria de
  sessenta tarefas.
- **DEC-002**: confirmação digitada ao apagar agendamento e ao desproteger
  backup, sem atalho por `--yes` — o primeiro deixa máquinas sem cópia em
  silêncio e o segundo abre o backup para a retenção apagar.
- **DEC-003**: sem tabela nova — agendamentos são lidos do Proxmox a cada
  chamada.
- **DEC-004**: o SetupVibe gera o id do agendamento no formato do Proxmox e
  o envia na criação — a resposta do Proxmox não devolve o id.
- **DEC-005**: o horário é passado como veio, sem validador próprio de
  eventos de calendário — a gramática do Proxmox é extensa e a recusa dele
  é clara.
- **DEC-006**: ligar e desligar são opções de `job update`, sem commands
  próprios — menos nomes para o mesmo efeito.
- **DEC-007**: a spec 0092 recusava mexer na proteção (DEC-005 de lá); esta
  passa a permitir, com a confirmação digitada para desproteger.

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
| 2026-12-26 | 9 | Estimativa inicial: amplia o módulo do Proxmox em cinco superfícies, sem tabela nova. |
