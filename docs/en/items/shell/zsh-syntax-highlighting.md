# zsh-syntax-highlighting

<!-- setupvibe:catalog:start -->

**zsh-syntax-highlighting**: Oh My Zsh plugin zsh-syntax-highlighting.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | default | `essencial`, `remoto` |
| `macos` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | default | `essencial`, `remoto` |
| `linux` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | default | `essencial`, `remoto` |
| `server` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `debian` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `mint` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `zorin` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `arch` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `bluefin` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `macos` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |
| `wsl` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | no |

- **Dependencies:** [Oh My Zsh](./oh-my-zsh.md)
- **Verify:** `test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/zsh-users/zsh-syntax-highlighting)

<!-- setupvibe:catalog:end -->

## What it is

`zsh-syntax-highlighting` highlights the ZSH command line in real time as you type, showing valid commands, typos, existing paths and quoted strings before you press Enter.

## How SetupVibe installs it

This item requires [Oh My Zsh](oh-my-zsh.md) and installs through `method: git` on `linux`, `remote`, `macos` and `server`, without `sudo`:

- Clones `https://github.com/zsh-users/zsh-syntax-highlighting` into `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` and checks out detached commit `e6683f20e5c38d3e5447f45845d04ddda75d0f23`.

The `verify` check runs `test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting`. On a second run, SetupVibe skips the step when the folder already exists.

```bash
setupvibe linux install zsh-syntax-highlighting --dry-run
```

## Where the files go

- **Plugin directory:** `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting/`

## Practical guide

Confirm the plugin directory exists:

```bash
test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting && echo ok
```

Confirm that `zsh-syntax-highlighting` is the last entry in `$plugins`:

```bash
echo "$plugins" | awk '{print $NF}'
```

Reload ZSH to activate highlighting in the current session:

```bash
exec zsh
```

Test by typing a misspelled command (such as `gut status`, highlighted in red) versus a valid one (such as `git status`, highlighted in green).

## Configuration

SetupVibe's managed `~/.zshrc` block (written by `setupvibe <edition> shell apply`) strips any earlier position of `zsh-syntax-highlighting` from `plugins` and appends it last, as required by the plugin. To customize colors, set entries in `ZSH_HIGHLIGHT_STYLES` inside `~/.zshrc.local`. No `settings.json` key affects this item.

## Remove

`remove` deletes `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` with `rm -rf`. On the next ZSH startup, SetupVibe's block skips the plugin automatically because it checks whether the folder exists.

```bash
setupvibe linux remove zsh-syntax-highlighting --dry-run
```

## Common problems

- **Commands do not change color while typing:** the plugin must be loaded last in Oh My Zsh's `plugins` array and the SetupVibe block must be active. Confirm with `echo "$plugins"` and run `setupvibe linux shell apply && exec zsh`.
- **Lag when pasting very large text blocks into the prompt:** syntax highlighting re-evaluates long buffers. Limit highlighting length by adding `ZSH_HIGHLIGHT_MAXLENGTH=512` to `~/.zshrc.local`.

## Links

- [Official repository](https://github.com/zsh-users/zsh-syntax-highlighting)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [ZSH](zsh.md), [Oh My Zsh](oh-my-zsh.md), [zsh-autosuggestions](zsh-autosuggestions.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
