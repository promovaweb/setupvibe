# Brief do lote 1 — spec 0106 (Proxmox: administração do nó, núcleo e CLI)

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

As specs 0090 a 0105 entregaram o Proxmox com máquinas, discos, imagens,
backups, console, rede, armazenamentos, acesso, firewall, cluster, arquivos
de cloud-init e discos físicos. A spec 0106 chega ao próprio nó: o estado
detalhado, os serviços, as atualizações, o DNS e a hora, os certificados,
os registros do sistema, as tarefas e a energia. Este lote faz o núcleo e a
CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## As proteções (leia duas vezes)

Parar um serviço, reiniciar um nó ou tirar o quórum derruba a conexão ou o
cluster. O que importa neste lote é não deixar isso acontecer por engano.

- **Serviço essencial** (DEC-005): `pveproxy`, `pvedaemon`, `pve-cluster`,
  `corosync` e `sshd` (e `ssh`, se for esse o nome que a API devolve) vêm
  marcados na leitura (`essential: true`). `stop` num deles é recusado
  sempre, sem opção que mude. `restart` e `reload` pedem
  `--allow-essential`, e o plano avisa que a conexão pode cair.
- **Energia com o nome digitado**: `power reboot` e `power shutdown` pedem
  `--confirm-name <nó>`. `--yes` sozinho recusa e diz a opção que falta.
- **O plano da energia mostra o que cai**: as máquinas e os contêineres
  ligados no nó (com VMID e nome), o que o Proxmox faz com eles, o estado
  do quórum e se a conexão passa por esse nó (compare o endereço da
  conexão com o nó; conexão local é sempre o próprio nó).
- **Quórum**: num cluster, se tirar o nó deixa o cluster sem quórum, o
  command recusa sem `--allow-quorum-loss`. Reaproveite a leitura do
  quórum de `cluster.ts`. Nó único (sem cluster) não tem essa recusa.
- **Nó da conexão**: quando a conexão passa pelo nó que vai reiniciar ou
  desligar, o command envia, não espera a tarefa e diz isso no resultado.
- **O guia de instalação nunca instala**: `update plan` não envia
  requisição de escrita, com qualquer opção. Tem teste para isso.
- **Registros mascarados** (NFR-002): toda linha de registro do sistema e
  de registro de tarefa passa pela máscara de segredos do módulo antes de
  sair. Limite de linhas: padrão 100, máximo 5000.
- Toda recusa de validação acontece antes de qualquer requisição de
  escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0106-proxmox-no/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-004, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós e guests), `cluster.ts` (quórum),
   `actions.ts` (acompanhar tarefas), `console.ts` (o command
   `proxmox node console`, que já existe e não muda), e `disks.ts` e
   `files.ts` (os modelos mais recentes de plano, de recusa, de nome
   digitado, de máscara e de privilégio que falta).
4. `setupvibe/shared/commands/proxmox.ts`: o grupo `proxmox node` (hoje só
   `console`), os commands `proxmox disk *` e `proxmox cluster *`, e como
   um grupo com subgrupo é registrado (`proxmox disk pool *`).
