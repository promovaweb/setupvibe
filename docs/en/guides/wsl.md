# WSL edition guide

This guide creates a Debian distribution in WSL 2 and prepares inside it the
same environment as the Remote edition. The `wsl` edition commands run on the
Windows host and manage the distributions. Each step shows the command and
links to its section in the [WSL
reference](../../../platforms/wsl/docs/en/README.md), which lists the options,
the output and the exit codes.

## How the work is split

| Where | Edition | What it does |
| --- | --- | --- |
| Windows host, PowerShell | `wsl` | Enables WSL 2, creates or adopts Debian, starts, stops, exports, imports and removes distributions, and prepares Remote inside Debian |
| Windows host, PowerShell | `windows` | Windows native kit, covered in the [Windows guide](windows.md) |
| Inside Debian | `remote` | Runtimes, shell, terminal tools, Tailscale and Linux accounts, covered in the [Remote guide](remote.md) |

The Linux stack is prepared with `setupvibe remote` inside the distribution.
In the `wsl` edition, the commands of that stack (`auto`, `install`,
`update`, `remove`, `skill`, `shell` and `user`) exit with 2 (`USAGE`) and
the message names the matching `setupvibe remote <command>`. The `wsl`
edition keeps its own state in `~/.setupvibe/editions/wsl/`, apart from the
state of the other editions.

## Requirements

- Windows 11 client x64, build 22621 or later, with virtualization enabled in
  the firmware.
- An elevated PowerShell of the same account to enable WSL 2.
- HTTPS access to GitHub, so Debian can download the SetupVibe binary.

## Install the binary

The binary is the same as the `windows` edition. If it is not installed yet,
use the PowerShell installer and check the version.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
```

To forward a `wsl` edition command right after installing, use the
scriptblock form:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl doctor
```

## Choose the edition

On Windows, a command without an edition uses `windows` when no edition is
saved. To manage distributions, write the `wsl` prefix on each command or save
`wsl` as the default edition for your account.

```powershell
setupvibe wsl doctor
setupvibe edition set wsl
```

![Edition picker opened with E, with WSL suggested](../../images/tui/en/wsl-edicao.png)

