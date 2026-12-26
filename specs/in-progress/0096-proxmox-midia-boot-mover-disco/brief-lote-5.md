# Brief do lote 5 da spec 0096: manuais e guias da mídia, da ordem de boot, de mover disco e de rodar agendamento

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

## O que documentar (spec 0096, já implementado)

Leia `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox guest media`, `proxmox guest boot`,
  `proxmox guest disk move` e `proxmox backup job run`, nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma;
- a troca e a retirada de mídia de uma VM (leitor escolhido por `--drive`,
  `ide2` criado quando a VM não tem leitor, disco de cloud-init nunca
  tocado);
- a ordem de boot: leitura sem `--order`, gravação com `--order`, que vale
  no próximo início da VM;
- mover disco de VM e volume de contêiner para outro armazenamento do mesmo
  nó: o volume antigo fica como disco sem uso, `--delete-source` apaga
  depois da cópia, contêiner ligado é recusado;
- rodar agora um agendamento: um backup por nó, em sequência, com as
  opções do agendamento, o resultado por nó e a falha parcial;
- as quatro operações novas na API, `bootOrder` e `bootDevices` no detalhe
  do guest, as duas tools novas do MCP (de 78 para 80:
  `proxmox_guest_media` e `proxmox_guest_boot`), a ação `move` de
  `proxmox_guest_disk` e a ação `run` de `proxmox_backup_job_action`, os
  diálogos da web e as teclas novas na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. O teste
`shared/tests/docs-mcp-reference.test.ts` falha enquanto o `mcp.md` das
quatro edições, nos dois idiomas, não tiver as duas tools.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: mídia, ordem de boot, mover disco e rodar
  agendamento, os privilégios a mais no token (`VM.Config.CDROM`,
  `VM.Config.Options`, `VM.Config.Disk`, `Datastore.AllocateSpace`,
  `VM.Backup`, `Datastore.Allocate` para a retenção, `Sys.Modify` em `/`
  para `bwlimit`, `ionice` e `performance`, e as opções que só `root@pam`
  pode usar), com os papéis prontos que os contêm, e o que continua para
  as próximas versões, tirando dessa lista o que esta spec entregou.
  Confira cada privilégio na documentação e nos fontes públicos do Proxmox
  e registre no relatório o que divergir da spec;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: ISO que não aparece para a VM (está em outro nó),
  VM que volta ao instalador (mídia ou ordem de boot), ordem que só vale
  depois de reiniciar, disco que não move (contêiner ligado, snapshot com
  `--delete-source`, armazenamento que não aceita discos), volume antigo
  que ficou como disco sem uso, agendamento que falhou num nó e passou no
  outro, e backup que passou do prazo e continua no Proxmox.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`,
`web/src/i18n/web-messages.ts` e as mensagens dos commands) o que as telas
dizem. Se uma dica das telas estiver errada ou incompleta, descreva no
relatório com arquivo e linha: o orquestrador corrige.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0095 fez.
Nos exemplos, uma opção de valor vazio vai como `--opcao=`, porque o leitor
de exemplos do teste descarta aspas vazias.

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
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0096 (Proxmox manuais de mídia, boot, mover disco e rodar agendamento): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-5.md'
```



## Avisos dos lotes anteriores

- Na TUI as teclas novas são `t` (Trocar mídia), `U` (Ordem de boot, com
  espaço para pôr ou tirar, `+` para subir e `-` para descer), a opção
  Mover dentro de `b` (Discos) e `r` (Rodar agora) no agendamento
  selecionado.
- `backup job run` repassa ao backup todas as opções do agendamento e
  inclui os modelos, como no horário. O plano traz `runs` (um item por
  nó), `options`, `disabled`, `offlineNodes` e `prunes`; o resultado traz
  `runs` e `failed`, com o código de saída da primeira falha.
- Contêiner ligado não move volume: o command recusa antes de enviar.
  `--format` vale só para VM. Mover para o mesmo armazenamento é recusado.
- A ordem de boot aceita discos, leitores, placas, `usbN` e `hostpciN`.
  `guest show` em texto ganhou a linha `Boot`; o JSON, a API e o MCP
  trazem `bootOrder` e `bootDevices`.
- O disco de cloud-init aparece como leitor de CD e nunca é trocado.
  `--eject` numa VM sem leitor não faz nada.
- Na API, um plano recusado pelo command chega como 201 com
  `status: "failed"`, sem plano para executar. `guest media` sem `iso` nem
  `eject`, ou com os dois, e `guest boot` sem `order` são 400
  `invalid_argument`.
- No MCP, `proxmox_guest_boot` sem `order` é leitura; `order` é lista.
- Privilégios vistos nos fontes do Proxmox pelos lotes 1 e 2: a retenção
  (`prune-backups`) pede `Datastore.Allocate` no armazenamento; `bwlimit`,
  `ionice` e `performance` pedem `Sys.Modify` em `/`; `fleecing` pede
  `Datastore.AllocateSpace` no armazenamento dele; `tmpdir`, `dumpdir` e
  `script` só são aceitos de `root@pam`.
- Mudaram também as descrições de `guest`, `guest disk` e `backup job`,
  que aparecem nos READMEs gerados do mapa de comandos.
- Texto com `http://` ou `https://` seguido de ponto só importa em código;
  nos manuais pode.
- A máquina está com pouca memória: rode um comando por vez.
