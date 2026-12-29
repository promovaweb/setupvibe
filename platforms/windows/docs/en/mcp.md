# MCP

`{{bin}} mcp` turns the process into a Model Context Protocol server over
stdio. Nothing but the protocol goes to stdout; diagnostics go to stderr. The
same `setupvibe.exe` holds the TUI, the CLI and the MCP server.

On Windows, the server exposes 27 tools, 6 resources and 1 prompt. Tools that
run the CLI return the same envelope as `--json`, so the agent sees what a
person would see in PowerShell. Tools that change the machine run a dry run by
default; `remove`, `migrate` and the writes of the edition tools also need
`confirm: true`, and `install` and `init` pass `--allow-elevation` only with
`confirm: true`.

Every tool accepts the optional `edition` field, with `remote`, `macos`,
`windows`, `wsl`, `omarchy`, `linux` or `server`; the edition tools accept
only the editions that register them. Without the field, the server uses the
edition chosen when MCP started, then the saved edition and, last, the native
edition of the system, which on Windows is `windows`.

```json
{ "name": "check", "arguments": { "edition": "windows", "items": ["node"] } }
```

## How the server responds

A tool returns `content[0].text` with JSON and, when the output is structured,
`structuredContent` with the same object.

Tools that run the CLI return the envelope `{ exitCode, ok, command, data }`
or `{ exitCode, ok: false, error }`. The native tools (`about`, `exit_codes`,
`skill`, `config_list`, `config_get`, `credentials_status`, `health`, `logs`,
`tailscale`, `machine`) return the object described in each section. The
edition tools (`wsl_distro`, `edition_skills`, `edition_ecosystem`) return
`{ ok: false, exitCode, error: { code, name, message } }` when they refuse the
call.

`isError: true` shows when the CLI exit code is not zero or when the tool
refuses the call. Read `exitCode` before `isError`: the native kit exits with
10 while the Tailscale session is pending, and `data` comes along.

No tool returns a credential value or writes `settings.json`.

## Client configuration

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["windows", "mcp"] } } }
```

In OpenCode, the block goes in the application configuration:

```json
{ "mcp": { "setupvibe": { "type": "local", "command": ["setupvibe", "windows", "mcp"], "enabled": true } } }
```

When the client cannot find `setupvibe` on `PATH`, use the full path, by
default `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`.
`{{bin}} mcp install` registers the server in the Claude Code, Codex and
OpenCode found; details are in [cli.md](cli.md). The recorded command carries the active edition, such as `setupvibe windows mcp`.

## List without starting

```powershell
{{bin}} mcp --list
{{bin}} mcp --list --json
```

The list shows the name and description of each tool, the URI of each
resource and the prompt, in the order the server registers them. It is the
same list as this document.

## Tools

| Tool | What it does | Changes the machine |
| --- | --- | --- |
| `about` | Binary identity | no |
| `exit_codes` | Exit code table | no |
| `skill` | Embedded documentation | no |
| `config_list` | Effective preferences | no |
| `config_get` | One preference | no |
| `credentials_status` | Vault state, without values | no |
| `wsl_distro` | Host WSL 2: doctor, init and distributions | yes, with `confirm` |
| `edition_skills` | Catalog skills by agent and scope | yes, with `confirm` |
| `edition_ecosystem` | Promovaweb CLIs | yes, with `confirm` |
| `system` | Detected system | no |
| `list` | Kit and CLIs with their state | no |
| `item` | sheet of one item: long description, versions, date, program, links and relations | no |
| `check` | Item check | no |
| `install` | Installs kit items (refuses `revios`) | yes, outside the dry run |
| `windows_revios_status` | State of the optional `revios` item (`applied`, `downloaded` or `unknown`) | no |
| `remove` | Refuses on Windows | no |
| `update` | Refuses on Windows | no |
| `health` | SetupVibe findings | no |
| `doctor` | Kit diagnosis | no |
| `report` | Report for an issue | no |
| `init` | Prepares the native kit | yes, outside the dry run |
| `migrate` | Records the SetupVibe 1 migration | yes, with `confirm` |
| `migration_status` | whether the migration from SetupVibe 1 is possible and what it changes | no |
| `logs` | Runs and events | no |
| `tailscale` | Local Tailscale client | no |
| `machine` | CPU, memory, disks and processes | no |

### Tool `about`

**Purpose.** Identifies the running binary: name, version, runtime, platform,
data folder and credits.

**Input.** Only the common `edition` field, optional text with the edition of
the request.

**Output.** `bin`, `title`, `version`, `description`, `author`, `site`,
`repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`,
`dataDir` and `credits`.

**Effects and permissions.** Read only. `pid` and `executable` belong to the
MCP server process.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Check the version:** `about {}` returns `version` before suggesting a new option.
- **See the platform:** `about {}` returns `platform: "win32-x64"` on Windows x64.
- **Find the executable:** `about {}` returns `executable` with the `setupvibe.exe` path.
- **Check the data folder:** `about {}` returns `dataDir`, which changes with `SETUPVIBE_HOME`.
- **Collect credits:** `about {}` returns `credits` with the role and URL of each project.

### Tool `exit_codes`

**Purpose.** Returns the exit code table of the binary.

**Input.** Only the common `edition` field.

**Output.** A list with `code`, `name` and `description`, equal to
[exit-codes.md](exit-codes.md).

**Effects and permissions.** Read only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Read a 13:** `exit_codes {}` shows that 13 is `SUDO_PASSWORD`, which on Windows asks for `--allow-elevation`.
- **Read a 20:** `exit_codes {}` shows `REBOOT_PENDING`, requested by the OpenSSH capability.
- **Read a 10:** `exit_codes {}` shows `PARTIAL`, common with a pending Tailscale session.
- **Read a 30:** `exit_codes {}` shows `LOCKED`, another run holding the lock.
- **Build the agent table:** `exit_codes { "edition": "windows" }` returns the full list.

### Tool `skill`

**Purpose.** Returns the embedded documentation, whole or by topic.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `topic` | enum | no | all | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference` |

