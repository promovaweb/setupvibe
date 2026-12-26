#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: a mudança de armazenamento e os backups são
tarefas do Proxmox, esperadas pelo command.

#### Estrutura de arquivos

```text
shared/proxmox/{guest-media,guest-hardware,backup-jobs,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-media}.ts
shared/tests/proxmox-{guest-media,disk-move,job-run,media-api,media-mcp}.test.ts
shared/tests/tui-proxmox-media.test.ts
web/src/modules/proxmox/{GuestMediaDialog,GuestBootDialog,JobRunDialog,GuestDiskDialog}.tsx
web/tests/modules/proxmox-media.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Mídia, ordem de boot, discos e agendamentos vivem no
Proxmox e são lidos a cada chamada.

#### Estados e transições

O disco movido passa por origem, cópia em andamento e destino, com o
volume antigo sem uso ou apagado. O agendamento rodado passa por plano,
backup em andamento em cada nó e resultado por nó.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: Trocar mídia, Ordem de boot e Mover no detalhe do guest, Rodar agora
nos agendamentos, e as mesmas ações na aba Proxmox da TUI.

