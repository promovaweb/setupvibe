# Remote exit codes

Zero means success. Each failure family has a fixed number. Scripts and agents
must handle the code before interpreting the message.

| Code | Name | What to do |
| --- | --- | --- |
| 0 | `SUCCESS` | continue to the next step |
| 1 | `GENERIC_ERROR` | read the message and the `report`; without a clear cause, attach the report to an issue |
| 2 | `USAGE` | check the command `--help` and the value passed |
| 3 | `CONFIG` | fix the state file or run the command the message asks for |
| 4 | `CREDENTIALS` | store the credential with `credentials set` or recover the master key; for `proxmox`, give the secret with `proxmox connection edit <name> --token-env <variable>` |
| 5 | `NETWORK_OR_API` | see proxy, CA, DNS and clock in [troubleshooting.md](troubleshooting.md); for `proxmox`, test the connection and check the address, the token and the certificate |
| 6 | `NOT_FOUND` | create the file, choose another key or install the tool first; for `proxmox`, check the connection with `proxmox connection list` and the number with `proxmox guests` |
| 7 | `PERMISSION` | fix the owner and mode of the given path; for `proxmox`, check the token privileges or the sudo rule for `pvesh` |
| 8 | `NO_TTY` | run it on the terminal, or use the CLI with `--json` |
| 9 | `MCP` | check the MCP client configuration and the server stderr |
| 10 | `PARTIAL` | read the log; part of the steps stayed applied |
| 11 | `UNSUPPORTED_SYSTEM` | check `{{bin}} system`; the system or architecture is not supported |
| 12 | `ROOT` | root ran a command without `--user`; name the working account |
| 13 | `SUDO_PASSWORD` | run it on the terminal or create the rule with `user nopasswd` |
| 14 | `DISK_SPACE` | free space and run it again |
| 15 | `EDITION_REQUIRED` | pass `remote` in the command or run `setupvibe edition set remote` |
| 20 | `REBOOT_PENDING` | restart and run `auto` again, or pass `--reboot` |
| 30 | `LOCKED` | wait for the other run to finish; the lock has the PID |
| 130 | `INTERRUPTED` | nothing was completed; run it again when you want |

## Codes per command

| Command | Declared codes beyond 0, 1 and 2 |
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

`tailscale` returns 6 when the client is not installed, 3 when the state or the
configuration cannot be read, 5 in the network check and 7 when the daemon
refuses the operation. The `serve` subcommands also return 2 for an invalid
route or port.

## In the shell

Read the code into its own variable. Negating the command with `!` loses the
real value, because `$?` becomes the negation result.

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

A provisioning that accepts partial failure tests 10 before 1:

```bash
{{bin}} auto --json --user deploy
code=$?
if [ "$code" -eq 10 ]; then
  echo "part of the items failed; the log is in ~/.setupvibe/logs"
elif [ "$code" -ne 0 ]; then
  echo "auto stopped with $code"
fi
```

## In `--json`

An error comes in the envelope, with code, name and details:

```json
{ "ok": false, "command": "setupvibe credentials get", "error": { "code": 4, "name": "CREDENTIALS", "message": "Credential \"github.token\" not found." } }
```

The envelope `data` never carries a credential value. Read `error.code` before
`error.message`, because the message may change between versions. The full
table also comes from `{{bin}} --skill exit-codes` and the `exit_codes` tool.
