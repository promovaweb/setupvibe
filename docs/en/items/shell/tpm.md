# TPM and tmux plugins

<!-- setupvibe:catalog:start -->

**TPM and tmux plugins**: tmux plugin manager and the SetupVibe plugin set, each pinned to a commit.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | default | `essencial`, `remoto` |
| `macos` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | default | `essencial`, `remoto` |
| `linux` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | default | `essencial`, `remoto` |
| `server` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `debian` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `mint` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `zorin` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `arch` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `bluefin` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `macos` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |
| `wsl` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | no |

- **Dependencies:** [tmux](./tmux.md)
- **Verify:** `test -x ~/.tmux/plugins/tpm/tpm`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/tmux-plugins/tpm)

<!-- setupvibe:catalog:end -->

## What it is

TPM (Tmux Plugin Manager) manages and initializes `tmux` plugins. In SetupVibe, the `tpm` item installs TPM itself plus a curated set of 18 plugins pinned by 40-character Git commits (pane navigation, clipboard yank, automatic session persistence with `tmux-resurrect` and `tmux-continuum`, `fzf` search, menus and the `tmux2k` status bar).

## How SetupVibe installs it

`tpm` requires [tmux](tmux.md) and installs through `method: git` on `linux`, `remote`, `macos` and `server`, without `sudo`:

- Clones `https://github.com/tmux-plugins/tpm` into `~/.tmux/plugins/tpm` and checks out detached commit `e261deb1b47614eed3400089ce7197dc68acc4eb`.
- Then clones and pins each of the 18 plugins into `~/.tmux/plugins/`: `tmux-sensible`, `tmux-pain-control`, `vim-tmux-navigator`, `tmux-better-mouse-mode`, `tmux-yank`, `tmux-copy-toolkit`, `tmux-fastcopy`, `tmux-open`, `tmux-fzf-url`, `tmux-resurrect`, `tmux-continuum`, `tmux-fzf`, `tmux-digit`, `tmux-ip-address`, `tmux-prefix-highlight`, `tmux-which-key`, `tmux-menus` and `tmux2k`.

The `verify` check runs `test -d ~/.tmux/plugins/tpm`. On a second run, SetupVibe skips the step when the directory already exists (with `--force`, it fetches and checks out TPM and all 18 plugins again).

```bash
setupvibe linux install tpm --dry-run
```

## Where the files go

- **TPM:** `~/.tmux/plugins/tpm/`
- **Pinned plugins:** `~/.tmux/plugins/<plugin-name>/`
- **Loader:** configured in `~/.setupvibe/shell/tmux.conf`, sourced from SetupVibe's managed block in `~/.tmux.conf`

## Practical guide

Confirm TPM and the pinned plugins are present on disk:

```bash
ls ~/.tmux/plugins
```

Reload `tmux` configuration to activate the plugins:

```bash
tmux source-file ~/.tmux.conf
```

If you add an extra plugin in `~/.tmux.conf.local`, install it inside `tmux` with `prefix + I` or directly from the command line:

```bash
~/.tmux/plugins/tpm/bin/install_plugins
```

## Configuration

SetupVibe declares and loads TPM inside `~/.setupvibe/shell/tmux.conf` (written by `setupvibe <edition> shell apply` and sourced by the `# >>> setupvibe >>>` block in `~/.tmux.conf`). Add personal `set -g @plugin ...` lines or plugin options in `~/.tmux.conf.local` so SetupVibe updates never overwrite them. No `settings.json` key changes `tpm`.

## Remove

`remove` deletes `~/.tmux/plugins/tpm` and all 18 plugin directories managed by SetupVibe (`rm -rf`), leaving `tmux` itself and any extra plugins you installed manually untouched.

```bash
setupvibe linux remove tpm --dry-run
```

## Common problems

- **Plugins do not appear after installing `tpm`:** SetupVibe's `~/.tmux.conf` block has not been applied yet or the `tmux` server was already running. Run `setupvibe linux shell apply` and then `tmux source-file ~/.tmux.conf`.
- **One of the 18 plugins is missing after a network hiccup:** `verify` checks only `~/.tmux/plugins/tpm`. If `ls ~/.tmux/plugins` is incomplete, run `setupvibe linux install tpm --force` to fetch and check out every pinned commit again.

## Links

- [TPM official repository](https://github.com/tmux-plugins/tpm)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [tmux](tmux.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
