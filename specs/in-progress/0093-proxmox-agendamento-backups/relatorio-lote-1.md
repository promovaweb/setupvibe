# Relatório do lote 1 da spec 0093

T001 a T016 e T030 a T033 estão implementadas. Os testes do lote passam e o
typecheck sai limpo. Resta uma falha esperada em
`proxmox-mcp-parity.test.ts`: os sete commands novos ainda não têm tool, o
que é do lote 2. Nenhum Git, ClickUp ou edição da spec foi feito.

## Arquivos

Criados:

- `shared/proxmox/backup-jobs.ts`: leitura, detalhe, máquinas descobertas,
  criação, alteração e remoção.
- `shared/tests/proxmox-backup-jobs.test.ts`: AC-001 a AC-012, 54 casos.
- `shared/tests/proxmox-backup-update.test.ts`: AC-013 a AC-016, 14 casos.

Alterados:

- `shared/proxmox/transport.ts`: `PUT`, `update` e `pvesh set`.
- `shared/proxmox/backups.ts`: `planBackupUpdate`, `runBackupUpdate` e
  `sendInstant` (escrita sem UPID, usada também pelos agendamentos).
- `shared/commands/proxmox.ts`: os sete commands. O `runChange` passou a
  aceitar escrita sem tarefa, plano sem mudança e confirmação digitada que
  depende do plano.

