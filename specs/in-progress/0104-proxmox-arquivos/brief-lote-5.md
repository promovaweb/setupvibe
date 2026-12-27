# Brief do lote 5 da spec 0104 (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init, manuais)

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

## O que documentar (spec 0104, já implementado)

Leia `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os commands novos de `proxmox image` (`targets`, `upload <file>`,
  `template <volume>`) e o grupo `proxmox snippet` (`list`, `show`, `write`,
  `remove`), `--kind disk` em `image list` e `image download`, e as opções
  `--custom-user`, `--custom-network`, `--custom-meta` e `--custom-vendor`
  de `guest cloudinit set`, nas edições `remote`, `omarchy`, `linux` e
  `server`, com todas as opções e os padrões de cada uma, tirados da ajuda
  real do binário (`--help` de cada command);
- o que é cada coisa, em uma frase: imagem de disco e imagem de nuvem, o
  conteúdo `import` de um armazenamento, modelo de máquina, arquivo próprio
  de cloud-init (snippet) e as quatro partes (`user`, `network`, `meta`,
  `vendor`);
- o envio: vai em fluxo, sem carregar o arquivo na memória; o tipo sai da
  extensão; um `.img` de disco ganha a extensão do formato real; o plano
  confere o espaço livre e se o arquivo já existe (o Proxmox substituiria
  sem avisar); `--overwrite`; a soma de verificação; o progresso; o
  cancelamento; pela conexão local o arquivo é copiado no nó, e o que o
  sudoers precisa permitir sem root (relatório do lote 2);
- `image template`: os passos (máquina, disco importado, unidade de
  cloud-init, console serial, tamanho, conversão em modelo), o que acontece
  quando para no meio e como terminar ou apagar; como criar uma máquina a
  partir do modelo com os commands que já existem;
- os arquivos de cloud-init: conteúdo é segredo possível. Ler e gravar só
  pela conexão local (a API do Proxmox não lê nem grava o conteúdo); remover
  vale por token; a leitura vem mascarada e a máscara tem limite (um segredo
  solto num comando do arquivo aparece); `--reveal` só na CLI em terminal;
  o arquivo é gravado com modo 0600; limite de 1 MiB; a parte `user`
  substitui o usuário, a senha e as chaves gerados; arquivo em uso só sai
  com `--force`;
- os privilégios (tabela do relatório do lote 1), com destaque para
  `Datastore.Allocate`: sem ele a lista de snippets vem vazia sem erro;
- a API: as leituras `images` (com `disk`), `image-targets`, `snippets` e
  `snippets/content`, `POST /images/upload` (corpo binário, parâmetros na
  consulta, `size` com `dry_run`, 411, 413, 415) e `PUT /snippets/content`
  (só com sessão), e as operações novas da rota de operações;
- o MCP: `proxmox_files` e `proxmox_files_action` (95 tools), com `dry_run`
  verdadeiro por padrão e `confirm: true`; envia e grava a partir de um
  caminho absoluto na máquina do SetupVibe, nunca de um campo de conteúdo;
  não lê conteúdo de snippet; não tem `overwrite`, `force` nem `reveal`;
- a web: imagens de disco na seção de imagens, Enviar com progresso e
  cancelar, Criar modelo, a seção Arquivos de cloud-init e os arquivos
  próprios no cloud-init da máquina;
- a TUI: as teclas novas (relatório do lote 4), as ações na tela das
  imagens e a tela dos arquivos de cloud-init;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: baixar ou enviar uma imagem de nuvem do Debian, criar o
modelo, gravar um `base-user.yaml`, clonar uma máquina do modelo e apontar o
cloud-init para o arquivo.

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
`setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0104 (Proxmox manuais dos arquivos): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-5.md'
```



