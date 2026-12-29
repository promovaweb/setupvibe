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

Open the terminal interface on the Home, with one card per module: Logs, Tailscale, System, About and WSL.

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
{{bin}} tui --tab machine   # starts on the System module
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

### `{{bin}} ansible`

Takes care of Ansible projects: machines, variables, encrypted secrets, keys, playbooks, roles and collections, checks, ready templates, connection test and diagnosis.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`project`, `inventory`, `host`, `group`, `var`, `secret`, `playbook`, `adhoc`, `history`, `galaxy`, `module`, `lint`, `template`, `ping`, `facts`, `doctor`, `key`). The full example is in the Ansible concept page.

#### Examples

```powershell
{{bin}} ansible --help   # shows the subcommands
```

```powershell
{{bin}} ansible project init ~/infra --env production --dry-run   # plan of the first project
```

```powershell
{{bin}} ansible inventory show   # machines of the only project
```

```powershell
{{bin}} ansible ping   # tests the connection with all of them
```

```powershell
{{bin}} ansible doctor --json   # diagnosis in JSON
```

### `{{bin}} ansible project`

Registers, creates, lists, shows and removes Ansible projects.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`add`, `init`, `list`, `show`, `remove`).

#### Examples

```powershell
{{bin}} ansible project --help   # shows the subcommands
```

```powershell
{{bin}} ansible project list   # registered projects
```

```powershell
{{bin}} ansible project add ~/infra --dry-run   # plan to register a folder
```

```powershell
{{bin}} ansible project init ~/infra --dry-run   # plan of a new project
```

```powershell
{{bin}} ansible project show infra --json   # one project in JSON
```

### `{{bin}} ansible project add`

Registers the folder of a project that already exists. No file of it changes.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Each edition has its own list of projects.

#### Examples

```powershell
{{bin}} ansible project add ~/infra --dry-run   # plan, without registering
```

```powershell
{{bin}} ansible project add ~/infra   # uses the name of the folder
```

```powershell
{{bin}} ansible project add ~/infra --name production-servers   # chooses the name
```

```powershell
{{bin}} ansible project add ~/new-place/infra --name infra   # points to the new folder when the old one is gone
```

```powershell
{{bin}} ansible project add ~/infra --json   # result in JSON
```

### `{{bin}} ansible project init`

Creates a new project, with one inventory per environment, and registers it.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not create the key of the environment, run `git init` or create machines. The next step is `ansible host add`.

#### Examples

```powershell
{{bin}} ansible project init ~/infra --dry-run   # lists the files that would be created
```

```powershell
{{bin}} ansible project init ~/infra   # creates it with the production environment, after you confirm
```

```powershell
{{bin}} ansible project init ~/infra --env production --env staging --yes   # two environments, without asking
```

```powershell
{{bin}} ansible project init ~/infra --name servers --yes   # a name other than the folder
```

```powershell
{{bin}} ansible project init ~/infra --dry-run --json   # content of each file in JSON
```

### `{{bin}} ansible project list`

Lists the registered projects, with the folder and the environments.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Shows only the projects registered in this edition. It does not look for folders on the disk.

#### Examples

```powershell
{{bin}} ansible project list   # table of the projects
```

```powershell
{{bin}} ansible project list --json   # JSON envelope
```

```powershell
{{bin}} ansible project list --json | jq -r '.data.projects[].name'   # only the names
```

```powershell
{{bin}} ansible project list --json | jq '.data.projects[] | select(.exists == false)'   # projects whose folder is gone
```

```powershell
{{bin}} ansible project list --no-color   # without colors
```

### `{{bin}} ansible project show`

Shows what a project has: configuration, environments, playbooks, roles and requested collections.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Reads the files, without calling Ansible. The collections are the ones the project asks for, not the installed ones.

#### Examples

```powershell
{{bin}} ansible project show infra   # summary of the project
```

```powershell
{{bin}} ansible project show infra --json   # JSON envelope
```

```powershell
{{bin}} ansible project show infra --json | jq -r '.data.project.environments[].name'   # only the environments
```

```powershell
{{bin}} ansible project show infra --json | jq '.data.project.playbooks'   # only the playbooks
```

```powershell
{{bin}} ansible project show infra --json | jq '.data.project.warnings'   # only the warnings
```

