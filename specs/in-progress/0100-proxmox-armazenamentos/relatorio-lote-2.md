# Relatório do lote 2: API e MCP dos armazenamentos do Proxmox

Tarefas T012 a T017, T027 e T028 (AC-012 a AC-017). Sem Git, sem ClickUp e
sem edição da spec.

## Arquivos criados

- `shared/tests/proxmox-storage-api.test.ts`: 22 casos (AC-012: 5, AC-013: 9, AC-014: 8).
- `shared/tests/proxmox-storage-mcp.test.ts`: 13 casos (AC-015: 4, AC-016: 4, AC-017: 5).

## Arquivos alterados

- `shared/service/api/routes/proxmox.ts`: as quatro rotas, os esquemas e a
  tradução dos erros do command para o campo do corpo.
- `shared/service/api/operations/catalog.ts`: recusa de senha, de `cifs` e
  `pbs` na criação e de senha dentro de `--mount-options`; opções que aceitam
  vazio e listas.
- `shared/service/api/openapi.ts`: resumos e descrições das quatro rotas e a
  resposta 200 do `dry_run` no `POST .../storages`.
- `shared/parity.ts`: os cinco commands, sem `key`, e o dado na lista do Proxmox.
- `shared/mcp/tools.ts`: `proxmox_storage_config` e `proxmox_storage_action`.
  O campo interno `strict` passa a aceitar um texto, somado à recusa de um
  campo desconhecido.
- `shared/proxmox/storage.ts`: sem mudança de comportamento. `PASSWORD_WAYS`
  virou export e a detecção de senha nas opções de montagem virou a função
  exportada `carriesSecret`. A API e o MCP precisam dela antes de gravar a
  operação: hoje o valor chegaria ao histórico antes de o command recusar.
- `shared/commands/proxmox.ts`: não mudou.

## RED, antes do código

| Arquivo | Resultado |
| --- | --- |
| `proxmox-storage-api.test.ts` | 0 passam, 22 falham (404 nas rotas, `command_not_allowed` nas operações) |
| `proxmox-storage-mcp.test.ts` | 0 passam, 13 falham (`Tool ... not found` e contagens) |

## Verificações, última execução

Testes com `TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo>`.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-storage-api.test.ts` | 22 passam, 0 falham, 563 verificações |
| `proxmox-storage-mcp.test.ts` | 13 passam, 0 falham, 475 verificações |
| `bun run typecheck` | saída 0 |
| `proxmox-network.test.ts` | 22 passam, 0 falham |
| `proxmox-network-write.test.ts` | 46 passam, 0 falham |
| `mcp-tools.test.ts` | 20 passam, 0 falham |
| `mcp-stdio-parity.test.ts` | 6 passam, 0 falham |
| `proxmox-mcp-parity.test.ts` | 10 passam, 0 falham (a falha do lote 1 saiu) |
| `parity.test.ts` | 3 passam, 0 falham |
| `service-api-openapi.test.ts` | 3 passam, 0 falham |
| `service-api-parity-ops.test.ts` | 12 passam, 0 falham |
| `proxmox-create-mcp.test.ts` | 15 passam, 0 falham |
| `proxmox-hardware-mcp.test.ts` | 15 passam, 0 falham |
| `proxmox-media-mcp.test.ts` | 14 passam, 0 falham |
| `proxmox-cloudinit-mcp.test.ts` | 14 passam, 0 falham |
| `proxmox-console-mcp.test.ts` | 11 passam, 0 falham |
| `proxmox-api.test.ts` | 15 passam, 0 falham |

Fora da lista do brief, também rodei:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-network-mcp.test.ts` | 17 passam, 0 falham |
| `proxmox-network-api.test.ts` | 19 passam, 0 falham |
| `proxmox-storage.test.ts` | 14 passam, 0 falham |
| `proxmox-storage-write.test.ts` | 31 passam, 0 falham |
| `tui-proxmox.test.ts` | 38 passam, 0 falham |
| `tui-proxmox-network.test.ts` | 76 passam, 0 falham |
| `service-api-openapi-explorer.test.ts` | 6 passam, 0 falham |
| `service-api-parity.test.ts` | 4 passam, 0 falham |
| `service-openapi-cli.test.ts` | 4 passam, 0 falham |
| `mcp-editions.test.ts` | 17 passam, 0 falham |
| `proxmox-cloudinit-api.test.ts` | 17 passam, 0 falham |
| `docs-mcp-reference.test.ts` | 6 passam, **8 falham** (tools novas sem manual, lote 5) |
| `docs-cli-reference.test.ts` | 20 passam, **8 falham** (`proxmox storage list` sem manual, lote 5) |

As execuções foram disparadas em lote, inclusive um laço de shell na
conferência final das contagens, apesar de o brief pedir um comando simples
por vez. Os resultados são por arquivo.

## Testes antigos ajustados

- `mcp-tools.test.ts`: duas tools na lista e total de 85 para 87.
- `proxmox-network-mcp.test.ts`: ganhou `AFTER` com as duas tools novas; as
  contagens da 0099 (36 e 85) seguem conferidas sem elas. As contagens 38 e 87
  estão em `proxmox-storage-mcp.test.ts`.
- `proxmox-create-mcp`, `-hardware-mcp`, `-media-mcp`, `-cloudinit-mcp` e
  `-console-mcp`: as duas tools em `AFTER`.
- `proxmox-mcp-parity.test.ts`: as tools nas listas e as cinco chamadas novas.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: 8 linhas acrescentadas, só as
  duas tools.

## Escolhas feitas

- O corpo do `POST .../storages` usa os nomes da leitura (`mountOptions`,
  `smbVersion`, `pruneBackups`), mais `enabled` e `dry_run`. O MCP usa
  `snake_case`, como pede o brief.
- `dry_run` no `POST` responde 200 com o plano; a criação responde 201.
- Com senha, o `POST` exige sessão (403 `session_required` com a chave de
  API). Sem senha, a chave é aceita. O `PUT` exige sessão sempre.
- As duas rotas escrevem na hora, sem segunda confirmação do servidor: a web
  deve pedir o `dry_run` e confirmar com a pessoa antes.
- A criação e a troca de senha pelas rotas próprias ficam no log de execução,
  sem a senha, e não aparecem no histórico de operações.
- `POST /operations` recusa todo `cifs`, mesmo o de convidado, que a rota
  própria cria. No MCP, o `cifs` sem usuário é aceito.
- `--domain` e `--fingerprint` também aceitam vazio nas operações.
- `--password-env` é recusado só nos commands de armazenamento; a lista geral
  de opções bloqueadas do catálogo não mudou.

## Não conferido

- `bun run validate`, a suíte inteira e `docs:coverage` não rodaram.
- Nada foi testado num Proxmox real nem por `pvesh`; o transporte é falso.
- Outros testes que leem a paridade ou o catálogo e não foram rodados: os demais
  `tui-proxmox-*` e `proxmox-*-api`, e os `proxmox-*-mcp` de backups, jobs e
  lifecycle.

## Próximos lotes

- TUI: os cinco commands estão na paridade sem `key`; ela entra com o painel.
- Web: usa as rotas novas para a senha e as operações para `set`, `remove` e a
  criação sem senha.
- Lote 5: manuais da CLI e do MCP, que explicam as 16 falhas dos dois testes de
  documentação.

## Dúvidas

Nenhuma impede os próximos lotes. Não encontrei dado que falte para a web ou a
TUI.
