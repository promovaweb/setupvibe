# neovim

<!-- setupvibe:catalog:start -->

**neovim**: Modern Vim.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.12.6` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.12.6` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.12.6` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `debian` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `mint` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `zorin` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `arch` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `macos` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |
| `wsl` | `mise` | `aqua:neovim/neovim@0.12.6` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `nvim --version` (expected output: `0.12.6`); (`omarchy`) `nvim --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://neovim.io/), [Official documentation](https://neovim.io/doc/)

<!-- setupvibe:catalog:end -->

## What it is

Neovim (`nvim`) is a terminal text editor forked from Vim, featuring native Lua configuration, a built-in LSP client and a modern plugin ecosystem. It is part of the [Base](../../kits/base.md) kit for editing code, configuration files and notes locally or over SSH.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs Neovim through `mise` using the `aqua` backend at the pinned version `0.12.6` (`aqua:neovim/neovim@0.12.6`), running `mise use --global --yes aqua:neovim/neovim@0.12.6` with `MISE_LOCKFILE=false` and without sudo. The `aqua` backend fetches the official GitHub release archive directly instead of using the default `vfox` plugin. No extra dependencies are declared beyond `mise`.

On `omarchy`, Neovim is marked as `preinstalled` because it ships preconfigured with the distribution; SetupVibe does not reinstall it and only verifies the binary.

Verification runs `nvim --version` and checks for `0.12.6` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install neovim --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** install under `~/.local/share/mise/installs/aqua-neovim-neovim/0.12.6/`, shim at `~/.local/share/mise/shims/nvim` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/nvim`.
- **User configuration and data:** `~/.config/nvim/` (`init.lua`), data under `~/.local/share/nvim/` and state under `~/.local/state/nvim/`.

## Practical guide

Check the installed version:

```bash
nvim --version
```

Open a file for editing in the terminal:

```bash
nvim notes.txt
```

Open the file explorer in a project directory:

```bash
nvim .
```

Edit your main Lua configuration file:

```bash
nvim ~/.config/nvim/init.lua
```

Run Neovim's built-in environment health check in headless mode:

```bash
nvim --headless "+checkhealth" +q
```

## Configuration

SetupVibe does not create or overwrite `~/.config/nvim/init.lua` and defines no settings keys for Neovim. You can maintain your own configuration or install a starter setup such as LazyVim inside `~/.config/nvim/`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove neovim --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes aqua:neovim/neovim`, removing Neovim from `mise`'s global configuration and deleting its shim. Your personal settings and plugins in `~/.config/nvim/` and `~/.local/share/nvim/` are preserved. On `omarchy`, removal is refused because the package belongs to the distribution. Adopted items require `--force`.

## Common problems

- **An older `nvim` (from APT) answers first in `PATH`:** `setupvibe linux doctor` reports `other-neovim`. Check with `which -a nvim` and remove the older package or ensure `~/.local/share/mise/shims` comes first in `PATH`.
- **System clipboard copy/paste does not work inside Neovim:** run `nvim --headless "+checkhealth provider.clipboard" +q` to confirm whether `xclip`, `xsel` or `wl-clipboard` (on Linux) is available.
- **`nvim` command not found after installation:** the shell block has not been reloaded in the current session. Run `exec $SHELL -l` or open a new terminal.

## Links

- [Official Neovim website](https://neovim.io/)
- [Neovim documentation](https://neovim.io/doc/)
- [Official Neovim repository](https://github.com/neovim/neovim)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
