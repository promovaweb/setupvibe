# UFW firewall

<!-- setupvibe:catalog:start -->

**UFW firewall**: Firewall that allows only SSH (and Swarm ports on the server).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ufw` | - | yes |
| `debian` | `native` | `ufw` | - | yes |
| `mint` | `native` | `ufw` | - | yes |
| `zorin` | `native` | `ufw` | - | yes |
| `arch` | `native` | `ufw` | - | yes |
| `bluefin` | `unsupported` | Fedora uses firewalld, which is active on the image; ufw would need rpm-ostree layering. | - | - |

- **Dependencies:** None.
- **Verify:** `ufw status`
- **Kits:** [Security](../../kits/security.md)
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe), [Official documentation](https://help.ubuntu.com/community/UFW)

<!-- setupvibe:catalog:end -->

## What it is

UFW (*Uncomplicated Firewall*) manages Linux firewall rules over `iptables`/`nftables` with concise commands. In SetupVibe, it is part of the security module for `server` and `linux`, denying incoming traffic by default and allowing SSH (plus Docker Swarm ports on `server`).

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `server`):** handled by the shared security module (`shared/security/plan.ts`). SetupVibe installs `ufw` (alongside `fail2ban`, `unattended-upgrades` and `systemd-timesyncd`) via `apt-get` with sudo and applies rules in order:
  - `sudo ufw default deny incoming` and `sudo ufw default allow outgoing`;
  - `sudo ufw allow OpenSSH` (optional) and `sudo ufw allow 22/tcp`;
  - on `server` with Swarm enabled (`--manager` or `--join`), also opens `2377/tcp`, `7946/tcp`, `7946/udp` and `4789/udp`;
  - enables the firewall non-interactively with `sudo ufw --force enable`.
- **`linux` on Arch Linux:** installs `ufw` via `pacman` with sudo; the full security module targets the Debian/Ubuntu family.
- **`linux` on Bluefin:** marked as `unsupported` because Fedora ships `firewalld` in the base image. The item is not part of the `macos`, `windows`, `wsl`, `omarchy` or `remote` editions.
- **Version, verify and idempotency:** follows the `distro` policy. Verify checks `ufw status`. Re-running `security apply` or `auto` reapplies the same rules without duplicating them.

```bash
setupvibe server security apply --dry-run
```

## Where the files go

- **Binary:** `/usr/sbin/ufw`.
- **Rules and configuration:** `/etc/ufw/` (`user.rules`, `user6.rules`, `ufw.conf`).

## Practical guide

Check firewall state and numbered rules:

```bash
sudo ufw status verbose
sudo ufw status numbered
```

Allow an additional port (for example HTTP and HTTPS for a reverse proxy):

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Delete a rule by its number from `ufw status numbered`:

```bash
sudo ufw delete 3
```

## Configuration

SetupVibe's security module (`setupvibe server security apply` or `setupvibe linux security apply`) sets default deny incoming, allow outgoing, SSH on `22/tcp`, and on `server` with Swarm, `2377/tcp`, `7946/tcp`, `7946/udp` and `4789/udp`.

## Remove

```bash
setupvibe server remove ufw --dry-run
```

Because it is a native package, `remove` requires `--include-native`. Run `sudo ufw disable` first if you want to clear active rules before uninstalling.

## Common problems

- **Docker container reachable despite UFW blocking the port:** Docker inserts its own `iptables` rules ahead of UFW's default chain. Bind internal containers to `127.0.0.1` (`-p 127.0.0.1:PORT:PORT`) and check `setupvibe server doctor`.
- **`mosh` blocked after enabling UFW:** open its UDP range with `sudo ufw allow 60000:61000/udp`.
- **`ERROR: You need to be root to run this script`:** run `ufw status` with `sudo`.

## Links

- [Ubuntu UFW documentation](https://help.ubuntu.com/community/UFW)
- Kit: [Security](../../kits/security.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Server](../../../../server/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md)

Back to [Security](README.md) or the [main documentation](../../README.md).
