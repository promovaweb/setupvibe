# CLI

This manual covers the CLI of the WSL edition: the conventions, the global options, the output format and every command with its arguments, options, effects, permissions, refusals and examples. The edition runs on the Windows host and manages WSL 2 and the user's distributions. Linux tools belong to the Remote edition, inside the distribution.

## Conventions

- `setupvibe wsl <command> [subcommand] [arguments] [options]`. In headings and examples, `{{bin}}` stands for `setupvibe wsl`.
- On Windows, without a prefix and without a saved edition, the binary uses the `windows` edition. To use WSL without the prefix, run `setupvibe edition set wsl`; the binary says on stderr when it uses the saved edition.
- Options accept `--key value` and `--key=value`. Short flags are not grouped (`-abc`). `--` ends option parsing.
- Global options work in any position, before or after the command.
- Without arguments, on an interactive terminal, the binary opens the TUI. Without a TTY, it prints the help and exits with 2.
- Outside a Windows x64 client, or on Windows Server, the edition commands exit with `UNSUPPORTED_SYSTEM` (11). `edition`, `docs`, `completion`, `mcp` (without `install`), `--help`, `--version`, `--skill` and `--opencli` work on any system.
- `auto`, `install`, `update`, `remove`, `skill`, `shell` and `user` do not exist in this edition. On Windows, the binary refuses these names with `USAGE` (2) and points to `setupvibe remote <command>` inside the distribution.
- Commands that change the host accept `--dry-run` when they have a preview: `init`, `distro install`, `distro provision`, `distro import`, `distro remove` and `mcp install`. The plan shows each step and its argv without running anything.
- All output meant for a consumer goes to stdout. Warnings, progress and errors in text mode go to stderr.
- Examples use PowerShell, the shell of the Windows host.

## Global options

| Option | Effect |
| --- | --- |
| `-h`, `--help` | Help for the current command. Exit code 0. |
| `-V`, `--version` | Prints `setupvibe <version>`. Exit code 0. |
| `--json` | JSON output with a stable envelope. Errors also come as JSON, on stdout. |
| `--skill [topic]` | Embedded documentation, whole or by topic. |
| `--opencli` | OpenCLI description of the command tree as JSON. |
| `--no-color` | Turns ANSI colors off. `NO_COLOR=1` does the same. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

The `docs` command accepts the same topics as `--skill` and has `--lang` to pick the language.

## Text and JSON output

Text is the default when `output.format` in `settings.json` is `text`. With `--json`, or with `output.format = json`, the output follows this envelope:

```json
{ "ok": true, "command": "setupvibe wsl distro status", "data": { "name": "Debian", "state": "running" } }
```

On error:

```json
{ "ok": false, "command": "setupvibe wsl distro status", "error": { "code": 6, "name": "NOT_FOUND", "message": "WSL distribution not found.", "details": { "name": "Ubuntu" } } }
```

The process exit code always equals `error.code`. The WSL commands (`doctor`, `init`, `distro`, `list` and `check`) print in text the same object as `data`, as indented JSON; with `--dry-run`, they print the plan as numbered steps. The full code table is in [exit-codes.md](exit-codes.md).

## How to read the command sections

Every command follows the same order: purpose, syntax, the table of arguments and options, text output and the `data` of the `--json` envelope, persistent effects, permissions, refusals with exit codes, limits and five examples. In the tables, `–` marks an empty cell and `flag` marks an option without a value. The Editions column uses the letters R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux) and S (Server) of the editions that have the parameter in that command.

Groups (`edition`, `config`, `credentials`, `mcp` and `distro`) print the help and exit with 2 when called without a subcommand, except `edition` and `mcp`, which have an action of their own.

## Commands

### `setupvibe edition`

Show the edition saved for the current Windows user.

#### Syntax

```text
setupvibe edition
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: `Saved edition: <edition>` or a notice that no edition is saved. `data.edition` holds the edition or `null`. An `edition.json` with a value outside the seven editions, such as the `desktop` of an earlier SetupVibe 2 build, counts as no saved edition.

#### Persistent effects

None. Reads `~/.setupvibe/edition.json` (on Windows, `%USERPROFILE%\.setupvibe\edition.json`).

#### Permissions

Read access to the user data folder. Runs on any system, without requiring Windows.

#### Refusals and exit codes

`edition.json` unreadable or invalid: `CONFIG` (3). Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

On Windows, with no saved edition, commands without a prefix use the `windows` edition, not `wsl`. To manage distributions without typing the prefix, save the edition with `setupvibe edition set wsl`.

#### Examples

```powershell
setupvibe edition   # edition saved for this user
```

```powershell
setupvibe edition --json   # edition in `data.edition`, or `null`
```

```powershell
setupvibe edition --help   # help for the command and the `set` subcommand
```

```powershell
setupvibe edition --no-color   # text without ANSI colors
```

```powershell
setupvibe edition --json | ConvertFrom-Json   # PowerShell object with the envelope
```

### `setupvibe edition set`

Show the change and save the user's default edition. With `wsl`, `setupvibe distro list` works as `setupvibe wsl distro list`.

#### Syntax

```text
setupvibe edition set <edition> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition used by the TUI and by commands that omit the edition. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

With `--dry-run`, the command applies the same refusals, answers `data.dryRun: true` and does not write the file.

#### Output

The expected change goes to stderr (`Default edition: <before> → <after>`). `data.previous` and `data.edition` hold the previous and the new choice.

#### Persistent effects

Writes `~/.setupvibe/edition.json`.

#### Permissions

The current user account. On Windows, an elevated PowerShell does not count as root and the write goes ahead.

#### Refusals and exit codes

An edition outside the list: `USAGE` (2). An edition that does not run on this system, such as `wsl` outside a Windows x64 client or `omarchy` on Windows: `UNSUPPORTED_SYSTEM` (11). On Linux and macOS, as root with an edition other than `server`: `ROOT` (12); this refusal never happens on Windows. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Installed items and registered distributions stay as they are. The saved edition applies to the user, not to the machine.

#### Examples

```powershell
setupvibe edition set wsl   # commands without a prefix now use the WSL edition
```

```powershell
setupvibe edition set windows   # back to the native Windows edition
```

```powershell
setupvibe edition set wsl --json   # `previous` and `edition` as JSON
```

```powershell
setupvibe edition set remote   # on Windows, refused with 11: Remote runs inside the distribution
```

