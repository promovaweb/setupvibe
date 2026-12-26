#### Jobs e processamento assíncrono

Aplicar a rede é uma tarefa do Proxmox, acompanhada pelo mecanismo de
tarefas que as outras ações já usam. As demais escritas respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/network.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-network}.ts
shared/tests/proxmox-{network,network-write,network-api,network-mcp}.test.ts
shared/tests/tui-proxmox-network.test.ts
web/src/modules/proxmox/{NetworkSection,NetworkDialog,NetworkPending}.tsx
web/src/modules/proxmox/network-messages.ts
web/tests/modules/proxmox-network.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. A rede e as mudanças pendentes vivem no nó do Proxmox.

#### Estados e transições

Uma mudança passa por gravada (pendente), aplicada ou descartada. A
interface lida traz o estado ativo ou inativo e a marca de pendente.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Rede na página do Proxmox, na web, com tabela, detalhe,
formulários e a faixa de mudanças pendentes, e a tela da rede na aba
Proxmox da TUI.

