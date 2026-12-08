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
updatedAt: 2026-12-07T23:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [AuthLayout, BrandPanel, ModuleMap, Terminal, useLoops, PinInput, LoginForm, SetupForm, Field, Input, Label, InputOTP, Switch, SwitchRow, Button, Card, Alert]
relatedFiles:
  - web/src/features/auth/AuthLayout.tsx
  - web/src/features/auth/LoginForm.tsx
  - web/src/features/auth/LoginPage.tsx
  - web/src/features/setup/SetupForm.tsx
  - web/src/features/setup/SetupPage.tsx
  - web/src/components/auth/BrandPanel.tsx
  - web/src/components/auth/PinInput.tsx
  - web/src/components/auth/ModuleMap.tsx
  - web/src/components/auth/Terminal.tsx
  - web/src/features/auth/useLoops.ts
  - web/src/features/auth/settle.ts
  - web/src/components/ui/button.tsx
  - web/src/features/auth/photos/index.ts
  - web/src/features/auth/photos/CREDITS.md
  - web/src/styles/app.css
  - web/components.json
  - web/src/components/ui/input-otp.tsx
  - web/src/components/ui/switch.tsx
  - web/src/components/ui/card.tsx
  - web/src/components/ui/alert.tsx
  - web/tests/login.test.tsx
  - web/tests/setup.test.tsx
  - web/tests/auth-alive.test.tsx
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
source: spec 0037 do Specsfy, com design pela skill Hallmark (redesign full, escopo app) e o PIN da spec 0039; compactada pela spec 0040 (ajuste no sistema do projeto, shadcn/ui e ReUI); viva pela spec 0041 (Hallmark, redesign full: mapa dos módulos, terminal que digita, microinterações com `motion`, entrada orquestrada e pausa dos laços)
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa chega à web sem sessão e quer entrar logo: digitar o PIN e cair na tela que pediu. Na primeira vez, quer criar o PIN com o código que o terminal mostrou e decidir o que fica exposto. A tela também apresenta o produto, sem dizer nada da máquina antes da entrada.

## Conteúdo

- Painel de marca (spec 0041): o símbolo de `brand/logo/icon-dark.svg` com o nome "SetupVibe" em Inter 700 (spec 0047) e, ao lado, uma linha de sinal ilustrativa sem número nem eixo; a frase "Estado, módulos e operações desta máquina."; o mapa dos módulos (o nó central `setupvibe service` e os oito módulos do produto em volta, Máquina, Inventário, Usuários, Docker, Tailscale, QEMU, Logs e Doctor, com os ícones e os nomes do menu, ligados por linhas finas que um pulso percorre na sua vez); um bloco de terminal com texto fixo, digitado caractere a caractere; o crédito da foto e o botão "Pausar animação". Grade fina atrás do formulário e varredura sobre a foto. Em `/setup`, `$ setupvibe service status` e a linha `Account   not created; setup code XXXXX-XXXXX`, só o formato. Em `/login`, o comentário `# esqueceu o PIN?` e `$ setupvibe service reset-pin`, sem legenda abaixo do bloco (spec 0040).
- Foto: uma de quatro fotos do Unsplash (racks, fibra, switches e cabos de rede), sorteada a cada carregamento, embutida no binário, com o crédito em texto `Foto: <autor> no Unsplash`, sem link, porque o bundle não leva endereço externo. Perfil, página e licença em `web/src/features/auth/photos/CREDITS.md`.
- Entrar: título "Entrar", a frase "Digite o PIN criado na primeira execução.", o campo "PIN de 6 dígitos" e o botão "Entrar".
- Primeira execução: título "Primeira execução", a frase "Três passos criam o único acesso desta máquina." e os passos numerados: 1 Código do terminal (código de configuração, ajuda "Mostrado por setupvibe service status", com o comando em `<code>` na face mono e a linha única preservada), 2 PIN de entrada (PIN e confirmação, ajuda "Sem repetições, sequências ou PINs comuns"), 3 Permissões ("Habilitar a API" e "Habilitar o Docker", ambos desligados, cada um com uma descrição de uma linha), e o botão "Criar conta". Toda ajuda cabe numa linha de 14 px (até 52 caracteres).
- Nenhum dado do serviço antes da entrada: nem código real, nem máquina, edição ou versão. A única chamada é a `GET /api/v1/auth/session` que já existia.

## Estrutura

