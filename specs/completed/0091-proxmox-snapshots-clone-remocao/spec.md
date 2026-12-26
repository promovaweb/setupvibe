# Especificação integrada: Proxmox VE: snapshots, clone e remoção de VMs e contêineres

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0091 |
| Slug | 0091-proxmox-snapshots-clone-remocao |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-25 |
| Effort rationale | Amplia o módulo do Proxmox da spec 0090 com snapshots, clone e remoção: dois módulos de lógica novos, cinco commands, uma rota de leitura, quatro tools do MCP, seção nova na web com mockup e Storybook, painel novo na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmnkk |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Snapshots e ações Clonar e Remover na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-25 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0090 entregou o Proxmox VE no SetupVibe 2 só com leitura e ações de
energia. Para guardar o estado de uma VM antes de um upgrade, voltar a ele,
copiar uma VM a partir de um template ou apagar uma que não serve mais, o
operador ainda precisa abrir a interface do Proxmox ou um terminal no nó. O
Luiz pediu em 23/12/2026 o "suport total para manipulação do proxmox tanto
por api quando local" e "tudo que for possivel fazer"; a 0090 deixou estes
pontos para a spec seguinte do programa.

#### Resultado desejado

O operador lista, cria, volta e apaga snapshots de uma VM ou de um
contêiner, clona a partir de um guest ou de um template e remove um guest
desligado, sempre com plano antes e, quando há perda de dado, com a
confirmação digitada. Tudo existe na CLI, na TUI, na web, na API e no MCP,
pelo mesmo command registrado.

#### Métricas de sucesso

- Um snapshot é criado e o guest volta a ele sem abrir a interface do
  Proxmox.
- Nenhuma ação que apaga dado roda sem o nome ou o ID digitado, em nenhuma
  superfície.
- Um clone a partir de template sai com o próximo ID livre do cluster.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pela spec 0090 em 25/12/2026:
  `shared/proxmox/transport.ts` já faz `get`, `create` e erros com causa;
  `shared/proxmox/actions.ts` tem o plano, a trava por conexão
  (`withConnectionLock`) e a espera do UPID (`waitForTask`), que esta spec
  reaproveita; `shared/proxmox/resources.ts` acha o guest pelo vmid
  (`findGuest`) e monta o caminho (`guestPath`).

#### Fontes e contexto consultados

- `specs/completed/0090-proxmox-base/spec.md` e os relatórios dos lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): snapshots em
  `GET|POST /nodes/{node}/{qemu|lxc}/{vmid}/snapshot` (parâmetros
  `snapname`, `description` e, só em VM, `vmstate`),
  `POST .../snapshot/{snapname}/rollback` e
  `DELETE .../snapshot/{snapname}`; clone em
  `POST /nodes/{node}/qemu/{vmid}/clone` (`newid`, `name`, `full`,
  `target`, `storage`) e `POST /nodes/{node}/lxc/{vmid}/clone` (com
  `hostname` no lugar de `name`); próximo ID em `GET /cluster/nextid`;
  remoção em `DELETE /nodes/{node}/{qemu|lxc}/{vmid}` (`purge`,
  `destroy-unreferenced-disks`). As escritas devolvem um UPID.
- `pvesh create|delete <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: snapshots, clone e remoção ficam nesta spec; backups (vzdump),
  migração e console vão para a spec seguinte, junto do armazenamento
  (DEC-001).
- Confirmação: ação que apaga dado pede o nome ou o ID digitado, e `--yes`
  não a substitui (DEC-002).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Snapshots de VM e de contêiner: listar, criar, voltar e apagar.
- Clone de VM e de contêiner, completo ou ligado, com destino.
- Remoção de VM e de contêiner desligados.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Backups (vzdump), restauração, migração entre nós e console: spec
  seguinte do programa.
- Criar VM ou contêiner do zero, a partir de ISO ou de imagem.
- Editar a configuração do guest (CPU, memória, discos, rede).
- Armazenamento, redes, cluster, usuários e firewall do Proxmox.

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

#### US-001 — Guardar e recuperar o estado com snapshots (P1)

Como operador, quero criar um snapshot antes de mexer numa VM e voltar a
ele se algo der errado, para que um upgrade ruim não custe a máquina.

**Por que P1**: é o uso mais frequente depois de ligar e desligar.
**Teste independente**: criar o snapshot `antes-upgrade` da VM 100, vê-lo em
`snapshot list 100` e voltar a ele com `--confirm antes-upgrade`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002

#### US-002 — Clonar a partir de um guest ou de um template (P1)

Como operador, quero clonar um template com um nome novo, para que subir
outra máquina igual não dependa da interface do Proxmox.

**Por que P1**: é o caminho para criar máquinas sem tratar ISO e discos.
**Teste independente**: `guest clone 9000 --name web-02 --dry-run` mostrar o
próximo ID livre e o tipo ligado.
**Requisitos**: FR-005, NFR-002

#### US-003 — Remover o que não serve mais (P2)

Como operador, quero apagar uma VM ou um contêiner desligado, digitando o
ID para confirmar, para que a limpeza não aconteça por engano.

**Por que P2**: é menos frequente e tem a maior consequência.
**Teste independente**: `guest remove 102 --confirm 102` apagar a VM parada
e `guest remove 100 --confirm 100` recusar a VM ligada.
**Requisitos**: FR-006, NFR-001

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as quatro tools novas aparecem no MCP e a seção
Snapshots aparece no detalhe da web e na aba Proxmox da TUI.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Lista de snapshots de uma VM

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Snapshots de um guest

  Scenario: VM com dois snapshots
    Given a VM 100 com os snapshots "antes-upgrade" e "limpo"
    When o operador roda "proxmox snapshot list 100 --json"
    Then a saída traz nome, descrição, data, pai e se guarda a memória
    And a entrada "current" do Proxmox não aparece como snapshot
    And a requisição foi GET /nodes/pve1/qemu/100/snapshot
```

