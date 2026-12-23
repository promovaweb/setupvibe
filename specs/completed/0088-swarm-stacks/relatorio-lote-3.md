# Relatório do lote 3 da spec 0088 (T025: manuais e capturas)

## Resumo

Documentados todos os commands, rotas HTTP, tools do MCP, teclas da TUI e
telas web da spec 0088 (gestão de stacks do Docker Swarm) nas quatro edições
com Docker (`remote`, `omarchy`, `linux` e `server`), nos dois idiomas
(pt-BR e `en`), nos mapas e índices de commands e nos guias de Docker, Swarm,
serviço web e usuário. A cobertura do `docs:coverage` fechou em **100,0%** em
todas as edições e idiomas (incluindo `github`), com 0 erros no
`markdownlint-cli2` e todos os testes de documentação passando.

A geração de capturas (`bun run screenshots` e `screenshots-fresh.test.ts`)
ficou bloqueada por um bug pré-existente em `scripts/screenshot-capture.ts`
(código fora do escopo permitido deste lote), detalhado em **Pendências**.

## Arquivos alterados (34 arquivos Markdown)

### Mapas e índices de commands

- `setupvibe/docs/comandos.md`
- `setupvibe/docs/en/commands.md`
- `setupvibe/docs/comandos/README.md` (gerado por `bun run docs:catalog`)
- `setupvibe/docs/en/commands/README.md` (gerado por `bun run docs:catalog`)

### Manuais CLI, MCP e TUI por edição (pt-BR e en)

- `setupvibe/remote/docs/cli.md` e `setupvibe/remote/docs/en/cli.md`
- `setupvibe/remote/docs/mcp.md` e `setupvibe/remote/docs/en/mcp.md`
- `setupvibe/remote/docs/tui.md` e `setupvibe/remote/docs/en/tui.md`
- `setupvibe/omarchy/docs/cli.md` e `setupvibe/omarchy/docs/en/cli.md`
- `setupvibe/omarchy/docs/mcp.md` e `setupvibe/omarchy/docs/en/mcp.md`
- `setupvibe/omarchy/docs/tui.md` e `setupvibe/omarchy/docs/en/tui.md`
- `setupvibe/linux/docs/cli.md` e `setupvibe/linux/docs/en/cli.md`
- `setupvibe/linux/docs/mcp.md` e `setupvibe/linux/docs/en/mcp.md`
- `setupvibe/linux/docs/tui.md` e `setupvibe/linux/docs/en/tui.md`
- `setupvibe/server/docs/cli.md` e `setupvibe/server/docs/en/cli.md`
- `setupvibe/server/docs/mcp.md` e `setupvibe/server/docs/en/mcp.md`
- `setupvibe/server/docs/tui.md` e `setupvibe/server/docs/en/tui.md`

### Guias de Docker, Swarm, serviço web e manual do usuário

- `setupvibe/docs/conceitos/servico-web-e-mcp.md`
- `setupvibe/docs/en/concepts/web-service-and-mcp.md`
- `setupvibe/docs/itens/devops/docker.md`
- `setupvibe/docs/en/items/devops/docker.md`
- `setupvibe/docs/user/07-servidor-e-seguranca.md`
- `setupvibe/docs/user/12-servico-web-api-e-mcp.md` (incluindo as 4 rotas HTTP
  de stacks na tabela de rotas, a atualização para 23 tools de Docker no MCP
  por HTTP e as visões web `/docker/stacks*`)

## Comandos executados e resultados

Todos os comandos foram executados a partir de `/home/luizeof/hub` em
subshell `(cd setupvibe && ...)` sem deploy ou remoção real de stacks.

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun run docs:catalog < /dev/null)` | OK (`0 created, 2 updated`) |
| `(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)` | OK (`114 items, 16 kits in pt-BR and en`) |
| `(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)` | **100.0%** em todas as 7 edições e `github` (pt-BR e `en`) |
| `(cd setupvibe && timeout 300 bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-github.test.ts shared/tests/remote-docs.test.ts < /dev/null)` | **101 pass, 0 fail** (4102 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/service-docs-chapter.test.ts shared/tests/docs-web-pages.test.ts < /dev/null)` | **14 pass, 0 fail** (274 expects) |
| `(cd setupvibe && npx --yes markdownlint-cli2 <34 arquivos alterados>)` | **0 issues in 0 files** |
| `(cd setupvibe && timeout 1500 bun run screenshots < /dev/null)` | **Falhou (exit 1)** — ver Pendências |
| `(cd setupvibe && timeout 300 bun test shared/tests/screenshots-fresh.test.ts < /dev/null)` | **0 pass, 2 fail** — mesmo erro de `scripts/screenshot-capture.ts` |

## Pendências

- **Bloqueio em `bun run screenshots` e `shared/tests/screenshots-fresh.test.ts`**:
  Em `setupvibe/scripts/screenshot-capture.ts` (linhas 331–338, função
  `dockerFlow`), o fixture `collections` define apenas `containers`,
  `services`, `networks`, `volumes` e `images`, sem a chave `stacks`.
  Com a coleção `Stacks` adicionada na spec 0088, `shared/tui/docker.ts:1034`
  tenta ler `rows.get("stacks")!.length` e lança erro porque
  `collections["stacks"]` é `undefined`, travando o painel em
  `Reading Docker…` e falhando `wait(..., "the container list")`.
  Como o brief proíbe editar código neste lote, `scripts/screenshot-capture.ts`
  não foi alterado. Basta incluir `stacks: []` (ou stacks de exemplo) em
  `collections` em `scripts/screenshot-capture.ts:336` e rodar
  `(cd setupvibe && timeout 1500 bun run screenshots < /dev/null)` seguido de
  `bun test shared/tests/screenshots-fresh.test.ts`.
