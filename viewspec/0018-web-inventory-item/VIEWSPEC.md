---
schemaVersion: "1.0.0"
scope: view
id: "0018"
slug: web-inventory-item
title: Item do inventário
summary: Quem administra a máquina vê tudo de um item numa tela própria, pede o plano em dry-run e age sobre ele pelo diálogo de operação.
status: in_progress
kind: detail
surface: webapp
framework: react
route: /inventory/:id
createdAt: 2026-12-07T12:00:00-03:00
updatedAt: 2026-12-07T22:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-review]
components: [PageHeader, StatusBadge, MethodNote, ItemPlan, Button, EmptyNote, RegionState, Skeleton, OperationDialog, RemoveAction, Panel, EmptyState, HeaderIcon]
relatedFiles:
  - web/src/modules/inventory/ItemPage.tsx
  - web/src/modules/inventory/ItemPlan.tsx
  - web/src/modules/inventory/MethodNote.tsx
  - web/src/modules/inventory/categoryIcon.tsx
  - web/src/app/App.tsx
  - web/tests/modules/inventory-item.test.tsx
guideRules: [v002, c002, c003, y002, k004, t001, t002, d001]
priority: high
trackedBy:
  - system: specsfy
    id: "0042"
    path: specs/defined/0042-inventory-easier/spec.md
  - system: specsfy
    id: "0044"
    path: specs/completed/0044-web-redesign-hallmark/spec.md
  - system: specsfy
    id: "0045"
    path: specs/in-progress/0045-web-refine-hallmark/spec.md
source: spec 0042 do Specsfy, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa abre um item pela linha ("Ver detalhes"), pelo detalhe lateral ("Abrir tela do item") ou pelo endereço direto `/inventory/<id>` para ler o significado do status, as versões fixada e instalada lado a lado, o método de instalação em linguagem simples, o site, o que a ação faz em dry-run e executar a ação permitida.

## Conteúdo

- Dados do item e da categoria: `GET /api/v1/inventory` (filtrando o `id` da rota).
- Explicação do status (`legend.<status>`) e do método (`method.<método>`): fonte única em `shared/tui/i18n.ts` via `messages.gen.json`.
- Plano em dry-run a pedido: `POST /api/v1/operations` com `dry_run: true`, disparado apenas pelo botão "Ver o que a instalação/atualização/remoção faz".
- Ações permitidas pelo status (`allows(verb, item)`): Instalar, Atualizar e Remover passam pelo `OperationDialog` (`RemoveAction` na remoção); Abrir site abre o `homepage` em nova aba (`target="_blank" rel="noreferrer"`).

## Estrutura

1. Trilha (`nav` com `aria-label="Trilha"`): `Inventário › <Categoria> › <id>`, com link para `/inventory`, `/inventory?category=<cat>` e `aria-current="page"` no `id`.
2. Cabeçalho: `PageHeader` com o nome do item (`h1`), a descrição traduzida e as ações à direita (ação principal em `primary`, remover em `danger`, secundária em `outline`, e "Abrir site" em `ghost` quando há `homepage`), com a linha de metadados (ícone `lucide-react` da categoria, nome da categoria, `id` em monoespaçada e `StatusBadge`) dentro do bloco do título, em `meta`, para ficar acima das ações quando elas quebram no celular.
3. Coluna principal (esquerda a partir de 60rem):
   - "O que este status quer dizer": a frase `legend.<status>`, sem repetir o selo que já está na linha do título, e o caminho de outra cópia quando houver `elsewhere`.
   - "Como a SetupVibe instala": `MethodNote` com o nome do método em monoespaçada e a frase `method.<método>`.
   - "O que a instalação/atualização/remoção faz" (`ItemPlan`, presente quando há ação principal): dica de dry-run, botão sob demanda e a lista de passos (`plan.data.steps`) ou o comando (`plan.argv` / `commandLine`) quando `plan.preview` é falso.
4. Coluna lateral de fatos (`20rem` à direita a partir de 60rem): "Versões e origem" com `Fixada` e `Instalada` lado a lado (hash de 40 hex encurtado para 7 com `title` completo), link externo do site (quando houver) e caminho de outra cópia (quando houver).
5. Redesenho (spec 0044): os blocos são cartões `raised` com ícone no título; status e método ficam lado a lado a partir de 96rem; item desconhecido usa `EmptyState` com o motivo e "Voltar ao inventário".

## Estados

