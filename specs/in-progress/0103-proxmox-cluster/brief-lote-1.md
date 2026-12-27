# Brief do lote 1 da spec 0103 (Proxmox: cluster e alta disponibilidade, núcleo e CLI)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0101 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0102 entregaram o Proxmox com máquinas, discos, imagens,
backups, console, a rede do nó, os armazenamentos, o acesso e o firewall. A
spec 0103 acrescenta o cluster e a alta disponibilidade: ler o quórum, os
nós, as opções do datacenter e a alta disponibilidade; mudar as opções;
gerir recursos e grupos de alta disponibilidade; criar um cluster, juntar
um nó e remover um nó desligado. Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## As regras do segredo e do que não se desfaz (leia duas vezes)

- A senha do outro nó, em `cluster join`, **só entra por `--password-stdin`
  ou `--password-env <VARIÁVEL>`**, com o mesmo código da senha das specs
  0100 e 0101. Não existe opção que a receba como valor. Ela vai ao Proxmox
  no corpo da requisição e não aparece em plano, resultado, saída JSON,
  mensagem de erro, registro nem histórico; se o Proxmox a repetir num
  erro, é mascarada.
- **Confira primeiro nos fontes** se `POST /cluster/config` (criar),
  `POST /cluster/config/join` (entrar) e `DELETE /cluster/config/nodes/{node}`
  (remover nó) aceitam token de API e que usuário exigem (`pve-cluster`:
  `src/PVE/API2/ClusterConfig.pm`). Pela DEC-004: o que o Proxmox não
  aceitar por token, e o que na conexão local só puder passar a senha como
  argumento do `pvesh`, o command **recusa antes de qualquer requisição**,
  explica o motivo e indica o `pvecm` no nó (`pvecm create`, `pvecm add`,
  `pvecm delnode`). O command continua existindo, com o plano e os avisos,
  para a pessoa saber o que fazer. Registre no relatório, com o trecho do
  fonte, o que ficou de fora; o orquestrador ajusta a spec. Os testes do AC
  correspondente viram a recusa.
- Criar cluster, entrar e remover nó pedem o nome digitado: `--confirm-node
  <nome>` em `join` e `node remove`, e em `create` o próprio nome do
  cluster repetido em `--confirm-name`. Sem ele, recusa antes do envio.
- Remover nó: só nó offline, nunca o nó da conexão, nunca se os votos que
  sobram não fizerem quórum (maioria dos votos esperados depois da saída).
  O plano avisa que o nó removido não deve voltar a ser ligado na mesma
  rede e, se ele tem máquinas, que a configuração delas se perde.
- Entrar: o nó da conexão não pode ter máquinas; o plano avisa que a
  configuração dele é trocada e que a conexão cai no meio. A queda da
  conexão depois do envio é tratada como esperada: o resultado diz para ler
  o estado de novo e que o token da conexão pode deixar de valer.
- A leitura mascara a credencial de uma URL de proxy (`http_proxy`), e
  `options set --http-proxy` com usuário e senha na URL é recusado.
- Toda recusa de validação acontece antes de qualquer requisição de
  escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0103-proxmox-cluster/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-003, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós, máquinas, `/cluster/status`),
   `access.ts` (senha por entrada, máscara, proteção com opção a mais) e
   `firewall.ts` (o modelo mais recente de leitura e de plano com valor
   atual e novo), e como `proxmox migrate` acompanha uma tarefa do Proxmox.
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox access *` e
   `proxmox firewall *`.
5. Os testes `setupvibe/shared/tests/proxmox-firewall.test.ts`,
   `proxmox-firewall-write.test.ts` e `proxmox-access-write.test.ts` (o
   servidor falso, o `refused` e a busca do segredo).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-cluster.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-cluster-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/cluster.ts`:
   - `getClusterStatus`: `{ clustered, name, quorate, votes: { expected,
     total, needed }, nodes: [{ name, id, address, online, votes, local,
     links[] }] }`;
   - `getClusterOptions`: as opções conhecidas, cada uma com valor, padrão
     e se é o padrão (`keyboard`, `language`, `console`, `migration` em
     `type` e `network`, `bwlimit`, `mac_prefix`, `email_from`,
     `http_proxy` mascarado, `ha` em `shutdown_policy`, `description`,
     `max_workers`), e `other` com as demais, só para leitura;
   - `getJoinInfo`: endereço preferido, impressão digital e nós;
   - `getHaStatus`: nó mestre, estado do gerente por nó, quórum;
   - `listHaResources` e `getHaResource(vmid)`: `{ sid, vmid, type (vm ou
     ct), name, state (pedido), status (atual), node, group, maxRestart,
     maxRelocate, comment }`;
   - `listHaGroups` e `getHaGroup`: `{ group, nodes: [{ node, priority }],
     restricted, nofailback, comment, usedBy[] }`, e `supported: false`
     quando o servidor não tem mais grupos.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   opções (`options set`, com valor vazio que tira a opção), recurso
   (`add`, `set`, `remove`, `migrate`, `relocate`), grupo (`create`, `set`,
   `remove`), `cluster create`, `cluster join` e `cluster node remove`, com
   a validação do AC-011 e as regras de cima.
4. T026: commands em `shared/commands/proxmox.ts`: `proxmox cluster status`,
   `cluster options show|set`, `cluster create`, `cluster join-info`,
   `cluster join`, `cluster node remove`, `proxmox ha status`,
   `ha resource list|show|add|set|remove|migrate|relocate` e
   `ha group list|show|create|set|remove`. Todos com `--connection`;
   escritas com `--dry-run`, `--yes` e `--json`. Opções de `options set`:
   `--keyboard`, `--language`, `--console`, `--migration-type`,
   `--migration-network`, `--bwlimit`, `--mac-prefix`, `--email-from`,
   `--http-proxy`, `--ha-shutdown-policy`, `--description`,
   `--max-workers`.

Decisões já tomadas, para você não parar:

- O recurso é pedido pelo id da máquina (`100`); o `sid` (`vm:100` ou
  `ct:100`) é montado pelo tipo lido.
- Os códigos de saída seguem os dos commands das specs 0091 a 0102.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-cluster`:
  `src/PVE/API2/ClusterConfig.pm`, `src/PVE/Cluster/Setup.pm`;
  `pve-manager`: `PVE/API2/Cluster.pm`; `pve-ha-manager`:
  `src/PVE/API2/HA/Resources.pm`, `Groups.pm`, `Status.pm`, `Rules.pm`;
  `pve-cluster` ou `pve-common` para o esquema de `datacenter.cfg`): os
  campos de cada rota, o formato de `/cluster/status`, de
  `/cluster/ha/status/current` e de `manager_status`, os estados aceitos, a
  regra do nome do cluster e do grupo, o que mudou com as regras de alta
  disponibilidade (em que versão os grupos saem e como saber), o que cada
  rota devolve (tarefa ou valor) e os privilégios de cada operação. Se
  divergirem do que a spec descreve, siga a fonte e registre a diferença no
  relatório, com o privilégio de cada operação para o lote dos manuais. Os
  testes não usam rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços e sem comandos encadeados, nem na leitura dos fontes. O
orquestrador não aprova pedido de permissão, e um comando assim trava o
lote. Não crie arquivos de teste temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/cluster.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts`, `access.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-cluster.test.ts` e
  `proxmox-cluster-write.test.ts` (novos)
- o roteador de commands, só se for preciso para os grupos de `proxmox cluster` e `proxmox ha`, com teste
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cluster.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cluster-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0103-proxmox-cluster/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0103 (Proxmox cluster na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0103-proxmox-cluster/relatorio-lote-1.md'
```