1. Grade de duas colunas a partir de 60rem: painel de marca à esquerda (2 frações, 40%, fixo na altura da janela) e o formulário à direita (3 frações), numa coluna de até 25rem (400 px) centrada na vertical, dentro de um cartão (`Card` do shadcn/ui na composição do ReUI `c-card-12`) com borda `rule`, superfície `paper-2` e 24 px de padding (20 px em janela mais baixa que 44rem).
2. Painel: marca com a linha de sinal no alto e a frase logo abaixo; o mapa no meio, a única parte que encolhe numa janela baixa (quadrado de até 26rem, nomes somem abaixo de 15rem de altura, some antes de a página rolar); o terminal, o crédito da foto e o botão de pausa embaixo (spec 0041).
3. Formulário: `h1`, frase, aviso de conexão sem cifra (quando houver), aviso de sessão terminada (na entrada), o formulário.
4. Primeira execução: lista ordenada de três passos com 16 px entre eles, cada um um `fieldset` com `legend` ("Passo N de 3: <título>", o prefixo só para leitor de tela); o número fica numa caixa discreta de 20 px fora da `legend`, sem linha entre os passos.
5. Escala: título de 22,8 px (`text-2xl`, Inter 700, spec 0047), legenda de passo de 16 px, rótulo de 14 px médio, ajuda de 14 px em `ink-2`, campo de 40 px no código e 36 px nos demais, slots do PIN quadrados que dividem a largura do campo, de 40 a 52 px cada (47 a 48 px na primeira execução, 52 px na entrada), com espaço igual entre eles, switch de 20 x 36 px e botão principal de 40 px. Monoespaçada só no código e no terminal.
6. Permissões: linhas `SwitchRow` (composição do ReUI `c-field-10`), ícone de 28 px, rótulo e descrição à esquerda e o switch à direita, com um visto no polegar quando ligado (spec 0041).
7. Primeira execução: o trilho dos passos à esquerda dos números se preenche com os passos válidos (`data-progress` 0 a 2), em tinta, não em acento (spec 0041).

## Estados

- Carregando: o botão em estado ocupado ("Enviando...", com spinner que para em movimento reduzido) enquanto o pedido sai; a tela vem pronta, sem esqueleto, porque nada carrega antes da entrada.
- Vazio: as seis caixas vazias, com o cursor na primeira quando o campo tem o foco.
- Erro de PIN: "PIN incorreto.", as caixas tremem uma vez, o campo esvaziado e com o foco.
- Espera (429): "Muitas tentativas. Tente de novo em 60 s.", uma barra que encolhe e a contagem `m:ss`, campo e botão travados até o fim; depois o campo volta com o foco.
- Trava (423): "A entrada está travada por excesso de PINs errados. Libera em 15 min.", a mesma contagem e "No terminal da máquina, setupvibe service reset-pin destrava agora.".
- Erros da primeira execução: mensagem logo abaixo do campo, com `aria-invalid` e foco no primeiro inválido; a mensagem some assim que o campo muda; PIN fraco recusado no navegador e pelo serviço (`weak_pin`), com os dois PINs esvaziados; código errado; conta criada em outra aba (vai para a entrada com o aviso).
- Passo válido: o número vira um check em tinta (`ink`); o acento fica só no botão principal e no foco (spec 0040).
- Sucesso: o botão mostra um visto por 450 ms (nenhuma espera em movimento reduzido) e a sessão abre o Painel ou a rota de `next`.
- Laços pausados: pelo botão "Pausar animação" (`aria-pressed="true"`) ou com a aba oculta, a raiz marca `data-loops="paused"` e pulsos, sinal, varredura e cursor param onde estão.
- Movimento reduzido: a raiz marca `data-motion="reduced"` e a tela aparece no estado final.

## Responsivo

- Celular (390): o painel vira uma faixa de cerca de 52 px no alto, com a mesma foto recortada, a marca e o crédito; o formulário vem logo abaixo, sem o cartão, e cabe inteiro em 844 px (botão "Criar conta" a 654 px, "Entrar" a 282 px). Frase e bloco de terminal ficam só na tela larga.
- Tablet (820): igual ao celular, com mais respiro lateral.
- Notebook (1280 x 720, 1366 x 768 e 1366 x 657 com a barra do navegador): as duas telas cabem sem rolagem, com pelo menos 40 px abaixo do botão principal (medido pela jornada `first-run`, spec 0040).
- Desktop (1440 e 1920): as duas colunas lado a lado; a coluna do formulário fica em 400 px e centrada, sem crescer com a janela.

## Movimento

- Entrada (spec 0041, DEC-006): uma revelação orquestrada, uma vez, no carregamento: marca, frase, mapa, terminal e a coluna do formulário sobem 10 px e aparecem nessa ordem, 90 ms entre eles, em 560 ms cada (`enter-rise`, `sv-enter`). É pedido explícito do Luiz e prevalece sobre a regra de tela de aplicação da Hallmark (sem revelação na carga). O conteúdo está na página desde o início; só a opacidade e a posição se movem.
- Laços do painel (spec 0041): um pulso por ligação do mapa a cada 0,5 s (volta de 4 s), anel de chegada em cada nó e anel do serviço por volta; linha de sinal que corre para a esquerda; faixa de luz da varredura em 9 s; cursor de bloco do terminal. Todos por `transform` e `opacity` e todos pausam pelo botão e pela aba oculta (`animation-play-state`). Abaixo de 60rem nada do painel fica em laço.
- Terminal: cada caractere aparece por `opacity` a 42 ms do anterior; a resposta vem um instante depois.
- Formulário (spec 0041): brilho de foco por `--color-glow`; o dígito entra na caixa com um pulo (`pin-pop`); as seis caixas respondem juntas com o PIN completo; o PIN recusado treme a linha uma vez (`pin-shake`); o trilho dos passos se preenche por `motion/react-mini` (Web Animations, sem `<style>`); o botão tem repouso, hover, pressionado, ocupado e sucesso com visto.
- Hover e foco: cor de borda e de texto em 120 ms; o contorno de foco aparece na hora; com foco de teclado, o anel do PIN contorna a linha inteira e a caixa ativa ganha a borda e o brilho de foco.
- Cursor da caixa ativa pisca em passos de 1,1 s; a barra de espera encolhe por `transform`; o spinner do botão ocupado gira por `transform`.
- Movimento reduzido: nada sobe, pulsa, digita, pisca, varre, pula ou treme; a tela aparece no estado final e os laços ficam parados.

