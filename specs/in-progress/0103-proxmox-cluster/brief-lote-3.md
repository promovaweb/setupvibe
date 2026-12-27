# Brief do lote 3 da spec 0103 (Proxmox: cluster e alta disponibilidade, web)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0102 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 e 2 da spec 0103 entregaram o cluster e a alta disponibilidade
do Proxmox (estado do cluster, opções do datacenter, recursos e grupos de
alta disponibilidade, criar cluster, guia de entrada e remover nó) na CLI,
na API e no MCP. Este lote põe a seção Cluster na página do Proxmox da web,
com o estado, quatro abas, detalhe, criar, editar, migrar, realocar e
remover, com mockup e Storybook. TUI e manuais ficam para os lotes
seguintes.

## As proteções (leia duas vezes)

- **Não há campo de senha em nenhuma tela** (DEC-008). "Entrar num cluster"
  é um guia: a pessoa preenche o endereço e a impressão digital, a tela
  pede o plano (operação `proxmox cluster join` com `dry_run`) e mostra os
  avisos e o `pvecm add` em fonte mono, com botão de copiar. Não há botão
  de enviar.
- **Criar cluster e remover nó**: numa conexão por token de API, o plano
  vem recusado com o comando do `pvecm`; a tela mostra a recusa e o comando
  com copiar, no lugar do botão de confirmar. Numa conexão local, a pessoa
  digita o nome (do cluster ou do nó) num campo e só então o botão liga; a
  operação leva `confirm-name` ou `confirm-node`.
- **Remover nó** aparece desligado, com o motivo ligado por
  `aria-describedby`, no nó da conexão e nos nós online.
- **Sem quórum**: aviso no cabeçalho da seção de que as mudanças serão
  recusadas pelo Proxmox.
- **Estado pedido `stopped` ou `disabled`** e **realocar**: o plano avisa
  que a máquina é desligada; mostre o aviso antes de confirmar.

## Leia antes

