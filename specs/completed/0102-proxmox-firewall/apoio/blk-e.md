#### Jobs e processamento assíncrono

Não se aplica: as leituras e as escritas do firewall respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/firewall.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-firewall}.ts
shared/tests/proxmox-{firewall,firewall-write,firewall-api,firewall-mcp}.test.ts
shared/tests/tui-proxmox-firewall.test.ts
web/src/modules/proxmox/{FirewallSection,FirewallDialog,FirewallRemoveDialog}.tsx
web/src/modules/proxmox/firewall-messages.ts
web/tests/modules/proxmox-firewall.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Regras, grupos, aliases, conjuntos de IP e opções
vivem no Proxmox.

#### Estados e transições

O firewall de cada nível está ligado ou desligado. Uma regra está ligada ou
desligada e tem uma posição na lista do nível ou do grupo.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Firewall na página do Proxmox, na web, com o seletor de nível,
cinco abas, detalhe e formulários, e a tela do firewall na aba Proxmox da
TUI.

