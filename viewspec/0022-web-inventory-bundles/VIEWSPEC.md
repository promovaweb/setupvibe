---
schemaVersion: "1.0.0"
scope: view
id: "0022"
slug: web-inventory-bundles
title: Pacotes do Inventário
summary: O Inventário abre na aba Pacotes, um bento com um cartão por pacote de instalação (ícone, nome, descrição, ferramentas, selo e ação, sem progresso desde a spec 0053) e o detalhe do pacote com o estado e um Switch por item, para instalar ou atualizar pelo diálogo de operação; o topo é uma faixa de números.
status: in_progress
kind: dashboard
surface: webapp
framework: react
route: /inventory
createdAt: 2026-12-08T10:00:00-03:00
updatedAt: 2026-12-08T16:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, Tabs, TabPanel, BundleBento, BundleDetail, DetailPanel, StateBadge, StatusBadge, Meter, Switch, Button, OperationDialog, RegionState]
relatedFiles:
  - web/src/modules/inventory/InventoryPage.tsx
  - web/src/modules/inventory/BundleBento.tsx
  - web/src/modules/inventory/BundleDetail.tsx
  - web/src/modules/inventory/bundles.ts
  - web/src/lib/api.ts
  - web/src/lib/types.ts
  - web/tests/bundles.test.tsx
  - web/e2e/bundles.e2e.ts
guideRules: [l004, l005, v005, m001, m004, c002, a001]
priority: high
trackedBy:
  - system: specsfy
    id: "0051"
    path: specs/completed/0051-inventory-bundles/spec.md
  - system: specsfy
    id: "0053"
    path: specs/in-progress/0053-inventory-bento-stats/spec.md
source: spec 0051 do Specsfy, pacotes de instalação no Inventário, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa vê de relance quais grupos de ferramentas a máquina já tem e quais
faltam, abre um pacote, tira o que não quer e instala o resto com plano e
confirmação, sem montar a lista item por item.

## Conteúdo

- Leitura: `GET /api/v1/bundles`, com nome e descrição nas duas línguas, itens,
  `total`, `done`, `missing`, `outdated` e `state`; 404 em Windows e WSL deixa
  o Inventário como era.
- Ações: `bundle install <id>` com `--exclude` e `update <itens>`, ambos pelo
  `OperationDialog` (plano, confirmação, progresso e resultado), os mesmos
  commands da TUI e do MCP.
- Textos: `bundle.*` da TUI (estados) e `bun.*` de `web-messages.ts`.

## Estrutura

1. `PageHeader` e a faixa de números do Inventário (spec 0053): Instalados,
   Desatualizados, Com falha, Disponíveis, Outro gerenciador e Pacotes, cada
   rótulo um link para a aba; à direita o sistema e "O que cada status quer
   dizer". Sem barra nem medidor, em todas as abas.
2. Abas: **Pacotes** primeiro, padrão de `/inventory`; Todos passa a
   `?status=all`; Para instalar, Instalados e Com problema mantêm os endereços.
3. Frase curta do que é um pacote e o bento: cada cartão com ícone, nome (o
   link do cartão inteiro, sem corte), selo de estado (Completo, Não instalado
   ou Requer atenção; parcial sem selo), descrição, as ferramentas do pacote
   em mono pequeno ("mais N" quando não cabem) e a ação (Instalar, Atualizar
   ou Ver o pacote). Sem medidor, contagem ou lista do que falta (spec 0053).
   O tamanho vem da quantidade de ferramentas: 2 colunas até três, 3 até oito
   (2 numa grade de 4) e 4 acima.
4. `?bundle=<id>` abre o `BundleDetail` à direita (folha no celular): descrição,
   estado, medidor, a lista dos itens na ordem com status e versão, um `Switch`
   por item faltante ou desatualizado e os botões Instalar e Atualizar no
   rodapé.

## Estados

- Carregando: esqueleto da região até a primeira leitura.
- Pronto: bento; detalhe aberto pelo endereço.
- Pacote completo: ação "Ver o pacote" e nenhum botão de instalar.
- Erro na leitura dos pacotes ou edição sem pacotes: a lista de antes.
- Diálogo: plano em dry run, confirmação, progresso e resultado; ao fechar, as
  duas leituras (inventário e pacotes) são refeitas.

## Composição visual

- Tema Petróleo por tokens: cartão `raised` com borda `rule`, ícone em `well`,
  selo por `StateBadge` com símbolo, cor e palavra, ferramentas em
  `font-mono text-xs` na cor `ink-2`; nenhum medidor no cartão (spec 0053).
- Grade com `grid-flow-dense`: uma coluna no celular, 4 a partir de 36rem, 6 a
  partir de 56rem e 8 a partir de 96rem, medidas pelo container. Toda célula tem
  uma linha de altura; `bundleSizes` reproduz a colocação densa e alarga a
  última célula de cada linha aberta, então a grade não deixa buraco.

## Responsivo

- 390 px: uma coluna, nomes inteiros, botões de 44 px com ponteiro grosso.
- 1366 px: quatro colunas sem rótulo cortado.
- 1920 e 2560 px: seis ou oito colunas, fluido, sem largura máxima.

## Acessibilidade

- O nome do pacote é o link do cartão (estendido sobre ele); o botão de ação
  fica acima, com nome próprio.
- A lista das ferramentas tem `aria-label` "Ferramentas de {nome}"; cada `Switch` se
  chama "Instalar {id}"; o detalhe é `complementary` com o nome do pacote.
- Estado nunca só por cor: símbolo e palavra no selo.

## Movimento

- Cartões entram em sequência por `enter-rise` e `--enter`; hover e foco
  levantam o cartão e destacam a borda; ícone cresce 5%. Toda transição usa
  `motion-safe:` e os tokens `--dur-micro` e `--dur-short`, parada em
  movimento reduzido.

## Checklist

- [x] designfy-systems: só tokens do tema, nenhum hex novo.
- [x] designfy-components: `DetailPanel`, `StateBadge`, `Meter`, `Switch`, `Tabs` e `OperationDialog` reaproveitados; `BundleBento` e `BundleDetail` registrados em `INTERFACE.md`.
- [x] designfy-responsive: capturas em 390, 1366, 1920 e 2560 px, escuro e claro, sem buraco nem rótulo cortado (e2e).
- [x] designfy-accessibility: link do cartão, nomes dos switches e do detalhe, estado com palavra.
- [x] designfy-motion: entrada, hover e foco por tokens, versão parada.
- [ ] designfy-review: revisão da pessoa responsável.