### `{{bin}} ansible project remove`

Takes a project out of the list. The folder and the keys stay.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

To delete a key as well, run `ansible key remove` first.

#### Examples

```powershell
{{bin}} ansible project remove infra --dry-run   # shows what is kept
```

```powershell
{{bin}} ansible project remove infra   # asks first
```

```powershell
{{bin}} ansible project remove infra --yes   # without asking
```

```powershell
{{bin}} ansible project remove infra --dry-run --json   # plan in JSON
```

```powershell
{{bin}} ansible project remove infra --yes --json   # result in JSON
```

### `{{bin}} ansible inventory`

Reads the inventory of an environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`show`).

#### Examples

```powershell
{{bin}} ansible inventory --help   # shows the subcommand
```

```powershell
{{bin}} ansible inventory show   # only project and only environment
```

```powershell
{{bin}} ansible inventory show infra   # one project
```

```powershell
{{bin}} ansible inventory show infra --env staging   # another environment
```

```powershell
{{bin}} ansible inventory show --json   # JSON envelope
```

### `{{bin}} ansible inventory show`

Shows the machines, the tree of groups and the names of the secrets of an environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without the key of the environment, or with the wrong one, it shows only what is in open text and tells you. A machine marked `read only` comes from a file that SetupVibe does not edit. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible inventory show   # only project and only environment
```

```powershell
{{bin}} ansible inventory show infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible inventory show --project infra --env staging   # the same, only with options
```

```powershell
{{bin}} ansible inventory show infra --json   # JSON envelope
```

```powershell
{{bin}} ansible inventory show infra --json | jq -r '.data.hosts[].name'   # only the names of the machines
```

### `{{bin}} ansible host`

Shows, adds, changes and removes machines of an environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`show`, `add`, `set`, `remove`).

#### Examples

```powershell
{{bin}} ansible host --help   # shows the subcommands
```

```powershell
{{bin}} ansible host show web-01   # data and variables of a machine
```

```powershell
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run   # plan of a new machine
```

```powershell
{{bin}} ansible host set web-02 --port 2222 --dry-run   # plan of a change
```

```powershell
{{bin}} ansible host remove web-02 --dry-run --json   # plan of the removal in JSON
```

### `{{bin}} ansible host show`

Shows the address, the groups and the variables in use of a machine, each one with the file it comes from.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Reads the files of the project, without connecting to the machine. For data of its system, use `ansible facts`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible host show web-01   # only project and only environment
```

```powershell
{{bin}} ansible host show web-01 --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible host show web-01 --json   # JSON envelope
```

```powershell
{{bin}} ansible host show web-01 --json | jq '.data.host.groups'   # only the groups
```

```powershell
{{bin}} ansible host show web-01 --json | jq '.data.host.variables[] | {name, file, line}'   # where each variable comes from
```

### `{{bin}} ansible host add`

Adds a machine to the inventory file.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not create the server or test the access: run `ansible ping` afterwards. The group has to exist first; create it with `ansible group add`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --yes   # writes without asking
```

```powershell
{{bin}} ansible host add db-01 --address 10.0.0.21 --port 2222   # outside groups, with another port
```

```powershell
{{bin}} ansible host add app-01 --address 10.0.0.31 --group web --group app --env production --yes   # in two groups
```

```powershell
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run --json   # plan in JSON, with the digest
```

### `{{bin}} ansible host set`

Changes the address, the account, the port or the groups of a machine.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Changes only the inventory. The server is not altered. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible host set web-01 --address 10.0.0.15 --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible host set web-01 --address 10.0.0.15 --yes   # writes without asking
```

```powershell
{{bin}} ansible host set web-01 --user deploy --port 2222   # account and port
```

```powershell
{{bin}} ansible host set web-01 --group app --remove-group web --yes   # changes the group
```

```powershell
{{bin}} ansible host set web-01 --port 22 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible host remove`

