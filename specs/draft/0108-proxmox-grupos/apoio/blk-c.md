#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0107 é a base: transporte,
conexões, a leitura dos guests com as etiquetas, as ações de energia de um
guest, a migração com as conferências, o acompanhamento de tarefas e a
página do nó.

#### Arquitetura e módulos

- `shared/proxmox/groups.ts`: a leitura dos pools e das etiquetas, a
  resolução da seleção, e os planos e a execução de pool, de etiqueta, das
  ações em grupo (com limite de simultâneos e andamento por guest) e das
  ações de nó inteiro.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox pool`,
  `proxmox tag`, `proxmox bulk` e `proxmox node guests`, e a opção `--tag`
  em `proxmox guests`.

