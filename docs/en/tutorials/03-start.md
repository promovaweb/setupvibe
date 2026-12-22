# Start and use it day to day

This tutorial walks through the daily use of SetupVibe 2: open the TUI, run a
command from the CLI with and without `--json`, register the MCP in an agent
and, in the editions with a service, bring up the web interface, create the
first access and stop the service. At the end, you also change the color theme
from the web and from the TUI.

## What you will get

- open the TUI and move through the modules;
- run a command and read the output as text and as JSON;
- register the MCP server in Claude Code, Codex or OpenCode;
- bring up the web service, sign in with the setup code and the PIN and check
  the addresses;
- install the service as a systemd unit and stop the process;
- pick one of the 21 color themes.

## Before you start

- the SetupVibe 2 binary installed, as in the
  [01-install](01-install.md) tutorial;
- the machine edition chosen, or the prefix in every command;
- an interactive terminal for the TUI;
- for the service, a Remote, Linux, Omarchy or Server edition, a free port and,
  if you will reach it over Tailscale, `tailscale` connected.

`service run` runs under your account. `service install` writes a systemd unit
and uses `sudo`. You do not need root for the TUI, the CLI or the MCP.

## 1. Open the TUI

In a real terminal, the binary with no arguments opens the TUI at Home:

```bash
setupvibe
```

To open straight into an edition, pass the prefix:

```bash
setupvibe linux
```

The screen shows one card per module, the summary of each and the next-step
bar. On a fresh install, the next step is finishing `init`.

![Linux TUI Home with the module cards](../../images/tui/en/linux-inicio.png)

The keys that are enough in the first session:

| Key | Action |
| --- | --- |
| `1` to `9` and `0` | opens the module with that number |
| `←` `→` `↑` `↓` | moves between the Home cards |
| `Enter` | opens the selected card |
| `Esc` | goes back to Home; on Home, exits |
| `P` | opens the color theme picker |
| `T` | toggles dark and light |
| `L` | toggles the language |
| `E` | opens the edition picker |
| `?` | shows the full key list |
| `q` | exits |

Outside a terminal, the binary prints the help and exits with 2. The explicit
`setupvibe linux tui` command without a TTY exits with 8, `NO_TTY`.

## 2. Run a command from the CLI

The CLI uses the same grammar in every edition. To check the selected items:

```bash
setupvibe linux check
```

```text
✓ node v24.22.3
✓ pandoc pandoc 3.1.11.1 Features: -server +lua
✓ weasyprint WeasyPrint version 62.3
…
```

Each line starts with `✓` when the item passes the check. The command changes
nothing and answers with exit code 0 when everything matches and 10 when an
item fails.

The same query in JSON comes out in the envelope a script reads:

```bash
setupvibe linux check --json
```

```json
{
  "ok": true,
  "command": "setupvibe check",
  "data": {
    "system": "debian",
    "results": [
      {
        "id": "node",
        "status": "ok",
        "output": "v24.22.3",
        "expected": "v24.22.3"
      }
    ]
  }
}
```

The `data.results` field carries the other items. With `--json`, an error also
comes out as JSON, in the shape `{ "ok": false, "command": "...", "error": ... }`.
The exit code is still the main answer: read the number and the envelope.

## 3. Wire the MCP into an agent

The MCP server runs inside the same executable over stdio. `mcp install`
registers that server in the clients it finds on the machine. Start with the
plan:

```bash
setupvibe linux mcp install --dry-run
```

```text
- codex: not installed
- opencode: not installed
mcp-install (dry run)

1. Add the SetupVibe MCP server to Claude Code (user scope)
   $ /home/luizeof/.local/bin/claude mcp add --scope user setupvibe -- setupvibe linux mcp
   skipped when: /home/luizeof/.local/bin/claude mcp get setupvibe
```

The plan shows the command for each client it finds and the condition that
skips the step on a second run. To apply it:

```bash
setupvibe linux mcp install
```

The server stays registered with the active edition, such as
`setupvibe linux mcp`. To see the tools it exposes:

```bash
setupvibe linux mcp --list
```

```text
MCP server setupvibe v2.0.0-dev.100

Tools:
  about  Version, executable, runtime, platform and credits of the binary.
  exit_codes  Process exit-code table.
  skill  Embedded documentation, whole or by topic.
  config_list  Every settings.json key with its effective value.
  …
```

A client that already knows the command can also start the server directly:

