---
schemaVersion: "1.0.0"
scope: view
id: "0002"
slug: web-login
title: Entrar
summary: A pessoa dona da conta entra e volta à rota que tinha pedido.
status: in_progress
kind: auth
surface: webapp
framework: react
route: /login
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-06T17:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [AuthLayout, Field, Input, PasswordInput, Button]
relatedFiles:
  - web/src/features/auth/LoginPage.tsx
  - web/src/features/auth/LoginForm.tsx
  - web/src/features/auth/useSession.ts
  - web/src/app/state.tsx
  - web/tests/login.test.tsx
guideRules: [w002, w004, k001, a003, t002]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/in-progress/0033-web-interface-shell-dashboard/spec.md
source: spec 0033 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem tem a conta abre a web sem sessão, ou a sessão terminou no meio do uso. Precisa entrar e voltar ao lugar onde estava. A ação principal é "Entrar".

## Conteúdo

- Usuário e senha: digitados; `POST /api/v1/auth/login` (spec 0030).
- Rota de retorno: parâmetro `next`, aceito só quando é um caminho da web (`safeNext`).
- Avisos: "Sua sessão terminou. Entre de novo." e o da conta criada em outra aba.
- Espera depois de `429`: os segundos do cabeçalho `Retry-After`.

## Estrutura

1. Marca e título: `AuthLayout` (próprio).
2. Aviso de sessão terminada, quando houver.
3. Formulário: `LoginForm` (próprio).
4. Ação "Entrar": `Button` `primary`.

## Estados

- Carregando: botão ocupado com "Enviando...".
- Vazio: os dois campos em branco.
- Erro: "Usuário ou senha inválidos." para qualquer credencial errada, com o campo de senha esvaziado e focado; "Muitas tentativas. Tente de novo em N s." com o botão desabilitado até o fim da espera.
- Sessão perdida (401 ou fechamento 4401 do WebSocket): o socket fecha, os dados saem da memória e o login guarda a rota.

## Responsivo

- Celular (390): coluna na largura da tela.
- Tablet (820): coluna de 420 px.
- Desktop (1440): coluna de 420 px.

## Movimento

- Entrada: nenhuma.
- Rolagem: nenhuma.
- Hover e foco: cor em 120 ms; foco imediato.
- Movimento reduzido: as transições param.

## Acessibilidade

- Marcos e títulos: `main` e `h1` "Entrar".
- Foco e teclado: depois do erro o foco vai ao campo de senha.
- Leitor de tela: erro em `role="alert"`; aviso de sessão em `role="status"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c002}
- [x] Testes de componente da tela verdes em `web/tests` `#designfy-systems` {#t002}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a002}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r002}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z002}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- O estado fica `in_progress` até a conferência de ponta a ponta contra o serviço real.
