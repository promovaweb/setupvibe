---
schemaVersion: "1.0.0"
scope: view
id: "0015"
slug: web-operation
title: Operação
summary: Toda ação que muda a máquina passa por plano, confirmação, progresso e resultado.
status: in_progress
kind: other
surface: webapp
framework: react
route: /inventory
createdAt: 2026-12-06T21:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [OperationDialog, SudoPasswordField, RemoveAction, CopyCommand, Dialog, Button, Meter, StatusBadge, Field, Input, PhaseRail]
relatedFiles:
  - web/src/components/operation/OperationDialog.tsx
  - web/src/components/operation/RemoveAction.tsx
  - web/src/components/operation/useOperation.ts
  - web/src/lib/operations.ts
  - web/tests/modules/operation.test.tsx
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
source: spec 0034 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa quer ver o que o comando vai fazer antes de autorizar e acompanhar cada passo. A ação principal é Confirmar.

## Conteúdo

- Plano: `POST /api/v1/operations` sem `confirm`; a resposta traz o id do plano e os passos.
- Execução: o mesmo pedido com `confirm: true` e `plan_id`.
- Progresso: tópico `operations` e `GET /api/v1/operations/<id>` a cada 1 s, também ao reconectar.
- O comando equivalente do terminal, com "Copiar".

## Estrutura

1. Título: a ação e o alvo.
2. Trilho das quatro fases (`data-op-rail`): Plano, Confirmação, Execução e Resultado, cada uma com ícone; a atual leva `aria-current="step"` e as concluídas mostram o visto.
3. Plano: os passos numerados, o aviso da ação quando houver e o comando equivalente.
4. Rodapé do plano: "Cancelar" e "Confirmar" (ou "Confirmar remoção", em vermelho).
5. Progresso: ponto "ao vivo", contador "n de m passos", segundos decorridos, barra de passos e cada passo com símbolo e palavra; o passo em execução gira o ícone.
6. Resultado: caixa com ícone e fundo suave de sucesso ou de erro, a frase do resultado, o código de saída quando falha e "Fechar".

## Estados

- Carregando: esqueleto com o número real de colunas e linhas da tabela, com `aria-busy`.
- Vazio: plano sem passos mostra só o comando que vai rodar.
- Erro: a frase do que não carregou e "Tentar de novo", por região; uma releitura que falha mantém a última leitura na tela.
- Cheio: a tabela e, com um item aberto, o painel de detalhe.

## Responsivo

- Celular (390): a tabela rola de lado dentro da própria caixa, colunas secundárias somem, o detalhe abre como folha sobre a página. O diálogo ocupa a largura da tela menos 16 px de cada lado.
- Tablet (820): mesma disposição do celular com todas as colunas.
- Desktop (1366, 1920 e 2560): diálogo centrado de 42rem em todas as larguras; ele não cresce com a janela.

## Movimento

- Entrada: o diálogo entra com `dialog-in` e cada passo novo com `row-in` (spec 0044).
- Rolagem: nenhuma.
- Hover e foco: fundo da linha e dos botões em 120 ms.
- Movimento reduzido: o esqueleto fica parado e as barras mudam sem transição.

## Acessibilidade

- Marcos e títulos: diálogo modal com o título da ação; a remoção usa `alertdialog`.
- Foco e teclado: o foco fica preso no diálogo; Esc cancela o plano e não fecha uma execução em andamento.
- Leitor de tela: progresso com `aria-live="polite"` e resultado com `role="status"`.
- Senha do sudo (spec 0036): o campo recebe o foco quando o plano o pede e de novo depois de cada recusa; o erro fica ligado ao campo e é anunciado por `role="alert"`; Enter no campo confirma.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c015}
- [x] Testes de componente da tela verdes em `web/tests/modules` `#designfy-systems` {#t015}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a015}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r015}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T051 e T052 da spec 0034) `#designfy-review` {#z015}

## Notas

- Senha do sudo (spec 0036, T026 e T027). Quando o plano traz `plan.sudo.required` sem `passwordless`, o diálogo mostra, depois do plano e do comando, uma faixa separada por régua com o campo `Senha do sudo` (`type=password`, `autocomplete=off`, largura máxima de 24rem) e a ajuda "O serviço usa a senha só nesta execução e não a guarda". Estados: pedido; campo vazio ao confirmar ("Digite a senha do sudo."); `sudo_denied` (volta ao mesmo plano, campo vazio, "O sudo recusou a senha"); limite 429 (campo e Confirmar desabilitados, contagem de `Retry-After` em minutos ou segundos); código 13 sem senha enviada (o diálogo pede o plano de novo e mostra o campo com "O sudo pediu a senha"); serviço como root ou sudo sem senha (sem campo). Com `connection.secure` falso em `GET /api/v1/settings`, um aviso com borda de alerta fica acima do campo e orienta a usar proxy HTTPS ou Tailscale. A senha vive só no estado do diálogo até o envio, sai como `sudo_secret` da confirmação e nunca vai para a URL nem para o armazenamento do navegador.
- Capturas do campo conferidas na pré-visualização (`web/dev/preview.ts --sudo --insecure`, dados fictícios) em 1440 e 390 px: pedido, senha recusada e limite.

- Escopo da Hallmark: telas de aplicação. Tabela antes de cartão, cor só na ação principal, na seleção e no estado, estado na URL.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Na operação: o trilho das quatro fases ganhou uma barra de progresso viva (`data-rail-progress`), o passo em execução fica destacado (`data-step-current`), o resultado responde com `result-pop` ou `result-shake` e o diálogo sai com uma cópia que esmaece em 240 ms; a contagem da espera do sudo usa o relógio do instante do aviso e não mostra mais um minuto a mais (FR-011).
- Revisão de acabamento do refino (spec 0045, 2026-12-07): um plano que o comando recusou para o trilho no Plano, marcado como falha; Confirmação, Execução e Resultado ficam como não alcançados, e a linha de progresso para ali.
