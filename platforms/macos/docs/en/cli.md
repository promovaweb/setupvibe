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
