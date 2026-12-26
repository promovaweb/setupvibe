#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0095 é a base: transporte,
conexões, leitura de nós, guests, armazenamentos e imagens, discos e
placas, agendamentos, espera de tarefa, plano e trava por conexão.

#### Arquitetura e módulos

- `shared/proxmox/guest-media.ts`: mídia e ordem de boot, lendo a
  configuração da VM e as ISOs do nó.
- `shared/proxmox/guest-hardware.ts`: ganha a mudança de armazenamento.
- `shared/proxmox/backup-jobs.ts`: ganha a execução do agendamento, que
  reaproveita o envio e a espera de `backups.ts`.
- `shared/commands/proxmox.ts`: os quatro commands novos.