```bash
setupvibe linux mcp
```

In this mode, the process speaks only the protocol on stdout and writes the
diagnostics to stderr. It stays open until the client closes it.

## 4. Bring up the web service

The service exists in the Remote, Linux, Omarchy and Server editions. It keeps
an HTTP server, measures the system every minute and stores seven days of
history. The default address is `0.0.0.0:7373`.

### In the foreground

```bash
setupvibe linux service run
```

```text
SetupVibe setup code: <code>  (open the web interface, type it and choose the 6-digit PIN)
{"time":"2026-12-07T19:09:06.652Z","event":"auth","source":"auth","message":"No account yet: the setup code is shown on the terminal of the machine.","name":"setup_pending"}
{"time":"2026-12-07T19:09:06.658Z","event":"start","message":"Service listening on 0.0.0.0:7373."}
SetupVibe service listening on 0.0.0.0:7373. Stop it with Ctrl+C.
```

The JSON lines are the service log, which also lands in
`~/.setupvibe/logs/service.log`. The first line brings the setup code, used on
the first access.

To choose the address and the port:

```bash
setupvibe linux service run --host 127.0.0.1 --port 7641
```

`--host` and `--port` beat the `service.host` and `service.port` keys for that
run. The final line switches to the chosen address.

To listen only on the tailnet, use the IPv4 address Tailscale gave the machine:

```bash
setupvibe linux service run --host "$(tailscale ip -4)"
```

The `tailscale ip -4` command prints the machine's IPv4 on the tailnet. The
service starts accepting connections on that address, without opening the port
on the local network.

### First access

Open in the browser the address the service listens on. With no account, any
page leads to `/setup`.

![First run screen with the terminal code, the six-digit PIN and the permissions](../../images/web/primeira-execucao.png)

1. Copy the code `service run` showed. `service status` repeats the code on the
   `Account` line. The code proves you have access to the machine's terminal,
   and a wrong entry counts against the attempt limit.
2. Pick a PIN of exactly 6 digits and confirm it. The service refuses a weak
   PIN, such as six equal digits, runs like `123456` and `654321`, and common
   PINs.
3. Turn on or leave off the API and Docker permissions. The API accepts calls
   with the key at `/api/v1`; the browser session works without it. Docker lets
   the service open the socket to read and change containers.
4. Use **Create account**. The account is written, the code is erased and the
   session opens.

A second attempt to create an account receives `409 already_configured`. When
you forget the PIN, change it from the machine's terminal:

```bash
printf '%s\n' "$NEW_PIN" | setupvibe linux service reset-pin --pin-stdin
```

```text
✓ New PIN saved. 1 session ended. Sign in again in the web interface.
```

### As a systemd unit

See the plan before writing:

```bash
setupvibe linux service install --dry-run
```

```text
service install (dry run)

Unit: /etc/systemd/system/setupvibe.service
…
4. Enable and start setupvibe.service
   $ sudo systemctl enable --now setupvibe.service
```

To apply it, repeat without `--dry-run`. `--yes` skips the confirmation. The
unit uses the account that ran the command, or root in the Server edition, and
carries no secret. Outside the Server edition, the steps use `sudo -n`; if sudo
asks for a password in a run without a terminal, the command exits with 13,
`SUDO_PASSWORD`.

### Check the state and the addresses

```bash
setupvibe linux service status
```

```text
Service

  Unit             not installed
  Process          running (PID 3506605)
  Address          0.0.0.0:7373 (in use)
  Last collection  2026-12-07T19:10:00.000Z
  Account          not created; setup code <code>
  Entry            open
  API              off
  Docker access    off
  API key          none
  MCP URL          off
  Executable       2.0.0-dev.100
```

`Address` ends with `(in use)` when the running service recorded the address.
With the service stopped, the line reads the `service.host` and `service.port`
keys and says the service is not running.

```bash
setupvibe linux service url
```

```text
http://<local-network-ip>:7373  ens18
http://<tailscale-ip>:7373  tailscale0  Tailscale
```

The second line shows up marked as `Tailscale`. Use one of these addresses in
the browser or in the API client. The output ends with the `API` and `OpenAPI`
lines, pointing at `/api-docs` and `/api/v1/openapi.json`.

### Stop the service

In the foreground, `Ctrl+C` or SIGTERM stop the service and write the database.
On the systemd unit:

