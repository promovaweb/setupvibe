# Relatório do lote 1 da spec 0088 (T001 a T019)

## Arquivos criados e alterados

### Criados

- `setupvibe/shared/docker/stacks.ts`: núcleo de gestão de stacks Swarm (listagem e detalhe via Engine API, pastas `~/.setupvibe/stacks/<nome>/` e `~/.setupvibe/portainer/stack.yml`, validação de nome e tamanho, retenção de até 10 versões com permissões `0700`/`0600`, validação via `docker stack config`, reconstrução de YAML Compose com `exportStackYaml`, planos e execução de deploy e remoção com `DOCKER_HOST=unix://...` e timeout de 120 s).
- `setupvibe/shared/tests/docker-stacks.test.ts`: testes TDD para AC-001, AC-004, AC-005, AC-006, AC-008, AC-009, AC-010 e AC-014.
- `setupvibe/shared/tests/docker-stacks-export.test.ts`: teste TDD para AC-007.
- `setupvibe/shared/tests/docker-stacks-api.test.ts`: testes TDD para AC-002 e AC-003 (incluindo `PUT /api/v1/docker/stacks/:name/file` e `POST /api/v1/operations`).

### Alterados

- `setupvibe/shared/commands/docker.ts`: adicionados os commands `docker stacks`, `docker stack show`, `docker stack export`, `docker stack save`, `docker stack deploy` e `docker stack remove`, com `--dry-run`, `--yes`, permissões, códigos de saída, exemplos e log de operação.
- `setupvibe/shared/service/api/routes/docker.ts`: adicionadas as rotas `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`, `GET /api/v1/docker/stacks/:name/export` e `PUT /api/v1/docker/stacks/:name/file` (executando `docker stack save --file -` com o YAML pela entrada padrão e mapeamento de erros 400/403/404/409/422/502/503).
- `setupvibe/shared/service/api/openapi.ts`: adicionados resumos, descrições e status `422` para as rotas de stack.
- `setupvibe/shared/parity.ts`: adicionada a leitura `stacks` e as operações `save stack`, `deploy stack` (`--yes` obrigatório) e `remove stack` (`--yes` obrigatório) no módulo `docker`.
- `setupvibe/shared/mcp/tools.ts`: adicionadas as 6 tools `docker_stacks`, `docker_stack_show`, `docker_stack_export`, `docker_stack_save`, `docker_stack_deploy` e `docker_stack_remove` (presentes no stdio e no modo `actions` do HTTP, ocultas em `none`).
- `setupvibe/shared/tests/docker-mcp-parity.test.ts`: atualizada a lista de 23 tools `docker_*` e adicionados os testes AC-011, AC-012 e AC-013.
- `setupvibe/shared/tests/mcp-tools.test.ts`: atualizada a lista esperada e a contagem do catálogo MCP de 40 para 46 tools.
- `setupvibe/shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap`: snapshot atualizado com as 6 novas tools de stack no catálogo stdio.

## RED observado antes da implementação

Todos os 14 cenários (AC-001 a AC-014) foram executados antes do código de produção:

- `shared/tests/docker-stacks.test.ts`: **0 pass, 8 fail** (`command docker stacks not found`, `Cannot find module '../docker/stacks.ts'`, `command docker stack deploy not found`).
- `shared/tests/docker-stacks-export.test.ts`: **0 pass, 1 fail** (`find(["docker", "stack", "export"])` retornou `undefined`).
- `shared/tests/docker-stacks-api.test.ts`: **0 pass, 2 fail** (rotas `/api/v1/docker/stacks` e `/api/v1/docker/stacks/app` retornaram `404`).
- `shared/tests/docker-mcp-parity.test.ts`: **4 pass** (testes existentes da 0087), **4 fail** (6 tools de stack ausentes em `EXPECTED_DOCKER_TOOLS`, AC-011, AC-012 e AC-013).

## Verificações executadas

Todos os comandos foram executados a partir da raiz do Hub em subshell `(cd setupvibe && ...)` com `< /dev/null`:

