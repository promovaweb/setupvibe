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
updatedAt: 2026-12-06T21:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Panel, Facts, StatusBadge, RegionState]
relatedFiles:
  - web/src/modules/about/AboutPage.tsx
  - web/tests/modules/about.test.tsx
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

A pessoa quer saber que versão roda, se há atualização e onde está o projeto. Não há ação.

## Conteúdo

- Binário, versão, edição, sistema e idioma: `GET /api/v1/system`.
- Itens desatualizados: o cartão do Inventário de `GET /api/v1/overview`.
- Projeto, licença, créditos e padrões: textos fixos, os mesmos da TUI, no idioma escolhido.

## Estrutura

1. Cabeçalho: `PageHeader` "Sobre".
2. Binário: nome, versão, edição, atualização e itens desatualizados.
3. Sistema: sistema operacional, kernel, arquitetura e idioma.
4. Projeto: descrição, site, repositório, licença e créditos.
5. Padrões: OpenCLI, MCP, exit codes e formato dos arquivos de dados.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: não se aplica: os textos fixos aparecem mesmo sem a leitura do sistema.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. Uma coluna.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1440): duas colunas de fatos, com largura de leitura.

## Movimento

- Entrada: nenhuma.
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
