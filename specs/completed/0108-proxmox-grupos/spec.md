# Especificação integrada: Proxmox VE: pools de recursos, etiquetas e ações em grupo

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0108 |
| Slug | 0108-proxmox-grupos |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0107 com pools de recursos, etiquetas e ações em grupo: um módulo de lógica novo, uns vinte commands, cinco rotas de leitura, as operações de escrita com andamento por guest, duas tools no MCP, uma seção nova e a seleção múltipla na lista de guests da web com mockup e Storybook, uma tela e a seleção múltipla na TUI, e manuais de quatro edições em dois idiomas. Desligar um grupo ou um nó inteiro derruba várias máquinas de uma vez. Sem tabela nova. |
| ClickUp Task | 17tr6jhmr0d |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Grupos e seleção múltipla na página do Proxmox da web, ações de nó inteiro na página do nó, e a tela de grupos na aba Proxmox da TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0107 operam o Proxmox uma máquina por vez. Quem tem
dezenas de máquinas organiza por pool de recursos e por etiqueta, e
precisa agir sobre o conjunto: ligar todas as máquinas de um cliente,
desligar as de teste no fim do dia, esvaziar um nó antes de uma
manutenção. Hoje o SetupVibe mostra as etiquetas, mas não as muda, não
conhece os pools e só age em uma máquina de cada vez. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api
quando local" e "tudo que for possivel fazer", e em 26/12/2026 mandou
seguir o programa até o fim.

#### Resultado desejado

O operador organiza as máquinas em pools e com etiquetas, e liga, desliga,
reinicia, suspende ou migra um grupo inteiro vendo antes cada máquina que
a ação alcança, pela CLI, pela API, pelo MCP, pela web e pela TUI.

#### Métricas de sucesso

- Todas as máquinas de uma etiqueta ligam com um command ou uma ação de
  tela, com o resultado por máquina.
- Um nó é esvaziado para outro com uma ação, e o plano diz antes quais
  máquinas não podem ir.
- Nenhuma superfície desliga um grupo sem a quantidade digitada, e um
  agente pelo MCP só liga.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0107 em 27/12/2026:
  `shared/proxmox/resources.ts` lê os guests com as etiquetas e
  `cluster.ts` lê as opções do datacenter; `actions.ts` e `lifecycle.ts`
  agem sobre um guest e acompanham a tarefa; `migrate.ts` migra um guest
  com as conferências de disco local. Não há leitura de pools, escrita de
  etiquetas, seleção de grupo nem ação sobre mais de um guest.
- A spec 0106 deixou a página do nó e a tela do nó, onde entram as ações
  de nó inteiro.

#### Fontes e contexto consultados

- `specs/completed/0091-*` (ciclo de vida e migração),
  `0103-proxmox-cluster/` e `0106-proxmox-no/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET` e `POST /pools`, `GET`, `PUT` e
  `DELETE /pools/{poolid}` (com `vms`, `storage`, `delete` e
  `allow-move`); `GET /cluster/resources`; `PUT
  /nodes/{node}/{qemu|lxc}/{vmid}/config` com `tags`; `GET
  /cluster/options` (`tag-style`, `user-tag-access`,
  `registered-tags`); `POST /nodes/{node}/startall`, `stopall`,
  `suspendall` e `migrateall`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: pools, etiquetas dos guests, ações em grupo de energia e as
  ações de nó inteiro. Mudar as regras de etiqueta do datacenter,
  snapshot e backup em grupo, e permissões por pool ficam fora (DEC-001).
- Como a ação em grupo executa: o SetupVibe envia uma requisição por
  guest, com limite de simultâneos, e acompanha cada tarefa; as ações de
  nó inteiro usam as rotas próprias do Proxmox (DEC-003).
