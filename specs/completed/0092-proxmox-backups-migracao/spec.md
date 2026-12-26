# Especificação integrada: Proxmox VE: backups, restauração e migração de VMs e contêineres

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0092 |
| Slug | 0092-proxmox-backups-migracao |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-25 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 e 0091 com backups, restauração e migração: dois módulos de lógica novos, cinco commands, uma rota de leitura, quatro tools do MCP, seção nova na web com mockup e Storybook, painel novo na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmnpj |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Backups e ação Migrar na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 e 0091 entregaram o Proxmox VE no SetupVibe 2 com leitura,
energia, snapshots, clone e remoção. Um snapshot fica no mesmo
armazenamento da máquina e some com ela; para guardar uma cópia fora, trazer
uma máquina de volta de um backup ou mover uma VM para outro nó antes de uma
manutenção, o operador ainda precisa abrir a interface do Proxmox. O Luiz
pediu em 23/12/2026 o "suport total para manipulação do proxmox tanto por
api quando local" e "tudo que for possivel fazer"; a 0091 deixou backups e
migração para esta spec.

#### Resultado desejado

O operador lista os backups do servidor, cria o backup de uma VM ou de um
contêiner, restaura num ID novo ou por cima de um guest desligado, apaga o
backup que não serve mais e migra um guest para outro nó do cluster, sempre
com plano antes e, quando há perda de dado, com a confirmação digitada. Tudo
existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado.

#### Métricas de sucesso

- Um backup é criado e restaurado num ID novo sem abrir a interface do
  Proxmox.
- Nenhuma ação que apaga dado roda sem o volume ou o ID digitado, em
  nenhuma superfície.
- Uma VM ligada muda de nó com o plano mostrando origem, destino e modo.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 e 0091 em 25/12/2026:
  `shared/proxmox/transport.ts` faz `get`, `create`, `delete` e erros com
  causa; `shared/proxmox/actions.ts` tem a trava por conexão
  (`withConnectionLock`) e a espera do UPID (`waitForTask`);
  `shared/proxmox/snapshots.ts` tem `sendTask`, que envia a escrita e
  devolve `{ upid, exitStatus }`; `shared/proxmox/lifecycle.ts` lê o
  próximo ID livre e valida o ID; `shared/proxmox/resources.ts` lê nós,
  guests e armazenamentos.

#### Fontes e contexto consultados

- `specs/completed/0090-proxmox-base/spec.md`,
  `specs/completed/0091-proxmox-snapshots-clone-remocao/spec.md` e os
  relatórios dos lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/routes/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): conteúdo de um armazenamento em
  `GET /nodes/{node}/storage/{storage}/content` (parâmetros `content` e
  `vmid`; cada item traz `volid`, `vmid`, `ctime`, `size`, `format`,
  `notes` e `protected`); backup em `POST /nodes/{node}/vzdump` (`vmid`,
  `storage`, `mode`, `compress`, `notes-template`, `protected`); remoção
  em `DELETE /nodes/{node}/storage/{storage}/content/{volume}`;
  restauração de VM em `POST /nodes/{node}/qemu` (`vmid`, `archive`,
  `storage`, `force`) e de contêiner em `POST /nodes/{node}/lxc` (`vmid`,
  `ostemplate`, `restore`, `storage`, `force`); migração em
  `GET|POST /nodes/{node}/qemu/{vmid}/migrate` (`target`, `online`,
  `with-local-disks`, `targetstorage`; a leitura devolve `allowed_nodes`,
  `not_allowed_nodes` e `local_disks`) e
  `POST /nodes/{node}/lxc/{vmid}/migrate` (`target`, `restart`,
  `target-storage`). As escritas devolvem um UPID.
- `pvesh get|create|delete <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: backups, restauração e migração ficam nesta spec; agendamento de
  backups, console, armazenamento, redes e cluster vão para as seguintes
  (DEC-001).
- Confirmação: ação que apaga dado pede o volume ou o ID digitado, e
  `--yes` não a substitui (DEC-002).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Backups de VM e de contêiner: listar, criar, restaurar e apagar.
- Migração de VM e de contêiner entre nós do mesmo cluster.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Agendamento de backups (jobs do cluster), retenção e verificação no
  Proxmox Backup Server.
- Mudar a proteção ou as notas de um backup existente.
- Restauração de arquivos avulsos de dentro de um backup.
- Migração entre clusters diferentes e replicação.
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
- PR-004: ação que apaga dado pede a confirmação digitada.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Guardar uma cópia fora da máquina (P1)

Como operador, quero ver os backups do servidor e criar o backup de uma VM
antes de uma mudança grande, para que a cópia sobreviva à própria máquina.

**Por que P1**: sem backup, o resto do módulo não protege contra a perda do
armazenamento.
**Teste independente**: `backup create 100 --storage local --yes` devolver o
volume novo e ele aparecer em `backup list --vmid 100`.
**Requisitos**: FR-001, FR-002, NFR-002

#### US-002 — Trazer de volta e limpar backups (P1)

Como operador, quero restaurar um backup num ID novo ou por cima de uma
máquina desligada e apagar o backup velho, digitando o que será perdido,
para que recuperar e limpar não dependam da interface do Proxmox.

**Por que P1**: backup que não se restaura não serve.
**Teste independente**: `backup restore <volume> --dry-run` mostrar o próximo
ID livre e `backup remove <volume> --yes` recusar sem `--confirm`.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-002

#### US-003 — Mover um guest para outro nó (P2)

Como operador, quero migrar uma VM para outro nó do cluster, para esvaziar
um nó antes de uma manutenção.

**Por que P2**: só existe em cluster, que é o caso menos comum.
**Teste independente**: `guest migrate 100 --target pve2 --dry-run` mostrar
origem, destino e o modo online.
**Requisitos**: FR-005, NFR-002

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as quatro tools novas aparecem no MCP e a seção
Backups aparece na web e na aba Proxmox da TUI.
**Requisitos**: FR-006, FR-007, FR-008, FR-009, NFR-001, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Lista de backups de todos os armazenamentos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Backups do servidor

  Scenario: backups de dois armazenamentos
    Given os armazenamentos "local" e "pbs" com conteúdo de backup
    When o operador roda "proxmox backup list --json"
    Then a saída traz, por backup, volume, armazenamento, nó, vmid, tipo, data, tamanho, notas e se está protegido
    And as requisições foram GET /nodes/pve1/storage/local/content e GET /nodes/pve1/storage/pbs/content com content igual a backup
```

