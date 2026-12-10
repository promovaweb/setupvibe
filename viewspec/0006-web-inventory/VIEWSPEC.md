---
schemaVersion: "1.0.0"
scope: view
id: "0006"
slug: web-inventory
title: Inventário
summary: Quem administra a máquina entende o catálogo da edição, lê a legenda dos status e instala, atualiza ou remove itens pela linha, em lote ou pela tela do item.
status: in_progress
kind: table
surface: webapp
framework: react
route: /inventory
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, InventoryIntro, StatusLegend, CategoryList, FilterBar, Segmented, SelectionBar, DataGrid, RowActions, StatusBadge, DetailPanel, Facts, MethodNote, OperationDialog, RemoveAction, RegionState, EmptyNote, Distribution, Switch, EmptyState]
relatedFiles:
  - web/src/modules/inventory/InventoryPage.tsx
  - web/src/modules/inventory/InventoryIntro.tsx
  - web/src/modules/inventory/StatusLegend.tsx
  - web/src/modules/inventory/CategoryList.tsx
  - web/src/modules/inventory/InventoryGrid.tsx
  - web/src/modules/inventory/RowActions.tsx
  - web/src/modules/inventory/SelectionBar.tsx
  - web/src/modules/inventory/ItemDetail.tsx
  - web/src/modules/inventory/MethodNote.tsx
  - web/src/modules/inventory/model.ts
  - web/tests/modules/inventory.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0034"
    path: specs/in-progress/0034-web-interface-tui-parity-modules/spec.md
  - system: specsfy
    id: "0042"
    path: specs/defined/0042-inventory-easier/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
  - system: specsfy
    id: "0046"
    path: specs/in-progress/0046-web-tabs-submenus/spec.md
  - system: specsfy
    id: "0074"
    path: specs/completed/0074-inventory-status-legend-popover/spec.md
source: specs 0034 e 0042 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa entende em segundos o que é o inventário da edição, o que cada status significa e qual ação tomar, e age sobre um item (pela linha, pelo detalhe lateral ou pela tela `/inventory/:id`) ou sobre vários marcados de uma vez sem depender de decorar atalhos.

## Conteúdo

- Explicação do cabeçalho (`sub.inventory`, `guide.system`, `guide.howTo`), legenda dos status (`legend.*`), explicação de cada método (`method.*`) e mensagens de vazio (`empty.*`): fonte única em `shared/tui/i18n.ts` via `messages.gen.json`.
- Categorias com `instalados/total` e os itens com id, nome, status, versão instalada, versão fixada, método, site e outra cópia: `GET /api/v1/inventory`.
- Instalar, atualizar e remover: `POST /api/v1/operations` com `install`, `update` e `remove`, sempre com plano e confirmação no `OperationDialog`.
- Filtros na URL: `?category=`, `?status=all|actionable|installed|problems`, `?item=`.

## Estrutura

1. Cabeçalho: `PageHeader` "Inventário" com o subtítulo explicativo (`sub.inventory`) e ações **O que cada status quer dizer** (`StatusLegendPopover`) e **Ler de novo**, seguido pela faixa de resumo com números e o chip do sistema (`InventoryIntro`).
2. Legenda em sobreposição (`StatusLegendPopover`, spec 0074): botão discreto com ícone de ajuda no `PageHeader` (`aria-expanded` e `aria-controls`, `ActionText` no celular) que abre a legenda em popover ancorado no desktop e painel lateral direito com `bg-scrim` no celular, sem deslocar a faixa de resumo nem as abas; fecha com `Escape`, clique fora, botão interno `X` ou novo clique no gatilho, devolvendo o foco ao gatilho; exibe `guide.howTo`, o mesmo `StatusBadge` da tabela e `legend.<status>` para instalado, desatualizado, falhou, disponível e outro gerenciador (mais gráfico, do sistema, do init e indisponível quando presentes).
3. Categorias: lista à esquerda (`240 px`) com nome, `instalados/total` e barra; abaixo de 60rem, um seletor acima da tabela.
4. Barra de filtros: botão "Marcar visíveis", grupo segmentado de status (com rolagem própria em telas estreitas) e a contagem dos itens visíveis.
5. Barra de seleção (`SelectionBar`), visível quando há itens marcados: contagem em `role="status"`, botões `Instalar (n)`, `Atualizar (n)` e `Remover (n)` com a contagem que cada ação atinge (e motivo ligado por `aria-describedby` quando desabilitado) e "Limpar seleção".
6. Tabela (`InventoryGrid`): marcador, ID, nome, status, versão instalada, versão fixada e coluna de ações (`RowActions`, fora do link da linha, com o botão neutro da ação principal permitida e o link "Ver detalhes" para `/inventory/:id`).
7. Detalhe lateral (`ItemDetail`): nome, descrição, status explicado, tabela de fatos com `MethodNote` e link "Abrir tela do item" para `/inventory/:id`, além das ações permitidas no rodapé.
8. Resumo acima da tabela (spec 0044): introdução com o sistema detectado ao lado de "Itens por status" (`Distribution` das mesmas contagens da legenda), em duas colunas a partir de 80rem.
9. Seleção por toggle (spec 0044): cada linha tem um `Switch` pequeno no lugar do checkbox e o cabeçalho tem o "selecionar todos", ligado só com todas as linhas marcadas, com o contador `n de m`. O contador aparece ao lado da chave com a tabela em 64rem ou mais; abaixo disso fica para o leitor de tela, e a barra de seleção mostra a contagem. Com a tabela abaixo de 56rem (janela de 1366 px), "Ver detalhes" vira ícone e as seis colunas cabem sem rolagem lateral.
10. Estado vazio (spec 0044): filtro sem resultado e edição sem inventário usam `EmptyState`, com ícone, motivo e a ação "Mostrar tudo".

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Sistema não suportado (`system` nulo e sem categorias): `EmptyNote` explicando que a edição não suporta o sistema desta máquina, sem tabela.
- Vazio por filtro ou categoria: `EmptyNote` com a frase do motivo (`empty.all`, `empty.actionable`, `empty.installed`, `empty.problems`) e botão "Mostrar todos".
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela com ações por linha, barra de lote quando há marcados e, com `?item=`, o painel de detalhe lateral.

