# Brief do lote 1 da spec 0105 (Proxmox: discos do nó, SMART e pools de armazenamento, núcleo e CLI)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0104 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0104 entregaram o Proxmox com máquinas, discos virtuais,
imagens, backups, console, rede, armazenamentos, acesso, firewall, cluster
e arquivos de cloud-init. A spec 0105 chega ao disco físico: ver os discos
de cada nó com o uso, a saúde e o desgaste, ler o SMART, inicializar e
limpar um disco, e criar e remover grupos LVM, pools LVM-thin, pools ZFS e
diretórios. Este lote faz o núcleo e a CLI. API do serviço, MCP, web, TUI e
manuais ficam para os lotes seguintes.

## As proteções (leia duas vezes)

Limpar um disco e remover um pool apagam dados sem volta. O que importa
neste lote é não deixar isso acontecer por engano.

- **Disco do sistema nunca é tocado** (DEC-003): o disco que guarda a raiz,
  o boot (partições `BIOS boot` e `EFI`) ou o pool do sistema do nó vem
  marcado na leitura (`system: true`) e é recusado em `init`, `wipe` e
  `pool create`. Não existe `--force` nem outra opção que mude isso.
  Descubra a marca pelo que a API devolve (`used`, as partições com
  `include-partitions`, o ponto de montagem). Na dúvida, o disco é tratado
  como em uso: um valor de `used` que você não reconhece nunca é "livre".
- **Disco em uso é recusado**: `init` e `pool create` só aceitam disco sem
  uso. `wipe` aceita um disco com restos (partições, assinatura antiga),
  mas recusa quando há dono ativo (pool ZFS importado, grupo de volumes,
  montagem, RAID, Ceph, mapeador de dispositivos) e manda remover o pool
  antes.
- **O plano identifica o disco** (NFR-002): caminho, modelo, número de
  série e tamanho em todo plano e em toda confirmação. O caminho sozinho
  nunca basta, porque `/dev/sdX` muda entre reinícios.
- **A execução confere o disco**: antes de enviar a escrita, releia o disco
  e compare o número de série (e o tamanho) com o do plano. Mudou: recuse e
  diga isso.
- **Nome digitado** (DEC-005): `wipe` pede `--confirm <caminho>` e
  `pool remove` pede `--confirm-name <nome>`. `--yes` sozinho recusa e diz
  a opção que falta.
- **Pool com disco de máquina não sai**: se o armazenamento registrado
  sobre o pool guarda disco de alguma máquina ou contêiner, `pool remove`
  recusa com a lista, com qualquer opção.
- Toda recusa de validação acontece antes de qualquer requisição de
  escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-004, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós), `storage.ts` (armazenamentos, o
   conteúdo de cada um e quem usa), `cluster.ts` e `files.ts` (os modelos
   mais recentes de plano, de recusa, de nome digitado e de privilégio que
   falta).
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox storage *`,
   `proxmox cluster *` e `proxmox snippet *`, e como um grupo com subgrupo
   é registrado (`proxmox ha resource *`).
5. Os testes `setupvibe/shared/tests/proxmox-cluster-write.test.ts` e
   `proxmox-files-write.test.ts` (o servidor falso e o `refused`).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-disks.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-disks-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/disks.ts`:
   - `listDisks`: por nó, o caminho, o modelo, o fabricante, o número de
     série, o WWN, o tamanho, o tipo (`hdd`, `ssd`, `nvme`, `usb`,
     desconhecido), o uso, `gpt`, a saúde, o desgaste, `system` e
     `unused`; filtros por nó e por sem uso; nó que não responde vira
     aviso;
   - `readDisk`: o disco, as partições e o SMART (atributos em lista para
     ATA, texto para NVMe, ausente quando o disco não informa);
   - `listDiskPools`: os quatro tipos, com nome, nó, tamanho, livre,
     discos, saúde (ZFS) e o armazenamento do Proxmox registrado sobre
     cada um (cruze com `storage.ts`);
   - `readDiskPool`: o detalhe de um pool ZFS (estado, árvore de discos
     com erros de leitura, escrita e soma, última verificação) e, nos
     outros tipos, o que a lista já traz.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   `disk init`, `disk wipe`, `disk pool create` (os quatro tipos) e
   `disk pool remove`, com a validação do AC-011 e as proteções acima.