Common field: `edition`.

**Output.** The Markdown of the requested topic, with `{{bin}}` replaced by
`setupvibe windows`.

**Effects and permissions.** Read only.

**Refusals and limits.** A topic outside the list is refused by the schema.

**Examples.**

- **Read the CLI before suggesting a command:** `skill { "topic": "cli" }`.
- **Troubleshoot:** `skill { "topic": "troubleshooting" }` covers WinGet, UAC and OpenSSH.
- **See the kit:** `skill { "topic": "inventory" }` lists the Windows items.
- **Migrate:** `skill { "topic": "migration" }` explains the path from `desktop.ps1`.
- **Whole manual:** `skill {}` returns every topic.

### Tool `config_list`

**Purpose.** Lists the `settings.json` keys with their effective value.

**Input.** Only the common `edition` field.

**Output.** `file` and `settings`, with the default of the keys not saved.

**Effects and permissions.** Read only.

**Refusals and limits.** An unreadable `settings.json` returns exit code 3.

**Examples.**

- **See the language:** `config_list {}` shows `tui.language`.
- **See the start module:** `config_list {}` shows `tui.initialTab`.
- **Check the format:** `config_list {}` shows `output.format`.
- **Find the file:** `config_list {}` returns `file`.
- **Check telemetry:** `config_list { "edition": "windows" }` shows `telemetry.enabled`.

### Tool `config_get`

**Purpose.** Reads the effective value of one key.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `key` | string | yes | none | Schema key, such as `tui.language` |

Common field: `edition`.

**Output.** `key` and `value`.

**Effects and permissions.** Read only.

**Refusals and limits.** An unknown key returns exit code 3.

**Examples.**

- **Language:** `config_get { "key": "tui.language" }`.
- **Theme:** `config_get { "key": "tui.theme" }`.
- **Start module:** `config_get { "key": "tui.initialTab" }`.
- **Format:** `config_get { "key": "output.format" }`.
- **Mouse:** `config_get { "key": "tui.mouse" }`.

### Tool `credentials_status`

**Purpose.** Shows the saved names and the master key source, without values.

**Input.** Only the common `edition` field.

**Output.** `file`, `exists`, `masterKeySource`, `count` and `names`.

**Effects and permissions.** Read only. No value leaves the vault.

**Refusals and limits.** An unreadable vault returns exit code 4.

**Examples.**

- **Know whether a vault exists:** `credentials_status {}`.
- **Check a name:** `credentials_status {}` lists `github.token` when saved.
- **See the key source:** `credentials_status {}` returns `masterKeySource`.
- **Count credentials:** `credentials_status {}` returns `count`.
- **Before asking for a token:** `credentials_status { "edition": "windows" }` avoids asking for what already exists.

### Tool `wsl_distro`

**Purpose.** Operates WSL 2 on the Windows host: diagnosis, preparation and
the distribution actions. It runs through the command tree of the `wsl`
edition.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | connection edition | `windows` or `wsl` |
| `operation` | object | yes | none | Operation with `action` and its fields |
| `operation.action` | enum | yes | none | One of the actions in the table below |
| `name` | string | depends on the action | none | Distribution name, up to 128 characters, no leading or trailing spaces |
| `available` | boolean | no | – | In `list`, queries the online catalog |
| `file` | Windows path | in `export` and `import` | none | `.tar` file on a drive, such as `D:\wsl\debian.tar` |
| `dir` | Windows path | in `import` | none | Folder of the imported distribution |
| `user` | string | in `provision` | none | Personal Linux login in the distribution |
| `ssh_key` | Windows path | no | – | Public key file on a drive |
| `nopasswd` | boolean | no | – | Passwordless sudo for `user` |
| `confirm_name` | string | in a real `remove` | – | Repeats the exact name to remove it |
| `dry_run` | boolean | no | `true` | `true` returns the plan |
| `confirm` | boolean | no | `false` | The person saw the plan and confirmed |