- Carregando: `ItemSkeleton` com `aria-busy` imitando trilha, título e duas colunas.
- Erro de carga: `RegionState` com a mensagem de erro do inventário e "Tentar de novo".
- Item inexistente: `EmptyNote` com "Este item não está no inventário desta edição." e link "Voltar ao inventário" (`/inventory`).
- Plano ocioso: botão sob demanda e dica de que pedir o plano não muda nada; nenhuma chamada à API ocorre ao abrir a tela.
- Plano carregando: anúncio `role="status"` ("Montando o plano…").
- Plano pronto com passos: lista numerada com `plan.data.steps` (ou "Nada a fazer." quando vazia).
- Plano sem prévia (`plan.preview: false`): frase explicativa e bloco `<code>` com o comando que rodaria, sem inventar passos.
- Plano com erro: `role="alert"` com a mensagem da API e botão "Tentar de novo".

## Responsivo

- Celular (390): coluna única; ações do cabeçalho descem para baixo da linha de categoria, id e status; o cartão "Versões e origem" fica abaixo de `ItemPlan`; nenhuma rolagem horizontal.
- Tablet (820): mesma disposição em coluna única até 60rem.
- Desktop (1366, 1920 e 2560): grade fluida de duas colunas, com os fatos à direita em 22rem (28rem a partir de 96rem e 34rem a partir de 120rem).

## Movimento

- Entrada: orquestrada, uma vez por tela (`enter-rise`, spec 0044).
- Plano pronto: fade de entrada com `motion-safe:transition-opacity motion-safe:duration-(--dur-short) motion-safe:starting:opacity-0`.
- Hover e foco: transições dos botões e links.
- Movimento reduzido: a opacidade do plano aparece imediatamente sem transição em `prefers-reduced-motion`.

## Acessibilidade

- Marcos e títulos: `h1` com o nome do item; `nav` da trilha; seções nomeadas por `aria-labelledby` (`h2`); `role="status"` no carregamento do plano e `role="alert"` na falha do plano.
- Foco e teclado: ordem natural da trilha → ações → botão do plano → links de fatos; contorno `:focus-visible` global; `Esc` fecha diálogos de operação.
- Leitor de tela: status com ícone e palavra (`StatusBadge`); ícones decorativos com `aria-hidden="true"`.

## Checklist

- [x] Estrutura, estados e conteúdo implementados em `web/src/modules/inventory/ItemPage.tsx` e `ItemPlan.tsx` `#designfy-components` {#c018}
- [x] Testes de componente verdes em `web/tests/modules/inventory-item.test.tsx` (AC-010, AC-011, AC-012) `#designfy-systems` {#t018}
- [x] Marcos, rótulos, foco e teclado conferidos nos testes de papel e nome acessível `#designfy-accessibility` {#a018}
- [x] Capturas em 390 e 1366 px, claro e escuro, revisadas com o servidor de pré-visualização `#designfy-responsive` {#r018}
- [x] Revisão final Hallmark: sloplint `--render` com 0 FAIL, 0 REFLEX e F18 respondido, finish review em contexto novo e carimbo em `web/src/styles/app.css` (spec 0042, T030) `#designfy-review` {#z018}

## Notas

- Paridade com a TUI: Enter no Inventário abre o detalhe do item no lugar da lista com as mesmas seções (nome, id, status explicado, versões, método explicado, site, outra cópia e ações permitidas); Esc volta à lista com o mesmo item selecionado.
- Sem rota nova no servidor (DEC-002 da spec 0042): o plano vem de `POST /api/v1/operations` com `dry_run: true` apenas por gesto da pessoa.
- Redesenho de 2026-12-07 (spec 0044, pedido do Luiz, com o painel web do Specsfy como referência): layout fluido de 1366 a 2560 px, toggle no lugar de checkbox, cartões `raised`, ícones, gráficos com dado da API, estado vazio com motivo e ação e entrada orquestrada. Só o desenho mudou: dados, ações e teclas são os mesmos da TUI.
- Refino de 2026-12-07 (spec 0045, pedido do Luiz: melhor diagramação, telas limpas e movimento): grade de 12 colunas com um só espaço entre cartões (`gap-gutter`), cartões da mesma linha com a mesma altura, cabeçalho de cartão sem régua, troca de módulo com a casca parada, entrada em sequência e esqueleto na forma da tela. Nenhum dado, ação ou tecla mudou. Na tela do item: os cartões seguem a mesma grade e o mesmo espaço da lista.
