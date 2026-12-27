# Especificação integrada: Proxmox VE: usuários, tokens e permissões

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0101 |
| Slug | 0101-proxmox-acesso |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0100 com o controle de acesso: um módulo de lógica novo com cinco recursos (usuário, grupo, papel, token e permissão), vinte e dois commands, rotas de leitura e três rotas com segredo, duas tools no MCP, uma seção com cinco abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Há dois segredos (senha de usuário e segredo de token) e o perigo de o SetupVibe tirar o próprio acesso. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqdg |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Acesso na página do Proxmox, na web, e a tela do acesso na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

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

### 6. Cenários BDD de aceite

#### AC-001 — Listar usuários, grupos e papéis

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Acesso do Proxmox

  Scenario: usuários
    Given a conexão "casa" com os usuários "root@pam", "ana@pve" e "backup@pve"
    When o operador roda "proxmox access user list --json"
    Then a saída traz cada usuário com o realm, o nome, o e-mail, os grupos, se está ligado, a validade e quantos tokens tem

  Scenario: grupos
    When o operador roda "proxmox access group list"
    Then a saída traz cada grupo com o comentário e os membros

  Scenario: papéis
    When o operador roda "proxmox access role list"
    Then a saída traz cada papel com os privilégios e a marca dos papéis que vêm com o Proxmox
```

#### AC-002 — Listar tokens e permissões

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Tokens e permissões

  Scenario: tokens
    When o operador roda "proxmox access token list --json"
    Then a saída traz cada token com o usuário, o nome, o comentário, a validade e se tem privilégios separados
    And nenhum segredo de token aparece

  Scenario: permissões
    When o operador roda "proxmox access acl list"
    Then a saída traz cada permissão com o caminho, quem a recebe (usuário, grupo ou token), o papel e se propaga

  Scenario: filtros
    When o operador roda "proxmox access acl list --path /vms --subject ana@pve"
    Then a saída traz só as permissões desse caminho e de quem foi pedido
```

#### AC-003 — Detalhe e permissões efetivas

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-003
Feature: Detalhe do acesso

  Scenario: usuário
    When o operador roda "proxmox access user show ana@pve"
    Then a saída mostra os dados, os grupos, os tokens e as permissões dadas a ela e aos grupos dela

  Scenario: papel
    When o operador roda "proxmox access role show PVEAuditor"
    Then a saída mostra os privilégios e onde o papel é usado

  Scenario: permissões efetivas
    When o operador roda "proxmox access permissions --subject ana@pve --path /vms/100"
    Then a saída mostra os privilégios que valem para ela nesse caminho

  Scenario: quem a conexão usa
    Then o usuário e o token da conexão em uso aparecem marcados na leitura
```

#### AC-004 — Leitura que falha e sem segredo

**Cobre**: US-001, FR-001, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-002 @AC-004
Feature: Erros de leitura do acesso

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                   | motivo                                      |
      | proxmox access user show ninguem@pve      | o usuário não existe, com os que existem    |
      | proxmox access role show Nada             | o papel não existe, com os que existem      |
      | proxmox access user show ana              | falta o realm no nome, com o formato        |
      | proxmox access acl list --path vms        | o caminho precisa começar por barra         |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nada de segredo
    Then nenhuma leitura traz senha, segredo de token nem chave de dois fatores
```

#### AC-005 — Criar e alterar usuários

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-005
Feature: Usuários

  Scenario: plano
    When o operador roda "proxmox access user create ana@pve --email ana@example.com --groups admins --dry-run"
    Then o plano mostra o usuário, o e-mail e os grupos, e nada é gravado

  Scenario: criar com a senha pela entrada
    When o operador roda "proxmox access user create ana@pve --password-stdin --yes" com a senha na entrada padrão
    Then a requisição é POST /access/users com userid "ana@pve" e a senha
    And a senha não aparece no plano, no resultado, no registro nem no histórico

  Scenario: alterar
    When o operador roda "proxmox access user set ana@pve --groups admins,ops --expire 2027-12-31 --yes"
    Then a requisição é PUT /access/users/ana@pve com groups e expire

  Scenario: trocar a senha
    When o operador roda "proxmox access user set ana@pve --password-env ANA_PASS --yes"
    Then o command recusa antes de enviar: o Proxmox não aceita troca de senha por token de API
    And indica "pveum passwd ana@pve" no nó, sem repetir valor

  Scenario: senha como valor de opção
    Then o command recusa sem repetir o valor