| Action | Fields | Writes |
| --- | --- | --- |
| `doctor` | none | no |
| `list` | `available` | no |
| `status` | `name` | no |
| `init` | optional `name`, `dry_run`, `confirm` | yes |
| `install` | `name`, `dry_run`, `confirm` | yes |
| `start` | `name`, `dry_run`, `confirm` | yes |
| `stop` | `name`, `dry_run`, `confirm` | yes |
| `export` | `name`, `file`, `dry_run`, `confirm` | yes |
| `import` | `name`, `file`, `dir`, `dry_run`, `confirm` | yes |
| `provision` | `name`, `user`, `ssh_key`, `nopasswd`, `dry_run`, `confirm` | yes |
| `remove` | `name`, `confirm_name`, `dry_run`, `confirm` | yes |

**Output.** The CLI envelope of the `wsl` edition. `start`, `stop` and
`export` have no CLI dry run: with `dry_run: true`, the tool returns the built
plan, with the `argv` it would run, without running anything.

**Effects and permissions.** Reads change nothing. Writes run `wsl.exe` with
the effects of `setupvibe wsl distro <action>`; `remove` deletes the
distribution and its data.

**Refusals and limits.** A real write without `confirm: true` returns exit
code 2. A real `remove` with a `confirm_name` different from `name` also
returns 2. Real WSL is only confirmed on a real Windows 11 machine.

**Examples.**

- **Diagnose:** `wsl_distro { "operation": { "action": "doctor" } }`.
- **See the images:** `wsl_distro { "operation": { "action": "list", "available": true } }`.
- **Plan the install:** `wsl_distro { "operation": { "action": "install", "name": "Debian" } }` returns the plan.
- **Export:** `wsl_distro { "operation": { "action": "export", "name": "Debian", "file": "D:\\wsl\\debian.tar", "dry_run": false, "confirm": true } }`.
- **Remove:** `wsl_distro { "operation": { "action": "remove", "name": "Teste", "confirm_name": "Teste", "dry_run": false, "confirm": true } }`.

### Tool `edition_skills`

**Purpose.** Lists, installs, updates and removes catalog skills by agent and
scope. It runs `{{bin}} skill`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | connection edition | Editions with skills: `remote`, `macos`, `windows`, `omarchy` |
| `operation` | object | yes | none | Operation with `action` and its fields |
| `operation.action` | enum | yes | none | `list`, `install`, `update` or `remove` |
| `id` | enum | in `install` and `remove` | all | Catalog skill or the `promovaweb` or `recommended` group |
| `agent` | enum | no | `codex` | `codex`, `claude-code`, `opencode` or `antigravity-cli` |
| `scope` | enum | no | `project` | `project` or `user` |
| `dry_run` | boolean | no | `true` | In `install`, `update` and `remove`, returns the plan |
| `confirm` | boolean | no | `false` | The person saw the plan and confirmed |

**Output.** The envelope of `{{bin}} skill <action>`.

**Effects and permissions.** `list` only reads. Writes go to
`.agents/skills/` or `.claude/skills/` and download through the npx of the
native Node.js.

**Refusals and limits.** A real write without `confirm: true` returns exit
code 2. Without Node.js, it returns 6. The native npx is only confirmed on a
real Windows 11 machine.

**Examples.**

- **List:** `edition_skills { "operation": { "action": "list" } }`.
- **Plan a group:** `edition_skills { "operation": { "action": "install", "id": "promovaweb" } }`.
- **Install in Claude Code:** `edition_skills { "operation": { "action": "install", "id": "herdrfy", "agent": "claude-code", "dry_run": false, "confirm": true } }`.
- **Update in the user scope:** `edition_skills { "operation": { "action": "update", "scope": "user", "dry_run": false, "confirm": true } }`.
- **Remove:** `edition_skills { "operation": { "action": "remove", "id": "herdrfy", "dry_run": false, "confirm": true } }`.

### Tool `edition_ecosystem`

**Purpose.** Shows the Promovaweb CLIs of the edition and installs one of
them.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | connection edition | Editions with the catalog: `remote`, `macos`, `windows`, `omarchy` |
| `operation` | object | yes | none | Operation with `action` and its fields |
| `operation.action` | enum | yes | none | `list` or `install` |
| `id` | enum | in `install` | none | CLI catalog ID |
| `dry_run` | boolean | no | `true` | In `install`, returns the plan |
| `confirm` | boolean | no | `false` | The person saw the plan and confirmed |

**Output.** `list` runs `{{bin}} list --category=promovaweb`; `install` runs
`{{bin}} install <id>`.

**Effects and permissions.** A real `install` installs the CLI through the
npm of the session.

**Refusals and limits.** A real write without `confirm: true` returns exit
code 2. `astrofy`, `ebookfy`, `mvpfy` and `stacksfy` return 11 on Windows.

**Examples.**