1. `setupvibe/specs/in-progress/0103-proxmox-cluster/spec.md`: AC-018 a
   AC-020, FR-006, NFR-001 a NFR-003, a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD) e a seção 17, com a
   DEC-008.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada leitura,
   as rotas, as opções de cada operação, as recusas, e a seção "Para os
   próximos lotes" do lote 2 (a descrição das opções em uma linha;
   `no-restricted` e `no-nofailback` para desligar).
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`, abas, medidor).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a seção Firewall da spec 0102 — os arquivos
   `Firewall*.tsx`, `firewall-messages.ts` — e a seção Acesso da spec 0101
   como modelos de seção com abas, DataGrid, detalhe, criar, editar,
   apagar e plano recusado; `usePlannedForm.ts`, `RadioCards.tsx`,
   `ToggleList.tsx`, `Meta.tsx`) e o teste
   `setupvibe/web/tests/modules/proxmox-firewall.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando mudar
   esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0102, em
   `setupvibe/specs/completed/0102-proxmox-firewall/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-cluster.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso confere que o guia de entrada pede o
   plano com `dry_run`, mostra o `pvecm add` e não tem campo de senha nem
   botão de enviar. Outro confere que remover nó só liga o botão depois do
   nome digitado e envia `confirm-node`. Espere botões e dados com
   `findBy...`; antes de clicar num botão que nasce desligado, espere ele
   ficar ligado. Dentro de `waitFor`, compare valores booleanos, não
   elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele. Dê limite de 30000 ms aos casos que percorrem um fluxo
   inteiro de plano e envio. Anote o RED no relatório antes do código.
2. T029, `ClusterSection.tsx`: a seção Cluster, depois da de firewall.
   - No cabeçalho: o nome do cluster, o quórum com símbolo, cor e palavra,
     os votos presentes de esperados num medidor, e o botão de criar da
     aba. A aba fica na URL.
   - Servidor sozinho (`clustered` falso): a seção diz que não há cluster,
     mostra o nó e oferece Criar cluster e Entrar num cluster; as abas de
     alta disponibilidade e grupos não aparecem.
   - Quatro abas: Nós, Alta disponibilidade, Grupos e Opções. Só a aba
     aberta lê os dados.
   - Nós: `DataGrid` em largura total com a coluna ID (o nome do nó), o id
     no corosync, o endereço, online ou offline com símbolo, cor e palavra,
     os votos, a marca "esta conexão" e os enlaces. Alta disponibilidade:
     ID (o id da máquina), nome, tipo, estado pedido e estado atual com
     símbolo, cor e palavra, nó, grupo e limites; acima da tabela, o nó
     mestre e o estado do gerente. Grupos: ID (o nome), nós com prioridade,
     restrito, não volta, e quantos recursos o usam; quando o servidor não
     tem mais grupos (`supported` falso), a aba diz isso no lugar da tabela.
   - A linha inteira é link por mouse e teclado e abre o painel de detalhe
     na mesma tela, com as ações que valem (recurso: editar, migrar,
     realocar, tirar; grupo: editar, remover; nó: remover).
   - Opções: um painel com os valores, a marca de padrão em quem não foi
     definido, as opções que o SetupVibe não altera em "outras", e Editar.
   - Estados: carregando, vazio, sem cluster, sem quórum, erro de leitura
     com tentar de novo, permissão negada com a dica do privilégio (tabela
     do relatório do lote 1: `Sys.Audit`, `Sys.Modify` nas opções e
     `Sys.Console` na alta disponibilidade, em `/`) e grupos que o servidor
     não tem.
3. T030, `ClusterDialog.tsx`: pôr na alta disponibilidade (a lista das
   máquinas que ainda não estão, sem modelos), editar recurso, migrar e
   realocar (o nó de destino, só os que valem), novo grupo e editar grupo
   (nós com prioridade em lista de escolha), editar opções (descrição em
   uma linha), criar cluster (nome e enlace, com o nome digitado de novo
   para confirmar) e o guia de entrada num cluster. Editar leva só o que
   mudou; campo esvaziado vai como valor vazio; `restricted` e `nofailback`
   desligados vão como `no-restricted` e `no-nofailback`. Erro de campo
   ligado por `aria-describedby`.
4. T031: `ClusterRemoveDialog.tsx` (tirar da alta disponibilidade, remover
   grupo e remover nó; o plano diz a consequência; grupo em uso vem
   recusado com os recursos; nó pede o nome digitado ou mostra o
   `pvecm delnode`), a leitura em `web/src/lib/api.ts`, os tipos em
   `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/cluster-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.cl.`) e a ligação em `ProxmoxPage.tsx`.
   Divida em mais arquivos do módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, o cluster `lab` com
   quórum e três nós (`pve1` da conexão, `pve2` online e `pve3` offline),
   três recursos de alta disponibilidade (um `started`, um `stopped` e um
   em erro), o grupo `principal` com dois nós e prioridades, e as opções do
   datacenter com a rede de migração definida; as respostas e os planos em
   `web/dev/preview.ts`; e uma story por componente novo, com as variantes
   que os testes de cobertura exigem (`ClusterSection`: nós, alta
   disponibilidade, sem cluster, sem quórum, erro; `ClusterDialog`: pôr na
   alta disponibilidade, opções, guia de entrada; `ClusterRemoveDialog`:
   plano de remover nó, recusado por token).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web. Este lote não tem segredo: use o prefixo
`pve.cl.` em todos os textos e não escreva essas palavras (no guia de
entrada, diga que o `pvecm add` pede a credencial do outro nó). Não toque
nesse teste.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível começando pelo texto visível.
- Erro de campo e motivo de controle desligado ligados por
  `aria-describedby`.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px a tabela vira lista de cartões, sem rolagem horizontal da
  página.

Estados obrigatórios: carregando, vazio, sem cluster, sem quórum, erro de
leitura, permissão negada, grupos que o servidor não tem, nada mudou, erro
de campo, plano, plano recusado (com o comando do `pvecm` quando for o
caso), enviando, erro do Proxmox e resultado.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-cluster.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-cluster.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv103-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0103-proxmox-cluster/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0103 (Proxmox cluster na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0103-proxmox-cluster/relatorio-lote-3.md'
```
