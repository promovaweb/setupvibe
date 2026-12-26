# Especificação integrada: Proxmox VE: console

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0098 |
| Slug | 0098-proxmox-console |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0097 com o console: um módulo de lógica novo com sessão de terminal por WebSocket e execução local, dois commands de terminal, `console` no detalhe do guest e nos nós, uma tool no MCP, um componente na web com mockup e Storybook, a cessão do terminal na TUI e manuais de quatro edições em dois idiomas. O tíquete da sessão é segredo e fica fora de todas as saídas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpp2 |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (Abrir console no detalhe do guest e Abrir shell nos nós, na web, e o console na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0097 deixaram o SetupVibe 2 criar, configurar e manter
máquinas do Proxmox. Quando uma máquina não responde pela rede, ou acabou
de ser criada sem chave de SSH, o operador ainda abre a interface do
Proxmox, procura a máquina e clica em Console. O Luiz pediu em 23/12/2026
o "suport total para manipulação do proxmox tanto por api quando local" e
"tudo que for possivel fazer", e em 26/12/2026 mandou seguir o programa
até o fim; a spec 0097 deixou o console para esta.

#### Resultado desejado

O operador entra no console de texto de um contêiner, de uma VM com porta
serial ou no shell de um nó direto do terminal, pela CLI ou pela TUI, com
a conexão que já está gravada. Para o console gráfico, a CLI, a TUI, a
web, a API e o MCP entregam o endereço certo da interface do Proxmox. A
sessão é de uma pessoa num terminal: a API, o MCP e a web não a abrem, e
o tíquete dela não aparece em lugar nenhum.

#### Métricas de sucesso

- Um contêiner recém-criado é acessado pelo console sem abrir a interface
  do Proxmox.
- O terminal volta ao modo normal em todo fim de sessão, com ou sem erro.
- Nenhuma saída, resposta ou registro traz o tíquete ou a credencial.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0097 em 26/12/2026:
  `shared/proxmox/transport.ts` fala com a API por token e com o `pvesh`
  no próprio nó; `shared/proxmox/connections.ts` guarda o endereço e a
  credencial no cofre; `shared/proxmox/resources.ts` lê nós e guests.
  Nenhum módulo abre WebSocket para o Proxmox.
- `shared/service/api/operations/catalog.ts` já tem `TERMINAL_ONLY`, com
  `qemu vm console`: é o precedente de um command que pede terminal e fica
  fora da rota de operações. A TUI já cede o terminal a um programa
  (`renderer.suspend()` em `shared/tui/accounts.ts` e
  `shared/tui/docker-stacks.ts`).

#### Fontes e contexto consultados

- `specs/completed/0097-proxmox-cloud-init/spec.md` e os relatórios dos
  cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `POST /nodes/{node}/lxc/{vmid}/termproxy`,
  `POST /nodes/{node}/qemu/{vmid}/termproxy` (com `serial`) e
  `POST /nodes/{node}/termproxy` devolvem `port`, `ticket`, `user` e
  `upid`. O terminal segue pelo WebSocket
  `GET /nodes/{node}/<tipo>/{vmid}/vncwebsocket` (`port` e `vncticket`),
  com a credencial da API no cabeçalho. O protocolo do terminal é o do
  xterm.js do Proxmox: a primeira linha é `<user>:<ticket>`, a resposta é
  `OK`, a entrada vai como `0:<tamanho>:<dados>`, o tamanho da janela como
  `1:<colunas>:<linhas>:` e o sinal de vida como `2`.
- A interface web do Proxmox abre o console por parâmetros de endereço:
  `?console=kvm&novnc=1&vmid=<id>&node=<nó>`,
  `?console=lxc&xtermjs=1&vmid=<id>&node=<nó>` e
  `?console=shell&xtermjs=1&node=<nó>`.
- No próprio nó: `qm terminal <vmid>` (porta serial da VM) e
  `pct console <vmid>`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: console de texto no terminal e endereço do console gráfico
  ficam nesta spec; o console embutido na web (xterm.js e noVNC atrás do
  serviço), redes do nó, cluster, usuários, firewall e Proxmox Backup
  Server vão para as seguintes (DEC-001).
- Sessão só no terminal: uma sessão de console é interativa e leva um
  tíquete; o PR-004 proíbe segredo no contexto de um agente. A API, o MCP
  e a web entregam o endereço e o command (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Console de texto de contêiner e de VM com porta serial, pela API e no
  próprio nó.
- Shell de um nó pela API.
- Endereço do console na interface do Proxmox, para VM, contêiner e nó.
- `console` no detalhe do guest e nos nós, na API, no MCP e na web.
- CLI e TUI com a sessão; API, MCP e web com o endereço e o command.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Console embutido na web do SetupVibe (xterm.js e noVNC).
- Console gráfico dentro do terminal e SPICE.
- Criar a porta serial de uma VM: o command explica como fazer.
- Enviar teclas ou comandos a uma sessão por API ou por MCP.
- Redes do nó, cluster, usuários e firewall do Proxmox.
- Proxmox Backup Server.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  desta spec existe nas três superfícies e na CLI; a sessão de terminal é
  marcada como de terminal, como `qemu vm console`.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado. Abrir um console não muda estado: mostra a máquina e a tecla
  de saída antes de ceder o terminal.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte e WebSocket falsos; nenhum teste chama
  um servidor Proxmox real nem roda `pvesh`, `qm` ou `pct`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Achar o console de uma máquina (P1)

Como operador, quero o endereço do console de uma VM, de um contêiner ou
de um nó, para abrir o console gráfico sem procurar na interface do
Proxmox.

**Por que P1**: é o caminho para a VM sem porta serial e para quem está
na web.
**Teste independente**: `guest console 100 --link --json` devolver o
endereço do noVNC da VM 100.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Entrar no console pelo terminal (P1)

Como operador, quero entrar no console de texto de uma máquina e no shell
de um nó pelo terminal, para consertar uma máquina que não responde pela
rede.

**Por que P1**: é o acesso de emergência, e o contêiner criado pelo
SetupVibe sem chave só é alcançado assim.
**Teste independente**: `guest console 200` pedir `termproxy`, abrir o
WebSocket e repassar as teclas.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002

#### US-003 — Ter o console em todas as superfícies (P1)

Como operador, quero o console na TUI e o endereço dele na web, na API e
no MCP, para que eu ou um agente saiba como chegar à máquina.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: a tool `proxmox_console` aparece no MCP, Abrir
console aparece no detalhe do guest na web e a tecla do console na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003

