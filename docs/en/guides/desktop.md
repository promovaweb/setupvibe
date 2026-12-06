# Desktop edition guide

Desktop is the SetupVibe 2 compatibility edition: one catalog for macOS,
Linux, Windows and WSL. It keeps working for those who already use it. For a
new installation, first check whether your system has its own edition in
[Editions](../editions.md#suggested-successor-for-desktop-users). Each step
shows the command and links to its section in the [Desktop
reference](../../../desktop/docs/en/README.md), which lists the options, the
output and the exit codes.

## Requirements

- macOS 12+, Ubuntu 24.04+, Debian 12+, Mint 22+, Zorin 18+, Windows 11 x64
  (build 22621+) or WSL.
- A regular account on macOS and Linux. The edition refuses root.

## Install the binary

On macOS, Linux and inside WSL, use the `sh` installer. `SETUPVIBE_CHANNEL`
accepts `stable` (the default) and `beta`; `SETUPVIBE_VERSION` pins a
published release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition desktop
setupvibe --version
```

On native Windows, use the PowerShell installer:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition desktop system
```

The installer verifies the SHA-256 checksum and writes the binary to
`~/.local/bin` on macOS and Linux, or to `%LOCALAPPDATA%\Programs\SetupVibe`
on Windows.

![Desktop CLI help with usage and edition commands](../../images/cli/desktop-help.png)

## Save the edition and check the successor

Save the edition in the account that will use the tool. `setupvibe edition`
shows the suggested successor for your system, when there is one. The
suggestion migrates nothing.

```bash
setupvibe edition set desktop
setupvibe edition
```

![Edition picker opened with E, with Desktop suggested](../../images/tui/en/desktop-edicao.png)

Reference: [`edition`](../../../desktop/docs/en/cli.md#setupvibe-edition),
[`edition set`](../../../desktop/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the machine

Check the detected system and the prerequisite plan. `init` installs the build
dependencies and mise before the items.

```bash
setupvibe desktop system
setupvibe desktop init --dry-run
setupvibe desktop init
```

Reference: [`system`](../../../desktop/docs/en/cli.md#bin-system),
[`init`](../../../desktop/docs/en/cli.md#bin-init).

## Install the tools

Preview the `essencial` profile and apply it. To pick items one by one, read
the list, install and check the pinned version.

```bash
setupvibe desktop auto --profile essencial --dry-run
setupvibe desktop auto --profile essencial
setupvibe desktop list
setupvibe desktop install node --dry-run
setupvibe desktop install node
setupvibe desktop check node
```

![Desktop tool list with versions and status by category](../../images/cli/desktop-list.png)

![Desktop Inventory with one item marked to install](../../images/tui/en/desktop-inventario.png)

![Desktop install plan: --dry-run steps before confirming](../../images/tui/en/desktop-plano.png)

![Desktop install result, done](../../images/tui/en/desktop-resultado.png)

Reference: [`auto`](../../../desktop/docs/en/cli.md#bin-auto),
[`list`](../../../desktop/docs/en/cli.md#bin-list),
[`install`](../../../desktop/docs/en/cli.md#bin-install),
[`check`](../../../desktop/docs/en/cli.md#bin-check).

## Configure the shell

Review the files in the plan and apply it. Reopen the terminal to load the
environment. `shell remove --dry-run` shows which blocks can be removed.

```bash
setupvibe desktop shell apply --dry-run
setupvibe desktop shell apply
```

![Shell category of the Desktop inventory with the available tools and versions](../../images/tui/en/desktop-shell.png)

Reference: [`shell apply`](../../../desktop/docs/en/cli.md#bin-shell-apply),
[`shell remove`](../../../desktop/docs/en/cli.md#bin-shell-remove).

## Manage Linux accounts

List the accounts and review the plan to create another one. The real run asks
for the password in the terminal.

```bash
setupvibe desktop user list
setupvibe desktop user create dev --dry-run
```

![Linux accounts ana and deploy with their UIDs and the permission checklist](../../images/tui/en/desktop-usuarios.png)

Reference: [`user list`](../../../desktop/docs/en/cli.md#bin-user-list),
[`user create`](../../../desktop/docs/en/cli.md#bin-user-create).

## Review the security module

Read the plan before applying firewall or SSH changes. To undo it, review the
removal plan, built from the state saved before the module was applied.

```bash
setupvibe desktop security apply --dry-run
setupvibe desktop security apply
setupvibe desktop security remove --dry-run
```

![security apply help with the options to review the plan](../../images/cli/desktop-security.png)

![Security category of the Desktop Inventory](../../images/tui/en/desktop-seguranca.png)

Reference: [`security apply`](../../../desktop/docs/en/cli.md#bin-security-apply),
[`security remove`](../../../desktop/docs/en/cli.md#bin-security-remove).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the accounts, the
Doctor, the logs, the tailnet and the machine resources.

```bash
setupvibe desktop tui
setupvibe desktop tui --tab inventory
```

![Desktop home screen with seven module cards and the suggested next step](../../images/tui/en/desktop-inicio.png)

![Desktop Logs in an 80x24 terminal](../../images/tui/en/desktop-80x24.png)

Reference: [`tui`](../../../desktop/docs/en/cli.md#bin-tui), [screens and
keys](../../../desktop/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine. `skill` runs the
Vercel skills CLI pinned in the catalog, with its arguments after `--`.

```bash
setupvibe desktop mcp install --dry-run
setupvibe desktop mcp install
setupvibe desktop skill -- list
```

Reference: [`mcp install`](../../../desktop/docs/en/cli.md#bin-mcp-install),
[`skill`](../../../desktop/docs/en/cli.md#bin-skill), [MCP
tools](../../../desktop/docs/en/mcp.md).

## Maintain the installation

`update` applies the versions pinned in the current binary. `upgrade --check`
queries the channel. If you come from SetupVibe 1, preview the conversion with
`migrate --dry-run`.

```bash
setupvibe desktop update --dry-run
setupvibe desktop doctor
setupvibe desktop migrate --dry-run
setupvibe desktop upgrade --check
setupvibe desktop self uninstall --dry-run
```

![CLI diagnosis with runtime and working environment checks](../../images/cli/desktop-doctor.png)

![Desktop Doctor: problems, warnings and the command that fixes each](../../images/tui/en/desktop-doctor.png)

![Desktop Logs: runs and the events of the selected one](../../images/tui/en/desktop-logs.png)

Reference: [`update`](../../../desktop/docs/en/cli.md#bin-update),
[`doctor`](../../../desktop/docs/en/cli.md#bin-doctor),
[`migrate`](../../../desktop/docs/en/cli.md#bin-migrate),
[`upgrade`](../../../desktop/docs/en/cli.md#bin-upgrade),
[`self uninstall`](../../../desktop/docs/en/cli.md#bin-self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 | The system or version is outside the requirements. Check with `setupvibe desktop system`. |
| Exit code 12 | You ran as root on macOS or Linux. Use your regular account. |
| Omarchy detected warning | Use its own edition: `setupvibe edition set omarchy`. |
| `setupvibe edition` suggests another edition | Read [Editions](../editions.md) and switch with `setupvibe edition set <edition>` when you want. Desktop keeps working. |

More symptoms in [troubleshooting](../../../desktop/docs/en/troubleshooting.md)
and every code in [exit codes](../../../desktop/docs/en/exit-codes.md).
