# Relatório do lote 2 da spec 0106: Proxmox, nó na API e no MCP

Data: 2026-12-27. Tarefas: T012 a T017 (testes), T027 (API) e T028 (MCP e
paridade). Sem Git, sem ClickUp e sem edição da spec.

## Resultado

- **API:** dez rotas de leitura em `/api/v1/proxmox/:connection/nodes/:node/`
  e nove operações de escrita no catálogo.
- **MCP:** `proxmox_node` (leitura) e `proxmox_node_action` (escrita). São 50
  tools `proxmox_*` e 99 registradas pelo SetupVibe.
- **Paridade:** os 20 commands de `proxmox node` têm linha em `parity.ts`. A
  falha herdada do lote 1 em `proxmox-mcp-parity` (AC-018) foi resolvida.

## Arquivos

Criados:

- `shared/tests/proxmox-node-api.test.ts` (AC-012, AC-013 e AC-014, 16 casos)
- `shared/tests/proxmox-node-mcp.test.ts` (AC-015, AC-016 e AC-017, 13 casos)

Alterados:

- `shared/service/api/routes/proxmox.ts`: rotas, queries estritas e schemas. O
  helper `diskError` passou a se chamar `usageError`, porque agora serve também
  ao nó; o comportamento é o mesmo.
- `shared/service/api/operations/catalog.ts`: `--server` repetível em
  `proxmox node dns set` e comentário das confirmações.
- `shared/service/api/openapi.ts`: títulos, descrições e texto da tag.
- `shared/parity.ts`: 11 leituras e 9 escritas.
- `shared/mcp/tools.ts`: as duas tools.

`shared/proxmox/node.ts` e `shared/commands/proxmox.ts` não mudaram: os testes
não mostraram defeito no núcleo.

### Testes antigos ajustados

- `mcp-tools.test.ts`: duas tools na lista e total de 97 para 99.
- `proxmox-cluster-mcp`, `proxmox-disks-mcp` e `proxmox-files-mcp`: 48 para 50
  e 97 para 99.
- `proxmox-access-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-create-mcp`,
  `-firewall-mcp`, `-hardware-mcp`, `-media-mcp`, `-network-mcp` e
  `-storage-mcp`: as duas tools novas na lista `AFTER`.
- `proxmox-mcp-parity.test.ts`: tools novas, chamadas da spec 0106, e
  `power reboot` e `power shutdown` entre os commands deixados para uma pessoa.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: só as duas tools a mais (8
  linhas), conferido na diferença antes de atualizar.

## RED, antes do código

| Arquivo | Resultado |
| --- | --- |
| `proxmox-node-api.test.ts` | 0 pass, 16 fail (rota `not_found` e `command_not_allowed`) |
| `proxmox-node-mcp.test.ts` | 0 pass, 13 fail (`Tool proxmox_node not found`) |

## Verificações

Cada arquivo rodou com
`(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/<arquivo>.test.ts < /dev/null)`,
com a saída cortada por `tail`.

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-node-api` (última execução) | 16 | 0 |
| `proxmox-node-mcp` (última execução) | 13 | 0 |
| `mcp-stdio-parity` (última execução, sem atualizar o snapshot) | 6 | 0 |
| `proxmox-node` | 19 | 0 |
| `proxmox-node-write` | 28 | 0 |
| `proxmox-mcp-parity` | 10 | 0 |
| `parity` | 3 | 0 |
| `mcp-tools` | 20 | 0 |
| `service-api-openapi` | 3 | 0 |
| `service-api-parity-ops` | 12 | 0 |
| `proxmox-api` | 15 | 0 |
| `proxmox-disks-api` | 19 | 0 |
| `proxmox-disks-mcp` | 16 | 0 |
| `proxmox-create-mcp` | 15 | 0 |
| `proxmox-hardware-mcp` | 15 | 0 |
| `proxmox-media-mcp` | 14 | 0 |
| `proxmox-cloudinit-mcp` | 14 | 0 |
| `proxmox-console-mcp` | 11 | 0 |
| `proxmox-network-mcp` | 17 | 0 |
| `proxmox-storage-mcp` | 13 | 0 |
| `proxmox-access-mcp` | 15 | 0 |
| `proxmox-firewall-mcp` | 13 | 0 |
| `proxmox-cluster-mcp` | 14 | 0 |
| `proxmox-files-mcp` | 14 | 0 |

`(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`: sem erros. Os
testes antigos ajustados e o typecheck rodaram uma vez, depois da última
alteração de código e de testes.

## Escolhas

1. O guia de `update plan` sai em `updates?plan=true`, no campo `guide`, sem
   rota própria. Sem `plan`, o campo não aparece.
2. Em `tasks/detail`, um upid de outro nó que não o do endereço é 400 no campo
   `upid`. No MCP, a divergência entre `node` e o upid também é recusada.
3. No MCP, serviço essencial é recusado pelo nome em qualquer ação, inclusive
   `start` e no plano, antes de chamar a CLI. `power`, `allow_essential`,
   `allow_quorum_loss` e `confirm_name` não existem no esquema, e a recusa
   indica a CLI, a TUI e a web.
4. Na API, as confirmações vêm do pedido. Sem elas, a operação termina em
   `failed` com o motivo em `result.error`.
5. As linhas de `parity.ts` estão sem tecla da TUI.

## Não conferido

- `bun run validate` e a suíte inteira, que são do orquestrador.
- `docs-cli-reference`, `docs-mcp-reference` e `docs:coverage`: não rodei. O
  brief já prevê que reclamem até o lote 5.
- Servidor Proxmox real: tudo rodou com servidor simulado.

## Para os próximos lotes

- TUI: teclas das nove escritas em `parity.ts`.
- Web: a energia não tem leitura própria. Convidados, quórum e aviso de queda
  da conexão vêm do plano da operação (`dry_run`).
- Docs: 20 commands, duas tools e dez rotas nos manuais.

## Dúvidas

- Uma falha de `update refresh` pode levar a `result.error` até três linhas
  mascaradas do apt, como motivo. Tratei isso como mensagem de erro, e não como
  registro do sistema guardado no histórico. Vale confirmar com a NFR-002.

## Desvios do brief

- Em pelo menos quatro respostas de leitura, no início, saíram duas chamadas de
  ferramenta juntas, e algumas leituras usaram comandos encadeados com `;`.
- `proxmox-mcp-parity` e `parity` foram pedidos na mesma resposta, contra a
  regra de um comando por vez. A gravação do script de edição da API e a
  execução dele também saíram juntas.
- As edições foram aplicadas por três scripts Node temporários, na pasta de
  rascunho da sessão, fora do repositório.
