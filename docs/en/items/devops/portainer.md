# Portainer

<!-- setupvibe:catalog:start -->

**Portainer**: Docker web UI on port 9443, bound to 127.0.0.1 on exposed machines.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.45.3` | `exact` | optional | - |
| `macos` | `2.45.3` | `exact` | optional | - |
| `linux` | `2.45.3` | `exact` | optional | - |
| `server` | `2.45.3` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `debian` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `mint` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `zorin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `arch` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `bluefin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `macos` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `wsl` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |

- **Dependencies:** [Docker](./docker.md)
- **Verify:** (`remote`, `macos`, `linux`) `docker inspect --format '{{.Config.Image}}\|{{index .Config.Labels "com.docker.compose.project"}}' portainer` (expected output: `portainer/portainer-ce:2.45.3\|portainer`); (`server`) `docker inspect portainer`
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://www.portainer.io/), [Official documentation](https://docs.portainer.io/)

<!-- setupvibe:catalog:end -->

## What it is

Portainer provides a web interface to manage Docker containers, images, volumes, networks and stacks on HTTPS port `9443`. SetupVibe runs it as a Docker Compose container and binds it to `127.0.0.1` on exposed machines.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server` editions:** uses the `compose` method with image `portainer/portainer-ce:2.45.3` and requires [Docker](./docker.md) first.
- **Ordering after Docker:** during `auto`, SetupVibe installs Docker, adds your user to the `docker` group, enables the service and configures `/etc/docker/daemon.json` before starting Portainer. Because `docker` group membership only takes effect after a new login, SetupVibe runs Portainer's `docker compose up -d` with sudo so the first session does not fail.
- **Safe data migration:** writes `~/.setupvibe/portainer/compose.yml`, creates `~/.setupvibe/portainer/data/`, and if a legacy SetupVibe 1 `~/.setupvibe/portainer_data` directory exists while the new folder is empty, copies your existing data before replacing the `portainer` container.
- **Network binding:** binds `9443:9443` on `local` machines and `127.0.0.1:9443:9443` on remote or server variants (`remote-headless` and `remote-exposed`), requiring an SSH tunnel or Tailscale.
- **Version, verify and idempotency:** pinned to `2.45.3` (`exact`). Verify runs `docker inspect` on `portainer` (checking image `portainer/portainer-ce:2.45.3` and label `com.docker.compose.project=portainer` on `linux`, `remote` and `macos`; `docker inspect portainer` on `server`). Re-running keeps existing data in `~/.setupvibe/portainer/data/`.

```bash
setupvibe linux install portainer --dry-run
```

## Where the files go

- **Managed Compose file:** `~/.setupvibe/portainer/compose.yml`.
- **Persistent Portainer data:** `~/.setupvibe/portainer/data/` (mounted at `/data` inside the container).
- **Mounted socket:** `/var/run/docker.sock` (host Docker daemon access).

## Practical guide

Check the running container and image:

```bash
docker ps --filter name=portainer
```

Read the latest container logs:

```bash
docker logs --tail 50 portainer
```

Open an SSH tunnel from your workstation to reach a loopback-bound Portainer on a remote host:

```bash
ssh -L 9443:127.0.0.1:9443 user@server
```

Once connected, open `https://localhost:9443` in your browser to create the admin account.

Restart the stack from the managed Compose file:

```bash
docker compose -f ~/.setupvibe/portainer/compose.yml restart
```

## Configuration

SetupVibe writes `~/.setupvibe/portainer/compose.yml` with `restart: always`, `security_opt: no-new-privileges:true`, and mounts for `/etc/localtime:ro`, `/var/run/docker.sock` and `./data:/data`. Binding to `9443:9443` or `127.0.0.1:9443:9443` is chosen automatically from the detected machine variant.

## Remove

```bash
setupvibe linux remove portainer --dry-run
```

Because Portainer uses the `compose` method, `setupvibe <edition> remove portainer` instructs you to stop it via Docker Compose. To stop and remove the container while keeping your data:

```bash
docker compose -f ~/.setupvibe/portainer/compose.yml down
```

SetupVibe never deletes `~/.setupvibe/portainer/data/`, even during `self uninstall`.

## Common problems

- **Initial admin setup window timed out:** Portainer requires setting the first admin password shortly after startup. Restart it with `docker restart portainer` and open `https://localhost:9443` right away.
- **`permission denied` when running `docker ps` or `docker inspect portainer`:** your current shell does not have the `docker` group loaded yet. Log out and back in (or run `newgrp docker`).
- **Port 9443 is unreachable on the public IP:** expected on exposed machines where SetupVibe binds `127.0.0.1:9443`. Confirm with `docker port portainer` and connect through an SSH tunnel or Tailscale.
- **Browser TLS warning:** Portainer serves HTTPS with a self-signed certificate on port `9443`. Accept the local exception or place it behind a TLS reverse proxy.

## Links

- [Portainer official website](https://www.portainer.io/) and [Official documentation](https://docs.portainer.io/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
