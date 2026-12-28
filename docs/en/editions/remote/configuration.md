# Configuring the Remote edition

This guide shows where Remote edition settings live, how to use the `config` group, the practical effect of every `settings.json` key, the most used `SETUPVIBE_*` variables and how to set up the web service and MCP server.

## Where `settings.json` lives and precedence

SetupVibe stores preferences in `~/.setupvibe/settings.json` (or `$SETUPVIBE_HOME/settings.json` when `SETUPVIBE_HOME` is set). The saved default edition lives in `~/.setupvibe/edition.json` and encrypted secrets in `~/.setupvibe/credentials.enc`.

When the same setting appears in more than one place, precedence runs from highest to lowest:

1. Command-line option (for example `--json` or `--port`).
2. `SETUPVIBE_*` environment variable (for example `SETUPVIBE_HOME` or `NO_COLOR=1`).
3. Key stored in `~/.setupvibe/settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../remote/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```bash
setupvibe remote config path
setupvibe remote config list
setupvibe remote config get tui.theme
setupvibe remote config set tui.theme terminal
setupvibe remote config set service.host 127.0.0.1
setupvibe remote config unset service.host
```

`config list` prints all keys with their effective values; `config unset` removes the key from the file and restores the default. Reference: [`config list`](../../../../remote/docs/en/cli.md#config-list), [`config get`](../../../../remote/docs/en/cli.md#config-get), [`config set`](../../../../remote/docs/en/cli.md#config-set), [`config unset`](../../../../remote/docs/en/cli.md#config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets whether commands output plain text (`text`) or JSON (`json`) without `--json`. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors in text output (`NO_COLOR=1` always disables). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Chooses the tab opened by `setupvibe remote tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (also toggled with `L`). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI; `false` uses plain symbols compatible with any SSH terminal. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches TUI brightness between `night`, `day` and `terminal` (native terminal colors). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 color palettes shared between the TUI and web interface. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controls whether `shell apply` writes the agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Listen address for `service run`. Use `127.0.0.1` when exposing only through Tailscale or a reverse proxy. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | TCP port used by `service run` and `service install` (1 to 65535). | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Comma-separated absolute paths whose disk usage the service measures every 10 minutes. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../remote/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the Remote edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `~/.setupvibe/` with another state and config directory. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for installers and `upgrade`. |
| `SETUPVIBE_VERSION` | Pins an exact version in the installer (without the `v` prefix). |
| `SETUPVIBE_LANG` | Picks `pt-BR` or `en` for embedded docs (`--skill` and `docs`). |
| `SETUPVIBE_USER` | Work account name created or reused by `init` and `auto`. |
| `SETUPVIBE_SSH_KEY` | Path to the SSH public key authorized for the work account. |
| `SETUPVIBE_PROFILE` | Profile used by `auto` (`essencial`, `remoto`, `none`). |
| `SETUPVIBE_CACHE_DIR` | Local cache directory for downloads verified by SHA-256. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate for HTTPS downloads behind a proxy. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |

The full list of 31 variables is in [environment variables](../../../../remote/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The Remote edition includes the HTTP service (web panel, API and MCP over HTTP) and the stdio MCP server.

- **Install and start the service:** `service install` writes the systemd unit `/etc/systemd/system/setupvibe.service`. On first startup, the log prints a one-time setup code to create the 6-digit PIN in the web interface.
- **Publish on your tailnet:** `tailscale panel on` exposes the panel under the machine's Tailscale hostname with managed HTTPS and no public port.
- **MCP over stdio:** run `setupvibe remote mcp` locally or over non-TTY SSH (`ssh -T dev@vps /usr/local/bin/setupvibe remote mcp`), or register it automatically in agents with `setupvibe remote mcp install`.

```bash
setupvibe remote service install --dry-run
setupvibe remote service status
setupvibe remote service url
setupvibe remote tailscale panel on --dry-run
setupvibe remote mcp install --dry-run
```

Reference: [`service install`](../../../../remote/docs/en/cli.md#service-install), [`tailscale panel on`](../../../../remote/docs/en/cli.md#tailscale-panel-on), [`mcp install`](../../../../remote/docs/en/cli.md#mcp-install), [service account and permissions](../../../../remote/docs/en/configuration.md#service-account-and-permissions), [MCP tools](../../../../remote/docs/en/mcp.md).

## Common configuration tasks

### Switch the release channel

1. Check the latest version on the target channel without changing the binary:

   ```bash
   setupvibe remote upgrade --channel beta --check
   ```

2. To keep the channel across runs, export `SETUPVIBE_CHANNEL=beta` in your shell or pass `--channel beta` to `upgrade`.

### Switch the TUI theme and icons for a plain SSH terminal

1. Use native terminal colors and disable Nerd Font icons if your local font lacks extra glyphs:

   ```bash
   setupvibe remote config set tui.theme terminal
   setupvibe remote config set tui.icons false
   ```

2. Open `setupvibe remote tui` to verify rendering.

### Configure the web service restricted to Tailscale

1. Bind the service to loopback and pick the port:

   ```bash
   setupvibe remote config set service.host 127.0.0.1
   setupvibe remote config set service.port 7373
   ```

2. Install the service and check the address and initial PIN setup code:

   ```bash
   setupvibe remote service install --dry-run
   setupvibe remote service install
   setupvibe remote service status
   ```

3. Expose the panel on your tailnet with `setupvibe remote tailscale panel on` and finish setting the 6-digit PIN in the web interface. To change the PIN later, run `setupvibe remote service reset-pin`.

Back to [Remote edition](README.md) or the [main documentation](../../README.md).
