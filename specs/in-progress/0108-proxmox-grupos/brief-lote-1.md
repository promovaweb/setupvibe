# Brief do lote 1 — spec 0108 (Proxmox: pools, etiquetas e ações em grupo, núcleo e CLI)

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

As specs 0090 a 0107 operam o Proxmox uma máquina por vez. A spec 0108
organiza as máquinas em pools de recursos e com etiquetas, e age sobre um
grupo inteiro: ligar, desligar, parar, reiniciar e suspender uma seleção, e
ligar, desligar e migrar todos os guests de um nó. Este lote faz o núcleo e
a CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes
seguintes.

## As regras deste lote (leia duas vezes)

- **O plano lista cada guest** (NFR-002): toda seleção e todo plano trazem
  o VMID, o nome, o tipo, o nó e o estado de cada guest, e dizem quantos
  ficaram fora e por quê (modelo, já no estado pedido, travado).
- **Nada derruba máquinas em silêncio** (DEC-005, NFR-003): `bulk
  shutdown`, `stop`, `reboot` e `suspend` pedem `--confirm-count
  <quantidade>`, e `--yes` não basta. A quantidade é a de guests que a
  ação vai tocar, calculada de novo na hora da execução; se não bate, o
  command recusa dizendo que a seleção mudou. `node guests stop` e
  `migrate` e `pool remove` pedem `--confirm-name`. `bulk start` e `node
  guests start` seguem com `--yes`.
- **Modelos nunca entram** (DEC-007) numa ação em grupo. Guest que já está
  no estado pedido fica fora do envio.
- **Limite de simultâneos** (DEC-003): `--parallel`, padrão 2, de 1 a 8.
  A ordem segue a ordem de boot do guest (`startup order`) quando existe,
  e depois o VMID; para desligar, a ordem inversa.
- **Falha não para o grupo**: os outros seguem, salvo com
  `--stop-on-error`. O resultado traz cada guest (feito, falhou com o
  motivo, fora, não iniciado), e o command termina com erro se algum
  falhou.
- **Etiquetas: a lista inteira**: o `PUT` da configuração leva todas as
  etiquetas do guest, porque o Proxmox substitui. O plano mostra o antes e
  o depois de cada guest. Guest sem mudança fica fora do envio.
- **Pool**: remover só vazio; pôr um guest que está em outro pool pede
  `--move`.
- **Dry-run primeiro**: todo command de escrita tem `--dry-run` e `--yes`,
  como os das specs 0091 a 0106.

## Leia antes

1. `setupvibe/specs/in-progress/0108-proxmox-grupos/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-005, NFR-001 a
   NFR-003 e às seções 2, 7 (erros e casos-limite), 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (guests com etiquetas, modelo e
   estado), `actions.ts` e `lifecycle.ts` (as ações de energia de um guest
   e o acompanhamento da tarefa), `migrate.ts` (as conferências da
   migração: reaproveite), `cluster.ts` (opções do datacenter e alta
   disponibilidade), `node.ts` (o modelo mais recente de plano, de
   confirmação por nome e de privilégio que falta) e `disks.ts`
   (`--confirm-name`).
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox node *`,
   `proxmox guests` e as ações de um guest, e como um grupo novo é
   registrado.
