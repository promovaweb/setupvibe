# Time zone and time sync

<!-- setupvibe:catalog:start -->

**Time zone and time sync**: Sets the time zone and enables systemd-timesyncd.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `system` | `system` | optional | `remoto` |
| `server` | `system` | `system` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `timesyncd` | - | - |
| `debian` | `config` | `timesyncd` | - | - |
| `mint` | `config` | `timesyncd` | - | - |
| `zorin` | `config` | `timesyncd` | - | - |
| `arch` | `config` | `timesyncd` | - | - |
| `bluefin` | `config` | `timesyncd` | - | - |

- **Dependencies:** None.
- **Verify:** `timedatectl show --property=NTPSynchronized`
- **Kits:** [Security](../../kits/security.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe), [Official documentation](https://www.freedesktop.org/software/systemd/man/latest/systemd-timesyncd.service.html)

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
