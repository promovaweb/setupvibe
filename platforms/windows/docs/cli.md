# CLI

Este manual descreve cada command da edição Windows: argumentos, options,
saída, efeitos, permissões, recusas com exit codes, limites e exemplos. Os
exemplos rodam no PowerShell do host Windows. A referência gerada do registry,
que acompanha `--skill cli`, repete a mesma árvore de forma resumida.

## Convenções

- `{{bin}} <command> [subcommand] [arguments] [options]`. O primeiro
  argumento, `windows`, escolhe a edição naquela execução.
- Sem edição na linha e sem edição salva, o binário no Windows usa a edição
  `windows`. Uma edição salva, que `setupvibe edition` mostra, tem prioridade
  e é informada em stderr.
- A edição exige Windows cliente x64, build 22621 (Windows 11 22H2) ou mais
  nova. Em outro sistema, no Windows Server ou numa build antiga, os commands
  saem com `UNSUPPORTED_SYSTEM` (11) antes de ler as options. `edition`,
  `completion`, `docs`, `mcp` sem `install`, `--help`, `--skill` e
  `--opencli` funcionam em qualquer sistema.
- No Windows não há recusa por root: um PowerShell elevado é aceito. As
  operações que pedem administrador exigem `--allow-elevation`.
- Options aceitam `--key value` e `--key=value`. Não há agrupamento de
  flags curtas (`-abc`).
- `--` encerra a leitura de options. Em `skill --`, o que vem depois vai
  para o Vercel Skills.
- Options globais valem em qualquer posição, antes ou depois do command.
- Sem argumentos, num terminal interativo, o binário abre a TUI. Sem TTY,
  imprime a ajuda e sai com 2.
- A saída para consumidores vai para stdout. Avisos, progresso e erros em modo
  texto vão para stderr.
- Os commands que instalam, reparam ou removem aceitam `--dry-run`, que só
  inspeciona e mostra o plano.
- O valor de uma credencial nunca entra por argumento: `credentials set` lê
  do terminal sem eco ou do stdin.

## Options globais

| Option | Efeito |
| --- | --- |
| `-h`, `--help` | Ajuda do command atual. Exit code 0. |
| `-V`, `--version` | Imprime `setupvibe <versão>`. Exit code 0. |
| `--json` | Saída em JSON com envelope estável. Erros também saem em JSON, em stdout. |
| `--skill [topic]` | Documentação embutida, inteira ou por tópico. Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`. |
| `--opencli` | Descrição OpenCLI 0.1 da árvore de commands da edição, em JSON. |
| `--no-color` | Desliga as cores ANSI. `NO_COLOR=1` tem o mesmo efeito. |

O command `docs` aceita os mesmos topics de `--skill` e tem `--lang` para
escolher a língua.

## Saída em texto e em JSON

Texto é o padrão quando `output.format` em `settings.json` é `text`. Com
`--json`, ou com `output.format = json`, a saída segue este envelope:

```json
{
  "ok": true,
  "command": "setupvibe check",
  "data": { "edition": "windows", "system": "windows", "results": [] }
}
```

Em erro:

```json
{
  "ok": false,
  "command": "setupvibe",
  "error": {
    "code": 11,
    "name": "UNSUPPORTED_SYSTEM",
    "message": "The windows edition requires a Windows client, not Windows Server.",
    "details": { "edition": "windows" }
  }
}
```

O exit code do processo é o mesmo de `error.code`. Leia o envelope para a
mensagem e o code para a classe da falha. A tabela completa está em
[exit-codes.md](exit-codes.md).

Os commands do kit (`init`, `install`, `auto` e `doctor`) devolvem em
`data` o plano `{ code, edition, system, provider, action, target, dryRun,
ready, items, steps, findings, nextAction }`. Cada achado de `findings` traz
`id`, `ok`, `detail` e, quando existem, `path`, `action`, `changed` e
`code`.

## Como ler as seções de comando

Cada command tem a mesma ordem: finalidade, sintaxe, tabela de argumentos e
options, saída em texto e o `data` do envelope `--json`, efeitos
persistentes, permissões, recusas com exit codes, limites e cinco exemplos. A
tabela usa `–` para o que não se aplica e `flag` para option sem valor.

Os grupos (`edition`, `skill`, `self`, `ssh`, `ssh key`, `config`,
`credentials` e `mcp` com subcommands) imprimem a ajuda e saem com 2 quando
chamados sem subcommand, salvo `edition` e `mcp`, que têm ação própria.

Na coluna Edições, R é Remote, M é macOS, W é Windows, WS é WSL, O é Omarchy,
L é Linux e S é Server. Ela diz em quais edições o mesmo parâmetro existe no
mesmo command. A coluna Padrão mostra o valor ou a fonte consultada.

## Commands

### `setupvibe edition`

Mostra a edição salva para o usuário atual.

#### Sintaxe

```powershell
setupvibe edition <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Em texto, `Saved edition: <edição>` ou `No edition saved.` com a forma de escolher. Em `--json`, `data.edition` traz a edição ou `null`. Um `edition.json` com um valor fora das sete edições, como o `desktop` de uma versão anterior do SetupVibe 2, conta como nenhuma edição salva.

#### Efeitos persistentes

Nenhum. Só lê `~/.setupvibe/edition.json`.

#### Permissões

Leitura da pasta de dados do usuário. Funciona em qualquer sistema.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): `edition.json` não pode ser lido ou tem formato inválido.

#### Limites

Sem edição salva, os commands no Windows usam `windows`. O campo `edition` de `config.json` registra quem rodou o `init`; a preferência fica em `edition.json`.

#### Exemplos

```powershell
setupvibe edition   # edição salva, em texto
```

```powershell
setupvibe edition --json   # edição salva em JSON, ou null
```

```powershell
setupvibe edition --no-color   # texto sem ANSI
```

```powershell
setupvibe edition --help   # ajuda do grupo
```

```powershell
setupvibe edition set windows --json   # grava windows e mostra a anterior
```

### `setupvibe edition set`

Mostra o que muda e grava a edição padrão do usuário atual.

#### Sintaxe

```powershell
setupvibe edition set <edition...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição usada pela TUI e pelos commands sem prefixo. No Windows, só `windows` e `wsl` passam na conferência do host. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o que mudaria sem gravar nada. |

Com `--dry-run`, o comando aplica as mesmas recusas, responde `data.dryRun: true` e não grava o arquivo.

#### Saída

A mudança prevista sai em stderr (`Default edition: <antes> → <depois>`). Em `--json`, `data.previous` e `data.edition`.

#### Efeitos persistentes

Grava `~/.setupvibe/edition.json`.

#### Permissões

Escrita na pasta de dados do usuário. No Windows, um PowerShell elevado também grava.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): edição fora da lista.
- `UNSUPPORTED_SYSTEM` (11): a edição escolhida não roda neste host: `remote`, `macos`, `omarchy`, `linux` e `server` no Windows, ou `windows` e `wsl` no Windows Server.
- `ROOT` (12): declarado para Linux e macOS como root; no Windows não ocorre.

#### Limites

Itens instalados e configurações do sistema ficam como estão. A troca vale para as próximas execuções sem prefixo.

#### Exemplos

```powershell
setupvibe edition set windows   # kit nativo como padrão
```

```powershell
setupvibe edition set wsl   # distros do WSL como padrão
```

```powershell
setupvibe edition set linux   # recusa com 11 e indica setupvibe windows
```

```powershell
setupvibe edition set windows --json   # anterior e nova em JSON
```

```powershell
setupvibe edition set wsl --no-color   # aviso em stderr sem ANSI
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo, incluindo o módulo WSL.

#### Sintaxe

```powershell
{{bin}} tui [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl` | `tui.initialTab`, depois `overview` | não | R, M, W, WS, O, L, S | Módulo aberto ao iniciar. `overview` é o Início; `wsl` abre as distros do host. |

#### Saída

A interface ocupa o terminal até você sair. Em `--json`, ao fechar, `data.closed` é `true`.

#### Efeitos persistentes

Trocar idioma, tema, mouse ou ícones grava `settings.json`. As ações do Inventário e do módulo WSL rodam o CLI e têm os efeitos dos commands correspondentes.

#### Permissões

Precisa de stdin e stdout num terminal. As ações herdam as permissões dos commands que rodam.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): valor de `--tab` fora da lista.
- `NO_TTY` (8): stdin ou stdout não é um terminal.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

O módulo Usuários no Windows mostra só a identidade e a checklist; criar contas e conceder sudo é do Linux. Detalhes em [tui.md](tui.md).

#### Exemplos

```powershell
setupvibe windows   # sem argumentos, abre a TUI no terminal
```

```powershell
{{bin}} tui   # abre no módulo de `tui.initialTab`
```

```powershell
{{bin}} tui --tab wsl   # abre nas distros do WSL
```

```powershell
{{bin}} tui --tab inventory   # abre no kit nativo
```

```powershell
{{bin}} tui --tab doctor --no-color   # Doctor sem cores ANSI no texto
```

### `{{bin}} system`

Mostra o que o SetupVibe detectou neste Windows e se existe versão nova.

#### Sintaxe

```powershell
{{bin}} system [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Pula a consulta de versão nova em `version.json`. |

#### Saída

Em texto, as seções System e Update: edição e módulos (`inventory`, `migrate`, `wsl`), sistema, nome (`Windows build <n>`), versão, arquitetura, WSL, headless, IP público, variante, suporte e rastros do SetupVibe 1. Em `--json`, `data` traz `edition`, `modules`, os campos detectados (`system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`, `variant`, `windowsProduct`, `unsupportedReason`), `update` e `setupvibe1`.

#### Efeitos persistentes

Nenhum, além do cache de seis horas da consulta de versão em `~/.setupvibe/state/`.

#### Permissões

Nenhuma além da leitura do registro do Windows (`ProductType`).

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Sem rede, `update.latest` fica vazio e o command sai com 0. A consulta usa o canal de `config set channel`; sem canal gravado, `beta` numa versão de pré-lançamento e `stable` numa versão final (spec 0043).

#### Exemplos

```powershell
{{bin}} system   # sistema e atualização
```

```powershell
{{bin}} system --json   # campos detectados em JSON
```

```powershell
{{bin}} system --no-update-check   # sem consultar a rede
```

```powershell
{{bin}} system --no-update-check --json   # leitura local para scripts
```

```powershell
{{bin}} system --no-color   # texto sem ANSI
```

### `{{bin}} init`

Prepara a conta atual e confere as unidades do kit nativo: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript, Tailscale e a sessão da Tailscale.

#### Sintaxe

```powershell
{{bin}} init [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só inspeciona as unidades e mostra o plano; não grava nada nem toma a trava. |
| `--non-interactive` | – | flag | `false` | não | R, M, W | Roda sem diálogos. Sem ela, numa sessão interativa, o WinGet pode abrir o próprio pedido de UAC. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Autoriza as operações de administrador: WinGet, Chocolatey e a capability `OpenSSH.Client`. Sem ela, essas unidades ficam pendentes com `SUDO_PASSWORD` (13). |
| `--config` `<file>` | – | caminho de arquivo JSON | – | não | R, M, W | Respostas com `git.name` e `git.email` opcionais. Quando o Git global não tem o valor, o `init` grava `user.name` e `user.email`. |

#### Saída

Em texto, uma linha por unidade: `✓` pronta ou `·` pendente, o ID e o detalhe; abaixo de uma pendente, a ação que resolve. Em `--json`, `data` traz o plano descrito em Saída em texto e em JSON: `action` com o nome do command, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (IDs do catálogo), `steps` (unidades que mudaram ou estão pendentes) e `findings`.

#### Efeitos persistentes

Com `--dry-run`, nenhum. Na execução real, toma `~/.setupvibe/run.lock`, instala ou repara as unidades pendentes, grava `selection.json` e grava `config.json` com `edition`, `system`, `user`, `init` (`done`, `at`, `version`, `system`, `prerequisites`) e `nativeHost`. Com `--config`, pode gravar `user.name` e `user.email` no Git global.

#### Permissões

Git, Node.js LTS e Tailscale vêm do WinGet ou, sem ele, do Chocolatey. O WinGet pede `--allow-elevation` e, numa sessão interativa, abre o próprio UAC; sem diálogo, exige um PowerShell elevado do mesmo usuário. O Chocolatey e a capability `OpenSSH.Client` sempre exigem PowerShell elevado. TypeScript e os CLIs Promovaweb usam o npm da sessão e não pedem administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): o arquivo de `--config` não é JSON válido, traz credenciais ou tem `git.name` ou `git.email` inválidos.
- `NETWORK_OR_API` (5): declarado para falha de rede; nesta versão, uma falha de download do WinGet, do Chocolatey ou do npm vira achado pendente e sai com 10.
- `NOT_FOUND` (6): o PowerShell não foi encontrado (`powershell.exe` ou `pwsh.exe`).
- `PARTIAL` (10): uma ou mais unidades ficaram pendentes depois do reparo; as outras foram aplicadas. Leia `nextAction` e `findings`.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `SUDO_PASSWORD` (13): uma unidade precisa de administrador e faltou `--allow-elevation`, ou a sessão não está elevada quando o provedor exige.
- `REBOOT_PENDING` (20): a capability `OpenSSH.Client` pediu reinício; reinicie o Windows e rode de novo com o mesmo usuário.
- `LOCKED` (30): outra execução do SetupVibe segura `~/.setupvibe/run.lock`.

