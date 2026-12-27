# Especificação integrada: Proxmox VE: discos do nó, SMART e pools de armazenamento

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0105 |
| Slug | 0105-proxmox-discos |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0104 com os discos físicos do nó: um módulo de lógica novo, oito commands, quatro rotas de leitura, quatro operações, duas tools no MCP, uma seção e quatro diálogos na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Limpar um disco e remover um pool apagam dados sem volta, e por isso as proteções pesam mais que o resto. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqrx |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Discos na página do Proxmox, na web, e a tela dos discos na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0104 deixaram o SetupVibe 2 operar máquinas, discos
virtuais, redes, armazenamentos, acesso, firewall, cluster e imagens do
Proxmox. A spec 0100 registra um armazenamento sobre um grupo de volumes ou
um pool que já existe, mas o disco físico continua fora: o operador não vê
quais discos o nó tem, se estão em uso ou saudáveis, e para pôr um disco
novo a trabalhar precisa abrir o terminal do nó e rodar `sgdisk`,
`pvcreate`, `zpool create` ou `mkfs`. O Luiz pediu em 23/12/2026 o "suport
total para manipulação do proxmox tanto por api quando local" e "tudo que
for possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê os discos de cada nó com o uso, a saúde e o desgaste, prepara
um disco vazio e cria sobre ele um grupo LVM, um pool LVM-thin, um pool ZFS
ou um diretório já registrado como armazenamento, pela CLI, pela API, pelo
MCP, pela web e pela TUI, sem chance de apagar por engano um disco em uso
ou o disco do sistema.

#### Métricas de sucesso

- Um disco novo vira armazenamento do Proxmox com um command e um plano
  que mostra o modelo, o número de série e o tamanho do disco.
- Um disco com saúde ruim ou desgaste alto aparece marcado na lista, com
  símbolo, cor e palavra.
- Nenhuma superfície limpa o disco do sistema nem um disco em uso, e um
  agente pelo MCP não limpa disco nem remove pool.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0104 em 27/12/2026:
  `shared/proxmox/storage.ts` lista e registra armazenamentos (spec 0100) e
  conhece os tipos `lvm`, `lvmthin`, `zfspool` e `dir`;
  `shared/proxmox/resources.ts` lê os nós; não há leitura de disco físico,
  de SMART nem criação de grupo de volumes, pool ou diretório.
- As specs 0103 e 0104 mostraram que nem toda rota do Proxmox serve a um
  token e que os privilégios reais diferem da documentação; o lote 1
  confere nos fontes do `pve-storage` (`PVE/API2/Disks*.pm`).

#### Fontes e contexto consultados

- `specs/completed/0100-proxmox-armazenamentos/` e
  `specs/completed/0103-proxmox-cluster/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /nodes/{node}/disks/list` (com
  `include-partitions`, `skipsmart` e `type`); `GET .../disks/smart` (com
  `disk` e `healthonly`); `POST .../disks/initgpt`; `PUT
  .../disks/wipedisk`; `GET` e `POST .../disks/lvm`, `DELETE
  .../disks/lvm/{name}`; o mesmo em `lvmthin` (com `volume-group` na
  remoção), em `zfs` (com `devices`, `raidlevel`, `ashift`, `compression`
  e `GET .../zfs/{name}`) e em `directory` (com `filesystem`); as opções
  `add_storage`, `cleanup-config` e `cleanup-disks`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: discos físicos, SMART, GPT, limpar, e pools LVM, LVM-thin, ZFS e
  diretório ficam nesta spec. Ceph, iSCSI, dRAID, discos de cache e de log
  do ZFS, trocar disco de um pool e verificação (scrub) ficam fora
  (DEC-001).
- Disco do sistema: nunca é limpo nem usado, por nenhuma superfície e com
  nenhuma opção (DEC-003).
