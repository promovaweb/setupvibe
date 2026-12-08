# Remote edition guide

This guide takes a VPS or a headless Debian or Ubuntu machine to a development
environment ready to use over SSH. Each step shows the command and links to
its section in the [Remote reference](../../../remote/docs/en/README.md), which
lists the options, the output and the exit codes.

## Requirements

- Debian 12 or later, or Ubuntu 24.04 or later, without a graphical session,
  on x64 or arm64. It can be a VPS or a Debian guest in WSL 2
  ([WSL guide](wsl.md)) or in QEMU ([Omarchy guide](omarchy.md)).
- SSH or provider console access, as root or as the account that will use the
  machine.
- `curl` and `ca-certificates`. On a minimal image, install both with APT
  before the download.

## Install the binary

Download the v2 installer and review the preview. `SETUPVIBE_CHANNEL` accepts
`stable` (the default) and `beta`; `SETUPVIBE_VERSION` pins a published
release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition remote
SETUPVIBE_CHANNEL=beta sh install.sh --edition remote
setupvibe --version
```

The installer verifies the SHA-256 checksum and writes the binary to
`~/.local/bin` for a regular account or `/usr/local/bin` for root. If the
shell cannot find `setupvibe`, use the printed path or
`export PATH="$HOME/.local/bin:$PATH"`.

![Remote CLI help with usage and edition commands](../../images/cli/remote-help.png)

## Prepare the machine

As root, name the working account with `--user`. As a regular user, `init`
prepares your own account. Review the plan and apply it in a terminal, so you
can enter the password of a new account. An existing account keeps its
password and sudo policy.

```bash
setupvibe remote system
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

In automation, pass the password with `--password-stdin`; a new key-only
account with passwordless sudo uses `--nopasswd`.

