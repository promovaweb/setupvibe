# tmux

<!-- setupvibe:catalog:start -->

**tmux**: Terminal multiplexer with session restore.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `tmux` | - | yes |
| `debian` | `native` | `tmux` | - | yes |
| `mint` | `native` | `tmux` | - | yes |
| `zorin` | `native` | `tmux` | - | yes |
| `arch` | `native` | `tmux` | - | yes |
| `omarchy` | `preinstalled` | SetupVibe does not change Omarchy's tmux configuration. | - | - |
| `bluefin` | `brew` | `tmux` | - | no |
| `macos` | `brew` | `tmux` | - | no |
| `wsl` | `native` | `tmux` | - | yes |

- **Dependencies:** None.
- **Verify:** `tmux -V`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/tmux/tmux), [Official documentation](https://github.com/tmux/tmux/wiki)

<!-- setupvibe:catalog:end -->

## What it is

`tmux` is a terminal multiplexer that lets you organize multiple windows and panes inside a single session and keep processes running after an SSH disconnect or closed terminal. SetupVibe pairs it with [TPM](tpm.md) and a ready-to-use configuration for desktop and server machines.

## How SetupVibe installs it

`tmux` has no prior dependencies and installs through the native package manager or Homebrew (`policy: distro`):

- On **Ubuntu, Debian, Mint, Zorin and WSL** (`linux`, `remote`, `server`): installs `tmux` via `apt-get install -y` with `sudo`.
- On **Arch Linux** (`linux`, `server`): installs `tmux` via `pacman -S --needed --noconfirm` with `sudo`.
- On **macOS** and **Bluefin** (`macos`, `linux`): installs `tmux` via `brew install tmux` without `sudo`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`policy: system`), and SetupVibe does not modify Omarchy's `tmux` configuration.

The `verify` check runs `tmux -V`. On a second run, SetupVibe skips package installation if `tmux -V` already passes.

```bash
setupvibe linux install tmux --dry-run
```

## Where the files go

- **Binary:** `/usr/bin/tmux` (Linux) or Homebrew prefix (`/opt/homebrew/bin/tmux`, `/usr/local/bin/tmux`, `/home/linuxbrew/.linuxbrew/bin/tmux`).
- **SetupVibe-managed configuration (outside Omarchy):** `~/.setupvibe/shell/tmux.conf` (`tmux-server.conf` on `server` and `tmux-desktop.conf` on the other editions).
- **Block in `~/.tmux.conf`:** between `# >>> setupvibe >>>` and `# <<< setupvibe <<<`, sourcing `~/.setupvibe/shell/tmux.conf` (initial backup saved once in `~/.setupvibe/backups/`).
- **Personal overrides:** `~/.tmux.conf.local` (created empty by SetupVibe and never overwritten).

## Practical guide

Check the installed `tmux` version:

```bash
tmux -V
```

Start a new named session:

```bash
tmux new -s work
```

List active sessions on the machine:

```bash
tmux ls
```

Reattach to an existing session after closing the terminal or losing SSH:

```bash
tmux attach -t work
```

Reload `~/.tmux.conf` inside an open session:

```bash
tmux source-file ~/.tmux.conf
```

## Configuration

Outside Omarchy, `setupvibe <edition> shell apply` writes `~/.setupvibe/shell/tmux.conf`, inserts the managed block into `~/.tmux.conf` and creates `~/.tmux.conf.local` if absent. The managed file loads `~/.tmux.conf.local` before [TPM](tpm.md) and restores bindings after plugins load.

Put personal settings (such as custom prefix keys or status styles) in `~/.tmux.conf.local` so SetupVibe updates never overwrite them. No `settings.json` key changes `tmux`.

## Remove

Because `tmux` is installed by the native package manager or Homebrew, `remove` refuses removal by default and requires `--include-native` outside Omarchy (on Omarchy it is `preinstalled` and never removed). If `tpm` is selected, SetupVibe requires `--force`. To remove only SetupVibe's block from `~/.tmux.conf`, use `setupvibe <edition> self uninstall`.

```bash
setupvibe linux remove tmux --dry-run
setupvibe linux remove tmux --include-native --dry-run
```

## Common problems

- **SetupVibe settings do not take effect inside `tmux`:** a `tmux` server was already running before `shell apply`. Run `tmux source-file ~/.tmux.conf` or restart the server with `tmux kill-server` and open a fresh session.
- **Broken colors or missing true color inside `tmux`:** confirm your outer terminal sets `TERM=xterm-256color` or compatible before starting `tmux` and check with `echo "$TERM"`.

## Links

- [Official repository](https://github.com/tmux/tmux)
- [Official wiki](https://github.com/tmux/tmux/wiki)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [TPM and tmux plugins](tpm.md), [ZSH](zsh.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