```powershell
setupvibe edition set wsl --no-color   # change notice without colors
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Open the terminal interface on the Home, with one card per module: Logs, Tailscale, Machine, About and WSL.

#### Syntax

```text
{{bin}} tui [--tab <tab>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` | `tui.initialTab`, or `overview` | no | R, M, W, WS, O, L, S | Module opened at start. `wsl` opens the distributions module; `overview` is the Home. |

#### Output

Text: the interface. Nothing is printed when it closes. With `--json`, the final envelope holds `data = { "closed": true }`.

#### Persistent effects

The TUI writes `settings.json` when you change the language, theme, mouse or icons. Actions in the WSL module run the same CLI commands and have the effects described for each one.

#### Permissions

Needs stdin and stdout on an interactive terminal, such as Windows Terminal. Opening it does not need an elevated PowerShell.

#### Refusals and exit codes

No TTY: `NO_TTY` (8). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

It is the same mode that `setupvibe wsl` opens without arguments on a terminal. `--tab` overrides `tui.initialTab` for this run only. WSL has no Inventory, Users or Doctor module; `inventory`, `user` and `doctor` exit with `USAGE` (2). Modules and keys are in [tui.md](tui.md).

#### Examples

```powershell
{{bin}} tui   # opens on the `tui.initialTab` module
```

```powershell
{{bin}} tui --tab wsl   # starts on the WSL module, with the host distributions
```

```powershell
{{bin}} tui --tab machine   # starts on the Machine module
```

```powershell
{{bin}} tui --tab=about   # `--option=value` form, on the About module
```

```powershell
{{bin}} tui --tab overview --no-color   # Home without ANSI colors in the text output
```

### `{{bin}} system`

Show the detected Windows, the machine variant and the update status of the binary.

#### Syntax

```text
{{bin}} system [--no-update-check]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Skips the network query for the newest version. |

#### Output

Text: the `System` and `Update` tables. `data` holds `edition` (`wsl`), `modules` (`["wsl"]`), `system`, `id`, `name`, `version` (the Windows build), `arch`, `windowsProduct` (`WinNT` on a Windows client), `wsl`, `headless`, `publicIp`, `variant`, `unsupportedReason` when present, `update` when the check runs and `setupvibe1`. `update` holds `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt` and `source` (`network`, `cache` or `offline`).

#### Persistent effects

The update check writes the six-hour cache to `~/.setupvibe/state/update-check.json`. Nothing else changes.

#### Permissions

A regular user, without elevation.

#### Refusals and exit codes

Windows Server, 32-bit Windows, Windows on ARM, a build older than the minimum or another system: `UNSUPPORTED_SYSTEM` (11), with the reason in the text. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

The check uses the channel of `config set channel` (with no channel saved, `beta` on a pre-release version and `stable` on a final version, spec 0043) and never stops the command; offline, `source` is `offline`. When SetupVibe 1 is found, the `SetupVibe 1` row suggests `migrate`, which this edition does not have; read [migration.md](migration.md).

#### Examples

```powershell
{{bin}} system   # Windows, variant and update
```

```powershell
{{bin}} system --no-update-check   # without querying the network
```

```powershell
{{bin}} system --json   # full result for an agent
```

```powershell
{{bin}} system --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # only the `data` object in PowerShell
```

```powershell
{{bin}} system --no-update-check --json   # build and `windowsProduct` without the network
```

### `{{bin}} upgrade`

Replace `setupvibe.exe` with the newest release of its channel, verified against `SHA256SUMS` and, when cosign is installed, its Sigstore signature.

#### Syntax

```text
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Reports whether a new version exists and stops without replacing the binary. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` from `config.json`, or `stable` | no | R, M, W, WS, O, L, S | Release channel to query. |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the upgrade plan (`SEMVER` version, asset and `SHA256SUMS` check) without downloading or replacing the binary. |

#### Output

Text: the current version, the new one and the verification result. `data` holds `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt`, `source` and, after a replacement, `upgraded`, `path` and `signature` (`verified` or `skipped`).

#### Persistent effects

Downloads `setupvibe-windows-x64.exe` from the release, checks its SHA-256 and writes the new file over the current executable, usually `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`. Writes the check cache to `~/.setupvibe/state/update-check.json`.

#### Permissions

Write access to the executable folder. The `install.ps1` install lives in the user folder and needs no elevation.

#### Refusals and exit codes

`version.json` unreachable, binary or `SHA256SUMS` not as expected, or an invalid Sigstore signature: `NETWORK_OR_API` (5). No permission to replace the file: `PERMISSION` (7). Running from source: `USAGE` (2). A platform without a release binary: `UNSUPPORTED_SYSTEM` (11), like the refusal of any system other than a Windows x64 client. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without cosign, only the SHA-256 is checked and the text says so. Windows may refuse to replace an `.exe` in use, which exits with 7; only a real machine confirms that case. The final text suggests `setupvibe upgrade`; in this edition the same effect comes from `setupvibe wsl upgrade`.

#### Examples

```powershell
{{bin}} upgrade --check   # only reports whether a new version exists
```

```powershell
{{bin}} upgrade   # replaces the binary with the newest stable release
```

```powershell
{{bin}} upgrade --channel beta   # uses the beta channel
```

```powershell
{{bin}} upgrade --check --json   # `updateAvailable` and `latest` as JSON
```

```powershell
{{bin}} upgrade --channel=stable --check   # checks the stable channel with the `--option=value` form
```

### `{{bin}} report`

Build a Markdown report of the host to attach to a GitHub issue, without secrets.

#### Syntax

```text
{{bin}} report [--output <file>]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | file path | stdout | no | R, M, W, WS, O, L, S | Writes the report to the file instead of printing it. |

#### Output

Text: the Markdown, or `✓ Wrote <file>.` with `--output`. `data.markdown` holds the report.

#### Persistent effects

Creates or overwrites the `--output` file. Does not change the SetupVibe state.

#### Permissions

A regular user, without elevation or a TTY.

#### Refusals and exit codes

Failure to write the `--output` file: `GENERIC_ERROR` (1), with the system message. Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

The report holds the system, the findings of the general SetupVibe doctor, the selection, external apps, the last `auto` and the last 20 lines of the newest log. It does not include the WSL diagnosis: attach `setupvibe wsl doctor --json` as well.

#### Examples

```powershell
{{bin}} report   # prints the report
```

```powershell
{{bin}} report --output report.md   # writes to the current folder
```

```powershell
{{bin}} report --output $env:USERPROFILE\Desktop\setupvibe.md   # writes to the Desktop
```

```powershell
{{bin}} report --json   # Markdown in `data.markdown`
```

```powershell
{{bin}} report | Set-Clipboard   # copies the report to the clipboard
```

### `{{bin}} about`

Show version, executable, runtime, platform and credits.

#### Syntax

```text
{{bin}} about
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: title, description and the `Binary`, `Project` and `Credits` tables. `data` holds `bin`, `title` (`SetupVibe WSL`), `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`.

#### Persistent effects

None.

#### Permissions

A regular user.

#### Refusals and exit codes

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

`system` is a one-line summary; for details, use `system`. `pid` changes on every run.

#### Examples

```powershell
{{bin}} about   # version, executable and credits
```

```powershell
{{bin}} about --json   # full identity as JSON
```

```powershell
{{bin}} about --no-color   # tables without colors
```

```powershell
{{bin}} about --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # the `data` object in PowerShell
```

```powershell
{{bin}} about | Select-String dataDir   # only the data folder
```

### `{{bin}} config`

Group reading and writing preferences in `~/.setupvibe/settings.json`.

#### Syntax

```text
{{bin}} config <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints the help and exits with 2.

#### Output

Depends on the subcommand. Without one, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Persistent effects

`set` and `unset` write `settings.json` with two-space indentation. The others only read.

#### Permissions

Write access to the user data folder.

#### Refusals and exit codes

Invalid JSON in the file, a value outside the type or a missing key in `get`: `CONFIG` (3). A path missing during the read: `NOT_FOUND` (6). No permission on the file: `PERMISSION` (7). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

In this edition the group has neither `import` nor `export`: the Linux item selection belongs to Remote inside the distribution. Secrets never go into `settings.json`; use `credentials`.

#### Examples

```powershell
{{bin}} config list   # every key with its effective value
```

```powershell
{{bin}} config get tui.initialTab   # initial TUI module
```

```powershell
{{bin}} config set tui.initialTab wsl   # the TUI now opens on the WSL module
```

```powershell
{{bin}} config unset tui.initialTab   # back to the Home
```

```powershell
{{bin}} config path   # folder and file paths
```

### `{{bin}} config list`

List every key with its effective value, merging the file with the defaults. The `ls` alias does the same.

#### Syntax

```text
{{bin}} config list
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: the file path and a key and value table. `data` holds `file`, `exists` and `values`.

#### Persistent effects

None. The file is not created.

#### Permissions

Read access to the data folder.

#### Refusals and exit codes

Invalid JSON: `CONFIG` (3). A path missing during the read: `NOT_FOUND` (6). Unreadable file: `PERMISSION` (7). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Shows the effective value, not only the stored one. `exists` says whether the file was created.

#### Examples

```powershell
{{bin}} config list   # key and value table
```

```powershell
{{bin}} config ls   # same effect through the alias
```

```powershell
{{bin}} config list --json   # `file`, `exists` and `values`
```

```powershell
{{bin}} config list | Select-String tui   # only the TUI keys
```

```powershell
{{bin}} config list --no-color   # table without colors
```

### `{{bin}} config get`

Show the value of a key.

#### Syntax

```text
{{bin}} config get <key>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | dot-notation text | – | yes | R, M, W, WS, O, L, S | Key to read, such as `output.format`. |

##### Options

None.

#### Output

Text: the value; text comes without quotes and numbers, booleans and objects come as JSON. `data` holds `key` and `value`.

#### Persistent effects

None.

#### Permissions

Read access to the data folder.

#### Refusals and exit codes

A missing key: `CONFIG` (3), suggesting `config schema`. Invalid JSON: `CONFIG` (3). A path missing during the read: `NOT_FOUND` (6). Unreadable file: `PERMISSION` (7). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Returns the effective value, default included, without saying whether it is stored.

#### Examples

```powershell
{{bin}} config get output.format   # default output format
```

```powershell
{{bin}} config get tui.theme   # TUI palette
```

```powershell
{{bin}} config get tui.initialTab --json   # key and value as JSON
```

```powershell
{{bin}} config get tui.language   # TUI language
```

```powershell
{{bin}} config get output.colors   # colors in the text output
```

### `{{bin}} config set`

Write a value to `settings.json`, converting the type according to the schema.

#### Syntax

```text
{{bin}} config set <key> <value>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | dot-notation text | – | yes | R, M, W, WS, O, L, S | Key to write. Outside the schema, the value is stored as text. |
| `value` | – | text converted by the key type | – | yes | R, M, W, WS, O, L, S | Value. For booleans, `true`/`false`, `yes`/`no`, `1`/`0` or `on`/`off`. |

##### Options

None.

#### Output

Text: a confirmation with the converted value and a notice when the key is outside the schema. `data` holds `key`, `value`, `file` and `unknownKey`.

#### Persistent effects

Creates or updates `~/.setupvibe/settings.json` with two-space indentation.

#### Permissions

Write access to the data folder.

#### Refusals and exit codes

A value outside the type or the accepted list: `CONFIG` (3). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

`shell.agentAliases` has no effect on the Windows host of this edition, because it writes no shell configuration. `output.format = json` changes the default format of every command.

#### Examples

```powershell
{{bin}} config set tui.initialTab wsl   # TUI opens on the distributions
```

```powershell
{{bin}} config set output.format json   # JSON as the default output
```

```powershell
{{bin}} config set tui.theme terminal   # palette with the terminal colors
```

```powershell
{{bin}} config set tui.icons off   # boolean through the `off` form
```

```powershell
{{bin}} config set tui.language en --json   # confirmation as JSON
```

### `{{bin}} config unset`

Remove a key from the file; it falls back to its default, if any. The `rm` alias does the same.

#### Syntax

```text
{{bin}} config unset <key>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | dot-notation text | – | yes | R, M, W, WS, O, L, S | Key to remove from the file. |

##### Options

None.

#### Output

Text: a confirmation or a notice that the key was not stored. `data` holds `key` and `removed`.

#### Persistent effects

Rewrites `settings.json` only when something was removed.

#### Permissions

Write access to the data folder.

#### Refusals and exit codes

Invalid JSON: `CONFIG` (3). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

A missing key is not an error: it exits with 0 and `removed = false`.

#### Examples

```powershell
{{bin}} config unset tui.initialTab   # TUI opens on the Home again
```

```powershell
{{bin}} config rm output.format   # same effect through the alias
```

```powershell
{{bin}} config unset tui.theme --json   # `removed` as JSON
```

```powershell
{{bin}} config unset tui.language   # language back to `pt-BR`
```

```powershell
{{bin}} config unset tui.mouse   # mouse back to the `true` default
```

### `{{bin}} config path`

Print the data folder and the file paths.

#### Syntax

```text
{{bin}} config path
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with `Directory`, `settings.json`, `credentials.json` and `master.key`. `data` holds `base`, `settings`, `credentials` and `masterKey`.

#### Persistent effects

None. The folder is not created.

#### Permissions

None.

#### Refusals and exit codes

No refusal of its own. Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

On Windows, the folder is `%USERPROFILE%\.setupvibe`. `SETUPVIBE_HOME` points the paths to another folder.

#### Examples

```powershell
{{bin}} config path   # folder and files
```

```powershell
{{bin}} config path --json   # paths as JSON
```

```powershell
{{bin}} config path --no-color   # table without colors
```

```powershell
{{bin}} config path --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # object with `base` and the files
```

```powershell
{{bin}} config path | Select-String settings   # only the `settings.json` row
```

### `{{bin}} config schema`

List the known keys with type, default and description.

#### Syntax

```text
{{bin}} config schema
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with key, description, type and default. `data.keys` holds `key`, `type`, `default`, `description` and `values` for enums.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

No refusal of its own. Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Keys outside the schema are accepted by `set` with `unknownKey = true`. The full table is in [configuration.md](configuration.md).

#### Examples

```powershell
{{bin}} config schema   # keys with type and default
```

```powershell
{{bin}} config schema --json   # full schema as JSON
```

```powershell
{{bin}} config schema | Select-String enum   # only the enum keys
```

```powershell
{{bin}} config schema --no-color   # table without colors
```

```powershell
{{bin}} config schema --json | ConvertFrom-Json   # PowerShell object with `keys`
```

### `{{bin}} credentials`

Group the AES-256-GCM encrypted secret vault in `~/.setupvibe/credentials.json`. The `cred` alias does the same.

#### Syntax

```text
{{bin}} credentials <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints the help and exits with 2.

#### Output

Depends on the subcommand. No subcommand shows the full value without `--reveal`. Without a subcommand, it prints the help and exits with 2.

#### Persistent effects

Writes `credentials.json` and `master.key`. `clear` deletes the vault; `rotate-key` replaces the key.

#### Permissions

Write access to the user data folder.

#### Refusals and exit codes

Unreadable vault, missing master key or missing credential: `CREDENTIALS` (4). A path missing during access: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Cancelled input: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

The key comes from `SETUPVIBE_MASTER_KEY` or from `master.key`. The commands of this edition read no credentials today; the vault stays available to MCP and scripts. No MCP tool returns a credential value.

#### Examples

```powershell
{{bin}} credentials set github.token   # stores it without echo
```

```powershell
{{bin}} credentials get github.token   # masked value
```

```powershell
{{bin}} credentials list   # saved names, without values
```

```powershell
{{bin}} cred status   # file, key source and count, through the alias
```

```powershell
{{bin}} credentials remove github.token   # deletes one credential
```

### `{{bin}} credentials set`

Save or replace a credential. The value is read without echo or from stdin.

#### Syntax

```text
{{bin}} credentials set <name> [--stdin]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | lower-case letters, digits, `.`, `-` and `_` | – | yes | R, M, W, WS, O, L, S | Credential name, such as `openai.api_key`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Reads the value from the first stdin line, even on an interactive terminal. |

#### Output

Text: a confirmation with the vault path. `data` holds `name`, `file` and `saved`.

#### Persistent effects

Creates or updates `credentials.json`. On the first write, without a key in the environment, creates `master.key`.

#### Permissions

A terminal to type without echo; without a terminal or with `--stdin`, reads the first stdin line.

#### Refusals and exit codes

Invalid name or empty value: `USAGE` (2). Failure to prepare the vault folder: `CONFIG` (3). Key or vault failure: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The value never comes through an argument, so it stays out of the PowerShell history and the process list. One credential per run.

#### Examples

```powershell
{{bin}} credentials set github.token   # asks for the value without echo
```

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin   # value from a PowerShell variable
```

```powershell
{{bin}} credentials set openai.api_key --json   # confirmation as JSON
```

```powershell
Get-Content token.txt -TotalCount 1 | {{bin}} credentials set api.token --stdin   # first line of a file
```

```powershell
{{bin}} credentials set tailscale.auth_key   # replaces the value when the name exists
```

### `{{bin}} credentials get`

Show a masked credential. `--reveal` shows the full value.

#### Syntax

```text
{{bin}} credentials get <name> [--reveal]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | lower-case letters, digits, `.`, `-` and `_` | – | yes | R, M, W, WS, O, L, S | Credential name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the full value; in JSON, the field becomes `value`. |

#### Output

Without `--reveal`: text with the mask and `data` with `name`, `masked` and `length`. With `--reveal`: text with the value and `data` with `name` and `value`.

#### Persistent effects

None.

#### Permissions

None; with `--reveal`, the value shows on the terminal.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Missing credential or unreadable vault: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Unreadable file: `PERMISSION` (7). Cancelled input: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

In an agent, `--reveal` records the secret in the session history; prefer handing the value straight to the program that needs it.

#### Examples

```powershell
{{bin}} credentials get github.token   # masked value
```

```powershell
{{bin}} credentials get github.token --reveal   # full value
```

```powershell
{{bin}} credentials get github.token --json   # name, mask and length
```

```powershell
{{bin}} credentials get github.token --reveal --json   # value in `data.value`
```

```powershell
{{bin}} credentials get nao.existe ; $LASTEXITCODE   # checks exit code 4
```

### `{{bin}} credentials list`

List saved names, without values. The `ls` alias does the same.

#### Syntax

```text
{{bin}} credentials list
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: one name per line, or an empty-vault notice. `data` holds `count` and `names`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Unreadable vault: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Unreadable file: `PERMISSION` (7). Cancelled input: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

A missing vault returns an empty list and exits with 0.

#### Examples

```powershell
{{bin}} credentials list   # saved names
```

```powershell
{{bin}} credentials ls   # same effect through the alias
```

```powershell
{{bin}} credentials list --json   # `count` and `names`
```

```powershell
{{bin}} credentials list | Measure-Object -Line   # how many credentials exist
```

```powershell
{{bin}} credentials list --no-color   # list without colors
```

### `{{bin}} credentials remove`

Remove a credential from the vault. The `rm` alias does the same.

#### Syntax

```text
{{bin}} credentials remove <name>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | lower-case letters, digits, `.`, `-` and `_` | – | yes | R, M, W, WS, O, L, S | Name of the credential to delete. |

##### Options

None.

#### Output

Text: a confirmation or a notice that the credential did not exist. `data` holds `name` and `removed`.

#### Persistent effects

Rewrites `credentials.json` without the credential.

#### Permissions

Write access to the vault.

#### Refusals and exit codes

Invalid name: `USAGE` (2). Failure to prepare the folder: `CONFIG` (3). Vault failure: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Cancelled input: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

A missing name is not an error: it exits with 0 and `removed = false`. The master key does not change.

#### Examples

```powershell
{{bin}} credentials remove github.token   # deletes the credential
```

```powershell
{{bin}} credentials rm github.token   # same effect through the alias
```

```powershell
{{bin}} credentials remove github.token --json   # `removed` as JSON
```

```powershell
{{bin}} credentials remove antiga.chave ; $LASTEXITCODE   # a missing name exits with 0
```

```powershell
{{bin}} cred rm tailscale.auth_key   # group and subcommand aliases together
```

### `{{bin}} credentials status`

Show the file, the master key source and the number of credentials.

#### Syntax

```text
{{bin}} credentials status
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

Text: a table with `File`, `Cipher`, `Master key` and `Credentials`, followed by the names. `data` holds `file`, `exists`, `masterKeySource` (`env`, `file` or `none`), `count`, `names`, `masterKeyVariable` and `algorithm`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

No refusal of its own: an unreadable vault shows as an empty list. Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Decrypts no values; it only reads the names.

#### Examples

```powershell
{{bin}} credentials status   # file, cipher, key and count
```

```powershell
{{bin}} credentials status --json   # full state for an agent
```

```powershell
{{bin}} credentials status | Select-String Master   # only the key source
```

```powershell
{{bin}} cred status --json   # through the alias, as JSON
```

```powershell
{{bin}} credentials status --no-color   # table without colors
```

### `{{bin}} credentials clear`

Delete the whole `credentials.json` and keep `master.key`. Asks for confirmation on a terminal.

#### Syntax

```text
{{bin}} credentials clear [--yes]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R, M, W, WS, O, L, S | Deletes without asking. |

#### Output

Text: a confirmation or a notice that there was no vault. `data` holds `file` and `deleted`.

#### Persistent effects

Deletes the encrypted vault. The master key and the other files stay.

#### Permissions

On a terminal, it asks first. Without a terminal and without `--yes`, it counts as a no.

#### Refusals and exit codes

Vault failure: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). A no answer, or no `--yes` outside a terminal: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Deleted values cannot be recovered. To replace the key, use `rotate-key`.

#### Examples

```powershell
{{bin}} credentials clear   # asks before deleting
```

```powershell
{{bin}} credentials clear --yes   # deletes without asking
```

```powershell
{{bin}} credentials clear -y   # short form of `--yes`
```

```powershell
{{bin}} credentials clear --yes --json   # `deleted` as JSON
```

```powershell
{{bin}} credentials clear --json ; $LASTEXITCODE   # without a terminal and `--yes`, exits with 130
```

### `{{bin}} credentials rotate-key`

Re-encrypt the vault with a new master key and write `master.key`.

#### Syntax

```text
{{bin}} credentials rotate-key [--from-env]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Uses the 64 hex characters of `SETUPVIBE_MASTER_KEY` as the new key and reads the current one from `master.key`. |

#### Output

Text: a confirmation. `data` holds `rotated` and `source` (`env` or `file`).

#### Persistent effects

Replaces `master.key` and re-encrypts `credentials.json`.

#### Permissions

Write access to the vault.

#### Refusals and exit codes

No vault, or a variable that is missing or malformed: `CREDENTIALS` (4). A missing path: `NOT_FOUND` (6). Write failure: `PERMISSION` (7). Cancelled input: `INTERRUPTED` (130). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Without `--from-env`, the new key is random; afterward, remove the old variable from the session with `Remove-Item Env:SETUPVIBE_MASTER_KEY`. On failure, the original vault stays.

#### Examples

```powershell
{{bin}} credentials rotate-key   # random new key
```

```powershell
{{bin}} credentials rotate-key --from-env   # new key from the variable
```

```powershell
{{bin}} credentials rotate-key --json   # `source` as JSON
```

```powershell
{{bin}} credentials rotate-key --from-env --json   # rotation from the variable, as JSON
```

```powershell
{{bin}} credentials rotate-key ; $LASTEXITCODE   # without a vault, checks code 4
```

### `{{bin}} mcp`

Start the Model Context Protocol server over stdio, with the WSL edition as the connection default.

#### Syntax

```text
{{bin}} mcp [--list [--http]]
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

With `--list`, text with `Tools`, `Resources` and `Prompts`, and `data` with `name`, `version`, `tools`, `resources` and `prompts`. Without `--list`, the process speaks JSON-RPC on stdin and stdout until the client closes.

#### Persistent effects

None by itself. Tools run the same CLI and have the effects of the commands they call.

#### Permissions

The same as the binary. The `wsl_distro` tool with `init` may need an elevated PowerShell, like the CLI.

#### Refusals and exit codes

`--http` without `--list`: `USAGE` (2); the MCP over HTTP runs inside the service (`service mcp-url --rotate`).

Failure to start or loss of the transport: `MCP` (9). A failing tool returns the error in its response without stopping the server. Runs on any system; tools refuse with 11 outside a Windows x64 client. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Nothing but JSON-RPC goes to stdout. With the `wsl` prefix, tools use the WSL edition when a call has no `edition`. Tools and fields are in [mcp.md](mcp.md).

#### Examples

```bash
{{bin}} mcp --list --http   # catalog of the MCP over HTTP of the service
```

```powershell
{{bin}} mcp   # starts the server for the MCP client
```

```powershell
{{bin}} mcp --list   # lists tools, resources and prompts
```

```powershell
{{bin}} mcp --list --json   # full catalog for an agent
```

```powershell
{{bin}} mcp install --dry-run   # plan of the agent registration
```

```powershell
{{bin}} mcp --list | Select-String wsl_distro   # checks the distributions tool
```

### `{{bin}} mcp install`

Register the SetupVibe MCP server in the Claude Code, Codex and OpenCode found on the host.

#### Syntax

```text
{{bin}} mcp install [--dry-run]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the commands and the file that would change, without changing anything. |

#### Output

Text: each configured agent, the skipped ones (`- <agent>: not installed`) and the log path. `data` holds `dryRun`, `skipped` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

In Claude Code, `claude mcp add --scope user setupvibe`. In Codex, `codex mcp add setupvibe`. In OpenCode, the `mcp.setupvibe` block in `~/.config/opencode/opencode.json`, with a `.setupvibe.bak` copy before the first change. The registered command is this executable followed by the active edition and `mcp`, such as `setupvibe wsl mcp`, so the agent uses this edition even without a saved edition. Writes a log to `~/.setupvibe/logs/`.

#### Permissions

Write access to the agent files. Needs neither a TTY nor elevation.

#### Refusals and exit codes

A failed step: `PARTIAL` (10). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

A missing agent is skipped. Running it again changes nothing already configured. The registered server picks the edition from the saved one and, without it, uses `windows`, which also has the `wsl_distro` tool.

#### Examples

```powershell
{{bin}} mcp install   # registers in the agents found
```

```powershell
{{bin}} mcp install --dry-run   # shows the commands and the file
```

```powershell
{{bin}} mcp install --json   # skipped agents and results as JSON
```

```powershell
{{bin}} mcp install --dry-run --json   # plan as JSON
```

```powershell
{{bin}} mcp install --no-color   # output without colors
```

### `{{bin}} doctor`

Check Windows, virtualization, the WSL backend and pending restarts.

#### Syntax

```text
{{bin}} doctor
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds `client` (Windows client), `firmware` (virtualization enabled in the firmware, or `null`), `hypervisor` (hypervisor present, or `null`), `reboot` (a pending CBS or Windows Update restart), `installed` (`wsl.exe` on the PATH), `ready`, `status` (output of `wsl.exe --status`) and `version` (output of `wsl.exe --version`). `ready` is `true` when `wsl.exe --status` exits with 0, no restart is pending and the firmware or the hypervisor report virtualization.

#### Persistent effects

None. Reads Windows through `powershell.exe` (CIM and registry) and runs `wsl.exe --status` and `wsl.exe --version`.

#### Permissions

A regular user, without elevation.

#### Refusals and exit codes

The Windows reading through `powershell.exe` failed or returned data in an unexpected shape: `CONFIG` (3). Without `powershell.exe`: `NOT_FOUND` (6). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Exits with 0 even when `ready` is `false`; for a code that reflects the state, use `check`. This doctor has no `--fix`. In the TUI, this diagnosis is in the WSL module, through the Diagnose host action. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} doctor   # host diagnosis
```

```powershell
{{bin}} doctor --json   # envelope with `ready` and the host fields
```

```powershell
{{bin}} doctor --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # the `data` object in PowerShell
```

```powershell
{{bin}} doctor | Select-String reboot   # only the pending restart
```

```powershell
{{bin}} doctor --no-color   # diagnosis without colors
```

### `{{bin}} init`

Enable WSL 2 and create or adopt the Debian distribution with the given name.

#### Syntax

```text
{{bin}} init [name] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | `Debian` | no | WS | Name of the Debian distribution to create or adopt. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Shows the plan without taking the lock, writing a receipt or waking a distribution. |

#### Output

With `--dry-run`, the text `Plan for init <name> (dry run, nothing changed):` and the numbered steps with their argv; `data` holds `dryRun`, `provider` (`wsl`), `action`, `target`, `steps` (`id`, `description`, `argv`), `system` (the same object as `doctor`, without `ready`) and `installed`. In the run, the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt). `adopted` says whether the distribution already existed.

#### Persistent effects

Without `wsl.exe`, enables the `VirtualMachinePlatform` and `Microsoft-Windows-Subsystem-Linux` features with `dism.exe /Online /Enable-Feature /All /NoRestart`. With the backend stopped, runs `wsl.exe --install --no-distribution`. Runs `wsl.exe --set-default-version 2`. Installs Debian with `wsl.exe --install --distribution Debian --no-launch`, adding `--name <name>` when the name is not `Debian`, or adopts the registered distribution with that name. Checks for Debian 12 or 13 and writes the receipt to `~/.setupvibe/virtualization/wsl/<GUID>.json`. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

Enabling Windows features needs an elevated PowerShell of the same user; without elevation, `dism.exe` refuses and the command exits with 7. The distribution is registered for the user running the command.

#### Refusals and exit codes

A pending restart, before any step and also in `--dry-run`, or a restart request from `dism.exe` or `wsl.exe` (code 3010): `REBOOT_PENDING` (20). Virtualization disabled in the firmware without a hypervisor, a `dism.exe` failure, a backend or install failure, or a WSL 1 distribution: `CONFIG` (3). No `dism.exe`: `NOT_FOUND` (6). `dism.exe` without elevation (740 or 5): `PERMISSION` (7). `wsl.exe` still missing after the features, or no registration after the install: `PARTIAL` (10), asking you to finish the first start in Windows. A distribution that is not Debian 12 or 13: `UNSUPPORTED_SYSTEM` (11). Another WSL operation in progress: `LOCKED` (30). Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

After a restart, sign in as the same user and run `init` again: steps already done are skipped. `init` does not prepare Remote inside the distribution; use `distro provision` for that. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} init --dry-run   # plan with the default `Debian` name
```

```powershell
{{bin}} init   # enables WSL 2 and installs or adopts Debian
```

```powershell
{{bin}} init Debian-dev --dry-run   # plan for a second distribution with another name
```

```powershell
{{bin}} init --dry-run --json   # steps and host state as JSON
```

```powershell
{{bin}} init "Debian Lab" --json   # name with a space, result as JSON
```

### `{{bin}} distro`

Group the administration of the WSL 2 distributions of the current Windows user.

#### Syntax

```text
{{bin}} distro <subcommand> [options]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

Without a subcommand, the group prints the help and exits with 2.

#### Output

Depends on the subcommand. Without one, it prints the help and exits with 2; with `--json`, the help comes in `data.help`.

#### Persistent effects

`install`, `start`, `stop`, `provision`, `export`, `import` and `remove` change the host under the lock `~/.setupvibe/virtualization/wsl/lock.sqlite`. `list`, `status` and `shell` take no lock.

#### Permissions

A regular user. The subcommands act only on the distributions registered for that user, read from `HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss`.

#### Refusals and exit codes

A missing or unknown subcommand: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The table of each subcommand is in the following sections. For Linux tools, enter the distribution and use `setupvibe remote`.

#### Examples

```powershell
{{bin}} distro list   # registered distributions and state
```

```powershell
{{bin}} distro status Debian   # registration and guest state
```

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plan of the Remote preparation
```

```powershell
{{bin}} distro export Debian D:\backup\debian.tar   # copy of the distribution in a file
```

```powershell
{{bin}} distro remove Debian --confirm Debian --dry-run   # removal plan
```

### `{{bin}} distro list`

List the distributions registered for the user, or the images offered online.

#### Syntax

```text
{{bin}} distro list [--available]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | no | WS | Lists the images of the Microsoft online catalog instead of the registered distributions. |

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. Without `--available`, `data` holds `source: "installed"` and `items`, each with the record fields (`id`, `name`, `version`, `defaultUid`, `state`, `nextAction`, `receipt`, `distro`, `user`, `remote`) and `inspected`. A running distribution also holds `networkMode`, `systemd`, `defaultUser`, `init` and `osRelease`. With `--available`, `data` holds `source: "online"` and `items` with `name` and `description`.

#### Persistent effects

None. Reads the Windows registry and runs `wsl.exe --list --running --quiet`; with `--available`, `wsl.exe --list --online`.

#### Permissions

A regular user.

#### Refusals and exit codes

Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. The Windows reading through `powershell.exe` failed or returned data in an unexpected shape: `CONFIG` (3). A `wsl.exe` failure or an online catalog in an unexpected shape: `CONFIG` (3). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

Stopped distributions are not started for the read: they come with `inspected: false`. `--available` needs the network. Same effect as `{{bin}} list`.

#### Examples

```powershell
{{bin}} distro list   # registered distributions
```

```powershell
{{bin}} distro list --available   # online catalog images
```

```powershell
{{bin}} distro list --json   # record and state as JSON
```

```powershell
{{bin}} distro list --available --json   # catalog as JSON
```

```powershell
{{bin}} distro list --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # object with `items` and `source`
```

### `{{bin}} distro install`

Install Debian under this name, or adopt the Debian distribution already registered with it.

#### Syntax

```text
{{bin}} distro install <name> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the Debian distribution to install or adopt. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | WS | Shows whether the distribution will be adopted or installed, without writing anything. |

#### Output

With `--dry-run`, the plan: `adopt` or `install` (with the `wsl.exe` argv) and `debian`. In the run, the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt). `adopted` says whether the distribution already existed.

