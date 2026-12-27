# Especificação integrada: Proxmox VE: firewall

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0102 |
| Slug | 0102-proxmox-firewall |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0101 com o firewall: um módulo de lógica novo com três níveis (datacenter, nó e máquina) e cinco recursos (regra, grupo, alias, conjunto de IP e opções), uns vinte commands, rotas de leitura, duas tools no MCP, uma seção com cinco abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Não há segredo; o perigo é trancar a gerência para fora e gravar sobre uma lista de regras que mudou. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqft |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Firewall na página do Proxmox, na web, e a tela do firewall na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0101 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos e o acesso do Proxmox. O firewall do Proxmox, que decide o
que entra e sai do datacenter, de cada nó e de cada máquina, ainda pede a
interface do Proxmox. Quem cria uma máquina pelo SetupVibe não consegue
abrir a porta 443 dela nem conferir o que está exposto. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim.

#### Resultado desejado

O operador vê o firewall dos três níveis, cria, altera, move e remove
regras, gere grupos de segurança, aliases e conjuntos de IP e liga ou
desliga o firewall de cada nível, pela CLI, pela API, pelo MCP, pela web e
pela TUI, sem trancar a própria gerência para fora.

#### Métricas de sucesso

- Uma máquina nova tem a porta 443 aberta e o resto fechado sem abrir a
  interface do Proxmox.
- A leitura diz se a porta de gerência está coberta antes de qualquer
  mudança.
- Ligar o firewall do datacenter sem regra de gerência é recusado.
- Nenhuma escrita grava sobre uma lista de regras que mudou.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0101 em 27/12/2026: nenhum
  module lê nem grava em `/firewall`. A criação de máquina (spec 0094) e a
  rede (spec 0095) aceitam a opção `firewall` da placa de rede, que só
  marca a placa como filtrada.
- A proteção do próprio acesso da spec 0101 (`--allow-self`, ausente no
  MCP) e a da interface de gerência da spec 0099 (`--allow-management`)
  definem o desenho da proteção desta spec.

#### Fontes e contexto consultados

- `specs/completed/0099-proxmox-redes-do-no/spec.md`,
  `specs/in-progress/0101-proxmox-acesso/spec.md` e os relatórios dos
  lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `/cluster/firewall/options`, `rules`,
  `groups` (e `groups/{group}` com as regras), `aliases`, `ipset` (e
  `ipset/{name}` com as entradas), `macros` e `refs`;
  `/nodes/{node}/firewall/options`, `rules` e `log`;
  `/nodes/{node}/{qemu|lxc}/{vmid}/firewall/options`, `rules`, `aliases`,
  `ipset`, `log` e `refs`. Campos de regra: `pos`, `type` (`in`, `out` ou
  `group`), `action` (`ACCEPT`, `DROP`, `REJECT` ou o nome do grupo),
  `enable`, `macro`, `proto`, `source`, `dest`, `sport`, `dport`, `iface`,
  `log`, `comment`, `digest` e `moveto`. Opções do datacenter: `enable`,
  `policy_in`, `policy_out`. Opções da máquina: `enable`, `dhcp`,
  `ipfilter`, `macfilter`, `ndp`, `radv`, `policy_in`, `policy_out`.
- Regra do Proxmox: o firewall do datacenter desligado desliga tudo; com
  ele ligado, o Proxmox mantém regras próprias que aceitam a gerência a
  partir da rede local do nó, e quem chega de fora dela precisa de regra.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: regras, grupos, aliases, conjuntos de IP, opções, macros e log
  ficam nesta spec. O firewall das redes do SDN (`vnets`) e as opções
  finas do nó (conntrack, níveis de log por tipo) aparecem só na leitura
  (DEC-001).
- Trancar-se para fora: a proteção cobre a porta de gerência (DEC-004).
- Ordem das regras: a posição é o identificador, sempre conferida com o
  digest (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura de opções, regras, grupos, aliases, conjuntos de IP, macros e log
  no datacenter, no nó e na máquina.
- Criar, alterar, ligar, desligar, mover e remover regras, inclusive dentro
  de grupos de segurança.
- Criar, alterar e remover grupos, aliases e conjuntos de IP, com as
  entradas.
- Ligar e desligar o firewall de cada nível e mudar as políticas.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Firewall das redes do SDN e o motor `nftables` em prévia.
- Opções finas do nó (conntrack, `nosmurfs`, `tcpflags`, níveis de log por
  tipo): só leitura.
- Editar os arquivos `.fw` no disco e regras de `iptables` fora do Proxmox.
- Acompanhar o log ao vivo: a leitura traz as últimas linhas.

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
  contexto de um agente (não há segredo nesta spec).
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o que está aberto (P1)

Como operador, quero ver as regras, os grupos, os aliases, os conjuntos e
as opções do firewall em cada nível, para saber o que está exposto antes de
mexer.

**Por que P1**: toda mudança parte da leitura, e ela diz se a gerência está
coberta.
**Teste independente**: `firewall rule list --guest 100 --json` devolver as
regras da máquina na ordem em que valem.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Abrir e fechar com segurança (P1)

Como operador, quero criar, alterar, mover e remover regras e gerir os
objetos e as opções do firewall, para expor só o que precisa sem me trancar
para fora.

**Por que P1**: é a ação que a spec entrega, e um erro aqui fecha o
servidor ou o abre demais.
**Teste independente**: `firewall rule add` abrir a 443 de uma máquina e
`firewall options set --enable` ser recusado sem regra de gerência.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002, NFR-003

#### US-003 — Ter o firewall em todas as superfícies (P1)

Como operador, quero o firewall na API, no MCP, na web e na TUI, para
operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_firewall` e
`proxmox_firewall_action` aparecem no MCP, a seção Firewall na web e a tela
do firewall na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004