```

#### AC-006 — Grupos e papéis

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Grupos e papéis

  Scenario: criar grupo
    When o operador roda "proxmox access group create ops --comment Operação --yes"
    Then a requisição é POST /access/groups com groupid "ops" e comment

  Scenario: criar papel
    When o operador roda "proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --yes"
    Then a requisição é POST /access/roles com roleid "Operador" e privs "VM.Audit,VM.PowerMgmt"

  Scenario: alterar papel com atual e novo
    When o operador roda "proxmox access role set Operador --add-privs VM.Console --dry-run"
    Then o plano mostra os privilégios atuais e os novos

  Scenario: privilégio desconhecido
    When o operador pede um privilégio que o Proxmox não tem
    Then o command recusa com os privilégios aceitos
```

#### AC-007 — Tokens de API

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-007
Feature: Tokens

  Scenario: plano
    When o operador roda "proxmox access token create ana@pve setupvibe --comment SetupVibe --dry-run"
    Then o plano mostra o usuário, o nome do token e se os privilégios são separados

  Scenario: criar mostra o segredo uma vez
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /access/users/ana@pve/token/setupvibe
    And o resultado traz o segredo do token com o aviso de que ele não será mostrado de novo
    And o segredo não entra no registro nem no histórico

  Scenario: guardar como conexão
    When o operador acrescenta "--save-connection casa2"
    Then o segredo vai para o cofre como o de uma conexão nova e não é mostrado

  Scenario: alterar e remover
    Then "token set" muda comentário, validade e a separação de privilégios, e "token remove" apaga o token
```

#### AC-008 — Dar e tirar permissões

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-008
Feature: Permissões

  Scenario: plano
    When o operador roda "proxmox access acl grant --path /vms/100 --role PVEVMUser --user ana@pve --dry-run"
    Then o plano mostra o caminho, o papel, quem recebe e que a permissão propaga

  Scenario: dar
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /access/acl com path, roles e users

  Scenario: a um grupo e a um token
    Then "--group ops" envia groups, e "--token ana@pve!setupvibe" envia tokens

  Scenario: tirar
    When o operador roda "proxmox access acl revoke --path /vms/100 --role PVEVMUser --user ana@pve --yes"
    Then a requisição leva "delete" 1

  Scenario: sem propagar
    Then "--no-propagate" envia propagate 0
```

#### AC-009 — Remover usuários, grupos e papéis

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-009
Feature: Remoções

  Scenario: plano do usuário
    When o operador roda "proxmox access user remove ana@pve --dry-run"
    Then o plano lista os tokens e as permissões que saem junto

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é DELETE /access/users/ana@pve

  Scenario: grupo com membros
    Then o plano de remover um grupo lista os membros, que perdem as permissões do grupo

  Scenario: papel em uso
    When o operador remove um papel citado em permissões
    Then o command recusa e lista onde o papel é usado

  Scenario: papel do Proxmox
    Then um papel que vem com o Proxmox não é alterado nem removido
