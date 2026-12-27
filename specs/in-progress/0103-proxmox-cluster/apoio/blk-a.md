# Especificação integrada: Proxmox VE: cluster e alta disponibilidade

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0103 |
| Slug | 0103-proxmox-cluster |
| Status | Implementing |
| Effort | 9 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0102 com o cluster e a alta disponibilidade: um módulo de lógica novo com leitura do cluster, das opções do datacenter e da alta disponibilidade, uns vinte commands, rotas de leitura, duas tools no MCP, uma seção com quatro abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Há ações que não se desfazem (criar cluster e remover nó), que o Proxmox só aceita por root@pam. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqgy |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Cluster na página do Proxmox, na web, e a tela do cluster na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0102 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos, o acesso e o firewall do Proxmox. O SetupVibe já lê os nós
e migra máquinas entre eles, mas não mostra se o cluster tem quórum, não
muda as opções do datacenter, não põe uma máquina na alta disponibilidade e
não monta um cluster. Tudo isso ainda pede a interface do Proxmox ou o
`pvecm` no nó. O Luiz pediu em 23/12/2026 o "suport total para manipulação
do proxmox tanto por api quando local" e "tudo que for possivel fazer", e
em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê o estado do cluster e da alta disponibilidade, muda as opções
do datacenter, põe e tira máquinas da alta disponibilidade, gere os grupos,
cria um cluster e remove um nó desligado pela conexão local, e recebe o
plano e o `pvecm add` para juntar um nó, pela CLI, pela API, pelo MCP, pela
web e pela TUI, sem que nenhuma superfície peça a senha do outro nó e sem
derrubar o cluster.

#### Métricas de sucesso

- O quórum e os votos aparecem antes de qualquer mudança.
- Uma máquina entra na alta disponibilidade sem abrir a interface do
  Proxmox.
- O plano de entrada traz o `pvecm add` pronto, e nenhuma superfície pede
  a senha do outro nó.
- Remover o nó da conexão, um nó online ou um nó que tira o quórum é
  recusado.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0102 em 27/12/2026:
  `shared/proxmox/resources.ts` lê `/cluster/status` só para os endereços
  dos nós e `/cluster/resources` para máquinas e armazenamentos; não há
  leitura de quórum, de `/cluster/options`, de `/cluster/ha` nem de
  `/cluster/config`. `proxmox migrate` (spec 0092) move máquinas entre nós.
- A senha de armazenamento da spec 0100 e a de usuário da spec 0101
  definem o desenho do segredo; a spec 0101 também mostrou que nem toda
  rota do Proxmox aceita token de API.

#### Fontes e contexto consultados

- `specs/completed/0100-proxmox-armazenamentos/spec.md`,
  `specs/completed/0101-proxmox-acesso/spec.md` e os relatórios dos lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /cluster/status`;
  `GET /cluster/config/nodes`, `GET /cluster/config/totem`,
  `POST /cluster/config` (`clustername`, `link0`, `link1`, `nodeid`,
  `votes`), `GET` e `POST /cluster/config/join` (`hostname`, `password`,
  `fingerprint`, `link0`, `force`), `DELETE /cluster/config/nodes/{node}`;
  `GET` e `PUT /cluster/options`; `GET /cluster/ha/status/current` e
  `manager_status`; `/cluster/ha/resources` (`sid`, `state`, `group`,
  `max_restart`, `max_relocate`, `comment`), com `migrate` e `relocate`;
  `/cluster/ha/groups` (`group`, `nodes`, `restricted`, `nofailback`,
  `comment`), trocados por regras em versões novas.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: estado do cluster, opções do datacenter, alta disponibilidade
  (recursos e grupos), criar cluster, entrar e remover nó ficam nesta spec.
  Regras de alta disponibilidade das versões novas, QDevice, replicação e
  Ceph ficam fora (DEC-001).
- Segredo: a senha do outro nó segue a regra das specs 0100 e 0101
  (DEC-003).
- Se o Proxmox não aceitar criar cluster ou entrar por token de API, ou se
  a conexão local só puder passar a senha como argumento, o command recusa
  antes do envio e indica o `pvecm` no nó, como a spec 0101 fez com a troca
  de senha (DEC-004).
- Achado do lote 1, nos fontes do `pve-cluster`: criar cluster, entrar e
  remover nó só aceitam `root@pam` em pessoa, nunca token; e as escritas
  da alta disponibilidade pedem `Sys.Console` em `/` (DEC-008).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura do cluster, das opções do datacenter, dos dados de entrada e da
  alta disponibilidade.
- Mudar as opções do datacenter.
- Pôr, alterar, tirar, migrar e realocar recursos de alta disponibilidade;
  criar, alterar e remover grupos.
- Criar um cluster, juntar o nó da conexão a um cluster e remover um nó
  desligado.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Regras de alta disponibilidade (afinidade) das versões novas: só o aviso
  na leitura.
- QDevice, enlaces redundantes depois de criado, e editar o
  `corosync.conf`.
- Replicação de armazenamento, Ceph e fencing por hardware.
- Tirar um nó do cluster para ele voltar a ser um servidor sozinho.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o que
  leva segredo ou não se desfaz, que o MCP não faz (PR-004 e NFR-003).
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh` ou `pvecm`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver a saúde do cluster (P1)

Como operador, quero ver o quórum, os nós, as opções do datacenter e a alta
disponibilidade, para saber se o cluster está inteiro antes de mexer.

**Por que P1**: sem quórum o Proxmox recusa escritas, e a leitura explica
isso antes do erro.
**Teste independente**: `cluster status --json` devolver o quórum, os votos
e os nós.
**Requisitos**: FR-001, NFR-001, NFR-002, NFR-003

#### US-002 — Montar e proteger o cluster (P1)

Como operador, quero mudar as opções do datacenter, pôr máquinas na alta
disponibilidade, criar um cluster, juntar um nó e remover um nó desligado,
sem que a senha do outro nó passe pelo SetupVibe e sem derrubar o cluster.

**Por que P1**: é a ação que a spec entrega, e três dessas ações não se
desfazem.
**Teste independente**: `ha resource add 100` pôr a máquina na alta
disponibilidade e `cluster node remove` recusar um nó online.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002, NFR-003

#### US-003 — Ter o cluster em todas as superfícies (P1)

Como operador, quero o cluster e a alta disponibilidade na API, no MCP, na
web e na TUI, para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_cluster` e
`proxmox_cluster_action` aparecem no MCP, a seção Cluster na web e a tela
do cluster na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004