Takes a machine out of every group of the inventory.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The server stays on and as it is. Delete the files of `host_vars` by hand if nothing else uses them. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible host remove web-02 --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible host remove web-02   # asks first
```

```powershell
{{bin}} ansible host remove web-02 --yes   # without asking
```

```powershell
{{bin}} ansible host remove web-02 --project infra --env staging --yes   # in another environment
```

```powershell
{{bin}} ansible host remove web-02 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group`

Creates and removes groups of an environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`add`, `remove`).

#### Examples

```powershell
{{bin}} ansible group --help   # shows the subcommands
```

```powershell
{{bin}} ansible group add web --dry-run   # plan of a new group
```

```powershell
{{bin}} ansible group add web --yes   # creates it without asking
```

```powershell
{{bin}} ansible group remove web --dry-run   # plan of the removal
```

```powershell
{{bin}} ansible group add web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group add`

Creates an empty group in the inventory file.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The name takes no hyphen, by a rule of Ansible itself. To put machines in the group, use `ansible host add` or `ansible host set`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible group add web --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible group add web --yes   # writes without asking
```

```powershell
{{bin}} ansible group add web_cache --parent web --yes   # inside another group
```

```powershell
{{bin}} ansible group add db --project infra --env staging   # in another environment
```

```powershell
{{bin}} ansible group add web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible group remove`

Removes a group that has no machines and no other groups.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not take the machines out of the group for you: take them out one by one with `ansible host set --remove-group`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible group remove web --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible group remove web   # asks first
```

```powershell
{{bin}} ansible group remove web --yes   # without asking
```

```powershell
{{bin}} ansible group remove web --project infra --env staging --yes   # in another environment
```

```powershell
{{bin}} ansible group remove web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var`

Sets and removes open variables of an environment, a group or a machine.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`set`, `remove`). The value stays in open text in the project. For a password, use `ansible secret`.

#### Examples

```powershell
{{bin}} ansible var --help   # shows the subcommands
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --dry-run   # plan for a group
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --yes   # writes without asking
```

```powershell
{{bin}} ansible var remove http_port --group web --dry-run   # plan of the removal
```

```powershell
{{bin}} ansible var set timezone UTC --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var set`

Sets an open variable, in the file where it already is or in `group_vars` and `host_vars`.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Numbers, `true` and `false` are written with their type, and anything else as text. Lists and maps are written by hand in the file. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible var set http_port 8080 --group web --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible var set http_port 8080 --group web --yes   # for a group
```

```powershell
{{bin}} ansible var set timezone UTC --yes   # for every machine
```

```powershell
{{bin}} ansible var set ansible_ssh_common_args "--value=-o ProxyJump=jump.example.com" --host web-01 --yes   # value that starts with a hyphen
```

```powershell
{{bin}} ansible var set http_port 8080 --host web-01 --dry-run --json   # plan in JSON
```

### `{{bin}} ansible var remove`

Removes an open variable from an environment, a group or a machine.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Removes it only from the requested scope. It does not look for the playbooks that use the variable. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible var remove http_port --group web --dry-run   # shows the difference in the file
```

```powershell
{{bin}} ansible var remove http_port --group web --yes   # from a group
```

```powershell
{{bin}} ansible var remove http_port --host web-01 --yes   # from a machine
```

```powershell
{{bin}} ansible var remove timezone   # from the whole environment, asking first
```

```powershell
{{bin}} ansible var remove http_port --group web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret`

Creates, changes, lists, removes, finds and encrypts the secrets of an environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`list`, `show`, `set`, `generate`, `remove`, `scan`, `protect`). Writing a secret needs the key of the environment: create it with `ansible key generate`.

#### Examples

```powershell
{{bin}} ansible secret --help   # shows the subcommands
```

```powershell
{{bin}} ansible secret list   # names of the secrets
```

```powershell
{{bin}} ansible secret generate db_password --dry-run   # plan of a random secret
```

```powershell
{{bin}} ansible secret set --as become --host web-01   # sudo password, in a hidden field
```

```powershell
{{bin}} ansible secret scan --json   # open passwords, in JSON
```

### `{{bin}} ansible secret list`

Lists the secrets of an environment, without the values.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without the key of the environment, it brings only the names that the open files cite.

#### Examples

```powershell
{{bin}} ansible secret list   # only project and only environment
```

```powershell
{{bin}} ansible secret list --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible secret list --group web   # only of a group
```

```powershell
{{bin}} ansible secret list --json   # JSON envelope
```

```powershell
{{bin}} ansible secret list --json | jq '.data.secrets[] | select(.missingIn != [])'   # the ones missing in another environment
```

### `{{bin}} ansible secret show`

Shows the open value of a secret, only in a terminal and with `--reveal`.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not exist in the web or in MCP: the value appears only in the terminal of this machine.

#### Examples

```powershell
{{bin}} ansible secret show db_password --reveal   # secret of the whole environment
```

```powershell
{{bin}} ansible secret show db_password --project infra --env production --reveal   # chosen project and environment
```

```powershell
{{bin}} ansible secret show api_token --group web --reveal   # secret of a group
```

```powershell
{{bin}} ansible secret show --as become --host web-01 --reveal   # sudo password of a machine
```

```powershell
{{bin}} ansible secret show db_password --reveal --json   # exits with 2: the value does not go to JSON
```

### `{{bin}} ansible secret set`

Creates a secret or changes its value, encrypted with the key of the environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Changes the value kept in the project. The password on the server or in the service stays the same until you change it there. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible secret set db_password   # asks for the value twice, in a hidden field
```