- Agente: o MCP lê tudo, cuida de pool (sem remover) e de etiquetas, e
  liga um grupo, com plano por padrão; não desliga em grupo nem age sobre
  um nó inteiro (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Pools de recursos: listar, detalhar, criar, editar o comentário, pôr e
  tirar membros, e remover um pool vazio.
- Etiquetas: listar as em uso, ver os guests de uma, pôr e tirar, e ler as
  regras do datacenter.
- Ações em grupo sobre uma seleção: ligar, desligar, parar, reiniciar e
  suspender.
- Ações de nó inteiro: ligar todos, desligar todos e migrar todos.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Mudar as regras de etiqueta do datacenter (cores, etiquetas
  registradas, quem pode usar).
- Snapshot, backup, clonagem e remoção em grupo.
- Migrar uma seleção qualquer (só o nó inteiro).
- Permissões por pool: as ACLs em `/pool/<nome>` seguem com a spec 0101.
- Pools aninhados das versões novas do Proxmox, além de ler o nome
  inteiro.
- Agendar uma ação em grupo.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção são
  desligar, parar, reiniciar e suspender em grupo, remover pool e as ações
  de nó inteiro, que o MCP não tem.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado. Numa ação em grupo o progresso e o resultado são por guest.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. Esta spec não tem segredo novo.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver como as máquinas estão organizadas (P1)

Como operador, quero ver os pools com os membros, as etiquetas em uso e
quais máquinas um critério alcança, para saber sobre o que vou agir.

**Por que P1**: sem a seleção certa, a ação em grupo é perigosa.
**Teste independente**: `bulk plan start --tag web` listar cada guest da
etiqueta.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Organizar e agir sobre um grupo (P1)

Como operador, quero criar pools, pôr etiquetas e ligar, desligar ou
migrar um grupo inteiro, vendo antes cada máquina e sem derrubar várias
por engano.

**Por que P1**: é a ação que a spec entrega.
**Teste independente**: `bulk shutdown` recusar sem a quantidade digitada,
e `bulk start` devolver o resultado por guest.
**Requisitos**: FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero os grupos na API, no MCP, na web e na TUI, para
operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_groups` e
`proxmox_groups_action` aparecem no MCP, a seção Grupos na web e a tela na
TUI.
**Requisitos**: FR-006, FR-007, FR-008, FR-009, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar os pools de recursos e os membros

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Pools de recursos

  Scenario: lista
    When o operador roda "proxmox pool list --json"
    Then a saída traz cada pool com o nome, o comentário e a quantidade de máquinas, de contêineres e de armazenamentos

  Scenario: detalhe
    When o operador roda "proxmox pool show producao --json"
    Then a saída traz os membros: cada guest com o VMID, o nome, o tipo, o nó e o estado, e cada armazenamento com o nome e o nó

  Scenario: uso somado
    Then o detalhe traz a soma de processador, memória e disco dos guests do pool

  Scenario: sem pool
    Then a lista vazia diz que não há pool
```

#### AC-002 — Listar as etiquetas em uso

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Etiquetas

  Scenario: lista
    When o operador roda "proxmox tag list --json"
    Then a saída traz cada etiqueta em uso com a quantidade de guests e a cor, quando o datacenter define uma

  Scenario: guests de uma etiqueta
    When o operador roda "proxmox tag show web --json"
    Then a saída traz os guests com essa etiqueta

  Scenario: regras do datacenter
    Then a saída de "proxmox tag list" traz as etiquetas registradas, o modo de quem pode usar etiqueta livre e a ordem de exibição

  Scenario: etiquetas na lista de guests
    When o operador roda "proxmox guests --tag web"
    Then só os guests com a etiqueta aparecem
```

#### AC-003 — Resolver a seleção de um grupo

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Seleção

  Scenario Outline: por critério
    When o operador roda "proxmox bulk plan start <critério>"
    Then o plano lista cada guest que o critério alcança, com o VMID, o nome, o tipo, o nó e o estado atual

    Examples:
      | critério              |
      | --tag web             |
      | --pool producao       |
      | --node pve1           |
      | --vmid 100 --vmid 101 |

  Scenario: critérios combinados
    When o operador passa "--tag web --node pve1"
    Then só entram os guests que atendem aos dois

  Scenario: modelos ficam fora
    Then um guest que é modelo nunca entra numa ação em grupo, e o plano diz quantos ficaram fora

  Scenario: tipo
    When o operador passa "--type lxc"
    Then só os contêineres entram
```

#### AC-004 — Leitura que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                | motivo                              |
      | proxmox pool show nada                 | o pool não existe, com os que existem |
      | proxmox tag show nada                  | nenhum guest usa a etiqueta         |
      | proxmox bulk plan start                | falta o critério                    |
      | proxmox bulk plan start --tag nada     | nenhum guest atende ao critério     |
      | proxmox bulk plan dançar --tag web     | a ação não existe                   |
      | proxmox bulk plan start --vmid abc     | o VMID é inválido                   |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: guests escondidos pelo token
    Then o plano avisa que o token pode não ver todos os guests
```

#### AC-005 — Criar, editar e remover um pool

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Pools

  Scenario: plano
    When o operador roda "proxmox pool create producao --comment 'Clientes' --dry-run"
    Then o plano mostra o nome e o comentário, e nada é enviado

  Scenario: criar
    When o operador confirma com "--yes"
    Then a requisição é POST /pools com poolid "producao" e comment "Clientes"

  Scenario: editar o comentário
    When o operador roda "proxmox pool set producao --comment 'Clientes pagantes' --yes"
    Then a requisição é PUT /pools/producao com o comentário novo

  Scenario: remover um pool vazio
    When o operador roda "proxmox pool remove producao --confirm-name producao"
    Then a requisição é DELETE /pools/producao

  Scenario: remover um pool com membros
    Then o command recusa com a lista dos membros, e diz para tirá-los antes
```

#### AC-006 — Pôr e tirar membros de um pool

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Membros

  Scenario: pôr guests
    When o operador roda "proxmox pool add producao --vmid 100 --vmid 101 --yes"
    Then a requisição é PUT /pools/producao com vms "100,101"

  Scenario: pôr armazenamento
    When o operador passa "--storage local-lvm"
    Then a requisição leva storage "local-lvm"

  Scenario: tirar
    When o operador roda "proxmox pool drop producao --vmid 100 --yes"
    Then a requisição leva vms "100" e delete 1

  Scenario: guest que já está em outro pool
    Then o plano mostra o pool de origem, e o command só move com "--move"

  Scenario: já é membro
    Then pôr um membro que já está no pool diz isso e não envia nada
```

#### AC-007 — Pôr e tirar etiquetas

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: Etiquetas dos guests

  Scenario: plano
    When o operador roda "proxmox tag add web --vmid 100 --vmid 101 --dry-run"
    Then o plano mostra, por guest, as etiquetas de antes e de depois

  Scenario: pôr
    When o operador confirma com "--yes"
    Then cada guest recebe PUT na configuração com a lista inteira de etiquetas, a nova incluída

  Scenario: tirar
    When o operador roda "proxmox tag remove web --vmid 100 --yes"
    Then o guest recebe a lista sem a etiqueta

  Scenario: por seleção
    When o operador passa "--pool producao" no lugar de "--vmid"
    Then a etiqueta vai para todos os guests do pool

  Scenario: nada a mudar
    Then um guest que já tem (ou já não tem) a etiqueta fica fora do envio, e o plano diz isso
```

#### AC-008 — Ligar um grupo

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-008
Feature: Ligar em grupo

  Scenario: plano
    When o operador roda "proxmox bulk start --tag web --dry-run"
    Then o plano mostra os guests que serão ligados, os que já estão ligados e ficam fora, a ordem e o limite de simultâneos

  Scenario: execução
    When o operador confirma com "--yes"
    Then cada guest parado recebe POST de start, no máximo "--parallel" por vez, e o command acompanha cada tarefa

  Scenario: resultado
    Then o resultado traz, por guest, se ligou, se falhou e por quê, e o command termina com erro quando algum falhou

  Scenario: falha não para o grupo
    Given um guest que falha ao ligar
    Then os outros seguem, salvo com "--stop-on-error"
```

#### AC-009 — Desligar, reiniciar e suspender um grupo

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-009
Feature: Desligar em grupo

  Scenario: desligar pede o texto digitado
    When o operador roda "proxmox bulk shutdown --pool producao --yes"
    Then o command recusa e pede "--confirm-count <quantidade>", com a quantidade de guests do plano

  Scenario: execução
    When o operador passa "--confirm-count 3" e o plano tem 3 guests
    Then cada guest ligado recebe POST de shutdown, com o tempo de espera de "--timeout"

  Scenario: a quantidade mudou
    Given o plano agora alcança 4 guests
    Then o command recusa: a seleção mudou desde a conferência

  Scenario Outline: as outras ações
    When o operador roda "proxmox bulk <ação> --tag web --confirm-count 2"
    Then cada guest recebe a requisição de <ação>

    Examples:
      | ação    |
      | stop    |
      | reboot  |
      | suspend |

  Scenario: guest protegido
    Then um guest com proteção ligada ou gerido pela alta disponibilidade entra no plano com o aviso do que acontece com ele
```

#### AC-010 — Todos os guests de um nó

**Cobre**: US-002, FR-005, NFR-003

```gherkin
@US-002 @FR-005 @NFR-003 @AC-010
Feature: Nó inteiro

  Scenario: ligar todos
    When o operador roda "proxmox node guests start pve1 --yes"
    Then a requisição é POST /nodes/pve1/startall, e o command acompanha a tarefa

  Scenario: desligar todos
    When o operador roda "proxmox node guests stop pve1 --confirm-name pve1"
    Then a requisição é POST /nodes/pve1/stopall

  Scenario: migrar todos
    When o operador roda "proxmox node guests migrate pve1 --target pve2 --confirm-name pve1 --dry-run"
    Then o plano lista cada guest, se a migração é ao vivo, e os que não podem ir (disco local, dispositivo preso), com o motivo

  Scenario: execução da migração
    When o operador confirma
    Then a requisição é POST /nodes/pve1/migrateall com target "pve2" e maxworkers

  Scenario: sem o nome digitado
    Then desligar todos e migrar todos recusam sem "--confirm-name <nó>"
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-003 @AC-011
Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                         | motivo                                  |
      | pool create "meu pool"                         | o nome é inválido                       |
      | pool create producao                           | o pool já existe                        |
      | pool add producao --vmid 999                   | o guest não existe                      |
      | pool add producao                              | falta o membro                          |
      | pool remove producao --confirm-name outro      | o nome não bate                         |
      | tag add "Minha Tag" --vmid 100                 | a etiqueta é inválida                   |
      | tag add web                                    | falta a seleção                         |
      | bulk start --tag web --parallel 0              | o limite de simultâneos é inválido      |
      | bulk start --tag web --parallel 50             | o limite passa do máximo                |
      | node guests migrate pve1 --target pve1         | o destino é o próprio nó                |
      | node guests migrate pve1 --target nada         | o destino não existe                    |

  Scenario: etiqueta fora das registradas
    Given o datacenter só aceita etiquetas registradas para o usuário do token
    Then o command avisa no plano que o Proxmox pode recusar

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Pools, etiquetas e seleção pela API

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-012
Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota          |
      | pools         |
      | pools/detail  |
      | tags          |
      | tags/detail   |
      | bulk/selection |

  Scenario: seleção
    Then "tag", "pool", "node", "vmid" e "type" valem na consulta de "bulk/selection" como nas opções do command

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de grupo pela API

**Cobre**: US-003, FR-006, NFR-003

```gherkin
@US-003 @FR-006 @NFR-003 @AC-013
Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de pool, de etiqueta, de ação em grupo e de nó inteiro
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano com cada guest, e nada muda

  Scenario: desligar sem a quantidade
    When o cliente envia "proxmox bulk shutdown" sem "confirm-count"
    Then a operação termina recusada, com o motivo

  Scenario: progresso
    Then os eventos da operação trazem o andamento por guest
```

#### AC-014 — API: erros

**Cobre**: US-003, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-002 @AC-014
Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | o detalhe de um pool inexistente         | 404    | not_found             |
      | a seleção sem critério                   | 400    | invalid_argument      |
      | o detalhe de pool sem o nome             | 400    | invalid_argument      |

  Scenario: a seleção identifica cada guest
    Then cada item traz o VMID, o nome, o tipo, o nó e o estado

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools de grupo no MCP

**Cobre**: US-003, FR-007, NFR-004

```gherkin
@US-003 @FR-007 @NFR-004 @AC-015
Feature: Grupos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_groups" e "proxmox_groups_action" aparecem e o total é 102

  Scenario: leitura
    When o cliente chama "proxmox_groups" com o recurso "pools"
    Then o resultado traz os pools como o command

  Scenario: os outros recursos
    Then "pool", "tags", "tag" e "selection" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações com plano por padrão

**Cobre**: US-003, FR-007, NFR-002, NFR-003

```gherkin
@US-003 @FR-007 @NFR-002 @NFR-003 @AC-016
Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_groups_action" para pôr uma etiqueta
    Then o resultado é o plano e nada é enviado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a etiqueta é posta

  Scenario: as outras ações
    Then criar pool, editar o comentário, pôr e tirar membros, tirar etiqueta e ligar um grupo seguem a mesma regra

  Scenario: o plano identifica cada guest
    Then o plano de ligar um grupo traz cada guest com o VMID, o nome e o nó
```

#### AC-017 — MCP: o que não existe, edições e paridade

**Cobre**: US-003, FR-007, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites no MCP

  Scenario: sem desligar em grupo nem nó inteiro
    Then o MCP não desliga, não para, não reinicia e não suspende em grupo, não remove pool e não age sobre todos os guests de um nó: o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox pool", "proxmox tag", "proxmox bulk" e "proxmox node guests" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_groups_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                      |
      | um recurso sem ação            | falta a ação                |
      | dry_run falso sem confirm      | falta a confirmação         |
      | a ação "shutdown"              | a ação não existe no MCP    |
```

#### AC-018 — Web: pools e etiquetas

**Cobre**: US-003, FR-003, FR-008

```gherkin
@US-003 @FR-003 @FR-008 @AC-018
Feature: Pools e etiquetas na web

  Scenario: seção
    When o operador abre a página do Proxmox
    Then a seção Grupos mostra os pools numa tabela com a coluna ID (o nome do pool), o comentário e as contagens, e as etiquetas em uso com a contagem

  Scenario: detalhe do pool
    When o operador clica na linha de um pool
    Then o painel de detalhe abre com os membros e o uso somado

  Scenario: criar e editar
    Then Novo pool e Editar abrem o formulário, e o botão de atualizar liga quando algo mudou

  Scenario: filtro por etiqueta
    When o operador clica numa etiqueta
    Then a lista de guests filtra por ela
```

#### AC-019 — Web: seleção e ações em grupo

**Cobre**: US-003, FR-004, FR-005, FR-008, NFR-003

```gherkin
@US-003 @FR-004 @FR-005 @FR-008 @NFR-003 @AC-019
Feature: Ações em grupo na web

  Scenario: seleção múltipla
    When o operador marca guests na lista
    Then a barra de ações em grupo aparece com a quantidade e as ações

  Scenario: plano
    When o operador escolhe Ligar
    Then o plano lista cada guest e a operação "proxmox bulk start" é enviada com os VMIDs

  Scenario: desligar
    Then Desligar mostra o plano e pede a quantidade digitada antes de enviar "confirm-count"

  Scenario: nó inteiro
    Then a página do nó tem Ligar todas, Desligar todas e Migrar todas, as duas últimas com o nome do nó digitado

  Scenario: progresso por guest
    Then o resultado mostra cada guest com o estado em símbolo, cor e palavra
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-008, NFR-001, NFR-002, NFR-003

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-002 @NFR-003 @AC-020
Feature: Estados

  Scenario: remover pool com membros
    Then o plano recusado mostra os membros e não há como seguir

  Scenario: mover de pool
    Then pôr num pool um guest de outro pool mostra a origem e pede o toggle que envia "move"

  Scenario: a seleção mudou
    Then a recusa por quantidade diferente manda conferir o plano de novo

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, sem seleção, plano, plano recusado, executando com progresso por guest, falha parcial, erro do Proxmox e resultado
```

#### AC-021 — TUI: tela de grupos

**Cobre**: US-003, FR-003, FR-009

```gherkin
@US-003 @FR-003 @FR-009 @AC-021
Feature: Grupos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos grupos
    Then a tela mostra os pools com as contagens, as etiquetas em uso e os membros do pool selecionado

  Scenario: criar e editar pool
    Then os formulários seguem plano, confirmação, progresso e resultado

  Scenario: etiquetas
    Then pôr e tirar etiqueta valem para o guest selecionado ou para a seleção múltipla
```

#### AC-022 — TUI: ações em grupo

**Cobre**: US-003, FR-004, FR-005, FR-009, NFR-003

```gherkin
@US-003 @FR-004 @FR-005 @FR-009 @NFR-003 @AC-022
Feature: Ações em grupo na TUI

  Scenario: seleção múltipla
    When o operador marca guests na lista
    Then as ações em grupo agem sobre os marcados, com o plano que lista cada um

  Scenario: desligar
    Then desligar em grupo pede a quantidade digitada, e a confirmação comum não basta

  Scenario: nó inteiro
    Then desligar todas e migrar todas pedem o nome do nó digitado

  Scenario: progresso
    Then o progresso mostra cada guest com o estado

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém a seleção
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-009, NFR-001, NFR-002, NFR-003, NFR-004

```gherkin
@US-003 @FR-009 @NFR-001 @NFR-002 @NFR-003 @NFR-004 @AC-023
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: o plano identifica cada guest
    Then o plano mostra o VMID, o nome e o nó de cada guest, com rolagem quando a lista é longa

  Scenario: quadros de referência
    Then os pools, as etiquetas, o plano de uma ação em grupo e o progresso têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox pool list` e `show`, `proxmox tag list` e `show`, `proxmox guests --tag` e `proxmox bulk plan` devem ler os pools de recursos com os membros e o uso somado, as etiquetas em uso com as regras do datacenter, e resolver a seleção de um grupo por etiqueta, pool, nó, tipo e VMIDs.
- **FR-002**: `proxmox pool create`, `set`, `add`, `drop` e `remove` devem criar um pool, editar o comentário, pôr e tirar guests e armazenamentos, mover um guest de pool só com a opção a mais, e remover só um pool vazio, com o nome digitado.
- **FR-003**: `proxmox tag add` e `remove` devem pôr e tirar uma etiqueta de um guest ou de uma seleção, mostrando no plano as etiquetas de antes e de depois de cada um.
- **FR-004**: `proxmox bulk start`, `shutdown`, `stop`, `reboot` e `suspend` devem agir sobre a seleção com um limite de simultâneos, acompanhar cada tarefa, seguir depois de uma falha, e pedir a quantidade de guests digitada em tudo que não seja ligar.
- **FR-005**: `proxmox node guests start`, `stop` e `migrate` devem ligar, desligar e migrar todos os guests de um nó, com o plano por guest e o nome do nó digitado para desligar e migrar.
- **FR-006**: A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{pools,pools/detail,tags,tags/detail,bulk/selection}`, aceitar as escritas em `POST /api/v1/operations` com o andamento por guest e descrever tudo no OpenAPI.
- **FR-007**: O MCP deve registrar `proxmox_groups` (leitura) e `proxmox_groups_action` (pool sem remover, etiquetas e ligar um grupo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.
- **FR-008**: A web deve ter a seção Grupos na página do Proxmox, a seleção múltipla com a barra de ações em grupo na lista de guests, e as ações de nó inteiro na página do nó.
- **FR-009**: A aba Proxmox da TUI deve ter a tela de grupos e as ações em grupo sobre a seleção múltipla, cada ação com plano, confirmação, progresso por guest e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o pool, a etiqueta, o guest, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: todo plano e toda seleção identificam cada guest pelo VMID, pelo nome, pelo tipo, pelo nó e pelo estado, e dizem quantos ficaram fora e por quê.
- **NFR-003**: nenhuma ação em grupo derruba máquinas em silêncio: desligar, parar, reiniciar e suspender pedem a quantidade digitada e recusam quando a seleção mudou; desligar e migrar um nó inteiro e remover um pool pedem o nome digitado; o MCP só liga.
- **NFR-004**: paridade: o teste de paridade cobre os commands de `proxmox pool`, `proxmox tag`, `proxmox bulk` e `proxmox node guests` nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Seleção: os critérios se combinam por interseção; pelo menos um é
  obrigatório; modelos nunca entram; o plano diz quantos guests ficaram
  fora e por quê (modelo, já no estado pedido, travado por outra tarefa).
- Guest que já está no estado pedido: fica fora do envio, dito no plano.
- Guest gerido pela alta disponibilidade: entra com o aviso de que o
  pedido vai pelo gerente de alta disponibilidade, como a spec 0103 faz
  para um guest só.
- Guest com proteção ligada: ligar e desligar valem; o plano avisa.
- Falha em um guest: os outros seguem, salvo com `--stop-on-error`; o
  resultado traz cada um, e o command termina com erro se algum falhou.
- Limite de simultâneos: padrão 2, máximo 8; a ordem segue a ordem de
  boot do guest quando existe, e depois o VMID.
- Confirmação por quantidade: `--confirm-count` precisa bater com a
  quantidade de guests que a ação vai tocar na hora da execução; se a
  seleção mudou, recusa.
- Etiqueta: letras minúsculas, números, `-`, `_`, `.` e `+`, começando por
  letra ou número, como o Proxmox aceita (o lote 1 confere nos fontes); o
  `PUT` leva a lista inteira, porque o Proxmox substitui; etiquetas que o
  token não pode tirar ficam como estão.
- Regras do datacenter: quando o usuário do token só pode usar etiquetas
  registradas, o plano avisa que o Proxmox pode recusar; o erro chega
  inteiro.
- Pool: nome como o Proxmox aceita; remover só vazio; pôr um guest que
  está em outro pool pede `--move`; um armazenamento pode estar em vários
  pools.
- Nó inteiro: `stopall` e `migrateall` pedem o nome do nó digitado;
  `migrateall` mostra no plano, por guest, se vai ao vivo e o que impede
  (disco local, dispositivo preso, destino sem o armazenamento), usando a
  conferência da spec 0091; nó único não tem destino.
- Tarefa do nó inteiro: é uma tarefa só do Proxmox; o command acompanha e
  mostra as linhas finais do registro, mascaradas.
- Rota que não serve a um token ou privilégio diferente da documentação: o
  lote 1 confere nos fontes e registra.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0107 é a base: transporte,
conexões, a leitura dos guests com as etiquetas, as ações de energia de um
guest, a migração com as conferências, o acompanhamento de tarefas e a
página do nó.

#### Arquitetura e módulos

- `shared/proxmox/groups.ts`: a leitura dos pools e das etiquetas, a
  resolução da seleção, e os planos e a execução de pool, de etiqueta, das
  ações em grupo (com limite de simultâneos e andamento por guest) e das
  ações de nó inteiro.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox pool`,
  `proxmox tag`, `proxmox bulk` e `proxmox node guests`, e a opção `--tag`
  em `proxmox guests`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura: `pools`, `pools/detail`, `tags`, `tags/detail` e
`bulk/selection`. As escritas são operações em `POST /api/v1/operations`,
como as outras do Proxmox, com o andamento por guest nos eventos da
operação. Não há rota de escrita própria.

#### Views e experiência

Web: `GroupSection`, `PoolDialog`, `PoolRemoveDialog`, `TagDialog`,
`BulkBar` e `BulkDialog` em `web/src/modules/proxmox/`. TUI:
`shared/tui/proxmox-groups.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Cada guest de uma ação em grupo gera uma tarefa do Proxmox. O command
mantém uma fila com limite de simultâneos e acompanha cada tarefa como as
outras operações longas do módulo. As ações de nó inteiro geram uma tarefa
só.

#### Estrutura de arquivos

```text
shared/proxmox/groups.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-groups}.ts
shared/tests/proxmox-{groups,groups-write,groups-api,groups-mcp}.test.ts
shared/tests/tui-proxmox-groups.test.ts
web/src/modules/proxmox/{GroupSection,PoolDialog,PoolRemoveDialog}.tsx
web/src/modules/proxmox/{TagDialog,BulkBar,BulkDialog}.tsx
web/src/modules/proxmox/groups-messages.ts
web/tests/modules/proxmox-groups.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Pools e etiquetas vivem no Proxmox.

