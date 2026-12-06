# Exit codes

Zero é sucesso. Cada família de falha tem um número fixo. Scripts e agentes
devem tratar o code antes de interpretar a mensagem. No PowerShell, o code do
último processo fica em `$LASTEXITCODE`.

| Code | Name | Quando aparece no Windows | O que fazer |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | a operação terminou | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | uma falha escapou sem classificação | leia a mensagem; sem causa clara, rode `{{bin}} report` e anexe numa issue |
| 2 | `USAGE` | argumento, option ou subcommand inválido; o binário sem argumentos fora de um terminal; `auto` com perfil desconhecido ou exclusão de uma dependência; `install` sem IDs; `ssh` com alvo ou porta inválidos; escrita do MCP sem `confirm` | confira o `--help` do command e o valor passado |
| 3 | `CONFIG` | `settings.json` inválido ou chave desconhecida; arquivo de `--config` inválido ou com credenciais; `config import` antes do `init`; cópia de skill alterada fora do SetupVibe | leia o campo indicado e corrija o arquivo |
| 4 | `CREDENTIALS` | cofre ilegível, chave mestra ausente ou nome inexistente; `ssh key create` quando o OpenSSH não termina | grave a credencial com `credentials set` ou recupere a chave |
| 5 | `NETWORK_OR_API` | `upgrade` quando `version.json`, o binário ou o `SHA256SUMS` não conferem; `skill` quando o Vercel Skills não baixa | confira proxy, CA e DNS em [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | ID fora do catálogo; PowerShell ausente; `ssh-keygen` ou `ssh` ausentes; Node.js ausente para `skill`; `brandfy`, `companify`, `termfy` e `herdrfy` | instale o item que falta ou use o ID certo |
| 7 | `PERMISSION` | `config`, `credentials`, `skill` e `upgrade` quando o arquivo ou o executável não pode ser lido, gravado ou substituído | confira as permissões do caminho indicado |
| 8 | `NO_TTY` | `tui` fora de um terminal | rode no Windows Terminal, ou use o CLI com `--json` |
| 9 | `MCP` | `mcp` quando o servidor não inicia ou perde o stdio | confira a configuração do cliente MCP e o stderr |
| 10 | `PARTIAL` | `init`, `auto`, `install` e `doctor` com unidade pendente, como a sessão da Tailscale; `check` com item em falha; `doctor --repair-windows` com passo em falha; `migrate`, `self uninstall`, `mcp install`, `skill` e `ssh` com parte falhando | leia `nextAction`, os achados e o log |
| 11 | `UNSUPPORTED_SYSTEM` | host que não é Windows cliente x64 com build 22621 ou mais nova; Windows Server; `remove` e `update`, sempre; `astrofy`, `ebookfy`, `mvpfy` e `stacksfy`; `edition set` com edição que não roda no host | confira `{{bin}} system`; para os itens, use a Remote no Debian |
| 12 | `ROOT` | não ocorre no Windows; existe para Linux e macOS como root | nada a fazer nesta edição |
| 13 | `SUDO_PASSWORD` | unidade que pede administrador sem `--allow-elevation`, ou sem PowerShell elevado quando o provedor exige | rode de novo com `--allow-elevation` num PowerShell elevado do mesmo usuário |
| 14 | `DISK_SPACE` | declarado pelos commands de skill; esta versão não o devolve no Windows | libere espaço se aparecer |
| 15 | `EDITION_REQUIRED` | não ocorre no Windows, que usa `windows` quando não há edição salva | nada a fazer nesta edição |
| 20 | `REBOOT_PENDING` | a capability `OpenSSH.Client` pediu reinício | reinicie o Windows e rode de novo com o mesmo usuário |
| 30 | `LOCKED` | outra execução segura `~/.setupvibe/run.lock` | espere a outra execução; confira o PID na trava |
| 130 | `INTERRUPTED` | Ctrl+C; recusa em `self uninstall` ou `credentials clear` | nada foi concluído; rode de novo quando quiser |

A fonte única é `shared/core/app/exit-codes.ts`. Ela alimenta a seção de
exit codes de cada `--help`, o `--opencli`, a tool MCP `exit_codes` e a
resource `setupvibe://exit-codes`.

## Por command

Cada command declara seus codes em `--opencli`, além de 0, 1 e 2, que valem
para todos. A checagem de início devolve 11 em qualquer command, exceto
`edition`, `completion`, `docs` e `mcp` sem `install`, e por isso todos os
outros declaram 11. As recusas de cada command estão em [cli.md](cli.md).

| Command | Codes declarados |
| --- | --- |
| `edition` | 3 |
| `edition set` | 11, 12 |
| `tui` | 8, 11 |
| `system` | 11 |
| `init` | 3, 5, 6, 10, 11, 13, 20, 30 |
| `auto` | 3, 5, 6, 10, 11, 13, 20, 30 |
| `list` | 11 |
| `install` | 3, 5, 6, 10, 11, 13, 20, 30 |
| `remove` | 11 |
| `update` | 11 |
| `check` | 6, 10, 11 |
| `migrate` | 10, 11, 13 |
| `upgrade` | 5, 7, 11 |
| `skill` | 11 |
| `skill list` | 3, 6, 7, 10, 11 |
| `skill install` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill update` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill remove` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `report` | 11 |
| `self` | 11 |
| `self uninstall` | 10, 11, 13, 130 |
| `ssh` | 11 |
| `ssh key` | 11 |
| `ssh key list` | 6, 10, 11 |
| `ssh key create` | 4, 6, 11 |
| `ssh copy-id` | 6, 10, 11 |
| `ssh test` | 6, 10, 11 |
| `about` | 11 |
| `config` | 3, 6, 7, 11 |
| `config list` | 3, 6, 7, 11 |
| `config get` | 3, 6, 7, 11 |
| `config set` | 3, 6, 7, 11 |
| `config unset` | 3, 6, 7, 11 |
| `config path` | 11 |
| `config schema` | 11 |
| `config export` | 11 |
| `config import` | 3, 10, 11, 13 |
| `credentials` | 4, 6, 7, 11, 130 |
| `credentials set` | 3, 4, 6, 7, 11, 130 |
| `credentials get` | 4, 6, 7, 11, 130 |
| `credentials list` | 4, 6, 7, 11, 130 |
| `credentials remove` | 3, 4, 6, 7, 11, 130 |
| `credentials status` | 11 |
| `credentials clear` | 4, 6, 7, 11, 130 |
| `credentials rotate-key` | 4, 6, 7, 11, 130 |
| `mcp` | 9 |
| `mcp install` | 10, 11 |
| `docs` | – |
| `doctor` | 3, 5, 6, 10, 11, 13, 20, 30 |
| `completion` | – |

## Ler o code no PowerShell

```powershell
{{bin}} doctor --json
$LASTEXITCODE
```

```powershell
{{bin}} init --allow-elevation
if ($LASTEXITCODE -eq 20) { Restart-Computer }
```
