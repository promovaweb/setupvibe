# Brief do lote 1 da spec 0091: testes RED, snapshots, clone, remoção e CLI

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
  `shared/tests/proxmox-*.test.ts` da spec 0090 já usam.
- Nenhum segredo real em teste, fixture ou relatório.

## O pedido

A spec 0090 entregou o Proxmox com leitura e ações de energia. A spec 0091
acrescenta snapshots, clone e remoção de VMs e contêineres. Este lote faz o
núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes
seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/spec.md`
   inteira, com atenção a AC-001 a AC-014, aos requisitos FR-001 a FR-006,
   NFR-001 e NFR-002 e às seções 2, 8 e 14.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo da spec 0090, que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (`findGuest`, `guestPath`,
   `requireReachable`, `currentStatus`) e `actions.ts` (`planGuestAction`,
   `withConnectionLock`, `waitForTask`, `runGuestAction`).
4. `setupvibe/shared/commands/proxmox.ts`: como os commands de energia
   montam plano, `--dry-run`, `--yes`, `--confirm`, `--timeout`, `--json`,
   exemplos e códigos de saída. Os commands novos seguem o mesmo desenho.
5. Os testes `setupvibe/shared/tests/proxmox-actions.test.ts` e
   `proxmox-transport.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T014 e T028 a T031 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC
   quando o cenário tiver exemplos), em
   `shared/tests/proxmox-snapshots.test.ts` (AC-001 a AC-008) e
   `shared/tests/proxmox-lifecycle.test.ts` (AC-009 a AC-014). Rode e anote
   o RED no relatório antes do código.
2. Transporte: acrescente o método `DELETE` ao `ProxmoxTransport`. Na API é
   `DELETE` com os parâmetros na query string; no local é
   `pvesh delete <caminho>` com cada parâmetro como `--<chave> <valor>`.
   Mantenha o que já existe intacto.
3. T028: `shared/proxmox/snapshots.ts`.
   - `listSnapshots`: `GET /nodes/{node}/{qemu|lxc}/{vmid}/snapshot`, sem a
     entrada `current`, com `name`, `description`, `createdAt` (ISO, vindo
     de `snaptime` em segundos), `parent` e `vmstate` (booleano), validado
     com zod e ordenado do mais novo para o mais antigo.
   - Nome: `[A-Za-z][A-Za-z0-9_-]{1,39}`. Criar recusa nome repetido,
     `vmstate` em contêiner e `vmstate` em VM que não está ligada, antes de
     qualquer escrita.
   - `planSnapshotAction` e `runSnapshotAction` para `create`, `rollback` e
     `remove`, com `withConnectionLock` e `waitForTask`. `rollback` e
     `remove` recusam snapshot que não existe, citando os que existem. O
     plano do `rollback` diz que o que mudou depois do snapshot será
     perdido. O resultado traz o UPID, o estado da tarefa e, no `rollback`,
     o estado novo do guest.
4. T029: commands `proxmox snapshot list|create|rollback|remove` em
   `shared/commands/proxmox.ts`. `create` aceita `--description`,
   `--vmstate`, `--dry-run` e `--yes`. `rollback` e `remove` exigem
   `--confirm <nome>` igual ao nome do snapshot; `--yes` não substitui.
5. T030: `shared/proxmox/lifecycle.ts` com o clone e o command
   `proxmox guest clone <vmid> --name <nome>`.
   - `--newid`: quando ausente, vem de `GET /cluster/nextid`; quando
     informado, vai de 100 a 999999999 e não pode estar em uso por nenhum
     guest da conexão.
   - `--full` e `--linked`: `linked` só a partir de template; em template
     o padrão é `linked`, em guest comum é `full`.
   - `--target <nó>` e `--storage <armazenamento>` opcionais.
   - VM envia `name`; contêiner envia `hostname`. O nome aceita letras,
     dígitos, hífen e ponto, sem espaço.
   - Tempo de espera padrão de 600 s, com `--timeout`. Quando passa do
     tempo, o erro diz que o clone continua no Proxmox e mostra o UPID.
6. T031: remoção em `shared/proxmox/lifecycle.ts` e o command
   `proxmox guest remove <vmid>`.
   - Recusa guest que não está `stopped`, dizendo para desligar antes, sem
     nenhuma escrita.
   - Exige `--confirm <vmid>`; `--yes` não substitui.
   - O plano mostra nome, tipo, nó, os discos do guest e o aviso de que não
     há volta.
   - `--purge` envia `purge=1` e `destroy-unreferenced-disks=1`.
   - Erro do Proxmox (template com clones ligados, por exemplo) chega
     inteiro ao operador.

Decisões já tomadas, para você não parar:

- Os commands de escrita seguem os códigos de saída dos commands de energia
  da spec 0090.
- A saída `--json` de cada ação segue o formato da ação de energia: plano em
  `--dry-run` e, na execução, `upid`, `taskStatus` e o que a ação produziu.
- A confirmação digitada vale também com `--json`.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/snapshots.ts` e `lifecycle.ts` (novos)
- `setupvibe/shared/proxmox/transport.ts` (só o método de exclusão)
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-snapshots.test.ts` e
  `proxmox-lifecycle.test.ts` (novos)
- `setupvibe/shared/tests/proxmox-transport.test.ts` (casos do método novo)
- testes e snapshots existentes que quebrarem por causa dos commands novos
  (ajuda da CLI, contratos): ajuste e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs nem na
spec. Se um teste de paridade ou de cobertura de documentação reclamar que
os commands novos ainda não têm rota, tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes. Se precisar de outro arquivo,
pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-snapshots.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-transport.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-actions.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts` e
`proxmox-mcp-parity.test.ts`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 1 da 0091 (Proxmox snapshots, clone e remoção na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-1.md'
```