5. Os testes `setupvibe/shared/tests/proxmox-node-write.test.ts` e
   `proxmox-cluster-write.test.ts` (o servidor falso e as tarefas).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-groups.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-groups-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/groups.ts`:
   - os pools (`GET /pools`) e o detalhe (`GET /pools/{poolid}`) com os
     membros e a soma de processador, memória e disco dos guests;
   - as etiquetas em uso, com a contagem e os guests de cada uma, e as
     regras do datacenter (`tag-style`, `user-tag-access`,
     `registered-tags` de `GET /cluster/options`);
   - `resolveSelection`: por `tag`, `pool`, `node`, `type` (`qemu` ou
     `lxc`) e `vmid` (lista), por interseção, com pelo menos um critério;
     devolve os guests, os que ficaram fora com o motivo e os avisos;
   - o filtro `--tag` em `proxmox guests`.
3. T025, escrita, no mesmo módulo (divida em `groups-*.ts` se passar de
   umas 900 linhas):
   - pool: criar, editar o comentário, pôr e tirar guests e
     armazenamentos, remover;
   - etiqueta: pôr e tirar, por `vmid` ou por seleção, com a validação do
     nome;
   - ação em grupo: plano e execução com a fila, o limite de simultâneos,
     o acompanhamento de cada tarefa, um retorno de andamento por guest
     (`onProgress`) para os lotes seguintes, `--timeout` no desligamento e
     `--stop-on-error`;
   - nó inteiro: `startall`, `stopall` e `migrateall` (com `target` e
     `maxworkers`), com o plano por guest e, na migração, o que impede
     cada um.
4. T026: commands em `shared/commands/proxmox.ts`: `proxmox pool
   list|show|create|set|add|drop|remove`; `proxmox tag
   list|show|add|remove`; `proxmox bulk
   plan|start|shutdown|stop|reboot|suspend`; `proxmox node guests
   start|stop|migrate`. Todos com `--connection` e `--json`; os de escrita
   com `--dry-run` e `--yes`. A saída para pessoas do plano é uma tabela
   dos guests; a do resultado traz o estado de cada um com símbolo e
   palavra, e os totais.

Decisões já tomadas, para você não parar:

- `bulk plan <ação>` só mostra o plano (é leitura); os outros commands de
  `bulk` com `--dry-run` mostram o mesmo plano.
- `--confirm-count` errado ou ausente: o command mostra o plano, diz a
  quantidade e termina com o código de recusa dos commands das specs
  anteriores.
- Guest gerido pela alta disponibilidade: siga o que as ações de um guest
  já fazem (spec 0103) e ponha o aviso no plano.
- Guest travado (`lock`): fica fora, com o motivo.
- `tag add` por seleção aceita os mesmos critérios do `bulk` (menos `tag`
  quando confundir: resolva como achar mais claro e registre).
- Datas e códigos de saída seguem o costume do módulo. Erro do Proxmox
  chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-access-control`:
  `PVE/API2/Pool.pm`; `pve-manager`: `PVE/API2/Nodes.pm` para `startall`,
  `stopall`, `suspendall` e `migrateall`, e `PVE/API2/Cluster.pm` para as
  opções; `pve-guest-common` e `pve-common` para o formato da etiqueta;
  `qemu-server` e `pve-container` para quem pode mudar `tags`): os
  parâmetros de cada rota por versão (`allow-move`, `delete`, `vms`,
  `storage`, `force-stop`, `timeout`, `with-local-disks`, `maxworkers`), o
  que cada uma devolve (tarefa ou nada), o formato aceito de nome de pool
  e de etiqueta, a regra de `user-tag-access`, se as rotas servem a token,
  e os privilégios com o caminho (`Pool.Audit`, `Pool.Allocate`,
  `VM.Audit`, `VM.Config.Options`, `VM.PowerMgmt`, `VM.Migrate`,
  `Sys.PowerMgmt`). Se divergirem do que a spec descreve, siga a fonte e
  registre a diferença no relatório, com o privilégio e o caminho de cada
  operação para o lote dos manuais. Os testes não usam rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote. Não crie arquivos de teste
temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/groups.ts` e `groups-*.ts` (novos)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `actions.ts`, `lifecycle.ts`, `migrate.ts`, `cluster.ts`, `node.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-groups.test.ts` e
  `proxmox-groups-write.test.ts` (novos)
- o roteador de commands, só se for preciso para o grupos novos, com teste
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-groups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-groups-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0108-proxmox-grupos/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0108 (Proxmox grupos na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0108-proxmox-grupos/relatorio-lote-1.md'
```
