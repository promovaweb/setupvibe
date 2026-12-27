# Brief do lote 3 da spec 0105 (Proxmox: discos do nó, SMART e pools de armazenamento, web)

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

Os lotes 1 e 2 da spec 0105 entregaram, na CLI, na API e no MCP, os discos
do nó (lista, SMART, inicializar, limpar) e os pools de armazenamento (LVM,
LVM-thin, ZFS e diretório: listar, detalhar, criar e remover). Este lote põe
tudo isso na página do Proxmox da web, na seção Discos, com mockup e
Storybook. TUI e manuais ficam para os lotes seguintes.

## As proteções (leia duas vezes)

Limpar um disco e remover um pool apagam dados sem volta. A tela precisa
tornar o engano difícil.

- **O disco é identificado em todo lugar** (NFR-002): caminho, modelo,
  número de série e tamanho na lista, no detalhe, na escolha de discos do
  formulário, em todo plano e em toda confirmação. Nunca só o caminho.
- **Conferência do disco** (complemento do lote 2): as operações
  `proxmox disk init`, `disk wipe` e `disk pool create` levam
  `expect-serial` com o número de série que a tela mostrou, no `dry_run` e
  na execução (um por disco, na ordem de `device`). Disco sem número de
  série: a ação segue sem a conferência, e o plano avisa isso com
  destaque.
- **Disco do sistema**: marcado com símbolo, cor e palavra; sem as ações de
  inicializar e de limpar, e fora da escolha de discos.
- **Disco em uso**: as ações ficam desligadas, com o motivo (o dono) ligado
  ao controle por `aria-describedby`.
- **Nome digitado**: Limpar pede o caminho do disco digitado e envia
  `confirm`; Remover pool pede o nome digitado e envia `confirm-name`. O
  botão de confirmar só liga quando o texto bate. Colar é permitido.
- **Limpar só pela conexão local** (DEC-009): numa conexão por token, a
  ação Limpar mostra o plano com o aviso e o comando do nó, em fonte mono,
  com copiar, e não oferece executar.
- **Pool com disco de máquina e pool do sistema**: o plano recusado mostra
  as máquinas ou o motivo, e não há como seguir.
- As opções das operações usam hífen (`confirm-name`, `no-storage`,
  `cleanup-config`, `cleanup-disks`, `volume-group`, `expect-serial`).

## Leia antes

