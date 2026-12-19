# Linux edition guide

The `linux` edition sets up a development machine running Linux with a
graphical session: Debian, Ubuntu, Linux Mint and Zorin. Remote, Omarchy and
Server also run on Linux, each for another kind of machine; find yours in
[Choose an edition](../getting-started/choose-an-edition.md#which-edition-to-use). Each step shows the command
and links to its section in the [Linux
reference](../../../linux/docs/en/README.md), which lists the options, the
output and the exit codes.

## Requirements

- Ubuntu 24.04+ or Debian 12+, x64 or arm64; LMDE 6+, Linux Mint 22+, Zorin 18+ or the Arch family
  (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) or Bluefin, Aurora and Bazzite, x64.
- A graphical session. On a machine without a display, use `remote` (Debian
  or Ubuntu) or `server`.
- A regular account. The edition refuses root.

On macOS, Windows, WSL and Omarchy, the edition exits with code 11 and names
the edition for that system: `macos`, `windows`, `remote` inside the WSL
distribution, or `omarchy`.

## Install the binary

Use the `sh` installer. `SETUPVIBE_CHANNEL` accepts `stable` (the default) and
`beta`; `SETUPVIBE_VERSION` pins a published release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition linux
setupvibe --version
```

The installer verifies the SHA-256 checksum and writes the binary to
`~/.local/bin`.

![Linux CLI help with usage and edition commands](../../images/cli/linux-help.png)

## Save the edition

Save the edition in the account that will use the tool. From then on,
commands without the prefix use `linux`.

```bash
setupvibe edition set linux
setupvibe edition
```

![Edition picker opened with E, with Linux suggested](../../images/tui/en/linux-edicao.png)

Reference: [`edition`](../../../linux/docs/en/cli.md#setupvibe-edition),
[`edition set`](../../../linux/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the machine

Check the detected system and the prerequisite plan. `init` installs the build
dependencies and mise before the items.

```bash
setupvibe linux system
setupvibe linux init --dry-run
setupvibe linux init
```

Reference: [`system`](../../../linux/docs/en/cli.md#bin-system),
[`init`](../../../linux/docs/en/cli.md#bin-init).

## Install the tools

Preview the `essencial` profile and apply it. To pick items one by one, read
the list, install and check the pinned version.

```bash
setupvibe linux auto --profile essencial --dry-run
setupvibe linux auto --profile essencial
setupvibe linux list
setupvibe linux install node --dry-run
setupvibe linux install node
setupvibe linux check node
```

![Linux tool list with versions and status by category](../../images/cli/linux-list.png)

![Linux Inventory with one item marked to install](../../images/tui/en/linux-inventario.png)

![Linux install plan: --dry-run steps before confirming](../../images/tui/en/linux-plano.png)

![Linux install result, done](../../images/tui/en/linux-resultado.png)

Reference: [`auto`](../../../linux/docs/en/cli.md#bin-auto),
[`list`](../../../linux/docs/en/cli.md#bin-list),
[`install`](../../../linux/docs/en/cli.md#bin-install),
[`check`](../../../linux/docs/en/cli.md#bin-check).

## Install a bundle and read an item card

A bundle groups the items of one subject and installs only what is missing.
`show` prints the card of one item: what it does, versions, binary path,
links and dependencies.

```bash
setupvibe linux bundle list
setupvibe linux bundle show python
setupvibe linux bundle install python --exclude uv --dry-run
setupvibe linux show jq
```

Reference: [`bundle list`](../../../linux/docs/en/cli.md#bin-bundle-list),
[`bundle show`](../../../linux/docs/en/cli.md#bin-bundle-show),
[`bundle install`](../../../linux/docs/en/cli.md#bin-bundle-install),
[`show`](../../../linux/docs/en/cli.md#bin-show).

## Manage Tailscale and open the web interface

After the machine joins the tailnet, publish a local service with Serve, open
it on the internet with Funnel (`--confirm-public`), change the node
preferences and reconnect. The Panel (`tailscale panel on`) publishes SetupVibe itself by the machine name in the tailnet, only inside it. The service gives the web interface, the API and
the MCP over HTTP; the API screen (`/api-docs`) and `service openapi` show
every route.

```bash
setupvibe linux tailscale serve add --port 3000 --dry-run
setupvibe linux tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe linux tailscale panel on --dry-run
setupvibe linux tailscale set --accept-routes on --dry-run
setupvibe linux service install --dry-run
setupvibe linux service openapi > openapi.json
```

Reference: [`tailscale serve add`](../../../linux/docs/en/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../../linux/docs/en/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../../linux/docs/en/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../../linux/docs/en/cli.md#bin-tailscale-set),
[`service install`](../../../linux/docs/en/cli.md#bin-service-install),
[`service openapi`](../../../linux/docs/en/cli.md#bin-service-openapi).

## Configure the shell

Review the files in the plan and apply it. Reopen the terminal to load the
environment. `shell remove --dry-run` shows which blocks can be removed.

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
```

![Shell category of the Linux inventory with the available tools and versions](../../images/tui/en/linux-shell.png)

Reference: [`shell apply`](../../../linux/docs/en/cli.md#bin-shell-apply),
[`shell remove`](../../../linux/docs/en/cli.md#bin-shell-remove).

## Manage accounts

List the accounts and review the plan to create another one. The real run asks
for the password in the terminal.

```bash
setupvibe linux user list
setupvibe linux user create dev --dry-run
```

![Linux accounts ana and deploy with their UIDs and the permission checklist](../../images/tui/en/linux-usuarios.png)

Reference: [`user list`](../../../linux/docs/en/cli.md#bin-user-list),
[`user create`](../../../linux/docs/en/cli.md#bin-user-create).

## Review the security module

Read the plan before applying firewall or SSH changes. To undo it, review the
removal plan, built from the state saved before the module was applied.

```bash
setupvibe linux security apply --dry-run
setupvibe linux security apply
setupvibe linux security remove --dry-run
```

![security apply help with the options to review the plan](../../images/cli/linux-security.png)

![Security category of the Linux Inventory](../../images/tui/en/linux-seguranca.png)

Reference: [`security apply`](../../../linux/docs/en/cli.md#bin-security-apply),
[`security remove`](../../../linux/docs/en/cli.md#bin-security-remove).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the accounts, the
Doctor, the logs, the tailnet and the machine resources.

```bash
setupvibe linux tui
setupvibe linux tui --tab inventory
```

![Linux home screen with seven module cards and the suggested next step](../../images/tui/en/linux-inicio.png)

![Linux Logs in an 80x24 terminal](../../images/tui/en/linux-80x24.png)

Reference: [`tui`](../../../linux/docs/en/cli.md#bin-tui), [screens and
keys](../../../linux/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine. `skill` runs the
Vercel skills CLI pinned in the catalog, with its arguments after `--`.

```bash
setupvibe linux mcp install --dry-run
setupvibe linux mcp install
setupvibe linux skill -- list
```

Reference: [`mcp install`](../../../linux/docs/en/cli.md#bin-mcp-install),
[`skill`](../../../linux/docs/en/cli.md#bin-skill), [MCP
tools](../../../linux/docs/en/mcp.md).

## Maintain the installation

`update` applies the versions pinned in the current binary. `upgrade --check`
queries the channel. If you come from SetupVibe 1, preview the conversion with
`migrate --dry-run`.

```bash
setupvibe linux update --dry-run
setupvibe linux doctor
setupvibe linux migrate --dry-run
setupvibe linux upgrade --check
setupvibe linux self uninstall --dry-run
```

![CLI diagnosis with runtime and working environment checks](../../images/cli/linux-doctor.png)

![Linux Doctor: problems, warnings and the command that fixes each](../../images/tui/en/linux-doctor.png)

![Linux Logs: runs and the events of the selected one](../../images/tui/en/linux-logs.png)

Reference: [`update`](../../../linux/docs/en/cli.md#bin-update),
[`doctor`](../../../linux/docs/en/cli.md#bin-doctor),
[`migrate`](../../../linux/docs/en/cli.md#bin-migrate),
[`upgrade`](../../../linux/docs/en/cli.md#bin-upgrade),
[`self uninstall`](../../../linux/docs/en/cli.md#bin-self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 on macOS or Windows | Use the native edition: `setupvibe macos` or `setupvibe windows`. |
| Exit code 11 on Omarchy | Use its own edition: `setupvibe edition set omarchy`. |
| Exit code 11 in WSL | Run `setupvibe remote` inside the distribution. On the Windows host, `wsl` prepares the distribution. |
| Exit code 11 on another Linux | The system, version or architecture is outside the requirements. Check with `setupvibe linux system`. |
| Exit code 12 | You ran as root. Use your regular account. |
| Exit code 15 | No edition was given or saved. Run `setupvibe edition set linux`. |

More symptoms in [troubleshooting](../../../linux/docs/en/troubleshooting.md)
and every code in [exit codes](../../../linux/docs/en/exit-codes.md).
