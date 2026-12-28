# macOS edition

The `macos` edition prepares an Intel or Apple Silicon Mac for local development, adopting Command Line Tools and Homebrew while managing languages via `mise`, Zsh configuration, SSH keys and terminal tools under the session account.

## Who it is for and supported systems

- Developers working locally on a Mac.
- Supported systems: macOS 12 (Monterey) or later, on Intel (`x64`) and Apple Silicon (`arm64`).

## What it installs and manages

The macOS catalog contains 86 items organized into 12 kits:

- **Base and shell:** [mise](../../items/system/mise.md), [Git](../../items/system/git.md), [Zsh](../../items/shell/zsh.md), [Starship](../../items/shell/starship.md), [tmux](../../items/shell/tmux.md) and the [Base kit](../../kits/base.md).
- **Languages and frameworks:** [Node.js](../../items/languages/node.md), [PHP](../../items/languages/php.md), [Composer](../../items/languages/composer.md), [Laravel CLI](../../items/languages/laravel-installer.md), [Python](../../items/languages/python.md), [Go](../../items/languages/go.md), [Rust](../../items/languages/rust.md), [Ruby](../../items/languages/ruby.md) and the [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) and [Ruby](../../kits/ruby.md) kits.
- **Agents, networking and utilities:** [Tailscale](../../items/network/tailscale.md), [Claude Code](../../items/ai/claude-code.md), [Codex](../../items/ai/codex.md), [OpenCode](../../items/ai/opencode.md) and the [AI](../../kits/ai.md), [DevOps](../../kits/devops.md), [Network](../../kits/network.md), [Documents](../../kits/documents.md) and [Promovaweb](../../kits/promovaweb.md) kits.
- **Server access:** [Ansible](../../concepts/ansible.md) projects (`ansible`), SSH key creation and testing (`ssh key create`, `ssh copy-id`, `ssh test`) and stdio MCP integration (`mcp`, `skill`).

## What it refuses

- Any system outside macOS 12+ (exit code 11, `UNSUPPORTED_SYSTEM`). On desktop Linux, use the [Linux edition](../linux/README.md); on Linux VPSes, the [Remote edition](../remote/README.md); on Windows, the [Windows edition](../windows/README.md).
- Running as root (exit code 12, `ROOT`). Use your regular session account.
- Steps requiring elevation without `--allow-elevation` (exit code 13).
- The macOS edition does not include the web service (`service`) or Linux user management (`user`).

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough with Command Line Tools, Homebrew, `mise` and shell setup on a Mac. |
| [Configuration](configuration.md) | `settings.json`, every edition key, `SETUPVIBE_*` variables and the MCP server. |
| [Daily use](daily-use.md) | Updating, checking, removing items, backup, migration and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe macos --skill`) live in [platforms/macos/docs/en/README.md](../../../../platforms/macos/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