#### AC-002 — Lista vazia e contêiner

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Snapshots sem itens e de contêiner

  Scenario: guest sem snapshot
    Given a VM 102 só com a entrada "current"
    When o operador roda "proxmox snapshot list 102"
    Then a saída diz que não há snapshot e o command termina com 0

  Scenario: contêiner
    When o operador roda "proxmox snapshot list 101"
    Then a requisição foi GET /nodes/pve1/lxc/101/snapshot
```

#### AC-003 — Criar snapshot com plano e espera da tarefa

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-003
Feature: Criar snapshot

  Scenario: plano
    When o operador roda "proxmox snapshot create 100 antes-upgrade --dry-run"
    Then a saída mostra o guest, o nó, o nome e a descrição, sem requisição de escrita

  Scenario: execução
    When o operador roda "proxmox snapshot create 100 antes-upgrade --description 'antes do upgrade' --yes"
    Then o command envia POST /nodes/pve1/qemu/100/snapshot com snapname e description
    And acompanha o UPID até a tarefa parar e devolve o estado "OK"
```

#### AC-004 — Validação ao criar snapshot

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: Entrada inválida ao criar

  Scenario Outline: recusa antes de chamar o servidor
    When o operador roda "proxmox snapshot create <vmid> <nome> <opção> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | vmid | nome          | opção     | motivo                                        |
      | 100  | 9inicio       |           | o nome precisa começar por letra              |
      | 100  | com espaço    |           | o nome aceita letras, dígitos, hífen e sublinhado |
      | 100  | antes-upgrade |           | já existe um snapshot com esse nome           |
      | 102  | parada        | --vmstate | a memória só é guardada com a VM ligada       |
      | 101  | ct            | --vmstate | contêiner não guarda memória                  |
```

#### AC-005 — Voltar a um snapshot com confirmação pelo nome

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-005
Feature: Voltar a um snapshot

  Scenario: plano avisa da perda
    When o operador roda "proxmox snapshot rollback 100 limpo --dry-run"
    Then o plano diz que tudo o que mudou depois de "limpo" será perdido

  Scenario: execução confirmada
    When o operador roda "proxmox snapshot rollback 100 limpo --confirm limpo"
    Then o command envia POST /nodes/pve1/qemu/100/snapshot/limpo/rollback
    And espera a tarefa e devolve o estado dela e o estado novo da VM
```

#### AC-006 — Recusas ao voltar a um snapshot

**Cobre**: US-001, FR-003, NFR-001, NFR-002

```gherkin
@US-001 @FR-003 @NFR-001 @NFR-002 @AC-006
Feature: Voltar recusado

  Scenario: sem a confirmação
    When o operador roda "proxmox snapshot rollback 100 limpo --yes"
    Then o command falha pedindo "--confirm limpo" e nada é enviado

  Scenario: confirmação diferente do nome
    When o operador roda "proxmox snapshot rollback 100 limpo --confirm outro"
    Then o command falha e nada é enviado

  Scenario: snapshot que não existe
    When o operador roda "proxmox snapshot rollback 100 sumiu --confirm sumiu"
    Then o command falha dizendo que o snapshot não existe e lista os que existem
```

#### AC-007 — Apagar snapshot

**Cobre**: US-001, FR-004, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-007
Feature: Apagar snapshot

  Scenario: confirmação pelo nome
    When o operador roda "proxmox snapshot remove 100 limpo --confirm limpo"
    Then o command envia DELETE /nodes/pve1/qemu/100/snapshot/limpo e espera a tarefa

  Scenario: sem a confirmação
    When o operador roda "proxmox snapshot remove 100 limpo --yes"
    Then o command falha pedindo "--confirm limpo" e nada é enviado
```

#### AC-008 — Snapshots pelo transporte local

**Cobre**: US-001, FR-002, FR-003, FR-004

```gherkin
@US-001 @FR-002 @FR-003 @FR-004 @AC-008
Feature: Snapshots com pvesh

  Scenario: mesmos caminhos no próprio nó
    Given a conexão local "no"
    When o operador cria, volta e apaga o snapshot "limpo" da VM 100
    Then o transporte roda "pvesh create /nodes/pve1/qemu/100/snapshot", "pvesh create /nodes/pve1/qemu/100/snapshot/limpo/rollback" e "pvesh delete /nodes/pve1/qemu/100/snapshot/limpo"
    And cada UPID é acompanhado pelo pvesh até a tarefa parar
```

#### AC-009 — Plano do clone com o próximo ID livre

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-009
Feature: Plano do clone

  Scenario: ID escolhido pelo servidor
    Given GET /cluster/nextid devolve 105
    When o operador roda "proxmox guest clone 9000 --name web-02 --dry-run"
    Then o plano mostra origem 9000, destino 105, nome "web-02", tipo "linked" por ser um template e o nó de destino
    And nenhuma requisição de escrita é feita
```

#### AC-010 — Clone executado com destino e armazenamento

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-010
Feature: Clonar

  Scenario: clone completo em outro nó
    When o operador roda "proxmox guest clone 100 --name web-copia --newid 120 --full --target pve2 --storage local-lvm --yes"
    Then o command envia POST /nodes/pve1/qemu/100/clone com newid 120, name, full 1, target e storage
    And espera a tarefa por até 600 segundos e devolve o guest novo

  Scenario: contêiner
    When o operador roda "proxmox guest clone 101 --name banco-copia --full --yes"
    Then o campo do nome enviado é "hostname" em POST /nodes/pve1/lxc/101/clone

  Scenario: tarefa que passa do tempo
    When a tarefa não termina no tempo de "--timeout"
    Then o command falha dizendo que o clone continua no Proxmox e mostra o UPID
