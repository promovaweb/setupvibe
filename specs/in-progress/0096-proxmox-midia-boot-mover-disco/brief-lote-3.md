# Brief do lote 3 da spec 0096: web, mockup e Storybook da mídia, da ordem de boot, de mover disco e de rodar agendamento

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0095 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A spec 0096 acrescenta ao Proxmox a mídia do leitor de CD, a ordem de boot,
a mudança de armazenamento de um disco e a execução imediata de um
agendamento. Os lotes 1 e 2 fizeram o núcleo, a CLI, a API e o MCP. Este
lote faz a web. Leia `relatorio-lote-1.md` e `relatorio-lote-2.md` na pasta
da spec para ver os formatos exatos das respostas e os nomes das opções.

## Contratos que a web precisa seguir

- Leituras: o detalhe do guest traz `bootOrder` (lista; `null` em
  contêiner) e `bootDevices` (`id`, `kind` entre `disk`, `cdrom`, `net`,
  `usb` e `pci`, e `label`), além de `disks` (com `cdrom` e a mídia em
  `source`), `unusedDisks` e `bootDisk`. As ISOs do nó vêm de
  `GET /api/v1/proxmox/:connection/images` e os armazenamentos da leitura
  de armazenamento que a página já usa. Os tipos de `web/src/lib/types.ts`
  ainda não têm `bootOrder` nem `bootDevices`.
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox guest media` (`--iso` ou `--eject`, `--drive`),
  `proxmox guest boot` (`--order a,b,c`), `proxmox guest disk move`
  (`--disk`, `--storage`, `--delete-source`, `--format`) e
  `proxmox backup job run` (`--node`), no mesmo fluxo de plano e execução
  das specs 0091 a 0095.
- O plano de `backup job run` vem em `plan.runs`, um item por nó (nó e
  máquinas), com as opções em `plan.options`. O resultado vem em
  `result.data.runs`, uma linha por nó com `node`, `vmids`, `upid`, `ok` e
  a mensagem, também quando a operação termina com falha.
- Plano recusado pelo command chega como 201 com `status: "failed"`,
  `plan: null` e o erro em `result.error`: mostre a causa no diálogo e
  mantenha o formulário.
- Contêiner ligado não move volume: o command recusa. Mostre Mover
  desligado no contêiner ligado, com o motivo.
- Nenhuma dessas ações pede texto digitado.

Se faltar um campo na API ou o contrato divergir do que está aqui, siga o
código dos lotes 1 e 2 e anote no relatório.

## Leia antes

1. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md`:
   AC-019 a AC-022, FR-007, NFR-001, NFR-002 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`GuestDetailPage.tsx`, `GuestDiskDialog.tsx`, `GuestNicDialog.tsx`,
   `ImageDownloadDialog.tsx`, `JobSection.tsx`, `JobList.tsx`,
   `JobRemoveDialog.tsx`, `useNodeRead.ts`, `RadioCards.tsx`, `Meta.tsx`,
   `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-hardware.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/pages/proxmox-guest.tsx`,
   `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`,
   `web/tests/redesign-routes.json` (guarda o hash de `lib/api.ts` e de
   `lib/types.ts`: atualize quando mudar esses arquivos) e os testes
   `web/tests/mockup-coverage.test.ts`, `storybook-coverage.test.ts` e
   `storybook-render.test.tsx`.
6. O relatório do lote 3 da spec 0095, em
   `setupvibe/specs/completed/0095-proxmox-imagens-discos-placas/relatorio-lote-3.md`.

## Tarefas deste lote

T019 a T022 e T032 a T034 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-media.test.tsx`, com
   `// SPECSFY: AC-019`, `AC-020`, `AC-021` e `AC-022`, pelo menos três
   casos por AC, um marcador por caso. Espere botões e dados com
   `findBy...` (as páginas do Proxmox carregam sob demanda). Dentro de
   `waitFor`, compare valores booleanos, não elementos. Anote o RED no
   relatório antes do código.
