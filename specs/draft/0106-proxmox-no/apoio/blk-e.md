#### Jobs e processamento assíncrono

As ações de serviço, a atualização da lista de pacotes e a energia devolvem
uma tarefa do Proxmox. O command acompanha cada uma como as outras
operações longas do módulo, menos a energia do nó da conexão, que não tem
como ser acompanhada.

#### Estrutura de arquivos

```text
shared/proxmox/node.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-node}.ts
shared/tests/proxmox-{node,node-write,node-api,node-mcp}.test.ts
shared/tests/tui-proxmox-node.test.ts
web/src/modules/proxmox/{NodePage,NodeServiceDialog}.tsx
web/src/modules/proxmox/{NodeNetworkDialog,NodePowerDialog}.tsx
web/src/modules/proxmox/node-messages.ts
web/tests/modules/proxmox-node.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O estado, os registros e as tarefas vivem no nó do
Proxmox.

#### Estados e transições

Um serviço está rodando, parado ou com falha. Uma ação passa por plano,
confirmação, tarefa do Proxmox e resultado. O nó reiniciado fica sem
resposta até voltar.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe. As linhas de registro não são guardadas.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a página do nó na web e a tela do nó na aba Proxmox da TUI.