- **List:** `edition_ecosystem { "operation": { "action": "list" } }`.
- **Plan:** `edition_ecosystem { "operation": { "action": "install", "id": "specsfy" } }`.
- **Install:** `edition_ecosystem { "operation": { "action": "install", "id": "clickupfy", "dry_run": false, "confirm": true } }`.
- **See an unsupported one:** `edition_ecosystem { "operation": { "action": "install", "id": "stacksfy" } }` returns 11.
- **Check afterwards:** `edition_ecosystem { "operation": { "action": "list" }, "edition": "windows" }`.

### Tool `system`

**Purpose.** Shows the detected system. It runs `{{bin}} system --no-update-check`.

**Input.** Only the common `edition` field.

**Output.** The `data` of `system`: `system`, `name`, `version`, `arch`,
`wsl`, `windowsProduct`, `unsupportedReason` and the other fields.

**Effects and permissions.** Read only.

**Refusals and limits.** Outside a Windows x64 client with build 22621 or
later, it returns exit code 11.

**Examples.**

- **See the build:** `system {}` returns `version`.
- **See the product:** `system {}` returns `windowsProduct`.
- **See the architecture:** `system {}` returns `arch: "x64"`.
- **Understand a refusal:** `system {}` returns `unsupportedReason`.
- **Check old traces:** `system { "edition": "windows" }` returns `setupvibe1`.

### Tool `list`

**Purpose.** Lists the kit and the CLIs with their state. It runs
`{{bin}} list`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `category` | string | no | all | `system`, `languages`, `network` or `promovaweb` |

Common field: `edition`.

**Output.** `data.items` with `id`, `category`, `version`, `status`, `path`
and `detail`.

**Effects and permissions.** Read only.

**Refusals and limits.** Outside the supported host, exit code 11.

**Examples.**

- **Everything:** `list {}`.
- **CLIs:** `list { "category": "promovaweb" }`.
- **System:** `list { "category": "system" }`.
- **Languages:** `list { "category": "languages" }`.
- **Network:** `list { "category": "network" }`.

### Tool `item`

**Purpose.** Returns the sheet of one inventory item, with the same data as `show <item>`, the item screen of the TUI and the dedicated web item page (`/inventory/<id>`).

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Without the field, the edition chosen when starting `mcp` applies, then the saved one, then the native edition of the system |
| `id` | string | yes | – | Id of the item, as the `list` tool returns it |

**Output.** Envelope with `data.system` and `data.item`: short and long description (`details`), embedded bilingual usage guide (`guide`, when available, with `purpose`, `whatItDoes`, `howToUse`, `quickStart`, `tips` and `links`), `homepage`, `docs`, `status`, `method`, `version`, `installed`, `installedAt` with its source, `binary`, verification command (`verify`), `requires`, `requiredBy`, `bundles`, `actions` and `command`.

**Effects and permissions.** Read-only. It does not install, remove or change `selection.json`.

**Refusals and limits.** An id outside the inventory returns exit code 6 (`NOT_FOUND`). An unsupported system returns exit code 11. `installedAt` and `binary` may be `null`.

**Examples.**

- **Explain an item:** `item { "id": "git" }` returns the long description to answer what the tool does.
- **Find the program:** `item { "id": "node" }` returns `binary` with the path in `PATH`.
- **See what requires it:** `item { "id": "typescript" }` returns `requiredBy` before suggesting a removal.
- **Know when it came in:** `item { "id": "tailscale" }` returns `installedAt` and `installedAtSource`.
- **Build the command:** `item { "id": "specsfy" }` returns `command` for the person to run in the terminal.

### Tool `check`

**Purpose.** Checks the chosen items. It runs `{{bin}} check`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | string array | no | saved selection | Catalog IDs |

Common field: `edition`.

**Output.** `data.results` with `id`, `status`, `output`, `path` and
`action`.

**Effects and permissions.** Read only.

**Refusals and limits.** An ID outside the catalog returns 6; a failed item,
10.

**Examples.**

- **Selection:** `check {}`.
- **Node.js:** `check { "items": ["node"] }`.
- **OpenSSH:** `check { "items": ["openssh-client"] }`.
- **CLI:** `check { "items": ["specsfy"] }`.
- **Two items:** `check { "items": ["git", "typescript"] }`.

### Tool `install`

**Purpose.** Installs kit items with their dependencies. Runs the CLI
`install`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | string array | yes | none | Catalog IDs |
| `dry_run` | boolean | no | `true` | `true` returns the plan |
| `confirm` | boolean | no | `false` | The person saw the plan and allows the administrator steps; the tool passes `--allow-elevation` |

Common field: `edition`. The `force`, `confirm_security` and `external`
fields of the other editions do not exist here, because the Windows `install`
has no such options; with the server started without an edition, sending them
in a Windows call returns 2 before the CLI runs.

**Output.** The native kit plan, with `steps` and `findings`. With
`dry_run: false` and no `confirm`, the answer is the plan, with `dryRun: true`
and the `elevation` field, which asks to show the plan and send
`confirm: true`.

