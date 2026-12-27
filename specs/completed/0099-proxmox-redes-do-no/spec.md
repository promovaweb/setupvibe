# Especificação integrada: Proxmox VE: redes do nó

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0099 |
| Slug | 0099-proxmox-redes-do-no |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0098 com a rede do nó: um módulo de lógica novo com leitura, mudanças pendentes, aplicar e descartar, sete commands, duas rotas de leitura, duas tools no MCP, três componentes na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Uma mudança errada tira o nó da rede, e a interface de gerência é protegida. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpud |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Rede na página do Proxmox, na web, e a tela da rede na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0098 deixaram o SetupVibe 2 criar e manter máquinas do
Proxmox, e toda placa de rede dessas máquinas liga numa bridge que já
existe. Para criar uma bridge isolada, uma VLAN ou um bond, o operador
ainda abre a interface do Proxmox. O Luiz pediu em 23/12/2026 o "suport
total para manipulação do proxmox tanto por api quando local" e "tudo que
for possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim; a
spec 0098 deixou as redes do nó para esta.

#### Resultado desejado

O operador vê as interfaces de rede de cada nó, cria, altera e remove
bridge, VLAN e bond, vê as mudanças que ainda não valem, aplica ou
descarta, pela CLI, pela API, pelo MCP, pela web e pela TUI. Nenhuma
mudança vale sem o passo de aplicar, e a interface pela qual o nó é
alcançado não é removida nem alterada por engano.

#### Métricas de sucesso

- Uma bridge nova para máquinas é criada e aplicada sem abrir a interface
  do Proxmox.
- O plano de aplicar mostra a diferença que vai valer.
- A interface de gerência nunca é removida, e só muda com permissão
  explícita.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0098 em 26/12/2026:
  `shared/proxmox/provision.ts` já lê as bridges de um nó
  (`GET /nodes/{node}/network` com `type=any_bridge`) para a criação de
  máquinas; `shared/proxmox/resources.ts` lê nós, guests e o endereço de
  cada nó; `shared/proxmox/tasks.ts` acompanha tarefas. Nenhum module grava
  em `/nodes/{node}/network`.

#### Fontes e contexto consultados

- `specs/completed/0098-proxmox-console/spec.md` e os relatórios dos seis
  lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /nodes/{node}/network` (com
  `type`), `POST /nodes/{node}/network` (cria), `GET`, `PUT` e `DELETE`
  `/nodes/{node}/network/{iface}`, `PUT /nodes/{node}/network` (aplica as
  mudanças, com recarga da rede) e `DELETE /nodes/{node}/network`
  (descarta). As mudanças ficam num arquivo à parte até a aplicação ou o
  reinício do nó. Campos: `type` (`bridge`, `bond`, `vlan`, `eth` e os de
  Open vSwitch), `cidr`, `gateway`, `cidr6`, `gateway6`, `bridge_ports`,
  `bridge_vlan_aware`, `slaves`, `bond_mode`, `bond-primary`,
  `vlan-raw-device`, `vlan-id`, `mtu`, `autostart`, `comments` e `delete`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: bridge, VLAN e bond de Linux ficam nesta spec; Open vSwitch e a
  rede definida por software (SDN) aparecem só na leitura. Cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes
  (DEC-001).
- Segurança: criar, alterar e remover só gravam a mudança pendente; aplicar
  é um command separado, e a interface de gerência é protegida (DEC-003 e
  DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura das interfaces de cada nó, das mudanças pendentes e de quem usa
  cada bridge.
- Criar, alterar e remover bridge, VLAN e bond.
- Aplicar e descartar as mudanças pendentes.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Criar, alterar ou remover interface física, de Open vSwitch ou de SDN.
- Zonas, VNets e sub-redes de SDN.
- Firewall do nó, do cluster e das máquinas.
- Instalar o `ifupdown2` ou mexer no arquivo de rede do nó fora da API.
- Cluster, usuários e Proxmox Backup Server.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. Esta spec não lida com segredo.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver a rede de um nó (P1)

Como operador, quero ver as interfaces de rede de um nó, o que está
pendente e quem usa cada bridge, para saber o que existe antes de mexer.

**Por que P1**: toda mudança parte da leitura, e a leitura mostra a
interface que não pode cair.
**Teste independente**: `network list --node pve1 --json` devolver as
interfaces, a diferença pendente e a interface de gerência.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Mudar a rede de um nó com segurança (P1)

Como operador, quero criar, alterar e remover bridge, VLAN e bond, e
aplicar ou descartar as mudanças, para separar redes de máquinas sem abrir
a interface do Proxmox e sem derrubar o nó.

**Por que P1**: é a ação que a spec entrega, e o erro aqui tira o nó da
rede.
**Teste independente**: `network create` gravar a mudança pendente e
`network apply` aplicar com a diferença no plano.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002

#### US-003 — Ter a rede do nó em todas as superfícies (P1)

Como operador, quero a rede do nó na API, no MCP, na web e na TUI, para
operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_network` e
`proxmox_network_action` aparecem no MCP, a seção Rede na web e a tela da
rede na TUI.
**Requisitos**: FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Listar as interfaces de rede de um nó

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Interfaces de rede do nó

  Scenario: lista
    Given a conexão "casa" e o nó "pve1" com "eno1", "bond0", "vmbr0" e "vmbr0.20"
    When o operador roda "proxmox network list --node pve1 --json"
    Then a saída traz cada interface com tipo, se está ativa, se sobe no boot, endereço IPv4 e IPv6, gateway, portas ou membros, VLAN e comentário

  Scenario: todos os nós
    When o operador roda "proxmox network list" sem "--node"
    Then a saída traz as interfaces de cada nó online e a lista dos nós offline

  Scenario: filtro por tipo
    When o operador roda "proxmox network list --node pve1 --type bridge"
    Then a saída traz só as bridges