#### Limites

A unidade `tailscale-session` só fica pronta depois que você abre a Tailscale, aprova as permissões e entra na tailnet; até lá o `init` sai com 10 e `init.done` fica `false`. Um executável que existe mas falha não é substituído: o caminho fica no achado para você adotar ou corrigir. WinGet, Chocolatey, o pedido de UAC e o reinício pedido pelo OpenSSH só se confirmam num Windows 11 real.

#### Exemplos

```powershell
{{bin}} init --dry-run   # só inspeciona o kit
```

```powershell
{{bin}} init --allow-elevation   # repara com UAC quando preciso
```

```powershell
{{bin}} init --allow-elevation --non-interactive --json   # PowerShell elevado, sem diálogo
```

```powershell
{{bin}} init --config respostas.json --dry-run   # prévia com a identidade do Git
```

```powershell
{{bin}} init --non-interactive --dry-run   # prévia sem abrir diálogos
```

### `{{bin}} auto`

Prepara a seleção do Windows sem diálogos: parte do perfil, acrescenta e tira IDs e repara o que falta.

#### Sintaxe

```powershell
{{bin}} auto [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Só inspeciona as unidades e mostra o plano; não grava nada nem toma a trava. |
| `--non-interactive` | – | flag | `false` | não | W | Aceita pela simetria com o `init`; o `auto` já roda sem diálogos. |
| `--allow-elevation` | – | flag | `false` | não | W | Autoriza as operações de administrador: WinGet, Chocolatey e a capability `OpenSSH.Client`. Sem ela, essas unidades ficam pendentes com `SUDO_PASSWORD` (13). |
| `--config` `<file>` | – | caminho de arquivo JSON | – | não | R, M, W, O, L, S | Respostas de `config export`: `profile`, `only`, `exclude` e `git`. Um arquivo com credenciais é recusado. |
| `--plan` `<file>` | – | caminho de arquivo | – | não | R, M, W, O, L, S | Grava a prévia da seleção em JSON e roda como `--dry-run`. |
| `--profile` `<profile>` | – | `essencial`, `none` | `SETUPVIBE_PROFILE`, depois `essencial` | não | R, M, W, O, L, S | `essencial` é o kit de seis itens; `none` começa vazio e usa só `--only`. |
| `--only` `<ids>` | – | IDs separados por vírgula | `SETUPVIBE_ONLY` | não | R, M, W, O, L, S | Acrescenta itens do catálogo, como os CLIs Promovaweb, com as dependências. |
| `--exclude` `<ids>` | – | IDs separados por vírgula | `SETUPVIBE_EXCLUDE` | não | R, M, W, O, L, S | Tira itens da seleção. Tirar uma dependência de outro item escolhido é recusado. |

#### Saída

Em texto, uma linha por unidade: `✓` pronta ou `·` pendente, o ID e o detalhe; abaixo de uma pendente, a ação que resolve. Em `--json`, `data` traz o plano descrito em Saída em texto e em JSON: `action` com o nome do command, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (IDs do catálogo), `steps` (unidades que mudaram ou estão pendentes) e `findings`.

#### Efeitos persistentes

Com `--dry-run` ou `--plan`, só o arquivo de `--plan`. Na execução real, toma `~/.setupvibe/run.lock`, repara as unidades da seleção, grava `selection.json` e `config.json`. Com Tailscale na seleção, confere também a sessão. O registro `init` de `config.json` só muda quando a seleção cobre o kit inteiro.

#### Permissões

Git, Node.js LTS e Tailscale vêm do WinGet ou, sem ele, do Chocolatey. O WinGet pede `--allow-elevation` e, numa sessão interativa, abre o próprio UAC; sem diálogo, exige um PowerShell elevado do mesmo usuário. O Chocolatey e a capability `OpenSSH.Client` sempre exigem PowerShell elevado. TypeScript e os CLIs Promovaweb usam o npm da sessão e não pedem administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): option inválida, perfil desconhecido, `--only revios` (ou `--config` contendo `revios`), ou `--exclude` tira uma dependência da seleção.
- `CONFIG` (3): o arquivo de `--config` não é JSON válido, traz credenciais ou tem `git.name` ou `git.email` inválidos.
- `NETWORK_OR_API` (5): declarado para falha de rede; nesta versão, uma falha de download do WinGet, do Chocolatey ou do npm vira achado pendente e sai com 10.
- `NOT_FOUND` (6): um ID fora do catálogo do Windows, ou o PowerShell não foi encontrado.
- `PARTIAL` (10): uma ou mais unidades ficaram pendentes depois do reparo; as outras foram aplicadas. Leia `nextAction` e `findings`.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options. Um item do catálogo sem suporte ao Windows (`astrofy`, `ebookfy`, `mvpfy`, `stacksfy`) também sai com 11.
- `SUDO_PASSWORD` (13): uma unidade precisa de administrador e faltou `--allow-elevation`, ou a sessão não está elevada quando o provedor exige.
- `REBOOT_PENDING` (20): a capability `OpenSSH.Client` pediu reinício; reinicie o Windows e rode de novo com o mesmo usuário.
- `LOCKED` (30): outra execução do SetupVibe segura `~/.setupvibe/run.lock`.

#### Limites

O `auto` nunca escolhe a categoria `promovaweb` sozinho: os CLIs entram por `--only` ou pelo arquivo. O item opcional `revios` nunca entra nos kits (`essencial`) nem no `auto`: ele só roda sozinho por `{{bin}} install revios --dry-run`. Sem sessão da Tailscale, a seleção com `tailscale` fica pendente e sai com 10. WinGet, Chocolatey, o pedido de UAC e o reinício pedido pelo OpenSSH só se confirmam num Windows 11 real.

#### Exemplos

```powershell
{{bin}} auto --dry-run   # prévia do kit essencial
```

```powershell
{{bin}} auto --only clickupfy --plan plano.json   # grava a prévia com um CLI a mais
```

```powershell
{{bin}} auto --profile none --only node,typescript --allow-elevation   # só Node.js e TypeScript
```

```powershell
{{bin}} auto --exclude tailscale --allow-elevation --json   # kit sem Tailscale, em JSON
```

```powershell
{{bin}} auto --config setupvibe.json --dry-run   # respostas exportadas de outra máquina
```

### `{{bin}} list`

Lista o kit nativo e os CLIs opcionais com o estado de cada item nesta máquina.

#### Sintaxe

```powershell
{{bin}} list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<category>` | – | `system`, `languages`, `network`, `promovaweb` | – | não | R, M, W, O, L, S | Mostra só uma categoria. Com `promovaweb`, acrescenta os projetos que ficam fora do Windows. |

#### Saída

Em texto, uma linha por item: ID, estado (`installed`, `failed`, `available` ou `unsupported`; para `revios`, `applied`, `downloaded` ou `unknown`) e detalhe. Em `--json`, `data.edition` e `data.items`, cada um com `id`, `category`, `version`, `status`, `default`, `path`, `detail` e, nos CLIs, `package` e `source`; no item `revios`, `default` é `false`, `optInOnly` é `true` e vêm também `signals` e `officialUrls`; com `promovaweb`, também `data.projects`.

#### Efeitos persistentes

Nenhum. Roda só as sondagens (`--version` de cada executável).

#### Permissões

Nenhuma além de executar os programas encontrados no `PATH` e nas pastas dos instaladores.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Uma categoria inexistente devolve lista vazia, sem erro. A lista não baixa o binário de um CLI Promovaweb: sem o cache do launcher, o item aparece pendente com o comando que o completa.

#### Exemplos

```powershell
{{bin}} list   # kit e CLIs com o estado
```

```powershell
{{bin}} list --category promovaweb --json   # CLIs Promovaweb e projetos fora do Windows
```

```powershell
{{bin}} list --category system   # PowerShell, OpenSSH e Git
```

```powershell
{{bin}} list --category languages --json   # Node.js e TypeScript em JSON
```

```powershell
{{bin}} list --no-color   # mesma lista, sem ANSI
```

### `{{bin}} show`

Mostra a ficha de um item do inventário: descrição longa, versões, data de instalação, método, programa, links, relações e pacotes.

#### Sintaxe

```powershell
{{bin}} show <item> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Tipo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `<item>` | texto | sim | Id do item no inventário da edição, como em `{{bin}} list`. |

##### Opções

Só as opções globais, como `--json`.

#### Saída

Texto: o nome e a descrição longa, uma tabela com status, versão fixada, versão instalada, data de instalação, método, programa, site e documentação, e as seções Depende de, Usado por, Pacotes e Comando.
`data` traz `system` e `item`, com `id`, `name`, `category`, `categoryName`, `description`, `details`, `homepage`, `docs` quando existe, `status`, `method`, `version`, `versionPolicy`, `installed`, `elsewhere`, `installedAt`, `installedAtSource` (`selection`, `log` ou `null`), `binary`, `requires`, `requiredBy`, `bundles`, `actions` e `command`.

#### Efeitos persistentes

Nenhum. Lê o inventário, `selection.json` e os logs de execução; não instala nem remove.

#### Permissões

Nenhuma. Não exige init.

#### Recusas e exit codes

- `NOT_FOUND` (6): com a sugestão de `{{bin}} list`.
- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

A data de instalação vem do registro de `selection.json`; sem ele, do último evento bem-sucedido do item nos logs; sem os dois, aparece como não registrada. `binary` é o caminho do programa no `PATH`, procurado também nas pastas do mise e em `~/.local/bin`; item de configuração ou sem programa próprio devolve `null`.

#### Exemplos

```powershell
{{bin}} show git   # a ficha completa do item
```

```powershell
{{bin}} show node --json   # a ficha em JSON para scripts
```

```powershell
{{bin}} show typescript   # versões, método e caminho do programa
```

```powershell
{{bin}} show tailscale   # o que depende do item e os pacotes que o trazem
```

