# Exit codes da Remote

Zero é sucesso. Cada família de falha tem um número fixo. Scripts e agentes
devem tratar o code antes de interpretar a mensagem.

| Code | Name | O que fazer |
| --- | --- | --- |
| 0 | `SUCCESS` | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | leia a mensagem e o `report`; sem causa clara, anexe o relatório numa issue |
| 2 | `USAGE` | confira `--help` do comando e o valor passado |
| 3 | `CONFIG` | corrija o arquivo de estado ou rode o comando que a mensagem pede |
| 4 | `CREDENTIALS` | grave a credencial com `credentials set` ou recupere a master key |
| 5 | `NETWORK_OR_API` | veja proxy, CA, DNS e relógio em [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | crie o arquivo, escolha outra key ou instale a ferramenta primeiro |
| 7 | `PERMISSION` | corrija o dono e o modo do caminho indicado |
| 8 | `NO_TTY` | rode no terminal, ou use o CLI com `--json` |
| 9 | `MCP` | confira a configuração do cliente MCP e o stderr do servidor |
| 10 | `PARTIAL` | leia o log; parte dos passos ficou aplicada |
| 11 | `UNSUPPORTED_SYSTEM` | confira `{{bin}} system`; o sistema ou a arquitetura não tem suporte |
| 12 | `ROOT` | root rodou um comando sem `--user`; indique a conta de trabalho |
| 13 | `SUDO_PASSWORD` | rode no terminal ou crie a regra com `user nopasswd` |
| 14 | `DISK_SPACE` | libere espaço e rode de novo |
| 15 | `EDITION_REQUIRED` | passe `remote` no comando ou use `setupvibe edition set remote` |
| 20 | `REBOOT_PENDING` | reinicie e rode o `auto` de novo, ou passe `--reboot` |
| 30 | `LOCKED` | espere a outra execução terminar; o lock traz o PID |
| 130 | `INTERRUPTED` | nada foi concluído; rode de novo quando quiser |

## Códigos por comando

| Comando | Codes declarados além de 0, 1 e 2 |
| --- | --- |
| `tui` | 8 |
| `system` | 11 |
| `init` | 3, 5, 7, 10, 11, 12, 13, 30, 130 |
| `tailscale status` | 3, 6 |
| `tailscale netcheck` | 5 |
| `tailscale login` | 3, 6 |
| `tailscale serve list` | 3 |
| `tailscale serve add` | 3, 7 |
| `tailscale serve remove` | 3, 7 |
| `auto` | 5, 10, 11, 12, 13, 14, 20, 30, 130 |
| `list` | 11 |
| `install` | 3, 6, 10, 11, 13 |
| `remove` | 6, 10, 11, 13, 130 |
| `update` | 3, 10, 11, 13 |
| `check` | 10, 11 |
| `doctor` | 3, 10, 11 |
| `upgrade` | 5, 7, 11 |
| `self uninstall` | 10, 13, 130 |
| `ssh copy-id` | 6 |
| `user list` | 6, 11 |
| `user create` | 10, 11, 13, 130 |
| `user sudo` | 10, 11, 13 |
| `user nopasswd` | 10, 11, 13 |
| `migrate` | 10, 11, 13 |
| `shell apply` | 10, 11, 13 |
| `shell remove` | 10 |
| `config` e subcommands | 3, 6, 7 |
| `config import` | 3, 10, 11, 13 |
| `credentials get`, `list`, `clear`, `rotate-key` | 4, 6, 7, 130 |
| `credentials set`, `credentials remove` | 3, 4, 6, 7, 130 |
| `mcp` | 9 |
| `mcp install` | 10 |

`tailscale` devolve 6 quando o cliente não está instalado, 3 quando o estado ou
a configuração não podem ser lidos, 5 no teste de rede e 7 quando o daemon
recusa a operação. Os subcommands de `serve` também devolvem 2 para rota ou
porta inválida.

## Em shell

Leia o code numa variável própria. Negar o comando com `!` perde o valor real,
porque `$?` passa a ser o resultado da negação.

```bash
{{bin}} doctor --json > /tmp/doctor.json
code=$?
case $code in
  0) echo "base conforms" ;;
  3) echo "there is a configuration finding; see /tmp/doctor.json" ;;
  10) echo "part of the items failed; see the log" ;;
  *) echo "failed with $code" ;;
esac
```

Um provisionamento que aceita falha parcial testa 10 antes de 1:

```bash
{{bin}} auto --json --user deploy
code=$?
if [ "$code" -eq 10 ]; then
  echo "part of the items failed; the log is in ~/.setupvibe/logs"
elif [ "$code" -ne 0 ]; then
  echo "auto stopped with $code"
fi
```

## No `--json`

Um erro sai no envelope, com code, nome e detalhes:

```json
{ "ok": false, "command": "setupvibe credentials get", "error": { "code": 4, "name": "CREDENTIALS", "message": "Credential \"github.token\" not found." } }
```

O `data` do envelope nunca carrega valor de credencial. Leia `error.code` antes
de `error.message`, porque a mensagem pode mudar entre versões. A tabela
completa também sai em `{{bin}} --skill exit-codes` e na tool `exit_codes`.
