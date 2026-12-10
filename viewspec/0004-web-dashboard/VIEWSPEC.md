---
schemaVersion: "1.0.0"
scope: view
id: "0004"
slug: web-dashboard
title: Painel
summary: Quem administra a máquina vê o pulso dela agora, o próximo passo e os cards operacionais em seções, sem abas.
status: in_progress
kind: dashboard
surface: webapp
framework: react
route: /
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-09T20:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Panel, LiveGauges, Meter, Segmented, NextStepBanner, HomeSections, HomeCard, SectionCards, StateBadge, Skeleton, ErrorNote, Ring, Sparkline, Distribution, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/features/dashboard/DashboardPage.tsx
  - web/src/features/dashboard/HomeSections.tsx
  - web/src/features/dashboard/HomeCard.tsx
  - web/src/features/dashboard/SectionCards.tsx
  - web/src/features/dashboard/homeSections.ts
  - web/src/features/dashboard/LiveGauges.tsx
  - web/src/features/dashboard/NextStepBanner.tsx
  - web/src/features/dashboard/useResource.ts
  - shared/overview.ts
  - web/tests/dashboard.test.tsx
  - web/tests/home-sections.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/in-progress/0033-web-interface-shell-dashboard/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
  - system: specsfy
    id: "0046"
    path: specs/completed/0046-web-tabs-submenus/spec.md
  - system: specsfy
    id: "0057"
    path: specs/review/0057-home-sections-dashboard/spec.md
source: spec 0033 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem entra quer saber em segundos se a máquina está bem e o que fazer em seguida. A ação principal é o próximo passo, um link para o módulo que o resolve.

## Conteúdo

- CPU com carga, memória com swap, disco raiz e rede: `GET /api/v1/stats/live` e o tópico `stats`.
- Histórico de CPU, memória, disco e rede em 6 horas (um ponto por minuto) e 7 dias (um por hora): `GET /api/v1/stats/history`.
- Próximo passo e um cartão por módulo: `GET /api/v1/overview` e o tópico `overview`, calculados por `shared/overview.ts`, o mesmo código do Início da TUI.
- Rota `/api/v1/overview` e tópico `overview`: **lacuna** na spec 0031; `shared/overview.ts` exporta `overview()` para ela.

## Estrutura

1. Cabeçalho: `PageHeader` "Painel".
2. Faixa "Agora" (`LiveGauges`), em largura total: quatro indicadores, cada um com anel de progresso (`Ring`) e ícone, número grande em texto, detalhe e a linha das leituras (`Sparkline`). O disco raiz usa as últimas 6 horas de `stats/history`; a rede mostra ícone sem anel, porque não tem teto.
3. Histórico (`HistoryChart`), em 8 de 12 colunas (9 a partir de 120rem): seletores de métrica e período e o gráfico.
4. Coluna ao lado do histórico: próximo passo (`NextStepBanner`, um link) e "Estado dos módulos" (`Distribution` dos cartões por estado).
5. Módulos: grade de `ModuleCards` com ícone, tecla, estado em pílula e fatos; cartão sem fatos mostra o motivo e "Abrir <módulo>".

## Estados

- Carregando: esqueleto na forma dos medidores, do gráfico e dos cartões, com `aria-busy`.
- Vazio: "A primeira leitura chega em até 1 minuto." no histórico; cartão sem resumo convida a abrir o módulo.
- Erro: a frase do que não carregou e "Tentar de novo", por região.
- Conexão caída: os medidores mostram a hora da última leitura.

## Responsivo

- Celular (390): medidores em duas colunas, seletores quebram em linhas, cartões em uma coluna.
- Tablet (820): medidores em duas colunas, cartões em duas.
- Desktop (1366, 1920 e 2560): faixa de quatro indicadores em largura total; histórico e coluna lateral lado a lado a partir de 80rem; cartões de módulo em `auto-fill` de 17rem, de quatro colunas em 1366 a nove em 2560.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo dos cartões e do próximo passo em 120 ms; a barra do medidor escala em 220 ms a cada leitura.
- Dados: o anel, a linha e as barras desenham uma vez quando o dado chega e seguem cada leitura; o número troca com `num-tick`.
- Movimento reduzido: a barra muda sem transição e o esqueleto fica parado.

## Acessibilidade