```

#### AC-010 — Não perder o próprio acesso

**Cobre**: US-002, FR-002, FR-003, FR-004, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @NFR-003 @AC-010
Feature: Proteção do acesso em uso

  Scenario: usuário da conexão
    Given a conexão usa o token "root@pam!setupvibe"
    When o operador roda "proxmox access user remove root@pam --yes"
    Then o command recusa: é o usuário desta conexão

  Scenario: token da conexão
    When o operador roda "proxmox access token remove root@pam setupvibe --yes"
    Then o command recusa: é o token desta conexão

  Scenario: desligar o próprio usuário
    When o operador roda "proxmox access user set root@pam --disable --yes"
    Then o command recusa

  Scenario: tirar a própria permissão
    When o operador tira uma permissão dada ao token ou ao usuário da conexão
    Then o command recusa e indica "--allow-self", com o aviso de que o SetupVibe pode perder o acesso

  Scenario: outros caminhos para perder o acesso
    When o operador tira o usuário da conexão de um grupo, remove um grupo dele, reduz ou remove um papel que alcança a conexão, ou separa os privilégios do token da conexão
    Then o command recusa e indica "--allow-self"

  Scenario: root
    Then "root@pam" não é removido
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @NFR-001 @AC-011
Feature: Validação do acesso

  Scenario Outline: valor recusado
    When o operador roda "proxmox access <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                                        | motivo                                   |
      | user create ana                                               | falta o realm no nome                    |
      | user create root@pam                                          | o usuário já existe                      |
      | user create ana@nada                                          | o realm não existe, com os que existem   |
      | user create ana@pam --password-stdin                          | o realm não guarda senha no Proxmox      |
      | user set ana@pve --expire ontem                               | a data é inválida                        |
      | user set ana@pve --groups nada                                | o grupo não existe                       |
      | group create 1ops                                             | o nome do grupo é inválido               |
      | token create ninguem@pve x                                    | o usuário não existe                     |
      | acl grant --path /vms/100 --role Nada --user ana@pve          | o papel não existe                       |
      | acl grant --path /vms/100 --role PVEVMUser                    | falta quem recebe                        |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Acesso pela API do serviço

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Acesso pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/access/<recurso>
    Then a resposta traz a mesma leitura do command

    Examples:
      | recurso |
      | users   |
      | groups  |
      | roles   |
      | tokens  |
      | acl     |

  Scenario: detalhe e permissões efetivas
    Then GET /access/users/:userid, /access/roles/:roleid e /access/permissions respondem como os commands

  Scenario: sem segredo
    Then nenhuma leitura traz senha nem segredo de token

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de acesso pela API

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-013
Feature: Mudar o acesso pela API

  Scenario: operações aceitas
    When o cliente envia as operações de usuário, grupo, papel, token (alterar e remover) e permissão
    Then elas entram na fila como as outras do Proxmox

  Scenario: segredo fora da rota de operações
    When o cliente envia "password" numa operação, ou pede "proxmox access token create"
    Then a resposta é 400 e nenhum valor é repetido

  Scenario: criar usuário com senha
    When o cliente envia POST /api/v1/proxmox/casa/access/users com a senha
    Then o usuário é criado, e a senha não entra no histórico nem no registro

  Scenario: criar token
    When o cliente envia POST /api/v1/proxmox/casa/access/tokens com sessão
    Then a resposta traz o segredo uma vez, e ele não entra no histórico nem no registro
```

#### AC-014 — API: erros e proteções

**Cobre**: US-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @AC-014
Feature: Erros do acesso pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código                |
      | a leitura sem sessão                          | 401    | session_required      |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found  |
      | o detalhe de um usuário inexistente           | 404    | not_found             |
      | a criação de um usuário que já existe         | 409    | conflict              |
      | uma operação com opção que o command não tem  | 400    | unknown_option        |
      | a criação de token com chave de API           | 403    | session_required      |

  Scenario: proteção do acesso em uso
    Then remover o usuário ou o token da conexão pela API é recusado como na CLI

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools de acesso no MCP

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-015
Feature: Acesso pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_access" e "proxmox_access_action" aparecem e o total é 89

  Scenario: leitura
    When o cliente chama "proxmox_access" com o recurso "users"
    Then o resultado traz os usuários como o command

  Scenario: os outros recursos
    Then "groups", "roles", "tokens", "acl" e "permissions" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações sem segredo

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-016
Feature: Mudar o acesso pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_access_action" para dar uma permissão
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a permissão é dada

  Scenario: token e senha
    When o cliente pede criar um token ou definir uma senha
    Then a tool recusa: o segredo não passa pelo agente, e indica a CLI, a TUI ou a web

  Scenario: esquema
    Then o esquema não tem campo de senha nem de segredo, e uma chamada com um deles é recusada sem repetir o valor
