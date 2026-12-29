# CLI

Este manual cobre o CLI da edição WSL: as convenções, as options globais, o formato de saída e cada command com argumentos, options, efeitos, permissões, recusas e exemplos. A edição roda no host Windows e administra o WSL 2 e as distros do usuário. As ferramentas do Linux ficam com a edição Remote, dentro da distro.

## Convenções

- `setupvibe wsl <command> [subcommand] [arguments] [options]`. Nos títulos e exemplos, `{{bin}}` vale `setupvibe wsl`.
- No Windows, sem prefixo e sem edição salva, o binário usa a edição `windows`. Para usar a WSL sem o prefixo, rode `setupvibe edition set wsl`; o binário avisa em stderr quando usa a edição salva.
- Options aceitam `--chave valor` e `--chave=valor`. Não há agrupamento de flags curtas (`-abc`). `--` encerra a leitura de options.
- Options globais valem em qualquer posição, antes ou depois do command.
- Sem argumentos, num terminal interativo, o binário abre a TUI. Sem TTY, imprime a ajuda e sai com 2.
- Fora de um Windows cliente x64, ou num Windows Server, os commands da edição saem com `UNSUPPORTED_SYSTEM` (11). `edition`, `docs`, `completion`, `mcp` (sem `install`), `--help`, `--version`, `--skill` e `--opencli` funcionam em qualquer sistema.
- `auto`, `install`, `update`, `remove`, `skill`, `shell` e `user` não existem nesta edição. No Windows, o binário recusa esses nomes com `USAGE` (2) e indica `setupvibe remote <command>` dentro da distro.
- Os commands que mudam o host aceitam `--dry-run` quando têm prévia: `init`, `distro install`, `distro provision`, `distro import`, `distro remove` e `mcp install`. O plano mostra cada passo e o argv sem executar nada.
- Toda saída para um consumidor vai para stdout. Avisos, progresso e erros em modo texto vão para stderr.
- Os exemplos usam PowerShell, o shell do host Windows.

## Options globais

| Option | Efeito |
| --- | --- |
| `-h`, `--help` | Ajuda do command atual. Exit code 0. |
| `-V`, `--version` | Imprime `setupvibe <versão>`. Exit code 0. |
| `--json` | Saída em JSON com envelope estável. Erros também saem em JSON, em stdout. |
| `--skill [topic]` | Documentação embutida, inteira ou por tópico. |
| `--opencli` | Descrição OpenCLI da árvore de commands em JSON. |
| `--no-color` | Desliga as cores ANSI. `NO_COLOR=1` tem o mesmo efeito. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

O command `docs` aceita os mesmos tópicos de `--skill` e tem `--lang` para escolher o idioma.

## Saída em texto e em JSON

O texto é o padrão quando `output.format` em `settings.json` é `text`. Com `--json`, ou com `output.format = json`, a saída segue este envelope:

```json
{ "ok": true, "command": "setupvibe wsl distro status", "data": { "name": "Debian", "state": "running" } }
```

Em erro:

```json
{ "ok": false, "command": "setupvibe wsl distro status", "error": { "code": 6, "name": "NOT_FOUND", "message": "WSL distribution not found.", "details": { "name": "Ubuntu" } } }
```

O exit code do processo é sempre o mesmo de `error.code`. Os commands de WSL (`doctor`, `init`, `distro`, `list` e `check`) imprimem em texto o mesmo objeto do `data`, em JSON com recuo; com `--dry-run`, imprimem o plano em passos numerados. A tabela completa dos códigos está em [exit-codes.md](exit-codes.md).

## Como ler as seções de command

Cada command segue a mesma ordem: finalidade, sintaxe, tabela de argumentos e options, saída em texto e o `data` do envelope `--json`, efeitos persistentes, permissões, recusas com exit codes, limites e cinco exemplos. Nas tabelas, `–` marca célula sem valor e `flag` marca option sem valor. A coluna Edições usa as letras R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux) e S (Server) das edições que têm o parâmetro naquele command.

Os grupos (`edition`, `config`, `credentials`, `mcp` e `distro`) imprimem a ajuda e saem com 2 quando chamados sem subcommand, salvo `edition` e `mcp`, que têm ação própria.

## Commands

### `setupvibe edition`

Mostra a edição salva para o usuário atual do Windows.

#### Sintaxe

```text
setupvibe edition
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: `Saved edition: <edição>` ou o aviso de que nenhuma edição foi salva. `data.edition` traz a edição ou `null`. Um `edition.json` com um valor fora das sete edições, como o `desktop` de uma versão anterior do SetupVibe 2, conta como nenhuma edição salva.

#### Efeitos persistentes

Nenhum. Lê `~/.setupvibe/edition.json` (no Windows, `%USERPROFILE%\.setupvibe\edition.json`).

#### Permissões

Leitura da pasta de dados do usuário. Roda em qualquer sistema, sem exigir o Windows.

#### Recusas e exit codes

`edition.json` ilegível ou inválido: `CONFIG` (3). Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

No Windows, sem edição salva, os commands sem prefixo usam a edição `windows`, não a `wsl`. Para administrar distros sem digitar o prefixo, salve a edição com `setupvibe edition set wsl`.

#### Exemplos

```powershell
setupvibe edition   # edição salva para este usuário
```

```powershell
setupvibe edition --json   # edição em `data.edition`, ou `null`
```

```powershell
setupvibe edition --help   # ajuda do command e do subcommand `set`
```

```powershell
setupvibe edition --no-color   # texto sem cores ANSI
```

```powershell
setupvibe edition --json | ConvertFrom-Json   # objeto do PowerShell com o envelope
```

### `setupvibe edition set`

Mostra a mudança e grava a edição padrão do usuário. Com `wsl`, `setupvibe distro list` passa a valer como `setupvibe wsl distro list`.

#### Sintaxe

```text
setupvibe edition set <edition> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição usada pela TUI e pelos commands que omitem a edição. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o que mudaria sem gravar nada. |

Com `--dry-run`, o comando aplica as mesmas recusas, responde `data.dryRun: true` e não grava o arquivo.

#### Saída

A mudança prevista sai em stderr (`Default edition: <antes> → <depois>`). `data.previous` e `data.edition` trazem a escolha anterior e a nova.

#### Efeitos persistentes

Grava `~/.setupvibe/edition.json`.

#### Permissões

Conta do usuário atual. No Windows, um PowerShell elevado não conta como root e a gravação segue.

#### Recusas e exit codes

Edição fora da lista: `USAGE` (2). Edição que não roda neste sistema, como `wsl` fora de um Windows cliente x64 ou `omarchy` no Windows: `UNSUPPORTED_SYSTEM` (11). Em Linux e macOS, como root e com edição diferente de `server`: `ROOT` (12); no Windows essa recusa não acontece. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Itens instalados e distros registradas continuam como estão. A edição salva vale para o usuário, não para a máquina.

#### Exemplos

```powershell
setupvibe edition set wsl   # commands sem prefixo passam a usar a edição WSL
```

```powershell
setupvibe edition set windows   # volta à edição nativa do Windows
```

```powershell
setupvibe edition set wsl --json   # `previous` e `edition` em JSON
```

```powershell
setupvibe edition set remote   # no Windows, recusa com 11: a Remote roda dentro da distro
```

