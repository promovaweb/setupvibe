# Brief do lote 3 da spec 0102: web, mockup e Storybook do firewall do Proxmox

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

Os lotes 1 e 2 da spec 0102 entregaram o firewall do Proxmox (regras,
grupos de segurança, aliases, conjuntos de IP e opções, no datacenter, no
nó e na máquina) na CLI, na API e no MCP. Este lote põe a seção Firewall na
página do Proxmox da web, com seletor de nível, cinco abas, detalhe, criar,
editar, mover, ligar e desligar e remover, com mockup e Storybook. TUI e
manuais ficam para os lotes seguintes.

## As duas proteções (leia duas vezes)

- **Não trancar a gerência**: a leitura `summary` traz `management`
  (`covered`, `by`, `reason`) e `builtin`. O cabeçalho da seção mostra
  "gerência coberta" ou "gerência sem regra", com o motivo. A regra que
  cobre a gerência (`coversManagement`) leva a marca. Toda mudança que o
  serviço recusa por pedir `allow-lockout` (ligar o firewall do datacenter,
  política de entrada DROP ou REJECT, remover, desligar, alterar ou mover a
  regra que cobre, e as mudanças de grupo, alias e conjunto que tiram a
  cobertura) mostra a recusa do plano, o botão "Criar a regra de gerência"
  (abre Nova regra já preenchida: entrada, aceitar, TCP, porta 8006) e o
  toggle "Sei que posso perder o acesso a este servidor", que reenvia com
  `allow-lockout`.
- **Não gravar sobre lista que mudou**: toda operação de `rule set`, `move`
  e `remove` leva `expect` com o digest da lista lida. Se a operação falhar
  por lista mudada, a tela diz isso, relê a lista e pede para refazer.
- Firewall do datacenter desligado (`effective` falso): um aviso em todos
  os níveis de que as regras existem e não valem.

## Leia antes

1. `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md`: AC-018 a
   AC-020, FR-006, NFR-001 a NFR-003, a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD) e a seção 17.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada leitura,
   as rotas e os parâmetros de nível, as opções de cada operação, o que
   pede `allow-lockout`, as macros e o que o nó não tem (políticas).
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`, abas).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a seção Acesso da spec 0101 — `AccessSection.tsx`,
   `AccessList.tsx`, `AccessDetail.tsx`, `AccessDialog.tsx`,
   `AccessOperation.tsx`, `AccessRemoveDialog.tsx`, `AccessParts.tsx`,
   `access.ts`, `access-messages.ts` — como modelo de seção com abas,
   DataGrid, detalhe, criar, editar, apagar e confirmação a mais;
   `usePlannedForm.ts`, `RadioCards.tsx`, `ToggleList.tsx`, `Meta.tsx`) e o
   teste `setupvibe/web/tests/modules/proxmox-access.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando mudar
   esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. Os relatórios dos lotes 3 e 3b da spec 0101, em
   `setupvibe/specs/completed/0101-proxmox-acesso/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-firewall.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso confere que mover uma regra envia
   `expect` com o digest lido. Outro confere que ligar o firewall sem
   cobertura mostra a recusa e só reenvia com `allow-lockout` depois do
   toggle. Espere botões e dados com `findBy...`; antes de clicar num botão
   que nasce desligado, espere ele ficar ligado. Dentro de `waitFor`,
   compare valores booleanos, não elementos. Para achar um diálogo aberto,
   consulte `document.querySelector("dialog[open]")` dentro de `waitFor` e
   use `within` nele. Anote o RED no relatório antes do código.
2. T029, `FirewallSection.tsx`: a seção Firewall, depois da de acesso.
   - No cabeçalho: o seletor de nível (Datacenter, cada nó, e Máquina com a
     escolha da máquina), o estado (ligado ou desligado com símbolo, cor e
     palavra, as políticas quando o nível as tem, a gerência coberta ou
     não) e o botão de criar da aba. O nível e a aba ficam na URL.
   - Cinco abas: Regras, Grupos, Aliases, Conjuntos de IP e Opções (nos
     nós, só Regras e Opções; Grupos só no datacenter; a spec e o relatório
     do lote 1 dizem o que cada nível tem). Só a aba aberta lê os dados.
   - Regras: `DataGrid` em largura total com a coluna ID (a posição), o
     sentido (entrada, saída ou grupo, com símbolo e palavra), a ação
     (aceitar, descartar, rejeitar, com cor e palavra), o que casa (macro
     ou protocolo e portas), origem, destino, o interruptor de ligada e o
     comentário, mais os botões subir e descer. A ordem é a do Proxmox e a
     tabela não reordena por coluna. Grupos, aliases e conjuntos: ID (o
     nome), comentário e contagens.
   - A linha inteira é link por mouse e teclado e abre o painel de detalhe
     na mesma tela. Detalhe do grupo: as regras dele (com as mesmas ações)
     e onde é usado. Detalhe do conjunto: as entradas, com adicionar e
     tirar.
   - Opções: um painel com os valores e Editar.
   - O log do nível (nó e máquina): um botão "Ver log" que carrega as
     últimas linhas sob demanda, em fonte mono.
   - Estados: carregando, vazio, erro de leitura com tentar de novo,
     permissão negada com a dica do privilégio (tabela do relatório do
     lote 1), nó offline e firewall desligado.
3. T030, `FirewallDialog.tsx`: criar e editar regra, grupo, alias, conjunto
   e entrada, e editar opções, conforme a seção 10 da spec. Na regra:
   "usar um grupo" troca o formulário; macro numa lista com busca ou
   protocolo com portas; origem e destino com sugestões dos aliases e dos
   conjuntos (`+nome`); o aviso quando uma regra de entrada que aceita não
   tem origem; posição (no fim, no começo ou número). Editar leva só o que
   mudou; campo esvaziado vai como valor vazio. Mover (subir, descer, ou
   "mover para") e o interruptor de ligada passam por plano. Erro de campo
   ligado por `aria-describedby`.
4. T031: `FirewallRemoveDialog.tsx` (regra, grupo, alias, conjunto e
   entrada; o plano lista o que sai junto e onde é usado; conjunto com
   entradas pede o toggle que envia `force`), a leitura em
   `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/firewall-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.fw.`) e a ligação em `ProxmoxPage.tsx`.
   Divida em mais arquivos do módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, o firewall do
   datacenter ligado com política de entrada DROP, umas seis regras (a de
   gerência a partir de um conjunto `gerencia`, SSH, uma que usa o grupo
   `web`, uma desligada, uma de saída), o grupo `web` com HTTP e HTTPS, dois
   aliases, o conjunto `gerencia` com duas entradas, o nó `pve1` com duas
   regras, a máquina 100 com o firewall ligado e três regras, e a 101 com
   ele desligado; as respostas e os planos em `web/dev/preview.ts`; e uma
   story por componente novo, com as variantes que os testes de cobertura
   exigem (`FirewallSection`: regras do datacenter, máquina, vazio, erro,
   firewall desligado; `FirewallDialog`: nova regra, usar grupo, opções;
   `FirewallRemoveDialog`: plano, recusado pela gerência).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web. Este lote não tem segredo: use o prefixo
`pve.fw.` em todos os textos e não escreva essas palavras. Não toque nesse
teste.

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

Estados obrigatórios: carregando, vazio, erro de leitura, permissão negada,
nó offline, firewall desligado, gerência sem regra, nada mudou, erro de
campo, plano, plano recusado, lista mudada, enviando, erro do Proxmox e
resultado.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-firewall.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-firewall.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv102-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0102 (Proxmox firewall na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-3.md'
```