**Effects and permissions.** With `dry_run: false` and no `confirm`, nothing
changes: the tool runs `--dry-run`. With `dry_run: false` and
`confirm: true`, it runs `install --allow-elevation` and installs through
WinGet, Chocolatey or npm; the administrator units may open UAC.

**Refusals and limits.** An ID outside the catalog returns 6. Without UAC
accepted, the administrator unit stays pending with 13. Including `revios` in
`items` is always refused before the CLI runs (even with `dry_run: true`) with
exit code 2, returning `officialUrls` and stating that `revios` is downloaded
and opened only by the CLI or the TUI after its warning and typed `REVIOS`
confirmation; the MCP only reads its state with `windows_revios_status`.

**Examples.**

- **Plan:** `install { "items": ["node"] }`.
- **See the elevation notice:** `install { "items": ["git"], "dry_run": false }` returns the plan with `elevation`.
- **Install after the user agrees:** `install { "items": ["git"], "dry_run": false, "confirm": true }`.
- **CLI through npm:** `install { "items": ["specsfy"], "dry_run": false, "confirm": true }`.
- **Field of another edition:** `install { "edition": "windows", "items": ["node"], "force": true }` with the server started without an edition returns 2.

### Tool `windows_revios_status`

**Purpose.** Reads the state of the optional `revios` item on the Windows
edition (`applied`, `downloaded` or `unknown`), read-only. Runs
`{{bin}} check revios`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | connection edition | Must be `windows` (or omitted when the server started in `windows`). |

**Output.** The CLI envelope with the `check revios` row: `id: "revios"`,
`status` (`applied` only when both documented ReviOS signals exist in the
Windows Registry, `downloaded` when the checked AME Wizard and Playbook are in
`~/.setupvibe/downloads/revios` with `revios.json`, or `unknown` with no
signal and no checked download; never `installed`), `output`, `signals`,
`files`, `officialUrls` and `optInOnly: true`.

**Effects and permissions.** Read only. Never downloads files or opens the AME
Wizard; to download and open ReviOS, the person uses the CLI or the TUI with
the typed `REVIOS` confirmation.

**Refusals and limits.** Only exists when the MCP server starts in `windows`
or without a fixed edition; in the second case, calling it with another
edition returns exit code 2. Outside a supported Windows 11 x64 host, returns
11. Reading the Registry on a real Windows 11 machine has not been proven yet.

**Examples.**

- **Check the state:** `windows_revios_status {}` returns `applied`, `downloaded` or `unknown`.
- **Inspect Registry signals:** `windows_revios_status { "edition": "windows" }` lists `signals` when the state is `applied`.
- **See checked files:** `windows_revios_status {}` shows `files` when the AME Wizard and Playbook are in `~/.setupvibe/downloads/revios`.
- **Get the official addresses:** `windows_revios_status {}` always returns `officialUrls` with the ReviOS and AME Wizard pages.
- **Ask outside Windows:** `windows_revios_status { "edition": "linux" }` with the server started without an edition returns exit code 2.

### Tool `remove`

**Purpose.** Removes items in the other editions; on Windows it runs
`{{bin}} remove`, which refuses.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | string array | yes | none | Catalog IDs |
| `dry_run` | boolean | no | `true` | Preview |
| `confirm` | boolean | no | `false` | Required in a real run |
| `include_native` | boolean | no | `false` | Passes `--include-native` |
| `force` | boolean | no | `false` | Passes `--force` |
| `external` | boolean | no | `false` | Passes `--external` |

Common field: `edition`.

**Output.** The error with `reason: "unsupported-operation"` and `nextAction`.

**Effects and permissions.** None on Windows.

**Refusals and limits.** A real run without `confirm` returns 2. With
`confirm`, it returns 11.

**Examples.**

- **Preview:** `remove { "items": ["node"] }` returns 11.
- **Without confirmation:** `remove { "items": ["node"], "dry_run": false }` returns 2.
- **Confirmed:** `remove { "items": ["node"], "dry_run": false, "confirm": true }` returns 11.
- **With inherited options:** `remove { "items": ["git"], "force": true }` returns 11.
- **Read the next step:** `remove { "items": ["specsfy"] }` holds `nextAction` with npm.

### Tool `update`

**Purpose.** Updates items in the other editions; on Windows it runs
`{{bin}} update`, which refuses.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | no | `true` | Preview |
| `confirm_security` | boolean | no | – | Passes `--confirm-security`, no effect on Windows |

Common field: `edition`.

**Output.** The error with `reason` and `nextAction`.

**Effects and permissions.** None.

**Refusals and limits.** Always exit code 11 on Windows.

**Examples.**

- **Preview:** `update {}` returns 11.
- **Real:** `update { "dry_run": false }` returns 11.
- **With the inherited option:** `update { "confirm_security": true }` returns 11.
- **Read the next step:** `update {}` holds `nextAction` with the providers.
- **By edition:** `update { "edition": "windows" }` returns 11.

