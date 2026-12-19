# fd

<!-- setupvibe:catalog:start -->

**fd**: Fast file finder.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `10.5.2` | `exact` | default | `essencial`, `remoto` |
| `macos` | `10.5.2` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `10.5.2` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fd@10.5.2` | - | no |
| `debian` | `mise` | `fd@10.5.2` | - | no |
| `mint` | `mise` | `fd@10.5.2` | - | no |
| `zorin` | `mise` | `fd@10.5.2` | - | no |
| `arch` | `mise` | `fd@10.5.2` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fd@10.5.2` | - | no |
| `macos` | `mise` | `fd@10.5.2` | - | no |
| `wsl` | `mise` | `fd@10.5.2` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `fd --version` (expected output: `10.5.2`); (`omarchy`) `fd --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/sharkdp/fd)

<!-- setupvibe:catalog:end -->

## What it is

`fd` finds files and directories by name with shorter syntax than `find`, colored output and parallel traversal. By default it respects `.gitignore` and skips hidden files, keeping `node_modules` and `.git` out of the results. It is part of the [Base](../../kits/base.md) kit and pairs well with `fzf` and `bat`.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `fd` through `mise` at the pinned version `10.5.2` (`fd@10.5.2`), running `mise use --global --yes fd@10.5.2` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

On `omarchy`, `fd` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `fd --version` and checks for `10.5.2` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install fd --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary under `~/.local/share/mise/installs/fd/10.5.2/`, shim at `~/.local/share/mise/shims/fd` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/fd`.
- **Optional global ignore rules:** `~/.config/fd/ignore`, created only if you want extra ignore patterns across all searches.

## Practical guide

Check the installed version:

```bash
fd --version
```

Find files matching a name (skipping entries listed in `.gitignore`):

```bash
fd README
```

Filter by file extension inside a directory:

```bash
fd -e ts src/
```

Include hidden (`-H`) and git-ignored (`-I`) files:

```bash
fd -H -I env
```

List only directories (`-t d`) with absolute paths (`-a`):

```bash
fd -t d -a
```

Run a command for each match (use `-X` to pass all matches in one invocation):

```bash
fd -e md -x wc -l
```

## Configuration

SetupVibe does not write a configuration file for `fd` and has no settings keys for it. To ignore folders globally across searches, create `~/.config/fd/ignore` using `.gitignore` syntax.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove fd --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes fd`, removing `fd` from `mise`'s global configuration and deleting its shim. User files in `~/.config/fd/` remain. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **An existing file is missing from search results:** `fd` hides dotfiles and `.gitignore` entries by default. Confirm by running `fd -H -I <name>`.
- **Debian/Ubuntu native packages name the binary `fdfind` instead of `fd`:** SetupVibe avoids that mismatch by installing `fd` directly through `mise`. If `which fd` finds nothing, run `setupvibe linux doctor` and reload your shell with `exec $SHELL -l`.
- **Another `fd` binary comes first in `PATH`:** `setupvibe linux doctor` reports `other-fd`. Check with `which -a fd` and remove the older copy or put `~/.local/share/mise/shims` ahead in `PATH`.

## Links

- [Official fd repository](https://github.com/sharkdp/fd)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
