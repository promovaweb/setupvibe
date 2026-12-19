# zoxide

<!-- setupvibe:catalog:start -->

**zoxide**: Smarter cd.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.10.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.10.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.10.0` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.10.0` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `zoxide@0.10.0` | - | no |
| `debian` | `mise` | `zoxide@0.10.0` | - | no |
| `mint` | `mise` | `zoxide@0.10.0` | - | no |
| `zorin` | `mise` | `zoxide@0.10.0` | - | no |
| `arch` | `mise` | `zoxide@0.10.0` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `zoxide@0.10.0` | - | no |
| `macos` | `mise` | `zoxide@0.10.0` | - | no |
| `wsl` | `mise` | `zoxide@0.10.0` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `zoxide --version` (expected output: `0.10.0`); (`omarchy`) `zoxide --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/ajeetdsouza/zoxide)

<!-- setupvibe:catalog:end -->

## What it is

`zoxide` is a smarter `cd` command that records the directories you visit and lets you jump straight to any of them by typing part of its name with `z`. It ranks folders by frequency and recency, belongs to the [Base](../../kits/base.md) kit and integrates with Zsh and `fzf` (through `zi`).

## How SetupVibe installs it

On `linux`, `remote`, `macos` and `server`, SetupVibe installs `zoxide` through `mise` at the pinned version `0.10.0` (`zoxide@0.10.0`), running `mise use --global --yes zoxide@0.10.0` with `MISE_LOCKFILE=false` and without sudo. No extra dependencies are declared beyond `mise`.

On `omarchy`, `zoxide` is marked as `preinstalled` because it ships installed and active with the distribution; SetupVibe only verifies the binary.

Verification runs `zoxide --version` and checks for `0.10.0` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install zoxide --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** binary under `~/.local/share/mise/installs/zoxide/0.10.0/`, shim at `~/.local/share/mise/shims/zoxide` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/zoxide`.
- **Visited directories database:** `~/.local/share/zoxide/db.zo` (Linux) or `~/Library/Application Support/zoxide/db.zo` (macOS).
- **Zsh integration:** SetupVibe's managed block in `~/.zshrc` includes `zoxide` in `ZSH_PLUGINS` and runs `command -v zoxide >/dev/null && eval "$(zoxide init zsh)"`.

## Practical guide

Check the installed version:

```bash
zoxide --version
```

Jump to a previously visited folder using part of its name:

```bash
z setupvibe
```

Open interactive directory selection (uses `fzf` when installed):

```bash
zi
```

Manually add a directory to the `zoxide` database:

```bash
zoxide add ~/hub
```

List tracked directories ordered by score:

```bash
zoxide query -l
```

## Configuration

On Zsh editions (`linux`, `remote`, `macos` and `server`), `setupvibe <edition> shell apply` writes the `zoxide` plugin and `eval "$(zoxide init zsh)"` inside the managed `~/.zshrc` block, making `z` and `zi` available automatically. SetupVibe defines no settings keys for `zoxide`. Variables such as `_ZO_EXCLUDE_DIRS` or `_ZO_MAXAGE` can be exported in `~/.zshrc.local`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove zoxide --dry-run
```

On `linux`, `remote`, `macos` and `server`, removal runs `mise unuse --global --yes zoxide`, removing `zoxide` from `mise`'s global configuration and deleting its shim. Your history database at `~/.local/share/zoxide/db.zo` is kept and the `~/.zshrc` block stays safe because it guards initialization with `command -v zoxide`. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **`z` command not found even though `zoxide --version` works:** the `eval "$(zoxide init zsh)"` hook has not been loaded in the current shell. Confirm with `setupvibe linux doctor`, run `setupvibe linux shell apply` and reload with `exec $SHELL -l`.
- **`zi` fails complaining `fzf` is missing:** interactive selection requires `fzf`. Install it with `setupvibe linux install fzf`.
- **`z <name>` reports no match found:** `zoxide` only knows folders visited after activation. Visit the folder once with `cd` or add it with `zoxide add <path>`.

## Links

- [Official zoxide repository](https://github.com/ajeetdsouza/zoxide)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
