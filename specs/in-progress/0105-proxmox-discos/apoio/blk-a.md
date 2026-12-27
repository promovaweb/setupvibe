# Especificação integrada: Proxmox VE: discos do nó, SMART e pools de armazenamento

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0105 |
| Slug | 0105-proxmox-discos |
| Status | Implementing |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0104 com os discos físicos do nó: um módulo de lógica novo, oito commands, quatro rotas de leitura, quatro operações, duas tools no MCP, uma seção e quatro diálogos na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Limpar um disco e remover um pool apagam dados sem volta, e por isso as proteções pesam mais que o resto. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqrx |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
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