```

#### AC-017 — MCP: edições, paridade e proteções

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites do acesso no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de acesso nas quatro edições e nas quatro superfícies

  Scenario: proteção do acesso em uso
    Then o MCP não tem "allow_self": tirar a permissão da própria conexão é recusado

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_access_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                          | motivo                          |
      | um recurso sem ação                 | falta a ação                    |
      | dry_run falso sem confirm           | falta a confirmação             |
```

#### AC-018 — Web: listas e detalhe do acesso

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-018
Feature: Seção Acesso na página do Proxmox

  Scenario: tabelas
    When o operador abre /proxmox
    Then a seção Acesso mostra as abas Usuários, Grupos, Papéis, Tokens e Permissões, cada uma com a tabela e a coluna ID

  Scenario: detalhe
    When o operador abre um usuário
    Then o detalhe mostra os dados, os grupos, os tokens, as permissões e as ações que valem

  Scenario: quem a conexão usa
    Then o usuário e o token da conexão aparecem com a marca "esta conexão"

  Scenario: sem segredo
    Then nenhuma tela mostra senha nem segredo de token já criado
```

#### AC-019 — Web: criar, alterar e remover

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-019
Feature: Mudar o acesso pela web

  Scenario: criar usuário com senha
    When o operador cria um usuário do realm pve e digita a senha
    Then o envio vai para a rota própria, não para a rota de operações, e o campo é limpo

  Scenario: criar token
    When o operador cria um token
    Then o segredo aparece uma vez, com copiar e o aviso de que não será mostrado de novo, e some ao fechar

  Scenario: dar permissão
    When o operador escolhe caminho, papel e quem recebe
    Then o plano aparece e a operação "proxmox access acl grant" é enviada

  Scenario: alterar e remover
    Then cada item tem editar e remover com plano, e o plano de remover lista o que sai junto
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-007, NFR-001, NFR-003

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @AC-020
Feature: Estados da seção Acesso

  Scenario: acesso em uso
    Then Remover aparece desligado no usuário e no token da conexão e em root@pam, com o motivo

  Scenario: papel do Proxmox
    Then os papéis que vêm com o Proxmox não têm editar nem remover

  Scenario: tirar a própria permissão
    Then a tela pede a confirmação a mais antes de enviar

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e plano recusado
```

#### AC-021 — TUI: acesso

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-021
Feature: Acesso na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do acesso
    Then a tela mostra as listas de usuários, grupos, papéis, tokens e permissões, uma por vez, com a troca por tecla

  Scenario: detalhe
    When o operador seleciona um usuário
    Then o painel mostra os dados, os grupos, os tokens e as permissões

  Scenario: sem segredo
    Then nenhum quadro traz senha nem segredo de token já criado
```

#### AC-022 — TUI: mudar o acesso

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-022
Feature: Mudar o acesso pela TUI

  Scenario: criar usuário
    When o operador cria um usuário e digita a senha
    Then o campo esconde o que é digitado, e a senha vai ao command pela entrada

  Scenario: criar token
    Then o segredo aparece uma vez no resultado, com o aviso, e some ao fechar

  Scenario: dar e tirar permissão
    Then as duas ações seguem plano, confirmação, progresso e resultado

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido, menos a senha
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-003 @NFR-004 @AC-023
Feature: Teclas do acesso na TUI

  Scenario: barra e ajuda
    Then a tecla do acesso aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands de acesso têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o usuário ou o token da conexão não é oferecido, e tirar a própria permissão pede a confirmação a mais

  Scenario: quadros de referência
    Then a tela do acesso, o formulário de permissão e o resultado do token têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox access user list` e `show`, `group list`, `role list` e `show`, `token list`, `acl list` e `proxmox access permissions` devem ler os usuários, os grupos, os papéis, os tokens de API e as permissões do Proxmox, e os privilégios que valem para alguém num caminho, marcando o usuário e o token da conexão em uso, sem nenhum segredo.
