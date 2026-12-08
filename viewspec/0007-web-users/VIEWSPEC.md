---
schemaVersion: "1.0.0"
scope: view
id: "0007"
slug: web-users
title: Usuários
summary: Quem administra a máquina confere as contas Linux, cria um usuário e concede sudo.
status: in_progress
kind: table
surface: webapp
framework: react
route: /users
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, UserChecklist, FilterBar, DataGrid, StatusBadge, DetailPanel, Facts, CreateUserForm, GrantSudoDialog, OperationDialog, RegionState, EmptyNote, MeterRow, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/users/UsersPage.tsx
  - web/src/modules/users/AccountsGrid.tsx
  - web/src/modules/users/AccountDetail.tsx
  - web/src/modules/users/UserChecklist.tsx
  - web/src/modules/users/CreateUserForm.tsx
  - web/src/modules/users/GrantSudoDialog.tsx
  - web/tests/modules/users.test.tsx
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

A pessoa quer ver quem tem conta e sudo na máquina e preparar o usuário de trabalho. A ação principal é Criar usuário.

## Conteúdo

- Contas com UID, nome, shell, grupos e sudo, e a checklist do usuário de trabalho: `GET /api/v1/users`.
- Ficha com grupos, home, shell, regras sudo e prazos da senha: `GET /api/v1/users/<nome>`.
- Criar usuário e conceder sudo: `user create` e `user sudo` por `POST /api/v1/operations`; a senha vai em `stdin_secret` e nunca aparece no plano.
- Filtro e painéis na URL: `?q=`, `?item=`, `?new=1`.

## Estrutura

1. Cabeçalho: `PageHeader` "Usuários" com "Criar usuário" (ação principal, com ícone) e "Reler".
2. Grade fluida de dois painéis a partir de 96rem: a checklist do usuário de trabalho (`UserChecklist`, com a barra "n de m itens em ordem" e cada item com símbolo, palavra e texto) e as contas.
3. Contas: filtro de texto, contagem e a tabela (UID, nome, shell, grupos e sudo); a linha é link para a ficha.
4. Ficha à direita com "Conceder sudo".
5. Criar usuário: painel lateral com Nome, Permissão, Senha, Confirmação e Chave pública SSH; "Revisar plano".
6. Vazio: filtro sem resultado e lista sem contas usam `EmptyState`, com motivo e ação.

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: "Nenhuma conta com esse filtro." com "Limpar filtro".
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. A checklist empilha os itens.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): em 1366 a checklist fica acima das contas; a partir de 96rem os dois painéis ficam lado a lado (5fr e 7fr) e a ficha abre à direita.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Usuários"; região "Usuário de trabalho"; grade "Contas".
- Foco e teclado: `/` foca o filtro, `n` abre Criar usuário, `s` abre Conceder sudo com a ficha aberta, Enter abre a linha.
- Leitor de tela: erros dos campos ligados por `aria-describedby`; a senha usa `autocomplete="new-password"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c007}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t007}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a007}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r007}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z007}

## Notas

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Em Usuários: checklist à esquerda e contas à direita na mesma grade; linha em ordem mostra só o visto, linha pendente mostra a pílula; a tabela de contas mora dentro do cartão, com o filtro no cabeçalho.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): ao lado de uma lista longa de contas, o cartão da conferência vai até a altura da janela e acompanha a leitura (`sticky`); com poucas contas os dois cartões seguem com a mesma altura.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): duas abas: Conferência (`/users`) e Contas (`/users?tab=accounts`), com a tabela e o detalhe da conta aberta; conta aberta no endereço leva à aba Contas. Nenhum dado, ação, rota da API ou tecla da TUI mudou.
