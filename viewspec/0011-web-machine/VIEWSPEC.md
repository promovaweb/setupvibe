---
schemaVersion: "1.0.0"
scope: view
id: "0011"
slug: web-machine
title: Máquina
summary: Quem administra a máquina vê as leituras ao vivo, por núcleo, interface, disco e processo.
status: in_progress
kind: dashboard
surface: webapp
framework: react
route: /machine
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, LiveGauges, HistoryChart, CoresPanel, InterfacesGrid, DisksGrid, ProcessesGrid, DataGrid, Meter, Facts, RegionState, Ring, Sparkline, Bars, Panel, HeaderIcon]
relatedFiles:
  - web/src/modules/machine/MachinePage.tsx
  - web/src/modules/machine/CoresPanel.tsx
  - web/src/modules/machine/InterfacesGrid.tsx
  - web/src/modules/machine/DisksGrid.tsx
  - web/src/modules/machine/ProcessesGrid.tsx
  - web/tests/modules/machine.test.tsx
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
  - system: specsfy
    id: "0046"
    path: specs/in-progress/0046-web-tabs-submenus/spec.md
source: spec 0034 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa quer achar o que está consumindo a máquina agora. Não há ação que mude a máquina; a ação é Reler.

## Conteúdo

- Sistema: `GET /api/v1/machine`.
- Leituras a cada 1 s: tópico `stats` (CPU, núcleos, carga, temperatura, memória, swap, rede, discos e processos).
- Histórico de 6 h e 7 dias: `GET /api/v1/stats/history`.

## Estrutura

1. Cabeçalho: `PageHeader` "Máquina" com "Reler".
2. Faixa de leituras: CPU, carga, memória, swap e temperatura, cada uma com anel de progresso (`Ring`) ou ícone, número grande, detalhe e a linha das leituras (`Sparkline`) em CPU, carga e memória.
3. Grade de 12 colunas: Sistema (fatos da máquina) à esquerda; à direita, Núcleos (`Bars`, uma barra por núcleo) e Armazenamento, com a coluna de uso em medidor.
4. Tabelas com ícone no título: interfaces de rede, discos com leitura e escrita por segundo e os processos que mais usam CPU.
5. Histórico: `HistoryChart` do painel.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: antes da primeira leitura, "A primeira leitura chega em instantes."; sem sensor, "Sem sensor" só na área de temperatura.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. Núcleos em duas colunas.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): Sistema em 5 de 12 colunas (4 a partir de 120rem) e Núcleos com Armazenamento no restante; as tabelas ficam lado a lado conforme a largura.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Dados: os anéis, as linhas e as barras dos núcleos seguem cada leitura por `transform` e `stroke-dashoffset`.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Máquina"; regiões "Sistema", "Agora", "Núcleos", "Rede", "Discos", "Processos" e "Histórico".
- Foco e teclado: `u` relê.
- Leitor de tela: cada barra é `role="meter"` com o nome do núcleo.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c011}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t011}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a011}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r011}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z011}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Na Máquina: "Agora" tem seis leituras numa linha, sem borda por célula; Sistema ao lado de Núcleos e Armazenamento; Rede e Discos ao lado de Processos; uma coluna por tabela absorve a sobra de largura.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): cinco visões filhas na barra lateral: Resumo (`/machine`), CPU e memória (`/machine/cpu`), Armazenamento (`/machine/storage`), Rede (`/machine/network`) e Processos (`/machine/processes`), cada uma com uma faixa de resumo e um bloco principal. Na faixa, CPU e Memória levam do Resumo à visão CPU e memória, e desta aos Processos, o que também dá ao teclado um destino no conteúdo. Nenhum dado, ação, rota da API ou tecla da TUI mudou.