```powershell
setupvibe edition set wsl --no-color   # aviso da mudança sem cores
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo: Logs, Tailscale, Sistema, Sobre e WSL.

#### Sintaxe

```text
{{bin}} tui [--tab <tab>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` | `tui.initialTab`, ou `overview` | não | R, M, W, WS, O, L, S | Módulo aberto ao iniciar. `wsl` abre o módulo das distros; `overview` é o Início. |

#### Saída

Texto: a interface. Ao fechar, nada é impresso. Com `--json`, o envelope final traz `data = { "closed": true }`.

#### Efeitos persistentes

A TUI grava `settings.json` quando você troca idioma, tema, mouse ou ícones. As ações do módulo WSL rodam os mesmos commands do CLI e têm os efeitos descritos em cada um.

#### Permissões

Exige stdin e stdout num terminal interativo, como o Windows Terminal. Não exige PowerShell elevado para abrir.

#### Recusas e exit codes

Sem TTY: `NO_TTY` (8). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

É o mesmo modo aberto por `setupvibe wsl` sem argumentos num terminal. `--tab` sobrepõe `tui.initialTab` só nesta execução. A WSL não tem os módulos Inventário, Usuários e Doctor; `inventory`, `user` e `doctor` saem com `USAGE` (2). Os módulos e as teclas estão em [tui.md](tui.md).

#### Exemplos

```powershell
{{bin}} tui   # abre no módulo de `tui.initialTab`
```

```powershell
{{bin}} tui --tab wsl   # começa no módulo WSL, com as distros do host
```

```powershell
{{bin}} tui --tab machine   # começa no módulo Sistema
```

```powershell
{{bin}} tui --tab=about   # forma `--opção=valor`, no módulo Sobre
```

```powershell
{{bin}} tui --tab overview --no-color   # Início sem cores ANSI no texto de saída
```

### `{{bin}} system`

Mostra o Windows detectado, a variante da máquina e o estado da atualização do binário.

#### Sintaxe

```text
{{bin}} system [--no-update-check]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Não consulta a versão mais nova na rede. |

#### Saída

Texto: tabelas `System` e `Update`. `data` traz `edition` (`wsl`), `modules` (`["wsl"]`), `system`, `id`, `name`, `version` (o build do Windows), `arch`, `windowsProduct` (`WinNT` num Windows cliente), `wsl`, `headless`, `publicIp`, `variant`, `unsupportedReason` quando houver, `update` quando a consulta roda e `setupvibe1`. `update` traz `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt` e `source` (`network`, `cache` ou `offline`).

#### Efeitos persistentes

A consulta de atualização grava o cache de seis horas em `~/.setupvibe/state/update-check.json`. Nada mais muda.

#### Permissões

Usuário comum, sem elevação.

#### Recusas e exit codes

Windows Server, Windows de 32 bits, Windows on ARM, build anterior ao mínimo ou outro sistema: `UNSUPPORTED_SYSTEM` (11), com o motivo no texto. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

A consulta usa o canal de `config set channel` (sem canal gravado, `beta` numa versão de pré-lançamento e `stable` numa versão final, spec 0043) e nunca interrompe o command; sem rede, `source` é `offline`. Quando encontra o SetupVibe 1, a linha `SetupVibe 1` sugere `migrate`, que não existe nesta edição; leia [migration.md](migration.md).

#### Exemplos

```powershell
{{bin}} system   # Windows, variante e atualização
```

```powershell
{{bin}} system --no-update-check   # sem consultar a rede
```

```powershell
{{bin}} system --json   # resultado completo para um agente
```

```powershell
{{bin}} system --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # só o objeto `data` no PowerShell
```

```powershell
{{bin}} system --no-update-check --json   # build e `windowsProduct` sem rede
```

### `{{bin}} upgrade`

Troca o `setupvibe.exe` pela release mais nova do canal, conferida pelo `SHA256SUMS` e, quando o cosign está instalado, pela assinatura Sigstore.

#### Sintaxe

```text
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Informa se há versão nova e encerra sem trocar o binário. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` de `config.json`, ou `stable` | não | R, M, W, WS, O, L, S | Canal de releases consultado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano de atualização (versão do `SEMVER`, asset e verificação `SHA256SUMS`) sem baixar nem alterar o binário. |

#### Saída

Texto: a versão atual, a nova e o resultado da verificação. `data` traz `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt`, `source` e, quando troca, `upgraded`, `path` e `signature` (`verified` ou `skipped`).

#### Efeitos persistentes

Baixa `setupvibe-windows-x64.exe` da release, confere o SHA-256 e grava o novo arquivo no lugar do executável atual, em geral `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`. Grava o cache da consulta em `~/.setupvibe/state/update-check.json`.

#### Permissões

Escrita na pasta do executável. A instalação do `install.ps1` fica na pasta do usuário e não pede elevação.

#### Recusas e exit codes

`version.json` inacessível, binário ou `SHA256SUMS` fora do esperado, ou assinatura Sigstore inválida: `NETWORK_OR_API` (5). Sem permissão para trocar o arquivo: `PERMISSION` (7). Execução a partir do código-fonte: `USAGE` (2). Plataforma sem binário na release: `UNSUPPORTED_SYSTEM` (11), como a recusa de sistema fora do Windows cliente x64. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem cosign, a conferência fica no SHA-256 e o texto avisa. O Windows pode recusar a troca de um `.exe` em uso, o que sai com 7; esse caso só a máquina real confirma. O texto final sugere `setupvibe upgrade`; nesta edição o mesmo efeito vem de `setupvibe wsl upgrade`.

#### Exemplos

```powershell
{{bin}} upgrade --check   # só informa se há versão nova
```

```powershell
{{bin}} upgrade   # troca o binário pela release estável mais nova
```

```powershell
{{bin}} upgrade --channel beta   # usa o canal beta
```

```powershell
{{bin}} upgrade --check --json   # `updateAvailable` e `latest` em JSON
```

```powershell
{{bin}} upgrade --channel=stable --check   # confere o canal estável na forma `--opção=valor`
```

### `{{bin}} report`

Gera um relatório em Markdown do host para anexar numa issue do GitHub, sem segredos.

#### Sintaxe

```text
{{bin}} report [--output <file>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | caminho de arquivo | stdout | não | R, M, W, WS, O, L, S | Grava o relatório no arquivo, no lugar de imprimir. |

#### Saída

Texto: o Markdown, ou `✓ Wrote <arquivo>.` com `--output`. `data.markdown` traz o relatório.

#### Efeitos persistentes

Cria ou sobrescreve o arquivo de `--output`. Não altera o estado do SetupVibe.

#### Permissões

Usuário comum, sem elevação nem TTY.

#### Recusas e exit codes

Falha ao gravar o arquivo de `--output`: `GENERIC_ERROR` (1), com a mensagem do sistema. Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

O relatório traz o sistema, os achados do doctor geral do SetupVibe, a seleção, os apps externos, o último `auto` e as últimas 20 linhas do log mais novo. Ele não inclui o diagnóstico do WSL: anexe também `setupvibe wsl doctor --json`.

#### Exemplos

```powershell
{{bin}} report   # imprime o relatório
```

```powershell
{{bin}} report --output report.md   # grava na pasta atual
```

```powershell
{{bin}} report --output $env:USERPROFILE\Desktop\setupvibe.md   # grava na Área de Trabalho
```

```powershell
{{bin}} report --json   # Markdown em `data.markdown`
```

```powershell
{{bin}} report | Set-Clipboard   # copia o relatório para a área de transferência
```

### `{{bin}} about`

Mostra versão, executável, runtime, plataforma e créditos.

#### Sintaxe

```text
{{bin}} about
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: título, descrição e as tabelas `Binary`, `Project` e `Credits`. `data` traz `bin`, `title` (`SetupVibe WSL`), `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Usuário comum.

#### Recusas e exit codes

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

`system` é um resumo de uma linha; para os detalhes, use `system`. `pid` muda a cada execução.

#### Exemplos

```powershell
{{bin}} about   # versão, executável e créditos
```

```powershell
{{bin}} about --json   # identidade completa em JSON
```

```powershell
{{bin}} about --no-color   # tabelas sem cores
```

```powershell
{{bin}} about --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # objeto `data` no PowerShell
```

```powershell
{{bin}} about | Select-String dataDir   # só a pasta de dados
```

### `{{bin}} config`

Agrupa a leitura e a gravação das preferências em `~/.setupvibe/settings.json`.

#### Sintaxe

```text
{{bin}} config <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com 2.

#### Saída

Depende do subcommand. Sem subcommand, imprime a ajuda e sai com 2; com `--json`, a ajuda vem em `data.help`.

#### Efeitos persistentes

`set` e `unset` gravam `settings.json` com indentação de dois espaços. Os outros só leem.

#### Permissões

Escrita na pasta de dados do usuário.

#### Recusas e exit codes

JSON inválido no arquivo, valor fora do tipo ou chave inexistente em `get`: `CONFIG` (3). Caminho ausente durante a leitura: `NOT_FOUND` (6). Sem permissão no arquivo: `PERMISSION` (7). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Nesta edição o grupo não tem `import` nem `export`: a seleção de itens do Linux pertence à Remote dentro da distro. Segredos não entram em `settings.json`; use `credentials`.

#### Exemplos

```powershell
{{bin}} config list   # todas as chaves com o valor efetivo
```

```powershell
{{bin}} config get tui.initialTab   # módulo inicial da TUI
```

```powershell
{{bin}} config set tui.initialTab wsl   # a TUI passa a abrir no módulo WSL
```

```powershell
{{bin}} config unset tui.initialTab   # volta ao Início
```

```powershell
{{bin}} config path   # caminhos da pasta e dos arquivos
```

### `{{bin}} config list`

Lista cada chave com o valor efetivo, juntando o arquivo e os padrões. O alias `ls` tem o mesmo efeito.

#### Sintaxe

```text
{{bin}} config list
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: o caminho do arquivo e uma tabela de chave e valor. `data` traz `file`, `exists` e `values`.

#### Efeitos persistentes

Nenhum. O arquivo não é criado.

#### Permissões

Leitura da pasta de dados.

#### Recusas e exit codes

JSON inválido: `CONFIG` (3). Caminho ausente durante a leitura: `NOT_FOUND` (6). Arquivo ilegível: `PERMISSION` (7). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Mostra o valor efetivo, não só o gravado. `exists` diz se o arquivo já foi criado.

#### Exemplos

```powershell
{{bin}} config list   # tabela de chaves e valores
```

```powershell
{{bin}} config ls   # mesmo efeito pelo alias
```

```powershell
{{bin}} config list --json   # `file`, `exists` e `values`
```

```powershell
{{bin}} config list | Select-String tui   # só as chaves da TUI
```

```powershell
{{bin}} config list --no-color   # tabela sem cores
```

### `{{bin}} config get`

Mostra o valor de uma chave.

#### Sintaxe

```text
{{bin}} config get <key>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto em notação de ponto | – | sim | R, M, W, WS, O, L, S | Chave a ler, como `output.format`. |

##### Opções

Nenhuma.

#### Saída

Texto: o valor; textos saem sem aspas e números, booleanos e objetos saem em JSON. `data` traz `key` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura da pasta de dados.

#### Recusas e exit codes

Chave inexistente: `CONFIG` (3), com a sugestão de `config schema`. JSON inválido: `CONFIG` (3). Caminho ausente durante a leitura: `NOT_FOUND` (6). Arquivo ilegível: `PERMISSION` (7). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Devolve o valor efetivo, inclusive o padrão, sem dizer se ele está gravado.

#### Exemplos

```powershell
{{bin}} config get output.format   # formato padrão da saída
```

```powershell
{{bin}} config get tui.theme   # paleta da TUI
```

```powershell
{{bin}} config get tui.initialTab --json   # chave e valor em JSON
```

```powershell
{{bin}} config get tui.language   # idioma da TUI
```

```powershell
{{bin}} config get output.colors   # cores na saída de texto
```

### `{{bin}} config set`

Grava um valor em `settings.json`, convertendo o tipo pelo schema.

#### Sintaxe

```text
{{bin}} config set <key> <value>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto em notação de ponto | – | sim | R, M, W, WS, O, L, S | Chave a gravar. Fora do schema, o valor é gravado como texto. |
| `value` | – | texto convertido pelo tipo da chave | – | sim | R, M, W, WS, O, L, S | Valor. Para boolean, `true`/`false`, `yes`/`no`, `1`/`0` ou `on`/`off`. |

##### Opções

Nenhuma.

#### Saída

Texto: confirmação com o valor convertido e um aviso quando a chave está fora do schema. `data` traz `key`, `value`, `file` e `unknownKey`.

#### Efeitos persistentes

Cria ou atualiza `~/.setupvibe/settings.json` com indentação de dois espaços.

#### Permissões

Escrita na pasta de dados.

#### Recusas e exit codes

Valor fora do tipo ou da lista aceita: `CONFIG` (3). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

`shell.agentAliases` não tem efeito no host Windows desta edição, porque ela não escreve configuração de shell. `output.format = json` muda o formato padrão de todos os commands.

#### Exemplos

```powershell
{{bin}} config set tui.initialTab wsl   # TUI abre nas distros
```

```powershell
{{bin}} config set output.format json   # JSON como saída padrão
```

```powershell
{{bin}} config set tui.theme terminal   # paleta com as cores do terminal
```

```powershell
{{bin}} config set tui.icons off   # boolean pela forma `off`
```

```powershell
{{bin}} config set tui.language en --json   # confirmação em JSON
```

### `{{bin}} config unset`

Remove uma chave do arquivo; ela volta ao padrão, quando existe. O alias `rm` tem o mesmo efeito.

#### Sintaxe

```text
{{bin}} config unset <key>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto em notação de ponto | – | sim | R, M, W, WS, O, L, S | Chave a remover do arquivo. |

##### Opções

Nenhuma.

#### Saída

Texto: confirmação ou aviso de que a chave não estava gravada. `data` traz `key` e `removed`.

#### Efeitos persistentes

Reescreve `settings.json` só quando algo foi removido.

#### Permissões

Escrita na pasta de dados.

#### Recusas e exit codes

JSON inválido: `CONFIG` (3). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Chave ausente não é erro: sai com 0 e `removed = false`.

#### Exemplos

```powershell
{{bin}} config unset tui.initialTab   # TUI volta a abrir no Início
```

```powershell
{{bin}} config rm output.format   # mesmo efeito pelo alias
```

```powershell
{{bin}} config unset tui.theme --json   # `removed` em JSON
```

```powershell
{{bin}} config unset tui.language   # idioma volta a `pt-BR`
```

```powershell
{{bin}} config unset tui.mouse   # mouse volta ao padrão `true`
```

### `{{bin}} config path`

Imprime a pasta de dados e os caminhos dos arquivos.

#### Sintaxe

```text
{{bin}} config path
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: tabela com `Directory`, `settings.json`, `credentials.json` e `master.key`. `data` traz `base`, `settings`, `credentials` e `masterKey`.

#### Efeitos persistentes

Nenhum. Não cria a pasta.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Sem recusa própria. Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

No Windows, a pasta é `%USERPROFILE%\.setupvibe`. `SETUPVIBE_HOME` aponta os caminhos para outra pasta.

#### Exemplos

```powershell
{{bin}} config path   # pasta e arquivos
```

```powershell
{{bin}} config path --json   # caminhos em JSON
```

```powershell
{{bin}} config path --no-color   # tabela sem cores
```

```powershell
{{bin}} config path --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # objeto com `base` e os arquivos
```

```powershell
{{bin}} config path | Select-String settings   # só a linha do `settings.json`
```

### `{{bin}} config schema`

Lista as chaves conhecidas com tipo, padrão e descrição.

#### Sintaxe

```text
{{bin}} config schema
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: tabela com chave, descrição, tipo e padrão. `data.keys` traz `key`, `type`, `default`, `description` e `values` quando o tipo é enum.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Sem recusa própria. Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Chaves fora do schema são aceitas por `set` com `unknownKey = true`. A tabela completa está em [configuration.md](configuration.md).

#### Exemplos

```powershell
{{bin}} config schema   # chaves com tipo e padrão
```

```powershell
{{bin}} config schema --json   # schema completo em JSON
```

```powershell
{{bin}} config schema | Select-String enum   # só as chaves enum
```

```powershell
{{bin}} config schema --no-color   # tabela sem cores
```

```powershell
{{bin}} config schema --json | ConvertFrom-Json   # objeto do PowerShell com `keys`
```

### `{{bin}} credentials`

Agrupa o cofre de segredos cifrado com AES-256-GCM em `~/.setupvibe/credentials.json`. O alias `cred` tem o mesmo efeito.

#### Sintaxe

```text
{{bin}} credentials <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com 2.

#### Saída

Depende do subcommand. Nenhum subcommand mostra o valor completo sem `--reveal`. Sem subcommand, imprime a ajuda e sai com 2.

#### Efeitos persistentes

Grava `credentials.json` e `master.key`. `clear` apaga o cofre; `rotate-key` troca a chave.

#### Permissões

Escrita na pasta de dados do usuário.

#### Recusas e exit codes

Cofre ilegível, chave mestra ausente ou credencial inexistente: `CREDENTIALS` (4). Caminho ausente durante o acesso: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

A chave vem de `SETUPVIBE_MASTER_KEY` ou de `master.key`. Os commands desta edição não leem credenciais hoje; o cofre fica disponível para o MCP e para scripts. Nenhuma tool do MCP devolve o valor de uma credencial.

#### Exemplos

```powershell
{{bin}} credentials set github.token   # grava sem eco no terminal
```

```powershell
{{bin}} credentials get github.token   # valor mascarado
```

```powershell
{{bin}} credentials list   # nomes salvos, sem valores
```

```powershell
{{bin}} cred status   # arquivo, origem da chave e quantidade, pelo alias
```

```powershell
{{bin}} credentials remove github.token   # apaga uma credencial
```

### `{{bin}} credentials set`

Grava ou substitui uma credencial. O valor é lido sem eco ou pelo stdin.

#### Sintaxe

```text
{{bin}} credentials set <name> [--stdin]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | minúsculas, dígitos, `.`, `-` e `_` | – | sim | R, M, W, WS, O, L, S | Nome da credencial, como `openai.api_key`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lê o valor da primeira linha do stdin, mesmo num terminal interativo. |

#### Saída

Texto: confirmação com o caminho do cofre. `data` traz `name`, `file` e `saved`.

#### Efeitos persistentes

Cria ou atualiza `credentials.json`. Na primeira gravação, sem chave no ambiente, cria `master.key`.

#### Permissões

Terminal para digitar sem eco; sem terminal ou com `--stdin`, lê a primeira linha do stdin.

#### Recusas e exit codes

Nome inválido ou valor vazio: `USAGE` (2). Falha ao preparar a pasta do cofre: `CONFIG` (3). Falha de chave ou de cofre: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O valor nunca entra por argumento, para não ficar no histórico do PowerShell nem na lista de processos. Uma credencial por execução.

#### Exemplos

```powershell
{{bin}} credentials set github.token   # pede o valor sem eco
```

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin   # valor vindo de uma variável do PowerShell
```

```powershell
{{bin}} credentials set openai.api_key --json   # confirmação em JSON
```

```powershell
Get-Content token.txt -TotalCount 1 | {{bin}} credentials set api.token --stdin   # primeira linha de um arquivo
```

```powershell
{{bin}} credentials set tailscale.auth_key   # substitui o valor quando o nome já existe
```

### `{{bin}} credentials get`

Mostra uma credencial mascarada. `--reveal` mostra o valor completo.

#### Sintaxe

```text
{{bin}} credentials get <name> [--reveal]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | minúsculas, dígitos, `.`, `-` e `_` | – | sim | R, M, W, WS, O, L, S | Nome da credencial. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o valor completo; em JSON, o campo passa a ser `value`. |

#### Saída

Sem `--reveal`: texto com a máscara e `data` com `name`, `masked` e `length`. Com `--reveal`: texto com o valor e `data` com `name` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma; com `--reveal`, o valor aparece no terminal.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Credencial ausente ou cofre ilegível: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Arquivo ilegível: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Num agente, `--reveal` grava o segredo no histórico da sessão; prefira passar o valor direto ao programa que precisa dele.

#### Exemplos

```powershell
{{bin}} credentials get github.token   # valor mascarado
```

```powershell
{{bin}} credentials get github.token --reveal   # valor completo
```

```powershell
{{bin}} credentials get github.token --json   # nome, máscara e tamanho
```

```powershell
{{bin}} credentials get github.token --reveal --json   # valor em `data.value`
```

```powershell
{{bin}} credentials get nao.existe ; $LASTEXITCODE   # confere o exit code 4
```

### `{{bin}} credentials list`

Lista os nomes salvos, sem valores. O alias `ls` tem o mesmo efeito.

#### Sintaxe

```text
{{bin}} credentials list
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: um nome por linha, ou o aviso de cofre vazio. `data` traz `count` e `names`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Cofre ilegível: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Arquivo ilegível: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Cofre inexistente devolve lista vazia e sai com 0.

#### Exemplos

```powershell
{{bin}} credentials list   # nomes salvos
```

```powershell
{{bin}} credentials ls   # mesmo efeito pelo alias
```

```powershell
{{bin}} credentials list --json   # `count` e `names`
```

```powershell
{{bin}} credentials list | Measure-Object -Line   # quantas credenciais existem
```

```powershell
{{bin}} credentials list --no-color   # lista sem cores
```

### `{{bin}} credentials remove`

Remove uma credencial do cofre. O alias `rm` tem o mesmo efeito.

#### Sintaxe

```text
{{bin}} credentials remove <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | minúsculas, dígitos, `.`, `-` e `_` | – | sim | R, M, W, WS, O, L, S | Nome da credencial a apagar. |

##### Opções

Nenhuma.

#### Saída

Texto: confirmação ou aviso de que a credencial não existia. `data` traz `name` e `removed`.

#### Efeitos persistentes

Reescreve `credentials.json` sem a credencial.

#### Permissões

Escrita no cofre.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Falha ao preparar a pasta: `CONFIG` (3). Falha de cofre: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Nome ausente não é erro: sai com 0 e `removed = false`. A chave mestra não muda.

#### Exemplos

```powershell
{{bin}} credentials remove github.token   # apaga a credencial
```

```powershell
{{bin}} credentials rm github.token   # mesmo efeito pelo alias
```

```powershell
{{bin}} credentials remove github.token --json   # `removed` em JSON
```

```powershell
{{bin}} credentials remove antiga.chave ; $LASTEXITCODE   # nome ausente sai com 0
```

```powershell
{{bin}} cred rm tailscale.auth_key   # aliases do grupo e do subcommand juntos
```

### `{{bin}} credentials status`

Mostra o arquivo, a origem da chave mestra e a quantidade de credenciais.

#### Sintaxe

```text
{{bin}} credentials status
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: tabela com `File`, `Cipher`, `Master key` e `Credentials`, seguida dos nomes. `data` traz `file`, `exists`, `masterKeySource` (`env`, `file` ou `none`), `count`, `names`, `masterKeyVariable` e `algorithm`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Sem recusa própria: um cofre ilegível aparece como lista vazia. Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Não decifra valores; só lê os nomes.

#### Exemplos

```powershell
{{bin}} credentials status   # arquivo, cifra, chave e quantidade
```

```powershell
{{bin}} credentials status --json   # estado completo para um agente
```

```powershell
{{bin}} credentials status | Select-String Master   # só a origem da chave
```

```powershell
{{bin}} cred status --json   # pelo alias, em JSON
```

```powershell
{{bin}} credentials status --no-color   # tabela sem cores
```

### `{{bin}} credentials clear`

Apaga `credentials.json` inteiro e mantém `master.key`. Pede confirmação num terminal.

#### Sintaxe

```text
{{bin}} credentials clear [--yes]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R, M, W, WS, O, L, S | Apaga sem perguntar. |

#### Saída

Texto: confirmação ou aviso de que não havia cofre. `data` traz `file` e `deleted`.

#### Efeitos persistentes

Apaga o cofre cifrado. A chave mestra e os outros arquivos ficam.

#### Permissões

Num terminal, pergunta antes. Sem terminal e sem `--yes`, conta como resposta negativa.

#### Recusas e exit codes

Falha de cofre: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Resposta negativa, ou sem `--yes` fora de um terminal: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Os valores apagados não podem ser recuperados. Para trocar a chave, use `rotate-key`.

#### Exemplos

```powershell
{{bin}} credentials clear   # pergunta antes de apagar
```

```powershell
{{bin}} credentials clear --yes   # apaga sem perguntar
```

```powershell
{{bin}} credentials clear -y   # forma curta de `--yes`
```

```powershell
{{bin}} credentials clear --yes --json   # `deleted` em JSON
```

```powershell
{{bin}} credentials clear --json ; $LASTEXITCODE   # sem terminal e sem `--yes`, sai com 130
```

### `{{bin}} credentials rotate-key`

Recifra o cofre com uma chave mestra nova e grava `master.key`.

#### Sintaxe

```text
{{bin}} credentials rotate-key [--from-env]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | não | R, M, W, WS, O, L, S | Usa os 64 hexadecimais de `SETUPVIBE_MASTER_KEY` como chave nova e lê a atual de `master.key`. |

#### Saída

Texto: confirmação. `data` traz `rotated` e `source` (`env` ou `file`).

#### Efeitos persistentes

Substitui `master.key` e recifra `credentials.json`.

#### Permissões

Escrita no cofre.

#### Recusas e exit codes

Cofre inexistente, ou variável ausente ou fora do formato: `CREDENTIALS` (4). Caminho ausente: `NOT_FOUND` (6). Falha de escrita: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED` (130). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Sem `--from-env`, a chave nova é aleatória; depois, remova a variável antiga da sessão com `Remove-Item Env:SETUPVIBE_MASTER_KEY`. Numa falha, o cofre original fica.

#### Exemplos

```powershell
{{bin}} credentials rotate-key   # chave nova aleatória
```

```powershell
{{bin}} credentials rotate-key --from-env   # chave nova vinda da variável
```

```powershell
{{bin}} credentials rotate-key --json   # `source` em JSON
```

```powershell
{{bin}} credentials rotate-key --from-env --json   # rotação pela variável, em JSON
```

```powershell
{{bin}} credentials rotate-key ; $LASTEXITCODE   # sem cofre, confere o código 4
```

### `{{bin}} mcp`

Inicia o servidor Model Context Protocol sobre stdio, com a edição WSL como padrão da conexão.

#### Sintaxe

```text
{{bin}} mcp [--list [--http]]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista tools, resources e prompts e encerra, sem iniciar o servidor. |
| `--http` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só com `--list`: inclui as tools que o MCP por HTTP do serviço acrescenta (estatísticas e, com `(requires docker)`, Docker). |

#### Saída

Com `--list`, texto com `Tools`, `Resources` e `Prompts`, e `data` com `name`, `version`, `tools`, `resources` e `prompts`. Sem `--list`, o processo fala JSON-RPC em stdin e stdout até o cliente fechar.

#### Efeitos persistentes

Nenhum por si. As tools rodam o mesmo CLI e têm os efeitos dos commands que chamam.

#### Permissões

As mesmas do binário. A tool `wsl_distro` com `init` pode exigir PowerShell elevado, como o CLI.

#### Recusas e exit codes

`--http` sem `--list`: `USAGE` (2); o MCP por HTTP roda dentro do serviço (`service mcp-url --rotate`).

Falha ao iniciar ou perda do transporte: `MCP` (9). Uma tool com falha devolve o erro na resposta, sem derrubar o servidor. Roda em qualquer sistema; as tools recusam com 11 fora do Windows cliente x64. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Nada além de JSON-RPC vai para stdout. Com o prefixo `wsl`, as tools usam a edição WSL quando a chamada não traz `edition`. As tools e os campos estão em [mcp.md](mcp.md).

#### Exemplos

```bash
{{bin}} mcp --list --http   # catálogo do MCP por HTTP do serviço
```

```powershell
{{bin}} mcp   # inicia o servidor para o cliente MCP
```

```powershell
{{bin}} mcp --list   # lista tools, resources e prompts
```

```powershell
{{bin}} mcp --list --json   # catálogo completo para um agente
```

```powershell
{{bin}} mcp install --dry-run   # plano do registro nos agentes
```

```powershell
{{bin}} mcp --list | Select-String wsl_distro   # confere a tool das distros
```

### `{{bin}} mcp install`

Registra o servidor MCP do SetupVibe no Claude Code, no Codex e no OpenCode encontrados no host.

#### Sintaxe

```text
{{bin}} mcp install [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra os comandos e o arquivo que mudariam, sem alterar nada. |

#### Saída

Texto: cada agente configurado, os pulados (`- <agente>: not installed`) e o caminho do log. `data` traz `dryRun`, `skipped` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

No Claude Code, `claude mcp add --scope user setupvibe`. No Codex, `codex mcp add setupvibe`. No OpenCode, o bloco `mcp.setupvibe` em `~/.config/opencode/opencode.json`, com cópia `.setupvibe.bak` antes da primeira alteração. O comando registrado é este executável seguido da edição ativa e de `mcp`, como `setupvibe wsl mcp`; assim o agente usa esta edição mesmo sem edição salva. Grava um log em `~/.setupvibe/logs/`.

#### Permissões

Escrita nos arquivos dos agentes. Não exige TTY nem elevação.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Agente ausente é pulado. Rodar de novo não muda o que já está configurado. O servidor registrado escolhe a edição pela edição salva e, sem ela, usa `windows`, que também tem a tool `wsl_distro`.

#### Exemplos

```powershell
{{bin}} mcp install   # registra nos agentes encontrados
```

```powershell
{{bin}} mcp install --dry-run   # mostra os comandos e o arquivo
```

```powershell
{{bin}} mcp install --json   # agentes pulados e resultados em JSON
```

```powershell
{{bin}} mcp install --dry-run --json   # plano em JSON
```

```powershell
{{bin}} mcp install --no-color   # saída sem cores
```

### `{{bin}} doctor`

Confere o Windows, a virtualização, o backend do WSL e os reinícios pendentes.

#### Sintaxe

```text
{{bin}} doctor
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz `client` (Windows cliente), `firmware` (virtualização ligada no firmware, ou `null`), `hypervisor` (hipervisor presente, ou `null`), `reboot` (reinício pendente do CBS ou do Windows Update), `installed` (`wsl.exe` no PATH), `ready`, `status` (saída de `wsl.exe --status`) e `version` (saída de `wsl.exe --version`). `ready` é `true` quando `wsl.exe --status` sai com 0, não há reinício pendente e o firmware ou o hipervisor indicam virtualização.

#### Efeitos persistentes

Nenhum. Lê o Windows por `powershell.exe` (CIM e registro) e roda `wsl.exe --status` e `wsl.exe --version`.

#### Permissões

Usuário comum, sem elevação.

#### Recusas e exit codes

A leitura do Windows por `powershell.exe` falhou ou devolveu dados fora do formato esperado: `CONFIG` (3). Sem `powershell.exe`: `NOT_FOUND` (6). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Sai com 0 mesmo quando `ready` é `false`; para um código que reflita o estado, use `check`. Este doctor não tem `--fix`. Na TUI, este diagnóstico está no módulo WSL, pela ação Diagnosticar host. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} doctor   # diagnóstico do host
```

```powershell
{{bin}} doctor --json   # envelope com `ready` e os campos do host
```

```powershell
{{bin}} doctor --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # objeto `data` no PowerShell
```

```powershell
{{bin}} doctor | Select-String reboot   # só o reinício pendente
```

```powershell
{{bin}} doctor --no-color   # diagnóstico sem cores
```

### `{{bin}} init`

Liga o WSL 2 e cria ou adota a distro Debian com o nome indicado.

#### Sintaxe

```text
{{bin}} init [name] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | `Debian` | não | WS | Nome da distro Debian a criar ou adotar. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano sem tomar a trava, sem gravar recibo e sem acordar distros. |

#### Saída

Com `--dry-run`, texto `Plan for init <nome> (dry run, nothing changed):` e os passos numerados com o argv; `data` traz `dryRun`, `provider` (`wsl`), `action`, `target`, `steps` (`id`, `description`, `argv`), `system` (o mesmo objeto do `doctor`, sem `ready`) e `installed`. Na execução, a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo). `adopted` diz se a distro já existia.

#### Efeitos persistentes

Sem `wsl.exe`, liga os recursos `VirtualMachinePlatform` e `Microsoft-Windows-Subsystem-Linux` com `dism.exe /Online /Enable-Feature /All /NoRestart`. Com o backend parado, roda `wsl.exe --install --no-distribution`. Roda `wsl.exe --set-default-version 2`. Instala o Debian com `wsl.exe --install --distribution Debian --no-launch`, com `--name <nome>` quando o nome não é `Debian`, ou adota a distro registrada com esse nome. Confere o Debian 12 ou 13 e grava o recibo em `~/.setupvibe/virtualization/wsl/<GUID>.json`. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Ligar recursos do Windows exige um PowerShell elevado do mesmo usuário; sem elevação, `dism.exe` recusa e o command sai com 7. A distro é registrada para o usuário que roda o command.

#### Recusas e exit codes

Reinício pendente, antes de qualquer passo e também no `--dry-run`, ou pedido de reinício por `dism.exe` ou `wsl.exe` (código 3010): `REBOOT_PENDING` (20). Virtualização desligada no firmware e sem hipervisor, falha de `dism.exe`, falha do backend ou da instalação, ou distro em WSL 1: `CONFIG` (3). Sem `dism.exe`: `NOT_FOUND` (6). `dism.exe` sem elevação (740 ou 5): `PERMISSION` (7). `wsl.exe` ausente depois dos recursos, ou distro sem registro depois da instalação: `PARTIAL` (10), com o pedido de concluir o primeiro início no Windows. Distro que não é Debian 12 ou 13: `UNSUPPORTED_SYSTEM` (11). Outra operação de WSL em andamento: `LOCKED` (30). Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Depois de um reinício, entre com o mesmo usuário e rode `init` de novo: os passos já feitos são pulados. O `init` não prepara a Remote dentro da distro; para isso, use `distro provision`. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} init --dry-run   # plano com o nome padrão `Debian`
```

```powershell
{{bin}} init   # liga o WSL 2 e instala ou adota o Debian
```

```powershell
{{bin}} init Debian-dev --dry-run   # plano para uma segunda distro com outro nome
```

```powershell
{{bin}} init --dry-run --json   # passos e estado do host em JSON
```

```powershell
{{bin}} init "Debian Lab" --json   # nome com espaço, resultado em JSON
```

### `{{bin}} distro`

Agrupa a administração das distros do WSL 2 do usuário atual do Windows.

#### Sintaxe

```text
{{bin}} distro <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcommand, o grupo imprime a ajuda e sai com 2.

#### Saída

Depende do subcommand. Sem subcommand, imprime a ajuda e sai com 2; com `--json`, a ajuda vem em `data.help`.

#### Efeitos persistentes

`install`, `start`, `stop`, `provision`, `export`, `import` e `remove` mudam o host sob a trava `~/.setupvibe/virtualization/wsl/lock.sqlite`. `list`, `status` e `shell` não tomam a trava.

#### Permissões

Usuário comum. Os subcommands agem só nas distros registradas para esse usuário, lidas em `HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss`.

#### Recusas e exit codes

Subcommand ausente ou desconhecido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A tabela de cada subcommand está nas seções seguintes. Para ferramentas do Linux, entre na distro e use `setupvibe remote`.

#### Exemplos

```powershell
{{bin}} distro list   # distros registradas e estado
```

```powershell
{{bin}} distro status Debian   # registro e estado do convidado
```

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plano do preparo da Remote
```

```powershell
{{bin}} distro export Debian D:\backup\debian.tar   # cópia da distro num arquivo
```

```powershell
{{bin}} distro remove Debian --confirm Debian --dry-run   # plano da remoção
```

### `{{bin}} distro list`

Lista as distros registradas para o usuário, ou as imagens oferecidas online.

#### Sintaxe

```text
{{bin}} distro list [--available]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | não | WS | Lista as imagens do catálogo online da Microsoft, no lugar das distros registradas. |

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. Sem `--available`, `data` traz `source: "installed"` e `items`, cada um com os campos do registro (`id`, `name`, `version`, `defaultUid`, `state`, `nextAction`, `receipt`, `distro`, `user`, `remote`) e `inspected`. Uma distro em execução também traz `networkMode`, `systemd`, `defaultUser`, `init` e `osRelease`. Com `--available`, `data` traz `source: "online"` e `items` com `name` e `description`.

#### Efeitos persistentes

Nenhum. Lê o registro do Windows e roda `wsl.exe --list --running --quiet`; com `--available`, `wsl.exe --list --online`.

#### Permissões

Usuário comum.

#### Recusas e exit codes

Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. A leitura do Windows por `powershell.exe` falhou ou devolveu dados fora do formato esperado: `CONFIG` (3). Falha de `wsl.exe` ou catálogo online em formato inesperado: `CONFIG` (3). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Distros paradas não são iniciadas para a leitura: elas saem com `inspected: false`. `--available` precisa de rede. Mesmo efeito de `{{bin}} list`.

#### Exemplos

```powershell
{{bin}} distro list   # distros registradas
```

```powershell
{{bin}} distro list --available   # imagens do catálogo online
```

```powershell
{{bin}} distro list --json   # registro e estado em JSON
```

```powershell
{{bin}} distro list --available --json   # catálogo em JSON
```

```powershell
{{bin}} distro list --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # objeto com `items` e `source`
```

### `{{bin}} distro install`

Instala o Debian com esse nome, ou adota a distro Debian já registrada com ele.

#### Sintaxe

```text
{{bin}} distro install <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro Debian a instalar ou adotar. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | WS | Mostra se a distro será adotada ou instalada, sem gravar nada. |

#### Saída

Com `--dry-run`, o plano: `adopt` ou `install` (com o argv do `wsl.exe`) e `debian`. Na execução, a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo). `adopted` diz se a distro já existia.

#### Efeitos persistentes

Sem registro com esse nome, roda `wsl.exe --install --distribution Debian --no-launch`, com `--name <nome>` quando o nome não é `Debian`. Confere o Debian 12 ou 13 como root no convidado e grava o recibo em `~/.setupvibe/virtualization/wsl/<GUID>.json`. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Usuário comum, com o WSL já ligado (`init`).

#### Recusas e exit codes

Pedido de reinício na instalação (código 3010): `REBOOT_PENDING` (20). Falha da instalação ou distro em WSL 1: `CONFIG` (3). Distro sem registro depois da instalação: `PARTIAL` (10). Distro que não é Debian 12 ou 13: `UNSUPPORTED_SYSTEM` (11). Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Outra operação de WSL: `LOCKED` (30). Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Só instala o Debian; outra imagem do catálogo não é aceita. Ao contrário do `init`, não liga recursos do Windows nem confere reinício pendente antes de começar. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} distro install Debian --dry-run   # plano: adotar ou instalar
```

```powershell
{{bin}} distro install Debian   # instala ou adota o Debian
```

```powershell
{{bin}} distro install Debian-work --dry-run   # segunda instância com outro nome
```

```powershell
{{bin}} distro install Debian-work --json   # registro e `adopted` em JSON
```

```powershell
{{bin}} distro install "Debian Lab" --dry-run --json   # nome com espaço, plano em JSON
```

### `{{bin}} distro status`

Mostra o registro da distro e, quando ela está em execução, o estado do convidado.

#### Sintaxe

```text
{{bin}} distro status <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |

