---
schemaVersion: "1.0.0"
scope: view
id: "0007"
slug: web-users
title: Usuários
summary: Dashboard dos Usuários, grade de cartões, página dedicada de detalhes do usuário com todas as ações e página própria de novo usuário em duas colunas com FAQ.
status: in_progress
kind: dashboard
surface: webapp
framework: react
route: /users
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-09T15:10:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, UsersDashboard, SummaryStrip, Tabs, FilterBar, UserCardGrid, UserDetailPage, NewUserPage, UserCreateFaq, UserChecklist, Facts, StatusBadge, GrantSudoDialog, AlertDialog, OperationDialog, RegionState, EmptyNote, MeterRow, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/users/UsersPage.tsx
  - web/src/modules/users/UsersDashboard.tsx
  - web/src/modules/users/UserCardGrid.tsx
  - web/src/modules/users/UserDetailPage.tsx
  - web/src/modules/users/NewUserPage.tsx
  - web/src/modules/users/UserCreateFaq.tsx
  - web/src/modules/users/UserChecklist.tsx
  - web/src/modules/users/GrantSudoDialog.tsx
  - web/src/modules/users/model.ts
  - web/tests/modules/users.test.tsx
guideRules: [v002, c001, c002, c003, y001, y002, l002, l004, k001, k003, t001, t002, t003, d001, d002, d005]
priority: high
trackedBy:
  - system: specsfy
    id: "0034"
    path: specs/completed/0034-web-interface-tui-parity-modules/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/completed/0045-web-refine-hallmark/spec.md
  - system: specsfy
    id: "0046"
    path: specs/completed/0046-web-tabs-submenus/spec.md
  - system: specsfy
    id: "0060"
    path: specs/in-progress/0060-users-dashboard-pages/spec.md
source: spec 0060 do Specsfy, redesenho Hallmark no sistema de 21 temas do SetupVibe
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa quer enxergar o panorama das contas Linux da máquina em um Dashboard dos Usuários, percorrer as contas em uma grade uniforme de cartões, abrir a página completa de cada usuário para executar ações seguras e criar novas contas em página própria acompanhada de FAQ real. A ação principal é Criar usuário (`/users/new`).

## Conteúdo

- Dashboard dos Usuários e grade de contas com conferência do usuário de trabalho: `GET /api/v1/users`.
- Página do usuário (`/users/:login`) com identidade, grupos, regras sudo e prazos da senha: `GET /api/v1/users/<login>`.
- Ações registradas via `POST /api/v1/operations`: `user create` (em `/users/new`, com `stdin_secret`), `user sudo` (com ou sem senha) e `user nopasswd` (habilitar ou `--remove` com confirmação de consequência).
- Endereços: `/users` (filtro `?q=`, aba `?tab=check`), `/users/:login`, `/users/new`. Links antigos `?item=<login>` e `?new=1` redirecionam com `replace`.

## Estrutura

1. **Usuários (`/users`)**:
   - `PageHeader` "Usuários" com "Reler" e ação principal "Criar usuário" (link para `/users/new`).
   - `UsersDashboard` (`SummaryStrip` única no topo): total de contas, administradores sudo, shells interativos (ou grupo docker) e pendências da conferência, em JetBrains Mono (`num text-figure`).
   - `Tabs`: **Contas** (padrão) e **Conferência** (`?tab=check`).
   - Aba Contas: `FilterBar` (`?q=`) com contador e `UserCardGrid` (1 coluna no celular, 2 em telas médias `lg:grid-cols-2`, 3 nas largas `xl:grid-cols-3`), cada cartão com avatar de iniciais, nome, `@login`, `UID` em mono, selo sudo/estado, grupos/shell e botão **Detalhes** (`/users/<login>`).
   - Aba Conferência: `UserChecklist` com medidor e itens traduzidos.