```

#### AC-011 — Recusas do clone

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-011
Feature: Clone recusado

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest clone <vmid> <opções> --yes"
    Then o command falha com <motivo> e nenhuma requisição de escrita é feita

    Examples:
      | vmid | opções                          | motivo                                      |
      | 100  | --name copia --linked           | clone ligado só a partir de um template     |
      | 100  | --name copia --newid 101        | o ID 101 já está em uso                     |
      | 100  | --name "com espaço"             | o nome aceita letras, dígitos, hífen e ponto |
      | 100  | --name copia --newid 99         | o ID vai de 100 a 999999999                 |
      | 100  |                                 | falta o nome do clone                       |
```

#### AC-012 — Remover VM ou contêiner com confirmação pelo ID

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-012
Feature: Remover guest

  Scenario: plano
    When o operador roda "proxmox guest remove 102 --dry-run"
    Then o plano mostra nome, tipo, nó, discos que serão apagados e o aviso de que não há volta

  Scenario: execução
    When o operador roda "proxmox guest remove 102 --confirm 102"
    Then o command envia DELETE /nodes/pve1/qemu/102 e espera a tarefa
    And o guest 102 não aparece mais em "proxmox guests"
```

#### AC-013 — Recusas ao remover

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-013
Feature: Remoção recusada

  Scenario: guest ligado
    When o operador roda "proxmox guest remove 100 --confirm 100"
    Then o command falha dizendo para desligar a VM antes e nada é enviado

  Scenario: sem a confirmação
    When o operador roda "proxmox guest remove 102 --yes"
    Then o command falha pedindo "--confirm 102" e nada é enviado

  Scenario: confirmação com outro ID
    When o operador roda "proxmox guest remove 102 --confirm 100"
    Then o command falha e nada é enviado
```

#### AC-014 — Remoção com limpeza das referências e de template

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-014
Feature: Opções da remoção

  Scenario: limpar backups agendados e réplicas
    When o operador roda "proxmox guest remove 102 --purge --confirm 102"
    Then a requisição leva purge 1 e destroy-unreferenced-disks 1

  Scenario: contêiner
    When o operador roda "proxmox guest remove 103 --confirm 103" num contêiner parado
    Then o command envia DELETE /nodes/pve1/lxc/103

  Scenario: template com clones ligados
    When o Proxmox recusa a remoção de um template que tem clones ligados
    Then o command falha com a mensagem do Proxmox, sem escondê-la
```

#### AC-015 — Rota de snapshots na API do serviço

**Cobre**: US-004, FR-001, FR-007

```gherkin
@US-004 @FR-001 @FR-007 @AC-015
Feature: Leitura de snapshots pela API

  Scenario: lista
    When o cliente chama GET /api/v1/proxmox/casa/guests/100/snapshots
    Then recebe a mesma lista de "proxmox snapshot list 100 --json"

  Scenario: ações pela rota de operações
    When o cliente envia POST /api/v1/operations com o command "proxmox snapshot create"
    Then a operação roda o command registrado, com plano e eventos
```

#### AC-016 — Erros da rota de snapshots

**Cobre**: US-004, FR-007, NFR-002

```gherkin
@US-004 @FR-007 @NFR-002 @AC-016
Feature: Erros da API

  Scenario Outline: resposta com causa legível
    When o cliente chama a rota de snapshots com <situação>
    Then recebe <status> e o erro <código>

    Examples:
      | situação                  | status | código               |
      | sem sessão nem chave      | 401    | session_required     |
      | conexão que não existe    | 404    | connection_not_found |
      | vmid que não existe       | 404    | guest_not_found      |
      | servidor inalcançável     | 502    | unreachable          |
```

#### AC-017 — OpenAPI e catálogo de operações

**Cobre**: US-004, FR-007

```gherkin
@US-004 @FR-007 @AC-017
Feature: Contrato da API

  Scenario: documento OpenAPI
    When o cliente lê o documento OpenAPI do serviço
    Then ele descreve GET /api/v1/proxmox/{connection}/guests/{vmid}/snapshots

  Scenario: commands aceitos pela rota de operações
    Then o catálogo de operações aceita "proxmox snapshot create", "proxmox snapshot rollback", "proxmox snapshot remove", "proxmox guest clone" e "proxmox guest remove"
    And recusa a parada forçada, o rollback e as remoções sem o campo de confirmação
```

#### AC-018 — Tools do MCP para snapshots, clone e remoção

**Cobre**: US-004, FR-001, FR-008, NFR-003

```gherkin
@US-004 @FR-001 @FR-008 @NFR-003 @AC-018
Feature: Tools novas

  Scenario: lista de tools
    When o agente lista as tools na edição "server"
    Then aparecem "proxmox_snapshots", "proxmox_snapshot_action", "proxmox_guest_clone" e "proxmox_guest_remove"

  Scenario: leitura
    When o agente chama proxmox_snapshots com vmid 100
    Then recebe a mesma lista de "proxmox snapshot list 100 --json"
