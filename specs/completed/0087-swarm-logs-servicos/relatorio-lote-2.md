# Relatório do Lote 2 — SPEC-0087 (TUI, web e tabela de paridade)

## Resumo

Entregues as tarefas de paridade e interface da spec 0087 (T018 a T022):
tabela de paridade atualizada com `logs`, `scale`, `restart service` e
`remove service`; painel de logs ao vivo e ações de serviço na TUI; DataGrid
de serviços com coluna `ID` e ações na web; rota `/docker/logs/:kind/:ref`
com `LogsPage` e `LogStream`; `ScaleDialog` e ações `Reiniciar` e `Remover`
pelo `OperationDialog`; cobertura de mockup, Storybook e testes unitários.

## Arquivos criados e alterados

### Criados

- `setupvibe/web/src/components/data/log-stream.tsx`: componente `LogStream`
  com `EventSource` (SSE), buffer circular de até 5000 linhas, pausa com
  contador de novas linhas, filtro de texto (`/`), seleção de linhas iniciais
  (`100`, `200`, `1000`), limpar, auto-rolagem ao fim, `role="log"`,
  `aria-live="polite"` apenas quando pausado, atalho `Espaço`, destaque
  semântico e visual para `stderr`, origem `task@node` em serviços e estados
  `loading`, `empty`, `noMatch`, `error`, `ended`, `paused` e `forbidden`.
- `setupvibe/web/src/components/data/log-stream.stories.tsx`: stories
  `Default`, `Loading`, `Empty`, `Paused`, `Ended`, `ErrorState` e `Forbidden`
  sem rede nem `fetch`.
- `setupvibe/web/src/modules/docker/LogsPage.tsx`: página `/docker/logs/:kind/:ref`
  com breadcrumb (`SetupVibe › Docker › Logs de <nome>` com
  `aria-current="page"`), `PageHeader`, botão Voltar e `LogStream`.
- `setupvibe/web/src/modules/docker/ScaleDialog.tsx`: diálogo com `Dialog`,
  `Field` e `Input` para o campo Réplicas (`0` a `100`, preenchido com o valor
  atual), encaminhando a execução para o `OperationDialog`.
- `setupvibe/resources/js/pages/docker-logs.tsx`: página Inertia do mockup
  para `/docker/logs/:kind/:ref`.
- `setupvibe/web/tests/modules/docker-logs.test.tsx`: testes da tela de logs
  e do `LogStream` (AC-001, AC-002, AC-003, AC-010, AC-013).

### Alterados

- `setupvibe/shared/parity.ts`: incluídas na linha `docker` as ações `logs`
  (`l`, `GET /api/v1/docker/logs`), `scale` (`s`, `["docker","service","scale"]`),
  `restart service` (`r`, `["docker","service","restart"]`) e `remove service`
  (`x`, `["docker","service","remove"]`, `required: ["--yes"]`).
- `setupvibe/shared/tui/docker.ts`:
  - `dockerTuiDeps.openLogs` ligado diretamente a `openDockerLogStream` de
    `shared/docker/logs.ts` (sem shell);
  - painel de logs ao vivo acionado por `l` em contêineres e serviços, com
    pausa (`p` + contador de novas linhas), filtro inline (`/`), rolagem
    (`j`/`k`), limite de 5000 linhas, destaque de `stderr` com `! ` + cor
    `theme.error`, origem `[task@node]` em `theme.accentSecondary`, e `Esc`
    retornando à coleção com a seleção preservada;
  - na coleção de serviços: `s` abre entrada inline de réplicas (`0`–`100`) e
    monta o plano `--dry-run` de `docker service scale`; `r` reinicia; `x`
    remove com `--yes`; todas em dois toques (plano → confirmação → progresso
    → resultado);
  - barra de teclas dinâmica (`ctx.refreshKeys?.()`) conforme a coleção ou o
    modo de logs.
- `setupvibe/shared/tui/i18n.ts`: chaves pt-BR e en para verbos, prompt de
  réplicas e painel de logs da TUI.
- `setupvibe/web/src/modules/docker/collections.tsx`: coleção `services` com
  `kind: "service"` e ações `["logs", "scale", "restart", "remove"]`;
  `containers` recebe `"logs"` no menu de ações.
- `setupvibe/web/src/modules/docker/DockerPage.tsx`: navegação para
  `/docker/logs/:kind/:ref`, abertura de `ScaleDialog`, remoção destrutiva de
  serviço citando o nome do serviço (`dk.w.service`), ações de detalhe em
  `RowDetail` (Logs, Escalar, Reiniciar, Remover) e retirada do aviso antigo
  `dk.noRemove`.
- `setupvibe/web/src/app/App.tsx`: rota `/docker/logs/:kind/:ref` registrada
  antes de `/docker/:view?`.
