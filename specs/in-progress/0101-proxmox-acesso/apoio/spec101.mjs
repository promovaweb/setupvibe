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
    Then a requisição é PUT /access/password com userid e a senha lida da variável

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

  Scenario: criar usuário com senha e trocar senha
    When o cliente envia POST /api/v1/proxmox/casa/access/users com a senha, ou PUT /access/users/:userid/password
    Then o usuário é criado ou a senha é trocada, e a senha não entra no histórico nem no registro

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
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox access user list` e `show`, `group list`, `role list` e `show`, `token list`, `acl list` e `proxmox access permissions` devem ler os usuários, os grupos, os papéis, os tokens de API e as permissões do Proxmox, e os privilégios que valem para alguém num caminho, marcando o usuário e o token da conexão em uso, sem nenhum segredo.",
  "FR-002": "`proxmox access user create`, `set` e `remove`, `group create`, `set` e `remove` e `role create`, `set` e `remove` devem criar, alterar e remover usuários, grupos e papéis, com validação antes do envio, plano com valor atual e novo, a senha lida só de `--password-stdin` ou `--password-env`, e a recusa de alterar papel que vem com o Proxmox ou remover papel em uso.",
  "FR-003": "`proxmox access token create`, `set` e `remove` devem criar, alterar e remover tokens de API; a criação mostra o segredo uma vez no terminal, ou o guarda no cofre como conexão nova com `--save-connection`, e o segredo não entra em registro nem em histórico.",
  "FR-004": "`proxmox access acl grant` e `revoke` devem dar e tirar permissões num caminho a um usuário, a um grupo ou a um token, com o papel e a propagação, e plano antes de gravar.",
  "FR-005": "A API do serviço deve ler o acesso em `GET /api/v1/proxmox/:connection/access/{users,groups,roles,tokens,acl,permissions}` e os detalhes de usuário e de papel, aceitar as escritas sem segredo em `POST /api/v1/operations`, criar usuário com senha, trocar senha e criar token em rotas próprias com sessão, e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_access` (leitura) e `proxmox_access_action` (as escritas sem segredo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar token e definir senha são recusados.",
  "FR-007": "A web deve mostrar a seção Acesso na página do Proxmox, com as abas Usuários, Grupos, Papéis, Tokens e Permissões, o detalhe, os formulários de criar e alterar, a remoção e o segredo do token novo mostrado uma vez.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do acesso, com as cinco listas, o detalhe e as ações de criar, alterar, remover, dar e tirar permissão, cada uma com plano, confirmação, progresso e resultado, o campo de senha escondido e o segredo do token mostrado uma vez.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o usuário, o grupo, o papel, o realm ou o caminho não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "a senha de um usuário e o segredo de um token não passam por argumento, por corpo de operação nem pelo contexto de um agente, e não aparecem em plano, registro, histórico nem leitura; o segredo de um token novo é mostrado uma vez, só para a pessoa.",
  "NFR-003": "o SetupVibe não derruba o próprio acesso: o usuário e o token da conexão em uso não são removidos nem desligados, `root@pam` não é removido, e tirar uma permissão do usuário ou do token da conexão pede `--allow-self`, que o MCP não tem.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de acesso nas quatro edições e nas quatro superfícies.",
};
const coverOf = (id) => AC.map((a, i) => (a[1].split(", ").includes(id) ? acId(i) : null)).filter(Boolean);
const fileOf = (id) => { const first = AC.find((a) => a[1].split(", ").includes(id)); return FILES[first[2]]; };
const level = (f) => (f.includes("web/") || f.includes("tui-") ? "Componente" : f.includes("-api") || f.includes("-mcp") ? "Integração" : "Unidade");
const trace = [...Object.keys(FR), ...Object.keys(NFR)].map((id) => `| ${id} | ${coverOf(id).join(", ")} | ${level(fileOf(id))} | \`${fileOf(id)}\` | Pending |`).join("\n");

const usOf = (covers) => covers.split(", ")[0];
const visual = (f) => f.includes("web/") || f.includes("tui-");
const sub = (verify, vis) => `  - [ ] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [ ] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [ ] **VERIFY**: Rodar \`${verify}\`.
  - [ ] **VISUAL**: ${vis ? "Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório." : "Não aplicável: a tarefa não altera superfície visual da TUI nem da web."}
  - [ ] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [ ] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
`;
const tdd = AC.map(([title, covers, file], i) => {
  const f = FILES[file];
  return `- [ ] T${pad(i + 1)} [TEST] [TDD] [${usOf(covers)}] Escrever o teste RED de ${acId(i)} (${title.toLowerCase()}) em \`${f}\`, com o marcador \`SPECSFY: ${acId(i)}\` — Refs: ${acId(i)}, ${covers} — Depends: none\n${sub("bun test " + f, visual(f))}`;
}).join("\n");
const allTdd = AC.map((_, i) => `T${pad(i + 1)}`).join(", ");
const acsOf = (...ids) => [...new Set(ids.flatMap(coverOf))].sort().join(", ");
const CODE = [
  [24, "US-001", "Implementar a leitura de usuários, grupos, papéis, tokens, permissões e permissões efetivas, com a marca do usuário e do token da conexão e sem segredo, em `shared/proxmox/access.ts`", ["FR-001", "NFR-001", "NFR-002", "NFR-003"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução das escritas de usuário, grupo, papel, token e permissão, com a validação, a leitura da senha, o segredo do token e a proteção do acesso em uso, em `shared/proxmox/access.ts`", ["FR-002", "FR-003", "FR-004", "NFR-001", "NFR-002", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands de `proxmox access` (`user`, `group`, `role`, `token`, `acl` e `permissions`) em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura, as de usuário com senha, troca de senha e criação de token em `shared/service/api/routes/proxmox.ts`, aceitar as escritas sem segredo em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_access` e `proxmox_access_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-006", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem de usuários, grupos, papéis, tokens e permissões em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/AccessSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de criar e editar usuário, grupo, papel, token e permissão, com o campo de senha e o segredo do token mostrado uma vez, em `web/src/modules/proxmox/AccessDialog.tsx`, com story", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [31, "US-003", "Implementar a ação de apagar usuário, grupo, papel, token e permissão em `web/src/modules/proxmox/AccessRemoveDialog.tsx`, com story, a leitura e os envios com segredo em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/access-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-007", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela do acesso na TUI em `shared/tui/proxmox-access.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-003, FR-005, FR-006 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T034 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-004")}, US-003, NFR-004 — Depends: T033
${sub("bun run validate", 0)}`;
const T = fs.readFileSync(new URL("./tpl95.txt", import.meta.url), "utf8").split("\n");
const tpl = (a, b) => eval("`" + T.slice(a - 1, b).join("\n") + "`");
const raw = (name) => fs.readFileSync(new URL("./" + name, import.meta.url), "utf8");
const dod = T.findIndex((l) => l.startsWith("### 18. Definition of Done")) + 1;
const eff = T.findIndex((l) => l.startsWith("## Effort history")) + 1;
const spec = [
  raw("blk-a.md"),
  tpl(205, 217) + "\n",
  raw("blk-b.md"),
  tpl(237, 244) + "\n",
  raw("blk-c.md"),
  tpl(261, 268) + "\n",
  raw("blk-d.md"),
  tpl(281, 284) + "\n",
  raw("blk-e.md"),
  tpl(327, 331) + "\n",
  raw("blk-f.md"),
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0100") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-26 | 9 | Estimativa inicial: leitura e gestão de usuários, grupos, papéis, tokens e permissões do Proxmox nas cinco superfícies, com o segredo do token mostrado uma vez e a proteção contra perder o próprio acesso, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
