# Tailscale

<!-- setupvibe:catalog:start -->

**Tailscale**: Private network. Joins automatically with TAILSCALE_AUTHKEY.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | optional | `remoto` |
| `macos` | `stable` | `repository` | optional | `remoto` |
| `windows` | `stable` | `repository` | default | `essencial` |
| `omarchy` | `stable` | `repository` | optional | `remoto` |
| `linux` | `stable` | `repository` | optional | `remoto` |
| `server` | `stable` | `repository` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `tailscale` · repo `tailscale` | - | yes |
| `debian` | `native` | `tailscale` · repo `tailscale` | - | yes |
| `mint` | `native` | `tailscale` · repo `tailscale` | - | yes |
| `zorin` | `native` | `tailscale` · repo `tailscale` | - | yes |
| `arch` | `native` | `tailscale` · systemd: `tailscaled.service` | - | yes |
| `omarchy` | `native` | `tailscale` | - | no |
| `bluefin` | `preinstalled` | Universal Blue images ship Tailscale; enable it with sudo systemctl enable --now tailscaled. | - | - |
| `macos` | `brew` | cask `tailscale-app` | - | no |
| `windows` | `winget` | `Tailscale.Tailscale` | - | no |

- **Dependencies:** None.
- **Verify:** `tailscale version`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://tailscale.com/), [Official documentation](https://tailscale.com/kb)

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
