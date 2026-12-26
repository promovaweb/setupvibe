# Brief do lote 1 da spec 0093: testes RED, agendamentos de backup, alteração de backup e CLI

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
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
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0092 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.

## O pedido

As specs 0090 a 0092 entregaram o Proxmox com leitura, energia, snapshots,
clone, remoção, backups, restauração e migração. A spec 0093 acrescenta os
agendamentos de backup do cluster (listar, ver, criar, alterar, ligar,
desligar, apagar), as máquinas sem backup agendado e a alteração de notas e
proteção de um backup existente. Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/spec.md`
   inteira, com atenção a AC-001 a AC-016, aos requisitos FR-001 a FR-006,
   NFR-001 e NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`
   (hoje só `GET`, `POST` e `DELETE`), `connections.ts`, `resources.ts`
   (nós, guests e armazenamentos), `actions.ts` (`withConnectionLock`),
   `backups.ts` (`listBackups`, `requireStorage`, `BACKUP_MODES`,
   `BACKUP_COMPRESSIONS`, a troca de `none` por `0` e a regra do
   armazenamento `pbs`) e `lifecycle.ts`.
4. `setupvibe/shared/commands/proxmox.ts`: como os commands
   `proxmox backup list|create|remove|restore` da spec 0092 montam plano,
   `--dry-run`, `--yes`, `--confirm`, `--json`, exemplos e códigos de
   saída. Os commands novos seguem o mesmo desenho.
5. Os testes `setupvibe/shared/tests/proxmox-backups.test.ts` e
   `proxmox-migrate.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T016 e T030 a T033 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-backup-jobs.test.ts` (AC-001 a AC-012) e
   `shared/tests/proxmox-backup-update.test.ts` (AC-013 a AC-016). Rode e
   anote o RED no relatório antes do código.
2. T032, primeira parte: operação `update` no transporte.
   - `ProxmoxMethod` ganha `"PUT"` e `ProxmoxTransport` ganha
     `update(path, params)`, com o mesmo corpo em formulário e os mesmos
     erros de `create`.
   - No transporte local, `update` roda
     `pvesh set <caminho> --<chave> <valor> ... --output-format json`, com
     as opções montadas como o `create` já faz.
   - Todo transporte falso dos testes existentes que implementa a interface
     precisa do método novo: ajuste e liste cada um no relatório.
3. T030: `shared/proxmox/backup-jobs.ts`, leitura.
   - `listBackupJobs`: `GET /cluster/backup`. Cada item, validado com zod,
     traz `id`, `schedule`, `enabled` (booleano; ausente vale ligado),
     `storage`, `selection` (`{ kind: "vmid", vmids }`,
     `{ kind: "all", exclude }` ou `{ kind: "pool", pool }`), `node`,
     `mode`, `compress` (`0` lido como `none`), `retention` (objeto com
     `keepAll`, `keepLast`, `keepHourly`, `keepDaily`, `keepWeekly`,
     `keepMonthly`, `keepYearly`, lido de `prune-backups`; nulo quando o
     agendamento não tem retenção própria), `notesTemplate`, `comment` e
     `nextRun` (ISO, vindo de `next-run` em segundos; nulo quando desligado
     ou ausente). Ordene pelo id.
   - `getBackupJob`: `GET /cluster/backup/{id}` e a leitura dos guests;
     devolve o agendamento e `guests` (vmid, nome, tipo e nó) resolvidos
     pela seleção: lista, todos menos os excluídos, ou os do pool. Para o
     pool, leia `GET /pools/{pool}` (membros com `vmid`); pool que não
     existe devolve `guests` vazio. Um vmid da lista que não existe mais
     entra com nome nulo. Agendamento que não existe vira erro com causa.
   - `listUncoveredGuests`: `GET /cluster/backup-info/not-backed-up`, com
     `vmid`, `name` e `type`, ordenado por vmid.