```powershell
{{bin}} show specsfy --json   # o campo `installedAt` em JSON
```

### `{{bin}} install`

Instala ou adota itens do catálogo do Windows, com as dependências de cada um.

#### Sintaxe

```powershell
{{bin}} install <items...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | IDs do catálogo, um ou mais | – | sim | R, M, W, O, L, S | `powershell`, `openssh-client`, `git`, `node`, `typescript`, `tailscale`, um CLI Promovaweb (`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`) ou o item opcional `revios` (sempre sozinho). |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Só inspeciona as unidades e mostra o plano; não grava nada nem toma a trava. Com `revios`, mostra o aviso completo e os passos sem acessar a rede. |
| `--non-interactive` | – | flag | `false` | não | W | Roda sem diálogos. Sem ela, numa sessão interativa, o WinGet pode abrir o próprio pedido de UAC. |
| `--allow-elevation` | – | flag | `false` | não | W | Autoriza as operações de administrador: WinGet, Chocolatey e a capability `OpenSSH.Client`. Sem ela, essas unidades ficam pendentes com `SUDO_PASSWORD` (13). |
| `--confirm-revios` `<text>` | – | texto (`REVIOS`) | – | não | W | Confirmação digitada em maiúsculas (`REVIOS`) para baixar, conferir o SHA-256 e abrir o AME Wizard após ler o aviso do `revios`. |
| `--playbook-file` `<file>` | – | caminho de arquivo `.apbx` | – | não | W | Playbook do ReviOS (`.apbx`) baixado do site oficial, copiado e conferido contra o SHA-256 da release oficial antes de abrir o AME Wizard. |

#### Saída

Em texto, uma linha por unidade: `✓` pronta ou `·` pendente, o ID e o detalhe; abaixo de uma pendente, a ação que resolve. Em `--json`, `data` traz o plano descrito em Saída em texto e em JSON: `action` com o nome do command, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (IDs do catálogo), `steps` (unidades que mudaram ou estão pendentes) e `findings`.

Para `revios`, `install revios --dry-run` mostra o aviso completo e os quatro passos (`revios-releases`, `revios-ame`, `revios-playbook`, `revios-open`), sem acessar a rede; em `--json`, `data` traz `dryRun`, `item: "revios"`, `warning`, `confirmation`, `steps`, `folder`, `officialUrls`, `edition`, `action` e `items`. Com `--confirm-revios REVIOS`, ao conferir os dois arquivos e abrir o AME Wizard, `data` traz `state: "downloaded"`, `opened: true`, `ameWizard`, `playbook`, `versions` (`ameWizard`, `playbook`), `officialUrls` e `next`.

#### Efeitos persistentes

Com `--dry-run`, nenhum. Na execução real, toma `~/.setupvibe/run.lock`, instala os itens e as dependências (`typescript` e os CLIs puxam `node`; `openssh-client` puxa `powershell`) e grava `selection.json` e `nativeHost` em `config.json`, sem mudar o registro `init`. TypeScript entra por `npm install --global --ignore-scripts typescript@7.0.2`; um CLI entra pelo npm com a versão exata do catálogo.

Para `revios`, o SetupVibe baixa e confere os arquivos em `~/.setupvibe/downloads/revios/` e grava o manifesto `revios.json` nessa pasta (com `--playbook-file`, copia o `.apbx` para a pasta antes de conferir o SHA-256). Um arquivo com hash divergente é apagado. O `install revios` não grava `selection.json` nem `config.json`.

#### Permissões

Git, Node.js LTS e Tailscale vêm do WinGet ou, sem ele, do Chocolatey. O WinGet pede `--allow-elevation` e, numa sessão interativa, abre o próprio UAC; sem diálogo, exige um PowerShell elevado do mesmo usuário. O Chocolatey e a capability `OpenSSH.Client` sempre exigem PowerShell elevado. TypeScript e os CLIs Promovaweb usam o npm da sessão e não pedem administrador.

No `revios`, o AME Wizard é aberto sem argumentos. Se o Windows pedir permissão de administrador, o Explorer abre o mesmo arquivo conferido e mostra o pedido.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`. Em `revios`, SHA-256 divergente (o arquivo inválido é apagado e nada é aberto) ou falha ao abrir o AME Wizard (os arquivos conferidos permanecem na pasta).
- `USAGE` (2): nenhum ID informado, option inválida, ou em `revios`: confirmação `--confirm-revios` ausente ou diferente de `REVIOS`, `revios` pedido junto com outros itens, ou `--playbook-file` sem extensão `.apbx` ou acima de 400 MB.
- `CONFIG` (3): o arquivo de `--config` não é JSON válido, traz credenciais ou tem `git.name` ou `git.email` inválidos.
- `NETWORK_OR_API` (5): declarado para falha de rede; no kit nativo, uma falha de download do WinGet, do Chocolatey ou do npm vira achado pendente e sai com 10. Em `revios`, falha de rede, limite de API do GitHub ou falha no download das releases.
- `NOT_FOUND` (6): um ID fora do catálogo do Windows, o PowerShell não foi encontrado, ou em `revios`: release do AME Wizard sem digest SHA-256, release do Playbook sem SHA-256 conferível, release do Playbook sem arquivo direto no GitHub sem `--playbook-file`, ou arquivo de `--playbook-file` inexistente.
- `PARTIAL` (10): uma ou mais unidades ficaram pendentes depois do reparo; as outras foram aplicadas. Leia `nextAction` e `findings`.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options. Um item do catálogo sem suporte ao Windows (`astrofy`, `ebookfy`, `mvpfy`, `stacksfy`) também sai com 11.
- `SUDO_PASSWORD` (13): uma unidade precisa de administrador e faltou `--allow-elevation`, ou a sessão não está elevada quando o provedor exige.
- `REBOOT_PENDING` (20): a capability `OpenSSH.Client` pediu reinício; reinicie o Windows e rode de novo com o mesmo usuário.
- `LOCKED` (30): outra execução do SetupVibe segura `~/.setupvibe/run.lock`.

