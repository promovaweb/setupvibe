#### Controllers e casos de uso

Rotas de leitura sob `/api/v1/proxmox/:connection/metrics/`: `node`,
`guest`, `storage`, `top` e `forecast`. Não há operação em
`POST /api/v1/operations` nem rota de escrita: a spec só lê.

#### Views e experiência

Web: o componente `TimeSeries` em `web/src/components/viz/`, e
`NodeHistory`, `GuestHistory` e `StorageHistory` em
`web/src/modules/proxmox/`. TUI: `shared/tui/proxmox-metrics.ts`, ligado em
`shared/tui/proxmox.ts`.

