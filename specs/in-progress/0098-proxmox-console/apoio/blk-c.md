#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0097 é a base: transporte,
conexões com a credencial no cofre e leitura de nós e guests.
`TERMINAL_ONLY` e a cessão do terminal pela TUI já existem.

#### Arquitetura e módulos

- `shared/proxmox/console.ts`: o endereço e o tipo do console, o pedido da
  sessão, o WebSocket com o protocolo do terminal e a execução local, com
  o WebSocket, o terminal e o executor de programas injetados.
- `shared/proxmox/resources.ts`: ganha `console` no detalhe do guest e nos
  nós.
- `shared/commands/proxmox.ts`: os dois commands novos.

