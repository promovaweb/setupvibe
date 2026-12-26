#### Controllers e casos de uso

Uma rota de leitura nova, `cloudinit-dump`, ao lado do detalhe do guest;
`cloudInit` entra no detalhe e as escritas seguem pela rota de operações.

#### Views e experiência

Web: `GuestCloudInitSection`, `GuestCloudInitDialog`, `CloudInitDriveDialog`
e `CloudInitDumpDialog` em `web/src/modules/proxmox/`, ligados em
`GuestDetailPage`. TUI: telas em `shared/tui/proxmox-cloudinit.ts`,
ligadas em `shared/tui/proxmox.ts`.