2. **Detalhes do usuário (`/users/:login`)**:
   - `PageHeader` com nome, login, UID e selo de estado, botão **Voltar** (`/users`) e **Reler**.
   - Grade fluida 12 colunas (`xl:grid-cols-12`): coluna principal (`xl:col-span-8`) com painel de Identidade e grupos (`Facts columns`) e painel de Permissões sudo e senha (`Facts`); coluna lateral (`xl:col-span-4`) com painel de Ações (`Conceder sudo`, `Habilitar sudo sem senha`, `Remover sudo sem senha` com `AlertDialog` de consequência; mutações bloqueadas em `root`).
3. **Novo usuário (`/users/new`)**:
   - `PageHeader` "Criar usuário" com botão **Voltar** (`/users`).
   - Grade fluida 12 colunas (`xl:grid-cols-12`): formulário completo à esquerda (`xl:col-span-7`) com Nome, Permissão, Senha, Confirmação e Chave pública SSH; painel **Perguntas frequentes** à direita (`xl:col-span-5`) com 6 perguntas reais sobre criação, sudo, senha, chave SSH, grupo docker e como desfazer. Ao concluir a criação, navega para `/users/<login>`.

## Estados

- Carregando: esqueleto na forma do Dashboard e dos cartões em `/users`, e dos painéis em `/users/:login`, com `aria-busy`.
- Vazio: filtro sem resultado ou máquina sem contas usam `EmptyState` com motivo e ação; conta inexistente em `/users/:login` (404) exibe `EmptyState` com link de retorno para `/users`.
- Erro: `ErrorNote` com causa e "Tentar de novo".
- Cheio: cartões uniformes com mesma altura (`h-full`) em `/users`, ficha completa com ações em `/users/:login`, formulário e FAQ lado a lado em `/users/new`.

## Responsivo

- Celular (390 px): 1 coluna no grid de usuários, 2 colunas nos números do Dashboard, FAQ abaixo do formulário em `/users/new`, ações empilhadas em `/users/:login`, sem rolagem lateral e alvos ≥ 44 px.
- Médio (`lg`, 1024–1279 px): 2 colunas no grid de usuários.
- Desktop (`xl`, 1366 e 1920 px): no máximo 3 colunas no grid de usuários; 2 colunas (7/5) em `/users/new` e (8/4) em `/users/:login`.

## Movimento

- Entrada orquestrada uma vez por tela (`enter-rise`, passo em `--enter`), hover discreto apenas por `border-color`/`background-color` e `transform` dentro de `--dur-micro` (120 ms).
- Movimento reduzido: todas as animações e transições de entrada paradas no estado final.

## Acessibilidade

- Marcos e títulos: um `h1` por tela no `PageHeader`; `section` nomeada para o Dashboard dos Usuários; `h2` em cada painel.
- Teclado e foco: `/` foca o filtro, `n` abre `/users/new`, `u` recarrega em `/users`; erros de formulário recebem `aria-invalid`, `aria-describedby` e foco no primeiro campo inválido; remoção de `nopasswd` usa `AlertDialog` (`role="alertdialog"`).

## Checklist

- [ ] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c007}
- [ ] Testes de componente da tela verdes em `web/tests/modules/users.test.tsx` `#designfy-systems` {#t007}
- [ ] Marcos, rótulos, foco e teclado conferidos pelos testes `#designfy-accessibility` {#a007}
- [ ] Capturas em 390, 1366 e 1920 px, Marinho escuro e claro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r007}
- [ ] Varredura `sloplint` sem `FAIL` `#designfy-review` {#z007}

## Notas

- Redesenho Hallmark de 2026-12-09 (spec 0060, pedido do Luiz: "Usuários deve ter um Dashboard dos Usuários, listar em grid, criar uma página de detalhes do usuário com todas as ações. A tela de novo usuário deve ter página própria, tela inteira, 2 colunas, uma pro form e outra de FAQ."): mantém os 21 temas por tokens (Marinho padrão), Space Grotesk nos títulos, Inter no texto e JetBrains Mono nos números, sem criar rotas novas de API nem alterar `modules.ts`.
