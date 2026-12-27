#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0101 é a base: transporte,
conexões, a leitura de nós e máquinas e as proteções de gerência das specs
0099 e 0101.

#### Arquitetura e módulos

- `shared/proxmox/firewall.ts`: a leitura dos três níveis, o resumo da
  gerência coberta, e os planos e a execução das escritas, com a validação,
  o digest e a proteção contra trancar a gerência.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox firewall`.

