# Brief do lote 3 da spec 0100: web dos armazenamentos do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0099 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 e 2 da spec 0100 entregaram os armazenamentos do Proxmox na CLI,
na API e no MCP. Este lote põe a tabela das definições, o detalhe, criar,
editar e remover na seção Armazenamento da página do Proxmox da web, com
mockup e Storybook. TUI e manuais ficam para os lotes seguintes.

## A regra do segredo e das proteções (leia duas vezes)

- A senha de um armazenamento CIFS ou Proxmox Backup Server nunca vai pela
  rota de operações. Criar **com ou sem senha** usa
  `POST /api/v1/proxmox/:connection/storages` (primeiro com `dry_run`, que
  devolve o plano; a pessoa confirma; depois a criação). Trocar a senha usa
  `PUT /api/v1/proxmox/:connection/storages/:storage/secret`. Editar os
  outros campos e remover usam a rota de operações
  (`proxmox storage set` e `remove`), como as outras ações do Proxmox.
- O campo da senha é `type="password"`, com rótulo, `autocomplete="new-password"`,
  nunca preenchido com valor atual, e é limpo depois do envio, com sucesso
  ou com erro. A senha não entra em estado global, em URL, em
  `localStorage`, em registro do console nem no "command equivalente": o
  command mostrado usa `--password-stdin`, sem valor.
- O detalhe diz só "senha definida" ou "sem senha" (`hasPassword`) e, no
  Proxmox Backup Server, se há chave de criptografia (`hasEncryptionKey`).
- Remover: desligado no armazenamento do sistema (`system`) e nos de tipo
  `other`, com o motivo ligado por `aria-describedby`. O plano diz que só a
  definição sai e que os dados ficam. A recusa por discos de máquinas vem
  do plano e é mostrada com as máquinas.
- Desligar um armazenamento com máquinas ligadas pede o toggle "Sei que as
  máquinas ligadas perdem o disco", que envia `force`.
- Conexão local: criar com senha é recusado pelo serviço; a tela mostra o
  motivo que vem na resposta.

## Leia antes

1. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md`:
   AC-018 a AC-020, FR-005, NFR-001 a NFR-003 e a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD).
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato da leitura
   (`name`, `type`, `rawType`, `content`, `nodes`, `shared`, `enabled`,
   `editable`, `system`, `hasPassword`, `hasEncryptionKey`, `fields`,
   `usage`, `usedBy`, `offlineNodes`), os campos de cada tipo, os fixos
   depois de criado, o corpo do `POST` (nomes da leitura, `enabled`,
   `dry_run`, `password`), as respostas (200 com o plano, 201 na criação,
   409 `conflict`, 422 `invalid_field` com `details.field`) e as opções de
   cada operação.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`, com a parte de armazenamento que já existe; a seção
   Rede da spec 0099 — `NetworkSection.tsx`, `NetworkList.tsx`,
   `NetworkDialog.tsx`, `NetworkRemoveDialog.tsx`, `NetworkOperation.tsx`,
   `network.ts`, `network-messages.ts` — como modelo de seção com DataGrid,
   detalhe, criar, editar e apagar; `ConnectionForm.tsx` como modelo de
   formulário com segredo e rota própria; `usePlannedForm.ts`,
   `RadioCards.tsx`, `Meta.tsx`) e o teste
   `setupvibe/web/tests/modules/proxmox-network.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando mudar
   esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0099, em
   `setupvibe/specs/completed/0099-proxmox-redes-do-no/relatorio-lote-3.md`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-storage.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso confere que a criação com senha chama
   a rota própria, que nenhuma chamada à rota de operações leva a senha e
   que o campo fica vazio depois do envio. Espere botões e dados com
   `findBy...`. Dentro de `waitFor`, compare valores booleanos, não
   elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele. Anote o RED no relatório antes do código.
2. T029, `StorageSection.tsx`: na seção Armazenamento que já existe (o uso
   por nó fica), a tabela das definições.
   - Um `DataGrid` em largura total com a coluna ID (o nome), o tipo (com o
     nome legível: Pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin,
     ZFS, ou o tipo original em "somente leitura"), os conteúdos, os nós
     (todos ou a lista), o estado (ligado ou desligado, e inativo em algum
     nó, com símbolo, cor e palavra) e o uso somado, com medidor. Marcas:
     "sistema", "compartilhado" e "somente leitura".
   - A linha inteira é link por mouse e teclado e abre o painel de detalhe
     na mesma tela: os campos do tipo, a linha da senha, o uso por nó em
     medidores, quem usa (`usedBy`: discos de máquinas com as máquinas,
     imagens, backups e agendamentos) e as ações Editar e Remover que valem.
   - O botão Novo armazenamento no cabeçalho da seção.
   - Estados: carregando, vazio, erro de leitura com tentar de novo,
     permissão negada com a dica do papel (`Datastore.Audit` para ler,
     `Datastore.Allocate` para mudar; confira no relatório do lote 1) e nó
     offline.
3. T030, `StorageDialog.tsx`: criar e editar.
   - Criar: tipo em cartões (os sete), nome, e só os campos do tipo
     escolhido (seção 10 da spec), com a senha nos dois tipos que a têm.
     Conteúdos em caixas de seleção, limitados aos que o tipo aceita, com o
     padrão do tipo marcado. Nós: "Todos" ou seleção múltipla. Ligado ou
     desligado. Nos tipos LVM, LVM thin e ZFS, um aviso de que o grupo de
     volumes ou o pool precisa existir no nó.
   - Editar: os campos que o tipo permite mudar, com os valores atuais; os
     fixos aparecem só para leitura. A operação leva só o que mudou; campo
     esvaziado vai como valor vazio. O campo "Nova senha" fica vazio e, se
     preenchido, a troca vai pela rota de segredo. O botão de enviar libera
     quando algo mudou e não há erro.
   - Erro de campo ligado ao campo por `aria-describedby`, inclusive o que
     vem do 422 (`details.field`). O plano mostra o que vai ser criado, ou o
     atual e o novo, sem a senha.
4. T031: `StorageRemoveDialog.tsx`, com as regras de cima; a leitura e os
   envios em `web/src/lib/api.ts`; os tipos em `web/src/lib/types.ts`; os
   textos em `web/src/modules/proxmox/storage-messages.ts` (registrados com
   `addWebMessages`, em português e inglês); e a ligação em
   `ProxmoxPage.tsx`.
5. Mockup e Storybook: os armazenamentos em `mockup/data/proxmox.ts`
   (`local` do sistema, `local-lvm` com discos de máquinas, um NFS de
   backup usado por um agendamento, um Proxmox Backup Server com senha, um
   desligado, um de tipo `other`, um inativo num nó), as respostas e os
   planos em `web/dev/preview.ts` e uma story por componente novo, com as
   variantes que os testes de cobertura exigem (`StorageSection`: com
   dados, vazio, erro; `StorageDialog`: criar NFS, criar Proxmox Backup
   Server, editar; `StorageRemoveDialog`: plano, recusado por discos).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web, menos nas chaves que começam por `pve.sg.`
(o orquestrador já liberou esse prefixo). Todo texto deste lote que fala de
senha usa chave `pve.sg.*`; os demais textos do lote podem usar o mesmo
prefixo.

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
nó offline, armazenamento desligado, inativo num nó, nada mudou, erro de
campo, plano, plano recusado, enviando, erro do Proxmox e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-storage.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-storage.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv100-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0100 (Proxmox armazenamentos na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-3.md'
```
