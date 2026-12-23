# Relatório do lote 2 da spec 0088 (T020 a T024)

## Resumo

Entregues a paridade de teclas das stacks e toda a interface de gestão de
stacks do Docker Swarm na web e na TUI: coleção Stacks com `DataGrid` em
largura total e link direto `/docker?collection=stacks` (T020), detalhe da
stack em `/docker/stacks/:name` com serviços ligados aos logs ao vivo da
0087, redes, configs, segredos e YAML salvo ou CTA de geração (T021), editor
dedicado em `/docker/stacks/new` e `/docker/stacks/:name/edit` com o novo
componente `CodeEditor` e sua story (T022), deploy (`--prune`) e remoção
(`--delete-file` e confirmação pelo nome exato) pelo `OperationDialog` (T023)
e coleção, detalhe, edição em editor externo (`0600`), deploy e remoção na
TUI (T024), além de cobertura de mockup, Storybook e testes unitários.

## Arquivos criados e alterados

### Criados

- `setupvibe/shared/tui/docker-stacks.ts`: utilitários da TUI para stacks
  (arquivo temporário em pasta `0700` com permissão `0600`, detecção e
  execução de `$VISUAL`, `$EDITOR`, `nano` ou `vi` com suspensão da TUI,
  modelo inicial `nginx:alpine` e leitura dos envelopes JSON dos commands de
  stack).
- `setupvibe/web/src/components/data/code-editor.tsx`: componente `CodeEditor`
  monoespaçado com números de linha (`aria-hidden`), destaque de linha de
  erro, `Tab` inserindo dois espaços e `Esc` liberando o foco sem propagar
  para o atalho global do shell, sem dependência nova.
- `setupvibe/web/src/components/data/code-editor.stories.tsx`: stories
  `Default`, `ReadOnly`, `WithError` e `Empty` sem rede nem `fetch`.
- `setupvibe/web/src/modules/docker/stack-dialogs.tsx`: `StackDeployDialog`
  (Switch `--prune` desligado por padrão) e `StackRemoveDialog` (Switch
  `--delete-file` desligado por padrão e campo de confirmação com o nome
  exato da stack) sobre o `OperationDialog`.
- `setupvibe/web/src/modules/docker/StacksPage.tsx`: tela de detalhe
  `/docker/stacks/:name` com breadcrumb `SetupVibe › Docker › Stacks › <nome>`,
  `PageHeader`, tabela de serviços com link para `/docker/logs/service/:id`,
  listas compactas de redes/configs/segredos, YAML em leitura com Copiar e
  aviso com botão Gerar YAML quando sem arquivo.
- `setupvibe/web/src/modules/docker/StackEditorPage.tsx`: tela de criação e
  edição (`/docker/stacks/new` e `/docker/stacks/:name/edit`) com validação de
  nome (`^[a-z0-9][a-z0-9_-]{0,62}$`), `CodeEditor`, aviso de YAML
  reconstruído (`?generate=1`), painel `aria-live="polite"`, ações Validar,
  Salvar e Salvar e fazer deploy, e confirmação ao sair com alterações não
  salvas.
- `setupvibe/resources/js/pages/docker-stack.tsx` e
  `setupvibe/resources/js/pages/docker-stack-editor.tsx`: páginas Inertia do
  mockup para `/docker/stacks/:name` e `/docker/stacks/:name/edit`.
- `setupvibe/web/tests/modules/docker-stacks.test.tsx`: testes de T020 a T023
  (coleção, AC-003, detalhe, editor com validação 422/válida e `CodeEditor`,
  deploy com `--prune` e aviso do Portainer, remoção com nome exato e
  `--delete-file`).

### Alterados

- `setupvibe/shared/parity.ts`: atribuídas as teclas da TUI para stacks
  (`tab`, `enter`, `g`, `n`, `e`, `d`, `x`) na linha `docker`.
- `setupvibe/shared/tui/docker.ts` e `setupvibe/shared/tui/i18n.ts`: coleção
  `Stacks` no ciclo `Tab` com as mesmas colunas da web, detalhe com `Enter` e
  logs do serviço selecionado com `l`, nova stack (`n`), editar (`e`) e gerar
  (`g`) via editor externo injetável (`dockerTuiDeps.editFile`) chamando
  `docker stack save`, deploy (`d`, com `p` alternando `--prune`), remoção
  (`x`, com `Tab` alternando `--delete-file` e nome digitado + `Enter`), barra
  de teclas dinâmica e textos pt-BR/en.
- `setupvibe/web/src/modules/docker/collections.tsx`,
  `setupvibe/web/src/modules/docker/DockerPage.tsx`,
  `setupvibe/web/src/app/modules.ts`, `setupvibe/web/src/app/App.tsx`: coleção
  Stacks no sidebar e em `/docker/stacks`, suporte a `/docker?collection=stacks`,
  botão Nova stack, ações Abrir/Editar/Deploy/Remover, estado `swarm_inactive`
  (AC-003) e rotas `/docker/stacks/new`, `/docker/stacks/:name/edit` e
  `/docker/stacks/:name`.
- `setupvibe/web/src/components/operation/OperationDialog.tsx` e
  `setupvibe/web/src/components/operation/useOperation.ts`: suporte opcional a
  `planOption` (Switch que refaz o plano sem desmontar o diálogo),
  `confirmName` (campo de confirmação por nome exato) e exibição automática de
  `plan.warnings` (como o aviso do Portainer).
- `setupvibe/web/src/lib/types.ts`, `setupvibe/web/src/lib/api.ts`,
  `setupvibe/web/src/lib/icons.ts`, `setupvibe/web/src/i18n/web-messages.ts`:
  tipos `DockerStack*`, cliente das rotas de stack, ícone `stacks` (`Boxes`) e
  mensagens pt-BR/en.
