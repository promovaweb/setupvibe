# fastfetch

<!-- setupvibe:catalog:start -->

**fastfetch**: System information.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.71.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `2.71.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `2.71.0` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fastfetch@2.71.0` | - | no |
| `debian` | `mise` | `fastfetch@2.71.0` | - | no |
| `mint` | `mise` | `fastfetch@2.71.0` | - | no |
| `zorin` | `mise` | `fastfetch@2.71.0` | - | no |
| `arch` | `mise` | `fastfetch@2.71.0` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fastfetch@2.71.0` | - | no |
| `macos` | `mise` | `fastfetch@2.71.0` | - | no |
| `wsl` | `mise` | `fastfetch@2.71.0` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `fastfetch --version` (expected output: `2.71.0`); (`omarchy`) `fastfetch --version`
- **Kits:** None.
- **Official links:** [Official website](https://github.com/fastfetch-cli/fastfetch), [Official documentation](https://github.com/fastfetch-cli/fastfetch/wiki)

<!-- setupvibe:catalog:end -->

## What it is

`fastfetch` prints a fast summary of the machine in the terminal: operating system, kernel, uptime, CPU, GPU, memory, disks, shell and terminal. Written in C as a faster successor to `neofetch`, it makes checking local or remote environments take a single command.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `fastfetch` through `mise` at the pinned version `2.71.0` (`fastfetch@2.71.0`), running `mise use --global --yes fastfetch@2.71.0` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

On `omarchy`, `fastfetch` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies that it runs.

Verification runs `fastfetch --version` and checks for `2.71.0` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install fastfetch --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary under `~/.local/share/mise/installs/fastfetch/2.71.0/`, shim at `~/.local/share/mise/shims/fastfetch` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/fastfetch`.
- **Optional user configuration:** `~/.config/fastfetch/config.jsonc`, created on demand with `fastfetch --gen-config`.

## Practical guide

Check the installed version:

```bash
fastfetch --version
```

Print the full machine summary:

```bash
fastfetch
```

Show only the data without the ASCII logo:

```bash
fastfetch --logo none
```

Display only selected modules (such as CPU, memory and disk):

```bash
fastfetch -s cpu:memory:disk
```

Generate the default configuration file to customize modules and layout:

```bash
fastfetch --gen-config
```

## Configuration

SetupVibe does not create or edit `~/.config/fastfetch/config.jsonc` and exposes no settings keys for `fastfetch`. To customize the default modules, generate the file with `fastfetch --gen-config` and edit the JSONC.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove fastfetch --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes fastfetch`, removing the item from `mise`'s global configuration and deleting its shim. User files in `~/.config/fastfetch/` are preserved. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **`fastfetch` command not found after installation:** the current shell has not loaded `mise` shims yet. Confirm with `setupvibe linux doctor` and run `exec $SHELL -l` or open a new terminal.
- **Another `fastfetch` binary answers first in `PATH`:** `setupvibe linux doctor` reports `other-fastfetch`. Check with `which -a fastfetch` and remove the older copy or put `~/.local/share/mise/shims` first in `PATH`.
- **Syntax error after editing `config.jsonc`:** test with `fastfetch --config ~/.config/fastfetch/config.jsonc` or rename the file to verify with the built-in defaults.

## Links

- [Official fastfetch repository](https://github.com/fastfetch-cli/fastfetch)
- [Official fastfetch wiki](https://github.com/fastfetch-cli/fastfetch/wiki)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
