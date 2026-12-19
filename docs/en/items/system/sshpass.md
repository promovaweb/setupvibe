# sshpass

<!-- setupvibe:catalog:start -->

**sshpass**: Non-interactive SSH password helper used by `setupvibe ssh copy-id`.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `sshpass` | - | yes |
| `debian` | `native` | `sshpass` | - | yes |
| `mint` | `native` | `sshpass` | - | yes |
| `zorin` | `native` | `sshpass` | - | yes |
| `arch` | `native` | `sshpass` | - | yes |
| `omarchy` | `native` | `sshpass` | - | no |
| `bluefin` | `brew` | `sshpass` | - | no |
| `macos` | `brew` | `sshpass` | - | no |
| `wsl` | `native` | `sshpass` | - | yes |

- **Dependencies:** None.
- **Verify:** `sshpass -V`
- **Kits:** None.
- **Official links:** [Official website](https://sourceforge.net/projects/sshpass/)

<!-- setupvibe:catalog:end -->

## What it is

`sshpass` supplies passwords non-interactively to the SSH client. SetupVibe includes it so `setupvibe <edition> ssh copy-id` can upload your public key to a new server in one step without manual password prompts in `ssh-copy-id`.

## How SetupVibe installs it

SetupVibe installs the `sshpass` package with the native package manager or Homebrew (`policy: distro`), with no prior dependencies:

- On **Ubuntu, Debian, Mint, Zorin and WSL** (`linux`, `remote`, `server`): runs `apt-get install -y sshpass` with `sudo`.
- On **Arch Linux** (`linux`, `server`): runs `pacman -S --needed --noconfirm sshpass` with `sudo`.
- On **Omarchy** (`omarchy`): runs `omarchy pkg add sshpass` without `sudo`.
- On **Bluefin** and **macOS** (`linux`, `macos`): runs `brew install sshpass` without `sudo`.

The `verify` check runs `sshpass -V` and expects exit code 0. On a second run, SetupVibe skips installation when `sshpass -V` already passes, unless `--force` is given.

```bash
setupvibe linux install sshpass --dry-run
```

## Where the files go

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch and Omarchy:** `/usr/bin/sshpass`.
- **Bluefin and macOS:** `/home/linuxbrew/.linuxbrew/bin/sshpass`, `/opt/homebrew/bin/sshpass` or `/usr/local/bin/sshpass`.

## Practical guide

In daily SetupVibe usage, invoke `sshpass` indirectly through `ssh copy-id`, which prompts securely without leaving your password in shell history.

Copy your SSH public key to a remote server using SetupVibe:

```bash
setupvibe linux ssh copy-id user@server
```

Check the installed `sshpass` version:

```bash
sshpass -V
```

When calling `sshpass` directly with `ssh-copy-id`, pass the password through the `SSHPASS` environment variable instead of `-p` so it is not exposed in `ps` output:

```bash
read -s -p "SSH password: " SSHPASS && echo
SSHPASS="$SSHPASS" sshpass -e ssh-copy-id user@server
unset SSHPASS
```

## Configuration

`sshpass` does not use a configuration file and SetupVibe writes no configuration for it. No `settings.json` key affects this item.

## Remove

Because `sshpass` is installed by the native package manager or Homebrew, `remove` refuses removal by default and requires `--include-native` outside Omarchy. On Omarchy, SetupVibe never removes native packages.

```bash
setupvibe linux remove sshpass --dry-run
setupvibe linux remove sshpass --include-native --dry-run
```

## Common problems

- **`sshpass` exits with code 6 on a new host:** the server's host key is not in `~/.ssh/known_hosts` yet. Connect once with `ssh user@server` to accept the fingerprint (or use `setupvibe <edition> ssh copy-id`) and retry.
- **`sshpass` exits with code 5 (authentication failed):** the password is wrong or the server disabled `PasswordAuthentication` in `/etc/ssh/sshd_config`. Confirm by running `ssh -o PreferredAuthentications=password user@server`.
- **Homebrew cannot find the `sshpass` formula on macOS:** refresh Homebrew taps with `brew update` and rerun `setupvibe macos install sshpass`.

## Links

- [Official website](https://sourceforge.net/projects/sshpass/)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`ssh copy-id`)](../../../../linux/docs/en/cli.md#bin-ssh-copy-id)

Back to [System](README.md) or to the [main documentation](../../README.md).