```

#### AC-002 — Detalhe de uma interface

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Detalhe da interface

  Scenario: bridge
    When o operador roda "proxmox network show vmbr0 --node pve1"
    Then a saída mostra endereço, gateway, portas, se aceita VLAN, MTU, início no boot e comentário

  Scenario: bond
    When o operador roda "proxmox network show bond0 --node pve1"
    Then a saída mostra os membros, o modo e a interface primária

  Scenario: quem usa
    Then o detalhe de uma bridge lista as máquinas do nó com placa nela
    And o detalhe de uma interface física diz em que bridge ou bond ela está
```

#### AC-003 — Mudanças pendentes

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Mudanças que ainda não valem

  Scenario: há mudanças
    Given o nó "pve1" tem mudanças gravadas e não aplicadas
    When o operador roda "proxmox network list --node pve1"
    Then a saída avisa que há mudanças pendentes e mostra a diferença que o Proxmox informa
    And cada interface alterada vem marcada como pendente

  Scenario: sem mudanças
    Given o nó não tem mudanças pendentes
    Then a saída diz que a configuração gravada é a que está valendo

  Scenario: JSON
    Then "pending" traz a diferença em texto, ou nulo quando não há
```

#### AC-004 — Interface de gerência e leitura que falha

**Cobre**: US-001, FR-001, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-002 @AC-004
Feature: Interface de gerência e erros de leitura

  Scenario: interface de gerência
    Given "vmbr0" tem o endereço pelo qual a conexão alcança o nó
    Then a leitura marca "vmbr0" e as portas dela como de gerência

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                   | motivo                                   |
      | proxmox network list --node pve9          | o nó não existe, com os que existem      |
      | proxmox network show vmbr9 --node pve1    | a interface não existe, com as do nó     |
      | proxmox network list --node pve3          | o nó está offline                        |
      | proxmox network list --type roteador      | o tipo é inválido, com os aceitos        |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta
```

#### AC-005 — Criar uma bridge

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Criar bridge

  Scenario: plano
    When o operador roda "proxmox network create --node pve1 --type bridge --name vmbr1 --ports eno2 --address 10.0.1.1/24 --dry-run"
    Then o plano mostra a interface, o tipo, as portas, o endereço e que a mudança fica pendente até aplicar
    And nada é gravado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /nodes/pve1/network com iface "vmbr1", type "bridge", bridge_ports "eno2", cidr "10.0.1.1/24" e autostart 1
    And o resultado diz que a mudança está pendente e mostra o command de aplicar

  Scenario: bridge sem porta e com VLAN
    When o operador cria "vmbr2" sem "--ports" e com "--vlan-aware"
    Then a requisição leva bridge_vlan_aware 1 e nenhuma porta
