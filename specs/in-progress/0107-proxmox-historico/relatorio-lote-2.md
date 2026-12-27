# Relatório do lote 2 — spec 0107 (Proxmox: histórico de uso, API e MCP)

Tarefas T012 a T017, T027 e T028 feitas. Os testes do lote, os da lista do
brief e o typecheck passam. A falha que o lote 1 deixou em
`proxmox-mcp-parity.test.ts` saiu. `docs-mcp-reference.test.ts` falha, como o
brief previa, até o lote 5 escrever os manuais.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/service/api/routes/proxmox.ts` | cinco rotas de leitura em `metrics/`, com as consultas e os esquemas |
| `shared/service/api/openapi.ts` | resumo e descrição das cinco rotas, e o histórico no texto da tag `proxmox` |
| `shared/mcp/tools.ts` | tool `proxmox_metrics` e o gancho `view` das tools de command |
| `shared/parity.ts` | cinco linhas de leitura, sem `key` |
| `shared/tests/proxmox-metrics-api.test.ts` | novo: AC-012 a AC-014 |
| `shared/tests/proxmox-metrics-mcp.test.ts` | novo: AC-015 a AC-017 |

`shared/proxmox/metrics.ts` e `shared/commands/proxmox.ts` não mudaram: os
testes novos não mostraram defeito neles. `shared/mcp/` e
`shared/service/mcp-http/` não precisaram de outra mudança.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-metrics-api.test.ts` | 1 pass, 12 fail: as rotas não existiam (404 `not_found`) |
| `proxmox-metrics-mcp.test.ts` | 0 pass, 12 fail: `Tool proxmox_metrics not found` |

O caso que já passava é o de AC-013 que prova que nenhum command do histórico
está no catálogo de operações: ele guarda uma ausência, então não tem RED.

## Verificações

Última execução de cada arquivo:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-metrics-api.test.ts` | 13 (2712 expects) | 0 |
| `proxmox-metrics-mcp.test.ts` | 12 (407 expects) | 0 |
| `proxmox-metrics.test.ts` | 31 | 0 |
| `proxmox-metrics-analysis.test.ts` | 41 | 0 |
| `proxmox-node-mcp.test.ts` | 13 | 0 |
| `proxmox-disks-mcp.test.ts` | 16 | 0 |
| `mcp-tools.test.ts` | 20 | 0 |
| `mcp-stdio-parity.test.ts` | 6 | 0 |
| `proxmox-mcp-parity.test.ts` | 10 | 0 |
| `parity.test.ts` | 3 | 0 |
| `service-api-openapi.test.ts` | 3 | 0 |
| `service-api-parity-ops.test.ts` | 12 | 0 |
| `proxmox-create-mcp.test.ts` | 15 | 0 |
| `proxmox-hardware-mcp.test.ts` | 15 | 0 |
| `proxmox-media-mcp.test.ts` | 14 | 0 |
| `proxmox-cloudinit-mcp.test.ts` | 14 | 0 |
| `proxmox-console-mcp.test.ts` | 11 | 0 |
| `proxmox-api.test.ts` | 15 | 0 |

`bun run typecheck`: sem erros.

Fora da lista, rodei também os testes antigos que ajustei e os que leem tools,
rotas ou a tabela de paridade:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-network-mcp.test.ts` | 17 | 0 |
| `proxmox-storage-mcp.test.ts` | 13 | 0 |
| `proxmox-access-mcp.test.ts` | 15 | 0 |
| `proxmox-firewall-mcp.test.ts` | 13 | 0 |
| `proxmox-cluster-mcp.test.ts` | 14 | 0 |
| `proxmox-files-mcp.test.ts` | 14 | 0 |
| `proxmox-node-api.test.ts` | 16 | 0 |
| `tui-proxmox-node.test.ts` | 41 | 0 |
| `service-mcp-tools.test.ts` | 8 | 0 |
| `mcp-editions.test.ts` | 17 | 0 |
| `service-api-openapi-explorer.test.ts` | 6 | 0 |
| `service-openapi-cli.test.ts` | 4 | 0 |
| `docker-mcp-parity.test.ts` | 5 | 0 |
| `docs-mcp-reference.test.ts` | 6 | **8** |

As oito falhas são a mesma, nas quatro edições e nos dois idiomas: o `mcp.md`
não tem a tool `proxmox_metrics`.

## Testes antigos ajustados

