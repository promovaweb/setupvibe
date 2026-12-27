#### Controllers e casos de uso

Rotas de leitura: `pools`, `pools/detail`, `tags`, `tags/detail` e
`bulk/selection`. As escritas são operações em `POST /api/v1/operations`,
como as outras do Proxmox, com o andamento por guest nos eventos da
operação. Não há rota de escrita própria.

#### Views e experiência

Web: `GroupSection`, `PoolDialog`, `PoolRemoveDialog`, `TagDialog`,
`BulkBar` e `BulkDialog` em `web/src/modules/proxmox/`. TUI:
`shared/tui/proxmox-groups.ts`, ligado em `shared/tui/proxmox.ts`.

