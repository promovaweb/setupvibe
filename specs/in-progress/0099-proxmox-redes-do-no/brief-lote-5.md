# Brief do lote 5 da spec 0099: manuais das redes do nó do Proxmox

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

## O que documentar (spec 0099, já implementado)

Leia `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox network list`, `show`, `create`, `set`, `remove`,
  `apply` e `revert`, nas edições `remote`, `omarchy`, `linux` e `server`,
  com todas as opções e os padrões de cada uma (`--ports` e `--members` com
  vírgulas, o valor vazio que tira um campo, `--allow-management`,
  `--expect`);
- o que é cada tipo (interface física, bridge, bond e VLAN) em uma frase,
  para que serve uma bridge sem porta e uma bridge que aceita VLAN, os modos
  de bond aceitos, e o que aparece só para leitura (Open vSwitch e o que
  mais vier);
- as mudanças pendentes: criar, alterar e remover só gravam; nada vale até
  `apply` (ou o reinício do nó); `revert` descarta; a diferença mostrada é a
  do Proxmox e inclui o que foi mudado na interface dele; o `ifupdown2` para
  aplicar sem reiniciar;
- a trava da diferença: `pendingDigest` no plano e `--expect` na execução
  (opcional na CLI e na API, obrigatório no MCP), e, pela API, os dois
  planos que a web faz;
- a interface de gerência: como o SetupVibe a identifica, a marca na
  leitura, a remoção sempre recusada, `--allow-management` para alterar e
  para aplicar o que a toca, e o que acontece quando ela não é identificada;
- os limites achados nos fontes (relatório do lote 1): alterar uma interface
  reenvia os endereços atuais; interface com DHCP ou automática pede
  endereço fixo para ser alterada pela API; na conexão local a diferença vem
  da comparação dos arquivos do nó e, para outro nó do cluster, as
  pendências são desconhecidas e `apply` e `revert` recusam; sem o
  privilégio de SDN o Proxmox esconde bridges sem dar erro;
- as duas rotas de leitura (`/network` e `/network/:iface`), as cinco
  operações novas na API, as duas tools novas do MCP (de 83 para 85:
  `proxmox_network` e `proxmox_network_action`), a seção Rede na web e a
  tela da rede na TUI, com as teclas definidas pelo lote 4 (leia no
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
  `docs/en/concepts/proxmox.md`: a rede do nó, a regra das mudanças
  pendentes, a proteção da interface de gerência, os privilégios do token
  (pela tabela do relatório do lote 1: a leitura não pede privilégio além do
  login, com a ressalva das bridges escondidas sem o de SDN; `Sys.Modify` em
  `/nodes/<nó>` para gravar, aplicar e descartar), com os papéis prontos que
  os contêm, e o que continua para as próximas versões, tirando dessa lista
  o que esta spec entregou ("criar bridges" sai; Open vSwitch e SDN entram).
  Confira cada privilégio e os papéis nos fontes públicos do Proxmox e
  registre no relatório o que divergir;
- um passo a passo curto: criar uma bridge interna sem porta para máquinas,
  conferir a diferença, aplicar e ligar a placa de uma VM nela (com
  `proxmox guest nic`, que já existe);
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: mudança que não valeu (falta aplicar), aplicar
  recusado por falta de `ifupdown2`, execução recusada porque as pendências
  mudaram desde o plano, mudança recusada por tocar a gerência, interface
  com DHCP que não aceita alteração, pendências desconhecidas na conexão
  local, bridge que não aparece (privilégio de SDN), porta já usada por
  outra bridge ou bond, segundo gateway padrão e a permissão que falta em
  cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts`,
`web/src/modules/proxmox/network-messages.ts` e as mensagens dos commands) o
que as telas dizem. Se uma dica das telas estiver errada ou incompleta,
descreva no relatório com arquivo e linha: o orquestrador corrige.

Nos exemplos, use endereços de documentação ou de rede privada (como
`10.0.1.1/24`) e nomes como `vmbr1` e `bond1`. Na edição Remote um teste
limita cada manual a um número de linhas: junte linhas afins sem tirar
informação, como o lote 5 das specs 0091 a 0098 fez. Uma opção de valor
vazio vai como `--opcao=`, porque o leitor de exemplos do teste descarta
aspas vazias.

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
`setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0099 (Proxmox manuais das redes do nó): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-5.md'
```



