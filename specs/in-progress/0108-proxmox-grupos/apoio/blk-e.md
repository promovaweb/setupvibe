#### Jobs e processamento assíncrono

Cada guest de uma ação em grupo gera uma tarefa do Proxmox. O command
mantém uma fila com limite de simultâneos e acompanha cada tarefa como as
outras operações longas do módulo. As ações de nó inteiro geram uma tarefa
só.

#### Estrutura de arquivos

```text
shared/proxmox/groups.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-groups}.ts
shared/tests/proxmox-{groups,groups-write,groups-api,groups-mcp}.test.ts
shared/tests/tui-proxmox-groups.test.ts
web/src/modules/proxmox/{GroupSection,PoolDialog,PoolRemoveDialog}.tsx
web/src/modules/proxmox/{TagDialog,BulkBar,BulkDialog}.tsx
web/src/modules/proxmox/groups-messages.ts
web/tests/modules/proxmox-groups.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Pools e etiquetas vivem no Proxmox.

#### Estados e transições

Um guest numa ação em grupo passa por na fila, em curso, feito, falhou ou
fora (já no estado, modelo, travado). A ação passa por plano, confirmação,
execução e resultado.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Grupos e a seleção múltipla na página do Proxmox da web, as
ações de nó inteiro na página do nó, e a tela de grupos na aba Proxmox da
TUI.