Em todo bloqueio do `revios`, nada é aberto, `error.details` traz `officialUrls` e `opened: false`, e a mensagem mostra os endereços oficiais ([revi.cc/revios/download](https://revi.cc/revios/download), [releases do Playbook](https://github.com/meetrevision/playbook/releases/latest), [ameliorated.io](https://ameliorated.io/) e [releases do AME Wizard](https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest)).

#### Limites

`brandfy`, `companify`, `termfy` e `herdrfy` saem com 6 e a mensagem diz onde obtê-los. Um pacote que o Chocolatey já registra não é instalado de novo pelo WinGet.

O `revios` apenas baixa, confere o SHA-256 e abre o AME Wizard; quem revisa e aplica o Playbook é você. O SetupVibe não desfaz a mudança: faça um backup completo do computador antes de aplicar. Quando a release do Playbook no GitHub não traz o arquivo `.apbx` direto (sem asset no GitHub), o SetupVibe não acessa hosts de terceiros: baixe o `.apbx` na página oficial do ReviOS e passe o caminho em `--playbook-file <arquivo>`, que o SetupVibe copia e confere contra o SHA-256 publicado na release.

WinGet, Chocolatey, o pedido de UAC, o reinício pedido pelo OpenSSH e a prova completa do `revios` (download real das releases e abertura do AME Wizard) ainda não foram provados num Windows 11 real.

#### Exemplos

```powershell
{{bin}} install node typescript --dry-run   # prévia do Node.js e do TypeScript
```

```powershell
{{bin}} install git --allow-elevation   # Git pelo WinGet, com UAC
```

```powershell
{{bin}} install specsfy   # CLI Promovaweb pelo npm
```

```powershell
{{bin}} install revios --dry-run   # lê o aviso e o plano do ReviOS sem baixar nada
```

```powershell
{{bin}} install revios --confirm-revios REVIOS   # baixa, confere o SHA-256 e abre o AME Wizard quando há asset direto
```

```powershell
{{bin}} install revios --confirm-revios REVIOS --playbook-file ReviOS.apbx   # confere um .apbx baixado do site oficial contra o SHA-256 da release e abre o AME Wizard
```

### `{{bin}} remove`

Recusa a remoção no catálogo do Windows e indica o provedor de origem de cada item.

#### Sintaxe

```powershell
{{bin}} remove [items...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | IDs do catálogo, zero ou mais | – | não | R, M, W, O, L, S | IDs que você queria remover; voltam em `details.items`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | não | R, M, W, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--include-native` | – | flag | `false` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--force` | – | flag | `false` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--yes` | `-y` | flag | `false` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Aceita pelo parser; a recusa acontece mesmo na prévia. |

#### Saída

Sempre um erro: em texto, `The remove operation is not available in the Windows adapter.` e o próximo passo. Para `remove revios`, a mensagem informa que o ReviOS muda o sistema operacional e o SetupVibe não consegue desfazer, e indica apagar `~/.setupvibe/downloads/revios` se você quiser limpar apenas os arquivos baixados. Em `--json`, `error.details` traz `edition`, `operation`, `items`, `reason` (`"unsupported-operation"` ou `"revios-no-undo"`) e `nextAction`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): não ocorre nesta edição; o command sempre recusa.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a operação não existe no adaptador do Windows; para `remove revios`, a recusa explica que o ReviOS altera o sistema operacional e não tem desfazer pelo SetupVibe. Remova os demais itens pelo provedor (WinGet, Chocolatey, capability do Windows ou npm) e confirme com `{{bin}} check`. Fora do Windows cliente, a checagem de início também sai com 11.

#### Limites

As options vêm do `remove` da base comum e são aceitas pelo parser, mas não mudam a recusa.

#### Exemplos

```powershell
{{bin}} remove node   # recusa com 11 e indica o WinGet
```

```powershell
{{bin}} remove typescript --dry-run   # a prévia também recusa
```

```powershell
{{bin}} remove specsfy --json   # motivo e próximo passo em JSON
```

```powershell
{{bin}} remove git --yes --force   # options herdadas, mesma recusa
```

```powershell
{{bin}} remove   # sem IDs, mesma recusa
```

### `{{bin}} update`

Recusa a atualização no catálogo do Windows e indica o provedor de origem de cada item.

#### Sintaxe

```powershell
{{bin}} update [items...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | IDs do catálogo, zero ou mais | – | não | W | IDs que você queria atualizar; voltam em `details.items`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Aceita pelo parser; a recusa acontece mesmo na prévia. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S | Herdada da Server; não tem efeito no Windows. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE`, depois `false` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--cache-dir` `<dir>` | – | pasta | `SETUPVIBE_CACHE_DIR` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |
| `--ca-file` `<file>` | – | arquivo PEM | `SETUPVIBE_CA_FILE` | não | R, M, W, O, L, S | Aceita pelo parser; não tem efeito no Windows. |

#### Saída

Sempre um erro: `The update operation is not available in the Windows adapter.` e o próximo passo. Em `--json`, `error.details` traz `edition`, `operation`, `items`, `reason` e `nextAction`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): não ocorre nesta edição; o command sempre recusa.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a operação não existe no adaptador do Windows. Atualize pelo provedor (WinGet, Chocolatey, capability do Windows ou npm) e confirme com `{{bin}} check`.

#### Limites

Para seguir uma versão nova de um CLI Promovaweb, rode `{{bin}} install <id>` depois que o catálogo do binário mudar.

#### Exemplos

```powershell
{{bin}} update   # recusa com 11
```

```powershell
{{bin}} update node --dry-run   # a prévia também recusa
```

```powershell
{{bin}} update --json   # motivo e próximo passo em JSON
```

```powershell
{{bin}} update git tailscale --verbose   # options herdadas, mesma recusa
```

```powershell
{{bin}} update specsfy --no-color   # texto sem ANSI
```

### `{{bin}} check`

Confere o executável e a versão de cada item escolhido no Windows, sem reparar nada.

#### Sintaxe

```powershell
{{bin}} check [items...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | IDs do catálogo, zero ou mais | seleção salva, depois o kit `essencial` | não | R, M, W, O, L, S | Itens a conferir, com as dependências. |

##### Opções

Nenhuma.

#### Saída

Em texto, `ok` ou `fail`, o ID e a saída da sondagem. Quando `revios` é pedido explicitamente (`{{bin}} check revios`), a linha mostra `applied`, `downloaded` ou `unknown` (nunca `installed`) e não conta como pendência (exit code 0). Em `--json`, `data.edition`, `data.system` e `data.results`, cada um com `id`, `status`, `output`, `path` e `action`; a linha do `revios` traz `id: "revios"`, `status`, `output`, `signals`, `files`, `officialUrls` e `optInOnly: true`.

#### Efeitos persistentes

Nenhum, além do status em `selection.json`: o item verificado que volta a passar muda de `fail` para `ok`, e o resto do arquivo fica como está. Fora isso, roda só as sondagens.

#### Permissões

Nenhuma além de executar os programas encontrados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `NOT_FOUND` (6): um ID fora do catálogo do Windows, ou o PowerShell não foi encontrado.
- `PARTIAL` (10): pelo menos um item falhou na sondagem.
- `UNSUPPORTED_SYSTEM` (11): um item sem suporte ao Windows, ou o host fora do suporte na checagem de início.

#### Limites

O `check` sem argumentos nunca inclui `revios`, e não confere a sessão da Tailscale; use `{{bin}} doctor`. Em `{{bin}} check revios`, o estado `applied` só aparece quando os dois sinais documentados do Playbook existem no Registro (`EditionSubVersion=ReviOS` e `EditionSubManufacturer=MeetRevision` em `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`); sem sinal, devolve `downloaded` (quando o manifesto `revios.json` e os dois arquivos conferidos existem em `~/.setupvibe/downloads/revios`) ou `unknown` ("não sei"). A leitura do Registro ainda não foi provada num Windows 11 real. Um CLI Promovaweb sem o binário baixado pelo launcher aparece como `fail` com o comando que o completa.

#### Exemplos

```powershell
{{bin}} check   # seleção salva ou kit essencial (nunca inclui revios)
```

```powershell
{{bin}} check node typescript --json   # Node.js e TypeScript em JSON
```

```powershell
{{bin}} check openssh-client   # OpenSSH e o PowerShell de que depende
```

```powershell
{{bin}} check specsfy   # um CLI Promovaweb
```

```powershell
{{bin}} check revios --json   # estado do ReviOS (applied, downloaded ou unknown)
```

### `{{bin}} migrate`

Procura rastros do SetupVibe 1 neste Windows, registra a migração e adota o que já está instalado.

#### Sintaxe

```powershell
{{bin}} migrate [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, L, S | Mostra o plano sem gravar nada. |
| `--remove-legacy` `<items>` | – | `go`, `rbenv`, `npm-global`, `nodesource` ou `all`, separados por vírgula | – | não | R, M, W, L, S | Duplicatas do SetupVibe 1 a remover sem terminal. São caminhos do Linux; no Windows, normalmente não há o que remover. |

#### Saída

Sem rastros, `No SetupVibe 1 traces on this machine. Nothing to migrate.` e `data.migrated: false`. Com rastros, o plano em texto; em `--json`, `data` traz `v1` (com `windowsState`, os arquivos do `desktop.ps1` encontrados), `moved`, `removeLegacy`, `keptLegacy`, `steps` e, na execução real, `results` e `log`.

#### Efeitos persistentes

Com `--dry-run`, nenhum. Na execução real, grava `migratedFromV1` em `config.json` e, com o `init` concluído, acrescenta à seleção o que já passa na conferência. Os arquivos de estado do `desktop.ps1` em `%ProgramData%\SetupVibe\` e `~/.setupvibe/windows-utilities.json` são detectados e mantidos.

#### Permissões

Escrita na pasta de dados do usuário.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): ID desconhecido em `--remove-legacy`.
- `PARTIAL` (10): parte dos passos falhou; os outros foram aplicados.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `SUDO_PASSWORD` (13): um passo de remoção pede `sudo` sem terminal; acontece só com duplicatas do Linux.

#### Limites

No Windows, o `migrate` não converte arquivos do `desktop.ps1`: para remover o que ele instalou, use o `-Uninstall` do próprio `desktop.ps1`. A conversão de `.zshrc` e `.tmux.conf` só roda nas edições Unix.

#### Exemplos

```powershell
{{bin}} migrate --dry-run   # procura rastros sem gravar
```

```powershell
{{bin}} migrate   # registra a migração
```

```powershell
{{bin}} migrate --json --dry-run   # rastros e plano em JSON
```

```powershell
{{bin}} migrate --remove-legacy all --dry-run   # lista as duplicatas que sairiam
```

```powershell
{{bin}} migrate --remove-legacy npm-global   # remove só uma duplicata, quando existir
```

### `{{bin}} upgrade`

Troca este binário pela versão mais nova do canal, conferida contra o `SHA256SUMS` e, com o cosign instalado, pela assinatura Sigstore.

#### Sintaxe

```powershell
{{bin}} upgrade [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só informa se existe versão nova. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` de `config.json`, depois `stable` | não | R, M, W, WS, O, L, S | Canal de release consultado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano de atualização (versão do `SEMVER`, asset e verificação `SHA256SUMS`) sem baixar nem alterar o binário. |

#### Saída

Em texto, a versão atual e a nova, ou `is the latest <canal> release`. Em `--json`, `data` traz `current`, `latest` e, na troca, `upgraded`, `path` e `signature` (`verified` ou `skipped`).

#### Efeitos persistentes

Baixa `setupvibe-windows-x64.exe`, confere o SHA-256 e substitui o executável em execução, por padrão `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`.

#### Permissões

Escrita na pasta do executável.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): o binário roda a partir do código-fonte, ou option inválida.
- `NETWORK_OR_API` (5): `version.json`, o binário, o `SHA256SUMS` ou a assinatura não conferem ou não respondem.
- `PERMISSION` (7): não foi possível substituir o executável.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

A substituição do `.exe` em execução só se confirma num Windows real. Sem cosign, só o SHA-256 é conferido.

#### Exemplos

```powershell
{{bin}} upgrade --check   # só informa se há versão nova
```

```powershell
{{bin}} upgrade   # troca pelo stable
```

```powershell
{{bin}} upgrade --channel beta   # troca pelo beta
```

```powershell
{{bin}} upgrade --check --channel beta --json   # consulta o beta em JSON
```

```powershell
{{bin}} upgrade --json   # resultado da troca em JSON
```

### `{{bin}} skill`

Agrupa a gestão das skills do catálogo por agente e escopo. Depois de `--`, repassa os argumentos ao Vercel Skills.

#### Sintaxe

```powershell
{{bin}} skill <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Com `skill -- <argumentos>`, a saída do Vercel Skills; em `--json`, `data.exitCode` e `data.output`.

#### Efeitos persistentes

Os do subcommand ou os do Vercel Skills.

#### Permissões

Escrita na pasta do projeto ou do usuário. Baixar uma skill usa o Node.js nativo (`node npx-cli.js`), sem passar pelo `cmd.exe`. Não pede administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand e sem `--`; imprime a ajuda.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.
- `PARTIAL` (10): não declarado no grupo: o Vercel Skills chamado por `--` saiu com erro.

#### Limites

O repasse roda `skills@<versão>` pelo npx do Node.js nativo e precisa de `{{bin}} install node`.

#### Exemplos

```powershell
{{bin}} skill list   # skills do catálogo para o Codex
```

```powershell
{{bin}} skill install promovaweb --dry-run   # prévia do grupo
```

```powershell
{{bin}} skill -- list   # repassa `list` ao Vercel Skills
```

```powershell
{{bin}} skill -- add promovaweb/herdrfy -g -a claude-code   # instala pelo Vercel Skills
```

```powershell
{{bin}} skill --help   # ajuda do grupo
```

### `{{bin}} skill list`

Lista as skills do catálogo com revisão, estado e destino para o agente e o escopo.

#### Sintaxe

```powershell
{{bin}} skill list [id...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | ID de skill ou grupo, opcional | todas do catálogo | não | R, M, W, O | Skill do catálogo (`herdrfy`, `specsfy-setup`, `designfy` e outras) ou grupo `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. `claude-code` grava em `.claude/skills/`; os outros três compartilham `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` usa a pasta atual; `user` usa a pasta do usuário, ou `CLAUDE_CONFIG_DIR` para o Claude Code. |

#### Saída

Em texto, uma linha por skill com estado e destino. Em `--json`, a lista com `id`, `group`, `status`, `owners`, `changes`, `effect` e o `argv` do npx de cada skill.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura da pasta do projeto ou do usuário.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): agente ou escopo inválido.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` não é absoluto ou a entrada do catálogo é inválida.
- `NOT_FOUND` (6): ID fora do catálogo.
- `PERMISSION` (7): sem permissão para ler o destino.
- `PARTIAL` (10): parte das leituras falhou.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Não precisa de Node.js.

#### Exemplos

```powershell
{{bin}} skill list   # catálogo para o Codex no projeto
```

```powershell
{{bin}} skill list herdrfy --json   # uma skill em JSON
```

```powershell
{{bin}} skill list --agent claude-code   # destinos do Claude Code
```

```powershell
{{bin}} skill list promovaweb --scope user   # grupo na pasta do usuário
```

```powershell
{{bin}} skill list recommended --agent antigravity-cli   # grupo recomendado para o Antigravity
```

### `{{bin}} skill install`

Instala uma skill ou um grupo do catálogo para o agente e o escopo, com a revisão fixada.

#### Sintaxe

```powershell
{{bin}} skill install <id...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | ID de skill ou grupo | – | sim | R, M, W, O | Skill do catálogo (`herdrfy`, `specsfy-setup`, `designfy` e outras) ou grupo `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. `claude-code` grava em `.claude/skills/`; os outros três compartilham `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` usa a pasta atual; `user` usa a pasta do usuário, ou `CLAUDE_CONFIG_DIR` para o Claude Code. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano, com o comando do npx, sem baixar nem gravar. |

#### Saída

Em texto, uma linha por skill com estado e destino. Em `--json`, a lista com `id`, `group`, `status`, `owners`, `changes`, `effect` e o `argv` do npx de cada skill.

#### Efeitos persistentes

Grava a skill em `.agents/skills/<id>` ou `.claude/skills/<id>` e o recibo em `~/.setupvibe/ecosystem/skills/`.

#### Permissões

Escrita na pasta do projeto ou do usuário. Baixar uma skill usa o Node.js nativo (`node npx-cli.js`), sem passar pelo `cmd.exe`. Não pede administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): agente ou escopo inválido, ou ID ausente.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` não é absoluto, a entrada do catálogo é inválida, ou a cópia no destino foi alterada fora do SetupVibe e foi preservada.
- `NETWORK_OR_API` (5): o Vercel Skills não conseguiu baixar a skill.
- `NOT_FOUND` (6): ID fora do catálogo, ou Node.js e npx ausentes (`{{bin}} install node`).
- `PERMISSION` (7): sem permissão para gravar no destino.
- `PARTIAL` (10): parte das skills de um grupo falhou; as outras foram aplicadas.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `ROOT` (12): declarado pelo command comum de skills; no Windows não ocorre.
- `DISK_SPACE` (14): declarado pelo command comum de skills; esta versão não o devolve no Windows.
- `LOCKED` (30): declarado pelo command comum de skills; esta versão não o devolve no Windows.

#### Limites

O download pelo npx nativo só se confirma num Windows 11 real. Uma cópia alterada à mão é preservada e o command sai com 3.

#### Exemplos

```powershell
{{bin}} skill install herdrfy --dry-run   # prévia de uma skill
```

```powershell
{{bin}} skill install promovaweb   # grupo Promovaweb para o Codex
```

```powershell
{{bin}} skill install herdrfy --agent claude-code --scope user   # Claude Code na pasta do usuário
```

```powershell
{{bin}} skill install recommended --agent opencode --json   # grupo recomendado em JSON
```

```powershell
{{bin}} skill install designfy --agent antigravity-cli   # uma skill para o Antigravity
```

### `{{bin}} skill update`

Atualiza as skills gerenciadas do escopo para a revisão do catálogo.

#### Sintaxe

```powershell
{{bin}} skill update [id...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | ID de skill ou grupo, opcional | todas do catálogo | não | R, M, W, O | Skill do catálogo (`herdrfy`, `specsfy-setup`, `designfy` e outras) ou grupo `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. `claude-code` grava em `.claude/skills/`; os outros três compartilham `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` usa a pasta atual; `user` usa a pasta do usuário, ou `CLAUDE_CONFIG_DIR` para o Claude Code. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano, com o comando do npx, sem baixar nem gravar. |

#### Saída

Em texto, uma linha por skill com estado e destino. Em `--json`, a lista com `id`, `group`, `status`, `owners`, `changes`, `effect` e o `argv` do npx de cada skill.

#### Efeitos persistentes

Regrava as skills que mudaram de revisão e os recibos.

#### Permissões

Escrita na pasta do projeto ou do usuário. Baixar uma skill usa o Node.js nativo (`node npx-cli.js`), sem passar pelo `cmd.exe`. Não pede administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): agente ou escopo inválido, ou ID ausente.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` não é absoluto, a entrada do catálogo é inválida, ou a cópia no destino foi alterada fora do SetupVibe e foi preservada.
- `NETWORK_OR_API` (5): o Vercel Skills não conseguiu baixar a skill.
- `NOT_FOUND` (6): ID fora do catálogo, skill ainda não instalada, ou Node.js e npx ausentes.
- `PERMISSION` (7): sem permissão para gravar no destino.
- `PARTIAL` (10): parte das skills de um grupo falhou; as outras foram aplicadas.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `ROOT` (12): declarado pelo command comum de skills; no Windows não ocorre.
- `DISK_SPACE` (14): declarado pelo command comum de skills; esta versão não o devolve no Windows.
- `LOCKED` (30): declarado pelo command comum de skills; esta versão não o devolve no Windows.

#### Limites

O download pelo npx nativo só se confirma num Windows 11 real. Uma cópia alterada à mão é preservada e o command sai com 3.

#### Exemplos

```powershell
{{bin}} skill update --dry-run   # o que muda no projeto
```

```powershell
{{bin}} skill update   # atualiza as do Codex no projeto
```

```powershell
{{bin}} skill update herdrfy --agent claude-code   # uma skill do Claude Code
```

```powershell
{{bin}} skill update --scope user --json   # pasta do usuário, em JSON
```

```powershell
{{bin}} skill update promovaweb --agent opencode --dry-run   # prévia do grupo no OpenCode
```

### `{{bin}} skill remove`

Remove a skill ou o grupo gerenciado pelo SetupVibe no destino do agente.

#### Sintaxe

```powershell
{{bin}} skill remove <id...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | ID de skill ou grupo | – | sim | R, M, W, O | Skill do catálogo (`herdrfy`, `specsfy-setup`, `designfy` e outras) ou grupo `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. `claude-code` grava em `.claude/skills/`; os outros três compartilham `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` usa a pasta atual; `user` usa a pasta do usuário, ou `CLAUDE_CONFIG_DIR` para o Claude Code. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o que sairia sem apagar. |

#### Saída

Em texto, uma linha por skill com estado e destino. Em `--json`, a lista com `id`, `group`, `status`, `owners`, `changes`, `effect` e o `argv` do npx de cada skill.

#### Efeitos persistentes

Apaga a pasta da skill e o recibo. Uma cópia alterada fora do SetupVibe fica.

#### Permissões

Escrita na pasta do projeto ou do usuário. Baixar uma skill usa o Node.js nativo (`node npx-cli.js`), sem passar pelo `cmd.exe`. Não pede administrador.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): agente ou escopo inválido, ou ID ausente.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` não é absoluto, a entrada do catálogo é inválida, ou a cópia no destino foi alterada fora do SetupVibe e foi preservada.
- `NETWORK_OR_API` (5): o Vercel Skills não conseguiu baixar a skill.
- `NOT_FOUND` (6): ID fora do catálogo, ou Node.js e npx ausentes (`{{bin}} install node`).
- `PERMISSION` (7): sem permissão para gravar no destino.
- `PARTIAL` (10): parte das skills de um grupo falhou; as outras foram aplicadas.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `ROOT` (12): declarado pelo command comum de skills; no Windows não ocorre.
- `DISK_SPACE` (14): declarado pelo command comum de skills; esta versão não o devolve no Windows.
- `LOCKED` (30): declarado pelo command comum de skills; esta versão não o devolve no Windows.

#### Limites

Não precisa de Node.js. Só remove o que o SetupVibe instalou.

#### Exemplos

```powershell
{{bin}} skill remove herdrfy --dry-run   # prévia da remoção
```

```powershell
{{bin}} skill remove herdrfy   # remove do Codex no projeto
```

```powershell
{{bin}} skill remove recommended --agent claude-code   # grupo do Claude Code
```

```powershell
{{bin}} skill remove promovaweb --scope user --json   # grupo na pasta do usuário, em JSON
```

```powershell
{{bin}} skill remove designfy --agent antigravity-cli --dry-run   # prévia no Antigravity
```

### `{{bin}} report`

Imprime um relatório em Markdown desta máquina para abrir uma issue no GitHub, sem segredos.

#### Sintaxe

```powershell
{{bin}} report [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | caminho de arquivo | stdout | não | R, M, W, WS, O, L, S | Grava o relatório no arquivo em vez de imprimir. |

#### Saída

O Markdown com sistema, versão, registro do `init`, seleção, achados, última execução e o fim do log mais recente. Em `--json`, `data.markdown`.

#### Efeitos persistentes

Com `--output`, grava o arquivo. Sem ela, nenhum.

#### Permissões

Leitura da pasta de dados; escrita no destino de `--output`.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Revise o texto antes de publicar: caminhos da sua pasta de usuário aparecem nele.

#### Exemplos

```powershell
{{bin}} report   # imprime o Markdown
```

```powershell
{{bin}} report --output relatorio.md   # grava num arquivo
```

```powershell
{{bin}} report --json   # Markdown dentro do envelope
```

```powershell
{{bin}} report --output $env:TEMP\setupvibe.md   # grava na pasta temporária
```

```powershell
{{bin}} report --no-color   # texto sem ANSI
```

### `{{bin}} self`

Agrupa a gestão da própria instalação do SetupVibe.

#### Sintaxe

```powershell
{{bin}} self <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Sem subcommand, a ajuda do grupo.

#### Efeitos persistentes

Os do subcommand.

#### Permissões

As do subcommand.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand; imprime a ajuda.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

O único subcommand é `uninstall`.

#### Exemplos

```powershell
{{bin}} self --help   # ajuda do grupo
```

```powershell
{{bin}} self uninstall --dry-run   # prévia da remoção
```

```powershell
{{bin}} self uninstall --dry-run --keep-data   # prévia mantendo a pasta de dados
```

```powershell
{{bin}} self uninstall --dry-run --json   # plano em JSON
```

```powershell
{{bin}} self uninstall --yes --keep-data   # remove sem perguntar, mantendo os dados
```

### `{{bin}} self uninstall`

Remove o SetupVibe: o `setupvibe.exe` em `%LOCALAPPDATA%\Programs\SetupVibe` com a entrada no `PATH`, o bloco do SetupVibe em `~/.wslconfig` e o estado. Backups ficam.

#### Sintaxe

```powershell
{{bin}} self uninstall [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | não | R, M, W, O, L, S | Remove também os itens escolhidos, pelo plano de remoção comum. |
| `--keep-data` | – | flag | `false` | não | R, M, W, O, L, S | Mantém `~/.setupvibe` (estado, logs e backups); remove só `~/.setupvibe/shell`. |
| `--yes` | `-y` | flag | `false` | não | R, M, W, O, L, S | Não pede confirmação. Obrigatória sem terminal. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra os passos sem apagar nada. |

#### Saída

O plano ou o resultado de cada passo. Em `--json`, `data.steps` na prévia e `data.results` na execução.

#### Efeitos persistentes

Remove os blocos marcados de `~/.zshrc`, `~/.zshenv`, `~/.bashrc` e `~/.tmux.conf` quando existem, o bloco do SetupVibe em `~/.wslconfig` e o estado gerenciado em `~/.setupvibe`. Quando `%LOCALAPPDATA%\Programs\SetupVibe` existe, o passo `windows-install-dir` tira a pasta do `Path` do usuário e um PowerShell oculto apaga a pasta 3 segundos depois, porque o `setupvibe.exe` em execução não apaga a si mesmo. O estado é apagado pelo próprio binário, sem depender de `rm`.

#### Permissões

Escrita na pasta do usuário.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem terminal e sem `--yes`.
- `PARTIAL` (10): parte dos passos falhou.
- `SUDO_PASSWORD` (13): um passo pede `sudo` sem terminal; no Windows não há regra de sudo a remover.
- `INTERRUPTED` (130): você recusou a confirmação.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

A pasta do programa sai depois que o processo termina; confira com `Test-Path "$env:LOCALAPPDATA\Programs\SetupVibe"` alguns segundos depois. Um terminal aberto antes da remoção mantém o `PATH` antigo até ser reaberto. A remoção tardia só se confirma num Windows real. Confira o plano com `--dry-run` antes.

#### Exemplos

```powershell
{{bin}} self uninstall --dry-run   # prévia dos passos
```

```powershell
{{bin}} self uninstall --yes --keep-data   # remove e mantém os dados
```

```powershell
{{bin}} self uninstall --dry-run --items   # inclui os itens na prévia
```

```powershell
{{bin}} self uninstall --dry-run --json   # plano em JSON
```

```powershell
{{bin}} self uninstall -y   # remove sem perguntar
```

### `{{bin}} ssh`

Agrupa o acesso de saída pelo cliente OpenSSH do Windows.

#### Sintaxe

```powershell
{{bin}} ssh <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Sem subcommand, a ajuda do grupo.

#### Efeitos persistentes

Os do subcommand.

#### Permissões

As do subcommand.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand; imprime a ajuda.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

O cliente vem do item `openssh-client`: `{{bin}} install openssh-client --allow-elevation`.

#### Exemplos

```powershell
{{bin}} ssh --help   # ajuda do grupo
```

```powershell
{{bin}} ssh key list   # chaves públicas
```

```powershell
{{bin}} ssh key create --name trabalho   # nova chave com frase-senha
```

```powershell
{{bin}} ssh copy-id dev@vps   # envia a chave padrão
```

```powershell
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub   # testa a chave escolhida
```

### `{{bin}} ssh key`

Agrupa a gestão das chaves locais em `~/.ssh`.

#### Sintaxe

```powershell
{{bin}} ssh key <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Sem subcommand, a ajuda do grupo.

#### Efeitos persistentes

Os do subcommand.

#### Permissões

As do subcommand.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand; imprime a ajuda.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Existe nas edições macOS e Windows.

#### Exemplos

```powershell
{{bin}} ssh key --help   # ajuda do grupo
```

```powershell
{{bin}} ssh key list --json   # chaves e impressões digitais em JSON
```

```powershell
{{bin}} ssh key create --name ci --no-passphrase   # chave sem frase-senha
```

```powershell
{{bin}} ssh key create --name github   # chave com frase-senha
```

```powershell
{{bin}} ssh key list   # chaves em texto
```

### `{{bin}} ssh key list`

Lista as chaves públicas de `~/.ssh` com a impressão digital SHA-256.

#### Sintaxe

```powershell
{{bin}} ssh key list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, caminho e impressão digital de cada `.pub`, ou `No public key found.`. Em `--json`, `data.keys` com `path` e `fingerprint` ou `error`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura de `~/.ssh`.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `NOT_FOUND` (6): o `ssh-keygen` não foi encontrado.
- `PARTIAL` (10): um arquivo `.pub` é inválido; os outros foram listados.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Lê só os arquivos `.pub` da pasta, não as chaves do `ssh-agent`.

#### Exemplos

```powershell
{{bin}} ssh key list   # chaves em texto
```

```powershell
{{bin}} ssh key list --json   # chaves em JSON
```

```powershell
{{bin}} ssh key list --no-color   # texto sem ANSI
```

```powershell
{{bin}} ssh key list --json --no-color   # JSON para scripts
```

```powershell
{{bin}} ssh key list --help   # ajuda do command
```

### `{{bin}} ssh key create`

Cria um par Ed25519 em `~/.ssh` com o nome escolhido.

#### Sintaxe

```powershell
{{bin}} ssh key create --name <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | até 64 letras, dígitos, `-` ou `_` | – | sim | M, W | Nome dos arquivos em `~/.ssh`. Nomes reservados do Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1` a `COM9`, `LPT1` a `LPT9`) são recusados. |
| `--no-passphrase` | – | flag | `false` | não | M, W | Permite chave privada sem frase-senha. Sem ela, a frase é pedida no terminal. |