```bash
sudo systemctl stop setupvibe.service
```

To stop and remove the unit, use `setupvibe linux service uninstall`.
`service.db`, the account and the keys stay in the data folder.

## 5. Pick the color theme

SetupVibe has 21 color themes. The default is `marinho`. The color theme is
independent of the dark, light or system mode.

| Id | Name | Idea |
| --- | --- | --- |
| `marinho` | Navy | Default. Deep navy, slate and lime. |
| `petroleo` | Petrol | The previous theme, kept for existing users. |
| `marca` | SetupVibe | The official colors from the brand/ folder. |
| `monocromo` | Monochrome | High contrast, without an accent hue. |
| `ambar` | Amber | Warm amber phosphor monitor. |
| `fosforo` | Phosphor | Classic green phosphor terminal. |
| `floresta` | Forest | Deep forest green with sand. |
| `oceano` | Ocean | Deep ocean teal with coral. |
| `ameixa` | Plum | Dark plum with rose. |
| `vinho` | Wine | Burgundy with gold. |
| `cobre` | Copper | Warm charcoal with copper. |
| `promovaweb` | Promovaweb | Official Promovaweb brand colors, deep petrol and turquoise. |
| `tokyonight` | Tokyo Night | The classic SetupVibe TUI palette, in night and Tokyo Day modes. |
| `indigo` | Indigo | Deep slate with electric indigo. |
| `ametista` | Amethyst | Dark stone with mineral violet. |
| `carmim` | Crimson | Dark obsidian with crimson red. |
| `brasa` | Ember | Forge charcoal with vivid orange. |
| `farol` | Beacon | Dark basalt with signal yellow. |
| `fucsia` | Fuchsia | Cool night with vivid magenta. |
| `jade` | Jade | Green slate with mineral jade. |
| `linho` | Linen | Warm cream paper with olive and a light sidebar, crafted for light mode. |

On the web, open **Settings** and then **Appearance**, at the address
`/settings/appearance`, and pick the theme. The choice holds for the machine and
also appears in the TUI.

In the TUI, press `P` on any screen. The picker opens at the active theme; use
`↑` and `↓` or `j` and `k`, confirm with `Enter` and close with `Esc`. On the
Service screen, the `c` key opens the same picker. The choice lands in
`tui.palette` in `settings.json`.

From the CLI:

```bash
setupvibe linux config set tui.palette oceano
setupvibe linux config get tui.palette
```

```text
oceano
```

To change only the brightness, without touching the color theme:

```bash
setupvibe linux config set tui.theme day
```

The values of `tui.theme` are `night`, `day` and `terminal`. `night` is the
default. The web keeps the mode in the browser; the color theme and the mode do
not overwrite each other.

## How to check it worked

Run the four queries:

```bash
setupvibe linux check --json
setupvibe linux mcp --list
setupvibe linux service status
setupvibe linux config get tui.palette
```

You should see `"ok": true` in the `check` JSON, the MCP tool list, the service
state with the address and the theme you chose.

## Common problems

| Output | Cause | What to do |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` off `PATH` | open a new terminal or add the folder to `PATH` |
| exit code 8, `NO_TTY` | `tui` without an interactive terminal | open a real terminal or use the CLI |
| `Cannot listen on 0.0.0.0:7373: the port is in use.` | another instance or another process on the port | stop the other instance or use `--port` |
| `error This PIN is too easy to guess: avoid six equal digits, runs like 123456 or 654321 and common PINs. Nothing changed. [2 USAGE]` | weak PIN in `service reset-pin` | choose another six-digit PIN |
| `409 already_configured` | the service account already exists | sign in with the PIN instead of creating the account |
| `423 login_locked` | twenty wrong PINs in one hour | wait 15 minutes or run `service reset-pin` on the terminal |
| `service` does not exist | the edition has no service | use Remote, Linux, Omarchy or Server |

## Where to go next

The chapter [The TUI](../../user/04-a-tui.md) details each module, the mouse and
the language. The chapter [AI agents and MCP](../../user/08-agentes-e-mcp.md)
shows the tools per edition and the configuration in the clients. The chapter
[Service, web, API and MCP over HTTP](../../user/12-servico-web-api-e-mcp.md)
covers the web interface, the API at `/api/v1`, the MCP over HTTP and the access
protection.

For the installation and the first item set, go back to
[01-install](01-install.md). To update later, use [02-update](02-update.md).