## Acessibilidade

- Marcos e títulos: `aside` do painel, `main` do formulário, um `h1` por tela.
- PIN: um só campo para o leitor de tela, rotulado "PIN de 6 dígitos", com `inputmode="numeric"`, `pattern="[0-9]*"` e `autocomplete` `current-password` (entrada) ou `new-password` (primeira execução); as caixas são `aria-hidden`. Colar o PIN inteiro funciona; Backspace volta uma caixa; o sexto dígito envia a entrada.
- Botão de mostrar e esconder o PIN com `aria-pressed` e nome "Mostrar o PIN"/"Esconder o PIN".
- Mensagens de erro, espera e trava em `role="alert"`; a contagem é visual (`aria-hidden`) para não repetir a cada segundo.
- Contraste: o véu deixa o texto do painel acima de 4,5:1 sobre qualquer das fotos (ink-2 sobre branco a 80% de véu fica acima de 5:1); o topo do painel abre a 62% só onde está a marca, texto grande.
- Alvo de 44 px no toque (regra global de `app.css`; o switch amplia a área por um pseudo-elemento).
- Switch: `role="switch"` com `aria-checked`, nome pelo rótulo (`aria-labelledby`) e a descrição por `aria-describedby`.
- Contraste (spec 0040): texto secundário `ink-2` sobre o cartão a 7,6:1 (claro) e 9,5:1 (escuro); erro a 5,4:1 e 8,8:1; borda dos campos acima de 3:1 nos dois temas.
- CSP: o `input-otp` não cria `<style>`; as regras dele ficam em `app.css` (spec 0040, DEC-002). A biblioteca `motion` entra pela entrada `motion/react-mini`, que anima por Web Animations e não injeta estilo (spec 0041).
- Mapa (spec 0041): uma figura `role="img"` nomeada pela lista dos oito módulos, sem dígito nem dado da máquina; os nós não são links. Texturas, linha de sinal, pulsos e cursor são `aria-hidden` e não pegam clique.
- Terminal (spec 0041): `pre` com o nome "Terminal da máquina" e o comando inteiro no DOM desde o início; a digitação só revela.
- Pausa (spec 0041, WCAG 2.2.2): botão "Pausar animação" com ícone, nome e `aria-pressed`, alvo de 44 px; a aba oculta também pausa.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com AuthLayout, BrandPanel, PinInput, LoginForm e SetupForm `#designfy-components` {#c017}
- [x] Testes de componente verdes em `web/tests/login.test.tsx` e `web/tests/setup.test.tsx` `#designfy-systems` {#t017}
- [x] Rótulos, campo único do PIN, foco no inválido e mensagens em `role="alert"` conferidos pelos testes `#designfy-accessibility` {#a017}
- [x] Capturas em 390 e 1440 px, claro e escuro, com os estados de PIN digitado, erro, trava e erro de validação `#designfy-responsive` {#r017}
- [x] Movimento só no cursor e na barra de espera, ambos parados em movimento reduzido `#designfy-motion` {#m017}
- [x] Revisão de ponta a ponta contra o serviço real (`bun run web/e2e/run.ts first-run`) e revisão de acabamento da Hallmark em contexto novo `#designfy-review` {#z017}
- [x] Painel vivo, terminal que digita, microinterações, entrada orquestrada, pausa e movimento reduzido da spec 0041 conferidos em `web/tests/auth-alive.test.tsx` e nas capturas `#designfy-motion` {#m017b}

## Notas

- Escopo da Hallmark: telas de aplicação, redesign full. Sloplint antes e depois em `.hallmark/before.txt` e na saída do `--kept`; comparação em `.hallmark/compare.html`.
- Spec 0040: ajuste dentro do sistema do projeto (sem tema novo), com sloplint de 0 FAIL nas duas rotas. Medidas antes e depois no relatório da spec.
- Spec 0041: redesign full pela Hallmark (assinatura: o mapa dos módulos); sloplint, finish review e medidas no relatório da spec.
- O véu sobre a foto é a única exceção a superfícies planas e sem gradiente ({#f001}), registrada no guia.
- Paleta Petróleo de 2026-12-08 (spec 0047): painel `veil-*` no preto da barra lateral, marca e sinal no menta do acento, campos com a borda `rule-strong`; grade, tamanhos e alvos de altura das specs 0040 e 0041 sem mudança.