### Tool `upgrade`

**Purpose.** Reads the root `SEMVER` file on the `v2` branch on GitHub (with `version.json` as fallback for `minimum` and `changelog`), previews the upgrade plan in `dry_run`, and replaces the compiled binary with the `v<SEMVER>` release verified against `SHA256SUMS`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. |
| `dry_run` | boolean | no | `true` | `true` returns the plan (`--dry-run`) without downloading or modifying the binary; `false` performs the upgrade when `confirm: true`. |
| `confirm` | boolean | no | `false` | Confirms replacing the binary when `dry_run` is `false`. |
| `check` | boolean | no | `false` | Forwards `--check` to the CLI and only reports whether `SEMVER` has a newer version. |
| `channel` | enum | no | none | Fallback channel in `version.json` (`stable` or `beta`). |

**Output.** Envelope with `data.current`, `data.latest`, `data.updateAvailable`, `data.source` and `data.steps` in the plan, or `data.upgraded`, `data.path` and `data.signature` after replacing the binary.

**Effects and permissions.** With `dry_run: true` or `check: true`, only queries the network and updates the check cache. With `dry_run: false` and `confirm: true`, downloads the `v<SEMVER>` release binary, verifies `SHA256SUMS` (and Sigstore when `cosign` is installed) and atomically replaces the executable; needs write permission on the binary directory.

**Refusals and limits.** Without `confirm: true` for `dry_run: false` returns 2 (`USAGE`). Running from source returns 2 (`USAGE`). Network failure, checksum mismatch or invalid signature returns 5 (`NETWORK_OR_API`). Missing write permission returns 7 (`PERMISSION`). Platform without an asset returns 11 (`UNSUPPORTED_SYSTEM`).

**Examples.**

- **Check for a newer version:** `upgrade { "check": true }` reads `SEMVER` and returns `current`, `latest` and `updateAvailable`.
- **Preview the plan without changing the binary:** `upgrade {}` runs with `dry_run: true` and returns the download, verify and replace steps.
- **Apply a confirmed upgrade:** `upgrade { "dry_run": false, "confirm": true }` downloads the `v<SEMVER>` release, verifies `SHA256SUMS` and replaces the executable.
- **Observe refusal without confirmation:** `upgrade { "dry_run": false }` returns a usage error asking for `confirm: true`.
- **Use beta as fallback channel:** `upgrade { "check": true, "channel": "beta" }` passes `--channel beta` for `version.json`.

### Tool `health`

**Purpose.** Returns the SetupVibe findings read from the saved state
(`init`, selection items and SetupVibe 1 leftovers), without the native kit
probes.

**Input.** Only the common `edition` field.

**Output.** `ok` and `findings`, each finding with `id` and `level` (`ok`,
`warn` or `fail`).

**Effects and permissions.** Read only.

**Refusals and limits.** Outside the supported host, exit code 11.

**Examples.**

- **See the saved state:** `health {}`.
- **Know whether init ran:** `health {}` holds the `init` finding.
- **Find SetupVibe 1 leftovers:** `health {}` lists what stayed.
- **Compare with the kit:** `health {}` and then `doctor {}`, which probes the units.
- **By edition:** `health { "edition": "windows" }`.

### Tool `doctor`

**Purpose.** Runs `{{bin}} doctor`, inspection only.

**Input.** Only the common `edition` field.

**Output.** The kit plan with `action: "doctor"`.

**Effects and permissions.** None. The tool passes neither `--fix` nor
`--repair-windows`.

**Refusals and limits.** A pending unit returns 10.

**Examples.**

- **Diagnosis:** `doctor {}`.
- **Before the repair:** `doctor {}` lists `nextAction`.
- **After init:** `doctor {}` confirms `ready: true`.
- **See the session:** `doctor {}` shows a pending Tailscale.
- **By edition:** `doctor { "edition": "windows" }`.

### Tool `report`

**Purpose.** Runs `{{bin}} report` and returns the Markdown.

**Input.** Only the common `edition` field.

**Output.** `data.markdown`.

**Effects and permissions.** No file is written.

**Refusals and limits.** Review before publishing: user paths show in it.

**Examples.**

- **Open an issue:** `report {}`.
- **Attach to a ticket:** `report {}` returns the text to paste.
- **After a failure:** `report {}` includes the log tail.
- **Check the selection:** `report {}` shows `selection.json`.
- **By edition:** `report { "edition": "windows" }`.

### Tool `init`

**Purpose.** Runs `{{bin}} init`, with a dry run by default.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | no | `true` | `true` only inspects |
| `confirm` | boolean | no | `false` | The person saw the plan and allows the administrator steps; the tool passes `--allow-elevation` |

Common field: `edition`. The `user`, `ssh_key` and `nopasswd` fields exist only
in the Remote `init`; with the server started without an edition, sending them
in a Windows call returns 2 before the CLI runs.

**Output.** The kit plan with `action: "init"`. With `dry_run: false` and no
`confirm`, the plan comes with `dryRun: true` and the `elevation` field.