##### Opções

Nenhuma.

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo). `inspected` diz se o convidado foi lido; quando é `true`, vêm também `distro` (o `ID` do `/etc/os-release`), `networkMode` (de `wslinfo --networking-mode`), `systemd` (de `systemctl is-system-running`), `defaultUser`, `init` (o processo 1), `osRelease` e `remote` (a saída de `/usr/local/bin/setupvibe --version`).

#### Efeitos persistentes

Nenhum. Uma distro parada não é iniciada.

#### Permissões

Usuário comum. As leituras no convidado rodam como root por `wsl.exe --exec`, com cinco segundos de limite cada.

#### Recusas e exit codes

Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. A leitura do Windows por `powershell.exe` falhou ou devolveu dados fora do formato esperado: `CONFIG` (3). Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Campo que o convidado não informa no limite de tempo sai como `null`. Para ler uma distro parada por completo, rode `distro start` antes.

#### Exemplos

```powershell
{{bin}} distro status Debian   # registro e estado
```

```powershell
{{bin}} distro status Debian --json   # campos do convidado em JSON
```

```powershell
{{bin}} distro status debian   # a busca ignora maiúsculas
```

```powershell
{{bin}} distro status Debian-work --json   # outra instância, em JSON
```

```powershell
{{bin}} distro status Debian | Select-String state   # só a linha do estado
```

### `{{bin}} distro start`

Inicia a distro e a mantém ativa em segundo plano.

#### Sintaxe

```text
{{bin}} distro start <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |

##### Opções

Nenhuma.

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo).

#### Efeitos persistentes

Com a distro parada, inicia em segundo plano `wsl.exe -d <nome> --user root --exec /bin/sleep infinity`, que mantém a distro ativa depois que o SetupVibe sai, e espera até 30 segundos pelo estado `running`. Já ativa, nada muda. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Usuário comum.

#### Recusas e exit codes

A distro não chegou a `running` no tempo: `CONFIG` (3), com o estado observado em `details`. Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Outra operação de WSL: `LOCKED` (30). Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não tem `--dry-run`. O processo `sleep` segue até `distro stop` ou `wsl.exe --shutdown`. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} distro start Debian   # inicia a distro
```

```powershell
{{bin}} distro start Debian --json   # estado final em JSON
```

```powershell
{{bin}} distro start Debian-work   # inicia outra instância
```

```powershell
{{bin}} distro start Debian ; {{bin}} distro status Debian   # inicia e lê o convidado
```

```powershell
{{bin}} distro start "Debian Lab"   # nome com espaço
```

### `{{bin}} distro stop`

Desliga a distro.

#### Sintaxe

```text
{{bin}} distro stop <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |

##### Opções

Nenhuma.

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo).

#### Efeitos persistentes

Com a distro ativa, roda `wsl.exe --terminate <nome>` e espera até seis segundos pelo estado `stopped`. Já parada, nada muda. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Usuário comum.

#### Recusas e exit codes

A distro não chegou a `stopped` no tempo, ou `wsl.exe --terminate` falhou: `CONFIG` (3). Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Outra operação de WSL: `LOCKED` (30). Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não tem `--dry-run`. Processos dentro da distro são encerrados sem aviso; salve o trabalho antes.

#### Exemplos

```powershell
{{bin}} distro stop Debian   # desliga a distro
```

```powershell
{{bin}} distro stop Debian --json   # estado final em JSON
```

```powershell
{{bin}} distro stop Debian-work   # desliga outra instância
```

```powershell
{{bin}} distro stop Debian ; $LASTEXITCODE   # confere o exit code
```

```powershell
{{bin}} distro stop "Debian Lab" --json   # nome com espaço, em JSON
```

### `{{bin}} distro shell`

Abre um terminal interativo na distro, com o usuário padrão dela.

#### Sintaxe

```text
{{bin}} distro shell <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |

##### Opções

Nenhuma.

#### Saída

O terminal da distro, no próprio console. Ao sair, o envelope traz o registro da distro.

#### Efeitos persistentes

Roda `wsl.exe --distribution <nome>` com o terminal entregue ao WSL. A distro inicia se estava parada.

#### Permissões

Exige stdin e stdout num terminal interativo. Não toma a trava.

#### Recusas e exit codes

Com `--json`, pelo MCP ou sem terminal: `NO_TTY` (8). Shell que sai com código diferente de 0: `CONFIG` (3). Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Nome inválido: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O código de saída do shell não é repassado: qualquer saída diferente de 0 vira 3. Para um comando único, use `wsl.exe -d <nome> -- <comando>` direto.

#### Exemplos

```powershell
{{bin}} distro shell Debian   # terminal no Debian
```

```powershell
{{bin}} distro shell debian   # a busca ignora maiúsculas
```

```powershell
{{bin}} distro shell Debian-work   # terminal em outra instância
```

```powershell
{{bin}} distro shell Debian --json   # recusa com 8: o shell exige terminal
```

```powershell
{{bin}} distro shell "Debian Lab"   # nome com espaço
```

### `{{bin}} distro provision`

Instala no Debian convidado o binário Linux da mesma versão e roda a edição Remote para o login indicado.

#### Sintaxe

```text
{{bin}} distro provision <name> --user <login> [--ssh-key <key-or-file>] [--nopasswd] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Distro Debian em WSL 2 onde a Remote será preparada. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | login Linux: `[a-z_][a-z0-9_-]{0,31}` | – | sim | WS | Login pessoal no convidado. `root` e contas de serviço são recusados. |
| `--ssh-key` `<key-or-file>` | – | chave pública (`ssh-`, `sk-` ou `ecdsa-`) ou caminho do arquivo | – | não | WS | Chave pública autorizada para o login no convidado. |
| `--nopasswd` | – | flag | `false` | não | WS | Concede sudo sem senha ao login durante o preparo da Remote. |
| `--dry-run` | – | flag | `false` | não | WS | Mostra os passos do host e do convidado sem tocar no convidado. |

#### Saída

Com `--dry-run`, o plano com os passos `debian`, `signature`, `binary` e `remote`, e `data.current` com o registro da distro. Na execução, a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo). O recibo passa a ter `user`, `version`, `arch`, `sha256`, `signature` (`verified` ou `skipped`), `binary` (`kept` ou `installed`) e `provisionedAt`.

#### Efeitos persistentes

No host, baixa o `SHA256SUMS` da versão e confere a assinatura Sigstore com o cosign, quando ele está no PATH. No convidado, como root: confere o Debian 12 ou 13 em x64 ou arm64; mantém `/usr/local/bin/setupvibe` se ele já é a mesma versão com o mesmo SHA-256, ou baixa só `setupvibe-linux-<arch>` da release, compara o SHA-256 e instala com modo 0755; instala `ca-certificates` e `curl` pelo APT quando faltam; roda `setupvibe remote init --user <login> --non-interactive --yes --json`, com `--ssh-key` e `--nopasswd` quando passados. Atualiza o recibo da distro. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Usuário comum no host. O WSL entra no convidado como root. A distro precisa estar em WSL 2.

#### Recusas e exit codes

Login inválido ou chave pública ilegível ou inválida: `USAGE` (2). Distro em WSL 1, falha de comando no convidado ou SHA-256 que não confere: `CONFIG` (3). `SHA256SUMS` inacessível, ausente para o arquivo ou com assinatura inválida: `NETWORK_OR_API` (5). Convidado que não é Debian 12 ou 13, ou CPU fora de x64 e arm64: `UNSUPPORTED_SYSTEM` (11). A Remote no convidado devolve o próprio código, repassado aqui: `PERMISSION` (7), `ROOT` (12), `SUDO_PASSWORD` (13), `NETWORK_OR_API` (5) ou `INTERRUPTED` (130); um código sem nome vira `PARTIAL` (10). Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Outra operação de WSL: `LOCKED` (30). Sem `--user`: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem cosign no host, só o SHA-256 é conferido e o plano avisa. O preparo segue o contrato da Remote; o que ela instala está em `setupvibe remote --skill`. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plano com os passos do host e do convidado
```

```powershell
{{bin}} distro provision Debian --user ana   # prepara a Remote para `ana`
```

```powershell
{{bin}} distro provision Debian --user ana --ssh-key $env:USERPROFILE\.ssh\id_ed25519.pub   # autoriza a chave do Windows no convidado
```

```powershell
{{bin}} distro provision Debian --user ana --nopasswd --json   # sudo sem senha, resultado em JSON
```

```powershell
{{bin}} distro provision Debian-work --user=dev --dry-run --json   # outra instância, plano em JSON
```

### `{{bin}} distro export`

Exporta a distro para um arquivo novo numa unidade do Windows.

#### Sintaxe

```text
{{bin}} distro export <name> <file>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |
| `file` | – | caminho absoluto numa unidade do Windows, como `D:\backup\debian.tar` | – | sim | WS | Arquivo novo que recebe a exportação. Não pode existir. |

##### Opções

Nenhuma.

#### Saída

A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz `name` e `file`.

#### Efeitos persistentes

Cria uma pasta temporária `.setupvibe-export-*` ao lado do destino, roda `wsl.exe --export <nome>` para dentro dela e publica o arquivo completo no destino de uma vez, por hard link. A pasta temporária é apagada no fim, com falha ou sem. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Escrita na pasta do destino, na mesma unidade.

#### Recusas e exit codes

Caminho que não é absoluto numa unidade do Windows, com caractere proibido ou nome reservado (`CON`, `NUL`, `COM1`): `USAGE` (2). Destino que já existe, falha do `wsl.exe` ou exportação vazia: `CONFIG` (3). Pasta do destino ausente: `NOT_FOUND` (6). Sem permissão na pasta: `PERMISSION` (7). Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Outra operação de WSL: `LOCKED` (30). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não tem `--dry-run`; o MCP descreve o passo sem rodar. O destino precisa aceitar hard link, como o NTFS. O arquivo serve ao `distro import`. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} distro export Debian D:\backup\debian.tar   # cópia completa da distro
```

```powershell
{{bin}} distro export Debian C:\Users\ana\debian-2026-12-06.tar --json   # caminho do arquivo em JSON
```

```powershell
{{bin}} distro export Debian-work D:/backup/work.tar   # barras normais também valem
```

```powershell
{{bin}} distro export Debian "D:\Minhas copias\debian.tar"   # pasta com espaço
```

```powershell
{{bin}} distro export Debian D:\backup\debian.tar ; $LASTEXITCODE   # repetido, sai com 3: o destino já existe
```

### `{{bin}} distro import`

Importa um arquivo de exportação como uma distro WSL 2 nova.

#### Sintaxe

```text
{{bin}} distro import <name> <file> --dir <folder> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome novo da distro importada. Não pode estar registrado. |
| `file` | – | caminho absoluto numa unidade do Windows, como `D:\backup\debian.tar` | – | sim | WS | Arquivo de exportação existente. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dir` `<folder>` | – | caminho absoluto numa unidade do Windows | – | sim | WS | Pasta vazia, ou ainda inexistente, que recebe o disco virtual da distro. |
| `--dry-run` | – | flag | `false` | não | WS | Confere o arquivo e a pasta e mostra o argv do `wsl.exe --import`. |

