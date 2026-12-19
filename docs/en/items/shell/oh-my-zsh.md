# Oh My Zsh

<!-- setupvibe:catalog:start -->

**Oh My Zsh**: ZSH framework, pinned to a commit.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | default | `essencial`, `remoto` |
| `macos` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | default | `essencial`, `remoto` |
| `linux` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | default | `essencial`, `remoto` |
| `server` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `debian` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `mint` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `zorin` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `arch` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `bluefin` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `macos` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |
| `wsl` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | no |

- **Dependencies:** [ZSH](./zsh.md)
- **Verify:** `test -d ~/.oh-my-zsh`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://ohmyz.sh/), [Official documentation](https://github.com/ohmyzsh/ohmyzsh/wiki)

<!-- setupvibe:catalog:end -->

## What it is

Oh My Zsh is a configuration and plugin framework for ZSH. SetupVibe pins it to an exact Git commit to supply completions and shortcuts for `git`, `docker`, `docker-compose`, `gh`, `ansible`, `fzf`, `zoxide`, `tmux` and development languages while leaving the prompt to [Starship](starship.md).

## How SetupVibe installs it

Oh My Zsh requires [ZSH](zsh.md) and installs through `method: git` on `linux`, `remote`, `macos` and `server`, without `sudo`:

- Clones `https://github.com/ohmyzsh/ohmyzsh` into `~/.oh-my-zsh` (if `.git` does not exist yet), runs `git fetch origin <commit>` and checks out detached commit `6010fb6260f359e71d99ba25f05f9215809b3ed2`.
- Pinning a 40-character commit keeps every machine on the exact same revision without running an upstream curl-pipe-shell script.

The `verify` check runs `test -d ~/.oh-my-zsh`. On a second run, SetupVibe skips the step when the folder already exists (with `--force`, it fetches and checks out the pinned commit again).

```bash
setupvibe linux install oh-my-zsh --dry-run
```

## Where the files go

- **Oh My Zsh repository:** `~/.oh-my-zsh/`
- **Custom plugins installed by SetupVibe:** `~/.oh-my-zsh/custom/plugins/` (`zsh-autosuggestions` and `zsh-syntax-highlighting`)
- **Activation block:** inside `# >>> setupvibe >>>` in `~/.zshrc`

## Practical guide

Confirm the directory exists and check the pinned commit:

```bash
test -d ~/.oh-my-zsh && git -C ~/.oh-my-zsh rev-parse --short HEAD
```

List the plugins loaded in your active ZSH session:

```bash
echo "$plugins"
```

Reload ZSH configuration after editing `~/.zshrc.local`:

```bash
source ~/.zshrc
```

Inspect aliases provided by Oh My Zsh's `git` plugin:

```bash
alias | grep -E '^g(st|co|aa|cm)='
```

## Configuration

SetupVibe configures Oh My Zsh inside the managed `~/.zshrc` block written by `setupvibe <edition> shell apply`:

- sets `ZSH="$HOME/.oh-my-zsh"` and `ZSH_THEME=""` (so it does not conflict with [Starship](starship.md));
- loads only plugins present in `$ZSH/plugins/` or `$ZSH_CUSTOM/plugins/`: `git`, `rsync`, `cp`, `extract`, `zoxide`, `fzf`, `zsh-autosuggestions`, `gh`, `ansible`, `docker`, `docker-compose`, `tmux`, plus `macos` (on macOS) or `nmap` (on Linux), and language plugins (`brew`, `laravel`, `composer`, `rails`, `ruby`, `python`, `pip`, `node`, `npm`, `bun`, `golang`, `rust`) on `linux` and `remote`;
- guarantees `zsh-syntax-highlighting` is always appended last.

Keep personal plugin additions outside the SetupVibe markers or in `~/.zshrc.local`.

## Remove

`remove` deletes `~/.oh-my-zsh` (`rm -rf ~/.oh-my-zsh`). If [zsh-autosuggestions](zsh-autosuggestions.md) or [zsh-syntax-highlighting](zsh-syntax-highlighting.md) is selected, SetupVibe blocks removal unless `--force` is given. The block in `~/.zshrc` guards loading with `if [ -d "$HOME/.oh-my-zsh" ]` so opening ZSH still works cleanly.

```bash
setupvibe linux remove oh-my-zsh --dry-run
```

## Common problems

- **Oh My Zsh plugins do not load in new shells:** the SetupVibe block in `~/.zshrc` is missing or outdated. Confirm with `setupvibe linux doctor` and run `setupvibe linux shell apply`.
- **Duplicate prompt or theme conflict:** a manual `ZSH_THEME="..."` line outside the SetupVibe block conflicts with Starship. Keep `ZSH_THEME=""` when using Starship.

## Links

- [Official website](https://ohmyz.sh/)
- [Official wiki](https://github.com/ohmyzsh/ohmyzsh/wiki)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [ZSH](zsh.md), [zsh-autosuggestions](zsh-autosuggestions.md), [zsh-syntax-highlighting](zsh-syntax-highlighting.md), [Starship](starship.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
