# CLI

This manual describes every command of the Windows edition: arguments,
options, output, effects, permissions, refusals with exit codes, limits and
examples. The examples run in PowerShell on the Windows host. The reference
generated from the registry, which comes with `--skill cli`, repeats the same
tree in short form.

## Conventions

- `{{bin}} <command> [subcommand] [arguments] [options]`. The first argument,
  `windows`, picks the edition for that run.
- Without an edition on the command line and without a saved one, the binary
  on Windows uses the `windows` edition. A saved edition, shown by
  `setupvibe edition`, wins and is reported on stderr.
- The edition needs a Windows x64 client, build 22621 (Windows 11 22H2) or
  later. On another system, on Windows Server or on an older build, commands
  exit with `UNSUPPORTED_SYSTEM` (11) before reading the options. `edition`,
  `completion`, `docs`, `mcp` without `install`, `--help`, `--skill`
  and `--opencli` work on any system.
- Windows has no root refusal: an elevated PowerShell is accepted. Operations
  that need administrator rights require `--allow-elevation`.
- Options accept `--key value` and `--key=value`. Short flags cannot be
  grouped (`-abc`).
- `--` ends option parsing. In `skill --`, everything after it goes to
  Vercel Skills.
- Global options work in any position, before or after the command.
- Without arguments, in an interactive terminal, the binary opens the TUI.
  Without a TTY, it prints the help and exits with 2.
- Output meant for consumers goes to stdout. Warnings, progress and text-mode
  errors go to stderr.
- Commands that install, repair or remove accept `--dry-run`, which only
  inspects and shows the plan.
- A credential value never goes in an argument: `credentials set` reads it
  from the terminal without echo or from stdin.

## Global options

| Option | Effect |
| --- | --- |
| `-h`, `--help` | Help for the current command. Exit code 0. |
| `-V`, `--version` | Prints `setupvibe <version>`. Exit code 0. |
| `--json` | JSON output with a stable envelope. Errors are JSON too, on stdout. |
| `--skill [topic]` | Embedded documentation, whole or by topic. Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`. |
| `--opencli` | OpenCLI 0.1 description of the edition command tree, as JSON. |
| `--no-color` | Turns ANSI colors off. `NO_COLOR=1` has the same effect. |

The `docs` command accepts the same topics as `--skill` and has `--lang`
to pick the language.

## Text and JSON output

Text is the default when `output.format` in `settings.json` is `text`. With
`--json`, or with `output.format = json`, the output follows this envelope:

```json
{
  "ok": true,
  "command": "setupvibe check",
  "data": { "edition": "windows", "system": "windows", "results": [] }
}
```

On error:

```json
{
  "ok": false,
  "command": "setupvibe",
  "error": {
    "code": 11,
    "name": "UNSUPPORTED_SYSTEM",
    "message": "The windows edition requires a Windows client, not Windows Server.",
    "details": { "edition": "windows" }
  }
}
```

The process exit code equals `error.code`. Read the envelope for the message
and the code for the failure class. The full table is in
[exit-codes.md](exit-codes.md).

The kit commands (`init`, `install`, `auto` and `doctor`) return in
`data` the plan `{ code, edition, system, provider, action, target, dryRun,
ready, items, steps, findings, nextAction }`. Each entry of `findings` holds
`id`, `ok`, `detail` and, when present, `path`, `action`, `changed`
and `code`.

## How to read the command sections

Every command follows the same order: purpose, syntax, the table of arguments
and options, text output and the `data` of the `--json` envelope,
persistent effects, permissions, refusals with exit codes, limits and five
examples. The table uses `–` for what does not apply and `flag` for an
option without a value.

The groups (`edition`, `skill`, `self`, `ssh`, `ssh key`, `config`,
`credentials` and `mcp` with subcommands) print their help and exit with 2
when called without a subcommand, except `edition` and `mcp`, which have
an action of their own.

In the Editions column, R is Remote, M is macOS, W is Windows, WS is WSL, O is
Omarchy, L is Linux and S is Server. It says in which editions the same
parameter exists on the same command. The Default column shows the value or
the source that is read.

## Commands

### `setupvibe edition`

Shows the edition saved for the current user.

#### Syntax

```powershell
setupvibe edition <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

In text, `Saved edition: <edition>` or `No edition saved.` with the way to choose one. In `--json`, `data.edition` holds the edition or `null`. An `edition.json` with a value outside the seven editions, such as the `desktop` of an earlier SetupVibe 2 build, counts as no saved edition.

#### Persistent effects

None. Only reads `~/.setupvibe/edition.json`.

#### Permissions

Read access to the user data folder. Works on any system.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): `edition.json` cannot be read or has an invalid format.

#### Limits

Without a saved edition, commands on Windows use `windows`. The `edition` field of `config.json` records who ran `init`; the preference lives in `edition.json`.

#### Examples

```powershell
setupvibe edition   # saved edition, as text
```

```powershell
setupvibe edition --json   # saved edition as JSON, or null
```

```powershell
setupvibe edition --no-color   # text without ANSI
```

```powershell
setupvibe edition --help   # group help
```

```powershell
setupvibe edition set windows --json   # saves windows and shows the previous one
```

### `setupvibe edition set`

Shows what changes and saves the default edition for the current user.

#### Syntax

```powershell
setupvibe edition set <edition...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition used by the TUI and by commands without a prefix. On Windows, only `windows` and `wsl` pass the host check. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

With `--dry-run`, the command applies the same refusals, answers `data.dryRun: true` and does not write the file.

#### Output

The planned change goes to stderr (`Default edition: <before> → <after>`). In `--json`, `data.previous` and `data.edition`.

#### Persistent effects

Writes `~/.setupvibe/edition.json`.

#### Permissions

Write access to the user data folder. On Windows, an elevated PowerShell may save it too.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): edition outside the list.
- `UNSUPPORTED_SYSTEM` (11): the chosen edition does not run on this host: `remote`, `macos`, `omarchy`, `linux` and `server` on Windows, or `windows` and `wsl` on Windows Server.
- `ROOT` (12): declared for Linux and macOS as root; it does not happen on Windows.

#### Limits

Installed items and system settings stay as they are. The change applies to the next runs without a prefix.

#### Examples

```powershell
setupvibe edition set windows   # native kit as default
```

```powershell
setupvibe edition set wsl   # WSL distributions as default
```

```powershell
setupvibe edition set linux   # refused with 11, points to setupvibe windows
```

```powershell
setupvibe edition set windows --json   # previous and new as JSON
```

```powershell
setupvibe edition set wsl --no-color   # stderr notice without ANSI
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Opens the terminal interface on the Home, with one card per module, including the WSL module.

#### Syntax

```powershell
{{bin}} tui [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl` | `tui.initialTab`, then `overview` | no | R, M, W, WS, O, L, S | Module opened at start. `overview` is the Home; `wsl` opens the host distributions. |

#### Output

The interface takes the terminal until you quit. In `--json`, on close, `data.closed` is `true`.

#### Persistent effects

Changing language, theme, mouse or icons writes `settings.json`. The Inventory and WSL module actions run the CLI and have the effects of the matching commands.

#### Permissions

Needs stdin and stdout on a terminal. Actions inherit the permissions of the commands they run.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): `--tab` value outside the list.
- `NO_TTY` (8): stdin or stdout is not a terminal.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

The Users module on Windows shows only the identity and the checklist; creating accounts and granting sudo is for Linux. Details in [tui.md](tui.md).

#### Examples

```powershell
setupvibe windows   # without arguments, opens the TUI in a terminal
```

```powershell
{{bin}} tui   # opens on the `tui.initialTab` module
```

```powershell
{{bin}} tui --tab wsl   # opens on the WSL distributions
```

```powershell
{{bin}} tui --tab inventory   # opens on the native kit
```

```powershell
{{bin}} tui --tab doctor --no-color   # Doctor without ANSI colors in text
```

### `{{bin}} system`

Shows what SetupVibe detected on this Windows and whether a new version exists.

#### Syntax

```powershell
{{bin}} system [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Skips the new version lookup in `version.json`. |

#### Output

In text, the System and Update sections: edition and modules (`inventory`, `migrate`, `wsl`), system, name (`Windows build <n>`), version, architecture, WSL, headless, public IP, variant, support and SetupVibe 1 traces. In `--json`, `data` holds `edition`, `modules`, the detected fields (`system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`, `variant`, `windowsProduct`, `unsupportedReason`), `update` and `setupvibe1`.

#### Persistent effects

None, apart from the six-hour version check cache in `~/.setupvibe/state/`.

#### Permissions

None beyond reading the Windows registry (`ProductType`).

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Without network, `update.latest` is empty and the command exits with 0. The check uses the channel of `config set channel`; with no channel saved, `beta` on a pre-release version and `stable` on a final version (spec 0043).

#### Examples

```powershell
{{bin}} system   # system and update
```

```powershell
{{bin}} system --json   # detected fields as JSON
```

```powershell
{{bin}} system --no-update-check   # without querying the network
```

```powershell
{{bin}} system --no-update-check --json   # local reading for scripts
```

```powershell
{{bin}} system --no-color   # text without ANSI
```

### `{{bin}} init`

Prepares the current account and checks the native kit units: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript, Tailscale and the Tailscale session.

#### Syntax

```powershell
{{bin}} init [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only inspects the units and shows the plan; writes nothing and takes no lock. |
| `--non-interactive` | – | flag | `false` | no | R, M, W | Runs without dialogs. Without it, in an interactive session, WinGet may raise its own UAC prompt. |
| `--allow-elevation` | – | flag | `false` | no | M, W | Authorizes administrator operations: WinGet, Chocolatey and the `OpenSSH.Client` capability. Without it, those units stay pending with `SUDO_PASSWORD` (13). |
| `--config` `<file>` | – | JSON file path | – | no | R, M, W | Answers with optional `git.name` and `git.email`. When the global Git lacks the value, `init` writes `user.name` and `user.email`. |

#### Output

In text, one line per unit: `✓` ready or `·` pending, the ID and the detail; under a pending one, the action that fixes it. In `--json`, `data` holds the plan described in Text and JSON output: `action` with the command name, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (catalog IDs), `steps` (units that changed or are pending) and `findings`.

#### Persistent effects

With `--dry-run`, none. In a real run, it takes `~/.setupvibe/run.lock`, installs or repairs the pending units, writes `selection.json` and writes `config.json` with `edition`, `system`, `user`, `init` (`done`, `at`, `version`, `system`, `prerequisites`) and `nativeHost`. With `--config`, it may write `user.name` and `user.email` to the global Git.

#### Permissions

Git, Node.js LTS and Tailscale come from WinGet or, without it, from Chocolatey. WinGet needs `--allow-elevation` and, in an interactive session, raises its own UAC; without dialogs it needs an elevated PowerShell of the same user. Chocolatey and the `OpenSSH.Client` capability always need an elevated PowerShell. TypeScript and the Promovaweb CLIs use the npm of the session and need no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): the `--config` file is not valid JSON, holds credentials or has an invalid `git.name` or `git.email`.
- `NETWORK_OR_API` (5): declared for network failures; in this version a WinGet, Chocolatey or npm download failure becomes a pending finding and exits with 10.
- `NOT_FOUND` (6): PowerShell was not found (`powershell.exe` or `pwsh.exe`).
- `PARTIAL` (10): one or more units stayed pending after the repair; the others were applied. Read `nextAction` and `findings`.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `SUDO_PASSWORD` (13): a unit needs administrator rights and `--allow-elevation` is missing, or the session is not elevated when the provider requires it.
- `REBOOT_PENDING` (20): the `OpenSSH.Client` capability asked for a restart; restart Windows and run again as the same user.
- `LOCKED` (30): another SetupVibe run holds `~/.setupvibe/run.lock`.