#### Persistent effects

With no registration under this name, runs `wsl.exe --install --distribution Debian --no-launch`, adding `--name <name>` when the name is not `Debian`. Checks for Debian 12 or 13 as root in the guest and writes the receipt to `~/.setupvibe/virtualization/wsl/<GUID>.json`. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

A regular user, with WSL already enabled (`init`).

#### Refusals and exit codes

A restart request during the install (code 3010): `REBOOT_PENDING` (20). An install failure or a WSL 1 distribution: `CONFIG` (3). No registration after the install: `PARTIAL` (10). A distribution that is not Debian 12 or 13: `UNSUPPORTED_SYSTEM` (11). Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Another WSL operation: `LOCKED` (30). Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Installs Debian only; other catalog images are not accepted. Unlike `init`, it neither enables Windows features nor checks for a pending restart first. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} distro install Debian --dry-run   # plan: adopt or install
```

```powershell
{{bin}} distro install Debian   # installs or adopts Debian
```

```powershell
{{bin}} distro install Debian-work --dry-run   # second instance with another name
```

```powershell
{{bin}} distro install Debian-work --json   # record and `adopted` as JSON
```

```powershell
{{bin}} distro install "Debian Lab" --dry-run --json   # name with a space, plan as JSON
```

### `{{bin}} distro status`

Show the distribution record and, when it is running, the guest state.

#### Syntax

```text
{{bin}} distro status <name>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |

