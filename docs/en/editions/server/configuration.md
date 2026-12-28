# Configuring the Server edition

This guide shows where `settings.json` lives on the Server edition, precedence order, every key of the edition, the most used `SETUPVIBE_*` variables (including Swarm automation) and how to configure the web service and MCP.

## Where `settings.json` lives and precedence

Preferences live in `~/.setupvibe/settings.json` for the account running the binary (or `$SETUPVIBE_HOME/settings.json`). The saved edition is stored in `~/.setupvibe/edition.json` and the encrypted vault in `~/.setupvibe/credentials.enc`.

Precedence runs from highest to lowest:

1. Command-line option (`--json`, `--port`).
2. `SETUPVIBE_*` environment variable (or `NO_COLOR=1`).
3. Key in `~/.setupvibe/settings.json`.
4. Schema default (`SETTINGS_SCHEMA`).

Reference: [files in `~/.setupvibe/`](../../../../server/docs/en/configuration.md#files-in-setupvibe).

## Using `config list`, `get`, `set` and `unset`

```bash
setupvibe server config path
setupvibe server config list
setupvibe server config get service.port
setupvibe server config set service.host 127.0.0.1
setupvibe server config set service.directories /var/lib/docker,/srv/apps
setupvibe server config unset service.directories
```

Reference: [`config list`](../../../../server/docs/en/cli.md#bin-config-list), [`config get`](../../../../server/docs/en/cli.md#bin-config-get), [`config set`](../../../../server/docs/en/cli.md#bin-config-set), [`config unset`](../../../../server/docs/en/cli.md#bin-config-unset).

## Keys in `settings.json`

| Key | Default | Practical effect | Reference |
| --- | --- | --- | --- |
| `output.format` | `text` | Sets default CLI output between `text` and `json`. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `output.colors` | `true` | Enables or disables ANSI colors (`NO_COLOR=1` always disables). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Picks the initial tab of `setupvibe server tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Switches TUI language between `pt-BR` and `en` (key `L`). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.icons` | `true` | Uses Nerd Font icons in the TUI (`false` switches to plain symbols for basic SSH sessions). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Enables or disables mouse clicks and scrolling in the TUI. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.theme` | `night` | Switches between `night`, `day` and `terminal`. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Picks one of the 21 palettes shared between the TUI and web interface. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controls whether `shell apply` writes agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Shared schema key; only takes effect on the Omarchy edition. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Listen address for `service run`. On internet-facing servers, prefer `127.0.0.1` behind Tailscale or a reverse proxy. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `service.port` | `7373` | TCP port for the HTTP service (1 to 65535). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `service.directories` | `""` | Comma-separated absolute directories measured by the service every 10 minutes (for example `/var/lib/docker,/srv`). | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Reserved field; SetupVibe does not send telemetry. | [`settings.json`](../../../../server/docs/en/configuration.md#settingsjson) |

## Most used `SETUPVIBE_*` variables

| Variable | Effect on the Server edition |
| --- | --- |
| `SETUPVIBE_HOME` | Replaces `~/.setupvibe/` with another state directory. |
| `SETUPVIBE_CHANNEL` | Sets the release channel (`stable` or `beta`) for the installer and `upgrade`. |
| `SETUPVIBE_USER` | Work account name created by `auto` when running as root. |
| `SETUPVIBE_SSH_KEY` | SSH public key authorized on the work account. |
| `SETUPVIBE_TIMEZONE` | Timezone applied by `security apply` (for example `America/Sao_Paulo`). |
| `SETUPVIBE_REBOOT` | With `1`, lets `auto` reboot and resume when a reboot is pending. |
| `SETUPVIBE_SWARM_MANAGER` | Initializes the node as a Docker Swarm manager in `auto`. |
| `SETUPVIBE_SWARM_TOKEN` | Swarm worker join token without exposing it on the command line. |
| `SETUPVIBE_SWARM_ADVERTISE_ADDR` | Manager address and port (`IP:2377`) for Swarm. |
| `SETUPVIBE_SWARM_ENCRYPTED` | Enables encrypted overlay networking in Swarm. |

The full list of 31 variables is in [environment variables](../../../../server/docs/en/configuration.md#environment-variables).

## Web service and MCP server

The Server edition includes the HTTP service (web panel, API, system and Docker metrics, and MCP over HTTP) and the stdio MCP server.

```bash
setupvibe server service install --dry-run
setupvibe server service status
setupvibe server tailscale panel on --dry-run
setupvibe server mcp install --dry-run
```

Reference: [`service install`](../../../../server/docs/en/cli.md#bin-service-install), [`tailscale panel on`](../../../../server/docs/en/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../../server/docs/en/cli.md#bin-mcp-install), [service account and permissions](../../../../server/docs/en/configuration.md#service-account-and-permissions), [MCP tools](../../../../server/docs/en/mcp.md).

## Common configuration tasks

### Configure the web service without opening a public port on the VPS

1. Bind the HTTP server to loopback and configure monitored directories:

   ```bash
   setupvibe server config set service.host 127.0.0.1
   setupvibe server config set service.port 7373
   setupvibe server config set service.directories /var/lib/docker
   ```

2. Install the systemd unit and check the initial PIN setup code:

   ```bash
   setupvibe server service install --dry-run
   setupvibe server service install
   setupvibe server service status
   ```

3. Expose the panel on your tailnet with `setupvibe server tailscale panel on`, create the 6-digit PIN in the web interface, and enable the API and Docker socket access in the panel only if needed.

### Switch the release channel

1. Check the `beta` channel without modifying the binary:

   ```bash
   setupvibe server upgrade --channel beta --check
   ```

2. Use `SETUPVIBE_CHANNEL=beta` or `--channel beta` when running `upgrade`.

### Adjust the TUI for an SSH terminal without Nerd Fonts

1. Disable Nerd Font icons and use native terminal colors:

   ```bash
   setupvibe server config set tui.icons false
   setupvibe server config set tui.theme terminal
   ```

2. Open `setupvibe server tui` to verify.

Back to [Server edition](README.md) or the [main documentation](../../README.md).
