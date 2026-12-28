# Docker and DevOps

<!-- setupvibe:catalog:start -->

**Docker and DevOps**: Containers and automation: Docker, lazydocker, ctop, Portainer, Ansible and GitHub CLI.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Docker](../items/devops/docker.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [lazydocker](../items/devops/lazydocker.md) | DevOps | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [ctop](../items/devops/ctop.md) | DevOps | `linux`, `remote`, `macos`, `server` |
| 4 | [Portainer](../items/devops/portainer.md) | DevOps | `linux`, `remote`, `server` |
| 5 | [Ansible](../items/devops/ansible.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 6 | [GitHub CLI](../items/devops/gh.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 7 | [LazyDB](../items/devops/lazydb.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [Cloudflare CLI](../items/devops/cloudflare-cli.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `devops` kit equips the machine to build and run Docker containers, monitor container metrics in real time from the terminal or web UI, automate servers with Ansible and interact with GitHub from the CLI (`gh`).

It is built for full-stack developers, DevOps engineers and VPS administrators running containerized stacks and automation workflows.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** complete `setupvibe <edition> init` before installing the kit.
- **Permissions and network:** on Linux, installing `docker` adds the official Docker APT repository (with a fingerprint-checked keyring in `/etc/apt/keyrings/`), installs Docker Engine and enables the `docker` service using `sudo`. On `macos`, it installs Docker Desktop via Homebrew. On `server`, commands run as `root`.
- **Edition differences:** `omarchy` includes `docker`, `lazydocker` and `gh`. `server` includes `docker`, `ctop`, `portainer`, `ansible` and `gh` (without `lazydocker`). `linux`, `remote` and `macos` include all six items.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your host.

### 1. Inspect the kit

```bash
setupvibe linux bundle show devops
```

You will see the kit description, the items active on your edition and the current status of each tool.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install devops --dry-run
```

This prints the official Docker repository setup, the optional Portainer deployment (bound to `127.0.0.1:9443` on exposed hosts) and the `mise` steps for `lazydocker`, `ctop`, `ansible` and `gh` without changing the machine.

### 3. Read the plan

Check which steps need `sudo` and what each item does:

- [Docker](../items/devops/docker.md): installs Docker Engine with Buildx and Compose (or Docker Desktop on macOS) and enables the daemon.
- [lazydocker](../items/devops/lazydocker.md): provides an interactive terminal UI for containers, logs, images and volumes.
- [ctop](../items/devops/ctop.md): monitors live container CPU, memory and network usage in the terminal.
- [Portainer](../items/devops/portainer.md): runs the Docker web management UI on port `9443` (bound to `127.0.0.1` by default on exposed hosts).
- [Ansible](../items/devops/ansible.md): installs `ansible-core` for server automation and playbooks.
- [GitHub CLI](../items/devops/gh.md): manages repositories, pull requests, issues and releases through `gh`.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install devops
```

If you do not want the Portainer web UI on a workstation, omit it with `--exclude`:

```bash
setupvibe linux bundle install devops --exclude portainer
```

### 5. Open a new shell (and refresh `docker` group membership)

On Linux, to run `docker` without `sudo`, open a new login session or run `newgrp docker` once your user belongs to the `docker` group.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Docker and DevOps** in the **Packages** view and press `Enter`. Press `space` to uncheck items (such as `portainer`), then press `i` to confirm the plan.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Docker and DevOps** card (`/inventory/kit-devops`), toggle items and click **Install**. After enabling Docker socket access under **Settings**, the **Docker** module (`/docker`) displays containers, images and volumes.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm the Docker daemon, Swarm, Ansible and GitHub CLI authentication:

```bash
docker ps
docker info --format '{{.Swarm.LocalNodeState}}'
ansible --version
gh --version
gh auth status
```

To sign in to GitHub CLI for the first time, run `gh auth login`.

## Remove

Remove items individually, starting with `--dry-run`:

```bash
setupvibe linux remove gh --dry-run
setupvibe linux remove lazydocker ctop ansible gh
```

To remove `docker` (native OS package), pass `--include-native`:

```bash
setupvibe linux remove docker --include-native --dry-run
```

**What remains on the machine:** volumes, images and networks under `/var/lib/docker`, running containers (including the Portainer data volume unless removed in Docker), local playbooks and GitHub CLI credentials in `~/.config/gh`.

## Common problems

- **`permission denied while trying to connect to the Docker daemon socket`:** the current user is not in the `docker` group yet or the session has not reloaded groups. Confirm with `id -nG`, add your user with `sudo usermod -aG docker "$USER"` and start a new login session.
- **The Docker module in the web UI shows as disabled:** Docker socket access in the SetupVibe service starts off by default. Confirm with `setupvibe linux service settings` and enable it with `setupvibe linux service settings --docker on`.
- **Portainer is unreachable on the server's public IP:** SetupVibe binds Portainer to `127.0.0.1:9443` on exposed hosts by default. Confirm port bindings with `docker ps` and connect over an SSH tunnel (`ssh -L 9443:127.0.0.1:9443 user@host`) or Tailscale.
- **`gh` invokes an older copy from `/usr/bin/gh`:** the OS package precedes the `mise` shim in `PATH`. Confirm with `which -a gh` and open a new shell or adjust `PATH` order.

See also [Kits](../concepts/kits.md) and [Web service and MCP](../concepts/web-service-and-mcp.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
