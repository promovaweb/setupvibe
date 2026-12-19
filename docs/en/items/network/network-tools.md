# Network and monitoring tools

<!-- setupvibe:catalog:start -->

**Network and monitoring tools**: htop, btop, glances, nmap, mtr, tcpdump, iftop, nload, iotop, sysstat and DNS tools.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | - |
| `macos` | `distro` | `distro` | optional | - |
| `omarchy` | `distro` | `distro` | optional | - |
| `linux` | `distro` | `distro` | optional | - |
| `server` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | yes |
| `debian` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | yes |
| `mint` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | yes |
| `zorin` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | yes |
| `arch` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `bind`, `whois`, `iputils`, `speedtest-cli` | - | yes |
| `omarchy` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `bind`, `whois`, `iputils` | - | no |
| `bluefin` | `brew` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois`, `speedtest-cli` | - | no |
| `macos` | `brew` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois`, `speedtest-cli` | - | no |
| `wsl` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | yes |

- **Dependencies:** None.
- **Verify:** `nmap --version`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe)

<!-- setupvibe:catalog:end -->

## What it is

`network-tools` is a SetupVibe meta-item that installs classic system monitoring and network diagnostic utilities (`htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `whois` and DNS tools). It prepares a complete troubleshooting toolbox in a single selection.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint, Zorin and WSL (`linux`, `remote`, `server`):** installs `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping` and `speedtest-cli` via `apt-get install -y` with sudo.
- **Arch Linux (`linux`, `remote`, `server`):** installs the Arch equivalents via `pacman -S --needed --noconfirm` with sudo (`mtr`, `bind`, `iputils`).
- **Omarchy (`omarchy`):** installs the equivalent set via `omarchy pkg add` (excluding `speedtest-cli`), without sudo.
- **macOS and Bluefin (`macos`, `linux`):** installs `htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois` and `speedtest-cli` via Homebrew, without sudo.
- **Version, verify and idempotency:** follows the `distro` policy. Verify checks `nmap --version`. Re-running skips the item once verify passes.

```bash
setupvibe linux install network-tools --dry-run
```

## Where the files go

- **Linux (APT/pacman/Omarchy):** binaries under `/usr/bin/` and `/usr/sbin/` (such as `/usr/bin/htop`, `/usr/bin/nmap`, `/usr/sbin/iftop`).
- **macOS and Bluefin (Homebrew):** Homebrew prefix (`/opt/homebrew/bin/`, `/usr/local/bin/` or `/home/linuxbrew/.linuxbrew/bin/`).
- **Optional user configs:** `~/.config/htop/` and `~/.config/btop/`.

## Practical guide

Verify the installation and monitor CPU, memory and processes:

```bash
nmap --version
htop
```

Inspect CPU, disk, memory and network in one screen with `glances`:

```bash
glances
```

Measure hop-by-hop latency and packet loss with `mtr`:

```bash
mtr -rw example.com
```

Query DNS records with `dig` (`dnsutils` / `bind`):

```bash
dig +short example.com A
```

Watch live bandwidth per connection (requires sudo):

```bash
sudo iftop
```

## Configuration

SetupVibe does not write configuration files for any utility in this bundle. Preferences saved inside `htop` or `btop` stay under `~/.config/`.

## Remove

```bash
setupvibe linux remove network-tools --dry-run
```

Because these are native or Homebrew packages, `remove` requires `--include-native` (on Omarchy, SetupVibe does not remove native packages). Passing `--include-native` uninstalls the listed packages while keeping `~/.config/htop/` and `~/.config/btop/`.

## Common problems

- **`tcpdump`, `iftop` or `iotop` fail with permission errors:** direct packet capture and kernel I/O monitoring require elevated privileges. Run them with `sudo`.
- **`dig` not listed in the Homebrew install:** macOS already ships `dig` at `/usr/bin/dig`.
- **`sar` shows no historical data:** the `sysstat` collector service may be disabled on the distro. Check `systemctl status sysstat`.

## Links

- [SetupVibe repository](https://github.com/promovaweb/setupvibe)
- Kit: [Network](../../kits/network.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Kits](../../concepts/kits.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
