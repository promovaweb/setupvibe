# Remote edition

The `remote` edition prepares a headless Debian or Ubuntu VPS, VM or WSL 2 guest for SSH development, with languages managed by `mise`, shell configuration, Tailscale and an optional web service.

## Who it is for and supported systems

- Developers working over SSH on a VPS (for example, on StayCloud) or a local VM on WSL 2 or QEMU.
- Supported systems: Debian 12 or later and Ubuntu 24.04 or later, x64 or arm64, without a graphical session.

## What it installs and manages

The Remote catalog contains 88 items (the Linux development catalog plus remote helpers such as `linger` and `swap`), organized into 12 kits:

- **Base and shell:** [mise](../../items/system/mise.md), [Git](../../items/system/git.md), [Zsh](../../items/shell/zsh.md), [Starship](../../items/shell/starship.md), [tmux](../../items/shell/tmux.md) and the [Base kit](../../kits/base.md).
- **Languages and frameworks:** [Node.js](../../items/languages/node.md), [PHP](../../items/languages/php.md), [Composer](../../items/languages/composer.md), [Laravel CLI](../../items/languages/laravel-installer.md), [Python](../../items/languages/python.md), [Go](../../items/languages/go.md), [Rust](../../items/languages/rust.md), [Ruby](../../items/languages/ruby.md) and the [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) and [Ruby](../../kits/ruby.md) kits.
- **Networking, agents and operations:** [Tailscale](../../items/network/tailscale.md), [Docker](../../items/devops/docker.md), [Claude Code](../../items/ai/claude-code.md), [Codex](../../items/ai/codex.md), [OpenCode](../../items/ai/opencode.md) and the [AI](../../kits/ai.md), [DevOps](../../kits/devops.md), [Network](../../kits/network.md), [Documents](../../kits/documents.md) and [Promovaweb](../../kits/promovaweb.md) kits.
- **Machine management:** Linux accounts (`user`), private Tailscale networking and routes (`tailscale`), [Proxmox VE](../../concepts/proxmox.md) servers (`proxmox`), [Ansible](../../concepts/ansible.md) projects (`ansible`), HTTP service with web panel and MCP (`service`) and AI agents (`mcp`, `skill`).

## What it refuses

- Systems outside Debian 12+ or Ubuntu 24.04+, or machines with a graphical session (exit code 11, `UNSUPPORTED_SYSTEM`). For desktop Linux, use the [Linux edition](../linux/README.md); for macOS, the [macOS edition](../macos/README.md); for Windows, the [Windows edition](../windows/README.md); for Docker Swarm servers, the [Server edition](../server/README.md).
- Running as root for any command other than `remote init` (exit code 12, `ROOT`).
- Running without an explicit or saved edition (exit code 15, `EDITION_REQUIRED`).

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough from a clean VPS to an SSH-ready machine, with a work account and Tailscale. |
| [Configuration](configuration.md) | `settings.json`, every edition key, `SETUPVIBE_*` variables, web service and MCP. |
| [Daily use](daily-use.md) | Updating, checking, removing items, backup, migration and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe remote --skill`) live in [remote/docs/en/README.md](../../../../remote/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
