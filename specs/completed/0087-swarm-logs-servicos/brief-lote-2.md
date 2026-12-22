# Brief do lote 2 da spec 0087: TUI, web e tabela de paridade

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
- Toda cor da TUI vem dos tokens e slots ANSI existentes; siga `TUI.md` na
  raiz do Hub (chips de teclas com `?` e `q`, painéis com título na borda,
  ação com plano, confirmação, progresso e resultado).
- A web segue os componentes de `setupvibe/web/src/components/` (ui, data,
  operation, state, shell), Switch no lugar de checkbox e largura fluida, sem
  largura máxima. Textos da interface pelo i18n existente (pt-BR e en).

## O que já existe (lote 1, aceito)

- `docker logs <container|service> <ref>` com `--follow`, `--tail`,
  `--since` e `--timestamps`, em `setupvibe/shared/docker/logs.ts` e
  `setupvibe/shared/commands/docker.ts`.
- `docker service scale <ref> <réplicas>`, `docker service restart <ref>` e
  `docker service remove <ref>`, com `--dry-run`, `--yes` e
  `--service-version <n>` (recusas: serviço global no scale, serviço de stack
  no remove).
- `GET /api/v1/docker/logs` e o SSE `GET /api/v1/docker/logs/stream`
  (eventos `line` e `end`, no máximo 4 fluxos por sessão, 429
  `too_many_streams`).
- As 17 tools de Docker no MCP.

## Leia antes

1. `setupvibe/specs/planned/0087-swarm-logs-servicos/spec.md`: cenários
   AC-001 a AC-013, seção 10 inteira (telas, fluxo, menus, formulários,
   composição, blocos React, estados e acessibilidade, Contrato CRUD) e as
   tarefas T018 a T022.
2. `setupvibe/AGENTS.md` (paridade TUI, web e MCP), `setupvibe/V2.md`,
   `TUI.md` na raiz do Hub.
3. `setupvibe/shared/tui/docker.ts`, `setupvibe/shared/tui/i18n.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/web/src/modules/docker/`,
   `setupvibe/web/src/components/operation/`, o roteador da web e os testes
   `setupvibe/shared/tests/tui-docker.test.ts`, `setupvibe/shared/tests/parity.test.ts`,
   `setupvibe/shared/tests/service-api-parity*.test.ts`,
   `setupvibe/web/tests/modules/docker.test.tsx`,
   `setupvibe/web/tests/mockup-coverage.test.ts`,
   `setupvibe/web/tests/storybook-coverage.test.ts`.

## Tarefas deste lote

1. **Paridade** (`setupvibe/shared/parity.ts`): na linha `docker`, inclua as
   ações `logs` (tecla `l`, leitura `GET /api/v1/docker/logs`), `scale`
   (`s`, `["docker","service","scale"]`), `restart service` (`r`,
   `["docker","service","restart"]`) e `remove service` (`x`,
   `["docker","service","remove"]`, `required: ["--yes"]`), no padrão das
   ações de contêiner. Assim o `POST /api/v1/operations` aceita os commands
   novos. Ajuste os testes de paridade que contam ações.
2. **T018 (TUI)**: em `shared/tui/docker.ts`, `l` abre o painel de logs ao
   vivo do contêiner ou serviço selecionado (pausa com `p`, filtro com `/`,
   `Esc` volta com a seleção preservada, stderr destacado, tarefa e nó no log
   de serviço, no máximo 5000 linhas). Na coleção de serviços, `s` escala
   (pede o número de réplicas), `r` reinicia e `x` remove, com plano,
   confirmação, progresso e resultado, pelos commands registrados. Atualize
   a barra de teclas e o i18n. Use `docker logs --follow` pelo módulo de
   logs, não por shell.
3. **T019 (web)**: na coleção de serviços (`web/src/modules/docker/collections.tsx`),
   DataGrid com a coluna ID e menu de ações da linha (Logs, Escalar,
   Reiniciar, Remover); contêineres ganham a ação Logs.
4. **T020 (web)**: rota `/docker/logs/:kind/:ref` com `LogsPage.tsx` e o
   componente `web/src/components/data/log-stream.tsx` (EventSource no SSE,
   pausa, filtro, linhas iniciais 100/200/1000, limpar, máximo 5000 linhas,
   rolagem que segue o fim, `role="log"`, estados carregando, vazio, erro,
   fim do fluxo, pausado e sem permissão, breadcrumb).
5. **T021 (web)**: `ScaleDialog.tsx` (campo Réplicas de 0 a 100 com o valor
   atual) e a ação Reiniciar, pelo diálogo de operação existente.
6. **T022 (web)**: ação Remover com confirmação destrutiva que cita o nome do
   serviço, pelo diálogo de operação.
7. Testes: acrescente casos em `setupvibe/shared/tests/tui-docker.test.ts` e
   `setupvibe/web/tests/modules/docker.test.tsx` (e um arquivo novo
   `setupvibe/web/tests/modules/docker-logs.test.tsx`) para as telas e
   ações. Cumpra o que `mockup-coverage` e `storybook-coverage` exigirem
   para a tela e o componente novos (rota do mockup com dados falsos e
   variantes, story do `log-stream`).

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tui/docker.ts`, `setupvibe/shared/tui/i18n.ts` e, se a
  tela precisar, `setupvibe/shared/tui/docker-summary.ts`
- `setupvibe/web/src/modules/docker/` (inclusive `LogsPage.tsx` e
  `ScaleDialog.tsx` novos)
- `setupvibe/web/src/components/data/log-stream.tsx` (novo) e a story ao lado
- o roteador da web, o i18n da web e os arquivos do mockup que os testes de
  cobertura pedirem
- os testes citados acima e os testes de paridade e de quadros da TUI que
  quebrarem por causa das mudanças (liste cada ajuste no relatório)
- o relatório (abaixo)

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`,
`shared/docker/`, docs, inventários nem na spec. Se precisar de outro
arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com `timeout ... < /dev/null`, os testes de
`service-api-parity*`, `tui-*` e dos quadros da TUI. Se o teste dos quadros
pedir regeneração, regenere pelo script do repositório e liste os quadros.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia na TUI (tamanhos
de referência) e na web (1440, 1024 e 390 px, temas terminal, night e day),
nos estados carregando, vazio, erro, pausado e sem permissão. Registre o
método e o que ajustou no relatório.

## Relatório e aviso final

Escreva `setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-2.md`
com arquivos alterados, comandos e resultados, testes ajustados e o motivo,
a revisão visual e as pendências. Ao terminar:

```bash
hc send t4gh 'Lote 2 da 0087 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-2.md'
```