##### Options

None.

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt). `inspected` says whether the guest was read; when it is `true`, it also holds `distro` (the `/etc/os-release` `ID`), `networkMode` (from `wslinfo --networking-mode`), `systemd` (from `systemctl is-system-running`), `defaultUser`, `init` (process 1), `osRelease` and `remote` (the output of `/usr/local/bin/setupvibe --version`).

#### Persistent effects

None. A stopped distribution is not started.

#### Permissions

A regular user. Guest reads run as root through `wsl.exe --exec`, with a five-second limit each.

#### Refusals and exit codes

A name that is not registered: `NOT_FOUND` (6), with `details.name`. Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. The Windows reading through `powershell.exe` failed or returned data in an unexpected shape: `CONFIG` (3). Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

A field the guest does not report within the limit comes as `null`. To read a stopped distribution in full, run `distro start` first.

#### Examples

```powershell
{{bin}} distro status Debian   # record and state
```

```powershell
{{bin}} distro status Debian --json   # guest fields as JSON
```

```powershell
{{bin}} distro status debian   # the lookup ignores case
```

```powershell
{{bin}} distro status Debian-work --json   # another instance, as JSON
```

```powershell
{{bin}} distro status Debian | Select-String state   # only the state line
```

### `{{bin}} distro start`

Start the distribution and keep it running in the background.

