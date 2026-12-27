#### Jobs e processamento assíncrono

Não se aplica: as leituras e as escritas de acesso respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/access.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-access}.ts
shared/tests/proxmox-{access,access-write,access-api,access-mcp}.test.ts
shared/tests/tui-proxmox-access.test.ts
web/src/modules/proxmox/{AccessSection,AccessDialog,AccessRemoveDialog}.tsx
web/src/modules/proxmox/access-messages.ts
web/tests/modules/proxmox-access.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Usuários, grupos, papéis, tokens e permissões vivem no
Proxmox. O segredo de um token guardado com `--save-connection` vai para o
cofre de conexões que já existe.

#### Estados e transições

Um usuário está ligado ou desligado e pode ter validade. Um token tem
validade e privilégios separados ou herdados do usuário.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e nenhum segredo entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Acesso na página do Proxmox, na web, com cinco abas, detalhe e
formulários, e a tela do acesso na aba Proxmox da TUI.

