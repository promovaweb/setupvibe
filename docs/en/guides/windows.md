# Windows edition guide

This guide prepares Windows 11 with the SetupVibe native kit: the tools to
work on Windows itself and reach servers over SSH. Each step shows the command
and links to its section in the [Windows
reference](../../../platforms/windows/docs/en/README.md), which lists the
options, the output and the exit codes.

## Windows and WSL on the same host

The Windows executable serves two editions, which live side by side on the
same PC:

| Edition | Purpose | Where it acts |
| --- | --- | --- |
| `windows` | Native kit: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript, Tailscale and the Promovaweb CLIs with a Windows build | on Windows |
| `wsl` | WSL 2 and distributions: enable WSL, create or adopt Debian, start, stop, export and prepare Remote inside it | on Windows, over the distributions |

![Windows WSL screen: list on the left and details of the selected instance](../../images/tui/en/windows-wsl.png)

The `windows` edition does not install the Linux stack (runtimes, shell,
terminal tools). That stack lives inside the distribution, prepared by
`remote`. To set it up, follow the [WSL guide](wsl.md). The TUI of the
`windows` edition also has the distributions screen, the same one as the
`wsl` edition.

## Requirements

- Windows 11 client x64, build 22621 or later. Windows Server, 32-bit Windows
  and Windows on ARM are not supported.
- PowerShell in the account that will use the tools.
- An elevated PowerShell of the same account for the steps that need
  administrator rights. WinGet may raise its own UAC prompt in an interactive
  session.

## Install the binary

The installer reads the channel version, downloads
`setupvibe-windows-x64.exe`, verifies it against `SHA256SUMS`, writes it to
`%LOCALAPPDATA%\Programs\SetupVibe` and adds that folder to the user `PATH`.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
```

To pass arguments to the binary right after installing it, use the
scriptblock form. `SETUPVIBE_CHANNEL` (`stable` or `beta`) and
`SETUPVIBE_VERSION` work as they do on Linux.

```powershell
$env:SETUPVIBE_CHANNEL = 'beta'
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) windows init --dry-run
```

## Save the edition

On Windows, a command without an edition uses `windows` when no edition is
saved. Save the choice so the TUI opens straight in the edition.

```powershell
setupvibe edition set windows
setupvibe edition
```

![Edition picker opened with E, with Windows suggested](../../images/tui/en/windows-edicao.png)

Reference: [`edition set`](../../../platforms/windows/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the account

`init` prepares the current account and checks the native kit components.
Review the plan first. In an elevated PowerShell of the same account, apply it
with `--allow-elevation`.

```powershell
setupvibe windows system
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

