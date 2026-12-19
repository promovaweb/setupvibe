# OpenSSH server

<!-- setupvibe:catalog:start -->

**OpenSSH server**: SSH server, never with password authentication turned on by SetupVibe.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | `remoto` |
| `omarchy` | `distro` | `distro` | optional | `remoto` |
| `linux` | `distro` | `distro` | optional | `remoto` |
| `server` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `debian` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `mint` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `zorin` | `native` | `openssh-server`, `openssh-client` | - | yes |
| `arch` | `native` | `openssh` · systemd: `sshd.service` | - | yes |
| `omarchy` | `native` | `openssh` | - | no |
| `bluefin` | `preinstalled` | Fedora atomic images ship OpenSSH; enable the server with sudo systemctl enable --now sshd. | - | - |

- **Dependencies:** None.
- **Verify:** `command -v sshd >/dev/null && { systemctl is-active --quiet ssh \|\| systemctl is-active --quiet sshd; }`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://www.openssh.com/), [Official documentation](https://www.openssh.com/manual.html)

<!-- setupvibe:catalog:end -->

## What it is

OpenSSH Server (`sshd`) provides encrypted remote terminal access and file transfers via `scp` and `sftp`. SetupVibe includes it in the `remoto` profile and Network kit, and never turns password authentication on or locks you out of the host.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint and Zorin (`linux`, `remote`, `server`):** installs `openssh-server` and `openssh-client` via `apt-get` with sudo.
- **Arch Linux (`linux`, `remote`, `server`):** installs `openssh` via `pacman` with sudo and enables `sshd.service`.
- **Omarchy (`omarchy`):** installs `openssh` via `omarchy pkg add`, without sudo.
- **Bluefin:** marked as `preinstalled`; enable the daemon with `sudo systemctl enable --now sshd`.
- **Service and security module (`server` and `linux`):** after install, SetupVibe starts and enables `ssh` (or `sshd`). When the security module runs (on `server` and exposed `linux` machines), SetupVibe writes `/etc/ssh/sshd_config.d/10-setupvibe.conf` disabling password login and root password login, **only** if the working user already has at least one key in `~/.ssh/authorized_keys`, and validates the configuration with `sshd -t` before reloading.
- **Version, verify and idempotency:** follows the `distro` policy. Verify checks `command -v sshd` and confirms that `ssh` or `sshd` is active in `systemd`.

```bash
setupvibe linux install openssh-server --dry-run
```

## Where the files go

- **Daemon and client:** `/usr/sbin/sshd` and `/usr/bin/ssh`.
- **Main configuration:** `/etc/ssh/sshd_config`.
- **Security module drop-in:** `/etc/ssh/sshd_config.d/10-setupvibe.conf`.
- **User authorized keys:** `~/.ssh/authorized_keys`.

## Practical guide

Check the SSH service state:

```bash
systemctl status ssh || systemctl status sshd
```

Generate an Ed25519 key pair on your workstation:

```bash
ssh-keygen -t ed25519
```

Copy your public key to the server (also available via `setupvibe <edition> ssh copy-id`):

```bash
ssh-copy-id user@server
```

Validate `sshd` configuration syntax before reloading after manual edits:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

## Configuration

When the security module applies SSH hardening on `server` or `linux` (with an authorized key present), SetupVibe writes `/etc/ssh/sshd_config.d/10-setupvibe.conf`:

```text
# Managed by SetupVibe
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
```

If the user has no authorized key, SetupVibe skips this step and notes it in the summary so nobody is locked out.

## Remove

```bash
setupvibe linux remove openssh-server --dry-run
```

Because it is a native package, `remove` requires `--include-native` (on Omarchy, SetupVibe does not remove native packages). Only remove it if you have console access or Tailscale SSH active.

## Common problems

- **`Permission denied (publickey)`:** the server requires key authentication and your public key is missing from `~/.ssh/authorized_keys` or file permissions are too open. Fix permissions with `chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys`.
- **Security module skipped `ssh-hardening`:** the working user had no key in `~/.ssh/authorized_keys`. Copy your key with `ssh-copy-id` and run `setupvibe <edition> security apply`.
- **`ssh` service fails to start after manual edits:** run `sudo sshd -t` to see the exact syntax error in `/etc/ssh/sshd_config` or `/etc/ssh/sshd_config.d/`.

## Links

- [OpenSSH official website](https://www.openssh.com/) and [Official manual](https://www.openssh.com/manual.html)
- Kit: [Network](../../kits/network.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
