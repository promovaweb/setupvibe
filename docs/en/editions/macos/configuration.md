# Configuring the macOS edition

This guide explains where `settings.json` lives on macOS, precedence order, every key of the edition, the most used `SETUPVIBE_*` variables and how to configure the MCP server.

## Where `settings.json` lives and precedence

Preferences live in `~/.setupvibe/settings.json` (or `$SETUPVIBE_HOME/settings.json`). The saved default edition is stored in `~/.setupvibe/edition.json` and the encrypted vault in `~/.setupvibe/credentials.enc`.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--no-color`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key in `~/.setupvibe/settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../platforms/macos/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```bash
setupvibe macos config path
setupvibe macos config list
setupvibe macos config get tui.palette
setupvibe macos config set tui.theme day
setupvibe macos config set shell.agentAliases false
setupvibe macos config unset tui.theme
```

`config unset` removes the key from the file and restores the default. Reference: [`config list`](../../../../platforms/macos/docs/en/cli.md#bin-config-list), [`config get`](../../../../platforms/macos/docs/en/cli.md#bin-config-get), [`config set`](../../../../platforms/macos/docs/en/cli.md#bin-config-set), [`config unset`](../../../../platforms/macos/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors in terminal output (`NO_COLOR=1` always disables). | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe macos tui` (`overview`, `inventory`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols). | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse support in the TUI. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 TUI color palettes. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controls whether `shell apply` writes agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Shared schema key; the macOS edition has no `service` group. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | Shared schema key; the macOS edition has no `service` group. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Shared schema key; the macOS edition has no `service` group. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../platforms/macos/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the macOS edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `~/.setupvibe/` with another state directory. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for the installer and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_LANG` | Embedded documentation language (`pt-BR` or `en`). |
| `SETUPVIBE_PROFILE` | Profile used by `auto` (`essencial`, `none`). |
| `SETUPVIBE_ONLY` | Comma-separated item IDs to include in `auto`. |
| `SETUPVIBE_EXCLUDE` | Comma-separated item IDs to exclude from `auto`. |
| `SETUPVIBE_CACHE_DIR` | Local cache directory for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for downloads behind a proxy. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 31 variables is in [environment variables](../../../../platforms/macos/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The macOS edition does not include service mode (`service`). To connect AI agents (Claude Code, Codex or OpenCode) on your Mac, use the stdio MCP server:

```bash
setupvibe macos mcp install --dry-run
setupvibe macos mcp install
setupvibe macos mcp --list
```

Reference: [`mcp`](../../../../platforms/macos/docs/en/cli.md#bin-mcp), [`mcp install`](../../../../platforms/macos/docs/en/cli.md#bin-mcp-install), [MCP tools](../../../../platforms/macos/docs/en/mcp.md).

## Common configuration tasks

### Switch the release channel

1. Check the latest version on the `beta` channel without replacing the binary:

   ```bash
   setupvibe macos upgrade --channel beta --check
   ```

2. To keep the channel as default, export `SETUPVIBE_CHANNEL=beta` in `~/.zshrc` or pass `--channel beta` to `upgrade`.

### Switch the TUI to the light theme on macOS

1. Set `tui.theme` to `day` and pick a palette:

   ```bash
   setupvibe macos config set tui.theme day
   setupvibe macos config set tui.palette marinho
   ```

2. Open `setupvibe macos tui` to check contrast.

### Disable agent aliases in the shell

1. Turn off `shell.agentAliases` and reapply the managed block:

   ```bash
   setupvibe macos config set shell.agentAliases false
   setupvibe macos shell apply --dry-run
   setupvibe macos shell apply
   ```

2. Open a new Terminal tab to confirm the aliases are no longer loaded.

Back to [macOS edition](README.md) or the [main documentation](../../README.md).
