# Relatório do lote 1 da spec 0087: testes RED, servidor e MCP

## Arquivos criados e alterados

### Criados

- `setupvibe/shared/docker/logs.ts` — leitor e stream de logs de contêineres e serviços Swarm via Docker Engine API (demultiplexação do frame de 8 bytes `stdout`/`stderr`, modo `tty`, `tail`, `since`, `timestamps`, extração de `task` e `node` do `details=1`, corte seguro em UTF-8 em 16 KiB com ` [truncated]`, validação de Swarm ativo e abort imediato ao fechar).
- `setupvibe/shared/tests/docker-logs.test.ts` — testes de unidade/CLI (AC-002 + modo TTY).
- `setupvibe/shared/tests/docker-logs-api.test.ts` — testes das rotas HTTP e SSE de logs (AC-001, AC-003, AC-010 + limite de 4 streams por sessão e abort ao desconectar).
- `setupvibe/shared/tests/docker-service-actions.test.ts` — testes de `docker service scale|restart|remove` (AC-004, AC-005, AC-006, AC-012).
- `setupvibe/shared/tests/docker-mcp-parity.test.ts` — testes das 17 tools de Docker no MCP e paridade 1:1 com os commands (AC-007, AC-008, AC-009, AC-011, AC-013).

### Alterados

- `setupvibe/shared/service/sources/docker.ts` — `DockerClient.send` passou a aceitar `body?: unknown` em JSON (para `POST /services/{id}/update?version=N`) e foi adicionado `DockerClient.stream(path, signal)` sem timeout curto para fluxos de logs.
- `setupvibe/shared/commands/docker.ts` — adicionados `docker logs <container|service> <ref>` (`--follow`, `--tail`, `--since`, `--timestamps`) e `docker service scale|restart|remove` (`--dry-run`, `--yes`, `--version`, recusa de serviço global, recusa de serviço de stack com `com.docker.stack.namespace`, incremento de `ForceUpdate`, conflito de versão, log de operação e checagem de acesso ao Docker).
- `setupvibe/shared/service/api/routes/docker.ts` — adicionadas `GET /api/v1/docker/logs` e `GET /api/v1/docker/logs/stream` (SSE com `event: line` e `event: end`, limite de 4 streams por sessão com HTTP 429 `too_many_streams`, fechamento imediato do pedido ao Engine ao desconectar).
- `setupvibe/shared/service/api/openapi.ts` — adicionados status `502` e resumos/descrições de `GET /api/v1/docker/logs` e `GET /api/v1/docker/logs/stream`.
- `setupvibe/shared/mcp/tools.ts` — registradas as 17 tools de Docker (`docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes`, `docker_images`, `docker_logs`, `docker_container_start|stop|restart|remove`, `docker_service_scale|restart|remove`, `docker_image_remove`, `docker_volume_remove`, `docker_network_remove`) chamando os commands registrados, com `dry_run: true` por padrão, `confirm: true` exigido nas mutações (código 2 sem `confirm`) e `tail` limitado a 1000 em `docker_logs`.
- `setupvibe/shared/tests/mcp-tools.test.ts` — atualizada a lista e a contagem esperada de tools do catálogo (`23` → `40`, somando as 17 tools `docker_*`).

## RED observado antes do código (T001–T013)

Todos os 13 cenários (`AC-001` a `AC-013`) falharam antes da implementação:

- `shared/tests/docker-logs.test.ts`: **0 pass, 1 fail** — `Cannot find module '../docker/logs.ts'` (AC-002).
- `shared/tests/docker-logs-api.test.ts`: **0 pass, 3 fail** — rotas `/api/v1/docker/logs` e `/api/v1/docker/logs/stream` responderam `404` em AC-001, AC-003 e AC-010.
- `shared/tests/docker-service-actions.test.ts`: **0 pass, 4 fail** — commands `docker service scale|restart|remove` ausentes (`code: -1`, `message: ""`) em AC-004, AC-005, AC-006 e AC-012.
- `shared/tests/docker-mcp-parity.test.ts`: **0 pass, 5 fail** — catálogo sem nenhuma tool `docker_*` (AC-007) e handlers `docker_logs`, `docker_service_remove`, `docker_service_restart` `undefined` (AC-008, AC-009, AC-011, AC-013).

## Verificações executadas (pós-implementação)