```

#### AC-019 — Ações destrutivas pelo MCP

**Cobre**: US-004, FR-003, FR-004, FR-006, FR-008, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-006 @FR-008 @NFR-001 @AC-019
Feature: Confirmação no MCP

  Scenario: plano por padrão
    When o agente chama proxmox_snapshot_action com action "rollback", vmid 100 e name "limpo"
    Then recebe o plano, sem requisição de escrita

  Scenario: rollback e remoção de snapshot exigem o nome
    When o agente repete com dry_run falso e sem confirm_name igual a "limpo"
    Then a tool recusa a chamada

  Scenario: remover guest exige o ID
    When o agente chama proxmox_guest_remove com dry_run falso e sem confirm_name igual ao vmid
    Then a tool recusa a chamada
```

#### AC-020 — MCP por HTTP e edições sem Proxmox

**Cobre**: US-004, FR-008, NFR-003

```gherkin
@US-004 @FR-008 @NFR-003 @AC-020
Feature: Alcance das tools novas

  Scenario: HTTP
    When um cliente lista as tools pelo MCP HTTP do serviço
    Then as quatro tools novas aparecem, iguais às do stdio

  Scenario: edição sem Proxmox
    When o servidor MCP roda na edição "macos", "windows" ou "wsl"
    Then nenhuma das quatro tools é registrada
```

#### AC-021 — Seção Snapshots no detalhe da web

**Cobre**: US-004, FR-002, FR-009

```gherkin
@US-004 @FR-002 @FR-009 @AC-021
Feature: Snapshots na web

  Scenario: lista
    Given a VM 100 com dois snapshots
    When o operador abre /proxmox/casa/guests/100
    Then a seção Snapshots mostra a tabela com nome, descrição, data e memória

  Scenario: criar
    When o operador preenche nome e descrição e confirma o plano
    Then a web envia a operação "proxmox snapshot create" e a lista é lida de novo

  Scenario: sem snapshot
    Then a seção mostra o estado vazio com o botão Criar snapshot
```

#### AC-022 — Diálogos de voltar, apagar e remover na web

**Cobre**: US-004, FR-003, FR-004, FR-006, FR-009, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-006 @FR-009 @NFR-001 @AC-022
Feature: Confirmação digitada na web

  Scenario: voltar a um snapshot
    When o operador escolhe Voltar a este snapshot
    Then o diálogo mostra a perda e só libera o botão depois do nome digitado igual

  Scenario: apagar snapshot
    Then o diálogo pede o nome do snapshot antes de liberar o botão

  Scenario: remover a VM
    When o operador escolhe Remover no detalhe de uma VM desligada
    Then o diálogo pede o ID digitado, e com a VM ligada o botão Remover fica desabilitado com o motivo
```

#### AC-023 — Diálogo de clone e tela estreita

**Cobre**: US-004, FR-005, FR-009

```gherkin
@US-004 @FR-005 @FR-009 @AC-023
Feature: Clonar pela web

  Scenario: clone com o próximo ID
    When o operador abre Clonar no detalhe de um template
    Then o formulário traz o próximo ID livre, o tipo "ligado" marcado e os campos nome, nó e armazenamento
    And ao confirmar o plano a web envia a operação "proxmox guest clone"

  Scenario: erro de validação
    When o nome tem espaço
    Then o campo mostra o erro e nada é enviado

  Scenario: tela de 390 px
    Then a tabela de snapshots vira lista de cartões, sem rolagem horizontal
```

#### AC-024 — Snapshots na aba Proxmox da TUI

**Cobre**: US-004, FR-001, FR-002, FR-010

```gherkin
@US-004 @FR-001 @FR-002 @FR-010 @AC-024
Feature: Snapshots na TUI

  Scenario: painel
    When o operador seleciona a VM 100 e abre os snapshots
    Then o painel lista nome, data e descrição de cada snapshot

  Scenario: criar
    When o operador cria o snapshot "antes-upgrade" pelos campos da TUI
    Then o fluxo passa por plano, confirmação, progresso e resultado com o UPID
```

#### AC-025 — Voltar, apagar e remover pela TUI

**Cobre**: US-004, FR-003, FR-004, FR-006, FR-010, NFR-001

```gherkin
@US-004 @FR-003 @FR-004 @FR-006 @FR-010 @NFR-001 @AC-025
Feature: Confirmação digitada na TUI

  Scenario: voltar a um snapshot
    Then a TUI pede o nome do snapshot digitado antes de executar

  Scenario: apagar snapshot
    Then a TUI pede o nome do snapshot digitado antes de executar

  Scenario: remover a VM
    Then a TUI pede o ID digitado, e recusa com a VM ligada dizendo para desligar antes
```

#### AC-026 — Clone e estados na TUI

**Cobre**: US-004, FR-005, FR-010

```gherkin
@US-004 @FR-005 @FR-010 @AC-026
Feature: Clonar pela TUI

  Scenario: clone
    When o operador clona o template 9000 com o nome "web-02"
    Then a TUI mostra o próximo ID livre no plano e o guest novo no resultado

  Scenario: guest sem snapshot
    Then o painel mostra o estado vazio com a tecla de criar

  Scenario: erro do servidor
    Then o painel mostra o símbolo, a cor e a palavra do erro
