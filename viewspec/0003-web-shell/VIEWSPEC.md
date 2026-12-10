---
schemaVersion: "1.0.0"
scope: view
id: "0003"
slug: web-shell
title: Estrutura da aplicação
summary: Quem administra a máquina navega pelos módulos da edição com as teclas da TUI.
status: in_progress
kind: other
surface: webapp
framework: react
route: /
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-09T14:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [AppShell, AppSidebar, TopBar, PageHeader, ShortcutsDialog, ConnectionBadge, DropdownMenu, Dialog, HeaderIcon, Segmented]
relatedFiles:
  - web/src/components/shell/AppShell.tsx
  - web/src/components/shell/AppSidebar.tsx
  - web/src/components/shell/TopBar.tsx
  - web/src/components/shell/PageHeader.tsx
  - web/src/components/shell/ShortcutsDialog.tsx
  - web/src/components/shell/ConnectionBadge.tsx
  - web/src/app/modules.ts
  - web/src/features/modules/ModulePage.tsx
  - web/tests/shell.test.tsx
guideRules: [v003, l001, c002, c003, a002, r001, w003]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/in-progress/0033-web-interface-shell-dashboard/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
  - system: specsfy
    id: "0046"
    path: specs/in-progress/0046-web-tabs-submenus/spec.md
  - system: specsfy
    id: "0056"
    path: specs/review/0056-sidebar-typography/spec.md
  - system: specsfy
    id: "0073"
    path: specs/completed/0073-edition-pill-breadcrumb/spec.md
source: spec 0033 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem entrou precisa saber em que máquina e edição está, se a conexão ao vivo segue de pé, e chegar a qualquer módulo por clique ou pela mesma tecla da TUI. A casca não tem ação principal: ela leva às telas.

## Conteúdo

- Módulos da edição, na ordem da TUI: `GET /api/v1/modules` (spec 0031); títulos e descrições de `tab.<id>` e `sub.<id>`.
- Máquina, edição e versão: `GET /api/v1/system`.
- Estado da conexão ao vivo: WebSocket `/api/v1/live`.
- Docker: listado com "desabilitado" enquanto `dockerEnabled` é falso.
- Idioma e tema: escolha guardada no navegador (`sv.lang`, `sv.theme`); sem ela vale a preferência da TUI, quando o serviço a informa.
- Telas dos módulos: chegam na spec 0034; até lá cada rota mostra o título, a descrição e o comando do terminal.

## Estrutura

1. Barra lateral escura (`AppSidebar`), fixa à esquerda em altura inteira: apenas o símbolo e a marca SetupVibe no topo (sem edição embaixo, spec 0073), módulos em grupos com rótulo (Visão geral, Máquina, Rede e serviços, Sistema) na ordem da TUI, ícone, tecla e contador de pendências por item, e rodapé com a versão e o estado da atualização.
2. Faixa superior (`TopBar`): botão Menu no celular, trilha iniciada pela pill clicável da edição (`[data-edition-pill]` com ícone `edition` e link para `/settings/edition`, spec 0073) seguida de máquina e tela, conexão com o ponto e a palavra "Ao vivo", idioma, tema em três rádios e a conta.
3. Conteúdo: `PageHeader` (título em Inter 700, descrição, ações com ícone à direita) e a tela, fluida até a borda da janela, sem largura máxima.
4. Ajuda de atalhos: `ShortcutsDialog`, com as teclas do módulo antes das globais.

## Estados

- Carregando: contorno da casca com esqueleto enquanto a sessão é lida.
- Vazio: uma edição sem módulos mostra só Painel, Docker e Configurações.
- Erro: "Não foi possível falar com o serviço." com `setupvibe service status` e "Tentar de novo".
- Conexão: "Conectado", "Conectando", "Reconectando" e "Sem conexão", com símbolo, cor e palavra.

## Responsivo

