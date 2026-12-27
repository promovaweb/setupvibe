#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0104 é a base: transporte,
conexões, a leitura dos nós e dos armazenamentos, o registro de
armazenamento da spec 0100 e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/disks.ts`: a leitura dos discos, do SMART e dos pools, a
  marca de disco do sistema, e os planos e a execução de inicializar,
  limpar, criar pool e remover pool, com as proteções.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox disk` e
  `proxmox disk pool`.

