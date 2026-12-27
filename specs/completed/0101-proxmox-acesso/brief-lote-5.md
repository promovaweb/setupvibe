# Brief do lote 5 da spec 0101: manuais do acesso do Proxmox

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

## O que documentar (spec 0101, já implementado)

Leia `setupvibe/specs/in-progress/0101-proxmox-acesso/spec.md` e os
relatórios dos lotes 1 a 4 e 3b na mesma pasta. Em resumo:

- os 22 commands de `proxmox access` (`user list|show|create|set|remove`,
  `group list|create|set|remove`, `role list|show|create|set|remove`,
  `token list|create|set|remove`, `acl list|grant|revoke` e `permissions`),
  nas edições `remote`, `omarchy`, `linux` e `server`, com todas as opções
  e os padrões de cada uma (listas com vírgulas, o valor vazio que tira um
  campo, `--expire` com data ou `never`, `--enable`, `--disable`,
  `--add-privs`, `--remove-privs`, `--no-privsep`, `--save-connection`,
  `--no-propagate`, `--allow-self`, `--password-stdin`, `--password-env`);
- o que é cada coisa, em uma frase: usuário e realm, grupo, papel e
  privilégio, token de API (com privilégios separados ou os do usuário),
  permissão (caminho, papel, quem recebe, propagar) e permissão efetiva;
- os segredos: a senha de um usuário novo só pela entrada padrão ou por
  variável de ambiente na CLI, por campo escondido na TUI e na web, por
  rota própria na API; a troca de senha de um usuário existente fica fora,
  porque o Proxmox não a aceita por token de API (`pveum passwd <usuário>`
  no nó); o segredo de um token novo aparece uma vez (terminal, resposta da
  rota própria com sessão, tela da web e da TUI) ou vai direto ao cofre com
  `--save-connection`; nada disso passa pela rota de operações nem pelo
  MCP, e nenhuma leitura traz segredo;
- as proteções do próprio acesso: o usuário e o token da conexão em uso e
  `root@pam` não são removidos nem desligados; o que pede `--allow-self`
  (lista do Complemento do relatório do lote 1) e por que o MCP não o tem;
  papéis do Proxmox só para leitura; papel em uso não é removido; listas
  parciais quando falta privilégio;
- as rotas de leitura, as duas rotas próprias e as operações novas na API,
  as duas tools novas do MCP (de 87 para 89: `proxmox_access` e
  `proxmox_access_action`, com o que a segunda recusa), a seção Acesso da
  web e a tela do acesso na TUI, com as teclas definidas pelo lote 4 (leia
  no relatório do lote 4 e em `shared/parity.ts`).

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
  `docs/en/concepts/proxmox.md`: o acesso, a regra dos segredos, as
  proteções, os privilégios que o token do SetupVibe precisa para cada
  operação de acesso (pela tabela do relatório do lote 1, com o caminho de
  cada um) e o que continua para as próximas versões. Onde a página manda
  criar o papel e o token do SetupVibe com `pveum` ou pela interface do
  Proxmox, mantenha esse caminho para a primeira conexão (ainda não há
  token) e acrescente o caminho novo para os tokens seguintes. Confira cada
  privilégio nos fontes públicos do Proxmox e registre no relatório o que
  divergir;
- dois passos a passo curtos: criar um papel só de leitura mais ligar e
  desligar, um token com privilégios separados para outra ferramenta e dar
  a ele esse papel em `/vms`, guardando o segredo; e dar a uma pessoa nova
  (`ana@pve`, criada com a senha pela entrada padrão) acesso só à máquina
  100, conferindo com `proxmox access permissions`;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: senha recusada como valor de opção, troca de senha
  recusada, criação de usuário com senha recusada na conexão local e em
  realm que não guarda senha, criação de token recusada pelo MCP e pela
  rota de operações, segredo perdido (remover o token e criar outro), token
  novo que "não pode nada" (privilégios separados sem permissão), recusa
  por ser o acesso da conexão e o `--allow-self`, papel do Proxmox que não
  muda, papel em uso, lista parcial, alteração de `root@pam` recusada pelo
  Proxmox a um token, e a permissão que falta em cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/modules/proxmox/access-messages.ts` e as
mensagens dos commands) o que as telas dizem. Se uma dica das telas estiver
errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige.

Nos exemplos, use nomes como `ana@pve`, `ops` e `Operador`; nenhum exemplo
traz senha nem segredo de token: use `--password-stdin` com um `printf` que
lê de uma variável, ou `--password-env`, e mostre o segredo do token como
um marcador (`<segredo mostrado uma vez>`). Na edição Remote um teste
limita cada manual a um número de linhas: junte linhas afins sem tirar
informação, como o lote 5 das specs 0091 a 0100 fez. Uma opção de valor
vazio vai como `--opcao=`, porque o leitor de exemplos do teste descarta
aspas vazias.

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
`setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0101 (Proxmox manuais do acesso): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-5.md'
```