```

#### AC-027 — Paridade dos commands novos

**Cobre**: US-004, FR-008, NFR-003

```gherkin
@US-004 @FR-008 @NFR-003 @AC-027
Feature: Registro de paridade

  Scenario: toda superfície
    When o teste de paridade lê o registro dos commands "proxmox snapshot" e "proxmox guest clone|remove"
    Then cada um tem rota ou operação da API, tool do MCP, tela da web e tela da TUI
    And as quatro edições com Proxmox trazem os mesmos commands
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox snapshot list <vmid>` deve listar os snapshots de uma VM ou de um contêiner, com nome, descrição, data, pai e se guarda a memória, sem a entrada `current` do Proxmox. Aceita `--connection` e `--json`.
- **FR-002**: `proxmox snapshot create <vmid> <nome>` deve criar o snapshot com `--description` e, só em VM ligada, `--vmstate`. O nome segue `[A-Za-z][A-Za-z0-9_-]{1,39}` e não pode repetir um existente. Mostra o plano, pede confirmação (`--yes` dispensa) e espera a tarefa.
- **FR-003**: `proxmox snapshot rollback <vmid> <nome>` deve voltar o guest ao snapshot. O plano avisa da perda do que mudou depois dele e a execução exige `--confirm <nome>`.
- **FR-004**: `proxmox snapshot remove <vmid> <nome>` deve apagar o snapshot, com `--confirm <nome>`.
- **FR-005**: `proxmox guest clone <vmid> --name <nome>` deve clonar a VM ou o contêiner. `--newid` vem de `GET /cluster/nextid` quando ausente; `--full` e `--linked` escolhem o tipo, com `linked` só a partir de template e como padrão nele; `--target` e `--storage` escolhem o destino. O tempo de espera padrão é 600 s.
- **FR-006**: `proxmox guest remove <vmid>` deve apagar a VM ou o contêiner desligado, com `--confirm <vmid>`. `--purge` limpa backups agendados, réplicas e discos sem referência. Guest ligado é recusado antes de qualquer requisição.
- **FR-007**: A API do serviço deve expor `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots` e aceitar os cinco commands novos em `POST /api/v1/operations`, descritos no OpenAPI.
- **FR-008**: O MCP deve registrar `proxmox_snapshots`, `proxmox_snapshot_action`, `proxmox_guest_clone` e `proxmox_guest_remove`, por stdio e HTTP, nas quatro edições com Proxmox. As tools de escrita vêm com `dry_run` verdadeiro e as destrutivas exigem `confirm_name`.
- **FR-009**: A web deve mostrar no detalhe do guest a seção Snapshots, com criar, voltar e apagar, e as ações Clonar e Remover, cada uma com plano e resultado.
- **FR-010**: A aba Proxmox da TUI deve mostrar os snapshots do guest selecionado e oferecer criar, voltar, apagar, clonar e remover, com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: toda ação que apaga dado (voltar a um snapshot, apagar snapshot, remover guest) exige a confirmação digitada do nome ou do ID em toda superfície; `--yes` não a substitui.
- **NFR-002**: erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; tarefa que passa do tempo informa o UPID e que ela continua no Proxmox.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Snapshot em guest com disco que não aceita snapshot (por exemplo, disco
  bruto em armazenamento de diretório): a mensagem do Proxmox chega inteira.
- Voltar a um snapshot com memória liga a VM; sem memória ela fica parada:
  o resultado mostra o estado novo.
- Clone ligado depende do template: a remoção do template é recusada pelo
  Proxmox enquanto houver clone ligado.
- ID informado em `--newid` já em uso em qualquer nó do cluster: recusa
  antes da escrita.
- Token sem `VM.Snapshot`, `VM.Clone` ou `VM.Allocate`: a ação falha com a
  permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` da spec 0090 é a base: transporte, conexões,
leitura de guests, plano, trava por conexão e espera do UPID.

#### Arquitetura e módulos

- `shared/proxmox/snapshots.ts`: lista, validação do nome, plano e as três
  ações, usando `withConnectionLock` e `waitForTask`.
- `shared/proxmox/lifecycle.ts`: clone (próximo ID, validação, plano,
  execução) e remoção (recusa com o guest ligado, plano com os discos).
- `shared/proxmox/transport.ts`: o método de exclusão (`DELETE` na API e
  `pvesh delete` no local), se ainda não existir.
- `shared/commands/proxmox.ts`: os cinco commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

`shared/service/api/routes/proxmox.ts` ganha a leitura de snapshots; as
escritas seguem pela rota de operações.

#### Views e experiência

Web: `SnapshotList`, `SnapshotForm`, `SnapshotActionDialog`, `CloneDialog`
e `GuestRemoveDialog` em `web/src/modules/proxmox/`, ligados em
`GuestDetailPage`. TUI: painel de snapshots e diálogos em
`shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job: a espera do UPID acontece dentro do command.

#### Estrutura de arquivos

```text
shared/proxmox/{snapshots,lifecycle}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/proxmox.ts
shared/tests/proxmox-{snapshots,lifecycle,lifecycle-api,lifecycle-mcp}.test.ts
shared/tests/tui-proxmox-lifecycle.test.ts
web/src/modules/proxmox/{SnapshotList,SnapshotForm,SnapshotActionDialog,CloneDialog,GuestRemoveDialog}.tsx
web/tests/modules/proxmox-lifecycle.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Snapshots, clones e guests vivem no Proxmox e são
lidos a cada chamada.

#### Estados e transições

Snapshot: existe ou não. Guest: os estados do Proxmox; a remoção só parte
de `stopped`.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: seção Snapshots e ações Clonar e Remover no detalhe da web e na aba
Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, snapshots, Clonar e Remover |
| Aba Proxmox (TUI) | os mesmos dados e ações no guest selecionado |

#### Fluxo de informação e navegação

`/proxmox` → detalhe do guest → seção Snapshots. Depois de remover, a web
volta para `/proxmox`; depois de clonar, oferece o link do guest novo.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: ações do detalhe do guest — **Rótulo**: Clonar — **Destino**:
  diálogo de clone.
- **Menu**: ações do detalhe do guest — **Rótulo**: Remover — **Destino**:
  diálogo de remoção.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Criar snapshot: nome, descrição e, em VM ligada, guardar a memória. Clonar:
