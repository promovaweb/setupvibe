# cronboard

<!-- setupvibe:catalog:start -->

**cronboard**: Terminal UI for cron jobs.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.1` | `exact` | optional | - |
| `macos` | `1.2.1` | `exact` | optional | - |
| `linux` | `1.2.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `debian` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `mint` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `zorin` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `arch` | `mise` | `pipx:cronboard@1.2.1` · sys: `cronie` · systemd: `cronie.service` | - | yes |
| `bluefin` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `macos` | `mise` | `pipx:cronboard@1.2.1` | - | no |
| `wsl` | `mise` | `pipx:cronboard@1.2.1` | - | no |

- **Dependencies:** [uv](../languages/uv.md)
- **Verify:** `mise where pipx:cronboard` (expected output: `1.2.1`)
- **Kits:** None.
- **Official links:** [Official website](https://github.com/antoniorodr/cronboard)

<!-- setupvibe:catalog:end -->

## What it is

`cronboard` is a terminal user interface (TUI) for viewing, creating, editing and deleting `cron` jobs on the local machine or over SSH. It removes the need to edit `crontab` syntax by hand and validates schedules before saving.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `cronboard` through `mise` using the `pipx` backend at the pinned version `1.2.1` (`pipx:cronboard@1.2.1`), running `mise use --global --yes pipx:cronboard@1.2.1` with `MISE_LOCKFILE=false`. The item declares `uv` in `requires`, so SetupVibe installs `uv` first to handle the isolated Python tool environment.

- **Debian, Ubuntu, Mint, Zorin, WSL, Bluefin and macOS:** runs only the `mise` step, without sudo.
- **Arch Linux (`linux`):** before the `mise` step, SetupVibe installs `cronie` with `pacman -S --needed --noconfirm cronie` (requires sudo) and enables `cronie.service` with `systemctl enable --now cronie.service`, because Arch does not ship a cron daemon by default.
- **Windows (`linux`):** marked as `unsupported` because `cron` is not available on Windows.

Verification runs `mise where pipx:cronboard` (with `MISE_LOCKFILE=false`) and checks that the returned path includes `1.2.1`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install cronboard --dry-run
```

## Where the files go

- **Install and shim (`linux`, `remote` and `macos`):** isolated environment under `~/.local/share/mise/installs/pipx-cronboard/1.2.1/`, shim at `~/.local/share/mise/shims/cronboard` and global entry in `~/.config/mise/config.toml`.
- **Arch Linux cron daemon:** `cronie` package and systemd unit `/usr/lib/systemd/system/cronie.service`.
- **Shell aliases:** SetupVibe defines the `cronb` alias pointing to `cronboard` in `~/.setupvibe/shell/aliases.sh`.

## Practical guide

Check the installed version:

```bash
cronboard --version
```

Open the interactive TUI to inspect or create scheduled jobs (or use the `cronb` alias):

```bash
cronboard
```

Inspect the current user's `crontab` after editing inside the TUI:

```bash
crontab -l
```

Check whether the system cron service is running (use `cron` on Debian/Ubuntu or `cronie` on Arch):

```bash
systemctl status cron
```

## Configuration

SetupVibe does not write a dedicated configuration file for `cronboard` and exposes no settings keys for it. In the managed shell aliases file `~/.setupvibe/shell/aliases.sh`, SetupVibe defines `cronb` (`cronboard`), `cronl` (`crontab -l`), `crone` (`crontab -e`) and `cronr` (`crontab -r`).

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove cronboard --dry-run
```

Removal runs `mise unuse --global --yes pipx:cronboard`, removing the tool and its shim from `mise`. Existing user `crontab` entries and the `cronie` service (on Arch) are left untouched. Items adopted from a previous installation require `--force`.

## Common problems

- **Error reading or saving jobs on Arch Linux (`crontab: command not found`):** `cronie` is missing or stopped. Confirm with `systemctl status cronie` and run `setupvibe linux install cronboard --force` to install `cronie` and enable `cronie.service`.
- **`mise where pipx:cronboard` fails after `mise.lock` is generated:** verify with `MISE_LOCKFILE=false mise where pipx:cronboard` and run `setupvibe linux check`.
- **Install fails because `uv` is missing:** check with `uv --version` and install it first with `setupvibe linux install uv`.

## Links

- [Official cronboard repository](https://github.com/antoniorodr/cronboard)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