- Agente: o MCP inicializa disco vazio e cria pool, com plano por padrão;
  não limpa disco e não remove pool (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Listar os discos de cada nó, com o uso, a saúde e o desgaste.
- Ler o SMART e as partições de um disco.
- Inicializar um disco vazio com GPT e limpar um disco que já foi usado.
- Listar os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios, e
  o detalhe de um pool ZFS.
- Criar e remover esses quatro tipos de pool, com o armazenamento
  registrado.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Ceph (monitores, OSDs e pools) e iSCSI.
- ZFS com dRAID, discos de cache, de log e reservas; trocar um disco de um
  pool; iniciar verificação (scrub).
- Ampliar um grupo LVM ou um pool com mais discos.
- Particionar à mão e formatar partições.
- Testes de SMART (curto e longo).

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção são as
  ações que apagam dados (limpar disco e remover pool), que o MCP não tem.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. Nenhum dado desta spec é credencial.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`, `sgdisk`, `zpool` ou `wipefs`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver os discos e os pools (P1)

Como operador, quero ver os discos de cada nó com o uso e a saúde, e os
pools que existem, para saber o que está livre e o que precisa de atenção.

**Por que P1**: sem a leitura, não há como escolher o disco certo.
**Teste independente**: `disk list --json` devolver os discos do nó com o
uso e a saúde.
**Requisitos**: FR-001, NFR-001

#### US-002 — Preparar discos e criar pools sem perder dados (P1)

Como operador, quero inicializar um disco, criar um pool sobre discos
livres e remover o que não uso mais, sem tocar num disco em uso nem no
disco do sistema.

**Por que P1**: é a ação que a spec entrega.
**Teste independente**: `disk pool create --kind zfs` enviar o `POST` com
os discos e o nível, e `disk wipe` recusar o disco do sistema.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero os discos e os pools na API, no MCP, na web e na TUI,
para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_disks` e `proxmox_disks_action`
aparecem no MCP, a seção Discos na web e a tela na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar os discos de cada nó

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Discos do nó

  Scenario: lista
    Given o nó "pve1" com os discos "/dev/sda", "/dev/sdb" e "/dev/nvme0n1"
    When o operador roda "proxmox disk list --json"
    Then a saída traz, por disco, o nó, o caminho, o modelo, o número de série, o tamanho, o tipo, o uso, se tem GPT, a saúde e o desgaste

  Scenario: filtro
    When o operador roda "proxmox disk list --node pve1 --unused"
    Then só os discos desse nó sem uso aparecem

  Scenario: disco do sistema
    Then o disco que guarda o sistema do nó vem marcado como do sistema, e os outros com o uso que o Proxmox informa
```

#### AC-002 — Ler a saúde de um disco

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: SMART

  Scenario: detalhe
    When o operador roda "proxmox disk show /dev/sda --node pve1 --json"
    Then a saída traz os dados do disco, as partições e o SMART: a saúde, o tipo e os atributos

  Scenario: NVMe
    Given um disco NVMe
    Then o SMART vem como texto, e a saída o entrega como o Proxmox devolveu

  Scenario: disco sem SMART
    Then a saída diz que o disco não informa a saúde, sem falhar
```

#### AC-003 — Listar os pools de armazenamento do nó

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Pools

  Scenario: lista
    When o operador roda "proxmox disk pool list --json"
    Then a saída traz, por nó, os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios, com o tipo, o nome, o tamanho, o livre e os discos de cada um

  Scenario: um tipo
    When o operador roda "proxmox disk pool list --kind zfs --node pve1"
    Then só os pools ZFS desse nó aparecem, com a saúde

  Scenario: detalhe de um pool ZFS
    When o operador roda "proxmox disk pool show tank --kind zfs --node pve1"
    Then a saída traz o estado, a árvore de discos com os erros e a última verificação

  Scenario: armazenamento ligado
    Then cada pool diz se há um armazenamento do Proxmox registrado sobre ele e qual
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
      | command                                        | motivo                                  |
      | proxmox disk show /dev/sdz --node pve1         | o disco não existe, com os que existem  |
      | proxmox disk show sda --node pve1              | o caminho precisa começar por /dev/     |
      | proxmox disk pool list --kind raid             | o tipo é inválido                       |
      | proxmox disk pool show nada --kind zfs         | o pool não existe                       |
      | proxmox disk list --node nada                  | o nó não existe                         |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a lista traz os discos dos outros nós e avisa do nó que não respondeu
```

#### AC-005 — Inicializar um disco vazio

**Cobre**: US-002, FR-002, NFR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-002 @NFR-003 @AC-005
Feature: GPT

  Scenario: plano
    When o operador roda "proxmox disk init /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o disco, o modelo, o número de série, o tamanho e que ele está sem uso, e nada é enviado

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/initgpt com disk "/dev/sdb"
    And o command acompanha a tarefa do Proxmox até o fim

  Scenario: disco que já tem GPT
    Then o command recusa e diz que o disco já está inicializado

  Scenario: disco em uso
    Then o command recusa com o uso do disco e não envia nada
```

#### AC-006 — Limpar um disco que já foi usado

**Cobre**: US-002, FR-002, NFR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-002 @NFR-003 @AC-006
Feature: Limpar disco

  Scenario: plano
    When o operador roda "proxmox disk wipe /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o disco, o número de série, o tamanho, as partições e o que há nelas, e avisa que os dados se perdem

  Scenario: execução pela conexão local
    Given uma conexão local
    When o operador confirma com "--confirm /dev/sdb"
    Then a requisição é PUT /nodes/pve1/disks/wipedisk com disk "/dev/sdb"

  Scenario: por token de API
    Then o plano sai, com o aviso de que a limpeza não parte dali, e a execução é recusada antes de qualquer requisição, com o comando do nó

  Scenario: sem o nome digitado
    When o operador passa só "--yes"
    Then o command recusa e pede "--confirm /dev/sdb"

  Scenario: disco do sistema
    Then o disco que guarda o sistema do nó nunca é limpo, com nenhuma opção

  Scenario: disco de um pool em uso
    Then o disco que pertence a um pool, a um grupo de volumes ou está montado é recusado com o dono, e o caminho é remover o pool antes
```

#### AC-007 — Criar um grupo LVM ou um pool LVM-thin

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-007
Feature: LVM

  Scenario: plano
    When o operador roda "proxmox disk pool create dados --kind lvm --device /dev/sdb --node pve1 --dry-run"
    Then o plano mostra o tipo, o nome, o disco com o número de série e o tamanho, e se o armazenamento será registrado

  Scenario: execução de LVM
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/lvm com name "dados", device "/dev/sdb" e add_storage 1

  Scenario: LVM-thin
    When o operador roda o command com "--kind lvmthin"
    Then a requisição é POST /nodes/pve1/disks/lvmthin

  Scenario: sem registrar o armazenamento
    When o operador passa "--no-storage"
    Then add_storage vai 0
```

#### AC-008 — Criar um pool ZFS

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: ZFS

  Scenario: plano
    When o operador roda "proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --node pve1 --dry-run"
    Then o plano mostra o nível, os discos, a capacidade útil estimada, a compressão e o ashift

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/zfs com name "tank", devices "/dev/sdb,/dev/sdc", raidlevel "mirror", ashift 12, compression "on" e add_storage 1

  Scenario Outline: quantidade de discos por nível
    When o operador pede o nível <nível> com <discos> discos
    Then o command <resultado>

    Examples:
      | nível  | discos | resultado                         |
      | single | 1      | aceita                            |
      | mirror | 1      | recusa: pede pelo menos 2         |
      | raid10 | 3      | recusa: pede 4 ou mais, em pares  |
      | raidz  | 2      | recusa: pede pelo menos 3         |
      | raidz2 | 3      | recusa: pede pelo menos 4         |
      | raidz3 | 4      | recusa: pede pelo menos 5         |
      | single | 2      | recusa: pede o nível              |

  Scenario: discos de tamanhos diferentes
    Then o plano avisa que a capacidade segue o menor disco
```

#### AC-009 — Criar um diretório

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-009
Feature: Diretório

  Scenario: plano
    When o operador roda "proxmox disk pool create backups --kind directory --device /dev/sdd --filesystem ext4 --node pve1 --dry-run"
    Then o plano mostra o disco, o sistema de arquivos e o ponto de montagem "/mnt/pve/backups"

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/disks/directory com name "backups", device "/dev/sdd", filesystem "ext4" e add_storage 1

  Scenario: xfs
    When o operador passa "--filesystem xfs"
    Then o sistema de arquivos vai como "xfs"

  Scenario: padrão
    Then sem "--filesystem" o sistema de arquivos é "ext4"
```

#### AC-010 — Remover um pool

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-010
Feature: Remover pool

  Scenario: plano
    When o operador roda "proxmox disk pool remove dados --kind lvm --node pve1 --dry-run"
    Then o plano mostra o pool, os discos, o armazenamento registrado sobre ele e as máquinas com disco nesse armazenamento

  Scenario: execução
    When o operador confirma com "--confirm-name dados"
    Then a requisição é DELETE /nodes/pve1/disks/lvm/dados

  Scenario: limpar a configuração e os discos
    When o operador passa "--cleanup-config" e "--cleanup-disks"
    Then a requisição leva cleanup-config 1 e cleanup-disks 1, e o plano avisa que os discos ficam vazios

  Scenario: pool com discos de máquinas
    Given o armazenamento sobre o pool guarda o disco da máquina 100
    Then o command recusa com as máquinas, com qualquer opção

  Scenario: LVM-thin
    Then a remoção de um pool LVM-thin leva o grupo de volumes: DELETE /nodes/pve1/disks/lvmthin/dados com volume-group
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-003 @AC-011
Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox disk <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                                         | motivo                                    |
      | init /dev/sdz --node pve1                                      | o disco não existe                        |
      | init /dev/sda1 --node pve1                                     | é uma partição, não um disco              |
      | pool create dados --kind lvm --node pve1                       | falta o disco                             |
      | pool create dados --kind lvm --device /dev/sda --node pve1     | o disco está em uso                       |
      | pool create da/dos --kind lvm --device /dev/sdb --node pve1    | o nome é inválido                         |
      | pool create dados --kind lvm --device /dev/sdb (nome em uso)   | já existe um pool ou armazenamento assim  |
      | pool create t --kind zfs --device /dev/sdb --raid raid5        | o nível é inválido                        |
      | pool create t --kind zfs --device /dev/sdb --device /dev/sdb   | o disco aparece duas vezes                |
      | pool create t --kind zfs --device /dev/sdb --ashift 20         | o ashift vai de 9 a 16                    |
      | pool create b --kind directory --device /dev/sdb --filesystem ntfs | o sistema de arquivos é ext4 ou xfs   |
      | pool create dados --kind lvm --device /dev/sdb --device /dev/sdc | LVM aceita um disco                     |
      | pool remove nada --kind lvm --node pve1                        | o pool não existe                         |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a criação
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Discos e pools pela API do serviço

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | disks             |
      | disks/detail      |
      | disk-pools        |
      | disk-pools/detail |

  Scenario: filtros
    Then "node", "unused" e "kind" valem na consulta como nas opções do command

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de disco pela API

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-013
Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de inicializar disco, limpar disco, criar pool e remover pool
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada muda

  Scenario: limpar sem o nome
    When o cliente envia "proxmox disk wipe" sem "confirm"
    Then a operação termina recusada, com o motivo

  Scenario: disco do sistema
    Then a operação de limpar o disco do sistema termina recusada, com qualquer campo
```

#### AC-014 — API: erros

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-014
Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | o detalhe de um disco inexistente        | 404    | not_found             |
      | o detalhe sem o disco                    | 400    | invalid_argument      |
      | um tipo de pool inválido                 | 400    | invalid_argument      |

  Scenario: token sem permissão
    Then a leitura responde 403 com o privilégio que falta

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools de discos no MCP

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-015
Feature: Discos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_disks" e "proxmox_disks_action" aparecem e o total é 97

  Scenario: leitura
    When o cliente chama "proxmox_disks" com o recurso "disks"
    Then o resultado traz os discos como o command

  Scenario: os outros recursos
    Then "disk", "pools" e "pool" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: inicializar e criar, com plano por padrão

**Cobre**: US-003, FR-006, NFR-003

```gherkin
@US-003 @FR-006 @NFR-003 @AC-016
Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_disks_action" para criar um pool
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o pool é criado

  Scenario: inicializar
    Then a ação "init" de um disco vazio segue a mesma regra

  Scenario: disco em uso
    Then a tool recusa um disco em uso com o motivo, sem enviar nada
```

#### AC-017 — MCP: o que não existe, edições e paridade

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites no MCP

  Scenario: sem ação destrutiva
    Then o MCP não limpa disco, não remove pool e não tem "cleanup_disks": o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox disk" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_disks_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                    |
      | um recurso sem ação            | falta a ação              |
      | dry_run falso sem confirm      | falta a confirmação       |
      | a ação "wipe"                  | a ação não existe no MCP  |
```

#### AC-018 — Web: discos e pools na página do Proxmox

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-018
Feature: Discos na página do Proxmox

  Scenario: lista de discos
    When o operador abre /proxmox
    Then a seção Discos mostra a tabela com a coluna ID (o caminho do disco), o nó, o modelo, o tamanho, o tipo, o uso, a saúde e o desgaste

  Scenario: detalhe
    When o operador abre um disco
    Then o painel mostra os dados, as partições e o SMART, com os atributos em tabela

  Scenario: pools
    Then a seção mostra os pools por tipo, com o tamanho, o livre em medidor, os discos e o armazenamento ligado

  Scenario: disco do sistema
    Then o disco do sistema vem marcado e sem as ações de inicializar e de limpar
```

#### AC-019 — Web: inicializar, criar pool, limpar e remover

**Cobre**: US-003, FR-004, FR-007, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @FR-007 @NFR-002 @NFR-003 @AC-019
Feature: Mudar pela web

  Scenario: criar pool
    When o operador escolhe o tipo, o nome e os discos
    Then só os discos sem uso aparecem, cada um com o modelo, o número de série e o tamanho, o plano mostra o que será feito e a operação "proxmox disk pool create" é enviada

  Scenario: ZFS
    Then o formulário mostra o nível, a compressão e o ashift, e o nível só aceita a quantidade certa de discos

  Scenario: inicializar
    Then a ação Inicializar de um disco vazio mostra o plano e envia "proxmox disk init"

  Scenario: limpar
    Then Limpar pede o caminho do disco digitado antes de enviar "proxmox disk wipe" com "confirm"

  Scenario: remover pool
    Then Remover pede o nome digitado e mostra as máquinas com disco no armazenamento
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-007, NFR-001, NFR-003

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @AC-020
Feature: Estados

  Scenario: pool com discos de máquinas
    Then o plano recusado mostra as máquinas, e não há como seguir

  Scenario: disco em uso
    Then as ações de inicializar e de limpar ficam desligadas com o motivo ligado ao controle

  Scenario: sem disco livre
    Then Criar pool mostra o estado sem disco livre, com o que fazer

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline, disco sem SMART, plano, plano recusado, executando, erro do Proxmox e resultado
```

#### AC-021 — TUI: discos e pools

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-021
Feature: Discos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos discos
    Then a tela mostra os discos com nó, modelo, tamanho, tipo, uso, saúde e desgaste, e os pools com o livre em medidor

  Scenario: detalhe
    Then o painel do disco selecionado mostra as partições e o SMART

  Scenario: disco do sistema
    Then o disco do sistema vem marcado, com símbolo, cor e palavra
```

#### AC-022 — TUI: inicializar, criar pool, limpar e remover

**Cobre**: US-003, FR-004, FR-008, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @FR-008 @NFR-002 @NFR-003 @AC-022
Feature: Mudar pela TUI

  Scenario: criar pool
    When o operador escolhe o tipo, o nome e os discos sem uso
    Then o plano mostra cada disco com o modelo, o número de série e o tamanho, e a ação segue confirmação, progresso e resultado

  Scenario: limpar
    Then limpar pede o caminho do disco digitado, e o disco do sistema não tem a ação

  Scenario: remover pool
    Then remover pede o nome digitado e mostra as máquinas com disco no armazenamento

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-003 @NFR-004 @AC-023
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a tela trata carregando, vazio, erro de leitura, permissão negada com a dica do privilégio e nó offline

  Scenario: quadros de referência
    Then a lista de discos, o detalhe com SMART, os pools e o formulário de pool ZFS têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox disk list` e `show` e `proxmox disk pool list` e `show` devem ler os discos de cada nó com o uso, a saúde e o desgaste, o SMART e as partições de um disco, e os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios com o tamanho, o livre, os discos e o armazenamento ligado.
- **FR-002**: `proxmox disk init` e `proxmox disk wipe` devem inicializar um disco vazio com GPT e limpar um disco que já foi usado, com plano, a recusa de disco em uso e de disco do sistema, e o caminho digitado para limpar.
- **FR-003**: `proxmox disk pool create` deve criar um grupo LVM, um pool LVM-thin, um pool ZFS (com nível, compressão e ashift) ou um diretório (ext4 ou xfs) sobre discos sem uso, registrando o armazenamento por padrão, com a validação da quantidade de discos por nível.
- **FR-004**: `proxmox disk pool remove` deve remover um pool com o nome digitado, opcionalmente tirando o armazenamento registrado e limpando os discos, e recusar quando o armazenamento guarda disco de alguma máquina.
- **FR-005**: A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{disks,disks/detail,disk-pools,disk-pools/detail}`, aceitar as quatro escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_disks` (leitura) e `proxmox_disks_action` (inicializar disco e criar pool, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem limpar disco nem remover pool.
- **FR-007**: A web deve mostrar a seção Discos na página do Proxmox, com a lista de discos, o detalhe com SMART, os pools, e as ações de inicializar, criar pool, limpar e remover.
- **FR-008**: A aba Proxmox da TUI deve ter a tela dos discos e dos pools, com o detalhe e as mesmas ações, cada uma com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o disco, o pool, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: todo plano e toda confirmação que toca um disco mostra o caminho, o modelo, o número de série e o tamanho, para o operador não errar de disco; o caminho sozinho nunca basta.
- **NFR-003**: nenhuma ação toca num disco em uso nem no disco do sistema; limpar um disco e remover um pool pedem o nome digitado, que o MCP não tem; um pool cujo armazenamento guarda disco de máquina nunca é removido.
- **NFR-004**: paridade: o teste de paridade cobre os commands de `proxmox disk` nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Disco do sistema (o que guarda a raiz, o boot ou o pool do sistema do
  nó): marcado na leitura e recusado em inicializar, limpar e criar pool,
  com nenhuma opção que mude isso.
- Disco em uso (partições, LVM, ZFS, montado, RAID, Ceph, mapeador de
  dispositivos): recusado em inicializar e em criar pool; limpar recusa
  quando há dono ativo (pool, grupo de volumes, montagem) e manda remover o
  pool antes.
- Caminho que é partição (`/dev/sda1`, `/dev/nvme0n1p1`): recusado nas
  ações de disco inteiro.
- Caminho instável: `/dev/sdX` pode mudar entre reinícios; o plano mostra o
  modelo, o número de série e o tamanho, e a execução confere que o disco
  ainda é o mesmo do plano.
- Disco sem SMART (USB, controladora RAID, disco virtual): a leitura diz
  que a saúde não é informada, sem falhar.
- Nome de pool: letras, números, `-`, `_` e `.`, começando por letra; o
  mesmo nome não pode existir como pool nem como armazenamento.
- ZFS: quantidade de discos por nível; discos de tamanhos diferentes geram
  aviso; `ashift` de 9 a 16, padrão 12; compressão padrão `on`.
- LVM e LVM-thin: um disco por pool; diretório: um disco, `ext4` ou `xfs`.
- Remover pool: recusado quando o armazenamento registrado sobre ele guarda
  disco de máquina ou de contêiner; com `--cleanup-disks` os discos ficam
  vazios, e o plano avisa.
- Limpar disco por token de API: o Proxmox recusa todo token nessa rota; a
  execução vale só pela conexão local (DEC-009).
- Nó offline: a lista traz os outros nós e avisa.
- Token sem `Sys.Audit` para ler ou sem `Sys.Modify` para mudar (e
  `Datastore.Allocate` para registrar o armazenamento): a ação falha com a
  permissão que falta.
- Rota que não serve a um token: o lote 1 confere nos fontes; se alguma
  exigir `root@pam`, a ação vale só pela conexão local e a spec registra.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0104 é a base: transporte,
conexões, a leitura dos nós e dos armazenamentos, o registro de
armazenamento da spec 0100 e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/disks.ts`: a leitura dos discos, do SMART e dos pools, a
  marca de disco do sistema, e os planos e a execução de inicializar,
  limpar, criar pool e remover pool, com as proteções.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox disk` e
  `proxmox disk pool`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura `/disks`, `/disks/detail`, `/disk-pools` e
`/disk-pools/detail`. As quatro escritas são operações em
`POST /api/v1/operations`, como as outras do Proxmox. Não há rota de
escrita própria: nenhum dado desta spec é segredo.

#### Views e experiência

Web: `DiskSection`, `DiskPoolDialog`, `DiskInitDialog`, `DiskWipeDialog` e
`DiskPoolRemoveDialog` em `web/src/modules/proxmox/`, ligados em
`ProxmoxPage`. TUI: `shared/tui/proxmox-disks.ts`, ligado em
`shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Inicializar, limpar, criar pool e remover pool devolvem uma tarefa do
Proxmox. O command acompanha cada uma como as outras operações longas do
módulo.

#### Estrutura de arquivos

```text
shared/proxmox/disks.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-disks}.ts
shared/tests/proxmox-{disks,disks-write,disks-api,disks-mcp}.test.ts
shared/tests/tui-proxmox-disks.test.ts
web/src/modules/proxmox/{DiskSection,DiskPoolDialog,DiskInitDialog}.tsx
web/src/modules/proxmox/{DiskWipeDialog,DiskPoolRemoveDialog}.tsx
web/src/modules/proxmox/disks-messages.ts
web/tests/modules/proxmox-disks.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Os discos e os pools vivem no nó do Proxmox.

#### Estados e transições

Um disco está sem uso, em uso (com o dono) ou é do sistema. Uma ação passa
por plano, confirmação, tarefa do Proxmox e resultado.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Discos na página do Proxmox, na web, e a tela dos discos na
aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, cluster, backups, agendamentos, imagens, arquivos de cloud-init e a seção Discos, com os discos e os pools |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos discos |

#### Fluxo de informação e navegação

`/proxmox` → Discos → linha do disco → detalhe com SMART → Inicializar ou
Limpar → plano → confirmação → progresso → resultado → lista nova. Discos →
Criar pool → tipo, nome e discos → plano → progresso → resultado. Pool →
Remover → plano com as máquinas → nome digitado → resultado. Na TUI: tecla
→ lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Discos —
  **Destino**: a seção Discos de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Criar pool: o tipo (LVM, LVM-thin, ZFS ou diretório, em cartões com uma
  frase que diz para que serve cada um), o nó, o nome, os discos (só os sem
  uso, cada um com o modelo, o número de série e o tamanho) e o toggle de
  registrar o armazenamento. ZFS: o nível, a compressão e o ashift.
  Diretório: o sistema de arquivos.
- Inicializar: ação do disco vazio, com o plano.
- Limpar: ação independente do disco, com o plano que mostra as partições e
  o campo que pede o caminho do disco digitado.
- Remover pool: ação independente, com o plano que mostra as máquinas, os
  toggles de tirar o armazenamento e de limpar os discos, e o campo que
  pede o nome digitado.

#### Composição e disposição

A seção Discos fica depois da de armazenamento. Em cima, os pools por tipo,
em cartões com o medidor do livre. Embaixo, os discos num `DataGrid` em
largura total com a coluna ID (o caminho do disco). O detalhe abre num
painel na mesma tela, com os atributos do SMART em tabela e os números em
fonte mono. Em 390 px a tabela vira cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor) e os do módulo Proxmox das specs 0091 a 0104
(`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, disco sem SMART, sem disco livre, disco em uso, disco do sistema,
plano, plano recusado, executando, erro do Proxmox e resultado. A saúde e o
uso têm símbolo, cor e palavra. A linha da tabela é link por mouse e
teclado, e o motivo de uma ação desligada fica ligado ao controle.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Discos — Tarefa: T029
- **consultar**: a linha do disco é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de pool, aberto pelo botão de criar da seção, e a ação de inicializar disco — Tarefa: T030
- **apagar**: ações de exclusão do pool e de limpeza do disco, independentes, que confirmam a consequência antes de executar — Tarefa: T031

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-005 e FR-006.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0104: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-disks.test.ts` | Passed: `bun test shared/tests/proxmox-disks.test.ts` com 25 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-002 | AC-005, AC-006, AC-011 | Unidade | `shared/tests/proxmox-disks-write.test.ts` | Passed: `bun test shared/tests/proxmox-disks-write.test.ts` com 61 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-003 | AC-007, AC-008, AC-009, AC-011 | Unidade | `shared/tests/proxmox-disks-write.test.ts` | Passed: `bun test shared/tests/proxmox-disks-write.test.ts` com 61 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-004 | AC-010, AC-011, AC-019, AC-022 | Unidade | `shared/tests/proxmox-disks-write.test.ts` | Passed: `bun test shared/tests/proxmox-disks-write.test.ts` com 61 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-005 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-disks-api.test.ts` | Passed: `bun test shared/tests/proxmox-disks-api.test.ts` com 19 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-disks-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-disks-mcp.test.ts` com 16 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-007 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-disks.test.tsx` | Passed: `bun test web/tests/modules/proxmox-disks.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-disks.test.ts` | Passed: `bun test shared/tests/tui-proxmox-disks.test.ts` com 38 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-disks.test.ts` | Passed: `bun test shared/tests/proxmox-disks.test.ts` com 25 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| NFR-002 | AC-005, AC-006, AC-007, AC-019, AC-022 | Unidade | `shared/tests/proxmox-disks-write.test.ts` | Passed: `bun test shared/tests/proxmox-disks-write.test.ts` com 61 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| NFR-003 | AC-005, AC-006, AC-010, AC-011, AC-013, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023 | Unidade | `shared/tests/proxmox-disks-write.test.ts` | Passed: `bun test shared/tests/proxmox-disks-write.test.ts` com 61 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-disks-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-disks-mcp.test.ts` com 16 casos e 0 falhas; `bun run validate` com 4888 passando e 0 falhas em 27/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disks.test.ts shared/tests/proxmox-disks-write.test.ts shared/tests/proxmox-disks-api.test.ts shared/tests/proxmox-disks-mcp.test.ts web/tests/modules/proxmox-disks.test.tsx shared/tests/tui-proxmox-disks.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar os discos de cada nó) em `shared/tests/proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (ler a saúde de um disco) em `shared/tests/proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (listar os pools de armazenamento do nó) em `shared/tests/proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (inicializar um disco vazio) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (limpar um disco que já foi usado) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (criar um grupo lvm ou um pool lvm-thin) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (criar um pool zfs) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (criar um diretório) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (remover um pool) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-disks-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (discos e pools pela api do serviço) em `shared/tests/proxmox-disks-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de disco pela api) em `shared/tests/proxmox-disks-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros) em `shared/tests/proxmox-disks-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de discos no mcp) em `shared/tests/proxmox-disks-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: inicializar e criar, com plano por padrão) em `shared/tests/proxmox-disks-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: o que não existe, edições e paridade) em `shared/tests/proxmox-disks-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: discos e pools na página do proxmox) em `web/tests/modules/proxmox-disks.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: inicializar, criar pool, limpar e remover) em `web/tests/modules/proxmox-disks.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-004, FR-007, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-disks.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: discos e pools) em `shared/tests/tui-proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-disks.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: inicializar, criar pool, limpar e remover) em `shared/tests/tui-proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-004, FR-008, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-disks.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-disks.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-disks.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura dos discos de cada nó com o uso, a saúde e a marca de disco do sistema, do SMART e das partições, e dos pools LVM, LVM-thin, ZFS e diretório com o armazenamento ligado em `shared/proxmox/disks.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-011, AC-014, AC-017, AC-020, AC-023, US-001, FR-001, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-011","AC-014","AC-017","AC-020","AC-023","US-001","FR-001","NFR-001"],"files":["shared/proxmox/disks.ts"],"commands":[{"run":"bun test shared/tests/proxmox-disks.test.ts shared/tests/proxmox-disks-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução de inicializar e limpar disco e de criar e remover pool, com a validação por tipo e por nível, a identificação do disco no plano e as proteções de disco em uso, de disco do sistema e de pool com disco de máquina, em `shared/proxmox/disks.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/disks.ts"],"commands":[{"run":"bun test shared/tests/proxmox-disks.test.ts shared/tests/proxmox-disks-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands de `proxmox disk` (`list`, `show`, `init`, `wipe`) e de `proxmox disk pool` (`list`, `show`, `create`, `remove`) em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-019, AC-022, US-002, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-019","AC-022","US-002","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-disks.test.ts shared/tests/proxmox-disks-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura de discos e de pools em `shared/service/api/routes/proxmox.ts`, aceitar as quatro escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-004, AC-005, AC-006, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-004","AC-005","AC-006","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-001","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-disks-api.test.ts shared/tests/proxmox-disks-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_disks` e `proxmox_disks_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-005, AC-006, AC-010, AC-011, AC-013, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disks-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-005","AC-006","AC-010","AC-011","AC-013","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-disks-api.test.ts shared/tests/proxmox-disks-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem dos discos em `DataGrid` em largura total com a coluna ID, a linha como link que abre o painel de detalhe do disco com o SMART, e os pools por tipo com medidor, em `web/src/modules/proxmox/DiskSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001"],"files":["web/src/modules/proxmox/DiskSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-disks.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar o formulário de criar pool (LVM, LVM-thin, ZFS e diretório) e a ação de inicializar disco em `web/src/modules/proxmox/DiskPoolDialog.tsx` e `DiskInitDialog.tsx`, com story — Refs: AC-004, AC-005, AC-006, AC-007, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-005","AC-006","AC-007","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002","NFR-003"],"files":["web/src/modules/proxmox/DiskPoolDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-disks.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar as ações de apagar, que removem um pool e limpam um disco com o nome digitado, em `web/src/modules/proxmox/DiskPoolRemoveDialog.tsx` e `DiskWipeDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/disks-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-005, AC-006, AC-010, AC-011, AC-013, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-disks.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-005","AC-006","AC-010","AC-011","AC-013","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-003"],"files":["web/src/modules/proxmox/DiskPoolRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/disks-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-disks.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela dos discos e dos pools na TUI em `shared/tui/proxmox-disks.ts`, com o detalhe, os formulários e as confirmações digitadas, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-004, AC-005, AC-006, AC-007, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-disks.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-004","AC-005","AC-006","AC-007","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-disks.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-disks.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-disks-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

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

