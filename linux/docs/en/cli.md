# CLI

The `{{bin}}` binary ships a TUI, a CLI and an MCP server in the same executable. This
manual covers the CLI: conventions, global options, the output format and
every command with arguments, options, effects, permissions, refusals and
examples. The generated reference that follows `--skill cli` repeats the same
command tree in a shorter form.

## Conventions

Use `setupvibe <edition> <command>` to choose the edition for that
invocation. Without an explicit edition, the CLI uses the saved edition
and reports it on stderr. Edition commands exit with code 15
(`EDITION_REQUIRED`) if neither is available. On Windows and macOS, with no saved edition, a command uses the native edition (`windows` or `macos`). Run
`setupvibe edition set <edition>` to save a choice. In the TUI, press `E` to
open the edition menu.

- `{{bin}} <command> [subcommand] [arguments] [options]`.
- Options accept `--key value` and `--key=value`. Short flags cannot be
  grouped (`-abc`).
- `--` ends option parsing; whatever comes after it is an argument. Use `--`
  before arguments that `skills` or another program must receive.
- Global options are valid in any position, before or after the command.
- With no arguments, in an interactive terminal, the binary opens the TUI.
  Without a TTY, it prints the help and exits with exit code 2.
- All data output goes to stdout. Warnings, progress and errors in text mode
  go to stderr.
- Names of commands, subcommands, options, arguments, keys and output fields
  are in English. Messages may be in English or Portuguese.
- Commands that install or remove items, create users, apply security, write the
  shell configuration, migrate the machine or configure agents accept
  `--dry-run`. The plan shows each step and each command without running
  anything.
- A credential value never comes in through an argument: `credentials set`
  reads it from stdin or the terminal. `auto` tokens have options for
  compatibility, but the recommended form is the environment variable, which
  the run log masks.

## Global options

| Option | Effect |
| --- | --- |
| `-h`, `--help` | Help for the current command. Exit code 0. |
| `-V`, `--version` | Prints `setupvibe <version>`. Exit code 0. |
| `--json` | JSON output with a stable envelope. Errors are also printed as JSON, to stdout. |
| `--skill [topic]` | Embedded documentation. Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`. |
| `--opencli` | OpenCLI 0.1 description of the command tree in JSON. |
| `--no-color` | Turns off ANSI colors. `NO_COLOR=1` has the same effect. |

The `docs` command accepts the same topics as `--skill` and
has `--lang` to choose the language.

## Text and JSON output

Text is the default when `output.format` in settings.json is `text`. With
`--json`, or with `output.format = json`, the output follows this envelope:

```json
{
  "ok": true,
  "command": "setupvibe config get",
  "data": { "key": "tui.theme", "value": "night" }
}
```

On error:

```json
{
  "ok": false,
  "command": "setupvibe credentials get",
  "error": {
    "code": 4,
    "name": "CREDENTIALS",
    "message": "Credential \"x\" not found.",
    "details": { "name": "x" }
  }
}
```

The process exit code is always the same as `error.code`. Read both: the
envelope for the message, the code for the failure class. The full table is in
[exit-codes.md](exit-codes.md).

`auto --json` adds one JSON line per run log event before the final envelope.
Consumers of that command read the last line with `ok` as the result and
treat the earlier ones as progress.

## How to read the command sections

Every command presents the same information in the same order: purpose,
syntax, arguments and options table, text output and the `data` of the
`--json` envelope, persistent effects, permissions, refusals with exit codes,
limits and five examples. The table uses `-` for what does not apply and
`flag` for an option without a value.

Commands that only group subcommands (`config`, `credentials`, `shell`,
`self`, `ssh`, `user` and `security`) print the help and exit with 2
when called without a subcommand. Their sections show the group purpose and
examples that combine the subcommands.

In the parameter tables, the Editions column uses one letter per edition: R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux) and S (Server). The default¹ column shows the value or the source consulted.

## Commands

### `setupvibe edition`

Show the saved edition for the current user.

#### Syntax

```bash
setupvibe edition
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Prints the saved edition. With `--json`, `data.edition` is the saved value
or `null` when no choice has been saved. An `edition.json` with a value
outside the seven editions, such as the `desktop` of an earlier SetupVibe 2
build, counts as no saved edition.

#### Persistent effects

Reads `~/.setupvibe/edition.json`.

#### Permissions

Requires read access to the user's state directory.

#### Refusals and exit codes

Exits with 0 when the state can be read, even with no saved edition.
Unreadable `~/.setupvibe/edition.json` or invalid JSON: `CONFIG` (3).

#### Limits

The `edition` field in `config.json` records the last initialization. The
saved preference lives in `edition.json`.

#### Examples

```bash
setupvibe edition
```

```bash
setupvibe edition --json
```

```bash
setupvibe edition --help
```

```bash
setupvibe edition --no-color
```

```bash
setupvibe edition --json --no-color
```

### `setupvibe edition set`

Show the previous edition and the inventory that the TUI and commands
without an edition will use. Then save the new preference.

#### Syntax

```bash
setupvibe edition set <edition> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition used by the TUI and by commands that omit the edition. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

With `--dry-run`, the command applies the same refusals, answers `data.dryRun: true` and does not write the file.

#### Output

Prints the planned change to stderr. In JSON, `data.previous` and
`data.edition` contain the previous and new choices.

#### Persistent effects

Writes `~/.setupvibe/edition.json` for the current user.

#### Permissions

Writes to the current account. As root, only Server can be saved. On
Windows, an elevated shell does not count as root.

#### Refusals and exit codes

Missing edition or one outside the list: `USAGE` (2). Edition incompatible
with the system, such as `remote` outside Debian or Ubuntu:
`UNSUPPORTED_SYSTEM` (11). As root, any edition other than `server` is refused
outside Windows: `ROOT` (12).

#### Limits

Existing tools and their configuration stay in place.

#### Examples

```bash
setupvibe edition set linux
```

```bash
setupvibe edition set server
```

```bash
setupvibe edition set omarchy
```

```bash
setupvibe edition set linux --json
```

```bash
setupvibe edition set server --json
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Opens the terminal interface on the Home, with one card per module: Inventory,
User, Doctor, Logs, Tailscale, System and About.

#### Syntax

```bash
{{bin}} tui [--tab <tab>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `proxmox`, `docker`, `service` | `tui.initialTab`, or `overview` | no | R, M, W, WS, O, L, S | Opens the TUI on this tab. Overrides `tui.initialTab` from `settings.json`. |

#### Output

Text: the interface. Nothing is printed on close. With `--json`,
the final envelope carries `data = { "closed": true }`.

#### Persistent effects

The first edition selection writes `edition.json`. The modules can write
`settings.json` and the state files when you change a preference or run an
action there.

#### Permissions

Requires a TTY on stdin and stdout. No sudo is needed.

#### Refusals and exit codes

Without a TTY: `NO_TTY` (8), with the hint to use
`--help`.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It is the same mode opened by `{{bin}}` with no arguments. `--tab`
overrides the preference for this run only.

#### Examples

```bash
{{bin}} tui   # opens the module set in tui.initialTab
```

```bash
{{bin}} tui --tab inventory   # starts on the Inventory module with the item and pinned version list
```

```bash
{{bin}} tui --tab machine   # starts on the System module with CPU, memory, disks and network
```

```bash
{{bin}} tui --tab doctor   # starts on the Doctor module with the machine diagnostics
```

```bash
{{bin}} tui --tab about   # starts on the About module with version, runtime and credits
```

### `{{bin}} system`

Shows the detected system, the machine variant, the update status and the
SetupVibe 1 leftovers.

#### Syntax

```bash
{{bin}} system [--no-update-check] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Skips the check for a new SetupVibe version. |

#### Output

Text: the `System` and `Update` tables. `data` carries `edition`,
`system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`,
`variant`, `distro` when present, `unsupportedReason` when present, `update` when
the check runs and `setupvibe1`. `update` carries `current`, `latest`, `minimum`, `changelog`,
`updateAvailable`, `updateRequired`, `checkedAt` and `source` (`network`,
`cache` or `offline`). The check uses the channel of `config set channel`; with no channel saved, a pre-release version (such as `2.0.0-dev.64`) checks the `beta` channel and a final version the `stable` one, so it never points at a version older than the installed one (spec 0043).

#### Persistent effects

The update check writes its six-hour cache to
`~/.setupvibe/state/update-check.json`. Nothing else changes.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11),
with the reason in the text and in `unsupportedReason`.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The network check has a short timeout and never interrupts the
command. Offline, `source` is `offline` and `latest` is absent.

#### Examples

```bash
{{bin}} system   # quick read of the system, the variant and the update status
```

```bash
{{bin}} system --no-update-check   # offline machine: skips the network check
```

```bash
{{bin}} system --json   # full data for an agent or script
```

```bash
{{bin}} system | grep SetupVibe   # checks for SetupVibe 1 leftovers
```

```bash
{{bin}} system --json | jq '.data.update.updateAvailable'   # only the update status
```

### `{{bin}} init`

Checks the requirements and installs the prerequisites: build dependencies
and mise. It also records the init and the first selection.

#### Syntax

```bash
{{bin}} init [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |
| `--skip-network-check` | – | flag | `false` | no | O, L, S | Internal. Skip the network and clock check. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: the requirements with ✓, ! or ✗ and the plan that ran.
`data` carries `system` and `checks`; in the plan, `dryRun` and `steps`; in the
run, `log` and `results`. Each result has `id`, `status`, `durationMs` and `message`
when present.

#### Persistent effects

Installs the `initOnly` items and mise. Writes
`config.json` with `edition`, `system`, `init` and, in a terminal, the Git
identity. Creates `selection.json`, when there is no selection yet, with the items that
already pass their check, marked `adopted`. Creates `~/.setupvibe/` with mode 0700 and a run log
in `logs/`.

#### Permissions

Refuses root. Uses sudo for system packages. It does not
require a TTY, but asks for the Git name and e-mail only when a terminal is
present.

#### Refusals and exit codes

Root: `ROOT` (12). Unsupported system:
`UNSUPPORTED_SYSTEM` (11). Less than 10 GB free (5 GB on Server):
`DISK_SPACE` (14). Network, locale or clock failure: `NETWORK_OR_API` (5). A
step failed: `PARTIAL` (10). sudo asks for a password without a terminal:
`SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

After init, `install`, `update` and the TUI actions that install
items work. Run init again when `doctor` reports a new prerequisite. The
hidden `--skip-network-check` option exists for tests, does not appear in
`--help` and does not replace a working network in real use.

#### Examples

```bash
{{bin}} init --dry-run   # shows requirements and commands without installing
```

```bash
{{bin}} init   # installs build dependencies and mise and records the init
```

```bash
{{bin}} init --json   # full result for a provisioning log
```

```bash
{{bin}} init --ca-file /etc/ssl/corp/ca.pem   # corporate network with its own CA
```

```bash
{{bin}} init --cache-dir /var/cache/setupvibe   # reuses downloads across runs
```

### `{{bin}} auto`

Installs everything without asking, for headless machines, provisioning and
agents. Answers come from options, `SETUPVIBE_*` variables or a `--config`
file.

#### Syntax

```bash
{{bin}} auto [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | text | `SETUPVIBE_USER` | no | R, O, L, S | Optional working user for root Server runs: created with sudo, then auto continues as that user. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the new Linux account password as one line from a pipe. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | no | R, O, L, S | SSH public key for the working user. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R, M, O, L, S | Git `user.name`. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R, M, O, L, S | Git `user.email`. |
| `--profile` `<name>` | – | text | `SETUPVIBE_PROFILE` / all items | no | R, M, W, O, L, S | Inventory profile; the whole inventory when omitted. |
| `--only` `<ids>` | – | text | `SETUPVIBE_ONLY` / `[]` | no | R, M, W, O, L, S | Comma-separated items to add. |
| `--exclude` `<ids>` | – | text | `SETUPVIBE_EXCLUDE` / `[]` | no | R, M, W, O, L, S | Comma-separated items to leave out. |
| `--tailscale-authkey` `<key>` | – | text | `TAILSCALE_AUTHKEY` | no | R, M, O, L, S | Tailscale auth key; prefer the `TAILSCALE_AUTHKEY` variable. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | no | R, O, L, S | kept for compatibility; Docker Swarm now initializes as manager by default unless `--join` is passed. |
| `--join` `<token>` | – | text | `SETUPVIBE_SWARM_TOKEN` | no | R, O, L, S | join a swarm; prefer `SETUPVIBE_SWARM_TOKEN`. |
| `--advertise-addr` `<address>` | – | text | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | no | R, O, L, S | Swarm advertise address, or the manager address with `--join`. Required with `--join` on Server. |
| `--timezone` `<zone>` | – | text | `SETUPVIBE_TIMEZONE` | no | R, M, O, L, S | Time zone, such as America/Sao_Paulo. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | no | R, M, O, L, S | Restart when needed and resume automatically. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | no | R, O, L, S | Keep the sudo rule without password created by auto. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | no | R, O, L, S | encrypt the traffic of the overlay network. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | no | R, M, O, L, S | Start PM2 and its saved apps at boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | no | R, M, O, L, S | Turn on Tailscale SSH after joining the tailnet. |
| `--config` `<file>` | – | text | – | no | R, M, W, O, L, S | Answers file in the `config export` format, without secrets. |
| `--plan` `<file>` | – | text | – | no | R, M, W, O, L, S | Write the plan as JSON to a file and exit without changes. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Print the plan without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--skip-network-check` | – | flag | `false` | no | R, M, O, L, S | Skips the network and clock check, for offline mirrors and caches; the downloads still need their sources. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: each step with ✓, - or ✗, the summary, the skipped parts and
the log path. `data` in the plan carries `dryRun`, `system`, `items`,
`skipped`, `security` and `steps`. During the run it carries `version`,
`finishedAt`, `log`, `system`, `items`, `skipped`, `security`, `results` and
`checks`. With `--json`, each run log event goes out as one JSON line before
the envelope.

#### Persistent effects

Installs items and prerequisites, configures the
shell, prompt and tmux, applies the security module when it fits, configures
Git, Tailscale and Swarm, writes `selection.json`, `last-run.json`,
`config.json`, `~/.config/mise/mise.lock` and the logs, and creates or removes
the passwordless sudo rule. With `--reboot`, it schedules the resume in a
systemd unit.

#### Permissions

On a graphical Linux machine, the Server security module asks for
confirmation. In automation or JSON mode, pass `--confirm-security` after
reviewing the plan. A refused prompt exits with code 130.

Linux and Omarchy require a regular user. As a regular user, it requires passwordless sudo. It
never asks for confirmation and works without a TTY.

#### Refusals and exit codes

Root on Linux or Omarchy: `ROOT` (12). sudo asks for
a password: `SUDO_PASSWORD` (13). Unsupported system:
`UNSUPPORTED_SYSTEM` (11). Not enough disk: `DISK_SPACE` (14). Network or
clock outside the expected range: `NETWORK_OR_API` (5). Items failed:
`PARTIAL` (10). Restart pending: `REBOOT_PENDING` (20). Another run holds the
lock: `LOCKED` (30). Invalid `--config` file: `USAGE` (2). Ctrl+C during the
run or a cancelled question: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A failed step does not stop the following ones; the closing text
lists what failed and what was skipped, security parts included. GUI items are
left out on headless machines. `--plan` writes the plan and exits without
changing anything. `--only` and `--exclude` do not replace dependencies: they
come in even when not named. In the `--config` file, `profile: "none"`, the
value written by `config export`, means an empty base: the `only` items and
their requirements come in. Without the `profile` field, the whole inventory
comes in.

#### Examples

```bash
{{bin}} auto --dry-run   # full plan without changing the machine
```

```bash
{{bin}} auto --profile essencial --dry-run
```

```bash
{{bin}} auto --profile essencial --exclude docker --json   # inventory slice with machine-readable output
```

```bash
{{bin}} auto --config setupvibe.json --reboot   # repeats another machine selection and resumes after a restart
```

```bash
{{bin}} auto --plan /tmp/plan.json   # writes the plan as JSON and exits without changes
```

### `{{bin}} list`

Shows the inventory with the status of each item on this machine.

#### Syntax

```bash
{{bin}} list [--category <id>] [--check] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | text | all | no | R, M, W, O, L, S | Shows only the given inventory category. |
| `--check` | – | flag | `false` | no | R, M, O, L, S | Also runs the check of each selected item. |

#### Output

Text: one section per category, with a marker, id, version and
status. `data` carries `system` and `items`, and each item carries `id`,
`name`, `category`, `version`, `default`, `status`, `elsewhere` when the copy
came from another manager and `check` with `--check`.

#### Persistent effects

None. `--check` runs the verify commands of the
selected items, without installing or removing.

#### Permissions

None. It does not require init.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The `other` status means a copy outside the mise folders; the path
appears next to it. `gui` marks a graphical item skipped on a headless
machine. `--check` verifies only items already selected.

#### Examples

```bash
{{bin}} list   # the whole inventory with each item status
```

```bash
{{bin}} list --category ai   # only the AI tools category
```

```bash
{{bin}} list --check   # status plus the check of the selected items
```

```bash
{{bin}} list --json   # full data for a panel or agent
```

```bash
{{bin}} list | grep outdated   # items whose pinned version changed
```

### `{{bin}} show`

Shows the sheet of one inventory item: long description, versions, install date, method, program, links, relations and bundles.

#### Syntax

```bash
{{bin}} show <item> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `<item>` | text | yes | Id of the item in the inventory of the edition, as in `{{bin}} list`. |

##### Options

Only the global options, such as `--json`.

#### Output

Text: the name and the long description, a table with status, pinned version, installed version, install date, method, program, site and documentation, and the sections Requires, Required by, Bundles and Command.
`data` carries `system` and `item`, with `id`, `name`, `category`, `categoryName`, `description`, `details`, `homepage`, `docs` when there is one, `status`, `method`, `version`, `versionPolicy`, `installed`, `elsewhere`, `installedAt`, `installedAtSource` (`selection`, `log` or `null`), `binary`, `requires`, `requiredBy`, `bundles`, `actions` and `command`.

#### Persistent effects

None. It reads the inventory, `selection.json` and the run logs; it does not install or remove.

#### Permissions

None. It does not require init.

#### Refusals and exit codes

Item outside the inventory of the edition: `NOT_FOUND` (6), with the hint to run `{{bin}} list`.

Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The install date comes from the record in `selection.json`; without it, from the last successful event of the item in the logs; without both, it shows as not recorded. `binary` is the path of the program in `PATH`, also searched in the mise folders and in `~/.local/bin`; a configuration item or one without its own program returns `null`.

#### Examples

```bash
{{bin}} show composer   # the whole sheet of the item
```

```bash
{{bin}} show docker --json   # the sheet in JSON for scripts
```

```bash
{{bin}} show node   # versions, method and path of the program
```

```bash
{{bin}} show jq   # what requires the item and the bundles that bring it
```

```bash
{{bin}} show claude-code --json   # the `installedAt` field in JSON
```

### `{{bin}} install`

Installs inventory items and their dependencies, or an app outside the
inventory with `--external`.

#### Syntax

```bash
{{bin}} install <items>... [options]
{{bin}} install --external <tool[@version]> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one mise tool with `--external` (tool or tool@version). |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, L, S | Install a mise tool that is not in the inventory; the version is pinned and recorded in `external.json`. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun`, `items` and `skipped` in the plan; `log` and `results`
in the run, with `checks` when a check fails. With
`--external`, it carries `tool` and `version`.

#### Persistent effects

Installs through the inventory method (APT, mise,
Git, verified archive, official installer, Composer or gem).
Updates `selection.json` with the version and status. With `--external`, it
writes the app to `external.json` and pins the resolved version.

#### Permissions

On a graphical Linux machine, the Server security module asks for
confirmation. In automation or JSON mode, pass `--confirm-security` after
reviewing the plan. A refused prompt exits with code 130.

Uses sudo when the method requires it. Requires a completed
init. Does not require a TTY.

#### Refusals and exit codes

Without init: `CONFIG` (3). Unknown item or
`--external` with more than one tool: `USAGE` (2). Tool unknown to mise:
`NOT_FOUND` (6). Unsupported system: `UNSUPPORTED_SYSTEM` (11). A step or a
check failed: `PARTIAL` (10). sudo asks for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An item that already passes its check is skipped unless `--force`.
Dependencies come in even when not named. A copy installed by another manager
is preserved and the warning shows its path. `--external` accepts one tool per
run.

#### Examples

```bash
{{bin}} install docker   # installs Docker and its dependencies
```

```bash
{{bin}} install go rust --dry-run   # shows the steps without installing
```

```bash
{{bin}} install --external terraform@1.13.4   # pins a tool outside the inventory
```

```bash
{{bin}} install docker --force   # reinstalls even when the current check passes
```

```bash
{{bin}} install node --cache-dir /var/cache/setupvibe --json   # reuses downloads and returns JSON
```

### `{{bin}} remove`

Removes inventory items, or an app installed with `install --external`.

#### Syntax

```bash
{{bin}} remove <items>... [options]
{{bin}} remove --external <tool> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one tool with `--external`. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, W, L, S | Remove an app installed outside the inventory. |
| `--include-native` | – | flag | `false` | no | R, M, W, O, L, S | Also remove packages installed by the system package manager. |
| `--force` | – | flag | `false` | no | R, M, W, O, L, S | Remove even when other selected items require it, or when init found the item on the machine before SetupVibe. |
| `--yes` | `-y` | flag | `false` | no | R, M, W, O, L, S | Do not ask for confirmation. Required to apply without an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and the refused items with the reason. `data`
carries `dryRun` and `refused` in the plan; `log` and `results` in the run.

#### Persistent effects

Removes what was installed in the user space and
updates `selection.json`. With `--external`, it removes the entry from
`external.json`. Native packages leave only with `--include-native`.

#### Permissions

Uses sudo for system packages. Asks for confirmation in a
terminal; without one, it requires `--yes`.

#### Refusals and exit codes

Without `--yes` and without a terminal: `USAGE`
(2). Negative answer or Ctrl+C: `INTERRUPTED` (130). Unknown item or a
selected dependent without `--force`: `USAGE` (2). Unknown external tool:
`NOT_FOUND` (6). A step failed: `PARTIAL` (10). Unsupported system:
`UNSUPPORTED_SYSTEM` (11). sudo asks for a password and none can be obtained:
`SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An item adopted by init stays on the machine unless `--force`. An
item required by another selected item does not leave without `--force`. An
item installed by init or shipped by the system is not removed; the reason
appears in the text. `--dry-run` shows the plan and skips the confirmation.

#### Examples

```bash
{{bin}} remove go --yes   # removes the Go installed by SetupVibe
```

```bash
{{bin}} remove docker --include-native --dry-run   # shows what would leave, including the system package
```

```bash
{{bin}} remove --external terraform --yes   # removes an app installed with install --external
```

```bash
{{bin}} remove node --force --yes   # removes even with another item depending on it
```

```bash
{{bin}} remove go rust --yes --json   # removes two items and returns JSON
```

### `{{bin}} update`

Updates the selected items whose pinned version changed in this SetupVibe
inventory.

#### Syntax

```bash
{{bin}} update [items...] [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text, one or more | every outdated item | no | R, M, W, O, L, S | IDs of the items to update; without them it updates every selected item whose pinned version changed. An ID already current or outside the selection is reported and skipped. The TUI and the web use this form with the marked items. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, W, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, W, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, W, O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: each item that changes, from which version to which, and the
steps. `data` carries `outdated`, with `id`, `from` and `to`, and, in the run, `log` and
`results`, with `checks` when a check fails.

#### Persistent effects

Reinstalls the outdated items and updates
`selection.json`. Writes a run log.

#### Permissions

On a graphical Linux machine, the Server security module asks for
confirmation. In automation or JSON mode, pass `--confirm-security` after
reviewing the plan. A refused prompt exits with code 130.

Requires a completed init. Uses sudo when the method
requires it.

#### Refusals and exit codes

Without init: `CONFIG` (3). Unsupported system:
`UNSUPPORTED_SYSTEM` (11). A step or check failed: `PARTIAL` (10). sudo asks
for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not query new versions on the internet: it compares the
selection with the inventory embedded in the binary. To update the binary, use
`upgrade`. Apps outside the inventory do not enter `update`.

#### Examples

```bash
{{bin}} update --dry-run   # shows which items would change version
```

```bash
{{bin}} update   # reinstalls the items whose pinned version changed
```

```bash
{{bin}} update --json   # lists from and to plus the result of each step
```

```bash
{{bin}} update --cache-dir /var/cache/setupvibe   # reuses downloads
```

```bash
{{bin}} update --dry-run | grep '↑'   # only the items that would be replaced
```

### `{{bin}} check`

Verifies that the selected items are installed with the pinned versions.

#### Syntax

```bash
{{bin}} check [items]... [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | `selection.json`, or the `essencial` profile | no | R, M, W, O, L, S | Ids of the items to check. Without ids, checks the selection. |

##### Options

None.

#### Output

Text: one line per item, with ✓ or ✗, the check output and the
expected version. `data` carries `system` and `results`, and each result
carries `id`, `status`, `output` and `expected`.

#### Persistent effects

None, apart from the status in `selection.json`: a checked item that passes
again changes from `fail` to `ok`, and the rest of the file stays as it is.
Otherwise, it only runs the verify commands.

#### Permissions

None beyond what the item itself requires.

#### Refusals and exit codes

Unknown item: `USAGE` (2). Item missing or on the
wrong version: `PARTIAL` (10). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without arguments it uses the selection; without a selection it
uses the `essencial` profile. `initOnly` items, security module items and
items not installable on the system are left out.

#### Examples

```bash
{{bin}} check   # verifies the current selection
```

```bash
{{bin}} check node php --json   # verifies two items and returns JSON
```

```bash
{{bin}} check docker   # checks Docker and its pinned version only
```

```bash
{{bin}} check --json | jq '.data.results[] | select(.status=="fail")'   # only what failed
```

```bash
{{bin}} check node || echo "run: {{bin}} install node"   # handles the failure in a script
```

### `{{bin}} bundle`

Groups the install bundles: named groups of inventory items, such as `base`,
`laravel` or `ai`, that install together. `list` shows the bundles of the
edition, `show` shows the items of one bundle and `install` installs what
is missing.

#### Syntax

```bash
{{bin}} bundle <list|show|install> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the help exits with code 2. With `--json`, the help is in `data.help`.

#### Output

Depends on the subcommand. See the `bundle list`, `bundle show` and
`bundle install` sections.

#### Persistent effects

Only `bundle install` changes the machine, through the same path as `install`.

#### Permissions

Those of `install` when it installs; none to read.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The bundles come from the catalog embedded in the binary. Each
edition shows only the bundles and items it installs; Windows and WSL have no
bundles.

#### Examples

```bash
{{bin}} bundle list   # show the bundles and the progress of each one
```

```bash
{{bin}} bundle show laravel   # list the items of the Laravel bundle
```

```bash
{{bin}} bundle install laravel --dry-run   # show the plan of what is missing
```

```bash
{{bin}} bundle install ai --exclude kimi,hermes   # install the AI bundle without two items
```

```bash
{{bin}} bundle list --json | jq -r '.data.bundles[] | select(.state!="complete") | .id'   # incomplete bundles
```

### `{{bin}} bundle list`

Shows the install bundles of the edition with the progress of each one.

#### Syntax

```bash
{{bin}} bundle list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: one line per bundle, with the state symbol, the id, the name, the
installed/total count, the state word and what is missing. `data.bundles`
has, per bundle, `id`, `name`, `description`, `icon`, `total`,
`done`, `missing`, `outdated`, `failed` and `state` (`complete`,
`partial`, `missing`, `attention` or `unavailable`).

#### Persistent effects

None. Reads the inventory and the selection.

#### Permissions

None.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The count follows the inventory: items from another manager or from the
system count as installed; items the edition does not install on this system
stay out of the total.

#### Examples

```bash
{{bin}} bundle list   # show every bundle of the edition
```

```bash
{{bin}} bundle list --json   # deliver the bundles as JSON
```

```bash
{{bin}} bundle list --json | jq '.data.bundles[] | {id, done, total}'   # only the progress
```

```bash
{{bin}} bundle list --json | jq -r '.data.bundles[] | select(.state=="attention") | .id'   # bundles to fix
```

```bash
{{bin}} bundle list | grep -v "✓"   # hide the complete bundles
```

### `{{bin}} bundle show`

Shows the items of one bundle, in the order of the bundle, with the status of each one.

#### Syntax

```bash
{{bin}} bundle show <id> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, O, L, S | Bundle id, as `bundle list` shows it. |

##### Options

None.

#### Output

Text: the name, the count and the state, the description and one line per
item with its status and pinned version. `data.bundle` has the fields of
`bundle list` and `items`, with `id`, `name`, `status`, `version`,
`installed` and `method`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Bundle unknown in this edition: `NOT_FOUND` (6), with the accepted bundles in
`data.accepted`. Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Shows only the items the edition installs on this system.

#### Examples

```bash
{{bin}} bundle show laravel   # items of the Laravel bundle
```

```bash
{{bin}} bundle show ai --json   # the AI bundle as JSON
```

```bash
{{bin}} bundle show base --json | jq -r '.data.bundle.missing[]'   # what the base is missing
```

```bash
{{bin}} bundle show devops --json | jq '.data.bundle.items[] | {id, status}'   # status per item
```

```bash
{{bin}} bundle show documents   # document conversion items
```

### `{{bin}} bundle install`

Installs the items of a bundle that are still missing, through the inventory `install`.

#### Syntax

```bash
{{bin}} bundle install <id> [--exclude <items>] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, O, L, S | Bundle id, as `bundle list` shows it. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--exclude` `<items>` | – | text (comma separated) | – | no | R, M, O, L, S | Items of the bundle to leave out. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show the plan before running. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirm the firewall and SSH changes of the Security bundle. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of the steps. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this directory. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Load this PEM file of extra certificates. |

#### Output

The same as `install`, with `data.bundle`: `id`, `name`, `targets` (the
items sent to install), `excluded` and `state`. A complete bundle answers
`✓ <name> is complete: nothing to install.` and exits with 0.

#### Persistent effects

Those of `install`: installs each item by its method and updates
`selection.json`.

#### Permissions

Those of `install`: sudo when the method needs it and the confirmation of the
security module. Needs a finished init.

#### Refusals and exit codes

No init: `CONFIG` (3). An `--exclude` item outside the bundle: `USAGE` (2).
Unknown bundle: `NOT_FOUND` (6). Failed step or check: `PARTIAL` (10).
Unsupported system: `UNSUPPORTED_SYSTEM` (11). Sudo with a password:
`SUDO_PASSWORD` (13). Refused confirmation or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only the missing items go to install; installed and outdated items are left
to `update`. The dependencies of an item come in even when another item was
left out with `--exclude`. It does not collide with `omarchy-pack`, which
installs the Omarchy packages.

#### Examples

```bash
{{bin}} bundle install laravel   # install the Laravel bundle (only what is not installed yet)
```

```bash
{{bin}} bundle install go --dry-run   # show the plan without installing
```

```bash
{{bin}} bundle install ai --exclude kimi,hermes   # leave two items of the bundle out
```

```bash
{{bin}} bundle install base --force   # reinstall the whole base bundle
```

```bash
{{bin}} bundle install devops --dry-run --json | jq '.data.bundle.targets'   # the items that would go in
```

### `{{bin}} languages`

Chooses the version of the languages mise installs (Node.js, Python, Go, Ruby, PHP, Rust, .NET and the others of the languages category). `list` shows the choice of each one, `versions` shows the lines mise knows and `set` stores the choice (spec 0077).

#### Syntax

```bash
{{bin}} languages <list|versions|set> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the help exits with code 2. With `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See the `languages list`, `languages versions` and `languages set` sections.

#### Persistent effects

Only `languages set` writes, and only to `settings.json`. Nothing is installed: `install` or `update` of the item brings the chosen version.

#### Permissions

None.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The choice is per edition. Only the `recommended` choice keeps the version pinned and tested in the inventory; `latest`, a line or an exact version install a version without a pinned hash, and the plan says so.

#### Examples

```bash
{{bin}} languages list   # shows the choice of each language
```

```bash
{{bin}} languages versions node   # stable Node.js lines mise knows
```

```bash
{{bin}} languages set node line:22   # stays on the Node.js 22 line
```

```bash
{{bin}} languages set python exact:3.12.7   # pins one exact Python version
```

```bash
{{bin}} languages set node recommended   # back to the version pinned in the inventory
```

### `{{bin}} languages list`

Shows each language installed by mise with its version choice, the recommended version of the inventory and the version this machine has or will get.

#### Syntax

```bash
{{bin}} languages list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: one line per language, with the id, the choice, the effective version, the recommended one and the `no pinned hash` notice when the choice is not `recommended`. `data.languages` has, per language, `id`, `name`, `tool`, `choice`, `policy`, `value`, `recommended`, `effective`, `installed` and `pinned`.

#### Persistent effects

None. Reads the inventory, the selection and `settings.json`.

#### Permissions

None.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not use the network: with `latest` or a line not installed yet, `effective` shows `latest` or the line, and the version shows up after `install`.

#### Examples

```bash
{{bin}} languages list   # every language with its choice
```

```bash
{{bin}} languages list --json   # the same rows as JSON
```

```bash
{{bin}} languages list --json | jq -r '.data.languages[] | select(.pinned|not) | .id'   # choices without a pinned hash
```

```bash
{{bin}} languages list --json | jq '.data.languages[] | {id, choice, effective}'   # only the choice and the version
```

```bash
{{bin}} languages list | grep node   # only Node.js
```

### `{{bin}} languages versions`

Shows the stable lines mise knows for one language, newest first, each with its newest patch.

#### Syntax

```bash
{{bin}} languages versions <item> [--limit <n>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Required | Description |
| --- | --- | --- |
| `item` | yes | Language id, as `languages list` shows it. |

##### Options

| Option | Default | Description |
| --- | --- | --- |
| `--limit <n>` | 12 | Lines to show. |

#### Output

Text: the name, the mise tool and the recommended version, then one `line:<line>` row with the newest patch. `data` has `id`, `tool`, `recommended` and `lines`, each with `line` and `latest`.

#### Persistent effects

None.

#### Permissions

None. Runs the `mise ls-remote` of SetupVibe.

#### Refusals and exit codes

An item that is not a language installed by mise: `NOT_FOUND` (6). A mise or network failure: `NETWORK_OR_API` (5). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Needs the network. Versions with letters or a dash (rc, beta, alpha, nightly) are left out. Node.js and .NET group by major version (`22`, `10`); the others by major.minor (`3.12`).

#### Examples

```bash
{{bin}} languages versions node   # Node.js lines
```

```bash
{{bin}} languages versions python --limit 5   # the five newest Python lines
```

```bash
{{bin}} languages versions dotnet   # .NET SDK lines
```

```bash
{{bin}} languages versions go --json | jq -r '.data.lines[0].latest'   # the newest Go
```

```bash
{{bin}} languages versions ruby --json | jq -r '.data.lines[].line'   # only the line names
```

### `{{bin}} languages set`

Stores the version choice of one language: `recommended`, `latest`, one line (`line:22`, `line:3.12`) or one exact version (`exact:3.12.7`). Installs nothing; the result names the `install` or `update` that brings the version.

#### Syntax

```bash
{{bin}} languages set <item> <choice> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Required | Description |
| --- | --- | --- |
| `item` | yes | Language id, as `languages list` shows it. |
| `choice` | yes | `recommended`, `latest`, `line:<line>` or `exact:<version>`. |

##### Options

None.

#### Output

Text: the choice, the version it resolves to and the next command. `data` has `id`, `choice`, `version`, `recommended`, `pinned`, `settings` (the file written), `installed` and `next`.

#### Persistent effects

Writes `languages.<edition>.<item>` to `settings.json`. `recommended` removes the key.

#### Permissions

None.

#### Refusals and exit codes

A choice outside the accepted forms, a line without a stable version or an exact version mise does not list: `USAGE` (2). An item that is not a language installed by mise: `NOT_FOUND` (6). A mise or network failure: `NETWORK_OR_API` (5). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The choice is checked with mise before it is stored, so it needs the network, except `recommended`. It is the same action as the `V` key on the item screen of the TUI and the Version panel of the web item page.

#### Examples

```bash
{{bin}} languages set node line:22   # Node.js on the 22 line
```

```bash
{{bin}} languages set python exact:3.12.7   # Python at one exact version
```

```bash
{{bin}} languages set go latest   # Go always at the newest version
```

```bash
{{bin}} languages set node recommended   # back to the pinned version
```

```bash
{{bin}} languages set node line:22 && {{bin}} update node   # choose and update right away
```

### `{{bin}} shell`

Groups the terminal environment configuration. `apply` writes the blocks and
`remove` takes the SetupVibe blocks out.

#### Syntax

```bash
{{bin}} shell <apply|remove> [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `shell apply` and `shell remove`.

#### Persistent effects

Changes `~/.zshrc`, `~/.bashrc` on Omarchy and
`~/.tmux.conf`, plus the files in `~/.setupvibe/shell/`.

#### Permissions

The login shell change uses sudo when needed.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2). A step failed:
`PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Content outside the markers is not changed. A copy of the original
file goes to `~/.setupvibe/backups/` before the first change.

#### Examples

```bash
{{bin}} shell apply --dry-run   # shows the files and blocks that would be written
```

```bash
{{bin}} shell apply   # writes the block, aliases, preset and tmux settings
```

```bash
{{bin}} shell remove   # removes only the SetupVibe blocks
```

```bash
{{bin}} shell apply --json   # plan and result in JSON
```

```bash
{{bin}} shell remove --dry-run   # checks what would leave before removing
```

### `{{bin}} shell apply`

Writes the SetupVibe block into the shell, the aliases, the Starship preset
and the tmux settings. It also converts SetupVibe 1 files when it finds them.

#### Syntax

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Shows the plan before running. |
| `--preset` `<name>` | – | text | absent | no | R, M, O, L, S | Applies a preset listed by `starship preset --list`. |

#### Output

Text: each step with the result and the log path. `data` carries
`dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Writes the block between `# >>> setupvibe >>>` and
`# <<< setupvibe <<<`, the aliases in `~/.setupvibe/shell/aliases.sh` and
`aliases-agents.sh`, the `gruvbox-rainbow` preset when no Starship
configuration exists, `~/.setupvibe/shell/tmux.conf` and the empty `.local`
files. Backs up the files before the first change. On Linux, it changes the
login shell to ZSH with `chsh`.

An explicit `--preset` writes `~/.setupvibe/shell/starship.toml`. A preconfigured `STARSHIP_CONFIG` takes precedence.

#### Permissions

Uses sudo for `chsh` when needed. Does not require a TTY.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11). A
step failed: `PARTIAL` (10). sudo asks for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The block is replaced as a whole on every run. Your lines go to
`~/.zshrc.local`, `~/.bashrc.local` and `~/.tmux.conf.local`, which are never
overwritten. An alias that collides with an existing program, function or
alias is skipped; `doctor` lists the skipped ones. On Omarchy, the system
files stay untouched.

#### Examples

```bash
{{bin}} shell apply --dry-run   # plan of the blocks and files
```

```bash
{{bin}} shell apply   # applies the environment and aliases
```

```bash
{{bin}} config set shell.agentAliases false && {{bin}} shell apply   # leaves the agent aliases out
```

```bash
{{bin}} shell apply --json   # result in JSON for an agent
```

```bash
{{bin}} shell apply && exec $SHELL -l   # applies and reloads the shell in this session
```

### `{{bin}} shell remove`

Removes the SetupVibe blocks from `~/.zshrc`, `~/.bashrc` and `~/.tmux.conf`,
keeping the rest of the files.

#### Syntax

```bash
{{bin}} shell remove [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Shows the plan before running. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Deletes only the content between the markers. The
`.local` files, the backups and the installed items stay.

#### Permissions

None beyond writing to the files in your home.

#### Refusals and exit codes

A step failed: `PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not uninstall packages, delete `~/.setupvibe/` or undo the
login shell change. For that, use `self uninstall`.

#### Examples

```bash
{{bin}} shell remove --dry-run   # shows what would leave the files
```

```bash
{{bin}} shell remove   # removes the blocks and keeps the rest
```

```bash
{{bin}} shell remove && exec $SHELL -l   # removes the blocks and reloads the shell
```

```bash
{{bin}} shell remove --json   # result in JSON
```

```bash
{{bin}} shell remove && {{bin}} shell apply   # rewrites the block from scratch
```

### `{{bin}} migrate`

Moves a machine set up by SetupVibe 1 to SetupVibe 2, preserving the settings.

#### Syntax

```bash
{{bin}} migrate [--dry-run] [--remove-legacy <items>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, L, S | Shows the plan before running. |
| `--remove-legacy` `<items>` | – | text | – | no | R, M, W, L, S | Without a terminal, removes the given SetupVibe 1 duplicates: `go`, `rbenv`, `npm-global`, `nodesource` or `all`, separated by commas. |

#### Output

Text: the plan, the lines that move between files and the kept
duplicates. `data` carries `v1`, `moved`, `removeLegacy` and `keptLegacy`; in the plan,
`dryRun` and `steps`; in the run, `log` and `results`; `linuxbrewUninstall`
appears when Linuxbrew is present.

#### Persistent effects

Backs up the old `.zshrc` and `.tmux.conf`, moves the
personal lines to the `.local` files, writes the SetupVibe 2 blocks, keeps
`ssh_copy_id` as a shortcut, records `migratedFromV1` in `config.json` and
adopts the installed items in `selection.json`. Removes the confirmed
duplicates.

#### Permissions

In a terminal, it asks once per duplicate. Without a
terminal, it removes only the ids passed to `--remove-legacy`. Uses sudo when
a removal requires it.

#### Refusals and exit codes

Unknown value in `--remove-legacy`: `USAGE` (2).
Unsupported system: `UNSUPPORTED_SYSTEM` (11). A step failed: `PARTIAL` (10).
sudo asks for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Linuxbrew is never removed, because other formulas may depend on
it; the text shows the uninstall command. Secrets in moved lines appear masked
in the plan. Without SetupVibe 1 traces, the command exits with 0 and changes
nothing.

#### Examples

```bash
{{bin}} migrate --dry-run   # plan, lines that move and duplicates found
```

```bash
{{bin}} migrate   # converts the files and asks about each duplicate
```

```bash
{{bin}} migrate --remove-legacy go,rbenv   # without a terminal: removes only those duplicates
```

```bash
{{bin}} migrate --remove-legacy all   # without a terminal: removes every duplicate
```

```bash
{{bin}} migrate --json --dry-run   # full plan in JSON
```

### `{{bin}} upgrade`

Replaces the binary with the newest release of the channel, verified against
`SHA256SUMS` and, when cosign is installed, against the Sigstore signature.

#### Syntax

```bash
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only reports whether a new version exists, without downloading. |
| `--channel` `<channel>` | – | `stable`, `beta` | `stable` | no | R, M, W, WS, O, L, S | Release channel to query. |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the upgrade plan (`SEMVER` version, asset and `SHA256SUMS` check) without downloading or replacing the binary. |

#### Output

Text: the current version, the new one and the verification result.
`data` carries `current`, `latest`, `minimum`, `changelog`,
`updateAvailable`, `updateRequired`, `checkedAt`, `source` and, when it
replaces the binary, `upgraded`, `path` and `signature` (`verified`, `skipped`
or `invalid`).

#### Persistent effects

Downloads the release binary, checks the SHA-256 and
replaces the executable at its own path. Writes the version check cache to
`~/.setupvibe/state/update-check.json`.

#### Permissions

Needs write permission on the binary folder. It does not use
sudo on its own.

#### Refusals and exit codes

Network failure or unexpected response:
`NETWORK_OR_API` (5). No permission to replace the file: `PERMISSION` (7).
Running from source: `USAGE` (2). Platform without a release binary:
`UNSUPPORTED_SYSTEM` (11). Invalid Sigstore signature: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It replaces compiled binaries only. The release must list the
platform file in `SHA256SUMS`. Without cosign, the check stays on SHA-256 and
the text says so. The channel may also come from `config.json`.

#### Examples

```bash
{{bin}} upgrade --check   # only reports whether a new version exists
```

```bash
{{bin}} upgrade   # downloads, verifies and replaces the binary
```

```bash
{{bin}} upgrade --channel beta   # follows the beta channel
```

```bash
{{bin}} upgrade --check --json   # update status for a script
```

```bash
sudo {{bin}} upgrade   # when the binary is in /usr/local/bin
```

### `{{bin}} skill`

Runs the Vercel skills CLI pinned in the inventory. Arguments go after `--`.

#### Syntax

```bash
{{bin}} skill [--] <args>...
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | text (repeatable) | – | no | L, S | Arguments forwarded to the skills CLI after `--`, such as `-- add owner/repo -g`. |

##### Options

None.

#### Output

Text: the output of the skills CLI itself. `data` carries
`command`, `exitCode` and, with `--json`, `output` with the captured text.

#### Persistent effects

They depend on the skills subcommand. Installing and
removing skills writes to the chosen agent folders.

#### Permissions

The permissions of the skills CLI and the destination
folder. No root.

#### Refusals and exit codes

Skills CLI failure: `GENERIC_ERROR` (1). Invalid
argument for the binary: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It uses the `skills` item when installed; without it, it runs
`npx skills@<pinned version>`, which requires network. The `--` is needed so
that `--json` and other options reach skills. The SetupVibe embedded
documentation lives in `docs` and `--skill`.

#### Examples

```bash
{{bin}} skill -- list   # lists the installed skills
```

```bash
{{bin}} skill -- add promovaweb/herdrfy -g -a claude-code -a codex -a antigravity-cli -a opencode   # installs the skill for the four agents
```

```bash
{{bin}} skill -- add https://github.com/promovaweb/setupvibe/tree/v2/linux/skills/setupvibe   # installs the skill that operates the binary
```

```bash
{{bin}} skill -- update   # updates the installed skills
```

```bash
{{bin}} skill -- list --json   # keeps the skills output in the envelope
```

### `{{bin}} report`

Generates a Markdown report of the machine to attach to a GitHub issue,
without secrets.

#### Syntax

```bash
{{bin}} report [--output <file>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | path | stdout | no | R, M, W, WS, O, L, S | Writes the report to the given file instead of stdout. |

#### Output

Text: the Markdown. `data` carries `markdown`. With `--output`,
the text is a confirmation and the file receives the report.

#### Persistent effects

Creates the given file. Does not change the SetupVibe
state.

#### Permissions

Run as a regular user. Does not require a TTY.

#### Refusals and exit codes

Write failure: `PERMISSION` (7). No other refusal
is expected.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The report includes the system, the doctor findings, the items,
the external apps, the last run and the latest log lines, with sensitive
variable values masked. It does not replace the full log when the problem
depends on a detail.

#### Examples

```bash
{{bin}} report   # prints the report to paste into the issue
```

```bash
{{bin}} report --output report.md   # writes the report to a file
```

```bash
{{bin}} report --json   # returns the Markdown in the data field
```

```bash
{{bin}} report --output report.md && gh issue create --body-file report.md   # opens the issue with the report
```

```bash
{{bin}} report | head -40   # reads only the start, with system and version
```

### `{{bin}} self`

Groups the commands that manage the SetupVibe installation itself.

#### Syntax

```bash
{{bin}} self <uninstall> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `self uninstall`.

#### Persistent effects

The subcommand removes files and configurations from
the machine.

#### Permissions

Uses sudo for the rule in `/etc/sudoers.d/`.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group has no action of its own. Use `self uninstall` with
`--dry-run` before removing.

#### Examples

```bash
{{bin}} self uninstall --dry-run   # removal plan without changing anything
```

```bash
{{bin}} self uninstall --yes   # removes SetupVibe and keeps the backups
```

```bash
{{bin}} self uninstall --yes --keep-data   # removes the binary and keeps ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --yes   # also removes the user-space items
```

```bash
{{bin}} self --help   # lists the available subcommand
```

### `{{bin}} self uninstall`

Removes SetupVibe: shell blocks, sudo rule, binary and state. Backups and
Portainer data stay.

#### Syntax

```bash
{{bin}} self uninstall [--items] [--keep-data] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | R, M, W, O, L, S | Also removes the selected items installed in the user's space. |
| `--keep-data` | – | flag | `false` | no | R, M, W, O, L, S | Keeps `~/.setupvibe/` (state, logs and backups). |
| `--yes` | `-y` | flag | `false` | no | R, M, W, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan before running. |

#### Output

Text: each step and the summary. `data` carries `dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Removes the shell blocks, the
`/etc/sudoers.d/90-setupvibe-<user>` rule, the binaries found and, without
`--keep-data`, `~/.setupvibe/`. With `--items`, it also removes the selected
items in the user space.

#### Permissions

Uses sudo for the sudo rule and for packages. Without a
terminal, it requires `--yes`.

#### Refusals and exit codes

Without `--yes` and without a terminal: `USAGE`
(2). Negative answer: `INTERRUPTED` (130). A step failed: `PARTIAL` (10). sudo
asks for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Backups of your files, Portainer data and SetupVibe 1 leftovers
stay. `--keep-data` preserves state, logs and backups. User-space items leave
only with `--items`.

#### Examples

```bash
{{bin}} self uninstall --dry-run   # shows everything that would be removed
```

```bash
{{bin}} self uninstall --yes   # removes SetupVibe and keeps backups and Portainer
```

```bash
{{bin}} self uninstall --yes --keep-data   # keeps the state and logs in ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --yes   # also removes the items installed in the user space
```

```bash
{{bin}} self uninstall --yes --json   # removal result in JSON
```

### `{{bin}} ssh`

Groups the SSH helpers.

#### Syntax

```bash
{{bin}} ssh <copy-id> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `ssh copy-id`.

#### Persistent effects

The subcommand changes the remote server
`authorized_keys`.

#### Permissions

Those of the destination SSH session.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group has no action of its own. The private key never leaves
the machine.

#### Examples

```bash
{{bin}} ssh copy-id deploy@203.0.113.10   # authorizes the default key on the server
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222   # uses a different SSH port
```

```bash
printf %s "$PASS" | {{bin}} ssh copy-id root@host --password-stdin   # sends the password on stdin
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub   # chooses the public key
```

```bash
{{bin}} ssh copy-id deploy@host --json   # copy result in JSON
```

### `{{bin}} ssh copy-id`

Installs your public key on the remote server once, with safe file modes.

#### Syntax

```bash
{{bin}} ssh copy-id <target> [--port <port>] [--key <file>] [--password-stdin]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | R, M, W, O, L, S | Target as `user@host` or `host`. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | R, M, W, O, L, S | SSH port of the target. |
| `--key` `<file>` | – | path | first of `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | no | R, M, W, O, L, S | Public key file to copy. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the remote password from stdin and answers with `sshpass`. |

#### Output

Text: confirmation with the key file and the destination. `data`
carries `target`, `key` and `exitCode`.

#### Persistent effects

Appends the key to the remote server
`authorized_keys`. Nothing changes on the local machine.

#### Permissions

Needs SSH access to the destination. With
`--password-stdin`, it requires `sshpass` installed. The key travels on stdin,
never on the command line.

#### Refusals and exit codes

Invalid target: `USAGE` (2). Public key missing or
`sshpass` not installed: `NOT_FOUND` (6). SSH refused the connection or the
command: `GENERIC_ERROR` (1).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Installs one key per run. It does not create a new key; use
`ssh-keygen -t ed25519`. It changes nothing on the server beyond
`authorized_keys`.

#### Examples

```bash
{{bin}} ssh copy-id deploy@203.0.113.10   # authorizes the default key on the destination
```

```bash
printf %s "$PASS" | {{bin}} ssh copy-id root@host --password-stdin   # uses sshpass with the password from stdin
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222   # server with SSH on another port
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub   # chooses the public key
```

```bash
{{bin}} ssh copy-id deploy@host --json   # confirmation and exit code in JSON
```

### `{{bin}} tailscale`

Check the connection and manage the machine in your tailnet: services, Funnel, node settings and the session.

#### Syntax

```bash
{{bin}} tailscale <subcommand> [options]
```

#### Arguments and options

Takes only the global options.

#### Output

Without a subcommand, prints the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

You can read the help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pick a subcommand (`status`, `netcheck`, `login`, `serve`, `funnel`, `panel`, `prefs`, `set`, `up`, `down`, `logout`).

#### Examples

```bash
{{bin}} tailscale --help
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale prefs --json
```

### `{{bin}} tailscale status`

Check the device, the local client and the published routes.

#### Syntax

```bash
{{bin}} tailscale status [options]
```

#### Arguments and options

Takes only the global options.

#### Output

Returns the state, the health information and the Serve routes.

#### Persistent effects

Reads the local client.

#### Permissions

The account must be able to read the Tailscale client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

When the client is missing, install it with `install tailscale`.

#### Examples

```bash
{{bin}} tailscale status --json
```

```bash
{{bin}} tailscale status --help
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale status --json --no-color
```

```bash
{{bin}} tailscale status --help --json
```

### `{{bin}} tailscale netcheck`

Read the connectivity diagnosis of the Tailscale client.

#### Syntax

```bash
{{bin}} tailscale netcheck [options]
```

#### Arguments and options

Takes only the global options.

#### Output

Returns the connectivity diagnosis of Tailscale.

#### Persistent effects

Runs the network check of the client.

#### Permissions

The account needs access to the local client and the network.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `5`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Code 5 means the client gave no diagnosis.

#### Examples

```bash
{{bin}} tailscale netcheck
```

```bash
{{bin}} tailscale netcheck --help
```

```bash
{{bin}} tailscale netcheck --json
```

```bash
{{bin}} tailscale netcheck --no-color
```

```bash
{{bin}} tailscale netcheck --help --json
```

### `{{bin}} tailscale login`

Open the pairing with a URL and a QR in the terminal.

#### Syntax

```bash
{{bin}} tailscale login [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--url-only` | – | flag | `false` | no | R O L S | Opens the pairing and returns only the login URL, without a QR and without waiting for the approval. It is how the web draws the QR. |

#### Output

In an interactive session, prints the URL and the QR. In JSON, returns the state and the next action. With `--url-only`, prints only the URL and `data` carries `auth_url`; with the machine already connected, `data` carries `state` without a URL.

#### Persistent effects

Starts the pairing when the machine still has to join the tailnet.

#### Permissions

The pairing uses an interactive terminal and may need sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `13`. With `--url-only`: Tailscale printed no URL in 20 s, `NETWORK_OR_API` (5); sudo asks for a password outside a terminal, `SUDO_PASSWORD` (13); Tailscale refused the login, `CONFIG` (3); without the client, `NOT_FOUND` (6). See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The device approval depends on the tailnet policy. The auth key never shows in the log, the plan or the screen.

#### Examples

```bash
{{bin}} tailscale login
```

```bash
{{bin}} tailscale login --json
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale login --url-only --json
```

```bash
{{bin}} tailscale login --help
```

### `{{bin}} tailscale serve`

Manage the services this machine publishes in the tailnet with Serve.

#### Syntax

```bash
{{bin}} tailscale serve <subcommand> [options]
```

#### Arguments and options

Takes only the global options.

#### Output

Without a subcommand, prints the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

You can read the help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pick a subcommand (`list`, `add`, `remove`).

#### Examples

```bash
{{bin}} tailscale serve --help
```

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve list --json
```

### `{{bin}} tailscale serve list`

List the services published with Serve.

#### Syntax

```bash
{{bin}} tailscale serve list [options]
```

#### Arguments and options

Takes only the global options.

#### Output

`data.services` carries one item per address (URL, protocol, port, path, local target and whether Funnel opens it to the internet) and `data.routes` keeps the routes in the previous format.

#### Persistent effects

Reads the Serve configuration.

#### Permissions

The account must be able to read the client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An empty list means the client published no service.

#### Examples

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve list --help
```

```bash
{{bin}} tailscale serve list --json
```

```bash
{{bin}} tailscale serve list --no-color
```

```bash
{{bin}} tailscale serve list --help --json
```

### `{{bin}} tailscale serve add`

Publish a local port in the tailnet, over HTTPS, HTTP or TCP.

#### Syntax

```bash
{{bin}} tailscale serve add --port <port> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | text | – | yes | R O L S | Local port of the service on `127.0.0.1`, 1 to 65535. |
| `--path` `<path>` | – | text | `/` | no | R O L S | Path of the service in the tailnet, starting with `/`. Not with `--tcp`. |
| `--http` | – | flag | `false` | no | R O L S | Uses HTTP (tailnet port 80 by default) instead of HTTPS (443). |
| `--tcp` | – | flag | `false` | no | R O L S | Forwards the TCP connection without HTTP. Needs `--listen`. |
| `--listen` `<port>` | – | text | 443 / 80 | no | R O L S | Port in the tailnet. Empty uses 443 for HTTPS and 80 for HTTP. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the published URL, the protocol, the port, the path and the local target. With `--dry-run`, `data.steps` carries the plan and `data.argv` the `tailscale serve --bg ...` command.

#### Persistent effects

Writes the service to Serve with `--bg` and reads the configuration again to check it. Publishing on the address of an active Funnel closes that Funnel; the plan says so.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The target stays on the loopback (`127.0.0.1`). `--tcp` needs `--listen` and takes no `--path`.

#### Examples

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app --dry-run
```

```bash
{{bin}} tailscale serve add --port 8080 --http --dry-run
```

```bash
{{bin}} tailscale serve add --port 5432 --tcp --listen 5432 --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app --json
```

### `{{bin}} tailscale serve remove`

Stop publishing an address of Serve.

#### Syntax

```bash
{{bin}} tailscale serve remove [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<path>` | – | text | `/` | no | R O L S | Path to stop publishing. Not with `--tcp`. |
| `--http` | – | flag | `false` | no | R O L S | Uses HTTP (tailnet port 80 by default) instead of HTTPS (443). |
| `--tcp` | – | flag | `false` | no | R O L S | Forwards the TCP connection without HTTP. Needs `--listen`. |
| `--listen` `<port>` | – | text | 443 / 80 | no | R O L S | Port in the tailnet. Empty uses 443 for HTTPS and 80 for HTTP. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the URL that is no longer published and `enabled: false`.

#### Persistent effects

Takes the path off the chosen listener and checks the configuration. When the address was in Funnel, it stops answering on the internet.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pass `--http`, `--tcp` or `--listen` as in the `serve add` that created the address. `svc:` services are managed in the Tailscale console.

#### Examples

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve remove --path / --http --dry-run
```

```bash
{{bin}} tailscale serve remove --tcp --listen 5432 --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --json
```

```bash
{{bin}} tailscale serve list
```

### `{{bin}} tailscale funnel`

Open or close to the internet an HTTPS address Serve already publishes.

#### Syntax

```bash
{{bin}} tailscale funnel <subcommand> [options]
```

#### Arguments and options

Takes only the global options.

#### Output

Without a subcommand, prints the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

You can read the help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pick a subcommand (`list`, `on`, `off`). Funnel must be enabled in the tailnet (the `funnel` attribute).

#### Examples

```bash
{{bin}} tailscale funnel --help
```

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale funnel on --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel list --json
```

### `{{bin}} tailscale funnel list`

See whether the tailnet allows Funnel and which addresses are open to the internet.

#### Syntax

```bash
{{bin}} tailscale funnel list [options]
```

#### Arguments and options

Takes only the global options.

#### Output

`data.available` says whether the tailnet allows Funnel, `data.ports` lists the accepted ports (443, 8443 and 10000) and `data.listeners` carries each HTTPS address with `enabled` and the paths.

#### Persistent effects

Reads the state and the Serve configuration.

#### Permissions

The account must be able to read the client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without the `funnel` attribute in the tailnet, `available` is `false` and no address opens.

#### Examples

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale funnel list --json
```

```bash
{{bin}} tailscale funnel list --help
```

```bash
{{bin}} tailscale funnel list --no-color
```

```bash
{{bin}} tailscale funnel list --help --json
```

### `{{bin}} tailscale funnel on`

Open an HTTPS address of this machine to the internet.

#### Syntax

```bash
{{bin}} tailscale funnel on [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<port>` | – | text | `443` | no | R O L S | HTTPS port to open or close: 443, 8443 or 10000, the ones Funnel accepts. |
| `--confirm-public` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the address becomes open to anyone on the internet. Without it, the run exits with `USAGE` (2). |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the public URL and `public: true`. The plan names the URL and the port that become open.

#### Persistent effects

Turns Funnel on at the address and checks the configuration. The address must be published in Serve.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. Without Funnel in the tailnet, the refusal is `CONFIG` (3) with the next step. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Anyone on the internet reaches the address, without a tailnet login. Ports 443, 8443 and 10000 only.

#### Examples

```bash
{{bin}} tailscale funnel on --dry-run
```

```bash
{{bin}} tailscale funnel on --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel on --listen 8443 --confirm-public
```

```bash
{{bin}} tailscale funnel on --listen 443 --confirm-public --json
```

```bash
{{bin}} tailscale funnel list
```

### `{{bin}} tailscale funnel off`

Close to the internet an address Funnel opened.

#### Syntax

```bash
{{bin}} tailscale funnel off [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<port>` | – | text | `443` | no | R O L S | HTTPS port to open or close: 443, 8443 or 10000, the ones Funnel accepts. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the URL and `public: false`.

#### Persistent effects

Turns Funnel off at the address. The service stays published in the tailnet.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Does not remove the service; use `serve remove` for that.

#### Examples

```bash
{{bin}} tailscale funnel off --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 8443
```

```bash
{{bin}} tailscale funnel off --listen 443 --json
```

```bash
{{bin}} tailscale funnel list
```

### `{{bin}} tailscale panel`

Publish the SetupVibe panel by the name of this machine in the tailnet, with Tailscale Serve.

#### Syntax

```bash
{{bin}} tailscale panel <subcommand> [options]
```

#### Arguments and options

Accepts only the global options.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

You can read the help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pick a subcommand (`status`, `on`, `off`). The panel stays inside the tailnet: Funnel is never used.

#### Examples

```bash
{{bin}} tailscale panel --help
```

```bash
{{bin}} tailscale panel status
```

```bash
{{bin}} tailscale panel on --dry-run
```

```bash
{{bin}} tailscale panel off --dry-run
```

```bash
{{bin}} tailscale panel status --json
```

### `{{bin}} tailscale panel status`

See whether the panel is published in the tailnet, the address, the local target and what blocks turning it on.

#### Syntax

```bash
{{bin}} tailscale panel status [options]
```

#### Arguments and options

Accepts only the global options.

#### Output

`data.enabled` says whether Serve publishes the panel; `data.url` holds the address `https://<machine>.<tailnet>.ts.net`, `data.target` the target `http://127.0.0.1:<port>` and `data.port` the service port. `data.aligned` is `false` when Serve points at another port, with `data.misaligned`; `data.conflict` names another target already published at HTTPS 443 `/`. `data.impediments` lists each impediment with `code` (`not_installed`, `not_connected`, `https_off`, `service_down`, `funnel_open`, `conflict`), `message` and `next`.

#### Persistent effects

Reads the Tailscale state, the Serve configuration and the record `~/.setupvibe/state/tailscale-panel.json`.

#### Permissions

The account must be able to query the client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Recognizes the panel by the record or by a target on the service port. It changes nothing.

#### Examples

```bash
{{bin}} tailscale panel status
```

```bash
{{bin}} tailscale panel status --json
```

```bash
{{bin}} tailscale panel status --help
```

```bash
{{bin}} tailscale panel status --no-color
```

```bash
{{bin}} tailscale panel status --help --json
```

### `{{bin}} tailscale panel on`

Publish the panel at HTTPS 443 inside the tailnet; it also fixes the target when the service port changed.

#### Syntax

```bash
{{bin}} tailscale panel on [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--replace` | – | flag | `false` | no | R O L S | Replaces another target already published at the address (HTTPS 443, path `/`). Without it, a conflict exits with `USAGE` (2). |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns `url`, `target`, `enabled: true` and `changed`. The plan holds the command `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:<port>` and, with `--replace`, the replaced target in `replaces`.

#### Persistent effects

Publishes the panel in Serve, checks the target read afterwards and writes the record `~/.setupvibe/state/tailscale-panel.json` (mode 0600). With the panel already on and aligned, it writes nothing.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) when the address already serves another target and `--replace` is missing, `CONFIG` (3) without a connection, without HTTPS or MagicDNS in the tailnet, with the service stopped, with Funnel open at the address or when the target read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal. Each refusal carries the next step. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only HTTPS 443 at path `/`, for the machines of the tailnet. It never turns Funnel on. Did the service port change? `status` shows the misalignment and `on` fixes it; nothing is written by itself.

#### Examples

```bash
{{bin}} tailscale panel on --dry-run
```

```bash
{{bin}} tailscale panel on
```

```bash
{{bin}} tailscale panel on --replace --dry-run
```

```bash
{{bin}} tailscale panel on --replace
```

```bash
{{bin}} tailscale panel on --json
```

### `{{bin}} tailscale panel off`

Stop publishing the panel and keep the other Serve addresses.

#### Syntax

```bash
{{bin}} tailscale panel off [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns `enabled: false` and `changed`. Without a published panel, it exits with 0 without writing.

#### Persistent effects

Removes only the panel entry (HTTPS 443, path `/`) and deletes the record.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option, `CONFIG` (3) when Tailscale refuses the change, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It removes neither other services nor a target that is not the panel.

#### Examples

```bash
{{bin}} tailscale panel off --dry-run
```

```bash
{{bin}} tailscale panel off
```

```bash
{{bin}} tailscale panel off --json
```

```bash
{{bin}} tailscale panel off --dry-run --json
```

```bash
{{bin}} tailscale panel status
```

### `{{bin}} tailscale prefs`

Read the node settings, without secrets.

#### Syntax

```bash
{{bin}} tailscale prefs [options]
```

#### Arguments and options

Takes only the global options.

#### Output

`data.settings` carries the settings `tailscale set` changes, `data.sudoRequired` says whether a change needs sudo and `data.exitNodes` lists the machines that offer an exit node.

#### Persistent effects

Reads `tailscale debug prefs` and the state. Private and network keys stay out of the answer.

#### Permissions

The account must be able to read the client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Shows only the settings SetupVibe changes.

#### Examples

```bash
{{bin}} tailscale prefs
```

```bash
{{bin}} tailscale prefs --json
```

```bash
{{bin}} tailscale prefs --help
```

```bash
{{bin}} tailscale prefs --no-color
```

```bash
{{bin}} tailscale prefs --help --json
```

### `{{bin}} tailscale set`

Change the node settings with `tailscale set`.

#### Syntax

```bash
{{bin}} tailscale set [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--accept-routes` `<on\|off>` | – | on, off | – | no | R O L S | Accepts the subnet routes other machines offer. |
| `--accept-dns` `<on\|off>` | – | on, off | – | no | R O L S | Uses MagicDNS and the DNS servers of the tailnet. |
| `--advertise-exit-node` `<on\|off>` | – | on, off | – | no | R O L S | Offers this machine as an exit node. Turning it on is sensitive. |
| `--exit-node` `<node>` | – | text | – | no | R O L S | Name or IP of the exit node to use, or `off`. Using a node is sensitive. |
| `--exit-node-allow-lan` `<on\|off>` | – | on, off | – | no | R O L S | Keeps the local network reachable while using an exit node. |
| `--ssh` `<on\|off>` | – | on, off | – | no | R O L S | Tailscale SSH server. Turning it off is sensitive and drops the sessions it opened. |
| `--shields-up` `<on\|off>` | – | on, off | – | no | R O L S | Refuses every incoming connection through the tailnet. Turning it on is sensitive. |
| `--hostname` `<name>` | – | text | – | no | R O L S | Name of this machine in the tailnet. |
| `--advertise-routes` `<cidrs>` | – | text | – | no | R O L S | Subnet routes to advertise, separated by commas, or `off`. |
| `--auto-update` `<on\|off>` | – | on, off | – | no | R O L S | Automatic update of the client. |
| `--confirm-sensitive` | – | flag | `false` | on sensitive changes | R O L S | Confirms a sensitive change: offering or using an exit node, turning Tailscale SSH off or turning shields up on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

`data.changes` carries each setting with its value before and after and `data.settings` the state read after the change.

#### Persistent effects

Runs `tailscale set` with the given options and reads the settings again. Changing `--advertise-routes` keeps the offered exit node; turning `--ssh` off passes `--accept-risk=lose-ssh`.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. A sensitive change without `--confirm-sensitive` exits with `USAGE` (2). See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

At least one setting per call. Using an exit node sends all the internet traffic of this machine through it.

#### Examples

```bash
{{bin}} tailscale set --accept-routes on --dry-run
```

```bash
{{bin}} tailscale set --accept-dns off
```

```bash
{{bin}} tailscale set --exit-node relay-01 --confirm-sensitive --dry-run
```

```bash
{{bin}} tailscale set --hostname vps-01 --json
```

```bash
{{bin}} tailscale set --advertise-routes 10.0.0.0/24 --dry-run
```

### `{{bin}} tailscale up`

Connect this machine to the tailnet again.

#### Syntax

```bash
{{bin}} tailscale up [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the state after connecting. When the machine needs a login, points at `tailscale login`.

#### Persistent effects

Runs `tailscale up` with the saved node settings.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Does not change settings; use `tailscale set`.

#### Examples

```bash
{{bin}} tailscale up --dry-run
```

```bash
{{bin}} tailscale up
```

```bash
{{bin}} tailscale up --json
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale up --help
```

### `{{bin}} tailscale down`

Disconnect this machine from the tailnet without signing out.

#### Syntax

```bash
{{bin}} tailscale down [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the tailnet access to this machine drops. Without it, the run exits with `USAGE` (2). |
| `--after` `<seconds>` | – | text | – | no | R O L S | Waits 1 to 60 seconds in the background before running, so the answer arrives before the drop. The web uses 5. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the state after disconnecting. With `--after`, returns `scheduled: true` and the delay, before the connection drops.

#### Persistent effects

Runs `tailscale down`. With `--after`, schedules the command in the background.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. `--after` outside 1 to 60 exits with `USAGE` (2). See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The tailnet access to this machine drops: the web, SSH and the published services. Whoever is connected through the tailnet needs another network to come back.

#### Examples

```bash
{{bin}} tailscale down --dry-run
```

```bash
{{bin}} tailscale down --confirm-disconnect
```

```bash
{{bin}} tailscale down --confirm-disconnect --after 5
```

```bash
{{bin}} tailscale down --confirm-disconnect --json
```

```bash
{{bin}} tailscale up
```

### `{{bin}} tailscale logout`

Sign out of the tailnet; the machine needs a new login to come back.

#### Syntax

```bash
{{bin}} tailscale logout [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the tailnet access to this machine drops. Without it, the run exits with `USAGE` (2). |
| `--after` `<seconds>` | – | text | – | no | R O L S | Waits 1 to 60 seconds in the background before running, so the answer arrives before the drop. The web uses 5. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

#### Output

Returns the state after signing out. With `--after`, returns `scheduled: true` and the delay.

#### Persistent effects

Runs `tailscale logout`, which ends the session of the machine in the tailnet. With `--after`, schedules the command in the background.

#### Permissions

Tries without sudo first. When `tailscaled` refuses access, it retries with sudo; the account set as operator (`tailscale set --operator=$USER`) needs no sudo. The plan reports `sudoRequired`.

#### Refusals and exit codes

Exit codes `0`, `USAGE` (2) for an invalid option or a missing confirmation, `CONFIG` (3) when Tailscale refuses the change or the state read afterwards diverges, `NOT_FOUND` (6) without the `tailscale` client, `SUDO_PASSWORD` (13) when the change needs sudo and it cannot run without a terminal; the message suggests `sudo tailscale set --operator=$USER`. `--after` outside 1 to 60 exits with `USAGE` (2). See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The tailnet access drops as with `down`, and coming back needs `tailscale login`.

#### Examples

```bash
{{bin}} tailscale logout --dry-run
```

```bash
{{bin}} tailscale logout --confirm-disconnect
```

```bash
{{bin}} tailscale logout --confirm-disconnect --after 5
```

```bash
{{bin}} tailscale logout --confirm-disconnect --json
```

```bash
{{bin}} tailscale login
```

### `{{bin}} user`

Manage Linux accounts in the Linux, Server, Omarchy and Remote editions.

#### Syntax

```bash
{{bin}} user <list|create|sudo|nopasswd>
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Choose the subcommand for the operation.

#### Output

See each subcommand for output, or use `--json`.

#### Persistent effects

Creation and grants change the Linux machine.

#### Permissions

Listing accounts is unprivileged. Changes require sudo, or root in the Server edition.

#### Refusals and exit codes

An invalid subcommand returns 2.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Operations apply to the current machine.

#### Examples

```bash
{{bin}} user --help
```

```bash
{{bin}} user list
```

```bash
{{bin}} user create ana --dry-run
```

```bash
{{bin}} user sudo ana --dry-run
```

```bash
{{bin}} user nopasswd ana --remove --dry-run
```

### `{{bin}} user list`

List Linux accounts including root, services and accounts created outside SetupVibe.

#### Syntax

```bash
{{bin}} user list [name] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | all accounts | no | R, O, L, S | Linux account name. |

##### Options

None.

#### Output

Each row contains name, UID, GID, home and shell. JSON exposes `data.users`. Supply an exact name to read one record in `data.account`, including groups, sudo policy and password status. Protected fields are omitted when unavailable.

#### Persistent effects

This is a read-only query.

#### Permissions

Any user can list accounts.

#### Refusals and exit codes

The given account does not exist: `NOT_FOUND` (6). Account enumeration
failure: `GENERIC_ERROR` (1). Unsupported system: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Enumeration uses the NSS sources configured for `getent passwd`.

#### Examples

```bash
{{bin}} user list
```

```bash
{{bin}} user list --help
```

```bash
{{bin}} user list --json
```

```bash
{{bin}} user list --json | jq '.data.users | length'
```

```bash
{{bin}} user list ana --json
```

### `{{bin}} user create`

Create an ordinary Linux account by default.

#### Syntax

```bash
{{bin}} user create [name] [--sudo] [--nopasswd] [--ssh-key <key-or-file>] [--password-stdin] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | prompt in a TTY | no | R, O, L, S | Linux account name. Required outside the interactive prompt. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | text | – | no | R, O, L, S | SSH public key or file. |
| `--sudo` | – | flag | `false` | no | R, O, L, S | Grant ordinary sudo. |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the new Linux account password as one line from a pipe. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

The preview lists commands. Execution reports step results and the log path.

#### Persistent effects

Creates the account and home. With `--ssh-key`, installs the public key. Administrative
accounts join `sudo`, or `wheel` on Omarchy. The first administrator may become the
recorded working user.

#### Permissions

Listing accounts is unprivileged. Changes require sudo, or root in the Server edition.

#### Refusals and exit codes

Invalid name, existing account or incompatible options: `USAGE` (2). A step
failed: `PARTIAL` (10). Unsupported system: `UNSUPPORTED_SYSTEM` (11). sudo
asks for a password in a non-interactive run: `SUDO_PASSWORD` (13). Ctrl+C
while reading the password: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Existing
scripts that expect an administrative account must pass `--sudo`. For an existing account,
use `user sudo`.

A new login requires an unused home directory and no existing SetupVibe sudo rule for its name.

#### Examples

```bash
{{bin}} user create ana
```

```bash
{{bin}} user create ana --sudo
```

```bash
{{bin}} user create deploy --nopasswd
```

```bash
{{bin}} user create deploy --sudo --ssh-key ~/.ssh/id_ed25519.pub
```

```bash
{{bin}} user create ana --dry-run --json
```

### `{{bin}} user sudo`

Grant sudo to an existing Linux account.

#### Syntax

```bash
{{bin}} user sudo <name> [--nopasswd] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

Displays the plan or the result of each step.

#### Persistent effects

Adds the user to the administrative group. Ordinary sudo removes SetupVibe’s passwordless
rule. Passwordless sudo installs the rule after validation by `visudo`.

#### Permissions

Listing accounts is unprivileged. Changes require sudo, or root in the Server edition.

#### Refusals and exit codes

Invalid name or missing account: `USAGE` (2). A step failed: `PARTIAL` (10).
Unsupported system: `UNSUPPORTED_SYSTEM` (11). sudo asks for a password in a
non-interactive run: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Log in again to refresh session groups. External sudo policies still apply.

#### Examples

```bash
{{bin}} user sudo ana
```

```bash
{{bin}} user sudo deploy --nopasswd
```

```bash
{{bin}} user sudo ana --dry-run
```

```bash
{{bin}} user sudo deploy --nopasswd --dry-run
```

```bash
{{bin}} user sudo ana --dry-run --json
```

### `{{bin}} user nopasswd`

Adds or removes the SetupVibe passwordless sudo rule for a user.

#### Syntax

```bash
{{bin}} user nopasswd <name> [--remove] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | no | R, O, L, S | Remove the rule. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and, in the run, the log path. `data` carries `user`; in the plan,
`dryRun` and `steps`; in the run, `log` and `results`.

#### Persistent effects

Creates or deletes
`/etc/sudoers.d/90-setupvibe-<name>`. The rule is validated with `visudo -cf`
before it lands.

#### Permissions

Requires root or sudo.

#### Refusals and exit codes

Invalid name or missing account: `USAGE` (2). A step failed: `PARTIAL` (10).
Unsupported system: `UNSUPPORTED_SYSTEM` (11). sudo asks for a password:
`SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not create a user. It only touches the SetupVibe rule;
other rules in `/etc/sudoers.d/` stay intact.

#### Examples

```bash
{{bin}} user nopasswd deploy   # adds the passwordless rule
```

```bash
{{bin}} user nopasswd deploy --remove   # removes the passwordless rule
```

```bash
{{bin}} user nopasswd deploy --dry-run   # shows the rule without writing it
```

```bash
{{bin}} user nopasswd deploy --remove --dry-run   # shows the removal without writing it
```

```bash
{{bin}} user nopasswd deploy --json   # rule result in JSON
```

### `{{bin}} security`

Groups the shared security module. `apply` applies the firewall, fail2ban,
automatic updates, key-only SSH login and time sync; `remove` undoes what was
applied.

#### Syntax

```bash
{{bin}} security <apply|remove> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `security apply` and
`security remove`.

#### Persistent effects

Changes UFW, fail2ban, automatic updates,
`/etc/ssh/sshd_config.d/10-setupvibe.conf`, NTP and the time zone, and writes
`~/.setupvibe/state/security.json`.

#### Permissions

Uses sudo and requires root or passwordless sudo in a run
without a terminal.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`auto` applies the module on a server and on an exposed desktop.
Use `security apply` to apply it on demand.

#### Examples

```bash
{{bin}} security apply --dry-run   # shows the module plan
```

```bash
{{bin}} security apply --timezone America/Sao_Paulo   # applies with the chosen time zone
```

```bash
{{bin}} security remove --dry-run   # shows what would be undone
```

```bash
{{bin}} security remove   # undoes the module and keeps the packages
```

```bash
{{bin}} security apply --json   # plan or result in JSON
```

### `{{bin}} security apply`

Applies the firewall, fail2ban, automatic updates, key-only SSH login and time
sync.

#### Syntax

```bash
{{bin}} security apply [--timezone <zone>] [--swarm] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--timezone` `<zone>` | – | text | – | no | L, S | Time zone, such as America/Sao_Paulo. |
| `--swarm` | – | flag | `false` | no | L, S | Open the Docker Swarm ports (server only). |
| `--dry-run` | – | flag | `false` | no | L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | L, S | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

#### Output

Text: each part with ✓ or ✗ and the skipped parts with the reason.
`data` carries `dryRun`, `skipped` and `steps` in the plan; `log` and `results`
in the run.

#### Persistent effects

Configures UFW denying incoming traffic except SSH
(and the Swarm ports with `--swarm`), the fail2ban `sshd` jail, automatic
updates on Debian and Ubuntu, NTP and the time zone. Moves SSH to key-only
login when the user has an authorized key. Writes the previous state to
`~/.setupvibe/state/security.json` before the first change.

#### Permissions

On a graphical Linux machine, the Server security module asks for
confirmation. In automation or JSON mode, pass `--confirm-security` after
reviewing the plan. A refused prompt exits with code 130.

Requires root or sudo. In a run without a terminal, sudo must
work without a password.

#### Refusals and exit codes

Unsupported system: `UNSUPPORTED_SYSTEM` (11). A
part failed: `PARTIAL` (10). sudo asks for a password: `SUDO_PASSWORD` (13).
Negative answer to the confirmation or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without an authorized key, the SSH part is skipped and the closing
text says so; SetupVibe never turns password authentication on. The first
state record is kept across later runs. Containers that publish a port on
every interface bypass the Docker firewall; `doctor` points them out.

#### Examples

```bash
{{bin}} security apply --dry-run   # full plan without changing anything
```

```bash
{{bin}} security apply --timezone America/Sao_Paulo   # applies with the Sao Paulo time zone
```

```bash
{{bin}} security apply --json   # skipped parts and results in JSON
```

```bash
{{bin}} security apply --swarm   # server: also opens the Swarm ports
```

```bash
{{bin}} security apply --timezone UTC --dry-run | grep -i time   # checks only the time part
```

### `{{bin}} security remove`

Undoes the security module from the state recorded before it was applied. The
packages stay installed.

#### Syntax

```bash
{{bin}} security remove [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | L, S | Shows the plan before running. |

#### Output

Text: each step and, in the run, the log path. `data` carries `record`; in the plan, `dryRun` and `steps`; in the run, `log`
and `results`.

#### Persistent effects

Deletes the SSH drop-in after `sshd -t`, the fail2ban
jail and the automatic updates configuration. Turns UFW and fail2ban off when
they were off before. Deletes the
`~/.setupvibe/state/security.json` record.

#### Permissions

Requires root or sudo.

#### Refusals and exit codes

Without a record: `CONFIG` (3). A part failed:
`PARTIAL` (10). sudo asks for a password: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Files that existed before SetupVibe stay. The packages are not
removed. Without the record, the command does not guess the previous state.

#### Examples

```bash
{{bin}} security remove --dry-run   # shows what would be undone
```

```bash
{{bin}} security remove   # undoes the module and deletes the record
```

```bash
{{bin}} security remove --json   # result in JSON
```

```bash
{{bin}} security remove; echo "exit=$?"   # checks the code when there is no record
```

```bash
{{bin}} security remove && {{bin}} doctor   # removes and checks the machine state
```

### `{{bin}} service`

Groups the SetupVibe service: a long-running process with an HTTP server on `service.host:service.port` (default `0.0.0.0:7373`), system statistics every minute (and Docker ones when the access is on), seven days of history in `service.db` and the base of the web interface. `run` starts it in the foreground, `install` and `uninstall` handle the systemd unit, `status` and `url` show the state and the addresses, `reset-pin` sets a new account PIN from the terminal, `mcp-url` shows, generates or revokes the URL of the MCP over HTTP, `api-key` generates or revokes the API key and `settings` shows or changes the permissions of the API and of the Docker socket. Chapter 12 of the user guide (`docs/user/12-servico-web-api-e-mcp.md`, in Portuguese) covers the whole use. Only the Remote, Server, Linux and Omarchy editions have it.

#### Syntax

```bash
{{bin}} service <run|install|uninstall|status|url|openapi|reset-pin|mcp-url|api-key|settings> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the help exits with code 2. With `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `service run`, `service install`, `service uninstall`, `service status`, `service url`, `service openapi`, `service reset-pin`, `service mcp-url`, `service api-key` and `service settings`.

#### Persistent effects

`service run` writes `~/.setupvibe/service.db`, `~/.setupvibe/service.lock` and `~/.setupvibe/logs/service.log`; `service install` writes `/etc/systemd/system/setupvibe.service`.

#### Permissions

`run`, `status` and `url` run as the edition user. `install` and `uninstall` change systemd. The file and `systemctl` steps run with `sudo -n`. In a run without a terminal, sudo must work without a password.

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

No TLS of its own: reach the service through Tailscale or a proxy, or set `service.host` to `127.0.0.1` for local access only. macOS, Windows and WSL do not have the service. The systemd unit is only fully checked on a real machine with systemd.

#### Examples

```bash
{{bin}} service run --port 8282   # starts the service in the foreground on a chosen port
```

```bash
{{bin}} service install --dry-run   # shows the unit and the steps without writing
```

```bash
{{bin}} service status --json   # unit, address, sources and database in JSON
```

```bash
{{bin}} service url   # addresses to open in the browser
```

```bash
{{bin}} service uninstall --yes   # stops and removes the unit, keeping the history
```

### `{{bin}} service run`

Runs the service in the foreground: HTTP server, statistics collector and database. The global `--service` option does the same (`{{bin}} --service`). It is the command the systemd unit runs.

#### Syntax

```bash
{{bin}} service run [--host <address>] [--port <number>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--host` `<address>` | – | text | key `service.host` (`0.0.0.0`) | no | R, O, L, S | Address the service listens on; overrides the `service.host` key. |
| `--port` `<number>` | – | integer from 1 to 65535 | key `service.port` (`7373`) | no | R, O, L, S | TCP port; overrides the `service.port` key. |

#### Output

Prints the listening address on stderr and writes one JSON line per event to stdout (for journald) and to `logs/service.log`. `GET /healthz` answers `{"ok":true,"data":{"status":"ok"}}` without version, edition, machine or path; an unregistered route answers 404 with `{"ok":false,"error":{"code":"not_found","message":"Not found."}}`. When it stops, `data` has `stopped`, `host` and `port`. The HTTP API lives under `/api/v1/` (spec 0031), all behind the session or the API key: system read (`/system`), the TUI modules of the edition (`/modules`, `/inventory`, `/users`, `/doctor`, `/logs`, `/tailscale`, `/machine`, `/qemu` on Omarchy only, `/tailscale/netcheck` and the details of one account in `/users/:name`), summary (`/overview`), statistics (`/stats/live`, `/stats/history` with `metric`, `period`, `from`, `to` and `step`, `/stats/forecast` for the 48 h forecast, `/stats/items`, `/disks`, `/directories`), Docker (`/docker/info`, `/docker/containers`, `/docker/services`, `/docker/networks`, `/docker/volumes`, `/docker/images`, only with the Docker access on) and operations (`POST /operations` plans with `--dry-run` and runs with `confirm` and the `plan_id` of the plan, `GET /operations`, `GET` and `DELETE /operations/:id`; only the commands with an action in the parity table between the TUI and the web pass, the others get 403 `command_not_allowed`, and the password of `user create` goes in the `stdin_secret` field, only with a session, straight to the stdin of the command, never saved). Each entry of `/modules` has `access`: `session-or-key` when the key reads the route of the module, `session` when only the web session reads it (the Service module). The Settings live in `/api/v1/settings`, with the API key in `/settings/api-key` and the MCP URL in `/settings/mcp-url`, only with a session. The topics `stats`, `docker`, `operations` and `overview` go out through the WebSocket `/api/v1/live` and the SSE stream `/api/v1/events`. `GET /api/v1/openapi.json` has the OpenAPI 3.1 document of the routes of the edition. Every answer uses the envelope `{"ok":true,"data":...}` or `{"ok":false,"error":{"code","message","details"}}`.

Sudo password from the web (spec 0036): on this edition the service runs as the ordinary user. The plan of an operation carries `plan.sudo` with `required` (the plan runs something through sudo; in the `--dry-run --json` output of the commands, the `sudoRequired` field) and `passwordless` (sudo asks for no password, by the same `sudo -n true` check the TUI uses). When sudo asks for a password, the web asks for the sudo password in the confirmation dialog and sends it in `sudo_secret` (1 to 4096 characters, one line), only with a browser session: with the API key or through the MCP the answer is 403 `session_required`. The service checks the password once with `sudo -S -k -p '' true` before consuming the plan; a wrong password answers 403 `sudo_denied`, runs nothing and keeps the plan valid, and five failures in 15 minutes from the same session or IP lead to 429 `too_many_attempts` with `Retry-After`, a limit of its own, apart from the login, the API key and the MCP. The right password goes to the process of the command on an inherited descriptor (`SETUPVIBE_SUDO_FD`, which carries only the number), and each sudo step runs `sudo -S -k -p ''` with the password on the first line of stdin; with a `NOPASSWD` rule the password is dropped. It never reaches the database, the log, an answer, an event, argv or the environment, it is not kept between operations and the service runs `sudo -k` at the end of each operation. Without `sudo_secret`, the operation ends with code 13 (`SUDO_PASSWORD`), as before. Commands that call `sudo -n` themselves (QEMU and `auto`) still need sudo without a password. The binary has no TLS: `GET /api/v1/settings` carries `connection` with `secure` and `reason` (`https` through a local proxy, `loopback`, `tailnet` or `plain`), and the web shows a warning before the field when the connection is not secure. To type the password from another machine, reach the service through Tailscale or a proxy with HTTPS. Nothing changes in the terminal: sudo asks for the password its own way.

#### Persistent effects

Creates `~/.setupvibe/service.db` (SQLite in WAL, mode 0600, migrations in `schema_migrations`), writes one sample per minute to `samples`, `disk_samples` and `net_samples`, the Docker data to `docker_samples` and `container_samples` when the access is on, sizes every 10 minutes to `size_measurements` (Docker volumes, images and cache and the `service.directories` folders) and the source transitions to `collector_events`. Operations asked through the API go to `operations` and their events to `operation_events` (migration 0003), with the actor (`session`, `key:<prefix>` or `mcp`), and each step writes `operation_planned`, `operation_started`, `operation_finished` or `operation_refused` to the log, without arguments or credentials. It deletes what is older than 7 days by itself. It holds `~/.setupvibe/service.lock` while running and writes `~/.setupvibe/logs/service.log` (0600, rotates at 10 MiB keeping 3 files).

#### Permissions

Runs as the user who ran the command. It does not ask for sudo. The Docker socket is only opened with the access on.

#### Refusals and exit codes

Invalid `service.host`, `service.port` or `service.directories` key, a database with a schema newer than the binary or a corrupted database: `CONFIG` (3). Port in use or an address that does not exist on the machine: `NETWORK_OR_API` (5), with host and port in the message. Another live service holds `service.lock`: `LOCKED` (30), with the owner PID. SIGTERM or Ctrl+C stop the service with a database checkpoint and exit 0.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The API only runs the commands of the closed catalog of the edition, one at a time, always through the binary itself with `--json`; `tui`, `mcp`, `service`, `completion`, `credentials`, `config` and `edition` stay out, and `tailscale login`, `qemu vm console`, `proxmox guest console` and `proxmox node console` stay in the terminal. It serves up to 32 live clients; a plan lasts 10 minutes; the history keeps 7 days. No TLS of its own. The service never deletes the database: to clear the history, stop the service and remove `service.db` by hand.

#### Examples

```bash
{{bin}} service run   # listens on the address of the keys (default 0.0.0.0:7373)
```

```bash
{{bin}} service run --host 127.0.0.1 --port 8282   # local only, on a chosen port
```

```bash
{{bin}} --service   # same as service run
```

```bash
{{bin}} service run --json   # final result in JSON when it stops
```

```bash
{{bin}} service run --host 0.0.0.0 --port 7474   # listens on every interface on port 7474
```

### `{{bin}} service install`

Installs the `setupvibe.service` systemd unit, enables it at boot and starts the service.

#### Syntax

```bash
{{bin}} service install [--dry-run] [--yes]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the unit and the steps without writing anything or running `systemctl`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask for confirmation; required without a terminal. |

#### Output

With `--dry-run`, the content of `/etc/systemd/system/setupvibe.service` and the numbered steps; `data` has `dryRun`, `unit` (`path`, `content`), `user`, `address`, `urls` and `steps`. When it runs, each step with ✓ or ✗ and the addresses of `service url`; `data` has `log` and `results`.

#### Persistent effects

Writes `/etc/systemd/system/setupvibe.service` with mode 0644 (through a temporary file and `mv`, never half a unit): `User=` is the user who ran the command, `Environment=PATH=` carries, without duplicates, `~/.local/bin`, `~/.local/share/mise/shims` and the system directories, from `/usr/local/sbin` to `/bin`, `ExecStart=` is the absolute path of the binary followed by `<edition> service run`, `Restart=always`, `RestartSec=5` and `WantedBy=multi-user.target`. Runs `systemctl daemon-reload` and `systemctl enable --now setupvibe.service`. The unit carries no secret.

#### Permissions

The file and `systemctl` steps run with `sudo -n`. In a run without a terminal, sudo must work without a password.

#### Refusals and exit codes

System without systemd (no `/run/systemd/system`, such as a container or WSL 1): `UNSUPPORTED_SYSTEM` (11), suggesting `service run` in the foreground. sudo asking for a password without a terminal: `SUDO_PASSWORD` (13), before any file is written. A failed step: `PARTIAL` (10). No `--yes` outside a terminal: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

One unit per machine. After `upgrade` in the same path, restart the service (`sudo systemctl restart setupvibe.service`). The automated tests have no systemd as PID 1: check the installation on a real machine.

#### Examples

```bash
{{bin}} service install --dry-run   # shows the unit and the steps
```

```bash
{{bin}} service install --dry-run --json   # plan in the JSON envelope
```

```bash
{{bin}} service install   # asks before installing
```

```bash
{{bin}} service install --yes   # installs and starts without asking
```

```bash
{{bin}} service install --yes && {{bin}} service status   # installs and checks the state
```

### `{{bin}} service uninstall`

Stops and removes the systemd unit. `service.db`, the account and the keys stay in the data directory.

#### Syntax

```bash
{{bin}} service uninstall [--dry-run] [--yes]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the steps without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask for confirmation; required without a terminal. |

#### Output

Each step with ✓ or ✗ and the path of the database it kept. Without a unit, it says there was nothing to remove. `data` has `unit`, `installed` and `database`; when it runs, `log` and `results`.

#### Persistent effects

Runs `systemctl disable --now setupvibe.service`, deletes `/etc/systemd/system/setupvibe.service` and runs `systemctl daemon-reload`. It does not delete `~/.setupvibe/service.db` or the account data.

#### Permissions

The file and `systemctl` steps run with `sudo -n`. In a run without a terminal, sudo must work without a password.

#### Refusals and exit codes

No unit installed: exits with 0 without running any `systemctl` that changes state. System without systemd: `UNSUPPORTED_SYSTEM` (11). sudo asking for a password without a terminal: `SUDO_PASSWORD` (13). A failed step: `PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

To clear the history, remove `~/.setupvibe/service.db` by hand after uninstalling.

#### Examples

```bash
{{bin}} service uninstall --dry-run   # shows what would be undone
```

```bash
{{bin}} service uninstall --yes   # stops and removes the unit
```

```bash
{{bin}} service uninstall --yes --json   # result in JSON
```

```bash
{{bin}} service uninstall   # asks before removing
```

```bash
{{bin}} service uninstall --yes && {{bin}} service status   # removes and checks that the unit is gone
```

### `{{bin}} service status`

Shows the unit, the address, the last collection, the state of each source and the database.

#### Syntax

```bash
{{bin}} service status
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text in sections: service, sources (`✓ ok`, `! unavailable`, `- disabled`, `✗ error`) and database. `data` has `unit` (`installed`, `active`, `enabled`, `pid`, `path`), `running` (PID of the process holding `service.lock`), `address` (`host`, `port`: the address the running service listens on, written to `service.lock` after the PID, which a `--host` or `--port` of `service run` may have changed; with no service running, the one of `service.host` and `service.port`), `addressSource` (`running` or `settings`; the `Address` line of the text ends with `(in use)`, `(settings; the service is not running)` or, with a service from an older version that did not record the address, `(settings; restart the service to record the address in use)`), `lastCollectionAt`, `schemaVersion`, `sources` (`system`, `docker`, `sizes`, `database`, each with `status` and `message`) and `database` (`path`, `exists`, `sizeBytes`, `tables` with the rows of each table). While the service account does not exist, `data` also has `setupRequired: true` and `setupCode` (the setup code in two groups); once the account exists, `setupRequired` is `false` and `setupCode` is gone. With the account created, `data` also has `api.enabled`, `docker.enabled`, `apiKey` (`exists` and the 8-character `prefix`) and `mcpUrl` (`enabled` and `prefix`); neither the key nor the hash of the URL appears. With the account created, `data` also has `loginLock`: `{ locked: false }` with the entry open, or `{ locked: true, until, retryAfter }` when 20 wrong PINs in one hour locked the entry for 15 minutes; the text shows the `Entry` line with the end of the lock and the `service reset-pin` command, which unlocks it. `data.update.installed` has the version of the executable on disk and the restart it asks for (spec 0038): `{ version, restartRequired, restartCommand, restartMode }`, with `restartMode` `systemd` when the unit exists (`systemctl restart setupvibe`, through `sudo` for a common user) or `manual` (the `service run` line). With the service running, `restartRequired` is `true` when the file on disk is newer than the running version; with no service running, it is `false`. Without a known version (binary running from source), `installed` is `null`. The text shows the `Executable` line.

#### Persistent effects

None. It opens `service.db` read-only.

#### Permissions

None in particular; it queries systemd without sudo.

#### Refusals and exit codes

Invalid `service.host` or `service.port` key, or a corrupted database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The state of the sources comes from the last event the service wrote; with the service stopped, it shows what held when it stopped.

#### Examples

```bash
{{bin}} service status   # text summary
```

```bash
{{bin}} service status --json   # full state in JSON
```

```bash
{{bin}} service status --json | jq .data.sources   # only the state of the sources
```

```bash
{{bin}} service status --no-color   # text without colors
```

```bash
{{bin}} service status --json | jq .data.database.sizeBytes   # database size
```

### `{{bin}} service url`

Lists the addresses to open the service: one per useful interface, marking the Tailscale one.

#### Syntax

```bash
{{bin}} service url
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

One line per `http://<ip>:<port>` address with the interface name and `Tailscale` when it applies. It never lists `0.0.0.0`, loopback or container interfaces (`docker*`, `br-*`, `veth*`). With a specific host, it lists only that address. Host and port are the ones of the running service, read from `service.lock`, also when it started with `--host` or `--port`; with no service running, they are `service.host` and `service.port`, and the text ends with the line `From the settings (service.host, service.port): the service is not running.` `data` has `address`, `addressSource` (`running` or `settings`) and `urls` (`url`, `interface`, `tailscale`). With an address, `data.api` carries `page` (`/api-docs`), `document` (`/api/v1/openapi.json`) and `urls` with both on the first address (the Tailscale one, when there is one), and the text ends with the `API` and `OpenAPI` lines.

#### Persistent effects

None.

#### Permissions

None in particular.

#### Refusals and exit codes

Invalid `service.host` or `service.port` key: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Lists IPv4 only. It does not check that the service answers: a live PID in `service.lock` is enough for `addressSource: running`. Use `service status` for the rest.

#### Examples

```bash
{{bin}} service url   # addresses as text
```

```bash
{{bin}} service url --json   # addresses in JSON
```

```bash
{{bin}} service url --json | jq -r '.data.urls[] | select(.tailscale) | .url'   # only the Tailscale address
```

```bash
{{bin}} config set service.port 8080 && {{bin}} service url   # changes the port and lists again
```

```bash
{{bin}} service url --no-color   # text without colors
```

### `{{bin}} service openapi`

Prints the OpenAPI 3.1 document of the service API of this edition, without the service running.

#### Syntax

```bash
{{bin}} service openapi
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, the JSON document itself, indented, ready for a file or another tool. With `--json`, the same document sits under `data` of the envelope. It is the document the service serves at `/api/v1/openapi.json` and the API screen of the web (`/api-docs`) explores: the routes of the edition with parameters, bodies, answers, errors in the envelope, `security` per route and the `x-setupvibe-writes` mark on the routes that change the machine. Routes the edition does not have, such as `/api/v1/qemu` outside Omarchy, do not appear.

#### Persistent effects

None. It opens no `service.db` and reads no secret.

#### Permissions

No special permission.

#### Refusals and exit codes

It always ends with `SUCCESS` (0) after the startup check.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It describes the routes of this binary version, not those of an older service that may be running. The WebSocket `/api/v1/live` appears only in the description, because OpenAPI does not describe WebSockets.

#### Examples

```bash
{{bin}} service openapi > openapi.json   # save the document to a file
```

```bash
{{bin}} service openapi --json | jq '.data.paths | keys'   # list the routes
```

```bash
{{bin}} service openapi | jq '.info.version'   # API version
```

```bash
{{bin}} service openapi | jq '[.paths[][] | select(.["x-setupvibe-writes"])] | length'   # how many routes change the machine
```

```bash
{{bin}} service openapi --no-color | head   # start of the document
```

### `{{bin}} service reset-pin`

Sets a new 6-digit PIN for the service account from the terminal of the machine, ends every session open in the web interface and unlocks the entry when too many wrong PINs locked it. It is the way back in when the PIN is forgotten. It replaces `service reset-password` of earlier versions, which no longer exists.

#### Syntax

```bash
{{bin}} service reset-pin [--pin-stdin]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--pin-stdin` | – | boolean | off | no | R, O, L, S | Reads the new PIN from the first line of stdin instead of asking twice on the terminal. |

#### Output

On a terminal, asks the new PIN twice, without echo. At the end, shows how many sessions ended and whether the entry was unlocked. `data` has `sessionsRevoked` and `unlocked`. The PIN never appears in the output, the log or `--json`.

#### Persistent effects

Writes the argon2id hash of the new PIN in `~/.setupvibe/service.db` (table `account`), deletes every row of `sessions`, removes the global lock (`login.locked_until`), clears the wrong PINs counted in `auth_attempts` and records `pin_reset_cli` in `auth_events` and in `~/.setupvibe/logs/service.log`. Statistics, service settings, the API key and the MCP URL stay as they were.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition). The terminal of the machine is the proof of ownership: the old PIN is not asked.

#### Refusals and exit codes

- No account created yet (or no `service.db`): `NOT_FOUND` (6). Start the service and create the account with the setup code.
- No terminal and no `--pin-stdin`, the two typed PINs differ, the PIN does not have exactly 6 digits, or the PIN is weak (six equal digits, runs like 123456, 654321 or 012345, and common PINs like 121212 and 112233): `USAGE` (2). Nothing changes.
- `service.db` not writable by the user: `PERMISSION` (7).
- `service.db` with a schema newer than the binary, or corrupted: `CONFIG` (3). The file is not changed.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

There is one account per installation, without a username. With the service running, the change applies at once (the database uses WAL) and the next request of any session gets 401.

#### Examples

```bash
{{bin}} service reset-pin   # asks the new PIN twice, without echo
```

```bash
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin   # reads the PIN from one stdin line
```

```bash
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin --json   # envelope with data.sessionsRevoked and data.unlocked
```

```bash
{{bin}} service reset-pin && {{bin}} service status   # changes the PIN and checks that the entry is open
```

```bash
{{bin}} service reset-pin --help   # options and exit codes
```

### `{{bin}} service mcp-url`

Shows, generates or revokes the URL of the MCP over HTTP, the `/mcp/<hash>` address where the service answers remote MCP clients with the same tools as `mcp` over stdio, plus statistics and, with the Docker access on, Docker. The hash in the URL is the only credential.

#### Syntax

```bash
{{bin}} service mcp-url [--rotate | --revoke]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | boolean | off | no | R, O, L, S | Generates a new URL and shows it once; the previous one stops working on the next request. |
| `--revoke` | – | boolean | off | no | R, O, L, S | Deletes the URL; every `/mcp/` address answers 404 until a new one is generated. |

#### Output

Without options, it shows whether the MCP over HTTP is on, the first 8 characters of the hash, when the URL was generated and when it was last used. `data` carries `enabled`, `prefix`, `created_at` and `last_used_at`. With `--rotate`, it shows the full URL (`http://<address>:<port>/mcp/<43-character hash>`, on the port the running service listens on, or on `service.port` with no service running, with the Tailscale address when there is one) and `data.url`. That is the only time the hash appears. With `--revoke`, `data.revoked` tells whether there was a URL. The digest never appears.

#### Persistent effects

`--rotate` writes to `~/.setupvibe/service.db` (table `credentials`, kind `mcp_url`) the SHA-256 digest of 32 random bytes, the first 8 characters and the date; the hash is not written. `--revoke` deletes that row. The service reads the row on every request, so a rotation or revocation counts at once, with the service running. Without options, nothing changes.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition). Whoever has the URL controls the machine through the MCP tools: keep it like a password.

#### Refusals and exit codes

- `--rotate` together with `--revoke`: `USAGE` (2). Nothing changes.
- `service.db` not writable by the user: `PERMISSION` (7).
- `service.db` with a schema newer than the binary or corrupted: `CONFIG` (3). The file is not changed.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

There is one URL per installation. The MCP over HTTP only answers while the service runs (`service run` or the systemd unit), and only `POST`, without a session. Five wrong hashes from one IP in 15 minutes make that IP get 429 on `/mcp/`, without affecting the web login. A tool that installs or removes something keeps the `dry_run` and `confirm` contract of stdio and is recorded as an operation with the actor `mcp`. The access log shows `/mcp/***`.

#### Examples

```bash
{{bin}} service mcp-url   # shows whether the MCP over HTTP is on and the URL prefix
```

```bash
{{bin}} service mcp-url --rotate   # generates the URL and shows it once
```

```bash
{{bin}} service mcp-url --rotate --json | jq -r .data.url   # only the URL, to paste in the MCP client
```

```bash
{{bin}} service mcp-url --revoke   # turns the MCP over HTTP off
```

```bash
{{bin}} service mcp-url --json   # state as JSON, without the hash
```

### `{{bin}} service api-key`

Groups the API key of the service: `create` generates the key `svk_...` and shows it once, `revoke` deletes it. It is the same pair of actions as the Settings of the TUI and the web interface, from the machine terminal.

#### Syntax

```bash
{{bin}} service api-key <create|revoke> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the help exits with code 2. With `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See `service api-key create` and `service api-key revoke`.

#### Persistent effects

The subcommands write the `credentials` table of `~/.setupvibe/service.db` and the events `api_key_created` and `api_key_revoked` in `auth_events` and in `~/.setupvibe/logs/service.log`.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition).

#### Refusals and exit codes

Invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

There is a single key per installation. The API accepts the key only while the API permission is on (`service settings --api on`).

#### Examples

```bash
{{bin}} service api-key create   # generates the key and shows it once
```

```bash
{{bin}} service api-key create --dry-run   # says whether it would replace a key, without saving
```

```bash
{{bin}} service api-key revoke   # revokes the current key
```

```bash
{{bin}} service api-key create --json | jq -r .data.key   # only the key, to keep in a vault
```

```bash
{{bin}} service api-key --help   # lists the subcommands
```

### `{{bin}} service api-key create`

Generates the API key of the service (`svk_` followed by 32 random bytes) and shows it once. The previous key stops working at once.

#### Syntax

```bash
{{bin}} service api-key create [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows whether a key would be replaced and the prefix of the current one, without saving. |

#### Output

In text, it shows the key, the warning that it does not appear again and the command to revoke it. `data` has `key`, `prefix` (8 characters), `createdAt` and `replaced`. With `--dry-run`, `data` has `dryRun` and `replaces` (the prefix of the current key or `null`). The key appears only in this output: never in the log, in `service status` or in the Settings.

#### Persistent effects

Stores in `credentials` of `~/.setupvibe/service.db` only the SHA-256 of the key and its first 8 characters, deleting the previous key, and records `api_key_created` with the prefix in `auth_events` and in `~/.setupvibe/logs/service.log`. `--dry-run` saves nothing.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition). The machine terminal is the proof of possession: there is no password prompt.

#### Refusals and exit codes

- No account created yet (or no `service.db`): `NOT_FOUND` (6). Start the service and create the account with the setup code.
- `service.db` not writable by the user: `PERMISSION` (7).
- `service.db` with a schema newer than the binary or corrupted: `CONFIG` (3). The file is not changed.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Keep the key like a password: it cannot be shown again, only replaced. With the service running, the change applies on the next request (the database uses WAL). Five wrong keys from the same IP in 15 minutes lead to 429 `too_many_attempts` through a limit of its own, separate from the login.

#### Examples

```bash
{{bin}} service api-key create   # generates and shows the key
```

```bash
{{bin}} service api-key create --dry-run   # preview without saving
```

```bash
{{bin}} service api-key create --json   # envelope with data.key and data.prefix
```

```bash
{{bin}} service api-key create --json | jq -r .data.key   # only the key
```

```bash
{{bin}} service api-key create && {{bin}} service settings --api on   # generates the key and turns the API on
```

### `{{bin}} service api-key revoke`

Revokes the API key of the service. Requests with the old key get 401 `invalid_key` at once. Running it again changes nothing.

#### Syntax

```bash
{{bin}} service api-key revoke [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows whether there is a key to revoke and its prefix, without deleting. |

#### Output

In text, it confirms the revocation or says there was no key. `data` has `revoked` (`true` when it deleted, `false` when there was no key). With `--dry-run`, `data` has `dryRun` and `revokes` (the prefix or `null`).

#### Persistent effects

Deletes the `api_key` row of `credentials` in `~/.setupvibe/service.db` and records `api_key_revoked` in `auth_events` and in `~/.setupvibe/logs/service.log`, only when there was a key. `--dry-run` saves nothing.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition). The machine terminal is the proof of possession: there is no password prompt.

#### Refusals and exit codes

- No account created yet (or no `service.db`): `NOT_FOUND` (6). Start the service and create the account with the setup code.
- `service.db` not writable by the user: `PERMISSION` (7).
- `service.db` with a schema newer than the binary or corrupted: `CONFIG` (3). The file is not changed.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Revoking does not turn the API permission off: the web interface keeps working through the session and a new key works right after it is created.

#### Examples

```bash
{{bin}} service api-key revoke   # revokes the key
```

```bash
{{bin}} service api-key revoke --dry-run   # shows the prefix that would be revoked
```

```bash
{{bin}} service api-key revoke --json   # envelope with data.revoked
```

```bash
{{bin}} service api-key revoke && {{bin}} service status   # revokes and checks the state
```

```bash
{{bin}} service api-key revoke --help   # options and exit codes
```

### `{{bin}} service settings`

Shows or changes the two permissions of the service, the same as the Settings of the TUI and the web interface: whether the API accepts the key and whether the service may open the Docker socket. It also says whether the socket opens for the service user.

#### Syntax

```bash
{{bin}} service settings [--api <on|off>] [--docker <on|off>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--api` | – | `on`, `off` | keeps the current value | no | R, O, L, S | Turns the API (requests with the key) on or off. |
| `--docker` | – | `on`, `off` | keeps the current value | no | R, O, L, S | Turns the access to the Docker socket on or off. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the result and what would change, without saving. |

#### Output

In text, it shows the table with the API, the Docker access and the Docker socket. `data` has `apiEnabled`, `dockerEnabled`, `docker.socketAccessible` (with `docker.hint` when the socket does not open) and `changed`, the list of changed fields. With `--dry-run`, `data` also has `dryRun`.

#### Persistent effects

With `--api` or `--docker`, it writes `api.enabled` and `docker.enabled` in `service_settings` of `~/.setupvibe/service.db` and records one `settings_changed` per field in `auth_events` and in `~/.setupvibe/logs/service.log`. Without those options or with `--dry-run`, it only reads.

#### Permissions

Run it as the user that runs the service, owner of `service.db` (root on the Server edition). The machine terminal is the proof of possession: there is no password prompt.

#### Refusals and exit codes

- A value of `--api` or `--docker` other than `on` and `off`: `USAGE` (2). Nothing changes.
- No account created yet (or no `service.db`): `NOT_FOUND` (6). Start the service and create the account with the setup code.
- `service.db` not writable by the user: `PERMISSION` (7).
- `service.db` with a schema newer than the binary or corrupted: `CONFIG` (3). The file is not changed.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The running service applies the change on the next request; the Docker statistics come back on the next collection. Turning Docker on without an accessible socket saves the choice, and `socketAccessible` stays false until the service user joins the `docker` group.

#### Examples

```bash
{{bin}} service settings   # shows the permissions
```

```bash
{{bin}} service settings --api on --dry-run   # preview of turning the API on
```

```bash
{{bin}} service settings --api on --docker off   # turns the API on and Docker off
```

```bash
{{bin}} service settings --docker on --json   # envelope with data.docker.socketAccessible
```

```bash
{{bin}} service settings --json | jq .data.apiEnabled   # only the API state
```

### `{{bin}} docker`

Groups the reads and the actions of the local Docker through the Engine API, without the `docker` CLI: `info`, `containers`, `services`, `networks`, `volumes`, `images` and the `container`, `image`, `volume` and `network` groups.

#### Syntax

```bash
{{bin}} docker <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not read the Engine; see the subcommands.

#### Examples

```bash
{{bin}} docker info   # Engine read
```

```bash
{{bin}} docker containers --json   # containers in JSON
```

```bash
{{bin}} docker volumes   # volumes and sizes
```

```bash
{{bin}} docker container stop web-1 --dry-run   # plan without stopping
```

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plan without removing
```

### `{{bin}} docker info`

Shows the Engine version, the counts of containers, images and volumes and the disk use measured by the service.

#### Syntax

```bash
{{bin}} docker info
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text with the Engine version and the negotiated API, the containers by state (running, paused, stopped), the images, the volumes and the disk use. `data` carries `version`, `api_version`, `containers` (`running`, `paused`, `stopped`), `images`, `volumes` and `disk` with the sizes of the last measurement of the service.

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The data hold for the moment of the read. CPU and memory come from the last sample of the service; without the service running they show as `-`.

#### Examples

```bash
{{bin}} docker info   # Engine summary
```

```bash
{{bin}} docker info --json   # summary in JSON
```

```bash
{{bin}} docker info --json | jq .data.version   # the version only
```

```bash
{{bin}} docker info --json | jq .data.containers   # containers by state
```

```bash
{{bin}} docker info --no-color   # text without colors
```

### `{{bin}} docker containers`

Lists the containers with short ID, name, image, state, status, ports, CPU, memory and creation.

#### Syntax

```bash
{{bin}} docker containers
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `ID`, `NAME`, `IMAGE`, `STATE`, `STATUS`, `PORTS` (`8080→80/tcp`), `CPU`, `MEMORY` and `CREATED`. `data` is the list with `id`, `short_id`, `name`, `image`, `state`, `status`, `ports` (`ip`, `private`, `public`, `type`), `cpu_percent`, `mem_bytes` and `created`.

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The data hold for the moment of the read. CPU and memory come from the last sample of the service; without the service running they show as `-`.

#### Examples

```bash
{{bin}} docker containers   # every container
```

```bash
{{bin}} docker containers --json   # list in JSON
```

```bash
{{bin}} docker containers --json | jq -r '.data[] | select(.state == "running") | .name'   # running ones only
```

```bash
{{bin}} docker containers --json | jq '.data | length'   # how many containers
```

```bash
{{bin}} docker containers --no-color   # table without colors
```

### `{{bin}} docker services`

Lists the Swarm services with mode, replicas and image; outside a Swarm manager the list is empty.

#### Syntax

```bash
{{bin}} docker services
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `NAME`, `MODE`, `REPLICAS` and `IMAGE`. `data` is the list with `id`, `name`, `mode` (`replicated` or `global`), `replicas` (`null` in global mode) and `image`.

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Outside a Swarm manager the list is empty, without an error. Services have no actions here.

#### Examples

```bash
{{bin}} docker services   # Swarm services
```

```bash
{{bin}} docker services --json   # list in JSON
```

```bash
{{bin}} docker services --json | jq -r '.data[] | "\(.name) \(.replicas)"'   # name and replicas
```

```bash
{{bin}} docker services --json | jq '[.data[] | select(.mode == "global")]'   # global ones only
```

```bash
{{bin}} docker services --no-color   # table without colors
```

### `{{bin}} docker networks`

Lists the networks with driver, scope and attached containers.

#### Syntax

```bash
{{bin}} docker networks
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `ID`, `NAME`, `DRIVER`, `SCOPE` and `CONTAINERS`. `data` is the list with `id`, `name`, `driver`, `scope` and `containers` (count).

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The data hold for the moment of the read. CPU and memory come from the last sample of the service; without the service running they show as `-`.

#### Examples

```bash
{{bin}} docker networks   # Engine networks
```

```bash
{{bin}} docker networks --json   # list in JSON
```

```bash
{{bin}} docker networks --json | jq -r '.data[] | select(.containers == 0) | .name'   # networks without containers
```

```bash
{{bin}} docker networks --json | jq -r '.data[] | select(.driver == "overlay") | .name'   # overlay networks
```

```bash
{{bin}} docker networks --no-color   # table without colors
```

### `{{bin}} docker volumes`

Lists the volumes with driver, mount point and the size of the last measurement of the service.

#### Syntax

```bash
{{bin}} docker volumes
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `NAME`, `DRIVER`, `MOUNTPOINT`, `SIZE` and `MEASURED`. Without a measurement the size shows as `measuring`. `data` is the list with `name`, `driver`, `mountpoint`, `size_bytes` (`null` without a measurement) and `size_measured_at`.

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The size comes from the periodic measurement of the service (`du` of the volumes); without the service installed the sizes stay as `measuring`.

#### Examples

```bash
{{bin}} docker volumes   # volumes and sizes
```

```bash
{{bin}} docker volumes --json   # list in JSON
```

```bash
{{bin}} docker volumes --json | jq -r '.data[] | select(.size_bytes == null) | .name'   # volumes not measured yet
```

```bash
{{bin}} docker volumes --json | jq '[.data[].size_bytes // 0] | add'   # sum of the measured sizes
```

```bash
{{bin}} docker volumes --no-color   # table without colors
```

### `{{bin}} docker images`

Lists the images with tags, size, creation and how many containers use each one.

#### Syntax

```bash
{{bin}} docker images
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `ID`, `TAGS`, `SIZE`, `CREATED` and `IN USE`. `data` is the list with `id`, `tags`, `size_bytes`, `created` and `in_use` (containers that use the image, stopped ones included).

#### Persistent effects

None. It reads the Engine through the socket and, for the sizes, the service database read-only.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The data hold for the moment of the read. CPU and memory come from the last sample of the service; without the service running they show as `-`.

#### Examples

```bash
{{bin}} docker images   # local images
```

```bash
{{bin}} docker images --json   # list in JSON
```

```bash
{{bin}} docker images --json | jq -r '.data[] | select(.in_use == 0) | .tags[0]'   # unused images
```

```bash
{{bin}} docker images --json | jq '[.data[].size_bytes] | add'   # total space of the images
```

```bash
{{bin}} docker images --no-color   # table without colors
```

### `{{bin}} docker logs`

Reads or follows live logs of a container or Docker Swarm service through the Docker Engine API.

#### Syntax

```bash
{{bin}} docker logs <kind> <ref> [--follow] [--tail <lines>] [--since <duration>] [--timestamps]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `kind` | – | `container`, `service` | – | yes | R, O, L, S | Target kind for the log query. |
| `ref` | – | text | – | yes | R, O, L, S | Full ID, short ID or name of the container or service. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--follow` | `-f` | flag | `false` | no | R, O, L, S | Follows new log lines until interrupted. |
| `--tail` `<lines>` | `-n` | integer from 1 to 5000 | `200` | no | R, O, L, S | Number of trailing lines to read before exiting or following. |
| `--since` `<duration>` | – | text | – | no | R, O, L, S | Shows logs since a relative duration (`10m`, `1h`), Unix timestamp or ISO 8601 date. |
| `--timestamps` | `-t` | flag | `true` | no | R, O, L, S | Includes the timestamp of each line in the output. |

#### Output

In text mode, prints each line with timestamp (when enabled), task and node in brackets for Swarm services (`[task@node]`) and `[stderr]` for error lines. When no lines match, prints `No log lines in this range.`. With `--json`, `data` carries `kind`, `ref`, `lines` (objects with `ts`, `stream`, `line` and, for services, `task` and `node`) and `truncated`. With `--follow --json`, emits one JSON line per event and closes with `data.streamed`.

#### Persistent effects

None. Logs are always read from the Engine and are not stored in `service.db`.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket) or missing target: `NOT_FOUND` (6). Invalid `kind`, `--tail` or `--since`: `USAGE` (2). Engine unreachable, Engine error or Swarm inactive when reading a service: `NETWORK_OR_API` (5). Ctrl+C during `--follow`: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--tail` accepts at most 5000 lines and each line is truncated at 16 KiB with a truncation marker. Containers with TTY come with `stream: "tty"`, without stdout and stderr separation.

#### Examples

```bash
{{bin}} docker logs container web-1 --tail 200   # last 200 lines of the container
```

```bash
{{bin}} docker logs service app_web --since 10m --json   # lines from the last 10 minutes in JSON
```

```bash
{{bin}} docker logs container web-1 --follow --timestamps   # follows live logs with timestamps
```

```bash
{{bin}} docker logs service app_web -n 50 --no-color   # last 50 lines without ANSI colors
```

```bash
{{bin}} docker logs service app_web --follow --json   # live stream as NDJSON
```

### `{{bin}} docker container`

Groups the actions on a container: `start`, `stop`, `restart` and `remove`.

#### Syntax

```bash
{{bin}} docker container <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not read the Engine; see the subcommands.

#### Examples

```bash
{{bin}} docker container start web-1   # starts the container
```

```bash
{{bin}} docker container stop web-1 --dry-run   # plan without stopping
```

```bash
{{bin}} docker container restart web-1 --json   # restart with result in JSON
```

```bash
{{bin}} docker container remove web-1 --yes --dry-run   # plan of the removal
```

```bash
{{bin}} docker containers --json   # containers in JSON
```

### `{{bin}} docker container start`

Starts a stopped container.

#### Syntax

```bash
{{bin}} docker container start <container> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | text | – | yes | R, O, L, S | Item of the action: the full ID, the short ID or the name of the container. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (`running`). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message. Ctrl+C during the action: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name.

#### Examples

```bash
{{bin}} docker container start web-1 --dry-run   # plan without running
```

```bash
{{bin}} docker container start web-1   # runs the action
```

```bash
{{bin}} docker container start web-1 --json   # result in JSON
```

```bash
{{bin}} docker container start web-1 && {{bin}} docker containers   # checks the state afterwards
```

```bash
{{bin}} docker container start a1b2c3d4e5f6 --dry-run --json   # by the short ID
```

### `{{bin}} docker container stop`

Stops a running container, with the default stop timeout of the Engine.

#### Syntax

```bash
{{bin}} docker container stop <container> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | text | – | yes | R, O, L, S | Item of the action: the full ID, the short ID or the name of the container. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (`exited`). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message. Ctrl+C during the action: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name. The action waits for the Engine for up to 60 s.

#### Examples

```bash
{{bin}} docker container stop web-1 --dry-run   # plan without running
```

```bash
{{bin}} docker container stop web-1   # runs the action
```

```bash
{{bin}} docker container stop web-1 --json   # result in JSON
```

```bash
{{bin}} docker container stop web-1 && {{bin}} docker containers   # checks the state afterwards
```

```bash
{{bin}} docker container stop a1b2c3d4e5f6 --dry-run --json   # by the short ID
```

### `{{bin}} docker container restart`

Restarts a container: stops it and starts it again.

#### Syntax

```bash
{{bin}} docker container restart <container> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | text | – | yes | R, O, L, S | Item of the action: the full ID, the short ID or the name of the container. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (`running`). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message. Ctrl+C during the action: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name. The action waits for the Engine for up to 60 s.

#### Examples

```bash
{{bin}} docker container restart web-1 --dry-run   # plan without running
```

```bash
{{bin}} docker container restart web-1   # runs the action
```

```bash
{{bin}} docker container restart web-1 --json   # result in JSON
```

```bash
{{bin}} docker container restart web-1 && {{bin}} docker containers   # checks the state afterwards
```

```bash
{{bin}} docker container restart a1b2c3d4e5f6 --dry-run --json   # by the short ID
```

### `{{bin}} docker container remove`

Removes a stopped container, without force; a running container is refused.

#### Syntax

```bash
{{bin}} docker container remove <container> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | text | – | yes | R, O, L, S | Item of the action: the full ID, the short ID or the name of the container. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (removed). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message (item in use, running container). Without `--yes` outside an interactive terminal: `USAGE` (2). Confirmation declined or Ctrl+C at the prompt: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name.

#### Examples

```bash
{{bin}} docker container remove web-1 --dry-run   # plan without running
```

```bash
{{bin}} docker container remove web-1 --yes   # removes with confirmation
```

```bash
{{bin}} docker container remove web-1 --yes --json   # result in JSON
```

```bash
{{bin}} docker container remove web-1   # asks before removing (interactive terminal)
```

```bash
{{bin}} docker container remove web-1 --yes --dry-run --json   # plan in JSON
```

### `{{bin}} docker service`

Groups the actions on a Docker Swarm service: `scale`, `restart` and `remove`.

#### Syntax

```bash
{{bin}} docker service <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not change Swarm; see the subcommands.

#### Examples

```bash
{{bin}} docker service scale app_web 3 --dry-run   # plan to scale to 3 replicas
```

```bash
{{bin}} docker service restart worker --dry-run   # plan to restart the service
```

```bash
{{bin}} docker service remove worker --yes --dry-run   # plan to remove a standalone service
```

```bash
{{bin}} docker services --json   # lists Swarm services in JSON
```

```bash
{{bin}} docker logs service app_web --tail 100   # trailing logs of the service
```

### `{{bin}} docker service scale`

Scales a replicated Docker Swarm service to the desired replica count.

#### Syntax

```bash
{{bin}} docker service scale <service> <replicas> [--service-version <index>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | text | – | yes | R, O, L, S | ID or name of the Swarm service. |
| `replicas` | – | integer from 0 to 100 | – | yes | R, O, L, S | Desired replica count. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` `<index>` | – | integer greater than or equal to 0 | current version | no | R, O, L, S | Expected Swarm service version index from the plan to prevent overwriting concurrent updates. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (current replicas, target and version) without updating the service. |

#### Output

Text with `✓`, the service name and the new replica count. `data` carries `kind`, `action`, `target`, `name`, `replicas`, `version` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `from`, `to`, `version` and `steps`.

#### Persistent effects

Updates the replica count in Swarm and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing or service not found: `NOT_FOUND` (6). Global service (no replicas), `replicas` outside `0-100` or invalid `--service-version`: `USAGE` (2). Machine outside a Swarm manager, version conflict (`409` / `out of sequence`) or Engine error: `NETWORK_OR_API` (5). Ctrl+C during the action: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only scales services in `replicated` mode. `global` services are refused because they run one task per node.

#### Examples

```bash
{{bin}} docker service scale app_web 3 --dry-run   # plan without changing the service
```

```bash
{{bin}} docker service scale app_web 3   # scales to 3 replicas
```

```bash
{{bin}} docker service scale app_web 3 --json   # result in JSON
```

```bash
{{bin}} docker service scale app_web 2 --service-version 14   # requires service version 14
```

```bash
{{bin}} docker service scale app_web 0 --dry-run --json   # plan to scale to zero in JSON
```

### `{{bin}} docker service restart`

Restarts the tasks of a Docker Swarm service by incrementing `TaskTemplate.ForceUpdate`.

#### Syntax

```bash
{{bin}} docker service restart <service> [--service-version <index>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | text | – | yes | R, O, L, S | ID or name of the Swarm service. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` `<index>` | – | integer greater than or equal to 0 | current version | no | R, O, L, S | Expected Swarm service version index from the plan to prevent overwriting concurrent updates. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (`ForceUpdate` and version) without updating the service. |

#### Output

Text with `✓` and the restarted service name. `data` carries `kind`, `action`, `target`, `name`, `forceUpdate`, `version` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `forceUpdate`, `version` and `steps`.

#### Persistent effects

Increments `TaskTemplate.ForceUpdate` in Swarm and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing or service not found: `NOT_FOUND` (6). Invalid `--service-version`: `USAGE` (2). Machine outside a Swarm manager, version conflict (`409` / `out of sequence`) or Engine error: `NETWORK_OR_API` (5). Ctrl+C during the action: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The restart follows the update policy configured on the Swarm service. It does not change image or environment variables.

#### Examples

```bash
{{bin}} docker service restart worker --dry-run   # plan without restarting
```

```bash
{{bin}} docker service restart worker   # restarts the service
```

```bash
{{bin}} docker service restart worker --json   # result in JSON
```

```bash
{{bin}} docker service restart worker --service-version 8   # requires service version 8
```

```bash
{{bin}} docker service restart worker --dry-run --json   # plan in JSON
```

### `{{bin}} docker service remove`

Removes a standalone Docker Swarm service; services belonging to a stack are refused.

#### Syntax

```bash
{{bin}} docker service remove <service> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | text | – | yes | R, O, L, S | ID or name of the standalone Swarm service. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without removing the service. |

#### Output

Text with `✓` and the removed service name. `data` carries `kind`, `action`, `target`, `name` and `log`. With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Removes the service from Swarm and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing or service not found: `NOT_FOUND` (6). Service with the `com.docker.stack.namespace` label (belongs to a stack) or missing `--yes` outside an interactive terminal: `USAGE` (2). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5). Confirmation declined or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Never removes a service that belongs to a Swarm stack on its own and never deletes associated volumes or networks.

#### Examples

```bash
{{bin}} docker service remove worker --dry-run   # plan without removing
```

```bash
{{bin}} docker service remove worker --yes   # removes with confirmation
```

```bash
{{bin}} docker service remove worker --yes --json   # result in JSON
```

```bash
{{bin}} docker service remove worker   # asks before removing (interactive terminal)
```

```bash
{{bin}} docker service remove worker --yes --dry-run --json   # plan in JSON
```

### `{{bin}} docker stacks`

Lists Docker Swarm stacks (running and stopped stacks registered in `managed_stacks`), with service count, replicas, origin, source file path and last update.

#### Syntax

```bash
{{bin}} docker stacks [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `NAME`, `STATUS`, `SERVICES`, `REPLICAS`, `ORIGIN` (`adopted`, `setupvibe`, `portainer` or `none`), `SOURCE` (absolute path to the source file, `no source file` or missing-file notice) and `UPDATED`. With `--json`, `data.stacks` lists each stack with `name`, `services`, `runningReplicas`, `desiredReplicas`, `origin`, `status`, `updatedAt` and `source` (`path`, `sha256`, `origin`, `missing`, `adoptedAt`, `deployedAt`, `deployedSha256` and `drift`).

#### Persistent effects

None. On the first read after migration `0006_managed_stacks`, registers existing files under `~/.setupvibe/stacks/<name>/stack.yml` and `~/.setupvibe/portainer/stack.yml` into `managed_stacks` in `service.db`.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing: `NOT_FOUND` (6). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Reads only Docker Swarm stacks (`com.docker.stack.namespace` label) and records in `managed_stacks` in `service.db`. Stacks without a registered source file appear read-only until adopted with `docker stack adopt`. Does not list standalone `docker compose` projects outside Swarm.

#### Examples

```bash
{{bin}} docker stacks   # lists Swarm stacks as a table
```

```bash
{{bin}} docker stacks --json   # lists stacks and source metadata in JSON
```

```bash
{{bin}} docker stacks --no-color   # table without ANSI colors
```

```bash
{{bin}} docker stacks --help   # help and exit codes of the command
```

```bash
{{bin}} docker stacks --json | jq '.data.stacks[] | select(.origin == "none")'   # filters stacks without a source file
```

### `{{bin}} docker stack`

Groups the operations on a Docker Swarm stack: `show`, `candidates`, `adopt`, `release`, `graph`, `save`, `deploy` and `remove`.

#### Syntax

```bash
{{bin}} docker stack <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. Saving, deploying and removing require Docker CLI 25 or later. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not change Swarm or disk; see the subcommands. SetupVibe does not reconstruct YAML from running services: editing and deploying always use the source file registered in `managed_stacks`.

#### Examples

```bash
{{bin}} docker stack show redis   # services, resources and source file of the redis stack
```

```bash
{{bin}} docker stack candidates redis   # finds candidate source files for the redis stack
```

```bash
{{bin}} docker stack graph redis   # topology map and diff for the redis stack
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run   # adoption plan for the source file
```

```bash
{{bin}} docker stack deploy demo --dry-run   # deploy plan for the demo stack
```

### `{{bin}} docker stack show`

Shows services, networks, configs, secrets and registered source file metadata of a Docker Swarm stack.

#### Syntax

```bash
{{bin}} docker stack show <name> [--yaml]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Swarm stack name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yaml` | – | flag | `false` | no | R, O, L, S | Prints only the registered source YAML file content. |

#### Output

Text with the stack summary, source file path, short SHA-256, adoption and last deploy dates, drift warning when the file changed since the last deploy, services table (`ID`, `NAME`, `MODE`, `REPLICAS`, `IMAGE`), networks, configs and secrets. With `--yaml`, prints only the source file YAML. With `--json`, `data` carries `name`, `status`, `origin`, `source`, `services`, `networks`, `configs`, `secrets` and `file`.

#### Persistent effects

None.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group, on a Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing, stack not found or `--yaml` on a stack without a registered source file (or missing on disk): `NOT_FOUND` (6). Invalid name: `USAGE` (2). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Stacks created outside SetupVibe appear with `origin: none` and `no source file` (read-only) until bound to a source file with `docker stack adopt`.

#### Examples

```bash
{{bin}} docker stack show redis   # full detail of the redis stack
```

```bash
{{bin}} docker stack show redis --json   # structured detail with source metadata in JSON
```

```bash
{{bin}} docker stack show portainer --yaml   # prints only the registered source YAML of Portainer
```

```bash
{{bin}} docker stack show redis --no-color   # output without ANSI colors
```

```bash
{{bin}} docker stack show redis --json | jq '.data.source'   # reads source path, sha256 and drift
```

### `{{bin}} docker stack candidates`

Scans the directories configured in `docker.stackSearchPaths` for `*.yml` and `*.yaml` files containing `services:` and ranks the closest matches for each running Swarm stack.

#### Syntax

```bash
{{bin}} docker stack candidates [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | no | R, O, L, S | Optional stack name to filter. |

##### Options

None.

#### Output

Table with `STACK`, `STATE` (`managed` or `unmanaged`), `SCORE`, `COMMON` (matching services) and `PATH`, listing up to 5 candidates per stack ranked by similarity (matching service names without the `<stack>_` prefix and matching images without digest). With `--json`, `data` carries `stacks` (each with `name`, `managed`, `sourcePath` and `candidates` containing `path`, `score`, `common`, `missing`, `extraInFile` and `imageMatches`), `searchPaths` and `partial`.

#### Persistent effects

None.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or `DOCKER_HOST` with `unix://`) on a Swarm manager node and read permission on the directories in `docker.stackSearchPaths`. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing or filtered stack not found: `NOT_FOUND` (6). Invalid name: `USAGE` (2). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Scans up to depth 3, ignores `node_modules`, `.git` and hidden folders, skips files over 512 KiB or non-YAML files without `services:`, and stops after 5 seconds (reporting `partial: true`). Default search paths (`~/stacks*,~/stacks-internos,/opt/stacks,/srv,~`) can be changed via `docker.stackSearchPaths`.

#### Examples

```bash
{{bin}} docker stack candidates   # lists candidate source files for all Swarm stacks
```

```bash
{{bin}} docker stack candidates redis   # lists up to 5 top candidates for the redis stack
```

```bash
{{bin}} docker stack candidates redis --json   # candidates, scores and matching services in JSON
```

```bash
{{bin}} docker stack candidates --no-color   # table without ANSI colors
```

```bash
{{bin}} docker stack candidates --json | jq '.data.stacks[] | {name, top: .candidates[0].path}'   # top candidate per stack
```

### `{{bin}} docker stack adopt`

Binds a Docker Swarm stack to its Compose source file in the `managed_stacks` table of `service.db`, showing the file-vs-Swarm service comparison beforehand.

#### Syntax

```bash
{{bin}} docker stack adopt <name> --file <path> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Swarm stack name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | `-f` | path | – | yes | R, O, L, S | Path to the Compose source file on disk. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms adoption without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan with file-vs-Swarm comparison without writing to `service.db`. |

#### Output

In plan mode (`--dry-run`), prints the resolved absolute path, current SHA-256, services in common, services only in the file and services only in Swarm. On execution, prints `✓`, the bound path and the log path. With `--json`, `data` carries `name`, `path`, `sha256`, `comparison` (`common`, `onlyInFile`, `onlyInSwarm`, `imageMatches`), `steps` and `log`.

#### Persistent effects

Writes or updates the stack row in `managed_stacks` in `~/.setupvibe/service.db` with the resolved real absolute path (no symlinks), `source_sha256`, `origin: "adopted"` and `adopted_at`, and writes the run log in `~/.setupvibe/logs/`. Does not modify the source file or Swarm services. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or `DOCKER_HOST` with `unix://`) on a Swarm manager node and read permission on the source file. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings or unreadable source file: `PERMISSION` (7). Missing file or missing Docker: `NOT_FOUND` (6). Invalid name, file over 512 KiB, YAML without `services:`, no service in common with a running stack, file already bound to another stack, or missing `--yes` outside an interactive terminal: `USAGE` (2). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5). Confirmation declined or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A single source file cannot be bound to two stacks at the same time. Stopped stacks (no running services) can be adopted as long as the file is valid YAML with `services:`.

#### Examples

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run   # plan and comparison without writing
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --yes   # adopts the source file of redis
```

```bash
{{bin}} docker stack adopt redis -f ~/stacks-internos/redis/redis.yaml --yes --json   # adopts and returns JSON
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run --json   # file-vs-Swarm comparison in JSON
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --no-color --dry-run   # plan without ANSI colors
```

### `{{bin}} docker stack release`

Removes a stack binding from the `managed_stacks` table of `service.db` without touching the source file on disk or Docker Swarm services.

#### Syntax

```bash
{{bin}} docker stack release <name> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Name of the currently managed stack. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms release without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without changing `service.db`. |

#### Output

In plan mode (`--dry-run`), reports the bound source file that will remain untouched. On execution, prints `✓` and the log path. With `--json`, `data` carries `name`, `released`, `sourcePath`, `steps` and `log`.

#### Persistent effects

Deletes only the stack row from `managed_stacks` in `~/.setupvibe/service.db` and writes the run log in `~/.setupvibe/logs/`. The source file, version history under `versions/` and running Swarm services remain intact. With `--dry-run`, nothing is changed.

#### Permissions

Access to `~/.setupvibe/service.db` and the Docker socket. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7). Stack not registered in `managed_stacks`: `NOT_FOUND` (6). Invalid name or missing `--yes` outside an interactive terminal: `USAGE` (2). Engine error: `NETWORK_OR_API` (5). Confirmation declined or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Once released, the stack keeps running in Swarm in read-only mode until adopted again.

#### Examples

```bash
{{bin}} docker stack release redis --dry-run   # release plan without changing the database
```

```bash
{{bin}} docker stack release redis --yes   # stops managing redis without touching the file
```

```bash
{{bin}} docker stack release redis --yes --json   # releases and returns JSON
```

```bash
{{bin}} docker stack release redis --dry-run --json   # plan in JSON
```

```bash
{{bin}} docker stack release redis --dry-run --no-color   # plan without ANSI colors
```

### `{{bin}} docker stack graph`

Builds the topology graph of a Docker Swarm stack (services, networks, volumes, secrets, configs and published ports) with links and the file-vs-Swarm diff.

#### Syntax

```bash
{{bin}} docker stack graph <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Swarm stack name. |

##### Options

None.

#### Output

Table with `KIND` (`service`, `network`, `volume`, `secret`, `config` or `port`), `LABEL`, `REPLICAS`, `STATUS` (`ok`, `so-no-arquivo`, `so-no-swarm`, `diferente`, `external` or `local`) and `IMAGE`, followed by differences when present. With `--json`, `data` carries `name`, `source`, `nodes`, `edges` and `diff`.

#### Persistent effects

None.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or `DOCKER_HOST` with `unix://`) on a Swarm manager node and read permission on the source file when the stack is managed. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing or stack not found in Swarm or `managed_stacks`: `NOT_FOUND` (6). Invalid name: `USAGE` (2). Machine outside a Swarm manager or Engine error: `NETWORK_OR_API` (5).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

When the stack has no registered source file, the graph is built from Swarm state alone and displays a notice. Compose extension keys (`x-`) are ignored when building the graph.

#### Examples

```bash
{{bin}} docker stack graph redis   # table of nodes and status for the redis stack
```

```bash
{{bin}} docker stack graph redis --json   # nodes, edges and diff in JSON
```

```bash
{{bin}} docker stack graph redis --no-color   # output without ANSI colors
```

```bash
{{bin}} docker stack graph redis --json | jq '.data.diff'   # lists only differences between file and Swarm
```

```bash
{{bin}} docker stack graph redis --json | jq '.data.edges'   # lists service-to-resource and port edges
```

### `{{bin}} docker stack save`

Validates a stack YAML with `docker stack config -c -` (in the source file's directory so relative paths resolve) and writes directly to the managed stack's source file with a SHA-256 lock, keeping up to 10 previous versions in `~/.setupvibe/stacks/<name>/versions/`. For a brand-new stack, creates `~/.setupvibe/stacks/<name>/stack.yml` and registers it in `managed_stacks`.

#### Syntax

```bash
{{bin}} docker stack save <name> --file <path> [--base-sha256 <hex>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Stack name (lowercase letters, digits, hyphens and underscores, up to 63 characters). |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | `-f` | path or `-` | – | yes | R, O, L, S | Path to the YAML file, or `-` to read from standard input. |
| `--base-sha256` `<hex>` | – | hex string | – | no (required for managed stacks) | R, O, L, S | Expected SHA-256 of the current source file; refuses to write if the file changed externally. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Validates name, size and syntax with `docker stack config` without writing to disk. |

#### Output

Text with `✓`, saved source file path and archived version when the content changed. With `--json`, `data` carries `name`, `saved`, `dryRun`, `path`, `origin`, `size`, `sha256`, `version` and `log`.

#### Persistent effects

For a managed stack, archives the previous content to `~/.setupvibe/stacks/<name>/versions/<YYYYMMDD-HHMMSS>.yml` (`0600` inside `0700`, keeping at most 10 versions), writes the exact text in place via atomic swap preserving file mode and updates `source_sha256` in `managed_stacks`. For a new stack, creates `~/.setupvibe/stacks/<name>/stack.yml` (`0600`) and registers it in `managed_stacks` with `origin: "setupvibe"`. Always writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket, Docker CLI 25 or later installed to run `docker stack config`, and write permission on the source file (or `~/.setupvibe/stacks/` for a new stack). With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings or unwritable source file: `PERMISSION` (7). Input file not found, source file missing on disk or missing `docker` CLI: `NOT_FOUND` (6). Invalid name, existing Swarm stack without an adopted source file, missing or mismatched `--base-sha256` (conflict), empty YAML, size above 512 KiB or error returned by `docker stack config`: `USAGE` (2), leaving the current file untouched. Engine or CLI error: `NETWORK_OR_API` (5). Ctrl+C during validation: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Maximum size is 512 KiB per YAML file. Saving identical content does not create a new file in `versions/`. Running stacks without a `managed_stacks` record are refused: adopt the source file first with `docker stack adopt`. Does not deploy to Swarm: run `docker stack deploy` afterwards.

#### Examples

```bash
{{bin}} docker stack save demo --file ./stack.yml --dry-run   # validates without writing
```

```bash
{{bin}} docker stack save demo --file ./stack.yml   # creates and registers a new stack in ~/.setupvibe/stacks/demo/stack.yml
```

```bash
{{bin}} docker stack save redis -f ./redis.yml --base-sha256 <hex> --json   # updates managed stack with SHA-256 lock
```

```bash
{{bin}} docker stack save demo --file - --dry-run < ./stack.yml   # validates YAML read from stdin
```

```bash
{{bin}} docker stack save demo --file ./stack.yml --dry-run --json   # validation result in JSON
```

### `{{bin}} docker stack deploy`

Validates the registered source file in its own directory and deploys the Docker Swarm stack, with a plan preview, confirmation and recording of `deployed_at` and `deployed_sha256` in `managed_stacks`.

#### Syntax

```bash
{{bin}} docker stack deploy <name> [--prune] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Name of the stack with a registered source file. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--prune` | – | flag | `false` | no | R, O, L, S | Removes stack services no longer defined in the source file. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the deploy without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (services to create, update and remove with `--prune`) without changing Swarm. |

#### Output

In plan mode (`--dry-run`), lists services to create, update and remove (with `--prune`), plus warnings (such as the Portainer notice). On execution, prints `✓`, CLI output and log path. With `--json`, `data` carries `name`, `file`, `origin`, `prune`, `create`, `update`, `remove`, `warnings` and `steps` (or `log` on execution).

#### Persistent effects

Validates with `docker stack config` and runs `docker stack deploy --detach=true --with-registry-auth -c <source-file> <name>` (with `--prune` when requested) using the source file's directory as working directory, records `deployed_at` and `deployed_sha256` in `managed_stacks`, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is changed.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or `DOCKER_HOST` with `unix://`), Docker CLI 25 or later installed and an active Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Stack without a registered source file, source file missing on disk or missing `docker` CLI: `NOT_FOUND` (6). Invalid name, file rejected by `docker stack config` or missing `--yes` outside an interactive terminal: `USAGE` (2). Machine outside a Swarm manager or `docker` CLI error (120 s timeout): `NETWORK_OR_API` (5). Confirmation declined or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Requires a registered source file in `managed_stacks` before deploying (for external stacks, bind the file with `docker stack adopt`). Runs with `--detach=true`: follow replica convergence with `docker stack show`.

#### Examples

```bash
{{bin}} docker stack deploy demo --dry-run   # deploy plan without changing Swarm
```

```bash
{{bin}} docker stack deploy demo --prune --dry-run   # plan including services to remove
```

```bash
{{bin}} docker stack deploy demo --yes   # applies the source file to Swarm
```

```bash
{{bin}} docker stack deploy demo --prune --yes --json   # applies with prune and returns JSON
```

```bash
{{bin}} docker stack deploy demo --dry-run --json   # deploy plan in JSON
```

### `{{bin}} docker stack remove`

Removes a Docker Swarm stack and optionally deletes the SetupVibe-managed stack directory and version history. Never deletes the source file of an adopted stack.

#### Syntax

```bash
{{bin}} docker stack remove <name> [--delete-file] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | yes | R, O, L, S | Swarm stack name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--delete-file` | – | flag | `false` | no | R, O, L, S | Deletes `~/.setupvibe/stacks/<name>/` and version history (`versions/`); never deletes an adopted stack's source file. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (services, networks, configs and secrets to remove) without changing Swarm. |

#### Output

In plan mode (`--dry-run`), lists services, networks, configs, secrets and warnings. On execution, prints `✓` and the log path. With `--json`, `data` carries `name`, `deleteFile`, `origin`, `services`, `networks`, `configs`, `secrets`, `warnings` and `steps` (or `log` on execution).

#### Persistent effects

Runs `docker stack rm <name>` against the service socket and writes the run log in `~/.setupvibe/logs/`. When `--delete-file` is set, deletes only the SetupVibe stack directory under `~/.setupvibe/stacks/<name>/` and removes the `managed_stacks` row for SetupVibe-created stacks; for `origin: "adopted"`, the source file on disk is preserved. Without `--delete-file`, the stack stays registered and appears as stopped. With `--dry-run`, nothing is changed.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or `DOCKER_HOST` with `unix://`), Docker CLI 25 or later installed and an active Swarm manager node. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Missing stack or missing `docker` CLI: `NOT_FOUND` (6). Invalid name or missing `--yes` outside an interactive terminal: `USAGE` (2). Machine outside a Swarm manager or `docker` CLI error (120 s timeout): `NETWORK_OR_API` (5). Confirmation declined or Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

External volumes are not deleted by `docker stack rm`. The source file of an adopted stack is never deleted, even with `--delete-file`. For `portainer`, the plan warns that it is managed by the `portainer` item of SetupVibe.

#### Examples

```bash
{{bin}} docker stack remove demo --dry-run   # removal plan without changing Swarm
```

```bash
{{bin}} docker stack remove demo --yes   # removes from Swarm and keeps the source file
```

```bash
{{bin}} docker stack remove demo --delete-file --yes   # removes from Swarm and deletes ~/.setupvibe/stacks/demo/
```

```bash
{{bin}} docker stack remove demo --delete-file --dry-run --json   # plan with SetupVibe file deletion in JSON
```

```bash
{{bin}} docker stack remove demo --yes --json   # removal result in JSON
```

### `{{bin}} docker image`

Groups the action on an image: `remove`.

#### Syntax

```bash
{{bin}} docker image <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not read the Engine; see the subcommands.

#### Examples

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plan without removing
```

```bash
{{bin}} docker image remove nginx:1.27 --yes   # confirmed removal
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --json   # result in JSON
```

```bash
{{bin}} docker images   # images to check
```

```bash
{{bin}} docker images --json   # images in JSON
```

### `{{bin}} docker image remove`

Removes an image no container uses, without force.

#### Syntax

```bash
{{bin}} docker image remove <image> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `image` | – | text | – | yes | R, O, L, S | Item of the action: the image reference (`nginx:1.27`) or the ID. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (removed). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message (item in use, running container). Without `--yes` outside an interactive terminal: `USAGE` (2). Confirmation declined or Ctrl+C at the prompt: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name.

#### Examples

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plan without running
```

```bash
{{bin}} docker image remove nginx:1.27 --yes   # removes with confirmation
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --json   # result in JSON
```

```bash
{{bin}} docker image remove nginx:1.27   # asks before removing (interactive terminal)
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --dry-run --json   # plan in JSON
```

### `{{bin}} docker volume`

Groups the action on a volume: `remove`.

#### Syntax

```bash
{{bin}} docker volume <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not read the Engine; see the subcommands.

#### Examples

```bash
{{bin}} docker volume remove pgdata --dry-run   # plan without removing
```

```bash
{{bin}} docker volume remove pgdata --yes   # confirmed removal
```

```bash
{{bin}} docker volume remove pgdata --yes --json   # result in JSON
```

```bash
{{bin}} docker volumes   # volumes and sizes
```

```bash
{{bin}} docker volumes --json   # volumes in JSON
```

### `{{bin}} docker volume remove`

Removes a volume no container uses, without force; the data of the volume are lost.

#### Syntax

```bash
{{bin}} docker volume remove <name> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Item of the action: the volume name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (removed). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message (item in use, running container). Without `--yes` outside an interactive terminal: `USAGE` (2). Confirmation declined or Ctrl+C at the prompt: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name.

#### Examples

```bash
{{bin}} docker volume remove pgdata --dry-run   # plan without running
```

```bash
{{bin}} docker volume remove pgdata --yes   # removes with confirmation
```

```bash
{{bin}} docker volume remove pgdata --yes --json   # result in JSON
```

```bash
{{bin}} docker volume remove pgdata   # asks before removing (interactive terminal)
```

```bash
{{bin}} docker volume remove pgdata --yes --dry-run --json   # plan in JSON
```

### `{{bin}} docker network`

Groups the action on a network: `remove`.

#### Syntax

```bash
{{bin}} docker network <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group itself does not read the Engine; see the subcommands.

#### Examples

```bash
{{bin}} docker network remove app-net --dry-run   # plan without removing
```

```bash
{{bin}} docker network remove app-net --yes   # confirmed removal
```

```bash
{{bin}} docker network remove app-net --yes --json   # result in JSON
```

```bash
{{bin}} docker networks   # networks to check
```

```bash
{{bin}} docker networks --json   # networks in JSON
```

### `{{bin}} docker network remove`

Removes a network without attached containers.

#### Syntax

```bash
{{bin}} docker network remove <network> [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `network` | – | text | – | yes | R, O, L, S | Item of the action: the ID or the name of the network. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | no | R, O, L, S | Confirms the removal without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan (item, current state and step) without calling the Engine for the action. |

#### Output

Text with `✓`, the action, the name, the short ID and the state after the action (removed). `data` carries `kind`, `action`, `target`, `name`, `state` and `log` (path of the run log). With `--dry-run`, `data` carries `dryRun: true` and `steps`.

#### Persistent effects

Writes the run log in `~/.setupvibe/logs/` with the start and end events, shown by the Logs tab of the TUI and by the web. With `--dry-run`, nothing is written.

#### Permissions

Access to the Docker socket (`/var/run/docker.sock`, or the `unix://` path of `DOCKER_HOST`): root or a user in the `docker` group. With a service account in this home, the Docker access of the service settings must be on.

#### Refusals and exit codes

Docker access off in the service settings: `PERMISSION` (7), without opening the socket. Socket without read permission: `PERMISSION` (7). Docker missing (no socket): `NOT_FOUND` (6), with the `install docker` command of the edition. Engine that does not answer or answers with an error: `NETWORK_OR_API` (5).

Missing item: `NOT_FOUND` (6). The Engine refused the action: `NETWORK_OR_API` (5), with the Engine message (item in use, running container). Without `--yes` outside an interactive terminal: `USAGE` (2). Confirmation declined or Ctrl+C at the prompt: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never forces: the action matches the Engine one without `force`. SetupVibe does not restart the Docker service nor touch containers you did not name.

#### Examples

```bash
{{bin}} docker network remove app-net --dry-run   # plan without running
```

```bash
{{bin}} docker network remove app-net --yes   # removes with confirmation
```

```bash
{{bin}} docker network remove app-net --yes --json   # result in JSON
```

```bash
{{bin}} docker network remove app-net   # asks before removing (interactive terminal)
```

```bash
{{bin}} docker network remove app-net --yes --dry-run --json   # plan in JSON
```

### `{{bin}} proxmox`

Groups the reading and the actions on Proxmox VE servers: connections, nodes, VMs, LXC containers, storage, images, bridges, network of the nodes, access, firewall, cluster, high availability, console, power, creation, resources, disks, network cards, snapshots, backups, clone, migration and removal. Each server is a connection, through the API with a token or through `pvesh` when SetupVibe runs on the node itself.

#### Syntax

```bash
{{bin}} proxmox  <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In the configuration of a machine, it changes cores, memory, swap, name, description, automatic start, disks and network cards. It downloads ISOs and templates from the internet to the node, but does not upload files from this computer. It opens in the terminal the text console of a machine and the shell of a node; the graphical console stays in the browser. It creates, changes and removes bridges, VLANs and bonds of a node; Open vSwitch and SDN are only read. Joining a cluster is done with `pvecm add`, on the node: SetupVibe checks it and shows the command, without taking the password.

#### Examples

```bash
{{bin}} proxmox connection list   # registered servers
```

```bash
{{bin}} proxmox nodes   # nodes with CPU, memory and disk
```

```bash
{{bin}} proxmox guests --json   # VMs and containers in JSON
```

```bash
{{bin}} proxmox storage   # storage of each node
```

```bash
{{bin}} proxmox guest shutdown 100 --dry-run   # plan without shutting down
```

### `{{bin}} proxmox connection`

Groups the registration of Proxmox servers: `list`, `add`, `test` and `remove`.

#### Syntax

```bash
{{bin}} proxmox connection <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A connection cannot be edited. To change the address or the token, remove it and add it again.

#### Examples

```bash
{{bin}} proxmox connection list   # registered servers
```

```bash
{{bin}} proxmox connection list --json   # the same data in JSON
```

```bash
{{bin}} proxmox connection test casa   # checks access and version
```

```bash
{{bin}} proxmox connection add pve1 --local --dry-run   # plan to use the current node
```

```bash
{{bin}} proxmox connection remove casa --dry-run   # removal plan
```

### `{{bin}} proxmox connection list`

Lists the registered servers with address, token identifier, version and last test. The secret never shows.

#### Syntax

```bash
{{bin}} proxmox connection list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `NAME`, `MODE`, `ADDRESS`, `TOKEN`, `VERSION`, `TESTED` and `WARNING`. Without connections, the text shows the command that adds the first one. `data.connections` carries `name`, `mode` (`api` or `local`), `url`, `tokenId`, `tlsVerify`, `createdAt`, `testedAt` and `version`, plus `warning` when TLS verification is off.

#### Persistent effects

None. It reads the local registry.

#### Permissions

Read access to `~/.setupvibe/service.db` by the current account. The command does not call the servers and does not open the vault.

#### Refusals and exit codes

State database unreadable or created by a newer version: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`VERSION` and `TESTED` come from the last `connection test`, not from the moment of the query.

#### Examples

```bash
{{bin}} proxmox connection list   # table of connections
```

```bash
{{bin}} proxmox connection list --json   # JSON envelope
```

```bash
{{bin}} proxmox connection list --json | jq -r '.data.connections[].name'   # only the names
```

```bash
{{bin}} proxmox connection list --json | jq '.data.connections[] | select(.tlsVerify == false)'   # connections without TLS verification
```

```bash
{{bin}} proxmox connection list --no-color   # output without color
```

### `{{bin}} proxmox connection add`

Registers a Proxmox server through the API, with address and token, or this machine through `pvesh` when it is a node. The token secret never goes as an argument: it comes from an environment variable, from standard input or from the credential `proxmox.<name>` already in the vault.

#### Syntax

```bash
{{bin}} proxmox connection add <name> --url <url> --token-id <id> [--token-env <variable> | --token-stdin] [--insecure] [--dry-run]
{{bin}} proxmox connection add <name> --local [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the connection: lower-case letters, digits and hyphens, up to 32, starting with a letter or a digit. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | text | – | yes, without `--local` | R, O, L, S | Address `https://host[:port]`, without a path or a user. Without a port, 8006 applies. Required without `--local`. |
| `--token-id` `<id>` | – | text | – | yes, without `--local` | R, O, L, S | Token identifier in the form `user@realm!id`, without the secret. Required without `--local`. |
| `--token-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the token secret. |
| `--token-stdin` | – | flag | `false` | no | R, O, L, S | Reads the token secret from standard input. Cannot be combined with `--token-env`. |
| `--insecure` | – | flag | `false` | no | R, O, L, S | Does not verify the TLS certificate of the server. The connection keeps a warning. |
| `--local` | – | flag | `false` | no | R, O, L, S | Uses `pvesh` on this machine, which must be a Proxmox node. Cannot be combined with address, token or `--insecure`. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the connection and the steps without writing anything. |

#### Output

Text with `✓`, the name, the address, the token identifier and the test command. `data` carries `connection` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `connection` and `steps`. The secret does not show in any output.

#### Persistent effects

Writes the connection to `~/.setupvibe/service.db`, the encrypted secret to `~/.setupvibe/credentials.json` under the name `proxmox.<name>` and the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is written.

#### Permissions

Write access to `~/.setupvibe/` by the current account. Nothing changes in the Proxmox server.

#### Refusals and exit codes

Name already in use, invalid address or identifier, empty `--token-env` variable, `--token-env` together with `--token-stdin`, or no secret given or kept in the vault: `USAGE` (2). Vault that does not open: `CREDENTIALS` (4). `--local` on a machine without `pvesh`: `NOT_FOUND` (6). State file without write permission: `PERMISSION` (7). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Adding does not reach the server. Run `connection test` next to check address, certificate and token. Write the token identifier in single quotes, because `!` has its own meaning in interactive shells.

#### Examples

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --dry-run   # plan without writing
```

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN   # secret in a variable
```

```bash
printf '%s' "$PVE_TOKEN" | {{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-stdin   # secret through standard input
```

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --insecure   # Proxmox's own certificate, on a trusted network
```

```bash
{{bin}} proxmox connection add pve1 --local --json   # the node itself, through pvesh
```

### `{{bin}} proxmox connection test`

Reads the version and the nodes of a connection to confirm address, certificate and token.

#### Syntax

```bash
{{bin}} proxmox connection test <name> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Connection name, as shown by `connection list`. |

##### Options

None.

#### Output

Text with `✓`, the connection name, the Proxmox VE version and the number of nodes. `data` carries `connection`, `version`, `release`, `nodes` and `testedAt`.

#### Persistent effects

Writes the version and the date of the test to the connection, in `~/.setupvibe/service.db`. The server does not change.

#### Permissions

On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. SetupVibe does not use `sudo` in this case. On a local connection, `pvesh` runs as root: a user other than root needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown connection: `NOT_FOUND` (6).

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The test confirms reading. It does not check whether the token also has the privileges of the power actions, snapshots, clone and removal.

#### Examples

```bash
{{bin}} proxmox connection test casa   # version and number of nodes
```

```bash
{{bin}} proxmox connection test casa --json   # JSON envelope
```

```bash
{{bin}} proxmox connection test casa --json | jq -r .data.version   # only the version
```

```bash
{{bin}} proxmox connection test casa && {{bin}} proxmox guests -c casa   # lists the machines if the test passes
```

```bash
{{bin}} proxmox connection test pve1   # local connection, through pvesh
```

### `{{bin}} proxmox connection remove`

Forgets a server and deletes the token secret from the vault. Proxmox, its VMs and its containers stay as they are.

#### Syntax

```bash
{{bin}} proxmox connection remove <name> --confirm <name> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Connection name, as shown by `connection list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The exact name of the connection again. Not needed only with `--dry-run`. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows what would be deleted, without deleting. |

#### Output

Text with `✓` and the removed name. `data` carries `name`, `removed` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `name` and `steps`.

#### Persistent effects

Deletes the connection from `~/.setupvibe/service.db` and the credential `proxmox.<name>` from the vault, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing changes.

#### Permissions

Write access to `~/.setupvibe/` by the current account. No permission in Proxmox.

#### Refusals and exit codes

Without `--confirm` carrying the exact name: `USAGE` (2), in an interactive terminal as well. Unknown connection: `NOT_FOUND` (6). Vault that does not open: `CREDENTIALS` (4). State file without write permission: `PERMISSION` (7). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The token stays valid in Proxmox. To revoke the access, delete the token in **Datacenter**, **Permissions**, **API Tokens** as well.

#### Examples

```bash
{{bin}} proxmox connection remove casa --dry-run   # removal plan
```

```bash
{{bin}} proxmox connection remove casa --confirm casa   # removes with the name repeated
```

```bash
{{bin}} proxmox connection remove casa --confirm casa --json   # result in JSON
```

```bash
{{bin}} proxmox connection remove casa --dry-run --json   # plan in JSON
```

```bash
{{bin}} proxmox connection list   # checks what is left
```

### `{{bin}} proxmox nodes`

Shows the nodes of the server with state, CPU, memory, root disk and uptime.

#### Syntax

```bash
{{bin}} proxmox nodes [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table with `NODE`, `STATUS`, `CPU`, `MEMORY`, `DISK` and `UPTIME`. `data` carries `connection` and `nodes`, each with `name`, `status` (`online`, `offline` or `unknown`), `cpu` from 0 to 1, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds` and `console`, with the address (`url`) and the command (`command`) of the shell of the node and `online`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. SetupVibe does not use `sudo` in this case. On a local connection, `pvesh` runs as root: a user other than root needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An offline node shows without measurements. Each call reads one connection.

#### Examples

```bash
{{bin}} proxmox nodes   # nodes of the only connection
```

```bash
{{bin}} proxmox nodes --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox nodes -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox nodes --json | jq -r '.data.nodes[] | select(.status != "online") | .name'   # nodes that are down
```

```bash
{{bin}} proxmox nodes --no-color   # output without color
```

### `{{bin}} proxmox node`

Groups the access to the shell of a node: `console`. To see the state of the nodes, use `proxmox nodes`.

#### Syntax

```bash
{{bin}} proxmox node <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in the subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It only opens the shell or shows its address. It does not change the configuration of the node.

#### Examples

```bash
{{bin}} proxmox node console pve1   # shell of the node in this terminal
```

```bash
{{bin}} proxmox node console pve1 --link   # address of the shell
```

```bash
{{bin}} proxmox node console pve1 --link --json   # address in JSON
```

```bash
{{bin}} proxmox node console pve2 --connection casa   # node of another connection
```

```bash
{{bin}} proxmox node --help   # help of the group
```

### `{{bin}} proxmox node console`

Opens the shell of a node in this terminal or, with `--link`, shows its address in the Proxmox interface.

#### Syntax

```bash
{{bin}} proxmox node console <node> [--connection <name>] [--link] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | text | – | yes | R, O, L, S | Name of the node, as in `proxmox nodes`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link` | – | flag | off | no | R, O, L, S | Shows the address in the Proxmox interface instead of opening the session. With `--json`, as data. |

#### Output

Without `--link`, the terminal becomes the one of the node. Before that, a line says how to leave: `Ctrl+]`, which closes the session and does not reach the node. At the end, the terminal goes back to its normal mode, and the last line says whether you left or the session was closed by the other side or by a network drop, which look the same. Both cases exit with `0`.

With `--link`, the `Node`, `Address` and `Terminal` lines, with the node, the address and the command of the session. `data` carries `connection`, `node` and `console`, with `url`, `command` and `online`. The address asks for the login of Proxmox itself and carries no credential.

#### Persistent effects

None in SetupVibe: the session writes no log and is not an operation. What you do inside it applies to the node.

#### Permissions

For the session, the token needs `Sys.Console` on `/nodes/<node>`, which is in the roles `PVESysAdmin`, `PVEAdmin` and `Administrator`, and `Sys.Audit` to read the nodes. `--link` only reads. With a token, the node asks for the user and password of one of its accounts: only the user `root@pam` enters straight as root.

The session by token needs an updated Proxmox VE 9, with `pve-manager` 9.0.13 and `libpve-access-control` 9.0.4 or newer. Earlier versions refuse it.

#### Refusals and exit codes

Unknown node: `NOT_FOUND` (6), with the nodes that exist. Offline node: `NETWORK_OR_API` (5). Input that is not a terminal, or `--json` without `--link`: `USAGE` (2). A session that does not open within 10 seconds, that Proxmox does not accept or that drops with an error: `NETWORK_OR_API` (5).

On a local connection, the command says that the terminal is already on the node and exits with `0`. The shell of another node needs a connection through the API: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only a person in a terminal opens the session: the web, the API and MCP show the address and the command. `--link` works on any version of Proxmox VE the module accepts. On a local connection, the address uses the IP the cluster reports and is missing when it reports none.

#### Examples

```bash
{{bin}} proxmox node console pve1   # opens the shell; Ctrl+] leaves
```

```bash
{{bin}} proxmox node console pve2 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox node console pve1 --link   # address to open in the browser
```

```bash
{{bin}} proxmox node console pve1 --link --json   # JSON envelope
```

```bash
{{bin}} proxmox node console pve1 --link --json | jq -r '.data.console.url'   # only the address
```

### `{{bin}} proxmox guests`

Lists the VMs and LXC containers with node, state, CPU, memory, disk, uptime and tags.

#### Syntax

```bash
{{bin}} proxmox guests [--connection <name>] [--node <node>] [--type vm|lxc] [--status <status>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the machines on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--status` `<status>` | – | `running`, `stopped`, `paused`, `suspended`, `unknown` | – | no | R, O, L, S | Only the machines in this state. |

#### Output

Table with `VMID`, `NAME`, `TYPE`, `NODE`, `STATUS`, `CPU`, `MEMORY`, `DISK`, `UPTIME` and `TAGS`. `data` carries `connection` and `guests`, each with `vmid`, `name`, `type`, `node`, `status`, `cpu`, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds`, `tags` and `template`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. SetupVibe does not use `sudo` in this case. On a local connection, `pvesh` runs as root: a user other than root needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Value outside the list in `--type` or `--status`: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not measure the use inside the disk of a VM, so the table shows only the size. A machine on an offline node shows as `unknown`.

#### Examples

```bash
{{bin}} proxmox guests   # VMs and containers
```

```bash
{{bin}} proxmox guests --type lxc --status stopped   # stopped containers
```

```bash
{{bin}} proxmox guests --node pve1   # machines on one node
```

```bash
{{bin}} proxmox guests -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox guests --type vm --status running --json | jq '.data.guests | length'   # how many VMs are running
```

### `{{bin}} proxmox guest`

Groups the reading of a VM or container, the console, the power actions, the resources, the disks, the media, the boot order, the cloud-init, the network cards, the clone, the migration and the removal: `show`, `console`, `start`, `shutdown`, `stop`, `reboot`, `suspend`, `resume`, `set`, `resize`, `disk`, `media`, `boot`, `cloudinit`, `nic`, `clone`, `migrate` and `remove`.

#### Syntax

```bash
{{bin}} proxmox guest <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`suspend`, `resume`, `media`, `boot` and `cloudinit` apply only to VMs. Each call acts on one machine. To create one, use `proxmox vm create` or `proxmox ct create`.

#### Examples

```bash
{{bin}} proxmox guest show 100   # data of a VM
```

```bash
{{bin}} proxmox guest show 200 --json   # data of a container in JSON
```

```bash
{{bin}} proxmox guest start 100 --dry-run   # plan to start
```

```bash
{{bin}} proxmox guest shutdown 100 --yes   # shuts down cleanly
```

```bash
{{bin}} proxmox guest stop 100 --dry-run   # plan of the power cut
```

### `{{bin}} proxmox guest show`

Shows one VM or container in full: state, node, system, CPU, memory, disks, networks, tags and whether it starts with the node.

#### Syntax

```bash
{{bin}} proxmox guest show <vmid> [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Text with the data of the machine, the `Boot` line with the boot order of a VM, the `Cloud-init` line with the drive, the user and the number of keys, when there are any, the `Console` line with the console the machine offers, and the tables of disks (`ID`, `SOURCE`, `SIZE`, `MOUNT`) and networks (`ID`, `MODEL`, `MAC`, `BRIDGE`, `VLAN`, `IP`). `data` carries `connection` and `guest`, with the fields of `guests` plus `os`, `onBoot`, `description`, `disks`, `networks`, `unusedDisks` (the volumes kept without use, with `id` and `volume`), `bootDisk` (the boot disk of the VM), `bootOrder` (the boot order: `null` on a container and an empty list when the default of Proxmox applies), `bootDevices` (the devices that can be in it, with `id`, `kind` and `label`), `cloudInit` (the fields of `proxmox guest cloudinit`, or `null` on a container) and `console` (the fields of `proxmox guest console --link`). Each network also carries `firewall` and `gateway`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. SetupVibe does not use `sudo` in this case. On a local connection, `pvesh` runs as root: a user other than root needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Invalid number: `USAGE` (2). Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The IP comes from the Proxmox configuration. A VM that gets its address through DHCP does not report the IP here.

#### Examples

```bash
{{bin}} proxmox guest show 100   # data of the VM
```

```bash
{{bin}} proxmox guest show 200   # data of the container
```

```bash
{{bin}} proxmox guest show 100 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox guest show 100 --json   # JSON envelope
```

```bash
{{bin}} proxmox guest show 100 --json | jq '.data.guest.disks'   # only the disks
```

### `{{bin}} proxmox guest console`

Opens in this terminal the text console of a container, or of a VM with a serial port. With `--link`, shows the address of the console in the Proxmox interface.

#### Syntax

```bash
{{bin}} proxmox guest console <vmid> [--connection <name>] [--link] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link` | – | flag | off | no | R, O, L, S | Shows the address in the Proxmox interface instead of opening the session. With `--json`, as data. |

#### Output

What each machine offers:

| Machine | Text console | Address |
| --- | --- | --- |
| Running container | yes | text console in the browser |
| Running VM with a serial port | yes | graphical console in the browser |
| Running VM without a serial port | no | graphical console in the browser |
| Stopped or paused machine, or template | no | shows, but only works with the machine running |

Without `--link`, the terminal becomes the one of the machine. Before that, a line says how to leave. At the end, the terminal goes back to its normal mode, and the last line says whether you left or the session was closed by the other side or by a network drop, which look the same. Both cases exit with `0`.

| Connection | How the session opens | Key that leaves |
| --- | --- | --- |
| API | terminal session of Proxmox | `Ctrl+]` |
| Local, VM | `qm terminal` | `Ctrl+O` |
| Local, container | `pct console` | `Ctrl+A` and then `q`; with `cmode: shell`, `exit` |

With `--link`, the name of the machine and the `Console`, `Address` and `Terminal` lines, with what it offers, the address and the command of the session. `data` carries `connection`, `vmid`, `name`, `node` and `console`, with `kind` (`container`, `serial` or `graphical`), `mode` (the `cmode` of a container: `tty` and `console` ask for a login, `shell` does not; `null` on a VM), `text` (whether there is a text console now), `reason` (`stopped`, `template`, `no-serial` or `null`), `url` and `command`. The address asks for the login of Proxmox itself and carries no credential.

#### Persistent effects

None in SetupVibe: the session writes no log and is not an operation. What you do inside it applies to the machine.

#### Permissions

For the session, the token needs `VM.Console` on `/vms/<vmid>`, which is in the roles `PVEVMUser`, `PVEVMAdmin`, `PVEAdmin` and `Administrator`. To read the machine, and for `--link`, `VM.Audit`, `Datastore.Audit` and `Sys.Audit` are enough. On a local connection, `qm` and `pct` run as root: a user other than root types the `sudo` password, because the rule for `pvesh` does not cover them.

The session by token needs an updated Proxmox VE 9, with `pve-manager` 9.0.13 and `libpve-access-control` 9.0.4 or newer. Earlier versions refuse it.

#### Refusals and exit codes

Stopped or paused machine, template, VM without a serial port, input that is not a terminal or `--json` without `--link`: `USAGE` (2). On a local connection, also a machine that is on another node. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5).

A session that does not open within 10 seconds, that Proxmox does not accept or that drops with an error: `NETWORK_OR_API` (5). On a local connection, a failure of `qm` or `pct` exits with the code of the program.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A VM only shows text when it has the serial port, created on the node with `qm set <vmid> --serial0 socket`, and when its system writes to that port, with `console=ttyS0` in the kernel parameters. Then stop the VM and start it. The graphical console does not open in the terminal.

The console asks for the login of the machine. SetupVibe sets no password: on a new container, create one first, with `pct enter <vmid>` and `passwd` on the node. The command tells you so before the session and in `--link`. A container with `cmode: shell` opens straight in a shell, without a login and without the notice. Only a person in a terminal opens the session: the web, the API and MCP show the address and the command. On a local connection, the address uses the IP the cluster reports and is missing when it reports none.

#### Examples

```bash
{{bin}} proxmox guest console 200   # console of the container; Ctrl+] leaves
```

```bash
{{bin}} proxmox guest console 100 --connection casa   # VM with a serial port
```

```bash
{{bin}} proxmox guest console 100 --link   # address of the graphical console
```

```bash
{{bin}} proxmox guest console 100 --link --json   # JSON envelope
```

```bash
{{bin}} proxmox guest console 100 --link --json | jq -r '.data.console.url'   # only the address
```

### `{{bin}} proxmox guest start`

Starts a stopped VM or container. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest start <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Paused VM: `USAGE` (2), pointing to `resume`. VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node. Without `--yes` outside an interactive terminal: `USAGE` (2). Question declined: `INTERRUPTED` (130).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A machine that is already running gets no request: the command exits with 0 and `changed: false`.

#### Examples

```bash
{{bin}} proxmox guest start 100 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest start 100 --yes   # runs and follows the task
```

```bash
{{bin}} proxmox guest start 100 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest start 100 --timeout 300 --yes   # waits up to five minutes
```

```bash
{{bin}} proxmox guest start 100 --yes --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest shutdown`

Asks the guest system to shut down cleanly. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest shutdown <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`stopped` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

When the guest system does not answer the request, the task fails or runs out of time and the command exits with `NETWORK_OR_API` (5). VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node. Without `--yes` outside an interactive terminal: `USAGE` (2). Question declined: `INTERRUPTED` (130).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The command never cuts the power by itself. If the machine does not shut down, `guest stop` does it with a separate confirmation.

#### Examples

```bash
{{bin}} proxmox guest shutdown 100 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest shutdown 100 --yes   # runs and follows the task
```

```bash
{{bin}} proxmox guest shutdown 100 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest shutdown 100 --timeout 300 --yes   # waits up to five minutes
```

```bash
{{bin}} proxmox guest shutdown 100 --yes --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest stop`

Cuts the power of a VM or container at once. Unsaved data is lost. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest stop <vmid> [--connection <name>] [--timeout <seconds>] --confirm <vmid> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The machine number again, to confirm the power cut. Not needed only with `--dry-run`. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`stopped` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same machine number: `USAGE` (2), in an interactive terminal as well. Ctrl+C: `INTERRUPTED` (130). VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Prefer `guest shutdown`. `stop` does not accept `--yes` and does not ask in the terminal: only the number repeated in `--confirm` allows it.

#### Examples

```bash
{{bin}} proxmox guest stop 100 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest stop 100 --confirm 100   # runs and follows the task
```

```bash
{{bin}} proxmox guest stop 100 --connection casa --confirm 100   # chooses the connection
```

```bash
{{bin}} proxmox guest stop 100 --timeout 300 --confirm 100   # waits up to five minutes
```

```bash
{{bin}} proxmox guest stop 100 --confirm 100 --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest reboot`

Reboots a running VM or container with a clean shutdown. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest reboot <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Stopped machine: `USAGE` (2), pointing to `start`. VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node. Without `--yes` outside an interactive terminal: `USAGE` (2). Question declined: `INTERRUPTED` (130).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The reboot depends on the guest system. A frozen system does not answer the request.

#### Examples

```bash
{{bin}} proxmox guest reboot 200 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest reboot 200 --yes   # runs and follows the task
```

```bash
{{bin}} proxmox guest reboot 200 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest reboot 200 --timeout 300 --yes   # waits up to five minutes
```

```bash
{{bin}} proxmox guest reboot 200 --yes --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest suspend`

Pauses a VM in memory until you resume it. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest suspend <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`paused` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

LXC container: `USAGE` (2), because the action exists only for VMs. Stopped VM: `USAGE` (2), pointing to `start`. VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node. Without `--yes` outside an interactive terminal: `USAGE` (2). Question declined: `INTERRUPTED` (130).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A paused VM keeps using the memory of the node. Suspending to disk is not part of this command.

#### Examples

```bash
{{bin}} proxmox guest suspend 100 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest suspend 100 --yes   # runs and follows the task
```

```bash
{{bin}} proxmox guest suspend 100 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest suspend 100 --timeout 300 --yes   # waits up to five minutes
```

```bash
{{bin}} proxmox guest suspend 100 --yes --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest resume`

Resumes a paused VM from where it stopped. Before running, it reads the current state and builds the plan; then it follows the Proxmox task and checks the new state.

#### Syntax

```bash
{{bin}} proxmox guest resume <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the action, the end of the task, the new state and the UPID, the identifier of the task in Proxmox. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` on success) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` and `noop`) and `steps`.

#### Persistent effects

Changes the power state of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.PowerMgmt` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

LXC container: `USAGE` (2), because the action exists only for VMs. Stopped VM: `USAGE` (2), pointing to `start`. VM or container template: `USAGE` (2), because it has no power action. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node. Without `--yes` outside an interactive terminal: `USAGE` (2). Question declined: `INTERRUPTED` (130).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A VM that is already running gets no request: the command exits with 0 and `changed: false`.

#### Examples

```bash
{{bin}} proxmox guest resume 100 --dry-run   # plan with node, state and request
```

```bash
{{bin}} proxmox guest resume 100 --yes   # runs and follows the task
```

```bash
{{bin}} proxmox guest resume 100 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest resume 100 --timeout 300 --yes   # waits up to five minutes
```

```bash
{{bin}} proxmox guest resume 100 --yes --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox guest set`

Changes cores, memory, swap, name, description and automatic start of a VM or container. It sends only what differs from the present value.

#### Syntax

```bash
{{bin}} proxmox guest set <vmid> [--connection <name>] [--cores <n>] [--memory <MiB>] [--swap <MiB>] [--name <name>] [--description <text>] [--onboot <true|false>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--cores` `<n>` | – | integer from 1 up | – | no | R, O, L, S | New cores. On a VM with more than one socket, the value is per socket. |
| `--memory` `<MiB>` | – | integer from 16 up | – | no | R, O, L, S | New memory, in MiB. 1024 MiB is 1 GiB. |
| `--swap` `<MiB>` | – | integer from 0 up | – | no | R, O, L, S | New swap, in MiB. `0` takes the swap out. Containers only. |
| `--name` `<name>` | – | text | – | no | R, O, L, S | New name, with up to 63 letters, digits, hyphens and dots. In a container it is also the hostname. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | New description. An empty text deletes the present one. |
| `--onboot` `<true\|false>` | – | `true`, `false` | – | no | R, O, L, S | Says whether the machine starts together with the node. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the machine and each field with the present and the new value. `data` carries `plan`, `changed`, `config` (`cores`, `memoryMiB`, `swapMiB`, `name`, `description` and `onBoot` read again after the change, or `null` when that read fails) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `config`, `changes`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. When nothing changes, `changed` is `false` and no request goes out.

#### Persistent effects

Changes the configuration of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. Proxmox saves it at once, without creating a task. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs the privilege of each field: `VM.Config.CPU` for cores, `VM.Config.Memory` for memory and swap, `VM.Config.Options` for description, automatic start and the name of a VM, and `VM.Config.Network` for the name of a container. To read the state it needs `VM.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No field given, a value out of range, an invalid name or `--swap` on a VM: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a machine that is not off, new cores and memory may only take effect after a restart, and the plan says so. `guests` and `guest show` display the total of cores: on a VM with 2 sockets, `--cores 2` gives 4. The command does not change the number of sockets. Disks are in `proxmox guest disk` and `proxmox guest resize`, and network cards, in `proxmox guest nic`.

#### Examples

```bash
{{bin}} proxmox guest set 100 --cores 4 --memory 4096 --dry-run   # plan with the present and the new values
```

```bash
{{bin}} proxmox guest set 100 --cores 4 --memory 4096 --yes   # changes cores and memory
```

```bash
{{bin}} proxmox guest set 200 --swap 0 --yes   # takes the swap out of a container
```

```bash
{{bin}} proxmox guest set 100 --name web-01 --description 'site da loja' --onboot true --yes   # name, description and automatic start
```

```bash
{{bin}} proxmox guest set 100 --description= --yes --json   # deletes the description and returns JSON
```

### `{{bin}} proxmox guest resize`

Grows a disk of a VM or container. The size only goes up, and the change cannot be undone.

#### Syntax

```bash
{{bin}} proxmox guest resize <vmid> --disk <disk> --size <size> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | yes | R, O, L, S | Disk to grow, such as `scsi0`, `rootfs` or `mp0`. See the names with `proxmox guest show`. |
| `--size` `<size>` | – | `50G` or `+10G` | – | yes | R, O, L, S | Size in whole GiB. `50G` is the final size and `+10G` adds to the present one. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the disk, the machine and the new size, with the UPID when Proxmox creates a task. `data` carries `plan`, `changed`, `disk` (the disk read again) and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `size`, `currentGiB`, `nextGiB`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Grows the disk on the storage and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Disk` on the machine and `Datastore.AllocateSpace` on the storage of the disk, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--disk` or `--size`, a size that is invalid, equal to or below the present one, a template, a CD drive, a folder or a device of the node: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or disk: `NOT_FOUND` (6), with the existing disks. Offline node or disk of unknown size: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the task goes on in Proxmox. Check the size with `proxmox guest show` before repeating a `+10G`, so you do not add it twice.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not shrink disks. In a container, Proxmox also grows the file system. In a VM, the partition and the file system are grown apart, inside its own system.

#### Examples

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size +10G --dry-run   # plan with the present and the new size
```

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size +10G --yes   # adds 10 GiB
```

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size 50G --yes   # leaves the disk with 50 GiB
```

```bash
{{bin}} proxmox guest resize 200 --disk rootfs --size +4G --yes   # main disk of a container
```

```bash
{{bin}} proxmox guest resize 200 --disk rootfs --size 20G --timeout 600 --yes --json   # waits up to ten minutes and returns JSON
```

### `{{bin}} proxmox guest disk`

Groups the disks of a VM or container. It has three subcommands: `add`, `move` and `remove`.

#### Syntax

```bash
{{bin}} proxmox guest disk <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not grow a disk: use `proxmox guest resize`. It does not change the options of an existing disk either. For the CD media, use `proxmox guest media`.

#### Examples

```bash
{{bin}} proxmox guest disk --help   # group help
```

```bash
{{bin}} proxmox guest show 100   # disks the VM already has
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run   # plan of a new disk
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run   # plan to move a disk
```

```bash
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run   # plan to delete an unused disk
```

### `{{bin}} proxmox guest disk add`

Adds a new and empty disk to a VM, or a mount point to a container. The disk goes to the first free position.

#### Syntax

```bash
{{bin}} proxmox guest disk add <vmid> --storage <storage> --size <GiB> [--connection <name>] [--bus <scsi|virtio|sata>] [--ssd] [--discard] [--path <path>] [--no-backup] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take disks of VMs (`images`) or of containers (`rootdir`). |
| `--size` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Size of the disk, in GiB. |
| `--bus` `<bus>` | – | `scsi`, `virtio`, `sata` | `scsi` | no | R, O, L, S | Bus of the disk. Only for VMs. |
| `--ssd` | – | flag | `false` | no | R, O, L, S | Tells the system that the disk is an SSD. Only for VMs, on `scsi` or `sata`. |
| `--discard` | – | flag | `false` | no | R, O, L, S | Gives the space the system frees back to the storage. Only for VMs. |
| `--path` `<path>` | – | absolute path | – | no | R, O, L, S | Folder where the disk is mounted, such as `/data`. Only for containers, which need it. |
| `--no-backup` | – | flag | `false` | no | R, O, L, S | Leaves the disk out of the backups. Only for containers. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the position of the disk, the machine, the size and the storage, with the UPID when Proxmox creates a task. `data` carries `plan`, `changed`, `disk` (the disk read again, or `null` if that read fails) and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `storage`, `sizeGiB`, `ssd`, `discard`, `mountPath`, `backup`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates a volume on the storage and attaches it to the machine and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Disk` on the machine and `Datastore.AllocateSpace` on the storage, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. The `PVEVMAdmin`, `PVEDatastoreUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--storage` or `--size`, an invalid value, a template, a VM option on a container or a container option on a VM, `--ssd` with `--bus virtio`, a container without `--path`, a path that is invalid or already used, a storage that does not take that disk or no free position: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or storage: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error or exceeds `--timeout`: `NETWORK_OR_API` (5), with the message and the UPID. In a container, Proxmox answers without creating a task and has 10 seconds to do it: on a slow storage, the command may exit with `NETWORK_OR_API` (5) while the disk exists. Check with `proxmox guest show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a running machine, the disk may stay pending until a restart, and the plan says so. In a VM, create the partition and the file system inside it. In a container, the disk already shows up mounted and with a file system.

#### Examples

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run   # plan, with the position of the disk
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --ssd --discard --yes   # 50 GiB disk seen as an SSD
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 20 --bus virtio --yes   # another bus
```

```bash
{{bin}} proxmox guest disk add 200 --storage local-lvm --size 8 --path /data --yes   # disk of a container, mounted at /data
```

```bash
{{bin}} proxmox guest disk add 200 --storage local-lvm --size 8 --path /cache --no-backup --timeout 1200 --yes --json   # out of the backups, returned as JSON
```

### `{{bin}} proxmox guest disk move`

Moves a disk of a VM or container to another storage of the same node. The old volume is kept as an unused disk, unless you ask to delete it.

#### Syntax

```bash
{{bin}} proxmox guest disk move <vmid> [--connection <name>] [--disk <disk>] [--storage <storage>] [--delete-source] [--format <raw|qcow2|vmdk>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | no | R, O, L, S | Disk to move, such as `scsi1`, `rootfs` or `mp0`. Without it, the command refuses and lists the disks. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Target storage, which has to take disks of a VM (`images`) or of a container (`rootdir`). Without it, the command refuses. |
| `--delete-source` | – | flag | `false` | no | R, O, L, S | Deletes the old volume after the copy, with no way back. |
| `--format` `<format>` | – | `raw`, `qcow2`, `vmdk` | – | no | R, O, L, S | Format of the new volume. Only for VMs. Without it, Proxmox chooses by the target. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `3600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the disk, the machine and the target, with the UPID of the task. When the old volume is kept, the text has the command that deletes it later. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `disk` (the disk read again), `unused` (the position of the old volume, or `null`) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `volume`, `sizeBytes`, `source`, `target`, `deleteSource`, `format`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Makes a volume on the target, copies the data, moves the machine to it and writes the run log in `~/.setupvibe/logs/`. The old volume still takes up space until it is deleted. With `--delete-source`, it is deleted at the end of the copy. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Disk` on the machine and `Datastore.AllocateSpace` on the target storage, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. The `PVEVMAdmin`, `PVEDatastoreUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--disk` or `--storage`, an `unused` disk, a CD drive, a folder or device of the node, a target equal to the present one or that does not take that disk, `--format` on a container or a running container: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine, disk or storage on the node: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error or exceeds `--timeout`: `NETWORK_OR_API` (5), with the message and the UPID. After the time limit, the copy goes on in Proxmox: follow the task by its UPID before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A VM can stay on: the copy is made with the disk in use and may take longer. A container has to be off. Proxmox refuses `--delete-source` when the disk has snapshots and does not take them to the target. It also does not move the volume of a container with the protection on. To change nodes, use `proxmox guest migrate`.

#### Examples

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run   # plan, with the source, the target and the size
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --yes   # moves and keeps the old volume
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --delete-source --yes   # moves and deletes the old volume
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local --format qcow2 --timeout 7200 --yes   # chooses the format and waits up to two hours
```

```bash
{{bin}} proxmox guest disk move 200 --disk rootfs --storage ssd --yes --json   # main disk of a stopped container, returned as JSON
```

### `{{bin}} proxmox guest disk remove`

Takes a disk out of a VM or container. The volume is kept as an unused disk, for example `unused0`, unless you ask to delete it.

#### Syntax

```bash
{{bin}} proxmox guest disk remove <vmid> [--connection <name>] [--disk <disk>] [--destroy] [--yes] [--confirm <vmid>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | no | R, O, L, S | Disk to take out, such as `scsi1`, `mp0` or `unused0`. Without it, the command refuses and lists the disks. |
| `--destroy` | – | flag | `false` | no | R, O, L, S | Also deletes the volume, with no way back. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--confirm` `<vmid>` | – | integer | – | no | R, O, L, S | Number of the machine again. Required when the volume is deleted, and `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the disk, the machine and what happened to the volume. When it is kept, the text has the command that deletes it later. `data` carries `plan`, `changed`, `destroyed`, `unused` (the position of the kept volume, or `null`), `tasks` and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `volume`, `storage`, `sizeBytes`, `destroy`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the disk out of the configuration of the machine and writes the run log in `~/.setupvibe/logs/`. With `--destroy`, or on an `unused` disk, it deletes the volume and its data. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Disk` on the machine, plus `VM.Audit` and `Sys.Audit` to read. To delete the volume, it also needs `Datastore.AllocateSpace` on the storage. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--disk`, the `rootfs` disk, a CD drive, the boot disk of the VM, `--destroy` on a folder or device of the node, or `--confirm` missing or different from the number when the volume is deleted: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or disk: `NOT_FOUND` (6), with the existing disks. Offline node: `NETWORK_OR_API` (5).

Failure in Proxmox: `NETWORK_OR_API` (5). With `--destroy`, the removal has two requests: first the disk leaves the machine, then the volume is deleted. If the second one fails, the message says that the volume is still kept and in which position.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a running machine, the removal may stay pending until a restart. In that case `unused` comes as `null` and, with `--destroy`, nothing is deleted: restart and delete the unused disk afterwards. A machine with the Proxmox protection on does not take the removal. The boot disk only leaves after it is out of the boot order, with `proxmox guest boot`.

#### Examples

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --dry-run   # plan, with the volume of the disk
```

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --yes   # takes the disk out and keeps the volume
```

```bash
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100   # deletes the kept volume
```

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --destroy --confirm 100   # takes out and deletes at once
```

```bash
{{bin}} proxmox guest disk remove 200 --disk mp0 --yes --json   # mount point of a container, in JSON
```

### `{{bin}} proxmox guest media`

Puts an ISO in the CD drive of a VM or leaves the drive empty. If the VM has no drive, one is made. The cloud-init drive is never used.

#### Syntax

```bash
{{bin}} proxmox guest media <vmid> [--connection <name>] [--iso <volume>] [--eject] [--drive <drive>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--iso` `<volume>` | – | volume `storage:iso/file` | – | no | R, O, L, S | ISO to put in the drive, as shown by `proxmox image list`. Use this or `--eject`. |
| `--eject` | – | flag | `false` | no | R, O, L, S | Leaves the drive empty. Use this or `--iso`. |
| `--drive` `<drive>` | – | text | – | no | R, O, L, S | Drive to change, such as `ide2`. Without it, the first one of the VM applies. On a VM without a drive, it is the position of the new one; without it, `ide2`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the ISO, the drive and the VM, as in `Put local:iso/debian-13.iso in ide2 of vm 100 (web).`. `data` carries `plan`, `changed` and `log`, plus `upid` and `exitStatus` when there was a task. If the drive is already as you asked, `changed` comes as `false` and the text says there is nothing to do. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `drive`, `current`, `next`, `creates`, `changes`, `warning`, `method`, `path` and `params`) and `steps`. `creates` tells whether the drive is new.

#### Persistent effects

Changes only the CD drive in the configuration of the VM and writes the run log in `~/.setupvibe/logs/`. The ISO stays on the storage. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.CDROM` on the VM. To put an ISO in, it also needs `Datastore.Audit` or `Datastore.AllocateSpace` on its storage. To read, it uses `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. The `PVEVMUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--iso` and `--eject`, or with both, `--iso` not in the `storage:iso/file` format, a container, a `--drive` that is a disk or the cloud-init drive, an invalid position for a new drive or `ide2` taken by a disk without `--drive`: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown VM, an ISO that is not on the node of the VM or a `--drive` the VM does not have: `NOT_FOUND` (6), with the existing ones. Offline node or a task that ends with an error: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only VMs have a CD drive. A new drive goes in `ide0` to `ide3` or `sata0` to `sata5` and, on a running VM, may show only after a restart. Changing the media does not change the boot order: for that, use `proxmox guest boot`. `--eject` on a VM without a drive makes nothing.

#### Examples

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --dry-run   # plan, with the present media and the new one
```

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --yes   # puts the ISO in the first drive
```

```bash
{{bin}} proxmox guest media 100 --eject --yes   # takes the ISO out and leaves the drive empty
```

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --drive sata1 --yes   # chooses the drive
```

```bash
{{bin}} proxmox guest media 100 --eject --connection casa --yes --json   # chooses the connection, returned as JSON
```

### `{{bin}} proxmox guest boot`

Shows the boot order of a VM and, with `--order`, changes it. The VM tries to start from each device, from the first to the last.

#### Syntax

```bash
{{bin}} proxmox guest boot <vmid> [--connection <name>] [--order <devices>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--order` `<devices>` | – | comma-separated list | – | no | R, O, L, S | New order, such as `scsi0,ide2,net0`. What is not in the list leaves the order. Without it, the command only reads. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Without `--order`, text with the present order and the table of devices (`DEVICE`, `KIND`, `CONTENT`). `data` carries `connection`, `vmid`, `order` and `devices`, each one with `id`, `kind` (`disk`, `cdrom`, `net`, `usb` or `pci`) and `label`. An empty `order` means that the VM uses the default order of Proxmox. With `--order`, `data` carries `plan`, `changed`, `order` and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `current`, `next`, `changes`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Without `--order`, none. With it, changes the order in the configuration of the VM and writes the run log in `~/.setupvibe/logs/`. If the order is already the one you asked for, nothing is sent. With `--dry-run`, nothing is sent or written.

#### Permissions

To read, the token needs `VM.Audit` and `Sys.Audit`. To change the order, it also needs `VM.Config.Disk` on the VM. The `PVEVMAdmin` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A container, an empty `--order`, a repeated device or an `unused` disk: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown VM or a device it does not have: `NOT_FOUND` (6), with the existing ones. Offline node or a task that ends with an error: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only VMs have a boot order. It takes disks, CD drives, network cards (`net0`), USB (`usb0`) and PCI (`hostpci0`) devices. On a running VM, the new order applies at the next start, and the plan says so. The plan also warns when no disk is in the order, because the VM may not start its system.

#### Examples

```bash
{{bin}} proxmox guest boot 100   # present order and devices of the VM
```

```bash
{{bin}} proxmox guest boot 100 --json | jq '.data.order'   # only the order, as JSON
```

```bash
{{bin}} proxmox guest boot 100 --order scsi0,ide2 --dry-run   # plan, with the present order and the new one
```

```bash
{{bin}} proxmox guest boot 100 --order ide2,scsi0 --yes   # tries the CD before the disk, to install a system
```

```bash
{{bin}} proxmox guest boot 100 --order scsi0 --connection casa --yes --json   # leaves only the disk, returned as JSON
```

### `{{bin}} proxmox guest cloudinit`

Shows the cloud-init of a VM: the drive, the user, the public keys, the addresses, the DNS and what is not in the image yet. The `set`, `drive`, `regenerate` and `dump` subcommands change the fields, take care of the drive, make the image again and show the generated configuration.

#### Syntax

```bash
{{bin}} proxmox guest cloudinit [<subcommand>] <vmid> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Text with the lines `Drive`, `User`, `Password` (`set` or `not set`), `Nameserver`, `Domain`, `Upgrade`, `Type`, `Own file` and `Pending`, the table of the keys (`TYPE`, `FINGERPRINT`, `COMMENT`) and the one of the networks (`CARD`, `BRIDGE`, `ADDRESS`). Without a drive, a warning says that the VM does not receive these fields. `data` carries `connection`, `vmid`, `drive` (`id`, `volume` and `storage`, or `null`), `user`, `passwordSet`, `sshKeys` (`type`, `comment`, `fingerprint` and `key`), `networks` (`net`, `bridge`, `configured`, `ip`, `gateway`, `ip6` and `gateway6`), `nameserver`, `searchdomain`, `upgrade`, `type`, `custom`, `pending` and `warning`. `Own file` shows once for each own file, such as `user: local:snippets/base-user.yaml`, and tells when it does not exist. `custom` comes as `null` without own files or carries `user`, `network`, `meta` and `vendor`, each with `volume` and `exists`, which is `null` when it cannot be known. `pending` lists the saved fields that are not in the image yet, or comes as `null` when Proxmox does not tell.

#### Persistent effects

None. Without a subcommand, the command only reads the server.

#### Permissions

The token needs `VM.Audit` on the VM and `Sys.Audit` to read. The `PVEAuditor` role covers it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without the number, an invalid number or a container, which has no cloud-init: `USAGE` (2). Unknown VM: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only VMs have cloud-init. The password never shows, only whether one is stored. A key SetupVibe does not recognize comes with the `unknown` type, without its content. Changing an address that already existed does not show in `pending`: only the entry and the exit of the configuration of a card do. `type` is read-only. With a token, knowing whether an own file exists needs `Datastore.Allocate` on its storage.

#### Examples

```bash
{{bin}} proxmox guest cloudinit 100   # drive, user, keys, addresses and pending fields
```

```bash
{{bin}} proxmox guest cloudinit 100 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox guest cloudinit 100 --json   # JSON envelope
```

```bash
{{bin}} proxmox guest cloudinit 100 --json | jq '.data.pending'   # only what is not in the image yet
```

```bash
{{bin}} proxmox guest cloudinit 100 --json | jq '.data.networks'   # address of each card
```

### `{{bin}} proxmox guest cloudinit set`

Changes the user, the public keys, the addresses and the DNS that cloud-init gives to a VM, and chooses its own files. What you do not mention stays as it is. After saving, it makes the image again, and the system of the VM reads it at the next start.

#### Syntax

```bash
{{bin}} proxmox guest cloudinit set <vmid> [--connection <name>] [--user <name>] [--ssh-key <key>]... [--no-ssh-keys] [--ip <card=value>]... [--ip6 <card=value>]... [--nameserver <addresses>] [--searchdomain <domain>] [--upgrade <on|off>] [--clear-password] [--custom-user <volume>] [--custom-network <volume>] [--custom-meta <volume>] [--custom-vendor <volume>] [--no-regenerate] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--user` `<name>` | – | text, up to 32 characters | – | no | R, O, L, S | User that receives the keys. Empty (`--user=`) goes back to the default of the image. |
| `--ssh-key` `<key>` | – | OpenSSH public key, repeatable | – | no | R, O, L, S | Key that enters over SSH, the content of a `.pub` file. The keys you send replace the whole list. |
| `--no-ssh-keys` | – | flag | `false` | no | R, O, L, S | Takes all the keys out. Does not go with `--ssh-key`. |
| `--ip` `<card=value>` | – | `net0=dhcp` or `net0=192.168.1.20/24,gw=192.168.1.1`, repeatable | – | no | R, O, L, S | IPv4 of a card. `net0=` takes the address out. |
| `--ip6` `<card=value>` | – | `net0=auto`, `net0=dhcp` or `net0=2001:db8::5/64,gw=2001:db8::1`, repeatable | – | no | R, O, L, S | IPv6 of a card. `net0=` takes the address out. |
| `--nameserver` `<addresses>` | – | addresses separated by commas or spaces | – | no | R, O, L, S | Name servers. Empty (`--nameserver=`) uses the ones of the node. |
| `--searchdomain` `<domain>` | – | domain | – | no | R, O, L, S | Search domain. Empty (`--searchdomain=`) uses the one of the node. |
| `--upgrade` `<state>` | – | `on`, `off` | – | no | R, O, L, S | Whether the packages are upgraded at the first start. |
| `--clear-password` | – | flag | `false` | no | R, O, L, S | Takes out the password stored in Proxmox. |
| `--custom-user` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `user` part. It replaces the user, the password and the keys. Empty (`--custom-user=`) takes it out. |
| `--custom-network` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `network` part. It replaces the addresses and the DNS. Empty takes it out. |
| `--custom-meta` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `meta` part, the identification of the machine. Empty takes it out. |
| `--custom-vendor` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `vendor` part, which adds to what the others configure. Empty takes it out. |
| `--no-regenerate` | – | flag | `false` | no | R, O, L, S | Saves the fields without making the image again. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓` and the changed fields, as in `Updated the cloud-init of vm 100 (web)`, and whether the image was made again. `data` carries `plan`, `changed`, `regenerated`, `cloudInit` (the cloud-init read again) and `log`, plus `upid` and `exitStatus` when there was a task. If the values are already the ones you asked for, `changed` comes as `false` and nothing is sent. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `changes`, `regenerates`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `from` and `to`. The plan shows the keys by their fingerprint, and an own file as `custom:user`.

#### Persistent effects

Changes the cloud-init fields in the configuration of the VM, makes the image of the drive again and writes the run log in `~/.setupvibe/logs/`. With `--no-regenerate` or on a VM without a drive, the image does not change. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Cloudinit` on the VM. `--nameserver` and `--searchdomain` also take `VM.Config.Network`. The `--custom-*` options also need `Datastore.AllocateSpace` on the storage of the file. To read, it uses `VM.Audit` and `Sys.Audit`. The `PVEVMUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No change asked for, a container, an invalid or private key, an empty `--ssh-key`, `--ssh-key` with `--no-ssh-keys`, an invalid user, DNS or domain, a repeated card, an address without the size of the network or with a network under `/8` a gateway together with `dhcp` or `auto` and a volume that is not a snippet: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown VM, card or own file: `NOT_FOUND` (6). Offline node or a task that ends with an error: `NETWORK_OR_API` (5).

If the fields were saved and the image was not made again, the message starts with `The configuration was saved, but the image was not regenerated`, with the code of the cause. Fix the cause and run `proxmox guest cloudinit regenerate`.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

No option takes a password: it would stay in the shell history and in the logs. The access is by public key, and a password that already exists can only be taken out. Never pass the private key. An own file in the `user` part replaces the user, the password and the keys Proxmox generates, so the `--user` and `--ssh-key` options stop applying. Save the file first, with `proxmox snippet write`. On a running VM, the change applies at the next start. Without a cloud-init drive, the fields are saved, but the VM does not receive them: make one with `proxmox guest cloudinit drive`. The system of the VM needs cloud-init installed, as in the cloud images.

#### Examples

```bash
{{bin}} proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=dhcp --dry-run   # plan, with each field before and after
```

```bash
{{bin}} proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --yes   # changes the user and the list of keys
```

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --ip6 net0=auto --nameserver 1.1.1.1 --searchdomain example.com --yes   # fixed address and DNS
```

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net1= --nameserver= --yes   # takes the address of `net1` out and goes back to the DNS of the node
```

```bash
{{bin}} proxmox guest cloudinit set 100 --no-ssh-keys --clear-password --yes   # takes the keys and the stored password out
```

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user local:snippets/base-user.yaml --custom-vendor local:snippets/base-vendor.yaml --yes   # uses own files
```

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes   # goes back to the user generated by Proxmox
```

```bash
{{bin}} proxmox guest cloudinit set 100 --upgrade off --no-regenerate --yes --json   # saves without making the image again, returned as JSON
```

### `{{bin}} proxmox guest cloudinit drive`

Adds to a VM the cloud-init drive, which takes the fields to its system, or takes the drive out and deletes its volume.

#### Syntax

```bash
{{bin}} proxmox guest cloudinit drive <vmid> [--connection <name>] [--storage <storage>] [--drive <position>] [--remove] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Storage of the new drive, which has to take disks of VMs (`images`). Use this or `--remove`. |
| `--drive` `<position>` | – | `ide0` to `ide3`, `sata0` to `sata5` or `scsi0` to `scsi30` | – | no | R, O, L, S | Free position of the new drive. Without it, `ide2` or the next free one applies. |
| `--remove` | – | flag | `false` | no | R, O, L, S | Takes the drive out and deletes its volume. Use this or `--storage`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the position and the volume. `data` carries `plan`, `changed`, `drive` (`id`, `volume` and `storage`, or `null` after the removal), `destroyed`, `tasks` and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `action`, `drive`, `storage`, `volume`, `warning`, `method`, `path` and `params`) and `steps`. `action` is `create` or `remove`.

#### Persistent effects

Makes a small volume on the storage and connects it to the VM, or takes the drive out and deletes the volume. The cloud-init fields stay in the configuration of the VM in both cases. Writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Cloudinit` and `VM.Config.CDROM` on the VM. To read, it uses `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. The `PVEVMUser` and `PVEAuditor` roles cover it all. If the removal leaves the volume as an unused disk, deleting it also needs `VM.Config.Disk` and `Datastore.AllocateSpace`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--storage` and `--remove`, or with both, `--drive` with `--remove`, an invalid or taken position, a container, a storage that does not take disks of VMs, a VM that already has the drive or `--remove` on a VM without it: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown VM or storage on the node: `NOT_FOUND` (6). Offline node or a task that ends with an error: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Each VM has only one drive. On a running VM, the change may stay pending until it stops, and `destroyed` comes as `false`. A `reboot` from inside the system does not apply the change: use `proxmox guest reboot`, or shut down and start. To change the storage, take the drive out and make another. The system of the VM only reads the drive if it has cloud-init installed.

#### Examples

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --dry-run   # plan, with the position of the new drive
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes   # makes it in `ide2` or in the next free one
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --drive scsi1 --yes   # chooses the position
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --remove --dry-run   # plan, with the volume that will be deleted
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --remove --connection casa --yes --json   # takes the drive out, returned as JSON
```

### `{{bin}} proxmox guest cloudinit regenerate`

Makes the cloud-init image of a VM again with the saved fields. Use it after `set --no-regenerate` or after changing the fields in the Proxmox interface.

#### Syntax

```bash
{{bin}} proxmox guest cloudinit regenerate <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓` and the fields that were missing from the image, or the note that there were none. `data` carries `plan`, `changed`, `hadPending` (whether there was a pending change) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `drive`, `pending`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Writes the image of the cloud-init drive again and the run log in `~/.setupvibe/logs/`. The fields do not change. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Cloudinit` on the VM. To read, it uses `VM.Audit` and `Sys.Audit`. The `PVEVMUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A VM without a cloud-init drive, with a pointer to `proxmox guest cloudinit drive`, or a container: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown VM: `NOT_FOUND` (6). Offline node or a request refused by Proxmox: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The system of a running VM only reads the new image at the next start. The command runs even with nothing pending, because changing an address that already existed does not show there.

#### Examples

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --dry-run   # plan, with the fields missing from the image
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100   # asks before making it again
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes   # makes it again without asking
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes --json | jq '.data.hadPending'   # tells whether there was a pending change
```

### `{{bin}} proxmox guest cloudinit dump`

Shows the configuration Proxmox generates from the cloud-init fields of a VM. Use it to check before starting.

#### Syntax

```bash
{{bin}} proxmox guest cloudinit dump <vmid> [--connection <name>] [--type <user|network|meta>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `user`, `network`, `meta` | `user` | no | R, O, L, S | Part to show: user and keys, network or metadata. |

#### Output

The text of the part you asked for, usually in YAML. A stored password comes out as `password: (oculta)`, which is Portuguese for hidden. `data` carries `connection`, `vmid`, `type` and `text`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `VM.Audit` on the VM and `Sys.Audit`. With `--type meta` on a VM with a stored password, Proxmox also asks for `VM.Config.Cloudinit`. The `PVEAuditor` and `PVEVMUser` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A container or an unknown `--type`: `USAGE` (2). Unknown VM: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The text comes from the saved fields, even if the image was not made again yet: see `Pending` in `proxmox guest cloudinit`. The own files of `cicustom` are not in it, so a VM that uses them receives another configuration.

#### Examples

```bash
{{bin}} proxmox guest cloudinit dump 100   # user, keys and packages
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type network   # addresses and DNS
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type meta   # metadata, with the ID of the instance
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type network --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --json | jq -r '.data.text'   # only the text, taken from the JSON
```

### `{{bin}} proxmox guest nic`

Groups the network cards of a VM or container. It has three subcommands: `add`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox guest nic <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not create or change bridges: that is done with `proxmox network`. See the existing ones with `proxmox bridges`.

#### Examples

```bash
{{bin}} proxmox guest nic --help   # group help
```

```bash
{{bin}} proxmox bridges --node pve1   # bridges the card can use
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --dry-run   # plan of a new card
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --vlan 20 --dry-run   # plan of a change
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --dry-run   # plan to take a card out
```

### `{{bin}} proxmox guest nic add`

Adds a network card to a VM or container, in the first free position from `net0` to `net31`. Proxmox generates the MAC address.

#### Syntax

```bash
{{bin}} proxmox guest nic add <vmid> --bridge <bridge> [--connection <name>] [--vlan <tag>] [--firewall [state]] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--bridge` `<bridge>` | – | text | – | yes | R, O, L, S | Bridge of the node the card joins. See the existing ones with `proxmox bridges`. |
| `--vlan` `<tag>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of the VLAN. |
| `--firewall` `[state]` | – | `true`, `false` | `false` | no | R, O, L, S | Uses the Proxmox firewall on the card. Without a value, `true` applies. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | `virtio` | no | R, O, L, S | Model of the card. Only for VMs. |
| `--ip` `<address>` | – | `dhcp` or IPv4 with mask | `dhcp` | no | R, O, L, S | Address of the card, such as `10.0.0.5/24`. Only for containers. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | Router of the network. Only for containers, with a fixed address in `--ip`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the card, the machine, the bridge and the MAC. `data` carries `plan`, `changed`, `nic` (the card read again, or `null` if that read fails) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `bridge`, `vlan`, `firewall`, `model`, `ip`, `gateway`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Changes the configuration of the machine in Proxmox, without creating a task, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Network` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state. From Proxmox VE 8 on, it also needs `SDN.Use` on the bridge. The `PVEVMAdmin`, `PVESDNUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--bridge`, a VLAN out of range, `--model` on a container, `--ip` or `--gateway` on a VM, an invalid address, `--gateway` without a fixed address or no free position: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or bridge: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been made; check with `proxmox guest show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a running machine, the change may cut its network, and the plan says so. In a VM, the IP address is set inside its own system. The VLAN only works on a bridge prepared for it in Proxmox. The command does not set IPv6.

#### Examples

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --dry-run   # plan, with the position of the card
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --yes   # second network of the VM
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --vlan 20 --firewall true --model e1000 --yes   # VLAN, firewall and another model
```

```bash
{{bin}} proxmox guest nic add 200 --bridge vmbr1 --yes   # container with an address from DHCP
```

```bash
{{bin}} proxmox guest nic add 200 --bridge vmbr1 --ip 10.0.0.5/24 --gateway 10.0.0.1 --yes --json   # container with a fixed address, in JSON
```

### `{{bin}} proxmox guest nic set`

Changes a network card of a VM or container. The MAC and what you do not mention stay as they are.

#### Syntax

```bash
{{bin}} proxmox guest nic set <vmid> [--connection <name>] [--nic <nic>] [--bridge <bridge>] [--vlan <tag|none>] [--firewall <true|false>] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nic` `<nic>` | – | text | – | no | R, O, L, S | Card to change, such as `net0`. Without it, the command refuses and lists the cards. |
| `--bridge` `<bridge>` | – | text | – | no | R, O, L, S | New bridge. See the existing ones with `proxmox bridges`. |
| `--vlan` `<tag\|none>` | – | integer from 1 to 4094 or `none` | – | no | R, O, L, S | New VLAN. `none` takes the present one out. |
| `--firewall` `<true\|false>` | – | `true`, `false` | – | no | R, O, L, S | Says whether the card uses the Proxmox firewall. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | – | no | R, O, L, S | New model. Only for VMs. |
| `--ip` `<address>` | – | `dhcp` or IPv4 with mask | – | no | R, O, L, S | New address. `dhcp` also takes the gateway out. Only for containers. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | New router. Only for containers with a fixed address. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the card, the machine and each field with the present and the new value. `data` carries `plan`, `changed`, `nic` (the card read again, or `null` if that read fails) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `changes`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. When nothing changes, `changed` is `false` and no request is sent.

#### Persistent effects

Changes the configuration of the machine in Proxmox, without creating a task, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Network` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state. From Proxmox VE 8 on, it also needs `SDN.Use` on the present bridge and on the new one. The `PVEVMAdmin`, `PVESDNUser` and `PVEAuditor` roles cover it all. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--nic`, without any field to change, a VLAN out of range, `--model` on a container, `--ip` or `--gateway` on a VM, an invalid address or `--gateway` on a card without a fixed address: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine, card or bridge: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been made; check with `proxmox guest show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a running machine, the change may cut its network, and the plan says so. If you reach the machine through that card, keep the Proxmox console at hand. The gateway cannot be taken out alone: it goes with `--ip dhcp`.

#### Examples

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr1 --vlan 30 --dry-run   # plan with the present and the new values
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr1 --yes   # changes the bridge and keeps the MAC
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --vlan none --firewall false --yes   # takes the VLAN and the firewall out
```

```bash
{{bin}} proxmox guest nic set 200 --nic net0 --ip 192.168.1.50/24 --gateway 192.168.1.1 --yes   # fixed address on a container
```

```bash
{{bin}} proxmox guest nic set 200 --nic net0 --ip dhcp --yes --json   # goes back to DHCP and takes the gateway out
```

### `{{bin}} proxmox guest nic remove`

Takes a network card out of a VM or container. The plan says so when it is the only one.

#### Syntax

```bash
{{bin}} proxmox guest nic remove <vmid> [--connection <name>] [--nic <nic>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nic` `<nic>` | – | text | – | no | R, O, L, S | Card to take out, such as `net1`. Without it, the command refuses and lists the cards. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the card and the machine. `data` carries `plan`, `changed`, `removed` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `card`, `warning`, `method`, `path` and `params`) and `steps`. `card` keeps the data of the card, with the MAC.

#### Persistent effects

Takes the card out of the configuration of the machine in Proxmox, without creating a task, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Config.Network` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state. From Proxmox VE 8 on, it also needs `SDN.Use` on the bridge of the card. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--nic`: `USAGE` (2), with the existing cards. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or card: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been made; check with `proxmox guest show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a running machine, the change may cut its network, and the plan says so. A new card created later gets another MAC. If your router reserves the address by MAC, write down the one in the plan.

#### Examples

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --dry-run   # plan, with the data of the card
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --yes   # takes the card out
```

```bash
{{bin}} proxmox guest nic remove 200 --nic net1 --yes   # the same on a container
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --yes --json   # returns JSON
```

### `{{bin}} proxmox guest clone`

Copies a VM, container or template to a new machine. A full clone copies the whole disks and does not depend on the original. A linked clone uses the disks of the template, is ready quickly and depends on it.

#### Syntax

```bash
{{bin}} proxmox guest clone <vmid> --name <name> [--connection <name>] [--newid <vmid>] [--full | --linked] [--target <node>] [--storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the source machine, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the new machine: letters, numbers, hyphens and dots, starting and ending with a letter or number. |
| `--newid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--full` | – | flag | on outside a template | no | R, O, L, S | Copies the whole disks. Does not combine with `--linked`. |
| `--linked` | – | flag | on for a template | no | R, O, L, S | Uses the disks of the template. Only when the source is a template, and not with `--storage`. |
| `--target` `<node>` | – | text | node of the source | no | R, O, L, S | Node of the new machine. It must exist and not be offline. |
| `--storage` `<storage>` | – | text | same as the source | no | R, O, L, S | Storage of the copied disks. Only in a full clone. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the source, the new machine with its node and state, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` and `status` of the new machine) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `template`, `status`, `node`, `newid`, `newName`, `mode`, `target`, `storage`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates a machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. The source does not change. With `--dry-run`, nothing is sent or written, and the ID in the plan is not reserved.

#### Permissions

The token needs `VM.Clone` on the source, `VM.Allocate` on the new ID and `Datastore.AllocateSpace` on the storage, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. From Proxmox VE 8 on, it also needs `SDN.Use` on the network of the machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--name`, an invalid name or `--newid`, an ID in use, `--full` with `--linked`, `--linked` on a source that is not a template or `--linked` with `--storage`: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown source machine or `--target` node: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the clone goes on in Proxmox. Follow the task there before repeating, so you do not create two copies.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The command does not change CPU, memory, network or IP address. Before running both machines, change the cores and memory of the copy with `proxmox guest set` and its network card with `proxmox guest nic set`. Whoever confirms in the terminal gets the ID shown in the plan. With `--yes`, the next free ID is read again at the time of the request.

#### Examples

```bash
{{bin}} proxmox guest clone 100 --name web-02 --dry-run   # plan with the next free ID
```

```bash
{{bin}} proxmox guest clone 100 --name web-02 --yes   # full copy on the same node
```

```bash
{{bin}} proxmox guest clone 100 --name web-02 --newid 120 --full --target pve2 --storage local-lvm --yes   # chosen ID, node and storage
```

```bash
{{bin}} proxmox guest clone 9000 --name web-03 --linked --yes   # linked clone of a template
```

```bash
{{bin}} proxmox guest clone 200 --name db-02 --timeout 3600 --yes --json   # waits up to one hour and returns JSON
```

### `{{bin}} proxmox guest migrate`

Moves a VM or container to another node of the same cluster. A running VM moves without stopping. A running container is stopped, moved and started again. A stopped machine moves while off.

#### Syntax

```bash
{{bin}} proxmox guest migrate <vmid> --target <node> [--connection <name>] [--with-local-disks] [--target-storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node that receives the machine. It must exist, be online and differ from the present node. |
| `--with-local-disks` | – | flag | `false` | no | R, O, L, S | Copies the disks that only exist on the present node. Only for VMs. |
| `--target-storage` `<storage>` | – | text | the one of the same name | no | R, O, L, S | Storage of the disks on the new node. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the machine, the source node, the new node, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `node` (the node read after the task) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `status`, `node`, `target`, `targetStorage`, `mode`, `localDisks`, `needsLocalDisks`, `warning`, `method`, `path` and `params`) and `steps`. `mode` is `online` for a running VM, `restart` for a running container and `offline` for a stopped machine.

#### Persistent effects

Changes the node of the machine in Proxmox and writes the run log in `~/.setupvibe/logs/`. A running container is offline during the move. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Migrate` on the machine, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read the state and follow the task. With `--target-storage`, it also needs `Datastore.AllocateSpace` on the target storage and, for a VM, `VM.Config.Disk`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--target`, a target equal to the present node, a server with a single node or `--with-local-disks` on a container: `USAGE` (2). VM with a local disk and without `--with-local-disks`: `USAGE` (2), with the list of disks; with `--dry-run`, the plan shows the warning. VM with a local CD or a node Proxmox does not allow for it: `USAGE` (2), with the reason; take the CD out with `proxmox guest media --eject`. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine, node or storage: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the migration goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only between nodes of the same cluster. For a container, Proxmox does not tell the local disks beforehand, and a refusal shows in the task. Under high availability, the task only asks for the move: the result says when the machine is still on the source node.

#### Examples

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --dry-run   # plan with the mode and the local disks
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --yes   # moves the running VM without stopping it
```

```bash
{{bin}} proxmox guest migrate 200 --target pve2 --yes   # moves the container, with a restart
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --with-local-disks --target-storage local-lvm --yes   # also copies the local disks
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --timeout 7200 --yes --json   # waits up to two hours and returns JSON
```

### `{{bin}} proxmox guest remove`

Deletes a stopped VM or container with its disks. It cannot be undone. The plan lists the disks that will be deleted.

#### Syntax

```bash
{{bin}} proxmox guest remove <vmid> --confirm <vmid> [--connection <name>] [--purge] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--purge` | – | flag | `false` | no | R, O, L, S | Also takes the machine out of backup jobs and replication and deletes its disks that no configuration cites. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The machine number again. `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the removed machine, the node, the UPID and the end of the task. `data` carries `plan`, `changed`, `removed: true`, `upid`, `exitStatus` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `template`, `status`, `node`, `purge`, `disks`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Deletes the machine, its disks and its snapshots in Proxmox and writes the run log in `~/.setupvibe/logs/`. ISO images, devices and folders of the node stay. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Allocate` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same machine number: `USAGE` (2), with `--yes` and in an interactive terminal as well. Running, paused or suspended machine: `USAGE` (2), asking to shut it down first. Ctrl+C: `INTERRUPTED` (130). Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The command does not shut the machine down: use `guest shutdown` first. Proxmox refuses to delete a template that still has linked clones.

#### Examples

```bash
{{bin}} proxmox guest remove 100 --dry-run   # plan with the list of disks
```

```bash
{{bin}} proxmox guest remove 100 --confirm 100   # deletes with the number repeated
```

```bash
{{bin}} proxmox guest remove 100 --purge --confirm 100   # also cleans backup jobs and replication
```

```bash
{{bin}} proxmox guest remove 200 --connection casa --confirm 200   # chooses the connection
```

```bash
{{bin}} proxmox guest remove 200 --confirm 200 --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox vm`

Gathers the creation of VMs. It has one subcommand: `create`.

#### Syntax

```bash
{{bin}} proxmox vm <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the group help with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand, prints the group help and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It only creates. Reading, starting, changing and removing are in `proxmox guest`, and the list is in `proxmox guests`.

#### Examples

```bash
{{bin}} proxmox vm --help   # group help
```

```bash
{{bin}} proxmox vm create --help   # options of the creation
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run   # plan of a new VM
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --yes   # creates the VM
```

```bash
{{bin}} proxmox guests --type vm   # VMs that already exist
```

### `{{bin}} proxmox vm create`

Creates a VM with a new, empty disk. The system comes from an ISO that is already in Proxmox, chosen with `--iso`.

#### Syntax

```bash
{{bin}} proxmox vm create --node <node> --name <name> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--iso <volume>] [--ostype <type>] [--bios <type>] [--agent] [--description <text>] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that gets the machine. It must exist and be online. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the VM, with up to 63 letters, digits, hyphens and dots, starting and ending with a letter or digit. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take VM disks (`images`). |
| `--disk` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Disk size, in GiB. It can grow later, but not shrink. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--cores` `<n>` | – | integer from 1 up | `2` | no | R, O, L, S | Cores of the VM. |
| `--memory` `<MiB>` | – | integer from 16 up | `2048` | no | R, O, L, S | Memory, in MiB. 1024 MiB is 1 GiB. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the node the machine joins. See the existing ones with `proxmox bridges`. |
| `--iso` `<volume>` | – | text | – | no | R, O, L, S | Installation ISO, such as `local:iso/debian-13.iso`. See the existing ones with `proxmox image list --kind iso`. |
| `--ostype` `<type>` | – | `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11`, `solaris` | `l26` | no | R, O, L, S | System the VM will run. `l26` is current Linux. |
| `--bios` `<type>` | – | `seabios`, `ovmf` | `seabios` | no | R, O, L, S | Firmware. `ovmf` is UEFI, asked by systems such as Windows 11. |
| `--agent` | – | flag | `false` | no | R, O, L, S | Turns on the QEMU agent in the configuration. The program is installed apart, inside the VM. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Description kept with the VM. |
| `--onboot` | – | flag | `false` | no | R, O, L, S | Starts the machine together with the node. |
| `--start` | – | flag | `false` | no | R, O, L, S | Starts the machine as soon as the creation ends. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, values and request, without sending anything. |

#### Output

Text with `✓`, the VM, the node and the state, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` and `status`) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `type`, `vmid`, `name`, `node`, `cores`, `memoryMiB`, `storage`, `diskGiB`, `bridge`, `onBoot`, `start`, `iso`, `ostype`, `bios`, `agent`, `description`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the VM and its disk in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--start`, the VM ends up running. With `--dry-run`, nothing is sent or written, and the ID in the plan is not reserved.

#### Permissions

The token needs `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType`, `VM.Config.Options` and `Datastore.AllocateSpace` on the storage. To read the server and follow the task it needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. From Proxmox VE 8 on, it needs `SDN.Use` on the bridge. With `--start`, it also needs `VM.PowerMgmt`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--node`, `--name`, `--storage` or `--disk`, a value out of range, an invalid name or volume, an ID in use or a storage that does not take VM disks: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown node, storage, ISO or bridge: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the creation goes on in Proxmox. Follow the task there before repeating, so you do not create two machines.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It creates one disk and one network card. Add others later, with `proxmox guest disk add` and `proxmox guest nic add`. It does not download the ISO, which comes from `proxmox image download`, or install the system: start the VM and use the Proxmox console. Without `--iso`, the VM is created without installation media, and the plan says so. With `--bios ovmf`, the VM uses the `q35` machine and gets a small EFI disk on the same storage. Whoever confirms in the terminal gets the ID shown in the plan. With `--yes` and no `--vmid`, the next free ID is read again at the time of the request.

#### Examples

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run   # plan with the default values
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --yes   # VM with the installation ISO
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 64 --cores 4 --memory 8192 --iso local:iso/debian-13.iso --agent --onboot --start --yes   # more resources, started after creating
```

```bash
{{bin}} proxmox vm create --node pve2 --name win --vmid 120 --storage local-lvm --disk 80 --ostype win11 --bios ovmf --yes   # Windows 11 with UEFI and a chosen ID
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --bridge vmbr1 --description 'site da loja' --yes --json   # another bridge and a JSON answer
```

### `{{bin}} proxmox ct`

Gathers the creation of LXC containers. It has one subcommand: `create`.

#### Syntax

```bash
{{bin}} proxmox ct <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the group help with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand, prints the group help and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It only creates. Reading, starting, changing and removing are in `proxmox guest`, and the list is in `proxmox guests`.

#### Examples

```bash
{{bin}} proxmox ct --help   # group help
```

```bash
{{bin}} proxmox ct create --help   # options of the creation
```

```bash
{{bin}} proxmox image list --kind template   # templates the container can use
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run   # plan of a new container
```

```bash
{{bin}} proxmox guests --type lxc   # containers that already exist
```

### `{{bin}} proxmox ct create`

Creates an LXC container from a template that is already in Proxmox. The container is unprivileged and comes with its system ready.

#### Syntax

```bash
{{bin}} proxmox ct create --node <node> --hostname <name> --template <volume> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--ip <address>] [--gateway <address>] [--swap <MiB>] [--ssh-public-key <key>] [--privileged] [--nesting] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that gets the machine. It must exist and be online. |
| `--hostname` `<name>` | – | text | – | yes | R, O, L, S | Name of the container, with up to 63 letters, digits, hyphens and dots, starting and ending with a letter or digit. |
| `--template` `<volume>` | – | text | – | yes | R, O, L, S | Template of the system, such as `local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst`. See the existing ones with `proxmox image list --kind template`. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take container disks (`rootdir`). |
| `--disk` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Disk size, in GiB. It can grow later, but not shrink. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--cores` `<n>` | – | integer from 1 up | `1` | no | R, O, L, S | Cores of the container. |
| `--memory` `<MiB>` | – | integer from 16 up | `512` | no | R, O, L, S | Memory, in MiB. 1024 MiB is 1 GiB. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the node the machine joins. See the existing ones with `proxmox bridges`. |
| `--ip` `<address>` | – | `dhcp` or an IPv4 with its mask | `dhcp` | no | R, O, L, S | Address of the container, such as `192.168.1.50/24`. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | Router of the network, such as `192.168.1.1`. Only with a fixed address in `--ip`. |
| `--swap` `<MiB>` | – | integer from 0 up | `512` | no | R, O, L, S | Swap, in MiB. `0` creates it without swap. |
| `--ssh-public-key` `<key>` | – | OpenSSH public key | – | no | R, O, L, S | Public key that logs in as root over SSH, such as the content of `~/.ssh/id_ed25519.pub`. |
| `--privileged` | – | flag | `false` | no | R, O, L, S | Creates a privileged container: its root becomes the root of the node. |
| `--nesting` | – | flag | `false` | no | R, O, L, S | Lets it run containers inside, as Docker needs. |
| `--onboot` | – | flag | `false` | no | R, O, L, S | Starts the machine together with the node. |
| `--start` | – | flag | `false` | no | R, O, L, S | Starts the machine as soon as the creation ends. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, values and request, without sending anything. |

#### Output

Text with `✓`, the container, the node and the state, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` and `status`) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `type`, `vmid`, `name`, `node`, `cores`, `memoryMiB`, `storage`, `diskGiB`, `bridge`, `onBoot`, `start`, `template`, `swapMiB`, `ip`, `gateway`, `sshPublicKey`, `unprivileged`, `nesting`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the container and its disk in Proxmox and writes the run log in `~/.setupvibe/logs/`. With `--start`, the container ends up running. With `--dry-run`, nothing is sent or written, and the ID in the plan is not reserved.

#### Permissions

The token needs `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.Options` and `Datastore.AllocateSpace` on the storage. To read the server and follow the task it needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. From Proxmox VE 8 on, it needs `SDN.Use` on the bridge. With `--start`, it needs `VM.PowerMgmt`, and with `--privileged`, `Sys.Modify` on `/`. Proxmox does not take `--privileged` with `--nesting` from a token: only `root@pam` itself can, as on a local connection. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--node`, `--hostname`, `--template`, `--storage` or `--disk`, a value out of range, an invalid name, volume, address or public key, `--gateway` without a fixed address, an ID in use or a storage that does not take container disks: `USAGE` (2). The message about an invalid key does not repeat its value. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown node, storage, template or bridge: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the creation goes on in Proxmox. Follow the task there before repeating, so you do not create two machines.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not ask for, take or generate a password. Without `--ssh-public-key`, the way in is the console of the node, with `pct enter <vmid>`, and the plan says so. Never pass the private key. The command does not download templates: use `proxmox image download --template`. Whoever confirms in the terminal gets the ID shown in the plan. With `--yes` and no `--vmid`, the next free ID is read again at the time of the request.

#### Examples

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run   # plan with the default values
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --start --yes   # SSH access, started after creating
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ip 192.168.1.50/24 --gateway 192.168.1.1 --yes   # fixed address
```

```bash
{{bin}} proxmox ct create --node pve2 --hostname apps --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 20 --cores 2 --memory 2048 --nesting --yes   # container to run Docker
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --vmid 210 --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --swap 0 --onboot --yes --json   # chosen ID, no swap and JSON
```

### `{{bin}} proxmox snapshot`

Groups the snapshots of a VM or container: `list`, `create`, `rollback` and `remove`. A snapshot keeps the state of the machine at one moment, so you can go back to it.

#### Syntax

```bash
{{bin}} proxmox snapshot <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A snapshot stays on the same storage as the machine and does not replace a backup. The storage must support snapshots.

#### Examples

```bash
{{bin}} proxmox snapshot list 100   # snapshots of a VM
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --dry-run   # plan to create
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --yes   # creates without asking
```

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --dry-run   # plan to go back
```

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --dry-run   # plan to delete
```

### `{{bin}} proxmox snapshot list`

Lists the snapshots of a VM or container, newest first.

#### Syntax

```bash
{{bin}} proxmox snapshot list <vmid> [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table with `NAME`, `CREATED`, `PARENT`, `MEMORY` and `DESCRIPTION`, or the notice that there is no snapshot yet. `data` carries `connection`, `vmid` and `snapshots`, each with `name`, `description`, `createdAt` in UTC, `parent` (the previous snapshot) and `vmstate` (`true` when it keeps the memory).

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Audit` and `Sys.Audit` to read. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The present state, which Proxmox shows as `current`, is not in the list. The size of each snapshot does not show.

#### Examples

```bash
{{bin}} proxmox snapshot list 100   # snapshots of the VM
```

```bash
{{bin}} proxmox snapshot list 200   # snapshots of the container
```

```bash
{{bin}} proxmox snapshot list 100 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox snapshot list 100 --json   # JSON envelope
```

```bash
{{bin}} proxmox snapshot list 100 --json | jq -r '.data.snapshots[].name'   # only the names
```

### `{{bin}} proxmox snapshot create`

Keeps the present state of a VM or container under a name. It checks the rules, shows the plan, follows the Proxmox task and reads the new snapshot.

#### Syntax

```bash
{{bin}} proxmox snapshot create <vmid> <name> [--connection <name>] [--description <text>] [--vmstate] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |
| `name` | – | text | – | yes | R, O, L, S | Name of the snapshot: starts with a letter and uses unaccented letters, numbers, hyphens and underscores, 2 to 40. `current` and `pending` are reserved. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Text kept with the snapshot. If it starts with a hyphen, use the form `--description=<text>`. |
| `--vmstate` | – | flag | `false` | no | R, O, L, S | Also keeps the memory. Only on a running VM. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the new snapshot, the machine, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `snapshot` (`null` when it could not be read back) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the snapshot on the storage of the machine and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Snapshot` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid or reserved name, or one the machine already uses: `USAGE` (2). `--vmstate` on a container or on a VM that is not running: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

Storage that does not support snapshots: `NETWORK_OR_API` (5), with the reason from Proxmox, such as `snapshot feature is not available`.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Keeping the memory takes longer and uses more space. Without `--vmstate`, the VM is left stopped after going back to the snapshot.

#### Examples

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --dry-run   # plan without creating
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --description 'PHP 8.5' --yes   # creates with a description
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --vmstate --yes   # also keeps the memory of the VM
```

```bash
{{bin}} proxmox snapshot create 200 limpo --yes   # snapshot of a container
```

```bash
{{bin}} proxmox snapshot create 100 limpo --connection casa --yes --json   # result in JSON, with the new snapshot
```

### `{{bin}} proxmox snapshot rollback`

Takes a VM or container back to the state of a snapshot. Everything that changed after it is lost.

#### Syntax

```bash
{{bin}} proxmox snapshot rollback <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |
| `name` | – | text | – | yes | R, O, L, S | Name of the snapshot, as in `snapshot list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The snapshot name again. `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the snapshot, the machine with its new state, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `status` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` and `params`), with the loss in `warning`, and `steps`.

#### Persistent effects

Replaces the disks and the configuration of the machine with those of the snapshot and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Snapshot.Rollback` or `VM.Snapshot` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same snapshot name: `USAGE` (2), with `--yes` and in an interactive terminal as well. Ctrl+C: `INTERRUPTED` (130). Unknown snapshot: `NOT_FOUND` (6), with the existing names. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A snapshot without the memory leaves the machine stopped: start it with `guest start`. Some storage types only go back to the latest snapshot; in that case, the task fails with the reason from Proxmox.

#### Examples

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --dry-run   # plan with what is lost
```

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --confirm antes-upgrade   # goes back with the name repeated
```

```bash
{{bin}} proxmox snapshot rollback 200 limpo --connection casa --confirm limpo   # chooses the connection
```

```bash
{{bin}} proxmox snapshot rollback 100 limpo --timeout 300 --confirm limpo   # waits up to five minutes
```

```bash
{{bin}} proxmox snapshot rollback 100 limpo --confirm limpo --json   # result in JSON, with the new state
```

### `{{bin}} proxmox snapshot remove`

Deletes a snapshot. The machine stays as it is now, and the snapshot cannot be recovered.

#### Syntax

```bash
{{bin}} proxmox snapshot remove <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |
| `name` | – | text | – | yes | R, O, L, S | Name of the snapshot, as in `snapshot list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The snapshot name again. `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the deleted snapshot, the machine, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` and `params`), with the loss in `warning`, and `steps`.

#### Persistent effects

Deletes the snapshot in Proxmox, frees its space and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Snapshot` on the machine, plus `VM.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same snapshot name: `USAGE` (2), with `--yes` and in an interactive terminal as well. Ctrl+C: `INTERRUPTED` (130). Unknown snapshot: `NOT_FOUND` (6), with the existing names. Unknown machine: `NOT_FOUND` (6). Machine on an offline node: `NETWORK_OR_API` (5), with the name of the node.

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Each call deletes one snapshot. On a large disk, the task may take more than 120 seconds: raise `--timeout`.

#### Examples

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --dry-run   # plan without deleting
```

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --confirm antes-upgrade   # deletes with the name repeated
```

```bash
{{bin}} proxmox snapshot remove 200 limpo --connection casa --confirm limpo   # chooses the connection
```

```bash
{{bin}} proxmox snapshot remove 100 limpo --timeout 600 --confirm limpo   # waits up to ten minutes
```

```bash
{{bin}} proxmox snapshot remove 100 limpo --confirm limpo --json   # result in JSON, with the UPID
```

### `{{bin}} proxmox backup`

Groups the backups of VMs and containers: `list`, `create`, `update`, `remove`, `restore`, the backup jobs in `job` and the machines without a scheduled backup in `uncovered`. A backup is a complete copy, on a storage you choose, and brings the machine back even after it is deleted.

#### Syntax

```bash
{{bin}} proxmox backup <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Does not create storage or change its default retention. Use Proxmox for that. The retention of each job is in `proxmox backup job`.

#### Examples

```bash
{{bin}} proxmox backup list   # all backups
```

```bash
{{bin}} proxmox backup list --vmid 100   # backups of a VM
```

```bash
{{bin}} proxmox backup create 100 --dry-run   # plan to create
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plan to restore
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plan to delete
```

### `{{bin}} proxmox backup list`

Lists the backups of every storage that takes them, newest first.

#### Syntax

```bash
{{bin}} proxmox backup list [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--vmid` `<vmid>` | – | integer | – | no | R, O, L, S | Shows only the backups of this VM or container. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Reads only this storage. |

#### Output

Table with `VOLUME`, `GUEST`, `CREATED`, `SIZE`, `STORAGE`, `NODE`, `PROTECTED` and `NOTES`, or the notice that there is no backup yet. `data` carries `connection` and `backups`, each with `volid`, `storage`, `node`, `vmid`, `type` (`qemu` or `lxc`), `createdAt` in UTC, `size` in bytes, `format`, `notes` and `protected`. `vmid` and `type` are `null` when the file name does not tell the machine.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Backup` on the machines and `Datastore.AllocateSpace` on the storages, plus `Datastore.Audit` and `Sys.Audit`. Without the first two, Proxmox leaves the backups out of the list and returns no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid `--vmid` or a `--storage` that does not take backups: `USAGE` (2). Unknown storage: `NOT_FOUND` (6). Inactive storage in `--storage`: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without `--storage`, inactive storages and offline nodes stay out of the list. A shared storage is read only once, from one of the nodes.

#### Examples

```bash
{{bin}} proxmox backup list   # all backups
```

```bash
{{bin}} proxmox backup list --vmid 100   # backups of a VM
```

```bash
{{bin}} proxmox backup list --storage local   # a single storage
```

```bash
{{bin}} proxmox backup list --connection casa --json   # JSON envelope
```

```bash
{{bin}} proxmox backup list --vmid 100 --json | jq -r '.data.backups[0].volid'   # volume of the newest backup
```

### `{{bin}} proxmox backup create`

Backs up a VM or container, running or stopped. Shows the plan, follows the Proxmox task and reads the new backup. Older backups are kept, whatever the retention of the storage.

#### Syntax

```bash
{{bin}} proxmox backup create <vmid> [--connection <name>] [--storage <storage>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--notes <text>] [--protected] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | the only one of the node that takes backups | no | R, O, L, S | Storage of the backup. Required when the node has more than one for backups. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--notes` `<text>` | – | text | – | no | R, O, L, S | Text kept with the backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. If it starts with a hyphen, use the form `--notes=<text>`. |
| `--protected` | – | flag | `false` | no | R, O, L, S | Protects the backup against removal. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the machine, the volume and the size of the backup, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `backup` (the fields of `backup list`, or `null` if it could not be read back) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `status`, `node`, `storage`, `mode`, `compress`, `compressNote`, `notes`, `protected`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates a backup on the chosen storage and writes the run log in `~/.setupvibe/logs/`. No older backup is deleted. With `--mode stop`, the machine is offline during the copy. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Backup` on the machine and `Datastore.AllocateSpace` on the storage, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read the state and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Mode or compression outside the list, a storage that does not take backups or more than one possible without `--storage`: `USAGE` (2), with the names that fit. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine or storage, or a node without storage for backups: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the backup goes on in Proxmox. Lack of space and the backup limit of the storage end the task with `job errors`: the reason is in its log, in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The command does not free space: delete the backups you no longer need first. The backup of a VM covers its disks, except the ones Proxmox marks to be left out.

#### Examples

```bash
{{bin}} proxmox backup create 100 --dry-run   # plan with storage, mode and compression
```

```bash
{{bin}} proxmox backup create 100 --storage local --yes   # backup without stopping the VM
```

```bash
{{bin}} proxmox backup create 100 --storage local --notes 'antes do upgrade' --protected --yes   # with a note and protection
```

```bash
{{bin}} proxmox backup create 200 --storage local --mode stop --compress gzip --yes   # container off during the copy
```

```bash
{{bin}} proxmox backup create 100 --storage local --timeout 7200 --yes --json   # waits up to two hours and returns JSON
```

### `{{bin}} proxmox backup update`

Changes the notes or the protection of an existing backup. The copy stays the same. Protect the backup that the retention of a job must not delete.

#### Syntax

```bash
{{bin}} proxmox backup update <volume> [--connection <name>] [--notes <text>] [--protected true|false] [--confirm <volume>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the backup, in the form `storage:path`, as shown by `proxmox backup list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--notes` `<text>` | – | text | – | one of `--notes` and `--protected` | R, O, L, S | New notes, in place of the present ones. An empty text erases them. |
| `--protected` `<state>` | – | `true`, `false` | – | one of `--notes` and `--protected` | R, O, L, S | `true` protects the backup against removal and `false` takes the protection off. |
| `--confirm` `<volume>` | – | text | – | to take the protection off, except with `--dry-run` | R, O, L, S | The volume of the backup again. `--yes` does not replace it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the change of the notes and the protection without asking. Required for them outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

#### Output

Text with `✓`, the volume, the machine of the backup, the protection and the notes after the change. `data` carries `plan`, `changed`, `backup` (the fields of `backup list`) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `volume`, `vmid`, `node`, `backup`, `changes`, `unprotects`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. If the backup already is as asked, the output says so with `•`, `changed` is `false` and nothing is sent.

#### Persistent effects

Writes the notes or the protection in Proxmox and the run log in `~/.setupvibe/logs/`. The request ends at once, without a task or a UPID. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.Allocate` on the storage. The pair `VM.Backup` on the machine of the backup and `Datastore.AllocateSpace` on the storage also works, and it is already needed for the backup to show in the list. Reading needs `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--notes` and without `--protected`, or `--protected` other than `true` and `false`: `USAGE` (2). Taking the protection off without `--confirm` carrying the same volume: `USAGE` (2), with `--yes` and in an interactive terminal as well. A volume outside the form `storage:path` or the same volume on more than one node: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown backup or storage: `NOT_FOUND` (6). Inactive storage: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Changes one backup at a time. Without the protection, the backup can be deleted, also by the retention of a job at its next run. For the notes of the next backups of a job, use `--notes-template` in `proxmox backup job update`.

#### Examples

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --dry-run   # present note and new note
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --yes   # writes the note
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --yes   # protects against removal and retention
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst   # takes the protection off with the volume repeated
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --connection casa --notes 'fechamento do mês' --protected true --yes --json   # note and protection, in JSON
```

### `{{bin}} proxmox backup remove`

Deletes a backup from the storage. It cannot be undone. The machine stays as it is.

#### Syntax

```bash
{{bin}} proxmox backup remove <volume> --confirm <volume> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the backup, in the form `storage:path`, as shown by `proxmox backup list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<volume>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The volume of the backup again. `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the volume, the machine of the backup, the UPID and the end of the task. `data` carries `plan`, `changed`, `removed: true`, `upid`, `exitStatus` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `volume`, `vmid`, `backup`, `node`, `warning`, `method`, `path` and `params`) and `steps`. The text of the plan shows the machine, the date, the size and the notes.

#### Persistent effects

Deletes the backup in Proxmox, frees its space and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Backup` on the machine of the backup and `Datastore.AllocateSpace` on the storage, plus `Datastore.Audit` and `Sys.Audit` to read the list and follow the task. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same volume: `USAGE` (2), with `--yes` and in an interactive terminal as well. Protected backup, a volume outside the form `storage:path` or the same volume on more than one node: `USAGE` (2). Ctrl+C: `INTERRUPTED` (130). Unknown backup or storage: `NOT_FOUND` (6). Inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the task goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Deletes one backup at a time. To delete a protected one, first take the protection off with `proxmox backup update <volume> --protected false --confirm <volume>`. When two nodes have a backup with the same volume, choose in Proxmox which one to delete.

#### Examples

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plan without deleting
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst   # deletes with the volume repeated
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --connection casa --confirm local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst   # chooses the connection
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --dry-run --json   # plan in JSON
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --timeout 600 --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --json   # waits up to ten minutes and returns JSON
```

### `{{bin}} proxmox backup restore`

Restores a backup. By default it creates a machine with the next free ID and new MAC addresses, and the original does not change. With `--force`, it replaces a stopped machine, which loses its present disks.

#### Syntax

```bash
{{bin}} proxmox backup restore <volume> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--force --confirm <vmid>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the backup, in the form `storage:path`, as shown by `proxmox backup list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the restored machine. Required with `--force`. |
| `--storage` `<storage>` | – | text | the one in the backup for a VM; Proxmox chooses for a container | no | R, O, L, S | Storage of the disks. Give it for a container, because the default of Proxmox may not take its disks. |
| `--force` | – | flag | `false` | no | R, O, L, S | Replaces the stopped machine that has the ID. Its present disks are deleted. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | with `--force`, except with `--dry-run` | R, O, L, S | The machine number again. `--yes` does not replace it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms a restore without `--force` without asking. Required for it outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

#### Output

Text with `✓`, the volume, the restored machine with its node and state, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` and `status`) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `volume`, `backup`, `vmid`, `type`, `node`, `storage`, `replaces`, `unique`, `warning`, `method`, `path` and `params`) and `steps`. `replaces` carries the replaced machine, or `null`, and `unique` tells whether the MAC addresses are new.

#### Persistent effects

Creates a machine in Proxmox or, with `--force`, replaces the disks and the configuration of the one with the ID, and writes the run log in `~/.setupvibe/logs/`. The backup stays. With `--dry-run`, nothing is sent or written, and the ID in the plan is not reserved.

#### Permissions

The token needs `VM.Allocate` on the target ID, `VM.Backup` on the machine of the backup and `Datastore.AllocateSpace` on the storages of the backup and of the disks, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. From Proxmox VE 8 on, it also needs `SDN.Use` on the network of the machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid ID, an ID in use without `--force`, `--force` without `--vmid`, or a VM backup over a container and the reverse: `USAGE` (2). Target machine that is not stopped: `USAGE` (2). `--force` without `--confirm` carrying the same number: `USAGE` (2), with `--yes` as well. Backup of unknown type, the same volume on more than one node, a local backup of another node with `--force` or a storage that does not take the disks: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown backup or storage: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

Task that ends with an error in Proxmox: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the restore goes on in Proxmox. Follow the task there before repeating, so you do not create two machines.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The new machine stays on the node the backup was read from and carries the kept configuration, a fixed IP included: check the network before running both. The command does not restore single files. Whoever confirms in the terminal gets the ID shown in the plan. With `--yes` and without `--vmid`, the next free ID is read again at the time of the request.

#### Examples

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plan with the next free ID
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --storage local-lvm --yes   # creates a new VM
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --vmid 210 --storage local-lvm --yes   # creates a container with the chosen ID
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --dry-run   # plan with what is lost
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --confirm 100 --json   # replaces the stopped VM and returns JSON
```

### `{{bin}} proxmox backup job`

Groups the backup jobs of the cluster: `list`, `show`, `create`, `update`, `run` and `remove`. The job stays in Proxmox, which makes the backups at the set time even with SetupVibe closed.

#### Syntax

```bash
{{bin}} proxmox backup job <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Does not change the default retention of the storage or set up the e-mail notices. Use Proxmox for that.

#### Examples

```bash
{{bin}} proxmox backup job list   # all jobs
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f   # one job and its machines
```

```bash
{{bin}} proxmox backup job create --schedule daily --storage pbs --all --dry-run   # plan to create
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --dry-run   # plan to run now
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run   # plan to delete
```

### `{{bin}} proxmox backup job list`

Lists the backup jobs of the cluster, with the schedule, the machines, the retention and the next run.

#### Syntax

```bash
{{bin}} proxmox backup job list [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table with `ID`, `SCHEDULE`, `STATE` (`on` or `off`), `STORAGE`, `GUESTS`, `NODE`, `MODE`, `COMPRESSION`, `RETENTION`, `NEXT RUN` and `COMMENT`, or the notice that there is no job yet. `data` carries `connection` and `jobs`, each with `id`, `schedule`, `enabled`, `storage`, `selection`, `node`, `mode`, `compress`, `retention`, `notesTemplate`, `comment` and `nextRun` in UTC. `selection` has `kind` (`vmid`, `all` or `pool`) and, by kind, `vmids`, `exclude` or `pool`. `retention` has `keepAll`, `keepLast`, `keepHourly`, `keepDaily`, `keepWeekly`, `keepMonthly` and `keepYearly`, or is `null` when the one of the storage applies.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `Sys.Audit` on `/`, the root path of the permissions. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A job that is off shows `off` and no next run. The schedule follows the clock of the server, and `NEXT RUN` comes in UTC.

#### Examples

```bash
{{bin}} proxmox backup job list   # all jobs
```

```bash
{{bin}} proxmox backup job list --connection casa   # chooses the server
```

```bash
{{bin}} proxmox backup job list --json   # JSON envelope
```

```bash
{{bin}} proxmox backup job list --json | jq -r '.data.jobs[] | select(.enabled | not) | .id'   # only the ones that are off
```

```bash
{{bin}} proxmox backup job list --json | jq -r '.data.jobs[] | [.id, .nextRun] | @tsv'   # next run of each one
```

### `{{bin}} proxmox backup job show`

Shows a backup job and the VMs and containers it covers today.

#### Syntax

```bash
{{bin}} proxmox backup job show <id> [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, O, L, S | ID of the job, as shown by `proxmox backup job list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

One line per field: state, schedule, storage, selection, machines with number and name, node, mode, compression, retention, notes, comment and next run. `data` carries `connection` and `job`, with the fields of `backup job list` and `guests`. Each machine has `vmid`, `name`, `type` (`vm` or `lxc`) and `node`. A machine of the list that was already deleted comes with `name`, `type` and `node` as `null`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `Sys.Audit` on `/`, the root path of the permissions, and `VM.Audit` on the machines. For a job by pool, it also needs `Pool.Audit` on the pool. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

An ID in an impossible form: `USAGE` (2). Unknown job: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

For a job tied to one node, the machines of the other nodes do not show, because they are left out of the backup. An empty or deleted pool shows no machines.

#### Examples

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f   # fields and machines
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --connection casa   # chooses the server
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --json   # JSON envelope
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --json | jq -r '.data.job.guests[].vmid'   # numbers of the covered machines
```

```bash
{{bin}} proxmox backup job show backup-9f8e7d6c-5b4a --json | jq '.data.job.retention'   # retention of another job
```

### `{{bin}} proxmox backup job create`

Creates a backup job. Proxmox then copies the chosen machines at the set time and deletes the backups beyond the retention, except the protected ones.

#### Syntax

```bash
{{bin}} proxmox backup job create --schedule <event> --storage <storage> (--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>) [--connection <name>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--disabled] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--schedule` `<event>` | – | text | – | yes | R, O, L, S | When it runs, in the calendar format of Proxmox and on the clock of the server: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the backups. It must take backups. |
| `--vmid` `<vmids>` | – | IDs separated by commas | – | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up only these machines. |
| `--all` | – | flag | `false` | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up every machine, also the ones created later. |
| `--exclude` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Exceptions to `--all`. |
| `--pool` `<pool>` | – | text | – | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up the machines that are in this Proxmox pool. |
| `--node` `<node>` | – | text | any node | no | R, O, L, S | Runs only on this node. The machines of the other nodes are left out. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--keep-last` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the `n` newest backups of each machine. |
| `--keep-hourly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent hours that have one. |
| `--keep-daily` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent days that have one. |
| `--keep-weekly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent weeks that have one. |
| `--keep-monthly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent months that have one. |
| `--keep-yearly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent years that have one. |
| `--keep-all` | – | flag | `false` | no | R, O, L, S | Keeps every backup. It does not go with the other `--keep-*` rules. |
| `--notes-template` `<text>` | – | text | – | no | R, O, L, S | Notes of each backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Text kept with the job. |
| `--disabled` | – | flag | `false` | no | R, O, L, S | Creates the job off. It is kept and does not run. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

#### Output

Text with `✓`, the ID of the job, the schedule and the next run. `data` carries `plan`, `changed`, `id`, `job` (the fields of `backup job list`, or `null` if it could not be read back) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `schedule`, `enabled`, `storage`, `selection`, `guests`, `node`, `mode`, `compress`, `compressNote`, `retention`, `notesTemplate`, `comment`, `warning`, `method`, `path` and `params`) and `steps`. `guests` carries the machines covered today. The ID only exists after the creation.

#### Persistent effects

Creates the job in Proxmox and writes the run log in `~/.setupvibe/logs/`. No backup is made at once. At each run, Proxmox deletes the backups beyond the retention, except the protected ones. Without any `--keep-*` option, the retention of the storage applies. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, the root path of the permissions, and `Datastore.Allocate` on the storage of the backups. To read the machines, the nodes, the storage and the created job, it needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. With `--pool`, it also needs `Pool.Audit` and `VM.Backup` on the pool. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Missing `--schedule`, `--storage` or the choice of the machines: `USAGE` (2). More than one way of choosing, `--exclude` without `--all`, an invalid ID, a mode or compression outside the list, a retention that is not a whole number of 0 or higher, `--keep-all` with another rule or a storage that does not take backups: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown machine, storage or node: `NOT_FOUND` (6).

A schedule Proxmox does not take: `NETWORK_OR_API` (5), with its message. The plan does not check the schedule.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

All rules at `0` keep every backup. An empty or unknown pool passes the plan with the warning that no machine is covered today. The storage and the node are not checked again at each run: the failure of a scheduled backup shows in the tasks of Proxmox.

#### Examples

```bash
{{bin}} proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --dry-run   # plan for two machines
```

```bash
{{bin}} proxmox backup job create --schedule daily --storage local --all --exclude 200 --keep-daily 7 --keep-weekly 4 --yes   # all but one, with retention
```

```bash
{{bin}} proxmox backup job create --schedule 'sat 03:00' --storage pbs --pool producao --keep-all --yes   # the machines of a pool, deleting nothing
```

```bash
{{bin}} proxmox backup job create --schedule 'sun 01:00' --storage local --vmid 200 --node pve2 --mode stop --compress gzip --keep-last 3 --yes   # container off during the copy
```

```bash
{{bin}} proxmox backup job create --connection casa --schedule 'mon..fri 02:00' --storage pbs --vmid 100 --notes-template '{{guestname}}' --comment noturno --disabled --yes --json   # created off, in JSON
```

### `{{bin}} proxmox backup job update`

Changes a backup job, or turns it on and off. Only what changed is sent, and the plan shows the present value and the new one.

#### Syntax

```bash
{{bin}} proxmox backup job update <id> [--connection <name>] [--schedule <event>] [--storage <storage>] [--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--enable | --disable] [--clear <options>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, O, L, S | ID of the job, as shown by `proxmox backup job list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--schedule` `<event>` | – | text | – | no | R, O, L, S | When it runs, in the calendar format of Proxmox and on the clock of the server: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Storage of the backups. It must take backups. |
| `--vmid` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Backs up only these machines from now on, in place of the present selection. |
| `--all` | – | flag | `false` | no | R, O, L, S | Backs up every machine from now on, also the ones created later. |
| `--exclude` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Exceptions to `--all`. It works alone when the job already takes every machine. |
| `--pool` `<pool>` | – | text | – | no | R, O, L, S | Backs up the machines of this Proxmox pool from now on. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Runs only on this node. The machines of the other nodes are left out. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | – | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | – | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--keep-last` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the `n` newest backups of each machine. |
| `--keep-hourly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent hours that have one. |
| `--keep-daily` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent days that have one. |
| `--keep-weekly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent weeks that have one. |
| `--keep-monthly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent months that have one. |
| `--keep-yearly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent years that have one. |
| `--keep-all` | – | flag | `false` | no | R, O, L, S | Keeps every backup. It does not go with the other `--keep-*` rules. |
| `--notes-template` `<text>` | – | text | – | no | R, O, L, S | Notes of each backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Text kept with the job. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the job on. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the job off. Its machines get no automatic backup from it. |
| `--clear` `<options>` | – | `retention`, `comment`, `notes-template`, `node`, separated by commas | – | no | R, O, L, S | Takes these options out of the job. When `retention` is taken out, the one of the storage applies again. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

#### Output

Text with `✓`, the ID and each changed field, with the previous value and the new one. `data` carries `plan`, `changed`, `id`, `job` (the job after the change, or `null` if it could not be read back) and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `id`, `job`, `changes`, `guests`, `compressNote`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. If the job already is as asked, the output says so with `•`, `changed` is `false` and nothing is sent.

#### Persistent effects

Changes the job in Proxmox and writes the run log in `~/.setupvibe/logs/`. The backups already made stay, but a smaller retention deletes the ones beyond it at the next run, except the protected ones. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, the root path of the permissions, and `Datastore.Allocate` on the storage of the job, both the present one and the new one. To read the job, the machines, the nodes and the storage, it needs `Sys.Audit`, `VM.Audit` and `Datastore.Audit`. With `--pool`, it also needs `Pool.Audit` and `VM.Backup` on the pool. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No option to change, `--enable` with `--disable`, an unknown name in `--clear`, or `--clear` with the option that sets the same field: `USAGE` (2). The refusals of `proxmox backup job create` for machines, mode, compression, retention and storage also apply: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown job, machine, storage or node: `NOT_FOUND` (6).

A schedule Proxmox does not take: `NETWORK_OR_API` (5), with its message. The job stays as it was.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A `--keep-*` option changes only that rule and leaves the others. To take one rule out, pass `0`; to take all of them out, use `--clear retention`. Another way of choosing the machines replaces the present one. The ID does not change.

#### Examples

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule daily --dry-run   # present schedule and new schedule
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --disable --yes   # turns it off without deleting
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes   # turns it on again
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --keep-weekly 0 --yes   # changes one rule and takes another out
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --connection casa --all --exclude 200 --clear comment,node --yes --json   # changes the selection and clears two fields
```

### `{{bin}} proxmox backup job run`

Makes the backups of a job now, with its machines and options. Each node does its part, one after the other. The schedule of the job stays the same.

#### Syntax

```bash
{{bin}} proxmox backup job run <id> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, O, L, S | ID of the job, as shown by `proxmox backup job list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Runs only on this node. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `14400` | no | R, O, L, S | Seconds to wait for the Proxmox task on each node. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with the machines of each node, without sending anything. |

#### Output

Text with the result of each node. `data` carries `plan`, `changed`, `failed` (how many nodes failed), `runs` and `log`. Each item of `runs` has `node`, `vmids`, `upid`, `ok`, `message` and `errorKind`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `id`, `job`, `storage`, `mode`, `compress`, `retention`, `notesTemplate`, `options`, `runs`, `disabled`, `offlineNodes`, `prunes` and `warning`) and `steps`. In the plan, each item of `runs` has the node, the machines and the request.

#### Persistent effects

Makes a backup of each machine on the storage of the job and writes the run log in `~/.setupvibe/logs/`. If the job has a retention, Proxmox deletes the backups beyond it, except the protected ones. In `stop` mode, each machine is shut down during the copy. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Backup` on each machine and `Datastore.AllocateSpace` on the storage, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. A job with its own retention also needs `Datastore.Allocate` on the storage. A job by pool needs `Pool.Audit` on the pool. One with a bandwidth limit, disk priority or performance setting, defined in Proxmox, needs `Sys.Modify` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

ID in an impossible format, an invalid value, no machine of the job on `--node` or a storage that does not take backups: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown job, node or storage, or a job with no machine that still exists: `NOT_FOUND` (6). Every node offline or a storage inactive on one of them: `NETWORK_OR_API` (5), before starting.

A node that fails does not stop the next ones. The command ends with the code of the first failure, `NETWORK_OR_API` (5) or `PERMISSION` (7), and `data.runs` tells what happened on each node. After `--timeout`, the backup of that node goes on in Proxmox: follow the task by its UPID before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Running a job that is off does not turn it on. The machines of an offline node and the ones that no longer exist are left out, and the plan says so. To back up a single machine, use `proxmox backup create`.

#### Examples

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --dry-run   # plan, with the machines of each node
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --yes   # runs on every node
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve1 --yes   # runs only on node pve1
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --timeout 28800 --connection casa --yes   # waits up to eight hours per node
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --yes --json | jq '.data.runs'   # result of each node, as JSON
```

### `{{bin}} proxmox backup job remove`

Deletes a backup job. The backups already made are kept. To only pause it, turn it off with `proxmox backup job update <id> --disable`.

#### Syntax

```bash
{{bin}} proxmox backup job remove <id> --confirm <id> [--connection <name>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, O, L, S | ID of the job, as shown by `proxmox backup job list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm` `<id>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The ID of the job again. `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

#### Output

Text with `✓`, the ID and the notice that the backups already made are kept. `data` carries `plan`, `changed`, `removed: true`, `id`, `confirmed` and `log`. `confirmed` says whether the list was read again without the job. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `id`, `job`, `warning`, `method`, `path` and `params`) and `steps`. The text of the plan shows the schedule and the machines left without this automatic backup.

#### Persistent effects

Deletes the job in Proxmox and writes the run log in `~/.setupvibe/logs/`. The machines and the backups already made do not change. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, the root path of the permissions, and `Sys.Audit` and `VM.Audit` to read the job and the machines. For a job by pool, it also needs `Pool.Audit` on the pool. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--confirm` carrying the same ID: `USAGE` (2), with `--yes` and in an interactive terminal as well. An ID in an impossible form: `USAGE` (2). Ctrl+C: `INTERRUPTED` (130). Unknown job: `NOT_FOUND` (6). A job that stays in the list after the request: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Deletes one job at a time, and it cannot be undone. Without the job, its retention stops running too, and the old backups take up space until someone deletes them.

#### Examples

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run   # machines left without an automatic backup
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f   # deletes with the ID repeated
```

```bash
{{bin}} proxmox backup job remove backup-9f8e7d6c-5b4a --connection casa --confirm backup-9f8e7d6c-5b4a   # chooses the connection
```

```bash
{{bin}} proxmox backup job remove backup-9f8e7d6c-5b4a --dry-run --json   # plan in JSON
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f --json   # deletes and returns JSON
```

### `{{bin}} proxmox backup uncovered`

Lists the VMs and containers that are in no backup job. Use it to find the forgotten machine before you need its backup.

#### Syntax

```bash
{{bin}} proxmox backup uncovered [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table with `VMID`, `NAME` and `TYPE`, or the notice that every machine is in a job. `data` carries `connection` and `guests`, each with `vmid`, `name` and `type` (`vm` or `lxc`).

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `Sys.Audit` on `/`, the root path of the permissions, and `VM.Audit` on the machines. Without `VM.Audit` on a machine, Proxmox leaves it out of the list and returns no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox also counts the jobs that are off: a machine that is only in one of them does not show here, even though it gets no backup. Check the state in `proxmox backup job list`. The list does not consider backups made by hand or tell whether the last backup worked.

#### Examples

```bash
{{bin}} proxmox backup uncovered   # machines outside every job
```

```bash
{{bin}} proxmox backup uncovered --connection casa   # chooses the server
```

```bash
{{bin}} proxmox backup uncovered --json   # JSON envelope
```

```bash
{{bin}} proxmox backup uncovered --json | jq -r '.data.guests | length'   # how many there are
```

```bash
{{bin}} proxmox backup uncovered --json | jq -r '[.data.guests[].vmid] | join(",")'   # numbers in the form --vmid takes
```

### `{{bin}} proxmox image`

Groups the ISOs, the container templates and the disk images of Proxmox. It has seven subcommands: `list`, `targets`, `catalog`, `download`, `upload`, `template` and `remove`. A disk image is a ready-made disk, with the system already installed. A cloud image is a disk image with cloud-init, made to become a template.

#### Syntax

```bash
{{bin}} proxmox image <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the group help with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of `pvesh` are in each subcommand.

#### Refusals and exit codes

Without a subcommand, prints the group help and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The disk images stay on storages with the `import` content and can be `qcow2`, `raw` or `vmdk`. OVA and OVF are left out.

#### Examples

```bash
{{bin}} proxmox image --help   # group help
```

```bash
{{bin}} proxmox image list   # ISOs, templates and disk images
```

```bash
{{bin}} proxmox image list --kind iso   # only the ISOs
```

```bash
{{bin}} proxmox image catalog   # templates you can download
```

```bash
{{bin}} proxmox image list --json   # list in JSON
```

### `{{bin}} proxmox image list`

Lists the ISOs, the container templates and the disk images of the storage. The volume shown is the value of `--iso` in `proxmox vm create`, of `--template` in `proxmox ct create` and, on a disk image, the argument of `proxmox image template`.

#### Syntax

```bash
{{bin}} proxmox image list [--connection <name>] [--kind <kind>] [--storage <storage>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--kind` `<kind>` | – | `iso`, `template`, `disk` | all | no | R, O, L, S | Shows only the ISOs, only the templates or only the disk images. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Only the images of this storage. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the images this node reaches. |

#### Output

Table with `VOLUME`, `KIND`, `STORAGE`, `NODE` and `SIZE`. `data` carries `connection` and `images`, each with `volume`, `name`, `kind`, `storage`, `node`, `sizeBytes` and `format`, which comes as `null` outside the disk images. On a disk image, `KIND` also has the format, such as `disk (qcow2)`. Without images, the text points to `proxmox image download` and `proxmox image upload`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Invalid `--kind` or a storage that does not take that kind of image: `USAGE` (2). Unknown node or storage: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A shared storage is read from one node only. Without a filter, offline nodes and inactive storage are left out. An image only shows when the storage takes its content, `iso`, `vztmpl` or `import`.

#### Examples

```bash
{{bin}} proxmox image list   # every image of every node
```

```bash
{{bin}} proxmox image list --kind iso --node pve1   # ISOs the node reaches
```

```bash
{{bin}} proxmox image list --kind template --storage local   # templates of one storage
```

```bash
{{bin}} proxmox image list --kind disk   # disk images, ready to become a template
```

```bash
{{bin}} proxmox image list -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox image list --kind iso --json | jq -r '.data.images[].volume'   # only the volumes, ready for `--iso`
```

### `{{bin}} proxmox image targets`

Lists the storages that receive files, with what each one takes and the free space. Use it before `proxmox image download`, `proxmox image upload` and `proxmox snippet write`.

#### Syntax

```bash
{{bin}} proxmox image targets [--connection <name>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the storages of this node. |

#### Output

Table with `NODE`, `STORAGE`, `TYPE`, `TAKES`, `FREE` and `UPLOAD`. `TAKES` has the contents `iso`, `vztmpl` (container template), `import` (disk image) and `snippets` (cloud-init file). `UPLOAD` says `yes` when the storage is a folder and receives a file of this computer. `data` carries `connection`, `targets` (`node`, `storage`, `type`, `contents`, `folderBased`, `active`, `availableBytes` and `totalBytes`), `offlineNodes` and `nodesNotRead`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown node: `NOT_FOUND` (6). Offline node in `--node`: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A storage that only keeps disks, such as `local-lvm`, does not show. The offline nodes are in `offlineNodes`, and the ones that did not answer, in `nodesNotRead`. To turn a content on in a storage, use `proxmox storage set --content`, with the whole list.

#### Examples

```bash
{{bin}} proxmox image targets   # every node
```

```bash
{{bin}} proxmox image targets --node pve1   # only `pve1`
```

```bash
{{bin}} proxmox image targets -c casa --node pve1   # chooses the connection
```

```bash
{{bin}} proxmox image targets --json   # JSON envelope
```

```bash
{{bin}} proxmox image targets --json | jq -r '.data.targets[] | select(.contents | index("import")) | .storage'   # the ones that take disk images
```

### `{{bin}} proxmox image catalog`

Lists the container templates of the Proxmox catalog, with version, section, system and the volume of the ones the node already has. The name shown is the value of `--template` in `proxmox image download`.

#### Syntax

```bash
{{bin}} proxmox image catalog [--connection <name>] [--node <node>] [--section <section>] [--search <text>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | first online node | no | R, O, L, S | Node the catalog is read from. |
| `--section` `<section>` | – | text | – | no | R, O, L, S | Only this section, such as `system` or `turnkeylinux`. |
| `--search` `<text>` | – | text | – | no | R, O, L, S | Only the templates with this text in the name or the headline. |

#### Output

Table with `TEMPLATE`, `SECTION`, `VERSION`, `SYSTEM`, `VOLUME` and `HEADLINE`. `data` carries `connection`, `node`, `total` (the size of the catalog before the filters) and `templates`, each with `template`, `package`, `version`, `section`, `os`, `headline` and `volume`. `volume` is `null` when the node does not have the template yet. With an empty catalog, `total` is `0` and the text says to run `pveam update` on the node.

#### Persistent effects

None. The command only reads the server.

#### Permissions

Proxmox shows the catalog to any user. To read the nodes and know which templates were already downloaded, the token needs `Sys.Audit` and `Datastore.Audit`. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6), with the existing nodes. Offline node, or no node online: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The catalog is a copy kept on each node. SetupVibe does not update it: run `pveam update` on the node, as root. The catalog only has container templates. An ISO is downloaded by address.

#### Examples

```bash
{{bin}} proxmox image catalog   # templates Proxmox offers
```

```bash
{{bin}} proxmox image catalog --section system   # only the basic systems
```

```bash
{{bin}} proxmox image catalog --node pve1 --search debian   # searches the name or the headline
```

```bash
{{bin}} proxmox image catalog -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox image catalog --json | jq -r '.data.templates[] | select(.volume == null) | .template'   # the ones the node does not have yet
```

### `{{bin}} proxmox image download`

Has a node download an ISO, a container template or a disk image, by address, or a template from the catalog. The file goes straight from the internet to the storage of the node, without passing through this computer.

#### Syntax

```bash
{{bin}} proxmox image download --node <node> --storage <storage> [--connection <name>] [--url <url>] [--template <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that downloads the file. It must exist and be online. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must take its kind: ISO (`iso`), template (`vztmpl`) or disk image (`import`). |
| `--url` `<url>` | – | `http://` or `https://` | – | no | R, O, L, S | Address of the file, without a user or a password. |
| `--template` `<name>` | – | text | – | no | R, O, L, S | Template of the catalog, instead of `--url`. See the names with `proxmox image catalog`. |
| `--filename` `<name>` | – | text | end of the address | no | R, O, L, S | Name of the file on the storage, with letters, digits, dots, hyphens and underscores, up to 255. Only with `--url`. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | from the extension | no | R, O, L, S | Kind of image. It has to match the extension. An `.img` is an ISO, unless you pass `disk`. Only with `--url`. |
| `--checksum` `<value>` | – | text | – | no | R, O, L, S | Checksum the file must have. Goes with `--checksum-algorithm`, only with `--url`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | no | R, O, L, S | Algorithm of the value in `--checksum`. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓`, the volume and the node, the UPID and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `volume` and `log`. The volume is the value of `--iso` in `proxmox vm create` or of `--template` in `proxmox ct create`, and the one of a disk image goes to `proxmox image template`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `storage`, `kind`, `filename`, `volume`, `url`, `template`, `checksum`, `checksumAlgorithm`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the file on the Proxmox storage and writes the run log in `~/.setupvibe/logs/`. The address stays in the log of the task, in Proxmox. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.AllocateTemplate` on the storage, plus `Datastore.Audit` and `Sys.Audit` to read. With `--url`, it also needs `Sys.AccessNetwork` on the node, or `Sys.Audit` and `Sys.Modify` on `/`. Of the built-in roles, `PVEDatastoreAdmin` has the storage ones, and only `Administrator` has `Sys.AccessNetwork`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--node`, `--storage`, `--url` or `--template`, `--url` together with `--template`, an address that is invalid or has a user or password, a name or extension Proxmox does not take, a `--kind` that does not match the extension, a checksum without an algorithm or an algorithm without a checksum: `USAGE` (2). A storage that does not take that kind or a file that already exists on the node: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

Unknown node or storage or a template that is not in the catalog: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5). An address that does not answer, a different checksum or another failure of the task: `NETWORK_OR_API` (5), with the message and the UPID. `--timeout` exceeded: `NETWORK_OR_API` (5), with the UPID, and the download goes on in Proxmox.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The node is the one that reaches the internet. The accepted extensions are `.iso` and `.img` for ISOs, `.tar.gz`, `.tar.xz` and `.tar.zst` for templates and `.qcow2`, `.raw` and `.vmdk` for disk images. To download an `.img` that is a disk, pass `--kind disk` and, in `--filename`, a name with the extension of the real format, such as `.qcow2`. The command does not replace a file that already exists: delete it with `proxmox image remove` and download it again. To upload a file from this computer, use `proxmox image upload`.

#### Examples

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run   # plan, with the volume the ISO will have
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --yes   # downloads the ISO
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --yes   # downloads a template of the catalog
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes   # downloads a cloud image
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --filename debian-13.iso --kind iso --yes   # keeps it under another name
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --timeout 3600 --yes --json   # waits up to one hour and returns JSON
```

### `{{bin}} proxmox image upload`

Sends a file of this computer to the storage of a node: an ISO, a container template or a disk image. The file is read in pieces, never loaded whole into memory.

#### Syntax

```bash
{{bin}} proxmox image upload <file> --node <node> --storage <storage> [--connection <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--overwrite] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, O, L, S | File of this computer. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node of the storage. It must exist and be online. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must be a folder and take its kind: `iso`, `vztmpl` or `import`. |
| `--filename` `<name>` | – | text | name of the file | no | R, O, L, S | Name on the storage, with letters, digits, dots, hyphens and underscores. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | from the extension | no | R, O, L, S | Kind of image. It has to match the extension. An `.img` is an ISO, unless you pass `disk`. |
| `--checksum` `<value>` | – | text | – | no | R, O, L, S | Checksum the file must have. Goes with `--checksum-algorithm`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | no | R, O, L, S | Algorithm of the value in `--checksum`. |
| `--overwrite` | – | flag | `false` | no | R, O, L, S | Replaces a file that has the same name. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds for the upload and then for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓`, as in `Uploaded local:iso/debian-13.iso to node pve1.`. The progress goes to stderr every 10%, with the bytes sent and the total. It does not show with `--json` nor on a local connection. `data` carries `plan`, `changed`, `volume` and `log`, plus `upid` and `exitStatus` when the upload went through the API. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `storage`, `kind`, `file`, `filename`, `volume`, `sizeBytes`, `availableBytes`, `exists`, `overwrite`, `checksum`, `checksumAlgorithm`, `folder`, `warning` and `runs`) and `steps`.

#### Persistent effects

Creates the file on the storage, or replaces the present one with `--overwrite`, and writes the run log in `~/.setupvibe/logs/`. Through the API, Proxmox first keeps the file in `/var/tmp` of the node that answers and then moves it. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.AllocateTemplate` on the storage, plus `Datastore.Audit` and `Sys.Audit` to read. The `PVEDatastoreAdmin` role has the storage ones. On a local connection, the file is copied on the node itself, with the `0644` mode. A non-root user needs a passwordless `sudo` rule for `pvesh`, `mkdir`, `install`, `mv` and `rm` and, to send through the web or the API, also for `dd`.

#### Refusals and exit codes

A file that does not exist, is empty or is not a file, a name or extension Proxmox does not take, a `--kind` that does not match the extension, a checksum without an algorithm or an algorithm without a checksum: `USAGE` (2). A storage that does not take that kind or is not a folder, not enough space and a file that already exists without `--overwrite`: `USAGE` (2). On a local connection, another node of the cluster: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

Unknown node or storage: `NOT_FOUND` (6). Offline node, inactive storage, a different checksum, a task with an error or `--timeout` exceeded: `NETWORK_OR_API` (5). On a local connection, the checksum is checked before the copy, and a difference exits with `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The kind comes from the extension: `.iso` and `.img` are ISOs, `.tar.gz`, `.tar.xz` and `.tar.zst` are templates, and `.qcow2`, `.raw` and `.vmdk` are disk images. With `--kind disk`, an `.img` is kept with the extension of its real format, which SetupVibe reads at the start of the file. Proxmox replaces a file with the same name without a warning: that is why the plan checks whether it exists and whether the file fits. OVA and OVF are not accepted. Ctrl+C during the upload cancels it, and nothing stays on the storage.

#### Examples

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run   # plan, with the free space and the volume
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --yes   # sends the ISO
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes   # sends a cloud image
```

```bash
{{bin}} proxmox image upload ~/Downloads/noble-server-cloudimg-amd64.img --kind disk --node pve1 --storage local --yes   # an `.img` that is a disk
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --checksum "$(sha256sum ~/Downloads/debian-13.iso | cut -d' ' -f1)" --checksum-algorithm sha256 --yes   # checks the checksum on arrival
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --overwrite --timeout 7200 --yes --json   # replaces the file and returns JSON
```

### `{{bin}} proxmox image template`

Creates a VM template from a disk image. The template comes with the disk of the image, a cloud-init drive and a serial console, ready for `proxmox guest clone`.

#### Syntax

```bash
{{bin}} proxmox image template <volume> --name <name> --storage <storage> [--connection <name>] [--vmid <vmid>] [--node <node>] [--memory <MiB>] [--cores <number>] [--bridge <bridge>] [--disk-size <GiB>] [--no-agent] [--no-template] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Disk image, such as `local:import/debian-13-genericcloud-amd64.qcow2`. See it with `proxmox image list --kind disk`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the template. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk and of the cloud-init drive. It must take VM disks (`images`). |
| `--vmid` `<vmid>` | – | integer | next free one | no | R, O, L, S | ID of the template, 100 or higher. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the image. Needed when more than one node has the same volume. |
| `--memory` `<MiB>` | – | integer | `2048` | no | R, O, L, S | Memory in MiB. |
| `--cores` `<number>` | – | integer | `2` | no | R, O, L, S | CPU cores. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the network card. |
| `--disk-size` `<GiB>` | – | integer | size of the image | no | R, O, L, S | Size of the disk in whole GiB. It only grows. |
| `--no-agent` | – | flag | `false` | no | R, O, L, S | Leaves the QEMU guest agent off. |
| `--no-template` | – | flag | `false` | no | R, O, L, S | Leaves it as an ordinary VM, without converting it into a template. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for each Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓`, the ID and the name. `data` carries `plan`, `changed`, `vmid`, `template`, `steps` (`id`, `description` and `state`, which is `done`, `failed` or `not-run`), `failure` and `log`, plus `upid` and `exitStatus`. `failure` comes as `null` when everything ends. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `vmid`, `name`, `volume`, `storage`, `memoryMiB`, `cores`, `bridge`, `imageDiskBytes`, `diskGiB`, `agent`, `template`, `steps`, `warning` and `runs`) and `steps`.

#### Persistent effects

Runs up to three steps in Proxmox. `create` makes the VM with the imported disk in `scsi0`, the cloud-init drive in `ide2`, the serial console and a `virtio` card. `resize` grows the disk, only with `--disk-size`. `template` converts the VM into a template, except with `--no-template`. It writes the run log in `~/.setupvibe/logs/`. The disk image stays where it is. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `VM.Allocate` and `VM.Config.*` on the VM, `Datastore.AllocateSpace` on the storage of the image and on the one of the disk, and `SDN.Use` on the bridge, from Proxmox VE 8 on. To read, it uses `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A volume that is not a disk image, an ID in use, an invalid name, a `--disk-size` under the image, a storage that does not take VM disks or an image that exists on more than one node without `--node`: `USAGE` (2). Unknown image, node, storage or bridge: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

If a step fails after the creation, the VM stays in Proxmox and the command exits with `NETWORK_OR_API` (5). The message has what to run to finish and, as the other option, the `proxmox guest remove` that deletes the VM. `failure` has the same data in `step`, `message`, `finish`, `finishNode` and `remove`. If the time runs out in the creation, check whether the VM exists before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A template does not start nor go back to being a VM: use `proxmox guest clone` to create machines. The image needs cloud-init installed to receive the user, the keys and the network. The QEMU guest agent is turned on in the configuration, but it only answers when it is installed in the system.

#### Examples

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --dry-run   # plan, with the steps and the next free ID
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes   # template `9000` with a 20 GiB disk
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --memory 4096 --cores 4 --bridge vmbr1 --yes   # memory, cores and bridge
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name web --storage local-lvm --no-template --no-agent --yes   # ordinary VM, without the agent
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --node pve2 --timeout 1800 --yes --json   # chooses the node, waits longer and returns JSON
```

#### From the download to the first machine

This example goes from a Debian cloud image to a machine ready to enter over SSH. The node is `pve1`, the template gets the ID `9000` and the machine, `110`.

**Step 1.** See whether `local` takes `import` and `snippets`. If one is missing, turn the content on with the whole list, because it replaces the present one:

```bash
{{bin}} proxmox image targets --node pve1
{{bin}} proxmox storage set local --content iso,vztmpl,backup,import,snippets --dry-run
{{bin}} proxmox storage set local --content iso,vztmpl,backup,import,snippets --yes
```

**Step 2.** Have the node download the image. If it is already on your computer, send the file with `image upload`, the second line:

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes
{{bin}} proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes
```

**Step 3.** Create the template, with a 20 GiB disk:

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --dry-run
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes
```

**Step 4.** Write `base-user.yaml`. It creates the `deploy` user, with your public key, and installs the QEMU guest agent:

```yaml
#cloud-config
users:
  - name: deploy
    groups: sudo
    shell: /bin/bash
    sudo: "ALL=(ALL) NOPASSWD:ALL"
    ssh_authorized_keys:
      - <content of your id_ed25519.pub>
package_update: true
packages:
  - qemu-guest-agent
runcmd:
  - systemctl enable --now qemu-guest-agent
```

**Step 5.** Save the file on the node. This step needs a local connection, so run SetupVibe on `pve1`:

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes
```

With a connection by token, copy the file over SSH to the folder of the storage and go on from your computer:

```bash
scp base-user.yaml root@pve1:/var/lib/vz/snippets/base-user.yaml
```

**Step 6.** Clone the template, point the cloud-init to the file and start the machine:

```bash
{{bin}} proxmox guest clone 9000 --newid 110 --name web --yes
{{bin}} proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
{{bin}} proxmox guest cloudinit 110
{{bin}} proxmox guest start 110 --yes
```

The address comes from the `--ip` option, because only the `user` part was replaced. After the first start, enter with `ssh deploy@192.168.1.20`. For the next machine, repeat only step 6, with another ID and another address.

### `{{bin}} proxmox image remove`

Deletes an ISO, a container template or a disk image from the storage. It cannot be undone, and the plan shows the VMs that have the ISO in the CD drive and the templates made from the image.

#### Syntax

```bash
{{bin}} proxmox image remove <volume> [--connection <name>] [--node <node>] [--confirm <volume>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the image, such as `local:iso/debian-13.iso`. See it with `proxmox image list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the image. Needed when more than one node has the same volume. |
| `--confirm` `<volume>` | – | text | – | no | R, O, L, S | The volume again, to confirm. Required to delete, and `--yes` does not replace it. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓`, the volume and the node, with the UPID when Proxmox creates a task. `data` carries `plan`, `changed`, `removed`, `volume` and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `volume`, `kind`, `storage`, `sizeBytes`, `usedBy`, `templates`, `unchecked`, `warning`, `method`, `path` and `params`) and `steps`. `usedBy` has the VMs with the ISO in the CD drive, `templates`, the ones `proxmox image template` made from this image, and `unchecked`, the ones that could not be read.

#### Persistent effects

Deletes the file from the storage and writes the run log in `~/.setupvibe/logs/`. The machines created from the image stay as they are. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.Allocate` on the storage, which is in the `PVEDatastoreAdmin` role. `Datastore.AllocateTemplate` is enough to download, but not to delete. To make the plan, it needs `Datastore.Audit`, `Sys.Audit` and `VM.Audit`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A volume that is not an ISO, a template or a disk image, an image that exists on more than one node without `--node`, or `--confirm` missing or different from the volume: `USAGE` (2). Unknown image: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5). Ctrl+C: `INTERRUPTED` (130).

Task that ends with an error or takes more than 120 seconds: `NETWORK_OR_API` (5), with the message and the UPID. Check with `proxmox image list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An ISO in use is shown in the plan, but not refused: the VM keeps a CD that no longer exists and may not start until you take it out with `proxmox guest media --eject`. The templates made from a disk image have their own disk and do not depend on the file. To delete a backup, use `proxmox backup remove`.

#### Examples

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run   # plan, with the VMs that use the ISO
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso   # deletes the ISO
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --node pve2 --confirm local:iso/debian-13.iso   # chooses the node when the volume repeats
```

```bash
{{bin}} proxmox image remove local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --confirm local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst   # deletes a template
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso -c casa --confirm local:iso/debian-13.iso --json   # chooses the connection and returns JSON
```

### `{{bin}} proxmox snippet`

Takes care of your own cloud-init files, which Proxmox calls snippets. It has four subcommands: `list`, `show`, `write` and `remove`.

#### Syntax

```bash
{{bin}} proxmox snippet <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the group help with the list of subcommands.

#### Persistent effects

None. Each subcommand describes what it writes.

#### Permissions

None to see the help. The permissions of the token and of the local connection are in each subcommand.

#### Refusals and exit codes

Without a subcommand, prints the group help and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A file can have passwords and keys. The Proxmox API neither reads nor writes its content: `show` and `write` only work on a local connection, on the node itself, and `list` and `remove` also work with a token. For a VM to use a file, pass the volume to `proxmox guest cloudinit set`.

#### Examples

```bash
{{bin}} proxmox snippet --help   # group help
```

```bash
{{bin}} proxmox snippet list   # files and who uses each one
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml   # content, with the passwords hidden
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run   # plan of a save
```

```bash
{{bin}} proxmox snippet list --json   # list in JSON
```

### `{{bin}} proxmox snippet list`

Lists the cloud-init files of the storages and the VMs that use each one.

#### Syntax

```bash
{{bin}} proxmox snippet list [--connection <name>] [--storage <storage>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Only the files of this storage. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the files of this node. |

#### Output

Table with `VOLUME`, `STORAGE`, `NODE`, `SIZE` and `USED BY`, which shows each VM and the part, such as `VM 100 (web, user)`. `data` carries `connection`, `snippets` (`volume`, `name`, `storage`, `node`, `sizeBytes` and `usedBy`, with `vmid`, `name`, `node` and `parts`), `offlineNodes` and `unchecked`, the VMs that could not be read. When no storage takes `snippets`, the text shows the `proxmox storage set` that turns this content on.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Datastore.Allocate` on the storage to see the files, plus `Datastore.Audit`, `Sys.Audit` and, to know who uses them, `VM.Audit`. Without `Datastore.Allocate`, Proxmox returns an empty list, with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A storage in `--storage` that does not take `snippets`: `USAGE` (2). Unknown node or storage: `NOT_FOUND` (6). Offline node or inactive storage: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The list only has the files, without their content. A shared storage is read from one node only.

#### Examples

```bash
{{bin}} proxmox snippet list   # every file
```

```bash
{{bin}} proxmox snippet list --storage local   # the ones of a storage
```

```bash
{{bin}} proxmox snippet list --node pve1 -c casa   # the ones of a node of the `casa` connection
```

```bash
{{bin}} proxmox snippet list --json   # JSON envelope
```

```bash
{{bin}} proxmox snippet list --json | jq -r '.data.snippets[] | select(.usedBy == []) | .volume'   # the ones no VM uses
```

### `{{bin}} proxmox snippet show`

Shows the content of a cloud-init file, with the passwords and the private keys hidden. It only works on a local connection, on the node itself.

#### Syntax

```bash
{{bin}} proxmox snippet show <volume> [--connection <name>] [--node <node>] [--reveal]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the file, such as `local:snippets/base-user.yaml`. See it with `proxmox snippet list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | node of the connection | no | R, O, L, S | Node of the file. Only the one of the local connection works. |
| `--reveal` | – | flag | `false` | no | R, O, L, S | Shows the passwords too. Only in a terminal, and it does not go with `--json`. |

#### Output

Text of the file. A password shows as `(oculta)`, and a private key, as `(chave privada oculta)`, Portuguese for hidden private key. `data.snippet` carries `volume`, `name`, `storage`, `node`, `sizeBytes`, `path`, `content` and `masked`, which tells whether something was hidden.

#### Persistent effects

None. The command only reads the file.

#### Permissions

The connection must be local. A non-root user needs a passwordless `sudo` rule for `pvesh` and `cat`. A token does not read the content, with any privilege.

#### Refusals and exit codes

Connection by token: `USAGE` (2), with the path of the file on the node. `--reveal` outside a terminal or with `--json`, a volume that is not a snippet, another node of the cluster and a file over 1 MiB: `USAGE` (2). Unknown file: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The mask recognizes the password fields and the private keys. A loose secret, such as a token inside a `runcmd` command, does show. The web, the API, the TUI and MCP never reveal what was hidden, and MCP does not read the content.

#### Examples

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml   # content with the passwords hidden
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --reveal   # whole content, only in the terminal
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --connection pve1   # chooses the local connection
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --node pve1   # states the node
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --json | jq '.data.snippet.masked'   # tells whether something was hidden
```

### `{{bin}} proxmox snippet write`

Saves a file of this computer as a cloud-init file of the node. It only works on a local connection, on the node itself.

#### Syntax

```bash
{{bin}} proxmox snippet write <name> --storage <storage> --from <file> [--connection <name>] [--node <node>] [--overwrite] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the file on the storage, ending in `.yaml`, `.yml` or `.json`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must take `snippets`. |
| `--from` `<file>` | – | path | – | yes | R, O, L, S | File with the content, up to 1 MiB. |
| `--node` `<node>` | – | text | node of the connection | no | R, O, L, S | Node of the storage. Only the one of the local connection works. |
| `--overwrite` | – | flag | `false` | no | R, O, L, S | Replaces a file that has the same name. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓` and the volume. `data` carries `plan`, `changed`, `volume` and `log`. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `storage`, `name`, `volume`, `path`, `from`, `sizeBytes`, `exists`, `overwrite`, `usedBy`, `unchecked`, `warning` and `runs`) and `steps`. The content never goes into the answer nor into the log.

#### Persistent effects

Copies the file to the snippets folder of the storage, with the `0600` mode: only root reads it. It writes the run log in `~/.setupvibe/logs/`. The new content only reaches a VM that already uses the file after `proxmox guest cloudinit regenerate`. With `--dry-run`, nothing is written.

#### Permissions

The connection must be local. A non-root user needs a passwordless `sudo` rule for `pvesh`, `mkdir`, `install`, `mv` and `rm`. A token does not write the content, with any privilege.

#### Refusals and exit codes

Connection by token: `USAGE` (2), with the path where to save the file on the node. Without `--storage` or `--from`, a name with another extension, a file that does not exist, is empty or is over 1 MiB, content that still has the text of the mask, a storage that does not take `snippets`, another node of the cluster and a file that already exists without `--overwrite`: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown storage: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

SetupVibe does not check whether the content is a valid cloud-init. A user file starts with the `#cloud-config` line. Prefer public keys to passwords: whoever reads the file on the node sees everything in it.

#### Examples

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run   # plan, with the path on the node
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes   # saves the file
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --overwrite --yes   # replaces the present one
```

```bash
{{bin}} proxmox snippet write rede.yaml --storage local --from ~/cloud-init/rede.yaml --connection pve1 --node pve1 --yes   # chooses the connection and the node
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes --json   # answer in JSON, without the content
```

### `{{bin}} proxmox snippet remove`

Deletes a cloud-init file. It cannot be undone, and a file in use only goes away with `--force`.

#### Syntax

```bash
{{bin}} proxmox snippet remove <volume> [--connection <name>] [--node <node>] [--force] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | text | – | yes | R, O, L, S | Volume of the file, such as `local:snippets/base-user.yaml`. See it with `proxmox snippet list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the file. Needed when more than one node has the same volume. |
| `--force` | – | flag | `false` | no | R, O, L, S | Deletes it even when a VM uses the file. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

#### Output

Text with `✓` and the volume. `data` carries `plan`, `changed`, `volume` and `log`, plus `upid` and `exitStatus` when there was a task. With `--dry-run`, `data` carries `dryRun: true`, `plan` (`connection`, `node`, `volume`, `storage`, `sizeBytes`, `usedBy`, `unchecked`, `force`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Deletes the file from the storage and writes the run log in `~/.setupvibe/logs/`. The configuration of the VMs that use it does not change. With `--dry-run`, nothing is sent or written.

#### Permissions

It works with a token and on a local connection. The token needs `Datastore.Allocate` on the storage, which is in the `PVEDatastoreAdmin` role, plus `Datastore.Audit`, `Sys.Audit` and `VM.Audit` for the plan. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A volume that is not a snippet, a file in use without `--force` or a file that exists on more than one node without `--node`: `USAGE` (2). Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130). Unknown file: `NOT_FOUND` (6). Offline node, inactive storage, a task with an error or that takes more than 120 seconds: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without the file, the cloud-init image of the VMs that use it is not made, and they may not start. Take the file out of them first, with `proxmox guest cloudinit set` and the empty option, such as `--custom-user=`.

#### Examples

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --dry-run   # plan, with the VMs that use the file
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --yes   # deletes the file
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --node pve2 --yes   # chooses the node when the volume repeats
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --force --yes   # deletes it even in use
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml -c casa --yes --json   # chooses the connection and returns JSON
```

### `{{bin}} proxmox bridges`

Lists the network bridges of the nodes, with state, address and comment. The name is the value of `--bridge` when you create a machine.

#### Syntax

```bash
{{bin}} proxmox bridges [--connection <name>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the bridges of this node. |

#### Output

Table with `NAME`, `NODE`, `ACTIVE`, `ADDRESS` and `COMMENT`. `data` carries `connection`, `bridges` (`name`, `node`, `active`, `address` and `comment`) and `offlineNodes`. The text warns with `!` about the offline nodes that were not read.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Sys.Audit` to read the nodes. From Proxmox VE 8 on, it needs `SDN.Use` or `SDN.Audit` to see the bridges: without them, the list comes empty. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6), with the existing nodes. Offline node in `--node`: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It only reads. To create, change or remove a bridge, use `proxmox network`.

#### Examples

```bash
{{bin}} proxmox bridges   # bridges of every online node
```

```bash
{{bin}} proxmox bridges --node pve1   # one node only
```

```bash
{{bin}} proxmox bridges --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox bridges -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox bridges --json | jq -r '.data.bridges[] | select(.active) | .name'   # active bridges
```

### `{{bin}} proxmox network`

Gathers the reading and the change of the network interfaces of a node: `list`, `show`, `create`, `set`, `remove`, `apply` and `revert`.

#### Syntax

```bash
{{bin}} proxmox network <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

The types of interface:

| Type | What it is | What SetupVibe does |
| --- | --- | --- |
| `eth` | physical card of the node | reads it and changes comment, MTU and start |
| `bridge` | virtual switch the guests join, with or without a physical port | creates, changes and removes |
| `bond` | two or more physical cards used as one | creates, changes and removes |
| `vlan` | numbered network over another interface | creates, changes and removes |
| `other` | Open vSwitch, SDN and what else Proxmox shows | only reads |

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`create`, `set` and `remove` only save the change. It stays pending until `apply` or until the node restarts, and `revert` discards it. What is pending belongs to the whole node and includes what was changed in the Proxmox interface. The interface the node is reached through, the management one, is never removed.

#### Examples

```bash
{{bin}} proxmox network list   # interfaces and pending changes
```

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr1 --dry-run   # plan of an internal bridge
```

```bash
{{bin}} proxmox network apply --node pve1 --dry-run   # difference left to apply
```

```bash
{{bin}} proxmox network revert --node pve1 --dry-run   # difference that would be discarded
```

```bash
{{bin}} proxmox network --help   # help of the group
```

### `{{bin}} proxmox network list`

Lists the network interfaces of the nodes, with type, state, address, ports and start, and shows what is not applied yet.

#### Syntax

```bash
{{bin}} proxmox network list [--connection <name>] [--node <node>] [--type <type>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only this node. |
| `--type` `<type>` | – | `eth`, `bridge`, `bond`, `vlan`, `other` | – | no | R, O, L, S | Only this type. `other` holds what is only read, such as Open vSwitch and SDN. |

#### Output

Table with `NAME`, `NODE`, `TYPE`, `ACTIVE`, `ON BOOT`, `ADDRESS`, `GATEWAY`, `PORTS`, `NOTES` and `COMMENT`. `PORTS` carries the ports of a bridge, the members of a bond or the base and the number of a VLAN. `NOTES` marks `management` and `pending`. The table already carries the pending values. Below it, each node says whether there are pending changes, with the difference worked out by Proxmox, and warns with `!` when the management interface was not identified or when what is pending cannot be read.

`data` carries `connection`, `interfaces`, `nodes` (`node`, `pending`, with the difference or `null`, `pendingKnown` and `management`, with the names) and `offlineNodes`. Each interface has `node`, `name`, `type`, `rawType`, `active`, `autostart`, `method`, `method6`, `cidr`, `gateway`, `cidr6`, `gateway6`, `ports`, `vlanAware`, `members`, `bondMode`, `bondPrimary`, `vlanDevice`, `vlanId`, `mtu`, `comment`, `management`, `pending` and `editable`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Sys.Audit` to read the nodes. Proxmox gives the interfaces and the pending changes to any authenticated user, but, from Proxmox VE 8 on, it hides the bridges from those without `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork`, with no error. The `PVEAuditor` role covers the reading. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6), with the existing nodes. Offline node in `--node`: `NETWORK_OR_API` (5). Type outside the list: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

On a local connection, the pending changes of another node of the cluster cannot be read: `pendingKnown` comes `false`. On the node itself, the difference comes from comparing its files. An SDN network or an Open vSwitch bridge shows, but is only changed in Proxmox.

#### Examples

```bash
{{bin}} proxmox network list   # interfaces of every online node
```

```bash
{{bin}} proxmox network list --node pve1   # one node only
```

```bash
{{bin}} proxmox network list --node pve1 --type bridge   # only the bridges
```

```bash
{{bin}} proxmox network list -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox network list --json | jq -r '.data.nodes[] | select(.pending != null) | .node'   # nodes with a pending change
```

### `{{bin}} proxmox network show`

Shows a network interface of a node and what uses it: guests, bridge, bond and VLANs.

#### Syntax

```bash
{{bin}} proxmox network show <interface> [--connection <name>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | text | – | yes | R, O, L, S | Name of the interface, as in `proxmox network list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |

#### Output

Lines `Type`, `Active`, `On boot`, `Address`, `Gateway`, `MTU` and `Comment`, with `Ports` and `VLAN aware` on a bridge, `Members`, `Mode` and `Primary` on a bond and `VLAN` on a VLAN. `In`, `VLANs on it` and `Guests` say what uses it, and `Not read` carries the guests whose configuration could not be read. A `!` marks the management and the pending change. `data` carries `connection` and `interface`, with the fields of `network list` and `usedBy`: `guests` (`vmid`, `name`, `type` and `nic`), `guestsNotRead`, `parent` and `vlans`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Sys.Audit` to read the nodes. Proxmox gives the interfaces and the pending changes to any authenticated user, but, from Proxmox VE 8 on, it hides the bridges from those without `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork`, with no error. The `PVEAuditor` role covers the reading. To say which guests use the interface, it also needs `VM.Audit`. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The values are the saved ones, with what is pending. To see the difference, use `proxmox network list` or `proxmox network apply --dry-run`.

#### Examples

```bash
{{bin}} proxmox network show vmbr0 --node pve1   # main bridge
```

```bash
{{bin}} proxmox network show eno1 --node pve1   # physical card and the bridge it is in
```

```bash
{{bin}} proxmox network show vmbr1 --node pve2 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox network show vmbr1 --node pve1 --json   # JSON envelope
```

```bash
{{bin}} proxmox network show vmbr1 --node pve1 --json | jq -r '.data.interface.usedBy.guests[].vmid'   # guests on the bridge
```

### `{{bin}} proxmox network create`

Creates a bridge, a VLAN or a bond on a node. The interface is only in use after `proxmox network apply`.

#### Syntax

```bash
{{bin}} proxmox network create [--connection <name>] [--node <node>] --type <type> --name <name> [--ports <interfaces>] [--vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--no-autostart] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--type` `<type>` | – | `bridge`, `vlan`, `bond` | – | yes | R, O, L, S | Type of the interface. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name: `vmbr1` for a bridge, `bond1` for a bond, `vmbr0.30` or `vlan30` for a VLAN. |
| `--ports` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | Ports of a bridge. Without it, the bridge only connects the guests of the node. |
| `--vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge carries the VLANs of the guests. |
| `--members` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | Members of a bond, two or more. Required for a bond. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | `balance-rr` | no | R, O, L, S | Mode of the bond. |
| `--bond-primary` `<interface>` | – | text | – | no | R, O, L, S | Preferred member, only in the `active-backup` mode. |
| `--vlan-device` `<interface>` | – | text | – | no | R, O, L, S | Interface that carries a VLAN with its own name, such as `vlan30`. |
| `--vlan-id` `<number>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of a VLAN with its own name. |
| `--address` `<address>` | – | IPv4 with mask | – | no | R, O, L, S | IPv4 address of the node on this interface, such as `10.0.1.1/24`. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | IPv4 gateway. The node takes only one, and it needs an address. |
| `--address6` `<address>` | – | IPv6 with size | – | no | R, O, L, S | IPv6 address, such as `fd00::1/64`. |
| `--gateway6` `<address>` | – | IPv6 | – | no | R, O, L, S | IPv6 gateway. The node takes only one. |
| `--mtu` `<bytes>` | – | integer from 1280 to 65520 | – | no | R, O, L, S | Largest packet size. |
| `--no-autostart` | – | flag | `false` | no | R, O, L, S | The interface does not start with the node. Without it, it does. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what was saved and the command that applies it. `data` carries `plan`, `changed`, `pending` (the difference after saving), `applyCommand` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `node`, `type`, `name`, `values`, `touchesManagement`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `values` has `field` and `value`.

#### Persistent effects

Saves the change on the node as pending, without creating a task, and the run log in `~/.setupvibe/logs/`. The network in use does not change until `proxmox network apply` or until the node restarts. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/nodes/<node>` and `Sys.Audit` to read the nodes. Of the built-in roles, only `Administrator` has `Sys.Modify`: create your own role. From Proxmox VE 8 on, it also needs `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork` to see the bridges, which otherwise vanish from the reading with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--type` or `--name`, a name out of format or already used, an option of another type, a bond with fewer than two members, a member that is not a physical card, a port with an address or already in another bridge or bond, a primary outside `active-backup`, an address without mask, a gateway without address or a second gateway of the node: `USAGE` (2).

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox network list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The name has up to 15 characters. A VLAN such as `vmbr0.30` takes the base and the number from the name; one with its own name, such as `vlan30`, needs `--vlan-device` and `--vlan-id`, and a name in another format only works with `ifupdown2` on the node. If a port or a member is of the management, the plan warns, and `apply` asks for `--allow-management`. The `802.3ad` mode needs LACP on the switch, and `balance-rr` and `balance-xor`, grouped ports on it. `active-backup`, `balance-tlb` and `balance-alb` work with any switch.

#### Examples

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --dry-run   # plan of an internal bridge, without a port
```

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --ports eno2 --vlan-aware --yes   # bridge with a port that carries VLANs
```

```bash
{{bin}} proxmox network create --node pve1 --type vlan --name vmbr0.30 --yes   # VLAN 30 over vmbr0
```

```bash
{{bin}} proxmox network create --node pve1 --type vlan --name vlan40 --vlan-device vmbr0 --vlan-id 40 --yes   # VLAN with its own name
```

```bash
{{bin}} proxmox network create --node pve1 --type bond --name bond1 --members eno3,eno4 --bond-mode 802.3ad --yes --json   # bond with LACP, as JSON
```

### `{{bin}} proxmox network set`

Changes a network interface of a node. What you do not mention stays as it is, and the change is only in use after `proxmox network apply`.

#### Syntax

```bash
{{bin}} proxmox network set <interface> [--connection <name>] [--node <node>] [--ports <interfaces>] [--vlan-aware | --no-vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--autostart | --no-autostart] [--comment <text>] [--allow-management] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | text | – | yes | R, O, L, S | Name of the interface, as in `proxmox network list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--ports` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | All the ports of a bridge, in the place of the present ones. An empty value takes it out. |
| `--vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge carries the VLANs of the guests. |
| `--no-vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge no longer carries the VLANs of the guests. |
| `--members` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | All the members of a bond, two or more, in the place of the present ones. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | – | no | R, O, L, S | New mode of the bond. Leaving `active-backup` takes the primary out. |
| `--bond-primary` `<interface>` | – | text | – | no | R, O, L, S | Preferred member, only in the `active-backup` mode. An empty value takes it out. |
| `--vlan-device` `<interface>` | – | text | – | no | R, O, L, S | Interface that carries a VLAN with its own name, such as `vlan30`. |
| `--vlan-id` `<number>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of a VLAN with its own name. |
| `--address` `<address>` | – | IPv4 with mask | – | no | R, O, L, S | IPv4 address of the node on this interface, such as `10.0.1.1/24`. An empty value takes it out. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | IPv4 gateway. The node takes only one, and it needs an address. An empty value takes it out. |
| `--address6` `<address>` | – | IPv6 with size | – | no | R, O, L, S | IPv6 address, such as `fd00::1/64`. An empty value takes it out. |
| `--gateway6` `<address>` | – | IPv6 | – | no | R, O, L, S | IPv6 gateway. The node takes only one. An empty value takes it out. |
| `--mtu` `<bytes>` | – | integer from 1280 to 65520 | – | no | R, O, L, S | Largest packet size. An empty value takes it out. |
| `--autostart` | – | flag | `false` | no | R, O, L, S | The interface starts with the node. |
| `--no-autostart` | – | flag | `false` | no | R, O, L, S | The interface does not start with the node. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--allow-management` | – | flag | `false` | no | R, O, L, S | Accepts a change that touches the interface the node is reached through and may take it off the network. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what was saved and the command that applies it. `data` carries `plan`, `changed`, `pending`, `applyCommand` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan`, with `changes` (`field`, `current` and `next`), `touchesManagement`, `warning`, `method`, `path` and `params`, and `steps`. When nothing changes, `changed` is `false` and no request is sent.

#### Persistent effects

Saves the change on the node as pending, without creating a task, and the run log in `~/.setupvibe/logs/`. The network in use does not change until `proxmox network apply` or until the node restarts. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/nodes/<node>` and `Sys.Audit` to read the nodes. Of the built-in roles, only `Administrator` has `Sys.Modify`: create your own role. From Proxmox VE 8 on, it also needs `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork` to see the bridges, which otherwise vanish from the reading with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without any field to change, an option of another type, an option together with its opposite, an invalid value, a port already in use, a second gateway, an interface that is only read, a field a physical card does not take or an interface on DHCP without a new fixed address: `USAGE` (2). A change that touches the management, or any change when it was not identified, without `--allow-management`: `USAGE` (2); `--dry-run` shows the plan with the warning.

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox network list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A physical card only takes `--comment`, `--mtu`, `--autostart` and `--no-autostart`. Proxmox saves the whole interface, so SetupVibe sends again the addresses it already has. Any change through the API turns off DHCP and the automatic address: give a fixed one with `--address` or `--address6`, or change the network file of the node. Write the empty value as `--gateway=`.

#### Examples

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --dry-run   # present and new values
```

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --ports eno2,eno3 --yes   # changes the ports of the bridge
```

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address= --gateway= --yes   # takes the address and the gateway out
```

```bash
{{bin}} proxmox network set eno2 --node pve1 --comment backup --yes --json   # comment on a physical card
```

```bash
{{bin}} proxmox network set vmbr0 --node pve1 --mtu 9000 --allow-management --yes   # changes the management interface
```

### `{{bin}} proxmox network remove`

Removes a bridge, a VLAN or a bond of a node. The interface only leaves use after `proxmox network apply`.

#### Syntax

```bash
{{bin}} proxmox network remove <interface> [--connection <name>] [--node <node>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | text | – | yes | R, O, L, S | Name of the interface, as in `proxmox network list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what was saved and the command that applies it. `data` carries `plan`, `changed`, `pending`, `applyCommand` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan`, with `interface` (its values), `usedBy` (guests, bridge or bond and VLANs), `warning`, `method`, `path` and `params`, and `steps`.

#### Persistent effects

Saves the change on the node as pending, without creating a task, and the run log in `~/.setupvibe/logs/`. The network in use does not change until `proxmox network apply` or until the node restarts. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/nodes/<node>` and `Sys.Audit` to read the nodes. Of the built-in roles, only `Administrator` has `Sys.Modify`: create your own role. From Proxmox VE 8 on, it also needs `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork` to see the bridges, which otherwise vanish from the reading with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Physical, read-only or management interface: `USAGE` (2). No option allows removing the management, its ports and its members. A VLAN over the interface, or an interface that is a port or a member of another: Proxmox refuses, with `NETWORK_OR_API` (5).

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox network list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The guests on the bridge lose their network when the removal is applied, and the plan names them. Put the cards on another bridge first, with `proxmox guest nic set`. When the management was not identified, the plan only warns: check the name before applying.

#### Examples

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --dry-run   # what uses the bridge
```

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --yes   # saves the removal
```

```bash
{{bin}} proxmox network remove vmbr0.30 --node pve1 --yes   # takes a VLAN out
```

```bash
{{bin}} proxmox network remove bond1 --node pve2 --connection casa --yes   # bond of another connection
```

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --yes --json   # JSON envelope
```

### `{{bin}} proxmox network apply`

Puts the pending network changes of a node in use, reloading its network.

#### Syntax

```bash
{{bin}} proxmox network apply [--connection <name>] [--node <node>] [--allow-management] [--expect <digest>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--allow-management` | – | flag | `false` | no | R, O, L, S | Accepts a change that touches the interface the node is reached through and may take it off the network. |
| `--expect` `<digest>` | – | 64 hexadecimal digits | – | no | R, O, L, S | Digest of the plan that was read, the `pendingDigest` of `--dry-run --json`. The run only goes on if the pending changes are still the same. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

The plan shows the whole difference in `Changes` and its digest in `Digest`. `data` carries `plan`, `changed`, `upid`, `exitStatus`, `network` (the state of the node read again, or `null` if that read fails) and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `node`, `pending`, `pendingDigest`, `touchesManagement`, `warning`, `method`, `path` and `params`) and `steps`. With nothing pending, `changed` is `false` and no request is sent.

#### Persistent effects

Reloads the network of the node through a Proxmox task and writes the run log in `~/.setupvibe/logs/`. It applies everything that is pending on the node, also what was changed in the Proxmox interface. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/nodes/<node>` and `Sys.Audit` to read the nodes. Of the built-in roles, only `Administrator` has `Sys.Modify`: create your own role. From Proxmox VE 8 on, it also needs `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork` to see the bridges, which otherwise vanish from the reading with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A difference that touches the management, or a management not identified, without `--allow-management`: `USAGE` (2). `--expect` out of format or different from what is pending now: `USAGE` (2), without sending anything. Pending changes this connection cannot read: `USAGE` (2).

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

A node without `ifupdown2` or a task that fails: `NETWORK_OR_API` (5). Without the package, the changes stay saved and take effect at the next start of the node. A task that takes more than 120 seconds: `NETWORK_OR_API` (5); the change may have been applied, so check the tasks of the node before repeating.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

There is no automatic way back: if the node becomes unreachable, only its console brings the network back. On a local connection, the pending changes of another node of the cluster cannot be read, so `apply` refuses: use a connection through the API or run it on that node. `--expect` is optional here and required in the run through MCP. With `--dry-run`, a different digest does not refuse: the plan shows what is pending now.

#### Examples

```bash
{{bin}} proxmox network apply --node pve1 --dry-run   # difference and digest
```

```bash
{{bin}} proxmox network apply --node pve1   # shows the difference and asks
```

```bash
{{bin}} proxmox network apply --node pve1 --yes --json   # applies and returns the task
```

```bash
{{bin}} proxmox network apply --node pve1 --allow-management --yes   # accepts touching the management
```

```bash
{{bin}} proxmox network apply --node pve1 --expect 220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0 --yes   # only applies what was read
```

### `{{bin}} proxmox network revert`

Discards the pending network changes of a node. The network in use does not change.

#### Syntax

```bash
{{bin}} proxmox network revert [--connection <name>] [--node <node>] [--expect <digest>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--expect` `<digest>` | – | 64 hexadecimal digits | – | no | R, O, L, S | Digest of the plan that was read, the `pendingDigest` of `--dry-run --json`. The run only goes on if the pending changes are still the same. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

The plan shows the whole difference in `Changes` and its digest in `Digest`. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan`, with `pending` and `pendingDigest`, and `steps`. With nothing pending, `changed` is `false` and no request is sent.

#### Persistent effects

Deletes from the node everything that is pending, also what was changed in the Proxmox interface, without creating a task, and writes the run log in `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/nodes/<node>` and `Sys.Audit` to read the nodes. Of the built-in roles, only `Administrator` has `Sys.Modify`: create your own role. From Proxmox VE 8 on, it also needs `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork` to see the bridges, which otherwise vanish from the reading with no error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

`--expect` out of format or different from what is pending now, or pending changes this connection cannot read: `USAGE` (2), without sending anything.

Unknown node or interface: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Connection with several nodes and no `--node`: `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox network list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It discards everything at once: you cannot choose one interface. What was already applied does not come back this way; change it with `proxmox network set` and apply again. On a local connection, the pending changes of another node of the cluster cannot be read, so `revert` refuses.

#### Examples

```bash
{{bin}} proxmox network revert --node pve1 --dry-run   # what would be discarded
```

```bash
{{bin}} proxmox network revert --node pve1   # shows the difference and asks
```

```bash
{{bin}} proxmox network revert --node pve1 --yes   # discards without asking
```

```bash
{{bin}} proxmox network revert --node pve2 --connection casa --yes --json   # JSON envelope
```

```bash
{{bin}} proxmox network revert --node pve1 --expect 220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0 --yes   # only discards what was read
```

### `{{bin}} proxmox storage`

Shows the storage of each node with type, accepted content, use and state.

#### Syntax

```bash
{{bin}} proxmox storage [--connection <name>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the storage of this node. |

#### Output

Table with `NAME`, `NODE`, `TYPE`, `CONTENT`, `USAGE`, `ACTIVE` and `SHARED`. `data` carries `connection` and `storage`, each with `name`, `node`, `type`, `content`, `usedBytes`, `totalBytes`, `active` and `shared`.

#### Persistent effects

None. The command only reads the server.

#### Permissions

On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit` to read. SetupVibe does not use `sudo` in this case. On a local connection, `pvesh` runs as root: a user other than root needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A shared storage shows once for each node that mounts it. The command does not list the volumes kept in it. To see the definitions, with the fields of each type, use `proxmox storage list`; to create, change and remove, `proxmox storage create`, `set` and `remove`.

#### Examples

```bash
{{bin}} proxmox storage   # storage of every node
```

```bash
{{bin}} proxmox storage --node pve1   # only one node
```

```bash
{{bin}} proxmox storage --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox storage -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox storage --json | jq -r '.data.storage[] | select(.active == false) | .name'   # inactive storage
```

### `{{bin}} proxmox storage list`

Lists the storages defined on the server, with type, content, nodes and state, and the use on each node.

#### Syntax

```bash
{{bin}} proxmox storage list [--connection <name>] [--type <type>] [--content <content>] [--node <node>] [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool`, `other` | – | no | R, O, L, S | Only this type. `other` holds what is only read, such as Ceph and iSCSI. |
| `--content` `<content>` | – | `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none` | – | no | R, O, L, S | Only the ones that take this content. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the ones that apply to this node, with the use on it. |

#### Output

Table with `NAME`, `TYPE`, `STATE` (`on` or `off`), `CONTENT`, `NODES`, `SHARED` and `USAGE`, which carries the use on each node or `inactive`. Lines with `!` name the offline nodes and the ones that could not be read.

`data` carries `connection`, `storages`, `offlineNodes` and `nodesNotRead`. Each storage has `name`, `type`, `rawType` (the type in Proxmox), `content`, `nodes` (`null` when it applies to all), `shared`, `enabled`, `editable`, `system`, `hasPassword`, `hasEncryptionKey`, `fields`, with the fields of the type, and `usage`, with `node`, `active`, `total`, `used` and `available` in bytes.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Datastore.Audit` on `/storage` and `Sys.Audit` to read the nodes. The `PVEAuditor` role covers the reading. Proxmox hides, with no error, the storages the token may not see. On a local connection, `pvesh` runs as root: a non-root user needs a passwordless `sudo` rule for `/usr/bin/pvesh`.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6), with the existing nodes. Offline node in `--node`: `NETWORK_OR_API` (5). Type or content outside the list: `USAGE` (2). No storage the token may see: `PERMISSION` (7).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`hasPassword` is worked out: Proxmox does not say whether there is a password, and every `pbs` and every `cifs` with a user need one. A storage that is turned off shows as `off`. For the use of each node on its own line, use `proxmox storage`.

#### Examples

```bash
{{bin}} proxmox storage list   # storages defined on the server
```

```bash
{{bin}} proxmox storage list --type nfs --content backup   # only the NFS ones that take backups
```

```bash
{{bin}} proxmox storage list --node pve1   # only the ones of one node
```

```bash
{{bin}} proxmox storage list -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox storage list --json | jq -r '.data.storages[] | select(any(.usage[]; .active == false)) | .name'   # inactive on some node
```

### `{{bin}} proxmox storage show`

Shows one defined storage, with the fields of its type, the use on each node and what uses it.

#### Syntax

```bash
{{bin}} proxmox storage show <storage> [--connection <name>] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | text | – | yes | R, O, L, S | Name of the storage, as in `proxmox storage list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Text with type, content, nodes, state and the fields of the type, followed by `Usage` and `Used by`: disks, images, backups and snippets on each node, guests with a disk in it and backup jobs. A password and an encryption key only show as `set, never shown`. Lines with `!` say what could not be read.

`data` carries `connection` and `storage`, with the fields of `proxmox storage list` and `usedBy`: `nodes` (`node`, `disks`, `images`, `backups` and `snippets`), `nodesNotRead`, `guests` (`vmid`, `name`, `type`, `node`, `status` and `running`), `guestsNotRead` and `jobs` (`id`, `schedule` and `enabled`), which comes `null` when the backup jobs could not be read.

#### Persistent effects

None. The command only reads the server.

#### Permissions

The token needs `Datastore.Audit` on `/storage`, `VM.Audit` to see the guests and `Sys.Audit` to read nodes and backup jobs. The `PVEAuditor` role covers the three, but Proxmox only shows it the disks and backups it may use: the counts can come lower, with no error. With `Datastore.Allocate`, they come complete. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without the name of the storage: `USAGE` (2). A storage that does not exist or that the token may not see: `NOT_FOUND` (6), with the existing ones.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The password and the encryption key never show: Proxmox does not return the value. The command counts the volumes but does not list them: use `proxmox images` and `proxmox backup list`.

#### Examples

```bash
{{bin}} proxmox storage show local   # storage of the system
```

```bash
{{bin}} proxmox storage show nas   # fields, use and what uses it
```

```bash
{{bin}} proxmox storage show nas --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox storage show nas --json   # JSON envelope
```

```bash
{{bin}} proxmox storage show nas --json | jq -r '.data.storage.usage[] | select(.active) | .node'   # nodes that reach the storage
```

### `{{bin}} proxmox storage create`

Defines a storage over a folder, an NFS or CIFS server, a Proxmox Backup Server, LVM, LVM-thin or ZFS that already exists. Nothing is formatted.

#### Syntax

```bash
{{bin}} proxmox storage create <storage> --type <type> [--connection <name>] [--content <list>] [--nodes <nodes>] [--path <path>] [--server <host>] [--export <path>] [--mount-options <options>] [--share <share>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--datastore <datastore>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--vgname <group>] [--thinpool <pool>] [--pool <pool>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | text | – | yes | R, O, L, S | Name of the new storage. It starts with a letter, has two characters or more and does not change later. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` | – | yes | R, O, L, S | Type of the storage. |
| `--content` `<list>` | – | comma-separated list | – | no | R, O, L, S | What it takes: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none`. Without it, the default of the type applies, under Limits. |
| `--nodes` `<nodes>` | – | comma-separated list | – | no | R, O, L, S | Only these nodes. Without it, it applies to all. |
| `--path` `<path>` | – | absolute path | – | no | R, O, L, S | Folder of a `dir`. Required for it. |
| `--server` `<host>` | – | text | – | no | R, O, L, S | Address or name of the server of an `nfs`, `cifs` or `pbs`, without a protocol. Required for the three. |
| `--export` `<path>` | – | absolute path | – | no | R, O, L, S | Path the NFS server exports. Required for an `nfs`. |
| `--mount-options` `<options>` | – | comma-separated list | – | no | R, O, L, S | Mount options of an `nfs` or `cifs`. It takes no password. |
| `--share` `<share>` | – | text | – | no | R, O, L, S | Share of the CIFS server. Required for a `cifs`. |
| `--username` `<user>` | – | text | – | no | R, O, L, S | User of a `cifs`, which then needs a password, or `user@realm` of a `pbs`. |
| `--domain` `<domain>` | – | text | – | no | R, O, L, S | Domain of the user of a `cifs`. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | no | R, O, L, S | Version of the SMB protocol of a `cifs`. |
| `--datastore` `<datastore>` | – | text | – | no | R, O, L, S | Datastore of the Proxmox Backup Server. Required for a `pbs`. |
| `--namespace` `<namespace>` | – | text | – | no | R, O, L, S | Namespace of the datastore, such as `lab/web`. |
| `--fingerprint` `<fingerprint>` | – | text | – | no | R, O, L, S | SHA-256 fingerprint of the certificate of a `pbs`, with 32 hexadecimal pairs. Needed when the certificate is not from a trusted authority. |
| `--vgname` `<group>` | – | text | – | no | R, O, L, S | Volume group of an `lvm` or `lvmthin`. Required for both. |
| `--thinpool` `<pool>` | – | text | – | no | R, O, L, S | Thin pool of an `lvmthin`. Required for it. |
| `--pool` `<pool>` | – | text | – | no | R, O, L, S | Pool or dataset of a `zfspool`. Required for it. |
| `--prune-backups` `<rules>` | – | text | – | no | R, O, L, S | Backups to keep, such as `keep-last=3,keep-daily=7`, or `keep-all=1` alone. For `dir`, `nfs`, `cifs` and `pbs`. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password of a `cifs` or `pbs` from standard input. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password of a `cifs` or `pbs`. Never write the password here. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates it turned off. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the storage that was created and the command that checks that the nodes reach it. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `name`, `type`, `content`, `contentDefault`, `nodes`, `enabled`, `fields`, `password`, `note`, `warning`, `method`, `path` and `params`) and `steps`. `password` only carries `set` or `null`, and `params` leaves the password out.

#### Persistent effects

Saves the definition in Proxmox, without creating a task, and the run log in `~/.setupvibe/logs/`. The password goes only to Proxmox: it does not stay in the plan, in the log or in the SetupVibe vault. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.Allocate` on `/storage`, besides `Datastore.Audit` and `Sys.Audit` to read. A role given only on `/storage/<name>` is not enough. The `PVEDatastoreAdmin` role on `/storage` covers both storage privileges. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--type` or a required field of the type, a field of another type, content the type does not take, a name that is invalid or already used, a server with a protocol, a fingerprint or retention out of format: `USAGE` (2). Unknown node in `--nodes`: `NOT_FOUND` (6).

A `pbs` or a `cifs` with a user and no password, a password on a `cifs` without a user or on a type that has none, an empty password or one with more than one line, a password in `--mount-options`, both password options together or an empty variable in `--password-env`: `USAGE` (2). A password on a local connection: `USAGE` (2), because `pvesh` only takes it as an argument, which other users of the node can see. The message does not repeat the password.

A server Proxmox does not reach, or a volume group or pool that does not exist on the node: `NETWORK_OR_API` (5), with the message from Proxmox.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox storage list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Default content: `images` and `rootdir` for `dir`, `lvmthin` and `zfspool`; `images` for `nfs`, `cifs` and `lvm`; `backup` for `pbs`. `lvm`, `lvmthin` and `zfspool` only take `images` and `rootdir`; `pbs`, only `backup` or `none`; `none` does not apply to `nfs` and `cifs`, and is used alone.

A `cifs` without a user connects as a guest. The volume group, the thin pool and the ZFS pool must exist: the command does not create or format a disk. For a `dir` that is a mount point, mount the disk first, because Proxmox creates a missing folder on the disk of the system. Ceph, iSCSI and the other types are created in Proxmox. The command does not generate an encryption key for a `pbs`.

#### Examples

```bash
{{bin}} proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup,iso --dry-run   # plan of a NAS over NFS
```

```bash
{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content images,backup --nodes pve1 --yes   # folder of one node
```

```bash
{{bin}} proxmox storage create fotos --type cifs --server nas --share pve --username backup --password-env CIFS_PASSWORD --yes   # CIFS with the password in a variable
```

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes   # password from standard input
```

```bash
{{bin}} proxmox storage create thin1 --type lvmthin --vgname pve --thinpool data --yes --json   # existing LVM-thin, as JSON
```

### `{{bin}} proxmox storage set`

Changes a defined storage, replaces its password or turns it on and off. What is not mentioned stays.

#### Syntax

```bash
{{bin}} proxmox storage set <storage> [--connection <name>] [--content <list>] [--nodes <nodes>] [--mount-options <options>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--enable | --disable] [--force] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | text | – | yes | R, O, L, S | Name of the storage, as in `proxmox storage list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--content` `<list>` | – | comma-separated list | – | no | R, O, L, S | What it takes. The list replaces the present one. |
| `--nodes` `<nodes>` | – | comma-separated list | – | no | R, O, L, S | Only these nodes. The list replaces the present one, and an empty value is all of them. |
| `--mount-options` `<options>` | – | comma-separated list | – | no | R, O, L, S | Mount options of an `nfs` or `cifs`, without a password. An empty value takes them out. |
| `--username` `<user>` | – | text | – | no | R, O, L, S | User of a `cifs` or `user@realm` of a `pbs`. It can be replaced, but not taken out. |
| `--domain` `<domain>` | – | text | – | no | R, O, L, S | Domain of the user of a `cifs`. An empty value takes it out. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | no | R, O, L, S | Version of the SMB protocol of a `cifs`. `default` goes back to the automatic choice. |
| `--namespace` `<namespace>` | – | text | – | no | R, O, L, S | Namespace of the datastore of a `pbs`. An empty value takes it out. |
| `--fingerprint` `<fingerprint>` | – | text | – | no | R, O, L, S | SHA-256 fingerprint of the certificate of a `pbs`. An empty value takes it out. |
| `--prune-backups` `<rules>` | – | text | – | no | R, O, L, S | Backups to keep, such as `keep-last=3,keep-daily=7`, or `keep-all=1` alone. An empty value takes it out. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password of a `cifs` or `pbs` from standard input. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password of a `cifs` or `pbs`. Never write the password here. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns it on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns it off. The data stays where it is. |
| `--force` | – | flag | `false` | no | R, O, L, S | Turns it off, or takes it from a node, even when running guests have disks in it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the change and the warning, when there is one. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `name`, `type`, `changes`, `password`, `needsForce`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. `password` only carries `changed` or `null`. With the values it already has, `changed` comes `false` and nothing is sent.

#### Persistent effects

Changes the definition in Proxmox at once, without creating a task, and writes the log in `~/.setupvibe/logs/`. The command sends the code of the version it read: if someone changed the storages in the meantime, Proxmox refuses. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.Allocate` on `/storage`, `Datastore.Audit` and `Sys.Audit` to read, and `VM.Audit` to see the guests that use the storage. Without `VM.Audit`, the warning about them does not show. A role given only on `/storage/<name>` is not enough. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Nothing to change, content the type does not take, a field of another type, a value out of format, an empty user or `--enable` together with `--disable`: `USAGE` (2). The folder, server, export, share, datastore, volume group, thin pool, pool and type do not change after the creation: `USAGE` (2). A read-only type, such as Ceph: `USAGE` (2). Unknown storage or node: `NOT_FOUND` (6).

Turning it off, or taking it from a node, with running guests that have disks in it, or with a guest that could not be read, without `--force`: `USAGE` (2), with their list. `local` is never turned off or limited to some nodes: `USAGE` (2).

A password on a storage without a user or of a type that has none, an empty one, or one on a local connection: `USAGE` (2). The message does not repeat the password.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox storage list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

To change a fixed field, remove the definition, which leaves the data where it is, and create another. Taking a content out hides what exists of it, without deleting it. The backup jobs that use a storage that is turned off fail. When only the user of a `pbs` changes, the saved password goes with the new user. An empty value is written with `=`, as in `--nodes=`.

#### Examples

```bash
{{bin}} proxmox storage set nas --content backup,iso,vztmpl --dry-run   # plan of taking templates too
```

```bash
{{bin}} proxmox storage set nas --nodes= --yes   # applies to every node again
```

```bash
{{bin}} proxmox storage set nas --prune-backups keep-last=3,keep-daily=7 --yes   # how many backups stay
```

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes   # replaces the password
```

```bash
{{bin}} proxmox storage set nas --disable --yes --json   # turns it off, as JSON
```

### `{{bin}} proxmox storage remove`

Takes the definition of a storage out of Proxmox. The data stays where it is.

#### Syntax

```bash
{{bin}} proxmox storage remove <storage> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | text | – | yes | R, O, L, S | Name of the storage, as in `proxmox storage list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the definition that was removed and the warnings. `data` carries `plan`, `changed`, `removed: true` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `name`, `storage`, with the detail of `proxmox storage show`, `note`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the definition out of Proxmox at once, without creating a task, and writes the log in `~/.setupvibe/logs/`. Disks, images and backups are not deleted. Proxmox deletes the saved password and the copy of the encryption key of a `pbs`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Datastore.Allocate` on `/storage`, `Datastore.Audit` and `Sys.Audit` to read, and `VM.Audit` to see the guests with disks in it. Give `VM.Audit` on `/vms`: without it, the protection does not see the guests. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A guest with a disk in it, even a stopped one or with the disk detached, or a guest that could not be read: `USAGE` (2), with the list. No option forces the removal. `local` and the read-only types: `USAGE` (2). Unknown storage: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox storage list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The plan warns about images, backups, snippets and disks without a guest that stop showing and about backup jobs left without a destination. To see them again, create the definition once more with the same fields. If the backups of a `pbs` are encrypted, keep the key outside the node before removing it: without the key, they cannot be read.

#### Examples

```bash
{{bin}} proxmox storage remove nas --dry-run   # shows what stops showing
```

```bash
{{bin}} proxmox storage remove nas   # asks before removing
```

```bash
{{bin}} proxmox storage remove nas --yes   # removes without asking
```

```bash
{{bin}} proxmox storage remove nas --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox storage remove nas --yes --json   # JSON envelope
```

### `{{bin}} proxmox access`

Groups the access control of Proxmox: users, groups, roles, API tokens and permissions.

#### Syntax

```bash
{{bin}} proxmox access <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

| Subcommand | What it handles |
| --- | --- |
| `user` | people and programs with an account on the server |
| `group` | sets of users, which get the permission once |
| `role` | roles, which are sets of privileges |
| `token` | access of a program without the password of the user |
| `acl` | permissions: a role, on a path, for someone |
| `permissions` | what is in effect, with groups and paths added up |

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A new user or token can do nothing until it gets a role on a path. SetupVibe never removes or turns off the user and the token of its own connection.

#### Examples

```bash
{{bin}} proxmox access user list   # users of the server
```

```bash
{{bin}} proxmox access role list   # roles and privileges
```

```bash
{{bin}} proxmox access token list   # tokens, without the secrets
```

```bash
{{bin}} proxmox access permissions   # what this connection can do
```

```bash
{{bin}} proxmox access --help   # help of the group
```

### `{{bin}} proxmox access user`

Groups the reading and the changes of the users of Proxmox: `list`, `show`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox access user <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A user is always written with its realm: `ana@pve` and `ana@pam` are different accounts. A password only goes in at the creation, in the realm `pve`. It is changed in the interface of Proxmox or on the node, with `pveum passwd`.

#### Examples

```bash
{{bin}} proxmox access user list   # every user
```

```bash
{{bin}} proxmox access user show ana@pve   # one user with its permissions
```

```bash
{{bin}} proxmox access user create ana@pve --groups ops --dry-run   # plan of the creation
```

```bash
{{bin}} proxmox access user set ana@pve --disable --dry-run   # plan of turning it off
```

```bash
{{bin}} proxmox access user --help   # help of the group
```

### `{{bin}} proxmox access user list`

Lists the users with realm, name, e-mail, groups, state, expiration and number of tokens.

#### Syntax

```bash
{{bin}} proxmox access user list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `USER`, `REALM`, `NAME`, `E-MAIL`, `GROUPS`, `STATE` (`on` or `off`), `EXPIRES`, `TOKENS` and `NOTE`, with `this connection` on the user of the connection. `data` carries `connection`, `users` and `complete`. Each user has `userid`, `user`, `realm`, `email`, `firstname`, `lastname`, `comment`, `groups`, `enabled`, `expire`, `tokens`, `self` and `protected`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see everything, the token needs `Sys.Audit` or `User.Modify` on `/access/groups`. Without it, Proxmox only returns what the token reaches. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`tokens` is only the number. The names are in `proxmox access token list`.

#### Examples

```bash
{{bin}} proxmox access user list   # every user
```

```bash
{{bin}} proxmox access user list --connection casa   # users of one connection
```

```bash
{{bin}} proxmox access user list -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox access user list --json   # JSON envelope
```

```bash
{{bin}} proxmox access user list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access user show`

Shows one user with its groups, its tokens and the permissions given to it and to its groups.

#### Syntax

```bash
{{bin}} proxmox access user show <user> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Lines `Name`, `E-mail`, `Comment`, `Enabled`, `Expires`, `Groups`, `Tokens` and `Permissions`. `data` carries `connection` and `user`, with the fields of `proxmox access user list`, the `tokens` as a list, `permissions` and `complete`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see everything, the token needs `Sys.Audit` or `User.Modify` on `/access/groups`. Without it, Proxmox only returns what the token reaches. To see every permission, the token needs `Sys.Audit` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

User without a realm or with an invalid format: `USAGE` (2). Unknown user: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Shows the permissions as they were given. For what is in effect, use `proxmox access permissions --subject ana@pve`.

#### Examples

```bash
{{bin}} proxmox access user show ana@pve   # one user
```

```bash
{{bin}} proxmox access user show root@pam   # the administrator of Proxmox
```

```bash
{{bin}} proxmox access user show ana@pve --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox access user show ana@pve --json   # JSON envelope
```

```bash
{{bin}} proxmox access user show ana@pve -c casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access user create`

Creates a user, with or without a password.

#### Syntax

```bash
{{bin}} proxmox access user create <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--email` `<address>` | – | text | – | no | R, O, L, S | E-mail address, up to 254 characters. |
| `--firstname` `<name>` | – | text | – | no | R, O, L, S | First name. |
| `--lastname` `<name>` | – | text | – | no | R, O, L, S | Last name. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--groups` `<groups>` | – | comma-separated list | – | no | R, O, L, S | Groups of the user, which must exist. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password from standard input, only in the realm `pve`. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password, only in the realm `pve`. Never write the password here. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates the user turned off. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`userid`, `realm`, `email`, `firstname`, `lastname`, `comment`, `groups`, `enabled`, `expire`, `password`, `note`, `warning`, `method`, `path` and `params`) and `steps`. `password` only says `set` or `null`: the password is not in the plan, the result or the log. Without groups, the output reminds you to give a permission.

#### Persistent effects

Creates the user in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Realm.AllocateUser` on `/access/realm/<realm>` and `User.Modify` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

User that exists, invalid format, invalid date or e-mail: `USAGE` (2). Unknown realm or group: `NOT_FOUND` (6).

Password with fewer than 8 or more than 64 characters, password outside the realm `pve`, password on a local connection or both password options together: `USAGE` (2). A password written as the value of `--password-stdin` is refused too, and the message does not repeat it.

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access user list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In the realm `pam`, the user only gets in if it exists in the system of each node, and SetupVibe does not create it there. In the realm `pve` without a password, it cannot use the interface of Proxmox, but its tokens work. On a local connection the password would show in the process list of the node, so create the user without it and run `pveum passwd` on the node.

#### Examples

```bash
{{bin}} proxmox access user create ana@pve --email ana@exemplo.com --groups ops --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox access user create ana@pve --firstname Ana --yes   # without a password, to use with a token
```

```bash
printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes   # password from standard input
```

```bash
{{bin}} proxmox access user create ana@pve --password-env ANA_PASSWORD --yes   # password from an environment variable
```

```bash
{{bin}} proxmox access user create ana@pve --expire 2027-12-31 --yes --json   # with an expiration, as JSON
```

### `{{bin}} proxmox access user set`

Changes the data, the groups, the expiration or the state of a user. What is not mentioned stays.

#### Syntax

```bash
{{bin}} proxmox access user set <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--enable | --disable] [--allow-self] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--email` `<address>` | – | text | – | no | R, O, L, S | E-mail address. An empty value takes it out. |
| `--firstname` `<name>` | – | text | – | no | R, O, L, S | First name. An empty value takes it out. |
| `--lastname` `<name>` | – | text | – | no | R, O, L, S | Last name. An empty value takes it out. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--groups` `<groups>` | – | comma-separated list | – | no | R, O, L, S | Groups of the user. The list replaces the present one, and an empty value takes the user out of all. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the user on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the user and its tokens off. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`userid`, `changes`, `needsAllowSelf`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. With the values it already has, `changed` comes `false` and nothing is sent.

#### Persistent effects

Changes the user in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `User.Modify` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Nothing to change, an invalid value or `--enable` together with `--disable`: `USAGE` (2). Unknown user or group: `NOT_FOUND` (6).

Turning off the user of the connection or `root@pam`, or giving one of them an expiration that has passed: `USAGE` (2), even with `--allow-self`.

A change that may take the access of SetupVibe to the server away, without `--allow-self`: `USAGE` (2). A local connection does not ask for it, because its access is the one of root on the node.

Change of a password: `USAGE` (2), before any request to the server. Proxmox does not take it from a token. Use its interface or, on the node, `pveum passwd` with the user.

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access user show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--allow-self` is only asked for when the user of the connection leaves a group with permissions, or when the token cannot see all of them. Proxmox only lets `root@pam` itself change `root@pam` and its tokens. A token does not count as `root@pam`, not even `root@pam!setupvibe`: make those changes in the interface of Proxmox or on the node. An empty value is written with `=`, as in `--groups=`.

#### Examples

```bash
{{bin}} proxmox access user set ana@pve --groups ops --dry-run   # shows the groups before and after
```

```bash
{{bin}} proxmox access user set ana@pve --comment= --expire never --yes   # takes out the comment and the expiration
```

```bash
{{bin}} proxmox access user set ana@pve --groups= --yes   # takes it out of every group
```

```bash
{{bin}} proxmox access user set ana@pve --disable --yes   # turns off the user and its tokens
```

```bash
{{bin}} proxmox access user set ana@pve --enable --yes --json   # turns it on again, as JSON
```

### `{{bin}} proxmox access user remove`

Removes a user, with its tokens and permissions.

#### Syntax

```bash
{{bin}} proxmox access user remove <user> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed`, `removed: true` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`userid`, `user`, `tokens`, `permissions`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the user, its tokens and its permissions out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Realm.AllocateUser` on `/access/realm/<realm>` and `User.Modify` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

The user of the connection and `root@pam` are never removed: `USAGE` (2). Unknown user: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access user list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Every program that uses a token of this user stops at once. The plan lists the tokens and the permissions that go. To suspend it without losing anything, use `proxmox access user set ana@pve --disable`.

#### Examples

```bash
{{bin}} proxmox access user remove ana@pve --dry-run   # tokens and permissions that go with it
```

```bash
{{bin}} proxmox access user remove ana@pve   # asks before removing
```

```bash
{{bin}} proxmox access user remove ana@pve --yes   # removes without asking
```

```bash
{{bin}} proxmox access user remove ana@pve --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access user remove ana@pve --yes --json   # JSON envelope
```

### `{{bin}} proxmox access group`

Groups the reading and the changes of the groups of users: `list`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox access group <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The members change in the user, with `proxmox access user set` and `--groups`.

#### Examples

```bash
{{bin}} proxmox access group list   # groups and members
```

```bash
{{bin}} proxmox access group create ops --dry-run   # plan of a new group
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --dry-run   # plan of the comment
```

```bash
{{bin}} proxmox access group remove ops --dry-run   # what goes with the group
```

```bash
{{bin}} proxmox access group --help   # help of the group
```

### `{{bin}} proxmox access group list`

Lists the groups with their members and comment.

#### Syntax

```bash
{{bin}} proxmox access group list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `GROUP`, `MEMBERS` and `COMMENT`. `data` carries `connection`, `groups`, with `groupid`, `comment` and `users`, and `complete`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see all of them, the token needs `Sys.Audit`, `User.Modify` or `Group.Allocate` on `/access/groups`. Without it, Proxmox only returns the ones the token reaches. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Does not show the permissions of the group. They are in `proxmox access acl list --subject @ops`.

#### Examples

```bash
{{bin}} proxmox access group list   # every group
```

```bash
{{bin}} proxmox access group list --connection casa   # groups of one connection
```

```bash
{{bin}} proxmox access group list -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox access group list --json   # JSON envelope
```

```bash
{{bin}} proxmox access group list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access group create`

Creates an empty group.

#### Syntax

```bash
{{bin}} proxmox access group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the new group: letters, digits, dots, hyphens and underscores. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`groupid`, `comment`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the group in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Group.Allocate` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Group that exists or invalid name: `USAGE` (2).

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The group starts without members or permissions. Put the members in with `proxmox access user set` and give it a role with `proxmox access acl grant`.

#### Examples

```bash
{{bin}} proxmox access group create ops --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox access group create ops --comment Plantao   # asks before creating
```

```bash
{{bin}} proxmox access group create ops --yes   # creates without asking
```

```bash
{{bin}} proxmox access group create ops --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access group create ops --yes --json   # JSON envelope
```

### `{{bin}} proxmox access group set`

Changes the comment of a group.

#### Syntax

```bash
{{bin}} proxmox access group set <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the group, as in `proxmox access group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`groupid`, `changes`, `method`, `path` and `params`) and `steps`. With the comment it already has, `changed` comes `false` and nothing is sent.

#### Persistent effects

Changes the comment in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Group.Allocate` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--comment`: `USAGE` (2). Unknown group: `NOT_FOUND` (6).

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The name does not change: create another group. The members change in `proxmox access user set`.

#### Examples

```bash
{{bin}} proxmox access group set ops --comment Plantao --dry-run   # comment before and after
```

```bash
{{bin}} proxmox access group set ops --comment 'Plantao da semana' --yes   # comment with spaces
```

```bash
{{bin}} proxmox access group set ops --comment= --yes   # takes the comment out
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --yes --json   # JSON envelope
```

### `{{bin}} proxmox access group remove`

Removes a group and its permissions. The members stay in Proxmox.

#### Syntax

```bash
{{bin}} proxmox access group remove <group> [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the group, as in `proxmox access group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed`, `removed: true` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`groupid`, `members`, `permissions`, `needsAllowSelf`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the group and its permissions out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Group.Allocate` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown group: `NOT_FOUND` (6).

A change that may take the access of SetupVibe to the server away, without `--allow-self`: `USAGE` (2). A local connection does not ask for it, because its access is the one of root on the node.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The members lose at once what only the group gave. `--allow-self` is asked for when the user of the connection is in the group, or when it cannot be known.

#### Examples

```bash
{{bin}} proxmox access group remove ops --dry-run   # affected members and permissions
```

```bash
{{bin}} proxmox access group remove ops   # asks before removing
```

```bash
{{bin}} proxmox access group remove ops --yes   # removes without asking
```

```bash
{{bin}} proxmox access group remove ops --allow-self --dry-run   # plan of a group of the connection itself
```

```bash
{{bin}} proxmox access group remove ops --yes --json   # JSON envelope
```

### `{{bin}} proxmox access role`

Groups the reading and the changes of the roles, which are sets of privileges: `list`, `show`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox access role <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The roles that come with Proxmox, such as `PVEAuditor` and `Administrator`, do not change or go. A role only counts after it is given to someone on a path.

#### Examples

```bash
{{bin}} proxmox access role list   # every role
```

```bash
{{bin}} proxmox access role show PVEAuditor   # one role and where it is used
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run   # plan of a new role
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --dry-run   # plan of adding a privilege
```

```bash
{{bin}} proxmox access role --help   # help of the group
```

### `{{bin}} proxmox access role list`

Lists the roles with their privileges and says which ones come with Proxmox.

#### Syntax

```bash
{{bin}} proxmox access role list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `ROLE`, `FROM` (`Proxmox` or `own`) and `PRIVILEGES`. `data` carries `connection`, `roles`, with `roleid`, `privs` and `builtin`, and `privileges`, with every privilege this Proxmox knows.

#### Persistent effects

None. Read-only.

#### Permissions

Any token the server accepts reads the roles. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The privileges change between versions of Proxmox. Use the names of this output in `proxmox access role create`.

#### Examples

```bash
{{bin}} proxmox access role list   # every role
```

```bash
{{bin}} proxmox access role list --connection casa   # roles of one connection
```

```bash
{{bin}} proxmox access role list -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox access role list --json   # also has the list of privileges
```

```bash
{{bin}} proxmox access role list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access role show`

Shows the privileges of a role and where it is used.

#### Syntax

```bash
{{bin}} proxmox access role show <role> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | text | – | yes | R, O, L, S | Name of the role, as in `proxmox access role list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Lines `Privileges` and `Used on`, with the path and who has it. `data` carries `connection` and `role`, with `roleid`, `privs`, `builtin`, `usedBy` and `complete`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see every permission, the token needs `Sys.Audit` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown role: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without `Sys.Audit` on `/access`, `Used on` may leave out permissions that exist.

#### Examples

```bash
{{bin}} proxmox access role show PVEAuditor   # read-only role of Proxmox
```

```bash
{{bin}} proxmox access role show Operador   # a role of your own
```

```bash
{{bin}} proxmox access role show Operador --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox access role show Operador --json   # JSON envelope
```

```bash
{{bin}} proxmox access role show Operador -c casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access role create`

Creates a role with the chosen privileges.

#### Syntax

```bash
{{bin}} proxmox access role create <role> --privs <privileges> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | text | – | yes | R, O, L, S | Name of the new role: letters, digits, dots, hyphens and underscores. It cannot start with `PVE`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--privs` `<privileges>` | – | comma-separated list | – | yes | R, O, L, S | Privileges of the role, at least one, as in `proxmox access role list --json`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`roleid`, `privs`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the role in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Role that exists, name invalid or starting with `PVE`, empty list or a privilege this Proxmox does not know: `USAGE` (2). In the last case, the message has the known ones.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access role list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The role applies to no one until `proxmox access acl grant`.

#### Examples

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run   # see, start and stop guests
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --yes   # creates without asking
```

```bash
{{bin}} proxmox access role create Leitor --privs VM.Audit,Datastore.Audit,Sys.Audit --yes   # read-only role
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit --yes --json   # JSON envelope
```

### `{{bin}} proxmox access role set`

Changes the privileges of a role, at once, for everyone who has it.

#### Syntax

```bash
{{bin}} proxmox access role set <role> [--connection <name>] [--privs <privileges> | --add-privs <privileges> --remove-privs <privileges>] [--allow-self] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | text | – | yes | R, O, L, S | Name of the role, as in `proxmox access role list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | New privileges, in the place of all the present ones. |
| `--add-privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | Privileges to add. It does not go with `--privs`. |
| `--remove-privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | Privileges to take out. It does not go with `--privs`. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`roleid`, `current`, `next`, `added`, `removed`, `usedBy`, `needsAllowSelf`, `warning`, `method`, `path` and `params`) and `steps`. With the privileges it already has, `changed` comes `false`.

#### Persistent effects

Changes the role in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Role that comes with Proxmox, nothing to change, a role that would be empty, unknown privilege or `--privs` together with the other two: `USAGE` (2). Unknown role: `NOT_FOUND` (6).

A change that may take the access of SetupVibe to the server away, without `--allow-self`: `USAGE` (2). A local connection does not ask for it, because its access is the one of root on the node.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access role show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--allow-self` is asked for when a privilege leaves a role that reaches the connection, or when the token cannot see whether it does.

#### Examples

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --dry-run   # what goes in and who is affected
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --yes   # adds a privilege
```

```bash
{{bin}} proxmox access role set Operador --remove-privs VM.Console --yes   # takes a privilege out
```

```bash
{{bin}} proxmox access role set Operador --privs VM.Audit,VM.PowerMgmt --yes   # replaces the whole list
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --yes --json   # JSON envelope
```

### `{{bin}} proxmox access role remove`

Removes a role that no permission uses.

#### Syntax

```bash
{{bin}} proxmox access role remove <role> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | text | – | yes | R, O, L, S | Name of the role, as in `proxmox access role list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed`, `removed: true` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`roleid`, `privs`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the role out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/access`. To see every permission, the token needs `Sys.Audit` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Role that comes with Proxmox: `USAGE` (2). Role in use: `USAGE` (2), with the paths and who has it. Token that cannot see every permission: `USAGE` (2), because the role may be in use. Unknown role: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access role list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Take each permission out first with `proxmox access acl revoke`. No option forces the removal.

#### Examples

```bash
{{bin}} proxmox access role remove Operador --dry-run   # checks that it can go
```

```bash
{{bin}} proxmox access role remove Operador   # asks before removing
```

```bash
{{bin}} proxmox access role remove Operador --yes   # removes without asking
```

```bash
{{bin}} proxmox access role remove Operador --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access role remove Operador --yes --json   # JSON envelope
```

### `{{bin}} proxmox access token`

Groups the reading and the changes of the API tokens of the users: `list`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox access token <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A token is written `user@realm!name`. In the shell, use single quotes, because of the `!`. The secret only exists in the answer of the creation.

#### Examples

```bash
{{bin}} proxmox access token list   # every token
```

```bash
{{bin}} proxmox access token create ana@pve painel --dry-run   # plan of a new token
```

```bash
{{bin}} proxmox access token set ana@pve painel --expire never --dry-run   # plan of taking the expiration out
```

```bash
{{bin}} proxmox access token remove ana@pve painel --dry-run   # what goes with the token
```

```bash
{{bin}} proxmox access token --help   # help of the group
```

### `{{bin}} proxmox access token list`

Lists the API tokens of every user, without the secrets.

#### Syntax

```bash
{{bin}} proxmox access token list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `TOKEN`, `PRIVILEGES` (`separate` or `the ones of the user`), `EXPIRES`, `NOTE`, with `this connection` on the token of the connection, and `COMMENT`. `data` carries `connection`, `tokens`, with `tokenid`, `userid`, `name`, `comment`, `expire`, `privsep` and `self`, and `complete`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see everything, the token needs `Sys.Audit` or `User.Modify` on `/access/groups`. Without it, Proxmox only returns what the token reaches. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not give the secret of a token that exists.

#### Examples

```bash
{{bin}} proxmox access token list   # every token
```

```bash
{{bin}} proxmox access token list --connection casa   # tokens of one connection
```

```bash
{{bin}} proxmox access token list -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox access token list --json   # JSON envelope
```

```bash
{{bin}} proxmox access token list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access token create`

Creates an API token and shows its secret only once, or saves it as a connection.

#### Syntax

```bash
{{bin}} proxmox access token create <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--no-privsep] [--save-connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |
| `token` | – | text | – | yes | R, O, L, S | Name of the new token, the part after the `!`. It starts with a letter and has two or more characters. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--no-privsep` | – | flag | `false` | no | R, O, L, S | Gives the token every privilege of the user, instead of only the ones given to it. |
| `--save-connection` `<name>` | – | text | – | no | R, O, L, S | Saves the secret in the vault, as a new connection to the same server, and does not show it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the identifier and, only once, `<secret shown once>`. `data` carries `plan`, `changed`, `tokenid`, `secret`, `savedConnection`, `hint` and `log`. With `--save-connection`, `secret` comes `null` and `savedConnection` has the name of the connection. With `--dry-run`, it carries `dryRun: true`, `plan` (`tokenid`, `userid`, `name`, `comment`, `expire`, `privsep`, `saveConnection`, `warning`, `method`, `path` and `params`) and `steps`, without a secret.

#### Persistent effects

Creates the token in Proxmox. SetupVibe only writes the secret with `--save-connection`, in the encrypted vault, and the log never has it. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `User.Modify` on `/access/groups`. With `--no-privsep`, it also needs `Realm.AllocateUser` on `/access/realm/<realm>` and `Permissions.Modify` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Token that exists, invalid name or date, name of a connection that exists or `--save-connection` on a local connection: `USAGE` (2). Unknown user: `NOT_FOUND` (6).

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The token may have been created, and its secret is lost. Check with `proxmox access token list`, remove the token and create another.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With separate privileges, the default, the token can do nothing until it gets a role on a path, and only what its user can also do there counts. If the vault fails to save the connection, SetupVibe removes the token or, if it cannot, shows how to remove it. A lost secret does not come back: remove the token and create another. Proxmox only lets `root@pam` itself change `root@pam` and its tokens. A token does not count as `root@pam`, not even `root@pam!setupvibe`: make those changes in the interface of Proxmox or on the node.

#### Examples

```bash
{{bin}} proxmox access token create ana@pve painel --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox access token create ana@pve painel --comment Painel --yes   # shows the secret once
```

```bash
{{bin}} proxmox access token create ana@pve painel --save-connection casa2 --yes   # saves in the vault, without showing
```

```bash
{{bin}} proxmox access token create ana@pve painel --no-privsep --yes   # with every privilege of the user
```

```bash
{{bin}} proxmox access token create ana@pve painel --expire 2027-12-31 --yes --json   # with an expiration, as JSON
```

### `{{bin}} proxmox access token set`

Changes the comment, the expiration or the separation of privileges of a token. Its secret stays the same.

#### Syntax

```bash
{{bin}} proxmox access token set <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--privsep | --no-privsep] [--allow-self] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |
| `token` | – | text | – | yes | R, O, L, S | Name of the token, the part after the `!`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--privsep` | – | flag | `false` | no | R, O, L, S | Leaves the token only the privileges given to it. It does not go with `--no-privsep`. |
| `--no-privsep` | – | flag | `false` | no | R, O, L, S | Gives the token every privilege of the user. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`tokenid`, `changes`, `privsep`, `needsAllowSelf`, `warning`, `method`, `path` and `params`) and `steps`. With the values it already has, `changed` comes `false`.

#### Persistent effects

Changes the token in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `User.Modify` on `/access/groups`. When the token is left with every privilege of the user, it also needs `Realm.AllocateUser` on `/access/realm/<realm>` and `Permissions.Modify` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Nothing to change, invalid date or `--privsep` together with `--no-privsep`: `USAGE` (2). Unknown user or token: `NOT_FOUND` (6).

An expiration that has passed on the token of the connection: `USAGE` (2), even with `--allow-self`.

A change that may take the access of SetupVibe to the server away, without `--allow-self`: `USAGE` (2). A local connection does not ask for it, because its access is the one of root on the node.

Text that looks like the secret of a token or a password: `USAGE` (2). The message does not repeat the text.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access token list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--allow-self` is asked for when the privileges of the token of the connection are separated. The secret is not replaced: remove the token and create another. Proxmox only lets `root@pam` itself change `root@pam` and its tokens. A token does not count as `root@pam`, not even `root@pam!setupvibe`: make those changes in the interface of Proxmox or on the node.

#### Examples

```bash
{{bin}} proxmox access token set ana@pve painel --expire 2027-12-31 --dry-run   # expiration before and after
```

```bash
{{bin}} proxmox access token set ana@pve painel --comment= --yes   # takes the comment out
```

```bash
{{bin}} proxmox access token set ana@pve painel --privsep --yes   # only what is given to the token
```

```bash
{{bin}} proxmox access token set ana@pve painel --no-privsep --yes   # every privilege of the user
```

```bash
{{bin}} proxmox access token set ana@pve painel --expire never --yes --json   # without an expiration, as JSON
```

### `{{bin}} proxmox access token remove`

Removes a token and its permissions. What uses the token stops at once.

#### Syntax

```bash
{{bin}} proxmox access token remove <user> <token> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | text | – | yes | R, O, L, S | User with its realm, `user@realm`, such as `ana@pve`. |
| `token` | – | text | – | yes | R, O, L, S | Name of the token, the part after the `!`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed`, `removed: true` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`tokenid`, `token`, `permissions`, `warning`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the token and its permissions out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `User.Modify` on `/access/groups`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

The token of the connection is never removed: `USAGE` (2). Unknown user or token: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access token list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Another connection of SetupVibe that uses the token stops working. Its registration goes with `proxmox connection remove`. Proxmox only lets `root@pam` itself change `root@pam` and its tokens. A token does not count as `root@pam`, not even `root@pam!setupvibe`: make those changes in the interface of Proxmox or on the node.

#### Examples

```bash
{{bin}} proxmox access token remove ana@pve painel --dry-run   # permissions that go with it
```

```bash
{{bin}} proxmox access token remove ana@pve painel   # asks before removing
```

```bash
{{bin}} proxmox access token remove ana@pve painel --yes   # removes without asking
```

```bash
{{bin}} proxmox access token remove ana@pve painel --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox access token remove ana@pve painel --yes --json   # JSON envelope
```

### `{{bin}} proxmox access acl`

Groups the reading and the changes of the permissions: `list`, `grant` and `revoke`. A permission is a role, on a path, for a user, a group or a token.

#### Syntax

```bash
{{bin}} proxmox access acl <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`list` shows the permissions as they were given. The sum of groups, roles and paths is in `proxmox access permissions`.

#### Examples

```bash
{{bin}} proxmox access acl list   # every permission
```

```bash
{{bin}} proxmox access acl list --subject ana@pve   # the ones of a user
```

```bash
{{bin}} proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run   # plan of giving a role
```

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run   # plan of taking the role
```

```bash
{{bin}} proxmox access acl --help   # help of the group
```

### `{{bin}} proxmox access acl list`

Lists the permissions as they were given, with path, who has it, role and propagation.

#### Syntax

```bash
{{bin}} proxmox access acl list [--connection <name>] [--path <path>] [--subject <subject>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | no | R, O, L, S | Only the ones given on this exact path, without the ones above or below. |
| `--subject` `<subject>` | – | text | – | no | R, O, L, S | Only the ones of this `user@realm`, `@group` or `user@realm!token`. |

#### Output

Table `PATH`, `FOR`, `ROLE`, `PROPAGATES` and `NOTE`, with `this connection` on the ones of the access of the connection. `data` carries `connection`, `acl`, with `path`, `type`, `subject`, `roleid`, `propagate` and `self`, and `complete`. When the token cannot see everything, the output warns that the list may not be complete, and `complete` comes `false`.

#### Persistent effects

None. Read-only.

#### Permissions

To see every permission, the token needs `Sys.Audit` on `/access`. Without it, Proxmox only returns the ones the token could change. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Path or `--subject` with an invalid format: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--subject ana@pve` does not bring the permissions of its groups. They are in `proxmox access user show ana@pve`.

#### Examples

```bash
{{bin}} proxmox access acl list   # every permission
```

```bash
{{bin}} proxmox access acl list --path /vms/100   # the ones of a path
```

```bash
{{bin}} proxmox access acl list --subject @ops   # the ones of a group
```

```bash
{{bin}} proxmox access acl list --subject 'root@pam!setupvibe'   # the ones of a token
```

```bash
{{bin}} proxmox access acl list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox access acl grant`

Gives a role, on a path, to a user, a group or a token.

#### Syntax

```bash
{{bin}} proxmox access acl grant --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--no-propagate] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | yes | R, O, L, S | Path of the permission, such as `/`, `/vms/100`, `/storage/local` or `/pool/web`. |
| `--role` `<role>` | – | text | – | yes | R, O, L, S | Role, as in `proxmox access role list`. |
| `--user` `<user>` | – | text | – | no | R, O, L, S | User who gets it. Use only one of `--user`, `--group` and `--token`. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group that gets it, without `@`. |
| `--token` `<token>` | – | text | – | no | R, O, L, S | Token that gets it, as `user@realm!token`. |
| `--no-propagate` | – | flag | `false` | no | R, O, L, S | Only on the path, not on what is below it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`target`, `roleid`, `privs`, `type`, `subject`, `current`, `self`, `propagate`, `warning`, `method`, `path` and `params`) and `steps`. When the permission already exists like that, `changed` comes `false`.

#### Persistent effects

Writes the permission in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Permissions.Modify` on the path of the permission. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--path` or `--role`, none or more than one of who gets it, or a path where Proxmox has no permissions: `USAGE` (2). Unknown role, user, group or token: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access acl list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not check that the guest or the storage of the path exists. On the same path, what is given to the user applies in the place of what comes from the groups, and a deeper path applies in the place of the one above. The role `NoAccess` takes the access away on a path. A token without separate privileges ignores its own permissions, and the plan warns.

#### Examples

```bash
{{bin}} proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run   # plan, without writing
```

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --group ops --yes   # a group on every guest
```

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes   # a token, in single quotes
```

```bash
{{bin}} proxmox access acl grant --path / --role PVEAuditor --user ana@pve --no-propagate --yes   # only on the root, without propagating
```

```bash
{{bin}} proxmox access acl grant --path /storage/local --role PVEDatastoreUser --group ops --yes --json   # JSON envelope
```

### `{{bin}} proxmox access acl revoke`

Takes a role, on a path, from a user, a group or a token.

#### Syntax

```bash
{{bin}} proxmox access acl revoke --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | yes | R, O, L, S | Exact path where the permission was given. |
| `--role` `<role>` | – | text | – | yes | R, O, L, S | Role to take. |
| `--user` `<user>` | – | text | – | no | R, O, L, S | User who loses it. Use only one of `--user`, `--group` and `--token`. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group that loses it, without `@`. |
| `--token` `<token>` | – | text | – | no | R, O, L, S | Token that loses it, as `user@realm!token`. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`target`, `roleid`, `privs`, `type`, `subject`, `current`, `self`, `absent`, `needsAllowSelf`, `warning`, `method`, `path` and `params`) and `steps`. When the permission does not exist, `changed` comes `false`.

#### Persistent effects

Takes the permission out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Permissions.Modify` on the path of the permission. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--path` or `--role`, or none or more than one of who has it: `USAGE` (2).

A change that may take the access of SetupVibe to the server away, without `--allow-self`: `USAGE` (2). A local connection does not ask for it, because its access is the one of root on the node.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox access acl list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only takes what was given on this path. What comes from a group or from a path above stays: check with `proxmox access permissions`.

#### Examples

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run   # plan, without taking
```

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes   # takes from a user
```

```bash
{{bin}} proxmox access acl revoke --path /vms --role Operador --group ops --yes   # takes from a group
```

```bash
{{bin}} proxmox access acl revoke --path / --role PVEAuditor --token 'root@pam!setupvibe' --allow-self --dry-run   # plan on the token of the connection itself
```

```bash
{{bin}} proxmox access acl revoke --path /vms --role Operador --token 'ana@pve!painel' --yes --json   # JSON envelope
```

### `{{bin}} proxmox access permissions`

Shows the privileges in effect, as Proxmox adds up groups, roles and paths.

#### Syntax

```bash
{{bin}} proxmox access permissions [--connection <name>] [--subject <subject>] [--path <path>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--subject` `<subject>` | – | text | – | no | R, O, L, S | User `user@realm` or token `user@realm!token`. Without it, the access of the connection itself. |
| `--path` `<path>` | – | text | – | no | R, O, L, S | Only this path, such as `/vms/100`. |

#### Output

Table `PATH`, `PRIVILEGES` and `NOT BELOW IT`, with the privileges that do not go below the path. `data` carries `connection`, `subject` and `paths`, with `path`, `privs` and `notPropagated`. Without any privilege, a sentence says so and `paths` has no privileges.

#### Persistent effects

None. Read-only.

#### Permissions

None for the access of the connection itself. To see the one of another person or token, `Sys.Audit` on `/access`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Group in `--subject`, because Proxmox only answers for a user or a token, or an invalid format: `USAGE` (2). The message points to `proxmox access acl list --subject`. Unknown user or token: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without `--path`, it has the paths with some permission. For a guest that inherits from `/vms`, give `--path /vms/100`.

#### Examples

```bash
{{bin}} proxmox access permissions   # what this connection can do
```

```bash
{{bin}} proxmox access permissions --subject ana@pve   # what a user can do
```

```bash
{{bin}} proxmox access permissions --subject ana@pve --path /vms/100   # a user on one guest
```

```bash
{{bin}} proxmox access permissions --subject 'root@pam!setupvibe'   # a token, in single quotes
```

```bash
{{bin}} proxmox access permissions --subject ana@pve --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox firewall`

Groups the firewall of Proxmox: state, rules, security groups, aliases, IP sets, options, macros and log.

#### Syntax

```bash
{{bin}} proxmox firewall <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

| Subcommand | What it handles |
| --- | --- |
| `show` | state, policies and options, and whether ports 8006 and 22 are accepted |
| `rule` | rules: what comes in or goes out, and what to do with it |
| `group` | security groups, which are sets of rules with a name |
| `alias` | names of an address or a network |
| `ipset` | IP sets, which are lists of addresses |
| `options` | turns the firewall on or off and changes the policies |
| `macros` | services Proxmox knows, such as `SSH` |
| `log` | last lines of the log of a node or a machine |

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

There are three levels. Without an option, the command is about the datacenter; `--node` chooses a node, and `--guest`, a VM or a container. With the firewall of the datacenter off, no rule is in effect at any level. SDN networks, the `nftables` option, the fine settings of the node and the live log stay in the Proxmox interface.

#### Examples

```bash
{{bin}} proxmox firewall show   # state of the datacenter and of ports 8006 and 22
```

```bash
{{bin}} proxmox firewall rule list --guest 100   # rules of a machine
```

```bash
{{bin}} proxmox firewall group list   # groups and where they are used
```

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # checks before turning it on
```

```bash
{{bin}} proxmox firewall --help   # help of the group
```

### `{{bin}} proxmox firewall show`

Shows the state, the policies and the options of a firewall, and whether ports 8006 and 22 are accepted.

#### Syntax

```bash
{{bin}} proxmox firewall show [--connection <name>] [--node <node> | --guest <vmid>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

#### Output

Lines `Enabled`, `Input` and `Output` (except on a node), `Options` (only on a machine), `Other`, `Has`, `Port 8006`, `Port 22` and `Built-in`, with the IP set `management`. Warnings with `!` say that the firewall of the datacenter or this one is off, or that a card does not have the option `firewall`. `data` carries `connection` and `firewall`, with `level`, `enabled`, `effective`, `policyIn`, `policyOut`, `filters`, `other`, `counts`, `management`, `ssh`, `builtin` and `cardsWithout`. In `management` and `ssh`, `covered` says whether the port is accepted, `by`, the rule, and `reason`, what is missing.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, for the datacenter and the groups, `Sys.Audit` on `/nodes/<node>`, for a node, or `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

`--node` together with `--guest`: `USAGE` (2). Unknown node or machine: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`effective` comes `false` when the rules are not in effect, and `null` when the datacenter could not be read. `not covered` says that no rule surely accepts the port: Proxmox may still accept it through the IP set `management` or the local network.

#### Examples

```bash
{{bin}} proxmox firewall show   # firewall of the datacenter
```

```bash
{{bin}} proxmox firewall show --node pve1   # firewall of a node
```

```bash
{{bin}} proxmox firewall show --guest 100   # firewall of a machine, with its cards
```

```bash
{{bin}} proxmox firewall show --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall show --guest 100 --json   # JSON envelope
```

### `{{bin}} proxmox firewall rule`

Groups the reading and the changes of the rules: `list`, `add`, `set`, `move` and `remove`.

#### Syntax

```bash
{{bin}} proxmox firewall rule <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox reads the rules from top to bottom, and the first one that matches decides. A rule has no name: its position identifies it, and it changes when another rule enters, leaves or moves. Read the list before each change.

#### Examples

```bash
{{bin}} proxmox firewall rule list   # rules of the datacenter
```

```bash
{{bin}} proxmox firewall rule list --group web   # rules of a group
```

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro SSH --dry-run   # plan of a new rule
```

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --dry-run   # order before and after
```

```bash
{{bin}} proxmox firewall rule --help   # help of the group
```

### `{{bin}} proxmox firewall rule list`

Lists the rules of a level or of a group, in the order they are checked.

#### Syntax

```bash
{{bin}} proxmox firewall rule list [--connection <name>] [--node <node> | --guest <vmid> | --group <group>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |

#### Output

Table `POS`, `DIR`, `ACTION`, `MACRO`, `PROTO`, `SOURCE`, `DEST`, `SPORT`, `DPORT`, `IFACE`, `LOG`, `STATE` (`on` or `off`) and `COMMENT`. `data` carries `connection`, `level`, `rules` and `digest`. Each rule has `pos`, `direction`, `action`, `group`, `macro`, `proto`, `source`, `dest`, `sport`, `dport`, `iface`, `log`, `enabled`, `comment` and `coversManagement`, which marks the rule that lets SetupVibe reach port 8006.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, for the datacenter and the groups, `Sys.Audit` on `/nodes/<node>`, for a node, or `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

More than one level among `--node`, `--guest` and `--group`: `USAGE` (2). Unknown node, machine or group: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In a rule that uses a group, `DIR` has `group`, and `ACTION`, its name. The `digest` identifies the whole list and comes `null` when it is empty. `forward` rules are only read.

#### Examples

```bash
{{bin}} proxmox firewall rule list   # rules of the datacenter
```

```bash
{{bin}} proxmox firewall rule list --node pve1   # rules of a node
```

```bash
{{bin}} proxmox firewall rule list --guest 100   # rules of a machine
```

```bash
{{bin}} proxmox firewall rule list --group web   # rules of a group
```

```bash
{{bin}} proxmox firewall rule list --json   # has the digest of the list
```

### `{{bin}} proxmox firewall rule add`

Creates a rule, on and in the first position, unless you say otherwise.

#### Syntax

```bash
{{bin}} proxmox firewall rule add (--direction <direction> --action <action> | --use-group <group>) [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--pos <position>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | no | R, O, L, S | Direction of the traffic: `in` comes in and `out` goes out. Required without `--use-group`. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | `ACCEPT` accepts, `DROP` drops in silence and `REJECT` refuses with an answer. Required without `--use-group`. |
| `--use-group` `<group>` | – | text | – | no | R, O, L, S | Uses the rules of this security group, instead of `--direction` and `--action`. |
| `--macro` `<macro>` | – | text | – | no | R, O, L, S | Service Proxmox knows, such as `SSH` or `HTTPS`, with its own protocol and ports. |
| `--proto` `<protocol>` | – | text | – | no | R, O, L, S | Protocol, such as `tcp`, `udp` or `icmp`. |
| `--source` `<address>` | – | text | – | no | R, O, L, S | Where it comes from: address, network, range, list, `+name` of an IP set or name of an alias. Without it, anywhere. |
| `--dest` `<address>` | – | text | – | no | R, O, L, S | Where it goes to, in the same forms of `--source`. |
| `--sport` `<port>` | – | text | – | no | R, O, L, S | Source port: number, range `8000:8100` or list of up to 15. |
| `--dport` `<port>` | – | text | – | no | R, O, L, S | Destination port, in the same forms. Needs `--proto`. |
| `--iface` `<interface>` | – | text | – | no | R, O, L, S | Interface of the node, such as `vmbr0`, or card of the machine, such as `net0`. Not in the rules of a group. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | no | R, O, L, S | Level at which the use of the rule goes to the firewall log. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Creates the rule on, which is the default. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates the rule off. |
| `--pos` `<position>` | – | text | `0` | no | R, O, L, S | Position of the new rule. `0` is the first. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Creates the rule in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, for the datacenter and the groups, `Sys.Modify` on `/nodes/<node>`, for a node, or `VM.Config.Network` on `/vms/<vmid>`, for a machine, and the read privileges of the same level. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--direction` and `--action`, and without `--use-group`: `USAGE` (2). With `--use-group`, only `--iface`, `--comment`, `--enable`, `--disable` and `--pos` go.

Invalid value, port without a protocol, more than 15 ports, `--iface` in a rule of a group or `--enable` together with `--disable`: `USAGE` (2). Unknown macro, group, alias or IP set: `NOT_FOUND` (6).

More than one level among `--node`, `--guest` and `--group`: `USAGE` (2). Unknown node, machine or group: `NOT_FOUND` (6).

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall rule list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox puts every new rule first. With `--pos` above `0`, it is created off, moved and only then turned on. If a step fails, the message says that the rule exists and is off. A group cannot use another group. Proxmox refuses a `--proto` or `--dport` with a value other than the one the macro sets.

#### Examples

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --comment Gerencia --dry-run   # plan of the management rule
```

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro SSH --source 10.0.0.0/24 --node pve1 --yes   # SSH from a network to a node
```

```bash
{{bin}} proxmox firewall rule add --group web --direction in --action ACCEPT --proto tcp --dport 443 --yes   # rule inside a group
```

```bash
{{bin}} proxmox firewall rule add --use-group web --guest 100 --yes   # uses the group in a machine
```

```bash
{{bin}} proxmox firewall rule add --direction in --action DROP --source 203.0.113.0/24 --pos 2 --yes --json   # in the third position, as JSON
```

### `{{bin}} proxmox firewall rule set`

Changes a rule, or turns it on and off. What is not mentioned stays.

#### Syntax

```bash
{{bin}} proxmox firewall rule set <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--direction <direction>] [--action <action>] [--use-group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | text | – | yes | R, O, L, S | Position of the rule, as in `proxmox firewall rule list`. The first one is `0`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | no | R, O, L, S | Direction of the traffic: `in` comes in and `out` goes out. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | `ACCEPT` accepts, `DROP` drops in silence and `REJECT` refuses with an answer. |
| `--use-group` `<group>` | – | text | – | no | R, O, L, S | Changes the security group of a rule that already uses one. |
| `--macro` `<macro>` | – | text | – | no | R, O, L, S | Service Proxmox knows, such as `SSH` or `HTTPS`, with its own protocol and ports. An empty value takes it out. |
| `--proto` `<protocol>` | – | text | – | no | R, O, L, S | Protocol, such as `tcp`, `udp` or `icmp`. An empty value takes it out. |
| `--source` `<address>` | – | text | – | no | R, O, L, S | Where it comes from: address, network, range, list, `+name` of an IP set or name of an alias. An empty value takes it from anywhere. |
| `--dest` `<address>` | – | text | – | no | R, O, L, S | Where it goes to, in the same forms of `--source`. An empty value takes it out. |
| `--sport` `<port>` | – | text | – | no | R, O, L, S | Source port: number, range `8000:8100` or list of up to 15. An empty value takes it out. |
| `--dport` `<port>` | – | text | – | no | R, O, L, S | Destination port, in the same forms. Needs `--proto`. An empty value takes it out. |
| `--iface` `<interface>` | – | text | – | no | R, O, L, S | Interface of the node, such as `vmbr0`, or card of the machine, such as `net0`. Not in the rules of a group. An empty value takes it out. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | no | R, O, L, S | Level at which the use of the rule goes to the firewall log. An empty value takes it out. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the rule on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the rule off, without removing it. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. Each item of `changes` has `field`, `current` and `next`. With the values it already has, `changed` comes `false` and nothing is sent. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Changes the rule in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, for the datacenter and the groups, `Sys.Modify` on `/nodes/<node>`, for a node, or `VM.Config.Network` on `/vms/<vmid>`, for a machine, and the read privileges of the same level. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No value to change, `--use-group` in a rule that uses no group, or a field that comes from the group in a rule that uses one: `USAGE` (2).

Position that is not a whole number: `USAGE` (2). Position without a rule: `NOT_FOUND` (6).

Invalid value, port without a protocol, more than 15 ports, `--iface` in a rule of a group or `--enable` together with `--disable`: `USAGE` (2). Unknown macro, group, alias or IP set: `NOT_FOUND` (6).

More than one level among `--node`, `--guest` and `--group`: `USAGE` (2). Unknown node, machine or group: `NOT_FOUND` (6).

List other than the one expected in `--expect`, or changed between the plan and the request: `USAGE` (2), and nothing is sent.

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall rule list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An empty value is written with `=`, as in `--source=`. `--dry-run` does not check `--expect`: it shows the present list. To change the port of a rule with a macro, take the macro out with `--macro=` and give `--proto`.

#### Examples

```bash
{{bin}} proxmox firewall rule set 2 --dport 8443 --dry-run   # shows the port before and after
```

```bash
{{bin}} proxmox firewall rule set 2 --source= --yes   # takes it from anywhere
```

```bash
{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 443 --yes   # replaces the macro with a port
```

```bash
{{bin}} proxmox firewall rule set 0 --disable --guest 100 --yes   # turns off the first rule of a machine
```

```bash
{{bin}} proxmox firewall rule set 1 --source +gerencia --group web --yes --json   # rule of a group, as JSON
```

### `{{bin}} proxmox firewall rule move`

Moves a rule to another position. The first one that matches decides.

#### Syntax

```bash
{{bin}} proxmox firewall rule move <position> --to <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | text | – | yes | R, O, L, S | Position of the rule, as in `proxmox firewall rule list`. The first one is `0`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--to` `<position>` | – | text | – | yes | R, O, L, S | Position the rule ends in. `0` is the first. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `digest`, `pos`, `to`, `rule`, `rules`, `order`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. `order` has the present positions (`current`) and the new order (`next`). When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Changes the order of the rules in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, for the datacenter and the groups, `Sys.Modify` on `/nodes/<node>`, for a node, or `VM.Config.Network` on `/vms/<vmid>`, for a machine, and the read privileges of the same level. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--to`: `USAGE` (2).

Position that is not a whole number: `USAGE` (2). Position without a rule: `NOT_FOUND` (6).

More than one level among `--node`, `--guest` and `--group`: `USAGE` (2). Unknown node, machine or group: `NOT_FOUND` (6).

List other than the one expected in `--expect`, or changed between the plan and the request: `USAGE` (2), and nothing is sent.

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall rule list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--to` is the final position, already counted without the rule in its old place. The rules between the two positions change number. Moving to the position it is in sends nothing.

#### Examples

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --dry-run   # shows the new order
```

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --yes   # takes it to the top
```

```bash
{{bin}} proxmox firewall rule move 0 --to 2 --guest 100 --yes   # rule of a machine
```

```bash
{{bin}} proxmox firewall rule move 1 --to 3 --group web --yes   # rule of a group
```

```bash
{{bin}} proxmox firewall rule move 1 --to 0 --node pve1 --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall rule remove`

Removes a rule by its position.

#### Syntax

```bash
{{bin}} proxmox firewall rule remove <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | text | – | yes | R, O, L, S | Position of the rule, as in `proxmox firewall rule list`. The first one is `0`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Takes the rule out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` on `/`, for the datacenter and the groups, `Sys.Modify` on `/nodes/<node>`, for a node, or `VM.Config.Network` on `/vms/<vmid>`, for a machine, and the read privileges of the same level. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Position that is not a whole number: `USAGE` (2). Position without a rule: `NOT_FOUND` (6).

More than one level among `--node`, `--guest` and `--group`: `USAGE` (2). Unknown node, machine or group: `NOT_FOUND` (6).

List other than the one expected in `--expect`, or changed between the plan and the request: `USAGE` (2), and nothing is sent.

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall rule list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The plan shows the whole rule. The ones after it move up one position: to remove several, start with the last. To suspend a rule without losing it, use `proxmox firewall rule set` with `--disable`.

#### Examples

```bash
{{bin}} proxmox firewall rule remove 3 --dry-run   # shows the rule that goes
```

```bash
{{bin}} proxmox firewall rule remove 3   # asks before removing
```

```bash
{{bin}} proxmox firewall rule remove 3 --yes   # removes without asking
```

```bash
{{bin}} proxmox firewall rule remove 0 --guest 100 --yes   # rule of a machine
```

```bash
{{bin}} proxmox firewall rule remove 1 --group web --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall group`

Groups the security groups: `list`, `show`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox firewall group <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A security group is a set of rules with a name, kept in the datacenter. It only applies where a rule uses it, with `proxmox firewall rule add --use-group`. Changing the group changes all those places.

#### Examples

```bash
{{bin}} proxmox firewall group list   # groups and where they are used
```

```bash
{{bin}} proxmox firewall group show web   # one group with its rules
```

```bash
{{bin}} proxmox firewall group create web --dry-run   # plan of a new group
```

```bash
{{bin}} proxmox firewall group remove web --dry-run   # what goes with the group
```

```bash
{{bin}} proxmox firewall group --help   # help of the group
```

### `{{bin}} proxmox firewall group list`

Lists the security groups with the number of rules, the places that use them and the comment.

#### Syntax

```bash
{{bin}} proxmox firewall group list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `GROUP`, `RULES`, `USED BY` and `COMMENT`. `data` carries `connection`, `groups` (`group`, `comment`, `rules` and `usedBy`) and `notRead`, with the places that could not be read.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. To find every use, it also needs `Sys.Audit` on `/nodes` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not show the machines the token cannot see, and a use in them is not in the plan.

#### Examples

```bash
{{bin}} proxmox firewall group list   # every group
```

```bash
{{bin}} proxmox firewall group list --connection casa   # groups of one connection
```

```bash
{{bin}} proxmox firewall group list -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox firewall group list --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall group list --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox firewall group show`

Shows one security group with its rules and the places that use it.

#### Syntax

```bash
{{bin}} proxmox firewall group show <group> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the security group, as in `proxmox firewall group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Lines `Comment` and `Used by` and the table of rules, as in `proxmox firewall rule list`. `data` carries `connection`, `group` (`group`, `comment`, `rules`, `digest` and `usedBy`) and `notRead`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. To find every use, it also needs `Sys.Audit` on `/nodes` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown group: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not show the machines the token cannot see, and a use in them is not in the plan.

#### Examples

```bash
{{bin}} proxmox firewall group show web   # rules and uses
```

```bash
{{bin}} proxmox firewall group show web --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall group show web -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox firewall group show web --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall group show web --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox firewall group create`

Creates an empty security group.

#### Syntax

```bash
{{bin}} proxmox firewall group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the new group: it starts with a letter and has 2 to 18 letters, digits, hyphens and underscores. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `comment`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the group in the datacenter. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Name that exists or outside the format (it starts with a letter and has 2 to 18 letters, digits, hyphens and underscores): `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The rules enter afterwards, with `proxmox firewall rule add --group`. The group only applies in the places where a rule uses it.

#### Examples

```bash
{{bin}} proxmox firewall group create web --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox firewall group create web --yes   # creates without asking
```

```bash
{{bin}} proxmox firewall group create web --comment Sites --yes   # with a comment
```

```bash
{{bin}} proxmox firewall group create web --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox firewall group create web --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall group set`

Changes the comment or the name of a security group.

#### Syntax

```bash
{{bin}} proxmox firewall group set <group> [--connection <name>] [--comment <text>] [--rename <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the security group, as in `proxmox firewall group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--rename` `<name>` | – | text | – | no | R, O, L, S | New name of the group, in the same format of the creation. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `changes`, `method`, `path` and `params`) and `steps`. With the values it already has, `changed` comes `false` and nothing is sent.

#### Persistent effects

Changes the group in the datacenter. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--comment` and `--rename`, or a new name that is invalid or taken: `USAGE` (2). Unknown group: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox puts the new name in every rule that uses the group. The rules of the group change with `proxmox firewall rule set --group`.

#### Examples

```bash
{{bin}} proxmox firewall group set web --comment Sites --dry-run   # comment before and after
```

```bash
{{bin}} proxmox firewall group set web --comment= --yes   # takes the comment out
```

```bash
{{bin}} proxmox firewall group set web --rename sites --yes   # changes the name
```

```bash
{{bin}} proxmox firewall group set web --rename sites --comment Sites --yes   # changes both
```

```bash
{{bin}} proxmox firewall group set web --comment Sites --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall group remove`

Removes a security group that no rule uses, with its rules.

#### Syntax

```bash
{{bin}} proxmox firewall group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the security group, as in `proxmox firewall group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `rules`, `usedBy`, `notRead` and `runs`) and `steps`.

#### Persistent effects

Takes the group and its rules out of the datacenter. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`. To find every use, it also needs `Sys.Audit` on `/nodes` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Group in use in a rule, with the list of places, or a place that could not be read: `USAGE` (2). Unknown name: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox only removes an empty group, so the rules go first, from the last to the first. If something fails halfway, repeat the command. Proxmox does not show the machines the token cannot see, and a use in them is not in the plan.

#### Examples

```bash
{{bin}} proxmox firewall group remove web --dry-run   # rules that go and uses
```

```bash
{{bin}} proxmox firewall group remove web   # asks before removing
```

```bash
{{bin}} proxmox firewall group remove web --yes   # removes without asking
```

```bash
{{bin}} proxmox firewall group remove web --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox firewall group remove web --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall alias`

Groups the aliases, which name an address or a network: `list`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox firewall alias <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An alias of the datacenter serves every level, and the one of a machine, only that machine. A node has no aliases of its own. In a rule, write the name in `--source` or `--dest`.

#### Examples

```bash
{{bin}} proxmox firewall alias list   # aliases of the datacenter
```

```bash
{{bin}} proxmox firewall alias list --guest 100   # aliases of a machine
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run   # plan of an alias
```

```bash
{{bin}} proxmox firewall alias remove escritorio --dry-run   # shows where it is used
```

```bash
{{bin}} proxmox firewall alias --help   # help of the group
```

### `{{bin}} proxmox firewall alias list`

Lists the aliases of the datacenter or of a machine.

#### Syntax

```bash
{{bin}} proxmox firewall alias list [--connection <name>] [--guest <vmid>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

#### Output

Table `NAME`, `ADDRESS` and `COMMENT`. `data` carries `connection` and `aliases`, each with `name`, `cidr` and `comment`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, for the datacenter, or `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown machine: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With `--guest`, it shows only the ones of the machine. The ones of the datacenter also apply to it.

#### Examples

```bash
{{bin}} proxmox firewall alias list   # aliases of the datacenter
```

```bash
{{bin}} proxmox firewall alias list --guest 100   # aliases of a machine
```

```bash
{{bin}} proxmox firewall alias list --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall alias list --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall alias list --guest 100 --json   # of a machine, as JSON
```

### `{{bin}} proxmox firewall alias create`

Creates an alias.

#### Syntax

```bash
{{bin}} proxmox firewall alias create <name> --cidr <cidr> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the new alias: it starts with a letter and has 2 to 64 letters, digits, hyphens and underscores. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--cidr` `<cidr>` | – | text | – | yes | R, O, L, S | Address or network, such as `203.0.113.0/24`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `cidr`, `comment`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the alias in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--cidr` or with an invalid address: `USAGE` (2). Unknown machine: `NOT_FOUND` (6).

Name that exists or outside the format (it starts with a letter and has 2 to 64 letters, digits, hyphens and underscores): `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall alias list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Creating an alias changes no access. It only applies when a rule or an IP set uses it.

#### Examples

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --yes   # a network
```

```bash
{{bin}} proxmox firewall alias create painel --cidr 10.0.0.9 --comment Painel --yes   # one address, with a comment
```

```bash
{{bin}} proxmox firewall alias create banco --cidr 10.0.0.20 --guest 100 --yes   # for one machine only
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall alias set`

Changes the address or the comment of an alias. The rules that use it follow.

#### Syntax

```bash
{{bin}} proxmox firewall alias set <name> [--connection <name>] [--guest <vmid>] [--cidr <cidr>] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the alias, as in `proxmox firewall alias list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--cidr` `<cidr>` | – | text | – | no | R, O, L, S | Address or network, such as `203.0.113.0/24`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. With the values it already has, `changed` comes `false` and nothing is sent. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Changes the alias in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--cidr` and `--comment`, or with an invalid address: `USAGE` (2). Unknown alias or machine: `NOT_FOUND` (6).

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall alias list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The name does not change: create another alias, put it in the rules and remove the old one.

#### Examples

```bash
{{bin}} proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --dry-run   # address before and after
```

```bash
{{bin}} proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --yes   # changes the address
```

```bash
{{bin}} proxmox firewall alias set escritorio --comment= --yes   # takes the comment out
```

```bash
{{bin}} proxmox firewall alias set banco --cidr 10.0.0.21 --guest 100 --yes   # alias of a machine
```

```bash
{{bin}} proxmox firewall alias set escritorio --comment Sede --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall alias remove`

Removes an alias that nothing uses.

#### Syntax

```bash
{{bin}} proxmox firewall alias remove <name> [--connection <name>] [--guest <vmid>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the alias, as in `proxmox firewall alias list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `cidr`, `usedBy`, `notRead`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the alias out of Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. To find every use, it also needs `Sys.Audit` on `/nodes` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Alias in use in a rule or an IP set, with the list of places, or a place that could not be read: `USAGE` (2). Unknown name: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall alias list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not show the machines the token cannot see, and a use in them is not in the plan.

#### Examples

```bash
{{bin}} proxmox firewall alias remove escritorio --dry-run   # shows where it is used
```

```bash
{{bin}} proxmox firewall alias remove escritorio   # asks before removing
```

```bash
{{bin}} proxmox firewall alias remove escritorio --yes   # removes without asking
```

```bash
{{bin}} proxmox firewall alias remove banco --guest 100 --yes   # alias of a machine
```

```bash
{{bin}} proxmox firewall alias remove escritorio --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall ipset`

Groups the IP sets: `list`, `show`, `create`, `remove`, `add` and `delete`.

#### Syntax

```bash
{{bin}} proxmox firewall ipset <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An IP set is a list of addresses and networks with a name. In a rule it goes with `+`, as in `--source +gerencia`. The IP set `management`, in the datacenter, is special: Proxmox takes port 8006, SSH and the consoles from it, without a rule.

#### Examples

```bash
{{bin}} proxmox firewall ipset list   # IP sets of the datacenter
```

```bash
{{bin}} proxmox firewall ipset show gerencia   # addresses of an IP set
```

```bash
{{bin}} proxmox firewall ipset create gerencia --dry-run   # plan of an IP set
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run   # plan of an entry
```

```bash
{{bin}} proxmox firewall ipset --help   # help of the group
```

### `{{bin}} proxmox firewall ipset list`

Lists the IP sets of the datacenter or of a machine.

#### Syntax

```bash
{{bin}} proxmox firewall ipset list [--connection <name>] [--guest <vmid>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

#### Output

Table `NAME`, `ENTRIES` and `COMMENT`. `data` carries `connection` and `ipsets`, each with `name`, `comment` and `entries`, the number of them.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, for the datacenter, or `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown machine: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The addresses of each IP set are in `proxmox firewall ipset show`.

#### Examples

```bash
{{bin}} proxmox firewall ipset list   # IP sets of the datacenter
```

```bash
{{bin}} proxmox firewall ipset list --guest 100   # IP sets of a machine
```

```bash
{{bin}} proxmox firewall ipset list --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall ipset list --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall ipset list --guest 100 --json   # of a machine, as JSON
```

### `{{bin}} proxmox firewall ipset show`

Shows the entries of an IP set.

#### Syntax

```bash
{{bin}} proxmox firewall ipset show <name> [--connection <name>] [--guest <vmid>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the IP set, as in `proxmox firewall ipset list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

#### Output

Line `Comment` and table `ADDRESS`, `ENTRY` (`in` or `left out`) and `COMMENT`. `data` carries `connection` and `ipset`, with `name`, `comment` and `entries` (`cidr`, `nomatch` and `comment`).

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, for the datacenter, or `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown IP set or machine: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An entry `left out` stays out of the IP set, even inside a larger network that is in it.

#### Examples

```bash
{{bin}} proxmox firewall ipset show gerencia   # IP set of the datacenter
```

```bash
{{bin}} proxmox firewall ipset show clientes --guest 100   # IP set of a machine
```

```bash
{{bin}} proxmox firewall ipset show gerencia --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall ipset show gerencia --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall ipset show clientes --guest 100 --json   # of a machine, as JSON
```

### `{{bin}} proxmox firewall ipset create`

Creates an empty IP set.

#### Syntax

```bash
{{bin}} proxmox firewall ipset create <name> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the new IP set: it starts with a letter and has 2 to 64 letters, digits, hyphens and underscores. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `comment`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Creates the IP set in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Name that exists or outside the format (it starts with a letter and has 2 to 64 letters, digits, hyphens and underscores): `USAGE` (2).

Unknown machine: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall ipset list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The IP set starts without addresses. Add each one with `proxmox firewall ipset add`. The name and the comment do not change afterwards.

#### Examples

```bash
{{bin}} proxmox firewall ipset create gerencia --dry-run   # plan, without creating
```

```bash
{{bin}} proxmox firewall ipset create gerencia --yes   # creates without asking
```

```bash
{{bin}} proxmox firewall ipset create gerencia --comment Administradores --yes   # with a comment
```

```bash
{{bin}} proxmox firewall ipset create clientes --guest 100 --yes   # for one machine only
```

```bash
{{bin}} proxmox firewall ipset create gerencia --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall ipset remove`

Removes an IP set that no rule uses.

#### Syntax

```bash
{{bin}} proxmox firewall ipset remove <name> [--connection <name>] [--guest <vmid>] [--force] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the IP set, as in `proxmox firewall ipset list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--force` | – | flag | `false` | no | R, O, L, S | Removes the IP set with its entries. It does not apply to an IP set in use. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `entries`, `needsForce`, `usedBy`, `notRead`, `method`, `path` and `params`) and `steps`.

#### Persistent effects

Takes the IP set out of Proxmox and, with `--force`, its entries. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. To find every use, it also needs `Sys.Audit` on `/nodes` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

IP set in use in a rule, with the list of places, or a place that could not be read: `USAGE` (2). Unknown name: `NOT_FOUND` (6).

IP set with entries, without `--force`, or entries that changed after the plan: `USAGE` (2).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall ipset list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not show the machines the token cannot see, and a use in them is not in the plan.

#### Examples

```bash
{{bin}} proxmox firewall ipset remove gerencia --dry-run   # entries and uses
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --yes   # empty IP set
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --force --yes   # with its entries
```

```bash
{{bin}} proxmox firewall ipset remove clientes --guest 100 --force --yes   # IP set of a machine
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --force --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall ipset add`

Puts an address, a network or an alias in an IP set.

#### Syntax

```bash
{{bin}} proxmox firewall ipset add <name> <cidr> [--connection <name>] [--guest <vmid>] [--nomatch] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the IP set, as in `proxmox firewall ipset list`. |
| `cidr` | – | text | – | yes | R, O, L, S | Address, network such as `10.0.0.0/24` or name of an alias. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--nomatch` | – | flag | `false` | no | R, O, L, S | Leaves this address out of the IP set, inside a larger network that is in it. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `entry`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Puts the entry in the IP set. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid address, `0.0.0.0/0` or an entry that exists: `USAGE` (2). Unknown IP set, alias or machine: `NOT_FOUND` (6).

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall ipset show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The entry applies at once in every rule that uses the IP set. To change an entry, take it out and put it in again.

#### Examples

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run   # plan, without writing
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --comment Rede --yes   # a network, with a comment
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.9 --nomatch --yes   # leaves one address out
```

```bash
{{bin}} proxmox firewall ipset add clientes 203.0.113.0/24 --guest 100 --yes   # IP set of a machine
```

```bash
{{bin}} proxmox firewall ipset add gerencia escritorio --yes --json   # an alias, as JSON
```

### `{{bin}} proxmox firewall ipset delete`

Takes an entry out of an IP set.

#### Syntax

```bash
{{bin}} proxmox firewall ipset delete <name> <cidr> [--connection <name>] [--guest <vmid>] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the IP set, as in `proxmox firewall ipset list`. |
| `cidr` | – | text | – | yes | R, O, L, S | Address, network such as `10.0.0.0/24` or name of an alias. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `name`, `entry`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Takes the entry out of the IP set. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown IP set, entry or machine: `NOT_FOUND` (6).

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall ipset show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It only takes out the entry as written, not a part of it. To leave an address out of a network of the IP set, use `proxmox firewall ipset add` with `--nomatch`.

#### Examples

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24 --dry-run   # plan, without taking it out
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24   # asks before taking it out
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.9 --yes   # takes it out without asking
```

```bash
{{bin}} proxmox firewall ipset delete clientes 203.0.113.0/24 --guest 100 --yes   # IP set of a machine
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24 --yes --json   # JSON envelope
```

### `{{bin}} proxmox firewall options`

Groups the changes of the options of the firewall, in `set`.

#### Syntax

```bash
{{bin}} proxmox firewall options <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

To read them, use `proxmox firewall show`.

#### Examples

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # checks before turning it on
```

```bash
{{bin}} proxmox firewall options set --policy-in DROP --dry-run   # plan of the input policy
```

```bash
{{bin}} proxmox firewall options set --guest 100 --enable --dry-run   # firewall of a machine
```

```bash
{{bin}} proxmox firewall options set --node pve1 --enable --dry-run   # firewall of a node
```

```bash
{{bin}} proxmox firewall options --help   # help of the group
```

### `{{bin}} proxmox firewall options set`

Turns a firewall on or off and changes the policies and the options of a machine. What is not mentioned stays.

#### Syntax

```bash
{{bin}} proxmox firewall options set [--connection <name>] [--node <node> | --guest <vmid>] [--enable | --disable] [--policy-in <policy>] [--policy-out <policy>] [--dhcp | --no-dhcp] [--ipfilter | --no-ipfilter] [--macfilter | --no-macfilter] [--ndp | --no-ndp] [--radv | --no-radv] [--allow-lockout] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the firewall of the level on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the firewall of the level off. |
| `--policy-in` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | What to do with what comes in and no rule decides. Not with `--node`. |
| `--policy-out` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | What to do with what goes out and no rule decides. Not with `--node`. |
| `--dhcp` | – | flag | `false` | no | R, O, L, S | Lets the machine get its address by DHCP. Only with `--guest`. |
| `--no-dhcp` | – | flag | `false` | no | R, O, L, S | Turns `--dhcp` off. Only with `--guest`. |
| `--ipfilter` | – | flag | `false` | no | R, O, L, S | Only lets the machine use its own addresses. Only with `--guest`. |
| `--no-ipfilter` | – | flag | `false` | no | R, O, L, S | Turns `--ipfilter` off. Only with `--guest`. |
| `--macfilter` | – | flag | `false` | no | R, O, L, S | Only lets the machine use its own MAC address. Only with `--guest`. |
| `--no-macfilter` | – | flag | `false` | no | R, O, L, S | Turns `--macfilter` off. Only with `--guest`. |
| `--ndp` | – | flag | `false` | no | R, O, L, S | Lets the machine find its neighbors by IPv6 (NDP). Only with `--guest`. |
| `--no-ndp` | – | flag | `false` | no | R, O, L, S | Turns `--ndp` off. Only with `--guest`. |
| `--radv` | – | flag | `false` | no | R, O, L, S | Lets the machine announce itself as an IPv6 router. Only with `--guest`. |
| `--no-radv` | – | flag | `false` | no | R, O, L, S | Turns `--radv` off. Only with `--guest`. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`level`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` and `params`) and `steps`. With the values it already has, `changed` comes `false` and nothing is sent. When the change touches port 8006, `management` says whether it is still accepted, `needsAllowLockout`, whether `--allow-lockout` is missing, and `managementCommand`, the rule that solves it.

#### Persistent effects

Changes the options of the firewall in Proxmox. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`, for the datacenter, the same ones on `/nodes/<node>`, for a node, or `VM.Config.Network` and `VM.Audit` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Nothing to change, an invalid value, an option together with its opposite, a policy with `--node` or an option of a machine without `--guest`: `USAGE` (2).

`--node` together with `--guest`: `USAGE` (2). Unknown node or machine: `NOT_FOUND` (6).

A change that may close port 8006 to SetupVibe and to the web interface of Proxmox, without `--allow-lockout`: `USAGE` (2), with the reason and the rule to create first. On a local connection, the refusal becomes a warning.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox firewall show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In Proxmox, the firewall of the datacenter and the one of each machine start off, and the one of a node, on. Without a saved policy, what comes in is dropped (`DROP`) and what goes out is accepted (`ACCEPT`). The rules of a machine only reach the cards with the option `firewall`, which changes with `proxmox guest nic set`.

#### Examples

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # says whether the management is covered
```

```bash
{{bin}} proxmox firewall options set --enable --yes   # turns the firewall of the datacenter on
```

```bash
{{bin}} proxmox firewall options set --policy-in DROP --policy-out ACCEPT --yes   # policies of the datacenter
```

```bash
{{bin}} proxmox firewall options set --node pve1 --disable --yes   # turns the firewall of a node off
```

```bash
{{bin}} proxmox firewall options set --guest 100 --enable --ipfilter --yes --json   # turns it on in a machine, as JSON
```

### `{{bin}} proxmox firewall macros`

Lists the services Proxmox knows, to use in `--macro`.

#### Syntax

```bash
{{bin}} proxmox firewall macros [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

Table `MACRO` and `DESCRIPTION`. `data` carries `connection` and `macros`, each with `macro` and `description`.

#### Persistent effects

None. Read-only.

#### Permissions

Any token the server accepts reads the macros. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The list comes from the server and changes with the version of Proxmox. It does not have the ports of each macro.

#### Examples

```bash
{{bin}} proxmox firewall macros   # every macro
```

```bash
{{bin}} proxmox firewall macros --connection casa   # macros of one server
```

```bash
{{bin}} proxmox firewall macros -c casa   # with the alias of the option
```

```bash
{{bin}} proxmox firewall macros --json   # JSON envelope
```

```bash
{{bin}} proxmox firewall macros --connection casa --json   # chosen connection, as JSON
```

### `{{bin}} proxmox firewall log`

Shows the last lines of the firewall log of a node or of a machine.

#### Syntax

```bash
{{bin}} proxmox firewall log (--node <node> | --guest <vmid>) [--connection <name>] [--lines <count>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--lines` `<count>` | – | text | `50` | no | R, O, L, S | How many lines to show, from `1`. |

#### Output

The lines of the log, from the oldest to the newest, or `The log is empty.` `data` carries `connection`, `level` and `lines`, each with `n` and `text`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Syslog` on `/nodes/<node>`, for a node, or `VM.Console` on `/vms/<vmid>`, for a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--node` and `--guest`, because the datacenter has no log of its own, or with an invalid `--lines`: `USAGE` (2).

`--node` together with `--guest`: `USAGE` (2). Unknown node or machine: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only what has a log level goes to the log, in the rule (`--log`) or in the options of Proxmox. It is read once: to follow it live, use the Proxmox interface.

#### Examples

```bash
{{bin}} proxmox firewall log --node pve1   # log of a node
```

```bash
{{bin}} proxmox firewall log --guest 100   # log of a machine
```

```bash
{{bin}} proxmox firewall log --node pve1 --lines 200   # more lines
```

```bash
{{bin}} proxmox firewall log --guest 100 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox firewall log --guest 100 --lines 20 --json   # JSON envelope
```

### `{{bin}} proxmox cluster`

Reads the cluster, changes the options of the datacenter, creates a cluster and removes a node.

#### Syntax

```bash
{{bin}} proxmox cluster <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

| Subcommand | What it handles |
| --- | --- |
| `status` | name, quorum, votes and nodes |
| `options` | options of the datacenter: `show` and `set` |
| `create` | creates a cluster with the node of the local connection |
| `join-info` | what another node needs to join |
| `join` | checks the entry and shows the `pvecm add` |
| `node` | takes a node out of the cluster: `remove` |

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Creating a cluster and removing a node only run through a local connection. Joining a cluster is always done with `pvecm add`, in the terminal of the node.

#### Examples

```bash
{{bin}} proxmox cluster status   # quorum, votes and nodes
```

```bash
{{bin}} proxmox cluster options show   # options of the datacenter
```

```bash
{{bin}} proxmox cluster join-info   # data for another node to join
```

```bash
{{bin}} proxmox cluster create lab --dry-run   # plan of a new cluster
```

```bash
{{bin}} proxmox cluster --help   # help of the group
```

### `{{bin}} proxmox cluster status`

Shows the name, the quorum and the votes of the cluster, with its nodes.

#### Syntax

```bash
{{bin}} proxmox cluster status [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

`Cluster`, `Quorum`, `Votes` with the votes present, expected and needed, and a table with node, id in corosync, address, state, votes and links. Outside a cluster, `This server is not in a cluster.` and the node itself. `data` carries `connection` and `cluster`, with `clustered`, `name`, `quorate`, `votes` (`expected`, `total` and `needed`), `nodes` (`name`, `id`, `address`, `online`, `votes`, `local` and `links`) and `warning`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A cluster without quorum still answers, with a notice in `warning`: the high availability is stopped, and Proxmox refuses changes until enough nodes are back.

#### Examples

```bash
{{bin}} proxmox cluster status   # with a single registered connection
```

```bash
{{bin}} proxmox cluster status --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox cluster status -c casa --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster status --json | jq '.data.cluster.quorate'   # only the quorum
```

```bash
{{bin}} proxmox cluster status --json | jq '.data.cluster.nodes[] | select(.online | not) | .name'   # nodes that are off
```

### `{{bin}} proxmox cluster options`

Groups the reading and the change of the options of the datacenter: `show` and `set`.

#### Syntax

```bash
{{bin}} proxmox cluster options <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The options apply to every node of the cluster. A server on its own has them too.

#### Examples

```bash
{{bin}} proxmox cluster options show   # values and defaults
```

```bash
{{bin}} proxmox cluster options show --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster options set --max-workers 8 --dry-run   # plan of a change
```

```bash
{{bin}} proxmox cluster options set --email-from= --dry-run   # plan of going back to the default
```

```bash
{{bin}} proxmox cluster options --help   # help of the group
```

### `{{bin}} proxmox cluster options show`

Shows the options of the datacenter with their value or the default of Proxmox.

#### Syntax

```bash
{{bin}} proxmox cluster options show [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

One line per option, with `(default)` on what is at its default, and apart from them the ones SetupVibe only reads. `data` carries `connection`, `options` (`name`, `value`, `default` and `isDefault`), `other` (`name` and `value`), `complete` and `warning`. A credential kept in the proxy comes out masked.

#### Persistent effects

None. Read-only.

#### Permissions

Any token can read, but without `Sys.Audit` on `/` Proxmox only gives part of the options, without an error. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With `complete: false`, an option shown as default may have another value on the server. Give the token `Sys.Audit` on `/` to see them all.

#### Examples

```bash
{{bin}} proxmox cluster options show   # with a single registered connection
```

```bash
{{bin}} proxmox cluster options show --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox cluster options show --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster options show --json | jq '.data.complete'   # whether everything was read
```

```bash
{{bin}} proxmox cluster options show --json | jq '.data.options[] | select(.isDefault | not)'   # only what was set
```

### `{{bin}} proxmox cluster options set`

Changes the options of the datacenter. An empty value goes back to the default.

#### Syntax

```bash
{{bin}} proxmox cluster options set [--connection <name>] [--keyboard <layout>] [--language <language>] [--console <viewer>] [--migration-type <type>] [--migration-network <cidr>] [--bwlimit <limits>] [--mac-prefix <prefix>] [--email-from <address>] [--http-proxy <url>] [--ha-shutdown-policy <policy>] [--description <text>] [--max-workers <count>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--keyboard` `<layout>` | – | text | – | no | R, O, L, S | Keyboard layout of the console of the VMs, such as `pt-br` or `en-us`. |
| `--language` `<language>` | – | text | – | no | R, O, L, S | Language of the Proxmox web interface, such as `pt_BR` or `en`. |
| `--console` `<viewer>` | – | `html5`, `vv`, `xtermjs` | – | no | R, O, L, S | Console the Proxmox web interface opens: noVNC, SPICE or xterm.js. |
| `--migration-type` `<type>` | – | `secure`, `insecure` | – | no | R, O, L, S | How the memory of a machine goes from one node to another. `insecure` is not encrypted. |
| `--migration-network` `<cidr>` | – | text | – | no | R, O, L, S | Network used by the migrations, such as `10.10.0.0/24`. |
| `--bwlimit` `<limits>` | – | text | – | no | R, O, L, S | Limits in KiB/s for `default`, `restore`, `migration`, `clone` and `move`, separated by commas. |
| `--mac-prefix` `<prefix>` | – | text | – | no | R, O, L, S | Start of the MAC address of new network cards. The Proxmox default is `BC:24:11`. |
| `--email-from` `<address>` | – | text | – | no | R, O, L, S | Address the notifications come from. The Proxmox default is `root` with the name of the node. |
| `--http-proxy` `<url>` | – | text | – | no | R, O, L, S | Proxy of the downloads, as `http://host:port`, without a user or a password. |
| `--ha-shutdown-policy` `<policy>` | – | `conditional`, `failover`, `freeze`, `migrate` | – | no | R, O, L, S | What the high availability does with the machines of a node that is turned off. The Proxmox default is `conditional`. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Notes of the datacenter, up to 65536 characters. |
| `--max-workers` `<count>` | – | integer from 1 to 9999 | – | no | R, O, L, S | How many machines a node starts, stops or moves at the same time. The Proxmox default is `4`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `connection`, `changes` (`field`, `current` and `next`), `warning`, `method`, `path` and `params`.

#### Persistent effects

Writes the options in the datacenter. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Modify` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No option given, a value in the wrong format or `--http-proxy` with a user and password: `USAGE` (2). A token without `Sys.Audit`, which cannot see the present options: `PERMISSION` (7), before writing.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox cluster options show` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only what changed goes in the request. If everything already is like that, the answer carries `changed: false`. To put an option back to its default, give an empty value, such as `--email-from=`. With `--migration-type insecure`, the memory of the machines crosses the network without encryption.

#### Examples

```bash
{{bin}} proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run   # plan of the migration network
```

```bash
{{bin}} proxmox cluster options set --ha-shutdown-policy migrate   # asks before changing
```

```bash
{{bin}} proxmox cluster options set --bwlimit migration=102400,restore=51200 --yes   # limits in KiB/s
```

```bash
{{bin}} proxmox cluster options set --email-from= --yes   # back to the default
```

```bash
{{bin}} proxmox cluster options set --max-workers 8 --yes --json   # JSON envelope
```

### `{{bin}} proxmox cluster create`

Creates a cluster with the node of a local connection as the first one.

#### Syntax

```bash
{{bin}} proxmox cluster create <name> [--connection <name>] [--link0 <address>] [--link1 <address>] [--confirm-name <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the cluster: letters, digits and hyphens, up to 15, without a hyphen at the start or the end. It cannot be changed later. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link0` `<address>` | – | text | – | no | R, O, L, S | IP address of this node for the traffic of the cluster. Without the option, Proxmox uses the main address of the node. |
| `--link1` `<address>` | – | text | – | no | R, O, L, S | IP address of this node on a second network, used when the first one fails. Requires `--link0`. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the cluster again, to confirm. `--yes` does not replace this option. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the cluster created and the end of the task. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `node`, `name`, `links`, `refusal`, `command`, `warning`, `method`, `path` and `params`) and `steps`. Through a token, `refusal` has the reason and `command` has the `pvecm create` to run on the node.

#### Persistent effects

Creates the configuration of corosync and starts the services of the cluster on this node, which keeps its machines and its configuration. The log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

Proxmox only takes this operation from the user `root@pam` in person, and a token never counts as that user, not even `root@pam!setupvibe`. So it only runs through a local connection. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Connection through a token, node already in a cluster, name in the wrong format, `--link1` without `--link0` or `--confirm-name` different from the name: `USAGE` (2). Through a token, the message has the `pvecm create`.

A task that fails in Proxmox or goes over `--timeout`: `NETWORK_OR_API` (5). The task goes on in the server after that time; check with `proxmox cluster status`.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In an interactive terminal, the command asks you to type the name. Outside it, it requires `--yes` and `--confirm-name`. Proxmox does not change the name of a cluster that exists.

#### Examples

```bash
{{bin}} proxmox cluster create lab --dry-run   # plan, warnings and the pvecm
```

```bash
{{bin}} proxmox cluster create lab   # asks for the name before creating
```

```bash
{{bin}} proxmox cluster create lab --link0 10.10.0.11 --yes --confirm-name lab   # network of the cluster
```

```bash
{{bin}} proxmox cluster create lab --link0 10.10.0.11 --link1 10.20.0.11 --dry-run   # plan with two links
```

```bash
{{bin}} proxmox cluster create lab --yes --confirm-name lab --json   # JSON envelope
```

### `{{bin}} proxmox cluster join-info`

Shows what another node needs to join this cluster.

#### Syntax

```bash
{{bin}} proxmox cluster join-info [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

The name of the cluster, the address and the fingerprint of the node to join through, the nodes of the cluster and the `pvecm add` ready to use. `data` carries `connection` and `join`, with `cluster`, `node`, `address`, `fingerprint` and `nodes` (`name`, `id`, `address`, `fingerprint` and `votes`).

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Server that is not in a cluster: `NOT_FOUND` (6).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Nothing shown here is a credential: the fingerprint identifies the certificate of the node. The `root` password of the other node is asked for by `pvecm add`, in the terminal.

#### Examples

```bash
{{bin}} proxmox cluster join-info   # address, fingerprint and pvecm add
```

```bash
{{bin}} proxmox cluster join-info --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox cluster join-info --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster join-info --json | jq -r '.data.join.fingerprint'   # only the fingerprint
```

```bash
{{bin}} proxmox cluster join-info --json | jq '.data.join.nodes[] | {name, address}'   # nodes to join through
```

### `{{bin}} proxmox cluster join`

Checks the entry of the node of the connection in a cluster, and shows the `pvecm add` that does it.

#### Syntax

```bash
{{bin}} proxmox cluster join --hostname <address> --fingerprint <fingerprint> [--connection <name>] [--link0 <address>] [--link1 <address>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--hostname` `<address>` | – | text | – | yes | R, O, L, S | Address or name of a node that is already in the cluster. |
| `--fingerprint` `<fingerprint>` | – | text | – | yes | R, O, L, S | SHA-256 fingerprint of the certificate of that node, with 32 pairs, as in `proxmox cluster join-info`. |
| `--link0` `<address>` | – | text | – | no | R, O, L, S | IP address of this node for the traffic of the cluster. Without the option, Proxmox uses the main address of the node. |
| `--link1` `<address>` | – | text | – | no | R, O, L, S | IP address of this node on a second network, used when the first one fails. Requires `--link0`. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

With `--dry-run`, the plan with the warnings and the `pvecm add` to run on the node. `data` carries `dryRun: true`, `plan` (`connection`, `node`, `hostname`, `fingerprint`, `links`, `guests`, `refusal`, `command`, `warning`, `method`, `path` and `params`) and `steps`. Without `--dry-run`, the refusal with the same `pvecm add`.

#### Persistent effects

None. The command never sends the entry.

#### Permissions

For the plan, the token needs `Sys.Audit` on `/` and `VM.Audit` on `/vms`. `pvecm add` runs as root on the node that joins, and asks for the `root` password of the other node. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Without `--dry-run`: always `USAGE` (2), with the reason and the `pvecm add`. Missing `--hostname` or `--fingerprint`, a value in the wrong format or a node already in a cluster: `USAGE` (2).

Ctrl+C while the server is read: `INTERRUPTED` (130).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The password of the other node could only reach `pvesh` as an argument, which every user of the machine can read. So SetupVibe does not take it in any screen. The node that joins cannot have machines, and its configuration, with storages, users and tokens, is replaced by the one of the cluster. The connection drops during the entry, and its token may stop working.

#### Examples

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run   # plan and pvecm add
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --link0 10.10.0.12 --dry-run   # network of the cluster
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --connection casa --dry-run   # chooses the node that joins
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster join --help   # help and options
```

### `{{bin}} proxmox cluster node`

Groups the removal of a node from the cluster: `remove`.

#### Syntax

```bash
{{bin}} proxmox cluster node <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The nodes are in `proxmox cluster status`, with their state and votes. A node joins with `pvecm add`, which `proxmox cluster join` shows.

#### Examples

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run   # plan of the removal
```

```bash
{{bin}} proxmox cluster node remove pve2   # asks for the name before removing
```

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run --json   # JSON envelope
```

```bash
{{bin}} proxmox cluster node remove --help   # help of the removal
```

```bash
{{bin}} proxmox cluster node --help   # help of the group
```

### `{{bin}} proxmox cluster node remove`

Takes out of the cluster a node that is off, through a local connection on a node that stays.

#### Syntax

```bash
{{bin}} proxmox cluster node remove <node> [--connection <name>] [--confirm-node <node>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | text | – | yes | R, O, L, S | Name of the node, as in `proxmox cluster status`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm-node` `<node>` | – | text | – | no | R, O, L, S | The name of the node again, to confirm. `--yes` does not replace this option. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `connection`, `node`, `removed`, `guests`, `votes`, `refusal`, `command`, `warning`, `method`, `path` and `params`.

#### Persistent effects

Takes the node out of the configuration of the cluster. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

Proxmox only takes this operation from the user `root@pam` in person, and a token never counts as that user, not even `root@pam!setupvibe`. So it only runs through a local connection. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Connection through a token, server outside a cluster, the node of the connection itself, node online, cluster without quorum, a removal that would leave the cluster without quorum or `--confirm-node` different from the name: `USAGE` (2). Through a token, the message has the `pvecm delnode`. Unknown node: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox cluster status` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Turn the node off first, and never turn it on again in the same network with its present installation: it would still act as part of the cluster. The configuration of the machines that were on it is lost, so back them up first. In an interactive terminal, the command asks you to type the name; outside it, it requires `--yes` and `--confirm-node`.

#### Examples

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run   # votes, machines and warnings
```

```bash
{{bin}} proxmox cluster node remove pve2   # asks for the name before removing
```

```bash
{{bin}} proxmox cluster node remove pve2 --yes --confirm-node pve2   # without questions
```

```bash
{{bin}} proxmox cluster node remove pve2 --connection casa --dry-run   # chooses the connection
```

```bash
{{bin}} proxmox cluster node remove pve2 --yes --confirm-node pve2 --json   # JSON envelope
```

### `{{bin}} proxmox ha`

Handles the high availability: its state, the machines it watches and the groups of nodes.

#### Syntax

```bash
{{bin}} proxmox ha <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

| Subcommand | What it handles |
| --- | --- |
| `status` | master node, manager of each node and quorum |
| `resource` | watched machines: `list`, `show`, `add`, `set`, `remove`, `migrate` and `relocate` |
| `group` | groups of nodes: `list`, `show`, `create`, `set` and `remove` |

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The high availability depends on the quorum. Proxmox recommends at least three nodes and disks on shared storage, so that another node can start the machine.

#### Examples

```bash
{{bin}} proxmox ha status   # master node and managers
```

```bash
{{bin}} proxmox ha resource list   # watched machines
```

```bash
{{bin}} proxmox ha group list   # groups of nodes
```

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plan of watching VM 100
```

```bash
{{bin}} proxmox ha --help   # help of the group
```

### `{{bin}} proxmox ha status`

Shows the quorum, the master node and the manager of each node of the high availability.

#### Syntax

```bash
{{bin}} proxmox ha status [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

`Quorum`, `Master` with the node and its state, or `none yet`, and a table with the manager of each node. `data` carries `connection` and `ha`, with `quorate`, `master`, `masterState`, `nodes` (`node` and `state`) and `warning`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With no machine in the high availability, it is normal to have no master node and the managers in `idle`.

#### Examples

```bash
{{bin}} proxmox ha status   # with a single registered connection
```

```bash
{{bin}} proxmox ha status --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox ha status --json   # JSON envelope
```

```bash
{{bin}} proxmox ha status --json | jq -r '.data.ha.master'   # only the master node
```

```bash
{{bin}} proxmox ha status --json | jq '.data.ha.nodes'   # manager of each node
```

### `{{bin}} proxmox ha resource`

Groups the machines the high availability watches: `list`, `show`, `add`, `set`, `remove`, `migrate` and `relocate`.

#### Syntax

```bash
{{bin}} proxmox ha resource <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox calls each watched machine a resource. Every subcommand uses its number, without the prefix `vm:` or `ct:`.

#### Examples

```bash
{{bin}} proxmox ha resource list   # watched machines
```

```bash
{{bin}} proxmox ha resource show 100   # one machine
```

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plan of watching
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --dry-run   # plan of moving
```

```bash
{{bin}} proxmox ha resource --help   # help of the group
```

### `{{bin}} proxmox ha resource list`

Lists the machines of the high availability, with the state asked for and the present one.

#### Syntax

```bash
{{bin}} proxmox ha resource list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

A table with id, name, state asked for, present state, node, group, limits and comment, or `No machine in the high availability.` `data` carries `connection`, `resources` (`sid`, `vmid`, `type`, `name`, `state`, `status`, `node`, `group`, `maxRestart`, `maxRelocate` and `comment`) and `warning`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the names of the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`state` is what was asked for, and `status` is what the manager reports now. They differ while the machine starts, stops or changes node, and when it is in error.

#### Examples

```bash
{{bin}} proxmox ha resource list   # with a single registered connection
```

```bash
{{bin}} proxmox ha resource list --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox ha resource list --json   # JSON envelope
```

```bash
{{bin}} proxmox ha resource list --json | jq '.data.resources[] | select(.status == "error")'   # only the ones in error
```

```bash
{{bin}} proxmox ha resource list --json | jq '.data.resources[] | {vmid, node}'   # which node each one is on
```

### `{{bin}} proxmox ha resource show`

Shows one machine of the high availability.

#### Syntax

```bash
{{bin}} proxmox ha resource show <vmid> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

The present state and the one asked for, the node, the group, the limits and the comment. `data` carries `connection`, `resource`, with the same fields as `proxmox ha resource list`, and `warning`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the names of the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid number: `USAGE` (2). Machine that is not in the high availability: `NOT_FOUND` (6), with the ones that are.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Use this command to follow `migrate`, `relocate` and `set`, which only queue the request.

#### Examples

```bash
{{bin}} proxmox ha resource show 100   # state, node and limits
```

```bash
{{bin}} proxmox ha resource show 200 --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox ha resource show 100 --json   # JSON envelope
```

```bash
{{bin}} proxmox ha resource show 100 --json | jq -r '.data.resource.status'   # only the present state
```

```bash
{{bin}} proxmox ha resource show 100 --json | jq -r '.data.resource.node'   # only the node
```

### `{{bin}} proxmox ha resource add`

Puts a VM or a container in the high availability, which starts it on another node when its own fails.

#### Syntax

```bash
{{bin}} proxmox ha resource add <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | `started` | no | R, O, L, S | State asked for. `stopped` and `disabled` turn the machine off, and `ignored` stops watching it. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group of nodes the machine runs on. It does not exist in Proxmox VE 9. |
| `--max-restart` `<count>` | – | integer from 0 | `1` | no | R, O, L, S | Attempts to start on the same node. |
| `--max-relocate` `<count>` | – | integer from 0 | `1` | no | R, O, L, S | Attempts on other nodes, when the machine does not start on its own. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `connection`, `sid`, `vmid`, `name`, `state`, `group`, `maxRestart`, `maxRelocate`, `comment`, `warning`, `method`, `path` and `params`.

#### Persistent effects

Proxmox starts watching the machine. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Template, machine already in the high availability, invalid state or limit, or `--group` on a server without groups: `USAGE` (2). Unknown machine or group: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha resource list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The default request is `started`, which starts a machine that is off. `stopped` and `disabled` turn off one that is on. If the group does not have the present node, the machine changes node. The plan warns about each case.

#### Examples

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plan and warnings
```

```bash
{{bin}} proxmox ha resource add 100   # asks before adding
```

```bash
{{bin}} proxmox ha resource add 100 --group principal --max-restart 2 --yes   # with a group and a limit
```

```bash
{{bin}} proxmox ha resource add 200 --state ignored --comment "banco de testes" --yes   # in the list, not watched
```

```bash
{{bin}} proxmox ha resource add 100 --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha resource set`

Changes the state asked for, the group, the limits or the comment of a machine of the high availability.

#### Syntax

```bash
{{bin}} proxmox ha resource set <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | – | no | R, O, L, S | State asked for. `stopped` and `disabled` turn the machine off, and `ignored` stops watching it. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group of nodes the machine runs on. An empty value takes the machine out of the group. It does not exist in Proxmox VE 9. |
| `--max-restart` `<count>` | – | integer from 0 | – | no | R, O, L, S | Attempts to start on the same node. |
| `--max-relocate` `<count>` | – | integer from 0 | – | no | R, O, L, S | Attempts on other nodes, when the machine does not start on its own. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `changes`, with the present and the new value of each field.

#### Persistent effects

Writes the change in the configuration of the high availability. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No option given, invalid state or limit, or `--group` on a server without groups: `USAGE` (2). Machine outside the high availability or unknown group: `NOT_FOUND` (6). Configuration changed after it was read: `NETWORK_OR_API` (5); repeat the command.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha resource show <vmid>` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`--state stopped` and `--state disabled` turn the machine off. The difference is that `stopped` still takes it to another node when its own fails. A machine in error only leaves that state through `disabled`. If nothing changes, the answer carries `changed: false`.

#### Examples

```bash
{{bin}} proxmox ha resource set 100 --state stopped --dry-run   # warning that it turns off
```

```bash
{{bin}} proxmox ha resource set 100 --max-restart 3 --max-relocate 2 --yes   # limits
```

```bash
{{bin}} proxmox ha resource set 100 --group= --yes   # takes it out of the group
```

```bash
{{bin}} proxmox ha resource set 100 --state disabled --yes   # first step out of the error
```

```bash
{{bin}} proxmox ha resource set 100 --state started --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha resource remove`

Takes a machine out of the high availability. The machine stays as it is.

#### Syntax

```bash
{{bin}} proxmox ha resource remove <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `resource`, with the machine and the options it loses.

#### Persistent effects

Proxmox stops watching the machine and erases its requested state, group and limits. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Invalid number: `USAGE` (2). Machine that is not in the high availability: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha resource list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

No machine is started, stopped or deleted. If its node fails later, nothing starts it on another one.

#### Examples

```bash
{{bin}} proxmox ha resource remove 100 --dry-run   # what it loses
```

```bash
{{bin}} proxmox ha resource remove 100   # asks before taking it out
```

```bash
{{bin}} proxmox ha resource remove 100 --yes   # takes it out without asking
```

```bash
{{bin}} proxmox ha resource remove 200 --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox ha resource remove 100 --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha resource migrate`

Asks the high availability to take a machine to another node, without turning off a VM.

#### Syntax

```bash
{{bin}} proxmox ha resource migrate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node it goes to. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the request made and the machines that go along. `data` carries `plan`, `changed`, `comigrated`, `blocking` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (with `action`, `from` and `target`) and `steps`.

#### Persistent effects

Proxmox only queues the request and creates no task. Follow it with `proxmox ha resource show <vmid>`. The log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Missing `--target`, machine already on the target or target outside its restricted group: `USAGE` (2). Machine outside the high availability or unknown node: `NOT_FOUND` (6). Target node offline or a move held by a rule of Proxmox: `NETWORK_OR_API` (5), with what holds it.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha resource show <vmid>` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A VM that is on changes node without stopping. A container is turned off and started again. If the group prefers another node and has no `--nofailback`, the machine may go back later.

#### Examples

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --dry-run   # plan and warnings
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2   # asks before requesting
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --yes   # without asking
```

```bash
{{bin}} proxmox ha resource migrate 200 --target pve2 --connection casa --yes   # a container, through another connection
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha resource relocate`

Asks the high availability to turn a machine off and start it again on another node.

#### Syntax

```bash
{{bin}} proxmox ha resource relocate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | integer | – | yes | R, O, L, S | Number of the VM or container, 100 or higher. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node it goes to. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with the request made and the machines that go along. `data` carries `plan`, `changed`, `comigrated`, `blocking` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (with `action`, `from` and `target`) and `steps`.

#### Persistent effects

Proxmox only queues the request and creates no task. Follow it with `proxmox ha resource show <vmid>`. The log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the machines. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Missing `--target`, machine already on the target or target outside its restricted group: `USAGE` (2). Machine outside the high availability or unknown node: `NOT_FOUND` (6). Target node offline or a move held by a rule of Proxmox: `NETWORK_OR_API` (5), with what holds it.

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha resource show <vmid>` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The machine is down between the shutdown and the start. To move a VM that is on without stopping it, use `proxmox ha resource migrate`.

#### Examples

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --dry-run   # plan and warnings
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2   # asks before requesting
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --yes   # without asking
```

```bash
{{bin}} proxmox ha resource relocate 200 --target pve2 --connection casa --yes   # a container, through another connection
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha group`

Groups the groups of nodes of the high availability: `list`, `show`, `create`, `set` and `remove`.

#### Syntax

```bash
{{bin}} proxmox ha group <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A group tells on which nodes a machine should run and which of them is preferred. In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change.

#### Examples

```bash
{{bin}} proxmox ha group list   # groups and what uses them
```

```bash
{{bin}} proxmox ha group show principal   # one group
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run   # plan of a group
```

```bash
{{bin}} proxmox ha group remove principal --dry-run   # plan of the removal
```

```bash
{{bin}} proxmox ha group --help   # help of the group
```

### `{{bin}} proxmox ha group list`

Lists the groups with their nodes, their priorities and the machines that use them.

#### Syntax

```bash
{{bin}} proxmox ha group list [--connection <name>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

A table with group, nodes, restricted, no failback, what uses it and comment. `data` carries `connection`, `supported` and `groups` (`group`, `nodes` with `node` and `priority`, `restricted`, `nofailback`, `comment` and `usedBy`).

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change. There, the reading exits with 0, `supported: false` and the place of the rules in the Proxmox interface.

#### Examples

```bash
{{bin}} proxmox ha group list   # with a single registered connection
```

```bash
{{bin}} proxmox ha group list --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox ha group list --json   # JSON envelope
```

```bash
{{bin}} proxmox ha group list --json | jq '.data.supported'   # whether the server has groups
```

```bash
{{bin}} proxmox ha group list --json | jq '.data.groups[] | {group, usedBy}'   # what uses each group
```

### `{{bin}} proxmox ha group show`

Shows one group of the high availability.

#### Syntax

```bash
{{bin}} proxmox ha group show <group> [--connection <name>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the group, as in `proxmox ha group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

#### Output

The nodes with their priority, the limits, the comment and the machines that use the group. `data` carries `connection`, `supported` and `group`.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown group: `NOT_FOUND` (6), with the ones that exist.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change.

#### Examples

```bash
{{bin}} proxmox ha group show principal   # nodes and priorities
```

```bash
{{bin}} proxmox ha group show principal --connection casa   # chooses the connection
```

```bash
{{bin}} proxmox ha group show principal --json   # JSON envelope
```

```bash
{{bin}} proxmox ha group show principal --json | jq '.data.group.nodes'   # only the nodes
```

```bash
{{bin}} proxmox ha group show principal --json | jq '.data.group.usedBy'   # only what uses it
```

### `{{bin}} proxmox ha group create`

Creates a group of nodes, for the machines that prefer them or run only on them.

#### Syntax

```bash
{{bin}} proxmox ha group create <group> --nodes <nodes> [--connection <name>] [--restricted] [--nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the new group. Starts with a letter and takes letters, digits, hyphens and underscores, with 2 characters or more. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nodes` `<nodes>` | – | text | – | yes | R, O, L, S | Nodes of the group, with an optional priority, such as `pve1:2,pve2:1`. The machine prefers the highest number. |
| `--restricted` | – | flag | `false` | no | R, O, L, S | The machines of the group only run on its nodes, and stop when none is online. |
| `--nofailback` | – | flag | `false` | no | R, O, L, S | The machine stays where it is when the preferred node is back. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`.

#### Persistent effects

Writes the group in the configuration of the high availability. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Missing `--nodes`, name or list in the wrong format, group that already exists or server without groups: `USAGE` (2). Unknown node: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The new group moves nothing: it only applies to the machines put in it with `proxmox ha resource add` or `set`. In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change.

#### Examples

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run   # plan, with pve1 preferred
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1   # asks before creating
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1,pve2 --restricted --yes   # only on these nodes
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --nofailback --yes   # without going back
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha group set`

Changes the nodes, the limits or the comment of a group.

#### Syntax

```bash
{{bin}} proxmox ha group set <group> [--connection <name>] [--nodes <nodes>] [--restricted | --no-restricted] [--nofailback | --no-nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the group, as in `proxmox ha group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nodes` `<nodes>` | – | text | – | no | R, O, L, S | Full list of the nodes, such as `pve1:2,pve2:1`. It replaces the present one. |
| `--restricted` | – | flag | – | no | R, O, L, S | The machines of the group only run on its nodes, and stop when none is online. |
| `--no-restricted` | – | flag | – | no | R, O, L, S | The machines may run on another node when none of the group is online. |
| `--nofailback` | – | flag | – | no | R, O, L, S | The machine stays where it is when the preferred node is back. |
| `--no-nofailback` | – | flag | – | no | R, O, L, S | The machine goes back when the preferred node is online. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan carries `changes`, with the present and the new value of each field.

#### Persistent effects

Writes the change in the group. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

No option given, an option together with its opposite, list in the wrong format or server without groups: `USAGE` (2). Unknown group or node: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha group show <group>` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The high availability may move the machines of the group at once, to follow the new nodes and priorities. The plan shows which ones. In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change.

#### Examples

```bash
{{bin}} proxmox ha group set principal --nodes pve1:1,pve2:2 --dry-run   # plan of changing the preferred one
```

```bash
{{bin}} proxmox ha group set principal --restricted --yes   # only on the nodes of the group
```

```bash
{{bin}} proxmox ha group set principal --no-nofailback --yes   # goes back to the preferred node
```

```bash
{{bin}} proxmox ha group set principal --comment= --yes   # takes the comment out
```

```bash
{{bin}} proxmox ha group set principal --nofailback --yes --json   # JSON envelope
```

### `{{bin}} proxmox ha group remove`

Removes a group that no machine uses.

#### Syntax

```bash
{{bin}} proxmox ha group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, O, L, S | Name of the group, as in `proxmox ha group list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with what changed and the warnings. `data` carries `plan`, `changed` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`.

#### Persistent effects

Takes the group out of the configuration of the high availability. The change applies at once, without creating a task in Proxmox, and the log goes to `~/.setupvibe/logs/`. With `--dry-run`, nothing is sent or written.

#### Permissions

The token needs `Sys.Console` and `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Group in use, with the list of machines, or server without groups: `USAGE` (2). Unknown group: `NOT_FOUND` (6).

Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

An answer that takes more than 10 seconds: `NETWORK_OR_API` (5). The change may have been saved; check with `proxmox ha group list` before repeating.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Before removing it, take each machine out of the group with `proxmox ha resource set <vmid> --group=`. In Proxmox VE 9, the groups gave way to the affinity rules, which SetupVibe does not change.

#### Examples

```bash
{{bin}} proxmox ha group remove principal --dry-run   # plan of the removal
```

```bash
{{bin}} proxmox ha group remove principal   # asks before removing
```

```bash
{{bin}} proxmox ha group remove principal --yes   # removes without asking
```

```bash
{{bin}} proxmox ha group remove principal --connection casa --yes   # chooses the connection
```

```bash
{{bin}} proxmox ha group remove principal --yes --json   # JSON envelope
```

### `{{bin}} proxmox disk`

Groups the physical disks of the nodes and the pools over them: `list`, `show`, `init`, `wipe` and `pool`.

#### Syntax

```bash
{{bin}} proxmox disk <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A physical disk is the part installed in the server, such as `/dev/sdb`. A partition is a piece of it, such as `/dev/sdb1`, and these commands only take the whole disk. For the virtual disks of a machine, use `proxmox guest disk`. The disk of the system shows marked and is never changed.

#### Examples

```bash
{{bin}} proxmox disk list   # disks of the nodes, with use and health
```

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1   # partitions and SMART of a disk
```

```bash
{{bin}} proxmox disk init /dev/sdb --node pve1 --dry-run   # plan of the GPT
```

```bash
{{bin}} proxmox disk pool list   # pools of the nodes
```

```bash
{{bin}} proxmox disk --help   # help of the group
```

### `{{bin}} proxmox disk list`

Lists the physical disks of the nodes, with model, serial number, size, type, use, health and wear.

#### Syntax

```bash
{{bin}} proxmox disk list [--connection <name>] [--node <node>] [--unused]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--unused` | – | flag | `false` | no | R, O, L, S | Shows only the disks without any use, which a new pool takes. |

#### Output

A table with `NODE`, `DISK`, `MODEL`, `SERIAL`, `SIZE`, `TYPE`, `GPT`, `HEALTH`, `WEAR` and `USE`. The disk of the system has `system:` in its use. `WEAR` is the part of the life of the SSD already spent, such as `12% used`. A line with `!` warns about bad health, about wear from 90% on and about a node that could not be read. With `--unused` and no free disk, it prints `No unused disk.`.

`data` carries `connection`, `disks`, `offlineNodes`, `nodesNotRead` and `healthNotRead`. Each disk has `node`, `path`, `model`, `vendor`, `serial`, `wwn`, `sizeBytes`, `type` (`hdd`, `ssd`, `nvme`, `usb` or `unknown`), `byId`, `used`, `unused`, `system`, `gpt`, `mounted`, `pool`, `partitions`, `health`, `healthy`, `wearoutUsedPercent` and `attention` (`health`, `wearout`).

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/` or on the node. To tell which pool each disk belongs to, it also reads the volume groups and the pools, with `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6). Offline node in `--node`: `NETWORK_OR_API` (5). Without `--node`, an offline node does not break the list and shows in `offlineNodes`.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A disk that takes long to answer SMART does not hold the list: it is read again without health and wear, and the node shows in `healthNotRead`. The `/dev/sdX` name can change when the node restarts, so check the serial number.

#### Examples

```bash
{{bin}} proxmox disk list   # every node of a single connection
```

```bash
{{bin}} proxmox disk list --node pve1   # one node
```

```bash
{{bin}} proxmox disk list --node pve1 --unused   # free disks for a pool
```

```bash
{{bin}} proxmox disk list --json   # JSON envelope
```

```bash
{{bin}} proxmox disk list --json | jq '.data.disks[] | select(.attention != []) | {node, path, serial}'   # disks that need replacing
```

### `{{bin}} proxmox disk show`

Shows a physical disk, with its partitions and its SMART report.

#### Syntax

```bash
{{bin}} proxmox disk show <disk> [--connection <name>] [--node <node>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `disk` | – | text | – | yes | R, O, L, S | Path of the whole disk, such as `/dev/sdb`. See it with `proxmox disk list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |

#### Output

The data of the disk, the `Partitions` part (`PATH`, `SIZE`, `USE`, `MOUNTED`) and the `SMART` part. A SATA disk brings the attributes (`ID`, `ATTRIBUTE`, `VALUE`, `WORST`, `LIMIT`, `FAILED`, `RAW`). An NVMe or SAS one brings the text of the report.

`data` carries `connection` and `disk`, with the fields of `disk list` and `smart` (`available`, `health`, `healthy`, `type`, `attributes`, `text` and `reason`).

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown disk or node: `NOT_FOUND` (6), with the ones that exist. A partition, a path without `/dev/` or a missing `--node` on a connection with more than one node: `USAGE` (2). Offline node: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

SMART is the report the disk itself makes of its failures and its use. A disk that does not give it, as behind many RAID controllers, shows without it, and the command exits with 0. SetupVibe does not start SMART tests.

#### Examples

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1   # a SATA disk, with the attributes
```

```bash
{{bin}} proxmox disk show /dev/nvme0n1 --node pve1   # an NVMe, with the report as text
```

```bash
{{bin}} proxmox disk show /dev/sdb   # on a connection with a single node
```

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1 --connection casa --json   # JSON envelope
```

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1 --json | jq '.data.disk.smart.healthy'   # whether the disk says it is healthy
```

### `{{bin}} proxmox disk init`

Writes an empty GPT partition table on a disk without any use.

#### Syntax

```bash
{{bin}} proxmox disk init <disk> [--connection <name>] [--node <node>] [--expect-serial <serial>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `disk` | – | text | – | yes | R, O, L, S | Path of the whole disk, such as `/dev/sdb`. See it with `proxmox disk list --unused`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--expect-serial` `<serial>` | – | text | – | no | R, O, L, S | Serial number the disk must have, as the plan showed it. If it is another, nothing is sent. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with `✓`, the disk and the node. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `node`, `disk`, `expectSerial`, `warning`, `method`, `path` and `params`) and `steps`. `expectSerial` is the number to repeat in `--expect-serial`, or `null` when the disk does not report its serial.

#### Persistent effects

The partition table of the disk, on the node, and a log in `~/.setupvibe/logs/`.

#### Permissions

The token needs `Sys.Modify` on `/`, besides `Sys.Audit`. With `VM.Audit` on `/vms`, SetupVibe checks whether the disk was given whole to a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A disk of the system, in use, that already has a GPT or given whole to a machine: `USAGE` (2). `USAGE` (2) too: a partition in the place of the disk, a serial other than the one of `--expect-serial`, a disk without a serial with that option and a disk that changed after the plan. Unknown disk or node: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

A Proxmox task that fails or passes `--timeout`: `NETWORK_OR_API` (5). The change may have been made: read the disks again before repeating it. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The GPT is the index that tells where each partition starts. A new pool does not need this command: `disk pool create` prepares the disk by itself. On a disk with data, use `disk wipe` first.

#### Examples

```bash
{{bin}} proxmox disk init /dev/sdb --node pve1 --dry-run   # plan, with the serial number
```

```bash
{{bin}} proxmox disk init /dev/sdb --node pve1 --expect-serial WD-WCC7K1111111   # asks before writing
```

```bash
{{bin}} proxmox disk init /dev/sdb --node pve1 --expect-serial WD-WCC7K1111111 --yes   # no question, only if the serial is this one
```

```bash
{{bin}} proxmox disk init /dev/sdc --node pve1 --expect-serial WD-WCC7K2222222 --timeout 120 --yes   # waits up to 2 minutes
```

```bash
{{bin}} proxmox disk init /dev/sdb --node pve1 --dry-run --json | jq -r '.data.plan.expectSerial'   # only the serial number
```

### `{{bin}} proxmox disk wipe`

Erases what an old use left on a disk, so a new pool can take it. All its data are lost.

#### Syntax

```bash
{{bin}} proxmox disk wipe <disk> [--connection <name>] [--node <node>] [--confirm <path>] [--expect-serial <serial>] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `disk` | – | text | – | yes | R, O, L, S | Path of the whole disk, such as `/dev/sdb`. See it with `proxmox disk list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--confirm` `<path>` | – | text | – | no | R, O, L, S | The path of the disk again, to confirm. Needed to erase, and `--yes` does not replace it. |
| `--expect-serial` `<serial>` | – | text | – | no | R, O, L, S | Serial number the disk must have, as the plan showed it. If it is another, nothing is sent. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with `✓`, the disk and the node. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`. The plan has the fields of `disk init` and `refusal`, which tells why this connection cannot erase and is `null` when it can.

#### Persistent effects

The disk becomes empty, without partitions or data, and a log in `~/.setupvibe/logs/`.

#### Permissions

Proxmox only lets `root@pam` itself wipe a disk and refuses every token, the ones of `root@pam` included. To run it, use SetupVibe on the node, with a connection made with `--local`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule. For the plan with a token, `Sys.Audit` on `/` and `VM.Audit` on `/vms` are enough.

#### Refusals and exit codes

Connection by token: `USAGE` (2) in the run. The plan exits with 0 and has the reason in `refusal`.

A disk of the system, in a pool, mounted, in a RAID of Linux, in Ceph, in use by the device mapper, given whole to a machine or with another use, such as swap, LUKS or Btrfs: `USAGE` (2). What is left of LVM or ZFS is only accepted when every group and pool of the node could be read. A missing `--confirm` outside a terminal, a path other than the disk or a serial other than the one of `--expect-serial`: `USAGE` (2). Cancelled question: `INTERRUPTED` (130). Unknown disk or node: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5).

A Proxmox task that fails or passes `--timeout`: `NETWORK_OR_API` (5). The change may have been made: read the disks again before repeating it.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It cannot be undone. The command erases the marks the system recognizes and is not meant to destroy data before discarding a disk. If the disk is in a pool, remove the pool with `disk pool remove`.

#### Examples

```bash
{{bin}} proxmox disk wipe /dev/sdd --node pve1 --dry-run   # plan, with what the disk has
```

```bash
{{bin}} proxmox disk wipe /dev/sdd --node pve1 --confirm /dev/sdd   # erases, on a local connection
```

```bash
{{bin}} proxmox disk wipe /dev/sdb --node pve1 --expect-serial WD-WCC7K1111111 --confirm /dev/sdb   # only if the serial is this one
```

```bash
{{bin}} proxmox disk wipe /dev/sdd --node pve1 --confirm /dev/sdd --json   # returns the result as JSON
```

```bash
{{bin}} proxmox disk wipe /dev/sdd --node pve1 --dry-run --json | jq -r '.data.plan.refusal'   # why this connection cannot
```

### `{{bin}} proxmox disk pool`

Groups the pools over the physical disks: `list`, `show`, `create` and `remove`.

#### Syntax

```bash
{{bin}} proxmox disk pool <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Without a subcommand, the help of the group with the list of subcommands.

#### Persistent effects

None.

#### Permissions

None to see the help. The permissions of the token are in each subcommand.

#### Refusals and exit codes

Without a subcommand, it prints the help of the group and exits with `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A pool is the space the node builds over one or more disks: an LVM group, an LVM-thin pool, a ZFS pool or a directory. The storage of Proxmox is the record that lets the machines use that space. `create` makes both, and `proxmox storage` only takes care of the record.

#### Examples

```bash
{{bin}} proxmox disk pool list   # pools of the nodes
```

```bash
{{bin}} proxmox disk pool show tank --kind zfs --node pve1   # a ZFS pool and its disks
```

```bash
{{bin}} proxmox disk pool create dados --kind lvmthin --device /dev/sdb --node pve1 --dry-run   # plan of a pool
```

```bash
{{bin}} proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run   # plan of the removal
```

```bash
{{bin}} proxmox disk pool --help   # help of the group
```

### `{{bin}} proxmox disk pool list`

Lists the pools of the nodes, with size, free space, health, disks and the storages of Proxmox over each one.

#### Syntax

```bash
{{bin}} proxmox disk pool list [--connection <name>] [--node <node>] [--kind <kind>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Shows only this kind. |

#### Output

A table with `NODE`, `KIND`, `NAME`, `SIZE`, `FREE`, `HEALTH`, `DISKS` and `STORAGES`. An LVM-thin pool shows as `group/name`. A line with `!` warns about a pool that is not healthy and about what could not be read.

`data` carries `connection`, `pools`, `notes`, `offlineNodes` and `nodesNotRead`. Each pool has `node`, `kind`, `name`, `volumeGroup`, `sizeBytes`, `freeBytes`, `disks`, `disksInferred`, `health`, `healthy`, `mountPoint`, `filesystem`, `logicalVolumes`, `system` and `storages`, which is `null` when the storages could not be read.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. To see the storages over each pool, it uses `Datastore.Audit` on `/storage`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown node in `--node`: `NOT_FOUND` (6). Offline node in `--node`: `NETWORK_OR_API` (5). Unknown value in `--kind`: `USAGE` (2).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Proxmox does not tell which disk a directory is on. The disk only shows when a single one fits, and `disksInferred` is `true`. Pools made by hand outside these four kinds do not show.

#### Examples

```bash
{{bin}} proxmox disk pool list   # pools of every node
```

```bash
{{bin}} proxmox disk pool list --node pve1   # one node
```

```bash
{{bin}} proxmox disk pool list --kind zfs   # only the ZFS pools
```

```bash
{{bin}} proxmox disk pool list --json   # JSON envelope
```

```bash
{{bin}} proxmox disk pool list --json | jq '.data.pools[] | select(.healthy == false) | {node, name, health}'   # pools with a problem
```

### `{{bin}} proxmox disk pool show`

Shows a pool, with its disks and storages. Of a ZFS one, it also shows the state, the errors of each disk and the last check.

#### Syntax

```bash
{{bin}} proxmox disk pool show <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the pool, without the group. See it with `proxmox disk pool list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed when two kinds have the same name. |
| `--volume-group` `<group>` | – | text | – | no | R, O, L, S | Volume group of an LVM-thin pool. Needed when two groups have a pool with this name. |

#### Output

The data of the pool in lines and, for ZFS, the `Devices` part with `DEVICE`, `STATE`, `READ`, `WRITE`, `CKSUM` and `MESSAGE`.

`data` carries `connection`, `pool` and `notes`. `pool` has the fields of `disk pool list` and `zfs`, with `state`, `status`, `action`, `scan`, `errors` and `devices`, or `null` in the other kinds.

#### Persistent effects

None. Read-only.

#### Permissions

The token needs `Sys.Audit` on `/`. To see the storages over the pool, it uses `Datastore.Audit` on `/storage`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

Unknown pool or node: `NOT_FOUND` (6), with the ones that exist. A name repeated in kinds, nodes or groups: `USAGE` (2), with the option that chooses one. `--volume-group` with a kind other than `lvmthin`: `USAGE` (2). Offline node: `NETWORK_OR_API` (5).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A ZFS pool in `DEGRADED` keeps working without one of its disks. Replacing the disk and starting the check (scrub) are left to `zpool`, on the node.

#### Examples

```bash
{{bin}} proxmox disk pool show tank   # a pool with a unique name
```

```bash
{{bin}} proxmox disk pool show tank --kind zfs --node pve1   # chooses the kind and the node
```

```bash
{{bin}} proxmox disk pool show data --kind lvmthin --volume-group pve   # the `data` pool of the `pve` group
```

```bash
{{bin}} proxmox disk pool show tank --json   # JSON envelope
```

```bash
{{bin}} proxmox disk pool show tank --kind zfs --json | jq '.data.pool.zfs.state'   # state of a ZFS pool
```

### `{{bin}} proxmox disk pool create`

Creates an LVM group, an LVM-thin pool, a ZFS pool or a directory on disks without any use. The disks are formatted.

#### Syntax

```bash
{{bin}} proxmox disk pool create <name> --kind <kind> --device <path>... [--connection <name>] [--node <node>] [--expect-serial <serial>]... [--raid <level>] [--ashift <number>] [--compression <compression>] [--filesystem <filesystem>] [--no-storage] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the new pool, with two characters or more: starts with a letter, ends with a letter or a digit and takes hyphens, underscores and dots in the middle. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed: without it, the command refuses. |
| `--device` `<path>` | – | text, repeatable | – | no | R, O, L, S | Path of a whole disk without use, such as `/dev/sdb`. Needed. Repeat it for more disks, only with `--kind zfs`. |
| `--expect-serial` `<serial>` | – | text, repeatable | – | no | R, O, L, S | Serial number each disk must have. Repeat it in the order of `--device`, once for each disk. |
| `--raid` `<level>` | – | `single`, `mirror`, `raid10`, `raidz`, `raidz2`, `raidz3` | `single` with one disk | no | R, O, L, S | How ZFS uses the disks. Needed with two disks or more. Only with `--kind zfs`. |
| `--ashift` `<number>` | – | integer from 9 to 16 | `12` | no | R, O, L, S | Sector size of ZFS, as a power of 2: `12` is 4 KiB. It does not change later. Only with `--kind zfs`. |
| `--compression` `<compression>` | – | `on`, `off`, `lz4`, `zstd`, `gzip`, `lzjb`, `zle` | `on` | no | R, O, L, S | Compression of the data in ZFS. Only with `--kind zfs`. |
| `--filesystem` `<filesystem>` | – | `ext4`, `xfs` | `ext4` | no | R, O, L, S | File system of the directory. Only with `--kind directory`. |
| `--no-storage` | – | flag | `false` | no | R, O, L, S | Creates only the pool, without registering a storage of Proxmox over it. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with `✓`, the pool, the node and the command that shows the storage. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` and `steps`.

The plan has `connection`, `node`, `kind`, `name`, `disks`, `addStorage`, `expectSerial`, `raid`, `ashift`, `compression`, `estimatedBytes`, `filesystem`, `mountPoint`, `warning`, `method`, `path` and `params`. `expectSerial` is the list to repeat in `--expect-serial`, or `null` when some disk does not report its serial. `estimatedBytes` is the estimated usable capacity of a ZFS pool.

#### Persistent effects

The pool, on the node, and a storage of Proxmox with the same name, limited to that node, unless `--no-storage` is given. A directory is mounted in `/mnt/pve/<name>`. SetupVibe writes a log in `~/.setupvibe/logs/`.

#### Permissions

The token needs `Sys.Modify` on `/`, besides `Sys.Audit`. To register the storage, it also needs `Datastore.Allocate` on `/storage`. With `VM.Audit` on `/vms`, SetupVibe checks whether a disk was given whole to a machine. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A missing `--kind` or `--device`, a disk of the system, in use or given whole to a machine: `USAGE` (2). `USAGE` (2) too: an invalid name, a name in use by a pool of the node or by a storage, a repeated disk, more than one disk outside ZFS, too few disks for the level, an odd number in `raid10`, an option of another kind, a serial other than the one of `--expect-serial`, a disk without a serial with that option and a disk that changed after the plan. ZFS also keeps the names that start with `mirror`, `raidz`, `draid` or `spare`, and the name `log`.

Unknown disk or node: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). A Proxmox task that fails or passes `--timeout`: `NETWORK_OR_API` (5). The change may have been made: read the disks again before repeating it. Without `--yes` outside an interactive terminal: `USAGE` (2). Question answered with no or Ctrl+C: `INTERRUPTED` (130).

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The level of ZFS does not change later, and SetupVibe does not grow a pool or replace one of its disks. dRAID and the cache and log of ZFS are left out. With disks of different sizes, the smallest one of each group counts. Two disks that report the same serial cannot be told apart by `--expect-serial`: check the model and the size. A pool does not replace a backup.

#### Examples

```bash
{{bin}} proxmox disk pool create dados --kind lvmthin --device /dev/sdb --node pve1 --dry-run   # plan of an LVM-thin pool
```

```bash
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --yes   # ZFS mirror, with the serials checked
```

```bash
{{bin}} proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --filesystem xfs --node pve1 --expect-serial S7DNNJ0W900001 --yes   # directory in XFS
```

```bash
{{bin}} proxmox disk pool create vmdata --kind lvm --device /dev/sdc --no-storage --node pve1 --yes   # LVM group, without a storage
```

```bash
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --compression zstd --node pve1 --dry-run --json | jq '.data.plan.expectSerial'   # serials to repeat in the run
```

#### From the free disks to the pools

This example uses three unused disks of the `pve1` node. Two become a ZFS mirror for the machines, and the third, a directory for the backups.

**Step 1.** See the unused disks and write down the path, the size and the serial number of each one:

```bash
{{bin}} proxmox disk list --node pve1 --unused
```

**Step 2.** See the plan of the mirror and, if the disks are the right ones, run it. The serial numbers go in the same order as the disks:

```bash
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --dry-run
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --yes
```

**Step 3.** Check the pool, which should be `ONLINE`, and the storage registered over it:

```bash
{{bin}} proxmox disk pool show tank --kind zfs --node pve1
{{bin}} proxmox storage show tank
```

**Step 4.** Create the directory on the third disk and check its storage:

```bash
{{bin}} proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --dry-run
{{bin}} proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --yes
{{bin}} proxmox storage show backups
```

**Step 5.** Use both. The new disk of VM `100` goes to the mirror, and its backup, to the directory:

```bash
{{bin}} proxmox guest disk add 100 --storage tank --size 32 --dry-run
{{bin}} proxmox backup create 100 --storage backups --dry-run
```

The backups are on another disk, but on the same server. Keep a copy outside it.

### `{{bin}} proxmox disk pool remove`

Removes a pool in which no machine has a disk.

#### Syntax

```bash
{{bin}} proxmox disk pool remove <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>] [--cleanup-config] [--cleanup-disks] [--confirm-name <name>] [--timeout <seconds>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Name of the pool, without the group. See it with `proxmox disk pool list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed when two kinds have the same name. |
| `--volume-group` `<group>` | – | text | – | no | R, O, L, S | Volume group of an LVM-thin pool. Needed when two groups have a pool with this name. |
| `--cleanup-config` | – | flag | `false` | no | R, O, L, S | Also takes the storage of Proxmox over the pool out of this node. |
| `--cleanup-disks` | – | flag | `false` | no | R, O, L, S | Also erases the disks, which become free for another pool. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the pool again, to confirm. Needed to remove, and `--yes` does not replace it. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

#### Output

Text with `✓`, the pool and the node. `data` carries `plan`, `changed`, `upid`, `exitStatus` and `log`. With `--dry-run`, it carries `dryRun: true`, `plan` (`connection`, `node`, `kind`, `name`, `volumeGroup`, `disks`, `storages`, `guests`, `cleanupConfig`, `cleanupDisks`, `warning`, `method`, `path` and `params`) and `steps`. `guests` is always empty, because one machine is enough for the refusal.

#### Persistent effects

The pool and its data no longer exist, and a log in `~/.setupvibe/logs/`. A directory is only unmounted, and its data stay on the disk, unless `--cleanup-disks` is given. With `--cleanup-config`, the storage leaves this node.

#### Permissions

The token needs `Sys.Modify` on `/` and, with `--cleanup-config`, `Datastore.Allocate` on `/storage`. To check what uses the pool, it needs `Sys.Audit` on `/`, `Datastore.Audit` on `/storage` and `VM.Audit` on `/vms`. On a local connection, `pvesh` runs as root, directly or through a passwordless `sudo` rule.

#### Refusals and exit codes

A pool of the system, one that shares a disk with the system or one in which a machine has a disk, even when off or in a snapshot: `USAGE` (2), with any option. `USAGE` (2) too: a machine configuration that could not be read, a token without `Datastore.Audit` on `/storage`, a pool with disks of machines and a token without `VM.Audit`, a repeated name without the option that chooses one, a `--confirm-name` missing outside a terminal or other than the name, and a disk that changed after the plan.

Unknown pool or node: `NOT_FOUND` (6). Offline node: `NETWORK_OR_API` (5). Cancelled question: `INTERRUPTED` (130). A Proxmox task that fails or passes `--timeout`: `NETWORK_OR_API` (5). The change may have been made: read the disks again before repeating it.

No registered connection or an unknown name in `--connection`: `NOT_FOUND` (6). With more than one connection and no `--connection`: `USAGE` (2), with the available names.

Token refused, certificate not accepted, server unreachable, no answer within 10 seconds or an unexpected answer: `NETWORK_OR_API` (5). Token or user without permission: `PERMISSION` (7). Token secret missing from the vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It cannot be undone. Backups and images kept in the pool go with it, and the plan tells how many there are. `--cleanup-config` only takes out the storage of the whole pool: one over a part of it, such as `tank/vm`, stays defined, and the plan says to use `proxmox storage remove`. This command has no `--expect-serial`.

#### Examples

```bash
{{bin}} proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run   # plan, with disks and storages
```

```bash
{{bin}} proxmox disk pool remove dados --kind lvmthin --node pve1 --cleanup-config --cleanup-disks --confirm-name dados   # takes everything out and frees the disk
```

```bash
{{bin}} proxmox disk pool remove backups --kind directory --node pve1 --confirm-name backups   # unmounts and keeps the data on the disk
```

```bash
{{bin}} proxmox disk pool remove dados --kind lvmthin --volume-group dados --node pve1 --cleanup-config --confirm-name dados --json   # chooses the group and returns JSON
```

```bash
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run --json | jq -r '.data.plan.warning'   # only the warning of the plan
```

### `{{bin}} about`

Shows version, executable, runtime, platform and credits.

#### Syntax

```bash
{{bin}} about [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: title, description and the `Binary`, `Project` and `Credits`
tables. `data` carries `bin`, `title`, `version`, `description`, `author`,
`site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`,
`pid`, `dataDir` and `credits`.

#### Persistent effects

None.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

No refusal is expected. Returns 0.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`system` is a one-line summary; for the details, use `system`. The
`pid` changes on every run.

#### Examples

```bash
{{bin}} about   # version, executable, runtime, platform and credits
```

```bash
{{bin}} about --json   # full identity for an agent
```

```bash
{{bin}} about | grep -i credit -A 10   # only the credits list
```

```bash
{{bin}} about --json | jq -r '.data.executable'   # path of the binary in use
```

```bash
{{bin}} about --json | jq -r '.data.version'   # version to compare with the release
```

### `{{bin}} config`

Reads and writes preferences in `~/.setupvibe/settings.json`.

#### Syntax

```bash
{{bin}} config <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. See the section for each one.

#### Persistent effects

`set`, `unset` and `import` write `settings.json` with
mode 0600. `export` writes an answers file when it receives a path.

#### Permissions

None. Unknown keys are accepted as text, for project
extensions.

#### Refusals and exit codes

Invalid JSON in the file: `CONFIG` (3). Read or
write failure: `PERMISSION` (7). Missing key in `get`: `CONFIG` (3). A path
under `~/.setupvibe/` that disappears during access: `NOT_FOUND` (6). Invalid
subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Secrets do not go into `settings.json`; use `credentials`. Keys
use dot notation.

#### Examples

```bash
{{bin}} config list   # every key with its effective value
```

```bash
{{bin}} config get output.format   # value of one key
```

```bash
{{bin}} config set output.format json   # writes a preference
```

```bash
{{bin}} config export setupvibe.json   # writes the selection for another machine
```

```bash
{{bin}} config import setupvibe.json --dry-run   # checks the file before installing
```

### `{{bin}} config list`

Lists every key with its effective value, merging the file with the defaults.

#### Syntax

```bash
{{bin}} config list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

The `ls` alias has the same effect.

#### Output

Text: the file path and a `key value` table. `data` carries
`file`, `exists` and `values`, an object from key to value.

#### Persistent effects

None. The file is not created.

#### Permissions

None.

#### Refusals and exit codes

Invalid JSON: `CONFIG` (3). Unreadable file:
`PERMISSION` (7). A path that disappears during the read: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The value is the effective one, not only what is in the file.
`exists` tells whether the file has been created.

#### Examples

```bash
{{bin}} config list   # every effective key
```

```bash
{{bin}} config list --json   # values object for a script
```

```bash
{{bin}} config list | grep tui   # only the TUI preferences
```

```bash
{{bin}} config list --json | jq -r '.data.values["output.format"]'   # effective output format
```

```bash
{{bin}} config list --json | jq '.data.exists'   # checks whether settings.json exists
```

### `{{bin}} config get`

Shows the value of a key.

#### Syntax

```bash
{{bin}} config get <key> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation, such as `output.format`. |

##### Options

None.

#### Output

Text: the value. Strings come without quotes; numbers, booleans
and objects come as JSON. `data` carries `key` and `value`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Missing key: `CONFIG` (3), with the hint to use
`config schema`. Invalid JSON: `CONFIG` (3). Unreadable file: `PERMISSION`
(7). A path that disappears during the read: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It returns the effective value, including the default. It does not
tell a stored value from a default; for that, read the file or use
`list --json` with `exists`.

#### Examples

```bash
{{bin}} config get output.format   # effective output format
```

```bash
{{bin}} config get tui.theme   # TUI palette
```

```bash
{{bin}} config get tui.initialTab --json   # key and value in JSON
```

```bash
{{bin}} config get missing.key; echo "exit=$?"   # confirms exit code 3
```

```bash
{{bin}} config get shell.agentAliases   # checks whether agent aliases are on
```

### `{{bin}} config set`

Writes a value to `settings.json`, converting the type according to the
schema.

#### Syntax

```bash
{{bin}} config set <key> <value> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation, listed by `config schema`. |
| `value` | – | text | – | yes | R, M, W, WS, O, L, S | Value as text. Booleans accept `true`, `false`, `yes`, `no`, `1`, `0`, `on` and `off`. |

##### Options

None.

#### Output

Text: confirmation with the converted value and a warning when the
key is outside the schema. `data` carries `key`, `value`, `file` and
`unknownKey`.

#### Persistent effects

Creates or updates `settings.json`, with mode 0600 and
two-space indentation. A key outside the schema is stored as text.

#### Permissions

None.

#### Refusals and exit codes

Value outside the type or the accepted list:
`CONFIG` (3). Write failure: `PERMISSION` (7). A path that disappears during
the write: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not validate the effect of the preference on other files.
After changing `shell.agentAliases`, run `shell apply`. `output.format = json`
changes the default format of every command.

#### Examples

```bash
{{bin}} config set output.format json   # starts using JSON by default
```

```bash
{{bin}} config set output.colors false   # turns colors off in text output
```

```bash
{{bin}} config set shell.agentAliases false   # leaves agent aliases out on the next shell apply
```

```bash
{{bin}} config set tui.theme day   # changes the TUI palette
```

```bash
{{bin}} config set my.key value --json   # key outside the schema, stored as text
```

### `{{bin}} config unset`

Removes a key from the file. The key falls back to its default, when there is
one.

#### Syntax

```bash
{{bin}} config unset <key> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation that returns to its default. |

##### Options

None.

The `rm` alias has the same effect.

#### Output

Text: confirmation or a warning that the key was not stored.
`data` carries `key` and `removed`.

#### Persistent effects

Rewrites `settings.json` only when something was
removed.

#### Permissions

None.

#### Refusals and exit codes

Invalid JSON: `CONFIG` (3). Write failure:
`PERMISSION` (7). A path that disappears during the write: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A missing key is not an error: it returns 0 with `removed = false`.
To return to the default, remove the key instead of writing the default value.

#### Examples

```bash
{{bin}} config unset telemetry.enabled   # returns to the default
```

```bash
{{bin}} config unset output.format   # returns to text by default
```

```bash
{{bin}} config unset tui.theme --json   # confirms the removal in JSON
```

```bash
{{bin}} config unset my.key; echo "exit=$?"   # a missing key also returns 0
```

```bash
{{bin}} config unset shell.agentAliases && {{bin}} shell apply   # returns to the default aliases and reapplies
```

### `{{bin}} config path`

Prints the data folder and the file paths.

#### Syntax

```bash
{{bin}} config path [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with `Directory`, `settings.json`,
`credentials.json` and `master.key`. `data` carries `base`, `settings`,
`credentials` and `masterKey`.

#### Persistent effects

None. It does not create the folder.

#### Permissions

None.

#### Refusals and exit codes

No refusal is expected.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With `SETUPVIBE_HOME`, the paths point to the alternative folder.
All editions use `~/.setupvibe/`.

#### Examples

```bash
{{bin}} config path   # state folder and files
```

```bash
{{bin}} config path --json   # paths for a script
```

```bash
SETUPVIBE_HOME=/tmp/sv {{bin}} config path   # checks the folder override
```

```bash
{{bin}} config path --json | jq -r '.data.settings'   # settings.json path
```

```bash
{{bin}} config path --json | jq -r '.data.masterKey'   # master key path
```

### `{{bin}} config schema`

Lists the known keys with type, default and description.

#### Syntax

```bash
{{bin}} config schema [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with key, description, type and default. `data`
carries `keys`, and each key carries `key`, `type`, `default`, `description`
and `values` when it is an enum.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

No refusal is expected.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The schema covers the SetupVibe keys. Derived projects may have
their own keys; those appear in `set` with `unknownKey = true`.

#### Examples

```bash
{{bin}} config schema   # every known key
```

```bash
{{bin}} config schema --json   # full schema for validation
```

```bash
{{bin}} config schema | grep -A 1 output.format   # detail of one key
```

```bash
{{bin}} config schema --json | jq -r '.data.keys[].key'   # only the key names
```

```bash
{{bin}} config schema | grep enum   # keys with a closed value list
```

### `{{bin}} config export`

Writes the selection and identity as an answers file for `config import` and
`auto --config`.

#### Syntax

```bash
{{bin}} config export [file] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | stdout | no | R, M, W, O, L, S | Output file. Without it, the JSON goes to stdout. |

##### Options

None.

#### Output

Without a file, the JSON of the answers file. With a file, a
confirmation with the item count. `data` carries `schemaVersion`, `edition`,
`user` when present, `git` when present, `profile`, `only` and `timezone` when
present.

#### Persistent effects

Creates the given file. Does not change the machine.

#### Permissions

None.

#### Refusals and exit codes

Write failure: `PERMISSION` (7).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The file carries no secrets. The `only` list has the ids of the
selection at that moment; apps outside the inventory do not enter. The
`profile` field is `none`; in `auto --config`, that means no profile and the
selection comes from `only`.

#### Examples

```bash
{{bin}} config export   # prints the answers file to stdout
```

```bash
{{bin}} config export setupvibe.json   # writes the file for another machine
```

```bash
{{bin}} config export --json   # envelope with the content in data
```

```bash
{{bin}} config export | jq -r '.only[]'   # lists the exported ids
```

```bash
{{bin}} config export setupvibe.json && scp setupvibe.json deploy@host:   # takes the selection to the server
```

### `{{bin}} config import`

Installs the items and the Git identity of a file exported on another machine.

#### Syntax

```bash
{{bin}} config import <file> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | – | yes | R, M, W, O, L, S | Answers file from `config export`. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun`, `items`,
`skipped`, `log`, `results` and `checks` when a check fails.

#### Persistent effects

Installs the items from the file, writes the Git
identity with `git config --global` and updates `selection.json`.

#### Permissions

On a graphical Linux machine, the Server security module asks for
confirmation. In automation or JSON mode, pass `--confirm-security` after
reviewing the plan. A refused prompt exits with code 130.

Requires a completed init. Uses sudo when the method requires
it.

#### Refusals and exit codes

Invalid JSON or a file with a secret: `USAGE`
(2). Without init: `CONFIG` (3). A step failed: `PARTIAL` (10). Unsupported
system: `UNSUPPORTED_SYSTEM` (11). sudo asks for a password: `SUDO_PASSWORD`
(13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The file must come from `config export`; fields with
`tailscaleAuthKey`, `ghToken`, `token` or `swarmToken` are refused. Apps
installed with `--external` do not enter the import.

#### Examples

```bash
{{bin}} config import setupvibe.json --dry-run   # shows what would be installed
```

```bash
{{bin}} config import setupvibe.json   # installs the items and the Git identity
```

```bash
{{bin}} config import setupvibe.json --json   # result in JSON
```

```bash
{{bin}} config import setupvibe.json 2>/dev/null; echo "exit=$?"   # checks the result in a script
```

```bash
{{bin}} config import setupvibe.json && {{bin}} check   # imports and verifies the selection
```

### `{{bin}} credentials`

Groups the secret vault encrypted with AES-256-GCM in
`~/.setupvibe/credentials.json`.

#### Syntax

```bash
{{bin}} credentials <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

The `cred` alias has the same effect. Without a subcommand, it prints the help
and exits with 2; with `--json`, the help comes in `data.help`.

#### Output

Depends on the subcommand. No subcommand returns the full value
without `--reveal`.

#### Persistent effects

Writes `credentials.json` and `master.key` with mode
0600. `clear` deletes the vault; `rotate-key` changes the key.

#### Permissions

None beyond writing to `~/.setupvibe/`.

#### Refusals and exit codes

Unreadable vault or missing credential:
`CREDENTIALS` (4). Write failure: `PERMISSION` (7). Cancelled input:
`INTERRUPTED` (130). A vault path that disappears during access: `NOT_FOUND`
(6). Invalid name: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The key comes from `SETUPVIBE_MASTER_KEY` or from `master.key`.
Commands that call an API read it with `getCredential(name)` and exit with 4
when the value does not exist. No MCP tool returns a credential value.

#### Examples

```bash
{{bin}} credentials set openai.api_key   # stores without echo in the terminal
```

```bash
{{bin}} credentials get openai.api_key   # shows the masked value
```

```bash
{{bin}} credentials list   # saved names, without values
```

```bash
{{bin}} credentials remove github.token   # deletes a credential
```

```bash
{{bin}} credentials status   # file, key source and count
```

### `{{bin}} credentials set`

Saves or replaces a credential. The value is read without echo or from stdin.

#### Syntax

```bash
{{bin}} credentials set <name> [--stdin]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier: lower-case letters, digits, dot, hyphen and `_`, up to 64 characters, such as `openai.api_key`. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Reads the value from the first stdin line, even on an interactive terminal. |

#### Output

Text: confirmation with the vault path. `data` carries `name`,
`file` and `saved`.

#### Persistent effects

Creates or updates `credentials.json`. Creates
`master.key` with mode 0600 on the first write, when there is no key in the
environment.

#### Permissions

Requires a terminal to type without echo; without a terminal
or with `--stdin`, it reads the first stdin line.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Empty value on stdin: `USAGE` (2). Ctrl+C:
`INTERRUPTED` (130). Key or vault failure: `CREDENTIALS` (4). Write failure:
`PERMISSION` (7). Failure to create the vault folder: `CONFIG` (3). A file
that disappears during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not accept the value as an argument, to keep the secret out
of the history and the process list. One credential per run. The value is
stored as text and encrypted in the file.

#### Examples

```bash
{{bin}} credentials set openai.api_key   # asks for the value without echo
```

```bash
printf '%s' "$TOKEN" | {{bin}} credentials set github.token --stdin   # value from a variable
```

```bash
{{bin}} credentials set openai.api_key   # repeats the name to replace the value
```

```bash
printf '%s\n' "$SECRET" | {{bin}} credentials set api.token --stdin   # first stdin line
```

```bash
{{bin}} credentials set openai.api_key --json   # confirmation in JSON
```

### `{{bin}} credentials get`

Shows a masked credential. Use `--reveal` for the full value.

#### Syntax

```bash
{{bin}} credentials get <name> [--reveal] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Prints the full value. In `--json`, the field becomes `value`. |

#### Output

Without `--reveal`, text with the mask and `data` with `name`,
`masked` and `length`. With `--reveal`, text with the value and `data` with
`name` and `value`.

#### Persistent effects

None.

#### Permissions

None, but the full value appears in the terminal and in the
output history.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Missing credential:
`CREDENTIALS` (4). Unreadable vault: `CREDENTIALS` (4). Vault file without
read permission: `PERMISSION` (7). A file that disappears during access:
`NOT_FOUND` (6). Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The mask shows a few characters. `--reveal` in an agent writes the
secret to the session log; prefer consuming the value directly in the command
that needs it. There is no option to copy it to the clipboard.

#### Examples

```bash
{{bin}} credentials get openai.api_key   # masked value
```

```bash
{{bin}} credentials get openai.api_key --reveal   # full value in the terminal
```

```bash
{{bin}} credentials get openai.api_key --json   # name, mask and length
```

```bash
{{bin}} credentials get missing.credential; echo "exit=$?"   # confirms exit code 4
```

```bash
TOKEN=$({{bin}} credentials get github.token --reveal) && curl -H "Authorization: Bearer $TOKEN" https://api.github.com/user   # uses the value without printing it
```

### `{{bin}} credentials list`

Lists the saved names. Never shows values.

#### Syntax

```bash
{{bin}} credentials list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

The `ls` alias has the same effect.

#### Output

Text: one name per line, or the empty vault notice. `data` carries
`count` and `names`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Unreadable vault: `CREDENTIALS` (4). Vault file without read permission:
`PERMISSION` (7). A file that disappears during access: `NOT_FOUND` (6).
Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It lists names only. To learn the key source, use `status`. A
missing vault returns an empty list and code 0.

#### Examples

```bash
{{bin}} credentials list   # saved names
```

```bash
{{bin}} credentials list --json   # count and names in JSON
```

```bash
{{bin}} credentials list | wc -l   # how many credentials exist
```

```bash
for name in $({{bin}} credentials list); do echo "$name"; done   # loops over the names
```

```bash
{{bin}} credentials list --json | jq -r '.data.names[]'   # names for a script
```

### `{{bin}} credentials remove`

Removes a credential from the vault.

#### Syntax

```bash
{{bin}} credentials remove <name> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Identifier of the credential to remove. |

##### Options

None.

The `rm` alias has the same effect.

#### Output

Text: confirmation or a warning that the credential did not exist.
`data` carries `name` and `removed`.

#### Persistent effects

Rewrites `credentials.json` without the credential.

#### Permissions

None beyond writing to the vault.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Vault failure:
`CREDENTIALS` (4). Write failure: `PERMISSION` (7). Failure to create the
vault folder: `CONFIG` (3). A file that disappears during access: `NOT_FOUND`
(6). Ctrl+C: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A missing name is not an error: it returns 0 with
`removed = false`. The master key is not changed.

#### Examples

```bash
{{bin}} credentials remove github.token   # deletes the credential
```

```bash
{{bin}} credentials remove github.token --json   # confirms what left
```

```bash
{{bin}} credentials remove old.key; echo "exit=$?"   # a missing name returns 0
```

```bash
{{bin}} credentials remove github.token && {{bin}} credentials list   # checks the list afterwards
```

```bash
{{bin}} credentials remove github.token 2>/dev/null || true   # removes without failing when it is already gone
```

### `{{bin}} credentials status`

Shows the file, the master key source and the number of credentials.

#### Syntax

```bash
{{bin}} credentials status [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with `File`, `Cipher`, `Master key` and
`Credentials`, followed by the names. `data` carries `file`, `exists`,
`masterKeySource`, `count`, `names`, `masterKeyVariable` and `algorithm`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

No refusal is expected. An unreadable vault
appears as an empty list in the text, without deleting anything.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`masterKeySource` is `env`, `file` or `none`. The status does not
decrypt the values; it only tries to read the names.

#### Examples

```bash
{{bin}} credentials status   # file, cipher, key and count
```

```bash
{{bin}} credentials status --json   # full state for an agent
```

```bash
{{bin}} credentials status | grep Master   # only the key source
```

```bash
{{bin}} credentials status --json | jq -r '.data.masterKeySource'   # env, file or none
```

```bash
{{bin}} credentials status --json | jq '.data.count'   # how many credentials exist
```

### `{{bin}} credentials clear`

Deletes `credentials.json` entirely. Keeps `master.key`. Asks for confirmation
in a terminal.

#### Syntax

```bash
{{bin}} credentials clear [--yes]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R, M, W, WS, O, L, S | Clears the vault without asking for confirmation. |

#### Output

Text: confirmation or a warning that there was no vault. `data`
carries `file` and `deleted`.

#### Persistent effects

Deletes the encrypted vault. The master key and the
other files stay.

#### Permissions

In a terminal, it asks for confirmation. Without a terminal
and without `--yes`, it treats the answer as negative.

#### Refusals and exit codes

Negative answer or no `--yes` outside a terminal:
`INTERRUPTED` (130). Write failure: `PERMISSION` (7). Failure to delete the
vault: `CREDENTIALS` (4). A file that disappears during access: `NOT_FOUND`
(6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not delete `master.key`, so a new vault uses the same key.
To change the key, use `rotate-key`. Deleted values cannot be recovered.

#### Examples

```bash
{{bin}} credentials clear   # asks before deleting
```

```bash
{{bin}} credentials clear --yes   # deletes without asking
```

```bash
{{bin}} credentials clear --yes --json   # confirms what was deleted
```

```bash
{{bin}} credentials clear --yes && {{bin}} credentials status   # checks that the vault is gone
```

```bash
{{bin}} credentials clear; echo "exit=$?"   # without a terminal and without --yes, confirms 130
```

### `{{bin}} credentials rotate-key`

Re-encrypts the vault with a new master key and writes `master.key` with mode
0600.

#### Syntax

```bash
{{bin}} credentials rotate-key [--from-env]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Uses `SETUPVIBE_MASTER_KEY` (64 hex characters) as the new key and reads the current one from `master.key`. |

#### Output

Text: confirmation. `data` carries `rotated` and `source` (`env`
or `file`).

#### Persistent effects

Replaces `master.key` and re-encrypts
`credentials.json`. With `--from-env`, the current key is read from
`master.key` and the new one comes from the variable.

#### Permissions

None beyond writing to the vault.

#### Refusals and exit codes

Missing vault: `CREDENTIALS` (4). Missing or
malformed variable: `CREDENTIALS` (4). Write failure: `PERMISSION` (7). A
file that disappears during access: `NOT_FOUND` (6). Ctrl+C: `INTERRUPTED`
(130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The variable must have 64 hexadecimal characters. Without
`--from-env`, the new key is random and the old variable must be removed from
the shell. On failure, the original vault is preserved.

#### Examples

```bash
{{bin}} credentials rotate-key   # generates a new key and re-encrypts the vault
```

```bash
{{bin}} credentials rotate-key --from-env   # uses the key from the variable
```

```bash
{{bin}} credentials rotate-key && unset SETUPVIBE_MASTER_KEY   # removes the old variable from the session
```

```bash
{{bin}} credentials rotate-key 2>/dev/null; echo "exit=$?"   # without a vault, confirms code 4
```

```bash
{{bin}} credentials rotate-key --json   # new key source in JSON
```

### `{{bin}} mcp`

Starts the Model Context Protocol server over stdio, with tools, resources and
prompts for agents.

#### Syntax

```bash
{{bin}} mcp [--list [--http]]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | R, M, W, WS, O, L, S | Lists the registered tools, resources and prompts and exits, without starting the server. |
| `--http` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only with `--list`: includes the tools the MCP over HTTP of the service adds (statistics and, marked `(requires docker)`, Docker). |

#### Output

With `--list`, text with `Tools`, `Resources` and `Prompts`, and
`data` with `name`, `version`, `tools`, `resources` and `prompts`. Without
`--list`, the process speaks JSON-RPC on stdin and stdout until the client
closes, and the final envelope carries `data = { "closed": true }`.

#### Persistent effects

None. The server only reads state and runs tools when
the client asks.

#### Permissions

The same as the binary. Tools that install or remove items
use sudo and require init, as in the CLI.

#### Refusals and exit codes

`--http` without `--list`: `USAGE` (2); the MCP over HTTP runs inside the service (`service mcp-url --rotate`).

Failure to start or lost transport: `MCP` (9). A
failing tool returns a JSON-RPC error without bringing the server down.

#### Limits

Nothing but JSON-RPC may go to stdout; diagnostics go to stderr.
The client configures `{ "command": "setupvibe", "args": ["mcp"] }`. No tool
returns a credential value.

#### Examples

```bash
{{bin}} mcp --list --http   # catalog of the MCP over HTTP of the service
```

```bash
{{bin}} mcp   # starts the server for the MCP client
```

```bash
{{bin}} mcp --list   # lists tools, resources and prompts
```

```bash
{{bin}} mcp --list --json   # full catalog for an agent
```

```bash
{{bin}} mcp install   # configures the server in the installed agents
```

```bash
{{bin}} mcp --list | sed -n '/Tools:/,/Resources:/p'   # only the tools
```

### `{{bin}} mcp install`

Configures the SetupVibe MCP server in Claude Code, Codex and OpenCode.

#### Syntax

```bash
{{bin}} mcp install [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the plan before running. |

#### Output

Text: each configured agent, the skipped ones and the log path.
`data` carries `dryRun`, `skipped` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

In Claude Code, `claude mcp add --scope user`. In
Codex, `codex mcp add`. In OpenCode, the `mcp.setupvibe` block in
`~/.config/opencode/opencode.json`, with a backup at `.setupvibe.bak` before
the first change. The rest of the file is preserved.

The registered command is this executable followed by the active edition and `mcp`, such as `setupvibe linux mcp`, so the agent uses this edition even without a saved edition.

#### Permissions

None beyond writing to the agent files. Does not require a
TTY.

#### Refusals and exit codes

A step failed: `PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An agent that is not installed is skipped, and the text says
which. Running it again does not change what is already configured. It does
not install the agents; use `install` for that.

#### Examples

```bash
{{bin}} mcp install   # configures the agents found on the machine
```

```bash
{{bin}} mcp install --dry-run   # shows the commands and files
```

```bash
{{bin}} mcp install --json   # skipped agents and results in JSON
```

```bash
{{bin}} mcp install 2>&1 | grep not   # only the agents that are not installed
```

```bash
{{bin}} mcp install && claude mcp get setupvibe   # checks the registration in Claude Code
```

### `{{bin}} docs`

Prints the embedded documentation, whole or by topic. It has the same effect
as `--skill`.

#### Syntax

```bash
{{bin}} docs [topic] [--lang <language>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | everything | no | R, M, W, WS, O, L, S | Topic to print. Without it, prints the whole documentation. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG`, then `LANG` | no | R, M, W, WS, O, L, S | Documentation language. |

#### Output

Text: the Markdown. `data` carries `topic` (`all` without an
argument) and `markdown`.

#### Persistent effects

None.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Invalid topic: `USAGE` (2). Language outside the
list: `USAGE` (2).

#### Limits

Every topic works in `--skill`, in `docs` and in the MCP `skill` tool. `troubleshooting` brings the
diagnostics guide and `migration` the SetupVibe 1 migration guide. `inventory`
generates the list from the embedded inventory. `reference` brings only the
registry reference, with commands, arguments, options and exit codes. The
embedded text matches the binary version.

#### Examples

```bash
{{bin}} docs   # all embedded documentation
```

```bash
{{bin}} docs cli   # only the CLI manual
```

```bash
{{bin}} docs mcp --json   # one section in the envelope, for an agent
```

```bash
{{bin}} docs troubleshooting --lang en   # diagnostics guide in English
```

```bash
{{bin}} docs inventory > inventory.md   # writes the item and version list
```

### `{{bin}} doctor`

Checks the runtime, the SetupVibe state, pending prerequisites, the items and
the SetupVibe 1 leftovers. With `--fix`, it applies the safe fixes.

#### Syntax

```bash
{{bin}} doctor [--fix] [--repair-windows] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | no | R, M, W, O, L, S | Apply the safe fixes (folders, shell block) and list the ones that need a decision. |
| `--repair-windows` | – | flag | `false` | no | R, W, O, L, S | Windows: repair the component store and system files (DISM /RestoreHealth, then sfc /scannow); needs an elevated PowerShell and takes minutes. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Preview the steps for `--fix` or `--repair-windows` without applying them. |

#### Output

Text: the `Runtime`, `SetupVibe` and, with `--fix`, `Applied`
sections. Each line uses ✓, ! or ✗. `data` carries `ok`, `runtime`, `findings`
and, with `--fix`, `applied`. Each check has `name`, `status` and `detail`;
each finding has `id`, `level`, `text` and `fix` when present.

#### Persistent effects

On every run, it re-checks the items marked as `fail` and writes `ok` in
`selection.json` when an item passes again. Without `--fix`, nothing beyond
that. With `--fix`, it creates `~/.local/bin`, sets `~/.setupvibe/` to 0700 and
writes the shell block. Before writing the block, it converts SetupVibe 1
files, as `auto` and `shell apply` do. When the same repository appears in a
`setupvibe-*.list` and in a file of yours with different keys, it removes only
the SetupVibe file and runs `apt-get update`. With `--repair-windows`, it runs
DISM and `sfc`.

#### Permissions

Without `--fix`, it runs as a regular user and may run as
root. With `--fix`, it may use sudo for the shell block. `--repair-windows`
requires an elevated PowerShell.

#### Refusals and exit codes

A check with `fail`: `CONFIG` (3). Windows repair
called on another system: `UNSUPPORTED_SYSTEM` (11). A repair step failed:
`PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside a Linux with a graphical session accepted by the inventory (Omarchy and WSL included), and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The doctor creates no files and shows no secrets without `--fix`.
A missing TTY and files not yet created produce `warn`, not `fail`. It points
out containers publishing a port on every interface, an item resolved by
another manager and a pending restart. It does not fix a failing item; that is
`install --force`.

Use `doctor --fix --dry-run` to review the repair steps. In JSON, `data.steps` lists the planned actions.

#### Examples

```bash
{{bin}} doctor   # full diagnostics in text
```

```bash
{{bin}} doctor --fix   # applies the safe fixes and shows the ones that need a choice
```

```bash
{{bin}} doctor --json   # checks and findings in JSON
```

```bash
{{bin}} doctor --repair-windows --json   # on Linux, exits with 11 and the reason in the envelope
```

```bash
{{bin}} doctor --json | jq '.data.findings[] | select(.level=="fail")'   # only the failing findings
```

### `{{bin}} completion`

Prints a registry-generated completion script for bash, zsh, fish or
PowerShell.

#### Syntax

```bash
{{bin}} completion <shell> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Shell the completion script is generated for. |

##### Options

None.

#### Output

Text: the script. `data` carries `shell` and `script`.

#### Persistent effects

None. The script enters the shell only when you load
it or add the line to the startup file.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Shell outside the list: `USAGE` (2), with the
accepted values.

#### Limits

The script covers commands, subcommands, local and global options
and enum values from the registry. A person who changes version must generate
the script again. Zsh uses `compdef` and `compadd`, without `bashcompinit`.

#### Examples

```bash
eval "$({{bin}} completion bash)"   # completion in the current Bash session
```

```bash
eval "$({{bin}} completion zsh)"   # completion in the current Zsh session
```

```bash
{{bin}} completion fish | source   # completion in the current Fish session
```

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # completion in PowerShell
```

```bash
{{bin}} completion zsh > ~/.zsh/completions/_setupvibe   # file to load later
```
