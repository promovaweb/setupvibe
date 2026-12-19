# UFW firewall

<!-- setupvibe:catalog:start -->

**UFW firewall**: Firewall that allows only SSH (and Swarm ports on the server).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ufw` | - | yes |
| `debian` | `native` | `ufw` | - | yes |
| `mint` | `native` | `ufw` | - | yes |
| `zorin` | `native` | `ufw` | - | yes |
| `arch` | `native` | `ufw` | - | yes |
| `bluefin` | `unsupported` | Fedora uses firewalld, which is active on the image; ufw would need rpm-ostree layering. | - | - |

- **Dependencies:** None.
- **Verify:** `ufw status`
- **Kits:** [Security](../../kits/security.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe), [Official documentation](https://help.ubuntu.com/community/UFW)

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