| Arquivos | Ajuste |
| --- | --- |
| `proxmox-create-mcp`, `-hardware-mcp`, `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`, `-storage-mcp`, `-access-mcp`, `-firewall-mcp` | `proxmox_metrics` em `AFTER` |
| `proxmox-cluster-mcp`, `-files-mcp`, `-disks-mcp`, `-node-mcp` | tools do Proxmox de 50 para 51, total de 99 para 100, também no nome do caso |
| `proxmox-mcp-parity` | a tool em `TOOLS` e `READS`, e as cinco chamadas dela |
| `mcp-tools` | a tool na lista e o total de 99 para 100 |
| `__snapshots__/mcp-stdio-parity.test.ts.snap` | só a entrada da tool nova (4 linhas) |

## Como ficou

### API

- As respostas são as dos commands: `{ connection, metrics }`,
  `{ connection, top }` e `{ connection, forecast }`.
- `metric` aceita vírgula e repetição. O roteador guarda só o último valor de
  um parâmetro repetido, então a rota lê os valores do endereço; sem isso,
  `metric=cpu&metric=memory` perderia `cpu` em silêncio.
- Valor ausente ou inválido responde 400 `invalid_argument` com o campo, antes
  de qualquer requisição ao Proxmox. Dois casos dependem do servidor: o
  armazenamento que cada nó tem por conta própria, sem `node`, e `rootfs` numa
  VM.
- Parâmetro que a rota não tem responde 400 `usage`, o código que o roteador
  já dá às rotas vizinhas.
- Guest inexistente responde 404 `guest_not_found`, como as outras rotas de
  guest. Nó e armazenamento respondem 404 `not_found`.

### MCP

- Sem `points`, cada métrica traz `metric`, `unit`, `total`, `summary`,
  `reason` e `trend`. Saem `values`, `totals`, `times`, `epochs` e
  `stepSeconds`, que só fazem sentido com a série. `target`, `timeframe`, `cf`
  e `warnings` ficam.
- Com `points`, a resposta é igual à do command. Acima de 120 o esquema recusa
  a chamada.
- O corte é feito por `view`, um gancho novo e opcional de `CommandTool`, que
  só atua em resposta de sucesso. Nenhuma outra tool o usa.
- `node`, `guest` e `storage` usam `metrics` (lista); `top` usa `metric` (uma).
  Campo de outro recurso é recusado pelo nome.
- Uma métrica que existe mas não é do recurso, como `disk-read` num nó, passa
  pelo esquema e é recusada pelo command, com saída 2.

## Ponto para conferir

O brief diz que a tool "não entra no modo `actions` do HTTP". Esse modo só
filtra as tools do Docker, e o AC-015 pede a mesma resposta por stdio e HTTP.
Por isso `proxmox_metrics` aparece no HTTP em qualquer modo do Docker, como as
outras leituras do Proxmox, e não grava operação.

## Não conferido

- Nenhum servidor Proxmox real e nenhum serviço real no ar.
- O tempo de `top` numa conexão com muitos guests. A rota tira o limite de
  ociosidade do HTTP, como as vizinhas, e o núcleo mantém o teto de 200 guests
  e de quatro leituras por vez.
- `docs-cli-reference`, `docs:coverage`, `bun run validate`, `coverage`, os
  testes da web e os demais arquivos de teste que não estão nas tabelas acima.

## Desvios da regra de execução

O brief pede uma chamada de ferramenta por resposta, sem comandos encadeados.
Falhei nisso em alguns momentos:

- mandei leituras de código em grupos de duas ou três na mesma resposta, e o
  typecheck junto com a edição que o antecedeu;
- quatro arquivos de teste saíram na mesma resposta (`proxmox-mcp-parity`,
  `mcp-tools`, `parity` e `service-api-openapi`), e `mcp-stdio-parity` saiu
  junto com o script dos ajustes;
- o primeiro comando da sessão, de leitura, foi encadeado com `;`;
- filtrei a saída dos testes com `| tail`, `| grep` e `| cut`.

As edições maiores saíram por scripts Node na pasta temporária da sessão, fora
do repositório. Nada travou nem foi barrado. Não usei Git para escrever nem
ClickUp.

## Para os próximos lotes

- Lote 3 (web): as rotas acima. Peça só os pontos que o gráfico mostra, por
  `points`. Não senti falta de nenhum dado nas leituras.
- Lote 4 (TUI): preencher `key` nas cinco linhas de `proxmox metrics` em
  `shared/parity.ts`.
- Lote 5: `mcp.md` e `cli.md` das quatro edições, em português e inglês.

Sem dúvidas que impeçam o lote 3.
