#### Jobs e processamento assíncrono

Nenhum job: a sessão vive enquanto o command roda, em primeiro plano.

#### Estrutura de arquivos

```text
shared/proxmox/{console,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-console}.ts
shared/tests/proxmox-{console,console-attach,console-api,console-mcp}.test.ts
shared/tests/tui-proxmox-console.test.ts
web/src/modules/proxmox/{ConsoleAccess.tsx,console-messages.ts}
web/tests/modules/proxmox-console.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O tíquete da sessão vive só na memória do command,
enquanto a sessão dura.

#### Estados e transições

A sessão passa por pedida, autenticada, aberta e encerrada (pela tecla de
saída, pela máquina ou por queda), e em todo fim o terminal volta ao modo
normal.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`, e a sessão não entra no
histórico de operações.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: Abrir console no detalhe do guest e Abrir shell em cada nó, na web,
com o command de terminal para copiar, e a tecla do console na aba Proxmox
da TUI.

