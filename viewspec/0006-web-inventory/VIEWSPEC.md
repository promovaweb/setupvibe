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
updatedAt: 2026-12-07T18:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, InventoryIntro, StatusLegend, CategoryList, FilterBar, Segmented, SelectionBar, DataGrid, RowActions, StatusBadge, DetailPanel, Facts, MethodNote, OperationDialog, RemoveAction, RegionState, EmptyNote]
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

1. Cabeçalho: `PageHeader` "Inventário" com o subtítulo explicativo (`sub.inventory`) e "Ler de novo", seguido por `InventoryIntro` com o sistema detectado e a frase de como agir.
2. Legenda recolhível (`StatusLegend`): botão "O que cada status quer dizer" (`aria-expanded`, preferência salva em `sv.inv.legend`) exibindo o mesmo `StatusBadge` da tabela, a contagem no escopo atual e a frase de significado e próxima ação para instalado, desatualizado, falhou, disponível e outro gerenciador (mais gráfico, do sistema, do init e indisponível quando presentes).
3. Categorias: lista à esquerda (`240 px`) com nome, `instalados/total` e barra; abaixo de 60rem, um seletor acima da tabela.
4. Barra de filtros: botão "Marcar visíveis", grupo segmentado de status (com rolagem própria em telas estreitas) e a contagem dos itens visíveis.
5. Barra de seleção (`SelectionBar`), visível quando há itens marcados: contagem em `role="status"`, botões `Instalar (n)`, `Atualizar (n)` e `Remover (n)` com a contagem que cada ação atinge (e motivo ligado por `aria-describedby` quando desabilitado) e "Limpar seleção".
6. Tabela (`InventoryGrid`): marcador, ID, nome, status, versão instalada, versão fixada e coluna de ações (`RowActions`, fora do link da linha, com o botão neutro da ação principal permitida e o link "Ver detalhes" para `/inventory/:id`).
7. Detalhe lateral (`ItemDetail`): nome, descrição, status explicado, tabela de fatos com `MethodNote` e link "Abrir tela do item" para `/inventory/:id`, além das ações permitidas no rodapé.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Sistema não suportado (`system` nulo e sem categorias): `EmptyNote` explicando que a edição não suporta o sistema desta máquina, sem tabela.
- Vazio por filtro ou categoria: `EmptyNote` com a frase do motivo (`empty.all`, `empty.actionable`, `empty.installed`, `empty.problems`) e botão "Mostrar todos".
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela com ações por linha, barra de lote quando há marcados e, com `?item=`, o painel de detalhe lateral.

## Responsivo

- Celular (390): a legenda começa fechada até a pessoa escolher; categorias e filtros de status viram dois seletores, um abaixo do outro, com "Marcar visíveis" e a contagem na linha seguinte; colunas secundárias (`wide`) somem, as células ficam mais estreitas e a tabela cabe sem rolar; "Ver detalhes" vira ícone com rótulo acessível; com ponteiro grosso, botões da linha e caixas de marcar têm 44 px; o detalhe abre como folha sobre a página; nenhuma rolagem horizontal da página (sweep da Hallmark, spec 0042).
- Tablet (820): mesma disposição do celular com todas as colunas visíveis e rótulos completos nos botões da linha.
- Desktop (1366 / 1440): legenda em 3 colunas; categorias, tabela com coluna de ações e detalhe lado a lado. Os botões da linha seguem a largura da coluna da tabela (container query): com o detalhe aberto abaixo de 96rem, as categorias viram seletor acima da tabela, a coluna Nome sai e "Ver detalhes" vira ícone, para Status, Instalada e Fixada continuarem visíveis. Os botões de ação têm uma largura comum, e a borda da coluna fica reta.

## Movimento

- Entrada: nenhuma na página; `SelectionBar` usa `motion-safe:transition-opacity motion-safe:duration-(--dur-short) motion-safe:starting:opacity-0`.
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
