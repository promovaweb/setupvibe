# Brief do lote 5 da spec 0100: manuais dos armazenamentos do Proxmox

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

## O que documentar (spec 0100, já implementado)

Leia `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox storage list`, `show`, `create`, `set` e `remove`, nas
  edições `remote`, `omarchy`, `linux` e `server`, com todas as opções e os
  padrões de cada uma (`--content` e `--nodes` com vírgulas, o valor vazio
  que tira um campo, `--enable`, `--disable`, `--force`,
  `--password-stdin`, `--password-env`); `proxmox storage` sem subcommand
  segue mostrando o uso por nó;
- os sete tipos (pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e
  ZFS) em uma frase cada, os campos obrigatórios, os que não mudam depois
  de criado, os conteúdos que cada tipo aceita e o padrão, e o que aparece
  só para leitura (Ceph, iSCSI e os demais);
- a senha: só pela entrada padrão ou por variável de ambiente na CLI, por
  campo escondido na TUI e na web, por rota própria na API
  (`POST /storages` e `PUT /storages/:storage/secret`); nunca como valor de
  opção, na rota de operações nem pelo MCP; a leitura diz só se há senha; a
  chave de criptografia do Proxmox Backup Server fica fora; a conexão local
  não aceita senha (relatório do lote 1);
- o que o SetupVibe não faz: formatar disco, criar grupo de volumes, thin
  pool, pool ZFS ou pasta; apagar o conteúdo de um armazenamento removido;
- as proteções: o armazenamento do sistema não é removido nem desligado;
  um com discos de máquinas não é removido; desligar um com máquinas
  ligadas pede `--force`; remover tira só a definição; os avisos de
  imagens, backups e agendamentos;
- as quatro rotas e as três operações novas na API, as duas tools novas do
  MCP (de 85 para 87: `proxmox_storage_config` e `proxmox_storage_action`,
  sem campo de senha, com a recusa de criar Proxmox Backup Server e CIFS
  com usuário), a tabela na seção Armazenamento da web e a tela dos
  armazenamentos na TUI, com as teclas definidas pelo lote 4 (leia no
  relatório do lote 4 e em `shared/parity.ts`).

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. Os testes
`shared/tests/docs-cli-reference.test.ts` e
`shared/tests/docs-mcp-reference.test.ts` precisam passar.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: os armazenamentos, a regra da senha, as
  proteções, os privilégios do token (pela tabela do relatório do lote 1:
  `Datastore.Audit` para ler, `Datastore.Allocate` para criar, alterar e
  remover, com o caminho de cada um), com os papéis prontos que os contêm,
  e o que continua para as próximas versões, tirando dessa lista "criar
  armazenamentos". Confira cada privilégio e os papéis nos fontes públicos
  do Proxmox e registre no relatório o que divergir;
- um passo a passo curto: ligar um NAS por NFS como destino de backup,
  conferir que ficou ativo e apontar um agendamento para ele (com
  `proxmox backup job`, que já existe); e ligar um Proxmox Backup Server
  com a senha pela entrada padrão;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: armazenamento que aparece inativo (servidor fora do
  ar, grupo de volumes ou pool que não existe no nó), senha recusada como
  valor de opção, criação com senha recusada na conexão local, criação de
  Proxmox Backup Server recusada pelo MCP, impressão digital mal formada,
  campo que não muda depois de criado, remoção recusada por discos de
  máquinas, conteúdo que o tipo não aceita e a permissão que falta em cada
  operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/modules/proxmox/storage-messages.ts` e as
mensagens dos commands) o que as telas dizem. Se uma dica das telas estiver
errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige.

Nos exemplos, use endereços de documentação ou de rede privada (como
`10.0.0.5`) e nomes como `nas` e `pbs`; nenhum exemplo traz senha: use
`--password-stdin` com um `printf` que lê de uma variável, ou
`--password-env`. Na edição Remote um teste limita cada manual a um número
de linhas: junte linhas afins sem tirar informação, como o lote 5 das specs
0091 a 0099 fez. Uma opção de valor vazio vai como `--opcao=`, porque o
leitor de exemplos do teste descarta aspas vazias.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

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
`setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0100 (Proxmox manuais dos armazenamentos): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-5.md'
```



