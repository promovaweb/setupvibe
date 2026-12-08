# Server edition guide

This guide prepares an application server or a Docker Swarm node on Ubuntu or
Debian. Server is the only edition where every command accepts root: you can
start as root and continue in the working account. Each step shows the
command and links to its section in the [Server
reference](../../../server/docs/en/README.md), which lists the options, the
output and the exit codes.

## Requirements

- Ubuntu 24.04 or later, or Debian 12 or later, on x64 or arm64.
- SSH or provider console access.
- For Swarm: the Swarm ports open between the nodes.

## Install the binary

Download the v2 installer and review the preview. `SETUPVIBE_CHANNEL` accepts
`stable` (the default) and `beta`; `SETUPVIBE_VERSION` pins a published
release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition server
SETUPVIBE_CHANNEL=beta sh install.sh --edition server
setupvibe --version
```

The installer verifies the SHA-256 checksum and writes the binary to
`/usr/local/bin` as root or to `~/.local/bin` for a regular account. For the
Server edition, it also creates the `setupvibe-server` link, which runs Server
without a prefix.

![Server CLI help with usage and edition commands](../../images/cli/server-help.png)

## Save the edition

Save the edition in the account that will use the tool. Once it is saved,
commands without a prefix use Server.

```bash
setupvibe edition set server
setupvibe edition
```

![Edition picker opened with E, with Server suggested](../../images/tui/en/server-edicao.png)

Reference: [`edition set`](../../../server/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the machine

Check the detected system and the prerequisite plan. `init` installs the build
dependencies and mise before the items.

```bash
setupvibe server system
setupvibe server init --dry-run
setupvibe server init
```

Reference: [`system`](../../../server/docs/en/cli.md#bin-system),
[`init`](../../../server/docs/en/cli.md#bin-init).

## Install the tools

Preview the `essencial` profile and apply it. As root, `--user` creates the
working account with sudo and `auto` continues as that account; `--ssh-key`
authorizes your public key for it.

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial --user deploy --ssh-key ./deploy.pub
setupvibe server list
setupvibe server install node --dry-run
setupvibe server check node
```

![Server tool list with versions and status by category](../../images/cli/server-list.png)

![Server Inventory with one item marked to install](../../images/tui/en/server-inventario.png)

![Server install plan: --dry-run steps before confirming](../../images/tui/en/server-plano.png)

![Server install result, done](../../images/tui/en/server-resultado.png)

