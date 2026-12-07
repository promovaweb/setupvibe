---
schemaVersion: "1.0.0"
scope: view
id: "0017"
slug: web-auth-screens
title: Entrar e Primeira execução
summary: Quem chega à web sem sessão entra com o PIN de 6 dígitos ou, na primeira vez, cria o PIN com o código do terminal, numa tela dividida com o painel da marca.
status: done
kind: form
surface: webapp
framework: react
route: /login, /setup
createdAt: 2026-12-06T19:00:00-03:00
updatedAt: 2026-12-06T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [AuthLayout, BrandPanel, PinInput, LoginForm, SetupForm, Field, Input, Switch, Button]
relatedFiles:
  - web/src/features/auth/AuthLayout.tsx
  - web/src/features/auth/LoginForm.tsx
  - web/src/features/auth/LoginPage.tsx
  - web/src/features/setup/SetupForm.tsx
  - web/src/features/setup/SetupPage.tsx
  - web/src/components/auth/BrandPanel.tsx
  - web/src/components/auth/PinInput.tsx
  - web/src/features/auth/photos/index.ts
  - web/src/features/auth/photos/CREDITS.md
  - web/src/styles/app.css
  - web/tests/login.test.tsx
  - web/tests/setup.test.tsx
  - web/e2e/first-run.e2e.ts
guideRules: [v002, c001, c002, c004, y001, y002, l002, l003, f001, m002, w002, w003, k001, r001, r002, a001, a003, d002, d003]
priority: high
trackedBy:
  - system: specsfy
    id: "0037"
    path: specs/completed/0037-web-auth-screens-redesign/spec.md
source: spec 0037 do Specsfy, com design pela skill Hallmark (redesign full, escopo app) e o PIN da spec 0039
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa chega à web sem sessão e quer entrar logo: digitar o PIN e cair na tela que pediu. Na primeira vez, quer criar o PIN com o código que o terminal mostrou e decidir o que fica exposto. A tela também apresenta o produto, sem dizer nada da máquina antes da entrada.

## Conteúdo

- Painel de marca: o símbolo de `brand/logo/icon-dark.svg` com o nome "SetupVibe" em Manrope 800, a frase "O painel web desta máquina: estado, módulos e operações com plano e confirmação." e um bloco de terminal com texto fixo. Em `/setup`, `$ setupvibe service status` e a linha `Account   not created; setup code XXXXX-XXXXX`, só o formato. Em `/login`, `$ setupvibe service reset-pin`, com a legenda "Esqueceu o PIN? Troque no terminal da máquina.".
- Foto: uma de quatro fotos do Unsplash (racks, fibra, switches e cabos de rede), sorteada a cada carregamento, embutida no binário, com o crédito em texto `Foto: <autor> no Unsplash`, sem link, porque o bundle não leva endereço externo. Perfil, página e licença em `web/src/features/auth/photos/CREDITS.md`.
- Entrar: título "Entrar", a frase "Digite o PIN criado na primeira execução.", o campo "PIN de 6 dígitos" e o botão "Entrar".
- Primeira execução: título "Primeira execução", a frase dos três passos e os passos numerados: 1 Código do terminal (código de configuração), 2 PIN de entrada (PIN e confirmação), 3 Permissões (API e socket do Docker, ambos desligados), e o botão "Criar conta".
- Nenhum dado do serviço antes da entrada: nem código real, nem máquina, edição ou versão. A única chamada é a `GET /api/v1/auth/session` que já existia.

## Estrutura

1. Grade de duas colunas a partir de 60rem: painel de marca à esquerda (5 frações, fixo na altura da janela) e o formulário à direita (6 frações), numa coluna de até 420 px centrada na vertical.
2. Painel: marca no alto, frase e bloco de terminal no meio, crédito da foto embaixo.
3. Formulário: `h1`, frase, aviso de conexão sem cifra (quando houver), aviso de sessão terminada (na entrada), o formulário.
4. Primeira execução: lista ordenada de três passos, cada um um `fieldset` com `legend` ("Passo N de 3: <título>"), o número numa caixa de 32 px ligada à seguinte por uma linha.

## Estados