#### AC-002 — Filtros e lista vazia de backups

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Filtros da lista

  Scenario: por guest
    When o operador roda "proxmox backup list --vmid 100"
    Then só aparecem os backups da VM 100, do mais novo para o mais antigo

  Scenario: por armazenamento
    When o operador roda "proxmox backup list --storage pbs"
    Then só o armazenamento "pbs" é consultado

  Scenario: sem backup
    When nenhum armazenamento tem backup
    Then a saída diz que não há backup e o command termina com 0
```

#### AC-003 — Criar backup com plano e espera da tarefa

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-003
Feature: Criar backup

  Scenario: plano
    When o operador roda "proxmox backup create 100 --dry-run"
    Then o plano mostra o guest, o nó, o armazenamento escolhido, o modo "snapshot" e a compressão "zstd", sem requisição de escrita

  Scenario: execução
    When o operador roda "proxmox backup create 100 --storage local --yes"
    Then o command envia POST /nodes/pve1/vzdump com vmid 100, storage, mode e compress
    And acompanha o UPID até a tarefa parar e devolve o volume do backup novo
```

#### AC-004 — Validação ao criar backup

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: Entrada inválida ao criar backup

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox backup create <vmid> <opção> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | vmid | opção               | motivo                                            |
      | 999  |                     | o guest 999 não existe                            |
      | 100  | --storage ssd       | o armazenamento "ssd" não aceita backups          |
      | 100  | --storage sumiu     | o armazenamento "sumiu" não existe neste nó       |
      | 100  | --mode rapido       | o modo é snapshot, suspend ou stop                |
      | 100  | --compress brotli   | a compressão é zstd, gzip, lzo ou none            |
```

#### AC-005 — Opções do backup e tarefa que passa do tempo

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-005
Feature: Opções do backup

  Scenario: modo, notas e proteção
    When o operador roda "proxmox backup create 101 --mode stop --compress gzip --notes 'antes da troca' --protected --yes"
    Then a requisição leva mode stop, compress gzip, notes-template e protected 1

  Scenario: sem armazenamento informado
    Given um único armazenamento que aceita backups no nó do guest
    Then esse armazenamento é o escolhido, e com mais de um o command pede "--storage"

  Scenario: tarefa que passa do tempo
    When a tarefa não termina no tempo de "--timeout"
    Then o command falha dizendo que o backup continua no Proxmox e mostra o UPID
```

#### AC-006 — Apagar backup com confirmação pelo volume

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-006
Feature: Apagar backup

  Scenario: plano
    When o operador roda "proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run"
    Then o plano mostra o guest, a data, o tamanho e o aviso de que não há volta

  Scenario: execução
    When o operador repete com "--confirm" igual ao volume
    Then o command envia DELETE /nodes/pve1/storage/local/content/<volume> e espera a tarefa
```

#### AC-007 — Recusas ao apagar backup

**Cobre**: US-002, FR-003, NFR-001, NFR-002

```gherkin
@US-002 @FR-003 @NFR-001 @NFR-002 @AC-007
Feature: Apagar recusado

  Scenario: backup protegido
    When o operador tenta apagar um backup marcado como protegido
    Then o command falha dizendo para tirar a proteção no Proxmox antes e nada é enviado

  Scenario: sem a confirmação
    When o operador roda "proxmox backup remove <volume> --yes"
    Then o command falha pedindo "--confirm <volume>" e nada é enviado

  Scenario: volume que não existe
    Then o command falha dizendo que o backup não existe naquele armazenamento
```

#### AC-008 — Restaurar backup num ID novo

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-008
Feature: Restaurar como guest novo

  Scenario: plano com o próximo ID livre
    Given GET /cluster/nextid devolve 105
    When o operador roda "proxmox backup restore <volume da VM 100> --dry-run"
    Then o plano mostra o backup, o ID de destino 105, o nó e o armazenamento de destino

  Scenario: VM
    When o operador confirma com "--yes"
    Then o command envia POST /nodes/pve1/qemu com vmid 105, archive e storage
    And espera a tarefa por até 1800 segundos e devolve o guest novo

  Scenario: contêiner
    When o volume é de um contêiner
    Then o command envia POST /nodes/pve1/lxc com vmid, ostemplate, restore 1 e storage
```

#### AC-009 — Restaurar por cima de um guest existente

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-009
Feature: Restaurar sobrescrevendo

  Scenario: plano avisa da perda
    When o operador roda "proxmox backup restore <volume> --vmid 102 --force --dry-run"
    Then o plano diz que os discos atuais da VM 102 serão substituídos pelos do backup

  Scenario: execução confirmada
    When o operador repete com "--confirm 102" e a VM 102 está desligada
    Then a requisição leva vmid 102, archive e force 1

  Scenario: sem "--force"
    When o ID de destino já existe e "--force" não foi passado
    Then o command falha dizendo que o ID está em uso e como sobrescrever
