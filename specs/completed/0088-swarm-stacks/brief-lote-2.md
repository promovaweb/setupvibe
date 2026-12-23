# Brief do lote 2 da spec 0088: telas de stacks na web e na TUI

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos do SetupVibe em subshell: `(cd setupvibe && <comando>)`.
- Nunca rode a suíte inteira com `bun test` puro (trava sem stdin em
  `/dev/null`). Rode por arquivo ou pasta, sempre assim:
  `(cd setupvibe && timeout 300 bun test <arquivo ou pasta> < /dev/null)`.
- `bun run validate`, `bun run screenshots` e o commit ficam com o
  orquestrador. Rode `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- **Não faça deploy nem remoção reais nesta máquina**: há stacks de produção
  (n8n-v3, postgres e redis). Testes usam os fakes existentes. Leituras
  reais (`bun run main.ts server docker stacks`, `docker stack export`) podem
  ser feitas para ver dados de verdade.
- Toda cor da TUI vem dos tokens e slots ANSI existentes; siga `TUI.md` na
  raiz do Hub (chips de teclas com `?` e `q`, painéis com título na borda,
  ação com plano, confirmação, progresso e resultado).
- A web segue os componentes de `setupvibe/web/src/components/` (ui, data,
  operation, state, shell), Switch no lugar de checkbox, largura fluida sem
  largura máxima, e formulário em página própria (sem modal para o editor).
  Textos da interface pelo i18n existente (pt-BR e en).

## O que já existe (lote 1, aceito)

- `setupvibe/shared/docker/stacks.ts`: lista, detalhe, arquivos e versões,
  validação, `exportStackYaml`, planos e execução de deploy e remoção.
- Commands: `docker stacks`, `docker stack show <name> [--yaml]`,
  `docker stack export <name> [--save] [--yes]`,
  `docker stack save <name> --file <path|-> [--dry-run]`,
  `docker stack deploy <name> [--prune] [--dry-run] [--yes]`,
  `docker stack remove <name> [--delete-file] [--dry-run] [--yes]`.
- Rotas: `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`,
  `GET /api/v1/docker/stacks/:name/export`,
  `PUT /api/v1/docker/stacks/:name/file` (`{ yaml, dryRun }`, erros 400, 403,
  404, 409, 422 com `errors` de validação, 502, 503). Deploy e remoção pelo
  `POST /api/v1/operations` (operações `deploy stack` e `remove stack` em
  `shared/parity.ts`, com `--yes` obrigatório).
- Seis tools do MCP.

Leia `setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-1.md`
para os formatos de `DeployPlan` e `RemovePlan` e o resto das decisões.

## Leia antes

1. `setupvibe/specs/in-progress/0088-swarm-stacks/spec.md`: cenários AC-001
   a AC-014, seção 10 inteira (telas, fluxo, menus, formulários, composição,
   blocos React, estados e acessibilidade, Contrato CRUD) e as tarefas T020 a
   T024.
2. `setupvibe/AGENTS.md` (paridade TUI, web e MCP), `setupvibe/V2.md`,
   `TUI.md` na raiz do Hub.
3. `setupvibe/shared/tui/docker.ts`, `setupvibe/shared/tui/i18n.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/web/src/modules/docker/`
   (`DockerPage.tsx`, `collections.tsx`, `LogsPage.tsx`, `ScaleDialog.tsx`),
   `setupvibe/web/src/components/operation/`, o roteador (`web/src/App.tsx`),
   `web/src/types.ts`, o i18n da web, o mockup (`setupvibe/mockup/`), e os
   testes `shared/tests/tui-docker.test.ts`, `shared/tests/parity.test.ts`,
   `shared/tests/service-api-parity*.test.ts`, `web/tests/modules/docker*.test.tsx`,
   `web/tests/mockup-coverage.test.ts`, `web/tests/storybook-coverage.test.ts`,
   `web/tests/storybook-render.test.ts` e `web/tests/redesign-routes.json`.
   Este lote segue exatamente o caminho que o lote 2 da 0087 fez para
   `LogsPage` e `log-stream` (rota, mockup, story, testes): leia
   `setupvibe/specs/completed/0087-swarm-logs-servicos/relatorio-lote-2.md`.

## Tarefas deste lote

1. **Paridade** (`shared/parity.ts`): as operações `save stack` e a leitura
   `stacks` estão sem tecla. Dê as teclas da TUI que você implementar
   (`e` editar e salvar, `n` nova stack, `g` gerar YAML, `d` deploy, `x`
   remover; a coleção Stacks entra no ciclo de `tab`) e ajuste os testes de
   paridade que contam ações.
2. **T020 (web)**: coleção Stacks em `web/src/modules/docker/collections.tsx`
   e `DockerPage.tsx`: DataGrid em largura total com a coluna ID (nome),
   estado (em execução, parada com arquivo), serviços, réplicas
   `em execução/desejadas`, origem (SetupVibe, Portainer, Sem arquivo) e data
   do arquivo; botão Nova stack; ações da linha Abrir, Editar, Deploy e
   Remover. Link direto `/docker?collection=stacks`. Estados de AC-003.
3. **T021 (web)**: rota `/docker/stacks/:name` com `StacksPage.tsx`
   (o detalhe): a linha inteira da coleção é link por mouse e teclado;
   `PageHeader` com nome, estado, origem e ações; tabela de serviços com ID,
   nome, modo, réplicas, imagem e portas, e o link para os logs ao vivo da
   0087 (`/docker/logs/service/:id`); redes, configs e segredos em listas
   compactas; o YAML salvo em leitura com Copiar e a data; sem arquivo, o
   aviso com o botão Gerar YAML a partir dos serviços (abre o editor com o
   resultado de `GET .../export` e o aviso de YAML reconstruído e os
   `warnings`). Breadcrumb `SetupVibe › Docker › Stacks › <nome>`.
4. **T022 (web)**: rotas `/docker/stacks/new` e `/docker/stacks/:name/edit`
   com `StackEditorPage.tsx` e o componente novo
   `web/src/components/data/code-editor.tsx` (textarea monoespaçada com
   números de linha, `Tab` insere dois espaços, `Esc` libera o foco, sem
   dependência nova). Campo Nome só na nova stack, com a regra
   `^[a-z0-9][a-z0-9_-]{0,62}$` e a ajuda; modelo inicial de um serviço
   (`nginx:alpine`) na nova; painel de validação com `aria-live`; ações
   Validar (`PUT` com `dryRun: true`), Salvar (`PUT`) e Salvar e fazer deploy
   (`PUT` e, se salvou, o diálogo de operação do deploy); sair com mudanças
   não salvas pede confirmação. Breadcrumb `... › <nome> › Editar`.
5. **T023 (web)**: Deploy pelo diálogo de operação existente, com o plano
   (criar, atualizar, remover, avisos) e o Switch Remover serviços fora do
   arquivo (`--prune`, desligado); Remover pelo diálogo de operação com o
   plano, o campo Digite o nome da stack (o botão destrutivo só habilita com
   o nome exato) e o Switch Apagar também o arquivo (`--delete-file`,
   desligado). Aviso do Portainer quando o plano trouxer.
6. **T024 (TUI)**: em `shared/tui/docker.ts`, coleção Stacks no ciclo de
   coleções com as mesmas colunas da web; `Enter` abre o detalhe (serviços,
   recursos e o começo do YAML) e no detalhe `l` abre os logs do serviço
   selecionado; `n` pede o nome e abre o editor do terminal com o modelo; `e`
   grava o YAML atual (ou o gerado, se não houver arquivo) num arquivo
   temporário `0600`, suspende a TUI, abre `$VISUAL`, `$EDITOR`, `nano` ou
   `vi` e, ao voltar, chama o command `docker stack save` e mostra o
   resultado da validação (inválido: oferece editar de novo); `g` gera o YAML
   e abre o mesmo fluxo de edição; `d` faz o deploy com plano, Switch de
   prune, confirmação, progresso e resultado; `x` remove com plano, exigindo
   digitar o nome, e a opção de apagar o arquivo. Tudo pelos commands
   registrados, nunca por shell próprio. O executor do editor deve ser
   injetável para os testes. Barra de teclas e i18n atualizados.
7. **Testes**: casos novos em `shared/tests/tui-docker.test.ts` e
   `web/tests/modules/docker.test.tsx`, e um arquivo novo
   `web/tests/modules/docker-stacks.test.tsx` (lista, detalhe, editor com
   validação inválida e válida, deploy e remoção com o nome digitado). Cumpra
   o que `mockup-coverage`, `storybook-coverage` e `storybook-render` pedirem
   para as telas e o componente novos (rotas do mockup com dados falsos
   baseados nas stacks n8n-v3, redis e portainer e as variantes de estado;
   story do `code-editor`). Se `web/tests/redesign-routes.json` congelar o
   hash de `web/src/types.ts` ou de outro arquivo alterado, atualize o hash e
   acrescente a nota da spec 0088, como o lote da 0087 fez.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tui/docker.ts`, `setupvibe/shared/tui/i18n.ts` e, se a
  tela precisar, um arquivo novo `setupvibe/shared/tui/docker-stacks.ts`
