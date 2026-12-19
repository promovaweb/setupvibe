# {{title}} documentation

`{{bin}}` prepares and maintains a headless development environment on Debian
and Ubuntu: a VPS, a machine without a display and a Debian guest in WSL 2 or
QEMU. It installs the system base, creates or adopts the working account,
configures SSH, Zsh, mise and Starship, and lets you choose the inventory
runtimes, with versions pinned in the binary.

The same executable has three modes:

| Mode | How to enter | For |
| --- | --- | --- |
| TUI | `setupvibe` without arguments in an interactive terminal | people |
| CLI | `{{bin}} <command> [options]`, with text or `--json` | people, scripts and agents |
| MCP | `{{bin}} mcp`, a Model Context Protocol server over stdio | agents |

The three share the configuration (`~/.setupvibe/settings.json`), the encrypted
vault (`~/.setupvibe/credentials.json`) and the exit code table. The `remote`
prefix selects the edition for that invocation. Without a prefix, the CLI uses
the saved edition and reports it on stderr; without an explicit or saved
edition, commands exit with code 15 (`EDITION_REQUIRED`). Save the choice with
`setupvibe edition set remote`. In the TUI, press `E`.

## First installation

On the VPS, log in over SSH or through the provider console. The binary goes to
`~/.local/bin/setupvibe` for a regular user and to `/usr/local/bin/setupvibe`
for root.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-setupvibe.sh
sh install-setupvibe.sh
setupvibe --version
```

On a minimal image, install `ca-certificates` and `curl` through APT before the
download. If the command is not on the PATH, use the printed path or
`export PATH="$HOME/.local/bin:$PATH"`.

## Preparing the machine

`init` requires Debian or Ubuntu without a graphical session, including a
Debian guest in WSL 2 or QEMU. Root names the working account with `--user`; a
regular user only prepares their own account. Start with the plan:

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
{{bin}} init --user dev --ssh-key ./dev.pub
```

The second command asks for the new account password on the terminal, without
echo. In automation, use `--password-stdin`; for a new key-only account with
passwordless sudo, use `--nopasswd`. When you repeat it, the UID, password and
keys are preserved.

## Checking and connecting

```bash
{{bin}} doctor --json
{{bin}} tailscale status
{{bin}} tailscale login
```

`doctor` checks Git, Zsh, mise, Starship and Tailscale on the PATH of an SSH
session without a login shell, and tells a stopped daemon, a pending pairing
and a device waiting for approval apart. `login` shows the URL and QR on the
terminal. After pairing, publish a local service with
`{{bin}} tailscale serve add --port 3000 --path /app`.

## Choosing the stack

```bash
{{bin}} list
{{bin}} install node php --dry-run
{{bin}} install node php
{{bin}} check
```

`install` resolves dependencies, installs through the inventory method and
checks the binary on the target user PATH. `check` compares with the pinned
version. Composer, Laravel, Python and uv, Ruby and Bundler, Go, Rust, Bun and
pnpm are independent selections. For unattended provisioning, use `{{bin}} auto`
with `--dry-run` and then with `--profile`.

## Maintenance

```bash
{{bin}} doctor --fix
{{bin}} upgrade --check
{{bin}} upgrade
{{bin}} config export /tmp/selecao.json
{{bin}} report --output ./setupvibe-report.md
```

`upgrade` replaces the binary with the channel version, verified against
SHA256SUMS and, when cosign is installed, its signature. `config export` and
`config import` repeat the selection on another machine. `report` writes a
Markdown file without secrets to attach to an issue.

## Map

- [cli.md](cli.md): the Remote command sequence, from `init` to diagnostics.
- [tui.md](tui.md): Home, modules, keys and the Tailscale login with QR.
- [mcp.md](mcp.md): stdio server, client configuration and tools.
- [configuration.md](configuration.md): state files, preferences, credentials and variables.
- [exit-codes.md](exit-codes.md): the code table and how to handle each class.
- [troubleshooting.md](troubleshooting.md): symptom, cause and command for common failures.
- [migration.md](migration.md): what `migrate` converts from an old machine.

## Embedded documentation

```bash
{{bin}} --skill
{{bin}} --skill cli
{{bin}} --skill reference
{{bin}} docs inventory
```

`--skill` and `docs` accept `cli`, `tui`, `mcp`, `config`, `exit-codes`,
`troubleshooting`, `migration`, `inventory` and `reference`. `reference` brings
the short tree of commands, options and exit codes; `inventory` brings the
profiles and items by category. `SETUPVIBE_LANG` or `--lang` select the
language. Command, option and key names and `--json` fields are in English.

[Command map](../../../docs/en/commands.md) · [SetupVibe Remote guide](../../../docs/en/editions/remote/README.md)