- Carregando: o botão em estado ocupado ("Enviando...") enquanto o pedido sai; a tela vem pronta, sem esqueleto, porque nada carrega antes da entrada.
- Vazio: as seis caixas vazias, com o cursor na primeira quando o campo tem o foco.
- Erro de PIN: "PIN incorreto.", o campo esvaziado e com o foco.
- Espera (429): "Muitas tentativas. Tente de novo em 60 s.", uma barra que encolhe e a contagem `m:ss`, campo e botão travados até o fim; depois o campo volta com o foco.
- Trava (423): "A entrada está travada por excesso de PINs errados. Libera em 15 min.", a mesma contagem e "No terminal da máquina, setupvibe service reset-pin destrava agora.".
- Erros da primeira execução: mensagem no campo com `aria-invalid` e foco no primeiro inválido; PIN fraco recusado no navegador e pelo serviço (`weak_pin`), com os dois PINs esvaziados; código errado; conta criada em outra aba (vai para a entrada com o aviso).
- Passo válido: o número vira um check no acento.
- Sucesso: a sessão abre o Painel ou a rota de `next`.

## Responsivo

- Celular (390): o painel vira uma faixa de cerca de 60 px no alto, com a mesma foto recortada, a marca e o crédito; o formulário vem logo abaixo, com o primeiro campo visível sem rolar (topo do campo de PIN a cerca de 205 px, do código a cerca de 230 px, em 844 px de altura). Frase e bloco de terminal ficam só na tela larga.
- Tablet (820): igual ao celular, com mais respiro lateral.
- Desktop (1440): as duas colunas lado a lado; o painel fica fixo enquanto a primeira execução rola.

## Movimento

- Entrada: nenhuma.
- Hover e foco: cor de borda e de texto em 120 ms; o contorno de foco aparece na hora.
- Cursor da caixa ativa pisca em passos de 1,1 s; a barra de espera encolhe por `transform`.
- Movimento reduzido: o cursor fica parado e a barra muda sem transição.

## Acessibilidade

- Marcos e títulos: `aside` do painel, `main` do formulário, um `h1` por tela.
- PIN: um só campo para o leitor de tela, rotulado "PIN de 6 dígitos", com `inputmode="numeric"`, `pattern="[0-9]*"` e `autocomplete` `current-password` (entrada) ou `new-password` (primeira execução); as caixas são `aria-hidden`. Colar o PIN inteiro funciona; Backspace volta uma caixa; o sexto dígito envia a entrada.
- Botão de mostrar e esconder o PIN com `aria-pressed` e nome "Mostrar o PIN"/"Esconder o PIN".
- Mensagens de erro, espera e trava em `role="alert"`; a contagem é visual (`aria-hidden`) para não repetir a cada segundo.
- Contraste: o véu deixa o texto do painel acima de 4,5:1 sobre qualquer das fotos (ink-2 sobre branco a 80% de véu fica acima de 5:1); o topo do painel abre a 62% só onde está a marca, texto grande.
- Alvo de 44 px no toque (regra global de `app.css`).

## Checklist

- [x] Estrutura, estados e conteúdo implementados com AuthLayout, BrandPanel, PinInput, LoginForm e SetupForm `#designfy-components` {#c017}
- [x] Testes de componente verdes em `web/tests/login.test.tsx` e `web/tests/setup.test.tsx` `#designfy-systems` {#t017}
- [x] Rótulos, campo único do PIN, foco no inválido e mensagens em `role="alert"` conferidos pelos testes `#designfy-accessibility` {#a017}
- [x] Capturas em 390 e 1440 px, claro e escuro, com os estados de PIN digitado, erro, trava e erro de validação `#designfy-responsive` {#r017}
- [x] Movimento só no cursor e na barra de espera, ambos parados em movimento reduzido `#designfy-motion` {#m017}
- [x] Revisão de ponta a ponta contra o serviço real (`bun run web/e2e/run.ts first-run`) e revisão de acabamento da Hallmark em contexto novo `#designfy-review` {#z017}

## Notas

- Escopo da Hallmark: telas de aplicação, redesign full. Sloplint antes e depois em `.hallmark/before.txt` e na saída do `--kept`; comparação em `.hallmark/compare.html`.
- O véu sobre a foto é a única exceção a superfícies planas e sem gradiente ({#f001}), registrada no guia.
