# Relatório do lote 1 da spec 0090: núcleo do Proxmox e CLI

Data: 25/12/2026. Tarefas T001 a T016, T035, T044 e T021 a T028 feitas. Sem
Git, sem ClickUp e sem edição da spec.

## Arquivos

Criados:

- `migrations/service/0007_proxmox_connections.ts`
- `shared/proxmox/transport.ts`, `connections.ts`, `resources.ts` e `actions.ts`
- `shared/commands/proxmox.ts`
- `shared/tests/proxmox-connections.test.ts`, `proxmox-transport.test.ts`,
  `proxmox-resources.test.ts` e `proxmox-actions.test.ts`

Alterados:

- `migrations/service/index.ts`: registro da 0007.
- `shared/core/app/edition.ts`: capacidade `proxmox` em `remote`, `omarchy`,
  `linux` e `server`.
- `shared/core/cli/commands.ts`: registro do command pela capacidade.

Nenhum teste nem snapshot antigo precisou de ajuste.

## RED observado

Duas rodadas antes do código. Na primeira, os quatro arquivos falharam por
módulo ausente (`Cannot find module '../commands/proxmox'`). Na segunda, com
esqueletos que só lançavam `not implemented`, cada caso falhou:

| Arquivo | RED | GREEN |
| --- | --- | --- |
| `proxmox-connections.test.ts` (AC-001 a AC-004, AC-007) | 0 pass, 12 fail | 12 pass, 0 fail |
| `proxmox-transport.test.ts` (AC-005, AC-006, AC-016, AC-021) | 0 pass, 12 fail | 12 pass, 0 fail |
| `proxmox-resources.test.ts` (AC-008 a AC-012) | 0 pass, 14 fail | 14 pass, 0 fail |
| `proxmox-actions.test.ts` (AC-013 a AC-015, AC-030) | 0 pass, 13 fail | 13 pass, 0 fail |

Depois do primeiro GREEN, `proxmox-transport.test.ts` recebeu só anotações de
tipo, pedidas pelo typecheck.

## Estado da migração

Aplicada num banco temporário com `openServiceDb({ path })`.

`PRAGMA table_info(proxmox_connections)` (cid, nome, tipo, notnull, padrão, pk):

```text
0|name|TEXT|0||1
1|mode|TEXT|1||0
2|url|TEXT|0||0
3|token_id|TEXT|0||0
4|tls_verify|INTEGER|1|1|0
5|created_at|TEXT|1||0
6|tested_at|TEXT|0||0
7|version|TEXT|0||0
```

Versões aplicadas: `1:metrics 2:auth 3:operations 4:pin 5:history_indexes
6:managed_stacks 7:proxmox_connections`.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sai com 0 |
| `service-db.test.ts` | 3 pass, 0 fail |
| `cli-contracts.test.ts` | 4 pass, 0 fail |
| `help-examples-edition.test.ts` | 3 pass, 0 fail |
| `edition-dispatch.test.ts` | 8 pass, 0 fail |
| `platform-editions.test.ts` | 12 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `mcp-editions.test.ts` | 17 pass, 0 fail |
| `mcp-stdio-parity.test.ts` | 6 pass, 0 fail |
| outros 37 arquivos que leem a árvore de commands ou o `service.db` | todos passam |

Rodei também três arquivos que falham por causa do command novo. Eles ficam
vermelhos até a T033, e o `bun run validate` não passa antes dela:

| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| `docs-coverage.test.ts` | 12 pass, 8 fail | `proxmox` fora dos manuais das quatro edições, em pt-BR e en |
| `docs-cli-reference.test.ts` | 20 pass, 8 fail | o mesmo motivo |
| `screenshots-fresh.test.ts` | 1 pass, 1 fail | quatro capturas da ajuda mudaram: `remote`, `omarchy`, `linux` e `server` |

Conferência real, com `SETUPVIBE_HOME` numa pasta temporária:

| Command | Resultado |
| --- | --- |
| `server proxmox connection list` | lista vazia, com a orientação de `proxmox connection add`, código 0 |
| `server proxmox nodes` | orientação de `proxmox connection add`, código 6 |
| `linux proxmox connection list --json` | `connections: []`, código 0 |
| `macos proxmox --help` | mostra a ajuda geral da edição, sem `proxmox` na lista, código 0 |

A pasta de dados continuou vazia depois dessas leituras.

Fora dos testes, conferi o `apiTransport` com o `fetch` real do Bun contra um
servidor HTTPS próprio em `127.0.0.1`, com certificado autoassinado: recusa de
TLS, `--insecure`, tempo limite, porta fechada, nome inexistente e codificação
do UPID na URL. O processo já terminou.

## Escolhas para a revisão

- **Confirmação.** `start`, `shutdown`, `reboot`, `suspend` e `resume`
  perguntam no terminal e exigem `--yes` sem terminal, como as ações de stack
  do Docker. O texto de AC-014 mostra o command sem `--yes`; segui o brief e a
  seção 16. `stop` exige `--confirm <vmid>` mesmo no terminal e não tem `--yes`.
- **Estado do guest.** Antes e depois da ação, o estado vem de
  `status/current`, porque a lista do cluster pode estar alguns segundos
  atrasada.
- **Nó offline.** `proxmox guests` também lê `/nodes`, para marcar `unknown`.
  Se essa leitura falhar, vale o estado da lista. `guest show` e as ações
  recusam o guest e citam o nó.
- **Regras além da spec.** `reboot`, `suspend` e `resume` recusam guest
  parado; `start` recusa VM pausada e indica `resume`.
- **Tarefa.** `WARNINGS: n` conta como sucesso. Uma consulta perdida ao UPID
  não encerra a espera. O nó consultado é o do próprio UPID, que pode ser
  outro com alta disponibilidade.
- **`--dry-run` em `connection add` e `remove`.** Incluí para as tools do MCP
  da FR-013.
- **Códigos de saída.** 5 para falha do servidor, token recusado, TLS e tempo;
  6 para o que não existe; 7 para permissão.

## Pendências e dúvidas

- **Sem Proxmox real.** Nenhuma leitura ou ação rodou num servidor ou com um
  `pvesh` de verdade. Isso fica para o roteiro de homologação.
- **`pvesh create` e tempo limite.** Pelo que conheço do `pvesh`, ele pode só
  devolver o UPID quando a tarefa termina, com o log dela antes do JSON. O
  transporte local aceita esse log e usa o `--timeout` da ação como limite da
  escrita. Se esse limite estourar, o `pvesh` é encerrado e a mensagem sai sem
  UPID, orientando a conferir as tarefas do nó. Precisa de teste num nó real,
  inclusive para saber se a tarefa sobrevive.
- **Trava por processo.** Ações de energia que rodem em processos diferentes
  do SetupVibe não esperam umas pelas outras. Confira isso no lote 2 se as
  operações da API abrirem um processo por command.
- **Lotes 2 a 5.** API, redação do cabeçalho nos logs, `shared/parity.ts`,
  MCP, web, TUI, manuais e capturas. Os testes de paridade ainda não acusam a
  falta do Proxmox.
