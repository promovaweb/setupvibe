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

`time-sync` enables automatic NTP clock synchronization (`systemd-timesyncd`) and applies your chosen time zone. Accurate clocks prevent TLS certificate failures, OAuth token rejections, skewed logs and cluster drift. It is part of the security module for `server` and `linux`.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `server`):** managed by the shared security module (`shared/security/plan.ts`), method `config` (`timesyncd`). The module installs `systemd-timesyncd` via `apt-get` with sudo, runs `sudo timedatectl set-ntp true` (marked optional so containers or VMs without clock control do not fail), and runs `sudo timedatectl set-timezone <tz>` when a time zone is provided (`--timezone`).
- **WSL, macOS and Windows:** marked as `unsupported`.
- **Version, verify and idempotency:** follows the `system` policy. Verify checks `timedatectl show --property=NTPSynchronized`. Re-running keeps NTP enabled and updates the time zone if changed.

```bash
setupvibe server security apply --dry-run
```

## Where the files go

- **System time zone:** `/etc/timezone` and symlink `/etc/localtime`.
- **NTP configuration:** `/etc/systemd/timesyncd.conf`.

## Practical guide

Inspect clock, time zone and NTP sync status:

```bash
timedatectl
timedatectl show --property=NTPSynchronized
```

Change the time zone manually (for example to UTC or America/Sao_Paulo):

```bash
sudo timedatectl set-timezone America/Sao_Paulo
```

Check the active NTP server and measured offset:

```bash
timedatectl timesync-status
```

## Configuration

SetupVibe's security module enables NTP (`timedatectl set-ntp true`) and sets the time zone when provided via `auto --timezone <tz>` or in a `config import` answers file.

## Remove

```bash
setupvibe server remove time-sync --dry-run
```

Because this item uses the `config` method, `remove` does not turn NTP off automatically. To disable it manually, run `sudo timedatectl set-ntp false`.

## Common problems

- **`NTPSynchronized=no` inside a container or VM:** containers share the host clock and cannot sync NTP themselves; on VMs, ensure outbound UDP port `123` is allowed and check `timedatectl timesync-status`.
- **`System clock synchronized: no` right after enabling:** initial synchronization takes a few seconds; check `systemctl status systemd-timesyncd`.

## Links

- [Official `systemd-timesyncd` manual](https://www.freedesktop.org/software/systemd/man/latest/systemd-timesyncd.service.html)
- Kit: [Security](../../kits/security.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Server](../../../../server/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md)

Back to [Security](README.md) or the [main documentation](../../README.md).
