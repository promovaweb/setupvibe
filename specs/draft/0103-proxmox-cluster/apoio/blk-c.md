#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0102 é a base: transporte,
conexões, a leitura de nós e máquinas, a migração e o tratamento de segredo
das specs 0100 e 0101.

#### Arquitetura e módulos

- `shared/proxmox/cluster.ts`: a leitura do cluster, das opções e da alta
  disponibilidade, e os planos e a execução das escritas, com a validação,
  a senha fora de tudo o que é gravado e as proteções de quórum e de nó.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox cluster` e
  `proxmox ha`.

