# Brief do lote 5 da spec 0102: manuais do firewall do Proxmox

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

## O que documentar (spec 0102, já implementado)

Leia `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os 24 commands de `proxmox firewall` (`show`, `rule list|add|set|move|remove`,
  `group list|show|create|set|remove`, `alias list|create|set|remove`,
  `ipset list|show|create|remove|add|delete`, `options set`, `macros` e
  `log`), nas edições `remote`, `omarchy`, `linux` e `server`, com todas as
  opções e os padrões de cada uma (o nível por `--node`, `--guest` e
  `--group`, o valor vazio que tira um campo, `--pos`, `--to`, `--expect`,
  `--enable`, `--disable`, `--force`, `--allow-lockout`);
- o que é cada coisa, em uma frase: os três níveis e como eles se somam
  (o firewall do datacenter desligado desliga tudo), regra (sentido, ação,
  macro ou protocolo e portas, origem, destino), a ordem das regras, grupo
  de segurança, alias, conjunto de IP, políticas e as opções da máquina, e
  a opção `firewall` da placa de rede;
- as duas proteções: a gerência coberta (o que conta como cobertura, o que
  o Proxmox aceita sozinho a partir do conjunto `management` e da rede
  local, por que quem chega pela Tailscale precisa de regra, o que pede
  `--allow-lockout` e por que o MCP não o tem) e o digest (`--expect`, a
  recusa quando a lista mudou);
- o que fica fora: SDN, `nftables`, opções finas do nó, log ao vivo;
- as rotas de leitura e as operações novas na API, as duas tools novas do
  MCP (de 89 para 91: `proxmox_firewall` e `proxmox_firewall_action`), a
  seção Firewall da web e a tela do firewall na TUI, com as teclas
  definidas pelo lote 4 (leia no relatório do lote 4 e em
  `shared/parity.ts`).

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
  `docs/en/concepts/proxmox.md`: o firewall, as duas proteções, os
  privilégios do token para cada operação (pela tabela do relatório do
  lote 1, com o caminho de cada um) e o que continua para as próximas
  versões. Confira cada privilégio nos fontes públicos do Proxmox e
  registre no relatório o que divergir;
- dois passos a passo curtos: ligar o firewall do datacenter com segurança
  (criar o conjunto com a rede de onde o SetupVibe chega, a regra de
  gerência e a de SSH, conferir com `firewall show` e só então ligar); e
  abrir só a 443 de uma máquina (grupo `web`, regra que usa o grupo na
  máquina, ligar o firewall dela, conferir a opção `firewall` da placa);
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: ligar o firewall recusado por falta de regra de
  gerência, regra que não vale (firewall do datacenter ou da máquina
  desligado, placa sem a opção `firewall`, regra desligada, ordem), "a
  lista mudou" e o `--expect`, porta sem protocolo, macro com protocolo,
  grupo, alias ou conjunto em uso, conjunto com entradas, nó sem políticas,
  mudança recusada pelo MCP, perdi o acesso (como desligar o firewall pelo
  console do nó, com `pve-firewall stop` e o `enable: 0` em
  `/etc/pve/firewall/cluster.fw`; confira nos fontes) e a permissão que
  falta em cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/modules/proxmox/firewall-messages.ts` e as
mensagens dos commands) o que as telas dizem. Se uma dica das telas estiver
errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige. Rode também a ajuda (`--help`) de dois ou três
commands novos e confira se os exemplos são commands válidos.

Nos exemplos, use endereços de documentação ou de rede privada (como
`10.0.0.0/24` e `203.0.113.0/24`) e nomes como `web` e `gerencia`. Na
edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0101 fez.
Uma opção de valor vazio vai como `--opcao=`, porque o leitor de exemplos
do teste descarta aspas vazias.

Regra de execução: um comando por vez, sem grupos em segundo plano, sem
laços e sem comandos encadeados: o orquestrador não aprova pedido de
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
`setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0102 (Proxmox manuais do firewall): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-5.md'
```



