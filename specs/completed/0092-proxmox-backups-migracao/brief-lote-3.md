# Brief do lote 3 da spec 0092: web, mockup e Storybook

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
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.

## O pedido

A spec 0092 acrescenta backups, restauração e migração ao Proxmox. Os lotes
1 e 2 fizeram o núcleo, a CLI, a API e o MCP. Este lote faz a web. Leia os
relatórios dos lotes 1 e 2 na pasta da spec para ver os formatos exatos das
respostas.

## Contratos que a web precisa seguir

- Leitura: `GET /api/v1/proxmox/:connection/backups`, com `vmid` e
  `storage` opcionais na query string.
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox backup create`, `proxmox backup remove`,
  `proxmox backup restore` e `proxmox guest migrate`, no mesmo fluxo de
  plano e execução das ações da spec 0091.
- Em `proxmox backup remove`, envie `confirm` igual ao volume; em
  `proxmox backup restore` com `force`, `confirm` igual ao vmid de destino.
  A opção vai no plano e na execução: só na execução a API responde
  `plan_mismatch`, e sem ela responde 400 `invalid_argument`.
- O estado da tarefa vem em `exitStatus`; a perda vem no campo `warning` do
  plano; o plano da restauração traz o ID de destino e `unique`; o da
  migração traz origem, destino, modo e `needsLocalDisks`.
- Notas do backup em uma linha só: use campo de texto simples.
- Sem sessão a API responde 401 `session_required`.

## Leia antes

1. `setupvibe/specs/in-progress/0092-proxmox-backups-migracao/spec.md`:
   AC-021, AC-022, AC-023, FR-008, NFR-001 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia, com o que a spec 0091 fez e que é o modelo:
   `setupvibe/web/src/modules/proxmox/` (`ProxmoxPage.tsx`,
   `GuestDetailPage.tsx`, `SnapshotSection.tsx`, `SnapshotList.tsx`,
   `SnapshotForm.tsx`, `CloneDialog.tsx`, `SnapshotActionDialog.tsx`,
   `GuestRemoveDialog.tsx`, `Meta.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-lifecycle.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`, `mockup/routes.json`,
   `resources/js/pages/`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` e os testes
   `web/tests/mockup-coverage.test.ts`, `web/tests/storybook-coverage.test.ts`
   e `web/tests/storybook-render.test.tsx`.

## Tarefas deste lote

T021 a T023 e T034 a T038 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-backups.test.tsx`,
   com `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos três casos por
   AC. Espere botões e dados com `findBy...`. Dentro de `waitFor`, compare
   valores booleanos, não elementos: `expect(elemento).toBeNull()` imprime a
   árvore inteira a cada tentativa e estoura o tempo.
2. T034: `BackupList.tsx`, a tabela de backups em largura total com o
   DataGrid do projeto e a coluna ID (o volume), guest, data, tamanho,
   armazenamento e proteção, mais o estado vazio com o botão Fazer backup.
   Em 390 px vira lista de cartões, sem rolagem horizontal. O volume é
   longo: quebre a linha sem estourar a largura.
3. T035: `BackupForm.tsx` (armazenamento entre os que aceitam backup, modo,
   compressão, notas e proteção), com validação no cliente igual à da CLI.
   No modo `stop` o formulário avisa que o guest fica desligado durante a
   cópia; em armazenamento `pbs` a compressão some, com o motivo.
4. T036: `BackupRestoreDialog.tsx`: ID de destino preenchido com o próximo
   livre vindo do plano, armazenamento de destino (obrigatório na tela
   quando o backup é de contêiner) e a opção Substituir o guest existente,
   que mostra a perda do `warning` e só libera o botão quando o ID digitado
   confere. Depois de restaurar num ID novo, oferece o link do guest novo.
5. T037: `BackupRemoveDialog.tsx`: apagar backup com o volume digitado; em
   backup protegido o botão Apagar fica desabilitado com o motivo visível.
6. T038: uma `BackupSection.tsx` com leitura própria, usada em
   `ProxmoxPage.tsx` (todos os backups de cada conexão, abaixo do
   armazenamento) e em `GuestDetailPage.tsx` (só os do guest, abaixo dos
   snapshots, com Fazer backup no cabeçalho). A linha do backup é link por
   mouse e teclado para o painel de detalhe dele na mesma tela. E
   `MigrateDialog.tsx`, junto de Clonar e Remover no detalhe: nós de
   destino online, copiar os discos locais quando o plano pedir e
   armazenamento de destino; com um nó só, o botão Migrar fica
   desabilitado com o motivo.
7. Mockup e Storybook: dados em `mockup/data/proxmox.ts`, a resposta da
   rota nova em `resources/js/lib/mockup-shell.tsx` e em
   `web/dev/preview.ts`, o registro em `web/tests/redesign-routes.json` e
   uma story por componente novo, com as variantes que os testes de
   cobertura exigem.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa e em números; data fora da mono.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.

Estados obrigatórios: carregando, sem backup, erro do servidor, backup
protegido, servidor sem cluster, tarefa em andamento e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`,
  `proxmox-guest.tsx` e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só a resposta da rota nova)
- `setupvibe/web/tests/modules/proxmox-backups.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API, pare e
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-backups.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test web/tests < /dev/null)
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
`setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 3 da 0092 (Proxmox backups, restauração e migração na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-3.md'
```
