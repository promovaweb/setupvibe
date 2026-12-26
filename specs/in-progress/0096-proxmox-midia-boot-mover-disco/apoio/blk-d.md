#### Controllers e casos de uso

Nenhuma rota de leitura nova: `bootOrder` entra no detalhe do guest e as
escritas seguem pela rota de operações.

#### Views e experiência

Web: `GuestMediaDialog`, `GuestBootDialog` e `JobRunDialog` em
`web/src/modules/proxmox/`, o modo Mover em `GuestDiskDialog`, ligados em
`GuestDetailPage` e `JobList`. TUI: telas em `shared/tui/proxmox-media.ts`,
ligadas em `shared/tui/proxmox.ts`.

