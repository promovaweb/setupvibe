# ZSH

<!-- setupvibe:catalog:start -->

**ZSH**: Default interactive shell, except on Omarchy (Bash) and Windows.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `zsh` | - | yes |
| `debian` | `native` | `zsh` | - | yes |
| `mint` | `native` | `zsh` | - | yes |
| `zorin` | `native` | `zsh` | - | yes |
| `arch` | `native` | `zsh` | - | yes |
| `bluefin` | `preinstalled` | Universal Blue images include zsh; SetupVibe never layers packages with rpm-ostree. | - | - |
| `macos` | `preinstalled` | - | - | - |
| `wsl` | `native` | `zsh` | - | yes |

- **Dependencies:** None.
- **Verify:** `zsh --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://www.zsh.org/), [Official documentation](https://zsh.sourceforge.io/Doc/)

<!-- setupvibe:catalog:end -->

## What it is

ZSH is the default interactive shell for SetupVibe's `linux`, `remote`, `macos` and `server` editions. It provides rich tab completion, shared history and Oh My Zsh plugin support, while loading `mise`, `zoxide`, `starship` and SetupVibe's managed aliases.

## How SetupVibe installs it

ZSH has no prior dependencies and uses the native package manager or preinstalled system binary (`policy: distro`):

- On **Ubuntu, Debian, Mint, Zorin and WSL** (`linux`, `remote`, `server`): installs `zsh` with `apt-get install -y` using `sudo`.
- On **Arch Linux** (`linux`, `server`): installs `zsh` with `pacman -S --needed --noconfirm` using `sudo`.
- On **macOS** and **Bluefin** (`macos`, `linux`): the method is `preinstalled` because ZSH ships with the operating system.
- On **Omarchy**: `zsh` is not in the catalog (Omarchy keeps Bash as the default shell with SetupVibe's block in `~/.bashrc`).

When you run `setupvibe <edition> shell apply` (or during `auto`), SetupVibe also writes the managed block in `~/.zshrc` and, on Linux outside Omarchy, sets ZSH as the user's login shell via `chsh -s "$(command -v zsh)" <user>` with `sudo` (skipped if `getent passwd` already points to `zsh`).

The `verify` check runs `zsh --version`. On a second run, SetupVibe skips package installation when `zsh --version` already passes.

```bash
setupvibe linux install zsh --dry-run
setupvibe linux shell apply --dry-run
```

## Where the files go

- **Binary:** `/usr/bin/zsh` (Linux) or `/bin/zsh` (macOS).
- **Managed block:** between `# >>> setupvibe >>>` and `# <<< setupvibe <<<` in `~/.zshrc` (initial backup saved once in `~/.setupvibe/backups/`).
- **Managed aliases:** `~/.setupvibe/shell/aliases.sh` and `~/.setupvibe/shell/aliases-agents.sh`.
- **Personal overrides:** `~/.zshrc.local` (created empty by SetupVibe and never overwritten).

## Practical guide

Check the installed ZSH version and your active login shell:

```bash
zsh --version
echo "$SHELL"
```

Reload `~/.zshrc` in a clean ZSH login session:

```bash
exec zsh -l
```

Start an interactive ZSH subshell to test settings:

```bash
zsh
```

Set ZSH as your login shell manually if it is not active yet:

```bash
chsh -s "$(command -v zsh)"
```

## Configuration

Running `setupvibe <edition> shell apply` (or `auto`) writes the block between `# >>> setupvibe >>>` and `# <<< setupvibe <<<` in `~/.zshrc`, which:

- adds `~/.local/bin` to `PATH` and activates `mise` (`mise activate zsh`);
- loads [Oh My Zsh](oh-my-zsh.md) with `ZSH_THEME=""` and installed plugins (keeping `zsh-syntax-highlighting` last);
- initializes `zoxide`, sets `STARSHIP_CONFIG` when a managed preset exists at `~/.setupvibe/shell/starship.toml` and activates `starship`;
- enables `setupvibe` shell completion, sources `aliases.sh` and `aliases-agents.sh`, and finally sources `~/.zshrc.local`.

The `shell.agentAliases` key in `settings.json` (default `true`) controls whether `~/.setupvibe/shell/aliases-agents.sh` (`cco`, `cxo`, `oco`, `cx`, `oc`) is written. Run `setupvibe <edition> shell apply` after changing it.

## Remove

Because `zsh` is installed by the native package manager on Linux, `remove` refuses removal by default and requires `--include-native` (on macOS and Bluefin it is `preinstalled` and never removed). If `oh-my-zsh` is selected, SetupVibe requires `--force`. To remove only SetupVibe's block from `~/.zshrc`, use `setupvibe <edition> self uninstall`.

```bash
setupvibe linux remove zsh --dry-run
setupvibe linux remove zsh --include-native --dry-run
```

## Common problems

- **New terminals still open in Bash instead of ZSH:** changing the login shell takes effect on the next login session (or if `chsh` was skipped). Confirm with `getent passwd "$USER"` and run `setupvibe linux shell apply` or `chsh -s "$(command -v zsh)"`.
- **`setupvibe linux doctor` reports `shell` (missing block) or `path` (`~/.local/bin` not on `PATH`):** run `setupvibe linux shell apply` (or `setupvibe linux doctor --fix`) and start a new terminal with `exec $SHELL -l`.
- **`doctor` reports `aliases-skipped`:** an installed command shares the name of a SetupVibe alias, so SetupVibe skips defining it. Add your own alias under another name in `~/.zshrc.local`.

## Links

- [Official website](https://www.zsh.org/)
- [Official documentation](https://zsh.sourceforge.io/Doc/)
- Kits that include this item: [Base](../../kits/base.md)
- Related items: [Oh My Zsh](oh-my-zsh.md), [Starship](starship.md)
- Concepts: [Shell and PATH](../../concepts/shell-and-path.md), [Configuration](../../concepts/configuration.md)
- Command reference: [Linux CLI (`shell`)](../../../../linux/docs/en/cli.md#bin-shell)

Back to [Shell](README.md) or to the [main documentation](../../README.md).
