# ripgrep

<!-- setupvibe:catalog:start -->

**ripgrep**: Fast recursive search (`rg`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `15.2.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `15.2.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `15.2.0` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ripgrep@15.2.0` | - | no |
| `debian` | `mise` | `ripgrep@15.2.0` | - | no |
| `mint` | `mise` | `ripgrep@15.2.0` | - | no |
| `zorin` | `mise` | `ripgrep@15.2.0` | - | no |
| `arch` | `mise` | `ripgrep@15.2.0` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `ripgrep@15.2.0` | - | no |
| `macos` | `mise` | `ripgrep@15.2.0` | - | no |
| `wsl` | `mise` | `ripgrep@15.2.0` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `rg --version` (expected output: `15.2.0`); (`omarchy`) `rg --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/BurntSushi/ripgrep), [Official documentation](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)

<!-- setupvibe:catalog:end -->

## What it is

`ripgrep` (`rg`) searches directories recursively for text and regular expressions much faster than `grep`, respecting `.gitignore` and skipping binary and hidden files by default. It is part of the [Base](../../kits/base.md) kit and is widely used by editors and coding agents to search repositories.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `ripgrep` through `mise` at the pinned version `15.2.0` (`ripgrep@15.2.0`), running `mise use --global --yes ripgrep@15.2.0` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

On `omarchy`, `ripgrep` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `rg --version` and checks for `15.2.0` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install ripgrep --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary under `~/.local/share/mise/installs/ripgrep/15.2.0/`, shim at `~/.local/share/mise/shims/rg` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/rg`.
- **Optional user configuration:** any file pointed to by `RIPGREP_CONFIG_PATH` (such as `~/.ripgreprc`).

## Practical guide

Check the installed version:

```bash
rg --version
```

Search for a pattern across a folder while respecting `.gitignore`:

```bash
rg "TODO" src/
```

Limit the search to one file type (`-t`):

```bash
rg -t ts "resolveInstall"
```

List only the filenames containing a match (`-l`):

```bash
rg -l "console.log"
```

Show two lines of context around each match (`-C 2`) case-insensitively (`-i`):

```bash
rg -i -C 2 "timeout"
```

Include hidden (`--hidden`) and git-ignored (`--no-ignore`) files:

```bash
rg --hidden --no-ignore "API_KEY"
```

## Configuration

SetupVibe does not write a configuration file for `ripgrep` and defines no settings keys for it. To apply default flags (such as `--smart-case`), create `~/.ripgreprc` and export `RIPGREP_CONFIG_PATH="$HOME/.ripgreprc"` in `~/.zshrc.local`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove ripgrep --dry-run
```

On `linux`, `remote` and `macos`, removal runs `mise unuse --global --yes ripgrep`, taking `ripgrep` out of `mise`'s global configuration and deleting the `rg` shim. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **Matches inside dotfiles or `.env` are not returned:** `rg` skips hidden and `.gitignore` files by default. Confirm with `rg --hidden --no-ignore "<pattern>"`.
- **Another `rg` binary answers first in `PATH`:** `setupvibe linux doctor` reports `other-ripgrep`. Check with `which -a rg` and remove the older copy or put `~/.local/share/mise/shims` first in `PATH`.
- **Regex metacharacters cause syntax errors when searching literal strings:** pass `-F` (`--fixed-strings`) to match literally, for example `rg -F "foo[0]"`.

## Links

- [Official ripgrep repository](https://github.com/BurntSushi/ripgrep)
- [ripgrep user guide](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
