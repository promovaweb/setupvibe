# Exit codes da Remote

Zero é sucesso. Cada família de falha tem um número fixo. Scripts e agentes
devem tratar o code antes de interpretar a mensagem.

| Code | Name | O que fazer |
| --- | --- | --- |
| 0 | `SUCCESS` | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | leia a mensagem e o `report`; sem causa clara, anexe o relatório numa issue |
| 2 | `USAGE` | confira `--help` do comando e o valor passado |
| 3 | `CONFIG` | corrija o arquivo de estado ou rode o comando que a mensagem pede |
| 4 | `CREDENTIALS` | grave a credencial com `credentials set` ou recupere a master key; no `proxmox`, informe o segredo com `proxmox connection edit <name> --token-env <variável>` |
| 5 | `NETWORK_OR_API` | veja proxy, CA, DNS e relógio em [troubleshooting.md](troubleshooting.md); no `proxmox`, teste a conexão e confira o endereço, o token e o certificado |
| 6 | `NOT_FOUND` | crie o arquivo, escolha outra key ou instale a ferramenta primeiro; no `proxmox`, confira a conexão com `proxmox connection list` e o número com `proxmox guests` |
| 7 | `PERMISSION` | corrija o dono e o modo do caminho indicado; no `proxmox`, confira os privilégios do token ou a regra de sudo do `pvesh` |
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
| `edition` | 3 |
| `edition set` | 11, 12 |
| `tui` | 8, 11, 12 |
| `system` | 11, 12 |
| `init` | 3, 5, 7, 10, 11, 12, 13, 30, 130 |
| `auto` | 5, 10, 11, 12, 13, 14, 20, 30, 130 |
| `tailscale` | 11, 12 |
| `tailscale status` | 3, 6, 11, 12 |
| `tailscale netcheck` | 5, 11, 12 |
| `tailscale login` | 3, 6, 11, 12 |
| `tailscale serve` | 11, 12 |
| `tailscale serve list` | 3, 11, 12 |
| `tailscale serve add` | 3, 7, 11, 12 |
| `tailscale serve remove` | 3, 7, 11, 12 |
| `list` | 11, 12 |
| `install` | 3, 6, 10, 11, 12, 13 |
| `remove` | 6, 10, 11, 12, 13, 130 |
| `update` | 3, 10, 11, 12, 13 |
| `check` | 10, 11, 12 |
| `shell` | 11, 12 |
| `shell apply` | 10, 11, 12, 13 |
| `shell remove` | 10, 11, 12 |
| `migrate` | 10, 11, 12, 13 |
| `upgrade` | 5, 7, 11, 12 |
| `skill` | 11, 12 |
| `skill list` | 3, 6, 7, 10, 11, 12 |
| `skill install` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill update` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill remove` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `report` | 11, 12 |
| `self` | 11, 12 |
| `self uninstall` | 10, 11, 12, 13, 130 |
| `ssh` | 11, 12 |
| `ssh copy-id` | 6, 11, 12 |
| `user` | 11, 12 |
| `user list` | 6, 11, 12 |
| `user create` | 10, 11, 12, 13, 130 |
| `user sudo` | 10, 11, 12, 13 |
| `user nopasswd` | 10, 11, 12, 13 |
| `about` | 11, 12 |
| `config` | 3, 6, 7, 11, 12 |
| `config list` | 3, 6, 7, 11, 12 |
| `config get` | 3, 6, 7, 11, 12 |
| `config set` | 3, 6, 7, 11, 12 |
| `config unset` | 3, 6, 7, 11, 12 |
| `config path` | 11, 12 |
| `config schema` | 11, 12 |
| `config export` | 11, 12 |
| `config import` | 3, 10, 11, 12, 13 |
| `credentials` | 4, 6, 7, 11, 12, 130 |
| `credentials set` | 3, 4, 6, 7, 11, 12, 130 |
| `credentials get` | 4, 6, 7, 11, 12, 130 |
| `credentials list` | 4, 6, 7, 11, 12, 130 |
| `credentials remove` | 3, 4, 6, 7, 11, 12, 130 |
| `credentials status` | 11, 12 |
| `credentials clear` | 4, 6, 7, 11, 12, 130 |
| `credentials rotate-key` | 4, 6, 7, 11, 12, 130 |
| `mcp` | 9 |
| `mcp install` | 10, 11, 12 |
| `docs` | – |
| `doctor` | 3, 10, 11, 12 |
| `completion` | – |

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
