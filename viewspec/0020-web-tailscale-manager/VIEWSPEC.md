---
schemaVersion: "1.0.0"
scope: view
id: "0020"
slug: web-tailscale-manager
title: Tailscale como gerenciador
summary: Nas edições com o serviço, quem administra a máquina publica e remove serviços do Serve, abre e fecha endereços no Funnel, muda as configurações do nó e conecta ou desconecta a sessão, sempre pelo diálogo de operação.
status: in_progress
kind: action
surface: webapp
framework: react
route: /tailscale/services
createdAt: 2026-12-08T10:00:00-03:00
updatedAt: 2026-12-08T18:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, DataGrid, DetailPanel, Panel, SwitchRow, Field, Dialog, StatusBadge, EmptyNote, RegionState, OperationDialog, AppSidebar]
relatedFiles:
  - web/src/modules/tailscale/TailscalePage.tsx
  - web/src/modules/tailscale/ServicesView.tsx
  - web/src/modules/tailscale/FunnelView.tsx
  - web/src/modules/tailscale/SettingsView.tsx
  - web/src/components/operation/OperationDialog.tsx
  - web/src/app/modules.ts
  - web/src/lib/api.ts
  - web/src/lib/types.ts
  - web/tests/modules/tailscale-manage.test.tsx
  - web/e2e/tailscale.e2e.ts
  - web/e2e/fake-tailscale.ts
guideRules: [t001, t003, t004, v005, l004, l005, k004]
priority: high
trackedBy:
  - system: specsfy
    id: "0049"
    path: specs/in-progress/0049-tailscale-manager/spec.md
source: spec 0049 do Specsfy, pedido do Luiz em 2026-12-08, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa administra o Tailscale da máquina pela web com os mesmos commands da TUI e do CLI: vê o que está publicado e o que está aberto na internet, publica e remove serviços, abre ou fecha um endereço no Funnel sabendo a URL e a porta, muda as configurações do nó e conecta ou desconecta sem a página ficar esperando uma resposta que não chega.

## Conteúdo

- Leitura: `GET /api/v1/tailscale` (`services`, `funnel`, estado e máquina) a cada 15 s e `GET /api/v1/tailscale/prefs` (`settings`, `sudoRequired`, `exitNodes`) na visão Configurações, relida depois de cada operação.
- Escrita: `POST /api/v1/operations` com `tailscale serve add|remove`, `funnel on|off`, `set`, `up`, `down` e `logout`; `confirm-public`, `confirm-sensitive` e `confirm-disconnect` vão nas options, e `down` e `logout` saem com `after: 5`.
- Textos: `ts.*` de `shared/tui/i18n.ts` (rótulos e ajuda das configurações, iguais aos da TUI) e `tsw.*` de `web/src/i18n/web-messages.ts`.

## Estrutura

1. Submenu do Tailscale na barra lateral: Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico (Serviços, Funnel e Configurações só na Remote, na Server, na Linux e na Omarchy).
2. Cabeçalho comum: `PageHeader` com "Ler de novo", "Testar rede" e, em Esta máquina, "Conectar", "Desconectar" e "Sair da tailnet" conforme o estado.
3. Serviços: `SummaryStrip` (Publicados, Na internet, Funnel), botão "Publicar serviço", `DataGrid` com ID, Endereço (link da linha), Destino, Protocolo e Funnel, e `DetailPanel` com os fatos e "Remover". O formulário de publicar é um `Dialog` com Porta local, Caminho, Protocolo e Porta na tailnet, cada campo com ajuda.
4. Funnel: `SummaryStrip` (Na tailnet, Endereços HTTPS, Na internet, Portas aceitas), nota de aviso quando a tailnet não permite, e um `Panel` por endereço HTTPS com a exposição e "Abrir na internet" ou "Fechar para a internet".
5. Configurações: painel "Este nó" com um `SwitchRow` por opção liga e desliga, painel "Tráfego de internet" com o exit node e painel "Nome e rotas" com campos e "Salvar".

## Estados

- Sem cliente: `EmptyNote` com "Instalar" (inalterado).
- Parado: "Conectar" no cabeçalho. Sem login: "Entrar na tailnet" com a URL e o QR.
- Serviços vazio: "Nenhum serviço publicado" com o próximo passo e "Publicar serviço".
- Funnel não habilitado: nota com o próximo passo; nenhum endereço oferece abrir.
- Sem endereço HTTPS: `EmptyNote` que aponta a visão Serviços.
- Pede sudo: nota com `sudo tailscale set --operator=$USER`.
- Carregando e erro das configurações: `RegionState` com "Tentar de novo".
- Conexão caindo: depois de "Desconectar" ou "Sair da tailnet", faixa que diz que a conexão vai cair.

## Responsivo

- Celular (390): uma coluna; a tabela de Serviços rola de lado dentro da própria caixa e as colunas `wide` (Destino, Protocolo) vão para o detalhe; o submenu vira abas sob o título.
- Desktop (1366): tabela e detalhe lado a lado; os endereços do Funnel em duas colunas; Configurações em uma coluna.
- Desktop largo (1920): Configurações em duas colunas (interruptores ao lado do exit node e dos nomes).

## Movimento

- Entrada orquestrada da faixa e do conteúdo (`enter-rise`), interruptores com transição curta, painel de detalhe com a transição de vista.
- Movimento reduzido: tudo aparece sem transição.

## Acessibilidade

- `h1` "Tailscale"; faixa de resumo e painéis nomeados; cada endereço do Funnel é uma região com o nome da URL.
- Interruptores com `role="switch"`, nome da opção e a ajuda como descrição; a palavra ligado ou desligado ao lado, nunca só cor.
- Campos do formulário com rótulo e `aria-describedby` na ajuda ou no erro.
- Abrir na internet, exit node, mudanças sensíveis, Desconectar e Sair da tailnet abrem `alertdialog` com o efeito escrito; remover um serviço usa a confirmação de remoção.

## Checklist

- [x] Estrutura, estados e conteúdo implementados em `web/src/modules/tailscale/` `#designfy-components` {#c020}
- [x] Testes de componente verdes em `web/tests/modules/tailscale-manage.test.tsx` (AC-023 a AC-027) `#designfy-systems` {#t020}
- [x] Papéis, nomes e teclado conferidos nos testes `#designfy-accessibility` {#a020}
- [x] Capturas de Serviços, Funnel e Configurações em 390, 1366 e 1920 px, claro e escuro, pelo e2e na porta 7648 com o tailscale falso `#designfy-responsive` {#r020}
- [x] Sweep da Hallmark: sloplint com 0 FAIL, 0 REFLEX e 0 WARN; carimbo em `web/src/styles/app.css` `#designfy-review` {#h020}
- [ ] Finish review em contexto novo, junto do Delivery Gate da spec 0049 `#designfy-review` {#z020}

## Notas

- Paridade com a TUI: as mesmas seis visões trocadas por `Tab`, o mesmo formulário de publicar, o mesmo aviso que nomeia URL e porta, os mesmos interruptores e o mesmo aviso de queda; a web nunca roda um caminho de shell paralelo.
- No celular, a coluna ID ocupa boa parte da largura da tabela de Serviços; a tabela rola de lado, como todas as do produto.