Reference: [`system`](../../../remote/docs/en/cli.md#system),
[`init`](../../../remote/docs/en/cli.md#init).

## Save the edition

Sign in as the working account and save the edition. Once it is saved,
commands without a prefix use Remote. An explicit prefix applies to a single
invocation.

```bash
setupvibe edition set remote
setupvibe edition
```

![Edition picker opened with E, with Remote suggested](../../images/tui/en/remote-edicao.png)

Reference: [`edition set`](../../../remote/docs/en/cli.md#edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Install the tools

Preview the `essencial` profile and apply it. To pick items one by one, read
the list, install and check the version. `check` compares the installed binary
with the version pinned in the catalog.

```bash
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote list
setupvibe remote install node php --dry-run
setupvibe remote install node php
setupvibe remote check node php
```

![Remote tool list with versions and status by category](../../images/cli/remote-list.png)

![Remote Inventory with one item marked to install](../../images/tui/en/remote-inventario.png)

Reference: [`auto`](../../../remote/docs/en/cli.md#auto),
[`list`](../../../remote/docs/en/cli.md#list),
[`install`](../../../remote/docs/en/cli.md#install),
[`check`](../../../remote/docs/en/cli.md#check).

## Install a bundle and read an item card

A bundle groups the items of one subject and installs only what is missing.
`show` prints the card of one item: what it does, versions, binary path,
links and dependencies.

```bash
setupvibe remote bundle list
setupvibe remote bundle show python
setupvibe remote bundle install python --exclude uv --dry-run
setupvibe remote show jq
```

Reference: [`bundle list`](../../../remote/docs/en/cli.md#bin-bundle-list),
[`bundle show`](../../../remote/docs/en/cli.md#bin-bundle-show),
[`bundle install`](../../../remote/docs/en/cli.md#bin-bundle-install),
[`show`](../../../remote/docs/en/cli.md#bin-show).

## Manage Tailscale and open the web interface

After the machine joins the tailnet, publish a local service with Serve, open
it on the internet with Funnel (`--confirm-public`), change the node
preferences and reconnect. The Panel (`tailscale panel on`) publishes SetupVibe itself by the machine name in the tailnet, only inside it. The service gives the web interface, the API and
the MCP over HTTP; the API screen (`/api-docs`) and `service openapi` show
every route.

```bash
setupvibe remote tailscale serve add --port 3000 --dry-run
setupvibe remote tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe remote tailscale panel on --dry-run
setupvibe remote tailscale set --accept-routes on --dry-run
setupvibe remote service install --dry-run
setupvibe remote service openapi > openapi.json
```

Reference: [`tailscale serve add`](../../../remote/docs/en/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../../remote/docs/en/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../../remote/docs/en/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../../remote/docs/en/cli.md#bin-tailscale-set),
[`service install`](../../../remote/docs/en/cli.md#bin-service-install),
[`service openapi`](../../../remote/docs/en/cli.md#bin-service-openapi).

## Configure the shell

Review the files in the plan and apply it. Reopen the terminal to load the
environment. `shell remove --dry-run` shows which blocks can be removed.

```bash
setupvibe remote shell apply --dry-run
setupvibe remote shell apply
```

![Shell category of the Remote inventory with the available tools and versions](../../images/tui/en/remote-shell.png)

Reference: [`shell apply`](../../../remote/docs/en/cli.md#shell-apply),
[`shell remove`](../../../remote/docs/en/cli.md#shell-remove).

## Connect the machine to the tailnet

Check the connection and pair the machine in an SSH terminal with a TTY. To
reach an application listening on `127.0.0.1:3000`, publish a private route
and check the URL before using it.

```bash
setupvibe remote tailscale status
setupvibe remote tailscale login
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
setupvibe remote tailscale serve add --port 3000 --path /app
setupvibe remote tailscale serve list
```

![Local machine and tailnet device with their Tailscale addresses](../../images/tui/en/remote-tailscale.png)

Reference: [`tailscale status`](../../../remote/docs/en/cli.md#tailscale-status),
[`tailscale login`](../../../remote/docs/en/cli.md#tailscale-login),
[`tailscale serve add`](../../../remote/docs/en/cli.md#tailscale-serve-add),
[`tailscale serve list`](../../../remote/docs/en/cli.md#tailscale-serve-list).

## Manage accounts

List the Linux accounts and review the plan to create another one. The real
run asks for the password in the terminal.

```bash
setupvibe remote user list
setupvibe remote user create ana --sudo --dry-run
```

![Linux accounts ana and deploy with their UIDs and the permission checklist](../../images/tui/en/remote-usuarios.png)

Reference: [`user list`](../../../remote/docs/en/cli.md#user-list),
[`user create`](../../../remote/docs/en/cli.md#user-create).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the accounts, the
Doctor, the logs, the tailnet and the machine resources.

```bash
setupvibe remote tui
setupvibe remote tui --tab inventory
```

![Remote home screen with seven module cards and the suggested next step](../../images/tui/en/remote-inicio.png)

| Review the plan | Follow the steps | Check the result |
| --- | --- | --- |
| ![Installation plan with the proposed steps and confirmation key](../../images/tui/en/remote-plano.png) | ![Installation in progress with the first completed step in the log](../../images/tui/en/remote-progresso.png) | ![Completed installation with the step count and final log entries](../../images/tui/en/remote-resultado.png) |

Reference: [`tui`](../../../remote/docs/en/cli.md#tui), [screens and
keys](../../../remote/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine and install the
catalog skills for the agent you use.

```bash
setupvibe remote mcp install --dry-run
setupvibe remote mcp install
setupvibe remote skill list
setupvibe remote skill install promovaweb --dry-run
```

Reference: [`mcp install`](../../../remote/docs/en/cli.md#mcp-install),
[`skill install`](../../../remote/docs/en/cli.md#skill-install), [MCP
tools](../../../remote/docs/en/mcp.md).

## Maintain the installation

`update` applies the versions pinned in the current binary. `upgrade --check`
queries the channel; without `--check`, it replaces the binary with the
verified release. Before uninstalling, review the `self uninstall` plan.

```bash
setupvibe remote update --dry-run
setupvibe remote upgrade --channel beta --check
setupvibe remote doctor
setupvibe remote report --output setupvibe-report.md
setupvibe remote self uninstall --dry-run
```

![CLI diagnosis with runtime and working environment checks](../../images/cli/remote-doctor.png)

![Remote Doctor: problems, warnings and the command that fixes each](../../images/tui/en/remote-doctor.png)

![Remote Logs: runs and the events of the selected one](../../images/tui/en/remote-logs.png)

Reference: [`update`](../../../remote/docs/en/cli.md#update),
[`upgrade`](../../../remote/docs/en/cli.md#upgrade),
[`doctor`](../../../remote/docs/en/cli.md#doctor),
[`report`](../../../remote/docs/en/cli.md#report),
[`self uninstall`](../../../remote/docs/en/cli.md#self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 from `init` | The machine is not a headless Debian or Ubuntu, or it is below the minimum version. Check with `setupvibe remote system`. |
| Exit code 12 | You ran a command other than `init` as root. Sign in as the working account. |
| Exit code 15 | No edition is saved. Run `setupvibe edition set remote` or use the `remote` prefix. |
| `doctor` reports a pending tailnet | Run `setupvibe remote tailscale login` in a terminal with a TTY and approve the device in the Tailscale admin console. |
| `setupvibe` not found | Add `~/.local/bin` to `PATH` or use the path printed by the installer. |

More symptoms in [troubleshooting](../../../remote/docs/en/troubleshooting.md)
and every code in [exit codes](../../../remote/docs/en/exit-codes.md).
