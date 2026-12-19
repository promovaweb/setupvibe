# Shell and PATH

SetupVibe manages your terminal environment without overwriting personal dotfiles. Everything it writes stays inside a marker-delimited block, with a backup of the original file before the first change and a `.local` file reserved for your own lines.

## Markers and managed files

The block starts at `# >>> setupvibe >>>` and ends at `# <<< setupvibe <<<`. Each run of `shell apply` (or the end of `auto`) rewrites only the content between those markers.

| File | What it holds |
| --- | --- |
| `~/.zshrc` (`linux`, `remote`, `macos`, `server`) | `PATH` order, `mise activate`, Oh My Zsh plugins, zoxide, Starship, aliases and sourcing of `~/.zshrc.local`. |
| `~/.bashrc` (`omarchy`) | `PATH` order, aliases and sourcing of `~/.bashrc.local`, preserving Omarchy's shell, prompt, tmux and Docker defaults. |
| `~/.tmux.conf` (except `omarchy`) | Loads `~/.setupvibe/shell/tmux.conf`, which sources `~/.tmux.conf.local` before TPM. |
| `~/.setupvibe/shell/aliases.sh` | Guarded aliases (never override existing commands, functions or aliases, with `df` as an intentional wrapper). |
| `~/.setupvibe/shell/aliases-agents.sh` | Agent aliases without confirmation prompts (`cco`, `cxo`, `oco`, `cx`, `oc`), controlled by `shell.agentAliases`. |
| `~/.zshrc.local`, `~/.bashrc.local`, `~/.tmux.conf.local` | Your personal lines; created once and never overwritten. |
| `~/.setupvibe/backups/` | `.first` backup and timestamped copy taken before the first edit. |

On the `windows` edition, there is no `shell` command: SetupVibe leaves the PowerShell profile alone and adds `%LOCALAPPDATA%\Programs\SetupVibe` to the user `PATH`. On `wsl`, `shell` exits with code 2 and points to `setupvibe remote shell` inside the distribution.

## `PATH` order

The managed block places `~/.local/bin` and the `mise` shims (`~/.local/share/mise/shims`) ahead of system directories so the `setupvibe` binary, Omarchy symlinks and mise-pinned runtimes take precedence.

In service mode (`service install`), `/etc/systemd/system/setupvibe.service` also sets `Environment=PATH=` with `~/.local/bin` and the `mise` shims first so the service sees user-space tools.

## Apply, verify and remove

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
setupvibe linux shell apply --preset tokyo-night
setupvibe linux doctor
setupvibe linux shell remove
```

- `shell apply`: writes or updates the managed block. With `--preset <name>`, writes the Starship preset to `~/.setupvibe/shell/starship.toml` without overwriting `~/.config/starship.toml`.
- `shell remove`: removes only the content between the markers, keeping `.local` files, backups and installed items.
- `doctor`: reports missing blocks, incomplete `PATH` and skipped aliases.

## Where to go next

- Check all options for `shell apply` and `shell remove` in the [commands index](../commands/README.md#shell).
- See [Configuration](configuration.md) for `shell.agentAliases` and other settings.

Back to [Concepts](README.md) or to the [documentation home](../README.md).
