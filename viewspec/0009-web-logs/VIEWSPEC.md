---
schemaVersion: "1.0.0"
scope: view
id: "0009"
slug: web-logs
title: Logs
summary: Quem administra a máquina lê o que cada execução fez, passo a passo.
status: in_progress
kind: table
surface: webapp
framework: react
route: /logs
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, RunStrip, RunsList, RunEvents, DataGrid, StatusBadge, RegionState, EmptyNote, Panel, Distribution, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/logs/LogsPage.tsx
  - web/src/modules/logs/RunStrip.tsx
  - web/src/modules/logs/RunsList.tsx
  - web/src/modules/logs/RunEvents.tsx
  - web/tests/modules/logs.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0034"
    path: specs/in-progress/0034-web-interface-tui-parity-modules/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
source: spec 0034 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa quer entender o que uma execução instalou, pulou ou deixou falhar. A ação principal é escolher uma execução.

## Conteúdo

- Execuções da mais nova para a mais antiga e os eventos de uma: `GET /api/v1/logs` e `GET /api/v1/logs?run=<arquivo>`.
- Execução nova sem recarregar: tópico `operations`.
- Execução escolhida na URL: `?run=`.

## Estrutura

1. Cabeçalho: `PageHeader` "Logs", com "Reler".
2. Faixa das últimas 16 execuções, num cartão: um link por execução, a escolhida em destaque.
3. Lista completa de execuções à esquerda (navegação), com ícone no título.
4. À direita, "Resumo da execução" (`Distribution` dos eventos por status) sobre a tabela de eventos: tempo, status, item e ação; a mensagem de erro fica abaixo do evento que falhou.
5. Vazio: sem execução e execução sem eventos usam `EmptyState`, com motivo e o link "Abrir o Inventário".

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: explica que cada execução que muda a máquina grava um log com um evento por passo e oferece o link para o Inventário.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. A lista de execuções vira um seletor acima dos eventos.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): lista de execuções de 18rem (22rem a partir de 120rem) ao lado do resumo e dos eventos, que ocupam o resto da largura.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Logs"; navegação "Execuções"; grade "Eventos".
- Foco e teclado: `j` e `k` escolhem a execução seguinte e a anterior, como na TUI.
- Leitor de tela: a execução escolhida leva `aria-current`; status com palavra.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c009}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t009}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a009}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r009}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z009}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Em Logs: a faixa "Últimas execuções" saiu, porque repetia a lista; ficam a lista de execuções e o resumo da execução escolhida, cada um no seu cartão.
