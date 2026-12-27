# Brief do lote 5 — spec 0106 (Proxmox: manuais da administração do nó)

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

## O que documentar (spec 0106, já implementado)

Leia `setupvibe/specs/in-progress/0106-proxmox-no/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os vinte commands novos de `proxmox node` (`show`; `service list`,
  `start`, `stop`, `restart`, `reload`; `update list`, `refresh`,
  `changelog`, `plan`; `dns show`, `set`; `time show`, `set`;
  `certificate list`; `log`; `task list`, `show`; `power reboot`,
  `shutdown`), nas edições `remote`, `omarchy`, `linux` e `server`, com
  todas as opções e os padrões de cada uma, tirados da ajuda real do
  binário (`--help` de cada command): `--allow-essential`, `--server`,
  `--search`, `--timezone`, `--lines`, `--since`, `--service`, `--errors`,
  `--type`, `--user`, `--limit`, `--vmid`, `--confirm-name`,
  `--allow-quorum-loss`. O `proxmox node console` já está documentado;
- o que é cada coisa, em uma frase: os serviços do Proxmox que aparecem na
  lista e para que servem os essenciais (`pveproxy`, `pvedaemon`,
  `pve-cluster`, `corosync`, `sshd`), a assinatura e os repositórios
  (enterprise e no-subscription), o reinício pendente por kernel novo, o
  certificado do nó, o registro do sistema, a tarefa do Proxmox e o UPID,
  e o quórum;
- as proteções, com o motivo de cada uma: parar um serviço essencial é
  recusado sempre; reiniciar ou recarregar um essencial pede
  `--allow-essential`; a energia pede `--confirm-name <nó>` e mostra as
  máquinas ligadas e o que acontece com elas; a perda de quórum pede
  `--allow-quorum-loss`; quórum que não pôde ser lido recusa a energia; o
  guia de instalação nunca instala; os registros saem mascarados e com
  limite de linhas;
- o que o Proxmox impõe (DEC-009): a energia não devolve tarefa, então o
  command só diz que o pedido foi enviado; o `dns set` grava a lista
  inteira de servidores; `reload` vira reinício num serviço que não sabe
  recarregar e é recusado num serviço parado; `--errors` traz as tarefas
  com erro e as de estado desconhecido; o filtro por serviço dos registros
  é feito no SetupVibe; um kernel fixado de propósito aparece como
  reinício pendente;
- os privilégios e o caminho de cada um (tabela do relatório do lote 1):
  `Sys.Audit` para ler, `Sys.Syslog` para os registros, `Sys.Modify` para
  serviços, pacotes, notas de pacote, DNS e fuso, e `Sys.PowerMgmt` para a
  energia, em `/nodes/<nó>`;
- como instalar as atualizações: `update refresh`, `update list`,
  `update plan`, e o comando no console do nó (`proxmox node console`),
  com o aviso do repositório enterprise sem assinatura e como trocar;
- a API: as dez leituras sob `nodes/:node/` (com `updates?plan=true` para
  o guia e os parâmetros de `log` e de `tasks`), as nove operações com as
  opções em hífen, e o plano da energia por `dry_run`;
- o MCP: `proxmox_node` e `proxmox_node_action` (99 tools do Proxmox),
  com `dry_run` verdadeiro por padrão e `confirm: true`; age sobre serviço
  não essencial, atualiza a lista e muda DNS e fuso; não reinicia nem
  desliga nó, não mexe em serviço essencial e recusa os campos que pedem
  isso; os registros vêm como últimas linhas com filtro de tempo;
- a web: a página do nó (`/proxmox/:connection/node/:node`), as abas e as
  ações;
- a TUI: a tecla nova (relatório do lote 4), as partes e as ações da tela;
- o que fica de fora: instalar atualizações pelo SetupVibe, ACME e envio
  de certificado, registrar assinatura, mudar repositórios, arquivo de
  hosts, relatório do sistema, ligar pela rede e acertar a hora à mão;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: ver o resumo do nó, achar a tarefa que falhou e ler o
registro dela, reiniciar um serviço com falha, atualizar a lista de
pacotes, ler o guia, instalar pelo console e reiniciar o nó com
`--confirm-name`.

Confira as contagens de tools do MCP nos manuais, por edição, pelo binário
(`mcp --list --json`) ou pelos testes `mcp-tools` e `docs-mcp-reference`, e
escreva o número real.

## Arquivos que você pode alterar

- os arquivos `.md` citados acima e as páginas de `setupvibe/docs/`,
  `setupvibe/docs/en/`, `setupvibe/docs/user/` e dos manuais das quatro
  edições
- o relatório

Não toque em código de `shared/`, `web/`, `migrations/`, em `.css` nem na
spec. O `bun run screenshots` e o `screenshots-fresh` ficam com o
orquestrador. Se a cobertura pedir uma mudança de código, explique no
relatório e siga com o resto.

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
`setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0106 (Proxmox manuais do nó): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-5.md'
```



