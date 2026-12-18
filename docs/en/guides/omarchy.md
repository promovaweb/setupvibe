# Omarchy edition guide

This guide adds the SetupVibe tools to an Omarchy workstation, applies the
Promovaweb pack and creates Debian VMs in QEMU. Omarchy keeps ownership of the
shell, the prompt, Tmux, Docker and the mise configuration. Each step shows
the command and links to its section in the [Omarchy
reference](../../../omarchy/docs/en/README.md), which lists the options, the
output and the exit codes.

## Requirements

- Omarchy on Arch Linux x64. The edition recognizes Omarchy when the
  `/usr/share/omarchy` directory exists and `/etc/os-release` declares
  `ID=omarchy`, `ID=arch` or `ID_LIKE` containing `arch`. Plain Arch without
  `/usr/share/omarchy` is unsupported.
- A regular account. The edition refuses root.
- For VMs: KVM available and accessible to your account.

## Install the binary

Download the v2 installer and review the preview. `SETUPVIBE_CHANNEL` accepts
`stable` (the default) and `beta`; `SETUPVIBE_VERSION` pins a published
release, such as `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition omarchy
SETUPVIBE_CHANNEL=beta sh install.sh --edition omarchy
setupvibe --version
```

The installer verifies the SHA-256 checksum and writes the binary to
`~/.local/bin`. If the shell cannot find `setupvibe`, use the printed path or
`export PATH="$HOME/.local/bin:$PATH"`.

![Omarchy CLI help with usage and edition commands](../../images/cli/omarchy-help.png)

## Save the edition

Save the edition in the account that will use the tool. Once it is saved,
commands without a prefix use Omarchy.

```bash
setupvibe edition set omarchy
setupvibe edition
```

![Edition picker opened with E, with Omarchy suggested](../../images/tui/en/omarchy-edicao.png)