#### Syntax

```text
{{bin}} distro start <name>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |

##### Options

None.

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt).

#### Persistent effects

With the distribution stopped, starts `wsl.exe -d <name> --user root --exec /bin/sleep infinity` in the background, which keeps it running after SetupVibe exits, and waits up to 30 seconds for the `running` state. Already running, nothing changes. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

A regular user.

#### Refusals and exit codes

The distribution did not reach `running` in time: `CONFIG` (3), with the observed state in `details`. A name that is not registered: `NOT_FOUND` (6), with `details.name`. Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Another WSL operation: `LOCKED` (30). Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Has no `--dry-run`. The `sleep` process lasts until `distro stop` or `wsl.exe --shutdown`. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} distro start Debian   # starts the distribution
```

```powershell
{{bin}} distro start Debian --json   # final state as JSON
```

```powershell
{{bin}} distro start Debian-work   # starts another instance
```

```powershell
{{bin}} distro start Debian ; {{bin}} distro status Debian   # starts and reads the guest
```

```powershell
{{bin}} distro start "Debian Lab"   # name with a space
```

### `{{bin}} distro stop`

Shut the distribution down.

#### Syntax

```text
{{bin}} distro stop <name>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |

##### Options

None.

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt).

#### Persistent effects

With the distribution running, runs `wsl.exe --terminate <name>` and waits up to six seconds for the `stopped` state. Already stopped, nothing changes. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

A regular user.

#### Refusals and exit codes

The distribution did not reach `stopped` in time, or `wsl.exe --terminate` failed: `CONFIG` (3). A name that is not registered: `NOT_FOUND` (6), with `details.name`. Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Another WSL operation: `LOCKED` (30). Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Has no `--dry-run`. Processes inside the distribution end without notice; save your work first.

#### Examples

```powershell
{{bin}} distro stop Debian   # shuts the distribution down
```

```powershell
{{bin}} distro stop Debian --json   # final state as JSON
```

```powershell
{{bin}} distro stop Debian-work   # shuts another instance down
```

```powershell
{{bin}} distro stop Debian ; $LASTEXITCODE   # checks the exit code
```

```powershell
{{bin}} distro stop "Debian Lab" --json   # name with a space, as JSON
```

### `{{bin}} distro shell`

Open an interactive terminal in the distribution, with its default user.

#### Syntax

```text
{{bin}} distro shell <name>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |

