# Maintenance commands

| Command | What it does |
| --- | --- |
| `docs [topic]` | Embedded documentation, same as `--skill`. The `inventory` topic is generated from the embedded inventory: profiles and one table per category with version, policy, systems and flags. The `skill` name belongs to the wrapper below |
| `skill -- <args>` | Runs the Vercel skills CLI installed by SetupVibe, or the pinned version through npx |
| Agent skills | `desktop/skills/setupvibe` and `server/skills/setupvibe-server` teach an agent to operate the binary (dry run first, JSON envelopes, exit codes). Install with `setupvibe desktop skill -- add https://github.com/promovaweb/setupvibe/tree/v2/desktop/skills/setupvibe` (or `server/skills/setupvibe-server`) |
| `mcp [--list]` | `mcp` starts the stdio server; `--list` describes the tools, resources and prompts without opening the transport. `mcp install [--dry-run]` registers the server in Claude Code, Codex and OpenCode, skipping agents that are not installed |
| `doctor [--fix]` | Runtime checks plus SetupVibe findings: system and variant, containers publishing ports on every interface (remote variants), selected tools resolved from another manager first, a pending restart, the Hyper-V firewall of WSL and the component store health (DISM `CheckHealth`) on Windows, init, failing and outdated items, PHP built without JPEG, WebP or FreeType in GD (`php-gd`), `~/.local/bin`, shell block, PATH and SetupVibe 1 leftovers (`~/.local/go`, `~/.rbenv`, Linuxbrew, `~/.npm-global`, NodeSource). `--fix` applies the safe fixes: folders, data directory mode, the rebuild of a PHP with incomplete GD (`mise install --force` with the entry `env`, then `memory_limit = 2G` in `conf.d/php.ini`) and the shell block, converting a SetupVibe 1 shell file first when one is present. `--repair-windows` (elevated PowerShell) runs `DISM /RestoreHealth` and then `sfc /scannow`; `init` on Windows shows the health check as a warning |
| `config export [file]` | Answers file with the selection and Git identity, read by `config import` and by `auto --config`; `profile: "none"` is an empty base, so `only` and its requirements drive the plan |
| `config import <file>` | Installs the items and Git identity of an exported file |
| `upgrade [--check] [--channel]` | Replaces the compiled binary with the newest release of its channel after checking SHA256SUMS and, when cosign is in PATH, the keyless Sigstore signature of SHA256SUMS against the v2 release workflow; a signature that does not match stops the upgrade |
| `report [--output file]` | Markdown report for a GitHub issue: system, doctor, items, external apps, last run and latest log events, with secrets masked |
| `migrate [--dry-run] [--remove-legacy items]` | Moves a SetupVibe 1 machine to SetupVibe 2: converts `.zshrc` and `.tmux.conf` keeping the personal lines in the `.local` files, replaces the Omarchy block, keeps `ssh_copy_id` as a shortcut and removes the duplicates you confirm. See `migration.md` |
| `self uninstall --yes [--keep-data] [--items]` | Removes the shell blocks, the SetupVibe sudo rule, the binary and the SetupVibe state. Backups of the user's files, Portainer data and SetupVibe 1 leftovers stay. `--items` also removes the selected user-space items |
| `ssh copy-id <user@host>` | Appends your public key to the remote `authorized_keys` once, with safe modes. The key travels on stdin, never in the command line. `--password-stdin` answers the password prompt with sshpass |

The current user's name comes from `id -un`: Bun can report "unknown" when
USER is not set, and `runuser` keeps USER=root in the auto user phase.
