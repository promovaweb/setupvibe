# Relatório do lote 3 da spec 0091

Data: 25/12/2026. Escopo: T021 a T023 e T034 a T038. Snapshots, clone e
remoção estão prontos na web, com mockup, preview e Storybook. Os testes
pedidos no brief e o `typecheck` passam. Nada foi testado contra um Proxmox
real nem contra a API do lote 2 em execução: tudo usa respostas simuladas.

## Arquivos

Criados:

- `web/src/modules/proxmox/SnapshotSection.tsx`: a seção do detalhe, com
  leitura própria. O brief não a citava; ela evita que uma falha dos snapshots
  derrube o resto da página.
- `web/src/modules/proxmox/SnapshotList.tsx`: lista, cartões e detalhe.
- `web/src/modules/proxmox/SnapshotForm.tsx`
- `web/src/modules/proxmox/CloneDialog.tsx`
- `web/src/modules/proxmox/SnapshotActionDialog.tsx`
- `web/src/modules/proxmox/GuestRemoveDialog.tsx`
- `web/src/components/proxmox/`: uma story por componente acima.
- `web/tests/modules/proxmox-lifecycle.test.tsx`: 17 casos (7 do AC-021, 6 do
  AC-022 e 4 do AC-023).

Alterados:

- `web/src/modules/proxmox/GuestDetailPage.tsx`: Clonar, Remover, aviso do
  clone criado e a seção Snapshots. O painel "Energia" passou a se chamar
  "Ações".
- `web/src/modules/proxmox/model.ts`: validações da CLI, pedidos e leitura do
  resultado. `GuestActionDialog.tsx` usa agora a mesma função de resultado.
- `web/src/modules/proxmox/GuestList.tsx`: só exporta `usePhone`.
- `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts`
- `mockup/data/proxmox.ts`, `resources/js/pages/proxmox-guest.tsx`,
  `resources/js/lib/mockup-shell.tsx`
- `web/dev/preview.ts`: resposta da rota de snapshots.
- `web/src/components/proxmox/GuestDetailPage.stories.tsx`: snapshots e a
  variante `Template`.
- `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`
- `INTERFACE.md`: seis linhas de componentes e a tela do detalhe.

## RED observado

Antes do código, os 17 casos falharam (0 pass, 17 fail). O motivo foi a
ausência da interface: tabela "Snapshots de web", região "Snapshots" e botões
"Clonar", "Remover", "Voltar a este snapshot" e "Apagar snapshot" não
encontrados.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-lifecycle.test.tsx`, 5 vezes | 17 pass, 0 fail em todas, de 7,4 s a 9,7 s |
| `bun test web/tests/modules` | 127 pass, 0 fail |
| `mockup-coverage`, `storybook-coverage` e `storybook-render` | 73 pass, 0 fail |
| `bun test web/tests/mockup-render.test.tsx` | 66 pass, 0 fail |
| testes de `web/tests/*.test.tsx` que usam o harness (29 arquivos) | 291 pass, 0 fail, depois do ajuste abaixo |
| `bun run typecheck` | sem erros |

Durante a implementação, um caso passou de 5 s e falhou. A causa era o teste:
`expect(elemento).toBeNull()` dentro de `waitFor` imprimia a árvore do React a
cada tentativa. A comparação agora é booleana.

## Testes antigos ajustados

- `web/tests/redesign-routes.json`: registro das rotas e dos hashes de
  `api.ts` e `types.ts`. Com a rota nova, quebraram o AC-024 e o AC-025 de
  `redesign.test.tsx` e o AC-032 de `refine.test.tsx`. Acrescentei a rota, os
  hashes e a nota, como a spec 0090 fez.
- `web/tests/harness.tsx`: a execução aceita qualquer plano já emitido, e não
  só o último, porque voltar a um snapshot lê dois planos. A checagem ficou um
  pouco mais frouxa para todos os testes que usam o harness.

## Revisão visual

Método: Playwright com Chromium, em 1440, 1024 e 390 px, no tema escuro e em
português. Usei o Storybook (19 estados) e o preview real, com a resposta do
detalhe do guest simulada no navegador. Medi estouro horizontal e erros de
console em todos os estados do Storybook: nenhum. Li parte das capturas, com
pelo menos uma largura da maioria dos estados.

Estados: ligado, desligado, modelo, detalhe do snapshot aberto, carregando,
sem snapshot, erro do servidor, conteúdo longo, formulário e erro no campo,
clone ligado e completo, falha na leitura do ID, confirmação, tarefa em
andamento, resultado, erro do plano e as duas remoções.

Ajustes feitos:

- com o detalhe aberto, a tabela mostra só ID e data, e o painel fica ao lado
  a partir de 1280 px (antes a tabela era cortada);
- data fora da fonte mono, que quebrava a hora no cartão de 390 px;
- texto do nó no clone encurtado para caber no campo;
- rádio próprio com os tokens; no toque ele esticava pela altura mínima global.

## Não conferido

- tema claro e interface em inglês, nas capturas;
- o mockup no navegador (só pelos testes de renderização);
- o aviso do clone criado em captura (coberto por teste);
- `bun run validate` e `bun run screenshots`, que ficam com o orquestrador.

## Para o orquestrador decidir

1. **Plano duplicado ao voltar.** O `OperationDialog` lê `plan.warnings`
   (lista), e a API manda `plan.warning` (texto). Como ele está fora da lista
   do lote, `SnapshotActionDialog` faz uma segunda leitura do plano para
   mostrar a perda. Se o `OperationDialog` passar a ler `plan.warning`, essa
   leitura sai. Nas remoções, a perda exibida é o texto traduzido da web, sem
   ler o `warning`.
2. **Foco depois do Esc.** Ao fechar um diálogo, o foco vai para o `body`, e
   não para o botão que o abriu. O diálogo de energia da spec 0090 faz o
   mesmo; a causa provável está em `web/src/components/ui/dialog.tsx`.
3. **Esc em 390 px.** Com o detalhe do snapshot aberto, um Esc no diálogo de
   apagar fecha também o detalhe. Nada é executado.
4. **Preview.** `web/dev/preview.ts` ainda não responde o detalhe do guest,
   então a tela não abre nele sem simular essa rota.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros) e a pasta
`web/tests` inteira: 560 passando e 1 falha, o caso AC-008 de
`web/tests/modules/doctor.test.tsx`, que estourou os 10 s. Repeti esse
arquivo nove vezes sozinho: falhou uma e passou oito. O lote não toca no
Doctor; a falha intermitente fica registrada, sem causa apurada.

Sobre os quatro pontos:

1. O `OperationDialog` fica como está. Se ele passar a ler `plan.warning`, o
   diálogo de voltar mostra a perda duas vezes. A segunda leitura do plano
   custa uma chamada sem escrita.
2. O foco que vai para o `body` ao fechar um diálogo é defeito de
   `web/src/components/ui/dialog.tsx`, anterior a esta spec e comum a todos
   os diálogos. Fica para uma spec própria de acessibilidade.
3. O Esc que fecha também o detalhe em 390 px fica com a mesma spec.
4. Acrescentei ao `web/dev/preview.ts` a resposta do detalhe do guest.
