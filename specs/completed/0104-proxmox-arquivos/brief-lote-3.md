# Brief do lote 3 da spec 0104 (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init, web)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0103 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 e 2 da spec 0104 entregaram, na CLI, na API e no MCP, o envio de
arquivos em fluxo, as imagens de disco, o modelo de máquina a partir de uma
imagem de nuvem e os arquivos próprios de cloud-init (snippets e
`cicustom`). Este lote põe tudo isso na página do Proxmox da web: as
imagens de disco na seção de imagens, Enviar com progresso, Criar modelo, a
seção Arquivos de cloud-init e os arquivos próprios no cloud-init da
máquina, com mockup e Storybook. TUI e manuais ficam para os lotes
seguintes.

## As proteções (leia duas vezes)

- **Envio em fluxo**: o arquivo vai do navegador para
  `POST /api/v1/proxmox/:connection/images/upload` como
  `application/octet-stream`, com o próprio `File` como corpo (não leia o
  arquivo com `arrayBuffer()`, `text()` nem `FileReader`). Use
  `XMLHttpRequest` para ter o progresso do envio e o cancelamento
  (`abort`); `node`, `storage`, `filename`, `kind`, `checksum`,
  `checksum_algorithm` e `overwrite` vão na consulta. Um teste confere que
  o corpo enviado é o `File` e que nada o lê inteiro.
- **Plano sem mandar o arquivo**: o navegador não deixa declarar o tamanho
  sem enviar o corpo. Acrescente à rota de envio o parâmetro `size` (em
  bytes), aceito só com `dry_run`: com ele o plano sai sem corpo. Essa é a
  única mudança permitida em `shared/` neste lote, em
  `shared/service/api/routes/proxmox.ts` e `openapi.ts`, com um caso novo em
  `shared/tests/proxmox-files-api.test.ts`.
- **Não fechar no meio**: durante o envio, fechar a aba pede confirmação
  (`beforeunload`), o diálogo não fecha por Esc nem por clique fora, e
  Cancelar interrompe.
- **Conteúdo de arquivo de cloud-init é segredo possível**: ler vai por
  `GET /snippets/content` e gravar por `PUT /snippets/content`, nunca pela
  rota de operações. O conteúdo lido vem mascarado e a tela diz isso; não
  há "mostrar tudo". O conteúdo digitado não vai para `localStorage`, para a
  URL nem para o estado que sobrevive ao fechamento do diálogo. Numa
  conexão por token a leitura responde 409 com o caminho no nó: mostre o
  caminho, em fonte mono, com copiar, e desligue Editar e Novo com o motivo
  (remover continua valendo).
- **Não sobrescrever nem apagar o que está em uso**: arquivo que já existe
  vem como plano recusado; a tela mostra as máquinas que o usam e o toggle
  que reenvia com `overwrite`. Remover um arquivo em uso mostra as máquinas
  e o toggle que envia `force`. Remover imagem de disco segue a confirmação
  que as outras imagens já usam.
- **Arquivos próprios substituem os gerados**: no cloud-init da máquina, ao
  escolher um arquivo para a parte `user`, avise que ele substitui o
  usuário, a senha e as chaves gerados.

## Leia antes

