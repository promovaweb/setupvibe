#### Controllers e casos de uso

Rotas de leitura sob `/access` (`users`, `users/:userid`, `groups`,
`roles`, `roles/:roleid`, `tokens`, `acl`, `permissions`) e três rotas com
segredo, com sessão: `POST /access/users` (cria, com ou sem senha),
`PUT /access/users/:userid/password` e `POST /access/tokens` (devolve o
segredo uma vez). As escritas sem segredo são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `AccessSection`, `AccessDialog` e `AccessRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-access.ts`, ligado em `shared/tui/proxmox.ts`.

