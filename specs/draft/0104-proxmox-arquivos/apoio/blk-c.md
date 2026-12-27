#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0103 é a base: transporte,
conexões, a lista de imagens e o download por URL, a criação de máquinas, o
cloud-init e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/files.ts`: a leitura das imagens de disco, dos destinos e
  dos snippets, e os planos e a execução do envio em fluxo, do modelo a
  partir de imagem, da escrita e da remoção de snippets e dos arquivos
  próprios da máquina.
- `shared/proxmox/transport.ts`: o envio de um corpo em fluxo, que o
  transporte ainda não tem.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox image` e
  `proxmox snippet`, e as opções novas de `proxmox guest cloudinit set`.

