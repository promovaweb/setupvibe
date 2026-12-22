# Brief do lote 3 da spec 0087: manuais e capturas

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec nem o código.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos em subshell: `(cd setupvibe && <comando>)`.
- Nunca rode `bun test` sem arquivo nem sem `timeout 300 ... < /dev/null`.
- Siga a skill `setupvibe-docs` (`setupvibe/.agents/skills/setupvibe-docs/SKILL.md`)
  e `setupvibe/MARKDOWN.md`. Escreva em pt-BR nos arquivos em português e
  em inglês nos de `en/`, com frases diretas e exemplos reais de comando e
  saída tirados do binário (`(cd setupvibe && bun run main.ts linux docker logs --help)`
  e `bun run main.ts linux mcp --list --json`).

## O que documentar (spec 0087, já implementado)

- Command `docker logs <container|service> <ref>` (`--follow`, `--tail`,
  `--since`, `--timestamps`).
- Commands `docker service scale <ref> <réplicas>`, `docker service restart <ref>`
  e `docker service remove <ref>` (`--dry-run`, `--yes`,
  `--service-version`), com as recusas: serviço global não escala; serviço
  de stack não é removido sozinho.
- Rotas `GET /api/v1/docker/logs` e `GET /api/v1/docker/logs/stream` (SSE).
- As 17 tools de Docker no MCP (stdio e HTTP): leituras, `docker_logs` (até
  1000 linhas, `since`), ações com `dry_run` e `confirm`. Por HTTP, nenhuma
  tool de Docker aparece com o acesso ao Docker desligado.
- TUI: tecla `l` abre os logs ao vivo (`p` pausa, `/` filtra, `Esc` volta);
  em serviços, `s` escala, `r` reinicia e `x` remove.
- Web: ação Logs em contêineres e serviços, tela `/docker/logs/:kind/:ref`,
  Escalar, Reiniciar e Remover na lista de serviços.

Leia `setupvibe/specs/planned/0087-swarm-logs-servicos/spec.md` para os
detalhes e o comportamento exato.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Hoje elas ficam em:

- `remote|omarchy|linux|server/docs/mcp.md` e `.../docs/en/mcp.md`
- `remote|omarchy|linux|server/docs/cli.md` e `.../docs/en/cli.md`
- `remote|omarchy|linux|server/docs/tui.md` e `.../docs/en/tui.md`
- `docs/comandos.md`, `docs/en/commands.md`, `docs/comandos/README.md`,
  `docs/en/commands/README.md`

Inclua também, em pt-BR e en, uma seção curta sobre logs e serviços do Swarm
na página do serviço web e no conceito do Docker que já existirem em
`setupvibe/docs/` (procure por Swarm e Portainer), e no manual do usuário
`setupvibe/docs/user/` quando ele tiver a tela Docker.

## Arquivos que você pode alterar

- os arquivos `.md` listados acima e as páginas de `setupvibe/docs/`,
  `setupvibe/docs/en/` e `setupvibe/docs/user/` que tratam de Docker, Swarm,
  serviço web, MCP e commands
- as capturas: rode `(cd setupvibe && timeout 1500 bun run screenshots < /dev/null)`
  e deixe as imagens e o manifesto que ele gerar
- o relatório (abaixo)

## Verificações

```bash
(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/screenshots-fresh.test.ts < /dev/null)
```

O `docs:coverage` precisa sair com 100% em todas as edições e idiomas.

## Relatório e aviso final

Escreva `setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-3.md`
com arquivos alterados, comandos e resultados e pendências. Ao terminar:

```bash
hc send t4gh 'Lote 3 da 0087 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/planned/0087-swarm-logs-servicos/relatorio-lote-3.md'
```