#### Saída

Com `--dry-run`, o plano com o passo `import` e `data.current` (`null` quando o nome está livre). Na execução, a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz o registro da distro: `id` (GUID do registro do WSL), `name`, `version` (1 ou 2), `defaultUid`, `state` (`running` ou `stopped`), `nextAction`, `receipt` (o recibo do SetupVibe ou `null`), `distro`, `user` e `remote` (versão da Remote gravada no recibo).

#### Efeitos persistentes

Roda `wsl.exe --import <nome> <pasta> <arquivo> --version 2` e grava o recibo com `imported` (`file`, `directory`, `size` e `mtimeMs`). Repetir a mesma importação, com o mesmo arquivo intacto e a mesma pasta, devolve o registro sem importar de novo. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Leitura do arquivo e escrita na pasta de destino.

#### Recusas e exit codes

Caminho inválido, ou `file` que não é arquivo comum: `USAGE` (2). Nome já registrado por outra importação, pasta que não está vazia, falha do `wsl.exe` ou registro ausente depois da importação: `CONFIG` (3). Arquivo inexistente: `NOT_FOUND` (6). Sem permissão: `PERMISSION` (7). Sem `--dir`: `USAGE` (2). Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Outra operação de WSL: `LOCKED` (30). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A distro importada entra com root como usuário padrão, como o `wsl.exe --import` faz; o `distro provision` cria o login pessoal. Os testes do SetupVibe simulam o `wsl.exe` e o PowerShell; o comportamento com o WSL real, as mensagens localizadas do Windows e os tempos de espera só a máquina real confirma.

#### Exemplos

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy --dry-run   # confere arquivo e pasta
```

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy   # importa como distro nova
```

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir=D:\WSL\Debian-copy --json   # forma `--dir=`, resultado em JSON
```

```powershell
{{bin}} distro import Lab D:/backup/debian.tar --dir D:/WSL/Lab --dry-run --json   # barras normais, plano em JSON
```

```powershell
{{bin}} distro import "Debian Lab" "D:\Minhas copias\debian.tar" --dir "D:\WSL\Debian Lab"   # nomes e pastas com espaço
```

### `{{bin}} distro remove`

Cancela o registro da distro e apaga os dados dela, depois da confirmação pelo nome.

#### Sintaxe

```text
{{bin}} distro remove <name> --confirm <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço; até 128 caracteres | – | sim | WS | Nome da distro registrada no WSL. A busca ignora maiúsculas e minúsculas. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto igual ao nome registrado | – | sim | WS | Repete o nome exato da distro, com as mesmas maiúsculas do registro, para confirmar que os dados serão apagados. |
| `--dry-run` | – | flag | `false` | não | WS | Mostra os dois passos da remoção sem apagar nada. |

#### Saída

Com `--dry-run`, o plano com os passos `unregister` e `receipt` e `data.current`. Na execução, a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz `name` e `removed: true`.

#### Efeitos persistentes

Roda `wsl.exe --unregister <nome>`, que apaga o disco virtual da distro, confere que o registro sumiu e apaga o recibo do SetupVibe. Grava sob a trava exclusiva `~/.setupvibe/virtualization/wsl/lock.sqlite`; outra operação de WSL em andamento devolve `LOCKED` (30).

#### Permissões

Usuário comum, dono da distro.

#### Recusas e exit codes

`--confirm` diferente do nome registrado, inclusive nas maiúsculas: `USAGE` (2), com o pedido de exportar antes. Registro que continua depois do `--unregister`, ou falha do `wsl.exe`: `CONFIG` (3). Nome que não está registrado: `NOT_FOUND` (6), com `details.name`. Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. Outra operação de WSL: `LOCKED` (30). Sem `--confirm`: `USAGE` (2). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não há como recuperar a distro depois. Para guardar uma cópia, rode `distro export` antes.

#### Exemplos

```powershell
{{bin}} distro remove Debian --confirm Debian --dry-run   # plano da remoção
```

```powershell
{{bin}} distro remove Debian-copy --confirm Debian-copy   # apaga a distro e o recibo
```

```powershell
{{bin}} distro remove Lab --confirm=Lab --json   # forma `--confirm=`, resultado em JSON
```

```powershell
{{bin}} distro remove debian --confirm debian --dry-run   # sai com 2: o nome registrado é `Debian`
```

```powershell
{{bin}} distro remove "Debian Lab" --confirm "Debian Lab" --dry-run --json   # nome com espaço, plano em JSON
```

### `{{bin}} list`

Lista as distros registradas neste host Windows. É o verbo comum das edições, com o mesmo efeito de `distro list`.

#### Sintaxe

```text
{{bin}} list [--available]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | não | WS | Lista as imagens oferecidas para instalação no catálogo online. |

#### Saída

Igual a `distro list`: a saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo. `data` traz `source` (`installed` ou `online`) e `items`.

#### Efeitos persistentes

Nenhum. Lê o registro do Windows e o `wsl.exe`.

#### Permissões

Usuário comum.

#### Recusas e exit codes

Sem `wsl.exe` no PATH: `NOT_FOUND` (6), com o pedido de rodar `setupvibe wsl init`. A leitura do Windows por `powershell.exe` falhou ou devolveu dados fora do formato esperado: `CONFIG` (3). Falha de `wsl.exe` ou catálogo em formato inesperado: `CONFIG` (3). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Nesta edição, `list` não mostra o inventário de itens nem aceita `--category` e `--check`, que existem nas outras edições. O único item do inventário, `wsl`, aparece em `setupvibe wsl --skill inventory`.

#### Exemplos

```powershell
{{bin}} list   # distros registradas
```

```powershell
{{bin}} list --available   # imagens do catálogo online
```

```powershell
{{bin}} list --json   # registro e estado em JSON
```

```powershell
{{bin}} list --available --json   # catálogo em JSON
```

```powershell
{{bin}} list | Select-String running   # só as distros ativas
```

### `{{bin}} check`

Confere se o Windows está pronto para rodar distros WSL 2 e sai com 10 quando não está.

#### Sintaxe

```text
{{bin}} check
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

O mesmo `data` do `doctor`, com `ready`. A saída em texto é o mesmo objeto do `data`, impresso em JSON com dois espaços de recuo.

#### Efeitos persistentes

Nenhum. Roda o mesmo diagnóstico do `doctor`.

#### Permissões

Usuário comum, sem elevação.

#### Recusas e exit codes

Host que não está pronto (`ready: false`): `PARTIAL` (10). A leitura do Windows por `powershell.exe` falhou ou devolveu dados fora do formato esperado: `CONFIG` (3). Sem `powershell.exe`: `NOT_FOUND` (6). Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1). Argumento, option ou subcommand inválido: `USAGE` (2).

#### Limites

Nesta edição, `check` não confere itens nem aceita ids, como faz nas outras edições. Serve a scripts que precisam de um código: 0 pronto, 10 pendente.

#### Exemplos

```powershell
{{bin}} check   # 0 pronto, 10 pendente
```

```powershell
{{bin}} check --json   # `ready` e os campos do host
```

```powershell
{{bin}} check ; $LASTEXITCODE   # mostra o código no PowerShell
```

```powershell
{{bin}} check --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # objeto `data` no PowerShell
```

```powershell
{{bin}} check --no-color   # texto sem cores
```

### `{{bin}} ansible`

Cuida de projetos Ansible: máquinas, variáveis, segredos cifrados, chaves, playbooks, roles e coleções, conferência, modelos prontos, teste de conexão e diagnóstico.

#### Sintaxe

```text
{{bin}} ansible <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`project`, `inventory`, `host`, `group`, `var`, `secret`, `playbook`, `adhoc`, `history`, `galaxy`, `module`, `lint`, `template`, `ping`, `facts`, `doctor`, `key`). O exemplo completo está na página de conceito Ansible.

#### Exemplos

```powershell
{{bin}} ansible --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible project init ~/infra --env production --dry-run   # plano do primeiro projeto
```

```powershell
{{bin}} ansible inventory show   # máquinas do único projeto
```

```powershell
{{bin}} ansible ping   # testa a conexão com todas
```

```powershell
{{bin}} ansible doctor --json   # diagnóstico em JSON
```

### `{{bin}} ansible project`

Registra, cria, lista, mostra e remove projetos Ansible.

#### Sintaxe

```text
{{bin}} ansible project <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`add`, `init`, `list`, `show`, `remove`).

#### Exemplos

```powershell
{{bin}} ansible project --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible project list   # projetos registrados
```

```powershell
{{bin}} ansible project add ~/infra --dry-run   # plano do cadastro de uma pasta
```

```powershell
{{bin}} ansible project init ~/infra --dry-run   # plano de um projeto novo
```

```powershell
{{bin}} ansible project show infra --json   # um projeto em JSON
```

### `{{bin}} ansible project add`

Registra a pasta de um projeto que já existe. Nenhum arquivo dela muda.

#### Sintaxe

```text
{{bin}} ansible project add <folder> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta do projeto. Precisa ter um `ansible.cfg`, um inventário, um playbook ou uma role. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Aceita por igualdade com os outros comandos. O cadastro não pede confirmação. |

#### Saída

O nome e a pasta registrados, com o comando de diagnóstico. `data.project` traz `name`, `path`, `config`, `environments`, `playbooks`, `roles`, `collections` e `warnings`. Com `--dry-run`, `dryRun`, `project`, `moved` e `steps`.

#### Efeitos persistentes

Grava o nome e o caminho em `~/.setupvibe/service.db`. Com o nome de um projeto cuja pasta sumiu, aponta esse projeto para a pasta nova e mantém as chaves.

#### Permissões

Leitura da pasta do projeto.

#### Recusas e exit codes

Pasta que não parece um projeto, já registrada, ou nome em uso: `USAGE` (2). Pasta que não existe: `NOT_FOUND` (6). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Cada edição tem a própria lista de projetos.

#### Exemplos

```powershell
{{bin}} ansible project add ~/infra --dry-run   # plano, sem registrar
```

```powershell
{{bin}} ansible project add ~/infra   # usa o nome da pasta
```

```powershell
{{bin}} ansible project add ~/infra --name production-servers   # escolhe o nome
```

```powershell
{{bin}} ansible project add ~/new-place/infra --name infra   # aponta para a pasta nova quando a antiga sumiu
```

```powershell
{{bin}} ansible project add ~/infra --json   # resultado em JSON
```

### `{{bin}} ansible project init`

Cria um projeto novo, com um inventário por ambiente, e o registra.

#### Sintaxe

```text
{{bin}} ansible project init <folder> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta a criar, ou uma que já existe sem estes arquivos. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--env` `<name>` | `-e` | texto | `production` | não | R, M, WS, O, L, S | Ambiente a criar. Repita para criar mais de um. O primeiro vira o inventário padrão do `ansible.cfg`. |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano lista os arquivos. Com `--json`, `dryRun`, `name`, `path`, `environments` e `files`, com o conteúdo de cada um. Depois de criar, `project`, `created` e `log`.

#### Efeitos persistentes

Cria `ansible.cfg`, `.gitignore`, `playbooks/` e, por ambiente, `inventory/<ambiente>/hosts.yml` e `group_vars/all/vars.yml`. Registra o projeto em `~/.setupvibe/service.db`. Nunca troca um arquivo que existe.

#### Permissões

Escrita na pasta escolhida.

#### Recusas e exit codes

Pasta que já tem um destes arquivos, nome inválido ou em uso, ou fora de um terminal sem `--yes`: `USAGE` (2). Falha ao gravar: `CONFIG` (3), e nada fica pela metade. Projeto que sumiu durante o cadastro: `NOT_FOUND` (6). Confirmação recusada: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não cria a chave do ambiente, não roda `git init` e não cria máquinas. O próximo passo é `ansible host add`.

#### Exemplos

```powershell
{{bin}} ansible project init ~/infra --dry-run   # lista os arquivos que seriam criados
```

```powershell
{{bin}} ansible project init ~/infra   # cria com o ambiente production, depois de confirmar
```

```powershell
{{bin}} ansible project init ~/infra --env production --env staging --yes   # dois ambientes, sem perguntar
```

```powershell
{{bin}} ansible project init ~/infra --name servers --yes   # nome diferente da pasta
```

```powershell
{{bin}} ansible project init ~/infra --dry-run --json   # conteúdo de cada arquivo em JSON
```

### `{{bin}} ansible project list`

Lista os projetos registrados, com a pasta e os ambientes.

#### Sintaxe

```text
{{bin}} ansible project list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `ENVIRONMENTS`, `FOLDER` e `NOTE`, que avisa quando a pasta sumiu. `data.projects` traz `name`, `path`, `exists`, `environments`, `createdAt`, `readAt` e `keyExports`, a data da última cópia da chave de cada ambiente.

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura de `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Mostra só os projetos registrados nesta edição. Não procura pastas no disco.

#### Exemplos

```powershell
{{bin}} ansible project list   # tabela dos projetos
```

```powershell
{{bin}} ansible project list --json   # envelope JSON
```

```powershell
{{bin}} ansible project list --json | jq -r '.data.projects[].name'   # só os nomes
```

```powershell
{{bin}} ansible project list --json | jq '.data.projects[] | select(.exists == false)'   # projetos com a pasta sumida
```

```powershell
{{bin}} ansible project list --no-color   # sem cores
```

### `{{bin}} ansible project show`

Mostra o que um projeto tem: configuração, ambientes, playbooks, roles e coleções pedidas.

#### Sintaxe

```text
{{bin}} ansible project show <name> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

##### Opções

Nenhuma.

#### Saída

Uma linha por assunto e os avisos. `data.project` traz `name`, `path`, `exists`, `config`, `environments` (`name` e `sources`), `playbooks`, `roles`, `collections` e `warnings`.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto.

#### Recusas e exit codes

Projeto que não existe: `NOT_FOUND` (6), com os nomes registrados. Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Lê os arquivos, sem chamar o Ansible. As coleções são as pedidas no projeto, não as instaladas.

#### Exemplos

```powershell
{{bin}} ansible project show infra   # resumo do projeto
```

```powershell
{{bin}} ansible project show infra --json   # envelope JSON
```

```powershell
{{bin}} ansible project show infra --json | jq -r '.data.project.environments[].name'   # só os ambientes
```

```powershell
{{bin}} ansible project show infra --json | jq '.data.project.playbooks'   # só os playbooks
```

```powershell
{{bin}} ansible project show infra --json | jq '.data.project.warnings'   # só os avisos
```

### `{{bin}} ansible project remove`

Tira um projeto da lista. A pasta e as chaves ficam.

#### Sintaxe

```text
{{bin}} ansible project remove <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Diz o que ficou guardado e quantas execuções do histórico serão apagadas. `data` traz `name`, `keysKept` e, no plano, `dryRun`, `runsToRemove` e `steps`; depois de tirar, `removed`, `runsRemoved` e `log`.

#### Efeitos persistentes

Apaga o cadastro e o histórico de execuções do projeto em `~/.setupvibe/service.db`. Não apaga arquivos nem chaves: registrar a pasta de novo com o mesmo nome volta a usar as mesmas chaves.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe: `NOT_FOUND` (6). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Fora de um terminal sem `--yes`: `USAGE` (2). Confirmação recusada: `INTERRUPTED` (130). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Para apagar também uma chave, rode `ansible key remove` antes.

#### Exemplos

```powershell
{{bin}} ansible project remove infra --dry-run   # mostra o que fica guardado
```

```powershell
{{bin}} ansible project remove infra   # pergunta antes
```

```powershell
{{bin}} ansible project remove infra --yes   # sem perguntar
```

```powershell
{{bin}} ansible project remove infra --dry-run --json   # plano em JSON
```

```powershell
{{bin}} ansible project remove infra --yes --json   # resultado em JSON
```

### `{{bin}} ansible inventory`

Lê o inventário de um ambiente.

#### Sintaxe

```text
{{bin}} ansible inventory <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`show`).

#### Exemplos

```powershell
{{bin}} ansible inventory --help   # mostra o subcomando
```

```powershell
{{bin}} ansible inventory show   # único projeto e único ambiente
```

```powershell
{{bin}} ansible inventory show infra   # um projeto
```

```powershell
{{bin}} ansible inventory show infra --env staging   # outro ambiente
```

```powershell
{{bin}} ansible inventory show --json   # envelope JSON
```

### `{{bin}} ansible inventory show`

Mostra as máquinas, a árvore de grupos e os nomes dos segredos de um ambiente.

#### Sintaxe

```text
{{bin}} ansible inventory show [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Tabela com `MACHINE`, `ADDRESS`, `USER`, `PORT`, `GROUPS` e `NOTE`, os grupos e os segredos com o arquivo de cada um. `data` traz `project`, `environment`, `key` (`ok`, `missing`, `wrong`, `not-needed` ou `external`), `complete`, `groups`, `hosts`, `secrets`, `sources` e `warnings`. Nenhum valor de segredo aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Inventário que o Ansible não lê: `CONFIG` (3). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem a chave do ambiente, ou com a errada, mostra só o que está em texto aberto e avisa. Uma máquina marcada como `read only` vem de um arquivo que o SetupVibe não edita. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible inventory show   # único projeto e único ambiente
```

```powershell
{{bin}} ansible inventory show infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible inventory show --project infra --env staging   # o mesmo, só com options
```

```powershell
{{bin}} ansible inventory show infra --json   # envelope JSON
```

```powershell
{{bin}} ansible inventory show infra --json | jq -r '.data.hosts[].name'   # só os nomes das máquinas
```

### `{{bin}} ansible host`

Mostra, acrescenta, muda e remove máquinas de um ambiente.

#### Sintaxe

```text
{{bin}} ansible host <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`show`, `add`, `set`, `remove`).

#### Exemplos

```powershell
{{bin}} ansible host --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible host show web-01   # dados e variáveis de uma máquina
```

```powershell
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run   # plano de uma máquina nova
```

```powershell
{{bin}} ansible host set web-02 --port 2222 --dry-run   # plano de uma mudança
```

```powershell
{{bin}} ansible host remove web-02 --dry-run --json   # plano da remoção em JSON
```

### `{{bin}} ansible host show`

Mostra o endereço, os grupos e as variáveis em uso de uma máquina, cada uma com o arquivo de onde vem.

#### Sintaxe

```text
{{bin}} ansible host show <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Os dados e a tabela com `VARIABLE`, `VALUE` e `FROM`. Um segredo mostra o nome e `(secret)`. `data` traz `project`, `environment`, `key` e `host`, com `variables` (`name`, `value`, `secret`, `file` e `line`).

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Lê os arquivos do projeto, sem conectar na máquina. Para dados do sistema dela, use `ansible facts`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible host show web-01   # único projeto e único ambiente
```

```powershell
{{bin}} ansible host show web-01 --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible host show web-01 --json   # envelope JSON
```

```powershell
{{bin}} ansible host show web-01 --json | jq '.data.host.groups'   # só os grupos
```

```powershell
{{bin}} ansible host show web-01 --json | jq '.data.host.variables[] | {name, file, line}'   # de onde vem cada variável
```

### `{{bin}} ansible host add`

Acrescenta uma máquina ao arquivo de inventário.

#### Sintaxe

```text
{{bin}} ansible host add <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e recebe a máquina. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Máquina que já existe, endereço, conta ou porta inválidos, ou inventário que só pode ser lido: `USAGE` (2). Grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não cria o servidor nem testa o acesso: depois, rode `ansible ping`. O grupo precisa existir antes; crie com `ansible group add`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --yes   # grava sem perguntar
```

```powershell
{{bin}} ansible host add db-01 --address 10.0.0.21 --port 2222   # fora de grupos, com outra porta
```

```powershell
{{bin}} ansible host add app-01 --address 10.0.0.31 --group web --group app --env production --yes   # em dois grupos
```

```powershell
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run --json   # plano em JSON, com o digest
```

### `{{bin}} ansible host set`

Muda o endereço, a conta, a porta ou os grupos de uma máquina.

#### Sintaxe

```text
{{bin}} ansible host set <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que também passa a ter a máquina. Repita para usar mais de um. |
| `--remove-group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo de onde a máquina sai. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nada para mudar, valor inválido, máquina sem nenhum grupo no fim ou escrita como uma faixa, como `web-[01:10]`: `USAGE` (2). Máquina ou grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Muda só o inventário. O servidor não é alterado. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible host set web-01 --address 10.0.0.15 --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible host set web-01 --address 10.0.0.15 --yes   # grava sem perguntar
```