```

#### AC-010 — Recusas da restauração

**Cobre**: US-002, FR-004, NFR-001, NFR-002

```gherkin
@US-002 @FR-004 @NFR-001 @NFR-002 @AC-010
Feature: Restauração recusada

  Scenario Outline: nada é enviado
    When o operador roda "proxmox backup restore <volume> <opções>"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | opções                          | motivo                                          |
      | --vmid 100 --force --confirm 100 | desligue a VM 100 antes de restaurar por cima  |
      | --vmid 102 --force --yes        | falta "--confirm 102"                           |
      | --vmid 102 --force --confirm 100 | a confirmação não confere com o ID de destino  |
      | --vmid 99 --yes                 | o ID vai de 100 a 999999999                     |
      | --vmid 103 --force --confirm 103 | o backup é de VM e o ID 103 é de um contêiner  |
```

#### AC-011 — Backups pelo transporte local

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @FR-004 @AC-011
Feature: Backups com pvesh

  Scenario: mesmos caminhos no próprio nó
    Given a conexão local "no"
    When o operador lista, cria, restaura e apaga um backup
    Then o transporte roda "pvesh get /nodes/pve1/storage/local/content", "pvesh create /nodes/pve1/vzdump", "pvesh create /nodes/pve1/qemu" e "pvesh delete /nodes/pve1/storage/local/content/<volume>"
    And cada UPID é acompanhado pelo pvesh até a tarefa parar
```

#### AC-012 — Plano da migração com as condições do Proxmox

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Plano da migração

  Scenario: VM ligada
    Given GET /nodes/pve1/qemu/100/migrate diz que pve2 é permitido e que não há disco local
    When o operador roda "proxmox guest migrate 100 --target pve2 --dry-run"
    Then o plano mostra origem pve1, destino pve2, o modo "online" por a VM estar ligada e os discos
    And nenhuma requisição de escrita é feita

  Scenario: disco local
    Given a VM tem disco em armazenamento local
    Then o plano diz que os discos locais serão copiados e pede "--with-local-disks"
```

#### AC-013 — Migração executada

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-013
Feature: Migrar

  Scenario: VM ligada
    When o operador roda "proxmox guest migrate 100 --target pve2 --yes"
    Then o command envia POST /nodes/pve1/qemu/100/migrate com target pve2 e online 1
    And espera a tarefa por até 1800 segundos e devolve o nó novo do guest

  Scenario: VM desligada com armazenamento de destino
    When o operador roda "proxmox guest migrate 102 --target pve2 --target-storage local-lvm --yes"
    Then a requisição leva target e targetstorage, sem online

  Scenario: contêiner ligado
    When o operador roda "proxmox guest migrate 101 --target pve2 --yes"
    Then o command envia POST /nodes/pve1/lxc/101/migrate com restart 1 e o plano avisa que o contêiner reinicia
```

#### AC-014 — Recusas da migração

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-014
Feature: Migração recusada

  Scenario Outline: nada é enviado
    When o operador roda "proxmox guest migrate <vmid> <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | vmid | opções          | motivo                                              |
      | 100  |                 | falta o nó de destino                               |
      | 100  | --target pve1   | o guest já está no nó pve1                          |
      | 100  | --target pve9   | o nó pve9 não existe neste cluster                  |
      | 100  | --target pve3   | o nó pve3 está offline                              |
      | 104  | --target pve2   | a VM tem disco local: use "--with-local-disks"      |

  Scenario: servidor sem cluster
    When a conexão tem um nó só
    Then o command falha dizendo que a migração precisa de um cluster com outro nó
```

#### AC-015 — Rota de backups na API do serviço

**Cobre**: US-004, FR-001, FR-006

```gherkin
@US-004 @FR-001 @FR-006 @AC-015
Feature: Leitura de backups pela API

  Scenario: lista
    When o cliente chama GET /api/v1/proxmox/casa/backups
    Then recebe a mesma lista de "proxmox backup list --json"

  Scenario: filtros
    When o cliente chama a rota com vmid 100 e storage "local"
    Then recebe só os backups da VM 100 nesse armazenamento

  Scenario: ações pela rota de operações
    When o cliente envia POST /api/v1/operations com o command "proxmox backup create"
    Then a operação roda o command registrado, com plano e eventos
```

#### AC-016 — Erros da rota de backups

**Cobre**: US-004, FR-006, NFR-002

```gherkin
@US-004 @FR-006 @NFR-002 @AC-016
Feature: Erros da API

  Scenario Outline: resposta com causa legível
    When o cliente chama a rota de backups com <situação>
    Then recebe <status> e o erro <código>

    Examples:
      | situação                  | status | código               |
      | sem sessão nem chave      | 401    | session_required     |
      | conexão que não existe    | 404    | connection_not_found |
      | vmid que não é número     | 400    | invalid_argument     |
      | servidor inalcançável     | 502    | unreachable          |
```

#### AC-017 — OpenAPI e catálogo de operações dos backups

**Cobre**: US-004, FR-006, NFR-001

```gherkin
@US-004 @FR-006 @NFR-001 @AC-017
Feature: Contrato da API

  Scenario: documento OpenAPI
    When o cliente lê o documento OpenAPI do serviço
    Then ele descreve GET /api/v1/proxmox/{connection}/backups

  Scenario: commands aceitos pela rota de operações
    Then o catálogo aceita "proxmox backup create", "proxmox backup remove", "proxmox backup restore" e "proxmox guest migrate"

  Scenario: confirmação exigida
    When a execução de "proxmox backup remove" ou de "proxmox backup restore" com force chega sem a opção confirm certa
    Then a API responde 400 invalid_argument antes de consumir o plano