```powershell
{{bin}} ansible secret set --as become --host web-01   # sudo password of a machine
```

```powershell
{{bin}} ansible secret set db_password --dry-run   # plan, without asking for the value
```

```powershell
{{bin}} ansible secret set api_token --group web --dry-run   # plan for a group
```

```powershell
{{bin}} ansible secret set db_password --env staging --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret generate`

Creates a secret with a random value, saved without being shown.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not change the password in the service that uses it. To see the value, use `ansible secret show --reveal`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible secret generate db_password --dry-run   # shows the files that change
```

```powershell
{{bin}} ansible secret generate db_password --yes   # 32 characters
```

```powershell
{{bin}} ansible secret generate db_password --length 64 --env production --yes   # another length
```

```powershell
{{bin}} ansible secret generate db_password --replace --yes   # changes the current value
```

```powershell
{{bin}} ansible secret generate api_token --group web --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret remove`

Removes a secret and the variable that cites it.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

A removed value only comes back from the Git history, with the key of that time. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible secret remove db_password --dry-run   # shows the files and the uses
```

```powershell
{{bin}} ansible secret remove db_password --yes   # refuses if it is in use
```

```powershell
{{bin}} ansible secret remove db_password --group web --yes   # from a group
```

```powershell
{{bin}} ansible secret remove db_password --allow-in-use --yes   # even in use
```

```powershell
{{bin}} ansible secret remove db_password --dry-run --json   # plan in JSON
```

### `{{bin}} ansible secret scan`

Looks for passwords, tokens and private keys in open text in the files of a project.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Finding an open value is not an error: the command exits with 0, and a script reads `findings`. The search uses names and known formats, so it can miss a value with an ordinary name.

#### Examples

```powershell
{{bin}} ansible secret scan   # only project
```

```powershell
{{bin}} ansible secret scan infra   # one project
```

```powershell
{{bin}} ansible secret scan --project infra   # the same, with an option
```

```powershell
{{bin}} ansible secret scan infra --json   # JSON envelope
```

```powershell
{{bin}} ansible secret scan infra --json | jq '.data.findings | length'   # how many open values
```

### `{{bin}} ansible secret protect`

Moves an open value to the encrypted file of the environment and leaves the reference in its place.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

A value that already went to Git stays in its history. Change the password in the service and save the new one with `ansible secret set`. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run   # shows both files
```

```powershell
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --env production --yes   # path from the environment
```

```powershell
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --line 4 --to smtp_password --yes   # chooses the line and the name
```

```powershell
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --to smtp_password --group web --dry-run   # value of a role, for a group
```

```powershell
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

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

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`list`, `install`, `upgrade`, `remove`). It installs only what `requirements.yml` asks for. To get something new, add it to the file first.

#### Examples

```powershell
{{bin}} ansible galaxy --help   # shows the subcommands
```

```powershell
{{bin}} ansible galaxy list infra   # what is installed and what is missing
```

```powershell
{{bin}} ansible galaxy install --project infra --dry-run   # plan of the installation
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plan of the upgrade
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # folders that would be deleted
```

### `{{bin}} ansible galaxy list`