Reference: [`edition set`](../../../platforms/wsl/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Check the host

`doctor` checks Windows, virtualization, the WSL backend and pending restarts.
`check` runs the same inspection and exits with 10 when Windows is not ready
yet, for use in scripts.

```powershell
setupvibe wsl doctor
setupvibe wsl check
setupvibe wsl list --available
```

Reference: [`doctor`](../../../platforms/wsl/docs/en/cli.md#bin-doctor),
[`check`](../../../platforms/wsl/docs/en/cli.md#bin-check),
[`list`](../../../platforms/wsl/docs/en/cli.md#bin-list).

## Enable WSL 2 and create Debian

`init` enables WSL 2 and creates or adopts the Debian distribution. The
default name is `Debian`. Review the plan and apply it in an elevated
PowerShell. If Windows needs a restart, the command exits with 20: restart and
run the same command again, in the same account.

```powershell
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro status Debian
```

For another Debian distribution with its own name, use `distro install`:

```powershell
setupvibe wsl distro install DebianDev --dry-run
setupvibe wsl distro install DebianDev
```

![--dry-run plan of an action on the WSL WSL screen, before confirming](../../images/tui/en/wsl-wsl-plano.png)

Reference: [`init`](../../../platforms/wsl/docs/en/cli.md#bin-init),
[`distro install`](../../../platforms/wsl/docs/en/cli.md#bin-distro-install),
[`distro status`](../../../platforms/wsl/docs/en/cli.md#bin-distro-status).

## Prepare Remote inside Debian

`distro provision` checks that the guest runs Debian 12 or 13 on x64 or
arm64, installs `/usr/local/bin/setupvibe` at the same version as the host,
verified against the release SHA-256, and runs `setupvibe remote init` for
the account given in `--user`. `--ssh-key` authorizes a public key for the
account, and `--nopasswd` grants passwordless sudo during the setup.

```powershell
setupvibe wsl distro provision Debian --user ana --dry-run
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\id_ed25519.pub
```

Reference: [`distro provision`](../../../platforms/wsl/docs/en/cli.md#bin-distro-provision).

## Install the stack inside the distribution

Open a terminal in Debian. From there on you are in the Remote edition: save
the edition and install the tools.

```powershell
setupvibe wsl distro shell Debian
```

```bash
setupvibe edition set remote
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote shell apply
```

The rest of the path, with Tailscale, accounts and stack maintenance, is in
the [Remote guide](remote.md).

Reference: [`distro shell`](../../../platforms/wsl/docs/en/cli.md#bin-distro-shell),
[`remote auto`](../../../remote/docs/en/cli.md#auto).

## Manage the distributions

Start and stop a distribution, export it to a file and import it as a new
distribution. Removal erases the distribution data: review the plan and repeat
the exact name in `--confirm`.

```powershell
setupvibe wsl distro list
setupvibe wsl distro start Debian
setupvibe wsl distro stop Debian
setupvibe wsl distro export Debian D:\backup\debian.tar
setupvibe wsl distro import DebianCopia D:\backup\debian.tar --dir D:\wsl\DebianCopia --dry-run
setupvibe wsl distro remove DebianCopia --confirm DebianCopia --dry-run
```

![WSL WSL screen: list on the left and details of the selected instance](../../images/tui/en/wsl-wsl.png)

![Actions of the stopped instance on the WSL WSL screen](../../images/tui/en/wsl-wsl-acoes.png)

![Removal confirmation on the WSL WSL screen, with the warning and --confirm](../../images/tui/en/wsl-wsl-confirmacao.png)

Reference: [`distro list`](../../../platforms/wsl/docs/en/cli.md#bin-distro-list),
[`distro start`](../../../platforms/wsl/docs/en/cli.md#bin-distro-start),
[`distro stop`](../../../platforms/wsl/docs/en/cli.md#bin-distro-stop),
[`distro export`](../../../platforms/wsl/docs/en/cli.md#bin-distro-export),
[`distro import`](../../../platforms/wsl/docs/en/cli.md#bin-distro-import),
[`distro remove`](../../../platforms/wsl/docs/en/cli.md#bin-distro-remove).

## Use the TUI

In an interactive terminal, the WSL screen lists the distributions with the
state of each one. The `windows` and `wsl` editions show the same screen. In
the `wsl` edition, the TUI has five modules: Logs, Tailscale, Machine, About
and WSL.

```powershell
setupvibe wsl tui --tab wsl
```

![WSL TUI Home: module cards with a live summary and the next step](../../images/tui/en/wsl-inicio.png)

![WSL WSL screen: list on the left and details of the selected instance](../../images/tui/en/wsl-wsl.png)

![--dry-run plan of an action on the WSL WSL screen, before confirming](../../images/tui/en/wsl-wsl-plano.png)

![Action result on the WSL WSL screen](../../images/tui/en/wsl-wsl-resultado.png)

Reference: [`tui`](../../../platforms/wsl/docs/en/cli.md#bin-tui), [screens
and keys](../../../platforms/wsl/docs/en/tui.md).

## Maintain the installation

Configure the MCP server in the host clients, query the release channel and
write a host report.

```powershell
setupvibe wsl mcp install --dry-run
setupvibe wsl upgrade --check
setupvibe wsl report --output setupvibe-report.md
```

![WSL Logs: runs and the events of the selected one](../../images/tui/en/wsl-logs.png)

Inside Debian, the stack is maintained by Remote, with
`setupvibe remote update` and `setupvibe remote doctor`.

Reference: [`mcp install`](../../../platforms/wsl/docs/en/cli.md#bin-mcp-install),
[`upgrade`](../../../platforms/wsl/docs/en/cli.md#bin-upgrade),
[`report`](../../../platforms/wsl/docs/en/cli.md#bin-report), [MCP
tools](../../../platforms/wsl/docs/en/mcp.md).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 10 from `check` | Windows is not ready for WSL 2 yet. Run `setupvibe wsl doctor` to see what is missing. |
| Exit code 7 from `init` | Administrator rights are missing. Open an elevated PowerShell of the same account and run `init` again. |
| Exit code 20 | Windows needs a restart. Restart and repeat the command in the same account. |
| Exit code 2 with `auto`, `install` or `shell` | Those commands belong to the Linux stack. Enter the distribution with `setupvibe wsl distro shell Debian` and use `setupvibe remote`. |
| Exit code 11 from `distro provision` | The guest is not Debian 12 or 13 on x64 or arm64. Check with `setupvibe wsl distro status Debian`. |

More symptoms in
[troubleshooting](../../../platforms/wsl/docs/en/troubleshooting.md) and every
code in [exit codes](../../../platforms/wsl/docs/en/exit-codes.md).
