# Relatório do lote 2 da spec 0094: API do serviço e MCP

Tarefas T019 a T024, T036 e T037. As duas rotas de leitura, as quatro
operações e as quatro tools do MCP existem, com 29 testes novos passando. A
falha que o lote 1 deixou em `proxmox-mcp-parity.test.ts` saiu. A que resta é
a dos manuais, do lote 5.

## Arquivos

Criados:

- `shared/tests/proxmox-create-api.test.ts` (AC-019 a AC-021, 14 casos).
- `shared/tests/proxmox-create-mcp.test.ts` (AC-022 a AC-024, 15 casos).

Alterados:

- `shared/service/api/routes/proxmox.ts`: rotas `images` e `bridges`, com os
  esquemas. O auxiliar `jobRead` virou `connectionRead` e recebe a entrada
  inteira, para servir às leituras com query.
- `shared/service/api/openapi.ts`: nome e descrição das duas rotas.
- `shared/service/api/operations/catalog.ts`: em `proxmox guest set`,
  `--onboot` falso chega como `false` e `--description` vazio é aceito.
- `shared/parity.ts`: duas leituras e quatro operações, que entram no catálogo
  de `POST /api/v1/operations` por esta tabela.
- `shared/mcp/tools.ts`: `proxmox_images`, `proxmox_bridges`,
  `proxmox_guest_create` e `proxmox_guest_config`.

Nada mudou em `shared/proxmox/*.ts` nem em `shared/commands/proxmox.ts`.

Testes antigos ajustados:

- `mcp-tools.test.ts`: lista de nomes e contagem de 70 para 74.
- `proxmox-mcp-parity.test.ts`: lista de tools, leituras e a chamada das tools
  novas no caso de todos os commands.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: só as quatro entradas novas.

## RED

Observado antes do código:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-create-api.test.ts` | 0 pass, 14 fail |
| `proxmox-create-mcp.test.ts` | 0 pass, 15 fail |

As falhas eram rota inexistente (404), command fora da tabela de paridade
(403 `command_not_allowed`) e tool ausente. Os testes não mudaram depois.

## Verificações

Cada arquivo rodou sozinho, em sequência, com `TMPDIR=$HOME/.cache/tmp timeout
300 bun test <arquivo> < /dev/null`. Os dois novos são da última execução,
feita depois de todas as outras.

| Arquivo em `shared/tests/` | Resultado |
| --- | --- |
| `proxmox-create-api.test.ts` | 14 pass, 0 fail |
| `proxmox-create-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-guest-create.test.ts` | 43 pass, 0 fail |
| `proxmox-guest-config.test.ts` | 22 pass, 0 fail |
| `proxmox-api.test.ts` | 15 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 10 pass, 0 fail |
| `proxmox-jobs-api.test.ts` | 13 pass, 0 fail |
| `proxmox-jobs-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-lifecycle-api.test.ts` | 10 pass, 0 fail |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass, 0 fail |
| `mcp-stdio-parity.test.ts` | 6 pass, 0 fail |
| `mcp-editions.test.ts` | 17 pass, 0 fail |
| `mcp-tools.test.ts` | 20 pass, 0 fail |
| `service-mcp-http.test.ts` | 5 pass, 0 fail |
| `service-mcp-tools.test.ts` | 8 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `service-api-openapi.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `web/tests/modules/proxmox.test.tsx` (caminho a partir de `setupvibe/`) | 19 pass, 0 fail |
| `guides.test.ts` (extra) | 6 pass, 0 fail |
| `service-api-openapi-explorer.test.ts` (extra) | 6 pass, 0 fail |
| `service-openapi-cli.test.ts` (extra) | 4 pass, 0 fail |
| `service-api-parity.test.ts` (extra) | 4 pass, 0 fail |
| `service-api-operations.test.ts` (extra) | 6 pass, 0 fail |
| `proxmox-backups-api.test.ts` (extra) | 13 pass, 0 fail |
| `proxmox-backups-mcp.test.ts` (extra) | 15 pass, 0 fail |
| `tui-proxmox-jobs.test.ts` (extra) | 71 pass, 0 fail |
| `docs-cli-reference.test.ts` (extra) | 20 pass, **8 fail** |

- `bun run typecheck`: saída 0.
- `bun run docs:coverage` (extra): saída 1, com os commands novos fora do
  índice em português e em inglês.

As duas falhas de documentação são do lote 5. As 8 de
`docs-cli-reference.test.ts` já estavam no relatório do lote 1.

## Diferenças em relação à spec e ao brief

- **Código do `kind` inválido.** A tabela de AC-021 diz `invalid_input`. A API
  responde 400 `usage` com `details.field: "kind"`, como toda query inválida
  das rotas vizinhas.
- **Campo `timeout` no MCP.** Não estava na lista do brief. Entrou em
  `proxmox_guest_create` (600 s) e no `resize` de `proxmox_guest_config`
  (120 s), como nas outras tools que esperam uma tarefa. `set` o recusa.
- **`description` só na VM.** O brief lista o campo entre os comuns, mas
  `proxmox ct create` não tem a opção. Com `kind: "ct"` ele é recusado.
- **Criação sem o nó pela API.** A resposta é 201 com `status: "failed"` e a
  causa em `result`, porque a falha acontece no plano. Um plano que falhou não
  pode ser confirmado (409 `plan_mismatch`).

## Escolhas feitas pelo padrão dos vizinhos

- Campo que não vale para o tipo ou para a ação é recusado mesmo com valor
  `false` ou `0`, antes de chamar o command.
- `proxmox_guest_config` tem `destructiveHint`, porque o disco não diminui
  depois. `proxmox_guest_create` não tem, como `proxmox_guest_clone`.
- O formato de `size` é conferido pelo command, que explica a causa.

## Não conferido

- Nada foi testado num Proxmox real nem com `pvesh`.
- As operações com sucesso usam o executor falso do serviço, que só registra o
  argv; o parser real lê o argv das quatro operações. O caso de falha de AC-020 roda o command de verdade sobre o
  servidor falso.
- `bun run validate` não foi rodado.

## Para os próximos lotes

- **TUI:** as seis ações novas de `shared/parity.ts` estão sem `key`. Preencha
  quando os formulários existirem.
- **Web:** `web/src/lib/api.ts` ainda não tem as duas leituras. Em
  `guest set`, envie `onboot` como booleano e `description: ""` para apagar.
- **Descrição com várias linhas:** a API de operações recusa quebra de linha
  em qualquer valor (400 `invalid_argument`). O formulário Editar precisa de
  campo de uma linha, ou a regra do catálogo tem de mudar. O MCP não tem esse
  limite.
- **Docs:** manuais e índice dos commands novos, das rotas e das tools.

## Dúvida

A descrição com várias linhas pela web é aceitável como limite? Ela não impede
o lote 3. Não houve Git de escrita, ClickUp nem edição da spec.