Shows the roles and collections that Ansible finds from the project, with version, folder and origin, and what `requirements.yml` asks for and is still missing.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not ask Galaxy, so it does not tell whether a newer version exists. A credential written in an address of `requirements.yml` is not shown. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible galaxy list   # only registered project
```

```powershell
{{bin}} ansible galaxy list infra   # project by argument
```

```powershell
{{bin}} ansible galaxy list --project infra   # project by option
```

```powershell
{{bin}} ansible galaxy list --json   # list in JSON
```

```powershell
{{bin}} ansible galaxy list infra --json | jq '.data.collections[] | select(.missing) | .name'   # only the missing collections
```

### `{{bin}} ansible galaxy install`

Installs the roles and collections that `requirements.yml` asks for and are still missing.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It takes no name or address. A role already installed in another version stays as it is: use `ansible galaxy upgrade`. The plan reads only the disk, so it does not tell which version a range will bring or whether the collection already came with Ansible. Ansible does not run on Windows: here only the plan, with `--dry-run`, works, and the run exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible galaxy install --dry-run   # plan of the only project
```

```powershell
{{bin}} ansible galaxy install --project infra --dry-run   # plan of one project
```

```powershell
{{bin}} ansible galaxy install --project infra   # shows the plan and asks
```

```powershell
{{bin}} ansible galaxy install --project infra --expect <digest> --yes   # installs only if the plan is the one you read
```

```powershell
{{bin}} ansible galaxy install --project infra --yes --json   # installs with JSON output
```

### `{{bin}} ansible galaxy upgrade`

Brings what `requirements.yml` asks for to the newest version the file allows.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It respects the version or range written in `requirements.yml`: with a fixed version, change the number in the file first. The plan does not use the network, so it does not tell whether there is a new version. A role of your own, with no record of Galaxy, is never touched. Ansible does not run on Windows: here only the plan, with `--dry-run`, works, and the run exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible galaxy upgrade --dry-run   # plan of the only project
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plan of one project
```

```powershell
{{bin}} ansible galaxy upgrade --project infra   # shows the plan and asks
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --expect <digest> --yes   # upgrades only if the plan is the one you read
```

```powershell
{{bin}} ansible galaxy upgrade --project infra --yes --json   # upgrades with JSON output
```

### `{{bin}} ansible galaxy remove`

Deletes the folder of an installed role or collection. `requirements.yml` stays as it is.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It removes one item at a time and does not look for what depends on it. By default the folder of collections belongs to your account, so the removal applies to the other projects that use the same folder. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # folders that would be deleted
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection   # shows the plan and asks
```

```powershell
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --yes   # removes a role without asking
```

```powershell
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --folder ~/infra/roles --dry-run   # chooses the folder when there is more than one
```

```powershell
{{bin}} ansible galaxy remove community.docker --kind collection --project infra --yes --json   # removes with JSON output
```

### `{{bin}} ansible module`

Finds the modules that a project can use and shows the options of each one.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`list`, `show`). It only reads the documentation. To run a module straight on a machine, use `ansible adhoc`.

#### Examples

```powershell
{{bin}} ansible module --help   # shows the subcommands
```

```powershell
{{bin}} ansible module list --search firewall   # searches by word
```

```powershell
{{bin}} ansible module list infra --limit 100   # one hundred modules in a page
```

```powershell
{{bin}} ansible module show ansible.builtin.user   # options of a module
```

```powershell
{{bin}} ansible module show ansible.builtin.user --json   # options in JSON
```

### `{{bin}} ansible module list`

Lists the modules of Ansible and of the installed collections, with a summary of each one, in pages.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The summaries are in English, so search in English, such as `firewall` or `create user`. Only modules of installed collections show up. The reading may take some seconds, because each collection is read separately. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible module list --search firewall   # searches by word
```

```powershell
{{bin}} ansible module list --search "create user"   # all the words, in any order
```

```powershell
{{bin}} ansible module list infra --page 2 --limit 100   # second page, with one hundred modules
```

```powershell
{{bin}} ansible module list --project infra --search docker --json   # result in JSON
```

```powershell
{{bin}} ansible module list --search ufw --json | jq -r '.data.items[].name'   # only the names
```

### `{{bin}} ansible module show`

Shows the options of a module, with type, default, accepted values and examples ready to copy.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The text is the one of the collection, in the installed version. What the module returns shows up only with `--json`, in the `returns` field. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible module show ansible.builtin.user   # module that comes with Ansible
```