**Effects and permissions.** With `dry_run: false` and no `confirm`, nothing
changes. With `dry_run: false` and `confirm: true`, the effects of
`init --allow-elevation`: the administrator units may open UAC.

**Refusals and limits.** A unit that stays pending returns its code or 10;
declined UAC leaves the administrator unit with 13.

**Examples.**

- **Inspect:** `init {}`.
- **See the elevation notice:** `init { "dry_run": false }` returns the plan with `elevation`.
- **Apply after the user agrees:** `init { "dry_run": false, "confirm": true }`.
- **Field of another edition:** `init { "edition": "windows", "user": "ana" }` with the server started without an edition returns 2.
- **By edition:** `init { "edition": "windows" }`.

### Tool `migrate`

**Purpose.** Runs `{{bin}} migrate`, with a dry run by default.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | no | `true` | Preview |
| `confirm` | boolean | no | `false` | Required in a real run |
| `remove_legacy` | enum array | no | – | `go`, `rbenv`, `npm-global`, `nodesource` or `all` |

Common field: `edition`.

**Output.** The `data` of `migrate`, with `v1.windowsState`.

**Effects and permissions.** In a real run, writes `migratedFromV1`.

**Refusals and limits.** A real run without `confirm` returns 2.

**Examples.**

- **Look for traces:** `migrate {}`.
- **Record:** `migrate { "dry_run": false, "confirm": true }`.
- **Without confirmation:** `migrate { "dry_run": false }` returns 2.
- **See duplicates:** `migrate { "remove_legacy": ["all"] }`.
- **By edition:** `migrate { "edition": "windows" }`.

### Tool `migration_status`

**Purpose.** Says whether the migration from SetupVibe 1 is possible in this edition and what it would change. It is the same read of the Migration screen of the TUI, of the `/migrate` page of the web and of `GET /api/v1/migration`.

**Input.**

Common field: `edition`.

**Output.** `ok`, `available` and `reason` (`available`, `not-found`, `migrated` or `no-capability`), `edition`, `target` (the SetupVibe 2 edition that takes over the install), `v1` with `found`, `edition` and `traces`, `files` (path, action and how many lines move to the `.local` file), `moved` with the lines of `~/.zshrc` and `~/.tmux.conf` that move to the `.local` files, secrets as `****`, `duplicates` (what `--remove-legacy` removes), `linuxbrew`, `migrated` with the date of a previous migration and `command`, the terminal command. Paths inside the home come out as `~/`.

**Effects and permissions.** Read only. It does not run `migrate` nor write a file.

**Refusals and limits.** It does not refuse: without SetupVibe 1 it returns `reason: "not-found"` and, after the migration, `reason: "migrated"`. The run is the `migrate` tool.

**Examples.**

- **Know whether there is something to migrate:** `migration_status {}` returns `available` and `reason`.
- **See the lines that change file:** `migration_status {}` returns `moved.zshrc` with `export GITHUB_TOKEN=****` masked.
- **Choose the duplicates:** `migration_status {}` lists in `duplicates` the ids accepted by `remove_legacy` of the `migrate` tool.
- **Check after migrating:** `migration_status {}` returns `reason: "migrated"` and `migrated.at`.
- **Ask about another edition:** `migration_status { "edition": "omarchy" }` returns `reason: "no-capability"`.

### Tool `logs`

**Purpose.** Lists the runs in `~/.setupvibe/logs` and the events of one of
them.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `run` | string | no | the newest | Run name |

Common field: `edition`.

**Output.** `runs` and the events (`item`, `action`, `status`, `message`).

**Effects and permissions.** Read only.

**Refusals and limits.** A missing run returns an empty list.

**Examples.**

- **Last run:** `logs {}`.
- **One run:** `logs { "run": "2026-12-06T10-00-00" }`.
- **After a 10:** `logs {}` shows the failed unit.
- **After init:** `logs {}` shows the steps.
- **By edition:** `logs { "edition": "windows" }`.

### Tool `tailscale`

**Purpose.** Reads the local Tailscale client: this machine, tailnet, peers,
serve and health.

**Input.** Only the common `edition` field.

**Output.** `ok` and the reading of `tailscale status` and `tailscale serve`:
this machine, tailnet, peers with their connection type, serve and health.
Without the client, `installed: false`.

**Effects and permissions.** Read only.

**Refusals and limits.** Does not use the Tailscale API. The login URL is not
in the response.

**Examples.**

- **State:** `tailscale {}`.
- **Peers:** `tailscale {}` lists the tailnet machines.
- **Direct connection:** `tailscale {}` shows the connection type of each peer.
- **Health:** `tailscale {}` returns the client warnings.
- **By edition:** `tailscale { "edition": "windows" }`.

### Tool `machine`

**Purpose.** One reading of the machine: host, CPU, memory, disks, network
and processes.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `processes` | integer from 0 to 50 | no | `8` | Number of processes by CPU |

