# Brief do lote 1 da spec 0087: testes RED, servidor e MCP

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Nunca rode a suíte inteira com `bun test` puro: ela trava quando o stdin
  não é `/dev/null`. Rode por arquivo, sempre assim:
  `(cd setupvibe && timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)` se existir no
  `package.json`.
- Código, nomes, mensagens da CLI e da API em inglês, como o resto do
  SetupVibe. Comentários de documentação no padrão dos arquivos vizinhos.
- Nenhum teste usa rede nem o Docker real: use um socket falso que responde
  como a Docker Engine API, no padrão dos testes existentes de Docker
  (procure em `setupvibe/shared/tests/` por `docker`).

## Leia antes

1. `setupvibe/specs/planned/0087-swarm-logs-servicos/spec.md` inteira
   (cenários AC-001 a AC-013, requisitos, seção 8 e seção 14).
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. `setupvibe/shared/commands/docker.ts`, `setupvibe/shared/service/sources/docker.ts`,
   `setupvibe/shared/service/api/routes/docker.ts`, `setupvibe/shared/service/api/live.ts`,
   `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/mcp/tools.ts`
   e os testes de Docker e de MCP que já existem.

## Tarefas deste lote

T001 a T017 da seção 14:

1. T001 a T013: um teste RED por cenário AC-001 a AC-013, nos quatro arquivos
   citados em cada tarefa. Cada caso traz um comentário `// SPECSFY: AC-0NN`
   com um AC só. Rode e confirme o RED antes do código (anote no relatório).
2. T014: `setupvibe/shared/docker/logs.ts` e o command `docker logs`
   (`--follow`, `--tail`, `--since`, `--timestamps`).
3. T015: `GET /api/v1/docker/logs` e `GET /api/v1/docker/logs/stream` (SSE com
   eventos `line` e `end`), sessão ou chave de API e acesso ao Docker, e a
   OpenAPI. No máximo 4 fluxos abertos por sessão. O pedido ao Engine fecha
   quando o cliente desconecta.
4. T016: `docker service scale|restart|remove` com plano, `--dry-run`, `--yes`,
   recusa de serviço global no scale, recusa de serviço com o rótulo
   `com.docker.stack.namespace` no remove, `ForceUpdate` no restart e
   `version` no update. Mesmas regras de permissão e log de operação das
   ações de contêiner.
5. T017: as 17 tools de Docker no MCP, listadas na seção 10 da spec
   ("Eventos e outros contratos"), no padrão da tool `remove` (`dry_run`
   verdadeiro por padrão, `confirm: true` para executar, `destructiveHint`).
   O teste de paridade confere que cada command de Docker tem tool.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/docker/logs.ts` (novo)
- `setupvibe/shared/commands/docker.ts`
- `setupvibe/shared/service/sources/docker.ts` (só se o cliente precisar de
  pedido em fluxo)
- `setupvibe/shared/service/api/routes/docker.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/docker-logs.test.ts` (novo)
- `setupvibe/shared/tests/docker-logs-api.test.ts` (novo)
- `setupvibe/shared/tests/docker-service-actions.test.ts` (novo)
- `setupvibe/shared/tests/docker-mcp-parity.test.ts` (novo)
- testes existentes que quebrarem por causa das mudanças (por exemplo
  contagem de tools do MCP, rotas da OpenAPI ou ajuda da CLI): ajuste a
  expectativa e liste cada um no relatório
- o relatório (abaixo)

Não toque em TUI, web, docs, inventários nem na spec. Se precisar de outro
arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-logs.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-logs-api.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-service-actions.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-mcp-parity.test.ts < /dev/null)
```

Rode também, um por vez e com o mesmo `timeout ... < /dev/null`, os testes
existentes de Docker, MCP, OpenAPI e ajuda da CLI.

## Relatório e aviso final

Escreva `setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-1.md`
com: arquivos alterados, o RED observado por arquivo, os comandos rodados com
o resultado, testes antigos ajustados e o motivo, e o que ficou pendente.

Ao terminar, avise o orquestrador:

```bash
hc send t4gh 'Lote 1 da 0087 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-1.md'
```
