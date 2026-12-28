# Configuring the Linux edition

This guide shows where `settings.json` lives on the Linux edition, precedence order, every key of the edition, the most used `SETUPVIBE_*` variables and how to configure the web service and MCP server.

## Where `settings.json` lives and precedence

Preferences live in `~/.setupvibe/settings.json` (or `$SETUPVIBE_HOME/settings.json`). The saved edition is stored in `~/.setupvibe/edition.json` and the encrypted vault in `~/.setupvibe/credentials.enc`.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--port`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key in `~/.setupvibe/settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../linux/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```bash
setupvibe linux config path
setupvibe linux config list
setupvibe linux config get tui.theme
setupvibe linux config set tui.theme terminal
setupvibe linux config set service.host 127.0.0.1
setupvibe linux config unset service.host
```

Reference: [`config list`](../../../../linux/docs/en/cli.md#bin-config-list), [`config get`](../../../../linux/docs/en/cli.md#bin-config-get), [`config set`](../../../../linux/docs/en/cli.md#bin-config-set), [`config unset`](../../../../linux/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors (`NO_COLOR=1` always disables). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe linux tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 palettes shared between the TUI and web interface. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controls whether `shell apply` writes agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Listen address for `service run`. Use `127.0.0.1` when exposing only locally or via Tailscale. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | TCP port for the HTTP service (1 to 65535). | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Comma-separated absolute directories measured by the service every 10 minutes. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../linux/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the Linux edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `~/.setupvibe/` with another state directory. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for the installer and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_LANG` | Embedded documentation language (`pt-BR` or `en`). |
| `SETUPVIBE_PROFILE` | Profile used by `auto` (`essencial`, `none`). |
| `SETUPVIBE_ONLY` | Comma-separated item IDs to include in `auto`. |
| `SETUPVIBE_EXCLUDE` | Comma-separated item IDs to exclude from `auto`. |
| `SETUPVIBE_CACHE_DIR` | Local cache directory for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for HTTPS downloads. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 31 variables is in [environment variables](../../../../linux/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The Linux edition includes service mode (`service`) and both stdio and HTTP MCP servers.

```bash
setupvibe linux service install --dry-run
setupvibe linux service status
setupvibe linux tailscale panel on --dry-run
setupvibe linux mcp install --dry-run
```

Reference: [`service install`](../../../../linux/docs/en/cli.md#bin-service-install), [`tailscale panel on`](../../../../linux/docs/en/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../../linux/docs/en/cli.md#bin-mcp-install), [service account and permissions](../../../../linux/docs/en/configuration.md#service-account-and-permissions), [MCP tools](../../../../linux/docs/en/mcp.md).

## Common configuration tasks

### Switch the release channel

1. Check the latest version on the `beta` channel:

   ```bash
   setupvibe linux upgrade --channel beta --check
   ```

2. Export `SETUPVIBE_CHANNEL=beta` in your shell or pass `--channel beta` to `upgrade`.

### Change TUI theme and palette

1. Pick the brightness (`night`, `day` or `terminal`) and palette:

   ```bash
   setupvibe linux config set tui.theme terminal
   setupvibe linux config set tui.palette marinho
   ```

2. Open `setupvibe linux tui` to inspect.

### Configure the web service on localhost with a PIN

1. Bind to loopback and install the systemd unit:

   ```bash
   setupvibe linux config set service.host 127.0.0.1
   setupvibe linux config set service.port 7373
   setupvibe linux service install --dry-run
   setupvibe linux service install
   ```

2. Open the URL printed by `setupvibe linux service url`, create the 6-digit PIN in the web interface using the initial setup code printed on first startup, and expose it via `setupvibe linux tailscale panel on` if you want remote access.

Back to [Linux edition](README.md) or the [main documentation](../../README.md).