- **FR-002**: `proxmox access user create`, `set` e `remove`, `group create`, `set` e `remove` e `role create`, `set` e `remove` devem criar, alterar e remover usuários, grupos e papéis, com validação antes do envio, plano com valor atual e novo, a senha lida só de `--password-stdin` ou `--password-env`, a recusa da troca de senha, que o Proxmox não aceita por token de API, e a recusa de alterar papel que vem com o Proxmox ou remover papel em uso.
- **FR-003**: `proxmox access token create`, `set` e `remove` devem criar, alterar e remover tokens de API; a criação mostra o segredo uma vez no terminal, ou o guarda no cofre como conexão nova com `--save-connection`, e o segredo não entra em registro nem em histórico.
- **FR-004**: `proxmox access acl grant` e `revoke` devem dar e tirar permissões num caminho a um usuário, a um grupo ou a um token, com o papel e a propagação, e plano antes de gravar.
- **FR-005**: A API do serviço deve ler o acesso em `GET /api/v1/proxmox/:connection/access/{users,groups,roles,tokens,acl,permissions}` e os detalhes de usuário e de papel, aceitar as escritas sem segredo em `POST /api/v1/operations`, criar usuário com senha e criar token em rotas próprias com sessão, e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_access` (leitura) e `proxmox_access_action` (as escritas sem segredo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar token e definir senha são recusados.
- **FR-007**: A web deve mostrar a seção Acesso na página do Proxmox, com as abas Usuários, Grupos, Papéis, Tokens e Permissões, o detalhe, os formulários de criar e alterar, a remoção e o segredo do token novo mostrado uma vez.
- **FR-008**: A aba Proxmox da TUI deve ter a tela do acesso, com as cinco listas, o detalhe e as ações de criar, alterar, remover, dar e tirar permissão, cada uma com plano, confirmação, progresso e resultado, o campo de senha escondido e o segredo do token mostrado uma vez.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o usuário, o grupo, o papel, o realm ou o caminho não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: a senha de um usuário e o segredo de um token não passam por argumento, por corpo de operação nem pelo contexto de um agente, e não aparecem em plano, registro, histórico nem leitura; o segredo de um token novo é mostrado uma vez, só para a pessoa.
- **NFR-003**: o SetupVibe não derruba o próprio acesso: o usuário e o token da conexão em uso não são removidos nem desligados, `root@pam` não é removido, e toda mudança que pode tirar o acesso da conexão (tirar uma permissão dela, tirá-la de um grupo, remover um grupo dela, reduzir ou remover um papel que a alcança, separar os privilégios do token) pede `--allow-self`, que o MCP não tem.
- **NFR-004**: paridade: o teste de paridade cobre os commands de acesso nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Senha escrita como valor de opção: recusada sem repetir o valor.
- Usuário de realm que não guarda senha no Proxmox (`pam`, LDAP, OpenID):
  criar com senha e trocar senha são recusados com o motivo.
- Usuário e token da conexão em uso: não são removidos nem desligados, e a
  validade deles não é posta no passado.
- `root@pam`: não é removido nem desligado.
- Tirar uma permissão do usuário, de um grupo dele ou do token da conexão:
  pede `--allow-self`.
- Conexão local (roda `pvesh` como root): não há token a proteger; valem as
  proteções de `root@pam`.
- Papel que vem com o Proxmox: não é alterado nem removido.
- Papel em uso: a remoção é recusada com os caminhos onde ele é usado.
- Remover um usuário leva os tokens e as permissões dele; o plano lista.
- Token com privilégios separados e sem permissão própria: o resultado da
  criação avisa que ele ainda não pode nada e mostra o command de dar
  permissão.
- Segredo de token: aparece uma vez; se a pessoa perder, remove o token e
  cria outro.
- Privilégio desconhecido num papel: recusado com a lista dos aceitos.
- Token sem `User.Modify`, `Permissions.Modify` ou `Sys.Audit`: a ação falha
  com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0100 é a base: transporte,
conexões (com o identificador do token de cada uma), o cofre de segredos e
o tratamento da senha da spec 0100.

#### Arquitetura e módulos

- `shared/proxmox/access.ts`: a leitura dos cinco recursos e das permissões
  efetivas, a marca do acesso da conexão, e os planos e a execução das
  escritas, com a validação, os segredos fora de tudo o que é gravado e a
  proteção do acesso em uso.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox access`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura sob `/access` (`users`, `users/:userid`, `groups`,
`roles`, `roles/:roleid`, `tokens`, `acl`, `permissions`) e duas rotas com
segredo, com sessão: `POST /access/users` (cria, com ou sem senha) e
`POST /access/tokens` (devolve o segredo uma vez). As escritas sem segredo são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `AccessSection`, `AccessDialog` e `AccessRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-access.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Não se aplica: as leituras e as escritas de acesso respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/access.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-access}.ts
shared/tests/proxmox-{access,access-write,access-api,access-mcp}.test.ts
shared/tests/tui-proxmox-access.test.ts
web/src/modules/proxmox/{AccessSection,AccessDialog,AccessRemoveDialog}.tsx
web/src/modules/proxmox/access-messages.ts
web/tests/modules/proxmox-access.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Usuários, grupos, papéis, tokens e permissões vivem no
Proxmox. O segredo de um token guardado com `--save-connection` vai para o
cofre de conexões que já existe.

#### Estados e transições

Um usuário está ligado ou desligado e pode ter validade. Um token tem
validade e privilégios separados ou herdados do usuário.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e nenhum segredo entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Acesso na página do Proxmox, na web, com cinco abas, detalhe e
formulários, e a tela do acesso na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, imagens, backups, agendamentos e a seção Acesso, com usuários, grupos, papéis, tokens e permissões |
| Aba Proxmox (TUI) | os mesmos dados e a tela do acesso |

#### Fluxo de informação e navegação

`/proxmox` → seção Acesso → aba → linha → detalhe → Editar ou Remover →
plano → resultado → leitura nova. Novo token → plano → segredo mostrado uma
vez → Dar permissão. Na TUI: tecla do acesso → lista → ação → plano →
confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Acesso — **Destino**:
  a seção Acesso de `/proxmox`.
- **Menu**: abas da seção Acesso — **Rótulo**: Usuários, Grupos, Papéis,
  Tokens e Permissões — **Destino**: a tabela de cada recurso.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Novo usuário: nome, realm (lista dos que existem), senha quando o realm a
  guarda no Proxmox, e-mail, nome e sobrenome, grupos, validade, ligado e
  comentário. Editar: os mesmos menos nome, realm e senha, com a nota de que a senha de um
  usuário existente é trocada no nó, com `pveum passwd`.
- Novo grupo: nome e comentário. Editar: comentário.
- Novo papel: nome e privilégios, em caixas agrupadas por área. Editar: os
  privilégios.
- Novo token: usuário, nome, comentário, validade e privilégios separados.
  Depois de criado, o segredo aparece uma vez, com copiar. Editar:
  comentário, validade e a separação.
- Dar permissão: caminho (com sugestões: `/`, `/vms`, `/vms/<id>`,
  `/storage/<nome>`, `/nodes/<nó>`), papel, quem recebe (usuário, grupo ou
  token) e propagar.
- Remover e tirar permissão: ações independentes, com o plano que diz o que
  sai junto.

#### Composição e disposição

A seção Acesso fica depois do armazenamento. Cinco abas, cada uma com um
`DataGrid` em largura total e a coluna ID (o identificador do item), e o
botão de criar da aba. O detalhe abre num painel na mesma tela. Em 390 px
as abas viram uma lista de seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas) e os do módulo Proxmox das specs 0091 a 0100 (`Meta`,
`RadioCards`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada,
plano, plano recusado, enviando, erro do Proxmox, resultado e segredo
mostrado. A linha da tabela é link por mouse e teclado, as abas seguem o
padrão de teclado de abas, o motivo de uma ação desligada fica ligado a
ela, o campo de senha não é preenchido e é limpo depois do envio, e o
segredo do token fica numa região anunciada, some ao fechar e não volta.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID em cada aba da seção Acesso — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de usuário, grupo, papel, token e permissão, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-005 e FR-006.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0100: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-access.test.ts` | Passed: `bun test shared/tests/proxmox-access.test.ts` com 18 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-009, AC-010, AC-011 | Unidade | `shared/tests/proxmox-access-write.test.ts` | Passed: `bun test shared/tests/proxmox-access-write.test.ts` com 47 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-007, AC-010, AC-011 | Unidade | `shared/tests/proxmox-access-write.test.ts` | Passed: `bun test shared/tests/proxmox-access-write.test.ts` com 47 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-008, AC-010, AC-011 | Unidade | `shared/tests/proxmox-access-write.test.ts` | Passed: `bun test shared/tests/proxmox-access-write.test.ts` com 47 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-access-api.test.ts` | Passed: `bun test shared/tests/proxmox-access-api.test.ts` com 20 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-access-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-access-mcp.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-access.test.tsx` | Passed: `bun test web/tests/modules/proxmox-access.test.tsx` com 23 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-access.test.ts` | Passed: `bun test shared/tests/tui-proxmox-access.test.ts` com 77 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-access.test.ts` | Passed: `bun test shared/tests/proxmox-access.test.ts` com 18 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-004, AC-005, AC-007, AC-013, AC-016, AC-019, AC-022 | Unidade | `shared/tests/proxmox-access.test.ts` | Passed: `bun test shared/tests/proxmox-access.test.ts` com 18 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-003, AC-009, AC-010, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-access.test.ts` | Passed: `bun test shared/tests/proxmox-access.test.ts` com 18 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-access-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-access-mcp.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4190 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-access.test.ts shared/tests/proxmox-access-write.test.ts shared/tests/proxmox-access-api.test.ts shared/tests/proxmox-access-mcp.test.ts web/tests/modules/proxmox-access.test.tsx shared/tests/tui-proxmox-access.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar usuários, grupos e papéis) em `shared/tests/proxmox-access.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (listar tokens e permissões) em `shared/tests/proxmox-access.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (detalhe e permissões efetivas) em `shared/tests/proxmox-access.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha e sem segredo) em `shared/tests/proxmox-access.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar e alterar usuários) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (grupos e papéis) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (tokens de api) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (dar e tirar permissões) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (remover usuários, grupos e papéis) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (não perder o próprio acesso) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-002, FR-003, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-access-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (acesso pela api do serviço) em `shared/tests/proxmox-access-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de acesso pela api) em `shared/tests/proxmox-access-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e proteções) em `shared/tests/proxmox-access-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de acesso no mcp) em `shared/tests/proxmox-access-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações sem segredo) em `shared/tests/proxmox-access-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e proteções) em `shared/tests/proxmox-access-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: listas e detalhe do acesso) em `web/tests/modules/proxmox-access.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: criar, alterar e remover) em `web/tests/modules/proxmox-access.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-access.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: acesso) em `shared/tests/tui-proxmox-access.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-access.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: mudar o acesso) em `shared/tests/tui-proxmox-access.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-access.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-access.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-access.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura de usuários, grupos, papéis, tokens, permissões e permissões efetivas, com a marca do usuário e do token da conexão e sem segredo, em `shared/proxmox/access.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-007, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-001, FR-001, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-007","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-001","FR-001","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/access.ts"],"commands":[{"run":"bun test shared/tests/proxmox-access.test.ts shared/tests/proxmox-access-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução das escritas de usuário, grupo, papel, token e permissão, com a validação, a leitura da senha, o segredo do token e a proteção do acesso em uso, em `shared/proxmox/access.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/access.ts"],"commands":[{"run":"bun test shared/tests/proxmox-access.test.ts shared/tests/proxmox-access-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands de `proxmox access` (`user`, `group`, `role`, `token`, `acl` e `permissions`) em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-access.test.ts shared/tests/proxmox-access-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura, as de usuário com senha, troca de senha e criação de token em `shared/service/api/routes/proxmox.ts`, aceitar as escritas sem segredo em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-005, AC-007, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-005","AC-007","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-access-api.test.ts shared/tests/proxmox-access-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_access` e `proxmox_access_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-004, AC-005, AC-007, AC-009, AC-010, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-access-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-004","AC-005","AC-007","AC-009","AC-010","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-access-api.test.ts shared/tests/proxmox-access-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem de usuários, grupos, papéis, tokens e permissões em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/AccessSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001"],"files":["web/src/modules/proxmox/AccessSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-access.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar usuário, grupo, papel, token e permissão, com o campo de senha e o segredo do token mostrado uma vez, em `web/src/modules/proxmox/AccessDialog.tsx`, com story — Refs: AC-004, AC-005, AC-007, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-005","AC-007","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/AccessDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-access.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar usuário, grupo, papel, token e permissão em `web/src/modules/proxmox/AccessRemoveDialog.tsx`, com story, a leitura e os envios com segredo em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/access-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-003, AC-009, AC-010, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-access.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-003","AC-009","AC-010","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-003"],"files":["web/src/modules/proxmox/AccessRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/access-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-access.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela do acesso na TUI em `shared/tui/proxmox-access.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-005, AC-007, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-access.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-005","AC-007","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-access.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-access.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-access-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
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