```powershell
{{bin}} ansible host set web-01 --user deploy --port 2222   # conta e porta
```

```powershell
{{bin}} ansible host set web-01 --group app --remove-group web --yes   # troca de grupo
```

```powershell
{{bin}} ansible host set web-01 --port 22 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible host remove`

Tira uma máquina de todos os grupos do inventário.

#### Sintaxe

```text
{{bin}} ansible host remove <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`. Os arquivos dela em `host_vars` ficam, e o plano os cita.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Máquina escrita como uma faixa ou num arquivo que só pode ser lido: `USAGE` (2). Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O servidor continua ligado e como está. Apague os arquivos de `host_vars` à mão, se nada mais os usa. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible host remove web-02 --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible host remove web-02   # pergunta antes
```

```powershell
{{bin}} ansible host remove web-02 --yes   # sem perguntar
```

```powershell
{{bin}} ansible host remove web-02 --project infra --env staging --yes   # em outro ambiente
```

```powershell
{{bin}} ansible host remove web-02 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group`

Cria e remove grupos de um ambiente.

#### Sintaxe

```text
{{bin}} ansible group <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`add`, `remove`).

#### Exemplos

```powershell
{{bin}} ansible group --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible group add web --dry-run   # plano de um grupo novo
```

```powershell
{{bin}} ansible group add web --yes   # cria sem perguntar
```

```powershell
{{bin}} ansible group remove web --dry-run   # plano da remoção
```

```powershell
{{bin}} ansible group add web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group add`

Cria um grupo vazio no arquivo de inventário.

#### Sintaxe

```text
{{bin}} ansible group add <group> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--parent` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e passa a conter o novo. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nome inválido, grupo que já existe ou inventário que só pode ser lido: `USAGE` (2). `--parent` que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O nome não aceita hífen, por regra do próprio Ansible. Para pôr máquinas no grupo, use `ansible host add` ou `ansible host set`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible group add web --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible group add web --yes   # grava sem perguntar
```

```powershell
{{bin}} ansible group add web_cache --parent web --yes   # dentro de outro grupo
```

```powershell
{{bin}} ansible group add db --project infra --env staging   # em outro ambiente
```

```powershell
{{bin}} ansible group add web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group remove`

Remove um grupo que está sem máquinas e sem outros grupos.

#### Sintaxe

```text
{{bin}} ansible group remove <group> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`. Os arquivos dele em `group_vars` ficam.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Grupo com máquinas ou com outros grupos, ou os grupos `all` e `ungrouped`: `USAGE` (2). Grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não remove as máquinas do grupo por você: tire uma a uma com `ansible host set --remove-group`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible group remove web --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible group remove web   # pergunta antes
```

```powershell
{{bin}} ansible group remove web --yes   # sem perguntar
```

```powershell
{{bin}} ansible group remove web --project infra --env staging --yes   # em outro ambiente
```

```powershell
{{bin}} ansible group remove web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var`

Define e remove variáveis abertas de um ambiente, de um grupo ou de uma máquina.

#### Sintaxe

```text
{{bin}} ansible var <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`set`, `remove`). O valor fica em texto aberto no projeto. Para uma senha, use `ansible secret`.

#### Exemplos

```powershell
{{bin}} ansible var --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --dry-run   # plano para um grupo
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --yes   # grava sem perguntar
```

```powershell
{{bin}} ansible var remove http_port --group web --dry-run   # plano da remoção
```

```powershell
{{bin}} ansible var set timezone UTC --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var set`

Define uma variável aberta, no arquivo onde ela já está ou em `group_vars` e `host_vars`.

#### Sintaxe

```text
{{bin}} ansible var set <name> [value] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável: letras, números e sublinhado. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Valor. Se começa com hífen, vai depois de `--`, com as options antes. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value` `<value>` | – | texto | – | não | R, M, WS, O, L, S | O valor, no lugar do argumento. Escreva `--value=<valor>` quando ele começa com hífen. |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nome que parece de um segredo, como `db_password`, valor que repete um segredo do projeto, valor ausente ou dado duas vezes: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Números, `true` e `false` são gravados com o tipo deles, e o resto, como texto. Listas e mapas são escritos à mão no arquivo. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible var set http_port 8080 --group web --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --yes   # para um grupo
```

```powershell
{{bin}} ansible var set timezone UTC --yes   # para todas as máquinas
```

```powershell
{{bin}} ansible var set ansible_ssh_common_args "--value=-o ProxyJump=jump.example.com" --host web-01 --yes   # valor que começa com hífen
```

```powershell
{{bin}} ansible var set http_port 8080 --host web-01 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var remove`

Remove uma variável aberta de um ambiente, de um grupo ou de uma máquina.

#### Sintaxe

```text
{{bin}} ansible var remove <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Variável cifrada, que sai por `ansible secret remove`: `USAGE` (2). Variável que não existe neste alcance: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Remove só do alcance pedido. Não procura os playbooks que usam a variável. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible var remove http_port --group web --dry-run   # mostra a diferença no arquivo
```

```powershell
{{bin}} ansible var remove http_port --group web --yes   # de um grupo
```

```powershell
{{bin}} ansible var remove http_port --host web-01 --yes   # de uma máquina
```

```powershell
{{bin}} ansible var remove timezone   # do ambiente todo, com pergunta
```

```powershell
{{bin}} ansible var remove http_port --group web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret`

Cria, muda, lista, remove, procura e cifra os segredos de um ambiente.

#### Sintaxe

```text
{{bin}} ansible secret <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `show`, `set`, `generate`, `remove`, `scan`, `protect`). Gravar um segredo exige a chave do ambiente: crie com `ansible key generate`.

#### Exemplos

```powershell
{{bin}} ansible secret --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible secret list   # nomes dos segredos
```

```powershell
{{bin}} ansible secret generate db_password --dry-run   # plano de um segredo aleatório
```

```powershell
{{bin}} ansible secret set --as become --host web-01   # senha do sudo, em campo escondido
```

```powershell
{{bin}} ansible secret scan --json   # senhas abertas, em JSON
```

### `{{bin}} ansible secret list`

Lista os segredos de um ambiente, sem os valores.

#### Sintaxe

```text
{{bin}} ansible secret list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Tabela com `SECRET`, `SCOPE`, `FILE`, `USED IN` e `MISSING IN`, os ambientes que não têm o segredo. `data` traz `project`, `environment`, `key` e `secrets` (`name`, `variable`, `scope`, `file`, `kind`, `opened`, `usedIn`, `missingIn` e `unknownIn`).

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). `--group` com `--host`: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem a chave do ambiente, traz só os nomes que os arquivos abertos citam.

#### Exemplos

```powershell
{{bin}} ansible secret list   # único projeto e único ambiente
```

```powershell
{{bin}} ansible secret list --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible secret list --group web   # só de um grupo
```

```powershell
{{bin}} ansible secret list --json   # envelope JSON
```

```powershell
{{bin}} ansible secret list --json | jq '.data.secrets[] | select(.missingIn != [])'   # os que faltam em outro ambiente
```

### `{{bin}} ansible secret show`

Mostra o valor aberto de um segredo, só num terminal e com `--reveal`.

#### Sintaxe

```text
{{bin}} ansible secret show [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | sim | R, M, WS, O, L, S | Confirma que o valor pode aparecer na tela. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Só o valor, na tela. Nada vai para o registro.

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Sem `--reveal`, com `--json` ou com a saída indo para um arquivo ou outro programa: `USAGE` (2). Segredo que não existe neste alcance: `NOT_FOUND` (6), com os alcances que o têm. Ambiente sem a chave certa: `CREDENTIALS` (4). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não existe na web nem no MCP: o valor aparece só no terminal desta máquina.

#### Exemplos

```powershell
{{bin}} ansible secret show db_password --reveal   # segredo do ambiente todo
```

```powershell
{{bin}} ansible secret show db_password --project infra --env production --reveal   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible secret show api_token --group web --reveal   # segredo de um grupo
```

```powershell
{{bin}} ansible secret show --as become --host web-01 --reveal   # senha do sudo de uma máquina
```

```powershell
{{bin}} ansible secret show db_password --reveal --json   # sai com 2: o valor não vai para JSON
```

### `{{bin}} ansible secret set`

Cria um segredo ou troca o valor dele, cifrado com a chave do ambiente.

#### Sintaxe

```text
{{bin}} ansible secret set [name] [value] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Sempre recusado, porque outros programas veriam a senha. Existe para explicar o caminho certo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim, e um texto de várias mantém todas. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O valor nunca aparece: no lugar dele vem `(secret)`. O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data.name` traz o nome do segredo, e cada arquivo diz se é cifrado, em `encrypted`.

#### Efeitos persistentes

Grava `vault_<nome>` no `vault.yml` do alcance, cifrado, e cita a variável no `vars.yml` ao lado. Se o segredo já está em outro lugar do projeto, muda lá. Os outros segredos mantêm o valor. Grava um registro sem o valor.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Valor escrito como argumento, vazio ou digitado diferente na segunda vez: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Muda o valor guardado no projeto. A senha no servidor ou no serviço continua a mesma até você trocá-la lá. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible secret set db_password   # pede o valor duas vezes, em campo escondido
```

```powershell
{{bin}} ansible secret set --as become --host web-01   # senha do sudo de uma máquina
```

```powershell
{{bin}} ansible secret set db_password --dry-run   # plano, sem pedir o valor
```

```powershell
{{bin}} ansible secret set api_token --group web --dry-run   # plano para um grupo
```

```powershell
{{bin}} ansible secret set db_password --env staging --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret generate`

Cria um segredo com um valor aleatório, gravado sem aparecer.

#### Sintaxe

```text
{{bin}} ansible secret generate [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--length` `<number>` | – | inteiro de 12 a 512 | `32` | não | R, M, WS, O, L, S | Quantas letras e números. |
| `--replace` | – | flag | `false` | não | R, M, WS, O, L, S | Troca o valor de um segredo que já existe. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name` e `length`, e nunca o valor.

#### Efeitos persistentes

Grava como `ansible secret set`: o valor cifrado no `vault.yml` do alcance e a citação no `vars.yml`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Segredo que já existe, sem `--replace`, ou tamanho fora do limite: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não muda a senha no serviço que a usa. Para ver o valor, use `ansible secret show --reveal`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible secret generate db_password --dry-run   # mostra os arquivos que mudam
```

```powershell
{{bin}} ansible secret generate db_password --yes   # 32 caracteres
```

```powershell
{{bin}} ansible secret generate db_password --length 64 --env production --yes   # outro tamanho
```

```powershell
{{bin}} ansible secret generate db_password --replace --yes   # troca o valor atual
```

```powershell
{{bin}} ansible secret generate api_token --group web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret remove`

Remove um segredo e a variável que o cita.

#### Sintaxe

```text
{{bin}} ansible secret remove [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--allow-in-use` | – | flag | `false` | não | R, M, WS, O, L, S | Remove mesmo com lugares que ainda o usam. Eles deixam de funcionar. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name` e `usedIn`, os lugares que o usam.

#### Efeitos persistentes

Tira o valor do arquivo cifrado e a citação do `vars.yml`. Os outros segredos mantêm o valor.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Segredo em uso, sem `--allow-in-use`: `USAGE` (2), com os lugares. Segredo que não existe neste alcance: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O valor removido só volta pelo histórico do Git, com a chave daquela época. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible secret remove db_password --dry-run   # mostra os arquivos e os usos
```

```powershell
{{bin}} ansible secret remove db_password --yes   # recusa se estiver em uso
```

```powershell
{{bin}} ansible secret remove db_password --group web --yes   # de um grupo
```

```powershell
{{bin}} ansible secret remove db_password --allow-in-use --yes   # mesmo em uso
```

```powershell
{{bin}} ansible secret remove db_password --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret scan`

Procura senhas, tokens e chaves privadas em texto aberto nos arquivos de um projeto.

#### Sintaxe

```text
{{bin}} ansible secret scan [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `PLACE`, `NAME`, `REASON` e `IN GIT`, que diz se o valor já está no histórico do Git. `data` traz `project`, `findings` (`file`, `line`, `name`, `reason`, `value`, sempre `(secret)`, `environment` e `inGit`) e `warnings`. O valor não aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Encontrar um valor aberto não é erro: o comando sai com 0, e um script lê `findings`. A procura usa nomes e formatos conhecidos, então pode deixar passar um valor com nome comum.

#### Exemplos

```powershell
{{bin}} ansible secret scan   # único projeto
```

```powershell
{{bin}} ansible secret scan infra   # um projeto
```

```powershell
{{bin}} ansible secret scan --project infra   # o mesmo, com option
```

```powershell
{{bin}} ansible secret scan infra --json   # envelope JSON
```

```powershell
{{bin}} ansible secret scan infra --json | jq '.data.findings | length'   # quantos valores abertos
```

### `{{bin}} ansible secret protect`

Leva um valor aberto para o arquivo cifrado do ambiente e deixa a citação no lugar.

#### Sintaxe

```text
{{bin}} ansible secret protect <name> --file <path> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável no arquivo, como `ansible secret scan` mostra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo com o valor aberto, a partir da pasta do projeto ou do ambiente. |
| `--line` `<number>` | – | número da linha | – | não | R, M, WS, O, L, S | Linha do nome, quando ele aparece mais de uma vez no arquivo. |
| `--to` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo. Sem ela, vale o da variável. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que recebe o segredo, quando o arquivo não é de um grupo nem de uma máquina, como o de uma role. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina que recebe o segredo, no mesmo caso. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name`, `file`, `line` e `inGit`.

#### Efeitos persistentes

Tira o valor do arquivo aberto, põe a citação no lugar e grava o valor cifrado no `vault.yml` do alcance.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Sem `--file`, nome repetido sem `--line`, valor já cifrado, segredo com o mesmo nome ou arquivo que não é de variáveis: `USAGE` (2). Arquivo ou valor que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Um valor que já foi para o Git continua no histórico dele. Troque a senha no serviço e grave a nova com `ansible secret set`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run   # mostra os dois arquivos
```

```powershell
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --env production --yes   # caminho a partir do ambiente
```

```powershell
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --line 4 --to smtp_password --yes   # escolhe a linha e o nome
```

```powershell
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --to smtp_password --group web --dry-run   # valor de uma role, para um grupo
```

```powershell
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --dry-run --json   # plano em JSON
```

### `{{bin}} ansible playbook`

Lista, inspeciona, confere a sintaxe, simula, executa, repete e cancela playbooks Ansible do projeto.

#### Sintaxe

```bash
{{bin}} ansible playbook <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

Nenhum. A ajuda apenas lê a árvore de comandos, sem conectar nas máquinas nem alterar nada.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `show`, `syntax`, `simulate`, `run`, `retry` ou `cancel`). Não edita o texto de um playbook nem agenda execuções.

#### Exemplos

```bash
{{bin}} ansible playbook --help   # mostra os subcomandos de playbook
```

```bash
{{bin}} ansible playbook list --project infra   # lista os playbooks do projeto
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # confere a sintaxe sem conectar
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # mostra o plano da simulação
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --yes   # executa com diferenças
```

### `{{bin}} ansible playbook list`

Lista os playbooks de um projeto com os plays e o alvo de cada um, lendo apenas os arquivos YAML.

#### Sintaxe

```bash
{{bin}} ansible playbook list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `FILE`, `PLAYS`, `TARGET` e `ERROR`. Arquivos YAML inválidos aparecem na lista com o erro na coluna `ERROR`. `data` traz `project` e `playbooks` (`file`, `plays` com `name`, `hosts` ou `importPlaybook`, e `error`).

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto. Anota no SetupVibe a data da última leitura do projeto.

#### Permissões

Leitura da pasta do projeto pela conta atual. Não precisa do Ansible instalado.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem informar o nome: `USAGE` (2), com os nomes. Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Procura arquivos `.yml` e `.yaml` na raiz do projeto e até 3 níveis dentro de `playbooks/`. Arquivos de tarefas dentro de `roles/`, `tasks/`, `group_vars/` e `host_vars/` ficam de fora.

#### Exemplos

```bash
{{bin}} ansible playbook list   # único projeto registrado
```

```bash
{{bin}} ansible playbook list infra   # projeto por argumento
```

```bash
{{bin}} ansible playbook list --project infra   # projeto por option
```

```bash
{{bin}} ansible playbook list --json   # lista em JSON
```

```bash
{{bin}} ansible playbook list infra --json | jq '.data.playbooks[].file'   # apenas os caminhos
```

### `{{bin}} ansible playbook show`

Mostra as máquinas alcançadas, as tarefas em ordem e as tags de um playbook, usando `--list-hosts`, `--list-tasks` e `--list-tags`.

#### Sintaxe

```bash
{{bin}} ansible playbook show <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto, como `playbooks/site.yml`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Resumo com o arquivo, o projeto, o ambiente, as máquinas alcançadas, as tags e a tabela `PLAY`, `TASK` e `TAGS`. `data` traz `project`, `environment`, `file`, `hosts`, `tasks` (`play`, `name`, `tags`), `tags` e `warnings`.

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto. Anota no SetupVibe a data da última leitura do projeto.

#### Permissões

Leitura da pasta do projeto, do cofre do SetupVibe e do `ansible-playbook` instalado.

#### Recusas e exit codes

Caminho que começa com hífen ou aponta para fora da pasta real do projeto (inclusive por link): `USAGE` (2). Playbook, projeto, ambiente ou `ansible-playbook` ausente: `NOT_FOUND` (6). Mais de um projeto sem `--project` ou mais de um ambiente sem `--env`: `USAGE` (2). Erro de sintaxe ou de inventário no Ansible: `CONFIG` (3). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Sem permissão num arquivo do projeto: `PERMISSION` (7).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Avalia o inventário do ambiente escolhido sem abrir SSH. Tarefas incluídas dinamicamente só em tempo de execução podem não aparecer em `--list-tasks`.

#### Exemplos

```bash
{{bin}} ansible playbook show playbooks/site.yml   # único projeto e ambiente
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --project infra --environment production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --env staging   # outro ambiente
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json   # detalhe completo em JSON
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json | jq '.data.hosts'   # lista de máquinas alcançadas
```

### `{{bin}} ansible playbook syntax`

Confere a sintaxe de um playbook com `ansible-playbook --syntax-check`, sem conectar em nenhuma máquina.

#### Sintaxe

```bash
{{bin}} ansible playbook syntax <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Confirma `syntax is valid.` quando o arquivo está certo; quando há erro, mostra o arquivo, a linha, a coluna (se disponível) e a causa. `data` traz `project`, `file`, `valid`, `line`, `column` e `cause`.

