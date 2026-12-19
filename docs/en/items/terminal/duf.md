# duf

<!-- setupvibe:catalog:start -->

**duf**: Disk usage overview.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.9.1` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.9.1` | `exact` | default | `essencial`, `remoto` |
| `linux` | `0.9.1` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `duf@0.9.1` | - | no |
| `debian` | `mise` | `duf@0.9.1` | - | no |
| `mint` | `mise` | `duf@0.9.1` | - | no |
| `zorin` | `mise` | `duf@0.9.1` | - | no |
| `arch` | `mise` | `duf@0.9.1` | - | no |
| `bluefin` | `mise` | `duf@0.9.1` | - | no |
| `macos` | `mise` | `duf@0.9.1` | - | no |
| `wsl` | `mise` | `duf@0.9.1` | - | no |

- **Dependencies:** None.
- **Verify:** `duf --version` (expected output: `0.9.1`)
- **Kits:** None.
- **Official links:** [Official website](https://github.com/muesli/duf)

<!-- setupvibe:catalog:end -->

## What it is

`duf` displays disks, partitions and mount points in color-coded tables, grouping local, virtual and network devices with usage bars. It replaces plain `df` when you want to read used and available space at a glance in the terminal.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `duf` through `mise` at the pinned version `0.9.1` (`duf@0.9.1`), running `mise use --global --yes duf@0.9.1` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps beyond `mise`.

Verification runs `duf --version` and checks for `0.9.1`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install duf --dry-run
```

## Where the files go

- **Install and shim (`linux`, `remote` and `macos`):** binary under `~/.local/share/mise/installs/duf/0.9.1/`, shim at `~/.local/share/mise/shims/duf` and global entry in `~/.config/mise/config.toml` (with checksum recorded in `~/.config/mise/mise.lock` at the end of `auto`).

## Practical guide

Check the installed version:

```bash
duf --version
```

View all disks and mount points grouped by category:

```bash
duf
```

Inspect only the filesystem containing a specific path:

```bash
duf /home
```

Show only local devices sorted by usage percentage:

```bash
duf --only local --sort usage
```

Output JSON for scripts or piping into `jq`:

```bash
duf --json
```

## Configuration

`duf` has no persistent configuration file and SetupVibe defines no settings keys for it. To keep default flags such as `--only local`, add a personal alias in `~/.zshrc.local`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove duf --dry-run
```

Removal runs `mise unuse --global --yes duf`, taking `duf` out of `mise`'s global configuration and removing its shim. No user files are deleted. If `duf` was adopted from a previous installation, removal requires `--force`.

## Common problems

- **`duf` command not found after installation:** the current shell session has not loaded `~/.local/share/mise/shims` yet. Confirm with `setupvibe linux doctor`, then open a new terminal or run `exec $SHELL -l`.
- **A different `duf` binary answers on `PATH`:** `setupvibe linux doctor` reports `other-duf` when another copy sits ahead of `mise`. Check with `which -a duf` and remove the external copy or adjust `PATH` order.

## Links

- [Official duf repository](https://github.com/muesli/duf)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
