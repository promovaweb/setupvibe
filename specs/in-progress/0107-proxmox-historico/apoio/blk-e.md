#### Jobs e processamento assíncrono

Não há tarefa do Proxmox nem trabalho em segundo plano. `top` e `forecast`
fazem várias leituras com um teto de simultâneas.

#### Estrutura de arquivos

```text
shared/proxmox/metrics.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-metrics}.ts
shared/tests/proxmox-{metrics,metrics-analysis,metrics-api,metrics-mcp}.test.ts
shared/tests/tui-proxmox-metrics.test.ts
web/src/components/viz/TimeSeries.tsx
web/src/modules/proxmox/{NodeHistory,GuestHistory,StorageHistory}.tsx
web/src/modules/proxmox/metrics-messages.ts
web/tests/modules/proxmox-metrics.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O histórico vive no Proxmox e não é copiado.

#### Estados e transições

Uma tendência é subindo, caindo, estável ou desconhecida. Uma previsão tem
estimativa, ou é estável, encolhendo ou sem histórico suficiente.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`. Os pontos não são guardados.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: os gráficos na página do nó, no detalhe do guest e na seção de
armazenamento da web, e a tela do histórico na aba Proxmox da TUI.