nome, ID (preenchido com o próximo livre), tipo completo ou ligado, nó e
armazenamento. Voltar, apagar snapshot e remover guest: campo para digitar
o nome ou o ID, com o botão liberado só quando o texto confere.

#### Composição e disposição

A seção Snapshots fica abaixo dos discos e das redes no detalhe: tabela com
nome, descrição, data e memória, e o botão Criar snapshot no cabeçalho da
seção. Clonar e Remover ficam junto das ações de energia. Em 390 px a
tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (DataGrid, diálogo de plano das
operações, formulário, estado vazio). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem snapshot), erro do servidor, guest ligado (Remover
desabilitado com o motivo) e tarefa em andamento. Ações com nome acessível,
foco visível e diálogo com foco preso.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (nome do snapshot) na seção Snapshots — Tarefa: T034
- **consultar**: a linha do snapshot é link por mouse e teclado e abre o painel de detalhe dele na tela do guest — Tarefa: T038
- **criar**: formulário de criação do snapshot e formulário do clone — Tarefa: T035
- **editar**: o que se edita aqui é o estado do guest: a ação de edição Voltar a este snapshot abre o diálogo com o botão que o restaura; snapshot não se renomeia — Tarefa: T036
- **apagar**: ação de exclusão do snapshot e do guest, independentes, com o nome ou o ID digitado — Tarefa: T037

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
código. O transporte é injetado, como na spec 0090: os testes usam um
transporte falso que registra as requisições e devolve respostas gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-015, AC-018, AC-024 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-002 | AC-003, AC-004, AC-008, AC-021, AC-024 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-003 | AC-005, AC-006, AC-008, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-004 | AC-007, AC-008, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-005 | AC-009, AC-010, AC-011, AC-023, AC-026 | Unidade | `shared/tests/proxmox-lifecycle.test.ts` | Passed: `bun test shared/tests/proxmox-lifecycle.test.ts` com 21 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-006 | AC-012, AC-013, AC-014, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-lifecycle.test.ts` | Passed: `bun test shared/tests/proxmox-lifecycle.test.ts` com 21 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-007 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-lifecycle-api.test.ts` | Passed: `bun test shared/tests/proxmox-lifecycle-api.test.ts` com 10 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-008 | AC-018, AC-019, AC-020, AC-027 | Integração | `shared/tests/proxmox-lifecycle-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-lifecycle-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-009 | AC-021, AC-022, AC-023 | Componente | `web/tests/modules/proxmox-lifecycle.test.tsx` | Passed: `bun test web/tests/modules/proxmox-lifecycle.test.tsx` com 17 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| FR-010 | AC-024, AC-025, AC-026 | Componente | `shared/tests/tui-proxmox-lifecycle.test.ts` | Passed: `bun test shared/tests/tui-proxmox-lifecycle.test.ts` com 38 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| NFR-001 | AC-005, AC-006, AC-007, AC-012, AC-013, AC-019, AC-022, AC-025 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| NFR-002 | AC-004, AC-006, AC-010, AC-011, AC-016 | Unidade | `shared/tests/proxmox-snapshots.test.ts` | Passed: `bun test shared/tests/proxmox-snapshots.test.ts` com 27 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |
| NFR-003 | AC-018, AC-020, AC-027 | Integração | `shared/tests/proxmox-lifecycle-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-lifecycle-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2341 passando e 0 falhas em 25/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-snapshots.test.ts shared/tests/proxmox-lifecycle.test.ts shared/tests/proxmox-lifecycle-api.test.ts shared/tests/proxmox-lifecycle-mcp.test.ts web/tests/modules/proxmox-lifecycle.test.tsx shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: 4 histórias, 27 cenários, 10 requisitos funcionais e 3 não funcionais conferidos pelo `gate spec` em 25/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico sem tabela nova, 27 tarefas TDD (uma por cenário), 12 de código, documentação e regressão conferidos pelo `gate tasks` em 25/12/2026.

#### Gate do Ato III — Entrega

