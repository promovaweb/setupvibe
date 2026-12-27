#### Jobs e processamento assíncrono

Inicializar, limpar, criar pool e remover pool devolvem uma tarefa do
Proxmox. O command acompanha cada uma como as outras operações longas do
módulo.

#### Estrutura de arquivos

```text
shared/proxmox/disks.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-disks}.ts
shared/tests/proxmox-{disks,disks-write,disks-api,disks-mcp}.test.ts
shared/tests/tui-proxmox-disks.test.ts
web/src/modules/proxmox/{DiskSection,DiskPoolDialog,DiskInitDialog}.tsx
web/src/modules/proxmox/{DiskWipeDialog,DiskPoolRemoveDialog}.tsx
web/src/modules/proxmox/disks-messages.ts
web/tests/modules/proxmox-disks.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Os discos e os pools vivem no nó do Proxmox.

#### Estados e transições

Um disco está sem uso, em uso (com o dono) ou é do sistema. Uma ação passa
por plano, confirmação, tarefa do Proxmox e resultado.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Discos na página do Proxmox, na web, e a tela dos discos na
aba Proxmox da TUI.

