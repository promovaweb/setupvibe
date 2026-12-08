---
schemaVersion: "1.0.0"
scope: view
id: "0010"
slug: web-tailscale
title: Tailscale
summary: Quem administra a máquina acompanha o cliente local, a tailnet e o teste de rede.
status: in_progress
kind: dashboard
surface: webapp
framework: react
route: /tailscale
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, SelfPanel, ServicesPanel, PeersGrid, PeerDetail, NetcheckPanel, LoginPanel, DataGrid, StatusBadge, Facts, OperationDialog, RegionState, EmptyNote, Panel, Distribution, MeterRow, HeaderIcon, EmptyState]
relatedFiles:
  - web/src/modules/tailscale/TailscalePage.tsx
  - web/src/modules/tailscale/PeersGrid.tsx
  - web/src/modules/tailscale/NetcheckPanel.tsx
  - web/src/modules/tailscale/LoginPanel.tsx
  - web/tests/modules/tailscale.test.tsx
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

A pessoa quer saber se a máquina está na tailnet, o que ela publica e quem mais está lá. A ação principal é Testar rede.

## Conteúdo

- Esta máquina, serviços, avisos e máquinas: `GET /api/v1/tailscale`, relido a cada 15 s.
- Teste de rede: `GET /api/v1/tailscale/netcheck`.
- Cliente ausente: plano de `install tailscale`. Login na edição `remote`: `tailscale login --url-only`, com a URL e o QR gerado no navegador.
- Máquina aberta na URL: `?peer=`.

## Estrutura

1. Cabeçalho: `PageHeader` "Tailscale" com "Testar rede" e "Reler", com ícone.
2. Grade fluida de painéis com ícone: Esta máquina (estado em pílula e a lista de fatos, com nome e DNS em linhas próprias), Avisos de saúde (contagem no selo e cada aviso com ícone) e Serviços publicados com serve e Funnel.
3. Máquinas: `Distribution` das máquinas por conexão (direta, por relay, offline) sobre a tabela (nome, sistema, IP, conexão e último contato); a linha abre o detalhe.
4. Teste de rede: painel com as leituras e a latência por relay em barras (`MeterRow`).

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: "Tailscale não está instalado" com "Instalar"; sem login, o comando ou a ação de entrar (só `remote`).
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. Os fatos ficam em uma coluna.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): Esta máquina, Avisos e Serviços lado a lado conforme a largura; a tabela de máquinas ocupa a largura inteira, com o detalhe à direita.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Tailscale"; regiões "Esta máquina", "Serviços", "Máquinas" e "Teste de rede".
- Foco e teclado: `n` roda o teste de rede, `u` relê e `l` entra na tailnet na `remote`.
- Leitor de tela: o QR tem a URL em texto ao lado, com "Copiar".

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c010}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t010}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a010}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r010}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z010}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Tailscale: "Esta máquina" mostra os fatos em colunas (rótulo sobre valor), sem repetir o estado que a pílula já diz; serviços e avisos empilham ao lado; os pares ficam em um cartão com a distribuição e a tabela.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): a coluna Último contato não quebra em duas linhas e os endereços (DNS e serviços) quebram depois de um ponto, nunca no meio de um nome.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): três visões filhas na barra lateral: Esta máquina (`/tailscale`), Máquinas (`/tailscale/peers`, tabela de até cinco colunas e detalhe com sistema e último contato) e Diagnóstico (`/tailscale/check`, avisos e teste de rede). Nenhum dado, ação, rota da API ou tecla da TUI mudou.
