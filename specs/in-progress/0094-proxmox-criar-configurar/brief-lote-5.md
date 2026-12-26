# Brief do lote 5 da spec 0094: manuais e guias da criação e da configuração de VM e contêiner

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

## O que documentar (spec 0094, já implementado)

Leia `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox image list`, `proxmox bridges`, `proxmox vm create`,
  `proxmox ct create`, `proxmox guest set` e `proxmox guest resize`, nas
  edições `remote`, `omarchy`, `linux` e `server`, com todas as opções e os
  padrões de cada uma;
- a criação de VM a partir de ISO (ou sem mídia) e de contêiner a partir de
  template, com o ID livre do cluster quando `--vmid` não vem, a espera da
  tarefa do Proxmox e o que acontece quando ela falha ou passa do prazo;
- nenhuma superfície aceita senha: o contêiner é acessado pela chave
  pública ou pelo console do nó;
- a alteração de recursos, que envia só o que mudou e pode valer só depois
  de reiniciar um guest ligado, e o aumento de disco, que não tem volta e
  não aumenta a partição de dentro da VM;
- as duas rotas `GET /api/v1/proxmox/:connection/images` e
  `.../bridges`, as quatro operações novas, as quatro tools do MCP (de 70
  para 74: `proxmox_images`, `proxmox_bridges`, `proxmox_guest_create` e
  `proxmox_guest_config`), os formulários Nova VM e Novo contêiner e os
  diálogos Editar e Aumentar disco na web, e as teclas novas na TUI.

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
  `docs/en/concepts/proxmox.md`: criação de VM e de contêiner, imagens e
  bridges, recursos e disco, os privilégios a mais no token (`VM.Allocate`,
  `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`,
  `VM.Config.Network`, `VM.Config.Options`, `Datastore.AllocateSpace`,
  `Datastore.Audit`, `SDN.Use` e `Sys.Audit`), com os papéis prontos que os
  contêm (confira o que a página já diz sobre papéis e mantenha o mesmo
  jeito), e o que continua para as próximas versões, tirando a criação e a
  edição de recursos dessa lista. Diga que a lista de privilégios vem da
  documentação do Proxmox, como a página já faz para os outros;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: ISO ou template que não aparece (armazenamento sem
  esse tipo de conteúdo), armazenamento recusado por não aceitar discos, ID
  em uso, bridge que não existe no nó, tarefa de criação que falha ou passa
  do prazo, contêiner sem chave pública (acesso pelo console do nó),
  mudança de núcleos ou memória que só vale depois de reiniciar e disco
  aumentado que continua do mesmo tamanho dentro da VM.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`
e as mensagens dos commands) o que as telas dizem. Se uma dica das telas
estiver errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0093 fez.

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
`setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0094 (Proxmox manuais de criar e configurar): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-5.md'
```

## Avisos dos lotes anteriores

- Teclas novas na aba Proxmox da TUI: `M` (maiúsculo), nas máquinas e nos
  servidores, abre a escolha entre VM e contêiner e o formulário; `i`, na
  máquina selecionada, altera núcleos, memória, swap, nome, descrição e
  início automático; `r`, na máquina selecionada, aumenta um disco com
  `+N` ou `N` em GiB. O `tui.md` das quatro edições e a ajuda precisam
  delas. Confira em `shared/parity.ts` e em `relatorio-lote-4.md`.
- Na web, a descrição é um campo de uma linha; `proxmox ct create` não tem
  `--description`.
- `vm create`, `ct create` e `guest resize` aceitam `--timeout` (600 s na
  criação e 120 s no disco).
- Em VM com mais de um soquete, `--cores` é por soquete.
- `kind` inválido em `/images` responde 400 `usage`.
- Leia os quatro relatórios para os textos, formatos e estados exatos.