Reference: [`auto`](../../../server/docs/en/cli.md#bin-auto),
[`list`](../../../server/docs/en/cli.md#bin-list),
[`install`](../../../server/docs/en/cli.md#bin-install),
[`check`](../../../server/docs/en/cli.md#bin-check).

## Install a bundle and read an item card

A bundle groups the items of one subject and installs only what is missing.
`show` prints the card of one item: what it does, versions, binary path,
links and dependencies.

```bash
setupvibe server bundle list
setupvibe server bundle show python
setupvibe server bundle install python --exclude uv --dry-run
setupvibe server show jq
```

Reference: [`bundle list`](../../../server/docs/en/cli.md#bin-bundle-list),
[`bundle show`](../../../server/docs/en/cli.md#bin-bundle-show),
[`bundle install`](../../../server/docs/en/cli.md#bin-bundle-install),
[`show`](../../../server/docs/en/cli.md#bin-show).

## Manage Tailscale and open the web interface

After the machine joins the tailnet, publish a local service with Serve, open
it on the internet with Funnel (`--confirm-public`), change the node
preferences and reconnect. The Panel (`tailscale panel on`) publishes SetupVibe itself by the machine name in the tailnet, only inside it. The service gives the web interface, the API and
the MCP over HTTP; the API screen (`/api-docs`) and `service openapi` show
every route.

```bash
setupvibe server tailscale serve add --port 3000 --dry-run
setupvibe server tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe server tailscale panel on --dry-run
setupvibe server tailscale set --accept-routes on --dry-run
setupvibe server service install --dry-run
setupvibe server service openapi > openapi.json
```

Reference: [`tailscale serve add`](../../../server/docs/en/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../../server/docs/en/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../../server/docs/en/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../../server/docs/en/cli.md#bin-tailscale-set),
[`service install`](../../../server/docs/en/cli.md#bin-service-install),
[`service openapi`](../../../server/docs/en/cli.md#bin-service-openapi).

## Configure the shell and the accounts

Review and apply the shell blocks. List the accounts and review the plan to
create another one.

```bash
setupvibe server shell apply --dry-run
setupvibe server shell apply
setupvibe server user list
setupvibe server user create ana --sudo --dry-run
```

![Linux accounts ana and deploy with their UIDs and the permission checklist](../../images/tui/en/server-usuarios.png)

Reference: [`shell apply`](../../../server/docs/en/cli.md#bin-shell-apply),
[`user list`](../../../server/docs/en/cli.md#bin-user-list),
[`user create`](../../../server/docs/en/cli.md#bin-user-create).

## Apply the security module

The module applies the firewall, fail2ban, automatic updates, key-only SSH
login and time sync. Review the plan first. On a machine with a graphical
session, applying it needs `--confirm-security`. `security remove` undoes it
from the state saved before it was applied; the packages stay installed.

```bash
setupvibe server security apply --dry-run
setupvibe server security apply --timezone America/Sao_Paulo
setupvibe server security remove --dry-run
```

![security apply help with the options to review the plan](../../images/cli/server-security.png)

![Security category of the Server Inventory](../../images/tui/en/server-seguranca.png)

Reference: [`security apply`](../../../server/docs/en/cli.md#bin-security-apply),
[`security remove`](../../../server/docs/en/cli.md#bin-security-remove).

## Build a Docker Swarm cluster

On the manager, start Swarm through `auto` with `--manager` and print the join
token. The token goes to stdout. On each worker, join the swarm with
`--join`, giving the manager address in `--advertise-addr`. Open the Swarm
ports in the firewall with `security apply --swarm`.

```bash
setupvibe server auto --profile essencial --manager --dry-run
setupvibe server auto --profile essencial --manager
setupvibe server swarm token worker
setupvibe server security apply --swarm --dry-run
```

On the worker, pass the token in the `SETUPVIBE_SWARM_TOKEN` variable, which
`auto` reads in place of `--join` and which does not show in the process
list:

```bash
read -rs SETUPVIBE_SWARM_TOKEN && export SETUPVIBE_SWARM_TOKEN
setupvibe server auto --profile essencial --advertise-addr 10.0.0.1:2377
```

![swarm token help with the worker and manager roles](../../images/cli/server-swarm.png)

Reference: [`auto`](../../../server/docs/en/cli.md#bin-auto),
[`swarm token`](../../../server/docs/en/cli.md#bin-swarm-token).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the accounts, the
Doctor, the logs, the tailnet and the machine resources.

```bash
setupvibe server tui
setupvibe server tui --tab doctor
```

![Server home screen with seven module cards and the suggested next step](../../images/tui/en/server-inicio.png)

![Server Tailscale: tailnet state and online machines](../../images/tui/en/server-tailscale.png)

Reference: [`tui`](../../../server/docs/en/cli.md#bin-tui), [screens and
keys](../../../server/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the server.

```bash
setupvibe server mcp install --dry-run
setupvibe server mcp install
setupvibe server mcp --list
```

Reference: [`mcp`](../../../server/docs/en/cli.md#bin-mcp),
[`mcp install`](../../../server/docs/en/cli.md#bin-mcp-install), [MCP
tools](../../../server/docs/en/mcp.md).

## Maintain the installation

`update` applies the versions pinned in the current binary. `upgrade --check`
queries the channel. If you come from SetupVibe 1, preview the conversion with
`migrate --dry-run`.

```bash
setupvibe server update --dry-run
setupvibe server doctor
setupvibe server report --output setupvibe-report.md
setupvibe server upgrade --check
setupvibe server self uninstall --dry-run
```

![CLI diagnosis with runtime and working environment checks](../../images/cli/server-doctor.png)

![Server Doctor: problems, warnings and the command that fixes each](../../images/tui/en/server-doctor.png)

![Server Logs: runs and the events of the selected one](../../images/tui/en/server-logs.png)

Reference: [`update`](../../../server/docs/en/cli.md#bin-update),
[`doctor`](../../../server/docs/en/cli.md#bin-doctor),
[`report`](../../../server/docs/en/cli.md#bin-report),
[`upgrade`](../../../server/docs/en/cli.md#bin-upgrade),
[`migrate`](../../../server/docs/en/cli.md#bin-migrate),
[`self uninstall`](../../../server/docs/en/cli.md#bin-self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 | The system is not Ubuntu 24.04+ or Debian 12+. Check with `setupvibe server system`. |
| `security apply` does not apply on a machine with a graphical session | Review the plan and run it again with `--confirm-security`. |
| A worker does not join the swarm | Check the token with `setupvibe server swarm token` on the manager, the address in `--advertise-addr` and the ports opened by `security apply --swarm`. |
| Exit code 20 | The machine needs a restart. Restart and repeat the command, or use `auto --reboot` to resume on its own. |

More symptoms in [troubleshooting](../../../server/docs/en/troubleshooting.md)
and every code in [exit codes](../../../server/docs/en/exit-codes.md).