#### Efeitos persistentes

Nenhum. Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto.

#### Permissões

Leitura da pasta do projeto, do cofre do SetupVibe e do `ansible-playbook` instalado.

#### Recusas e exit codes

Erro de sintaxe no playbook: `CONFIG` (3), com arquivo, linha e causa. Caminho fora da pasta do projeto ou iniciado com hífen: `USAGE` (2). Playbook, projeto, ambiente ou `ansible-playbook` ausente: `NOT_FOUND` (6). Cofre ilegível: `CREDENTIALS` (4). Sem permissão de leitura: `PERMISSION` (7).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Valida apenas a sintaxe YAML e a estrutura do playbook segundo o `ansible-playbook --syntax-check`. Não testa se os comandos dentro das tarefas funcionam nos servidores nem confere as regras do `ansible-lint`: para isso, use `ansible lint run`.

#### Exemplos

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # único projeto e ambiente
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra   # projeto escolhido
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra --env production   # projeto e ambiente
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json   # resultado em JSON
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json | jq '.data.valid'   # apenas verdadeiro ou falso
```

### `{{bin}} ansible playbook simulate`

Executa um playbook em modo de simulação com diferenças (`--check --diff`), mostrando por máquina o que mudaria sem aplicar alterações.

#### Sintaxe

```bash
{{bin}} ansible playbook simulate <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag. Repita para informar mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag. Repita para informar mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra enviada em JSON. Repita para mais de uma. Recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa a simulação na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano (máquinas, tarefas, tags, variáveis e avisos) sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar quando há tarefa com `check_mode` desligado. |

#### Saída

Com `--dry-run`, mostra o plano sem conectar; `data` traz `dryRun` e `plan`. Na simulação, imprime cada play, tarefa e resultado por máquina ao vivo (`ok`, `changed`, `failed`, `unreachable` ou `skipped`) e o resumo final com o identificador `Run <id>`. `data` traz `id`, `kind` (`simulate`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`. Qualquer valor de segredo aparece mascarado como `(secret)`.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem grava histórico. Sem `--dry-run`, conecta nas máquinas por SSH em modo `--check --diff` e não aplica mudanças nelas, salvo em tarefas que desligam `check_mode` explicitamente (nesse caso o plano avisa e exige confirmação). Não altera arquivos do projeto. Grava a execução no histórico (`~/.setupvibe/service.db`) e o callback interno em `~/.setupvibe/ansible/callbacks/`.

#### Permissões

Acesso por SSH às máquinas do ambiente, `ansible-playbook` instalado e leitura do cofre do SetupVibe.

#### Recusas e exit codes

Opções inválidas, playbook interativo (`vars_prompt` ou `pause` sem duração), segredo em `--var`, arquivo alterado após o plano, ou confirmação exigida (tarefa com `check_mode` desligado) sem `--yes` fora de um terminal: `USAGE` (2). Falha de tarefa, máquina inalcançável ou tempo esgotado (`--timeout`): `NETWORK_OR_API` (5), com o resultado das demais máquinas. Playbook, projeto, ambiente, Ansible ausente ou nenhuma máquina alcançada pelo `--limit`: `NOT_FOUND` (6). Erro de sintaxe ou configuração do projeto: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Cancelado por `Ctrl+C`, `ansible playbook cancel` ou confirmação recusada: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Simular depende do suporte de cada módulo do Ansible ao `check_mode`: tarefas com `check_mode: false` realmente rodam nas máquinas, por isso exigem confirmação. Funciona só com o `ansible-core`, sem exigir a coleção `ansible.posix`.

#### Exemplos

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # vê o plano sem conectar
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --project infra --env production   # simula com diferenças
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --limit web-01 --tag nginx   # limita máquina e tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --var app_version=2.1.0 --skip-tag slow   # passa variável extra e pula tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --yes --json   # simula com saída em JSON
```

### `{{bin}} ansible playbook run`

Executa um playbook nas máquinas do ambiente com andamento ao vivo por máquina e registro no histórico.

#### Sintaxe

```bash
{{bin}} ansible playbook run <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--diff` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra as diferenças de arquivo durante a execução. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag. Repita para informar mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag. Repita para informar mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra enviada em JSON. Repita para mais de uma. Recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa a execução na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano completo sem conectar nem aplicar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano; `data` traz `dryRun` e `plan`. Ao executar, transmite um evento por máquina e tarefa ao vivo e exibe o resumo por máquina ao final (as que falharam primeiro, com a tarefa e a causa) seguido de `Run <id>`. `data` traz `id`, `kind` (`run`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`. Valores de segredos e chaves saem sempre mascarados.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar e executar, conecta por SSH e aplica as mudanças descritas no playbook nas máquinas alcançadas. Não altera nenhum arquivo na pasta do projeto. Grava a execução e os eventos mascarados em `~/.setupvibe/service.db` e mantém o callback em `~/.setupvibe/ansible/callbacks/`.

#### Permissões

Acesso por SSH (e privilégios configurados no playbook, como `become`) nas máquinas alcançadas, `ansible-playbook` instalado e acesso ao cofre do SetupVibe.

#### Recusas e exit codes

Sem `--yes` fora de um terminal (devolve o plano em `data.plan`), opção inválida, segredo em `--var`, playbook interativo (`vars_prompt` ou `pause` sem duração) ou arquivo modificado depois do plano: `USAGE` (2). Uma ou mais máquinas com falha, inalcançáveis ou tempo esgotado (`--timeout`): `NETWORK_OR_API` (5), preservando o relato das demais. Playbook, projeto, ambiente, Ansible ausente ou nenhuma máquina alcançada: `NOT_FOUND` (6). Erro de sintaxe ou configuração: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada, `Ctrl+C` ou `ansible playbook cancel`: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sempre exige confirmação (ou `--yes`). Tarefas em laço (`loop`) emitem um evento por tarefa e máquina. Tarefas com `no_log` ocultam o resultado. Se o playbook falhar em parte das máquinas, use `ansible playbook retry <id>` para repetir só nelas.

#### Exemplos

```bash
{{bin}} ansible playbook run playbooks/site.yml --dry-run   # confere o plano antes de executar
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --project infra --env production --yes   # executa sem perguntar
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --limit web-01 --yes   # mostra diferenças em uma máquina
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --tag deploy --var release=2026-12 --timeout 1800 --yes   # filtra tag, passa variável e ajusta timeout
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --start-at "Reload nginx" --yes --json   # retoma numa tarefa específica em JSON
```

### `{{bin}} ansible playbook retry`

Repete uma execução anterior de playbook apenas nas máquinas que falharam ou ficaram inalcançáveis, reutilizando as mesmas opções.

#### Sintaxe

```bash
{{bin}} ansible playbook retry <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Novo tempo máximo em segundos; sem ele, usa o da execução original. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano com as máquinas selecionadas e avisos, sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano com `Retry of: <id>` e avisos caso o playbook tenha mudado ou alguma máquina tenha saído do inventário. Na execução, transmite o andamento ao vivo e o resumo final. `data` traz o mesmo formato de `ansible playbook run`, com `parentRunId` apontando para a execução original.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar, conecta por SSH apenas nas máquinas que falharam ou ficaram inalcançáveis (ou no limite original, se a execução foi `interrupted`) e aplica as mudanças se a execução original era `run` (ou simula, se era `simulate`). Grava uma nova linha no histórico ligada por `parentRunId`.

#### Permissões

As mesmas de `ansible playbook run` ou `ansible playbook simulate`, conforme o tipo da execução original.

#### Recusas e exit codes

Execução original sem falhas (exceto `interrupted`), execução do tipo `adhoc`, `--timeout` inválido ou sem `--yes` fora de um terminal: `USAGE` (2). Execução não encontrada, projeto/ambiente/playbook ausente ou todas as máquinas que falharam removidas do inventário: `NOT_FOUND` (6). Nova falha de tarefa, máquina inalcançável ou tempo esgotado: `NETWORK_OR_API` (5). Erro de configuração ou banco ilegível: `CONFIG` (3). Cofre ilegível: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada ou cancelamento: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Vale apenas para execuções de playbook (`run` e `simulate`), não para `ansible adhoc`. Se o arquivo do playbook mudou desde a execução original, o plano avisa; máquinas removidas do inventário ficam de fora com aviso.

#### Exemplos

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run   # vê quais máquinas serão repetidas
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes   # repete sem perguntar
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --timeout 1800 --yes   # repete com timeout menor
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run --json   # plano da repetição em JSON
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes --json   # resultado completo em JSON
```

### `{{bin}} ansible playbook cancel`

Cancela uma execução do Ansible em andamento nesta máquina, verificando antes se o processo ainda é o dela.

#### Sintaxe

```bash
{{bin}} ansible playbook cancel <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

Nenhuma.

#### Saída

Informa se a execução foi cancelada (`Cancelled execution <id>.`), se o sinal foi enviado e ela ainda está encerrando, ou se já havia terminado (`has already finished`). `data` traz `id`, `status`, `alreadyFinished` e `signaled`.

#### Efeitos persistentes

Não conecta nas máquinas por SSH. Envia `SIGINT` ao processo local da execução em andamento (com escalonamento para `SIGTERM` no executor se não sair no prazo) e a execução passa ao estado `cancelled` no histórico, preservando os eventos já registrados. O que já mudou nos servidores antes do cancelamento não é desfeito.

#### Permissões

Permissão do sistema para enviar sinal ao processo da execução (mesma conta que a iniciou) e acesso ao `~/.setupvibe/service.db`.

#### Recusas e exit codes

Execução não encontrada no histórico: `NOT_FOUND` (6). Argumento ausente ou inválido: `USAGE` (2). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Só cancela execuções iniciadas nesta mesma máquina. Confere tanto o PID quanto o carimbo de início do processo para nunca sinalizar um processo diferente. Se a execução já terminou, responde sem tocar em nenhum processo.

#### Exemplos

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001   # cancela a execução em andamento
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json   # retorna o estado em JSON
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --no-color   # saída sem cores ANSI
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.status'   # consulta apenas o estado final
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.alreadyFinished'   # verifica se já tinha terminado
```

### `{{bin}} ansible adhoc`

Executa um módulo avulso do Ansible num padrão de máquinas ou grupos, com plano, confirmação, andamento por máquina e histórico.

#### Sintaxe

```bash
{{bin}} ansible adhoc <target> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | máquinas ou grupos | – | sim | R, M, WS, O, L, S | Padrão de alvo do inventário, como `all`, `web` ou `web-01`. Recusa `@arquivo` e hífen inicial. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--module` `<module>` | `-m` | texto | `command` | não | R, M, WS, O, L, S | Módulo do Ansible a executar, como `command`, `service` ou `ansible.builtin.ping`. |
| `--args` `<args>` | `-a` | texto | – | não | R, M, WS, O, L, S | Argumentos passados ao módulo. Segredos e cabeçalhos de autenticação são recusados. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o módulo, os argumentos e as máquinas alcançadas sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano com as máquinas alcançadas; `data` traz `dryRun` e `plan`. Na execução, imprime a saída mascarada por máquina ao vivo e o resumo final com `Run <id>`. `data` traz `id`, `kind` (`adhoc`), `status`, `project`, `environment`, `target` (nome do módulo), `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar, conecta por SSH nas máquinas alcançadas e executa o módulo pedido, o que pode alterar as máquinas conforme o módulo e os argumentos. Não altera arquivos do projeto. Grava a execução no histórico em `~/.setupvibe/service.db`.

#### Permissões

Acesso por SSH às máquinas do alvo, binário `ansible` instalado e leitura do cofre do SetupVibe.

#### Recusas e exit codes

Alvo inválido (`@arquivo` ou iniciado com hífen), nome de módulo inválido, segredo em `--args`, `--timeout` fora da faixa ou sem `--yes` fora de um terminal: `USAGE` (2). Projeto, ambiente, `ansible` ausente ou nenhuma máquina alcançada pelo alvo: `NOT_FOUND` (6). Falha em máquina, inalcançável ou tempo esgotado: `NETWORK_OR_API` (5). Erro de inventário ou configuração: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada ou cancelamento: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não aceita `ansible playbook retry`. Qualquer valor que pareça segredo em `--args` (senha, token, chave privada ou `Authorization: Bearer`) é recusado sem repetir o valor: guarde segredos com `ansible secret set` e use um playbook.

#### Exemplos

```bash
{{bin}} ansible adhoc web --args uptime --dry-run   # mostra o plano sem conectar
```

```bash
{{bin}} ansible adhoc web --args uptime --yes   # executa uptime no grupo web
```

```bash
{{bin}} ansible adhoc web-01 --module service --args "name=nginx state=restarted" --yes   # reinicia serviço em uma máquina
```

```bash
{{bin}} ansible adhoc all --project infra --env production --args "df -h" --timeout 300 --yes   # checa disco em todo o ambiente
```

```bash
{{bin}} ansible adhoc web --args "uname -r" --yes --json   # saída estruturada em JSON
```

### `{{bin}} ansible history`

Lista e consulta o histórico de execuções do Ansible gravado no SetupVibe.

#### Sintaxe

```bash
{{bin}} ansible history <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

Nenhum. Apenas lê a árvore de comandos, sem conectar nas máquinas nem alterar nada.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list` ou `show`). Cada projeto guarda as 200 execuções mais novas; ao remover o projeto com `ansible project remove`, o histórico dele é apagado.

#### Exemplos

```bash
{{bin}} ansible history --help   # mostra os subcomandos do histórico
```

```bash
{{bin}} ansible history list   # lista as execuções mais recentes
```

```bash
{{bin}} ansible history list --project infra --status failed   # filtra falhas de um projeto
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detalhe de uma execução
```

```bash
{{bin}} ansible history list --json   # lista o histórico em JSON
```

### `{{bin}} ansible history list`

Lista as execuções gravadas do Ansible, das mais novas para as mais antigas, com filtro por projeto, estado e limite.

#### Sintaxe

```bash
{{bin}} ansible history list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Filtra pelo nome do projeto. |
| `--status` `<status>` | – | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`, `interrupted` | – | não | R, M, WS, O, L, S | Filtra pelo estado da execução. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Número máximo de execuções mostradas. |

#### Saída

Tabela com `ID`, `PROJECT`, `ENV`, `KIND`, `TARGET`, `STATUS`, `ACTOR` e `STARTED`. `data` traz `runs` com o resumo de cada execução (sem a lista completa de eventos).

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas. Apenas lê `~/.setupvibe/service.db`; se uma execução marcada como `running` tiver o processo morto, atualiza o estado dela para `interrupted`.

#### Permissões

Leitura e escrita no banco `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

`--status` fora da lista ou `--limit` que não é inteiro positivo: `USAGE` (2). Banco de estado ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Retém no máximo 200 execuções por projeto. Sem execuções gravadas, informa que ainda não há registro e sai com 0.

#### Exemplos

```bash
{{bin}} ansible history list   # até 50 execuções mais novas
```

```bash
{{bin}} ansible history list --project infra   # apenas do projeto infra
```

```bash
{{bin}} ansible history list --status failed   # apenas execuções com falha
```

```bash
{{bin}} ansible history list --project infra --limit 10   # dez mais novas do projeto
```

```bash
{{bin}} ansible history list --json | jq '.data.runs[] | {id, target, status}'   # resumo em JSON
```

### `{{bin}} ansible history show`

Mostra os detalhes, os totais por máquina e os eventos mascarados de uma execução do histórico.

#### Sintaxe

```bash
{{bin}} ansible history show <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

Nenhuma.

#### Saída

Cabeçalho com identificador, estado, tipo (`run`, `simulate` ou `adhoc`), projeto, ambiente, alvo, autor, início, fim, `Retry of` (se for repetição) e a tabela por máquina (`MACHINE`, `STATUS`, `OK`, `CHANGED`, `FAILED`, `UNREACHABLE`, `SKIPPED`). `data` traz `run` com todos os metadados, `options`, `hosts`, `events` mascarados e `eventsTruncated`.

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas. Apenas lê `~/.setupvibe/service.db`; se o processo de uma execução `running` já morreu, marca-a como `interrupted`.

#### Permissões

Acesso ao banco `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

Execução não encontrada: `NOT_FOUND` (6). Identificador ausente: `USAGE` (2). Banco de estado ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Cada execução guarda até 1000 eventos (priorizando falhas e o resumo final) e até 4096 caracteres por campo de texto; quando há corte, `eventsTruncated` fica `true` e aparece um aviso. Segredos nunca aparecem nos eventos.

#### Exemplos

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detalhe em texto
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json   # detalhe e eventos em JSON
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --no-color   # saída sem cores ANSI
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.hosts'   # totais por máquina
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.events[] | select(.status == "failed")'   # apenas eventos de falha
```

### `{{bin}} ansible galaxy`

Lista, instala, atualiza e remove as roles e as coleções de um projeto, pelo Ansible Galaxy.

#### Sintaxe

```text
{{bin}} ansible galaxy <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `install`, `upgrade`, `remove`). Instala só o que `requirements.yml` pede. Para ter algo novo, acrescente ao arquivo primeiro.

#### Exemplos

```powershell
{{bin}} ansible galaxy --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible galaxy list infra   # o que está instalado e o que falta
```

```powershell
{{bin}} ansible galaxy install --project infra --dry-run   # plano da instalação
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plano da atualização
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # pastas que seriam apagadas
```

### `{{bin}} ansible galaxy list`

Mostra as roles e as coleções que o Ansible encontra a partir do projeto, com versão, pasta e origem, e o que `requirements.yml` pede e ainda falta.

#### Sintaxe

```text
{{bin}} ansible galaxy list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `KIND`, `NAME`, `VERSION`, `FROM`, `FOLDER` e `NOTE`. A nota diz `asked and missing` (pedida e não instalada), `asked` (pedida), `not in use` (outra pasta com o mesmo nome vem antes) ou `not removable`. `data` traz `project`, `roles`, `collections` e `warnings`. Cada item tem `kind`, `name`, `version`, `folder`, `path`, `origin` (`kind` e `address`), `requested`, `requestedVersion`, `missing`, `used` e `locked`. Em `origin.kind`, `own` é código seu e `system` veio com o Ansible ou com um pacote.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das pastas de roles e coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não consulta o Galaxy: não diz se existe versão mais nova. Uma credencial escrita num endereço de `requirements.yml` não aparece. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible galaxy list   # único projeto registrado
```

```powershell
{{bin}} ansible galaxy list infra   # projeto por argumento
```

```powershell
{{bin}} ansible galaxy list --project infra   # projeto por option
```

```powershell
{{bin}} ansible galaxy list --json   # lista em JSON
```

```powershell
{{bin}} ansible galaxy list infra --json | jq '.data.collections[] | select(.missing) | .name'   # só as coleções que faltam
```

### `{{bin}} ansible galaxy install`

Instala as roles e as coleções que `requirements.yml` pede e ainda faltam.

#### Sintaxe

```text
{{bin}} ansible galaxy install [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra uma linha por pedido: `+ install` para o que entra e `= keep` para o que fica, com a versão pedida, a pasta de destino e, no fim, `Digest`. `data` do plano traz `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` e `note`), `unchanged` e `digest`. Depois de executar, `data` traz `ok`, `items` com `outcome` (`installed`, `updated`, `unchanged`, `missing` ou `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` e `log`.

#### Efeitos persistentes

Baixa da rede e grava na primeira pasta de roles e na primeira de coleções da configuração do Ansible. Por padrão, são `~/.ansible/roles` e `~/.ansible/collections`. As dependências entram junto. Grava um registro em `~/.setupvibe/logs/`. O plano não usa a rede nem grava nada.

#### Permissões

Rede até o Galaxy ou o endereço pedido e escrita na pasta de roles e na de coleções. Não usa sudo nem conecta nas máquinas do inventário.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Projeto sem nada em `requirements.yml`: `NOT_FOUND` (6). `requirements.yml` com um pedido que o SetupVibe não entende: `CONFIG` (3). Coleção pedida que já existe como código seu na pasta de destino: `USAGE` (2). Servidor fora do ar, sem rede ou mais de 10 minutos numa chamada: `NETWORK_OR_API` (5). Acesso recusado pelo servidor: `CREDENTIALS` (4). Outra falha do Ansible: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). Quando falha no meio, a mensagem diz o que já entrou. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não recebe nome nem endereço. Uma role que já está instalada em outra versão fica como está: use `ansible galaxy upgrade`. O plano lê só o disco, por isso não diz qual versão uma faixa vai trazer nem se a coleção já veio com o Ansible. O Ansible não roda no Windows: aqui só o plano, com `--dry-run`, funciona, e a execução sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible galaxy install --dry-run   # plano do único projeto
```

```powershell
{{bin}} ansible galaxy install --project infra --dry-run   # plano de um projeto
```

```powershell
{{bin}} ansible galaxy install --project infra   # mostra o plano e pergunta
```

```powershell
{{bin}} ansible galaxy install --project infra --expect <digest> --yes   # só instala se o plano for o que você leu
```

```powershell
{{bin}} ansible galaxy install --project infra --yes --json   # instala com saída em JSON
```

### `{{bin}} ansible galaxy upgrade`

Leva o que `requirements.yml` pede à versão mais nova que o arquivo permite.

#### Sintaxe

```text
{{bin}} ansible galaxy upgrade [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra uma linha por pedido: `+ install` para o que falta, `↑ upgrade` para uma coleção, `~ replace` para uma role, que é apagada e baixada de novo, e `= keep` para código seu. No fim vem `Digest`. `data` do plano traz `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` e `note`), `unchanged` e `digest`. Depois de executar, `data` traz `ok`, `items` com `outcome` (`installed`, `updated`, `unchanged`, `missing` ou `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` e `log`.

#### Efeitos persistentes

Baixa da rede e grava nas mesmas pastas de `ansible galaxy install`. O que você mudou à mão na pasta de uma role baixada se perde. Grava um registro em `~/.setupvibe/logs/`. O plano não usa a rede nem grava nada.

#### Permissões

Rede até o Galaxy ou o endereço pedido e escrita na pasta de roles e na de coleções. Não usa sudo nem conecta nas máquinas do inventário.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Projeto sem nada em `requirements.yml`: `NOT_FOUND` (6). `requirements.yml` com um pedido que o SetupVibe não entende: `CONFIG` (3). Coleção pedida que já existe como código seu na pasta de destino: `USAGE` (2). Servidor fora do ar, sem rede ou mais de 10 minutos numa chamada: `NETWORK_OR_API` (5). Acesso recusado pelo servidor: `CREDENTIALS` (4). Outra falha do Ansible: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). Quando falha no meio, a mensagem diz o que já entrou. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Respeita a versão ou a faixa escrita em `requirements.yml`: com uma versão fixa, troque o número no arquivo antes. O plano não consulta a rede, então não diz se há versão nova. Uma role sua, sem registro do Galaxy, nunca é tocada. O Ansible não roda no Windows: aqui só o plano, com `--dry-run`, funciona, e a execução sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible galaxy upgrade --dry-run   # plano do único projeto
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plano de um projeto
```

```powershell
{{bin}} ansible galaxy upgrade --project infra   # mostra o plano e pergunta
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --expect <digest> --yes   # só atualiza se o plano for o que você leu
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --yes --json   # atualiza com saída em JSON
```

### `{{bin}} ansible galaxy remove`

Apaga a pasta de uma role ou de uma coleção instalada. O `requirements.yml` fica como está.

#### Sintaxe

```text
{{bin}} ansible galaxy remove <name> --kind <kind> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da role ou da coleção, como aparece em `ansible galaxy list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--kind` `<kind>` | – | `role` ou `collection` | – | sim | R, M, WS, O, L, S | Diz se o nome é de uma role ou de uma coleção. |
| `--folder` `<folder>` | – | pasta | – | não | R, M, WS, O, L, S | Pasta que guarda o item, da coluna `FOLDER`. Necessária quando ele está em mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano lista cada pasta que seria apagada e, no fim, `Digest`. `data` traz `project`, `kind`, `name`, `version`, `folder`, `paths` e `digest`. No plano vem `dryRun: true`; depois de apagar, `removed` e `log`.

#### Efeitos persistentes

Apaga a pasta do item e, numa coleção, também a pasta `.info` dela. Grava um registro em `~/.setupvibe/logs/`. Enquanto o pedido estiver em `requirements.yml`, o próximo `ansible galaxy install` traz o item de volta.

#### Permissões

Escrita na pasta do item. Precisa do Ansible instalado. Não usa a rede nem sudo.

#### Recusas e exit codes

Falta de `--kind`, item que veio com o Ansible ou com um pacote do sistema, pasta alcançada por um link, código seu, ou nome em mais de uma pasta sem `--folder`: `USAGE` (2). Item que não está instalado: `NOT_FOUND` (6). Sem permissão para apagar: `PERMISSION` (7). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Remove um item por vez e não procura quem depende dele. Por padrão, a pasta de coleções é da sua conta, então a remoção vale para os outros projetos que usam a mesma pasta. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # pastas que seriam apagadas
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection   # mostra o plano e pergunta
```

```powershell
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --yes   # remove uma role sem perguntar
```

```powershell
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --folder ~/infra/roles --dry-run   # escolhe a pasta quando há mais de uma
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --project infra --yes --json   # remove com saída em JSON
```

### `{{bin}} ansible module`

Procura os módulos que um projeto pode usar e mostra as opções de cada um.

#### Sintaxe

```text
{{bin}} ansible module <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `show`). Só lê a documentação. Para rodar um módulo direto numa máquina, use `ansible adhoc`.