- Specs 0090 a 0104 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.118`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Apagar o disco errado → o disco do sistema nunca é tocado; disco em uso é
  recusado; o plano mostra modelo, número de série e tamanho; limpar e
  remover pedem o nome digitado; a execução confere que o disco ainda é o
  do plano; o MCP não limpa nem remove. Cada regra tem teste.
- `/dev/sdX` trocar de disco entre o plano e a execução → a execução relê
  o disco e compara o número de série antes de enviar.
- Marca de disco do sistema errada → a regra é conservadora: na dúvida
  (uso que o SetupVibe não reconhece), o disco é tratado como em uso.
- Rota que não serve a um token ou privilégio diferente da documentação →
  o lote 1 confere nos fontes e registra, como a DEC-008 da spec 0103.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` em `/` para ler os discos,
  `Sys.Modify` para mudar e `Datastore.Allocate` em `/storage` para
  registrar o armazenamento. A lista vem da documentação; os lotes 1 e 5
  conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre discos físicos, SMART, GPT, limpar, e pools
  LVM, LVM-thin, ZFS e diretório. Ceph, iSCSI, dRAID, cache e log do ZFS,
  trocar disco, ampliar pool, scrub e testes de SMART ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: o disco do sistema nunca é inicializado, limpo nem usado num
  pool, em nenhuma superfície e com nenhuma opção. Não existe `--force`
  para isso.
