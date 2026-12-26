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

