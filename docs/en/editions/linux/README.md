# Linux edition

The `linux` edition prepares a desktop Linux workstation with a graphical session, managing languages via `mise`, Zsh configuration, terminal tools, an optional security module, Tailscale and the web service.

## Who it is for and supported systems

- Developers working locally on a Linux desktop computer.
- Supported systems: Ubuntu 24.04+ and Debian 12+ (x64 or arm64); LMDE 6+, Linux Mint 22+ and Zorin 18+; the Arch family with `pacman` (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) and Universal Blue with Homebrew (Bluefin, Aurora, Bazzite) on x64.

## What it installs and manages

The Linux edition catalog contains 85 items organized into 12 kits:

- **Base and shell:** [mise](../../items/system/mise.md), [Git](../../items/system/git.md), [Zsh](../../items/shell/zsh.md), [Starship](../../items/shell/starship.md), [tmux](../../items/shell/tmux.md) and the [Base kit](../../kits/base.md).
- **Languages and frameworks:** [Node.js](../../items/languages/node.md), [PHP](../../items/languages/php.md), [Composer](../../items/languages/composer.md), [Laravel CLI](../../items/languages/laravel-installer.md), [Python](../../items/languages/python.md), [Go](../../items/languages/go.md), [Rust](../../items/languages/rust.md), [Ruby](../../items/languages/ruby.md) and the [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) and [Ruby](../../kits/ruby.md) kits.
- **Agents, security and operations:** [Docker](../../items/devops/docker.md), [Tailscale](../../items/network/tailscale.md), [UFW](../../items/security/ufw.md), [Fail2ban](../../items/security/fail2ban.md), [Claude Code](../../items/ai/claude-code.md), [Codex](../../items/ai/codex.md), [OpenCode](../../items/ai/opencode.md) and the [AI](../../kits/ai.md), [DevOps](../../kits/devops.md), [Network](../../kits/network.md), [Security](../../kits/security.md) and [Documents](../../kits/documents.md) kits.
- **Machine management:** Linux accounts (`user`), reversible security (`security`), Tailscale (`tailscale`), [Proxmox VE](../../concepts/proxmox.md) servers (`proxmox`), [Ansible](../../concepts/ansible.md) projects (`ansible`), HTTP service with web panel and MCP (`service`, `mcp`, `skill`).

## What it refuses

- macOS, Windows, WSL, Omarchy and headless Linux machines (exit code 11, `UNSUPPORTED_SYSTEM`), naming the matching edition: [macOS](../macos/README.md), [Windows](../windows/README.md), [Remote](../remote/README.md) (for VPSes or inside WSL), [Omarchy](../omarchy/README.md) or [Server](../server/README.md).
- Running as root (exit code 12, `ROOT`). Use your regular account.
- Running without an explicit or saved edition (exit code 15, `EDITION_REQUIRED`).

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough for Debian/Ubuntu, Arch and Universal Blue workstations. |
| [Configuration](configuration.md) | `settings.json`, every edition key, `SETUPVIBE_*` variables, web service and MCP. |
| [Daily use](daily-use.md) | Updating, checking, removing items, backup, SetupVibe 1 migration and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe linux --skill`) live in [linux/docs/en/README.md](../../../../linux/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
