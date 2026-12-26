# Brief do lote 1 da spec 0096: núcleo e CLI da mídia, da ordem de boot, de mover disco e de rodar agendamento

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
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0095 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0095 entregaram o Proxmox com leitura, energia, snapshots,
clone, remoção, backups, restauração, migração, agendamentos, criação de VM
e de contêiner, recursos, imagens, discos e placas de rede. A spec 0096
acrescenta a mídia do leitor de CD, a ordem de boot, a mudança de
armazenamento de um disco e a execução imediata de um agendamento. Este
lote faz o núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam
para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md`
   inteira, com atenção a AC-001 a AC-012, aos requisitos FR-001 a FR-004,
   NFR-001 e NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/resources.ts`
   (`getGuest`, `disksOf` com `cdrom`, `bootDiskOf`, `unusedDisksOf`,
   `listStorage`, `guestPath`), `guest-hardware.ts` (`planDiskAdd`,
   `planDiskRemove` e `sendFollowed` de `images.ts` como modelo de plano,
   envio e espera de tarefa quando a resposta traz UPID), `images.ts` e
   `provision.ts` (`listImages`), `backups.ts` (`requireStorage`,
   `planBackup`, `runBackup`, `sendCopyTask`), `backup-jobs.ts`
   (`getBackupJob`, `selectionText`, a seleção de máquinas do agendamento)
   e `actions.ts` (`withConnectionLock`, `waitForTask`).
4. `setupvibe/shared/commands/proxmox.ts`: como `proxmox guest disk add`,
   `proxmox guest nic set`, `proxmox backup create` e
   `proxmox backup job update` montam plano, `--dry-run`, `--yes`,
   `--json`, `--timeout`, exemplos e códigos de saída.
5. Os testes `setupvibe/shared/tests/proxmox-guest-hardware.test.ts` e
   `proxmox-backup-jobs.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T012 e T026 a T029 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-guest-media.test.ts` (AC-001 a AC-006),
   `shared/tests/proxmox-disk-move.test.ts` (AC-007 a AC-009) e
   `shared/tests/proxmox-job-run.test.ts` (AC-010 a AC-012). Rode e anote o
   RED no relatório antes do código.
2. T026: `shared/proxmox/guest-media.ts`, sob `withConnectionLock` nas
   escritas, e `bootOrder` em `resources.ts`.
   - `planMediaChange` e `runMediaChange`. Só VM; contêiner é recusado com
     a explicação. Uma de duas: `iso` (volume `<storage>:iso/<arquivo>`,
     que precisa estar em `listImages` do nó da VM, tipo ISO; outro volume
     é recusado dizendo que não é ISO; ISO que não está no nó é recusada
     citando as que estão) ou `eject`. O leitor: `--drive`, que precisa ser
     um leitor de CD da VM (um disco é recusado); sem `--drive`, o primeiro
     leitor de CD; sem nenhum leitor, cria `ide2`, e se `ide2` for um disco
     o erro pede `--drive` com uma posição `ideN` ou `sataN` livre. Valor
     enviado: `<volume>,media=cdrom` ou `none,media=cdrom`, em
     `POST <guestPath>/config`, com a espera do UPID quando vier. O plano
     traz VM, leitor, mídia atual, mídia nova e `creates` (se o leitor é
     novo). Mesma mídia: não escreve (`changed: false`).
   - `readBoot`: devolve `{ order, devices }`. `order` é a lista de
     `boot: order=...` (separada por `;`), vazia quando a chave não existe
     ou está no formato antigo. `devices` são os que podem entrar: discos
     (`scsiN`, `virtioN`, `sataN`, `ideN`, sem os `unusedN`), leitores de
     CD e placas (`netN`), cada um com `id`, `kind` (`disk`, `cdrom` ou
     `net`) e um rótulo (o volume, a mídia ou a bridge).
   - `planBootChange` e `runBootChange`: `order` é lista não vazia de
     dispositivos de `devices`, sem repetição; `unusedN` e dispositivo que
     não existe são recusados com a lista dos que existem. Envia
     `POST <guestPath>/config` com `boot` igual a `order=<a>;<b>`. Mesma
     ordem: não escreve. O plano avisa quando a VM está ligada (vale no
     próximo início) e quando a ordem não tem nenhum disco.
   - Em `resources.ts`, o detalhe do guest ganha `bootOrder: string[]` na
     VM e `null` no contêiner, pela mesma leitura de `readBoot`. `bootDisk`
     continua como está.
