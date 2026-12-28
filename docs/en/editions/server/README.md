# Server edition

The `server` edition provisions and maintains application servers and Docker Swarm cluster nodes on Ubuntu or Debian, with root execution allowed, work account creation, reversible security hardening, Tailscale and the web service.

## Who it is for and supported systems

- Operators provisioning Linux servers (for example, a VPS on StayCloud) for production workloads or Docker Swarm clusters.
- Supported systems: Ubuntu 24.04 or later and Debian 12 or later, x64 or arm64.

## What it installs and manages

The lean Server catalog contains 45 items organized into 8 kits:

- **Base, shell and monitoring:** [mise](../../items/system/mise.md), [Git](../../items/system/git.md), [Zsh](../../items/shell/zsh.md), [tmux](../../items/shell/tmux.md), [ctop](../../items/devops/ctop.md), [LazyDocker](../../items/devops/lazydocker.md) and the [Base kit](../../kits/base.md).
- **Containers, security and networking:** [Docker](../../items/devops/docker.md), [Portainer](../../items/devops/portainer.md), [PM2](../../items/devops/pm2.md), [UFW](../../items/security/ufw.md), [Fail2ban](../../items/security/fail2ban.md), [Unattended Upgrades](../../items/security/unattended-upgrades.md), [Time Sync](../../items/security/time-sync.md), [Tailscale](../../items/network/tailscale.md) and the [DevOps](../../kits/devops.md), [Security](../../kits/security.md) and [Network](../../kits/network.md) kits.
- **Runtimes and automation:** [Node.js](../../items/languages/node.md), [Python](../../items/languages/python.md), [Claude Code](../../items/ai/claude-code.md), [Codex](../../items/ai/codex.md) and the [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [AI](../../kits/ai.md) and [Documents](../../kits/documents.md) kits.
- **Server operations:** work account creation (`--user`, `user`), security module (`security`), Docker Swarm cluster (`swarm`), [Proxmox VE](../../concepts/proxmox.md) servers (`proxmox`), [Ansible](../../concepts/ansible.md) projects (`ansible`), HTTP service with web panel and MCP (`service`, `mcp`).

## What it refuses

- Systems outside Ubuntu 24.04+ or Debian 12+ (exit code 11, `UNSUPPORTED_SYSTEM`). For desktop Linux, use the [Linux edition](../linux/README.md); for SSH development workstations, the [Remote edition](../remote/README.md).
- Applying the security module on a machine with a graphical session without explicit confirmation (`--confirm-security`).
- Server is the only edition where every command accepts running as `root`.

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough running as root, security module and Docker Swarm. |
| [Configuration](configuration.md) | `settings.json`, every edition key, `SETUPVIBE_*` variables (including `SETUPVIBE_SWARM_*`), web service and MCP. |
| [Daily use](daily-use.md) | Updating, checking, removing items, backup, SetupVibe 1 migration and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe server --skill`) live in [server/docs/en/README.md](../../../../server/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
