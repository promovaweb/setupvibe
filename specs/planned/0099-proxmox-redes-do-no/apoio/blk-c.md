#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0098 é a base: transporte,
conexões, leitura de nós e guests, tarefas e a leitura das bridges usada na
criação de máquinas.

#### Arquitetura e módulos

- `shared/proxmox/network.ts`: a leitura das interfaces e das pendências, a
  interface de gerência, quem usa cada bridge, e os planos e a execução de
  criar, alterar, remover, aplicar e descartar.
- `shared/commands/proxmox.ts`: os sete commands novos.