```

#### AC-006 — Criar VLAN e bond

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Criar VLAN e bond

  Scenario: VLAN pelo nome
    When o operador roda "proxmox network create --node pve1 --type vlan --name vmbr0.30 --yes"
    Then a requisição leva iface "vmbr0.30" e type "vlan"

  Scenario: VLAN com nome próprio
    When o operador roda "proxmox network create --node pve1 --type vlan --name vlan30 --vlan-device eno1 --vlan-id 30 --yes"
    Then a requisição leva vlan-raw-device "eno1" e vlan-id 30

  Scenario: bond
    When o operador roda "proxmox network create --node pve1 --type bond --name bond1 --members eno2,eno3 --bond-mode 802.3ad --yes"
    Then a requisição leva slaves "eno2 eno3" e bond_mode "802.3ad"

  Scenario: padrões
    Then sem "--no-autostart" toda interface criada sobe no boot
```

#### AC-007 — Alterar uma interface

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-007
Feature: Alterar interface

  Scenario: plano com atual e novo
    Given "vmbr1" com endereço "10.0.1.1/24"
    When o operador roda "proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --comment rede-interna --dry-run"
    Then o plano mostra o valor atual e o novo de cada campo

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /nodes/pve1/network/vmbr1 com o tipo da interface e os campos novos

  Scenario: tirar um campo
    When o operador roda "proxmox network set vmbr1 --node pve1 --address= --gateway= --yes"
    Then a requisição leva "delete" com "cidr" e "gateway"

  Scenario: nada mudou
    When os valores pedidos são os atuais
    Then o command diz que nada mudou e não envia requisição
```

#### AC-008 — Remover uma interface

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-008
Feature: Remover interface

  Scenario: plano
    When o operador roda "proxmox network remove vmbr1 --node pve1 --dry-run"
    Then o plano mostra a interface, o que ela tem e que a remoção fica pendente até aplicar

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é DELETE /nodes/pve1/network/vmbr1

  Scenario: bridge em uso
    Given a VM 100 tem placa em "vmbr1"
    Then o plano avisa quais máquinas ficam sem rede nessa bridge

  Scenario: interface física
    When o operador tenta remover "eno1"
    Then o command recusa: interface física não é criada nem removida pelo SetupVibe
```

#### AC-009 — Aplicar e descartar as mudanças

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-009
Feature: Aplicar e descartar

  Scenario: plano de aplicar
    Given o nó "pve1" tem mudanças pendentes
    When o operador roda "proxmox network apply --node pve1 --dry-run"
    Then o plano mostra a diferença e avisa que a rede do nó é recarregada

  Scenario: aplicar
    When o operador roda "proxmox network apply --node pve1 --yes"
    Then a requisição é PUT /nodes/pve1/network
    And o command acompanha a tarefa e lê a rede de novo

  Scenario: descartar
    When o operador roda "proxmox network revert --node pve1 --yes"
    Then a requisição é DELETE /nodes/pve1/network
    And o resultado diz que as mudanças pendentes foram descartadas

  Scenario: nada pendente
    Given o nó não tem mudanças pendentes
    Then aplicar e descartar dizem que não há o que fazer e não enviam requisição
