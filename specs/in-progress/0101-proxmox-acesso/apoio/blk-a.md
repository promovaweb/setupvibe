# Especificação integrada: Proxmox VE: usuários, tokens e permissões

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0101 |
| Slug | 0101-proxmox-acesso |
| Status | Draft |
| Effort | 9 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0100 com o controle de acesso: um módulo de lógica novo com cinco recursos (usuário, grupo, papel, token e permissão), vinte e dois commands, rotas de leitura e três rotas com segredo, duas tools no MCP, uma seção com cinco abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Há dois segredos (senha de usuário e segredo de token) e o perigo de o SetupVibe tirar o próprio acesso. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqdg |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Acesso na página do Proxmox, na web, e a tela do acesso na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0100 deixaram o SetupVibe 2 operar máquinas, discos, redes
e armazenamentos do Proxmox, sempre com um token que alguém criou à mão na
interface do Proxmox, com um papel montado à mão. Os manuais mandam rodar
`pveum` no nó para criar o papel `SetupVibe`. Dar acesso a outra pessoa,
criar um token com menos privilégios ou conferir quem pode o quê ainda pede
a interface do Proxmox. O Luiz pediu em 23/12/2026 o "suport total para
manipulação do proxmox tanto por api quando local" e "tudo que for possivel
fazer", e em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê usuários, grupos, papéis, tokens e permissões, cria, altera e
remove cada um, dá e tira permissões e confere o que vale para alguém num
caminho, pela CLI, pela API, pelo MCP, pela web e pela TUI. Nenhum segredo
passa por argumento, operação ou agente, e o SetupVibe não derruba o próprio
acesso.

#### Métricas de sucesso

- Um token com papel próprio para o SetupVibe é criado sem abrir a
  interface do Proxmox nem rodar `pveum`.
- Uma pessoa nova ganha acesso só às máquinas dela.
- Nenhuma leitura, plano, registro ou histórico traz senha ou segredo.
- O usuário e o token da conexão em uso não são removidos.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0100 em 26/12/2026: nenhum
  module lê nem grava em `/access`, fora a consulta de
  `/access/permissions` que `shared/proxmox/storage.ts` faz para saber se o
  token vê as máquinas. As conexões (`shared/proxmox/connections.ts`)
  guardam o identificador do token (`usuário@realm!nome`) e o segredo no
  cofre; a conexão local roda `pvesh` como root.
- A senha de armazenamento da spec 0100 definiu o desenho do segredo:
  entrada padrão ou variável na CLI, rota própria na API e na web, campo
  escondido na TUI, nada no MCP.

#### Fontes e contexto consultados

- `specs/completed/0100-proxmox-armazenamentos/spec.md` e os relatórios dos
  cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts` (`secretFrom`, os
  commands de armazenamento), `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET` e `POST /access/users`, `GET`,
  `PUT` e `DELETE /access/users/{userid}`, `GET`, `POST`, `PUT` e `DELETE`
  `/access/users/{userid}/token/{tokenid}` (a criação devolve o segredo uma
  vez, em `value`), `/access/groups`, `/access/roles`, `GET` e
  `PUT /access/acl` (com `path`, `roles`, `users`, `groups`, `tokens`,
  `propagate` e `delete`), `PUT /access/password`, `GET /access/domains` e
  `GET /access/permissions` (com `userid` e `path`). Campos de usuário:
  `email`, `firstname`, `lastname`, `comment`, `groups`, `enable`, `expire`.
  Campos de token: `comment`, `expire`, `privsep`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: usuários, grupos, papéis, tokens e permissões ficam nesta spec.
  Realms (LDAP, Active Directory, OpenID), dois fatores e pools aparecem só
  onde a leitura os cita (DEC-001).
- Segredos: a senha segue a regra da spec 0100; o segredo de um token novo
  é mostrado uma vez para a pessoa, ou vai direto para o cofre como conexão
  nova, e nunca passa pela rota de operações nem pelo MCP (DEC-003).
- O próprio acesso: o usuário e o token da conexão em uso são protegidos
  (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura de usuários, grupos, papéis, tokens, permissões e permissões
  efetivas.
- Criar, alterar e remover usuários, grupos e papéis.
- Criar, alterar e remover tokens de API.
- Dar e tirar permissões a usuário, grupo e token.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Criar, alterar ou remover realms e sincronizar LDAP ou Active Directory.
- Dois fatores (TOTP, WebAuthn, chaves de recuperação).
- Pools de recursos.
- Usuários do sistema do nó (`adduser`) e chaves SSH.
- Trocar o token de uma conexão existente do SetupVibe.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o
  segredo, que o MCP não recebe nem devolve (PR-004).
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

#### US-001 — Ver quem pode o quê (P1)

Como operador, quero ver usuários, grupos, papéis, tokens e permissões, e o
que vale para alguém num caminho, para saber quem tem acesso antes de mexer.

**Por que P1**: toda mudança parte da leitura, e a leitura mostra o acesso
que o próprio SetupVibe usa.
**Teste independente**: `access user show ana@pve --json` devolver os
grupos, os tokens e as permissões dela, sem segredo.
**Requisitos**: FR-001, NFR-001, NFR-002, NFR-003

#### US-002 — Dar e tirar acesso com segurança (P1)

Como operador, quero criar usuários, grupos, papéis e tokens e dar e tirar
permissões, para dar a cada pessoa e a cada ferramenta só o acesso de que
precisa, sem expor segredo e sem perder o meu.

**Por que P1**: é a ação que a spec entrega, e um erro aqui abre ou fecha o
servidor inteiro.
**Teste independente**: `access token create` mostrar o segredo uma vez e
`access acl grant` dar ao token um papel num caminho.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-003 — Ter o acesso em todas as superfícies (P1)

Como operador, quero o acesso na API, no MCP, na web e na TUI, para operar
de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_access` e `proxmox_access_action`
aparecem no MCP, a seção Acesso na web e a tela do acesso na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

