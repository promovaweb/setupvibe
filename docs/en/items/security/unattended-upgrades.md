# Automatic security updates

<!-- setupvibe:catalog:start -->

**Automatic security updates**: Installs security updates automatically.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `unattended-upgrades` | - | yes |
| `debian` | `native` | `unattended-upgrades` | - | yes |
| `mint` | `native` | `unattended-upgrades` | - | yes |
| `zorin` | `native` | `unattended-upgrades` | - | yes |
| `arch` | `unsupported` | Arch updates the whole system with pacman -Syu; unattended-upgrades is a Debian and Ubuntu tool. | - | - |
| `bluefin` | `unsupported` | The image updates itself and swaps atomically on reboot; unattended-upgrades is a Debian and Ubuntu tool. | - | - |

- **Dependencies:** None.
- **Verify:** `systemctl is-enabled unattended-upgrades`
- **Kits:** [Security](../../kits/security.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe), [Official documentation](https://wiki.debian.org/UnattendedUpgrades)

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
