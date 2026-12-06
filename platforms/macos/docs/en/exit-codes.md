# Exit codes

Zero is success. Each failure family has a fixed number, the same in every edition. Scripts and agents handle the code before reading the message. With `--json`, the error envelope repeats the number in `error.code` and the name in `error.name`.

| Code | Name | When the macOS edition returns it | What to do |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | every command, when the operation finishes; `init --dry-run` and `doctor` with nothing pending | go on to the next step |
| 1 | `GENERIC_ERROR` | an unclassified failure; `skill --` when Vercel Skills fails; `config export` or `report --output` unable to write | read the message; with no clear cause, run `{{bin}} report` and attach it to an issue |
| 2 | `USAGE` | invalid argument, option or subcommand; `edition set` with an edition outside the list; `auto` with an unknown profile or ID; `remove` and `self uninstall` without `--yes` outside a terminal; `ssh key create` with an invalid name or a passphrase requested without a terminal; `upgrade` from source | check the command `--help` and the value passed |
| 3 | `CONFIG` | invalid `settings.json`; `install`, `update` and `config import` before `init`; `init --config` with an invalid file; a skill changed outside SetupVibe | fix the named file or run `{{bin}} init` |
| 4 | `CREDENTIALS` | `credentials` with an unreadable vault, wrong key or missing name; `ssh key create` when `ssh-keygen` does not finish | save the credential or recover the master key |
| 5 | `NETWORK_OR_API` | `auto` without network or with the clock off; `upgrade` without network or with an invalid signature; a failed skill download | see proxy, CA and DNS in [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | `ssh` without the OpenSSH client; `install` of a project distributed only as a skill; `remove --external` of an unknown tool; a skill outside the catalog; a file removed during access | install the tool, pick another ID or create the file |
| 7 | `PERMISSION` | `config`, `credentials`, `upgrade` and `skill` when the file, folder or binary cannot be read or replaced | fix the owner and mode of the path; with the binary in `/usr/local/bin`, use sudo for `upgrade` |
| 8 | `NO_TTY` | `tui` without a terminal | run it in a terminal or use the CLI with `--json` |
| 9 | `MCP` | `mcp` when the server does not start or loses stdio | check the client configuration and stderr |
| 10 | `PARTIAL` | `init` and `doctor` with a pending unit; `auto`, `install`, `remove`, `update`, `check`, `shell apply`, `shell remove`, `migrate`, `self uninstall`, `config import` and `mcp install` with a failed step; `ssh copy-id` and `ssh test` without confirming the key | read the pending line or the log; the message carries the path |
| 11 | `UNSUPPORTED_SYSTEM` | the startup check, outside macOS 12 or later on Intel or Apple Silicon; `edition set` with an edition that does not run on a Mac; `upgrade` without a platform binary; an unsupported catalog CLI | check `{{bin}} system` and the macOS version |
| 12 | `ROOT` | the startup check, when the process runs as root (for example, `sudo setupvibe macos init`) | run as a regular user; `init` asks for sudo only on the steps that need it |
| 13 | `SUDO_PASSWORD` | `init` and `doctor --fix` on a system step without `--allow-elevation`; `auto` without passwordless sudo; methods that use sudo without a terminal | run in a terminal with `--allow-elevation`, or create a passwordless sudo rule |
| 14 | `DISK_SPACE` | `auto` and `skill` without enough free space | free space and run again |
| 15 | `EDITION_REQUIRED` | no command of the macOS edition: the `macos` prefix or the implicit Mac edition always resolve the edition | pass the edition, or use `setupvibe edition set macos` |
| 20 | `REBOOT_PENDING` | declared by `init`, `doctor` and `auto`; on macOS the restart request is never detected | restart and run again |
| 30 | `LOCKED` | `init`, `doctor --fix`, `auto` and `skill` when another run holds `~/.setupvibe/run.lock` | wait for the other run to finish |
| 130 | `INTERRUPTED` | Ctrl+C on any command; a refusal in `remove`, `self uninstall` and `credentials clear` | nothing was completed; run again when you want |

## Per command

Each command declares its codes in `--opencli` and `--help`, besides 0, 1 and 2, which apply to all. The startup check may return 11 and 12 on any command except `edition`, `docs`, `completion` and `mcp` without `install`, so every other command declares both codes.

| Command | Declared codes |
| --- | --- |
| `edition` | 3 |
| `edition set` | 11, 12 |
| `tui` | 8, 11, 12 |
| `system` | 11, 12 |
| `init` | 3, 5, 6, 10, 11, 12, 13, 20, 30 |
| `auto` | 5, 10, 11, 12, 13, 14, 20, 30, 130 |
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
| `ssh key` | 11, 12 |
| `ssh key list` | 6, 10, 11, 12 |
| `ssh key create` | 4, 6, 11, 12 |
| `ssh copy-id` | 6, 10, 11, 12 |
| `ssh test` | 6, 10, 11, 12 |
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
| `doctor` | 3, 5, 6, 10, 11, 12, 13, 20, 30 |
| `completion` | – |

## Limits

The table applies to this binary version. There is no command of its own for the table: the list comes from `--help`, `{{bin}} --skill exit-codes`, the `exit_codes` tool and the `setupvibe://exit-codes` MCP resource. The binary's description of `EDITION_REQUIRED` lists the seven editions; on a Mac it never shows up.
