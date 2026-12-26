# Relatório do lote 1 da spec 0091

Data: 25/12/2026. Escopo: T001 a T014 e T028 a T031. O núcleo e a CLI estão
prontos. Restam vermelhos em três arquivos de teste, todos por falta de tool
do MCP e de manual dos commands novos, que ficam para os lotes 2 a 5.

## Arquivos

Criados:

- `shared/proxmox/snapshots.ts`: lista, plano e as três ações. Traz também
  `sendTask`, o envio com espera do UPID usado por clone e remoção.
- `shared/proxmox/lifecycle.ts`: clone e remoção.
- `shared/tests/proxmox-snapshots.test.ts`: 27 casos, AC-001 a AC-008.
- `shared/tests/proxmox-lifecycle.test.ts`: 21 casos, AC-009 a AC-014.

Alterados:

- `shared/proxmox/transport.ts`: método `DELETE` (query string na API,
  `pvesh delete` no local, com o tempo de espera das escritas).
- `shared/commands/proxmox.ts`: `snapshot list|create|rollback|remove`,
  `guest clone` e `guest remove`.
- `shared/tests/proxmox-transport.test.ts`: 2 casos do método novo.

Nenhum teste antigo foi ajustado.

## RED observado

| Arquivo | Resultado antes do código | Motivo |
| --- | --- | --- |
| `proxmox-snapshots.test.ts` | 0 pass, 26 fail | o command `snapshot` não existia |
| `proxmox-lifecycle.test.ts` | 0 pass, 20 fail | `guest clone` e `guest remove` não existiam |
| `proxmox-transport.test.ts` | 12 pass, 2 fail | `DELETE` perdia os parâmetros e, no local, virava `get` |

Os 2 casos sobre `--yes` no parser (AC-007 e AC-013) entraram depois e não
tiveram RED no teste. O defeito foi visto na CLI: `snapshot rollback 100
limpo --yes` respondia `Unknown option: --yes`, sem pedir `--confirm limpo`.

## Verificações finais

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sem erros |
| `proxmox-snapshots.test.ts` | 27 pass, 0 fail |
| `proxmox-lifecycle.test.ts` | 21 pass, 0 fail |
| `proxmox-transport.test.ts` | 14 pass, 0 fail |
| `proxmox-actions.test.ts` | 13 pass, 0 fail |
| `cli-contracts.test.ts` | 4 pass, 0 fail |
| `help-examples-edition.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 9 pass, **1 fail**: os 6 commands novos não têm tool |
| `proxmox-resources.test.ts` (extra) | 14 pass, 0 fail |
| `proxmox-api.test.ts` (extra) | 15 pass, 0 fail |
| `docs-coverage.test.ts` (extra) | 12 pass, **8 fail**: faltam os manuais, 4 edições em 2 idiomas |
| `docs-cli-reference.test.ts` (extra) | 20 pass, **8 fail**: a mesma falta |

## Escolhas para conferir na revisão

- **`taskStatus`**: o resultado usa `taskStatus`, como o brief pede. A ação
  de energia da 0090 chama o mesmo dado de `exitStatus`. Web, TUI e MCP
  precisam ler os dois nomes.
- **`--yes` oculto** no `rollback` e nas duas remoções: o parser o aceita,
  fora da ajuda, e o command responde pedindo `--confirm`.
- **Campo `warning`** no plano de rollback e das remoções, para as telas
  mostrarem a mesma perda.
- **Regras além do brief**: `current` e `pending` são recusados como nome de
  snapshot (reservados pelo Proxmox); `--storage` é recusado em clone ligado;
  `--full` com `--linked` é recusado; `--target` precisa ser um nó existente
  e que não esteja offline.
- **Discos na remoção**: o plano lista os volumes que serão apagados,
  inclusive os `unusedN` e o disco do cloud-init. ISO, dispositivo e pasta do
  nó ficam de fora, porque só são desligados do guest. Os `unusedN` custam
  uma segunda leitura de `/config`, já que `resources.ts` não os traz e
  estava fora da lista de arquivos.
- **Guest pausado ou suspenso** também é recusado na remoção: só `stopped`
  passa.
- **ID do clone**: quem confirma no terminal recebe o ID mostrado no plano.
  Com `--yes`, o próximo ID livre é lido de novo na vez do clone na fila.

## Não conferido

- Nenhum servidor Proxmox real nem `pvesh` foi usado. O comportamento vem do
  transporte falso.
- A pergunta interativa do `create` e do `clone` não tem teste automatizado.
- No modo local, se o `pvesh` só devolver o controle no fim da tarefa e o
  tempo acabar antes, o erro manda conferir as tarefas do nó, mas não traz o
  UPID, que ainda não chegou. O limite já existia na 0090, e o clone demorado
  o torna mais provável. Vale um ensaio num nó real.
- `bun run validate`, `mcp-tools.test.ts`, `mcp-stdio-parity.test.ts` e os
  testes da TUI não foram rodados.

## Para os próximos lotes

API do serviço, OpenAPI e `shared/parity.ts`, as quatro tools do MCP, web,
TUI e manuais. O `parity.test.ts` passa hoje sem cobrar os commands novos: a
cobrança do AC-027 ainda precisa ser escrita.

## Dúvidas

Nenhuma que impeça a revisão.

## Ocorrência

Um `cat` sem entrada, erro meu, ficou parado cerca de dois minutos e criou
`/tmp/x` vazio. Encerrei só esse PID e apaguei o arquivo.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros) e os testes
`proxmox-snapshots`, `proxmox-lifecycle`, `proxmox-transport`,
`proxmox-actions`, `cli-contracts` e `help-examples-edition`: 82 passando, 0
falhas.

Ajuste meu: o campo `taskStatus` passou a se chamar `exitStatus`, o mesmo
nome da ação de energia da spec 0090. O nome diferente foi erro do brief.
