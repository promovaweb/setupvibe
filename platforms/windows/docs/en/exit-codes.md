# Exit codes

Zero means success. Each failure family has a fixed number. Scripts and agents
must handle the code before reading the message. In PowerShell, the code of
the last process is in `$LASTEXITCODE`.

| Code | Name | When it shows on Windows | What to do |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | the operation finished | move to the next step |
| 1 | `GENERIC_ERROR` | a failure escaped without a classification | read the message; without a clear cause, run `{{bin}} report` and attach it to an issue |
| 2 | `USAGE` | invalid argument, option or subcommand; the binary without arguments outside a terminal; `auto` with an unknown profile or excluding a dependency; `install` without IDs; `ssh` with an invalid target or port; an MCP write without `confirm` | check the command `--help` and the value you passed |
| 3 | `CONFIG` | invalid `settings.json` or unknown key; a `--config` file that is invalid or holds credentials; `config import` before `init`; a skill copy changed outside SetupVibe | read the named field and fix the file |
| 4 | `CREDENTIALS` | unreadable vault, missing master key or unknown name; `ssh key create` when OpenSSH does not finish | save the credential with `credentials set` or recover the key |
| 5 | `NETWORK_OR_API` | `upgrade` when `version.json`, the binary or `SHA256SUMS` do not match; `skill` when Vercel Skills cannot download | check proxy, CA and DNS in [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | ID outside the catalog; PowerShell missing; `ssh-keygen` or `ssh` missing; Node.js missing for `skill`; `brandfy`, `companify`, `termfy` and `herdrfy` | install the missing item or use the right ID |
| 7 | `PERMISSION` | `config`, `credentials`, `skill` and `upgrade` when the file or the executable cannot be read, written or replaced | check the permissions of the named path |
| 8 | `NO_TTY` | `tui` outside a terminal | run it in Windows Terminal, or use the CLI with `--json` |
| 9 | `MCP` | `mcp` when the server does not start or loses stdio | check the MCP client configuration and stderr |
| 10 | `PARTIAL` | `init`, `auto`, `install` and `doctor` with a pending unit, such as the Tailscale session; `check` with a failed item; `doctor --repair-windows` with a failed step; `migrate`, `self uninstall`, `mcp install`, `skill` and `ssh` with a failing part | read `nextAction`, the findings and the log |
| 11 | `UNSUPPORTED_SYSTEM` | a host that is not a Windows x64 client with build 22621 or later; Windows Server; `remove` and `update`, always; `astrofy`, `ebookfy`, `mvpfy` and `stacksfy`; `edition set` with an edition that does not run on the host | check `{{bin}} system`; for the items, use Remote on Debian |
| 12 | `ROOT` | does not happen on Windows; it exists for Linux and macOS as root | nothing to do in this edition |
| 13 | `SUDO_PASSWORD` | a unit that needs administrator rights without `--allow-elevation`, or without an elevated PowerShell when the provider requires it | run again with `--allow-elevation` in an elevated PowerShell of the same user |
| 14 | `DISK_SPACE` | declared by the skill commands; this version does not return it on Windows | free space if it shows |
| 15 | `EDITION_REQUIRED` | does not happen on Windows, which uses `windows` when no edition is saved | nothing to do in this edition |
| 20 | `REBOOT_PENDING` | the `OpenSSH.Client` capability asked for a restart | restart Windows and run again as the same user |
| 30 | `LOCKED` | another run holds `~/.setupvibe/run.lock` | wait for the other run; check the PID in the lock |
| 130 | `INTERRUPTED` | Ctrl+C; refusal in `self uninstall` or `credentials clear` | nothing was completed; run it again when you want |

The single source is `shared/core/app/exit-codes.ts`. It feeds the exit code
section of every `--help`, `--opencli`, the MCP `exit_codes` tool and the
`setupvibe://exit-codes` resource.

## Per command

Each command declares its codes in `--opencli`, besides 0, 1 and 2, which
apply to every command. The startup check returns 11 on any command, except
`edition`, `completion`, `docs` and `mcp` without `install`, so every other
command declares 11. The refusals of each command are in [cli.md](cli.md).

| Command | Declared codes |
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

## Read the code in PowerShell

```powershell
{{bin}} doctor --json
$LASTEXITCODE
```

```powershell
{{bin}} init --allow-elevation
if ($LASTEXITCODE -eq 20) { Restart-Computer }
```
