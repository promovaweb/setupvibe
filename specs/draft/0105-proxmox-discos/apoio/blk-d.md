#### Controllers e casos de uso

Rotas de leitura `/disks`, `/disks/detail`, `/disk-pools` e
`/disk-pools/detail`. As quatro escritas são operações em
`POST /api/v1/operations`, como as outras do Proxmox. Não há rota de
escrita própria: nenhum dado desta spec é segredo.

#### Views e experiência

Web: `DiskSection`, `DiskPoolDialog`, `DiskInitDialog`, `DiskWipeDialog` e
`DiskPoolRemoveDialog` em `web/src/modules/proxmox/`, ligados em
`ProxmoxPage`. TUI: `shared/tui/proxmox-disks.ts`, ligado em
`shared/tui/proxmox.ts`.

