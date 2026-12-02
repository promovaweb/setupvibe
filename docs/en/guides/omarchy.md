# SetupVibe Omarchy

Install development tools on an Omarchy workstation running Arch Linux x64. Use your regular account. The edition detects Omarchy through `/usr/share/omarchy`.

## Install and save the edition

Download the v2 installer. Set `SETUPVIBE_CHANNEL` to `stable` (the default) or `beta`. To reproduce an installation, pin a published release with `SETUPVIBE_VERSION`, for example `2.0.0-dev.36`. Set the variable on the `sh` command.

```bash
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh -o install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition omarchy
```

The installer verifies the SHA-256 checksum and writes the binary to `~/.local/bin` for a regular account or `/usr/local/bin` for root. Add that directory to `PATH` if the shell cannot find `setupvibe`.

Save the edition under the account that will use the tool. The choice persists between sessions. An explicit prefix applies to a single invocation.

```bash
setupvibe edition set omarchy
setupvibe edition
```

![Omarchy home screen with seven module cards and the suggested next step](../../images/tui/omarchy-inicio.png)

| View CLI help | Check the version in About |
| --- | --- |
| ![Omarchy CLI help with usage and edition commands](../../images/cli/omarchy-help.png) | ![About screen with the Omarchy version, executable and credits](../../images/tui/omarchy-sobre.png) |

## Prepare the environment

Inspect the detected system and the prerequisite plan. Run `init` to install dependencies before selecting individual items.

```bash
setupvibe omarchy system
setupvibe omarchy init --dry-run
setupvibe omarchy init
```

To install a set of tools, preview the `essencial` profile and apply the selection. Open the TUI in an interactive terminal to inspect items and logs.

```bash
setupvibe omarchy auto --profile essencial --dry-run
setupvibe omarchy auto --profile essencial
setupvibe omarchy tui --tab inventory
```

![Omarchy inventory filtered to installable tools, with one language selected](../../images/tui/omarchy-inventario.png)

| View inventory shortcuts | Review the plan |
| --- | --- |
| ![Inventory help with selection, filter and navigation keys](../../images/tui/omarchy-ajuda.png) | ![Installation plan with the proposed steps and confirmation key](../../images/tui/omarchy-plano.png) |

| Follow the steps | Check the result |
| --- | --- |
| ![Installation in progress with the first completed step in the log](../../images/tui/omarchy-progresso.png) | ![Completed installation with the step count and final log entries](../../images/tui/omarchy-resultado.png) |

## Choose items, configure the shell and inspect accounts

Read the edition’s list before installing. `check` compares the installed binary with its pinned version. `update` uses the versions in the embedded list.

```bash
setupvibe omarchy list
setupvibe omarchy install node --dry-run
setupvibe omarchy install node
setupvibe omarchy check node
setupvibe omarchy update --dry-run
setupvibe omarchy remove node --dry-run
```

![Omarchy tool list with versions and status by category](../../images/cli/omarchy-list.png)

Omarchy manages the global mise configuration. For tools outside the list, use the distribution’s mise. `shell apply` writes the SetupVibe block to `~/.bashrc`. The distribution retains its tmux and login shell configuration. An explicit preset goes in `~/.setupvibe/shell/starship.toml`.

```bash
setupvibe omarchy shell apply --dry-run
setupvibe omarchy shell apply
```

![Shell category in the Omarchy inventory with available tools and versions](../../images/tui/omarchy-shell.png)

On Linux, inspect the account by name. To prepare another account, review its creation plan. Creating it requires a local password. Add `--sudo` if the new account needs to administer the machine.

```bash
setupvibe omarchy user list
setupvibe omarchy user create dev --dry-run
```

![Linux accounts ana and deploy with their UIDs and permissions checklist](../../images/tui/omarchy-usuarios.png)

| Open account details | View the account creation form | Inspect accounts in the CLI |
| --- | --- | --- |
| ![Account details for ana, including UID, home directory, groups and sudo rules](../../images/tui/omarchy-ficha.png) | ![Create user form with account name, access level, password confirmation and SSH public key](../../images/tui/omarchy-criar-usuario.png) | ![User list output with UID, GID, home directory and shell for each account](../../images/cli/omarchy-user-list.png) |

## Connect agents and maintain the installation

Preview which agent clients will be configured. Apply the plan to register the MCP server and list the available tools.

```bash
setupvibe omarchy mcp install --dry-run
setupvibe omarchy mcp install
setupvibe omarchy mcp --list
```

Inspect the machine with `doctor` and save a diagnostic report with `report`. Check your installation channel. To update the binary, repeat `upgrade` on the same channel without `--check`. Before uninstalling, inspect the files in the `self uninstall` plan.

```bash
setupvibe omarchy doctor
setupvibe omarchy report --output setupvibe-report.md
setupvibe omarchy upgrade --channel beta --check
setupvibe omarchy self uninstall --dry-run
```

![CLI diagnostics showing runtime and environment checks](../../images/cli/omarchy-doctor.png)

| Open Doctor in the TUI | Inspect the logs |
| --- | --- |
| ![Doctor showing the missing shell block and the command to apply it](../../images/tui/omarchy-doctor.png) | ![Events for the selected installation in the Logs module](../../images/tui/omarchy-logs.png) |

