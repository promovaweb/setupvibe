# Tailscale

<!-- setupvibe:catalog:start -->

**Tailscale**: Private network. Joins automatically with TAILSCALE_AUTHKEY.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | default | `essencial`, `remoto` |
| `macos` | `stable` | `repository` | default | `essencial`, `remoto` |
| `windows` | `stable` | `repository` | default | `essencial` |
| `omarchy` | `stable` | `repository` | default | `essencial`, `remoto` |
| `linux` | `stable` | `repository` | default | `essencial`, `remoto` |
| `server` | `stable` | `repository` | default | `essencial` |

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

Tailscale creates a private WireGuard mesh network (tailnet) across your workstations, servers and mobile devices without opening router or firewall ports. SetupVibe includes it for secure remote access (`remoto` profile, default on `windows`) and integrates it directly with the `setupvibe <edition> tailscale` commands.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `remote`, `server`):** adds the official `tailscale` APT repository with a fingerprint-verified key at `/etc/apt/keyrings/setupvibe-tailscale.gpg` and installs `tailscale` with sudo (which registers and starts `tailscaled.service`).
- **`linux` on Arch Linux:** installs `tailscale` via `pacman` with sudo and enables `tailscaled.service`.
- **`omarchy`:** installs `tailscale` via `omarchy pkg add`, without sudo.
- **`linux` on Bluefin:** marked as `preinstalled`; enable the daemon with `sudo systemctl enable --now tailscaled`.
- **macOS (`macos`):** installs the `tailscale-app` Homebrew cask without sudo.
- **Windows (`windows`):** installs `Tailscale.Tailscale` via WinGet.
- **Authentication and `tailscale up`:** during `auto`, if `TAILSCALE_AUTHKEY` (or `--tailscale-authkey`) is provided, SetupVibe joins the tailnet automatically via `sudo tailscale up --authkey="$TAILSCALE_AUTHKEY"` (adding `--ssh` and `tailscale set --ssh` when requested). Without an authkey, the package is installed and you authenticate later with `setupvibe <edition> tailscale login` (showing a QR code or login URL) or `sudo tailscale up`.
- **Version, verify and idempotency:** follows the `repository` (`stable`) policy. Verify checks `tailscale version`. If `tailscale status` already succeeds, the `tailscale-up` step is skipped.

```bash
setupvibe linux install tailscale --dry-run
```

## Where the files go

- **Linux binaries:** `/usr/bin/tailscale` and daemon `/usr/sbin/tailscaled`.
- **systemd service:** `tailscaled.service` and socket `/run/tailscale/tailscaled.sock`.
- **Machine state:** `/var/lib/tailscale/tailscaled.state`.
- **macOS:** `/Applications/Tailscale.app`.
- **Windows:** installed by WinGet under `C:\Program Files\Tailscale\`.

## Practical guide

Join your tailnet using SetupVibe's guided login (with QR code) or directly with the client:

```bash
setupvibe remote tailscale login
sudo tailscale up
```

List connected peers and print the machine's private IP:

```bash
tailscale status
tailscale ip -4
```

Publish a local port privately inside your tailnet with automatic HTTPS:

```bash
tailscale serve --bg 3000
tailscale serve status
```

Enable Tailscale SSH on the host:

```bash
sudo tailscale set --ssh
```

Measure connectivity to another tailnet node:

```bash
tailscale ping other-host
```

## Configuration

`tailscaled` stores its state in `/var/lib/tailscale/` and `/etc/default/tailscaled`. In SetupVibe, `auto` accepts `TAILSCALE_AUTHKEY` and Tailscale SSH flags; on `remote`, `linux`, `omarchy` and `server`, the `setupvibe <edition> tailscale` commands manage login, `serve`, `funnel` and web panel publishing.

## Remove

```bash
setupvibe linux remove tailscale --dry-run
```

Because Tailscale is installed via the native package manager (or Homebrew), `remove` requires `--include-native` (Omarchy manages native packages itself; on Windows, remove through WinGet). Before decommissioning a node, disconnect it with `sudo tailscale logout`.

## Common problems

- **`failed to connect to local tailscaled`:** the `tailscaled` service is stopped. Check `systemctl status tailscaled` and run `sudo systemctl enable --now tailscaled`.
- **`sudo` prompts for a password during web-service login:** run `setupvibe remote tailscale login` in an interactive terminal to display the QR code and complete pairing.
- **`tailscale serve` or `funnel` refused:** the feature must be enabled in your tailnet policy in the Tailscale Admin Console. Check current status with `tailscale status`.

## Links

- [Tailscale official website](https://tailscale.com/) and [Knowledge base](https://tailscale.com/kb)
- Kit: [Network](../../kits/network.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Web service and MCP](../../concepts/web-service-and-mcp.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
