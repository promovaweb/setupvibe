#### Jobs e processamento assíncrono

Criar cluster, entrar e as ações de alta disponibilidade devolvem uma
tarefa do Proxmox; o command a acompanha como as outras operações longas do
módulo. Na entrada, a conexão cai no meio: o command trata a queda como
esperada e orienta a ler de novo.

#### Estrutura de arquivos

```text
shared/proxmox/cluster.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-cluster}.ts
shared/tests/proxmox-{cluster,cluster-write,cluster-api,cluster-mcp}.test.ts
shared/tests/tui-proxmox-cluster.test.ts
web/src/modules/proxmox/{ClusterSection,ClusterDialog,ClusterRemoveDialog}.tsx
web/src/modules/proxmox/cluster-messages.ts
web/tests/modules/proxmox-cluster.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O cluster, as opções e a alta disponibilidade vivem no
Proxmox.

#### Estados e transições

Um recurso de alta disponibilidade tem um estado pedido (`started`,
`stopped`, `disabled`, `ignored`) e um estado atual, que o gerente leva até
o pedido. O cluster tem ou não tem quórum.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e nenhum segredo entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Cluster na página do Proxmox, na web, com o estado, quatro
abas, detalhe e formulários, e a tela do cluster na aba Proxmox da TUI.

