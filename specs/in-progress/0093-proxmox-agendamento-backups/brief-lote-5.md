# Brief do lote 5 da spec 0093: manuais e guias dos agendamentos de backup

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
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

- Nunca rode `rm` com variável ou curinga (`rm -f $D/*`): a guarda da máquina
  barra e a sessão trava. Apague por caminho literal, um arquivo por vez, ou
  sobrescreva o arquivo. Se um comando for recusado, troque de caminho e
  siga o lote, sem parar para pedir liberação.

## O que documentar (spec 0093, já implementado)

Leia `setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox backup job list|show|create|update|remove`,
  `proxmox backup update` e `proxmox backup uncovered`, nas edições
  `remote`, `omarchy`, `linux` e `server`;
- a confirmação digitada (`--confirm <id>` ao apagar um agendamento e
  `--confirm <volume>` ao tirar a proteção de um backup), que `--yes` não
  substitui;
- as regras do agendamento: horário no formato de calendário do Proxmox,
  seleção das máquinas (lista, todas com exceções ou pool), nó, modo,
  compressão, retenção (guardar todos ou quantidades por última, hora, dia,
  semana, mês e ano; sem nenhuma, vale a do armazenamento), modelo de
  notas, comentário, ligar e desligar, `--clear`, e a alteração que envia
  só o que mudou; apagar o agendamento mantém os backups já feitos;
- a retenção apaga os backups além dela a cada execução, menos os
  protegidos: é o motivo da proteção e da confirmação ao tirá-la;
- as três rotas `GET /api/v1/proxmox/:connection/backup-jobs`,
  `.../backup-jobs/uncovered` e `.../backup-jobs/:id`, as quatro operações
  novas, as quatro tools do MCP (de 66 para 70: `proxmox_backup_jobs`,
  `proxmox_backup_uncovered`, `proxmox_backup_job_action` e
  `proxmox_backup_update`), a seção Agendamentos e a edição de backup na
  web, e o painel de agendamentos com as teclas novas na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. O teste
`shared/tests/docs-mcp-reference.test.ts` está com 8 falhas porque o
`mcp.md` das quatro edições, nos dois idiomas, não tem as quatro tools.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: agendamentos de backup, retenção,
  proteção e notas, máquinas sem backup agendado, os privilégios a mais no
  token (`Sys.Audit` para ler agendamentos, `Sys.Modify` para criar, alterar e apagar, `Datastore.Allocate` para a proteção do backup), com os papéis prontos que os contêm, e o que
  continua para as próximas versões, tirando o agendamento de backups
  dessa lista;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: horário recusado pelo Proxmox, agendamento que não
  roda por estar desligado ou preso a um nó sem as máquinas, backup apagado
  pela retenção, backup protegido que a retenção não apaga, e máquina que
  continua na lista das sem backup por estar num agendamento desligado, se
  a spec assim definir (confira na spec antes de escrever).

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 e 0092 fez.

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
`setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0093 (Proxmox manuais dos agendamentos de backup): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-5.md'
```

## Avisos do lote 4 (TUI)

- Teclas novas na aba Proxmox: `h` abre o painel de agendamentos; nele `n`
  cria, `i` altera, `w` liga ou desliga e `d` apaga com o ID digitado. No
  painel de backups, `i` altera anotações e proteção. O `tui.md` das quatro
  edições e a ajuda precisam delas.
- O painel de agendamentos não tem filtro.
- Anotação com várias linhas vira uma linha só quando alterada pela TUI ou
  pela web.
- Leia `relatorio-lote-4.md` para os textos e estados exatos.