```

#### AC-018 — Tools do MCP para backups e migração

**Cobre**: US-004, FR-001, FR-007, NFR-003

```gherkin
@US-004 @FR-001 @FR-007 @NFR-003 @AC-018
Feature: Tools novas

  Scenario: lista de tools
    When o agente lista as tools na edição "server"
    Then aparecem "proxmox_backups", "proxmox_backup_action", "proxmox_backup_restore" e "proxmox_guest_migrate"

  Scenario: leitura
    When o agente chama proxmox_backups com vmid 100
    Then recebe a mesma lista de "proxmox backup list --vmid 100 --json"
```

#### AC-019 — Ações destrutivas de backup pelo MCP

**Cobre**: US-004, FR-003, FR-004, FR-007, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-007 @NFR-001 @AC-019
Feature: Confirmação no MCP

  Scenario: plano por padrão
    When o agente chama proxmox_backup_action com action "remove" e o volume
    Then recebe o plano, sem requisição de escrita

  Scenario: apagar exige o volume
    When o agente repete com dry_run falso e sem confirm_name igual ao volume
    Then a tool recusa a chamada

  Scenario: restaurar por cima exige o ID
    When o agente chama proxmox_backup_restore com force, dry_run falso e sem confirm_name igual ao vmid
    Then a tool recusa a chamada
```

#### AC-020 — MCP por HTTP e edições sem Proxmox para os backups

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-020
Feature: Alcance das tools novas

  Scenario: HTTP
    When um cliente lista as tools pelo MCP HTTP do serviço
    Then as quatro tools novas aparecem, iguais às do stdio

  Scenario: edição sem Proxmox
    When o servidor MCP roda na edição "macos", "windows" ou "wsl"
    Then nenhuma das quatro tools é registrada
```

#### AC-021 — Seção Backups na web

**Cobre**: US-004, FR-002, FR-008

```gherkin
@US-004 @FR-002 @FR-008 @AC-021
Feature: Backups na web

  Scenario: lista na página Proxmox
    When o operador abre /proxmox
    Then a seção Backups mostra a tabela com volume, guest, data, tamanho, armazenamento e proteção

  Scenario: backups de um guest
    When o operador abre /proxmox/casa/guests/100
    Then a seção Backups mostra só os da VM 100, com o botão Fazer backup

  Scenario: criar
    When o operador escolhe armazenamento, modo e compressão e confirma o plano
    Then a web envia a operação "proxmox backup create" e a lista é lida de novo

  Scenario: sem backup
    Then a seção mostra o estado vazio com o botão Fazer backup
```

#### AC-022 — Diálogos de restaurar e apagar backup na web

**Cobre**: US-004, FR-003, FR-004, FR-008, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-008 @NFR-001 @AC-022
Feature: Confirmação digitada na web

  Scenario: restaurar num ID novo
    When o operador escolhe Restaurar num backup
    Then o formulário traz o próximo ID livre e o armazenamento de destino

  Scenario: restaurar por cima
    When o operador marca Substituir o guest existente
    Then o diálogo mostra a perda e só libera o botão depois do ID digitado igual

  Scenario: apagar backup
    Then o diálogo pede o volume digitado, e num backup protegido o botão Apagar fica desabilitado com o motivo
```

#### AC-023 — Diálogo de migração e tela estreita

**Cobre**: US-004, FR-005, FR-008

```gherkin
@US-004 @FR-005 @FR-008 @AC-023
Feature: Migrar pela web

  Scenario: migrar
    When o operador abre Migrar no detalhe de uma VM
    Then o formulário lista os nós de destino permitidos e, com disco local, a opção de copiar os discos
    And ao confirmar o plano a web envia a operação "proxmox guest migrate"

  Scenario: servidor sem cluster
    Then o botão Migrar fica desabilitado com o motivo

  Scenario: tela de 390 px
    Then a tabela de backups vira lista de cartões, sem rolagem horizontal
```

#### AC-024 — Backups na aba Proxmox da TUI

**Cobre**: US-004, FR-001, FR-002, FR-009

```gherkin
@US-004 @FR-001 @FR-002 @FR-009 @AC-024
Feature: Backups na TUI

  Scenario: painel
    When o operador seleciona a VM 100 e abre os backups
    Then o painel lista data, tamanho, armazenamento e proteção de cada backup

  Scenario: criar
    When o operador cria um backup pelos campos da TUI
    Then o fluxo passa por plano, confirmação, progresso e resultado com o UPID

  Scenario: guest sem backup
    Then o painel mostra o estado vazio com a tecla de criar
```

#### AC-025 — Restaurar e apagar backup pela TUI

**Cobre**: US-004, FR-003, FR-004, FR-009, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-009 @NFR-001 @AC-025
Feature: Confirmação digitada na TUI

  Scenario: restaurar num ID novo
    Then a TUI mostra o próximo ID livre no plano e o guest novo no resultado

  Scenario: restaurar por cima
    Then a TUI pede o ID digitado antes de executar e mostra a perda

  Scenario: apagar backup
    Then a TUI pede o volume digitado, e recusa o backup protegido dizendo o motivo
```

#### AC-026 — Migração e estados na TUI

**Cobre**: US-004, FR-005, FR-009

```gherkin
@US-004 @FR-005 @FR-009 @AC-026
Feature: Migrar pela TUI

  Scenario: migrar
    When o operador migra a VM 100 para o nó pve2
    Then a TUI mostra a origem, o destino e o modo no plano e o nó novo no resultado

  Scenario: servidor sem cluster
    Then a TUI recusa a migração dizendo que precisa de outro nó

  Scenario: erro do servidor
    Then o painel de backups mostra o símbolo, a cor e a palavra do erro
