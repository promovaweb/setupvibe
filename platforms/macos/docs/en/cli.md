# macOS edition CLI reference

This page describes each command of the SetupVibe 2 macOS edition as it behaves on a Mac. In headings and examples, `{{bin}}` stands for `setupvibe macos`; on a Mac with the edition saved, the prefix can be omitted.

## Conventions

- `<value>` is required, `[value]` is optional and `...` accepts repetition.
- Options accept `--name value` and `--name=value`. `--` ends the options.
- Commands, options, paths and variables appear as the binary writes them, in English.
- The macOS edition uses the shared development base, the same as the Linux and Remote editions: `init`, `doctor` and `ssh` are native to macOS; the other commands come from that base and this page records what they do on a Mac.

## Global options

They apply to every command, in any position.

| Option | Alias | Effect |
| --- | --- | --- |
| `--help` | `-h` | Shows the help of the current command and exits with 0, skipping the startup check. |
| `--version` | `-V` | Prints the version and exits with 0. |
| `--json` | – | Output in the `{ ok, command, data }` or `{ ok, command, error }` envelope. Errors come as JSON too. |
| `--skill [topic]` | – | Prints the embedded documentation, written for agents. With a topic, only that part. |
| `--opencli` | – | Prints the OpenCLI description (JSON) of the whole command tree. |
| `--no-color` | – | Turns off ANSI colors in text. Same as `NO_COLOR=1`. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

## Text and JSON output

Without `--json`, the result goes to stdout as text and notices go to stderr. With `--json` (or `output.format json`), stdout receives a single envelope; `ok: false` carries `error.code`, `error.name` and `error.message`. Commands that run steps also print the run log events as JSON lines before the envelope. The exit code is the same in both formats and is listed in [exit-codes.md](exit-codes.md).

## How to read the sections

Each command has Syntax, Arguments and options, Output, Persistent effects, Permissions, Refusals and exit codes, Limits and five Examples. The Editions column of the tables uses the letters R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux) and S (Server) for the editions that accept the same parameter. `{{bin}} --skill reference` prints the same tree from the registry, `{{bin}} <command> --help` shows the help of one command and `{{bin}} docs inventory` lists the macOS inventory items.

## Commands

### `setupvibe edition`

Shows the edition saved for the current user. With the `set` subcommand, it changes that preference.

#### Syntax

```bash
setupvibe edition
setupvibe edition set <edition>
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: `Saved edition: macos`, or a notice that no edition is saved with the way to pick one. With `--json`, `data.edition` holds the edition or `null`.

#### Persistent effects

None. It only reads `~/.setupvibe/edition.json`.

#### Permissions

Read access to the `~/.setupvibe/` folder of the current account. It runs on any system, because it skips the startup check.

#### Refusals and exit codes

Unreadable `edition.json` or invalid JSON in it: `CONFIG` (3).

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

On macOS, without a saved edition, commands without a prefix use the macOS edition. The `edition` field of `config.json` records who ran `init`; the usage preference lives in `edition.json`.

#### Examples

```bash
setupvibe edition   # shows the saved edition
```

```bash
setupvibe edition --json   # saved edition in data.edition
```

```bash
setupvibe edition --no-color   # text without ANSI colors
```

```bash
setupvibe edition --json | jq -r '.data.edition'   # only the edition name, for a script
```

```bash
setupvibe edition --help   # help for the group and the set subcommand
```

### `setupvibe edition set`

Saves the edition used by the TUI and by commands without a prefix, after showing what changes.

#### Syntax

```bash
setupvibe edition set <edition> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition saved for the current user. On a Mac, only `macos` passes the system check. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

With `--dry-run`, the command applies the same refusals, answers `data.dryRun: true` and does not write the file.

#### Output

On stderr, the line `Default edition: <before> → <after>` and the notice that installed items stay. With `--json`, `data.previous` and `data.edition`.

#### Persistent effects

Writes `~/.setupvibe/edition.json`.

#### Permissions

A regular account. No sudo.

#### Refusals and exit codes

An edition outside the list: `USAGE` (2). An edition that does not run on this system, such as `remote` or `windows` on a Mac: `UNSUPPORTED_SYSTEM` (11). Saving `macos` as root: `ROOT` (12).

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It installs and removes nothing: the change applies to the next runs. An explicit prefix, such as `setupvibe macos`, always wins over the saved preference.

#### Examples

```bash
setupvibe edition set macos   # saves the macOS edition for this account
```

```bash
setupvibe edition set macos --json   # saves and returns previous and edition
```

```bash
setupvibe edition set linux   # on a Mac, exits with 11 and points to setupvibe macos
```

```bash
setupvibe edition set remote --json   # on a Mac, exits with 11 and the reason in the envelope
```

```bash
setupvibe edition set macos && setupvibe edition   # saves and checks the choice
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Opens the terminal interface on Home, with one card per module: Inventory, User, Doctor, Logs, Tailscale, System and About.

#### Syntax

```bash
{{bin}} tui [--tab <tab>]
{{bin}}
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` | `tui.initialTab` / `overview` | no | R, M, W, WS, O, L, S | Module opened at start, for this run only. `overview` is Home. |

#### Output

The interface takes over the terminal. On exit nothing is printed; with `--json`, the final envelope carries `data.closed: true`.

#### Persistent effects

The first edition choice writes `edition.json`. The language and theme keys write `tui.language` and `tui.theme` in `settings.json`. Inventory and Doctor actions run the CLI and write what it writes.

#### Permissions

Requires stdin and stdout on a TTY. It needs no sudo to open.

#### Refusals and exit codes

Without a TTY: `NO_TTY` (8).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`--tab` accepts the eight listed values. `wsl` and `qemu`, valid in `tui.initialTab`, open Home on macOS. Keys and panels are in [tui.md](tui.md).

#### Examples

```bash
{{bin}} tui   # opens on the tui.initialTab module
```

```bash
{{bin}} tui --tab inventory   # starts on Inventory, with the item list
```

```bash
{{bin}} tui --tab doctor   # starts on Doctor, with the machine findings
```

```bash
{{bin}} tui --tab tailscale   # starts on Tailscale, with the app state
```

```bash
{{bin}} tui --tab about   # starts on About, with version and credits
```

### `{{bin}} system`

Shows the detected system, the machine variant, the update status and leftovers of SetupVibe 1.

#### Syntax

```bash
{{bin}} system [--no-update-check]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Does not check the network for a newer version. |

#### Output

Text: the `System` and `Update` tables. With `--json`, `data` holds `edition`, `system`, `id`, `name`, `version`, `arch` (`x64` or `arm64`), `wsl`, `headless`, `publicIp`, `variant`, `setupvibe1` and, when the check runs, `update` with `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt` and `source` (`network`, `cache` or `offline`).

#### Persistent effects

The version check writes the six-hour cache in `~/.setupvibe/state/update-check.json`.

#### Permissions

A regular account. No sudo.

#### Refusals and exit codes

macOS older than 12 or an unsupported architecture: `UNSUPPORTED_SYSTEM` (11), with the reason in the text.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The check has a short timeout and never stops the command. Without network, `source` becomes `offline` and `latest` is absent. The check uses the channel of `config set channel`; with no channel saved, `beta` on a pre-release version and `stable` on a final version (spec 0043).

#### Examples

```bash
{{bin}} system   # system, variant and update
```

```bash
{{bin}} system --no-update-check   # reading without checking the network
```

```bash
{{bin}} system --json   # full result for an agent
```

```bash
{{bin}} system --json | jq -r '.data.arch'   # x64 on Intel, arm64 on Apple Silicon
```

```bash
{{bin}} system --json --no-update-check | jq '.data.setupvibe1'   # SetupVibe 1 leftovers before migrate
```

### `{{bin}} init`

Prepares the session account and checks the native macOS kit: Command Line Tools, Git, Zsh, mise, Starship, the Zsh profile blocks, Homebrew with the Tailscale app, and the Tailscale session.

#### Syntax

