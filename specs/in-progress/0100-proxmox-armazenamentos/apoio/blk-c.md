#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0099 é a base: transporte,
conexões, leitura de nós, guests e do uso dos armazenamentos, agendamentos
de backup e o tratamento do segredo da conexão.

#### Arquitetura e módulos

- `shared/proxmox/storage.ts`: a leitura das definições e do uso, quem usa
  cada armazenamento, e os planos e a execução de criar, alterar e remover,
  com a validação por tipo e o segredo fora de tudo o que é mostrado.
- `shared/commands/proxmox.ts`: os cinco commands novos, sob
  `proxmox storage`.

