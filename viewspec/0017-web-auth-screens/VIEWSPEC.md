---
schemaVersion: "1.0.0"
scope: view
id: "0017"
slug: web-auth-screens
title: Entrar e Primeira execução
summary: Quem chega à web sem sessão entra com o PIN de 6 dígitos ou, na primeira vez, cria o PIN com o código do terminal, numa moldura de terminal sobre uma foto sob uma camada preta de 75%.
status: done
kind: form
surface: webapp
framework: react
route: /login, /setup
createdAt: 2026-12-06T19:00:00-03:00
updatedAt: 2026-12-28T23:40:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [AuthLayout, PinInput, LoginForm, SetupForm, InputOTP, Switch, SwitchRow, Button, Alert]
relatedFiles:
  - web/src/features/auth/AuthLayout.tsx
  - web/src/features/auth/LoginForm.tsx
  - web/src/features/auth/LoginPage.tsx
  - web/src/features/auth/settle.ts
  - web/src/features/auth/photos/index.ts
  - web/src/features/auth/photos/CREDITS.md
  - web/src/features/setup/SetupForm.tsx
  - web/src/features/setup/SetupPage.tsx
  - web/src/components/auth/PinInput.tsx
  - web/src/components/ui/input-otp.tsx
  - web/src/components/ui/switch.tsx
  - web/src/components/ui/button.tsx
  - web/src/components/ui/alert.tsx
  - web/src/styles/app.css
  - web/tests/auth-terminal.test.tsx
  - web/tests/auth-photos.test.tsx
  - web/tests/auth-alive.test.tsx
  - web/tests/login.test.tsx
  - web/tests/setup.test.tsx
  - web/e2e/first-run.e2e.ts
guideRules: [v002, c001, c002, c004, y001, y002, l002, l003, f001, m002, w002, w003, k001, r001, r002, a001, a003, d002, d003]
priority: high
trackedBy:
  - system: specsfy
    id: "0037"
    path: specs/completed/0037-web-auth-screens-redesign/spec.md
  - system: specsfy
    id: "0040"
    path: specs/completed/0040-web-auth-compact/spec.md
  - system: specsfy
    id: "0041"
    path: specs/in-progress/0041-web-auth-alive/spec.md
  - system: specsfy
    id: "0112"
    path: specs/in-progress/0112-login-registro-terminal/spec.md
source: spec 0112, modelo Terminal aprovado pelo Luiz em 28/12/2026; substitui a tela dividida das specs 0037, 0040 e 0041
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa chega à web sem sessão e quer entrar logo: digitar o PIN e cair na tela que pediu. Na primeira vez, quer criar o PIN com o código que o terminal mostrou e escolher o que fica exposto. As duas telas têm a mesma moldura e não dizem nada da máquina antes da entrada.

## Conteúdo

- Cabeçalho: o símbolo do SetupVibe, o nome e um rótulo curto da tela, `login` ou `primeira execução`. O rótulo nunca imita um command que não existe.
- Entrar: uma frase, o PIN de 6 dígitos num prompt, a linha de estado, o botão "Entrar" e as dicas de tecla. O `h1` fica só para o leitor de tela.
- Primeira execução: título, frase e três passos numerados: código do terminal, PIN com confirmação e permissões (API e Docker, ambas desligadas).
- Rodapé: o command real que ajuda, `setupvibe service reset-pin` no login e `setupvibe service status` no registro, com o botão de copiar.
- Fundo: uma de seis fotos do Unsplash, três de servidores e três de terminais, sorteada a cada carregamento e embutida no binário. O crédito é texto, sem link. Autores e licença em `web/src/features/auth/photos/CREDITS.md`.
- Nenhum nome, endereço, edição, versão ou sistema da máquina.

## Estrutura

1. A foto ocupa a janela, sob uma camada preta de 75%, igual na foto inteira e nos temas claro e escuro.
2. Uma moldura opaca e centrada, de até 39rem, em três faixas: cabeçalho, corpo e rodapé.
3. No corpo, de cima para baixo: aviso de conexão sem cifra, aviso de sessão terminada ou de conta já criada, frase e formulário.
4. Crédito da foto no canto de baixo; em janela estreita, depois da moldura.

## Estados

- Carregando: o botão mostra "Enviando..." e a linha de estado acompanha.
- Vazio: o cursor espera no primeiro dígito.
- PIN errado: a linha de estado diz o erro, o prompt treme uma vez, o campo esvazia e recebe o foco.
- Espera (429) e trava (423): campo e botão desabilitados, com a barra e a contagem `m:ss`. Na trava o rodapé some, para o command de destravar aparecer uma vez só.
- Erros do registro: mensagem no lugar da ajuda do campo, com `aria-invalid` e foco no primeiro inválido.
- Sucesso: o botão mostra um visto e a sessão abre o Painel ou a rota pedida.
- Foto que falha: a página fica preta, sem ícone quebrado e sem crédito.
- Copiar sem permissão do navegador, como em HTTP: o command fica selecionado e o leitor de tela é avisado.

## Responsivo

- As duas telas cabem sem rolagem de 1280 x 720 a 1440 x 900, também com o aviso de conexão sem cifra.
- Em 390 x 844 o login cabe inteiro; o registro mede 1018 px e rola um pouco.
- Sem estouro horizontal em nenhuma largura, e o crédito nunca encosta na moldura.

## Movimento

- A moldura sobe e aparece uma vez, no carregamento (`enter-rise`).
- O dígito entra com um pulo curto, o PIN recusado treme uma vez, o cursor pisca e a barra de espera encolhe.
- Com movimento reduzido, tudo aparece no estado final.

## Acessibilidade

- Um `main` e um `h1` por tela. A foto fica fora da leitura.
- O PIN é um campo só para o leitor de tela, com teclado numérico; colar funciona, e o sexto dígito envia o login.
- Mostrar e esconder o PIN com `aria-pressed`. Esc limpa o campo no login.
- Erro, espera e trava em `role="alert"`; a contagem é só visual.
- Contraste do crédito: cerca de 5,9:1 no pior caso possível, texto sobre branco puro sob a camada de 75%.
- Alvo de 44 px no toque.

## Checklist

- [x] Moldura, prompt, passos e rodapé implementados nas duas telas `#designfy-components` {#c017}
- [x] Testes de componente verdes em `auth-terminal`, `login` e `setup` `#designfy-systems` {#t017}
- [x] Rótulos, foco no inválido e mensagens em `role="alert"` conferidos pelos testes `#designfy-accessibility` {#a017}
- [x] Capturas em sete larguras, claro e escuro, com os estados de erro, espera, trava e falha da foto `#designfy-responsive` {#r017}
- [x] Movimento parado com `prefers-reduced-motion` `#designfy-motion` {#m017}
- [x] Jornada `first-run` contra o serviço real, 12 de 12 `#designfy-review` {#z017}

## Notas

- A camada sobre a foto é a exceção a superfícies planas ({#f001}), registrada no guia.
- A tela dividida, o mapa dos módulos e o terminal que digitava saíram com a spec 0112.