4. T031: escrita em `shared/proxmox/backup-jobs.ts`, sob
   `withConnectionLock`. Essas escritas respondem na hora, sem UPID: não
   espere tarefa.
   - Criar: `POST /cluster/backup` com `id` gerado pelo SetupVibe
     (`backup-` + 8 hex + `-` + 4 hex; o gerador é injetável para o teste),
     `schedule`, `storage`, a seleção (`vmid` como lista separada por
     vírgula, `all=1` com `exclude` opcional, ou `pool`), `mode` (padrão
     `snapshot`), `compress` (padrão `zstd`; `none` vai como `0`; fora do
     corpo em armazenamento `pbs`, com o motivo no plano), `enabled` (1, ou
     0 com `--disabled`), e, quando informados, `node`, `prune-backups`,
     `notes-template` e `comment`.
   - Validação antes de qualquer escrita, na ordem da tabela de AC-007:
     horário vazio, armazenamento ausente, nenhuma forma de seleção, mais
     de uma forma, `--exclude` sem `--all`, vmid que não existe,
     armazenamento que não aceita backup (aceite quando algum nó, ou o nó
     de `--node`, tem o armazenamento com o conteúdo `backup`), modo e
     compressão inválidos, nó que não existe.
   - Retenção: `--keep-last|hourly|daily|weekly|monthly|yearly <n>` viram
     `prune-backups` na ordem last, hourly, daily, weekly, monthly, yearly;
     `--keep-all` vira `keep-all=1` e não combina com as outras; valor que
     não é inteiro a partir de 0 é recusado. Sem retenção, o plano diz que
     vale a do armazenamento; com retenção, avisa em `warning` que o que
     passa das regras é apagado a cada execução, menos os protegidos.
   - Alterar: lê o agendamento, compara e envia em
     `PUT /cluster/backup/{id}` só o que mudou. Trocar a forma de seleção
     manda a nova e põe as antigas em `delete` (`vmid`, `all`, `exclude`,
     `pool`, conforme o que existia). `--clear retention,comment,
     notes-template,node` vira `delete` com `prune-backups`, `comment`,
     `notes-template` e `node`. `--enable` e `--disable` mandam `enabled`;
     pedir o estado em que já está, sem outra mudança, não escreve nada e
     diz isso. Sem nenhuma opção: "nothing to change". O plano traz
     `changes` com campo, valor atual e valor novo; ao desligar, o
     `warning` diz que as máquinas ficam sem backup automático; ao
     diminuir a retenção, que backups serão apagados na próxima execução.
   - Apagar: `DELETE /cluster/backup/{id}`; o plano traz o horário, as
     máquinas cobertas e o aviso de que os backups já feitos são mantidos.
     Depois de apagar, relê a lista e confirma que o id saiu.
5. T032, segunda parte: alteração de um backup em
   `shared/proxmox/backups.ts`.
   - Acha o backup por `listBackups`; volume que não existe é recusado.
   - `PUT /nodes/{node}/storage/{storage}/content/{volume}`, com o volume
     codificado no caminho como a remoção já faz, enviando `notes` e
     `protected` (1 ou 0) só quando mudam.
   - Pedir a proteção em que já está, sem nota nova, não escreve nada e diz
     isso. Sem `--notes` nem `--protected`, recusa.
   - Ao desproteger, o plano traz em `warning` que o backup passa a poder
     ser apagado, inclusive pela retenção de um agendamento.
   - O resultado relê a lista e devolve o backup atualizado.
6. T033: commands em `shared/commands/proxmox.ts`:
   `proxmox backup job list`, `job show <id>`, `job create`,
   `job update <id>`, `job remove <id>`, `proxmox backup update <volume>` e
   `proxmox backup uncovered`.
   - `job remove` exige `--confirm <id>` e `backup update` com
     `--protected false` sobre um backup protegido exige
     `--confirm <volume>`; `--yes` não substitui, nem com `--json`.
   - `job create`, `job update` e os outros usos de `backup update` pedem a
     confirmação comum (`--yes` dispensa).
   - `--protected` aceita só `true` ou `false`.

Decisões já tomadas, para você não parar:

- O horário não é validado além de "veio preenchido" (DEC-005): a recusa do
  Proxmox chega inteira.
- A saída `--json` segue o formato das ações da spec 0092: o plano em
  `--dry-run` e, na execução, o que a ação produziu (o id criado, o
  agendamento ou o backup atualizado), sem `upid`.
- Os códigos de saída seguem os dos commands da spec 0092.
- A ordem dos argumentos e o jeito de registrar subcomandos de três níveis
  (`backup job list`) seguem o que o registro de commands já aceita; se ele
  não aceitar três níveis, registre como o `proxmox backup` foi registrado
  e explique no relatório.
- Erro do Proxmox chega inteiro ao operador.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/backup-jobs.ts` (novo)
- `setupvibe/shared/proxmox/transport.ts` e `backups.ts`
- `setupvibe/shared/proxmox/resources.ts` e `lifecycle.ts`, só para
  exportar uma função que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-backup-jobs.test.ts` e
  `proxmox-backup-update.test.ts` (novos)
- testes, transportes falsos e snapshots existentes que quebrarem por causa
  do método novo do transporte ou dos commands novos (ajuda da CLI,
  contratos, web e TUI que implementem a interface do transporte): ajuste o
  mínimo e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs nem na
spec, salvo o ajuste mínimo de um transporte falso citado acima. Se um
teste de paridade ou de cobertura de documentação reclamar que os commands
novos ainda não têm rota, tool, tela ou manual, anote no relatório: os
lotes 2 a 5 ligam essas partes. Se precisar de outro arquivo, pare e
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backup-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backup-update.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-migrate.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts` e
`proxmox-mcp-parity.test.ts`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 1 da 0093 (Proxmox agendamentos de backup na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-1.md'
```