- `setupvibe/web/src/modules/docker/` (inclusive `StacksPage.tsx` e
  `StackEditorPage.tsx` novos)
- `setupvibe/web/src/components/data/code-editor.tsx` (novo) e a story ao lado
- `setupvibe/web/src/App.tsx`, `setupvibe/web/src/types.ts`, o i18n da web e
  os arquivos do mockup que os testes de cobertura pedirem
- os testes citados acima e os testes de paridade, de rotas e de quadros da
  TUI que quebrarem por causa das mudanças (liste cada ajuste no relatório)
- o relatório (abaixo)

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`,
`shared/docker/`, docs, inventários nem na spec. Se precisar de outro
arquivo (por exemplo um campo que falta na API), pare e explique no
relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com `timeout ... < /dev/null`, os testes de
`service-api-parity*`, `tui-*` e dos quadros da TUI. Se o teste dos quadros
pedir regeneração, regenere pelo script do repositório e liste os quadros.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia na TUI (tamanhos
de referência) e na web (1440, 1024 e 390 px, temas terminal, night e day),
nos estados carregando, vazio, erro, sem arquivo, YAML inválido e sem
permissão. Registre o método e o que ajustou no relatório.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-2.md`
com arquivos alterados, comandos e resultados, testes ajustados e o motivo,
a revisão visual e as pendências. Ao terminar:

```bash
hc send t4gh 'Lote 2 da 0088 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-2.md'
```