#### Limits

The `tailscale-session` unit is only ready after you open Tailscale, approve the permissions and sign in to the tailnet; until then `init` exits with 10 and `init.done` stays `false`. An executable that exists but fails is not replaced: its path stays in the finding for you to adopt or fix. WinGet, Chocolatey, the UAC prompt and the restart requested by OpenSSH are only confirmed on a real Windows 11 machine.

#### Examples

```powershell
{{bin}} init --dry-run   # only inspects the kit
```

```powershell
{{bin}} init --allow-elevation   # repairs with UAC when needed
```

```powershell
{{bin}} init --allow-elevation --non-interactive --json   # elevated PowerShell, no dialogs
```

```powershell
{{bin}} init --config respostas.json --dry-run   # preview with the Git identity
```

```powershell
{{bin}} init --non-interactive --dry-run   # preview without opening dialogs
```

### `{{bin}} auto`

Prepares the Windows selection without dialogs: starts from the profile, adds and removes IDs and repairs what is missing.

#### Syntax

```powershell
{{bin}} auto [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Only inspects the units and shows the plan; writes nothing and takes no lock. |
| `--non-interactive` | – | flag | `false` | no | W | Accepted for symmetry with `init`; `auto` already runs without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | W | Authorizes administrator operations: WinGet, Chocolatey and the `OpenSSH.Client` capability. Without it, those units stay pending with `SUDO_PASSWORD` (13). |
| `--config` `<file>` | – | JSON file path | – | no | R, M, W, O, L, S | Answers from `config export`: `profile`, `only`, `exclude` and `git`. A file holding credentials is refused. |
| `--plan` `<file>` | – | file path | – | no | R, M, W, O, L, S | Writes the selection preview as JSON and runs as `--dry-run`. |
| `--profile` `<profile>` | – | `essencial`, `none` | `SETUPVIBE_PROFILE`, then `essencial` | no | R, M, W, O, L, S | `essencial` is the six-item kit; `none` starts empty and uses only `--only`. |
| `--only` `<ids>` | – | comma-separated IDs | `SETUPVIBE_ONLY` | no | R, M, W, O, L, S | Adds catalog items, such as the Promovaweb CLIs, with their dependencies. |
| `--exclude` `<ids>` | – | comma-separated IDs | `SETUPVIBE_EXCLUDE` | no | R, M, W, O, L, S | Removes items from the selection. Removing a dependency of another chosen item is refused. |

#### Output

In text, one line per unit: `✓` ready or `·` pending, the ID and the detail; under a pending one, the action that fixes it. In `--json`, `data` holds the plan described in Text and JSON output: `action` with the command name, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (catalog IDs), `steps` (units that changed or are pending) and `findings`.

#### Persistent effects

With `--dry-run` or `--plan`, only the `--plan` file. In a real run, it takes `~/.setupvibe/run.lock`, repairs the units of the selection and writes `selection.json` and `config.json`. With Tailscale in the selection, it also checks the session. The `init` record of `config.json` only changes when the selection covers the whole kit.

#### Permissions

Git, Node.js LTS and Tailscale come from WinGet or, without it, from Chocolatey. WinGet needs `--allow-elevation` and, in an interactive session, raises its own UAC; without dialogs it needs an elevated PowerShell of the same user. Chocolatey and the `OpenSSH.Client` capability always need an elevated PowerShell. TypeScript and the Promovaweb CLIs use the npm of the session and need no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid option, unknown profile, `--only revios` (or `--config` containing `revios`), or `--exclude` removes a dependency of the selection.
- `CONFIG` (3): the `--config` file is not valid JSON, holds credentials or has an invalid `git.name` or `git.email`.
- `NETWORK_OR_API` (5): declared for network failures; in this version a WinGet, Chocolatey or npm download failure becomes a pending finding and exits with 10.
- `NOT_FOUND` (6): an ID outside the Windows catalog, or PowerShell was not found.
- `PARTIAL` (10): one or more units stayed pending after the repair; the others were applied. Read `nextAction` and `findings`.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options. A catalog item without Windows support (`astrofy`, `ebookfy`, `mvpfy`, `stacksfy`) also exits with 11.
- `SUDO_PASSWORD` (13): a unit needs administrator rights and `--allow-elevation` is missing, or the session is not elevated when the provider requires it.
- `REBOOT_PENDING` (20): the `OpenSSH.Client` capability asked for a restart; restart Windows and run again as the same user.
- `LOCKED` (30): another SetupVibe run holds `~/.setupvibe/run.lock`.

#### Limits

`auto` never picks the `promovaweb` category on its own: the CLIs come in through `--only` or the file. The optional `revios` item is never included in kits (`essencial`) or in `auto`: it only runs by itself through `{{bin}} install revios --dry-run`. Without a Tailscale session, a selection with `tailscale` stays pending and exits with 10. WinGet, Chocolatey, the UAC prompt and the restart requested by OpenSSH are only confirmed on a real Windows 11 machine.

#### Examples

```powershell
{{bin}} auto --dry-run   # preview of the essential kit
```

```powershell
{{bin}} auto --only clickupfy --plan plano.json   # saves the preview with one more CLI
```

```powershell
{{bin}} auto --profile none --only node,typescript --allow-elevation   # only Node.js and TypeScript
```

```powershell
{{bin}} auto --exclude tailscale --allow-elevation --json   # kit without Tailscale, as JSON
```

```powershell
{{bin}} auto --config setupvibe.json --dry-run   # answers exported from another machine
```

### `{{bin}} list`

Lists the native kit and the optional CLIs with the state of each item on this machine.

#### Syntax

```powershell
{{bin}} list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<category>` | – | `system`, `languages`, `network`, `promovaweb` | – | no | R, M, W, O, L, S | Shows one category only. With `promovaweb`, it adds the projects that stay outside Windows. |

#### Output

In text, one line per item: ID, state (`installed`, `failed`, `available` or `unsupported`; for `revios`, `applied`, `downloaded` or `unknown`) and detail. In `--json`, `data.edition` and `data.items`, each with `id`, `category`, `version`, `status`, `default`, `path`, `detail` and, for the CLIs, `package` and `source`; for `revios`, `default` is `false`, `optInOnly` is `true` and `signals` and `officialUrls` are included; with `promovaweb`, also `data.projects`.

#### Persistent effects

None. Runs only the probes (`--version` of each executable).

#### Permissions

None beyond running the programs found on `PATH` and in the installer folders.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

An unknown category returns an empty list, without an error. The list does not download a Promovaweb CLI binary: without the launcher cache, the item shows as pending with the command that completes it.

#### Examples

```powershell
{{bin}} list   # kit and CLIs with their state
```

```powershell
{{bin}} list --category promovaweb --json   # Promovaweb CLIs and projects outside Windows
```

```powershell
{{bin}} list --category system   # PowerShell, OpenSSH and Git
```

```powershell
{{bin}} list --category languages --json   # Node.js and TypeScript as JSON
```

```powershell
{{bin}} list --no-color   # same list, without ANSI
```

### `{{bin}} show`

Shows the sheet of one inventory item: long description, versions, install date, method, program, links, relations and bundles.

#### Syntax

```powershell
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

- `NOT_FOUND` (6): with the hint to run `{{bin}} list`.
- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

The install date comes from the record in `selection.json`; without it, from the last successful event of the item in the logs; without both, it shows as not recorded. `binary` is the path of the program in `PATH`, also searched in the mise folders and in `~/.local/bin`; a configuration item or one without its own program returns `null`.

#### Examples

```powershell
{{bin}} show git   # the whole sheet of the item
```

```powershell
{{bin}} show node --json   # the sheet in JSON for scripts
```

```powershell
{{bin}} show typescript   # versions, method and path of the program
```

```powershell
{{bin}} show tailscale   # what requires the item and the bundles that bring it
```

```powershell
{{bin}} show specsfy --json   # the `installedAt` field in JSON
```

### `{{bin}} install`

Installs or adopts Windows catalog items, with the dependencies of each one.

#### Syntax

