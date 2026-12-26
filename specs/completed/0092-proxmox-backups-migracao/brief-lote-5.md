# Brief do lote 5 da spec 0092: manuais e guias de backups, restauração e migração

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

- Rode um comando simples por vez, sem laços nem arrays do shell.
- Nos exemplos de shell, o identificador do token vai entre aspas simples
  (`'root@pam!setupvibe'`), porque o `!` é interpretado pelo bash.

## O que documentar (spec 0092, já implementado)

Leia `setupvibe/specs/in-progress/0092-proxmox-backups-migracao/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox backup list|create|remove|restore` e
  `proxmox guest migrate`, nas edições `remote`, `omarchy`, `linux` e
  `server`;
- a confirmação digitada (`--confirm <volume>` ao apagar e
  `--confirm <vmid>` ao restaurar com `--force`), que `--yes` não substitui;
- as regras do backup (armazenamento escolhido, modo, compressão, notas,
  proteção, backups antigos preservados, espera de 1800 s), da restauração
  (ID novo por padrão com endereços MAC novos, por cima só com `--force` e
  a máquina desligada) e da migração (cluster, online para VM ligada,
  reinício para contêiner ligado, discos locais);
- a rota `GET /api/v1/proxmox/:connection/backups`, as quatro operações
  novas, as quatro tools do MCP (de 62 para 66), a seção Backups e a ação
  Migrar na web, e o painel de backups com as teclas novas na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: backups, restauração e migração, os
  privilégios a mais no token (`VM.Backup`, `Datastore.AllocateSpace`,
  `VM.Allocate`, `VM.Migrate`) com os papéis prontos que os contêm, e o que
  continua para as próximas versões (agendamento de backups, console,
  armazenamento, redes e cluster);
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: backup recusado por falta de espaço ou pela
  retenção do armazenamento, volume com o mesmo nome em dois nós,
  restauração que passa do tempo e migração recusada por disco local, por
  mídia de CD local ou por falta de cluster.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 da spec 0091 fez.

## Arquivos que você pode alterar

- os arquivos `.md` citados acima e as páginas de `setupvibe/docs/`,
  `setupvibe/docs/en/`, `setupvibe/docs/user/` e dos manuais das quatro
  edições
- o relatório

Não toque em código de `shared/`, `web/`, `migrations/`, em `.css` nem na
spec. O `bun run screenshots` e o `screenshots-fresh` ficam com o
orquestrador. Se a cobertura pedir uma mudança de código, ou se uma dica de
permissão das telas estiver errada, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-coverage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-cli-reference.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-mcp-reference.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/remote-docs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/service-docs-chapter.test.ts < /dev/null)
(cd setupvibe && npx markdownlint-cli2 "docs/**/*.md" 2>&1 | tail -5)
```

O `docs:coverage` precisa sair com 100% em todas as edições e idiomas. Rode
um teste por vez.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 5 da 0092 (Proxmox manuais de backups, restauração e migração): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-5.md'
```
