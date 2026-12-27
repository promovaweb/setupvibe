#### Jobs e processamento assíncrono

Não se aplica: criar, alterar e remover a definição respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/storage.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-storage}.ts
shared/tests/proxmox-{storage,storage-write,storage-api,storage-mcp}.test.ts
shared/tests/tui-proxmox-storage.test.ts
web/src/modules/proxmox/{StorageSection,StorageDialog,StorageRemoveDialog}.tsx
web/src/modules/proxmox/storage-messages.ts
web/tests/modules/proxmox-storage.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. A definição dos armazenamentos vive no Proxmox, e a
senha fica só nele.

#### Estados e transições

Um armazenamento está ligado ou desligado na definição e, em cada nó, ativo
ou inativo.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e a senha não entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Armazenamento da página do Proxmox, na web, com tabela,
detalhe e formulários, e a tela dos armazenamentos na aba Proxmox da TUI.