### Novos testes e typecheck

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun test shared/tests/docker-logs.test.ts < /dev/null)` | **2 pass, 0 fail** |
| `(cd setupvibe && timeout 300 bun test shared/tests/docker-logs-api.test.ts < /dev/null)` | **4 pass, 0 fail** |
| `(cd setupvibe && timeout 300 bun test shared/tests/docker-service-actions.test.ts < /dev/null)` | **4 pass, 0 fail** |
| `(cd setupvibe && timeout 300 bun test shared/tests/docker-mcp-parity.test.ts < /dev/null)` | **5 pass, 0 fail** |
| `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)` | **0 erros** (`tsc --noEmit` na raiz e em `web`) |

### Testes existentes rodados

| Arquivo | Resultado |
| --- | --- |
| `shared/tests/docker-commands.test.ts` | **3 pass, 0 fail** |
| `shared/tests/docker-swarm.test.ts` | **12 pass, 0 fail** |
| `shared/tests/service-docker.test.ts` | **3 pass, 0 fail** |
| `shared/tests/service-api-docker.test.ts` | **3 pass, 0 fail** |
| `shared/tests/service-api-openapi.test.ts` | **3 pass, 0 fail** |
| `shared/tests/service-api-openapi-explorer.test.ts` | **6 pass, 0 fail** |
| `shared/tests/service-openapi-cli.test.ts` | **4 pass, 0 fail** |
| `shared/tests/mcp-tools.test.ts` | **20 pass, 0 fail** (ajustado para 40 tools) |
| `shared/tests/mcp-editions.test.ts` | **17 pass, 0 fail** |
| `shared/tests/cli-contracts.test.ts` | **4 pass, 0 fail** |
| `shared/tests/help-examples-edition.test.ts` | **3 pass, 0 fail** |
| `shared/tests/mcp-stdio-parity.test.ts` | **0 pass, 6 fail** (ver pendências abaixo) |
| `shared/tests/service-mcp-tools.test.ts` | **5 pass, 3 fail** (ver pendências abaixo) |
| `shared/tests/service-mcp-http.test.ts` | **4 pass, 1 fail** (ver pendências abaixo) |

## Testes antigos ajustados

- `setupvibe/shared/tests/mcp-tools.test.ts`: atualizada a lista ordenada de handlers e `catalog.tools.length` de `23` para `40` por causa das 17 tools `docker_*` adicionadas na edição `linux` (spec 0087).

## Pendências e arquivos fora da lista fechada do brief

Não alterei os dois arquivos abaixo por estarem fora da lista de arquivos permitidos deste lote; o orquestrador precisa decidir/aplicar o ajuste antes do `bun run validate`:

1. **`setupvibe/shared/service/mcp-http/tools.ts`** (e testes `shared/tests/mcp-stdio-parity.test.ts`, `shared/tests/service-mcp-tools.test.ts`, `shared/tests/service-mcp-http.test.ts`):
   - `registerServiceTools` ainda registra as 6 tools de leitura `docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes` e `docker_images` quando `options.docker === true`.
   - Como essas 6 tools agora também são registradas em `shared/mcp/tools.ts` (stdio + HTTP via `buildServer`), o SDK MCP lança `Error: Tool docker_info is already registered` quando o MCP HTTP roda com `docker: true` (quebrando `mcp-stdio-parity.test.ts` e `service-mcp-tools.test.ts`).
   - Além disso, os testes antigos de spec 0032 (`service-mcp-http.test.ts`, `service-mcp-tools.test.ts`, `mcp-stdio-parity.test.ts` + snapshot de `mcp --list`) assumiam que `docker_*` só existia no MCP HTTP quando `docker: true` e nunca no stdio; será necessário remover o registro duplicado das 6 tools em `shared/service/mcp-http/tools.ts` (ou filtrar/ocultar `docker_*` no HTTP quando `dockerEnabled()` for `false`, conforme a política desejada) e atualizar o snapshot e as asserções desses três testes.
2. **`setupvibe/shared/parity.ts`**:
   - O catálogo fechado de `POST /api/v1/operations` (`shared/service/api/operations/catalog.ts`) lê os commands permitidos de `webOperations(edition)` em `shared/parity.ts`.
   - Para a web (lote 2) e o MCP HTTP (`machineCommands`) executarem `docker service scale`, `docker service restart` e `docker service remove` via `POST /api/v1/operations`, será preciso adicionar essas três ações na linha `docker` de `shared/parity.ts` (e a leitura `GET /api/v1/docker/logs`).