- `setupvibe/web/src/lib/types.ts`: tipo `DockerLogLine`.
- `setupvibe/web/src/i18n/web-messages.ts`: textos pt-BR e en de logs e ações
  de serviço.
- `setupvibe/mockup/routes.json` e `setupvibe/mockup/data/docker.ts`: rota e
  dados falsos de `/docker/logs/:kind/:ref` nas variantes `default`, `empty` e
  `error`.
- `setupvibe/shared/tests/parity.test.ts`: asserções dos novos commands de
  serviço e da leitura `logs` na tabela de paridade e em `webCommandAllowed`.
- `setupvibe/shared/tests/tui-docker.test.ts`: novos casos para logs ao vivo
  (`l`, `p`, `/`, `Esc` preservando seleção, `stderr` e `[task@node]`) e ações
  de serviço (`s`, `r`, `x`).
- `setupvibe/web/tests/modules/docker.test.tsx`: novos casos para DataGrid de
  serviços com coluna `ID`, menu de linha, `ScaleDialog`, `Reiniciar`,
  `Remover` destrutivo citando o nome e ação `Logs` em contêineres.

## Comandos executados e resultados

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts < /dev/null)` | 3 pass, 0 fail (50 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/service-api-parity.test.ts < /dev/null)` | 4 pass, 0 fail (104 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/service-api-parity-ops.test.ts < /dev/null)` | 12 pass, 0 fail (230 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-states.test.ts shared/tests/tui-palettes.test.ts < /dev/null)` | 28 pass, 0 fail (1955 expects), incluindo quadros de referência `docker-100x30.txt` e `docker-80x24.txt` sem necessidade de regeneração |
| `(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)` | 83 pass, 0 fail (565 expects) em 17 arquivos |
| `(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts < /dev/null)` | 12 pass, 0 fail (171 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/docker-logs.test.ts shared/tests/docker-logs-api.test.ts shared/tests/docker-service-actions.test.ts shared/tests/docker-mcp-parity.test.ts < /dev/null)` | 15 pass, 0 fail (90 expects) |
| `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)` | 0 erros (`tsc --noEmit` na raiz e em `web`) |

## Testes ajustados e motivo

- `setupvibe/shared/tests/parity.test.ts`: adicionadas asserções para
  `docker service scale`, `docker service restart`, `docker service remove`
  (com `--yes` obrigatório) e `logs` (`GET /api/v1/docker/logs`).
- `setupvibe/shared/tests/tui-docker.test.ts`: estendido o fixture com
  `openLogs` e `type()` para validar fluxo de logs ao vivo e entrada inline de
  réplicas/filtro; quadros `docker-100x30.txt` e `docker-80x24.txt`
  permaneceram intactos.
- `setupvibe/web/tests/modules/docker.test.tsx`: adicionados testes para o
  menu e o detalhe de serviços (Logs, Escalar, Reiniciar, Remover) e ação Logs
  em contêineres.

## Revisão visual

- **TUI**: conferida pelo renderizador de teste (`createTestRenderer`) em
  `tui-matrix.test.ts` (80x24, 100x30, 130x40 e 200x60, temas `night`, `day` e
  `terminal`, pt-BR e en) e em `tui-docker.test.ts` (quadros `100x30` e
  `80x24` intactos). Todos os textos e destaques de `stderr` e `[task@node]`
  usam exclusivamente tokens de `theme` (`error`, `accentSecondary`, `text`,
  `textDim`, `warn`) e marcador textual `! ` para não depender apenas de cor.
- **Web**: revisados tokens, bordas (`border-rule`), espaçamentos
  (`gap-gutter`, `px-3 py-2.5`), largura fluida (`data-layout="fluid"`, sem
  largura máxima), quebra responsiva da barra de controles (`flex-wrap`) para
  390 px, 1024 px e 1440 px, e todos os estados (`loading`, `empty`, `error`,
  `ended`, `paused`, `forbidden`) via componentes `Panel`, `StatusBadge`,
  `ErrorNote`, `EmptyNote`, `Skeleton`, `Dialog`, `Field` e `Input`.
- **Ajustes feitos durante a revisão**:
  1. `StatusBadge` aceita apenas `tone: "ok" | "warn" | "error" | "off"` (não
     `"accent"`): corrigido em `log-stream.tsx` (`off` para carregando) e
     `LogsPage.tsx` (`ok` para o tipo do alvo).
  2. `Button` usa `variant="outline"` (não `"default"`): corrigido no botão
     Pausar/Continuar de `log-stream.tsx`.

## Pendências

- Nenhuma pendência no escopo do lote 2.
- `bun run validate`, `bun run screenshots`, `docs:coverage` e o lote 3
  (documentação e capturas) ficam com o orquestrador (`t4gh`), bem como Git,
  commit e ClickUp.
