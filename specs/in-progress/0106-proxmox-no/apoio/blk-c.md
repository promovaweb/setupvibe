#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0105 é a base: transporte,
conexões, a leitura dos nós e dos guests, o quórum do cluster, o console do
nó e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/node.ts`: a leitura do estado, dos serviços, das
  atualizações, do DNS, da hora, dos certificados, dos registros e das
  tarefas, e os planos e a execução das ações de serviço, de pacotes, de
  DNS, de fuso e de energia, com as proteções.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox node`, ao
  lado do `proxmox node console` que já existe.

