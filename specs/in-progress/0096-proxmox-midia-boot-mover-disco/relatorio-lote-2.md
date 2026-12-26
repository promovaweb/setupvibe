# Relatório do lote 2 da spec 0096: API e MCP

Executado em 26/12/2026. Tarefas T013 a T018, T030 e T031, mais os ajustes do
núcleo pedidos no fim do brief. Sem Git, sem ClickUp e sem edição da spec.

## Resultado

As quatro operações funcionam pela API e pelo MCP contra o transporte falso, e
a falha de paridade deixada pelo lote 1 saiu. Todos os testes listados no brief
passam e o typecheck está limpo.

**Um ponto do AC-015 não foi cumprido como a spec escreve.** Veja a seção
"AC-015: pendência para decidir".

## AC-015: pendência para decidir

A spec pede 400 `invalid_argument` para a ordem com um disco que não existe e
404 `connection_not_found` para a operação numa conexão que não existe. A rota
de operações responde outra coisa hoje, para todos os commands: **201 com
`status: "failed"`, `plan: null` e o erro do command em `result.error`**
(código 4, `NOT_FOUND`, nesses dois casos). O plano recusado não pode ser
executado (409 `plan_mismatch`) e nada é escrito no Proxmox.

Mudar isso exige editar `shared/service/api/operations/index.ts`, que está fora
da lista do brief, e a web já lê o plano recusado nesse formato. Segui o padrão
existente, e o teste do AC-015 confere o comportamento real. Escolhas possíveis:

1. Corrigir o texto do AC-015 para o 201 com plano recusado (recomendo).
2. Mudar a rota para as operações do Proxmox, com ajuste na web.

O resto do AC-015 está cumprido: `guest media` sem `iso` nem `eject`, ou com os
dois, e `guest boot` sem `order` são 400 `invalid_argument`. Sem sessão é 401
`session_required`. As edições sem Proxmox não têm as operações.

## Arquivos

Criados:

- `shared/tests/proxmox-media-api.test.ts` (AC-013 a AC-015, 14 casos).
- `shared/tests/proxmox-media-mcp.test.ts` (AC-016 a AC-018, 14 casos).

API, paridade e MCP:

- `shared/service/api/operations/catalog.ts`: tabela `ONE_OF`, que exige uma
  só opção entre `--iso` e `--eject`, e `--order` em `guest boot`.
- `shared/service/api/routes/proxmox.ts`: `bootDevices` no esquema do guest. O
  `bootOrder` já estava lá.
- `shared/service/api/openapi.ts`: as quatro operações nas descrições do
  detalhe do guest e dos agendamentos.
- `shared/parity.ts`: a leitura da ordem, que aponta para o detalhe do guest, e
  as quatro operações com `--yes`, sem `key`.
- `shared/mcp/tools.ts`: `proxmox_guest_media`, `proxmox_guest_boot`, a ação
  `move` e a ação `run`.

Núcleo e CLI:

- `shared/proxmox/resources.ts`: `BOOT_KINDS`, `BootDevice`, `mediaOf` e
  `bootDevicesOf`, que vieram de `guest-media.ts` para o detalhe do guest e
  `guest boot` usarem a mesma função. `usbN` e `hostpciN` entram com `kind`
  `usb` e `pci`.
- `shared/proxmox/guest-media.ts`: usa essas funções.
- `shared/proxmox/guest-hardware.ts`: contêiner ligado é recusado no plano e na
  execução, com o pedido para desligar.
- `shared/proxmox/backup-jobs.ts`: `otherOptions` repassa todas as opções do
  agendamento, os modelos entram e saíram os avisos de opções e de modelos
  deixados de fora. O plano ganhou `options`.
- `shared/proxmox/transport.ts`: um parâmetro pode ser lista, e o nome se
  repete no envio. `exclude-path` precisa disso, pela API e pelo `pvesh`.
- `shared/commands/proxmox.ts`: linha `Options` no plano do agendamento e a
  descrição longa de `backup job run`.

Nada mudou em TUI, web, mockup, docs ou spec. O teste de tipos do guest não
exigiu campo novo em `web/src/lib/types.ts`.

## RED observado

