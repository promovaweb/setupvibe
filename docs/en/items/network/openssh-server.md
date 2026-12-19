# OpenSSH server

<!-- setupvibe:catalog:start -->

**OpenSSH server**: SSH server, never with password authentication turned on by SetupVibe.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | `remoto` |
| `omarchy` | `distro` | `distro` | optional | `remoto` |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `debian` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `mint` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `zorin` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `arch` | `native` | `openssh` · systemd: `sshd.service` | - | yes |
| `omarchy` | `native` | `openssh` | - | no |
| `bluefin` | `preinstalled` | Fedora atomic images ship OpenSSH; enable the server with sudo systemctl enable --now sshd. | - | - |

- **Dependencies:** None.
- **Verify:** `command -v sshd >/dev/null && { systemctl is-active --quiet ssh \|\| systemctl is-active --quiet sshd; }`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://www.openssh.com/), [Official documentation](https://www.openssh.com/manual.html)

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
