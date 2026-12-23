# Brief do lote 3 da spec 0088: manuais e capturas

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec nem o código.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos em subshell: `(cd setupvibe && <comando>)`.
- Nunca rode `bun test` sem arquivo nem sem `timeout 300 ... < /dev/null`.
- **Não faça deploy nem remoção reais de stack nesta máquina** (há stacks de
  produção). Para exemplos de saída, use só leituras:
  `(cd setupvibe && bun run main.ts linux docker stacks)`,
  `docker stack show redis`, `docker stack export redis`, e o `--dry-run`
  das ações. Nos manuais, não copie valores de variáveis com senha ou chave
  (por exemplo `N8N_ENCRYPTION_KEY`): use a stack `redis` ou um exemplo
  `demo` com `nginx:alpine`.
- Siga a skill `setupvibe-docs` (`setupvibe/.agents/skills/setupvibe-docs/SKILL.md`)
  e `setupvibe/MARKDOWN.md`. Escreva em pt-BR nos arquivos em português e
  em inglês nos de `en/`, com frases diretas e exemplos reais tirados do
  binário (`bun run main.ts linux docker stack --help`, `... deploy --help`,
  `bun run main.ts linux mcp --list --json`).

## O que documentar (spec 0088, já implementado)

Leia `setupvibe/specs/in-progress/0088-swarm-stacks/spec.md` e os relatórios
`relatorio-lote-1.md` e `relatorio-lote-2.md` da mesma pasta.

- Commands `docker stacks`, `docker stack show <name> [--yaml]`,
  `docker stack export <name> [--save] [--yes]`,
  `docker stack save <name> --file <path|-> [--dry-run]`,
  `docker stack deploy <name> [--prune] [--dry-run] [--yes]` e
  `docker stack remove <name> [--delete-file] [--dry-run] [--yes]`.
- Onde ficam os arquivos (`~/.setupvibe/stacks/<nome>/stack.yml`, versões em
  `versions/`, no máximo 10, permissões `0700` e `0600`; a stack `portainer`
  usa `~/.setupvibe/portainer/stack.yml`), a regra do nome, o limite de
  512 KiB, a validação por `docker stack config` e a exigência do CLI
  `docker` 25 ou superior para salvar, fazer deploy e remover.
- O YAML gerado para stacks criadas fora do SetupVibe e o aviso de revisão.
- Rotas `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`,
  `GET /api/v1/docker/stacks/:name/export` e
  `PUT /api/v1/docker/stacks/:name/file`; deploy e remoção pelo
  `POST /api/v1/operations`. Inclua as quatro rotas na tabela de rotas do
  capítulo `docs/user/12-servico-web-api-e-mcp.md` e no equivalente em
  inglês, se houver (a validação do repositório confere essa tabela).
- As seis tools do MCP (`docker_stacks`, `docker_stack_show`,
  `docker_stack_export`, `docker_stack_save`, `docker_stack_deploy`,
  `docker_stack_remove`), por stdio e por HTTP, com `dry_run` e `confirm`.
- TUI: coleção Stacks no ciclo de `Tab`, `Enter` detalhe, `l` logs do
  serviço, `n` nova, `e` editar no editor do terminal (`$VISUAL`, `$EDITOR`,
  `nano` ou `vi`), `g` gerar YAML, `d` deploy (`p` alterna o prune), `x`
  remover (nome digitado, `Tab` alterna apagar o arquivo).
- Web: coleção Stacks no módulo Docker, `/docker/stacks/:name`,
  `/docker/stacks/new`, `/docker/stacks/:name/edit`, Validar, Salvar, Salvar
  e fazer deploy, remoção com o nome digitado.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Hoje elas ficam nos manuais `mcp.md`, `cli.md` e
`tui.md` de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e
`en/`), em `docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`. Se o
`docs:catalog` gerar algum desses blocos, rode o gerador do repositório em
vez de editar o bloco à mão.

Inclua também, em pt-BR e en, uma seção curta sobre stacks na página do
Docker e Swarm e na do serviço web que já existirem em `setupvibe/docs/`
(procure por Swarm, Portainer e pela seção de logs que a 0087 escreveu), e no
manual do usuário `setupvibe/docs/user/` onde ele trata da tela Docker.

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

Escreva `setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-3.md`
com arquivos alterados, comandos e resultados e pendências. Ao terminar:

```bash
hc send t4gh 'Lote 3 da 0088 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-3.md'
```