- `timeout 300 bun test shared/tests/docker-stacks.test.ts < /dev/null`: **8 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-stacks-export.test.ts < /dev/null`: **1 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-stacks-api.test.ts < /dev/null`: **2 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-mcp-parity.test.ts < /dev/null`: **8 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-commands.test.ts < /dev/null`: **3 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-logs.test.ts < /dev/null`: **2 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-logs-api.test.ts < /dev/null`: **4 pass, 0 fail**
- `timeout 300 bun test shared/tests/docker-service-actions.test.ts < /dev/null`: **4 pass, 0 fail**
- `timeout 300 bun test shared/tests/service-api-docker.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/service-docker.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/mcp-stdio-parity.test.ts < /dev/null`: **6 pass, 0 fail** (snapshot atualizado)
- `timeout 300 bun test shared/tests/service-mcp-http.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/service-mcp-tools.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/mcp-tools.test.ts < /dev/null`: **20 pass, 0 fail**
- `timeout 300 bun test shared/tests/mcp-editions.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/service-api-openapi.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/service-api-openapi-explorer.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/service-openapi-cli.test.ts < /dev/null`: **pass, 0 fail**
- `timeout 300 bun test shared/tests/parity.test.ts < /dev/null`: **3 pass, 0 fail**
- `timeout 300 bun test shared/tests/service-api-parity.test.ts < /dev/null`: **4 pass, 0 fail**
- `timeout 300 bun test shared/tests/service-api-parity-ops.test.ts < /dev/null`: **12 pass, 0 fail**
- `timeout 300 bun test shared/tests/cli-contracts.test.ts < /dev/null`: **4 pass, 0 fail**
- `timeout 300 bun test shared/tests/help-examples-edition.test.ts < /dev/null`: **3 pass, 0 fail**
- `timeout 900 bun run typecheck < /dev/null`: **0 erros** (`tsc --noEmit` e `tsc --noEmit -p web`).

## Testes antigos ajustados e motivo

1. `setupvibe/shared/tests/mcp-tools.test.ts`: incluídas as 6 novas tools `docker_stack*` na lista esperada do catálogo e atualizada a contagem de `40` para `46`.
2. `setupvibe/shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap`: atualizado com as 6 novas tools `docker_stack*` adicionadas ao catálogo stdio.

## Decisões tomadas

- **Biblioteca YAML**: usado `Bun.YAML` nativo do Bun 1.4.5 (`Bun.YAML.parse` e `Bun.YAML.stringify`), sem adicionar dependências ao `package.json`.
- **Passagem do YAML em `docker_stack_save` (MCP)**: como `runCli` (no stdio e no `operationRunner` do HTTP) recebe apenas `argv`, a tool grava o conteúdo em arquivo temporário `0600` em diretório `0700` dentro de `prepare`, passa `--file <temp>` para `docker stack save` e remove o diretório temporário em `finally`. Na API HTTP (`PUT /api/v1/docker/stacks/:name/file`), o YAML segue diretamente via `stdin` do `runtime.executor` com `--file -`.
- **Formato do plano**:
  - Deploy (`DeployPlan`): `{ name, file, origin, prune, create, update, remove, warnings }`, comparando os serviços do YAML (`<stack>_<service>`) com os serviços em execução no Swarm; `remove` só é preenchido com `--prune`.
  - Remoção (`RemovePlan`): `{ name, deleteFile, origin, services, networks, configs, secrets, warnings }`.
  - Em ambos os planos para `portainer`, `warnings` inclui o aviso de que a stack é gerida pelo item `portainer` do SetupVibe (`~/.setupvibe/portainer/stack.yml`).

## Pendências

- Lote 2 (T020–T024): telas web (`StacksPage`, `StackEditorPage`, coleção `Stacks`, `CodeEditor`) e TUI (`shared/tui/docker.ts`).
- Lote 3 (T025): documentação pt-BR/en, capturas e `docs:coverage`.
- T026, `bun run validate`, Git, release e ClickUp ficam com o orquestrador.