##### Options

None.

#### Output

The distribution terminal, in the same console. On exit, the envelope holds the distribution record.

#### Persistent effects

Runs `wsl.exe --distribution <name>` with the terminal handed to WSL. The distribution starts if it was stopped.

#### Permissions

Needs stdin and stdout on an interactive terminal. Takes no lock.

#### Refusals and exit codes

With `--json`, through MCP or without a terminal: `NO_TTY` (8). A shell that exits with a non-zero code: `CONFIG` (3). A name that is not registered: `NOT_FOUND` (6), with `details.name`. Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Invalid name: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The shell exit code is not passed through: any non-zero exit becomes 3. For a single command, use `wsl.exe -d <name> -- <command>` directly.

#### Examples

```powershell
{{bin}} distro shell Debian   # terminal in Debian
```

```powershell
{{bin}} distro shell debian   # the lookup ignores case
```

```powershell
{{bin}} distro shell Debian-work   # terminal in another instance
```

```powershell
{{bin}} distro shell Debian --json   # refused with 8: the shell needs a terminal
```

```powershell
{{bin}} distro shell "Debian Lab"   # name with a space
```

### `{{bin}} distro provision`

Install the Linux binary of the same version in the Debian guest and run the Remote edition for the given login.

#### Syntax

```text
{{bin}} distro provision <name> --user <login> [--ssh-key <key-or-file>] [--nopasswd] [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Debian distribution on WSL 2 where Remote is prepared. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | Linux login: `[a-z_][a-z0-9_-]{0,31}` | – | yes | WS | Personal login in the guest. `root` and service accounts are refused. |
| `--ssh-key` `<key-or-file>` | – | public key (`ssh-`, `sk-` or `ecdsa-`) or the file path | – | no | WS | Public key authorized for the login in the guest. |
| `--nopasswd` | – | flag | `false` | no | WS | Grants passwordless sudo to the login while Remote is prepared. |
| `--dry-run` | – | flag | `false` | no | WS | Shows the host and guest steps without touching the guest. |

#### Output

With `--dry-run`, the plan with the `debian`, `signature`, `binary` and `remote` steps, and `data.current` with the distribution record. In the run, the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt). The receipt then holds `user`, `version`, `arch`, `sha256`, `signature` (`verified` or `skipped`), `binary` (`kept` or `installed`) and `provisionedAt`.

#### Persistent effects

On the host, downloads the version's `SHA256SUMS` and checks its Sigstore signature with cosign, when it is on the PATH. In the guest, as root: checks for Debian 12 or 13 on x64 or arm64; keeps `/usr/local/bin/setupvibe` when it is already the same version with the same SHA-256, or downloads only `setupvibe-linux-<arch>` from the release, compares the SHA-256 and installs it with mode 0755; installs `ca-certificates` and `curl` through APT when missing; runs `setupvibe remote init --user <login> --non-interactive --yes --json`, with `--ssh-key` and `--nopasswd` when given. Updates the distribution receipt. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

A regular user on the host. WSL enters the guest as root. The distribution must use WSL 2.

#### Refusals and exit codes

An invalid login or an unreadable or invalid public key: `USAGE` (2). A WSL 1 distribution, a failing guest command or a SHA-256 mismatch: `CONFIG` (3). `SHA256SUMS` unreachable, missing the asset or with an invalid signature: `NETWORK_OR_API` (5). A guest that is not Debian 12 or 13, or a CPU other than x64 and arm64: `UNSUPPORTED_SYSTEM` (11). Remote in the guest returns its own code, passed through here: `PERMISSION` (7), `ROOT` (12), `SUDO_PASSWORD` (13), `NETWORK_OR_API` (5) or `INTERRUPTED` (130); a code without a name becomes `PARTIAL` (10). A name that is not registered: `NOT_FOUND` (6), with `details.name`. Another WSL operation: `LOCKED` (30). No `--user`: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without cosign on the host, only the SHA-256 is checked and the plan says so. The preparation follows the Remote contract; what it installs is in `setupvibe remote --skill`. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plan with the host and guest steps
```

