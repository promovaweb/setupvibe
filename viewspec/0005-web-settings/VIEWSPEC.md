---
schemaVersion: "1.0.0"
scope: view
id: "0005"
slug: web-settings
title: Configurações
summary: A pessoa dona da conta troca o PIN, liga ou desliga acessos, escolhe o tema de cores da máquina entre vinte e uma paletas, gera ou revoga segredos e escolhe a edição padrão.
status: done
kind: settings
surface: webapp
framework: react
route: /settings
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-09T15:50:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Panel, PinForm, AccessToggles, PalettePicker, Switch, SecretCard, SecretRevealDialog, EditionCard, AlertDialog, Dialog, HeaderIcon, StatusBadge]
relatedFiles:
  - web/src/features/settings/SettingsPage.tsx
  - web/src/features/settings/PinForm.tsx
  - web/src/features/settings/pin-messages.ts
  - web/src/features/settings/pin-api.ts
  - web/src/features/settings/AccessToggles.tsx
  - web/src/features/settings/PalettePicker.tsx
  - web/src/features/settings/SecretCard.tsx
  - web/src/features/settings/SecretRevealDialog.tsx
  - web/src/features/settings/EditionCard.tsx
  - web/tests/settings.test.tsx
  - web/tests/secrets.test.tsx
  - web/tests/color-themes.test.tsx
guideRules: [w001, w004, c001, c002, c004, c005, k002, k003, t001, t002, t003, a001, a003]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/completed/0033-web-interface-shell-dashboard/spec.md
  - system: specsfy
    id: "0039"
    path: specs/completed/0039-web-pin-login/spec.md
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
    id: "0055"
    path: specs/completed/0055-color-themes/spec.md
source: spec 0033 do Specsfy, evoluída pelas specs 0039, 0044, 0045, 0046 e 0055 (temas de cor)
captures:
  - "2026-12-09-settings-appearance-390-1366-1920-dark-light"
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem administra a instalação entra aqui para mudar o que ela expõe e a aparência da máquina. Cada visão tem a sua ação principal: "Trocar PIN" e as duas chaves de acesso (`/settings`), "Gerar chave" e "Gerar URL" (`/settings/secrets`), escolher o tema de cores entre vinte e uma paletas (`/settings/appearance`) e "Salvar" a edição padrão (`/settings/edition`).

## Conteúdo

