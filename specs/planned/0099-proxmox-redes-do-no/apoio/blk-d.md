#### Controllers e casos de uso

Duas rotas de leitura novas (`/network` e `/network/:iface`). As escritas
são operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `NetworkSection`, `NetworkDialog` e `NetworkPending` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-network.ts`, ligado em `shared/tui/proxmox.ts`.

