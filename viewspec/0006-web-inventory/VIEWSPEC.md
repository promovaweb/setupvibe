---
schemaVersion: "1.0.0"
scope: view
id: "0006"
slug: web-inventory
title: Inventário
summary: Quem administra a máquina instala, atualiza e remove itens do catálogo da edição.
status: in_progress
kind: table
surface: webapp
framework: react
route: /inventory
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-06T21:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, CategoryList, FilterBar, Segmented, DataGrid, StatusBadge, DetailPanel, Facts, OperationDialog, RemoveAction, RegionState, EmptyNote]
relatedFiles:
  - web/src/modules/inventory/InventoryPage.tsx
  - web/src/modules/inventory/CategoryList.tsx
  - web/src/modules/inventory/InventoryGrid.tsx
  - web/src/modules/inventory/ItemDetail.tsx
  - web/tests/modules/inventory.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0034"
    path: specs/in-progress/0034-web-interface-tui-parity-modules/spec.md
source: spec 0034 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa quer saber o que está instalado, o que falhou e o que está desatualizado, e agir sobre vários itens de uma vez. A ação principal é Instalar os itens marcados.

## Conteúdo

- Categorias com instalados/total e os itens com id, nome, status, versão instalada, versão fixada, método e outra cópia: `GET /api/v1/inventory`.
- Instalar, atualizar e remover: `POST /api/v1/operations` com `install`, `update` e `remove`, sempre com plano e confirmação.
- Filtros na URL: `?category=`, `?status=all|actionable|installed|problems`, `?item=`.

## Estrutura

1. Cabeçalho: `PageHeader` "Inventário" com "Reler".
2. Categorias: lista à esquerda (240 px) com nome, instalados/total e barra; abaixo de 60rem, um seletor acima da tabela.
3. Filtro de status (grupo de rádio) e a contagem dos itens visíveis.
4. Barra de seleção, só com itens marcados: Instalar, Atualizar, Remover e Limpar seleção.
5. Tabela: marcador, ID, nome, status, versão instalada e versão fixada; a linha é link para o detalhe.
6. Detalhe à direita: nome, id, descrição, versões, método, status, outra cópia e as ações do item.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: "Nenhum item neste filtro." com a ação "Ver todos".
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. As categorias viram um seletor.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1440): categorias, tabela e detalhe lado a lado.

## Movimento

- Entrada: nenhuma.
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Inventário"; navegação "Categorias"; grade "Itens"; região complementar com o nome do item.
- Foco e teclado: setas movem a linha, Enter abre, espaço marca; `i`, `U` e `r` agem sobre os marcados, `a` marca os visíveis e `s` troca o filtro, como na TUI.
- Leitor de tela: status com palavra; a barra de seleção anuncia a contagem com `role="status"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c006}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t006}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a006}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r006}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z006}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Assinatura: A tabela com o progresso da operação ao vivo é o objeto pelo qual a ferramenta é reconhecida.
