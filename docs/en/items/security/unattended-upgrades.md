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

`unattended-upgrades` downloads and applies APT security updates automatically in the background so Debian, Ubuntu, Mint and Zorin hosts stay patched without manual intervention. It is part of the security module for `server` and `linux`.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `server`):** installed by the shared security module (`shared/security/plan.ts`) via `apt-get` with sudo. SetupVibe writes `/etc/apt/apt.conf.d/20auto-upgrades` enabling daily package index updates and automatic upgrades, then enables `unattended-upgrades` via `systemctl enable --now unattended-upgrades`.
- **Arch, Bluefin, WSL, macOS and Windows:** marked as `unsupported` (APT-based distributions only).
- **Version, verify and idempotency:** follows the `distro` policy. Verify checks `systemctl is-enabled unattended-upgrades`. Re-running idempotently rewrites `20auto-upgrades`.

```bash
setupvibe server security apply --dry-run
```

## Where the files go

- **Periodic schedule written by SetupVibe:** `/etc/apt/apt.conf.d/20auto-upgrades`.
- **Origins and reboot policy:** `/etc/apt/apt.conf.d/50unattended-upgrades`.
- **Run logs:** `/var/log/unattended-upgrades/unattended-upgrades.log`.

## Practical guide

Verify the service is enabled and inspect the periodic config:

```bash
systemctl is-enabled unattended-upgrades
cat /etc/apt/apt.conf.d/20auto-upgrades
```

Simulate a run with verbose output to see what would be upgraded:

```bash
sudo unattended-upgrade --dry-run -d
```

Inspect the latest applied updates in the log:

```bash
sudo tail -n 20 /var/log/unattended-upgrades/unattended-upgrades.log
```

## Configuration

SetupVibe's security module writes `/etc/apt/apt.conf.d/20auto-upgrades`:

```text
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
```

Allowed package origins remain in the distro default `/etc/apt/apt.conf.d/50unattended-upgrades`.

## Remove

```bash
setupvibe server remove unattended-upgrades --dry-run
```

Because it is a native package, `remove` requires `--include-native`. Delete `/etc/apt/apt.conf.d/20auto-upgrades` as well if you want to disable periodic runs completely.

## Common problems

- **`apt-get` waits for a lock right after boot:** `unattended-upgrades` is running in the background. SetupVibe passes `DPkg::Lock::Timeout=600` on APT calls; for manual commands, wait a moment or check `systemctl status unattended-upgrades`.
- **Reboot pending warning in `setupvibe server doctor`:** kernel or `libc` security patches create `/var/run/reboot-required`. Reboot during a maintenance window and recheck.

## Links

- [Debian Wiki UnattendedUpgrades documentation](https://wiki.debian.org/UnattendedUpgrades)
- Kit: [Security](../../kits/security.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Server](../../../../server/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md)

Back to [Security](README.md) or the [main documentation](../../README.md).