```powershell
{{bin}} install <items...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | catalog IDs, one or more | – | yes | R, M, W, O, L, S | `powershell`, `openssh-client`, `git`, `node`, `typescript`, `tailscale`, a Promovaweb CLI (`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`) or the optional `revios` item (always by itself). |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Only inspects the units and shows the plan; writes nothing and takes no lock. With `revios`, shows the full warning and steps without accessing the network. |
| `--non-interactive` | – | flag | `false` | no | W | Runs without dialogs. Without it, in an interactive session, WinGet may raise its own UAC prompt. |
| `--allow-elevation` | – | flag | `false` | no | W | Authorizes administrator operations: WinGet, Chocolatey and the `OpenSSH.Client` capability. Without it, those units stay pending with `SUDO_PASSWORD` (13). |
| `--confirm-revios` `<text>` | – | text (`REVIOS`) | – | no | W | Confirmation typed in capitals (`REVIOS`) to download, check the SHA-256 and open the AME Wizard after reading the `revios` warning. |
| `--playbook-file` `<file>` | – | `.apbx` file path | – | no | W | ReviOS Playbook (`.apbx`) downloaded from the official site, copied and checked against the official release SHA-256 before opening the AME Wizard. |

#### Output

In text, one line per unit: `✓` ready or `·` pending, the ID and the detail; under a pending one, the action that fixes it. In `--json`, `data` holds the plan described in Text and JSON output: `action` with the command name, `target` (`host`, `user`, `arch`, `home`), `ready`, `items` (catalog IDs), `steps` (units that changed or are pending) and `findings`.

For `revios`, `install revios --dry-run` shows the full warning and the four steps (`revios-releases`, `revios-ame`, `revios-playbook`, `revios-open`), with no network request; in `--json`, `data` holds `dryRun`, `item: "revios"`, `warning`, `confirmation`, `steps`, `folder`, `officialUrls`, `edition`, `action` and `items`. With `--confirm-revios REVIOS`, after checking both files and opening the AME Wizard, `data` holds `state: "downloaded"`, `opened: true`, `ameWizard`, `playbook`, `versions` (`ameWizard`, `playbook`), `officialUrls` and `next`.

#### Persistent effects

With `--dry-run`, none. In a real run, it takes `~/.setupvibe/run.lock`, installs the items and their dependencies (`typescript` and the CLIs pull `node`; `openssh-client` pulls `powershell`) and writes `selection.json` and `nativeHost` in `config.json`, without changing the `init` record. TypeScript comes from `npm install --global --ignore-scripts typescript@7.0.2`; a CLI comes from npm at the exact catalog version.

For `revios`, SetupVibe downloads and checks the files into `~/.setupvibe/downloads/revios/` and writes the `revios.json` manifest in that folder (with `--playbook-file`, it copies the `.apbx` into the folder before checking the SHA-256). A file whose hash does not match is deleted. `install revios` never writes `selection.json` or `config.json`.

#### Permissions

Git, Node.js LTS and Tailscale come from WinGet or, without it, from Chocolatey. WinGet needs `--allow-elevation` and, in an interactive session, raises its own UAC; without dialogs it needs an elevated PowerShell of the same user. Chocolatey and the `OpenSSH.Client` capability always need an elevated PowerShell. TypeScript and the Promovaweb CLIs use the npm of the session and need no administrator rights.

For `revios`, the AME Wizard is opened with no arguments. If Windows asks for administrator permission, Explorer opens the same checked file and shows the prompt.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`. For `revios`, SHA-256 mismatch (the invalid file is deleted and nothing is opened) or failure to open the AME Wizard (the checked files stay in the folder).
- `USAGE` (2): no ID given, an invalid option, or for `revios`: missing or wrong `--confirm-revios` (not exact `REVIOS`), `revios` requested alongside other items, or `--playbook-file` without a `.apbx` extension or larger than 400 MB.
- `CONFIG` (3): the `--config` file is not valid JSON, holds credentials or has an invalid `git.name` or `git.email`.
- `NETWORK_OR_API` (5): declared for network failures; in the native kit a WinGet, Chocolatey or npm download failure becomes a pending finding and exits with 10. For `revios`, a network error, GitHub API rate limit or download failure when reading the releases.
- `NOT_FOUND` (6): an ID outside the Windows catalog, PowerShell was not found, or for `revios`: AME Wizard release without a SHA-256 digest, Playbook release without a checkable SHA-256, Playbook release with no direct file on GitHub and no `--playbook-file`, or a missing `--playbook-file`.
- `PARTIAL` (10): one or more units stayed pending after the repair; the others were applied. Read `nextAction` and `findings`.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options. A catalog item without Windows support (`astrofy`, `ebookfy`, `mvpfy`, `stacksfy`) also exits with 11.
- `SUDO_PASSWORD` (13): a unit needs administrator rights and `--allow-elevation` is missing, or the session is not elevated when the provider requires it.
- `REBOOT_PENDING` (20): the `OpenSSH.Client` capability asked for a restart; restart Windows and run again as the same user.
- `LOCKED` (30): another SetupVibe run holds `~/.setupvibe/run.lock`.