#### Saída

O caminho da chave pública e a impressão digital. Em `--json`, `data.publicKey` e `data.fingerprint`.

#### Efeitos persistentes

Cria `~/.ssh/<nome>` e `~/.ssh/<nome>.pub`. O par é gerado numa pasta temporária dentro de `~/.ssh` e ligado ao nome final, mantendo as ACLs.

#### Permissões

Escrita em `~/.ssh`. Precisa do `ssh-keygen` do OpenSSH Client.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): nome inválido ou já usado, ou frase-senha pedida sem terminal ou com `--json`.
- `CREDENTIALS` (4): o OpenSSH não terminou de gerar a chave.
- `NOT_FOUND` (6): o `ssh-keygen` não foi encontrado.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Não envia a chave a nenhum servidor; use `{{bin}} ssh copy-id dev@vps`.

#### Exemplos

```powershell
{{bin}} ssh key create --name trabalho   # pede a frase-senha
```

```powershell
{{bin}} ssh key create --name ci --no-passphrase   # sem frase-senha, para automação
```

```powershell
{{bin}} ssh key create --name deploy --no-passphrase --json   # caminho e impressão em JSON
```

```powershell
{{bin}} ssh key create --name=github   # forma `--key=value`
```

```powershell
{{bin}} ssh key create --name vps_2 --no-passphrase   # nome com sublinhado
```

