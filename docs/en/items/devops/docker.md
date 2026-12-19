# Docker

<!-- setupvibe:catalog:start -->

**Docker**: Docker Engine with Buildx and Compose; Docker Desktop on macOS.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | optional | - |
| `macos` | `stable` | `repository` | optional | - |
| `omarchy` | `system` | `system` | optional | - |
| `linux` | `stable` | `repository` | optional | - |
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