1. `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md`: AC-018 a
   AC-020, FR-007, NFR-001 a NFR-003, a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD) e a seção 17, com a
   DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada leitura,
   as rotas, as opções de cada operação, as recusas por tipo de conexão, e
   a seção "Para os próximos lotes" do lote 2 (o `filename` de um `.img` de
   disco, `kind: disk` na lista de imagens, `image-targets` para saber se
   algum armazenamento aceita snippets, `cloudInit.customFiles`).
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`, barra de progresso).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a seção de imagens e o diálogo de download que já
   existem; o cloud-init no detalhe da máquina, da spec 0097; a seção
   Cluster da spec 0103 — `Cluster*.tsx`, `cluster-messages.ts` — como
   modelo de seção com DataGrid, detalhe, criar, editar, apagar, plano
   recusado e comando com copiar; `usePlannedForm.ts`, `Meta.tsx`) e os
   testes `setupvibe/web/tests/modules/proxmox-cluster.test.tsx` e os de
   imagens e de cloud-init.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`,
   `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`,
   `web/tests/redesign-routes.json` (guarda o hash de `lib/api.ts`,
   `lib/types.ts` e `lib/operations.ts`: atualize quando mudar esses
   arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0103, em
   `setupvibe/specs/completed/0103-proxmox-cluster/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-files.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Casos obrigatórios: o envio manda o `File`
   como corpo para a rota de envio, com progresso e Cancelar; o plano do
   envio usa `size` e não manda corpo; gravar um arquivo de cloud-init vai
   para `PUT /snippets/content` e nada dele aparece numa chamada à rota de
   operações; a conexão por token mostra o caminho e desliga Editar; o
   arquivo que já existe só é reenviado com `overwrite` depois do toggle.
   Espere botões e dados com `findBy...`; antes de clicar num botão que
   nasce desligado, espere ele ficar ligado. Dentro de `waitFor`, compare
   valores booleanos, não elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele. Dê limite de 30000 ms aos casos que percorrem um fluxo
   inteiro. Anote o RED no relatório antes do código.
2. T029: na seção de imagens, as imagens de disco na lista (com o tipo e o
   formato), o botão Enviar na barra da seção e a ação Criar modelo na
   linha de uma imagem de disco. E `SnippetSection.tsx`: a seção Arquivos
   de cloud-init, depois da de imagens, com `DataGrid` em largura total e a
   coluna ID (o nome do arquivo), o armazenamento, o nó, o tamanho e as
   máquinas que usam; a linha inteira é link por mouse e teclado e abre o
   painel de detalhe na mesma tela, com o conteúdo mascarado em fonte mono
   (ou o caminho no nó, por token), as máquinas que usam, Editar e Remover.
   Estados: carregando, vazio, nenhum armazenamento que aceite snippets
   (com a dica de ligar o conteúdo num armazenamento de pasta), erro de
   leitura com tentar de novo, e permissão negada com a dica do privilégio
   (`Datastore.Allocate` no armazenamento, sem o qual a lista vem vazia).
3. T030: `ImageUploadDialog.tsx` (arquivo por escolha ou arrastar, o tipo
   pela extensão, nó e armazenamento só entre os que aceitam o tipo, com o
   espaço livre, nome no destino, soma de verificação opcional; plano;
   progresso com bytes enviados de total e porcentagem; cancelar;
   resultado), `ImageTemplateDialog.tsx` (imagem, id, nome, armazenamento
   dos discos, memória, núcleos, ponte, tamanho do disco; o plano mostra os
   passos; o resultado mostra cada passo e, se parou no meio, o que ficou
   feito e o command que termina) e `SnippetDialog.tsx` (novo: nome,
   armazenamento, nó e conteúdo em campo de texto em fonte mono, ou um
   arquivo do computador de até 1 MiB; editar: o conteúdo, com o botão de
   atualizar ligado só quando mudou). No cloud-init da máquina, uma lista
   por parte (user, network, meta, vendor) com "nenhum" e os arquivos que
   existem; a operação leva só o que mudou. Erro de campo ligado por
   `aria-describedby`.
4. T031: `SnippetRemoveDialog.tsx` (arquivo de cloud-init; a imagem de
   disco usa o diálogo de remoção de imagens que já existe, ampliado), a
   leitura e os envios em `web/src/lib/api.ts`, os tipos em
   `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/files-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.fl.`) e a ligação em `ProxmoxPage.tsx`.
   Divida em mais arquivos do módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, duas imagens de disco
   (`noble-server-cloudimg-amd64.qcow2` e `debian-13-genericcloud.qcow2`) no
   `local`, um modelo criado a partir de uma delas, três arquivos de
   cloud-init (`base-user.yaml` usado por duas máquinas, `rede.yaml` e um
   sem uso) e uma máquina com `cicustom`; as respostas e os planos em
   `web/dev/preview.ts`, com um envio que avança o progresso; e uma story
   por componente novo, com as variantes que os testes de cobertura exigem
   (`SnippetSection`: lista, detalhe, por token, vazio, erro;
   `ImageUploadDialog`: escolher, plano, enviando, já existe;
   `ImageTemplateDialog`: formulário, plano, parou no meio;
   `SnippetDialog`: novo, editar; `SnippetRemoveDialog`: plano, em uso).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web fora de alguns prefixos. Use o prefixo
`pve.fl.` e não escreva essas palavras: diga "valores sensíveis" ou
"credenciais" ao falar da máscara. Não toque nesse teste.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores, em conteúdo de
  arquivo e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível começando pelo texto visível.
- Erro de campo e motivo de controle desligado ligados por
  `aria-describedby`.
- A barra de progresso tem `role="progressbar"`, nome e valor acessíveis.
- O campo de arquivo funciona por teclado, e a área de arrastar tem um
  botão equivalente.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px a tabela vira lista de cartões, sem rolagem horizontal da
  página.

Estados obrigatórios: carregando, vazio, erro de leitura, permissão negada,
nenhum armazenamento que aceite o tipo, sem espaço, extensão recusada,
arquivo que já existe, arquivo em uso, conteúdo só pela conexão local, nada
mudou, erro de campo, plano, plano recusado, enviando com progresso,
cancelado, modelo que parou no meio, erro do Proxmox e resultado.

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
- `setupvibe/web/tests/modules/proxmox-files.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Em `shared/`, só o parâmetro `size` da rota de envio (`shared/service/api/routes/proxmox.ts`, `openapi.ts` e um caso em `shared/tests/proxmox-files-api.test.ts`). Não toque no resto de `shared/`, em docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-files.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv104-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0104 (Proxmox arquivos na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-3.md'
```
