# Brief do lote 1 — spec 0107 (Proxmox: histórico de uso, núcleo e CLI)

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

As specs 0090 a 0106 mostram o Proxmox como ele está agora. A spec 0107 lê
o histórico de uso que o Proxmox guarda: processador, memória, rede, disco
e espaço de cada nó, máquina, contêiner e armazenamento, na última hora,
dia, semana, mês ou ano, com o resumo, a tendência, os maiores
consumidores e a previsão de quando um armazenamento enche. Este lote faz
o núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os
lotes seguintes.

## As regras deste lote (leia duas vezes)

- **Só leitura** (DEC-003): nenhuma função deste lote envia requisição de
  escrita ao Proxmox. Nenhum command tem `--yes` nem `--dry-run`, e nenhum
  entra no catálogo de operações. Há um teste que prova isso com o
  servidor falso (qualquer método que não seja GET falha o caso).
- **Volume sob controle** (DEC-004): a série sai reduzida a no máximo 500
  pontos por métrica (padrão 70). Cada ponto de saída é a média dos pontos
  do trecho, ou o máximo com `cf` máximo; um trecho só com lacunas continua
  lacuna (`null`).
- **Lacuna não é zero**: ponto sem dado, valor negativo ou não numérico
  vira `null` e fica fora do resumo. Série inteira sem dado devolve resumo
  nulo com o motivo, e o command termina com sucesso.
- **A previsão é estimativa** (DEC-005): regressão linear sobre o uso do
  período (padrão `month`), limiar padrão de 100%. Sem crescimento, o
  estado é `stable` ou `shrinking`; com menos de uma semana de dados,
  `insufficient`; acima de dez anos, o campo diz isso. A saída sempre diz
  que é estimativa.
- **Teto de leituras**: `top` e `forecast` leem vários alvos; use um teto
  de leituras simultâneas (4) e um teto de guests lidos (200), com aviso
  quando o teto corta. Nó que não responde vira aviso, e o resto segue.
- **Nomes estáveis**: as métricas saem com nomes próprios do SetupVibe
  (`cpu`, `iowait`, `load`, `memory`, `swap`, `rootfs`, `net-in`,
  `net-out`, `disk-read`, `disk-write`, `usage`), com a unidade (`ratio`,
  `bytes`, `bytes-per-second`, `count`) e o total quando existe. Campo que
  a versão do Proxmox não devolve fica ausente, sem erro.

## Leia antes

1. `setupvibe/specs/in-progress/0107-proxmox-historico/spec.md` inteira,
   com atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-004, NFR-001
   a NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós e guests, e como o tipo do guest
   é descoberto pelo VMID), `storage.ts` (armazenamentos, compartilhados e
   por nó) e `node.ts` (o modelo mais recente de leitura, de erro e de
   privilégio que falta).
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox node *` e
   `proxmox disk *`, e como um grupo novo é registrado.
5. Os testes `setupvibe/shared/tests/proxmox-node.test.ts` e
   `proxmox-disks.test.ts` (o servidor falso).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-metrics.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-metrics-analysis.test.ts` (AC-005 a AC-011). Rode
   e anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/metrics.ts`:
   - `readNodeMetrics`, `readGuestMetrics` (descobre se é VM ou contêiner
     e o nó atual) e `readStorageMetrics` (com o nó; armazenamento
     compartilhado aceita qualquer nó que o alcance), com `timeframe`,
     `cf`, `metrics` (lista) e `points`;
   - a saída: o alvo, o período, a consolidação, o intervalo entre pontos,
     os instantes, e por métrica o nome, a unidade, o total (quando
     existe), os valores e o resumo.
3. T025, análise, no mesmo módulo, como funções puras testáveis sem
   transporte:
   - `summarize`: mínimo, média, máximo, último, o instante do máximo, a
     cobertura em porcentagem, a porcentagem do total (memória, troca,
     disco, uso) e, nas taxas, a taxa média e o total transferido no
     período;
   - `trend`: `rising`, `falling`, `stable` ou `unknown`, com a variação
     por dia (DEC-007: variação no período menor que 5% da média é
     estável; menos de quatro pontos com dado é desconhecida);
   - `downsample`;
   - `topConsumers`: por `cpu`, `memory`, `network` (entrada mais saída) ou
     `disk-io` (leitura mais escrita), pela média ou pelo máximo (`by`),
     com `node`, `limit` (padrão 10, máximo 50) e `timeframe`; só guests
     ligados agora ou com dado no período; quem não tem dado conta num
     aviso;
   - `forecastStorage`: por armazenamento (uma vez cada compartilhado), o
     uso atual, o total, o crescimento por dia, os dias até o limiar, o
     estado (`filling`, `stable`, `shrinking`, `insufficient`) e a ordem
     do que enche antes; filtros `storage` e `node`, e `threshold`.
4. T026: commands em `shared/commands/proxmox.ts`: `proxmox metrics node
   <nó>`, `metrics guest <vmid>`, `metrics storage <armazenamento>`
   (`--node`), `metrics top` (`--metric`, `--by average|max`, `--node`,
   `--limit`) e `metrics forecast` (`--storage`, `--node`, `--threshold`,
   `--timeframe`). Todos com `--connection`, `--timeframe` (padrão `day`;
   no `forecast`, `month`) e `--json`; os três primeiros com `--cf
   average|max`, `--metric` (repetível) e `--points`. A saída para pessoas
   traz, por métrica, um gráfico de barras em texto (uma linha de blocos,
   largura conforme o terminal, lacuna como espaço), o resumo e a
   tendência; `top` sai em tabela com barras; `forecast` em tabela, com a
   frase de estimativa. Sem cor quando a saída não é um terminal.

Decisões já tomadas, para você não parar:

- Quando o nó é o único da conexão, siga o costume do módulo para o nome
  omitido.
- Datas na saída JSON em ISO 8601 (UTC) e também em segundos, como o
  módulo já faz noutras leituras; siga o costume.
- Os códigos de saída seguem os dos commands das specs 0091 a 0106.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-manager`:
  `PVE/API2/Nodes.pm`; `qemu-server` e `pve-container` para `rrddata`;
  `pve-storage`: `PVE/API2/Storage/Status.pm`; `pve-cluster`:
  `PVE/RRD.pm` e as definições das séries; e as notas das versões 8 e 9
  sobre o formato novo do RRD): os campos que cada rota devolve por versão
  (incluídos os de pressão, se existirem), as unidades (o processador é
  fração de 0 a 1 de todos os núcleos; rede e disco são taxa por segundo),
  o intervalo de cada período, o que vem quando não há dado, e os
  privilégios de cada rota (`Sys.Audit`, `VM.Audit`, `Datastore.Audit`) com
  o caminho. Se divergirem do que a spec descreve, siga a fonte e registre
  a diferença no relatório, com o privilégio e o caminho de cada leitura
  para o lote dos manuais. Os testes não usam rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote. Não crie arquivos de teste
temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/metrics.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-metrics.test.ts` e
  `proxmox-metrics-analysis.test.ts` (novos)
- o roteador de commands, só se for preciso para o grupo `proxmox metrics`, com teste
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-metrics.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-metrics-analysis.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0107 (Proxmox histórico na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-1.md'
```
