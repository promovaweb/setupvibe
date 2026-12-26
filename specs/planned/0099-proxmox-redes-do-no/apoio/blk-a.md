# Especificação integrada: Proxmox VE: redes do nó

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0099 |
| Slug | 0099-proxmox-redes-do-no |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0098 com a rede do nó: um módulo de lógica novo com leitura, mudanças pendentes, aplicar e descartar, sete commands, duas rotas de leitura, duas tools no MCP, três componentes na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Uma mudança errada tira o nó da rede, e a interface de gerência é protegida. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpwu |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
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

