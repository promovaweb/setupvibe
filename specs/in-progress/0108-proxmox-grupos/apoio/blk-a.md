# Especificação integrada: Proxmox VE: pools de recursos, etiquetas e ações em grupo

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0108 |
| Slug | 0108-proxmox-grupos |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0107 com pools de recursos, etiquetas e ações em grupo: um módulo de lógica novo, uns vinte commands, cinco rotas de leitura, as operações de escrita com andamento por guest, duas tools no MCP, uma seção nova e a seleção múltipla na lista de guests da web com mockup e Storybook, uma tela e a seleção múltipla na TUI, e manuais de quatro edições em dois idiomas. Desligar um grupo ou um nó inteiro derruba várias máquinas de uma vez. Sem tabela nova. |
| ClickUp Task | 17tr6jhmr0d |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Grupos e seleção múltipla na página do Proxmox da web, ações de nó inteiro na página do nó, e a tela de grupos na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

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

