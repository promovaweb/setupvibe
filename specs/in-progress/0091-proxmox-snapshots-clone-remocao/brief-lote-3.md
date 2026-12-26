# Brief do lote 3 da spec 0091: web, mockup e Storybook

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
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
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo ou pela
  pasta `web/tests/modules`.
- O `bun run validate` e o `bun run screenshots` ficam com o orquestrador.
  Você pode rodar `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  servidor para ver a tela, guarde o PID e encerre só ele. Não use as
  portas 4460, 4321 nem 49760.
- Código, nomes e comentários em inglês; textos da interface pelo i18n da
  web, em pt-BR e inglês.

## O pedido

A spec 0091 acrescenta snapshots, clone e remoção ao Proxmox. Os lotes 1 e
2 fizeram o núcleo, a CLI, a API e o MCP. Este lote faz a web. Leia os
relatórios dos lotes 1 e 2 na pasta da spec para ver os formatos exatos das
respostas.

## Contratos que a web precisa seguir

- Leitura: `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots`.
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox snapshot create`, `proxmox snapshot rollback`,
  `proxmox snapshot remove`, `proxmox guest clone` e `proxmox guest remove`,
  no mesmo fluxo de plano e execução das ações de energia.
- No rollback e nas duas remoções, envie `confirm` (o nome do snapshot ou o
  vmid) nas opções do plano e da execução; se for só na execução, a API
  responde `plan_mismatch`.
- O estado da tarefa vem em `exitStatus`.

## Leia antes

1. `setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/spec.md`:
   AC-021, AC-022, AC-023, FR-009, NFR-001 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`GuestDetailPage.tsx`, `GuestActionDialog.tsx`, `ConnectionCard.tsx`,
   `GuestList.tsx`, `Meta.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`, `mockup/routes.json`,
   `resources/js/pages/proxmox-guest.tsx`, `resources/js/lib/mockup-shell.tsx`
   e os testes `web/tests/mockup-coverage.test.ts`,
   `web/tests/storybook-coverage.test.ts` e `web/tests/storybook-render.test.tsx`.

## Tarefas deste lote

T021 a T023 e T034 a T038 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-lifecycle.test.tsx`,
   com `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos três casos por
   AC. Espere botões e dados com `findBy...`.
2. T034: `SnapshotList.tsx`, a tabela de snapshots em largura total com o
   DataGrid do projeto e a coluna ID (o nome do snapshot), descrição, data
   e memória, mais o estado vazio com o botão Criar snapshot. Em 390 px
   vira lista de cartões, sem rolagem horizontal.
3. T035: `SnapshotForm.tsx` (nome, descrição e, só em VM ligada, guardar a
   memória) e `CloneDialog.tsx` (nome, ID preenchido com o próximo livre
   vindo do plano, tipo completo ou ligado com o ligado marcado em
   template e indisponível fora dele, nó e armazenamento), com validação no
   cliente igual à da CLI.
4. T036: `SnapshotActionDialog.tsx`, a ação Voltar a este snapshot: mostra
   a perda vinda do campo `warning` do plano e só libera o botão quando o
   nome digitado confere.
5. T037: `GuestRemoveDialog.tsx`, usado para apagar snapshot (nome digitado)
   e para remover o guest (ID digitado). Com o guest ligado, o botão Remover
   do detalhe fica desabilitado com o motivo visível.
6. T038: ligar tudo em `GuestDetailPage.tsx`: a seção Snapshots abaixo dos
   discos e das redes, a linha do snapshot como link por mouse e teclado
   para o painel de detalhe dele na mesma tela, e as ações Clonar e Remover
   junto das de energia. Depois de remover, voltar para `/proxmox`; depois
   de clonar, oferecer o link do guest novo.
7. Mockup e Storybook: dados em `mockup/data/proxmox.ts`, a resposta da
   rota nova em `resources/js/lib/mockup-shell.tsx`, a resposta em
   `web/dev/preview.ts` e uma story por componente novo, com as variantes
   que os testes de cobertura exigem.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.

Estados obrigatórios: carregando, sem snapshot, erro do servidor, guest
ligado (Remover desabilitado), tarefa em andamento e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só a resposta da rota nova)
- `setupvibe/web/tests/modules/proxmox-lifecycle.test.tsx` (novo),
  `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API, pare e
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-lifecycle.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.tsx < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes seguidas e registre que não houve falha
intermitente.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, em todos os estados listados, pelo Storybook, pelo mockup ou pelo
preview (`bun run web/dev/preview.ts --port <porta livre> --state ready`).
Registre no relatório o método, os estados percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 3 da 0091 (Proxmox snapshots, clone e remoção na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-3.md'
```

## Avisos do lote 2

- Planeje já com a opção `confirm` preenchida com o texto digitado: a API
  recusa com 400 `invalid_argument` a execução sem ela e com `plan_mismatch`
  a execução com opções diferentes das do plano.
- A descrição do snapshot aceita uma linha só: use campo de texto simples.
- Sem sessão a API responde 401 `session_required`.
