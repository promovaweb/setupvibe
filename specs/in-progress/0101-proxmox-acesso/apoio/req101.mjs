
const FR = {
  "FR-001": "`proxmox access user list` e `show`, `group list`, `role list` e `show`, `token list`, `acl list` e `proxmox access permissions` devem ler os usuários, os grupos, os papéis, os tokens de API e as permissões do Proxmox, e os privilégios que valem para alguém num caminho, marcando o usuário e o token da conexão em uso, sem nenhum segredo.",
  "FR-002": "`proxmox access user create`, `set` e `remove`, `group create`, `set` e `remove` e `role create`, `set` e `remove` devem criar, alterar e remover usuários, grupos e papéis, com validação antes do envio, plano com valor atual e novo, a senha lida só de `--password-stdin` ou `--password-env`, a recusa da troca de senha, que o Proxmox não aceita por token de API, e a recusa de alterar papel que vem com o Proxmox ou remover papel em uso.",
  "FR-003": "`proxmox access token create`, `set` e `remove` devem criar, alterar e remover tokens de API; a criação mostra o segredo uma vez no terminal, ou o guarda no cofre como conexão nova com `--save-connection`, e o segredo não entra em registro nem em histórico.",
  "FR-004": "`proxmox access acl grant` e `revoke` devem dar e tirar permissões num caminho a um usuário, a um grupo ou a um token, com o papel e a propagação, e plano antes de gravar.",
  "FR-005": "A API do serviço deve ler o acesso em `GET /api/v1/proxmox/:connection/access/{users,groups,roles,tokens,acl,permissions}` e os detalhes de usuário e de papel, aceitar as escritas sem segredo em `POST /api/v1/operations`, criar usuário com senha e criar token em rotas próprias com sessão, e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_access` (leitura) e `proxmox_access_action` (as escritas sem segredo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar token e definir senha são recusados.",
  "FR-007": "A web deve mostrar a seção Acesso na página do Proxmox, com as abas Usuários, Grupos, Papéis, Tokens e Permissões, o detalhe, os formulários de criar e alterar, a remoção e o segredo do token novo mostrado uma vez.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do acesso, com as cinco listas, o detalhe e as ações de criar, alterar, remover, dar e tirar permissão, cada uma com plano, confirmação, progresso e resultado, o campo de senha escondido e o segredo do token mostrado uma vez.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o usuário, o grupo, o papel, o realm ou o caminho não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "a senha de um usuário e o segredo de um token não passam por argumento, por corpo de operação nem pelo contexto de um agente, e não aparecem em plano, registro, histórico nem leitura; o segredo de um token novo é mostrado uma vez, só para a pessoa.",
  "NFR-003": "o SetupVibe não derruba o próprio acesso: o usuário e o token da conexão em uso não são removidos nem desligados, `root@pam` não é removido, e toda mudança que pode tirar o acesso da conexão (tirar uma permissão dela, tirá-la de um grupo, remover um grupo dela, reduzir ou remover um papel que a alcança, separar os privilégios do token) pede `--allow-self`, que o MCP não tem.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de acesso nas quatro edições e nas quatro superfícies.",
};
