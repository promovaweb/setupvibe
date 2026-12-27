#### Controllers e casos de uso

Rotas de leitura `/cluster/status`, `/cluster/options`,
`/cluster/join-info`, `/ha/status`, `/ha/resources`, `/ha/resources/:vmid`,
`/ha/groups` e `/ha/groups/:group`. Não há rota com segredo. As escritas
são operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `ClusterSection`, `ClusterDialog` e `ClusterRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-cluster.ts`, ligado em `shared/tui/proxmox.ts`.

