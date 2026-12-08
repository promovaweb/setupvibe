---
schemaVersion: "1.0.0"
scope: view
id: "0019"
slug: web-migration
title: Migração do SetupVibe 1
summary: Quem tem uma máquina preparada pelo SetupVibe 1 vê o que foi encontrado, o que muda e o plano, escolhe as duplicatas e roda o migrate pelo diálogo de operação.
status: in_progress
kind: action
surface: webapp
framework: react
route: /migrate
createdAt: 2026-12-08T09:00:00-03:00
updatedAt: 2026-12-08T18:00:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, Panel, SwitchRow, RegionState, OperationDialog, AppSidebar]
relatedFiles:
  - web/src/modules/migrate/MigratePage.tsx
  - web/src/lib/migration.ts
  - web/src/app/modules.ts
  - web/src/components/shell/AppShell.tsx
  - web/src/components/shell/AppSidebar.tsx
  - web/tests/migration.test.tsx
  - web/e2e/migration.e2e.ts
guideRules: [t001, t003, t004, v005, l004, k004]
priority: high
trackedBy:
  - system: specsfy
    id: "0048"
    path: specs/in-progress/0048-migration-screen/spec.md
source: spec 0048 do Specsfy, pedido do Luiz em 2026-12-08, com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa vê, antes de mexer em qualquer arquivo, o que o SetupVibe 1 deixou na máquina, o que a migração muda e preserva, e o plano de `migrate --dry-run`. Escolhe as duplicatas a remover e roda o `migrate` pelo diálogo de operação, com o mesmo plano, confirmação, progresso e resultado da TUI.

## Conteúdo

- Estado da migração: `GET /api/v1/migration` (`available`, `reason`, `v1`, `files`, `moved`, `duplicates`, `linuxbrew`, `migrated`), lido por `useMigration` e relido no tópico `overview` e ao fechar o diálogo.
- Execução: `POST /api/v1/operations` com o command `migrate` e `remove-legacy` com as duplicatas ligadas; senha do sudo pelo diálogo quando o plano pede.
- Textos: `mig.*` de `shared/tui/i18n.ts` (mesmas frases da TUI) e `migp.*` de `web/src/i18n/web-messages.ts`.

## Estrutura

1. Item **Migração** na barra lateral, logo abaixo do Painel, com tecla `M` e marca de pendente (ponto e texto só para leitor de tela), presente só enquanto `available`.
2. Cabeçalho: `PageHeader` com título, frase e as ações "Ler de novo" (`u`) e "Migrar" (`m`, principal).
3. `SummaryStrip` "Resumo da migração": Edição de destino, Arquivos, Linhas preservadas e Duplicatas.
4. Grade de 12 colunas: painel Encontrado (edição de origem, rastros), painel O que muda (cópia de segurança, linhas que vão para os `.local` com segredos mascarados, um `SwitchRow` por duplicata removível, nota do Linuxbrew) e painel Plano (passos do plano da escolha atual).
5. Resultado: faixa "Migração concluída" ou a falha, com o link "Ver em Logs".

## Estados

- Carregando: esqueleto na forma do resumo e dos três painéis.
- Erro de leitura: `RegionState` com a mensagem e "Tentar de novo".
- Encontrado: resumo, painéis e plano.
- Em execução: o diálogo de operação mostra o trilho dos passos e o passo atual.
- Concluído: a página mostra o resultado e o caminho de Logs; o item some da barra sem recarregar e o próximo passo do Painel muda.
- Falha: o diálogo mostra o código de saída e o log; a página mantém o plano para repetir.
- Nada a migrar: frase com o motivo (`no-capability`, `migrated`, `not-found`) e link de volta ao Painel.

## Responsivo

- Celular (390): coluna única (`grid-cols-[minmax(0,1fr)]`), painéis com `min-w-0` e quebra de palavras longas em caminhos; nenhuma rolagem horizontal.
- Desktop (1366): Encontrado e O que muda lado a lado, Plano abaixo em largura cheia.
- Desktop largo (1920): a mesma grade fluida, sem largura máxima fixa.

## Movimento

- Entrada orquestrada da página pelos tokens de duração.
- Interruptores com transição curta; ponto de pendente estático.
- Movimento reduzido: tudo aparece sem transição em `prefers-reduced-motion`.

## Acessibilidade

- `h1` com o título; painéis nomeados por `aria-labelledby`; resumo em lista de definição.
- Interruptores com `role="switch"`, nome da duplicata e caminho como descrição.
- Teclas `m` e `u` só fora de campos; foco visível global; o diálogo prende o foco e devolve ao botão.
- Marca de pendente com texto para leitor de tela, nunca só cor.

## Checklist

- [x] Estrutura, estados e conteúdo implementados em `web/src/modules/migrate/MigratePage.tsx` `#designfy-components` {#c019}
- [x] Testes de componente verdes em `web/tests/migration.test.tsx` (AC-013 a AC-017) `#designfy-systems` {#t019}
- [x] Papéis, nomes e teclado conferidos nos testes `#designfy-accessibility` {#a019}
- [x] Capturas em 390, 1366 e 1920 px, claro e escuro, nos estados encontrado, plano, em execução, concluído, falha e nada a migrar, pelo e2e na porta 7647 `#designfy-responsive` {#r019}
- [ ] Revisão final Hallmark com carimbo, junto do Delivery Gate da spec 0048 `#designfy-review` {#z019}

## Notas

- Paridade com a TUI: tela Migração (tecla `M`) com os mesmos três painéis, a mesma escolha de duplicatas e o mesmo command; a web nunca roda um caminho de shell paralelo.
- A casca mantém a chave da rota `/migrate` quando o item some, para a página não perder o resultado.