```bash
{{bin}} init [--dry-run] [--non-interactive] [--allow-elevation] [--config <file>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Runs only the probe of each unit and returns the plan. Exits with 0 even with pending units. |
| `--non-interactive` | – | flag | `false` | no | R, M, W | Opens no dialogs: without `--allow-elevation`, the Command Line Tools step does not open the `xcode-select --install` window. |
| `--allow-elevation` | – | flag | `false` | no | M, W | Allows the steps that use sudo: Command Line Tools through `softwareupdate`, Homebrew and the Tailscale cask. |
| `--config` `<file>` | – | text | – | no | R, M, W | JSON answers file. Reads `git.name` and `git.email` and writes each one to the global Git settings when they are empty. |

#### Output

Text: one line per unit, `✓` ready or `·` pending, with the detail and, below it, the action that fixes it. With `--json`, `data` holds `code`, `edition`, `system`, `provider: "native"`, `action: "init"`, `target` (`host`, `user`, `arch`, `home`), `dryRun`, `ready`, `items`, `steps` (`id`, `description`), `findings` (`id`, `ok`, `detail`, `path`, `action`, `changed`, `code`) and `nextAction`.

#### Persistent effects

Without `--dry-run`, it takes the `run.lock` lock, repairs the missing units and checks each one again: it creates `~/.local/bin/mise` (a link to a catalog mise already present, or a verified download), installs Starship through mise, writes the SetupVibe blocks in `.zshenv` and `.zshrc` (honoring `ZDOTDIR`) and, with `--allow-elevation`, installs the Command Line Tools, Homebrew (official installer checked by SHA-256) and the Tailscale cask. It writes `selection.json`, marking ready items as adopted when they already existed, and `config.json` with `edition`, `system`, `user`, `init` and `nativeHost`.

#### Permissions

A regular account of the macOS session. System steps need `--allow-elevation` and a sudo that accepts the password on the terminal, or a passwordless rule. The Tailscale app asks for system permission approval in the graphical interface.

#### Refusals and exit codes

`--config` unreadable, carrying credentials or with an invalid `git` field: `CONFIG` (3), before any probe. Without `--dry-run`, a unit still pending after the repair makes the command exit with the code of that failure, when it has one, or with `PARTIAL` (10). A system step without `--allow-elevation`, or sudo asking for a password with no terminal: `SUDO_PASSWORD` (13). Another run holding the lock: `LOCKED` (30). The registry also declares `NETWORK_OR_API` (5), `NOT_FOUND` (6) and `REBOOT_PENDING` (20); in this version a failed mise or Homebrew download shows up as a pending unit with `PARTIAL` (10), and the macOS `init` never asks for a restart.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Without `--allow-elevation` and with a terminal, the Command Line Tools step opens the `xcode-select --install` dialog; finish it and run `init` again. The `tailscale-session` unit has no repair: open the app, approve the permissions and sign in to the tailnet. An executable that exists but fails is left as it is, with its path in the detail, for you to adopt or fix. Graphical installs, system extension approval and Tailscale sign-in are only confirmed on a real machine.

#### Examples

```bash
{{bin}} init --dry-run   # probes the kit and shows what is missing
```

```bash
{{bin}} init   # repairs what needs no sudo: mise, Starship and the Zsh profile
```

```bash
{{bin}} init --allow-elevation   # includes Command Line Tools, Homebrew and Tailscale
```

```bash
{{bin}} init --config respostas.json --dry-run   # shows whether git.name and git.email from the file would apply
```

```bash
{{bin}} init --non-interactive --json   # run without dialogs for a script
```

### `{{bin}} auto`

Installs the inventory selection without questions, with answers taken from options, `SETUPVIBE_*` variables or a `--config` file.

#### Syntax

```bash
{{bin}} auto [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R, M, O, L, S | Writes `user.name` in the global Git settings. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R, M, O, L, S | Writes `user.email` in the global Git settings. |
| `--profile` `<name>` | – | text | `SETUPVIBE_PROFILE` / whole inventory | no | R, M, W, O, L, S | Inventory profile: `essencial` or `remoto`. `none` starts from an empty base. |
| `--only` `<ids>` | – | text | `SETUPVIBE_ONLY` | no | R, M, W, O, L, S | IDs added to the selection, comma-separated. |
| `--exclude` `<ids>` | – | text | `SETUPVIBE_EXCLUDE` | no | R, M, W, O, L, S | IDs removed from the selection, comma-separated. |
| `--tailscale-authkey` `<key>` | – | text | `TAILSCALE_AUTHKEY` | no | R, M, O, L, S | Key to join the tailnet after installing Tailscale. Prefer the variable, which the log masks. |
| `--timezone` `<zone>` | – | text | `SETUPVIBE_TIMEZONE` | no | R, M, O, L, S | Time zone applied by the Server security module. Accepted by the parser. No effect on macOS. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | no | R, M, O, L, S | Restarts and resumes when the machine asks for a restart. On macOS the request is read from `/var/run/reboot-required`, which the system never creates, so the option does not restart the Mac. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | no | R, M, O, L, S | Registers PM2 with systemd to start at boot; the plan skips this step on macOS. Accepted by the parser. No effect on macOS. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | no | R, M, O, L, S | Adds `--ssh` to the `tailscale up` run with the auth key. |
| `--config` `<file>` | – | text | – | no | R, M, W, O, L, S | Answers file in the `config export` format, without secrets. |
| `--plan` `<file>` | – | text | – | no | R, M, W, O, L, S | Writes the plan as JSON to the file and exits without changing the machine. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirms the firewall, fail2ban and SSH changes of the security module. Accepted by the parser. No effect on macOS, which has no such module. |
| `--skip-network-check` | – | flag | `false` | no | R, M, O, L, S | Skips the network and clock check, for offline mirrors and caches; the downloads still need their sources. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Shows the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuses downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Loads an extra PEM CA bundle, for corporate networks. |

#### Output

Text: each step with `✓`, `-` or `✗`, the summary, the skipped parts and the log path. In the plan, `data` holds `dryRun`, `system`, `items`, `skipped`, `security` and `steps`. In a real run, `version`, `finishedAt`, `log`, `system`, `items`, `skipped`, `security`, `results` and `checks`. With `--json`, each run log event is printed as a JSON line before the envelope.

#### Persistent effects

Installs the items with the macOS inventory method (Homebrew, mise, official installer, Git or verified archive), writes the shell and tmux blocks, records the Git identity, joins the tailnet when a key is given, and writes `selection.json`, `last-run.json`, `config.json` (with the `init` record when the prerequisites pass), `~/.config/mise/mise.lock` and the run log in `~/.setupvibe/logs/`.

#### Permissions

A regular account with passwordless sudo: outside `--dry-run`, `auto` runs `sudo -n true` before it starts. It needs no TTY.

#### Refusals and exit codes

Invalid `--config`, unknown profile or ID: `USAGE` (2). sudo asking for a password: `SUDO_PASSWORD` (13). Less free space than required: `DISK_SPACE` (14). Network, locale or clock out of range: `NETWORK_OR_API` (5). Failed items or checks: `PARTIAL` (10). Restart pending: `REBOOT_PENDING` (20). Another run holding the lock: `LOCKED` (30). Ctrl+C: `INTERRUPTED` (130). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `auto` of the shared base does not use the native units of the macOS `init`: for the Command Line Tools, Homebrew and the Tailscale app with dialogs and approval, run `init --allow-elevation` first. A failed step does not stop the next ones. `--only` and `--exclude` do not drop dependencies. `profile: "none"` in the file means an empty base; without `profile`, the whole inventory is selected. Graphical installs are only confirmed on a real machine.

#### Examples

```bash
{{bin}} auto --dry-run   # full plan without changing the Mac
```

```bash
{{bin}} auto --profile essencial --dry-run   # plan for the essencial profile
```

```bash
{{bin}} auto --profile essencial --exclude docker --json   # a slice of the profile with output for automation
```

```bash
{{bin}} auto --config setupvibe.json --git-name Ana --git-email ana@example.com   # repeats another machine's selection with the Git identity
```

```bash
{{bin}} auto --plan plano.json   # writes the plan as JSON and exits without changes
```

### `{{bin}} list`

Shows the macOS edition inventory with the status of each item on this machine, including the Promovaweb catalog.

#### Syntax

```bash
{{bin}} list [--category <id>] [--check]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | text | all | no | R, M, W, O, L, S | Shows one category only: `system`, `languages`, `terminal`, `shell`, `devops`, `network`, `ai` or `promovaweb`. |
| `--check` | – | flag | `false` | no | R, M, O, L, S | Also runs the check of each selected item. |

#### Output

Text: one section per category, with marker, ID, version and status. With `--json`, `data` holds `system` and `items`; each item has `id`, `name`, `category`, `version`, `default`, `status`, `elsewhere` when the copy came from another manager, and `check` with `--check`. With `--category promovaweb`, `data` gains `projects`, `distributions` and `notice`.

#### Persistent effects

None. `--check` runs the check commands, without installing or removing.

#### Permissions

A regular account. It does not need `init`.

#### Refusals and exit codes

`--category promovaweb` on a system without catalog support: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The macOS inventory has 85 items; `docs inventory` prints the full table. The `other` status marks a copy outside the mise folders, with its path beside it. An unknown category returns an empty list.

#### Examples

```bash
{{bin}} list   # full inventory with the status of each item
```

```bash
{{bin}} list --category ai   # only the AI agents
```

```bash
{{bin}} list --check   # status and check of the selected items
```

```bash
{{bin}} list --category promovaweb --json   # Promovaweb CLIs with distributions and notice
```

```bash
{{bin}} list --json | jq -r '.data.items[] | select(.status=="outdated") | .id'   # IDs with a new pinned version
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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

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

Installs inventory items and their dependencies, or a mise tool outside the inventory with `--external`.

#### Syntax

```bash
{{bin}} install <items>... [options]
{{bin}} install --external <tool[@version]> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | IDs from the inventory or the Promovaweb catalog. With `--external`, one mise tool, such as `terraform` or `terraform@1.13.4`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, L, S | Installs a mise tool outside the inventory, pins the resolved version and records it in `external.json`. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstalls items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirms the firewall, fail2ban and SSH changes of the security module. Accepted by the parser. No effect on macOS, which has no such module. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Shows the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuses downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Loads an extra PEM CA bundle, for corporate networks. |

#### Output

Text: each step and, in a real run, the log path. With `--json`, `data` holds `dryRun`, `items` and `skipped` in the plan; `log` and `results` in a real run, with `checks` when a check fails. With `--external`, `tool` and `version`.

#### Persistent effects

Installs with the item's macOS method (Homebrew, mise, official installer, Git or verified archive) and updates `selection.json` with version and status. With `--external`, records the tool in `external.json`.

#### Permissions

A regular account with `init` completed. Uses sudo when the method needs it; without a terminal, sudo needs a passwordless rule.

#### Refusals and exit codes

No completed `init`, or a catalog item missing from the inventory: `CONFIG` (3). Unknown ID or `--external` with more than one tool: `USAGE` (2). A project distributed only as a skill (`brandfy`, `companify`, `termfy`, `herdrfy`) or a tool mise does not know: `NOT_FOUND` (6). A catalog CLI without support for the system: `UNSUPPORTED_SYSTEM` (11). A failed step or check: `PARTIAL` (10). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

An item that passes its check is skipped, unless `--force`. Dependencies are added even when not named. A copy from another manager is kept and the notice shows its path. Promovaweb CLIs are installed by mise at the exact catalog version, with `node` as a dependency.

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
{{bin}} install specsfy --json   # installs a Promovaweb CLI through mise
```

```bash
{{bin}} install node --force --cache-dir /tmp/setupvibe-cache   # reinstalls reusing downloads
```

### `{{bin}} remove`

Removes inventory items, or a tool installed with `install --external`.

#### Syntax

```bash
{{bin}} remove <items>... [options]
{{bin}} remove --external <tool> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item IDs. With `--external`, one tool recorded in `external.json`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, W, L, S | Removes a tool installed outside the inventory. |
| `--include-native` | – | flag | `false` | no | R, M, W, O, L, S | Also removes the Homebrew packages, with `brew uninstall`. |
| `--force` | – | flag | `false` | no | R, M, W, O, L, S | Removes an item adopted by `init` or required by another selected item. |
| `--yes` | `-y` | flag | `false` | without a terminal, when applying | R, M, W, O, L, S | Confirms without asking. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |

#### Output

Text: each step and the refused items with the reason. With `--json`, `data` holds `dryRun` and `refused` in the plan; `log` and `results` in a real run.

#### Persistent effects

Removes what SetupVibe installed in the user's space and updates `selection.json`. With `--external`, drops the tool from `external.json`. Homebrew packages only go with `--include-native`.

#### Permissions

Asks for confirmation on a terminal; without one, requires `--yes`. Uses sudo when the removal needs it.

#### Refusals and exit codes

No `--yes` and no terminal, unknown ID or a selected dependent without `--force`: `USAGE` (2). A negative answer or Ctrl+C: `INTERRUPTED` (130). Unknown external tool: `NOT_FOUND` (6). A failed step: `PARTIAL` (10). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

An item `init` found on the machine stays, unless `--force`. `--dry-run` shows the plan and asks nothing. The native kit units (Command Line Tools, Homebrew, Tailscale app) are not uninstalled by this command.

#### Examples

```bash
{{bin}} remove go --yes   # removes the Go installed by SetupVibe
```

```bash
{{bin}} remove imagemagick --include-native --dry-run   # shows the removal of the Homebrew package
```

```bash
{{bin}} remove --external terraform --yes   # removes a tool from install --external
```

```bash
{{bin}} remove node --force --yes   # removes it even with another item depending on it
```

```bash
{{bin}} remove go rust --yes --json   # removes two items and returns the result as JSON
```

### `{{bin}} update`

Updates the selected items whose pinned version changed in this binary's inventory.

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

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Confirms the firewall, fail2ban and SSH changes of the security module. Accepted by the parser. No effect on macOS, which has no such module. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, W, O, L, S | Shows the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, W, O, L, S | Reuses downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, W, O, L, S | Loads an extra PEM CA bundle, for corporate networks. |

#### Output

Text: each item that changes, from which version to which, and the steps. With `--json`, `data` holds `outdated` (`id`, `from`, `to`) and, in a real run, `log` and `results`, with `checks` when something fails.

#### Persistent effects

Reinstalls the outdated items, updates `selection.json` and writes a run log.

#### Permissions

A regular account with `init` completed. Uses sudo when the method needs it.

#### Refusals and exit codes

No completed `init`: `CONFIG` (3). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11). A failed step or check: `PARTIAL` (10). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It does not look up new versions online: it compares the selection with the embedded inventory. To replace the binary, use `upgrade`. Items in `external.json` are left out.

#### Examples

```bash
{{bin}} update --dry-run   # shows which items would change version
```

```bash
{{bin}} update   # reinstalls items whose pinned version changed
```

```bash
{{bin}} update --json   # outdated and each step result as JSON
```

```bash
{{bin}} update --verbose   # shows the full output of each command
```

```bash
{{bin}} update --ca-file /etc/ssl/cert.pem --dry-run   # plan on a network with its own CA
```

### `{{bin}} check`

Checks that the selected items are installed at the pinned versions.

#### Syntax

```bash
{{bin}} check [items]...
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | `selection.json` or the `essencial` profile | no | R, M, W, O, L, S | IDs to check. Without arguments, the selection; without a selection, the `essencial` profile. |

##### Options

None.

#### Output

Text: one line per item, with `✓` or `✗`, the check output and the expected version. With `--json`, `data` holds `system` and `results` (`id`, `status`, `output`, `expected`).

#### Persistent effects

None, apart from the status in `selection.json`: a checked item that passes again changes from `fail` to `ok`, and the rest of the file stays as it is. Otherwise, it only runs the check commands.

#### Permissions

A regular account.

#### Refusals and exit codes

Unknown ID: `USAGE` (2). Missing item or wrong version: `PARTIAL` (10). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`initOnly` items and items without a macOS install are left out. For the native kit (Command Line Tools, Tailscale app, session), use `doctor`.

#### Examples

```bash
{{bin}} check   # checks the whole selection
```

```bash
{{bin}} check node php --json   # two items with the result as JSON
```

```bash
{{bin}} check starship   # checks only Starship and its pinned version
```

```bash
{{bin}} check --json | jq '.data.results[] | select(.status=="fail")'   # only what failed
```

```bash
{{bin}} check node || echo falhou   # handles the failure in a script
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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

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

Groups the shell configuration: `apply` writes the SetupVibe blocks and `remove` takes them out.

#### Syntax

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
{{bin}} shell remove [--dry-run]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand. See `shell apply` and `shell remove`.

#### Persistent effects

The subcommands change `~/.zshrc`, `~/.tmux.conf` and the files in `~/.setupvibe/shell/`.

#### Permissions

Write access to the files in your home.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Content outside the markers does not change. The profile blocks written by `init` (`.zshenv` and `.zshrc`) use the same marker.

#### Examples

```bash
{{bin}} shell apply --dry-run   # files and blocks that would be written
```

```bash
{{bin}} shell apply   # writes block, aliases, preset and tmux
```

```bash
{{bin}} shell remove --dry-run   # what would leave the files
```

```bash
{{bin}} shell remove   # takes out only the SetupVibe blocks
```

```bash
{{bin}} shell --help   # lists both subcommands
```

### `{{bin}} shell apply`

Writes the SetupVibe block in `~/.zshrc`, the aliases, the Starship preset and the tmux settings.

#### Syntax

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Shows the plan without changing the machine. |
| `--preset` `<name>` | – | text | – | no | R, M, O, L, S | Applies a preset from `starship preset --list` to `~/.setupvibe/shell/starship.toml`. |

#### Output

Text: each step and the log path. With `--json`, `data` holds `dryRun` and `steps` in the plan; `log` and `results` in a real run.

#### Persistent effects

Writes the block between `# >>> setupvibe >>>` and `# <<< setupvibe <<<`, with the Oh My Zsh `macos` and `tmux` plugins, the aliases in `~/.setupvibe/shell/aliases.sh` and `aliases-agents.sh`, the `gruvbox-rainbow` preset when there is no Starship configuration, `~/.setupvibe/shell/tmux.conf` and empty `.local` files. It backs up to `~/.setupvibe/backups/` before the first change. On macOS it does not change the login shell.

#### Permissions

Write access to your home. No TTY required.

#### Refusals and exit codes

A failed step: `PARTIAL` (10). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The block is replaced whole on every run; your lines live in `~/.zshrc.local` and `~/.tmux.conf.local`. An alias that collides with a program, function or existing alias is skipped. A `STARSHIP_CONFIG` already set wins over the preset.

#### Examples

```bash
{{bin}} shell apply --dry-run   # plan of the blocks and files
```

```bash
{{bin}} shell apply   # applies the block and the aliases
```

```bash
{{bin}} shell apply --preset tokyo-night   # changes the Starship preset
```

```bash
{{bin}} shell apply --json   # result as JSON for an agent
```

```bash
{{bin}} shell apply && exec zsh -l   # applies and reloads the shell
```

### `{{bin}} shell remove`

Removes the SetupVibe blocks from `~/.zshrc`, `~/.bashrc` and `~/.tmux.conf`, keeping the rest of the files.

#### Syntax

```bash
{{bin}} shell remove [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Shows the plan without changing the machine. |

#### Output

Text: each step and the log path. With `--json`, `data` holds `dryRun` and `steps` in the plan; `log` and `results` in a real run.

#### Persistent effects

Deletes only the content between the markers. The `.local` files, the backups and the installed items stay.

#### Permissions

Write access to the files in your home.

#### Refusals and exit codes

A failed step: `PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It uninstalls no packages and does not delete `~/.setupvibe/`. The `.zshenv` block written by `init` stays; `doctor --fix` writes the `.zshrc` one again. To remove everything, use `self uninstall`.

#### Examples

```bash
{{bin}} shell remove --dry-run   # shows what would leave the files
```

```bash
{{bin}} shell remove   # takes out the blocks and keeps the rest
```

```bash
{{bin}} shell remove --json   # result as JSON
```

```bash
{{bin}} shell remove && exec zsh -l   # takes out the blocks and reloads the shell
```

```bash
{{bin}} shell remove && {{bin}} shell apply   # rewrites the block from scratch
```

### `{{bin}} migrate`

Moves a Mac set up by SetupVibe 1 (`desktop.sh`) to SetupVibe 2, keeping your settings.

#### Syntax

```bash
{{bin}} migrate [--dry-run] [--remove-legacy <items>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, L, S | Shows the plan without changing the machine. |
| `--remove-legacy` `<items>` | – | text | – | no | R, M, W, L, S | Without a terminal, SetupVibe 1 duplicates to remove: `go`, `rbenv`, `npm-global`, `nodesource` or `all`, comma-separated. |

#### Output

Text: the plan, the lines that move between files and the kept duplicates. With `--json`, `data` holds `v1`, `moved`, `removeLegacy` and `keptLegacy`; in the plan, `dryRun` and `steps`; in a real run, `log` and `results`.

#### Persistent effects

Backs up the old `.zshrc` and `.tmux.conf`, moves your personal lines to `~/.zshrc.local` and `~/.tmux.conf.local`, writes the SetupVibe 2 blocks, keeps `ssh_copy_id` as a shortcut, records `migratedFromV1` in `config.json` and adopts the installed items in `selection.json`. It removes the confirmed duplicates.

#### Permissions

On a terminal, asks once per duplicate. Without one, removes only what `--remove-legacy` lists. Uses sudo when the removal needs it.

#### Refusals and exit codes

Unknown value in `--remove-legacy`: `USAGE` (2). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11). A failed step: `PARTIAL` (10). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Without SetupVibe 1 traces, it exits with 0 and changes nothing. Secrets in the moved lines are masked in the plan. `nodesource` only exists on Linux; on a Mac that duplicate is never found.

#### Examples

```bash
{{bin}} migrate --dry-run   # plan, moved lines and duplicates
```

```bash
{{bin}} migrate   # converts the files and asks about each duplicate
```

```bash
{{bin}} migrate --remove-legacy go,rbenv   # without a terminal, removes only these duplicates
```

```bash
{{bin}} migrate --remove-legacy all   # without a terminal, removes every duplicate
```

```bash
{{bin}} migrate --json --dry-run   # full plan as JSON
```

### `{{bin}} upgrade`

Replaces this binary with the newest release of its channel, verified against `SHA256SUMS` and, with cosign installed, its Sigstore signature.

#### Syntax

```bash
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only reports whether a new version exists. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` in `config.json` / `stable` | no | R, M, W, WS, O, L, S | Release channel to check. |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the upgrade plan (`SEMVER` version, asset and `SHA256SUMS` check) without downloading or replacing the binary. |

#### Output

Text: the current version, the new one and the verification result. With `--json`, `data` holds `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt`, `source` and, when it replaces, `upgraded`, `path` and `signature` (`verified`, `skipped` or `invalid`).

#### Persistent effects

Downloads the `setupvibe-darwin-x64` or `setupvibe-darwin-arm64` binary from the release, checks the SHA-256 and replaces the executable in place. Writes the check cache in `~/.setupvibe/state/update-check.json`.

#### Permissions

Write access to the binary's folder. It never calls sudo by itself; with the binary in `/usr/local/bin`, run it with sudo.

#### Refusals and exit codes

No network, unreadable `version.json` or invalid signature: `NETWORK_OR_API` (5). No permission to replace the file: `PERMISSION` (7). A platform without a binary in the release: `UNSUPPORTED_SYSTEM` (11). Running from source: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It only replaces compiled binaries. Without cosign, verification stops at the SHA-256 and the text says so. For inventory items, use `update`.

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
sudo {{bin}} upgrade   # when the binary lives in /usr/local/bin
```

### `{{bin}} skill`

Groups the catalog skills by agent and scope. Arguments after `--` go to Vercel Skills.

#### Syntax

```bash
{{bin}} skill <list|install|update|remove> [id] [--agent <agent>] [--scope <scope>]
{{bin}} skill -- <args>...
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand.

#### Persistent effects

The subcommands write in the agent's skill folders, with a receipt in `~/.setupvibe/`.

#### Permissions

A regular session account.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The catalog holds the `promovaweb` group skills and `better-accessibility` in the `recommended` group. The `--` form runs the hidden `skill vercel` subcommand.

#### Examples

```bash
{{bin}} skill list   # Codex skills in the current project
```

```bash
{{bin}} skill install promovaweb --dry-run   # plan for the promovaweb group
```

```bash
{{bin}} skill update --scope user   # updates the managed skills in the account
```

```bash
{{bin}} skill remove recommended --agent claude-code   # removes the recommended group from Claude Code
```

```bash
{{bin}} skill -- list   # forwards list to Vercel Skills
```

### `{{bin}} skill list`

Lists the catalog skills with revision, destination and state for the chosen agent and scope.

#### Syntax

```bash
{{bin}} skill list [id] [--agent <agent>] [--scope <scope>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | no | R, M, W, O | A catalog skill ID, such as `herdrfy` or `specsfy-setup`, or a group: `promovaweb` or `recommended`. Without it, every managed skill in the scope. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. Codex, OpenCode and Antigravity use `.agents/skills`; Claude Code uses `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` writes in the current folder; `user` writes in the session home (or in `CLAUDE_CONFIG_DIR` for Claude Code). |

#### Output

Text: one line per skill with the effect and the destination. With `--json`, `data` holds the per-skill report: ID, revision, destination, status, owners (agents) and changes; in the plan, the `argv` that would run.

#### Persistent effects

None. It only reads the folders and the receipts.

#### Permissions

Read access to the project and the home.

#### Refusals and exit codes

An ID outside the catalog: `NOT_FOUND` (6). Unreadable folder: `CONFIG` (3) or `PERMISSION` (7). Partial reading: `PARTIAL` (10). A system outside the catalog: `UNSUPPORTED_SYSTEM` (11).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

A copy changed outside SetupVibe shows as `modified`; a folder SetupVibe did not create shows as `external`.

#### Examples

```bash
{{bin}} skill list   # Codex skills in the current project
```

```bash
{{bin}} skill list herdrfy --agent claude-code   # one skill in Claude Code
```

```bash
{{bin}} skill list promovaweb --scope user   # promovaweb group in the account
```

```bash
{{bin}} skill list --agent opencode --json   # OpenCode report as JSON
```

```bash
{{bin}} skill list recommended --agent antigravity-cli   # recommended group in Antigravity
```

### `{{bin}} skill install`

Installs a catalog skill or group at the pinned revision, checked by SHA-256.

#### Syntax

```bash
{{bin}} skill install <id> [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, W, O | A catalog skill ID, such as `herdrfy` or `specsfy-setup`, or a group: `promovaweb` or `recommended`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. Codex, OpenCode and Antigravity use `.agents/skills`; Claude Code uses `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` writes in the current folder; `user` writes in the session home (or in `CLAUDE_CONFIG_DIR` for Claude Code). |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows the plan without changing the machine. |

#### Output

Text: one line per skill with the effect and the destination. With `--json`, `data` holds the per-skill report: ID, revision, destination, status, owners (agents) and changes; in the plan, the `argv` that would run.

#### Persistent effects

Downloads the skill with `npx skills` through the mise Node into a temporary folder, verifies it and publishes it to `.agents/skills/<id>` or `.claude/skills/<id>`, with a receipt.

#### Permissions

A regular session account, with the edition's mise and Node.

#### Refusals and exit codes

An ID outside the catalog, or `update` of a skill that was never installed: `NOT_FOUND` (6); also `NOT_FOUND` when the edition's mise or Node is missing. A copy changed outside SetupVibe, a relative `CLAUDE_CONFIG_DIR` or a failure handling the folder: `CONFIG` (3). No write permission on the destination: `PERMISSION` (7). Failed download through `npx skills`: `NETWORK_OR_API` (5). No disk space: `DISK_SPACE` (14). Another operation holding the lock: `LOCKED` (30). Some skills of a group failed: `PARTIAL` (10). A system outside the catalog: `UNSUPPORTED_SYSTEM` (11). A write as root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

A copy changed outside SetupVibe is preserved. The download needs network.

#### Examples

```bash
{{bin}} skill install herdrfy   # installs for Codex, in the current project
```

```bash
{{bin}} skill install promovaweb --dry-run   # plan for the group without downloading
```

```bash
{{bin}} skill install specsfy-setup --agent claude-code --scope user   # installs for Claude Code in the account
```

```bash
{{bin}} skill install better-accessibility --agent opencode   # recommended skill in OpenCode
```

```bash
{{bin}} skill install recommended --json   # recommended group with a JSON report
```

### `{{bin}} skill update`

Updates the managed skills in the scope to the catalog revision.

#### Syntax

```bash
{{bin}} skill update [id] [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | no | R, M, W, O | A catalog skill ID, such as `herdrfy` or `specsfy-setup`, or a group: `promovaweb` or `recommended`. Without it, every managed skill in the scope. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. Codex, OpenCode and Antigravity use `.agents/skills`; Claude Code uses `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` writes in the current folder; `user` writes in the session home (or in `CLAUDE_CONFIG_DIR` for Claude Code). |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows the plan without changing the machine. |

#### Output

Text: one line per skill with the effect and the destination. With `--json`, `data` holds the per-skill report: ID, revision, destination, status, owners (agents) and changes; in the plan, the `argv` that would run.

#### Persistent effects

Replaces the skill folder with the new revision and updates the receipt.

#### Permissions

A regular session account, with the edition's mise and Node.

#### Refusals and exit codes

An ID outside the catalog, or `update` of a skill that was never installed: `NOT_FOUND` (6); also `NOT_FOUND` when the edition's mise or Node is missing. A copy changed outside SetupVibe, a relative `CLAUDE_CONFIG_DIR` or a failure handling the folder: `CONFIG` (3). No write permission on the destination: `PERMISSION` (7). Failed download through `npx skills`: `NETWORK_OR_API` (5). No disk space: `DISK_SPACE` (14). Another operation holding the lock: `LOCKED` (30). Some skills of a group failed: `PARTIAL` (10). A system outside the catalog: `UNSUPPORTED_SYSTEM` (11). A write as root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Skills not installed by SetupVibe are left out.

#### Examples

```bash
{{bin}} skill update   # updates the Codex skills in the project
```

```bash
{{bin}} skill update --scope user --dry-run   # shows what changes in the account
```

```bash
{{bin}} skill update herdrfy --agent claude-code   # one skill in Claude Code
```

```bash
{{bin}} skill update promovaweb --json   # promovaweb group with a report
```

```bash
{{bin}} skill update --agent antigravity-cli --scope user   # Antigravity skills in the account
```

### `{{bin}} skill remove`

Removes the skill or group managed by SetupVibe.

#### Syntax

```bash
{{bin}} skill remove <id> [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, W, O | A catalog skill ID, such as `herdrfy` or `specsfy-setup`, or a group: `promovaweb` or `recommended`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. Codex, OpenCode and Antigravity use `.agents/skills`; Claude Code uses `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` writes in the current folder; `user` writes in the session home (or in `CLAUDE_CONFIG_DIR` for Claude Code). |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows the plan without changing the machine. |

#### Output

Text: one line per skill with the effect and the destination. With `--json`, `data` holds the per-skill report: ID, revision, destination, status, owners (agents) and changes; in the plan, the `argv` that would run.

#### Persistent effects

Deletes the skill folder and the receipt when the agent is the last owner.

#### Permissions

Write access to the destination folder.

#### Refusals and exit codes

An ID outside the catalog, or `update` of a skill that was never installed: `NOT_FOUND` (6); also `NOT_FOUND` when the edition's mise or Node is missing. A copy changed outside SetupVibe, a relative `CLAUDE_CONFIG_DIR` or a failure handling the folder: `CONFIG` (3). No write permission on the destination: `PERMISSION` (7). Failed download through `npx skills`: `NETWORK_OR_API` (5). No disk space: `DISK_SPACE` (14). Another operation holding the lock: `LOCKED` (30). Some skills of a group failed: `PARTIAL` (10). A system outside the catalog: `UNSUPPORTED_SYSTEM` (11). A write as root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

A copy changed outside SetupVibe is preserved.

#### Examples

```bash
{{bin}} skill remove herdrfy   # removes it from Codex in the project
```

```bash
{{bin}} skill remove promovaweb --dry-run   # shows what would go
```

```bash
{{bin}} skill remove recommended --agent claude-code --scope user   # removes the group from Claude Code in the account
```

```bash
{{bin}} skill remove designfy --agent opencode --json   # one OpenCode skill with a report
```

```bash
{{bin}} skill remove better-accessibility --agent antigravity-cli   # recommended skill from Antigravity
```

### `{{bin}} skill vercel`

A hidden subcommand that forwards the arguments written after `skill --` to Vercel Skills.

#### Syntax

```bash
{{bin}} skill -- <args>...
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | text (repeatable) | – | no | R, M, W, O | Vercel Skills arguments, after `--`. |

##### Options

None.

#### Output

Text: the Vercel Skills output itself. With `--json`, `data` holds `command`, `exitCode` and `output`.

#### Persistent effects

Those of the Vercel Skills subcommand; install and remove write in the agent folders.

#### Permissions

Those of Vercel Skills and of the destination folder.

#### Refusals and exit codes

A system outside the catalog: `UNSUPPORTED_SYSTEM` (11). A Vercel Skills failure: `GENERIC_ERROR` (1).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It does not show in `--help`. Without the `skills` item, it runs `npx skills` at the pinned version, which needs network.

#### Examples

```bash
{{bin}} skill -- list   # skills installed by Vercel Skills
```

```bash
{{bin}} skill -- add promovaweb/herdrfy -g -a claude-code   # installs a skill in global Claude Code
```

```bash
{{bin}} skill -- update   # updates the installed skills
```

```bash
{{bin}} skill -- list --json   # Vercel Skills output inside the envelope
```

```bash
{{bin}} skill -- remove herdrfy -g   # removes the global skill
```

### `{{bin}} report`

Generates a Markdown report of this Mac to attach to a GitHub issue, without secrets.

#### Syntax

```bash
{{bin}} report [--output <file>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | text | stdout | no | R, M, W, WS, O, L, S | Writes the report to the file. |

#### Output

Text: the Markdown. With `--json`, `data.markdown`. With `--output`, the text confirms the file.

#### Persistent effects

Creates the `--output` file. It does not change SetupVibe state.

#### Permissions

A regular account. No TTY required.

#### Refusals and exit codes

The registry declares no code of its own besides the common ones; a failure writing the file exits as `GENERIC_ERROR` (1).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It includes system, doctor findings, items, external apps, the last run and the end of the log, with sensitive values masked.

#### Examples

```bash
{{bin}} report   # prints the report for the issue
```

```bash
{{bin}} report --output report.md   # writes the report to a file
```

```bash
{{bin}} report --json   # Markdown in data.markdown
```

```bash
{{bin}} report --output report.md && gh issue create --body-file report.md   # opens the issue with the report
```

```bash
{{bin}} report | pbcopy   # copies the report to the macOS clipboard
```

### `{{bin}} self`

Groups the commands that manage the SetupVibe installation itself.

#### Syntax

```bash
{{bin}} self uninstall [options]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand. See `self uninstall`.

#### Persistent effects

The subcommand removes SetupVibe files and settings.

#### Permissions

A regular account; sudo for the rule in `/etc/sudoers.d/` when it exists.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Run `self uninstall --dry-run` before removing.

#### Examples

```bash
{{bin}} self uninstall --dry-run   # removal plan without changing anything
```

```bash
{{bin}} self uninstall --yes   # removes SetupVibe and its data
```

```bash
{{bin}} self uninstall --yes --keep-data   # removes the binary and keeps ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --dry-run   # includes the user-space items in the plan
```

```bash
{{bin}} self --help   # lists the subcommand
```

### `{{bin}} self uninstall`

Removes SetupVibe from this Mac: shell blocks, sudo rule, binary and state. Backups and Portainer data stay.

#### Syntax

```bash
{{bin}} self uninstall [--items] [--keep-data] [--yes] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | R, M, W, O, L, S | Also removes the selected items installed in the user's space. |
| `--keep-data` | – | flag | `false` | no | R, M, W, O, L, S | Keeps `~/.setupvibe/` (state, logs and backups). |
| `--yes` | `-y` | flag | `false` | without a terminal, when applying | R, M, W, O, L, S | Confirms without asking. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |

#### Output

Text: each step and the summary. With `--json`, `data` holds `dryRun` and `steps` in the plan; `results` in a real run and, with `--keep-data`, `log`.

#### Persistent effects

Removes the shell blocks, the `/etc/sudoers.d/90-setupvibe-<user>` rule when it exists, the binaries in `~/.local/bin` and `/usr/local/bin` and, without `--keep-data`, `~/.setupvibe/`. With `--items`, removes the selected items. Command Line Tools, Homebrew and the Tailscale app stay.

#### Permissions

Asks for confirmation on a terminal; without one, requires `--yes`. sudo for the sudo rule and for the binary in `/usr/local/bin`.

#### Refusals and exit codes

No `--yes` and no terminal: `USAGE` (2). A negative answer: `INTERRUPTED` (130). A failed step: `PARTIAL` (10). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Your files and the `.local` ones stay. Without `--keep-data`, the run writes no run log, because the log folder is deleted.

#### Examples

```bash
{{bin}} self uninstall --dry-run   # plan without changing anything
```

```bash
{{bin}} self uninstall --yes --keep-data   # removes the binary and keeps the state
```

```bash
{{bin}} self uninstall --items --yes   # also removes the user items
```

```bash
{{bin}} self uninstall --dry-run --json   # plan as JSON
```

```bash
{{bin}} self uninstall -y   # removes without asking
```

### `{{bin}} ssh`

Groups outgoing access with the macOS OpenSSH client: local keys, sending the key and testing the connection.

#### Syntax

```bash
{{bin}} ssh key list
{{bin}} ssh key create --name <name> [--no-passphrase]
{{bin}} ssh copy-id <target> [--key <file.pub>] [--port <port>]
{{bin}} ssh test <target> [--key <file.pub>] [--port <port>]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand.

#### Persistent effects

The subcommands read and create keys in `~/.ssh` and write the public key on the remote server.

#### Permissions

A regular account with OpenSSH on the `PATH`.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It does not set up an SSH server on the Mac. The remote host key must be in `known_hosts`.

#### Examples

```bash
{{bin}} ssh key list   # public keys and fingerprints
```

```bash
{{bin}} ssh key create --name work   # Ed25519 pair with a passphrase
```

```bash
{{bin}} ssh copy-id dev@vps   # sends the default key and tests
```

```bash
{{bin}} ssh test dev@vps --key ~/.ssh/work.pub   # tests access with one key
```

```bash
{{bin}} ssh --help   # lists the subcommands
```

### `{{bin}} ssh key`

Groups the local keys in `~/.ssh`.

#### Syntax

```bash
{{bin}} ssh key list
{{bin}} ssh key create --name <name> [--no-passphrase]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand.

#### Persistent effects

`create` writes a new pair in `~/.ssh`; `list` only reads.

#### Permissions

A regular account with `ssh-keygen` on the `PATH`.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It only generates Ed25519 keys.

#### Examples

```bash
{{bin}} ssh key list --json   # keys as JSON
```

```bash
{{bin}} ssh key create --name work   # new key with a passphrase
```

```bash
{{bin}} ssh key create --name ci --no-passphrase   # key without passphrase for automation
```

```bash
{{bin}} ssh key list   # lists the keys
```

```bash
{{bin}} ssh key --help   # lists list and create
```

### `{{bin}} ssh key list`

Lists the public keys in `~/.ssh` with the SHA-256 fingerprint of each one.

#### Syntax

```bash
{{bin}} ssh key list
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: one line per `.pub` file with the path and the fingerprint, or `No public key found.`. With `--json`, `data.keys` with `path` and `fingerprint` or `error`.

#### Persistent effects

None.

#### Permissions

Read access to `~/.ssh`.

#### Refusals and exit codes

Missing `ssh-keygen`: `NOT_FOUND` (6). An invalid `.pub` file: `PARTIAL` (10), with the error on its line. Outside macOS: `UNSUPPORTED_SYSTEM` (11). As root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It reads only the `.pub` files at the top of `~/.ssh`, in alphabetical order.

#### Examples

```bash
{{bin}} ssh key list   # keys and fingerprints
```

```bash
{{bin}} ssh key list --json   # list in data.keys
```

```bash
{{bin}} ssh key list --json | jq -r '.data.keys[].path'   # only the paths
```

```bash
{{bin}} ssh key list --no-color   # text without colors
```

```bash
{{bin}} ssh key list | grep work   # looks for a key by name
```

### `{{bin}} ssh key create`

Creates an Ed25519 pair in `~/.ssh` with the chosen name.

#### Syntax

```bash
{{bin}} ssh key create --name <name> [--no-passphrase]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | text | – | yes | M, W | Name of the pair in `~/.ssh`: up to 64 letters, digits, hyphens or underscores. |
| `--no-passphrase` | – | flag | `false` | no | M, W | Creates the private key without a passphrase. Without this option, `ssh-keygen` asks for the passphrase on the terminal. |

#### Output

Text: the public key path and the fingerprint. With `--json`, `data.publicKey` and `data.fingerprint`.

#### Persistent effects

Creates `~/.ssh` with mode 0700 when missing and writes `~/.ssh/<name>` and `~/.ssh/<name>.pub` through an exclusive link, never overwriting an existing file.

#### Permissions

A terminal to type the passphrase, unless `--no-passphrase`.

#### Refusals and exit codes

Invalid name, an existing pair, or a passphrase requested without a terminal or with `--json`: `USAGE` (2). `ssh-keygen` not finishing the generation: `CREDENTIALS` (4). Missing `ssh-keygen`: `NOT_FOUND` (6). Outside macOS: `UNSUPPORTED_SYSTEM` (11). As root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Reserved Windows names (`con`, `nul`, `com1` and similar) are refused to keep the pair portable. It does not add the key to `ssh-agent` or the Keychain.

#### Examples

```bash
{{bin}} ssh key create --name work   # asks for the passphrase on the terminal
```

```bash
{{bin}} ssh key create --name ci --no-passphrase   # key without passphrase for automation
```

```bash
{{bin}} ssh key create --name deploy --no-passphrase --json   # path and fingerprint as JSON
```

```bash
{{bin}} ssh key create --name github_pessoal   # name with an underscore
```

```bash
{{bin}} ssh key create --name vps-1 --no-passphrase && {{bin}} ssh copy-id dev@vps --key ~/.ssh/vps-1.pub   # creates and sends the key
```

### `{{bin}} ssh copy-id`

Sends the public key to an already known Unix server and tests a new key-only session.

#### Syntax

```bash
{{bin}} ssh copy-id <target> [--key <file.pub>] [--port <port>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | R, M, W, O, L, S | Account and address of the server, such as `dev@vps`, `vps` or `dev@[2001:db8::1]`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | text | `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | no | R, M, W, O, L, S | Public key to send. Without the option, the first default key found. |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | R, M, W, O, L, S | SSH server port. |

#### Output

Text: `Key-based access verified on <target>.` or the failure guidance. With `--json`, `data` holds `target`, `port`, `publicKey`, `fingerprint`, `paired: true` and `verified`.

#### Persistent effects

On the server, appends the key to `~/.ssh/authorized_keys` once, with `umask 077` and a file lock, without the local comment. Nothing changes on the Mac.

#### Permissions

The first connection uses the server password, typed on the terminal. Without a terminal or with `--json`, it runs in `BatchMode` and only works with another key already accepted.

#### Refusals and exit codes

Invalid target or port, or `--key` without a `.pub` file: `USAGE` (2). Missing OpenSSH client: `NOT_FOUND` (6). Rejected upload, host missing from `known_hosts` or a test that does not confirm the key: `PARTIAL` (10). Outside macOS: `UNSUPPORTED_SYSTEM` (11). As root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Requires the host key in `known_hosts` (`StrictHostKeyChecking=yes`): confirm the fingerprint through a trusted channel first. The test only passes when the server accepts the chosen key, read from the verbose output. The server needs `sh`, `awk` and `flock`.

#### Examples

```bash
{{bin}} ssh copy-id dev@vps   # sends the default key and tests
```

```bash
{{bin}} ssh copy-id dev@vps --key ~/.ssh/work.pub --port 2222   # chosen key and port
```

```bash
{{bin}} ssh copy-id deploy@192.0.2.10 --json   # result as JSON
```

```bash
{{bin}} ssh copy-id vps --key ~/.ssh/ci.pub   # uses the user from ssh_config
```

```bash
{{bin}} ssh copy-id dev@vps && {{bin}} ssh test dev@vps   # sends and checks again
```

### `{{bin}} ssh test`

Tests a key-only connection without asking for a password.

#### Syntax

```bash
{{bin}} ssh test <target> [--key <file.pub>] [--port <port>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | M, W | Account and address of the server, such as `dev@vps`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | text | – | no | M, W | Public key of the tested identity. Without the option, the test uses the identities from `ssh_config` and `ssh-agent`. |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | M, W | SSH server port. |

#### Output

Text: `Key-based access verified on <target>.` or the failure guidance. With `--json`, `data` holds `target`, `port`, `publicKey`, `fingerprint`, `paired: false` and `verified`.

#### Persistent effects

None. It runs `true` on the server and exits.

#### Permissions

A regular account with OpenSSH on the `PATH`. It never asks for a password (`BatchMode=yes`).

#### Refusals and exit codes

Invalid target or port, or `--key` without a `.pub` file: `USAGE` (2). Missing OpenSSH client: `NOT_FOUND` (6). Session refused or key not confirmed: `PARTIAL` (10). Outside macOS: `UNSUPPORTED_SYSTEM` (11). As root: `ROOT` (12).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Connection timeout of 10 seconds. Forwarding and the agent are turned off for the test.

#### Examples

```bash
{{bin}} ssh test dev@vps --key ~/.ssh/work.pub   # checks one specific key
```

```bash
{{bin}} ssh test dev@vps   # uses the ssh_config identities
```

```bash
{{bin}} ssh test dev@vps --port 2222 --json   # alternate port with JSON
```

```bash
{{bin}} ssh test deploy@192.0.2.10 --key ~/.ssh/ci.pub   # automation key
```

```bash
{{bin}} ssh test dev@vps || {{bin}} ssh copy-id dev@vps   # sends the key when the test fails
```

### `{{bin}} ansible`

Takes care of Ansible projects: machines, variables, encrypted secrets, keys, playbooks, roles and collections, checks, ready templates, connection test and diagnosis.

#### Syntax

```bash
{{bin}} ansible <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`project`, `inventory`, `host`, `group`, `var`, `secret`, `playbook`, `adhoc`, `history`, `galaxy`, `module`, `lint`, `template`, `ping`, `facts`, `doctor`, `key`). The full example is in the Ansible concept page.

#### Examples

```bash
{{bin}} ansible --help   # shows the subcommands
```

```bash
{{bin}} ansible project init ~/infra --env production --dry-run   # plan of the first project
```

```bash
{{bin}} ansible inventory show   # machines of the only project
```

```bash
{{bin}} ansible ping   # tests the connection with all of them
```

```bash
{{bin}} ansible doctor --json   # diagnosis in JSON
```

### `{{bin}} ansible project`

Registers, creates, lists, shows and removes Ansible projects.

#### Syntax

```bash
{{bin}} ansible project <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`add`, `init`, `list`, `show`, `remove`).

#### Examples

```bash
{{bin}} ansible project --help   # shows the subcommands
```

```bash
{{bin}} ansible project list   # registered projects
```

```bash
{{bin}} ansible project add ~/infra --dry-run   # plan to register a folder
```

```bash
{{bin}} ansible project init ~/infra --dry-run   # plan of a new project
```

```bash
{{bin}} ansible project show infra --json   # one project in JSON
```

### `{{bin}} ansible project add`

Registers the folder of a project that already exists. No file of it changes.

#### Syntax

```bash
{{bin}} ansible project add <folder> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | folder | – | yes | R, M, WS, O, L, S | Folder of the project. It has to have an `ansible.cfg`, an inventory, a playbook or a role. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name of the project: up to 32 lower-case letters, digits and hyphens. Without it, the name of the folder applies. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Accepted to match the other commands. Registering asks for no confirmation. |

#### Output

The registered name and folder, with the diagnosis command. `data.project` has `name`, `path`, `config`, `environments`, `playbooks`, `roles`, `collections` and `warnings`. With `--dry-run`, `dryRun`, `project`, `moved` and `steps`.

#### Persistent effects

Writes the name and the path in `~/.setupvibe/service.db`. With the name of a project whose folder is gone, it points that project to the new folder and keeps the keys.

#### Permissions

Read access to the folder of the project.

#### Refusals and exit codes

A folder that does not look like a project or is already registered, or a name in use: `USAGE` (2). A folder that does not exist: `NOT_FOUND` (6). Unreadable state database of SetupVibe: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Each edition has its own list of projects.

#### Examples

```bash
{{bin}} ansible project add ~/infra --dry-run   # plan, without registering
```

```bash
{{bin}} ansible project add ~/infra   # uses the name of the folder
```

```bash
{{bin}} ansible project add ~/infra --name production-servers   # chooses the name
```

```bash
{{bin}} ansible project add ~/new-place/infra --name infra   # points to the new folder when the old one is gone
```

```bash
{{bin}} ansible project add ~/infra --json   # result in JSON
```

### `{{bin}} ansible project init`

Creates a new project, with one inventory per environment, and registers it.

#### Syntax

```bash
{{bin}} ansible project init <folder> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | folder | – | yes | R, M, WS, O, L, S | Folder to create, or an existing one without these files. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--env` `<name>` | `-e` | text | `production` | no | R, M, WS, O, L, S | Environment to create. Repeat it to create more than one. The first becomes the default inventory of `ansible.cfg`. |
| `--name` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name of the project: up to 32 lower-case letters, digits and hyphens. Without it, the name of the folder applies. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan lists the files. With `--json`, `dryRun`, `name`, `path`, `environments` and `files`, with the content of each one. After creating, `project`, `created` and `log`.

#### Persistent effects

Creates `ansible.cfg`, `.gitignore`, `playbooks/` and, for each environment, `inventory/<environment>/hosts.yml` and `group_vars/all/vars.yml`. Registers the project in `~/.setupvibe/service.db`. It never replaces an existing file.

#### Permissions

Write access to the chosen folder.

#### Refusals and exit codes

A folder that already has one of these files, an invalid name or one in use, or outside a terminal without `--yes`: `USAGE` (2). Failure to write: `CONFIG` (3), and nothing is left half done. A project gone while it was registered: `NOT_FOUND` (6). Confirmation refused: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not create the key of the environment, run `git init` or create machines. The next step is `ansible host add`.

#### Examples

```bash
{{bin}} ansible project init ~/infra --dry-run   # lists the files that would be created
```

```bash
{{bin}} ansible project init ~/infra   # creates it with the production environment, after you confirm
```

```bash
{{bin}} ansible project init ~/infra --env production --env staging --yes   # two environments, without asking
```

```bash
{{bin}} ansible project init ~/infra --name servers --yes   # a name other than the folder
```

```bash
{{bin}} ansible project init ~/infra --dry-run --json   # content of each file in JSON
```

### `{{bin}} ansible project list`

Lists the registered projects, with the folder and the environments.

#### Syntax

```bash
{{bin}} ansible project list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Table with `NAME`, `ENVIRONMENTS`, `FOLDER` and `NOTE`, which tells when the folder is gone. `data.projects` has `name`, `path`, `exists`, `environments`, `createdAt`, `readAt` and `keyExports`, the date of the last copy of the key of each environment.

#### Persistent effects

None. It only reads.

#### Permissions

Read access to `~/.setupvibe/service.db` by the current account.

#### Refusals and exit codes

Unreadable state database of SetupVibe: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Shows only the projects registered in this edition. It does not look for folders on the disk.

#### Examples

```bash
{{bin}} ansible project list   # table of the projects
```

```bash
{{bin}} ansible project list --json   # JSON envelope
```

```bash
{{bin}} ansible project list --json | jq -r '.data.projects[].name'   # only the names
```

```bash
{{bin}} ansible project list --json | jq '.data.projects[] | select(.exists == false)'   # projects whose folder is gone
```

```bash
{{bin}} ansible project list --no-color   # without colors
```

### `{{bin}} ansible project show`

Shows what a project has: configuration, environments, playbooks, roles and requested collections.

#### Syntax

```bash
{{bin}} ansible project show <name> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the project, as in `ansible project list`. |

##### Options

None.

#### Output

One line per subject and the warnings. `data.project` has `name`, `path`, `exists`, `config`, `environments` (`name` and `sources`), `playbooks`, `roles`, `collections` and `warnings`.

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project.

#### Refusals and exit codes

A project that does not exist: `NOT_FOUND` (6), with the registered names. Unreadable state database of SetupVibe: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Reads the files, without calling Ansible. The collections are the ones the project asks for, not the installed ones.

#### Examples

```bash
{{bin}} ansible project show infra   # summary of the project
```

```bash
{{bin}} ansible project show infra --json   # JSON envelope
```

```bash
{{bin}} ansible project show infra --json | jq -r '.data.project.environments[].name'   # only the environments
```

```bash
{{bin}} ansible project show infra --json | jq '.data.project.playbooks'   # only the playbooks
```

```bash
{{bin}} ansible project show infra --json | jq '.data.project.warnings'   # only the warnings
```

### `{{bin}} ansible project remove`

Takes a project out of the list. The folder and the keys stay.

#### Syntax

```bash
{{bin}} ansible project remove <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the project, as in `ansible project list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

Tells what was kept and how many stored executions will be removed. `data` has `name`, `keysKept` and, in the plan, `dryRun`, `runsToRemove` and `steps`; after taking it out, `removed`, `runsRemoved` and `log`.

#### Persistent effects

Deletes the entry and the stored execution history of the project in `~/.setupvibe/service.db`. It deletes no file and no key: registering the folder again with the same name uses the same keys.

#### Permissions

Access to the SetupVibe vault by the current account.

#### Refusals and exit codes

A project that does not exist: `NOT_FOUND` (6). Unreadable SetupVibe vault: `CREDENTIALS` (4). Outside a terminal without `--yes`: `USAGE` (2). Confirmation refused: `INTERRUPTED` (130). Unreadable state database of SetupVibe: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

To delete a key as well, run `ansible key remove` first.

#### Examples

```bash
{{bin}} ansible project remove infra --dry-run   # shows what is kept
```

```bash
{{bin}} ansible project remove infra   # asks first
```

```bash
{{bin}} ansible project remove infra --yes   # without asking
```

```bash
{{bin}} ansible project remove infra --dry-run --json   # plan in JSON
```

```bash
{{bin}} ansible project remove infra --yes --json   # result in JSON
```

### `{{bin}} ansible inventory`

Reads the inventory of an environment.

#### Syntax

```bash
{{bin}} ansible inventory <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`show`).

#### Examples

```bash
{{bin}} ansible inventory --help   # shows the subcommand
```

```bash
{{bin}} ansible inventory show   # only project and only environment
```

```bash
{{bin}} ansible inventory show infra   # one project
```

```bash
{{bin}} ansible inventory show infra --env staging   # another environment
```

```bash
{{bin}} ansible inventory show --json   # JSON envelope
```

### `{{bin}} ansible inventory show`

Shows the machines, the tree of groups and the names of the secrets of an environment.

#### Syntax

```bash
{{bin}} ansible inventory show [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

Table with `MACHINE`, `ADDRESS`, `USER`, `PORT`, `GROUPS` and `NOTE`, the groups and the secrets with the file of each one. `data` has `project`, `environment`, `key` (`ok`, `missing`, `wrong`, `not-needed` or `external`), `complete`, `groups`, `hosts`, `secrets`, `sources` and `warnings`. No value of a secret is shown.

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). An inventory that Ansible does not read: `CONFIG` (3). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without the key of the environment, or with the wrong one, it shows only what is in open text and tells you. A machine marked `read only` comes from a file that SetupVibe does not edit.

#### Examples

```bash
{{bin}} ansible inventory show   # only project and only environment
```

```bash
{{bin}} ansible inventory show infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible inventory show --project infra --env staging   # the same, only with options
```

```bash
{{bin}} ansible inventory show infra --json   # JSON envelope
```

```bash
{{bin}} ansible inventory show infra --json | jq -r '.data.hosts[].name'   # only the names of the machines
```

### `{{bin}} ansible host`

Shows, adds, changes and removes machines of an environment.

#### Syntax

```bash
{{bin}} ansible host <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`show`, `add`, `set`, `remove`).

#### Examples

```bash
{{bin}} ansible host --help   # shows the subcommands
```

```bash
{{bin}} ansible host show web-01   # data and variables of a machine
```

```bash
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run   # plan of a new machine
```

```bash
{{bin}} ansible host set web-02 --port 2222 --dry-run   # plan of a change
```

```bash
{{bin}} ansible host remove web-02 --dry-run --json   # plan of the removal in JSON
```

### `{{bin}} ansible host show`

Shows the address, the groups and the variables in use of a machine, each one with the file it comes from.

#### Syntax

```bash
{{bin}} ansible host show <machine> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

The data and the table with `VARIABLE`, `VALUE` and `FROM`. A secret shows its name and `(secret)`. `data` has `project`, `environment`, `key` and `host`, with `variables` (`name`, `value`, `secret`, `file` and `line`).

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

A machine that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Reads the files of the project, without connecting to the machine. For data of its system, use `ansible facts`.

#### Examples

```bash
{{bin}} ansible host show web-01   # only project and only environment
```

```bash
{{bin}} ansible host show web-01 --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible host show web-01 --json   # JSON envelope
```

```bash
{{bin}} ansible host show web-01 --json | jq '.data.host.groups'   # only the groups
```

```bash
{{bin}} ansible host show web-01 --json | jq '.data.host.variables[] | {name, file, line}'   # where each variable comes from
```

### `{{bin}} ansible host add`

Adds a machine to the inventory file.

#### Syntax

```bash
{{bin}} ansible host add <machine> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP or host name | – | no | R, M, WS, O, L, S | Address of the machine. Without it, Ansible uses its name. |
| `--user` `<user>` | – | text | – | no | R, M, WS, O, L, S | Account that enters the machine by SSH. |
| `--port` `<port>` | – | integer from 1 to 65535 | – | no | R, M, WS, O, L, S | SSH port. Without it, the SSH configuration applies, usually 22. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Existing group that receives the machine. Repeat it to use more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A machine that already exists, an invalid address, account or port, or an inventory that is read only: `USAGE` (2). A group that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not create the server or test the access: run `ansible ping` afterwards. The group has to exist first; create it with `ansible group add`.

#### Examples

```bash
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --yes   # writes without asking
```

```bash
{{bin}} ansible host add db-01 --address 10.0.0.21 --port 2222   # outside groups, with another port
```

```bash
{{bin}} ansible host add app-01 --address 10.0.0.31 --group web --group app --env production --yes   # in two groups
```

```bash
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run --json   # plan in JSON, with the digest
```

### `{{bin}} ansible host set`

Changes the address, the account, the port or the groups of a machine.

#### Syntax

```bash
{{bin}} ansible host set <machine> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP or host name | – | no | R, M, WS, O, L, S | Address of the machine. Without it, Ansible uses its name. |
| `--user` `<user>` | – | text | – | no | R, M, WS, O, L, S | Account that enters the machine by SSH. |
| `--port` `<port>` | – | integer from 1 to 65535 | – | no | R, M, WS, O, L, S | SSH port. Without it, the SSH configuration applies, usually 22. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that also gets the machine. Repeat it to use more than one. |
| `--remove-group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that the machine leaves. Repeat it to use more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

Nothing to change, an invalid value, a machine left in no group or written as a range, such as `web-[01:10]`: `USAGE` (2). A machine or a group that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Changes only the inventory. The server is not altered.

#### Examples

```bash
{{bin}} ansible host set web-01 --address 10.0.0.15 --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible host set web-01 --address 10.0.0.15 --yes   # writes without asking
```

```bash
{{bin}} ansible host set web-01 --user deploy --port 2222   # account and port
```

```bash
{{bin}} ansible host set web-01 --group app --remove-group web --yes   # changes the group
```

```bash
{{bin}} ansible host set web-01 --port 22 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible host remove`

Takes a machine out of every group of the inventory.

#### Syntax

```bash
{{bin}} ansible host remove <machine> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`. Its files in `host_vars` stay, and the plan names them.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A machine written as a range or in a file that is read only: `USAGE` (2). A machine that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The server stays on and as it is. Delete the files of `host_vars` by hand if nothing else uses them.

#### Examples

```bash
{{bin}} ansible host remove web-02 --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible host remove web-02   # asks first
```

```bash
{{bin}} ansible host remove web-02 --yes   # without asking
```

```bash
{{bin}} ansible host remove web-02 --project infra --env staging --yes   # in another environment
```

```bash
{{bin}} ansible host remove web-02 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group`

Creates and removes groups of an environment.

#### Syntax

```bash
{{bin}} ansible group <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`add`, `remove`).

#### Examples

```bash
{{bin}} ansible group --help   # shows the subcommands
```

```bash
{{bin}} ansible group add web --dry-run   # plan of a new group
```

```bash
{{bin}} ansible group add web --yes   # creates it without asking
```

```bash
{{bin}} ansible group remove web --dry-run   # plan of the removal
```

```bash
{{bin}} ansible group add web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group add`

Creates an empty group in the inventory file.

#### Syntax

```bash
{{bin}} ansible group add <group> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, M, WS, O, L, S | Name of the group: letters, digits and underscores, starting with a letter. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--parent` `<group>` | – | text | – | no | R, M, WS, O, L, S | Existing group that will hold the new one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

An invalid name, a group that already exists or an inventory that is read only: `USAGE` (2). A `--parent` that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The name takes no hyphen, by a rule of Ansible itself. To put machines in the group, use `ansible host add` or `ansible host set`.

#### Examples

```bash
{{bin}} ansible group add web --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible group add web --yes   # writes without asking
```

```bash
{{bin}} ansible group add web_cache --parent web --yes   # inside another group
```

```bash
{{bin}} ansible group add db --project infra --env staging   # in another environment
```

```bash
{{bin}} ansible group add web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group remove`

Removes a group that has no machines and no other groups.

#### Syntax

```bash
{{bin}} ansible group remove <group> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, M, WS, O, L, S | Name of the group: letters, digits and underscores, starting with a letter. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`. Its files in `group_vars` stay.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A group with machines or other groups, or the groups `all` and `ungrouped`: `USAGE` (2). A group that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not take the machines out of the group for you: take them out one by one with `ansible host set --remove-group`.

#### Examples

```bash
{{bin}} ansible group remove web --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible group remove web   # asks first
```

```bash
{{bin}} ansible group remove web --yes   # without asking
```

```bash
{{bin}} ansible group remove web --project infra --env staging --yes   # in another environment
```

```bash
{{bin}} ansible group remove web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var`

Sets and removes open variables of an environment, a group or a machine.

#### Syntax

```bash
{{bin}} ansible var <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`set`, `remove`). The value stays in open text in the project. For a password, use `ansible secret`.

#### Examples

```bash
{{bin}} ansible var --help   # shows the subcommands
```

```bash
{{bin}} ansible var set http_port 8080 --group web --dry-run   # plan for a group
```

```bash
{{bin}} ansible var set http_port 8080 --group web --yes   # writes without asking
```

```bash
{{bin}} ansible var remove http_port --group web --dry-run   # plan of the removal
```

```bash
{{bin}} ansible var set timezone UTC --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var set`

Sets an open variable, in the file where it already is or in `group_vars` and `host_vars`.

#### Syntax

```bash
{{bin}} ansible var set <name> [value] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable: letters, digits and underscores. |
| `value` | – | text | – | no | R, M, WS, O, L, S | Value. If it starts with a hyphen, it goes after `--`, with the options before it. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--value` `<value>` | – | text | – | no | R, M, WS, O, L, S | The value, in the place of the argument. Write `--value=<value>` when it starts with a hyphen. |
| `--value-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the value from the standard input. A single line loses its final break. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the variable. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the variable. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A name that looks like a secret, such as `db_password`, a value that repeats a secret of the project, or a value that is missing or given twice: `USAGE` (2). A group or a machine that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Numbers, `true` and `false` are written with their type, and anything else as text. Lists and maps are written by hand in the file.

#### Examples

```bash
{{bin}} ansible var set http_port 8080 --group web --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible var set http_port 8080 --group web --yes   # for a group
```

```bash
{{bin}} ansible var set timezone UTC --yes   # for every machine
```

```bash
{{bin}} ansible var set --host web-01 --yes ansible_ssh_common_args -- "-o ProxyJump=jump.example.com"   # value that starts with a hyphen
```

```bash
{{bin}} ansible var set motd --value-stdin --yes < motd.txt   # value from a file
```

```bash
{{bin}} ansible var set http_port 8080 --host web-01 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var remove`

Removes an open variable from an environment, a group or a machine.

#### Syntax

```bash
{{bin}} ansible var remove <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the variable. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the variable. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`.

#### Persistent effects

Changes only the files shown in the plan and keeps the comments and the order. After writing, Ansible reads the result; if it does not accept it, the previous files come back. Writes a log in `~/.setupvibe/logs/`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

An encrypted variable, which leaves by `ansible secret remove`: `USAGE` (2). A variable that does not exist in this scope: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Removes it only from the requested scope. It does not look for the playbooks that use the variable.

#### Examples

```bash
{{bin}} ansible var remove http_port --group web --dry-run   # shows the difference in the file
```

```bash
{{bin}} ansible var remove http_port --group web --yes   # from a group
```

```bash
{{bin}} ansible var remove http_port --host web-01 --yes   # from a machine
```

```bash
{{bin}} ansible var remove timezone   # from the whole environment, asking first
```

```bash
{{bin}} ansible var remove http_port --group web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret`

Creates, changes, lists, removes, finds and encrypts the secrets of an environment.

#### Syntax

```bash
{{bin}} ansible secret <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `show`, `set`, `generate`, `remove`, `scan`, `protect`). Writing a secret needs the key of the environment: create it with `ansible key generate`.