- Celular (390): a barra lateral vira painel aberto pelo botão Menu e fecha ao escolher; idioma e tema saem da faixa, enquanto a pill da edição permanece visível no início do breadcrumb (`shrink-0`) e o nome da tela atual trunca se faltar espaço.
- Tablet (820): igual ao celular, com idioma, tema e edição visíveis.
- Desktop (1366, 1920 e 2560): barra lateral fixa de `--sidebar`, recolhível para ícones com o rótulo em `data-label`; o conteúdo ocupa toda a largura restante e a margem lateral cresce de 24 para 32 px a partir de 96rem.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: a barra lateral é fixa (`position: fixed`) e a faixa superior é o único elemento `sticky` da página.
- Hover e foco: cor do item em 120 ms; item ativo com `aria-current`.
- Movimento reduzido: as transições param.

## Acessibilidade

- Marcos e títulos: `banner`, `navigation` "Módulos", `main` e link "Ir para o conteúdo".
- Foco e teclado: 1 a 9 e 0 abrem módulos, `?` abre a ajuda, `Esc` fecha o diálogo e depois volta ao Painel; nada dispara em campo de texto.
- Leitor de tela: a conexão é anunciada em `role="status"`; o menu do celular é um `dialog` com nome.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c003}
- [x] Testes de componente da tela verdes em `web/tests` `#designfy-systems` {#t003}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a003}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r003}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z003}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- O estado fica `in_progress` até a conferência de ponta a ponta contra o serviço real.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Na casca: a barra lateral e a faixa superior têm nome de transição próprio (`vt-side`, `vt-top`) e ficam paradas enquanto o conteúdo troca; o marcador do item ativo desliza até o novo módulo; a edição da faixa superior fica só para leitor de tela, porque a barra lateral já a mostra sob a marca; no celular o rótulo da conta some e o ícone fica.
- Revisão de acabamento do refino (spec 0045, 2026-12-07): a trilha do topo não deixa a barra pendurada quando a tela não tem item corrente, e a tela de módulo ausente diz a frase uma vez (título da página e, na nota, a edição que não tem o módulo).
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): barra lateral com submenu: os módulos com visões (Máquina, Docker, Tailscale, Configurações) abrem o grupo no módulo ativo, cada visão é um link com endereço próprio e `aria-current="page"`, o pai fica com `aria-current="true"`, o contador e a tecla; `[` e `]` andam entre as visões ou entre as abas da página; com a barra recolhida e no celular as visões aparecem como abas sob o título (`ViewTabs`). Nenhum dado, ação, rota da API ou tecla da TUI mudou.
- Revisão das capturas de 2026-12-08 (spec 0046, DEC-011): em 1366 × 768 com um grupo aberto, a lista dos módulos rola dentro da barra, entre a marca e o rodapé da versão; a cada rota o item ativo (ou a visão aberta) é levado à vista, e um esmaecimento com seta no pé (ou no topo) mostra que há mais itens enquanto houver.
- Paleta Petróleo de 2026-12-08 (spec 0047): a casca abre no escuro quando não há escolha guardada (`sv.theme`); o modo sistema grava `data-theme` conforme o navegador e acompanha a mudança. Barra lateral e faixa superior usam os papéis novos, com o título em Inter 700 e as chaves em JetBrains Mono.
- Redesenho Hallmark da sidebar e da tipografia em 2026-12-09 (spec 0056): removida a barra esquerda fina de 2 px; o item ativo usa o marcador padrão `icon-badge` (cápsula de ícone preenchida em `bg-side-signal text-side`, contraste ≥ 6,54:1 nos 11 temas × 2 modos, com `vt-mark` preservado), com alternativas `cutout-tab` e `typo-prompt` comparadas lado a lado; `--font-display` passa para Space Grotesk (OFL 1.1, embutida em `brand/fonts/`), corpo sobe para 17 px (`1.0625rem`) e `--sidebar` para `15.5rem` (248 px).