1. `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md`: AC-018 a
   AC-020, FR-007, FR-004, NFR-001 a NFR-003, a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD) e a seção 17, com a
   DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta, com a seção Complemento do
   lote 2: o formato de cada leitura, as rotas, as opções de cada operação,
   as recusas e os privilégios.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`, medidor).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a seção de armazenamento da spec 0100 —
   `Storage*.tsx` — e a seção Cluster da spec 0103 como modelos de seção
   com DataGrid, detalhe, criar, apagar com nome digitado
   (`ClusterRemoveDialog.tsx`), plano recusado e comando com copiar;
   `SnippetSection.tsx` da spec 0104; `usePlannedForm.ts`, `Meta.tsx`,
   `RadioCards.tsx`) e os testes
   `setupvibe/web/tests/modules/proxmox-cluster.test.tsx` e
   `proxmox-files.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando
   mudar esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0104, em
   `setupvibe/specs/completed/0104-proxmox-arquivos/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-disks.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Casos obrigatórios: a operação de criar pool
   leva `expect-serial` na ordem dos discos, no plano e na execução; Limpar
   só envia depois do caminho digitado e leva `confirm`; Remover pool só
   envia depois do nome digitado e leva `confirm-name`; o disco do sistema
   não tem as ações nem aparece na escolha; por token, Limpar mostra o
   comando e não tem botão de executar; o nível ZFS com discos de menos
   mostra o erro no campo. Espere botões e dados com `findBy...`; antes de
   clicar num botão que nasce desligado, espere ele ficar ligado. Dentro de
   `waitFor`, compare valores booleanos, não elementos. Para achar um
   diálogo aberto, consulte `document.querySelector("dialog[open]")` dentro
   de `waitFor` e use `within` nele. Dê limite de 30000 ms aos casos que
   percorrem um fluxo inteiro. Anote o RED no relatório antes do código.
2. T029, `DiskSection.tsx`, depois da seção de armazenamento: em cima, os
   pools por tipo, em cartões com o nome, o nó, o medidor do livre, os
   discos, a saúde (ZFS) e o armazenamento ligado, e a ação Remover; o
   detalhe de um pool ZFS mostra o estado, a árvore de discos com os erros
   e a última verificação. Embaixo, os discos num `DataGrid` em largura
   total com a coluna ID (o caminho do disco), o nó, o modelo, o tamanho, o
   tipo, o uso, a saúde e o desgaste; a linha inteira é link por mouse e
   teclado e abre o painel de detalhe na mesma tela, com os dados, o
   número de série, as partições e o SMART (atributos em tabela para ATA,
   texto em fonte mono para NVMe, e o aviso de disco que não informa a
   saúde), mais Inicializar e Limpar. Filtro "só sem uso". Estados:
   carregando, vazio, erro de leitura com tentar de novo, permissão negada
   com a dica do privilégio (`Sys.Audit`), nó offline e SMART que demorou
   (o aviso do núcleo).
3. T030: `DiskPoolDialog.tsx` (o tipo em cartões com uma frase que diz para
   que serve cada um; o nó; o nome; os discos só entre os sem uso, cada um
   com modelo, número de série e tamanho, com escolha única para LVM,
   LVM-thin e diretório e múltipla para ZFS; o toggle de registrar o
   armazenamento; ZFS: o nível com a quantidade mínima dita em cada opção,
   a capacidade útil estimada que muda com a escolha, a compressão e o
   ashift num bloco recolhido; diretório: o sistema de arquivos; plano;
   resultado) e `DiskInitDialog.tsx` (plano e resultado). Sem disco livre:
   o estado com o que fazer. Erro de campo ligado por `aria-describedby`.
4. T031: `DiskWipeDialog.tsx` e `DiskPoolRemoveDialog.tsx` (com os toggles
   de tirar o armazenamento e de limpar os discos, e o aviso do que cada um
   faz), a leitura em `web/src/lib/api.ts`, os tipos em
   `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/disks-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.dk.`) e a ligação em `ProxmoxPage.tsx`.
   Divida em mais arquivos do módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, no `pve1`, o disco do
   sistema (`/dev/nvme0n1`), dois discos de um pool ZFS `tank` em espelho,
   um disco de um grupo LVM, dois discos sem uso (um SSD com desgaste de
   81% e saúde boa, um HDD com saúde ruim) e um disco USB sem SMART; os
   pools `tank`, `pve` (do sistema), `dados` (LVM) e um diretório; as
   respostas e os planos em `web/dev/preview.ts`; e uma story por
   componente novo, com as variantes que os testes de cobertura exigem
   (`DiskSection`: lista, detalhe com SMART, por token, vazio, erro;
   `DiskPoolDialog`: tipos, ZFS, plano, sem disco livre; `DiskInitDialog`:
   plano; `DiskWipeDialog`: plano, por token, recusado;
   `DiskPoolRemoveDialog`: plano, com máquinas).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web fora de alguns prefixos. Não escreva essas
palavras. Não toque nesse teste.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores (caminho do
  disco, número de série) e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Saúde, uso e desgaste com símbolo, cor e palavra, nunca só cor.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível começando pelo texto visível.
- Erro de campo e motivo de controle desligado ligados por
  `aria-describedby`.
- Medidor com `role="meter"` ou equivalente, nome e valor acessíveis.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px a tabela vira lista de cartões, sem rolagem horizontal da
  página.

Estados obrigatórios: carregando, vazio, erro de leitura, permissão negada,
nó offline, disco sem SMART, SMART que demorou, sem disco livre, disco em
uso, disco do sistema, disco sem número de série, limpar só pela conexão
local, erro de campo, plano, plano recusado, executando, erro do Proxmox e
resultado.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-disks.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se a tela precisar de um dado que a leitura não traz, anote no relatório. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-disks.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv105-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0105 (Proxmox discos na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-3.md'
```
