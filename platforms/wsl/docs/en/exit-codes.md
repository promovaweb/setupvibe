# Exit codes

Zero is success. Each failure family has a fixed number, the same in every edition. Scripts and agents should handle the code before reading the message, which may change between versions.

| Code | Name | WSL commands that return it | What to do |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | all, when the operation finishes; `doctor` even with a pending host | move on to the next step |
| 1 | `GENERIC_ERROR` | all, when a failure escapes classification; `report` when it cannot write `--output` | read the message; without a clear cause, run `{{bin}} report` and attach it to an issue |
| 2 | `USAGE` | an invalid argument, option or subcommand; an invalid distribution name, Windows path or login; `distro remove` with `--confirm` different from the name; `auto`, `install`, `update`, `remove`, `skill`, `shell` and `user` on Windows; `upgrade` from source; the binary without arguments outside a TTY | check the command `--help` and the value you passed |
| 3 | `CONFIG` | invalid `settings.json` or `edition.json`; a failed Windows reading; a failing `wsl.exe` or `dism.exe`; virtualization disabled; a WSL 1 distribution; a state that does not match after `distro start` or `distro stop`; an export target that already exists; an import folder with content | read `error.details`, fix the host and run it again |
| 4 | `CREDENTIALS` | `credentials` and its subcommands, when the vault is unreadable, the master key is missing or the name does not exist | store the credential with `{{bin}} credentials set <name>` or recover the key |
| 5 | `NETWORK_OR_API` | `upgrade` and `distro provision` when `version.json`, the binary, `SHA256SUMS` or the signature do not match; Remote in the guest without network | check proxy and DNS in [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | no `wsl.exe`, `dism.exe` or `powershell.exe`; a distribution that is not registered; a missing import file; a missing `config` path | run `{{bin}} init`, check the name in `{{bin}} distro list` or the path |
| 7 | `PERMISSION` | `init` when `dism.exe` needs an elevated PowerShell; `config`, `credentials`, `upgrade`, `distro export` and `distro import` without permission on the file or folder; Remote in the guest | open an elevated PowerShell as the same user or fix the path permission |
| 8 | `NO_TTY` | `tui` and `distro shell` outside a terminal, with `--json` or through MCP | run it in Windows Terminal, or use the CLI and `--json` |
| 9 | `MCP` | `mcp`, when the server does not start or loses the stdio transport | check the MCP client configuration and the server stderr |
| 10 | `PARTIAL` | `check` with a pending host; `init` when `wsl.exe` does not show up after the Windows features; `init` and `distro install` when the distribution does not register; `distro provision` when Remote returns a code without a name; `mcp install` with a failed step | read `error.details` and finish the step named in Windows |
| 11 | `UNSUPPORTED_SYSTEM` | every edition command outside a Windows x64 client or on Windows Server; `edition set wsl` outside one; a distribution that is not Debian 12 or 13; a guest CPU other than x64 and arm64 | run it on a Windows x64 client; for another distribution, use Remote inside it |
| 12 | `ROOT` | `distro provision`, passed through from Remote in the guest; `edition set` as root outside Windows | run the preparation again with a personal login |
| 13 | `SUDO_PASSWORD` | `distro provision`, passed through from Remote when `sudo` asks for a password without a terminal | pass `--nopasswd` or set up `sudo` inside the distribution |
| 14 | `DISK_SPACE` | no WSL command on the host; it may come from Remote inside the distribution | free space on the Windows disk and run it again |
| 15 | `EDITION_REQUIRED` | no edition in the command or the state, outside Windows and macOS | pass `wsl` or use `setupvibe edition set` |
| 20 | `REBOOT_PENDING` | `init` when Windows has a pending restart, also in `--dry-run`; `init` and `distro install` when `dism.exe` or `wsl.exe` ask for a restart (code 3010) | restart Windows, sign in as the same user and run the command again |
| 30 | `LOCKED` | `init`, `distro install`, `distro start`, `distro stop`, `distro provision`, `distro export`, `distro import` and `distro remove` when another operation holds the lock | wait for the other operation to finish and run it again |
| 130 | `INTERRUPTED` | any command interrupted with Ctrl+C; `credentials clear` when you decline the confirmation; `distro provision` passed through from Remote | nothing was completed; run it again when you want |

## By command

| Command | Codes besides 0, 1 and 2 |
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
| `{{bin}} docs` | none |
| `{{bin}} completion` | none |

## In PowerShell

PowerShell keeps the code of the last program in `$LASTEXITCODE`:

```powershell
{{bin}} check ; $LASTEXITCODE   # 0 ready, 10 pending
{{bin}} init   # after a restart, run it again
if ($LASTEXITCODE -eq 20) { Restart-Computer -Confirm }   # restarts with confirmation
{{bin}} distro status Debian --json | ConvertFrom-Json   # the envelope holds error.code
```

## In `--json`

An error comes in the envelope, with code, name, message and details:

```json
{ "ok": false, "command": "setupvibe wsl init", "error": { "code": 20, "name": "REBOOT_PENDING", "message": "Restart Windows, sign in as the same user and run setupvibe wsl init again." } }
```

The envelope `data` never carries a credential value. Read `error.code` before `error.message`.