### `{{bin}} ssh copy-id`

Envia a chave pública a um servidor Unix já conhecido e testa uma sessão nova só por chave.

#### Sintaxe

```powershell
{{bin}} ssh copy-id <target...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | `usuário@host` | – | sim | R, M, W, O, L, S | Conta e endereço do servidor SSH, sem espaço e sem começar por `-`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | arquivo `.pub` | a primeira de `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | não | R, M, W, O, L, S | Chave pública a enviar e testar. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | `22` | não | R, M, W, O, L, S | Porta do servidor SSH. |

#### Saída

`Key-based access verified on <alvo>.` ou a orientação da falha. Em `--json`, `data` traz `target`, `port`, `publicKey`, `fingerprint`, `paired` e `verified`.

#### Efeitos persistentes

No servidor, acrescenta a chave a `~/.ssh/authorized_keys` uma vez, sem o comentário local, com `umask 077` e trava por `flock`. Nada muda na máquina local.

#### Permissões

A chave do host precisa estar em `known_hosts` (`StrictHostKeyChecking=yes`). Num terminal, o `ssh` pede a senha da conta remota; sem terminal ou com `--json`, só entra com uma chave já aceita.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): alvo inválido, porta fora de 1 a 65535, ou `--key` que não aponta para um `.pub` existente.
- `NOT_FOUND` (6): o cliente OpenSSH não foi encontrado.
- `PARTIAL` (10): o envio falhou, ou a sessão nova não foi aceita com a chave escolhida.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

O servidor precisa de um shell POSIX com `flock` e `awk`. O teste só passa quando o servidor aceitou a chave escolhida, lida na saída detalhada do `ssh`. A troca só se confirma contra um servidor real.

#### Exemplos

```powershell
{{bin}} ssh copy-id dev@vps   # chave padrão, porta 22
```

```powershell
{{bin}} ssh copy-id dev@vps --key ~/.ssh/trabalho.pub --port 2222   # chave e porta escolhidas
```

```powershell
{{bin}} ssh copy-id deploy@203.0.113.10 --json   # resultado em JSON
```

```powershell
{{bin}} ssh copy-id ana@servidor.tailnet.ts.net   # servidor pela Tailscale
```

```powershell
{{bin}} ssh copy-id dev@vps --port=2200   # forma `--key=value`
```

### `{{bin}} ssh test`

Testa uma conexão por chave sem pedir senha.

#### Sintaxe

```powershell
{{bin}} ssh test <target...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | `usuário@host` | – | sim | M, W | Conta e endereço do servidor SSH, sem espaço e sem começar por `-`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | arquivo `.pub` | identidades do `ssh` | não | M, W | Chave a testar. Com ela, o teste confere que o servidor aceitou essa chave. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | `22` | não | M, W | Porta do servidor SSH. |

#### Saída

`Key-based access verified on <alvo>.` ou a orientação da falha. Em `--json`, `data` traz `target`, `port`, `publicKey`, `fingerprint`, `paired: false` e `verified`.

#### Efeitos persistentes

Nenhum. Roda `true` no servidor com `BatchMode=yes`.

#### Permissões

A chave do host precisa estar em `known_hosts`.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): alvo inválido, porta fora de 1 a 65535, ou `--key` que não aponta para um `.pub` existente.
- `NOT_FOUND` (6): o cliente OpenSSH não foi encontrado.
- `PARTIAL` (10): a sessão por chave falhou.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

Sem `--key`, vale qualquer identidade que o `ssh` ofereça.

#### Exemplos

```powershell
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub   # testa a chave escolhida
```

```powershell
{{bin}} ssh test dev@vps   # qualquer identidade do ssh
```

```powershell
{{bin}} ssh test dev@vps --port 2222 --json   # porta própria, em JSON
```

```powershell
{{bin}} ssh test deploy@203.0.113.10 --key ~/.ssh/ci.pub   # chave de automação
```

```powershell
{{bin}} ssh test ana@servidor.tailnet.ts.net --no-color   # texto sem ANSI
```

### `{{bin}} about`

Mostra versão, executável, runtime, plataforma e créditos.

#### Sintaxe

```powershell
{{bin}} about [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, título, descrição e as tabelas `Binary`, `Project` e `Credits`. Em `--json`, `data` traz `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

`system` é um resumo de uma linha; os detalhes estão em `{{bin}} system`. `executable` mostra o caminho do `setupvibe.exe` em uso.

#### Exemplos

```powershell
{{bin}} about   # versão e créditos
```

```powershell
{{bin}} about --json   # identidade completa em JSON
```

```powershell
({{bin}} about --json | ConvertFrom-Json).data.executable   # caminho do executável
```

```powershell
({{bin}} about --json | ConvertFrom-Json).data.version   # versão para comparar com a release
```

```powershell
{{bin}} about --no-color   # texto sem ANSI
```

### `{{bin}} config`

Agrupa a leitura e a gravação das preferências em `settings.json` e o arquivo de respostas.

#### Sintaxe

```powershell
{{bin}} config <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Sem subcommand, a ajuda do grupo.

#### Efeitos persistentes

Os do subcommand.

#### Permissões

Escrita na pasta de dados do usuário.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand; imprime a ajuda.
- `CONFIG` (3): valor fora do tipo ou da lista aceita, chave fora do schema, ou `settings.json` ilegível.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

As chaves e os valores estão em [configuration.md](configuration.md).

#### Exemplos

```powershell
{{bin}} config --help   # ajuda do grupo
```

```powershell
{{bin}} config list   # preferências gravadas
```

```powershell
{{bin}} config get tui.language   # lê uma chave
```

```powershell
{{bin}} config set tui.initialTab wsl   # abre a TUI no WSL
```

```powershell
{{bin}} config path   # caminhos dos arquivos
```

### `{{bin}} config list`

Lista as preferências de `settings.json` com o valor efetivo de cada chave do schema.

Alias do command: `ls`.

#### Sintaxe

```powershell
{{bin}} config list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, chave e valor. Em `--json`, `data.file` e `data.settings`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura da pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): `settings.json` ilegível.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Mostra o padrão das chaves que você não gravou.

#### Exemplos

```powershell
{{bin}} config list   # chaves e valores
```

```powershell
{{bin}} config ls   # mesmo command pelo alias
```

```powershell
{{bin}} config list --json   # preferências em JSON
```

```powershell
({{bin}} config list --json | ConvertFrom-Json).data.settings   # objeto no PowerShell
```

```powershell
{{bin}} config list --no-color   # texto sem ANSI
```

### `{{bin}} config get`

Lê o valor efetivo de uma chave.

#### Sintaxe

```powershell
{{bin}} config get <key...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | chave do schema | – | sim | R, M, W, WS, O, L, S | Chave com ponto, como `tui.language`. Lista em `{{bin}} config schema`. |

##### Opções

Nenhuma.

#### Saída

Em texto, o valor. Em `--json`, `data.key` e `data.value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura da pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): a chave não existe no schema nem em `settings.json`.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Sem valor gravado, devolve o padrão do schema.

#### Exemplos

```powershell
{{bin}} config get tui.language   # idioma da TUI
```

```powershell
{{bin}} config get tui.initialTab   # módulo inicial
```

```powershell
{{bin}} config get output.format --json   # formato padrão em JSON
```

```powershell
{{bin}} config get tui.theme   # tema da TUI
```

```powershell
{{bin}} config get telemetry.enabled   # estado da telemetria
```

### `{{bin}} config set`

Grava uma preferência em `settings.json`, convertida para o tipo do schema.

#### Sintaxe

```powershell
{{bin}} config set <key...> <value...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | chave do schema | – | sim | R, M, W, WS, O, L, S | Chave com ponto, como `tui.language`. Lista em `{{bin}} config schema`. |
| `value` | – | texto, `true`/`false` ou valor da lista | – | sim | R, M, W, WS, O, L, S | Valor novo, conferido pelo tipo da chave. |

##### Opções

Nenhuma.

#### Saída

Em texto, a confirmação e um aviso quando a chave está fora do schema. Em `--json`, `data` traz `key`, `value`, `file` e `unknownKey`.

#### Efeitos persistentes

Cria ou atualiza `settings.json`.

#### Permissões

Escrita na pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): valor fora do tipo ou da lista aceita.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

`tui.initialTab` aceita `qemu`, que não existe na TUI do Windows. `shell.agentAliases` só tem efeito nas edições Unix.

