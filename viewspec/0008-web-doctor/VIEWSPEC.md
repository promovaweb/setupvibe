---
schemaVersion: "1.0.0"
scope: view
id: "0008"
slug: web-doctor
title: Doctor
summary: Quem administra a máquina vê o que o diagnóstico encontrou e aplica as correções seguras.
status: in_progress
kind: table
surface: webapp
framework: react
route: /doctor
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, FindingsList, StatusBadge, CopyCommand, OperationDialog, RegionState, Panel, Distribution, HeaderIcon]
relatedFiles:
  - web/src/modules/doctor/DoctorPage.tsx
  - web/src/modules/doctor/FindingsList.tsx
  - web/tests/modules/doctor.test.tsx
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

A pessoa quer saber o que está errado na máquina e o comando que resolve cada achado. A ação principal é Aplicar correções seguras.

## Conteúdo

- Achados com nível, texto e comando: `GET /api/v1/doctor`.
- Correções seguras: `doctor --fix` por `POST /api/v1/operations`, com plano e confirmação.
- Achado que exige escolha: o comando com "Copiar", sem executar.

## Estrutura

1. Cabeçalho: `PageHeader` "Doctor" com "Aplicar correções seguras" (principal, só com correção segura disponível) e "Refazer checagem", os dois com ícone.
2. Grade fluida de cartões: "Resultado da checagem" (`Distribution` dos achados por nível e a nota do que as correções seguras cobrem) e um cartão por grupo, Problemas, Avisos e Em ordem, cada um com ícone e contagem no título.
3. Cada achado: símbolo e palavra do nível, texto, o comando que resolve com "Copiar" e o selo "seguro" quando a correção é segura.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: um grupo sem achado mostra "Nenhum" no lugar da lista.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. O comando quebra para a linha de baixo do texto.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): dois cartões por linha a partir de 80rem e três a partir de 120rem; dentro do cartão o comando fica abaixo do texto.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Doctor"; um `h2` por grupo com a contagem.
- Foco e teclado: `f` aplica as correções seguras e `u` refaz a checagem, como na TUI.
- Leitor de tela: nível com palavra; "Copiado" anunciado com `role="status"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c008}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t008}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a008}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r008}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z008}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Doctor: resumo em uma linha com a distribuição e a explicação de correção segura a um clique; problemas e avisos lado a lado; "Em ordem" como lista de vistos em 2 a 4 colunas.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): faixa de resumo com a contagem de cada nível e duas abas: A corrigir (problemas antes de avisos numa só lista) e Em ordem (`/doctor?tab=ok`). Nenhum dado, ação, rota da API ou tecla da TUI mudou.