```

#### AC-010 — A interface de gerência é protegida

**Cobre**: US-002, FR-002, FR-003, NFR-002

```gherkin
@US-002 @FR-002 @FR-003 @NFR-002 @AC-010
Feature: Não cortar o próprio acesso

  Scenario: remover a interface de gerência
    Given "vmbr0" é a interface de gerência
    When o operador roda "proxmox network remove vmbr0 --node pve1 --yes"
    Then o command recusa e explica que por ela o nó é alcançado
    And nenhuma requisição é enviada

  Scenario: alterar a interface de gerência
    When o operador roda "proxmox network set vmbr0 --node pve1 --address 10.9.9.9/24 --yes"
    Then o command recusa e indica "--allow-management"

  Scenario: com a permissão explícita
    When o operador repete com "--allow-management"
    Then o plano avisa que o nó pode ficar inalcançável e a requisição é enviada

  Scenario: aplicar com mudança na gerência
    Given as mudanças pendentes tocam a interface de gerência
    Then o plano de aplicar traz o aviso em destaque e pede "--allow-management"
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-011
Feature: Validação das mudanças

  Scenario Outline: valor recusado
    When o operador roda "proxmox network create --node pve1 <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                              | motivo                                         |
      | --type bridge --name ponte                          | o nome de bridge segue vmbr e um número        |
      | --type bridge --name vmbr0                          | a interface já existe                          |
      | --type bridge --name vmbr5 --ports eno9             | a porta não existe no nó                       |
      | --type bridge --name vmbr5 --address 10.0.0.300/24  | o endereço é inválido                          |
      | --type bridge --name vmbr5 --gateway 10.0.0.1       | gateway pede um endereço                       |
      | --type vlan --name vlan30                           | falta a interface e o número da VLAN           |
      | --type vlan --name vmbr0.5000                       | o número da VLAN vai de 1 a 4094               |
      | --type bond --name bond1 --members eno2             | um bond pede pelo menos dois membros           |
      | --type bond --name bond1 --members eno2,eno3 --bond-mode rapido | o modo é inválido, com os aceitos  |

  Scenario: segundo gateway
    Given "vmbr0" já tem o gateway padrão do nó
    When o operador cria outra interface com "--gateway"
    Then o command recusa: o nó tem um gateway padrão por família

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega inteira ao operador
```

#### AC-012 — Rede do nó pela API do serviço

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-012
Feature: Rede do nó pela API

  Scenario: leitura
    When o cliente lê GET /api/v1/proxmox/casa/network?node=pve1
    Then a resposta traz as interfaces, a diferença pendente e a interface de gerência

  Scenario: uma interface
    When o cliente lê GET /api/v1/proxmox/casa/network/vmbr0?node=pve1
    Then a resposta traz o detalhe e quem usa a interface

  Scenario: OpenAPI
    Then as duas rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de rede pela API

**Cobre**: US-003, FR-003, FR-004, NFR-002

```gherkin
@US-003 @FR-003 @FR-004 @NFR-002 @AC-013
Feature: Mudar a rede pela API

  Scenario: plano
    When o cliente envia POST /api/v1/operations com "proxmox network create" e dry_run verdadeiro
    Then a resposta traz o plano, com o aviso de que a mudança fica pendente

  Scenario Outline: operação aceita
    When o cliente envia a operação "<command>"
    Then ela entra na fila como as outras do Proxmox

    Examples:
      | command                 |
      | proxmox network create  |
      | proxmox network set     |
      | proxmox network remove  |
      | proxmox network apply   |
      | proxmox network revert  |

  Scenario: gerência sem a permissão explícita
    When o cliente envia "proxmox network remove" para a interface de gerência
    Then a operação termina recusada, com o motivo, e nada chega ao Proxmox
```

#### AC-014 — API: erros e limites

**Cobre**: US-003, FR-004, NFR-001

```gherkin
@US-003 @FR-004 @NFR-001 @AC-014
Feature: Erros da rede pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código            |
      | a leitura sem sessão                          | 401    | session_required  |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found |
      | a leitura de um nó inexistente                | 404    | not_found         |
      | a leitura com tipo inválido                   | 400    | invalid_argument  |
      | uma operação com opção que o command não tem  | 400    | unknown_option    |

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha

  Scenario: valor vazio
    Then "--address", "--gateway", "--address6", "--gateway6", "--comment" e "--mtu" aceitam valor vazio, que tira o campo
```

#### AC-015 — Tools de rede no MCP

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-015
Feature: Rede do nó pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_network" e "proxmox_network_action" aparecem e o total é 85

  Scenario: leitura
    When o cliente chama "proxmox_network" com o nó "pve1"
    Then o resultado traz as interfaces, a diferença pendente e a interface de gerência

  Scenario: uma interface
    When o cliente chama "proxmox_network" com o nó "pve1" e a interface "vmbr0"
    Then o resultado traz o detalhe e quem usa

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações com plano e confirmação

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-016
Feature: Mudar a rede pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_network_action" com a ação "create"
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a mudança é gravada e o resultado diz que está pendente

  Scenario: sem confirmação
    When o cliente chama com dry_run falso e sem confirm
    Then a tool recusa

  Scenario: gerência
    When a ação toca a interface de gerência sem allow_management
    Then a tool recusa com o motivo
```

#### AC-017 — MCP: edições, paridade e recusas

**Cobre**: US-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @AC-017
Feature: Limites da rede no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os sete commands nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_network_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                              | motivo                                  |
      | a ação "create" sem tipo                | falta o tipo                            |
      | a ação "apply" com nome de interface    | a opção não vale para a ação            |
      | um campo que o esquema não tem          | campo desconhecido                      |
```

#### AC-018 — Web: redes do nó

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-018
Feature: Seção Rede na página do Proxmox

  Scenario: tabela
    When o operador abre /proxmox
    Then a seção Rede mostra, por nó, as interfaces com ID, tipo, estado, endereço, portas e início no boot

  Scenario: detalhe
    When o operador abre uma interface
    Then o detalhe mostra os campos, quem usa e as ações que valem para ela

  Scenario: gerência
    Then a interface de gerência aparece marcada, com a explicação
```