#### Exemplos

```powershell
{{bin}} ansible module --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible module list --search firewall   # procura por palavra
```

```powershell
{{bin}} ansible module list infra --limit 100   # cem módulos por página
```

```powershell
{{bin}} ansible module show ansible.builtin.user   # opções de um módulo
```

```powershell
{{bin}} ansible module show ansible.builtin.user --json   # opções em JSON
```

### `{{bin}} ansible module list`

Lista os módulos do Ansible e das coleções instaladas, com um resumo de cada um, em páginas.

#### Sintaxe

```text
{{bin}} ansible module list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--search` `<text>` | – | texto | – | não | R, M, WS, O, L, S | Palavras do nome ou do resumo, em qualquer ordem. O nome mais parecido vem primeiro. |
| `--page` `<number>` | – | inteiro a partir de 1 | `1` | não | R, M, WS, O, L, S | Página mostrada. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Módulos por página. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `MODULE` e `WHAT IT DOES`, o total e a página. `data` traz `project`, `items` (`name`, `collection` e `summary`), `total`, `page`, `perPage`, `loading`, `collections` (`read` e `total`) e `warnings`. Uma coleção cuja documentação não abre fica fora da lista e aparece em `warnings`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

`--page` ou `--limit` fora da faixa: `USAGE` (2). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Os resumos estão em inglês, então procure em inglês, como `firewall` ou `create user`. Só aparecem módulos de coleções instaladas. A leitura pode levar alguns segundos, porque cada coleção é lida em separado. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible module list --search firewall   # procura por palavra
```

```powershell
{{bin}} ansible module list --search "create user"   # todas as palavras, em qualquer ordem
```

```powershell
{{bin}} ansible module list infra --page 2 --limit 100   # segunda página, com cem módulos
```

```powershell
{{bin}} ansible module list --project infra --search docker --json   # resultado em JSON
```

```powershell
{{bin}} ansible module list --search ufw --json | jq -r '.data.items[].name'   # só os nomes
```

### `{{bin}} ansible module show`

Mostra as opções de um módulo, com tipo, padrão, valores aceitos e exemplos prontos para copiar.

#### Sintaxe

```text
{{bin}} ansible module show <module> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `module` | – | texto | – | sim | R, M, WS, O, L, S | Nome completo, como `community.general.ufw`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

O nome, o resumo, cada opção e os exemplos em YAML. Um módulo obsoleto traz `(deprecated)`. `data` traz `project`, `name`, `collection`, `summary`, `description`, `notes`, `requirements`, `deprecated`, `options`, `returns` e `examples`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

Nome curto, como `ufw`: `USAGE` (2). Módulo que não existe: `NOT_FOUND` (6). Quando falta a coleção, a mensagem diz como instalar. Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O texto é o da coleção, em inglês, na versão instalada. O que o módulo devolve aparece só em `--json`, no campo `returns`. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible module show ansible.builtin.user   # módulo que vem com o Ansible
```

```powershell
{{bin}} ansible module show community.general.ufw --project infra   # módulo de uma coleção
```

```powershell
{{bin}} ansible module show ansible.posix.authorized_key   # chaves SSH de uma conta
```

```powershell
{{bin}} ansible module show ansible.builtin.copy --json   # documentação em JSON
```

```powershell
{{bin}} ansible module show ansible.builtin.copy --json | jq -r '.data.examples'   # só os exemplos
```

### `{{bin}} ansible lint`

Confere os arquivos de um projeto com o `ansible-lint` e corrige o que tem correção automática.

#### Sintaxe

```text
{{bin}} ansible lint <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`run`, `fix`). Precisa do item `ansible-lint`, instalado à parte do Ansible. Não conecta nas máquinas.

#### Exemplos

```powershell
{{bin}} ansible lint --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible lint run --project infra   # confere o projeto
```

```powershell
{{bin}} ansible lint run --project infra --strict   # sai com 1 se houver o que corrigir
```

```powershell
{{bin}} ansible lint fix --project infra --dry-run   # mostra as correções
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # só uma regra
```

### `{{bin}} ansible lint run`

Confere os arquivos de um projeto, sem usar a rede e sem gravar nada nele.

#### Sintaxe

```text
{{bin}} ansible lint run [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--strict` | – | flag | `false` | não | R, M, WS, O, L, S | Sai com 1 quando o projeto não passa. Útil num script ou no CI. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

O total de erros, avisos e notas, quantos têm correção automática e, por arquivo, a linha, a gravidade, a regra e o texto. `data` traz `project`, `profile` (`name`, `source` e `file`), `ok`, `files`, `totals`, `missingCollections` e `warnings`. Cada achado tem `line`, `column`, `rule`, `severity`, `text`, `url`, `fixable` e `missingCollection`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Usa uma pasta temporária, apagada no fim, e anota no SetupVibe a data da última leitura. Com chaves guardadas, mantém em `~/.setupvibe/ansible/` o cliente que as entrega ao Ansible.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe. Precisa do `ansible-lint` instalado.

#### Recusas e exit codes

O que a conferência acha não é erro do command: ele sai com 0 e traz `ok: false` em `data`. Com `--strict`, sai com `GENERIC_ERROR` (1). `ansible-lint` ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Projeto sem nenhum arquivo para conferir: `NOT_FOUND` (6). Configuração do lint inválida: `CONFIG` (3), com o nome do arquivo. Conferência que passa de 10 minutos ou falha do próprio `ansible-lint`: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem um `.ansible-lint`, vale o perfil `basic`. Um arquivo de configuração do projeto, ou de uma pasta acima no mesmo repositório Git, muda o perfil e as regras. Passar na conferência não prova que o playbook funciona: simule com `ansible playbook simulate`. O `ansible-lint` não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible-lint` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible lint run   # único projeto registrado
```

```powershell
{{bin}} ansible lint run --project infra   # um projeto
```

```powershell
{{bin}} ansible lint run --project infra --strict   # sai com 1 se não passar
```

```powershell
{{bin}} ansible lint run --project infra --json   # achados em JSON
```

```powershell
{{bin}} ansible lint run --json | jq '.data.totals'   # só os totais
```

### `{{bin}} ansible lint fix`

Corrige os arquivos de um projeto, depois de mostrar a diferença de cada um.

#### Sintaxe

```text
{{bin}} ansible lint fix [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rule` `<rule>` | – | `command-instead-of-shell`, `deprecated-local-action`, `fqcn`, `jinja`, `key-order`, `name`, `no-free-form`, `no-jinja-when`, `no-log-password`, `partial-become` ou `yaml` | todas | não | R, M, WS, O, L, S | Regra a corrigir. Repita ou separe por vírgula para mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, o que sobra depois da correção e `Digest`. `data` traz `project`, `profile`, `rules`, `changes` (`path`, `action` e `diff`), `unchanged`, `digest`, `leftOut`, `remaining` e `warnings`. No plano vem `dryRun: true`; depois de gravar, `written`, `changed` e `log`. Segredos aparecem como `(secret)`.

#### Efeitos persistentes

Corrige uma cópia temporária e grava no projeto só a diferença confirmada: todos os arquivos ou nenhum. Grava um registro em `~/.setupvibe/logs/`. A cópia é apagada no fim.

#### Permissões

Escrita na pasta do projeto. Precisa do `ansible-lint` instalado. Não usa a rede nem sudo.

#### Recusas e exit codes

Regra sem correção automática, ou que o perfil do projeto não confere: `USAGE` (2). Arquivo que muda durante a conferência: `CONFIG` (3), sem gravar nada. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). `ansible-lint` ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Projeto sem nenhum arquivo para conferir: `NOT_FOUND` (6). Configuração do lint inválida: `CONFIG` (3), com o nome do arquivo. Conferência que passa de 10 minutos ou falha do próprio `ansible-lint`: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O YAML é sempre reformatado, mesmo com `--rule`. Arquivos cifrados, com chave privada, grandes demais ou fora de UTF-8 nunca são corrigidos e aparecem em `leftOut`. O que não tem correção automática fica para você. Faça um commit antes, para comparar depois. O `ansible-lint` não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible-lint` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible lint fix --dry-run   # plano do único projeto
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # só os nomes completos dos módulos
```

```powershell
{{bin}} ansible lint fix --project infra   # mostra a diferença e pergunta
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --rule name --yes   # duas regras, sem perguntar
```

```powershell
{{bin}} ansible lint fix --project infra --expect <digest> --yes --json   # só grava o plano que você leu
```

### `{{bin}} ansible template`

Cria playbooks prontos para tarefas comuns de um servidor.

#### Sintaxe

