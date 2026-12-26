# Brief do lote 5 da spec 0098: manuais do console do Proxmox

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

## O que documentar (spec 0098, já implementado)

Leia `setupvibe/specs/in-progress/0098-proxmox-console/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox guest console <vmid>` e `proxmox node console <nó>`,
  nas edições `remote`, `omarchy`, `linux` e `server`, com `--connection` e
  `--link` (e `--json`, que só vale com `--link`);
- o que cada máquina oferece: contêiner tem console de texto; VM tem console
  de texto só com porta serial (`qm set <vmid> --serial0 socket` e o
  parâmetro `console=ttyS0` no sistema da VM) e sempre tem o console gráfico
  pelo endereço; máquina desligada e modelo não abrem sessão;
- a sessão pela API: a tecla de saída Ctrl+], o terminal que volta ao modo
  normal, o fim pela máquina ou pela queda da rede (que chegam iguais) e a
  recusa quando a entrada não é um terminal;
- a versão do Proxmox: o endereço (`--link`) e a conexão local valem no
  Proxmox VE 8; a sessão por token de API pede Proxmox VE 9 atualizado
  (`pve-manager` 9.0.13 e `libpve-access-control` 9.0.4, pelo relatório do
  lote 1). Em versão anterior, use `--link` ou a conexão local;
- o shell do nó: com token, o Proxmox abre o `/bin/login` do nó (a entrada
  direta como root é só de `root@pam`); na conexão local o command diz que
  o terminal já está no nó;
- a conexão local: `qm terminal` (sai com Ctrl+O) e `pct console` (sai com
  Ctrl+A seguido de q), com `sudo` quando o SetupVibe não é root, e a recusa
  quando a máquina está em outro nó do cluster;
- o segredo: o tíquete da sessão não aparece em lugar nenhum; a API, o MCP
  e a web não abrem sessão nem enviam teclas, entregam o endereço e o
  command. Explique o porquê (uma sessão é de uma pessoa num terminal, e
  segredo não passa pelo contexto de um agente);
- `console` no detalhe do guest e em cada nó da leitura
  `GET /api/v1/proxmox`, os dois commands recusados em
  `POST /api/v1/operations` com 400 (e `qemu vm console`, que passou de 403
  para 400 com a mesma mensagem: confira se algum manual cita o código
  antigo), a tool nova do MCP (de 82 para 83: `proxmox_console`), o bloco
  Console e Abrir shell na web e a tecla do console na TUI, definida pelo
  lote 4 (leia no relatório do lote 4 e em `shared/parity.ts`).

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
  `docs/en/concepts/proxmox.md`: o console, a regra da sessão só no
  terminal, a versão do Proxmox para a sessão por token, os privilégios a
  mais no token (pela tabela do relatório do lote 1: `VM.Console` em
  `/vms/<vmid>` para o console da máquina e `Sys.Console` em `/nodes/<nó>`
  para o shell do nó), com os papéis prontos que os contêm, e o que continua
  para as próximas versões, tirando dessa lista o que esta spec entregou
  (o console embutido na web segue na lista). Confira cada privilégio e os
  papéis nos fontes públicos do Proxmox e registre no relatório o que
  divergir;
- um passo a passo curto: entrar no console de um contêiner recém-criado
  sem chave de SSH, e abrir o console gráfico de uma VM pelo endereço;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: sessão recusada com token num Proxmox anterior ao 9
  atualizado, VM sem console de texto (falta a porta serial, ou o sistema
  da VM não escreve nela), tela preta ou sem prompt (aperte Enter; o
  sistema pode não ter um terminal na porta serial), terminal que não
  aceita a sessão (entrada que não é terminal), shell do nó que pede login,
  máquina em outro nó na conexão local, endereço ausente na conexão local e
  a permissão que falta em cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts`,
`web/src/modules/proxmox/console-messages.ts` e as mensagens dos commands) o
que as telas dizem. Se uma dica das telas estiver errada ou incompleta,
descreva no relatório com arquivo e linha: o orquestrador corrige.

Nos exemplos, nunca escreva um tíquete nem um token. Na edição Remote um
teste limita cada manual a um número de linhas: junte linhas afins sem tirar
informação, como o lote 5 das specs 0091 a 0097 fez.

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
`setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0098 (Proxmox manuais do console): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-5.md'
```



