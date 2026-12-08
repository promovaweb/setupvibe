---
schemaVersion: "1.0.0"
scope: view
id: "0016"
slug: web-update-notice
title: Faixa de atualização
summary: Quem administra a máquina fica sabendo, em qualquer tela autenticada, que há versão nova, que o serviço precisa reiniciar ou que a aba precisa recarregar.
status: done
kind: component
surface: webapp
framework: react
route: "* (toda tela autenticada)"
createdAt: 2026-12-06T21:30:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [UpdateBanner, Button, CopyCommand]
relatedFiles:
  - web/src/components/update/UpdateBanner.tsx
  - web/src/lib/update.ts
  - web/src/app/state.tsx
  - web/src/components/shell/AppShell.tsx
  - web/tests/update-notice.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0038"
    path: specs/completed/0038-web-update-notice/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
source: spec 0038 do Specsfy
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa precisa saber o próximo passo de uma atualização sem abrir a tela Sobre nem a TUI: atualizar o binário, reiniciar o serviço ou recarregar a aba.

## Conteúdo

- Estado 1, versão publicada: "Nova versão X disponível", o link "Ver o changelog" e o instalador do README para copiar (`update.installCommand`).
- Estado 2, binário novo no disco: "SetupVibe X instalado; reinicie o serviço para usar a versão nova" e o command de reinício para copiar (`update.installed.restartCommand`), com a dica de systemd ou de `service run`.
- Estado 3, serviço já reiniciado: "A interface foi atualizada para X" e o botão Recarregar.
- Textos em `shared/tui/i18n.ts` (`upd.*`), os mesmos da TUI, em pt-BR e en.

## Estrutura

1. Faixa em largura total no topo de `main`, acima do conteúdo, com borda inferior `rule` e fundo `raised`.
2. Linha 1: ícone (acento; aviso no reinício), título em `text-sm` médio, link do changelog e o botão Dispensar aviso (ícone, à direita) ou o botão Recarregar (primário).
3. Linha 2 (estados 1 e 2): a dica em `text-xs` `ink-2` e o `CopyCommand` em largura total.
4. Redesenho (spec 0044): a faixa usa a superfície `raised`, o ícone do estado à esquerda e os botões com ícone; o conteúdo e as ações são os mesmos.

## Estados

- Nenhum: a faixa não existe no DOM (sem rede, versão desconhecida, nada novo, antes do login).
- Versão publicada: descartável por versão (`sv.update.dismissed`).
- Reinício: descartável por versão (`sv.update.restartDismissed`); tem prioridade sobre a versão publicada.
- Recarga: sem descarte; a página só recarrega pelo botão.
- Carregando e erro: não se aplicam; a faixa só aparece com dado válido e uma releitura que falha mantém a faixa como estava.

## Responsivo

- Celular (390): o título quebra em várias linhas, o botão de descarte fica ao lado, o command ocupa a linha inteira e quebra em qualquer caractere; nenhuma rolagem lateral.
- Tablet (820): título e ações numa linha, command abaixo.
- Desktop (1366, 1920 e 2560): a faixa ocupa toda a largura do conteúdo, com as mesmas margens laterais das telas.

## Movimento

- Entrada: a faixa aparece no lugar, sem animar altura.
- Hover e foco: só a cor dos botões e do link, pela transição de 120 ms do `Button`.
- Movimento reduzido: nada muda, porque nada anima.

## Acessibilidade

- Região `role="status"` com `aria-live="polite"`: a mudança é anunciada sem roubar o foco.
- Foco e teclado: link, Copiar, Dispensar aviso e Recarregar, na ordem do DOM, com o contorno global de `:focus-visible`.
- Leitor de tela: o botão de descarte tem nome acessível ("Dispensar aviso"); a cópia é anunciada pelo `CopyCommand`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c016}
- [x] Testes de componente verdes em `web/tests/update-notice.test.tsx` `#designfy-systems` {#t016}
- [x] Papel, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a016}
- [x] Capturas em 390 e 1440 px revisadas contra o serviço de teste (T020 da spec 0038) `#designfy-responsive` {#r016}
- [x] Revisão no navegador contra o serviço de teste com dois binários `#designfy-review` {#z016}

## Notas

- A faixa fica dentro de `main` para não empurrar a barra lateral fixa (DEC-005 da spec 0038).
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. No aviso de atualização: sem mudança de conteúdo; segue a casca e os tokens de movimento do refino.
