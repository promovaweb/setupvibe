# Windows edition

The `windows` edition prepares Windows 11 with SetupVibe's native kit for working on Windows itself, managing SSH keys and installing the Promovaweb CLIs with native Windows support.

## Who it is for and supported systems

- Users on Windows 11 who want a lean native kit built on WinGet and PowerShell.
- Supported systems: Windows 11 x64 clients, build 22621 or later.

## What it installs and manages

The native Windows catalog contains 17 items (without Linux stack kits, which live inside Debian via the [WSL edition](../wsl/README.md) and the [Remote edition](../remote/README.md)):

- **Base and native terminal:** [Windows Essentials](../../items/terminal/windows-essentials.md), [PowerShell](../../items/system/powershell.md), [OpenSSH Client](../../items/system/openssh-client.md), [Git](../../items/system/git.md) and [WSL](../../items/system/wsl.md).
- **Runtime and networking:** [Node.js](../../items/languages/node.md), [TypeScript](../../items/languages/typescript.md) and [Tailscale](../../items/network/tailscale.md).
- **Promovaweb CLIs:** [ClickUpfy](../../items/promovaweb/clickupfy.md), [Specsfy](../../items/promovaweb/specsfy.md), [Astrofy](../../items/promovaweb/astrofy.md), [Designfy](../../items/promovaweb/designfy.md), [Discordfy](../../items/promovaweb/discordfy.md), [Ebookfy](../../items/promovaweb/ebookfy.md), [Inboundfy](../../items/promovaweb/inboundfy.md), [MVPFy](../../items/promovaweb/mvpfy.md) and [Pagespeedfy](../../items/promovaweb/pagespeedfy.md).
- **Access and diagnostics:** SSH keys (`ssh`), Windows component repair via DISM/SFC (`doctor --repair-windows`), the WSL distros screen in the TUI and the stdio MCP server (`mcp`, `skill`).

## What it refuses

- Windows Server, 32-bit Windows, Windows on ARM and builds older than 22621 (exit code 11, `UNSUPPORTED_SYSTEM`).
- Linux and macOS (exit code 11, `UNSUPPORTED_SYSTEM`). Use the [Linux edition](../linux/README.md), [Remote edition](../remote/README.md) or [macOS edition](../macos/README.md).
- Steps requiring administrator elevation without `--allow-elevation` (exit code 13).
- `update` and `remove` are not yet implemented for the Windows catalog (exit code 11, naming the package provider: WinGet, Chocolatey, Windows capability or npm).
- The Windows edition does not include the `bundle`, `shell`, `service` or `user` groups.

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered PowerShell walkthrough with `install.ps1`, WinGet, `--allow-elevation` and `PATH`. |
| [Configuration](configuration.md) | `settings.json`, every edition key, `SETUPVIBE_*` variables and the MCP server. |
| [Daily use](daily-use.md) | Updating the binary, checks, Windows repair, removal limits and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe windows --skill`) live in [platforms/windows/docs/en/README.md](../../../../platforms/windows/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
