---
schemaVersion: "1.0.0"
scope: view
id: "0023"
slug: web-inventory-item-drawer
title: Drawer do item no Inventário
summary: Clicar no nome de uma ferramenta no Inventário, em qualquer aba ou no detalhe de um pacote, abre a ficha do item num drawer à direita, por cima da lista, sem trocar de página, com o endereço em ?item=<id>.
status: in_progress
kind: detail
surface: webapp
framework: react
route: /inventory?item=<id>
createdAt: 2026-12-08T11:00:00-03:00
updatedAt: 2026-12-08T11:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [Dialog, ItemDrawer, Facts, StatusBadge, MethodNote, CopyCommand, ItemPlan, Button, EmptyNote, Skeleton, OperationDialog]
relatedFiles:
  - web/src/modules/inventory/ItemDrawer.tsx
  - web/src/modules/inventory/InventoryPage.tsx
  - web/src/modules/inventory/InventoryGrid.tsx
  - web/src/modules/inventory/RowActions.tsx
  - web/src/modules/inventory/BundleDetail.tsx
  - web/src/modules/inventory/ItemPage.tsx
  - web/src/components/ui/dialog.tsx
  - web/src/styles/app.css
  - web/src/lib/api.ts
  - web/src/lib/types.ts
  - web/tests/item-drawer.test.tsx
  - web/e2e/item-drawer.e2e.ts
guideRules: [l004, v005, m001, m004, c002, a001]
priority: high
trackedBy:
  - system: specsfy
    id: "0052"
    path: specs/in-progress/0052-inventory-item-drawer/spec.md
source: spec 0052 do Specsfy, pedido do Luiz de exibir mais informações do app num drawer ao clicar no nome da ferramenta, sem abrir uma nova página
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa entende o que uma ferramenta faz, como ela chegou à máquina e o que
depende dela sem perder a lista: a aba, o filtro, a seleção e a rolagem ficam
onde estavam.

## Conteúdo

- Leitura: `GET /api/v1/inventory/:id`, a mesma ficha de `show <id>`, da tela
  do item na TUI e da tool `item` do MCP.
- Dados reais: ícone da categoria, nome, categoria, id, estado com símbolo, cor
  e palavra, descrição longa (pt e en), versões fixada e instalada, data de
  instalação com a origem, método explicado, caminho do programa, site e
  documentação, Depende de, Usado por, pacotes e o comando do terminal.
- Ações: as que o estado permite, pelo `OperationDialog` da página; o plano da
  ação principal sob demanda ("Ver o plano").
- Textos: `inv.*` da TUI e `drawer.*` de `web-messages.ts`.

## Estrutura

1. Cabeçalho fixo: nome do item como título (`aria-labelledby`) e o botão
   "Fechar detalhes".
2. Linha de identidade: ícone da categoria, categoria, id e o selo de estado.
3. Descrição longa, com o comando entre crases em `<code>`.
4. Blocos com título em versalete: Nesta máquina, Links, Relações e No
   terminal (comando com Copiar e "Ver o plano").
5. Rodapé fixo com as ações permitidas.

## Estados

- Carregando: esqueleto que só aparece depois de `--dur-wait`.
- Pronto: a ficha completa.
- Item desconhecido: `EmptyNote` "Item não encontrado" (`data-item-missing`).
- Erro de leitura: aviso com "Tentar de novo".
- Ação aberta: o drawer cede lugar ao `OperationDialog` (um diálogo por vez) e
  volta com a ficha lida de novo.

## Composição visual

- `Dialog` com `variant="side"`: `raised`, borda `rule` à esquerda, sombra
  `overlay`, largura de 30rem; `Facts` em duas colunas no desktop e empilhado
  no celular; links no acento com o ícone de link externo.

## Responsivo

- 390 px: tela inteira (`max-w-none`), cabeçalho com o botão de fechar e
  rodapé com as ações sempre à vista; só o corpo rola.
- 1366 e 1920 px: drawer de 30rem à direita, a lista visível atrás do véu.

## Acessibilidade

- `dialog` modal nativo: foco preso, `Esc` fecha, página atrás inerte.
- O foco volta ao nome (ou à linha) que abriu o drawer.
- Links externos com `target="_blank"` e `rel="noopener noreferrer"` e nome
  que avisa a nova aba.
- Dependências como botões com nome "Abrir a ficha de {id}".

## Movimento

- Entrada `drawer-in` (desliza 24 px da borda direita com `--dur-short` e
  `--ease-out`), parada em `prefers-reduced-motion`; o conteúdo entra com
  `motion-safe:enter-rise`.

## Checklist

- [x] designfy-systems: só tokens do tema, nenhum hex novo.
- [x] designfy-components: `Dialog`, `Facts`, `StatusBadge`, `MethodNote`, `CopyCommand` e `ItemPlan` reaproveitados; `ItemDrawer` registrado em `INTERFACE.md`.
- [x] designfy-responsive: capturas em 390, 1366 e 1920 px, escuro e claro, para um item instalado, um disponível e um com falha, sem texto cortado (e2e).
- [x] designfy-accessibility: papel de diálogo, foco preso e devolvido, `Esc`, nomes dos links e botões.
- [x] designfy-motion: `drawer-in` por tokens, versão parada.
- [ ] designfy-review: revisão da pessoa responsável.
