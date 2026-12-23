# Brief do lote 3 da spec 0089: manuais e capturas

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
  `docker stack show redis`, `docker stack candidates`, `docker stack graph redis` e o `--dry-run`
  das ações. Nos manuais, não copie valores de variáveis com senha ou chave
  (por exemplo `N8N_ENCRYPTION_KEY`): use a stack `redis` ou um exemplo
  `demo` com `nginx:alpine`.
- Siga a skill `setupvibe-docs` (`setupvibe/.agents/skills/setupvibe-docs/SKILL.md`)
  e `setupvibe/MARKDOWN.md`. Escreva em pt-BR nos arquivos em português e
  em inglês nos de `en/`, com frases diretas e exemplos reais tirados do
  binário (`bun run main.ts linux docker stack --help`, `... deploy --help`,
  `bun run main.ts linux mcp --list --json`).

## O que documentar (spec 0089, já implementado)

Leia `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/spec.md` e os
relatórios `relatorio-lote-1.md` e `relatorio-lote-2.md` da mesma pasta.
Atualize o que a 0088 documentou: a geração de YAML a partir dos serviços
(`docker stack export`, rota `/export`, tool `docker_stack_export`, tecla
`g`, botão Gerar YAML) saiu do produto e precisa sumir de todos os manuais.

- Commands novos: `docker stack candidates [<name>]`,
  `docker stack adopt <name> --file <path> [--dry-run] [--yes]`,
  `docker stack release <name> [--dry-run] [--yes]`,
  `docker stack graph <name>`; `docker stack save` com `--base-sha256`;
  `docker stacks` e `docker stack show` com a fonte.
- Como funciona: a stack adotada fica gravada na tabela `managed_stacks`
  do `service.db`; a edição grava no próprio arquivo fonte, com trava por
  sha256 e até 10 versões em `~/.setupvibe/stacks/<nome>/versions/`;
  validação e deploy rodam na pasta do arquivo fonte (caminhos relativos);
  stack sem fonte fica só leitura; remover uma stack adotada nunca apaga o
  arquivo fonte; a configuração `docker.stackSearchPaths` (padrão e
  formato) e como a busca ordena os candidatos.
- Rotas: `GET /api/v1/docker/stacks/candidates`,
  `GET /api/v1/docker/stacks/:name/graph`,
  `GET /api/v1/docker/stacks/:name/source`, `PUT .../file` com
  `baseSha256` e o 409; operações `adopt stack` e `release stack`;
  retire `/export` da tabela de rotas de `docs/user/12-servico-web-api-e-mcp.md`
  e do equivalente em inglês.
- MCP: `docker_stack_candidates`, `docker_stack_adopt`,
  `docker_stack_release`, `docker_stack_graph`, `base_sha256` em
  `docker_stack_save`; retire `docker_stack_export`.
- TUI: `f` Selecionar stacks (Espaço marca, Enter candidatos, `o` outro
  caminho, `s` salva com plano), `m` painel Mapa no detalhe, `e` edita o
  arquivo fonte; retire `g`.
- Web: `/docker/stacks/fontes` (Selecionar stacks do servidor) e
  `/docker/stacks/:name/mapa` (Mapa), abas Serviços, Mapa e Arquivo fonte no
  detalhe, conflito no editor.
- Exemplos de saída só com leituras e pasta de dados isolada (veja no
  relatório do lote 1 como isolar), com a stack `redis`; sem conteúdo de
  arquivos com senha.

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

Escreva `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-3.md`
com arquivos alterados, comandos e resultados e pendências. Ao terminar:

```bash
hc send t4gh 'Lote 3 da 0089 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-3.md'
```
