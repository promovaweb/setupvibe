# Migration to the macOS edition

There are two paths to the macOS edition: a Mac set up by SetupVibe 1 (`desktop.sh`) or a Mac that used the `desktop` edition of an earlier SetupVibe 2 build. In both, installed items stay and your shell lines are preserved.

## From SetupVibe 1

SetupVibe 1 left its own blocks in `~/.zshrc` and `~/.tmux.conf`, the `~/.setupvibe/bin/ssh_copy_id` shortcut and, sometimes, duplicate copies of Go, rbenv and global npm packages.

```bash
{{bin}} system --json --no-update-check   # data.setupvibe1 lists the leftovers
{{bin}} migrate --dry-run                 # plan, moved lines and duplicates
{{bin}} migrate                           # converts and asks about each duplicate
{{bin}} init --allow-elevation            # checks the native macOS kit
```

`migrate` backs up to `~/.setupvibe/backups/`, moves your personal lines to `~/.zshrc.local` and `~/.tmux.conf.local`, writes the new blocks, records `migratedFromV1` in `config.json` and adopts what is already installed in `selection.json`. Without a terminal, it only removes the duplicates in `--remove-legacy`:

```bash
{{bin}} migrate --remove-legacy go,rbenv
```

`nodesource` only exists on Linux; on a Mac that duplicate is never found.

## From an earlier SetupVibe 2 build

An earlier SetupVibe 2 build had the `desktop` edition, which also ran on a Mac. It no longer exists: an `edition.json` with `desktop` counts as no saved edition, and on a Mac commands without a prefix use the macOS edition. To save the choice and check the Mac:

```bash
setupvibe edition set macos               # saves the macOS edition
{{bin}} init --dry-run                    # probes the native units
{{bin}} init --allow-elevation            # repairs what is missing
{{bin}} check                             # checks the selection items
```

The state in `~/.setupvibe/` is the same: `selection.json`, `external.json`, the vault and the preferences stay valid. The native `init` writes `edition: "macos"` and the `nativeHost` block in `config.json`. There is no `user` or `security` in the macOS edition; a `/etc/sudoers.d/90-setupvibe-<user>` rule created before stays until `self uninstall`.

## What does not change

- Items installed by Homebrew, mise or official installers.
- `~/.zshrc.local`, `~/.tmux.conf.local` and the Starship configuration you already had.
- Skills installed by `skill install`.

## Undoing

```bash
{{bin}} self uninstall --dry-run
```

Switching editions removes nothing. To remove everything, use `{{bin}} self uninstall --dry-run` and then `--yes`.

## Limits

The conversion was tested with SetupVibe 1 sample files. A heavily hand-edited `~/.zshrc` may need a review of `~/.zshrc.local`, and only a real Mac with SetupVibe 1 history confirms the result.
