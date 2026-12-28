# Brief do lote 3 — spec 0107 (Proxmox: histórico de uso na web)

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

Os lotes 1 e 2 da spec 0107 entregaram, na CLI, na API e no MCP, o
histórico de uso do Proxmox: a série de cada nó, máquina, contêiner e
armazenamento, com o resumo, a tendência, os maiores consumidores e a
previsão de quando um armazenamento enche. Este lote põe tudo isso na web,
em gráficos: uma aba Histórico na página do nó, uma parte Histórico no
detalhe do guest, e o uso ao longo do tempo com a previsão na seção de
armazenamento, com mockup e Storybook. TUI e manuais ficam para os lotes
seguintes.

## As regras deste lote (leia duas vezes)

- **Só leitura**: nenhuma tela deste lote envia operação. Só rotas `GET`.
- **Lacuna não é zero**: um ponto `null` aparece como interrupção da
  linha, nunca como zero nem ligado por uma reta inventada.
- **O gráfico não depende de cor nem de mouse**: cada série tem traço e
  rótulo próprios; cada gráfico tem nome acessível, um resumo em texto
  (mínimo, média, máximo e último) e uma tabela equivalente dos valores,
  recolhida, alcançável por teclado. O valor de um ponto aparece por foco
  de teclado (setas) e por ponteiro.
- **Um gráfico que falha não derruba a tela**: cada cartão tem o próprio
  carregando, o próprio vazio e o próprio erro com tentar de novo.
- **Só os pontos que cabem** (NFR-002): a tela pede `points` conforme a
  largura do gráfico (algo como um ponto a cada 6 px, entre 30 e 240), e
  não pede de novo a cada pixel de redimensionamento.
- **A previsão é estimativa**: o texto diz isso sempre. Armazenamento
  estável, encolhendo ou com pouco histórico diz o estado, sem número.
- **Sem biblioteca nova** (DEC-008): o gráfico é SVG próprio. O primeiro
  carregamento da web está no limite de 400 KB em gzip.
- **Movimento**: a entrada do gráfico pode animar, e fica parada com
  `prefers-reduced-motion`.

## Leia antes