```powershell
{{bin}} ansible module show community.general.ufw --project infra   # module of a collection
```

```powershell
{{bin}} ansible module show ansible.posix.authorized_key   # SSH keys of an account
```

```powershell
{{bin}} ansible module show ansible.builtin.copy --json   # documentation in JSON
```

```powershell
{{bin}} ansible module show ansible.builtin.copy --json | jq -r '.data.examples'   # only the examples
```

### `{{bin}} ansible lint`

Checks the files of a project with `ansible-lint` and corrects what has an automatic correction.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`run`, `fix`). It needs the `ansible-lint` item, installed apart from Ansible. It does not connect to the machines.

#### Examples

```powershell
{{bin}} ansible lint --help   # shows the subcommands
```

```powershell
{{bin}} ansible lint run --project infra   # checks the project
```

```powershell
{{bin}} ansible lint run --project infra --strict   # ends with 1 when there is something to correct
```

```powershell
{{bin}} ansible lint fix --project infra --dry-run   # shows the corrections
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # only one rule
```

### `{{bin}} ansible lint run`

Checks the files of a project, without the network and without writing anything in it.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without an `.ansible-lint`, the `basic` profile applies. A configuration file in the project, or in a folder above it in the same Git repository, changes the profile and the rules. Passing the check does not prove that the playbook works: simulate it with `ansible playbook simulate`. `ansible-lint` does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible-lint` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible lint run   # only registered project
```

```powershell
{{bin}} ansible lint run --project infra   # one project
```

```powershell
{{bin}} ansible lint run --project infra --strict   # ends with 1 if it does not pass
```

```powershell
{{bin}} ansible lint run --project infra --json   # findings in JSON
```

```powershell
{{bin}} ansible lint run --json | jq '.data.totals'   # only the totals
```

### `{{bin}} ansible lint fix`

Corrects the files of a project, after showing the difference of each one.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The YAML is always reformatted, even with `--rule`. Files that are encrypted, have a private key, are too large or are not UTF-8 are never corrected and show up in `leftOut`. What has no automatic correction is left for you. Make a commit first, to compare later. `ansible-lint` does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible-lint` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible lint fix --dry-run   # plan of the only project
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # only the full names of the modules
```

```powershell
{{bin}} ansible lint fix --project infra   # shows the difference and asks
```

```powershell
{{bin}} ansible lint fix --project infra --rule fqcn --rule name --yes   # two rules, without asking
```

```powershell
{{bin}} ansible lint fix --project infra --expect <digest> --yes --json   # writes only the plan you read
```

### `{{bin}} ansible template`

Creates ready playbooks for common tasks of a server.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`list`, `show`, `apply`). The templates are for Debian and Ubuntu servers. The guide for a new VPS is in the Ansible concept page.

#### Examples

```powershell
{{bin}} ansible template --help   # shows the subcommands
```

```powershell
{{bin}} ansible template list   # templates that exist
```

```powershell
{{bin}} ansible template show vps-setup   # what the template does and asks for
```

```powershell
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook that would be created
```

```powershell
{{bin}} ansible template list --json   # templates in JSON
```

### `{{bin}} ansible template list`

Lists the playbook templates, with what each one does.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The text list comes in English. There is no way to add a template of your own.

#### Examples

```powershell
{{bin}} ansible template list   # templates that exist
```

```powershell
{{bin}} ansible template list --json   # templates in JSON
```

```powershell
{{bin}} ansible template list --json | jq -r '.data.templates[].id'   # only the ids
```

```powershell
{{bin}} ansible template list --json | jq '.data.templates[] | select(.changesAccess) | .id'   # the ones that change the access
```

```powershell
{{bin}} ansible template list --no-color   # without colors
```

### `{{bin}} ansible template show`

Shows the variables, secrets, tasks and warnings of a template.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not show the text of the playbook: use `ansible template apply` with `--dry-run`. The text output is in English; with `--json`, the texts come in both languages.

#### Examples

```powershell
{{bin}} ansible template show vps-setup   # preparation of a new VPS
```

```powershell
{{bin}} ansible template show docker-host   # server with Docker
```

```powershell
{{bin}} ansible template show backup-offsite   # backup to outside of the server
```