```

#### AC-027 — Paridade dos commands de backup e migração

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-027
Feature: Registro de paridade

  Scenario: toda superfície
    When o teste de paridade lê o registro dos commands "proxmox backup" e "proxmox guest migrate"
    Then cada um tem rota ou operação da API, tool do MCP, tela da web e tela da TUI
    And as quatro edições com Proxmox trazem os mesmos commands
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox backup list` deve listar os backups dos armazenamentos que aceitam o conteúdo `backup`, com volume, armazenamento, nó, vmid, tipo, data, tamanho, notas e proteção, do mais novo para o mais antigo. Aceita `--vmid`, `--storage`, `--connection` e `--json`.
- **FR-002**: `proxmox backup create <vmid>` deve criar o backup pelo vzdump, com `--storage`, `--mode snapshot|suspend|stop` (padrão `snapshot`), `--compress zstd|gzip|lzo|none` (padrão `zstd`), `--notes` e `--protected`. Sem `--storage`, usa o único armazenamento de backup do nó ou pede a escolha. Mostra o plano, pede confirmação (`--yes` dispensa) e espera a tarefa por até 1800 s.
- **FR-003**: `proxmox backup remove <volume>` deve apagar o backup, com `--confirm <volume>`. Backup protegido é recusado antes de qualquer requisição.
- **FR-004**: `proxmox backup restore <volume>` deve restaurar o backup. Sem `--vmid`, o destino é o próximo ID livre do cluster. Sobre um ID existente exige `--force`, o guest desligado, o mesmo tipo do backup e `--confirm <vmid>`. `--storage` escolhe o armazenamento de destino. O tempo de espera padrão é 1800 s.
- **FR-005**: `proxmox guest migrate <vmid> --target <nó>` deve migrar a VM ou o contêiner para outro nó do cluster. O plano lê as condições do Proxmox; VM ligada migra online, contêiner ligado migra com reinício, disco local exige `--with-local-disks`, e `--target-storage` escolhe o armazenamento de destino. O tempo de espera padrão é 1800 s.
- **FR-006**: A API do serviço deve expor `GET /api/v1/proxmox/:connection/backups`, com os filtros `vmid` e `storage`, e aceitar os quatro commands novos em `POST /api/v1/operations`, descritos no OpenAPI.
- **FR-007**: O MCP deve registrar `proxmox_backups`, `proxmox_backup_action`, `proxmox_backup_restore` e `proxmox_guest_migrate`, por stdio e HTTP, nas quatro edições com Proxmox. As tools de escrita vêm com `dry_run` verdadeiro e as destrutivas exigem `confirm_name`.
- **FR-008**: A web deve mostrar a seção Backups na página Proxmox e no detalhe do guest, com criar, restaurar e apagar, e a ação Migrar no detalhe, cada uma com plano e resultado.
- **FR-009**: A aba Proxmox da TUI deve mostrar os backups do guest selecionado e oferecer criar, restaurar, apagar e migrar, com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: toda ação que apaga dado (apagar backup, restaurar por cima de um guest) exige a confirmação digitada do volume ou do ID em toda superfície; `--yes` não a substitui.
- **NFR-002**: erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; tarefa que passa do tempo informa o UPID e que ela continua no Proxmox.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Armazenamento cheio ou sem permissão de escrita: a mensagem do Proxmox
  chega inteira.
- Backup no modo `stop` desliga o guest durante a cópia: o plano avisa.
- Armazenamento do tipo Proxmox Backup Server não aceita `--compress`: a
  opção é ignorada no plano, com o motivo.
- Restauração por cima troca os discos do guest e mantém o ID; o plano
  mostra o guest atual e o backup lado a lado.
- Migração de VM com dispositivo passado direto do nó (PCI, USB): o Proxmox
  recusa e a mensagem chega inteira.
- Token sem `VM.Backup`, `Datastore.AllocateSpace`, `VM.Allocate` ou
  `VM.Migrate`: a ação falha com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 e 0091 é a base: transporte com
leitura, criação e exclusão, conexões, leitura de guests e de
armazenamentos, plano, trava por conexão, envio de tarefa e espera do UPID.

#### Arquitetura e módulos

- `shared/proxmox/backups.ts`: lista, criação pelo vzdump, remoção e
  restauração, usando `withConnectionLock` e `sendTask`.
- `shared/proxmox/migrate.ts`: leitura das condições, validação do destino,
  plano e execução.
- `shared/commands/proxmox.ts`: os cinco commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

`shared/service/api/routes/proxmox.ts` ganha a leitura de backups; as
escritas seguem pela rota de operações.

#### Views e experiência

Web: `BackupList`, `BackupForm`, `BackupRestoreDialog`,
`BackupRemoveDialog` e `MigrateDialog` em `web/src/modules/proxmox/`,
ligados em `ProxmoxPage` e `GuestDetailPage`. TUI: painel de backups e
diálogos em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job: a espera do UPID acontece dentro do command.

#### Estrutura de arquivos

