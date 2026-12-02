# Remote exit codes

Zero means success. Each failure family has a fixed number. Scripts and agents
must handle the code before interpreting the message.

| Code | Name | What to do |
| --- | --- | --- |
| 0 | `SUCCESS` | continue to the next step |
| 1 | `GENERIC_ERROR` | read the message and the `report`; without a clear cause, attach the report to an issue |
| 2 | `USAGE` | check the command `--help` and the value passed |
| 3 | `CONFIG` | fix the state file or run the command the message asks for |
| 4 | `CREDENTIALS` | store the credential with `credentials set` or recover the master key |
| 5 | `NETWORK_OR_API` | see proxy, CA, DNS and clock in [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | create the file, choose another key or install the tool first |
| 7 | `PERMISSION` | fix the owner and mode of the given path |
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
| `config` and subcommands | 3, 6, 7 |
| `config import` | 3, 10, 11, 13 |
| `credentials get`, `list`, `clear`, `rotate-key` | 4, 6, 7, 130 |
| `credentials set`, `credentials remove` | 3, 4, 6, 7, 130 |
| `mcp` | 9 |
| `mcp install` | 10 |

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
