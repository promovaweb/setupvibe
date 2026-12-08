---
schemaVersion: "1.0.0"
scope: view
id: "0024"
slug: web-tailscale-panel
title: Painel do Tailscale
summary: A visão Painel do módulo Tailscale publica o SetupVibe pelo nome da máquina na tailnet com o Tailscale Serve; mostra o estado num Switch, o endereço com Copiar e Abrir, o destino, a porta local e cada impedimento com o próximo passo.
status: in_progress
kind: settings
surface: webapp
framework: react
route: /tailscale/panel
createdAt: 2026-12-08T18:00:00-03:00
updatedAt: 2026-12-08T19:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, Panel, PanelHeader, SwitchRow, Button, StatusBadge, OperationDialog, RegionState]
relatedFiles:
  - web/src/modules/tailscale/PanelView.tsx
  - web/src/modules/tailscale/TailscalePage.tsx
  - web/src/app/modules.ts
  - web/src/lib/api.ts
  - web/src/lib/types.ts
  - web/tests/modules/tailscale-panel.test.tsx
  - web/e2e/tailscale.e2e.ts
guideRules: [l004, l005, v005, m001, m004, c002, a001]
priority: high
trackedBy:
  - system: specsfy
    id: "0054"
    path: specs/in-progress/0054-tailscale-panel/spec.md
source: spec 0054 do Specsfy, pedido do Luiz de publicar o painel pelo nome da VPS na tailnet
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Ligar e desligar, com plano e confirmação, o acesso ao SetupVibe pelo endereço `https://<máquina>.<tailnet>.ts.net`, e dizer em palavras o que impede ligar e qual é o próximo passo.

## Conteúdo

- Faixa de números: estado (Ligado ou Desligado), porta local e quantidade de impedimentos.
- Painel "Painel na tailnet": Switch "Publicar o painel na tailnet" com ajuda descritiva, endereço, destino, porta local, botões Copiar e Abrir e, quando o destino não segue a porta do serviço, o aviso com "Corrigir o destino".
- Painel "O que impede ligar": cada impedimento com a mensagem e o próximo passo, ou o selo "Pronto"; um parágrafo explica HTTPS 443 e o que o desligar remove.

## Estrutura

Grade de 12 colunas no desktop: o painel do Switch ocupa 7 e o dos impedimentos 5. No celular, os dois empilham, com a faixa de números em duas colunas.

## Estados

- Carregando: esqueleto de 16rem com espera curta.
- Erro de leitura: nota com "Tentar de novo".
- Desligado sem impedimento: Switch desligado e selo "Pronto".
- Ligado: Switch ligado, estado em verde na faixa.
- Desalinhado: estado em amarelo e aviso com o botão que corrige (DEC-004, nada é escrito sozinho).
- Conflito: impedimento com o destino atual; o Switch abre o alerta "Substituir o destino pelo Painel", que nomeia o destino e envia `replace`.
- Outro impedimento (cliente ausente, desconectado, HTTPS desligado, serviço parado, Funnel aberto): Switch desabilitado.

## Composição visual

Só tokens do tema e componentes do módulo Tailscale. Os avisos usam `warn-soft` com borda `warn-line`, como o Funnel. O link Abrir usa `buttonVariants`, com a mesma altura do Copiar.

## Responsivo

Capturas em 390 e 1366 px, escuro e claro, nos estados impedimento, ligado e desligado (`web/e2e/tailscale.e2e.ts`). Endereço e destino quebram com `break-all` sem estourar o cartão.

## Acessibilidade

O Switch tem nome pelo rótulo e `aria-describedby` pela ajuda; o estado aparece também em palavra. Copiar anuncia o resultado numa região `aria-live`. O alerta de substituição usa o papel `alertdialog`.

## Movimento

Entrada da faixa e da grade com `enter-rise` e atraso por `enter()`; versão parada em `prefers-reduced-motion`.

## Checklist

- [x] designfy-systems: só tokens do tema, nenhum hex novo.
- [x] designfy-components: `SwitchRow`, `SummaryStrip`, `Panel`, `StatusBadge` e `OperationDialog` reaproveitados; `PanelView` registrado em `INTERFACE.md`.
- [x] designfy-responsive: capturas em 390 e 1366 px, escuro e claro, nos três estados (e2e).
- [x] designfy-accessibility: nome e descrição do Switch, estado com palavra, alerta para a substituição.
- [x] designfy-motion: entrada por tokens, versão parada.
- [ ] designfy-review: revisão da pessoa responsável.
