#### Controllers e casos de uso

Nenhuma rota nova: `console` entra no detalhe do guest e na leitura dos
nós. Os dois commands ficam fora da rota de operações, como de terminal.

#### Views e experiência

Web: `ConsoleAccess` em `web/src/modules/proxmox/`, ligado em
`GuestDetailPage` e em `ProxmoxPage`. TUI: `shared/tui/proxmox-console.ts`,
ligado em `shared/tui/proxmox.ts`, que cede o terminal à sessão.