3. T027: `planDiskMove` e `runDiskMove` em `guest-hardware.ts`. O disco
   precisa existir (sem `--disk`, o erro lista os discos); leitor de CD e
   `unusedN` são recusados; pasta ou dispositivo do nó montado no contêiner
   é recusado. O destino precisa existir no nó do guest, aceitar `images`
   (VM) ou `rootdir` (contêiner) e ser diferente do armazenamento atual.
   `--format` (`raw`, `qcow2` ou `vmdk`) só em VM. VM:
   `POST <guestPath>/move_disk` com `disk`, `storage` e, quando pedidos,
   `delete=1` e `format`. Contêiner: `POST <guestPath>/move_volume` com
   `volume`, `storage` e `delete=1`. Espera a tarefa com o prazo
   `MOVE_TIMEOUT_MS` (3600000), repassável. O resultado relê o guest e
   devolve o volume novo e, sem `--delete-source`, o `unusedN` em que o
   antigo ficou (ache pelo volume, como `disk remove` faz). O plano traz
   disco, tamanho, origem, destino, o que acontece com o volume antigo e,
   com o guest ligado, o aviso de que a cópia roda com a máquina em uso
   (em contêiner, que o Proxmox pode recusar).
4. T028: `planJobRun` e `runJobRun` em `backup-jobs.ts`. Lê o agendamento
   (`getBackupJob`); agendamento que não existe é recusado citando os que
   existem. Resolve as máquinas pela seleção do agendamento (todas, lista,
   pool, com as exclusões), sem os modelos, e agrupa por nó; o nó do
   agendamento, quando ele tem um, restringe. `--node` restringe mais:
   nó que não existe e nó sem máquina do agendamento são recusados. Nó
   offline fica de fora, com aviso. Nenhuma máquina: recusado. Por nó, em
   sequência e sob a trava, envia `POST /nodes/{node}/vzdump` com `vmid`
   (lista separada por vírgula), `storage`, `mode`, `compress` e, quando o
   agendamento tem, `notes-template` e `prune-backups`, e espera a tarefa
   (`JOB_RUN_TIMEOUT_MS`, 14400000, repassável). A falha de um nó não
   impede os seguintes. O resultado traz `runs`, uma entrada por nó com
   `node`, `vmids`, `upid`, `ok` e a mensagem; `failed` é verdadeiro quando
   algum falhou, e o command termina com o código de falha das outras
   tarefas, mostrando o que deu certo. O plano avisa quando o agendamento
   está desligado.
5. T029: commands em `shared/commands/proxmox.ts`:
   `proxmox guest media <vmid>` (`--iso`, `--eject`, `--drive`),
   `proxmox guest boot <vmid>` (sem `--order` é leitura; com `--order`
   grava), `proxmox guest disk move <vmid>` (`--disk`, `--storage`,
   `--delete-source`, `--format`, `--timeout`) e
   `proxmox backup job run <id>` (`--node`, `--timeout`), todos com
   `--connection`, `--json`, `--dry-run` e `--yes` nas escritas.
   `proxmox guest show` em texto ganha a linha da ordem de boot.

Decisões já tomadas, para você não parar:

- A saída `--json` segue o formato de `guest disk add`: o plano em
  `--dry-run` e, na execução, o resultado com `upid` quando houve tarefa.
- Os códigos de saída seguem os dos commands das specs 0091 a 0095.
- Erro do Proxmox chega inteiro ao operador.
- Nenhuma dessas ações pede texto digitado (DEC-003).
- Confira os parâmetros de `move_disk`, `move_volume` e `vzdump` na
  documentação e nos fontes públicos do Proxmox, pela rede; se divergirem
  do que a spec descreve, siga a fonte e registre a diferença no relatório.
  Os testes não usam rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/guest-media.ts` (novo)
- `setupvibe/shared/proxmox/guest-hardware.ts`, `backup-jobs.ts` e
  `resources.ts`
- `setupvibe/shared/proxmox/backups.ts`, `images.ts`, `provision.ts` e
  `actions.ts`, só para exportar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-guest-media.test.ts`,
  `proxmox-disk-move.test.ts` e `proxmox-job-run.test.ts` (novos)
- `setupvibe/shared/service/api/routes/proxmox.ts`, só a linha de
  `bootOrder` no esquema do guest
- testes e snapshots existentes que quebrarem (formato do guest, ajuda da
  CLI, contratos): ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-guest-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disk-move.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-job-run.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts`,
`service-api-openapi.test.ts` e `tui-proxmox.test.ts`, e registre o
resultado de cada um. A máquina está com pouca memória: um comando por vez.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0096 (Proxmox mídia, boot, mover disco e rodar agendamento na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-1.md'
```
