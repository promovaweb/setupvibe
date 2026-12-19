# User lingering

<!-- setupvibe:catalog:start -->

**User lingering**: Keeps user services, tmux, Herdr and agents running after logout.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `system` | `system` | optional | `remoto` |
| `linux` | `system` | `system` | optional | `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `loginctl enable-linger` | - | - |
| `debian` | `config` | `loginctl enable-linger` | - | - |
| `mint` | `config` | `loginctl enable-linger` | - | - |
| `zorin` | `config` | `loginctl enable-linger` | - | - |
| `arch` | `config` | `loginctl enable-linger` | - | - |
| `bluefin` | `config` | `loginctl enable-linger` | - | - |

- **Dependencies:** None.
- **Verify:** `loginctl show-user $USER --property=Linger`
- **Kits:** None.
- **Official links:** [Official website](https://www.freedesktop.org/software/systemd/man/loginctl.html)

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
