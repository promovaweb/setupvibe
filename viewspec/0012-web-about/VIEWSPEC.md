---
schemaVersion: "1.0.0"
scope: view
id: "0012"
slug: web-about
title: Sobre
summary: Quem administra a máquina confere a versão, a edição e os padrões do binário.
status: in_progress
kind: detail
surface: webapp
framework: react
route: /about
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Panel, Facts, StatusBadge, RegionState, HeaderIcon]
relatedFiles:
  - web/src/modules/about/AboutPage.tsx
  - web/tests/modules/about.test.tsx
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

A pessoa quer saber que versão roda, se há atualização e onde está o projeto. Não há ação.

## Conteúdo

- Binário, versão, edição, sistema e idioma: `GET /api/v1/system`.
- Itens desatualizados: o cartão do Inventário de `GET /api/v1/overview`.
- Projeto, licença, créditos e padrões: textos fixos, os mesmos da TUI, no idioma escolhido.

## Estrutura

1. Cabeçalho: `PageHeader` "Sobre", com a pílula do estado da atualização.
2. Grade fluida de cartões com ícone: Binário (nome, versão, edição, atualização e itens desatualizados), Sistema (sistema operacional, kernel, arquitetura e idioma), Projeto (descrição, site, repositório, licença e créditos) e Padrões (OpenCLI, MCP, exit codes e formato dos arquivos de dados).

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: não se aplica: os textos fixos aparecem mesmo sem a leitura do sistema.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. Uma coluna.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): dois cartões por linha a partir de 80rem e três a partir de 120rem; o texto corrido mantém a medida de leitura dentro do cartão.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Sobre"; um `h2` por bloco.
- Foco e teclado: só os links do projeto.
- Leitor de tela: listas de definição.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c012}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t012}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a012}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r012}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z012}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Sobre: Binário e Projeto na primeira linha, Créditos e Padrões na segunda, na proporção 7 para 5.