Common field: `edition`.

**Output.** `ok`, `info` (host, kernel, uptime) and `live` (CPU measured over
one second, load, memory, swap, disks, network rates and processes).

**Effects and permissions.** Read only.

**Refusals and limits.** A value outside 0 to 50 is refused by the schema.

**Examples.**

- **Default reading:** `machine {}`.
- **More processes:** `machine { "processes": 20 }`.
- **No processes:** `machine { "processes": 0 }`.
- **Full disk:** `machine {}` shows the usage of each disk.
- **By edition:** `machine { "edition": "windows" }`.

## Resources

### Resource `setupvibe://inventory`

**Purpose.** The Windows catalog as JSON: items, versions and methods.

**Input.** None.

**Output.** The inventory of the default edition of the connection.

**Effects and permissions.** Read only.

**Refusals and limits.** Uses the default edition, not the `edition` field.

**Examples.**

- **See the kit:** read `setupvibe://inventory`.
- **See the TypeScript version:** the `typescript` item holds `7.0.2`.
- **See the CLIs:** the items of the `promovaweb` category.
- **See the providers:** the methods name WinGet, Chocolatey and npm.
- **Before an install:** confirm the ID in the inventory.

### Resource `setupvibe://selection`

**Purpose.** The items chosen on this machine, with version and state.

**Input.** None.

**Output.** The content of `selection.json`.

**Effects and permissions.** Read only.

**Refusals and limits.** Before the first `init`, the selection is empty.

**Examples.**

- **See the selection:** read `setupvibe://selection`.
- **Check an adoption:** the `adopted` field marks what already existed.
- **After auto:** confirm the chosen IDs.
- **Before exporting:** compare with `config export`.
- **Troubleshoot:** compare with `check`.

### Resource `setupvibe://about`

**Purpose.** Binary identity as JSON.

**Input.** None.

**Output.** The fields of the `about` tool.

**Effects and permissions.** Read only.

**Refusals and limits.** None.

**Examples.**

- **Version:** read `setupvibe://about`.
- **Executable:** the `executable` field.
- **Platform:** the `platform` field.
- **Data folder:** the `dataDir` field.
- **Credits:** the `credits` field.

### Resource `setupvibe://exit-codes`

**Purpose.** Exit code table as JSON.

**Input.** None.

**Output.** The list of the `exit_codes` tool.

**Effects and permissions.** Read only.

**Refusals and limits.** None.

**Examples.**

- **Table:** read `setupvibe://exit-codes`.
- **Code 13:** `SUDO_PASSWORD`.
- **Code 20:** `REBOOT_PENDING`.
- **Code 11:** `UNSUPPORTED_SYSTEM`.
- **Code 30:** `LOCKED`.

### Resource `setupvibe://skill`

**Purpose.** The whole documentation in Markdown.

**Input.** None.

**Output.** Every topic.

**Effects and permissions.** Read only.

**Refusals and limits.** Long text; prefer the per-topic resource.

**Examples.**

- **Whole manual:** read `setupvibe://skill`.
- **Starting context:** load it once per session.
- **Find an option:** search for the name in the text.
- **Compare versions:** the text follows the binary version.
- **Before answering:** confirm the command in the manual.

### Resource `setupvibe://skill/{topic}`

**Purpose.** One documentation topic.

**Input.** `topic` in the URI: `cli`, `tui`, `mcp`, `config`, `exit-codes`,
`troubleshooting`, `migration`, `inventory` or `reference`.

**Output.** The Markdown of the topic.

**Effects and permissions.** Read only.

**Refusals and limits.** A topic outside the list is refused.

**Examples.**

- **CLI:** read `setupvibe://skill/cli`.
- **Troubleshooting:** read `setupvibe://skill/troubleshooting`.
- **Configuration:** read `setupvibe://skill/config`.
- **Kit:** read `setupvibe://skill/inventory`.
- **Reference:** read `setupvibe://skill/reference`.

## Prompts

### Prompt `operate`

**Purpose.** Builds the opening instruction for an agent that operates the
binary: read the documentation, run the CLI with `--json` and handle the exit
code.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `task` | string | yes | none | What the person wants to do |

**Output.** One message in `messages`, with the binary name and version, the
reading order and the task.

**Effects and permissions.** None. The prompt runs no command.

**Refusals and limits.** Without `task`, the schema refuses.

**Examples.**

- **Prepare Windows:** `operate { "task": "prepare the native kit" }`.
- **Troubleshoot:** `operate { "task": "find out why Git does not show up" }`.
- **WSL:** `operate { "task": "install a Debian distribution" }`.
- **Skills:** `operate { "task": "install the Promovaweb skills in Codex" }`.
- **Migrate:** `operate { "task": "migrate from desktop.ps1" }`.

## Test

```powershell
npx @modelcontextprotocol/inspector setupvibe windows mcp
{{bin}} mcp --list --json
```

The Inspector opens a local page to call tools, read resources and follow
the JSON-RPC messages.
