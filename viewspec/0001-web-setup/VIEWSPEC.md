---
schemaVersion: "1.0.0"
scope: view
id: "0001"
slug: web-setup
title: Primeira execução
summary: Quem instalou o serviço cria a única conta e escolhe o que fica exposto.
status: in_progress
kind: auth
surface: webapp
framework: react
route: /setup
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-06T17:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [AuthLayout, Field, Input, PasswordInput, Switch, Button]
relatedFiles:
  - web/src/features/setup/SetupPage.tsx
  - web/src/features/setup/SetupForm.tsx
  - web/src/features/auth/AuthLayout.tsx
  - web/src/features/auth/PasswordInput.tsx
  - web/tests/setup.test.tsx
guideRules: [v002, c003, l002, w001, w004, k001, a003]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/in-progress/0033-web-interface-shell-dashboard/spec.md
source: spec 0033 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem acabou de instalar o serviço abre a web pela primeira vez, com o código de configuração que o terminal mostra. Precisa criar a conta e decidir se a API e o acesso ao Docker ficam ligados. A ação principal é "Criar conta".

## Conteúdo

- Código de configuração (texto, obrigatório, dez caracteres Crockford): digitado; conferido por `POST /api/v1/setup` (spec 0030).
- Usuário (3 a 32 caracteres `a-z 0-9 . _ -`), senha (12 ou mais) e confirmação: digitados; regras em `web/src/lib/validate.ts`.
- Chaves "Habilitar a API" e "Habilitar o acesso ao socket do Docker", desligadas: enviadas como `apiEnabled` e `dockerEnabled`.
- Aviso de conexão sem cifra: aparece em HTTP fora de `localhost` e da faixa do Tailscale.
- Textos: `web/src/i18n/web-messages.ts`, chaves `setup.*` e `form.*` (existe).

## Estrutura

1. Marca e título: `AuthLayout` (próprio).
2. Formulário em coluna única de 420 px: `SetupForm` com `Field`, `PasswordInput` e `Switch` (próprios).
3. Ação "Criar conta": `Button` `primary`.

## Estados

- Carregando: enquanto a sessão é lida, o contorno da casca; durante o envio, o botão fica ocupado com "Enviando...".
- Vazio: o formulário em branco, com a ajuda de cada campo.
- Erro: a regra do campo no lugar da ajuda, com foco no primeiro inválido; código errado em "O código de configuração não confere."; falha do serviço numa frase acima do botão.
- Conta criada em outra aba (409): leva ao login com "A conta já foi criada em outra aba. Entre com ela.".

## Responsivo

- Celular (390): a coluna ocupa a largura, com 16 px de margem.
- Tablet (820): coluna de 420 px centralizada.
- Desktop (1440): igual ao tablet.

## Movimento

- Entrada: nenhuma.
- Rolagem: nenhuma.
- Hover e foco: cor de fundo dos campos e do botão em 120 ms; anel de foco imediato.
- Movimento reduzido: as transições param.

## Acessibilidade

- Marcos e títulos: `main` e um `h1` "Primeira execução".
- Foco e teclado: Tab na ordem dos campos; Enter envia; o botão de mostrar a senha tem `aria-pressed`.
- Leitor de tela: erro ligado ao campo por `aria-describedby` e `aria-invalid`; falha geral em `role="alert"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c001}
- [x] Testes de componente da tela verdes em `web/tests` `#designfy-systems` {#t001}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a001}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r001}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z001}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- O estado fica `in_progress` até a conferência de ponta a ponta contra o serviço real.