```powershell
{{bin}} distro provision Debian --user ana   # prepares Remote for `ana`
```

```powershell
{{bin}} distro provision Debian --user ana --ssh-key $env:USERPROFILE\.ssh\id_ed25519.pub   # authorizes the Windows key in the guest
```

```powershell
{{bin}} distro provision Debian --user ana --nopasswd --json   # passwordless sudo, result as JSON
```

```powershell
{{bin}} distro provision Debian-work --user=dev --dry-run --json   # another instance, plan as JSON
```

### `{{bin}} distro export`

Export the distribution to a new file on a Windows drive.

#### Syntax

```text
{{bin}} distro export <name> <file>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |
| `file` | – | absolute path on a Windows drive, such as `D:\backup\debian.tar` | – | yes | WS | New file that receives the export. It must not exist. |

##### Options

None.

#### Output

The text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds `name` and `file`.

#### Persistent effects

Creates a temporary `.setupvibe-export-*` folder next to the target, runs `wsl.exe --export <name>` into it and publishes the complete file at the target in one step, through a hard link. The temporary folder is deleted at the end, with or without a failure. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

Write access to the target folder, on the same drive.

#### Refusals and exit codes

A path that is not absolute on a Windows drive, with a forbidden character or a reserved name (`CON`, `NUL`, `COM1`): `USAGE` (2). A target that already exists, a `wsl.exe` failure or an empty export: `CONFIG` (3). A missing target folder: `NOT_FOUND` (6). No permission on the folder: `PERMISSION` (7). A name that is not registered: `NOT_FOUND` (6), with `details.name`. Another WSL operation: `LOCKED` (30). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Has no `--dry-run`; MCP describes the step without running it. The target must support hard links, as NTFS does. The file feeds `distro import`. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} distro export Debian D:\backup\debian.tar   # full copy of the distribution
```

```powershell
{{bin}} distro export Debian C:\Users\ana\debian-2026-12-06.tar --json   # file path as JSON
```

```powershell
{{bin}} distro export Debian-work D:/backup/work.tar   # forward slashes also work
```

```powershell
{{bin}} distro export Debian "D:\Minhas copias\debian.tar"   # folder with a space
```

```powershell
{{bin}} distro export Debian D:\backup\debian.tar ; $LASTEXITCODE   # repeated, exits with 3: the target exists
```

### `{{bin}} distro import`

Import an export file as a new WSL 2 distribution.

#### Syntax

```text
{{bin}} distro import <name> <file> --dir <folder> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | New name of the imported distribution. It must not be registered. |
| `file` | – | absolute path on a Windows drive, such as `D:\backup\debian.tar` | – | yes | WS | Existing export file. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dir` `<folder>` | – | absolute path on a Windows drive | – | yes | WS | Empty folder, or one that does not exist yet, that receives the distribution virtual disk. |
| `--dry-run` | – | flag | `false` | no | WS | Checks the file and the folder and shows the `wsl.exe --import` argv. |

#### Output

With `--dry-run`, the plan with the `import` step and `data.current` (`null` when the name is free). In the run, the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds the distribution record: `id` (the WSL registry GUID), `name`, `version` (1 or 2), `defaultUid`, `state` (`running` or `stopped`), `nextAction`, `receipt` (the SetupVibe receipt or `null`), `distro`, `user` and `remote` (the Remote version stored in the receipt).

#### Persistent effects

Runs `wsl.exe --import <name> <folder> <file> --version 2` and writes the receipt with `imported` (`file`, `directory`, `size` and `mtimeMs`). Repeating the same import, with the same untouched file and the same folder, returns the record without importing again. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

Read access to the file and write access to the target folder.

#### Refusals and exit codes

An invalid path, or a `file` that is not a regular file: `USAGE` (2). A name already registered by another import, a folder that is not empty, a `wsl.exe` failure or no registration after the import: `CONFIG` (3). A missing file: `NOT_FOUND` (6). No permission: `PERMISSION` (7). No `--dir`: `USAGE` (2). Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Another WSL operation: `LOCKED` (30). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The imported distribution starts with root as its default user, as `wsl.exe --import` does; `distro provision` creates the personal login. SetupVibe tests simulate `wsl.exe` and PowerShell; behavior with the real WSL, the localized Windows messages and the wait times are confirmed only on a real machine.