- PIN atual, novo PIN e confirmação, cada um com 6 dígitos: `POST /api/v1/settings/pin` com `{ currentPin, newPin }` (spec 0039, que substituiu a senha da spec 0030).
- API, acesso ao socket do Docker e tema de cores da máquina (`palette`): `GET` e `PATCH /api/v1/settings`.
- Aparência (`/settings/appearance`): grupo de rádios com os vinte e um temas de cor (`marinho` padrão, `petroleo`, `marca` exibido como SetupVibe, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade` e `linho`), cada cartão com amostra de quatro faixas desenhada apenas por tokens sob `data-palette="<id>"` (papel, cartão, acento do botão e estado de sucesso), nome, descrição curta, selo "Padrão" no Marinho e marcador "Ativo" no escolhido; nota curta explicando que o modo escuro/claro/sistema da barra superior continua independente e que a escolha vale para web e TUI desta máquina.
- Chave da API: prefixo, criação e último uso; `POST` e `DELETE /api/v1/settings/api-key`.
- URL do MCP: `GET`, `POST` e `DELETE /api/v1/settings/mcp-url`.
- Edição do serviço e edição padrão: `GET /api/v1/system`; salvar roda o command `edition set` por `POST /api/v1/operations` (spec 0031).

## Estrutura

1. Cabeçalho: `PageHeader` "Configurações" com `ViewTabs` no celular e com a barra lateral recolhida.
2. Quatro visões filhas na barra lateral:
   - Acesso (`/settings`): PIN (`#pin`, `PinForm` com três campos mascarados de 6 dígitos) e Acessos (`#acessos`, `AccessToggles` em `SwitchRow`, com confirmação).
   - Segredos (`/settings/secrets`): dois `SecretCard` lado a lado (`#segredos`), cada um com a pílula "Ativa" ou "Sem chave".
   - Edição (`/settings/edition`): `EditionCard` (`#edicao`) com o plano num diálogo.
   - Aparência (`/settings/appearance`): painel de largura fluida (`#aparencia`) com `PalettePicker` em grade responsiva de cartões clicáveis para os vinte e um temas; `/settings#aparencia` redireciona com `replace` para `/settings/appearance`.
3. As âncoras e os nomes das seções anteriores não mudaram.

## Estados

- Carregando: esqueletos na forma das linhas da visão.
- Vazio: "Nenhuma gerada." em cada segredo; com a API desligada, "Ligue a API para gerar uma chave." e a chave existente continua revogável. Na Aparência nunca há vazio: sem preferência salva, Marinho vem selecionado como padrão.
- Erro: "Não foi possível carregar as Configurações." com "Tentar de novo"; PIN atual errado (`invalid_current_pin`) no próprio campo; PIN fraco (`weak_pin`), fora do formato, igual ao atual ou confirmação diferente no campo do novo PIN ou da confirmação, sem chamar a API; entrada travada (423 `login_locked`) com os minutos de espera e `service reset-pin`, e limite do endereço (429), em `role="alert"`; falha de gravação do tema de cores reverte `data-palette` para o tema anterior e mostra alerta acessível (`role="alert"`) junto do seletor.
- Sucesso: "PIN alterado." (com quantas outras sessões terminaram), "API desligada.", "Revogada.", "Tema de cores salvo: {nome}." e a frase da edição salva, em `role="status"`.
- Segredo gerado: um diálogo mostra o valor uma vez, com "Copiar" e "Já guardei".

## Responsivo

- Celular (390): seções em coluna; a chave fica à direita do rótulo; grade de temas em 1 coluna com cartões de altura confortável e alvo ≥ 44 px.
- Tablet (820): igual, com formulários de 420 px; grade de temas em 2 colunas.
- Desktop (1366, 1920 e 2560): cada ajuste em linha de duas colunas (`1fr / 2fr`, ou `1fr / 3fr` em Segredos e Aparência); grade de temas em 2 colunas em `sm/lg`, 3 colunas em `xl` (1280 px) e 4 colunas em `2xl` (1536 px) e acima, sem rolagem horizontal.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: a âncora da URL leva à seção.
- Hover e foco: cor e borda em 120 ms (`--dur-micro`); troca de `data-palette` sem animação de cor global para resposta imediata; o botão da chave desliza por `transform`.
- Movimento reduzido: sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Configurações"; regiões "PIN", "Acessos", "Segredos", "Edição" e "Aparência".
- Seletor de temas: `role="radiogroup"` com nome acessível e vinte e uma opções `role="radio"` com `aria-checked`, foco visível (`outline-focus`), navegação por setas, Tab, Espaço e Enter, e estado selecionado indicado por ícone, borda e palavra ("Ativo"), nunca só por cor.
- Amostras de cor dentro dos cartões usam `aria-hidden="true"` e apenas classes de tokens sob `data-palette="<id>"`, sem cores literais nem `style` inline.
- Foco e teclado: diálogos nativos prendem o foco e o devolvem ao fechar; `Esc` cancela.
- Leitor de tela: confirmações são `alertdialog` com a consequência no texto; as chaves são `role="switch"`; confirmação de tema salvo anunciada em `role="status"`.

## Checklist

- [x] Estrutura, estados e conteúdo base implementados com os componentes de `web/src/components` `#designfy-components` {#c005}
- [x] Testes de componente da tela base verdes em `web/tests` `#designfy-systems` {#t005}
- [x] Marcos, rótulos, foco e teclado base conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a005}
- [x] Capturas base em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r005}
- [x] Revisão base de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z005}
- [x] Visão Aparência (`/settings/appearance`) e `PalettePicker` com os vinte e um temas e prévia só por tokens (spec 0055) `#designfy-components` {#c055}
- [x] Testes de contraste AA dos vinte e um temas em escuro/claro e do seletor de temas em `web/tests/color-themes.test.tsx` (spec 0055) `#designfy-systems` {#t055}
- [x] Acessibilidade do `radiogroup` de temas, foco visível e independência do modo claro/escuro conferidos (spec 0055) `#designfy-accessibility` {#a055}
- [x] Revisão visual e capturas da visão Aparência em 390, 1366 e 1920 px nos temas Marinho, Petróleo, Promovaweb e Tokyo Night, escuro e claro (spec 0055) `#designfy-review` {#r055}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- Spec 0039 (2026-12-06): a seção Senha virou PIN (`#pin`, `PinForm`, `/settings/pin`); testes em `web/tests/settings.test.tsx` (AC-015, AC-024, AC-025 e AC-026).
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): três visões filhas na barra lateral: Acesso (`/settings`, PIN e chaves, âncoras `#pin` e `#acessos`), Segredos (`/settings/secrets`) e Edição (`/settings/edition`); `#segredos` e `#edicao` redirecionam para a visão.
- Spec 0055 (2026-12-09, pedido do Luiz): adiciona a quarta visão Aparência (`/settings/appearance`, com redirecionamento de `/settings#aparencia`), onde a pessoa escolhe um tema de cores entre vinte e um (Marinho como padrão, Petróleo preservado, `marca` exibido como SetupVibe), independente do modo escuro/claro/sistema da barra superior e compartilhado com a TUI via `tui.palette` em `settings.json` e `GET`/`PATCH /api/v1/settings`.
- Conferência da spec 0055 (2026-12-09): `#c055`, `#t055`, `#a055` e `#r055` concluídos. Revisão visual de `/settings/appearance` feita via Playwright sobre `web/dev/preview.ts` (porta 7921) nos viewports 390×844 (1 coluna, `ViewTabs`), 1366×768 (3 colunas, 7 linhas) e 1920×1080 (4 colunas), nos temas Marinho, Petróleo, Promovaweb e Tokyo Night em escuro e claro (24 capturas em `/tmp/claude-1001/s/553913721093/scratchpad/aparencia/`): 21 opções `role="radio"`, altura mínima 114–132 px, 0 overflow horizontal, Space Grotesk 26 px / Inter 17 px, marcador `✓ Ativo`, selo `Padrão` no Marinho, `SetupVibe` para `marca`, sem defeitos visuais.
