# Relatório do Lote 3 — Spec 0089 (`0089-swarm-stacks-fonte`, manuais e capturas)

## Resumo

Atualizada toda a documentação oficial em pt-BR e en para a spec 0089, com
retirada completa das referências à reconstrução de YAML (`docker stack export`,
rota `/export`, tool `docker_stack_export`, tecla `g`, botão Gerar YAML),
inclusão dos novos commands, rotas HTTP, tools MCP, telas web/TUI e da chave
`docker.stackSearchPaths`, além da regeneração das capturas da TUI e do
manifesto.

## Arquivos alterados

### Referências por edição (pt-BR e en)

- `setupvibe/remote/docs/cli.md`, `setupvibe/remote/docs/en/cli.md`
- `setupvibe/omarchy/docs/cli.md`, `setupvibe/omarchy/docs/en/cli.md`
- `setupvibe/linux/docs/cli.md`, `setupvibe/linux/docs/en/cli.md`
- `setupvibe/server/docs/cli.md`, `setupvibe/server/docs/en/cli.md`
  - Adicionados `docker stack candidates`, `docker stack adopt`,
    `docker stack release` e `docker stack graph` (com todas as subseções,
    argumentos, options, códigos de saída da edição e 5 exemplos distintos).
  - Atualizados `docker stacks`, `docker stack`, `docker stack show`,
    `docker stack save` (opção `--base-sha256`, gravação no próprio arquivo
    fonte e versões em `~/.setupvibe/stacks/<nome>/versions/`),
    `docker stack deploy` (validação e deploy na pasta do arquivo fonte) e
    `docker stack remove` (nunca apaga arquivo fonte adotado).
  - Removido `docker stack export`.
- `setupvibe/remote/docs/mcp.md`, `setupvibe/remote/docs/en/mcp.md`
- `setupvibe/omarchy/docs/mcp.md`, `setupvibe/omarchy/docs/en/mcp.md`
- `setupvibe/linux/docs/mcp.md`, `setupvibe/linux/docs/en/mcp.md`
- `setupvibe/server/docs/mcp.md`, `setupvibe/server/docs/en/mcp.md`
  - Atualizada a lista HTTP de 23 para 26 tools de Docker.
  - Adicionadas `docker_stack_candidates`, `docker_stack_adopt`,
    `docker_stack_release` e `docker_stack_graph`.
  - Atualizadas `docker_stacks`, `docker_stack_show`, `docker_stack_save`
    (`base_sha256`), `docker_stack_deploy` e `docker_stack_remove`.
  - Removida `docker_stack_export`.
- `setupvibe/remote/docs/tui.md`, `setupvibe/remote/docs/en/tui.md`
- `setupvibe/omarchy/docs/tui.md`, `setupvibe/omarchy/docs/en/tui.md`
- `setupvibe/linux/docs/tui.md`, `setupvibe/linux/docs/en/tui.md`
- `setupvibe/server/docs/tui.md`, `setupvibe/server/docs/en/tui.md`
  - Documentadas `f` (Selecionar stacks: `Espaço`, `Enter`, `o`, `s`), `m`
    (painel Mapa no detalhe) e `e` (edição do arquivo fonte com
    `--base-sha256` e conflito), além das telas web `/docker/stacks/fontes` e
    `/docker/stacks/:name/mapa`; removida a tecla `g`.
- `setupvibe/remote/docs/configuration.md`, `setupvibe/remote/docs/en/configuration.md`
- `setupvibe/omarchy/docs/configuration.md`, `setupvibe/omarchy/docs/en/configuration.md`
- `setupvibe/linux/docs/configuration.md`, `setupvibe/linux/docs/en/configuration.md`
- `setupvibe/server/docs/configuration.md`, `setupvibe/server/docs/en/configuration.md`
- `setupvibe/platforms/macos/docs/configuration.md`, `setupvibe/platforms/macos/docs/en/configuration.md`
- `setupvibe/platforms/windows/docs/configuration.md`, `setupvibe/platforms/windows/docs/en/configuration.md`
- `setupvibe/platforms/wsl/docs/configuration.md`, `setupvibe/platforms/wsl/docs/en/configuration.md`
  - Adicionada a chave `docker.stackSearchPaths` (`string`, padrão
    `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~`).