```text
{{bin}} ansible template <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `show`, `apply`). Os modelos atendem servidores Debian e Ubuntu. O guia de uma VPS nova está na página de conceito Ansible.

#### Exemplos

```powershell
{{bin}} ansible template --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible template list   # modelos que existem
```

```powershell
{{bin}} ansible template show vps-setup   # o que o modelo faz e pede
```

```powershell
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook que seria criado
```

```powershell
{{bin}} ansible template list --json   # modelos em JSON
```

### `{{bin}} ansible template list`

Lista os modelos de playbook, com o que cada um faz.

#### Sintaxe

```text
{{bin}} ansible template list [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Tabela com `TEMPLATE`, `NOTE` e `WHAT IT DOES`. A nota `changes who can enter` marca os que mudam o acesso ao servidor. Existem `vps-setup`, `docker-host`, `compose-app`, `backup-offsite`, `system-update`, `team-access` e `server-check`. `data.templates` traz `id`, `title`, `summary`, `collections`, `changesAccess`, `systems` e `warnings`, com os textos em português e em inglês.

#### Efeitos persistentes

Nenhum. Os modelos vêm dentro do binário.

#### Permissões

Você pode consultar como usuário comum, sem o Ansible e sem projeto.

#### Recusas e exit codes

Argumento ou option que não existe: `USAGE` (2). Configuração do SetupVibe ilegível: `CONFIG` (3).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A lista em texto sai em inglês. Não há como acrescentar um modelo seu.

#### Exemplos

```powershell
{{bin}} ansible template list   # modelos que existem
```

```powershell
{{bin}} ansible template list --json   # modelos em JSON
```

```powershell
{{bin}} ansible template list --json | jq -r '.data.templates[].id'   # só os ids
```

```powershell
{{bin}} ansible template list --json | jq '.data.templates[] | select(.changesAccess) | .id'   # os que mudam o acesso
```

```powershell
{{bin}} ansible template list --no-color   # sem cores
```

### `{{bin}} ansible template show`

Mostra as variáveis, os segredos, as tarefas e os avisos de um modelo.

#### Sintaxe

```text
{{bin}} ansible template show <template> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

##### Opções

Nenhuma.

#### Saída

O resumo, cada variável com tipo, padrão e regra, o nome dos segredos, as tarefas em ordem e os avisos. `(on-failure)` marca a tarefa que só roda se outra falhar, e `(on-change)`, a que só roda se outra mudar algo. `data.template` traz os campos de `template list` e `variables`, `secrets` e `tasks`.

#### Efeitos persistentes

Nenhum. Os modelos vêm dentro do binário.

#### Permissões

Você pode consultar como usuário comum, sem o Ansible e sem projeto.

#### Recusas e exit codes

Falta do id: `USAGE` (2). Modelo que não existe: `NOT_FOUND` (6), com os nomes dos que existem.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não mostra o texto do playbook: use `ansible template apply` com `--dry-run`. A saída em texto é em inglês; em `--json`, os textos vêm nos dois idiomas.

#### Exemplos

```powershell
{{bin}} ansible template show vps-setup   # preparação de uma VPS nova
```

```powershell
{{bin}} ansible template show docker-host   # servidor com Docker
```

```powershell
{{bin}} ansible template show backup-offsite   # backup para fora do servidor
```

```powershell
{{bin}} ansible template show vps-setup --json   # modelo em JSON
```

```powershell
{{bin}} ansible template show vps-setup --json | jq '.data.template.variables[] | {name, default, required}'   # variáveis e padrões
```

### `{{bin}} ansible template apply`

Grava o playbook de um modelo no projeto. Nada roda nas máquinas.

#### Sintaxe

```text
{{bin}} ansible template apply <template> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--hosts` `<name>` | – | grupo ou máquina | o único grupo | não | R, M, WS, O, L, S | Grupo ou máquina do playbook. Dispensável quando o ambiente só tem um grupo. `all` alcança todas as máquinas e precisa ser pedido. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável do modelo. Uma lista vai em JSON, como `[80,443]`. Repita para mais de uma. Recusa segredos. |
| `--file` `<file>` | – | texto | o id do modelo | não | R, M, WS, O, L, S | Nome do playbook dentro de `playbooks/`, como `web.yml`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra as máquinas, a diferença de cada arquivo, as coleções a instalar, o comando que cria cada segredo que falta, os avisos e `Digest`. `data` traz `project`, `environment`, `template`, `target`, `file`, `files` (`path`, `action`, `content` e `diff`), `collections`, `install`, `secrets`, `warnings` e `digest`. No plano vem `dryRun: true`; depois de gravar, `changed` e `log`, e o texto traz o comando para simular.

#### Efeitos persistentes

Cria o playbook em `playbooks/` e os arquivos que ele usa. Acrescenta a `requirements.yml` as coleções que faltam e mantém o resto do arquivo. Grava um registro em `~/.setupvibe/logs/`. Não instala as coleções nem cria os segredos.

#### Permissões

Escrita na pasta do projeto. Funciona sem o Ansible instalado, menos quando o inventário é um script. Não conecta nas máquinas.

#### Recusas e exit codes

Variável que não existe, valor que não serve, variável obrigatória que falta, segredo ou chave privada em `--var`, playbook que já existe ou mais de um grupo sem `--hosts`: `USAGE` (2). A mensagem não repete o valor. Modelo, grupo, máquina ou arquivo citado que não existe: `NOT_FOUND` (6). `requirements.yml` que não aceita a mudança: `CONFIG` (3), com o que acrescentar. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Sem permissão de escrita: `PERMISSION` (7).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Nunca sobrescreve um arquivo: para mudar um valor depois, edite o playbook. Os modelos atendem Debian e Ubuntu, e param sem mudar nada em outro sistema. Leia os avisos do plano antes de executar, sobretudo em `vps-setup` e `team-access`, que mudam quem entra no servidor.

#### Exemplos

```powershell
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook que seria criado
```

```powershell
{{bin}} ansible template apply server-check --hosts web --var disk_warn_percent=70 --yes   # muda o limite de aviso do disco
```

```powershell
{{bin}} ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run   # plano da preparação de uma VPS
```

```powershell
{{bin}} ansible template apply docker-host --hosts web --file docker.yml   # escolhe o nome do playbook
```

```powershell
{{bin}} ansible template apply system-update --hosts web --var allow_reboot=true --project infra --env production --yes --json   # grava com saída em JSON
```

### `{{bin}} ansible ping`

Testa a conexão com as máquinas e diz o motivo de cada falha.

#### Sintaxe

```text
{{bin}} ansible ping [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Testa só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Uma linha por máquina, com `reached`, `refused`, `down` ou `failed`, o tempo e o que fazer, e o total no fim. `data` traz `project`, `environment`, `limit`, `reached`, `failed`, `hosts` (`host`, `status`, `reason`, `durationMs`, `message` e `solution`) e `warnings`.

#### Efeitos persistentes

Nada muda nas máquinas: o Ansible entra por SSH, roda o módulo `ping` numa pasta temporária e sai. Anota no SetupVibe a data da última leitura.

#### Permissões

Acesso por SSH às máquinas, com a chave SSH da sua conta ou com o segredo de login guardado. As máquinas precisam do Python 3.

#### Recusas e exit codes

Uma ou mais máquinas sem resposta: `NETWORK_OR_API` (5), com o resultado de todas. Falta da chave que abre os segredos: `NETWORK_OR_API` (5), com a mensagem do Ansible. `--limit` inválida: `USAGE` (2). Nenhuma máquina no ambiente ou em `--limit`: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A conferência da identidade SSH fica sempre ligada. Numa máquina nova, conecte uma vez com `ssh` e confira a identidade antes. Este `ping` não é o da rede: ele prova que o Ansible consegue trabalhar na máquina. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible ping   # todas as máquinas do único ambiente
```

```powershell
{{bin}} ansible ping --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible ping --limit web   # só um grupo
```

```powershell
{{bin}} ansible ping --limit 'web:!web-02'   # um grupo, menos uma máquina
```

```powershell
{{bin}} ansible ping --json | jq '.data.hosts[] | select(.status != "reached")'   # só as que falharam
```

### `{{bin}} ansible facts`

Lê o sistema, o processador, a memória, os discos, os endereços e o Python de uma máquina.

#### Sintaxe

```text
{{bin}} ansible facts <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Uma linha por assunto e a tabela dos discos. `data` traz `project`, `environment`, `facts` (`hostname`, `system`, `version`, `kernel`, `architecture`, `processor`, `cores`, `memoryBytes`, `memoryFreeBytes`, `disks`, `addresses` e `python`) e `warnings`.

#### Efeitos persistentes

Nada muda na máquina. Anota no SetupVibe a data da última leitura.

#### Permissões

Acesso por SSH à máquina, como em `ansible ping`.

#### Recusas e exit codes

Máquina que não respondeu: `NETWORK_OR_API` (5), com o motivo e o que fazer. Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Uma máquina por vez. Os dados são do momento da leitura e não ficam guardados. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible facts web-01   # único projeto e único ambiente
```

```powershell
{{bin}} ansible facts web-01 --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible facts web-01 --json   # envelope JSON
```

```powershell
{{bin}} ansible facts web-01 --json | jq '.data.facts | {system, version, python}'   # sistema e Python
```

```powershell
{{bin}} ansible facts web-01 --json | jq '.data.facts.disks'   # só os discos
```

### `{{bin}} ansible doctor`

Confere o Ansible, o `ansible.cfg`, os ambientes, as chaves e as coleções de um projeto, com a solução de cada problema.

#### Sintaxe

```text
{{bin}} ansible doctor [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Uma linha por conferência, com `✓`, `!` ou `✗` e a solução. `data` traz `project` e `checks` (`id`, `status`, que é `ok`, `warn` ou `fail`, `message` e `solution`).

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Um ou mais problemas: `CONFIG` (3), com a lista. Projeto que não existe: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Não conecta nas máquinas nem corrige nada. A versão testada é o ansible-core 2.19 e as seguintes da 2.x; fora dela, aparece um aviso. A coleção `ansible.posix` é necessária para o teste de conexão.

#### Exemplos

```powershell
{{bin}} ansible doctor   # único projeto
```

```powershell
{{bin}} ansible doctor infra   # um projeto
```

```powershell
{{bin}} ansible doctor --project infra   # o mesmo, com option
```

```powershell
{{bin}} ansible doctor infra --json   # envelope JSON
```

```powershell
{{bin}} ansible doctor infra --json | jq '.data.checks[] | select(.status != "ok")'   # só o que pede atenção
```

### `{{bin}} ansible key`

Guarda a chave que abre os segredos de cada ambiente.

#### Sintaxe

```text
{{bin}} ansible key <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Escolha um subcomando (`list`, `set`, `generate`, `rotate`, `export`, `import`, `remove`). Nenhum deles mostra a chave. Quem perde a chave e a cópia dela perde os segredos.

#### Exemplos

```powershell
{{bin}} ansible key --help   # mostra os subcomandos
```

```powershell
{{bin}} ansible key list   # estado da chave de cada ambiente
```

```powershell
{{bin}} ansible key generate --env production --dry-run   # plano da primeira chave
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run   # plano da cópia
```

```powershell
{{bin}} ansible key list --json   # envelope JSON
```

### `{{bin}} ansible key list`

Mostra, por ambiente, se a chave está guardada, se abre os arquivos e quando foi copiada.

#### Sintaxe

```text
{{bin}} ansible key list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `ENVIRONMENT`, `KEY`, `ENCRYPTED FILES` e `COPY`, a data da última exportação. `data` traz `project` e `keys` (`environment`, `state`, `stored`, `encryptedFiles`, `locked`, `exportedAt` e `rotationPending`). A chave não aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A data da cópia é a do último `ansible key export`. O SetupVibe não sabe se o arquivo ainda existe.

#### Exemplos

```powershell
{{bin}} ansible key list   # único projeto
```

```powershell
{{bin}} ansible key list infra   # um projeto
```

```powershell
{{bin}} ansible key list --project infra   # o mesmo, com option
```

```powershell
{{bin}} ansible key list infra --json   # envelope JSON
```

```powershell
{{bin}} ansible key list infra --json | jq '.data.keys[] | select(.stored and .exportedAt == null)'   # chaves sem cópia
```

### `{{bin}} ansible key set`

Guarda a chave que um ambiente já usa.

#### Sintaxe

```text
{{bin}} ansible key set [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a chave da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Quantos arquivos cifrados a chave abre. `data` traz `project`, `environment`, `changed`, `encryptedFiles` e, no plano, `dryRun`; depois de gravar, `log`.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe, como `ansible.<projeto>.<ambiente>`. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Chave que não abre os arquivos cifrados do ambiente: `CREDENTIALS` (4), e nada muda. Chave vazia, entrada ausente ou troca de chave pela metade: `USAGE` (2). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que não abre: `CONFIG` (3) ou `PERMISSION` (7). Confirmação recusada: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Serve para um projeto que já tinha uma senha do Vault. Num ambiente novo, use `ansible key generate`. A chave nunca vai em argumento.

#### Exemplos

```powershell
{{bin}} ansible key set   # pede a chave em campo escondido
```

```powershell
{{bin}} ansible key set --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible key set --env production --dry-run   # confere sem guardar
```

```powershell
{{bin}} ansible key set --env staging --yes   # sem a pergunta final
```

```powershell
{{bin}} ansible key set --env production --json   # resultado em JSON
```

### `{{bin}} ansible key generate`

Cria uma chave aleatória para um ambiente que ainda não tem chave nem arquivo cifrado.

#### Sintaxe

```text
{{bin}} ansible key generate [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Confirma a criação e lembra de fazer a cópia. `data` traz `project`, `environment` e, no plano, `dryRun`; depois de criar, `generated` e `log`. A chave não aparece.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe, como `ansible.<projeto>.<ambiente>`. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Ambiente que já tem chave ou arquivos cifrados, que uma chave nova não abriria: `USAGE` (2). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

A chave existe só nesta máquina até você rodar `ansible key export`.

#### Exemplos

```powershell
{{bin}} ansible key generate --dry-run   # confere se o ambiente aceita uma chave nova
```

```powershell
{{bin}} ansible key generate   # pergunta antes
```

```powershell
{{bin}} ansible key generate --env production --yes   # sem perguntar
```

```powershell
{{bin}} ansible key generate --project infra --env staging --yes   # outro ambiente
```

```powershell
{{bin}} ansible key generate --env production --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key rotate`

Troca a chave de um ambiente e cifra de novo todos os arquivos dele, ou deixa tudo como estava.

#### Sintaxe

```text
{{bin}} ansible key rotate [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

O plano lista os arquivos. `data` traz `project`, `environment`, `files`, `skipped`, `notes` e, no plano, `dryRun` e `resumes`; depois da troca, `rotated`, `backup`, `warning` e `log`.

#### Efeitos persistentes

Copia os arquivos cifrados para `~/.setupvibe/ansible/backups/`, cifra de novo com a chave nova e troca a chave no cofre. A chave antiga só sai depois que a nova abriu tudo.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Sem `--confirm-name`, com outro nome, ou arquivo que outro ambiente também usa: `USAGE` (2). Chave atual que não abre os arquivos: `CREDENTIALS` (4). Arquivo que mudou no meio ou resultado que não abre: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Ambiente sem chave: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

As cópias anteriores e as versões no histórico do Git só abrem com a chave antiga. Se ela vazou, troque também as senhas guardadas. Depois da troca, exporte a chave nova e leve-a às outras máquinas. Uma troca interrompida termina na próxima execução. O Ansible não roda no Windows, e este comando precisa dele: aqui ele sai com `NOT_FOUND` (6). Dentro da distro, instale com `setupvibe remote install ansible` e use `setupvibe remote ansible`.

#### Exemplos

```powershell
{{bin}} ansible key rotate --dry-run   # lista os arquivos
```

```powershell
{{bin}} ansible key rotate --confirm-name production   # troca a chave do único ambiente
```

```powershell
{{bin}} ansible key rotate --env production --confirm-name production   # ambiente escolhido
```

```powershell
{{bin}} ansible key rotate --project infra --env staging --confirm-name staging   # outro ambiente
```

```powershell
{{bin}} ansible key rotate --env production --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key export`

Grava uma cópia da chave num arquivo cifrado por uma frase.

#### Sintaxe

```text
{{bin}} ansible key export --out <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--out` `<file>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo a criar. A pasta precisa existir, e um arquivo que existe nunca é trocado. |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--allow-in-repo` | – | flag | `false` | não | R, M, WS, O, L, S | Aceita um lugar dentro de um repositório Git. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

O caminho do arquivo. `data` traz `project`, `environment`, `path` e, no plano, `dryRun`; depois de gravar, `exportedAt` e `log`. A chave e a frase não aparecem.

#### Efeitos persistentes

Cria o arquivo, que só a sua conta lê, e anota a data da cópia, mostrada por `ansible key list`.

#### Permissões

Acesso ao cofre do SetupVibe e escrita na pasta de destino.

#### Recusas e exit codes

Frase com menos de 12 caracteres, frase ausente, arquivo que já existe ou lugar dentro de um repositório Git: `USAGE` (2). Ambiente sem chave, ou pasta de destino que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Cofre ilegível: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3). Sem permissão de escrita: `PERMISSION` (7). Frase cancelada no terminal: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem a frase, o arquivo não abre, e ninguém consegue recuperá-la. Guarde a frase num lugar diferente do arquivo.

#### Exemplos

```powershell
{{bin}} ansible key export --out ~/production.svkey   # pede a frase duas vezes, em campo escondido
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run   # confere o destino
```

```powershell
{{bin}} ansible key export --project infra --env production --out ~/production.svkey   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible key export --env staging --out ~/staging.svkey   # outro ambiente
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key import`

Guarda a chave que está num arquivo exportado.

#### Sintaxe

```text
{{bin}} ansible key import <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo criado por `ansible key export`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Quantos arquivos cifrados a chave abre. `data` traz `project`, `environment`, `from` (projeto e ambiente de origem), `changed`, `encryptedFiles`, `notes` e, no plano, `dryRun`; depois de gravar, `log`.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe e anota a data da cópia. O arquivo importado e o projeto não mudam.

#### Permissões

Leitura do arquivo e acesso ao cofre do SetupVibe.

#### Recusas e exit codes

Frase errada, ou chave que não abre os arquivos deste ambiente: `CREDENTIALS` (4), e nada muda. Arquivo que não é uma chave exportada, ou troca de chave pela metade: `USAGE` (2). Arquivo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Confirmação recusada: `INTERRUPTED` (130).

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

O projeto precisa estar registrado nesta máquina antes. A chave não leva os arquivos: eles vêm pelo Git.

#### Exemplos

```powershell
{{bin}} ansible key import ~/production.svkey   # pede a frase em campo escondido
```

```powershell
{{bin}} ansible key import ~/production.svkey --dry-run   # confere a frase e a chave sem guardar
```

```powershell
{{bin}} ansible key import ~/production.svkey --project infra --env production   # projeto e ambiente escolhidos
```

```powershell
{{bin}} ansible key import ~/staging.svkey --env staging --yes   # sem a pergunta final
```

```powershell
{{bin}} ansible key import ~/production.svkey --yes --json   # resultado em JSON
```

### `{{bin}} ansible key remove`

Tira a chave de um ambiente do cofre. Os arquivos continuam cifrados.

#### Sintaxe

```text
{{bin}} ansible key remove [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

Quantos arquivos ficam sem chave nesta máquina e a data da última cópia. `data` traz `project`, `environment`, `encryptedFiles`, `exportedAt` e, no plano, `dryRun` e `notes`; depois de tirar, `removed` e `log`.

#### Efeitos persistentes

Apaga a chave do cofre do SetupVibe. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Sem `--confirm-name`, ou com outro nome: `USAGE` (2). Ambiente sem chave: `NOT_FOUND` (6). Cofre ilegível: `CREDENTIALS` (4). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes.

Fora de um Windows cliente x64, ou num Windows Server: `UNSUPPORTED_SYSTEM` (11), antes de qualquer leitura. Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

Sem uma cópia, os segredos do ambiente não abrem mais. Exporte a chave antes.

#### Exemplos

```powershell
{{bin}} ansible key remove --dry-run   # mostra os arquivos afetados e a data da cópia
```

```powershell
{{bin}} ansible key remove --confirm-name production   # chave do único ambiente
```

```powershell
{{bin}} ansible key remove --env production --confirm-name production   # ambiente escolhido
```

```powershell
{{bin}} ansible key remove --project infra --env staging --confirm-name staging   # outro ambiente
```

```powershell
{{bin}} ansible key remove --env production --dry-run --json   # plano em JSON
```

### `{{bin}} docs`

Imprime a documentação embutida desta edição, inteira ou por tópico. Tem o mesmo efeito de `--skill`.

#### Sintaxe

```text
{{bin}} docs [topic] [--lang <language>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | todos | não | R, M, W, WS, O, L, S | Tópico da documentação embutida. Sem ele, imprime tudo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG`, depois `LANG` | não | R, M, W, WS, O, L, S | Idioma dos manuais. |

#### Saída

Texto: o Markdown, com `{{bin}}` trocado por `setupvibe wsl`. `data` traz `topic` (`all` sem argumento) e `markdown`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma. Roda em qualquer sistema, sem exigir o Windows.

#### Recusas e exit codes

Tópico ou idioma fora da lista: `USAGE` (2). Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

`cli` e `reference` acrescentam a referência gerada do registro. `inventory` é gerado do inventário embutido, que nesta edição tem só o item `wsl`. Os tópicos aceitos são `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

#### Exemplos

```powershell
{{bin}} docs   # documentação inteira
```

```powershell
{{bin}} docs cli   # manual do CLI com a referência gerada
```

```powershell
{{bin}} docs mcp --lang en   # manual do MCP em inglês
```

```powershell
{{bin}} docs troubleshooting --lang pt-BR   # problemas comuns em português
```

```powershell
{{bin}} docs exit-codes --json   # Markdown em `data.markdown`
```

### `{{bin}} completion`

Imprime o script de autocomplete gerado do registro para bash, zsh, fish ou PowerShell.

#### Sintaxe

```text
{{bin}} completion <shell>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | sim | R, M, W, WS, O, L, S | Shell que recebe o script de autocomplete. |

##### Opções

Nenhuma.

#### Saída

Texto: o script. `data` traz o script quando chamado com `--json`.

#### Efeitos persistentes

Nenhum. Para usar, carregue o script na sessão ou no perfil do shell.

#### Permissões

Nenhuma. Roda em qualquer sistema.

#### Recusas e exit codes

Shell fora da lista ou ausente: `USAGE` (2). Falha sem classificação: `GENERIC_ERROR` (1).

#### Limites

No host Windows, use `powershell`: `setupvibe wsl completion powershell | Out-String | Invoke-Expression`. Para a próxima sessão, acrescente essa linha ao arquivo de `$PROFILE`. O script cobre as sete edições.

#### Exemplos

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # autocomplete na sessão atual do PowerShell
```

```powershell
{{bin}} completion powershell   # imprime o script do PowerShell
```

```powershell
{{bin}} completion bash   # script para o bash, como o do Git Bash
```

```powershell
{{bin}} completion zsh   # script para o zsh
```

```powershell
{{bin}} completion fish --json   # script do fish em JSON
```
