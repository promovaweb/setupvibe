# SetupVibe Server

Prepare an application server or Docker Swarm node on Ubuntu 24.04+ or Debian 12+, on x64 or arm64. You can start provisioning as root and continue under a working account.

## Install and save the edition

Download the v2 installer. Set `SETUPVIBE_CHANNEL` to `stable` (the default) or `beta`. To reproduce an installation, pin a published release with `SETUPVIBE_VERSION`, for example `2.0.0-dev.36`. Set the variable on the `sh` command.

```bash
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh -o install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition server
```

The installer verifies the SHA-256 checksum and writes the binary to `~/.local/bin` for a regular account or `/usr/local/bin` for root. Add that directory to `PATH` if the shell cannot find `setupvibe`.

Save the edition under the account that will use the tool. The choice persists between sessions. An explicit prefix applies to a single invocation.

```bash
setupvibe edition set server
setupvibe edition
```

![Server home screen with seven module cards and the suggested next step](../../images/tui/server-inicio.png)

| View CLI help | Check the version in About |
| --- | --- |
| ![Server CLI help with usage and edition commands](../../images/cli/server-help.png) | ![About screen with the Server version, executable and credits](../../images/tui/server-sobre.png) |

## Prepare the environment

Inspect the detected system and the prerequisite plan. Run `init` to install dependencies before selecting individual items.

```bash
setupvibe server system
setupvibe server init --dry-run
setupvibe server init
```

To install a set of tools, preview the `essencial` profile and apply the selection. Open the TUI in an interactive terminal to inspect items and logs.

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial
setupvibe server tui --tab inventory
```

![Server inventory filtered to installable tools, with one language selected](../../images/tui/server-inventario.png)

| View inventory shortcuts | Review the plan |
| --- | --- |
| ![Inventory help with selection, filter and navigation keys](../../images/tui/server-ajuda.png) | ![Installation plan with the proposed steps and confirmation key](../../images/tui/server-plano.png) |

| Follow the steps | Check the result |
| --- | --- |
| ![Installation in progress with the first completed step in the log](../../images/tui/server-progresso.png) | ![Completed installation with the step count and final log entries](../../images/tui/server-resultado.png) |

## Choose items, configure the shell and inspect accounts

Read the edition’s list before installing. `check` compares the installed binary with its pinned version. `update` uses the versions in the embedded list.

```bash
setupvibe server list
setupvibe server install node --dry-run
setupvibe server install node
setupvibe server check node
setupvibe server update --dry-run
setupvibe server remove node --dry-run
```

![Server tool list with versions and status by category](../../images/cli/server-list.png)

Review the shell files in the plan and apply the desired blocks. Open a new terminal to load the environment. Use `shell remove --dry-run` to see which blocks can be removed.

```bash
setupvibe server shell apply --dry-run
setupvibe server shell apply
```

![Shell category in the Server inventory with available tools and versions](../../images/tui/server-shell.png)

On Linux, inspect the account by name. To prepare another account, review its creation plan. Creating it requires a local password. Add `--sudo` if the new account needs to administer the machine.

```bash
setupvibe server user list
setupvibe server user create dev --dry-run
```

![Linux accounts ana and deploy with their UIDs and permissions checklist](../../images/tui/server-usuarios.png)

| Open account details | View the account creation form | Inspect accounts in the CLI |
| --- | --- | --- |
| ![Account details for ana, including UID, home directory, groups and sudo rules](../../images/tui/server-ficha.png) | ![Create user form with account name, access level, password confirmation and SSH public key](../../images/tui/server-criar-usuario.png) | ![User list output with UID, GID, home directory and shell for each account](../../images/cli/server-user-list.png) |

## Review the security module

Review the machine-specific plan before applying firewall or SSH changes. On Server with a graphical session, applying the plan requires confirmation. To undo changes, inspect the removal plan based on the saved state.

```bash
setupvibe server security apply --dry-run
setupvibe server security apply
setupvibe server security remove --dry-run
```

![Security category with the protection tools available in Server](../../images/tui/server-seguranca.png)

![Security apply help with options for reviewing the plan](../../images/cli/server-security.png)

## Prepare a Swarm manager

Review the step that initializes the manager. After applying the plan, run `swarm token worker` on the manager to obtain a worker join token. The command prints the secret to stdout.

```bash
setupvibe server auto --profile essencial --manager --dry-run
setupvibe server swarm token --help
```

![Swarm token help with the worker and manager roles](../../images/cli/server-swarm.png)

## Connect agents and maintain the installation

Preview which agent clients will be configured. Apply the plan to register the MCP server and list the available tools.

```bash
setupvibe server mcp install --dry-run
setupvibe server mcp install
setupvibe server mcp --list
```

Inspect the machine with `doctor` and save a diagnostic report with `report`. Check your installation channel. To update the binary, repeat `upgrade` on the same channel without `--check`. Before uninstalling, inspect the files in the `self uninstall` plan.

```bash
setupvibe server doctor
setupvibe server doctor --fix --dry-run
setupvibe server report --output setupvibe-report.md
setupvibe server upgrade --channel beta --check
setupvibe server self uninstall --dry-run
```

![CLI diagnostics showing runtime and environment checks](../../images/cli/server-doctor.png)

| Open Doctor in the TUI | Inspect the logs |
| --- | --- |
| ![Doctor showing the missing shell block and the command to apply it](../../images/tui/server-doctor.png) | ![Events for the selected installation in the Logs module](../../images/tui/server-logs.png) |

| Inspect machine resources | Inspect the tailnet |
| --- | --- |
| ![Server machine dashboard with CPU, memory and disk usage](../../images/tui/server-maquina.png) | ![Local machine and tailnet peer with their Tailscale addresses](../../images/tui/server-tailscale.png) |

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
| [`migrate`](../commands.md#migrate) | Migrate a SetupVibe 1 environment to SetupVibe 2. |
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
| [`security`](../commands.md#security) | Manage the edition’s security module. |
| [`security apply`](../commands.md#security-apply) | Apply the firewall, SSH, fail2ban, update and time synchronization plan. |
| [`security remove`](../commands.md#security-remove) | Restore security settings from the recorded state. Installed packages stay in place. |
| [`swarm`](../commands.md#swarm) | Manage Docker Swarm join tokens. |
| [`swarm token`](../commands.md#swarm-token) | Read a join token on a Swarm manager. |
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