| Inspect machine resources | Inspect the tailnet |
| --- | --- |
| ![Omarchy machine dashboard with CPU, memory and disk usage](../../images/tui/omarchy-maquina.png) | ![Local machine and tailnet peer with their Tailscale addresses](../../images/tui/omarchy-tailscale.png) |

## All edition commands

| Command | Purpose |
| --- | --- |
| [`edition`](../commands.md#edition) | Show the edition saved for your account. |
| [`edition set`](../commands.md#edition-set) | Choose the edition for the TUI and commands without a prefix. |
| [`tui`](../commands.md#tui) | Open the terminal interface at the module you need. |
| [`system`](../commands.md#system) | Inspect the detected system and check for a newer release. |
| [`init`](../commands.md#init) | Check the requirements and install build dependencies and mise. |
| [`auto`](../commands.md#auto) | Install a profile and its dependencies using answers from the command line, environment or a file. |
| [`list`](../commands.md#list) | List available items and their status on this machine. |
| [`install`](../commands.md#install) | Install selected items and dependencies, or an external tool through mise. |
| [`remove`](../commands.md#remove) | Remove selected items or an external tool installed through mise. |
| [`update`](../commands.md#update) | Update selected items whose pinned version has changed in this edition. |
| [`check`](../commands.md#check) | Check installed items against their pinned versions. |
| [`shell`](../commands.md#shell) | Manage the shell configuration written by SetupVibe. |
| [`shell apply`](../commands.md#shell-apply) | Apply shell blocks and prompt settings supported by the edition. |
| [`shell remove`](../commands.md#shell-remove) | Remove SetupVibe blocks from shell and tmux startup files. |
| [`upgrade`](../commands.md#upgrade) | Check the release channel or replace the binary with a verified release. |
| [`skill`](../commands.md#skill) | Run the Vercel skills CLI. Pass its arguments after `--`. |
| [`report`](../commands.md#report) | Generate a Markdown machine report with secrets redacted. |
| [`self`](../commands.md#self) | Manage SetupVibe itself. |
| [`self uninstall`](../commands.md#self-uninstall) | Remove the SetupVibe binary, shell blocks and state files. |
| [`ssh`](../commands.md#ssh) | Manage SSH public key access. |
| [`ssh copy-id`](../commands.md#ssh-copy-id) | Authorize your OpenSSH public key on the target account. |
| [`user`](../commands.md#user) | Inspect Linux accounts and manage their privileges. |
| [`user list`](../commands.md#user-list) | List NSS accounts or inspect one by its exact name. |
| [`user create`](../commands.md#user-create) | Create a Linux account and choose how it can access the machine. |
| [`user sudo`](../commands.md#user-sudo) | Grant sudo privileges to an existing account. |
| [`user nopasswd`](../commands.md#user-nopasswd) | Add or remove the SetupVibe passwordless sudo rule. |
| [`about`](../commands.md#about) | Inspect the version, executable, runtime, platform and credits. |
| [`config`](../commands.md#config) | Read or change user preferences. |
| [`config list`](../commands.md#config-list) | List effective settings after merging saved values with defaults. |
| [`config get`](../commands.md#config-get) | Read one setting. |
| [`config set`](../commands.md#config-set) | Write a value to `settings.json` using the type of the key. |
| [`config unset`](../commands.md#config-unset) | Remove a saved setting to restore its default, if any. |
| [`config path`](../commands.md#config-path) | Locate the data directory, settings and vault files. |
| [`config schema`](../commands.md#config-schema) | Look up known keys, types and defaults. |
| [`config export`](../commands.md#config-export) | Export item selection and Git identity as an answers file. |
| [`config import`](../commands.md#config-import) | Install items and apply Git identity from an exported file. |
| [`credentials`](../commands.md#credentials) | Manage secrets in the local AES-256-GCM vault. |
| [`credentials set`](../commands.md#credentials-set) | Save or replace a credential read from the terminal or stdin. |
| [`credentials get`](../commands.md#credentials-get) | Read a masked credential or request its full value. |
| [`credentials list`](../commands.md#credentials-list) | List names stored in the vault. |
| [`credentials remove`](../commands.md#credentials-remove) | Remove one credential by name. |
| [`credentials status`](../commands.md#credentials-status) | Inspect the vault path, master key source and credential count. |
| [`credentials clear`](../commands.md#credentials-clear) | Delete the vault. The master key remains on disk. |
| [`credentials rotate-key`](../commands.md#credentials-rotate-key) | Re-encrypt the vault with a new master key. |
| [`mcp`](../commands.md#mcp) | Start the stdio MCP server or inspect the agent catalog. |
| [`mcp install`](../commands.md#mcp-install) | Register the MCP server with detected Claude Code, Codex and OpenCode clients. |
| [`docs`](../commands.md#docs) | Read the embedded documentation or one topic in your chosen language. |
| [`doctor`](../commands.md#doctor) | Inspect the runtime, state, selected items and files left by the previous version. |
| [`completion`](../commands.md#completion) | Generate the completion script for your shell. |
