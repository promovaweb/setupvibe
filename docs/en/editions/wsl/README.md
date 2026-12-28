# WSL edition

The `wsl` edition runs on the Windows 11 host in PowerShell to enable WSL 2, create or adopt Debian distributions, manage their lifecycle and provision the [Remote edition](../remote/README.md) inside the distro.

## Who it is for and supported systems

- Developers on Windows 11 who want a full Linux environment inside a Debian distribution on WSL 2.
- Supported systems: Windows 11 x64 clients, build 22621 or later, with firmware virtualization enabled.

## What it installs and manages

The `wsl` edition catalog has 1 item on the Windows host ([WSL](../../items/system/wsl.md)) and no Linux stack kits (the 12 Linux kits are installed inside Debian via the [Remote edition](../remote/README.md)):

- **WSL 2 base:** enables Windows features and creates or adopts the `Debian` distro (`init`).
- **Distro lifecycle:** list, create, start, stop, open shell, export to `.tar`, import and remove distros (`distro list`, `distro install`, `distro start`, `distro stop`, `distro shell`, `distro export`, `distro import`, `distro remove`).
- **Remote provisioning:** `distro provision` verifies that the guest is Debian 12 or 13, installs `/usr/local/bin/setupvibe` matching the host version and runs `setupvibe remote init`.
- **Diagnostics and agents:** `doctor`, `check`, a 6-module TUI (Logs, Tailscale, System, About, WSL and Ansible) and the stdio MCP server (`mcp`).

## What it refuses

- Windows Server, 32-bit Windows, Windows on ARM, builds older than 22621, Linux and macOS (exit code 11, `UNSUPPORTED_SYSTEM`).
- Linux stack commands (`auto`, `install`, `update`, `remove`, `skill`, `shell`, `user`): they exit with 2 (`USAGE`) and point to the matching `setupvibe remote <command>` inside the distro.
- `distro provision` on guests other than Debian 12 or 13 on x64 or arm64 (exit code 11).
- The `wsl` edition does not include service mode (`service`). For the native Windows kit (Git, Node.js, PowerShell), use the [Windows edition](../windows/README.md).

## Pages in this folder

| Page | What it covers |
| --- | --- |
| [Installation](installation.md) | Numbered walkthrough to enable WSL 2, create Debian, provision Remote and verify the environment. |
| [Configuration](configuration.md) | `settings.json`, state in `~/.setupvibe/editions/wsl/`, every edition key, `SETUPVIBE_*` variables and MCP. |
| [Daily use](daily-use.md) | Updating the binary, distro management, export/import and common issues. |

## Complete reference

The eight reference topics embedded in the binary (`setupvibe wsl --skill`) live in [platforms/wsl/docs/en/README.md](../../../../platforms/wsl/docs/en/README.md).

Back to [Edition guides](../README.md) or the [main documentation](../../README.md).