Rodado antes do código de produção:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-media-api.test.ts` | 2 pass, 12 fail |
| `proxmox-media-mcp.test.ts` | 0 pass, 14 fail |
| `proxmox-guest-media.test.ts` | 26 pass, 3 fail (os casos novos) |
| `proxmox-disk-move.test.ts` | 12 pass, 1 fail (o caso novo) |
| `proxmox-job-run.test.ts` | 15 pass, 4 fail (2 novos e 2 reescritos) |

Os dois da API que já passavam são o 401 sem sessão e a edição sem Proxmox, que
a rota já garantia. O caso do `pvesh` em `proxmox-job-run.test.ts` foi escrito
depois do código, então não teve RED.

## Testes antigos ajustados

- `mcp-tools.test.ts`: lista de tools e contagem de 78 para 80.
- `proxmox-mcp-parity.test.ts`: lista de tools e as quatro chamadas novas.
- `proxmox-hardware-mcp.test.ts`: `delete_source`, `format` e `move` em
  `proxmox_guest_disk`; a contagem da 0095 ignora as duas tools novas.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: duas tools novas e o resumo de
  outras duas.
- `proxmox-disk-move.test.ts`: o caso do AC-007 que esperava só um aviso no
  contêiner ligado virou recusa, num caso do AC-009.
- `proxmox-job-run.test.ts`: dois casos do AC-010, por causa dos modelos e das
  opções.

## Verificações

Última execução, um arquivo por vez, com `TMPDIR=$HOME/.cache/tmp`. Todos
saíram com 0 e sem falha.

| Arquivo | Pass |
| --- | --- |
| `proxmox-media-api` | 14 |
| `proxmox-media-mcp` | 14 |
| `proxmox-guest-media` | 29 |
| `proxmox-disk-move` | 13 |
| `proxmox-job-run` | 20 |
| `proxmox-resources` | 14 |
| `proxmox-api` | 15 |
| `proxmox-mcp-parity` | 10 |
| `proxmox-hardware-api` | 14 |
| `proxmox-hardware-mcp` | 15 |
| `proxmox-jobs-api` | 13 |
| `proxmox-jobs-mcp` | 14 |
| `mcp-stdio-parity` | 6 |
| `mcp-editions` | 17 |
| `mcp-tools` | 20 |
| `service-mcp-http` | 5 |
| `service-mcp-tools` | 8 |
| `service-api-parity-ops` | 12 |
| `service-api-openapi` | 3 |
| `parity` | 3 |
| `web/tests/modules/proxmox.test.tsx` | 19 |

Regressão extra dos módulos alterados:

| Arquivo | Pass |
| --- | --- |
| `proxmox-transport` | 14 |
| `proxmox-backup-jobs` | 54 |
| `proxmox-backups` | 46 |
| `proxmox-guest-hardware` | 45 |
| `proxmox-guest-config` | 22 |
| `proxmox-lifecycle` | 21 |
| `proxmox-snapshots` | 27 |
| `proxmox-migrate` | 16 |
| `proxmox-guest-create` | 44 |
| `cli-contracts` | 4 |
| `help-examples-edition` | 3 |
| `tui-proxmox` | 38 |
| `service-api-openapi-explorer` | 6 |
| `service-api-operations` | 6 |

`bun run typecheck`: saída 0.

As execuções saíram por um script pequeno e por laços do shell, um arquivo de
cada vez, contra a regra de um comando simples por vez.

## Decisões tomadas

- **Leitura da ordem pelo MCP.** Sem `order`, a tool chama o command com
  `--dry-run`. Por HTTP, a execução de um command do catálogo conta como mudança
  e espera a operação em andamento; assim a leitura não espera. Cada leitura por
  HTTP fica registrada como um plano. Evitar isso pede uma exceção em
  `shared/service/mcp-http/runner.ts`, fora da lista do brief.
- **`order` no MCP** é uma lista, como os `vmid` do agendamento.
- **`delete_source` no MCP** pede só `confirm`, como a CLI, que aceita `--yes`.
- **Opções do agendamento.** Vai tudo, menos as chaves do próprio agendamento.
  Somei `starttime` e `dow`, que o `Backup.js` também retira, e `digest`.
  `fleecing` e `performance`, que o Proxmox devolve como objeto, vão como texto.
- **Falha parcial.** A operação termina `failed`, e `result.data.runs` guarda as
  linhas dos nós. No MCP, `isError` vem com os mesmos dados.

## Conferência nos fontes do Proxmox

Lidos na `master` do GitHub, por um subagente de leitura: `VZDump/Common.pm`,
`API2/VZDump.pm`, `API2/Backup.pm`, `Jobs/VZDump.pm` e `Backup.js`.

- **Opções só do root.** `tmpdir`, `dumpdir` e `script` só são aceitos de
  `root@pam`. Se o agendamento tiver uma delas, a execução com um token pode ser
  recusada, e a mensagem do Proxmox chega inteira.
- **Permissão extra.** `bwlimit`, `ionice` e `performance` exigem `Sys.Modify`
  em `/`, e `fleecing` exige `Datastore.AllocateSpace` no armazenamento dele.
  Interessa ao lote dos manuais.

## Não conferido

- Nenhum servidor Proxmox real e nenhum `pvesh`. O envio de `exclude-path` com o
  nome repetido foi conferido só no transporte falso.
- `bun run validate`, `bun run coverage`, `bun run docs:coverage` e a suíte
  inteira.
- Os demais arquivos `tui-proxmox-*.test.ts`.

## Para os próximos lotes

- **Spec:** o AC-010 ainda diz que o plano sai "sem os modelos", e a seção de
  casos-limite diz que o contêiner ligado "pode" ser recusado. O brief mudou os
  dois pontos.
- **Web:** `bootOrder` e `bootDevices` faltam em `web/src/lib/types.ts`. O plano
  do agendamento vem em `plan.runs`, com as demais opções em `plan.options`. O
  resultado por nó vem em `result.data.runs`, também na falha.
- **TUI:** as quatro operações estão em `shared/parity.ts` sem `key`.
- **Manuais:** duas tools novas, as ações `move` e `run`, os campos novos e a
  descrição longa de `backup job run`.
