# SetupVibe 2 for macOS

The macOS edition prepares a Mac for development with a single binary. It checks and installs the native system kit (Command Line Tools, Git, Zsh, mise, Starship, Homebrew and the Tailscale app), installs the inventory of languages, tools and AI agents and keeps the shell configured. It runs on macOS 12 or later, on Intel and Apple Silicon, in the session account, never as root.

## Install

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- macos
```

The installer writes the binary to `~/.local/bin`, removes the quarantine attribute and checks `SHA256SUMS`. Then:

```bash
setupvibe macos init --dry-run          # shows what the kit is missing
setupvibe macos init --allow-elevation  # installs Command Line Tools, Homebrew and Tailscale
setupvibe macos auto --profile essencial --dry-run
setupvibe edition set macos             # drops the prefix on the next runs
setupvibe                               # opens the TUI
```

## Manuals

| File | Content |
| --- | --- |
| [cli.md](cli.md) | every command, with syntax, options, output, effects, permissions, refusals, limits and examples |
| [tui.md](tui.md) | terminal interface modules and the keys of each one |
| [mcp.md](mcp.md) | MCP server tools, resources and prompt |
| [configuration.md](configuration.md) | state files, `settings.json` keys, vault and `SETUPVIBE_*` variables |
| [exit-codes.md](exit-codes.md) | what each exit code means on a Mac and what to do |
| [troubleshooting.md](troubleshooting.md) | common macOS problems and how to solve them |
| [migration.md](migration.md) | how to move from SetupVibe 1 or an earlier SetupVibe 2 build to the macOS edition |

The binary carries the same content: `setupvibe macos --skill` or `setupvibe macos docs <topic>`.

## What changes from the shared base

- `init`, `doctor` and `ssh` are native to macOS: units with a probe and a repair, without creating accounts or sudo rules.
- There is no `user`, `security` or `qemu`. The account is the session one; accounts and firewall stay in System Settings.
- The other commands come from the shared development base, the same as the Linux and Remote editions. [cli.md](cli.md) records the options that have no effect on a Mac.

## Limits

Command Line Tools dialogs, system extension approval, Tailscale sign-in and the behavior of each terminal are only confirmed on a real Mac.