```powershell
{{bin}} ansible template show vps-setup --json   # template in JSON
```

```powershell
{{bin}} ansible template show vps-setup --json | jq '.data.template.variables[] | {name, default, required}'   # variables and defaults
```

### `{{bin}} ansible template apply`

Writes the playbook of a template in the project. Nothing runs on the machines.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It never overwrites a file: to change a value later, edit the playbook. The templates are for Debian and Ubuntu, and stop without changing anything on another system. Read the warnings of the plan before running, mainly for `vps-setup` and `team-access`, which change who can enter the server.

#### Examples

```powershell
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook that would be created
```

```powershell
{{bin}} ansible template apply server-check --hosts web --var disk_warn_percent=70 --yes   # changes the warning limit of the disk
```

```powershell
{{bin}} ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run   # plan of the preparation of a VPS
```

```powershell
{{bin}} ansible template apply docker-host --hosts web --file docker.yml   # chooses the name of the playbook
```

```powershell
{{bin}} ansible template apply system-update --hosts web --var allow_reboot=true --project infra --env production --yes --json   # writes with JSON output
```

### `{{bin}} ansible ping`

Tests the connection with the machines and tells the reason of each failure.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The SSH identity check is always on. For a new machine, connect once with `ssh` and check the identity first. This `ping` is not the network one: it proves that Ansible can work on the machine. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible ping   # every machine of the only environment
```

```powershell
{{bin}} ansible ping --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible ping --limit web   # only a group
```

```powershell
{{bin}} ansible ping --limit 'web:!web-02'   # a group, except one machine
```

```powershell
{{bin}} ansible ping --json | jq '.data.hosts[] | select(.status != "reached")'   # only the ones that failed
```

### `{{bin}} ansible facts`

Reads the system, the processor, the memory, the disks, the addresses and the Python of a machine.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

One machine at a time. The data is from the moment of the read and is not kept. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible facts web-01   # only project and only environment
```

```powershell
{{bin}} ansible facts web-01 --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible facts web-01 --json   # JSON envelope
```

```powershell
{{bin}} ansible facts web-01 --json | jq '.data.facts | {system, version, python}'   # system and Python
```

```powershell
{{bin}} ansible facts web-01 --json | jq '.data.facts.disks'   # only the disks
```

### `{{bin}} ansible doctor`

Checks Ansible, `ansible.cfg`, the environments, the keys and the collections of a project, with the solution of each problem.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It does not connect to the machines or fix anything. The tested version is ansible-core 2.19 and the later ones of 2.x; outside it, a warning appears. The `ansible.posix` collection is needed for the connection test.

#### Examples

```powershell
{{bin}} ansible doctor   # only project
```

```powershell
{{bin}} ansible doctor infra   # one project
```

```powershell
{{bin}} ansible doctor --project infra   # the same, with an option
```

```powershell
{{bin}} ansible doctor infra --json   # JSON envelope
```

```powershell
{{bin}} ansible doctor infra --json | jq '.data.checks[] | select(.status != "ok")'   # only what needs attention
```

### `{{bin}} ansible key`

Keeps the key that opens the secrets of each environment.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Choose a subcommand (`list`, `set`, `generate`, `rotate`, `export`, `import`, `remove`). None of them shows the key. Losing the key and its copy means losing the secrets.

#### Examples

```powershell
{{bin}} ansible key --help   # shows the subcommands
```

```powershell
{{bin}} ansible key list   # state of the key of each environment
```

```powershell
{{bin}} ansible key generate --env production --dry-run   # plan of the first key
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run   # plan of the copy
```

```powershell
{{bin}} ansible key list --json   # JSON envelope
```

### `{{bin}} ansible key list`

Shows, for each environment, if the key is saved, if it opens the files and when it was copied.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The date of the copy is the one of the last `ansible key export`. SetupVibe does not know if the file still exists.

#### Examples

```powershell
{{bin}} ansible key list   # only project
```

```powershell
{{bin}} ansible key list infra   # one project
```

```powershell
{{bin}} ansible key list --project infra   # the same, with an option
```

```powershell
{{bin}} ansible key list infra --json   # JSON envelope
```

```powershell
{{bin}} ansible key list infra --json | jq '.data.keys[] | select(.stored and .exportedAt == null)'   # keys without a copy
```