- `setupvibe/mockup/routes.json`, `setupvibe/mockup/data/docker.ts`,
  `setupvibe/mockup/lib/world.ts`: dados falsos baseados em `n8n-v3`, `redis`
  e `portainer` e variantes `default`, `empty` e `error` para detalhe e editor.
- `setupvibe/web/tests/harness.tsx` e `setupvibe/web/tests/modules/fixtures.ts`:
  simulação das rotas `GET /api/v1/docker/stacks*` e `PUT /api/v1/docker/stacks/:name/file`
  e fixtures de stacks.
- `setupvibe/shared/tests/parity.test.ts`,
  `setupvibe/shared/tests/tui-docker.test.ts`,
  `setupvibe/shared/tests/tui-frames/docker-100x30.txt`,
  `setupvibe/shared/tests/tui-frames/docker-80x24.txt`,
  `setupvibe/web/tests/modules/docker.test.tsx`,
  `setupvibe/web/tests/views.test.tsx`,
  `setupvibe/web/tests/views-deps.json`,
  `setupvibe/web/tests/redesign-routes.json`: ajustes de testes, hashes e
  quadros de referência descritos abaixo.

## Comandos executados e resultados

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts shared/tests/service-api-parity.test.ts shared/tests/service-api-parity-ops.test.ts < /dev/null)` | 19 pass, 0 fail (397 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-states.test.ts shared/tests/tui-palettes.test.ts < /dev/null)` | 29 pass, 0 fail (1989 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-semantic-icons.test.ts shared/tests/tui-features.test.ts < /dev/null)` | 32 pass, 0 fail (271 expects) |
| `(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)` | 88 pass, 0 fail (591 expects em 18 arquivos) |
| `(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/mockup-render.test.tsx web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.tsx web/tests/redesign.test.tsx < /dev/null)` | 142 pass, 0 fail (1435 expects) |
| `(cd setupvibe && timeout 300 bun test web/tests/views.test.tsx < /dev/null)` | 38 pass, 0 fail (1242 expects) |
| `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)` | 0 erros (`tsc --noEmit` na raiz e em `web`) |

## Testes e quadros ajustados e motivo

1. `setupvibe/shared/tests/parity.test.ts`: incluídas asserções dos commands
   `docker stack save|deploy|remove` (com `--yes` obrigatório em deploy e
   remove) e das leituras `stacks` e `export stack`.
2. `setupvibe/shared/tests/tui-docker.test.ts`: adicionado `stacks` ao ciclo
   de `Tab` do teste AC-025, `editFile` injetável na fixture e o caso T024
   cobrindo detalhe, logs, `n`, `e`, `g`, `d` (`--prune`) e `x` (`--delete-file`
   + nome digitado).
3. `setupvibe/shared/tests/tui-frames/docker-100x30.txt` e
   `setupvibe/shared/tests/tui-frames/docker-80x24.txt`: regenerados com
   `SETUPVIBE_UPDATE_DOCKER_FRAMES=1` porque a faixa de coleções da tela Docker
   agora inclui o chip `Stacks`.
4. `setupvibe/web/tests/modules/docker.test.tsx` e
   `setupvibe/web/tests/views.test.tsx`: atualizadas as listas esperadas de
   subvistas/abas do módulo Docker para incluir `Stacks` (`/docker/stacks`).
5. `setupvibe/web/tests/redesign-routes.json` e
   `setupvibe/web/tests/views-deps.json`: atualizados hashes de `lib/api.ts` e
   `lib/types.ts`, rotas `/docker/stacks*` e nota da spec 0088.

## Revisão visual

- **TUI**: verificada pelo renderizador de teste em `tui-matrix.test.ts` e
  `tui-palettes.test.ts` nos quatro tamanhos de referência (`80x24`, `100x30`,
  `130x40`, `200x60`), nos temas `terminal`, `night` e `day` e em pt-BR e en,
  além dos quadros de referência `docker-100x30.txt` e `docker-80x24.txt`.
  Todas as cores vêm exclusivamente dos tokens `theme.*`, com símbolo + cor +
  palavra nos estados.
- **Web**: verificada via `redesign.test.tsx`, `views.test.tsx`,
  `storybook-render.test.tsx` e `mockup-render.test.tsx` (incluindo variantes
  `default`, `empty` e `error`), conferindo largura fluida (`data-layout="fluid"`),
  quebra responsiva de cabeçalhos e ações (`flex-wrap`) para 1440, 1024 e
  390 px, uso de `SwitchRow` no lugar de checkbox, bordas (`border-rule`),
  contraste dos tokens em todos os temas e todos os estados (carregando, vazio,
  erro, sem arquivo, YAML inválido, Swarm inativo e sem permissão).
- **Ajustes feitos durante a revisão e testes**:
  1. `CodeEditor`: adicionado `event.stopPropagation()` ao tratar `Escape`
     para que liberar o foco do editor não dispare o atalho global `Esc` do
     `AppShell` (que volta ao Painel).
  2. `StacksPage`: trocado `buttonVariants({ size: "sm" })` (inválido no
     contrato de `Button`) pelo tamanho padrão do botão de ação de logs na
     linha de serviço.
  3. `shared/tui/docker.ts`: ao alternar `--delete-file` com `Tab` no campo de
     confirmação da remoção, o handler agora limpa o slot de entrada e lê o
     estado atualizado de `stackRemove` para enviar `--delete-file` ao confirmar.

## Pendências

- Nenhuma pendência no escopo do lote 2.
- `bun run validate`, `bun run screenshots`, `docs:coverage`, lote 3 (T025),
  Git, release e ClickUp ficam com o orquestrador (`t4gh`).
