# Brief do lote 1 da spec 0102: núcleo e CLI do firewall do Proxmox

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

As specs 0090 a 0101 entregaram o Proxmox com máquinas, discos, imagens,
backups, console, a rede do nó, os armazenamentos e o acesso. A spec 0102
acrescenta o firewall: ler e mudar regras, grupos de segurança, aliases,
conjuntos de IP e opções, no datacenter, no nó e na máquina. Este lote faz
o núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os
lotes seguintes.

## As duas proteções (leia duas vezes)

- **Não trancar a gerência** (NFR-002, DEC-004). A gerência está coberta
  quando há, no datacenter ou no nó da conexão, uma regra de entrada
  ligada, com ação ACCEPT, que alcança a porta 8006 por TCP (porta, faixa,
  lista de portas ou macro que a contenha), sem origem ou com origem que
  contém o endereço de onde o SetupVibe chega, quando dá para saber. Regra
  de grupo usado no nível conta. Sem cobertura (ou quando a mudança a
  tira), pedem `--allow-lockout`, com recusa antes de qualquer escrita e o
  aviso de que o SetupVibe e a interface do Proxmox podem ficar
  inacessíveis: ligar o firewall do datacenter; pôr a política de entrada
  em DROP ou REJECT com ele ligado; e remover, desligar, alterar ou mover
  para depois de um DROP a única regra que cobre a gerência, com o
  firewall ligado. A recusa diz a regra que falta, com o command pronto.
  Na conexão local (roda `pvesh` no nó) a recusa vira aviso no plano. A
  leitura (`firewall show`) traz o resumo: `management: { covered, by,
  reason }`.
- **Não gravar sobre lista que mudou** (NFR-003, DEC-003). Uma regra é
  identificada pela posição. `set`, `move` e `remove` leem a lista, montam
  o plano com a regra inteira e enviam o `digest` lido. Se o Proxmox
  recusar pelo digest, o erro manda ler de novo. Alterar sem mudança diz
  que nada mudou e não envia.
- Toda recusa de validação acontece antes de qualquer requisição de
  escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-003, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós e máquinas), `access.ts` (o modelo
   mais recente de leitura, plano com valor atual e novo, proteção com
   opção a mais e listas parciais) e `network.ts` (digest e
   `--allow-management`).
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox access *`
   (grupos de subcommands, valor vazio que tira um campo, `--allow-self`) e
   `proxmox network *`.
5. Os testes `setupvibe/shared/tests/proxmox-access.test.ts` e
   `proxmox-access-write.test.ts`, para reaproveitar o servidor falso e o
   `refused`.

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-firewall.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-firewall-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/firewall.ts`. O nível é
   `{ kind: "cluster" } | { kind: "node", node } | { kind: "guest", vmid }`
   (a máquina é achada pelo `vmid`, com o nó e o tipo `qemu` ou `lxc`), e,
   para regras, também `{ kind: "group", group }`.
   - `getSummary(level)`: ligado, políticas, as opções do nível (na
     máquina: `dhcp`, `ipfilter`, `macfilter`, `ndp`, `radv`), contagens,
     `effective` (falso quando o firewall do datacenter está desligado) e
     `management`;
   - `listRules(level)`: `{ pos, direction (in, out ou group), action,
     group (quando usa um grupo), macro, proto, source, dest, sport, dport,
     iface, log, enabled, comment, coversManagement }` e o `digest`;
   - `listGroups` (com contagem de regras e onde é usado, por `refs` e pela
     leitura das regras que der para ler), `getGroup`;
   - `listAliases(level)`, `listIpsets(level)`, `getIpset(level, name)` com
     as entradas (`cidr`, `nomatch`, `comment`);
   - `listMacros` e `readLog(level, { lines })` (nó e máquina; no
     datacenter é recusado com o motivo);
   - na máquina, o aviso de placa sem a opção `firewall` quando o firewall
     dela está ligado.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   - regra: `add` (com `--pos`), `set`, `move`, `remove`, nos quatro
     níveis; `--use-group` cria a regra do tipo grupo; o plano de uma regra
     de entrada ACCEPT sem origem avisa que aceita de qualquer lugar;
   - grupo: criar, alterar comentário (e renomear, se a fonte permitir),
     remover (recusa quando em uso; o plano lista as regras que saem);
   - alias: criar, alterar, remover (datacenter e máquina; recusa quando
     em uso);
   - conjunto de IP: criar, remover (`--force` com entradas; recusa quando
     em uso), `add` e `delete` de entrada (com `--nomatch` e `--comment`);
   - opções: `options set` com `--enable`, `--disable`, `--policy-in`,
     `--policy-out` e, na máquina, `--dhcp`, `--ipfilter`, `--macfilter`,
     `--ndp`, `--radv` e os `--no-...` correspondentes;
   - a validação do AC-011 e as proteções de cima (AC-010).
4. T026: commands em `shared/commands/proxmox.ts`, sob `proxmox firewall`:
   `show`, `rule list|add|set|move|remove`, `group list|show|create|set|remove`,
   `alias list|create|set|remove`, `ipset list|show|create|remove|add|delete`,
   `options set`, `macros` e `log`. Todos com `--connection`; o nível por
   `--node` ou `--guest` (e `--group` nas regras), nunca dois juntos;
   escritas com `--dry-run`, `--yes` e `--json`. Opções de regra:
   `--direction in|out`, `--action ACCEPT|DROP|REJECT`, `--use-group`,
   `--macro`, `--proto`, `--source`, `--dest`, `--sport`, `--dport`,
   `--iface`, `--log <nível>`, `--comment`, `--enable`, `--disable`,
   `--pos`; em `set`, o valor vazio (`--source=`) tira o campo.

Decisões já tomadas, para você não parar:

- `rule set|move|remove` recebem a posição como argumento; `move` usa
  `--to <posição>`.
- Os códigos de saída seguem os dos commands das specs 0091 a 0101.
- Erro do Proxmox chega inteiro ao operador.
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`pve-firewall`: `src/PVE/API2/Firewall/Rules.pm`, `Groups.pm`,
  `Aliases.pm`, `IPSet.pm`, `Cluster.pm`, `Host.pm`, `VM.pm` e
  `src/PVE/Firewall.pm`): os campos e os valores aceitos de regra (o tipo
  `forward` das versões novas entra só na leitura), como `moveto` conta a
  posição, o formato de `refs`, a regra de nome de grupo, alias e conjunto,
  o formato do log, a lista de macros e as portas de cada uma (para saber
  se uma macro cobre a 8006), as regras que o Proxmox mantém para a
  gerência, e os privilégios de cada operação (`Sys.Audit`, `Sys.Modify`,
  `VM.Audit`, `VM.Config.Network`). Se divergirem do que a spec descreve,
  siga a fonte e registre a diferença no relatório, com o privilégio de
  cada operação para o lote dos manuais. Os testes não usam rede.
- O endereço de onde o SetupVibe chega: se não houver como saber sem rede
  nova, trate como desconhecido (regra com origem restrita não conta como
  cobertura certa; `management.reason` explica) e registre no relatório.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/firewall.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-firewall.test.ts` e
  `proxmox-firewall-write.test.ts` (novos)
- o roteador de commands, só se for preciso para os grupos de `proxmox firewall`, com teste
- `setupvibe/shared/service/api/operations/catalog.ts`, só se um teste de
  contrato existente exigir que todo command esteja no catálogo: nesse caso
  registre os de escrita com as opções e anote no relatório
- testes e snapshots existentes que quebrarem (ajuda da CLI, contratos):
  ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-firewall.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-firewall-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0102 (Proxmox firewall na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-1.md'
```
