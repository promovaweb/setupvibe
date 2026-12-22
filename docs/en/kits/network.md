# Network

<!-- setupvibe:catalog:start -->

**Network**: Remote access and network diagnostics: Tailscale, OpenSSH, mosh, gping and trippy.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Tailscale](../items/network/tailscale.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [OpenSSH server](../items/network/openssh-server.md) | Network and monitoring | `linux`, `remote`, `omarchy`, `server` |
| 3 | [mosh](../items/network/mosh.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Network and monitoring tools](../items/network/network-tools.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [gping](../items/network/gping.md) | Network and monitoring | `linux`, `remote`, `macos` |
| 6 | [bandwhich](../items/network/bandwhich.md) | Network and monitoring | `linux`, `remote`, `macos` |
| 7 | [trippy](../items/network/trippy.md) | Network and monitoring | `linux`, `remote`, `macos` |
| 8 | [rustscan](../items/network/rustscan.md) | Network and monitoring | `linux`, `remote`, `macos` |
| 9 | [diskwatch](../items/network/diskwatch.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 10 | [syswatch](../items/network/syswatch.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 11 | [swaptop](../items/network/swaptop.md) | Network and monitoring | `linux`, `remote`, `omarchy`, `server` |
| 12 | [socat](../items/network/socat.md) | Network and monitoring | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `network` kit provides reliable remote access over a private mesh network (Tailscale), SSH and `mosh`, paired with a complete toolkit for inspecting traffic, latency, routes, DNS and open ports (`network-tools`, `gping`, `bandwhich`, `trippy` and `rustscan`).

It is suited for anyone administering remote servers, joining machines to a private tailnet or troubleshooting network, DNS and bandwidth issues.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** complete `setupvibe <edition> init` before installing the kit.
- **Permissions and network:** on Linux, `tailscale`, `openssh-server`, `mosh` and `network-tools` install native packages and enable services using `sudo` (on `server`, as `root`). Exporting `TAILSCALE_AUTHKEY` before installing allows unattended tailnet join; otherwise you can sign in afterward.
- **Edition differences:** `linux` and `remote` include all eight items. `macos` omits `openssh-server`. `omarchy` includes `tailscale`, `openssh-server`, `mosh` and `network-tools`. `server` includes `tailscale`, `openssh-server` and `network-tools`.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your host.

### 1. Inspect the kit

```bash
setupvibe linux bundle show network
```

You will see the kit description, the items available in the active edition and the status of each tool.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install network --dry-run
```

This prints the native package steps (including the official Tailscale repository), the `mise` steps (`gping`, `bandwhich`, `trippy`, `rustscan`) and service units without changing the machine.

### 3. Read the plan

Check which steps need `sudo` and what each item does:

- **Remote access:** [Tailscale](../items/network/tailscale.md) connects the machine to your private tailnet and powers the Tailscale module in the TUI and web UI; [OpenSSH server](../items/network/openssh-server.md) enables SSH access without turning on password authentication; [mosh](../items/network/mosh.md) keeps remote sessions resilient across network drops.
- **Diagnostics and monitoring:** [Network and monitoring tools](../items/network/network-tools.md) installs the core suite (`htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat` and DNS utilities); [gping](../items/network/gping.md) graphs ping latency in the terminal; [bandwhich](../items/network/bandwhich.md) shows bandwidth usage per process; [trippy](../items/network/trippy.md) (`trip`) combines interactive traceroute and ping; [rustscan](../items/network/rustscan.md) runs fast port scans.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install network
```

If you do not need port scanning on the machine, omit `rustscan`:

```bash
setupvibe linux bundle install network --exclude rustscan
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Network** in the **Packages** view and press `Enter`. Press `space` to uncheck items, then press `i` to confirm. Once installed, the **Tailscale** module (`5`) shows this machine, peers and network diagnostics.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Network** card (`/inventory/kit-network`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm Tailscale, SSH and run a quick latency and route check:

```bash
tailscale status
gping --version
trip --version
gping 1.1.1.1
```

If the host has not joined your tailnet yet, connect with `sudo tailscale up` (or use the Tailscale module in the TUI or web UI).

## Remove

Remove items individually, starting with `--dry-run`:

```bash
setupvibe linux remove gping --dry-run
setupvibe linux remove gping bandwhich trippy rustscan
```

For items installed by the native package manager (`tailscale`, `openssh-server`, `mosh`, `network-tools`), pass `--include-native` (avoid removing `openssh-server` or `tailscale` during a remote session if it is your only access path):

```bash
setupvibe linux remove mosh --include-native --dry-run
```

**What remains on the machine:** SSH keys in `~/.ssh`, daemon settings in `/etc/ssh/sshd_config`, the node entry in your Tailscale admin console (remove it there or run `sudo tailscale logout` first) and any saved captures or logs.

## Common problems

- **`bandwhich` or `trip` fails with permission denied opening raw sockets:** packet inspection tools need elevated privileges or the `cap_net_raw` capability. Confirm by running `sudo bandwhich` or `sudo trip 1.1.1.1`.
- **`tailscale status` reports `Tailscale is stopped` or `Logged out`:** the client is installed, but the host is not authenticated on a tailnet yet. Confirm with `systemctl status tailscaled` and connect with `sudo tailscale up`.
- **`mosh` hangs after SSH authentication:** `mosh` uses UDP ports `60000:61000` after the initial SSH handshake. Check firewall rules with `sudo ufw status` and allow that UDP range if using `mosh` outside a tailnet.

See also [Kits](../concepts/kits.md) and [Install methods](../concepts/install-methods.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
