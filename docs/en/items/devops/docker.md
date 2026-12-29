# Docker

<!-- setupvibe:catalog:start -->

**Docker**: Docker Engine with Buildx and Compose; Docker Desktop on macOS.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | default | `essencial`, `remoto` |
| `macos` | `stable` | `repository` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `stable` | `repository` | default | `essencial`, `remoto` |
| `server` | `stable` | `repository` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | yes |
| `debian` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | yes |
| `mint` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | yes |
| `zorin` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | yes |
| `arch` | `native` | `docker`, `docker-compose`, `docker-buildx` · systemd: `docker.service` | - | yes |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `preinstalled` | Docker ships on the developer images (Bluefin DX, Aurora DX, Bazzite DX); on the others, run ujust devmode and reboot. | - | - |
| `macos` | `brew` | cask `docker-desktop` | - | no |
| `wsl` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | yes |

- **Dependencies:** None.
- **Verify:** `docker --version && { [ "$(uname -s)" = Darwin ] \|\| systemctl is-active --quiet docker; }`
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://www.docker.com/), [Official documentation](https://docs.docker.com/)

<!-- setupvibe:catalog:end -->

## What it is

Docker packages applications and their dependencies into isolated containers. On Linux it runs Docker Engine with the Buildx and Compose plugins; on macOS it installs Docker Desktop. SetupVibe includes it in the `essencial` profile on every edition that supports Docker (`linux`, `remote`, `macos`, `omarchy`, `server` and WSL via `remote`), always initializing Docker Swarm and the `network_swarm_public` network for development and [Portainer](./portainer.md). On Windows, Docker runs inside WSL and the item is skipped without error.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint, Zorin and WSL (`linux`, `remote`, `server`):** adds the official `docker` APT repository with a fingerprint-verified key at `/etc/apt/keyrings/setupvibe-docker.gpg`, optionally removes conflicting distro packages (`docker.io`, `podman-docker`, `containerd`, `runc` and related packages), and installs `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin` and `docker-compose-plugin` with sudo.
- **Arch Linux (`linux`, `remote`, `server`):** installs `docker`, `docker-compose` and `docker-buildx` through `pacman` with sudo and enables `docker.service`.
- **Omarchy and Bluefin:** marked as `preinstalled`. Omarchy ships Docker ready to use; Universal Blue developer images include it (on non-DX images, run `ujust devmode` and reboot).
- **macOS (`macos`):** installs the `docker-desktop` Homebrew cask without sudo.
- **Extra steps and Swarm across all Docker editions:** on native Linux installs, SetupVibe adds your user to the `docker` group (`sudo usermod --append --groups docker <user>`), enables `docker.service` via `systemctl enable --now docker` and merges daemon settings into `/etc/docker/daemon.json`. Across every edition with Docker (`linux`, `remote`, `macos`, `omarchy`, `server` and WSL via `remote`), `auto` initializes Docker Swarm (`swarm-init`, using the default-route IP when `--advertise-addr` is omitted and skipping when already `active` or when `--join` is passed on Server) and creates the `network_swarm_public` overlay network (`swarm-network`). On Omarchy, the step ensures `docker.service` is active before `swarm-init`. On macOS, the step waits for Docker Desktop to respond (without `sudo`) and runs `docker swarm init` without `--advertise-addr`, because Docker Desktop runs the engine in a VM and the Mac IP does not belong to it. [Portainer](./portainer.md) runs only after Swarm and `network_swarm_public` are ready.
- **Version, verify and idempotency:** follows the `repository` (`stable`) policy, or `system` on Omarchy. Verify checks `docker --version` and, outside macOS, `systemctl is-active --quiet docker`. Re-running reuses existing APT sources, merges `daemon.json` without overwriting your keys, and skips installation when verify already passes (use `--force` to reinstall).

```bash
setupvibe linux install docker --dry-run
```

## Where the files go

- **Linux binaries:** `/usr/bin/docker`, `/usr/bin/dockerd` and CLI plugins in `/usr/libexec/docker/cli-plugins/`.
- **Socket and daemon:** `/var/run/docker.sock` and daemon settings in `/etc/docker/daemon.json`.
- **Linux data and images:** `/var/lib/docker/`.
- **User configuration:** `~/.docker/config.json`.
- **macOS:** `/Applications/Docker.app`, managed by Homebrew cask.

## Practical guide

Check the installed version and daemon state:

```bash
docker --version && systemctl is-active docker
```

Run a minimal container test:

```bash
docker run --rm hello-world
```

List active containers and check resource usage:

```bash
docker ps
docker stats --no-stream
```

Check Swarm state and deploy a declarative stack from `stack.yml`:

```bash
docker info --format '{{.Swarm.LocalNodeState}}'
docker stack deploy -c stack.yml my-stack
docker stack services my-stack
```

Inspect the daemon and disk usage across images, volumes and cache:

```bash
docker info
docker system df
```

Clean up stopped containers, unused networks and build cache:

```bash
docker system prune
```

## Configuration