```text
shared/proxmox/{backups,migrate}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/proxmox.ts
shared/tests/proxmox-{backups,migrate,backups-api,backups-mcp}.test.ts
shared/tests/tui-proxmox-backups.test.ts
web/src/modules/proxmox/{BackupList,BackupForm,BackupRestoreDialog,BackupRemoveDialog,MigrateDialog}.tsx
web/tests/modules/proxmox-backups.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Backups e guests vivem no Proxmox e são lidos a cada
chamada.

#### Estados e transições

Backup: existe ou não, protegido ou não. Guest: os estados do Proxmox; a
restauração por cima só parte de `stopped`.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: seção Backups na página Proxmox e no detalhe do guest, ação Migrar no
detalhe, e os mesmos dados e ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento e todos os backups |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, snapshots, backups dele e Migrar |
| Aba Proxmox (TUI) | os mesmos dados e ações no guest selecionado |

#### Fluxo de informação e navegação

`/proxmox` → seção Backups → Restaurar ou Apagar. `/proxmox` → detalhe do
guest → Fazer backup ou Migrar. Depois de restaurar num ID novo, a web
oferece o link do guest novo; depois de migrar, o detalhe mostra o nó novo.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: ações do detalhe do guest — **Rótulo**: Fazer backup —
  **Destino**: formulário do backup.
- **Menu**: ações do detalhe do guest — **Rótulo**: Migrar — **Destino**:
  diálogo de migração.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Fazer backup: armazenamento, modo, compressão, notas e proteção. Restaurar:
ID de destino (preenchido com o próximo livre), armazenamento e a opção de
substituir um guest existente, que pede o ID digitado. Apagar backup: campo
para digitar o volume, com o botão liberado só quando o texto confere.
Migrar: nó de destino, copiar os discos locais e armazenamento de destino.

#### Composição e disposição

Em `/proxmox` a seção Backups fica abaixo do armazenamento: tabela com
volume, guest, data, tamanho, armazenamento e proteção. No detalhe do guest
ela fica abaixo dos snapshots, só com os backups dele e o botão Fazer
backup no cabeçalho da seção. Migrar fica junto de Clonar e Remover. Em
390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (DataGrid, diálogo de plano das
operações, formulário, estado vazio) e os do módulo Proxmox da spec 0091.
Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem backup), erro do servidor, backup protegido (Apagar
desabilitado com o motivo), servidor sem cluster (Migrar desabilitado com o
motivo) e tarefa em andamento. Ações com nome acessível, foco visível e
diálogo com foco preso.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (volume do backup) na seção Backups — Tarefa: T034
- **consultar**: a linha do backup é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T038
- **criar**: formulário de criação do backup — Tarefa: T035
- **editar**: o que se edita aqui é o guest, pela ação de edição que o atualiza a partir do backup, com o botão de atualizar liberado depois do ID digitado; backup não se altera — Tarefa: T036
- **apagar**: ação de exclusão do backup, independente, com o volume digitado — Tarefa: T037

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
código. O transporte é injetado, como nas specs 0090 e 0091: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-011, AC-015, AC-018, AC-024 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-003, AC-004, AC-005, AC-011, AC-021, AC-024 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-006, AC-007, AC-011, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-008, AC-009, AC-010, AC-011, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-012, AC-013, AC-014, AC-023, AC-026 | Unidade | `shared/tests/proxmox-migrate.test.ts` | Passed: `bun test shared/tests/proxmox-migrate.test.ts` com 16 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-backups-api.test.ts` | Passed: `bun test shared/tests/proxmox-backups-api.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-018, AC-019, AC-020, AC-027 | Integração | `shared/tests/proxmox-backups-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-backups-mcp.test.ts` com 15 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `web/tests/modules/proxmox-backups.test.tsx` | Passed: `bun test web/tests/modules/proxmox-backups.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| FR-009 | AC-024, AC-025, AC-026 | Componente | `shared/tests/tui-proxmox-backups.test.ts` | Passed: `bun test shared/tests/tui-proxmox-backups.test.ts` com 44 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-006, AC-007, AC-009, AC-010, AC-017, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-004, AC-005, AC-007, AC-010, AC-013, AC-014, AC-016 | Unidade | `shared/tests/proxmox-backups.test.ts` | Passed: `bun test shared/tests/proxmox-backups.test.ts` com 46 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-018, AC-020, AC-027 | Integração | `shared/tests/proxmox-backups-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-backups-mcp.test.ts` com 15 casos e 0 falhas; `bun run validate` com 2503 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups.test.ts shared/tests/proxmox-migrate.test.ts shared/tests/proxmox-backups-api.test.ts shared/tests/proxmox-backups-mcp.test.ts web/tests/modules/proxmox-backups.test.tsx shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: 4 histórias, 27 cenários, 9 requisitos funcionais e 3 não funcionais conferidos pelo `gate spec` em 25/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico sem tabela nova, 27 tarefas TDD (uma por cenário), 12 de código, documentação e regressão conferidos pelo `gate tasks` em 25/12/2026.

#### Gate do Ato III — Entrega

