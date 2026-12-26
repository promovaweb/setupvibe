# Brief do lote 5 da spec 0095: manuais e guias das imagens, dos discos e das placas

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

## O que documentar (spec 0095, já implementado)

Leia `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox image catalog`, `proxmox image download`,
  `proxmox image remove`, `proxmox guest disk add`,
  `proxmox guest disk remove`, `proxmox guest nic add`,
  `proxmox guest nic set` e `proxmox guest nic remove`, nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma;
- o download de ISO e de template por URL e de template pelo catálogo do
  Proxmox, baixado pelo próprio nó, com a espera da tarefa e o que acontece
  quando ela falha ou passa do prazo; URL com usuário e senha é recusada;
- a remoção de imagem, com o volume digitado;
- o disco novo de VM e o ponto de montagem novo de contêiner; a remoção que
  destaca e guarda o volume como disco sem uso, e a que apaga com o ID
  digitado; o disco de boot, o `rootfs` e o leitor de CD não saem;
- as placas de rede: acrescentar, alterar preservando o MAC e remover;
- a rota `GET /api/v1/proxmox/:connection/image-catalog`, as sete operações
  novas, as quatro tools do MCP (de 74 para 78: `proxmox_image_catalog`,
  `proxmox_image_manage`, `proxmox_guest_disk` e `proxmox_guest_nic`), a
  seção Imagens e os diálogos de disco e de placa na web, e as teclas novas
  na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. O teste
`shared/tests/docs-mcp-reference.test.ts` falha enquanto o `mcp.md` das
quatro edições, nos dois idiomas, não tiver as quatro tools.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: imagens (catálogo, download e remoção),
  discos e placas, os privilégios a mais no token
  (`Datastore.AllocateTemplate`, `Datastore.AllocateSpace`,
  `Datastore.Audit`, `Sys.Audit`, `Sys.AccessNetwork` no download por URL,
  `VM.Config.Disk`, `VM.Config.Network` e `SDN.Use`), com os papéis prontos
  que os contêm, e o que continua para as próximas versões, tirando dessa
  lista o que esta spec entregou. Confira cada privilégio na documentação e
  nos fontes públicos do Proxmox, como o lote 5 da spec 0094 fez, e
  registre no relatório o que divergir da spec;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: catálogo vazio (`pveam update` no nó), download que
  falha (endereço, soma de conferência, nó sem saída para a internet) ou
  passa do prazo, arquivo que já existe, armazenamento que não aceita o
  tipo, imagem em uso, disco que não pode ser removido, volume que ficou
  como disco sem uso, disco ou placa que só vale depois de reiniciar e
  placa alterada que cortou o acesso.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`,
`web/src/i18n/web-messages.ts` e as mensagens dos commands) o que as telas
dizem. Se uma dica das telas estiver errada ou incompleta, descreva no
relatório com arquivo e linha: o orquestrador corrige.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0094 fez.
Nos exemplos, `guests --type` aceita `qemu` ou `lxc`, e uma opção de valor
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
`setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0095 (Proxmox manuais de imagens, discos e placas): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-5.md'
```


## Avisos dos lotes anteriores

- `proxmox image remove` ganhou `--node`, para a mesma imagem em mais de um
  nó.
- `guest show --json`, a API e o MCP trazem, em cada placa, `firewall` e
  `gateway`, e no guest `unusedDisks` e `bootDisk`.
- Na API, executar `image remove` sem `--confirm` igual ao volume, ou
  `guest disk remove` com `--destroy` (ou num `unusedN`) sem `--confirm`
  igual ao ID, responde 400 `invalid_argument`. Conexão que não existe
  responde 404 `connection_not_found`.
- No MCP, executar pede `confirm: true`; apagar imagem ou volume pede também
  `confirm_name`.
- Na TUI as teclas novas são `y` (Imagens, com `n` Baixar e `d` Apagar no
  painel), `b` (Discos) e `w` (Placas). `[r]` passou a se chamar Aumentar
  disco. `proxmox image list` usa `y` na tabela de paridade.
- `--ssd` com `--bus virtio` é recusado. `nic set --ip dhcp` tira o
  gateway; não há como tirar só o gateway.
- `disk add` espera até 600 s e `image download` até 1800 s. O ponto de
  montagem de contêiner vai sem tarefa, com o prazo de 10 s da API: num
  armazenamento lento o erro pede para reler a máquina.
- O capítulo 12 de `docs/user/` precisa citar a rota do catálogo
  (`service-docs-chapter.test.ts` falha sem isso).
- O Proxmox aceita template `.tar`, `.tar.gz`, `.tar.xz`, `.tar.zst` e
  `.tar.bz2`; o SetupVibe aceita `.tar.gz`, `.tar.xz` e `.tar.zst`.
- A máquina está com pouca memória: rode um comando por vez.