4. T026: commands em `shared/commands/proxmox.ts`: `proxmox disk list`,
   `show <disco>`, `init <disco>`, `wipe <disco>`, e `proxmox disk pool
   list`, `show <nome>`, `create <nome>`, `remove <nome>`. Todos com
   `--connection` e `--node`; escritas com `--dry-run`, `--yes` e `--json`.
   Opções: `disk list --unused`; `disk wipe --confirm <caminho>`;
   `pool list --kind`; `pool show --kind`; `pool create --kind`
   (obrigatório, entre `lvm`, `lvmthin`, `zfs` e `directory`), `--device`
   (repetível), `--no-storage`, `--raid` (`single`, `mirror`, `raid10`,
   `raidz`, `raidz2`, `raidz3`; padrão `single` com um disco), `--ashift`
   (9 a 16, padrão 12), `--compression` (`on`, `off`, `lz4`, `zstd`,
   `gzip`, `lzjb`, `zle`; padrão `on`), `--filesystem` (`ext4` ou `xfs`,
   padrão `ext4`); `pool remove --kind`, `--confirm-name`,
   `--cleanup-config`, `--cleanup-disks`, e `--volume-group` para
   LVM-thin quando o nome não bastar.

Decisões já tomadas, para você não parar:

- A capacidade útil estimada do ZFS no plano: `single` soma; `mirror` é o
  menor disco; `raid10` é a soma dos menores de cada par; `raidz`, `raidz2`
  e `raidz3` são (n − 1, 2 ou 3) vezes o menor. É estimativa, e o plano
  diz isso.
- Nome de pool: letras, números, `-`, `_` e `.`, começando por letra, sem
  repetir um pool nem um armazenamento que já existe (confira a regra real
  nos fontes e siga a mais restrita).
- Desgaste: o Proxmox devolve o que resta ou o que foi gasto conforme a
  versão; confira nos fontes e entregue um campo só, com o sentido dito no
  nome (`wearoutUsedPercent` ou equivalente), ou `null`.
- Os códigos de saída seguem os dos commands das specs 0091 a 0104.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-storage`:
  `src/PVE/API2/Disks.pm`, `Disks/LVM.pm`, `Disks/LVMThin.pm`,
  `Disks/ZFS.pm`, `Disks/Directory.pm` e `src/PVE/Diskmanage.pm`): os
  campos de cada rota e o que cada uma devolve (tarefa ou valor); os
  valores possíveis de `used`; como o Proxmox decide que um disco está em
  uso e o que o `wipedisk` recusa; os níveis e as quantidades mínimas do
  ZFS; os nomes aceitos; o que `cleanup-config` e `cleanup-disks` fazem; se
  cada rota aceita token de API ou só `root@pam`; e os privilégios de cada
  operação. Se divergirem do que a spec descreve, siga a fonte e registre a
  diferença no relatório, com o privilégio de cada operação para o lote dos
  manuais. Se alguma rota só servir a `root@pam`, a ação vale só pela
  conexão local (com o `pvesh`), recusa por token com o motivo e o comando
  do nó, e o relatório registra. Os testes não usam rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote. Não crie arquivos de teste
temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/disks.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-disks.test.ts` e
  `proxmox-disks-write.test.ts` (novos)
- o roteador de commands, só se for preciso para o grupo `proxmox disk` e o subgrupo `proxmox disk pool`, com teste
- `setupvibe/shared/service/api/operations/catalog.ts`, só se um teste de
  contrato existente exigir que todo command esteja no catálogo: nesse caso
  registre os de escrita sem segredo com as opções e anote no relatório
- testes e snapshots existentes que quebrarem (ajuda da CLI, contratos):
  ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disks.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disks-write.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts`,
`service-api-parity-ops.test.ts` e `tui-proxmox.test.ts`, e registre o
resultado de cada um. A máquina está com pouca memória e carregada: um
comando por vez, sem laços nem grupos simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0105 (Proxmox discos na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-1.md'
```
