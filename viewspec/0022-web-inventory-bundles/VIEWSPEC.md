---
schemaVersion: "1.0.0"
scope: view
id: "0022"
slug: web-inventory-bundles
title: Pacotes do Inventário e página do pacote
summary: O Inventário abre na aba Pacotes em grade uniforme de até 3 colunas (ícone distinto, título em Space Grotesk, descrição curta, até 5 tags de ferramentas com +N, estado resumido, botão Detalhes e ação principal) e cada pacote abre uma página dedicada em /inventory/kit-<id> com tabela completa de ferramentas (nome, descrição curta, versão instalada, estado, método e link para o item).
status: done
kind: dashboard
surface: webapp
framework: react
route: /inventory
createdAt: 2026-12-08T10:00:00-03:00
updatedAt: 2026-12-09T15:20:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, Tabs, TabPanel, BundleGrid, BundlePage, DataGrid, Panel, PanelHeader, Segmented, StateBadge, StatusBadge, Switch, Button, OperationDialog, RegionState, EmptyNote]
relatedFiles:
  - shared/bundles.json
  - web/src/modules/inventory/InventoryPage.tsx
  - web/src/modules/inventory/BundleBento.tsx
  - web/src/modules/inventory/BundlePage.tsx
  - web/src/modules/inventory/ItemPage.tsx
  - web/src/modules/inventory/bundles.ts
  - web/src/lib/api.ts
  - web/src/lib/types.ts
  - web/tests/kit-grid.test.tsx
  - web/tests/bundles.test.tsx
  - web/tests/bento-stats.test.tsx
guideRules: [l004, l005, v005, m001, m004, c002, a001, y001]
priority: high
trackedBy:
  - system: specsfy
    id: "0051"
    path: specs/completed/0051-inventory-bundles/spec.md
  - system: specsfy
    id: "0053"
    path: specs/completed/0053-inventory-bento-stats/spec.md
  - system: specsfy
    id: "0058"
    path: specs/in-progress/0058-inventory-kit-grid/spec.md
source: spec 0058 do Specsfy, grade uniforme de pacotes e página dedicada /inventory/kit-<id> com design Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa compara os pacotes de ferramentas em uma grade uniforme de até 3
colunas, vê até 5 tags de ferramentas e o estado resumido em cada cartão e abre
a página dedicada do pacote (`/inventory/kit-<id>`) para inspecionar a tabela
completa das ferramentas antes de instalar ou atualizar.

## Conteúdo

- Leitura: `GET /api/v1/bundles`, `GET /api/v1/bundles/:id` e
  `GET /api/v1/inventory` (para enriquecer a descrição curta de cada ferramenta
  na tabela do pacote). Sem rota nova no servidor.
- Ações: `bundle install <id>` com `--exclude` e `update <itens>`, ambos pelo
  `OperationDialog` (plano, confirmação, progresso e resultado).
- Textos: `bundle.*` de `shared/tui/i18n.ts` e `bun.*` de
  `web/src/i18n/web-messages.ts`.

## Estrutura

1. `PageHeader` e a faixa de números do Inventário (`SummaryStrip`):
   Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e
   Pacotes.
2. Abas: **Pacotes** primeiro, padrão de `/inventory`; Todos em `?status=all`;
   demais abas preservadas.
3. Grade uniforme `BundleGrid`: `grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3`,
   cartões `h-full` com ícone distinto, título em Space Grotesk, selo de estado
   + `done de total instaladas`, descrição curta de 1 a 2 linhas, até 5 tags de
   ferramentas (`bg-well border-rule font-mono text-xs`) + `+N`, botão
   **Detalhes** para `/inventory/kit-<id>` e ação principal (**Instalar** ou
   **Atualizar**).
4. Página do pacote (`/inventory/kit-<id>`): `PageHeader` com botão **Voltar**
   para `/inventory`, ícone, título, descrição, estado resumido e ações do
   pacote; `Panel` com `Segmented` para filtro por estado e `<DataGrid flush>`
   com nome, descrição curta, versão instalada (e versão estável do mise quando
   a API expuser), estado (`StatusBadge`), método, link para `/inventory/<id>` e
   `Switch` para excluir itens faltantes ou desatualizados.

## Estados

- Carregando: `GridSkeleton`.
- Pacote inexistente (404): `EmptyNote` com botão **Voltar** para `/inventory`.
- Filtro sem resultado: `EmptyNote` com botão **Mostrar todas**.
- Erro: `ErrorNote` com **Tentar de novo**.
- Links antigos `/inventory?bundle=<id>` redirecionam com `replace` para
  `/inventory/kit-<id>`.

## Composição visual

- Tokens dos 21 temas (Marinho padrão): cartões `raised` com borda `rule`,
  ícone e tags em `well`, Space Grotesk nos títulos, Inter no texto, JetBrains
  Mono em números, versões e tags; zero cores literais.

## Responsivo

- 390 px: 1 coluna na grade de cartões; tabela do pacote sem rolagem lateral.
- 1366 px e 1920 px: 3 colunas uniformes na grade (máximo 3 colunas); tabela em
  largura total.

## Acessibilidade

- Botões **Detalhes**, **Instalar**, **Atualizar** e **Voltar** independentes,
  com `:focus-visible` imediato e rótulos claros.
- `StateBadge` e `StatusBadge` combinam símbolo, cor e palavra.
- Um único `h1` por tela no `PageHeader`.

## Movimento

- Cartões entram com `enter-rise` e `--enter`; hover eleva sutilmente em
  `motion-safe:hover:-translate-y-0.5`; tudo parado em `prefers-reduced-motion`.

## Checklist

- [x] designfy-systems: só tokens dos 21 temas, sem cores literais.
- [x] designfy-components: `BundleGrid`, `BundlePage`, `DataGrid`, `PageHeader`, `Panel`, `Segmented`, `StateBadge`, `StatusBadge`, `Switch`, `OperationDialog`.
- [x] designfy-responsive: capturas em 390, 1366 e 1920 px (Marinho escuro e claro).
- [x] designfy-accessibility: foco visível, `aria-current`, títulos sem salto, estado com palavra.
- [x] designfy-motion: tokens de movimento com versão parada.
- [x] designfy-review: capturas inspecionadas e `sloplint` sem FAIL.