2. T032:
   - `GuestMediaDialog.tsx`: abre pelo botão Trocar mídia na linha do
     leitor de CD (e, na VM sem leitor, por um botão Inserir mídia no
     cabeçalho dos discos). Mostra a mídia atual e a escolha: Sem mídia ou
     uma ISO do nó, em lista que rola. O botão de enviar libera só quando a
     escolha difere da atual. Sem ISO no nó: estado vazio com o caminho
     para Baixar imagem, e ejetar continua possível. Erro de leitura com
     tentar de novo.
   - `GuestBootDialog.tsx`: abre por Ordem de boot no cabeçalho dos discos,
     só em VM. Lista vertical dos dispositivos de `bootDevices`: os que
     estão na ordem primeiro, na ordem atual, depois os outros. Cada linha
     tem o toggle de entrar na ordem, o tipo, o rótulo e os botões Subir e
     Descer, com nome acessível que cita o dispositivo, operáveis por
     teclado, e o foco acompanha a linha movida. O botão de enviar libera
     quando a ordem difere da atual. Sem nenhum disco na ordem, um aviso.
     Com a VM ligada, o aviso de que vale no próximo início.
3. T033:
   - Modo Mover em `GuestDiskDialog.tsx`: o armazenamento de destino (os
     do nó que aceitam `images` na VM ou `rootdir` no contêiner, sem o
     atual), o toggle "Apagar o volume antigo" e, em VM, o formato
     (Manter, raw, qcow2, vmdk). Sem outro armazenamento: explica e não
     deixa seguir. Sem o toggle, diz que o volume antigo fica guardado como
     disco sem uso.
   - `JobRunDialog.tsx`: abre por Rodar agora em cada agendamento. Pede o
     plano ao abrir e mostra, por nó, as máquinas que entram, o
     armazenamento e as opções; o aviso quando o agendamento está
     desligado. Depois de confirmar, o progresso e o resultado por nó, com
     a mensagem do nó que falhou.
4. T034: ligação em `GuestDetailPage.tsx` (Trocar mídia, Ordem de boot e
   Mover em cada disco que pode ser movido: não no leitor de CD nem no
   disco sem uso) e em `JobList.tsx` (Rodar agora). A lista de discos
   marca o disco de boot e o detalhe mostra a ordem de boot num resumo
   curto. Depois do resultado, o detalhe é relido. Tipos em
   `web/src/lib/types.ts` e textos em `web/src/i18n/web-messages.ts`
   (português e inglês).
5. Mockup e Storybook: `bootOrder` e `bootDevices` em
   `mockup/data/proxmox.ts`, os planos novos em `web/dev/preview.ts` e uma
   story por componente novo, com as variantes que os testes de cobertura
   exigem (`GuestMediaDialog`: com ISOs, sem ISO e erro; `GuestBootDialog`:
   ordem definida, sem ordem e VM ligada; `GuestDiskDialog`: mover em VM,
   mover em contêiner e sem outro armazenamento; `JobRunDialog`: plano,
   resultado e falha parcial).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos precisam ficar
atrás dessas páginas. Texto com `http://` ou `https://` seguido de ponto
reprova o teste do build: não escreva endereço em texto de interface.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível igual ao texto visível.
- As ações de cada disco ficam abaixo dos dados, como o lote 3 da 0095
  deixou.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.

Estados obrigatórios: carregando ISOs e armazenamentos, sem ISO, sem outro
armazenamento, erro de leitura, nada mudou, plano, plano recusado, tarefa
em andamento, tarefa com falha, falha parcial do agendamento e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`
  `setupvibe/resources/js/pages/proxmox-guest.tsx` e
  `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-media.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-media.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv96-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0096 (Proxmox mídia, boot, mover disco e rodar agendamento na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-3.md'
```