#### AC-019 — Web: criar, alterar e remover

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-019
Feature: Mudar a rede pela web

  Scenario: criar
    When o operador escolhe Nova interface, o tipo Bridge e preenche o nome e as portas
    Then o plano aparece e, ao confirmar, a operação "proxmox network create" é enviada

  Scenario: alterar
    When o operador edita o comentário de uma bridge
    Then a operação leva só o campo que mudou

  Scenario: remover
    When o operador remove uma bridge em uso
    Then o plano avisa quais máquinas ficam sem rede

  Scenario: campos por tipo
    Then o formulário mostra portas na bridge, membros e modo no bond, e interface e número na VLAN
```

#### AC-020 — Web: pendências, aplicar e estados

**Cobre**: US-003, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-002 @AC-020
Feature: Aplicar pela web

  Scenario: faixa de pendências
    Given o nó tem mudanças pendentes
    Then a seção mostra a faixa com a diferença e as ações Aplicar e Descartar

  Scenario: aplicar
    When o operador escolhe Aplicar
    Then o plano mostra a diferença e o aviso de que a rede do nó é recarregada

  Scenario: gerência
    When o operador tenta remover a interface de gerência
    Then a ação aparece desligada, com o motivo

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e nó offline
```

#### AC-021 — TUI: redes do nó

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-021
Feature: Rede na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla da rede
    Then a tela lista as interfaces do nó em foco, com tipo, estado, endereço e portas

  Scenario: detalhe
    When o operador seleciona uma interface
    Then o painel mostra os campos, quem usa e as ações que valem

  Scenario: pendências
    Given o nó tem mudanças pendentes
    Then a tela mostra o aviso, a diferença e as ações de aplicar e descartar
```

#### AC-022 — TUI: mudar a rede

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-022
Feature: Mudar a rede pela TUI

  Scenario: criar
    When o operador escolhe criar, o tipo e preenche os campos
    Then a TUI mostra o plano, pede confirmação, mostra o progresso e o resultado

  Scenario: alterar e remover
    Then as duas ações seguem o mesmo fluxo, com o valor atual e o novo no plano

  Scenario: gerência
    When o operador tenta remover a interface de gerência
    Then a TUI diz o motivo e não executa

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-007, NFR-001, NFR-003

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @AC-023
Feature: Teclas da rede na TUI

  Scenario: barra e ajuda
    Then a tecla da rede aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os sete commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a tela trata vazio, erro de leitura, permissão negada e nó offline, com símbolo, cor e palavra

  Scenario: quadros de referência
    Then a tela da rede, o formulário e o plano de aplicar têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox network list` e `proxmox network show <interface>` devem ler as interfaces de rede de um nó (física, bridge, bond e VLAN): tipo, estado, início no boot, endereços, gateway, portas ou membros, VLAN, MTU e comentário, com a diferença das mudanças pendentes, a marca da interface de gerência e quem usa cada bridge.