#### Exemplos

```powershell
{{bin}} config set tui.language en   # TUI em inglês
```

```powershell
{{bin}} config set tui.initialTab wsl   # TUI abre no WSL
```

```powershell
{{bin}} config set output.format json   # JSON como padrão
```

```powershell
{{bin}} config set tui.theme day --json   # tema claro, em JSON
```

```powershell
{{bin}} config set tui.mouse false   # desliga o mouse
```

### `{{bin}} config unset`

Remove uma chave de `settings.json`; o padrão volta a valer.

Alias do command: `rm`.

#### Sintaxe

```powershell
{{bin}} config unset <key...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | chave do schema | – | sim | R, M, W, WS, O, L, S | Chave com ponto, como `tui.language`. Lista em `{{bin}} config schema`. |

##### Opções

Nenhuma.

#### Saída

Em texto, a confirmação. Em `--json`, `data.key` e `data.removed`.

#### Efeitos persistentes

Atualiza `settings.json` quando a chave existe.

#### Permissões

Escrita na pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): `settings.json` ilegível.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Uma chave ausente devolve `removed: false` com exit code 0.

#### Exemplos

```powershell
{{bin}} config unset tui.language   # volta ao pt-BR
```

```powershell
{{bin}} config rm tui.initialTab   # pelo alias
```

```powershell
{{bin}} config unset output.format --json   # resultado em JSON
```

```powershell
{{bin}} config unset tui.theme   # volta ao tema night
```

```powershell
{{bin}} config unset tui.mouse   # volta a ligar o mouse
```

### `{{bin}} config path`

Mostra a pasta de dados e os caminhos de `settings.json`, `credentials.json` e `master.key`.

#### Sintaxe

```powershell
{{bin}} config path [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, uma linha por caminho. Em `--json`, `data.dir`, `data.settings`, `data.credentials` e `data.masterKey`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

`SETUPVIBE_HOME` muda a pasta de dados, que por padrão é `%USERPROFILE%\.setupvibe`.

#### Exemplos

```powershell
{{bin}} config path   # caminhos em texto
```

```powershell
{{bin}} config path --json   # caminhos em JSON
```

```powershell
({{bin}} config path --json | ConvertFrom-Json).data.dir   # só a pasta de dados
```

```powershell
{{bin}} config path --no-color   # texto sem ANSI
```

```powershell
{{bin}} config path --help   # ajuda do command
```

### `{{bin}} config schema`

Lista as chaves aceitas com tipo, padrão e valores.

#### Sintaxe

```powershell
{{bin}} config schema [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, uma tabela com chave, descrição, tipo e padrão. Em `--json`, `data.keys` com `key`, `type`, `default`, `description` e `values` nos enums.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

O schema é o mesmo nas sete edições.

#### Exemplos

```powershell
{{bin}} config schema   # tabela das chaves
```

```powershell
{{bin}} config schema --json   # schema em JSON
```

```powershell
({{bin}} config schema --json | ConvertFrom-Json).data.keys.key   # só os nomes
```

```powershell
{{bin}} config schema --no-color   # tabela sem ANSI
```

```powershell
{{bin}} config schema --help   # ajuda do command
```

### `{{bin}} config export`

Grava a seleção e a identidade do Git como arquivo de respostas para `config import` e `auto --config`.

#### Sintaxe

```powershell
{{bin}} config export [file...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho de arquivo, opcional | stdout | não | R, M, W, O, L, S | Destino do arquivo de respostas. |

##### Opções

Nenhuma.

#### Saída

Sem arquivo, o JSON das respostas. Com arquivo, a confirmação com a quantidade de itens. Em `--json`, `data` traz `schemaVersion`, `edition`, `user`, `git`, `profile`, `only` e `timezone` quando existem.

#### Efeitos persistentes

Cria o arquivo indicado.

#### Permissões

Escrita no destino.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.

#### Limites

O arquivo não leva segredos. `only` traz os IDs de `selection.json` naquele momento e nunca inclui `revios` nem outros itens opt-in.

#### Exemplos

```powershell
{{bin}} config export   # imprime as respostas
```

```powershell
{{bin}} config export setupvibe.json   # grava para outra máquina
```

```powershell
{{bin}} config export --json   # respostas no envelope
```

```powershell
{{bin}} config export --no-color   # texto sem ANSI
```

```powershell
{{bin}} config export $env:USERPROFILE\setupvibe.json   # grava na pasta do usuário
```

### `{{bin}} config import`

Instala os itens e a identidade do Git de um arquivo exportado em outra máquina.

#### Sintaxe

```powershell
{{bin}} config import <file...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho de arquivo | – | sim | R, M, W, O, L, S | Arquivo de `config export`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem instalar. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S | Herdada da Server; não tem efeito no Windows. |

#### Saída

Em texto, cada etapa e, na execução, o caminho do log. Em `--json`, `dryRun`, `items` e `skipped` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Instala os itens de `only` pelo plano de instalação comum, grava `user.name` e `user.email` no Git global e atualiza `selection.json`.

#### Permissões

Exige o `init` concluído.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): JSON inválido, arquivo com segredo ou arquivo que inclui `revios`.
- `CONFIG` (3): o `init` não foi concluído.
- `PARTIAL` (10): parte das etapas falhou.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `SUDO_PASSWORD` (13): uma etapa pede `sudo` sem terminal; não se aplica a um host Windows.

#### Limites

No Windows, o `config import` não passa pelo reparo do kit nativo. Para reproduzir a seleção com WinGet, Chocolatey e npm, prefira `{{bin}} auto --config <arquivo>`.

#### Exemplos

```powershell
{{bin}} config import setupvibe.json --dry-run   # plano sem instalar
```

```powershell
{{bin}} config import setupvibe.json   # instala e grava a identidade
```

```powershell
{{bin}} config import setupvibe.json --json   # resultado em JSON
```

```powershell
{{bin}} auto --config setupvibe.json --dry-run   # caminho recomendado no Windows
```

```powershell
{{bin}} config import $env:USERPROFILE\setupvibe.json --dry-run --json   # plano em JSON
```

### `{{bin}} credentials`

Agrupa o cofre cifrado em `credentials.json` (AES-256-GCM).

Alias do command: `cred`.

#### Sintaxe

```powershell
{{bin}} credentials <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Sem subcommand, a ajuda do grupo.

#### Efeitos persistentes

Os do subcommand.

#### Permissões

Escrita na pasta de dados do usuário.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): sem subcommand; imprime a ajuda.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Nenhum command ou tool do MCP imprime um valor sem `--reveal`.

#### Exemplos

```powershell
{{bin}} credentials --help   # ajuda do grupo
```

```powershell
{{bin}} cred status   # estado do cofre pelo alias
```

```powershell
{{bin}} credentials list   # nomes gravados
```

```powershell
{{bin}} credentials set github.token   # pede o valor sem eco
```

```powershell
{{bin}} credentials rotate-key   # troca a chave mestra
```

### `{{bin}} credentials set`

Grava ou substitui uma credencial. O valor é lido sem eco ou pelo stdin.

#### Sintaxe

```powershell
{{bin}} credentials set <name...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | nome com letras, dígitos, `.`, `_` ou `-` | – | sim | R, M, W, WS, O, L, S | Nome da credencial no cofre. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lê a primeira linha do stdin em vez do terminal. |

#### Saída

Em texto, a confirmação com o caminho do cofre. Em `--json`, `data.name`, `data.file` e `data.saved`.

#### Efeitos persistentes

Cria ou atualiza `credentials.json`. Na primeira gravação sem `SETUPVIBE_MASTER_KEY`, cria `master.key`.

#### Permissões

Terminal para digitar sem eco; sem terminal, use `--stdin`.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): nome inválido ou valor vazio.
- `CONFIG` (3): falha ao preparar a pasta do cofre.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Não aceita o valor por argumento. Uma credencial por execução.

#### Exemplos

```powershell
{{bin}} credentials set github.token   # pede o valor sem eco
```

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin   # valor de uma variável
```

```powershell
Get-Content token.txt -TotalCount 1 | {{bin}} credentials set api.token --stdin   # primeira linha de um arquivo
```

```powershell
{{bin}} credentials set openai.api_key --json   # confirmação em JSON
```

```powershell
{{bin}} cred set tailscale.authkey   # pelo alias do grupo
```

### `{{bin}} credentials get`

Mostra uma credencial mascarada ou, com `--reveal`, o valor.

#### Sintaxe

```powershell
{{bin}} credentials get <name...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | nome com letras, dígitos, `.`, `_` ou `-` | – | sim | R, M, W, WS, O, L, S | Nome da credencial no cofre. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o valor completo. |

#### Saída

Sem `--reveal`, `data.name`, `data.masked` e `data.length`. Com `--reveal`, `data.name` e `data.value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma, mas com `--reveal` o valor aparece no terminal.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): nome inválido.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Num agente, `--reveal` grava o segredo no log da sessão.

#### Exemplos

```powershell
{{bin}} credentials get github.token   # valor mascarado
```

```powershell
{{bin}} credentials get github.token --reveal   # valor completo
```

```powershell
{{bin}} credentials get github.token --json   # máscara e tamanho em JSON
```

```powershell
$token = ({{bin}} credentials get github.token --reveal --json | ConvertFrom-Json).data.value   # valor numa variável
```

```powershell
{{bin}} cred get openai.api_key   # pelo alias do grupo
```

### `{{bin}} credentials list`

Lista os nomes gravados no cofre, sem valores.

Alias do command: `ls`.

#### Sintaxe

```powershell
{{bin}} credentials list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, um nome por linha. Em `--json`, `data.names`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura da pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Sem cofre, devolve lista vazia.

#### Exemplos

```powershell
{{bin}} credentials list   # nomes em texto
```

```powershell
{{bin}} credentials ls   # pelo alias
```

```powershell
{{bin}} credentials list --json   # nomes em JSON
```

```powershell
{{bin}} cred ls --json   # aliases do grupo e do command
```

```powershell
{{bin}} credentials list --no-color   # texto sem ANSI
```

### `{{bin}} credentials remove`

Remove uma credencial do cofre.

Alias do command: `rm`.

#### Sintaxe

```powershell
{{bin}} credentials remove <name...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | nome com letras, dígitos, `.`, `_` ou `-` | – | sim | R, M, W, WS, O, L, S | Nome da credencial no cofre. |

##### Opções

Nenhuma.

#### Saída

Em texto, a confirmação. Em `--json`, `data.name` e `data.removed`.

#### Efeitos persistentes

Regrava `credentials.json` sem a credencial.

#### Permissões

Escrita na pasta de dados.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): nome inválido.
- `CONFIG` (3): falha ao preparar a pasta do cofre.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Não há como recuperar o valor removido.

#### Exemplos

```powershell
{{bin}} credentials remove github.token   # remove uma credencial
```

```powershell
{{bin}} credentials rm github.token   # pelo alias
```

```powershell
{{bin}} credentials remove openai.api_key --json   # resultado em JSON
```

```powershell
{{bin}} cred rm api.token   # aliases do grupo e do command
```

```powershell
{{bin}} credentials remove tailscale.authkey --no-color   # texto sem ANSI
```

### `{{bin}} credentials status`

Mostra o arquivo do cofre, a cifra, a origem da chave mestra e a quantidade de credenciais.

#### Sintaxe