Whenever `revios` is blocked, nothing is opened, `error.details` carries `officialUrls` and `opened: false`, and the message shows the official addresses ([revi.cc/revios/download](https://revi.cc/revios/download), [Playbook releases](https://github.com/meetrevision/playbook/releases/latest), [ameliorated.io](https://ameliorated.io/) and [AME Wizard releases](https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest)).

#### Limits

`brandfy`, `companify`, `termfy` and `herdrfy` exit with 6 and the message says where to get them. A package that Chocolatey already registers is not installed again through WinGet.

`revios` only downloads, checks the SHA-256 and opens the AME Wizard; you review and apply the Playbook yourself. SetupVibe cannot undo the change: make a full backup of the computer before applying it. When the Playbook release on GitHub has no direct `.apbx` file (no GitHub asset), SetupVibe does not follow third-party hosts: download the `.apbx` from the official ReviOS page and pass its path in `--playbook-file <file>`, which SetupVibe copies and checks against the SHA-256 published in the release.

WinGet, Chocolatey, the UAC prompt, the restart requested by OpenSSH and the full `revios` flow (live release download and opening the AME Wizard) have not been proven on a real Windows 11 machine yet.

#### Examples

```powershell
{{bin}} install node typescript --dry-run   # preview of Node.js and TypeScript
```

```powershell
{{bin}} install git --allow-elevation   # Git through WinGet, with UAC
```

```powershell
{{bin}} install specsfy   # Promovaweb CLI through npm
```

```powershell
{{bin}} install revios --dry-run   # reads the ReviOS warning and plan without downloading
```

```powershell
{{bin}} install revios --confirm-revios REVIOS   # downloads, checks SHA-256 and opens AME Wizard when a direct asset exists
```

```powershell
{{bin}} install revios --confirm-revios REVIOS --playbook-file ReviOS.apbx   # checks a .apbx downloaded from the official site against the release SHA-256 and opens AME Wizard
```

### `{{bin}} remove`

Refuses removal in the Windows catalog and points to the provider each item came from.

#### Syntax

```powershell
{{bin}} remove [items...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | catalog IDs, zero or more | – | no | R, M, W, O, L, S | IDs you wanted to remove; they come back in `details.items`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, W, L, S | Accepted by the parser; no effect on Windows. |
| `--include-native` | – | flag | `false` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |
| `--force` | – | flag | `false` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |
| `--yes` | `-y` | flag | `false` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Accepted by the parser; the refusal happens in a preview too. |

#### Output

Always an error: in text, `The remove operation is not available in the Windows adapter.` and the next step. For `remove revios`, the message explains that ReviOS changes the operating system and SetupVibe cannot undo it, and tells you to delete `~/.setupvibe/downloads/revios` if you only want to clear the downloaded files. In `--json`, `error.details` holds `edition`, `operation`, `items`, `reason` (`"unsupported-operation"` or `"revios-no-undo"`) and `nextAction`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): does not happen in this edition; the command always refuses.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the operation does not exist in the Windows adapter; for `remove revios`, the refusal explains that ReviOS changes the operating system and cannot be undone by SetupVibe. Remove the other items through their provider (WinGet, Chocolatey, Windows capability or npm) and confirm with `{{bin}} check`. Outside a Windows client, the startup check also exits with 11.

#### Limits

The options come from the `remove` of the shared base and are accepted by the parser, but they do not change the refusal.

#### Examples

```powershell
{{bin}} remove node   # refuses with 11 and points to WinGet
```

```powershell
{{bin}} remove typescript --dry-run   # the preview refuses too
```

```powershell
{{bin}} remove specsfy --json   # reason and next step as JSON
```

```powershell
{{bin}} remove git --yes --force   # inherited options, same refusal
```

```powershell
{{bin}} remove   # without IDs, same refusal
```

### `{{bin}} update`

Refuses updates in the Windows catalog and points to the provider each item came from.

#### Syntax

```powershell
{{bin}} update [items...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | catalog IDs, zero or more | – | no | W | IDs you wanted to update; they come back in `details.items`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Accepted by the parser; the refusal happens in a preview too. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Inherited from Server; no effect on Windows. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE`, then `false` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |
| `--cache-dir` `<dir>` | – | folder | `SETUPVIBE_CACHE_DIR` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |
| `--ca-file` `<file>` | – | PEM file | `SETUPVIBE_CA_FILE` | no | R, M, W, O, L, S | Accepted by the parser; no effect on Windows. |

#### Output

Always an error: `The update operation is not available in the Windows adapter.` and the next step. In `--json`, `error.details` holds `edition`, `operation`, `items`, `reason` and `nextAction`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): does not happen in this edition; the command always refuses.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the operation does not exist in the Windows adapter. Update through the provider (WinGet, Chocolatey, Windows capability or npm) and confirm with `{{bin}} check`.

#### Limits

To follow a new version of a Promovaweb CLI, run `{{bin}} install <id>` after the binary catalog changes.

#### Examples

```powershell
{{bin}} update   # refuses with 11
```

```powershell
{{bin}} update node --dry-run   # the preview refuses too
```

```powershell
{{bin}} update --json   # reason and next step as JSON
```

```powershell
{{bin}} update git tailscale --verbose   # inherited options, same refusal
```

```powershell
{{bin}} update specsfy --no-color   # text without ANSI
```

### `{{bin}} check`

Checks the executable and the version of each chosen item on Windows, without repairing anything.

#### Syntax

```powershell
{{bin}} check [items...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | catalog IDs, zero or more | saved selection, then the `essencial` kit | no | R, M, W, O, L, S | Items to check, with their dependencies. |

##### Options

None.

#### Output

In text, `ok` or `fail`, the ID and the probe output. When `revios` is named explicitly (`{{bin}} check revios`), its row shows `applied`, `downloaded` or `unknown` (never `installed`) and does not count as pending (exit code 0). In `--json`, `data.edition`, `data.system` and `data.results`, each with `id`, `status`, `output`, `path` and `action`; the `revios` row holds `id: "revios"`, `status`, `output`, `signals`, `files`, `officialUrls` and `optInOnly: true`.

#### Persistent effects

None, apart from the status in `selection.json`: a checked item that passes again changes from `fail` to `ok`, and the rest of the file stays as it is. Otherwise, it runs only the probes.

#### Permissions

None beyond running the programs found.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `NOT_FOUND` (6): an ID outside the Windows catalog, or PowerShell was not found.
- `PARTIAL` (10): at least one item failed its probe.
- `UNSUPPORTED_SYSTEM` (11): an item without Windows support, or the host outside support at the startup check.

#### Limits

`check` without arguments never includes `revios`, and does not check the Tailscale session; use `{{bin}} doctor`. In `{{bin}} check revios`, the `applied` state appears only when both documented Playbook signals exist in the Registry (`EditionSubVersion=ReviOS` and `EditionSubManufacturer=MeetRevision` in `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`); without them, it returns `downloaded` (when the `revios.json` manifest and both checked files exist in `~/.setupvibe/downloads/revios`) or `unknown` ("don't know"). Reading the Registry has not been proven on a real Windows 11 machine yet. A Promovaweb CLI without the binary downloaded by the launcher shows as `fail` with the command that completes it.

#### Examples

```powershell
{{bin}} check   # saved selection or essential kit (never includes revios)
```

```powershell
{{bin}} check node typescript --json   # Node.js and TypeScript as JSON
```

```powershell
{{bin}} check openssh-client   # OpenSSH and the PowerShell it depends on
```

```powershell
{{bin}} check specsfy   # one Promovaweb CLI
```

```powershell
{{bin}} check revios --json   # ReviOS state (applied, downloaded or unknown)
```

### `{{bin}} migrate`

Looks for SetupVibe 1 traces on this Windows, records the migration and adopts what is already installed.

#### Syntax

```powershell
{{bin}} migrate [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, L, S | Shows the plan without writing anything. |
| `--remove-legacy` `<items>` | – | `go`, `rbenv`, `npm-global`, `nodesource` or `all`, comma-separated | – | no | R, M, W, L, S | SetupVibe 1 duplicates to remove without a terminal. They are Linux paths; on Windows there is usually nothing to remove. |

#### Output

Without traces, `No SetupVibe 1 traces on this machine. Nothing to migrate.` and `data.migrated: false`. With traces, the plan as text; in `--json`, `data` holds `v1` (with `windowsState`, the `desktop.ps1` files found), `moved`, `removeLegacy`, `keptLegacy`, `steps` and, in a real run, `results` and `log`.

#### Persistent effects

With `--dry-run`, none. In a real run, it writes `migratedFromV1` to `config.json` and, with `init` complete, adds to the selection what already passes its check. The `desktop.ps1` state files in `%ProgramData%\SetupVibe\` and `~/.setupvibe/windows-utilities.json` are detected and kept.

#### Permissions

Write access to the user data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): unknown ID in `--remove-legacy`.
- `PARTIAL` (10): part of the steps failed; the others were applied.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `SUDO_PASSWORD` (13): a removal step needs `sudo` without a terminal; it only happens with Linux duplicates.

#### Limits

On Windows, `migrate` does not convert `desktop.ps1` files: to remove what it installed, use the `-Uninstall` mode of `desktop.ps1` itself. Converting `.zshrc` and `.tmux.conf` only runs on the Unix editions.

#### Examples

```powershell
{{bin}} migrate --dry-run   # looks for traces without writing
```

```powershell
{{bin}} migrate   # records the migration
```

```powershell
{{bin}} migrate --json --dry-run   # traces and plan as JSON
```

```powershell
{{bin}} migrate --remove-legacy all --dry-run   # lists the duplicates that would go
```

```powershell
{{bin}} migrate --remove-legacy npm-global   # removes one duplicate only, when present
```

### `{{bin}} upgrade`

Replaces this binary with the newest release of the channel, checked against `SHA256SUMS` and, with cosign installed, against the Sigstore signature.

#### Syntax

```powershell
{{bin}} upgrade [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only reports whether a new version exists. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` in `config.json`, then `stable` | no | R, M, W, WS, O, L, S | Release channel to query. |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the upgrade plan (`SEMVER` version, asset and `SHA256SUMS` check) without downloading or replacing the binary. |

#### Output

In text, the current and the new version, or `is the latest <channel> release`. In `--json`, `data` holds `current`, `latest` and, on replacement, `upgraded`, `path` and `signature` (`verified` or `skipped`).

#### Persistent effects

Downloads `setupvibe-windows-x64.exe`, checks its SHA-256 and replaces the running executable, by default `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`.

#### Permissions

Write access to the executable folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): the binary runs from source, or an invalid option.
- `NETWORK_OR_API` (5): `version.json`, the binary, `SHA256SUMS` or the signature do not match or do not respond.
- `PERMISSION` (7): the executable could not be replaced.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Replacing the running `.exe` is only confirmed on a real Windows machine. Without cosign, only the SHA-256 is checked.

#### Examples

```powershell
{{bin}} upgrade --check   # only reports a new version
```

```powershell
{{bin}} upgrade   # replaces with stable
```

```powershell
{{bin}} upgrade --channel beta   # replaces with beta
```

```powershell
{{bin}} upgrade --check --channel beta --json   # queries beta as JSON
```

```powershell
{{bin}} upgrade --json   # replacement result as JSON
```

### `{{bin}} skill`

Groups the management of catalog skills by agent and scope. After `--`, it forwards the arguments to Vercel Skills.

#### Syntax

```powershell
{{bin}} skill <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

With `skill -- <arguments>`, the Vercel Skills output; in `--json`, `data.exitCode` and `data.output`.

#### Persistent effects

Those of the subcommand or of Vercel Skills.

#### Permissions

Write access to the project or user folder. Fetching a skill uses the native Node.js (`node npx-cli.js`), without going through `cmd.exe`. Needs no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand and no `--`; prints the help.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.
- `PARTIAL` (10): not declared on the group: Vercel Skills called through `--` exited with an error.

#### Limits

The passthrough runs `skills@<version>` through the npx of the native Node.js and needs `{{bin}} install node`.

#### Examples

```powershell
{{bin}} skill list   # catalog skills for Codex
```

```powershell
{{bin}} skill install promovaweb --dry-run   # group preview
```

```powershell
{{bin}} skill -- list   # forwards `list` to Vercel Skills
```

```powershell
{{bin}} skill -- add promovaweb/herdrfy -g -a claude-code   # installs through Vercel Skills
```

```powershell
{{bin}} skill --help   # group help
```

### `{{bin}} skill list`

Lists catalog skills with revision, state and destination for the agent and scope.

#### Syntax

```powershell
{{bin}} skill list [id...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | skill or group ID, optional | the whole catalog | no | R, M, W, O | Catalog skill (`herdrfy`, `specsfy-setup`, `designfy` and others) or the `promovaweb` or `recommended` group. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. `claude-code` writes to `.claude/skills/`; the other three share `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` uses the current folder; `user` uses the user folder, or `CLAUDE_CONFIG_DIR` for Claude Code. |

#### Output

In text, one line per skill with state and destination. In `--json`, the list with `id`, `group`, `status`, `owners`, `changes`, `effect` and the npx `argv` of each skill.

#### Persistent effects

None.

#### Permissions

Read access to the project or user folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid agent or scope.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` is not absolute or the catalog entry is invalid.
- `NOT_FOUND` (6): ID outside the catalog.
- `PERMISSION` (7): no permission to read the destination.
- `PARTIAL` (10): part of the readings failed.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Does not need Node.js.

#### Examples

```powershell
{{bin}} skill list   # catalog for Codex in the project
```

```powershell
{{bin}} skill list herdrfy --json   # one skill as JSON
```

```powershell
{{bin}} skill list --agent claude-code   # Claude Code destinations
```

```powershell
{{bin}} skill list promovaweb --scope user   # group in the user folder
```

```powershell
{{bin}} skill list recommended --agent antigravity-cli   # recommended group for Antigravity
```

### `{{bin}} skill install`

Installs a catalog skill or group for the agent and scope, at the pinned revision.

#### Syntax

```powershell
{{bin}} skill install <id...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | skill or group ID | – | yes | R, M, W, O | Catalog skill (`herdrfy`, `specsfy-setup`, `designfy` and others) or the `promovaweb` or `recommended` group. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. `claude-code` writes to `.claude/skills/`; the other three share `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` uses the current folder; `user` uses the user folder, or `CLAUDE_CONFIG_DIR` for Claude Code. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows the plan, with the npx command, without downloading or writing. |

#### Output

In text, one line per skill with state and destination. In `--json`, the list with `id`, `group`, `status`, `owners`, `changes`, `effect` and the npx `argv` of each skill.

#### Persistent effects

Writes the skill to `.agents/skills/<id>` or `.claude/skills/<id>` and the receipt to `~/.setupvibe/ecosystem/skills/`.

#### Permissions

Write access to the project or user folder. Fetching a skill uses the native Node.js (`node npx-cli.js`), without going through `cmd.exe`. Needs no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid agent or scope, or a missing ID.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` is not absolute, the catalog entry is invalid, or the copy at the destination was changed outside SetupVibe and was kept.
- `NETWORK_OR_API` (5): Vercel Skills could not fetch the skill.
- `NOT_FOUND` (6): ID outside the catalog, or Node.js and npx missing (`{{bin}} install node`).
- `PERMISSION` (7): no permission to write at the destination.
- `PARTIAL` (10): part of a group's skills failed; the others were applied.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `ROOT` (12): declared by the shared skills command; it does not happen on Windows.
- `DISK_SPACE` (14): declared by the shared skills command; this version does not return it on Windows.
- `LOCKED` (30): declared by the shared skills command; this version does not return it on Windows.

#### Limits

The download through the native npx is only confirmed on a real Windows 11 machine. A copy changed by hand is kept and the command exits with 3.

#### Examples

```powershell
{{bin}} skill install herdrfy --dry-run   # preview of one skill
```

```powershell
{{bin}} skill install promovaweb   # Promovaweb group for Codex
```

```powershell
{{bin}} skill install herdrfy --agent claude-code --scope user   # Claude Code in the user folder
```

```powershell
{{bin}} skill install recommended --agent opencode --json   # recommended group as JSON
```

```powershell
{{bin}} skill install designfy --agent antigravity-cli   # one skill for Antigravity
```

### `{{bin}} skill update`

Updates the managed skills of the scope to the catalog revision.

#### Syntax

```powershell
{{bin}} skill update [id...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | skill or group ID, optional | the whole catalog | no | R, M, W, O | Catalog skill (`herdrfy`, `specsfy-setup`, `designfy` and others) or the `promovaweb` or `recommended` group. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. `claude-code` writes to `.claude/skills/`; the other three share `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` uses the current folder; `user` uses the user folder, or `CLAUDE_CONFIG_DIR` for Claude Code. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows the plan, with the npx command, without downloading or writing. |

#### Output

In text, one line per skill with state and destination. In `--json`, the list with `id`, `group`, `status`, `owners`, `changes`, `effect` and the npx `argv` of each skill.

#### Persistent effects

Rewrites the skills whose revision changed and their receipts.

#### Permissions

Write access to the project or user folder. Fetching a skill uses the native Node.js (`node npx-cli.js`), without going through `cmd.exe`. Needs no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid agent or scope, or a missing ID.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` is not absolute, the catalog entry is invalid, or the copy at the destination was changed outside SetupVibe and was kept.
- `NETWORK_OR_API` (5): Vercel Skills could not fetch the skill.
- `NOT_FOUND` (6): ID outside the catalog, a skill not installed yet, or Node.js and npx missing.
- `PERMISSION` (7): no permission to write at the destination.
- `PARTIAL` (10): part of a group's skills failed; the others were applied.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `ROOT` (12): declared by the shared skills command; it does not happen on Windows.
- `DISK_SPACE` (14): declared by the shared skills command; this version does not return it on Windows.
- `LOCKED` (30): declared by the shared skills command; this version does not return it on Windows.

#### Limits

The download through the native npx is only confirmed on a real Windows 11 machine. A copy changed by hand is kept and the command exits with 3.

#### Examples

```powershell
{{bin}} skill update --dry-run   # what changes in the project
```

```powershell
{{bin}} skill update   # updates the Codex ones in the project
```

```powershell
{{bin}} skill update herdrfy --agent claude-code   # one Claude Code skill
```

```powershell
{{bin}} skill update --scope user --json   # user folder, as JSON
```

```powershell
{{bin}} skill update promovaweb --agent opencode --dry-run   # group preview in OpenCode
```

### `{{bin}} skill remove`

Removes the skill or group managed by SetupVibe at the agent destination.

#### Syntax

```powershell
{{bin}} skill remove <id...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | skill or group ID | – | yes | R, M, W, O | Catalog skill (`herdrfy`, `specsfy-setup`, `designfy` and others) or the `promovaweb` or `recommended` group. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. `claude-code` writes to `.claude/skills/`; the other three share `.agents/skills/`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | `project` uses the current folder; `user` uses the user folder, or `CLAUDE_CONFIG_DIR` for Claude Code. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Shows what would go without deleting. |

#### Output

In text, one line per skill with state and destination. In `--json`, the list with `id`, `group`, `status`, `owners`, `changes`, `effect` and the npx `argv` of each skill.

#### Persistent effects

Deletes the skill folder and the receipt. A copy changed outside SetupVibe stays.

#### Permissions

Write access to the project or user folder. Fetching a skill uses the native Node.js (`node npx-cli.js`), without going through `cmd.exe`. Needs no administrator rights.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid agent or scope, or a missing ID.
- `CONFIG` (3): `CLAUDE_CONFIG_DIR` is not absolute, the catalog entry is invalid, or the copy at the destination was changed outside SetupVibe and was kept.
- `NETWORK_OR_API` (5): Vercel Skills could not fetch the skill.
- `NOT_FOUND` (6): ID outside the catalog, or Node.js and npx missing (`{{bin}} install node`).
- `PERMISSION` (7): no permission to write at the destination.
- `PARTIAL` (10): part of a group's skills failed; the others were applied.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `ROOT` (12): declared by the shared skills command; it does not happen on Windows.
- `DISK_SPACE` (14): declared by the shared skills command; this version does not return it on Windows.
- `LOCKED` (30): declared by the shared skills command; this version does not return it on Windows.

#### Limits

Does not need Node.js. Removes only what SetupVibe installed.

#### Examples

```powershell
{{bin}} skill remove herdrfy --dry-run   # removal preview
```

```powershell
{{bin}} skill remove herdrfy   # removes it from Codex in the project
```

```powershell
{{bin}} skill remove recommended --agent claude-code   # Claude Code group
```

```powershell
{{bin}} skill remove promovaweb --scope user --json   # group in the user folder, as JSON
```

```powershell
{{bin}} skill remove designfy --agent antigravity-cli --dry-run   # preview in Antigravity
```

### `{{bin}} report`

Prints a Markdown report of this machine to open a GitHub issue, without secrets.

#### Syntax

```powershell
{{bin}} report [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | file path | stdout | no | R, M, W, WS, O, L, S | Writes the report to the file instead of printing it. |

#### Output

The Markdown with system, version, `init` record, selection, findings, last run and the tail of the newest log. In `--json`, `data.markdown`.

#### Persistent effects

With `--output`, writes the file. Without it, none.

#### Permissions

Read access to the data folder; write access to the `--output` destination.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Review the text before publishing: paths of your user folder show in it.

#### Examples

```powershell
{{bin}} report   # prints the Markdown
```

```powershell
{{bin}} report --output relatorio.md   # writes to a file
```

```powershell
{{bin}} report --json   # Markdown inside the envelope
```

```powershell
{{bin}} report --output $env:TEMP\setupvibe.md   # writes to the temp folder
```

```powershell
{{bin}} report --no-color   # text without ANSI
```

### `{{bin}} self`

Groups the management of the SetupVibe installation itself.

#### Syntax

```powershell
{{bin}} self <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

Without a subcommand, the group help.

#### Persistent effects

Those of the subcommand.

#### Permissions

Those of the subcommand.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand; prints the help.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

The only subcommand is `uninstall`.

#### Examples

```powershell
{{bin}} self --help   # group help
```

```powershell
{{bin}} self uninstall --dry-run   # removal preview
```

```powershell
{{bin}} self uninstall --dry-run --keep-data   # preview keeping the data folder
```

```powershell
{{bin}} self uninstall --dry-run --json   # plan as JSON
```

```powershell
{{bin}} self uninstall --yes --keep-data   # removes without asking, keeping the data
```

### `{{bin}} self uninstall`

Removes SetupVibe: `setupvibe.exe` in `%LOCALAPPDATA%\Programs\SetupVibe` with its `PATH` entry, the SetupVibe block in `~/.wslconfig` and the state. Backups stay.

#### Syntax

```powershell
{{bin}} self uninstall [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | R, M, W, O, L, S | Also removes the chosen items, through the shared removal plan. |
| `--keep-data` | – | flag | `false` | no | R, M, W, O, L, S | Keeps `~/.setupvibe` (state, logs and backups); removes only `~/.setupvibe/shell`. |
| `--yes` | `-y` | flag | `false` | no | R, M, W, O, L, S | Does not ask for confirmation. Required without a terminal. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the steps without deleting anything. |

#### Output

The plan or the result of each step. In `--json`, `data.steps` in the preview and `data.results` in a run.

#### Persistent effects

Removes the marked blocks from `~/.zshrc`, `~/.zshenv`, `~/.bashrc` and `~/.tmux.conf` when present, the SetupVibe block in `~/.wslconfig` and the managed state in `~/.setupvibe`. When `%LOCALAPPDATA%\Programs\SetupVibe` exists, the `windows-install-dir` step takes the folder out of the user `Path` and a hidden PowerShell deletes the folder 3 seconds later, because the running `setupvibe.exe` cannot delete itself. The binary deletes the state itself, without depending on `rm`.

#### Permissions

Write access to the user folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no terminal and no `--yes`.
- `PARTIAL` (10): part of the steps failed.
- `SUDO_PASSWORD` (13): a step needs `sudo` without a terminal; on Windows there is no sudo rule to remove.
- `INTERRUPTED` (130): you declined the confirmation.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

The program folder goes away after the process exits; check with `Test-Path "$env:LOCALAPPDATA\Programs\SetupVibe"` a few seconds later. A terminal opened before the removal keeps the old `PATH` until it is reopened. The delayed removal is only confirmed on a real Windows. Check the plan with `--dry-run` first.

#### Examples

```powershell
{{bin}} self uninstall --dry-run   # preview of the steps
```

```powershell
{{bin}} self uninstall --yes --keep-data   # removes and keeps the data
```

```powershell
{{bin}} self uninstall --dry-run --items   # includes the items in the preview
```

```powershell
{{bin}} self uninstall --dry-run --json   # plan as JSON
```

```powershell
{{bin}} self uninstall -y   # removes without asking
```

### `{{bin}} ssh`

Groups outgoing access through the Windows OpenSSH client.

#### Syntax

```powershell
{{bin}} ssh <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

Without a subcommand, the group help.

#### Persistent effects

Those of the subcommand.

#### Permissions

Those of the subcommand.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand; prints the help.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

The client comes from the `openssh-client` item: `{{bin}} install openssh-client --allow-elevation`.

#### Examples

```powershell
{{bin}} ssh --help   # group help
```

```powershell
{{bin}} ssh key list   # public keys
```

```powershell
{{bin}} ssh key create --name trabalho   # new key with a passphrase
```

```powershell
{{bin}} ssh copy-id dev@vps   # sends the default key
```

```powershell
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub   # tests the chosen key
```

### `{{bin}} ssh key`

Groups the management of the local keys in `~/.ssh`.

#### Syntax

```powershell
{{bin}} ssh key <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

Without a subcommand, the group help.

#### Persistent effects

Those of the subcommand.

#### Permissions

Those of the subcommand.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand; prints the help.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Exists in the macOS and Windows editions.

#### Examples

```powershell
{{bin}} ssh key --help   # group help
```

```powershell
{{bin}} ssh key list --json   # keys and fingerprints as JSON
```

```powershell
{{bin}} ssh key create --name ci --no-passphrase   # key without a passphrase
```

```powershell
{{bin}} ssh key create --name github   # key with a passphrase
```

```powershell
{{bin}} ssh key list   # keys as text
```

### `{{bin}} ssh key list`

Lists the public keys in `~/.ssh` with their SHA-256 fingerprint.

#### Syntax

```powershell
{{bin}} ssh key list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, path and fingerprint of each `.pub`, or `No public key found.`. In `--json`, `data.keys` with `path` and `fingerprint` or `error`.

#### Persistent effects

None.

#### Permissions

Read access to `~/.ssh`.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `NOT_FOUND` (6): `ssh-keygen` was not found.
- `PARTIAL` (10): a `.pub` file is invalid; the others were listed.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Reads only the `.pub` files of the folder, not the `ssh-agent` keys.

#### Examples

```powershell
{{bin}} ssh key list   # keys as text
```

```powershell
{{bin}} ssh key list --json   # keys as JSON
```

```powershell
{{bin}} ssh key list --no-color   # text without ANSI
```

```powershell
{{bin}} ssh key list --json --no-color   # JSON for scripts
```

```powershell
{{bin}} ssh key list --help   # command help
```

### `{{bin}} ssh key create`

Creates an Ed25519 pair in `~/.ssh` with the chosen name.

#### Syntax

```powershell
{{bin}} ssh key create --name <name> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | up to 64 letters, digits, `-` or `_` | – | yes | M, W | File name in `~/.ssh`. Windows reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`) are refused. |
| `--no-passphrase` | – | flag | `false` | no | M, W | Allows a private key without a passphrase. Without it, the passphrase is asked on the terminal. |

#### Output

The public key path and the fingerprint. In `--json`, `data.publicKey` and `data.fingerprint`.

#### Persistent effects

Creates `~/.ssh/<name>` and `~/.ssh/<name>.pub`. The pair is generated in a temporary folder inside `~/.ssh` and linked to the final name, keeping the ACLs.

#### Permissions

Write access to `~/.ssh`. Needs `ssh-keygen` from the OpenSSH Client.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid or used name, or a passphrase asked without a terminal or with `--json`.
- `CREDENTIALS` (4): OpenSSH did not finish generating the key.
- `NOT_FOUND` (6): `ssh-keygen` was not found.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Does not send the key to any server; use `{{bin}} ssh copy-id dev@vps`.

#### Examples

```powershell
{{bin}} ssh key create --name trabalho   # asks for the passphrase
```

```powershell
{{bin}} ssh key create --name ci --no-passphrase   # without a passphrase, for automation
```

```powershell
{{bin}} ssh key create --name deploy --no-passphrase --json   # path and fingerprint as JSON
```

```powershell
{{bin}} ssh key create --name=github   # `--key=value` form
```

```powershell
{{bin}} ssh key create --name vps_2 --no-passphrase   # name with an underscore
```

### `{{bin}} ssh copy-id`

Sends the public key to an already known Unix server and tests a new key-only session.

#### Syntax

```powershell
{{bin}} ssh copy-id <target...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | `user@host` | – | yes | R, M, W, O, L, S | Account and address of the SSH server, without spaces and not starting with `-`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | `.pub` file | the first of `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | no | R, M, W, O, L, S | Public key to send and test. |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | R, M, W, O, L, S | SSH server port. |

#### Output

`Key-based access verified on <target>.` or the failure guidance. In `--json`, `data` holds `target`, `port`, `publicKey`, `fingerprint`, `paired` and `verified`.

#### Persistent effects

On the server, appends the key to `~/.ssh/authorized_keys` once, without the local comment, with `umask 077` and a `flock` lock. Nothing changes on the local machine.

#### Permissions

The host key must already be in `known_hosts` (`StrictHostKeyChecking=yes`). On a terminal, `ssh` asks for the remote account password; without a terminal or with `--json`, it only gets in with an already accepted key.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid target, port outside 1 to 65535, or `--key` not pointing to an existing `.pub`.
- `NOT_FOUND` (6): the OpenSSH client was not found.
- `PARTIAL` (10): sending failed, or the new session was not accepted with the chosen key.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

The server needs a POSIX shell with `flock` and `awk`. The test only passes when the server accepted the chosen key, read from the verbose `ssh` output. The exchange with a real server is only confirmed against one.

#### Examples

```powershell
{{bin}} ssh copy-id dev@vps   # default key, port 22
```

```powershell
{{bin}} ssh copy-id dev@vps --key ~/.ssh/trabalho.pub --port 2222   # chosen key and port
```

```powershell
{{bin}} ssh copy-id deploy@203.0.113.10 --json   # result as JSON
```

```powershell
{{bin}} ssh copy-id ana@servidor.tailnet.ts.net   # server over Tailscale
```

```powershell
{{bin}} ssh copy-id dev@vps --port=2200   # `--key=value` form
```

### `{{bin}} ssh test`

Tests a key-based connection without asking for a password.

#### Syntax

```powershell
{{bin}} ssh test <target...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | `user@host` | – | yes | M, W | Account and address of the SSH server, without spaces and not starting with `-`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | `.pub` file | the `ssh` identities | no | M, W | Key to test. With it, the test checks that the server accepted that key. |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | M, W | SSH server port. |

#### Output

`Key-based access verified on <target>.` or the failure guidance. In `--json`, `data` holds `target`, `port`, `publicKey`, `fingerprint`, `paired: false` and `verified`.

#### Persistent effects

None. Runs `true` on the server with `BatchMode=yes`.

#### Permissions

The host key must already be in `known_hosts`.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid target, port outside 1 to 65535, or `--key` not pointing to an existing `.pub`.
- `NOT_FOUND` (6): the OpenSSH client was not found.
- `PARTIAL` (10): the key-based session failed.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

Without `--key`, any identity that `ssh` offers counts.

#### Examples

```powershell
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub   # tests the chosen key
```

```powershell
{{bin}} ssh test dev@vps   # any ssh identity
```

```powershell
{{bin}} ssh test dev@vps --port 2222 --json   # own port, as JSON
```

```powershell
{{bin}} ssh test deploy@203.0.113.10 --key ~/.ssh/ci.pub   # automation key
```

```powershell
{{bin}} ssh test ana@servidor.tailnet.ts.net --no-color   # text without ANSI
```

### `{{bin}} about`

Shows version, executable, runtime, platform and credits.

#### Syntax

```powershell
{{bin}} about [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, title, description and the `Binary`, `Project` and `Credits` tables. In `--json`, `data` holds `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

`system` is a one-line summary; the details are in `{{bin}} system`. `executable` shows the path of the `setupvibe.exe` in use.

#### Examples

```powershell
{{bin}} about   # version and credits
```

```powershell
{{bin}} about --json   # full identity as JSON
```

```powershell
({{bin}} about --json | ConvertFrom-Json).data.executable   # executable path
```

```powershell
({{bin}} about --json | ConvertFrom-Json).data.version   # version to compare with the release
```

```powershell
{{bin}} about --no-color   # text without ANSI
```

### `{{bin}} config`

Groups reading and writing the preferences in `settings.json` and the answers file.

#### Syntax

```powershell
{{bin}} config <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

Without a subcommand, the group help.

#### Persistent effects

Those of the subcommand.

#### Permissions

Write access to the user data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand; prints the help.
- `CONFIG` (3): value outside the type or the accepted list, key outside the schema, or an unreadable `settings.json`.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Keys and values are in [configuration.md](configuration.md).

#### Examples

```powershell
{{bin}} config --help   # group help
```

```powershell
{{bin}} config list   # saved preferences
```

```powershell
{{bin}} config get tui.language   # reads one key
```

```powershell
{{bin}} config set tui.initialTab wsl   # opens the TUI on WSL
```

```powershell
{{bin}} config path   # file paths
```

### `{{bin}} config list`

Lists the `settings.json` preferences with the effective value of each schema key.

Command alias: `ls`.

#### Syntax

```powershell
{{bin}} config list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, key and value. In `--json`, `data.file` and `data.settings`.

#### Persistent effects

None.

#### Permissions

Read access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): unreadable `settings.json`.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Shows the default of the keys you did not save.

#### Examples

```powershell
{{bin}} config list   # keys and values
```

```powershell
{{bin}} config ls   # same command through the alias
```

```powershell
{{bin}} config list --json   # preferences as JSON
```

```powershell
({{bin}} config list --json | ConvertFrom-Json).data.settings   # object in PowerShell
```

```powershell
{{bin}} config list --no-color   # text without ANSI
```

### `{{bin}} config get`

Reads the effective value of one key.

#### Syntax

```powershell
{{bin}} config get <key...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | schema key | – | yes | R, M, W, WS, O, L, S | Dotted key, such as `tui.language`. List in `{{bin}} config schema`. |

##### Options

None.

#### Output

In text, the value. In `--json`, `data.key` and `data.value`.

#### Persistent effects

None.

#### Permissions

Read access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): the key is neither in the schema nor in `settings.json`.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Without a saved value, returns the schema default.

#### Examples

```powershell
{{bin}} config get tui.language   # TUI language
```

```powershell
{{bin}} config get tui.initialTab   # start module
```

```powershell
{{bin}} config get output.format --json   # default format as JSON
```

```powershell
{{bin}} config get tui.theme   # TUI theme
```

```powershell
{{bin}} config get telemetry.enabled   # telemetry state
```

### `{{bin}} config set`

Saves a preference in `settings.json`, converted to the schema type.

#### Syntax

```powershell
{{bin}} config set <key...> <value...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | schema key | – | yes | R, M, W, WS, O, L, S | Dotted key, such as `tui.language`. List in `{{bin}} config schema`. |
| `value` | – | text, `true`/`false` or a list value | – | yes | R, M, W, WS, O, L, S | New value, checked against the key type. |

##### Options

None.

#### Output

In text, the confirmation and a warning when the key is outside the schema. In `--json`, `data` holds `key`, `value`, `file` and `unknownKey`.

#### Persistent effects

Creates or updates `settings.json`.

#### Permissions

Write access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): value outside the type or the accepted list.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

`tui.initialTab` accepts `qemu`, which does not exist in the Windows TUI. `shell.agentAliases` only takes effect on the Unix editions.

#### Examples

```powershell
{{bin}} config set tui.language en   # TUI in English
```

```powershell
{{bin}} config set tui.initialTab wsl   # TUI opens on WSL
```

```powershell
{{bin}} config set output.format json   # JSON as default
```

```powershell
{{bin}} config set tui.theme day --json   # light theme, as JSON
```

```powershell
{{bin}} config set tui.mouse false   # turns the mouse off
```

### `{{bin}} config unset`

Removes a key from `settings.json`; the default applies again.

Command alias: `rm`.

#### Syntax

```powershell
{{bin}} config unset <key...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | schema key | – | yes | R, M, W, WS, O, L, S | Dotted key, such as `tui.language`. List in `{{bin}} config schema`. |

##### Options

None.

#### Output

In text, the confirmation. In `--json`, `data.key` and `data.removed`.

#### Persistent effects

Updates `settings.json` when the key exists.

#### Permissions

Write access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): unreadable `settings.json`.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

A missing key returns `removed: false` with exit code 0.

#### Examples

```powershell
{{bin}} config unset tui.language   # back to pt-BR
```

```powershell
{{bin}} config rm tui.initialTab   # through the alias
```

```powershell
{{bin}} config unset output.format --json   # result as JSON
```

```powershell
{{bin}} config unset tui.theme   # back to the night theme
```

```powershell
{{bin}} config unset tui.mouse   # turns the mouse back on
```

### `{{bin}} config path`

Shows the data folder and the paths of `settings.json`, `credentials.json` and `master.key`.

#### Syntax

```powershell
{{bin}} config path [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, one line per path. In `--json`, `data.dir`, `data.settings`, `data.credentials` and `data.masterKey`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

`SETUPVIBE_HOME` changes the data folder, which defaults to `%USERPROFILE%\.setupvibe`.

#### Examples

```powershell
{{bin}} config path   # paths as text
```

```powershell
{{bin}} config path --json   # paths as JSON
```

```powershell
({{bin}} config path --json | ConvertFrom-Json).data.dir   # data folder only
```

```powershell
{{bin}} config path --no-color   # text without ANSI
```

```powershell
{{bin}} config path --help   # command help
```

### `{{bin}} config schema`

Lists the accepted keys with type, default and values.

#### Syntax

```powershell
{{bin}} config schema [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, a table with key, description, type and default. In `--json`, `data.keys` with `key`, `type`, `default`, `description` and `values` for enums.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

The schema is the same in all seven editions.

#### Examples

```powershell
{{bin}} config schema   # key table
```

```powershell
{{bin}} config schema --json   # schema as JSON
```

```powershell
({{bin}} config schema --json | ConvertFrom-Json).data.keys.key   # names only
```

```powershell
{{bin}} config schema --no-color   # table without ANSI
```

```powershell
{{bin}} config schema --help   # command help
```

### `{{bin}} config export`

Writes the selection and the Git identity as an answers file for `config import` and `auto --config`.

#### Syntax

```powershell
{{bin}} config export [file...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | file path, optional | stdout | no | R, M, W, O, L, S | Answers file destination. |

##### Options

None.

#### Output

Without a file, the answers JSON. With a file, the confirmation with the item count. In `--json`, `data` holds `schemaVersion`, `edition`, `user`, `git`, `profile`, `only` and `timezone` when present.

#### Persistent effects

Creates the given file.

#### Permissions

Write access to the destination.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.

#### Limits

The file carries no secrets. `only` holds the IDs of `selection.json` at that moment and never includes `revios` or other opt-in items.

#### Examples

```powershell
{{bin}} config export   # prints the answers
```

```powershell
{{bin}} config export setupvibe.json   # writes for another machine
```

```powershell
{{bin}} config export --json   # answers inside the envelope
```

```powershell
{{bin}} config export --no-color   # text without ANSI
```

```powershell
{{bin}} config export $env:USERPROFILE\setupvibe.json   # writes to the user folder
```

### `{{bin}} config import`

Installs the items and the Git identity of an answers file exported from another machine.

#### Syntax

```powershell
{{bin}} config import <file...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | file path | – | yes | R, M, W, O, L, S | File from `config export`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Shows the plan without installing. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S | Inherited from Server; no effect on Windows. |

#### Output

In text, each step and, in a run, the log path. In `--json`, `dryRun`, `items` and `skipped` in the plan; `log` and `results` in a run.

#### Persistent effects

Installs the `only` items through the shared install plan, writes `user.name` and `user.email` to the global Git and updates `selection.json`.

#### Permissions

Requires a completed `init`.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid JSON, a file holding secrets or a file that includes `revios`.
- `CONFIG` (3): `init` has not been completed.
- `PARTIAL` (10): part of the steps failed.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `SUDO_PASSWORD` (13): a step needs `sudo` without a terminal; it does not apply to a Windows host.

#### Limits

On Windows, `config import` does not go through the native kit repair. To reproduce the selection with WinGet, Chocolatey and npm, prefer `{{bin}} auto --config <file>`.

#### Examples

```powershell
{{bin}} config import setupvibe.json --dry-run   # plan without installing
```

```powershell
{{bin}} config import setupvibe.json   # installs and saves the identity
```

```powershell
{{bin}} config import setupvibe.json --json   # result as JSON
```

```powershell
{{bin}} auto --config setupvibe.json --dry-run   # recommended path on Windows
```

```powershell
{{bin}} config import $env:USERPROFILE\setupvibe.json --dry-run --json   # plan as JSON
```

### `{{bin}} credentials`

Groups the encrypted vault in `credentials.json` (AES-256-GCM).

Command alias: `cred`.

#### Syntax

```powershell
{{bin}} credentials <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

Without a subcommand, the group help.

#### Persistent effects

Those of the subcommand.

#### Permissions

Write access to the user data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): no subcommand; prints the help.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

No command or MCP tool prints a value without `--reveal`.

#### Examples

```powershell
{{bin}} credentials --help   # group help
```

```powershell
{{bin}} cred status   # vault state through the alias
```

```powershell
{{bin}} credentials list   # saved names
```

```powershell
{{bin}} credentials set github.token   # asks for the value without echo
```

```powershell
{{bin}} credentials rotate-key   # rotates the master key
```

### `{{bin}} credentials set`

Saves or replaces a credential. The value is read without echo or from stdin.

#### Syntax

```powershell
{{bin}} credentials set <name...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | name with letters, digits, `.`, `_` or `-` | – | yes | R, M, W, WS, O, L, S | Credential name in the vault. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Reads the first stdin line instead of the terminal. |

#### Output

In text, the confirmation with the vault path. In `--json`, `data.name`, `data.file` and `data.saved`.

#### Persistent effects

Creates or updates `credentials.json`. On the first write without `SETUPVIBE_MASTER_KEY`, creates `master.key`.

#### Permissions

A terminal to type without echo; without one, use `--stdin`.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid name or an empty value.
- `CONFIG` (3): failure preparing the vault folder.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Does not accept the value as an argument. One credential per run.

#### Examples

```powershell
{{bin}} credentials set github.token   # asks for the value without echo
```

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin   # value from a variable
```

```powershell
Get-Content token.txt -TotalCount 1 | {{bin}} credentials set api.token --stdin   # first line of a file
```

```powershell
{{bin}} credentials set openai.api_key --json   # confirmation as JSON
```

```powershell
{{bin}} cred set tailscale.authkey   # through the group alias
```

### `{{bin}} credentials get`

Shows a masked credential or, with `--reveal`, its value.

#### Syntax

```powershell
{{bin}} credentials get <name...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | name with letters, digits, `.`, `_` or `-` | – | yes | R, M, W, WS, O, L, S | Credential name in the vault. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the full value. |

#### Output

Without `--reveal`, `data.name`, `data.masked` and `data.length`. With `--reveal`, `data.name` and `data.value`.

#### Persistent effects

None.

#### Permissions

None, but with `--reveal` the value shows on the terminal.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid name.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

In an agent, `--reveal` writes the secret to the session log.

#### Examples

```powershell
{{bin}} credentials get github.token   # masked value
```

```powershell
{{bin}} credentials get github.token --reveal   # full value
```

```powershell
{{bin}} credentials get github.token --json   # mask and length as JSON
```

```powershell
$token = ({{bin}} credentials get github.token --reveal --json | ConvertFrom-Json).data.value   # value into a variable
```

```powershell
{{bin}} cred get openai.api_key   # through the group alias
```

### `{{bin}} credentials list`

Lists the names saved in the vault, without values.

Command alias: `ls`.

#### Syntax

```powershell
{{bin}} credentials list [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, one name per line. In `--json`, `data.names`.

#### Persistent effects

None.

#### Permissions

Read access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Without a vault, returns an empty list.

#### Examples

```powershell
{{bin}} credentials list   # names as text
```

```powershell
{{bin}} credentials ls   # through the alias
```

```powershell
{{bin}} credentials list --json   # names as JSON
```

```powershell
{{bin}} cred ls --json   # group and command aliases
```

```powershell
{{bin}} credentials list --no-color   # text without ANSI
```

### `{{bin}} credentials remove`

Removes a credential from the vault.

Command alias: `rm`.

#### Syntax

```powershell
{{bin}} credentials remove <name...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | name with letters, digits, `.`, `_` or `-` | – | yes | R, M, W, WS, O, L, S | Credential name in the vault. |

##### Options

None.

#### Output

In text, the confirmation. In `--json`, `data.name` and `data.removed`.

#### Persistent effects

Rewrites `credentials.json` without the credential.

#### Permissions

Write access to the data folder.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid name.
- `CONFIG` (3): failure preparing the vault folder.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

A removed value cannot be recovered.

#### Examples

```powershell
{{bin}} credentials remove github.token   # removes one credential
```

```powershell
{{bin}} credentials rm github.token   # through the alias
```

```powershell
{{bin}} credentials remove openai.api_key --json   # result as JSON
```

```powershell
{{bin}} cred rm api.token   # group and command aliases
```

```powershell
{{bin}} credentials remove tailscale.authkey --no-color   # text without ANSI
```

### `{{bin}} credentials status`

Shows the vault file, the cipher, the master key source and the credential count.

#### Syntax

```powershell
{{bin}} credentials status [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

In text, `File`, `Cipher`, `Master key` and `Credentials`. In `--json`, the same fields in `data`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Reads no value.

#### Examples

```powershell
{{bin}} credentials status   # vault state
```

```powershell
{{bin}} credentials status --json   # state as JSON
```

```powershell
{{bin}} cred status   # through the group alias
```

```powershell
{{bin}} credentials status --no-color   # text without ANSI
```

```powershell
{{bin}} credentials status --help   # command help
```

### `{{bin}} credentials clear`

Deletes the whole `credentials.json` and keeps `master.key`.

#### Syntax

```powershell
{{bin}} credentials clear [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R, M, W, WS, O, L, S | Does not ask for confirmation. |

#### Output

In text, the confirmation. In `--json`, `data.file` and `data.deleted`.

#### Persistent effects

Deletes the encrypted vault.

#### Permissions

On a terminal, asks for confirmation. Without a terminal and without `--yes`, it takes the answer as no.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CREDENTIALS` (4): unreadable vault, missing credential or invalid master key.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): negative answer, or no `--yes` outside a terminal.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

Deleted values do not come back.

#### Examples

```powershell
{{bin}} credentials clear   # asks first
```

```powershell
{{bin}} credentials clear --yes   # deletes without asking
```

```powershell
{{bin}} credentials clear -y --json   # result as JSON
```

```powershell
{{bin}} cred clear --yes   # through the group alias
```

```powershell
{{bin}} credentials clear --yes --no-color   # text without ANSI
```

### `{{bin}} credentials rotate-key`

Rotates the master key and re-encrypts the vault.

#### Syntax

```powershell
{{bin}} credentials rotate-key [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Uses `SETUPVIBE_MASTER_KEY` as the new key; the current one comes from `master.key`. |

#### Output

In text, the confirmation. In `--json`, `data.rotated` and `data.source` (`env` or `file`).

#### Persistent effects

Replaces `master.key` and re-encrypts `credentials.json`.

#### Permissions

Write access to the vault.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CREDENTIALS` (4): missing vault, or a variable that is absent or not 64 hexadecimal characters.
- `NOT_FOUND` (6): a data folder file disappeared during access.
- `PERMISSION` (7): read or write failure in the data folder.
- `INTERRUPTED` (130): Ctrl+C or a negative answer.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

On failure, the original vault stays. Without `--from-env`, the new key is random.

#### Examples

```powershell
{{bin}} credentials rotate-key   # random new key
```

```powershell
$env:SETUPVIBE_MASTER_KEY = $novaChave; {{bin}} credentials rotate-key --from-env   # key from the variable
```

```powershell
{{bin}} credentials rotate-key --json   # result as JSON
```

```powershell
{{bin}} cred rotate-key   # through the group alias
```

```powershell
{{bin}} credentials rotate-key --from-env --json   # variable, as JSON
```

### `{{bin}} mcp`

Starts the MCP server over stdio or, with `--list`, shows tools, resources and prompts.

#### Syntax

```powershell
{{bin}} mcp <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | R, M, W, WS, O, L, S | Lists the catalog and exits. |
| `--http` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only with `--list`: includes the tools the MCP over HTTP of the service adds (statistics and, marked `(requires docker)`, Docker). |

Without a subcommand, the group prints its help and exits with `USAGE` (2).

#### Output

With `--list`, `Tools`, `Resources` and `Prompts`; in `--json`, `data` holds `name`, `version`, `tools`, `resources` and `prompts`. Without `--list`, the process speaks JSON-RPC on stdin and stdout until the client closes.

#### Persistent effects

None. The tools have the effects of the commands they call.

#### Permissions

The same as the binary. The host check applies to each tool, not to starting the server.

#### Refusals and exit codes

- `--http` without `--list`: `USAGE` (2); the MCP over HTTP runs inside the service (`service mcp-url --rotate`).
- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `MCP` (9): failure to start or a lost transport.

#### Limits

Nothing but JSON-RPC goes to stdout. The tools are in [mcp.md](mcp.md). Works on any system, outside the startup check.

#### Examples

```bash
{{bin}} mcp --list --http   # catalog of the MCP over HTTP of the service
```

```powershell
{{bin}} mcp   # stdio server for an MCP client
```

```powershell
{{bin}} mcp --list   # catalog as text
```

```powershell
{{bin}} mcp --list --json   # catalog as JSON
```

```powershell
({{bin}} mcp --list --json | ConvertFrom-Json).data.tools.name   # tool names
```

```powershell
{{bin}} mcp install --dry-run   # agent registration preview
```

### `{{bin}} mcp install`

Registers the MCP server in the Claude Code, Codex and OpenCode found.

#### Syntax

```powershell
{{bin}} mcp install [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the steps without configuring. |

#### Output

In text, each configured agent, the skipped ones and the log. In `--json`, `dryRun`, `skipped` and `steps` in the plan; `log` and `results` in a run.

#### Persistent effects

In Claude Code, `claude mcp add --scope user`. In Codex, `codex mcp add`. In OpenCode, the `mcp.setupvibe` block in `~/.config/opencode/opencode.json`, with a backup before the first change.

The registered command is this executable followed by the active edition and `mcp`, such as `setupvibe windows mcp`, so the agent uses this edition even without a saved edition.

#### Permissions

Write access to the agent files. Needs no terminal.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `PARTIAL` (10): part of the agents failed.
- `UNSUPPORTED_SYSTEM` (11): the startup check refuses with 11 outside a Windows x64 client with build 22621 or later.

#### Limits

A missing agent is skipped. Does not install the agents.

#### Examples

```powershell
{{bin}} mcp install --dry-run   # preview
```

```powershell
{{bin}} mcp install   # registers in the agents found
```

```powershell
{{bin}} mcp install --json   # result as JSON
```

```powershell
{{bin}} mcp install --dry-run --json   # plan as JSON
```

```powershell
{{bin}} mcp install --no-color   # text without ANSI
```

### `{{bin}} docs`

Prints the embedded documentation of the edition, whole or by topic.

#### Syntax

```powershell
{{bin}} docs [topic...] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | R, M, W, WS, O, L, S | Topic to print. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG`, then `tui.language` | no | R, M, W, WS, O, L, S | Text language. |

#### Output

In text, the Markdown. In `--json`, `data.topic` and `data.markdown`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): topic or language outside the list.

#### Limits

The embedded text matches the binary version. Works on any system, outside the startup check.

#### Examples

```powershell
{{bin}} docs   # whole manual
```

```powershell
{{bin}} docs cli   # CLI reference
```

```powershell
{{bin}} docs troubleshooting --lang en   # troubleshooting in English
```

```powershell
{{bin}} docs exit-codes --json   # table as JSON
```

```powershell
{{bin}} docs migration --lang pt-BR   # migration guide in pt-BR
```

### `{{bin}} doctor`

Diagnoses the native Windows kit and, with `--fix`, repairs what is missing. With `--repair-windows`, runs DISM and `sfc`.

#### Syntax

```powershell
{{bin}} doctor [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Only inspects; with `--repair-windows`, shows the DISM and `sfc` plan. |
| `--non-interactive` | – | flag | `false` | no | M, W | Runs the repair without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | M, W | Authorizes administrator operations in `--fix`. `--repair-windows` does not check this option. |
| `--fix` | – | flag | `false` | no | R, M, W, O, L, S | Repairs the pending units, like `init`. |
| `--repair-windows` | – | flag | `false` | no | R, W, O, L, S | Runs `DISM /Online /Cleanup-Image /RestoreHealth` and then `sfc /scannow`, each with a two-hour limit. |

#### Output

Without `--repair-windows`, the kit plan described in Text and JSON output, with `action: "doctor"`. With `--repair-windows`, the DISM and `sfc` steps and the result of each one.

#### Persistent effects

On every run, it re-checks the items marked as `fail` and writes `ok` in `selection.json` when an item passes again. Without `--fix`, nothing beyond that. With `--fix`, those of `init` without the `init` record: takes the lock, repairs and writes `selection.json` and `nativeHost`. With `--repair-windows`, DISM and `sfc` repair the Windows image.

#### Permissions

`--fix` follows the `init` permissions. `--repair-windows` needs an elevated PowerShell.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): invalid argument, option or subcommand.
- `CONFIG` (3): declared by the shared command; in this edition, an unreadable state in the data folder.
- `NETWORK_OR_API` (5): declared for network failures; in `--fix`, a download failure becomes a pending finding and exits with 10.
- `NOT_FOUND` (6): PowerShell was not found.
- `PARTIAL` (10): there are pending units, or a DISM or `sfc` step failed.
- `UNSUPPORTED_SYSTEM` (11): the host is not a Windows x64 client with build 22621 or later, or it is Windows Server; the startup check refuses before reading the options.
- `SUDO_PASSWORD` (13): in `--fix`, a unit needs administrator rights and `--allow-elevation` is missing.
- `REBOOT_PENDING` (20): in `--fix`, the `OpenSSH.Client` capability asked for a restart.
- `LOCKED` (30): another run holds `~/.setupvibe/run.lock`.

#### Limits

Plain `doctor` exits with 10 while any unit is pending, including the Tailscale session. DISM, `sfc`, UAC and the restart requested by OpenSSH are only confirmed on a real Windows 11 machine.

#### Examples

```powershell
{{bin}} doctor   # diagnosis without repair
```

```powershell
{{bin}} doctor --fix --allow-elevation   # repairs what is missing
```

```powershell
{{bin}} doctor --json   # findings as JSON
```

```powershell
{{bin}} doctor --repair-windows --dry-run   # DISM and sfc plan
```

```powershell
{{bin}} doctor --repair-windows   # repairs the Windows image
```

### `{{bin}} completion`

Prints the completion script for bash, zsh, fish or PowerShell.

#### Syntax

```powershell
{{bin}} completion <shell...> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Target shell. |

##### Options

None.

#### Output

The script on stdout. In `--json`, `data.shell` and `data.script`.

#### Persistent effects

None. To load it every time, add the line to your `$PROFILE`.

#### Permissions

None.

#### Refusals and exit codes

- `SUCCESS` (0): the operation finished.
- `GENERIC_ERROR` (1): unclassified failure; read the message and run `{{bin}} report`.
- `USAGE` (2): shell outside the list.

#### Limits

SetupVibe does not write the PowerShell profile. Works on any system, outside the startup check.

#### Examples

```powershell
{{bin}} completion powershell   # script for PowerShell
```

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # loads it in the current session
```

```powershell
{{bin}} completion bash   # script for Git Bash
```

```powershell
{{bin}} completion zsh   # script for zsh
```

```powershell
{{bin}} completion fish --json   # script inside the envelope
```
