# Brief do lote 5 da spec 0105 (Proxmox: discos do nó, SMART e pools de armazenamento, manuais)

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

## O que documentar (spec 0105, já implementado)

Leia `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os oito commands de `proxmox disk` (`list`, `show`, `init`, `wipe`) e de
  `proxmox disk pool` (`list`, `show`, `create`, `remove`), nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma, tirados da ajuda real do binário (`--help` de cada command):
  `--unused`, `--confirm`, `--expect-serial`, `--kind`, `--device`,
  `--no-storage`, `--raid`, `--ashift`, `--compression`, `--filesystem`,
  `--confirm-name`, `--cleanup-config`, `--cleanup-disks`,
  `--volume-group`;
- o que é cada coisa, em uma frase: disco físico e partição, GPT, SMART,
  saúde e desgaste, grupo de volumes LVM, pool LVM-thin, pool ZFS e os
  níveis (single, mirror, raid10, raidz, raidz2, raidz3, com a quantidade
  mínima de discos e quantos podem falhar), ashift, compressão, diretório,
  e a diferença entre o pool e o armazenamento do Proxmox registrado sobre
  ele;
- uma tabela que ajuda a escolher o tipo de pool: para que serve cada um, o
  que guarda (discos de máquina, backups, ISOs), se tem snapshot e
  redundância;
- as proteções, com o motivo de cada uma: o disco do sistema nunca é
  tocado; disco em uso é recusado; disco entregue inteiro a uma máquina
  conta como em uso; o plano mostra modelo, número de série e tamanho;
  `--expect-serial` e por que `/dev/sdX` muda entre reinícios; limpar pede
  `--confirm <caminho>` e remover pede `--confirm-name <nome>`; pool com
  disco de máquina e pool do sistema (incluído o `local-lvm` padrão) nunca
  saem; os nomes que o ZFS reserva; nome que já existe como armazenamento;
- o limite que o Proxmox impõe (DEC-009): limpar um disco só executa pela
  conexão local, porque a rota recusa todo token; por token sai o plano com
  o aviso e o comando do nó;
- os privilégios (tabela do relatório do lote 1): `Sys.Audit` para ler,
  `Sys.Modify` para mudar e `Datastore.Allocate` em `/storage` para
  registrar ou tirar o armazenamento;
- a API: as leituras `disks`, `disks/detail`, `disk-pools` e
  `disk-pools/detail` (com `volume_group`), as quatro operações com as
  opções em hífen, e a regra de que `expect-serial` vai já no pedido do
  plano;
- o MCP: `proxmox_disks` e `proxmox_disks_action` (97 tools), com `dry_run`
  verdadeiro por padrão e `confirm: true`; inicializa disco vazio e cria
  pool; não limpa disco, não remove pool e recusa os campos que pedem isso;
- a web: a seção Discos, o detalhe com SMART, Novo pool, Inicializar,
  Limpar e Remover com o texto digitado;
- a TUI: a tecla nova (relatório do lote 4) e as ações da tela;
- o que fica de fora: Ceph, iSCSI, dRAID, cache e log do ZFS, trocar disco,
  ampliar pool, scrub e testes de SMART;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: ver os discos sem uso, criar um pool ZFS em espelho com
dois discos e `--expect-serial`, conferir o pool e o armazenamento
registrado, e criar um diretório para backups num terceiro disco.

Corrija também as contagens de tools do MCP que estiverem defasadas nos
manuais (achado do lote 5 da spec 0104): conte pelo binário ou pelos testes
`mcp-tools` e `docs-mcp-reference`, por edição, e escreva o número real.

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
`setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0105 (Proxmox manuais dos discos): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-5.md'
```



