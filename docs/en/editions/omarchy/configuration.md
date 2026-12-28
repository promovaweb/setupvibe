# Configuring the Omarchy edition

This guide explains where `settings.json` lives on Omarchy, precedence order, every key of the edition (highlighting `omarchy.exposePhp`), the most used `SETUPVIBE_*` variables and how to configure the web service and MCP.

## Where `settings.json` lives and precedence

Preferences live in `~/.setupvibe/settings.json` (or `$SETUPVIBE_HOME/settings.json`). The edition's isolated `mise` lives in `~/.setupvibe/omarchy/mise`, without touching Omarchy's own `mise` configuration.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--port`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key in `~/.setupvibe/settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../omarchy/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```bash
setupvibe omarchy config path
setupvibe omarchy config list
setupvibe omarchy config get omarchy.exposePhp
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy config set tui.theme terminal
setupvibe omarchy config unset tui.theme
```

Reference: [`config list`](../../../../omarchy/docs/en/cli.md#bin-config-list), [`config get`](../../../../omarchy/docs/en/cli.md#bin-config-get), [`config set`](../../../../omarchy/docs/en/cli.md#bin-config-set), [`config unset`](../../../../omarchy/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors (`NO_COLOR=1` always disables). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe omarchy tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `qemu`, `about`, `ansible`). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 palettes shared between the TUI and web interface. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controls whether `shell apply` writes agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`) to the `~/.bashrc` block. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | When `true`, creates symlinks for `php`, `composer` and `laravel` from the isolated `mise` into `~/.local/bin`; when `false`, removes those symlinks to preserve another system PHP. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Listen address for `service run` (use `127.0.0.1` when exposing only through Tailscale). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | TCP port for the HTTP service (1 to 65535). | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Comma-separated absolute directories measured by the service every 10 minutes. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../omarchy/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the Omarchy edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `~/.setupvibe/` with another state directory. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for the installer and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_LANG` | Embedded documentation language (`pt-BR` or `en`). |
| `SETUPVIBE_PROFILE` | Profile used by `auto` (`essencial`, `remoto`, `none`). |
| `SETUPVIBE_ONLY` | Comma-separated item IDs to include in `auto`. |
| `SETUPVIBE_EXCLUDE` | Comma-separated item IDs to exclude from `auto`. |
| `SETUPVIBE_CACHE_DIR` | Local cache directory for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for HTTPS downloads. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 31 variables is in [environment variables](../../../../omarchy/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The Omarchy edition includes service mode (`service`) and both stdio and HTTP MCP servers.

```bash
setupvibe omarchy service install --dry-run
setupvibe omarchy service status
setupvibe omarchy tailscale panel on --dry-run
setupvibe omarchy mcp install --dry-run
```

Reference: [`service install`](../../../../omarchy/docs/en/cli.md#bin-service-install), [`tailscale panel on`](../../../../omarchy/docs/en/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../../omarchy/docs/en/cli.md#bin-mcp-install), [service account and permissions](../../../../omarchy/docs/en/configuration.md#service-account-and-permissions), [MCP tools](../../../../omarchy/docs/en/mcp.md).

## Common configuration tasks

### Toggle SetupVibe's PHP on Omarchy

1. To stop exposing the isolated PHP and keep the system PHP on `PATH`:

   ```bash
   setupvibe omarchy config set omarchy.exposePhp false
   setupvibe omarchy install php
   setupvibe omarchy install laravel-installer
   ```

2. To expose `php`, `composer` and `laravel` in `~/.local/bin` again:

   ```bash
   setupvibe omarchy config set omarchy.exposePhp true
   setupvibe omarchy install php
   setupvibe omarchy install laravel-installer
   ```

3. Verify which binary responds with `which php` and `setupvibe omarchy doctor`.

### Match the TUI theme to Omarchy's terminal theme

1. Enable the `terminal` theme so the TUI follows your active Omarchy palette:

   ```bash
   setupvibe omarchy config set tui.theme terminal
   ```

2. Open `setupvibe omarchy tui` to inspect.

### Configure the web service for localhost or Tailscale only

1. Bind to loopback and install the service:

   ```bash
   setupvibe omarchy config set service.host 127.0.0.1
   setupvibe omarchy config set service.port 7373
   setupvibe omarchy service install --dry-run
   setupvibe omarchy service install
   ```

2. Open the URL printed by `setupvibe omarchy service url` (or expose it with `setupvibe omarchy tailscale panel on`) and set the 6-digit PIN using the initial setup code from the log.

Back to [Omarchy edition](README.md) or the [main documentation](../../README.md).