Passed: 41 tarefas concluídas; `bun run validate` com 2341 passando, 8 ignorados e 0 falhas em 246 arquivos; `docs:coverage` em 100%; 390 capturas sem mudança; revisão visual da web em 1440, 1024 e 390 px e da TUI nos quatro tamanhos de referência registrada nos relatórios dos lotes 3 e 4, em 25/12/2026. Nenhum command rodou contra um servidor Proxmox real.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (lista de snapshots de uma vm) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (lista vazia e contêiner) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (criar snapshot com plano e espera da tarefa) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (validação ao criar snapshot) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (voltar a um snapshot com confirmação pelo nome) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (recusas ao voltar a um snapshot) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-003, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (apagar snapshot) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-001] Escrever o teste RED de AC-008 (snapshots pelo transporte local) em `shared/tests/proxmox-snapshots.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-001, FR-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (plano do clone com o próximo id livre) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (clone executado com destino e armazenamento) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (recusas do clone) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (remover vm ou contêiner com confirmação pelo id) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (recusas ao remover) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (remoção com limpeza das referências e de template) em `shared/tests/proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (rota de snapshots na api do serviço) em `shared/tests/proxmox-lifecycle-api.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-004, FR-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-004] Escrever o teste RED de AC-016 (erros da rota de snapshots) em `shared/tests/proxmox-lifecycle-api.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-004, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (openapi e catálogo de operações) em `shared/tests/proxmox-lifecycle-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (tools do mcp para snapshots, clone e remoção) em `shared/tests/proxmox-lifecycle-mcp.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-001, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-004] Escrever o teste RED de AC-019 (ações destrutivas pelo mcp) em `shared/tests/proxmox-lifecycle-mcp.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-004, FR-003, FR-004, FR-006, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-004] Escrever o teste RED de AC-020 (mcp por http e edições sem proxmox) em `shared/tests/proxmox-lifecycle-mcp.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-004, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-004] Escrever o teste RED de AC-021 (seção snapshots no detalhe da web) em `web/tests/modules/proxmox-lifecycle.test.tsx`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-004, FR-002, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-004] Escrever o teste RED de AC-022 (diálogos de voltar, apagar e remover na web) em `web/tests/modules/proxmox-lifecycle.test.tsx`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-004, FR-003, FR-004, FR-006, FR-009, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-004] Escrever o teste RED de AC-023 (diálogo de clone e tela estreita) em `web/tests/modules/proxmox-lifecycle.test.tsx`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-004, FR-005, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-004] Escrever o teste RED de AC-024 (snapshots na aba proxmox da tui) em `shared/tests/tui-proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-004, FR-001, FR-002, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-004] Escrever o teste RED de AC-025 (voltar, apagar e remover pela tui) em `shared/tests/tui-proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-004, FR-003, FR-004, FR-006, FR-010, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-004] Escrever o teste RED de AC-026 (clone e estados na tui) em `shared/tests/tui-proxmox-lifecycle.test.ts`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-004, FR-005, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-004] Escrever o teste RED de AC-027 (paridade dos commands novos) em `shared/tests/proxmox-lifecycle-mcp.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-004, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T028 [CODE] [US-001] Implementar a leitura e as ações de snapshot (lista sem `current`, validação do nome, plano, criar, voltar, apagar e espera do UPID) em `shared/proxmox/snapshots.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-010, AC-011, AC-012, AC-013, AC-015, AC-016, AC-018, AC-019, AC-021, AC-022, AC-024, AC-025, US-001, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-010","AC-011","AC-012","AC-013","AC-015","AC-016","AC-018","AC-019","AC-021","AC-022","AC-024","AC-025","US-001","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["shared/proxmox/snapshots.ts"],"commands":[{"run":"bun test shared/tests/proxmox-snapshots.test.ts shared/tests/proxmox-lifecycle.test.ts shared/tests/proxmox-transport.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-001] Registrar os commands `proxmox snapshot list|create|rollback|remove` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run`, `--yes`, `--confirm` e `--timeout` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-012, AC-013, AC-015, AC-018, AC-019, AC-021, AC-022, AC-024, AC-025, US-001, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-snapshots.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-012","AC-013","AC-015","AC-018","AC-019","AC-021","AC-022","AC-024","AC-025","US-001","FR-001","FR-002","FR-003","FR-004","NFR-001"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-snapshots.test.ts shared/tests/proxmox-lifecycle.test.ts shared/tests/proxmox-transport.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-002] Implementar o clone (próximo ID, validação, plano, tipo completo ou ligado, destino e espera de até 600 s) em `shared/proxmox/lifecycle.ts` e o command `proxmox guest clone` em `shared/commands/proxmox.ts` — Refs: AC-004, AC-006, AC-009, AC-010, AC-011, AC-016, AC-023, AC-026, US-002, FR-005, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-006","AC-009","AC-010","AC-011","AC-016","AC-023","AC-026","US-002","FR-005","NFR-002"],"files":["shared/proxmox/lifecycle.ts","shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-snapshots.test.ts shared/tests/proxmox-lifecycle.test.ts shared/tests/proxmox-transport.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a remoção do guest (recusa com o guest ligado, plano com os discos, `--purge` e confirmação pelo ID) em `shared/proxmox/lifecycle.ts` e o command `proxmox guest remove` em `shared/commands/proxmox.ts` — Refs: AC-005, AC-006, AC-007, AC-012, AC-013, AC-014, AC-019, AC-022, AC-025, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-005","AC-006","AC-007","AC-012","AC-013","AC-014","AC-019","AC-022","AC-025","US-003","FR-006","NFR-001"],"files":["shared/proxmox/lifecycle.ts","shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-snapshots.test.ts shared/tests/proxmox-lifecycle.test.ts shared/tests/proxmox-transport.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-004] Implementar a rota `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots` em `shared/service/api/routes/proxmox.ts`, descrevê-la em `shared/service/api/openapi.ts` e aceitar os cinco commands em `shared/service/api/operations/catalog.ts` — Refs: AC-004, AC-006, AC-010, AC-011, AC-015, AC-016, AC-017, US-004, FR-007, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-004","AC-006","AC-010","AC-011","AC-015","AC-016","AC-017","US-004","FR-007","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts","shared/service/api/operations/catalog.ts"],"commands":[{"run":"bun test shared/tests/proxmox-lifecycle-api.test.ts shared/tests/proxmox-lifecycle-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-004] Registrar as quatro tools novas em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão e `confirm_name` nas destrutivas — Refs: AC-005, AC-006, AC-007, AC-012, AC-013, AC-018, AC-019, AC-020, AC-022, AC-025, AC-027, US-004, FR-008, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-lifecycle-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-005","AC-006","AC-007","AC-012","AC-013","AC-018","AC-019","AC-020","AC-022","AC-025","AC-027","US-004","FR-008","NFR-001","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-lifecycle-api.test.ts shared/tests/proxmox-lifecycle-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-004] Implementar a listagem de snapshots com DataGrid em largura total e a coluna ID (nome do snapshot) em `web/src/modules/proxmox/SnapshotList.tsx`, com story, e os dados em `mockup/data/proxmox.ts` — Refs: AC-001, AC-002, AC-015, AC-018, AC-021, AC-022, AC-023, AC-024, US-004, FR-009, FR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-001","AC-002","AC-015","AC-018","AC-021","AC-022","AC-023","AC-024","US-004","FR-009","FR-001"],"files":["web/src/modules/proxmox/SnapshotList.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-lifecycle.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-004] Implementar o formulário de criação do snapshot e o do clone (próximo ID, tipo, nó e armazenamento) em `web/src/modules/proxmox/SnapshotForm.tsx` e `web/src/modules/proxmox/CloneDialog.tsx`, com stories — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-011, AC-021, AC-022, AC-023, AC-024, AC-026, US-004, FR-009, FR-002, FR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-011","AC-021","AC-022","AC-023","AC-024","AC-026","US-004","FR-009","FR-002","FR-005"],"files":["web/src/modules/proxmox/SnapshotForm.tsx","web/src/modules/proxmox/CloneDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-lifecycle.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T036 [CODE] [US-004] Implementar o controle de edição do estado do guest, a ação Voltar a este snapshot, com o botão de editar liberado só depois da perda descrita e do nome digitado, em `web/src/modules/proxmox/SnapshotActionDialog.tsx`, com story — Refs: AC-005, AC-006, AC-007, AC-008, AC-012, AC-013, AC-019, AC-021, AC-022, AC-023, AC-025, US-004, FR-009, FR-003, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-005","AC-006","AC-007","AC-008","AC-012","AC-013","AC-019","AC-021","AC-022","AC-023","AC-025","US-004","FR-009","FR-003","NFR-001"],"files":["web/src/modules/proxmox/SnapshotActionDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-lifecycle.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T037 [CODE] [US-004] Implementar a ação de exclusão do snapshot e a do guest, com o nome ou o ID digitado e o botão desabilitado com o guest ligado, em `web/src/modules/proxmox/GuestRemoveDialog.tsx`, com story — Refs: AC-005, AC-006, AC-007, AC-008, AC-012, AC-013, AC-014, AC-019, AC-021, AC-022, AC-023, AC-025, US-004, FR-009, FR-004, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-005","AC-006","AC-007","AC-008","AC-012","AC-013","AC-014","AC-019","AC-021","AC-022","AC-023","AC-025","US-004","FR-009","FR-004","FR-006","NFR-001"],"files":["web/src/modules/proxmox/GuestRemoveDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-lifecycle.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T038 [CODE] [US-004] Ligar a seção Snapshots e as ações Clonar e Remover na tela de detalhe, com o link da linha do snapshot abrindo o painel de detalhe dele, em `web/src/modules/proxmox/GuestDetailPage.tsx`, com as leituras em `web/src/lib/api.ts` e os textos em `web/src/i18n/web-messages.ts` — Refs: AC-001, AC-002, AC-009, AC-010, AC-011, AC-015, AC-018, AC-021, AC-022, AC-023, AC-024, AC-026, US-004, FR-009, FR-001, FR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-lifecycle.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-001","AC-002","AC-009","AC-010","AC-011","AC-015","AC-018","AC-021","AC-022","AC-023","AC-024","AC-026","US-004","FR-009","FR-001","FR-005"],"files":["web/src/modules/proxmox/GuestDetailPage.tsx","web/src/lib/api.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-lifecycle.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T039 [CODE] [US-004] Implementar o painel de snapshots e as ações criar, voltar, apagar, clonar e remover na aba Proxmox em `shared/tui/proxmox.ts`, com os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-005, AC-006, AC-007, AC-012, AC-013, AC-019, AC-022, AC-024, AC-025, AC-026, US-004, FR-010, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-lifecycle.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-005","AC-006","AC-007","AC-012","AC-013","AC-019","AC-022","AC-024","AC-025","AC-026","US-004","FR-010","NFR-001"],"files":["shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-lifecycle.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T040 [DOC] [US-004] Documentar os commands, as tools, as telas e os códigos de saída nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-027, US-004, FR-007, FR-008 — Depends: T028, T029, T030, T031, T032, T033, T034, T035, T036, T037, T038, T039
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T041 [TEST] [US-004] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-lifecycle-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-018, AC-020, AC-027, US-004, NFR-003 — Depends: T040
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

