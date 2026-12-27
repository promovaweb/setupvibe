#### Controllers e casos de uso

Duas rotas de leitura (`/storages` e `/storages/:storage`), uma de criação
com senha (`POST /storages`) e uma de troca de senha
(`PUT /storages/:storage/secret`). As escritas sem segredo são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `StorageSection`, `StorageDialog` e `StorageRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-storage.ts`, ligado em `shared/tui/proxmox.ts`.

