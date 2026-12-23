# Relatório do Lote 1 — Spec 0089 (`0089-swarm-stacks-fonte`)

## Escopo entregue (T001 a T023)

Base de dados (`managed_stacks`), descoberta de candidatos e adoção/liberação de stacks, edição in-place com trava otimista por `sha256` e retenção de versões, validação e deploy no diretório do arquivo fonte, mapa topológico da stack com diff arquivo × Swarm, retirada completa da reconstrução de YAML (`export`), commands da CLI, rotas HTTP/OpenAPI, tabela de paridade e tools MCP (stdio e HTTP `actions`).

## Arquivos criados, alterados e removidos

### Criados
- `setupvibe/migrations/service/0006_managed_stacks.ts` — migração 6 (`managed_stacks` com PK `name` e índice único em `source_path`).
- `setupvibe/shared/docker/stack-sources.ts` — repositório `managed_stacks`, registro preguiçoso de `~/.setupvibe/stacks/*/stack.yml` e `~/.setupvibe/portainer/stack.yml`, busca ranqueada de candidatos (limite 512 KiB, profundidade 3, timeout 5 s com `partial`, pastas ignoradas), comparação arquivo × Swarm e fluxos de adoção e liberação.
- `setupvibe/shared/docker/stack-graph.ts` — construção do mapa da stack (serviços, redes, volumes, segredos, configs e portas), marcação `external` e classificação de divergências (`ok`, `so-no-arquivo`, `so-no-swarm`, `diferente`).
- `setupvibe/shared/tests/docker-stack-sources.test.ts` — testes TDD de `AC-001` a `AC-005` e `AC-016`.
- `setupvibe/shared/tests/docker-stack-graph.test.ts` — testes TDD de `AC-011` a `AC-013`.

### Alterados
- `setupvibe/migrations/service/index.ts` — registro de `managedStacksMigration` (versão 6).
- `setupvibe/shared/core/config/settings.ts` — nova chave `docker.stackSearchPaths` (padrão `"~/stacks*,~/stacks-internos,/opt/stacks,/srv,~"`).
- `setupvibe/shared/docker/stacks.ts` — `source` em lista/detalhe, `cwd` + `stdin` no runner, `docker stack config -c -`, gravação atômica in-place com `--base-sha256` e erro de conflito (`409` + `currentSha256`), deploy validado na pasta fonte com `deployed_at`/`deployed_sha256` e `drift`, proteção do arquivo fonte adotado no `remove --delete-file`, e retirada de `exportStackYaml`, `RECONSTRUCTED_WARNING` e `ExportStackResult`.
- `setupvibe/shared/commands/docker.ts` — commands `docker stack candidates|adopt|release|graph`, opção `--base-sha256` em `save`, exibição da fonte em `stacks`/`show` e retirada de `docker stack export`.
- `setupvibe/shared/service/api/routes/docker.ts` — `GET /stacks` com `source`, `GET /stacks/candidates`, `GET /stacks/:name/graph`, `GET /stacks/:name/source`, `PUT /stacks/:name/file` com `baseSha256` e mapeamento `409`/`404`/`400`, e retirada de `GET /stacks/:name/export`.
- `setupvibe/shared/service/api/openapi.ts` — resumos e descrições atualizados para as rotas novas e remoção de `/export`.
- `setupvibe/shared/parity.ts` — leituras `stack candidates` e `stack graph`, operações `adopt stack` e `release stack` (com `--yes`) e retirada de `export stack`.
- `setupvibe/shared/mcp/tools.ts` — 4 tools novas (`docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`), `base_sha256` em `docker_stack_save` e retirada de `docker_stack_export` (todas no modo `actions` do HTTP).
- `setupvibe/shared/tests/docker-stacks.test.ts` — testes TDD de `AC-006` a `AC-010` + cobertura de `remove --delete-file` em adotadas e retenção de 10 versões.
- `setupvibe/shared/tests/docker-stacks-api.test.ts` — cobertura de API-001 a API-006 e 404 em `/export`.
- `setupvibe/shared/tests/docker-mcp-parity.test.ts` — testes TDD de `AC-014` e `AC-015` (26 tools Docker, paridade 1:1 com commands e paridade de dados CLI/API/MCP).

### Removido
- `setupvibe/shared/tests/docker-stacks-export.test.ts` — substituído pelo teste de `AC-010` em `docker-stacks.test.ts`.

### Testes antigos ajustados e motivo
- `setupvibe/shared/tests/mcp-tools.test.ts` — lista esperada de tools atualizada (`-docker_stack_export`, `+docker_stack_adopt`, `+docker_stack_candidates`, `+docker_stack_graph`, `+docker_stack_release`) e contagem de `46` para `49`.
- `setupvibe/shared/tests/parity.test.ts` — expectativa antiga de `"export stack"` trocada por `"stack candidates"`, `"stack graph"` e validações de `webCommandAllowed` para `adopt` e `release` com `--yes`.
- `setupvibe/shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap` — snapshot do catálogo stdio atualizado com `bun test -u` para refletir as 4 tools novas e a retirada de `docker_stack_export`.

## Evidência RED (Fase 1, antes da implementação)

