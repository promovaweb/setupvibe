---
schemaVersion: "1.0.0"
scope: view
id: "0014"
slug: web-docker
title: Docker
summary: Quem administra a máquina vê contêineres, serviços, redes, volumes e imagens e age sobre eles.
status: in_progress
kind: table
surface: webapp
framework: react
route: /docker
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Tabs, ContainersGrid, ServicesGrid, NetworksGrid, VolumesGrid, ImagesGrid, DockerUnavailable, DataGrid, DropdownMenu, StatusBadge, OperationDialog, RemoveAction, RegionState, EmptyNote, Panel, Distribution, Meter, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/docker/DockerPage.tsx
  - web/src/modules/docker/ContainersGrid.tsx
  - web/src/modules/docker/ServicesGrid.tsx
  - web/src/modules/docker/NetworksGrid.tsx
  - web/src/modules/docker/VolumesGrid.tsx
  - web/src/modules/docker/ImagesGrid.tsx
  - web/src/modules/docker/DockerUnavailable.tsx
  - web/tests/modules/docker.test.tsx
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

A pessoa quer saber o que roda no Docker, quanto ocupa e parar ou remover o que não serve. A ação principal está na linha: Parar, Iniciar, Reiniciar, Remover.

## Conteúdo

- As cinco coleções: `GET /api/v1/docker/{containers,services,networks,volumes,images}`, relidas a cada 5 s com a aba aberta.
- Ações: `docker container start|stop|restart|remove`, `docker image|volume|network remove` por `POST /api/v1/operations`.
- Acesso desligado: nenhuma chamada às rotas do Docker. Socket ausente: plano de `install docker`.
- Aba na URL: `?tab=`.

## Estrutura

1. Cabeçalho: `PageHeader` "Docker", com "Reler".
2. Abas num cartão: Contêineres, Serviços, Redes, Volumes e Imagens, cada uma um link com ícone.
3. "Resumo desta lista": `Distribution` das linhas da aba (contêineres em execução e parados, volumes medidos, imagens em uso) e as somas que a tabela já mostra (CPU, memória, tamanho).
4. Uma tabela por aba, com a coluna ID, a CPU em medidor e o menu de ações da linha, cada verbo com ícone.
5. Indisponível e coleção vazia: `EmptyState` com o motivo e a ação (Configurações, Instalar ou Reler).

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: "Nenhum contêiner." com o comando `docker run` em texto, sem executar; frase própria em cada coleção.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. As abas rolam de lado dentro da faixa.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): abas, resumo e tabela em largura total; o resumo põe a distribuição e as somas lado a lado.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Docker"; navegação "Coleções" com `aria-current` na aba aberta.
- Foco e teclado: `s` para, `S` inicia, `R` reinicia e `x` remove a linha em foco, como na TUI.
- Leitor de tela: estado com palavra; tamanhos com a hora da medição.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c014}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t014}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a014}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r014}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z014}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No Docker: as colunas de data mostram o dia (`dd/mm/aaaa`) em uma linha, com data e hora no `title`; nome e tags absorvem a sobra de largura.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): as tabelas cabem na largura sem rolagem lateral de 390 a 2560 px: ID entra a partir de 96rem, Situação e Criação a partir de 120rem (`roomy` do DataGrid), nomes, imagens e tags longos são cortados com reticências e mostram o texto inteiro no `title`.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): cada coleção é uma visão filha na barra lateral (`/docker`, `/docker/services`, `/docker/networks`, `/docker/volumes`, `/docker/images`); `/docker?tab=` redireciona; uma faixa de resumo e a tabela com até seis colunas, e o resto (ID, situação, criação) no detalhe da linha (`RowDetail`). Nenhum dado, ação, rota da API ou tecla da TUI mudou.