#### Estados e transições

Um guest numa ação em grupo passa por na fila, em curso, feito, falhou ou
fora (já no estado, modelo, travado). A ação passa por plano, confirmação,
execução e resultado.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Grupos e a seleção múltipla na página do Proxmox da web, as
ações de nó inteiro na página do nó, e a tela de grupos na aba Proxmox da
TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | a seção Grupos (pools e etiquetas) e a seleção múltipla com a barra de ações em grupo na lista de guests |
| `/proxmox/:connection/node/:node` | as ações de nó inteiro: ligar todas, desligar todas e migrar todas |
| Aba Proxmox (TUI) | os mesmos dados e ações na tela de grupos e na seleção múltipla |

#### Fluxo de informação e navegação

`/proxmox` → Grupos → pool → detalhe com os membros → Adicionar membro ou
Ligar o pool → plano → progresso por guest → resultado. `/proxmox` →
lista de guests → marcar → barra de ações → ação → plano → confirmação →
progresso → resultado. Etiqueta → filtro da lista. Página do nó → Migrar
todas → destino → plano com o que não pode ir → nome digitado →
progresso. Na TUI: tecla → tela de grupos; marcar guests na lista →
tecla da ação em grupo → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Grupos —
  **Destino**: a seção nova, depois da lista de guests.
