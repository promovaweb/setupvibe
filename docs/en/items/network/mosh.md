# mosh

<!-- setupvibe:catalog:start -->

**mosh**: Mobile shell for unstable connections.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | `remoto` |
| `macos` | `distro` | `distro` | optional | `remoto` |
| `omarchy` | `distro` | `distro` | optional | `remoto` |
| `linux` | `distro` | `distro` | optional | `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `mosh` | - | yes |
| `debian` | `native` | `mosh` | - | yes |
| `mint` | `native` | `mosh` | - | yes |
| `zorin` | `native` | `mosh` | - | yes |
| `arch` | `native` | `mosh` | - | yes |
| `omarchy` | `native` | `mosh` | - | no |
| `bluefin` | `brew` | `mosh` | - | no |
| `macos` | `brew` | `mosh` | - | no |
| `wsl` | `native` | `mosh` | - | yes |

- **Dependencies:** None.
- **Verify:** `mosh-server --version`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://mosh.org/)

<!-- setupvibe:catalog:end -->

## What it is

`mosh` (mobile shell) keeps remote terminal sessions alive across unstable networks, Wi-Fi switches and laptop sleep, with instant local echo while typing. SetupVibe includes it in the `remoto` profile and Network kit.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint, Zorin and WSL (`linux`, `remote`):** installs `mosh` via `apt-get` with sudo.
- **Arch Linux (`linux`, `remote`):** installs `mosh` via `pacman` with sudo.
- **Omarchy (`omarchy`):** installs `mosh` via `omarchy pkg add`, without sudo.
- **macOS and Bluefin (`macos`, `linux`):** installs the `mosh` Homebrew formula without sudo.
- **Version, verify and idempotency:** follows the `distro` policy. Verify checks `mosh-server --version`. Re-running skips the item once verify passes.

```bash
setupvibe linux install mosh --dry-run
```

## Where the files go

- **Linux (APT/pacman/Omarchy):** `/usr/bin/mosh`, `/usr/bin/mosh-client` and `/usr/bin/mosh-server`.
- **macOS and Bluefin (Homebrew):** under the Homebrew prefix (`/opt/homebrew/bin/mosh` or equivalent).

## Practical guide

Confirm `mosh-server` is available:

```bash
mosh-server --version
```

Open a remote session (`mosh` must be installed on both client and server):

```bash
mosh user@server
```

Connect through a non-default SSH port:

```bash
mosh --ssh="ssh -p 2222" user@server
```

## Configuration

`mosh` reuses SSH authentication and `~/.ssh/config`; SetupVibe writes no extra configuration files for it. On firewalled hosts (such as UFW), UDP ports `60000:61000` are used by default.

## Remove

```bash
setupvibe linux remove mosh --dry-run
```

Because it is installed via the native package manager or Homebrew, `remove` requires `--include-native` (on Omarchy, SetupVibe does not remove native packages).

## Common problems

- **SSH succeeds but mosh hangs without output:** the server firewall is blocking UDP ports `60000:61000`. Check `sudo ufw status` and allow the range with `sudo ufw allow 60000:61000/udp`.
- **`mosh-server: command not found` on the remote host:** `mosh` must also be installed on the server. Install it there with `setupvibe remote install mosh`.
- **UTF-8 locale error when starting `mosh-server`:** ensure a UTF-8 locale such as `C.UTF-8` or `en_US.UTF-8` is enabled on the remote machine.

## Links

- [mosh official website](https://mosh.org/)
- Kit: [Network](../../kits/network.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
