# fail2ban

<!-- setupvibe:catalog:start -->

**fail2ban**: Bans repeated failed SSH logins.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `fail2ban` | - | yes |
| `debian` | `native` | `fail2ban` | - | yes |
| `mint` | `native` | `fail2ban` | - | yes |
| `zorin` | `native` | `fail2ban` | - | yes |
| `arch` | `native` | `fail2ban` | - | yes |
| `bluefin` | `unsupported` | fail2ban would need rpm-ostree layering; SetupVibe never layers packages on Universal Blue images. | - | - |

- **Dependencies:** None.
- **Verify:** `fail2ban-client ping`
- **Kits:** [Security](../../kits/security.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe), [Official documentation](https://github.com/fail2ban/fail2ban)

<!-- setupvibe:catalog:end -->

## What it is

`fail2ban` watches authentication logs (such as `sshd`) and temporarily bans IP addresses that trigger repeated login failures. In SetupVibe, it is part of the security module for `server` and `linux`.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `server`):** installed by the shared security module (`shared/security/plan.ts`) via `apt-get` with sudo. SetupVibe then writes `/etc/fail2ban/jail.d/setupvibe.local` enabling the `sshd` jail with `maxretry = 5` and `bantime = 1h`, enables `fail2ban` via `systemctl enable --now fail2ban`, and restarts the service.
- **Arch Linux:** installs `fail2ban` via `pacman` with sudo; automatic security module configuration targets the Debian/Ubuntu family.
- **Bluefin, WSL, macOS and Windows:** marked as `unsupported`.
- **Version, verify and idempotency:** follows the `distro` policy. Verify runs `fail2ban-client ping`. Re-running updates `setupvibe.local` without touching `jail.conf`.

```bash
setupvibe server security apply --dry-run
```

## Where the files go

- **Binaries:** `/usr/bin/fail2ban-client` and `/usr/bin/fail2ban-server`.
- **SetupVibe-managed jail:** `/etc/fail2ban/jail.d/setupvibe.local`.
- **Logs and state:** `/var/log/fail2ban.log` and `/var/lib/fail2ban/`.

## Practical guide

Confirm the daemon responds and list active jails:

```bash
sudo fail2ban-client ping
sudo fail2ban-client status
```

Inspect banned IPs and recent failures in the `sshd` jail:

```bash
sudo fail2ban-client status sshd
```

Check the configured ban duration:

```bash
sudo fail2ban-client get sshd bantime
```

Unban a specific IP address if you locked yourself out:

```bash
sudo fail2ban-client set sshd unbanip 203.0.113.10
```

## Configuration

SetupVibe's security module writes `/etc/fail2ban/jail.d/setupvibe.local`:

```text
# Managed by SetupVibe
[sshd]
enabled = true
maxretry = 5
bantime = 1h
```

Add custom jails or overrides in a separate `.local` file under `/etc/fail2ban/jail.d/` so SetupVibe does not overwrite them.

## Remove

```bash
setupvibe server remove fail2ban --dry-run
```

Because it is a native package, `remove` requires `--include-native`. Remove `/etc/fail2ban/jail.d/setupvibe.local` manually if you no longer need it.

## Common problems

- **`Failed to access socket path: /var/run/fail2ban/fail2ban.sock`:** the service is stopped or the command was run without `sudo`. Check `systemctl status fail2ban` and run `sudo fail2ban-client ping`.
- **`sshd` jail fails to start on Debian 12+ without `rsyslog`:** recent Debian releases log to `systemd-journald`; ensure `backend = systemd` is set if `/var/log/auth.log` does not exist.

## Links

- [fail2ban official repository](https://github.com/fail2ban/fail2ban)
- Kit: [Security](../../kits/security.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Server](../../../../server/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md)

Back to [Security](README.md) or the [main documentation](../../README.md).