#### Examples

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy --dry-run   # checks file and folder
```

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy   # imports as a new distribution
```

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir=D:\WSL\Debian-copy --json   # `--dir=` form, result as JSON
```

```powershell
{{bin}} distro import Lab D:/backup/debian.tar --dir D:/WSL/Lab --dry-run --json   # forward slashes, plan as JSON
```

```powershell
{{bin}} distro import "Debian Lab" "D:\Minhas copias\debian.tar" --dir "D:\WSL\Debian Lab"   # names and folders with spaces
```

### `{{bin}} distro remove`

Unregister the distribution and erase its data, after confirmation by name.

#### Syntax

```text
{{bin}} distro remove <name> --confirm <name> [--dry-run]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces; up to 128 characters | – | yes | WS | Name of the distribution registered in WSL. The lookup ignores case. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | text equal to the registered name | – | yes | WS | Repeats the exact distribution name, with the same case as the registry, to confirm that the data will be erased. |
| `--dry-run` | – | flag | `false` | no | WS | Shows the two removal steps without deleting anything. |

#### Output

With `--dry-run`, the plan with the `unregister` and `receipt` steps and `data.current`. In the run, the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds `name` and `removed: true`.

#### Persistent effects

Runs `wsl.exe --unregister <name>`, which erases the distribution virtual disk, checks that the registration is gone and deletes the SetupVibe receipt. Writes under the exclusive lock `~/.setupvibe/virtualization/wsl/lock.sqlite`; another WSL operation in progress returns `LOCKED` (30).

#### Permissions

A regular user who owns the distribution.

#### Refusals and exit codes

`--confirm` different from the registered name, case included: `USAGE` (2), asking you to export first. A registration that remains after `--unregister`, or a `wsl.exe` failure: `CONFIG` (3). A name that is not registered: `NOT_FOUND` (6), with `details.name`. Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. Another WSL operation: `LOCKED` (30). No `--confirm`: `USAGE` (2). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The distribution cannot be recovered afterward. To keep a copy, run `distro export` first.

#### Examples

```powershell
{{bin}} distro remove Debian --confirm Debian --dry-run   # removal plan
```

```powershell
{{bin}} distro remove Debian-copy --confirm Debian-copy   # erases the distribution and the receipt
```

```powershell
{{bin}} distro remove Lab --confirm=Lab --json   # `--confirm=` form, result as JSON
```

```powershell
{{bin}} distro remove debian --confirm debian --dry-run   # exits with 2: the registered name is `Debian`
```

```powershell
{{bin}} distro remove "Debian Lab" --confirm "Debian Lab" --dry-run --json   # name with a space, plan as JSON
```

### `{{bin}} list`

List the distributions registered on this Windows host. It is the common verb of every edition, with the same effect as `distro list`.

#### Syntax

```text
{{bin}} list [--available]
```

#### Arguments and options

##### Positional arguments

None.

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | no | WS | Lists the images offered for installation in the online catalog. |

#### Output

Same as `distro list`: the text output is the same object as `data`, printed as JSON with two-space indentation. `data` holds `source` (`installed` or `online`) and `items`.

#### Persistent effects

None. Reads the Windows registry and `wsl.exe`.

#### Permissions

A regular user.

#### Refusals and exit codes

Without `wsl.exe` on the PATH: `NOT_FOUND` (6), asking you to run `setupvibe wsl init`. The Windows reading through `powershell.exe` failed or returned data in an unexpected shape: `CONFIG` (3). A `wsl.exe` failure or a catalog in an unexpected shape: `CONFIG` (3). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

In this edition, `list` neither shows the item inventory nor accepts `--category` and `--check`, which other editions have. The single inventory item, `wsl`, shows in `setupvibe wsl --skill inventory`.

#### Examples

```powershell
{{bin}} list   # registered distributions
```

```powershell
{{bin}} list --available   # online catalog images
```

```powershell
{{bin}} list --json   # record and state as JSON
```

```powershell
{{bin}} list --available --json   # catalog as JSON
```

```powershell
{{bin}} list | Select-String running   # only running distributions
```

### `{{bin}} check`

Check that Windows is ready to run WSL 2 distributions and exit with 10 when it is not.

#### Syntax

```text
{{bin}} check
```

#### Arguments and options

##### Positional arguments

None.

##### Options

None.

#### Output

The same `data` as `doctor`, with `ready`. The text output is the same object as `data`, printed as JSON with two-space indentation.

#### Persistent effects

None. Runs the same diagnosis as `doctor`.

#### Permissions

A regular user, without elevation.

#### Refusals and exit codes

A host that is not ready (`ready: false`): `PARTIAL` (10). The Windows reading through `powershell.exe` failed or returned data in an unexpected shape: `CONFIG` (3). Without `powershell.exe`: `NOT_FOUND` (6). Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1). Invalid argument, option or subcommand: `USAGE` (2).

#### Limits

In this edition, `check` neither checks items nor accepts ids, as it does in other editions. It serves scripts that need a code: 0 ready, 10 pending.

#### Examples

```powershell
{{bin}} check   # 0 ready, 10 pending
```

```powershell
{{bin}} check --json   # `ready` and the host fields
```

```powershell
{{bin}} check ; $LASTEXITCODE   # shows the code in PowerShell
```

```powershell
{{bin}} check --json | ConvertFrom-Json | Select-Object -ExpandProperty data   # the `data` object in PowerShell
```

```powershell
{{bin}} check --no-color   # text without colors
```

### `{{bin}} docs`

Print the embedded documentation of this edition, whole or by topic. Same effect as `--skill`.

#### Syntax

```text
{{bin}} docs [topic] [--lang <language>]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | R, M, W, WS, O, L, S | Topic of the embedded documentation. Without it, prints everything. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG`, then `LANG` | no | R, M, W, WS, O, L, S | Language of the manuals. |

#### Output

Text: the Markdown, with `{{bin}}` replaced by `setupvibe wsl`. `data` holds `topic` (`all` without an argument) and `markdown`.

#### Persistent effects

None.

#### Permissions

None. Runs on any system, without requiring Windows.

#### Refusals and exit codes

A topic or language outside the list: `USAGE` (2). Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

`cli` and `reference` append the reference generated from the registry. `inventory` is generated from the embedded inventory, which in this edition has only the `wsl` item. Accepted topics are `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

#### Examples

```powershell
{{bin}} docs   # whole documentation
```

```powershell
{{bin}} docs cli   # CLI manual with the generated reference
```

```powershell
{{bin}} docs mcp --lang en   # MCP manual in English
```

```powershell
{{bin}} docs troubleshooting --lang pt-BR   # common problems in Portuguese
```

```powershell
{{bin}} docs exit-codes --json   # Markdown in `data.markdown`
```

### `{{bin}} completion`

Print the completion script generated from the registry for bash, zsh, fish or PowerShell.

#### Syntax

```text
{{bin}} completion <shell>
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Shell that receives the completion script. |

##### Options

None.

#### Output

Text: the script. `data` holds the script when called with `--json`.

#### Persistent effects

None. To use it, load the script in the session or the shell profile.

#### Permissions

None. Runs on any system.

#### Refusals and exit codes

A shell outside the list or missing: `USAGE` (2). Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

On the Windows host, use `powershell`: `setupvibe wsl completion powershell | Out-String | Invoke-Expression`. For the next session, add that line to the `$PROFILE` file. The script covers all seven editions.

#### Examples

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # completion in the current PowerShell session
```

```powershell
{{bin}} completion powershell   # prints the PowerShell script
```

```powershell
{{bin}} completion bash   # script for bash, such as Git Bash
```

```powershell
{{bin}} completion zsh   # script for zsh
```

```powershell
{{bin}} completion fish --json   # fish script as JSON
```