5. Os testes `setupvibe/shared/tests/proxmox-disks.test.ts` e
   `proxmox-disks-write.test.ts` (o servidor falso e o `refused`).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-node.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-node-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/node.ts`:
   - `readNode`: versão do Proxmox, kernel em uso, processador (modelo,
     núcleos), carga, memória, troca, disco raiz, tempo ligado, modo de
     boot, reinício pendente por kernel novo (quando der para saber pela
     API; senão `null`), a assinatura e os repositórios, com o aviso de
     repositório de empresa ligado sem assinatura ativa;
   - `listNodeServices`: nome, descrição, estado, se sobe no boot e
     `essential`;
   - `listNodeUpdates` (pacote, versão instalada, versão nova, origem, e
     quando a lista foi atualizada, se a API disser) e `readPackageChangelog`;
   - `readNodeDns`, `readNodeTime` (fuso, hora do nó e hora UTC) e
     `listNodeCertificates` (arquivo, emissor, assunto, nomes, início,
     fim, dias que faltam, impressão digital, e o estado `ok`, `expiring`
     com menos de 30 dias ou `expired`);
   - `readNodeLog`: últimas linhas, com `lines`, `since` (`15m`, `2h`,
     `1d`) e `service`, mascaradas;
   - `listNodeTasks` (filtros `errors`, `type`, `user`, `since`, `limit`,
     `vmid`) e `readNodeTask` (estado e últimas linhas do registro,
     mascaradas; o UPID é validado antes de virar caminho).
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   ação de serviço, `update refresh`, o guia `update plan` (só leitura),
   `dns set`, `time set` e `power`, com a validação do AC-011 e as
   proteções acima.
4. T026: commands em `shared/commands/proxmox.ts`, sob `proxmox node`:
   `show <nó>`; `service list <nó>`; `service start|stop|restart|reload
   <serviço> --node <nó>` (`--allow-essential`); `update list <nó>`,
   `update refresh <nó>`, `update changelog <pacote> --node <nó>`,
   `update plan <nó>`; `dns show <nó>`, `dns set <nó>` (`--server`
   repetível, até três, e `--search`); `time show <nó>`, `time set <nó>
   --timezone`; `certificate list <nó>`; `log <nó>` (`--lines`,
   `--since`, `--service`); `task list <nó>` (`--errors`, `--type`,
   `--user`, `--since`, `--limit`, `--vmid`), `task show <UPID>`
   (`--lines`; o nó sai do próprio UPID); `power reboot|shutdown <nó>`
   (`--confirm-name`, `--allow-quorum-loss`). Todos com `--connection` e
   `--json`; escritas com `--dry-run` e `--yes`. O `proxmox node console`
   segue como está.

Decisões já tomadas, para você não parar:

- Quando o nó é o único da conexão, os commands que pedem `<nó>` aceitam
  o nome omitido só se os outros commands do módulo já fizerem assim;
  siga o costume do módulo.
- `dns set` envia só o que mudou, mas o Proxmox pede `search` em todo
  `PUT /dns`: quando só os servidores mudam, envie o `search` atual. Para
  tirar um servidor, a lista nova substitui a antiga inteira.
- `time set` muda só o fuso. Valide o fuso contra a lista do próprio
  ambiente (`Intl.supportedValuesOf("timeZone")`), aceitando também `UTC`.
- `--since` vira os parâmetros de tempo que a rota aceitar; se a rota de
  registros não filtrar por serviço, filtre as linhas depois de ler e diga
  no relatório.
- Entre `journal` e `syslog`, use a rota que serve a token e devolve o
  melhor filtro; registre a escolha.
- O guia `update plan` monta o comando do nó (`apt update && apt
  dist-upgrade`, ou `pveupgrade`, o que a documentação do Proxmox
  recomendar) e aponta o `proxmox node console`.
- Os códigos de saída seguem os dos commands das specs 0091 a 0105.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-manager`:
  `PVE/API2/Nodes.pm`, `Services.pm`, `APT.pm`, `Tasks.pm`,
  `Certificates.pm`, `Subscription.pm`; e `pve-common` ou `proxmox-rs`
  para `journal`): os campos de cada rota e o que cada uma devolve (tarefa
  ou valor); a lista real de serviços que a API aceita e os nomes; os
  privilégios de cada operação (`Sys.Audit`, `Sys.Syslog`, `Sys.Modify`,
  `Sys.PowerMgmt`) e o caminho da permissão (`/nodes/{node}` ou `/`); se
  cada rota aceita token de API ou só `root@pam`; o que o Proxmox faz com
  as máquinas ligadas no `shutdown` e no `reboot` do nó; e como saber do
  reinício pendente. Se divergirem do que a spec descreve, siga a fonte e
  registre a diferença no relatório, com o privilégio e o caminho de cada
  operação para o lote dos manuais. Se alguma rota só servir a `root@pam`,
  a ação vale só pela conexão local (com o `pvesh`), recusa por token com
  o motivo e o comando do nó, e o relatório registra. Os testes não usam
  rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote. Não crie arquivos de teste
temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/node.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-node.test.ts` e
  `proxmox-node-write.test.ts` (novos)
- o roteador de commands, só se for preciso para os subgrupos de `proxmox node`, com teste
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-node.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-node-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0106 (Proxmox nó na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-1.md'
```
