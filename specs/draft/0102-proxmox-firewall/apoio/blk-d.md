#### Controllers e casos de uso

Rotas de leitura sob `/firewall` (`summary`, `rules`, `groups`,
`groups/:group`, `aliases`, `ipsets`, `ipsets/:name`, `macros` e `log`),
com os parâmetros `node`, `guest` e `group` para o nível. As escritas são
operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `FirewallSection`, `FirewallDialog` e `FirewallRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-firewall.ts`, ligado em `shared/tui/proxmox.ts`.

