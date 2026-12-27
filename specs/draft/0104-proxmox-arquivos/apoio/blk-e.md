#### Jobs e processamento assíncrono

O envio e o download devolvem uma tarefa do Proxmox; a criação do modelo é
uma sequência de tarefas. O command acompanha cada uma como as outras
operações longas do módulo. O envio pela API do serviço é uma operação com
progresso pelos bytes repassados.

#### Estrutura de arquivos

```text
shared/proxmox/{files,transport}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-files}.ts
shared/tests/proxmox-{files,files-write,files-api,files-mcp}.test.ts
shared/tests/tui-proxmox-files.test.ts
web/src/modules/proxmox/{SnippetSection,SnippetDialog,SnippetRemoveDialog}.tsx
web/src/modules/proxmox/{ImageUploadDialog,ImageTemplateDialog}.tsx
web/src/modules/proxmox/files-messages.ts
web/tests/modules/proxmox-files.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. As imagens, os modelos e os arquivos vivem no Proxmox.

#### Estados e transições

Um envio passa por plano, enviando, tarefa do Proxmox e resultado, ou
cancelado. A criação do modelo passa pelos passos na ordem e para no que
falhar.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, sem o conteúdo de nenhum arquivo.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção de imagens (com as de disco, Enviar e Criar modelo) e a seção
Arquivos de cloud-init na página do Proxmox, na web, e as telas
correspondentes na aba Proxmox da TUI.