## Responsivo

- Celular (390): a legenda começa fechada até a pessoa escolher; categorias e filtros de status viram dois seletores, um abaixo do outro, com "Marcar visíveis" e a contagem na linha seguinte; colunas secundárias (`wide`) somem, as células ficam mais estreitas e a tabela cabe sem rolar; "Ver detalhes" vira ícone com rótulo acessível; com ponteiro grosso, botões da linha e caixas de marcar têm 44 px; o detalhe abre como folha sobre a página; nenhuma rolagem horizontal da página (sweep da Hallmark, spec 0042).
- Tablet (820): mesma disposição do celular com todas as colunas visíveis e rótulos completos nos botões da linha.
- Desktop (1366, 1920 e 2560): legenda em 3 colunas; categorias presas ao topo (15rem, 18rem a partir de 120rem, com rolagem própria), tabela fluida com coluna de ações e detalhe lado a lado. Os botões da linha seguem a largura da coluna da tabela (container query): com o detalhe aberto abaixo de 96rem, as categorias viram seletor acima da tabela, a coluna Nome sai e "Ver detalhes" vira ícone.

## Movimento

- Entrada: orquestrada, uma vez por tela (`enter-rise`, spec 0044); `SelectionBar` entra com `row-in`.
- Rolagem: nenhuma.
- Hover e foco: fundo da linha, das categorias e do botão da legenda em `motion-safe:transition-colors motion-safe:duration-(--dur-micro)`; seta da legenda gira com `motion-safe:transition-transform motion-safe:duration-(--dur-short)`.
- Movimento reduzido: todas as transições param em `prefers-reduced-motion`, o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Inventário"; região da legenda com botão `aria-expanded` e `aria-controls`; navegação "Categorias"; região "Seleção" com contagem em `role="status"`; grade "Itens"; região complementar com o nome do item.
- Foco e teclado: a linha inteira continua um único link focável para o detalhe lateral (`?item=`); os botões de `RowActions` ficam fora do link da linha e incluem o nome do item no rótulo acessível; `i`, `U`, `r`, `a` e `s` seguem ativos como na TUI, mas nenhuma ação depende de teclado.
- Leitor de tela: status sempre com símbolo e palavra (`StatusBadge`); ações desabilitadas na barra de lote explicam o motivo por `aria-describedby`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` e `web/src/modules/inventory` `#designfy-components` {#c006}
- [x] Testes de componente da tela verdes em `web/tests/modules/inventory.test.tsx` (specs 0034 e 0042) `#designfy-systems` {#t006}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a006}
- [x] Capturas em 390 e 1366 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r006}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (specs 0034 e 0042) `#designfy-review` {#z006}
- [x] Sweep da Hallmark: sloplint `--render` com 0 FAIL, 0 REFLEX e F18 respondido; finish review em contexto novo com os achados resolvidos ou respondidos; carimbo em `web/src/styles/app.css` (spec 0042, T030) `#designfy-review` {#h006}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, botões da linha neutros (`outline`) para não competir com os status (DEC-006 da spec 0042), cor de destaque e perigo na barra de lote e no diálogo, estado na URL.
- Assinatura: A tabela com explicação imediata, botões por status e progresso da operação ao vivo, ligada à tela dedicada `/inventory/:id` (`viewspec/0018-web-inventory-item/VIEWSPEC.md`).
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Inventário: distribuição e legenda viraram um só cartão de resumo, com a legenda fechada a um clique ("O que cada status quer dizer"), e a tabela subiu; cada linha tem um botão com texto e o detalhe em ícone; "Marcar visíveis" é a chave do cabeçalho da tabela (a tecla `a` segue igual) e só alcança itens que aceitam marcação; no celular a categoria e o status são dois selects lado a lado e o ícone de detalhe some, porque a linha abre o detalhe.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): no telefone o botão da linha é só o ícone (44 px, mesmo nome acessível) e o status mais longo ocupa duas linhas dentro do selo, sem ficar sob o botão; o select de status tem a largura do seu texto e o de categorias fica com o resto; com o detalhe aberto a coluna Instalada só aparece a partir de 120rem, porque o detalhe já a mostra.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): uma visão: faixa de resumo com a distribuição e a legenda, filtro de status em abas com a contagem de cada uma, a lista num cartão com a categoria em select no cabeçalho e o detalhe do item à direita; a coluna de categorias saiu. Nenhum dado, ação, rota da API ou tecla da TUI mudou.