```powershell
{{bin}} credentials status [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, `File`, `Cipher`, `Master key` e `Credentials`. Em `--json`, os mesmos campos em `data`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Não lê nenhum valor.

#### Exemplos

```powershell
{{bin}} credentials status   # estado do cofre
```

```powershell
{{bin}} credentials status --json   # estado em JSON
```

```powershell
{{bin}} cred status   # pelo alias do grupo
```

```powershell
{{bin}} credentials status --no-color   # texto sem ANSI
```

```powershell
{{bin}} credentials status --help   # ajuda do command
```

### `{{bin}} credentials clear`

Apaga `credentials.json` inteiro e mantém `master.key`.

#### Sintaxe

```powershell
{{bin}} credentials clear [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R, M, W, WS, O, L, S | Não pede confirmação. |

#### Saída

Em texto, a confirmação. Em `--json`, `data.file` e `data.deleted`.

#### Efeitos persistentes

Apaga o cofre cifrado.

#### Permissões

Num terminal, pede confirmação. Sem terminal e sem `--yes`, considera a resposta negativa.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CREDENTIALS` (4): cofre ilegível, credencial ausente ou chave mestra inválida.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): resposta negativa, ou sem `--yes` fora de um terminal.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Os valores apagados não voltam.

#### Exemplos

```powershell
{{bin}} credentials clear   # pergunta antes
```

```powershell
{{bin}} credentials clear --yes   # apaga sem perguntar
```

```powershell
{{bin}} credentials clear -y --json   # resultado em JSON
```

```powershell
{{bin}} cred clear --yes   # pelo alias do grupo
```

```powershell
{{bin}} credentials clear --yes --no-color   # texto sem ANSI
```

### `{{bin}} credentials rotate-key`

Troca a chave mestra e recifra o cofre.

#### Sintaxe

```powershell
{{bin}} credentials rotate-key [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | não | R, M, W, WS, O, L, S | Usa `SETUPVIBE_MASTER_KEY` como chave nova; a atual vem de `master.key`. |

#### Saída

Em texto, a confirmação. Em `--json`, `data.rotated` e `data.source` (`env` ou `file`).

#### Efeitos persistentes

Substitui `master.key` e recifra `credentials.json`.

#### Permissões

Escrita no cofre.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CREDENTIALS` (4): cofre inexistente, ou variável ausente ou fora de 64 caracteres hexadecimais.
- `NOT_FOUND` (6): um arquivo da pasta de dados sumiu durante o acesso.
- `PERMISSION` (7): falha de leitura ou escrita na pasta de dados.
- `INTERRUPTED` (130): Ctrl+C ou resposta negativa.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Numa falha, o cofre original fica. Sem `--from-env`, a chave nova é aleatória.

#### Exemplos

```powershell
{{bin}} credentials rotate-key   # chave nova aleatória
```

```powershell
$env:SETUPVIBE_MASTER_KEY = $novaChave; {{bin}} credentials rotate-key --from-env   # chave vinda da variável
```

```powershell
{{bin}} credentials rotate-key --json   # resultado em JSON
```

```powershell
{{bin}} cred rotate-key   # pelo alias do grupo
```

```powershell
{{bin}} credentials rotate-key --from-env --json   # variável, em JSON
```

### `{{bin}} mcp`

Inicia o servidor MCP por stdio ou, com `--list`, mostra tools, resources e prompts.

#### Sintaxe

```powershell
{{bin}} mcp <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista o catálogo e sai. |
| `--http` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só com `--list`: inclui as tools que o MCP por HTTP do serviço acrescenta (estatísticas e, com `(requires docker)`, Docker). |

Sem subcommand, o grupo imprime a ajuda e sai com `USAGE` (2).

#### Saída

Com `--list`, `Tools`, `Resources` e `Prompts`; em `--json`, `data` traz `name`, `version`, `tools`, `resources` e `prompts`. Sem `--list`, o processo fala JSON-RPC em stdin e stdout até o cliente fechar.

#### Efeitos persistentes

Nenhum. As tools têm os efeitos dos commands que chamam.

#### Permissões

As mesmas do binário. A checagem do host vale para cada tool, não para iniciar o servidor.

#### Recusas e exit codes

- `--http` sem `--list`: `USAGE` (2); o MCP por HTTP roda dentro do serviço (`service mcp-url --rotate`).
- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `MCP` (9): falha ao iniciar ou perda do transporte.

#### Limites

Nada além de JSON-RPC vai para stdout. As tools estão em [mcp.md](mcp.md). Funciona em qualquer sistema, fora da checagem de início.

#### Exemplos

```bash
{{bin}} mcp --list --http   # catálogo do MCP por HTTP do serviço
```

```powershell
{{bin}} mcp   # servidor stdio para um cliente MCP
```

```powershell
{{bin}} mcp --list   # catálogo em texto
```

```powershell
{{bin}} mcp --list --json   # catálogo em JSON
```

```powershell
({{bin}} mcp --list --json | ConvertFrom-Json).data.tools.name   # nomes das tools
```

```powershell
{{bin}} mcp install --dry-run   # prévia do registro nos agentes
```

### `{{bin}} mcp install`

Registra o servidor MCP no Claude Code, no Codex e no OpenCode encontrados.

#### Sintaxe

```powershell
{{bin}} mcp install [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra os passos sem configurar. |

#### Saída

Em texto, cada agente configurado, os pulados e o log. Em `--json`, `dryRun`, `skipped` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

No Claude Code, `claude mcp add --scope user`. No Codex, `codex mcp add`. No OpenCode, o bloco `mcp.setupvibe` em `~/.config/opencode/opencode.json`, com backup antes da primeira alteração.

O comando registrado é este executável seguido da edição ativa e de `mcp`, como `setupvibe windows mcp`; assim o agente usa esta edição mesmo sem edição salva.

#### Permissões

Escrita nos arquivos dos agentes. Não exige terminal.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `PARTIAL` (10): parte dos agentes falhou.
- `UNSUPPORTED_SYSTEM` (11): a checagem de início recusa com 11 fora de um Windows cliente x64 com build 22621 ou mais nova.

#### Limites

Agente ausente é pulado. Não instala os agentes.

#### Exemplos

```powershell
{{bin}} mcp install --dry-run   # prévia
```

```powershell
{{bin}} mcp install   # registra nos agentes encontrados
```

```powershell
{{bin}} mcp install --json   # resultado em JSON
```

```powershell
{{bin}} mcp install --dry-run --json   # plano em JSON
```

```powershell
{{bin}} mcp install --no-color   # texto sem ANSI
```

### `{{bin}} docs`

Imprime a documentação embutida da edição, inteira ou por tópico.

#### Sintaxe

```powershell
{{bin}} docs [topic...] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | todos | não | R, M, W, WS, O, L, S | Tópico a imprimir. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG`, depois `tui.language` | não | R, M, W, WS, O, L, S | Idioma do texto. |

#### Saída

Em texto, o Markdown. Em `--json`, `data.topic` e `data.markdown`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): tópico ou idioma fora da lista.

#### Limites

O texto embutido corresponde à versão do binário. Funciona em qualquer sistema, fora da checagem de início.

#### Exemplos

```powershell
{{bin}} docs   # manual inteiro
```

```powershell
{{bin}} docs cli   # referência do CLI
```

```powershell
{{bin}} docs troubleshooting --lang en   # diagnóstico em inglês
```

```powershell
{{bin}} docs exit-codes --json   # tabela em JSON
```

```powershell
{{bin}} docs migration --lang pt-BR   # guia de migração em pt-BR
```

### `{{bin}} doctor`

Diagnostica o kit nativo do Windows e, com `--fix`, repara o que falta. Com `--repair-windows`, roda o DISM e o `sfc`.

#### Sintaxe

```powershell
{{bin}} doctor [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Só inspeciona; com `--repair-windows`, mostra o plano do DISM e do `sfc`. |
| `--non-interactive` | – | flag | `false` | não | M, W | Roda o reparo sem diálogos. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Autoriza as operações de administrador no `--fix`. O `--repair-windows` não confere esta option. |
| `--fix` | – | flag | `false` | não | R, M, W, O, L, S | Repara as unidades pendentes, como o `init`. |
| `--repair-windows` | – | flag | `false` | não | R, W, O, L, S | Roda `DISM /Online /Cleanup-Image /RestoreHealth` e depois `sfc /scannow`, cada um com limite de duas horas. |

#### Saída

Sem `--repair-windows`, o plano do kit descrito em Saída em texto e em JSON, com `action: "doctor"`. Com `--repair-windows`, os passos do DISM e do `sfc` e o resultado de cada um.

#### Efeitos persistentes

Em toda execução, recheca os itens marcados como `fail` e grava `ok` em `selection.json` quando o item volta a passar. Sem `--fix`, nada além disso. Com `--fix`, os do `init` sem o registro `init`: toma a trava, repara e grava `selection.json` e `nativeHost`. Com `--repair-windows`, o DISM e o `sfc` reparam a imagem do Windows.

#### Permissões

`--fix` segue as permissões do `init`. `--repair-windows` precisa de um PowerShell elevado.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): argumento, option ou subcommand inválido.
- `CONFIG` (3): declarado pelo command comum; nesta edição, um estado ilegível na pasta de dados.
- `NETWORK_OR_API` (5): declarado para falha de rede; no `--fix`, uma falha de download vira achado pendente e sai com 10.
- `NOT_FOUND` (6): o PowerShell não foi encontrado.
- `PARTIAL` (10): há unidades pendentes, ou um passo do DISM ou do `sfc` falhou.
- `UNSUPPORTED_SYSTEM` (11): o host não é um Windows cliente x64 com build 22621 ou mais nova, ou é o Windows Server; a checagem de início recusa antes de ler as options.
- `SUDO_PASSWORD` (13): no `--fix`, uma unidade precisa de administrador e faltou `--allow-elevation`.
- `REBOOT_PENDING` (20): no `--fix`, a capability `OpenSSH.Client` pediu reinício.
- `LOCKED` (30): outra execução segura `~/.setupvibe/run.lock`.

#### Limites

O `doctor` simples sai com 10 enquanto houver unidade pendente, inclusive a sessão da Tailscale. O DISM, o `sfc`, o UAC e o reinício pedido pelo OpenSSH só se confirmam num Windows 11 real.

#### Exemplos

```powershell
{{bin}} doctor   # diagnóstico sem reparo
```

```powershell
{{bin}} doctor --fix --allow-elevation   # repara o que falta
```

```powershell
{{bin}} doctor --json   # achados em JSON
```

```powershell
{{bin}} doctor --repair-windows --dry-run   # plano do DISM e do sfc
```

```powershell
{{bin}} doctor --repair-windows   # repara a imagem do Windows
```

### `{{bin}} completion`

Imprime o script de autocompletar para bash, zsh, fish ou PowerShell.

#### Sintaxe

```powershell
{{bin}} completion <shell...> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | sim | R, M, W, WS, O, L, S | Shell de destino. |

##### Opções

Nenhuma.

#### Saída

O script em stdout. Em `--json`, `data.shell` e `data.script`.

#### Efeitos persistentes

Nenhum. Para carregar sempre, acrescente a linha ao seu `$PROFILE`.

#### Permissões

Nenhuma.

#### Recusas e exit codes

- `SUCCESS` (0): a operação terminou.
- `GENERIC_ERROR` (1): falha sem classificação; leia a mensagem e rode `{{bin}} report`.
- `USAGE` (2): shell fora da lista.

#### Limites

O SetupVibe não grava o perfil do PowerShell. Funciona em qualquer sistema, fora da checagem de início.

#### Exemplos

```powershell
{{bin}} completion powershell   # script para o PowerShell
```

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # carrega na sessão atual
```

```powershell
{{bin}} completion bash   # script para o bash do Git Bash
```

```powershell
{{bin}} completion zsh   # script para o zsh
```

```powershell
{{bin}} completion fish --json   # script dentro do envelope
```
