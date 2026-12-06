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
updatedAt: 2026-12-06T21:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, LiveGauges, HistoryChart, CoresPanel, InterfacesGrid, DisksGrid, ProcessesGrid, DataGrid, Meter, Facts, RegionState]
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
2. Sistema: fatos da máquina em uma linha de definições.
3. Agora: os medidores do painel (`LiveGauges`), com temperatura ou "Sem sensor".
4. Núcleos: uma barra por núcleo.
5. Tabelas: interfaces de rede, discos com leitura e escrita por segundo e os processos que mais usam CPU.
6. Histórico: `HistoryChart` do painel.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: antes da primeira leitura, "A primeira leitura chega em instantes."; sem sensor, "Sem sensor" só na área de temperatura.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. Núcleos em duas colunas.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1440): núcleos em oito colunas e as três tabelas lado a lado.

## Movimento

- Entrada: nenhuma.
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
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