#### Examples

```bash
{{bin}} ansible secret --help   # shows the subcommands
```

```bash
{{bin}} ansible secret list   # names of the secrets
```

```bash
{{bin}} ansible secret generate db_password --dry-run   # plan of a random secret
```

```bash
{{bin}} ansible secret set --as become --host web-01   # sudo password, in a hidden field
```

```bash
{{bin}} ansible secret scan --json   # open passwords, in JSON
```

### `{{bin}} ansible secret list`

Lists the secrets of an environment, without the values.

#### Syntax

```bash
{{bin}} ansible secret list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

Table with `SECRET`, `SCOPE`, `FILE`, `USED IN` and `MISSING IN`, the environments that do not have the secret. `data` has `project`, `environment`, `key` and `secrets` (`name`, `variable`, `scope`, `file`, `kind`, `opened`, `usedIn`, `missingIn` and `unknownIn`).

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). `--group` with `--host`: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without the key of the environment, it brings only the names that the open files cite.

#### Examples

```bash
{{bin}} ansible secret list   # only project and only environment
```

```bash
{{bin}} ansible secret list --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible secret list --group web   # only of a group
```

```bash
{{bin}} ansible secret list --json   # JSON envelope
```

```bash
{{bin}} ansible secret list --json | jq '.data.secrets[] | select(.missingIn != [])'   # the ones missing in another environment
```

### `{{bin}} ansible secret show`

Shows the open value of a secret, only in a terminal and with `--reveal`.

#### Syntax

```bash
{{bin}} ansible secret show [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | yes | R, M, WS, O, L, S | Confirms that the value may appear on the screen. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

Only the value, on the screen. Nothing goes to the log.

#### Persistent effects

None. It only reads.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

Without `--reveal`, with `--json` or with the output going to a file or another program: `USAGE` (2). A secret that does not exist in this scope: `NOT_FOUND` (6), with the scopes that have it. An environment without the right key: `CREDENTIALS` (4). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not exist in the web or in MCP: the value appears only in the terminal of this machine.

#### Examples

```bash
{{bin}} ansible secret show db_password --reveal   # secret of the whole environment
```

```bash
{{bin}} ansible secret show db_password --project infra --env production --reveal   # chosen project and environment
```

```bash
{{bin}} ansible secret show api_token --group web --reveal   # secret of a group
```

```bash
{{bin}} ansible secret show --as become --host web-01 --reveal   # sudo password of a machine
```

```bash
{{bin}} ansible secret show db_password --reveal --json   # exits with 2: the value does not go to JSON
```

### `{{bin}} ansible secret set`

Creates a secret or changes its value, encrypted with the key of the environment.

#### Syntax

```bash
{{bin}} ansible secret set [name] [value] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |
| `value` | – | text | – | no | R, M, WS, O, L, S | Always refused, because other programs would see the password. It exists to explain the right way. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--value-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the value from the standard input. A single line loses its final break, and a text with several keeps them all. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The value never appears: `(secret)` takes its place. The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`. `data.name` has the name of the secret, and each file tells if it is encrypted, in `encrypted`.

#### Persistent effects

Writes `vault_<name>` in the `vault.yml` of the scope, encrypted, and cites the variable in the `vars.yml` beside it. If the secret is already in another place of the project, it changes there. The other secrets keep their values. Writes a log without the value.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A value written as an argument, empty or typed differently the second time: `USAGE` (2). A group or a machine that does not exist: `NOT_FOUND` (6). An environment without a key, with the wrong key or with a half-done key change: `CREDENTIALS` (4), with the command that solves it. A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Changes the value kept in the project. The password on the server or in the service stays the same until you change it there.

#### Examples

```bash
{{bin}} ansible secret set db_password   # asks for the value twice, in a hidden field
```

```bash
{{bin}} ansible secret set --as become --host web-01   # sudo password of a machine
```

```bash
{{bin}} ansible secret set db_password --dry-run   # plan, without asking for the value
```

```bash
{{bin}} ansible secret set tls_key --group web --value-stdin --yes < key.pem   # value from a file
```

```bash
{{bin}} ansible secret set db_password --env staging --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret generate`

Creates a secret with a random value, saved without being shown.

#### Syntax

```bash
{{bin}} ansible secret generate [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--length` `<number>` | – | integer from 12 to 512 | `32` | no | R, M, WS, O, L, S | How many letters and digits. |
| `--replace` | – | flag | `false` | no | R, M, WS, O, L, S | Changes the value of a secret that already exists. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`. `data` also has `name` and `length`, and never the value.

#### Persistent effects

Writes like `ansible secret set`: the encrypted value in the `vault.yml` of the scope and the reference in `vars.yml`.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A secret that already exists, without `--replace`, or a length out of the limit: `USAGE` (2). A group or a machine that does not exist: `NOT_FOUND` (6). An environment without a key, with the wrong key or with a half-done key change: `CREDENTIALS` (4), with the command that solves it. A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not change the password in the service that uses it. To see the value, use `ansible secret show --reveal`.

#### Examples

```bash
{{bin}} ansible secret generate db_password --dry-run   # shows the files that change
```

```bash
{{bin}} ansible secret generate db_password --yes   # 32 characters
```

```bash
{{bin}} ansible secret generate db_password --length 64 --env production --yes   # another length
```

```bash
{{bin}} ansible secret generate db_password --replace --yes   # changes the current value
```

```bash
{{bin}} ansible secret generate api_token --group web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret remove`

Removes a secret and the variable that cites it.

#### Syntax

```bash
{{bin}} ansible secret remove [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--allow-in-use` | – | flag | `false` | no | R, M, WS, O, L, S | Removes it even with places that still use it. They stop working. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`. `data` also has `name` and `usedIn`, the places that use it.

#### Persistent effects

Takes the value out of the encrypted file and the reference out of `vars.yml`. The other secrets keep their values.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

A secret in use, without `--allow-in-use`: `USAGE` (2), with the places. A secret that does not exist in this scope: `NOT_FOUND` (6). An environment without a key, with the wrong key or with a half-done key change: `CREDENTIALS` (4), with the command that solves it. A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A removed value only comes back from the Git history, with the key of that time.

#### Examples

```bash
{{bin}} ansible secret remove db_password --dry-run   # shows the files and the uses
```

```bash
{{bin}} ansible secret remove db_password --yes   # refuses if it is in use
```

```bash
{{bin}} ansible secret remove db_password --group web --yes   # from a group
```

```bash
{{bin}} ansible secret remove db_password --allow-in-use --yes   # even in use
```

```bash
{{bin}} ansible secret remove db_password --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret scan`

Looks for passwords, tokens and private keys in open text in the files of a project.

#### Syntax

```bash
{{bin}} ansible secret scan [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

Table with `PLACE`, `NAME`, `REASON` and `IN GIT`, which tells if the value is already in the Git history. `data` has `project`, `findings` (`file`, `line`, `name`, `reason`, `value`, always `(secret)`, `environment` and `inGit`) and `warnings`. The value is not shown.

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without the name: `USAGE` (2). A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Finding an open value is not an error: the command exits with 0, and a script reads `findings`. The search uses names and known formats, so it can miss a value with an ordinary name.

#### Examples

```bash
{{bin}} ansible secret scan   # only project
```

```bash
{{bin}} ansible secret scan infra   # one project
```

```bash
{{bin}} ansible secret scan --project infra   # the same, with an option
```

```bash
{{bin}} ansible secret scan infra --json   # JSON envelope
```

```bash
{{bin}} ansible secret scan infra --json | jq '.data.findings | length'   # how many open values
```

### `{{bin}} ansible secret protect`

Moves an open value to the encrypted file of the environment and leaves the reference in its place.

#### Syntax

```bash
{{bin}} ansible secret protect <name> --file <path> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable in the file, as `ansible secret scan` shows it. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | – | path | – | yes | R, M, WS, O, L, S | File with the open value, from the folder of the project or of the environment. |
| `--line` `<number>` | – | line number | – | no | R, M, WS, O, L, S | Line of the name, when it appears more than once in the file. |
| `--to` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name for the secret. Without it, the one of the variable applies. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that receives the secret, when the file belongs to no group or machine, such as the one of a role. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that receives the secret, in the same case. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, the notes and, at the end, `Digest`, the code to use in `--expect`. `data` has `project`, `environment`, `description`, `digest`, `files` (`path`, `action` and `diff`) and `notes`. The plan has `dryRun: true`; after writing come `changed`, `warning` and `log`. `data` also has `name`, `file`, `line` and `inGit`.

#### Persistent effects

Takes the value out of the open file, puts the reference in its place and writes the encrypted value in the `vault.yml` of the scope.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

Without `--file`, a repeated name without `--line`, a value already encrypted, a secret with the same name or a file that is not of variables: `USAGE` (2). A file or a value that does not exist: `NOT_FOUND` (6). An environment without a key, with the wrong key or with a half-done key change: `CREDENTIALS` (4), with the command that solves it. A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that changed since the plan, or a result that Ansible does not accept: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A value that already went to Git stays in its history. Change the password in the service and save the new one with `ansible secret set`.

#### Examples

```bash
{{bin}} ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run   # shows both files
```

```bash
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --env production --yes   # path from the environment
```

```bash
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --line 4 --to smtp_password --yes   # chooses the line and the name
```

```bash
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --to smtp_password --group web --dry-run   # value of a role, for a group
```

```bash
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --dry-run --json   # plan in JSON
```

### `{{bin}} ansible playbook`

Lists, inspects, checks syntax, simulates, runs, retries and cancels Ansible playbooks of the project.

#### Syntax

```bash
{{bin}} ansible playbook <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

None. The help only reads the command tree, without connecting to machines or changing anything.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `show`, `syntax`, `simulate`, `run`, `retry` or `cancel`). It does not edit playbook text or schedule runs.

#### Examples

```bash
{{bin}} ansible playbook --help   # shows the playbook subcommands
```

```bash
{{bin}} ansible playbook list --project infra   # lists the playbooks of the project
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # checks syntax without connecting
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # shows the simulation plan
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --yes   # runs with diffs
```

### `{{bin}} ansible playbook list`

Lists the playbooks of a project with the plays and target of each one, reading only the YAML files.

#### Syntax

```bash
{{bin}} ansible playbook list [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

Table with `FILE`, `PLAYS`, `TARGET` and `ERROR`. Invalid YAML files appear in the list with the error in the `ERROR` column. `data` has `project` and `playbooks` (`file`, `plays` with `name`, `hosts` or `importPlaybook`, and `error`).

#### Persistent effects

Does not connect to machines and changes nothing on them or in the project folder. Records the date of the last read of the project in SetupVibe.

#### Permissions

Read access to the project folder by the current account. Does not need Ansible installed.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without the name: `USAGE` (2), with the names. Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Looks for `.yml` and `.yaml` files in the project root and up to 3 levels under `playbooks/`. Task files inside `roles/`, `tasks/`, `group_vars/` and `host_vars/` are skipped.

#### Examples

```bash
{{bin}} ansible playbook list   # only registered project
```

```bash
{{bin}} ansible playbook list infra   # project by argument
```

```bash
{{bin}} ansible playbook list --project infra   # project by option
```

```bash
{{bin}} ansible playbook list --json   # list in JSON
```

```bash
{{bin}} ansible playbook list infra --json | jq '.data.playbooks[].file'   # only the paths
```

### `{{bin}} ansible playbook show`

Shows the reached machines, tasks in order and tags of a playbook, using `--list-hosts`, `--list-tasks` and `--list-tags`.

#### Syntax

```bash
{{bin}} ansible playbook show <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project folder, such as `playbooks/site.yml`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

Summary with the file, project, environment, reached machines, tags and the `PLAY`, `TASK` and `TAGS` table. `data` has `project`, `environment`, `file`, `hosts`, `tasks` (`play`, `name`, `tags`), `tags` and `warnings`.

#### Persistent effects

Does not connect to machines and changes nothing on them or in the project folder. Records the date of the last read of the project in SetupVibe.

#### Permissions

Read access to the project folder, the SetupVibe vault and installed `ansible-playbook`.

#### Refusals and exit codes

A path starting with a hyphen or pointing outside the real project folder (including through a symlink): `USAGE` (2). Missing playbook, project, environment or `ansible-playbook`: `NOT_FOUND` (6). More than one project without `--project` or more than one environment without `--env`: `USAGE` (2). Ansible syntax or inventory error: `CONFIG` (3). Unreadable SetupVibe vault: `CREDENTIALS` (4). No permission on a project file: `PERMISSION` (7).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Evaluates the chosen environment inventory without opening SSH. Dynamically included tasks that resolve only at runtime may not appear in `--list-tasks`.

#### Examples

```bash
{{bin}} ansible playbook show playbooks/site.yml   # only project and environment
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --project infra --environment production   # chosen project and environment
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --env staging   # another environment
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json   # full detail in JSON
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json | jq '.data.hosts'   # list of reached machines
```

### `{{bin}} ansible playbook syntax`

Checks the syntax of a playbook with `ansible-playbook --syntax-check`, without connecting to any machine.

#### Syntax

```bash
{{bin}} ansible playbook syntax <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project folder. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

Confirms `syntax is valid.` when the file is valid; when there is an error, shows the file, line, column (if available) and cause. `data` has `project`, `file`, `valid`, `line`, `column` and `cause`.

#### Persistent effects

None. Does not connect to machines and changes nothing on them or in the project folder.

#### Permissions

Read access to the project folder, the SetupVibe vault and installed `ansible-playbook`.

#### Refusals and exit codes

Playbook syntax error: `CONFIG` (3), with file, line and cause. Path outside the project folder or starting with a hyphen: `USAGE` (2). Missing playbook, project, environment or `ansible-playbook`: `NOT_FOUND` (6). Unreadable vault: `CREDENTIALS` (4). No read permission: `PERMISSION` (7).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Validates only YAML syntax and playbook structure via `ansible-playbook --syntax-check`. It does not test whether task commands succeed on servers or check the rules of `ansible-lint`: for that, use `ansible lint run`.

#### Examples

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # only project and environment
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra   # chosen project
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra --env production   # project and environment
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json   # result in JSON
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json | jq '.data.valid'   # only true or false
```

### `{{bin}} ansible playbook simulate`

Runs a playbook in check mode with diffs (`--check --diff`), showing per machine what would change without applying changes.

#### Syntax

```bash
{{bin}} ansible playbook simulate <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project folder. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Targets only these machines or groups, such as `web` or `web:!web-02`. |
| `--tag` `<tag>` | `-t` | text | – | no | R, M, WS, O, L, S | Runs only tasks with this tag. Repeat for more than one. |
| `--skip-tag` `<tag>` | – | text | – | no | R, M, WS, O, L, S | Skips tasks with this tag. Repeat for more than one. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Extra variable sent as JSON. Repeat for more than one. Refuses secrets. |
| `--start-at` `<task>` | – | text | – | no | R, M, WS, O, L, S | Starts the simulation at the task with this exact name. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Maximum time in seconds before stopping the execution. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan (machines, tasks, tags, variables and warnings) without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking when a task disables `check_mode`. |

#### Output

With `--dry-run`, shows the plan without connecting; `data` has `dryRun` and `plan`. During simulation, streams each play, task and per-machine result live (`ok`, `changed`, `failed`, `unreachable` or `skipped`) and the final summary with `Run <id>`. `data` has `id`, `kind` (`simulate`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` and `log`. Any secret value is masked as `(secret)`.

#### Persistent effects

With `--dry-run`, does not connect to machines or write history. Without `--dry-run`, connects to machines by SSH in `--check --diff` mode and does not apply changes on them, except for tasks that explicitly disable `check_mode` (in which case the plan warns and requires confirmation). Does not change any project file. Records the execution in history (`~/.setupvibe/service.db`) and writes the built-in callback in `~/.setupvibe/ansible/callbacks/`.

#### Permissions

SSH access to the machines of the environment, installed `ansible-playbook` and read access to the SetupVibe vault.

#### Refusals and exit codes

Invalid options, interactive playbook (`vars_prompt` or `pause` without duration), secret in `--var`, file changed after the plan, or required confirmation (task with `check_mode` disabled) without `--yes` outside a terminal: `USAGE` (2). Task failure, unreachable machine or timeout (`--timeout`): `NETWORK_OR_API` (5), with the results of the other machines. Missing playbook, project, environment, Ansible or no machine matched by `--limit`: `NOT_FOUND` (6). Syntax or project configuration error: `CONFIG` (3). Unreadable vault or missing key: `CREDENTIALS` (4). No permission on a file: `PERMISSION` (7). Cancelled by `Ctrl+C`, `ansible playbook cancel` or refused confirmation: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Simulation depends on each Ansible module supporting `check_mode`: tasks with `check_mode: false` really run on the machines, so they require confirmation. Works with `ansible-core` alone, without needing the `ansible.posix` collection.

#### Examples

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # views the plan without connecting
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --project infra --env production   # simulates with diffs
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --limit web-01 --tag nginx   # limits machine and tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --var app_version=2.1.0 --skip-tag slow   # passes extra variable and skips tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --yes --json   # simulates with JSON output
```

### `{{bin}} ansible playbook run`

Runs a playbook on the machines of the environment with live per-machine progress and history.

#### Syntax

```bash
{{bin}} ansible playbook run <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project folder. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--diff` | – | flag | `false` | no | R, M, WS, O, L, S | Shows file differences during execution. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Targets only these machines or groups, such as `web` or `web:!web-02`. |
| `--tag` `<tag>` | `-t` | text | – | no | R, M, WS, O, L, S | Runs only tasks with this tag. Repeat for more than one. |
| `--skip-tag` `<tag>` | – | text | – | no | R, M, WS, O, L, S | Skips tasks with this tag. Repeat for more than one. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Extra variable sent as JSON. Repeat for more than one. Refuses secrets. |
| `--start-at` `<task>` | – | text | – | no | R, M, WS, O, L, S | Starts execution at the task with this exact name. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Maximum time in seconds before stopping the execution. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the full plan without connecting or applying anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

With `--dry-run`, shows the plan; `data` has `dryRun` and `plan`. When running, streams one event per machine and task live and prints the per-machine summary at the end (failed ones first, with task and cause) followed by `Run <id>`. `data` has `id`, `kind` (`run`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` and `log`. Secret values and keys are always masked.

#### Persistent effects

With `--dry-run`, does not connect to machines or change anything. Once confirmed, connects by SSH and applies the changes described in the playbook on the reached machines. Does not modify any file in the project folder. Records the execution and masked events in `~/.setupvibe/service.db` and keeps the callback in `~/.setupvibe/ansible/callbacks/`.

#### Permissions

SSH access (and privileges configured in the playbook, such as `become`) on the reached machines, installed `ansible-playbook` and access to the SetupVibe vault.

#### Refusals and exit codes

Without `--yes` outside a terminal (returns the plan in `data.plan`), invalid option, secret in `--var`, interactive playbook (`vars_prompt` or `pause` without duration) or file changed after the plan: `USAGE` (2). One or more failed or unreachable machines, or timeout (`--timeout`): `NETWORK_OR_API` (5), keeping the report of the others. Missing playbook, project, environment, Ansible or no machine matched: `NOT_FOUND` (6). Syntax or configuration error: `CONFIG` (3). Unreadable vault or missing key: `CREDENTIALS` (4). No permission on a file: `PERMISSION` (7). Refused confirmation, `Ctrl+C` or `ansible playbook cancel`: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Always requires confirmation (or `--yes`). Loop tasks (`loop`) emit one event per task and machine. Tasks with `no_log` hide their result. If the playbook fails on part of the machines, use `ansible playbook retry <id>` to re-run only on those.

#### Examples

```bash
{{bin}} ansible playbook run playbooks/site.yml --dry-run   # checks the plan before running
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --project infra --env production --yes   # runs without asking
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --limit web-01 --yes   # shows diffs on one machine
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --tag deploy --var release=2026-12 --timeout 1800 --yes   # filters tag, passes variable and sets timeout
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --start-at "Reload nginx" --yes --json   # starts at a specific task in JSON
```

### `{{bin}} ansible playbook retry`

Re-runs a previous playbook execution only on the machines that failed or were unreachable, reusing the same options.

#### Syntax

```bash
{{bin}} ansible playbook retry <execution> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Execution identifier from `ansible history list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | New maximum time in seconds; without it, uses the one from the original run. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan with selected machines and warnings, without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

With `--dry-run`, shows the plan with `Retry of: <id>` and warnings if the playbook changed or a machine left the inventory. When running, streams live progress and the final summary. `data` has the same shape as `ansible playbook run`, with `parentRunId` pointing to the original execution.

#### Persistent effects

With `--dry-run`, does not connect to machines or change anything. Once confirmed, connects by SSH only to the machines that failed or were unreachable (or the original limit, if the run was `interrupted`) and applies changes if the original run was `run` (or simulates if it was `simulate`). Writes a new history row linked by `parentRunId`.

#### Permissions

The same as `ansible playbook run` or `ansible playbook simulate`, depending on the original run kind.

#### Refusals and exit codes

Original execution with no failures (except `interrupted`), `adhoc` execution, invalid `--timeout` or missing `--yes` outside a terminal: `USAGE` (2). Execution not found, missing project/environment/playbook or all failed machines removed from the inventory: `NOT_FOUND` (6). New task failure, unreachable machine or timeout: `NETWORK_OR_API` (5). Configuration error or unreadable database: `CONFIG` (3). Unreadable vault: `CREDENTIALS` (4). No permission on a file: `PERMISSION` (7). Refused confirmation or cancellation: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Applies only to playbook runs and simulations (`run` and `simulate`), not to `ansible adhoc`. If the playbook file changed since the original run, the plan warns; machines removed from the inventory are left out with a warning.

#### Examples

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run   # checks which machines will be retried
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes   # retries without asking
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --timeout 1800 --yes   # retries with a shorter timeout
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run --json   # retry plan in JSON
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes --json   # full result in JSON
```

### `{{bin}} ansible playbook cancel`

Cancels a running Ansible execution on this machine after checking that the process still belongs to it.

#### Syntax

```bash
{{bin}} ansible playbook cancel <execution> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Execution identifier from `ansible history list`. |

##### Options

None.

#### Output

Reports whether the execution was cancelled (`Cancelled execution <id>.`), whether the signal was sent while it is still stopping, or whether it had already finished (`has already finished`). `data` has `id`, `status`, `alreadyFinished` and `signaled`.

#### Persistent effects

Does not connect to machines by SSH. Sends `SIGINT` to the local process of the running execution (escalating to `SIGTERM` in the runner if it does not exit in time) and records `cancelled` in history, keeping the events already saved. Changes already made on servers before cancellation are not rolled back.

#### Permissions

System permission to signal the execution process (same account that started it) and access to `~/.setupvibe/service.db`.

#### Refusals and exit codes

Execution not found in history: `NOT_FOUND` (6). Missing or invalid argument: `USAGE` (2). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Only cancels executions started on this same machine. Checks both the PID and the process start stamp so it never signals an unrelated process. If the execution has already finished, it reports that without touching any process.

#### Examples

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001   # cancels the running execution
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json   # returns status in JSON
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --no-color   # output without ANSI colors
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.status'   # reads only the final status
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.alreadyFinished'   # checks whether it had already finished
```

### `{{bin}} ansible adhoc`

Runs an Ansible ad-hoc module on a machine or group pattern, with plan, confirmation, per-machine progress and history.

#### Syntax

```bash
{{bin}} ansible adhoc <target> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | machines or groups | – | yes | R, M, WS, O, L, S | Inventory target pattern, such as `all`, `web` or `web-01`. Refuses `@file` and leading hyphens. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--module` `<module>` | `-m` | text | `command` | no | R, M, WS, O, L, S | Ansible module to run, such as `command`, `service` or `ansible.builtin.ping`. |
| `--args` `<args>` | `-a` | text | – | no | R, M, WS, O, L, S | Arguments passed to the module. Secrets and auth headers are refused. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Maximum time in seconds before stopping the execution. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the module, arguments and reached machines without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

With `--dry-run`, shows the plan with the reached machines; `data` has `dryRun` and `plan`. When running, streams masked per-machine output live and prints the final summary with `Run <id>`. `data` has `id`, `kind` (`adhoc`), `status`, `project`, `environment`, `target` (module name), `hosts`, `failedHosts`, `events`, `eventsTruncated` and `log`.

#### Persistent effects

With `--dry-run`, does not connect to machines or change anything. Once confirmed, connects by SSH to the reached machines and runs the requested module, which may change the machines depending on the module and arguments. Does not modify project files. Records the execution in history in `~/.setupvibe/service.db`.

#### Permissions

SSH access to the target machines, installed `ansible` binary and read access to the SetupVibe vault.

#### Refusals and exit codes

Invalid target (`@file` or leading hyphen), invalid module name, secret in `--args`, `--timeout` out of range or missing `--yes` outside a terminal: `USAGE` (2). Missing project, environment, `ansible` or no machine matched by target: `NOT_FOUND` (6). Machine failure, unreachable or timeout: `NETWORK_OR_API` (5). Inventory or configuration error: `CONFIG` (3). Unreadable vault or missing key: `CREDENTIALS` (4). No permission on a file: `PERMISSION` (7). Refused confirmation or cancellation: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Cannot be re-run with `ansible playbook retry`. Any value that looks like a secret in `--args` (password, token, private key or `Authorization: Bearer`) is refused without repeating the value: store secrets with `ansible secret set` and use a playbook.

#### Examples

```bash
{{bin}} ansible adhoc web --args uptime --dry-run   # shows the plan without connecting
```

```bash
{{bin}} ansible adhoc web --args uptime --yes   # runs uptime on the web group
```

```bash
{{bin}} ansible adhoc web-01 --module service --args "name=nginx state=restarted" --yes   # restarts a service on one machine
```

```bash
{{bin}} ansible adhoc all --project infra --env production --args "df -h" --timeout 300 --yes   # checks disk across the environment
```

```bash
{{bin}} ansible adhoc web --args "uname -r" --yes --json   # structured JSON output
```

### `{{bin}} ansible history`

Lists and inspects the Ansible execution history stored in SetupVibe.

#### Syntax

```bash
{{bin}} ansible history <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

None. Only reads the command tree, without connecting to machines or changing anything.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list` or `show`). Each project keeps the 200 newest executions; removing the project with `ansible project remove` deletes its history.

#### Examples

```bash
{{bin}} ansible history --help   # shows the history subcommands
```

```bash
{{bin}} ansible history list   # lists the most recent executions
```

```bash
{{bin}} ansible history list --project infra --status failed   # filters failures of a project
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detail of one execution
```

```bash
{{bin}} ansible history list --json   # lists history in JSON
```

### `{{bin}} ansible history list`

Lists stored Ansible executions, newest first, filtered by project, status and limit.

#### Syntax

```bash
{{bin}} ansible history list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Filters by project name. |
| `--status` `<status>` | – | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`, `interrupted` | – | no | R, M, WS, O, L, S | Filters by execution status. |
| `--limit` `<number>` | – | integer 1 to 200 | `50` | no | R, M, WS, O, L, S | Maximum number of executions shown. |

#### Output

Table with `ID`, `PROJECT`, `ENV`, `KIND`, `TARGET`, `STATUS`, `ACTOR` and `STARTED`. `data` has `runs` with the summary of each execution (without the full event list).

#### Persistent effects

Does not connect to machines and changes nothing on them. Only reads `~/.setupvibe/service.db`; if a `running` execution has a dead process, updates its status to `interrupted`.

#### Permissions

Read and write access to `~/.setupvibe/service.db` by the current account.

#### Refusals and exit codes

`--status` outside the allowed values or `--limit` that is not a positive integer: `USAGE` (2). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Retains at most 200 executions per project. With no stored executions, reports that none exist yet and exits with 0.

#### Examples

```bash
{{bin}} ansible history list   # up to 50 newest executions
```

```bash
{{bin}} ansible history list --project infra   # only from project infra
```

```bash
{{bin}} ansible history list --status failed   # only failed executions
```

```bash
{{bin}} ansible history list --project infra --limit 10   # ten newest of the project
```

```bash
{{bin}} ansible history list --json | jq '.data.runs[] | {id, target, status}'   # summary in JSON
```

### `{{bin}} ansible history show`

Shows the details, per-machine totals and masked events of one execution from history.

#### Syntax

```bash
{{bin}} ansible history show <execution> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Execution identifier from `ansible history list`. |

##### Options

None.

#### Output

Header with identifier, status, kind (`run`, `simulate` or `adhoc`), project, environment, target, actor, start, end, `Retry of` (if it is a retry) and the per-machine table (`MACHINE`, `STATUS`, `OK`, `CHANGED`, `FAILED`, `UNREACHABLE`, `SKIPPED`). `data` has `run` with all metadata, `options`, `hosts`, masked `events` and `eventsTruncated`.

#### Persistent effects

Does not connect to machines and changes nothing on them. Only reads `~/.setupvibe/service.db`; if a `running` execution process has died, marks it as `interrupted`.

#### Permissions

Access to `~/.setupvibe/service.db` by the current account.

#### Refusals and exit codes

Execution not found: `NOT_FOUND` (6). Missing identifier: `USAGE` (2). Unreadable state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Each execution keeps up to 1000 events (prioritizing failures and the final recap) and up to 4096 characters per text field; when truncated, `eventsTruncated` is `true` and a warning appears. Secrets never appear in events.

#### Examples

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detail in text
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json   # detail and events in JSON
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --no-color   # output without ANSI colors
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.hosts'   # per-machine totals
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.events[] | select(.status == "failed")'   # only failure events
```

### `{{bin}} ansible galaxy`

Lists, installs, upgrades and removes the roles and collections of a project, through Ansible Galaxy.

#### Syntax

```bash
{{bin}} ansible galaxy <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `install`, `upgrade`, `remove`). It installs only what `requirements.yml` asks for. To get something new, add it to the file first.

#### Examples

```bash
{{bin}} ansible galaxy --help   # shows the subcommands
```

```bash
{{bin}} ansible galaxy list infra   # what is installed and what is missing
```

```bash
{{bin}} ansible galaxy install --project infra --dry-run   # plan of the installation
```

```bash
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plan of the upgrade
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # folders that would be deleted
```

### `{{bin}} ansible galaxy list`

Shows the roles and collections that Ansible finds from the project, with version, folder and origin, and what `requirements.yml` asks for and is still missing.

#### Syntax

```bash
{{bin}} ansible galaxy list [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

Table with `KIND`, `NAME`, `VERSION`, `FROM`, `FOLDER` and `NOTE`. The note says `asked and missing` (requested and not installed), `asked` (requested), `not in use` (another folder with the same name comes first) or `not removable`. `data` has `project`, `roles`, `collections` and `warnings`. Each item has `kind`, `name`, `version`, `folder`, `path`, `origin` (`kind` and `address`), `requested`, `requestedVersion`, `missing`, `used` and `locked`. In `origin.kind`, `own` is your own code and `system` came with Ansible or with a package.

#### Persistent effects

Nothing changes in the project or on the machines. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the project folder and to the folders of roles and collections. It needs Ansible installed and does not use the network.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Ansible that fails or runs out of time while reading: `NETWORK_OR_API` (5), with its message. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not ask Galaxy, so it does not tell whether a newer version exists. A credential written in an address of `requirements.yml` is not shown.

#### Examples

```bash
{{bin}} ansible galaxy list   # only registered project
```

```bash
{{bin}} ansible galaxy list infra   # project by argument
```

```bash
{{bin}} ansible galaxy list --project infra   # project by option
```

```bash
{{bin}} ansible galaxy list --json   # list in JSON
```

```bash
{{bin}} ansible galaxy list infra --json | jq '.data.collections[] | select(.missing) | .name'   # only the missing collections
```

### `{{bin}} ansible galaxy install`

Installs the roles and collections that `requirements.yml` asks for and are still missing.

#### Syntax

```bash
{{bin}} ansible galaxy install [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows one line per request: `+ install` for what enters and `= keep` for what stays, with the requested version, the destination folder and, at the end, `Digest`. The `data` of the plan has `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` and `note`), `unchanged` and `digest`. After running, `data` has `ok`, `items` with `outcome` (`installed`, `updated`, `unchanged`, `missing` or `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` and `log`.

#### Persistent effects

Downloads from the network and writes to the first folder of roles and the first folder of collections in the Ansible configuration. By default they are `~/.ansible/roles` and `~/.ansible/collections`. Dependencies come along. Writes a log in `~/.setupvibe/logs/`. The plan uses no network and writes nothing.

#### Permissions

Network access to Galaxy or to the requested address, and write access to the folders of roles and collections. It uses no sudo and does not connect to the machines of the inventory.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. A project with nothing in `requirements.yml`: `NOT_FOUND` (6). A `requirements.yml` with a request SetupVibe does not understand: `CONFIG` (3). A requested collection that already exists as your own code in the destination folder: `USAGE` (2). A server that is down, no network, or more than 10 minutes in one call: `NETWORK_OR_API` (5). Access refused by the server: `CREDENTIALS` (4). Any other Ansible failure: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). When it fails halfway, the message says what already entered. Outside a terminal without `--yes`: `USAGE` (2). A plan that differs from the code in `--expect`: `CONFIG` (3), with nothing changed. Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It takes no name or address. A role already installed in another version stays as it is: use `ansible galaxy upgrade`. The plan reads only the disk, so it does not tell which version a range will bring or whether the collection already came with Ansible.

#### Examples

```bash
{{bin}} ansible galaxy install --dry-run   # plan of the only project
```

```bash
{{bin}} ansible galaxy install --project infra --dry-run   # plan of one project
```

```bash
{{bin}} ansible galaxy install --project infra   # shows the plan and asks
```

```bash
{{bin}} ansible galaxy install --project infra --expect <digest> --yes   # installs only if the plan is the one you read
```

```bash
{{bin}} ansible galaxy install --project infra --yes --json   # installs with JSON output
```

### `{{bin}} ansible galaxy upgrade`

Brings what `requirements.yml` asks for to the newest version the file allows.

#### Syntax

```bash
{{bin}} ansible galaxy upgrade [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows one line per request: `+ install` for what is missing, `↑ upgrade` for a collection, `~ replace` for a role, which is deleted and downloaded again, and `= keep` for your own code. `Digest` comes at the end. The `data` of the plan has `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` and `note`), `unchanged` and `digest`. After running, `data` has `ok`, `items` with `outcome` (`installed`, `updated`, `unchanged`, `missing` or `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` and `log`.

#### Persistent effects

Downloads from the network and writes to the same folders as `ansible galaxy install`. What you changed by hand in the folder of a downloaded role is lost. Writes a log in `~/.setupvibe/logs/`. The plan uses no network and writes nothing.

#### Permissions

Network access to Galaxy or to the requested address, and write access to the folders of roles and collections. It uses no sudo and does not connect to the machines of the inventory.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. A project with nothing in `requirements.yml`: `NOT_FOUND` (6). A `requirements.yml` with a request SetupVibe does not understand: `CONFIG` (3). A requested collection that already exists as your own code in the destination folder: `USAGE` (2). A server that is down, no network, or more than 10 minutes in one call: `NETWORK_OR_API` (5). Access refused by the server: `CREDENTIALS` (4). Any other Ansible failure: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). When it fails halfway, the message says what already entered. Outside a terminal without `--yes`: `USAGE` (2). A plan that differs from the code in `--expect`: `CONFIG` (3), with nothing changed. Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It respects the version or range written in `requirements.yml`: with a fixed version, change the number in the file first. The plan does not use the network, so it does not tell whether there is a new version. A role of your own, with no record of Galaxy, is never touched.

#### Examples

```bash
{{bin}} ansible galaxy upgrade --dry-run   # plan of the only project
```

```bash
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plan of one project
```

```bash
{{bin}} ansible galaxy upgrade --project infra   # shows the plan and asks
```

```bash
{{bin}} ansible galaxy upgrade --project infra --expect <digest> --yes   # upgrades only if the plan is the one you read
```

```bash
{{bin}} ansible galaxy upgrade --project infra --yes --json   # upgrades with JSON output
```

### `{{bin}} ansible galaxy remove`

Deletes the folder of an installed role or collection. `requirements.yml` stays as it is.

#### Syntax

```bash
{{bin}} ansible galaxy remove <name> --kind <kind> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the role or collection, as shown by `ansible galaxy list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--kind` `<kind>` | – | `role` or `collection` | – | yes | R, M, WS, O, L, S | Says whether the name is of a role or of a collection. |
| `--folder` `<folder>` | – | folder | – | no | R, M, WS, O, L, S | Folder that holds the item, from the `FOLDER` column. Needed when it is in more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan lists each folder that would be deleted and, at the end, `Digest`. `data` has `project`, `kind`, `name`, `version`, `folder`, `paths` and `digest`. The plan has `dryRun: true`; after deleting come `removed` and `log`.

#### Persistent effects

Deletes the folder of the item and, for a collection, its `.info` folder too. Writes a log in `~/.setupvibe/logs/`. While the request is in `requirements.yml`, the next `ansible galaxy install` brings the item back.

#### Permissions

Write access to the folder of the item. It needs Ansible installed. It uses no network and no sudo.

#### Refusals and exit codes

A missing `--kind`, an item that came with Ansible or with a system package, a folder reached through a link, your own code, or a name in more than one folder without `--folder`: `USAGE` (2). An item that is not installed: `NOT_FOUND` (6). No permission to delete: `PERMISSION` (7). A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A plan that differs from the code in `--expect`: `CONFIG` (3), with nothing changed. Confirmation refused: `INTERRUPTED` (130). Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Unreadable SetupVibe vault: `CREDENTIALS` (4).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It removes one item at a time and does not look for what depends on it. By default the folder of collections belongs to your account, so the removal applies to the other projects that use the same folder.

#### Examples

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # folders that would be deleted
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection   # shows the plan and asks
```

```bash
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --yes   # removes a role without asking
```

```bash
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --folder ~/infra/roles --dry-run   # chooses the folder when there is more than one
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --project infra --yes --json   # removes with JSON output
```

### `{{bin}} ansible module`

Finds the modules that a project can use and shows the options of each one.

#### Syntax

```bash
{{bin}} ansible module <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `show`). It only reads the documentation. To run a module straight on a machine, use `ansible adhoc`.

#### Examples

```bash
{{bin}} ansible module --help   # shows the subcommands
```

```bash
{{bin}} ansible module list --search firewall   # searches by word
```

```bash
{{bin}} ansible module list infra --limit 100   # one hundred modules in a page
```

```bash
{{bin}} ansible module show ansible.builtin.user   # options of a module
```

```bash
{{bin}} ansible module show ansible.builtin.user --json   # options in JSON
```

### `{{bin}} ansible module list`

Lists the modules of Ansible and of the installed collections, with a summary of each one, in pages.

#### Syntax

```bash
{{bin}} ansible module list [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--search` `<text>` | – | text | – | no | R, M, WS, O, L, S | Words of the name or of the summary, in any order. The closest name comes first. |
| `--page` `<number>` | – | integer from 1 | `1` | no | R, M, WS, O, L, S | Page to show. |
| `--limit` `<number>` | – | integer from 1 to 200 | `50` | no | R, M, WS, O, L, S | Modules in a page. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

Table with `MODULE` and `WHAT IT DOES`, the total and the page. `data` has `project`, `items` (`name`, `collection` and `summary`), `total`, `page`, `perPage`, `loading`, `collections` (`read` and `total`) and `warnings`. A collection whose documentation does not open stays out of the list and shows up in `warnings`.

#### Persistent effects

Nothing changes in the project or on the machines. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the project folder and to the collections. It needs Ansible installed and does not use the network.

#### Refusals and exit codes

`--page` or `--limit` out of range: `USAGE` (2). A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Ansible that fails or runs out of time while reading: `NETWORK_OR_API` (5), with its message. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The summaries are in English, so search in English, such as `firewall` or `create user`. Only modules of installed collections show up. The reading may take some seconds, because each collection is read separately.

#### Examples

```bash
{{bin}} ansible module list --search firewall   # searches by word
```

```bash
{{bin}} ansible module list --search "create user"   # all the words, in any order
```

```bash
{{bin}} ansible module list infra --page 2 --limit 100   # second page, with one hundred modules
```

```bash
{{bin}} ansible module list --project infra --search docker --json   # result in JSON
```

```bash
{{bin}} ansible module list --search ufw --json | jq -r '.data.items[].name'   # only the names
```

### `{{bin}} ansible module show`

Shows the options of a module, with type, default, accepted values and examples ready to copy.

#### Syntax

```bash
{{bin}} ansible module show <module> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `module` | – | text | – | yes | R, M, WS, O, L, S | Full name, such as `community.general.ufw`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

The name, the summary, each option and the examples in YAML. An obsolete module has `(deprecated)`. `data` has `project`, `name`, `collection`, `summary`, `description`, `notes`, `requirements`, `deprecated`, `options`, `returns` and `examples`.

#### Persistent effects

Nothing changes in the project or on the machines. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the project folder and to the collections. It needs Ansible installed and does not use the network.

#### Refusals and exit codes

A short name, such as `ufw`: `USAGE` (2). A module that does not exist: `NOT_FOUND` (6). When the collection is missing, the message tells how to install it. A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Ansible missing: `NOT_FOUND` (6), with the install command of the edition. Ansible that fails or runs out of time while reading: `NETWORK_OR_API` (5), with its message. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The text is the one of the collection, in the installed version. What the module returns shows up only with `--json`, in the `returns` field.

#### Examples

```bash
{{bin}} ansible module show ansible.builtin.user   # module that comes with Ansible
```

```bash
{{bin}} ansible module show community.general.ufw --project infra   # module of a collection
```

```bash
{{bin}} ansible module show ansible.posix.authorized_key   # SSH keys of an account
```

```bash
{{bin}} ansible module show ansible.builtin.copy --json   # documentation in JSON
```

```bash
{{bin}} ansible module show ansible.builtin.copy --json | jq -r '.data.examples'   # only the examples
```

### `{{bin}} ansible lint`

Checks the files of a project with `ansible-lint` and corrects what has an automatic correction.

#### Syntax

```bash
{{bin}} ansible lint <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`run`, `fix`). It needs the `ansible-lint` item, installed apart from Ansible. It does not connect to the machines.

#### Examples

```bash
{{bin}} ansible lint --help   # shows the subcommands
```

```bash
{{bin}} ansible lint run --project infra   # checks the project
```

```bash
{{bin}} ansible lint run --project infra --strict   # ends with 1 when there is something to correct
```

```bash
{{bin}} ansible lint fix --project infra --dry-run   # shows the corrections
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # only one rule
```

### `{{bin}} ansible lint run`

Checks the files of a project, without the network and without writing anything in it.

#### Syntax

```bash
{{bin}} ansible lint run [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--strict` | – | flag | `false` | no | R, M, WS, O, L, S | Ends with 1 when the project does not pass. Useful in a script or in CI. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

The total of errors, warnings and notes, how many have an automatic correction and, for each file, the line, the severity, the rule and the text. `data` has `project`, `profile` (`name`, `source` and `file`), `ok`, `files`, `totals`, `missingCollections` and `warnings`. Each finding has `line`, `column`, `rule`, `severity`, `text`, `url`, `fixable` and `missingCollection`.

#### Persistent effects

Nothing changes in the project or on the machines. It uses a temporary folder, deleted at the end, and records the date of the last read in SetupVibe. With saved keys, it keeps in `~/.setupvibe/ansible/` the client that hands them to Ansible.

#### Permissions

Read access to the project folder and to the SetupVibe vault. It needs `ansible-lint` installed.

#### Refusals and exit codes

What the check finds is not an error of the command: it ends with 0 and has `ok: false` in `data`. With `--strict`, it ends with `GENERIC_ERROR` (1). `ansible-lint` missing: `NOT_FOUND` (6), with the install command of the edition. A project with no file to check: `NOT_FOUND` (6). Invalid lint configuration: `CONFIG` (3), with the name of the file. A check that takes more than 10 minutes, or a failure of `ansible-lint` itself: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without an `.ansible-lint`, the `basic` profile applies. A configuration file in the project, or in a folder above it in the same Git repository, changes the profile and the rules. Passing the check does not prove that the playbook works: simulate it with `ansible playbook simulate`.

#### Examples

```bash
{{bin}} ansible lint run   # only registered project
```

```bash
{{bin}} ansible lint run --project infra   # one project
```

```bash
{{bin}} ansible lint run --project infra --strict   # ends with 1 if it does not pass
```

```bash
{{bin}} ansible lint run --project infra --json   # findings in JSON
```

```bash
{{bin}} ansible lint run --json | jq '.data.totals'   # only the totals
```

### `{{bin}} ansible lint fix`

Corrects the files of a project, after showing the difference of each one.

#### Syntax

```bash
{{bin}} ansible lint fix [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--rule` `<rule>` | – | `command-instead-of-shell`, `deprecated-local-action`, `fqcn`, `jinja`, `key-order`, `name`, `no-free-form`, `no-jinja-when`, `no-log-password`, `partial-become` or `yaml` | all | no | R, M, WS, O, L, S | Rule to correct. Repeat it or separate with commas for more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the difference of each file, what is left after the correction and `Digest`. `data` has `project`, `profile`, `rules`, `changes` (`path`, `action` and `diff`), `unchanged`, `digest`, `leftOut`, `remaining` and `warnings`. The plan has `dryRun: true`; after writing come `written`, `changed` and `log`. Secrets show up as `(secret)`.

#### Persistent effects

Corrects a temporary copy and writes to the project only the confirmed difference: every file or none. Writes a log in `~/.setupvibe/logs/`. The copy is deleted at the end.

#### Permissions

Write access to the project folder. It needs `ansible-lint` installed. It uses no network and no sudo.

#### Refusals and exit codes

A rule without an automatic correction, or that the profile of the project does not check: `USAGE` (2). A file that changes during the check: `CONFIG` (3), with nothing written. Outside a terminal without `--yes`: `USAGE` (2). A plan that differs from the code in `--expect`: `CONFIG` (3), with nothing changed. Confirmation refused: `INTERRUPTED` (130). `ansible-lint` missing: `NOT_FOUND` (6), with the install command of the edition. A project with no file to check: `NOT_FOUND` (6). Invalid lint configuration: `CONFIG` (3), with the name of the file. A check that takes more than 10 minutes, or a failure of `ansible-lint` itself: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`: `USAGE` (2), with the names. Unreadable SetupVibe vault: `CREDENTIALS` (4). A project file without read permission: `PERMISSION` (7). Unreadable SetupVibe state database: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The YAML is always reformatted, even with `--rule`. Files that are encrypted, have a private key, are too large or are not UTF-8 are never corrected and show up in `leftOut`. What has no automatic correction is left for you. Make a commit first, to compare later.

#### Examples

```bash
{{bin}} ansible lint fix --dry-run   # plan of the only project
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # only the full names of the modules
```

```bash
{{bin}} ansible lint fix --project infra   # shows the difference and asks
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --rule name --yes   # two rules, without asking
```

```bash
{{bin}} ansible lint fix --project infra --expect <digest> --yes --json   # writes only the plan you read
```

### `{{bin}} ansible template`

Creates ready playbooks for common tasks of a server.

#### Syntax

```bash
{{bin}} ansible template <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `show`, `apply`). The templates are for Debian and Ubuntu servers. The guide for a new VPS is in the Ansible concept page.

#### Examples

```bash
{{bin}} ansible template --help   # shows the subcommands
```

```bash
{{bin}} ansible template list   # templates that exist
```

```bash
{{bin}} ansible template show vps-setup   # what the template does and asks for
```

```bash
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook that would be created
```

```bash
{{bin}} ansible template list --json   # templates in JSON
```

### `{{bin}} ansible template list`

Lists the playbook templates, with what each one does.

#### Syntax

```bash
{{bin}} ansible template list [options]
```

#### Arguments and options

Only global options apply.

#### Output

Table with `TEMPLATE`, `NOTE` and `WHAT IT DOES`. The note `changes who can enter` marks the ones that change the access to the server. There are `vps-setup`, `docker-host`, `compose-app`, `backup-offsite`, `system-update`, `team-access` and `server-check`. `data.templates` has `id`, `title`, `summary`, `collections`, `changesAccess`, `systems` and `warnings`, with the texts in Portuguese and in English.

#### Persistent effects

None. The templates come inside the binary.

#### Permissions

Any regular user can read them, without Ansible and without a project.

#### Refusals and exit codes

An argument or option that does not exist: `USAGE` (2). Unreadable SetupVibe configuration: `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The text list comes in English. There is no way to add a template of your own.

#### Examples

```bash
{{bin}} ansible template list   # templates that exist
```

```bash
{{bin}} ansible template list --json   # templates in JSON
```

```bash
{{bin}} ansible template list --json | jq -r '.data.templates[].id'   # only the ids
```

```bash
{{bin}} ansible template list --json | jq '.data.templates[] | select(.changesAccess) | .id'   # the ones that change the access
```

```bash
{{bin}} ansible template list --no-color   # without colors
```

### `{{bin}} ansible template show`

Shows the variables, secrets, tasks and warnings of a template.

#### Syntax

```bash
{{bin}} ansible template show <template> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | text | – | yes | R, M, WS, O, L, S | Id of the template, as shown by `ansible template list`. |

##### Options

None.

#### Output

The summary, each variable with type, default and rule, the names of the secrets, the tasks in order and the warnings. `(on-failure)` marks a task that runs only if another one fails, and `(on-change)`, one that runs only if another one changes something. `data.template` has the fields of `template list` and `variables`, `secrets` and `tasks`.

#### Persistent effects

None. The templates come inside the binary.

#### Permissions

Any regular user can read them, without Ansible and without a project.

#### Refusals and exit codes

A missing id: `USAGE` (2). A template that does not exist: `NOT_FOUND` (6), with the names of the ones that exist.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not show the text of the playbook: use `ansible template apply` with `--dry-run`. The text output is in English; with `--json`, the texts come in both languages.

#### Examples

```bash
{{bin}} ansible template show vps-setup   # preparation of a new VPS
```

```bash
{{bin}} ansible template show docker-host   # server with Docker
```

```bash
{{bin}} ansible template show backup-offsite   # backup to outside of the server
```

```bash
{{bin}} ansible template show vps-setup --json   # template in JSON
```

```bash
{{bin}} ansible template show vps-setup --json | jq '.data.template.variables[] | {name, default, required}'   # variables and defaults
```

### `{{bin}} ansible template apply`

Writes the playbook of a template in the project. Nothing runs on the machines.

#### Syntax

```bash
{{bin}} ansible template apply <template> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | text | – | yes | R, M, WS, O, L, S | Id of the template, as shown by `ansible template list`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--hosts` `<name>` | – | group or machine | the only group | no | R, M, WS, O, L, S | Group or machine of the playbook. Not needed when the environment has only one group. `all` reaches every machine and has to be asked for. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Variable of the template. A list goes as JSON, such as `[80,443]`. Repeat for more than one. Secrets are refused. |
| `--file` `<file>` | – | text | the id of the template | no | R, M, WS, O, L, S | Name of the playbook inside `playbooks/`, such as `web.yml`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

The plan shows the machines, the difference of each file, the collections to install, the command that creates each missing secret, the warnings and `Digest`. `data` has `project`, `environment`, `template`, `target`, `file`, `files` (`path`, `action`, `content` and `diff`), `collections`, `install`, `secrets`, `warnings` and `digest`. The plan has `dryRun: true`; after writing come `changed` and `log`, and the text has the command to simulate it.

#### Persistent effects

Creates the playbook in `playbooks/` and the files it uses. Adds the missing collections to `requirements.yml` and keeps the rest of the file. Writes a log in `~/.setupvibe/logs/`. It does not install the collections or create the secrets.

#### Permissions

Write access to the project folder. It works without Ansible installed, except when the inventory is a script. It does not connect to the machines.

#### Refusals and exit codes

A variable that does not exist, a value that does not serve, a missing required variable, a secret or a private key in `--var`, a playbook that already exists, or more than one group without `--hosts`: `USAGE` (2). The message does not repeat the value. A template, group, machine or cited file that does not exist: `NOT_FOUND` (6). A `requirements.yml` that does not take the change: `CONFIG` (3), with what to add. A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A plan that differs from the code in `--expect`: `CONFIG` (3), with nothing changed. Confirmation refused: `INTERRUPTED` (130). Unreadable SetupVibe vault: `CREDENTIALS` (4). No permission to write: `PERMISSION` (7).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It never overwrites a file: to change a value later, edit the playbook. The templates are for Debian and Ubuntu, and stop without changing anything on another system. Read the warnings of the plan before running, mainly for `vps-setup` and `team-access`, which change who can enter the server.

#### Examples

```bash
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook that would be created
```

```bash
{{bin}} ansible template apply server-check --hosts web --var disk_warn_percent=70 --yes   # changes the warning limit of the disk
```

```bash
{{bin}} ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run   # plan of the preparation of a VPS
```

```bash
{{bin}} ansible template apply docker-host --hosts web --file docker.yml   # chooses the name of the playbook
```

```bash
{{bin}} ansible template apply system-update --hosts web --var allow_reboot=true --project infra --env production --yes --json   # writes with JSON output
```

### `{{bin}} ansible ping`

Tests the connection with the machines and tells the reason of each failure.

#### Syntax

```bash
{{bin}} ansible ping [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Tests only these machines or groups, such as `web` or `web:!web-02`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

One line per machine, with `reached`, `refused`, `down` or `failed`, the time and what to do, and the total at the end. `data` has `project`, `environment`, `limit`, `reached`, `failed`, `hosts` (`host`, `status`, `reason`, `durationMs`, `message` and `solution`) and `warnings`.

#### Persistent effects

Nothing changes on the machines: Ansible enters by SSH, runs the `ping` module in a temporary folder and leaves. Records the date of the last read in SetupVibe.

#### Permissions

SSH access to the machines, with the SSH key of your account or with the saved login secret. The machines need Python 3.

#### Refusals and exit codes

One or more machines without an answer: `NETWORK_OR_API` (5), with the result of all of them. The key that opens the secrets is missing: `NETWORK_OR_API` (5), with the message of Ansible. An invalid `--limit`: `USAGE` (2). No machine in the environment or in `--limit`: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The SSH identity check is always on. For a new machine, connect once with `ssh` and check the identity first. This `ping` is not the network one: it proves that Ansible can work on the machine.

#### Examples

```bash
{{bin}} ansible ping   # every machine of the only environment
```

```bash
{{bin}} ansible ping --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible ping --limit web   # only a group
```

```bash
{{bin}} ansible ping --limit 'web:!web-02'   # a group, except one machine
```

```bash
{{bin}} ansible ping --json | jq '.data.hosts[] | select(.status != "reached")'   # only the ones that failed
```

### `{{bin}} ansible facts`

Reads the system, the processor, the memory, the disks, the addresses and the Python of a machine.

#### Syntax

```bash
{{bin}} ansible facts <machine> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

#### Output

One line per subject and the table of the disks. `data` has `project`, `environment`, `facts` (`hostname`, `system`, `version`, `kernel`, `architecture`, `processor`, `cores`, `memoryBytes`, `memoryFreeBytes`, `disks`, `addresses` and `python`) and `warnings`.

#### Persistent effects

Nothing changes on the machine. Records the date of the last read in SetupVibe.

#### Permissions

SSH access to the machine, as in `ansible ping`.

#### Refusals and exit codes

A machine that did not answer: `NETWORK_OR_API` (5), with the reason and what to do. A machine that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4). Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

One machine at a time. The data is from the moment of the read and is not kept.

#### Examples

```bash
{{bin}} ansible facts web-01   # only project and only environment
```

```bash
{{bin}} ansible facts web-01 --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible facts web-01 --json   # JSON envelope
```

```bash
{{bin}} ansible facts web-01 --json | jq '.data.facts | {system, version, python}'   # system and Python
```

```bash
{{bin}} ansible facts web-01 --json | jq '.data.facts.disks'   # only the disks
```

### `{{bin}} ansible doctor`

Checks Ansible, `ansible.cfg`, the environments, the keys and the collections of a project, with the solution of each problem.

#### Syntax

```bash
{{bin}} ansible doctor [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

One line per check, with `✓`, `!` or `✗` and the solution. `data` has `project` and `checks` (`id`, `status`, which is `ok`, `warn` or `fail`, `message` and `solution`).

#### Persistent effects

None. It only reads.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

One or more problems: `CONFIG` (3), with the list. A project that does not exist: `NOT_FOUND` (6). More than one project without the name: `USAGE` (2). Unreadable SetupVibe vault: `CREDENTIALS` (4).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not connect to the machines or fix anything. The tested version is ansible-core 2.19 and the later ones of 2.x; outside it, a warning appears. The `ansible.posix` collection is needed for the connection test.

#### Examples

```bash
{{bin}} ansible doctor   # only project
```

```bash
{{bin}} ansible doctor infra   # one project
```

```bash
{{bin}} ansible doctor --project infra   # the same, with an option
```

```bash
{{bin}} ansible doctor infra --json   # JSON envelope
```

```bash
{{bin}} ansible doctor infra --json | jq '.data.checks[] | select(.status != "ok")'   # only what needs attention
```

### `{{bin}} ansible key`

Keeps the key that opens the secrets of each environment.

#### Syntax

```bash
{{bin}} ansible key <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, it shows the help and exits with 2. `--help` exits with 0.

#### Persistent effects

The help only reads the command tree.

#### Permissions

Any regular user can read the help.

#### Refusals and exit codes

Without a subcommand, or with one that does not exist: `USAGE` (2).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `set`, `generate`, `rotate`, `export`, `import`, `remove`). None of them shows the key. Losing the key and its copy means losing the secrets.

#### Examples

```bash
{{bin}} ansible key --help   # shows the subcommands
```

```bash
{{bin}} ansible key list   # state of the key of each environment
```

```bash
{{bin}} ansible key generate --env production --dry-run   # plan of the first key
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run   # plan of the copy
```

```bash
{{bin}} ansible key list --json   # JSON envelope
```

### `{{bin}} ansible key list`

Shows, for each environment, if the key is saved, if it opens the files and when it was copied.

#### Syntax

```bash
{{bin}} ansible key list [project] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

#### Output

Table with `ENVIRONMENT`, `KEY`, `ENCRYPTED FILES` and `COPY`, the date of the last export. `data` has `project` and `keys` (`environment`, `state`, `stored`, `encryptedFiles`, `locked`, `exportedAt` and `rotationPending`). The key is not shown.

#### Persistent effects

Does not change the project. Records the date of the last read in SetupVibe.

#### Permissions

Read access to the folder of the project and to the SetupVibe vault by the current account.

#### Refusals and exit codes

A project that does not exist or a folder that is gone: `NOT_FOUND` (6). More than one project without the name: `USAGE` (2). A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable SetupVibe vault: `CREDENTIALS` (4).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The date of the copy is the one of the last `ansible key export`. SetupVibe does not know if the file still exists.

#### Examples

```bash
{{bin}} ansible key list   # only project
```

```bash
{{bin}} ansible key list infra   # one project
```

```bash
{{bin}} ansible key list --project infra   # the same, with an option
```

```bash
{{bin}} ansible key list infra --json   # JSON envelope
```

```bash
{{bin}} ansible key list infra --json | jq '.data.keys[] | select(.stored and .exportedAt == null)'   # keys without a copy
```

### `{{bin}} ansible key set`

Saves the key that an environment already uses.

#### Syntax

```bash
{{bin}} ansible key set [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the key from the standard input. Without it, a terminal opens a hidden field. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

How many encrypted files the key opens. `data` has `project`, `environment`, `changed`, `encryptedFiles` and, in the plan, `dryRun`; after writing, `log`.

#### Persistent effects

Writes the key in the SetupVibe vault, as `ansible.<project>.<environment>`. No file of the project changes.

#### Permissions

Access to the SetupVibe vault by the current account.

#### Refusals and exit codes

A key that does not open the encrypted files of the environment: `CREDENTIALS` (4), and nothing changes. An empty key, no input or a half-done key change: `USAGE` (2). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A file that does not open: `CONFIG` (3) or `PERMISSION` (7). Confirmation refused: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It is for a project that already had a Vault password. In a new environment, use `ansible key generate`. The key never goes in an argument.

#### Examples

```bash
{{bin}} ansible key set   # asks for the key in a hidden field
```

```bash
{{bin}} ansible key set --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible key set --env production --key-stdin --yes < ~/.vault_pass   # from a file you already have
```

```bash
{{bin}} ansible key set --env production --key-stdin --dry-run < ~/.vault_pass   # checks it without saving
```

```bash
{{bin}} ansible key set --env production --key-stdin --yes --json < ~/.vault_pass   # result in JSON
```

### `{{bin}} ansible key generate`

Creates a random key for an environment that has no key and no encrypted file yet.

#### Syntax

```bash
{{bin}} ansible key generate [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

Confirms the creation and reminds you to make the copy. `data` has `project`, `environment` and, in the plan, `dryRun`; after creating, `generated` and `log`. The key is not shown.

#### Persistent effects

Writes the key in the SetupVibe vault, as `ansible.<project>.<environment>`. No file of the project changes.

#### Permissions

Access to the SetupVibe vault by the current account.

#### Refusals and exit codes

An environment that already has a key or encrypted files, which a new key would not open: `USAGE` (2). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Unreadable vault: `CREDENTIALS` (4). Confirmation refused: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The key exists only on this machine until you run `ansible key export`.

#### Examples

```bash
{{bin}} ansible key generate --dry-run   # checks if the environment accepts a new key
```

```bash
{{bin}} ansible key generate   # asks first
```

```bash
{{bin}} ansible key generate --env production --yes   # without asking
```

```bash
{{bin}} ansible key generate --project infra --env staging --yes   # another environment
```

```bash
{{bin}} ansible key generate --env production --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key rotate`

Changes the key of an environment and encrypts all its files again, or leaves everything as it was.

#### Syntax

```bash
{{bin}} ansible key rotate [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | text | – | no | R, M, WS, O, L, S | Name of the environment, repeated to confirm. There is no `--yes` here. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

#### Output

The plan lists the files. `data` has `project`, `environment`, `files`, `skipped`, `notes` and, in the plan, `dryRun` and `resumes`; after the change, `rotated`, `backup`, `warning` and `log`.

#### Persistent effects

Copies the encrypted files to `~/.setupvibe/ansible/backups/`, encrypts them again with the new key and changes the key in the vault. The old key leaves only after the new one opened everything.

#### Permissions

Write access to the folder of the project. It uses no sudo and does not connect to the machines.

#### Refusals and exit codes

Without `--confirm-name`, with another name, or with a file that another environment also uses: `USAGE` (2). A current key that does not open the files: `CREDENTIALS` (4). A file that changed meanwhile or a result that does not open: `CONFIG` (3), and the previous files come back. No permission to write: `PERMISSION` (7). An environment without a key: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Ansible missing: `NOT_FOUND` (6), with the install command of the edition.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The previous copies and the versions in the Git history open only with the old key. If it leaked, change the saved passwords too. After the change, export the new key and take it to the other machines. An interrupted change is finished by the next run.

#### Examples

```bash
{{bin}} ansible key rotate --dry-run   # lists the files
```

```bash
{{bin}} ansible key rotate --confirm-name production   # changes the key of the only environment
```

```bash
{{bin}} ansible key rotate --env production --confirm-name production   # chosen environment
```

```bash
{{bin}} ansible key rotate --project infra --env staging --confirm-name staging   # another environment
```

```bash
{{bin}} ansible key rotate --env production --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key export`

Writes a copy of the key in a file encrypted by a phrase.

#### Syntax

```bash
{{bin}} ansible key export --out <file> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--out` `<file>` | – | path | – | yes | R, M, WS, O, L, S | File to create. The folder has to exist, and an existing file is never replaced. |
| `--passphrase-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the phrase from the standard input. Without it, a terminal opens a hidden field. |
| `--allow-in-repo` | – | flag | `false` | no | R, M, WS, O, L, S | Accepts a place inside a Git repository. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

#### Output

The path of the file. `data` has `project`, `environment`, `path` and, in the plan, `dryRun`; after writing, `exportedAt` and `log`. The key and the phrase are not shown.

#### Persistent effects

Creates the file, which only your account reads, and records the date of the copy, shown by `ansible key list`.

#### Permissions

Access to the SetupVibe vault and write access to the target folder.

#### Refusals and exit codes

A phrase with fewer than 12 characters, no phrase, a file that already exists or a place inside a Git repository: `USAGE` (2). An environment without a key, or a target folder that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Unreadable vault: `CREDENTIALS` (4). Unreadable state database: `CONFIG` (3). No permission to write: `PERMISSION` (7). Phrase cancelled in the terminal: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without the phrase the file does not open, and nobody can recover it. Keep the phrase in a place other than the file.

#### Examples

```bash
{{bin}} ansible key export --out ~/production.svkey   # asks for the phrase twice, in a hidden field
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run   # checks the target
```

```bash
{{bin}} ansible key export --project infra --env production --out ~/production.svkey   # chosen project and environment
```

```bash
{{bin}} ansible key export --env staging --out ~/staging.svkey   # another environment
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key import`

Saves the key that is in an exported file.

#### Syntax

```bash
{{bin}} ansible key import <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | File created by `ansible key export`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--passphrase-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the phrase from the standard input. Without it, a terminal opens a hidden field. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

#### Output

How many encrypted files the key opens. `data` has `project`, `environment`, `from` (project and environment of origin), `changed`, `encryptedFiles`, `notes` and, in the plan, `dryRun`; after writing, `log`.

#### Persistent effects

Writes the key in the SetupVibe vault and records the date of the copy. The imported file and the project do not change.

#### Permissions

Read access to the file and access to the SetupVibe vault.

#### Refusals and exit codes

A wrong phrase, or a key that does not open the files of this environment: `CREDENTIALS` (4), and nothing changes. A file that is not an exported key, or a half-done key change: `USAGE` (2). A file that does not exist: `NOT_FOUND` (6). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names. Outside a terminal without `--yes`: `USAGE` (2). A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). Confirmation refused: `INTERRUPTED` (130).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The project has to be registered on this machine first. The key does not carry the files: they come by Git.

#### Examples

```bash
{{bin}} ansible key import ~/production.svkey   # asks for the phrase in a hidden field
```

```bash
{{bin}} ansible key import ~/production.svkey --dry-run   # checks the phrase and the key without saving
```

```bash
{{bin}} ansible key import ~/production.svkey --project infra --env production   # chosen project and environment
```

```bash
{{bin}} ansible key import ~/staging.svkey --env staging --yes   # without the final question
```

```bash
{{bin}} ansible key import ~/production.svkey --yes --json   # result in JSON
```

### `{{bin}} ansible key remove`

Takes the key of an environment out of the vault. The files stay encrypted.

#### Syntax

```bash
{{bin}} ansible key remove [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | text | – | no | R, M, WS, O, L, S | Name of the environment, repeated to confirm. There is no `--yes` here. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

#### Output

How many files stay without a key on this machine and the date of the last copy. `data` has `project`, `environment`, `encryptedFiles`, `exportedAt` and, in the plan, `dryRun` and `notes`; after taking it out, `removed` and `log`.

#### Persistent effects

Deletes the key from the SetupVibe vault. No file of the project changes.

#### Permissions

Access to the SetupVibe vault by the current account.

#### Refusals and exit codes

Without `--confirm-name`, or with another name: `USAGE` (2). An environment without a key: `NOT_FOUND` (6). Unreadable vault: `CREDENTIALS` (4). A project file that does not open: `CONFIG` (3) or `PERMISSION` (7). A project or an environment that does not exist, or a folder that is gone: `NOT_FOUND` (6). More than one project without `--project`, or more than one environment without `--env`: `USAGE` (2), with the names.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without a copy, the secrets of the environment do not open anymore. Export the key first.

#### Examples

```bash
{{bin}} ansible key remove --dry-run   # shows the affected files and the date of the copy
```

```bash
{{bin}} ansible key remove --confirm-name production   # key of the only environment
```

```bash
{{bin}} ansible key remove --env production --confirm-name production   # chosen environment
```

```bash
{{bin}} ansible key remove --project infra --env staging --confirm-name staging   # another environment
```

```bash
{{bin}} ansible key remove --env production --dry-run --json   # plan in JSON
```

### `{{bin}} about`

Shows version, executable, runtime, platform and credits of this binary.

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

Text: title, description and the `Binary`, `Project` and `Credits` tables. With `--json`, `data` holds `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`.

#### Persistent effects

None.

#### Permissions

A regular account.

#### Refusals and exit codes

No refusal of its own; exits with `SUCCESS` (0).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`platform` shows `darwin` and the architecture. For system details, use `system`.

#### Examples

```bash
{{bin}} about   # version, executable and credits
```

```bash
{{bin}} about --json   # full identity for an agent
```

```bash
{{bin}} about --json | jq -r '.data.executable'   # path of the binary in use
```

```bash
{{bin}} about --json | jq -r '.data.version'   # version to compare with the release
```

```bash
{{bin}} about | grep -i credit -A 10   # only the credits
```

### `{{bin}} config`

Groups the preferences in `~/.setupvibe/settings.json` and the answers file for another machine.

#### Syntax

```bash
{{bin}} config <list|get|set|unset|path|schema|export|import> [args]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand.

#### Persistent effects

`set`, `unset` and `import` write `settings.json` with mode 0600; `export` writes the requested file.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2). Invalid JSON in `settings.json`: `CONFIG` (3). Read or write failure: `PERMISSION` (7). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Secrets do not go into `settings.json`; use `credentials`. Keys use dot notation and are listed in [configuration.md](configuration.md).

#### Examples

```bash
{{bin}} config list   # every key with its effective value
```

```bash
{{bin}} config get tui.theme   # value of one key
```

```bash
{{bin}} config set tui.language en   # writes a preference
```

```bash
{{bin}} config export setupvibe.json   # writes the selection for another Mac
```

```bash
{{bin}} config import setupvibe.json --dry-run   # checks the file before installing
```

### `{{bin}} config list`

Lists every key with its effective value, merging the file and the defaults.

#### Syntax

```bash
{{bin}} config list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: the file path and a `key value` table. With `--json`, `data` holds `file`, `exists` and `values`.

#### Persistent effects

None. It does not create the file.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

 Invalid JSON in `settings.json`: `CONFIG` (3). Read or write failure: `PERMISSION` (7). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `ls` alias has the same effect. `exists` tells whether the file has been created.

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
{{bin}} config ls --json | jq '.data.exists'   # checks whether settings.json exists
```

### `{{bin}} config get`

Shows the effective value of a key.

#### Syntax

```bash
{{bin}} config get <key> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation, such as `output.format`. |

##### Options

None.

#### Output

Text: the value; strings without quotes, numbers, booleans and objects as JSON. With `--json`, `data` holds `key` and `value`.

#### Persistent effects

None.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Missing key: `CONFIG` (3), with the hint to use `config schema`. Invalid JSON in `settings.json`: `CONFIG` (3). Read or write failure: `PERMISSION` (7). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It returns the default when the key is not stored, without telling one from the other.

#### Examples

```bash
{{bin}} config get output.format   # effective output format
```

```bash
{{bin}} config get tui.theme   # TUI palette
```

```bash
{{bin}} config get tui.initialTab --json   # key and value as JSON
```

```bash
{{bin}} config get shell.agentAliases   # checks the agent aliases
```

```bash
{{bin}} config get telemetry.enabled   # checks telemetry
```

### `{{bin}} config set`

Writes a value to `settings.json`, converted by the schema type.

#### Syntax

```bash
{{bin}} config set <key> <value> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |
| `value` | – | text | – | yes | R, M, W, WS, O, L, S | Value as text. Booleans accept true/false, yes/no, 1/0 and on/off. |

##### Options

None.

#### Output

Text: the confirmation with the converted value and a warning when the key is outside the schema. With `--json`, `data` holds `key`, `value`, `file` and `unknownKey`.

#### Persistent effects

Creates or updates `settings.json` with mode 0600. A key outside the schema is stored as text.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

A value outside the type or the accepted list: `CONFIG` (3). Invalid JSON in `settings.json`: `CONFIG` (3). Read or write failure: `PERMISSION` (7). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

After changing `shell.agentAliases`, run `shell apply`. `output.format json` changes the default format of every command.

#### Examples

```bash
{{bin}} config set output.format json   # starts using JSON by default
```

```bash
{{bin}} config set output.colors false   # turns colors off in text
```

```bash
{{bin}} config set tui.theme day   # changes the TUI palette
```

```bash
{{bin}} config set tui.initialTab doctor   # the TUI starts opening on Doctor
```

```bash
{{bin}} config set shell.agentAliases false --json   # drops the agent aliases on the next shell apply
```

### `{{bin}} config unset`

Removes a key from the file; it falls back to its default, when there is one.

#### Syntax

```bash
{{bin}} config unset <key> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |

##### Options

None.

#### Output

Text: the confirmation or a notice that the key was not stored. With `--json`, `data` holds `key` and `removed`.

#### Persistent effects

Rewrites `settings.json` only when something is removed.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

 Invalid JSON in `settings.json`: `CONFIG` (3). Read or write failure: `PERMISSION` (7). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `rm` alias has the same effect. A missing key is not an error: it exits with 0 and `removed: false`.

#### Examples

```bash
{{bin}} config unset telemetry.enabled   # returns to the default
```

```bash
{{bin}} config unset output.format   # returns to text by default
```

```bash
{{bin}} config unset tui.theme --json   # confirms the removal as JSON
```

```bash
{{bin}} config unset tui.initialTab   # the TUI opens on Home again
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

Text: a table with `Directory`, `settings.json`, `credentials.json` and `master.key`. With `--json`, `data` holds `base`, `settings`, `credentials` and `masterKey`.

#### Persistent effects

None. It does not create the folder.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

No refusal of its own.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

With `SETUPVIBE_HOME`, the paths point to the alternative folder.

#### Examples

```bash
{{bin}} config path   # state folder and files
```

```bash
{{bin}} config path --json   # paths for a script
```

```bash
SETUPVIBE_HOME=/tmp/sv {{bin}} config path   # checks the alternative folder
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

Text: a table with key, description, type and default. With `--json`, `data.keys`, each with `key`, `type`, `default`, `description` and `values` when it is an enum.

#### Persistent effects

None.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

No refusal of its own.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`tui.initialTab` accepts `wsl` and `qemu`, which open Home on macOS.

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
{{bin}} config schema | grep enum   # keys with a closed list
```

### `{{bin}} config export`

Writes the selection and identity to an answers file for `config import` and `auto --config`.

#### Syntax

```bash
{{bin}} config export [file] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | stdout | no | R, M, W, O, L, S | Output file. Without it, the JSON goes to stdout. |

##### Options

None.

#### Output

Without a file, the answers JSON. With a file, the confirmation with the item count. `data` holds `schemaVersion`, `edition`, `user` and `git` when present, `profile`, `only` and `timezone` when present.

#### Persistent effects

Creates the requested file. It does not change the machine.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Failure writing the file: `GENERIC_ERROR` (1) with the reason.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The file carries no secrets. `profile` comes out as `none` and `only` holds the selection IDs.

#### Examples

```bash
{{bin}} config export   # JSON on stdout
```

```bash
{{bin}} config export setupvibe.json   # writes the answers file
```

```bash
{{bin}} config export setupvibe.json --json   # confirmation as JSON
```

```bash
{{bin}} config export | jq '.only'   # selection IDs
```

```bash
{{bin}} config export ~/Desktop/mac.json && scp ~/Desktop/mac.json outro-mac:   # takes the selection to another Mac
```

### `{{bin}} config import`

Installs the items and the Git identity of a file exported on another machine.

#### Syntax

```bash
{{bin}} config import <file> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | – | yes | R, M, W, O, L, S | Answers file from `config export`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without changing the machine. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Confirms the firewall, fail2ban and SSH changes of the security module. Accepted by the parser. No effect on macOS, which has no such module. |

#### Output

Text: each step and, in a real run, the log path. With `--json`, `data` holds `dryRun`, `items`, `skipped`, `log`, `results` and `checks` when a check fails.

#### Persistent effects

Installs the items from the file, writes the identity with `git config --global` and updates `selection.json`.

#### Permissions

A regular account with `init` completed. Uses sudo when the method needs it.

#### Refusals and exit codes

Invalid JSON or a file carrying a secret: `USAGE` (2). No `init`: `CONFIG` (3). A failed step: `PARTIAL` (10). A system the inventory does not recognize: `UNSUPPORTED_SYSTEM` (11). sudo asking for a password with no terminal: `SUDO_PASSWORD` (13).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Fields `tailscaleAuthKey`, `ghToken`, `token` or `swarmToken` are refused. IDs missing from the macOS inventory go to `skipped`.

#### Examples

```bash
{{bin}} config import setupvibe.json --dry-run   # checks the file without installing
```

```bash
{{bin}} config import setupvibe.json   # installs the file's selection
```

```bash
{{bin}} config import setupvibe.json --json   # result as JSON
```

```bash
{{bin}} config import setupvibe.json --confirm-security --dry-run   # accepted option, no effect on macOS
```

```bash
{{bin}} config import ~/Desktop/mac.json --dry-run --json   # JSON plan of a file on the Desktop folder
```

### `{{bin}} credentials`

Groups the secret vault encrypted with AES-256-GCM in `~/.setupvibe/credentials.json`.

#### Syntax

```bash
{{bin}} credentials <set|get|list|remove|status|clear|rotate-key> [args]
```

#### Arguments and options

A group with no action of its own. Without a subcommand it prints the help and exits with `USAGE` (2); with `--json`, the help comes in the error envelope.

##### Positional arguments

None.

##### Options

None.

#### Output

Depends on the subcommand. None returns the full value without `--reveal`.

#### Persistent effects

Writes `credentials.json` and `master.key` with mode 0600.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Missing or invalid subcommand: `USAGE` (2). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `cred` alias has the same effect. The key comes from `SETUPVIBE_MASTER_KEY` or `master.key`; the macOS Keychain is not used.

#### Examples

```bash
{{bin}} credentials status   # file, key source and count
```

```bash
{{bin}} credentials list   # saved names
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin   # saves a credential through the pipe
```

```bash
{{bin}} credentials get tailscale.authkey   # masked value
```

```bash
{{bin}} cred list --json   # alias with JSON output
```

### `{{bin}} credentials set`

Saves or replaces a credential; the value is read without echo or from stdin.

#### Syntax

```bash
{{bin}} credentials set <name> [--stdin]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential name: lower-case letters, digits, dot, hyphen and underscore, such as `tailscale.authkey`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Reads the value from the first stdin line, even on a terminal. |

#### Output

Text: the confirmation with the vault path. With `--json`, `data` holds `name`, `file` and `saved`.

#### Persistent effects

Creates or updates `credentials.json`; creates `master.key` on the first write when there is no key in the environment.

#### Permissions

A terminal to type without echo; without one or with `--stdin`, reads the first stdin line.

#### Refusals and exit codes

Invalid name or empty value: `USAGE` (2). Failure preparing the vault folder: `CONFIG` (3). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It does not take the value as an argument, to keep it out of the history. One credential per run.

#### Examples

```bash
{{bin}} credentials set tailscale.authkey   # types the value without echo
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin   # value through the pipe
```

```bash
pbpaste | {{bin}} credentials set openai.api_key --stdin   # value from the macOS clipboard
```

```bash
{{bin}} credentials set github.token --stdin < token.txt   # value from a file
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin --json   # confirmation as JSON
```

### `{{bin}} credentials get`

Shows a masked credential; `--reveal` shows the full value.

#### Syntax

```bash
{{bin}} credentials get <name> [--reveal] [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Prints the full value. In `--json`, the field becomes `value`. |

#### Output

Without `--reveal`, the text with the mask and `data` with `name`, `masked` and `length`. With `--reveal`, the value and `data` with `name` and `value`.

#### Persistent effects

None.

#### Permissions

A regular account. With `--reveal`, the value shows on the terminal and in the output history.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Missing credential: `CREDENTIALS` (4). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

No option to copy to the clipboard; pipe to `pbcopy`.

#### Examples

```bash
{{bin}} credentials get tailscale.authkey   # masked value
```

```bash
{{bin}} credentials get tailscale.authkey --json   # mask and length as JSON
```

```bash
{{bin}} credentials get openai.api_key --reveal   # full value on the terminal
```

```bash
{{bin}} credentials get openai.api_key --reveal --json | jq -r '.data.value' | pbcopy   # copies the value without showing it
```

```bash
{{bin}} credentials get github.token || echo ausente   # handles the absence in a script
```

### `{{bin}} credentials list`

Lists the saved names, without values.

#### Syntax

```bash
{{bin}} credentials list [--json]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: one name per line or the empty vault notice. With `--json`, `data` holds `count` and `names`.

#### Persistent effects

None.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

 Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `ls` alias has the same effect. A missing vault returns an empty list and 0.

#### Examples

```bash
{{bin}} credentials list   # saved names
```

```bash
{{bin}} credentials list --json   # count and names
```

```bash
{{bin}} credentials ls   # ls alias
```

```bash
{{bin}} credentials list --json | jq -r '.data.names[]'   # one name per line
```

```bash
{{bin}} credentials list | grep tailscale   # looks for a name
```

### `{{bin}} credentials remove`

Removes a credential from the vault.

#### Syntax

```bash
{{bin}} credentials remove <name> [--json]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential name. |

##### Options

None.

#### Output

Text: the confirmation or a notice that the credential did not exist. With `--json`, `data` holds `name` and `removed`.

#### Persistent effects

Rewrites `credentials.json` without the credential.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Failure preparing the vault folder: `CONFIG` (3). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The `rm` alias has the same effect. A missing name exits with 0 and `removed: false`.

#### Examples

```bash
{{bin}} credentials remove tailscale.authkey   # removes the auth key
```

```bash
{{bin}} credentials remove openai.api_key --json   # confirmation as JSON
```

```bash
{{bin}} credentials rm github.token   # rm alias
```

```bash
{{bin}} credentials remove nao.existe --json   # a missing name returns removed: false and exits with 0
```

```bash
{{bin}} credentials remove tailscale.authkey && {{bin}} credentials list   # removes and checks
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

Text: a table with `File`, `Cipher`, `Master key` and `Credentials`, followed by the names. With `--json`, `data` holds `file`, `exists`, `masterKeySource`, `count`, `names`, `masterKeyVariable` and `algorithm`.

#### Persistent effects

None.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

No refusal of its own. An unreadable vault shows as an empty list, without deleting anything.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`masterKeySource` is `env`, `file` or `none`. It does not decrypt the values.

#### Examples

```bash
{{bin}} credentials status   # file, cipher and key
```

```bash
{{bin}} credentials status --json   # full status as JSON
```

```bash
{{bin}} credentials status --json | jq -r '.data.masterKeySource'   # master key source
```

```bash
SETUPVIBE_MASTER_KEY=$(openssl rand -hex 32) {{bin}} credentials status   # checks the key from the environment
```

```bash
{{bin}} credentials status --json | jq '.data.count'   # number of credentials
```

### `{{bin}} credentials clear`

Deletes `credentials.json` entirely and keeps `master.key`.

#### Syntax

```bash
{{bin}} credentials clear [--yes]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | without interactive confirmation | R, M, W, WS, O, L, S | Skips the confirmation. |

#### Output

Text: the confirmation or a notice that there was no vault. With `--json`, `data` holds `file` and `deleted`.

#### Persistent effects

Deletes the encrypted vault. The master key and the other files stay.

#### Permissions

On a terminal, asks for confirmation. Without one and without `--yes`, treats the answer as negative.

#### Refusals and exit codes

A negative answer or no `--yes` outside a terminal: `INTERRUPTED` (130). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

It cannot be undone; export the values first if you need them.

#### Examples

```bash
{{bin}} credentials clear   # asks for confirmation
```

```bash
{{bin}} credentials clear --yes   # deletes without asking
```

```bash
{{bin}} credentials clear -y --json   # confirmation as JSON
```

```bash
{{bin}} credentials clear --yes && {{bin}} credentials status   # deletes and checks
```

```bash
{{bin}} credentials list && {{bin}} credentials clear   # reviews the names before deleting
```

### `{{bin}} credentials rotate-key`

Re-encrypts the vault with a new master key and writes `master.key` with mode 0600.

#### Syntax

```bash
{{bin}} credentials rotate-key [--from-env]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Uses `SETUPVIBE_MASTER_KEY` (64 hex characters) as the new key and reads the current one from `master.key`. |

#### Output

Text: the confirmation. With `--json`, `data` holds `rotated` and `source` (`env` or `file`).

#### Persistent effects

Replaces `master.key` and re-encrypts `credentials.json`.

#### Permissions

None beyond a regular account.

#### Refusals and exit codes

Missing vault, or a missing or malformed variable: `CREDENTIALS` (4). Unreadable vault or wrong master key: `CREDENTIALS` (4). No file system permission: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). File removed during access: `NOT_FOUND` (6).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Without `--from-env`, the new key is random; remove the old variable from the shell. On failure, the original vault stays.

#### Examples

```bash
{{bin}} credentials rotate-key   # new random key
```

```bash
SETUPVIBE_MASTER_KEY=$(openssl rand -hex 32) {{bin}} credentials rotate-key --from-env   # new key from the environment
```

```bash
{{bin}} credentials rotate-key --json   # key source as JSON
```

```bash
{{bin}} credentials rotate-key && {{bin}} credentials status   # rotates and checks
```

```bash
{{bin}} credentials rotate-key && {{bin}} credentials list   # checks that names stay readable
```

### `{{bin}} mcp`

Starts the Model Context Protocol server over stdio, with the macOS edition's tools, resources and prompts.

#### Syntax

```bash
{{bin}} mcp [--list [--http]]
{{bin}} mcp install [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | R, M, W, WS, O, L, S | Lists tools, resources and prompts and exits, without starting the server. |
| `--http` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only with `--list`: includes the tools the MCP over HTTP of the service adds (statistics and, marked `(requires docker)`, Docker). |

#### Output

With `--list`, the text with `Tools`, `Resources` and `Prompts`; with `--json`, `data` holds `name`, `version`, `tools`, `resources` and `prompts`. Without `--list`, the process speaks JSON-RPC on stdin and stdout until the client closes.

#### Persistent effects

None on start. Tools write what the equivalent commands write.

#### Permissions

Those of the binary. It runs on any system, because it skips the startup check; the edition tools refuse outside a Mac.

#### Refusals and exit codes

`--http` without `--list`: `USAGE` (2); the MCP over HTTP runs inside the service (`service mcp-url --rotate`).

Failure to start or lost transport: `MCP` (9). A failing tool returns a JSON-RPC error without bringing the server down.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

Nothing but JSON-RPC goes to stdout. The catalog is in [mcp.md](mcp.md). No tool returns a credential value.

#### Examples

```bash
{{bin}} mcp --list --http   # catalog of the MCP over HTTP of the service
```

```bash
{{bin}} mcp --list   # the edition catalog
```

```bash
{{bin}} mcp --list --json   # catalog as JSON
```

```bash
{{bin}} mcp   # starts the server over stdio
```

```bash
{{bin}} mcp --list --json | jq -r '.data.tools[].name'   # only the tool names
```

```bash
claude mcp add --scope user setupvibe -- {{bin}} mcp   # registers it in Claude Code by hand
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

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the plan without changing the machine. |

#### Output

Text: each configured agent, the skipped ones and the log path. With `--json`, `data` holds `dryRun`, `skipped` and `steps` in the plan; `log` and `results` in a real run.

#### Persistent effects

Claude Code: `claude mcp add --scope user`. Codex: `codex mcp add`. OpenCode: the `mcp.setupvibe` block in `~/.config/opencode/opencode.json`, with a backup before the first change.

The registered command is this executable followed by the active edition and `mcp`, such as `setupvibe macos mcp`, so the agent uses this edition even without a saved edition.

#### Permissions

Write access to the agent files. No TTY required.

#### Refusals and exit codes

A failed step: `PARTIAL` (10).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

An agent that is not installed is skipped. Antigravity is not part of this setup. It does not install the agents; use `install` for that.

#### Examples

```bash
{{bin}} mcp install --dry-run   # shows what would be configured
```

```bash
{{bin}} mcp install   # configures the agents found
```

```bash
{{bin}} mcp install --json   # result as JSON
```

```bash
{{bin}} install claude-code && {{bin}} mcp install   # installs Claude Code and registers the server
```

```bash
{{bin}} mcp install && claude mcp get setupvibe   # configures and checks in Claude Code
```

### `{{bin}} docs`

Prints the embedded documentation, whole or by topic. It has the same effect as `--skill`.

#### Syntax

```bash
{{bin}} docs [topic] [--lang <language>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | R, M, W, WS, O, L, S | Desired topic. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | no | R, M, W, WS, O, L, S | Documentation language; follows `SETUPVIBE_LANG`, then `LANG`. |

#### Output

Text: the Markdown. With `--json`, `data` holds `topic` (`all` without an argument) and `markdown`.

#### Persistent effects

None.

#### Permissions

A regular account. It runs on any system.

#### Refusals and exit codes

A topic or language outside the list: `USAGE` (2).

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

`inventory` generates the macOS inventory list; `reference` holds only the registry reference. The embedded text matches the binary version.

#### Examples

```bash
{{bin}} docs   # the whole documentation
```

```bash
{{bin}} docs cli   # command reference
```

```bash
{{bin}} docs inventory --lang en   # inventory in English
```

```bash
{{bin}} docs troubleshooting   # diagnostics guide
```

```bash
{{bin}} docs mcp --json | jq -r '.data.markdown'   # MCP Markdown for an agent
```

### `{{bin}} doctor`

Checks the native macOS kit, the environment and the Tailscale session. With `--fix`, repairs the units that have a repair.

#### Syntax

```bash
{{bin}} doctor [--fix] [--allow-elevation] [--non-interactive] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | With `--fix`, only shows the repair plan. |
| `--non-interactive` | – | flag | `false` | no | M, W | Opens no dialogs, such as the `xcode-select --install` window. |
| `--allow-elevation` | – | flag | `false` | no | M, W | With `--fix`, allows the repairs that use sudo: Command Line Tools, Homebrew and Tailscale. |
| `--fix` | – | flag | `false` | no | R, M, W, O, L, S | Applies the supported repairs and checks again. |

#### Output

The same format as `init`, with `action: "doctor"`: one line per unit with `✓` or `·`, the detail and the action. With `--json`, `data` holds `code`, `provider: "native"`, `target`, `dryRun`, `ready`, `items`, `steps`, `findings` and `nextAction`.

#### Persistent effects

On every run, it re-checks the items marked as `fail` and writes `ok` in `selection.json` when an item passes again. Without `--fix`, nothing beyond that. With `--fix`, the same repairs as `init` under the `run.lock` lock, and writes `nativeHost` in `config.json`.

#### Permissions

A regular account. System repairs need `--allow-elevation` and sudo.

#### Refusals and exit codes

Without `--fix`, a pending unit makes the command exit with its code or with `PARTIAL` (10). `--fix` without `--allow-elevation` on a system step, or sudo asking for a password with no terminal: `SUDO_PASSWORD` (13). Another run holding the lock: `LOCKED` (30). The registry also declares `CONFIG` (3), `NETWORK_OR_API` (5), `NOT_FOUND` (6) and `REBOOT_PENDING` (20); in this version, download failures show up as a pending unit with `PARTIAL` (10) and macOS never asks for a restart.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside macOS 12 or later on Intel or Apple Silicon, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The CLI `doctor` and the MCP `doctor` tool use the native units. The TUI Doctor screen and the `health` tool show the shared findings, the same as the Linux edition. In the TUI, `f` asks for confirmation: the first press shows the elevation notice and the second runs `doctor --fix --allow-elevation`; any other key cancels. The Tailscale session has no automatic repair.

#### Examples

```bash
{{bin}} doctor   # checks the kit without changing anything
```

```bash
{{bin}} doctor --fix   # repairs mise, Starship and the Zsh profile
```

```bash
{{bin}} doctor --fix --allow-elevation   # includes the repairs with sudo
```

```bash
{{bin}} doctor --fix --dry-run   # repair plan
```

```bash
{{bin}} doctor --json --non-interactive   # findings as JSON without dialogs
```

### `{{bin}} completion`

Prints the completion script generated from the registry for bash, zsh, fish or PowerShell.

#### Syntax

```bash
{{bin}} completion <shell>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Target shell. On macOS, the default is `zsh`. |

##### Options

None.

#### Output

Text: the script. With `--json`, `data` holds `shell` and `script`.

#### Persistent effects

None. You decide where to write the script.

#### Permissions

A regular account. It runs on any system.

#### Refusals and exit codes

A shell outside the list: `USAGE` (2).

On every command, `SUCCESS` (0) means success, `GENERIC_ERROR` (1) an unexpected failure and `USAGE` (2) an invalid argument, option or subcommand.

#### Limits

The script completes the active edition's commands, subcommands and options.

#### Examples

```bash
{{bin}} completion zsh > ~/.zfunc/_setupvibe   # writes the zsh function
```

```bash
source <({{bin}} completion zsh)   # loads it in the current session
```

```bash
{{bin}} completion bash > $(brew --prefix)/etc/bash_completion.d/setupvibe   # Homebrew bash
```

```bash
{{bin}} completion fish > ~/.config/fish/completions/setupvibe.fish   # fish
```

```bash
{{bin}} completion powershell --json   # PowerShell script in the envelope
```
