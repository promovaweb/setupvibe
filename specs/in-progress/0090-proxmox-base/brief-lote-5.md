# Brief do lote 5 da spec 0090: manuais, guias e capturas do Proxmox

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec nem código.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos em subshell: `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp`.
- Nunca rode `bun test` sem arquivo nem sem `timeout 300 ... < /dev/null`.
- Nunca encerre processos por nome (`pkill`, `killall`).
- Siga a skill `setupvibe-docs`
  (`setupvibe/.agents/skills/setupvibe-docs/SKILL.md`) e
  `setupvibe/MARKDOWN.md`. Escreva em pt-BR nos arquivos em português e em
  inglês nos de `en/`, com frases diretas.
- Exemplos tirados do binário, com a pasta de dados isolada
  (`SETUPVIBE_HOME` numa pasta temporária): `bun run main.ts linux proxmox --help`,
  a ajuda de cada subcommand e `bun run main.ts linux mcp --list --json`.
  Não existe servidor Proxmox nesta máquina: as saídas de leitura dos
  exemplos vêm dos formatos dos testes `shared/tests/proxmox-*.test.ts`, com
  os mesmos nomes de exemplo (conexão `casa`, nós `pve1` e `pve2`, VM `100`
  `web`, contêiner `200` `db`).
- Nenhum segredo, nem de exemplo com cara de real. Use `PVE_TOKEN` como nome
  de variável e `root@pam!setupvibe` como identificador do token.
- Provedor de VPS em exemplo, quando aparecer, é `staycloud`.

## O que documentar (spec 0090, já implementado)

Leia `setupvibe/specs/in-progress/0090-proxmox-base/spec.md` e os relatórios
dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox connection list|add|test|remove`, `proxmox nodes`,
  `proxmox guests`, `proxmox guest show`, `proxmox storage` e
  `proxmox guest start|shutdown|stop|reboot|suspend|resume`, nas edições
  `remote`, `omarchy`, `linux` e `server`;
- dois modos de conexão: API com token (`--url`, `--token-id`, segredo por
  `--token-env`, `--token-stdin` ou credencial `proxmox.<nome>` do cofre) e
  local (`--local`, com `pvesh` no próprio nó);
- TLS verificado por padrão e `--insecure` explícito;
- ações com `--dry-run`, plano, confirmação, `--timeout` e o UPID da tarefa;
- rotas da API, nove tools do MCP, a página `/proxmox` da web e a aba
  Proxmox da TUI;
- códigos de saída novos ou reaproveitados e a capacidade `proxmox`.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão.

Escreva também, em pt-BR e en:

- uma página de conceito sobre o Proxmox no SetupVibe em `docs/conceitos/`
  (e o espelho em `docs/en/`), no padrão das páginas vizinhas: o que o
  módulo faz, API ou local, como criar o token no Proxmox com a permissão
  mínima (`VM.Audit`, `VM.PowerMgmt`, `Datastore.Audit`, `Sys.Audit`), onde
  fica o segredo, o aviso de TLS e o que fica para as próximas versões
  (criar, clonar, snapshots, backups, redes);
- a seção do Proxmox no guia do usuário `docs/user/`, onde ele trata das
  telas da web e da TUI;
- as entradas nos índices e nas páginas de edição (`docs/edicoes/`) que
  listam os módulos de cada edição.

Confira a ortografia do nome: Proxmox VE, `pvesh`, LXC.

## Arquivos que você pode alterar

- os arquivos `.md` citados acima e as páginas de `setupvibe/docs/`,
  `setupvibe/docs/en/`, `setupvibe/docs/user/` e dos manuais das quatro
  edições que tratam de commands, MCP, TUI, serviço web e módulos
- as capturas: rode
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 1500 bun run screenshots < /dev/null)`
  e deixe as imagens e o manifesto que ele gerar. Se as fixtures das
  capturas precisarem de dados do Proxmox, ajuste só
  `setupvibe/scripts/screenshot-capture.ts` e cite no relatório
- o relatório

Não toque em código de `shared/`, `web/`, `migrations/` nem na spec. Se a
cobertura pedir uma mudança de código (por exemplo um exemplo faltando na
ajuda de um command), pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-coverage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-cli-reference.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/screenshots-fresh.test.ts < /dev/null)
(cd setupvibe && npx markdownlint-cli2 "docs/**/*.md" 2>&1 | tail -5)
```

O `docs:coverage` precisa sair com 100% em todas as edições e idiomas. Use o
comando de lint de Markdown que o `package.json` do repositório declarar, se
for outro.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, as
capturas regeradas e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 5 da 0090 (Proxmox manuais): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-5.md'
```
