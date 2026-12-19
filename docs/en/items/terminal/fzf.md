# fzf

<!-- setupvibe:catalog:start -->

**fzf**: Fuzzy finder.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.75.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.75.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.75.0` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.75.0` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fzf@0.75.0` | - | no |
| `debian` | `mise` | `fzf@0.75.0` | - | no |
| `mint` | `mise` | `fzf@0.75.0` | - | no |
| `zorin` | `mise` | `fzf@0.75.0` | - | no |
| `arch` | `mise` | `fzf@0.75.0` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fzf@0.75.0` | - | no |
| `macos` | `mise` | `fzf@0.75.0` | - | no |
| `wsl` | `mise` | `fzf@0.75.0` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `fzf --version` (expected output: `0.75.0`); (`omarchy`) `fzf --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://junegunn.github.io/fzf/), [Official documentation](https://github.com/junegunn/fzf)

<!-- setupvibe:catalog:end -->

## What it is

`fzf` is an interactive command-line fuzzy finder: it reads any list from standard input (files, shell history, Git branches, processes) and filters it as you type. It is part of the [Base](../../kits/base.md) kit and integrates into SetupVibe's Zsh setup through the Oh My Zsh `fzf` plugin, enabling shortcuts such as `Ctrl+R` for history search.

## How SetupVibe installs it

On `linux`, `remote`, `macos` and `server`, SetupVibe installs `fzf` through `mise` at the pinned version `0.75.0` (`fzf@0.75.0`), running `mise use --global --yes fzf@0.75.0` with `MISE_LOCKFILE=false` and without sudo. No extra dependencies are required beyond `mise`.

On `omarchy`, `fzf` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `fzf --version` and checks for `0.75.0` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install fzf --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** binary under `~/.local/share/mise/installs/fzf/0.75.0/`, shim at `~/.local/share/mise/shims/fzf` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/fzf`.
- **Zsh integration:** SetupVibe's managed block in `~/.zshrc` (between `# >>> setupvibe >>>` and `# <<< setupvibe <<<`) includes `fzf` in the Oh My Zsh plugins list.

## Practical guide

Check the installed version:

```bash
fzf --version
```

Pick a project file by piping `fd` into `fzf`:

```bash
fd | fzf
```

Show a syntax-highlighted preview of the selected file using `bat`:

```bash
fd | fzf --preview 'bat --color=always {}'
```

Filter local Git branches interactively:

```bash
git branch | fzf
```

Select multiple entries with `Tab` in multi-select mode:

```bash
fd -e md | fzf --multi
```

## Configuration

On Zsh editions (`linux`, `remote`, `macos` and `server`), `setupvibe <edition> shell apply` enables the Oh My Zsh `fzf` plugin inside the managed block of `~/.zshrc`, turning on `Ctrl+R` (history), `Ctrl+T` (files) and `Alt+C` (directories). SetupVibe defines no dedicated settings keys for `fzf`. To customize defaults (`FZF_DEFAULT_COMMAND`, `FZF_DEFAULT_OPTS`), export them in `~/.zshrc.local`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove fzf --dry-run
```

On `linux`, `remote`, `macos` and `server`, removal runs `mise unuse --global --yes fzf`, taking `fzf` out of `mise`'s global configuration and removing its shim. The `~/.zshrc` block remains safe (the plugin only binds keys when the binary is present). On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **`Ctrl+R` does not open `fzf` history search in Zsh:** the shell block has not been applied or Oh My Zsh is missing. Confirm with `setupvibe linux doctor`, run `setupvibe linux shell apply`, and reload with `exec $SHELL -l`.
- **An older `fzf` (such as the distro APT package) answers first in `PATH`:** `setupvibe linux doctor` reports `other-fzf`. Check with `which -a fzf` and remove the external copy or place `~/.local/share/mise/shims` first in `PATH`.
- **Preview with `--preview 'bat ...'` fails:** confirm `bat` is installed with `bat --version` or install it with `setupvibe linux install bat`.

## Links

- [Official fzf website](https://junegunn.github.io/fzf/)
- [Official fzf repository](https://github.com/junegunn/fzf)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