- Specs 0090 a 0100 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.114`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha ou segredo de token vazando em plano, registro ou histórico → cada
  um só entra ou sai pelo caminho próprio, e cada superfície tem teste que
  procura o valor em toda a saída e em todo arquivo gravado.
- O SetupVibe tirar o próprio acesso → o usuário e o token da conexão são
  marcados na leitura e protegidos na escrita, e o MCP não tem como passar
  por cima.
- Permissão dada no caminho errado abre mais do que devia → o plano mostra
  o caminho, o papel com os privilégios e a propagação antes de gravar.
- Campo ou privilégio diferente da documentação → o lote 1 confere nos
  fontes públicos e registra o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` em `/access` para ler tudo,
  `User.Modify` para usuários, grupos e tokens, `Permissions.Modify` para
  permissões e `Sys.Modify` em `/access` para papéis (reservados a quem
  administra). A lista vem da documentação e não foi conferida num
  servidor; os lotes 1 e 5 conferem nos fontes públicos.
- Um token pode criar e remover tokens do próprio usuário e, com
  `User.Modify`, de outros; o lote 1 confere a regra.

### 17. Decisões

- **DEC-001**: esta spec cobre usuários, grupos, papéis, tokens e
  permissões; realms, dois fatores e pools ficam fora; cluster, firewall e
  SDN vão para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha de usuário entra por `--password-stdin` ou
  `--password-env` na CLI, por rota própria na API e na web, e por campo
  escondido na TUI. O segredo de um token novo sai uma vez: no terminal, na
  resposta da rota própria (com sessão), na tela da web e da TUI; ou, com
  `--save-connection`, vai direto ao cofre e não é mostrado. A rota de
  operações e o MCP não criam token nem definem senha.
