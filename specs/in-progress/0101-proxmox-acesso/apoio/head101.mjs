// Gera a spec 0101 do SetupVibe (Proxmox: usuários, tokens e permissões) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-access.test.ts",
  wr: "shared/tests/proxmox-access-write.test.ts",
  api: "shared/tests/proxmox-access-api.test.ts",
  mcp: "shared/tests/proxmox-access-mcp.test.ts",
  web: "web/tests/modules/proxmox-access.test.tsx",
  tui: "shared/tests/tui-proxmox-access.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar usuários, grupos e papéis", "US-001, FR-001", "st", `Feature: Acesso do Proxmox

  Scenario: usuários
    Given a conexão "casa" com os usuários "root@pam", "ana@pve" e "backup@pve"
    When o operador roda "proxmox access user list --json"
    Then a saída traz cada usuário com o realm, o nome, o e-mail, os grupos, se está ligado, a validade e quantos tokens tem

  Scenario: grupos
    When o operador roda "proxmox access group list"
    Then a saída traz cada grupo com o comentário e os membros

  Scenario: papéis
    When o operador roda "proxmox access role list"
    Then a saída traz cada papel com os privilégios e a marca dos papéis que vêm com o Proxmox`],
  ["Listar tokens e permissões", "US-001, FR-001", "st", `Feature: Tokens e permissões

  Scenario: tokens
    When o operador roda "proxmox access token list --json"
    Then a saída traz cada token com o usuário, o nome, o comentário, a validade e se tem privilégios separados
    And nenhum segredo de token aparece

  Scenario: permissões
    When o operador roda "proxmox access acl list"
    Then a saída traz cada permissão com o caminho, quem a recebe (usuário, grupo ou token), o papel e se propaga

  Scenario: filtros
    When o operador roda "proxmox access acl list --path /vms --subject ana@pve"
    Then a saída traz só as permissões desse caminho e de quem foi pedido`],
  ["Detalhe e permissões efetivas", "US-001, FR-001, NFR-003", "st", `Feature: Detalhe do acesso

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
    Then o usuário e o token da conexão em uso aparecem marcados na leitura`],
  ["Leitura que falha e sem segredo", "US-001, FR-001, NFR-001, NFR-002", "st", `Feature: Erros de leitura do acesso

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
    Then nenhuma leitura traz senha, segredo de token nem chave de dois fatores`],
  ["Criar e alterar usuários", "US-002, FR-002, NFR-002", "wr", `Feature: Usuários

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
    Then o command recusa sem repetir o valor`],
  ["Grupos e papéis", "US-002, FR-002", "wr", `Feature: Grupos e papéis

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
    Then o command recusa com os privilégios aceitos`],
  ["Tokens de API", "US-002, FR-003, NFR-002", "wr", `Feature: Tokens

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
    Then "token set" muda comentário, validade e a separação de privilégios, e "token remove" apaga o token`],
  ["Dar e tirar permissões", "US-002, FR-004", "wr", `Feature: Permissões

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
    Then "--no-propagate" envia propagate 0`],
  ["Remover usuários, grupos e papéis", "US-002, FR-002, NFR-003", "wr", `Feature: Remoções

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
    Then um papel que vem com o Proxmox não é alterado nem removido`],
  ["Não perder o próprio acesso", "US-002, FR-002, FR-003, FR-004, NFR-003", "wr", `Feature: Proteção do acesso em uso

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
    Then "root@pam" não é removido`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, FR-004, NFR-001", "wr", `Feature: Validação do acesso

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
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Acesso pela API do serviço", "US-003, FR-005", "api", `Feature: Acesso pela API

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
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de acesso pela API", "US-003, FR-005, NFR-002", "api", `Feature: Mudar o acesso pela API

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
    Then a resposta traz o segredo uma vez, e ele não entra no histórico nem no registro`],
  ["API: erros e proteções", "US-003, FR-005, NFR-001, NFR-003", "api", `Feature: Erros do acesso pela API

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
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools de acesso no MCP", "US-003, FR-006, NFR-004", "mcp", `Feature: Acesso pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_access" e "proxmox_access_action" aparecem e o total é 89

  Scenario: leitura
    When o cliente chama "proxmox_access" com o recurso "users"
    Then o resultado traz os usuários como o command

  Scenario: os outros recursos
    Then "groups", "roles", "tokens", "acl" e "permissions" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações sem segredo", "US-003, FR-006, NFR-002", "mcp", `Feature: Mudar o acesso pelo MCP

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
    Then o esquema não tem campo de senha nem de segredo, e uma chamada com um deles é recusada sem repetir o valor`],
  ["MCP: edições, paridade e proteções", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites do acesso no MCP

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
      | dry_run falso sem confirm           | falta a confirmação             |`],
  ["Web: listas e detalhe do acesso", "US-003, FR-007", "web", `Feature: Seção Acesso na página do Proxmox

  Scenario: tabelas
    When o operador abre /proxmox
    Then a seção Acesso mostra as abas Usuários, Grupos, Papéis, Tokens e Permissões, cada uma com a tabela e a coluna ID

  Scenario: detalhe
    When o operador abre um usuário
    Then o detalhe mostra os dados, os grupos, os tokens, as permissões e as ações que valem

  Scenario: quem a conexão usa
    Then o usuário e o token da conexão aparecem com a marca "esta conexão"

  Scenario: sem segredo
    Then nenhuma tela mostra senha nem segredo de token já criado`],
  ["Web: criar, alterar e remover", "US-003, FR-007, NFR-002", "web", `Feature: Mudar o acesso pela web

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
    Then cada item tem editar e remover com plano, e o plano de remover lista o que sai junto`],
  ["Web: estados e proteções", "US-003, FR-007, NFR-001, NFR-003", "web", `Feature: Estados da seção Acesso

  Scenario: acesso em uso
    Then Remover aparece desligado no usuário e no token da conexão e em root@pam, com o motivo

  Scenario: papel do Proxmox
    Then os papéis que vêm com o Proxmox não têm editar nem remover

  Scenario: tirar a própria permissão
    Then a tela pede a confirmação a mais antes de enviar

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e plano recusado`],
  ["TUI: acesso", "US-003, FR-008", "tui", `Feature: Acesso na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do acesso
    Then a tela mostra as listas de usuários, grupos, papéis, tokens e permissões, uma por vez, com a troca por tecla

  Scenario: detalhe
    When o operador seleciona um usuário
    Then o painel mostra os dados, os grupos, os tokens e as permissões

  Scenario: sem segredo
    Then nenhum quadro traz senha nem segredo de token já criado`],
  ["TUI: mudar o acesso", "US-003, FR-008, NFR-002", "tui", `Feature: Mudar o acesso pela TUI

  Scenario: criar usuário
    When o operador cria um usuário e digita a senha
    Then o campo esconde o que é digitado, e a senha vai ao command pela entrada

  Scenario: criar token
    Then o segredo aparece uma vez no resultado, com o aviso, e some ao fechar

  Scenario: dar e tirar permissão
    Then as duas ações seguem plano, confirmação, progresso e resultado

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido, menos a senha`],
  ["TUI: teclas, estados e paridade", "US-003, FR-008, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas do acesso na TUI

  Scenario: barra e ajuda
    Then a tecla do acesso aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands de acesso têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o usuário ou o token da conexão não é oferecido, e tirar a própria permissão pede a confirmação a mais

  Scenario: quadros de referência
    Then a tela do acesso, o formulário de permissão e o resultado do token têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
