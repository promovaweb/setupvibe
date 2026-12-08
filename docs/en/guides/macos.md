# macOS edition guide

This guide prepares a Mac for development, in the session account. Each step
shows the command and links to its section in the [macOS
reference](../../../platforms/macos/docs/en/README.md), which lists the
options, the output and the exit codes.

## Requirements

- macOS 12 or later, on Intel or Apple Silicon.
- The account you use every day, with administrator rights for the steps that
  need sudo. The edition refuses root.
- HTTPS access to GitHub and Homebrew.

## Install the binary

In Terminal, download the v2 installer and review the preview.
`SETUPVIBE_CHANNEL` accepts `stable` (the default) and `beta`;
`SETUPVIBE_VERSION` pins a published release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition macos
SETUPVIBE_CHANNEL=beta sh install.sh --edition macos
setupvibe --version
```

The installer verifies the SHA-256 checksum, writes the binary to
`~/.local/bin` and removes the quarantine attribute. If the shell cannot find
`setupvibe`, use the printed path or `export PATH="$HOME/.local/bin:$PATH"`.

## Save the edition

On macOS, a command without an edition uses `macos` when no edition is saved.
Save the choice anyway, so the TUI opens straight in the edition and the
preference is recorded.

```bash
setupvibe edition set macos
setupvibe edition
```

![Edition picker opened with E, with macOS suggested](../../images/tui/en/macos-edicao.png)

Reference: [`edition set`](../../../platforms/macos/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the account

`init` prepares the session account and adopts what is already there: Command
Line Tools, Git, Zsh, mise in `~/.local/bin/mise`, Starship, the SetupVibe
blocks in `.zshenv` and `.zshrc`, Homebrew and Tailscale. Review the plan
first. Steps that need sudo run only with `--allow-elevation`; without it, the
Command Line Tools open the `xcode-select --install` dialog.

```bash
setupvibe macos system
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

Reference: [`system`](../../../platforms/macos/docs/en/cli.md#bin-system),
[`init`](../../../platforms/macos/docs/en/cli.md#bin-init).

## Install the tools

Preview the `essencial` profile and apply it. To pick items one by one, read
the list, install and check the pinned version.

```bash
setupvibe macos auto --profile essencial --dry-run
setupvibe macos auto --profile essencial
setupvibe macos list --category languages
setupvibe macos install go rust --dry-run
setupvibe macos install go rust
setupvibe macos check go rust
```

![macOS Inventory with one item marked to install](../../images/tui/en/macos-inventario.png)

![macOS install plan: --dry-run steps before confirming](../../images/tui/en/macos-plano.png)

![macOS install result, done](../../images/tui/en/macos-resultado.png)

Reference: [`auto`](../../../platforms/macos/docs/en/cli.md#bin-auto),
[`list`](../../../platforms/macos/docs/en/cli.md#bin-list),
[`install`](../../../platforms/macos/docs/en/cli.md#bin-install),
[`check`](../../../platforms/macos/docs/en/cli.md#bin-check).

## Install a bundle and read an item card

A bundle groups the items of one subject and installs only what is missing.
`show` prints the card of one item: what it does, versions, binary path,
links and dependencies.

```bash
setupvibe macos bundle list
setupvibe macos bundle show python
setupvibe macos bundle install python --exclude uv --dry-run
setupvibe macos show jq
```

Reference: [`bundle list`](../../../platforms/macos/docs/en/cli.md#bin-bundle-list),
[`bundle show`](../../../platforms/macos/docs/en/cli.md#bin-bundle-show),
[`bundle install`](../../../platforms/macos/docs/en/cli.md#bin-bundle-install),
[`show`](../../../platforms/macos/docs/en/cli.md#bin-show).

## Configure the shell

`shell apply` writes the SetupVibe block, the aliases, the Starship preset and
the tmux settings. Review the plan and reopen the terminal after applying it.

```bash
setupvibe macos shell apply --dry-run
setupvibe macos shell apply
```

![Shell category of the macOS Inventory](../../images/tui/en/macos-shell.png)

Reference: [`shell apply`](../../../platforms/macos/docs/en/cli.md#bin-shell-apply),
[`shell remove`](../../../platforms/macos/docs/en/cli.md#bin-shell-remove).

## Reach servers over SSH

Create an Ed25519 key with a name of your choice, authorize the public key on
the server and test a session without a password.

```bash
setupvibe macos ssh key list
setupvibe macos ssh key create --name vps-dev
setupvibe macos ssh copy-id dev@vps --key ~/.ssh/vps-dev.pub
setupvibe macos ssh test dev@vps --key ~/.ssh/vps-dev.pub
```

To prepare the server, install Remote on it and follow the [Remote
guide](remote.md).

Reference: [`ssh key create`](../../../platforms/macos/docs/en/cli.md#bin-ssh-key-create),
[`ssh copy-id`](../../../platforms/macos/docs/en/cli.md#bin-ssh-copy-id),
[`ssh test`](../../../platforms/macos/docs/en/cli.md#bin-ssh-test).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the Doctor, the logs,
the tailnet and the machine resources.

```bash
setupvibe macos tui
setupvibe macos tui --tab inventory
```

![macOS TUI Home: module cards with a live summary and the next step](../../images/tui/en/macos-inicio.png)

Reference: [`tui`](../../../platforms/macos/docs/en/cli.md#bin-tui), [screens
and keys](../../../platforms/macos/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine and install the
catalog skills for the agent you use.

```bash
setupvibe macos mcp install --dry-run
setupvibe macos mcp install
setupvibe macos skill install promovaweb --dry-run
```

Reference: [`mcp install`](../../../platforms/macos/docs/en/cli.md#bin-mcp-install),
[`skill install`](../../../platforms/macos/docs/en/cli.md#bin-skill-install),
[MCP tools](../../../platforms/macos/docs/en/mcp.md).

## Maintain the installation

`doctor` inspects the executables, the environment and the Tailscale
connection; with `--fix`, it applies the kit repairs. `upgrade --check`
queries the channel. Before uninstalling, review the `self uninstall` plan.

```bash
setupvibe macos doctor
setupvibe macos doctor --fix --allow-elevation
setupvibe macos update --dry-run
setupvibe macos upgrade --check
setupvibe macos self uninstall --dry-run
```

If you come from SetupVibe 1, preview the conversion with
`setupvibe macos migrate --dry-run`.

![macOS Doctor: problems, warnings and the command that fixes each](../../images/tui/en/macos-doctor.png)

![macOS Logs: runs and the events of the selected one](../../images/tui/en/macos-logs.png)

Reference: [`doctor`](../../../platforms/macos/docs/en/cli.md#bin-doctor),
[`update`](../../../platforms/macos/docs/en/cli.md#bin-update),
[`upgrade`](../../../platforms/macos/docs/en/cli.md#bin-upgrade),
[`self uninstall`](../../../platforms/macos/docs/en/cli.md#bin-self-uninstall),
[`migrate`](../../../platforms/macos/docs/en/cli.md#bin-migrate).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 | The system is not macOS or is older than 12. Check with `setupvibe macos system`. |
| Exit code 12 | You ran as root. Use the session account. |
| Exit code 13 | A step needs sudo. Run it again with `--allow-elevation` in an interactive terminal. |
| The Command Line Tools dialog opened | Finish the installation in the dialog and run `setupvibe macos init` again. |
| `setupvibe` not found | Add `~/.local/bin` to `PATH` or use the path printed by the installer. |

More symptoms in
[troubleshooting](../../../platforms/macos/docs/en/troubleshooting.md) and
every code in [exit codes](../../../platforms/macos/docs/en/exit-codes.md).
