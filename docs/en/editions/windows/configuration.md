# Configuring the Windows edition

This guide explains where `settings.json` lives on Windows, precedence order, every key of the edition, the most used `SETUPVIBE_*` variables and how to configure the MCP server.

## Where `settings.json` lives and precedence

On Windows, preferences live in `%USERPROFILE%\.setupvibe\settings.json` (or `$env:SETUPVIBE_HOME\settings.json`). The saved edition is stored in `%USERPROFILE%\.setupvibe\edition.json` and the encrypted vault in `%USERPROFILE%\.setupvibe\credentials.enc`.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--no-color`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key in `%USERPROFILE%\.setupvibe\settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../platforms/windows/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```powershell
setupvibe windows config path
setupvibe windows config list
setupvibe windows config get tui.theme
setupvibe windows config set tui.theme day
setupvibe windows config set tui.icons false
setupvibe windows config unset tui.theme
```

Reference: [`config list`](../../../../platforms/windows/docs/en/cli.md#bin-config-list), [`config get`](../../../../platforms/windows/docs/en/cli.md#bin-config-get), [`config set`](../../../../platforms/windows/docs/en/cli.md#bin-config-set), [`config unset`](../../../../platforms/windows/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors in PowerShell (`NO_COLOR=1` always disables). | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe windows tui` (`overview`, `inventory`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`). | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols when the terminal font lacks icons). | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 TUI color palettes. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Shared schema key; the Windows edition has no `shell` group. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Shared schema key; the Windows edition has no `service` group. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | Shared schema key; the Windows edition has no `service` group. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Shared schema key; the Windows edition has no `service` group. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../platforms/windows/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the Windows edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `%USERPROFILE%\.setupvibe\` with another state folder. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for `install.ps1` and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_INSTALL_DRY_RUN` | With `1`, `install.ps1` prints the plan without writing the binary. |
| `SETUPVIBE_LANG` | Embedded documentation language (`pt-BR` or `en`). |
| `SETUPVIBE_ONLY` | Comma-separated item IDs to include in `auto`. |
| `SETUPVIBE_EXCLUDE` | Comma-separated item IDs to exclude from `auto`. |
| `SETUPVIBE_CACHE_DIR` | Local cache folder for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for downloads behind a proxy. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 29 variables is in [environment variables](../../../../platforms/windows/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The Windows edition does not include service mode (`service`). To connect AI agents (Claude Code, Codex or OpenCode) on Windows, use the stdio MCP server:

```powershell
setupvibe windows mcp install --dry-run
setupvibe windows mcp install
setupvibe windows mcp --list
```

Reference: [`mcp`](../../../../platforms/windows/docs/en/cli.md#bin-mcp), [`mcp install`](../../../../platforms/windows/docs/en/cli.md#bin-mcp-install), [MCP tools](../../../../platforms/windows/docs/en/mcp.md).

## Common configuration tasks

### Switch the release channel in PowerShell

1. Check the latest version on the `beta` channel:

   ```powershell
   setupvibe windows upgrade --channel beta --check
   ```

2. To use the channel in the installer or current PowerShell session, set `$env:SETUPVIBE_CHANNEL = 'beta'`.

### Open the TUI directly on the WSL distros screen

1. Set `tui.initialTab` to `wsl`:

   ```powershell
   setupvibe windows config set tui.initialTab wsl
   ```

2. Run `setupvibe windows tui` to land straight on the distros list.

### Disable Nerd Font icons in classic PowerShell

1. If icons render as boxes in your terminal font, switch to plain symbols and native terminal colors:

   ```powershell
   setupvibe windows config set tui.icons false
   setupvibe windows config set tui.theme terminal
   ```

2. Reopen `setupvibe windows tui`.

Back to [Windows edition](README.md) or the [main documentation](../../README.md).
