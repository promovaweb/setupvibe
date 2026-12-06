# Exit codes

Zero é sucesso. Cada família de falha tem um número fixo, o mesmo em todas as edições. Scripts e agentes devem tratar o código antes de interpretar a mensagem, que pode mudar entre versões.

| Código | Nome | Commands da WSL que devolvem | O que fazer |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | todos, quando a operação termina; `doctor` mesmo com o host pendente | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | todos, quando uma falha escapa sem classificação; `report` quando não consegue gravar `--output` | leia a mensagem; sem causa clara, rode `{{bin}} report` e anexe numa issue |
| 2 | `USAGE` | argumento, option ou subcommand inválido; nome de distro, caminho do Windows ou login inválido; `distro remove` com `--confirm` diferente do nome; `auto`, `install`, `update`, `remove`, `skill`, `shell` e `user` no Windows; `upgrade` a partir do código-fonte; o binário sem argumentos fora de um TTY | confira `--help` do command e o valor passado |
| 3 | `CONFIG` | `settings.json` ou `edition.json` inválido; leitura do Windows com falha; `wsl.exe` ou `dism.exe` com falha; virtualização desligada; distro em WSL 1; estado que não confere depois de `distro start` ou `distro stop`; destino de exportação que já existe; pasta de importação com conteúdo | leia `error.details`, corrija o host e rode de novo |
| 4 | `CREDENTIALS` | `credentials` e seus subcommands, quando o cofre está ilegível, a chave mestra falta ou o nome não existe | grave a credencial com `{{bin}} credentials set <nome>` ou recupere a chave |
| 5 | `NETWORK_OR_API` | `upgrade` e `distro provision` quando `version.json`, o binário, o `SHA256SUMS` ou a assinatura não conferem; a Remote no convidado sem rede | veja proxy e DNS em [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | sem `wsl.exe`, `dism.exe` ou `powershell.exe`; distro que não está registrada; arquivo de importação ausente; caminho de `config` ausente | rode `{{bin}} init`, confira o nome em `{{bin}} distro list` ou o caminho |
| 7 | `PERMISSION` | `init` quando `dism.exe` exige PowerShell elevado; `config`, `credentials`, `upgrade`, `distro export` e `distro import` sem permissão no arquivo ou na pasta; a Remote no convidado | abra um PowerShell elevado do mesmo usuário ou corrija a permissão do caminho |
| 8 | `NO_TTY` | `tui` e `distro shell` fora de um terminal, com `--json` ou pelo MCP | rode no Windows Terminal, ou use o CLI e `--json` |
| 9 | `MCP` | `mcp`, quando o servidor não inicia ou perde o transporte stdio | confira a configuração do cliente MCP e o stderr do servidor |
| 10 | `PARTIAL` | `check` com o host pendente; `init` quando o `wsl.exe` não aparece depois dos recursos do Windows; `init` e `distro install` quando a distro não registra; `distro provision` quando a Remote devolve um código sem nome; `mcp install` com etapa que falhou | leia `error.details` e conclua o passo indicado no Windows |
| 11 | `UNSUPPORTED_SYSTEM` | todo command da edição fora de um Windows cliente x64 ou num Windows Server; `edition set wsl` fora dele; distro que não é Debian 12 ou 13; CPU do convidado fora de x64 e arm64 | rode no Windows cliente x64; para outra distro, use a Remote dentro dela |
| 12 | `ROOT` | `distro provision`, repassado da Remote no convidado; `edition set` como root fora do Windows | rode o preparo de novo com um login pessoal |
| 13 | `SUDO_PASSWORD` | `distro provision`, repassado da Remote quando o `sudo` pede senha sem terminal | passe `--nopasswd` ou prepare o `sudo` dentro da distro |
| 14 | `DISK_SPACE` | nenhum command da WSL no host; pode vir da Remote dentro da distro | libere espaço no disco do Windows e rode de novo |
| 15 | `EDITION_REQUIRED` | edição ausente no comando e no estado, fora do Windows e do macOS | passe `wsl` ou use `setupvibe edition set` |
| 20 | `REBOOT_PENDING` | `init` quando o Windows tem reinício pendente, também no `--dry-run`; `init` e `distro install` quando `dism.exe` ou `wsl.exe` pedem reinício (código 3010) | reinicie o Windows, entre com o mesmo usuário e rode o command de novo |
| 30 | `LOCKED` | `init`, `distro install`, `distro start`, `distro stop`, `distro provision`, `distro export`, `distro import` e `distro remove` quando outra operação segura a trava | espere a outra operação terminar e rode de novo |
| 130 | `INTERRUPTED` | qualquer command interrompido com Ctrl+C; `credentials clear` quando você recusa a confirmação; `distro provision` repassado da Remote | nada foi concluído; rode de novo quando quiser |

## Por command

| Command | Códigos além de 0, 1 e 2 |
| --- | --- |
| `setupvibe edition` | 3 |
| `setupvibe edition set` | 11, 12 |
| `{{bin}} tui` | 8, 11 |
| `{{bin}} system` | 11 |
| `{{bin}} upgrade` | 5, 7, 11 |
| `{{bin}} report` | 11 |
| `{{bin}} about` | 11 |
| `{{bin}} config` | 3, 6, 7, 11 |
| `{{bin}} config list` | 3, 6, 7, 11 |
| `{{bin}} config get` | 3, 6, 7, 11 |
| `{{bin}} config set` | 3, 6, 7, 11 |
| `{{bin}} config unset` | 3, 6, 7, 11 |
| `{{bin}} config path` | 11 |
| `{{bin}} config schema` | 11 |
| `{{bin}} credentials` | 4, 6, 7, 11, 130 |
| `{{bin}} credentials set` | 3, 4, 6, 7, 11, 130 |
| `{{bin}} credentials get` | 4, 6, 7, 11, 130 |
| `{{bin}} credentials list` | 4, 6, 7, 11, 130 |
| `{{bin}} credentials remove` | 3, 4, 6, 7, 11, 130 |
| `{{bin}} credentials status` | 11 |
| `{{bin}} credentials clear` | 4, 6, 7, 11, 130 |
| `{{bin}} credentials rotate-key` | 4, 6, 7, 11, 130 |
| `{{bin}} mcp` | 9 |
| `{{bin}} mcp install` | 10, 11 |
| `{{bin}} doctor` | 3, 6, 11 |
| `{{bin}} init` | 3, 6, 7, 10, 11, 20, 30 |
| `{{bin}} distro` | 11 |
| `{{bin}} distro list` | 3, 6, 11 |
| `{{bin}} distro install` | 3, 6, 10, 11, 20, 30 |
| `{{bin}} distro status` | 3, 6, 11 |
| `{{bin}} distro start` | 3, 6, 11, 30 |
| `{{bin}} distro stop` | 3, 6, 11, 30 |
| `{{bin}} distro shell` | 3, 6, 8, 11 |
| `{{bin}} distro provision` | 3, 5, 6, 7, 10, 11, 12, 13, 30, 130 |
| `{{bin}} distro export` | 3, 6, 7, 11, 30 |
| `{{bin}} distro import` | 3, 6, 7, 11, 30 |
| `{{bin}} distro remove` | 3, 6, 11, 30 |
| `{{bin}} list` | 3, 6, 11 |
| `{{bin}} check` | 3, 6, 10, 11 |
| `{{bin}} docs` | nenhum |
| `{{bin}} completion` | nenhum |

## No PowerShell

O PowerShell guarda o código do último programa em `$LASTEXITCODE`:

```powershell
{{bin}} check ; $LASTEXITCODE   # 0 pronto, 10 pendente
{{bin}} init   # depois de um reinício, rode de novo
if ($LASTEXITCODE -eq 20) { Restart-Computer -Confirm }   # reinicia com confirmação
{{bin}} distro status Debian --json | ConvertFrom-Json   # o envelope traz error.code
```

## No `--json`

Um erro sai no envelope, com código, nome, mensagem e detalhes:

```json
{ "ok": false, "command": "setupvibe wsl init", "error": { "code": 20, "name": "REBOOT_PENDING", "message": "Restart Windows, sign in as the same user and run setupvibe wsl init again." } }
```

O `data` do envelope nunca carrega valor de credencial. Leia `error.code` antes de `error.message`.