Passed: 41 tarefas concluídas; `bun run validate` com 2503 passando, 8 ignorados e 0 falhas em 252 arquivos; `docs:coverage` em 100%; 390 capturas sem mudança; revisão visual da web em 1440, 1024 e 390 px e da TUI nos quatro tamanhos de referência registrada nos relatórios dos lotes 3 e 4, em 26/12/2026. Nenhum command rodou contra um servidor Proxmox real.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (lista de backups de todos os armazenamentos) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (filtros e lista vazia de backups) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (criar backup com plano e espera da tarefa) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (validação ao criar backup) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (opções do backup e tarefa que passa do tempo) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (apagar backup com confirmação pelo volume) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (recusas ao apagar backup) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (restaurar backup num id novo) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (restaurar por cima de um guest existente) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (recusas da restauração) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-001] Escrever o teste RED de AC-011 (backups pelo transporte local) em `shared/tests/proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-001, FR-001, FR-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (plano da migração com as condições do proxmox) em `shared/tests/proxmox-migrate.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-migrate.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (migração executada) em `shared/tests/proxmox-migrate.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-migrate.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (recusas da migração) em `shared/tests/proxmox-migrate.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-migrate.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (rota de backups na api do serviço) em `shared/tests/proxmox-backups-api.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-004, FR-001, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-004] Escrever o teste RED de AC-016 (erros da rota de backups) em `shared/tests/proxmox-backups-api.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-004, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (openapi e catálogo de operações dos backups) em `shared/tests/proxmox-backups-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (tools do mcp para backups e migração) em `shared/tests/proxmox-backups-mcp.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-001, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-004] Escrever o teste RED de AC-019 (ações destrutivas de backup pelo mcp) em `shared/tests/proxmox-backups-mcp.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-004, FR-003, FR-004, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-004] Escrever o teste RED de AC-020 (mcp por http e edições sem proxmox para os backups) em `shared/tests/proxmox-backups-mcp.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-004] Escrever o teste RED de AC-021 (seção backups na web) em `web/tests/modules/proxmox-backups.test.tsx`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-004, FR-002, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-004] Escrever o teste RED de AC-022 (diálogos de restaurar e apagar backup na web) em `web/tests/modules/proxmox-backups.test.tsx`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-004, FR-003, FR-004, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-004] Escrever o teste RED de AC-023 (diálogo de migração e tela estreita) em `web/tests/modules/proxmox-backups.test.tsx`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-004, FR-005, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-004] Escrever o teste RED de AC-024 (backups na aba proxmox da tui) em `shared/tests/tui-proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-004, FR-001, FR-002, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-backups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-004] Escrever o teste RED de AC-025 (restaurar e apagar backup pela tui) em `shared/tests/tui-proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-004, FR-003, FR-004, FR-009, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-backups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-004] Escrever o teste RED de AC-026 (migração e estados na tui) em `shared/tests/tui-proxmox-backups.test.ts`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-004, FR-005, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-backups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-004] Escrever o teste RED de AC-027 (paridade dos commands de backup e migração) em `shared/tests/proxmox-backups-mcp.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T028 [CODE] [US-001] Implementar a leitura dos backups e a criação pelo vzdump (armazenamentos que aceitam backup, filtros, validação, plano e espera do UPID) em `shared/proxmox/backups.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-007, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-018, AC-021, AC-024, US-001, FR-001, FR-002, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-007","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-018","AC-021","AC-024","US-001","FR-001","FR-002","NFR-002"],"files":["shared/proxmox/backups.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups.test.ts shared/tests/proxmox-migrate.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-002] Implementar a remoção e a restauração de backup (recusa do protegido, próximo ID, restauração por cima com o guest desligado e do mesmo tipo, plano com a perda) em `shared/proxmox/backups.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-022, AC-025, US-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-022","AC-025","US-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["shared/proxmox/backups.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups.test.ts shared/tests/proxmox-migrate.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-001] Registrar os commands `proxmox backup list|create|remove|restore` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run`, `--yes`, `--confirm` e `--timeout` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-015, AC-017, AC-018, AC-019, AC-021, AC-022, AC-024, AC-025, US-001, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-015","AC-017","AC-018","AC-019","AC-021","AC-022","AC-024","AC-025","US-001","FR-001","FR-002","FR-003","FR-004","NFR-001"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups.test.ts shared/tests/proxmox-migrate.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a migração (condições lidas do Proxmox, validação do destino, plano, online, reinício do contêiner, discos locais e espera de até 1800 s) em `shared/proxmox/migrate.ts` e o command `proxmox guest migrate` em `shared/commands/proxmox.ts` — Refs: AC-004, AC-005, AC-007, AC-010, AC-012, AC-013, AC-014, AC-016, AC-023, AC-026, US-003, FR-005, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-migrate.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-004","AC-005","AC-007","AC-010","AC-012","AC-013","AC-014","AC-016","AC-023","AC-026","US-003","FR-005","NFR-002"],"files":["shared/proxmox/migrate.ts","shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups.test.ts shared/tests/proxmox-migrate.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-004] Implementar a rota `GET /api/v1/proxmox/:connection/backups` em `shared/service/api/routes/proxmox.ts`, descrevê-la em `shared/service/api/openapi.ts` e aceitar os quatro commands em `shared/service/api/operations/catalog.ts`, com a confirmação digitada — Refs: AC-004, AC-005, AC-006, AC-007, AC-009, AC-010, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-022, AC-025, US-004, FR-006, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-004","AC-005","AC-006","AC-007","AC-009","AC-010","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-022","AC-025","US-004","FR-006","NFR-001","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts","shared/service/api/operations/catalog.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups-api.test.ts shared/tests/proxmox-backups-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-004] Registrar as quatro tools novas em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão e `confirm_name` nas destrutivas — Refs: AC-006, AC-007, AC-009, AC-010, AC-017, AC-018, AC-019, AC-020, AC-022, AC-025, AC-027, US-004, FR-007, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-backups-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-006","AC-007","AC-009","AC-010","AC-017","AC-018","AC-019","AC-020","AC-022","AC-025","AC-027","US-004","FR-007","NFR-001","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-backups-api.test.ts shared/tests/proxmox-backups-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-004] Implementar a listagem de backups com DataGrid em largura total e a coluna ID (volume do backup) em `web/src/modules/proxmox/BackupList.tsx`, com story, e os dados em `mockup/data/proxmox.ts` — Refs: AC-001, AC-002, AC-011, AC-015, AC-018, AC-021, AC-022, AC-023, AC-024, US-004, FR-008, FR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-001","AC-002","AC-011","AC-015","AC-018","AC-021","AC-022","AC-023","AC-024","US-004","FR-008","FR-001"],"files":["web/src/modules/proxmox/BackupList.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-backups.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-004] Implementar o formulário de criação do backup (armazenamento, modo, compressão, notas e proteção) em `web/src/modules/proxmox/BackupForm.tsx`, com story — Refs: AC-003, AC-004, AC-005, AC-011, AC-021, AC-022, AC-023, AC-024, US-004, FR-008, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-003","AC-004","AC-005","AC-011","AC-021","AC-022","AC-023","AC-024","US-004","FR-008","FR-002"],"files":["web/src/modules/proxmox/BackupForm.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-backups.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T036 [CODE] [US-004] Implementar o formulário de restauração, com o próximo ID livre e a ação de edição que atualiza um guest existente a partir do backup, com o botão de atualizar liberado só depois da perda descrita e do ID digitado, em `web/src/modules/proxmox/BackupRestoreDialog.tsx`, com story — Refs: AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-017, AC-019, AC-021, AC-022, AC-023, AC-025, US-004, FR-008, FR-004, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-017","AC-019","AC-021","AC-022","AC-023","AC-025","US-004","FR-008","FR-004","NFR-001"],"files":["web/src/modules/proxmox/BackupRestoreDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-backups.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T037 [CODE] [US-004] Implementar a ação de exclusão do backup, com o volume digitado e o botão desabilitado no backup protegido, em `web/src/modules/proxmox/BackupRemoveDialog.tsx`, com story — Refs: AC-006, AC-007, AC-009, AC-010, AC-011, AC-017, AC-019, AC-021, AC-022, AC-023, AC-025, US-004, FR-008, FR-003, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-006","AC-007","AC-009","AC-010","AC-011","AC-017","AC-019","AC-021","AC-022","AC-023","AC-025","US-004","FR-008","FR-003","NFR-001"],"files":["web/src/modules/proxmox/BackupRemoveDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-backups.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T038 [CODE] [US-004] Ligar a seção Backups em `web/src/modules/proxmox/ProxmoxPage.tsx` e em `web/src/modules/proxmox/GuestDetailPage.tsx`, com o link da linha do backup abrindo o painel de detalhe dele, e a ação Migrar em `web/src/modules/proxmox/MigrateDialog.tsx`, com as leituras em `web/src/lib/api.ts` e os textos em `web/src/i18n/web-messages.ts` — Refs: AC-001, AC-002, AC-011, AC-012, AC-013, AC-014, AC-015, AC-018, AC-021, AC-022, AC-023, AC-024, AC-026, US-004, FR-008, FR-001, FR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-backups.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-001","AC-002","AC-011","AC-012","AC-013","AC-014","AC-015","AC-018","AC-021","AC-022","AC-023","AC-024","AC-026","US-004","FR-008","FR-001","FR-005"],"files":["web/src/modules/proxmox/ProxmoxPage.tsx","web/src/modules/proxmox/GuestDetailPage.tsx","web/src/modules/proxmox/MigrateDialog.tsx","web/src/lib/api.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-backups.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T039 [CODE] [US-004] Implementar o painel de backups e as ações criar, restaurar, apagar e migrar na aba Proxmox em `shared/tui/proxmox.ts`, com os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-006, AC-007, AC-009, AC-010, AC-017, AC-019, AC-022, AC-024, AC-025, AC-026, US-004, FR-009, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-backups.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-006","AC-007","AC-009","AC-010","AC-017","AC-019","AC-022","AC-024","AC-025","AC-026","US-004","FR-009","NFR-001"],"files":["shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-backups.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T040 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-027, US-004, FR-006, FR-007 — Depends: T028, T029, T030, T031, T032, T033, T034, T035, T036, T037, T038, T039
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T041 [TEST] [US-004] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-backups-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-018, AC-020, AC-027, US-004, NFR-003 — Depends: T040
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T014 e T028 a T031.
2. Lote 2 (API e MCP): T015 a T020, T027, T032 e T033.
3. Lote 3 (web, mockup e Storybook): T021 a T023 e T034 a T038.
4. Lote 4 (TUI): T024 a T026 e T039.
5. Lote 5 (manuais): T040.

T041 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 e 0091 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.105`.
- Proxmox VE 8 ou superior para o uso real; migração só em cluster.

#### Riscos

- Restaurar por cima do guest errado ou apagar o backup errado → plano com
  a perda descrita e confirmação digitada do ID ou do volume em toda
  superfície, sem atalho por `--yes`.
- Backup, restauração ou migração demorados passarem do tempo de espera →
  tempo padrão de 1800 s, `--timeout` e mensagem com o UPID dizendo que a
  tarefa continua.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem os privilégios `VM.Backup`, `Datastore.Audit`,
  `Datastore.AllocateSpace`, `VM.Allocate` e `VM.Migrate` para o que for
  usar.

### 17. Decisões

- **DEC-001**: esta spec cobre backups, restauração e migração;
  agendamento de backups, console, armazenamento, redes e cluster vão para
  as seguintes — o conjunto inteiro passaria de sessenta tarefas.
- **DEC-002**: confirmação digitada do volume ou do ID em toda ação que
  apaga dado, sem atalho por `--yes` — é a mesma regra das specs 0090 e
  0091.
- **DEC-003**: sem tabela nova — backups são lidos do Proxmox a cada
  chamada.
- **DEC-004**: a restauração vai para um ID novo por padrão e só substitui
  um guest com `--force` e o guest desligado — restaurar não deve apagar
  nada por descuido.
- **DEC-005**: backup protegido é recusado em vez de desprotegido pelo
  SetupVibe — tirar a proteção é uma escolha feita no Proxmox.
- **DEC-006**: VM ligada migra online e contêiner ligado migra com reinício,
  sem opção para escolher — é o que o Proxmox aceita para cada tipo.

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
| 2026-12-25 | 9 | Estimativa inicial: amplia o módulo do Proxmox em cinco superfícies, sem tabela nova. |
