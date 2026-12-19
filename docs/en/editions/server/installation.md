# Installing the Server edition

This step-by-step guide takes a clean Ubuntu or Debian server to a host ready for applications or a Docker Swarm cluster. Each step includes the command, what to check and the link to the [Server reference](../../../../server/docs/en/README.md).

## 1. Check requirements

Confirm the server meets the prerequisites:

- Ubuntu 24.04+ or Debian 12+, x64 or arm64.
- SSH or provider console access as `root` (Server is the only edition where all commands accept `root`) or an account with `sudo`.
- For Docker Swarm: Swarm ports open between cluster nodes.

See the full requirements in the [Server overview](../../../../server/docs/en/README.md).

## 2. Install the binary and verify the signature

Download the `v2` installer (`install-server.sh` or `install.sh --edition server`), preview with dry-run and install. The installer verifies `SHA256SUMS` and the Sigstore signature (when `cosign` is present), writes the binary to `/usr/local/bin/setupvibe` (as root) or `~/.local/bin/setupvibe` (as a regular user) and creates the `setupvibe-server` link, which runs Server without a prefix.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-server.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-server.sh
sh install-server.sh
setupvibe --version
```

You should see `setupvibe <version>` and the `setupvibe-server` link in `PATH`. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

Save `server` on the account that will operate the host (or always invoke `setupvibe-server`).

```bash
setupvibe edition set server
setupvibe edition
```

You should see `server` saved in `~/.setupvibe/edition.json`. Reference: [`edition set`](../../../../server/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init`

Inspect the detected system and run `init` in dry-run before applying. `init` installs build dependencies and `mise`.

```bash
setupvibe server system
setupvibe server init --dry-run
setupvibe server init
```

You should see Ubuntu or Debian detected in `system` and `mise` ready after `init`. Reference: [`system`](../../../../server/docs/en/cli.md#bin-system), [`init`](../../../../server/docs/en/cli.md#bin-init).

## 5. Choose a profile or kit

List the 45 items and 8 Server kits (`base`, `javascript`, `python`, `ai`, `devops`, `network`, `security`, `documents`).

```bash
setupvibe server list
setupvibe server bundle list
setupvibe server bundle show devops
```

You should see items by category and each kit's install order. Reference: [`list`](../../../../server/docs/en/cli.md#bin-list), [`bundle list`](../../../../server/docs/en/cli.md#bin-bundle-list), [`bundle show`](../../../../server/docs/en/cli.md#bin-bundle-show).

## 6. Run `auto` or `install` with `--dry-run` first

Review the plan before applying. When running as `root`, pass `--user` and `--ssh-key` to create the work account with `sudo` and continue setup under it:

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial --user deploy --ssh-key ./deploy.pub
setupvibe server install node --dry-run
setupvibe server bundle install devops --dry-run
```

### Apply the security module and set up Docker Swarm (Server-specific)

The security module configures firewall (`ufw`), `fail2ban`, unattended upgrades, key-only SSH and time synchronization. On a machine with a graphical session, pass `--confirm-security`. For Swarm nodes, include `--swarm` to open cluster ports:

```bash
setupvibe server security apply --dry-run
setupvibe server security apply --timezone America/Sao_Paulo
setupvibe server security apply --swarm --dry-run
```

Swarm initializes as manager by default when Docker is installed (`--manager` is kept for compatibility). To preview, apply and read the worker join token:

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial
setupvibe server swarm token worker
```

On each worker, pass the token through `SETUPVIBE_SWARM_TOKEN` (keeping it out of the process list) alongside `--advertise-addr`:

```bash
read -rs SETUPVIBE_SWARM_TOKEN && export SETUPVIBE_SWARM_TOKEN
setupvibe server auto --profile essencial --advertise-addr 10.0.0.1:2377
```

Reference: [`auto`](../../../../server/docs/en/cli.md#bin-auto), [`install`](../../../../server/docs/en/cli.md#bin-install), [`security apply`](../../../../server/docs/en/cli.md#bin-security-apply), [`swarm token`](../../../../server/docs/en/cli.md#bin-swarm-token).

## 7. Open the TUI

Launch the interactive interface to inspect inventory, accounts, Doctor, logs, Tailscale and server resources.

```bash
setupvibe server tui
setupvibe server tui --tab doctor
```

You should see the Home screen with module cards and the key bar (`?` for help, `q` to quit). Reference: [`tui`](../../../../server/docs/en/cli.md#bin-tui), [screens and keys](../../../../server/docs/en/tui.md).

## 8. Run `doctor`

Verify the runtime, Docker, `mise`, security, service and Tailscale.

```bash
setupvibe server doctor
setupvibe server check
```

You should see every check passing or clear alerts with the command to fix each one. Reference: [`doctor`](../../../../server/docs/en/cli.md#bin-doctor), [`check`](../../../../server/docs/en/cli.md#bin-check).

## 9. Open a new shell and check `PATH`

Apply the shell blocks if you did not run `auto`, open a new SSH session as the work account and confirm `/usr/local/bin`, `~/.local/bin` and the `mise` shims are in `PATH`.

```bash
setupvibe server shell apply --dry-run
setupvibe server shell apply
echo "$PATH"
which setupvibe mise docker
```

You should see binaries resolving to the expected paths. Reference: [`shell apply`](../../../../server/docs/en/cli.md#bin-shell-apply), [Shell and PATH](../../concepts/shell-and-path.md).

Back to [Server edition](README.md) or the [main documentation](../../README.md).