`resources.ts` e `lifecycle.ts` não mudaram.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-backup-jobs.test.ts` | 0 passam, 54 falham |
| `proxmox-backup-update.test.ts` | 0 passam, 13 falham |

O 14º caso de `proxmox-backup-update.test.ts` (corrida ao desproteger) entrou
junto com o código dele, sem RED observado.

## Comandos rodados

Última execução de cada um, depois da última mudança de código:

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sem erros |
| `proxmox-backup-jobs.test.ts` | 54 passam, 0 falham |
| `proxmox-backup-update.test.ts` | 14 passam, 0 falham |
| `proxmox-backups.test.ts` | 46 passam, 0 falham |
| `proxmox-migrate.test.ts` | 16 passam, 0 falham |
| `proxmox-actions.test.ts` | 13 passam, 0 falham |
| `proxmox-resources.test.ts` | 14 passam, 0 falham |
| `proxmox-transport.test.ts` | 14 passam, 0 falham |
| `proxmox-connections.test.ts` | 12 passam, 0 falham |
| `proxmox-lifecycle.test.ts` | 21 passam, 0 falham |
| `proxmox-snapshots.test.ts` | 27 passam, 0 falham |
| `proxmox-api.test.ts` | 15 passam, 0 falham |
| `proxmox-backups-api.test.ts` | 13 passam, 0 falham |
| `proxmox-lifecycle-api.test.ts` | 10 passam, 0 falham |
| `proxmox-backups-mcp.test.ts` | 15 passam, 0 falham |
| `proxmox-lifecycle-mcp.test.ts` | 14 passam, 0 falham |
| `proxmox-mcp-parity.test.ts` | 9 passam, **1 falha** (AC-018, commands sem tool) |
| `cli-contracts.test.ts` | 4 passam, 0 falham |
| `help-examples-edition.test.ts` | 3 passam, 0 falham |
| `parity.test.ts` | 3 passam, 0 falham |

Numa rodada anterior, com comandos demais ao mesmo tempo, o `tsc` da web foi
morto (código 137) e um caso de `cli-contracts.test.ts` estourou os 5 s. A
máquina estava com a swap cheia. Os dois passaram ao rodar de novo com menos
carga, sem mudança de código para isso.

Rodei também `proxmox backup job create --help` e um `--keep-daily -1` pelo
`main.ts`, com home isolada e sem conexão cadastrada.

## Testes antigos ajustados

Só o método novo nos transportes falsos (`update: async () => {}`):

- `shared/tests/proxmox-actions.test.ts`, em cinco lugares.
- `shared/tests/proxmox-resources.test.ts`, em um lugar.

Nenhum snapshot mudou.

## Diferenças em relação ao brief

- O transporte não tem `create`: tem um `request(método, ...)` só. O `update`
  foi criado como pedido e chama `request("PUT", ...)`, com o mesmo corpo e
  os mesmos erros do `POST`.
- `pvesh` pode não imprimir nada numa escrita sem resposta. Uma saída vazia
  de escrita agora vale como sucesso sem dado; antes virava erro de JSON
  depois de a mudança já ter sido feita.
- `--keep-daily -1`, com espaço, é recusado pelo parser da CLI com "requires
  a value", antes da mensagem do AC-008. `--keep-daily=-1` traz a mensagem do
  AC-008. Nos dois casos nada é escrito. Mudar isso exige `core/cli/parser.ts`,
  fora da lista.
- Modo e compressão inválidos também são barrados primeiro pelo parser, que
  lista os valores aceitos. O módulo repete a validação na ordem do AC-007.

## Escolhas para o orquestrador conferir

- **Retenção na alteração**: `--keep-daily 3` muda só essa regra e mantém as
  outras do agendamento. Substituir tudo apagaria backups sem a pessoa pedir.
  Para tirar uma regra, use `--keep-weekly 0`; para tirar todas,
  `--clear retention`.
- **Agendamento de um nó só**: as máquinas dos outros nós ficam fora de
  `guests`, pelo que conheço do vzdump. O brief não fala disso, e não
  conferi num servidor.
- **`--exclude` sozinho na alteração** é aceito quando o agendamento já é de
  todas as máquinas. Nos outros casos continua recusado.
- **`--clear` de campo já vazio** não envia nada.
- **Pool vazio ou inexistente na criação** não é recusado: o plano avisa que
  o agendamento não cobre nenhuma máquina.
- **Desproteger**: o módulo confere a confirmação de novo na hora de escrever,
  para o caso de o backup ter sido protegido enquanto a alteração esperava.
- **Pergunta interativa**: passou a mostrar o aviso do plano quando existe,
  também nos commands das specs 0091 e 0092 (o aviso de `--mode stop`, por
  exemplo).

## Não conferido

- Servidor Proxmox e `pvesh` reais. Dependem disso o texto de agendamento
  inexistente (`No such job`), a resposta vazia do `pvesh set` e o pool com
  nome aninhado (`a/b`).
- `next-run` em `GET /cluster/backup/{id}`: se o Proxmox só o envia na lista,
  o `job show` mostra a próxima execução vazia. O AC-003 fixa as requisições,
  então não acrescentei a leitura da lista.
- Pergunta interativa no terminal, `bun run validate`, `docs:coverage` e os
  testes de TUI e web.

## Para os próximos lotes

- Lote 2: rotas, catálogo de operações, tools e `shared/parity.ts`. A falha de
  `proxmox-mcp-parity.test.ts` se resolve ali. A confirmação de `backup
  update` depende do estado do backup: só vale quando ele está protegido.
- Lotes 3 a 5: os textos "take the protection off in Proxmox" da CLI
  (`backups.ts`), da TUI (`px.err.backup-protected.fix`), da web
  (`pve.bk.protectedWhy`) e do manual já podem apontar para `backup update`.
  Deixei o da CLI como estava, porque um teste da 0092 o confere.
- Lote 5: `docs:coverage` deve acusar os sete commands sem manual.

Nenhuma dúvida impede a revisão.

## Revisão do orquestrador

Rodei eu mesmo, um arquivo por vez, em 26/12/2026: `bun run typecheck` sem
erros; `proxmox-backup-jobs` 54, `proxmox-backup-update` 14,
`proxmox-backups` 46, `proxmox-transport` 14, `proxmox-actions` 13,
`proxmox-resources` 14, `proxmox-snapshots` 27, `proxmox-lifecycle` 21,
`proxmox-migrate` 16, `cli-contracts` 4, `help-examples-edition` 3 e
`parity` 3 passando, sem falha. `proxmox-mcp-parity` tem 9 passando e 1
falha, a dos commands novos sem tool, que o lote 2 resolve.

Aceito as escolhas do relatório: retenção alterada regra a regra,
agendamento de um nó cobrindo só as máquinas dele, `--exclude` sozinho em
agendamento de todas as máquinas e a segunda conferência ao desproteger.

Fica registrado: `--keep-daily -1` com espaço é recusado pelo parser da CLI
com a mensagem dele, e não com a do AC-008; nada é escrito nos dois casos.
O caminho do volume no `PUT` segue o da remoção da spec 0092, sem conferência
num servidor real.