- Spec 0090 (módulo `shared/proxmox/`), publicada na `v2.0.0-dev.104`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Apagar por engano uma VM ou perder dado ao voltar a um snapshot → plano
  com a perda descrita e confirmação digitada do nome ou do ID em toda
  superfície, sem atalho por `--yes`.
- Clone demorado passar do tempo de espera → tempo padrão de 600 s,
  `--timeout` e mensagem com o UPID dizendo que a tarefa continua.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica como roteiro de homologação.

#### Suposições

- O token da conexão tem os privilégios `VM.Snapshot`, `VM.Snapshot.Rollback`,
  `VM.Clone`, `VM.Allocate` e `Datastore.AllocateSpace` para o que for usar.

### 17. Decisões

- **DEC-001**: esta spec cobre snapshots, clone e remoção; backups,
  migração e console vão para a spec seguinte — o conjunto inteiro passaria
  de sessenta tarefas e atrasaria a entrega do que é mais usado.
- **DEC-002**: confirmação digitada do nome ou do ID em toda ação que apaga
  dado, sem atalho por `--yes` — é a mesma regra da parada forçada e da
  remoção de conexão da spec 0090.
- **DEC-003**: sem tabela nova — snapshots e clones são lidos do Proxmox a
  cada chamada.
- **DEC-004**: o clone a partir de template é ligado por padrão e o de um
  guest comum é completo — é o comportamento do próprio Proxmox.
- **DEC-005**: a remoção recusa o guest ligado em vez de desligá-lo —
  desligar e apagar são duas escolhas, cada uma com a sua confirmação.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-25: 1 → 9. Amplia o módulo do Proxmox em cinco superfícies, sem tabela nova.