- **FR-002**: `proxmox network create`, `proxmox network set <interface>` e `proxmox network remove <interface>` devem gravar a criação, a alteração e a remoção de bridge, VLAN e bond como mudança pendente do nó, com validação antes do envio, plano com valor atual e novo, e a recusa de tocar a interface de gerência sem `--allow-management`.
- **FR-003**: `proxmox network apply` deve aplicar as mudanças pendentes de um nó, mostrando a diferença no plano e acompanhando a tarefa, e `proxmox network revert` deve descartá-las; os dois dizem que não há o que fazer quando nada está pendente.
- **FR-004**: A API do serviço deve ler a rede do nó em `GET /api/v1/proxmox/:connection/network` e uma interface em `GET /api/v1/proxmox/:connection/network/:iface`, aceitar os cinco commands de escrita em `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-005**: O MCP deve registrar `proxmox_network` (leitura) e `proxmox_network_action` (criar, alterar, remover, aplicar e descartar, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.
- **FR-006**: A web deve mostrar a seção Rede na página do Proxmox, com a tabela de interfaces por nó, o detalhe, os formulários de criar e alterar por tipo, a remoção, e a faixa de mudanças pendentes com Aplicar e Descartar.
- **FR-007**: A aba Proxmox da TUI deve ter a tela da rede do nó em foco, com a lista, o detalhe, as mudanças pendentes e as ações de criar, alterar, remover, aplicar e descartar, cada uma com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o nó ou a interface não existe, o nó está offline, um valor é inválido ou falta a permissão; o erro do Proxmox chega inteiro.
- **NFR-002**: nenhuma mudança vale sem o passo explícito de aplicar; o plano de aplicar mostra a diferença; a interface pela qual o nó é alcançado não é removida, e só é alterada ou aplicada com `--allow-management`, com o aviso de que o nó pode ficar inalcançável.
- **NFR-003**: paridade: o teste de paridade cobre os sete commands nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Nó sem `ifupdown2`: o Proxmox recusa aplicar sem reinício; a mensagem
  dele chega inteira e o command diz que a mudança vale no próximo reinício
  do nó.
- Mudanças pendentes feitas por outra pessoa na interface do Proxmox:
  aparecem na leitura e entram no plano de aplicar, que mostra a diferença
  inteira.
- Interface de gerência: a que tem o endereço pelo qual a conexão alcança o
  nó, ou a que tem o gateway padrão quando o endereço não bate (conexão por
  nome ou local), com as portas e os membros dela.
- Bridge em uso por máquinas: a remoção avisa quais ficam sem rede.
- Porta que já está em outra bridge ou bond: recusada antes do envio.
- Dois gateways padrão da mesma família: recusado antes do envio.
- Interface de Open vSwitch ou de SDN: aparece na leitura como somente
  leitura.
- Alterar uma interface: o pedido leva o tipo e os endereços atuais junto
  dos campos novos, porque o Proxmox refaz o método e as famílias só com o
  que recebe. Interface com DHCP ou endereço automático não é alterada pela
  API sem virar endereço fixo: o command recusa e explica.
- Conexão local: a diferença pendente vem da comparação dos dois arquivos
  de rede do próprio nó. Para outro nó do cluster não há como saber: a
  leitura diz que as pendências são desconhecidas, e aplicar e descartar
  recusam.
- Interface de gerência não identificada: a leitura avisa, e alterar e
  aplicar pedem `--allow-management`.
- Nó offline: nenhuma leitura nem mudança; os outros nós seguem.
- Token sem `Sys.Audit` ou `Sys.Modify`: a ação falha com a permissão que
  falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0098 é a base: transporte,
conexões, leitura de nós e guests, tarefas e a leitura das bridges usada na
criação de máquinas.

#### Arquitetura e módulos

- `shared/proxmox/network.ts`: a leitura das interfaces e das pendências, a
  interface de gerência, quem usa cada bridge, e os planos e a execução de
  criar, alterar, remover, aplicar e descartar.
- `shared/commands/proxmox.ts`: os sete commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Duas rotas de leitura novas (`/network` e `/network/:iface`). As escritas
são operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `NetworkSection`, `NetworkDialog` e `NetworkPending` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-network.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Aplicar a rede é uma tarefa do Proxmox, acompanhada pelo mecanismo de
tarefas que as outras ações já usam. As demais escritas respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/network.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-network}.ts
shared/tests/proxmox-{network,network-write,network-api,network-mcp}.test.ts
shared/tests/tui-proxmox-network.test.ts
web/src/modules/proxmox/{NetworkSection,NetworkDialog,NetworkPending}.tsx
web/src/modules/proxmox/network-messages.ts
web/tests/modules/proxmox-network.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. A rede e as mudanças pendentes vivem no nó do Proxmox.

#### Estados e transições

Uma mudança passa por gravada (pendente), aplicada ou descartada. A
interface lida traz o estado ativo ou inativo e a marca de pendente.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Rede na página do Proxmox, na web, com tabela, detalhe,
formulários e a faixa de mudanças pendentes, e a tela da rede na aba
Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento, imagens, backups, agendamentos e a seção Rede, com as interfaces de cada nó e as mudanças pendentes |
| Aba Proxmox (TUI) | os mesmos dados e a tela da rede do nó em foco |

#### Fluxo de informação e navegação

`/proxmox` → seção Rede → linha da interface → detalhe → Editar ou
Remover → plano → resultado → a faixa de mudanças pendentes → Aplicar →
plano com a diferença → tarefa → leitura nova. Na TUI: nó em foco → tecla
da rede → lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Rede — **Destino**:
  a seção Rede de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Nova interface: tipo (Bridge, VLAN ou Bond), nó, nome, e os campos do
  tipo: portas e aceitar VLAN na bridge; interface e número na VLAN;
  membros, modo e primária no bond. Em todos: endereço e gateway em IPv4 e
  IPv6, MTU, subir no boot e comentário. O nome sugerido é o próximo livre.
- Editar: os mesmos campos com os valores atuais, sem o tipo e o nome; o
  botão de enviar libera quando algo mudou.
- Remover: ação independente, com o plano que diz o que a interface tem e
  quem a usa.
- Aplicar e Descartar: na faixa de mudanças pendentes, cada um com plano.

#### Composição e disposição

A seção Rede fica depois do armazenamento. Uma tabela por nó, em largura
total, com a coluna ID (o nome da interface). A faixa de mudanças pendentes
fica acima da tabela do nó, com a diferença numa região que rola. O detalhe
abre num painel na mesma tela. Em 390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`) e os do módulo Proxmox das specs 0091 a 0098 (`Meta`,
`RadioCards`, `usePlannedForm`, `useNodeRead`). Componente novo ganha
story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, com pendências, sem pendências, plano, plano recusado, tarefa em
andamento, tarefa com falha e resultado. A linha da tabela é link por mouse
e teclado, o motivo de uma ação desligada fica ligado a ela, e a diferença
pendente é uma região com foco pelo teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Rede — Tarefa: T029
- **consultar**: a linha da interface é link por mouse e teclado e abre o painel de detalhe dela na mesma tela — Tarefa: T029
- **criar**: formulário de criação de bridge, VLAN e bond, aberto pelo botão Nova interface — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão da interface, independente, que confirma a consequência antes de executar — Tarefa: T031

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-004 e FR-005.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0098: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-network.test.ts` | Passed: `bun test shared/tests/proxmox-network.test.ts` com 22 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-007, AC-008, AC-010, AC-011 | Unidade | `shared/tests/proxmox-network-write.test.ts` | Passed: `bun test shared/tests/proxmox-network-write.test.ts` com 46 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-009, AC-010, AC-013 | Unidade | `shared/tests/proxmox-network-write.test.ts` | Passed: `bun test shared/tests/proxmox-network-write.test.ts` com 46 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-network-api.test.ts` | Passed: `bun test shared/tests/proxmox-network-api.test.ts` com 19 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-network-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-network-mcp.test.ts` com 17 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-network.test.tsx` | Passed: `bun test web/tests/modules/proxmox-network.test.tsx` com 24 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-network.test.ts` | Passed: `bun test shared/tests/tui-proxmox-network.test.ts` com 76 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-network.test.ts` | Passed: `bun test shared/tests/proxmox-network.test.ts` com 22 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-004, AC-008, AC-009, AC-010, AC-013, AC-016, AC-020, AC-022 | Unidade | `shared/tests/proxmox-network.test.ts` | Passed: `bun test shared/tests/proxmox-network.test.ts` com 22 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-network-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-network-mcp.test.ts` com 17 casos e 0 falhas; `bun run validate` com 3813 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-network.test.ts shared/tests/proxmox-network-write.test.ts shared/tests/proxmox-network-api.test.ts shared/tests/proxmox-network-mcp.test.ts web/tests/modules/proxmox-network.test.tsx shared/tests/tui-proxmox-network.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar as interfaces de rede de um nó) em `shared/tests/proxmox-network.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (detalhe de uma interface) em `shared/tests/proxmox-network.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (mudanças pendentes) em `shared/tests/proxmox-network.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (interface de gerência e leitura que falha) em `shared/tests/proxmox-network.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar uma bridge) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (criar vlan e bond) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (alterar uma interface) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (remover uma interface) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (aplicar e descartar as mudanças) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (a interface de gerência é protegida) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-network-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (rede do nó pela api do serviço) em `shared/tests/proxmox-network-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de rede pela api) em `shared/tests/proxmox-network-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e limites) em `shared/tests/proxmox-network-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de rede no mcp) em `shared/tests/proxmox-network-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações com plano e confirmação) em `shared/tests/proxmox-network-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e recusas) em `shared/tests/proxmox-network-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: redes do nó) em `web/tests/modules/proxmox-network.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: criar, alterar e remover) em `web/tests/modules/proxmox-network.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: pendências, aplicar e estados) em `web/tests/modules/proxmox-network.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: redes do nó) em `shared/tests/tui-proxmox-network.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-network.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: mudar a rede) em `shared/tests/tui-proxmox-network.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-network.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-network.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-network.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura das interfaces, das mudanças pendentes, da interface de gerência e de quem usa cada bridge em `shared/proxmox/network.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-020, AC-022, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-020","AC-022","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/network.ts"],"commands":[{"run":"bun test shared/tests/proxmox-network.test.ts shared/tests/proxmox-network-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução de criar, alterar, remover, aplicar e descartar, com a validação e a proteção da interface de gerência, em `shared/proxmox/network.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","NFR-001","NFR-002"],"files":["shared/proxmox/network.ts"],"commands":[{"run":"bun test shared/tests/proxmox-network.test.ts shared/tests/proxmox-network-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands `proxmox network list`, `show`, `create`, `set`, `remove`, `apply` e `revert` em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, US-002, FR-001, FR-002, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","US-002","FR-001","FR-002","FR-003"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-network.test.ts shared/tests/proxmox-network-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura da rede em `shared/service/api/routes/proxmox.ts`, aceitar os cinco commands de escrita em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-020, AC-022, AC-023, US-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-020","AC-022","AC-023","US-003","FR-004","NFR-001","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-network-api.test.ts shared/tests/proxmox-network-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_network` e `proxmox_network_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-013, AC-015, AC-016, AC-017, AC-020, AC-022, AC-023, US-003, FR-005, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-network-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-013","AC-015","AC-016","AC-017","AC-020","AC-022","AC-023","US-003","FR-005","NFR-002","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-network-api.test.ts shared/tests/proxmox-network-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem das interfaces de cada nó em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe da interface, em `web/src/modules/proxmox/NetworkSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-001"],"files":["web/src/modules/proxmox/NetworkSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-network.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar interface em `web/src/modules/proxmox/NetworkDialog.tsx`, com story — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-001"],"files":["web/src/modules/proxmox/NetworkDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-network.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar interface e a faixa de mudanças pendentes com Aplicar e Descartar em `web/src/modules/proxmox/NetworkPending.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/network-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-013, AC-016, AC-018, AC-019, AC-020, AC-022, US-003, FR-006, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-013","AC-016","AC-018","AC-019","AC-020","AC-022","US-003","FR-006","NFR-002"],"files":["web/src/modules/proxmox/NetworkPending.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/network-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-network.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela da rede na TUI em `shared/tui/proxmox-network.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-020, AC-021, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-network.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-020","AC-021","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002","NFR-003"],"files":["shared/tui/proxmox-network.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-network.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-004, FR-005 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-004","FR-005"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-network-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-003 — Depends: T033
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

- Specs 0090 a 0098 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.112`.
- Proxmox VE 8 ou superior para o uso real, com `ifupdown2` para aplicar
  sem reiniciar.

#### Riscos

- Mudança que tira o nó da rede → nada vale sem aplicar, o plano mostra a
  diferença, e a interface de gerência é protegida.
- Interface de gerência mal identificada → dois sinais (endereço da conexão
  e gateway padrão), a marca aparece na leitura, e o lote 1 testa conexão
  por nome, por endereço e local.
- Mudanças pendentes de outra origem aplicadas junto → o plano de aplicar
  mostra a diferença inteira, não só o que o SetupVibe gravou.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler e `Sys.Modify` para gravar e
  aplicar, em `/nodes/<nó>`. A lista vem da documentação da API e não foi
  conferida num servidor; o lote dos manuais confere nos fontes públicos do
  Proxmox.
- A leitura pela API traz a diferença pendente; conferido nos fontes no
  lote 1. Pelo `pvesh` ela não vem, e o transporte local compara os
  arquivos do nó.

### 17. Decisões

- **DEC-001**: esta spec cobre bridge, VLAN e bond de Linux; Open vSwitch e
  SDN só na leitura; cluster, usuários, firewall e Proxmox Backup Server vão
  para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: criar, alterar e remover só gravam a mudança pendente;
  aplicar e descartar são commands separados, e nenhum command aplica por
  conta própria.
- **DEC-004**: a interface de gerência não é removida. Alterá-la, mexer nas
  portas dela ou aplicar mudanças que a tocam pede `--allow-management`
  (`allow_management` no MCP), com o aviso de que o nó pode ficar
  inalcançável.
- **DEC-008**: o plano de aplicar e o de descartar trazem a impressão
  digital da diferença pendente. A execução pela API aceita essa impressão
  e, pelo MCP, a exige: se a diferença mudou desde o plano, a execução é
  recusada antes de qualquer requisição.
- **DEC-005**: interface física não é criada nem removida; o comentário, o
  MTU e o início no boot dela podem ser alterados.
- **DEC-006**: no MCP há duas tools: `proxmox_network` (leitura) e
  `proxmox_network_action` (as cinco escritas).
- **DEC-007**: na web a rede fica numa seção da página do Proxmox, sem rota
  nova.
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
| 2026-12-26 | 8 | Estimativa inicial: leitura e mudança da rede do nó nas cinco superfícies, com mudanças pendentes, aplicar, descartar e a proteção da interface de gerência, sem tabela nova. |
