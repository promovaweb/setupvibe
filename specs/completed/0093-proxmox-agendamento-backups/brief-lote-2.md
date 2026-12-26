# Brief do lote 2 da spec 0093: API do serviço e MCP

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Código, nomes e comentários em inglês, no padrão dos arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o `pvesh`, o `service.db`
  real, o cofre real nem a pasta `~/.setupvibe` real.

- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.


## O pedido

A spec 0093 acrescenta ao Proxmox os agendamentos de backup, as máquinas
sem backup agendado e a alteração de notas e proteção de um backup. O lote 1
fez o núcleo e a CLI. Este lote liga a API do serviço e o MCP. Leia o
`relatorio-lote-1.md` da pasta da spec antes de começar.

## Leia antes

1. `setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/spec.md`:
   AC-017 a AC-022, FR-007, FR-008, NFR-001 a NFR-003 e a seção 10.
2. O que a spec 0092 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts` (com
   `TYPED_CONFIRMATION` e a forma `{ option, when }`),
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts` e os testes
   `setupvibe/shared/tests/proxmox-backups-api.test.ts` e
   `proxmox-backups-mcp.test.ts`.
3. `setupvibe/shared/proxmox/backup-jobs.ts`, `backups.ts`
   (`planBackupUpdate`, `runBackupUpdate`) e os sete commands novos em
   `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T017 a T022, T034 e T035 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-jobs-api.test.ts`
   (AC-017, AC-018, AC-019) e `shared/tests/proxmox-jobs-mcp.test.ts`
   (AC-020, AC-021, AC-022). Anote o RED no relatório antes do código.
2. T034, API:
   - `GET /api/v1/proxmox/:connection/backup-jobs`: a mesma lista de
     `proxmox backup job list --json`.
   - `GET /api/v1/proxmox/:connection/backup-jobs/uncovered`: a mesma lista
     de `proxmox backup uncovered --json`. Registre esta rota de modo que
     `uncovered` não seja lido como o id de um agendamento.
   - `GET /api/v1/proxmox/:connection/backup-jobs/:id`: o mesmo detalhe de
     `proxmox backup job show <id> --json`.
   - Erros no padrão das rotas de backups da spec 0092: 401
     `session_required` sem autenticação, 404 para conexão e para
     agendamento que não existem, 502 com o `kind` do erro do Proxmox
     quando o servidor não responde. Use os códigos que as rotas vizinhas já
     devolvem; se o nome do código divergir da tabela de AC-019, siga o das
     rotas vizinhas e anote no relatório.
   - OpenAPI com as três rotas e os esquemas do agendamento e da máquina
     sem backup.
   - Catálogo de operações: aceitar `proxmox backup job create`,
     `proxmox backup job update`, `proxmox backup job remove` e
     `proxmox backup update` em `POST /api/v1/operations`.
     `job remove` só executa com `confirm` igual ao id. `backup update` com
     a opção `protected` igual a `false` só executa com `confirm` igual ao
     volume; com `protected` `true` ou só com `notes`, não pede confirmação
     digitada. A recusa é 400 `invalid_argument` antes de consumir o plano.
     O catálogo decide pela opção enviada; o módulo do lote 1 confere de
     novo pelo estado real do backup.
   - `shared/parity.ts`: as três leituras e as quatro operações.
3. T035, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_backup_jobs` (connection, id opcional): sem id, a lista; com
     id, o detalhe com as máquinas cobertas.
   - `proxmox_backup_uncovered` (connection): leitura.
   - `proxmox_backup_job_action` (connection, action `create` | `update` |
     `remove`, id, schedule, storage, vmid, all, exclude, pool, node, mode,
     compress, keep_last, keep_hourly, keep_daily, keep_weekly,
     keep_monthly, keep_yearly, keep_all, notes_template, comment, enabled,
     clear, dry_run verdadeiro por padrão, confirm; `remove` exige
     `confirm_name` igual ao id). Opção que não vale para a ação é
     recusada, não ignorada. `enabled` falso na criação equivale a
     `--disabled`; na alteração, `enabled` vira `--enable` ou `--disable`.
   - `proxmox_backup_update` (connection, volume, notes, protected, dry_run
     verdadeiro por padrão, confirm; `protected` falso exige `confirm_name`
     igual ao volume).
   As de escrita entram no modo `actions` do HTTP como as da spec 0092.
   Atualize a contagem de tools (de 66 para 70), os snapshots e os testes
   de paridade. A falha de AC-018 em `proxmox-mcp-parity.test.ts`, deixada
   pelo lote 1, precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-jobs-api.test.ts` e
  `proxmox-jobs-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada; liste cada um no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade): ajuste e liste cada um no relatório

Não toque em TUI, web, mockup, docs nem na spec. Se um teste de paridade da
TUI ou da web, ou a cobertura de documentação, reclamar das rotas e tools
novas, anote no relatório: os lotes 3 a 5 ligam essas partes. Se precisar
de outro arquivo, pare e explique.

A máquina está com pouca memória livre: rode um teste por vez e não deixe
processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-jobs-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-jobs-mcp.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backup-jobs.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-api`, `proxmox-mcp-parity`,
`proxmox-backups-api`, `proxmox-backups-mcp`, `proxmox-lifecycle-api`,
`proxmox-lifecycle-mcp`, `proxmox-backup-update`, `mcp-stdio-parity`,
`mcp-editions`, `mcp-tools`, `service-mcp-http`, `service-mcp-tools`,
`service-api-parity-ops`, `service-api-openapi`, `parity` e
`web/tests/modules/proxmox.test.tsx`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0093 (Proxmox agendamentos de backup na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-2.md'
```

## Retomada em 26/12/2026

Este lote foi interrompido no começo, por causa de um reinício da máquina.
Os dois arquivos de teste RED já existem no disco, sem commit e sem revisão:
`setupvibe/shared/tests/proxmox-jobs-api.test.ts` (287 linhas) e
`setupvibe/shared/tests/proxmox-jobs-mcp.test.ts` (367 linhas). Leia os dois
antes de escrever código, confira cada caso contra AC-017 a AC-022, complete
o que faltar (pelo menos três casos por AC, com `// SPECSFY: AC-0NN`) e rode
os dois para registrar o RED no relatório. Nenhuma rota, tool ou entrada de
catálogo foi escrita. O orquestrador agora é o terminal `t5zj`.
