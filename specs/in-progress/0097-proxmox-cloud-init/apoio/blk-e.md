#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: a gravação da configuração e a criação da
unidade são tarefas do Proxmox, esperadas pelo command.

#### Estrutura de arquivos

```text
shared/proxmox/{cloudinit,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-cloudinit}.ts
shared/tests/proxmox-{cloudinit,cloudinit-drive,cloudinit-api,cloudinit-mcp}.test.ts
shared/tests/tui-proxmox-cloudinit.test.ts
web/src/modules/proxmox/{GuestCloudInitSection,GuestCloudInitDialog,CloudInitDriveDialog,CloudInitDumpDialog}.tsx
web/tests/modules/proxmox-cloudinit.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O cloud-init vive na configuração da VM no Proxmox e
é lido a cada chamada.

#### Estados e transições

O cloud-init passa por sem unidade, com unidade e imagem em dia, e com
mudanças pendentes, que voltam a em dia quando a imagem é regenerada.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Cloud-init no detalhe da VM, com Editar, a unidade, Regenerar
imagem e Ver configuração, e as mesmas ações na aba Proxmox da TUI.