### Mapas, catálogo, conceitos, itens e guia do usuário

- `setupvibe/docs/comandos.md`, `setupvibe/docs/en/commands.md` — tabela de
  disponibilidade e entradas atualizadas (novos subcommands, `--base-sha256` e
  remoção de `docker stack export`).
- `setupvibe/docs/comandos/README.md`, `setupvibe/docs/en/commands/README.md` —
  blocos de catálogo regenerados por `bun run docs:catalog`.
- `setupvibe/docs/conceitos/servico-web-e-mcp.md`,
  `setupvibe/docs/en/concepts/web-service-and-mcp.md` — atualizadas rotas
  HTTP, operações `adopt stack`/`release stack`, telas web/TUI e 26 tools MCP.
- `setupvibe/docs/itens/devops/docker.md`,
  `setupvibe/docs/en/items/devops/docker.md` — atualizada a seção de stacks do
  Swarm e as 26 tools de Docker no MCP.
- `setupvibe/docs/user/07-servidor-e-seguranca.md` — atualizada a menção de
  stacks do Swarm com `managed_stacks`, `--base-sha256` e preservação do
  arquivo fonte adotado.
- `setupvibe/docs/user/12-servico-web-api-e-mcp.md` — atualizadas a tabela de
  rotas HTTP (removida `/export`, incluídas `/candidates`, `/graph`, `/source`
  e `baseSha256`/409 em `PUT .../file`), a seção de Stacks (web/TUI e exemplo
  somente leitura de `redis` com `SETUPVIBE_HOME` isolado) e as 26 tools MCP.

### Capturas

- `setupvibe/docs/images/tui/` e manifesto regenerados por
  `bun run screenshots` (`390 screenshots, 362 rendered, 28 unchanged`).

## Comandos executados e resultados

Todos executados a partir de `/home/luizeof/hub` em subshell
`(cd setupvibe && ...)` com `timeout ... < /dev/null`, sem operações destrutivas
no Docker, sem Git e sem ClickUp:

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun run docs:catalog < /dev/null)` | `0 created, 2 updated (114 items, 16 kits in pt-BR and en)` |
| `(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)` | `docs:catalog: OK (114 items, 16 kits in pt-BR and en)` |
| `(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)` | **100.0%** em todas as 7 edições e `github`, em `pt-BR` e `en` (`0 missing`) |
| `(cd setupvibe && timeout 1500 bun run screenshots < /dev/null)` | `390 screenshots, 362 rendered, 28 unchanged (79.8s)` |
| `(cd setupvibe && timeout 300 bun test shared/tests/screenshots-fresh.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-github.test.ts shared/tests/remote-docs.test.ts < /dev/null)` | **103 pass, 0 fail** (4160 expects em 7 arquivos) |
| `(cd setupvibe && npx --yes markdownlint-cli2 <80 arquivos .md alterados>)` | **0 issues in 0 files** |

## Conferência de leituras somente leitura (exemplo `redis`)

Executadas com `SETUPVIBE_HOME` em pasta temporária descartada ao final:

- `bun run main.ts linux docker stacks`
- `bun run main.ts linux docker stack show redis`
- `bun run main.ts linux docker stack candidates redis`
- `bun run main.ts linux docker stack graph redis`

Nenhum deploy, remoção ou gravação em `~/.setupvibe` real foi executado, e
nenhum valor de variável com senha/chave foi copiado para os manuais.

## Pendências

- Nenhuma pendência no escopo do lote 3.
- Revisão final, `bun run validate`, Git, release e ClickUp ficam com o
  orquestrador (`t4gh`).
