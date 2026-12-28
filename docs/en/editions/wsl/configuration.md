# Configuring the WSL edition

This guide shows where `settings.json` and WSL edition state live, precedence order, every key of the edition, the most used `SETUPVIBE_*` variables and how to configure the MCP server on the Windows host.

## Where `settings.json` lives and precedence

Shared preferences live in `%USERPROFILE%\.setupvibe\settings.json` (or `$env:SETUPVIBE_HOME\settings.json`). The `wsl` edition keeps its own distro state in `%USERPROFILE%\.setupvibe\editions\wsl\`, separate from other editions.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--no-color`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key stored in `%USERPROFILE%\.setupvibe\settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../platforms/wsl/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```powershell
setupvibe wsl config path
setupvibe wsl config list
setupvibe wsl config get tui.initialTab
setupvibe wsl config set tui.initialTab wsl
setupvibe wsl config set tui.theme terminal
setupvibe wsl config unset tui.theme
```

Reference: [`config list`](../../../../platforms/wsl/docs/en/cli.md#bin-config-list), [`config get`](../../../../platforms/wsl/docs/en/cli.md#bin-config-get), [`config set`](../../../../platforms/wsl/docs/en/cli.md#bin-config-set), [`config unset`](../../../../platforms/wsl/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors in PowerShell (`NO_COLOR=1` always disables). | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe wsl tui` (`wsl` accepts `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` and `ansible`). | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols). | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 TUI color palettes. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Shared schema key; configure shell aliases inside the distro with `setupvibe remote`. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Shared schema key; the `wsl` edition has no `service` group. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | Shared schema key; the `wsl` edition has no `service` group. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Shared schema key; the `wsl` edition has no `service` group. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../platforms/wsl/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the WSL edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `%USERPROFILE%\.setupvibe\` with another state folder. |
| `SETUPVIBE_EDITION` | Sets the edition in the installer (`wsl`). |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for the installer and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_INSTALL_DRY_RUN` | With `1`, `install.ps1` previews the plan without writing the binary. |
| `SETUPVIBE_LANG` | Embedded documentation language (`pt-BR` or `en`). |
| `SETUPVIBE_CACHE_DIR` | Local cache folder for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for downloads behind a proxy. |
| `SETUPVIBE_ICONS` | Overrides Nerd Font icon rendering in the TUI. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 15 variables is in [environment variables](../../../../platforms/wsl/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The `wsl` edition does not include service mode (`service`). To expose the web service for the Linux environment, configure it inside the Debian distro following the [Remote configuration guide](../remote/configuration.md). On the Windows host, connect AI agents via the stdio MCP server:

```powershell
setupvibe wsl mcp install --dry-run
setupvibe wsl mcp install
setupvibe wsl mcp --list
```

Reference: [`mcp`](../../../../platforms/wsl/docs/en/cli.md#bin-mcp), [`mcp install`](../../../../platforms/wsl/docs/en/cli.md#bin-mcp-install), [MCP tools](../../../../platforms/wsl/docs/en/mcp.md).

## Common configuration tasks

### Open the TUI directly on the distros list

1. Set `tui.initialTab` to `wsl`:

   ```powershell
   setupvibe wsl config set tui.initialTab wsl
   ```

2. Run `setupvibe wsl tui` to jump straight to the distros panel.

### Switch the binary release channel

1. Check the latest version on the `beta` channel:

   ```powershell
   setupvibe wsl upgrade --channel beta --check
   ```

2. To install or upgrade from `beta`, set `$env:SETUPVIBE_CHANNEL = 'beta'` or pass `--channel beta` to `upgrade`.

### Adjust TUI theme and language

1. Change language or brightness with `config set`:

   ```powershell
   setupvibe wsl config set tui.language en
   setupvibe wsl config set tui.theme day
   ```

2. Reopen `setupvibe wsl tui` (or press `L` inside the TUI to toggle language).

Back to [WSL edition](README.md) or the [main documentation](../../README.md).
