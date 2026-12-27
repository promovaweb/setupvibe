#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0106 é a base: transporte,
conexões, a leitura dos nós, dos guests e dos armazenamentos, e a página do
nó da spec 0106, que ganha a aba Histórico.

#### Arquitetura e módulos

- `shared/proxmox/metrics.ts`: a leitura do histórico, a normalização das
  métricas e das unidades, a redução de pontos, o resumo, a cobertura, a
  tendência, os maiores consumidores e a previsão. Só leitura.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox metrics`.