- **DEC-004**: o usuário e o token da conexão em uso não são removidos nem
  desligados; `root@pam` não é removido; tirar uma permissão que alcança o
  acesso da conexão pede `--allow-self` (um toggle na web, um nome digitado
  na TUI), que o MCP não tem.
- **DEC-005**: papéis que vêm com o Proxmox são só para leitura; papel em
  uso não é removido.
- **DEC-008**: a troca de senha de um usuário existente fica fora. O
  Proxmox não aceita `PUT /access/password` por token de API (achado do
  lote 1 nos fontes), e a conexão local só passaria a senha como argumento.
  `user set` com opção de senha é recusado antes do envio e indica
  `pveum passwd <usuário>` no nó. Criar usuário já com senha segue valendo.
- **DEC-006**: os commands ficam sob `proxmox access`, em cinco grupos
  (`user`, `group`, `role`, `token`, `acl`) mais `permissions`. No MCP há
  duas tools: `proxmox_access` (leitura, com `resource`) e
  `proxmox_access_action` (as escritas sem segredo, com `resource` e
  `action`).
- **DEC-007**: na web o acesso fica numa seção da página do Proxmox, com
  abas, sem rota nova.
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
| 2026-12-26 | 9 | Estimativa inicial: leitura e gestão de usuários, grupos, papéis, tokens e permissões do Proxmox nas cinco superfícies, com o segredo do token mostrado uma vez e a proteção contra perder o próprio acesso, sem tabela nova. |
