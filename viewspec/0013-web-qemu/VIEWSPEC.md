---
schemaVersion: "1.0.0"
scope: view
id: "0013"
slug: web-qemu
title: QEMU
summary: Quem usa a Omarchy cria, inicia, para e remove máquinas virtuais.
status: in_progress
kind: table
surface: webapp
framework: react
route: /qemu
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, HostLine, FilterBar, VmGrid, VmDetail, VmActions, VmActionForm, DataGrid, DropdownMenu, StatusBadge, DetailPanel, Facts, CopyCommand, OperationDialog, RegionState, EmptyNote, Panel, Distribution, MeterRow, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/qemu/QemuPage.tsx
  - web/src/modules/qemu/HostLine.tsx
  - web/src/modules/qemu/VmGrid.tsx
  - web/src/modules/qemu/VmDetail.tsx
  - web/src/modules/qemu/VmActions.tsx
  - web/src/modules/qemu/VmActionForm.tsx
  - web/tests/modules/qemu.test.tsx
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

A pessoa quer ver as VMs e agir sobre uma delas. A ação principal é Criar VM.

## Conteúdo

- VMs, ISOs em cache e a checagem do host: `GET /api/v1/qemu`.
- Ações: `qemu vm create|start|stop|eject|provision|remove`, `qemu init` e `qemu iso fetch` por `POST /api/v1/operations`.
- Console: só o comando para o terminal, com "Copiar".
- Filtro e VM aberta na URL: `?q=`, `?vm=`.

## Estrutura

1. Cabeçalho: `PageHeader` "QEMU" com "Criar VM" (principal, com ícone) e "Reler".
2. Grade fluida de dois painéis: Host (KVM, ferramentas que faltam ou o comando `init`) e "Máquinas e reserva" (`Distribution` das VMs em execução e paradas e três barras, vCPUs, memória e disco reservados sobre o que o host tem).
3. Filtro de texto.
4. Tabela: nome, estado, vCPUs e memória, com o menu de ações da linha, cada ação com ícone.
5. Detalhe à direita: fase, vCPUs, memória, ISO, disco, PID e porta SSH.
6. Ação com campos: painel lateral com os campos e o aviso da ação; "Revisar plano".
7. Vazio: sem VM e filtro sem resultado usam `EmptyState`, com motivo e a ação ("Criar VM" ou "Limpar filtro").

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: "Nenhuma VM." com "Criar VM".
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. O menu de ações fica na última coluna, sempre visível.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): Host e "Máquinas e reserva" lado a lado a partir de 80rem (5fr e 7fr); tabela em largura total com o detalhe à direita.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "QEMU"; grade "Máquinas virtuais".
- Foco e teclado: `/` foca o filtro, `u` relê; o menu da linha abre com Enter e fecha com Esc.
- Leitor de tela: estado com palavra; o aviso de apagar o disco está no plano antes da confirmação.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c013}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t013}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a013}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r013}
- [ ] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z013}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No QEMU: host e resumo na mesma linha (5 e 7 colunas); as máquinas ficam em um cartão com o filtro e a tabela.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): faixa de resumo com as máquinas ligadas e paradas e o que elas reservam do host, e duas abas: Máquinas virtuais e Host (`/qemu?tab=host`). Nenhum dado, ação, rota da API ou tecla da TUI mudou.