- Marcos e títulos: `h1` "Painel"; regiões "Agora", "Histórico" e "Módulos".
- Foco e teclado: seletores são grupos de rádio; cada cartão é um link.
- Leitor de tela: o gráfico é `role="img"` com a métrica, o período, o mínimo, o máximo e a última leitura.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c004}
- [x] Testes de componente da tela verdes em `web/tests` `#designfy-systems` {#t004}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a004}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r004}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z004}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- O estado fica `in_progress` até a conferência de ponta a ponta contra o serviço real.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Painel: os cartões de módulo seguem contagens fixas de colunas (1, 2, 3 e 5), sem linha com dois cartões sobrando; o estado fica na linha do título sem cortar o nome e o resumo tem no máximo três linhas; as leituras de "Agora" alinham as linhas de histórico pela base e os números interpolam a cada leitura.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): o cartão de um módulo sem fatos no resumo mostra a frase da própria tela do módulo (`subKey` da navegação), em vez da mesma frase em três cartões.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): duas abas, Visão geral e Histórico (`/?tab=history`). A Visão geral tem a faixa ao vivo sem título próprio (`data-strip`), o próximo passo e os módulos. Nenhum dado, ação, rota da API ou tecla da TUI mudou.
- Mudança tardia de 2026-12-08 (spec 0046, DEC-010, pedido do Luiz: "bento grid ha home com icones para os mobulos"): os módulos da Visão geral formam um bento assimétrico (`ModuleBento`). Módulo com problema ou aviso ocupa 2 × 2 (com lista, ver a revisão abaixo), com o ícone sobre a cor de destaque; Inventário, Doctor, Docker e Tailscale em ordem ocupam 2 × 1; os demais, 1 × 1, com os fatos numa linha cada. As colunas seguem a largura da região (container query): duas em 390 px, quatro a partir de 36rem, seis a partir de 56rem, sete a partir de 64rem e oito a partir de 96rem, com `grid-flow-dense`. Toda célula é um link com o ícone, a tecla e o estado com palavra; hover e foco levantam a célula e a entrada em sequência para com movimento reduzido. Todos os fatos do resumo continuam em todas as células.
- Revisão das capturas de 2026-12-08 (spec 0046, DEC-011): a célula 2 × 2 só existe com lista, lida das rotas que o módulo já usa (`useBentoLists`): problemas e avisos do Doctor, conferência pendente de Usuários, itens com problema do Inventário e contêineres fora de execução do Docker, até quatro linhas e "mais N". Sem lista, o módulo com pendência fica em 2 × 1. O cabeçalho da célula traz o ícone ao lado do nome; na grande, os números na mesma linha. Nas células 1 × 1 o estado fica ao lado do ícone e o nome na linha de baixo. Sete colunas a partir de 64rem: em 1366 × 768 os dez módulos cabem em duas linhas e o Painel mede 816 px (1,06 tela).
- Paleta e bento de 2026-12-08 (spec 0047, direção C, Petróleo, escolhida pelo Luiz): a tela abre no escuro por padrão, com os números em JetBrains Mono e as séries em `chart-*`. O bento lê quantas colunas a grade tem e, quando a última linha fica aberta, alarga as últimas células 1 × 1 com fatos para 2 × 1 até fechar a linha (`fillCells`), o que tira o buraco ao lado do Doctor 2 × 2 em 1920 px. Numa célula pequena cada rótulo fica inteiro sobre o seu valor, em vez de cortar "Sistema", "Ligada há" e "Versão" em 1366 px; o estado aparece como símbolo e cor (a palavra fica para o leitor de tela e no título) e a frase de um módulo sem fatos aparece inteira. O espaço entre as células é o mesmo dos outros cartões (`gap-gutter`, 20 px). Nenhum fato, módulo ou ordem mudou.
- Seções e cards proporcionais de 2026-12-09 (spec 0057, pedido do Luiz: "Diagramar melhor os painéis da home, tem card muito pequeno. Distribuir melhor de acordo com a quantidade de informação dentro. Criar seções na home com os cards de cada seção, pode criar mais cards úteis pra seção."): a aba Visão geral organiza os painéis em seis seções nomeadas com `h2` (`Máquina e recursos`, `Ferramentas e itens instalados`, `Saúde e manutenção`, `Contêineres e virtualização`, `Rede e acesso`, `Serviço e sistema`), com novos cards operacionais usando apenas rotas já existentes da API (`/disks`, `/inventory`, `/doctor`, `/logs`, `/docker/containers`, `/qemu`, `/tailscale`, `/users`, `/settings`, `/system`), quatro estados (carregando, vazio, erro com retry, cheio) e números em JetBrains Mono.
- Grade de no máximo 3 colunas e cards compactos de 2026-12-09 (spec 0057, DEC-005, pedido do Luiz: "Máximo 3 colunas, tem muito espaço vazio." e complemento "2 em telas médias como 1366, 3 nas largas"): cada seção usa grade fluida (`grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3`: 1 coluna no celular, 2 colunas em telas médias como 1366 px, e 3 colunas em telas largas como 1920 px) com cards de `1`, `2` ou `3` colunas fechando toda linha sem buracos via `balanceRow`. Seção com 1 único card (ex.: Contêineres desligado sem QEMU) ocupa a linha inteira como faixa horizontal compacta (`data-card-strip`) sem deixar 2/3 da linha vazios. Cards de 2 colunas mostram dados reais extras já devolvidos pela API (kernel, CPU e memória total em Máquina; instalados em dia em Atualizações e pendências; comandos de correção e contagem em ordem no Doctor; versão e SO dos pares no Tailscale; tema/runtime em Serviço e segurança). Primeira seção inteira visível em 1366 × 768.
- Painel em visão única sem abas de 2026-12-09 (spec 0057, DEC-006, pedido do Luiz: "ajustar o painel para ter somente o conteúdo da aba visão geral, porém remover as abas. Deixar somente o que tem em visão geral."): `DashboardPage` renderiza diretamente `PageHeader` e `HomeSections`, sem `Tabs`/`TabPanel` e sem a aba Histórico; o link antigo `/?tab=history` abre o Painel normal sem erro, `HistoryChart.tsx` e as chaves de i18n órfãs foram removidos, e o histórico detalhado com projeção permanece no módulo Máquina (`/machine`). A Home da TUI (`shared/tui/home.ts`) já não tinha abas, mantendo a paridade sem alteração na TUI.
