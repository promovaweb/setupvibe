#### Controllers e casos de uso

Rotas de leitura sob `/nodes/:node/`: `status`, `services`, `updates`,
`updates/changelog`, `dns`, `time`, `certificates`, `log`, `tasks` e
`tasks/detail`. As escritas são operações em `POST /api/v1/operations`,
como as outras do Proxmox. Não há rota de escrita própria. Os registros
não têm fluxo: cada leitura devolve as últimas linhas, com limite.

#### Views e experiência

Web: `NodePage`, `NodeServiceDialog`, `NodeNetworkDialog` e
`NodePowerDialog` em `web/src/modules/proxmox/`, com a rota
`/proxmox/:connection/node/:node`. TUI: `shared/tui/proxmox-node.ts`,
ligado em `shared/tui/proxmox.ts`.