Todos os 5 arquivos de teste falharam antes do código:
- `shared/tests/docker-stack-sources.test.ts`: `EXIT=1` (`Cannot find module '../docker/stack-sources'`).
- `shared/tests/docker-stack-graph.test.ts`: `EXIT=1` (`Cannot find module '../docker/stack-sources'`).
- `shared/tests/docker-stacks.test.ts`: `EXIT=1` (`AC-006` a `AC-009` retornaram `-1` por ausência de `docker stack adopt`; `AC-010` falhou porque `save` ainda aceitava stack não gerida e `export` ainda existia).
- `shared/tests/docker-stacks-api.test.ts`: `EXIT=1` (`GET /api/v1/docker/stacks` ainda não trazia `source`).
- `shared/tests/docker-mcp-parity.test.ts`: `EXIT=1` (`AC-014` e `AC-015` falharam: faltavam as 4 tools novas e sobrava `docker_stack_export`).

## Evidência da migração `0006_managed_stacks` (banco temporário)

Executado com `openServiceDb({ path: "<tmp>/service.db" })`:

- `SELECT * FROM schema_migrations ORDER BY version`: versões `1 (metrics)`, `2 (auth)`, `3 (operations)`, `4 (pin)`, `5 (history_indexes)`, `6 (managed_stacks)`.
- `PRAGMA table_info(managed_stacks)`:
  - `name` (`TEXT`, PK)
  - `source_path` (`TEXT`, `NOT NULL`, índice único `managed_stacks_source_path_uidx`)
  - `source_sha256` (`TEXT`)
  - `origin` (`TEXT`, `NOT NULL`, `CHECK (origin IN ('adopted', 'setupvibe', 'portainer'))`)
  - `adopted_at` (`TEXT`, `NOT NULL`)
  - `updated_at` (`TEXT`, `NOT NULL`)
  - `deployed_at` (`TEXT`)
  - `deployed_sha256` (`TEXT`)

## Verificações executadas (GREEN)

Todos os comandos rodados a partir de `/home/luizeof/hub` em subshell `(cd setupvibe && ...)` com `timeout ... < /dev/null`:

- `shared/tests/docker-stack-sources.test.ts`: **6 pass, 0 fail** (36 expects)
- `shared/tests/docker-stack-graph.test.ts`: **3 pass, 0 fail** (22 expects)
- `shared/tests/docker-stacks.test.ts`: **7 pass, 0 fail** (61 expects)
- `shared/tests/docker-stacks-api.test.ts`: **2 pass, 0 fail** (21 expects)
- `shared/tests/docker-mcp-parity.test.ts`: **5 pass, 0 fail** (70 expects)
- `shared/tests/service-db.test.ts`: **3 pass, 0 fail**
- `shared/tests/docker-commands.test.ts`: **3 pass, 0 fail**
- `shared/tests/docker-logs.test.ts`: **2 pass, 0 fail**
- `shared/tests/docker-logs-api.test.ts`: **4 pass, 0 fail**
- `shared/tests/docker-service-actions.test.ts`: **4 pass, 0 fail**
- `shared/tests/docker-swarm.test.ts`: **pass, 0 fail**
- `shared/tests/service-api-docker.test.ts`: **pass, 0 fail**
- `shared/tests/service-docker.test.ts`: **pass, 0 fail**
- `shared/tests/mcp-stdio-parity.test.ts`: **6 pass, 0 fail** (373 expects, snapshot atualizado)
- `shared/tests/service-mcp-http.test.ts`: **pass, 0 fail**
- `shared/tests/service-mcp-tools.test.ts`: **pass, 0 fail**
- `shared/tests/mcp-tools.test.ts`: **20 pass, 0 fail**
- `shared/tests/mcp-editions.test.ts`: **pass, 0 fail**
- `shared/tests/service-api-openapi.test.ts`: **pass, 0 fail**
- `shared/tests/service-api-openapi-explorer.test.ts`: **pass, 0 fail**
- `shared/tests/service-openapi-cli.test.ts`: **pass, 0 fail**
- `shared/tests/parity.test.ts`: **3 pass, 0 fail**
- `shared/tests/service-api-parity.test.ts`: **4 pass, 0 fail**
- `shared/tests/service-api-parity-ops.test.ts`: **12 pass, 0 fail**
- `shared/tests/cli-contracts.test.ts`: **4 pass, 0 fail**
- `shared/tests/help-examples-edition.test.ts`: **3 pass, 0 fail**
- `shared/tests/service-commands.test.ts`: **4 pass, 0 fail**

## Conferência real (somente leitura)

Comando executado com `SETUPVIBE_HOME` em pasta temporária descartada ao final:

```text
STACK     STATE      SCORE  COMMON                                                         PATH
n8n-v3    unmanaged  410    n8n_v3_editor, n8n_v3_runners, n8n_v3_webhooks, n8n_v3_worker  /home/luizeof/stacks-internos/n8n-v3/n8n.yaml
postgres  unmanaged  175    postgres                                                       /home/luizeof/stacks-internos/postgres/postgres.yaml
redis     unmanaged  175    redis                                                          /home/luizeof/stacks-internos/redis/redis.yaml
```

As três stacks em produção tiveram exatamente o arquivo fonte esperado em primeiro lugar, sem nenhuma ação de escrita no Docker ou no `~/.setupvibe` real.

## Decisões e pendências para o Lote 2

- **Configuração**: `docker.stackSearchPaths` foi adicionada em `setupvibe/shared/core/config/settings.ts` (tipo `string`, caminhos absolutos ou iniciados por `~` separados por vírgula).
- **Typecheck**: `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` reportam apenas 1 erro, esperado e deixado para o Lote 2 conforme instrução do brief:
  - `shared/tui/docker-stacks.ts:13:52 - error TS2305: Module '"../docker/stacks.ts"' has no exported member 'ExportStackResult'.`
- Nenhuma operação Git, ClickUp, edição de TUI/web/docs ou comando destrutivo no Docker foi executado.
