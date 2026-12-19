# Security

<!-- setupvibe:catalog:start -->

**Security**: Baseline server hardening: UFW firewall, fail2ban, unattended upgrades and clock sync.

- **Editions:** `linux`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [UFW firewall](../items/security/ufw.md) | Security | `linux`, `server` |
| 2 | [fail2ban](../items/security/fail2ban.md) | Security | `linux`, `server` |
| 3 | [Automatic security updates](../items/security/unattended-upgrades.md) | Security | `linux`, `server` |
| 4 | [Time zone and time sync](../items/security/time-sync.md) | Security | `linux`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `security` kit applies the essential baseline hardening layer on Linux servers and hosts: a restrictive UFW firewall, SSH brute-force blocking with `fail2ban`, automatic security updates (`unattended-upgrades`) and timezone plus clock synchronization via `systemd-timesyncd`.

It is made for VPS instances, cloud servers and Linux hosts that need safe baseline hardening without locking out SSH access.

## Before you start

- **Supported editions:** `linux` and `server`.
- **SetupVibe prerequisite:** complete `setupvibe server init` (or `setupvibe linux init`) before installing the kit.
- **Permissions and confirmation:** all four items modify OS packages and system services. On `server`, commands run as `root`; on `linux`, they use `sudo` and ask for explicit confirmation on graphical hosts to avoid closing local ports unexpectedly.
- **Edition differences:** on both editions, UFW allows SSH before enabling the firewall. On `server`, UFW also accounts for Docker Swarm ports when applicable.

## Step by step

The commands below use `server`. On a Linux workstation, replace `server` with `linux`.

### 1. Inspect the kit

```bash
setupvibe server bundle show security
```

The output shows the kit purpose, the four items in order and the current status of each service.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe server bundle install security --dry-run
```

This prints the native packages and planned firewall rules before making any network or service changes.

### 3. Read the plan

Pay special attention to UFW rule ordering (SSH must be allowed before enabling the firewall) and check what each item does:

- [UFW firewall](../items/security/ufw.md): installs and enables the firewall allowing SSH (plus Swarm ports on `server`) while blocking unsolicited inbound traffic.
- [fail2ban](../items/security/fail2ban.md): monitors SSH authentication failures and bans repeated offending IPs.
- [Automatic security updates](../items/security/unattended-upgrades.md): enables automatic installation of OS security patches.
- [Time zone and time sync](../items/security/time-sync.md): enables clock and timezone synchronization via `systemd-timesyncd`.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe server bundle install security
```

If the host already uses another firewall or provider-managed updates, skip that item with `--exclude` (for example `--exclude ufw` or `--exclude unattended-upgrades`).

### 5. Verify connectivity before closing your session

On remote servers, keep your current SSH session open and test opening a second SSH connection in another terminal to confirm access still works with UFW active.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Security** in the **Packages** view and press `Enter`. Press `space` to uncheck any item, then press `i` to review the plan and confirm.
- **In the web interface** (`linux` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Security** card (`/inventory/kit-security`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe server check
setupvibe server doctor
```

Confirm the firewall rules, the `fail2ban` jail and clock synchronization:

```bash
sudo ufw status verbose
sudo fail2ban-client status sshd
timedatectl status
```

`ufw status verbose` should show `active` with SSH allowed, and `timedatectl status` should report `System clock synchronized: yes`.

## Remove

Because all four items are native OS packages, remove them individually with `--include-native`. Always preview with `--dry-run` first:

```bash
setupvibe linux remove ufw --include-native --dry-run
setupvibe linux remove fail2ban --include-native --dry-run
```

Without `--include-native`, SetupVibe notes that the package belongs to the native package manager and leaves it untouched.

**What remains on the machine:** custom rules stored under `/etc/ufw/`, local jails in `/etc/fail2ban/jail.local`, historical logs in `/var/log/unattended-upgrades/` and the configured system timezone.

## Common problems

- **A web service or app on port 80/443/7373 became unreachable after enabling UFW:** UFW allows only SSH by default. Check rules with `sudo ufw status numbered` and explicitly allow required ports (for example `sudo ufw allow 443/tcp` or restrict to the `tailscale0` interface).
- **`fail2ban-client status sshd` reports that the jail is not active:** `fail2ban` is stopped or the `systemd` log backend has not seen SSH events yet. Check with `sudo systemctl status fail2ban` and restart with `sudo systemctl restart fail2ban`.
- **`timedatectl status` reports `System clock synchronized: no`:** outbound UDP port `123` (NTP) may be blocked, or the host is a container without clock adjustment privileges. Inspect with `timedatectl timesync-status` and check provider firewall rules.

See also [Kits](../concepts/kits.md) and [Install methods](../concepts/install-methods.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
