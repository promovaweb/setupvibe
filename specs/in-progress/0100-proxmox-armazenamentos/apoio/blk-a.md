# Especificação integrada: Proxmox VE: armazenamentos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0100 |
| Slug | 0100-proxmox-armazenamentos |
| Status | Draft |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0099 com a definição dos armazenamentos: um módulo de lógica novo com leitura e escrita por tipo, cinco commands, quatro rotas, duas tools no MCP, três componentes na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Dois tipos pedem senha, que não pode passar por argumento, operação nem agente. Sem tabela nova. |
| ClickUp Task | 17tr6jhmq21 |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Armazenamento da página do Proxmox, na web, e a tela dos armazenamentos na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0099 deixaram o SetupVibe 2 criar e manter máquinas, discos,
imagens, backups e redes do Proxmox, sempre sobre armazenamentos que já
existem. Para ligar um NAS por NFS, um compartilhamento CIFS ou um Proxmox
Backup Server, o operador ainda abre a interface do Proxmox. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim; os manuais da spec 0099 listam "criar armazenamentos"
entre o que falta.

#### Resultado desejado

O operador vê os armazenamentos definidos, com os campos de cada tipo e o
uso, cria, altera e remove a definição, pela CLI, pela API, pelo MCP, pela
web e pela TUI. A senha de um armazenamento nunca passa por argumento, por
operação nem por agente, e remover uma definição não apaga dado.

#### Métricas de sucesso

- Um NAS por NFS vira destino de backup sem abrir a interface do Proxmox.
- Um Proxmox Backup Server é ligado com a senha lida da entrada padrão.
- Nenhuma leitura, plano, resultado ou registro traz valor de segredo.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0099 em 26/12/2026:
  `proxmox storage` (tool `proxmox_storage`) já lista o armazenamento de
  cada nó com tipo, conteúdo, uso e estado, a partir do estado dos nós;
  `shared/proxmox/backups.ts`, `images.ts` e `provision.ts` leem o conteúdo
  de um armazenamento. Nenhum module lê nem grava a definição em `/storage`.
- O segredo de uma conexão do Proxmox já entra por `--token-stdin` ou
  `--token-env` na CLI, por rota própria na API e por campo escondido na
  TUI, e a tool `proxmox_connection_add` não o recebe. A senha de um
  armazenamento segue o mesmo desenho.

#### Fontes e contexto consultados

- `specs/completed/0099-proxmox-redes-do-no/spec.md` e os relatórios dos
  cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts` (`secretFrom`),
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /storage` (com `type`),
  `POST /storage` (cria), `GET`, `PUT` e `DELETE` `/storage/{storage}`, e
  `GET /nodes/{node}/storage` com o estado e o uso por nó. Campos: `type`
  (`dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` e outros),
  `content`, `nodes`, `disable`, `shared`, `path`, `server`, `export`,
  `options`, `share`, `username`, `password`, `domain`, `smbversion`,
  `datastore`, `namespace`, `fingerprint`, `encryption-key`, `vgname`,
  `thinpool`, `pool`, `prune-backups`, `digest` e `delete`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS
  ficam nesta spec, sempre sobre o que já existe no nó. Os outros tipos
  (Ceph, iSCSI, GlusterFS, BTRFS e os demais) aparecem só na leitura
  (DEC-001).
- Segredo: a senha entra pela entrada padrão ou por variável de ambiente na
  CLI, por rota própria na API e na web, por campo escondido na TUI, e não
  entra pelo MCP (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura dos armazenamentos definidos, dos campos de cada tipo, do uso por
  nó e de quem usa cada um.
- Criar, alterar e remover a definição de armazenamento dos sete tipos.
- Trocar a senha de um armazenamento CIFS ou Proxmox Backup Server.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Formatar disco, criar grupo de volumes, thin pool, pool ZFS ou pasta no
  nó.
- Criar, alterar ou remover armazenamento de Ceph, iSCSI, GlusterFS, BTRFS
  e os demais tipos.
- Gerar, enviar ou guardar a chave de criptografia do Proxmox Backup
  Server.
- Administrar o Proxmox Backup Server (datastores, usuários, verificação).
- Apagar o conteúdo de um armazenamento removido.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o
  segredo, que o MCP não recebe (PR-004).
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver os armazenamentos definidos (P1)

Como operador, quero ver os armazenamentos definidos no Proxmox, com os
campos de cada tipo, o uso e quem usa cada um, para saber o que existe antes
de mexer.

**Por que P1**: toda mudança parte da leitura, e a leitura mostra o que está
em uso.
**Teste independente**: `storage show nas --json` devolver o servidor, a
exportação, os conteúdos e o uso por nó, sem valor de segredo.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Ligar e desligar armazenamentos com segurança (P1)

Como operador, quero criar, alterar e remover a definição de um
armazenamento, para ligar um NAS ou um servidor de backup sem abrir a
interface do Proxmox e sem expor a senha.

**Por que P1**: é a ação que a spec entrega, e o segredo aqui dá acesso aos
backups.
**Teste independente**: `storage create` com `--password-stdin` enviar a
senha ao Proxmox sem que ela apareça no plano nem no resultado.
**Requisitos**: FR-002, NFR-001, NFR-002, NFR-003

#### US-003 — Ter os armazenamentos em todas as superfícies (P1)

Como operador, quero os armazenamentos na API, no MCP, na web e na TUI,
para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_storage_config` e
`proxmox_storage_action` aparecem no MCP, a tabela na seção Armazenamento
da web e a tela dos armazenamentos na TUI.
**Requisitos**: FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003, NFR-004