- **DEC-004**: o MCP lê, inicializa disco vazio e cria pool, com `dry_run`
  verdadeiro por padrão e `confirm: true`; não limpa disco, não remove pool
  e não tem `cleanup_disks`.
- **DEC-005**: limpar um disco pede `--confirm <caminho>` e remover um pool
  pede `--confirm-name <nome>`; `--yes` sozinho não basta.
- **DEC-006**: os commands ficam sob `proxmox disk` (`list`, `show`,
  `init`, `wipe`) e `proxmox disk pool` (`list`, `show`, `create`,
  `remove`), com `--kind` entre `lvm`, `lvmthin`, `zfs` e `directory`. No
  MCP há duas tools: `proxmox_disks` (leitura, com `resource`) e
  `proxmox_disks_action` (com `resource` e `action`).
- **DEC-007**: criar pool registra o armazenamento por padrão
  (`add_storage`), e `--no-storage` desliga.
- **DEC-008**: na web os discos ganham uma seção na página do Proxmox, sem
  rota nova.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-storage`):
  a rota `wipedisk` não declara permissão, e o Proxmox recusa todo token,
  inclusive os de `root@pam`. Limpar um disco executa só pela conexão
  local; por token o plano sai com o aviso e a execução é recusada com o
  comando do nó. As outras rotas servem a um token com `Sys.Audit` (ler) e
  `Sys.Modify` (mudar), mais `Datastore.Allocate` em `/storage` para
  registrar ou tirar o armazenamento. O ZFS reserva nomes (`mirror`,
  `raidz`, `spare`, `draid` e `log` no começo), e eles são recusados.
  O nível `single` aceita um disco só. Um nome que já existe como
  armazenamento é recusado mesmo em outro nó. O pool do sistema (`pve`,
  `rpool` ou o que divide disco com ele, incluído o `local-lvm` padrão)
  nunca é removido. Um disco entregue inteiro a uma máquina conta como em
  uso. O desgaste sai como o que já foi gasto, em porcentagem. O Proxmox
  não informa o disco de um diretório: ele só aparece quando um único
  serve, marcado como deduzido.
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
| 2026-12-27 | 8 | Estimativa inicial: leitura dos discos e do SMART, inicializar e limpar disco, e criar e remover pools LVM, LVM-thin, ZFS e diretório, com proteções fortes contra perda de dados, nas cinco superfícies, sem tabela nova. |