Reference: [`edition set`](../../../omarchy/docs/en/cli.md#setupvibe-edition-set),
[how the edition is chosen](../README.md#how-the-edition-is-chosen).

## Prepare the machine

Check the detected system and the prerequisite plan. `init` installs the build
dependencies and the SetupVibe mise before the items.

```bash
setupvibe omarchy system
setupvibe omarchy init --dry-run
setupvibe omarchy init
```

Reference: [`system`](../../../omarchy/docs/en/cli.md#bin-system),
[`init`](../../../omarchy/docs/en/cli.md#bin-init).

## Install the tools

Preview the `essencial` profile and apply it. Tools that Omarchy already
provides show as preinstalled in `list`. Packages come from
`omarchy pkg add`, and runtimes from mise in a SetupVibe folder.

```bash
setupvibe omarchy auto --profile essencial --dry-run
setupvibe omarchy auto --profile essencial
setupvibe omarchy list
setupvibe omarchy install php --dry-run
setupvibe omarchy install php
setupvibe omarchy check php
```

The SetupVibe PHP lives in the mise of the SetupVibe folder, so the versions
you already use stay in place. By default, `php`, `composer` and `laravel` get
links in `~/.local/bin` (the `~/.bashrc` block puts that folder ahead of
`PATH`), next to the CLIs of the `promovaweb` category and `pnpm`; a regular
file already in `~/.local/bin` is never overwritten. To preserve another PHP,
turn `omarchy.exposePhp` off and rebuild the links:

```bash
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy install php
setupvibe omarchy install laravel-installer
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version
```

![Omarchy tool list with versions and status by category](../../images/cli/omarchy-list.png)

![Omarchy Inventory with one item marked to install](../../images/tui/en/omarchy-inventario.png)

Reference: [`auto`](../../../omarchy/docs/en/cli.md#bin-auto),
[`list`](../../../omarchy/docs/en/cli.md#bin-list),
[`install`](../../../omarchy/docs/en/cli.md#bin-install),
[`check`](../../../omarchy/docs/en/cli.md#bin-check).

## Install a bundle and read an item card

A bundle groups the items of one subject and installs only what is missing.
`show` prints the card of one item: what it does, versions, binary path,
links and dependencies. On Omarchy, the `laravel` bundle brings six items:
`php-build-deps`, `php`, `composer`, `laravel-installer`, `node` and `pnpm`.

```bash
setupvibe omarchy bundle list
setupvibe omarchy bundle show python
setupvibe omarchy bundle install python --exclude uv --dry-run
setupvibe omarchy show jq
```

Reference: [`bundle list`](../../../omarchy/docs/en/cli.md#bin-bundle-list),
[`bundle show`](../../../omarchy/docs/en/cli.md#bin-bundle-show),
[`bundle install`](../../../omarchy/docs/en/cli.md#bin-bundle-install),
[`show`](../../../omarchy/docs/en/cli.md#bin-show).

## Manage Tailscale and open the web interface

After the machine joins the tailnet, publish a local service with Serve, open
it on the internet with Funnel (`--confirm-public`), change the node
preferences and reconnect. The Panel (`tailscale panel on`) publishes SetupVibe itself by the machine name in the tailnet, only inside it. The service gives the web interface, the API and
the MCP over HTTP; the API screen (`/api-docs`) and `service openapi` show
every route.

```bash
setupvibe omarchy tailscale serve add --port 3000 --dry-run
setupvibe omarchy tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe omarchy tailscale panel on --dry-run
setupvibe omarchy tailscale set --accept-routes on --dry-run
setupvibe omarchy service install --dry-run
setupvibe omarchy service openapi > openapi.json
```

Reference: [`tailscale serve add`](../../../omarchy/docs/en/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../../omarchy/docs/en/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../../omarchy/docs/en/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../../omarchy/docs/en/cli.md#bin-tailscale-set),
[`service install`](../../../omarchy/docs/en/cli.md#bin-service-install),
[`service openapi`](../../../omarchy/docs/en/cli.md#bin-service-openapi).

## Integrate the shell

`shell apply` writes the SetupVibe block to `~/.bashrc`, with aliases and
completion. Omarchy's Tmux and prompt stay as they are. An explicit Starship
preset goes to `~/.setupvibe/shell/starship.toml`.

```bash
setupvibe omarchy shell apply --dry-run
setupvibe omarchy shell apply
```

![Shell category of the Omarchy inventory with the available tools and versions](../../images/tui/en/omarchy-shell.png)

Reference: [`shell apply`](../../../omarchy/docs/en/cli.md#bin-shell-apply),
[`shell remove`](../../../omarchy/docs/en/cli.md#bin-shell-remove).

## Apply the Promovaweb pack

The `promovaweb` pack brings menu shortcuts, a theme, a wallpaper, a bar
plugin and a tmux extension. Inspect the components, files, authorship and
license, review the plan and the conflicts, and install all of them or only
the components listed in `--component`. `--backup-existing` backs up and
replaces files already at the destination; `pack remove` restores the
backups.

```bash
setupvibe omarchy pack list
setupvibe omarchy pack show promovaweb
setupvibe omarchy pack install promovaweb --dry-run
setupvibe omarchy pack install promovaweb --component theme,wallpaper
setupvibe omarchy pack remove promovaweb --dry-run
```

Reference: [`pack list`](../../../omarchy/docs/en/cli.md#bin-pack-list),
[`pack show`](../../../omarchy/docs/en/cli.md#bin-pack-show),
[`pack install`](../../../omarchy/docs/en/cli.md#bin-pack-install),
[`pack update`](../../../omarchy/docs/en/cli.md#bin-pack-update),
[`pack remove`](../../../omarchy/docs/en/cli.md#bin-pack-remove).

## Create a Debian VM in QEMU

Check KVM, the required programs, memory and disk, install the virtualization
programs and download the Debian medium, verified by its signature and
SHA-256.

```bash
setupvibe omarchy qemu doctor
setupvibe omarchy qemu init --dry-run
setupvibe omarchy qemu init
setupvibe omarchy qemu iso fetch debian
```

Create the definition with a persistent disk, start the VM and install Debian
through the graphical console. After the installation, eject the medium and
boot the VM from its disk.

```bash
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G
setupvibe omarchy qemu vm start dev
setupvibe omarchy qemu vm console dev
setupvibe omarchy qemu vm eject dev
```

![Omarchy QEMU screen: list on the left and details of the selected instance](../../images/tui/en/omarchy-qemu.png)

![Create VM form on the Omarchy QEMU screen, field 1 of 5](../../images/tui/en/omarchy-qemu-criar.png)

![--dry-run plan of an action on the Omarchy QEMU screen, before confirming](../../images/tui/en/omarchy-qemu-plano.png)

Reference: [`qemu doctor`](../../../omarchy/docs/en/cli.md#bin-qemu-doctor),
[`qemu init`](../../../omarchy/docs/en/cli.md#bin-qemu-init),
[`qemu iso fetch`](../../../omarchy/docs/en/cli.md#bin-qemu-iso-fetch),
[`qemu vm create`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-create),
[`qemu vm start`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-start),
[`qemu vm console`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-console),
[`qemu vm eject`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-eject).

## Prepare Remote inside the VM

`qemu vm provision` checks the pinned SSH host identity of the VM, given in
`--host-key` with the public key read on the console, and prepares the Remote
edition in the guest for the `--user` account. Then sign in to the VM over SSH
and follow the [Remote guide](remote.md).

```bash
setupvibe omarchy qemu vm status dev
setupvibe omarchy qemu vm provision dev --user ana --host-key ./ssh_host_ed25519_key.pub --dry-run
setupvibe omarchy qemu vm provision dev --user ana --host-key ./ssh_host_ed25519_key.pub
```

To stop or remove the VM, use `qemu vm stop` and `qemu vm remove`. The disk is
kept unless you pass `--delete-disk`.

```bash
setupvibe omarchy qemu vm stop dev
setupvibe omarchy qemu vm remove dev --confirm dev --dry-run
```

Reference: [`qemu vm status`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-status),
[`qemu vm provision`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-provision),
[`qemu vm stop`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-stop),
[`qemu vm remove`](../../../omarchy/docs/en/cli.md#bin-qemu-vm-remove).

## Use the TUI

In an interactive terminal, the TUI shows the inventory, the accounts, the
Doctor, the logs, the tailnet, the machine resources and the virtual machines
screen.

```bash
setupvibe omarchy tui
setupvibe omarchy tui --tab qemu
```

![Omarchy home screen with seven module cards and the suggested next step](../../images/tui/en/omarchy-inicio.png)

| Review the plan | Follow the steps | Check the result |
| --- | --- | --- |
| ![Installation plan with the proposed steps and confirmation key](../../images/tui/en/omarchy-plano.png) | ![Installation in progress with the first completed step in the log](../../images/tui/en/omarchy-progresso.png) | ![Completed installation with the step count and final log entries](../../images/tui/en/omarchy-resultado.png) |

Reference: [`tui`](../../../omarchy/docs/en/cli.md#bin-tui), [screens and
keys](../../../omarchy/docs/en/tui.md).

## Connect agents

Configure the MCP server in the clients found on the machine and install the
catalog skills for the agent you use.

```bash
setupvibe omarchy mcp install --dry-run
setupvibe omarchy mcp install
setupvibe omarchy skill install promovaweb --dry-run
```

Reference: [`mcp install`](../../../omarchy/docs/en/cli.md#bin-mcp-install),
[`skill install`](../../../omarchy/docs/en/cli.md#bin-skill-install), [MCP
tools](../../../omarchy/docs/en/mcp.md).

## Maintain the installation

`update` applies the versions pinned in the current binary. `upgrade --check`
queries the channel. Before uninstalling, review the `self uninstall` plan.

```bash
setupvibe omarchy update --dry-run
setupvibe omarchy doctor
setupvibe omarchy report --output setupvibe-report.md
setupvibe omarchy upgrade --check
setupvibe omarchy self uninstall --dry-run
```

![CLI diagnosis with runtime and working environment checks](../../images/cli/omarchy-doctor.png)

![Omarchy Doctor: problems, warnings and the command that fixes each](../../images/tui/en/omarchy-doctor.png)

![Omarchy Logs: runs and the events of the selected one](../../images/tui/en/omarchy-logs.png)

Reference: [`update`](../../../omarchy/docs/en/cli.md#bin-update),
[`doctor`](../../../omarchy/docs/en/cli.md#bin-doctor),
[`report`](../../../omarchy/docs/en/cli.md#bin-report),
[`upgrade`](../../../omarchy/docs/en/cli.md#bin-upgrade),
[`self uninstall`](../../../omarchy/docs/en/cli.md#bin-self-uninstall).

## Common problems

| Symptom | What to do |
| --- | --- |
| Exit code 11 | The system has no `/usr/share/omarchy` or the CPU is not x64. Check with `setupvibe omarchy system`. |
| Exit code 12 | You ran as root. Use your regular account. |
| `qemu doctor` reports KVM missing or not accessible | Enable virtualization in the firmware and check your account's access to `/dev/kvm`. |
| Conflict in `pack install` | Review the files in the plan and run it again with `--backup-existing` to keep the originals. |
| The system PHP answers instead of the SetupVibe one | Run `setupvibe omarchy install php` to create the links; to preserve the system PHP, use `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php`. |
| An installed command is not found or `doctor` shows `omarchy-path-<id>` | Run `setupvibe omarchy install <id>`; for `php`, `composer` and `laravel-installer`, check `omarchy.exposePhp`. |

More symptoms in [troubleshooting](../../../omarchy/docs/en/troubleshooting.md)
and every code in [exit codes](../../../omarchy/docs/en/exit-codes.md).