Reference: [`system`](../../../platforms/windows/docs/en/cli.md#bin-system),
[`init`](../../../platforms/windows/docs/en/cli.md#bin-init).

## Install the kit and the CLIs

The `essencial` profile brings the whole kit. The Promovaweb CLIs live in the
`promovaweb` category and join through `--only` or `install`. Git, Node.js
and Tailscale come from WinGet, or from Chocolatey when WinGet is missing;
TypeScript and the CLIs come from the npm of the session.

```powershell
setupvibe windows auto --dry-run
setupvibe windows auto --only clickupfy --plan plan.json
setupvibe windows auto --allow-elevation
setupvibe windows list --category promovaweb
setupvibe windows install node typescript --dry-run
setupvibe windows check
```

`update` and `remove` are not available yet for the Windows catalog. They exit
with 11 and name the provider the item came from (WinGet, Chocolatey, Windows
capability or npm).

![Windows Inventory with one item marked to install](../../images/tui/en/windows-inventario.png)

![Windows install plan: --dry-run steps before confirming](../../images/tui/en/windows-plano.png)

![Windows install result, done](../../images/tui/en/windows-resultado.png)

Reference: [`auto`](../../../platforms/windows/docs/en/cli.md#bin-auto),
[`list`](../../../platforms/windows/docs/en/cli.md#bin-list),
[`install`](../../../platforms/windows/docs/en/cli.md#bin-install),
[`check`](../../../platforms/windows/docs/en/cli.md#bin-check),
[`update`](../../../platforms/windows/docs/en/cli.md#bin-update),
[`remove`](../../../platforms/windows/docs/en/cli.md#bin-remove).

## Read an item card

`show` prints the card of one item: what it does, versions, binary path,
links and dependencies.

```powershell
setupvibe windows show git
setupvibe windows show git --json
```

Reference: [`show`](../../../platforms/windows/docs/en/cli.md#bin-show).

## Reach servers over SSH

Create an Ed25519 key with a name of your choice, authorize the public key on
the server and test a session without a password. Only the public key leaves
the machine.

```powershell
setupvibe windows ssh key list
setupvibe windows ssh key create --name vps-dev
setupvibe windows ssh copy-id dev@vps --key $HOME\.ssh\vps-dev.pub
setupvibe windows ssh test dev@vps --key $HOME\.ssh\vps-dev.pub
```

To prepare the server, install Remote on it and follow the [Remote
guide](remote.md).

Reference: [`ssh key create`](../../../platforms/windows/docs/en/cli.md#bin-ssh-key-create),
[`ssh copy-id`](../../../platforms/windows/docs/en/cli.md#bin-ssh-copy-id),
[`ssh test`](../../../platforms/windows/docs/en/cli.md#bin-ssh-test).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the Doctor, the logs,
the tailnet, the machine resources and the WSL distributions screen.

```powershell
setupvibe windows tui
setupvibe windows tui --tab wsl
```

![Windows TUI Home: module cards with a live summary and the next step](../../images/tui/en/windows-inicio.png)

Reference: [`tui`](../../../platforms/windows/docs/en/cli.md#bin-tui),
[screens and keys](../../../platforms/windows/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine and install the
catalog skills for the agent you use.

```powershell
setupvibe windows mcp install --dry-run
setupvibe windows mcp install
setupvibe windows skill install promovaweb --dry-run
```

Reference: [`mcp install`](../../../platforms/windows/docs/en/cli.md#bin-mcp-install),
[`skill install`](../../../platforms/windows/docs/en/cli.md#bin-skill-install),
[MCP tools](../../../platforms/windows/docs/en/mcp.md).

## Maintain the installation

`doctor` inspects the executables, the environment and the Tailscale
connection. With `--fix`, it applies the kit repairs; with
`--repair-windows`, it repairs the Windows components with DISM and SFC in the
elevated session.

```powershell
setupvibe windows doctor
setupvibe windows doctor --fix --allow-elevation
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows upgrade --check
setupvibe windows self uninstall --dry-run
```

![Windows Doctor: problems, warnings and the command that fixes each](../../images/tui/en/windows-doctor.png)

![Windows Logs: runs and the events of the selected one](../../images/tui/en/windows-logs.png)

Reference: [`doctor`](../../../platforms/windows/docs/en/cli.md#bin-doctor),
[`upgrade`](../../../platforms/windows/docs/en/cli.md#bin-upgrade),
[`self uninstall`](../../../platforms/windows/docs/en/cli.md#bin-self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 | Windows is a Server edition, is not x64 or has a build older than 22621. Check with `setupvibe windows system`. |
| Exit code 11 from `update` or `remove` | The operation is not available yet for the Windows catalog. Use the provider named in the message and confirm with `setupvibe windows check`. |
| Exit code 13 | The step needs administrator rights. Open an elevated PowerShell of the same account and run it again with `--allow-elevation`. |
| Exit code 20 | Windows needs a restart. Restart and run the same command again, in the same account. |
| Exit code 2 with `auto` or `install` in the `wsl` edition | Those commands belong to the Linux stack. Use `setupvibe windows` for the native kit or `setupvibe remote` inside the distribution. |

More symptoms in
[troubleshooting](../../../platforms/windows/docs/en/troubleshooting.md) and
every code in [exit codes](../../../platforms/windows/docs/en/exit-codes.md).
