# Omarchy edition

The `omarchy` edition adds SetupVibe development tools, the Promovaweb pack and Debian VMs on QEMU on top of an Omarchy workstation, preserving the distribution's native shell, prompt, Tmux, Docker and `mise` setup.

## Who it is for and supported systems

- Users running Omarchy on Arch Linux x64 who want an additive SetupVibe layer without overwriting distribution defaults.
- Supported systems: Omarchy on Arch Linux x64, detected by `/usr/share/omarchy` and `/etc/os-release` with `ID=omarchy`, `ID=arch` or `ID_LIKE` containing `arch`.

## What it installs and manages

The Omarchy catalog contains 65 items organized into 10 kits:

- **Base and isolated runtimes:** [mise](../../items/system/mise.md) (isolated folder `~/.setupvibe/omarchy/mise`), [PHP](../../items/languages/php.md), [Composer](../../items/languages/composer.md), [Laravel CLI](../../items/languages/laravel-installer.md), [Node.js](../../items/languages/node.md), [pnpm](../../items/languages/pnpm.md), [Ruby](../../items/languages/ruby.md) and the [Base](../../kits/base.md), [Laravel PHP](../../kits/laravel-php.md), [JavaScript](../../kits/javascript.md) and [Ruby](../../kits/ruby.md) kits.
- **Agents, networking and utilities:** [Tailscale](../../items/network/tailscale.md), [Claude Code](../../items/ai/claude-code.md), [Codex](../../items/ai/codex.md), [OpenCode](../../items/ai/opencode.md) and the [AI](../../kits/ai.md), [DevOps](../../kits/devops.md), [Network](../../kits/network.md), [Documents](../../kits/documents.md) and [Promovaweb](../../kits/promovaweb.md) kits.
- **Promovaweb pack (`pack`):** menu shortcuts, theme, wallpaper, bar plugin and tmux extension with backup and restore.
- **Virtualization (`qemu`):** verified Debian ISO download, persistent-disk VMs and provisioning of the [Remote edition](../remote/README.md) inside the VM.
- **Service and management:** accounts (`user`), Tailscale (`tailscale`), [Proxmox VE](../../concepts/proxmox.md) servers (`proxmox`), [Ansible](../../concepts/ansible.md) projects (`ansible`), HTTP service with web panel and MCP (`service`, `mcp`, `skill`).

## What it refuses

- Plain Arch Linux without `/usr/share/omarchy`, non-Arch systems or non-x64 architectures (exit code 11, `UNSUPPORTED_SYSTEM`). For plain Arch or pacman derivatives, use the [Linux edition](../linux/README.md).
- Running as root (exit code 12, `ROOT`). Use your regular account.
- The Omarchy edition never overwrites regular files already in `~/.local/bin` and has no `migrate` command.

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough with isolated `mise`, `omarchy.exposePhp`, Promovaweb pack and QEMU VMs. |
| [Configuration](configuration.md) | `settings.json`, every edition key (including `omarchy.exposePhp`), `SETUPVIBE_*`, web service and MCP. |
| [Daily use](daily-use.md) | Updating, checking, removing items/packs/VMs, backup and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe omarchy --skill`) live in [omarchy/docs/en/README.md](../../../../omarchy/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
