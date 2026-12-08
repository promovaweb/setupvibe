---
schemaVersion: "1.0.0"
scope: view
id: "0005"
slug: web-settings
title: Configurações
summary: A pessoa dona da conta troca o PIN, liga ou desliga acessos, gera ou revoga segredos e escolhe a edição padrão.
status: in_progress
kind: settings
surface: webapp
framework: react
route: /settings
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, Panel, PinForm, AccessToggles, Switch, SecretCard, SecretRevealDialog, EditionCard, AlertDialog, Dialog, HeaderIcon, StatusBadge]
relatedFiles:
  - web/src/features/settings/SettingsPage.tsx
  - web/src/features/settings/PinForm.tsx
  - web/src/features/settings/pin-messages.ts
  - web/src/features/settings/pin-api.ts
  - web/src/features/settings/AccessToggles.tsx
  - web/src/features/settings/SecretCard.tsx
  - web/src/features/settings/SecretRevealDialog.tsx
  - web/src/features/settings/EditionCard.tsx
  - web/tests/settings.test.tsx
  - web/tests/secrets.test.tsx
guideRules: [w001, w004, k002, k003, t001, t002, t003, a003]
priority: high
trackedBy:
  - system: specsfy
    id: "0033"
    path: specs/in-progress/0033-web-interface-shell-dashboard/spec.md
  - system: specsfy
    id: "0039"
    path: specs/completed/0039-web-pin-login/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
  - system: specsfy
    id: "0046"
    path: specs/in-progress/0046-web-tabs-submenus/spec.md
source: spec 0033 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

Quem administra a instalação entra aqui para mudar o que ela expõe. Cada seção tem a sua ação: "Trocar PIN", as duas chaves de acesso, "Gerar chave", "Gerar URL" e "Salvar" a edição padrão.

## Conteúdo

- PIN atual, novo PIN e confirmação, cada um com 6 dígitos: `POST /api/v1/settings/pin` com `{ currentPin, newPin }` (spec 0039, que substituiu a senha da spec 0030).
- API e acesso ao socket do Docker: `GET` e `PATCH /api/v1/settings`.
- Chave da API: prefixo, criação e último uso; `POST` e `DELETE /api/v1/settings/api-key`.
- URL do MCP: `POST` e `DELETE /api/v1/settings/mcp-url`: **lacuna**, a rota HTTP não está nas specs 0030 e 0032.
- Edição do serviço e edição padrão: `GET /api/v1/system`; salvar roda o command `edition set` por `POST /api/v1/operations` (spec 0031).

## Estrutura

1. Cabeçalho: `PageHeader` "Configurações".
2. Grade fluida de cartões, cada um com ícone no título: PIN (`#pin`, `PinForm` com três campos mascarados de 6 dígitos), Acessos (`#acessos`, `AccessToggles` em `SwitchRow`, com confirmação), Edição (`#edicao`, `EditionCard`, com o plano num diálogo) e Segredos (`#segredos`, dois `SecretCard` lado a lado, cada um com a pílula "Ativa" ou "Sem chave").
3. As âncoras e os nomes das seções não mudaram.

## Estados

- Carregando: três esqueletos na altura das seções.
- Vazio: "Nenhuma gerada." em cada segredo; com a API desligada, "Ligue a API para gerar uma chave." e a chave existente continua revogável.
- Erro: "Não foi possível carregar as Configurações." com "Tentar de novo"; PIN atual errado (`invalid_current_pin`) no próprio campo; PIN fraco (`weak_pin`), fora do formato, igual ao atual ou confirmação diferente no campo do novo PIN ou da confirmação, sem chamar a API; entrada travada (423 `login_locked`) com os minutos de espera e `service reset-pin`, e limite do endereço (429), em `role="alert"`; falha de gravação ao lado do controle.
- Sucesso: "PIN alterado." (com quantas outras sessões terminaram), "API desligada.", "Revogada." e a frase da edição salva, em `role="status"`.
- Segredo gerado: um diálogo mostra o valor uma vez, com "Copiar" e "Já guardei".

## Responsivo

- Celular (390): seções em coluna; a chave fica à direita do rótulo.
- Tablet (820): igual, com formulários de 420 px.
- Desktop (1366, 1920 e 2560): duas colunas a partir de 80rem e três a partir de 120rem; Segredos ocupa a linha inteira com os dois cartões lado a lado; cada formulário mantém 26rem dentro do cartão.

## Movimento

- Entrada: orquestrada, uma vez por tela: o cabeçalho e as seções sobem em sequência (`enter-rise`, passo em `--enter`), em até 500 ms; a troca de módulo usa `page-enter` (spec 0044, DEC-004).
- Rolagem: a âncora da URL leva à seção.
- Hover e foco: cor em 120 ms; o botão da chave desliza por `transform`.
- Movimento reduzido: sem transição.

## Acessibilidade

- Marcos e títulos: `h1` "Configurações"; regiões "PIN", "Acessos", "Segredos" e "Edição".
- Foco e teclado: diálogos nativos prendem o foco e o devolvem ao fechar; `Esc` cancela.
- Leitor de tela: confirmações são `alertdialog` com a consequência no texto; as chaves são `role="switch"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados com os componentes de `web/src/components` `#designfy-components` {#c005}
- [x] Testes de componente da tela verdes em `web/tests` `#designfy-systems` {#t005}
- [x] Marcos, rótulos, foco e teclado conferidos pelos testes de papel e nome acessível `#designfy-accessibility` {#a005}
- [x] Capturas em 390 e 1440 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r005}
- [x] Revisão de ponta a ponta no navegador contra o serviço real (T037 e T038 da spec 0033) `#designfy-review` {#z005}

## Notas

- Gates da Hallmark: `sloplint.mjs --render --scope app` com 0 FAIL, 0 REFLEX e 0 WARN em 2026-12-06.
- Spec 0039 (2026-12-06): a seção Senha virou PIN (`#pin`, `PinForm`, `/settings/pin`); testes em `web/tests/settings.test.tsx` (AC-015, AC-024, AC-025 e AC-026).
- O estado fica `in_progress` até a conferência de ponta a ponta contra o serviço real.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Nas Configurações: cada ajuste é uma linha com o título e a explicação à esquerda e o controle à direita; de 1920 px em diante o PIN fica ao lado de Acessos e Edição, e os Segredos ocupam a linha inteira; o diálogo que mostra a chave ou a URL uma única vez fecha sem cópia de saída.
- Arquitetura de informação de 2026-12-08 (spec 0046, pedido do Luiz: menos colunas e cartões grandes, abas e submenus): três visões filhas na barra lateral: Acesso (`/settings`, PIN e chaves, âncoras `#pin` e `#acessos`), Segredos (`/settings/secrets`) e Edição (`/settings/edition`); `#segredos` e `#edicao` redirecionam para a visão. Nenhum dado, ação, rota da API ou tecla da TUI mudou.
