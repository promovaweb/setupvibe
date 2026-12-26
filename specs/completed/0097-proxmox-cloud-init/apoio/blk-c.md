#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0096 é a base: transporte,
conexões, leitura de nós, guests e armazenamentos, discos e placas,
mídia, espera de tarefa, plano e trava por conexão.

#### Arquitetura e módulos

- `shared/proxmox/cloudinit.ts`: leitura, validação, plano e gravação do
  cloud-init, a unidade, a regeneração e a configuração gerada.
- `shared/proxmox/resources.ts`: ganha `cloudInit` no detalhe do guest.
- `shared/commands/proxmox.ts`: os cinco commands novos.

