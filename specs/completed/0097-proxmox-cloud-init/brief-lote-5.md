# Brief do lote 5 da spec 0097: manuais e guias do cloud-init do Proxmox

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

## O que documentar (spec 0097, já implementado)

Leia `setupvibe/specs/in-progress/0097-proxmox-cloud-init/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox guest cloudinit` (leitura), `proxmox guest cloudinit
  set`, `proxmox guest cloudinit drive`, `proxmox guest cloudinit
  regenerate` e `proxmox guest cloudinit dump`, nas edições `remote`,
  `omarchy`, `linux` e `server`, com todas as opções e os padrões de cada
  uma. `--ssh-key`, `--ip` e `--ip6` podem ser repetidas;
- o que cada campo do cloud-init faz (usuário, chaves públicas de SSH,
  endereço de cada placa em IPv4 e IPv6, servidores de nomes, domínio de
  busca, atualização de pacotes), o valor vazio que tira o campo, a lista
  de chaves que é trocada inteira e a mudança que só vale no próximo início
  da VM;
- a senha: nenhuma superfície do SetupVibe define a senha do cloud-init; a
  leitura diz só se há uma, `--clear-password` tira, e a configuração
  gerada sai com a senha mascarada. Explique o porquê (segredo não passa
  por argumento, corpo de operação nem contexto de agente) e o caminho: o
  acesso por chave pública de SSH;
- a unidade de cloud-init: criar com `--storage`, a posição padrão e a
  remoção, que apaga o volume e mantém os campos;
- regenerar a imagem, as mudanças pendentes (e o limite: a troca de um
  endereço que já existia não aparece entre as pendentes) e a leitura da
  configuração gerada por tipo;
- `cloudInit` no detalhe do guest, a rota `cloudinit-dump`, as três
  operações novas na API (com lista nas opções repetíveis), as duas tools
  novas do MCP (de 80 para 82: `proxmox_guest_cloudinit` e
  `proxmox_guest_cloudinit_action`), a seção Cloud-init na web e a tela do
  cloud-init na TUI, com a tecla definida pelo lote 4.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. Os testes
`shared/tests/docs-cli-reference.test.ts` (8 falhas hoje) e
`shared/tests/docs-mcp-reference.test.ts` precisam passar.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: o cloud-init, a regra da senha, os
  privilégios a mais no token (pela tabela do relatório do lote 1:
  `VM.Audit` para ler os pendentes e a configuração gerada,
  `VM.Config.Cloudinit` para gravar e regenerar, `VM.Config.Cloudinit` e
  `VM.Config.CDROM` juntos para a unidade, `VM.Config.Network` como
  alternativa para o DNS), com os papéis prontos que os contêm, e o que
  continua para as próximas versões, tirando dessa lista o que esta spec
  entregou. Confira cada privilégio nos fontes públicos do Proxmox e
  registre no relatório o que divergir;
- um passo a passo curto: clonar um modelo de imagem de nuvem, gravar
  usuário, chave e endereço, conferir a configuração gerada e ligar a VM;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: VM que sobe sem aceitar a chave (a imagem não foi
  regenerada, ou a VM não tem unidade), mudança que não chegou (só vale no
  próximo início), VM sem endereço (placa sem configuração), unidade que
  não aparece ou não some (VM ligada com a unidade em `ide` ou `sata`),
  configuração gerada que não bate com o que a VM recebe (arquivos próprios
  em `cicustom`), rede recusada por ser menor que `/8` e a permissão que
  falta em cada operação.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`,
`web/src/i18n/web-messages.ts`, `web/src/modules/proxmox/cloudinit-messages.ts`
e as mensagens dos commands) o que as telas dizem. Se uma dica das telas
estiver errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige.

Nos exemplos, use chaves públicas claramente falsas e curtas (como
`ssh-ed25519 AAAAC3Nza... luiz@notebook`, se o leitor de exemplos do teste
aceitar reticências; se não aceitar, use o formato que o teste pede e
registre) e nunca escreva uma senha. Na edição Remote um teste limita cada
manual a um número de linhas: junte linhas afins sem tirar informação, como
o lote 5 das specs 0091 a 0096 fez. Uma opção de valor vazio vai como
`--opcao=`, porque o leitor de exemplos do teste descarta aspas vazias.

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
`setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0097 (Proxmox manuais do cloud-init): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-5.md'
```



## Avisos dos lotes anteriores

- Na TUI a tecla do cloud-init é `,` na máquina selecionada (ou o botão
  `[,] Cloud-init` do detalhe); as ações ficam em lista dentro da tela:
  Editar, Adicionar unidade, Regenerar imagem, Ver configuração e Remover
  unidade.
- `proxmox guest cloudinit <vmid>` é leitura e grupo ao mesmo tempo: os
  outros quatro são `set`, `drive`, `regenerate` e `dump`.
- A leitura traz `sshKeys` com `type`, `comment`, `fingerprint` e `key` (o
  texto público). `--ssh-key` vazio é recusado e indica `--no-ssh-keys`.
- `--drive` com `--remove` é recusado. O Proxmox apaga sozinho o volume da
  unidade removida.
- Na API, `ssh-key`, `ip` e `ip6` aceitam lista ou texto com um valor por
  linha; `upgrade` aceita `on`, `off` ou booleano; `password` e
  `cipassword` dão 400 `invalid_argument`. A rota `cloudinit-dump` devolve
  `connection`, `vmid`, `type` e `text`.
- No MCP, `proxmox_guest_cloudinit_action` tem `ssh_keys`, `ip` e `ip6`
  como listas, e o esquema recusa campo desconhecido.
- Na web, quando a VM só tem chaves que não dão para ler, a lista abre
  vazia e a web não consegue tirá-las: o caminho é `--no-ssh-keys` na CLI.
- Privilégios, pela leitura dos fontes no lote 1: tabela no
  `relatorio-lote-1.md`. O `dump` do tipo `meta` pede também
  `VM.Config.Cloudinit` quando há senha gravada.
- A máquina está com pouca memória: rode um comando por vez.
