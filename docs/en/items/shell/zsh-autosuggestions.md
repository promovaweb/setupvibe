# zsh-autosuggestions

<!-- setupvibe:catalog:start -->

**zsh-autosuggestions**: Oh My Zsh plugin zsh-autosuggestions.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | default | `essencial`, `remoto` |
| `macos` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | default | `essencial`, `remoto` |
| `linux` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | default | `essencial`, `remoto` |
| `server` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `debian` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `mint` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `zorin` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `arch` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `bluefin` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `macos` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |
| `wsl` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | no |

- **Dependencies:** [Oh My Zsh](./oh-my-zsh.md)
- **Verify:** `test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/zsh-users/zsh-autosuggestions)

<!-- setupvibe:catalog:end -->

## What it is

`zsh-autosuggestions` suggests commands in faint text as you type in ZSH, based on your command history and completions. SetupVibe includes it to speed up repeating long terminal commands without searching history manually.

## How SetupVibe installs it

This item requires [Oh My Zsh](oh-my-zsh.md) and installs through `method: git` on `linux`, `remote`, `macos` and `server`, without `sudo`:

- Clones `https://github.com/zsh-users/zsh-autosuggestions` into `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` and checks out detached commit `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5`.

The `verify` check runs `test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions`. On a second run, SetupVibe skips the step when the folder already exists.

```bash
setupvibe linux install zsh-autosuggestions --dry-run
```

## Where the files go

- **Plugin directory:** `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions/`

## Practical guide

Confirm the plugin directory exists:

```bash
test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions && echo ok
```

Confirm the plugin is active in `$plugins`:

```bash
echo "$plugins" | tr ' ' '\n' | grep zsh-autosuggestions
```

Reload ZSH after installing the plugin for the first time:

```bash
exec zsh
```

In daily use, start typing a previously run command (such as `git st`) and press the right arrow key (`→`) or `End` to accept the suggestion.

## Configuration

SetupVibe's managed `~/.zshrc` block (written by `setupvibe <edition> shell apply`) automatically enables `zsh-autosuggestions` whenever its folder exists in `~/.oh-my-zsh/custom/plugins/`. To customize color or suggestion strategies, add variables such as `ZSH_AUTOSUGGEST_STRATEGY=(history completion)` to `~/.zshrc.local`. No `settings.json` key affects this item.

## Remove

`remove` deletes `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` with `rm -rf`. On the next ZSH startup, SetupVibe's block skips the plugin automatically because it checks directory existence before adding it.

```bash
setupvibe linux remove zsh-autosuggestions --dry-run
```

## Common problems

- **Suggestions do not appear while typing:** SetupVibe's block in `~/.zshrc` has not been applied or your shell session predates installation. Run `setupvibe linux shell apply` and restart the shell with `exec zsh`.
- **Suggestions are hard to read in your terminal color scheme:** the default `fg=8` can be low contrast in some themes. Add `ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE='fg=244'` to `~/.zshrc.local`.

## Links

- [Official repository](https://github.com/zsh-users/zsh-autosuggestions)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [ZSH](zsh.md), [Oh My Zsh](oh-my-zsh.md), [zsh-syntax-highlighting](zsh-syntax-highlighting.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
