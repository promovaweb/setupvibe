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

<!-- escrever -->

## How SetupVibe installs it

<!-- escrever -->

## Where the files go

<!-- escrever -->

## Practical guide

<!-- escrever -->

## Configuration

<!-- escrever -->

## Remove

<!-- escrever -->

## Common problems

<!-- escrever -->

## Links

<!-- escrever -->