On native Linux installs, SetupVibe merges log rotation (`log-driver: "json-file"`, `max-size: "10m"`, `max-file: "3"`) into `/etc/docker/daemon.json` without replacing the file. SetupVibe omits `"live-restore": true` because Docker Swarm rejects `live-restore`. On remote exposed variants of `linux`, it sets `"ip": "127.0.0.1"` when unset so containers do not bind to every interface by default.

The `setupvibe <edition> docker ...` commands (on `remote`, `server`, `linux` and `omarchy`) connect to `/var/run/docker.sock` (or `DOCKER_HOST` when it uses `unix://`). When the web service has an account, its `docker.enabled` switch governs access.

## Swarm logs and service actions with SetupVibe

On `remote`, `server`, `linux` and `omarchy`, you can follow logs and operate Swarm services without calling the `docker` CLI directly:

- **Live logs:** `setupvibe <edition> docker logs <container|service> <ref>` supports `--follow`, `--tail` (up to 5000 lines), `--since` and `--timestamps`. On the web, open `/docker/logs/:kind/:ref` from the **Logs** action; in the TUI, press `l` (`p` pauses, `/` filters, `Esc` goes back).
- **Swarm service actions:** `docker service scale <ref> <replicas>`, `docker service restart <ref>` and `docker service remove <ref>` support `--dry-run`, `--service-version` (on scale and restart) and `--yes` (on remove). Global services cannot be scaled and services belonging to a stack are not removed alone. In the TUI, use `s`, `r` and `x` on the Services tab; on the web, use **Scale**, **Restart** and **Remove**.
- **Swarm stacks:** `docker stacks` and `docker stack show|candidates|adopt|release|graph|save|deploy|remove` manage stacks from their source file registered in `managed_stacks` in `service.db` (no YAML reconstruction from running services). `docker stack candidates` scans `docker.stackSearchPaths` and ranks candidates by similarity to running services; `docker stack adopt` binds the source file, `docker stack release` unbinds without touching the file or Swarm and `docker stack graph` builds the visual map with file-vs-Swarm differences. Saving and deploying validate in the source directory with `docker stack config` (up to 512 KiB, Docker CLI 25+), write in place with a `--base-sha256` lock and keep up to 10 previous versions in `~/.setupvibe/stacks/<name>/versions/` (`0700`/`0600`). Unmanaged stacks stay read-only, and removing an adopted stack never deletes its source file. On the web, use the **Stacks** collection (`/docker/stacks/fontes`, `/docker/stacks/:name`, `/docker/stacks/:name/mapa`, `/docker/stacks/new`, `/docker/stacks/:name/edit`); in the TUI, use `f`, `Enter`, `m`, `l`, `n`, `e`, `d` and `x`.
- **Swarm nodes, secrets and configs:** `docker nodes`, `docker node`, `docker swarm join|rotate`, `docker secret` and `docker config` show and look after the cluster, with the join token only in the terminal (`--reveal`) and the value of secrets never returned. The guide is in [Docker Swarm](../../concepts/docker-swarm.md).
- **Log history:** `docker logs history` keeps the logs of a container or service on this machine, 1 to 90 days, with the `service.docker_logs_max_mb` cap.
- **MCP:** all 31 Docker tools (`docker_info`, reads, `docker_logs` capped at 1000 lines, the 10 container/service/image/volume/network actions, the 9 stack tools `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy` and `docker_stack_remove`, the 2 Swarm tools `docker_swarm` and `docker_swarm_action` and the 3 history tools `docker_log_history_sources`, `docker_log_history_read` and `docker_log_history_enable`) work over stdio and over HTTP when Docker access is enabled.

## Remove

```bash
setupvibe linux remove docker --dry-run
```

Because Docker is installed through the system package manager, `remove` refuses without `--include-native` (on Omarchy, the OS owns native packages and SetupVibe does not remove them). Passing `--include-native` uninstalls the packages via APT, `pacman` or Homebrew while keeping `/var/lib/docker/` and `/etc/docker/daemon.json`. If `portainer`, `ctop` or `lazydocker` are selected, removal requires `--force`.

## Common problems

- **`permission denied while trying to connect to the Docker daemon socket`:** your user was added to the `docker` group, but the current session has not picked it up yet. Check with `id -nG`, then log out and back in (or run `newgrp docker` in the current terminal).
- **`Cannot connect to the Docker daemon`:** the service is stopped on Linux or Docker Desktop has not been launched on macOS. Check `systemctl status docker` and run `sudo systemctl enable --now docker` (or open Docker Desktop once on macOS).
- **Container publishing ports on `0.0.0.0` on a remote host:** `setupvibe <edition> doctor` reports `docker-exposed`. Bind to loopback with `-p 127.0.0.1:PORT:PORT` and reach it over SSH or Tailscale.
- **Conflicting APT sources (`Signed-By`):** `setupvibe <edition> doctor` reports `apt-conflicts`. Fix it with `setupvibe <edition> doctor --fix`.

## Links

- [Docker official website](https://www.docker.com/) and [Official documentation](https://docs.docker.com/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Kits](../../concepts/kits.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