### `{{bin}} ansible key set`

Saves the key that an environment already uses.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

It is for a project that already had a Vault password. In a new environment, use `ansible key generate`. The key never goes in an argument.

#### Examples

```powershell
{{bin}} ansible key set   # asks for the key in a hidden field
```

```powershell
{{bin}} ansible key set --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible key set --env production --dry-run   # checks it without saving
```

```powershell
{{bin}} ansible key set --env staging --yes   # without the final question
```

```powershell
{{bin}} ansible key set --env production --json   # result in JSON
```

### `{{bin}} ansible key generate`

Creates a random key for an environment that has no key and no encrypted file yet.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The key exists only on this machine until you run `ansible key export`.

#### Examples

```powershell
{{bin}} ansible key generate --dry-run   # checks if the environment accepts a new key
```

```powershell
{{bin}} ansible key generate   # asks first
```

```powershell
{{bin}} ansible key generate --env production --yes   # without asking
```

```powershell
{{bin}} ansible key generate --project infra --env staging --yes   # another environment
```

```powershell
{{bin}} ansible key generate --env production --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key rotate`

Changes the key of an environment and encrypts all its files again, or leaves everything as it was.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The previous copies and the versions in the Git history open only with the old key. If it leaked, change the saved passwords too. After the change, export the new key and take it to the other machines. An interrupted change is finished by the next run. Ansible does not run on Windows, and this command needs it: here it exits with `NOT_FOUND` (6). Inside the distribution, install it with `setupvibe remote install ansible` and use `setupvibe remote ansible`.

#### Examples

```powershell
{{bin}} ansible key rotate --dry-run   # lists the files
```

```powershell
{{bin}} ansible key rotate --confirm-name production   # changes the key of the only environment
```

```powershell
{{bin}} ansible key rotate --env production --confirm-name production   # chosen environment
```

```powershell
{{bin}} ansible key rotate --project infra --env staging --confirm-name staging   # another environment
```

```powershell
{{bin}} ansible key rotate --env production --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key export`

Writes a copy of the key in a file encrypted by a phrase.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without the phrase the file does not open, and nobody can recover it. Keep the phrase in a place other than the file.

#### Examples

```powershell
{{bin}} ansible key export --out ~/production.svkey   # asks for the phrase twice, in a hidden field
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run   # checks the target
```

```powershell
{{bin}} ansible key export --project infra --env production --out ~/production.svkey   # chosen project and environment
```

```powershell
{{bin}} ansible key export --env staging --out ~/staging.svkey   # another environment
```

```powershell
{{bin}} ansible key export --out ~/production.svkey --dry-run --json   # plan in JSON
```

### `{{bin}} ansible key import`

Saves the key that is in an exported file.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

The project has to be registered on this machine first. The key does not carry the files: they come by Git.

#### Examples

```powershell
{{bin}} ansible key import ~/production.svkey   # asks for the phrase in a hidden field
```

```powershell
{{bin}} ansible key import ~/production.svkey --dry-run   # checks the phrase and the key without saving
```

```powershell
{{bin}} ansible key import ~/production.svkey --project infra --env production   # chosen project and environment
```

```powershell
{{bin}} ansible key import ~/staging.svkey --env staging --yes   # without the final question
```

```powershell
{{bin}} ansible key import ~/production.svkey --yes --json   # result in JSON
```

### `{{bin}} ansible key remove`

Takes the key of an environment out of the vault. The files stay encrypted.

#### Syntax

```text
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

Outside a Windows x64 client, or on Windows Server: `UNSUPPORTED_SYSTEM` (11), before anything is read. Unclassified failure: `GENERIC_ERROR` (1).

#### Limits

Without a copy, the secrets of the environment do not open anymore. Export the key first.

#### Examples

```powershell
{{bin}} ansible key remove --dry-run   # shows the affected files and the date of the copy
```

```powershell
{{bin}} ansible key remove --confirm-name production   # key of the only environment
```

```powershell
{{bin}} ansible key remove --env production --confirm-name production   # chosen environment
```

```powershell
{{bin}} ansible key remove --project infra --env staging --confirm-name staging   # another environment
```

```powershell
{{bin}} ansible key remove --env production --dry-run --json   # plan in JSON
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