1. `setupvibe/specs/in-progress/0107-proxmox-historico/spec.md`: AC-018 a
   AC-020, FR-007, FR-004, NFR-001, NFR-002, a seção 10 inteira e a seção
   17, com a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada
   leitura (`times`, `epochs`, `series` com `name`, `unit`, `total`,
   `values` e o resumo), as rotas e os parâmetros.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`, com atenção a `viz/` (`Sparkline`,
   `SeriesPoints`, `Bars`, `Ring`, `Distribution`): veja como desenham,
   quais tokens usam e como tratam acessibilidade, e siga o mesmo padrão.
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`NodePage.tsx` e as abas da spec 0106, com a aba na URL;
   `GuestDetailPage.tsx`; `StorageSection.tsx` e `StorageList.tsx`;
   `Meta.tsx`) e os testes `web/tests/modules/proxmox-node.test.tsx` e o
   do detalhe do guest.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx` e
   `proxmox-node.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash
   de `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando
   mudar esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0106, em
   `setupvibe/specs/completed/0106-proxmox-no/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-metrics.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Casos obrigatórios: a aba Histórico do nó
   mostra os gráficos com o resumo; trocar o período lê de novo com
   `timeframe` e põe a escolha na URL; a linha de um consumidor é link para
   o detalhe do guest; cada gráfico tem a tabela equivalente; o detalhe do
   guest mostra o histórico; o armazenamento que enche mostra os dias e a
   palavra de estimativa; o armazenamento estável não mostra número; uma
   série com `null` no meio desenha dois trechos, não um; um gráfico que
   falha mostra o próprio erro e os outros seguem; a leitura leva `points`.
   Espere dados com `findBy...`. Dentro de `waitFor`, compare valores
   booleanos, não elementos. Dê limite de 30000 ms aos casos que percorrem
   um fluxo inteiro. Anote o RED no relatório antes do código.
2. T029: o componente `web/src/components/viz/TimeSeries.tsx` (uma ou mais
   séries sobre o mesmo eixo de tempo; linha com área suave para uma
   série, linhas com traços diferentes para duas; lacunas; a linha do
   total quando existe; eixo de tempo com poucas marcas legíveis conforme
   o período; eixo de valor com a unidade formatada — porcentagem, bytes,
   bytes por segundo; valor no foco e no ponteiro; resumo em texto; tabela
   equivalente; estados de carregando, vazio e erro como propriedades), e
   `web/src/modules/proxmox/NodeHistory.tsx`: a aba Histórico da página do
   nó, com o seletor de período (grupo de opções, na URL), a escolha entre
   média e máximo, os cartões de processador (com a espera de disco),
   memória (com o total), rede (entrada e saída), carga e disco raiz, cada
   um com o último valor em destaque, o resumo em `Meta` e a tendência em
   símbolo, cor e palavra; e embaixo os maiores consumidores do nó num
   `DataGrid` em largura total com a coluna ID (o VMID), o nome, a média e
   o máximo com barra, a escolha da métrica, e a linha inteira como link
   por mouse e teclado para o detalhe do guest.
3. T030: `web/src/modules/proxmox/GuestHistory.tsx`, no detalhe do guest:
   processador, memória (com o total), rede e disco (leitura e escrita),
   com o mesmo seletor de período; guest desligado tem estado próprio.
4. T031: `web/src/modules/proxmox/StorageHistory.tsx`, na seção de
   armazenamento: em cada armazenamento, o uso ao longo do tempo (gráfico
   pequeno, com o total) e a previsão com símbolo, cor e palavra (enche em
   N dias, com destaque abaixo de 30; estável; encolhendo; histórico
   insuficiente), mais o aviso de estimativa; a leitura em
   `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em
   `web/src/modules/proxmox/metrics-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.mt.`). Divida em mais arquivos do
   módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, séries plausíveis para
   o `pve1` (um dia com pico de processador à noite e uma lacuna de meia
   hora), para a VM 100 e para dois armazenamentos (um que enche em 23
   dias e um estável), geradas por função determinística, sem
   `Math.random`; os maiores consumidores; as respostas em
   `web/dev/preview.ts`; as telas do mockup; e stories: `TimeSeries` (uma
   série, duas séries, com lacuna, com total, vazio, erro, carregando),
   `NodeHistory` (dia, semana, sem dado, erro num gráfico),
   `GuestHistory` (ligado, desligado) e `StorageHistory` (enchendo,
   estável, insuficiente).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). O componente novo e os textos precisam
ficar atrás dessa carga; o primeiro carregamento tem limite de 400 KB em
gzip e está no limite. Texto com `http://` ou `https://` seguido de ponto
reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web fora de alguns prefixos. Não escreva essas
palavras. Não toque nesse teste.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em identificadores (VMID) e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`; as séries
  usam os tokens que os componentes de `viz/` já usam, nos temas claro e
  escuro.
- Tendência e previsão com símbolo, cor e palavra, nunca só cor.
- Toda ação com nome acessível e foco visível.
- Seletor de período com o padrão de teclado de grupo de opções.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px os gráficos ficam em uma coluna e a tabela vira lista de
  cartões, sem rolagem horizontal da página.
- Gráfico sem borda dupla, sem sombra pesada, sem grade carregada: poucas
  linhas de referência, discretas.

Estados obrigatórios: carregando, vazio (sem dado no período, com o
motivo), lacuna, erro de leitura por gráfico com tentar de novo, permissão
negada com a dica do privilégio, nó offline e guest desligado.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/viz/TimeSeries.tsx` e a story dele
- `setupvibe/mockup/routes.json`, só se uma tela nova do mockup pedir
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/app/App.tsx` (a rota nova), `web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`, a página nova do nó em `resources/js/pages/`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-metrics.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se a tela precisar de um dado que a leitura não traz, anote no relatório. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-metrics.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test web/tests < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes seguidas, uma execução por comando, e
registre que não houve falha intermitente. O teste do build gera
`web/src/i18n/messages.gen.json`: se ele aparecer alterado, não o edite à
mão e anote no relatório.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, em todos os estados listados, pelo Storybook, pelo mockup ou pelo
preview (`bun run web/dev/preview.ts --port <porta livre> --state ready`).
Se subir um servidor, anote o PID e encerre só esse PID ao terminar.
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv107-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0107 (Proxmox histórico na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-3.md'
```
