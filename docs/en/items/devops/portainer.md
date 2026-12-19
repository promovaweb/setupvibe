# Portainer

<!-- setupvibe:catalog:start -->

**Portainer**: Docker Swarm web UI deployed as a stack on port 9443, restricted to Tailscale on Remote and Server.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.45.3` | `exact` | optional | - |
| `linux` | `2.45.3` | `exact` | optional | - |
| `server` | `2.45.3` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `debian` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `mint` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `zorin` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `arch` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `bluefin` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |
| `wsl` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | no |

- **Dependencies:** [Docker](./docker.md)
- **Verify:** `docker service ls --filter name=portainer_portainer --format '{{.Name}}\|{{.Image}}\|{{.Replicas}}'` (expected output: `portainer_portainer\|portainer/portainer-ce:2.45.3\|1/1`)
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://www.portainer.io/), [Official documentation](https://docs.portainer.io/)

<!-- setupvibe:catalog:end -->

## What it is

Portainer provides a web interface to manage Docker Swarm services, stacks, containers, images, volumes and networks on HTTPS port `9443`. SetupVibe deploys it as a Swarm stack (global `portainer_agent` and `portainer_portainer` on the manager) following the Stacksfy pattern, and on `remote` and `server` restricts port `9443` to the `tailscale0` interface in `DOCKER-USER`.

## How SetupVibe installs it

- **`linux`, `remote` and `server` editions:** uses the `stack` method with `portainer/portainer-ce:2.45.3` and `portainer/agent:2.45.3`, requiring [Docker](./docker.md) first. On `macos`, Portainer is `unsupported`.
- **Ordering after Docker and Swarm:** during `auto` and `install`, SetupVibe installs Docker, adds your user to the `docker` group, merges `/etc/docker/daemon.json`, initializes Swarm (`swarm-init`) and creates the `network_swarm_public` overlay network (`swarm-network`) before running `sudo docker stack deploy --detach=true -c ~/.setupvibe/portainer/stack.yml portainer`.
- **Safe data migration:** ensures the external volume `portainer_data` exists; if a legacy `portainer` container (from the previous SetupVibe 2 compose setup or SetupVibe 1) exists, stops it, copies data from `~/.setupvibe/portainer/data` or `~/.setupvibe/portainer_data` into `portainer_data` when the volume is empty, removes the old container, deletes the old `compose.yml` and leaves the legacy data folder untouched.
- **Port and firewall:** port `9443` is published with `mode: host`. Local `linux` adds no firewall rule. On `remote` and `server`, step `portainer:firewall` installs `/etc/systemd/system/setupvibe-portainer-firewall.service` (after `docker.service`) to drop TCP `9443` outside `tailscale0` in `DOCKER-USER` (`iptables` and `ip6tables`).
- **Version, verify and idempotency:** pinned to `2.45.3` (`exact`). Verify checks `portainer_portainer` with ready replicas (`1/1`) via `docker service ls`. Re-running keeps existing data in `portainer_data`.

```bash
setupvibe linux install portainer --dry-run
```

## Where the files go

- **Managed stack file:** `~/.setupvibe/portainer/stack.yml`.
- **Persistent Portainer data:** external Docker volume `portainer_data` (mounted at `/data` in `portainer_portainer`).
- **Firewall unit (Remote and Server):** `/etc/systemd/system/setupvibe-portainer-firewall.service`.

## Practical guide

Check the stack services and ready replicas:

```bash
docker stack services portainer
```

Read the latest service logs:

```bash
docker service logs --tail 50 portainer_portainer
```

On local `linux`, open `https://localhost:9443`. On `remote` and `server`, connect over Tailscale (`https://<tailscale-ip>:9443`) or open an SSH tunnel from your workstation:

```bash
ssh -L 9443:127.0.0.1:9443 user@server
```

Once connected, open `https://localhost:9443` in your browser to create the admin account.

Restart the service in Swarm:

```bash
docker service update --force portainer_portainer
```

## Configuration

SetupVibe writes `~/.setupvibe/portainer/stack.yml` with a global `agent` service (`portainer/agent:2.45.3`) and a `portainer` service (`portainer/portainer-ce:2.45.3`) pinned to `node.role == manager`, using `-H tcp://tasks.agent:9001 --tlsskipverify`, port `9443` in `mode: host`, external volume `portainer_data` and external network `network_swarm_public`, without Traefik labels.

## Remove

```bash
setupvibe linux remove portainer --dry-run
```

`setupvibe <edition> remove portainer` runs `docker stack rm portainer`, removes the `DOCKER-USER` firewall rule for port `9443` and removes `setupvibe-portainer-firewall.service`, while keeping the `portainer_data` volume.

SetupVibe never deletes `portainer_data` or legacy data folders, even during `self uninstall`.

## Common problems

- **Initial admin setup window timed out:** Portainer requires setting the first admin password shortly after startup. Restart the service with `docker service update --force portainer_portainer` and open the UI right away.
- **`permission denied` when running `docker service ls`:** your current shell does not have the `docker` group loaded yet. Log out and back in (or run `newgrp docker`).
- **Port 9443 is unreachable on the public IP:** expected on `remote` and `server`, where `DOCKER-USER` accepts only `tailscale0`. Connect over Tailscale or through an SSH tunnel.
- **Browser TLS warning:** Portainer serves HTTPS with a self-signed certificate on port `9443`. Accept the local exception or place it behind a TLS reverse proxy.

## Links

- [Portainer official website](https://www.portainer.io/) and [Official documentation](https://docs.portainer.io/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