- **Menu**: cabeçalho da página do nó — **Rótulo**: Máquinas do nó —
  **Destino**: o menu com Ligar todas, Desligar todas e Migrar todas.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Pool: o nome (só na criação) e o comentário. Membros: a escolha de
  guests e de armazenamentos, com o pool atual de cada guest à vista e o
  toggle de mover.
- Etiquetas: pôr e tirar, com as etiquetas em uso sugeridas e as
  registradas do datacenter; o plano mostra o antes e o depois por guest.
- Ação em grupo: a ação, o limite de simultâneos, o toggle de parar no
  primeiro erro, e para desligar o tempo de espera; o plano lista cada
  guest; tudo que não é ligar pede a quantidade digitada.
- Nó inteiro: Ligar todas com plano; Desligar todas e Migrar todas (com o
  destino e o limite de simultâneas) com o nome do nó digitado.
- Remover pool: ação independente, com o nome digitado, só num pool vazio.

#### Composição e disposição

A seção Grupos usa o `PageHeader` e os cartões do módulo: à esquerda os
pools num `DataGrid` em largura total com a coluna ID, e embaixo as
etiquetas em uso como lista de etiquetas com a contagem. O detalhe do pool
abre num painel na mesma tela, com os membros e o uso somado em medidores.
Na lista de guests, a primeira coluna ganha a caixa de seleção, com
"marcar todos os filtrados"; a barra de ações em grupo aparece fixa no pé
da lista enquanto houver marcados, com a quantidade e as ações. O plano e
o progresso por guest ficam num diálogo, com a lista rolável. Em 390 px as
tabelas viram cartões e a barra de ações ocupa a largura, com as ações num
menu.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor) e os do módulo Proxmox das specs 0091 a 0107
(`Meta`, `ToggleList`, `usePlannedForm`, o campo de nome digitado, a lista
de guests). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem pool, sem etiqueta), erro de leitura com tentar de
novo, permissão negada, sem seleção, plano, plano recusado, executando com
progresso por guest, falha parcial, erro do Proxmox e resultado. O estado
de cada guest no progresso tem símbolo, cor e palavra, e as mudanças são
anunciadas numa região viva sem repetir a lista inteira. As caixas de
seleção têm nome acessível com o VMID e o nome, a seleção múltipla vale
por teclado (espaço marca, Shift estende), a barra de ações é alcançável
por teclado logo depois da lista, e a linha da tabela de pools é link por
mouse e teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Grupos da página do Proxmox — Tarefa: T029
- **consultar**: a linha do pool é link por mouse e teclado e abre o painel de detalhe dele na mesma tela, com os membros — Tarefa: T029
- **criar**: ação de criação que abre o formulário de pool — Tarefa: T030
- **editar**: ação de edição que abre o formulário do pool com o valor atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação independente de apagar o pool, com a confirmação do nome digitado e a recusa quando há membros — Tarefa: T030

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-006 e FR-007.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0107: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-groups.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-002 | AC-005, AC-006, AC-011 | Unidade | `shared/tests/proxmox-groups-write.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-003 | AC-007, AC-011, AC-018, AC-021 | Unidade | `shared/tests/proxmox-groups-write.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-004 | AC-008, AC-009, AC-011, AC-019, AC-022 | Unidade | `shared/tests/proxmox-groups-write.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-005 | AC-010, AC-011, AC-019, AC-022 | Unidade | `shared/tests/proxmox-groups-write.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-006 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-groups-api.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-007 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-groups-mcp.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-008 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-groups.test.tsx` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| FR-009 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-groups.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-groups.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| NFR-002 | AC-003, AC-014, AC-016, AC-020, AC-023 | Unidade | `shared/tests/proxmox-groups.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| NFR-003 | AC-009, AC-010, AC-011, AC-013, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023 | Unidade | `shared/tests/proxmox-groups-write.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-groups-mcp.test.ts` | Passed em 2026-12-29: testes da spec e validação completa na cópia limpa (5811 casos), docs:coverage 100% |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-groups.test.ts shared/tests/proxmox-groups-write.test.ts shared/tests/proxmox-groups-api.test.ts shared/tests/proxmox-groups-mcp.test.ts web/tests/modules/proxmox-groups.test.tsx shared/tests/tui-proxmox-groups.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar os pools de recursos e os membros) em `shared/tests/proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (listar as etiquetas em uso) em `shared/tests/proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (resolver a seleção de um grupo) em `shared/tests/proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar, editar e remover um pool) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (pôr e tirar membros de um pool) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (pôr e tirar etiquetas) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (ligar um grupo) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (desligar, reiniciar e suspender um grupo) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (todos os guests de um nó) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-groups-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (pools, etiquetas e seleção pela api) em `shared/tests/proxmox-groups-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de grupo pela api) em `shared/tests/proxmox-groups-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros) em `shared/tests/proxmox-groups-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de grupo no mcp) em `shared/tests/proxmox-groups-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações com plano por padrão) em `shared/tests/proxmox-groups-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-007, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: o que não existe, edições e paridade) em `shared/tests/proxmox-groups-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-007, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: pools e etiquetas) em `web/tests/modules/proxmox-groups.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: seleção e ações em grupo) em `web/tests/modules/proxmox-groups.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-004, FR-005, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-groups.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-008, NFR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: tela de grupos) em `shared/tests/tui-proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-groups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: ações em grupo) em `shared/tests/tui-proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-004, FR-005, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-groups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-groups.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-009, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-groups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura dos pools com os membros e o uso somado, das etiquetas em uso com as regras do datacenter, e a resolução da seleção de um grupo em `shared/proxmox/groups.ts`, com o filtro por etiqueta em `proxmox guests` — Refs: AC-001, AC-002, AC-003, AC-004, AC-011, AC-014, AC-016, AC-017, AC-020, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-011","AC-014","AC-016","AC-017","AC-020","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/groups.ts"],"commands":[{"run":"bun test ./shared/tests/proxmox-groups.test.ts ./shared/tests/proxmox-groups-write.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução de criar, editar, pôr e tirar membros e remover pool, de pôr e tirar etiqueta, das ações em grupo com limite de simultâneos e andamento por guest, e das ações de nó inteiro, com a validação e as confirmações digitadas, em `shared/proxmox/groups.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-003"],"files":["shared/proxmox/groups.ts"],"commands":[{"run":"bun test ./shared/tests/proxmox-groups.test.ts ./shared/tests/proxmox-groups-write.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands `proxmox pool`, `proxmox tag`, `proxmox bulk` e `proxmox node guests` em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-018, AC-019, AC-021, AC-022, US-002, FR-001, FR-002, FR-003, FR-004, FR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-018","AC-019","AC-021","AC-022","US-002","FR-001","FR-002","FR-003","FR-004","FR-005"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test ./shared/tests/proxmox-groups.test.ts ./shared/tests/proxmox-groups-write.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` com o andamento por guest e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test ./shared/tests/proxmox-groups-api.test.ts ./shared/tests/proxmox-groups-mcp.test.ts ./shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_groups` e `proxmox_groups_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-groups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test ./shared/tests/proxmox-groups-api.test.ts ./shared/tests/proxmox-groups-mcp.test.ts ./shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a seção Grupos em `web/src/modules/proxmox/GroupSection.tsx`, com a listagem dos pools em `DataGrid` em largura total com a coluna ID e a linha como link que abre o painel de detalhe do pool, e as etiquetas em uso, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-003, AC-004, AC-011, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-008, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-003","AC-004","AC-011","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-008","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/GroupSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test ./web/tests/modules/proxmox-groups.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar o formulário de criação e de edição de pool e o de membros em `web/src/modules/proxmox/PoolDialog.tsx`, a ação independente de apagar pool com o nome digitado em `PoolRemoveDialog.tsx` e o de etiquetas em `TagDialog.tsx`, com story — Refs: AC-004, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-008, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-008","NFR-001","NFR-003"],"files":["web/src/modules/proxmox/PoolDialog.tsx","web/src/modules/proxmox/PoolRemoveDialog.tsx","web/src/modules/proxmox/TagDialog.tsx"],"commands":[{"run":"bun test ./web/tests/modules/proxmox-groups.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a seleção múltipla e a barra de ações em grupo na lista de guests e as ações de nó inteiro na página do nó em `web/src/modules/proxmox/BulkBar.tsx` e `BulkDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/groups-messages.ts` — Refs: AC-008, AC-009, AC-010, AC-011, AC-013, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-004, FR-005, FR-008, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-groups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-008","AC-009","AC-010","AC-011","AC-013","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-004","FR-005","FR-008","NFR-003"],"files":["web/src/modules/proxmox/BulkBar.tsx","web/src/modules/proxmox/BulkDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/groups-messages.ts"],"commands":[{"run":"bun test ./web/tests/modules/proxmox-groups.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela de grupos e as ações em grupo sobre a seleção múltipla na TUI em `shared/tui/proxmox-groups.ts`, com os formulários, as confirmações digitadas e o progresso por guest, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-009, FR-004, FR-005, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-groups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-009","FR-004","FR-005","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-groups.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test ./shared/tests/tui-proxmox-groups.test.ts ./shared/tests/proxmox-groups-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-010, AC-011, AC-012, AC-013, AC-014, AC-019, AC-022, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-010","AC-011","AC-012","AC-013","AC-014","AC-019","AC-022","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-groups-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-015","AC-017","AC-023","US-003","NFR-004"],"files":["shared/tests/proxmox-groups-mcp.test.ts"],"commands":[{"run":"bun run validate (cópia limpa: 5811 pass, 1 falha de espera em tui-ansible corrigida e repetida 6x)","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0107 (módulo `shared/proxmox/`, a migração da 0091 e a
  página do nó da 0106), publicadas até a `v2.0.0-dev.121`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Desligar o grupo errado → o plano lista cada guest, tudo que não é
  ligar pede a quantidade digitada, a execução recusa quando a seleção
  mudou, e o MCP só liga.
- Esvaziar ou desligar o nó errado → nome do nó digitado e plano por
  guest, e nada disso no MCP.
- Sobrecarregar o nó ligando tudo de uma vez → limite de simultâneos
  baixo por padrão, com teto.
- Trocar as etiquetas de um guest por engano → o `PUT` leva a lista
  inteira e o plano mostra o antes e o depois de cada guest.
- Ação em grupo que para no meio → resultado por guest, os outros seguem,
  e o command termina com erro quando algum falha.
- Rota ou privilégio diferente da documentação (`allow-move`,
  `migrateall` por token, quem pode mudar etiqueta) → o lote 1 confere nos
  fontes e registra, como as DECs das specs 0103 a 0107.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Pool.Audit` para ler os pools, `Pool.Allocate`
  para mudá-los, `VM.Audit` para ler os guests, `VM.Config.Options` para
  as etiquetas, `VM.PowerMgmt` para a energia e `VM.Migrate` para a
  migração. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre pools de recursos, etiquetas dos guests,
  ações em grupo de energia e as ações de nó inteiro. Regras de etiqueta
  do datacenter, snapshot e backup em grupo, migração de uma seleção
  qualquer e permissões por pool ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a ação em grupo envia uma requisição por guest, com limite
  de simultâneos (padrão 2, máximo 8), e acompanha cada tarefa. As ações
  de nó inteiro usam `startall`, `stopall` e `migrateall`.
- **DEC-004**: o MCP lê tudo, cria pool, edita o comentário, põe e tira
  membros, põe e tira etiquetas e liga um grupo, com `dry_run` verdadeiro
  por padrão e `confirm: true`; não desliga, não para, não reinicia e não
  suspende em grupo, não remove pool e não age sobre um nó inteiro.
- **DEC-005**: tudo que não é ligar pede `--confirm-count <quantidade>`,
  que precisa bater com a quantidade de guests na hora da execução.
  Desligar e migrar um nó inteiro e remover um pool pedem
  `--confirm-name`.
- **DEC-006**: os commands: `proxmox pool list|show|create|set|add|drop|
  remove`; `proxmox tag list|show|add|remove`; `proxmox bulk
  plan|start|shutdown|stop|reboot|suspend`; `proxmox node guests
  start|stop|migrate`; e `--tag` em `proxmox guests`. No MCP há duas
  tools: `proxmox_groups` (leitura, com `resource`) e
  `proxmox_groups_action` (com `resource` e `action`).
- **DEC-007**: modelos nunca entram numa ação em grupo. Um guest que já
  está no estado pedido fica fora do envio.
- **DEC-008**: na web a seleção múltipla entra na lista de guests que já
  existe, com a barra de ações no pé da lista; na TUI ela usa a seleção de
  três sinais do padrão do projeto.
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
| 2026-12-27 | 8 | Estimativa inicial: pools de recursos, etiquetas e ações em grupo com andamento por guest e confirmações digitadas, mais as ações de nó inteiro; seleção múltipla nova na lista de guests da web e da TUI, sem tabela nova. |
